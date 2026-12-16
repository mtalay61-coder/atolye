#!/usr/bin/env node
// A0 + A1 KABUL SINAMASI — YALNIZ YEREL POSTGRESQL (221 2. sürüm). Canlıya, deneme projesine, mevcut siparişlere dokunmaz; her grup
// şablonun (öntanımlı den210 = canlıya hizalı 485 + 210 şeması, canlı veri YOK) kendi kopyasında koşar, kopyalar sonda silinir.
// Her satır bir kabul ölçütüne bağlıdır (221'deki kodlar: A0-*, D-*, B-*, Ö-*, F-*, K-*, S-*, Y*, V-1). Beklenen değerler ELLE yazıldı
// (işlevin kendi hesabından türetilmedi); rastgele dizide (K-2) beklenen, sınamanın kendi FIFO benzetiminden gelir.
// Koşu: KOPRU_PG=<pg modülü> node test/model2/a1-sinama.js [grup,grup…]   (gruplar: A0,F,D0,GECIS,K2,K6,S3,REZ,BIRIM,ERISIM,EKRAN,Y2,Y3; boşsa hepsi)
// M2_M1=<dosya>: başka bir M1 sürümüyle koş (ör. düzeltme öncesi erişim kanıtı).
const fs = require("fs"), path = require("path");
const O = require("./ortak.js");
const { psql, psqlDene, dbAc, dbSil, semaOzet, tablolar, degismezlik, farklar, baglan, dene, deneTx, ikili } = O;
const KOK = path.join(__dirname, "../..");
const M1 = process.env.M2_M1 || path.join(KOK, "stok-v2/model2/M1-temel.sql"), M1G = path.join(KOK, "stok-v2/model2/M1-temel-geri-al.sql");
const SABLON = process.env.M2_SABLON || "den210";
const ONEK = `m2t_${process.pid}`;
const SECIM = (process.argv[2] || "A0,F,D0,GECIS,K2,K6,S3,REZ,BIRIM,ERISIM,EKRAN,Y2,Y3").split(",");
const YUK = JSON.parse(fs.readFileSync(path.join(__dirname, "eski-yol-yuk.json"), "utf8"));
const eskiYuk = (tur, n, miktar) => {
  const y = JSON.parse(JSON.stringify(YUK[tur]).split("«N»").join(String(n)));
  if (miktar != null) { y.stok.satirlar[0].miktar = miktar; y.fis.kalemler[0].miktar = miktar; }
  // İstemcinin üretilmiş satır kimlikleri sabit kaldı («N» yok): her çağrıda tekil olsun (gerçek istemci her fişte yeni kimlik üretir).
  const ekle = (x) => { if (x && !String(x.id).endsWith(`-${n}`)) x.id = `${x.id}-${n}`; if (x && x.veri && x.veri.id) x.veri.id = x.id; };
  if (y.cari) y.cari.satirlar.forEach(ekle);
  if (y.kasa) y.kasa.hareketler.forEach(ekle);
  if (tur === "grup") { y.stok.satirlar.forEach(ekle); y.bagli.cari.satirlar.forEach(ekle); y.bagli.kasa.hareketler.forEach(ekle); }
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
let TABAN, KURULU, YALIN, DOKUNULMAZ, TABAN_DEG;
// İKİ KURULUM DURUMU (A2 sonrası düzen, 12 Aralık): A1 sınaması hem yalnız A1 kuruluyken hem de A2 (M2_EK) üstüne kuruluyken koşar.
// Yapısal ölçümler (tetikleyici listesi, authenticated'ın çağırabildiği işlevler, M1 geri alma) her durumda KENDİ beklenen değeriyle
// ölçülür; "açıklanmış ama kırmızı" sonuç bırakılmaz. A2 beklentileri aşağıda AÇIK listedir — sayı değil ad, etkinlik ve işlev.
const A2 = !!process.env.M2_EK;
const M2G = A2 ? process.env.M2_EK.replace(/\.sql$/, "-geri-al.sql") : null;
// ÜÇ KURULUM DURUMU (A3 sonrası, 12 Aralık): M3_EK verilirse (A3 paketi) M2_EK'in üstüne kurulur. A3'ün beklenen yapısal eklentileri de
// aşağıda AÇIK listedir; A1 davranış sınamaları aynı kalmalı.
const A3 = A2 && !!process.env.M3_EK;
const M3G = A3 ? process.env.M3_EK.replace(/\.sql$/, "-geri-al.sql") : null;
const A3_MEVCUT_TET = ["uretim.a1_stk2_a3_eski_uretim_koru:O:stk2_a3_eski_uretim_koru", "uretim_atamalari.a1_stk2_a3_eski_uretim_koru:O:stk2_a3_eski_uretim_koru",
  // A3-R (reçete kimlik koruması, M3-uretim.sql): urunler üzerinde reçete satırı kimlik/doğrulama sürümü koruması. Bu beklenti A3-R'den beri
  // güncellenmemişti (a3 kurulu regresyon o turlarda koşulmadı); 15. turdaki tam regresyonda yakalandı.
  "urunler.a1_stk2_a3r_recete_koru:O:stk2_a3r_recete_koru"];
const A3_A1_TET = ["stk2_fis.stk2_a3_fis_koru:O:stk2_a3_fis_koru"];
// A3 3. tur (beş açık): + stk2_is_iptal (iş verme iptali) ve stk2_uretim_geri_engel (salt okur, security invoker — engel görünümüyle aynı).
const A3_KULLANICI = ["stk2_aktar", "stk2_iade_al", "stk2_is_iptal", "stk2_is_ver", "stk2_malzeme_kapat", "stk2_teslim_al", "stk2_uretim_baslat",
  "stk2_uretim_eksikle_kapat", "stk2_uretim_geri_al", "stk2_uretim_geri_engel",
  // A3 11. tur: hurda telafisi (ayrı yetki uretim.hurda_telafi), hurda akıbeti (teslim_al), hurda durum tanımı (tanımlar / stok düzenleme),
  // usta rolü kural işlevi (saf; stk2_usta_aday_v okuyucusu için). Bu liste yalnız son akış kabulündeki tam regresyonda koşulur.
  "stk2_hurda_akibet", "stk2_hurda_durum_kaydet", "stk2_uretim_telafi", "stk2_usta_rol",
  // A3 12. tur: fason rol kaydı (cari düzenleme yetkisi) + görünümlerin okuyucu haklarıyla çağırdığı saf (invoker) okuma yardımcıları.
  "stk2_usta_fason_ilk_esleme", "stk2_usta_fason_kaydet", "stk2_a3_uretim_sayim", "stk2_a3_telafi_kapasite", "stk2_a3_fason_esleme_bekliyor",
  // A3-R / YCZ / 14. tur: ekranların doğrudan çağırdığı işlevler (src/055-recete, 158-stk2-ekran, 159-stk2-recete/uretim/teslim/ihtiyac,
  // 160-urunkarti, 390-modelhane). M3-uretim.sql bunları authenticated'a bilerek açar; liste o turlarda güncellenmemişti (15. tur tam regresyonu).
  "stk2_recete_dogrula", "stk2_recete_durum", "stk2_recete_ihtiyac", "stk2_recete_on_denetim", "stk2_teslim_tuketim", "stk2_yolda_bayat_coz"];
// A3 5. tur (hurda / eksikle kapat): + stk2_uretim_eksikle_kapat (ayrı yetki uretim.eksikle_kapat; teslim_al bunu sağlamaz).
// DÖRT KURULUM DURUMU (A4, 14 Aralık): M4_EK (boşlukla ayrılmış dosya listesi; M4-mali → M4-2 → M4-3 → M4-4 sırasıyla) M3_EK'in üstüne
// kurulur. Hangi A4 paketinin kurulu olduğu DOSYA ADINDAN okunur (veritabanından çıkarılmaz: beklenen liste ölçülenden türemesin).
// Her paketin eklediği tetikleyici ve kullanıcı işlevi aşağıda AÇIK listedir; A1 davranış sınamaları aynı kalmalı.
const M4_DOSYALAR = A3 && process.env.M4_EK ? process.env.M4_EK.split(" ").filter(Boolean) : [];
const M4_PAKET = (ad) => M4_DOSYALAR.some((f) => path.basename(f) === ad);
// A4 dilim 5 (15 Aralık): M4-5 (S-3 bağ defteri) M4-4'ün üstüne; A1 tablosu stk2_hareket'e bir tetikleyici ekler, kullanıcı işlevi eklemez.
const A4 = { mali: M4_PAKET("M4-mali.sql"), taslak: M4_PAKET("M4-2-hakedis-taslak.sql"), onay: M4_PAKET("M4-3-hakedis-onay.sql"), duzeltme: M4_PAKET("M4-4-hakedis-duzeltme.sql"),
  s3: M4_PAKET("M4-5-s3-butunluk.sql"), pv: M4_PAKET("M4-5b-pasif-varyant.sql") };
const A4_VAR = M4_DOSYALAR.length > 0;
if (A4_VAR && M4_DOSYALAR.length !== Object.values(A4).filter(Boolean).length) throw new Error("M4_EK'te tanınmayan dosya: " + M4_DOSYALAR.join(" "));
// Mevcut (A1 öncesi) tablolara eklenen tetikleyiciler (Ö-7b). M4-2 mevcut tabloya tetikleyici eklemez (yalnız kendi / A4 tablolarına).
const A4_MEVCUT_TET = [
  ...(A4.mali ? ["car_hareket.a0_stk2_a4_iscilik_koru:O:stk2_a4_iscilik_koru", "stk_fis.a0_stk2_a4_iscilik_koru:O:stk2_a4_iscilik_koru", "uretim.a0_stk2_a4_uretim_mali_koru:O:stk2_a4_uretim_mali_koru"] : []),
  ...(A4.onay ? ["car_hareket.a1_stk2_a4o_fis_koru:O:stk2_a4o_fis_koru", "stk_fis.a1_stk2_a4o_fis_koru:O:stk2_a4o_fis_koru"] : []),
  ...(A4.duzeltme ? ["car_hareket.a2_stk2_a4d_fis_koru:O:stk2_a4d_fis_koru", "stk_fis.a2_stk2_a4d_fis_koru:O:stk2_a4d_fis_koru"] : [])];
// A1 tablolarına eklenen tetikleyiciler (Ö-7d): yalnız M4-mali, D1 geçiş önkoşulu (stk2_ayar.acik_donem güncellemesi).
const A4_A1_TET = [...(A4.mali ? ["stk2_ayar.stk2_a4_gecis_onkosul:O:stk2_a4_gecis_onkosul"] : []),
  ...(A4.s3 ? ["stk2_hareket.stk2_s3_hareket_koru:O:stk2_s3_hareket_koru"] : []), // M4-5: kesin / bekleyen bağlı ya da iadeli satırın geri alma koruması
  // M4-5b: pasif varyant kuralı (anında satır tetikleyicisi + işlem sonunda kaynağa bağlı iade denetimi). Kullanıcı işlevi eklemez.
  ...(A4.pv ? ["stk2_hareket.stk2_pv_koru:O:stk2_pv_koru", "stk2_hareket.stk2_pv_iade_denetle:O:stk2_pv_iade_denetle"] : [])];
// authenticated'a açılan kullanıcı işlevleri (E-2), paket paket. İç işlevler (stk2_a4_*, stk2_a4h_*, stk2_a4o_*, stk2_a4d_*) burada YOK: E-2b onları kapalı ölçer.
const A4_KULLANICI = [
  ...(A4.mali ? ["stk2_iscilik_cakisma_coz", "stk2_iscilik_kayitlari", "stk2_iscilik_tamamla", "stk2_iscilik_ucretsiz_dogrula", "stk2_ucret_gecmisi",
    "stk2_ucret_oneri_onayla", "stk2_ucret_tanim_kaldir", "stk2_ucret_tanimla", "stk2_ucret_tanimlari", "stk2_ucret_tasima_onerileri"] : []),
  ...(A4.taslak ? ["stk2_bolum_proses_bagla", "stk2_bolum_proses_kaldir", "stk2_bolum_prosesleri", "stk2_calisan_sinif_kaldir", "stk2_calisan_sinif_tanimla",
    "stk2_calisan_siniflari", "stk2_hakedis_adaylari", "stk2_hakedis_ayrinti", "stk2_hakedis_gozden_gecir", "stk2_hakedis_istek_sonuc", "stk2_hakedis_onizle",
    "stk2_hakedis_satir_cikar", "stk2_hakedis_satir_ekle", "stk2_hakedis_taslak_ac", "stk2_hakedis_taslak_iptal", "stk2_hakedis_taslaklari",
    "stk2_iscilik_sinif_ayrinti", "stk2_iscilik_sinif_bekleyenler", "stk2_iscilik_sinif_dogrula"] : []),
  ...(A4.onay ? ["stk2_hakedis_onay_listesi", "stk2_hakedis_onay_onizle", "stk2_hakedis_onay_sonuc", "stk2_hakedis_onayla", "stk2_hakedis_reddet"] : []),
  ...(A4.duzeltme ? ["stk2_hakedis_duzeltme_hazirla", "stk2_hakedis_duzeltme_iptal", "stk2_hakedis_duzeltme_kaynak", "stk2_hakedis_duzeltme_kesinlestir",
    "stk2_hakedis_duzeltme_listesi", "stk2_hakedis_duzeltme_onizle", "stk2_hakedis_duzeltme_reddet", "stk2_hakedis_duzeltme_sonuc", "stk2_hakedis_duzeltme_talep_ac",
    "stk2_hakedis_duzeltme_talep_reddet", "stk2_hakedis_duzeltme_talepleri", "stk2_hakedis_duzeltme_kaynaklari"] : [])];
const A4_AD = !A4_VAR ? "" : A4.duzeltme && A4.onay && A4.taslak && A4.mali ? (A4.pv ? "M4…M4-5b" : A4.s3 ? "M4…M4-5" : "M4…M4-4") : Object.entries(A4).filter(([, v]) => v).map(([k]) => ({ mali: "M4", taslak: "M4-2", onay: "M4-3", duzeltme: "M4-4", s3: "M4-5", pv: "M4-5b" })[k]).join("+");
const EK = A3 ? (A4_VAR ? ` [A2 + A3 + A4 (${A4_AD}) kurulu]` : " [A2 + A3 kurulu]") : " [A2 kurulu]";
// A2'nin mevcut (A1 öncesi) tablolara eklediği tetikleyiciler: tablo.ad:etkinlik(O = her zaman):işlev.
const A2_MEVCUT_TET = ["siparis_kalemleri.ab_stk2_kalem_esleme_koru:O:stk2_a2_kalem_sil_koru", "uretim.a0_stk2_uretim_rez_koru:O:stk2_a2_uretim_rez_koru"];
// A2'nin A1 tablolarına eklediği tetikleyiciler (A1'in kendi tabloları; Ö-7d).
const A2_A1_TET = ["stk_bakiye.stk2_a2_serbest_koru:O:stk2_a2_serbest_koru", "stk_depo.stk2_a2_depo_koru:O:stk2_a2_depo_koru"];
// A2'nin authenticated'a açtığı kullanıcı işlevleri (tam liste; E-2).
const A2_KULLANICI = ["stk2_ambalaj_dara_yaz", "stk2_kabul_onay", "stk2_kabul_sayim", "stk2_kabul_tartim", "stk2_kabul_yaz", "stk2_kalem_esle",
  "stk2_tahsis_transfer", "stk2_tahsis_yaz", "stk2_tartim_ayar_yaz", "stk2_tartim_gecmis_oku", "stk2_istek_sonuc", "stk2_yolda_yaz"];
function hazirla() {
  TABAN = yeniDb("taban", SABLON);
  DOKUNULMAZ = tablolar(TABAN);
  TABAN_DEG = degismezlik(TABAN, DOKUNULMAZ);
  KURULU = yeniDb("kurulu", TABAN);
  psql(KURULU, ["-f", M1]);
  // Regresyon: M2_EK verilirse (ör. A2 paketi) M1'in üstüne kurulur; A1 davranış sınamaları aynı kalmalı (yapısal farklar raporda ayrı).
  if (A2) {
    psql(KURULU, ["-f", process.env.M2_EK]);
    if (A3) psql(KURULU, ["-f", process.env.M3_EK]);
    // A4 regresyonu: M4_EK (boşlukla ayrılmış dosya listesi, sırayla) A3'ün üstüne kurulur — A1 davranışı A4 paketleri kuruluyken aynı mı.
    if (A3 && process.env.M4_EK) for (const f of process.env.M4_EK.split(" ").filter(Boolean)) psql(KURULU, ["-f", f]);
    YALIN = yeniDb("yalin", TABAN); psql(YALIN, ["-f", M1]); // A1'in kendi tablolarındaki tetikleyicilerin A2'siz hâli (Ö-7d karşılaştırması)
  }
  // 7-0b-1 paketli regresyon (ortak.js m7Kur): M7_EK=1 ise M7-0b1 EN SON kurulur, M7_BAYRAK=1 ise bayrak açılır.
  { const M7_NOT = O.m7Kur(KURULU); if (M7_NOT) yaz(`#${M7_NOT}`); }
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
  // Tetikleyici kimliği: tablo.ad:etkinlik:işlev — ad ve sayı yetmez; devre dışı (D) ya da yalnız çoğaltmada (R/A) çalışan ya da başka işleve
  // bağlanmış tetikleyici beklenenden ayrılır.
  const tet = (db, tablolar_ = DOKUNULMAZ) => psql(db, ["-c", `select tgrelid::regclass || '.' || tgname || ':' || tgenabled::text || ':' || tgfoid::regproc::text from pg_trigger
    where not tgisinternal and tgrelid::regclass::text = any (string_to_array('${tablolar_.join(",")}', ',')) order by 1`]).trim().split("\n").filter(Boolean);
  const t0 = tet(TABAN), t1 = tet(KURULU);
  ok("Ö-7a mevcut tabloların sütunları kurulumdan sonra aynı", sut(TABAN) === sut(KURULU));
  const eklenen = t1.filter((x) => !t0.includes(x)), silinen = t0.filter((x) => !t1.includes(x));
  const A1_MEVCUT_TET = ["car_hareket", "siparis_kalemleri", "stk_fis", "stk_hareket", "stok_rezervasyonlari"].map((t) => `${t}.aa_stk2_eski_yol_koru:O:stk2_eski_yol_koru`);
  const bekTet = [...A1_MEVCUT_TET, ...(A2 ? A2_MEVCUT_TET : []), ...(A3 ? A3_MEVCUT_TET : []), ...A4_MEVCUT_TET, ...(process.env.M7_EK ? O.M7_TETIK : [])].sort();
  ok(A2 ? (A3 ? `Ö-7b${EK} mevcut tablolara tam olarak beş A1 yol koruma + iki A2 + üç A3 tetikleyicisi (uretim / uretim_atamalari eski yol koruması, urunler reçete kimlik koruması)${A4_VAR ? ` + ${A4_MEVCUT_TET.length} A4 tetikleyicisi (car_hareket / stk_fis mali iz korumaları${A4.mali ? ", uretim mali koruma" : ""})` : ""}; hepsi etkin (O), beklenen işleve bağlı; mevcut tetikleyici silinmedi` : "Ö-7b [A2 kurulu] mevcut tablolara tam olarak beş A1 yol koruma + iki A2 tetikleyicisi eklendi (kalem eşleme silme koruması, üretim rezervasyon bağı); hepsi etkin (O), beklenen işleve bağlı; mevcut tetikleyici silinmedi")
      : "Ö-7b [yalnız A1] mevcut tablolara tam olarak beş yol koruma tetikleyicisi eklendi (stk_fis, stk_hareket, stok_rezervasyonlari, car_hareket, siparis_kalemleri); hepsi etkin (O), stk2_eski_yol_koru'ya bağlı; mevcut tetikleyici silinmedi",
    silinen.length === 0 && esit(eklenen.sort(), bekTet), `eklenen ${eklenen.join(", ")}${silinen.length ? " · SİLİNEN " + silinen.join(", ") : ""}`);
  ok("Ö-7c kurulumdan sonra mevcut tabloların içeriği aynı", farklar(TABAN_DEG, degismezlik(KURULU, DOKUNULMAZ)).length === 0);
  if (A2) {
    // Ö-7d: A1'in kendi tablolarında A2 yalnız iki tetikleyici ekler; A1 tetikleyicileri aynen yerinde (ad, etkinlik, işlev).
    const a1Tab = tablolar(YALIN).filter((t) => !DOKUNULMAZ.includes(t)); // A1'in kurduğu tablolar = A1'li kopyada olup tabanda olmayanlar
    const y0 = tet(YALIN, a1Tab), y1 = tet(KURULU, a1Tab);
    const ek = y1.filter((x) => !y0.includes(x)), eks = y0.filter((x) => !y1.includes(x));
    ok(`Ö-7d${EK} A1 tablolarına tam olarak iki A2 tetikleyicisi (stk_bakiye serbest koruma, stk_depo pasif koruma)${A3 ? " + bir A3 tetikleyicisi (stk2_fis A3 fişi koruması)" : ""}${A4_A1_TET.length ? ` + ${A4_A1_TET.length} A4 tetikleyicisi (${[A4.mali ? "stk2_ayar D1 geçiş önkoşulu" : "", A4.s3 ? "stk2_hareket S-3 geri alma koruması" : "", A4.pv ? "stk2_hareket pasif varyant kuralı ×2" : ""].filter(Boolean).join(", ")})` : ""} eklendi, etkin (O); A1'in kendi tetikleyicileri aynı`,
      eks.length === 0 && esit(ek.sort(), [...A2_A1_TET, ...(A3 ? A3_A1_TET : []), ...A4_A1_TET].sort()) && y0.length > 0, `A1 tablo ${a1Tab.length}, A1 tetikleyici ${y0.length} · eklenen ${ek.join(", ")}${eks.length ? " · EKSİLEN " + eks.join(", ") : ""}`);
  }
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
    // BEKLENEN İLK DURUM ÜRÜN BAŞINA AÇIK (17 Aralık, YÖ-2): şablondaki zincir fikstürü (test/inceleme/zincir-fikstur.sql) birimi «metre»
    // olan zc-deri'yi getirir; «Metre» bu grubun fikstüründe zaten tanımlı olduğundan o ürün baştan 'eşleşti'. Önceki beklenti "hepsi
    // eşleşmedi" bu ürünü hesaba katmıyordu (den210y'de de aynı ✗). Tablo elle yazıldı; listede olmayan ürün ✗ sayılır.
    const B8_ILK = { "ekr-bot": "eşleşmedi", "inc-bot": "eşleşmedi", "zc-deri": "eşleşti" };
    ok("B-8 eşleme önerisi her ürün için bir satır; eşleşmeyen 'eşleşmedi', tanımlı birimli 'eşleşti', tanımlanınca 'eşleşti' (ürüne yazmaz)",
      e1.length === nUrun && e1.every((x) => B8_ILK[x.urun_id] === x.durum) && e1.some((x) => x.durum === "eşleşmedi")
        && e2.length === nUrun && e2.every((x) => x.durum === "eşleşti" && x.b), `${JSON.stringify(e1)} → ${JSON.stringify(e2)}`);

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
  const yuk = typeof tur === "object" ? tur : eskiYuk(tur, n, miktar);
  const yonetici = typeof tur === "object" || tur !== "stok";
  await c.query("begin");
  if (yonetici) {
    await c.query(`update tanimlar set veri = jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', '[{"id":"m2-y","kullaniciAdi":"m2yonetici","eposta":"m2yonetici@atolye.local","rol":"Yönetici"}]'), '{girisAktifMi}', 'true') where id = 'tekil'`);
    await c.query(`select set_config('request.jwt.claims', '{"role":"authenticated","email":"m2yonetici@atolye.local","sub":"00000000-0000-0000-0000-0000000000a1"}', true), set_config('request.headers', '{"x-atolye-surum":"1.744.485"}', true)`);
  }
  const r = await dene(c, "select fis_kes($1::jsonb) r", [JSON.stringify(yuk)]);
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
  // "Hiçbir şey yazılmaz" = fiş sayısı DEĞİŞMEZ (17 Aralık, YÖ-2): şablonun zincir fikstüründe bir açılış fişi (f-zc-acilis) var; önceki
  // "stk_fis = 0" denetimi boş taban varsayıyordu (fiş numarasını sunucu verir; sayı aynı = yeni fiş yok).
  const fisOnce = psql(x.db, ["-c", "select count(*) from stk_fis"]).trim();
  r = await ikili(x.db, ...ac("D1"), ...kes("gb1", 4));
  const fisSonra = psql(x.db, ["-c", "select count(*) from stk_fis"]).trim();
  ok("Ö-2a-2 açma sürerken eski yazma BEKLER, sonra reddedilir (hiçbir şey yazılmaz)", r.a.ok && r.bekledi && kodu(r.b) === "M2003" && fisOnce === fisSonra,
    `bekledi ${r.bekledi} · ${kodu(r.b)} · stk_fis ${fisOnce} → ${fisSonra}`);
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

// ════════════════ A1 TAMAMLAMA — S-3 mali yarı, alış rezervasyonu, birim pasif, erişim / dönem açma ════════════════
// Sayım: dokunulmaz tabloların tamamı (değişmezlik aracı) — reddedilen işlemden sonra HİÇBİR mevcut tablo değişmemeli.
const sayac = (db) => psql(db, ["-c", `select 'stk_fis ' || (select count(*) from stk_fis) || ' · car_hareket ' || (select count(*) from car_hareket)
  || ' · kas_hareket ' || (select count(*) from kas_hareket) || ' · stk_hareket ' || (select count(*) from stk_hareket)
  || ' · siparis_kalemleri ' || (select count(*) from siparis_kalemleri)`]).trim();
async function grupS3() {
  yaz("\n── S-3 — stok işlemi reddedilince mali yarısı ayrıca yazılamaz (kural yeri + eski yol); tam mali akış A4'te");
  const db = yeniDb("s3", KURULU), c = await baglan(db);
  try {
    const { D, N } = await fikstur(c, { donemAc: false });
    // D0: gerçek 089 grubu bugünkü gibi yazılır (yükün eksiksiz olduğunun kanıtı: 2 fiş, 2 cari, 1 kasa, 1 stok satırı).
    const s0 = sayac(db);
    let r = await eskiFis(c, "grup", "s3a");
    ok("S-3/0 D0 açıkken gerçek 089 alış grubu (stok fişi + mal taşıyan cari + bağlı peşin Ödeme) yazılır", r.ok, `${kisa(r.ileti)} · önce ${s0} → sonra ${sayac(db)}`);
    r = await dene(c, "select stk2_mali_grup_kapi('g-d0')");
    ok("S-3/1 D0 açıkken yeni modelin mali yarı kapısı kapalı (M2001)", kodu(r) === "M2001", kisa(r.ileti));
    const malSatir = psql(db, ["-c", "select id from car_hareket where urun_ad is not null order by olusturma limit 1"]).trim();
    const paraSatir = psql(db, ["-c", "select id from car_hareket where urun_ad is null and ek ->> 'urunId' is null and ek ->> 'miktar' is null order by olusturma limit 1"]).trim();
    await c.query("select stk2_donem_ac('D1')");

    // ── Eski yol, D1: grup bütünüyle reddedilir; mali yarı da yazılmaz.
    const deg0 = degismezlik(db, DOKUNULMAZ), say0 = sayac(db);
    r = await eskiFis(c, "grup", "s3b");
    ok("S-3/2 D1 açıkken 089 grubu reddedilir (stok yarısı M2003) ve mali yarısı (cari + bağlı Ödeme + kasa) da YAZILMAZ",
      kodu(r) === "M2003" && farklar(deg0, degismezlik(db, DOKUNULMAZ)).length === 0, `${kodu(r)} · ${say0} → ${sayac(db)}`);
    // Mali yarıyı ayrıca göndermek: aynı mal taşıyan cari satırı, para ailesi fişle (eski istemci / elle istek).
    const ayri = eskiYuk("para", "s3c"); ayri.cari = eskiYuk("grup", "s3c").cari;
    r = await eskiFis(c, ayri, "s3c");
    ok("S-3/3 stoklu grubun mali yarısı (mal taşıyan cari satırı) para fişiyle AYRICA gönderilirse reddedilir (M2080), hiçbir şey yazılmaz",
      kodu(r) === "M2080" && farklar(deg0, degismezlik(db, DOKUNULMAZ)).length === 0, `${kodu(r)} ${kisa(r.ileti, 160)}`);
    const d1 = await dene(c, `insert into car_hareket (id, cari_id, tutar, urun_ad, ek) values ('m-s3d', 'ekr-musteri', 5, null, '{"urunId":"ekr-bot","miktar":1}')`);
    const d2 = await dene(c, "update car_hareket set tutar = tutar + 1 where id = $1", [malSatir]);
    const d3 = await dene(c, "delete from car_hareket where id = $1", [malSatir]);
    const d4 = await dene(c, "update car_hareket set urun_ad = 'x' where id = $1", [paraSatir]);
    ok("S-3/4 doğrudan yazma da: mal taşıyan cari satırı eklenemez / değiştirilemez / silinemez; ürünsüz satır mal satırına çevrilemez (M2080)",
      [d1, d2, d3, d4].every((x) => kodu(x) === "M2080") && farklar(deg0, degismezlik(db, DOKUNULMAZ)).length === 0, [d1, d2, d3, d4].map(kodu).join(","));
    // ── Bağımsız mali işlemler sürer.
    r = await eskiFis(c, "para", "s3e");
    const r2 = await eskiFis(c, "odeme", "s3e");
    // Bağımsız Ödeme makbuzunun (kasa + cari, ürünsüz) iptali de bağımsız mali işlemdir: gerçek fis_iptal yolu, Yönetici oturumuyla.
    const odemeNo = psql(db, ["-c", "select id from stk_fis where aile = 'para' and tur = 'Ödeme' and bagli_fis is null and not iptal order by olusturma desc limit 1"]).trim();
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', '{"role":"authenticated","email":"m2yonetici@atolye.local","sub":"00000000-0000-0000-0000-0000000000a1"}', true), set_config('request.headers', '{"x-atolye-surum":"1.744.485"}', true)`);
    const d5 = await deneTx(c, "select fis_iptal($1::jsonb)", [JSON.stringify({ no: odemeNo, sebep: "M1 sınaması", istemci: { surum: "1.744.485" } })]);
    await c.query(d5.ok ? "commit" : "rollback");
    const iptalOk = psql(db, ["-c", `select (select bool_and(iptal) from stk_fis where id = '${odemeNo}') and (select bool_and(iptal) from car_hareket where fis_id = '${odemeNo}') and (select bool_and(iptal) from kas_hareket where fis_id = '${odemeNo}')`]).trim();
    ok("S-3/5 D1 açıkken bağımsız mali işlemler sürer: ürünsüz para fişi, kasa çıkışlı bağımsız Ödeme makbuzu ve onun iptali (fiş + cari + kasa iptal)",
      r.ok && r2.ok && d5.ok && iptalOk === "t", `${kodu(r)} · ${kodu(r2)} · iptal ${kodu(d5)} ${kisa(d5.ileti, 100)} ${iptalOk} · ${sayac(db)}`);

    // ── Yeni modelin kural yeri: stk2_mali_grup_kapi (A4 mali yazıcıları çağıracak).
    await c.query("begin");
    const f1 = await deneTx(c, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ ...GIR([st(V.S40, D.K, 10)]), islem_grubu: "g-1" })]);
    const k1 = await deneTx(c, "select stk2_mali_grup_kapi('g-1') d");
    await c.query("commit");
    ok("S-3/6 aynı işlemde grubun stok fişi yazıldıysa mali yarı kapısı geçer (dönem D1 döner)", f1.ok && k1.ok && k1.rows[0].d === "D1", `${kodu(f1)} ${kodu(k1)}`);
    r = await dene(c, "select stk2_mali_grup_kapi('g-1')");
    ok("S-3/7 stok fişi ÖNCEKİ bir işlemde yazılmışsa mali yarı ayrıca yazılamaz (M2080)", kodu(r) === "M2080", kisa(r.ileti));
    r = await dene(c, "select stk2_mali_grup_kapi('g-yok')");
    ok("S-3/8 stok fişi hiç yazılmamış grubun mali yarısı reddedilir (M2080)", kodu(r) === "M2080");
    await c.query("begin");
    const f2 = await deneTx(c, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ ...CIK([st(V.S40, D.K, 999)], N.fire), islem_grubu: "g-2" })]);
    const k2 = await deneTx(c, "select stk2_mali_grup_kapi('g-2')");
    await c.query("rollback");
    ok("S-3/9 stok fişi REDDEDİLİNCE (yetersiz stok) aynı işlemde mali yarı kapısı da reddeder (M2080)", kodu(f2) === "M2060" && kodu(k2) === "M2080", `${kodu(f2)} ${kodu(k2)}`);
    await c.query("begin");
    const f3 = await deneTx(c, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ ...GIR([st(V.S40, D.K, 1)]), islem_grubu: "g-3" })]);
    const g3 = f3.ok ? await deneTx(c, "select stk2_geri_al($1::jsonb)", [JSON.stringify({ istek: ist("g"), fis_id: f3.rows[0].r.fis_id })]) : f3;
    const k3 = await deneTx(c, "select stk2_mali_grup_kapi('g-3')");
    await c.query("rollback");
    ok("S-3/10 aynı işlemde yazılıp geri alınan stok fişinin mali yarısı reddedilir (M2080)", f3.ok && g3.ok && kodu(k3) === "M2080", `${kodu(f3)} ${kodu(g3)} ${kodu(k3)}`);
    await c.query("begin");
    await c.query("select set_config('stk2.grup_yazildi', '|g-4|', true)");
    const k4 = await deneTx(c, "select stk2_mali_grup_kapi('g-4')");
    await c.query("rollback");
    ok("S-3/11 işlem içi işaret elle verilse de fiş yoksa reddedilir (M2080)", kodu(k4) === "M2080");
    await c.query("select stk2_durdurma(true, 'Sınama: S-3')");
    await c.query("begin");
    const k5 = await deneTx(c, "select stk2_mali_grup_kapi('g-1')");
    await c.query("rollback");
    await c.query("select stk2_durdurma(false)");
    ok("S-3/12 durdurma anahtarı mali yarı kapısını da kapatır (M2002)", kodu(k5) === "M2002", kodu(k5));
    const ay = ist();
    const i1 = await fis(c, { ...GIR([st(V.S40, D.K, 1)], ay), islem_grubu: "g-5" });
    const i2 = await fis(c, { ...GIR([st(V.S40, D.K, 1)], ay), islem_grubu: "g-6" });
    const i3 = await fis(c, { ...GIR([st(V.S40, D.K, 1)]), islem_grubu: "a|b" });
    ok("S-3/13 işlem grubu istek içeriğine girer (aynı istek + farklı grup → M2013); '|' içeren grup reddedilir (M2012)",
      i1.ok && kodu(i2) === "M2013" && kodu(i3) === "M2012", `${kodu(i1)} ${kodu(i2)} ${kodu(i3)}`);
    ok("S-3/14 grubu yazılan fiş defterde grup kimliğini taşır", psql(db, ["-c", "select count(*) from stk2_fis where islem_grubu = 'g-1'"]).trim() === "1");
    RISK("S-3 SINIR", "ürünsüz para satırı, 'bağımsız ürünsüz alış / satış' ile eski yolda ayırt edilemez → D1'de geçer. 'Bağlı stok satırı zorunlu' kuralı ve mali yazıcıların kapıyı çağırması A4'te; S-3 TAMAMLANMADI");
    ok("Denetim temiz (S-3 sonrası)", (await denetim(c)).length === 0, JSON.stringify(await denetim(c)));
  } finally { await c.end(); }
}

