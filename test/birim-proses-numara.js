// BİRİM TESTİ — REÇETE PROSES NUMARASI = REÇETEDEKİ YERİ (v1.744.304)
// Kullanıcı (8 Aralık, 27162 D): "Proses bir olsun. Bir sonraki 2, 3, 4 diye gitsin … numaralar atlayarak gitmiş."
// Kartta numara Tanımlar'daki genel sıradan (sira + 1) geliyordu: Kesim 1, Saya 2, Kalfa 5, Üste 7, Temizleme 8.
// Ölçülen: grupların sırası değişmez; elle numara yazınca proses o yere taşınır, yazılan sıra tam sayıdır ve yalnız
// yeri gerçekten değişen proseslere ürüne özel sıra yazılır.
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
// 27162 D'nin Tanımlar sırası (görüntüden: 1, 2, 5, 7, 8 → sira 0, 1, 4, 6, 7); araya bu üründe olmayan prosesler girer.
const T = [{ ad: "Kesim", sira: 0 }, { ad: "Saya", sira: 1 }, { ad: "Zımba", sira: 2 }, { ad: "Boya", sira: 3 }, { ad: "Kalfa", sira: 4 },
  { ad: "Ütü", sira: 5 }, { ad: "Üste", sira: 6 }, { ad: "Temizleme", sira: 7 }];
const sat = (proses) => ({ proses, hammaddeUrunId: "h", mamulRenk: "Kahve" });
const recete = ["Temizleme", "Kesim", "Üste", "Saya", "Kalfa"].map(sat);
const grupla = (ov) => E.receteProsesGrupla(recete, T, ov, []);
const ad = (l) => l.map((g) => g.proses);
const tasi = (ov, p, no) => E.receteProsesYerineTasi(grupla(ov), p, no, ov);

console.log("1 · Sıra değişmez, numara reçetedeki yer");
bekle("gruplar Tanımlar sırasıyla", ad(grupla({})), ["Kesim", "Saya", "Kalfa", "Üste", "Temizleme"]);
bekle("eski gösterim (sira + 1) atlıyordu", grupla({}).map((g) => g.sira + 1), [1, 2, 5, 7, 8]);
bekle("yeni gösterim (yer) 1..5", grupla({}).map((g, i) => i + 1), [1, 2, 3, 4, 5]);

console.log("2 · Elle numara: proses o yere taşınır");
const a = tasi({}, "Temizleme", 3);
bekle("Temizleme 3'e: sıra", ad(grupla(a)), ["Kesim", "Saya", "Temizleme", "Kalfa", "Üste"]);
bekle("yalnız taşınana özel sıra yazılır (tam sayı)", a, { Temizleme: 2 });
const b = tasi({}, "Üste", 1);
bekle("Üste 1'e: sıra", ad(grupla(b)), ["Üste", "Kesim", "Saya", "Kalfa", "Temizleme"]);
bekle("Üste 1'e: yalnız Üste", b, { Üste: -1 });
const c = tasi({}, "Kesim", 5);
bekle("Kesim 5'e (sona): sıra", ad(grupla(c)), ["Saya", "Kalfa", "Üste", "Temizleme", "Kesim"]);
bekle("Kesim sona: yalnız Kesim", c, { Kesim: 8 });
const d = tasi({}, "Kesim", 99);
bekle("listeden büyük numara → sona", ad(grupla(d)), ["Saya", "Kalfa", "Üste", "Temizleme", "Kesim"]);
bekle("aynı yer → değişiklik yok", tasi({}, "Kalfa", 3), null);
bekle("geçersiz numara → değişiklik yok", [tasi({}, "Kalfa", 0), tasi({}, "Kalfa", NaN)], [null, null]);

console.log("3 · Boşluk yoksa sonrakiler kaydırılır, hepsi tam sayı");
const e = tasi({}, "Kalfa", 2);
bekle("Kalfa 2'ye: sıra", ad(grupla(e)), ["Kesim", "Kalfa", "Saya", "Üste", "Temizleme"]);
bekle("Kalfa 2'ye: Kalfa 1, Saya 2 (Üste / Temizleme yerinde)", e, { Kalfa: 1, Saya: 2 });
bekle("bütün değerler tam sayı", Object.values(e).every(Number.isInteger), true);
// Var olan ürüne özel sıra korunur (başka proses taşınırken silinmez).
const f = tasi({ Üste: 0.5 }, "Temizleme", 1);
bekle("var olan özel sıra korunur", f && f.Üste, 0.5);
bekle("var olan özel sıra ile: sıra", ad(grupla(f)), ["Temizleme", "Kesim", "Üste", "Saya", "Kalfa"]);

console.log("4 · Ara proses adımı asıl prosesin arkasında kalır (080: sira + 0.5 …)");
// Kesirli sıra (ör. Kalfa 1.5) ara adımı (Kalfa + 0.5 = 2.0) sonraki prosesin (Saya 2) önüne / eşine itebilirdi.
const sirali = grupla(e).map((g) => g.sira);
bekle("ardışık iki proses arasında en az 1 fark", sirali.every((s, i) => i === 0 || s - sirali[i - 1] >= 1), true);

console.log(hata ? "BAŞARISIZ" : "TAMAM");
process.exit(hata);
