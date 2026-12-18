// BİRİM TESTİ — BEKLEYEN YAZMA SAHİPLİĞİ (049, 1.744.926; YALNIZ YEREL)
//
// Kullanıcı (16 Aralık): "Bekleyen yazma sahipliği: Başkasının mali olmayan yazması da yeni oturumla otomatik gönderilmesin. Sahibine bağlı
// korunsun; sahibi geri geldiğinde kendi güncel yetkisiyle uzlaştırılsın. Sahipsiz eski kayıtlar otomatik sahiplenilmesin."
//   K — bekleyenSahiplikKarari: saf karar tablosu (park / geri koy / onay / etiket), her satır ayrı.
//   D — bekleyenDemetDoluAnahtarlar / bekleyenDemetIcerikAnahtarlari: hangi defter "dolu", hangi içerik anahtarı demete ait.
//   M — yerelUrunMaskele / yerelCopMaskele: sunucu maskesiyle aynı kural (çöpte ürün kopyası `veri` altında).
//   U — bekleyenSahiplikUygula, sahte pencere (localStorage + window.storage):
//       U1 başkasının MALİ OLMAYAN (sipariş) demeti → sahibi adına KOPYA park, canlı defter boş, içerik kopyası parkta, etiket yeni kullanıcı;
//       U2 sahibi geri gelir → kendi parkı geri konur (defter + içerik), park temizlenir — gönderim sahibinin oturumuyla (yetkisiyle) olur;
//       U3 etiketsiz (sahipsiz) dolu demet → "sahipsiz" adına park; ne o kullanıcıya ne başkasına geri konur (otomatik sahiplenme YOK);
//       U9 giriş yolu (sayfa yenilemeden): demet değiştiyse onay yok, kapı yenilemeye dek kapalı;
//       U4 oturumsuz açılış + başkasının demeti → BEKLET: park yok, onay yok (gönderim kapalı), etiket korunur;
//       U5 etiket "oturumsuz" + dolu demet → gerçek kullanıcı SAHİPLENİR (seçim — 049 açıklaması);
//       U6 başka firmanın etiketi → sahipsiz sayılır;
//       U7 demo firma → hiçbir şey taşınmaz;
//       U8 bildirim yalnız sayı taşır, içerik / sahip adı taşımaz.
const bellek = {};
const depo = {};
global.window = global.window || {};
global.window.localStorage = {
  getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; },
  key: (i) => Object.keys(bellek)[i], get length() { return Object.keys(bellek).length; },
};
// Object.keys(window.localStorage) 049'da anahtar listesi için kullanılıyor: vekil (Proxy) ile bellek anahtarlarını göster.
global.window.localStorage = new Proxy(global.window.localStorage, { ownKeys: () => Object.keys(bellek),
  getOwnPropertyDescriptor: (t, k) => (k in bellek ? { enumerable: true, configurable: true, value: bellek[k] } : Object.getOwnPropertyDescriptor(t, k)) });
