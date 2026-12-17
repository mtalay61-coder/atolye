#!/usr/bin/env node
// D1 SİPARİŞ → ÜRETİM UÇTAN UCA EKRAN SINAMASI (17 Aralık, 1.744.953) — BİRLEŞİK TEMİZ KURULUM (kur.sh) + gerçek-pg-köprü + Chromium.
// Yalnız yerel; canlıya bağlanmaz. Kullanıcı (17 Aralık): "Şu iki ekran yolunu hedefli doğrula: Sipariş → üretim planlama → başlatma →
// kısmi teslim → kaynak siparişe ayırma → sevk. Plan geri alma: ekrandan çalışsın; mevcut sunucu retleri anlaşılır gösterilsin. Ayrıca yanıt
// kaybında çift emrin reddedilmesi tek başına sonuç doğrulama değildir. Mevcut kalıcı, sahipli istek mekanizmasını kullanarak kullanıcıya ilk
// işlemin sonucunu buldur; sayfa yenilemesinde belirsiz işlem kaybolmasın."
// FİKSTÜR (sunucu işlevleriyle, oturumlu — ana veri): ürün / reçete (doğrulanmış, onaylı), deri 100 m, iki depo, usta, altı satış siparişi
// (her biri tek eşlenmiş kalem). Bundan sonra zincirin HER ADIMI EKRANDAN (Ali = Yönetici); yalnız G-3'teki "başka cihaz" geri alması ve
// G-4'ün hazırlığı sunucu işleviyle. B: siparişe bağsız elle açılan emir (Üretim ekranı) yeni modelde başlatılır.
//   Z  SS-1: Sipariş kartı › Tedarik Planlama › Üretime gönder → yenileme → Stok (yeni model) › Üretim: ayır + Üretime başlat → İşi Ver 10 →
//      Teslim Al 6 + "kaynak siparişe ayır" 6 (tek işlem) → Satış sevki 6.
//   G  Plan geri alma (Üretim kartı › sağ tık › "Planı geri al"): G-1 başlatılmış emir → M2605 iletisi; G-2 başlamamış emir → geri alındı;
//      G-3 başka cihaz önce geri aldı (ekran bayat) → M2604 iletisi; G-4 sipariş kaydetme yetkisi olmayan kullanıcı → 42501 iletisi.
//   Y  Sonucu belirsiz planlama (yanıt kaybı / istek kaybı): ileti BİLİNMİYOR, sahipli kalıcı kayıt + şerit; yenilemeden sonra da durur;
//      başka planlama engellenir; şerit düğmesi «Aynı isteği gönder (sonucu getir ya da tamamla)» ilk isteğin sonucunu getirir (yazılmışsa ikinci emir yok) ya da ulaşmadıysa şimdi tamamlar.
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/su-uctan-uca.js   (TK_UU_SABLON=<taban>: şablon)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, girisYap, O } = require("../ekran/ortak-ekran.js");
const { receteYap, receteYaz, dogrula } = require("../model2/recete-yardim");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = process.env.TK_UU_DB || "tk_uu";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/su-uctan-uca.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const KUL = { yon: "tk-yonetici@atolye.local", ali: "ali@atolye.local", uretimci: "uretimci@atolye.local" };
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
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const bekle = (s, ms) => s.waitForTimeout(ms);
let no = 0;
const ist = (on) => `uu-${on}-${process.pid}-${++no}`;

