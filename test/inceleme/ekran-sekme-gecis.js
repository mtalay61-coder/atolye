#!/usr/bin/env node
// EKRAN · SEKME GEÇİŞİ — açık ürün kartı menüden / şeritten seçilen sekmeyi örtmemeli (30 Kasım). Kullanıcı: "Deneme Ürün kartı açıkken
// menüden 'Ürün Stok' seçiyorum. Sekmesi açılıyor ama ekran önceki ürün kartında kalıyor. Başka ekranlarda da benzeri oluyor. … menüden
// açılan veya zaten açık olan sekme seçildiğinde etkin sekme ve gösterilen içerik birlikte değişmeli. Ürün kartının açık kalması geçişi
// engellememeli." Yollar: Stok → ürün kartı → Ürün Stok; iki ürün kartı arasında geçiş; açık sekmeyi yeniden seçme — telefon ve tablet.
// ÖLÇÜ kullanıcının gördüğüdür: modül başlığının ORTASINDAKİ en üst öğe (elementFromPoint) başlığın kendisi mi (kart örtmüyor mu), kart
// penceresi görünüyor mu. Yerel kip (tarayıcı içi depo); sunucu gerekmez.
const path = require("path"), fs = require("fs");
const { uygulamaAc } = require(path.join(__dirname, "..", "ortak.js"));
const { TOHUM } = require(path.join(__dirname, "..", "tohum.js"));
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };

const tohum = () => {
  const t = { ...TOHUM };
  const stok = JSON.parse(t["stok:items"]);
  stok.push({ id: "hk1", ad: "TEST HAMMADDE", kategori: "Hammadde", birim: "adet", olcuTipi: "Beden", variants: [{ renk: "Standart", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] });
  stok.push({ id: "mk1", ad: "DENEME URUN", kategori: "Mamul", birim: "çift", olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "40", miktar: 0 }], hareketler: [], recete: [] });
  stok.push({ id: "mk2", ad: "IKINCI URUN", kategori: "Mamul", birim: "çift", olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "40", miktar: 0 }], hareketler: [], recete: [] });
  t["stok:items"] = JSON.stringify(stok);
  return t;
};

