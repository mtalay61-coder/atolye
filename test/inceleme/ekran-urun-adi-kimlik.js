#!/usr/bin/env node
// EKRAN · STOK KARTININ ADI DEĞİŞİNCE (30 Kasım, v1.744.83). Kullanıcı: "Stok kartının adı değişse de bağlantılar ve hesaplar değişmemeli
// … Fiş ve gün sonu gösterimi: ürünü kimliğiyle bulup güncel adını göster. İşlem anındaki adı ayrıca koru … Fiş satırının fiyatı: stok–cari
// satırlarını ad üzerinden eşleştirme … aynı ürünün farklı fiyatlı iki satırını birbirine karıştırma … Önce hatayı göster, sonra düzeltmeyle
// geçtiğini kanıtla." Gerçek ekran, yerel kip (tarayıcı içi depo; ağ kapalı).
//
// VERİ: gerçek fiş yazımı (`fisYaz`, istemcinin kendi kodu) — AF-261130001: DENEME HAMMADDE Siyah 10 × 5 ve 4 × 7 (aynı satır farklı
// fiyat), İKİZ KART (iki AYRI kart, aynı ad) 1 × 100 ve 1 × 200; SF-261130001: reçeteli DENEME ÜRÜN Siyah/38 2 × 50 ve 1 × 60.
// Cari satırlarından `urunId` SİLİNİR: canlıdaki gibi 1.744.83 ÖNCESİ yazılmış kayıt (yalnız ad + ortak hareket kimliği).
// ADIMLAR
//   1 · Fişler: iki fişin detay tablosu (ürün, fiyat, tutar) — ad değişmeden.
//   2 · Stok › kart › Düzenle: "DENEME HAMMADDE" → "Deneme Kumaş" (gerçek ad değişikliği), "DENEME ÜRÜN" → "Deneme Ürün" (canlıdaki
//       gibi yalnız harf). Kaydet.
//   3 · Fişler yeniden: fiyat / tutar dolu ve aynı, güncel ad, işlem anındaki ad parantezde; İKİZ KART iki ayrı satır.
//   4 · Gün sonu (Finans Raporu › Gün Sonu): fiş kalemleri güncel adla; stok bölümünde alış fiyatı son alıştan (kart fiyatına düşmüyor).
//   5 · Ürün kartı › son alış fiyatları (Deneme Kumaş): 5 ve 7.
//   6 · Depo: kart / varyant kimlikleri, stok, cari bakiye, reçete bağı, cari satırlarındaki ad (değişmemeli).
//   7 · YENİ SAYFA, AYNI KAYITLI VERİ (yenileme / başka tarayıcı — yerel kipte ikinci tarayıcı aynı depoyla açılır; gerçek ikinci cihaz /
//       sunucu kipi DEĞİL): Fişler ve gün sonu aynı.
const path = require("path"), fs = require("fs");
const { uygulamaAc, depoOku, modulAc } = require(path.join(__dirname, "..", "ortak.js"));
const { TOHUM } = require(path.join(__dirname, "..", "tohum.js"));
const E = require(path.join(__dirname, "..", "erp.cjs"));
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : `\n      görülen  ${JSON.stringify(g)}\n      beklenen ${JSON.stringify(b)}`}`); };
const kopya = (x) => JSON.parse(JSON.stringify(x));
const d = new Date(); const GUN = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ---- VERİ ------------------------------------------------------------------------------------------------------------------------
const stok0 = [
  { id: "uk-h1", ad: "DENEME HAMMADDE", kategori: "Hammadde", birim: "metre", alisFiyati: 1, olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
  { id: "uk-m1", ad: "DENEME ÜRÜN", kategori: "Mamul", birim: "çift", olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "38", miktar: 0 }], hareketler: [],
    recete: [{ id: "uk-r1", hammaddeUrunId: "uk-h1", hammaddeAd: "DENEME HAMMADDE", renk: "Siyah", beden: "", miktar: 2 }] },
  { id: "uk-t1", ad: "İKİZ KART", kategori: "Hammadde", birim: "adet", alisFiyati: 1, olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
  { id: "uk-t2", ad: "İKİZ KART", kategori: "Hammadde", birim: "adet", alisFiyati: 1, olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
];
const cariler0 = [{ id: "uk-c1", unvan: "Deneme Tedarikçi", tip: "Tedarikçi", hareketler: [] }, { id: "uk-c2", unvan: "Deneme Müşteri", tip: "Müşteri", hareketler: [] }];
const fis = (fisNo, tip, cariId, kalemler) => ({
  fisNo, tip, cariId, kaynak: tip === "Alış" ? "Satınalma" : "Satış", stokTarihi: `${GUN}T09:00:00.000Z`, cariTarihi: GUN, zaman: `${GUN}T09:00:00.000Z`,
  kayitParaBirimi: "TRY", kurlar: {}, kurZorunlu: true, tutarYuvarla: true, birimFiyatBolerek: false,
  yon: tip === "Satış" ? "Borç" : "Alacak", defter: "Genel", odemeSekli: "Nakit", vade: "", siparis: null, kalemler,
});
const kl = (u, renk, beden, miktar, birimFiyat) => ({ urunId: u.id, urunAd: u.ad, renk, beden, birim: u.birim, miktar, birimFiyat, paraBirimi: "TRY" });
const [H, M, T1, T2] = stok0;
let r = E.fisYaz(kopya(stok0), kopya(cariler0), fis("AF-261130001", "Alış", "uk-c1",
  [kl(H, "Siyah", "Standart", 10, 5), kl(H, "Siyah", "Standart", 4, 7), kl(T1, "Siyah", "Standart", 1, 100), kl(T2, "Siyah", "Standart", 1, 200)]));
r = E.fisYaz(r.stok, r.cariler, fis("SF-261130001", "Satış", "uk-c2", [kl(M, "Siyah", "38", 2, 50), kl(M, "Siyah", "38", 1, 60)]));
// 1.744.83 ÖNCESİ kayıt: cari satırında urunId yok (canlı SF-261130001 gibi).
const cariSon = r.cariler.map((c) => ({ ...c, hareketler: c.hareketler.map(({ urunId, ...h }) => h) }));

(async () => {
  const t = { ...TOHUM };
  t["stok:items"] = JSON.stringify([...JSON.parse(t["stok:items"]), ...r.stok]);
  t["cari:data"] = JSON.stringify([...JSON.parse(t["cari:data"]), ...cariSon]);
  yaz(`ekran-urun-adi-kimlik · istemci ${surum()} · gün ${GUN}`);
  yaz(`  veri: cari satırlarında urunId ${cariSon.flatMap((c) => c.hareketler).filter((h) => h.urunId).length} (eski kayıt biçimi) · ortak hareket kimliği ${cariSon.flatMap((c) => c.hareketler).filter((h) => r.stok.some((p) => p.hareketler.some((x) => x.id === h.id))).length}/6`);

  const ac = async (tohum) => {
    const { tarayici, sayfa } = await uygulamaAc(tohum, { hataYaz: false });
    const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
    await sayfa.waitForTimeout(2300);
    return { tarayici, sayfa, hatalar };
  };
  // Fişler › fiş detayının matris satırları: [ürün hücresi, fiyat, tutar]
  const fisOku = async (sayfa, no) => {
    await modulAc(sayfa, "Fişler"); await sayfa.waitForTimeout(700);
    const kart = sayfa.locator(`[data-fis-kart="${no}"]`).first();
    if (!(await kart.getAttribute("data-fis-acik").catch(() => null))) { await kart.locator("button").first().click(); await sayfa.waitForTimeout(500); }
    return sayfa.evaluate((n) => {
      const k = document.querySelector(`[data-fis-kart="${n}"]`);
      const tablo = k && k.querySelector("table.matris-tablo");
      if (!tablo) return "tablo yok";
      const bas = [...tablo.querySelectorAll("thead th")].map((th) => th.textContent.trim());
      const iF = bas.indexOf("BR. FİYAT"), iT = bas.findIndex((b) => b.startsWith("TUTAR"));
      return [...tablo.querySelectorAll("tbody tr")].filter((tr) => !tr.hasAttribute("data-fis-kalem-ara-baslik"))
        .map((tr) => { const td = [...tr.children].map((x) => x.textContent.replace(/\s+/g, " ").trim()); return [td[0], td[iF], td[iT]]; });
    }, no);
  };
  const gunSonuOku = async (sayfa) => {
    await modulAc(sayfa, "Finans Raporu"); await sayfa.waitForTimeout(600);
    await sayfa.locator('[data-finans-secim="gunsonu"]').first().click(); await sayfa.waitForTimeout(500);
    await sayfa.locator("[data-gun-sonu-tarih]").fill(GUN); await sayfa.waitForTimeout(600);
    return sayfa.evaluate(() => {
      const kok = document.querySelector("[data-gun-sonu-icerik]"); const b = {};
      if (!kok) return "gün sonu yok";
      [...kok.querySelectorAll("[data-gun-sonu-bolum]")].forEach((x) => {
        b[x.getAttribute("data-gun-sonu-bolum")] = [...x.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((td) => td.textContent.trim()).join(" | "));
      });
      return b;
    });
  };
  const fisSatirlari = (b) => Object.entries(b || {}).filter(([k]) => /fiş/i.test(k)).flatMap(([, v]) => v).filter((s) => /DENEME|Deneme|İKİZ/.test(s));
  const stokSatirlari = (b) => Object.entries(b || {}).filter(([k]) => /^stok/i.test(k)).flatMap(([, v]) => v).filter((s) => /DENEME HAMMADDE|Deneme Kumaş|İKİZ/.test(s));

  // ---- 1 · ÖNCE --------------------------------------------------------------------------------------------------------------------
  const A = await ac(t); const s = A.sayfa;
  yaz(`\n■ 1 · Fişler — ad değişmeden`);
  const af0 = await fisOku(s, "AF-261130001"), sf0 = await fisOku(s, "SF-261130001");
  yaz(`  AF: ${JSON.stringify(af0)}\n  SF: ${JSON.stringify(sf0)}`);
  k_("1a · AF: aynı hammaddenin 10 × 5 ve 4 × 7 satırı KENDİ fiyatı ve tutarıyla; İKİZ KART iki ayrı satır (100 / 200)",
    Array.isArray(af0) ? af0.map((x) => [x[1], x[2]]).sort() : af0, [["5 ₺", "50 ₺"], ["7 ₺", "28 ₺"], ["100 ₺", "100 ₺"], ["200 ₺", "200 ₺"]].sort());
  k_("1b · SF: 2 × 50 ve 1 × 60 kendi fiyatı ve tutarıyla", Array.isArray(sf0) ? sf0.map((x) => [x[1], x[2]]).sort() : sf0, [["50 ₺", "100 ₺"], ["60 ₺", "60 ₺"]].sort());
  const depo0 = { stok: await depoOku(s, "stok:items"), cari: await depoOku(s, "cari:data") };

  // ---- 2 · AD DEĞİŞİKLİĞİ (arayüzden) ----------------------------------------------------------------------------------------------
  yaz(`\n■ 2 · Stok › kart › Düzenle: DENEME HAMMADDE → Deneme Kumaş, DENEME ÜRÜN → Deneme Ürün`);
  // Kart listeden ADINA tıklanınca pencere olarak açılır (152 `data-urun-karti`).
  const kartAc = async (id, eskiAd) => {
    // Mamul "Ürün Stok" modülünde, hammadde "Stok"ta.
    await modulAc(s, id === "uk-m1" ? "Ürün Stok" : "Stok"); await s.waitForTimeout(700);
    const hedef = s.locator(`text="${eskiAd}" >> visible=true`).first();
    if (!(await hedef.count())) {
      await s.screenshot({ path: path.join(process.env.EKRAN_GORUNTU || "/tmp", `uk-kart-yok-${id}.png`) });
      yaz(`  (liste: ${JSON.stringify(await s.evaluate(() => [...document.querySelectorAll("button, [role=tab]")].filter((b) => b.offsetParent).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 60)))})`);
    }
    await hedef.click({ timeout: 6000 });
    await s.waitForTimeout(1200);
    return s.locator(`[data-urun-karti="${id}"]`).first();
  };
  const adDegistir = async (id, eskiAd, yeni) => {
    const kart = await kartAc(id, eskiAd);
    await kart.locator('[data-kart-eylem="duzenle"]').first().click({ timeout: 6000 });
    await s.waitForTimeout(500);
    const kutu = kart.locator('label:has-text("Ürün Adı") input, div:has(> label:has-text("Ürün Adı")) input').first();
    let kutuVar = await kutu.count();
    const giris = kutuVar ? kutu : s.locator(`[data-urun-karti="${id}"] input`).first();
    await giris.fill(yeni);
    await kart.locator('[data-kart-eylem="kaydet"]').first().click({ timeout: 4000 });
    await s.waitForTimeout(1200);
    await s.locator('button:has-text("Kapat"):visible').first().click({ timeout: 1500 }).catch(() => {});
    await s.waitForTimeout(400);
  };
  await adDegistir("uk-h1", "DENEME HAMMADDE", "Deneme Kumaş");
  await adDegistir("uk-m1", "DENEME ÜRÜN", "Deneme Ürün");
  const depo1 = { stok: await depoOku(s, "stok:items"), cari: await depoOku(s, "cari:data") };
  const ad = (dp, id) => (dp.stok.find((p) => p.id === id) || {}).ad;
  k_("2 · kayıtta yeni adlar", [ad(depo1, "uk-h1"), ad(depo1, "uk-m1")], ["Deneme Kumaş", "Deneme Ürün"]);

  // ---- 3 · Fişler SONRA --------------------------------------------------------------------------------------------------------------
  yaz(`\n■ 3 · Fişler — ad değiştikten sonra`);
  const af1 = await fisOku(s, "AF-261130001"), sf1 = await fisOku(s, "SF-261130001");
  yaz(`  AF: ${JSON.stringify(af1)}\n  SF: ${JSON.stringify(sf1)}`);
  k_("3a · AF fiyat / tutar ad değişmeden öncekiyle aynı (— değil)", Array.isArray(af1) ? af1.map((x) => [x[1], x[2]]).sort() : af1, Array.isArray(af0) ? af0.map((x) => [x[1], x[2]]).sort() : "önce okunamadı");
  k_("3b · SF fiyat / tutar aynı (canlı SF-261130001 durumu: yalnız harf değişikliği)", Array.isArray(sf1) ? sf1.map((x) => [x[1], x[2]]).sort() : sf1, Array.isArray(sf0) ? sf0.map((x) => [x[1], x[2]]).sort() : "önce okunamadı");
  k_("3c · güncel ad görünür, işlem anındaki ad parantezde", Array.isArray(af1) && Array.isArray(sf1) ? [...new Set([...af1, ...sf1].map((x) => x[0]))].sort() : [af1, sf1],
    ["Deneme Kumaş(DENEME HAMMADDE)", "Deneme Ürün(DENEME ÜRÜN)", "İKİZ KART"].sort());

  // ---- 4 · Gün sonu ------------------------------------------------------------------------------------------------------------------
  yaz(`\n■ 4 · Gün sonu`);
  const gs1 = await gunSonuOku(s);
  const gf = fisSatirlari(gs1), gst = stokSatirlari(gs1);
  yaz(`  fiş satırları:\n    ${gf.join("\n    ")}\n  stok satırları:\n    ${gst.join("\n    ")}`);
  k_("4a · fiş kalemleri GÜNCEL adla (eski ad yok)", [gf.some((x) => /Deneme Kumaş/.test(x)), gf.some((x) => /Deneme Ürün/.test(x)), gf.some((x) => /DENEME HAMMADDE|DENEME ÜRÜN/.test(x))], [true, true, false]);
  k_("4b · stok: Deneme Kumaş alış fiyatı SON ALIŞTAN (kart fiyatı 1 ₺'ye düşmüyor)", gst.filter((x) => /Deneme Kumaş/.test(x)).map((x) => /son alış/.test(x)), [true]);
  k_("4c · stok: İKİZ KART iki ayrı kart kendi son alışıyla (100 ve 200)", gst.filter((x) => /İKİZ/.test(x)).map((x) => (x.match(/\| (\d+),00 ₺ \(son alış/) || [])[1] || "yok").sort(), ["100", "200"]);

  // ---- 5 · Ürün kartı son alış -------------------------------------------------------------------------------------------------------
  yaz(`\n■ 5 · Ürün kartı › son alış fiyatları (Deneme Kumaş)`);
  const kart = await kartAc("uk-h1", "Deneme Kumaş");
  await kart.locator('button:has-text("Fiyat"):visible').first().click({ timeout: 4000 }).catch(() => {}); await s.waitForTimeout(600);
  const sa = await s.evaluate(() => [...document.querySelectorAll('[data-urun-karti="uk-h1"] [data-son-alis-satir]')].map((tr) => tr.children[6] && tr.children[6].textContent.trim()));
  yaz(`  son alış satırları: ${JSON.stringify(sa)}`);
  k_("5 · son alış listesinde 5 ve 7 (ad değişince boşalmıyor)", sa.slice().sort(), ["5 ₺", "7 ₺"]);

  // ---- 6 · Depo ----------------------------------------------------------------------------------------------------------------------
  yaz(`\n■ 6 · Kayıtlar (değişmemesi gerekenler)`);
  const kim = (dp) => dp.stok.filter((p) => /^uk-/.test(p.id)).map((p) => [p.id, p.variants.map((v) => `${v.renk}|${v.beden}|${v.miktar}`), (p.hareketler || []).map((h) => h.id).sort()]);
  k_("6a · kart / varyant kimlikleri, stok miktarları, stok hareket kimlikleri aynı", kim(depo1), kim(depo0));
  const bak = (dp) => dp.cari.filter((c) => /^uk-/.test(c.id)).map((c) => [c.id, E.cariBakiyeleri(c)]);
  k_("6b · cari bakiyeleri aynı", bak(depo1), bak(depo0));
  k_("6c · reçete bağı aynı (hammaddeUrunId uk-h1)", (depo1.stok.find((p) => p.id === "uk-m1").recete || []).map((x) => x.hammaddeUrunId), ["uk-h1"]);
  const cariAd = (dp) => dp.cari.filter((c) => /^uk-/.test(c.id)).flatMap((c) => c.hareketler.map((h) => [h.id, h.urunAd, h.tutar]));
  k_("6d · cari satırlarındaki ad ve tutar olduğu gibi (geçmiş kayıt topluca değiştirilmedi)", cariAd(depo1), cariAd(depo0));

  // ---- 7 · Yeni sayfa, aynı kayıtlı veri ---------------------------------------------------------------------------------------------
  yaz(`\n■ 7 · Yeni sayfa / ikinci tarayıcı — aynı kayıtlı veriyle (yerel kip)`);
  const dokum = await s.evaluate(() => ({ ...window.__depo }));
  const B = await ac(dokum); const s2 = B.sayfa;
  const hrkSay = async (sy) => ((await depoOku(sy, "stok:items")) || []).filter((p) => /^uk-/.test(p.id)).map((p) => [p.id, (p.hareketler || []).length, (p.hareketler || []).map((h) => h.urunAd || null)]);
  yaz(`  stok hareketleri (ilk sayfa): ${JSON.stringify(await hrkSay(s))}`);
  yaz(`  stok hareketleri (yeni sayfa): ${JSON.stringify(await hrkSay(s2))}`);
  const af2 = await fisOku(s2, "AF-261130001"), sf2 = await fisOku(s2, "SF-261130001");
  k_("7a · Fişler aynı (ad, fiyat, tutar)", [af2, sf2], [af1, sf1]);
  const gs2 = await gunSonuOku(s2);
  k_("7b · gün sonu fiş ve stok satırları aynı", [fisSatirlari(gs2), stokSatirlari(gs2)], [gf, gst]);

  yaz(`\n  sayfa hatası: ${JSON.stringify([...A.hatalar, ...B.hatalar])}`);
  yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-urun-adi-kimlik-${surum()}.txt`), satirlar.join("\n") + "\n");
  await A.tarayici.close(); await B.tarayici.close(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
