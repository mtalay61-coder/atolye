// BİRİM — SATIN ALMA PLANI: YENİ ALIŞ KALEMİNİN FİYATI (v1.744.950, B-1b; 078-planlama alisKaynakFiyati + satinAlmaPlaniKur).
// Kullanıcı (17 Aralık): "Yeni alış kaleminde kaynak alış fiyatı yoksa NULL/eksik kalsın, açıkça kayıtlı 0 ise 0 korunsun." Önceden
// `(urun.alisFiyati) || 0` idi — fiyatı olmayan ürünün alış kalemine GERÇEK SIFIR yazılıyordu. Sunucu tarafı (M7b2b, fiyat yok / null / 0 /
// pozitif; fatura M2804) test/temiz-kurulum/satinalma-planla.js §10'da, ekran tarafı test/inceleme/k21-satinalma-coklu-ekran.js'te.
// Burada saf işlevler: kaynak fiyatın her biçimi (alan yok, null, "", 0, "0", pozitif, bozuk, eksi) ve planın alış kalemine taşıdığı değer
// (fiyatı gören kullanıcıda birimFiyat; görmeyende alan HİÇ yok — gizli fiyat gönderme yasağı değişmedi).
const E = require("./erp.cjs");
let hata = 0;
const ok = (k, m) => { console.log(`  ${k ? "✓" : "✗"} ${m}`); if (!k) hata = 1; };

// 1) alisKaynakFiyati — her biçim
{
  const f = E.alisKaynakFiyati;
  const durumlar = [
    ["ürün yok", undefined, null], ["alan yok", {}, null], ["null", { alisFiyati: null }, null], ["boş metin", { alisFiyati: "" }, null],
    ["açık 0 (sayı)", { alisFiyati: 0 }, 0], ["açık 0 (metin)", { alisFiyati: "0" }, 0], ["pozitif", { alisFiyati: 25.5 }, 25.5],
    ["pozitif metin", { alisFiyati: "12.75" }, 12.75], ["bozuk metin", { alisFiyati: "abc" }, null], ["eksi", { alisFiyati: -3 }, null],
    ["sonsuz", { alisFiyati: Infinity }, null],
  ];
  durumlar.forEach(([ad, urun, beklenen]) => ok(Object.is(f(urun), beklenen), `${ad} → ${JSON.stringify(beklenen)} (gelen ${JSON.stringify(f(urun))})`));
}

// 2) satinAlmaPlaniKur — alış kalemine taşınan fiyat
const kalem = (id, urunId, renk, beden, miktar) => ({ id, urunId, urunAd: urunId, renk, beden, miktar, karsilanan: 0, birim: "çift", birimFiyat: 100 });
const satis = { id: "s1", siparisNo: "SAT-1", tip: "Satış", kalemler: [
  kalem("k-yok", "u-yok", "Siyah", "40", 10), kalem("k-null", "u-null", "Siyah", "40", 4), kalem("k-sif", "u-sif", "Siyah", "40", 5),
  kalem("k-poz", "u-poz", "Siyah", "40", 8), kalem("k-boz", "u-boz", "Siyah", "40", 2)] };
const stok = [{ id: "u-yok" }, { id: "u-null", alisFiyati: null }, { id: "u-sif", alisFiyati: 0 }, { id: "u-poz", alisFiyati: 25.5 }, { id: "u-boz", alisFiyati: "x" }];
const girdi = satis.kalemler.map((k) => ({ kalemId: k.id, miktar: null }));
const kur = (alisFiyatAlani, ayriAyri) => E.satinAlmaPlaniKur({ satisSiparis: satis, satisSiparisId: "s1", girdiListesi: girdi, cariId: "c1", ayriAyri, stok,
  alisFiyatAlani, numara: (i) => `«ALS${i + 1}»` });
{
  const p = kur((v) => ({ birimFiyat: v }), false);
  const fiyat = Object.fromEntries(p.planlananlar.map((x) => [x.kalem.id, x.alisKalem.birimFiyat]));
  ok(JSON.stringify(fiyat) === JSON.stringify({ "k-yok": null, "k-null": null, "k-sif": 0, "k-poz": 25.5, "k-boz": null }),
    `fiyatı gören: yok / null → null, 0 → 0, 25,5 → 25,5, bozuk → null (gelen ${JSON.stringify(fiyat)})`);
  ok(p.planlananlar.every((x) => Object.prototype.hasOwnProperty.call(x.alisKalem, "birimFiyat")), "fiyatı gören: her alış kaleminde birimFiyat alanı var (null dahil — sunucuya açık null gider)");
  ok(p.planlananlar.every((x) => x.alisKalem.birimFiyat !== 100), "satış fiyatı (100) alış kalemine taşınmadı");
  ok(p.yeniAlislar.length === 1 && p.yeniAlislar[0].kalemler.length === 5, "tek alış, 5 kalem (fiziksel planlama eksik fiyat yüzünden durmadı)");
}
{
  const p = kur(() => ({ gizliAlanlar: ["fiyat"] }), true);
  ok(p.planlananlar.every((x) => !Object.prototype.hasOwnProperty.call(x.alisKalem, "birimFiyat")), "fiyatı görmeyen: alış kaleminde birimFiyat alanı HİÇ yok (sunucuya fiyat gitmez)");
  ok(p.yeniAlislar.length === 5, "ayrı ayrı: ürün + renk başına bir alış (5)");
}

console.log(hata ? "BİRİM satın alma planı: HATA" : "BİRİM satın alma planı: TAMAM");
process.exit(hata);
