// BİRİM TESTİ — FİŞİN KAYNAK DURUMU AYRI, GEÇERLİLİĞİ AYRI (v1.744.126; canlı SF-261203001 incelemesi)
//
// Kullanıcı: "gruptaki ilk hareketin siparişini bütün fişin kaynağı sayma. Stok ve cari hareketlerindeki tüm farklı sipariş
// kimliklerini topla; her birinin durumunu ayrı doğrula. Bir fişte mevcut, iptal edilmiş ve silinmiş siparişlerin birlikte
// bulunduğu durumu da test et. Sipariş bulunamaması fişi kendiliğinden 'kalıntı' veya silinebilir yapmasın."
//
// Senaryolar: tek sipariş MEVCUT · İPTAL (kayıt durumu "İptal", bağ yerinde) · İPTALLE ÇÖZÜLMÜŞ bağ (" (iptal)" eki, kimlik yok) ·
// SİLİNMİŞ (kimlik var, kayıt yok) · ÜÇÜ BİR ARADA · ilk satırı siparişsiz olan fiş · numarayla eski bağ (tek / çok aday) ·
// üretim satırının numarası sipariş sayılmaz · geçerlilik kaynaktan bağımsız · iptal etkisi stok + cari + peşin.
const { tumFisleriTopla, fisSiparisKaynaklari, fisGecerliligi, fisIptalEtkisi, fisIptalEtkiSatirlari, fisKaynakSatiri } = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const ozet = (ks) => ks.map((k) => [k.siparisNo, k.durum, k.bag, k.stokSatir, k.cariSatir]);

const SIPARISLER = [
  { id: "sip-mevcut", siparisNo: "SAT-1", tip: "Satış", durum: "Kısmi Teslim" },
  { id: "sip-iptal", siparisNo: "SAT-2", tip: "Satış", durum: "İptal" },
  { id: "sip-cozulmus", siparisNo: "SAT-3", tip: "Satış", durum: "İptal" },
  { id: "sip-eski", siparisNo: "SAT-5", tip: "Satış", durum: "Onaylandı" },
  { id: "sip-cift-a", siparisNo: "SAT-6", tip: "Satış", durum: "Onaylandı" },
  { id: "sip-cift-b", siparisNo: "SAT-6", tip: "Satış", durum: "Onaylandı" },
];
const STOK = [{ id: "u1", ad: "Bot", birim: "çift" }, { id: "u2", ad: "Deri", birim: "metre" }];
const CARI = { id: "c2", unvan: "Müşteri B", tip: "Müşteri" };

// Bir satış fişi kur: her kalem bir stok + bir cari satırı (cari kartından kesilen fiş gibi: başlıkta sipariş yok, bağ kalemde).
function fis(fisNo, kalemler, ekCari = []) {
  const stok = STOK.map((u) => ({ ...u, hareketler: [] }));
  const cari = { ...CARI, hareketler: [] };
  kalemler.forEach((k, i) => {
    const id = `${fisNo}-h${i}`;
    const bag = { ...(k.siparisId ? { siparisId: k.siparisId } : {}), ...(k.siparisNo ? { siparisNo: k.siparisNo } : {}) };
    stok.find((u) => u.id === (k.urunId || "u1")).hareketler.push({ id, fisNo, renk: "Siyah", beden: k.beden || "41", miktar: -(k.miktar || 1), tarih: "2026-12-03", ...bag });
    cari.hareketler.push({ id, fisNo, yon: "Borç", tutar: k.tutar || 100, paraBirimi: "TRY", tarih: "2026-12-03", urunAd: "Bot", ...bag });
  });
  ekCari.forEach((h) => cari.hareketler.push({ fisNo, tarih: "2026-12-03", ...h }));
  const gruplar = tumFisleriTopla([cari], stok, null);
  return gruplar.find((g) => g.fisNo === fisNo);
}

