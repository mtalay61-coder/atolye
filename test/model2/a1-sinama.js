#!/usr/bin/env node
// A0 + A1 KABUL SINAMASI — YALNIZ YEREL POSTGRESQL (221 2. sürüm). Canlıya, deneme projesine, mevcut siparişlere dokunmaz; her grup
// şablonun (öntanımlı den210 = canlıya hizalı 485 + 210 şeması, canlı veri YOK) kendi kopyasında koşar, kopyalar sonda silinir.
// Her satır bir kabul ölçütüne bağlıdır (221'deki kodlar: A0-*, D-*, B-*, Ö-*, F-*, K-*, S-*, Y*, V-1). Beklenen değerler ELLE yazıldı
// (işlevin kendi hesabından türetilmedi); rastgele dizide (K-2) beklenen, sınamanın kendi FIFO benzetiminden gelir.
// Koşu: KOPRU_PG=<pg modülü> node test/model2/a1-sinama.js [grup,grup…]   (gruplar: A0,F,D0,GECIS,K2,K6,Y2,Y3; boşsa hepsi)
const fs = require("fs"), path = require("path");
const O = require("./ortak.js");
const { psql, psqlDene, dbAc, dbSil, semaOzet, tablolar, degismezlik, farklar, baglan, dene, deneTx, ikili } = O;
const KOK = path.join(__dirname, "../..");
const M1 = path.join(KOK, "stok-v2/model2/M1-temel.sql"), M1G = path.join(KOK, "stok-v2/model2/M1-temel-geri-al.sql");
const SABLON = process.env.M2_SABLON || "den210";
const ONEK = `m2t_${process.pid}`;
const SECIM = (process.argv[2] || "A0,F,D0,GECIS,K2,K6,Y2,Y3").split(",");
const YUK = JSON.parse(fs.readFileSync(path.join(__dirname, "eski-yol-yuk.json"), "utf8"));
const eskiYuk = (tur, n, miktar) => {
  const y = JSON.parse(JSON.stringify(YUK[tur]).split("«N»").join(String(n)));
  if (miktar != null) { y.stok.satirlar[0].miktar = miktar; y.fis.kalemler[0].miktar = miktar; }
  // İstemcinin üretilmiş cari satır kimliği sabit kaldı («N» yok): her çağrıda tekil olsun (gerçek istemci her fişte yeni kimlik üretir).
  if (y.cari) y.cari.satirlar.forEach((s) => { s.id = `${s.id}-${n}`; });
  return y;
};

