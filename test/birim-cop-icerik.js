// BİRİM TESTİ — ÇÖP KUTUSU OKUNUR İÇERİK (v1.744.114)
//
// Kullanıcı: "burada silinenleri kullanıcının anlayacağı şekilde gösterelim". "İçerik" ham JSON basıyordu (cariId dizileri, iç alanlar).
// İDDİALAR: kimlikler ada çevrilir (bulunamazsa "(silinmiş …)" — kimlik dizisi ASLA gösterilmez), tarih gün.ay.yıl, tutar para birimiyle,
// kalemler tablo olur; gizli alanlar (şifre) hiçbir türde görünmez; bilinmeyen türde iç alanlar (…Id) atlanır.
const { copIcerikOzeti } = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const alan = (oz, e) => { const r = oz.alanlar.find((x) => x[0] === e); return r ? r[1] : undefined; };
const hepsi = (oz) => JSON.stringify(oz);

const cariler = [{ id: "cari-1", unvan: "Ayşe Mağaza" }];
const stok = [{ id: "u1", ad: "Bot 101" }];

console.log("Sipariş");
const sip = copIcerikOzeti({ tur: "siparis", veri: {
  id: "sip-x", siparisNo: "SAT-1008", tip: "Satış", cariId: "cari-1", tarih: "2026-11-28", teslimTarihi: "2026-12-10", durum: "Beklemede",
  paraBirimi: "TRY", kayitKurlari: {}, kalemler: [
    { urunId: "u1", renk: "Siyah", beden: "40", miktar: 3, karsilanan: 1, birimFiyat: 100, paraBirimi: "TRY" },
    { urunAd: "Terlik", renk: "", beden: "", miktar: 2, birimFiyat: 50 },
  ] } }, { stok, cariler });
bekle("müşteri adı", alan(sip, "Müşteri"), "Ayşe Mağaza");
bekle("tarih gün.ay.yıl", alan(sip, "Sipariş tarihi"), "28.11.2026");
bekle("kalem özeti", alan(sip, "Kalem"), "2 kalem · 5 adet");
bekle("toplam tutar", alan(sip, "Toplam tutar"), "400,00 ₺");
bekle("tablo ilk satır ürün adı", sip.tablolar[0].satirlar[0][0], "Bot 101");
bekle("kimlik dizisi görünmez", /cari-1|sip-x|kayitKurlari/.test(hepsi(sip)), false);

console.log("Silinmiş cari");
const sip2 = copIcerikOzeti({ tur: "siparis", veri: { tip: "Alış", cariId: "cari-yok", kalemler: [] } }, { stok, cariler });
bekle("alışta Tedarikçi etiketi, kimlik yerine açıklama", alan(sip2, "Tedarikçi"), "(silinmiş cari)");

console.log("Üretim");
const ur = copIcerikOzeti({ tur: "uretim", veri: { siparisNo: "URT-5", model: "Bot 101", renk: "Siyah",
  bedenMiktarlari: [{ beden: "40", miktar: 4 }, { beden: "41", miktar: 0 }, { beden: "42", miktar: 6 }],
  prosesIlerleme: [{ proses: "Kesim", tamamlandiMi: true, atamalar: [{ personelId: "cari-1", miktar: 10, verildiMi: true, tamamlandiMi: true }] },
    { proses: "Saya", atamalar: [] }] } }, { stok, cariler });
bekle("adet bedenlerden", alan(ur, "Adet"), "10");
bekle("sıfır beden atlanır", ur.tablolar[0].satirlar, [["40", "4"], ["42", "6"]]);
bekle("proses adımları", ur.tablolar[1].satirlar, [["Kesim", "Tamamlandı", "10", "Ayşe Mağaza"], ["Saya", "Bekliyor", "0", ""]]);

console.log("Cari hareketi");
const ch = copIcerikOzeti({ tur: "cariHareketi", baslik: "Ayşe Mağaza", veri: { tarih: "2026-11-01", yon: "alacak", tutar: 1250.5, paraBirimi: "USD" } }, {});
bekle("tutar para birimiyle", alan(ch, "Tutar"), "1.250,50 $");
bekle("yön Türkçe", alan(ch, "Yön"), "Alacak");

console.log("Gizli alan / bilinmeyen tür");
const bil = copIcerikOzeti({ tur: "kullanici", veri: { ad: "Mehmet", sifre: "gizli123", rolId: "r-9", aktif: true } }, {});
bekle("şifre görünmez", /gizli123|Şifre|sifre/i.test(hepsi(bil)), false);
bekle("…Id iç alan atlanır", /r-9/.test(hepsi(bil)), false);
bekle("evet/hayır", alan(bil, "Aktif"), "Evet");
const tn = copIcerikOzeti({ tur: "tanim", veri: { alan: "kullanicilar", kayit: { kullaniciAdi: "ali", sifre: "x1y2" } } }, {});
bekle("tanımda da şifre görünmez", /x1y2/.test(hepsi(tn)), false);

console.log("Boş kayıt çökmez");
bekle("veri yok", copIcerikOzeti({ tur: "siparis" }, {}).tablolar, []);

process.exit(hata);
