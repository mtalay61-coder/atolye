// BİRİM TESTİ — ÇÖP KUTUSU OKUNUR İÇERİK (v1.744.114)
//
// Kullanıcı: "burada silinenleri kullanıcının anlayacağı şekilde gösterelim". "İçerik" ham JSON basıyordu (cariId dizileri, iç alanlar).
// İDDİALAR: kimlikler ada çevrilir (bulunamazsa "(silinmiş …)" — kimlik dizisi ASLA gösterilmez), tarih gün.ay.yıl, tutar para birimiyle,
// kalemler tablo olur; gizli alanlar (şifre) hiçbir türde görünmez; bilinmeyen türde iç alanlar (…Id) atlanır.
const { copIcerikOzeti, copHamMetin } = require("./erp.cjs");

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

console.log("Teknik ayrıntı (ham kayıt) — gizli alanlar");
const gizliVeri = { ad: "Ali", sifre: "S1fre!", ek: { apiKey: "AK-123", smtpSifre: "M-9", parolaIpucu: "kedi" },
  kullanicilar: [{ ad: "B", sifre: "P-77", sifreHash: "H-88", token: "T-99", jeton: "J-11", erisimAnahtar: "E-22" }] };
const ham = copHamMetin(gizliVeri);
bekle("hiçbir gizli değer ham metinde yok", ["S1fre!", "AK-123", "M-9", "kedi", "P-77", "H-88", "T-99", "J-11", "E-22"].filter((x) => ham.includes(x)), []);
bekle("gizli olmayan değer duruyor", ham.includes('"ad": "B"') && ham.includes('"ad": "Ali"'), true);
bekle("alan adı kalır, değeri •••", (ham.match(/"•••"/g) || []).length, 9);
bekle("boş veri çökmez", copHamMetin(undefined), "null");

console.log("Silinmiş kayıttaki adlar korunur");
// Cari artık yok ama kaydın içinde / sahibinde adı var → o ad; hiç ad yoksa "(silinmiş cari)"; cari duruyorsa GÜNCEL ad.
const chSilinmis = copIcerikOzeti({ tur: "cariHareketi", baslik: "Eski Ünvan Ltd", ustKayit: { tur: "cari", id: "cari-yok", ad: "Eski Ünvan Ltd" },
  veri: { tarih: "2026-11-01", yon: "Borç", tutar: 10, paraBirimi: "TRY" } }, { cariler });
bekle("cari hareketi: sahibi silinmiş → saklı ünvan", alan(chSilinmis, "Cari"), "Eski Ünvan Ltd");
const chGuncel = copIcerikOzeti({ tur: "cariHareketi", baslik: "Ayşe (eski ad)", ustKayit: { tur: "cari", id: "cari-1", ad: "Ayşe (eski ad)" },
  veri: { tarih: "2026-11-01", yon: "Alacak", tutar: 10 } }, { cariler });
bekle("cari hareketi: cari duruyor → güncel ünvan", alan(chGuncel, "Cari"), "Ayşe Mağaza");
const cekSil = copIcerikOzeti({ tur: "cek", veri: { cekNo: "C-1", cariId: "cari-yok", cariAd: "Kapanan Firma", tutar: 500 } }, { cariler });
bekle("çek: cari silinmiş → kayıttaki cariAd", alan(cekSil, "Cari"), "Kapanan Firma");
const shSil = copIcerikOzeti({ tur: "stokHareketi", baslik: "Eski Bot · Siyah 40", ustKayit: { tur: "urun", id: "u-yok", ad: "Eski Bot" },
  veri: { urunId: "u-yok", renk: "Siyah", beden: "40", miktar: -2, kaynak: "Satış" } }, { stok, cariler });
bekle("stok hareketi: ürün silinmiş → saklı ürün adı", alan(shSil, "Ürün"), "Eski Bot");
const sipKalem = copIcerikOzeti({ tur: "siparis", veri: { tip: "Satış", cariId: "cari-1", kalemler: [{ urunId: "u-yok", urunAd: "Kalemdeki Ad", miktar: 1 }, { urunId: "u-yok2", miktar: 1 }] } }, { stok, cariler });
bekle("sipariş kalemi: ürün silinmiş → kalemdeki urunAd; ad yoksa (silinmiş ürün)", sipKalem.tablolar[0].satirlar.map((r) => r[0]), ["Kalemdeki Ad", "(silinmiş ürün)"]);
const urSil = copIcerikOzeti({ tur: "uretim", veri: { model: "Saklı Model", urunId: "u-yok", prosesIlerleme: [{ proses: "Kesim", atamalar: [{ personelId: "p-yok", miktar: 1, verildiMi: true }] }] } }, { stok, cariler });
bekle("üretim: model adı saklı", alan(urSil, "Model"), "Saklı Model");
bekle("üretim: personel silinmiş, ad saklı değil → (silinmiş cari)", urSil.tablolar[0].satirlar[0][3], "(silinmiş cari)");
bekle("hiçbir özette kimlik dizisi yok", [chSilinmis, cekSil, shSil, sipKalem, urSil].some((o) => /cari-yok|u-yok|p-yok/.test(hepsi(o))), false);

console.log("Boş kayıt çökmez");
bekle("veri yok", copIcerikOzeti({ tur: "siparis" }, {}).tablolar, []);

process.exit(hata);
