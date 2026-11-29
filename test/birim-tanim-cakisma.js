// BİRİM TESTİ — TANIM ÇAKIŞMASI (v1.744.38, inceleme 25 B2, 089 tanimCakismalari). İki cihaz Tanımlar'ı aynı anda değiştirdiğinde:
// farklı öğeler / aynı öğenin farklı alanları sessizce birleşir; AYNI alana iki farklı değer, ya da bir tarafın sildiğini öbürünün
// değiştirmesi ÇAKIŞMA olarak listelenir (eskiden yerel değer sessizce seçiliyordu). Sayaçlar çakışma değildir (büyüğü).
const { tanimCakismalari, tanimOtomatikBirlestir, tanimlarUzlastir, tanimYeniKodlariAyir, tabansizTaban, tanimKayipTaban } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const taban = { renkler: [{ id: "r1", ad: "Siyah", kod: "11" }, { id: "r2", ad: "Vizon Yılan", kod: "12" }], bedenler: [{ id: "b1", ad: "40" }], kodSayaclari: { renk: 12 } };
const kopya = (x) => JSON.parse(JSON.stringify(x));

// 1. farklı öğe eklendi (A renk, B beden) → çakışma yok, birleşimde ikisi de var
{ const y = kopya(taban); y.renkler.push({ id: "r3", ad: "Kırmızı" }); y.kodSayaclari.renk = 13;
  const b = kopya(taban); b.renkler.push({ id: "r4", ad: "Lacivert" }); b.kodSayaclari.renk = 14;
  bekle("1 farklı yeni öğeler: çakışma yok", tanimCakismalari(y, b, taban), []);
  const u = tanimOtomatikBirlestir(tanimlarUzlastir(y, b, taban, {}).tanimlar, y, b);
  bekle("1 birleşimde ikisi de var", u.renkler.map((r) => r.ad).sort(), ["Kırmızı", "Lacivert", "Siyah", "Vizon Yılan"]);
  bekle("1 sayaç = büyüğü (çakışma sayılmaz)", u.kodSayaclari.renk, 14); }
// 2. aynı öğenin FARKLI alanları → çakışma yok, ikisi de korunur
{ const y = kopya(taban); y.renkler[1].ad = "Vizon Deri";
  const b = kopya(taban); b.renkler[1].kod = "99";
  bekle("2 aynı öğe farklı alan: çakışma yok", tanimCakismalari(y, b, taban), []);
  const u = tanimlarUzlastir(y, b, taban, {}).tanimlar;
  bekle("2 iki alan da korunur", [u.renkler[1].ad, u.renkler[1].kod], ["Vizon Deri", "99"]); }
// 3. aynı alana iki farklı değer → ÇAKIŞMA (sessizce yerel seçilmez)
{ const y = kopya(taban); y.renkler[1].ad = "Vizon Rugan";
  const b = kopya(taban); b.renkler[1].ad = "Vizon Deri";
  bekle("3 aynı alan: çakışma", tanimCakismalari(y, b, taban).map((c) => [c.yol, c.yerel, c.bulut, c.tur]), [["renkler › Vizon Rugan › ad", "Vizon Rugan", "Vizon Deri", "deger"]]); }
// 4. aynı alana AYNI değer → çakışma yok
{ const y = kopya(taban); y.renkler[1].ad = "Vizon Deri"; const b = kopya(y);
  bekle("4 aynı değer: çakışma yok", tanimCakismalari(y, b, taban), []); }
// 5. bu cihaz sildi, başka cihaz değiştirdi → çakışma; tersi de
{ const y = kopya(taban); y.renkler = y.renkler.filter((r) => r.id !== "r2");
  const b = kopya(taban); b.renkler[1].ad = "Vizon Deri";
  bekle("5a sildim / değişti: çakışma", tanimCakismalari(y, b, taban).map((c) => [c.yol, c.tur]), [["renkler › Vizon Deri", "silindi-yerel"]]);
  bekle("5b değiştirdim / silindi: çakışma", tanimCakismalari(b, y, taban).map((c) => [c.yol, c.tur]), [["renkler › Vizon Deri", "silindi-bulut"]]); }
// 6. taban bilinmiyor → çakışma bilinemez (eski birleşim)
bekle("6 taban yok: liste boş", tanimCakismalari({ a: 1 }, { a: 2 }, undefined), []);
// 7. yalnız bir taraf değişti → çakışma yok
{ const y = kopya(taban); y.bedenler[0].ad = "40 Geniş";
  bekle("7 tek taraflı değişiklik: çakışma yok", tanimCakismalari(y, kopya(taban), taban), []); }
