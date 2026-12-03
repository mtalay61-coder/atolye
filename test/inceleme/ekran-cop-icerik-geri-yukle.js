// ÖLÇÜM — ÇÖP İÇERİĞİ (1.744.114) + GERİ YÜKLEME DEĞİŞMEDİ Mİ (1.744.112/115 ile karşılaştırma).
// Kullanıcı: "Ham kayıttaki gizli alanların 'Teknik ayrıntı' açıldığında da görünmediğini, silinmiş kayıttaki adların mevcutsa
// özette korunduğunu ve geri yükleme davranışının değişmediğini doğrula."
// Aynı tohum, iki paket: TEST_HTML=<paket> node test/inceleme/ekran-cop-icerik-geri-yukle.js. "GERİ YÜKLEME" bölümü iki sürümde
// BİREBİR aynı olmalı; "İÇERİK" bölümü yalnız 1.744.114'te okunur özet gösterir (112'de ham JSON).
const path = require("path");
const { uygulamaAc, depoOku } = require(path.join(__dirname, "..", "ortak.js"));
const { TOHUM } = require(path.join(__dirname, "..", "tohum.js"));
const GIZLI = ["GIZLI-SIFRE-1", "GIZLI-HASH-2", "GIZLI-TOKEN-3"];

(async () => {
  const t = { ...TOHUM };
  const zaman = new Date(Date.now() - 2 * 864e5).toISOString();
  const kayit = (id, tur, baslik, veri, ek = {}) => ({ id, tur, baslik, ozet: "", veri, ustKayit: null, yanEtkiliMi: false, geriAlinabilirMi: true,
    silinmeTarihi: zaman, kullaniciAd: "Test", kullaniciId: "k1", ...ek });
  t["cop:data"] = JSON.stringify([
    kayit("cp-sip", "siparis", "Satış SAT-1008", { id: "sip-1008", siparisNo: "SAT-1008", tip: "Satış", cariId: "c2", tarih: "2026-11-28", durum: "Beklemede", paraBirimi: "TRY",
      kalemler: [{ id: "kl1", urunId: "u2", urunAd: "Bot", renk: "Siyah", beden: "40", miktar: 3, karsilanan: 0, birimFiyat: 100, paraBirimi: "TRY" }] }),
    kayit("cp-cari", "cari", "Silinen Cari X", { id: "c-x", unvan: "Silinen Cari X", tip: "Müşteri", paraBirimi: "TRY", hareketler: [] }),
    // Eski sürümden / dış yoldan gizli alan taşıyan tanım kaydı: Teknik ayrıntıda değer görünmemeli.
    kayit("cp-tanim", "tanim", "Kullanıcı: Eski Kullanıcı", { alan: "kullanicilar", kayit: { id: "k-eski", ad: "Eski Kullanıcı", rol: "Personel", sifre: GIZLI[0],
      ek: { sifreHash: GIZLI[1] }, oturumlar: [{ token: GIZLI[2] }] } }),
    kayit("cp-ch", "cariHareketi", "Kapanan Firma Ltd", { id: "h-1", tarih: "2026-11-01", yon: "Borç", tutar: 250, paraBirimi: "TRY", cariAd: "Kapanan Firma Ltd" },
      { ustKayit: { tur: "cari", id: "c-kapanan", ad: "Kapanan Firma Ltd" }, yanEtkiliMi: true, geriAlinabilirMi: false }),
  ]);
  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click();
  await sayfa.waitForTimeout(400);
  await sayfa.locator('[data-tanim-sekme="cop"]').first().click();
  await sayfa.waitForTimeout(500);

  console.log(`PAKET ${process.env.ETIKET || path.basename(process.env.TEST_HTML || "test.html")}`);
  console.log("== İÇERİK ==");
  for (const baslik of ["Satış SAT-1008", "Kullanıcı: Eski Kullanıcı", "Kapanan Firma Ltd"]) {
    const kart = sayfa.locator(`[data-cop-kart="${baslik}"]`).first();
    await kart.locator('button:has-text("İçerik")').first().click();
    await sayfa.waitForTimeout(200);
    const teknik = kart.locator("[data-cop-teknik]");
    if (await teknik.count()) { await teknik.first().click(); await sayfa.waitForTimeout(200); }
    const metin = await kart.evaluate((d) => d.innerText);
    const html = await kart.evaluate((d) => d.innerHTML);
    const alanlar = await kart.evaluate((d) => [...d.querySelectorAll("[data-cop-alanlar] > div")].map((x) => x.textContent.trim()));
    const ciftler = []; for (let i = 0; i < alanlar.length; i += 2) ciftler.push(`${alanlar[i]}=${alanlar[i + 1]}`);
    console.log(`[${baslik}] özet: ${ciftler.join(" | ") || "(yok — ham JSON görünümü)"}`);
    console.log(`[${baslik}] teknik ayrıntı açık: ${(await kart.locator("pre").count()) > 0}`);
    console.log(`[${baslik}] gizli değer DOM'da: ${GIZLI.filter((g) => html.includes(g) || metin.includes(g)).join(",") || "YOK"}`);
    console.log(`[${baslik}] kimlik dizisi özette: ${/c-kapanan|k-eski|sip-1008/.test(alanlar.join(" ")) ? "VAR" : "YOK"}`);
    await kart.locator('button:has-text("İçerik")').first().click();
    await sayfa.waitForTimeout(150);
  }

  console.log("== GERİ YÜKLEME ==");
  for (const baslik of ["Satış SAT-1008", "Silinen Cari X", "Kullanıcı: Eski Kullanıcı"]) {
    await sayfa.locator(`[data-cop-kart="${baslik}"] button:has-text("Geri yükle")`).first().click();
    await sayfa.waitForTimeout(700);
  }
  console.log(`geri yüklenemez kartta düğme: ${await sayfa.locator('[data-cop-kart="Kapanan Firma Ltd"] button:has-text("Geri yükle")').count()}`);
  const sip = ((await depoOku(sayfa, "siparis:data")) || []).find((s) => s.id === "sip-1008");
  const cari = ((await depoOku(sayfa, "cari:data")) || []).find((c) => c.id === "c-x");
  const tanim = (await depoOku(sayfa, "tanimlar:data")) || {};
  const kul = (tanim.kullanicilar || []).find((k) => k.id === "k-eski");
  const cop = ((await depoOku(sayfa, "cop:data")) || []).map((k) => k.id).sort();
  // Zaman / sürüm / cihaz damgaları her koşuda değişir; geri kalan TÜM alanlar (iç içe dahil, anahtar sırasıyla) karşılaştırılır.
  const temiz = (o) => Array.isArray(o) ? o.map(temiz) : o && typeof o === "object"
    ? Object.keys(o).filter((k) => !/surum|guncelleme|olusturma|zaman|damga|cihaz/i.test(k)).sort().reduce((a, k) => { a[k] = temiz(o[k]); return a; }, {}) : o;
  const sade = (o) => (o ? JSON.stringify(temiz(o)) : "-");
  console.log(`sipariş geri geldi: ${!!sip} ${sip ? `${sip.siparisNo} ${sip.cariId} ${sip.durum} kalem=${(sip.kalemler || []).length} miktar=${(sip.kalemler || [])[0] && sip.kalemler[0].miktar}` : ""}`);
  console.log(`cari geri geldi: ${!!cari} ${cari ? `${cari.unvan} ${cari.tip}` : ""}`);
  console.log(`kullanıcı geri geldi: ${!!kul} ${kul ? `${kul.ad} ${kul.rol}` : ""}`);
  console.log(`sipariş kaydı: ${sade(sip)}`);
  console.log(`cari kaydı: ${sade(cari)}`);
  console.log(`kullanıcı kaydı: ${sade(kul)}`);
  console.log(`çöpte kalan: ${cop.join(",")}`);
  console.log(`sayfa hatası: ${hatalar.length ? hatalar.join(" / ") : "yok"}`);
  await tarayici.close();
})().catch((e) => { console.error(e); process.exit(1); });
