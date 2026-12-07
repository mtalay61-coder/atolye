// BİRİM — SONUCU BELİRSİZ FİŞİN İŞLEM KİMLİĞİYLE DOĞRULANMASI (1.744.265, B1). Kullanıcı (7 Aralık): "Yanıt kaybolduğunda 'hiçbir değişiklik
// yapılmadı' deme. 'Sonuç doğrulanamadı; yeniden kayıt girmeyin' uyarısı göster ve mümkünse aynı işlem kimliğiyle sunucudan sonucu doğrula.
// Sunucuya ulaşmayan istek ile işlenip yanıtı kaybolan isteği ayır."
// Sınanan (078 `fisKesGonder` / `fisKayitHataMetni` / `belirsizFisleriDenetle`, 030 `agGecidi`): sahte `fetch` ile
//   • sunucu reddi (kodlu 4xx / 5xx) → eski metin, doğrulama okuması YOK;
//   • ağ hatası + fiş VAR → aynı yük aynı kimlikle yeniden gönderilir, `dogrulandi`; yeniden gönderim de düşerse `sunucudaVar`;
//   • ağ hatası + fiş YOK (iki okuma) → "ulaşmadı" DENMEZ (2. tur): aynı yük AYNI kimlikle bir kez daha gönderilir (sunucu kilidi ilk
//     isteği bekler → zatenVar ya da şimdi yazar); yanıt gelmezse belirsiz; ret gelirse kesin ret, girdi 10 dk izlenir;
//   • aynı içerikte yeni kimlikli yeniden deneme belirsiz girdinin kimliğini alır (ikinci kayıt açılmaz); içerik değişirse yeni kimlik;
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

  // 3. AĞ HATASI + FİŞ YOK (iki okuma) — "ulaşmadı" DEĞİL. İlk istek sunucuda hâlâ işleniyor: okumalar boş; aynı kimlikle yeniden gönderim
  //    sunucu kilidinde bekler, ilk istek bitince zatenVar döner → TEK fiş.
  govdeler = []; let ilk = true;
  sahte = (y, o) => {
    if (y.startsWith("rpc/fis_kes")) { govdeler.push(JSON.parse(o.body).p.istek); if (ilk) throw new TypeError("Failed to fetch"); return cevap(200, { fisNo: "TH-3", zatenVar: true, kalemler: [] }); }
    if (y.startsWith("stk_fis")) { ilk = false; return cevap(200, []); }   // işlenmekte: okuma boş
    return cevap(200, []);
  };
  s = await dene(yuk("i-isleniyor"));
  bekle("fiş YOK (işleniyor) → 'ulaşmadı' denmez; aynı kimlikle yeniden gönderim → başarı, zatenVar, iki okuma",
    [!!s.r, s.r && s.r.dogrulandi, s.r && s.r.zatenVar, s.r && s.r.fisNo, say("GET stk_fis")], [true, true, true, "TH-3", 2]);
  bekle("işleniyor: bütün gönderimler AYNI istek kimliğiyle", [...new Set(govdeler)], ["i-isleniyor"]);
  bekle("işleniyor: defterde girdi kalmaz", fisDogrulamalariOku().length, 0);
  // 3b. fiş YOK + yeniden gönderim de yanıtsız → belirsiz; "ulaşmadı" / "hiçbir değişiklik" yok; girdi parmak iziyle defterde
  sahte = (y) => { if (y.startsWith("rpc/fis_kes")) throw new TypeError("Failed to fetch"); return cevap(200, []); };
  s = await dene(yuk("i-yok"));
  const m3 = fisKayitHataMetni("Tahsilat", s.e);
  bekle("fiş YOK + yeniden gönderim yanıtsız → 'Sonuç doğrulanamadı', 'ulaşmadı' / 'hiçbir değişiklik' DEMEZ, 'hâlâ işleniyor olabilir'",
    [s.e && s.e.sonucBelirsiz, /Sonuç doğrulanamadı; yeniden kayıt girmeyin/.test(m3), /ulaşmadı \(|kaydedilmedi|hiçbir değişiklik/.test(m3), /hâlâ işleniyor olabilir/.test(m3), /aynı işlem kimliğiyle gönderilir/.test(m3)],
    [true, true, false, true, true]);
  bekle("yok: ilk deneme + yeniden denemeler (4) + aynı kimlikle yeniden gönderim (4)", say("POST rpc/fis_kes"), 8);
  bekle("yok: girdi defterde, parmak izi var, ret değil", fisDogrulamalariOku().map((x) => [x.istek, !!x.parmak, !!x.ret]), [["i-yok", true, false]]);
  // 3c. KULLANICI YENİDEN DENER (yeni uid, aynı içerik) → belirsiz girdinin kimliği kullanılır; sunucu ilkini işlemişti → zatenVar, TEK fiş
  govdeler = [];
  sahte = (y, o) => (y.startsWith("rpc/fis_kes") ? (govdeler.push(JSON.parse(o.body).p.istek), cevap(200, { fisNo: "TH-4", zatenVar: true, kalemler: [] })) : cevap(200, []));
  s = await dene(yuk("i-yeni-uid"));
  bekle("yeniden deneme (yeni uid, aynı içerik) → eski kimlik gönderilir, zatenVar, girdi çözüldü",
    [govdeler, s.r && s.r.zatenVar, fisDogrulamalariOku().length], [["i-yok"], true, 0]);
  // 3d. içerik DEĞİŞİK (başka tutar) → yeni işlem, yeni kimlik
  sahte = (y) => { if (y.startsWith("rpc/fis_kes")) throw new TypeError("Failed to fetch"); return cevap(200, []); };
  await dene(yuk("i-yok2"));
  govdeler = [];
  sahte = (y, o) => (y.startsWith("rpc/fis_kes") ? (govdeler.push(JSON.parse(o.body).p.istek), cevap(200, { fisNo: "TH-6", zatenVar: false, kalemler: [] })) : cevap(200, []));
  await dene({ ...yuk("i-baska"), fis: { tur: "Tahsilat", cariUnvan: "Müşteri A", tutar: 75, paraBirimi: "TRY" } });
  bekle("içerik değişik (75 ≠ 50) → kendi yeni kimliği; eski belirsiz girdi kalır", [govdeler, fisDogrulamalariOku().map((x) => x.istek)], [["i-baska"], ["i-yok2"]]);
  // parmak izi: zaman damgası ve uid biçimli geçici kimlik farkı aynı işlem sayılır; miktar farkı sayılmaz
  const { fisParmakIzi } = E;
  const py = (z, k, m) => ({ istek: "x", fis: { tur: "Alış", tarih: z }, stok: { satirlar: [{ id: k, kalemId: "kl-inc-40", miktar: m }] } });
  bekle("parmak izi: zaman + uid farkı aynı; miktar farkı ayrı; sabit kalem kimliği korunur",
    [fisParmakIzi(py("2026-12-07T10:00:00.000Z", "hr-mfx1a2b3-k9z", 1)) === fisParmakIzi(py("2026-12-07T10:05:00.000Z", "hr-mfx9q8w7-p0a", 1)),
     fisParmakIzi(py("2026-12-07T10:00:00.000Z", "hr-mfx1a2b3-k9z", 1)) === fisParmakIzi(py("2026-12-07T10:00:00.000Z", "hr-mfx1a2b3-k9z", 2)),
     fisParmakIzi({ istek: "a", fis: { siparisId: "sip-1" } }) === fisParmakIzi({ istek: "b", fis: { siparisId: "sip-2" } })], [true, false, false]);
  // `alt` satırları (bağlı kaydın SON hâli — ör. sunucudan gelen güncel karşılanan) izi değiştirmez; işlemin kendi kalem artışı değiştirir.
  const pa = (kars, artis) => ({ istek: "x", fis: { tur: "Satış", siparisId: "sip-1" }, stok: { satirlar: [{ kalemId: "kl-1", miktar: -1 }] },
    alt: { siparis_kalemleri: { satirlar: [{ id: "kl-1", karsilanan: kars, miktar: 10 }], artis } } });
  bekle("parmak izi: alt satırındaki karşılanan farkı aynı işlem; kalem artışı farkı ayrı işlem",
    [fisParmakIzi(pa(0, [{ id: "kl-1", miktar: 1 }])) === fisParmakIzi(pa(1, [{ id: "kl-1", miktar: 1 }])),
     fisParmakIzi(pa(0, [{ id: "kl-1", miktar: 1 }])) === fisParmakIzi(pa(0, [{ id: "kl-1", miktar: 2 }]))], [true, false]);
  depo[E.FIS_DOGRULAMA_ANAHTAR] = "[]";
  // 3e. fiş YOK + yeniden gönderim sunucu REDDİ (kilidin arkasında, fiş yokken) → kesin ret; girdi `ret` (yeniden kullanılmaz), 10 dk izlenir
  ilk = true;
  sahte = (y) => {
    if (y.startsWith("rpc/fis_kes")) { if (ilk) throw new TypeError("Failed to fetch"); return cevap(400, { code: "KR010", message: "KR010: Hareketin kasa/banka hesabı yok" }); }
    if (y.startsWith("stk_fis")) { ilk = false; return cevap(200, []); }
    return cevap(200, []);
  };
  s = await dene(yuk("i-ret2"));
  bekle("fiş YOK + yeniden gönderim reddedildi → kesin ret metni; girdi ret olarak izlenir",
    [/hiçbir değişiklik yapılmadı/.test(fisKayitHataMetni("Tahsilat", s.e)), fisDogrulamalariOku().map((x) => [x.istek, !!x.ret])], [true, [["i-ret2", true]]]);
  depo[E.FIS_DOGRULAMA_ANAHTAR] = "[]";

  // 4. AĞ HATASI + OKUMA DA DÜŞER → belirsiz
  sahte = () => { throw new TypeError("Failed to fetch"); };
  s = await dene(yuk("i-belirsiz"));
  const m4 = fisKayitHataMetni("Tahsilat", s.e);
  bekle("okunamadı → 'Sonuç doğrulanamadı; yeniden kayıt girmeyin', 'hiçbir değişiklik' DEMEZ", [s.e && s.e.sonucBelirsiz, /Sonuç doğrulanamadı; yeniden kayıt girmeyin/.test(m4), /hiçbir değişiklik/.test(m4)], [true, true, false]);
  bekle("belirsiz girdi defterde (etiket: tür · cari · tutar)", fisDogrulamalariOku().filter((x) => x.istek === "i-belirsiz").map((x) => x.etiket), ["Tahsilat · Müşteri A · 50 TRY"]);

  // 5. SONRADAN DOĞRULAMA TURU
  const iletiler = [];
  sahte = () => { throw new TypeError("Failed to fetch"); };
  await dene(yuk("i-b2"));   // i-belirsiz ile aynı içerik → aynı kimliğe bağlanır (birleşir)
  bekle("belirsizken aynı içerik yeniden → AYNI kimlik (defterde tek girdi)", fisDogrulamalariOku().map((x) => x.istek), ["i-belirsiz"]);
  sahte = (y) => { if (y.startsWith("stk_fis?istek=eq.i-belirsiz")) return cevap(200, [{ id: "TH-9", iptal: false }]); return cevap(200, []); };
  istekler = []; await belirsizFisleriDenetle((m) => iletiler.push(m));
  bekle("tur: belirsiz → KAYITLI (fiş no, yeniden girmeyin), girdi silindi", [iletiler.length, /KAYITLI.*TH-9.*Yeniden girmeyin/.test(iletiler[0] || ""), fisDogrulamalariOku().length], [1, true, 0]);
  // belirsiz girdi, sunucuda yok → "ULAŞMAMIŞ" DENMEZ; "henüz bulunamadı", girdi korunur, ileti bir kez
  sahte = () => { throw new TypeError("Failed to fetch"); };
  await dene({ ...yuk("i-b4"), fis: { tur: "Tahsilat", cariUnvan: "Müşteri B", tutar: 10, paraBirimi: "TRY" } });
  sahte = () => cevap(200, []);
  iletiler.length = 0; await belirsizFisleriDenetle((m) => iletiler.push(m)); await belirsizFisleriDenetle((m) => iletiler.push(m));
  bekle("tur: bulunamadı → 'HENÜZ BULUNAMADI … hâlâ işleniyor olabilir', 'ULAŞMAMIŞ' yok, ileti bir kez, girdi kalır",
    [iletiler.length, /HENÜZ BULUNAMADI.*hâlâ işleniyor olabilir/.test(iletiler[0] || ""), /ULAŞMAMIŞ|yeniden girebilirsiniz/.test(iletiler.join(" ")), fisDogrulamalariOku().map((x) => x.istek)],
    [1, true, false, ["i-b4"]]);
  // sonradan kayıtlı çıkarsa bildirilir
  sahte = (y) => (y.startsWith("stk_fis?istek=eq.i-b4") ? cevap(200, [{ id: "TH-7", iptal: false }]) : cevap(200, []));
  iletiler.length = 0; await belirsizFisleriDenetle((m) => iletiler.push(m));
  bekle("bulunamayan istek sonradan sunucuda → KAYITLI bildirilir", [/KAYITLI.*TH-7/.test(iletiler[0] || ""), fisDogrulamalariOku().length], [true, 0]);
  // okunamıyorsa girdi kalır, ileti yok
  sahte = () => { throw new TypeError("Failed to fetch"); };
  await dene({ ...yuk("i-b3"), fis: { tur: "Tahsilat", cariUnvan: "Müşteri C", tutar: 11, paraBirimi: "TRY" } }); iletiler.length = 0; await belirsizFisleriDenetle((m) => iletiler.push(m));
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
