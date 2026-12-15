// BİRİM TESTİ — ÖN KAYIT (D1), İÇERİK ÖZÜ (D2), TESLİM KAPISI (D3a) ve ÜRETİM DURUMU (M) — v1.744.172, src/025 + 040 + 078 + 079; 171.
// Kullanıcı (5 Aralık): "İşlem, ilk ağ isteğinden önce kalıcı bekleyen deftere yazılsın. Tarayıcı kapanıp açılınca eksik parçalar aynı işlem
// kimliğiyle tamamlansın. Aynı kayda yeni değişiklik eklenmesi, önceki yazmanın kimliğiyle 'zaten gönderildi' sayılmasın. … Başarı ölçütü:
// kapanma, yanıt kaybı ve yeniden açılış sonrasında bütün kayıtlar tutarlı; çift kayıt yok; başka cihazın değişikliği korunuyor."
//
// ÖNCE / SONRA: aynı dosya eski derlemeye karşı da koşar — `ERP_CJS=<eski ağaç>/test/erp.cjs node birim-on-kayit.js`. Eski derlemede
// olmayan saf yardımcıların sınamaları "yok (önce)" yazar; davranış sınamaları (A–E) iki derlemede de aynı adımlarla koşar.
//   A · KAPANIŞ (D1, kesinti K): ana satır PATCH'i sunucuda, alt kayıt (stok hareketi) isteği yanıtsız asılı → sekme kapanır (hata işleyicisi
//       çalışmaz). Açılış: defterde kayıt varsa yerel hâl gönderilir (090 "yerel kazanır"), yoksa bulut esas alınır. Beklenen: hareket
//       sunucuda TAM BİR KEZ; defter ve yazım kaydı boş; çakışma yok.
//   B · BAŞARILI PATCH + DÜŞEN ALT KAYIT + BAŞKA CİHAZ + YENİLEME (inceleme bulgusu 2): başka cihazın değişikliği ezilmemeli (kayıt incelemeye).
//   C · YANITI KAYBOLAN YAZMA + AYNI KAYDA YENİ DEĞİŞİKLİK (inceleme bulgusu 1, D2): yeni değişiklik sunucuya gitmeli.
//   D · YENİ KAYIT (POST) + KAPANIŞ: açılışta kendi POST'umuz tanınır, alt kayıt bir kez gider.
//   E · İKİ KAYIT, BİRİ GERÇEK ÇAKIŞMA: çakışmayanın ön kaydı kalır (sonraki yazmada tamamlanır), çakışanınki geri alınır (ezme yok).
//   F · Saf: yazimOzu, farktanCikar, fisKesYoklamaSonucu, teslimAnaSatiriniUygula.
//   E2 · E'nin aynısı, sayfa açık: 100 yoklama birleştirmesinin adımları — tablo kilitlenmez, kalan bir kez tamamlanır (inceleme 2. tur A).
//   G · TEK KAYIT GERÇEK ÇAKIŞMA (bağımsız inceleme 1, kritik): defterde BOŞ girdi kalmaz, uçuş işareti yok → açılışta yerel kazanmaz,
//       başka cihazın değişikliği ezilmez; sonraki yazma tablo kilitlenmeden gider.
//   H · DÜŞEN YAZMA (eksik yükleme kilidi dahil — inceleme 3): uçuş işareti kalkar; açılışta "yerel kazanır" kararı yalnız 040 `tabloYaz`ın.
//   I · 1.744.165'TEN KALAN ÖZSÜZ YAZIM KAYDI + YENİ DEĞİŞİKLİK (inceleme 6): "kendi yazmamız" sayılıp yeni değişiklik sessizce kaybolmaz.
// Uçuş işareti (025 `ucustakiTablolar`) eski derlemede yok: A/D/E'de "kapanışta işaretli" maddeleri yalnız yeni derlemede koşar.
const path = require("path");
const ERP = process.env.ERP_CJS ? path.resolve(process.env.ERP_CJS) : path.join(__dirname, "erp.cjs");
const bellek = {};
global.window = global.window || {};
global.window.localStorage = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
global.window.__supabaseYenidenDenemeMs = [0, 0, 0];

