// BİRİM TESTİ — RENKSİZ VARYANTIN BARKODU 0000 (v1.744.74, kullanıcı kararı "Renksiz 0000 kullansın")
// Canlı (88/89, 30 Kasım): Tanımlar'da gerçek bir "Standart" renk kaydı (kod 21) var; 26 kimliksiz renksiz varyantın barkodu bugüne kadar
// … 0021 … idi. Ölçülen: renksiz yeni barkodu 0000; "Standart" kaydına KİMLİKLE bağlı varyantın barkodu değişmez (0021); eski 0021 etiketi
// ve yeni 0000 etiketi AYNI varyant nesnesine çıkar; 0000 renksizi olmayan üründe hiçbir varyanta çıkmaz; ikisi bir arada olan üründe
// 0021 kimlikli olana, 0000 renksize çıkar; gerçek renkler (Bej) değişmez. Ekranda okutma: test/inceleme/ekran-renksiz-barkod-okut.js.
const { varyantinBarkodu, urunBarkoduCoz, varyantRenksizMi, renkKimligiDogrulanamaz, barkodSatiriCokVaryantMi, KIMLIK_DEPOSU, stokV2AktifAyarla } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const T = { renkler: [{ id: "r-std", ad: "Standart", barkodKodu: "21" }, { id: "r-bej", ad: "Bej", barkodKodu: "15" }],
  bedenler: [{ id: "b36", ad: "36", barkodKodu: 2, tip: "Beden" }], asortiler: [], renkKombinasyonlari: [] };
const u1 = { id: "u1", stokNo: 69, olcuTipi: "Beden", variants: [{ renk: "Standart", beden: "Standart" }, { renk: "Bej", renkId: "r-bej", beden: "Standart" }] };
const u2 = { id: "u2", stokNo: 70, olcuTipi: "Beden", variants: [{ renk: "Standart", renkId: "r-std", beden: "Standart" }] };
const u3 = { id: "u3", stokNo: 71, olcuTipi: "Beden", variants: [{ renk: "Standart", beden: "Standart" }, { renk: "Standart", renkId: "r-std", beden: "Standart" }] };
const u4 = { id: "u4", stokNo: 50, olcuTipi: "Beden", variants: [{ renk: "", beden: "36" }] };
// Canlıda renksiz varyant istemciye "Standart" adıyla gelir (86: eski varyant görünümü renk "Standart"); FUSPET gibi ölçülü renksiz.
const u5 = { id: "u5", stokNo: 51, olcuTipi: "Beden", variants: [{ renk: "Standart", beden: "36" }] };
const stok = [u1, u2, u3, u4, u5];
const coz = (k) => { const r = urunBarkoduCoz(k, stok, T); return r && r.variant ? `${r.urun.id}#${r.urun.variants.indexOf(r.variant)}` : null; };
bekle("renksiz (kimliksiz Standart) yeni barkodu 90·0069·0000·00", varyantinBarkodu(u1, u1.variants[0], T), "900069000000");
bekle("renksiz, boş adlı ve ölçülü (36): 90·0050·0000·02", varyantinBarkodu(u4, u4.variants[0], T), "900050000002");
bekle("gerçek renk Bej değişmez: 90·0069·0015·00", varyantinBarkodu(u1, u1.variants[1], T), "900069001500");
bekle("\"Standart\" kaydına KİMLİKLE bağlı varyant değişmez: 90·0070·0021·00", varyantinBarkodu(u2, u2.variants[0], T), "900070002100");
bekle("yeni 0000 etiketi → renksiz varyant (u1#0)", coz("900069000000"), "u1#0");
bekle("ESKİ 0021 etiketi → AYNI renksiz varyant (u1#0)", coz("900069002100"), "u1#0");
bekle("boş adlı renksiz: yeni 0000 etiketi → u4#0 (eski kodda boş ad Tanımlar'da bulunamadığı için barkodu HİÇ yoktu; eski etiket yok)", [coz("900050000002"), coz("900050002102")], ["u4#0", null]);
bekle("ölçülü renksiz (\"Standart\", 36): yeni 90·0051·0000·02, yeni ve ESKİ 0021 etiketi aynı varyant (u5#0)", [varyantinBarkodu(u5, u5.variants[0], T), coz("900051000002"), coz("900051002102")], ["900051000002", "u5#0", "u5#0"]);
bekle("Standart kaydına bağlı varyantın barkodu (0021) → o varyant (u2#0)", coz("900070002100"), "u2#0");
bekle("0000 renksizi olmayan üründe hiçbir varyanta çıkmaz (u2, yalnız kimlikli Standart)", coz("900070000000"), null);
// BEKLENEN DAVRANIŞ (açık): aynı ürün + ölçüde renksiz (kimliksiz "Standart") VE gerçek "Standart" kaydına kimlikle bağlı varyant birlikte.
// 1.744.73'e kadar ikisinin barkodu AYNIYDI (… 0021 …); eski 0021 etiketi hangisi için basıldı bilinemez → ÇÖZÜLMEZ (null), hiçbir varyanta
// yönelmez. Yeni 0000 etiketi yalnız renksize çıkar. Kart barkodları: renksiz 0000, kimlikli Standart 0021 (yeni basılan etiketler ayrışır).
bekle("ikisi bir arada (u3): yeni 0000 → renksiz (u3#0); ESKİ 0021 → BELİRSİZ, çözülmez (null) — sessizce kimlikli Standart'a da renksize de gitmez",
  [coz("900071000000"), coz("900071002100")], ["u3#0", null]);
