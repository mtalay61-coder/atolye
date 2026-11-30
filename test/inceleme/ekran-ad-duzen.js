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
  sayfa.on("dialog", (d) => { yaz(`  [onay penceresi reddedildi] ${d.message().slice(0, 160)}`); d.dismiss().catch(() => {}); });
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
  // KOD ALANI (stok kodu) yazıldığı gibi kalmalı — büyük / küçük karışık, rakamlı.
  await sayfa.locator("[data-yeni-stok-kodu]:visible").first().fill("dmd-02 AbC");
  await sayfa.keyboard.press("Tab"); await sayfa.waitForTimeout(300); const terk = await adKutusu().inputValue();
  yaz(`  yazılan: ${yazilan} · terk edince: ${terk}`);
  k_("1 · yazarken olduğu gibi, terk edince \"Diamond Test Hammadde\"", [yazilan, terk], ["DİAMOND TEST HAMMADDE", "Diamond Test Hammadde"]);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.getBoundingClientRect().width > 0 && /Matris Oluştur/.test(x.textContent)); if (b) b.click(); });
  await sayfa.waitForTimeout(400);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(1200);
  const u1 = ((await depoOku(sayfa, "stok:items")) || []).filter((p) => /diamond test/i.test(p.ad));
  const k1 = u1.map((p) => p.ad);
  k_("1b · kayıtta da \"Diamond Test Hammadde\"", [k1], [["Diamond Test Hammadde"]]);
  k_("1c · KOD / STOK NO: stok kodu yazıldığı gibi \"dmd-02 AbC\"; stok numarası atanmış (sayı)", [u1.map((p) => p.stokKodu), u1.map((p) => Number.isInteger(Number(p.stokNo)) && Number(p.stokNo) > 0)], [["dmd-02 AbC"], [true]]);
  // BARKOD: kartın Barkodlar sekmesindeki barkod stok numarasıyla kurulur (ad düzeninden etkilenmez).
  const sn1 = u1[0] && String(u1[0].stokNo).padStart(4, "0");
  await sayfa.locator(`text="Diamond Test Hammadde" >> visible=true`).first().click({ timeout: 6000 }).catch(() => {}); await sayfa.waitForTimeout(1200);
  await sayfa.locator('button:has-text("Barkodlar"):visible').first().click({ timeout: 5000 }).catch(() => {}); await sayfa.waitForTimeout(800);
  const kb1 = [...new Set(((await sayfa.locator(`[data-urun-karti="${u1[0] && u1[0].id}"]:visible`).first().innerText().catch(() => "")).match(/90\d{8,11}/g) || []))];
  yaz(`  stok no ${u1[0] && u1[0].stokNo} · kart barkodları ${JSON.stringify(kb1)}`);
  k_("1d · BARKOD: kartta barkod var ve 90 + stok no (" + sn1 + ") ile başlıyor", [kb1.length > 0 && kb1.every((b) => b.startsWith("90" + sn1))], [true]);
  await sayfa.locator('button:has-text("Kapat"):visible').first().click({ timeout: 2000 }).catch(() => {}); await sayfa.waitForTimeout(500);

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
  // Ad DIŞI alanlar yazıldığı gibi kalmalı: e-posta, e-fatura etiketi (URN), normal adres metni (ad alanı değil — kapsam dışı).
  // Uygulama kuralı (260 `yeniCariEkBilgileri`): e-fatura etiketi YALNIZ "Mükellef (e-Fatura)" seçiliyken, barkod kodu YALNIZ Personel'de
  // kaydedilir — sınama önce bunları seçer (önceki hâli Müşteri'de gizli barkod kutusuna yazmaya çalışıp zaman aşımına düşüyor, kayıt
  // hiç yapılmıyordu: 4 / 4b "kayıt: []" — uygulama hatası değil, sınama hatası).
  await sayfa.locator("[data-yeni-cari-efatura]:visible").first().selectOption("evet", { timeout: 4000 }).catch(() => {});
  await sayfa.waitForTimeout(200);
  await sayfa.locator("[data-yeni-cari-eposta]:visible").first().fill("Info@NewDiamond.COM.tr", { timeout: 4000 }).catch(() => {});
  await sayfa.locator('input[placeholder^="urn:mail"]:visible').first().fill("urn:mail:DefaultPK@NewDiamond.com.tr", { timeout: 4000 }).catch(() => {});
  // ADRES kutusu: ilk "Opsiyonel" kutusu VERGİ NO'dur — önceki sınama adresi oraya yazıyor, uygulama "Vergi no yalnız rakam olmalı" diye
  // soruyor, onay reddedilince kayıt yapılmıyordu (uygulama doğru davrandı). Vergi no kutusu dışlanır; onay pencereleri çıktıya yazılır.
  await sayfa.locator('input[placeholder="Opsiyonel"]:not([data-yeni-cari-vergi-no]):visible').first().fill("ATATÜRK CAD. NO:5 İSTANBUL", { timeout: 4000 }).catch(() => {});
  const c4 = await adKutusu().inputValue();
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(1200);
  const cr = ((await depoOku(sayfa, "cari:data")) || []).filter((c) => /diamond ayakkab/i.test(c.unvan));
  const ck = cr.map((c) => c.unvan);
  k_("4b · ad DIŞI alanlar aynen: e-posta, e-fatura etiketi (URN), adres metni", cr.map((c) => [c.eposta, c.efaturaEtiket, c.adres]),
    [["Info@NewDiamond.COM.tr", "urn:mail:DefaultPK@NewDiamond.com.tr", "ATATÜRK CAD. NO:5 İSTANBUL"]]);
  yaz(`  cari kodu (otomatik): ${JSON.stringify(cr.map((c) => c.kod))}`);
  yaz(`  terk edince: ${c4} · kayıt: ${JSON.stringify(ck)}`);
  k_("4 · cari ünvanı terk edince ve kayıtta \"Diamond Ayakkabı LTD. ŞTİ.\" (kısaltmalar aynen)", [c4, ck], ["Diamond Ayakkabı LTD. ŞTİ.", ["Diamond Ayakkabı LTD. ŞTİ."]]);

  yaz(`\n■ 4c · Cari Ekle (Personel): "AHMET YILMAZ", barkod kodu "4321"`);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Cari Ekle/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(600);
  await sayfa.locator('select:visible:has(option[value="Personel"])').first().selectOption("Personel", { timeout: 4000 }).catch(() => {});
  await sayfa.waitForTimeout(300);
  await adKutusu().click(); await adKutusu().fill("AHMET YILMAZ"); await sayfa.keyboard.press("Tab"); await sayfa.waitForTimeout(300);
  await sayfa.locator("[data-yeni-cari-barkod]:visible").first().fill("4321", { timeout: 4000 }).catch(() => {});
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(1200);
  const pr = ((await depoOku(sayfa, "cari:data")) || []).filter((c) => /ahmet yıl/i.test(c.unvan));
  k_("4c · personel: ad \"Ahmet Yılmaz\", tip Personel, barkod kodu yazıldığı gibi \"4321\"", pr.map((c) => [c.unvan, c.tip, c.barkodKodu]), [["Ahmet Yılmaz", "Personel", "4321"]]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-ad-duzen-${surum()}.txt`), satirlar.join("\n") + "\n");
  await tarayici.close(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