async function grupREZ() {
  yaz("\n── REZ — D1 açıkken eski alış kalemlerinin rezervasyon bilgisi değiştirilemez; bağımsız mali / diğer alanlar serbest");
  const db = yeniDb("rez", KURULU), c = await baglan(db);
  try {
    const rez = JSON.stringify([{ siparisId: "sp-inc-1", siparisNo: "SAT-9001", miktar: 3 }]);
    const t0 = async (sql, p) => dene(c, sql, p);
    let r = await t0("insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-m1', 'Alış', 'AS-M1', 'ekr-musteri', 'Onaylandı')");
    const r1 = await t0(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, fiyat, rezervasyonlar) values
      ('ask-1', 'as-m1', 'ekr-bot', 'Ekran Bot', 'Siyah', '40', 10, 5, $1::jsonb), ('ask-2', 'as-m1', 'ekr-bot', 'Ekran Bot', 'Siyah', '41', 4, 5, '[]')`, [rez]);
    const r2 = await t0("update siparis_kalemleri set rezervasyonlar = $1::jsonb where id = 'ask-2'", [rez]);
    const r3 = await t0("update siparis_kalemleri set rezervasyonlar = '[]' where id = 'ask-2'");
    ok("REZ-0 D0 açıkken alış kalemi rezervasyonlu eklenir, rezervasyonu eklenir / kaldırılır (bugünkü davranış)", r.ok && r1.ok && r2.ok && r3.ok, [r, r1, r2, r3].map(kodu).join(","));
    await c.query("select stk2_donem_ac('D1')");
    const deg0 = degismezlik(db, DOKUNULMAZ);
    const u1 = await t0("update siparis_kalemleri set rezervasyonlar = $1::jsonb where id = 'ask-1'", [JSON.stringify([{ siparisId: "sp-inc-1", siparisNo: "SAT-9001", miktar: 5 }])]);
    const u2 = await t0("update siparis_kalemleri set rezervasyonlar = '[]' where id = 'ask-1'");
    const u3 = await t0("update siparis_kalemleri set rezervasyonlar = $1::jsonb where id = 'ask-2'", [rez]);
    const u4 = await t0(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, fiyat, rezervasyonlar) values
      ('ask-3', 'as-m1', 'ekr-bot', 'Ekran Bot', 'Taba', '40', 2, 5, $1::jsonb)`, [rez]);
    const u5 = await t0("delete from siparis_kalemleri where id = 'ask-1'");
    const u6 = await t0("delete from siparisler where id = 'as-m1'");
    ok("REZ-1 D1: rezervasyon değiştirme / kaldırma / ekleme, rezervasyonlu kalem ekleme, rezervasyonlu kalemi ya da siparişini silme reddedilir (M2003)",
      [u1, u2, u3, u4, u5, u6].every((x) => kodu(x) === "M2003"), [u1, u2, u3, u4, u5, u6].map(kodu).join(","));
    ok("REZ-2 reddedilen yazmalardan sonra mevcut tabloların hiçbiri değişmedi (rezervasyon aynen duruyor)",
      farklar(deg0, degismezlik(db, DOKUNULMAZ)).length === 0 && psql(db, ["-c", `select (rezervasyonlar = '${rez}'::jsonb)::text from siparis_kalemleri where id = 'ask-1'`]).trim() === "true");
    const a1 = await t0("update siparis_kalemleri set fiyat = 6 where id = 'ask-1'");
    const a2 = await t0("update siparis_kalemleri set rezervasyonlar = rezervasyonlar where id = 'ask-1'");
    const a3 = await t0("update siparisler set not_metni = 'M1 sınaması' where id = 'as-m1'");
    const a4 = await t0(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, fiyat) values ('ask-4', 'as-m1', 'ekr-bot', 'Ekran Bot', 'Taba', '41', 1, 5)`);
    const a5 = await t0("delete from siparis_kalemleri where id = 'ask-4'");
    const a6 = await eskiFis(c, "para", "rez");
    ok("REZ-3 D1: kalemin diğer alanları (fiyat), rezervasyonu değişmeyen güncelleme, sipariş başlığı, rezervasyonsuz kalem ekle / sil ve bağımsız para fişi serbest",
      [a1, a2, a3, a4, a5, a6].every((x) => x.ok), [a1, a2, a3, a4, a5, a6].map(kodu).join(","));
    RISK("REZ SINIR", "A1 katmanı: uretim.rezervasyon_siparis_id A1 korumasında değil (stk_hareket.rezervasyon_siparis_id stk_hareket koruması altında); D1'de eski sipariş iptali (fis_bag_coz) rezervasyonlu alış kalemine dokunacağı için bütünüyle reddedilir"
      + (A2 ? " · A2 kurulu: üretim bağını A2'nin ayrı tetikleyicisi kapatır — ölçümü a2-sinama A2-R1 (M2130); BU sınama o tetikleyiciyi ölçmez" : " · yalnız A1 kurulu: üretim bağı açık"));
  } finally { await c.end(); }
}

async function grupBIRIM() {
  yaz("\n── BİRİM — yetkili pasifleştirme yolu, kullanım denetimleri, geçmiş belgeler değişmez");
  const db = yeniDb("birim", KURULU), c = await baglan(db);
  try {
    const { D, B, N } = await fikstur(c);
    const g = await fis(c, GIR([st(V.S40, D.K, 25, { birim_id: B.cm })]));
    const gecmis = async () => (await c.query(`select (select md5(string_agg(x::text, ',' order by x.id)) from stk2_hareket x) || (select md5(string_agg(x::text, ',' order by x.varyant_id, x.depo_id)) from stk_bakiye x) || (select md5(string_agg(x::text, ',' order by x.id)) from stk2_fis x) o`)).rows[0].o;
    const h0 = await gecmis(), satir0 = await satirlariOku(c, g.s.fis_id, D, B);
    let r = await dene(c, "select stk2_birim_aktif($1, false)", [B.cm]);
    let r2 = await dene(c, "select stk2_birim_aktif($1, false)", [B.mm]);
    ok("BP-1 aktif ürün biriminde kullanılan birim (cm) ve ürünün ana birimi (mm) pasife alınamaz (M2056, nedenler iletide)",
      kodu(r) === "M2056" && /aktif kullanan 1 ürün birimi/.test(r.ileti) && kodu(r2) === "M2056" && /ana birimi bu birim olan 1 ürün/.test(r2.ileti), `${kisa(r.ileti, 120)} | ${kisa(r2.ileti, 120)}`);
    r = await dene(c, "update birim set aktif = false where id = $1", [B.cm]);
    ok("BP-2 doğrudan tablo güncellemesi de aynı kurala takılır (M2056)", kodu(r) === "M2056");
    await c.query("select stk2_urun_birim_tanimla($1, $2, null, '{giris,cikis,transfer,sayim,acilis}', false)", [UE, B.cm]);
    r = await dene(c, "select stk2_birim_aktif($1, false)", [B.cm]);
    ok("BP-3 ürün birimi pasife alınınca birim pasife alınabilir", r.ok, kisa(r.ileti));
    r = await fis(c, GIR([st(V.S40, D.K, 1, { birim_id: B.cm })]));
    ok("BP-4 pasif birimle yeni fiş reddedilir (M2053)", kodu(r) === "M2053", kisa(r.ileti));
    const n1 = await dene(c, "select stk2_urun_birim_tanimla($1, $2, null, '{giris}')", [UE, B.cm]);
    const n2 = await dene(c, "insert into urun_birim (urun_id, birim_id, katsayi, kaynak, kullanim) values ($1, $2, 10, 'urun', '{giris}') on conflict (urun_id, birim_id) do update set aktif = true", [UE, B.cm]);
    const n3 = await dene(c, "select stk2_birim_donusum_tanimla($1, $2, 10)", [B.cm, B.mm]);
    const n4 = await dene(c, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UI, B.cm, D.T]);
    const n5 = await dene(c, "update urun_stok_ayar set ana_birim_id = $2 where urun_id = $1", [UI, B.cm]);
    ok("BP-5 pasif birim yeni ürün birimine / genel dönüşüme / ana birime bağlanamaz — işlevle de doğrudan yazmayla da (M2049)",
      [n1, n2, n3, n4, n5].every((x) => kodu(x) === "M2049"), [n1, n2, n3, n4, n5].map(kodu).join(","));
    ok("BP-6 geçmiş belgeler değişmedi: stok satırı birimini (cm) ve katsayısını (10) taşıyor; hareket / bakiye / fiş içerikleri aynı",
      (await gecmis()) === h0 && esit(await satirlariOku(c, g.s.fis_id, D, B), satir0) && satir0[0] === "1|S40|K|depo|25|cm|10|250|belirlenmedi|D1|false", satir0.join(" ; "));
    const ga = await geri(c, { istek: ist("g"), fis_id: g.s.fis_id, neden_id: N.geri });
    ok("BP-7 pasif birimle yazılmış eski fiş geri alınabilir (bakiye 0)", ga.ok && psql(db, ["-c", `select trim_scale(miktar) from stk_bakiye where varyant_id = '${V.S40}' and depo_id = '${D.K}'`]).trim() === "0", kisa(ga.ileti));
    r = await dene(c, "select stk2_birim_aktif($1, true)", [B.cm]);
    r2 = await dene(c, "select stk2_urun_birim_tanimla($1, $2, null, '{giris}')", [UE, B.cm]);
    ok("BP-8 birim yeniden aktif edilir ve yeniden ürüne bağlanır", r.ok && r2.ok, `${kodu(r)} ${kodu(r2)}`);
    await c.query("select stk2_birim_aktif($1, false)", [B.dz]);
    const yeniDz = await dene(c, "select stk2_birim_ekle('Düzine', 'dz') id");
    r = await dene(c, "select stk2_birim_aktif($1, true)", [B.dz]);
    r2 = await dene(c, "select stk2_birim_aktif('brm-yok', false)");
    ok("BP-9 pasif birimin adı yeniden kullanılabilir; aynı adlı aktif birim varken eski birim aktif edilemez (M2048); olmayan birim M2049",
      yeniDz.ok && kodu(r) === "M2048" && kodu(r2) === "M2049", `${kodu(yeniDz)} ${kodu(r)} ${kodu(r2)}`);
    // Yetki (oturumlu, authenticated rolü; tanımlar değişikliği geri alınır).
    await c.query("begin");
    await c.query(`update tanimlar set veri = jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', $1::jsonb), '{girisAktifMi}', 'true') where id = 'tekil'`,
      [JSON.stringify([{ id: "m2-y", kullaniciAdi: "m2yonetici", eposta: "m2yonetici@atolye.local", rol: "Yönetici" },
        { id: "m2-p", kullaniciAdi: "m2personel", eposta: "m2personel@atolye.local", rol: "Kullanıcı", yetkiler: { stok: { goruntuleme: true, kaydetme: true, duzenleme: false, silme: false } } }])]);
    const oturum = async (e) => { await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: e, sub: "00000000-0000-0000-0000-0000000000b1" })]); await c.query("set local role authenticated"); };
    await oturum("m2personel@atolye.local");
    const y1 = await deneTx(c, "select stk2_birim_aktif($1, false)", [B.g]);
    const y2 = await deneTx(c, "update birim set aktif = false where id = $1", [B.g]);
    await c.query("reset role"); await oturum("m2yonetici@atolye.local");
    const y3 = await deneTx(c, "select stk2_birim_aktif($1, false)", [B.g]);
    await c.query("rollback");
    ok("BP-10 tanım yetkisi olmayan kullanıcı pasife alamaz (işlevle 42501, tabloya doğrudan 42501); Yönetici alabilir", kodu(y1) === "42501" && kodu(y2) === "42501" && y3.ok, `${kodu(y1)} ${kodu(y2)} ${kodu(y3)}`);
    // Eşzamanlılık: pasife alma ↔ ürün birimi tanımı, iki sıra (tut yöntemi). g → kg doğrudan genel dönüşüm var (kg→g değil; katsayı verilir).
    let x = await ikili(db, "select stk2_birim_aktif($1, false)", [B.g], "select stk2_urun_birim_tanimla($1, $2, 0.001, '{giris}')", [UI, B.g]);
    ok("BP-11a pasife alma sürerken ürün birimi tanımı BEKLER, sonra reddedilir (M2049)", x.a.ok && x.bekledi && kodu(x.b) === "M2049", `bekledi ${x.bekledi} · ${kodu(x.a)} ${kodu(x.b)}`);
    await c.query("select stk2_birim_aktif($1, true)", [B.g]);
    x = await ikili(db, "select stk2_urun_birim_tanimla($1, $2, 0.001, '{giris}')", [UI, B.g], "select stk2_birim_aktif($1, false)", [B.g]);
    ok("BP-11b ürün birimi tanımı sürerken pasife alma BEKLER, sonra kullanımı görüp reddeder (M2056)", x.a.ok && x.bekledi && kodu(x.b) === "M2056", `bekledi ${x.bekledi} · ${kodu(x.a)} ${kodu(x.b)}`);
    ok("BP-11c sonda pasif birime bağlı aktif ürün birimi ya da ana birim yok", psql(db, ["-c", "select count(*) from urun_birim ub join birim b on b.id = ub.birim_id where ub.aktif and not b.aktif"]).trim() === "0"
      && psql(db, ["-c", "select count(*) from urun_stok_ayar u join birim b on b.id = u.ana_birim_id where not b.aktif"]).trim() === "0");
    ok("Denetim temiz (BİRİM sonrası)", (await denetim(c)).length === 0, JSON.stringify(await denetim(c)));
  } finally { await c.end(); }
}