// SAHTE SUNUCU: urunler satırları (tam satır), stok_hareketleri (kimliğe göre; her POST'ta sayılır). PATCH sürüm koşullu, POST birleştirir.
const sunucu = { urunler: new Map(), hareket: new Map(), hareketPost: new Map() };
const istekler = [];
let kayip = 0;      // sıradaki urunler PATCH'i işlenir, yanıtı kopar
let dusur = 0;      // sıradaki N urunler PATCH'i ağda düşer (işlenmez)
let altAsili = false;   // stok_hareketleri POST'u asılı kalır (sunucuya ulaşmaz, yanıt hiç dönmez)
let altDusur = 0;   // sıradaki N stok_hareketleri POST'u düşer
const yanit = (j) => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => j, text: async () => JSON.stringify(j) });
global.fetch = async (url, sec = {}) => {
  // M7-0a (7-0a yazma koruması) bu sahte sunucuda KURULU DEĞİL — bugünkü canlı gibi işlev yok → 404 PGRST202; istemci bir kez dener,
  // sonra eski PATCH / POST yoluna düşer. Deneme isteği sayılmaz (sınamaların istek sayımları bugünkü yolu ölçer).
  if (String(url).includes("/rpc/korumali_yaz")) return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({ code: "PGRST202" }), text: async () => '{"code":"PGRST202","message":"Could not find the function public.korumali_yaz"}' };
  const yol = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, ""));
  const yontem = sec.method || "GET";
  const govde = sec.body ? JSON.parse(sec.body) : null;
  istekler.push({ yontem, yol, govde });
  if (/^stok_hareketleri/.test(yol) && yontem === "POST") {
    if (altAsili) return new Promise(() => {});
    if (altDusur > 0) { altDusur--; throw new TypeError("Failed to fetch"); }
    (govde || []).forEach((h) => { sunucu.hareket.set(h.id, h); sunucu.hareketPost.set(h.id, (sunucu.hareketPost.get(h.id) || 0) + 1); });
    return yanit(null);
  }
  if (/^urunler(\?|$)/.test(yol) && yontem === "POST") {
    (govde || []).forEach((r) => sunucu.urunler.set(r.id, { ...(sunucu.urunler.get(r.id) || {}), ...r }));
    return yanit(null);
  }
  const m = yol.match(/^urunler\?id=eq\.([^&]+)(?:&surum=eq\.(\d+))?/);
  if (m && yontem === "PATCH") {
    if (dusur > 0) { dusur--; throw new TypeError("Failed to fetch"); }
    const id = m[1].replace(/^"|"$/g, "");
    const satir = sunucu.urunler.get(id);
    if (!satir || String(satir.surum) !== m[2]) return yanit([]);
    sunucu.urunler.set(id, { ...satir, ...govde });
    if (kayip > 0) { kayip--; throw new TypeError("Failed to fetch"); }
    return yanit([{ id }]);
  }
  if (m && yontem === "GET") {
    const id = m[1].replace(/^"|"$/g, "");
    const s = sunucu.urunler.get(id);
    return yanit(s ? [{ id, surum: s.surum, ek: s.ek || {} }] : []);
  }
  return yanit([]);
};

