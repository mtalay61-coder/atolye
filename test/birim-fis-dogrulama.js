// BİRİM — SONUCU BELİRSİZ FİŞİN İŞLEM KİMLİĞİYLE DOĞRULANMASI (1.744.265, B1). Kullanıcı (7 Aralık): "Yanıt kaybolduğunda 'hiçbir değişiklik
// yapılmadı' deme. 'Sonuç doğrulanamadı; yeniden kayıt girmeyin' uyarısı göster ve mümkünse aynı işlem kimliğiyle sunucudan sonucu doğrula.
// Sunucuya ulaşmayan istek ile işlenip yanıtı kaybolan isteği ayır."
// Sınanan (078 `fisKesGonder` / `fisKayitHataMetni` / `belirsizFisleriDenetle`, 030 `agGecidi`): sahte `fetch` ile
//   • sunucu reddi (kodlu 4xx / 5xx) → eski metin, doğrulama okuması YOK;
//   • ağ hatası + fiş VAR → aynı yük aynı kimlikle yeniden gönderilir, `dogrulandi`; yeniden gönderim de düşerse `sunucudaVar`;
//   • ağ hatası + fiş YOK (iki okuma) → `ulasmadi`, yük kendiliğinden yeniden GÖNDERİLMEZ;
//   • ağ hatası + okuma da düşer → "Sonuç doğrulanamadı; yeniden kayıt girmeyin", sonradan doğrulama defterine yazılır; tur sonucu bildirir;
//   • ağ geçidi (kodsuz 504) belirsiz sayılır; rezervasyonlu yol (`fis_kes_rez`) aynı kuralla.
const depo = {};
global.window = { localStorage: { getItem: (k) => (k in depo ? depo[k] : null), setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; } },
  __supabaseYenidenDenemeMs: [0, 0, 0], __fisDogrulamaMs: [0, 0] };