let gec = 0, kal = 0, risk = 0; const kalanlar = [];
const yaz = (...x) => console.log(...x);
function ok(kod, kosul, ayrinti = "") {
  if (kosul) gec++; else { kal++; kalanlar.push(kod); }
  yaz(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`);
}
const RISK = (kod, ayrinti) => { risk++; yaz(`⚠ ${kod} — ${ayrinti}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const kodu = (r) => (r.ok ? "KABUL" : r.kod);
const olusan = [];
const yeniDb = (ad, kaynak) => { const db = `${ONEK}_${ad}`; dbAc(db, kaynak); olusan.push(db); return db; };

// ───── ortak fikstür (yalnız yeni tablolar; mevcut tablolara YAZMAZ) ─────
const V = { S40: "vry-ekr-Siyah-40", S41: "vry-ekr-Siyah-41", T40: "vry-ekr-Taba-40", T41: "vry-ekr-Taba-41", I40: "vry-inc-40", I41: "vry-inc-41" };
const UE = "ekr-bot", UI = "inc-bot";
async function fikstur(c, { donemAc = true } = {}) {
  const t = async (sql, p) => (await c.query(sql, p)).rows[0];
  if (donemAc) await c.query("select stk2_donem_ac('D1')");
  const D = {}, B = {}, N = {};
  for (const [k, ad] of [["K", "Kesimhane"], ["T", "Taban"], ["M", "Mamul"], ["O", "Ortak"]]) D[k] = (await t("select stk2_depo_ekle($1) id", [ad])).id;
  for (const [k, ad, ks] of [["mm", "Milimetre", "mm"], ["cm", "Santimetre", "cm"], ["m", "Metre", "m"], ["kg", "Kilogram", "kg"], ["g", "Gram", "g"], ["dz", "Düzine", "dz"]])
    B[k] = (await t("select stk2_birim_ekle($1, $2) id", [ad, ks])).id;
  await c.query("select stk2_birim_donusum_tanimla($1, $2, 100)", [B.m, B.cm]);
  await c.query("select stk2_birim_donusum_tanimla($1, $2, 10)", [B.cm, B.mm]);
  await c.query("select stk2_birim_donusum_tanimla($1, $2, 1000)", [B.kg, B.g]);
  N.fire = (await t("select stk2_neden_ekle('Fire', '{CIK}') id")).id;
  N.sayim = (await t("select stk2_neden_ekle('Sayım farkı', '{SAY,ACD}') id")).id;
  N.geri = (await t("select stk2_neden_ekle('Hatalı kayıt', '{GERI}') id")).id;
  await c.query("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, B.mm, D.K]);
  await c.query("select stk2_urun_birim_tanimla($1, $2, null, '{giris,cikis,transfer,sayim,acilis}')", [UE, B.cm]);
  await c.query("select stk2_urun_stok_ayar($1, $2, $3, 2, 0.05)", [UI, B.kg, D.T]);
  return { D, B, N };
}
let istekNo = 0;
const ist = (on = "i") => `${on}-${process.pid}-${++istekNo}`;
const fis = async (c, yuk) => { const r = await dene(c, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r; return r; };
const geri = async (c, yuk) => { const r = await dene(c, "select stk2_geri_al($1::jsonb) r", [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r; return r; };
const st = (varyant_id, depo_id, girilen_miktar, ek = {}) => ({ varyant_id, ...(depo_id ? { depo_id } : {}), girilen_miktar, ...ek });
const GIR = (satirlar, istek = ist()) => ({ istek, tur: "GIR", satirlar });
const CIK = (satirlar, neden_id, istek = ist()) => ({ istek, tur: "CIK", neden_id, satirlar });
const TRF = (k, h, satirlar, istek = ist()) => ({ istek, tur: "TRF", kaynak_depo_id: k, hedef_depo_id: h, satirlar });
const yeniTabloOzeti = async (c) => (await c.query(`select
  (select md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from stk2_fis x) || (select md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from stk2_hareket x)
  || (select md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from stk_bakiye x) || (select md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from stk_kaynak_bag x)
  || (select md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from stk2_istek x) o`)).rows[0].o;
const denetim = async (c) => (await c.query("select kod, sayi from stk2_denetim_v where sayi <> 0 order by kod")).rows;
const satirlariOku = async (c, fisId, D, B) => {
  const ad = (m, v) => Object.keys(m).find((k) => m[k] === v) || v;
  return (await c.query(`select satir_no, varyant_id, depo_id, konum, trim_scale(girilen_miktar)::text g, girilen_birim_id, trim_scale(katsayi)::text k,
    trim_scale(miktar)::text m, maliyet_durumu, donem_id, iptal from stk2_hareket where fis_id = $1 order by satir_no`, [fisId])).rows
    .map((r) => [r.satir_no, Object.keys(V).find((k) => V[k] === r.varyant_id), ad(D, r.depo_id), r.konum, r.g, ad(B, r.girilen_birim_id), r.k, r.m, r.maliyet_durumu, r.donem_id, r.iptal].join("|"));
};
const bakiyeler = async (c, D) => (await c.query("select varyant_id, depo_id, trim_scale(miktar)::text m, donem_id from stk_bakiye order by 1, 2, 4")).rows
  .map((r) => `${Object.keys(V).find((k) => V[k] === r.varyant_id)}|${Object.keys(D).find((k) => D[k] === r.depo_id) || r.depo_id}|${r.m}|${r.donem_id}`).sort();
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ════════════════ A0 — taban, değişmezlik aracı, boş gidiş-dönüş ════════════════
let TABAN, KURULU, DOKUNULMAZ, TABAN_DEG;
function hazirla() {
  TABAN = yeniDb("taban", SABLON);
  DOKUNULMAZ = tablolar(TABAN);
  TABAN_DEG = degismezlik(TABAN, DOKUNULMAZ);
  KURULU = yeniDb("kurulu", TABAN);
  psql(KURULU, ["-f", M1]);
}
async function grupA0() {
  yaz("\n── A0 — yerel taban ve araçlar");
  const s0 = semaOzet(SABLON), s1 = semaOzet(TABAN);
  ok("A0-1 taban şeması şablonla aynı", s0.ozet === s1.ozet, `${SABLON} ${s0.ozet.slice(0, 12)} · taban ${s1.ozet.slice(0, 12)} · dokunulmaz tablo sayısı ${DOKUNULMAZ.length}`);
  // A0-2: araç bozulmamışta "aynı", bilerek bozulan satırı yakalar (ayrı kopyada).
  const k = yeniDb("a0boz", TABAN);
  ok("A0-2a değişmezlik aracı bozulmamış kopyada aynı", farklar(TABAN_DEG, degismezlik(k, DOKUNULMAZ)).length === 0);
  psql(k, ["-c", "update public.stk_varyant set min_stok = min_stok + 1 where id = (select min(id) from public.stk_varyant)"]);
  const f = farklar(TABAN_DEG, degismezlik(k, DOKUNULMAZ));
  ok("A0-2b değişmezlik aracı bozulan satırı yakalar", f.includes("stk_varyant"), `fark: ${f.join(",")} (degisiklik = eski tetikleyicinin sayacı)`);
  // A0-3: boş uygula / geri al çifti (yalnız begin / commit) → yapı aynı; M1 gidiş-dönüşü Y2'de.
  const b = yeniDb("a0bos", TABAN);
  psql(b, ["-c", "begin; commit;"]);
  ok("A0-3 boş gidiş-dönüş sonrası şema aynı", semaOzet(b).ozet === s1.ozet);
  // Ö-7: kurulum mevcut tabloların sütunlarını değiştirmez; yalnız üç yol koruma tetikleyicisi eklenir; içerik aynı.
  const sut = (db) => psql(db, ["-c", `select md5(string_agg(table_name || '.' || column_name || ':' || data_type || ':' || coalesce(column_default, '') || ':' || is_nullable, ',' order by table_name, ordinal_position))
    from information_schema.columns where table_schema = 'public' and table_name = any (string_to_array('${DOKUNULMAZ.join(",")}', ','))`]).trim();
  const tet = (db) => psql(db, ["-c", `select tgrelid::regclass || '.' || tgname from pg_trigger where not tgisinternal and tgrelid::regclass::text = any (string_to_array('${DOKUNULMAZ.join(",")}', ',')) order by 1`]).trim().split("\n");
  const t0 = tet(TABAN), t1 = tet(KURULU);
  ok("Ö-7a mevcut tabloların sütunları kurulumdan sonra aynı", sut(TABAN) === sut(KURULU));
  const eklenen = t1.filter((x) => !t0.includes(x)), silinen = t0.filter((x) => !t1.includes(x));
  ok("Ö-7b mevcut tablolara yalnız üç yol koruma tetikleyicisi eklendi", silinen.length === 0 && esit(eklenen.sort(), ["stk_fis.aa_stk2_eski_yol_koru", "stk_hareket.aa_stk2_eski_yol_koru", "stok_rezervasyonlari.aa_stk2_eski_yol_koru"]), eklenen.join(", "));
  ok("Ö-7c kurulumdan sonra mevcut tabloların içeriği aynı", farklar(TABAN_DEG, degismezlik(KURULU, DOKUNULMAZ)).length === 0);
}

// ════════════════ F — işlevsel dizi (depo, birim, fiş, bakiye, geri alma, durdurma) + V-1 ════════════════
async function grupF() {
  yaz("\n── F — işlevsel dizi (D / B / F / K / Ö-4 / S) + V-1 beklenen kayıtlar");
  const db = yeniDb("f", KURULU), c = await baglan(db);
  try {
    // B-5 olumlu (hareketsiz ürün): fikstürden ÖNCE UI'nin ana birimi değiştirilebilir; sonra fikstür kg'a döndürür.
    const { D, B, N } = await fikstur(c);
    let r = await dene(c, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UI, B.g, D.T]);
    let r2 = await dene(c, "select stk2_urun_stok_ayar($1, $2, $3, 2, 0.05)", [UI, B.kg, D.T]);
    ok("B-5a hareketsiz üründe ana birim değişir (kg → g → kg)", r.ok && r2.ok, kisa(r.ileti || r2.ileti));
    // B-1: zincir çıkarımı yok.
    r = await dene(c, "select stk2_urun_birim_tanimla($1, $2, null, '{giris}')", [UE, B.m]);
    ok("B-1a m → mm doğrudan genel dönüşüm yok → ürüne bağlanmaz (m→cm, cm→mm tanımlı)", kodu(r) === "M2046", kisa(r.ileti));
    const ub = (await c.query("select kaynak, trim_scale(katsayi)::text k from urun_birim where urun_id = $1 and birim_id = $2", [UE, B.cm])).rows[0];
    ok("B-1b cm doğrudan genel dönüşümden: katsayı 10, kaynak genel", ub && ub.k === "10" && ub.kaynak === "genel", JSON.stringify(ub));
    r = await fis(c, GIR([st(V.S40, D.K, 1, { birim_id: B.m })]));
    ok("B-1c fişte m birimi reddedilir (tanımsız dönüşüm)", kodu(r) === "M2051", kisa(r.ileti));

    // ── İşlevsel dizi, V-1 her adımda elle yazılmış beklenenle.
    const g1 = await fis(c, GIR([st(V.S40, D.K, 25, { birim_id: B.cm })]));
    ok("F GIR-1 kabul", g1.ok, kisa(g1.ileti));
    ok("V-1 GIR-1 başlık: tür, dönem, istek", g1.ok && g1.s.tur === "GIR" && g1.s.donem_id === "D1", g1.ok ? g1.s.no : "");
    ok("V-1 GIR-1 satırı", esit(await satirlariOku(c, g1.s.fis_id, D, B), ["1|S40|K|depo|25|cm|10|250|belirlenmedi|D1|false"]), (await satirlariOku(c, g1.s.fis_id, D, B)).join(" ; "));
    const g2 = await fis(c, GIR([st(V.S40, D.K, 100)]));
    ok("V-1 GIR-2 satırı (birim verilmedi → ana birim mm, katsayı 1)", g2.ok && esit(await satirlariOku(c, g2.s.fis_id, D, B), ["1|S40|K|depo|100|mm|1|100|belirlenmedi|D1|false"]), kisa(g2.ileti));
    const t1 = await fis(c, TRF(D.K, D.T, [st(V.S40, null, 30, { birim_id: B.cm })]));
    ok("V-1 TRF-1 satırları (K −300, T +300, aynı fiş)", t1.ok && esit(await satirlariOku(c, t1.s.fis_id, D, B), ["1|S40|K|depo|30|cm|10|-300||D1|false", "2|S40|T|depo|30|cm|10|300|belirlenmedi|D1|false"]), kisa(t1.ileti));
    const c1 = await fis(c, CIK([st(V.S40, D.T, 100)], N.fire));
    ok("V-1 CIK-1 satırı", c1.ok && esit(await satirlariOku(c, c1.s.fis_id, D, B), ["1|S40|T|depo|100|mm|1|-100||D1|false"]), kisa(c1.ileti));
    const s1 = await fis(c, { istek: ist(), tur: "SAY", neden_id: N.sayim, satirlar: [st(V.S40, D.K, 50, { yon: "eksi" }), st(V.T40, D.K, 40, { yon: "arti" })] });
    ok("V-1 SAY-1 satırları (eksi + artı aynı fişte)", s1.ok && esit(await satirlariOku(c, s1.s.fis_id, D, B), ["1|S40|K|depo|50|mm|1|-50||D1|false", "2|T40|K|depo|40|mm|1|40|belirlenmedi|D1|false"]), kisa(s1.ileti));
    ok("V-1 bakiye tablosu tam (beklenmeyen satır yok)", esit(await bakiyeler(c, D), ["S40|K|0|D1", "S40|T|200|D1", "T40|K|40|D1"]), (await bakiyeler(c, D)).join(" ; "));
    const h = (await c.query("select id, fis_id, satir_no from stk2_hareket order by id")).rows;
    const hid = (f, n) => h.find((x) => x.fis_id === f.s.fis_id && x.satir_no === n).id;
    const bag = (await c.query("select cikis_hareket_id c, giris_hareket_id g, trim_scale(miktar)::text m, cozuldu from stk_kaynak_bag order by id")).rows.map((x) => `${x.c}<${x.g}:${x.m}:${x.cozuldu}`);
    const beklenenBag = [`${hid(t1, 1)}<${hid(g1, 1)}:250:false`, `${hid(t1, 1)}<${hid(g2, 1)}:50:false`, `${hid(c1, 1)}<${hid(t1, 2)}:100:false`, `${hid(s1, 1)}<${hid(g2, 1)}:50:false`];
    ok("V-1 / K-3 kaynak bağı tablosu tam (en eski giriş önce, aynı depo)", esit(bag, beklenenBag), bag.join(" ; "));
    ok("K-2 denetim temiz (Σ satır = bakiye, Σ bağ = çıkış, iki uç aynı anahtar)", (await denetim(c)).length === 0, JSON.stringify(await denetim(c)));

    // ── K-4 / K-5 geri alma.
    r = await geri(c, { istek: ist("g"), fis_id: g1.s.fis_id });
    ok("K-4a tüketilmiş giriş geri alınamaz; bağlı çıkış fişini listeler", kodu(r) === "M2074" && r.ileti.includes(t1.s.no), kisa(r.ileti));
    const g3 = await fis(c, GIR([st(V.T41, D.M, 5)]));
    r = await geri(c, { istek: ist("g"), fis_id: g3.s.fis_id, neden_id: N.geri });
    const g3d = (await c.query("select f.iptal fi, bool_and(h.iptal) hi, (select trim_scale(miktar)::text from stk_bakiye where varyant_id = $2 and depo_id = $3) b from stk2_fis f join stk2_hareket h on h.fis_id = f.id where f.id = $1 group by f.iptal", [g3.s.fis_id, V.T41, D.M])).rows[0];
    ok("K-4b bağsız giriş geri alınır; fiş + satır iptal, bakiye 0", r.ok && g3d.fi && g3d.hi && g3d.b === "0", JSON.stringify(g3d));
    const gi = ist("g");
    const gc1 = await geri(c, { istek: gi, fis_id: c1.s.fis_id });
    const bc = (await c.query("select cozuldu from stk_kaynak_bag where cikis_hareket_id = $1", [hid(c1, 1)])).rows;
    ok("K-5a çıkışın geri alınması bağını çözer (silmez), bakiye geri gelir", gc1.ok && bc.length === 1 && bc[0].cozuldu && esit(await bakiyeler(c, D), ["S40|K|0|D1", "S40|T|300|D1", "T40|K|40|D1", "T41|M|0|D1"]), (await bakiyeler(c, D)).join(" ; "));
    const once = await yeniTabloOzeti(c);
    r = await geri(c, { istek: ist("g"), fis_id: c1.s.fis_id });
    ok("K-5b aynı fişin ikinci kez geri alınması (başka istek) reddedilir", kodu(r) === "M2072", kisa(r.ileti));
    r = await geri(c, { istek: gi, fis_id: c1.s.fis_id });
    ok("F-2 geri alma: aynı istek + aynı içerik → kayıtlı sonuç aynen, ikinci etki yok", r.ok && esit(r.s, gc1.s) && once === (await yeniTabloOzeti(c)));
    r = await geri(c, { istek: gi, fis_id: g3.s.fis_id });
    ok("F-2 geri alma: aynı istek + farklı içerik → ret", kodu(r) === "M2013", kisa(r.ileti));

    // ── F-2 fiş: aynı içerik → aynı sonuç; farklı içerik → ret; başarısız istek yeniden denenebilir.
    const fi = ist(), y1 = GIR([st(V.S41, D.K, 7)], fi);
    const a1 = await fis(c, y1); const o1 = await yeniTabloOzeti(c); const a2 = await fis(c, y1);
    ok("F-2a aynı istek + aynı içerik → ilk sonuç aynen, yeni kayıt yok", a1.ok && a2.ok && esit(a1.s, a2.s) && o1 === (await yeniTabloOzeti(c)));
    const a3 = await fis(c, GIR([st(V.S41, D.K, 8)], fi));
    ok("F-2b aynı istek + farklı içerik → ret, kayıt yok", kodu(a3) === "M2013" && o1 === (await yeniTabloOzeti(c)), kisa(a3.ileti));
    const yi = ist("yeniden"), yy = CIK([st(V.T40, D.K, 60)], N.fire, yi);
    r = await fis(c, yy);
    const gr = await fis(c, GIR([st(V.T40, D.K, 30)]));
    r2 = await fis(c, yy);
    ok("F-2c başarısız (geri alınmış) istek aynı kimlikle yeniden denenebilir", kodu(r) === "M2060" && gr.ok && r2.ok && esit((await bakiyeler(c, D)).filter((x) => x.startsWith("T40|K")), ["T40|K|10|D1"]), `${kodu(r)} → ${kodu(r2)}`);

    // ── F-4: seçilen depo yetmiyor → başka depodan düşülmez; diğer depolar yalnız iletide.
    r = await fis(c, CIK([st(V.T40, D.K, 50)], N.fire));
    ok("F-4a yetmeyen depo reddedilir; diğer depo yoksa 'yok'", kodu(r) === "M2060" && r.ileti.includes("Diğer depolarda: yok"), kisa(r.ileti));
    await fis(c, GIR([st(V.T40, D.M, 20)]));
    const ob = await bakiyeler(c, D);
    r = await fis(c, CIK([st(V.T40, D.K, 25)], N.fire));
    ok("F-4b ileti diğer depodaki miktarı gösterir, o depo değişmez", kodu(r) === "M2060" && r.ileti.includes("Mamul 20") && esit(ob, await bakiyeler(c, D)), kisa(r.ileti));
    // ── F-1: grubun bir satırı reddedilirse hiçbir şey kalmaz.
    const o2 = await yeniTabloOzeti(c);
    r = await fis(c, CIK([st(V.S40, D.T, 10), st(V.T40, D.K, 999)], N.fire));
    ok("F-1 ikinci satır reddedilince birinci satır da yazılmaz (fiş / satır / bakiye / bağ / istek aynı)", kodu(r) === "M2060" && o2 === (await yeniTabloOzeti(c)), kisa(r.ileti));
    // ── F-3 transfer.
    r = await fis(c, TRF(D.K, D.K, [st(V.S40, null, 1)]));
    ok("F-3a kaynak = hedef reddedilir", kodu(r) === "M2032", kisa(r.ileti));
    const top = async () => (await c.query("select trim_scale(sum(miktar))::text t from stk_bakiye")).rows[0].t;
    const top0 = await top();
    const t2 = await fis(c, TRF(D.T, D.M, [st(V.S40, null, 10, { birim_id: B.cm })]));
    ok("F-3b transfer: çıkış = giriş, toplam fiziksel değişmez", t2.ok && esit(await satirlariOku(c, t2.s.fis_id, D, B), ["1|S40|T|depo|10|cm|10|-100||D1|false", "2|S40|M|depo|10|cm|10|100|belirlenmedi|D1|false"]) && top0 === (await top()), `${top0} → ${await top()}`);
    // ── F-6 neden; Ö-4 dönem; tanınmayan alan.
    r = await fis(c, CIK([st(V.S40, D.T, 1)], null));
    ok("F-6a ÇIK nedensiz reddedilir", kodu(r) === "M2016", kisa(r.ileti));
    r = await fis(c, CIK([st(V.S40, D.T, 1)], N.sayim));
    ok("F-6b başka türün nedeni ÇIK'ta reddedilir", kodu(r) === "M2016", kisa(r.ileti));
    r = await fis(c, { ...GIR([st(V.S40, D.T, 1)]), donem_id: "D1" });
    ok("Ö-4 istemci dönem gönderirse ret (yok sayılmaz)", kodu(r) === "M2011", kisa(r.ileti));
    r = await fis(c, { ...GIR([st(V.S40, D.T, 1)]), miktar: 5 });
    ok("Ö-4b tanınmayan alan sessizce yok sayılmaz", kodu(r) === "M2012", kisa(r.ileti));
    r = await fis(c, GIR([{ varyant_id: V.S40, girilen_miktar: 1 }]));
    ok("D-6a depo verilmeyen satır reddedilir", kodu(r) === "M2036", kisa(r.ileti));

    // ── B-2 / B-3 / B-4 / B-5 / B-6 / B-7 / B-8.
    r = await fis(c, GIR([st(V.S41, D.K, 2, { birim_id: B.cm, ana_miktar: 30 })]));
    r2 = await fis(c, GIR([st(V.S41, D.K, 2, { birim_id: B.cm, katsayi: 11 })]));
    const r3 = await fis(c, GIR([st(V.S41, D.K, 2, { birim_id: B.cm, ana_miktar: 20, katsayi: 10 })]));
    ok("B-2 istemcinin ana miktarı / katsayısı farklıysa ret, aynıysa kabul", kodu(r) === "M2055" && kodu(r2) === "M2055" && r3.ok, `${kodu(r)} ${kodu(r2)} ${kodu(r3)}`);
    await c.query("select stk2_urun_birim_tanimla($1, $2, 0.001, '{giris}')", [UI, B.g]);
    r = await fis(c, GIR([st(V.I40, D.T, 30, { birim_id: B.g })]));
    ok("B-3a adıma oturmayan (0,03 kg; adım 0,05) reddedilir, en yakın değerler", kodu(r) === "M2054" && r.ileti.includes("— / 0.05"), kisa(r.ileti));
    r = await fis(c, GIR([st(V.I40, D.T, 75, { birim_id: B.g })]));
    ok("B-3b ondalığa oturmayan (0,075 kg; 2 hane) reddedilir: 0.05 / 0.1", kodu(r) === "M2054" && r.ileti.includes("0.05 / 0.1"), kisa(r.ileti));
    r = await fis(c, GIR([st(V.I40, D.T, 0, { birim_id: B.g })]));
    ok("B-3c girilen 0 reddedilir", kodu(r) === "M2050", kisa(r.ileti));
    const gk = await fis(c, GIR([st(V.I40, D.T, 100, { birim_id: B.g })]));
    ok("B-3d oturan değer kabul: 100 g → 0,1 kg", gk.ok && esit(await satirlariOku(c, gk.s.fis_id, D, B), ["1|I40|T|depo|100|g|0.001|0.1|belirlenmedi|D1|false"]), kisa(gk.ileti));
    const hOnce = psql(db, ["-c", "select md5(string_agg(x::text, ',' order by id)) from stk2_hareket x"]).trim();
    await c.query("select stk2_urun_birim_tanimla($1, $2, 12, '{giris,cikis,transfer,sayim,acilis}')", [UE, B.cm]);
    const hSonra = psql(db, ["-c", "select md5(string_agg(x::text, ',' order by id)) from stk2_hareket x"]).trim();
    const gy = await fis(c, GIR([st(V.S41, D.K, 1, { birim_id: B.cm })]));
    r = await fis(c, GIR([st(V.S41, D.K, 1, { birim_id: B.cm, katsayi: 10 })]));
    ok("B-4 katsayı değişince eski satırlar aynı; yeni fiş yeni katsayıyla; eski katsayıyı bilen istemci reddedilir",
      hOnce === hSonra && gy.ok && esit(await satirlariOku(c, gy.s.fis_id, D, B), ["1|S41|K|depo|1|cm|12|12|belirlenmedi|D1|false"]) && kodu(r) === "M2055", kisa(r.ileti));
    r = await dene(c, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, B.cm, D.K]);
    r2 = await dene(c, "update urun_stok_ayar set ana_birim_id = $2 where urun_id = $1", [UE, B.cm]);
    ok("B-5b hareketli üründe ana birim değişmez (işlevle de doğrudan UPDATE'le de)", kodu(r) === "M2044" && kodu(r2) === "M2044", `${kisa(r.ileti, 90)} · ${kodu(r2)}`);
    r = await fis(c, CIK([st(V.I40, D.T, 10, { birim_id: B.g })], N.fire));
    r2 = await fis(c, GIR([st(V.S40, D.K, 1, { birim_id: B.dz })]));
    ok("B-6 kullanım alanında izinsiz birim (g yalnız giriş) ve ürüne tanımsız birim reddedilir", kodu(r) === "M2052" && kodu(r2) === "M2051", `${kodu(r)} ${kodu(r2)}`);
    const bOnce = await bakiyeler(c, D);
    await c.query("select stk2_birim_guncelle($1, 'Santim')", [B.cm]);
    const birimSut = (await c.query("select count(*)::int n from information_schema.columns where table_name = 'stk_bakiye' and column_name like '%birim%'")).rows[0].n;
    ok("B-7 birim adı değişince bakiye aynı; bakiye anahtarında birim yok", esit(bOnce, await bakiyeler(c, D)) && birimSut === 0);
    const e1 = (await c.query("select urun_id, urun_birim_adi, durum from stk2_birim_eslesme_onerisi order by 1")).rows;
    await c.query("select stk2_birim_ekle('Çift', 'çift')");
    const e2 = (await c.query("select urun_id, durum, birim_id is not null b from stk2_birim_eslesme_onerisi order by 1")).rows;
    const nUrun = Number(psql(db, ["-c", "select count(*) from urunler"]).trim());
    ok("B-8 eşleme önerisi her ürün için bir satır; eşleşmeyen 'eşleşmedi', tanımlanınca 'eşleşti' (ürüne yazmaz)",
      e1.length === nUrun && e1.every((x) => x.durum === "eşleşmedi") && e2.every((x) => x.durum === "eşleşti" && x.b), `${JSON.stringify(e1)} → ${JSON.stringify(e2)}`);

    // ── D-1 … D-6.
    r = await dene(c, "select stk2_depo_ekle('kesimhane ')");
    ok("D-1a aktif depolar arasında ad tekil (harf / boşluk duyarsız)", kodu(r) === "M2035", kisa(r.ileti));
    r = await dene(c, "select stk2_depo_aktif($1, false)", [D.O]);
    const o2id = (await dene(c, "select stk2_depo_ekle('ortak') id")).rows[0].id;
    r2 = await dene(c, "select stk2_depo_aktif($1, true)", [D.O]);
    ok("D-1b pasif deponun adı yeniden kullanılabilir; aynı adlı aktif varken pasif depo aktif edilemez", r.ok && o2id && kodu(r2) === "M2035", kisa(r2.ileti));
    const tOnce = psql(db, ["-c", "select md5(string_agg(x::text, ',' order by x::text)) from stk2_fis x"]).trim()
      + psql(db, ["-c", "select md5(string_agg(x::text, ',' order by x::text)) from stk2_hareket x"]).trim()
      + psql(db, ["-c", "select md5(string_agg(x::text, ',' order by x::text)) from stk_bakiye x"]).trim()
      + psql(db, ["-c", "select md5(string_agg(x::text, ',' order by x::text)) from urun_stok_ayar x"]).trim();
    await c.query("select stk2_depo_guncelle($1, 'Taban Deposu')", [D.T]);
    const tSonra = psql(db, ["-c", "select md5(string_agg(x::text, ',' order by x::text)) from stk2_fis x"]).trim()
      + psql(db, ["-c", "select md5(string_agg(x::text, ',' order by x::text)) from stk2_hareket x"]).trim()
      + psql(db, ["-c", "select md5(string_agg(x::text, ',' order by x::text)) from stk_bakiye x"]).trim()
      + psql(db, ["-c", "select md5(string_agg(x::text, ',' order by x::text)) from urun_stok_ayar x"]).trim();
    ok("D-2 depo adı değişince fiş / satır / bakiye / ürün ayarı satırlarının hiçbiri değişmez", tOnce === tSonra);
    r = await dene(c, "select stk2_depo_aktif($1, false)", [D.K]);
    ok("D-3 bakiyeli + varsayılan depo pasife alınamaz; iki neden birlikte", kodu(r) === "M2033" && r.ileti.includes("fiziksel bakiyesi") && r.ileti.includes("varsayılan"), kisa(r.ileti));
    r = await fis(c, GIR([st(V.S40, D.O, 1)]));
    r2 = await fis(c, TRF(D.K, D.O, [st(V.S41, null, 1)]));
    ok("D-4a pasif depoya giriş ve transfer reddedilir", kodu(r) === "M2030" && kodu(r2) === "M2030", `${kodu(r)} ${kodu(r2)}`);
    await c.query("select stk2_depo_guncelle($1, 'Ortak 2')", [o2id]);
    r = await dene(c, "select stk2_depo_aktif($1, true)", [D.O]);
    const ga = await fis(c, GIR([st(V.S40, D.O, 1)]));
    ok("D-4b yeniden aktif edilen depoya yazılır", r.ok && ga.ok, kisa(r.ileti || ga.ileti));
    r = await dene(c, "select stk2_depo_sil($1)", [D.O]);
    r2 = await dene(c, "select stk2_depo_sil($1)", [o2id]);
    const kalan = (await c.query("select count(*)::int n from stk_depo where id = $1", [o2id])).rows[0].n;
    ok("D-5 hareketli depo silinemez; hareketsiz depo silinir", kodu(r) === "M2034" && r2.ok && kalan === 0, kisa(r.ileti));
    await c.query("begin"); await c.query("select set_config('stk2.yaz', '1', true)");
    r = await deneTx(c, "insert into stk2_hareket (fis_id, donem_id, satir_no, varyant_id, urun_id, konum, depo_id, girilen_miktar, girilen_birim_id, katsayi, miktar) values ($1, 'D1', 9, $2, $3, 'depo', null, 1, $4, 1, 1)", [g2.s.fis_id, V.S40, UE, B.mm]);
    r2 = await deneTx(c, "insert into stk2_hareket (fis_id, donem_id, satir_no, varyant_id, urun_id, konum, depo_id, girilen_miktar, girilen_birim_id, katsayi, miktar) values ($1, 'D1', 9, $2, $3, 'usta', $4, 1, $5, 1, 1)", [g2.s.fis_id, V.S40, UE, D.K, B.mm]);
    const r4 = await deneTx(c, "insert into stk2_hareket (fis_id, donem_id, satir_no, varyant_id, urun_id, konum, depo_id, girilen_miktar, girilen_birim_id, katsayi, miktar) values ($1, 'D1', 9, $2, $3, 'depo', $4, 2, $5, 1, 1)", [g2.s.fis_id, V.S40, UE, D.K, B.mm]);
    await c.query("rollback");
    ok("D-6b / Ö-6 depo boş satır veritabanı kuralıyla reddedilir (işlev atlanıp doğrudan yazılsa da)", kodu(r) === "23502" || kodu(r) === "M2030", `${kodu(r)} ${kisa(r.ileti, 80)}`);
    ok("Ö-6b konum 'depo' dışı (A1'de usta yok) reddedilir", kodu(r2) === "23514", kodu(r2));
    ok("B-4b |miktar| = girilen × katsayı veritabanı kuralı", kodu(r4) === "23514", kodu(r4));
    const bos = (await c.query("select count(*)::int n from stk2_hareket where depo_id is null or konum is null or girilen_birim_id is null or katsayi is null or girilen_miktar is null or donem_id <> 'D1'")).rows[0].n;
    ok("F-5 her D1 satırında dönem, depo, konum ve birim dörtlüsü dolu", bos === 0);

    // ── AÇL / AÇD mekanizması (yalnız yerel; gerçek sayım açılışı kapsam dışı).
    const ac = await fis(c, { istek: ist(), tur: "ACL", satirlar: [st(V.S41, D.M, 10)] });
    const acd = await fis(c, { istek: ist(), tur: "ACD", neden_id: N.sayim, satirlar: [st(V.S41, D.M, 3, { yon: "eksi" })] });
    r = await fis(c, { istek: ist(), tur: "ACD", satirlar: [st(V.S41, D.M, 1, { yon: "arti" })] });
    ok("AÇL / AÇD mekanizması çalışır; AÇD nedensiz reddedilir", ac.ok && acd.ok && kodu(r) === "M2016", kisa(ac.ileti || acd.ileti || ""));

    // ── K-7 denetim negatif sınaması.
    await c.query("begin"); await c.query("select set_config('stk2.yaz', '1', true)");
    await c.query("update stk_bakiye set miktar = miktar + 1 where varyant_id = $1 and depo_id = $2", [V.S41, D.M]);
    const bozuk = await denetim(c); await c.query("rollback");
    ok("K-7 denetim bilerek bozulan bakiyeyi yakalar", esit(bozuk, [{ kod: "D1", sayi: "1" }]), JSON.stringify(bozuk));
    // ── Doğrudan yazma: sahibi bile işlevsiz yazamaz (Ö-1 / D1 tarafı).
    r = await dene(c, "update stk_bakiye set miktar = 999 where varyant_id = $1", [V.S41]);
    r2 = await dene(c, "delete from stk2_hareket where id = (select min(id) from stk2_hareket)");
    ok("Yeni deftere işlevsiz doğrudan yazma / silme reddedilir", kodu(r) === "M2010" && kodu(r2) === "M2010", `${kodu(r)} ${kodu(r2)}`);

    // ── S-1 durdurma anahtarı.
    r = await dene(c, "select stk2_durdurma(true, '')");
    ok("S-1a nedensiz durdurma reddedilir", kodu(r) === "M2006");
    await c.query("select stk2_durdurma(true, 'Sınama: sayım farkı inceleniyor')");
    const o3 = await yeniTabloOzeti(c);
    const tumu = [GIR([st(V.S40, D.K, 1)]), CIK([st(V.S40, D.M, 1)], N.fire), TRF(D.M, D.K, [st(V.S40, null, 1)]),
      { istek: ist(), tur: "SAY", neden_id: N.sayim, satirlar: [st(V.S40, D.K, 1, { yon: "arti" })] }, { istek: ist(), tur: "ACL", satirlar: [st(V.S40, D.K, 1)] },
      { istek: ist(), tur: "ACD", neden_id: N.sayim, satirlar: [st(V.S40, D.K, 1, { yon: "arti" })] }];
    const sk = []; for (const y of tumu) { const x = await fis(c, y); sk.push(kodu(x)); }
    const gs = await geri(c, { istek: ist("g"), fis_id: ga.s.fis_id }); sk.push(kodu(gs));
    ok("S-1b durdurulmuşken her fiş türü ve geri alma reddedilir, iletide neden, hiçbir şey yazılmaz",
      sk.every((x) => x === "M2002") && o3 === (await yeniTabloOzeti(c)) && gs.ileti.includes("sayım farkı inceleniyor"), sk.join(","));
    await c.query("select stk2_durdurma(false)");
    r = await fis(c, GIR([st(V.S40, D.K, 1)]));
    ok("S-1c anahtar kapanınca yazma sürer", r.ok, kisa(r.ileti));
    // ── S-2 yetki (oturumlu, authenticated rolüyle; tanımlar değişikliği geri alınır).
    await c.query("begin");
    await c.query(`update tanimlar set veri = jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', $1::jsonb), '{girisAktifMi}', 'true') where id = 'tekil'`,
      [JSON.stringify([{ id: "m2-y", kullaniciAdi: "m2yonetici", eposta: "m2yonetici@atolye.local", rol: "Yönetici" },
        { id: "m2-p", kullaniciAdi: "m2personel", eposta: "m2personel@atolye.local", rol: "Kullanıcı", yetkiler: { stok: { goruntuleme: true, kaydetme: true, duzenleme: false, silme: false } } }])]);
    const oturum = async (e) => { await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: e, sub: "00000000-0000-0000-0000-0000000000b1" })]); await c.query("set local role authenticated"); };
    await oturum("m2personel@atolye.local");
    const p1 = await deneTx(c, "select stk2_durdurma(true, 'x')");
    const p2 = await deneTx(c, "select stk2_donem_ac('D7')");
    const p3 = await deneTx(c, "select stk2_fis_yaz($1::jsonb)", [JSON.stringify({ istek: ist(), tur: "ACL", satirlar: [st(V.S40, D.K, 1)] })]);
    const p4 = await deneTx(c, "select stk2_fis_yaz($1::jsonb)", [JSON.stringify(GIR([st(V.S40, D.K, 1)]))]);
    const p5 = await deneTx(c, "insert into stk_depo (ad) values ('x')");
    const p6 = await deneTx(c, "select stk2_depo_ekle('Personel deposu')");
    await c.query("reset role"); await oturum("m2yonetici@atolye.local");
    const p7 = await deneTx(c, "select stk2_durdurma(true, 'Yönetici sınaması')");
    await c.query("rollback");
    ok("S-2a Yönetici olmayan durdurma / dönem açma / AÇL yapamaz", [p1, p2, p3].every((x) => kodu(x) === "42501"), [p1, p2, p3].map(kodu).join(","));
    ok("S-2b stok kaydetme yetkili kullanıcı GİR yazar; tanım yetkisi yoksa depo ekleyemez; tabloya doğrudan yazamaz", p4.ok && kodu(p6) === "42501" && kodu(p5) === "42501", `${kodu(p4)} ${kodu(p6)} ${kodu(p5)}`);
    ok("S-2c Yönetici durdurabilir", p7.ok, kisa(p7.ileti));

    ok("K-2 / Ö-6 son denetim temiz", (await denetim(c)).length === 0, JSON.stringify(await denetim(c)));
    const df = farklar(TABAN_DEG, degismezlik(db, DOKUNULMAZ));
    ok("Değişmezlik: F dizisinden sonra dokunulmaz tabloların hiçbiri değişmedi", df.length === 0, df.join(","));
  } finally { await c.end(); }
}

