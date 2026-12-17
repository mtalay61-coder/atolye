// E-8 BİRLEŞİK ÜRETİM + SATIŞ ZİNCİRİ (17 Aralık; 241 §10.9 E-8 "birleşik üretim + satış zincirinin tek tabanda ölçümü") — temiz kurulum
// zinciri (kur.sh) üstünde TEK tabanda, dar yetkili kullanıcılarla, oturumlu (PostgREST benzetimi; e8-zincir / f8 / s3-yazicilar düzeneği).
// Yalnız yerel: kendi tabanını (TK_E8B_DB, varsayılan tk_e8b) siler ve kurar. TK_E8B_SABLON=<db>: kur.sh yerine şablon kopyası (geliştirme
// koşusu; kabul koşusu taze kurulumdur). Çıktı: cikti/e8-birlesik.txt (kullanıcılar @atolye.local). YENİ ÖZELLİK YOK — mevcut yollar.
//
// ZİNCİR (her aşamada depo / ustadaki malzeme / ayırma / faturalanabilir / cari / kasa beklenen değerle karşılaştırılır):
//   A  alış siparişi (deri 100 m × 50 ₺) → mal kabul 100 → alış faturası kısmi 60 (bekleyen → onay) + kalan 40 (onay)
//   Ü  üretim emri (20 çift; reçete: Dikim, 2 m deri / çift) → başlat → malzeme ayırma 40 m → ustaya verme 40 m → kısmi teslim 12 çift
//      (tüketim 24 m, mamul 12) → kısmi teslim 6 çift (tüketim 12 m, mamul 6) → kalan malzemenin iadesi 4 m (iş 2 çift açık kalır)
//   S  satış siparişi 15 çift × 250 ₺ (%10) → mamul ayırma 15 → sevk 15 → satış faturası kısmi 10 + kalan 5
//   M  tahsilat (kasalı para fişi) 4.125 ₺ → tedarikçiye ödeme (kasalı) 4.000 ₺
//   G  satış düzeltmesi 2 çift + birlikte fiziksel iade (mamul depoya)
//   T  tekrar gönderim: yukarıdaki her yazma aynı istekle yeniden → kayıt sayıları değişmez
//   D  sondaki bütün denetim görünümleri 0
// FİKSTÜR (sunucu sahibi bağlantısıyla, BİLİNÇLİ — a3 / k208 / recete-yardim ile aynı): üretim emri satırı (`uretim`; uygulamada
//   uretim_planla açar — planlama yolu bu ölçümün konusu değil) ve reçetenin ürüne yazılıp doğrulanması (recete-yardim basCoz).
// Ölçülmeyen (bilerek): hakediş (A4 takımları), alış düzeltmesi (e1-kapanis), eksikle kapatma / hurda / tamir (A3).
// Uygulama içi mali belge; resmî e-fatura / e-arşiv entegrasyonu DEĞİLDİR.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const { basCoz } = require("../model2/recete-yardim");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/e8-birlesik.txt");
const DB = process.env.TK_E8B_DB || "tk_e8b";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const YUK = require("../model2/eski-yol-yuk.json");

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const maskele = (s) => s.split(KOK).join("<kök>");
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 220);

