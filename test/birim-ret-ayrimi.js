// BİRİM TESTİ — KALICI RET AYRIMI (1.744.964, K-249-6; plan 249 §10). YALNIZ YEREL.
// Kullanıcı (19 Aralık): "Kalıcı reddedilen değişiklik, aynı listedeki başka bir kayıt başarılı olduğunda gönderilmesin. Kullanıcının
// değişikliği kaybolmadan incelemede kalsın; yeniden deneme açık kullanıcı işlemine bağlı olsun." Doğrulananlar:
//   L1 koli: A silmesi reddedilir, ardından B silmesi kabul edilir → sunucuda YALNIZ B silinir; A incelemede, cihazda silinmiş görünür.
//   L2 teklif kopyalama: K1 kopyası reddedilir, K2 kabul → sunucuda yalnız K2.
//   L3 sayfa yenileme (090 açılış birleştirmesi) ve sonraki ilgisiz yazma: A gönderilmez, cihazda silinmiş kalır.
//   L4 kullanıcı değişimi: B kullanıcısı A'nın incelemesini görmez, A'nın silmesini göndermez; A dönünce inceleme geri, yine gönderilmez.
//   L5 açık "Yeniden dene" (100 şeridiyle aynı adımlar): A ancak o zaman gider.
//   L6 belirsiz ağ hatası (liste): inceleme DEĞİL, bekleyen; sonraki yazmada yeniden gönderilir.
//   R1 kategori (urunler, satır tablosu, gerçek tabloYaz): u1 değişikliği satırı belirtilmeyen KR ile reddedilir, u2 değişikliği kabul edilir
//      → u1 için ikinci istek YOK; u1 incelemede; bekleyen kayıt defterinde (yenilemede yerel kazanır) ve tablo inceleme işaretinde kalır.
//   R2 belirsiz ağ hatası (satır): u3 isteği sunucuda işlenir, yanıt kopar → inceleme değil; sonraki gönderimde AYNI yazım kimliği ve beklenen
//      sürümle gider, sunucu kendi yazmamızı tanır (çift yazma / çakışma yok).
// Eski kod (1.744.963) bu testte BAŞARISIZ olmalı (ters denetim — rapor DEVAM-NOTU devamı 76).
const bellek = {};
const depo = {};
global.window = { __supabaseYenidenDenemeMs: [0, 0, 0] };
const ls = {
  getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; },
  key: (i) => Object.keys(bellek)[i], get length() { return Object.keys(bellek).length; },
};
global.window.localStorage = new Proxy(ls, { ownKeys: () => Object.keys(bellek),
  getOwnPropertyDescriptor: (t, k) => (k in bellek ? { enumerable: true, configurable: true, value: bellek[k] } : Object.getOwnPropertyDescriptor(t, k)) });
global.window.storage = {
  get: async (k) => (k in depo ? { key: k, value: depo[k] } : null), set: async (k, v) => { depo[k] = v; return { key: k, value: v }; },
  delete: async (k) => { delete depo[k]; return { key: k, deleted: true }; }, list: async (on = "") => ({ keys: Object.keys(depo).filter((k) => k.startsWith(on)) }),
};
global.localStorage = global.window.localStorage;

