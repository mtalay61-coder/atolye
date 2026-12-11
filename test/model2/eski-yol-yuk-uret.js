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
for (const y of [stok, para]) { y.istemci = { surum: "1.744.485" }; if (y.fis) y.fis.tarih = "2026-12-11T10:00:00.000Z"; }
console.log(JSON.stringify({ stok, para }, null, 1));
