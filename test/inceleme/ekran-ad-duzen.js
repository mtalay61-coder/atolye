#!/usr/bin/env node
// EKRAN · YENİ KAYITLARDA AD DÜZENİ (v1.744.81, 30 Kasım). Kullanıcı: "Yeni kayıtların ad alanlarını kaydetmeden önce otomatik düzenle:
// DİAMOND → Diamond, DENEME HAMMADDE → Deneme Hammadde … Kullanıcı alanı terk ettiğinde düzeltilmiş hâli görsün; kaydetmeye doğrudan bassa
// da kural uygulansın … Mevcut kayıtlar topluca değiştirilmesin." Gerçek formlar, yerel kip (tarayıcı içi depo).
//   1 · Stok › Ürün Ekle: ad kutusuna yazılır, kutu terk edilir (Tab) → ekranda düzeltilmiş hâl.
//   2 · Kutu TERK EDİLMEDEN (odak kutudayken, değer yazılıp) Kaydet'e doğrudan basılır → kayıtta düzeltilmiş ad.
//   3 · Var olan ürün (TEST HAMMADDE, büyük harfli) yeni kayıttan sonra da AYNEN.
//   4 · Cari › Cari Ekle: "DİAMOND AYAKKABI LTD. ŞTİ." → terk edince "Diamond Ayakkabı LTD. ŞTİ."; kayıtta da öyle.
//   4c · Personel: barkod kodu yazıldığı gibi.
//   5 · KAYIT KAYNAĞI (v1.744.87): Tanımlar › proses (kullanıcı kaydı) + uygulamanın aynı anda açtığı işçilik kartı (sistem kaydı, ad korunur).
//   6 · Geçitsiz yol: Gelir / Gider › gider grubu.
//   7 · Yeni sayfa (aynı kayıtlı veri): kaynak ve adlar durur; yeni cari yine kaydetme anında düzelir; sistem adları aynı.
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
  // ---- 5 · KAYIT KAYNAĞI (v1.744.87): kullanıcı kaydı ile sistem kaydı aynı yazımda --------------------------------------------
  // Tanımlar › proses "SAYA DİKİM" + Enter (kutu terk edilmeden). Uygulama aynı yazımda "<Proses> işçiliği" gider kartını kendisi açar.
  yaz(`\n■ 5 · Tanımlar › proses "SAYA DİKİM" (Enter) — aynı anda uygulama "… işçiliği" kartını açar`);
  await modulAc(sayfa, "Tanımlar / Ayarlar").catch(async () => { await sayfa.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click(); }); await sayfa.waitForTimeout(700);
  let pk = sayfa.locator('input[placeholder="Yeni proses, örn. Kesim"]:visible').first();
  // Tanımlar sekmesi "Üretim" (ana menüde de aynı adlı düğme var — sonuncusu Tanımlar'ın sekmesi).
  if (!(await pk.count())) { await sayfa.getByRole("button", { name: "Üretim", exact: true }).last().click({ timeout: 3000 }).catch(() => {}); await sayfa.waitForTimeout(600); pk = sayfa.locator('input[placeholder="Yeni proses, örn. Kesim"]:visible').first(); }
  await pk.click(); await pk.fill("SAYA DİKİM"); await pk.press("Enter"); await sayfa.waitForTimeout(1200);
  const t5 = (await depoOku(sayfa, "tanimlar:data")) || {};
  const pr5 = (t5.prosesler || []).filter((x) => /saya dik/i.test(x.ad)).map((x) => [x.ad, x.kayitKaynagi || null]);
  const gk5 = (t5.giderKartlari || []).filter((x) => /saya dik/i.test(x.ad)).map((x) => [x.ad, x.kayitKaynagi || null]);
  yaz(`  proses: ${JSON.stringify(pr5)} · gider kartı: ${JSON.stringify(gk5)}`);
  k_("5a · proses kullanıcı kaydı: \"Saya Dikim\", kaynak kullanici", pr5, [["Saya Dikim", "kullanici"]]);
  k_("5b · uygulamanın açtığı kart sistem kaydı: \"Saya Dikim işçiliği\" (işçiliği küçük — sistem adı korunur), kaynak sistem", gk5, [["Saya Dikim işçiliği", "sistem"]]);
  const sistemOnce = (t5.giderKartlari || []).filter((x) => x.kayitKaynagi !== "kullanici").map((x) => x.ad).sort();
  yaz(`  sistem / eski kart adları: ${JSON.stringify(sistemOnce)}`);

  // ---- 6 · GEÇİTSİZ YOL: Gelir / Gider › yeni gider grubu (anahtarla bağlı, kayıt geçidinden geçmez) -----------------------------
  yaz(`\n■ 6 · Gelir / Gider › yeni gider grubu "FASON İŞÇİLİK" (geçitsiz yol)`);
  await sayfa.evaluate(() => { const b = document.querySelector('[data-nav="Gelir / Gider"]'); if (b) b.click(); }); await sayfa.waitForTimeout(800);
  await sayfa.locator("[data-gider-yeni-grup]:visible").first().fill("FASON İŞÇİLİK", { timeout: 5000 }).catch(() => {});
  await sayfa.evaluate(() => { const b = document.querySelector("[data-gider-grup-ekle]"); if (b) b.click(); }); await sayfa.waitForTimeout(1000);
  const t6 = (await depoOku(sayfa, "tanimlar:data")) || {};
  const gg6 = (t6.giderGruplari || []).filter((x) => /fason/i.test(x.ad)).map((x) => [x.ad, x.kayitKaynagi || null]);
  k_("6 · gider grubu \"Fason İşçilik\", kaynak kullanici (1.744.81'de bu yol düzeltilmiyordu)", gg6, [["Fason İşçilik", "kullanici"]]);

  // ---- 7 · YENİ SAYFA, AYNI KAYITLI VERİ (sayfa yenileme): kaynak ve ad kayıtta durur; yeni kayıt yine düzelir; sistem adları aynı ------
  yaz(`\n■ 7 · Yeni sayfa (aynı kayıtlı veri) — yenileme sonrası`);
  const dokum = await sayfa.evaluate(() => ({ ...window.__depo }));
  const B = await uygulamaAc(dokum, { hataYaz: false }); const s2 = B.sayfa; await s2.waitForTimeout(2300);
  s2.on("dialog", (d) => { yaz(`  [onay penceresi reddedildi] ${d.message().slice(0, 160)}`); d.dismiss().catch(() => {}); });
  const t7 = (await depoOku(s2, "tanimlar:data")) || {};
  k_("7a · yenilemeden sonra kayıtta: proses / kart / grup adları ve kaynakları aynı",
    [(t7.prosesler || []).filter((x) => /saya dik/i.test(x.ad)).map((x) => [x.ad, x.kayitKaynagi]), (t7.giderKartlari || []).filter((x) => /saya dik/i.test(x.ad)).map((x) => [x.ad, x.kayitKaynagi]),
     (t7.giderGruplari || []).filter((x) => /fason/i.test(x.ad)).map((x) => [x.ad, x.kayitKaynagi])],
    [[["Saya Dikim", "kullanici"]], [["Saya Dikim işçiliği", "sistem"]], [["Fason İşçilik", "kullanici"]]]);
  await modulAc(s2, "Cari"); await s2.waitForTimeout(700);
  await s2.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Cari Ekle/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await s2.waitForTimeout(600);
  const ak2 = s2.locator('[data-ad-alani]:visible').first(); await ak2.click(); await ak2.fill("YENİ SAYFA CARİSİ VE ORTAKLARI");
  await s2.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await s2.waitForTimeout(1200);
  const c7 = ((await depoOku(s2, "cari:data")) || []).filter((c) => /yeni sayfa car/i.test(c.unvan)).map((c) => [c.unvan, c.kayitKaynagi || null]);
  k_("7b · yeni sayfada kutu terk edilmeden kaydedilen cari: \"Yeni Sayfa Carisi Ve Ortakları\" (ve → Ve), kaynak kullanici", c7, [["Yeni Sayfa Carisi Ve Ortakları", "kullanici"]]);
  const t7b = (await depoOku(s2, "tanimlar:data")) || {};
  k_("7c · sistem / eski kart adları yeni sayfada da DEĞİŞMEDİ", (t7b.giderKartlari || []).filter((x) => x.kayitKaynagi !== "kullanici").map((x) => x.ad).sort(), sistemOnce);
  await B.tarayici.close();

  yaz(`\n  sayfa hatası: ${JSON.stringify(hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-ad-duzen-${surum()}.txt`), satirlar.join("\n") + "\n");
  await tarayici.close(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
