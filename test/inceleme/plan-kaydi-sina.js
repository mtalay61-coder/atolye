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
// PLAN BAĞI KORUMASI (kapanış 3): eski istemcinin (1.744.221 öncesi / 210) REST yazmaları aynı yetkiyle taklit edilir (PostgREST insert / upsert /
//   delete, rpc/alt_yaz, rpc/uretim_sil). K1 emirden emre (KR136) · K2 bağ boşaltma (KR012) / planlı kalem silme (KR137) · K3 eski yoldan
//   planlama, bölünen parça dahil (KR135) · K4 siparişe bağlı ayrı emir (KR138) · K5 emir rezervasyonu (KR139) · K-O üç isteğin hepsi ·
//   M meşru yollar: 209 planla / geri al, eski geri alma, sipariş düzenleme, teslim upsert'i, hurda telafisi, bağsız emir, sipariş iptal /
//   silme (fis_bag_coz ve eski sıra), geçersiz bağ temizliği · Ç çöpten planlı emir (bilinçli ret) · A tek çağrıda bir satır reddi → hiçbiri ·
//   Y yönetici (JWT yok) serbest.
// SUNUCU DOĞRULAMALARI (kapanış 4): D1 ürün (KR140) · D2 beden (KR141) · D3 reçete onayı ve damgası (KR142) · D4 rezervasyon (KR143) ·
//   D5 kutu tercihi / kutusuz · D6 onay damgası (SQL ve istemci yolu). Fikstür: plan-kaydi-fikstur.sql (inc-bot reçetesi + onay).
//   G1–G3 (kapanış 5, bağımsız inceleme #404): geri almada başka planın bağı, işlem bayrağının ömrü, sayı tipleri / yeni satır alanları.
//   G4–G7 (kapanış 6, ikinci inceleme #404): KR144 planlı kalemin içeriği (+ meşru: fiyat, bağsız kalem, eski geri alma, renk adı
//   değişikliği), geri almada model başına korunum, JSON türleri / aşama / ek, 6 ondalık, boşluklu bağ numarası.
// BOZMA=dogrula (pln_plan_dogrula çağrısı kalkar) · BOZMA=kilit (fis_kalem_kilitle + sipariş kilidi kalkar) · BOZMA=once (önceki hâl denetimi kalkar) · BOZMA=koruma (üç koruma tetikleyicisi
// kalkar): atılabilir kopyada; beklenen KIRMIZI.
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
  if (BOZMA === "dogrula") uygula(def("public.uretim_planla(jsonb)").replace("perform public.pln_plan_dogrula(v_uretim, v_kalem, v_once, v_rez);", ""));
  if (BOZMA === "koruma") uygula("drop trigger pln_bag_koru on public.siparis_kalemleri; drop trigger pln_emir_koru on public.uretim; drop trigger pln_rez_koru on public.stok_rezervasyonlari");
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
  // Eski istemcinin REST isteği (PostgREST: tek ifade = tek işlem): hata kodu ve iletisi döner, yazma geri alınır.
  c.rest = async (sql, prm = []) => {
    await c.basla();
    try { const r = await c.query(sql, prm); await c.query("commit"); return { n: r.rowCount }; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message) }; }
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
  // Bölünen yeni kalemin kaynağı (v1.744.221 kapanış: sunucu yeni kalemin plan dışı alanlarını KAYNAĞIN SUNUCUDAKİ hâlinden kurar).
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
    k_("P4 B → KR131", rb.hata, BOZMA && !["koruma", "dogrula"].includes(BOZMA) ? undefined : "KR131");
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

  // ══ PLAN BAĞI KORUMASI (kapanış 3) ══
  // Eski istemcinin yazmaları (≤ 1.744.219, 078 planlaUretim parçalı yol): POST uretim → rpc/alt_yaz siparis_kalemleri → POST stok_rezervasyonlari.
  const KALEM = (id, beden, miktar, planlama, sira, ek = {}) => ({ id, siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot",
    renk: "1054 - Siyah/Vizon Yılan", beden, miktar, karsilanan: 0, planlama, sira, ...ek });
  const eskiEmir = (c, id, no, { rez = "sp-inc-1", hurda = false, adet = 5 } = {}) => c.rest(
    `insert into public.uretim (id, siparis_no, takip_kodu, urun_id, model, renk, adet, asama, rezervasyon_siparis_id, hurda_telafisi_mi, stoga_eklendi_mi)
     values ($1, $2, $2, 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', $3, 'Planlandı', $4, $5, false)`, [id, no, adet, rez, hurda]);
  const eskiRez = (c, id, no, { sid = "sp-inc-1" } = {}) => c.rest(
    `insert into public.stok_rezervasyonlari (id, urun_id, urun_ad, birim, siparis_id, siparis_no, uretim_no, miktar, tuketilen, tarih)
     values ($1, 'ekr-bot', 'Ekran Bot', 'Adet', $2, 'SAT-9001', $3, 2.5, 0, now())`, [id, sid, no]);
  const eskiKalem = (c, satirlar, silinecek = []) => c.rpc("alt_yaz", { siparis_kalemleri: { satirlar, sil: silinecek } });
  const ref = (no) => ({ tip: "Üretim", referansNo: no });

  { console.log("K-O — eski yolun üç isteği (boş sipariş): emir, bağ + bölme, rezervasyon — hepsi açık ret, hiçbir şey yazılmaz"); const db = yeniDb(); const e = await istemci(db); const g = await gozcu(db);
    const r1 = await eskiEmir(e, "uretim-eski", "10001");
    k_("K4 siparişe bağlı ayrı emir (POST uretim) → KR138", r1.hata, "KR138");
    k_("K4 ileti açık (sürüm + hiçbir kayıt değişmedi)", /1\.744\.221/.test(r1.ileti || "") && /Hiçbir kayıt değişmedi/.test(r1.ileti || ""), true);
    const r2 = await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, ref("10001"), 0), KALEM("kl-inc-41", "41", 1, ref("10001"), 1), KALEM("kl-eski-b", "41", 2, null, 2)]);
    k_("K3 eski yoldan planlama (alt_yaz bağ + bölme) → KR135", r2.hata, "KR135");
    k_("K3 ileti kalem kimliğini taşır ama satır ayırma biçiminde DEĞİL (030 kuralReddiOku: bütün yazma incelemeye, kalan parça tek başına gitmez)",
      /kl-inc-4[01]/.test(r2.ileti || "") && !/\((?:stk_hareket|kalem|sipariş)\s+/.test(r2.ileti || ""), true);
    const r3 = await eskiRez(e, "srez-eski", "10001");
    k_("K5 emir rezervasyonu (POST stok_rezervasyonlari) → KR139", r3.hata, "KR139");
    k_("K-O hiçbir şey yazılmadı", await durum(g), BOS);
    // Bölünen parça TEK başına (yeni kalem satırı Üretim bağıyla) da durur.
    const r4 = await eskiKalem(e, [KALEM("kl-eski-p", "41", 1, ref("10001"), 3)]);
    k_("K3 yeni kalem satırı Üretim bağıyla (INSERT) → KR135", r4.hata, "KR135");
    const r5 = await e.rest(`insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, planlama, sira)
      values ('kl-eski-r', 'sp-inc-1', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '41', 1, 0, $1, 4)`, [ref("10001")]);
    k_("K3 doğrudan REST kalem ekleme zaten kapalı (alt v2: yalnız alt_yaz) → 42501", r5.hata, "42501");
    k_("K-O hâlâ hiçbir şey yazılmadı", await durum(g), BOS);
    await e.end(); await g.end(); sil(db); }

  { console.log("K-O5 — yeni istemci planladı (10001); bayat eski ekran kendi emrini açıp bağı ona çevirmek ister"); const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    k_("K-O5 yeni plan yazıldı", await durum(g), PLANLI);
    k_("K4 bayat eski emir 10002 (POST uretim) → KR138", (await eskiEmir(e, "uretim-eski", "10002")).hata, "KR138");
    // Bayat eski ekran: kalemler bölünmemiş, planlama boş görünüyordu → kendi planını yazar (O5'teki bozma).
    const r = await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, ref("10002"), 0), KALEM("kl-inc-41", "41", 3, ref("10002"), 1)]);
    k_("K1 emirden emre geçiş (10001 → 10002) → KR136", r.hata, "KR136");
    k_("K5 bayat eski rezervasyon (10002) → KR139", (await eskiRez(e, "srez-eski", "10002")).hata, "KR139");
    k_("K5 aynı numaraya ikinci rezervasyon (10001, emir var) → KR139", (await eskiRez(e, "srez-eski2", "10001")).hata, "KR139");
    k_("K-O5 yeni plan bozulmadı (tek emir, bağ, bölme, rezervasyon)", await durum(g), PLANLI);
    // Emir başka yoldan (yönetici / eski kurulum) var olsa bile bağ çevrilemez.
    psql(db, "insert into public.uretim (id, siparis_no, urun_id, renk, adet, asama, rezervasyon_siparis_id) values ('uretim-y', '10002', 'inc-bot', '1054 - Siyah/Vizon Yılan', 5, 'Planlandı', 'sp-inc-1') on conflict do nothing");
    k_("K1 hedef emir varken de → KR136", (await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, ref("10002"), 0)])).hata, "KR136");
    k_("K1 Üretim bağı Satınalma'ya çevrilemez → KR136", (await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, { tip: "Satınalma", referansNo: "ALS-1" }, 0)])).hata, "KR136");
    psql(db, "delete from public.uretim where id = 'uretim-y'");
    // K2: bağı boşaltma (mevcut KR012) ve planlı kalemi silme (KR137) — bayat sipariş düzenlemesi.
    k_("K2 bağı boşaltma, emir dururken → KR012 (mevcut koruma)", (await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, null, 0)])).hata, "KR012");
    const rs = await eskiKalem(e, [], ["kl-inc-40"]);
    k_("K2 planlı kalemi silme (alt_yaz sil) → KR137", rs.hata, "KR137");
    k_("K2 doğrudan REST kalem silme zaten kapalı (alt v2) → 42501", (await e.rest("delete from public.siparis_kalemleri where id = 'kl-inc-41'")).hata, "42501");
    // Bölünmemiş eski görünümle kalanı yazmak: asıl kalem (kl-inc-41) bağıyla gelir, miktar 3 → bağ aynı, yalnız miktar şişer mi?
    // Bayat ekran kalemi BAĞSIZ gördüğü için planlama boş gönderir. Kapanış 6'dan önce KR012 (bağ boşaltma); şimdi miktar da değiştiği için
    // aynı tetikleyici sırasıyla önce pln_bag_koru'nun KR144'ü (planlı kalemin miktarı) durdurur — ret aynı, kod KR144.
    k_("K2 bayat bölünmemiş görünüm (41 → 3, bağ boş) → KR144 (miktar) — önce KR012", (await eskiKalem(e, [KALEM("kl-inc-41", "41", 3, null, 1)])).hata, "KR144");
    // Aynı miktarla (yalnız bağ boş) mevcut KR012 korunur.
    k_("K2 bağ boş, miktar aynı → KR012 (mevcut koruma)", (await eskiKalem(e, [KALEM("kl-inc-41", "41", 1, null, 1)])).hata, "KR012");
    k_("K-O5 son hâl = yeni plan", await durum(g), PLANLI);
    await a.end(); await e.end(); await g.end(); sil(db); }

  { console.log("K3b — plan geri alındıktan sonra kalem eski yoldan yeniden planlanamaz; çöpten planlı emir geri gelmez (bilinçli)"); const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const rg = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001"));
    k_("M 209 plan geri alma çalışır (koruma takılmaz)", { s: rg.silindi, h: rg.hata }, { s: true, h: undefined });
    k_("M geri alma sonrası boş", await durum(g), BOS);
    k_("K3 yeniden planlama eski yoldan → KR135", (await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, ref("10001"), 0)])).hata, "KR135");
    const rc = await eskiEmir(e, "uretim-x", "10001", { adet: 3 });
    k_("Ç çöpten planlı emir geri yükleme (siparişe bağlı) → KR138 açık ret", rc.hata, "KR138");
    k_("Ç ileti yeniden planlamayı söyler", /Siparişten yeniden planlayın/.test(rc.ileti || ""), true);
    const r2 = await a.rpc("uretim_planla", planYuku({ istek: "pln-2", ek: "2" }));
    k_("M 209 yeniden planlama çalışır", r2.hata, undefined);
    await a.end(); await e.end(); await g.end(); sil(db); }

  { console.log("M — eski istemcinin plan geri alması (rpc/uretim_sil → bağ boşalt + birleştir → rezervasyon sil) çalışmaya devam eder"); const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const rs = await e.rpc("uretim_sil", { id: "uretim-x", sebep: "Üretim 10001 silindi" });
    k_("M eski geri alma 1: uretim_sil", rs && rs.hata, undefined);
    const rk = await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, null, 0), KALEM("kl-inc-41", "41", 3, null, 1)], ["kl-yeni"]);
    k_("M eski geri alma 2: bağ boşalt + bölünen kalemi birleştir (emir yok → serbest)", rk && rk.hata, undefined);
    const rr = await e.rest("delete from public.stok_rezervasyonlari where uretim_no = '10001'");
    k_("M eski geri alma 3: rezervasyon silme", rr.hata, undefined);
    k_("M eski geri alma sonrası boş", await durum(g), BOS);
    await a.end(); await e.end(); await g.end(); sil(db); }

  { console.log("M — öteki meşru yollar: sipariş düzenleme, teslim upsert'i, hurda telafisi, bağsız emir, geçersiz bağ temizliği"); const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const rd = await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, ref("10001"), 0, { fiyat: 55 })]);
    k_("M sipariş düzenleme (bağ aynı, fiyat değişir)", rd && rd.hata, undefined);
    // Teslim / proses: istemci uretim satırını upsert eder (on conflict) — rezervasyon_siparis_id aynı.
    const ru = await e.rest(`insert into public.uretim (id, siparis_no, urun_id, renk, adet, asama, rezervasyon_siparis_id)
      values ('uretim-x', '10001', 'inc-bot', '1054 - Siyah/Vizon Yılan', 3, 'Kesimde', 'sp-inc-1')
      on conflict (id) do update set asama = excluded.asama, rezervasyon_siparis_id = excluded.rezervasyon_siparis_id`);
    k_("M teslim / proses: var olan emrin upsert'i (bağ aynı)", ru.hata, undefined);
    const rz = await e.rest(`insert into public.stok_rezervasyonlari (id, urun_id, siparis_id, uretim_no, miktar, tuketilen)
      values ('srez-x', 'ekr-bot', 'sp-inc-1', '10001', 1.5, 1) on conflict (id) do update set tuketilen = excluded.tuketilen, uretim_no = excluded.uretim_no, siparis_id = excluded.siparis_id`);
    k_("M teslim: rezervasyonun tüketileni (upsert, emir / sipariş aynı)", rz.hata, undefined);
    k_("M hurda telafisi emri (siparişe bağlı, hurda_telafisi_mi)", (await eskiEmir(e, "uretim-h", "10002", { hurda: true, adet: 1 })).hata, undefined);
    k_("M bağsız (stoğa) emir", (await eskiEmir(e, "uretim-s", "10003", { rez: null, adet: 1 })).hata, undefined);
    k_("K4 bağsız emri sonradan siparişe bağlama → KR138", (await e.rest("update public.uretim set rezervasyon_siparis_id = 'sp-inc-1' where id = 'uretim-s'")).hata, "KR138");
    k_("K5 rezervasyonu başka emre çevirme → KR139", (await e.rest("update public.stok_rezervasyonlari set uretim_no = '10003' where id = 'srez-x'")).hata, "KR139");
    k_("M emir rezervasyonu olmayan (siparişe) rezervasyon", (await e.rest(`insert into public.stok_rezervasyonlari (id, urun_id, siparis_id, miktar, tuketilen)
      values ('srez-sip', 'ekr-bot', 'sp-inc-1', 1, 0)`)).hata, undefined);
    // Geçersiz bağ: emir başka yoldan silinmiş (yönetici) → bağı temizlemek serbest.
    psql(db, "delete from public.uretim where id = 'uretim-x'");
    k_("M geçersiz (emri silinmiş) bağın temizliği", (await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, null, 0, { fiyat: 55 })])).hata, undefined);
    await a.end(); await e.end(); await g.end(); sil(db); }

  { console.log("M — sipariş iptali / silme planlı siparişte: fis_bag_coz (1.744.8+) ve eski sıra (önce emir bağı, sonra sipariş)"); const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const r = await a.rpc("fis_bag_coz", { siparisId: "sp-inc-1", siparisNo: "SAT-9001", sil: true });
    k_("M sipariş silme (fis_bag_coz sil) koruma takılmaz", r && r.hata ? `${r.hata} ${r.ileti}` : null, null);
    k_("M emir kaldı, sipariş bağı çözüldü; kalem / rezervasyon gitti", (await g.query(`select (select string_agg(siparis_no || ':' || coalesce(rezervasyon_siparis_id, '-'), ',') from public.uretim) u,
      (select count(*)::int from public.siparis_kalemleri where siparis_id = 'sp-inc-1') k, (select count(*)::int from public.stok_rezervasyonlari) r`)).rows[0], { u: "10001:-", k: 0, r: 0 });
    await a.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const r1 = await e.rest("update public.uretim set rezervasyon_siparis_id = null where rezervasyon_siparis_id = 'sp-inc-1'");
    const r2 = await e.rest("delete from public.stok_rezervasyonlari where siparis_id = 'sp-inc-1'");
    const r3 = await e.rest("delete from public.siparisler where id = 'sp-inc-1'");
    // DÖRT BÖLÜM KAPANIŞI (KR145): "eski sıra" yalnız fiş defteri KURULU OLMAYAN sunucuda kullanılır (087: fisKesYolu yoksa); 174 fiş
    // defterini gerektirir, yani 174 kuruluyken bu sıra meşru istemciden gelmez. İlk adımı (sipariş açıkken emrin bağını çözmek) artık
    // KR145 ile durur; sipariş silme de emir hâlâ bağlı olduğundan KR137. Rezervasyon silme (r2) korunmuyor — sipariş ve plan yerinde kalır.
    k_("M eski sıra (174 kuruluyken oluşmaz): emir bağı KR145, sipariş silme KR137", [r1.hata, r2.hata, r3.hata], ["KR145", undefined, "KR137"]);
    k_("M eski sıra son hâl: emir ve sipariş yerinde", [(await durum(g)).uretim, (await g.query("select count(*)::int n from public.siparisler where id = 'sp-inc-1'")).rows[0].n], ["10001:3", 1]);
    await a.end(); await e.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const r = await a.rpc("fis_bag_coz", { siparisId: "sp-inc-1", siparisNo: "SAT-9001", sil: false });
    k_("M sipariş iptali (fis_bag_coz) koruma takılmaz", r && r.hata ? `${r.hata} ${r.ileti}` : null, null);
    await a.end(); await g.end(); sil(db); }

  { console.log("A — tek alt_yaz çağrısında bir satır reddedilirse hiçbiri yazılmaz"); const db = yeniDb(); const e = await istemci(db); const g = await gozcu(db);
    const r = await eskiKalem(e, [KALEM("kl-inc-40", "40", 2, null, 0, { fiyat: 11 }), KALEM("kl-inc-41", "41", 3, ref("10001"), 1, { fiyat: 11 })]);
    k_("A ikinci satır KR135", r.hata, "KR135");
    k_("A birinci satırın fiyatı da yazılmadı", (await g.query("select fiyat::float f from public.siparis_kalemleri where id = 'kl-inc-40'")).rows[0].f, 0);
    await e.end(); await g.end(); sil(db); }

  { console.log("Y — SQL Editor / yönetici (JWT yok) korumadan geçer (bakım; auth.jwt() boş)"); const db = yeniDb(); const g = await gozcu(db);
    psql(db, "insert into public.uretim (id, siparis_no, urun_id, renk, adet, asama, rezervasyon_siparis_id) values ('uretim-y', '10009', 'inc-bot', '1054 - Siyah/Vizon Yılan', 2, 'Planlandı', 'sp-inc-1'); update public.siparis_kalemleri set planlama = '{\"tip\":\"Üretim\",\"referansNo\":\"10009\"}' where id = 'kl-inc-40'");
    k_("Y yönetici yazması geçti", (await durum(g)).kalem, "kl-inc-40:2:10009,kl-inc-41:3:-");
    await g.end(); sil(db); }

  // SUNUCU DOĞRULAMALARI (kapanış 4; KR140–KR143). Kullanıcı: "Reçete onayı, ürün/renk/beden uygunluğu ve rezervasyon miktarı sunucuda
  // doğrulansın. İstemciden gelen hesap doğrudan doğru kabul edilmesin." Her ret sonrası üç tabloda hiçbir şey yazılmamış olmalı (BOS).
  { console.log("D — sunucu doğrulamaları: ürün (KR140), beden (KR141), reçete onayı (KR142), rezervasyon (KR143)");
    const dene = async (ad, hazirla, yukDegis, beklenen) => {
      const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      if (hazirla) psql(db, hazirla);
      const y = planYuku(); if (yukDegis) yukDegis(y);
      const r = await a.rpc("uretim_planla", y);
      const ok = k_(`${ad} → ${beklenen || "geçer"}`, r.hata || null, beklenen || null);
      if (!ok && r.ileti) console.log(`      ileti: ${r.ileti}`);
      if (beklenen) k_(`${ad} hiçbir şey yazılmadı`, await durum(g), BOS); else k_(`${ad} planlandı`, (await durum(g)).uretim, "10001:3");
      await a.end(); await g.end(); sil(db); return r;
    };
    const URUN = "update public.urunler set ";
    const W = " where id = 'inc-bot'";
    await dene("D0 onaylı reçete + doğru yük", null, null, null);
    await dene("D1 ürün satın alınan", `${URUN} ek = ek || '{"satinAlinan": true}'${W}`, null, "KR140");
    await dene("D1 ürün pasif", `${URUN} pasif = true${W}`, null, "KR140");
    await dene("D1 ürün Mamul değil", `${URUN} kategori = 'Hammadde'${W}`, null, "KR140");
    await dene("D1 ürün kartı yok (emir başka ürün kimliği)", null, (y) => { y.uretim[0].urun_id = "yok-urun"; }, "KR132");   // kalem ↔ emir ürünü önce (KR132)
    await dene("D2 beden dağılımı kalemlerle uyuşmuyor (40:3 41:0)", null, (y) => { y.uretim[0].beden_miktarlari = [{ beden: "40", miktar: 3 }]; }, "KR141");
    await dene("D2 beden adı yanlış (42)", null, (y) => { y.uretim[0].beden_miktarlari = [{ beden: "40", miktar: 2 }, { beden: "42", miktar: 1 }]; }, "KR141");
    await dene("D3 reçete onayı yok", `${URUN} ek = ek - 'receteOnay'${W}`, null, "KR142");
    await dene("D3 reçete onay imzası boş", `${URUN} ek = jsonb_set(ek, '{receteOnay,imza}', '""')${W}`, null, "KR142");
    await dene("D3 onaydan sonra reçete değişti (miktar 0,6; onay aynı)", `${URUN} recete = jsonb_set(recete, '{0,miktar}', '0.6')${W}`, null, "KR142");
    await dene("D3 yalnız hammadde adı değişti (imza dışı) — onay geçerli", `${URUN} recete = jsonb_set(recete, '{0,hammaddeAd}', '"Ekran Bot Yeni Ad"')${W}`, null, null);
    await dene("D3 yalnız satır sırası / sayı yazımı (0.50) değişti — onay geçerli",
      `${URUN} recete = jsonb_build_array(jsonb_set(recete -> 0, '{miktar}', '0.50'::jsonb))${W}`, null, null);
    await dene("D3 bayat istemci onayı damgasız geri yazdı (imza aynı) — damga korunur, geçer",
      `${URUN} ek = jsonb_set(ek, '{receteOnay}', (ek -> 'receteOnay') - 'sunucuOzet')${W}`, null, null);
    await dene("D3 reçete değişti + yeniden onay (yeni imza) → yeni miktarla geçer",
      `${URUN} recete = jsonb_set(recete, '{0,miktar}', '0.6')${W}; ${URUN} ek = jsonb_set(ek, '{receteOnay,imza}', '"fikstur-2"')${W}`,
      (y) => { y.rezervasyonlar[0].miktar = 1.8; }, null);
    await dene("D3 reçete boş", `${URUN} recete = '[]'${W}`, null, "KR142");
    await dene("D3 miktarsız satır", `${URUN} recete = jsonb_set(recete, '{0,miktar}', '0')${W}; ${URUN} ek = jsonb_set(ek, '{receteOnay,imza}', '"f3"')${W}`, null, "KR142");
    await dene("D3 geçmişten gelen renk onaylanmamış", `${URUN} recete = jsonb_set(recete, '{0,renkGecmisten}', 'true')${W}`, null, "KR142");
    await dene("D3 reçetede emrin rengine satır yok", `${URUN} recete = jsonb_set(recete, '{0,mamulRenk}', '"Başka Renk"')${W}; ${URUN} ek = jsonb_set(ek, '{receteOnay,imza}', '"f4"')${W}`, null, "KR142");
    await dene("D4 rezervasyon fazla (×10)", null, (y) => { y.rezervasyonlar[0].miktar = 15; }, "KR143");
    await dene("D4 rezervasyon eksik (0,5 az)", null, (y) => { y.rezervasyonlar[0].miktar = 1; }, "KR143");
    await dene("D4 rezervasyon hiç yok", null, (y) => { y.rezervasyonlar = []; }, "KR143");
    await dene("D4 rezervasyon reçetede olmayan hammaddeye", null, (y) => { y.rezervasyonlar[0].urun_id = "inc-bot"; }, "KR143");
    await dene("D4 rezervasyon başka renkte", null, (y) => { y.rezervasyonlar[0].renk = "Kırmızı"; }, "KR143");
    await dene("D4 rezervasyon iki kez (aynı satır ikinci kimlikle)", null, (y) => { y.rezervasyonlar.push({ ...y.rezervasyonlar[0], id: "srez-x2" }); }, "KR143");
    // Kapanış 5: tüketilen sıfır değilse yük denetimi (KR132, G3) KR143'ten önce durdurur.
    await dene("D4 rezervasyon tüketilmiş gösteriliyor", null, (y) => { y.rezervasyonlar[0].tuketilen = 0.5; }, "KR132");
    // Kutu (değişken ambalaj): emirde kutu rengi seçilmişse rezervasyon O renkte; kutusuz emirde kutu rezervasyonu yok.
    const KUTU = `insert into public.urunler (id, ad, kategori, malzeme_tipi) values ('inc-kutu', 'İnceleme Kutu', 'Hammadde', 'Ambalaj');
      ${URUN} recete = recete || jsonb_build_array(jsonb_build_object('id', 'rs-inc-2', 'hammaddeUrunId', 'inc-kutu', 'hammaddeAd', 'İnceleme Kutu', 'renk', 'Beyaz',
        'mamulRenk', '1054 - Siyah/Vizon Yılan', 'mamulBeden', 'Tüm Bedenler', 'miktar', 1, 'proses', 'Paketleme')),
        ek = jsonb_set(ek, '{receteOnay,imza}', '"kutu"')${W}`;
    const kutuRez = (renk) => ({ id: "srez-k", urun_id: "inc-kutu", urun_ad: "İnceleme Kutu", renk, beden: null, birim: "Adet", siparis_id: "sp-inc-1",
      siparis_no: "SAT-9001", uretim_no: "«URT1»", miktar: 3, tuketilen: 0, tarih: "2026-12-06T10:00:00Z" });
    await dene("D5 kutu: tercih yok → reçetedeki renk (Beyaz)", KUTU, (y) => { y.rezervasyonlar.push(kutuRez("Beyaz")); }, null);
    await dene("D5 kutu: tercih Siyah → rezervasyon Siyah", KUTU, (y) => { y.uretim[0].ambalaj = { renk: "Siyah" }; y.rezervasyonlar.push(kutuRez("Siyah")); }, null);
    await dene("D5 kutu: tercih Siyah, istemci Beyaz gönderdi", KUTU, (y) => { y.uretim[0].ambalaj = { renk: "Siyah" }; y.rezervasyonlar.push(kutuRez("Beyaz")); }, "KR143");
    await dene("D5 kutu: kutusuz emir → kutu rezervasyonu yok", KUTU, (y) => { y.uretim[0].ambalaj = { kutusuz: true }; }, null);
    await dene("D5 kutu: kutusuz emirde kutu rezervasyonu gönderildi", KUTU, (y) => { y.uretim[0].ambalaj = { kutusuz: true }; y.rezervasyonlar.push(kutuRez("Beyaz")); }, "KR143");
    // Damga: onay SQL'den / istemciden yazıldığında tetikleyici sunucu özetini ekler; reçete değişip onay aynı kalırsa eski özet kalır.
    { const db = yeniDb(); const g = await gozcu(db);
      const oz = () => psql(db, "select ek -> 'receteOnay' ->> 'sunucuOzet' from public.urunler where id = 'inc-bot'");
      const o1 = oz(); psql(db, `${URUN} recete = jsonb_set(recete, '{0,miktar}', '0.7')${W}`); const o2 = oz();
      psql(db, `${URUN} ek = jsonb_set(ek, '{receteOnay,imza}', '"yeni"')${W}`); const o3 = oz();
      k_("D6 damga: reçete değişince onay damgası değişmez, yeni onayla güncellenir", [o1 === o2, o2 !== o3, /^[0-9a-f]{32}$/.test(o3)], [true, true, true]);
      await g.end(); sil(db); }
    // Eski istemci yoluyla da (REST upsert, JWT'li) onay damgalanır — onay yolu sürümden bağımsız.
    { const db = yeniDb(); const e = await istemci(db);
      psql(db, `${URUN} ek = ek - 'receteOnay'${W}`);
      const r = await e.rest(`update public.urunler set ek = ek || '{"receteOnay": {"imza": "istemci", "onaylayan": "Ali"}}'::jsonb where id = 'inc-bot'`);
      k_("D6 istemci onayı (REST) damgalandı", [r.hata || null, /^[0-9a-f]{32}$/.test(psql(db, "select ek -> 'receteOnay' ->> 'sunucuOzet' from public.urunler where id = 'inc-bot'"))], [null, true]);
      // Damgasız eski onaya istemci kendi "sunucuOzet"ini yazamaz (imza aynı, damga yok → gelen damga atılır).
      // (174'ten önceki onayı taklit: damga tetikleyicisi kapalıyken damgası silinir — açıkken eski damgayı geri koyardı)
      psql(db, `alter table public.urunler disable trigger zz_pln_recete_onay_damga; ${URUN} ek = jsonb_set(ek, '{receteOnay}', (ek -> 'receteOnay') - 'sunucuOzet')${W}; alter table public.urunler enable trigger zz_pln_recete_onay_damga`);
      const sahte = await e.rest(`update public.urunler set ek = jsonb_set(ek, '{receteOnay,sunucuOzet}', '"sahte"') where id = 'inc-bot'`);
      k_("D6 damgasız onaya istemcinin yazdığı sahte damga atıldı", [sahte.hata || null, psql(db, "select coalesce(ek -> 'receteOnay' ->> 'sunucuOzet', '-') from public.urunler where id = 'inc-bot'")], [null, "-"]);
      await e.end(); sil(db); }
  }

  // ── KAPANIŞ 5 — bağımsız inceleme #404 bulguları (174 düzeltmesi). Önce: TABAN=pk174e (düzeltmesiz 174) → bu bölüm KIRMIZI. ──
  // İkinci emir (10002): P1'de bölünen bağsız kl-yeni (41 bedeni, 2 çift) ayrıca planlanır — "başka planın kalemi".
  const planYuku2 = (istek = "pln-2") => ({
    istek, siparisId: "sp-inc-1", noTaban: 10001, kalemKaynak: {},
    kalemOnce: [{ id: "kl-yeni", miktar: 2, karsilanan: 0, referansNo: null }],
    kalemSatirlari: [{ id: "kl-yeni", siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41",
      miktar: 2, karsilanan: 0, planlama: { tip: "Üretim", referansNo: "«URT1»" }, sira: 2 }],
    uretim: [{ id: "uretim-z", siparis_no: "«URT1»", takip_kodu: "«URT1»", urun_id: "inc-bot", model: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan",
      adet: 2, beden_miktarlari: [{ beden: "41", miktar: 2 }], proses_ilerleme: [], rezervasyon_siparis_id: "sp-inc-1", asama: "Planlandı",
      stoga_eklendi_mi: false, hurda_telafisi_mi: false, not_metni: "Kaynak: SAT-9001" }],
    rezervasyonlar: [{ id: "srez-z", urun_id: "ekr-bot", urun_ad: "Ekran Bot", renk: null, beden: null, birim: "Adet", siparis_id: "sp-inc-1",
      siparis_no: "SAT-9001", uretim_no: "«URT1»", miktar: 1, tuketilen: 0, tarih: "2026-12-06T10:00:00Z" }],
  });
  const IKI_EMIR = { uretim: "10001:3,10002:2", kalem: "kl-inc-40:2:10001,kl-inc-41:1:10001,kl-yeni:2:10002", rez: "10001:1.5,10002:1" };
  // 10001'in meşru geri alma yükü: kl-yeni başka emre bağlı, birleşmez (075 anahtarı farklı) — yükte yok.
  const geriAl10001 = (istek, ek = {}) => ({
    istek, id: "uretim-x", uretimNo: "10001", sebep: "Üretim 10001 silindi", stokIdler: [], cariIdler: [],
    kalemOnce: [{ id: "kl-inc-40", miktar: 2, karsilanan: 0, referansNo: "10001" }, { id: "kl-inc-41", miktar: 1, karsilanan: 0, referansNo: "10001" }],
    kalemSatirlari: [
      { id: "kl-inc-40", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 2, planlama: null, sira: 0 },
      { id: "kl-inc-41", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 1, planlama: null, sira: 1 }],
    kalemSil: [], ...ek });
  const ikiEmirKur = async () => {
    const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    const r1 = await a.rpc("uretim_planla", planYuku()); const r2 = await a.rpc("uretim_planla", planYuku2());
    if (r1.hata || r2.hata) throw new Error(`iki emir kurulamadı: ${JSON.stringify([r1, r2])}`);
    return { db, a, g };
  };
  const yeniKl41 = (m) => ({ id: "kl-inc-41", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: m, planlama: null, sira: 1 });
  { console.log("G1 — plan geri alma başka emrin (10002) bağına dokunamaz; meşru geri alma ve aynı plana bağlı parçaların birleşmesi çalışır");
    const vakalar = [
      ["G1a başka emrin kalemini birleştirme kılığında silmek (kalemSil kl-yeni → 10002 bağsız kalırdı)", geriAl10001("g1a", {
        kalemOnce: [{ id: "kl-inc-40", miktar: 2, karsilanan: 0, referansNo: "10001" }, { id: "kl-inc-41", miktar: 1, karsilanan: 0, referansNo: "10001" },
                    { id: "kl-yeni", miktar: 2, karsilanan: 0, referansNo: "10002" }],
        kalemSatirlari: [geriAl10001("x").kalemSatirlari[0], yeniKl41(3)], kalemSil: ["kl-yeni"] })],
      ["G1b başka emrin bağını aynı numarayla Satınalma'ya çevirmek", geriAl10001("g1b", {
        kalemOnce: [...geriAl10001("x").kalemOnce, { id: "kl-yeni", miktar: 2, karsilanan: 0, referansNo: "10002" }],
        kalemSatirlari: [...geriAl10001("x").kalemSatirlari,
          { id: "kl-yeni", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 2, planlama: { tip: "Satınalma", referansNo: "10002" }, sira: 2 }] })],
      ["G1c başka emrin bağını boşaltmak", geriAl10001("g1c", {
        kalemOnce: [...geriAl10001("x").kalemOnce, { id: "kl-yeni", miktar: 2, karsilanan: 0, referansNo: "10002" }],
        kalemSatirlari: [...geriAl10001("x").kalemSatirlari,
          { id: "kl-yeni", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 2, planlama: null, sira: 2 }] })],
      ["G1d bağsız miktarı başka emrin kalemine katmak (41: 1 → 0 değil, kl-yeni 2 → 3)", geriAl10001("g1d", {
        kalemOnce: [...geriAl10001("x").kalemOnce, { id: "kl-yeni", miktar: 2, karsilanan: 0, referansNo: "10002" }],
        kalemSatirlari: [geriAl10001("x").kalemSatirlari[0],
          { id: "kl-yeni", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 3, planlama: { tip: "Üretim", referansNo: "10002" }, sira: 2 }],
        kalemSil: ["kl-inc-41"] })],
    ];
    for (const [ad, yuk] of vakalar) {
      const { db, a, g } = await ikiEmirKur();
      const r = await a.rpc("uretim_plan_geri_al", yuk);
      k_(`${ad}: ret`, r.hata || "geçti", "KR132");
      k_(`${ad}: hiçbir kayıt değişmedi`, await durum(g), IKI_EMIR);
      await a.end(); await g.end(); sil(db);
    }
    { const { db, a, g } = await ikiEmirKur();
      const r = await a.rpc("uretim_plan_geri_al", geriAl10001("g1e"));
      k_("G1e meşru geri alma (10001) çalışır, 10002 dokunulmadan kalır", [r.hata || null, await durum(g)],
        [null, { uretim: "10002:2", kalem: "kl-inc-40:2:-,kl-inc-41:1:-,kl-yeni:2:10002", rez: "10002:1" }]);
      await a.end(); await g.end(); sil(db); }
    { const { db, a, g } = await ikiEmirKur();
      // Aynı plana (10002) bağlı iki parça: yönetici yolundan bölünür (JWT yok), meşru istemci geri almada ikisini birleştirir (075).
      psql(db, `update public.siparis_kalemleri set miktar = 1 where id = 'kl-yeni';
        insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, planlama, sira)
        select 'kl-yeni-b', siparis_id, urun_id, urun_ad, renk, beden, 1, 0, planlama, 3 from public.siparis_kalemleri where id = 'kl-yeni';`);
      const r = await a.rpc("uretim_plan_geri_al", geriAl10001("g1f", {
        kalemOnce: [...geriAl10001("x").kalemOnce, { id: "kl-yeni", miktar: 1, karsilanan: 0, referansNo: "10002" }, { id: "kl-yeni-b", miktar: 1, karsilanan: 0, referansNo: "10002" }],
        kalemSatirlari: [...geriAl10001("x").kalemSatirlari,
          { id: "kl-yeni", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 2, planlama: { tip: "Üretim", referansNo: "10002" }, sira: 2 }],
        kalemSil: ["kl-yeni-b"] }));
      k_("G1f aynı plana bağlı parçaların birleşmesi (meşru, 075) çalışır", [r.hata || null, await durum(g)],
        [null, { uretim: "10002:2", kalem: "kl-inc-40:2:-,kl-inc-41:1:-,kl-yeni:2:10002", rez: "10002:1" }]);
      await a.end(); await g.end(); sil(db); }
  }
  { console.log("G2 — işlem bayrağı işlevden sonra aynı işlemde kalmaz (başarılı dönüş ve tekrar / zatenVar dönüşü)");
    const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    // Eski istemcinin bağ yazması (rpc/alt_yaz, K1 ile aynı yol) aynı işlemde: kl-inc-40'ın Üretim bağı Satınalma'ya.
    const bozYaz = async () => { try { await a.query(`select public.alt_yaz($1::jsonb)`, [JSON.stringify({ siparis_kalemleri: { satirlar: [{ id: "kl-inc-40", siparis_id: "sp-inc-1", urun_id: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 2, planlama: { tip: "Satınalma", referansNo: "SA-1" }, sira: 0 }] } })]); await a.query("rollback"); return "geçti"; }
      catch (e) { await a.query("rollback").catch(() => {}); return e.code; } };
    const r1 = await a.rpc("uretim_planla", planYuku({ istek: "g2" }), { acik: true });
    k_("G2a planlamadan sonra aynı işlemde bağ başka plana çevrilemez (KR136)", [r1.hata || null, await bozYaz()], [null, "KR136"]);
    const r2 = await a.rpc("uretim_planla", planYuku({ istek: "g2b" }));
    const r3 = await a.rpc("uretim_planla", planYuku({ istek: "g2b" }), { acik: true });
    k_("G2b tekrar (zatenVar) dönüşünden sonra da korunur (KR136)", [r2.hata || null, r3.zatenVar, await bozYaz()], [null, true, "KR136"]);
    const r4 = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001", { istek: "g2c" }), { acik: true });
    let r5; try { await a.query(`insert into public.uretim (id, siparis_no, urun_id, adet, rezervasyon_siparis_id) values ('uretim-eski', '10009', 'inc-bot', 3, 'sp-inc-1')`); await a.query("rollback"); r5 = "geçti"; }
    catch (e) { await a.query("rollback").catch(() => {}); r5 = e.code; }
    k_("G2c plan geri almadan sonra aynı işlemde eski yoldan emir açılamaz (KR138)", [r4.hata || null, r5], [null, "KR138"]);
    k_("G2 sunucu: yalnız ilk (commit'li) plan", await durum(g), PLANLI);
    await a.end(); await g.end(); sil(db); }
  { console.log("G3 — sayı tipleri ve yeni emir / rezervasyon alanları (KR132; hiçbir kayıt değişmez)");
    const vakalar = [
      ["G3a rezervasyonda tuketilen \"1e3\" (metin)", (p) => { p.rezervasyonlar[0].tuketilen = "1e3"; }],
      ["G3b rezervasyon miktarı metin \"1.5\"", (p) => { p.rezervasyonlar[0].miktar = "1.5"; }],
      ["G3c emir adedi metin \"3\"", (p) => { p.uretim[0].adet = "3"; }],
      ["G3d beden miktarı metin", (p) => { p.uretim[0].beden_miktarlari[0].miktar = "2"; }],
      ["G3e emir hurda telafisi işaretli", (p) => { p.uretim[0].hurda_telafisi_mi = true; }],
      ["G3f emir stoğa eklenmiş işaretli", (p) => { p.uretim[0].stoga_eklendi_mi = true; }],
      ["G3g emrin prosesi tamamlanmış", (p) => { p.uretim[0].proses_ilerleme = [{ ad: "Kesim", tamamlandiMi: true, atamalar: [] }]; }],
      ["G3h emrin prosesinde atama var", (p) => { p.uretim[0].proses_ilerleme = [{ ad: "Kesim", tamamlandiMi: false, atamalar: [{ calisanId: "c1", adet: 3 }] }]; }],
      ["G3i kalemsiz 0 adetli ikinci emir", (p) => { p.uretim.push({ ...p.uretim[0], id: "uretim-bos", siparis_no: "«URT2»", takip_kodu: "«URT2»", adet: 0, beden_miktarlari: [] }); }],
    ];
    for (const [ad, boz_] of vakalar) {
      const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      const p = planYuku({ istek: ad.slice(0, 3) }); boz_(p);
      const r = await a.rpc("uretim_planla", p);
      k_(`${ad}: ret + hiçbir kayıt değişmedi`, [r.hata || "geçti", await durum(g)], ["KR132", BOS]);
      await a.end(); await g.end(); sil(db);
    }
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      const p = planYuku({ istek: "g3j" }); delete p.rezervasyonlar[0].tuketilen;
      const r = await a.rpc("uretim_planla", p);
      k_("G3j tuketilen gönderilmezse (eski biçim) planlama çalışır", [r.hata || null, await durum(g)], [null, PLANLI]);
      await a.end(); await g.end(); sil(db); }
  }

  // ── KAPANIŞ 6 — ikinci bağımsız inceleme #404 bulguları 1, 3–6. Önce: TABAN=<kapanış 5 şablonu> → bu bölüm KIRMIZI. ──
  const RENK = "1054 - Siyah/Vizon Yılan";
  const kl = (id, beden, miktar, ref, sira, ek2 = {}) => ({ id, siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: RENK, beden, miktar,
    planlama: ref ? { tip: "Üretim", referansNo: ref } : null, sira, ...ek2 });
  const altYaz = (c, satirlar, silinecek = []) => c.rpc("alt_yaz", { siparis_kalemleri: { satirlar, sil: silinecek } });
  { console.log("G4 — KR144 planlı kalemin miktarı / ürünü / rengi / bedeni eski yoldan değişmez (bağ aynı kalsa da); meşru yollar çalışır");
    const vakalar = [
      ["G4a miktar 1 → 3 (bağ aynı)", [kl("kl-inc-41", "41", 3, "10001", 1)], []],
      ["G4b bölme: planlı 40 kalemi 2 → 1 + aynı çağrıda bağsız 1'lik yeni kalem (sonra yeniden planlanırdı)", [kl("kl-inc-40", "40", 1, "10001", 0), kl("kl-bol", "40", 1, null, 5)], []],
      ["G4c beden 41 → 42", [kl("kl-inc-41", "42", 1, "10001", 1)], []],
      ["G4d ürün başka modele", [{ ...kl("kl-inc-41", "41", 1, "10001", 1), urun_id: "ekr-bot" }], []],
      ["G4e renk başka renge", [{ ...kl("kl-inc-41", "41", 1, "10001", 1), renk: "Taba" }], []],
    ];
    for (const [ad, satirlar, sil_] of vakalar) {
      const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      const r = await altYaz(e, satirlar, sil_);
      k_(`${ad}: ret + hiçbir kayıt değişmedi`, [r.hata || "geçti", await durum(g)], ["KR144", PLANLI]);
      await a.end(); await e.end(); await g.end(); sil(db);
    }
    { const db = yeniDb(); const a = await istemci(db); const e = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      const r1 = await altYaz(e, [kl("kl-inc-41", "41", 1, "10001", 1, { fiyat: 99 })]);
      k_("G4f meşru: planlı kalemin fiyatı / sırası (miktar, model, bağ aynı) yazılır", [r1.hata || null, psql(db, "select fiyat from public.siparis_kalemleri where id = 'kl-inc-41'")], [null, "99"]);
      const r2 = await altYaz(e, [kl("kl-yeni", "41", 5, null, 2)]);
      k_("G4g meşru: bağsız kalemin miktarı değişir (KR144 yalnız planlı kalemde)", [r2.hata || null, (await durum(g)).kalem], [null, "kl-inc-40:2:10001,kl-inc-41:1:10001,kl-yeni:5:-"]);
      // Eski istemcinin geri alması: önce emir silinir (rpc/uretim_sil), sonra kalem birleştirilir — emir yokken miktar serbest.
      const rs = await e.rpc("uretim_sil", { id: "uretim-x", sebep: "eski geri alma" });
      const r3 = await altYaz(e, [kl("kl-inc-41", "41", 3, null, 1)], []);
      k_("G4h meşru: emir silindikten sonra (eski geri alma sırası) miktar değişir", [rs.hata || null, r3.hata || null], [null, null]);
      await a.end(); await e.end(); await g.end(); sil(db); }
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      // Renk adı değişikliği (tanim_renk_ad_degistir, B1) bütün kalemlerde adı değiştirir — planlı kalem dahil; aynı işlemde emrin rengi de.
      const once = psql(db, "select string_agg(id || '=' || renk, ',' order by id) from public.siparis_kalemleri");
      const r = await a.rpc("tanim_renk_ad_degistir", { renk_id: "r-vizon", yeni_ad: "Vizon Piton", eski_ad: "Vizon Yılan" });
      const sonra = psql(db, "select string_agg(id || '=' || renk, ',' order by id) from public.siparis_kalemleri");
      const emir = psql(db, "select renk from public.uretim where siparis_no = '10001'");
      k_("G4i meşru: renk adı değişikliği planlı kalemde de çalışır (KR144 durdurmaz), emir aynı adı alır", [r.hata || null, once !== sonra, emir === sonra.split(",")[0].split("=")[1]], [null, true, true]);
      // G4j (kapanış 6, üçüncü inceleme bulgusu): BAYAT CİHAZ ad değişikliğinden sonra planlı kalemi önbellekteki ESKİ adla yazar (yalnız
      // fiyat değişmiş). B1 tetikleyicisi tanim_ad_guncelle eski adı güncel ada çevirir — ama ad sırasıyla pln_bag_koru'dan SONRA çalışır;
      // KR144 çevrilmemiş adı görüp "renk değişti" saymamalı. Önce: KR144 ret (meşru yazma duruyordu).
      const r4 = await a.rpc("alt_yaz", { siparis_kalemleri: { satirlar: [{ ...kl("kl-inc-41", "41", 1, "10001", 1), renk: RENK, fiyat: 77 }], sil: [] } });
      k_("G4j meşru: bayat cihaz eski renk adıyla yazar (yalnız fiyat) → kabul, ad güncel ada çevrilir", [r4.hata || null,
        psql(db, "select fiyat || '|' || renk from public.siparis_kalemleri where id = 'kl-inc-41'")], [null, "77|" + sonra.split(",").find(x => x.startsWith("kl-inc-41=")).split("=")[1]]);
      // Eski adla gelip GERÇEKTEN başka renge geçen yazma yine durur (çeviri yalnız aynı rengin eski adı için).
      const r5 = await a.rpc("alt_yaz", { siparis_kalemleri: { satirlar: [{ ...kl("kl-inc-41", "41", 1, "10001", 1), renk: "Taba" }], sil: [] } });
      k_("G4j ret: ad değişikliğinden sonra başka renge geçiş yine KR144", r5.hata || "geçti", "KR144");
      // Upsert (alt_yaz) yolunda BEFORE INSERT tetikleyicisi adı ZATEN çevirir, on conflict güncellemesi çevrilmiş EXCLUDED'ı yazar —
      // pln_bag_koru (BEFORE UPDATE) çevrilmiş adı görür. Düz UPDATE (doğrudan REST PATCH) yolunda çeviri pln_bag_koru'dan SONRA olurdu;
      // ama oturumlu istemcinin tabloda UPDATE yetkisi yok (yalnız SELECT) — o yol yok. İnceleme bulgusu bu yüzden gerçek yetkiyle oluşmuyor;
      // bu madde yetki değişirse KR144 renk dalının yeniden ele alınması gerektiğini kayda geçirir.
      const r6 = await a.rest("update public.siparis_kalemleri set renk = $1, fiyat = 55 where id = 'kl-inc-41'", [RENK]);
      k_("G4j doğrudan PATCH yolu yok: oturumlu istemcinin UPDATE yetkisi yok (42501), kayıt değişmedi", [r6.hata || null,
        psql(db, "select fiyat from public.siparis_kalemleri where id = 'kl-inc-41'")], ["42501", "77"]);
      await a.end(); await g.end(); sil(db); }
  }
  { console.log("G5b — geri almada miktar başka bedene / modele taşınamaz (korunum [sipariş, ürün, renk, beden] başına)");
    const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
    await a.rpc("uretim_planla", planYuku());
    const y = geriAlYuku("10001", { istek: "g5b" });
    y.kalemSatirlari = [{ ...y.kalemSatirlari[0], miktar: 4 }, { ...y.kalemSatirlari[1], miktar: 1 }];   // 41'in 2'si 40'a taşınır, toplam 5 aynı
    const r = await a.rpc("uretim_plan_geri_al", y);
    k_("G5b 41 bedeninin 2 çifti 40'a (sipariş toplamı aynı): ret + hiçbir kayıt değişmedi", [r.hata || "geçti", await durum(g)], ["KR132", PLANLI]);
    const r2 = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001", { istek: "g5b2" }));
    k_("G5b meşru geri alma (41 + bölünen parça birleşir) çalışır", [r2.hata || null, await durum(g)], [null, BOS]);
    await a.end(); await g.end(); sil(db); }
  { console.log("G6b — yeni emir alanları JSON türüyle; aşama ve ek alanı (KR132; hiçbir kayıt değişmez)");
    const ADIM = { proses: "Kesim", sira: 1, tamamlandiMi: false, personelId: null, tamamlanmaTarihi: null, atamalar: [] };
    const vakalar = [
      ["G6b-a adımda tamamlandiMi \"false\" METNİ yerine \"evet\"", (p) => { p.uretim[0].proses_ilerleme = [{ ...ADIM, tamamlandiMi: "evet" }]; }],
      ["G6b-b adımda tamamlandiMi \"true\" metni", (p) => { p.uretim[0].proses_ilerleme = [{ ...ADIM, tamamlandiMi: "true" }]; }],
      ["G6b-c adımda personel dolu", (p) => { p.uretim[0].proses_ilerleme = [{ ...ADIM, personelId: "per-1" }]; }],
      ["G6b-d adımda tamamlanma tarihi dolu", (p) => { p.uretim[0].proses_ilerleme = [{ ...ADIM, tamamlanmaTarihi: "2026-12-06" }]; }],
      ["G6b-e hurda telafisi \"true\" metni", (p) => { p.uretim[0].hurda_telafisi_mi = "true"; }],
      ["G6b-f stoğa eklendi \"evet\" metni", (p) => { p.uretim[0].stoga_eklendi_mi = "evet"; }],
      ["G6b-g aşama Tamamlandı", (p) => { p.uretim[0].asama = "Tamamlandı"; }],
      ["G6b-h ek alanında beden dışı anahtar", (p) => { p.uretim[0].ek = { beden: "40 · 2", hurdaKaynak: "10000" }; }],
    ];
    for (const [ad, boz_] of vakalar) {
      const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      const p = planYuku({ istek: ad.slice(0, 6) }); boz_(p);
      const r = await a.rpc("uretim_planla", p);
      k_(`${ad}: ret + hiçbir kayıt değişmedi`, [r.hata || "geçti", await durum(g)], ["KR132", BOS]);
      await a.end(); await g.end(); sil(db);
    }
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      const p = planYuku({ istek: "g6b-m" });
      // İstemcinin gerçek biçimi (080 uretimProsesAdimlari + 078): adımlar null alanlı, ara proses alanları, ek = { beden }.
      p.uretim[0].proses_ilerleme = [ADIM, { proses: "Boya", sira: 1.5, tamamlandiMi: false, personelId: null, tamamlanmaTarihi: null, araProsesMi: true, araProsesId: "ap-1", araProsesCariId: null, atamalar: [] }];
      p.uretim[0].ek = { beden: "40 · 2, 41 · 1" };
      const r = await a.rpc("uretim_planla", p);
      k_("G6b-m meşru istemci biçimi (adım alanları null, ara proses, ek = beden) çalışır", [r.hata || null, await durum(g)], [null, PLANLI]);
      await a.end(); await g.end(); sil(db); }
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      const p = planYuku({ istek: "g6b-n" }); delete p.uretim[0].asama;
      const r = await a.rpc("uretim_planla", p);
      k_("G6b-n aşama gönderilmezse (boş) çalışır — başlamış emir değil", [r.hata || null, await durum(g)], [null, PLANLI]);
      await a.end(); await g.end(); sil(db); }
  }
  { console.log("G7 — 6 ondalık sınırı ve boşluklu bağ numarası");
    const vakalar = [
      ["G7a kalem miktarı 7 ondalık (1.0000001 + 1.9999999 = 3, korunum 6 hanede geçerdi)", (p) => { p.kalemSatirlari[1].miktar = 1.0000001; p.kalemSatirlari[2].miktar = 1.9999999; }],
      ["G7b emir adedi 7 ondalık", (p) => { p.uretim[0].adet = 3.0000001; }],
      ["G7c beden miktarı 7 ondalık", (p) => { p.uretim[0].beden_miktarlari[1].miktar = 1.0000001; }],
      ["G7d rezervasyon miktarı 7 ondalık (KR143 6 hanede eşit sayardı)", (p) => { p.rezervasyonlar[0].miktar = 1.5000001; }],
    ];
    for (const [ad, boz_] of vakalar) {
      const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      const p = planYuku({ istek: ad.slice(0, 3) }); boz_(p);
      const r = await a.rpc("uretim_planla", p);
      k_(`${ad}: ret + hiçbir kayıt değişmedi`, [r.hata || "geçti", await durum(g)], ["KR132", BOS]);
      await a.end(); await g.end(); sil(db);
    }
    { const db = yeniDb(); const a = await istemci(db); const g = await gozcu(db);
      await a.rpc("uretim_planla", planYuku());
      // Yönetici yolundan (JWT yok) ekranda görünmeyen üçüncü kalem, bağ numarası BOŞLUKLU ("10001 ") — geri alma onu görmeli.
      psql(db, `insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, planlama, sira)
        values ('kl-gizli', 'sp-inc-1', 'inc-bot', 'İnceleme Bot', '${RENK}', '42', 1, 0, '{"tip":"Üretim","referansNo":"10001 "}', 9)`);
      const r = await a.rpc("uretim_plan_geri_al", geriAlYuku("10001", { istek: "g7e" }));
      k_("G7e boşluklu bağlı görünmeyen kalem → KR131 (önce: emir silinir, kalem silinmiş emre bağlı kalırdı)", [r.hata || "geçti", (await durum(g)).uretim], ["KR131", "10001:3"]);
      await a.end(); await g.end(); sil(db); }
  }

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
