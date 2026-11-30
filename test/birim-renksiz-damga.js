// BİRİM TESTİ — RENKSİZ ("Standart" / boş) KİMLİK ALMAZ (v1.744.73)
// Canlı (30 Kasım, DENEME HAMMADDE): Tanımlar'da kullanıcının açtığı gerçek bir "Standart" renk kaydı (barkod 21, ton 109) vardı. Açılış
// damgası renksiz varyanta ve reçete satırına bu kaydın kimliğini adla veriyordu → kart renksiz satıra o kaydın kodlarını yazdı, reçetede
// ad Bej yapılınca kimlik "Standart" kaldı → KR081. Ölçülen: yer tutucu ada kimlik verilmez; gerçek renk adları eskisi gibi damgalanır.
const { renkKimligiBul, renkKimlikleriniDamgala } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const T = [{ id: "r-std", ad: "Standart", barkodKodu: "21", kod: "109" }, { id: "r-bej", ad: "Bej", barkodKodu: "15" }];
bekle("\"Standart\" adı Tanımlar'daki Standart kaydına bağlanmaz", renkKimligiBul("Standart", T), null);
bekle("boş ad kimlik almaz", renkKimligiBul("", T), null);
bekle("\"Standart \" (sondaki boşlukla) da yer tutucudur, kimlik almaz", renkKimligiBul("Standart ", T), null);
bekle("gerçek renk adı eskisi gibi kimlik alır (Bej → r-bej)", renkKimligiBul("bej", T), "r-bej");
const { urunler } = renkKimlikleriniDamgala([{ id: "u1", variants: [{ renk: "Standart", beden: "Standart" }, { renk: "Bej", beden: "Standart" }],
  recete: [{ id: "s1", renk: "Standart", mamulRenk: "1068 - Siyah" }, { id: "s2", renk: "Bej", mamulRenk: "1009 - Bordo Süet" }] }], T);
bekle("açılış damgası: renksiz varyant kimliksiz kalır, Bej varyantı r-bej alır", urunler[0].variants.map((v) => v.renkId || null), [null, "r-bej"]);
bekle("açılış damgası: reçetenin Standart satırı kimliksiz kalır, Bej satırı r-bej alır", urunler[0].recete.map((r) => r.renkId || null), [null, "r-bej"]);
console.log(hata ? "BAŞARISIZ" : "TAMAM");
process.exit(hata);