// ════════════════ D0 — anahtar kapalı / açık: iki yol (Ö-1, Ö-2, Ö-3, Ö-5) ════════════════
async function eskiFis(c, tur, n, miktar) {
  const yonetici = tur === "para";
  await c.query("begin");
  if (yonetici) {
    await c.query(`update tanimlar set veri = jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', '[{"id":"m2-y","kullaniciAdi":"m2yonetici","eposta":"m2yonetici@atolye.local","rol":"Yönetici"}]'), '{girisAktifMi}', 'true') where id = 'tekil'`);
    await c.query(`select set_config('request.jwt.claims', '{"role":"authenticated","email":"m2yonetici@atolye.local","sub":"00000000-0000-0000-0000-0000000000a1"}', true), set_config('request.headers', '{"x-atolye-surum":"1.744.485"}', true)`);
  }
  const r = await dene(c, "select fis_kes($1::jsonb) r", [JSON.stringify(eskiYuk(tur, n, miktar))]);
  if (r.ok) r.rows = [{ r: r.rows[0].r }];
  await c.query(r.ok ? "commit" : "rollback");
  return r;
}
async function grupD0() {
  yaz("\n── D0 — anahtar kapalıyken yeni yol, açıkken eski yol yazamaz (Ö-1 / Ö-2 / Ö-3 / Ö-5)");
  const db = yeniDb("d0", KURULU), c = await baglan(db);
  try {
    const { D, B, N } = await fikstur(c, { donemAc: false });
    let r = await eskiFis(c, "stok", "d0a", 7);
    const ss = psql(db, ["-c", `select trim_scale(miktar) from stk_stok where varyant_id = '${V.S40}'`]).trim();
    ok("Ö-1a D0 açıkken eski yol (fis_kes, gerçek istemci yükü) bugünkü gibi yazar", r.ok && ss === "7", `${kisa(r.ileti)} stk_stok ${ss}`);
    r = await eskiFis(c, "para", "d0p");
    ok("Ö-1b D0 açıkken eski yol para fişi yazar", r.ok, kisa(r.ileti));
    r = await fis(c, GIR([st(V.S40, D.K, 1)]));
    const r2 = await geri(c, { istek: ist("g"), fis_id: "yok" });
    ok("Ö-1c D0 açıkken yeni yol (fiş ve geri alma) yazamaz", kodu(r) === "M2001" && kodu(r2) === "M2001", `${kodu(r)} ${kodu(r2)}`);
    const d1 = await dene(c, "insert into stk2_fis (no, tur, donem_id, istek) values ('x', 'GIR', 'D0', 'x')");
    await c.query("begin"); await c.query("select set_config('stk2.yaz', '1', true)");
    const d2 = await deneTx(c, "insert into stk2_fis (no, tur, donem_id, istek) values ('x', 'GIR', 'D0', 'x')");
    const d3 = await deneTx(c, "insert into stk_bakiye (donem_id, varyant_id, depo_id, urun_id, miktar) values ('D0', $1, $2, $3, 5)", [V.S40, D.K, UE]);
    await c.query("rollback");
    ok("Ö-1d D0 açıkken yeni deftere doğrudan yazma da reddedilir (bayraksız M2010, bayraklı M2001)", kodu(d1) === "M2010" && kodu(d2) === "M2001" && kodu(d3) === "M2001", `${kodu(d1)} ${kodu(d2)} ${kodu(d3)}`);
    const eskiNo = psql(db, ["-c", "select id from stk_fis where aile = 'stok' order by olusturma limit 1"]).trim();
    // Anahtarı aç (yalnız yerel).
    await c.query("select stk2_donem_ac('D1')");
    r = await eskiFis(c, "stok", "d0b", 3);
    ok("Ö-2a D1 açıkken eski yolun stok fişi (fis_kes) reddedilir", kodu(r) === "M2003", kisa(r.ileti));
    r = await eskiFis(c, "para", "d0q");
    ok("Ö-2b D1 açıkken bağımsız mali (para) fiş sürer", r.ok, kisa(r.ileti) + (r.yer ? " @ " + r.yer : ""));
    const u1 = await dene(c, "update stk_fis set iptal = true, iptal_zamani = now() where id = $1", [eskiNo]);
    const u2 = await dene(c, "insert into stk_hareket (id, fis_id, varyant_id, urun_id, miktar) values ('x', $1, $2, $3, 1)", [eskiNo, V.S40, UE]);
    const u3 = await dene(c, "insert into stok_rezervasyonlari (id, siparis_id, miktar) values ('x', 'x', 1)");
    const u4 = await dene(c, "update stk_hareket set aciklama = 'x' where fis_id = $1", [eskiNo]);
    ok("Ö-2c D1 açıkken D0 stok fişinin iptali, stk_hareket ve stok_rezervasyonlari yazması reddedilir", [u1, u2, u3, u4].every((x) => kodu(x) === "M2003"), [u1, u2, u3, u4].map(kodu).join(","));
    // Ö-5: D0 7 + D1 5 aynı varyant; açık dönem görünümü yalnız 5, arşiv görünümü yalnız 7, iki dönemi toplayan yok.
    r = await fis(c, GIR([st(V.S40, D.K, 5)]));
    const v1 = psql(db, ["-c", `select coalesce(trim_scale(sum(miktar)), 0) from stk2_bakiye_v where varyant_id = '${V.S40}'`]).trim();
    const v0 = psql(db, ["-c", `select coalesce(trim_scale(sum(miktar)), 0) from stk2_eski_bakiye_v where varyant_id = '${V.S40}'`]).trim();
    const vs = psql(db, ["-c", `select trim_scale(miktar) from stk_stok where varyant_id = '${V.S40}'`]).trim();
    ok("Ö-5 açık dönem bakiyesi yalnız D1 (5); arşiv görünümü yalnız D0 (7); eski stk_stok D1'i toplamaz (7)", r.ok && v1 === "5" && v0 === "7" && vs === "7", `D1 ${v1} · D0 ${v0} · stk_stok ${vs}`);
    r = await dene(c, "insert into stk2_donem (id, sira, durum) values ('D9', 9, 'acik')");
    ok("Ö-3a ikinci açık dönem veritabanı kuralıyla reddedilir", kodu(r) === "23505", kodu(r));
    ok("Ö-4c açık dönem sunucudan okunur (D1)", psql(db, ["-c", "select acik_donem from stk2_acik_donem_v"]).trim() === "D1");
    ok("Denetim temiz (D0 / D1 karışık veride)", (await denetim(c)).length === 0, JSON.stringify(await denetim(c)));
  } finally { await c.end(); }
}

