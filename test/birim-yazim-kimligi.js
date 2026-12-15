// BİRİM TESTİ — YAZIM KİMLİĞİ ve İŞLEM KİMLİKLERİ (v1.744.165, src/025 + src/040; #400 bağımsız inceleme B1 / B2 / B4 / B6, 170).
//   1. Yanıt kaybı: PATCH sunucuda işlenir, yanıt kopar, 030 yeniden dener → 0 satır. Sunucu satırı sürüm +1 ve AYNI yazım kimliğiyle
//      okunursa kendi yazmamızdır: çakışma YOK, sürüm benimsenir, alt kayıtlar gider (stok hareketi eksik kalmaz).
//   2. Gerçek çakışma (+1, başka kimlik): çakışma; sürüm TAZELENMEZ — bir sonraki bayat yazma da çakışır, ezmez.
//   3. Kimliğimiz ama +2: çakışma (araya biri girdi).
//   4. Bekleyen (defterdeki) kaydın gerçek çakışması → kalıcı ret biçiminde hata (kayıt incelemeye alınır, tablo kilitlenmez).
//   5. Yenileme: bekleyen kaydın son denemedeki sürümü `surumleriYukle`den sonra geri konur.
//   6. Düşen istek: kimlik kalır, yeniden gönderim aynı kimlikle gider.
//   7. Saf: satirIcerikAyni, islemKimlikleri, islemDurumu (ilgisiz inceleme sonucu değiştirmez).
//   8. Fiş defteri bekletmesi (079, B9): teslimin hareketleri yazma sonucuna kadar deftere girmez; kesin çakışmada atılır.
const bellek = {};
global.window = global.window || {};
global.window.localStorage = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
global.window.__supabaseYenidenDenemeMs = [0, 0, 0];

// Küçük sahte sunucu: urunler satırları { id, surum, ek }; PATCH sürüm koşullu. `kayip`: sıradaki PATCH işlenir ama yanıtı kopar.
const sunucu = { urunler: new Map() };
const istekler = [];
let kayip = 0;
let dusur = 0;
global.fetch = async (url, sec = {}) => {
  // M7-0a (7-0a yazma koruması) bu sahte sunucuda KURULU DEĞİL — bugünkü canlı gibi işlev yok → 404 PGRST202; istemci bir kez dener,
  // sonra eski PATCH / POST yoluna düşer. Deneme isteği sayılmaz (sınamaların istek sayımları bugünkü yolu ölçer).
  if (String(url).includes("/rpc/korumali_yaz")) return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({ code: "PGRST202" }), text: async () => '{"code":"PGRST202","message":"Could not find the function public.korumali_yaz"}' };
  const yol = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, ""));
  const yontem = sec.method || "GET";
  istekler.push({ yontem, yol, govde: sec.body ? JSON.parse(sec.body) : null });
  const yanit = (j) => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => j, text: async () => JSON.stringify(j) });
  if (yontem === "PATCH" && dusur > 0) { dusur--; throw new TypeError("Failed to fetch"); }
  const m = yol.match(/^urunler\?id=eq\.([^&]+)(?:&surum=eq\.(\d+))?/);
  if (m && yontem === "PATCH") {
    const id = m[1].replace(/^"|"$/g, "");
    const satir = sunucu.urunler.get(id);
    if (!satir || String(satir.surum) !== m[2]) return yanit([]);
    const g = JSON.parse(sec.body);
    sunucu.urunler.set(id, { ...satir, ...g });
    if (kayip > 0) { kayip--; throw new TypeError("Failed to fetch"); }   // işlendi, yanıt koptu
    return yanit([{ id }]);
  }
  if (m && yontem === "GET") {
    const id = m[1].replace(/^"|"$/g, "");
    const satir = sunucu.urunler.get(id);
    return yanit(satir ? [{ id, surum: satir.surum, ek: satir.ek || {} }] : []);
  }
  return yanit([]);
};
const E = require("./erp.cjs");
const { supabaseTabloEsitle, tabloBaslangicTam, surumleriYukle, surumHaritasi, yazimKayitlariOku, yazimKaydiYaz, bekleyenKayitEkle,
  bekleyenKayitlariOku, satirIcerikAyni, islemKimlikleri, islemDurumu, incelemeEkle, ekiKokeAc,
  defterBekletmeBaslat, defterBekletmeBitir, defterBekletilenMi, defterBekletmeDinleyicisiAyarla, islemHareketKimlikleri } = E;
