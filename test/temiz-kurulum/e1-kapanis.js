// E-1 KAPANIŞ ÖLÇÜMLERİ (17 Aralık; kullanıcı: "Kapanış için yalnız şu hedefli ölçümleri tamamla") — M9 sunucu, temiz kurulum zinciri üstünde,
// oturumlu (PostgREST benzetimi; e1.js düzeneği). Yalnız yerel: kendi tabanını (TK_E1K_DB, varsayılan tk_e1k) siler ve kurar.
// TK_E1K_SABLON=<db> verilirse kur.sh yerine o şablondan kopyalar (geliştirme koşusu). Çıktı: cikti/e1-kapanis.txt.
//   K1  alış iadesi: ayrılmış / tüketilmiş / başka depoya aktarılmış stok nedeniyle iade reddedilirse mali düzeltme de YAZILMAZ (birlikte onay
//       atomik; ayrı iade de reddedilir); stok yeniden yetince aynı bekleyen düzeltme onaylanır (ret stok yüzündendi — denetim örneği).
//   K2  iade geri alma → yeniden iade zinciri: iade edilebilir sınır (fatura satırı − çözülmemiş iadeler) korunur; mali kayıt (düzeltme, cari,
//       net) hiç değişmez.
//   K3  Resmi / Muhasebe defterli kaynak: düzeltmenin cari satırı kaynağın defterinde; bakiye etkisi yalnız o defterin bakışında; yük defter
//       taşıyamaz; okunamayan Resmi tutarlı Muhasebe kaydı varken Resmi bakış "hesaplanamıyor".
// Uygulama içi mali belge; resmî e-fatura / e-arşiv iade ya da iptal entegrasyonu DEĞİLDİR.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/e1-kapanis.txt");
const DB = process.env.TK_E1K_DB || "tk_e1k";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const maskele = (s) => s.split(KOK).join("<kök>");
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 200);