// Ağ müdahalesi (Y): `kayip` doluysa rpc/siparis_uretim_planla isteği düşer. "yanit": ilk deneme sunucuda YÜRÜTÜLÜR, yanıt tarayıcıya ulaşmaz;
// sonraki denemeler (yazma katmanının kendi yeniden denemeleri dahil) sunucuya ulaşmadan düşer. "istek": hiçbiri sunucuya ulaşmaz.
let kayip = null;
const agOlay = [];

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# D1 sipariş → üretim uçtan uca ekran sınaması — uygulama sürümü ${SURUM}; ekranlar 335 / 078 (planlama), 159 (üretim, İşi Ver, Teslim Al, sevk), 310 / 076 (plan geri al); taban: birleşik temiz kurulum (kur.sh)`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_UU_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_UU_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ── HAZIRLIK (ana veri) ──
  const hz = [];
  const adim = async (ad, sql, p) => { const y = await oturum(KUL.yon, sql, p); hz.push(`${ad}:${y.ok ? "ok" : `ret ${y.kod} ${kisa(y.ileti, 140)}`}`); return y; };
  await adim("kullanıcılar", "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-ali", kullaniciAdi: "Ali", eposta: KUL.ali, rol: "Yönetici" },
    // Üretimci: üretimde tam yetki, siparişte YALNIZ görüntüleme → plan geri almada sunucu 42501 (sipariş kaydetme gerekir).
    { id: "u-uretimci", kullaniciAdi: "Uretimci", eposta: KUL.uretimci, rol: "Personel", yetkiler: {
      uretim: { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }, siparis: { goruntuleme: true }, stok: { goruntuleme: true } } }])]);
  await adim("renk/beden/proses", "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-std", ad: "STD", tip: "Beden" }],
    prosesler: [{ id: "prs-dikim", ad: "Dikim", sira: 1 }] })]);
  await adim("ürünler", `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani) values
    ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20),
    ('u-deri', 'Sınama Deri', 'Hammadde', 'Metre', 'Beden', 50, 'TRY', null, 'TRY', 20)`);
  await adim("varyantlar", "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
    { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-deri", renkId: "r-siyah", renk: "Siyah", olcuId: "b-std", olcu: "STD" }] })]);
  const VM = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul'");
  const VD = await deger("select id from stk_varyant where aktif and urun_id = 'u-deri'");
  const DH = (await adim("depo ham", "select stk2_depo_ekle('Hammadde Depo') id")).d;
  const DM = (await adim("depo mamul", "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim çift", "select stk2_birim_ekle('Çift', 'çf') id")).d;
  const BM = (await adim("birim metre", "select stk2_birim_ekle('Metre', 'mt') id")).d;
  await adim("stok ayarı mamul", "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, DM]);
  await adim("stok ayarı deri", "select stk2_urun_stok_ayar('u-deri', $1, $2, 2, null)", [BM, DH]);
  await adim("cariler", "insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb), ('c-usta', 'Sınama Usta', 'Personel', '{}'::jsonb)");
  const SIP = { 1: 10, 2: 4, 3: 3, 4: 2, 5: 2, 6: 2 };
  await adim("siparişler", `insert into siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ${Object.keys(SIP).map((n) => `('ss-${n}', 'SS-${n}', 'Satış', 'c-mus', 'Onaylandı', '2026-12-17')`).join(", ")}`);
  await adim("kalemler", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: Object.entries(SIP).map(([n, m]) => ({ id: `sk-${n}`, siparis_id: `ss-${n}`,
    urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar: m, birim: "Çift", fiyat: 250, para_birimi: "TRY", sira: 0, ek: { stk2: { varyant_id: VM, birim_id: BCF } } })) } })]);
  await adim("deri girişi", "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VD, depo_id: DH, girilen_miktar: 100 }] })]);
  try {
    await receteYaz(c, "u-mamul", await receteYap(c, { urun: "u-mamul", adet: 1, adimlar: [{ sira: 1, proses_id: "prs-dikim" }], ihtiyaclar: [{ adim_sira: 1, varyant_id: VD, girilen_miktar: 2 }] }));
    await c.query(`update urunler set recete = (select jsonb_agg(x || '{"mamulRenk": "Siyah", "mamulRenkId": "r-siyah", "mamulBeden": "Tüm Bedenler"}'::jsonb) from jsonb_array_elements(recete) x),
      ek = coalesce(ek, '{}'::jsonb) || jsonb_build_object('receteOnay', jsonb_build_object('imza', 'uu-onay-1', 'tarih', '2026-12-17T09:00:00.000Z')) where id = 'u-mamul'`);
    const dg = await dogrula(c, "u-mamul");
    hz.push(`reçete:${dg && dg.ok === false ? "doğrulanamadı" : "ok"}`);
  } catch (e) { hz.push(`reçete:${e.code} ${kisa(e.message)}`); }
  const kotu = hz.filter((x) => !x.endsWith(":ok"));
  ok("H-0 hazırlık: Ali (Yönetici) + Uretimci (sipariş yalnız görüntüleme), ürün + doğrulanmış reçete, deri 100, iki depo, usta, SS-1…SS-6 (eşlenmiş kalem)", !kotu.length, kotu.join(" · ") || `${hz.length} adım`);

  // Sunucu durumu okumaları
  const emirler = async (kalem) => (await c.query(`select k.uretim_id, u.siparis_no, u.rezervasyon_siparis_id from stk2_uretim_koken k left join uretim u on u.id = k.uretim_id
    where k.kalem_id = $1 and not k.iptal order by k.olusturma`, [kalem])).rows;
  const uretimSay = async (kalem) => Number(await deger(`select count(*) from uretim u where exists (select 1 from siparis_kalemleri s where s.id = $1 and s.planlama ->> 'referansNo' = u.siparis_no)`, [kalem]));
  const bag = async (kalem) => (await deger("select coalesce(planlama ->> 'tip', '-') || ':' || coalesce(planlama ->> 'referansNo', '-') from siparis_kalemleri where id = $1", [kalem])) || "yok";
  const ihS = async (kalem) => (await deger("select trim_scale(miktar)::text || '/' || trim_scale(ayrilan)::text || '/' || trim_scale(eksik)::text from stk2_ihtiyac_v where sahip_tur = 'satis_kalem' and sahip_id = $1 and not iptal", [kalem])) || "-";
  const mamul = async () => String(Number(await deger("select coalesce(sum(miktar), 0) from stk_bakiye where varyant_id = $1 and depo_id = $2", [VM, DM])));
  const ayrMamul = async () => String(Number(await deger("select coalesce(sum(miktar), 0) from stk2_tahsis_bakiye where varyant_id = $1 and depo_id = $2", [VM, DM])));
  const sevkEdilen = async (kalem) => (await deger("select trim_scale(sevk_edilen)::text from stk2_satis_kalem_v where kalem_id = $1", [kalem])) || "-";
  const plnIstek = async (istek) => Number(await deger("select count(*) from pln_istek where istek = $1", [istek]));

  // ── EKRAN ──
  const e = await ekranAc(DB, { kullanici: "Ali", adres: O.TEST_KOK + "test.html", mudahale: async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/siparis_uretim_planla/, async (r) => {
      if (!kayip || kayip.sayi <= 0) return r.fallback();
      kayip.sayi -= 1;
      if (kayip.tur === "yanit" && !kayip.yurutuldu) {
        kayip.yurutuldu = true;
        const y = await k.__yanitla(r.request());
        agOlay.push(`yanıt kaybı: sunucu ${y && y.status} döndü, tarayıcıya ulaşmadı`);
      } else agOlay.push("istek sunucuya ulaşmadan düştü");
      return r.abort("failed");
    });
  } });
  const s = e.sayfa;
  s.on("dialog", (d) => d.accept().catch(() => {}));
  const toastlar = () => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  let toastOnce = [];
  const toastBasla = async () => { toastOnce = await toastlar(); };
  const yeniToast = async (ms = 9000) => { const t0 = Date.now(); let y = [];
    while (Date.now() - t0 < ms) { y = (await toastlar()).filter((x) => !toastOnce.includes(x)); if (y.length) break; await bekle(s, 150); }
    return y.join(" ‖ "); };
  const stk2Ileti = async () => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 400) : ""; };
  const stk2IletiTur = async () => { const l = s.locator("[data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
  const yenile = async () => {
    await s.reload();
    await s.evaluate(() => { if (!document.querySelector("[data-nav]")) { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {});
    await s.waitForFunction(() => document.body && !document.body.innerText.includes("Yükleniyor"), null, { timeout: 20000 }).catch(() => {});
    await bekle(s, 2500); await girisYap(s, "Ali");
    for (let i = 0; i < 25 && !(await s.locator('[data-nav="Sipariş"]').count()); i++) await bekle(s, 300);
  };
  const pencereleriKapat = async () => {
    for (let i = 0; i < 6; i++) {
      const v = await s.evaluate(() => { const b = [...document.querySelectorAll("[data-siparis-karti] button")].find((x) => x.textContent.trim() === "Kapat" && x.getBoundingClientRect().width > 0);
        if (b) b.click(); return !!b; });
      if (!v) break; await bekle(s, 400);
    }
  };
  const kartAc = async (no) => {
    await s.keyboard.press("Escape").catch(() => {}); await bekle(s, 300);
    await pencereleriKapat();
    await O.modulAc(s, "Sipariş"); await bekle(s, 900);
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await bekle(s, 600);
    await s.locator(`[data-siparis-satir="${no}"] button[title^="Tam ekran aç"]`).first().click({ timeout: 5000 }).catch(() => {});
    await bekle(s, 1000);
  };
  // Tedarik Planlama › Tümünü seç › Üretime gönder (mevcut toplu üretim düğmesi; tek kalem).
  const uretimeGonder = async (sid, no) => {
    await kartAc(no);
    // Bölüm düğmesi aç/kapa: planlama zaten açıksa (önceki deneme) yeniden tıklamak kapatır — yalnız kapalıysa tıkla.
    if (!(await s.locator(`[data-siparis-karti="${sid}"] [data-planlama-toplu-uretim]`).count())) {
      await s.locator(`[data-siparis-karti="${sid}"] [data-kart-bolum="planlama"]`).first().click({ timeout: 5000 }); await bekle(s, 700);
    }
    await s.evaluate((sid) => { const kart = document.querySelector(`[data-siparis-karti="${sid}"]`);
      const t = kart && kart.querySelector("[data-planlama-tumunu-sec] input[type=checkbox]"); if (t && !t.checked) t.click(); }, sid);
    await bekle(s, 300);
    await toastBasla();
    await s.locator(`[data-siparis-karti="${sid}"] [data-planlama-toplu-uretim]`).first().click({ timeout: 5000 });
    return yeniToast();
  };
  const stk2Ac = async (sekme) => {
    await s.keyboard.press("Escape").catch(() => {}); await pencereleriKapat();
    await O.modulAc(s, "Stok (yeni model)");
    await s.waitForSelector("[data-stk2-modul]", { timeout: 15000 }); await bekle(s, 1200);
    await s.locator(`[data-stk2-sekme="${sekme}"]`).click(); await bekle(s, 1500);
  };
  // Üretim modülü › kartın sağ tık menüsü › "sil" öğesi (D1'de etiketi "Planı geri al (emri sil)") → onay.
  const planGeriAl = async (sayfa, urtNo, toastAl) => {
    await sayfa.keyboard.press("Escape").catch(() => {});
    await O.modulAc(sayfa, "Üretim"); await sayfa.waitForTimeout(1200);
    const menu = await sayfa.evaluate((n) => !!document.querySelector(`[data-uretim-kart-serit="${n}"]`), urtNo);
    const etiket = await (async () => {
      if (!(await O.sagTikAc(sayfa, `[data-uretim-kart-serit="${urtNo}"]`))) return null;
      await sayfa.waitForTimeout(300);
      const o = sayfa.locator('[data-sag-tik-menusu] [data-sag-tik="sil"]').last();
      if (!(await o.count())) return null;
      const t = kisa(await o.innerText(), 80); await o.click(); await sayfa.waitForTimeout(500); return t;
    })();
    const soru = await sayfa.locator("[data-uretim-sil-soru]").count() ? kisa(await sayfa.locator("[data-uretim-sil-soru]").first().innerText(), 400) : "";
    const soruTur = await sayfa.locator("[data-uretim-sil-soru]").count() ? await sayfa.locator("[data-uretim-sil-soru]").first().getAttribute("data-uretim-sil-soru") : null;
    await toastAl.basla();
    if (await sayfa.locator("[data-uretim-sil-onay]").count()) await sayfa.locator("[data-uretim-sil-onay]").first().click();
    const t = await toastAl.yeni();
    return { kartVar: menu, etiket, soru, soruTur, toast: t };
  };
  const toastAli = { basla: toastBasla, yeni: () => yeniToast() };

  try {
    for (let i = 0; i < 30 && !(await s.locator('[data-nav="Sipariş"]').count()); i++) await bekle(s, 300);
    ok("H-1 Ali oturumu açıldı, D1 (eski yol kapalı) ekranda", (await s.evaluate(() => window.__erp && window.__erp.eskiYolD1Kapali && window.__erp.eskiYolD1Kapali())) === true);

    // ═════ Z — ZİNCİR (SS-1) ═════
    yaz("\n■ Z · SS-1: planlama → yenileme → başlatma → İşi Ver → kısmi teslim + kaynak siparişe ayır → sevk");
    const tZ1 = await uretimeGonder("ss-1", "SS-1");
    await bekle(s, 1500);
    const e1 = await emirler("sk-1");
    const URT1 = e1[0] && e1[0].siparis_no, U1 = e1[0] && e1[0].uretim_id;
    ok("Z-1 Planlama ekranı: tek emir, rezervasyon bağı BOŞ, köken sk-1, kalem «Üretim» bağlı; ileti emri ve ayırmanın kendiliğinden yapılmadığını söyler",
      e1.length === 1 && !e1[0].rezervasyon_siparis_id && (await bag("sk-1")) === `Üretim:${URT1}` && /üretim siparişi oluşturuldu/.test(tZ1) && /kendiliğinden ayrılmaz/.test(tZ1),
      `${URT1} · ${await bag("sk-1")} · ${kisa(tZ1, 260)}`);
    // Satış ihtiyacı planlamada AÇILMAZ (stk2_satis_ihtiyac_ac ayrı adım; teslimde «ayır» onu açar) → köken bir ayırma kaydı doğurmaz.
    const tahsisSk1 = Number(await deger("select count(*) from stk2_tahsis_bakiye t join stk2_ihtiyac i on i.id = t.ihtiyac_id where i.sahip_tur = 'satis_kalem' and i.sahip_id = 'sk-1' and t.miktar <> 0"));
    ok("Z-1b köken bağı ayırma sayılmaz: planlamadan sonra sk-1 için ayrılmış mal yok (satış ihtiyacı planlamada açılmaz)", tahsisSk1 === 0 && ["-", "10/0/10"].includes(await ihS("sk-1")), `ihtiyaç ${await ihS("sk-1")} · ayırma satırı ${tahsisSk1}`);
    await yenile();
    await kartAc("SS-1");
    // Emir numarası kartın Tedarik Planlama bölümünde (kalemin bağı) görünür; bölüm kapalı gelir.
    if (!(await s.locator('[data-siparis-karti="ss-1"] [data-planlama-toplu-uretim]').count())) {
      await s.locator('[data-siparis-karti="ss-1"] [data-kart-bolum="planlama"]').first().click({ timeout: 5000 }).catch(() => {}); await bekle(s, 800);
    }
    const kartMetni = await s.evaluate(() => ((document.querySelector('[data-siparis-karti="ss-1"]') || {}).innerText || ""));
    ok("Z-2 yenilemeden sonra sipariş kartı emir numarasını gösterir (sunucudan okundu)", !!URT1 && kartMetni.includes(URT1), `${URT1} · kart ${kisa(kartMetni, 300)}`);

    await stk2Ac("uretim");
    const satir = s.locator(`[data-stk2-uretim="${U1}"]`);
    const baslatilabilir = await satir.count() ? await satir.first().getAttribute("data-stk2-baslatilabilir") : null;
    if (await satir.count()) { await satir.locator('[data-stk2="uretim-sec"]').first().click(); await bekle(s, 1800); }
    const onizleme = await s.locator("[data-stk2-onizleme]").count() ? await s.locator("[data-stk2-onizleme]").first().getAttribute("data-stk2-onizleme") : null;
    const ihSatir = s.locator(`[data-stk2-ihtiyac-satir="${VD}"]`);
    if (await ihSatir.count()) await ihSatir.locator(`[data-stk2-ayir-depo="${DH}"] [data-stk2="ayir-miktar"]`).first().fill("20");
    await bekle(s, 300);
    await s.locator('[data-stk2="baslat-onaya"]').first().click().catch(() => {}); await bekle(s, 300);
    await s.locator('[data-stk2="baslat-onayla"]').first().click().catch(() => {}); await bekle(s, 3500);
    const ADIM = await deger("select id from stk2_uretim_adim where uretim_id = $1 order by sira limit 1", [U1]);
    const IH = await deger("select ihtiyac_id from stk2_uretim_ihtiyac_v where uretim_id = $1", [U1]);
    const ayrDeri = IH ? await deger("select trim_scale(ayrilan)::text from stk2_uretim_ihtiyac_v where ihtiyac_id = $1", [IH]) : null;
    ok("Z-3 Stok (yeni model) › Üretim: köken bağlı emir listede başlatılabilir, önizleme «hazir»; ayır 20 + Üretime başlat → adım açıldı, deri 20 ayrıldı",
      baslatilabilir === "evet" && onizleme === "hazir" && !!ADIM && ayrDeri === "20" && (await stk2IletiTur()) === "ok",
      `${baslatilabilir} · ${onizleme} · ayrılan ${ayrDeri} · ${await stk2Ileti()} · ${await satir.count() ? kisa(await satir.first().innerText(), 200) : "satır yok"}`);

    await stk2Ac("isver");
    await s.locator(`[data-stk2-isver-uretim="${U1}"] [data-stk2="isver-uretim-sec"]`).first().click().catch(() => {}); await bekle(s, 1500);
    await s.locator("[data-stk2-isver-adim]").first().selectOption(ADIM || "").catch(() => {}); await bekle(s, 1200);
    await s.locator("[data-stk2-isver-usta]").first().selectOption("c-usta").catch(() => {});
    await s.locator("[data-stk2-isver-adet]").first().fill("10").catch(() => {});
    await s.locator(`[data-stk2-isver-miktar="${IH}|${DH}"]`).first().fill("20").catch(() => {}); await bekle(s, 400);
    await s.locator('[data-stk2="isver-gonder"]').first().click().catch(() => {}); await bekle(s, 3500);
    const AT = await deger("select id from stk2_atama where uretim_id = $1 order by olusturma desc limit 1", [U1]);
    ok("Z-4 İşi Ver ekranı: ustaya 10 çiftlik iş, 20 m deri", !!AT && (await stk2IletiTur()) === "ok", await stk2Ileti());

    await stk2Ac("teslim");
    await s.locator(`[data-stk2-teslim-uretim="${U1}"] [data-stk2="teslim-uretim-sec"]`).first().click().catch(() => {}); await bekle(s, 2000);
    const kokenGor = await s.locator("[data-stk2-teslim-koken]").count() ? await s.locator("[data-stk2-teslim-koken]").first().getAttribute("data-stk2-teslim-koken") : null;
    if (!(await s.locator(`[data-stk2-teslim-form="${AT}"]`).count())) { await s.locator(`[data-stk2-teslim-is="${AT}"] [data-stk2="teslim-is-sec"]`).first().click().catch(() => {}); await bekle(s, 2000); }
    await s.locator('[data-stk2-teslim-saglam="b-40"]').first().fill("6").catch(() => {});
    await s.locator('[data-stk2-teslim-mamul-depo="b-40"]').first().selectOption(DM).catch(() => {}); await bekle(s, 2500);
    const serbestOnce = await s.locator('[data-stk2-teslim-serbest="secilmedi"]').count();
    await s.locator('[data-stk2-teslim-ayir="1"]').first().check().catch(() => {}); await bekle(s, 800);
    // Öneri yalnız satış ihtiyacı AÇIKKEN gelir (159: min(depoya giren, açık ihtiyaç)); ihtiyaç ilk ayırmada açılır → burada boş, kullanıcı yazar.
    const ayirOneri = await s.locator("[data-stk2-teslim-ayir-miktar]").count() ? await s.locator("[data-stk2-teslim-ayir-miktar]").first().inputValue() : null;
    const ihtiyacNotu = await s.locator("[data-stk2-teslim-ayir-sinir]").count() ? kisa(await s.locator("[data-stk2-teslim-ayir-sinir]").first().innerText(), 200) : "";
    if (ayirOneri === "") { await s.locator("[data-stk2-teslim-ayir-miktar]").first().fill("6"); await bekle(s, 500); }
    await s.locator('[data-stk2="teslim-gonder"]').first().click().catch(() => {}); await bekle(s, 3500);
    const tIleti = await stk2Ileti();
    ok("Z-5 Teslim Al: kaynak sipariş görünür (sk-1); seçim öncesi «SERBEST stoğa girer»; ayır işaretlenince miktar alanı (ihtiyaç henüz açık değil → öneri boş, «ilk ayırmada açılır» yazılı) 6; teslim 6 + ayır 6 TEK işlem → mamul 6, ayrılmış 6, sk-1 10/6/4",
      kokenGor === "sk-1" && serbestOnce === 1 && ayirOneri === "" && /ilk ayırmada açılır/.test(ihtiyacNotu) && (await mamul()) === "6" && (await ayrMamul()) === "6" && (await ihS("sk-1")) === "10/6/4" && /Kaynak siparişe ayrıldı/.test(tIleti),
      `${kokenGor} · serbest ${serbestOnce} · öneri «${ayirOneri}» · ${ihtiyacNotu} · mamul ${await mamul()} · ayr ${await ayrMamul()} · ${await ihS("sk-1")} · ${kisa(tIleti, 200)}`);

    await stk2Ac("sevk");
    await s.locator('[data-stk2="sevk-siparis"]').first().selectOption("ss-1").catch(() => {}); await bekle(s, 2000);
    await s.locator('[data-stk2-sevk-kalem="sk-1"] [data-stk2="sevk-depo"]').first().selectOption(DM).catch(() => {});
    await s.locator('[data-stk2-sevk-kalem="sk-1"] [data-stk2="sevk-miktar"]').first().fill("6").catch(() => {}); await bekle(s, 400);
    await s.locator('[data-stk2="sevk-kaydet"]').first().click().catch(() => {}); await bekle(s, 3000);
    ok("Z-6 Satış sevki: ayrılmış 6 sevk edildi → sk-1 sevk edilen 6, Mamul Depo 0, ayrılmış 0, sk-1 açık ihtiyaç 4",
      (await sevkEdilen("sk-1")) === "6" && (await mamul()) === "0" && (await ayrMamul()) === "0" && (await stk2IletiTur()) === "ok",
      `sevk ${await sevkEdilen("sk-1")} · mamul ${await mamul()} · ayr ${await ayrMamul()} · ihtiyaç ${await ihS("sk-1")} · ${await stk2Ileti()}`);
    yaz(`  · Z-6 gözlem: sk-1 ihtiyaç satırı sevkten sonra ${await ihS("sk-1")}; iş açık kalan ${await deger("select trim_scale(acik_kalan)::text from stk2_atama_v where atama_id = $1", [AT])}`);

    // ═════ G — PLAN GERİ ALMA (ekran) ═════
    yaz("\n■ G · Plan geri alma: Üretim kartı › sağ tık › «Planı geri al»");
    await yenile();
    const g1 = await planGeriAl(s, URT1, toastAli);
    ok("G-1 başlatılmış emir: menü «Planı geri al», onay sorusu plan geri almayı anlatır; sunucu M2605 → ileti başlatılmış emri ve yapılacak sırayı söyler; emir ve köken duruyor",
      g1.kartVar && /Planı geri al/.test(g1.etiket || "") && g1.soruTur === "plan-geri-al" && /Plan geri alınmadı/.test(g1.toast) && /başlatılmış/.test(g1.toast) && /M2605/.test(g1.toast)
      && (await emirler("sk-1")).length === 1, `${g1.etiket} · ${kisa(g1.toast, 260)}`);

    const tG2 = await uretimeGonder("ss-2", "SS-2"); await bekle(s, 1500);
    const e2 = await emirler("sk-2"); const URT2 = e2[0] && e2[0].siparis_no;
    const g2 = await planGeriAl(s, URT2, toastAli); await bekle(s, 1200);
    ok("G-2 başlamamış emir (SS-2 ekrandan planlandı): plan geri alındı → köken iptal, emir silindi, sk-2 bağsız; ileti «Plan geri alındı»; kart listeden kalktı",
      e2.length === 1 && /üretim siparişi oluşturuldu/.test(tG2) && /Plan geri alındı/.test(g2.toast) && (await emirler("sk-2")).length === 0 && (await uretimSay("sk-2")) === 0
      && (await bag("sk-2")) === "-:-" && !(await s.evaluate((n) => !!document.querySelector(`[data-uretim-kart-serit="${n}"]`), URT2)), `${URT2} · ${kisa(g2.toast, 200)} · ${await bag("sk-2")}`);

    await uretimeGonder("ss-3", "SS-3"); await bekle(s, 1500);
    const e3 = await emirler("sk-3"); const URT3 = e3[0] && e3[0].siparis_no;
    await O.modulAc(s, "Üretim"); await bekle(s, 1200);   // ekran emri görüyor
    const baska = await oturum(KUL.ali, "select siparis_uretim_plan_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("baska"), uretimId: e3[0] && e3[0].uretim_id })]);
    const g3 = await planGeriAl(s, URT3, toastAli);
    ok("G-3 başka cihaz planı önce geri aldı (ekran bayat) → sunucu M2604; ileti «zaten geri alınmış olabilir» + yenileme önerisi; ikinci silme yok",
      baska.ok && /Plan geri alınmadı/.test(g3.toast) && /zaten geri alınmış/.test(g3.toast) && /M2604/.test(g3.toast), `${kisa(g3.toast, 260)}`);

    // G-4 hazırlığı: SS-6 planı (sunucu işlevi, Ali). Uretimci ekranından geri alma → 42501.
    const p6 = await oturum(KUL.ali, "select siparis_uretim_planla($1::jsonb) r", [JSON.stringify({ istek: ist("p6"), siparisId: "ss-6", noTaban: "500",
      kalemOnce: [{ id: "sk-6", miktar: 2, karsilanan: 0, referansNo: null }], kalemSatirlari: [{ id: "sk-6", siparis_id: "ss-6", miktar: 2, planlama: { tip: "Üretim", referansNo: "«URT1»" } }],
      kalemKaynak: {}, uretim: [{ id: "ur-6", siparis_no: "«URT1»", takip_kodu: "«URT1»", urun_id: "u-mamul", renk: "Siyah", model: "Sınama Ayakkabı", adet: 2,
        beden_miktarlari: [{ beden: "40", miktar: 2 }], asama: "Planlandı", stoga_eklendi_mi: false, proses_ilerleme: [], not_metni: "Kaynak: SS-6",
        olusturuldu: "2026-12-17T09:00:00.000Z", ek: { beden: "40 · 2" } }] })]);
    const URT6 = await deger("select siparis_no from uretim where id = 'ur-6'");
    const u = await ekranAc(DB, { kullanici: "Uretimci", adres: O.TEST_KOK + "test.html" }); const su = u.sayfa;
    su.on("dialog", (d) => d.accept().catch(() => {}));
    for (let i = 0; i < 30 && !(await su.locator('[data-nav="Üretim"]').count()); i++) await su.waitForTimeout(300);
    const toastU = { once: [] };
    const tl = () => su.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
    const g4 = await planGeriAl(su, URT6, { basla: async () => { toastU.once = await tl(); }, yeni: async () => { const t0 = Date.now(); let y = [];
      while (Date.now() - t0 < 9000) { y = (await tl()).filter((x) => !toastU.once.includes(x)); if (y.length) break; await su.waitForTimeout(150); } return y.join(" ‖ "); } });
    ok("G-4 sipariş kaydetme yetkisi olmayan kullanıcı (üretim silme var): sunucu 42501 → ileti «yetkiniz yok» + eksik yetki (sunucu metninden) + gereken iki yetki; emir ve köken duruyor",
      p6.ok && /Plan geri alınmadı/.test(g4.toast) && /yetkiniz yok/.test(g4.toast) && /eksik: sipariş/.test(g4.toast) && /42501/.test(g4.toast) && (await emirler("sk-6")).length === 1, `${p6.ok ? URT6 : sonucMetni(p6)} · ${g4.etiket} · ${kisa(g4.toast, 240)}`);
    ok("G-5 Uretimci sayfasında hata yok", u.hatalar.length === 0, u.hatalar.join(" | "));
    await u.tarayici.close().catch(() => {});

    // ═════ Y — SONUCU BELİRSİZ PLANLAMA ═════
    yaz("\n■ Y · Sonucu belirsiz planlama: sahipli kalıcı kayıt, yenileme, sonuç bulma");
    kayip = { tur: "yanit", sayi: 10 }; agOlay.length = 0;
    const tY1 = await uretimeGonder("ss-4", "SS-4");
    kayip = null;
    await bekle(s, 1200);
    const seritIstek = async () => (await s.locator("[data-uretim-belirsiz-kendi]").count()) ? s.locator("[data-uretim-belirsiz-kendi]").first().getAttribute("data-istek") : null;
    await O.modulAc(s, "Sipariş"); await bekle(s, 900);
    const istekY = await seritIstek();
    const anahtar = await s.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("stk2:uretim-plan-belirsiz@")));
    const dugmeAdi = (await s.locator("[data-uretim-belirsiz-gonder]").count()) ? await s.locator("[data-uretim-belirsiz-gonder]").first().innerText() : "";
    ok("Y-1 yanıt kaybı (sunucu YAZDI, yanıt düştü): ileti «BİLİNMİYOR» + düğme adı + «şimdi tamamlanır»; şerit düğmesinin adı gerçek davranışı söyler; sunucuda 1 emir; sipariş listesinde şerit; kayıt sahipli anahtarda",
      /BİLİNMİYOR/.test(tY1) && /Aynı isteği gönder \(sonucu getir ya da tamamla\)/.test(tY1) && /şimdi tamamlanır/.test(tY1) && /sonucu getir ya da tamamla/.test(dugmeAdi) && (await emirler("sk-4")).length === 1 && !!istekY && anahtar.length === 1 && /@/.test(anahtar[0] || ""),
      `${agOlay.join(" / ")} · düğme «${dugmeAdi}» · ${kisa(tY1, 200)} · anahtar ${anahtar.length}`);
    await yenile(); await O.modulAc(s, "Sipariş"); await bekle(s, 1200);
    ok("Y-2 sayfa yenilendi: şerit AYNI istek kimliğiyle duruyor; kendiliğinden gönderilmedi (pln_istek bu kimlikte 1)",
      (await seritIstek()) === istekY && (await plnIstek(istekY)) === 1, `${istekY}`);
    const tY3 = await uretimeGonder("ss-5", "SS-5");
    ok("Y-3 çözülmeden YENİ planlama engellenir (SS-5): ileti önce çözülmesini ister; sk-5 için emir yok",
      /Sonucu belirsiz bir üretim planlama isteği var/.test(tY3) && (await emirler("sk-5")).length === 0, kisa(tY3, 200));
    await O.modulAc(s, "Sipariş"); await bekle(s, 900);
    await toastBasla();
    await s.locator("[data-uretim-belirsiz-gonder]").first().click().catch(() => {});
    const tY4 = await yeniToast(); await bekle(s, 1200);
    ok("Y-4 «Aynı isteği gönder» (yanıt kaybı): ilk isteğin sonucu bulundu («YAZILMIŞTI» + emir no); ikinci emir YOK; şerit kalktı; kalem ekranda bağlı",
      /Sonuç bulundu — ilk istek sunucuda YAZILMIŞTI/.test(tY4) && (await emirler("sk-4")).length === 1 && (await uretimSay("sk-4")) === 1 && !(await seritIstek())
      && (await s.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("stk2:uretim-plan-belirsiz@")).length)) === 0,
      kisa(tY4, 220));

    kayip = { tur: "istek", sayi: 10 }; agOlay.length = 0;
    const tY5 = await uretimeGonder("ss-5", "SS-5");
    kayip = null;
    await bekle(s, 800);
    const sk5Once = (await emirler("sk-5")).length;
    await yenile(); await O.modulAc(s, "Sipariş"); await bekle(s, 1200);
    const istek5 = await seritIstek();
    await toastBasla();
    await s.locator("[data-uretim-belirsiz-gonder]").first().click().catch(() => {});
    const tY6 = await yeniToast(); await bekle(s, 1200);
    ok("Y-5 istek kaybı (sunucuya ulaşmadı): BİLİNMİYOR, sunucuda emir yok; yenilemeden sonra şerit duruyor; «Aynı isteği gönder» → işlem şimdi tamamlandı: «sunucuya ulaşmamıştı; onay şimdi yazıldı», tek emir",
      /BİLİNMİYOR/.test(tY5) && sk5Once === 0 && !!istek5 && /ilk istek sunucuya ulaşmamıştı; onay şimdi yazıldı/.test(tY6) && (await emirler("sk-5")).length === 1 && !(await seritIstek()),
      `${agOlay.join(" / ")} · ${kisa(tY6, 220)}`);

    // ═════ B — SİPARİŞE BAĞSIZ (STOK İÇİN) ÜRETİM: elle açılan emir D1'de yeni modelde başlatılabilir (953 düzeltmesinin ikinci yolu) ═════
    yaz("\n■ B · Siparişe bağsız üretim: Üretim › Yeni Üretim Siparişi → Stok (yeni model) › Üretim'de başlatma");
    await s.keyboard.press("Escape").catch(() => {}); await pencereleriKapat();
    await O.modulAc(s, "Üretim"); await bekle(s, 1200);
    const oncekiIdler = (await c.query("select id from uretim")).rows.map((r) => r.id);
    await s.locator("[data-yeni-uretim]").first().click(); await bekle(s, 600);
    await s.evaluate(() => { const sel = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.value === "u-mamul"));
      if (sel) { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(sel, "u-mamul"); sel.dispatchEvent(new Event("change", { bubbles: true })); } });
    await bekle(s, 600);
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Siyah" && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await bekle(s, 600);
    await s.locator('input[type="number"]').first().fill("3"); await bekle(s, 300);
    await toastBasla();
    await s.locator("[data-uretim-olustur]").first().click();
    const tB1 = await yeniToast(); await bekle(s, 3000);
    const yeni = (await c.query("select id, siparis_no, rezervasyon_siparis_id, proses_ilerleme::text pi, adet from uretim where urun_id = 'u-mamul' and not (id = any($1)) order by olusturuldu desc", [oncekiIdler])).rows;
    const UB = yeni[0] && yeni[0].id;
    const kokenB = UB ? Number(await deger("select count(*) from stk2_uretim_koken where uretim_id = $1", [UB])) : -1;
    ok("B-1 Üretim ekranından siparişe bağsız emir açıldı: sunucuda tek emir, kaynak sipariş / köken YOK, ilerleme boş (yeni modelin başlangıç hâli)",
      yeni.length === 1 && !yeni[0].rezervasyon_siparis_id && kokenB === 0 && yeni[0].pi === "[]" && Number(yeni[0].adet) === 3 && /oluşturuldu/.test(tB1),
      `${yeni.map((x) => `${x.siparis_no} adet ${x.adet} ilerleme ${x.pi}`).join(" | ") || "emir yok"} · köken ${kokenB} · ${kisa(tB1, 120)}`);
    await stk2Ac("uretim");
    const satirB = s.locator(`[data-stk2-uretim="${UB}"]`);
    const baslatB = await satirB.count() ? await satirB.first().getAttribute("data-stk2-baslatilabilir") : null;
    if (await satirB.count()) { await satirB.locator('[data-stk2="uretim-sec"]').first().click(); await bekle(s, 1800); }
    const onizB = await s.locator("[data-stk2-onizleme]").count() ? await s.locator("[data-stk2-onizleme]").first().getAttribute("data-stk2-onizleme") : null;
    const ihB = s.locator(`[data-stk2-ihtiyac-satir="${VD}"]`);
    if (await ihB.count()) await ihB.locator(`[data-stk2-ayir-depo="${DH}"] [data-stk2="ayir-miktar"]`).first().fill("6");
    await bekle(s, 300);
    await s.locator('[data-stk2="baslat-onaya"]').first().click().catch(() => {}); await bekle(s, 300);
    await s.locator('[data-stk2="baslat-onayla"]').first().click().catch(() => {}); await bekle(s, 3500);
    const adimB = UB ? await deger("select id from stk2_uretim_adim where uretim_id = $1 order by sira limit 1", [UB]) : null;
    const ayrB = UB ? await deger("select trim_scale(ayrilan)::text from stk2_uretim_ihtiyac_v where uretim_id = $1", [UB]) : null;
    ok("B-2 bağsız emir Stok (yeni model) › Üretim'de başlatılabilir, önizleme «hazir»; ayır 6 + Üretime başlat → adım açıldı, deri 6 ayrıldı (mevcut üretim yetkisiyle, sipariş gerekmeden)",
      baslatB === "evet" && onizB === "hazir" && !!adimB && ayrB === "6" && (await stk2IletiTur()) === "ok",
      `${baslatB} · ${onizB} · ayrılan ${ayrB} · ${await stk2Ileti()}`);

    ok("H-2 Ali sayfasında hata yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally {
    await e.tarayici.close().catch(() => {});
  }
}
const sonucMetni = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti, 160)}`);

main().catch((x) => { kalan++; yaz(`KALDI beklenmeyen hata — ${kisa(x && x.stack, 800)}`); })
  .finally(async () => {
    yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
    fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
    if (c) await c.end().catch(() => {});
    process.exit(kalan ? 1 : 0);
  });