// ════════════════ GEÇİŞ — Ö-2a: dönem açma ile eşzamanlı eski / yeni yazma (iki sıra) ════════════════
async function grupGecis() {
  yaz("\n── GEÇİŞ — ara durum yok (Ö-2a) ve tek açık dönem (Ö-3)");
  const hazir = async (ad) => { const db = yeniDb(ad, KURULU); const c = await baglan(db); const f = await fikstur(c, { donemAc: false }); await c.end(); return { db, ...f }; };
  const kes = (n, m) => ["select fis_kes($1::jsonb)", [JSON.stringify(eskiYuk("stok", n, m))]];
  const ac = (d) => ["select stk2_donem_ac($1)", [d]];
  let x = await hazir("ga");
  let r = await ikili(x.db, ...kes("ga1", 4), ...ac("D1"));
  let c = await baglan(x.db);
  let ek = await eskiFis(c, "stok", "ga2", 1);
  const ssa = psql(x.db, ["-c", `select trim_scale(miktar) from stk_stok where varyant_id = '${V.S40}'`]).trim();
  ok("Ö-2a-1 eski yazma sürerken açma BEKLER; eski yazma D0'da kesinleşir, açmadan sonra eski yol reddedilir",
    r.a.ok && r.bekledi && r.b.ok && ssa === "4" && kodu(ek) === "M2003", `bekledi ${r.bekledi} · ${kodu(r.a)}/${kodu(r.b)} · stk_stok ${ssa} · sonra ${kodu(ek)}`);
  await c.end();
  x = await hazir("gb");
  r = await ikili(x.db, ...ac("D1"), ...kes("gb1", 4));
  ok("Ö-2a-2 açma sürerken eski yazma BEKLER, sonra reddedilir (hiçbir şey yazılmaz)", r.a.ok && r.bekledi && kodu(r.b) === "M2003" && psql(x.db, ["-c", "select count(*) from stk_fis"]).trim() === "0", `bekledi ${r.bekledi} · ${kodu(r.b)}`);
  x = await hazir("gc");
  r = await ikili(x.db, ...ac("D1"), "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify(GIR([st(V.S40, x.D.K, 2)]))]);
  ok("Ö-2a-3 açma sürerken yeni yazma BEKLER, sonra D1'e yazar", r.a.ok && r.bekledi && r.b.ok && r.b.rows[0].r.donem_id === "D1", `bekledi ${r.bekledi} · ${kodu(r.b)}`);
  x = await hazir("gd");
  r = await ikili(x.db, ...ac("D1"), ...kes("gd1", 4), { aSonu: "rollback" });
  const ssd = psql(x.db, ["-c", `select trim_scale(miktar) from stk_stok where varyant_id = '${V.S40}'`]).trim();
  ok("Ö-2a-4 açma geri alınırsa bekleyen eski yazma D0'da kabul edilir", r.bekledi && r.b.ok && ssd === "4" && psql(x.db, ["-c", "select acik_donem from stk2_ayar"]).trim() === "D0", `bekledi ${r.bekledi} · ${kodu(r.b)}`);
  x = await hazir("ge");
  c = await baglan(x.db); await c.query("select stk2_donem_ac('D1')"); await c.end();
  r = await ikili(x.db, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify(GIR([st(V.S40, x.D.K, 2)]))], ...ac("D2"));
  c = await baglan(x.db);
  const sonra = await fis(c, GIR([st(V.S40, x.D.K, 3)]));
  const bv = psql(x.db, ["-c", "select coalesce(trim_scale(sum(miktar)), 0) from stk2_bakiye_v"]).trim();
  ok("Ö-2a-5 D1 yazması sürerken D2 açma bekler; D1 fişi D1'de kalır, sonraki fiş D2'de, açık dönem bakiyesi yalnız D2 (3)",
    r.a.ok && r.bekledi && r.b.ok && r.a.rows[0].r.donem_id === "D1" && sonra.ok && sonra.s.donem_id === "D2" && bv === "3", `bekledi ${r.bekledi} · bakiye ${bv}`);
  r = await ikili(x.db, ...ac("D3"), ...ac("D3"));
  ok("Ö-3b aynı dönemi eşzamanlı iki açma: biri bekler ve reddedilir; tek açık dönem", r.a.ok && r.bekledi && kodu(r.b) === "M2005" && psql(x.db, ["-c", "select count(*) from stk2_donem where durum = 'acik'"]).trim() === "1", kodu(r.b));
  await c.end();
}