const KUL = {
  yon: "tk-yonetici@atolye.local", depo: "tk-depo@atolye.local", ayir: "tk-ayirma@atolye.local", sevk: "tk-sevk@atolye.local",
  fs: "tk-fatura-satis@atolye.local", fsi: "tk-fatura-satis-iade@atolye.local", foi: "tk-fatura-onay-iade@atolye.local",
};
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
let c;
async function oturum(eposta, sql, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const ret = (r, kod) => !r.ok && r.kod === kod;
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
let no = 0;
const ist = (on) => `e1k-${on}-${process.pid}-${++no}`;
const n = (x) => (x === null || x === undefined ? null : String(Number(x)));

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# E-1 kapanış ölçümleri — uygulama sürümü ${SURUM}; paket stok-v2/model2/M9-fatura-duzeltme.sql; zincir stok-v2/temiz-kurulum/kur.sh`);
  yaz(`# Not: uygulama içi mali belge — resmî e-fatura / e-arşiv iade-iptal entegrasyonu değildir.`);
  psql("postgres", `drop database if exists ${DB}`); // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_E1K_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_E1K_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  let r, x;

  // ── HAZIRLIK ──
  const cari = { goruntuleme: true, kaydetme: true };
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, silme: true, mal_kabul: true } } },
    { id: "u-ayir", kullaniciAdi: "Ayırma", eposta: KUL.ayir, rol: "Personel", yetkiler: { stok: { goruntuleme: true, ayirma: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-fs", kullaniciAdi: "FaturaSatis", eposta: KUL.fs, rol: "Personel", yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari } },
    { id: "u-fsi", kullaniciAdi: "FaturaSatisIade", eposta: KUL.fsi, rol: "Personel",
      yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari, stok: { goruntuleme: true, sevk: true } } },
    { id: "u-foi", kullaniciAdi: "FaturaOnayIade", eposta: KUL.foi, rol: "Personel",
      yetkiler: { fatura: { alis: true, alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari, stok: { goruntuleme: true, mal_kabul: true } } }])]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }] })]);
  const V = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul' and olcu_id = 'b-40'");
  const D = {};
  D.B = (await adim("depo", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  D.K = (await adim("kabul depo", KUL.yon, "select stk2_depo_ekle('Kabul Depo') id")).d;
  D.I = (await adim("iade depo", KUL.yon, "select stk2_depo_ekle('İade Depo') id")).d;
  const BCF = (await adim("birim", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  const NF = (await adim("neden fire", KUL.yon, "select stk2_neden_ekle('Fire', '{CIK}') id")).d;
  const NG = (await adim("neden geri", KUL.yon, "select stk2_neden_ekle('Hatalı kayıt', '{GERI}') id")).d;
  await adim("stok ayarı", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, D.B]);
  await adim("giriş", KUL.depo, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: V, depo_id: D.B, girilen_miktar: 200 }] })]);
  await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb),
    ('c-res', 'Sınama Resmi Müşteri', 'Müşteri', '{}'::jsonb), ('c-muh', 'Sınama Muhasebe Müşteri', 'Müşteri', '{}'::jsonb), ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', '{}'::jsonb)`);
  await adim("siparişler", KUL.yon, `insert into siparisler (id, siparis_no, tip, cari_id, durum) values
    ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı'), ('ss-2', 'SS-2', 'Satış', 'c-mus', 'Onaylandı'), ('ss-r', 'SS-R', 'Satış', 'c-res', 'Onaylandı'),
    ('ss-m', 'SS-M', 'Satış', 'c-muh', 'Onaylandı'), ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı')`);
  const kal = (id, sp, miktar, fiyat, ek = {}) => ({ id, siparis_id: sp, urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar,
    birim: "Çift", fiyat, para_birimi: "TRY", ek: { ...ek, stk2: { varyant_id: V, birim_id: BCF } } });
  await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-1", "ss-1", 40, 250, { kdvOrani: 10 }), kal("sk-2", "ss-2", 30, 250, { kdvOrani: 10 }), kal("sk-r", "ss-r", 10, 100), kal("sk-m", "ss-m", 10, 100),
    kal("ak-1", "as-1", 30, 100)] } })]);
  const sevk = async (sp, k, m) => { const y = await oturum(KUL.sevk, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("s"), siparis_id: sp,
    satirlar: [{ kalem_id: k, depo_id: D.B, girilen_miktar: m }] })]); hz.push(`sevk ${k}:${y.ok ? "ok" : sonuc(y)}`); return y.ok ? y.d.satirlar[0].hareket_id : null; };
  const h1 = await sevk("ss-1", "sk-1", 20), hR = await sevk("ss-r", "sk-r", 10), hM = await sevk("ss-m", "sk-m", 10);
  await adim("eşle", KUL.yon, "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist("esle"), kalem_id: "ak-1", varyant_id: V, birim_id: BCF, kalem_miktar: 30 })]);
  await adim("kabul", KUL.depo, "select stk2_kabul_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("kbl"), tur: "siparisli", siparis_id: "as-1", cari_id: "c-ted", depo_id: D.K,
    satirlar: [{ alis_kalem_id: "ak-1", varyant_id: V, kaynak: "sayim", kabul: { girilen_miktar: 20, birim_id: BCF } }] })]);
  const hA = await deger("select alg_hareket_id from stk2_kabul_satir where alis_kalem_id = 'ak-1' order by id desc limit 1");
  const fatura = async (e, tur, hid, m, bas) => {
    const sat = [{ stok_hareket_id: hid, miktar: m }];
    const on = await oturum(e, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur, satirlar: sat, ...bas })]);
    if (!on.ok) return { hata: sonuc(on) };
    const fn = tur === "satis" ? "stk2_satis_faturasi_yaz" : "stk2_alis_faturasi_yaz";
    const y = await oturum(e, `select ${fn}($1::jsonb) r`, [JSON.stringify({ istek: ist("f"), satirlar: sat, onizleme_iz: on.d.iz, ...bas, ...(tur === "alis" ? { tedarikci_belge_no: "T-1" } : {}) })]);
    return y.ok ? y.d : { hata: sonuc(y) };
  };
  const F1 = await fatura(KUL.fs, "satis", h1, 20, { defter: "Genel", tarih: "2026-12-10" });
  const FR = await fatura(KUL.fs, "satis", hR, 10, { defter: "Resmi", tarih: "2026-12-10" });
  const FM = await fatura(KUL.fs, "satis", hM, 10, { defter: "Muhasebe", tarih: "2026-12-10" });
  const FA = await fatura(KUL.foi, "alis", hA, 20, { defter: "Genel", tarih: "2026-12-11" });
  const onA = FA.fatura_id ? await oturum(KUL.foi, "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("on"), fatura_id: FA.fatura_id })]) : { ok: false };
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  const fx = await deger("select string_agg(no || ':' || durum || ':' || defter || ':' || trim_scale(toplam)::text, ' ' order by no) from stk2_fatura");
  ok("H-0 hazırlık: ürün, 3 depo, giriş 200 (mamul), 4 cari, 5 sipariş, 3 sevk, alış kabulü 20 çift KABUL deposuna; kaynak faturalar KESİN (Genel / Resmi / Muhasebe satış + Genel alış)",
    !hzKotu.length && [F1, FR, FM, FA].every((y) => y.fatura_id) && onA.ok, hzKotu.length ? hzKotu.join(" · ") : `${fx} ${[F1, FR, FM, FA].map((y) => y.hata || "").join(" ")}`);

  // Ölçüm yardımcıları
  const onizle = (e, yuk) => oturum(e, "select stk2_fatura_duzeltme_onizle($1::jsonb) r", [JSON.stringify(yuk)]);
  const hazir = async (e, yuk) => {
    const on = await onizle(e, yuk);
    if (!on.ok) return { on, hz: on };
    return { on, hz: await oturum(e, "select stk2_fatura_duzeltme_hazirla($1::jsonb) r", [JSON.stringify({ istek: ist("dh"), ...yuk, onizleme_iz: on.d.iz })]) };
  };
  const onayla = (e, id) => oturum(e, "select stk2_fatura_duzeltme_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("do"), duzeltme_id: id })]);
  const iade = (e, yuk) => oturum(e, "select stk2_fatura_iade_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("ia"), ...yuk })]);
  const fis = (e, yuk) => oturum(e, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("fis"), ...yuk })]);
  const geri = (e, fid) => oturum(e, "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("geri"), fis_id: fid, neden_id: NG })]);
  const stok = (dp) => deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk_bakiye where varyant_id = $1 and depo_id = $2", [V, dp]);
  // Mali iz: bütün cari satırları + düzeltme başlık / satırları + para fişleri (stk_fis) — K1 / K2 boyunca karşılaştırılır.
  const maliIz = () => deger(`select md5(coalesce((select string_agg(row(h.*)::text, '|' order by h.id) from car_hareket h), '')
    || coalesce((select string_agg(row(d.*)::text, '|' order by d.id) from stk2_fatura_duzeltme d), '')
    || coalesce((select string_agg(row(s.*)::text, '|' order by s.duzeltme_id, s.satir_no) from stk2_fatura_duzeltme_satir s), '')
    || coalesce((select string_agg(row(f.*)::text, '|' order by f.id) from stk_fis f), ''))`);
  const durum = async () => satir(`select (select count(*)::int from car_hareket) car, (select count(*)::int from stk_fis) pf, (select count(*)::int from stk2_hareket) har,
    (select count(*)::int from stk2_fatura_iade) ia, (select count(*)::int from stk2_fatura_duzeltme where durum = 'kesin') kesin`);
  const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const netOku = (fid) => satir(`select trim_scale(net_miktar)::text m, trim_scale(net_matrah)::text mt, trim_scale(iade_edilen)::text ie, trim_scale(iade_edilebilir)::text ieb
    from stk2_fatura_net_v where fatura_id = $1 and satir_no = 1`, [fid]);

  // ══ K1 alış iadesi reddi → mali düzeltme yazılmaz ══
  const yA = { fatura_id: FA.fatura_id, kip: "kismi", belge_tarihi: "2026-12-14", gerekce: "8 çift kusurlu — tedarikçiye iade", fiziksel_iade: true,
    satirlar: [{ satir_no: 1, miktar: 8, iade_depo_id: D.K }] };
  const DA = await hazir(KUL.foi, yA);
  const DAid = DA.hz.ok ? DA.hz.d.duzeltme_id : null;
  ok("K1-0 alış düzeltmesi (8 çift, birlikte iade, kabul deposundan) BEKLEYEN hazırlandı; kabul deposu 20", DA.hz.ok && (await stok(D.K)) === "20", sonuc(DA.hz));
  const reddet = async (ad, aciklama, kod) => {
    const iz0 = await maliIz(), d0 = await durum(), k0 = await stok(D.K);
    const o = await onayla(KUL.foi, DAid);
    const i = await iade(KUL.foi, { fatura_id: FA.fatura_id, satirlar: [{ satir_no: 1, miktar: 8, depo_id: D.K }] });
    const dd = await satir("select durum, car_hareket_id, iade_fis_id from stk2_fatura_duzeltme where id = $1", [DAid]);
    ok(`${ad} ${aciklama}: birlikte onay ${kod} ile reddedildi ve mali düzeltme YAZILMADI (düzeltme bekleyen, cari / para fişi / iade bağı / stok aynı); ayrı iade de reddedildi`,
      ret(o, kod) && !i.ok && dd.durum === "bekleyen" && !dd.car_hareket_id && !dd.iade_fis_id && (await maliIz()) === iz0 && esit(await durum(), d0) && (await stok(D.K)) === k0,
      `onay ${sonuc(o)} · ayrı iade ${sonuc(i)} · ${dd.durum} · kabul depo ${await stok(D.K)}`);
  };
  // a) ayrılmış: kabul deposundaki 20 çiftin 15'i satış ihtiyacına ayrılır → serbest 5 < 8
  const ih = await oturum(KUL.ayir, "select stk2_satis_ihtiyac_ac($1::jsonb) r", [JSON.stringify({ kalem_id: "sk-2" })]);
  const ayr = ih.ok ? await oturum(KUL.ayir, "select stk2_tahsis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: ih.d.ihtiyac_id, depo_id: D.K, girilen_miktar: 15 }] })]) : ih;
  yaz(`# K1-a hazırlık: ihtiyaç ${sonuc(ih)} · AYR 15 ${sonuc(ayr)} · kabul deposu ayrılmış ${await deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk2_tahsis_bakiye where varyant_id = $1 and depo_id = $2", [V, D.K])}`);
  await reddet("K1-a", "AYRILMIŞ stok (depoda 20, ayrılmış 15)", "M2838");
  const coz = await oturum(KUL.ayir, "select stk2_tahsis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("coz"), tur: "COZ", satirlar: [{ ihtiyac_id: ih.d.ihtiyac_id, depo_id: D.K, girilen_miktar: 15 }] })]);
  // b) tüketilmiş: 15 çift fire çıkışı → depoda 5 < 8
  const cik = await fis(KUL.depo, { tur: "CIK", neden_id: NF, satirlar: [{ varyant_id: V, depo_id: D.K, girilen_miktar: 15 }] });
  yaz(`# K1-b hazırlık: ÇÖZ 15 ${sonuc(coz)} · ÇIK 15 ${sonuc(cik)} · kabul deposu ${await stok(D.K)}`);
  await reddet("K1-b", "TÜKETİLMİŞ stok (15 çift çıkış; depoda 5)", "M2060");
  const gc = await geri(KUL.depo, cik.d && cik.d.fis_id);
  // c) aktarılmış: 15 çift mamul depoya transfer → depoda 5 < 8
  const trf = await fis(KUL.depo, { tur: "TRF", kaynak_depo_id: D.K, hedef_depo_id: D.B, satirlar: [{ varyant_id: V, girilen_miktar: 15 }] });
  yaz(`# K1-c hazırlık: ÇIK geri al ${sonuc(gc)} · TRF 15 ${sonuc(trf)} · kabul deposu ${await stok(D.K)}`);
  await reddet("K1-c", "BAŞKA DEPOYA AKTARILMIŞ stok (15 çift transfer; depoda 5)", "M2060");
  const gt = await geri(KUL.depo, trf.d && trf.d.fis_id);
  const kOnce = await stok(D.K);
  const oA = await onayla(KUL.foi, DAid);
  x = await satir("select d.durum, (select row_to_json(h) from car_hareket h where h.id = d.car_hareket_id) ch, (select f.tur from stk2_fis f where f.id = d.iade_fis_id) ft from stk2_fatura_duzeltme d where id = $1", [DAid]);
  ok("K1-d denetim örneği: stok geri gelince (TRF geri alındı, kabul deposu 20) AYNI bekleyen düzeltme onaylanır — Borç 960 (8 × 100 + ürün KDV %20) + aynı işlemde CIK −8 (kabul deposu 12); retler stok yüzündendi",
    gt.ok && kOnce === "20" && oA.ok && x.durum === "kesin" && x.ch && x.ch.yon === "Borç" && n(x.ch.tutar) === "960" && x.ft === "CIK" && (await stok(D.K)) === "12",
    `geri al ${sonuc(gt)} · onay ${sonuc(oA)} · ${x.durum} ${x.ch && x.ch.yon} ${x.ch && n(x.ch.tutar)} ${x.ft} · kabul depo ${await stok(D.K)}`);

  // ══ K2 iade geri alma → yeniden iade zinciri (satış faturası F1, 20 çift) ══
  const DS = await hazir(KUL.fsi, { fatura_id: F1.fatura_id, kip: "kismi", gerekce: "5 çift iade + mali düzeltme", fiziksel_iade: true, belge_tarihi: "2026-12-12",
    satirlar: [{ satir_no: 1, miktar: 5, iade_depo_id: D.I }] });
  const oS = DS.hz.ok ? await onayla(KUL.fsi, DS.hz.d.duzeltme_id) : DS.hz;
  const DSiade = oS.ok ? oS.d.iade_fis_id : null;
  const izS = await maliIz(), netS = await netOku(F1.fatura_id);
  ok("K2-0 satış düzeltmesi 5 çift + birlikte iade kesin: net 15, iade edilen 5, iade edilebilir 15", oS.ok && netS.m === "15" && netS.ie === "5" && netS.ieb === "15",
    `${sonuc(oS)} · ${JSON.stringify(netS)}`);
  const i1 = await iade(KUL.fsi, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: 1, miktar: 15, depo_id: D.I }] });
  const i1b = await iade(KUL.fsi, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: 1, miktar: 1, depo_id: D.I }] });
  ok("K2-1 ayrı iade 15 (toplam 20 = fatura satırı) kabul; 1 çift daha M2838", i1.ok && ret(i1b, "M2838"), `${sonuc(i1)} · ${sonuc(i1b)}`);
  const g1 = await geri(KUL.depo, i1.d && i1.d.iade_fis_id);
  const n1 = await netOku(F1.fatura_id);
  const i2b = await iade(KUL.fsi, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: 1, miktar: 16, depo_id: D.I }] });
  const i2 = await iade(KUL.fsi, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: 1, miktar: 15, depo_id: D.I }] });
  ok("K2-2 ayrı iade geri alındı → iade edilebilir yeniden 15; 16 M2838, 15 kabul (toplam yine 20)",
    g1.ok && n1.ieb === "15" && ret(i2b, "M2838") && i2.ok && (await netOku(F1.fatura_id)).ieb === "0", `geri al ${sonuc(g1)} · ${n1.ieb} · ${sonuc(i2b)} · ${sonuc(i2)}`);
  const g2 = await geri(KUL.depo, DSiade);
  const n2 = await netOku(F1.fatura_id);
  const i3b = await iade(KUL.fsi, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: 1, miktar: 6, depo_id: D.I }] });
  const i3 = await iade(KUL.fsi, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: 1, miktar: 5, depo_id: D.I }] });
  ok("K2-3 düzeltmeye BAĞLI iade fişi geri alındı → iade edilebilir 5; 6 M2838, 5 kabul; mali düzeltme kesin kaldı",
    g2.ok && n2.ieb === "5" && ret(i3b, "M2838") && i3.ok && (await deger("select durum from stk2_fatura_duzeltme where id = $1", [DS.hz.d.duzeltme_id])) === "kesin",
    `geri al ${sonuc(g2)} · ${n2.ieb} · ${sonuc(i3b)} · ${sonuc(i3)}`);
  const netSon = await netOku(F1.fatura_id);
  const izSonMali = await deger(`select md5(coalesce((select string_agg(row(h.*)::text, '|' order by h.id) from car_hareket h), '')
    || coalesce((select string_agg(row(d.*)::text, '|' order by d.id) from stk2_fatura_duzeltme d), '') || coalesce((select string_agg(row(s.*)::text, '|' order by s.duzeltme_id, s.satir_no) from stk2_fatura_duzeltme_satir s), '')
    || coalesce((select string_agg(row(f.*)::text, '|' order by f.id) from stk_fis f), ''))`);
  ok("K2-4 zincir boyunca MALİ kayıt değişmedi: cari satırları, düzeltme başlık / satırları, para fişleri md5 aynı; net 15 çift / 3.750 aynı; çözülmemiş iade toplamı 20 = fatura satırı",
    izSonMali === izS && netSon.m === netS.m && netSon.mt === netS.mt && netSon.ie === "20"
      && (await deger("select trim_scale(sum(miktar))::text from stk2_fatura_iade where kaynak_fatura_id = $1 and not cozuldu", [F1.fatura_id])) === "20",
    `${izSonMali === izS ? "md5 aynı" : "md5 FARKLI"} · net ${netSon.m}/${netSon.mt} · iade edilen ${netSon.ie}`);

  // ══ K3 Resmi / Muhasebe defterli kaynak ══
  const bakis = (o) => (o.d && o.d.bakiye ? o.d.bakiye.map((b) => `${b.bakis}:${b.durum}${b.durum === "hesaplandi" ? `:${n(b.once)}→${n(b.sonra)}` : ""}`).join(",") : "yok");
  const yR = { fatura_id: FR.fatura_id, kip: "kismi", gerekce: "Resmi defter düzeltmesi", satirlar: [{ satir_no: 1, miktar: 2 }] };
  const oR = await onizle(KUL.fs, yR);
  const rDef = await onizle(KUL.fs, { ...yR, defter: "Genel" });
  const DR = await hazir(KUL.fs, yR);
  const oRk = DR.hz.ok ? await onayla(KUL.fs, DR.hz.d.duzeltme_id) : DR.hz;
  x = await satir("select d.defter, (select row_to_json(h) from car_hareket h where h.id = d.car_hareket_id) ch, (select defter from stk2_fatura where id = d.kaynak_fatura_id) kd from stk2_fatura_duzeltme d where id = $1", [DR.hz.d && DR.hz.d.duzeltme_id]);
  ok("K3-1 Resmi kaynak: önizleme bakiye etkisini YALNIZ Resmi bakışta gösterir (1.200 → 960); düzeltmenin defteri ve cari satırı Resmi (kaynak defter korunur); yük defter taşıyamaz (M2831 tanınmayan alan)",
    oR.ok && bakis(oR) === "Resmi:hesaplandi:1200→960" && ret(rDef, "M2831") && oRk.ok && x.defter === "Resmi" && x.kd === "Resmi" && x.ch && x.ch.defter === "Resmi" && n(x.ch.tutar) === "240",
    `${bakis(oR)} · defter anahtarı ${sonuc(rDef)} · ${x.defter} / cari ${x.ch && x.ch.defter} ${x.ch && n(x.ch.tutar)}`);
  const yM = { fatura_id: FM.fatura_id, kip: "kismi", gerekce: "Muhasebe defter düzeltmesi", satirlar: [{ satir_no: 1, miktar: 3 }] };
  const oM = await onizle(KUL.fs, yM);
  const DM = await hazir(KUL.fs, yM);
  const oMk = DM.hz.ok ? await onayla(KUL.fs, DM.hz.d.duzeltme_id) : DM.hz;
  x = await satir("select d.defter, (select row_to_json(h) from car_hareket h where h.id = d.car_hareket_id) ch from stk2_fatura_duzeltme d where id = $1", [DM.hz.d && DM.hz.d.duzeltme_id]);
  ok("K3-2 Muhasebe kaynak: önizleme iki bakışı da gösterir (Genel ve Resmi 1.200 → 840 — Muhasebe kaydı ikisinde de sayılır); düzeltmenin defteri ve cari satırı Muhasebe",
    oM.ok && bakis(oM) === "Genel:hesaplandi:1200→840,Resmi:hesaplandi:1200→840" && oMk.ok && x.defter === "Muhasebe" && x.ch && x.ch.defter === "Muhasebe" && n(x.ch.tutar) === "360",
    `${bakis(oM)} · ${x.defter} / cari ${x.ch && x.ch.defter} ${x.ch && n(x.ch.tutar)}`);
  // Defterler arası sızma yok: Resmi carinin Genel bakışı, Muhasebe dışı Genel kayıt olmadığından 0 kalır.
  const gR = await deger("select coalesce(sum(case when yon = 'Borç' then tutar else -tutar end), 0)::text from car_hareket where cari_id = 'c-res' and coalesce(defter, 'Genel') = 'Genel' and not iptal");
  ok("K3-3 Resmi düzeltmesi Genel deftere sızmadı (c-res Genel toplamı 0); c-res Resmi = 1.200 − 240 = 960, c-muh Muhasebe = 1.200 − 360 = 840",
    n(gR) === "0" && n(await deger("select sum(case when yon = 'Borç' then tutar else -tutar end) from car_hareket where cari_id = 'c-res' and defter = 'Resmi' and not iptal")) === "960"
      && n(await deger("select sum(case when yon = 'Borç' then tutar else -tutar end) from car_hareket where cari_id = 'c-muh' and defter = 'Muhasebe' and not iptal")) === "840", `Genel ${gR}`);
  // Okunamayan Resmi tutarlı eski Muhasebe kaydı (eski istemcinin yazdığı biçim) — fikstür: tetikleyicisiz ekleme (SQL Editor eşdeğeri, yalnız yerel).
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek, olusturan)
    values ('ch-eski-1', 'c-muh', '2026-12-01', '2026-12-01T00:00:00.000Z', 'Borç', 50, 'TRY', 'Muhasebe', 'eski kayıt (sınama)', '{"resmiPB":"TRY","resmiTutar":"elli"}'::jsonb, 'sinama')`);
  await c.query("commit");
  const oM2 = await onizle(KUL.fs, { ...yM, satirlar: [{ satir_no: 1, miktar: 1 }] });
  ok("K3-4 okunamayan Resmi tutarlı Muhasebe kaydı varken önizleme Resmi bakışı «hesaplanamıyor» der (uydurma sayı yok), Genel bakış hesaplanır (840 + 50 = 890 → 770)",
    oM2.ok && bakis(oM2) === "Genel:hesaplandi:890→770,Resmi:hesaplanamiyor", bakis(oM2));

  const den = (await c.query("select kod, sayi from stk2_m9_denetim_v order by kod")).rows;
  ok("K-son M9 denetimleri D1–D8 = 0", den.length === 8 && den.every((y) => Number(y.sayi) === 0), den.map((y) => `${y.kod}=${y.sayi}`).join(" "));
  yaz("# Ödeme: fikstürde ödeme / tahsilat satırı YOK; M9 ödeme kaydı okumaz / yazmaz (e1.js). Mali gizlilik izinleri değiştirilmedi.");
  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); yaz(`HATA ${e.message}`); fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n"); process.exit(2); });