bekle("ikisi bir arada (u3): kart barkodları ayrışır — renksiz 900071000000, kimlikli Standart 900071002100",
  [varyantinBarkodu(u3, u3.variants[0], T), varyantinBarkodu(u3, u3.variants[1], T)], ["900071000000", "900071002100"]);
// Karşı sınama: genel renklerde bu kural yalnız AYNI ölçüde ikilik varsa devreye girer; farklı ölçülerde eski (kimliksiz) ve yeni (kimlikli)
// varyantlar yan yana durabilir, renk etiketleri okunmaya devam eder.
const u6 = { id: "u6", stokNo: 52, olcuTipi: "Beden", variants: [{ renk: "Bej", renkId: "r-bej", beden: "36" }, { renk: "Bej", beden: "Standart" }] };
stok.push(u6);
bekle("Bej: 36 kimlikli, ölçüsüz kimliksiz (karışık eski veri) — ikisi de çözülür, renk etiketi de", [coz("900052001502"), coz("900052001500"), (urunBarkoduCoz("9000520015", stok, T) || {}).seviye], ["u6#0", "u6#1", "renk"]);
bekle("Bej etiketi → Bej (u1#1)", coz("900069001500"), "u1#1");

// ---- v1.744.76: RENKSİZ KİMLİKLE ----
// v1.744.78 (kullanıcı): kimliği DOLU ama Tanımlar'da bulunamayan varyant renksiz SAYILMAZ (1.744.76'da EVET sayılıyordu — beklenti bilerek değişti).
bekle("renksiz mi (kimlikle): kimliksiz Standart EVET · gerçek Standart kaydına bağlı HAYIR · boş ad EVET · Bej HAYIR · tanımda OLMAYAN kimlikli Standart HAYIR",
  [varyantRenksizMi(u1.variants[0], T), varyantRenksizMi(u2.variants[0], T), varyantRenksizMi(u4.variants[0], T), varyantRenksizMi(u1.variants[1], T), varyantRenksizMi({ renk: "Standart", renkId: "silinmis" }, T)],
  [true, false, true, false, false]);
const u7 = { id: "u7", stokNo: 53, olcuTipi: "Beden", variants: [{ renk: "Standart", renkId: "bozuk-kimlik", beden: "Standart" }] };
stok.push(u7);
bekle("kimliği bulunamayan Standart (u7): doğrulanamaz; barkodu YOK (0000'a da 0021'e de geçmez); 0000 ve 0021 okutması ÇÖZÜLMEZ",
  [renkKimligiDogrulanamaz(u7.variants[0], T), varyantinBarkodu(u7, u7.variants[0], T), coz("900053000000"), coz("900053002100")], [true, "", null, null]);
bekle("doğrulanamaz yalnız kimlik DOLU ve tanımsızsa: kimliksiz renksiz HAYIR, gerçek Standart HAYIR, Bej HAYIR",
  [renkKimligiDogrulanamaz(u1.variants[0], T), renkKimligiDogrulanamaz(u2.variants[0], T), renkKimligiDogrulanamaz(u1.variants[1], T)], [false, false, false]);

// ---- v1.744.76: KİMLİK DEPOSU OKUNAMAZSA KORUMA KALKMAZ (PostgreSQL kipi = stok v2 açık) ----
stokV2AktifAyarla(true); KIMLIK_DEPOSU.hazir = false;
bekle("depo OKUNAMADI + PG kipi + Tanımlar'da gerçek Standart: renksiz satıra barkod BASILMAZ, yeni 0000 ve eski 0021 ÇÖZÜLMEZ",
  [varyantinBarkodu(u1, u1.variants[0], T), coz("900069000000"), coz("900069002100")], ["", null, null]);
bekle("depo okunamadı: gerçek renk (Bej) etkilenmez — barkod ve okutma sürer", [varyantinBarkodu(u1, u1.variants[1], T), coz("900069001500")], ["900069001500", "u1#1"]);
const T2 = { ...T, renkler: T.renkler.filter((r) => r.ad !== "Standart") };
bekle("depo okunamadı ama Tanımlar'da \"Standart\" kaydı YOK: birleşme olamaz, renksiz 0000 basılır ve çözülür",
  [varyantinBarkodu(u1, u1.variants[0], T2), (urunBarkoduCoz("900069000000", stok, T2) || {}).variant === u1.variants[0]], ["900069000000", true]);
KIMLIK_DEPOSU.hazir = true; KIMLIK_DEPOSU.urun.set("u1", [{ renkAd: "Standart", olcuAd: "Standart" }, { renkAd: "Standart", olcuAd: "Standart" }, { renkAd: "Bej", olcuAd: "Standart" }]);
bekle("depo OKUNDU, sunucuda u1 Standart/Standart için İKİ varyant: barkod basılmaz, kod çözülmez", [barkodSatiriCokVaryantMi("u1", "Standart", "Standart", T), varyantinBarkodu(u1, u1.variants[0], T), coz("900069000000")], [true, "", null]);
KIMLIK_DEPOSU.urun.set("u1", [{ renkAd: "Standart", olcuAd: "Standart" }, { renkAd: "Bej", olcuAd: "Standart" }]);
bekle("depo OKUNDU, sunucuda TEK renksiz varyant: barkod 0000, yeni ve eski etiket çözülür", [varyantinBarkodu(u1, u1.variants[0], T), coz("900069000000"), coz("900069002100")], ["900069000000", "u1#0", "u1#0"]);
KIMLIK_DEPOSU.hazir = false; KIMLIK_DEPOSU.urun.clear(); stokV2AktifAyarla(false);
console.log(hata ? "BAŞARISIZ" : "TAMAM");
process.exit(hata);
