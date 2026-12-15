// BİRİM TESTİ — GERİ YÜKLEME ÖNCESİ KURTARMA KOPYASI (049, 1.744.928; YALNIZ YEREL)
//
// Kullanıcı (16 Aralık): "`yedek:geri-yukleme-oncesi` düz metin hâlinde başka kullanıcıya bırakılmasın. … İşlem sürerken kopyayı koru;
// işlem sonuçlandıktan sonra çıkış/kullanıcı/firma değişiminde cihazdaki kopyayı temizle. Kurtarma kopyası güvenceye alınmadan veya geri
// yükleme sonucu belirsizken onu sessizce silme."
//   K — kurtarmaKarari: saf karar (yok / sil / sor / sakla).
//   V — kurtarmaKopyasiGorunurMu: yalnız sahibine; sahipsiz eski kopya yalnız Yönetici'ye.
//   A — kurtarmaAcilisDuzelt: "islemde" kalmış durum → "belirsiz".
//   C — kurtarmaKopyasiniKapat: sessiz silme yalnız sonuclandi+indirildi; belirsiz/indirilmemiş → sorulur (iptal → false, hiçbir şey
//       silinmez) ya da saklanır; sahibi olmayan → saklanır. Her durumda bekleyen demeti, park içerikleri, belirsiz işlem defteri, günlük
//       dışı veri anahtarları dokunulmaz.
//       Depo okunamıyorsa (get/list hatası) kopya "yok" sayılmaz, durum etiketi silinmez.
//   D — kurtarmaKopyasiniIndirVeDogrulat: indirme bağlantısı + onay; iptal → null.
//   G — gunlukYedekGorunurMu: etiket kaldırılmışsa (çıkış) / başka kullanıcınınsa eski günlük yedek görünmez.
const bellek = {};
const depo = {};
let onayCevabi = true; const sorular = []; const indirmeler = [];
global.window = global.window || {};
global.window.localStorage = {
  getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; },
  key: (i) => Object.keys(bellek)[i], get length() { return Object.keys(bellek).length; },
};
global.window.storage = {
  get: async (k) => { if (!(k in depo)) throw new Error("yok"); return { key: k, value: depo[k] }; },
  set: async (k, v) => { depo[k] = v; return { key: k, value: v }; },
  delete: async (k) => { delete depo[k]; return { key: k, deleted: true }; },
  list: async (onek) => ({ keys: Object.keys(depo).filter((k) => k.startsWith(onek || "")) }),
};
global.window.confirm = (m) => { sorular.push(m); return onayCevabi; };
global.localStorage = global.window.localStorage;
global.document = { body: { appendChild() {}, removeChild() {} }, createElement: () => ({ click() { indirmeler.push(this.download); } }) };
global.URL.createObjectURL = () => "blob:x"; global.URL.revokeObjectURL = () => {};
const E = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const FIRMA = E.yerelSahipSimdiki(null, false).firma;
const DURUM = `kurtarmaKopyasi:durum@${FIRMA}`;
const KOPYA = "yedek:geri-yukleme-oncesi";
const kur = (durum) => {
  Object.keys(bellek).forEach((k) => delete bellek[k]); Object.keys(depo).forEach((k) => delete depo[k]);
  sorular.length = 0; indirmeler.length = 0; onayCevabi = true;
  depo[KOPYA] = '{"stok":[{"satisFiyati":111}]}';
  depo["siparis:data"] = "[]";
  depo["siparis:data@park:a#1"] = "[]";
  bellek["bekleyen:yazma"] = '{"siparis:data":{"ts":1}}';
  bellek["bekleyen:park@x/a#1"] = '{"bekleyen:yazma":"{}"}';
  bellek["bekleyen:sahip@x"] = '{"kullanici":"a"}';
  bellek["stk2:belirsiz"] = '[{"istek":"r1"}]';
  if (durum) bellek[DURUM] = JSON.stringify(durum);
};
const d = (kullanici, asama, indirildi = true) => ({ firma: FIRMA, kullanici, asama, indirildi, dosya: "atolye-kurtarma-x.json", ozet: "abc" });
const korunanlar = () => ({
  veri: "siparis:data" in depo, parkIcerik: "siparis:data@park:a#1" in depo,
  defter: bellek["bekleyen:yazma"], park: "bekleyen:park@x/a#1" in bellek, demetEtiketi: "bekleyen:sahip@x" in bellek, belirsiz: bellek["stk2:belirsiz"],
});
const KORUNAN = { veri: true, parkIcerik: true, defter: '{"siparis:data":{"ts":1}}', park: true, demetEtiketi: true, belirsiz: '[{"istek":"r1"}]' };
const sonuc = () => ({ kopya: KOPYA in depo, durum: DURUM in bellek });