// ════════════════ K-2 — 1000 işlemlik rastgele dizi, her adımda denetim + bağımsız FIFO benzetimi ════════════════
async function grupK2() {
  yaz("\n── K-2 — 1000 rastgele işlem (her adımda denetim; beklenen sonuç sınamanın kendi FIFO benzetiminden)");
  const db = yeniDb("k2", KURULU), c = await baglan(db);
  try {
    const { D, N } = await fikstur(c);
    let tohum = Number(process.env.M2_TOHUM || 20261211);
    const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };
    const sec = (a) => a[Math.floor(rnd() * a.length)];
    const VS = [V.S40, V.S41, V.T40], DS = [D.K, D.T, D.M];
    // Benzetim: bakiye, artıran satırların açık miktarı, bağlar.
    const bak = new Map(), satir = new Map(), bags = [];
    const k = (v, d) => v + "|" + d;
    const acik = (id) => satir.get(id).m - bags.filter((b) => b.g === id && !b.coz).reduce((s, b) => s + b.m, 0);
    const uygula = (satirlar) => {
      for (const s of satirlar) {
        const kk = k(s.varyant_id, s.depo_id), m = Number(s.miktar);
        satir.set(s.hareket_id, { kk, m, fis: s.fis, iptal: false });
        bak.set(kk, (bak.get(kk) || 0) + m);
        if (m < 0) {
          let need = -m;
          for (const [id, x] of [...satir.entries()].sort((a, b) => a[0] - b[0])) {
            if (need <= 0) break;
            if (x.kk !== kk || x.m <= 0 || x.iptal) continue;
            const a = Math.min(acik(id), need); if (a <= 0) continue;
            bags.push({ c: s.hareket_id, g: id, m: a, coz: false }); need -= a;
          }
        }
      }
    };
    const fisler = []; const sayac = {}; let uyusmaz = 0, denetimHata = 0;
    for (let i = 1; i <= 1000; i++) {
      const tur = sec(["GIR", "GIR", "CIK", "TRF", "SAY", "GERI"]);
      let beklenen, r, yuk;
      if (tur === "GERI" && fisler.length) {
        const f = sec(fisler);
        if (f.iptal) beklenen = "M2072";
        else {
          const kendi = [...satir.entries()].filter(([, x]) => x.fis === f.id);
          const coz = bags.filter((b) => !b.coz && kendi.some(([id, x]) => id === b.c && x.m < 0));
          coz.forEach((b) => (b.coz = true));
          const tuketilmis = kendi.some(([id, x]) => x.m > 0 && bags.some((b) => b.g === id && !b.coz));
          if (tuketilmis) { coz.forEach((b) => (b.coz = false)); beklenen = "M2074"; } else beklenen = "KABUL";
        }
        r = await geri(c, { istek: ist("rg"), fis_id: f.id });
        if (r.ok) {
          f.iptal = true;
          for (const [, x] of satir) if (x.fis === f.id) { x.iptal = true; bak.set(x.kk, bak.get(x.kk) - x.m); }
        }
      } else {
        const v = sec(VS), d = sec(DS), m = 1 + Math.floor(rnd() * 20);
        if (tur === "TRF") { let h = sec(DS); if (h === d) h = DS[(DS.indexOf(d) + 1) % 3]; yuk = TRF(d, h, [st(v, null, m)]); beklenen = (bak.get(k(v, d)) || 0) >= m ? "KABUL" : "M2060"; }
        else if (tur === "CIK") { yuk = CIK([st(v, d, m)], N.fire); beklenen = (bak.get(k(v, d)) || 0) >= m ? "KABUL" : "M2060"; }
        else if (tur === "SAY") { const yon = sec(["arti", "eksi"]); yuk = { istek: ist(), tur: "SAY", neden_id: N.sayim, satirlar: [st(v, d, m, { yon })] }; beklenen = yon === "arti" || (bak.get(k(v, d)) || 0) >= m ? "KABUL" : "M2060"; }
        else { yuk = GIR([st(v, d, m)]); beklenen = "KABUL"; }
        r = await fis(c, yuk);
        if (r.ok) { fisler.push({ id: r.s.fis_id, iptal: false }); uygula(r.s.satirlar.map((s) => ({ ...s, fis: r.s.fis_id }))); }
      }
      sayac[`${tur}:${kodu(r)}`] = (sayac[`${tur}:${kodu(r)}`] || 0) + 1;
      if (kodu(r) !== beklenen) { uyusmaz++; if (uyusmaz <= 5) yaz(`   adım ${i} ${tur}: beklenen ${beklenen}, gelen ${kodu(r)} ${kisa(r.ileti, 120)}`); }
      if ((await denetim(c)).length) { denetimHata++; if (denetimHata <= 3) yaz(`   adım ${i}: denetim ${JSON.stringify(await denetim(c))}`); }
    }
    const sb = (await c.query("select varyant_id || '|' || depo_id k, miktar::float8 m from stk_bakiye")).rows;
    const bakFark = sb.filter((x) => (bak.get(x.k) || 0) !== x.m).length + [...bak.entries()].filter(([kk, m]) => m !== 0 && !sb.find((x) => x.k === kk)).length;
    const sbag = (await c.query("select cikis_hareket_id c, giris_hareket_id g, miktar::float8 m, cozuldu coz from stk_kaynak_bag order by id")).rows;
    const bagFark = sbag.length !== bags.length || sbag.some((x, i) => Number(x.c) !== bags[i].c || Number(x.g) !== bags[i].g || x.m !== bags[i].m || x.coz !== bags[i].coz);
    yaz(`   dağılım: ${Object.entries(sayac).sort().map(([a, b]) => `${a} ${b}`).join(" · ")}`);
    ok("K-1 / K-2 1000 adımın her birinde denetim temiz (Σ satır = bakiye, eksi yok, bağlar tutarlı)", denetimHata === 0, `denetim hatalı adım ${denetimHata}`);
    ok("K-2b her adımın sonucu (kabul / M2060 / M2074 / M2072) bağımsız benzetimin beklediğiyle aynı", uyusmaz === 0, `uyuşmayan ${uyusmaz}`);
    ok("K-2c son bakiye tablosu ve kaynak bağı tablosu benzetimle satır satır aynı", bakFark === 0 && !bagFark, `bakiye farkı ${bakFark} · bağ ${sbag.length}/${bags.length}`);
    const df = farklar(TABAN_DEG, degismezlik(db, DOKUNULMAZ));
    ok("Değişmezlik: K-2 dizisinden sonra dokunulmaz tablolar aynı", df.length === 0, df.join(","));
  } finally { await c.end(); }
}

