#!/usr/bin/env node
// PLAN KAYDI TEK İŞLEM — SUNUCU SINAMASI (6 Aralık, 174-plan-kaydi-uygula.sql). Gerçek kullanıcı yetkisiyle (LOGIN inc_istemci → SET LOCAL
// ROLE authenticated + JWT; süper kullanıcı değil). Her durum şablondan (TABAN, vars. pk174 = b17_156_r18 + 174) atılabilir kopyada.
// Fikstür: şablondaki SAT-9001 (sp-inc-1): kl-inc-40 (40 · 2 çift), kl-inc-41 (41 · 3 çift), ürün inc-bot "1054 - Siyah/Vizon Yılan".
//   P1  tam + kısmi planlama: 40 → 2 (tam), 41 → 1 / 3 (kalem bölünür) — tek emir, bağ, bölünen kalem, rezervasyon birlikte; numara sunucudan
//   P2  yanıt kaybı: aynı istek yeniden → zatenVar, aynı numara, hiçbir sayı değişmez
//   P3  kullanıcı yeni istekle yeniden dener → KR131 (kalem zaten bağlı), değişiklik yok
//   P4  iki cihaz eşzamanlı aynı kalem: B, A'nın kalem kilidini bekler; A commit → B KR131; tek emir
//   P5  son adımda hata (rezervasyon / kalem / üretim yazmasında AFTER hata) → üç tabloda da HİÇBİR şey yazılmaz
//   P6  iptal edilmiş sipariş → KR006 · P7 bayat ekran (miktar başka cihazda değişmiş) → KR131 · P8 yük tutarsız → KR132
//   P9  numara: sunucudaki / çöpteki / silinen arşivindeki en büyük + 1; iki cihaz eşzamanlı farklı kalem → farklı numara
//   P10 yetki (Personel, yalnız stok) → 42501 · P11 yoklama ({}) → 22023, yazma yok
//   G1  plan geri al: emir silinir, bağ temizlenir, bölünen kalem birleşir, rezervasyon silinir — tek işlem
//   G2  geri al yanıt kaybı → zatenVar · G3 ekranda görünmeyen bağlı kalem → KR131, değişiklik yok
//   G4  uretim_sil reddederse (fişsiz eski cari hareketi, KR010) bağ ve rezervasyon da yerinde kalır
//   G5  geri al ∥ yeniden planlama aynı kalem → ikincisi bekler, KR130 / KR131; tutarlı son hâl
//   G6  üretim sunucuda zaten yoksa (eski cihaz sildi) numarayla bağ / rezervasyon temizliği
// BAĞIMSIZ İNCELEME (6 Aralık) bulguları: I1 aynı kalemin önceki hâli iki kez (miktar şişirme) · I2 eksi miktarlı bölme · I2b emir başka ürünün ·
//   I10 aynı istek kimliği farklı yükle · I4 geri almada kalemin siparişi değişiyor / başka üretime bağ · I5 üretim yok, numarası başka üretimde
// KAPANIŞ: B1/B2 bayat ekrandan planlama / geri alma başka cihazın fiyat, para birimi, ad ve notunu ezmez · B3 plan alanı çakışması açık ret ·
//   B4 kaynağı belirsiz bölünen kalem ret
// BOZMA=kilit (fis_kalem_kilitle + sipariş kilidi kalkar) · BOZMA=once (önceki hâl denetimi kalkar): atılabilir kopyada; beklenen KIRMIZI.
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABAN = process.env.TABAN || "pk174";
const BOZMA = process.env.BOZMA || "";
let gecen = 0, kalan = 0, sayac = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const yeniDb = () => {
  const ad = `pks_${process.pid}_${++sayac}`;
  psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${TABAN};`);
  if (BOZMA) boz(ad);
  return ad;
};
const sil = (ad) => psql("postgres", `drop database if exists ${ad}`);
function boz(db) {
  const def = (f) => psql(db, `select pg_get_functiondef('${f}'::regprocedure)`);
  const uygula = (metin) => execFileSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: metin + ";", encoding: "utf8" });
  // Sipariş danışma kilidi de kalemleri sıraya koyar (aynı siparişte iki planlama) — ikisi birlikte kalkınca bayat okuma geçer.
  if (BOZMA === "kilit") uygula(def("public.uretim_planla(jsonb)").replace("perform public.fis_kalem_kilitle(v_once_idler);", "").replace("perform public.pln_siparis_kilitle(v_siparisler);", ""));
  if (BOZMA === "once") uygula(def("public.uretim_planla(jsonb)").replace("perform public.pln_kalem_once_denetle(v_once);", ""));
}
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
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 140) }; }
  };
  return c;
}
async function gozcu(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }
const durum = async (g) => (await g.query(`select
    (select string_agg(siparis_no || ':' || adet::float, ',' order by siparis_no) from public.uretim) as uretim,
    (select string_agg(id || ':' || miktar::float || ':' || coalesce(planlama ->> 'referansNo', '-'), ',' order by sira, id) from public.siparis_kalemleri where siparis_id = 'sp-inc-1') as kalem,
    (select string_agg(uretim_no || ':' || miktar::float, ',' order by uretim_no, id) from public.stok_rezervasyonlari) as rez`)).rows[0];
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

// İSTEMCİNİN GÖNDERECEĞİ YÜK (078 uretimPlanYuku ile aynı biçim): 40 → tam, 41 → `m41` çift (kısmi ise bölünür).
function planYuku({ istek = "pln-1", m40 = 2, m41 = 1, ek = "", once = {}, noTaban = 10000 } = {}) {
  const kalemOnce = [];
  const kalemSatirlari = [];
  const yer = "«URT1»";
  if (m40) {
    kalemOnce.push({ id: "kl-inc-40", miktar: once.m40 != null ? once.m40 : 2, karsilanan: 0, referansNo: null });
    kalemSatirlari.push({ id: "kl-inc-40", siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40",
      miktar: 2, karsilanan: 0, planlama: { tip: "Üretim", referansNo: yer }, sira: 0 });
  }
  if (m41) {
    kalemOnce.push({ id: "kl-inc-41", miktar: 3, karsilanan: 0, referansNo: null });
    kalemSatirlari.push({ id: "kl-inc-41", siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41",
      miktar: m41, karsilanan: 0, planlama: { tip: "Üretim", referansNo: yer }, sira: 1 });
    if (m41 < 3) kalemSatirlari.push({ id: `kl-yeni${ek}`, siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41",
      miktar: 3 - m41, karsilanan: 0, planlama: null, sira: 2 });
  }
  const adet = (m40 || 0) + (m41 || 0);
  const bm = [...(m40 ? [{ beden: "40", miktar: m40 }] : []), ...(m41 ? [{ beden: "41", miktar: m41 }] : [])];
  // Bölünen yeni kalemin kaynağı (v1.744.197 kapanış: sunucu yeni kalemin plan dışı alanlarını KAYNAĞIN SUNUCUDAKİ hâlinden kurar).
  const kalemKaynak = m41 && m41 < 3 ? { [`kl-yeni${ek}`]: "kl-inc-41" } : {};
  return {
    istek, siparisId: "sp-inc-1", noTaban, kalemOnce, kalemSatirlari, kalemKaynak,
    uretim: [{ id: `uretim-x${ek}`, siparis_no: yer, takip_kodu: yer, urun_id: "inc-bot", model: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan",
      adet, beden_miktarlari: bm, proses_ilerleme: [], rezervasyon_siparis_id: "sp-inc-1", asama: "Planlandı", stoga_eklendi_mi: false,
      hurda_telafisi_mi: false, not_metni: "Kaynak: SAT-9001" }],
    rezervasyonlar: [{ id: `srez-x${ek}`, urun_id: "ekr-bot", urun_ad: "Ekran Bot", renk: null, beden: null, birim: "Adet", siparis_id: "sp-inc-1",
      siparis_no: "SAT-9001", uretim_no: yer, miktar: adet * 0.5, tuketilen: 0, tarih: "2026-12-06T10:00:00Z" }],
  };
}
// P1'in ardından geri al yükü (076 planGeriAlYuku ile aynı biçim): bağ temizlenir, 41 + bölünen kalem birleşir.
function geriAlYuku(no, { istek = "gal-1", kalemNo = no } = {}) {
  return {
    istek, id: "uretim-x", uretimNo: kalemNo, sebep: `Üretim ${no} silindi`, stokIdler: [], cariIdler: [],
    kalemOnce: [
      { id: "kl-inc-40", miktar: 2, karsilanan: 0, referansNo: kalemNo },
      { id: "kl-inc-41", miktar: 1, karsilanan: 0, referansNo: kalemNo },
      { id: "kl-yeni", miktar: 2, karsilanan: 0, referansNo: null },
    ],
    kalemSatirlari: [
      { id: "kl-inc-40", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 2, planlama: null, sira: 0 },
      { id: "kl-inc-41", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 3, planlama: null, sira: 1 },
    ],
    kalemSil: ["kl-yeni"],
  };
}

async function main() {
  const BOS = { uretim: null, kalem: "kl-inc-40:2:-,kl-inc-41:3:-", rez: null };
  const PLANLI = { uretim: "10001:3", kalem: "kl-inc-40:2:10001,kl-inc-41:1:10001,kl-yeni:2:-", rez: "10001:1.5" };
  console.log(`PLAN KAYDI SUNUCU SINAMASI — taban ${TABAN}${BOZMA ? ` · BOZMA=${BOZMA}` : ""}`);

  { console.log("P1/P2/P3 — tam + kısmi planlama, yanıt kaybı, yeni istekle yeniden"); const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    const r = await a.rpc("uretim_planla", planYuku());
    k_("P1 sonuç", { zatenVar: r.zatenVar, numaralar: r.numaralar, hata: r.hata }, { zatenVar: false, numaralar: { "«URT1»": "10001" }, hata: undefined });
    k_("P1 üretim + bağ + bölünen kalem + rezervasyon", await durum(g), PLANLI);
    const t = (await g.query("select takip_kodu, rezervasyon_siparis_id from public.uretim")).rows[0];
    k_("P1 takip kodu da numara", t, { takip_kodu: "10001", rezervasyon_siparis_id: "sp-inc-1" });
    const r2 = await a.rpc("uretim_planla", planYuku());
    k_("P2 aynı istek → zatenVar, aynı numara", { z: r2.zatenVar, n: r2.numaralar }, { z: true, n: { "«URT1»": "10001" } });
    k_("P2 değişiklik yok", await durum(g), PLANLI);
    k_("I10 aynı istek kimliği farklı yükle → KR132", (await a.rpc("uretim_planla", planYuku({ m41: 2 }))).hata, "KR132");
    k_("I10 değişiklik yok", await durum(g), PLANLI);
    const r3 = await a.rpc("uretim_planla", planYuku({ istek: "pln-2", ek: "B" }));
    k_("P3 yeni istek → KR131", r3.hata, "KR131");
    k_("P3 değişiklik yok", await durum(g), PLANLI);
    const pi = (await g.query("select count(*)::int n from public.pln_istek")).rows[0].n;
    k_("P2 istek defteri tek kayıt", pi, 1);
    await a.end(); await g.end(); sil(db); }

  { console.log("P4 — iki cihaz eşzamanlı aynı kalem"); const db = yeniDb(); const a = await istemci(db); const b = await istemci(db); const g = await gozcu(db);
    const ra = await a.rpc("uretim_planla", planYuku({ istek: "A" }), { acik: true });
    k_("P4 A yazdı (açık işlem)", ra.numaralar, { "«URT1»": "10001" });
    let bitti = false;
    const pb = b.rpc("uretim_planla", planYuku({ istek: "B", ek: "B" })).then((x) => { bitti = true; return x; });
    await bekle(400);
    k_("P4 B, A'yı bekliyor", bitti, false);
    await a.query("commit");
    const rb = await pb;
    k_("P4 B → KR131", rb.hata, BOZMA ? undefined : "KR131");
    k_("P4 tek emir, tek bağ", await durum(g), PLANLI);
    await a.end(); await b.end(); await g.end(); sil(db); }

  { console.log("P5 — son adımda hata: hiçbiri yazılmaz"); for (const [tablo, olay] of [["stok_rezervasyonlari", "insert"], ["siparis_kalemleri", "update"], ["uretim", "insert"]]) {
    const db = yeniDb();
    psql(db, `create function public.t_boz() returns trigger language plpgsql as $$ begin raise exception 'bozma: ${tablo}'; end $$;
      create trigger t_boz after ${olay} on public.${tablo} for each row execute function public.t_boz();`);
    const a = await istemci(db); const g = await gozcu(db);
    const r = await a.rpc("uretim_planla", planYuku());
    k_(`P5 ${tablo} ${olay} hatası → ret`, /bozma/.test(r.ileti || ""), true);
    k_(`P5 ${tablo}: üç tablo değişmedi`, await durum(g), BOS);
    k_(`P5 ${tablo}: istek defteri boş`, (await g.query("select count(*)::int n from public.pln_istek")).rows[0].n, 0);
    await a.end(); await g.end(); sil(db); } }

  { console.log("P6/P7/P8 — iptal sipariş, bayat ekran, tutarsız yük"); const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    { const db6 = yeniDb(); const a6 = await istemci(db6); const g6 = await gozcu(db6);
      psql(db6, "update public.siparisler set durum = 'İptal' where id = 'sp-inc-1'");
      k_("P6 iptal sipariş → KR006", (await a6.rpc("uretim_planla", planYuku())).hata, "KR006");
      k_("P6 değişiklik yok", await durum(g6), BOS);
      await a6.end(); await g6.end(); sil(db6); }
    psql(db, "update public.siparis_kalemleri set miktar = 5 where id = 'kl-inc-40'");
    const r7 = await a.rpc("uretim_planla", planYuku());
    k_("P7 miktar başka cihazda değişmiş → KR131", r7.hata, BOZMA === "once" ? undefined : "KR131");
    psql(db, "update public.siparis_kalemleri set miktar = 2 where id = 'kl-inc-40'");
    const y8 = planYuku(); y8.kalemSatirlari[2].miktar = 5;
    k_("P8 miktar korunmuyor → KR132", (await a.rpc("uretim_planla", y8)).hata, "KR132");
    const y8b = planYuku(); y8b.uretim[0].adet = 7;
    k_("P8 emir adedi kalemlerle uyuşmuyor → KR132", (await a.rpc("uretim_planla", y8b)).hata, "KR132");
    const y8c = planYuku(); y8c.uretim[0].siparis_no = "10050"; y8c.uretim[0].takip_kodu = "10050";
    k_("P8 numarayı istemci veremez → KR132", (await a.rpc("uretim_planla", y8c)).hata, "KR132");
    const y8d = planYuku(); y8d.rezervasyonlar[0].siparis_id = "baska";
    k_("P8 rezervasyon başka siparişe → KR132", (await a.rpc("uretim_planla", y8d)).hata, "KR132");
    // I1: kl-inc-40'ın önceki hâli iki kez → korunum 4 = 4, adet 4 (bölünen "kl-sahte" 2 çift) — sipariş 2'den 4'e şişerdi.
    const y1 = planYuku({ m41: 0 }); y1.kalemOnce.push({ ...y1.kalemOnce[0] });
    y1.kalemSatirlari.push({ ...y1.kalemSatirlari[0], id: "kl-sahte", planlama: null, sira: 1 }); y1.uretim[0].adet = 4;
    k_("I1 aynı kalemin önceki hâli iki kez → KR132", (await a.rpc("uretim_planla", y1)).hata, "KR132");
    // I2: 41 (3 çift) → 4 bağlı + −1 bağsız: toplam 3 = 3, emir 6 çift.
    const y2 = planYuku({ m41: 1 }); y2.kalemSatirlari[1].miktar = 4; y2.kalemSatirlari[2].miktar = -1; y2.uretim[0].adet = 6;
    k_("I2 eksi miktarlı bölme → KR132", (await a.rpc("uretim_planla", y2)).hata, "KR132");
    const y2b = planYuku(); y2b.uretim[0].urun_id = "ekr-bot";
    k_("I2b emir başka ürünün → KR132", (await a.rpc("uretim_planla", y2b)).hata, "KR132");
    k_("P6–P8 değişiklik yok", await durum(g), BOS);
    await a.end(); await g.end(); sil(db); }

  { console.log("P9 — numara"); const db = yeniDb(); const a = await istemci(db); const b = await istemci(db); const g = await gozcu(db);
    psql(db, `insert into public.uretim (id, siparis_no, urun_id, adet) values ('u-eski', '10005', 'inc-bot', 1);
      insert into public.cop (id, tur, veri) values ('c1', 'uretim', '{"siparisNo": "10008"}');
      insert into public.silinen_arsiv (tablo, islem, satir_id, veri) values ('uretim', 'DELETE', 'u-sil', '{"id": "u-sil", "siparis_no": "10011"}')`);
    const ra = await a.rpc("uretim_planla", planYuku({ istek: "A", m41: 0 }), { acik: true });
    k_("P9 en büyük (arşiv 10011) + 1", ra.numaralar, { "«URT1»": "10012" });
    let bitti = false;
    const pb = b.rpc("uretim_planla", planYuku({ istek: "B", m40: 0, m41: 3, ek: "B" })).then((x) => { bitti = true; return x; });
    await bekle(400);
    k_("P9 farklı kalem, B numara kilidini bekliyor", bitti, false);
    await a.query("commit");
    k_("P9 B sonraki numara", (await pb).numaralar, { "«URT1»": "10013" });
    k_("P9 noTaban yüksekse o esas", (await (async () => { psql(db, "delete from public.stok_rezervasyonlari; delete from public.uretim where id <> 'u-eski'; update public.siparis_kalemleri set planlama = null");
      return (await a.rpc("uretim_planla", planYuku({ istek: "C", noTaban: 10100 }))).numaralar; })()), { "«URT1»": "10101" });
    await a.end(); await b.end(); await g.end(); sil(db); }

  { console.log("P10/P11 — yetki, yoklama"); const db = yeniDb(); const ay = await istemci(db, "ayse@atolye.local"); const a = await istemci(db); const g = await gozcu(db);
    k_("P10 Personel (yalnız stok) → 42501", (await ay.rpc("uretim_planla", planYuku())).hata, "42501");
    k_("P11 yoklama {} → 22023", (await a.rpc("uretim_planla", {})).hata, "22023");
    k_("P11 geri al yoklama {} → 22023", (await a.rpc("uretim_plan_geri_al", {})).hata, "22023");
    k_("P10/P11 değişiklik yok", await durum(g), BOS);
    await ay.end(); await a.end(); await g.end(); sil(db); }

  { console.log("G1/G2/G3 — plan geri al"); const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    psql(db, `insert into public.siparis_kalemleri (id, siparis_id, urun_id, renk, beden, miktar, planlama, sira) values
      ('kl-gizli', 'sp-inc-1', 'inc-bot', '1054 - Siyah/Vizon Yılan', '40', 1, '{"tip": "Üretim", "referansNo": "10001"}', 3)`);
    const r3 = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001", { istek: "gal-0" }));
    k_("G3 görünmeyen bağlı kalem → KR131", r3.hata, "KR131");
    k_("G3 değişiklik yok", (await durum(g)).uretim, "10001:3");
    psql(db, "delete from public.siparis_kalemleri where id = 'kl-gizli'");
    const y4 = geriAlYuku("10001", { istek: "gal-i4" }); y4.kalemSatirlari[0].siparis_id = "baska-siparis";
    k_("I4 geri almada kalemin siparişi değişiyor → KR132", (await a.rpc("uretim_plan_geri_al", y4)).hata, "KR132");
    const y4b = geriAlYuku("10001", { istek: "gal-i4b" }); y4b.kalemSatirlari[0].planlama = { tip: "Üretim", referansNo: "10099" };
    k_("I4 geri almada başka üretime bağ → KR132", (await a.rpc("uretim_plan_geri_al", y4b)).hata, "KR132");
    k_("I4 değişiklik yok", await durum(g), PLANLI);
    const r = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001"));
    k_("G1 sonuç", { silindi: r.silindi, rez: r.rezSilinen, hata: r.hata }, { silindi: true, rez: ["srez-x"], hata: undefined });
    k_("G1 emir yok, bağ temiz, kalem birleşti, rezervasyon yok", await durum(g), BOS);
    k_("G2 aynı istek → zatenVar", (await a.rpc("uretim_plan_geri_al", geriAlYuku("10001"))).zatenVar, true);
    k_("G2 değişiklik yok", await durum(g), BOS);
    k_("G1 yeniden planlanabilir (yeni numara 10002)", (await a.rpc("uretim_planla", planYuku({ istek: "pln-3", ek: "C" }))).numaralar, { "«URT1»": "10002" });
    await a.end(); await g.end(); sil(db); }

  { console.log("G4 — uretim_sil reddederse hiçbir şey değişmez"); const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    psql(db, "insert into public.car_hareket (id, cari_id, tutar, uretim_id) select 'ch-eski', id, 10, 'uretim-x' from public.cariler order by id limit 1");
    const r = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001"));
    k_("G4 KR010", r.hata, "KR010");
    k_("G4 emir, bağ, rezervasyon yerinde", await durum(g), PLANLI);
    await a.end(); await g.end(); sil(db); }

  { console.log("G5 — geri al ∥ aynı kalemin yeniden planlaması"); const db = yeniDb(); const a = await istemci(db); const b = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const ra = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001"), { acik: true });
    k_("G5 A geri aldı (açık işlem)", ra.silindi, true);
    // B, bölünen kalemi (kl-yeni, 2 çift) planlamaya çalışır — A onu birleştirip siliyor.
    const yb = { istek: "B", siparisId: "sp-inc-1", noTaban: 10000, kalemOnce: [{ id: "kl-yeni", miktar: 2, karsilanan: 0, referansNo: null }],
      kalemSatirlari: [{ id: "kl-yeni", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 2, planlama: { tip: "Üretim", referansNo: "«URT1»" }, sira: 2 }],
      uretim: [{ id: "uretim-b", siparis_no: "«URT1»", takip_kodu: "«URT1»", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", adet: 2, beden_miktarlari: [{ beden: "41", miktar: 2 }], rezervasyon_siparis_id: "sp-inc-1" }],
      rezervasyonlar: [] };
    let bitti = false;
    const pb = b.rpc("uretim_planla", yb).then((x) => { bitti = true; return x; });
    await bekle(400);
    k_("G5 B bekliyor", bitti, false);
    await a.query("commit");
    k_("G5 B → KR130 (kalem birleşip silindi)", (await pb).hata, "KR130");
    k_("G5 son hâl tutarlı (emir yok, kalem birleşik)", await durum(g), BOS);
    await a.end(); await b.end(); await g.end(); sil(db); }

  { console.log("G6 — üretim zaten silinmiş: numarayla temizlik"); const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    psql(db, "delete from public.uretim where id = 'uretim-x'");   // eski cihaz yalnız üretimi sildi (bağ + rezervasyon kaldı)
    const r = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001"));
    k_("G6 zatenYok + temizlik", { z: r.zatenYok, rez: r.rezSilinen }, { z: true, rez: ["srez-x"] });
    k_("G6 bağ ve rezervasyon temiz", await durum(g), BOS);
    await a.end(); await g.end(); sil(db); }

  { console.log("I5 — üretim yok, aynı numara başka üretimde: dokunulmaz"); const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    psql(db, "update public.uretim set id = 'uretim-baska' where id = 'uretim-x'");   // numara 10001 artık BAŞKA kimlikte
    const r = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001", { istek: "gal-i5" }));
    k_("I5 → KR133", r.hata, "KR133");
    k_("I5 bağ ve rezervasyon yerinde", await durum(g), PLANLI);
    await a.end(); await g.end(); sil(db); }

  // BAYAT EKRAN — PLAN DIŞI ALANLAR (kapanış, 6 Aralık). Kullanıcı: "Planlama işlevi yalnız değiştirmesi gereken alanları yazsın; başka cihazın
  // notunu, fiyatını ve diğer güncel alanlarını korusun." A siparişi açtı (fiyat 0, not yok); B aynı kalemlerin fiyatını / notunu / adını /
  // para birimini değiştirdi (olağan sipariş yazması, alt_yaz); A eski ekrandan planlar. A'nın yükü istemcinin gerçekte gönderdiği TAM satır
  // (035 `cikar`: fiyat, para_birimi, birim, ek … bayat değerleriyle).
  const bayatSatir = (x) => ({ urun_ad: "İnceleme Bot", fiyat: 0, para_birimi: "TRY", birim: null, ambalaj: null, rezervasyonlar: [], ek: null, ...x });
  const bAlanlari = `select id, fiyat::float, para_birimi, urun_ad, ek ->> 'not' as not_metni from public.siparis_kalemleri where siparis_id = 'sp-inc-1' order by sira, id`;
  const bYaz = (c, satirlar) => c.rpc("alt_yaz", { siparis_kalemleri: { satirlar } });
  const B_DEGER = (id) => ({ id, fiyat: 99, para_birimi: "USD", urun_ad: "B adı", not_metni: "B notu" });
  { console.log("B1/B2 — bayat ekrandan planlama başka cihazın plan dışı alanlarını ezmez"); const db = yeniDb(); const a = await istemci(db); const b = await istemci(db); const g = await gozcu(db);
    const rb = await bYaz(b, ["kl-inc-40", "kl-inc-41"].map((id) => ({ id, siparis_id: "sp-inc-1", fiyat: 99, para_birimi: "USD", urun_ad: "B adı", ek: { not: "B notu" } })));
    k_("B1 B'nin olağan yazması", rb && rb.hata, undefined);
    const y = planYuku({ istek: "bayat" }); y.kalemSatirlari = y.kalemSatirlari.map(bayatSatir);
    const r = await a.rpc("uretim_planla", y);
    k_("B1 planlama kabul (plan alanları değişmemiş)", { n: r.numaralar, h: r.hata }, { n: { "«URT1»": "10001" }, h: undefined });
    k_("B1 plan yazıldı (emir, bağ, bölme)", await durum(g), PLANLI);
    k_("B1 başka cihazın fiyat / para birimi / ad / notu korunur — bölünen yeni kalem de kaynağın GÜNCEL hâlini alır",
      (await g.query(bAlanlari)).rows, [B_DEGER("kl-inc-40"), B_DEGER("kl-inc-41"), B_DEGER("kl-yeni")]);
    // B2: planlamadan sonra B fiyatı yeniden değiştirir; A eski ekrandan (fiyat 0) planı geri alır.
    await bYaz(b, ["kl-inc-40", "kl-inc-41", "kl-yeni"].map((id) => ({ id, siparis_id: "sp-inc-1", fiyat: 77 })));
    const yg = geriAlYuku("10001", { istek: "bayat-gal" }); yg.kalemSatirlari = yg.kalemSatirlari.map(bayatSatir);
    const rg = await a.rpc("uretim_plan_geri_al", yg);
    k_("B2 geri alma kabul", { s: rg.silindi, h: rg.hata }, { s: true, h: undefined });
    k_("B2 bağ temiz, kalem birleşik", await durum(g), BOS);
    k_("B2 geri alma da başka cihazın fiyatını / notunu ezmez", (await g.query(bAlanlari)).rows,
      [{ ...B_DEGER("kl-inc-40"), fiyat: 77 }, { ...B_DEGER("kl-inc-41"), fiyat: 77 }]);
    await a.end(); await b.end(); await g.end(); sil(db); }

  { console.log("B3/B4 — plan alanı çakışması açık ret; kaynağı belirsiz yeni kalem ret"); const db = yeniDb(); const a = await istemci(db); const b = await istemci(db); const g = await gozcu(db);
    // B3: B, A'nın gördüğü kalemin MİKTARINI değiştirdi (plan alanı) → sessiz ezme yok, açık ret.
    await bYaz(b, [{ id: "kl-inc-41", siparis_id: "sp-inc-1", miktar: 4 }]);
    const r3 = await a.rpc("uretim_planla", planYuku({ istek: "b3" }));
    k_("B3 başka cihaz miktarı değiştirmiş → KR131 açık ret", r3.hata, "KR131");
    k_("B3 hiçbir şey yazılmadı", await durum(g), { uretim: null, kalem: "kl-inc-40:2:-,kl-inc-41:4:-", rez: null });
    await bYaz(b, [{ id: "kl-inc-41", siparis_id: "sp-inc-1", miktar: 3 }]);
    // B4: bölünen yeni kalemin kaynağı yok / bu yükün planlanan kalemi değil → plan dışı alanları nereden alacağı belirsiz: KR132.
    const y4 = planYuku({ istek: "b4" }); y4.kalemKaynak = {};
    k_("B4 kaynağı bildirilmemiş yeni kalem → KR132", (await a.rpc("uretim_planla", y4)).hata, "KR132");
    const y4b = planYuku({ istek: "b4b" }); y4b.kalemKaynak = { "kl-yeni": "kl-baska" };
    k_("B4 kaynağı bu yükte olmayan yeni kalem → KR132", (await a.rpc("uretim_planla", y4b)).hata, "KR132");
    k_("B4 hiçbir şey yazılmadı", await durum(g), BOS);
    await a.end(); await b.end(); await g.end(); sil(db); }

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
