// M10 — D1 SİPARİŞ → ÜRETİM AKIŞI HEDEFLİ SUNUCU SINAMASI (17 Aralık; tasarım 246, kullanıcı kararları K-1…K-4). Temiz kurulum zinciri (kur.sh)
// üstünde TEK tabanda, dar yetkili kullanıcılarla, oturumlu (PostgREST benzetimi; e8-birlesik / satinalma-planla düzeneği).
// Yalnız yerel: kendi tabanını (TK_SU_DB, varsayılan tk_su) siler ve kurar. TK_SU_SABLON=<db>: kur.sh yerine şablon kopyası (geliştirme
// koşusu; kabul koşusu taze kurulumdur). Çıktı: cikti/siparis-uretim.txt (kullanıcılar @atolye.local).
//
// ÖLÇÜLEN:
//   P  planlama (siparis_uretim_planla): D1'de emir rezervasyon bağı BOŞ + köken satırı, eski rezervasyon defteri yazılmaz, M2130 yok;
//      tekrar / farklı içerik / başka kullanıcı (M2426); eski yolun alanları reddedilir; kısmi (bölme, fiyat sunucudan); kural 7 (M2602);
//      eşlemeli kalemin bölünmesi (M2603); karışık onay ATOMİK (satın alma reddi → üretim de yok; kabul → ikisi birlikte); yetkisiz.
//   G  KR137 / KR144 / KR145 köken karşılıkları — 246'daki dört örnek (100→60, beden 40→41, kalem silme, 100→150) + bağ temizleme, emir
//      silme / adet değiştirme, sipariş iptali / silme; bağsız kalem serbest (denetim).
//   B  başlat + iş ver + Teslim Al + kaynak siparişe ayır (stk2_teslim_al_ayir): yalnız teslim yetkisi ayıramaz (hiçbir şey yazılmaz),
//      teslimden fazla (M2612) / başka kaleme (M2611) / açık ihtiyaçtan fazla (M2613) ayrılamaz — her retde teslim de yazılmaz; kısmi teslim,
//      seçim yoksa serbest, fazla üretim serbest; tekrar / başka kullanıcı; ÇİFT SAYIM YOK (köken tahsis sayılmaz).
//   Z  teslim – tahsis geri alma zinciri (ayırma dururken teslim geri alınabilir mi; önce ayırma, sonra teslim).
//   R  plan geri alma (başlamamış emir; tekrar; başlamış emir M2605; eski 174 geri alma yolu köken korumasına takılır).
//   İ  işlem izi (genel iz planlama işlevine uygulanır) + denetim görünümleri 0.
// FİKSTÜR (sunucu sahibi bağlantısıyla, BİLİNÇLİ — e8-birlesik / recete-yardim ile aynı): reçetenin ürüne yazılması + onay imzası
//   (uygulamada Ürün kartı › Reçete › Onayla) ve başlatma yükünün reçete doğrulaması (recete-yardim basCoz).
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const { receteYap, receteYaz, dogrula } = require("../model2/recete-yardim");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/siparis-uretim.txt");
const DB = process.env.TK_SU_DB || "tk_su";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const maskele = (s) => s.split(KOK).join("<kök>");
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 240);

const KUL = {
  yon: "tk-yonetici@atolye.local", plan: "tk-planlama@atolye.local", plan2: "tk-planlama-iki@atolye.local", urt: "tk-uretim-teslim@atolye.local",
  urtA: "tk-uretim-ayirma@atolye.local", ayir: "tk-ayirma@atolye.local", depo: "tk-depo@atolye.local", sil: "tk-geri-al@atolye.local",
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
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null, n: r.rowCount };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const ret = (r, kod) => !r.ok && r.kod === kod;
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
const sayi = (x) => (x === null || x === undefined ? "0" : String(Number(x)));
let no = 0;
const ist = (on) => `su-${on}-${process.pid}-${++no}`;
const rpc = (e, fn, yuk) => oturum(e, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]);

// İstemcinin plan hesabıyla (078 uretimPlaniKur) aynı biçimde emir satırı — numara yer tutucu, rezervasyon bağı YOK (D1).
const emir = (yer, id, adet, beden = "40") => ({ id, siparis_no: yer, takip_kodu: yer, urun_id: "u-mamul", renk: "Siyah", model: "Sınama Ayakkabı", adet,
  beden_miktarlari: [{ beden, miktar: adet }], asama: "Planlandı", stoga_eklendi_mi: false, proses_ilerleme: [], not_metni: "Kaynak: SS-1",
  olusturuldu: "2026-12-17T09:00:00.000Z", ek: { beden: `${beden} · ${adet}` } });