(async () => {
  console.log("K — saf karar");
  bekle("kopya yok → yok", E.kurtarmaKarari(d("a", "sonuclandi"), false, { simdiki: "a", etkilesimli: true }), "yok");
  bekle("sonuclandi + indirildi → sil (kim olursa olsun)", E.kurtarmaKarari(d("a", "sonuclandi"), true, { simdiki: "b" }), "sil");
  bekle("sonuclandi ama indirilmedi → sahibine sor", E.kurtarmaKarari(d("a", "sonuclandi", false), true, { simdiki: "a", etkilesimli: true }), "sor");
  bekle("belirsiz, sahibi, etkileşimli → sor", E.kurtarmaKarari(d("a", "belirsiz"), true, { simdiki: "a", etkilesimli: true }), "sor");
  bekle("belirsiz, sahibi, otomatik → sakla", E.kurtarmaKarari(d("a", "belirsiz"), true, { simdiki: "a", etkilesimli: false }), "sakla");
  bekle("islemde, sahibi, etkileşimli → sor", E.kurtarmaKarari(d("a", "islemde"), true, { simdiki: "a", etkilesimli: true }), "sor");
  bekle("belirsiz, başka kullanıcı (Yönetici bile) → sakla", E.kurtarmaKarari(d("a", "belirsiz"), true, { simdiki: "b", yoneticiMi: true, etkilesimli: true }), "sakla");
  bekle("sahipsiz eski kopya, Yönetici → sor", E.kurtarmaKarari(null, true, { simdiki: "b", yoneticiMi: true, etkilesimli: true }), "sor");
  bekle("sahipsiz eski kopya, Yönetici değil → sakla", E.kurtarmaKarari(null, true, { simdiki: "b", yoneticiMi: false, etkilesimli: true }), "sakla");

  console.log("V — görünürlük");
  kur(d("a", "belirsiz"));
  bekle("sahibi görür", E.kurtarmaKopyasiGorunurMu("a", false), true);
  bekle("başka kullanıcı görmez", E.kurtarmaKopyasiGorunurMu("b", false), false);
  bekle("başka Yönetici de görmez", E.kurtarmaKopyasiGorunurMu("b", true), false);
  kur(null);
  bekle("sahipsiz, onarım denetimi yapılmadan: Yönetici de görmez", E.kurtarmaKopyasiGorunurMu("b", true), false);
  await E.kurtarmaDurumunuOnar();
  bekle("sahipsiz (ikinci kayıt da yok, denetlendi): Yönetici görür", E.kurtarmaKopyasiGorunurMu("b", true), true);
  bekle("sahipsiz: Yönetici olmayan görmez", E.kurtarmaKopyasiGorunurMu("b", false), false);

  console.log("A — açılış düzeltmesi");
  kur(d("a", "islemde"));
  E.kurtarmaAcilisDuzelt();
  bekle("islemde → belirsiz", JSON.parse(bellek[DURUM]).asama, "belirsiz");
  kur(d("a", "sonuclandi")); E.kurtarmaAcilisDuzelt();
  bekle("sonuclandi değişmez", JSON.parse(bellek[DURUM]).asama, "sonuclandi");

  console.log("C — kapat (çıkış / kullanıcı / firma)");
  kur(d("a", "sonuclandi"));
  bekle("sonuclandi+indirildi, otomatik: true döner", await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: false }), true);
  bekle("  kopya ve durum silindi, soru yok", { ...sonuc(), soru: sorular.length }, { kopya: false, durum: false, soru: 0 });
  bekle("  korunanlar yerinde", korunanlar(), KORUNAN);

  kur(d("a", "sonuclandi"));
  bekle("sonuclandi+indirildi, başka kullanıcının açılışı: silinir", await E.kurtarmaKopyasiniKapat({ simdiki: "b", etkilesimli: false }), true);
  bekle("  kopya silindi", sonuc(), { kopya: false, durum: false });

  kur(d("a", "belirsiz"));
  bekle("belirsiz, otomatik çıkış: true (akış sürer)", await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: false }), true);
  bekle("  kopya SİLİNMEDİ, durum duruyor, soru yok", { ...sonuc(), soru: sorular.length }, { kopya: true, durum: true, soru: 0 });

  kur(d("a", "belirsiz"));
  bekle("belirsiz, başka kullanıcı etkileşimli: true, saklanır", await E.kurtarmaKopyasiniKapat({ simdiki: "b", yoneticiMi: true, etkilesimli: true }), true);
  bekle("  kopya SİLİNMEDİ, soru yok", { ...sonuc(), soru: sorular.length }, { kopya: true, durum: true, soru: 0 });

  kur(d("a", "belirsiz")); onayCevabi = false;
  bekle("belirsiz (indirilmiş), sahibi, silme onayı İPTAL → false", await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: true }), false);
  bekle("  kopya ve durum yerinde, bir soru soruldu (BELİRSİZ yazıyor)", { ...sonuc(), soru: sorular.length, belirsizYazar: /BELİRSİZ/.test(sorular[0] || "") }, { kopya: true, durum: true, soru: 1, belirsizYazar: true });
  bekle("  korunanlar yerinde", korunanlar(), KORUNAN);

  kur(d("a", "belirsiz")); onayCevabi = true;
  bekle("belirsiz (indirilmiş), sahibi, silme onayı TAMAM → true", await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: true }), true);
  bekle("  kopya ve durum silindi, yeni indirme yok", { ...sonuc(), indirme: indirmeler.length }, { kopya: false, durum: false, indirme: 0 });
  bekle("  korunanlar yerinde", korunanlar(), KORUNAN);

  kur(null); onayCevabi = false;
  bekle("sahipsiz eski kopya, Yönetici, indirme doğrulaması İPTAL → false", await E.kurtarmaKopyasiniKapat({ simdiki: "y", yoneticiMi: true, etkilesimli: true }), false);
  bekle("  kopya yerinde, bir indirme denendi", { kopya: KOPYA in depo, indirme: indirmeler.length }, { kopya: true, indirme: 1 });

  kur(null); onayCevabi = true;
  bekle("sahipsiz eski kopya, Yönetici, indirme doğrulandı → true", await E.kurtarmaKopyasiniKapat({ simdiki: "y", yoneticiMi: true, etkilesimli: true }), true);
  bekle("  kopya silindi, dosya adı biçimi", { kopya: KOPYA in depo, ad: /^atolye-kurtarma-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/.test(indirmeler[0] || "") }, { kopya: false, ad: true });
  bekle("  korunanlar yerinde", korunanlar(), KORUNAN);

  kur(d("a", "islemde"));
  bekle("islemde, otomatik (firma değişimi): saklanır", await E.kurtarmaKopyasiniKapat({ etkilesimli: false }), true);
  bekle("  kopya yerinde", sonuc(), { kopya: true, durum: true });

  kur(null); delete depo[KOPYA]; bellek[DURUM] = JSON.stringify(d("a", "belirsiz"));
  bekle("kopya yok, artık durum etiketi → temizlenir", await E.kurtarmaKopyasiniKapat({ simdiki: "a" }), true);
  bekle("  durum silindi", DURUM in bellek, false);

  // DEPO OKUNAMIYOR (k6 5. koşu): get/list "kayıt yok" dışında bir hatayla düşerse kopya "yok" sayılmaz — etiket SİLİNMEZ (silinseydi
  // kopya sahipsiz kalır, her Yönetici'ye görünürdü).
  const asil = { get: window.storage.get, list: window.storage.list };
  const bozuk = () => { window.storage.get = async () => { throw new Error("AbortError: işlem iptal"); }; window.storage.list = async () => { throw new Error("AbortError: işlem iptal"); }; };
  const onar = () => { window.storage.get = asil.get; window.storage.list = asil.list; };
  for (const [ad, kimlik] of [["sahibi olmayan Yönetici, otomatik", { simdiki: "b", yoneticiMi: true }], ["sahibi, etkileşimli", { simdiki: "a", etkilesimli: true }]]) {
    kur(d("a", "belirsiz")); bozuk();
    const r = await E.kurtarmaKopyasiniKapat(kimlik); onar();
    bekle(`depo okunamıyor (${ad}) → true, kopya + durum etiketi yerinde, soru yok`, { r, ...sonuc(), soru: sorular.length }, { r: true, kopya: true, durum: true, soru: 0 });
    bekle("  kopya hâlâ yalnız sahibine görünür", [E.kurtarmaKopyasiGorunurMu("b", true), E.kurtarmaKopyasiGorunurMu("a", false)], [false, true]);
  }
  kur(d("a", "belirsiz")); window.storage.get = async () => { throw new Error("AbortError"); };
  bekle("yalnız get bozuk, list sağlam → kopya VAR bilinir (karar sakla), etiket yerinde", { r: await E.kurtarmaKopyasiniKapat({ simdiki: "b", yoneticiMi: true }), ...sonuc() }, { r: true, kopya: true, durum: true });
  onar();

  console.log("O — etiket kaybı: ikinci kayıttan onarım");
  kur(null); E.kurtarmaDurumYaz(d("a", "belirsiz")); await new Promise((r) => setTimeout(r, 0));
  bekle("durum yazımı ikinci kaydı da yazar (kopyanın deposunda)", JSON.parse(depo["kurtarmaKopyasi:durum"] || "{}").kullanici, "a");
  delete bellek[DURUM];   // localStorage etiketi kayboldu
  bekle("etiket kaybı, onarımdan önce: başka Yönetici görmez", E.kurtarmaKopyasiGorunurMu("b", true), false);
  bekle("çıkış (başka Yönetici, etkileşimli): onarır, saklar, soru yok", { r: await E.kurtarmaKopyasiniKapat({ simdiki: "b", yoneticiMi: true, etkilesimli: true }), ...sonuc(), soru: sorular.length }, { r: true, kopya: true, durum: true, soru: 0 });
  bekle("  etiket geri kondu: sahibi a, başka Yönetici görmez, sahibi görür", [JSON.parse(bellek[DURUM]).kullanici, E.kurtarmaKopyasiGorunurMu("b", true), E.kurtarmaKopyasiGorunurMu("a", false)], ["a", false, true]);
  kur(null); E.kurtarmaDurumYaz(d("a", "belirsiz")); await new Promise((r) => setTimeout(r, 0)); delete bellek[DURUM];
  { const l0 = window.storage.list; window.storage.list = async () => { throw new Error("AbortError"); };
    await E.kurtarmaDurumunuOnar(); window.storage.list = l0; }
  bekle("etiket kaybı + depo listelenemiyor: onarılamadı → sahipsiz sayılmaz, Yönetici görmez", E.kurtarmaKopyasiGorunurMu("b", true), false);
  kur(d("a", "sonuclandi")); E.kurtarmaDurumYaz(d("a", "sonuclandi")); await new Promise((r) => setTimeout(r, 0));
  await E.kurtarmaKopyasiniKapat({ simdiki: "b" }); await new Promise((r) => setTimeout(r, 0));
  bekle("sonuçlanmış + indirilmiş kopya silinince ikinci kayıt ve etiket de silinir", ["kurtarmaKopyasi:durum" in depo, KOPYA in depo, DURUM in bellek], [false, false, false]);

  console.log("D — indir ve doğrulat");
  kur(null); onayCevabi = false;
  bekle("iptal → null", await E.kurtarmaKopyasiniIndirVeDogrulat('{"a":1}', "neden"), null);
  onayCevabi = true; sorular.length = 0;
  const g = await E.kurtarmaKopyasiniIndirVeDogrulat('{"a":1}', "neden");
  bekle("onay → { dosya, ozet(12 hane) }", { dosya: /^atolye-kurtarma-.*\.json$/.test(g.dosya), ozet: /^[0-9a-f]{12}$/.test(g.ozet) }, { dosya: true, ozet: true });
  bekle("soru metninde sorumluluk ve iptal açıklaması", /sorumluluğunuzdadır/.test(sorular[0]) && /uygulama onu silemez/.test(sorular[0]) && /İPTAL/.test(sorular[0]), true);

  console.log("G — günlük yedek görünürlüğü (temizlik takılsa da)");
  kur(null);
  const s = (k) => ({ firma: FIRMA, kullanici: k, gor: "AS" });
  bekle("etiket yok (çıkışta kaldırıldı) → görünmez", E.gunlukYedekGorunurMu(s("b")), false);
  bellek[`gunlukYedek:sahip@${FIRMA}`] = JSON.stringify(s("a"));
  bekle("başka kullanıcının etiketi → görünmez", E.gunlukYedekGorunurMu(s("b")), false);
  bekle("kendi etiketi → görünür", E.gunlukYedekGorunurMu(s("a")), true);

  console.log(hata ? "BİRİM KURTARMA KOPYASI: HATA VAR" : "BİRİM KURTARMA KOPYASI: hepsi geçti");
  process.exit(hata);
})();