E.yazmaOturumuAyarla("acik");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const derin = (x) => JSON.parse(JSON.stringify(x));
const urun = (id, ad, hareketler) => ({ id, ad, kategori: "Mamul", variants: [], hareketler: hareketler || [] });
const hareket = (id) => ({ id, renk: "Siyah", beden: "40", miktar: 1, kaynak: "Üretim", tarih: "2026-12-05T10:00:00.000Z", fisNo: "ÜRT-1" });
const altYazildi = (hid) => istekler.some((r) => r.yontem === "POST" && /stok_hareketleri/.test(r.yol) && JSON.stringify(r.govde).includes(hid));

(async () => {
  console.log("1) Yanıt kaybı → kendi yazmamız tanınır, alt kayıt gider");
  const u0 = urun("u1", "Bot");
  tabloBaslangicTam("urunler", [derin(u0)]);
  sunucu.urunler.set("u1", { surum: 2, ek: {} });
  surumleriYukle("urunler", [{ id: "u1", surum: 2 }]);
  const u1 = urun("u1", "Bot", [hareket("h-1")]);
  kayip = 1;
  let sonuc = await supabaseTabloEsitle("urunler", [u1]);
  const patchlar = istekler.filter((r) => r.yontem === "PATCH");
  bekle("iki PATCH (ilki işlendi + yanıt koptu, yeniden deneme 0 satır), ikisi aynı yazım kimliğiyle",
    [patchlar.length, patchlar[0].govde.ek.__yz === patchlar[1].govde.ek.__yz, /^yz-/.test(patchlar[0].govde.ek.__yz)], [2, true, true]);
  bekle("çakışma sayılmadı", !!(sonuc && sonuc.__cakisma), false);
  bekle("sürüm benimsendi (3)", surumHaritasi("urunler").get("u1"), 3);
  bekle("stok hareketi (alt kayıt) gönderildi", altYazildi("h-1"), true);
  bekle("yazım kaydı silindi", yazimKayitlariOku().urunler || null, null);

  console.log("2) Gerçek çakışma (+1, başka kimlik) → çakışma, sürüm tazelenmez, ikinci bayat yazma da çakışır");
  istekler.length = 0;
  sunucu.urunler.set("u1", { surum: 4, ek: { __yz: "yz-baska-cihaz" }, ad: "Bot (başka cihaz)" });
  const u2 = urun("u1", "Bot", [hareket("h-1"), hareket("h-2")]);
  sonuc = await supabaseTabloEsitle("urunler", [u2]);
  bekle("çakışma", !!(sonuc && sonuc.__cakisma), true);
  bekle("teşhis: beklenen 3, sunucuda 4", sonuc.teshis, [{ id: "u1", sunucu: 4, beklenen: 3 }]);
  bekle("sürüm TAZELENMEDİ (3 kaldı)", surumHaritasi("urunler").get("u1"), 3);
  bekle("alt kayıt gönderilmedi", altYazildi("h-2"), false);
  bekle("sunucu satırı ezilmedi", sunucu.urunler.get("u1").ad, "Bot (başka cihaz)");
  istekler.length = 0;
  sonuc = await supabaseTabloEsitle("urunler", [u2]);
  bekle("aynı bayat hâlle ikinci yazma yine çakışır (ezmez)", [!!(sonuc && sonuc.__cakisma), sunucu.urunler.get("u1").ad], [true, "Bot (başka cihaz)"]);

  console.log("3) Kimliğimiz ama sürüm +2 → çakışma");
  istekler.length = 0;
  surumleriYukle("urunler", [{ id: "u1", surum: 4 }]);
  tabloBaslangicTam("urunler", [derin(u2)]);
  const u3 = urun("u1", "Bot", [hareket("h-1"), hareket("h-2"), hareket("h-3")]);
  // Sunucu: bizim yazmamız işlendi (4→5) ve ardından biri bizim kimliği taşıyarak (okuyup) yazdı (5→6).
  kayip = 1;
  const yakala = global.fetch;
  global.fetch = async (url, sec = {}) => {
    const r = await yakala(url, sec).catch((e) => { const s = sunucu.urunler.get("u1"); sunucu.urunler.set("u1", { ...s, surum: s.surum + 1 }); throw e; });
    return r;
  };
  sonuc = await supabaseTabloEsitle("urunler", [u3]);
  global.fetch = yakala;
  bekle("sürüm 6, kimlik bizim → yine çakışma", [sunucu.urunler.get("u1").surum, !!(sonuc && sonuc.__cakisma)], [6, true]);

  console.log("4) Bekleyen kaydın gerçek çakışması → kalıcı ret biçimi (incelemeye alınır)");
  istekler.length = 0;
  surumleriYukle("urunler", [{ id: "u1", surum: 6 }]);
  tabloBaslangicTam("urunler", [derin(u3)]);
  const u4 = urun("u1", "Bot", [hareket("h-1"), hareket("h-2"), hareket("h-3"), hareket("h-4")]);
  bekleyenKayitEkle("urunler", { eklenen: [], guncellenen: [u4], silinen: [] }, []);
  sunucu.urunler.set("u1", { surum: 7, ek: { __yz: "yz-baska" } });
  let hataNesnesi = null;
  try { await supabaseTabloEsitle("urunler", [u4]); } catch (e) { hataNesnesi = e; }
  bekle("hata: kaliciRet, kod SURUM, satır u1, tablo urunler",
    hataNesnesi && [hataNesnesi.kaliciRet, hataNesnesi.kod, hataNesnesi.satirId, hataNesnesi.tablo], [true, "SURUM", "u1", "urunler"]);
  bekle("sunucu satırı ezilmedi (sürüm 7)", sunucu.urunler.get("u1").surum, 7);

  console.log("5) Yenileme: bekleyen kaydın son denemedeki sürümü geri konur");
  yazimKaydiYaz("urunler", "u1", { beklenen: 6, yz: "yz-onceki" });
  surumleriYukle("urunler", [{ id: "u1", surum: 7 }, { id: "u2", surum: 3 }]);
  bekle("u1 (defterde) 6, u2 (defterde değil) sunucudaki 3", [surumHaritasi("urunler").get("u1"), surumHaritasi("urunler").get("u2")], [6, 3]);
  yazimKaydiYaz("urunler", "u1", null);

  console.log("6) Düşen istek → kimlik kalır; yeniden gönderim aynı kimlik ve sürümle, kendi yazma tanınır");
  for (const k of Object.keys(bellek)) if (k.startsWith("bekleyen:")) delete bellek[k];
  istekler.length = 0;
  sunucu.urunler.set("u9", { surum: 1, ek: {} });
  surumleriYukle("urunler", [{ id: "u9", surum: 1 }]);
  tabloBaslangicTam("urunler", [urun("u9", "Terlik")]);
  const u9 = urun("u9", "Terlik", [hareket("h-9")]);
  // İlk deneme: istek işlenir, yanıt kopar; 030'un bütün yeniden denemeleri de düşer → hata, Jut (bellek geri + defter).
  kayip = 1; dusur = 3;
  let dustu = false;
  try { await supabaseTabloEsitle("urunler", [u9]); } catch (e) { dustu = true; }
  const ilkKimlik = (yazimKayitlariOku().urunler || {}).u9;
  bekle("yazma düştü, kimlik kaldı (beklenen 1), sunucu 2'de", [dustu, ilkKimlik && ilkKimlik.beklenen, sunucu.urunler.get("u9").surum], [true, 1, 2]);
  istekler.length = 0;
  sonuc = await supabaseTabloEsitle("urunler", [u9]);
  const p9 = istekler.filter((r) => r.yontem === "PATCH");
  bekle("yeniden gönderim aynı kimlikle, kendi yazma tanındı, hareket gitti, defter boş",
    [p9[0].govde.ek.__yz === ilkKimlik.yz, !!(sonuc && sonuc.__cakisma), altYazildi("h-9"), bekleyenKayitlariOku().urunler || null], [true, false, true, null]);

  console.log("7) Saf yardımcılar");
  bekle("satirIcerikAyni: sayı/sayısal metin, null/undefined, anahtar sırası", satirIcerikAyni({ a: 1, b: null, c: { y: 2, x: 1 }, surum: 9 }, { a: "1", c: { x: 1, y: 2 }, surum: 3 }), true);
  bekle("satirIcerikAyni: farklı değer", satirIcerikAyni({ a: 1 }, { a: 2 }), false);
  bekle("ekiKokeAc yazım kimliğini köke açmaz", ekiKokeAc({ id: "x", ek: { __yz: "yz-1", kdv: 10 } }), { kdv: 10, id: "x" });
  const eskiU = [{ id: "uretim-1", siparisNo: "K1", prosesIlerleme: [{ proses: "Kesim", atamalar: [{ id: "a1", tamamlandiMi: false }] }] },
    { id: "uretim-2", siparisNo: "K2", prosesIlerleme: [] }];
  const yeniU = [{ ...eskiU[0], prosesIlerleme: [{ proses: "Kesim", atamalar: [{ id: "a1", tamamlandiMi: true }] }] }, eskiU[1]];
  const kim = islemKimlikleri([{ tablo: "uretim", eski: eskiU, yeni: yeniU }, { tablo: "urunler", eski: [urun("p", "B")], yeni: [urun("p", "B", [hareket("hx")])] }]);
  bekle("islemKimlikleri: yalnız değişen ana kayıt + alt satır", kim, { uretim: { ana: ["uretim-1"], cocuk: { uretim_atamalari: ["a1"] } }, urunler: { ana: ["p"], cocuk: { stok_hareketleri: ["hx"] } } });
  for (const k of Object.keys(bellek)) if (k.startsWith("bekleyen:")) delete bellek[k];
  bekle("islemDurumu: defter boş → gönderildi", islemDurumu(kim), "gonderildi");
  incelemeEkle("koliler", "koli-eski", { kod: "KR999", sebep: "ilgisiz" });
  bekle("ilgisiz tablonun inceleme kaydı sonucu DEĞİŞTİRMEZ (B4)", islemDurumu(kim), "gonderildi");
  bekleyenKayitEkle("uretim", { eklenen: [], guncellenen: [{ id: "uretim-1" }], silinen: [] }, []);
  bekle("işlemin kaydı defterde → bekliyor", islemDurumu(kim), "bekliyor");
  incelemeEkle("urunler", "hx", { kod: "KR091", sebep: "ret" });
  bekle("işlemin satırı incelemede → red (B6)", islemDurumu(kim), "red");
  bekle("kimlik yoksa null", islemDurumu({}), null);

  console.log("8) Fiş defteri bekletmesi (B9): kesin çakışmada atılır, öteki sonuçta deftere bırakılır");
  const olaylar = [];
  defterBekletmeDinleyicisiAyarla((atilan) => olaylar.push([...atilan].sort()));
  bekle("islemHareketKimlikleri", islemHareketKimlikleri(kim), ["hx"]);
  defterBekletmeBaslat(["h-a", "h-b"]); defterBekletmeBaslat(["h-c"]);
  bekle("başlatılan kimlikler bekletiliyor, öteki değil", [defterBekletilenMi("h-a"), defterBekletilenMi("h-c"), defterBekletilenMi("h-z")], [true, true, false]);
  defterBekletmeBitir(["h-a", "h-b"], false);
  defterBekletmeBitir(["h-c"], true);
  bekle("çakışma → atılan [h-a,h-b]; başarı → atılan yok; hiçbiri bekletilmiyor", [olaylar, defterBekletilenMi("h-a"), defterBekletilenMi("h-c")], [[["h-a", "h-b"], []], false, false]);
  defterBekletmeDinleyicisiAyarla(null);

  if (hata) { console.log("birim-yazim-kimligi: HATA"); process.exit(1); }
  console.log("birim-yazim-kimligi: tamam");
})().catch((e) => { console.error(e); process.exit(1); });