// 8. düz alan (girisAktifMi gibi) iki farklı değer → çakışma
bekle("8 düz alan", tanimCakismalari({ ...taban, x: 1 }, { ...taban, x: 2 }, { ...taban, x: 0 }).map((c) => c.yol), ["x"]);
// 8b. alan TABANDA YOK, iki taraf farklı değerle ekledi (renk ton kodu) → çakışma; aynı değerle → yok; yalnız biri ekledi → yok
{ const y = kopya(taban); y.renkler[1].tonKodu = "202"; const b = kopya(taban); b.renkler[1].tonKodu = "201";
  bekle("8b tabanda olmayan alana iki farklı değer: çakışma", tanimCakismalari(y, b, taban).map((c) => [c.yol, c.yerel, c.bulut]), [["renkler › Vizon Yılan › tonKodu", "202", "201"]]);
  const y2 = kopya(taban); y2.renkler[1].tonKodu = "201";
  bekle("8b aynı değer: çakışma yok", tanimCakismalari(y2, b, taban), []);
  bekle("8b yalnız bir taraf ekledi: çakışma yok", tanimCakismalari(y, kopya(taban), taban), []); }
// 9. KOD AYRIMI: iki cihaz aynı sayaçtan aynı kodu verdi (ton kodu 101, barkod kodu 13). Sunucudaki öğe kodunu KORUR, bu cihazın
//    yeni öğesi sıradaki boş koda geçer; ikisi de kalır.
{ const bulut = { renkler: [{ id: "r1", ad: "Siyah", kod: "100", barkodKodu: 11 }, { id: "r4", ad: "Lacivert", kod: "101", barkodKodu: 13 }], renkKombinasyonlari: [{ id: "k1", kod: "1001", renkIdler: ["r1"] }], kodSayaclari: { renk: 13 } };
  const birlesik = { ...kopya(bulut), renkler: [...kopya(bulut).renkler, { id: "r3", ad: "Kırmızı", kod: "101", barkodKodu: 13 }] };
  const a = tanimYeniKodlariAyir(birlesik, bulut);
  bekle("9 sunucudaki Lacivert kodlarını korur", a.tanimlar.renkler.find((r) => r.id === "r4"), { id: "r4", ad: "Lacivert", kod: "101", barkodKodu: 13 });
  const k = a.tanimlar.renkler.find((r) => r.id === "r3");
  bekle("9 yeni Kırmızı sıradaki kodlara geçer", [k.kod, k.barkodKodu], ["102", 14]);
  bekle("9 değişiklik bildirilir", a.degisenler.map((d) => `${d.ad}:${d.alan}:${d.eski}>${d.yeni}`), ["Kırmızı:kod:101>102", "Kırmızı:barkodKodu:13>14"]);
  bekle("9 girdi değişmedi (saf)", birlesik.renkler[2].kod, "101");
  const tum = a.tanimlar.renkler.map((r) => r.kod); bekle("9 ton kodları tekil", tum.length, new Set(tum).size); }
// 10. çakışma yoksa dokunulmaz (aynı nesne döner)
{ const b = { renkler: [{ id: "r1", ad: "Siyah", kod: "100", barkodKodu: 11 }] };
  const y = { renkler: [...b.renkler, { id: "r2", ad: "Mavi", kod: "103", barkodKodu: 12 }] };
  bekle("10 çakışma yok → aynı nesne", tanimYeniKodlariAyir(y, b).tanimlar === y, true); }
// 11. kombinasyon kodu çakışması sessizce değiştirilmez → açık çakışma
{ const b = { renkler: [], renkKombinasyonlari: [{ id: "k1", kod: "1003", renkIdler: ["r1"] }] };
  const y = { renkler: [], renkKombinasyonlari: [...b.renkKombinasyonlari, { id: "k2", kod: "1003", renkIdler: ["r2"] }] };
  const a = tanimYeniKodlariAyir(y, b);
  bekle("11 kombinasyon kodu: açık çakışma", a.kombiCakismalari.map((c) => [c.yol, c.tur]), [["kombinasyonlar › kod 1003", "kod"]]);
  bekle("11 kombinasyon kodu değişmedi", a.tanimlar.renkKombinasyonlari.map((k) => k.kod), ["1003", "1003"]); }
