// BİRİM TESTİ — STOK KARTININ ADI DEĞİŞİNCE BAĞLAR VE HESAPLAR DEĞİŞMEMELİ (30 Kasım, v1.744.83).
// Kullanıcı: "Stok kartının adı değişse de bağlantılar ve hesaplar değişmemeli … Hareketi ve reçetesi olan kartın adını değiştir;
// kart/varyant kimlikleri, stok, fiş toplamı, cari bakiye, reçete bağı ve son alış fiyatı değişmemeli. Aynı adlı iki ayrı kart ve aynı
// fişte farklı fiyatlı iki satırla da sına. Önce hatayı göster, sonra düzeltmeyle geçtiğini kanıtla."
//
// Veri GERÇEK fiş yazımından kurulur (`fisYaz`): alış fişi AF-261130001 (aynı hammadde + renk + ölçüde 10 × 5 ve 4 × 7; aynı adlı iki
// AYRI kart "İKİZ KART" 1 × 100 ve 1 × 200) ve satış fişi SF-261130001 (reçeteli mamulden 2 × 50 ve 1 × 60). Ölçüm ad değişikliğinden
// ÖNCE ve SONRA aynı işlevlerle yapılır; ad değişikliği yalnız kart adını değiştirir (uygulamadaki `urunGuncelle` gibi).
//
// Bu test düzeltmeden ÖNCEKİ kodda da koşar (hatayı göstermek için): yeni işlevler (`fisDetaySatirlari`, `kimliksizAlislar`) yoksa ilgili
// adım "işlev yok" diye KALIR; eski imzalı `sonAlisFiyatlari` ürün adıyla çağrılır.
const E = require("./erp.cjs");
const { fisYaz, tumFisleriTopla, cariBakiyeleri, sonAlisFiyatlari, sonAlisMaliyeti, gunSonuVerisi } = E;
const YENI = typeof E.kimliksizAlislar === "function";
let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗ KALDI"} ${ad}`);
  if (!ok) { hata = 1; console.log("      beklenen:", JSON.stringify(b), "\n      çıkan:   ", JSON.stringify(a)); }
};
const kopya = (x) => JSON.parse(JSON.stringify(x));
const GUN = "2026-11-30";