// Modül = bir tarayıcı oturumu. `ac()` taze bir oturum açar (bellek içi fark tabanı / sürüm haritası sıfır; localStorage kalıcı).
let E;
const ac = () => { delete require.cache[ERP]; E = require(ERP); E.yazmaOturumuAyarla("acik"); return E; };
const yeni = (ad) => typeof E[ad] === "function";

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const derin = (x) => JSON.parse(JSON.stringify(x));
const urun = (id, ad, hareketler) => ({ id, ad, kategori: "Mamul", variants: [], hareketler: hareketler || [] });
const hareket = (id) => ({ id, renk: "Siyah", beden: "40", miktar: 1, kaynak: "Üretim", tarih: "2026-12-05T10:00:00.000Z", fisNo: "ÜRT-1" });
const tik = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const temizle = () => { for (const k of Object.keys(bellek)) delete bellek[k]; };
const defter = () => E.bekleyenKayitlariOku().urunler || null;
const yazim = () => (E.yazimKayitlariOku().urunler || null);
// AÇILIŞ (090 özeti): bulut okunur, sürümler yüklenir (bekleyen kaydın beklenen sürümü geri konur), fark tabanı buluttan kurulur ve
// defterdeki kayıtlar tabandan düşer. Ekran: defterdeki kayıt YEREL hâliyle, öteki bulut hâliyle.
const acilis = (bulutKayitlar, yerelKayitlar) => {
  ac();
  const d = E.bekleyenKayitlariOku().urunler;
  E.surumleriYukle("urunler", bulutKayitlar.map((k) => ({ id: k.id, surum: sunucu.urunler.get(k.id).surum })));
  E.tabloBaslangicTam("urunler", derin(bulutKayitlar));
  E.bekleyenKayitlariTabanaUygula("urunler");
  return bulutKayitlar.map((b) => (d && d.ana && d.ana[b.id] === "yaz" ? (yerelKayitlar.find((y) => y.id === b.id) || b) : b));
};

