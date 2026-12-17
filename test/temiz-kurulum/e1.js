// E-1 KESİN FATURANIN MALİ DÜZELTMESİ VE FİZİKSEL İADESİ sınaması (M9; kapsam 244) — temiz kurulum zinciri (kur.sh, M9 dahil) üzerinde, oturumlu
// (PostgREST benzetimi; f8.js düzeneği). Yalnız yerel: kendi tabanını (TK_E1_DB, varsayılan tk_e1s) siler ve kurar. TK_E1_SABLON=<db> verilirse kur.sh
// yerine o şablondan kopyalar (geliştirme koşusu; kabul koşusu taze kurulumdur). Çıktı: cikti/e1.txt (kullanıcılar @atolye.local).
//
// Uygulama içi mali belgedir; resmî e-fatura / e-arşiv iade ya da iptal entegrasyonu DEĞİLDİR ve burada sınanmaz.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/e1.txt");
const DB = process.env.TK_E1_DB || "tk_e1s";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
// Çıktıda yerel yol olmasın (E1-14 psql iletisi dosya yolunu taşır): kök dizin "<kök>" yazılır.
const maskele = (s) => s.split(KOK).join("<kök>");
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 200);

const KUL = {
  yon: "tk-yonetici@atolye.local", depo: "tk-depo@atolye.local", sevk: "tk-sevk@atolye.local", sevksil: "tk-sevk-sil@atolye.local",
  fs: "tk-fatura-satis@atolye.local", fsf: "tk-fatura-fiyatsiz@atolye.local", fsi: "tk-fatura-satis-iade@atolye.local",
  fa: "tk-fatura-alis@atolye.local", fo: "tk-fatura-onay@atolye.local", foi: "tk-fatura-onay-iade@atolye.local", foib2: "tk-fatura-onay-iade-carisiz@atolye.local",
  okur: "tk-cari-okur@atolye.local", dar: "tk-dar@atolye.local",
};
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const iddia = (e) => JSON.stringify({ role: "authenticated", email: e, sub: sub(e) });