// ───────── TABANSIZ TABAN + SIRA BAĞIMSIZLIĞI (v1.744.66; tanı stok-v2/guvenlik/81) ─────────
{ const ad = (t) => (t.renkler || []).map((r) => r.ad + (r.kod ? "/" + r.kod : "")).sort();
  const yerel = { renkler: [{ id: "r1", ad: "Siyah" }, { id: "r2", ad: "Taba" }, { id: "r-gri", ad: "Eski Gri" }, { id: "r-mor", ad: "Yerel Mor" }], ozelKodAlanlari: [{ id: "oka-1", ad: "Özel Kod 1" }], firma: "A" };
  const bulut = { renkler: [{ id: "r1", ad: "Siyah Süet" }, { id: "r2", ad: "Taba", kod: "777" }, { id: "r-lac", ad: "Lacivert" }], __silinenler: { "r-gri": Date.now() }, firma: "A" };
  const tb = tabansizTaban(yerel, bulut);
  bekle("12 tabansız taban: ortak kimlikler yerel hâliyle; başka cihazda SİLİNMİŞ (defterde) öğe tabanda KALIR; yalnız bu cihazda olan yeni öğe tabanda YOK", tb.renkler.map((r) => r.id), ["r1", "r2", "r-gri"]);
  bekle("12 sunucuda hiç olmayan liste tabanda da yok (boş liste değil)", "ozelKodAlanlari" in tb, false);
  bekle("13 YANLIŞ ÇAKIŞMA YOK: yalnız bu cihazda olan varsayılan kayıt (sunucuda liste yok) çakışma sayılmaz", tanimCakismalari(yerel, bulut, tb), []);
  const u = tanimlarUzlastir(yerel, bulut, tb, {});
  bekle("14 uzlaştırma: AD ve KOD değişikliği sunucudan alındı, başka cihazın eklediği korundu, silinmiş kayıt YENİDEN OLUŞMADI, yerel yeni öğe kaldı", ad(u.tanimlar), ["Lacivert", "Siyah Süet", "Taba/777", "Yerel Mor"]);
  bekle("14 yerel yeni liste (özel kod alanı) kaldı", (u.tanimlar.ozelKodAlanlari || []).map((x) => x.id), ["oka-1"]);
  // Eski davranışın kanıtı: tabansız (undefined) iki yönlü birleştirmede aynı kimlikte bu cihaz kazanır — bu yol artık yazmada kullanılmaz.
  bekle("15 (karşılaştırma) taban YOKKEN iki yönlü birleştirme başka cihazın ad / kod değişikliğini GERİ ALIR", ad(tanimlarUzlastir(yerel, bulut, undefined, {}).tanimlar), ["Lacivert", "Siyah", "Taba", "Yerel Mor"]);
  // Boş taban listesi + sunucuda liste yok + yerelde öğe (eski tabansız tabanın ürettiği durum): çakışma değil.
  bekle("16 tabanda BOŞ liste, sunucuda liste yok, bu cihazda öğe: çakışma değil", tanimCakismalari({ ozelKodAlanlari: [{ id: "a", ad: "X" }] }, {}, { ozelKodAlanlari: [] }), []);
  // GERÇEK tabanla: tabanda olan öğeyi başka cihaz sildi, bu cihaz DEĞİŞTİRDİ → gerçek çakışma; dokunmadıysa silme uygulanır.
  const tg = { renkler: [{ id: "r1", ad: "Siyah" }, { id: "r-gri", ad: "Eski Gri" }] }; const bg = { renkler: [{ id: "r1", ad: "Siyah" }] };
  bekle("17 gerçek taban: silinen öğe bu cihazda DEĞİŞTİYSE çakışma", tanimCakismalari({ renkler: [tg.renkler[0], { id: "r-gri", ad: "Koyu Gri" }] }, bg, tg).map((c) => c.tur), ["silindi-bulut"]);
  bekle("17 gerçek taban: silinen öğeye bu cihaz dokunmadıysa çakışma yok ve öğe yeniden oluşmaz", [tanimCakismalari(tg, bg, tg), ad(tanimlarUzlastir({ renkler: [...tg.renkler, { id: "r-mor", ad: "Yerel Mor" }] }, bg, tg, {}).tanimlar)], [[], ["Siyah", "Yerel Mor"]]);
  bekle("18 gerçek taban: aynı öğede iki farklı ad → çakışma (yazma durur)", tanimCakismalari({ renkler: [{ id: "r1", ad: "Siyah Mat" }] }, { renkler: [{ id: "r1", ad: "Siyah Süet" }] }, { renkler: [{ id: "r1", ad: "Siyah" }] }).map((c) => [c.yol, c.tur]), [["renkler › Siyah Mat › ad", "deger"]]); }
