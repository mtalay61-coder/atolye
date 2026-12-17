#!/usr/bin/env node
// M10 / K-3 TESLİM AL EKRAN SINAMASI (17 Aralık) — "kaynak siparişe ayır" seçimi, BİRLEŞİK TEMİZ KURULUM (kur.sh) + gerçek-pg-köprü + Chromium.
// Yalnız yerel; canlıya bağlanmaz. Kullanıcı (17 Aralık): "Teslim Al ekranında kaynak sipariş ve kalem gösterilsin. Kullanıcı «bu miktarı
// kaynak siparişe ayır» seçimini açıkça yapsın. Seçilirse mamul girişi ve tahsis aynı sunucu işleminde yazılsın; tahsis başarısızsa teslim de
// yazılmasın. Kısmi teslimde yalnız teslim alınan ve siparişin açık ihtiyacını aşmayan miktar ayrılabilsin. Fazla üretim serbest stokta kalsın …
// Seçim yapılmazsa malın serbest stoğa gireceği açıkça gösterilsin. … teslim yetkisi tek başına ayırma yetkisi vermesin."
// FİKSTÜR (sunucu işlevleriyle, oturumlu): ürün / depo / reçete (sunucu sahibi — recete-yardim gerekçesi), sipariş SS-1 kalem sk-1 10 çift;
// plan `siparis_uretim_planla` (planlama EKRANI K21 D-b'de ölçüldü), başlatma, malzeme ayırma + İşi Ver 10 çift. EKRAN:
//   T  Teslimci (uretim.teslim_al; stok.ayirma YOK): kaynak sipariş görünür; ayır kutusu KAPALI + yetki notu; "SERBEST stoğa girer" yazısı;
//      teslim 3 → mamul 3, ayrılmış 0 (mal serbestte).
//   A  Ayirici (uretim.teslim_al + stok.ayirma): kutu varsayılan KAPALI ("Seçilmedi … SERBEST"); işaretlenince kalem / miktar; teslimden fazla
//      (5 > 4) ekran sorunu + düğme kapalı; 4 teslim + 4 ayır TEK işlem → mamul 7, ayrılmış 4, sk-1 10/4/6; ileti "Kaynak siparişe ayrıldı".
//   S  Ayirici, sunucu reddi (ekranın ön bilgisi bayat: arada başka kullanıcı ihtiyacı doldurur) → ayırma reddi (M2613), teslim de YAZILMADI
//      (mamul / iş açık kalanı aynı).
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/su-ekran.js   (TK_SUE_SABLON=<taban>: kur.sh yerine şablon)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");
const { receteYap, receteYaz, dogrula } = require("../model2/recete-yardim");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = process.env.TK_SUE_DB || "tk_sue";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/su-ekran.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 260) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const KUL = { yon: "tk-yonetici@atolye.local", teslimci: "teslimci@atolye.local", ayirici: "ayirici@atolye.local", ayir2: "tk-ayirma@atolye.local" };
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
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti, 160)}`);
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const rpc = (e, fn, yuk) => oturum(e, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]);
let no = 0;
const ist = (on) => `sue-${on}-${process.pid}-${++no}`;
const bekle = (s, ms) => s.waitForTimeout(ms);
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 500) : ""; };

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# M10 / K-3 Teslim Al ekran sınaması — uygulama sürümü ${SURUM}; ekran src/159-stk2-teslim.jsx; taban: birleşik temiz kurulum (kur.sh)`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_SUE_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_SUE_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ── HAZIRLIK ──
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  const uretimTeslim = { goruntuleme: true, uretim_baslat: true, malzeme_ver: true, teslim_al: true };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-teslimci", kullaniciAdi: "Teslimci", eposta: KUL.teslimci, rol: "Personel", yetkiler: { uretim: uretimTeslim, stok: { goruntuleme: true } } },
    { id: "u-ayirici", kullaniciAdi: "Ayirici", eposta: KUL.ayirici, rol: "Personel", yetkiler: { uretim: uretimTeslim, stok: { goruntuleme: true, ayirma: true } } },
    { id: "u-ayir2", kullaniciAdi: "AyirmaIki", eposta: KUL.ayir2, rol: "Personel", yetkiler: { stok: { goruntuleme: true, ayirma: true } } }])]);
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
  await adim("cariler", KUL.yon, "insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb), ('c-usta', 'Sınama Usta', 'Personel', '{}'::jsonb)");
  await adim("sipariş", KUL.yon, "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı')");
  await adim("kalem", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ id: "sk-1", siparis_id: "ss-1", urun_id: "u-mamul",
    urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar: 10, birim: "Çift", fiyat: 250, para_birimi: "TRY", sira: 0, ek: { stk2: { varyant_id: VM, birim_id: BCF } } }] } })]);
  await adim("deri girişi", KUL.yon, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VD, depo_id: DH, girilen_miktar: 100 }] })]);
  try {
    await receteYaz(c, "u-mamul", await receteYap(c, { urun: "u-mamul", adet: 1, adimlar: [{ sira: 1, proses_id: "prs-dikim" }], ihtiyaclar: [{ adim_sira: 1, varyant_id: VD, girilen_miktar: 2 }] }));
    await c.query(`update urunler set recete = (select jsonb_agg(x || '{"mamulRenk": "Siyah", "mamulRenkId": "r-siyah"}'::jsonb) from jsonb_array_elements(recete) x),
      ek = coalesce(ek, '{}'::jsonb) || jsonb_build_object('receteOnay', jsonb_build_object('imza', 'sue-onay-1')) where id = 'u-mamul'`);
    const dg = await dogrula(c, "u-mamul");
    hz.push(`reçete:${dg.ok === false ? "doğrulanamadı" : "ok"}`);
  } catch (e) { hz.push(`reçete:${e.code} ${kisa(e.message)}`); }
  // Plan (sunucu işlevi; ekranı K21 D-b'de ölçüldü) → başlat → malzeme ayır + İşi Ver 10.
  const emir = { id: "ur-1", siparis_no: "«URT1»", takip_kodu: "«URT1»", urun_id: "u-mamul", renk: "Siyah", model: "Sınama Ayakkabı", adet: 10,
    beden_miktarlari: [{ beden: "40", miktar: 10 }], asama: "Planlandı", stoga_eklendi_mi: false, proses_ilerleme: [], not_metni: "Kaynak: SS-1",
    olusturuldu: "2026-12-17T09:00:00.000Z", ek: { beden: "40 · 10" } };
  await adim("plan", KUL.yon, "select siparis_uretim_planla($1::jsonb) r", [JSON.stringify({ istek: ist("plan"), siparisId: "ss-1", noTaban: "0",
    kalemOnce: [{ id: "sk-1", miktar: 10, karsilanan: 0, referansNo: null }], kalemSatirlari: [{ id: "sk-1", siparis_id: "ss-1", miktar: 10, planlama: { tip: "Üretim", referansNo: "«URT1»" } }],
    kalemKaynak: {}, uretim: [emir] })]);
  const hiz = (await c.query("select stk2_recete_ihtiyac($1) h", ["ur-1"])).rows[0].h;
  await adim("başlat", KUL.yon, "select stk2_uretim_baslat($1::jsonb) r", [JSON.stringify({ istek: ist("bas"), uretim_id: "ur-1", hesap_iz: hiz && hiz.hesap_iz })]);
  const ADIM = await deger("select id from stk2_uretim_adim where uretim_id = 'ur-1' order by sira limit 1");
  const IH = await deger("select ihtiyac_id from stk2_uretim_ihtiyac_v where uretim_id = 'ur-1'");
  await adim("malzeme ayır", KUL.yon, "select stk2_tahsis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: IH, depo_id: DH, girilen_miktar: 20 }] })]);
  await adim("işi ver", KUL.yon, "select stk2_is_ver($1::jsonb) r", [JSON.stringify({ istek: ist("ver"), adim_id: ADIM, personel_id: "c-usta", adet: 10, satirlar: [{ ihtiyac_id: IH, depo_id: DH, girilen_miktar: 20 }] })]);
  const AT = await deger("select id from stk2_atama where adim_id = $1 limit 1", [ADIM || ""]);
  const UNO = await deger("select siparis_no from uretim where id = 'ur-1'");
  const kotu = hz.filter((x) => !x.endsWith(":ok"));
  ok("H-0 hazırlık: iki dar kullanıcı, SS-1 sk-1 10, plan (köken), başlatma, İşi Ver 10", !kotu.length && !!AT, kotu.join(" · ") || `${hz.length} adım · emir ${UNO}`);

  const durum = async () => ({
    mamul: String(Number(await deger("select coalesce(sum(miktar), 0) from stk_bakiye where varyant_id = $1 and depo_id = $2", [VM, DM]))),
    ayr: String(Number(await deger("select coalesce(sum(miktar), 0) from stk2_tahsis_bakiye where varyant_id = $1 and depo_id = $2", [VM, DM]))),
    ih: (await deger("select trim_scale(miktar)::text || '/' || trim_scale(ayrilan)::text || '/' || trim_scale(eksik)::text from stk2_ihtiyac_v where sahip_tur = 'satis_kalem' and sahip_id = 'sk-1' and not iptal")) || "-",
    acik: String(Number(await deger("select acik_kalan from stk2_atama_v where atama_id = $1", [AT]))),
  });
  const durumMetni = (d) => `mamul ${d.mamul} · ayrılmış ${d.ayr} · sk-1 ${d.ih} · iş açık ${d.acik}`;

  // Ekranı aç → Teslim Al → üretimi ve işi seç; sağlam + depo gir.
  const ac = async (kullanici) => {
    const e = await ekranAc(DB, { kullanici, adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
    s.on("dialog", (d) => d.accept());
    for (let i = 0; i < 25 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
    await O.modulAc(s, "Stok (yeni model)");
    await s.waitForSelector("[data-stk2-modul]", { timeout: 15000 }); await bekle(s, 1500);
    await s.locator('[data-stk2-sekme="teslim"]').click(); await bekle(s, 1500);
    await s.locator('[data-stk2-teslim-uretim="ur-1"] [data-stk2="teslim-uretim-sec"]').click(); await bekle(s, 2000);
    return e;
  };
  // İş seçim düğmesi aç / kapa çalışır: form zaten açıksa (başarılı teslimden sonra seçim durur) yeniden tıklanmaz.
  const isSec = async (s) => {
    if (await s.locator(`[data-stk2-teslim-form="${AT}"]`).count()) return;
    await s.locator(`[data-stk2-teslim-is="${AT}"] [data-stk2="teslim-is-sec"]`).click(); await bekle(s, 2000);
  };
  const formDoldur = async (s, saglam) => {
    await s.locator('[data-stk2-teslim-saglam="b-40"]').fill(String(saglam));
    await s.locator('[data-stk2-teslim-mamul-depo="b-40"]').selectOption(DM); await bekle(s, 2500);   // tüketim önizlemesi
  };
  const attr = async (s, sec, ad) => ((await s.locator(sec).count()) ? s.locator(sec).first().getAttribute(ad) : null);
  const gonderAcik = async (s) => !(await s.locator('[data-stk2="teslim-gonder"]').first().isDisabled());

  // ── T: Teslimci (ayırma yetkisi YOK) ──
  let e = await ac("Teslimci"); let s = e.sayfa;
  const kokenT = await attr(s, "[data-stk2-teslim-koken]", "data-stk2-teslim-koken");
  const kokenMetin = kisa(await s.locator("[data-stk2-teslim-koken]").first().innerText().catch(() => ""));
  ok("T-1 Teslim Al: emrin kaynak siparişi ve kalemi görünür (SS-1 · sk-1 · planlanan 10; 'ayırma değildir' notu)",
    kokenT === "sk-1" && /SS-1/.test(kokenMetin) && /planlanan 10/.test(kokenMetin) && /ayırma değildir/.test(kokenMetin), `${kokenT} · ${kokenMetin}`);
  await isSec(s); await formDoldur(s, 3);
  const bolT = await attr(s, "[data-stk2-teslim-ayir-bolum]", "data-stk2-teslim-ayir-bolum");
  const kutuKapali = (await s.locator('[data-stk2-teslim-ayir="1"]').count()) ? await s.locator('[data-stk2-teslim-ayir="1"]').isDisabled() : null;
  const serbestT = kisa(await s.locator('[data-stk2-teslim-serbest="secilmedi"]').innerText().catch(() => ""));
  ok("T-2 ayırma yetkisi yok: kutu KAPALI + yetki notu; 'SERBEST stoğa girer' açıkça yazılı",
    bolT === "secilmedi" && kutuKapali === true && (await s.locator('[data-stk2-teslim-ayir-yetki="yok"]').count()) === 1 && /SERBEST stoğa/.test(serbestT), `${bolT} · kapalı ${kutuKapali} · ${serbestT}`);
  const d0 = await durum();
  await s.locator('[data-stk2="teslim-gonder"]').first().click(); await bekle(s, 3000);
  const ilT = await ileti(s); const d1 = await durum();
  ok("T-3 teslim 3 (ayırmasız): mamul 3 serbest, ayrılmış 0; ileti 'Mamul SERBEST stoğa girdi'", d1.mamul === "3" && d1.ayr === "0" && d1.acik === "7" && /SERBEST stoğa girdi/.test(ilT),
    `${durumMetni(d0)} → ${durumMetni(d1)} · ${ilT}`);
  ok("T-4 sayfa hatası yok (Teslimci)", !e.hatalar.length, e.hatalar.join(" | "));
  await e.tarayici.close();

  // ── A: Ayirici (teslim + ayırma) ──
  e = await ac("Ayirici"); s = e.sayfa;
  await isSec(s); await formDoldur(s, 4);
  const bolA = await attr(s, "[data-stk2-teslim-ayir-bolum]", "data-stk2-teslim-ayir-bolum");
  const kutuA = await s.locator('[data-stk2-teslim-ayir="1"]');
  ok("A-1 ayırma yetkili: kutu AÇILABİLİR ama varsayılan İŞARETSİZ; 'Seçilmedi … SERBEST stoğa girer' yazılı",
    bolA === "secilmedi" && !(await kutuA.isDisabled()) && !(await kutuA.isChecked()) && (await s.locator('[data-stk2-teslim-serbest="secilmedi"]').count()) === 1, `${bolA}`);
  await kutuA.check(); await bekle(s, 600);
  const sinir = await attr(s, "[data-stk2-teslim-ayir-sinir]", "data-stk2-teslim-ayir-sinir");
  await s.locator('[data-stk2-teslim-ayir-miktar="1"]').fill("5"); await bekle(s, 500);
  const sorunMetni = kisa(await s.locator("[data-stk2-teslim-form]").innerText().catch(() => ""), 4000);
  ok("A-2 teslimden fazla ayırma (5 > bu teslimde giren 4): ekran sorunu + gönder KAPALI", /ayrılacak \(5\) bu teslimde seçilen depoya giren mamulü \(4\) aşıyor/.test(sorunMetni) && !(await gonderAcik(s)),
    `sınır ${sinir}`);
  await s.locator('[data-stk2-teslim-ayir-miktar="1"]').fill("4"); await bekle(s, 500);
  const dA0 = await durum();
  await s.locator('[data-stk2="teslim-gonder"]').first().click(); await bekle(s, 3500);
  const ilA = await ileti(s); const dA1 = await durum();
  ok("A-3 teslim 4 + kaynak siparişe ayır 4 TEK işlem: mamul 7, ayrılmış 4, sk-1 10/4/6, iş açık 3; ileti 'Kaynak siparişe ayrıldı: 4'",
    dA1.mamul === "7" && dA1.ayr === "4" && dA1.ih === "10/4/6" && dA1.acik === "3" && /Kaynak siparişe ayrıldı: 4/.test(ilA), `${durumMetni(dA0)} → ${durumMetni(dA1)} · ${ilA}`);
  const istekler = await deger("select string_agg(right(istek, 7), ',' order by istek) from stk2_istek where islem = 'teslim_al' or (islem = 'tahsis' and istek like '%/ayir')");
  yaz(`BİLGİ A-3 iç istekler (sonek): ${istekler}`);

  // ── S: sunucu reddi — ekranın ön bilgisi bayat (arada başka kullanıcı sk-1'in açığını 6 → 1'e indirir) ──
  await isSec(s); await formDoldur(s, 3);
  await s.locator('[data-stk2-teslim-ayir="1"]').check(); await bekle(s, 500);
  await s.locator('[data-stk2-teslim-ayir-miktar="1"]').fill("3"); await bekle(s, 500);
  // Başka kullanıcı: Mamul Depo'daki serbest mamulden (3) sk-1'e 3 + ayrıca … açık 6 → 3 (ekran hâlâ 6 görüyor).
  const IHS = await deger("select id from stk2_ihtiyac_v where sahip_tur = 'satis_kalem' and sahip_id = 'sk-1' and not iptal");
  const arada = await rpc(KUL.ayir2, "stk2_tahsis_yaz", { istek: ist("arada"), tur: "AYR", satirlar: [{ ihtiyac_id: IHS, depo_id: DM, girilen_miktar: 3 }] });
  // Açık şimdi 3 (10 − 7). Ekran 3 ayırmak istiyor → sınırda kabul olurdu; bayatlığı ölçmek için açığı 1'e indir: 2 daha.
  const arada2 = arada.ok ? await rpc(KUL.yon, "stk2_fis_yaz", { istek: ist("gir2"), tur: "GIR", satirlar: [{ varyant_id: VM, depo_id: DM, girilen_miktar: 2 }] }) : arada;
  const arada3 = arada2.ok ? await rpc(KUL.ayir2, "stk2_tahsis_yaz", { istek: ist("arada3"), tur: "AYR", satirlar: [{ ihtiyac_id: IHS, depo_id: DM, girilen_miktar: 2 }] }) : arada2;
  const dS0 = await durum();
  const sorunS = kisa(await s.locator("[data-stk2-teslim-form]").innerText().catch(() => ""), 4000);
  const ekranGecerli = await gonderAcik(s);
  if (ekranGecerli) { await s.locator('[data-stk2="teslim-gonder"]').first().click(); await bekle(s, 3500); }
  const ilS = await ileti(s); const dS1 = await durum();
  ok("S-1 arada başka kullanıcı sk-1'in açığını 1'e indirdi (ekran bayat: 3 ayırmaya izin veriyor) → sunucu M2613; TESLİM DE YAZILMADI (mamul / ayrılmış / iş açık aynı)",
    arada3.ok && ekranGecerli && /M2613/.test(ilS) && JSON.stringify(dS1) === JSON.stringify(dS0), `${sonuc(arada3)} · ${durumMetni(dS0)} → ${durumMetni(dS1)} · ${ilS}${ekranGecerli ? "" : ` · ekran: ${sorunS.slice(0, 300)}`}`);
  ok("A-4 sayfa hatası yok (Ayirici)", !e.hatalar.length, e.hatalar.join(" | "));
  await e.tarayici.close();

  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, satirlar.join("\n").split(KOK).join("<kök>").replace(/sue-[a-z0-9]+-\d+-\d+/g, "sue-<istek>") + "\n");
  await c.end();
  process.exitCode = kalan ? 1 : 0;
}
main().catch(async (e) => { console.error(e); try { await c.end(); } catch (_) { /* */ } process.exit(2); });
