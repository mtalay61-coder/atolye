// BİRİM TESTİ — YETKİ REDDİ KALICI RET + SUNUCU SONUCUNA GÖRE İLETİ (1.744.960, K-1 yerel ölçümü; kullanıcı: "403/42501 ve ilgili kalıcı retler
// incelemeye alınsın; otomatik yeniden gönderilmesin. Kullanıcının değişikliği silinmesin, kesin sunucu kaydı gibi de sunulmasın" · "sunucunun
// reddettiği sipariş ve fiyat grubu 'oluşturuldu' diye gösterilmesin").
// Gerçek taşıma katmanı (030 supabaseIstek) sahte fetch'le: "Bu işlem için yetkiniz yok" 42501 ve oturum açıkken "permission denied" →
// kaliciRet + yetkiReddi; oturum KAPALIYKEN permission denied eski yolda (kalıcı değil); KR kuralı ve ağ geçidi değişmedi.
// Ardından 040 tabloYaz hata yolu: yetki reddinde bekleyen yazma defteri "inceleme" işaretli; kayıt silinmez. İleti ve satır işareti saf.
const assert = require("assert/strict");
const depo = {};
global.window = { localStorage: { getItem: (k) => (k in depo ? depo[k] : null), setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; } } };
global.localStorage = global.window.localStorage;
const E = require("./erp.cjs");
E.yazmaOturumuAyarla("acik");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const yanit = (status, govde) => async () => ({ ok: status < 300, status, json: async () => govde, text: async () => JSON.stringify(govde) });
const dene = async (yol, sec) => { try { await E.supabaseIstek(yol, sec); return null; } catch (e) { return e; } };
(async () => {
  console.log("yetki reddi kalıcı ret (030)");
  E.oturumYaz({ erisim: "x", yenileme: "y", sonaErme: Date.now() + 3600e3, email: "dar@atolye.local" });
  global.fetch = yanit(403, { code: "42501", message: "Bu işlem için yetkiniz yok: hesap ERP kullanıcı listesinde değil ya da hiçbir modülde yazma yetkisi yok (tablo siparisler)" });
  let e = await dene("siparisler", { method: "POST", body: "[]" });
  bekle("modül yetkisi reddi: kalıcı ret, yetki reddi, kod 42501, sunucunun metni", [!!e.kaliciRet, !!e.yetkiReddi, e.kod, /^Bu işlem için yetkiniz yok/.test(e.message)], [true, true, "42501", true]);
  global.fetch = yanit(403, { code: "42501", message: "permission denied for table siparisler" });
  e = await dene("siparisler", { method: "POST", body: "[]" });
  bekle("oturum açıkken permission denied: kalıcı ret (girişle düzelmez)", [!!e.kaliciRet, !!e.yetkiReddi, e.kod, /KAYDEDİLMEDİ/.test(e.message)], [true, true, "42501", true]);
  global.fetch = yanit(400, { code: "KR040", message: "Bu değişiklik için yetkiniz yok: cari kartı (X: unvan) (gereken: cari: düzenleme)." });
  e = await dene("cariler", { method: "POST", body: "[]" });
  bekle("KR kuralı eskisi gibi: kalıcı ret, yetki reddi DEĞİL", [!!e.kaliciRet, !!e.yetkiReddi, e.kod], [true, false, "KR040"]);
  global.fetch = yanit(504, "");
  e = await dene("siparisler", { method: "POST", body: "[]" });
  bekle("ağ geçidi (504) geçici: kalıcı ret DEĞİL", [!!e.kaliciRet, !!e.agGecidi], [false, true]);
  E.oturumYaz(null);
  global.fetch = yanit(401, { code: "42501", message: "permission denied for table siparisler" });
  e = await dene("siparisler", { method: "POST", body: "[]" });
  bekle("oturum YOKKEN permission denied eski yolda (giriş yapınca gönderilir): kalıcı ret DEĞİL", [!!e.kaliciRet, /giriş yapılmamış/.test(e.message)], [false, true]);

  console.log("defter (040 tabloYaz hata yolu)");
  E.oturumYaz({ erisim: "x", yenileme: "y", sonaErme: Date.now() + 3600e3, email: "dar@atolye.local" });
  global.fetch = async (url, p) => {
    if (/siparisler/.test(url) && p && p.method && p.method !== "GET") return yanit(403, { code: "42501", message: "Bu işlem için yetkiniz yok: hesap ERP kullanıcı listesinde değil ya da hiçbir modülde yazma yetkisi yok (tablo siparisler)" })();
    return yanit(200, [])();
  };
  const r = await E.tabloYaz("siparis:data", "siparisler", [{ id: "sip-1", siparisNo: "SAT-001", tip: "Satış", cariId: "c1", kalemler: [] }]);
  const d = E.bekleyenYazmalariOku()["siparis:data"];
  bekle("sonuç başarı değil, kalıcı ret", [r && r.ok, !!(r && r.kaliciRet)], [false, true]);
  bekle("bekleyen yazma defterinde kayıt var ve INCELEME işaretli (kendiliğinden denenmez)", [!!d, !!(d && d.inceleme), d && d.kod], [true, true, "42501"]);
  // Yerel kopya IndexedDB'de (guvenliYaz); Node'da ölçülmez — bunun yerine kaydın bekleyen kayıt defterinde "yaz" olarak durduğu ölçülür.
  const bk = (E.bekleyenKayitlariOku()["siparisler"] || {}).ana || {};
  bekle("bekleyen kayıt defterinde sip-1 'yaz' olarak duruyor (silinmedi)", bk["sip-1"], "yaz");

  console.log("ileti (yazimSonucIletisi, saf)");
  bekle("başarı yalnız ok", E.yazimSonucIletisi({ ok: true, bulut: true }, "Sipariş oluşturuldu", "Sipariş SAT-1"), "Sipariş oluşturuldu");
  bekle("bulut kapalı yerel kayıt = eski davranış", E.yazimSonucIletisi({ ok: true, bulut: false }, "Sipariş oluşturuldu", "Sipariş SAT-1"), "Sipariş oluşturuldu");
  const red = E.yazimSonucIletisi({ ok: false, bulut: true, kaliciRet: true, hata: "Bu işlem için yetkiniz yok" }, "Sipariş oluşturuldu", "Sipariş SAT-1");
  bekle("kalıcı ret: 'oluşturuldu' YOK, 'SUNUCUYA KAYDEDİLMEDİ' + neden + inceleme", [/oluşturuldu/.test(red), /SUNUCUYA KAYDEDİLMEDİ/.test(red), /yetkiniz yok/.test(red), /inceleme/.test(red)], [false, true, true, true]);
  const bek = E.yazimSonucIletisi({ ok: false, bulut: true, hata: "Failed to fetch" }, "Sipariş oluşturuldu", "Sipariş SAT-1");
  bekle("geçici hata: başarı yok, bekleyen + 'kaydedilmiş SAYILMAZ'", [/oluşturuldu/.test(bek), /bekleyen/.test(bek), /SAYILMAZ/.test(bek)], [false, true, true]);
  bekle("kısmi (bir satır incelemede): başarı yok", /KAYDEDİLMEDİ/.test(E.yazimSonucIletisi({ ok: false, kismi: true, kaliciRet: true }, "ok", "X")), true);
  bekle("sonuç yok (eski çağıran): başarı", E.yazimSonucIletisi(undefined, "ok", "X"), "ok");

  console.log("satır işareti (kayitSunucuDurumu)");
  bekle("incelemedeki tablonun bekleyen kaydı → red", E.kayitSunucuDurumu("siparisler", "sip-1"), "red");
  bekle("defterde olmayan kayıt → null", E.kayitSunucuDurumu("siparisler", "sip-2"), null);
  bekle("kimlik yok → null", E.kayitSunucuDurumu("siparisler", null), null);
  process.exitCode = hata;
})().catch((e) => { console.error(e); process.exitCode = 1; });