console.log("Tek sipariş:");
const fMevcut = fis("SF-1", [{ siparisId: "sip-mevcut", siparisNo: "SAT-1" }]);
bekle("mevcut sipariş → mevcut (kimlikle), 1 stok + 1 cari satırı", ozet(fisSiparisKaynaklari(fMevcut, SIPARISLER)), [["SAT-1", "mevcut", "kimlik", 1, 1]]);
const fIptal = fis("SF-2", [{ siparisId: "sip-iptal", siparisNo: "SAT-2" }]);
bekle("durumu İptal olan sipariş (bağ yerinde) → iptal", ozet(fisSiparisKaynaklari(fIptal, SIPARISLER)), [["SAT-2", "iptal", "kimlik", 1, 1]]);
const fCozulmus = fis("SF-3", [{ siparisNo: "SAT-3 (iptal)" }]);
bekle("iptalde çözülmüş bağ (kimlik yok, \" (iptal)\" eki) → iptal, kayıt bulunur", ozet(fisSiparisKaynaklari(fCozulmus, SIPARISLER)), [["SAT-3", "iptal", "cozulmus", 1, 1]]);
const fCozulmusKayitsiz = fis("SF-3b", [{ siparisNo: "SAT-9 (iptal)" }]);
const kCK = fisSiparisKaynaklari(fCozulmusKayitsiz, SIPARISLER);
bekle("iptalde çözülmüş, sipariş kaydı da yok → yine iptal (bulunamadı DEĞİL), kayıt null", [ozet(kCK), kCK[0].kayit], [[["SAT-9", "iptal", "cozulmus", 1, 1]], null]);
const fSilinmis = fis("SF-4", [{ siparisId: "sip-silinmis", siparisNo: "SAT-4" }]);
bekle("kimlik var, kayıt yok → bulunamadı (numara satırdan)", ozet(fisSiparisKaynaklari(fSilinmis, SIPARISLER)), [["SAT-4", "bulunamadi", "kimlik", 1, 1]]);

console.log("Üçü bir arada (+ siparişsiz satır ilk sırada):");
const fKarisik = fis("SF-5", [
  { miktar: 1 },                                             // siparişsiz kalem İLK sırada — eskiden fişin "kaynağı" buydu (yok)
  { siparisId: "sip-mevcut", siparisNo: "SAT-1", miktar: 2 },
  { siparisNo: "SAT-3 (iptal)", miktar: 3 },
  { siparisId: "sip-silinmis", siparisNo: "SAT-4", miktar: 4 },
  { siparisId: "sip-mevcut", siparisNo: "SAT-1", miktar: 5, beden: "42" },
]);
bekle("grubun ilk satırı siparişsiz → eski başlık alanı boş (ilk satırdan okunuyordu)", [fKarisik.siparisId, fKarisik.siparisNo || null], [null, null]);
bekle("her sipariş ayrı ve ayrı durumda", ozet(fisSiparisKaynaklari(fKarisik, SIPARISLER)),
  [["SAT-1", "mevcut", "kimlik", 2, 2], ["SAT-3", "iptal", "cozulmus", 1, 1], ["SAT-4", "bulunamadi", "kimlik", 1, 1]]);
bekle("geçerlilik kaynaklardan bağımsız: 5 stok + 5 cari satırı yürürlükte", fisGecerliligi(fKarisik), { gecerli: true, stokSatir: 5, cariSatir: 5, kasaSatir: 0 });
bekle("siparişi bulunamayan fiş de geçerli", fisGecerliligi(fSilinmis).gecerli, true);
bekle("iptal edilmiş siparişin fişi de geçerli", fisGecerliligi(fCozulmus).gecerli, true);
bekle("ekran satırları (durum + satır sayısı)", fisSiparisKaynaklari(fKarisik, SIPARISLER).map(fisKaynakSatiri), [
  "Sipariş SAT-1: mevcut (Kısmi Teslim) · 2 stok, 2 cari satırı",
  "Sipariş SAT-3: iptal edilmiş — bağ iptalde çözüldü · 1 stok, 1 cari satırı",
  "Sipariş SAT-4: bu cihazda bulunamadı — silinmiş ya da bu cihaza yüklenmemiş olabilir; fişi geçersiz yapmaz · 1 stok, 1 cari satırı",
]);