async function kos(ad, en, boy) {
  yaz(`\n══ ${ad} (${en}×${boy})`);
  const { tarayici, sayfa } = await uygulamaAc(tohum(), { hataYaz: false });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  // Görünüm boyutu açılıştan ÖNCE geçerli olsun (mobil düzen ilk karede seçilir): yeniden yükle ve sınama sayfasının kökünü çiz
  // (test.html yeniden yüklenince kendiliğinden çizilmez — senaryo-recete-genis ile aynı yol).
  await sayfa.setViewportSize({ width: en, height: boy }); await sayfa.reload(); await sayfa.waitForTimeout(300);
  await sayfa.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
  await sayfa.waitForTimeout(2500);
  const telefon = en < 720;
  // MENÜDEN MODÜL: telefonda "Tümü" → modül; tablette üst menü öğesi ([data-nav], kullanıcının Depo › Ürün Stok tıklaması).
  const menudenAc = async (anahtar, etiket) => {
    if (telefon) {
      // BİLDİRİM BEKLEMESİ: açılıştaki bildirim (ör. "… açılış fişine bağlandı") birkaç saniye alt çubuğun ÜSTÜNDE durur (gözlem, ayrı
      // bulgu); "Tümü" düğmesi gerçekten önde olana kadar (en çok 10 sn) beklenir ve bekleme kayda geçer.
      let bekleme = 0;
      for (; bekleme < 40; bekleme += 1) {
        const onde = await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-mobil-tumu]")].find((x) => x.getBoundingClientRect().width > 0); if (!b) return false; const r = b.getBoundingClientRect(); const u = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!u && (u === b || b.contains(u)); });
        if (onde) break; await sayfa.waitForTimeout(250);
      }
      if (bekleme) yaz(`  (alt çubuk ${bekleme * 250} ms başka bir öğenin — bildirimin — altında kaldı; beklendi)`);
      // Kısa bekleme ve hata yakalama: düzeltmeden önce kart alt çubuğu / "Tümü" listesini örtüyordu; tıklanamayan adım KAYDEDİLİR, sınama sürer.
      const t1 = await sayfa.locator("[data-mobil-tumu]:visible").first().click({ timeout: 5000 }).then(() => true).catch(() => false); await sayfa.waitForTimeout(400);
      const t2 = t1 && await sayfa.locator(`[data-mobil-menu-modul="${anahtar}"]:visible`).first().click({ timeout: 5000 }).then(() => true).catch(() => false);
      if (!t1 || !t2) { yaz(`  (menü tıklanamadı: ${!t1 ? "alt çubuk \"Tümü\" örtülü" : "\"Tümü\" listesinde " + anahtar + " örtülü"})`); await sayfa.keyboard.press("Escape").catch(() => {}); await sayfa.evaluate(() => { const m = document.querySelector("[data-mobil-menu]"); if (m) m.click(); }); }
    } else {
      await sayfa.evaluate((e) => { const b = document.querySelector(`[data-nav="${e}"]`); if (b) b.click(); }, etiket);
    }
    await sayfa.waitForTimeout(900);
  };
  const durum = async (baslik) => sayfa.evaluate((b) => {
    const kartlar = [...document.querySelectorAll("[data-urun-karti]")].filter((e) => getComputedStyle(e).display !== "none").map((e) => e.getAttribute("data-urun-karti"));
    const aday = [...document.querySelectorAll("h1,h2,h3,div,span")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() === b && e.getBoundingClientRect().width > 0);
    const onde = aday.some((e) => { const r = e.getBoundingClientRect(); const ust = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!ust && (ust === e || e.contains(ust)); });
    const pencereSekmeleri = [...document.querySelectorAll("[data-serit-pencere]")].filter((e) => e.getBoundingClientRect().width > 0).length;
    return { kartlar, baslikOnde: onde, pencereSekmeleri };
  }, baslik);
  // Satır ekranın ORTASINA kaydırılıp tıklanır: telefonda listenin son satırı sabit alt çubuğun hemen arkasına düşebiliyor, Playwright'ın
  // "görünür alana kaydır"ı onu çubuğun altında bırakıyor ve tıklama çubuğa gidiyordu (1.744.81 ilk koşu: kart hiç açılmadı). Tıklama
  // hatası artık SESSİZ geçmez, çıktıya yazılır.
  const kartAc = async (urunAd) => {
    const l = sayfa.locator(`text="${urunAd}" >> visible=true`).first();
    await l.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
    const h = await l.click({ timeout: 8000 }).then(() => null).catch((e) => String(e.message || e).split("\n").find((x) => /intercepts|Timeout/.test(x)) || "tıklanamadı");
    if (h) yaz(`  (kart satırı tıklanamadı: ${urunAd} — ${h.trim().slice(0, 160)})`);
    await sayfa.waitForTimeout(1200);
  };

  yaz(`■ 1 · Stok → TEST HAMMADDE kartı → menüden "Ürün Stok"`);
  await menudenAc("stok", "Stok"); await kartAc("TEST HAMMADDE");
  const d1a = await durum("Ürün Stok"); await menudenAc("mamulstok", "Ürün Stok"); const d1 = await durum("Ürün Stok");
  yaz(`  kart açıkken: ${JSON.stringify(d1a)} · menüden Ürün Stok sonrası: ${JSON.stringify(d1)}`);
  k_("1 · Ürün Stok başlığı ÖNDE, hiçbir kart görünmüyor; hammadde kartı şeritte (kapatılmadı)", [d1.baslikOnde, d1.kartlar, d1a.kartlar], [true, [], ["hk1"]]);

  yaz(`■ 2 · Ürün Stok → DENEME URUN kartı → menüden AYNI "Ürün Stok" (açık sekmeyi yeniden seçme)`);
  await kartAc("DENEME URUN"); const d2a = await durum("Ürün Stok");
  // Kartın iç durumunu işaretle: Barkodlar sekmesine geç (geri dönünce korunmuş olmalı).
  await sayfa.locator('[data-urun-karti="mk1"] button:has-text("Barkodlar"):visible').first().click({ timeout: 3000 }).catch(() => {}); await sayfa.waitForTimeout(400);
  await menudenAc("mamulstok", "Ürün Stok"); const d2 = await durum("Ürün Stok");
  yaz(`  kart açıkken: ${JSON.stringify(d2a)} · menüden yeniden Ürün Stok: ${JSON.stringify(d2)}`);
  k_("2 · kart açıkken başlık örtülü (kart önde); menüden yeniden seçince başlık ÖNDE, kart gizli", [d2a.baslikOnde, d2a.kartlar, d2.baslikOnde, d2.kartlar], [false, ["mk1"], true, []]);

  yaz(`■ 3 · İki ürün kartı arasında geçiş (şeritteki kart sekmeleri)`);
  await kartAc("IKINCI URUN"); const d3a = await durum("Ürün Stok");
  const kartSekmesi = async (ad2) => { await sayfa.locator(`[data-serit-pencere]:visible`, { hasText: ad2 }).first().click({ timeout: 4000 }).catch(() => {}); await sayfa.waitForTimeout(900); };
  await kartSekmesi("DENEME URUN"); const d3b = await durum("Ürün Stok");
  const barkodSekmesiKorundu = await sayfa.evaluate(() => { const k = document.querySelector('[data-urun-karti="mk1"]'); return !!k && /90\d{10}|Barkod/.test(k.innerText) && !!k.querySelector("table, svg"); });
  await kartSekmesi("IKINCI URUN"); const d3c = await durum("Ürün Stok");
  yaz(`  IKINCI açıldı: ${JSON.stringify(d3a)} · DENEME sekmesi: ${JSON.stringify(d3b)} · IKINCI sekmesi: ${JSON.stringify(d3c)} · DENEME'nin iç sekmesi korundu: ${barkodSekmesiKorundu}`);
  k_("3 · kartlar arasında geçiş: her tıklamada yalnız seçilen kart görünür; şeritte 3 kart sekmesi (hk1, mk1, mk2) kalır", [d3a.kartlar, d3b.kartlar, d3c.kartlar, d3c.pencereSekmeleri >= (telefon ? 0 : 3)], [["mk2"], ["mk1"], ["mk2"], true]);

  yaz(`■ 4 · IKINCI URUN kartı açıkken şeritteki "Ürün Stok" modül sekmesi (açık sekmeyi şeritten yeniden seçme)`);
  await sayfa.locator('[data-serit-sekme="mamulstok"]:visible').first().click({ timeout: 4000 }).catch(() => {}); await sayfa.waitForTimeout(900);
  const d4 = await durum("Ürün Stok"); yaz(`  ${JSON.stringify(d4)}`);
  k_("4 · şeritten modül sekmesi: başlık önde, kart gizli", [d4.baslikOnde, d4.kartlar], [true, []]);

  yaz(`■ 5 · Kart açıkken menüden BAŞKA modül ("Stok"), sonra kart sekmesiyle geri`);
  await kartSekmesi("DENEME URUN"); await menudenAc("stok", "Stok"); const d5 = await durum("Stok Yönetimi");   // Stok modülünün başlığı (100 TAB_TITLES)
  await kartSekmesi("DENEME URUN"); const d5b = await durum("Ürün Stok");
  yaz(`  menüden Stok: ${JSON.stringify(d5)} · kart sekmesiyle geri: ${JSON.stringify(d5b)}`);
  k_("5 · menüden Stok: \"Stok Yönetimi\" başlığı önde, kart gizli; kart sekmesiyle dönünce DENEME URUN görünür", [d5.baslikOnde, d5.kartlar, d5b.kartlar], [true, [], ["mk1"]]);
  yaz(`  sayfa hatası: ${JSON.stringify(hatalar)}`);
  await tarayici.close();
}

(async () => {
  yaz(`ekran-sekme-gecis · istemci ${surum()} · ISTEMCI_DIZIN ${ISTEMCI}`);
  await kos("TELEFON", 390, 844);
  await kos("TABLET", 820, 1180);
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-sekme-gecis-${surum()}.txt`), satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