const KUL = {
  yon: "tk-yonetici@atolye.local", depo: "tk-depo@atolye.local", fa: "tk-fatura-alis@atolye.local", fo: "tk-fatura-onay@atolye.local",
  urt: "tk-uretim@atolye.local", ayir: "tk-ayirma@atolye.local", sevk: "tk-sevk@atolye.local", fsi: "tk-fatura-satis-iade@atolye.local",
  muh: "tk-muhasebe@atolye.local",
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
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
let no = 0;
const ist = (on) => `e8b-${on}-${process.pid}-${++no}`;
const sayi = (x) => (x === null || x === undefined ? "0" : String(Number(x)));

// Tekrar gönderim (T): her başarılı yazma çağrısı (kullanıcı, işlev, yük) kaydedilir; sonda aynı istekle yeniden gönderilir.
const YAZILAN = [];
async function yazma(ad, e, fn, yuk) {
  const r = await oturum(e, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]);
  if (r.ok) YAZILAN.push({ ad, e, fn, yuk });
  return r;
}

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# E-8 birleşik üretim + satış zinciri — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_E8B_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_E8B_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ════════ H: HAZIRLIK (uygulama yollarıyla; yalnız üretim emri satırı ve reçete yazımı fikstür) ════════
  const cari = { goruntuleme: true, kaydetme: true };
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, mal_kabul: true } } },
    { id: "u-fa", kullaniciAdi: "FaturaAlis", eposta: KUL.fa, rol: "Personel", yetkiler: { fatura: { alis: true }, fiyat: { alisGor: true, cariGor: true }, cari: { goruntuleme: true } } },
    { id: "u-fo", kullaniciAdi: "FaturaOnay", eposta: KUL.fo, rol: "Personel", yetkiler: { fatura: { alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari } },
    { id: "u-urt", kullaniciAdi: "Uretim", eposta: KUL.urt, rol: "Personel",
      yetkiler: { uretim: { uretim_baslat: true, malzeme_ver: true, teslim_al: true }, stok: { goruntuleme: true, ayirma: true } } },
    { id: "u-ayir", kullaniciAdi: "Ayirma", eposta: KUL.ayir, rol: "Personel", yetkiler: { stok: { goruntuleme: true, ayirma: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-fsi", kullaniciAdi: "FaturaSatisIade", eposta: KUL.fsi, rol: "Personel",
      yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari, stok: { goruntuleme: true, sevk: true } } },
    { id: "u-muh", kullaniciAdi: "Muhasebe", eposta: KUL.muh, rol: "Personel",
      yetkiler: { cari, fisler: { goruntuleme: true, kaydetme: true }, muhasebe: { goruntuleme: true, kaydetme: true }, fiyat: { cariGor: true, alisGor: true, satisGor: true } } }])]);
  await adim("renk/beden/proses", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-std", ad: "STD", tip: "Beden" }],
    prosesler: [{ id: "prs-dikim", ad: "Dikim", sira: 1 }] })]);
  await adim("ürünler", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani) values
    ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20),
    ('u-deri', 'Sınama Deri', 'Hammadde', 'Metre', 'Beden', 50, 'TRY', null, 'TRY', 20)`);
  await adim("varyantlar", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
    { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-deri", renkId: "r-siyah", renk: "Siyah", olcuId: "b-std", olcu: "STD" }] })]);
  const VM = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul'");
  const VD = await deger("select id from stk_varyant where aktif and urun_id = 'u-deri'");
  const DH = (await adim("depo ham", KUL.yon, "select stk2_depo_ekle('Hammadde Depo') id")).d;
  const DM = (await adim("depo mamul", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  const BM = (await adim("birim metre", KUL.yon, "select stk2_birim_ekle('Metre', 'mt') id")).d;
  await adim("stok ayarı mamul", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, DM]);
  await adim("stok ayarı deri", KUL.yon, "select stk2_urun_stok_ayar('u-deri', $1, $2, 2, null)", [BM, DH]);
  await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, ek) values ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', '{}'::jsonb),
    ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb), ('c-usta', 'Sınama Usta', 'Personel', '{}'::jsonb)`);
  await adim("kasa hesabı", KUL.muh, "select kas_yaz($1::jsonb) r", [JSON.stringify({ hesaplar: [{ id: "K1", tur: "kasa", veri: { id: "K1", ad: "Kasa", paraBirimi: "TRY" } }] })]);
  await adim("siparişler", KUL.yon, `insert into siparisler (id, siparis_no, tip, cari_id, durum) values
    ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı'), ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı')`);
  await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    { id: "ak-1", siparis_id: "as-1", urun_id: "u-deri", urun_ad: "Sınama Deri", renk: "Siyah", beden: "STD", miktar: 100, birim: "Metre", fiyat: 50, para_birimi: "TRY",
      ek: { stk2: { varyant_id: VD, birim_id: BM } } },
    { id: "sk-1", siparis_id: "ss-1", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar: 15, birim: "Çift", fiyat: 250, para_birimi: "TRY",
      ek: { kdvOrani: 10, stk2: { varyant_id: VM, birim_id: BCF } } }] } })]);
  // FİKSTÜR: üretim emri satırı (sunucu sahibi; uygulamada uretim_planla).
  try { await c.query("insert into uretim (id, siparis_no, urun_id, adet) values ('ur-1', 'SS-1', 'u-mamul', 20)"); hz.push("üretim emri:ok"); }
  catch (e) { hz.push(`üretim emri:${e.code} ${kisa(e.message)}`); }
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  ok("H-0 hazırlık: 8 dar kullanıcı, mamul + hammadde, iki depo, birimler, cariler (tedarikçi / müşteri / usta), kasa K1, alış + satış siparişi, üretim emri 20",
    !hzKotu.length && VM && VD, hzKotu.join(" · "));

  // ════════ Durum ölçümü ════════
  const bak = async (e, id) => { const r = await oturum(KUL.yon, "select cari_bakiye_oku(array[$1]) r", [id]); const b = ((r.d || [])[0] || {}).bakiye || {}; return sayi(b.TRY); };
  const durum = async () => ({
    ham: sayi(await deger("select sum(miktar) from stk_bakiye where varyant_id = $1 and depo_id = $2", [VD, DH])),
    mamul: sayi(await deger("select sum(miktar) from stk_bakiye where varyant_id = $1 and depo_id = $2", [VM, DM])),
    hamAyr: sayi(await deger("select sum(miktar) from stk2_tahsis_bakiye where varyant_id = $1", [VD])),
    mamulAyr: sayi(await deger("select sum(miktar) from stk2_tahsis_bakiye where varyant_id = $1", [VM])),
    usta: sayi(await deger("select sum(miktar) from stk2_usta_bakiye where varyant_id = $1", [VD])),
    tuk: sayi(await deger("select sum(tuketilen) from stk2_uretim_ihtiyac_v where uretim_id = 'ur-1'")),
    kabulFat: sayi(await deger("select sum(faturalanabilir) from stk2_kabul_faturalanacak_v where siparis_id = 'as-1'")),
    sevkFat: sayi(await deger("select sum(faturalanabilir) from stk2_sevk_faturalanacak_v where siparis_id = 'ss-1'")),
    ted: await bak(KUL.yon, "c-ted"), mus: await bak(KUL.yon, "c-mus"),
    kasa: sayi(await deger("select sum(case when veri ->> 'yon' = 'Giriş' then (veri ->> 'tutar')::numeric else -(veri ->> 'tutar')::numeric end) from kas_hareket where hesap_id = 'K1' and not iptal")),
  });
  // Beklenen durum: önceki beklenenin üstüne yalnız değişen alanlar yazılır — her aşamada BÜTÜN alanlar karşılaştırılır (değişmemesi gereken de).
  let B = { ham: "0", mamul: "0", hamAyr: "0", mamulAyr: "0", usta: "0", tuk: "0", kabulFat: "0", sevkFat: "0", ted: "0", mus: "0", kasa: "0" };
  const asama = async (ad, r, degisen, ek = true) => {
    B = { ...B, ...degisen };
    const o = await durum();
    const fark = Object.keys(B).filter((k) => o[k] !== B[k]).map((k) => `${k} ${o[k]}≠${B[k]}`);
    ok(ad, r.ok && ek && !fark.length, `${sonuc(r)}${fark.length ? " · FARK " + fark.join(", ") : ""} · ${Object.entries(o).map(([k, v]) => `${k} ${v}`).join(" ")}`);
    return o;
  };
  await asama("Z-0 başlangıç: hepsi 0", { ok: true }, {});

  // ════════ A: ALIŞ / MAL KABUL / ALIŞ FATURASI ════════
  let r = await yazma("kalem eşle", KUL.yon, "stk2_kalem_esle", { istek: ist("esle"), kalem_id: "ak-1", varyant_id: VD, birim_id: BM, kalem_miktar: 100 });
  const kb = r.ok ? await yazma("mal kabul", KUL.depo, "stk2_kabul_yaz", { istek: ist("kbl"), tur: "siparisli", siparis_id: "as-1", cari_id: "c-ted", depo_id: DH,
    satirlar: [{ alis_kalem_id: "ak-1", varyant_id: VD, kaynak: "sayim", kabul: { girilen_miktar: 100, birim_id: BM } }] }) : r;
  const hA = await deger("select alg_hareket_id from stk2_kabul_satir where alis_kalem_id = 'ak-1' order by id desc limit 1");
  await asama("A-1 mal kabul 100 m → hammadde depo 100, faturalanabilir 100", kb, { ham: "100", kabulFat: "100" }, !!hA);
  const onA1 = await oturum(KUL.fa, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "alis", satirlar: [{ stok_hareket_id: hA, miktar: 60 }], defter: "Genel" })]);
  const fa1 = onA1.ok ? await yazma("alış faturası 60", KUL.fa, "stk2_alis_faturasi_yaz", { istek: ist("af"), satirlar: [{ stok_hareket_id: hA, miktar: 60 }],
    onizleme_iz: onA1.d.iz, defter: "Genel", tedarikci_belge_no: "T-1" }) : onA1;
  const FA1 = fa1.ok ? fa1.d.fatura_id : null;
  await asama("A-2 alış faturası 60 m BEKLEYEN (3.000 + %20 = 3.600; toplam önizlemede): faturalanabilir 40, cari değişmez",
    fa1, { kabulFat: "40" }, onA1.ok && sayi(onA1.d.toplam) === "3600");
  const on1 = FA1 ? await yazma("alış onay 60", KUL.fo, "stk2_alis_faturasi_onayla", { istek: ist("on"), fatura_id: FA1 }) : fa1;
  await asama("A-3 onay → kesin; tedarikçi cari −3.600 (Alacak)", on1, { ted: "-3600" });
  const onA2 = await oturum(KUL.fa, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "alis", satirlar: [{ stok_hareket_id: hA, miktar: 40 }], defter: "Genel" })]);
  const fa2 = onA2.ok ? await yazma("alış faturası 40", KUL.fa, "stk2_alis_faturasi_yaz", { istek: ist("af"), satirlar: [{ stok_hareket_id: hA, miktar: 40 }],
    onizleme_iz: onA2.d.iz, defter: "Genel", tedarikci_belge_no: "T-2" }) : onA2;
  const on2 = fa2.ok ? await yazma("alış onay 40", KUL.fo, "stk2_alis_faturasi_onayla", { istek: ist("on"), fatura_id: fa2.d.fatura_id }) : fa2;
  await asama("A-4 kalan 40 m faturası + onay (2.400): faturalanabilir 0, tedarikçi −6.000", on2, { kabulFat: "0", ted: "-6000" });
  const onA3 = await oturum(KUL.fa, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "alis", satirlar: [{ stok_hareket_id: hA, miktar: 1 }], defter: "Genel" })]);
  ok("A-5 kalan aşımı: 1 m daha faturalanamaz (M2505)", !onA3.ok && onA3.kod === "M2505", sonuc(onA3));

  // ════════ Ü: ÜRETİM ════════
  const bas = await basCoz(c, { __bas: true, istek: ist("bas"), uretim_id: "ur-1", adimlar: [{ sira: 1, proses_id: "prs-dikim" }],
    ihtiyaclar: [{ adim_sira: 1, varyant_id: VD, girilen_miktar: 40 }] });   // reçete: 2 m / çift (fikstür yardımcısı yönetim bağlantısıyla yazar + doğrular)
  r = await yazma("üretim başlat", KUL.urt, "stk2_uretim_baslat", bas);
  const ADIM = await deger("select id from stk2_uretim_adim where uretim_id = 'ur-1' order by sira limit 1");
  const IH = await deger("select ihtiyac_id from stk2_uretim_ihtiyac_v where uretim_id = 'ur-1'");
  const ihV = async () => { const x = await satir("select trim_scale(ihtiyac)::text i, trim_scale(ayrilan)::text a, trim_scale(ustada)::text u, trim_scale(tuketilen)::text t, trim_scale(iade_edilen)::text d from stk2_uretim_ihtiyac_v where ihtiyac_id = $1", [IH || ""]); return `${x.i}/${x.a}/${x.u}/${x.t}/${x.d}`; };
  await asama("Ü-1 üretim başlatıldı: ihtiyaç 40 m (ihtiyaç / ayrılan / ustada / tüketilen / iade = 40/0/0/0/0)", r, {}, !!IH && (await ihV()) === "40/0/0/0/0");
  r = await yazma("malzeme ayırma", KUL.urt, "stk2_tahsis_yaz", { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: IH, depo_id: DH, girilen_miktar: 40 }] });
  await asama("Ü-2 malzeme ayırma 40 m: depo 100 (ayrılmış 40), ihtiyaç 40/40/0/0/0", r, { hamAyr: "40" }, (await ihV()) === "40/40/0/0/0");
  r = await yazma("ustaya ver", KUL.urt, "stk2_is_ver", { istek: ist("ver"), adim_id: ADIM, personel_id: "c-usta", adet: 20,
    satirlar: [{ ihtiyac_id: IH, depo_id: DH, girilen_miktar: 40 }] });
  const AT = r.ok ? (r.d.atama_id || await deger("select id from stk2_atama where adim_id = $1 limit 1", [ADIM])) : null;
  await asama("Ü-3 ustaya 20 çiftlik iş + 40 m deri: depo 60, ayrılmış 0 (ayırmadan verildi), ustada 40", r, { ham: "60", hamAyr: "0", usta: "40" },
    (await ihV()) === "40/0/40/0/0");
  r = await yazma("teslim 12", KUL.urt, "stk2_teslim_al", { istek: ist("tes"), atama_id: AT, adet: 12,
    satirlar: [{ ihtiyac_id: IH, tur: "tuketim", girilen_miktar: 24 }], mamul: [{ varyant_id: VM, depo_id: DM, girilen_miktar: 12 }] });
  await asama("Ü-4 kısmi teslim 12 çift: tüketim 24 m, ustada 16, mamul depo 12", r, { usta: "16", tuk: "24", mamul: "12" }, (await ihV()) === "40/0/16/24/0");
  r = await yazma("teslim 6", KUL.urt, "stk2_teslim_al", { istek: ist("tes"), atama_id: AT, adet: 6,
    satirlar: [{ ihtiyac_id: IH, tur: "tuketim", girilen_miktar: 12 }], mamul: [{ varyant_id: VM, depo_id: DM, girilen_miktar: 6 }] });
  await asama("Ü-5 kısmi teslim 6 çift: tüketim 12 m (toplam 36), ustada 4, mamul depo 18", r, { usta: "4", tuk: "36", mamul: "18" }, (await ihV()) === "40/0/4/36/0");
  r = await yazma("usta iadesi", KUL.urt, "stk2_iade_al", { istek: ist("iad"), atama_id: AT,
    satirlar: [{ ihtiyac_id: IH, girilen_miktar: 4, depo_id: DH, hedef: "serbest", geldi: true }] });
  const isK = await satir("select trim_scale(adet)::text a, trim_scale(teslim_adet)::text t from stk2_atama where id = $1", [AT || ""]);
  await asama("Ü-6 kalan 4 m ustadan iade (serbest): depo 64, ustada 0; iş 20 / teslim 18 (2 çift açık)", r, { ham: "64", usta: "0" },
    (await ihV()) === "40/0/0/36/4" && isK.a === "20" && isK.t === "18");

  // ════════ S: SATIŞ ════════
  const ih = await oturum(KUL.ayir, "select stk2_satis_ihtiyac_ac($1::jsonb) r", [JSON.stringify({ kalem_id: "sk-1" })]);
  r = ih.ok ? await yazma("mamul ayırma", KUL.ayir, "stk2_tahsis_yaz", { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: ih.d.ihtiyac_id, depo_id: DM, girilen_miktar: 15 }] }) : ih;
  await asama("S-1 satış ihtiyacı + mamul ayırma 15 (üretimden gelen mamulden): mamul 18, ayrılmış 15", r, { mamulAyr: "15" });
  r = await yazma("sevk", KUL.sevk, "stk2_sevk_yaz", { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: DM, girilen_miktar: 15 }] });
  const hS = r.ok ? r.d.satirlar[0].hareket_id : null;
  await asama("S-2 sevk 15: mamul 3, ayrılmış 0, faturalanabilir 15", r, { mamul: "3", mamulAyr: "0", sevkFat: "15" });
  const satF = async (m) => {
    const on = await oturum(KUL.fsi, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "satis", satirlar: [{ stok_hareket_id: hS, miktar: m }], defter: "Genel", tarih: "2026-12-17" })]);
    return on.ok ? yazma(`satış faturası ${m}`, KUL.fsi, "stk2_satis_faturasi_yaz", { istek: ist("f"), satirlar: [{ stok_hareket_id: hS, miktar: m }], onizleme_iz: on.d.iz, defter: "Genel", tarih: "2026-12-17" }) : on;
  };
  const sf1 = await satF(10);
  await asama("S-3 satış faturası kısmi 10 çift KESİN (2.500 + %10 = 2.750): faturalanabilir 5, müşteri 2.750", sf1, { sevkFat: "5", mus: "2750" });
  const sf2 = await satF(5);
  const SF2 = sf2.ok ? sf2.d.fatura_id : null;
  await asama("S-4 kalan 5 çift faturası (1.375): faturalanabilir 0, müşteri 4.125", sf2, { sevkFat: "0", mus: "4125" });
  const sf3 = await oturum(KUL.fsi, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "satis", satirlar: [{ stok_hareket_id: hS, miktar: 1 }], defter: "Genel" })]);
  ok("S-5 kalan aşımı: 1 çift daha faturalanamaz (M2505)", !sf3.ok && sf3.kod === "M2505", sonuc(sf3));

  // ════════ M: CARİ + KASA (uygulamanın kasalı para fişi yolu; eski-yol-yuk.json odeme şablonu — 078 paraFisiYuku biçimi) ════════
  const paraFis = (tur, onek, cariId, yon, kasaYon, tutar) => {
    const y = JSON.parse(JSON.stringify(YUK.odeme));
    const i = ist(onek);
    y.istek = i;
    Object.assign(y.fis, { tur, onek, cariId, tutar, tarih: "2026-12-17", aciklama: `E-8 ${tur}`, kullanici: "Muhasebe" });
    const s = y.cari.satirlar[0];
    Object.assign(s, { id: `hrk-${i}`, cari_id: cariId, tarih: "2026-12-17", zaman: "2026-12-17T10:00:00.000Z", yon, tutar, aciklama: `E-8 ${tur}` });
    Object.assign(s.ek, { islemTipi: tur, muhasebeBagId: `mhbag-${i}`, kullanici: "Muhasebe", hesapTutar: tutar });
    const k = y.kasa.hareketler[0];
    k.id = `mhrk-${i}`;
    Object.assign(k.veri, { id: k.id, tarih: "2026-12-17", yon: kasaYon, tutar, cariId, muhasebeBagId: `mhbag-${i}`, aciklama: `E-8 ${tur}` });
    return y;
  };
  r = await yazma("tahsilat", KUL.muh, "fis_kes", paraFis("Tahsilat", "TH", "c-mus", "Alacak", "Giriş", 4125));
  await asama("M-1 tahsilat 4.125 kasaya: müşteri 0, kasa 4.125", r, { mus: "0", kasa: "4125" });
  r = await yazma("ödeme", KUL.muh, "fis_kes", paraFis("Ödeme", "ÖD", "c-ted", "Borç", "Çıkış", 4000));
  await asama("M-2 tedarikçiye ödeme 4.000 kasadan: tedarikçi −2.000, kasa 125", r, { ted: "-2000", kasa: "125" });

  // ════════ G: SATIŞ DÜZELTMESİ + FİZİKSEL İADE ════════
  const yuk = { fatura_id: SF2, kip: "kismi", belge_tarihi: "2026-12-17", gerekce: "2 çift kusurlu döndü", fiziksel_iade: true,
    satirlar: [{ satir_no: 1, miktar: 2, iade_depo_id: DM }] };
  const don = await oturum(KUL.fsi, "select stk2_fatura_duzeltme_onizle($1::jsonb) r", [JSON.stringify(yuk)]);
  const dh = don.ok ? await yazma("düzeltme hazırla", KUL.fsi, "stk2_fatura_duzeltme_hazirla", { istek: ist("dh"), ...yuk, onizleme_iz: don.d.iz }) : don;
  const dOn = dh.ok ? await yazma("düzeltme onay", KUL.fsi, "stk2_fatura_duzeltme_onayla", { istek: ist("do"), duzeltme_id: dh.d.duzeltme_id }) : dh;
  const net = await satir("select trim_scale(sum(net_miktar))::text m from stk2_fatura_net_v f join stk2_fatura x on x.id = f.fatura_id where x.tur = 'satis'");
  await asama("G-1 satış düzeltmesi 2 çift + birlikte fiziksel iade: mamul 5, müşteri −550 (alacaklı), net faturalanan 13, faturalanabilir 0 (iade edilen yeniden faturalanmaz)",
    dOn, { mamul: "5", mus: "-550" }, net.m === "13");

  // ════════ T: TEKRAR GÖNDERİM ════════
  const say = async () => satir(`select (select count(*) from stk2_hareket)::int har, (select count(*) from stk2_fis)::int fis, (select count(*) from stk_fis)::int sfis,
    (select count(*) from car_hareket)::int car, (select count(*) from kas_hareket)::int kas, (select count(*) from stk2_fatura)::int fat,
    (select count(*) from stk2_s3_bag)::int bag, (select count(*) from stk2_atama)::int ata, (select count(*) from stk2_istek)::int istek, (select count(*) from stk2_tahsis_kaynak_bag)::int tbag,
    (select count(*) from stk2_fatura_duzeltme)::int duz, (select count(*) from stk2_fatura_iade)::int iade, (select count(*) from stk2_ihtiyac)::int ihy`);
  const s0 = await say(), d0 = await durum();
  const tekrar = [];
  for (const y of YAZILAN) { const t = await oturum(y.e, `select ${y.fn}($1::jsonb) r`, [JSON.stringify(y.yuk)]); tekrar.push(`${y.ad}:${t.ok ? "ok" : `${t.kod}`}`); }
  const s1 = await say(), d1 = await durum();
  const kotu = tekrar.filter((x) => !x.endsWith(":ok"));
  ok(`T-1 ${YAZILAN.length} yazma aynı istekle yeniden gönderildi: hepsi önceki sonucu döndürdü, hiçbir tabloda yeni satır yok, durum aynı`,
    YAZILAN.length >= 18 && !kotu.length && JSON.stringify(s0) === JSON.stringify(s1) && JSON.stringify(d0) === JSON.stringify(d1),
    `${kotu.join(" ") || "ret yok"} · ${JSON.stringify(s0)}${JSON.stringify(s0) === JSON.stringify(s1) ? "" : " → " + JSON.stringify(s1)}`);

  // ════════ D: DENETİM GÖRÜNÜMLERİ ════════
  // Sayılı görünümler (kod, sayi) + ihlal başına satır veren görünümler (kural, kimlik, ayrinti: a4h / a4d / mali).
  const gor = ["stk2_denetim_v", "stk2_a2_denetim_v", "stk2_a3_denetim_v", "stk2_a5_denetim_v", "stk2_s3_denetim_v", "stk2_m8_denetim_v", "stk2_m9_denetim_v"];
  const gorS = ["stk2_a4h_denetim_v", "stk2_a4d_denetim_v", "stk2_mali_denetim_v"];
  const rows = (await c.query(gor.map((v) => `select '${v.replace(/^stk2_|_denetim_v$/g, "")}:' || kod k, sayi from ${v}`).join(" union all "))).rows;
  const ihlal = (await c.query(gorS.map((v) => `select '${v.replace(/^stk2_|_denetim_v$/g, "")}:' || kural || ':' || coalesce(kimlik::text, '') k from ${v}`).join(" union all "))).rows.map((y) => y.k);
  const sd = rows.filter((y) => Number(y.sayi) !== 0).map((y) => `${y.k}=${y.sayi}`);
  ok(`D-1 sonda ${gor.length} sayılı denetim görünümünün bütün kuralları 0 ve ${gorS.length} ihlal görünümünde (a4h / a4d / mali) satır yok`, rows.length > 0 && !sd.length && !ihlal.length,
    `${rows.length} kural · sıfır dışı ${sd.join(" ") || "yok"} · ihlal ${ihlal.join(" ") || "yok"}`);

  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n");
  if (!kalan && !process.env.TK_E8B_KORU) psql("postgres", `drop database if exists ${DB}`);
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); yaz(`HATA ${e.message}`); fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n"); process.exit(2); });
