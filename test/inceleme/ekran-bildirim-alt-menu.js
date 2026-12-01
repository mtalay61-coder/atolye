#!/usr/bin/env node
// EKRAN · BİLDİRİM ALT MENÜYÜ ÖRTMESİN (v1.744.87). Kullanıcı: "Bildirim alt menüyü örtmesin. Test yalnız bildirimin kaybolmasını beklemesin;
// bildirim görünürken menüden geçişi de doğrulasın." (BULGU-BILDIRIM-ALT-CUBUK.md: telefonda bildirim ~8 sn alt çubuğun ve "Tümü"nün
// üstünde duruyordu; o sürede menüden hiçbir ekrana geçilemiyordu.)
// Yerel kip; açılışta çıkan gerçek bildirim (tohumdaki başlangıç stoğu → "… açılış fişine bağlandı") kullanılır, yoksa sınama KALIR
// (bildirimsiz ölçüm geçerli sayılmaz). HİÇBİR ADIM bildirimin kaybolmasını BEKLEMEZ; her ölçümde bildirimin o anda görünür olduğu da kayda geçer.
//   Telefon (390×844, 360×640): 1 bildirim ile alt çubuk üst üste binmiyor · 2 çubuğun her düğmesinin ve "Tümü"nün ortasındaki en üst öğe
//   kendisi · 3 bildirim görünürken "Tümü" → "Ürün Stok" tıklanır (zorlamasız) → ekran Ürün Stok'a geçer · 4 açık "Tümü" listesinin öğeleri
//   bildirimin üstünde · 5 bildirim hâlâ okunur ve dokununca kapanır.
//   Tablet (820×1180) ve masaüstü (1400×950): bildirim sol altta, alt kenarı 12 px (yeri değişmedi); üst menü öğeleri önde.
const path = require("path"), fs = require("fs");
const { uygulamaAc } = require(path.join(__dirname, "..", "ortak.js"));
const { TOHUM } = require(path.join(__dirname, "..", "tohum.js"));
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };

async function ac(en, boy) {
  const { tarayici, sayfa } = await uygulamaAc({ ...TOHUM }, { hataYaz: false });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  // Görünüm açılıştan önce geçerli olsun (mobil düzen ilk karede seçilir) — ekran-sekme-gecis ile aynı yol.
  await sayfa.setViewportSize({ width: en, height: boy }); await sayfa.reload(); await sayfa.waitForTimeout(300);
  await sayfa.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
  // Bildirim çıkana kadar (en çok 6 sn) — KAYBOLMASI beklenmez.
  for (let i = 0; i < 60; i += 1) { if (await sayfa.locator("[data-toast]").count()) break; await sayfa.waitForTimeout(100); }
  return { tarayici, sayfa, hatalar };
}
const bildirim = (s) => s.evaluate(() => { const t = document.querySelector("[data-toast]"); if (!t) return null; const r = t.getBoundingClientRect();
  return { metin: t.textContent.trim().slice(0, 70), ust: Math.round(r.top), alt: Math.round(r.bottom), sol: Math.round(r.left), altBosluk: Math.round(innerHeight - r.bottom) }; });