// ════════════════ K-6 — eşzamanlılık çiftleri (iki sıra, tut yöntemi) + yük altında kilitlenme ölçümü ════════════════
async function grupK6() {
  yaz("\n── K-6 — eşzamanlılık (A işlemini açık tutar, B bekler; iki sıra) + kilitlenme ölçümü");
  const db = yeniDb("k6", KURULU);
  let c = await baglan(db);
  const { D, B, N } = await fikstur(c);
  const F = (y) => ["select stk2_fis_yaz($1::jsonb) r", [JSON.stringify(y)]];
  const G = (y) => ["select stk2_geri_al($1::jsonb) r", [JSON.stringify(y)]];
  const bk = async (v, d) => (await c.query("select coalesce(trim_scale(miktar), 0)::text m from stk_bakiye where varyant_id = $1 and depo_id = $2", [v, d])).rows.map((x) => x.m)[0] || "0";
  const cift = (ad, r, beklenB, ek = "") => ok(ad, r.a.ok && r.bekledi && kodu(r.b) === beklenB, `A ${kodu(r.a)} · B bekledi ${r.bekledi} → ${kodu(r.b)} ${kisa(r.b.ileti, 90)} ${ek}`);
  try {
    // P1 çift ÇIK aynı anahtar (bakiye yalnız birine yeter).
    await fis(c, GIR([st(V.S41, D.T, 10)]));
    let r = await ikili(db, ...F(CIK([st(V.S41, D.T, 8)], N.fire)), ...F(CIK([st(V.S41, D.T, 8)], N.fire)));
    cift("K-6.1 çift ÇIK: ikinci bekler, sonra yetersiz stokla reddedilir; eksi yok", r, "M2060", `bakiye ${await bk(V.S41, D.T)}`);
    // P2 ÇIK ↔ TRF (aynı kaynak), iki sıra.
    await fis(c, GIR([st(V.S41, D.M, 10)]));
    r = await ikili(db, ...F(CIK([st(V.S41, D.M, 8)], N.fire)), ...F(TRF(D.M, D.O, [st(V.S41, null, 8)])));
    cift("K-6.2a ÇIK önce, TRF bekler → reddedilir", r, "M2060");
    await fis(c, GIR([st(V.S41, D.M, 8)]));
    r = await ikili(db, ...F(TRF(D.M, D.O, [st(V.S41, null, 8)])), ...F(CIK([st(V.S41, D.M, 8)], N.fire)));
    cift("K-6.2b TRF önce, ÇIK bekler → reddedilir", r, "M2060", `M ${await bk(V.S41, D.M)} O ${await bk(V.S41, D.O)}`);
    // P3 TRF A→B ↔ TRF B→A (ters yön), iki sıra.
    await fis(c, GIR([st(V.T41, D.K, 10), st(V.T41, D.T, 10)]));
    r = await ikili(db, ...F(TRF(D.K, D.T, [st(V.T41, null, 5)])), ...F(TRF(D.T, D.K, [st(V.T41, null, 5)])));
    cift("K-6.3a TRF K→T önce, T→K bekler, ikisi de kesinleşir", r, "KABUL", `K ${await bk(V.T41, D.K)} T ${await bk(V.T41, D.T)}`);
    r = await ikili(db, ...F(TRF(D.T, D.K, [st(V.T41, null, 5)])), ...F(TRF(D.K, D.T, [st(V.T41, null, 5)])));
    cift("K-6.3b TRF T→K önce, K→T bekler, ikisi de kesinleşir", r, "KABUL", `K ${await bk(V.T41, D.K)} T ${await bk(V.T41, D.T)}`);
    // P4 giriş geri alma ↔ o girişten ÇIK, iki sıra.
    let g = await fis(c, GIR([st(V.S40, D.O, 10)]));
    r = await ikili(db, ...G({ istek: ist("g"), fis_id: g.s.fis_id }), ...F(CIK([st(V.S40, D.O, 5)], N.fire)));
    cift("K-6.4a giriş geri alınırken o girişten ÇIK bekler → yetersiz", r, "M2060");
    g = await fis(c, GIR([st(V.S40, D.O, 10)]));
    r = await ikili(db, ...F(CIK([st(V.S40, D.O, 5)], N.fire)), ...G({ istek: ist("g"), fis_id: g.s.fis_id }));
    cift("K-6.4b ÇIK önce, girişin geri alınması bekler → tüketildiği için reddedilir", r, "M2074");
    // P5 depo pasife alma ↔ o depoya fiş, iki sıra.
    const X = (await c.query("select stk2_depo_ekle('Yarış') id")).rows[0].id;
    r = await ikili(db, "select stk2_depo_aktif($1, false)", [X], ...F(GIR([st(V.S40, X, 1)])));
    cift("K-6.5a depo pasife alınırken fiş bekler → pasif depo", r, "M2030");
    await c.query("select stk2_depo_aktif($1, true)", [X]);
    r = await ikili(db, ...F(GIR([st(V.S40, X, 1)])), "select stk2_depo_aktif($1, false)", [X]);
    cift("K-6.5b fiş önce, pasife alma bekler → bakiye var, reddedilir", r, "M2033");
    // P6 ana birim değişikliği ↔ ilk fiş (UI hareketsiz) — birinci sıra burada, ikinci sıra ayrı kopyada.
    r = await ikili(db, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UI, B.g, D.T], ...F(GIR([st(V.I40, D.T, 5)])));
    const ib = (await c.query("select girilen_birim_id from stk2_hareket where urun_id = $1", [UI])).rows;
    cift("K-6.6a ana birim değişirken ilk fiş bekler, YENİ ana birimle yazılır", r, "KABUL", `satır birimi g: ${ib.length === 1 && ib[0].girilen_birim_id === B.g}`);
    ok("K-6.6a' ilk fiş yeni ana birimi kullandı", ib.length === 1 && ib[0].girilen_birim_id === B.g);
    const db2 = yeniDb("k6b", KURULU); const c2 = await baglan(db2); const f2 = await fikstur(c2); await c2.end();
    r = await ikili(db2, ...F(GIR([st(V.I40, f2.D.T, 5)])), "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UI, f2.B.g, f2.D.T]);
    cift("K-6.6b ilk fiş önce, ana birim değişikliği bekler → hareket var, reddedilir", r, "M2044");
    // P7 katsayı değişikliği ↔ fiş, iki sıra.
    r = await ikili(db, "select stk2_urun_birim_tanimla($1, $2, 11, '{giris,cikis,transfer,sayim,acilis}')", [UE, B.cm], ...F(GIR([st(V.S40, D.K, 1, { birim_id: B.cm, katsayi: 10 })])));
    cift("K-6.7a katsayı değişirken eski katsayıyı bilen fiş bekler → bayat katsayı reddi", r, "M2055");
    r = await ikili(db, ...F(GIR([st(V.S40, D.K, 1, { birim_id: B.cm, katsayi: 11 })])), "select stk2_urun_birim_tanimla($1, $2, 13, '{giris,cikis,transfer,sayim,acilis}')", [UE, B.cm]);
    const kat = (await c.query("select trim_scale(katsayi)::text k from stk2_hareket where fis_id = $1", [r.a.ok ? r.a.rows[0].r.fis_id : ""])).rows;
    cift("K-6.7b fiş önce, katsayı değişikliği bekler; fiş satırı eski katsayıyı (11) korur", r, "KABUL", `satır katsayısı ${kat.map((x) => x.k)}`);
    // P8 aynı istek eşzamanlı: aynı içerik → aynı sonuç, tek fiş; farklı içerik → ret.
    const ai = ist("es");
    r = await ikili(db, ...F(GIR([st(V.S40, D.K, 1)], ai)), ...F(GIR([st(V.S40, D.K, 1)], ai)));
    const n = (await c.query("select count(*)::int n from stk2_fis where istek = $1", [ai])).rows[0].n;
    ok("F-2d eşzamanlı aynı istek + aynı içerik: ikincisi bekler, aynı sonucu alır, tek fiş", r.a.ok && r.bekledi && r.b.ok && esit(r.a.rows[0].r, r.b.rows[0].r) && n === 1, `fiş ${n}`);
    const bi = ist("es");
    r = await ikili(db, ...F(GIR([st(V.S40, D.K, 1)], bi)), ...F(GIR([st(V.S40, D.K, 2)], bi)));
    cift("F-2e eşzamanlı aynı istek + farklı içerik: ikincisi bekler, reddedilir", r, "M2013");
    // P9 aynı fişin eşzamanlı iki geri alınması.
    g = await fis(c, GIR([st(V.S40, D.M, 3)]));
    r = await ikili(db, ...G({ istek: ist("g"), fis_id: g.s.fis_id }), ...G({ istek: ist("g"), fis_id: g.s.fis_id }));
    cift("K-5c aynı fişin eşzamanlı ikinci geri alınması bekler, reddedilir; tek etki", r, "M2072", `M ${await bk(V.S40, D.M)}`);
    ok("K-6 çiftlerden sonra denetim temiz", (await denetim(c)).length === 0, JSON.stringify(await denetim(c)));

    // YÜK: ters yön transfer çiftleri (aynı anda, tutmadan) + karışık 4 bağlantı × 150 işlem. Kilitlenme (40P01) SAYILIR ve raporlanır.
    await fis(c, GIR([st(V.T40, D.K, 500), st(V.T40, D.T, 500)]));
    const kod = {};
    const say = (x) => (kod[kodu(x)] = (kod[kodu(x)] || 0) + 1);
    const cA = await baglan(db), cB = await baglan(db);
    for (let i = 0; i < 100; i++) {
      const [x, y] = await Promise.all([fis(cA, TRF(D.K, D.T, [st(V.T40, null, 1 + (i % 3))])), fis(cB, TRF(D.T, D.K, [st(V.T40, null, 1 + (i % 2))]))]);
      say(x); say(y);
    }
    await cA.end(); await cB.end();
    const tersOk = Object.keys(kod).every((k) => k === "KABUL");
    ok("K-6.8 ters yön TRF çifti aynı anda 100 kez: hepsi kesinleşir, kilitlenme 0", tersOk, JSON.stringify(kod));
    const kar = {}; const bag = await Promise.all([0, 1, 2, 3].map(() => baglan(db)));
    let tohum = 7;
    const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };
    await Promise.all(bag.map(async (cc, w) => {
      const benim = [];
      for (let i = 0; i < 150; i++) {
        const v = [V.S40, V.S41][Math.floor(rnd() * 2)], ds = [D.K, D.T, D.M], d = ds[Math.floor(rnd() * 3)], h = ds[(ds.indexOf(d) + 1 + Math.floor(rnd() * 2)) % 3], m = 1 + Math.floor(rnd() * 15);
        const t = Math.floor(rnd() * 5); let x;
        if (t === 0 || t === 1) x = await fis(cc, GIR([st(v, d, m)]));
        else if (t === 2) x = await fis(cc, CIK([st(v, d, m)], N.fire));
        else if (t === 3) x = await fis(cc, TRF(d, h, [st(v, null, m), st(v === V.S40 ? V.S41 : V.S40, null, 1 + (m % 4))]));
        else x = benim.length ? await geri(cc, { istek: ist("yg"), fis_id: benim[Math.floor(rnd() * benim.length)] }) : await fis(cc, GIR([st(v, d, m)]));
        if (x.ok && x.s && x.s.fis_id && !x.s.geri_alindi) benim.push(x.s.fis_id);
        kar[kodu(x)] = (kar[kodu(x)] || 0) + 1;
      }
    }));
    await Promise.all(bag.map((x) => x.end()));
    const beklenmeyen = Object.keys(kar).filter((k) => !["KABUL", "M2060", "M2074", "M2072"].includes(k));
    ok("K-6.9 4 bağlantı × 150 karışık işlem (iki satırlı ters TRF dahil): yalnız beklenen sonuçlar, kilitlenme 0", beklenmeyen.length === 0, JSON.stringify(kar));
    if (kar["40P01"]) RISK("K-6.9", `kilitlenme ${kar["40P01"]} kez (veri bozulmaz, işlem geri alınır)`);
    ok("K-6 yükten sonra denetim temiz, eksi yok", (await denetim(c)).length === 0, JSON.stringify(await denetim(c)));
    const df = farklar(TABAN_DEG, degismezlik(db, DOKUNULMAZ));
    ok("Değişmezlik: K-6'dan sonra dokunulmaz tablolar aynı", df.length === 0, df.join(","));
  } finally { await c.end(); }
}

