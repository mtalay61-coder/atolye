// DİLİM 8 FATURA sınaması (243 §7 F8-1, F8-3 … F8-8; F8-2 A1 birlikte ve F8-9 ekran bu dosyada YOK) — temiz kurulum zinciri (kur.sh, M8 dahil)
// üzerinde, oturumlu (PostgREST benzetimi). Yalnız yerel: kendi tabanını (TK_F8_DB, varsayılan tk_f8s) siler ve kurar. TK_F8_SABLON=<db> verilirse
// kur.sh yerine o şablondan kopyalar (geliştirme koşusu; kabul koşusu taze kurulumdur). Çıktı: cikti/f8.txt (kullanıcılar @atolye.local).
//
// Bu fatura uygulamanın İÇ mali kaydıdır; resmî e-fatura / e-arşiv entegrasyonu DEĞİLDİR ve burada sınanmaz.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/f8.txt");
const DB = process.env.TK_F8_DB || "tk_f8s";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 200);

const KUL = {
  yon: "tk-yonetici@atolye.local", depo: "tk-depo@atolye.local", sevk: "tk-sevk@atolye.local", sevksil: "tk-sevk-sil@atolye.local",
  fs: "tk-fatura-satis@atolye.local", fsb2: "tk-fatura-satis-carisiz@atolye.local", fsfiyatsiz: "tk-fatura-fiyatsiz@atolye.local",
  fa: "tk-fatura-alis@atolye.local", fo: "tk-fatura-onay@atolye.local", okur: "tk-cari-okur@atolye.local", dar: "tk-dar@atolye.local",
  satin: "tk-satinalma@atolye.local",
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
const ist = (on) => `f8-${on}-${process.pid}-${++no}`;
const n = (x) => (x === null || x === undefined ? null : String(Number(x)));

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# Dilim 8 fatura sınaması — uygulama sürümü ${SURUM}; paket stok-v2/model2/M8-fatura.sql; zincir stok-v2/temiz-kurulum/kur.sh`);
  yaz(`# Not: iç mali kayıt — resmî e-fatura entegrasyonu değildir. Kapsam dışı: F8-2 (A1 birlikte), F8-9 (ekran).`);
  psql("postgres", `drop database if exists ${DB}`); // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_F8_SABLON) {
    psql("postgres", `create database ${DB} template ${process.env.TK_F8_SABLON}`);
    yaz(`# taban: şablon kopyası (geliştirme koşusu)`);
  } else {
    execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
    yaz(`# taban: taze kurulum (kur.sh)`);
  }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  let r, x;

  // ── HAZIRLIK ──
  const kullanicilar = [
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, mal_kabul: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-sevksil", kullaniciAdi: "SevkSil", eposta: KUL.sevksil, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true, silme: true, mal_kabul: true } } },
    { id: "u-fs", kullaniciAdi: "FaturaSatis", eposta: KUL.fs, rol: "Personel",
      yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari: { goruntuleme: true, kaydetme: true } } },
    { id: "u-fsb2", kullaniciAdi: "FaturaSatisCarisiz", eposta: KUL.fsb2, rol: "Personel",
      yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari: { goruntuleme: true } } },
    { id: "u-fsf", kullaniciAdi: "FaturaFiyatsiz", eposta: KUL.fsfiyatsiz, rol: "Personel",
      yetkiler: { fatura: { satis: true }, fiyat: { cariGor: true }, cari: { goruntuleme: true, kaydetme: true } } },
    { id: "u-fa", kullaniciAdi: "FaturaAlis", eposta: KUL.fa, rol: "Personel",
      yetkiler: { fatura: { alis: true }, fiyat: { alisGor: true, cariGor: true }, cari: { goruntuleme: true } } },
    { id: "u-fo", kullaniciAdi: "FaturaOnay", eposta: KUL.fo, rol: "Personel",
      yetkiler: { fatura: { alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari: { goruntuleme: true, kaydetme: true } } },
    { id: "u-okur", kullaniciAdi: "CariOkur", eposta: KUL.okur, rol: "Personel", yetkiler: { cari: { goruntuleme: true } } },
    { id: "u-dar", kullaniciAdi: "Dar", eposta: KUL.dar, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
  ];
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(kullanicilar)]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = veri || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-41", ad: "41", tip: "Beden" }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
    { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-41", olcu: "41" }] })]);
  const V = Object.fromEntries((await c.query("select olcu_id k, id from stk_varyant where aktif and urun_id = 'u-mamul'")).rows.map((y) => [y.k, y.id]));
  const V40 = V["b-40"], V41 = V["b-41"];
  const D = {}, B = {};
  D.B = (await adim("depo", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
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
    ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı'), ('ss-3', 'SS-3', 'Satış', 'c-mus', 'Onaylandı'), ('ss-2', 'SS-2', 'Satış', 'c-mus2', 'Onaylandı'),
    ('ss-4', 'SS-4', 'Satış', 'c-mus', 'Onaylandı'), ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı')`);
  const kal = (id, sp, miktar, birim, fiyat, varyant, birimId, ek = {}, pb = "TRY") => ({ id, siparis_id: sp, urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı",
    renk: "Siyah", beden: varyant === V41 ? "41" : "40", miktar, birim, fiyat, para_birimi: pb, ek: { ...ek, stk2: { varyant_id: varyant, birim_id: birimId } } });
  await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-1", "ss-1", 40, "Çift", 250, V40, B.cf, { kdvOrani: 10 }),          // KDV kalemden (%10)
    kal("sk-2", "ss-1", 3, "Koli", 3000, V41, B.kl),                              // KDV üründen (%20); koli = 12 çift
    kal("sk-3", "ss-1", 5, "Çift", null, V40, B.cf, { kdvOrani: 20 }),          // fiyat YOK (eksik)
    kal("sk-4", "ss-3", 5, "Çift", 0, V40, B.cf, { kdvOrani: 0 }),              // AÇIK 0 fiyat, %0 KDV
    kal("sk-5", "ss-2", 5, "Çift", 200, V40, B.cf, { kdvOrani: 20 }),           // başka cari
    kal("sk-6", "ss-4", 10, "Çift", 10, V40, B.cf, { kdvOrani: 20 }, "$"),      // döviz (USD)
    kal("ak-1", "as-1", 30, "Çift", 100, V40, B.cf)] } })]);                     // alış; KDV üründen
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  ok("H-0 hazırlık (kullanıcılar, ürün + 2 varyant, depo, koli 12, giriş, 3 cari, 5 sipariş, 7 kalem)", hzKotu.length === 0 && V40 && V41,
    hzKotu.length ? hzKotu.join(" · ") : `${hz.length} adım`);

  const sevk = (e, yuk) => oturum(e, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const sv = async (sp, satirlar_) => {
    const y = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: sp, satirlar: satirlar_.map(([k, m]) => ({ kalem_id: k, depo_id: D.B, girilen_miktar: m })) });
    return y.ok ? y.d : { hata: sonuc(y) };
  };
  const S1 = await sv("ss-1", [["sk-1", 12], ["sk-2", 1], ["sk-3", 2]]);   // sk-2: 1 koli = 12 çift
  const S2 = await sv("ss-1", [["sk-1", 5]]);
  const S3 = await sv("ss-3", [["sk-4", 2]]);
  const S4 = await sv("ss-2", [["sk-5", 3]]);
  const S5 = await sv("ss-4", [["sk-6", 4]]);
  const S7 = await sv("ss-1", [["sk-2", 1]]);   // K-8 sınamaları için ayrı 1 koli
  const H = (s, k) => ((s.satirlar || []).find((y) => y.kalem_id === k) || {}).hareket_id;
  const h11 = H(S1, "sk-1"), h12 = H(S1, "sk-2"), h13 = H(S1, "sk-3"), h21 = H(S2, "sk-1"), h34 = H(S3, "sk-4"), h45 = H(S4, "sk-5"), h56 = H(S5, "sk-6"), h72 = H(S7, "sk-2");
  ok("H-1 altı irsaliye (fiyat görmeyen sevk kullanıcısıyla): SS-1 ×3, SS-3, SS-2, SS-4", [h11, h12, h13, h21, h34, h45, h56, h72].every(Boolean),
    [S1, S2, S3, S4, S5, S7].map((s) => s.hata || s.no).join(" · "));

  const onizle = (e, tur, sat) => oturum(e, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur, satirlar: sat })]);
  const sfYaz = (e, yuk) => oturum(e, "select stk2_satis_faturasi_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const afYaz = (e, yuk) => oturum(e, "select stk2_alis_faturasi_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const L = (hid, m) => ({ stok_hareket_id: hid, miktar: m });
  // Fikstür değişikliği (kalem fiyatı / KDV / ürün KDV'si): oturumsuz, SQL Editor eşdeğeri — kullanıcının düzenleme ekranını değil, kaynağın
  // sonradan değişmesini benzetir. Sonuç {ok} biçiminde.
  const fx = async (sql, p = []) => { try { await c.query(sql, p); return { ok: true }; } catch (e) { return { ok: false, kod: e.code, ileti: e.message }; } };
  const hareketSay = () => deger("select count(*)::int from stk2_hareket");

  // ── F8-3 fiyat sunucudan / yetki ──
  r = await onizle(KUL.sevk, "satis", [L(h11, 10)]);
  ok("F8-3a fatura izni olmayan (yalnız sevk) önizleyemez", ret(r, "42501"), sonuc(r));
  r = await onizle(KUL.fsfiyatsiz, "satis", [L(h11, 10)]);
  ok("F8-3b fatura izni olup satış fiyatını görmeyen kullanıcı önizleyemez (fiyat taşıyan belge)", ret(r, "42501"), sonuc(r));
  r = await onizle(KUL.fs, "satis", [{ ...L(h11, 10), birim_fiyat: 1 }]);
  ok("F8-3c satırda fiyat alanı açıkça reddedilir (K-8-1)", ret(r, "M2801") && /birim_fiyat/.test(r.ileti), sonuc(r));
  r = await onizle(KUL.fs, "satis", [{ ...L(h11, 10), iskonto: 5 }]);
  const r2 = await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: [L(h11, 10)], onizleme_iz: "x", defter: "Genel", masraf: 10 });
  ok("F8-3d iskonto (satır) ve masraf (başlık) sessizce yok sayılmaz, adıyla reddedilir (K-8-7)",
    ret(r, "M2801") && /iskonto/.test(r.ileti) && !r2.ok && /masraf/.test(r2.ileti || ""), `${sonuc(r)} · ${sonuc(r2)}`);
  r = await onizle(KUL.fs, "satis", [L(h13, 2)]);
  ok("F8-3e kaynak kalemde fiyat yok → ret (eksik fiyat faturayı durdurur)", ret(r, "M2804"), sonuc(r));

  // ── F8-1 D1 satış faturası (kısmi, çok irsaliye / çok sipariş, açık 0, %0, KDV kaynakları) ──
  const sat1 = [L(h11, 10), L(h12, 12), L(h34, 2)];
  const on1 = await onizle(KUL.fs, "satis", sat1);
  const O1 = on1.ok ? on1.d : {};
  const ls = (O1.satirlar || []).map((y) => `${y.kalem_id}:${n(y.birim_fiyat)}×${y.kalem_miktar}→${n(y.matrah)}+%${n(y.kdv_orani)}(${y.kdv_kaynak})=${n(y.kdv_tutari)}`);
  ok("F8-1a önizleme: sk-1 10×250 %10 (kalem) · sk-2 12 çift = 1 koli ×3000 %20 (ürün) · sk-4 açık 0 fiyat %0 (kalem) → 5500 + 850 = 6350",
    on1.ok && n(O1.matrah) === "5500" && n(O1.kdv_tutari) === "850" && n(O1.toplam) === "6350" && ls.join(" ") ===
      "sk-1:250×10→2500+%10(kalem)=250 sk-2:3000×1→3000+%20(urun)=600 sk-4:0×2→0+%0(kalem)=0", on1.ok ? ls.join(" · ") : sonuc(on1));
  r = await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: sat1, defter: "Genel" });
  ok("F8-1b önizleme izi olmadan yazılmaz", ret(r, "M2810"), sonuc(r));
  const hs0 = await hareketSay();
  const ist1 = ist("sf");
  const y1 = { istek: ist1, satirlar: sat1, onizleme_iz: O1.iz, defter: "Genel" };
  const f1 = await sfYaz(KUL.fs, y1);
  const F1 = f1.ok ? f1.d : {};
  x = await satir(`select f.durum, f.no, trim_scale(f.toplam)::text t, f.para_birimi pb, trim_scale(f.kur)::text kur, (select count(*) from car_hareket h where h.fis_id = f.stk_fis_id)::int cs,
      (select trim_scale(tutar)::text || '/' || yon || '/' || para_birimi from car_hareket where id = f.car_hareket_id) ch,
      (select aile || '/' || onek || '/' || tur || '/' || trim_scale(tutar)::text from stk_fis where id = f.stk_fis_id) sf,
      (select string_agg(durum || ':' || bag_turu || ':' || trim_scale(miktar)::text, ',' order by mali_satir_no) from stk2_s3_bag where mali_belge_id = f.id) bag
    from stk2_fatura f where f.id = $1`, [F1.fatura_id]);
  ok("F8-1c satış faturası kesin; tek para fişi (para/SF/Satış) + tek cari satırı 6350 Borç TRY; 3 bağ sonradan + kesin; yeni stok hareketi yok",
    f1.ok && x.durum === "kesin" && /^SF-\d{4}-\d{6}$/.test(x.no) && x.t === "6350" && x.cs === 1 && x.ch === "6350/Borç/TRY" && x.sf === "para/SF/Satış/6350" &&
      x.bag === "kesin:sonradan:10,kesin:sonradan:12,kesin:sonradan:2" && (await hareketSay()) === hs0 && x.kur === "1",
    `${sonuc(f1)} · ${JSON.stringify(x)} · hareket ${hs0}→${await hareketSay()}`);
  ok("F8-1d yanıt fiyat / tutar taşımaz (kalıcı istek kaydına tutar yazılmaz)", f1.ok && !/toplam|matrah|fiyat|tutar/.test(JSON.stringify(F1)), JSON.stringify(F1));
  r = await sfYaz(KUL.fs, y1);
  const fsay = await deger("select count(*)::int from stk2_fatura");
  ok("F8-1e aynı istek tekrarı aynı sonucu döner, ikinci fatura doğmaz", r.ok && r.d.fatura_id === F1.fatura_id && fsay === 1, `${sonuc(r)} · fatura ${fsay}`);
  r = await sfYaz(KUL.fs, { ...y1, aciklama: "farklı" });
  ok("F8-1f aynı istek kimliği farklı içerikle reddedilir", ret(r, "M2013"), sonuc(r));
  x = await satir("select trim_scale(faturalanan)::text f, trim_scale(faturalanabilir)::text b from stk2_sevk_satir_v where hareket_id = $1", [h11]);
  ok("F8-1g irsaliye satırı: 12'nin 10'u faturalandı, faturalanabilir 2", x.f === "10" && x.b === "2", JSON.stringify(x));
  const on2 = await onizle(KUL.fs, "satis", [L(h11, 2), L(h21, 5)]);
  const f2 = on2.ok ? await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: [L(h11, 2), L(h21, 5)], onizleme_iz: on2.d.iz, defter: "Genel" }) : on2;
  ok("F8-1h ikinci fatura: ilk irsaliyenin kalanı 2 + ikinci irsaliye 5 (çok irsaliye tek fatura) → 7×250 %10 = 1925", f2.ok && n(on2.d.toplam) === "1925", `${sonuc(f2)} · ${on2.ok ? n(on2.d.toplam) : ""}`);
  r = await onizle(KUL.fs, "satis", [L(h11, 1)]);
  ok("F8-1i kalanı aşan fatura reddedilir (irsaliye satırı tamamen faturalandı)", ret(r, "M2505"), sonuc(r));
  r = await onizle(KUL.fs, "satis", [L(h12, 0)]);
  ok("F8-1j sıfır / eksi miktar reddedilir", ret(r, "M2800"), sonuc(r));
  r = await onizle(KUL.fs, "satis", [L(h72, 0.5), L(h45, 1)]);
  ok("F8-1k farklı carinin irsaliyesi aynı faturaya giremez", ret(r, "M2803"), sonuc(r));
  r = await onizle(KUL.fs, "satis", [L(h45, 1), L(h56, 1)]);
  const r3 = await onizle(KUL.fs, "satis", [L(h56, 1), L(h12, 1)]);
  ok("F8-1l farklı para birimli kalemler aynı faturaya giremez (tek para birimi)", ret(r3, "M2806"), `${sonuc(r3)} · (farklı cari önce: ${r.kod})`);
  r = await onizle(KUL.fs, "alis", [L(h12, 1)]);
  ok("F8-1m satış irsaliyesi alış faturasına kaynak olamaz (fatura izni de yok)", !r.ok, sonuc(r));

  // ── K-8-1 fiyat sabitleme / bayatlık / K-8-2 KDV ──
  const on3 = await onizle(KUL.fs, "satis", [L(h72, 6)]);
  const fiyatDegis = await fx("update siparis_kalemleri set fiyat = 3600 where id = 'sk-2'");
  r = await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: [L(h72, 6)], onizleme_iz: on3.ok ? on3.d.iz : "x", defter: "Genel" });
  ok("F8-K1a önizlemeden sonra kalem fiyatı değişti → yazım bayat diye reddedilir", on3.ok && fiyatDegis.ok && ret(r, "M2810"), `${sonuc(fiyatDegis)} · ${sonuc(r)}`);
  x = await satir(`select trim_scale(s.birim_fiyat)::text bf, trim_scale(s.matrah)::text m, trim_scale(f.toplam)::text t,
      (select trim_scale(tutar)::text from car_hareket where id = f.car_hareket_id) ch from stk2_fatura_satir s join stk2_fatura f on f.id = s.fatura_id
     where f.id = $1 and s.kalem_id = 'sk-2'`, [F1.fatura_id]);
  const on4 = await onizle(KUL.fs, "satis", [L(h72, 6)]);
  ok("F8-K1b kısmen faturalanmış kalemin fiyatı değişti: eski kesin fatura değişmez (3000 / 6350), yeni önizleme yeni fiyatla (6 çift = ½ koli × 3600 = 1800)",
    x.bf === "3000" && x.m === "3000" && x.t === "6350" && x.ch === "6350" && on4.ok && n(on4.d.satirlar[0].matrah) === "1800",
    `${JSON.stringify(x)} · yeni ${on4.ok ? n(on4.d.satirlar[0].matrah) : sonuc(on4)}`);
  await fx("update urunler set kdv_orani = null where id = 'u-mamul'");
  r = await onizle(KUL.fs, "satis", [L(h72, 6)]);
  ok("F8-K2a KDV ne kalemde ne üründe → ret", ret(r, "M2805"), sonuc(r));
  await fx("update urunler set kdv_orani = 20 where id = 'u-mamul'");
  await fx("update siparis_kalemleri set ek = jsonb_set(ek, '{kdvOrani}', '\"18\"') where id = 'sk-2'");
  r = await onizle(KUL.fs, "satis", [L(h72, 6)]);
  ok("F8-K2b kalemde bozuk KDV (metin) → ret; ürüne sessizce düşülmez", ret(r, "M2805") && /bozuk/.test(r.ileti), sonuc(r));
  await fx("update siparis_kalemleri set ek = ek - 'kdvOrani' where id = 'sk-2'");
  const on5 = await onizle(KUL.fs, "satis", [L(h72, 6)]);
  await fx("update urunler set kdv_orani = 8 where id = 'u-mamul'");
  r = await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: [L(h72, 6)], onizleme_iz: on5.ok ? on5.d.iz : "x", defter: "Genel" });
  ok("F8-K2c önizlemeden sonra ürün KDV oranı değişti → bayat", on5.ok && on5.d.satirlar[0].kdv_kaynak === "urun" && ret(r, "M2810"), sonuc(r));
  await fx("update urunler set kdv_orani = 20 where id = 'u-mamul'");

  // ── K-8-3 kur ──
  const on6 = await onizle(KUL.fs, "satis", [L(h56, 4)]);
  const kurYuk = (ek) => ({ istek: ist("sf"), satirlar: [L(h56, 4)], onizleme_iz: on6.ok ? on6.d.iz : "x", defter: "Genel", ...ek });
  const k1 = await sfYaz(KUL.fs, kurYuk({}));
  const k2 = await sfYaz(KUL.fs, kurYuk({ kur: 0, kur_tarihi: "2026-12-15" }));
  const k3 = await sfYaz(KUL.fs, kurYuk({ kur: 32.5 }));
  ok("F8-K3a dövizli (USD) faturada kur yok / 0 / kur tarihi yok → ret", ret(k1, "M2807") && ret(k2, "M2807") && ret(k3, "M2807"), [k1, k2, k3].map(sonuc).join(" · "));
  const k4 = await sfYaz(KUL.fs, kurYuk({ kur: 32.5, kur_tarihi: "2026-12-15" }));
  x = k4.ok ? await satir(`select f.para_birimi pb, trim_scale(f.kur)::text kur, f.kur_tarihi::text kt, trim_scale(f.toplam)::text t, trim_scale(f.toplam_try)::text tt,
      (select para_birimi || '/' || trim_scale(tutar)::text || '/' || (ek ->> 'tryKarsiligi') from car_hareket where id = f.car_hareket_id) ch from stk2_fatura f where id = $1`, [k4.d.fatura_id]) : {};
  ok("F8-K3b USD fatura: 4×10 %20 = 48 USD; kur 32,5 ve tarihi sabitlendi; TRY karşılığı 1560 (sunucu); cari satırı USD",
    k4.ok && x.pb === "USD" && x.kur === "32.5" && x.kt === "2026-12-15" && x.t === "48" && x.tt === "1560" && x.ch === "USD/48/1560.00", `${sonuc(k4)} · ${JSON.stringify(x)}`);
  const on7 = await onizle(KUL.fs, "satis", [L(h72, 6)]);
  r = await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: [L(h72, 6)], onizleme_iz: on7.ok ? on7.d.iz : "x", defter: "Genel", kur: 2 });
  ok("F8-K3c TRY faturada 1 dışı kur reddedilir", ret(r, "M2807"), sonuc(r));
  r = await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: [L(h72, 6)], onizleme_iz: on7.ok ? on7.d.iz : "x", defter: "Gizli" });
  ok("F8-K3d defter Genel / Resmi / Muhasebe dışında reddedilir", ret(r, "M2807"), sonuc(r));

  // ── K-8-6: mevcut cari yazma koşulu (b2) korunur ──
  r = await sfYaz(KUL.fsb2, { istek: ist("sf"), satirlar: [L(h72, 6)], onizleme_iz: on7.ok ? on7.d.iz : "x", defter: "Genel" });
  ok("F8-K6a fatura.satis + fiyat görme olup cari / muhasebe / fiş kaydetmesi olmayan kullanıcı: b2 cari koşulu reddeder (gevşetilmedi)", ret(r, "42501"), sonuc(r));
  r = await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: [L(h72, 6)], onizleme_iz: on7.ok ? on7.d.iz : "x", defter: "Genel", tarih: "2026-11-30", aciklama: "Kasım faturası" });
  ok("F8-K6b aynı satırı yetkili kullanıcı faturalar (geçmiş tarihli)", r.ok, sonuc(r));
  const F3 = r.ok ? r.d : {};

  // ── F8-6 / K-8-4 kesin faturalı kayıtlar ──
  r = await oturum(KUL.sevksil, "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("geri"), fis_id: S1.fis_id, neden_id: NG })]);
  ok("F8-6a kesin faturalı sevk sıradan geri alınamaz", ret(r, "M2501"), sonuc(r));
  const sf1 = await deger("select stk_fis_id from stk2_fatura where id = $1", [F1.fatura_id]);
  const ch1 = await deger("select car_hareket_id from stk2_fatura where id = $1", [F1.fatura_id]);
  const i1 = await oturum(KUL.yon, "select fis_iptal($1::jsonb) r", [JSON.stringify({ no: sf1, sebep: "deneme", istemci: { surum: SURUM } })]);
  const i2 = await oturum(KUL.yon, "select fis_iptal_toplu($1::jsonb) r", [JSON.stringify({ fisler: [sf1], sebep: "deneme", istek: ist("it"), istemci: { surum: SURUM } })]);
  const i3 = await fx("update stk_fis set iptal = true, iptal_zamani = now(), iptal_sebebi = 'deneme' where id = $1", [sf1]);
  const i4 = await fx("update car_hareket set tutar = 1 where id = $1", [ch1]);
  const i5 = await fx("delete from car_hareket where id = $1", [ch1]);
  const sfDurum = await satir("select iptal from stk_fis where id = $1", [sf1]);
  ok("F8-K4a kesin faturanın para fişi: fis_iptal / fis_iptal_toplu (Yönetici) ve oturumsuz iptal / tutar değişikliği / silme reddedilir",
    [i1, i2, i3, i4, i5].every((y) => !y.ok) && [i3, i4, i5].every((y) => y.kod === "M2809") && sfDurum.iptal === false,
    [i1, i2, i3, i4, i5].map(sonuc).join(" · "));
  r = await fx("insert into car_hareket (id, cari_id, tarih, yon, tutar, para_birimi, ek) values ('hrk-sahte', 'c-mus', '2026-12-16', 'Borç', 5, 'TRY', '{\"faturaId\":\"ft-x\"}')");
  ok("F8-K4b fatura kimliği taşıyan cari satırı fatura işlevi dışında yazılamaz", ret(r, "M2809"), sonuc(r));
  let su;
  try { await c.query("insert into stk2_fatura_sayac (seri, yil, son) values ('SF', 1999, 1)"); su = "kabul"; } catch (e) { su = `ret ${e.code}`; }
  ok("F8-K4c fatura tablolarına işlev dışında (SQL Editor / servis dahil) yazılamaz", su === "ret M2809", su);
  r = await oturum(KUL.yon, "update stk2_fatura set toplam = 1 where id = $1", [F1.fatura_id]);
  ok("F8-K4d oturumlu kullanıcı fatura tablosuna doğrudan yazamaz (hak yok)", ret(r, "42501"), sonuc(r));

  // ── F8-4 D2 alış faturası ──
  r = await oturum(KUL.yon, "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist("esle"), kalem_id: "ak-1", varyant_id: V40, birim_id: B.cf, kalem_miktar: 30 })]);
  const kb = await oturum(KUL.depo, "select stk2_kabul_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("kbl"), tur: "siparisli", siparis_id: "as-1", cari_id: "c-ted", depo_id: D.B,
    satirlar: [{ alis_kalem_id: "ak-1", varyant_id: V40, kaynak: "sayim", kabul: { girilen_miktar: 20, birim_id: B.cf } }] })]);
  const hA = await deger("select alg_hareket_id from stk2_kabul_satir where alis_kalem_id = 'ak-1' order by id desc limit 1");
  ok("H-2 alış kalemi eşlenir ve 20 çift mal kabulü (ALG)", r.ok && kb.ok && hA, `${sonuc(r)} · ${sonuc(kb)} · hareket ${hA}`);
  const onA = await onizle(KUL.fa, "alis", [L(hA, 12)]);
  ok("F8-4a alış önizlemesi: 12×100, KDV ürünün %20'si → 1200 + 240 = 1440", onA.ok && n(onA.d.toplam) === "1440" && onA.d.satirlar[0].kdv_kaynak === "urun", onA.ok ? n(onA.d.toplam) : sonuc(onA));
  const ayA = { istek: ist("af"), satirlar: [L(hA, 12)], onizleme_iz: onA.ok ? onA.d.iz : "x", defter: "Genel" };
  r = await afYaz(KUL.fa, ayA);
  ok("F8-4b tedarikçinin belge numarası olmadan alış faturası yazılmaz", ret(r, "M2808"), sonuc(r));
  const chOnce = await deger("select count(*)::int from car_hareket");
  const fa1 = await afYaz(KUL.fa, { ...ayA, istek: ist("af"), tedarikci_belge_no: "T-100" });
  const FA1 = fa1.ok ? fa1.d : {};
  x = await satir(`select durum, no, stk_fis_id, (select string_agg(durum, ',') from stk2_s3_bag where mali_belge_id = f.id) bag from stk2_fatura f where id = $1`, [FA1.fatura_id]);
  ok("F8-4c alış faturası BEKLEYEN; bağ bekleyen; cariye yazılmaz", fa1.ok && x.durum === "bekleyen" && /^AF-/.test(x.no) && !x.stk_fis_id && x.bag === "bekleyen" &&
    (await deger("select count(*)::int from car_hareket")) === chOnce, `${sonuc(fa1)} · ${JSON.stringify(x)}`);
  const onB = await onizle(KUL.fa, "alis", [L(hA, 8)]);
  r = await afYaz(KUL.fa, { istek: ist("af"), satirlar: [L(hA, 8)], onizleme_iz: onB.ok ? onB.d.iz : "x", defter: "Genel", tedarikci_belge_no: " t-100 " });
  ok("F8-4d aynı tedarikçinin aynı belge numarası ikinci kez girilemez (büyük / küçük harf ve boşluk farkı sayılmaz)", ret(r, "M2808"), sonuc(r));
  r = await onizle(KUL.fa, "alis", [L(hA, 9)]);
  ok("F8-4e bekleyen fatura Σ'ya sayılır: 20 − 12 = 8'den fazlası faturalanamaz", ret(r, "M2505"), sonuc(r));
  r = await oturum(KUL.fa, "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("on"), fatura_id: FA1.fatura_id })]);
  ok("F8-4f alış faturası yazan (onay izni yok) onaylayamaz", ret(r, "42501"), sonuc(r));
  const onay = await oturum(KUL.fo, "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("on"), fatura_id: FA1.fatura_id })]);
  x = await satir(`select f.durum, (select count(*) from car_hareket h where h.fis_id = f.stk_fis_id)::int cs,
      (select trim_scale(tutar)::text || '/' || yon || '/' || (ek ->> 'tedarikciBelgeNo') from car_hareket where id = f.car_hareket_id) ch,
      (select aile || '/' || onek || '/' || tur from stk_fis where id = f.stk_fis_id) sf, (select string_agg(durum, ',') from stk2_s3_bag where mali_belge_id = f.id) bag
    from stk2_fatura f where id = $1`, [FA1.fatura_id]);
  ok("F8-4g onay: fatura kesin; tek cari satırı 1440 Alacak (tedarikçi belge no ekte); para fişi AF/Alış; bağ kesin",
    onay.ok && x.durum === "kesin" && x.cs === 1 && x.ch === "1440/Alacak/T-100" && x.sf === "para/AF/Alış" && x.bag === "kesin", `${sonuc(onay)} · ${JSON.stringify(x)}`);
  r = await oturum(KUL.fo, "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("on"), fatura_id: FA1.fatura_id })]);
  ok("F8-4h kesin fatura yeniden onaylanamaz", ret(r, "M2812"), sonuc(r));
  r = await oturum(KUL.fo, "select stk2_alis_faturasi_iptal($1::jsonb) r", [JSON.stringify({ istek: ist("ip"), fatura_id: FA1.fatura_id, neden: "deneme" })]);
  ok("F8-4i kesin alış faturası sıradan iptal edilemez (K-8-4)", ret(r, "M2809"), sonuc(r));
  // Bayat onay → iptal → miktar serbest.
  const fa2 = await afYaz(KUL.fa, { istek: ist("af"), satirlar: [L(hA, 8)], onizleme_iz: onB.ok ? onB.d.iz : "x", defter: "Genel", tedarikci_belge_no: "T-101" });
  await fx("update siparis_kalemleri set fiyat = 110 where id = 'ak-1'");
  r = await oturum(KUL.fo, "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("on"), fatura_id: fa2.ok ? fa2.d.fatura_id : "x" })]);
  ok("F8-4j kesinleştirmede bayatlık: bekleyen faturadan sonra kalem fiyatı değişti → onay reddedilir", fa2.ok && ret(r, "M2810"), `${sonuc(fa2)} · ${sonuc(r)}`);
  r = await oturum(KUL.sevksil, "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("geri"), fis_id: await deger("select fis_id from stk2_hareket where id = $1", [hA]), neden_id: NG })]);
  ok("F8-6b faturalı (kesin + bekleyen) mal kabul satırı sıradan geri alınamaz", !r.ok && ["M2501", "M2502"].includes(r.kod), sonuc(r));
  r = await oturum(KUL.fa, "select stk2_alis_faturasi_iptal($1::jsonb) r", [JSON.stringify({ istek: ist("ip"), fatura_id: fa2.d.fatura_id, neden: " " })]);
  const ip = await oturum(KUL.fa, "select stk2_alis_faturasi_iptal($1::jsonb) r", [JSON.stringify({ istek: ist("ip"), fatura_id: fa2.d.fatura_id, neden: "fiyat değişti, yeniden kesilecek" })]);
  x = await satir(`select f.durum, (select string_agg(durum, ',') from stk2_s3_bag where mali_belge_id = f.id) bag,
      (select trim_scale(faturalanabilir)::text from stk2_kabul_faturalanacak_v where stok_hareket_id = $2) fb from stk2_fatura f where id = $1`, [fa2.d.fatura_id, hA]);
  ok("F8-4k bekleyen alış faturası nedensiz iptal edilemez; nedenle iptal: bağ çözülür, 8 yeniden faturalanabilir", ret(r, "M2813") && ip.ok && x.durum === "iptal" && x.bag === "cozuldu",
    `${sonuc(r)} · ${sonuc(ip)} · ${JSON.stringify(x)}`);
  const onC = await onizle(KUL.fa, "alis", [L(hA, 8)]);
  const fa3 = await afYaz(KUL.fa, { istek: ist("af"), satirlar: [L(hA, 8)], onizleme_iz: onC.ok ? onC.d.iz : "x", defter: "Genel", tedarikci_belge_no: "T-101" });
  ok("F8-4l iptal edilen faturanın belge numarası yeni faturada kullanılabilir; yeni fiyat 110 ile 8×110 %20 = 1056", fa3.ok && onC.ok && n(onC.d.toplam) === "1056", `${sonuc(fa3)}`);

  // ── F8-5 gizlilik / okuma ──
  const oku = async (e) => {
    const y = await oturum(e, "select json_agg(json_build_object('no', no, 'tur', tur, 'gizli', tutar_gizli, 'toplam', toplam) order by no) r from stk2_fatura_v");
    return y.ok ? (y.d || []) : sonuc(y);
  };
  const okOkur = await oku(KUL.okur), okFs = await oku(KUL.fs), okDar = await oku(KUL.dar), okFa = await oku(KUL.fa);
  const say = (l, f) => (Array.isArray(l) ? l.filter(f).length : -1);
  ok("F8-5a yalnız cari görüntüleyen (fiyat izni yok): 7 faturanın hepsini görür, tutarların hepsi gizli (NULL + tutar_gizli; 0 değil)",
    say(okOkur, () => true) === 7 && say(okOkur, (y) => y.gizli === true && y.toplam === null) === 7, JSON.stringify(okOkur).slice(0, 160));
  ok("F8-5b satış fatura kullanıcısı (satış fiyatı izni): 4 satış faturasının tutarını görür; 3 alış faturası görünür ama tutarı gizli",
    say(okFs, (y) => y.tur === "satis" && !y.gizli && y.toplam !== null) === 4 && say(okFs, (y) => y.tur === "alis" && y.gizli && y.toplam === null) === 3,
    JSON.stringify(okFs).slice(0, 160));
  ok("F8-5c alış fatura kullanıcısı (alış fiyatı izni): alış tutarlarını görür, satış tutarları gizli",
    say(okFa, (y) => y.tur === "alis" && !y.gizli && y.toplam !== null) === 3 && say(okFa, (y) => y.tur === "satis" && y.gizli && y.toplam === null) === 4,
    JSON.stringify(okFa).slice(0, 160));
  ok("F8-5d dar kullanıcı (cari / fatura izni yok) fatura görmez", Array.isArray(okDar) && okDar.length === 0, JSON.stringify(okDar));
  r = await oturum(KUL.okur, "select json_agg(json_build_object('f', birim_fiyat, 'o', kdv_orani, 'k', kdv_kaynak)) r from stk2_fatura_satir_v where fatura_id = $1", [F1.fatura_id]);
  ok("F8-5e satır görünümünde fiyatı görmeyene birim fiyat gizli; KDV oranı ve kaynağı görünür", r.ok && (r.d || []).length === 3 && r.d.every((y) => y.f === null && y.o !== null && y.k),
    r.ok ? JSON.stringify(r.d) : sonuc(r));
  r = await oturum(KUL.okur, "select tutar from car_hareket where id = $1", [ch1]);
  const r4 = await oturum(KUL.okur, "select yon || '/' || para_birimi r from car_hareket where id = $1", [ch1]);
  ok("F8-5f faturanın cari satırı mevcut M7b1 kuralıyla okunur: satır açık, tutar sütunu oturumlu kullanıcıya kapalı (yeni istisna yok)",
    ret(r, "42501") && r4.ok && r4.d === "Borç/TRY", `${sonuc(r)} · ${r4.ok ? r4.d : sonuc(r4)}`);
  const dz = [];
  for (const [ad, sql] of [["tablo", "select count(*) from stk2_fatura"], ["satır tablosu", "select count(*) from stk2_fatura_satir"], ["iç hesap", "select stk2_m8_hesap('satis', '[]'::jsonb, true)"],
    ["iç cari yazıcı", "select stk2_m8_cari_yaz(f) from stk2_fatura f limit 1"], ["iç yazıcı", "select stk2_m8_fatura_yaz('{}'::jsonb, 'satis')"], ["denetim", "select count(*) from stk2_m8_denetim_v"]]) {
    const y = await oturum(KUL.dar, sql); dz.push(`${ad}:${y.ok ? "AÇIK" : y.kod}`);
  }
  ok("F8-8a dar kullanıcı tablo / iç işlevlerle aşamaz (hepsi 42501)", dz.every((y) => y.endsWith(":42501")), dz.join(" · "));
  r = await sfYaz(KUL.dar, { istek: ist("sf"), satirlar: [L(h12, 1)], onizleme_iz: "x", defter: "Genel" });
  ok("F8-8b dar kullanıcı açık uçtan fatura yazamaz", ret(r, "42501"), sonuc(r));

  // ── F8-7 yarışma: aynı satırın kalanına iki eşzamanlı fatura ──
  const S6 = await sv("ss-1", [["sk-1", 4]]);
  const h61 = H(S6, "sk-1");
  const on8 = await onizle(KUL.fs, "satis", [L(h61, 3)]);
  const c2 = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c2.connect();
  const yarisYuk = (k) => JSON.stringify({ istek: ist("y" + k), satirlar: [L(h61, 3)], onizleme_iz: on8.ok ? on8.d.iz : "x", defter: "Genel" });
  await c.query("begin");
  await oturumla(c, KUL.fs, "select 1", []);
  let birinci;
  try { birinci = (await c.query("select stk2_satis_faturasi_yaz($1::jsonb) r", [yarisYuk(1)])).rows[0].r; } catch (e) { birinci = { hata: e.code }; }
  const ikinciP = oturum(KUL.fs, "select stk2_satis_faturasi_yaz($1::jsonb) r", [yarisYuk(2)], c2);
  await new Promise((z) => setTimeout(z, 400));
  await c.query("commit");
  const ikinci = await ikinciP;
  await c2.end();
  x = await satir("select trim_scale(faturalanan)::text f from stk2_sevk_satir_v where hareket_id = $1", [h61]);
  ok("F8-7 iki eşzamanlı fatura aynı kalanı (4'ün 3'ü) isteyince biri yazılır, öteki kilitten sonra kalanı görüp reddedilir (Σ 3 ≤ 4)",
    birinci && !birinci.hata && ret(ikinci, "M2505") && x.f === "3", `birinci ${birinci && birinci.no} · ikinci ${sonuc(ikinci)} · faturalanan ${x.f}`);

  // ── F8-8 denetim görünümleri ──
  const den = async (v) => (await c.query(`select kod, sayi from ${v} order by kod`)).rows.filter((y) => Number(y.sayi) !== 0).map((y) => `${y.kod}=${y.sayi}`);
  const dM8 = await den("stk2_m8_denetim_v"), dS3 = await den("stk2_s3_denetim_v"), dA5 = await den("stk2_a5_denetim_v"), dGen = await den("stk2_denetim_v");
  const nM8 = await deger("select count(*)::int from stk2_m8_denetim_v");
  ok("F8-8c denetim görünümleri temiz (M8 F1–F6, S-3 bağ, A5, genel stok)", nM8 === 6 && !dM8.length && !dS3.length && !dA5.length && !dGen.length,
    `M8 ${dM8.join(",") || "0"} · S3 ${dS3.join(",") || "0"} · A5 ${dA5.join(",") || "0"} · genel ${dGen.join(",") || "0"}`);
  const fsay2 = await deger("select string_agg(tur || ':' || durum || '=' || n, ' ' order by tur, durum) from (select tur, durum, count(*) n from stk2_fatura group by 1, 2) z");
  yaz(`# fatura sayıları: ${fsay2}`);

  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); yaz(`HATA ${e.message}`); fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n"); process.exit(2); });
