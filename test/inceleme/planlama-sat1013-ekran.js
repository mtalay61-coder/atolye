// İNCELEME — SAT-1013 biçimli sipariş: kayıt mutabakatı (165) ile ekran hesaplarının (sipariş kartı 055 siparisHammaddeIhtiyaci,
// Planlama / MRP 230 mrpHesapla) karşılaştırması. Veriler canlı 165 sonucunun BİÇİMİ (adlar genelleştirildi): emir tamamlandı,
// 8 çift, her hammaddenin stoğu tam olarak tüketiminin eksisi, rezervasyon / yoldaki yok, sipariş karşılanan 0.
// Kayıt gerçeği (165): kalan ihtiyaç 0, net eksik 0 — bu siparişin bundan sonra hiçbir hammaddeye ihtiyacı yok.
const { siparisHammaddeIhtiyaci, mrpHesapla } = require("../erp.cjs");
const B = { "36": 1, "37": 2, "38": 2, "39": 2, "40": 1 };
const sat = (h, ad, renk, beden, miktar, proses, ek) => ({ id: `r-${h}`, eklemeId: `e-${h}`, mamulRenk: "Kahve", mamulBeden: "Tüm Bedenler",
  hammaddeUrunId: h, hammaddeAd: ad, renk, beden, miktar, proses, ...(ek || {}) });
const recete = [
  sat("deri1", "Deri", "Süet", "Standart", 15, "Kesim"), sat("deri2", "Deri", "Napa", "Standart", 5, "Kesim"),
  sat("astar", "Astar", "Kahve", "Standart", 22, "Kesim"), sat("aks", "Aksesuar", "Gold", "Standart", 1, "Saya"),
  sat("kutu", "Kutu", "Varsayilan", "AYAKKABI", 1, "Temizleme", { ambalajDegisken: true }),
  sat("koli", "Koli", "Varsayilan", "BOT", 0.125, "Temizleme", { ambalajDegisken: true }),
];
const hm = (id, ad, renk, beden, miktar, tip) => ({ id, ad, kategori: "Hammadde", malzemeTipi: tip || "", birim: "Adet", variants: [{ renk, beden, miktar }] });
const stok = [
  { id: "mamul", ad: "Model", kategori: "Mamul", recete, variants: Object.keys(B).map((b) => ({ renk: "Kahve", beden: b, miktar: B[b] })) },
  hm("deri1", "Deri", "Süet", "Standart", -120), hm("deri2", "Deri", "Napa", "Standart", -40), hm("astar", "Astar", "Kahve", "Standart", -176),
  hm("aks", "Aksesuar", "Gold", "Standart", -8), hm("kutu", "Kutu", "Tanca", "AYAKKABI", -8, "Ambalaj"), hm("koli", "Koli", "Tanca", "BOT", -1.01, "Ambalaj"),
];
const siparis = { id: "s1", siparisNo: "SAT-1013", tip: "Satış", durum: "Bekliyor", ambalaj: { renk: "Tanca" },
  kalemler: Object.keys(B).map((b) => ({ id: `k${b}`, urunId: "mamul", urunAd: "Model", renk: "Kahve", beden: b, miktar: B[b], karsilanan: 0,
    ambalaj: { renk: "Tanca" }, planlama: { tip: "Üretim", referansNo: "10001" } })) };
const uretim = [{ id: "u1", siparisNo: "10001", urunId: "mamul", renk: "Kahve", adet: 8, asama: "Tamamlandı", stogaEklendiMi: true, ambalaj: { renk: "Tanca" },
  prosesIlerleme: ["Kesim", "Saya", "Temizleme"].map((p) => ({ proses: p, tamamlandiMi: true })) }];
const kart = siparisHammaddeIhtiyaci(siparis, stok, [siparis], [], {});
const mrp = mrpHesapla([siparis], stok, uretim, false, {});
const mrpPlanli = mrpHesapla([siparis], stok, uretim, true, {});
const gercek = { Deri: 0, Astar: 0, Aksesuar: 0, Kutu: 0, Koli: 0 };
console.log("hammadde/renk        | KAYIT (165) kalan ihtiyaç / net eksik | KART gereken / stok / eksik / netEksik | MRP gereken / eksik");
kart.kalemler.forEach((g) => {
  const m = (Array.isArray(mrp) ? mrp : mrp.satirlar || mrp.liste || []).find((x) => x.hammaddeUrunId === g.hammaddeUrunId && x.renk === g.renk);
  console.log(`${(g.hammaddeAd + " " + g.renk).padEnd(20)} | 0 / 0 | ${g.gereken} / ${g.mevcutStok} / ${g.eksik} / ${g.netEksik} | ${m ? `${m.gereken} / ${m.eksikMiktar}${m.stokBilinmiyor ? " (stok bilinmiyor → 0 sayıldı)" : ""}` : "yok (ihtiyaç sayılmadı)"}`);
});
console.log("MRP satır sayısı:", (Array.isArray(mrp) ? mrp : mrp.satirlar || mrp.liste || []).length, "· yalnız üretim planlı:", (Array.isArray(mrpPlanli) ? mrpPlanli : mrpPlanli.satirlar || []).length);
