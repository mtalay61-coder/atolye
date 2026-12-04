// BİRİM TESTİ — DEĞİŞİKLİK SAYACI FARKI (v1.611.0)
// Kullanıcı: "Başka kullanıcıların yaptığı işlemler geç düşüyor, anında nasıl görebiliriz?"
// Ölçülen: sayacı artan tablo alanına düşer (kalem → siparişler); değişmeyen geçilir; bu cihazın 12 sn içindeki yazması
// ertelenir (görüldü sayılmaz, yaşlanınca tazelenir); bekleyen yazması olan alan ertelenir; bilinmeyen tablo yok sayılır;
// görüldü haritasında ertelenenler eski değerde kalır.
const { degisiklikFarki, degisiklikGoruldu, alaninTablolari, degisiklikIcerikAyni, tabloIcerikAyni, tabloIcerikFarki, TABLO_SEMA, urunDisSutunlariniKaydet } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const onceki = { urunler: 3, siparis_kalemleri: 5, cariler: 1, muhasebe: 2 };
const yeni = { urunler: 3, siparis_kalemleri: 6, cariler: 2, muhasebe: 3, bilinmeyen: 9 };
const f1 = degisiklikFarki(onceki, yeni, { sonYazma: () => 0, simdi: 100000, bekleyenAnahtarlar: [] });
bekle("kalem → siparişler, cariler, muhasebe; ürünler değişmedi; bilinmeyen yok", [f1.alanlar, f1.tablolar, f1.ertelenen],
  [["siparisler", "cariler", "muhasebe"], ["siparis_kalemleri", "cariler", "muhasebe"], []]);
const f2 = degisiklikFarki(onceki, yeni, { sonYazma: (t) => (t === "cariler" ? 95000 : 0), simdi: 100000, bekleyenAnahtarlar: ["muhasebe:data"] });
bekle("5 sn önce bizim yazdığımız cariler + bekleyen muhasebe ertelenir", [f2.alanlar, f2.ertelenen], [["siparisler"], ["cariler", "muhasebe"]]);
const f3 = degisiklikFarki(onceki, yeni, { sonYazma: (t) => (t === "cariler" ? 80000 : 0), simdi: 100000, bekleyenAnahtarlar: [] });
bekle("20 sn önceki yazma artık ertelenmez", f3.alanlar.includes("cariler"), true);
bekle("görüldü: ertelenenler eski değerde", degisiklikGoruldu(onceki, yeni, f2.ertelenen), { urunler: 3, siparis_kalemleri: 6, cariler: 1, muhasebe: 2, bilinmeyen: 9 });
bekle("ilk okuma (önceki yok) → hepsi değişmiş sayılmaz çünkü 100 ilk okumayı 'görüldü' yapar; burada boş önceki ile fark", degisiklikFarki({}, { urunler: 1 }, { sonYazma: () => 0, simdi: 100000 }).alanlar, ["stok"]);
// v1.726.0: stok v2 geçişinden sonra sayaçları stk_* tabloları artırır (varyantlar / stok_hareketleri görünüm).
bekle("alan tabloları", alaninTablolari("stok"), ["urunler", "varyantlar", "stok_hareketleri", "stk_varyant", "stk_hareket", "stk_fis", "stk_renk", "stk_olcu"]);
// v1.645.2: ürün kaydı urunler'i damgalar ama varyantlar / stok_hareketleri sayacı da artar — aynı alan, bizim yazmamız.
const f4 = degisiklikFarki({ urunler: 1, varyantlar: 1, stok_hareketleri: 1 }, { urunler: 2, varyantlar: 2, stok_hareketleri: 2 },
  { sonYazma: (t) => (t === "urunler" ? 97000 : 0), simdi: 100000, bekleyenAnahtarlar: [] });
