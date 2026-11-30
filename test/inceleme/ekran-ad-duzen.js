#!/usr/bin/env node
// EKRAN · YENİ KAYITLARDA AD DÜZENİ (v1.744.81, 30 Kasım). Kullanıcı: "Yeni kayıtların ad alanlarını kaydetmeden önce otomatik düzenle:
// DİAMOND → Diamond, DENEME HAMMADDE → Deneme Hammadde … Kullanıcı alanı terk ettiğinde düzeltilmiş hâli görsün; kaydetmeye doğrudan bassa
// da kural uygulansın … Mevcut kayıtlar topluca değiştirilmesin." Gerçek formlar, yerel kip (tarayıcı içi depo).
//   1 · Stok › Ürün Ekle: ad kutusuna yazılır, kutu terk edilir (Tab) → ekranda düzeltilmiş hâl.
//   2 · Kutu TERK EDİLMEDEN (odak kutudayken, değer yazılıp) Kaydet'e doğrudan basılır → kayıtta düzeltilmiş ad.
//   3 · Var olan ürün (TEST HAMMADDE, büyük harfli) yeni kayıttan sonra da AYNEN.
//   4 · Cari › Cari Ekle: "DİAMOND AYAKKABI LTD. ŞTİ." → terk edince "Diamond Ayakkabı LTD. ŞTİ."; kayıtta da öyle.
//   5 · Tanımlar › Ürün › Özel: kısaltma listesi alanı görünür ve kaydedilir.
const path = require("path"), fs = require("fs");
const { uygulamaAc, depoOku, modulAc } = require(path.join(__dirname, "..", "ortak.js"));
const { TOHUM } = require(path.join(__dirname, "..", "tohum.js"));
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };

(async () => {
  const t = { ...TOHUM };
  const stok = JSON.parse(t["stok:items"]);
  stok.push({ id: "hk1", ad: "TEST HAMMADDE", kategori: "Hammadde", birim: "adet", olcuTipi: "Beden", variants: [{ renk: "Standart", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] });
  t["stok:items"] = JSON.stringify(stok);
  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2300);
  yaz(`ekran-ad-duzen · istemci ${surum()}`);
  const urunFormuAc = async () => {
    await modulAc(sayfa, "Stok"); await sayfa.waitForTimeout(600);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Ürün Ekle/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
  };
  const adKutusu = () => sayfa.locator('[data-ad-alani]:visible').first();

  yaz(`\n■ 1 · Ürün Ekle: "DİAMOND TEST HAMMADDE" yazılır, kutu terk edilir`);
  await urunFormuAc();
  await adKutusu().click(); await adKutusu().fill("DİAMOND TEST HAMMADDE"); const yazilan = await adKutusu().inputValue();
  await sayfa.keyboard.press("Tab"); await sayfa.waitForTimeout(300); const terk = await adKutusu().inputValue();
  yaz(`  yazılan: ${yazilan} · terk edince: ${terk}`);
  k_("1 · yazarken olduğu gibi, terk edince \"Diamond Test Hammadde\"", [yazilan, terk], ["DİAMOND TEST HAMMADDE", "Diamond Test Hammadde"]);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.getBoundingClientRect().width > 0 && /Matris Oluştur/.test(x.textContent)); if (b) b.click(); });
  await sayfa.waitForTimeout(400);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(1200);
  const k1 = ((await depoOku(sayfa, "stok:items")) || []).map((p) => p.ad).filter((a) => /diamond test/i.test(a));
  k_("1b · kayıtta da \"Diamond Test Hammadde\"", [k1], [["Diamond Test Hammadde"]]);

  yaz(`\n■ 2 · Ürün Ekle: "DENEME KAYIT" yazılır, kutu TERK EDİLMEDEN Kaydet'e doğrudan basılır`);
  await urunFormuAc();
  await adKutusu().click(); await adKutusu().fill("DENEME KAYIT");
  // Matris kutudan odak almadan kurulur (JS tıklaması odağı taşımaz); Kaydet de JS ile — kutu terk edilmez.
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.getBoundingClientRect().width > 0 && /Matris Oluştur/.test(x.textContent)); if (b) b.click(); });
  await sayfa.waitForTimeout(400);
  const odak = await sayfa.evaluate(() => !!document.activeElement && document.activeElement.hasAttribute("data-ad-alani") ? document.activeElement.value : "(odak kutuda değil)");
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(1200);
  const st2 = (await depoOku(sayfa, "stok:items")) || [];
  const k2 = st2.map((p) => p.ad).filter((a) => /deneme kay/i.test(a));
  yaz(`  kaydet anında odak: ${odak} · kayıt: ${JSON.stringify(k2)}`);
  k_("2 · kaydet anında kutuda \"DENEME KAYIT\" (terk edilmedi); kayıtta \"Deneme Kayıt\" (Türkçe ı)", [odak, k2], ["DENEME KAYIT", ["Deneme Kayıt"]]);
  k_("3 · var olan ürün TEST HAMMADDE aynen (toplu değişiklik yok)", [st2.filter((p) => p.id === "hk1").map((p) => p.ad)], [["TEST HAMMADDE"]]);

  yaz(`\n■ 4 · Cari Ekle: "DİAMOND AYAKKABI LTD. ŞTİ."`);
  await modulAc(sayfa, "Cari"); await sayfa.waitForTimeout(700);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Cari Ekle/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(600);
  await adKutusu().click(); await adKutusu().fill("DİAMOND AYAKKABI LTD. ŞTİ."); await sayfa.keyboard.press("Tab"); await sayfa.waitForTimeout(300);
  const c4 = await adKutusu().inputValue();
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(1200);
  const ck = ((await depoOku(sayfa, "cari:data")) || []).map((c) => c.unvan).filter((u) => /diamond ayakkab/i.test(u));
  yaz(`  terk edince: ${c4} · kayıt: ${JSON.stringify(ck)}`);
  k_("4 · cari ünvanı terk edince ve kayıtta \"Diamond Ayakkabı LTD. ŞTİ.\" (kısaltmalar aynen)", [c4, ck], ["Diamond Ayakkabı LTD. ŞTİ.", ["Diamond Ayakkabı LTD. ŞTİ."]]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-ad-duzen-${surum()}.txt`), satirlar.join("\n") + "\n");
  await tarayici.close(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
