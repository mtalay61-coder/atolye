#!/usr/bin/env node
// K20 — E-4 KALAN İKİ EKRAN ÖLÇÜMÜ (7b-2; YALNIZ YEREL — canlıya bağlanmaz). Kullanıcı (17 Aralık):
//   "Fiyat görmeyen kullanıcının yeni sipariş kalemi eklemesi: eksik/gizli fiyat sıfıra dönüşmesin.
//    Satın alma planlaması: fiziksel planlama fiyat görme izni yüzünden durmasın; mevcut fiyat korunup mali alanlar gizli kalsın.
//    Mevcut temiz kurulum ve HTTPS düzeneğini kullan."
// TABAN: TAZE KURULUM (stok-v2/temiz-kurulum/kur.sh; 'siparis' bayrağı kur.sh'ta açık) + gerçek PG köprüsü + O.TEST_KOK (HTTPS) adresi —
// o4-yerel-kopya / K17 / K18 düzeneği. Hazırlık uygulama yollarıyla (oturumlu stk_yaz / stk2_* / alt_yaz, e8-birlesik gibi); yalnız kullanıcı
// listesi (tanimlar.kullanicilar) sunucu sahibi bağlantısıyla yazılır (o4 ile aynı).
// ROL cg: bütün modüllerde tam işlem yetkisi, FİYAT GÖRME İZNİ YOK (fiyat: {}).
// ADIMLAR
//   Y1 (beden geri ekle) cg sipariş düzenleme formunda Siyah satırının boş 42 kutusuna 3 yazar → kaydet. 325 `bedenGeriEkle` şablonu ilk kalemden
//      kopyalar (gizliAlanlar dahil). Beklenen: sunucuda yeni kalem 42 × 3, fiyat NULL (0 DEĞİL); 40 / 41 fiyatları aynen; KR168 yok.
//   Y2 (Kalem ekle formu) cg aynı formun "Kalem ekle" alanından ürün + renk + 43 × 5 ekler → kaydet. Formda birim fiyat kutusu YOK ("gizli"),
//      tutar hücresinde NaN yok. Beklenen: yeni kalem 43 × 5, fiyat NULL (ürünün satış fiyatı ya da 0 YAZILMAZ); öteki kalemler aynen; KR168 yok.
//   P  (satın alma planlaması) cg sipariş kartı → Tedarik Planlama → Siyah satırı "Alış Siparişi", 40 için 4 (kalan 10 → kısmi), öteki ölçüler
//      boş → tedarikçi → Onayla. Beklenen: ALS- alış siparişi sunucuda (cari tedarikçi, kalem 40 × 4, fiyat NULL — ürünün alış fiyatı ya da 0 değil);
//      satış kalemi bölündü: planlanan 4 + kalan 6, İKİSİNDE de fiyat 71717.17 aynen; KR168 yok; kartlarda gizli fiyat tohumu yok, NaN yok.
//   Son: Yönetici (fiyatı gören) aynı satış kartında fiyatları görür (maske fazla kapatmıyor) — yalnız ekran.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k20-e4-fiyatsiz-ekran.js   (PGHOST/PGUSER)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execSync, execFileSync } = require("child_process");
const { Client } = require("pg");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");

