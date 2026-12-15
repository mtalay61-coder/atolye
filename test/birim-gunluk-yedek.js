// BİRİM TESTİ — GÜNLÜK CİHAZ YEDEĞİNİN SAHİBİ (049, 1.744.927; YALNIZ YEREL)
//
// Kullanıcı (16 Aralık): "Günlük otomatik cihaz yedeğini kalıcı arşiv değil, yeniden üretilebilir yerel kopya say. Kullanıcı/firma
// değişiminde, çıkışta veya mali görme yetkisi daraldığında eski günlük yedekleri temizle … Bekleyen yazmalar ve sonucu belirsiz işlemler
// temizliğe dahil olmasın … Eski `yedek:<gün>` kayıtları da kapsansın; yalnız bugünün kaydı temizlenmesin."
//   G — gunlukYedekKarari: saf karar (tut / temizle).
//   H — gunlukYedekSahibiHesapla: jeton yoksa uygulama kullanıcısı kimliği.
//   T — gunlukYedekSahipligiUygula / gunlukYedekleriCikistaTemizle, sahte pencere: yalnız `yedek:YYYY-AA-GG` silinir; bekleyen demeti,
//       park içerikleri, belirsiz işlem defteri, geri yükleme öncesi kopyası ve veri anahtarları dokunulmaz; liste alınamazsa hata yukarı
//       çıkar ve etiket YAZILMAZ.
const bellek = {};
const depo = {};
let listeBozuk = false;
global.window = global.window || {};
global.window.localStorage = {
  getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; },
  key: (i) => Object.keys(bellek)[i], get length() { return Object.keys(bellek).length; },
};
global.window.storage = {
  get: async (k) => (k in depo ? { key: k, value: depo[k] } : null), set: async (k, v) => { depo[k] = v; return { key: k, value: v }; },
  delete: async (k) => { delete depo[k]; return { key: k, deleted: true }; },
  list: async (onek) => { if (listeBozuk) throw new Error("liste alınamadı"); return { keys: Object.keys(depo).filter((k) => k.startsWith(onek || "")) }; },
};
global.localStorage = global.window.localStorage;
const E = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const FIRMA = E.yerelSahipSimdiki(null, false).firma;
const ETIKET = `gunlukYedek:sahip@${FIRMA}`;
const kur = () => {
  Object.keys(bellek).forEach((k) => delete bellek[k]); Object.keys(depo).forEach((k) => delete depo[k]);
  depo["yedek:2026-12-14"] = '{"stok":[{"satisFiyati":111}]}';
  depo["yedek:2026-12-15"] = '{"stok":[{"satisFiyati":111}]}';
  depo["yedek:2026-12-16"] = '{"stok":[{"satisFiyati":111}]}';
  depo["yedek:geri-yukleme-oncesi"] = '{"stok":[]}';
  depo["siparis:data"] = "[]";
  depo["siparis:data@park:a#1"] = "[]";
  bellek["bekleyen:yazma"] = '{"siparis:data":{"ts":1}}';
  bellek["bekleyen:park@x/a#1"] = '{"bekleyen:yazma":"{}"}';
  bellek["bekleyen:sahip@x"] = '{"kullanici":"a"}';
  bellek["stk2:belirsiz"] = '[{"istek":"r1"}]';
};
const s = (kullanici, gor = "AS", firma = FIRMA) => ({ firma, kullanici, gor });
const korunanlar = () => ({
  geriYuklemeOncesi: "yedek:geri-yukleme-oncesi" in depo, veri: "siparis:data" in depo, parkIcerik: "siparis:data@park:a#1" in depo,
  defter: bellek["bekleyen:yazma"], park: "bekleyen:park@x/a#1" in bellek, demetEtiketi: "bekleyen:sahip@x" in bellek, belirsiz: bellek["stk2:belirsiz"],
});
const KORUNAN = { geriYuklemeOncesi: true, veri: true, parkIcerik: true, defter: '{"siparis:data":{"ts":1}}', park: true, demetEtiketi: true, belirsiz: '[{"istek":"r1"}]' };
const gunlukler = () => Object.keys(depo).filter((k) => /^yedek:\d{4}-\d{2}-\d{2}$/.test(k)).sort();