console.log("Eski bağlar (yalnız numara):");
const fNo = fis("SF-6", [{ siparisNo: "SAT-5" }]);
bekle("tek adaylı numara → mevcut (numarayla)", ozet(fisSiparisKaynaklari(fNo, SIPARISLER)), [["SAT-5", "mevcut", "numara", 1, 1]]);
const fCift = fis("SF-7", [{ siparisNo: "SAT-6" }]);
const kCift = fisSiparisKaynaklari(fCift, SIPARISLER);
bekle("aynı numaralı iki sipariş → belirsiz, kayıt seçilmez", [ozet(kCift), kCift[0].kayit], [[["SAT-6", "belirsiz", "numara", 1, 1]], null]);
const fYarim = fis("SF-8", [{ siparisId: "sip-mevcut", siparisNo: "SAT-1" }], [{ id: "SF-8-p", yon: "Alacak", tutar: 50, paraBirimi: "TRY", siparisNo: "SAT-1", muhasebeBagId: "kh1" }]);
bekle("aynı siparişin kimliksiz satırı kimlikli kaynağa eklenir (ayrı kaynak açılmaz)", ozet(fisSiparisKaynaklari(fYarim, SIPARISLER)), [["SAT-1", "mevcut", "kimlik", 1, 2]]);
const fUretim = { fisNo: "1001-Kesim", hareketler: [{ kaynakTip: "stok", id: "x", siparisNo: "1001", uretimId: "up1", miktar: -3 }] };
bekle("üretim satırının numarası sipariş kaynağı sayılmaz", fisSiparisKaynaklari(fUretim, [{ id: "s", siparisNo: "1001", durum: "Onaylandı" }]), []);
bekle("sipariş listesi boş → kimlikli bağ bulunamadı (hata yok)", ozet(fisSiparisKaynaklari(fMevcut, null)), [["SAT-1", "bulunamadi", "kimlik", 1, 1]]);

console.log("İptal etkisi:");
const etki = fisIptalEtkisi(fKarisik, STOK);
bekle("stok: ürün + renk + ölçü başına net, ters yön", etki.stok.map((s) => [s.urunAd, s.renk, s.olcu, s.miktar, s.birim, s.iptalde]),
  [["Bot", "Siyah", "41", -10, "çift", "stoğa geri girer"], ["Bot", "Siyah", "42", -5, "çift", "stoğa geri girer"]]);
bekle("cari: cari + yön + para birimi başına toplam", etki.cari.map((c) => [c.cariAd, c.yon, c.paraBirimi, c.tutar, c.pesin]), [["Müşteri B", "Borç", "TRY", 500, false]]);
bekle("ekran satırları", fisIptalEtkiSatirlari(etki), [
  "Stok: Bot · Siyah · 41 — 10 çift stoğa geri girer",
  "Stok: Bot · Siyah · 42 — 5 çift stoğa geri girer",
  "Cari: Müşteri B — 500,00 ₺ borç kaydı kaldırılır",
]);
const etkiPesin = fisIptalEtkisi(fYarim, STOK);
bekle("peşin satır ayrı gösterilir", fisIptalEtkiSatirlari(etkiPesin), [
  "Stok: Bot · Siyah · 41 — 1 çift stoğa geri girer",
  "Cari: Müşteri B — 100,00 ₺ borç kaydı kaldırılır",
  "Cari: Müşteri B — 50,00 ₺ peşin tahsilat satırı ve kasa / banka hareketi iptal edilir",
]);
const alis = { fisNo: "AF-1", hareketler: [
  { kaynakTip: "stok", id: "a1", urunId: "u2", renk: "Taba", beden: "", miktar: 12.5 },
  { kaynakTip: "cari", id: "a1", cariId: "c1", cariAd: "Tedarikçi A", yon: "Alacak", tutar: 1250, paraBirimi: "USD" },
] };
bekle("alış: giriş stoktan düşer, tedarikçinin alacağı kaldırılır", fisIptalEtkiSatirlari(fisIptalEtkisi(alis, STOK)), [
  "Stok: Deri · Taba — 12,5 metre stoktan düşer",
  "Cari: Tedarikçi A — 1.250,00 $ alacak kaydı kaldırılır",
]);

