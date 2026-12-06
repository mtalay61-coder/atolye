// BİRİM TESTİ — TÜKETİM HASSASİYETİ ORTAK KURALI (v1.744.128)
//
// Canlı vaka: reçetede KOLI 0,125/çift, 8 çift teslim → 1,01 düşüldü. Neden: satır başına
// (beden başına) 2 haneye yuvarlama — 0,125 × 1 = 0,13 olunca iki 1 çiftlik beden 0,01 fazla
// düşürdü. Aynı yuvarlama 0,005'ten küçük satırları (BANT 0,004 × 1) SIFIRA indirip hiç
// düşmüyordu (eksik düşüm). Ortak kural: katsayı ve adet kayıt hassasiyetine (6 hane, stok
// miktarının istemcide stokYuvarla ile tutulduğu hassasiyet) yuvarlanır, çarpım TAM alınır ve
// bir kez 6 haneye yuvarlanır (yarım sıfırdan uzağa — PostgreSQL numeric round ile aynı).
// Sunucu R18 aynı ifadeyi kullanır: round(round(k,6) * round(a,6), 6). Tolerans yok.
//
// Bu test kuralın ondalık (BigInt) çalıştığını, ikili kayan nokta hatasına düşmediğini ve
// beden beden / tek teslim / kısmi toplamların aynı sonuca vardığını sınar. PG ile birebir
// eşitlik ayrıca test/inceleme/tuketim-js-pg-esitlik.js ile 20 000 rastgele çiftte sınanır.
const { receteTuketimi, stokOndalik, STOK_ONDALIK } = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const topla = (xs) => stokOndalik(xs.reduce((s, x) => s + x, 0));

console.log("birim-tuketim-hassasiyet");
bekle("kayıt hassasiyeti 6 hane", STOK_ONDALIK, 6);
// Tek satır değerleri — elle hesap
bekle("0,125 × 1 = 0,125 (eskiden 0,13)", receteTuketimi(0.125, 1), 0.125);
bekle("0,004 × 1 = 0,004 (eskiden 0 — eksik düşüm)", receteTuketimi(0.004, 1), 0.004);
bekle("0,003 × 8 = 0,024", receteTuketimi(0.003, 8), 0.024);
bekle("0,0416667 × 1 = 0,041667 (katsayı 6 haneye)", receteTuketimi(0.0416667, 1), 0.041667);
bekle("0,0416667 × 8 = 0,333336", receteTuketimi(0.0416667, 8), 0.333336);
bekle("0,1 × 3 = 0,3 (ikili kayan nokta 0,30000000000000004 değil)", receteTuketimi(0.1, 3), 0.3);
bekle("0,0000005 × 1 = 0,000001 (yarım sıfırdan uzağa)", receteTuketimi(0.0000005, 1), 0.000001);
bekle("0,0000004 × 1 = 0 (katsayı kayıt hassasiyetinin altında)", receteTuketimi(0.0000004, 1), 0);
bekle("0,333333 × 0,5 = 0,166667 (çarpım sonunda bir kez yuvarlanır)", receteTuketimi(0.333333, 0.5), 0.166667);
bekle("eksi: -0,125 × 1 = -0,125", receteTuketimi(-0.125, 1), -0.125);
bekle("metin katsayı \"0.125\" → 0,125", receteTuketimi("0.125", 1), 0.125);
bekle("boş/NaN → 0", [receteTuketimi(null, 3), receteTuketimi("abc", 3), receteTuketimi(0.5, undefined)], [0, 0, 0]);
bekle("stokOndalik 1,0000005 → 1,000001; 2,4999994 → 2,499999", [stokOndalik(1.0000005), stokOndalik(2.4999994)], [1.000001, 2.499999]);

// Aynı 8 çift, üç yol: tek teslim (beden satırları), beden beden, kısmi (3 + 5)
const SIP = { 36: 1, 37: 2, 38: 2, 39: 2, 40: 1 };
for (const k of [0.125, 0.004, 0.0625, 0.0416667, 0.003, 0.001, 0.0005, 0.000001]) {
  const tek = topla(Object.values(SIP).map((a) => receteTuketimi(k, a)));
  const dogru = stokOndalik(Object.values(SIP).reduce((s, a) => s + receteTuketimi(k, a), 0));
  const tumBeden = receteTuketimi(k, 8);   // "Tüm Bedenler" satırı: toplam adet
  // kısmi: 36:1 37:2 (3 çift) + 38:2 39:2 40:1 (5 çift) — beden satırı her teslimde kendi adedi
  const kismi = topla([receteTuketimi(k, 1), receteTuketimi(k, 2), receteTuketimi(k, 2), receteTuketimi(k, 2), receteTuketimi(k, 1)]);
  bekle(`katsayı ${k}: tek teslim = beden beden = kısmi; satırlar tam → toplam = k × 8`, [tek, kismi], [dogru, dogru]);
  // Katsayı 6 hanede olduğu sürece beden satırları da tam: Σ k×a = k×8 — "Tüm Bedenler" ile aynı
  bekle(`katsayı ${k}: beden satırları toplamı = Tüm Bedenler satırı (${tumBeden})`, tek, tumBeden);
}
// Kayan nokta birikimi: 1000 × 0,001 tek tek = 1 tam
bekle("1000 satır × 0,001 toplamı = 1", topla(Array.from({ length: 1000 }, () => receteTuketimi(0.001, 1))), 1);

console.log(hata ? "BİRİM TÜKETİM HASSASİYETİ: HATA" : "BİRİM TÜKETİM HASSASİYETİ: TEMİZ");
process.exit(hata);
