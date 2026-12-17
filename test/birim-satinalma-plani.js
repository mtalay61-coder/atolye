// BİRİM — SATIN ALMA PLANI: YENİ ALIŞ KALEMİNİN FİYATI + ÜRÜN KARTI ALIŞ FİYATI GİRDİSİ (v1.744.950 B-1b; v1.744.951 B-1c).
// Kullanıcı (17 Aralık): "Yeni alış kaleminde kaynak alış fiyatı yoksa NULL/eksik kalsın, açıkça kayıtlı 0 ise 0 korunsun." (B-1c):
// "Bozuk, eksi veya sonsuz fiyatı sessizce NULL sayma; anlamlı veri hatası ver. Gerçek eksik/null ile açık sıfır ayrımı korunsun."
// Saf işlevler: 078 alisKaynakFiyati / satinAlmaPlaniKur, 035 alisFiyatiGirdisiCoz + urunler şema satırı (alis_fiyati).
// Sunucu tarafı test/temiz-kurulum/satinalma-planla.js, ekran tarafı test/inceleme/k21 / k22.
const E = require("./erp.cjs");
let hata = 0;
const ok = (k, m) => { console.log(`  ${k ? "✓" : "✗"} ${m}`); if (!k) hata = 1; };
const dene = (f) => { try { return { v: f() }; } catch (e) { return { e }; } };

// 1) alisKaynakFiyati — eksik / açık 0 / pozitif değer döner; bozuk HATA atar (sessizce null değil)
{
  const f = E.alisKaynakFiyati;
  [["ürün yok", undefined, null], ["alan yok", { id: "u" }, null], ["null", { alisFiyati: null }, null], ["boş metin", { alisFiyati: "" }, null],
    ["boşluk", { alisFiyati: "  " }, null], ["açık 0 (sayı)", { alisFiyati: 0 }, 0], ["açık 0 (metin)", { alisFiyati: "0" }, 0],
    ["pozitif", { alisFiyati: 25.5 }, 25.5], ["pozitif metin", { alisFiyati: "12.75" }, 12.75]]
    .forEach(([ad, urun, beklenen]) => { const r = dene(() => f(urun)); ok(!r.e && Object.is(r.v, beklenen), `${ad} → ${JSON.stringify(beklenen)} (gelen ${r.e ? "HATA" : JSON.stringify(r.v)})`); });
  [["bozuk metin", "abc", /"abc"/], ["eksi", -3, /"-3"/], ["eksi metin", "-3", /"-3"/], ["sonsuz", Infinity, /sonsuz/], ["eksi sonsuz", -Infinity, /sonsuz/],
    ["NaN", NaN, /"NaN"/], ["virgüllü", "12,5", /"12,5"/], ["nesne", {}, /geçersiz/]]
    .forEach(([ad, v, desen]) => {
      const r = dene(() => f({ id: "u-b", ad: "Bozuk Ürün", alisFiyati: v }));
      ok(r.e && r.e.veriHatasi === true && /Veri hatası: "Bozuk Ürün"/.test(r.e.message) && desen.test(r.e.message) && /Planlama yapılmadı/.test(r.e.message),
        `${ad} → veri hatası (ürün + değer adıyla; ${r.e ? r.e.message.slice(0, 70) : "HATA YOK, gelen " + JSON.stringify(r.v)})`);
    });
}

// 2) satinAlmaPlaniKur — alış kalemine taşınan fiyat (alisFiyatAlani artık ÜRÜN alır)
const kalem = (id, urunId, renk, beden, miktar) => ({ id, urunId, urunAd: urunId, renk, beden, miktar, karsilanan: 0, birim: "çift", birimFiyat: 100 });
const satisKur = (ekKalem) => ({ id: "s1", siparisNo: "SAT-1", tip: "Satış", kalemler: [
  kalem("k-yok", "u-yok", "Siyah", "40", 10), kalem("k-null", "u-null", "Siyah", "40", 4), kalem("k-sif", "u-sif", "Siyah", "40", 5),
  kalem("k-poz", "u-poz", "Siyah", "40", 8), ...(ekKalem ? [ekKalem] : [])] });