async function telefon(en, boy) {
  yaz(`\n══ Telefon ${en}×${boy}`);
  const { tarayici, sayfa: s, hatalar } = await ac(en, boy);
  const b0 = await bildirim(s);
  yaz(`  bildirim: ${JSON.stringify(b0)}`);
  k_("0 · ölçüm bildirim GÖRÜNÜRKEN yapılıyor (açılış bildirimi var)", !!b0, true);
  // 1–2: çakışma ve en üst öğe
  const olc = await s.evaluate(() => {
    const nav = document.querySelector("nav.mobile-tabs"); const t = document.querySelector("[data-toast]");
    if (!nav) return { nav: false };
    const nr = nav.getBoundingClientRect(); const tr = t ? t.getBoundingClientRect() : null;
    const dugmeler = [...nav.querySelectorAll("button, a")].filter((x) => x.getBoundingClientRect().width > 0);
    const ortulen = dugmeler.filter((d) => { const r = d.getBoundingClientRect(); const u = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(u && (u === d || d.contains(u))); })
      .map((d) => d.getAttribute("data-mobil-tumu") ? "Tümü" : (d.textContent || "").trim().slice(0, 14));
    return { nav: true, cakisma: tr ? Math.max(0, Math.round(tr.bottom - nr.top)) : null, dugme: dugmeler.length, ortulen, bildirimVar: !!t };
  });
  yaz(`  alt çubuk ${olc.dugme} düğme · bildirimin çubuğa taşan kısmı ${olc.cakisma} px · örtülen ${JSON.stringify(olc.ortulen)}`);
  k_("1 · bildirim alt çubukla üst üste binmiyor (taşma 0 px)", [olc.bildirimVar, olc.cakisma], [true, 0]);
  k_("2 · bildirim görünürken alt çubuğun hiçbir düğmesi (\"Tümü\" dahil) örtülü değil", olc.ortulen, []);
  // 3–4: bildirim görünürken menüden geçiş (zorlamasız tıklama: Playwright örtülü öğeye tıklamayı reddeder)
  const once3 = await bildirim(s);
  const t1 = await s.locator("[data-mobil-tumu]:visible").first().click({ timeout: 2500 }).then(() => true).catch((e) => String(e.message || e).split("\n")[0].slice(0, 120));
  await s.waitForTimeout(250);
  const liste = await s.evaluate(() => {
    const o = [...document.querySelectorAll("[data-mobil-menu-modul]")].filter((x) => x.getBoundingClientRect().width > 0);
    const ortulen = o.filter((d) => { const r = d.getBoundingClientRect(); const u = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(u && (u === d || d.contains(u))); }).map((d) => d.getAttribute("data-mobil-menu-modul"));
    return { oge: o.length, ortulen, bildirimVar: !!document.querySelector("[data-toast]") };
  });
  yaz(`  "Tümü" tıklaması: ${t1 === true ? "oldu" : t1} · liste ${liste.oge} öğe · bildirim o anda ${liste.bildirimVar ? "GÖRÜNÜR" : "yok"} · örtülen ${JSON.stringify(liste.ortulen)}`);
  k_("4 · açık \"Tümü\" listesinde hiçbir öğe bildirimin altında değil", [liste.oge > 0, liste.ortulen], [true, []]);
  const t2 = t1 === true ? await s.locator('[data-mobil-menu-modul="mamulstok"]:visible').first().click({ timeout: 2500 }).then(() => true).catch((e) => String(e.message || e).split("\n")[0].slice(0, 120)) : "atlandı (Tümü tıklanamadı)";
  await s.waitForTimeout(700);
  const sonra3 = await s.evaluate(() => {
    const h = [...document.querySelectorAll("h1,h2,h3,div,span")].find((e) => e.children.length === 0 && /^Ürün Stok/.test((e.textContent || "").trim()) && e.getBoundingClientRect().width > 0);
    return { urunStokBaslik: !!h, liste: !!document.querySelector("[data-mobil-menu-modul]:not([hidden])") && [...document.querySelectorAll("[data-mobil-menu-modul]")].some((x) => x.getBoundingClientRect().width > 0) };
  });
  yaz(`  "Ürün Stok" tıklaması: ${t2 === true ? "oldu" : t2} · tıklamadan önce bildirim: ${once3 ? "GÖRÜNÜR" : "yok"} · sonra ekran: ${JSON.stringify(sonra3)}`);
  k_("3 · bildirim GÖRÜNÜRKEN \"Tümü\" → \"Ürün Stok\" (zorlamasız tıklama) ekranı Ürün Stok'a geçirir", [!!once3, liste.bildirimVar, t1, t2, sonra3.urunStokBaslik, sonra3.liste], [true, true, true, true, true, false]);
  // 5: bildirim okunur ve dokununca kapanır (yeni bildirim yoksa açılış bildirimi zaten kapanmış olabilir — o durum ölçülemez, KALIR)
  const b5 = await bildirim(s);
  let kapandi = null;
  // Bildirimler SIRAYLA gösterilir: dokunulan kapanınca sıradaki hemen çıkabilir. Ölçü "ekranda bildirim kalmadı" değil, DOKUNULAN bildirimin
  // (metniyle) kapanması — ilk koşuda (13/1) sıradaki bildirim çıktığı için kapanma görülmemişti.
  if (b5) { await s.locator("[data-toast]").first().click({ timeout: 2000 }).catch(() => {}); await s.waitForTimeout(300); const b6 = await bildirim(s); kapandi = !b6 || b6.metin !== b5.metin; if (b6) yaz(`  dokunduktan sonra sıradaki bildirim: ${b6.metin}`); }
  yaz(`  dokunmadan önce bildirim: ${JSON.stringify(b5)}`);
  k_("5 · bildirim hâlâ okunur (metin dolu) ve dokununca kapanır", [!!(b5 && b5.metin), kapandi], [true, true]);
  if (hatalar.length) yaz(`  sayfa hatası: ${JSON.stringify(hatalar)}`);
  await tarayici.close();
}

async function genis(ad, en, boy) {
  yaz(`\n══ ${ad} ${en}×${boy}`);
  const { tarayici, sayfa: s } = await ac(en, boy);
  const b = await bildirim(s);
  const nav = await s.evaluate(() => { const n = document.querySelector("nav.mobile-tabs"); return !!n && getComputedStyle(n).display !== "none"; });
  yaz(`  bildirim: ${JSON.stringify(b)} · alt çubuk ${nav ? "görünür" : "yok"}`);
  // Masaüstü düzeni: alt çubuk yok, yer eski hâliyle (sol alt, alt boşluk 12 px). Tabletin düzeni telefon ise telefon ölçüsü uygulanır.
  if (nav) k_(`${ad} · alt çubuk var: bildirim çubuğun üstünde`, !!b && b.altBosluk > 12, true);
  else k_(`${ad} · bildirim yeri değişmedi: sol alt, alt boşluk 12 px`, b && [b.sol, b.altBosluk], [12, 12]);
  await tarayici.close();
}

(async () => {
  yaz(`ekran-bildirim-alt-menu · istemci ${surum()}`);
  await telefon(390, 844);
  await telefon(360, 640);
  await genis("Tablet", 820, 1180);
  await genis("Masaüstü", 1400, 950);
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-bildirim-alt-menu-${surum()}.txt`), satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