const stok0 = [
  { id: "h1", ad: "DENEME HAMMADDE", kategori: "Hammadde", birim: "metre", alisFiyati: 1, olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
  { id: "m1", ad: "DENEME ÜRÜN", kategori: "Mamul", birim: "çift", olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "38", miktar: 0 }], hareketler: [],
    recete: [{ id: "r1", hammaddeUrunId: "h1", hammaddeAd: "DENEME HAMMADDE", renk: "Siyah", beden: "", miktar: 2 }] },
  { id: "t1", ad: "İKİZ KART", kategori: "Hammadde", birim: "adet", alisFiyati: 1, olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
  { id: "t2", ad: "İKİZ KART", kategori: "Hammadde", birim: "adet", alisFiyati: 1, olcuTipi: "Beden", variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
];
const cariler0 = [{ id: "c1", unvan: "Tedarikçi", tip: "Tedarikçi", hareketler: [] }, { id: "c2", unvan: "Müşteri", tip: "Müşteri", hareketler: [] }];
const fis = (fisNo, tip, cariId, kalemler) => ({
  fisNo, tip, cariId, kaynak: tip === "Alış" ? "Satınalma" : "Satış", stokTarihi: `${GUN}T09:00:00.000Z`, cariTarihi: GUN, zaman: `${GUN}T09:00:00.000Z`,
  kayitParaBirimi: "TRY", kurlar: {}, kurZorunlu: true, tutarYuvarla: true, birimFiyatBolerek: false,
  yon: tip === "Satış" ? "Borç" : "Alacak", defter: "Genel", odemeSekli: "Nakit", vade: "", siparis: null, kalemler,
});
const k = (u, renk, beden, miktar, birimFiyat) => ({ urunId: u.id, urunAd: u.ad, renk, beden, birim: u.birim, miktar, birimFiyat, paraBirimi: "TRY" });
const [H, M, T1, T2] = stok0;
let r = fisYaz(kopya(stok0), kopya(cariler0), fis("AF-261130001", "Alış", "c1",
  [k(H, "Siyah", "Standart", 10, 5), k(H, "Siyah", "Standart", 4, 7), k(T1, "Siyah", "Standart", 1, 100), k(T2, "Siyah", "Standart", 1, 200)]));
r = fisYaz(r.stok, r.cariler, fis("SF-261130001", "Satış", "c2", [k(M, "Siyah", "38", 2, 50), k(M, "Siyah", "38", 1, 60)]));
const STOK = r.stok, CARI = r.cariler;

const urun = (stok, id) => stok.find((p) => p.id === id);
const sonAlis = (stok, cariler, id) => {
  const u = urun(stok, id);
  const l = YENI ? sonAlisFiyatlari(cariler, u, { stok }) : sonAlisFiyatlari(cariler, u.ad);
  return l.map((x) => x.fiyat).sort((a, b) => a - b);
};
const maliyet = (stok, cariler, id) => {
  const m = sonAlisMaliyeti(urun(stok, id), "Siyah", "Standart", {}, { cariler, stok, kurGecmisi: [], bugun: GUN });
  return m ? Math.round(m.kendiFiyat * 10000) / 10000 : null;
};
const olc = (stok, cariler) => {
  const fisler = tumFisleriTopla(cariler, stok).filter((f) => /-261130001$/.test(f.fisNo || ""));
  const gs = gunSonuVerisi({ gun: GUN, cariler, stok, muhasebe: {}, uretim: [] });
  const m1 = urun(stok, "m1");
  const bagli = m1.recete.map((s) => urun(stok, s.hammaddeUrunId));
  return {
    kimlikler: stok.map((p) => [p.id, p.variants.map((v) => `${v.renk}|${v.beden}`)]),
    stok: stok.map((p) => [p.id, p.variants.reduce((t, v) => t + v.miktar, 0)]),
    fisToplami: fisler.map((f) => [f.fisNo, f.toplam]).sort(),
    bakiye: cariler.map((c) => [c.id, cariBakiyeleri(c)]),
    receteBagi: bagli.map((p) => (p ? p.id : null)),
    sonAlis: ["h1", "t1", "t2"].map((id) => [id, sonAlis(stok, cariler, id)]),
    maliyet: ["h1", "t1", "t2"].map((id) => [id, maliyet(stok, cariler, id)]),
    gunSonuFiyat: gs.stokMiktarlari.filter((s) => s.kategori === "Hammadde").map((s) => [s.urunId || s.urun, s.fiyat, String(s.kaynak).startsWith("son alış")]),
    gunSonuKalemAdlari: gs.fisler.flatMap((f) => f.kalemler.map((x) => x.urun)),
    gunSonuIslemAdlari: gs.fisler.flatMap((f) => f.kalemler.map((x) => x.islemAdi || null)),
    fisSatirlari: typeof E.fisDetaySatirlari === "function"
      ? fisler.sort((a, b) => a.fisNo.localeCompare(b.fisNo)).map((f) => [f.fisNo, E.fisDetaySatirlari(f, stok).map((h) => [h.urunAd, h.miktar, h.birimFiyat, h.tutar])])
      : "işlev yok (eski kod: fiyat bileşen içinde ÜRÜN ADI + renk + beden anahtarıyla taşınıyor)",
  };
};

console.log(`ürün adı değişikliği · ${YENI ? "yeni kod" : "ESKİ kod (düzeltme öncesi)"}`);
const once = olc(STOK, CARI);
console.log("  önce:", JSON.stringify({ sonAlis: once.sonAlis, maliyet: once.maliyet, gunSonuFiyat: once.gunSonuFiyat }));

console.log("\n■ 0 · Ad değişmeden önce doğru mu (aynı fişte farklı fiyatlı iki satır, aynı adlı iki kart)");
bekle("0a · son alış: DENEME HAMMADDE [5, 7]; İKİZ KART t1 yalnız [100], t2 yalnız [200] (adla eşleşince ikisi de [100, 200])",
  once.sonAlis, [["h1", [5, 7]], ["t1", [100]], ["t2", [200]]]);
bekle("0b · maliyet (son 3 ay, miktar ağırlıklı): h1 (10×5 + 4×7) / 14 = 5,5714; t1 100; t2 200", once.maliyet, [["h1", 5.5714], ["t1", 100], ["t2", 200]]);
bekle("0c · fiş satırları ortak hareket kimliğiyle: her satır KENDİ fiyatı ve tutarıyla (10 × 5 = 50, 4 × 7 = 28; 2 × 50, 1 × 60)",
  once.fisSatirlari, [["AF-261130001", [["DENEME HAMMADDE", 10, 5, 50], ["DENEME HAMMADDE", 4, 7, 28], ["İKİZ KART", 1, 100, 100], ["İKİZ KART", 1, 200, 200]]],
    ["SF-261130001", [["DENEME ÜRÜN", -2, 50, 100], ["DENEME ÜRÜN", -1, 60, 60]]]]);

// AD DEĞİŞİKLİĞİ: h1 GERÇEK ad değişikliği ("DENEME HAMMADDE" → "Deneme Kumaş"); m1 canlıdaki gibi YALNIZ HARF değişikliği
// ("DENEME ÜRÜN" → "Deneme Ürün" — eski kodda harf duyarsız eşleşmeler bundan etkilenmiyor, harf duyarlı fiş fiyat anahtarı etkileniyordu).
// Yalnız kart adı (uygulamada `urunGuncelle`). Hareketlere, reçeteye, cariye dokunulmaz.
const STOK2 = STOK.map((p) => (p.id === "h1" ? { ...p, ad: "Deneme Kumaş" } : p.id === "m1" ? { ...p, ad: "Deneme Ürün" } : p));
const sonra = olc(STOK2, CARI);
console.log("  sonra:", JSON.stringify({ sonAlis: sonra.sonAlis, maliyet: sonra.maliyet, gunSonuFiyat: sonra.gunSonuFiyat }));

console.log("\n■ 1 · Ad değişikliğinden sonra DEĞİŞMEMESİ gerekenler");
bekle("1a · kart / varyant kimlikleri aynı", sonra.kimlikler, once.kimlikler);
bekle("1b · stok miktarları aynı", sonra.stok, once.stok);
bekle("1c · fiş toplamları aynı", sonra.fisToplami, once.fisToplami);
bekle("1d · cari bakiyeleri aynı", sonra.bakiye, once.bakiye);
bekle("1e · reçete bağı aynı (kimlikle: h1)", sonra.receteBagi, ["h1"]);
bekle("1f · son alış fiyatları aynı", sonra.sonAlis, once.sonAlis);
bekle("1g · maliyet aynı", sonra.maliyet, once.maliyet);
bekle("1h · gün sonu stok alış fiyatı aynı ve son alıştan", sonra.gunSonuFiyat, once.gunSonuFiyat);
bekle("1i · gün sonu stok fiyatı son alıştan (kart fiyatına düşmüyor) ve İKİZ KART'lar ayrı (100 / 200)",
  sonra.gunSonuFiyat.map((x) => [x[1], x[2]]).sort((a, b) => a[0] - b[0]), [[5, true], [100, true], [200, true]].sort((a, b) => a[0] - b[0]));
bekle("1j · fiş satırları ad değişince de aynı fiyat / tutarla", (Array.isArray(sonra.fisSatirlari) ? sonra.fisSatirlari.map(([n, l]) => [n, l.map((x) => x.slice(1))]) : sonra.fisSatirlari),
  (Array.isArray(once.fisSatirlari) ? once.fisSatirlari.map(([n, l]) => [n, l.map((x) => x.slice(1))]) : "işlev var"));

console.log("\n■ 2 · Gösterim: güncel ad + işlem anındaki ad ayrıca korunur");
bekle("2a · gün sonu fiş kalemi GÜNCEL adla (kimlikten)", sonra.gunSonuKalemAdlari,
  ["Deneme Kumaş", "Deneme Kumaş", "İKİZ KART", "İKİZ KART", "Deneme Ürün", "Deneme Ürün"]);
bekle("2b · işlem anındaki ad ayrıca (cari satırındaki kopya — kayıt DEĞİŞTİRİLMEDİ)", sonra.gunSonuIslemAdlari,
  ["DENEME HAMMADDE", "DENEME HAMMADDE", "İKİZ KART", "İKİZ KART", "DENEME ÜRÜN", "DENEME ÜRÜN"]);
bekle("2c · fiş satırı güncel adla", Array.isArray(sonra.fisSatirlari) ? sonra.fisSatirlari.map(([n, l]) => [n, [...new Set(l.map((x) => x[0]))]]) : sonra.fisSatirlari,
  [["AF-261130001", ["Deneme Kumaş", "İKİZ KART"]], ["SF-261130001", ["Deneme Ürün"]]]);
bekle("2d · cari satırlarındaki ad kopyası olduğu gibi (toplu değişiklik yok)",
  [...new Set(CARI.flatMap((c) => c.hareketler.map((h) => h.urunAd)))], ["DENEME HAMMADDE", "İKİZ KART", "DENEME ÜRÜN"]);

console.log("\n■ 3 · Kimliği OLMAYAN eski kayıt: tahminle bağ kurulmaz, belirsizlik görünür");
// Ortak kimliği olmayan (stokta aynı kimlikte hareket yok) ve ürün kimliği taşımayan eski alış satırı; adı kartın GÜNCEL adı.
const CARI3 = CARI.map((c) => (c.id === "c1" ? { ...c, hareketler: [...c.hareketler,
  { id: "eski-1", fisNo: "AF-250101001", tarih: GUN, zaman: `${GUN}T08:00:00.000Z`, yon: "Alacak", tutar: 999, paraBirimi: "TRY", urunAd: "Deneme Kumaş", renk: "Siyah", beden: "Standart", miktar: 1, birimFiyat: 999 }] } : c));
bekle("3a · son alış listesine GİRMEZ (999 yok)", sonAlis(STOK2, CARI3, "h1"), [5, 7]);
bekle("3b · maliyete GİRMEZ", maliyet(STOK2, CARI3, "h1"), 5.5714);
bekle("3c · belirsiz kayıt ayrıca raporlanır (ürün kartında uyarı)", YENI ? E.kimliksizAlislar(CARI3, STOK2, urun(STOK2, "h1")).map((x) => [x.fisNo, x.fiyat]) : "işlev yok",
  [["AF-250101001", 999]]);
// Aynı adlı iki kart: kimliksiz eski kayıt "İKİZ KART" adını taşıyorsa ikisine de bağlanmaz.
const CARI4 = CARI.map((c) => (c.id === "c1" ? { ...c, hareketler: [...c.hareketler,
  { id: "eski-2", fisNo: "AF-250101002", tarih: GUN, zaman: `${GUN}T08:00:00.000Z`, yon: "Alacak", tutar: 555, paraBirimi: "TRY", urunAd: "İKİZ KART", renk: "Siyah", beden: "Standart", miktar: 1, birimFiyat: 555 }] } : c));
bekle("3d · aynı adlı iki kart: kimliksiz 'İKİZ KART' kaydı hiçbirine bağlanmaz", [sonAlis(STOK2, CARI4, "t1"), sonAlis(STOK2, CARI4, "t2")], [[100], [200]]);

console.log("\n■ 4 · 1.744.83 ÖNCESİ yazılmış kayıt (cari satırında urunId YOK — canlıdaki SF-261130001 gibi): ortak hareket kimliğiyle çözülür");
const CARI_ESKI = CARI.map((c) => ({ ...c, hareketler: c.hareketler.map(({ urunId, ...h }) => h) }));
bekle("4a · eski kayıtlarda urunId gerçekten yok", CARI_ESKI.flatMap((c) => c.hareketler).filter((h) => h.urunId).length, 0);
const eskiSonra = olc(STOK2, CARI_ESKI);
["fisToplami", "bakiye", "sonAlis", "maliyet", "gunSonuFiyat", "gunSonuKalemAdlari", "gunSonuIslemAdlari", "fisSatirlari"].forEach((a) =>
  bekle(`4b · ${a}: urunId'siz eski kayıtta da ad değişikliği sonrası aynı`, eskiSonra[a], sonra[a]));
// Stok satırı yerelde geçmiş sınırından düşmüşse (ortak kimlik bulunamaz) eski satır bağlanmaz — tahmin yok, belirsiz görünür.
const STOK_KESIK = STOK2.map((p) => (p.id === "h1" ? { ...p, hareketler: [] } : p));
bekle("4c · stok satırı yoksa (geçmiş sınırı): h1'e bağlanmaz, son alış boş; kimliksiz olarak raporlanır (ad = güncel ad değil → 0; eski adla 2 değil)",
  [sonAlis(STOK_KESIK, CARI_ESKI, "h1"), YENI ? E.kimliksizAlislar(CARI_ESKI, STOK_KESIK, urun(STOK_KESIK, "h1")).length : "işlev yok"], [[], 0]);

console.log(hata ? "BAŞARISIZ" : "TAMAM");
process.exit(hata);