bekle("ana tablo damgası alt tabloları da kapsar (alan bazında)", [f4.alanlar, f4.ertelenen], [[], ["urunler", "varyantlar", "stok_hareketleri"]]);
const f5 = degisiklikFarki({ cari_hareketleri: 1 }, { cari_hareketleri: 2 }, { sonYazma: (t) => (t === "urunler" ? 97000 : 0), simdi: 100000, bekleyenAnahtarlar: [] });
bekle("başka alanın damgası kapsamaz (stok yazması carileri ertelemez)", f5.alanlar, ["cariler"]);
// v1.645.7: yoklama sekme gizliyken durur, dönüşte kendi yazmamız 12 sn'yi aşar — son kapı içerik karşılaştırması.
bekle("anahtar sırası önemsiz (jsonb yeniden sıralar)", degisiklikIcerikAyni([{ id: "k1", kod: "K-1", kalemler: [{ adet: 2, beden: "37" }] }], [{ kod: "K-1", id: "k1", kalemler: [{ beden: "37", adet: 2 }] }]), true);
bekle("undefined alan yok sayılır", degisiklikIcerikAyni({ a: 1, b: undefined }, { a: 1 }), true);
bekle("dizi sırası önemli, değer farkı yakalanır", [degisiklikIcerikAyni([1, 2], [2, 1]), degisiklikIcerikAyni({ a: 1 }, { a: 2 })], [false, false]);
// v1.645.11: çok satırlı tablo — buluttan dönen nesne yazılandan farklı biçimde (boş sütun null, cariId eklenir,
// zaman "+00:00", sunucu sütunu). 045'in cari okuma dönüşümü burada taklit ediliyor.
const yerelCari = [{ id: "c1", unvan: "Celal", tip: "Müşteri", paraBirimi: "TRY", hareketler: [
  { id: "h1", tarih: "2026-10-11", zaman: "2026-10-11T15:00:00.000Z", yon: "Alacak", tutar: 500, paraBirimi: "TRY",
    odemeSekli: "Çek", fisNo: "ODM-1", aciklama: "Ödeme", islemTipi: "Ödeme", kullanici: "Mahmut", cek: { cekNo: "77", banka: "Ziraat" } }] }];