async function oturumla(cl, eposta, sql, p) {
  await cl.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [iddia(eposta), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await cl.query("set local role authenticated");
  return cl.query(sql, p);
}
let c;
async function oturum(eposta, sql, p = [], cl = c) {
  await cl.query("begin");
  try {
    const r = await oturumla(cl, eposta, sql, p);
    await cl.query("commit");
    return { ok: true, rows: r.rows, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) {
    await cl.query("rollback");
    return { ok: false, kod: e.code, ileti: e.message };
  }
}
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const ret = (r, kod) => !r.ok && r.kod === kod;
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
let no = 0;
const ist = (on) => `e1-${on}-${process.pid}-${++no}`;
const n = (x) => (x === null || x === undefined ? null : String(Number(x)));
const bugun = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);   // İstanbul (UTC+3, yaz saati yok)
const gun = (d, k) => new Date(Date.parse(d + "T00:00:00Z") + k * 86400e3).toISOString().slice(0, 10);

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# E-1 fatura düzeltme / iade sınaması — uygulama sürümü ${SURUM}; paket stok-v2/model2/M9-fatura-duzeltme.sql; zincir stok-v2/temiz-kurulum/kur.sh`);
  yaz(`# Not: uygulama içi mali belge — resmî e-fatura / e-arşiv iade-iptal entegrasyonu değildir. Ekran zinciri ayrıca test/temiz-kurulum/e1-ekran.js'te.`);
  psql("postgres", `drop database if exists ${DB}`); // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_E1_SABLON) {
    psql("postgres", `create database ${DB} template ${process.env.TK_E1_SABLON}`);
    yaz(`# taban: şablon kopyası (geliştirme koşusu)`);
  } else {
    execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
    yaz(`# taban: taze kurulum (kur.sh)`);
  }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  let r, x;

  // ── HAZIRLIK ──
  const cari = { goruntuleme: true, kaydetme: true };
  const kullanicilar = [
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, mal_kabul: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-sevksil", kullaniciAdi: "SevkSil", eposta: KUL.sevksil, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true, silme: true, mal_kabul: true } } },
    { id: "u-fs", kullaniciAdi: "FaturaSatis", eposta: KUL.fs, rol: "Personel", yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari } },
    { id: "u-fsf", kullaniciAdi: "FaturaFiyatsiz", eposta: KUL.fsf, rol: "Personel", yetkiler: { fatura: { satis: true }, fiyat: { cariGor: true }, cari } },
    { id: "u-fsi", kullaniciAdi: "FaturaSatisIade", eposta: KUL.fsi, rol: "Personel",
      yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari, stok: { goruntuleme: true, sevk: true } } },
    { id: "u-fa", kullaniciAdi: "FaturaAlis", eposta: KUL.fa, rol: "Personel", yetkiler: { fatura: { alis: true }, fiyat: { alisGor: true, cariGor: true }, cari: { goruntuleme: true } } },
    { id: "u-fo", kullaniciAdi: "FaturaOnay", eposta: KUL.fo, rol: "Personel", yetkiler: { fatura: { alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari } },
    { id: "u-foi", kullaniciAdi: "FaturaOnayIade", eposta: KUL.foi, rol: "Personel",
      yetkiler: { fatura: { alis: true, alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari, stok: { goruntuleme: true, mal_kabul: true } } },
    { id: "u-foib2", kullaniciAdi: "FaturaOnayIadeCarisiz", eposta: KUL.foib2, rol: "Personel",
      yetkiler: { fatura: { alis: true, alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari: { goruntuleme: true }, stok: { goruntuleme: true, mal_kabul: true } } },
    { id: "u-okur", kullaniciAdi: "CariOkur", eposta: KUL.okur, rol: "Personel", yetkiler: { cari: { goruntuleme: true } } },
    { id: "u-dar", kullaniciAdi: "Dar", eposta: KUL.dar, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
  ];
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(kullanicilar)]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-41", ad: "41", tip: "Beden" }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
    { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-41", olcu: "41" }] })]);
  const V = Object.fromEntries((await c.query("select olcu_id k, id from stk_varyant where aktif and urun_id = 'u-mamul'")).rows.map((y) => [y.k, y.id]));
  const V40 = V["b-40"], V41 = V["b-41"];
  const D = {}, B = {};
  D.B = (await adim("depo", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  D.I = (await adim("iade depo", KUL.yon, "select stk2_depo_ekle('İade Depo') id")).d;
  B.cf = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  B.kl = (await adim("birim koli", KUL.yon, "select stk2_birim_ekle('Koli', 'kl') id")).d;
  const NG = (await adim("neden geri", KUL.yon, "select stk2_neden_ekle('Hatalı kayıt', '{GERI}') id")).d;
  await adim("stok ayarı", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [B.cf, D.B]);
  await adim("koli=12", KUL.yon, "select stk2_urun_birim_tanimla('u-mamul', $1, 12, '{satis,cikis,giris,alis}')", [B.kl]);
  await adim("giriş", KUL.depo, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [
    { varyant_id: V40, depo_id: D.B, girilen_miktar: 200 }, { varyant_id: V41, depo_id: D.B, girilen_miktar: 100 }] })]);
  await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb),
    ('c-mus2', 'Sınama Müşteri İki', 'Müşteri', '{}'::jsonb), ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', '{}'::jsonb)`);
  await adim("siparişler", KUL.yon, `insert into siparisler (id, siparis_no, tip, cari_id, durum) values
    ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı'), ('ss-4', 'SS-4', 'Satış', 'c-mus2', 'Onaylandı'), ('ss-7', 'SS-7', 'Satış', 'c-mus2', 'Onaylandı'),
    ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı')`);
  const kal = (id, sp, miktar, birim, fiyat, varyant, birimId, ek = {}, pb = "TRY") => ({ id, siparis_id: sp, urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı",
    renk: "Siyah", beden: varyant === V41 ? "41" : "40", miktar, birim, fiyat, para_birimi: pb, ek: { ...ek, stk2: { varyant_id: varyant, birim_id: birimId } } });
  await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-1", "ss-1", 40, "Çift", 250, V40, B.cf, { kdvOrani: 10 }),        // KDV kalemden %10
    kal("sk-2", "ss-1", 3, "Koli", 3000, V41, B.kl),                            // KDV üründen %20; koli = 12 çift
    kal("sk-6", "ss-4", 10, "Çift", 10, V40, B.cf, { kdvOrani: 20 }, "$"),    // döviz (USD)
    kal("sk-7", "ss-7", 10, "Çift", 33.33, V40, B.cf, { kdvOrani: 20 }),      // yuvarlama
    kal("ak-1", "as-1", 30, "Çift", 100, V40, B.cf)] } })]);                   // alış; KDV üründen %20
  const sevk = (sp, sat) => oturum(KUL.sevk, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("s"), siparis_id: sp,
    satirlar: sat.map(([k, m]) => ({ kalem_id: k, depo_id: D.B, girilen_miktar: m })) })]);
  const S1 = await sevk("ss-1", [["sk-1", 20], ["sk-2", 2]]);
  const S6 = await sevk("ss-4", [["sk-6", 4]]);
  const S7 = await sevk("ss-7", [["sk-7", 3]]);
  const S9 = await sevk("ss-1", [["sk-1", 5]]);
  const H = (s, k) => (((s.d || {}).satirlar || []).find((y) => y.kalem_id === k) || {}).hareket_id;
  const h11 = H(S1, "sk-1"), h12 = H(S1, "sk-2"), h6 = H(S6, "sk-6"), h7 = H(S7, "sk-7"), h9 = H(S9, "sk-1");
  await adim("eşle", KUL.yon, "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist("esle"), kalem_id: "ak-1", varyant_id: V40, birim_id: B.cf, kalem_miktar: 30 })]);
  await adim("kabul", KUL.depo, "select stk2_kabul_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("kbl"), tur: "siparisli", siparis_id: "as-1", cari_id: "c-ted", depo_id: D.B,
    satirlar: [{ alis_kalem_id: "ak-1", varyant_id: V40, kaynak: "sayim", kabul: { girilen_miktar: 20, birim_id: B.cf } }] })]);
  const hA = await deger("select alg_hareket_id from stk2_kabul_satir where alis_kalem_id = 'ak-1' order by id desc limit 1");

  // Kaynak faturalar (M8 yolu, değişmeden). F1: geçmiş tarih (10 Aralık) — düzeltmenin belge tarihi ayrı sınanır.
  const L = (hid, m) => ({ stok_hareket_id: hid, miktar: m });
  const fatura = async (e, tur, sat, bas0) => {
    const { tedarikci_belge_no, ...bas } = bas0;   // tedarikçi belge no yalnız alış yazımında (önizleme almaz)
    const on = await oturum(e, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur, satirlar: sat, defter: "Genel", ...bas })]);
    if (!on.ok) return { hata: sonuc(on) };
    const fn = tur === "satis" ? "stk2_satis_faturasi_yaz" : "stk2_alis_faturasi_yaz";
    const y = await oturum(e, `select ${fn}($1::jsonb) r`, [JSON.stringify({ istek: ist("f"), satirlar: sat, onizleme_iz: on.d.iz, defter: "Genel", ...bas, ...(tedarikci_belge_no ? { tedarikci_belge_no } : {}) })]);
    return y.ok ? y.d : { hata: sonuc(y) };
  };
  const F1 = await fatura(KUL.fs, "satis", [L(h11, 20), L(h12, 24)], { tarih: "2026-12-10" });
  const F6 = await fatura(KUL.fs, "satis", [L(h6, 4)], { tarih: "2026-12-12", kur: 32.5, kur_tarihi: "2026-12-12" });
  const F7 = await fatura(KUL.fs, "satis", [L(h7, 3)], {});
  const F9 = await fatura(KUL.fs, "satis", [L(h9, 5)], {});
  const FAb = await fatura(KUL.fa, "alis", [L(hA, 12)], { tarih: "2026-12-11", tedarikci_belge_no: "T-1" });
  const onayA = FAb.fatura_id ? await oturum(KUL.fo, "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("on"), fatura_id: FAb.fatura_id })]) : { ok: false };
  const FA = FAb;
  if (!FAb.fatura_id) yaz(`# alış faturası: ${FAb.hata}`);
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  const fx = await satir(`select (select string_agg(no || ':' || durum || ':' || trim_scale(toplam)::text || ':' || para_birimi, ' ' order by no) from stk2_fatura) f`);
  ok("H-0 hazırlık: kullanıcılar, ürün + 2 varyant, 2 depo, koli 12, giriş, 3 cari, 4 sipariş, 5 kalem, 4 irsaliye, 1 mal kabul; kaynak faturalar KESİN",
    !hzKotu.length && [h11, h12, h6, h7, h9, hA].every(Boolean) && [F1, F6, F7, F9, FA].every((y) => y.fatura_id) && onayA.ok,
    hzKotu.length ? hzKotu.join(" · ") : fx.f);
  const sno = async (f, hid) => deger("select satir_no from stk2_fatura_satir where fatura_id = $1 and stok_hareket_id = $2", [f, hid]);
  const s11 = await sno(F1.fatura_id, h11), s12 = await sno(F1.fatura_id, h12);

  // Kaynağın SONRADAN değişmesi (oturumsuz, SQL Editor eşdeğeri): kalem fiyatı / KDV'si, ürün KDV'si. Düzeltme bunlardan etkilenmemeli.
  await c.query("update siparis_kalemleri set fiyat = 999, ek = jsonb_set(ek, '{kdvOrani}', '1') where id = 'sk-1'");
  await c.query("update siparis_kalemleri set fiyat = 1 where id in ('sk-2', 'sk-6', 'sk-7', 'ak-1')");
  await c.query("update urunler set kdv_orani = 1 where id = 'u-mamul'");

  // Ölçüm yardımcıları
  const kaynakIz = async (fid) => deger(`select md5(row(f.*)::text || coalesce((select string_agg(row(s.*)::text, '|' order by s.satir_no) from stk2_fatura_satir s where s.fatura_id = f.id), '')
      || (select row(h.*)::text from car_hareket h where h.id = f.car_hareket_id) || (select row(x.*)::text from stk_fis x where x.id = f.stk_fis_id)
      || coalesce((select string_agg(row(b.*)::text, '|' order by b.id) from stk2_s3_bag b where b.mali_belge_id = f.id), '')) from stk2_fatura f where f.id = $1`, [fid]);
  const kaynakIz0 = {};
  for (const f of [F1, F6, F7, F9, FA]) kaynakIz0[f.fatura_id] = await kaynakIz(f.fatura_id);
  const eskiCari = async () => deger("select md5(string_agg(row(h.*)::text, '|' order by h.id)) from car_hareket h where not (h.ek ? 'faturaDuzeltmeId')");
  const cari0 = await eskiCari();
  const hareketSay = () => deger("select count(*)::int from stk2_hareket");
  const bakiyeOku = (vr, dp) => deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk_bakiye where varyant_id = $1 and depo_id = $2", [vr, dp]);
  const onizle = (e, yuk) => oturum(e, "select stk2_fatura_duzeltme_onizle($1::jsonb) r", [JSON.stringify(yuk)]);
  const hazirla = (e, yuk) => oturum(e, "select stk2_fatura_duzeltme_hazirla($1::jsonb) r", [JSON.stringify(yuk)]);
  const onayla = (e, id, istek = ist("do"), cl = c) => oturum(e, "select stk2_fatura_duzeltme_onayla($1::jsonb) r", [JSON.stringify({ istek, duzeltme_id: id })], cl);
  const iptal = (e, id, neden, istek = ist("di")) => oturum(e, "select stk2_fatura_duzeltme_iptal($1::jsonb) r", [JSON.stringify({ istek, duzeltme_id: id, neden })]);
  const iade = (e, yuk) => oturum(e, "select stk2_fatura_iade_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("ia"), ...yuk })]);
  // Önizle + hazırla (aynı yük; iz önizlemeden).
  const hazir = async (e, yuk) => {
    const on = await onizle(e, yuk);
    if (!on.ok) return { on, hz: on };
    return { on, hz: await hazirla(e, { istek: ist("dh"), ...yuk, onizleme_iz: on.d.iz }) };
  };
  const dzl = (id) => satir(`select d.*, trim_scale(d.toplam)::text tt, trim_scale(d.toplam_try)::text ttry, (select row_to_json(h) from car_hareket h where h.id = d.car_hareket_id) ch,
      (select row_to_json(x) from stk_fis x where x.id = d.stk_fis_id) sf from stk2_fatura_duzeltme d where d.id = $1`, [id]);
  const net = (fid, sn) => satir("select trim_scale(net_miktar)::text m, trim_scale(net_matrah)::text mt, trim_scale(net_kdv)::text k, trim_scale(gecerli_fiyat)::text g from stk2_fatura_net_v where fatura_id = $1 and satir_no = $2", [fid, sn]);
  const netSu = async (fid, sn) => { const y = await net(fid, sn); return `${y.m}/${y.mt}/${y.k}@${y.g}`; };

  // ── E1-1 yetki, yük ve kaynak denetimleri ──
  const y1 = { fatura_id: F1.fatura_id, kip: "kismi", belge_tarihi: "2026-12-12", gerekce: "Hasarlı ürün ve fiyat anlaşması",
    satirlar: [{ satir_no: s12, miktar: 6 }, { satir_no: s11, yeni_birim_fiyat: 200 }] };
  r = await onizle(KUL.sevk, y1);
  const r2 = await onizle(KUL.fsf, y1);
  const r3 = await onizle(KUL.fa, y1);
  ok("E1-1a fatura izni olmayan (sevk) / satış fiyatını görmeyen / yalnız alış faturası izni olan, satış düzeltmesini önizleyemez",
    ret(r, "42501") && ret(r2, "42501") && ret(r3, "42501"), [r, r2, r3].map(sonuc).join(" · "));
  r = await onizle(KUL.fs, { ...y1, satirlar: [{ satir_no: s12, miktar: 6, matrah: 1 }] });
  const r4 = await onizle(KUL.fs, { ...y1, tutar: 5 });
  const r5 = await onizle(KUL.fs, { ...y1, satirlar: [{ satir_no: s12, miktar: 6, yeni_birim_fiyat: 1 }] });
  ok("E1-1b tutar / fiyat kaynağı istemciden gelmez: satırda matrah, başlıkta tutar adıyla reddedilir; miktar + fiyat birlikte reddedilir",
    ret(r, "M2831") && /matrah/.test(r.ileti) && ret(r4, "M2831") && /tutar/.test(r4.ileti) && ret(r5, "M2830"), [r, r4, r5].map(sonuc).join(" · "));
  r = await onizle(KUL.fs, { ...y1, belge_tarihi: "2026-12-09" });
  const r6 = await onizle(KUL.fs, { ...y1, belge_tarihi: gun(bugun(), 1) });
  ok("E1-1c düzeltme belge tarihi kaynak faturadan (10 Aralık) önce ya da gelecekte olamaz", ret(r, "M2836") && ret(r6, "M2836"), `${sonuc(r)} · ${sonuc(r6)}`);
  const bekleyenAF = await fatura(KUL.fa, "alis", [L(hA, 3)], { tedarikci_belge_no: "T-2" });
  r = await onizle(KUL.fa, { fatura_id: bekleyenAF.fatura_id, kip: "tam", gerekce: "x" });
  ok("E1-1d bekleyen (kesinleşmemiş) faturaya düzeltme olmaz (bekleyen alış faturası iptal yoluyla düzeltilir)", Boolean(bekleyenAF.fatura_id) && ret(r, "M2833") && /kesin değil/.test(r.ileti),
    `${bekleyenAF.no || bekleyenAF.hata} · ${sonuc(r)}`);
  r = await onizle(KUL.fs, { ...y1, satirlar: [{ satir_no: s11, miktar: 21 }] });
  ok("E1-1e kaynak satırın miktarını aşan düzeltme reddedilir", ret(r, "M2834"), sonuc(r));

  // ── E1-2 kısmi düzeltme (miktar + fiyat), sabit kaynak değerleri, bakiye etkisi, hazırla / onay ayrımı ──
  const o1 = await onizle(KUL.fs, y1);
  const O1 = o1.ok ? o1.d : {};
  const ls1 = (O1.satirlar || []).map((y) => `${y.tur}:${n(y.matrah)}+${n(y.kdv_tutari)}`).join(" ");
  const bk1 = ((O1.bakiye || [])[0]) || {};
  ok("E1-2a önizleme kaynağın SABİT değerlerinden (sonradan değişen kalem fiyatı 999 / KDV %1 / ürün KDV %1 okunmaz): 6 çift = ½ koli × 3000 → 1500 + %20 300; "
    + "fiyat 250 → 200 × 20 → 1000 + %10 100; toplam 2900; cari Alacak; bakiye (F1 12700 + F9 1375 =) 14075 → 11175 TRY (Genel)",
    o1.ok && ls1 === "miktar:1500+300 fiyat:1000+100" && n(O1.toplam) === "2900" && O1.yon === "Alacak" && n(bk1.once) === "14075" && n(bk1.sonra) === "11175"
      && bk1.para_birimi === "TRY" && O1.kaynak.para_birimi === "TRY", o1.ok ? `${ls1} · toplam ${n(O1.toplam)} · bakiye ${JSON.stringify(bk1)}` : sonuc(o1));
  r = await hazirla(KUL.fs, { istek: ist("dh"), ...y1 });
  const r7 = await hazirla(KUL.fs, { istek: ist("dh"), ...y1, onizleme_iz: "x" });
  const r8 = await hazirla(KUL.fs, { istek: ist("dh"), ...y1, gerekce: " ", onizleme_iz: O1.iz });
  ok("E1-2b önizleme izi yok / bayat → M2832; gerekçe boş → M2837", ret(r, "M2832") && ret(r7, "M2832") && ret(r8, "M2837"), [r, r7, r8].map(sonuc).join(" · "));
  const hs0 = await hareketSay();
  const ch0 = await deger("select count(*)::int from car_hareket");
  const istD1 = ist("dh");
  const yD1 = { istek: istD1, ...y1, onizleme_iz: O1.iz };
  const d1 = await hazirla(KUL.fs, yD1);
  const D1 = d1.ok ? d1.d : {};
  const d1b = await hazirla(KUL.fs, yD1);
  const d1c = await hazirla(KUL.fs, { ...yD1, gerekce: "başka" });
  x = await dzl(D1.duzeltme_id);
  ok("E1-2c hazırla: BEKLEYEN düzeltme (SD-2026-…), cari / stok yazılmaz; yanıtta tutar yok; aynı istek aynı yanıt (tek kayıt), farklı içerik M2013",
    d1.ok && x.durum === "bekleyen" && /^SD-2026-\d{6}$/.test(D1.no) && !("toplam" in D1) && (await hareketSay()) === hs0
      && (await deger("select count(*)::int from car_hareket")) === ch0 && d1b.ok && JSON.stringify(d1b.d) === JSON.stringify(D1) && ret(d1c, "M2013")
      && (await deger("select count(*)::int from stk2_fatura_duzeltme")) === 1, `${D1.no} ${x.durum} · tekrar ${sonuc(d1b)} · farklı ${sonuc(d1c)}`);
  r = await onayla(KUL.fsf, D1.duzeltme_id);
  ok("E1-2d satış fiyatını görmeyen kullanıcı onaylayamaz", ret(r, "42501"), sonuc(r));
  const istO1 = ist("do");
  const on1 = await onayla(KUL.fs, D1.duzeltme_id, istO1);
  const on1b = await onayla(KUL.fs, D1.duzeltme_id, istO1);
  const on1c = await onayla(KUL.fs, D1.duzeltme_id);
  x = await dzl(D1.duzeltme_id);
  ok("E1-2e onay: KESİN; tek para fişi (para/SF/Satış, kaynak fatura_duzeltme) + TEK cari satırı 2900 Alacak TRY Genel, tarih = belge tarihi 12 Aralık (onay günü değil); "
    + "hazırlayan = onaylayan izi; aynı istek aynı yanıt, yeni istek M2839",
    on1.ok && x.durum === "kesin" && x.ch && x.ch.yon === "Alacak" && n(x.ch.tutar) === "2900" && x.ch.para_birimi === "TRY" && x.ch.defter === "Genel"
      && x.ch.tarih === "2026-12-12" && x.sf.aile === "para" && x.sf.onek === "SF" && x.sf.tur === "Satış" && x.sf.kaynak === "fatura_duzeltme"
      && x.olusturan_eposta === KUL.fs && x.onaylayan_eposta === KUL.fs && on1b.ok && JSON.stringify(on1b.d) === JSON.stringify(on1.d) && ret(on1c, "M2839")
      && (await deger("select count(*)::int from car_hareket where fis_id = $1", [x.stk_fis_id])) === 1,
    on1.ok ? `${x.ch.yon} ${n(x.ch.tutar)} ${x.ch.para_birimi} ${x.ch.tarih} · ${x.sf.onek}/${x.sf.kaynak}` : sonuc(on1));
  ok("E1-2f yalnız mali düzeltme STOK yazmaz; kaynak fatura (başlık, satırlar, para fişi, cari satırı, bağ defteri) değişmedi; eski cari satırları değişmedi",
    (await hareketSay()) === hs0 && (await kaynakIz(F1.fatura_id)) === kaynakIz0[F1.fatura_id] && (await eskiCari()) === cari0, `hareket ${await hareketSay()}`);
  ok("E1-2g net (yalnız kesin): satır 1 20 çift / 4000 / 400 @200, satır 2 18 çift / 4500 / 900 @3000",
    (await netSu(F1.fatura_id, s11)) === "20/4000/400@200" && (await netSu(F1.fatura_id, s12)) === "18/4500/900@3000",
    `${await netSu(F1.fatura_id, s11)} · ${await netSu(F1.fatura_id, s12)}`);

  // ── E1-3 aynı miktar / bedel iki kez ters yazılamaz (bayat bekleyen, kalan aşımı, iptal) ──
  const a = await hazir(KUL.fs, { fatura_id: F1.fatura_id, kip: "kismi", gerekce: "İade A", satirlar: [{ satir_no: s11, miktar: 14 }] });
  const b = await hazir(KUL.fs, { fatura_id: F1.fatura_id, kip: "kismi", gerekce: "İade B", satirlar: [{ satir_no: s11, miktar: 10 }] });
  const onA = a.hz.ok ? await onayla(KUL.fs, a.hz.d.duzeltme_id) : a.hz;
  const onB = b.hz.ok ? await onayla(KUL.fs, b.hz.d.duzeltme_id) : b.hz;
  x = await dzl(a.hz.d && a.hz.d.duzeltme_id);
  ok("E1-3a aynı satıra hazırlanan iki bekleyenden ilki kesinleşir (14 çift: kalan 6×200 = 1200 → 2800 + 280 = 3080), ikincisi BAYAT (M2832) — çift ters yazma yok",
    onA.ok && x.tt === "3080" && ret(onB, "M2832"), `${sonuc(onA)} ${x.tt} · ${sonuc(onB)}`);
  r = await onizle(KUL.fs, { fatura_id: F1.fatura_id, kip: "kismi", gerekce: "x", satirlar: [{ satir_no: s11, miktar: 7 }] });
  ok("E1-3b önceki kesin düzeltmeler düşülür: net 6 çifte 7 çift düzeltme reddedilir", ret(r, "M2834") && /6/.test(r.ileti), sonuc(r));
  r = await iptal(KUL.fs, b.hz.d.duzeltme_id, "");
  const ipt = await iptal(KUL.fs, b.hz.d.duzeltme_id, "Bayat — yeniden hazırlanacak");
  const ipt2 = await iptal(KUL.fs, D1.duzeltme_id, "kesin iptal denemesi");
  x = await dzl(b.hz.d.duzeltme_id);
  ok("E1-3c bekleyen düzeltme gerekçeyle iptal edilir (neden boş M2837); kesin düzeltme iptal edilemez (M2839); iptal cari / stok yazmaz",
    ret(r, "M2837") && ipt.ok && x.durum === "iptal" && x.iptal_nedeni && !x.stk_fis_id && ret(ipt2, "M2839"), [r, ipt, ipt2].map(sonuc).join(" · "));
  r = await hazir(KUL.fs, { fatura_id: F1.fatura_id, kip: "kismi", gerekce: "x", satirlar: [{ satir_no: s11, yeni_birim_fiyat: 200 }] });
  ok("E1-3d fiyat düzeltmesi yalnız indirim: geçerli fiyat (önceki kesin düzeltmeyle 200) ve üstü reddedilir (artış ek fatura işidir)", ret(r.hz, "M2835"), sonuc(r.hz));

  // ── E1-4 eşzamanlılık: iki bağlantı, aynı satıra iki bekleyen, onaylar aynı anda ──
  const e1 = await hazir(KUL.fs, { fatura_id: F1.fatura_id, kip: "kismi", gerekce: "Eş 1", satirlar: [{ satir_no: s12, miktar: 2 }] });
  const e2 = await hazir(KUL.fs, { fatura_id: F1.fatura_id, kip: "kismi", gerekce: "Eş 2", satirlar: [{ satir_no: s12, miktar: 3 }] });
  const c2 = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c2.connect();
  await c.query("begin");
  await oturumla(c, KUL.fs, "select stk2_fatura_duzeltme_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("do"), duzeltme_id: e1.hz.d.duzeltme_id })]);
  let bitti = false;
  const ikinci = onayla(KUL.fs, e2.hz.d.duzeltme_id, ist("do"), c2).then((y) => { bitti = true; return y; });
  await new Promise((z) => setTimeout(z, 700));
  const bekledi = !bitti;
  await c.query("commit");
  const sonra = await ikinci;
  await c2.end();
  ok("E1-4 eşzamanlı iki onay: ikincisi kaynak fatura kilidinde BEKLER, birincisi işleyince yeniden hesapta bayat bulunur (M2832); yalnız biri kesin",
    bekledi && ret(sonra, "M2832") && (await deger("select count(*)::int from stk2_fatura_duzeltme where id in ($1, $2) and durum = 'kesin'", [e1.hz.d.duzeltme_id, e2.hz.d.duzeltme_id])) === 1,
    `bekledi ${bekledi} · ikinci ${sonuc(sonra)}`);
  await iptal(KUL.fs, e2.hz.d.duzeltme_id, "Eşzamanlılık sınaması bayatı");

  // ── E1-5 tam düzeltme kalan neti kuruşu kuruşuna ters yazar; sonra hiçbir şey kalmaz ──
  const t = await hazir(KUL.fs, { fatura_id: F1.fatura_id, kip: "tam", gerekce: "Fatura tümüyle hatalı" });
  const tOn = t.hz.ok ? await onayla(KUL.fs, t.hz.d.duzeltme_id) : t.hz;
  const top = await satir(`select trim_scale(sum(toplam))::text t, trim_scale(sum(toplam_try))::text ttry, trim_scale(sum(matrah))::text m, trim_scale(sum(kdv_tutari))::text k
      from stk2_fatura_duzeltme where kaynak_fatura_id = $1 and durum = 'kesin'`, [F1.fatura_id]);
  const f1 = await satir("select trim_scale(toplam)::text t, trim_scale(toplam_try)::text ttry, trim_scale(matrah)::text m, trim_scale(kdv_tutari)::text k from stk2_fatura where id = $1", [F1.fatura_id]);
  ok("E1-5a tam düzeltme: kesin düzeltmelerin toplamı = kaynak fatura (matrah, KDV, toplam, TRY karşılığı); net 0/0/0",
    tOn.ok && top.t === f1.t && top.m === f1.m && top.k === f1.k && top.ttry === f1.ttry && (await netSu(F1.fatura_id, s11)) === "0/0/0@200" && (await netSu(F1.fatura_id, s12)) === "0/0/0@3000",
    `düzeltmeler ${top.m}+${top.k}=${top.t} (TRY ${top.ttry}) · fatura ${f1.m}+${f1.k}=${f1.t}`);
  r = await onizle(KUL.fs, { fatura_id: F1.fatura_id, kip: "tam", gerekce: "x" });
  const r9 = await onizle(KUL.fs, { fatura_id: F1.fatura_id, kip: "kismi", gerekce: "x", satirlar: [{ satir_no: s12, yeni_birim_fiyat: 1 }] });
  ok("E1-5b sıfırlanmış faturada tam düzeltme (M2833) ve fiyat düzeltmesi (M2835) reddedilir", ret(r, "M2833") && ret(r9, "M2835"), `${sonuc(r)} · ${sonuc(r9)}`);
  const bk = await satir(`select trim_scale(sum(case when yon = 'Borç' then tutar else -tutar end))::text b from car_hareket where cari_id = 'c-mus' and not coalesce(iptal, false)`);
  ok("E1-5c cari bakiyesi (c-mus, TRY): F1 12700 Borç − düzeltmeleri 12700 Alacak + F9 1375 = 1375; ödeme / eşleştirme kaydı yazılmadı", bk.b === "1375"
    && (await deger("select count(*)::int from car_hareket where cari_id = 'c-mus' and ek ? 'faturaDuzeltmeId'")) === 4, `bakiye ${bk.b}`);

  // ── E1-6 yeniden faturalama kendiliğinden açılmaz ──
  const fl = await satir("select trim_scale(faturalanabilir)::text f, trim_scale(faturalanan_kesin)::text k from stk2_sevk_faturalanacak_v where stok_hareket_id = $1", [h11]);
  r = await oturum(KUL.fs, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "satis", satirlar: [L(h11, 1)], defter: "Genel" })]);
  ok("E1-6 tam mali düzeltmeden sonra irsaliye satırı faturalanabilir OLMAZ (faturalanan kesin 20, faturalanabilir 0; yeni fatura önizlemesi reddedilir)",
    fl.k === "20" && (fl.f === "0" || fl.f === undefined) && !r.ok, `faturalanan ${fl.k} · faturalanabilir ${fl.f} · önizleme ${sonuc(r)}`);

  // ── E1-7 dövizli fatura: para birimi / kur / defter kaynaktan, TRY karşılığı kalan yöntemiyle ──
  const u = await hazir(KUL.fs, { fatura_id: F6.fatura_id, kip: "kismi", gerekce: "1 çift iade", satirlar: [{ satir_no: 1, miktar: 1 }] });
  const uOn = u.hz.ok ? await onayla(KUL.fs, u.hz.d.duzeltme_id) : u.hz;
  const u2 = await hazir(KUL.fs, { fatura_id: F6.fatura_id, kip: "tam", gerekce: "Kalan iade" });
  const u2On = u2.hz.ok ? await onayla(KUL.fs, u2.hz.d.duzeltme_id) : u2.hz;
  const xu = await dzl(u.hz.d && u.hz.d.duzeltme_id);
  const f6 = await satir("select trim_scale(toplam)::text t, trim_scale(toplam_try)::text ttry, trim_scale(kur)::text kur from stk2_fatura where id = $1", [F6.fatura_id]);
  const u6 = await satir("select trim_scale(sum(toplam))::text t, trim_scale(sum(toplam_try))::text ttry from stk2_fatura_duzeltme where kaynak_fatura_id = $1 and durum = 'kesin'", [F6.fatura_id]);
  const bkU = (u.on.d && u.on.d.bakiye || [])[0] || {};
  ok("E1-7 USD fatura (kur 32,5): düzeltme USD, kaynak kuru; 1 çift 10 + 2 = 12 USD Alacak (TRY 390); kalan tam düzeltmeyle toplam 48 USD / TRY 1560 = kaynak; bakiye önizlemesi USD (çevrimsiz)",
    uOn.ok && u2On.ok && xu.ch && xu.ch.para_birimi === "USD" && n(xu.ch.tutar) === "12" && n(xu.kur) === "32.5" && xu.ttry === "390" && u6.t === f6.t && u6.ttry === f6.ttry
      && bkU.para_birimi === "USD" && n(bkU.once) === "48" && n(bkU.sonra) === "36",
    `${xu.ch && xu.ch.para_birimi} ${xu.ch && n(xu.ch.tutar)} TRY ${xu.ttry} · toplam ${u6.t}/${f6.t} TRY ${u6.ttry}/${f6.ttry} · bakiye ${JSON.stringify(bkU)}`);

  // ── E1-8 yuvarlama: iki kısmi düzeltme kaynağı kuruşu kuruşuna kapatır ──
  const w1 = await hazir(KUL.fs, { fatura_id: F7.fatura_id, kip: "kismi", gerekce: "1 çift", satirlar: [{ satir_no: 1, miktar: 1 }] });
  const w1On = w1.hz.ok ? await onayla(KUL.fs, w1.hz.d.duzeltme_id) : w1.hz;
  const w2 = await hazir(KUL.fs, { fatura_id: F7.fatura_id, kip: "kismi", gerekce: "2 çift", satirlar: [{ satir_no: 1, miktar: 2 }] });
  const w2On = w2.hz.ok ? await onayla(KUL.fs, w2.hz.d.duzeltme_id) : w2.hz;
  const f7 = await satir("select trim_scale(matrah)::text m, trim_scale(kdv_tutari)::text k from stk2_fatura where id = $1", [F7.fatura_id]);
  const w = await satir(`select string_agg(trim_scale(matrah)::text || '+' || trim_scale(kdv_tutari)::text, ' ' order by no) s, trim_scale(sum(matrah))::text m, trim_scale(sum(kdv_tutari))::text k
      from stk2_fatura_duzeltme where kaynak_fatura_id = $1 and durum = 'kesin'`, [F7.fatura_id]);
  ok("E1-8 yuvarlama: 3 × 33,33 = 99,99 + KDV 20,00; 1 çift (33,33 + 6,67) ve 2 çift (66,66 + 13,33) toplamı kaynağa eşit (kalan esaslı hesap)",
    w1On.ok && w2On.ok && w.s === "33.33+6.67 66.66+13.33" && w.m === f7.m && w.k === f7.k, `${w.s} · kaynak ${f7.m}+${f7.k}`);

  // ── E1-9 ayrı fiziksel iade (satış): mali düzeltmeden bağımsız, kaynağa bağlı, miktarla sınırlı ──
  const st0 = await bakiyeOku(V40, D.B);
  const net0 = await netSu(F1.fatura_id, s11);
  r = await iade(KUL.fs, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: s11, miktar: 5 }] });
  ok("E1-9a fiziksel iade stok yetkisi ister (satış iadesi → stok.sevk; yalnız fatura yetkisi yetmez)", ret(r, "42501"), sonuc(r));
  const ch1 = await deger("select count(*)::int from car_hareket");
  const i1 = await iade(KUL.sevk, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: s11, miktar: 5 }] });
  const I1 = i1.ok ? i1.d : {};
  ok("E1-9b satış faturası satırından 5 çift fiziksel iade: GIR fişi, stok 5 artar; cari / mali düzeltme / net DEĞİŞMEZ; yanıtta tutar yok",
    i1.ok && I1.tur === "GIR" && Number(await bakiyeOku(V40, D.B)) === Number(st0) + 5 && (await deger("select count(*)::int from car_hareket")) === ch1
      && (await netSu(F1.fatura_id, s11)) === net0 && !JSON.stringify(I1).match(/tutar|matrah|fiyat/), `${I1.iade_fis_no} ${I1.tur} · stok ${st0}→${await bakiyeOku(V40, D.B)}`);
  r = await iade(KUL.sevk, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: s11, miktar: 10 }, { satir_no: s11, miktar: 6 }] });
  ok("E1-9c iade fatura satırı miktarını aşamaz (20 − 5 = 15; aynı satıra iki satırda 16 istendi) → M2838, hiçbir şey yazılmaz", ret(r, "M2838"), sonuc(r));
  const gr = await oturum(KUL.sevksil, "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("geri"), fis_id: I1.iade_fis_id, neden_id: NG })]);
  const coz = await deger("select string_agg(cozuldu::text, ',') from stk2_fatura_iade where iade_fis_id = $1", [I1.iade_fis_id]);
  const i2 = await iade(KUL.sevk, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: s11, miktar: 20, depo_id: D.I }] });
  ok("E1-9d iade fişi geri alınabilir: bağ çözülür, stok döner; ardından satırın tamamı (20) başka depoya iade edilebilir",
    gr.ok && coz === "true" && i2.ok && (await bakiyeOku(V40, D.I)) === "20", `geri al ${sonuc(gr)} · bağ çözüldü ${coz} · ikinci ${sonuc(i2)} · iade depo ${await bakiyeOku(V40, D.I)}`);
  const kalemSevk = await deger("select trim_scale(faturalanabilir)::text from stk2_sevk_faturalanacak_v where stok_hareket_id = $1", [h11]);
  ok("E1-9e fiziksel iade de faturalanabilir miktarı açmaz (irsaliye satırı faturalanabilir 0 kalır)", kalemSevk === "0" || kalemSevk === null, `faturalanabilir ${kalemSevk}`);

  // ── E1-10 birlikte (mali düzeltme + fiziksel iade) — ALIŞ, atomik ──
  const stA0 = await bakiyeOku(V40, D.B);
  const yb = { fatura_id: FA.fatura_id, kip: "kismi", belge_tarihi: "2026-12-14", gerekce: "Kusurlu 5 çift tedarikçiye iade", fiziksel_iade: true, satirlar: [{ satir_no: 1, miktar: 5 }] };
  const bh = await hazir(KUL.fa, yb);
  r = await onayla(KUL.fo, bh.hz.d && bh.hz.d.duzeltme_id);
  ok("E1-10a alış düzeltmesi fatura.alis ile hazırlanır; fiziksel iadeli onay alis_onay YANINDA stok.mal_kabul ister (yalnız onay yetkisi → 42501)",
    bh.hz.ok && bh.on.d.yon === "Borç" && ret(r, "42501"), `${sonuc(bh.hz)} · ${sonuc(r)}`);
  const hs1 = await hareketSay(), ch2 = await deger("select count(*)::int from car_hareket");
  r = await onayla(KUL.foib2, bh.hz.d.duzeltme_id);
  x = await dzl(bh.hz.d.duzeltme_id);
  ok("E1-10b ATOMİK: iade yazıldıktan sonra cari satırı reddedilirse (cari kaydetme yok — b2) hiçbiri kalmaz: stok, iade bağı, cari aynı; düzeltme bekleyen",
    !r.ok && (await hareketSay()) === hs1 && (await deger("select count(*)::int from car_hareket")) === ch2 && x.durum === "bekleyen"
      && (await deger("select count(*)::int from stk2_fatura_iade where kaynak_fatura_id = $1", [FA.fatura_id])) === 0 && (await bakiyeOku(V40, D.B)) === stA0, sonuc(r));
  const bOn = await onayla(KUL.foi, bh.hz.d.duzeltme_id);
  x = await dzl(bh.hz.d.duzeltme_id);
  const ifis = await satir("select f.tur, f.no, (select string_agg(trim_scale(h.miktar)::text, ',') from stk2_hareket h where h.fis_id = f.id) m from stk2_fis f where f.id = $1", [x.iade_fis_id]);
  ok("E1-10c birlikte onay: AD düzeltmesi 500 + 100 = 600 Borç TRY (tarih 14 Aralık) + aynı işlemde CIK fişi −5, stok 5 azalır; iade bağı düzeltmeye bağlı",
    bOn.ok && /^AD-2026-/.test(x.no) && x.ch && x.ch.yon === "Borç" && n(x.ch.tutar) === "600" && x.ch.tarih === "2026-12-14" && ifis.tur === "CIK" && ifis.m === "-5"
      && Number(await bakiyeOku(V40, D.B)) === Number(stA0) - 5 && (await deger("select count(*)::int from stk2_fatura_iade where duzeltme_id = $1", [x.id])) === 1,
    `${x.no} ${x.ch && x.ch.yon} ${x.ch && n(x.ch.tutar)} · ${ifis.no} ${ifis.tur} ${ifis.m}`);
  r = await hazir(KUL.foi, { ...yb, satirlar: [{ satir_no: 1, miktar: 8 }] });
  const r10 = await iade(KUL.depo, { fatura_id: FA.fatura_id, satirlar: [{ satir_no: 1, miktar: 8 }] });
  ok("E1-10d sınırlar ayrı ayrı: kalan net 7 → 8 düzeltme M2834; fiziksel iade kalanı 12 − 5 = 7 → 8 iade M2838",
    ret(r.on, "M2834") && ret(r10, "M2838"), `${sonuc(r.on)} · ${sonuc(r10)}`);
  const y11 = await onizle(KUL.fsi, { fatura_id: F9.fatura_id, kip: "kismi", gerekce: "x", fiziksel_iade: true, satirlar: [{ satir_no: 1, yeni_birim_fiyat: 1 }] });
  ok("E1-10e fiyat düzeltmesi mal iadesi doğurmaz: yalnız fiyat satırıyla fiziksel iade seçimi reddedilir (M2838)", ret(y11, "M2838"), sonuc(y11));
  const stS0 = await bakiyeOku(V40, D.I);
  const sb = await hazir(KUL.fsi, { fatura_id: F9.fatura_id, kip: "kismi", gerekce: "2 çift iade", fiziksel_iade: true, satirlar: [{ satir_no: 1, miktar: 2, iade_depo_id: D.I }] });
  r = sb.hz.ok ? await onayla(KUL.fs, sb.hz.d.duzeltme_id) : sb.hz;
  const sbOn = sb.hz.ok ? await onayla(KUL.fsi, sb.hz.d.duzeltme_id) : sb.hz;
  x = await dzl(sb.hz.d && sb.hz.d.duzeltme_id);
  const sfis = await satir("select f.tur, (select string_agg(trim_scale(h.miktar)::text || '@' || h.depo_id, ',') from stk2_hareket h where h.fis_id = f.id) m from stk2_fis f where f.id = $1", [x.iade_fis_id]);
  ok("E1-10f SATIŞ birlikte: iadeli onay stok.sevk ister (yalnız fatura yetkisi 42501); onayda 2 × 250 = 500 + %10 50 = 550 Alacak + aynı işlemde seçilen depoya GIR +2",
    ret(r, "42501") && sbOn.ok && x.ch && x.ch.yon === "Alacak" && n(x.ch.tutar) === "550" && sfis.tur === "GIR" && sfis.m === `2@${D.I}`
      && Number(await bakiyeOku(V40, D.I)) === Number(stS0) + 2, `${sonuc(r)} · ${sonuc(sbOn)} · ${x.ch && n(x.ch.tutar)} · ${sfis.tur} ${sfis.m}`);

  // ── E1-11 pasif varyant: kaynağa bağlı faturalı iade girer, bağsız giriş girmez (M4-5b kuralı korunur) ──
  await c.query("update stk_varyant set aktif = false where id = $1", [V41]);
  const pv1 = await iade(KUL.sevk, { fatura_id: F1.fatura_id, satirlar: [{ satir_no: s12, miktar: 4 }] });
  const pv2 = await oturum(KUL.depo, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: V41, depo_id: D.B, girilen_miktar: 1 }] })]);
  await c.query("update stk_varyant set aktif = true where id = $1", [V41]);
  ok("E1-11 pasif varyanta satış faturası iadesi (kaynağa bağlı) girer; bağsız giriş M2043 ile durur", pv1.ok && ret(pv2, "M2043"), `${sonuc(pv1)} · ${sonuc(pv2)}`);

  // ── E1-12 okuma / maske / koruma ──
  // Görme: belge = stk2_m8_okur (fatura izni ya da cari / muhasebe görüntüleme); tutar = stk2_m8_tutar_gorur (cari + o türün fiyat görme izni).
  const gor = async (e) => oturum(e, `select count(*)::int n, count(toplam) filter (where tur = 'satis')::int ts, count(toplam) filter (where tur = 'alis')::int ta from stk2_fatura_duzeltme_v`);
  const gFs = await gor(KUL.fs), gOk = await gor(KUL.okur), gDar = await gor(KUL.dar), gFa = await gor(KUL.fa);
  const rw = (y) => (y.ok ? y.rows[0] : {});
  const tum = await satir("select count(*)::int n, count(*) filter (where tur = 'satis')::int s, count(*) filter (where tur = 'alis')::int a from stk2_fatura_duzeltme");
  ok("E1-12a okuma maskesi: satış faturacısı satış tutarlarını görür, alış tutarlarını görmez; alış faturacısı tersi; cari okuru (fiyat görmez) belgeleri tutarsız görür; yalnız stok görüntüleyen hiç görmez",
    rw(gFs).n === tum.n && rw(gFs).ts === tum.s && rw(gFs).ta === 0 && rw(gFa).n === tum.n && rw(gFa).ts === 0 && rw(gFa).ta === tum.a
      && rw(gOk).n === tum.n && rw(gOk).ts === 0 && rw(gOk).ta === 0 && rw(gDar).n === 0 && tum.s > 0 && tum.a > 0,
    `toplam ${JSON.stringify(tum)} · fs ${JSON.stringify(rw(gFs))} · fa ${JSON.stringify(rw(gFa))} · okur ${JSON.stringify(rw(gOk))} · dar ${JSON.stringify(rw(gDar))}`);
  const dt = await oturum(KUL.fs, "select count(*) from stk2_fatura_duzeltme");
  const dn = await oturum(KUL.fs, "select * from stk2_m9_net($1)", [F1.fatura_id]);
  const dh = await oturum(KUL.fs, "select stk2_m9_hesap(null::stk2_fatura, '{}'::jsonb)");   // tablo okunmadan: ret yalnız işlev hakkından gelebilir
  const acik = await deger(`select coalesce(string_agg(p.proname, ',' order by p.proname), '-') from pg_proc p where p.pronamespace = 'public'::regnamespace
      and (p.proname like 'stk2_m9%' or p.proname like 'stk2_fatura_duzeltme%' or p.proname = 'stk2_fatura_iade_yaz') and has_function_privilege('authenticated', p.oid, 'execute')`);
  const nv = await oturum(KUL.okur, "select count(*)::int n, count(net_matrah)::int m from stk2_fatura_net_v");
  ok("E1-12b tablolar ve iç yardımcılar oturumlu kullanıcıya kapalı (açık: yalnız 6 uç + iade_okur); net görünümü cari okuruna tutarsız",
    ret(dt, "42501") && ret(dn, "42501") && ret(dh, "42501") && /function stk2_m9_hesap/.test(dh.ileti) && acik === "stk2_fatura_duzeltme_hazirla,stk2_fatura_duzeltme_iptal,"
      + "stk2_fatura_duzeltme_istek_sonuc,stk2_fatura_duzeltme_onayla,stk2_fatura_duzeltme_onizle,stk2_fatura_iade_yaz,stk2_m9_iade_okur" && nv.ok && nv.rows[0].n > 0 && nv.rows[0].m === 0, [dt, dn, dh].map(sonuc).join(" · ") + ` · net ${JSON.stringify(rw(nv))} · açık ${acik}`);
  const korunan = async (sql, p) => { try { await c.query(sql, p); return { ok: true }; } catch (e) { return { ok: false, kod: e.code, ileti: e.message }; } };
  const k1 = await korunan("update car_hareket set tutar = 1 where id = $1", [x.car_hareket_id]);
  const k2 = await korunan("update car_hareket set iptal = true where id = $1", [x.car_hareket_id]);
  const k3 = await korunan("update stk2_fatura_duzeltme set gerekce = 'x' where id = $1", [x.id]);
  const k4 = await korunan("delete from stk2_fatura_duzeltme_satir where duzeltme_id = $1", [x.id]);
  const k5 = await korunan("update stk_fis set tutar = 1 where id = $1", [x.stk_fis_id]);
  const k6 = await korunan("update stk2_fatura set toplam = 1 where id = $1", [F1.fatura_id]);
  ok("E1-12c sunucu sahibi (SQL Editor eşdeğeri) bile düzeltmenin cari satırını / para fişini / başlığını / satırını değiştiremez, iptal / silemez (M2840); kaynak fatura M8 korumasında",
    [k1, k2, k3, k4, k5].every((y) => ret(y, "M2840")) && !k6.ok, [k1, k2, k3, k4, k5, k6].map(sonuc).join(" · "));
  const is1 = await oturum(KUL.fs, "select stk2_fatura_duzeltme_istek_sonuc($1) r", [istD1]);
  const is2 = await oturum(KUL.fa, "select stk2_fatura_duzeltme_istek_sonuc($1) r", [istD1]);
  ok("E1-12d belirsiz sonuç doğrulaması: kendi isteği sonucu (tutarsız) döner; başkasınınki boş",
    is1.ok && is1.d && is1.d.sonuc.no === D1.no && !JSON.stringify(is1.d).match(/toplam|matrah/) && is2.ok && is2.d === null, `${JSON.stringify(is1.d)} · ${JSON.stringify(is2.d)}`);

  // ── E1-13 ödeme kayıtları ve kaynak faturalar dokunulmadı; denetimler temiz ──
  const kaynakSabit = [];
  for (const f of [F1, F6, F7, F9, FA]) if ((await kaynakIz(f.fatura_id)) !== kaynakIz0[f.fatura_id]) kaynakSabit.push(f.no);
  yaz("# Ödeme: fikstürde ödeme / tahsilat satırı YOK; ölçülen, düzeltme dışı BÜTÜN cari satırlarının (fatura satırları) değişmediği ve M9'un ödeme eşleştirmesi yazmadığıdır.");
  ok("E1-13a bütün işlemlerden sonra kaynak faturalar (başlık, satırlar, para fişi, cari satırı, bağ defteri) ve düzeltme dışı bütün cari satırları DEĞİŞMEDİ",
    !kaynakSabit.length && (await eskiCari()) === cari0, kaynakSabit.join(",") || "4 fatura sabit");
  const den = async (v) => (await c.query(`select kod, sayi from ${v} order by kod`)).rows.filter((y) => Number(y.sayi) !== 0).map((y) => `${y.kod}=${y.sayi}`);
  const dM9 = await den("stk2_m9_denetim_v"), dM8 = await den("stk2_m8_denetim_v"), dS3 = await den("stk2_s3_denetim_v"), dA5 = await den("stk2_a5_denetim_v"), dGen = await den("stk2_denetim_v");
  ok("E1-13b denetim görünümleri temiz (M9 D1–D8, M8, S-3 bağ, A5, genel stok)", (await deger("select count(*)::int from stk2_m9_denetim_v")) === 8
    && ![dM9, dM8, dS3, dA5, dGen].some((y) => y.length), `M9 ${dM9.join(",") || "0"} · M8 ${dM8.join(",") || "0"} · S3 ${dS3.join(",") || "0"} · A5 ${dA5.join(",") || "0"} · genel ${dGen.join(",") || "0"}`);
  const say = await deger("select string_agg(tur || ':' || durum || '=' || n, ' ' order by tur, durum) from (select tur, durum, count(*) n from stk2_fatura_duzeltme group by 1, 2) z");
  yaz(`# düzeltme sayıları: ${say} · fiziksel iade bağı: ${await deger("select count(*) || ' (' || count(*) filter (where cozuldu) || ' çözülmüş)' from stk2_fatura_iade")}`);

  // ── E1-14 geri alma: kayıt varken DURUR (veri silinmez) ──
  let ga;
  try { execFileSync("psql", [...PG, "-d", DB, "-f", path.join(KOK, "stok-v2/model2/M9-fatura-duzeltme-geri-al.sql")], { stdio: ["ignore", "pipe", "pipe"] }); ga = "geçti (beklenmedik)"; }
  catch (e) { ga = String(e.stderr || e.message); }
  ok("E1-14 geri alma, düzeltme / iade kaydı varken durur; hiçbir nesne kaldırılmaz", /geri alınamaz/.test(ga) && (await deger("select count(*)::int from stk2_fatura_duzeltme")) > 0
    && (await deger("select to_regclass('public.stk2_m9_denetim_v')::text")) === "stk2_m9_denetim_v", kisa(ga.split("\n").find((y) => /ERROR|HATA/.test(y)) || ga));

  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); yaz(`HATA ${e.message}`); fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n"); process.exit(2); });
