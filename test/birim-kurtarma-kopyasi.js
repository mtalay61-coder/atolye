// BİRİM TESTİ — GERİ YÜKLEME ÖNCESİ KURTARMA KOPYASI (049, 1.744.928; sertleştirme 1.744.929; YALNIZ YEREL)
//
// Kullanıcı (16 Aralık): "`yedek:geri-yukleme-oncesi` düz metin hâlinde başka kullanıcıya bırakılmasın. … İşlem sürerken kopyayı koru;
// işlem sonuçlandıktan sonra çıkış/kullanıcı/firma değişiminde cihazdaki kopyayı temizle. Kurtarma kopyası güvenceye alınmadan veya geri
// yükleme sonucu belirsizken onu sessizce silme."
//   K — kurtarmaKarari: saf karar (yok / sil / sor / sakla).
//   S — kurtarmaSiniflandir (1.744.929): asıl kayıt (kopyayla aynı işlemde) + ayna → yok / sahipli / sahipsiz / celiski / bilinmiyor.
//   V — kurtarmaKopyasiGorunurMu: YALNIZ denetlenmiş, tutarlı kayıtlı sahibine; sahipsiz / çelişkili / denetlenmemiş → kimseye (Yönetici dahil).
//   T — tek işlem: kopya + asıl kayıt birlikte yazılır / silinir (köprü topluYaz); ikisinden biri düşerse hiçbiri değişmez.
//   Ç — çelişki: gösterme, gönderme (geri yükleme yok), silme.
//   H — sahipsizKurtarmaDogrula: açık kurtarma işlemi (Yönetici + sahipsiz + kaynak + firma yazımı + gerekçe).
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
let topluDusur = false; let okumaDusur = false; let topluCagri = 0;
global.window = global.window || {};
global.window.localStorage = {
  getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; },
  key: (i) => Object.keys(bellek)[i], get length() { return Object.keys(bellek).length; },
};
// Sahte köprü: topluYaz BÖLÜNMEZ (önce hepsini doğrular, sonra uygular; `topluDusur` → hiçbiri uygulanmaz) — gerçek IndexedDB işlemi gibi.
global.window.storage = {
  get: async (k) => { if (okumaDusur) throw new Error("AbortError"); if (!(k in depo)) throw new Error("yok"); return { key: k, value: depo[k] }; },
  set: async (k, v) => { depo[k] = v; return { key: k, value: v }; },
  delete: async (k) => { delete depo[k]; return { key: k, deleted: true }; },
  list: async (onek) => { if (okumaDusur) throw new Error("AbortError"); return { keys: Object.keys(depo).filter((k) => k.startsWith(onek || "")) }; },
  topluYaz: async (yaz, sil = []) => { topluCagri++; if (topluDusur) throw new Error("QuotaExceeded / işlem iptal"); Object.assign(depo, yaz); sil.forEach((k) => delete depo[k]); return { ok: true }; },
  topluOku: async ({ deger = [], varlik = [] }) => {
    if (okumaDusur) throw new Error("AbortError");
    return { deger: Object.fromEntries(deger.map((k) => [k, k in depo ? depo[k] : null])), varlik: Object.fromEntries(varlik.map((k) => [k, k in depo])) };
  },
};
global.window.confirm = (m) => { sorular.push(m); return onayCevabi; };
global.localStorage = global.window.localStorage;
global.document = { body: { appendChild() {}, removeChild() {} }, createElement: () => ({ click() { indirmeler.push(this.download); } }) };
global.URL.createObjectURL = () => "blob:x"; global.URL.revokeObjectURL = () => {};
const E = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const FIRMA = E.yerelSahipSimdiki(null, false).firma;
const DURUM = `kurtarmaKopyasi:durum@${FIRMA}`;   // ayna (localStorage)
const ASIL = "kurtarmaKopyasi:durum";               // asıl kayıt (kopyanın deposu)
const KOPYA = "yedek:geri-yukleme-oncesi";
// kur(durum, { ayna, asil }): kopya + (varsayılan) iki kayıt da aynı durum. ayna/asil: false → yok, nesne → o değer.
const kur = (durum, { ayna, asil, kopya = true } = {}) => {
  Object.keys(bellek).forEach((k) => delete bellek[k]); Object.keys(depo).forEach((k) => delete depo[k]);
  sorular.length = 0; indirmeler.length = 0; onayCevabi = true; topluDusur = false; okumaDusur = false;
  if (kopya) depo[KOPYA] = '{"stok":[{"satisFiyati":111}]}';
  depo["siparis:data"] = "[]";
  depo["siparis:data@park:a#1"] = "[]";
  bellek["bekleyen:yazma"] = '{"siparis:data":{"ts":1}}';
  bellek["bekleyen:park@x/a#1"] = '{"bekleyen:yazma":"{}"}';
  bellek["bekleyen:sahip@x"] = '{"kullanici":"a"}';
  bellek["stk2:belirsiz"] = '[{"istek":"r1"}]';
  const a = ayna === undefined ? durum : ayna; const s = asil === undefined ? durum : asil;
  if (a) bellek[DURUM] = JSON.stringify(a);
  if (s) depo[ASIL] = JSON.stringify(s);
};
const d = (kullanici, asama, indirildi = true) => ({ firma: FIRMA, kullanici, asama, indirildi, dosya: "atolye-kurtarma-x.json", ozet: "abc" });
const korunanlar = () => ({
  veri: "siparis:data" in depo, parkIcerik: "siparis:data@park:a#1" in depo,
  defter: bellek["bekleyen:yazma"], park: "bekleyen:park@x/a#1" in bellek, demetEtiketi: "bekleyen:sahip@x" in bellek, belirsiz: bellek["stk2:belirsiz"],
});
const KORUNAN = { veri: true, parkIcerik: true, defter: '{"siparis:data":{"ts":1}}', park: true, demetEtiketi: true, belirsiz: '[{"istek":"r1"}]' };
const sonuc = () => ({ kopya: KOPYA in depo, asil: ASIL in depo, ayna: DURUM in bellek });
const HEPSI = { kopya: true, asil: true, ayna: true };
const HICBIRI = { kopya: false, asil: false, ayna: false };