const once = (id, miktar) => ({ id, miktar, karsilanan: 0, referansNo: null });
const bag = (id, miktar, yer) => ({ id, siparis_id: "ss-1", miktar, planlama: { tip: "Üretim", referansNo: yer } });
const planYuk = (istek, kalemOnce, kalemSatirlari, uretim, ek = {}) => ({ istek, siparisId: "ss-1", noTaban: "0", kalemOnce, kalemSatirlari, kalemKaynak: {}, uretim, ...ek });

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# M10 D1 sipariş → üretim akışı — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_SU_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_SU_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ════════ H: HAZIRLIK ════════
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  const planYetki = { uretim: { goruntuleme: true, kaydetme: true, silme: true }, siparis: { goruntuleme: true, kaydetme: true } };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-plan", kullaniciAdi: "Planlama", eposta: KUL.plan, rol: "Personel", yetkiler: planYetki },
    { id: "u-plan2", kullaniciAdi: "PlanlamaIki", eposta: KUL.plan2, rol: "Personel", yetkiler: planYetki },
    { id: "u-urt", kullaniciAdi: "UretimTeslim", eposta: KUL.urt, rol: "Personel",
      yetkiler: { uretim: { goruntuleme: true, uretim_baslat: true, malzeme_ver: true, teslim_al: true }, stok: { goruntuleme: true } } },
    { id: "u-urtA", kullaniciAdi: "UretimAyirma", eposta: KUL.urtA, rol: "Personel",
      yetkiler: { uretim: { goruntuleme: true, uretim_baslat: true, malzeme_ver: true, teslim_al: true }, stok: { goruntuleme: true, ayirma: true } } },
    { id: "u-ayir", kullaniciAdi: "Ayirma", eposta: KUL.ayir, rol: "Personel", yetkiler: { stok: { goruntuleme: true, ayirma: true } } },
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true } } },
    { id: "u-sil", kullaniciAdi: "GeriAl", eposta: KUL.sil, rol: "Personel",
      yetkiler: { uretim: { goruntuleme: true, teslim_al: true }, stok: { goruntuleme: true, silme: true, ayirma: true } } }])]);
  await adim("renk/beden/proses", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-41", ad: "41", tip: "Beden" }, { id: "b-std", ad: "STD", tip: "Beden" }],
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
  const DM2 = (await adim("depo mamul iki", KUL.yon, "select stk2_depo_ekle('Mamul Depo İki') id")).d;
  const BCF = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  const BM = (await adim("birim metre", KUL.yon, "select stk2_birim_ekle('Metre', 'mt') id")).d;
  await adim("stok ayarı mamul", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, DM]);
  await adim("stok ayarı deri", KUL.yon, "select stk2_urun_stok_ayar('u-deri', $1, $2, 2, null)", [BM, DH]);
  await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, ek) values ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', '{}'::jsonb),
    ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb), ('c-usta', 'Sınama Usta', 'Personel', '{}'::jsonb)`);
  await adim("sipariş", KUL.yon, "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı')");
  const kimlik = { stk2: { varyant_id: VM, birim_id: BCF } };
  const kal = (id, miktar, sira, ek = null) => ({ id, siparis_id: "ss-1", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar,
    birim: "Çift", fiyat: 250, para_birimi: "TRY", sira, ek });
  await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-1", 10, 0, kimlik), kal("sk-g", 100, 1), kal("sk-k", 30, 2), kal("sk-7", 5, 3, kimlik), kal("sk-8", 6, 4, kimlik), kal("sk-m", 8, 5), kal("sk-s", 4, 6),
    kal("sk-serbest", 5, 7)] } })]);
  await adim("deri girişi 100 m", KUL.depo, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VD, depo_id: DH, girilen_miktar: 100 }] })]);
  await adim("mamul girişi 3 + 5 (Depo İki)", KUL.depo, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VM, depo_id: DM2, girilen_miktar: 8 }] })]);
  // Reçete (fikstür): 2 m deri / çift, tek proses Dikim; onay imzası (uygulamada Ürün kartı › Reçete › Onayla).
  try {
    await receteYaz(c, "u-mamul", await receteYap(c, { urun: "u-mamul", adet: 1, adimlar: [{ sira: 1, proses_id: "prs-dikim" }], ihtiyaclar: [{ adim_sira: 1, varyant_id: VD, girilen_miktar: 2 }] }));
    // Reçete satırı mamulün rengine bağlı (KR142: "reçetede Siyah rengine bağlı satır" — uygulamada reçete ekranı mamul rengini yazar).
    await c.query(`update urunler set recete = (select jsonb_agg(x || '{"mamulRenk": "Siyah", "mamulRenkId": "r-siyah"}'::jsonb) from jsonb_array_elements(recete) x),
      ek = coalesce(ek, '{}'::jsonb) || jsonb_build_object('receteOnay', jsonb_build_object('imza', 'su-onay-1')) where id = 'u-mamul'`);
    hz.push("reçete:ok");
  } catch (e) { hz.push(`reçete:${e.code} ${kisa(e.message)}`); }
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  ok("H-0 hazırlık: 7 dar kullanıcı, mamul + hammadde, üç depo, satış siparişi SS-1 (8 kalem), deri 100 m, Depo İki'de mamul 8, onaylı reçete",
    !hzKotu.length && VM && VD, hzKotu.join(" · "));

  const sayim = async () => satir(`select (select count(*)::int from uretim) ur, (select count(*)::int from stk2_uretim_koken) kk, (select count(*)::int from stok_rezervasyonlari) rez,
    (select count(*)::int from siparisler where tip = 'Alış') als, (select count(*)::int from siparis_kalemleri) kal, (select count(*)::int from stk2_fis) fis,
    (select count(*)::int from stk2_istek) ist, (select count(*)::int from stk2_tahsis_bakiye where miktar <> 0) tah`);
  const kalemH = (id) => satir("select miktar::text m, planlama, beden, trim_scale(fiyat)::text f from siparis_kalemleri where id = $1", [id]);

  // ════════ P: PLANLAMA ════════
  const I1 = ist("plan");
  const Y1 = planYuk(I1, [once("sk-1", 10)], [bag("sk-1", 10, "«URT1»")], [emir("«URT1»", "ur-1", 10)]);
  let r = await rpc(KUL.plan, "siparis_uretim_planla", Y1);
  const U1 = await satir("select siparis_no, rezervasyon_siparis_id rez, adet::text adet, asama from uretim where id = 'ur-1'");
  const K1 = await satir("select uretim_id, siparis_id, miktar::text m, kullanici from stk2_uretim_koken where kalem_id = 'sk-1' and not iptal");
  const k1 = await kalemH("sk-1");
  ok("P-1 D1 planlama kabul: emir 10 açıldı, rezervasyon bağı BOŞ (M2130 yok), köken satırı (ur-1 ← sk-1, 10, sahibi planlayan), kalem bağı gerçek numarayla, eski rezervasyon defterine satır YOK",
    r.ok && U1.rez === null && U1.adet === "10" && U1.asama === "Planlandı" && K1.uretim_id === "ur-1" && K1.m === "10" && K1.kullanici === sub(KUL.plan)
      && k1.planlama && k1.planlama.tip === "Üretim" && k1.planlama.referansNo === U1.siparis_no && /^\d+$/.test(U1.siparis_no || "")
      && (await deger("select count(*)::int from stok_rezervasyonlari")) === 0 && r.d && r.d.numaralar && r.d.numaralar["«URT1»"] === U1.siparis_no,
    `${sonuc(r)} · emir ${JSON.stringify(U1)} · köken ${JSON.stringify(K1)} · kalem bağı ${JSON.stringify(k1.planlama)}`);
  const s1 = await sayim();
  r = await rpc(KUL.plan, "siparis_uretim_planla", Y1);
  ok("P-2 aynı istek + aynı gövde (yeniden deneme): ilk sonuç döner (zatenVar), ikinci emir / köken YOK", r.ok && r.d.zatenVar === true && JSON.stringify(await sayim()) === JSON.stringify(s1),
    `${sonuc(r)} · ${JSON.stringify(await sayim())}`);
  r = await rpc(KUL.plan, "siparis_uretim_planla", { ...Y1, noTaban: "5" });
  ok("P-3 aynı istek farklı gövde → KR132, kayıt yok", ret(r, "KR132") && JSON.stringify(await sayim()) === JSON.stringify(s1), sonuc(r));
  r = await rpc(KUL.plan2, "siparis_uretim_planla", Y1);
  ok("P-4 başka kullanıcı aynı istek kimliğiyle (aynı gövde) → M2426: sonuç dönmez, kayıt yok", ret(r, "M2426") && JSON.stringify(await sayim()) === JSON.stringify(s1), sonuc(r));
  r = await rpc(KUL.plan, "siparis_uretim_planla", planYuk(ist("plan"), [once("sk-g", 100)], [bag("sk-g", 100, "«URT1»")], [emir("«URT1»", "ur-x", 100)], { rezervasyonlar: [] }));
  const r2 = await rpc(KUL.plan, "siparis_uretim_planla", planYuk(ist("plan"), [once("sk-g", 100)], [bag("sk-g", 100, "«URT1»")], [{ ...emir("«URT1»", "ur-x", 100), rezervasyon_siparis_id: "ss-1" }]));
  ok("P-5 eski yolun alanları: `rezervasyonlar` → KR132; emirde rezervasyon bağı → KR132 (M2130'a hiç ulaşmaz), kayıt yok",
    ret(r, "KR132") && ret(r2, "KR132") && JSON.stringify(await sayim()) === JSON.stringify(s1), `${sonuc(r)} · ${sonuc(r2)}`);
  r = await rpc(KUL.urt, "siparis_uretim_planla", planYuk(ist("plan"), [once("sk-g", 100)], [bag("sk-g", 100, "«URT1»")], [emir("«URT1»", "ur-x", 100)]));
  ok("P-6 yetkisiz (üretim kaydetme / sipariş kaydetme yok) → 42501", ret(r, "42501"), sonuc(r));
  // Kısmi: 30'luk kalemin 20'si; bölünen 10'luk yeni kalem fiyatını SUNUCUDAKİ satırdan alır.
  const IK = ist("plan");
  r = await rpc(KUL.plan, "siparis_uretim_planla", { ...planYuk(IK, [once("sk-k", 30)], [bag("sk-k", 20, "«URT1»"), { id: "sk-k2", siparis_id: "ss-1", miktar: 10, planlama: null, sira: 9 }],
    [emir("«URT1»", "ur-k", 20)]), kalemKaynak: { "sk-k2": "sk-k" } });
  const kk = await kalemH("sk-k"), kk2 = await kalemH("sk-k2");
  ok("P-7 kısmi planlama (30 → 20 + bölünen 10): emir 20, köken 20; bölünen kalem bağsız, fiyatı sunucudaki satırdan (250)",
    r.ok && kk.m === "20" && kk2.m === "10" && kk2.planlama === null && kk2.f === "250" && (await deger("select miktar::text from stk2_uretim_koken where kalem_id = 'sk-k' and not iptal")) === "20",
    `${sonuc(r)} · sk-k ${kk.m} · sk-k2 ${kk2.m}/${kk2.f}`);
  // Kural 7: sk-7 (5) Depo İki'deki mamulden tamamen ayrıldı → planlanamaz.
  let y = await rpc(KUL.ayir, "stk2_satis_ihtiyac_ac", { kalem_id: "sk-7" });
  y = y.ok ? await rpc(KUL.ayir, "stk2_tahsis_yaz", { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: y.d.ihtiyac_id, depo_id: DM2, girilen_miktar: 5 }] }) : y;
  const s7 = await sayim();
  r = await rpc(KUL.plan, "siparis_uretim_planla", planYuk(ist("plan"), [once("sk-7", 5)], [bag("sk-7", 5, "«URT1»")], [emir("«URT1»", "ur-7", 5)]));
  ok("P-8 kural 7: tamamı ayrılmış kalem (5/5) üretime planlanamaz → M2602, kayıt yok (ayrılan mal ikinci kez üretilmez)",
    y.ok && ret(r, "M2602") && JSON.stringify(await sayim()) === JSON.stringify(s7), `ayırma ${sonuc(y)} · ${sonuc(r)}`);
  y = await rpc(KUL.ayir, "stk2_satis_ihtiyac_ac", { kalem_id: "sk-8" });
  r = await rpc(KUL.plan, "siparis_uretim_planla", { ...planYuk(ist("plan"), [once("sk-8", 6)], [bag("sk-8", 4, "«URT1»"), { id: "sk-8b", siparis_id: "ss-1", miktar: 2, planlama: null }],
    [emir("«URT1»", "ur-8", 4)]), kalemKaynak: { "sk-8b": "sk-8" } });
  ok("P-9 satış ihtiyacı açık (eşlenmiş) kalem BÖLÜNEREK planlanamaz → M2603 (eşleme bayatlardı); kayıt yok", y.ok && ret(r, "M2603") && JSON.stringify(await sayim()) === JSON.stringify(s7),
    `ihtiyaç ${sonuc(y)} · ${sonuc(r)}`);
  // Karışık onay ATOMİK (K-4): satın alma parçası reddedilirse üretim de yazılmaz.
  const sa = (cari) => ({ cariId: cari, alislar: [{ yer: "«ALS1»", id: "as-m" }], kalemler: [{ id: "sk-s", miktar: 4, once: { miktar: 4, karsilanan: 0 }, alis: "«ALS1»", alisKalemId: "ak-m" }] });
  r = await rpc(KUL.plan, "siparis_uretim_planla", planYuk(ist("plan"), [once("sk-m", 8)], [bag("sk-m", 8, "«URT1»")], [emir("«URT1»", "ur-m", 8)], { satinalma: sa("c-mus") }));
  ok("P-10 karışık onay, satın alma parçası reddedildi (cari tedarikçi değil → KR132): üretim emri / köken / alış siparişi HİÇBİRİ yazılmadı",
    ret(r, "KR132") && JSON.stringify(await sayim()) === JSON.stringify(s7) && !(await deger("select 1 from uretim where id = 'ur-m'")), sonuc(r));
  const IM = ist("plan");
  r = await rpc(KUL.plan, "siparis_uretim_planla", planYuk(IM, [once("sk-m", 8)], [bag("sk-m", 8, "«URT1»")], [emir("«URT1»", "ur-m", 8)], { satinalma: sa("c-ted") }));
  const ks = await kalemH("sk-s");
  ok("P-11 karışık onay kabul: üretim emri (sk-m 8) + köken + alış siparişi (sk-s 4) TEK işlemde; sonuçta ikisi de",
    r.ok && !!(await deger("select 1 from uretim where id = 'ur-m'")) && ks.planlama && ks.planlama.tip === "Satınalma" && !!(await deger("select 1 from siparisler where id = 'as-m' and tip = 'Alış'"))
      && r.d.satinalma && r.d.satinalma.numaralar && r.d.koken && r.d.koken.length === 1, `${sonuc(r)} · sk-s ${JSON.stringify(ks.planlama)}`);
  r = await rpc(KUL.plan, "siparis_uretim_planla", planYuk(IM, [once("sk-m", 8)], [bag("sk-m", 8, "«URT1»")], [emir("«URT1»", "ur-m", 8)], { satinalma: sa("c-ted") }));
  ok("P-12 karışık onay yeniden deneme: kayıtlı sonuç, ikinci alış / emir yok", r.ok && r.d.zatenVar === true && (await deger("select count(*)::int from siparisler where tip = 'Alış'")) === 1, sonuc(r));
  // Sonucu bilinmeyen gönderimden sonra kullanıcı aynı seçimi YENİ istekle yeniden onaylarsa (istemcide ayrı belirsiz kaydı yok — 078 seçimi):
  // ekranın bayat "önce" hâli (bağsız kalem) sunucudakiyle uyuşmaz → KR131; ikinci emir / köken / alış YOK.
  const s12 = await sayim();
  r = await rpc(KUL.plan, "siparis_uretim_planla", planYuk(ist("plan"), [once("sk-m", 8)], [bag("sk-m", 8, "«URT1»")], [emir("«URT1»", "ur-m2", 8)], { satinalma: { ...sa("c-ted"),
    alislar: [{ yer: "«ALS1»", id: "as-m2" }], kalemler: [{ id: "sk-s", miktar: 4, once: { miktar: 4, karsilanan: 0 }, alis: "«ALS1»", alisKalemId: "ak-m2" }] } }));
  ok("P-13 aynı seçim YENİ istek kimliğiyle (sonuç bilinmeden yeniden onay): KR131 — ikinci emir / köken / alış YOK", ret(r, "KR131") && JSON.stringify(await sayim()) === JSON.stringify(s12), sonuc(r));

  // ════════ G: KÖKEN KORUMALARI (246'daki dört örnek + bağ / emir / sipariş) ════════
  r = await rpc(KUL.plan, "siparis_uretim_planla", planYuk(ist("plan"), [once("sk-g", 100)], [bag("sk-g", 100, "«URT1»")], [emir("«URT1»", "ur-g", 100)]));
  ok("G-0 sk-g 100 çift planlandı (ur-g)", r.ok, sonuc(r));
  const gH = await satir("select * from siparis_kalemleri where id = 'sk-g'");
  const altYaz = (deg) => oturum(KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ ...gH, ...deg }] } })]);
  const gAyni = async () => { const x = await kalemH("sk-g"); return x.m === "100" && x.beden === "40" && x.planlama && x.planlama.tip === "Üretim"; };
  r = await altYaz({ miktar: 60 });
  ok("G-1 örnek 1: planlı kalem 100 → 60 (40 fazla üretim olurdu) → KR144, kalem aynı", ret(r, "KR144") && (await gAyni()), sonuc(r));
  r = await altYaz({ beden: "41" });
  ok("G-2 örnek 2: beden 40 → 41 (emir 40 üretirken talep 41) → KR144, kalem aynı", ret(r, "KR144") && (await gAyni()), sonuc(r));
  // Kalem silme yolları: (a) REST doğrudan silme oturumlu kullanıcıya zaten kapalı (tablo hakkı yok — bu korumanın işi değil); (b) uygulamanın
  // silme yolu fis_bag_coz {sil: true} (kalemleri ve siparişi siler); (c) oturumlu bağlamda çalışan herhangi bir sunucu yolu (sunucu sahibi
  // bağlantısı + jwt) — tetikleyicinin kendisi.
  const ra = await oturum(KUL.yon, "delete from siparis_kalemleri where id = 'sk-g'");
  const rb = await oturum(KUL.yon, "select fis_bag_coz($1::jsonb) r", [JSON.stringify({ siparisId: "ss-1", siparisNo: "SS-1", sil: true })]);
  await c.query("begin");
  const rc = await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", email: KUL.yon, sub: sub(KUL.yon) }), JSON.stringify({ "x-atolye-surum": SURUM })])
    .then(() => c.query("delete from siparis_kalemleri where id = 'sk-g'")).then(() => ({ ok: true }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
  await c.query("rollback");
  ok("G-3 örnek 3: planlı kalemi silme (sahipsiz emir kalırdı) — REST silme hakkı yok (42501); uygulamanın silme yolu (fis_bag_coz sil) KR137 / M2608; oturumlu sunucu yolunda tetikleyici KR137; kalem duruyor",
    ret(ra, "42501") && (ret(rb, "KR137") || ret(rb, "M2608")) && ret(rc, "KR137") && (await gAyni()), `${sonuc(ra)} · ${sonuc(rb).slice(0, 60)} · ${sonuc(rc)}`);
  r = await altYaz({ miktar: 150 });
  ok("G-4 örnek 4: 100 → 150 (50 planlanmamış talep) → KR144, kalem aynı", ret(r, "KR144") && (await gAyni()), sonuc(r));
  r = await altYaz({ planlama: null });
  ok("G-5 bağ temizleme (kalem yeniden planlanıp aynı talep için ikinci emir açılırdı) → KR145", ret(r, "KR145") && (await gAyni()), sonuc(r));
  r = await oturum(KUL.yon, "select uretim_sil($1::jsonb) r", [JSON.stringify({ id: "ur-g", sebep: "deneme" })]);
  ok("G-6 sipariş planından açılan emri eski silme yoluyla silmek → M2607, emir duruyor", ret(r, "M2607") && !!(await deger("select 1 from uretim where id = 'ur-g'")), sonuc(r));
  r = await oturum(KUL.yon, "update uretim set adet = 60 where id = 'ur-g'");
  ok("G-7 emir adedini değiştirmek (talep ile emir ayrışır) → KR144", ret(r, "KR144") && (await deger("select adet::text from uretim where id = 'ur-g'")) === "100", sonuc(r));
  // Uygulamanın iptal yolu (087 siparisKapat → fis_bag_coz {sil: false}) + sunucu sahibi bağlantısıyla doğrudan güncelleme / silme (tetikleyici).
  r = await oturum(KUL.yon, "select fis_bag_coz($1::jsonb) r", [JSON.stringify({ siparisId: "ss-1", siparisNo: "SS-1", sil: false })]);
  const r3 = await c.query("update siparisler set durum = 'İptal' where id = 'ss-1'").then(() => ({ ok: true }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
  const r3b = await c.query("delete from siparisler where id = 'ss-1'").then(() => ({ ok: true }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
  ok("G-8 aktif kökeni olan sipariş iptal edilemez / silinemez → M2608 (önce planı geri alın): uygulama iptal yolu, doğrudan güncelleme ve silme",
    ret(r, "M2608") && ret(r3, "M2608") && ret(r3b, "M2608")
    && (await deger("select durum from siparisler where id = 'ss-1'")) === "Onaylandı", `${sonuc(r)} · ${sonuc(r3)} · ${sonuc(r3b)}`);
  const fH = await satir("select * from siparis_kalemleri where id = 'sk-serbest'");
  r = await oturum(KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ ...fH, miktar: 6 }] } })]);
  ok("G-9 denetim: bağsız kalem serbestçe değişir (5 → 6)", r.ok && (await kalemH("sk-serbest")).m === "6", sonuc(r));
  r = await oturum(KUL.yon, "insert into uretim (id, siparis_no, urun_id, adet, renk) values ('ur-bagsiz', '99001', 'u-mamul', 7, 'Siyah') returning id");
  yaz(`GÖZLEM G-10 D1'de bağsız üretim emri REST ile doğrudan eklenebiliyor mu (246 §8 ölçülmemiş risk): ${sonuc(r)} — bağsız emir sipariş talebine bağlanmadığından köken korumalarına girmez; plan yolunu atlayamaz (köken yalnız sunucu işleviyle yazılır, tabloya istemci hakkı yok)`);
  r = await oturum(KUL.yon, "insert into stk2_uretim_koken (uretim_id, kalem_id, siparis_id, miktar, istek) values ('ur-bagsiz', 'sk-serbest', 'ss-1', 6, 'x')");
  const r4 = await oturum(KUL.yon, "select count(*) from stk2_uretim_koken");
  ok("G-11 köken tablosuna istemci yazamaz / doğrudan okuyamaz (42501); okuma yalnız görünümden", ret(r, "42501") && ret(r4, "42501")
    && (await oturum(KUL.plan, "select count(*)::int from stk2_uretim_koken_v")).ok, `${sonuc(r)} · ${sonuc(r4)}`);

  // ════════ B: BAŞLAT + İŞ VER + TESLİM AL + KAYNAK SİPARİŞE AYIR ════════
  // Başlatma yükü: reçete doğrulaması (fikstür yardımcısı, yönetim bağlantısı) + sunucunun ihtiyaç hesabı izi (recete-yardim basCoz ile aynı;
  // basCoz reçeteyi mamul rengi boş yeniden yazdığından burada kullanılmaz — emir Siyah).
  const dg = await dogrula(c, "u-mamul");
  const hiz = (await c.query("select stk2_recete_ihtiyac($1) h", ["ur-1"])).rows[0].h;
  const bas = { istek: ist("bas"), uretim_id: "ur-1", hesap_iz: hiz && hiz.hesap_iz };
  if (!dg.ok) yaz(`BİLGİ reçete doğrulama: ${kisa(JSON.stringify(dg.s || dg))}`);
  r = await rpc(KUL.urtA, "stk2_uretim_baslat", bas);
  ok("B-0 köken bağlı emir (rezervasyon bağı boş) yeni modelde BAŞLATILIR (K-A3-3)", r.ok, sonuc(r));
  const ADIM = await deger("select id from stk2_uretim_adim where uretim_id = 'ur-1' order by sira limit 1");
  const IH = await deger("select ihtiyac_id from stk2_uretim_ihtiyac_v where uretim_id = 'ur-1'");
  y = await rpc(KUL.urtA, "stk2_tahsis_yaz", { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: IH, depo_id: DH, girilen_miktar: 20 }] });
  r = y.ok ? await rpc(KUL.urtA, "stk2_is_ver", { istek: ist("ver"), adim_id: ADIM, personel_id: "c-usta", adet: 10, satirlar: [{ ihtiyac_id: IH, depo_id: DH, girilen_miktar: 20 }] }) : y;
  const AT = r.ok ? (r.d.atama_id || await deger("select id from stk2_atama where adim_id = $1 limit 1", [ADIM])) : null;
  ok("B-1 malzeme ayırma 20 m + ustaya 10 çiftlik iş", r.ok && !!AT, sonuc(r));
  // sk-1'in 3'ü Depo İki'deki mamulden önceden ayrıldı (açık ihtiyaç 7) — köken tahsis sayılmaz: ayrılan yalnız 3.
  y = await rpc(KUL.ayir, "stk2_satis_ihtiyac_ac", { kalem_id: "sk-1" });
  const IHS = y.ok ? y.d.ihtiyac_id : null;
  y = y.ok ? await rpc(KUL.ayir, "stk2_tahsis_yaz", { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: IHS, depo_id: DM2, girilen_miktar: 3 }] }) : y;
  const ihS = async () => { const x = await satir("select trim_scale(miktar)::text m, trim_scale(ayrilan)::text a, trim_scale(eksik)::text e from stk2_ihtiyac_v where id = $1", [IHS || ""]); return `${x.m}/${x.a}/${x.e}`; };
  ok("B-2 satış ihtiyacı sk-1: 10 / ayrılan 3 / eksik 7 — planlanmış üretim (köken 10) ayrılmış SAYILMAZ (çift sayım yok)", y.ok && (await ihS()) === "10/3/7", `${sonuc(y)} · ${await ihS()}`);
  const durum = async () => ({
    mamul: sayi(await deger("select sum(miktar) from stk_bakiye where varyant_id = $1 and depo_id = $2", [VM, DM])),
    ayrDM: sayi(await deger("select sum(miktar) from stk2_tahsis_bakiye where varyant_id = $1 and depo_id = $2", [VM, DM])),
    ayrTop: sayi(await deger("select sum(miktar) from stk2_tahsis_bakiye where varyant_id = $1", [VM])),
    ihS: await ihS(), mam: sayi(await deger("select count(*) from stk2_fis where tur = 'MAM' and not iptal")),
    tesIst: sayi(await deger("select count(*) from stk2_istek where islem = 'teslim_al'")),
  });
  const teslim = (adet) => ({ atama_id: AT, adet, satirlar: [{ ihtiyac_id: IH, tur: "tuketim", girilen_miktar: 2 * adet }], mamul: [{ varyant_id: VM, depo_id: DM, girilen_miktar: adet }] });
  let D0 = await durum();
  r = await rpc(KUL.urt, "stk2_teslim_al_ayir", { istek: ist("ta"), teslim: teslim(6), ayir: { kalem_id: "sk-1", depo_id: DM, miktar: 6 } });
  ok("B-3 yalnız TESLİM yetkili kullanıcı \"kaynak siparişe ayır\"ı seçerse → 42501 (stok · ayirma); teslim de YAZILMADI",
    ret(r, "42501") && JSON.stringify(await durum()) === JSON.stringify(D0), `${sonuc(r)} · ${JSON.stringify(await durum())}`);
  r = await rpc(KUL.urtA, "stk2_teslim_al_ayir", { istek: ist("ta"), teslim: teslim(6), ayir: { kalem_id: "sk-1", depo_id: DM, miktar: 7 } });
  ok("B-4 teslim alınandan (6) fazla ayırma (7) → M2612; teslim de yazılmadı", ret(r, "M2612") && JSON.stringify(await durum()) === JSON.stringify(D0), sonuc(r));
  r = await rpc(KUL.urtA, "stk2_teslim_al_ayir", { istek: ist("ta"), teslim: teslim(6), ayir: { kalem_id: "sk-1", depo_id: DM2, miktar: 6 } });
  ok("B-5 mamulün girmediği depodan ayırma (Depo İki) → M2612; teslim de yazılmadı", ret(r, "M2612") && JSON.stringify(await durum()) === JSON.stringify(D0), sonuc(r));
  r = await rpc(KUL.urtA, "stk2_teslim_al_ayir", { istek: ist("ta"), teslim: teslim(6), ayir: { kalem_id: "sk-g", depo_id: DM, miktar: 6 } });
  ok("B-6 başka kaleme (emrin kökeni olmayan sk-g) ayırma → M2611; sessizce başka kaleme aktarılmaz, teslim de yazılmadı", ret(r, "M2611") && JSON.stringify(await durum()) === JSON.stringify(D0), sonuc(r));
  const TA = ist("ta");
  const YTA = { istek: TA, teslim: teslim(6), ayir: { kalem_id: "sk-1", depo_id: DM, miktar: 6 } };
  r = await rpc(KUL.urtA, "stk2_teslim_al_ayir", YTA);
  const TA_ISLEM = r.ok ? r.d.teslim.islem_id : null, TA_AYR = r.ok ? r.d.ayir.fis_id : null;
  let D = await durum();
  ok("B-7 kısmi teslim 6 + ayır 6 TEK işlemde: mamul 6, Mamul Depo'da ayrılmış 6, sk-1 10/9/1",
    r.ok && D.mamul === "6" && D.ayrDM === "6" && D.ihS === "10/9/1" && r.d.ihtiyac_id === IHS, `${sonuc(r)} · ${JSON.stringify(D)}`);
  r = await rpc(KUL.urtA, "stk2_teslim_al_ayir", YTA);
  ok("B-8 aynı istekle yeniden deneme: kayıtlı iki sonuç, ikinci teslim / ayırma yok", r.ok && r.d.zatenVar === true && JSON.stringify(await durum()) === JSON.stringify(D)
    && r.d.ayir && r.d.ayir.fis_id === TA_AYR, sonuc(r));
  r = await rpc(KUL.sil, "stk2_teslim_al_ayir", YTA);
  ok("B-9 başka kullanıcı aynı istek kimliğiyle → M2426 (kayıtlı sonuç dönmez)", ret(r, "M2426"), sonuc(r));
  r = await rpc(KUL.urtA, "stk2_teslim_al_ayir", { ...YTA, ayir: null });
  ok("B-10 aynı istek, ayırma seçimi değiştirilmiş → M2013, kayıt yok", ret(r, "M2013") && JSON.stringify(await durum()) === JSON.stringify(D), sonuc(r));
  r = await rpc(KUL.urt, "stk2_teslim_al_ayir", { istek: ist("ta"), teslim: teslim(2), ayir: null });
  D = await durum();
  ok("B-11 seçim YAPILMADAN teslim 2 (yalnız teslim yetkisi yeter): mal SERBEST stoğa girdi — mamul 8, ayrılmış 6, sk-1 10/9/1",
    r.ok && D.mamul === "8" && D.ayrDM === "6" && D.ihS === "10/9/1", `${sonuc(r)} · ${JSON.stringify(D)}`);
  D0 = D;
  r = await rpc(KUL.urtA, "stk2_teslim_al_ayir", { istek: ist("ta"), teslim: teslim(2), ayir: { kalem_id: "sk-1", depo_id: DM, miktar: 2 } });
  ok("B-12 açık ihtiyaçtan (1) fazla ayırma (2) → M2613; fazlası serbestte kalmalı — teslim de YAZILMADI", ret(r, "M2613") && JSON.stringify(await durum()) === JSON.stringify(D0), sonuc(r));
  r = await rpc(KUL.urtA, "stk2_teslim_al_ayir", { istek: ist("ta"), teslim: teslim(2), ayir: { kalem_id: "sk-1", depo_id: DM, miktar: 1 } });
  D = await durum();
  ok("B-13 son teslim 2, yalnız açık 1 ayrıldı: mamul 10, ayrılmış 7; FAZLA ÜRETİM (1 + önceki 2 = 3) serbest stokta; sk-1 10/10/0",
    r.ok && D.mamul === "10" && D.ayrDM === "7" && D.ihS === "10/10/0", `${sonuc(r)} · ${JSON.stringify(D)}`);
  const cift = await satir(`select trim_scale((select sum(miktar) from stk2_tahsis_bakiye where ihtiyac_id = $1))::text tah,
    (select count(*)::int from stk2_tahsis_bakiye t join stk2_ihtiyac i on i.id = t.ihtiyac_id where i.sahip_tur = 'satis_kalem' and i.sahip_id <> 'sk-1' and i.sahip_id <> 'sk-7' and t.miktar <> 0) baska,
    trim_scale((select miktar from stk2_uretim_koken where kalem_id = 'sk-1' and not iptal))::text koken`, [IHS]);
  ok("B-14 ÇİFT SAYIM YOK: sk-1 ihtiyacına ayrılan toplam = 10 = ihtiyaç (köken 10 ayrıca sayılmadı); başka kaleme ayırma yok",
    cift.tah === "10" && cift.baska === 0 && cift.koken === "10", JSON.stringify(cift));

  // ════════ Z: TESLİM – TAHSİS GERİ ALMA ZİNCİRİ ════════
  // B-7'nin teslimi (6) geri alınırsa Mamul Depo 10 → 4, ayrılmış 7 kalır: depo ayrılmışın altına inerdi.
  let Dz = await durum();
  r = await rpc(KUL.sil, "stk2_uretim_geri_al", { istek: ist("ga"), islem_id: TA_ISLEM });
  ok("Z-1 ayırma dururken B-7 teslimi geri alınamaz (ayrılmış mal stoktan düşerdi) — ret, durum aynı", !r.ok && JSON.stringify(await durum()) === JSON.stringify(Dz), sonuc(r));
  r = await rpc(KUL.sil, "stk2_geri_al", { istek: ist("ga"), fis_id: TA_AYR });
  Dz = await durum();
  ok("Z-2 önce B-7'nin ayırması (AYR 6) geri alındı: ayrılmış 1, sk-1 10/4/6", r.ok && Dz.ayrDM === "1" && Dz.ihS === "10/4/6", `${sonuc(r)} · ${JSON.stringify(Dz)}`);
  r = await rpc(KUL.sil, "stk2_uretim_geri_al", { istek: ist("ga"), islem_id: TA_ISLEM });
  Dz = await durum();
  ok("Z-3 sonra B-7 teslimi geri alındı: mamul 4, ayrılmış 1 (B-13'ün ayırması duruyor)", r.ok && Dz.mamul === "4" && Dz.ayrDM === "1", `${sonuc(r)} · ${JSON.stringify(Dz)}`);

  // ════════ R: PLAN GERİ ALMA ════════
  const IR = ist("pga");
  r = await rpc(KUL.plan, "siparis_uretim_plan_geri_al", { istek: IR, uretimId: "ur-k" });
  const kkR = await kalemH("sk-k");
  ok("R-1 başlamamış emrin planı geri alındı: köken iptal, emir silindi (silinen arşivinde), sk-k bağı temiz, bölünen sk-k2 duruyor",
    r.ok && !(await deger("select 1 from uretim where id = 'ur-k'")) && (await deger("select iptal from stk2_uretim_koken where uretim_id = 'ur-k'")) === true
      && kkR.planlama === null && kkR.m === "20" && (await kalemH("sk-k2")).m === "10"
      && !!(await deger("select 1 from silinen_arsiv where tablo = 'uretim' and kayit_id = 'ur-k'").catch(() => true)), `${sonuc(r)} · ${JSON.stringify(kkR)}`);
  r = await rpc(KUL.plan, "siparis_uretim_plan_geri_al", { istek: IR, uretimId: "ur-k" });
  ok("R-2 geri alma yeniden deneme: kayıtlı sonuç (zatenVar)", r.ok && r.d.zatenVar === true, sonuc(r));
  const kH = await satir("select * from siparis_kalemleri where id = 'sk-k'");
  r = await oturum(KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ ...kH, miktar: 25 }] } })]);
  ok("R-3 plan geri alınınca kalem yeniden serbest (20 → 25)", r.ok && (await kalemH("sk-k")).m === "25", sonuc(r));
  r = await rpc(KUL.plan, "siparis_uretim_plan_geri_al", { istek: ist("pga"), uretimId: "ur-1" });
  ok("R-4 başlamış emrin planı geri alınamaz → M2605 (önce üretimi geri alın)", ret(r, "M2605"), sonuc(r));
  r = await rpc(KUL.yon, "uretim_plan_geri_al", { istek: ist("eski"), id: "ur-g", uretimNo: await deger("select siparis_no from uretim where id = 'ur-g'"), kalemOnce: [], kalemSatirlari: [] });
  ok("R-5 eski (174) plan geri alma yolu köken bağlı emri silemez → M2607 (ya da 174'ün kendi reddi); emir duruyor",
    !r.ok && !!(await deger("select 1 from uretim where id = 'ur-g'")), sonuc(r));

  // ════════ İ: İZ + DENETİM ════════
  const iz = await deger("select count(*)::int from islem_izi where tablolar ? 'uretim' and tablolar ? 'siparis_kalemleri'");
  ok("İ-1 planlama genel işlem izine düştü (uretim + siparis_kalemleri aynı iz satırında)", iz >= 1, `iz satırı ${iz}`);
  const rows = (await c.query(`select 'stk2:' || kod k, sayi from stk2_denetim_v union all select 'a2:' || kod, sayi from stk2_a2_denetim_v
      union all select 'a5:' || kod, sayi from stk2_a5_denetim_v`)).rows;
  const sifirDisi = rows.filter((x) => Number(x.sayi) !== 0).map((x) => `${x.k}=${x.sayi}`);
  ok("İ-2 sonda denetim görünümleri (stk2 / a2 / a5) 0", !sifirDisi.length && rows.length > 0, `${rows.length} kural · sıfır dışı ${sifirDisi.join(" ") || "yok"}`);

  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); yaz(`HATA ${e.message}`); fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n"); process.exit(2); });
