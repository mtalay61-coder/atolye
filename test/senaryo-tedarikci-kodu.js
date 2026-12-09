// SENARYO — STOK KARTINDA TEDARİKÇİ KODU (v1.744.370). Kullanıcı (9 Aralık): "Stok içerisine tedarikçi kodu alanı ekleyelim, bu
// tedarikçi seçildiğinde aktif olsun. Bu tedarikçi kodunu o tedarikçiden satın alım yaptığımızda satın almadan göreceğiz" + "stok giriş
// çıkışında tedarikçi kodundan da aratabileyim".
// Tohum: Deri (u1, hammadde) tedarikçisiz; Tedarikçi A (c1) ve ek Tedarikçi B (c4). AS-1: Tedarikçi A'dan Deri + Bot alış siparişi.
// Ölçülen:
//   1. Kart düzenleme: tedarikçi yokken kod kutusu PASİF; Tedarikçi A seçilince açık; kod yazılıp tedarikçi B'ye geçilince kod BOŞALIR;
//      A'ya dönüp kod yazılıp kaydedilince kayıtta tedarikciKodu, kartta "Kod: …".
//   2. Stok listesi araması tedarikçi koduyla Deri'yi bulur (ürün adı aranmadan).
//   3. Bağımsız Stok Girişi / Çıkışı: ürün kutusuna kodun bir parçası yazılınca öneride Deri + "Ted. kodu" rozeti; seçilince renk kutusu açılır.
//   4. Alış siparişi (yeni): cari Tedarikçi A + Deri → kod rozeti görünür; cari Müşteri/başka tedarikçi (B) → görünmez.
//   5. AS-1 alış sipariş kartı: Deri satırında kod rozeti (cari A), Bot'ta yok (kodu yok).
//   6. Kodsuz ürünün kaydına alan eklenmez (Bot kaydında tedarikciKodu anahtarı yok).
const { uygulamaAc, modulAc, cariSec, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

async function calistir() {
  const t = { ...TOHUM };
  const cariler = JSON.parse(TOHUM["cari:data"]);
  cariler.push({ id: "c4", unvan: "Tedarikçi B", tip: "Tedarikçi", hareketler: [], paraBirimi: "TRY" });
  t["cari:data"] = JSON.stringify(cariler);
  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2200);
  const gor = async (sec) => sayfa.evaluate((s) => [...document.querySelectorAll(s)].filter((x) => x.getBoundingClientRect().height > 0)
    .map((x) => x.textContent.replace(/\s+/g, " ").trim()), sec);
  const listedenAc = async (ad) => {
    await sayfa.evaluate((ad) => {
      const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === ad && e.children.length === 0);
      let p = el;
      for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
    }, ad);
    await sayfa.waitForTimeout(900);
  };
  const kartiKapat = async (ad) => {
    await sayfa.evaluate((b) => {
      const d = [...document.querySelectorAll("[data-serit-pencere]")].find((x) => x.getBoundingClientRect().height > 0 && x.textContent.trim() === b);
      const x = d && d.querySelector("button"); if (x) x.click();
    }, `Ürün: ${ad}`);
    await sayfa.waitForTimeout(600);
  };
  const urunKaydi = async (id) => ((await depoOku(sayfa, "stok:items")) || []).find((u) => u.id === id) || {};
  const kodKutusu = () => sayfa.locator("[data-urun-tedarikci-kodu]:visible").first();
  const kutuDurumu = async () => ({ pasif: await kodKutusu().isDisabled(), deger: await kodKutusu().inputValue() });
  const tedSec = async (id) => { await sayfa.locator("[data-urun-tedarikci]:visible").first().selectOption(id); await sayfa.waitForTimeout(200); };
  const sonuc = {};

  // 1. Kart düzenleme
  await modulAc(sayfa, "Stok"); await sayfa.waitForTimeout(700);
  await listedenAc("Deri");
  await sayfa.locator('[data-kart-eylem="duzenle"]:visible').first().click();
  await sayfa.waitForTimeout(500);
  sonuc.kart = { tedarikcisiz: await kutuDurumu() };
  await tedSec("c1");
  sonuc.kart.tedarikciASecili = await kutuDurumu();
  await kodKutusu().fill("TK-1610");
  await tedSec("c4");
  sonuc.kart.tedarikciDegisince = await kutuDurumu();
  await tedSec("c1");
  await kodKutusu().fill("TK-1610");
  await sayfa.locator('[data-kart-eylem="kaydet"]:visible').first().click();
  await sayfa.waitForTimeout(900);
  const deri = await urunKaydi("u1");
  sonuc.kart.kayit = { tedarikciId: deri.tedarikciId, tedarikciKodu: deri.tedarikciKodu };
  sonuc.kart.gosterim = await gor("[data-urun-tedarikci-kodu-goster]");
  await kartiKapat("Deri");

  // 2. Stok listesi araması
  const ara = sayfa.locator('input[placeholder^="Ara: ürün"]:visible').first();
  await ara.fill("tk-1610"); await sayfa.waitForTimeout(500);
  sonuc.stokAramasi = await sayfa.evaluate(() => ["Deri", "Bot"].filter((ad) => [...document.querySelectorAll("*")]
    .some((e) => e.getBoundingClientRect().height > 0 && e.children.length === 0 && (e.textContent || "").trim() === ad)));
  await ara.fill(""); await sayfa.waitForTimeout(300);

  // 3. Bağımsız Stok Girişi / Çıkışı — koduyla arama
  await sayfa.locator('button[title^="Bağımsız stok girişi"]').first().click();
  await sayfa.waitForTimeout(300);
  const urunKutusu = sayfa.locator("[data-stok-giris-urun]").first();
  await urunKutusu.click(); await urunKutusu.fill("1610"); await sayfa.waitForTimeout(250);
  sonuc.stokGirisi = {
    oneriler: await sayfa.evaluate(() => [...document.querySelectorAll("[data-urun-oneri]")].filter((x) => x.getBoundingClientRect().height > 0).map((x) => x.getAttribute("data-urun-oneri"))),
    rozet: await gor("[data-urun-oneri-tedarikci-kodu]"),
  };
  await sayfa.locator('[data-urun-oneri-id="u1"]').first().click(); await sayfa.waitForTimeout(250);
  sonuc.stokGirisi.secilen = await urunKutusu.inputValue();
  sonuc.stokGirisi.renkKutusu = await sayfa.locator("[data-stok-giris-renk]").count();
  await sayfa.locator("[data-stok-giris-seridi] .btn-ghost").first().click(); await sayfa.waitForTimeout(300);

  // 4. Yeni alış siparişi
  await modulAc(sayfa, "Alış Siparişi"); await sayfa.waitForTimeout(700);
  await sayfa.locator("[data-yeni-siparis]:visible").first().click(); await sayfa.waitForTimeout(700);
  const urunSec = async (id) => {
    const k = sayfa.locator("input[data-siparis-urun]:visible").first();
    await k.click(); await sayfa.waitForTimeout(200);
    await sayfa.locator(`[data-urun-oneri-id="${id}"]:visible`).first().dispatchEvent("mousedown");
    await sayfa.waitForTimeout(400);
  };
  await cariSec(sayfa, "Tedarikçi A"); await sayfa.waitForTimeout(300);
  await urunSec("u1");
  sonuc.alisSiparisi = { tedarikciA: await gor('[data-tedarikci-kodu="giris"]') };
  await cariSec(sayfa, "Tedarikçi B"); await sayfa.waitForTimeout(300);
  sonuc.alisSiparisi.tedarikciB = await gor('[data-tedarikci-kodu="giris"]');
  await urunSec("u2");
  await cariSec(sayfa, "Tedarikçi A"); await sayfa.waitForTimeout(300);
  sonuc.alisSiparisi.kodsuzUrun = await gor('[data-tedarikci-kodu="giris"]');
  await sayfa.locator('button:has-text("Vazgeç"):visible').first().click().catch(() => {});
  await sayfa.waitForTimeout(500);

  // 5. AS-1 sipariş kartı
  await sayfa.locator("[data-durum-cip=\"Tümü\"]:visible").first().click().catch(() => {});
  await sayfa.waitForTimeout(400);
  await listedenAc("AS-1");
  sonuc.siparisKarti = await gor('[data-tedarikci-kodu="kart"]');

  // 6. Kodsuz ürün kaydı
  sonuc.botKaydindaAlan = "tedarikciKodu" in (await urunKaydi("u2"));
  await tarayici.close();
  return { hatalar, ...sonuc };
}

if (require.main === module) {
  calistir().then((s) => console.log(normalles(s)));
}
module.exports = { calistir };
