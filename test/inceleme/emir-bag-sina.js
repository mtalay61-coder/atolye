#!/usr/bin/env node
// EMRİN SİPARİŞ BAĞI BOŞALTILIRSA — SUNUCU SINAMASI (dört bölüm kapanışı, 6 Aralık). Gerçek yetki (LOGIN inc_istemci → SET LOCAL ROLE
// authenticated + JWT); eski cihazın REST isteği tek ifade = tek işlem (PostgREST). Her durum şablondan (TABAN) atılabilir kopyada.
// Kullanıcı: "Emrin sipariş bağının boşaltılması sonrası ihtiyacın tekrar sayılmadığını ve fazla planlama yapılamadığını göster. Meşru
// iptal çalışırken eski cihazın bağı bozması engellensin."
// 174'teki pln_emir_koru `rezervasyon_siparis_id = null` yazmasını HER ZAMAN geçiriyordu (yalnız bağlamayı / çevirmeyi durduruyordu).
// Eski cihaz siparişi iptal etmeden emrin bağını çözerse: emir bağsız (stok emri gibi), sipariş kalemleri hâlâ o emre bağlı. Burada ölçülen:
//   EB1 eski cihaz (REST PATCH) bağı çözer — sipariş açık, kalemler emre bağlı
//   EB2 ardından: (a) kalem ihtiyacı (bağsız kalem miktarı) değişti mi · (b) aynı kalem yeniden planlanabilir mi · (c) planlı kalem silinip
//       yeniden eklenerek ikinci emir açılabilir mi (fazla üretim) · (d) emrin rezervasyonu siparişte kaldı mı
//   EB3 MEŞRU yollar çalışmaya devam etmeli: sipariş iptali / silme (fis_bag_coz), plan geri alma (uretim_plan_geri_al), yönetici (JWT yok),
//       sipariş zaten İptal iken bağ temizliği, hiçbir kalemi bu emre bağlı olmayan emrin bağ temizliği
//   EB4 eşzamanlı: fis_bag_coz sürerken eski cihaz bağı çözer → bekler, iptal bitince yazma etkisiz (zaten boş) · eski cihaz önce gelirse ret
// Koşu: KOPRU_PG=… TABAN=pk174 node test/inceleme/emir-bag-sina.js   (önce: mevcut 174 · sonra: 174 + bu kapanışın pln_emir_koru'su)
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABAN = process.env.TABAN || "pk174";
let gecen = 0, kalan = 0, sayac = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(`    · ${s}`);
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const yeniDb = () => { const ad = `ebs_${process.pid}_${++sayac}`;
  psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${TABAN};`); return ad; };
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
async function istemci(db, eposta = "ali@atolye.local") {
  const c = new Client({ host: "localhost", database: db, user: "inc_istemci" }); await c.connect();
  c.basla = async () => {
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: eposta, sub: "00000000-0000-0000-0000-000000000001" })]);
    await c.query("set local role authenticated");
    const kim = (await c.query("select current_user u, (select rolsuper from pg_roles where rolname = current_user) su")).rows[0];
    if (kim.u !== "authenticated" || kim.su) throw new Error(`yetki ortamı yanlış: ${JSON.stringify(kim)}`);
  };
  c.rpc = async (ad, p, { acik = false } = {}) => {
    await c.basla();
    try { const r = (await c.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r; if (!acik) await c.query("commit"); return r; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 160) }; }
  };
  c.rest = async (sql, prm = []) => {
    await c.basla();
    try { const r = await c.query(sql, prm); await c.query("commit"); return { n: r.rowCount }; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 200) }; }
  };
  return c;
}
async function gozcu(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }
const durum = async (g) => (await g.query(`select
    (select string_agg(siparis_no || ':' || adet::float || ':' || coalesce(rezervasyon_siparis_id::text, '-'), ',' order by siparis_no) from public.uretim) as uretim,
    (select string_agg(id || ':' || miktar::float || ':' || coalesce(planlama ->> 'referansNo', '-'), ',' order by sira, id) from public.siparis_kalemleri where siparis_id = 'sp-inc-1') as kalem,
    (select coalesce(sum(miktar), 0)::float from public.siparis_kalemleri where siparis_id = 'sp-inc-1' and coalesce(planlama ->> 'referansNo', '') = '') as bagsiz,
    (select string_agg(uretim_no || ':' || miktar::float || ':' || coalesce(siparis_id::text, '-'), ',' order by uretim_no, id) from public.stok_rezervasyonlari) as rez,
    (select durum from public.siparisler where id = 'sp-inc-1') as sip`)).rows[0];

// İstemcinin planlama yükü (plan-kaydi-sina.js planYuku ile aynı biçim): 40 → 2 (tam), 41 → 1 / 3 (bölünür).
function planYuku({ istek = "pln-1", ek = "", kalemler = null, noTaban = 10000 } = {}) {
  const yer = "«URT1»";
  const R = "1054 - Siyah/Vizon Yılan";
  const ks = kalemler || [
    { id: "kl-inc-40", beden: "40", once: 2, plan: 2, sira: 0 },
    { id: "kl-inc-41", beden: "41", once: 3, plan: 1, sira: 1, bol: `kl-yeni${ek}` },
  ];
  const kalemOnce = ks.map((k) => ({ id: k.id, miktar: k.once, karsilanan: 0, referansNo: null }));
  const kalemSatirlari = []; const kalemKaynak = {};
  ks.forEach((k) => {
    kalemSatirlari.push({ id: k.id, siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: R, beden: k.beden,
      miktar: k.plan, karsilanan: 0, planlama: { tip: "Üretim", referansNo: yer }, sira: k.sira });
    if (k.plan < k.once) { kalemSatirlari.push({ id: k.bol, siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: R, beden: k.beden,
      miktar: k.once - k.plan, karsilanan: 0, planlama: null, sira: k.sira + 1 }); kalemKaynak[k.bol] = k.id; }
  });
  const adet = ks.reduce((t, k) => t + k.plan, 0);
  return {
    istek, siparisId: "sp-inc-1", noTaban, kalemOnce, kalemSatirlari, kalemKaynak,
    uretim: [{ id: `uretim-x${ek}`, siparis_no: yer, takip_kodu: yer, urun_id: "inc-bot", model: "İnceleme Bot", renk: R,
      adet, beden_miktarlari: ks.map((k) => ({ beden: k.beden, miktar: k.plan })), proses_ilerleme: [], rezervasyon_siparis_id: "sp-inc-1",
      asama: "Planlandı", stoga_eklendi_mi: false, hurda_telafisi_mi: false, not_metni: "Kaynak: SAT-9001" }],
    rezervasyonlar: [{ id: `srez-x${ek}`, urun_id: "ekr-bot", urun_ad: "Ekran Bot", renk: null, beden: null, birim: "Adet", siparis_id: "sp-inc-1",
      siparis_no: "SAT-9001", uretim_no: yer, miktar: adet * 0.5, tuketilen: 0, tarih: "2026-12-06T10:00:00Z" }],
  };
}
function geriAlYuku(no, { istek = "gal-1" } = {}) {
  const R = "1054 - Siyah/Vizon Yılan";
  return {
    istek, id: "uretim-x", uretimNo: no, sebep: `Üretim ${no} silindi`, stokIdler: [], cariIdler: [],
    kalemOnce: [{ id: "kl-inc-40", miktar: 2, karsilanan: 0, referansNo: no }, { id: "kl-inc-41", miktar: 1, karsilanan: 0, referansNo: no },
      { id: "kl-yeni", miktar: 2, karsilanan: 0, referansNo: null }],
    kalemSatirlari: [{ id: "kl-inc-40", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: R, beden: "40", miktar: 2, planlama: null, sira: 0 },
      { id: "kl-inc-41", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: R, beden: "41", miktar: 3, planlama: null, sira: 1 }],
    kalemSil: ["kl-yeni"],
  };
}
const KALEM = (id, beden, miktar, planlama, sira) => ({ id, siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan",
  beden, miktar, karsilanan: 0, fiyat: 100, para_birimi: "TRY", planlama, sira });
const BAGI_COZ = "update public.uretim set rezervasyon_siparis_id = null where siparis_no = '10001'";
const PLANLI = { uretim: "10001:3:sp-inc-1", kalem: "kl-inc-40:2:10001,kl-inc-41:1:10001,kl-yeni:2:-", bagsiz: 2, rez: "10001:1.5:sp-inc-1", sip: null };

async function main() {
  console.log(`EMİR BAĞI BOŞALTMA SINAMASI — taban ${TABAN} · pln_emir_koru: ${psql(TABAN, "select case when pg_get_functiondef('public.pln_emir_koru()'::regprocedure) like '%KR145%' then 'KR145 var (bu kapanış)' else 'KR145 yok (mevcut 174)' end")}`);

  { console.log("EB1/EB2 — eski cihaz siparişi iptal etmeden emrin bağını çözer; ardından ihtiyaç ve fazla planlama"); const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
    const p = await a.rpc("uretim_planla", planYuku());
    PLANLI.sip = (await durum(g)).sip;
    k_("hazırlık: planlama 10001 (40 → 2, 41 → 1 / 3 bölünür)", [p.hata || (p.numaralar || {})["«URT1»"], await durum(g)], ["10001", PLANLI]);
    const r1 = await e.rest(BAGI_COZ);
    const engellendi = k_("EB1 eski cihaz REST: sipariş açıkken emrin bağını çözmek → KR145", r1.hata || `geçti (${r1.n} satır)`, "KR145");
    if (r1.hata) not(`ileti: ${r1.ileti}`);
    const d1 = await durum(g);
    k_("EB1 sonrası sunucu (plan bozulmadı)", d1, PLANLI);
    if (!engellendi) {
      not(`bağ çözüldükten sonra: ${JSON.stringify(d1)}`);
    }
    // (a) ihtiyaç: sipariş kalemlerinden planlanabilir (bağsız) miktar — bağ çözülse de 2 (kl-yeni) kalmalı: kalemler hâlâ 10001'e bağlı.
    k_("EB2a kalem ihtiyacı tekrar sayılmaz (bağsız kalem miktarı 2 kalır)", d1.bagsiz, 2);
    // (b) aynı kalemleri yeni istekle yeniden planlamak (bayat ekran ya da kullanıcı yeniden dener) → KR131 (kalem zaten bağlı).
    const p2 = await a.rpc("uretim_planla", planYuku({ istek: "pln-2", ek: "b" }));
    k_("EB2b planlı kalemi yeniden planlamak → KR131", p2.hata || `geçti ${JSON.stringify(p2.numaralar)}`, "KR131");
    // (c) planlı kalemi silip (eski sürüm sipariş düzenlemesi) aynı bedeni bağsız yeniden eklemek, sonra planlamak → ikinci emir = fazla üretim.
    const rs = await e.rpc("alt_yaz", { siparis_kalemleri: { satirlar: [], sil: ["kl-inc-40"] } });
    k_("EB2c planlı kalemi silmek → KR137", rs && rs.hata ? rs.hata : "geçti", "KR137");
    if (rs && !rs.hata) {
      const ek = await e.rpc("alt_yaz", { siparis_kalemleri: { satirlar: [KALEM("kl-40-yeni", "40", 2, null, 5)] } });
      const p3 = await a.rpc("uretim_planla", planYuku({ istek: "pln-3", ek: "c", kalemler: [{ id: "kl-40-yeni", beden: "40", once: 2, plan: 2, sira: 5 }] }));
      not(`silinip yeniden eklenen kalem: ${ek && ek.hata ? ek.hata : "eklendi"} · yeniden planlama: ${p3.hata || JSON.stringify(p3.numaralar)}`);
      const d3 = await durum(g);
      k_("EB2c fazla üretim yok: sipariş 40 bedeni için tek emir (toplam emir adedi 3)", (await g.query("select coalesce(sum(adet), 0)::float n from public.uretim")).rows[0].n, 3);
      not(`son hâl: ${JSON.stringify(d3)}`);
    }
    // (d) emrin rezervasyonu siparişin üstünde kaldı mı (bağ çözülse de) — emir bağsızken teslimin tüketimi bu rezervasyondan düşmez (079:
    // FIFO siparis.rezervasyonSiparisId üzerinden), rezervasyon açık kalırdı.
    k_("EB2d emir hâlâ siparişe bağlı (rezervasyonun tüketimi doğru yere düşer)", (await durum(g)).uretim, PLANLI.uretim);
    await a.end(); await e.end(); await g.end(); sil(db); }

  { console.log("EB1 — bağı başka biçimlerde çözmek (upsert / ek alanı / çoklu satır)"); const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const id = (await g.query("select id from public.uretim where siparis_no = '10001'")).rows[0].id;
    const r = await e.rest(`insert into public.uretim (id, siparis_no, urun_id, renk, adet, asama, rezervasyon_siparis_id) values ($1, '10001', 'inc-bot', '1054 - Siyah/Vizon Yılan', 3, 'Planlandı', null)
      on conflict (id) do update set rezervasyon_siparis_id = excluded.rezervasyon_siparis_id`, [id]);
    k_("EB1 upsert (alt_yaz / PostgREST biçimi) ile bağ çözme → KR145", r.hata || `geçti (${r.n})`, "KR145");
    const r2 = await e.rest("update public.uretim set rezervasyon_siparis_id = null");
    k_("EB1 koşulsuz toplu güncelleme → KR145", r2.hata || `geçti (${r2.n})`, "KR145");
    k_("EB1 sunucu bozulmadı", (await durum(g)).uretim, PLANLI.uretim);
    await a.end(); await e.end(); await g.end(); sil(db); }

  { console.log("EB3 — meşru yollar");
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      const r = await a.rpc("fis_bag_coz", { siparisId: "sp-inc-1", siparisNo: "SAT-9001", sil: false });
      k_("EB3 sipariş iptali (fis_bag_coz) çalışır", r && r.hata ? `${r.hata} ${r.ileti}` : null, null);
      const d = await durum(g);
      k_("EB3 iptal sonrası: emir kaldı, sipariş bağı çözüldü, rezervasyon silindi, sipariş İptal", [d.uretim, d.rez, d.sip], ["10001:3:-", null, "İptal"]);
      await a.end(); await g.end(); sil(db); }
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      const r = await a.rpc("fis_bag_coz", { siparisId: "sp-inc-1", siparisNo: "SAT-9001", sil: true });
      k_("EB3 sipariş silme (fis_bag_coz sil) çalışır", r && r.hata ? `${r.hata} ${r.ileti}` : null, null);
      k_("EB3 silme sonrası emir bağsız kaldı", (await durum(g)).uretim, "10001:3:-");
      await a.end(); await g.end(); sil(db); }
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      const r = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001"));
      k_("EB3 plan geri alma (uretim_plan_geri_al) çalışır", r && r.hata ? `${r.hata} ${r.ileti}` : null, null);
      k_("EB3 geri alma sonrası: emir yok, kalemler bağsız ve birleşik", (await durum(g)).kalem, "kl-inc-40:2:-,kl-inc-41:3:-");
      await a.end(); await g.end(); sil(db); }
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      psql(db, BAGI_COZ);
      k_("EB3 yönetici (SQL Editor, JWT yok) bağı çözebilir", (await durum(g)).uretim, "10001:3:-");
      await a.end(); await g.end(); sil(db); }
    { const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      // Sipariş başka yoldan İptal olmuş (yönetici / eski iptal sırasının ikinci adımı önce işlemiş): bağı kalan emir temizlenebilmeli.
      psql(db, "set session_replication_role = replica; update public.siparisler set durum = 'İptal' where id = 'sp-inc-1'");
      const r = await e.rest(BAGI_COZ);
      k_("EB3 sipariş zaten İptal iken emrin bağ temizliği (REST) geçer", r.hata || null, null);
      await a.end(); await e.end(); await g.end(); sil(db); }
    { const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      // Hiçbir kalem bu emre bağlı değil (kalem bağları yönetici tarafından temizlenmiş / geçersiz bağ): emrin bağı yalnız artık iz — temizlenebilir.
      psql(db, "set session_replication_role = replica; update public.siparis_kalemleri set planlama = null where siparis_id = 'sp-inc-1'");
      const r = await e.rest(BAGI_COZ);
      k_("EB3 hiçbir kalemi bağlı olmayan emrin bağ temizliği (REST) geçer", r.hata || null, null);
      await a.end(); await e.end(); await g.end(); sil(db); }
    { const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
      // Bağsız (stoğa) emir ve hurda telafisi etkilenmez: bağsız emrin null → null yazması.
      psql(db, "insert into public.uretim (id, siparis_no, urun_id, renk, adet, asama) values ('uretim-s', '10009', 'inc-bot', '1054 - Siyah/Vizon Yılan', 2, 'Planlandı')");
      const r = await e.rest("update public.uretim set not_metni = 'not', rezervasyon_siparis_id = null where id = 'uretim-s'");
      k_("EB3 bağsız emrin olağan yazması geçer", r.hata || null, null);
      await a.end(); await e.end(); await g.end(); sil(db); }
  }

  { console.log("EB4 — eşzamanlı: meşru iptal sürerken eski cihaz bağı çözer"); const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    // A iptali açık işlemde tutar (kilitler alınmış, emir bağı çözülmüş, henüz commit yok); eski cihazın PATCH'i emrin satır kilidini bekler.
    const r = await a.rpc("fis_bag_coz", { siparisId: "sp-inc-1", siparisNo: "SAT-9001", sil: false }, { acik: true });
    let eBitti = false; const eSoz = e.rest(BAGI_COZ).then((x) => { eBitti = true; return x; });
    await new Promise((s) => setTimeout(s, 700));
    k_("EB4 eski cihaz iptal bitene kadar bekler", eBitti, false);
    await a.query("commit");
    const er = await eSoz;
    k_("EB4 iptal commit → eski cihazın yazması etkisiz (bağ zaten boş), hata yok", [r && r.hata ? r.hata : null, er.hata || null], [null, null]);
    const d = await durum(g);
    k_("EB4 son hâl: iptal tamam, emir bağsız", [d.uretim, d.sip], ["10001:3:-", "İptal"]);
    await a.end(); await e.end(); await g.end(); sil(db); }

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