const stok = [{ id: "u-yok" }, { id: "u-null", alisFiyati: null }, { id: "u-sif", alisFiyati: 0 }, { id: "u-poz", alisFiyati: 25.5 }, { id: "u-boz", ad: "Bozuk", alisFiyati: "x" }];
const gorenAlan = (u) => ({ birimFiyat: E.alisKaynakFiyati(u) });
const gormeyenAlan = () => ({ gizliAlanlar: ["fiyat"] });
const kur = (satis, alisFiyatAlani, ayriAyri) => E.satinAlmaPlaniKur({ satisSiparis: satis, satisSiparisId: "s1",
  girdiListesi: satis.kalemler.map((k) => ({ kalemId: k.id, miktar: null })), cariId: "c1", ayriAyri, stok, alisFiyatAlani, numara: (i) => `«ALS${i + 1}»` });
{
  const p = kur(satisKur(), gorenAlan, false);
  const fiyat = Object.fromEntries(p.planlananlar.map((x) => [x.kalem.id, x.alisKalem.birimFiyat]));
  ok(JSON.stringify(fiyat) === JSON.stringify({ "k-yok": null, "k-null": null, "k-sif": 0, "k-poz": 25.5 }),
    `fiyatı gören: yok / null → null, 0 → 0, 25,5 → 25,5 (gelen ${JSON.stringify(fiyat)})`);
  ok(p.planlananlar.every((x) => Object.prototype.hasOwnProperty.call(x.alisKalem, "birimFiyat")), "fiyatı gören: her alış kaleminde birimFiyat alanı var (null dahil — sunucuya açık null gider)");
  ok(p.planlananlar.every((x) => x.alisKalem.birimFiyat !== 100), "satış fiyatı (100) alış kalemine taşınmadı");
  ok(p.yeniAlislar.length === 1 && p.yeniAlislar[0].kalemler.length === 4, "tek alış, 4 kalem (fiziksel planlama eksik fiyat yüzünden durmadı)");
}
{
  const r = dene(() => kur(satisKur(kalem("k-boz", "u-boz", "Siyah", "40", 2)), gorenAlan, false));
  ok(r.e && r.e.veriHatasi && /"Bozuk"/.test(r.e.message), `fiyatı gören + bozuk fiyatlı ürün → plan KURULMAZ, veri hatası (${r.e ? r.e.message.slice(0, 60) : "plan kuruldu"})`);
}
{
  const p = kur(satisKur(kalem("k-boz", "u-boz", "Siyah", "40", 2)), gormeyenAlan, true);
  ok(p.planlananlar.every((x) => !Object.prototype.hasOwnProperty.call(x.alisKalem, "birimFiyat")), "fiyatı görmeyen: alış kaleminde birimFiyat alanı HİÇ yok (sunucuya fiyat gitmez; fiyat okunmaz, bozuk değer de)");
  ok(p.yeniAlislar.length === 5, "ayrı ayrı: ürün + renk başına bir alış (5)");
}

// 3) Ürün kartı alış fiyatı girdisi (035 alisFiyatiGirdisiCoz) — boş → null, 0 → 0, bozuk → hata (sessizce 0 yok)
{
  const c = E.alisFiyatiGirdisiCoz;
  [["boş", "", null], ["boşluk", " ", null], ["null", null, null], ["undefined", undefined, null], ["0", "0", 0], ["0 sayı", 0, 0],
    ["450", "450", 450], ["12.5", "12.5", 12.5], ["1e3", "1e3", 1000]]
    .forEach(([ad, g, b]) => { const r = c(g); ok(!r.hata && Object.is(r.deger, b), `ürün kartı "${ad}" → ${JSON.stringify(b)} (gelen ${JSON.stringify(r)})`); });
  [["-5", "-5"], ["abc", "abc"], ["12,5", "12,5"], ["sonsuz", Infinity], ["eksi sayı", -1], ["NaN", NaN]]
    .forEach(([ad, g]) => { const r = c(g); ok(!!r.hata && /Kayıt yapılmadı/.test(r.hata) && r.deger === undefined, `ürün kartı "${ad}" → hata, değer yok`); });
}

// 4) urunler şema satırı (035): alis_fiyati boş → null, 0 → 0, alan yoksa sütun YOK (eski: `|| 0`)
{
  const sat = (u) => E.TABLO_SEMA.urunler.satir({ id: "u1", ad: "A", kategori: "Hammadde", recete: [], ...u });
  const a = sat({ alisFiyati: null }), b = sat({ alisFiyati: "" }), c0 = sat({ alisFiyati: 0 }), d = sat({ alisFiyati: 7 }), e = sat({});
  ok(a.alis_fiyati === null, `null → alis_fiyati null (gelen ${JSON.stringify(a.alis_fiyati)})`);
  ok(b.alis_fiyati === null, `"" → alis_fiyati null (gelen ${JSON.stringify(b.alis_fiyati)})`);
  ok(c0.alis_fiyati === 0, `0 → alis_fiyati 0 (gelen ${JSON.stringify(c0.alis_fiyati)})`);
  ok(d.alis_fiyati === 7, `7 → 7`);
  ok(!("alis_fiyati" in e), `alan yok → sütun satırda yok (gelen ${JSON.stringify(e.alis_fiyati)})`);
}

// 5) tazeleme okuma listesi (045 urunResimsizSutunlari) alis_fiyati'nı İÇERİR — şema satırı alanı koşullu yazdığı için örnek alanı
//    taşımazsa sütun düşüyor, tazelemeden sonra ürünler fiyatsız kalıyordu (K21 B2 / C2 yakaladı, 1.744.951).
ok(E.urunResimsizSutunlari().includes("alis_fiyati"), `tazeleme okuması alis_fiyati'nı seçer (gelen ${E.urunResimsizSutunlari().join(",")})`);

console.log(hata ? "BİRİM satın alma planı: HATA" : "BİRİM satın alma planı: TAMAM");
process.exit(hata);