// ════════════════ Y2 — geri alma: boş kurulum ve örnek hareketli kopya ════════════════
async function grupY2() {
  yaz("\n── Y2 — geri alma gidiş-dönüşü (boş kurulum + örnek hareketli kopya)");
  const s0 = semaOzet(TABAN).ozet;
  const a = yeniDb("y2a", TABAN);
  psql(a, ["-f", M1]); psql(a, ["-f", M1G]);
  ok("Y2a boş kurulum: uygula + geri al → şema A1 öncesiyle aynı, içerik aynı", semaOzet(a).ozet === s0 && farklar(TABAN_DEG, degismezlik(a, DOKUNULMAZ)).length === 0);
  psql(a, ["-f", M1]);
  ok("Y2a' geri alınmış kopyaya yeniden kurulum çalışır", psql(a, ["-c", "select acik_donem from stk2_ayar"]).trim() === "D0");
  const r0 = psqlDene(a, ["-f", M1]);
  ok("Y2a'' ikinci kurulum önkoşulda durur, hiçbir şey değişmez", !r0.ok && /zaten var/.test(r0.hata), kisa(r0.hata, 120));
  const b = yeniDb("y2b", KURULU);
  const c = await baglan(b); const { D, N } = await fikstur(c);
  await fis(c, GIR([st(V.S40, D.K, 10)])); await fis(c, CIK([st(V.S40, D.K, 4)], N.fire)); await fis(c, TRF(D.K, D.T, [st(V.S40, null, 3)]));
  await c.end();
  const once = semaOzet(b).ozet;
  const veri = psql(b, ["-c", "select (select count(*) from stk2_fis) || '/' || (select count(*) from stk2_hareket) || '/' || (select count(*) from stk_bakiye) || '/' || (select count(*) from stk_depo)"]).trim();
  const r = psqlDene(b, ["-f", M1G]);
  const sonra = semaOzet(b).ozet;
  const veri2 = psql(b, ["-c", "select (select count(*) from stk2_fis) || '/' || (select count(*) from stk2_hareket) || '/' || (select count(*) from stk_bakiye) || '/' || (select count(*) from stk_depo)"]).trim();
  ok("Y2b örnek hareketli kopyada onaysız geri alma REDDEDİLİR, kaybolacakları sayar, hiçbir nesne / satır değişmez",
    !r.ok && /GERİ ALMA YAPILMADI/.test(r.hata) && /stk2_fis 3 satır/.test(r.hata) && /açık dönem D1/.test(r.hata) && once === sonra && veri === veri2, `${kisa(r.hata.split("\n")[0], 260)} · ${veri} → ${veri2}`);
  const r2 = psqlDene(b, ["-c", "set stk2.geri_al_onay = 'YANLIS'", "-f", M1G]);
  ok("Y2c yanlış onay metniyle de çalışmaz", !r2.ok && semaOzet(b).ozet === once);
  const r3 = psqlDene(b, ["-c", "set stk2.geri_al_onay = 'VERILER-SILINSIN'", "-f", M1G]);
  ok("Y2d açık onayla çalışır: şema A1 öncesiyle aynı, dokunulmaz tabloların içeriği aynı", r3.ok && semaOzet(b).ozet === s0 && farklar(TABAN_DEG, degismezlik(b, DOKUNULMAZ)).length === 0, kisa(r3.hata, 120));
  // D1 açık ama veri yok (yalnız dönem açılmış) da veri kaybı sayılır mı? Açık dönem D0 değilse geri alma eski yolu yeniden açar → ret.
  const e = yeniDb("y2e", KURULU); psql(e, ["-c", "select stk2_donem_ac('D1')"]);
  const r4 = psqlDene(e, ["-f", M1G]);
  ok("Y2e yalnız dönem açılmış kopyada da onaysız geri alma reddedilir (açık dönem D1)", !r4.ok && /açık dönem D1/.test(r4.hata), kisa((r4.hata || "").split("\n")[0], 160));
}