// ── Sahte sunucu: lst_kayit (koliler / teklifler) + urunler (sürüm koşullu PATCH) ─────────────────────────
const lst = { koliler: new Map(), teklifler: new Map() };
const urun = new Map();
const istekler = [];
let retKosulu = null;    // (istek) => true → 400 KR990 (ölçüm kuralı; satır belirtmez)
let agKes = null;        // (istek) => "once" (işlenmeden düş) | "sonra" (işlenir, yanıt kopar, ağ kesik kalır)
let agYok = false;
const yanit = (j, st = 200) => ({ ok: st < 300, status: st, headers: { get: () => null }, json: async () => j, text: async () => JSON.stringify(j) });
const KR = { code: "KR990", message: "Ölçüm reddi (satır belirtilmedi)" };
global.fetch = async (url, sec = {}) => {
  const yol = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, ""));
  const yontem = sec.method || "GET";
  const govde = sec.body ? JSON.parse(sec.body) : null;
  const ist = { yontem, yol, govde };
  if (yontem !== "GET") istekler.push(ist);
  if (agYok) throw new TypeError("Failed to fetch");
  const kes = agKes && agKes(ist);
  if (kes === "once") throw new TypeError("Failed to fetch");
  if (yontem !== "GET" && retKosulu && retKosulu(ist)) return yanit(KR, 400);
  if (yol.startsWith("rpc/korumali_yaz")) return yanit({ code: "PGRST202" }, 404);
  if (yol.startsWith("rpc/lst_yaz")) {
    const p = govde.p; const m = lst[p.tablo];
    (p.kayitlar || []).forEach((k) => m.set(String(k.id), k.veri));
    (p.iptal || []).forEach((id) => m.delete(String(id)));
    if (kes === "sonra") throw new TypeError("Failed to fetch");
    return yanit({ ok: true });
  }
  if (/^urunler\b/.test(yol)) {
    const id = ((yol.match(/id=eq\.([^&]+)/) || [])[1] || "").replace(/^"|"$/g, "");
    if (yontem === "PATCH") {
      const sm = yol.match(/surum=eq\.(\d+)/); const s = urun.get(id);
      if (!s || (sm && String(s.surum) !== sm[1])) return yanit([]);
      urun.set(id, { ...s, ...govde, surum: s.surum + 1 });
      if (kes === "sonra") { agYok = true; throw new TypeError("Failed to fetch"); }
      return yanit([{ id, surum: s.surum + 1 }]);
    }
    if (yontem === "GET" && id) return yanit(urun.has(id) ? [{ id, ...urun.get(id) }] : []);
    return yanit([]);
  }
  return yanit([]);
};

const E = require("./erp.cjs");
console.error = () => {};
E.yazmaOturumuAyarla("acik");
E.oturumYaz({ erisim: "x", yenileme: "y", sonaErme: Date.now() + 3600e3, email: "yonetici@atolye.local" });
E.listeV2TablolariAyarla(["koliler", "teklifler"]);

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const derin = (x) => JSON.parse(JSON.stringify(x));
const sunucuIdler = (t) => [...lst[t].keys()].sort();
const yerelOku = (a) => (depo[a] ? JSON.parse(depo[a]) : null);
const ince = (t) => Object.keys(E.incelemeOku()[t] || {}).sort();
const istekKimlikleri = (bas) => istekler.slice(bas).filter((r) => r.yol.startsWith("rpc/lst_yaz"))
  .flatMap((r) => [...(r.govde.p.kayitlar || []).map((k) => `+${k.id}`), ...(r.govde.p.iptal || []).map((id) => `-${id}`)]);
// 090 açılışının tek parça liste birleştirmesi. Yeni kodda `tekilAcilisBirlestir` (090 bunu çağırır); yoksa ESKİ 090 kuralı birebir:
// bekleyen yazma varsa derinBirlestir(yerel, bulut), yoksa bulut.
const acilis = (tablo, anahtar) => {
  const bulutV = derin([...lst[tablo].values()]);
  E.tekilTabanAyarla(tablo, bulutV);
  const bekleyen = !!E.bekleyenYazmalariOku()[anahtar];
  const v = typeof E.tekilAcilisBirlestir === "function" ? E.tekilAcilisBirlestir(tablo, yerelOku(anahtar), bulutV, bekleyen)
    : (bekleyen && yerelOku(anahtar) ? E.derinBirlestir(yerelOku(anahtar), bulutV) : bulutV);
  depo[anahtar] = JSON.stringify(v);
  return v;
};
const yaz = async (anahtar, tablo, liste) => E.tekilYazimSonucu(anahtar, E.tekilYaz(anahtar, tablo, liste));
const FIRMA = E.yerelSahipSimdiki(null, false).firma;

