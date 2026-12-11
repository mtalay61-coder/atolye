// Eski yolun GERÇEK fis_kes yüklerini istemcinin kendi saf işlevleriyle (stokFisiYuku, paraFisiYuku; test/erp.cjs) üretir → eski-yol-yuk.json.
// A1 sınaması (Ö-1 / Ö-2 / Ö-2a) eski yolu uydurma INSERT'le değil, bu yüklerle fis_kes'i çağırarak dener. Yeniden üretmek:
//   node test/derle.js && NODE_PATH=<react bulunan node_modules> node test/model2/eski-yol-yuk-uret.js > test/model2/eski-yol-yuk.json
const path = require("path");
const E = require(path.join(__dirname, "../erp.cjs"));
const h = { id: "eski-h-«N»", fisNo: E.FIS_YER, tarih: "2026-12-11", tip: "Giriş", kaynak: "Manuel", miktar: 7, renk: "Siyah", beden: "40" };
const urun = (hs) => ({ id: "ekr-bot", ad: "ekr", variants: [{ renk: "Siyah", beden: "40" }], hareketler: hs });
const stok = E.stokFisiYuku({ fis: { tur: "Giriş", onek: "MNL", kaynak: "Manuel" }, eskiStok: [urun([])], yeniStok: [urun([h])], istek: "eski-istek-«N»" }).yuk;
const para = E.paraFisiYuku({ fis: { tur: "Satış", onek: "SF", kaynak: "Cari" }, cariId: "inc-musteri", hareketler: [{ tarih: "2026-12-11", yon: "Borç",
  tutar: 10, paraBirimi: "TRY", defter: "Genel", aciklama: "M1 sınaması" }], istek: "eski-para-«N»", zaman: "2026-12-11T10:00:00.000Z", kullaniciAd: "x" }).yuk;
// GRUP (A1 tamamlama, S-3): 089 "Alış fişi" ekranının tek kullanıcı işlemi = ana stok fişi (mal kalemi + mal taşıyan cari satırı) +
// bağlı peşin Ödeme makbuzu (cari + kasa). İstemcinin fisYaz + stokFisiSunucuYuku işlevleriyle üretilir (elle yazılmadı).
const zaman = "2026-12-11T10:00:00.000Z";
const kalemler = [{ urunId: "ekr-bot", urunAd: "Ekran Bot", renk: "Siyah", beden: "40", birim: "çift", miktar: 5, birimFiyat: 10, paraBirimi: "TRY" }];
const fisGovdesi = { fisNo: E.FIS_YER, tip: "Alış", cariId: "ekr-musteri", kaynak: "Satınalma", stokTarihi: zaman, cariTarihi: "2026-12-11", zaman,
  kayitParaBirimi: "TRY", kurlar: {}, kurZorunlu: true, tutarYuvarla: true, birimFiyatBolerek: false, yon: "Borç", kullanici: "x", defter: "Genel",
  resmi: null, odemeSekli: "Nakit", vade: "", pesin: { hesapTur: "kasa", hesapId: "K1", hesapAd: "Kasa", tutar: 20, paraBirimi: "TRY" }, siparis: null, kalemler,
  stokAciklama: () => "Alış fişi", cariAciklama: () => "M1 grup sınaması" };
const sonuc = E.fisYaz([{ id: "ekr-bot", ad: "Ekran Bot", variants: [{ renk: "Siyah", beden: "40", miktar: 0 }], hareketler: [] }],
  [{ id: "ekr-musteri", unvan: "x", hareketler: [] }], fisGovdesi);
const grup = E.stokFisiSunucuYuku({ cariId: "ekr-musteri", tip: "Alış", fis: { fisNo: "" }, fisGovdesi, sonuc, kalemler, kayitPB: "TRY",
  fisAciklamasi: "M1 grup sınaması", siparisler: [], kullaniciAd: "x", zaman, istek: "eski-grup-«N»" }).yuk;
// Bağımsız Ödeme makbuzu: grubun bağlı makbuzu TEK BAŞINA (aile para; stoklu gruptan ayrı, kendi isteğiyle) — bağımsız mali işlem örneği.
const odeme = { istek: "eski-odeme-«N»", ...JSON.parse(JSON.stringify(grup.bagli).split("«ANAFIS»").join("bağımsız")) };
for (const y of [stok, para, grup, odeme]) { y.istemci = { surum: "1.744.485" }; if (y.fis && y !== grup && y !== odeme) y.fis.tarih = "2026-12-11T10:00:00.000Z"; }
console.log(JSON.stringify({ stok, para, grup, odeme }, null, 1));
