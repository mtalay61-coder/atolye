// BİRİM TESTİ — TOPLU SİLME KİLİDİ (v1.712.0)
// Kullanıcı (19 Ekim): "Üretim fişleri silindi … çok sıkı kontrol etmemiz gerekiyor, bu çok önemli." Fark katmanı,
// ekrandaki liste eksik/bayat gelirse bellekte olup listede olmayan her kaydı buluttan SİLİYORDU. Sahte bulutla ölçülür:
//   1. Kural saf: 20'den az silme geçer; 20 ve üstü ama tablonun yarısından azı geçer; yarısı ve üstü engellenir.
//   2. 30 üretimden 30'u silinecek yazma: hiçbir istek gitmez, söz reddedilir (topluSilmeEngeli), bellek geri alınır
//      (aynı tablonun sonraki yazması yine engellenir — bayat liste hâlâ bayat), bekleyen kayıt defterine düşmez.
//   3. Aynı yazma `topluSilmeIzni` ile (sıfırlama / çöp / onaylı yedek) geçer: DELETE gider.
//   4. 30 üretimden 3'ü silinecek yazma kilide takılmaz.
//   5. Alt tabloda da (stok_hareketleri: 40 hareketin 40'ı) kilit çalışır; ana ürün PATCH'i bile gitmez.
//   6. Yedek geri yüklemenin silecekleri doğru sayılır; kilidi aşan satırlar ayrılır.
const bellek = {};
global.window = global.window || {};
global.window.localStorage = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
const istekler = [];
// HEAD (yazma sonrası doğrulama, v1.714.0): `bulutSayisi[tablo]` varsa Content-Range ile döner, yoksa 404 (okunamadı).
const bulutSayisi = {};
global.fetch = async (url, sec = {}) => {
  // M7-0a (7-0a yazma koruması) bu sahte sunucuda KURULU DEĞİL — bugünkü canlı gibi işlev yok → 404 PGRST202; istemci bir kez dener,
  // sonra eski PATCH / POST yoluna düşer. Deneme isteği sayılmaz (sınamaların istek sayımları bugünkü yolu ölçer).
  if (String(url).includes("/rpc/korumali_yaz")) return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({ code: "PGRST202" }), text: async () => '{"code":"PGRST202","message":"Could not find the function public.korumali_yaz"}' };
  const yol = String(url).replace(/^.*\/rest\/v1\//, "");
  const yontem = sec.method || "GET";
  istekler.push({ yontem, yol, govde: sec.body ? String(sec.body) : "" });
  if (yontem === "HEAD") {
    const t = yol.split("?")[0];
    if (bulutSayisi[t] == null) return { ok: false, status: 404, headers: { get: () => null }, json: async () => [], text: async () => "" };
    return { ok: true, status: 206, headers: { get: (h) => (h === "content-range" ? `0-0/${bulutSayisi[t]}` : null) }, json: async () => [], text: async () => "" };
  }
  const govde = yontem === "PATCH" ? [{ id: "x" }] : [];
  return { ok: true, status: 200, json: async () => govde, text: async () => "" };
};
const { supabaseTabloEsitle, tabloBaslangicTam, bekleyenKayitlariOku, surumleriYukle,
  topluSilmeEngeliMi, topluSilmeEngeliBul, TOPLU_SILME_ESIGI, yedekSilinecekleri, yazmaDogrulamaEksikleri } = require("./erp.cjs");
// YAZMA KAPISI (v1.744.16, 030): sunucu yazmaları oturum açıkken gider — bu sınama oturumu açık kabul eder (App'in bildirdiği gibi).
require("./erp.cjs").yazmaOturumuAyarla("acik");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const uretimKaydi = (i) => ({ id: `u${i}`, siparisNo: `SAT-${i}`, adet: 10, prosesIlerleme: [] });
const silmeler = (tablo) => istekler.filter((r) => r.yontem === "DELETE" && r.yol.startsWith(tablo)).length;
// Günlük yazması (gunluk tablosu) veri isteği değildir; sayımda ayrı tutulur.
const veriIstekleri = () => istekler.filter((r) => !r.yol.startsWith("gunluk"));
const gunlukKayitlari = () => istekler.filter((r) => r.yol.startsWith("gunluk")).map((r) => r.govde);