const sema = TABLO_SEMA.cariler;
const satirdan = (r) => { const k = {}; Object.entries(r).forEach(([s, v]) => { k[s.replace(/_([a-z])/g, (_, h) => h.toUpperCase())] = v; }); return k; };
const bulutOku = (cariler) => cariler.map((c) => {
  const satir = { ...sema.satir(c), olusturma_zamani: "2026-10-11T15:00:01+00:00", surum: 3 };
  const hs = sema.cocuklar[0].cikar(c).map((h) => ({ ...h, zaman: h.zaman ? h.zaman.replace(".000Z", "+00:00") : null }));
  const { surum, ...satirSurumsuz } = satir;
  return { ...satirdan(satirSurumsuz), ...(satir.ek || {}), hareketler: hs.map((h) => {
    const k = satirdan(h); const ek = k.ek || {}; delete k.ek;
    Object.entries(ek).forEach(([a, d]) => { if (d !== null && d !== undefined) k[a] = d; }); return k; }) };
});
const bulutCari = bulutOku(yerelCari);
bekle("düz karşılaştırma aynı içeriği FARKLI sanıyordu (hatanın kendisi)", degisiklikIcerikAyni(yerelCari, bulutCari), false);
bekle("yazma biçiminde karşılaştırma: aynı", tabloIcerikAyni("cariler", yerelCari, bulutCari), true);
const baskaCihaz = bulutOku([{ ...yerelCari[0], hareketler: [...yerelCari[0].hareketler, { id: "h2", tarih: "2026-10-11", yon: "Borç", tutar: 50 }] }]);
bekle("başka cihazın yeni hareketi: farklı", tabloIcerikAyni("cariler", yerelCari, baskaCihaz), false);
const tutarDegisti = bulutOku([{ ...yerelCari[0], hareketler: [{ ...yerelCari[0].hareketler[0], tutar: 600 }] }]);
bekle("tutar değişti: farklı", tabloIcerikAyni("cariler", yerelCari, tutarDegisti), false);
// v1.744.10 — yanlış "Başka cihazdan güncellendi: Stok": görselsiz üründe ekranda renkResimleri {} , bulutta yok / null.
const yerelUrun = [{ id: "u1", ad: "Bot", kapakResmi: "", renkResimleri: {}, variants: [], hareketler: [] }];
const bulutUrun = [{ id: "u1", ad: "Bot", variants: [], hareketler: [] }];
bekle("boş renk görseli {} = bulutta yok: aynı", tabloIcerikAyni("urunler", yerelUrun, bulutUrun), true);
bekle("boş renk görseli {} = null: aynı", tabloIcerikAyni("urunler", yerelUrun, [{ ...bulutUrun[0], renkResimleri: null }]), true);
bekle("gerçek görsel eklendi: farklı", tabloIcerikAyni("urunler", [{ ...yerelUrun[0], renkResimleri: { Siyah: "data:x" } }], bulutUrun), false);
bekle("ürün adı değişti: farkın adı söylenir", tabloIcerikFarki("urunler", yerelUrun, [{ ...bulutUrun[0], ad: "Çizme" }]), "urunler|u1: ad");
bekle("aynıysa fark yok", tabloIcerikFarki("urunler", yerelUrun, bulutUrun), null);
// v1.744.11 — canlı günlük: "urunler|stok-mw7p3274-p56w: ek.olusturma". Açılış okumasında sunucu sütunu `olusturma` gelir
// (ek'e düşer), görselsiz tazeleme okumasında gelmez.
const acilistaOkunan = [{ ...yerelUrun[0], olusturma: "2026-11-03T13:56:14.953+00:00", guncelleme: "2026-11-10T18:36:03+00:00" }];
bekle("sunucu kayıt zamanı (olusturma / guncelleme) içerik değil: aynı", tabloIcerikAyni("urunler", acilistaOkunan, bulutUrun), true);
bekle("sunucu alanı varken gerçek değişiklik yine farklı", tabloIcerikFarki("urunler", acilistaOkunan, [{ ...bulutUrun[0], ad: "Çizme" }]), "urunler|u1: ad");
bekle("cari kodu sayı / yazı: aynı", tabloIcerikAyni("cariler", [{ id: "c1", unvan: "A", kod: 1, hareketler: [] }], [{ id: "c1", unvan: "A", kod: "1", hareketler: [] }]), true);
bekle("cari kodu değişti: farklı", tabloIcerikAyni("cariler", [{ id: "c1", unvan: "A", kod: 1, hareketler: [] }], [{ id: "c1", unvan: "A", kod: 2, hareketler: [] }]), false);
// v1.744.19 — canlı günlük 12-13 Kasım: "urunler|stok-mwc6b80t-7vno: ek.vitrindeMi" (her cihazda, her stok değişikliğinden sonra).
// Tabloda uygulamanın tanımadığı `vitrinde_mi` sütunu: açılışta (select=*) gelir, ek'e düşer; görselsiz yoklamada gelmez.
const vitrinli = [{ ...yerelUrun[0], vitrindeMi: true }];
bekle("ÖNCE (açılış satırı görülmemiş): uygulama dışı sütun fark sayılıyor", tabloIcerikFarki("urunler", vitrinli, bulutUrun), "urunler|u1: ek.vitrindeMi");
urunDisSutunlariniKaydet([{ id: "u1", ad: "Bot", kategori: "Mamul", ek: {}, surum: 2, kapak_resmi: null, renk_resimleri: null, olusturma: "2026-11-03T13:56:14Z", vitrinde_mi: true }]);
bekle("açılışta gelen uygulama dışı sütun (vitrinde_mi) yoklamada yok: aynı", tabloIcerikAyni("urunler", vitrinli, bulutUrun), true);
bekle("dış sütun varken gerçek değişiklik yine farklı", tabloIcerikFarki("urunler", vitrinli, [{ ...bulutUrun[0], ad: "Çizme" }]), "urunler|u1: ad");
bekle("uygulamanın kendi ek alanı (sitedeGoster) yine karşılaştırılır", tabloIcerikFarki("urunler", [{ ...yerelUrun[0], sitedeGoster: true }], bulutUrun), "urunler|u1: ek.sitedeGoster");
// v1.744.20 — canlı günlük 13 Kasım 23:13: "varyantlar|stok-mwbuflq0-bwdl|Standart|4 MM: renk_id" (stok v2 görünümü Standart /
// model renginde renk_id'yi null döndürüyor; ekranda damgalı kimlik var).
const varyantli = (renkId, renk = "Standart") => [{ id: "u9", ad: "Bağcık", variants: [{ renk, renkId, beden: "4 MM", miktar: 3 }], hareketler: [] }];
bekle("varyant renk kimliği (bulutta null) içerik değil: aynı", tabloIcerikAyni("urunler", varyantli("r-standart"), varyantli(undefined)), true);
bekle("varyantın renk ADI değişirse yine farklı", tabloIcerikAyni("urunler", varyantli("r1", "Siyah"), varyantli("r1", "Lacivert")), false);
bekle("varyant miktarı değişirse yine farklı", tabloIcerikFarki("urunler", varyantli("r1"), [{ ...varyantli("r1")[0], variants: [{ renk: "Standart", renkId: "r1", beden: "4 MM", miktar: 5 }] }]), "varyantlar|u9|Standart|4 MM: miktar");
bekle("birden çok fark: en fazla 3'ü birlikte yazılır",
  tabloIcerikFarki("urunler", [{ ...yerelUrun[0], ad: "A" }, { id: "u2", ad: "B", variants: [], hareketler: [] }], [{ ...bulutUrun[0], ad: "A2" }, { id: "u2", ad: "B2", variants: [], hareketler: [] }]),
  "urunler|u1: ad · urunler|u2: ad");