(async () => {
  console.log(`Derleme: ${path.relative(process.cwd(), ERP)} (sürüm ${ac().SURUM || "?"})`);

  console.log("A) Ana satır yazıldı, alt kayıt asılı, sekme kapandı → açılışta bir kez tamamlanır");
  temizle(); istekler.length = 0;
  sunucu.urunler.set("u1", { id: "u1", ad: "Bot", surum: 2, ek: {} });
  E.surumleriYukle("urunler", [{ id: "u1", surum: 2 }]);
  E.tabloBaslangicTam("urunler", [urun("u1", "Bot")]);
  const yerelA = urun("u1", "Bot", [hareket("h-1")]);
  altAsili = true;
  E.supabaseTabloEsitle("urunler", [yerelA]);   // beklenmez: sekme kapanacak
  for (let i = 0; i < 50 && !istekler.some((r) => /^stok_hareketleri/.test(r.yol)); i++) await tik();
  bekle("kapanış anında: ana satır sunucuda (sürüm 3), hareket sunucuda yok", [sunucu.urunler.get("u1").surum, sunucu.hareket.has("h-1")], [3, false]);
  const dA = defter();
  bekle("kapanış anında: kayıt ve hareketi bekleyen defterde (ön kayıt)", [!!(dA && dA.ana.u1 === "yaz"), !!(dA && dA.cocuk && dA.cocuk.stok_hareketleri && dA.cocuk.stok_hareketleri["h-1"])], [true, true]);
  bekle("kapanış anında: yazım kaydı beklenen sürüm 2 ile duruyor", (yazim() || {}).u1 ? yazim().u1.beklenen : null, 2);
  if (yeni("ucustakiTablolar")) bekle("kapanış anında: tablo uçuşta işaretli (090 açılışta yerel kazandırır)", !!E.ucustakiTablolar().urunler, true);
  altAsili = false;   // "kapanış": askıdaki istek hiç sunucuya varmadı; oturum ölür
  istekler.length = 0;
  const ekranA = acilis([urun("u1", "Bot")], [yerelA]);
  let sonuc = await E.supabaseTabloEsitle("urunler", ekranA);
  bekle("açılış: çakışma yok, hareket sunucuda TAM BİR KEZ", [!!(sonuc && sonuc.__cakisma), sunucu.hareketPost.get("h-1") || 0], [false, 1]);
  bekle("açılış: ana satır yeniden yazılmadı (sürüm 3 — kendi yazmamız tanındı)", sunucu.urunler.get("u1").surum, 3);
  bekle("açılış: defter ve yazım kaydı boş", [defter(), yazim()], [null, null]);
  if (yeni("ucustakiTablolar")) bekle("açılış: uçuş işareti kalktı", !!E.ucustakiTablolar().urunler, false);
  istekler.length = 0;
  sonuc = await E.supabaseTabloEsitle("urunler", ekranA);
  bekle("ikinci yazma hiçbir şey göndermez (çift kayıt yok)", [istekler.filter((r) => r.yontem !== "GET").length, sunucu.hareketPost.get("h-1") || 0], [0, 1]);

  console.log("B) PATCH başarılı, alt kayıt düştü, başka cihaz yazdı, sayfa yenilendi → başka cihazın değişikliği ezilmez");
  temizle(); ac(); istekler.length = 0;
  sunucu.urunler.set("u2", { id: "u2", ad: "Sandalet", surum: 5, ek: {} });
  E.surumleriYukle("urunler", [{ id: "u2", surum: 5 }]);
  E.tabloBaslangicTam("urunler", [urun("u2", "Sandalet")]);
  const yerelB = urun("u2", "Sandalet A", [hareket("h-2")]);
  altDusur = 4;   // ilk istek + 030'un üç yeniden denemesi
  let dustu = false;
  try { await E.supabaseTabloEsitle("urunler", [yerelB]); } catch (e) { dustu = true; }
  bekle("ilk deneme: ana satır sunucuda (6), hareket düştü", [dustu, sunucu.urunler.get("u2").surum, sunucu.hareket.has("h-2")], [true, 6, false]);
  sunucu.urunler.set("u2", { ...sunucu.urunler.get("u2"), ad: "Sandalet B (başka cihaz)", surum: 7, ek: { __yz: "yz-baska-cihaz" } });
  const ekranB = acilis([urun("u2", "Sandalet B (başka cihaz)")], [yerelB]);
  let hataB = null;
  try { sonuc = await E.supabaseTabloEsitle("urunler", ekranB); } catch (e) { hataB = e; }
  bekle("yenileme sonrası: başka cihazın adı korunur (üzerine yazılmadı)", sunucu.urunler.get("u2").ad, "Sandalet B (başka cihaz)");
  bekle("yenileme sonrası: sonuç görünür (kalıcı ret SURUM → inceleme), sessiz başarı değil",
    hataB ? [hataB.kaliciRet === true, hataB.kod, hataB.satirId] : ["başarı", !!(sonuc && sonuc.__cakisma)], [true, "SURUM", "u2"]);

  console.log("C) Yanıtı kaybolan yazma (aynı kimlik sunucuda) + aynı kayda yeni değişiklik → yeni değişiklik gönderilir");
  temizle(); ac(); istekler.length = 0;
  sunucu.urunler.set("u3", { id: "u3", ad: "Terlik", surum: 1, ek: {} });
  E.surumleriYukle("urunler", [{ id: "u3", surum: 1 }]);
  E.tabloBaslangicTam("urunler", [urun("u3", "Terlik")]);
  kayip = 1; dusur = 3;
  try { await E.supabaseTabloEsitle("urunler", [urun("u3", "Terlik T1")]); } catch (e) { /* bağlantı yok: bekleyen defter */ }
  bekle("ilk yazma: sunucuda T1 (sürüm 2), istemci yanıtı alamadı", [sunucu.urunler.get("u3").ad, sunucu.urunler.get("u3").surum], ["Terlik T1", 2]);
  istekler.length = 0;
  sonuc = await E.supabaseTabloEsitle("urunler", [urun("u3", "Terlik T2")]);
  bekle("ikinci yazma (yeni değişiklik T2): sunucuda T2, çakışma yok", [sunucu.urunler.get("u3").ad, !!(sonuc && sonuc.__cakisma)], ["Terlik T2", false]);
  bekle("defter ve yazım kaydı boş", [defter(), yazim()], [null, null]);

  console.log("D) Yeni kayıt (POST) + alt kayıt asılı + kapanış → açılışta kendi POST'umuz tanınır, alt kayıt bir kez");
  temizle(); ac(); istekler.length = 0;
  E.tabloBaslangicTam("urunler", []);
  const yerelD = urun("n1", "Yeni Bot", [hareket("h-4")]);
  altAsili = true;
  E.supabaseTabloEsitle("urunler", [yerelD]);
  for (let i = 0; i < 50 && !istekler.some((r) => /^stok_hareketleri/.test(r.yol)); i++) await tik();
  bekle("kapanış anında: kayıt sunucuda (sürüm 1), hareket yok", [sunucu.urunler.has("n1") && sunucu.urunler.get("n1").surum, sunucu.hareket.has("h-4")], [1, false]);
  altAsili = false;
  istekler.length = 0;
  const ekranD = acilis([urun("n1", "Yeni Bot")], [yerelD]);
  let hataD = null;
  try { sonuc = await E.supabaseTabloEsitle("urunler", ekranD); } catch (e) { hataD = e; }
  bekle("açılış: hata / çakışma yok, hareket TAM BİR KEZ, kayıt sürüm 1 (yeniden yazılmadı)",
    [hataD ? String(hataD.message).slice(0, 60) : null, !!(sonuc && sonuc.__cakisma), sunucu.hareketPost.get("h-4") || 0, sunucu.urunler.get("n1").surum], [null, false, 1, 1]);
  bekle("açılış: defter ve yazım kaydı boş", [defter(), yazim()], [null, null]);

  console.log("E) İki kayıt, biri gerçek çakışma → çakışmayanın ön kaydı kalır ve tamamlanır, çakışanınki geri alınır");
  temizle(); ac(); istekler.length = 0;
  sunucu.urunler.set("u5", { id: "u5", ad: "Beş", surum: 1, ek: {} });
  sunucu.urunler.set("u6", { id: "u6", ad: "Altı (başka cihaz)", surum: 2, ek: { __yz: "yz-baska" } });
  E.surumleriYukle("urunler", [{ id: "u5", surum: 1 }, { id: "u6", surum: 1 }]);
  E.tabloBaslangicTam("urunler", [urun("u5", "Beş"), urun("u6", "Altı")]);
  const yerelE = [urun("u5", "Beş", [hareket("h-5")]), urun("u6", "Altı", [hareket("h-6")])];
  sonuc = await E.supabaseTabloEsitle("urunler", yerelE);
  const dE = defter();
  bekle("çakışma bildirildi; hiçbir hareket gitmedi; u6 ezilmedi", [!!(sonuc && sonuc.__cakisma), sunucu.hareket.has("h-5"), sunucu.hareket.has("h-6"), sunucu.urunler.get("u6").ad],
    [true, false, false, "Altı (başka cihaz)"]);
  bekle("defterde yalnız çakışmayan u5 (ana satırı yazıldı, hareketi bekliyor)", dE ? [Object.keys(dE.ana || {}), Object.keys((dE.cocuk || {}).stok_hareketleri || {})] : null, [["u5"], ["h-5"]]);
  bekle("yazım kaydı yalnız u5 (beklenen 1)", yazim() ? [Object.keys(yazim()), yazim().u5 && yazim().u5.beklenen] : null, [["u5"], 1]);
  if (yeni("ucustakiTablolar")) bekle("uçuş işareti duruyor (gönderilecek u5 kaldı — kapanırsa açılışta tamamlanır)", !!E.ucustakiTablolar().urunler, true);
  const ekranE = acilis([urun("u5", "Beş"), urun("u6", "Altı (başka cihaz)")], yerelE);
  sonuc = await E.supabaseTabloEsitle("urunler", ekranE);
  bekle("açılış: u5 hareketi bir kez gitti; u6 bulut hâlinde, ezilmedi; defter boş",
    [sunucu.hareketPost.get("h-5") || 0, sunucu.hareket.has("h-6"), sunucu.urunler.get("u6").ad, !!(sonuc && sonuc.__cakisma), defter()], [1, false, "Altı (başka cihaz)", false, null]);

  console.log("E2) Aynı durum, sayfa AÇIK kalır: yoklama birleştirmesi (100 `yalnizKayitDefteri`) → tablo kilitlenmez");
  // 100'ün adımları: defterdekiler yerelden, gerisi buluttan (yereliBulutlaBirlestir); taban buluttan, defterdekiler tabandan düşer
  // (tabloBaslangicBekleyen); sürümler buluttan, defterdekilerin beklenen sürümü geri (surumleriYukle → bekleyenSurumleriUygula).
  if (yeni("ucustakiTablolar")) {
    temizle(); ac(); istekler.length = 0;
    sunucu.urunler.set("u5", { id: "u5", ad: "Beş", surum: 1, ek: {} });
    sunucu.urunler.set("u6", { id: "u6", ad: "Altı (başka cihaz)", surum: 2, ek: { __yz: "yz-baska" } });
    sunucu.hareket.delete("h-5"); sunucu.hareketPost.delete("h-5"); sunucu.hareket.delete("h-6");
    E.surumleriYukle("urunler", [{ id: "u5", surum: 1 }, { id: "u6", surum: 1 }]);
    E.tabloBaslangicTam("urunler", [urun("u5", "Beş"), urun("u6", "Altı")]);
    const yerelE2 = [urun("u5", "Beş", [hareket("h-5")]), urun("u6", "Altı", [hareket("h-6")])];
    sonuc = await E.supabaseTabloEsitle("urunler", yerelE2);
    bekle("çakışma (u6), u5 ana satırı yazıldı (sürüm 2), hareket yok", [!!(sonuc && sonuc.__cakisma), sunucu.urunler.get("u5").surum, sunucu.hareket.has("h-5")], [true, 2, false]);
    const bulutE2 = [urun("u5", "Beş"), urun("u6", "Altı (başka cihaz)")];
    const ekranE2 = E.yereliBulutlaBirlestir(yerelE2, bulutE2, "urunler");
    E.tabloBaslangicBekleyen("urunler", derin(bulutE2), ekranE2);
    E.surumleriYukle("urunler", [{ id: "u5", surum: sunucu.urunler.get("u5").surum }, { id: "u6", surum: sunucu.urunler.get("u6").surum }]);
    bekle("yoklama: ekranda u5 yerel (hareketiyle), u6 bulut hâlinde", [ekranE2.find((k) => k.id === "u5").hareketler.length, ekranE2.find((k) => k.id === "u6").ad], [1, "Altı (başka cihaz)"]);
    sonuc = await E.supabaseTabloEsitle("urunler", ekranE2);
    bekle("sonraki yazma: çakışma yok, u5 hareketi TAM BİR KEZ, u6 ezilmedi, defter ve işaret boş",
      [!!(sonuc && sonuc.__cakisma), sunucu.hareketPost.get("h-5") || 0, sunucu.hareket.has("h-6"), sunucu.urunler.get("u6").ad, defter(), !!E.ucustakiTablolar().urunler],
      [false, 1, false, "Altı (başka cihaz)", null, false]);
  } else console.log("  – yoklama birleştirmesi yok (önce)");

  console.log("G) Tek kayıt gerçek çakışma → defterde boş girdi kalmaz, açılışta yerel kazanmaz, başka cihaz korunur");
  temizle(); ac(); istekler.length = 0;
  sunucu.urunler.set("u8", { id: "u8", ad: "Sekiz (başka cihaz)", surum: 4, ek: { __yz: "yz-baska8" } });
  E.surumleriYukle("urunler", [{ id: "u8", surum: 3 }]);
  E.tabloBaslangicTam("urunler", [urun("u8", "Sekiz")]);
  const yerelG = [urun("u8", "Sekiz A", [hareket("h-8")])];
  sonuc = await E.supabaseTabloEsitle("urunler", yerelG);
  bekle("çakışma bildirildi, hareket gitmedi, başka cihazın adı duruyor", [!!(sonuc && sonuc.__cakisma), sunucu.hareket.has("h-8"), sunucu.urunler.get("u8").ad],
    [true, false, "Sekiz (başka cihaz)"]);
  bekle("defterde urunler girdisi YOK (boş girdi tabloyu kilitler, yenilemede yerel kazandırırdı)", defter(), null);
  bekle("uçuş işareti yok", yeni("ucustakiTablolar") ? !!E.ucustakiTablolar().urunler : "yok (önce)", yeni("ucustakiTablolar") ? false : "yok (önce)");
  // Yenileme (090): defter / işaret yoksa bulut esas — ekranda u8 bulut hâliyle; ardından başka bir değişiklik yazılır, u8 ezilmez.
  const ekranG = acilis([urun("u8", "Sekiz (başka cihaz)")], yerelG);
  bekle("yenileme: ekranda u8 bulut hâlinde (yerel bayat hâl kazanmadı)", ekranG[0].ad, "Sekiz (başka cihaz)");
  sonuc = await E.supabaseTabloEsitle("urunler", [{ ...ekranG[0], kategori: "Mamul2" }]);
  bekle("sonraki yazma: çakışma yok, başka cihazın adı korundu", [!!(sonuc && sonuc.__cakisma), sunucu.urunler.get("u8").ad], [false, "Sekiz (başka cihaz)"]);

  console.log("H) Düşen yazma → uçuş işareti kalkar (açılış kararı 040 tabloYaz'ın)");
  temizle(); ac(); istekler.length = 0;
  sunucu.urunler.set("u9", { id: "u9", ad: "Dokuz", surum: 1, ek: {} });
  E.surumleriYukle("urunler", [{ id: "u9", surum: 1 }]);
  E.tabloBaslangicTam("urunler", [urun("u9", "Dokuz")]);
  dusur = 4;
  let dustuH = false;
  try { await E.supabaseTabloEsitle("urunler", [urun("u9", "Dokuz H")]); } catch (e) { dustuH = true; }
  bekle("yazma düştü; kayıt defterde (Jut); uçuş işareti yok", [dustuH, !!(defter() && defter().ana.u9 === "yaz"),
    yeni("ucustakiTablolar") ? !!E.ucustakiTablolar().urunler : "yok (önce)"], [true, true, yeni("ucustakiTablolar") ? false : "yok (önce)"]);
  dusur = 0;

  console.log("I) 1.744.165'ten kalan özsüz yazım kaydı + aynı kayda yeni değişiklik → sessiz kayıp yok");
  temizle(); ac(); istekler.length = 0;
  // Eski sürüm: "Yedi T1" PATCH'i (kimlik yz-eski, beklenen 1) sunucuya işlendi, yanıt kayboldu; yazım kaydında öz yok. Açılışta kayda yeni
  // değişiklik (T2) eklendi.
  sunucu.urunler.set("u7", { id: "u7", ad: "Yedi T1", surum: 2, ek: { __yz: "yz-eski" } });
  bellek["bekleyen:yazim"] = JSON.stringify({ urunler: { u7: { beklenen: 1, yz: "yz-eski", zaman: 1 } } });
  bellek["bekleyen:kayitlar"] = JSON.stringify({ urunler: { ana: { u7: "yaz" }, cocuk: {} } });
  const ekranI = acilis([urun("u7", "Yedi T1")], [urun("u7", "Yedi T2")]);
  let hataI = null;
  try { sonuc = await E.supabaseTabloEsitle("urunler", ekranI); } catch (e) { hataI = e; }
  const gitti = sunucu.urunler.get("u7").ad === "Yedi T2";
  const gorunur = !!(hataI && hataI.kaliciRet) || !!(sonuc && sonuc.__cakisma);
  bekle("T2 ya sunucuda ya da sonuç görünür (inceleme / çakışma) — sessiz başarı değil", gitti || gorunur, true);
  bekle("sessiz kayıp yok: başarı dönüp sunucuda T1 kalmadı", !gitti && !gorunur, false);

  console.log("F) Saf yardımcılar");
  if (yeni("yazimOzu")) {
    const a = E.yazimOzu({ id: "x", ad: "A", surum: 3, ek: { __yz: "yz-1", kdv: 10, b: { y: 1, x: 2 } } });
    bekle("yazimOzu: sürüm, yazım kimliği ve anahtar sırası özü değiştirmez", a, E.yazimOzu({ ek: { b: { x: 2, y: 1 }, kdv: 10, __yz: "yz-2" }, ad: "A", id: "x", surum: 9 }));
    bekle("yazimOzu: içerik değişince öz değişir", a === E.yazimOzu({ id: "x", ad: "B", surum: 3, ek: { kdv: 10, b: { y: 1, x: 2 } } }), false);
  } else console.log("  – yazimOzu yok (önce)");
  if (yeni("farktanCikar")) {
    const f = E.farktanCikar("urunler", { eklenen: [{ id: "a" }], guncellenen: [{ id: "b" }], silinen: ["c"], silinenKayitlar: [] },
      [{ cocuk: { tablo: "stok_hareketleri" }, cFark: { eklenen: [{ id: "h1", urun_id: "b" }, { id: "h2", urun_id: "a" }], guncellenen: [], silinen: [], silinenKayitlar: [] } }], new Set(["b"]));
    bekle("farktanCikar: çakışan kayıt ve alt kayıtları çıkar", [f.fark.guncellenen.length, f.fark.eklenen.length, f.cocukFarklari[0].cFark.eklenen.map((h) => h.id)], [0, 1, ["h2"]]);
  } else console.log("  – farktanCikar yok (önce)");
  if (yeni("fisKesYoklamaSonucu")) {
    const y = E.fisKesYoklamaSonucu;
    bekle("fisKesYoklamaSonucu: 22023 (işlev var, kimliksiz istek) → geçer", y(new Error('Supabase 400: {"code":"22023","message":"İstek kimliği yok"}')), null);
    bekle("fisKesYoklamaSonucu: 200 → geçer", y(null), null);
    const yok = y(new Error('Supabase 404: {"code":"PGRST202","message":"Could not find the function public.fis_kes(p)"}'));
    const yetki = y(new Error("Buluta yazma yetkisi yok — … Ham hata: 403 42501"));
    const ag = Object.assign(new Error("Failed to fetch"), { agHatasi: true });
    bekle("fisKesYoklamaSonucu: işlev yok / yetki yok / bağlantı yok → durur, neden ayrı", [/bulunamadı/.test(yok), /yetki/.test(yetki), /bağlantı/.test(y(ag))], [true, true, true]);
  } else console.log("  – fisKesYoklamaSonucu yok (önce)");
  if (yeni("teslimAnaSatiriniUygula")) {
    const T = E.teslimAnaSatiriniUygula;
    const kayit = { id: "k1", asama: "Kesim", stogaEklendiMi: false, bedenMiktarlari: [{ beden: "40", miktar: 10 }], not: "B cihazı notu",
      prosesIlerleme: [{ proses: "Kesim", tamamlandiMi: false, atamalar: [{ id: "a1", miktar: 10, tamamlandiMi: true, tamamlanmaTarihi: "2026-12-05T10:00:00Z" }] }] };
    const t = T(kayit, { prosesAdi: "Kesim", atamaId: "a1", bolumTahakkuku: null });
    bekle("tek adım, atama tamam → adım tamam, Tamamlandı, stoğa eklendi; başka cihazın alanı korunur",
      [t.prosesIlerleme[0].tamamlandiMi, t.asama, t.stogaEklendiMi, t.not], [true, "Tamamlandı", true, "B cihazı notu"]);
    bekle("zaten uygulanmışsa aynı nesne (ikinci kez yazılmaz)", T(t, { prosesAdi: "Kesim", atamaId: "a1" }) === t, true);
    const acik = { ...kayit, prosesIlerleme: [{ ...kayit.prosesIlerleme[0], atamalar: [{ id: "a1", miktar: 10, tamamlandiMi: false }] }] };
    bekle("atama güncel kayıtta tamam görünmüyorsa null (tahmin yok)", T(acik, { prosesAdi: "Kesim", atamaId: "a1" }), null);
    const kismi = { ...kayit, prosesIlerleme: [{ ...kayit.prosesIlerleme[0], atamalar: [{ id: "a1", miktar: 6, tamamlandiMi: true }, { id: "a2", miktar: 4, tamamlandiMi: false }] }, { proses: "Saya", tamamlandiMi: false, atamalar: [] }] };
    const tk = T(kismi, { prosesAdi: "Kesim", atamaId: "a1", bolumTahakkuku: { id: "t1", atamaId: "a1", proses: "Kesim", tutar: 5 } });
    bekle("kısmi teslim: adım açık kalır, tahakkuk bir kez eklenir", [tk.prosesIlerleme[0].tamamlandiMi, (tk.bolumTahakkuklari || []).length,
      (T(tk, { prosesAdi: "Kesim", atamaId: "a1", bolumTahakkuku: { id: "t9", atamaId: "a1", proses: "Kesim" } }).bolumTahakkuklari || []).length], [false, 1, 1]);
  } else console.log("  – teslimAnaSatiriniUygula yok (önce)");

  if (hata) { console.log("birim-on-kayit: HATA"); process.exit(1); }
  console.log("birim-on-kayit: tamam");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
