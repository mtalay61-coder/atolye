// SENARYO — HIZLI CARİ EKLEME CARİ KAYDETME YETKİSİ İSTER (1.744.975). Kullanıcı (19 Aralık): "hızlı cari eklemede Cari kaydetme yetkisi
// istensin." Sunucu tarafı M19 (m19_cari_ekleme_koru; hedefli sınama test/temiz-kurulum/k1-belge-bagli-m19.js HC1–HC4). Burada istemci:
//   a) Stok yetkili (görüntüle / düzenle / kaydet), Cari kaydetme YOK → ürün kartı düzenlemesinde tedarikçi kutusunda
//      "+ Yeni tedarikçi tanımla…" seçeneği YOK (mevcut tedarikçiler seçilebilir).
//   b) Aynı kullanıcıya Cari kaydetme eklenince seçenek VAR; seçilip unvan sorusuna ad verilince yeni tedarikçi açılır ve seçilir (yerel kayıt).
// Sunucu yok (yerel kip); yetki kararı istemcinin yetkiVarMi'si (094).
const { uygulamaAc, modulAc, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

function tohum(cariKaydet) {
  const t = { ...TOHUM };
  const tanimlar = JSON.parse(t["tanimlar:data"]);
  // Biçim 094 yetkiVarMi ile aynı: { modul: { islem: true } }.
  const yetkiler = { stok: { goruntuleme: true, duzenleme: true, kaydetme: true } };
  if (cariKaydet) yetkiler.cari = { goruntuleme: true, kaydetme: true };
  t["tanimlar:data"] = JSON.stringify({ ...tanimlar, girisAktifMi: true,
    kullanicilar: [{ id: "ky", ad: "Depocu", kullaniciAdi: "Depocu", sifre: "x", rol: "Personel", yetkiler },
      // Listede başka bir Yönetici: yoksa uygulama giren kişiyi Yönetici yapar (100-app "yöneticisiz liste kilidi").
      { id: "ka", ad: "Ayşe", kullaniciAdi: "Ayse", sifre: "y", rol: "Yönetici", yetkiler: {} }] });
  return t;
}

async function durum(cariKaydet) {
  const onceRota = async (s) => {
    await s.addInitScript(() => { try { localStorage.setItem("oturum:aktif", JSON.stringify({ kullaniciId: "ky", zaman: Date.now(), bulut: false })); } catch (e) { /* */ } });
  };
  const { tarayici, sayfa } = await uygulamaAc(tohum(cariKaydet), { hataYaz: false, onceRota });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  const sorular = [];
  sayfa.on("dialog", async (d) => { sorular.push(d.message()); if (d.type() === "prompt") await d.accept("Hızlı Tedarikçi M19"); else await d.dismiss(); });
  await sayfa.waitForTimeout(2200);
  await modulAc(sayfa, "Stok"); await sayfa.waitForTimeout(700);
  await sayfa.evaluate((ad) => {
    const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === ad && e.children.length === 0);
    let p = el;
    for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  }, "Deri");
  await sayfa.waitForTimeout(900);
  await sayfa.locator('[data-kart-eylem="duzenle"]:visible').first().click();
  await sayfa.waitForTimeout(500);
  const kutu = sayfa.locator("[data-urun-tedarikci]:visible").first();
  const secenekler = await kutu.evaluate((s) => [...s.options].map((o) => o.textContent.trim()));
  const sonuc = { cariKaydet, secenekler };
  if (cariKaydet) {
    await kutu.selectOption("__yeni__");   // 160: window.prompt("Yeni tedarikçi unvanı:") → yanıt "Hızlı Tedarikçi M19"
    await sayfa.waitForTimeout(700);
    sonuc.sorular = sorular;
    sonuc.seciliTedarikci = await kutu.evaluate((s) => (s.options[s.selectedIndex] || {}).textContent || "");
    const cariler = (await depoOku(sayfa, "cari:data")) || [];
    sonuc.yeniCari = cariler.filter((c) => c.unvan === "Hızlı Tedarikçi M19").map((c) => ({ tip: c.tip }));
  }
  await tarayici.close();
  return { hatalar, ...sonuc };
}

async function calistir() {
  return { cariKaydetmeYok: await durum(false), cariKaydetmeVar: await durum(true) };
}

if (require.main === module) {
  calistir().then((s) => console.log(normalles(s)));
}
module.exports = { calistir };