// v1.744.122 — BULUTTA DOLU, YERELDE OLMAYAN ALAN (gerçek PG sınaması ekran-kdv-harici-tazeleme 1b): başka cihazın boş karta ilk kez
// girdiği stok kodu (`ek.stokKodu`) yerelde hiç yoktu → "aynı" → ekrana gelmiyordu. Yalnız ürün ana satırında iki yönlü.
const bos = [{ id: "u5", ad: "Kart", variants: [], hareketler: [] }];
bekle("ürün: bulutta yeni ek alanı (stokKodu) → farklı", tabloIcerikFarki("urunler", bos, [{ ...bos[0], stokKodu: "Z-01" }]), "urunler|u5: ek.stokKodu");
bekle("ürün: bulutta yeni sütun alanı (kdvOrani) → farklı", tabloIcerikFarki("urunler", bos, [{ ...bos[0], kdvOrani: 10 }]), "urunler|u5: kdv_orani");
bekle("ürün: bulutta boş alan (null / \"\" / [] / {}) → aynı", tabloIcerikAyni("urunler", bos, [{ ...bos[0], stokKodu: null, notlar: "", hariciBarkodlar: [], kdvOrani: null }]), true);
bekle("ürün: bulutta sunucu kayıt bilgisi (olusturma) → aynı", tabloIcerikAyni("urunler", bos, [{ ...bos[0], olusturma: "2026-12-04T10:00:00+00:00" }]), true);
bekle("ürün: bulutta uygulama dışı sütun (vitrindeMi — açılışta görülen) → aynı", tabloIcerikAyni("urunler", bos, [{ ...bos[0], vitrindeMi: true }]), true);
bekle("cari: bulutun fazla alanı yine yok sayılır (tek yön)", tabloIcerikAyni("cariler", [{ id: "c9", unvan: "X", hareketler: [] }], [{ id: "c9", unvan: "X", olusturmaZamani: "2026-12-04T10:00:00+00:00", hareketler: [] }]), true);
if (hata) { console.log("BİRİM TESTİ HATA: değişiklik sayacı"); process.exit(1); }
console.log("── değişiklik sayacı testi temiz ──");
