// BİRİM TESTİ — «EKSİKLE KAPANDI» ESKİ EKRANLARDA (yeni stok modeli A3, 15. tur; v1.744.910).
// Kullanıcı: "Eski liste, sayaç, Atölye, Barkod ve raporların «Eksikle kapandı» durumunu doğru değerlendirdiğini doğrula."
// Kural: sunucu eksikle kapatmada uretim.asama = "Eksikle kapandı", stoga_eklendi_mi = false yazar. Bu durum KAPALI (aktif değil, kuyruğa /
// atölyeye / barkod planına / açık iş tablosuna / yarı mamule girmez) ama TAMAMLANDI DEĞİL (tamamlanan sayısına, «stokta»ya girmez).
// Sürüm 1 kayıtlarında bu değer yok → aynı girdiyle eski sonuç (ölçülür: eski süzgeçle karşılaştırma).
const fs = require("fs"); const path = require("path");
const { uretimEksikleKapandiMi, uretimKapaliMi, prosesKuyrugu, uretimRaporuHesapla } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const adim = (proses, ek) => ({ proses, tamamlandiMi: false, atamalar: [], ...ek });
const emir = (id, asama, ek) => ({ id, siparisNo: `S-${id}`, urunId: "m", model: "M", renk: "Siyah", adet: 8, asama, stogaEklendiMi: false,
  bedenMiktarlari: [{ beden: "38", miktar: 8 }], prosesIlerleme: [adim("Kesim"), adim("Saya")], ...(ek || {}) });

console.log("E1. yardımcılar");
bekle("Eksikle kapandı → eksikle: evet, kapalı: evet", [uretimEksikleKapandiMi(emir("a", "Eksikle kapandı")), uretimKapaliMi(emir("a", "Eksikle kapandı"))], [true, true]);
bekle("Tamamlandı → eksikle: hayır, kapalı: evet", [uretimEksikleKapandiMi(emir("a", "Tamamlandı")), uretimKapaliMi(emir("a", "Tamamlandı"))], [false, true]);
bekle("Planlandı / Kesim / boş / null → kapalı değil", ["Planlandı", "Kesim", undefined].map((x) => uretimKapaliMi(emir("a", x))).concat([uretimKapaliMi(null)]), [false, false, false, false]);

console.log("E2. Proses Planlama kuyruğu (274)");
const liste = [emir("p", "Planlandı"), emir("k", "Kesim"), emir("t", "Tamamlandı"), emir("e", "Eksikle kapandı"), emir("i", "Planlandı", { iptal: true })];
bekle("eksikle kapanan ve tamamlanan kuyrukta YOK; süren ikisi var", prosesKuyrugu(liste, "Kesim").map((x) => x.o.id), ["p", "k"]);
const s1 = liste.filter((o) => o.asama !== "Eksikle kapandı");
const eskiSuzgec = (l) => l.filter((o) => !o.iptal && o.asama !== "Tamamlandı").map((o) => o.id);
bekle("sürüm 1 kayıtları (Eksikle kapandı yok): eski süzgeçle AYNI sonuç", prosesKuyrugu(s1, "Kesim").map((x) => x.o.id), eskiSuzgec(s1).filter((id) => ["p", "k"].includes(id)));

console.log("E3. Üretim raporu (276) — açık iş tablosu");
const donem = { bas: new Date("2026-01-01"), son: new Date("2027-01-01"), gunler: [new Date("2026-12-14")] };
let r = null; try { r = uretimRaporuHesapla(liste, [], { prosesler: [{ ad: "Kesim", sira: 1 }, { ad: "Saya", sira: 2 }] }, donem); } catch (e) { r = { hata: String(e) }; }
const acik = r && (r.acik || r.acikIsler || []);
bekle("açık işler: yalnız süren (p, k); Tamamlandı ve Eksikle kapandı yok", (acik || []).map((x) => x.id).filter((id) => id !== "i").sort(), ["k", "p"]);

console.log("E4. kaynakta her eski yer yardımcıyı kullanıyor (sayaç / Atölye / Barkod / rapor / kart / dışa aktarım)");
const src = (f) => fs.readFileSync(path.join(__dirname, "../src", f), "utf8");
const yerler = [["110-navigasyon.jsx", /aktifUretimler = \(uretim \|\| \[\]\)\.filter\(\(o\) => !uretimKapaliMi\(o\)/], ["274-proses-planlama.jsx", /!o\.iptal && !uretimKapaliMi\(o\)/],
  ["280-atolye.jsx", /if \(uretimKapaliMi\(o\)\) return;/], ["285-barkod-atolye.jsx", /u\.iptal \|\| uretimKapaliMi\(u\)/], ["276-uretim-raporu.jsx", /const bitti = uretimKapaliMi\(o\)/],
  ["248-finans-rapor.jsx", /bugunMu && uretimKapaliMi\(u\)/], ["300-uretim.jsx", /if \(uretimEksikleKapandiMi\(o\)\) return URETIM_EKSIKLE_KAPANDI;/],
  ["300-uretim.jsx", /devamEdenSiparisSayisi = filtreliOrders\.filter\(\(o\) => !uretimKapaliMi\(o\)/], ["310-uretimkarti.jsx", /uretimEksikleKapandiMi\(o\) \? URETIM_EKSIKLE_KAPANDI/],
  ["093-yedekleme.jsx", /Aşama: uretimEksikleKapandiMi\(o\) \? URETIM_EKSIKLE_KAPANDI/]];
bekle("10 yer", yerler.map(([f, re]) => `${f}:${re.test(src(f))}`), yerler.map(([f]) => `${f}:true`));
// Bilinçli olarak DEĞİŞMEYEN: maliyet raporunun «yalnız tamamlanan» süzgeci (248 ~645) — eksikle kapanan tamamlanmış sayılmaz.
bekle("maliyet raporu «yalnız tamamlanan»: eksikle kapanan GİRMEZ (asama === Tamamlandı kalır)", /const tamamlandi = u\.asama === "Tamamlandı";/.test(src("248-finans-rapor.jsx")), true);

console.log(hata ? "\nBAŞARISIZ" : "\nTAMAM");
process.exit(hata);