global.window.storage = {
  get: async (k) => (k in depo ? { key: k, value: depo[k] } : null), set: async (k, v) => { depo[k] = v; return { key: k, value: v }; },
  delete: async (k) => { delete depo[k]; return { key: k, deleted: true }; },
};
global.localStorage = global.window.localStorage;
const E = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const temizle = () => { Object.keys(bellek).forEach((k) => delete bellek[k]); Object.keys(depo).forEach((k) => delete depo[k]); };
const FIRMA = E.yerelSahipSimdiki(null, false).firma;
const etiketYaz = (kullanici, firma = FIRMA) => { bellek[`bekleyen:sahip@${FIRMA}`] = JSON.stringify({ firma, kullanici, zaman: "t" }); };
const parklar = () => Object.keys(bellek).filter((k) => k.startsWith("bekleyen:park@")).map((k) => k.replace(/#\d+$/, "#<damga>"));
const parkIcerikleri = () => Object.keys(depo).filter((k) => k.includes("@park:")).map((k) => k.replace(/#\d+$/, "#<damga>"));
const SIPARIS = JSON.stringify([{ id: "s1", musteri: "Müşteri A", not: "A'nın gönderilmemiş siparişi" }]);
const siparisDemeti = () => { bellek["bekleyen:yazma"] = JSON.stringify({ "siparis:data": { ts: 1 } }); depo["siparis:data"] = SIPARIS; };

(async () => {
  console.log("K — saf karar tablosu");
  const s = (kullanici, firma = "f") => ({ firma, kullanici });
  bekle("canlı boş → park yok, kendi parkı geri konabilir, onay", E.bekleyenSahiplikKarari(s("a"), s("b"), false), { park: null, geriKoy: true, onay: true, etiket: "b" });
  bekle("canlı boş + oturumsuz → park yok, onay (oturumsuz adına park hiç oluşmaz: etiketi oturumsuz olan dolu demet sahiplenilir)", E.bekleyenSahiplikKarari(null, s("oturumsuz"), false), { park: null, geriKoy: true, onay: true, etiket: "oturumsuz" });
  bekle("canlı dolu + etiket yok → sahipsiz park", E.bekleyenSahiplikKarari(null, s("b"), true), { park: "sahipsiz", geriKoy: true, onay: true, etiket: "b" });
  bekle("canlı dolu + başka firma etiketi → sahipsiz park", E.bekleyenSahiplikKarari(s("a", "g"), s("b"), true), { park: "sahipsiz", geriKoy: true, onay: true, etiket: "b" });
  bekle("canlı dolu + etiket aynı kullanıcı → park yok, onay", E.bekleyenSahiplikKarari(s("a"), s("a"), true), { park: null, geriKoy: false, onay: true, etiket: "a" });
  bekle("canlı dolu + oturumsuz açılış, etiket a → BEKLET (onay yok, etiket a)", E.bekleyenSahiplikKarari(s("a"), s("oturumsuz"), true), { park: null, geriKoy: false, onay: false, etiket: "a" });
  bekle("canlı dolu + etiket oturumsuz → gerçek kullanıcı sahiplenir (seçim)", E.bekleyenSahiplikKarari(s("oturumsuz"), s("b"), true), { park: null, geriKoy: false, onay: true, etiket: "b" });
  bekle("canlı dolu + etiket başka gerçek kullanıcı → o kullanıcı adına park", E.bekleyenSahiplikKarari(s("a"), s("b"), true), { park: "a", geriKoy: true, onay: true, etiket: "b" });
  bekle("sahipsiz kullanıcı adına hiçbir zaman geri koyma yok", E.bekleyenSahiplikKarari(null, s("sahipsiz"), false).geriKoy, false);

  console.log("D — demet ayrıştırma");
  bekle("boş değerler dolu sayılmaz", E.bekleyenDemetDoluAnahtarlar({ "bekleyen:yazma": "{}", "bekleyen:kayitlar": '{"urunler":[]}', "bekleyen:inceleme": "null", "fis:dogrulanacak": "[]" }), []);
  bekle("dolu defterler", E.bekleyenDemetDoluAnahtarlar({ "bekleyen:yazma": '{"siparis:data":{"ts":1}}', "bekleyen:kayitlar": '{"cariler":[{"id":"c1"}]}', "fis:dogrulanacak": "bozuk{" }),
    ["bekleyen:yazma", "bekleyen:kayitlar", "fis:dogrulanacak"]);
  bekle("içerik anahtarları: yazma anahtarı + kayıt/inceleme/uçuşta tablo eşlemesi + tanım tabanı",
    E.bekleyenDemetIcerikAnahtarlari({ "bekleyen:yazma": '{"siparis:data":{"ts":1}}', "bekleyen:kayitlar": '{"cariler":[{"id":"c1"}]}', "bekleyen:inceleme": '{"cop":{"c1":{}}}',
      "bekleyen:ucusta": '{"uretim":{}}', "tanimlar:bekleyen-taban": '{"x":1}' }),
    ["cari:data", "cop:data", "siparis:data", "tanimlar:data", "uretim:siparisler"]);
  bekle("ayrıştırılamayan defterden içerik çıkarılmaz", E.bekleyenDemetIcerikAnahtarlari({ "bekleyen:yazma": "bozuk{" }), []);

  console.log("M — yerel maske (sunucu mg_urun_maskele 'kopya' ile aynı kural)");
  const u = { id: "u1", ad: "Bot", alisFiyati: 10, satisFiyati: 20, fiyatKurallari: [{ tip: "Alış", fiyat: 1 }, { tip: "Satış", fiyat: 2 }, { fiyat: 3 }],
    ekFiyatlar: [{ tip: "Alış", tutar: 4 }, { tip: "Satış", tutar: 5 }], fiyatGecmisi: [{ tip: "Alış" }, { tip: "Satış" }] };
  bekle("ASU → aynen", E.yerelUrunMaskele(u, "ASU"), u);
  const mS = E.yerelUrunMaskele(u, "SU");   // 955: "U" ücret görme — bu satır alış maskesini sınar
  bekle("S → alış alanı yok, Alış tipi öğeler yok (tipsiz = Satış), işaretler", [mS.alisFiyati, mS.satisFiyati, mS.fiyatKurallari, mS.ekFiyatlar, mS.fiyatGecmisi.length, mS.gizliAlanlar],
    [undefined, 20, [{ tip: "Satış", fiyat: 2 }, { fiyat: 3 }], [{ tip: "Satış", tutar: 5 }], 1, ["alis_fiyati", "fiyat_kurallari[Alış]", "ek.ekFiyatlar[Alış]", "ek.fiyatGecmisi[Alış]"]]);
  const mH = E.yerelUrunMaskele(u, "");
  bekle("'' → hiçbir fiyat alanı yok", ["alisFiyati", "satisFiyati", "fiyatKurallari", "ekFiyatlar", "fiyatGecmisi"].filter((k) => k in mH), []);
  bekle("'?' (bilinmiyor) → '' ile aynı (temkinli)", E.yerelUrunMaskele(u, "?"), mH);
  bekle("çöp: ürün kopyası `veri` altında maskelenir", "alisFiyati" in E.yerelCopMaskele({ id: "c", tur: "urun", veri: u }, "S").veri, false);
  // 7a (955): ücret görmeyene işçilik ücretleri (sunucu M11 mg_urun_maskele ile aynı adlar)
  const uu = { ...u, prosesUcretleri: { Kesim: 2 }, araProsesUcretleri: { ap1: 1 } };
  const mAS = E.yerelUrunMaskele(uu, "AS");
  bekle("AS (U yok) → ücret alanları yok + işaretli, fiyatlar aynen", ["prosesUcretleri" in mAS, "araProsesUcretleri" in mAS, mAS.alisFiyati, mAS.satisFiyati, mAS.gizliAlanlar],
    [false, false, 10, 20, ["proses_ucretleri", "ek.araProsesUcretleri"]]);
  bekle("ASU → ücret alanları aynen", E.yerelUrunMaskele(uu, "ASU"), uu);
  const ct = { id: "c", tur: "tanim", veri: { alan: "bolumler", kayit: { id: "b1", ad: "Kesim", personel: [{ cariId: "p1", maas: 9 }] } } };
  bekle("çöp: Tanımlar bölüm öğesi (U yok) → personel maaşı yok", E.yerelCopMaskele(ct, "CAS").veri.kayit.personel, [{ cariId: "p1" }]);
  bekle("çöp: Tanımlar ara proses (U yok) → ücret yok", "ucret" in E.yerelCopMaskele({ id: "c", tur: "tanim", veri: { alan: "araProsesler", kayit: { id: "a", ucret: 3 } } }, "").veri.kayit, false);
  bekle("çöp: Tanımlar öğesi U varsa aynen", E.yerelCopMaskele(ct, "U"), ct);
  bekle("çöp: ürün olmayan kayıt dokunulmaz", E.yerelCopMaskele({ id: "c", tur: "siparis", veri: { tutar: 9 } }, ""), { id: "c", tur: "siparis", veri: { tutar: 9 } });

  console.log("U — uygula (sahte pencere)");
  // U1
  temizle(); etiketYaz("a@x"); siparisDemeti();
  let r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "b@x" });
  bekle("U1 başkasının (a) mali olmayan sipariş demeti, b girer → a adına park", r.parklanan, "a@x");
  bekle("U1 canlı defter boşaldı (b'nin oturumuyla gönderilecek bir şey yok)", bellek["bekleyen:yazma"] === undefined, true);
  bekle("U1 park girdisi a adına, içerik KOPYASI parkta", [parklar(), parkIcerikleri()], [[`bekleyen:park@${FIRMA}/a@x#<damga>`], ["siparis:data@park:a@x#<damga>"]]);
  bekle("U1 etiket artık b", E.bekleyenSahipOku().kullanici, "b@x");
  bekle("U1 rapor: diğer park 1, sahipsiz 0", [r.digerParkSayisi, r.sahipsizParkSayisi], [1, 0]);
  const bildirim = E.bekleyenParkBildirimi(r);
  bekle("U8 bildirim yalnız sayı: içerik / sahip adı yok", [/1 gönderilmemiş/.test(bildirim), bildirim.includes("a@x"), bildirim.includes("Müşteri A")], [true, false, false]);
  // U1' — b'nin kendi işi canlı defterde olur; a geri gelince b'ninki park edilir, a'nınki geri konur
  bellek["bekleyen:yazma"] = JSON.stringify({ "cari:data": { ts: 2 } }); depo["cari:data"] = "[]";
  // U2
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "a@x" });
  bekle("U2 a geri gelir: b'nin demeti b adına park, a'nın parkı geri konur", [r.parklanan, r.geriKonan], ["b@x", true]);
  bekle("U2 canlı defter a'nın siparişi", JSON.parse(bellek["bekleyen:yazma"]), { "siparis:data": { ts: 1 } });
  bekle("U2 a'nın parkı temizlendi, b'ninki duruyor", parklar(), [`bekleyen:park@${FIRMA}/b@x#<damga>`]);
  bekle("U2 içerik: sipariş yerinde, park kopyası silindi", [depo["siparis:data"] === SIPARIS, Object.keys(depo).some((k) => k.startsWith("siparis:data@park:"))], [true, false]);
  bekle("U2 etiket a", E.bekleyenSahipOku().kullanici, "a@x");
  // U3
  temizle(); siparisDemeti();
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "b@x" });
  bekle("U3 etiketsiz dolu demet → sahipsiz park", [r.parklanan, parklar()], ["sahipsiz", [`bekleyen:park@${FIRMA}/sahipsiz#<damga>`]]);
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "b@x" });
  bekle("U3 b yeniden açar → sahipsiz geri KONMAZ, sayısı bildirilir", [r.geriKonan, r.sahipsizParkSayisi, bellek["bekleyen:yazma"] === undefined], [false, 1, true]);
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "a@x" });
  bekle("U3 a açar → sahipsiz yine geri KONMAZ", [r.geriKonan, parklar().length], [false, 1]);
  bekle("U3 bildirim: sahipsiz → Yönetici ile ele alınmalı", /sahibi belirlenemeyen 1/.test(E.bekleyenParkBildirimi(r)), true);
  // U4
  temizle(); etiketYaz("a@x"); siparisDemeti();
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "oturumsuz" });
  bekle("U4 oturumsuz açılış: park yok, beklemede, etiket a korunur", [r.parklanan, r.beklemede, E.bekleyenSahipOku().kullanici, parklar().length], [null, true, "a@x", 0]);
  bekle("U4 gönderim kapısı KAPALI", E.bekleyenGonderimKapaliMi(), true);
  // U5
  temizle(); etiketYaz("oturumsuz"); siparisDemeti();
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "b@x" });
  bekle("U5 etiket oturumsuz → b sahiplenir (park yok, etiket b)", [r.parklanan, parklar().length, E.bekleyenSahipOku().kullanici], [null, 0, "b@x"]);
  // U6
  temizle(); etiketYaz("a@x", "baska-firma"); siparisDemeti();
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "a@x" });
  bekle("U6 başka firmanın etiketi → sahipsiz park (aynı ad bile olsa)", r.parklanan, "sahipsiz");
  // U7
  temizle(); etiketYaz("a@x"); siparisDemeti();
  r = await E.bekleyenSahiplikUygula({ firma: "demo", kullanici: "b@x" });
  bekle("U7 demo firma → taşıma yok, defter yerinde", [r.parklanan, r.geriKonan, !!bellek["bekleyen:yazma"]], [null, false, true]);
  // oturumsuz, demet boş → kapı açık (onay oturumsuz için)
  temizle();
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "oturumsuz" });
  bekle("boş demet + oturumsuz → beklemede değil, kapı açık", [r.beklemede, E.bekleyenGonderimKapaliMi()], [false, false]);

  // U9 — giriş yolu (100, sayfa yenilemeden): demet DEĞİŞTİYSE kapı yenilemeye dek kapalı kalır (o4 bayrak kapalı C kaybı). Oturum kullanıcısı
  // bu sahte pencerede "oturumsuz" olduğu için geri konacak park elle o ad altında kurulur (gerçekte giriş yapan kullanıcının parkı).
  const parkKur = () => {
    temizle();
    bellek[`bekleyen:park@${FIRMA}/oturumsuz#1`] = JSON.stringify({ surum: 2, zaman: "t", defter: { "bekleyen:yazma": JSON.stringify({ "stok:items": { ts: 1 } }) }, icerik: ["stok:items"] });
    depo["stok:items@park:oturumsuz#1"] = "[\"duzeltme\"]";
  };
  parkKur();
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "oturumsuz" }, { yenidenYuklenecek: true });
  bekle("U9 giriş yolu: park geri konur, kapı KAPALI (bellek eski — yenilemeden gönderilmez)", [r.geriKonan, depo["stok:items"], E.bekleyenGonderimKapaliMi()], [true, "[\"duzeltme\"]", true]);
  parkKur();
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "oturumsuz" });
  bekle("U9 açılış yolu (bellek bu çağrıdan sonra kurulur): geri konur, kapı açık", [r.geriKonan, E.bekleyenGonderimKapaliMi()], [true, false]);
  temizle();
  r = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "oturumsuz" }, { yenidenYuklenecek: true });
  bekle("U9 giriş yolu, demet değişmedi → onay (kapı açık)", [r.geriKonan, r.parklanan, E.bekleyenGonderimKapaliMi()], [false, null, false]);

  // U10 (959, son aday K22): bilinmeyen görmeli mali parkın "U" harfi — park içeriğinde ücret DEĞERİ var mı (049 _parkIcerikUcretTasiyorMu).
  temizle();
  depo["tanimlar:data"] = JSON.stringify({ bolumler: [{ id: "b1", personel: [{ cariId: "c1" }] }], __gizliAlanlar: ["bolumler[b1].personel[c1].maas"] });
  depo["fatura:data"] = JSON.stringify([{ id: "f1", not: "x" }]);
  bekle("U10 ücretsiz Tanımlar + fatura → ücret yok", await E._parkIcerikUcretTasiyorMu(["fatura:data", "tanimlar:data"]), false);
  depo["tanimlar:data"] = JSON.stringify({ bolumler: [{ id: "b1", personel: [{ cariId: "c1", maas: 17500 }] }] });
  bekle("U10 Tanımlar'da maaş değeri → ücret var", await E._parkIcerikUcretTasiyorMu(["fatura:data", "tanimlar:data"]), true);
  bekle("U10 Tanımlar içerikte değilse bakılmaz", await E._parkIcerikUcretTasiyorMu(["fatura:data"]), false);
  depo["stok:items"] = JSON.stringify([{ id: "u1", prosesUcretleri: { p1: 3 } }]);
  bekle("U10 ürün kopyasında proses ücreti → ücret var", await E._parkIcerikUcretTasiyorMu(["stok:items"]), true);
  depo["stok:items"] = JSON.stringify({ bozuk: true });
  bekle("U10 tanınmayan ürün kopyası biçimi → temkinli (var say)", await E._parkIcerikUcretTasiyorMu(["stok:items"]), true);
  depo["cop:data"] = JSON.stringify([{ tur: "tanim", veri: { alan: "araProsesler", kayit: { id: "a1", ucret: 4 } } }]);
  bekle("U10 çöpte ara proses ücreti → ücret var", await E._parkIcerikUcretTasiyorMu(["cop:data"]), true);
  depo["cop:data"] = JSON.stringify([{ tur: "tanim", veri: { alan: "araProsesler", kayit: { id: "a1" } } }]);
  bekle("U10 çöpte ücretsiz tanım → ücret yok", await E._parkIcerikUcretTasiyorMu(["cop:data"]), false);

  console.log(hata ? "\nSONUÇ: HATA" : "\nSONUÇ: tümü geçti");
  process.exit(hata);
})().catch((e) => { console.error(e); process.exit(1); });