(async () => {
  const KA = { id: "kA", kod: "K-A", durum: "Hazır" }, KB = { id: "kB", kod: "K-B", durum: "Hazır" }, KC = { id: "kC", kod: "K-C", durum: "Hazır" };
  [KA, KB].forEach((k) => lst.koliler.set(k.id, derin(k)));
  bellek[`bekleyen:sahip@${FIRMA}`] = JSON.stringify({ firma: FIRMA, kullanici: "kullaniciA", zaman: "t" });
  let liste = acilis("koliler", "koli:data");

  console.log("L1 — koli: A silmesi reddedilir, B silmesi kabul edilir");
  retKosulu = (r) => r.yol.startsWith("rpc/lst_yaz") && (r.govde.p.iptal || []).includes("kA");
  liste = liste.filter((k) => k.id !== "kA");
  let r = await yaz("koli:data", "koliler", liste);
  bekle("A silmesi: kalıcı ret, sunucuda A duruyor", [r.ok, !!r.kaliciRet, sunucuIdler("koliler")], [false, true, ["kA", "kB"]]);
  retKosulu = null;   // kural kalktı (ya da başka kayıt): sunucu artık her şeyi kabul eder — A yalnız istemci tutarsa gitmez
  let bas = istekler.length;
  liste = liste.filter((k) => k.id !== "kB");
  r = await yaz("koli:data", "koliler", liste);
  bekle("B silmesi kabul; sunucuda YALNIZ B silindi (A duruyor); istekte A yok", [r.ok, sunucuIdler("koliler"), istekKimlikleri(bas)], [true, ["kA"], ["-kB"]]);
  bekle("A incelemede (kayıt düzeyinde), cihazda silinmiş görünüyor", [ince("koliler"), (yerelOku("koli:data") || []).map((k) => k.id)], [["kA"], []]);

  console.log("L2 — teklif kopyalama: K1 kopyası reddedilir, K2 kopyası kabul edilir");
  const T1 = { id: "t1", teklifNo: "TKL-1", durum: "Hazırlanıyor", kalemler: [] };
  lst.teklifler.set("t1", derin(T1));
  let tl = acilis("teklifler", "teklif:data");
  retKosulu = (r) => r.yol.startsWith("rpc/lst_yaz") && (r.govde.p.kayitlar || []).some((k) => k.id === "k1");
  tl = [{ ...T1, id: "k1", teklifNo: "TKL-2" }, ...tl];
  r = await yaz("teklif:data", "teklifler", tl);
  bekle("K1: kalıcı ret, sunucuda yok", [!!r.kaliciRet, sunucuIdler("teklifler")], [true, ["t1"]]);
  retKosulu = null; bas = istekler.length;
  tl = [{ ...T1, id: "k2", teklifNo: "TKL-3" }, ...tl];
  r = await yaz("teklif:data", "teklifler", tl);
  bekle("K2 kabul; sunucuda t1 + k2 (K1 YOK); istekte yalnız K2", [r.ok, sunucuIdler("teklifler"), istekKimlikleri(bas)], [true, ["k2", "t1"], ["+k2"]]);
  bekle("K1 incelemede, cihazda duruyor", [ince("teklifler"), (yerelOku("teklif:data") || []).map((t) => t.id).sort()], [["k1"], ["k1", "k2", "t1"]]);

  console.log("L3 — sayfa yenileme + sonraki ilgisiz yazma");
  liste = acilis("koliler", "koli:data");
  bekle("yenileme sonrası cihazda A silinmiş görünür (kullanıcının değişikliği kaybolmadı)", liste.map((k) => k.id), []);
  tl = acilis("teklifler", "teklif:data");
  bekle("yenileme sonrası K1 cihazda (incelemede) duruyor", tl.map((t) => t.id).sort(), ["k1", "k2", "t1"]);
  bas = istekler.length;
  liste = [KC, ...liste];
  r = await yaz("koli:data", "koliler", liste);
  tl = tl.map((t) => (t.id === "t1" ? { ...t, durum: "Gönderildi" } : t));
  const r2 = await yaz("teklif:data", "teklifler", tl);
  bekle("yeni koli C ve t1 durumu gitti; A silmesi ve K1 GÖNDERİLMEDİ", [r.ok, r2.ok, istekKimlikleri(bas).sort(), sunucuIdler("koliler"), sunucuIdler("teklifler")],
    [true, true, ["+kC", "+t1"], ["kA", "kC"], ["k2", "t1"]]);

  console.log("L4 — kullanıcı değişimi (A → B → A)");
  const rB = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "kullaniciB" });
  bekle("B oturumu: inceleme parkta, B'de yok", [!!rB.parklanan, E.incelemeOku().koliler || null, E.incelemeOku().teklifler || null], [true, null, null]);
  liste = acilis("koliler", "koli:data"); tl = acilis("teklifler", "teklif:data");
  bekle("B açılışı: sunucu hâli (A var, K1 yok) — A'nın değişikliği B'ye taşınmadı", [liste.map((k) => k.id).sort(), tl.map((t) => t.id).sort()], [["kA", "kC"], ["k2", "t1"]]);
  bas = istekler.length;
  r = await yaz("koli:data", "koliler", liste.map((k) => (k.id === "kC" ? { ...k, durum: "Depoda" } : k)));
  bekle("B'nin yazması yalnız kendi değişikliği (kC); A silmesi / K1 yok", [r.ok, istekKimlikleri(bas), sunucuIdler("koliler")], [true, ["+kC"], ["kA", "kC"]]);
  const rA = await E.bekleyenSahiplikUygula({ firma: FIRMA, kullanici: "kullaniciA" });
  bekle("A döndü: inceleme geri", [rA.geriKonan, ince("koliler"), ince("teklifler")], [true, ["kA"], ["k1"]]);
  liste = acilis("koliler", "koli:data"); tl = acilis("teklifler", "teklif:data");
  bekle("A açılışı: A silinmiş, K1 duruyor (cihazda)", [liste.map((k) => k.id), tl.map((t) => t.id).sort()], [["kC"], ["k1", "k2", "t1"]]);
  bas = istekler.length;
  r = await yaz("koli:data", "koliler", liste.map((k) => ({ ...k, not: "A" })));
  bekle("A'nın sonraki yazması: A silmesi yine GİTMEDİ", [r.ok, istekKimlikleri(bas), sunucuIdler("koliler")], [true, ["+kC"], ["kA", "kC"]]);

  console.log("L5 — açık kullanıcı işlemi: 'Yeniden dene' (100 şeridindeki adımlar)");
  bas = istekler.length;
  const v = (E.incelemeOku().koliler || {}).kA || {};
  E.incelemeSil("koliler", "kA");
  r = await yaz(v.anahtar || "koli:data", "koliler", yerelOku("koli:data"));
  bekle("yeniden dene → A silmesi şimdi gitti", [r.ok, istekKimlikleri(bas), sunucuIdler("koliler")], [true, ["-kA"], ["kC"]]);

  console.log("L6 — belirsiz ağ hatası (liste): inceleme değil, sonraki yazmada yeniden gönderilir");
  lst.koliler.set("kD", { id: "kD", kod: "K-D" }); liste = acilis("koliler", "koli:data");
  agKes = (r) => (r.yol.startsWith("rpc/lst_yaz") ? "once" : null);
  r = await yaz("koli:data", "koliler", liste.filter((k) => k.id !== "kD"));
  agKes = null;
  bekle("ağ hatası: ok:false, kalıcı DEĞİL, incelemede değil, bekliyor", [r.ok, !!r.kaliciRet, ince("koliler"), !!E.bekleyenYazmalariOku()["koli:data"]], [false, false, [], true]);
  bas = istekler.length;
  r = await yaz("koli:data", "koliler", yerelOku("koli:data"));
  bekle("sonraki yazma bekleyen silmeyi götürdü", [r.ok, istekKimlikleri(bas), sunucuIdler("koliler")], [true, ["-kD"], ["kC"]]);

  console.log("R1 — kategori (urunler, gerçek tabloYaz): u1 reddedilir, u2 kabul edilir");
  const U = (id, kategori) => ({ id, ad: `Ürün ${id}`, kategori, birim: "Adet", olcuTipi: "Tek", variants: [], hareketler: [] });
  [["u1", 4], ["u2", 7], ["u3", 2]].forEach(([id, s]) => urun.set(id, { surum: s, ad: `Ürün ${id}`, kategori: "Hammadde" }));
  let stok = ["u1", "u2", "u3"].map((id) => U(id, "Hammadde"));
  E.tabloBaslangicTam("urunler", derin(stok));
  E.surumleriYukle("urunler", [...urun.entries()].map(([id, s]) => ({ id, surum: s.surum })));
  retKosulu = (r) => /^urunler\b/.test(r.yol) && r.yontem === "PATCH" && r.yol.includes("id=eq.u1");
  stok = stok.map((u) => (u.id === "u1" ? { ...u, kategori: "Yarı Mamul" } : u));
  r = await E.tabloYaz("stok:items", "urunler", stok);
  bekle("u1: kalıcı ret (ok:false), sunucuda Hammadde", [r.ok, !!r.kaliciRet, urun.get("u1").kategori], [false, true, "Hammadde"]);
  retKosulu = null; bas = istekler.length;
  stok = stok.map((u) => (u.id === "u2" ? { ...u, kategori: "Hizmet" } : u));
  r = await E.tabloYaz("stok:items", "urunler", stok);
  const patchIdler = istekler.slice(bas).filter((x) => x.yontem === "PATCH" && /^urunler\b/.test(x.yol)).map((x) => (x.yol.match(/id=eq\.([^&]+)/) || [])[1]);
  bekle("u2 kabul; u1 için istek YOK; sunucu u1 Hammadde, u2 Hizmet", [r.ok, patchIdler, urun.get("u1").kategori, urun.get("u2").kategori], [true, ["u2"], "Hammadde", "Hizmet"]);
  const dft = (E.bekleyenKayitlariOku().urunler || {}).ana || {};
  bekle("u1 incelemede; bekleyen kayıt defterinde 'yaz' (yenilemede yerel kazanır); tablo bekleyen işareti inceleme",
    [ince("urunler"), dft.u1 || null, !!(E.bekleyenYazmalariOku()["stok:items"] || {}).inceleme], [["u1"], "yaz", true]);
  // Yenileme benzetimi (090): defterdeki kimlik yerelden, gerisi buluttan; taban defter düşülerek kurulur.
  const bulutUrun = ["u1", "u2", "u3"].map((id) => U(id, urun.get(id).kategori));
  const acilan = E.yereliBulutlaBirlestir(derin(stok), bulutUrun, "urunler");
  E.tabloBaslangicBekleyen("urunler", derin(acilan), bulutUrun);
  E.surumleriYukle("urunler", [...urun.entries()].map(([id, s]) => ({ id, surum: s.surum })));
  bekle("yenileme sonrası u1 cihazda 'Yarı Mamul' (değişiklik kaybolmadı)", acilan.find((u) => u.id === "u1").kategori, "Yarı Mamul");
  bas = istekler.length;
  stok = acilan.map((u) => (u.id === "u3" ? { ...u, ad: "Ürün u3 (yeni ad)" } : u));
  r = await E.tabloYaz("stok:items", "urunler", stok);
  const p2 = istekler.slice(bas).filter((x) => x.yontem === "PATCH" && /^urunler\b/.test(x.yol)).map((x) => (x.yol.match(/id=eq\.([^&]+)/) || [])[1]);
  bekle("yenileme sonrası ilgisiz yazma: yalnız u3; u1 gönderilmedi", [r.ok, p2, urun.get("u1").kategori], [true, ["u3"], "Hammadde"]);

  console.log("R2 — belirsiz ağ hatası (satır): aynı yazım kimliğiyle yeniden gönderim");
  agKes = (x) => (x.yontem === "PATCH" && x.yol.includes("id=eq.u3") ? "sonra" : null);
  stok = stok.map((u) => (u.id === "u3" ? { ...u, kategori: "Yarı Mamul" } : u));
  const s3 = urun.get("u3").surum;
  r = await E.tabloYaz("stok:items", "urunler", stok);
  agKes = null; agYok = false;
  const yz3 = ((E.yazimKayitlariOku().urunler || {}).u3 || {}).yz;
  bekle("u3: sunucuda işlendi, yanıt koptu → kalıcı DEĞİL, incelemede değil, yazım kimliği saklı",
    [r.ok, !!r.kaliciRet, ince("urunler"), urun.get("u3").surum, /^yz-/.test(yz3 || "")], [false, false, ["u1"], s3 + 1, true]);
  bas = istekler.length;
  stok = stok.map((u) => (u.id === "u2" ? { ...u, ad: "Ürün u2 (yeni ad)" } : u));
  r = await E.tabloYaz("stok:items", "urunler", stok);
  const u3p = istekler.slice(bas).filter((x) => x.yontem === "PATCH" && x.yol.includes("id=eq.u3"));
  bekle("u3 yeniden: beklenen sürümle ve AYNI yazım kimliğiyle; sunucu kendi yazmamızı tanıdı (ek sürüm yok, inceleme yok); u1 yine yok",
    [r.ok, u3p.length > 0 && u3p[0].yol.includes(`surum=eq.${s3}`), u3p.length > 0 && u3p[0].govde.ek && u3p[0].govde.ek.__yz === yz3,
      urun.get("u3").surum, ince("urunler"), istekler.slice(bas).some((x) => x.yol.includes("id=eq.u1"))],
    [true, true, true, s3 + 1, ["u1"], false]);

  process.exitCode = hata;
  console.log(hata ? "BAŞARISIZ" : "tamam");
})().catch((e) => { console.log(e); process.exitCode = 1; });