const KOK = path.resolve(__dirname, "..", "..");
const KUR = path.join(KOK, "stok-v2", "temiz-kurulum", "kur.sh");
const DB = `k20_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

// Ayırt edici tohumlar: ekranda / yerel kopyada görünürse sızıntı.
const F40 = 71717.17, F41 = 72727.27, URUN_SATIS = 53535.35, URUN_ALIS = 61616.16;
const trSayi = (x) => Number(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TOHUM = [F40, F41, URUN_SATIS, URUN_ALIS].flatMap((x) => [trSayi(x), String(x)]);

const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const tam = Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }]));
const K = {
  yon: { id: "k20-y", ad: "K20 Yönetici", kullaniciAdi: "k20yon", eposta: "k20yon@atolye.local", rol: "Yönetici", yetkiler: tam, bulutHesabi: true },
  cg: { id: "k20-cg", ad: "K20 Fiyatsız", kullaniciAdi: "k20cg", eposta: "k20cg@atolye.local", rol: "Kullanıcı", yetkiler: { ...tam }, bulutHesabi: true },
};

let gecen = 0, kalan = 0;
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  yaz(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gozlem = (ad, g) => yaz(`  · [${ad}] ${JSON.stringify(g)}`);

// ── Taban + hazırlık ──
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
let c;
async function oturum(eposta, q, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(q, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
async function hazirla() {
  execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: K.yon.eposta }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const hz = [];
  const adim = async (ad, q, p) => { const y = await oturum(K.yon.eposta, q, p); hz.push(`${ad}:${y.ok ? "ok" : `ret ${y.kod} ${String(y.ileti).slice(0, 140)}`}`); return y; };
  await adim("renk/beden", "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: ["40", "41", "42", "43"].map((b) => ({ id: `b-${b}`, ad: b, tip: "Beden" })) })]);
  await adim("ürün", `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani) values
    ('u-e4', 'E4 Ayakkabı', 'Mamul', 'Çift', 'Beden', ${URUN_ALIS}, 'TRY', ${URUN_SATIS}, 'TRY', 20)`);
  await adim("varyantlar", "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: ["40", "41", "42", "43"].map((b) =>
    ({ urunId: "u-e4", renkId: "r-siyah", renk: "Siyah", olcuId: `b-${b}`, olcu: b })) })]);
  const V = {}; for (const r of (await c.query("select v.id, o.ad from stk_varyant v join stk_olcu o on o.id = v.olcu_id where v.urun_id = 'u-e4' and v.aktif")).rows) V[r.ad] = r.id;
  const DM = (await adim("depo", "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim", "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("stok ayarı", "select stk2_urun_stok_ayar('u-e4', $1, $2, 0, null)", [BCF, DM]);
  await adim("cariler", `insert into cariler (id, unvan, tip, ek) values ('c-ted', 'E4 Tedarikçi', 'Tedarikçi', '{}'::jsonb), ('c-mus', 'E4 Müşteri', 'Müşteri', '{}'::jsonb)`);
  await adim("sipariş", "insert into siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ('ss-e4', 'SS-E4', 'Satış', 'c-mus', 'Bekliyor', '2026-12-17')");
  await adim("kalemler", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    { id: "sk-40", siparis_id: "ss-e4", urun_id: "u-e4", urun_ad: "E4 Ayakkabı", renk: "Siyah", beden: "40", miktar: 10, birim: "Çift", fiyat: F40, para_birimi: "TRY", sira: 0,
      ek: { stk2: { varyant_id: V["40"], birim_id: BCF } } },
    { id: "sk-41", siparis_id: "ss-e4", urun_id: "u-e4", urun_ad: "E4 Ayakkabı", renk: "Siyah", beden: "41", miktar: 10, birim: "Çift", fiyat: F41, para_birimi: "TRY", sira: 1,
      ek: { stk2: { varyant_id: V["41"], birim_id: BCF } } }] } })]);
  return { hz, V };
}
const kalemler = () => sql("select coalesce(string_agg(beden || ':' || (miktar::float8)::text || '|' || coalesce(fiyat::text, 'null') || coalesce('|' || (planlama->>'tip'), ''), ',' order by beden, miktar), '') from public.siparis_kalemleri where siparis_id = 'ss-e4'");
const kalem42 = () => sql("select string_agg((miktar::float8)::text || '|' || coalesce(fiyat::text, 'null'), ',') from public.siparis_kalemleri where siparis_id = 'ss-e4' and beden = '42'");
const kalem = (id) => sql(`select (miktar::float8)::text || '|' || coalesce(fiyat::text, 'null') from public.siparis_kalemleri where id = ${tirnak(id)}`) || "yok";

(async () => {
  yaz(`# K20 — E-4 kalan ekran ölçümü (fiyatsız yeni kalem + satın alma planlaması); uygulama ${SURUM}; taban taze kur.sh (${O.TEST_KOK ? "HTTPS TEST_KOK" : "yerel adres"})`);
  const { hz, V } = await hazirla();
  k_("H hazırlık (uygulama yolları, Yönetici oturumu)", hz.filter((x) => !x.endsWith(":ok")), []);
  k_("H 'siparis' mali gizlilik bayrağı açık (kur.sh)", sql("select public.mali_gizlilik_etkin('siparis')"), "t");
  k_("H tohum kalemler", kalemler(), `40:10|${F40},41:10|${F41}`);
  gozlem("H varyant sayısı (40-43)", Object.keys(V).length);

  const k = kopruKur({ veritabani: DB });
  const ag = { kr168: [], hata: [] };
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false,
    adres: O.TEST_KOK ? O.TEST_KOK + "test.html" : "https://atolye-test.invalid/test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await k.bagla(s);
      s.on("response", (y) => { if (y.status() >= 400 && /\/rest\/v1\//.test(y.url())) y.text().then((t) => {
        const yol = y.request().method() + " " + y.request().url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "");
        if (/KR168/.test(t)) ag.kr168.push(yol);
        if (y.request().method() !== "GET") ag.hata.push(`${y.status()} ${yol} ${t.slice(0, 140)}`); }).catch(() => {}); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return true; await sayfa.waitForTimeout(150); } return false; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const gir = async (kim) => {
    await basla();
    for (let i = 0; i < 4 && !(await menuVar()); i++) {
      if (await bekle(async () => (await sifreGorunur()) || (await menuVar()), 15000) && await sifreGorunur()) {
        await sayfa.locator('input:not([type="password"]):visible').first().fill(K[kim].kullaniciAdi);
        await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
        await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
      }
      if (!(await bekle(menuVar, 15000))) await basla();
    }
    await sayfa.waitForTimeout(3000);
    return menuVar();
  };
  const cikis = async () => {
    await sayfa.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); });
    await sayfa.waitForTimeout(500);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^(Evet|Çıkış Yap|Çık)$/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
    await sayfa.waitForTimeout(2500);
  };
  const kartAc = async (no) => {
    await sayfa.keyboard.press("Escape").catch(() => {}); await sayfa.waitForTimeout(300);
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(900);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    await sayfa.evaluate((n) => { const d = [...document.querySelectorAll("div")].filter((x) => x.textContent.includes(n) && x.getBoundingClientRect().width > 0).pop(); if (d) d.click(); }, no);
    await sayfa.waitForTimeout(800);
    await sayfa.locator('button[title^="Tam ekran aç"]:visible').first().click().catch(() => {});
    await sayfa.waitForTimeout(900);
  };
  const kartMetni = (sid) => sayfa.evaluate((sid) => [...document.querySelectorAll(sid ? `[data-siparis-karti="${sid}"]` : "[data-siparis-karti]")].map((d) => d.innerText).join("\n").replace(/\s+/g, " "), sid);
  const tara = (ad, m, gizli) => {
    k_(`${ad}: gizli fiyat tohumu yok`, TOHUM.filter((t) => String(m).includes(t)), []);
    k_(`${ad}: NaN / undefined yok`, /\bNaN\b|undefined/.test(String(m)), false);
    if (gizli) k_(`${ad}: "gizli" yazıyor`, /gizli/i.test(String(m)), true);
  };
  const duzenleAc = async () => {
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Düzenle/.test(x.title || "") && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(800);
    return (await sayfa.locator('[data-siparis-duzenleme="ss-e4"]').count()) > 0;
  };
  const formMetni = () => sayfa.evaluate(() => ((document.querySelector("[data-siparis-duzenleme]") || {}).innerText || "").replace(/\s+/g, " "));
  const kaydet = async () => { await sayfa.locator("[data-siparis-duzenle-kaydet]").click(); await sayfa.waitForTimeout(3000);
    return !(await sayfa.locator("[data-siparis-duzenleme]").count()); };
  const bekleSql = async (f, kosul, n = 20) => { let v = f(); for (let i = 0; i < n && !kosul(v); i++) { await sayfa.waitForTimeout(500); v = f(); } return v; };

  try {
    yaz("\n■ cg (fiyat görme izni yok) girer");
    k_("cg açıldı", await gir("cg"), true);
    await kartAc("SS-E4");
    k_("cg sipariş kartı açıldı", (await sayfa.locator('[data-siparis-karti="ss-e4"]').count()) > 0, true);
    tara("cg kart (önce)", await kartMetni("ss-e4"), true);

    // ── Y1 beden geri ekle ──
    yaz("\n■ Y1 · düzenleme formu, Siyah satırının boş 42 kutusu (beden geri ekle) → 3");
    k_("Y1 düzenleme formu açıldı", await duzenleAc(), true);
    const kutu42 = sayfa.locator('tr[data-form-kalem-satiri="serbest"] [data-form-kalem-beden-ekle="42"]').first();
    k_("Y1 42 kutusu var", (await kutu42.count()) > 0, true);
    await kutu42.fill("3"); await kutu42.blur(); await sayfa.waitForTimeout(400);
    tara("Y1 form", await formMetni(), true);
    k_("Y1 form kaydedildi", await kaydet(), true);
    const y1 = await bekleSql(kalemler, (v) => v.includes("42:"));
    k_("Y1 sunucu: 42 × 3 fiyat NULL (0 değil), 40/41 fiyatları aynen", y1, `40:10|${F40},41:10|${F41},42:3|null`);

    // ── Y2 Kalem ekle formu ──
    yaz("\n■ Y2 · düzenleme formu, Kalem ekle alanı: E4 Ayakkabı / Siyah / 43 × 5");
    k_("Y2 düzenleme formu açıldı", await duzenleAc(), true);
    await sayfa.locator('[data-siparis-duzenleme] input[placeholder="Model ara…"]').first().click(); await sayfa.waitForTimeout(300);
    await sayfa.locator("[data-siparis-duzenleme] button", { hasText: "E4 Ayakkabı" }).first().click({ timeout: 5000 }); await sayfa.waitForTimeout(400);
    const rk = sayfa.locator("[data-siparis-duzenleme] [data-siparis-renk-arama]").first();
    await rk.click(); await rk.fill("Siyah"); await sayfa.waitForTimeout(250);
    gozlem("Y2 seçilen ürün / renk önerileri", await sayfa.evaluate(() => ({
      urun: ((document.querySelector('[data-siparis-duzenleme] input[placeholder="Model ara…"]') || {}).value || ""),
      oneri: [...document.querySelectorAll("[data-aramali-oneri]")].map((x) => x.getAttribute("data-aramali-oneri")),
      renkKutusu: [...document.querySelectorAll("[data-siparis-duzenleme] [data-siparis-renk-arama]")].map((x) => [x.value, x.disabled, x.placeholder]) })));
    // Tam yazılan renk listedeyse kendiliğinden seçilir (325 AramaliMetin onDegis) — öneri listesi boşalır; varsa öneriye de basılır.
    const oneri = sayfa.locator('[data-siparis-duzenleme] [data-aramali-oneri="Siyah"]');
    if (await oneri.count()) await oneri.first().dispatchEvent("mousedown", {}, { timeout: 5000 });
    await sayfa.waitForTimeout(300);
    await sayfa.locator('[data-siparis-duzenleme] [data-olcu-miktar="43"]').first().fill("5", { timeout: 5000 }); await sayfa.waitForTimeout(300);
    k_("Y2 birim fiyat kutusu YOK, yerinde gizli hücre", [await sayfa.locator("[data-siparis-duzenleme] [data-siparis-birim-fiyat]").count(),
      await sayfa.locator("[data-siparis-duzenleme] [data-siparis-birim-fiyat-gizli]").count() > 0], [0, true]);
    gozlem("Y2 tutar hücresi (eklemeden önce)", await sayfa.evaluate(() => [...document.querySelectorAll("[data-siparis-duzenleme] [data-siparis-kalem-tutar]")].map((x) => x.innerText.trim())));
    await sayfa.locator("[data-siparis-duzenleme] [data-kalemlere-ekle]:visible").first().click(); await sayfa.waitForTimeout(500);
    tara("Y2 form (eklendikten sonra)", await formMetni(), true);
    k_("Y2 form kaydedildi", await kaydet(), true);
    const y2 = await bekleSql(kalemler, (v) => v.includes("43:"));
    k_("Y2 sunucu: 43 × 5 fiyat NULL (ürün fiyatı / 0 yazılmadı), öteki kalemler aynen", y2, `40:10|${F40},41:10|${F41},42:3|null,43:5|null`);
    k_("Y KR168 yok", ag.kr168, []);
    tara("Y cg kart (sonra)", await kartMetni("ss-e4"), true);

    // ── P satın alma planlaması ──
    yaz("\n■ P · Tedarik Planlama: Siyah → Alış Siparişi, 40 × 4 (kısmi), tedarikçi E4 Tedarikçi → Onayla");
    const alisOnce = sql("select count(*) from public.siparisler where tip = 'Alış'");
    await sayfa.locator('[data-siparis-karti="ss-e4"] [data-kart-bolum="planlama"]').first().click({ timeout: 5000 }); await sayfa.waitForTimeout(600);
    const sec = await sayfa.evaluate(() => {
      const s = [...document.querySelectorAll('[data-siparis-karti="ss-e4"] select')].find((x) => [...x.options].some((o) => o.value === "Satınalma") && x.getBoundingClientRect().width > 0);
      if (!s) return false; s.setAttribute("data-k20-tip", "1"); return true; });
    k_("P plan satırı tip seçimi var", sec, true);
    await sayfa.locator('[data-k20-tip="1"]').selectOption("Satınalma"); await sayfa.waitForTimeout(500);
    // Beden kutuları: kalan değerle dolu gelir (renkTipiDegistir) → 40 = 4, ötekiler boş (0 → girdi dışı).
    const kutular = await sayfa.evaluate(() => {
      const tr = document.querySelector('[data-k20-tip="1"]').closest("tr");
      const tablo = tr.closest("table"); const bas = [...tablo.querySelectorAll("thead th")].map((h) => h.innerText.trim());
      return [...tr.querySelectorAll("td")].map((td, i) => ({ i, bas: bas[i], kutu: !!td.querySelector('input[type="number"]'), deger: (td.querySelector('input[type="number"]') || {}).value }));
    });
    gozlem("P satır hücreleri (başlık / kutu / ilk değer)", kutular.filter((x) => x.kutu).map((x) => `${x.bas}=${x.deger}`));
    for (const h of kutular.filter((x) => x.kutu)) {
      const inp = sayfa.locator('[data-k20-tip="1"]').locator("xpath=ancestor::tr").locator("td").nth(h.i).locator('input[type="number"]');
      await inp.fill(/(^|\D)40(\D|$)/.test(String(h.bas)) ? "4" : "");
    }
    await sayfa.waitForTimeout(300);
    const ted = await sayfa.evaluate(() => {
      const s = [...document.querySelectorAll('[data-siparis-karti="ss-e4"] select')].find((x) => [...x.options].some((o) => o.textContent.trim() === "E4 Tedarikçi") && !x.hasAttribute("data-planlama-toplu-tedarikci") && x.getBoundingClientRect().width > 0);
      if (!s) return false; s.setAttribute("data-k20-ted", "1"); return true; });
    k_("P tedarikçi seçimi var", ted, true);
    await sayfa.locator('[data-k20-ted="1"]').selectOption("c-ted"); await sayfa.waitForTimeout(300);
    tara("P plan formu", await kartMetni("ss-e4"));
    const onay = sayfa.locator('[data-siparis-karti="ss-e4"] button.btn-primary', { hasText: "Onayla" }).first();
    k_("P Onayla etkin (fiyat izni yüzünden kapalı değil)", await onay.isEnabled(), true);
    await onay.click(); await sayfa.waitForTimeout(3500);
    const alisSonra = await bekleSql(() => sql("select count(*) from public.siparisler where tip = 'Alış'"), (v) => v !== alisOnce);
    k_("P alış siparişi sunucuda oluştu (+1)", [alisOnce, alisSonra], ["0", "1"]);
    const als = sql("select s.siparis_no || '|' || s.cari_id || '|' || s.durum || '|' || coalesce(string_agg(k.beden || ':' || (k.miktar::float8)::text || '|' || coalesce(k.fiyat::text, 'null'), ','), '-') from public.siparisler s left join public.siparis_kalemleri k on k.siparis_id = s.id where s.tip = 'Alış' group by s.id");
    k_("P ALS: tedarikçi, kalem 40 × 4, fiyat NULL (ürün alış fiyatı / 0 değil)", als.replace(/^ALS-\d+/, "ALS-n"), "ALS-n|c-ted|Bekliyor|40:4|null");
    const pSat = await bekleSql(kalemler, (v) => /Satınalma/.test(v));
    k_("P satış kalemi bölündü: 40 planlanan 4 + kalan 6, İKİSİNDE de fiyat aynen; ötekiler aynen", pSat,
      `40:4|${F40}|Satınalma,40:6|${F40},41:10|${F41},42:3|null,43:5|null`);
    k_("P KR168 yok", ag.kr168, []);
    gozlem("P yazma hataları (4xx/5xx, GET dışı)", ag.hata);
    tara("P cg satış kartı (sonra)", await kartMetni("ss-e4"), true);
    const alsNo = sql("select siparis_no from public.siparisler where tip = 'Alış' limit 1");
    if (alsNo) {
      await kartAc(alsNo);
      const alsMetin = await kartMetni();
      k_("P cg ALS kartı açıldı", alsMetin.includes(alsNo), true);
      tara("P cg ALS kartı", alsMetin, true);
    }
    k_("cg sayfa hatası yok", hatalar, []);

    // ── Yönetici: maske fazla kapatmıyor ──
    yaz("\n■ Yönetici (fiyatı gören) aynı kartta fiyatları görür");
    await sayfa.keyboard.press("Escape").catch(() => {});
    await cikis(); await basla();
    k_("yon açıldı", await gir("yon"), true);
    await kartAc("SS-E4");
    const yk = await kartMetni("ss-e4");
    // Kart satırı renk başına BİRİM ARALIĞI yazar (en düşük–en yüksek) — tek kalem fiyatı değil (ilk koşuda F40 arandı: seçici düzeltildi).
    k_("yon kartta fiyat görünür (birim aralığının üst ucu 41 fiyatı)", yk.includes(trSayi(F41)), true);
    // Fiyatı EKSİK kalem (NULL) fiyatı gören kullanıcıya 0 olarak gösterilmemeli (934 kararı: boş mali tutar sessizce sıfıra dönüşmez).
    const aralik = (yk.match(/Çift\s+(\S+)–/) || [])[1] || null;
    k_("yon kartta eksik fiyat birim aralığında 0 olarak yazılmıyor", aralik === null || !/^0(,0+)?$/.test(aralik), true);
    // B-3 (1.744.949): eksik fiyatlı siparişin toplamı rakam olarak sunulmaz — "fiyat eksik"; renk satırı bilinen aralık + "fiyat eksik".
    const genelTutar = await sayfa.evaluate(() => ((document.querySelector('[data-siparis-karti="ss-e4"] [data-siparis-genel-tutar]') || {}).innerText || "").trim());
    k_("B-3 yon genel toplam: 'fiyat eksik' (rakam değil)", genelTutar, "fiyat eksik");
    k_("B-3 yon renk satırı: bilinen aralık + 'fiyat eksik'", yk.includes(`${trSayi(F40).replace(/,00$/, "")}–${trSayi(F41).replace(/,00$/, "")} ₺ · fiyat eksik`), true);
    gozlem("B-3 yon renk satırı metni", (yk.match(/Siyah.{0,140}/) || [""])[0]);
    k_("yon kartta NaN / undefined yok", /\bNaN\b|undefined/.test(yk), false);
    gozlem("yon kartta 42/43 (fiyatı boş kalem) için yazılan — 0,00 mı eksik mi", (yk.match(/.{0,40}\b4[23]\b.{0,60}/g) || []).slice(0, 4));
    k_("son sunucu durumu değişmedi", kalemler(), `40:4|${F40}|Satınalma,40:6|${F40},41:10|${F41},42:3|null,43:5|null`);
    // Y3 — fiyatı GÖREN kullanıcı fiyatı EKSİK (NULL) kalemin yalnız miktarını değiştirir: eksik fiyat 0'a dönmemeli (035 `k.birimFiyat || 0`).
    yaz("\n■ Y3 · Yönetici, fiyatı eksik 42 kaleminin miktarını 3 → 4 yapar (fiyat kutusuna dokunmadan)");
    gozlem("Y3 önce 42", kalem42());
    k_("Y3 düzenleme formu açıldı", await duzenleAc(), true);
    const hedef = await sayfa.evaluate(() => {
      const f = document.querySelector("[data-siparis-duzenleme]");
      for (const tr of f.querySelectorAll('tr[data-form-kalem-satiri="serbest"]')) {
        const bas = [...tr.closest("table").querySelectorAll("thead th")].map((h) => h.innerText.trim());
        const i = bas.indexOf("42"); if (i < 0) continue;
        const inp = tr.children[i] && tr.children[i].querySelector('input[type="number"]:not([data-form-kalem-beden-ekle])');
        if (inp) { inp.setAttribute("data-k20-hedef", "1"); return { deger: inp.value, fiyatKutulari: [...tr.querySelectorAll('input[type="number"]')].map((x) => x.value) }; }
      }
      return null; });
    gozlem("Y3 42 kutusu / satırdaki sayı kutuları", hedef);
    gozlem("Y3 formda 42 satırı metni", ((await formMetni()).match(/Siyah.{0,160}/) || [""])[0]);
    if (hedef) {
      const h = sayfa.locator('[data-k20-hedef="1"]'); await h.fill("4"); await h.blur(); await sayfa.waitForTimeout(300);
      k_("Y3 form kaydedildi", await kaydet(), true);
      const y3 = await bekleSql(kalem42, (v) => v.startsWith("4|"));
      k_("Y3 42 kalemi: miktar 4, fiyat hâlâ NULL (0'a dönmedi)", y3, "4|null");
      k_("Y3 öteki fiyatı eksik kalemler aynen NULL", sql("select string_agg(beden || ':' || coalesce(fiyat::text, 'null'), ',' order by beden) from public.siparis_kalemleri where siparis_id = 'ss-e4' and beden in ('43')"), "43:null");
    } else k_("Y3 42 kutusu bulundu", false, true);
    gozlem("Y3 sonrası bütün kalemler", kalemler());
    k_("yon sayfa hatası yok", hatalar, []);
  } catch (e) { k_("beklenmeyen hata", String(e && e.message || e).split("\n")[0].slice(0, 200), null); } finally {
    await tarayici.close().catch(() => {});
    if (k.kapat) await k.kapat().catch(() => {});
    await c.end().catch(() => {});
    if (!process.env.K20_TUT) execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`);   // yalnız bu sınamanın kendi kopyası
  }
  yaz(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  fs.writeFileSync(path.join(__dirname, "k20-e4-fiyatsiz-ekran-sonuc.txt"), satirlar.join("\n").split(KOK).join("<kök>") + "\n");
  process.exit(kalan ? 2 : 0);
})();