async function grupERISIM() {
  yaz("\n── ERİŞİM — dönem açma ve iç işlevler uygulama rollerine kapalı; görünüm / tablo / sıra yazılamaz");
  const db = yeniDb("erisim", KURULU);
  const KULLANICI = ["stk2_depo_ekle", "stk2_depo_guncelle", "stk2_depo_aktif", "stk2_depo_sil", "stk2_birim_ekle", "stk2_birim_guncelle", "stk2_birim_aktif",
    "stk2_birim_donusum_tanimla", "stk2_urun_stok_ayar", "stk2_urun_birim_tanimla", "stk2_neden_ekle", "stk2_durdurma", "stk2_fis_yaz", "stk2_geri_al"].sort();
  const yetkili = (rol) => psql(db, ["-c", `select coalesce(string_agg(p.proname, ',' order by p.proname), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'stk2%' and has_function_privilege('${rol}', p.oid, 'execute')`]).trim();
  ok("E-1 dönem açma (stk2_donem_ac) anon / authenticated / service_role tarafından çağrılamaz", psql(db, ["-c",
    "select has_function_privilege('anon', 'stk2_donem_ac(text)', 'execute') or has_function_privilege('authenticated', 'stk2_donem_ac(text)', 'execute') or has_function_privilege('service_role', 'stk2_donem_ac(text)', 'execute')"]).trim() === "f");
  const au = yetkili("authenticated");
  const bekAu = [...KULLANICI, ...(A2 ? A2_KULLANICI : []), ...(A3 ? A3_KULLANICI : []), ...A4_KULLANICI].sort();
  ok(A2 ? `E-2${EK} authenticated'ın çağırabildiği stk2 işlevleri TAM OLARAK A1'in 14 + A2'nin 12${A3 ? ` + A3'ün ${A3_KULLANICI.length}` : ""}${A4_VAR ? ` + A4'ün ${A4_KULLANICI.length}` : ""} kullanıcı işlevi (${bekAu.length})`
      : "E-2 [yalnız A1] authenticated'ın çağırabildiği stk2 işlevleri TAM OLARAK 14 A1 kullanıcı işlevi",
    au === bekAu.join(","), `fazla [${au.split(",").filter((x) => x && !bekAu.includes(x)).join(",")}] eksik [${bekAu.filter((x) => !au.split(",").includes(x)).join(",")}]`);
  // E-2b: iç işlevler (kullanıcı listesinde olmayan her stk2 işlevi) üç uygulama rolüne ve PUBLIC'e kapalı. Sayı ölçülür ki "kapalı" boş kümeden çıkmasın.
  const ic = psql(db, ["-c", `select count(*) || '/' || count(*) filter (where has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')
      or has_function_privilege('service_role', p.oid, 'execute') or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE')) || '/' || count(*) filter (where p.proacl is null)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%' and not (p.proname = any (string_to_array('${bekAu.join(",")}', ',')))`]).trim();
  const [icSayi, icAcik, icVarsayilan] = ic.split("/").map(Number);
  ok(`E-2b${A2 ? EK : " [yalnız A1]"} iç işlevlerin hepsi kapalı: anon / authenticated / service_role / PUBLIC çağıramaz, varsayılan (PUBLIC'e açık) hak taşıyan yok`,
    icSayi > 0 && icAcik === 0 && icVarsayilan === 0, `iç işlev ${icSayi} · açık ${icAcik} · varsayılan haklı ${icVarsayilan}`);
  ok("E-3 anon ve service_role hiçbir stk2 işlevini çağıramaz", yetkili("anon") === "" && yetkili("service_role") === "", `anon [${yetkili("anon")}] service_role [${yetkili("service_role")}]`);
  const yaz_ = psql(db, ["-c", `select coalesce(string_agg(r || ':' || c.relname || ':' || h, ',' order by r, c.relname, h), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    cross join unnest(array['anon','authenticated','service_role']) r cross join unnest(array['insert','update','delete','truncate','references','trigger']) h
    where n.nspname = 'public' and c.relkind in ('r','v') and (c.relname like 'stk2%' or c.relname in ('stk_depo','birim','birim_donusum','urun_stok_ayar','urun_birim','stk_bakiye','stk_kaynak_bag'))
      and has_table_privilege(r, c.oid, h)`]).trim();
  const oku = psql(db, ["-c", `select coalesce(string_agg(r || ':' || c.relname, ','), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join unnest(array['anon','service_role']) r
    where n.nspname = 'public' and c.relkind in ('r','v') and (c.relname like 'stk2%' or c.relname in ('stk_depo','birim','birim_donusum','urun_stok_ayar','urun_birim','stk_bakiye','stk_kaynak_bag'))
      and has_table_privilege(r, c.oid, 'select')`]).trim();
  ok("E-4 yeni tablo ve görünümlerde hiçbir uygulama rolünün yazma hakkı yok; okuma yalnız authenticated", yaz_ === "" && oku === "", `yazma [${kisa(yaz_, 200)}] okuma [${kisa(oku, 200)}]`);
  const sira = psql(db, ["-c", "select coalesce(string_agg(r || ':' || h, ','), '') from unnest(array['anon','authenticated','service_role']) r cross join unnest(array['usage','select','update']) h where has_sequence_privilege(r, 'stk2_fis_no_seq', h)"]).trim();
  ok("E-5 fiş numarası sırası uygulama rollerine kapalı", sira === "", sira);
  const c = await baglan(db);
  try {
    await c.query("begin");
    await c.query(`update tanimlar set veri = jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', '[{"id":"m2-y","kullaniciAdi":"m2yonetici","eposta":"m2yonetici@atolye.local","rol":"Yönetici"}]'), '{girisAktifMi}', 'true') where id = 'tekil'`);
    await c.query(`select set_config('request.jwt.claims', '{"role":"authenticated","email":"m2yonetici@atolye.local","sub":"00000000-0000-0000-0000-0000000000a1"}', true)`);
    await c.query("set local role authenticated");
    const e1 = await deneTx(c, "select stk2_donem_ac('D1')");
    const e2 = await deneTx(c, "update stk2_acik_donem_v set stok_yazma_durduruldu = true, durdurma_nedeni = 'x'");
    const e3 = await deneTx(c, "update stk2_ayar set acik_donem = 'D0'");
    const e4 = await deneTx(c, "select nextval('stk2_fis_no_seq')");
    const e5 = await deneTx(c, "select stk2_kapi()");
    const e6 = await deneTx(c, "select stk2_mali_grup_kapi('x')");
    const e7 = await deneTx(c, "insert into stk2_donem (id, sira, durum) values ('D5', 5, 'kapali')");
    const e8 = await deneTx(c, "select acik_donem from stk2_acik_donem_v");
    const e9 = await deneTx(c, "select count(*) from stk2_istek");
    await c.query("rollback");
    // İstek defteri başka kullanıcının saklı sonucunu (belge no, satır dökümü) taşır: A1'de de doğrudan okunamaz (A2-E kapanışında bulunan
    // açık; önceden m1_okuma using(true) vardı). Hak ve ilke yokluğu ayrıca ölçülür ki ret yalnız RLS'e bağlı kalmasın.
    const ist = psql(db, ["-c", `select (select count(*) from pg_policies where schemaname = 'public' and tablename = 'stk2_istek') || '/' ||
      (has_table_privilege('authenticated', 'public.stk2_istek', 'select') or has_table_privilege('anon', 'public.stk2_istek', 'select')
       or has_table_privilege('service_role', 'public.stk2_istek', 'select'))::text`]).trim();
    ok("E-6b istek defteri (stk2_istek) uygulama rollerine kapalı: Yönetici oturumuyla doğrudan okuma 42501; ilke yok, SELECT hakkı yok",
      kodu(e9) === "42501" && ist === "0/false", `${kodu(e9)} · ilke/hak ${ist}`);
    ok("E-6 Yönetici oturumuyla bile (authenticated): dönem açma, görünüm / ayar / dönem tablosu yazma, sıra, iç kapılar reddedilir (42501); okuma çalışır",
      [e1, e2, e3, e4, e5, e6, e7].every((x) => kodu(x) === "42501") && e8.ok && e8.rows[0].acik_donem === "D0", [e1, e2, e3, e4, e5, e6, e7, e8].map(kodu).join(","));
    const o1 = await dene(c, "select stk2_donem_ac('D1') d");
    ok("E-7 yerel sınama sahibi (postgres) dönem açabilir — işlev yalnız yerel sınama içindir", o1.ok && o1.rows[0].d === "D1", kisa(o1.ileti));
  } finally { await c.end(); }
}