(async () => {
  // 1) Saf kural
  bekle("eşik 20", TOPLU_SILME_ESIGI, 20);
  bekle("19 silme (hepsi) geçer — küçük tablo", topluSilmeEngeliMi(19, 19), false);
  bekle("20 silme, 100 kayıttan: geçer (yarıdan az)", topluSilmeEngeliMi(20, 100), false);
  bekle("50 silme, 100 kayıttan: engel (yarısı)", topluSilmeEngeliMi(50, 100), true);
  bekle("30 silme, 30 kayıttan: engel", topluSilmeEngeliMi(30, 30), true);
  bekle("0 silme: geçer", topluSilmeEngeliMi(0, 500), false);
  bekle("engel bulucu: ana tablo", topluSilmeEngeliBul("uretim", { silinen: new Array(25) }, [], { uretim: new Map(new Array(30).fill(0).map((_, i) => [i, "x"])) }),
    { tablo: "uretim", silinen: 25, onceki: 30 });
  bekle("engel bulucu: temiz", topluSilmeEngeliBul("uretim", { silinen: [] }, [], { uretim: new Map() }), null);

  // 2) Bütün üretimler listeden düşmüş → yazma engellenir
  const otuz = new Array(30).fill(0).map((_, i) => uretimKaydi(i));
  tabloBaslangicTam("uretim", otuz);
  surumleriYukle("uretim", otuz.map((u) => ({ id: u.id, surum: 1 })));
  let sonuc = null;
  try { await supabaseTabloEsitle("uretim", []); sonuc = "geçti"; } catch (e) { sonuc = e.topluSilmeEngeli ? "engel" : `başka hata: ${e.message}`; }
  bekle("30/30 üretim silmesi engellendi", sonuc, "engel");
  bekle("hiç veri isteği gitmedi", veriIstekleri().length, 0);
  bekle("günlüğe TOPLU SİLME ENGELLENDİ düştü", gunlukKayitlari().some((g) => /TOPLU SİLME ENGELLENDİ: uretim/.test(g)), true);
  bekle("bekleyen kayıt defterine düşmedi", bekleyenKayitlariOku().uretim, undefined);
  // Bellek geri alındı: aynı bayat liste ikinci kez de takılır (sessizce "artık fark yok" denmez).
  sonuc = null;
  try { await supabaseTabloEsitle("uretim", []); sonuc = "geçti"; } catch (e) { sonuc = e.topluSilmeEngeli ? "engel" : "başka"; }
  bekle("ikinci deneme de engellendi (bellek geri alınmış)", sonuc, "engel");

  // 3) Açık izinle geçer
  await supabaseTabloEsitle("uretim", [], { topluSilmeIzni: true });
  bekle("izinle DELETE gitti", silmeler("uretim") >= 1, true);

  // 4) Küçük silme takılmaz
  istekler.length = 0;
  tabloBaslangicTam("uretim", otuz);
  surumleriYukle("uretim", otuz.map((u) => ({ id: u.id, surum: 1 })));
  await supabaseTabloEsitle("uretim", otuz.slice(3));
  bekle("30'dan 3 silme geçti", silmeler("uretim"), 1);

  // 5) Alt tablo: 40 hareketin hepsi listeden düşmüş
  istekler.length = 0;
  const hareketler = new Array(40).fill(0).map((_, i) => ({ id: `h${i}`, tarih: "2026-10-01", tip: "Giriş", renk: "Siyah", beden: "41", miktar: 1, fisNo: `F${i}` }));
  const deri = { id: "d1", ad: "Deri", kategori: "Hammadde", birim: "ds", olcuTipi: "Serbest", variants: [{ renk: "Siyah", beden: "41", miktar: 40 }], hareketler, recete: [] };
  tabloBaslangicTam("urunler", [deri]);
  surumleriYukle("urunler", [{ id: "d1", surum: 1 }]);
  sonuc = null;
  try { await supabaseTabloEsitle("urunler", [{ ...deri, hareketler: [], variants: [{ renk: "Siyah", beden: "41", miktar: 0 }] }]); sonuc = "geçti"; }
  catch (e) { sonuc = e.topluSilmeEngeli ? "engel" : `başka hata: ${e.message}`; }
  bekle("40/40 stok hareketi silmesi engellendi", sonuc, "engel");
  bekle("ürün PATCH'i bile gitmedi (varyant 0'a ezilmedi)", veriIstekleri().length, 0);

  // 5b) RENK ADI DEĞİŞİMİ (v1.725.0): varyantlar bileşik anahtarlı — 40 varyantın rengi yeniden adlandırılınca 40 "silinen"
  //     + 40 "eklenen" çıkar; ürün başına net kayıp 0 → geçer (izin gerekmez). Ürünün varyantları yerine bir şey gelmeden
  //     giderse net kayıp 40 → engel. Bir ürünün kaybını başka ürünün artışı örtmez.
  const kirk = new Array(40).fill(0).map((_, i) => ({ renk: "Siyah", beden: String(36 + (i % 10)) + (i >= 10 ? `-${Math.floor(i / 10)}` : ""), miktar: 1 }));
  const bot = { id: "b1", ad: "Bot", kategori: "Mamul", birim: "çift", variants: kirk, hareketler: [], recete: [] };
  const terlik = { id: "t1", ad: "Terlik", kategori: "Mamul", birim: "çift", variants: [{ renk: "Mavi", beden: "40", miktar: 2 }], hareketler: [], recete: [] };
  const tabanKur = () => { tabloBaslangicTam("urunler", [bot, terlik]); surumleriYukle("urunler", [{ id: "b1", surum: 1 }, { id: "t1", surum: 1 }]); };
  tabanKur(); istekler.length = 0; sonuc = null;
  try { await supabaseTabloEsitle("urunler", [{ ...bot, variants: kirk.map((v) => ({ ...v, renk: "1001 - Siyah" })) }, terlik]); sonuc = "geçti"; }
  catch (e) { sonuc = e.topluSilmeEngeli ? "engel" : `başka hata: ${e.message}`; }
  bekle("40 varyantın rengi değişti → geçti (net kayıp 0)", sonuc, "geçti");
  bekle("eski adlı varyantlar silindi, yenileri yazıldı", [silmeler("varyantlar") > 0, veriIstekleri().some((r) => r.yontem === "POST" && r.yol.startsWith("varyantlar") && /1001 - Siyah/.test(r.govde))], [true, true]);
  tabanKur(); istekler.length = 0; sonuc = null;
  try { await supabaseTabloEsitle("urunler", [{ ...bot, variants: [] }, terlik]); sonuc = "geçti"; }
  catch (e) { sonuc = e.topluSilmeEngeli ? "engel" : `başka hata: ${e.message}`; }
  bekle("Bot'un 40 varyantı yerine bir şey gelmeden gitti → engel", sonuc, "engel");
  tabanKur(); istekler.length = 0; sonuc = null;
  const terlikYeni = { ...terlik, variants: new Array(40).fill(0).map((_, i) => ({ renk: "Mavi", beden: `x${i}`, miktar: 1 })) };
  try { await supabaseTabloEsitle("urunler", [{ ...bot, variants: [] }, terlikYeni]); sonuc = "geçti"; }
  catch (e) { sonuc = e.topluSilmeEngeli ? "engel" : `başka hata: ${e.message}`; }
  bekle("Bot'un kaybını Terlik'in 40 yeni satırı örtmez → engel", sonuc, "engel");

  // 6) Yedek geri yüklemenin silecekleri
  const bugun = { stok: [deri], siparisler: [], uretim: otuz, cariler: [], stokRezervasyonlari: [], onaylar: [] };
  const eskiYedek = { stok: [{ ...deri, hareketler: [], variants: [] }], siparisler: [], uretim: [], cariler: [] };
  const oz = yedekSilinecekleri(bugun, eskiYedek);
  bekle("yedek: üretim 30 ve hareket 40 silinecek diye yazar", oz.satirlar, [
    "Stok hareketi: bugün 40, yedekte 0 (40 eksik)",
    "Ürün varyantı: bugün 1, yedekte 0 (1 eksik)",
    "Üretim: 30 kayıt silinecek (bugün 30, yedekte 0)",
  ]);
  bekle("kilidi aşanlar: hareket ve üretim (varyant 1 değil)", oz.kilitliSatirlar.length, 2);
  bekle("güncel yedek: silinecek yok", yedekSilinecekleri(bugun, { ...bugun }), { satirlar: [], kilitliSatirlar: [] });


  // 7) YAZMA SONRASI DOĞRULAMA (v1.714.0): köprü yokken HEAD gitmez; köprü varken bulutta eksik → bildirim + günlük;
  //    fazla → sessiz; okunamadı → sessiz.
  bekle("saf: yalnız eksik olanlar", yazmaDogrulamaEksikleri([{ tablo: "a", beklenen: 5, bulut: 3 }, { tablo: "b", beklenen: 5, bulut: 9 }, { tablo: "c", beklenen: 5, bulut: null }]),
    [{ tablo: "a", beklenen: 5, bulut: 3, eksik: 2 }]);
  istekler.length = 0;
  tabloBaslangicTam("uretim", otuz.slice(0, 29));
  await supabaseTabloEsitle("uretim", otuz);   // 1 eklenen
  bekle("köprü yokken HEAD gitmez", istekler.filter((r) => r.yontem === "HEAD").length, 0);
  const bildirimler = [];
  global.window.__yazmaDogrulamaBildir = (tablo, eksikler) => bildirimler.push({ tablo, eksikler });
  bulutSayisi.uretim = 30; bulutSayisi.uretim_atamalari = 0;
  istekler.length = 0;
  tabloBaslangicTam("uretim", otuz.slice(0, 29));
  await supabaseTabloEsitle("uretim", otuz);
  bekle("köprü varken üretim + iş ataması sayıldı", istekler.filter((r) => r.yontem === "HEAD").map((r) => r.yol.split("?")[0]).sort(), ["uretim", "uretim_atamalari"]);
  bekle("bulut = elde → bildirim yok", bildirimler.length, 0);
  bulutSayisi.uretim = 27;
  tabloBaslangicTam("uretim", otuz.slice(0, 29));
  await supabaseTabloEsitle("uretim", otuz);
  bekle("bulutta 3 eksik → bildirim", bildirimler, [{ tablo: "uretim", eksikler: [{ tablo: "uretim", beklenen: 30, bulut: 27, eksik: 3 }] }]);
  bekle("günlüğe YAZMA DOĞRULAMA düştü", gunlukKayitlari().some((g) => /YAZMA DOĞRULAMA: uretim bulutta 3 eksik/.test(g)), true);
  bildirimler.length = 0;
  bulutSayisi.uretim = 45;
  tabloBaslangicTam("uretim", otuz.slice(0, 29));
  await supabaseTabloEsitle("uretim", otuz);
  bekle("bulutta fazla → sessiz (başka cihaz eklemiş olabilir)", bildirimler.length, 0);
  delete bulutSayisi.uretim;
  tabloBaslangicTam("uretim", otuz.slice(0, 29));
  await supabaseTabloEsitle("uretim", otuz);
  bekle("sayı okunamadı → sessiz", bildirimler.length, 0);
  tabloBaslangicTam("uretim", otuz);
  istekler.length = 0;
  await supabaseTabloEsitle("uretim", otuz);
  bekle("değişiklik yoksa doğrulama yok", istekler.filter((r) => r.yontem === "HEAD").length, 0);
  delete global.window.__yazmaDogrulamaBildir;
  if (hata) { console.log("BİRİM TESTİ HATA: toplu silme kilidi"); process.exit(1); }
  console.log("birim-toplu-silme-kilidi: tamam");
})().catch((e) => { console.error(e); process.exit(1); });