// ───────── TABAN KAYBOLMUŞKEN (vardı, saklanamadı): ortak kayıttaki fark sessizce sunucuya çevrilmez (v1.744.66) ─────────
{ const ad = (t) => (t.renkler || []).map((r) => r.ad + (r.kod ? "/" + r.kod : "")).sort();
  const yerel = { renkler: [{ id: "r1", ad: "Siyah Mat", kod: "101" }, { id: "r2", ad: "Taba", kod: "102" }, { id: "r-gri", ad: "Eski Gri" }, { id: "r-mor", ad: "Yerel Mor" }], firma: { ad: "A", tel: "1" }, not: "yerel", kodSayaclari: { renk: 5 } };
  const bulut = { renkler: [{ id: "r1", ad: "Siyah Süet", kod: "101" }, { id: "r2", ad: "Taba", kod: "777", yeniAlan: 1 }, { id: "r-lac", ad: "Lacivert" }], __silinenler: { "r-gri": Date.now() }, firma: { ad: "A", tel: "2" }, not: "sunucu", kodSayaclari: { renk: 9 } };
  const tb = tanimKayipTaban(yerel, bulut);
  bekle("19 kayıp taban: ortak öğede yalnız iki tarafta AYNI alanlar; farklı alan tabanda yok", tb.renkler.filter((r) => r.id === "r1" || r.id === "r2"), [{ id: "r1", kod: "101" }, { id: "r2", ad: "Taba" }]);
  const c = tanimCakismalari(yerel, bulut, tb);
  bekle("20 ortak kayıttaki HER fark çakışma: ad, kod, kimliksiz alan (firma tel), düz değer (not); otomatik sayaç ve yalnız bir tarafta olan alan çakışma DEĞİL", c.map((x) => x.yol).sort(), ["firma › tel", "not", "renkler › Siyah Mat › ad", "renkler › Taba › kod"].sort());
  bekle("20 çakışma kaydı iki değeri de taşır (inceleme için)", c.filter((x) => /Siyah Mat/.test(x.yol)).map((x) => [x.yerel, x.bulut]), [["Siyah Mat", "Siyah Süet"]]);
  bekle("21 (karşılaştırma) taban hiç yoktuysa aynı veri çakışma vermez — sunucu esas", tanimCakismalari(yerel, bulut, tabansizTaban(yerel, bulut)), []);
  // Onaylanınca (yazma devam eder) üç yönlü birleştirme: çakışan yaprakta bu cihaz, başka cihazın EKLEDİĞİ ve silme korunur.
  const u = tanimlarUzlastir(yerel, bulut, tb, {});
  bekle("22 onaydan sonra: bu cihazın değerleri gitti, başka cihazın eklediği korundu, silinen kayıt yeniden oluşmadı, yerel yeni öğe kaldı", ad(u.tanimlar), ["Lacivert", "Siyah Mat/101", "Taba/102", "Yerel Mor"]);
  bekle("22 başka cihazın yalnız kendisinde olan alanı korundu", u.tanimlar.renkler.find((r) => r.id === "r2").yeniAlan, 1);
  // Ortak kayıtlarda fark yoksa (iki taraf yalnız ekledi) çakışma yok.
  const y2 = { renkler: [{ id: "r1", ad: "Siyah" }, { id: "r-mor", ad: "Yerel Mor" }] }; const b2 = { renkler: [{ id: "r1", ad: "Siyah" }, { id: "r-lac", ad: "Lacivert" }] };
  bekle("23 ortak kayıtlarda fark yok: çakışma yok, iki taraf da eklediğini korur", [tanimCakismalari(y2, b2, tanimKayipTaban(y2, b2)), ad(tanimlarUzlastir(y2, b2, tanimKayipTaban(y2, b2), {}).tanimlar)], [[], ["Lacivert", "Siyah", "Yerel Mor"]]); }
console.log(hata ? "── tanım çakışması testi HATALI ──" : "── tanım çakışması testi temiz ──");
process.exit(hata);