// ════════════════ EKRAN — A1-E sunucu eki: kimlikli okuma görünümleri, adlı iletiler (12 Aralık) ════════════════
// Kullanıcı: seçimler kimlik taşısın, ad yalnız gösterim; görünümler yazılamaz, yetkileri açık, mali alan yok; iletilerde ad + kod korunur,
// ad değişikliği işlem mantığını etkilemez.
async function grupEKRAN() {
  yaz("\n── EKRAN — A1-E okuma görünümleri, kimlik / ad ayrımı, adlı ret iletileri");
  const db = yeniDb("ekran", KURULU);
  const GOR = ["stk2_varyant_v", "stk2_fis_v", "stk2_hareket_v", "stk2_fis_kullanim_v"];
  const hak = psql(db, ["-c", `select coalesce(string_agg(r || ':' || v || ':' || h, ',' order by r, v, h), '') from unnest(array['${GOR.join("','")}']) v
    cross join unnest(array['anon','authenticated','service_role']) r cross join unnest(array['select','insert','update','delete','truncate','references','trigger']) h
    where has_table_privilege(r, ('public.' || v)::regclass, h)`]).trim();
  ok("EK-1 dört yeni görünümde tek hak: authenticated SELECT (anon / service_role hiç)", hak === GOR.map((v) => `authenticated:${v}:select`).sort().join(","), hak);
  const yazilabilir = psql(db, ["-c", `select coalesce(string_agg(table_name || ':' || is_insertable_into || is_updatable, ','), '') from information_schema.views
    where table_schema = 'public' and table_name in ('${GOR.join("','")}') and (is_insertable_into = 'YES' or is_updatable = 'YES')`]).trim();
  ok("EK-2 görünümler yapısal olarak da yazılamaz (PostgreSQL: insertable / updatable NO)", yazilabilir === "", yazilabilir);
  const sutun = psql(db, ["-c", `select coalesce(string_agg(table_name || '.' || column_name, ','), '') from information_schema.columns
    where table_schema = 'public' and table_name in ('${GOR.join("','")}') and column_name ~ '(fiyat|maliyet|tutar|ucret|ücret|kur|olusturan|iptal_eden|kullanici|personel|cari)'`]).trim();
  ok("EK-3 görünümlerde mali / kişi sütunu yok (fiyat, maliyet, tutar, ücret, kur, oluşturan, geri alan, kullanıcı, personel, cari)", sutun === "", sutun);
  ok("EK-4 iç ad işlevi stk2_ad uygulama rollerine kapalı", psql(db, ["-c",
    "select has_function_privilege('anon', 'stk2_ad(text,text)', 'execute') or has_function_privilege('authenticated', 'stk2_ad(text,text)', 'execute') or has_function_privilege('service_role', 'stk2_ad(text,text)', 'execute')"]).trim() === "f");

  const c = await baglan(db);
  try {
    const { D, B, N } = await fikstur(c);
    // Yönetici oturumuyla (authenticated) görünüm yazma girişimleri — hepsi 42501
    await c.query("begin");
    await c.query(`update tanimlar set veri = jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', '[{"id":"m2-y","kullaniciAdi":"m2yonetici","eposta":"m2yonetici@atolye.local","rol":"Yönetici"}]'), '{girisAktifMi}', 'true') where id = 'tekil'`);
    await c.query(`select set_config('request.jwt.claims', '{"role":"authenticated","email":"m2yonetici@atolye.local","sub":"00000000-0000-0000-0000-0000000000a1"}', true)`);
    await c.query("set local role authenticated");
    const w = [];
    w.push(await deneTx(c, "update stk2_varyant_v set urun_id = 'x'"));
    w.push(await deneTx(c, "insert into stk2_fis_v (id) values ('x')"));
    w.push(await deneTx(c, "delete from stk2_hareket_v"));
    w.push(await deneTx(c, "update stk2_fis_kullanim_v set miktar = 0"));
    const o = await deneTx(c, "select count(*) n from stk2_varyant_v where urun_id = 'ekr-bot'");
    await c.query("rollback");
    // 55000: PostgreSQL birleşimli görünümde yazmayı yetki denetiminden ÖNCE yapısal olarak reddeder ("not automatically updatable"); hak
    // olmadığı EK-1'de ayrıca görülür. İkisi de gerçek ret; ölçüt: hiçbiri KABUL değil ve hiçbir şey değişmez (işlem geri alındı).
    ok("EK-5 Yönetici oturumuyla bile görünüme yazma reddedilir (42501 / 55000); okuma çalışır", w.every((x) => ["42501", "55000"].includes(kodu(x))) && o.ok && Number(o.rows[0].n) === 4, w.map(kodu).join(",") + " · " + (o.ok ? o.rows[0].n : o.kod));

    // Ad değişikliği: kimlik aynı kalır, yazma ve bakiye aynı satıra gider, ekranda yeni ad görünür.
    const g1 = await fis(c, GIR([st(V.S40, D.K, 5, { urun_id: UE })]));
    const ad0 = (await c.query("select renk_ad, renk_id from stk2_varyant_v where varyant_id = $1", [V.S40])).rows[0];
    await c.query("update stk_renk set ad = 'Kara (yeni ad)' where id = 'r-siyah'");
    const g2 = await fis(c, GIR([st(V.S40, D.K, 3, { urun_id: UE })]));
    const ad1 = (await c.query("select renk_ad, renk_id from stk2_varyant_v where varyant_id = $1", [V.S40])).rows[0];
    const bak = (await c.query("select varyant_id, trim_scale(miktar)::text m from stk_bakiye where depo_id = $1", [D.K])).rows;
    const hv = (await c.query("select distinct varyant_id, renk_id, renk_ad from stk2_hareket_v where fis_id in ($1, $2)", [g1.s && g1.s.fis_id, g2.s && g2.s.fis_id])).rows;
    ok("EK-6 renk adı değişti (Siyah → Kara): kimlik aynı, ikinci giriş aynı varyant / bakiye satırına (5+3=8 mm), satır görünümü yeni adı gösterir",
      g1.ok && g2.ok && ad0.renk_id === "r-siyah" && ad1.renk_id === "r-siyah" && ad0.renk_ad === "Siyah" && ad1.renk_ad === "Kara (yeni ad)"
        && esit(bak, [{ varyant_id: V.S40, m: "8" }]) && hv.length === 1 && hv[0].renk_ad === "Kara (yeni ad)",
      `${kodu(g1)}/${kodu(g2)} · ${ad0.renk_ad} → ${ad1.renk_ad} · ${JSON.stringify(bak)} · ${JSON.stringify(hv)}`);
    // Aynı adlı iki renk: ayrı kimlik, ayrı satır; ekran ayırt etmek için renk kodunu da alır.
    await c.query("insert into stk_renk (id, ad, tur, kod, aktif) select 'r-ikiz', 'Kara (yeni ad)', tur, 'IKZ', true from stk_renk where id = 'r-siyah'");
    await c.query("insert into stk_varyant (id, urun_id, renk_id, olcu_id, min_stok, aktif) values ('vry-ekr-ikiz-40', $1, 'r-ikiz', 'b-40', 0, true)", [UE]);
    const ikiz = (await c.query("select varyant_id, renk_id, renk_kod from stk2_varyant_v where urun_id = $1 and renk_ad = 'Kara (yeni ad)' and olcu_id = 'b-40' order by varyant_id", [UE])).rows;
    const g3 = await fis(c, GIR([st("vry-ekr-ikiz-40", D.K, 2, { urun_id: UE })]));
    const bak2 = (await c.query("select varyant_id, trim_scale(miktar)::text m from stk_bakiye where depo_id = $1 order by 1", [D.K])).rows;
    ok("EK-7 aynı adlı iki renk: görünümde iki ayrı kimlik (+ kod); ikiz rengin girişi kendi varyantına, ilk renk bakiyesi değişmez",
      ikiz.length === 2 && ikiz[0].renk_id !== ikiz[1].renk_id && g3.ok && esit(bak2, [{ varyant_id: V.S40, m: "8" }, { varyant_id: "vry-ekr-ikiz-40", m: "2" }]),
      `${JSON.stringify(ikiz)} · ${JSON.stringify(bak2)}`);
    // Ürün / varyant uyuşmazlığı: bayat ekran başka ürünün varyantını bu ürün sanarsa yazma yok.
    const once = await yeniTabloOzeti(c);
    const u1 = await fis(c, GIR([st(V.I40, D.K, 1, { urun_id: UE })]));
    ok("EK-8 satırdaki ürün kimliği varyantın ürünüyle uyuşmazsa M2040, hiçbir şey yazılmaz; ileti ürün / varyant adını söyler",
      kodu(u1) === "M2040" && /seçilen ürüne ait değil/.test(u1.ileti) && /«/.test(u1.ileti) && (await yeniTabloOzeti(c)) === once, kisa(u1.ileti));
    // Adlı iletiler (kod aynı)
    await c.query("select stk2_birim_ekle('Koli', 'kl')");
    const kl = (await c.query("select id from birim where ad = 'Koli'")).rows[0].id;
    await c.query("update birim set aktif = false where id = $1", [kl]);
    const i1 = await fis(c, GIR([st(V.S40, D.K, 1, { birim_id: kl })]));
    const i2 = await fis(c, GIR([st(V.T40, D.K, 1)]));
    await c.query("delete from urun_birim where urun_id = $1", [UE]);
    const i3 = await dene(c, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, kl, D.K]);
    const i4 = await fis(c, CIK([st(V.S40, D.K, 1)], N.geri));
    ok("EK-9 iletilerde ad, kod aynı: pasif birim M2053 «Koli», ana birim M2049 «Koli», neden M2016 «Hatalı kayıt»; kimlik görünmez",
      kodu(i1) === "M2053" && /«Koli»/.test(i1.ileti) && kodu(i3) === "M2049" && /«Koli»/.test(i3.ileti) && kodu(i4) === "M2016" && /«Hatalı kayıt»/.test(i4.ileti)
        && ![i1, i3, i4].some((x) => /brm-|ndn-/.test(x.ileti)),
      [i1, i3, i4].map((x) => `${kodu(x)} ${kisa(x.ileti, 90)}`).join(" | "));
    ok("EK-9b taba varyantı da Kesimhane'ye girer (ürün ayarı aynı ürün) — ileti sınamasının yan etkisi değil", i2.ok, kodu(i2));
    // Kullanım görünümü = M2074'ün önceden görünmesi
    const c1 = await fis(c, CIK([st(V.S40, D.K, 6)], N.fire));
    const kul = (await c.query("select kullanan_fis_no, trim_scale(miktar)::text m from stk2_fis_kullanim_v where giris_fis_id = $1 order by 1", [g1.s.fis_id])).rows;
    const r1 = await geri(c, { istek: ist(), fis_id: g1.s.fis_id });
    ok("EK-10 kullanım görünümü geri almanın M2074'te sayacağı fişleri önceden gösterir (aynı fiş no)",
      c1.ok && kul.length === 1 && kul[0].kullanan_fis_no === c1.s.no && kodu(r1) === "M2074" && r1.ileti.includes(c1.s.no), `${JSON.stringify(kul)} · ${kisa(r1.ileti)}`);
    const say = (await c.query(`select (select count(*) from stk2_fis) = (select count(*) from stk2_fis_v) a, (select count(*) from stk2_hareket) = (select count(*) from stk2_hareket_v) b,
      (select count(*) from stk_varyant) = (select count(*) from stk2_varyant_v where urun_id in (select id from urunler)) + (select count(*) from stk_varyant where urun_id not in (select id from urunler)) c`)).rows[0];
    ok("EK-11 görünüm satır sayıları tablolarla aynı (birleşim satır düşürmez)", say.a && say.b && say.c, JSON.stringify(say));
    ok("EK-12 denetim temiz", (await denetim(c)).length === 0, JSON.stringify(await denetim(c)));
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
  if (!A2) {
    const r3 = psqlDene(b, ["-c", "set stk2.geri_al_onay = 'VERILER-SILINSIN'", "-f", M1G]);
    ok("Y2d [yalnız A1] açık onayla çalışır: şema A1 öncesiyle aynı, dokunulmaz tabloların içeriği aynı", r3.ok && semaOzet(b).ozet === s0 && farklar(TABAN_DEG, degismezlik(b, DOKUNULMAZ)).length === 0, kisa(r3.hata, 120));
  } else {
    // A2 kuruluyken A1 geri alma KORUMA ölçütü: açık onayla bile reddedilir (A2 nesneleri A1 tablolarına bağlı) ve TEK işlem olduğu için
    // hiçbir nesne / satır değişmez. Doğru sıra ayrıca ölçülür: önce A2 geri al, sonra A1 geri al → şema A1 öncesiyle aynı.
    const tumVeri = () => psql(b, ["-c", `select md5(string_agg(t || ':' || n, ',' order by t)) from (select 'stk2_fis' t, count(*) n from stk2_fis union all select 'stk2_hareket', count(*) from stk2_hareket
      union all select 'stk_bakiye', count(*) from stk_bakiye union all select 'stk_depo', count(*) from stk_depo union all select 'stk_tahsis', count(*) from stk_tahsis) x`]).trim();
    const v0 = tumVeri(), d0 = farklar(TABAN_DEG, degismezlik(b, DOKUNULMAZ)).length;
    const r3 = psqlDene(b, ["-c", "set stk2.geri_al_onay = 'VERILER-SILINSIN'", "-f", M1G]);
    ok("Y2d [A2 kurulu] A1 geri alma açık onayla bile REDDEDİLİR (A2 nesneleri A1 tablolarına bağlı) ve hiçbir şeyi değiştirmez: şema özeti, A1 / A2 satır sayıları, dokunulmaz tablolar aynı",
      !r3.ok && /depend/i.test(r3.hata) && semaOzet(b).ozet === once && tumVeri() === v0 && farklar(TABAN_DEG, degismezlik(b, DOKUNULMAZ)).length === d0,
      kisa((r3.hata || "kabul edildi!").split("\n").find((l) => /ERROR|HATA/.test(l)) || r3.hata, 200));
    // A4 kuruluysa önce A4 paketleri KURULUŞUN TERS sırasıyla geri alınır (M4-4 → M4-3 → M4-2 → M4); her geri alma dosyası kendi
    // önkoşul / parmak izi denetimini yapar, biri düşerse sonrakiler denenmez.
    // M7_EK: M7-0b1 en son kurulduğu için ilk o geri alınır (ortak.js m7GeriAl; kayıt tabloları sınama kopyasında elle düşürülür).
    let r3a = O.m7GeriAl(b);
    for (const f of [...M4_DOSYALAR].reverse()) { if (!r3a.ok) break; const r_ = psqlDene(b, ["-f", f.replace(/\.sql$/, "-geri-al.sql")]); r3a = r_.ok ? r_ : { ok: false, hata: path.basename(f) + " geri al başarısız: " + r_.hata }; }
    const r3g = !r3a.ok ? r3a : A3 ? psqlDene(b, ["-f", M3G]) : { ok: true };
    const r4 = r3g.ok ? psqlDene(b, ["-c", "set stk2.geri_al_onay = 'VERILER-SILINSIN'", "-f", M2G]) : { ok: false, hata: (r3a.ok ? "A3 geri al başarısız: " : "") + r3g.hata };
    const r5 = r4.ok ? psqlDene(b, ["-c", "set stk2.geri_al_onay = 'VERILER-SILINSIN'", "-f", M1G]) : { ok: false, hata: "A2 geri al başarısız" };
    ok(A3 ? `Y2d'${EK} doğru sıra: ${A4_VAR ? "A4 paketleri ters sırayla geri al (" + [...M4_DOSYALAR].reverse().map((f) => path.basename(f, ".sql")).join(" → ") + ") → " : ""}A3 geri al → A2 geri al → A1 geri al (A2 / A1 onaylı) → ${A4_VAR ? "hepsi" : "üçü de"} çalışır; şema A1 öncesiyle aynı, dokunulmaz tabloların içeriği aynı` : "Y2d' [A2 kurulu] doğru sıra: önce A2 geri al, sonra A1 geri al (ikisi de onaylı) → ikisi de çalışır; şema A1 öncesiyle aynı, dokunulmaz tabloların içeriği aynı",
      r4.ok && r5.ok && semaOzet(b).ozet === s0 && farklar(TABAN_DEG, degismezlik(b, DOKUNULMAZ)).length === 0, `${kisa(r4.hata || "A2 geri al ok", 120)} · ${kisa(r5.hata || "A1 geri al ok", 120)}`);
  }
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
  yaz(`A0 + A1 kabul sınaması · şablon ${SABLON} · M1 ${O.md5(fs.readFileSync(M1, "utf8")).slice(0, 12)} · geri al ${O.md5(fs.readFileSync(M1G, "utf8")).slice(0, 12)}${process.env.M2_EK ? " · EK " + path.basename(process.env.M2_EK) + " " + O.md5(fs.readFileSync(process.env.M2_EK, "utf8")).slice(0, 12) : ""} · ${new Date().toISOString()}`);
  try {
    hazirla();
    if (SECIM.includes("A0")) await grupA0();
    if (SECIM.includes("F")) await grupF();
    if (SECIM.includes("D0")) await grupD0();
    if (SECIM.includes("GECIS")) await grupGecis();
    if (SECIM.includes("K2")) await grupK2();
    if (SECIM.includes("K6")) await grupK6();
    if (SECIM.includes("S3")) await grupS3();
    if (SECIM.includes("REZ")) await grupREZ();
    if (SECIM.includes("BIRIM")) await grupBIRIM();
    if (SECIM.includes("ERISIM")) await grupERISIM();
    if (SECIM.includes("EKRAN")) await grupEKRAN();
    if (SECIM.includes("Y2")) await grupY2();
    if (SECIM.includes("Y3")) grupY3();
  } catch (e) { kal++; kalanlar.push("ÇÖKME"); yaz(`✗ ÇÖKME ${e.stack}`); }
  finally { if (!process.env.M2_TUT) olusan.forEach((d) => { try { dbSil(d); } catch (e) { /* bağlantı kalmış olabilir */ } }); }
  yaz(`\nSONUÇ ${gec} ✓ / ${kal} ✗${risk ? ` / ${risk} ⚠` : ""} · ${Math.round((Date.now() - bas) / 1000)} sn${kalanlar.length ? " · kalan: " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