const E = require("./erp.cjs");
const { fisKesGonder, fisKayitHataMetni, belirsizFisleriDenetle, fisDogrulamalariOku } = E;
if (E.yazmaOturumuAyarla) E.yazmaOturumuAyarla("acik");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "\n    çıkan   :", JSON.stringify(a)); } };
const cevap = (status, g, ham) => ({ ok: status < 300, status, json: async () => g, text: async () => (ham != null ? ham : JSON.stringify(g)) });
let istekler, sahte;
global.fetch = async (url, o) => { const y = decodeURIComponent(String(url).replace(/^.*\/rest\/v1\//, "")); istekler.push(`${(o && o.method) || "GET"} ${y.replace(/\?.*$/, "")}`); return sahte(y, o); };
const yuk = (istek) => ({ istek, fis: { tur: "Tahsilat", cariUnvan: "Müşteri A", tutar: 50, paraBirimi: "TRY" }, cari: { satirlar: [] } });
const dene = async (y, rez) => { istekler = []; try { return { r: await fisKesGonder(y, rez) }; } catch (e) { return { e }; } };
const say = (ad) => istekler.filter((x) => x === ad).length;

(async () => {
  // 1. SUNUCU REDDİ — işlem geri alındı; eski metin doğru, doğrulama okuması yapılmaz
  sahte = (y) => (y.startsWith("rpc/fis_kes") ? cevap(400, { code: "KR010", message: "KR010: Hareketin kasa/banka hesabı yok" }) : cevap(200, []));
  let s = await dene(yuk("i-ret"));
  bekle("kodlu ret → 'hiçbir değişiklik yapılmadı', stk_fis okunmaz", [/hiçbir değişiklik yapılmadı/.test(fisKayitHataMetni("Tahsilat", s.e)), say("GET stk_fis")], [true, 0]);
  sahte = (y) => (y.startsWith("rpc/fis_kes") ? cevap(500, { code: "P0001", message: "iç hata" }) : cevap(200, []));
  s = await dene(yuk("i-500"));
  bekle("kodlu 500 (veritabanı hatası) → kesin ret, okunmaz", [/hiçbir değişiklik yapılmadı/.test(fisKayitHataMetni("Fiş", s.e)), say("GET stk_fis")], [true, 0]);

  // 2. AĞ HATASI + FİŞ VAR (işlendi, yanıt kayboldu) → aynı yük yeniden; zatenVar; dogrulandi
  let kesik = true, govdeler = [];
  sahte = (y, o) => {
    if (y.startsWith("rpc/fis_kes")) { govdeler.push(JSON.parse(o.body).p.istek); if (kesik) throw new TypeError("Failed to fetch"); return cevap(200, { fisNo: "TH-1", zatenVar: true, kalemler: [] }); }
    if (y.startsWith("stk_fis?istek=eq.i-var")) { kesik = false; return cevap(200, [{ id: "TH-1", iptal: false }]); }
    return cevap(200, []);
  };
  s = await dene(yuk("i-var"));
  bekle("fiş VAR → başarı, dogrulandi, fiş no sunucudan", [!!s.r, s.r && s.r.dogrulandi, s.r && s.r.fisNo, s.r && s.r.zatenVar], [true, true, "TH-1", true]);
  bekle("yeniden gönderim AYNI istek kimliğiyle (çift kayıt yok)", [...new Set(govdeler)], ["i-var"]);
  bekle("defterde girdi kalmaz", fisDogrulamalariOku().length, 0);

  // 2b. fiş VAR ama yeniden gönderim de düşer → sunucudaVar (fiş no)
  sahte = (y) => { if (y.startsWith("rpc/fis_kes")) throw new TypeError("Failed to fetch"); if (y.startsWith("stk_fis")) return cevap(200, [{ id: "TH-2", iptal: false }]); return cevap(200, []); };
  s = await dene(yuk("i-var2"));
  bekle("fiş VAR + ayrıntı alınamadı → 'KAYDEDİLDİ — yeniden girmeyin', fiş no", [s.e && s.e.sunucudaVar, /KAYDEDİLDİ — yeniden girmeyin/.test(fisKayitHataMetni("Tahsilat", s.e)), /hiçbir değişiklik/.test(fisKayitHataMetni("Tahsilat", s.e))], ["TH-2", true, false]);

  // 3. AĞ HATASI + FİŞ YOK (iki okuma) → ulaşmadı; yük kendiliğinden yeniden gönderilmez
  sahte = (y) => { if (y.startsWith("rpc/fis_kes")) throw new TypeError("Failed to fetch"); return cevap(200, []); };
  s = await dene(yuk("i-yok"));
  bekle("fiş YOK → 'sunucuya ulaşmadı (doğrulandı)', iki okuma, 'hiçbir değişiklik' DEMEZ",
    [s.e && s.e.ulasmadi, say("GET stk_fis"), /sunucuya ulaşmadı \(sunucuda doğrulandı\)/.test(fisKayitHataMetni("Tahsilat", s.e)), /hiçbir değişiklik/.test(fisKayitHataMetni("Tahsilat", s.e))], [true, 2, true, false]);
  bekle("ulaşmadı: fis_kes yalnız ilk deneme + yeniden denemeler (4), doğrulamadan sonra gönderim YOK", say("POST rpc/fis_kes"), 4);
  bekle("ulaşmadı girdisi sonradan izlenir (uzun süren sunucu işlemi)", fisDogrulamalariOku().map((x) => [x.istek, !!x.ulasmadi]), [["i-yok", true]]);

  // 4. AĞ HATASI + OKUMA DA DÜŞER → belirsiz
  sahte = () => { throw new TypeError("Failed to fetch"); };
  s = await dene(yuk("i-belirsiz"));
  const m4 = fisKayitHataMetni("Tahsilat", s.e);
  bekle("okunamadı → 'Sonuç doğrulanamadı; yeniden kayıt girmeyin', 'hiçbir değişiklik' DEMEZ", [s.e && s.e.sonucBelirsiz, /Sonuç doğrulanamadı; yeniden kayıt girmeyin/.test(m4), /hiçbir değişiklik/.test(m4)], [true, true, false]);
  bekle("belirsiz girdi defterde (etiket: tür · cari · tutar)", fisDogrulamalariOku().filter((x) => x.istek === "i-belirsiz").map((x) => x.etiket), ["Tahsilat · Müşteri A · 50 TRY"]);

  // 5. SONRADAN DOĞRULAMA TURU
  const iletiler = [];
  sahte = (y) => { if (y.startsWith("stk_fis?istek=eq.i-belirsiz")) return cevap(200, [{ id: "TH-9", iptal: false }]); return cevap(200, []); };
  istekler = []; await belirsizFisleriDenetle((m) => iletiler.push(m));
  bekle("tur: belirsiz → KAYITLI (fiş no, yeniden girmeyin); ulaşmadı girdisi sessiz (10 dk izlenir)", [iletiler.length, /KAYITLI.*TH-9.*Yeniden girmeyin/.test(iletiler[0] || "")], [1, true]);
  bekle("tur sonrası: belirsiz girdi silindi, ulaşmadı girdisi kaldı", fisDogrulamalariOku().map((x) => x.istek), ["i-yok"]);
  // ulaşmadı girdisi sonradan kayıtlı çıkarsa bildirilir
  sahte = (y) => (y.startsWith("stk_fis?istek=eq.i-yok") ? cevap(200, [{ id: "TH-7", iptal: false }]) : cevap(200, []));
  iletiler.length = 0; await belirsizFisleriDenetle((m) => iletiler.push(m));
  bekle("ulaşmadı sanılan istek sonradan sunucuda → bildirilir", [/KAYITLI.*TH-7/.test(iletiler[0] || ""), fisDogrulamalariOku().length], [true, 0]);
  // belirsiz girdi, sunucuda yok → ulaşmamış (yeniden girilebilir)
  sahte = () => { throw new TypeError("Failed to fetch"); };
  await dene(yuk("i-b2"));
  sahte = () => cevap(200, []);
  iletiler.length = 0; await belirsizFisleriDenetle((m) => iletiler.push(m));
  bekle("tur: belirsiz → ULAŞMAMIŞ, şimdi yeniden girilebilir", [/ULAŞMAMIŞ.*yeniden girebilirsiniz/.test(iletiler[0] || ""), fisDogrulamalariOku().length], [true, 0]);
  // okunamıyorsa girdi kalır, ileti yok
  sahte = () => { throw new TypeError("Failed to fetch"); };
  await dene(yuk("i-b3")); iletiler.length = 0; await belirsizFisleriDenetle((m) => iletiler.push(m));
  bekle("tur: hâlâ okunamıyor → girdi kalır, ileti yok", [iletiler.length, fisDogrulamalariOku().map((x) => x.istek)], [0, ["i-b3"]]);
  depo[E.FIS_DOGRULAMA_ANAHTAR] = "[]";

  // 6. AĞ GEÇİDİ (kodsuz 504) → belirsiz sayılır, doğrulanır
  kesik = true;
  sahte = (y) => {
    if (y.startsWith("rpc/fis_kes")) return kesik ? cevap(504, null, "<html>Gateway Timeout</html>") : cevap(200, { fisNo: "TH-5", zatenVar: true, kalemler: [] });
    if (y.startsWith("stk_fis")) { kesik = false; return cevap(200, [{ id: "TH-5", iptal: false }]); }
    return cevap(200, []);
  };
  s = await dene(yuk("i-504"));
  bekle("kodsuz 504 → stk_fis okunur, fiş VAR → başarı (dogrulandi)", [s.r && s.r.dogrulandi, s.r && s.r.fisNo, say("GET stk_fis")], [true, "TH-5", 1]);

  // 7. REZERVASYONLU YOL (fis_kes_rez): aynı kural, yeniden gönderim yine fis_kes_rez (178 zatenVar: fark yeniden uygulanmaz)
  kesik = true;
  sahte = (y) => {
    if (y.startsWith("rpc/fis_kes_rez")) { if (kesik) throw new TypeError("Failed to fetch"); return cevap(200, { fisNo: "ÜRT-3", zatenVar: true, kalemler: [], rez: [], rezSunucu: true, rezZatenUygulandi: true }); }
    if (y.startsWith("stk_fis")) { kesik = false; return cevap(200, [{ id: "ÜRT-3", iptal: false }]); }
    return cevap(200, []);
  };
  s = await dene({ ...yuk("i-rez"), fis: { tur: "Üretim" } }, { rez: [{ id: "r1", once: 0, sonra: 1 }] });
  bekle("fis_kes_rez ağ hatası + fiş VAR → fis_kes_rez yeniden, rezZatenUygulandi, eski yola (fis_kes) düşülmez",
    [s.r && s.r.fisNo, s.r && s.r.rezZatenUygulandi, istekler.includes("POST rpc/fis_kes")], ["ÜRT-3", true, false]);

  console.log(`── fis-dogrulama: ${hata ? "KALDI" : "tamam"} ──`);
  process.exit(hata);
})().catch((e) => { console.log("BLOCKED", e && e.stack); process.exit(1); });