(async () => {
  console.log("K — saf karar (yalnız sahipli kopya için)");
  bekle("kopya yok → yok", E.kurtarmaKarari(d("a", "sonuclandi"), false, { simdiki: "a", etkilesimli: true }), "yok");
  bekle("sonuclandi + indirildi → sil (kim olursa olsun)", E.kurtarmaKarari(d("a", "sonuclandi"), true, { simdiki: "b" }), "sil");
  bekle("sonuclandi ama indirilmedi → sahibine sor", E.kurtarmaKarari(d("a", "sonuclandi", false), true, { simdiki: "a", etkilesimli: true }), "sor");
  bekle("belirsiz, sahibi, etkileşimli → sor", E.kurtarmaKarari(d("a", "belirsiz"), true, { simdiki: "a", etkilesimli: true }), "sor");
  bekle("belirsiz, sahibi, otomatik → sakla", E.kurtarmaKarari(d("a", "belirsiz"), true, { simdiki: "a", etkilesimli: false }), "sakla");
  bekle("belirsiz, başka kullanıcı → sakla", E.kurtarmaKarari(d("a", "belirsiz"), true, { simdiki: "b", etkilesimli: true }), "sakla");
  bekle("sahipsiz eski kopya, Yönetici bile → sakla (sorulmaz, açılmaz)", E.kurtarmaKarari(null, true, { simdiki: "b", yoneticiMi: true, etkilesimli: true }), "sakla");

  console.log("S — sınıflama");
  const sn = (x) => E.kurtarmaSiniflandir({ firma: FIRMA, ...x }).sinif;
  bekle("depo okunamadı → bilinmiyor", sn({ okunamadi: true, kopyaVar: true }), "bilinmiyor");
  bekle("kopya yok → yok (kayıtlar olsa da)", sn({ kopyaVar: false, depoMetni: JSON.stringify(d("a", "belirsiz")), ayna: d("a", "belirsiz") }), "yok");
  bekle("iki kayıt da yok → sahipsiz", sn({ kopyaVar: true }), "sahipsiz");
  bekle("ikisi aynı → sahipli", sn({ kopyaVar: true, depoMetni: JSON.stringify(d("a", "belirsiz")), ayna: d("a", "belirsiz") }), "sahipli");
  bekle("asıl var, ayna yok → sahipli (ayna yeniden yazılır — seçim)", sn({ kopyaVar: true, depoMetni: JSON.stringify(d("a", "belirsiz")) }), "sahipli");
  bekle("ayna var, asıl yok → çelişki", sn({ kopyaVar: true, ayna: d("a", "belirsiz") }), "celiski");
  bekle("sahipler farklı → çelişki", sn({ kopyaVar: true, depoMetni: JSON.stringify(d("a", "belirsiz")), ayna: d("b", "belirsiz") }), "celiski");
  bekle("aşamalar farklı → çelişki", sn({ kopyaVar: true, depoMetni: JSON.stringify(d("a", "sonuclandi")), ayna: d("a", "belirsiz") }), "celiski");
  bekle("asıl kayıt bozuk → çelişki", sn({ kopyaVar: true, depoMetni: "{bozuk" }), "celiski");
  bekle("asıl kayıt başka firmanın → çelişki", sn({ kopyaVar: true, depoMetni: JSON.stringify({ ...d("a", "belirsiz"), firma: "baska" }) }), "celiski");

  console.log("V — görünürlük (denetimden sonra; Yönetici olmak açmaz)");
  kur(d("a", "belirsiz"));
  bekle("denetlenmeden: sahibi de görmez", E.kurtarmaKopyasiGorunurMu("a"), false);
  await E.kurtarmaDurumunuDenetle();
  bekle("sahibi görür / başkası görmez", [E.kurtarmaKopyasiGorunurMu("a"), E.kurtarmaKopyasiGorunurMu("b")], [true, false]);
  kur(null); await E.kurtarmaDurumunuDenetle();
  bekle("sahipsiz: kimse görmez (Yönetici dahil — yoneticiMi parametresi yok)", [E.kurtarmaKopyasiGorunurMu("b"), E.kurtarmaKopyasiGorunurMu("oturumsuz")], [false, false]);
  kur(d("a", "belirsiz"), { ayna: d("b", "belirsiz") }); await E.kurtarmaDurumunuDenetle();
  bekle("çelişki: iki tarafın sahibi de görmez", [E.kurtarmaKopyasiGorunurMu("a"), E.kurtarmaKopyasiGorunurMu("b")], [false, false]);
  kur(d("a", "belirsiz")); okumaDusur = true; await E.kurtarmaDurumunuDenetle(); okumaDusur = false;
  bekle("depo okunamadı: sahibi de görmez", E.kurtarmaKopyasiGorunurMu("a"), false);
  kur(d("a", "belirsiz"), { ayna: false }); await E.kurtarmaDurumunuDenetle();
  bekle("ayna kaybı: asıl kayıttan ayna geri yazıldı, yalnız sahibi görür", [JSON.parse(bellek[DURUM] || "{}").kullanici, E.kurtarmaKopyasiGorunurMu("a"), E.kurtarmaKopyasiGorunurMu("b")], ["a", true, false]);

  console.log("T — tek işlem: yazma / güncelleme / silme");
  kur(null, { kopya: false }); topluCagri = 0;
  await E.kurtarmaKopyasiniYaz('{"stok":[]}', d("a", "islemde"));
  bekle("kopya + asıl kayıt TEK çağrıda yazıldı, ayna sonra", { ...sonuc(), cagri: topluCagri, sahip: JSON.parse(depo[ASIL]).kullanici }, { ...HEPSI, cagri: 1, sahip: "a" });
  kur(null, { kopya: false }); topluDusur = true;
  let hataGeldi = false; try { await E.kurtarmaKopyasiniYaz('{"stok":[]}', d("a", "islemde")); } catch (e) { hataGeldi = true; }
  bekle("tek işlem düşerse: hata yukarı çıkar, HİÇBİRİ yazılmadı (sahipsiz kopya kalmaz)", { hataGeldi, ...sonuc() }, { hataGeldi: true, ...HICBIRI });
  kur(d("a", "islemde")); topluDusur = true;
  bekle("aşama güncellemesi düşerse: false, iki kayıt da eski hâlde (tutarlı)", [await E.kurtarmaDurumGuncelle(d("a", "sonuclandi")), JSON.parse(depo[ASIL]).asama, JSON.parse(bellek[DURUM]).asama], [false, "islemde", "islemde"]);
  topluDusur = false;
  bekle("aşama güncellemesi: önce asıl kayıt, sonra ayna", [await E.kurtarmaDurumGuncelle(d("a", "sonuclandi")), JSON.parse(depo[ASIL]).asama, JSON.parse(bellek[DURUM]).asama], [true, "sonuclandi", "sonuclandi"]);
  kur(d("a", "sonuclandi")); topluDusur = true;
  bekle("silme tek işlemi düşerse (sessiz yol): akış sürer, kopya + iki kayıt YERİNDE", { r: await E.kurtarmaKopyasiniKapat({ simdiki: "b" }), ...sonuc() }, { r: true, ...HEPSI });
  kur(d("a", "belirsiz")); topluDusur = true;
  bekle("silme düşerse (etkileşimli, sahibi onayladı): false, hepsi yerinde", { r: await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: true }), ...sonuc() }, { r: false, ...HEPSI });

  console.log("A — açılış düzeltmesi");
  kur(d("a", "islemde")); await E.kurtarmaAcilisDuzelt();
  bekle("islemde → belirsiz (iki kayıtta)", [JSON.parse(bellek[DURUM]).asama, JSON.parse(depo[ASIL]).asama], ["belirsiz", "belirsiz"]);
  kur(d("a", "sonuclandi")); await E.kurtarmaAcilisDuzelt();
  bekle("sonuclandi değişmez", JSON.parse(bellek[DURUM]).asama, "sonuclandi");
  kur(d("a", "islemde"), { ayna: d("a", "sonuclandi") }); await E.kurtarmaAcilisDuzelt();
  bekle("çelişkide düzeltme YAPILMAZ (iki kayıt olduğu gibi)", [JSON.parse(bellek[DURUM]).asama, JSON.parse(depo[ASIL]).asama], ["sonuclandi", "islemde"]);

  console.log("C — kapat (çıkış / kullanıcı / firma)");
  kur(d("a", "sonuclandi"));
  bekle("sonuclandi+indirildi, otomatik: true", await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: false }), true);
  bekle("  kopya + iki kayıt silindi, soru yok", { ...sonuc(), soru: sorular.length }, { ...HICBIRI, soru: 0 });
  bekle("  korunanlar yerinde", korunanlar(), KORUNAN);
  kur(d("a", "sonuclandi"));
  bekle("sonuclandi+indirildi, başka kullanıcının açılışı: silinir", [await E.kurtarmaKopyasiniKapat({ simdiki: "b", etkilesimli: false }), sonuc()], [true, HICBIRI]);
  kur(d("a", "belirsiz"));
  bekle("belirsiz, otomatik: saklanır, soru yok", [await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: false }), sonuc(), sorular.length], [true, HEPSI, 0]);
  kur(d("a", "belirsiz"));
  bekle("belirsiz, başka kullanıcı etkileşimli: saklanır, soru yok", [await E.kurtarmaKopyasiniKapat({ simdiki: "b", etkilesimli: true }), sonuc(), sorular.length], [true, HEPSI, 0]);
  kur(d("a", "belirsiz")); onayCevabi = false;
  bekle("belirsiz, sahibi, silme onayı İPTAL → false; hepsi yerinde; soru BELİRSİZ diyor", [await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: true }), sonuc(), /BELİRSİZ/.test(sorular[0] || "")], [false, HEPSI, true]);
  bekle("  korunanlar yerinde", korunanlar(), KORUNAN);
  kur(d("a", "belirsiz")); onayCevabi = true;
  bekle("belirsiz, sahibi, onay TAMAM → true; silindi; yeni indirme yok", [await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: true }), sonuc(), indirmeler.length], [true, HICBIRI, 0]);
  bekle("  korunanlar yerinde", korunanlar(), KORUNAN);
  kur(d("a", "belirsiz", false)); onayCevabi = false;
  bekle("indirilmemiş, sahibi: indirme denendi, doğrulama İPTAL → false, hepsi yerinde", [await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: true }), indirmeler.length, sonuc()], [false, 1, HEPSI]);
  kur(d("a", "islemde"));
  bekle("islemde, firma değişimi (kimliksiz, otomatik): saklanır", [await E.kurtarmaKopyasiniKapat({ etkilesimli: false }), sonuc()], [true, HEPSI]);
  kur(d("a", "belirsiz"), { kopya: false });
  bekle("kopya yok, kalan kayıtlar → temizlenir", [await E.kurtarmaKopyasiniKapat({ simdiki: "a" }), sonuc()], [true, HICBIRI]);

  console.log("C2 — sahipsiz kopya: çıkışta / geçişte AÇILMAZ, sorulmaz, silinmez");
  for (const [ad, kimlik] of [["Yönetici, etkileşimli çıkış", { simdiki: "y", yoneticiMi: true, etkilesimli: true }], ["Yönetici, otomatik", { simdiki: "y", yoneticiMi: true }], ["kullanıcı, etkileşimli", { simdiki: "k", etkilesimli: true }]]) {
    kur(null);
    bekle(`${ad}: true, kopya yerinde, soru/indirme yok`, [await E.kurtarmaKopyasiniKapat(kimlik), KOPYA in depo, sorular.length, indirmeler.length], [true, true, 0, 0]);
  }

  console.log("Ç — çelişki: gösterme, gönderme, silme");
  for (const [ad, sec] of [["sahipler farklı", { ayna: d("b", "sonuclandi") }], ["aşamalar farklı (asıl sonuclandi, ayna belirsiz)", { ayna: d("a", "belirsiz") }], ["ayna var asıl yok", { asil: false }], ["asıl bozuk", { asil: null }]]) {
    kur(d("a", "sonuclandi"), sec); if (sec.asil === null) depo[ASIL] = "{bozuk";
    const once = JSON.stringify([bellek[DURUM], depo[ASIL], depo[KOPYA]]);
    const r = await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: true });
    bekle(`${ad}: true, HİÇBİR şey silinmedi/değişmedi, soru yok, kimse görmez`, [r, JSON.stringify([bellek[DURUM], depo[ASIL], depo[KOPYA]]) === once, sorular.length, E.kurtarmaKopyasiGorunurMu("a"), E.kurtarmaKopyasiGorunurMu("b")], [true, true, 0, false, false]);
  }
  kur(d("a", "belirsiz")); okumaDusur = true;
  bekle("depo okunamıyor: true, hepsi yerinde, soru yok", [await E.kurtarmaKopyasiniKapat({ simdiki: "a", etkilesimli: true }), sonuc(), sorular.length], [true, HEPSI, 0]);
  okumaDusur = false;

  console.log("F — toplu okuma/yazma olmayan köprü (ardışık geri düşüş)");
  { const ty = window.storage.topluYaz, to = window.storage.topluOku; delete window.storage.topluYaz; delete window.storage.topluOku;
    kur(d("a", "sonuclandi")); await E.kurtarmaDurumunuDenetle();
    bekle("list + get ile sınıflanır: sahipli, sahibi görür", [E.kurtarmaDenetimSonucu().sinif, E.kurtarmaKopyasiGorunurMu("a")], ["sahipli", true]);
    bekle("silme ardışık: hepsi silindi", [await E.kurtarmaKopyasiniKapat({ simdiki: "b" }), sonuc()], [true, HICBIRI]);
    kur(null); okumaDusur = true; await E.kurtarmaDurumunuDenetle(); okumaDusur = false;
    bekle("list düşerse: bilinmiyor", E.kurtarmaDenetimSonucu().sinif, "bilinmiyor");
    window.storage.topluYaz = ty; window.storage.topluOku = to; }

  console.log("H — sahipsiz kopya: açık kurtarma işleminin doğrulaması");
  const H = (x) => E.sahipsizKurtarmaDogrula({ denetim: { sinif: "sahipsiz" }, yoneticiMi: true, kopyaMetni: '{"stok":[]}', firma: FIRMA, yazilanFirma: FIRMA, gerekce: "Sunucudaki hatalı toplu düzeltmeyi geri almak", ...x });
  bekle("hepsi tamam → ok", H({}).ok, true);
  bekle("Yönetici değil → ret", H({ yoneticiMi: false }).ok, false);
  bekle("çelişkili kopya → ret (açık işlemle de açılmaz)", H({ denetim: { sinif: "celiski", neden: "x" } }).ok, false);
  bekle("sahipli kopya → ret (bu yol yalnız sahipsiz için)", H({ denetim: { sinif: "sahipli" } }).ok, false);
  bekle("depo okunamadı → ret", H({ denetim: { sinif: "bilinmiyor" } }).ok, false);
  bekle("firma yanlış yazıldı → ret", H({ yazilanFirma: "baska" }).ok, false);
  bekle("kopya başka firmanın (firma alanı) → ret", H({ kopyaMetni: '{"stok":[],"firma":"baska"}' }).ok, false);
  bekle("kopya bozuk / yedek değil → ret", [H({ kopyaMetni: "{x" }).ok, H({ kopyaMetni: '{"a":1}' }).ok], [false, false]);
  bekle("gerekçe kısa → ret", H({ gerekce: "kısa" }).ok, false);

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