console.log("Birimler / para birimleri birleşmez:");
const karma = { fisNo: "SF-9", hareketler: [
  { kaynakTip: "stok", id: "m1", urunId: "u1", renk: "Siyah", beden: "41", miktar: -2 },
  { kaynakTip: "stok", id: "m2", urunId: "u2", renk: "Siyah", beden: "41", miktar: -1.5 },
  { kaynakTip: "stok", id: "m3", urunId: "u2", renk: "Siyah", beden: "41", miktar: -30, birim: "cm" },
  { kaynakTip: "stok", id: "m4", urunAd: "Kimliksiz A", renk: "Siyah", beden: "41", miktar: -1 },
  { kaynakTip: "stok", id: "m5", urunAd: "Kimliksiz B", renk: "Siyah", beden: "41", miktar: -1 },
  { kaynakTip: "cari", id: "m1", cariId: "c2", cariAd: "Müşteri B", yon: "Borç", tutar: 100, paraBirimi: "TRY" },
  { kaynakTip: "cari", id: "m2", cariId: "c2", cariAd: "Müşteri B", yon: "Borç", tutar: 40, paraBirimi: "USD" },
  { kaynakTip: "cari", id: "m3", cariId: "c2", cariAd: "Müşteri B", yon: "Borç", tutar: 60, paraBirimi: "TRY" },
  { kaynakTip: "cari", id: "p1", cariId: "c2", cariAd: "Müşteri B", yon: "Alacak", tutar: 10, paraBirimi: "EUR", muhasebeBagId: "k1" },
] };
const ek = fisIptalEtkisi(karma, STOK);
bekle("stok: her ürün / birim ayrı satır, kimliksizler birbirine karışmaz", ek.stok.map((s) => [s.urunAd, s.birim, s.miktar]),
  [["Bot", "çift", -2], ["Deri", "metre", -1.5], ["Deri", "cm", -30], ["Kimliksiz A", "", -1], ["Kimliksiz B", "", -1]]);
bekle("cari: TRY satırları kendi içinde, USD ve EUR peşin ayrı", ek.cari.map((c) => [c.paraBirimi, c.yon, c.tutar, c.pesin]),
  [["TRY", "Borç", 160, false], ["USD", "Borç", 40, false], ["EUR", "Alacak", 10, true]]);
bekle("ekranda para birimi ve birim her satırda yazılı", fisIptalEtkiSatirlari(ek).filter((t) => t.startsWith("Cari")), [
  "Cari: Müşteri B — 160,00 ₺ borç kaydı kaldırılır",
  "Cari: Müşteri B — 40,00 $ borç kaydı kaldırılır",
  "Cari: Müşteri B — 10,00 € peşin tahsilat satırı ve kasa / banka hareketi iptal edilir",
]);

console.log("Siparişin karşılananı (kalem başına):");
// Sunucu fis_iptal karşılananı hareketlerden yeniden sayar; kalem başına düşüş = o kaleme bağlı stok satırlarının miktarı.
const sipFis = { fisNo: "SF-10", hareketler: [
  { kaynakTip: "stok", id: "s1", urunId: "u1", renk: "Siyah", beden: "41", miktar: -3, siparisId: "sip-mevcut", siparisNo: "SAT-1", kalemId: "k1" },
  { kaynakTip: "stok", id: "s2", urunId: "u1", renk: "Siyah", beden: "41", miktar: -2, siparisId: "sip-mevcut", siparisNo: "SAT-1", kalemId: "k1" },
  { kaynakTip: "stok", id: "s3", urunId: "u2", renk: "Siyah", beden: "41", miktar: -1.5, siparisId: "sip-eski", siparisNo: "SAT-5", kalemId: "k9" },
  { kaynakTip: "stok", id: "s4", urunId: "u1", renk: "Siyah", beden: "41", miktar: -1 },
  { kaynakTip: "stok", id: "s5", urunId: "u1", renk: "Siyah", beden: "42", miktar: -4, siparisId: "sip-silinmis", siparisNo: "SAT-4", kalemId: "k4" },
  { kaynakTip: "stok", id: "s6", urunId: "u1", renk: "Siyah", beden: "42", miktar: -2, siparisNo: "SAT-1", kalemId: "k1" },
] };
const sipEtki = fisIptalEtkisi(sipFis, STOK, SIPARISLER);
bekle("kalem başına toplam; bulunamayan sipariş ve kimliksiz bağ satır üretmez; birimler ayrı",
  sipEtki.siparis.map((k) => [k.siparisNo, k.urunAd, k.olcu, k.miktar, k.birim]), [["SAT-1", "Bot", "41", 5, "çift"], ["SAT-5", "Deri", "41", 1.5, "metre"]]);
bekle("ekran satırı", fisIptalEtkiSatirlari(sipEtki).filter((t) => t.startsWith("Sipariş")), [
  "Sipariş SAT-1: Bot · Siyah · 41 — teslim edilen (karşılanan) 5 çift azalır",
  "Sipariş SAT-5: Deri · Siyah · 41 — teslim edilen (karşılanan) 1,5 metre azalır",
]);
bekle("sipariş listesi verilmezse sipariş satırı yok", fisIptalEtkisi(sipFis, STOK).siparis, []);

console.log(hata ? "\nBAŞARISIZ" : "\nTAMAM");
process.exit(hata);