// ════════════════ Y3 — SQL dosyası mevcut tablolara veri yazmıyor; dolar kuralı ════════════════
function grupY3() {
  yaz("\n── Y3 — kurulum dosyalarının statik denetimi");
  const yeni = new Set(["stk2_ayar", "stk2_donem", "stk_depo", "birim", "birim_donusum", "urun_stok_ayar", "urun_birim", "stk2_neden", "stk2_istek", "stk2_fis", "stk2_hareket", "stk_bakiye", "stk_kaynak_bag"]);
  for (const f of [M1, M1G]) {
    const s = fs.readFileSync(f, "utf8").replace(/--[^\n]*/g, "");
    const hedefler = [...s.matchAll(/\b(?:insert\s+into|update|delete\s+from)\s+(?:public\.)?([a-z_0-9]+)/gi)].map((m) => m[1].toLowerCase())
      .filter((t) => !["set", "of", "on", "or"].includes(t));
    const yabanci = [...new Set(hedefler.filter((t) => !yeni.has(t) && !t.startsWith("pg_temp") && t !== "pg_temp"))];
    ok(`Y3 ${path.basename(f)}: mevcut tablolara INSERT / UPDATE / DELETE yok`, yabanci.length === 0, yabanci.join(","));
    const dolar = (s.match(/\$/g) || []).length, cift = (s.match(/\$\$/g) || []).length * 2;
    ok(`Y3 ${path.basename(f)}: dolar işareti yalnız düz $$ çiftlerinde`, dolar === cift && cift % 4 === 0, `${dolar} / ${cift}`);
  }
}

(async () => {
  const bas = Date.now();
  yaz(`A0 + A1 kabul sınaması · şablon ${SABLON} · M1 ${O.md5(fs.readFileSync(M1, "utf8")).slice(0, 12)} · geri al ${O.md5(fs.readFileSync(M1G, "utf8")).slice(0, 12)} · ${new Date().toISOString()}`);
  try {
    hazirla();
    if (SECIM.includes("A0")) await grupA0();
    if (SECIM.includes("F")) await grupF();
    if (SECIM.includes("D0")) await grupD0();
    if (SECIM.includes("GECIS")) await grupGecis();
    if (SECIM.includes("K2")) await grupK2();
    if (SECIM.includes("K6")) await grupK6();
    if (SECIM.includes("Y2")) await grupY2();
    if (SECIM.includes("Y3")) grupY3();
  } catch (e) { kal++; kalanlar.push("ÇÖKME"); yaz(`✗ ÇÖKME ${e.stack}`); }
  finally { if (!process.env.M2_TUT) olusan.forEach((d) => { try { dbSil(d); } catch (e) { /* bağlantı kalmış olabilir */ } }); }
  yaz(`\nSONUÇ ${gec} ✓ / ${kal} ✗${risk ? ` / ${risk} ⚠` : ""} · ${Math.round((Date.now() - bas) / 1000)} sn${kalanlar.length ? " · kalan: " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