(async () => {
  console.log("G — saf karar");
  bekle("etiket yok (eski sürüm yedekleri) → temizle", E.gunlukYedekKarari(null, s("a")), "temizle");
  bekle("aynı kullanıcı, aynı görme → tut", E.gunlukYedekKarari(s("a"), s("a")), "tut");
  bekle("başka kullanıcı → temizle", E.gunlukYedekKarari(s("a"), s("b")), "temizle");
  bekle("başka firma → temizle", E.gunlukYedekKarari(s("a", "AS", "f1"), s("a", "AS", "f2")), "temizle");
  bekle("görme daraldı AS → A → temizle", E.gunlukYedekKarari(s("a", "AS"), s("a", "A")), "temizle");
  bekle("görme daraldı A → '' → temizle", E.gunlukYedekKarari(s("a", "A"), s("a", "")), "temizle");
  bekle("görme bilinmiyor '?' → temizle", E.gunlukYedekKarari(s("a", "AS"), s("a", "?")), "temizle");
  bekle("görme genişledi '' → AS → tut", E.gunlukYedekKarari(s("a", ""), s("a", "AS")), "tut");

  console.log("H — sahip hesabı");
  const h = E.gunlukYedekSahibiHesapla(null, "k-7");
  bekle("jeton yok + uygulama kullanıcısı → uygulama:<kimlik>", h.kullanici, "uygulama:k-7");
  bekle("jeton yok + giriş ekranı (null) → oturumsuz", E.gunlukYedekSahibiHesapla(null, null).kullanici, "oturumsuz");

  console.log("T — uygulama (sahte pencere)");
  kur();
  let r = await E.gunlukYedekSahipligiUygula(s("a"));
  bekle("T1 etiketsiz cihaz → temizle, ESKİ GÜNLER DAHİL 3 yedek silindi", [r.karar, r.silinen.sort()], ["temizle", ["yedek:2026-12-14", "yedek:2026-12-15", "yedek:2026-12-16"]]);
  bekle("T1 bekleyen / park / belirsiz / geri yükleme öncesi / veri korundu", korunanlar(), KORUNAN);
  bekle("T1 etiket yazıldı", JSON.parse(bellek[ETIKET]), s("a"));
  depo["yedek:2026-12-16"] = "{}";
  r = await E.gunlukYedekSahipligiUygula(s("a"));
  bekle("T2 aynı sahip → tut, yedek yerinde", [r.karar, gunlukler()], ["tut", ["yedek:2026-12-16"]]);
  kur(); bellek[ETIKET] = JSON.stringify(s("a"));
  r = await E.gunlukYedekSahipligiUygula(s("b", ""));
  bekle("T3 Yönetici → yetkisiz kullanıcı: hepsi silindi, korunanlar yerinde", [r.karar, gunlukler(), korunanlar()], ["temizle", [], KORUNAN]);
  kur(); bellek[ETIKET] = JSON.stringify(s("a", "AS"));
  r = await E.gunlukYedekSahipligiUygula(s("a", "A"));
  bekle("T4 aynı kullanıcıda görme daraldı → hepsi silindi", [r.karar, gunlukler()], ["temizle", []]);
  kur(); bellek[ETIKET] = JSON.stringify(s("a"));
  const c = await E.gunlukYedekleriCikistaTemizle();
  bekle("T5 çıkış: hepsi silindi, etiket kaldırıldı, korunanlar yerinde", [c.length, gunlukler(), ETIKET in bellek, korunanlar()], [3, [], false, KORUNAN]);
  kur(); bellek[ETIKET] = JSON.stringify(s("a")); listeBozuk = true;
  let atti = false; try { await E.gunlukYedekSahipligiUygula(s("b")); } catch (e) { atti = true; }
  bekle("T6 liste alınamadı → hata yukarı çıkar, etiket ESKİ kaldı (yedek alınmaz)", [atti, JSON.parse(bellek[ETIKET]).kullanici], [true, "a"]);
  const c2 = await E.gunlukYedekleriCikistaTemizle();
  bekle("T7 çıkışta liste alınamadı → null döner, etiket yine kaldırılır (sonraki açılış temizler)", [c2, ETIKET in bellek], [null, false]);
  listeBozuk = false;

  console.log(hata ? "BİRİM GÜNLÜK YEDEK: HATA" : "BİRİM GÜNLÜK YEDEK: tümü geçti");
  process.exit(hata);
})();
