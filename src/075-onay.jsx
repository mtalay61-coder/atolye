// ================= ONAY SİSTEMİ =================
//
// 19 Eylül (2. madde, 13. tur): yetkisi olmayan kullanıcının hassas işlemini (silme, düzenleme)
// doğrudan uygulamak yerine yöneticinin onayına düşüren mekanizma.
//
// NEDEN İŞLEM TİPİ + PARAMETRE SAKLANIYOR, FONKSİYON DEĞİL: onay bir sonraki açılışta da
// karşılanabilmeli. Bir kapanış (closure) saklanamaz, uygulama kapanınca kaybolur. Bu yüzden
// "ne yapılacağı" tip ve parametre olarak yazılıyor; onaylandığında o tipe karşılık gelen iş
// yeniden kuruluyor.
//
// ONAY BEKLEYEN İŞ YAPILMIŞ SAYILMAZ: istek düşer, kullanıcıya söylenir, ekranda hiçbir şey
// değişmez. "Sanki oldu" göstermek, iki kişinin farklı gerçeğe bakması demekti.
//
// `islerRef`: silme zincirleri App'te bu hook'tan SONRA tanımlanıyor. Doğrudan parametre almak
// yerine ref üzerinden çağrılıyorlar — tanım sırası artık bir bağımlılık değil.
// KARAR SONUCU BİLİNMİYOR — YANIT KAYBI (1.744.972; kullanıcı: "onay kararının yanıt kaybı durumunu netleştir: karar sunucuda kaydedilmiş ama
// işlem uygulanmamışsa bunun nasıl fark edilip güvenle tamamlandığını hedefli kanıtla."). ÖLÇÜLDÜ (k1-ekran-onay-yanit YK2, 971): karar
// yazması sunucuda işlenip yanıt kaybolduğunda ve takip okuması da düştüğünde 971 "KAYDEDİLMEDİ" diyordu — sunucu ise "Onaylandı" idi; karar
// bırakıldığı için bağlantı gelince işlem HİÇ uygulanmıyordu (ürün duruyor, istekte düğme yok). Şimdi stk2 belirsiz kalıbı (158 sahip kovası):
//   · karar GÖNDERİLMEDEN ÖNCE {istek, karar, kararTarihi} tarayıcıya yazılır (`onay:karar-belirsiz@<firma>/<kullanıcı>`; sayfa istek sürerken
//     kapanırsa da kalır);
//   · kesin sonuçta silinir (yazma başarılı; ya da sunucu satırı okundu → bu karar var / yok);
//   · sonuç okunamadıysa KALIR: ileti "sonuç BİLİNMİYOR", işlem uygulanmaz, istek panelde karara KAPALI (iki karar / çift işlem olmasın);
//   · çözüm `onayBelirsizCoz`: veriler yüklenince, bağlantı gelince, sekme öne gelince ve kayıt varken dakikada bir sunucu satırı sorulur.
//     Satır BU kararı (aynı durum + aynı `kararTarihi`) taşıyorsa: kayıt silinir ve AYNI eşzamanlı blokta işlem bir kez uygulanır (arada
//     bekleme yok — sayfa ikisinin arasında kapanamaz); ikinci açılışta kayıt olmadığı için yeniden uygulanmaz. Satır "Bekliyor" ise karar
//     sunucuya ulaşmamıştır: kayıt silinir, istek yeniden karara açılır ("kaydedilmemiş — yeniden karar verin"). Başka karar / başka tarih:
//     kayıt silinir, işlem bu cihazda uygulanmaz (o kararı veren cihaz uygular). Karar kendiliğinden YENİDEN GÖNDERİLMEZ.
// SINIR: işlemin kendi yazmaları (ürün silme + çöp kaydı) olağan yazma katmanından geçer (bekleyen defter, çöp kapısı); onların ayrı
// belirsizliği bu kaydın kapsamı dışında. Muhasebe türleri (muhasebeHareketSil …) aynı yoldan uygulanır, tarayıcıda ölçülmedi.
const ONAY_BELIRSIZ_TABAN = "onay:karar-belirsiz";
let _onayBelirsizBellek = {};   // depo yazılamazsa yalnız bu sekmede
function onayBelirsizOku() {
  const a = stk2SahipliAnahtar(ONAY_BELIRSIZ_TABAN);
  try { const x = JSON.parse(window.localStorage.getItem(a) || "null") || _onayBelirsizBellek[a] || {}; return x && typeof x === "object" ? x : {}; }
  catch (e) { return _onayBelirsizBellek[a] || {}; }
}
function onayBelirsizYaz(x) {
  const a = stk2SahipliAnahtar(ONAY_BELIRSIZ_TABAN);
  const bos = !x || !Object.keys(x).length;
  let kalici = true;
  try { if (bos) window.localStorage.removeItem(a); else window.localStorage.setItem(a, JSON.stringify(x)); } catch (e) { kalici = false; }
  if (!bos && !kalici) _onayBelirsizBellek[a] = x; else delete _onayBelirsizBellek[a];
  try { window.dispatchEvent(new Event("onay-belirsiz-degisti")); } catch (e) { /* */ }
}
function onayBelirsizKoy(id, kayit) { const x = { ...onayBelirsizOku() }; x[id] = kayit; onayBelirsizYaz(x); }
function onayBelirsizSil(id) { const x = { ...onayBelirsizOku() }; delete x[id]; onayBelirsizYaz(x); }

function useOnaySistemi(d) {
  const { onaylar, setOnaylar, aktifKullanici, showToast, siparisler, setSiparisler, islerRef, tanimlar, bulutYenile, hazir } = d;
  // Panel düğmeleri için: sonucu bilinmeyen kararların istek kimlikleri (karara kapalı).
  const [onayBelirsizIdler, setOnayBelirsizIdler] = useState(() => Object.keys(onayBelirsizOku()));
  const [onayliIslem, setOnayliIslem] = useState(null);

// Dönüş: yazma sonucu ({ ok, bulut, kaliciRet, hata }) — çağıran başarı iletisini SONUCA göre verir (1.744.970).
const onaySave = useCallback((next) => {
  setOnaylar(next);
  return yazimiIzle(tabloYaz("onaylar:data", "onaylar", next), "Onaylar", next);
}, []);

// SUNUCU REDDİ BAŞARI GİBİ GÖSTERİLMEZ (1.744.970, M15 — kullanıcı: "Reddedilen işlem başarılı gösterilmesin veya sonraki yazmayla
// gönderilmesin"). Önceden iki ileti de yazma sonucunu beklemeden çıkıyordu: "yönetici onayı istendi" sunucu isteği reddetse de, "onaylandı ve
// uygulandı" karar kaydedilmese de. Kalıcı ret (M15 M1501–M1508, 42501) satırı K-249-6 yolundan incelemeye alır: sonraki onay yazmasıyla
// GİTMEZ, yalnız şeritteki "Yeniden dene" ile. Geçici hata (ağ) bekleyen deftere düşer — o ayrı ileti.
function onayYazmaIletisi(r, basari) {
  if (r && r.ok !== false) return basari;
  if (r && r.kaliciRet) return `Sunucu reddetti — kaydedilmedi: ${String(r.hata || "").replace(/^[^:]*?(M15\d\d:)/, "$1").slice(0, 160)}`;
  return `Sunucuya yazılamadı — bekleyen kayıtlarda; bağlantı gelince yeniden denenir (${String((r && r.hata) || "").slice(0, 80)})`;
}

// Yetkisi olmayan bir kullanıcı hassas bir işlem (silme/düzenleme) yapmaya çalıştığında, işlemi
// DOĞRUDAN uygulamak yerine yöneticinin onayına düşürür. `uygula` fonksiyonu, onaylandığında
// gerçekten çalıştırılacak asıl işlemdir (parametresiz bir kapanış/closure olarak saklanamayacağı
// için, onay kaydına işlemi YENİDEN ÇALIŞTIRABİLECEK bir "tip" ve "parametreler" bilgisi yazılır).
function onayIste(modul, islemTipi, aciklama, uygulaTipi, uygulaParametreleri) {
  // Onay sistemi kapalıyken (v1.689.0 varsayılanı) istek açılmaz; düğmeler zaten gizli, buraya yine de gelinirse
  // (eski bir yol, sağ tık) yalnız söylenir.
  if (!onaySistemiAcikMi(tanimlar)) { showToast("Bu işlem için yetkiniz yok"); return; }
  const yeni = {
    id: uid("onay"),
    kullaniciId: aktifKullanici ? aktifKullanici.id : null,
    kullaniciAd: aktifKullanici ? aktifKullanici.ad : "Bilinmeyen",
    modul, islemTipi, aciklama, uygulaTipi, uygulaParametreleri,
    tarih: new Date().toISOString(),
    durum: "Bekliyor",
  };
  showToast("Yönetici onayı isteniyor…");
  onaySave([yeni, ...onaylar]).then((r) => showToast(onayYazmaIletisi(r, "Bu işlem için yönetici onayı istendi")));
}

// Muhasebe silme işlemlerinin GERÇEK mantığı (kasa/banka hareketinin cari tarafındaki karşılığını
// da bulup temizlemek dahil) MuhasebeModule içinde yaşıyor. Onaylandığında o mantığı BURADA
// yeniden yazmak, iki kopyanın zamanla birbirinden ayrılması demek olurdu. Bunun yerine onaylanan
// işlem bir "görev" olarak modüle iletilir; modül kendi fonksiyonuyla uygular ve görevi kapatır.
const [muhasebeOnayliIslem, setMuhasebeOnayliIslem] = useState(null);

// Onaylanan bir isteğin GERÇEK işlemini çalıştırır. Yeni bir onay-gerektiren işlem türü eklendikçe
// buraya yeni bir "case" eklenir.
function onayUygula(istek) {
  const { uygulaTipi: tip, uygulaParametreleri: p } = istek;
  if (tip === "urunSil") {
    islerRef.current.urunSilCascade(p.productId);
  } else if (tip === "cariSil") {
    islerRef.current.cariSilCascade(p.cariId);
  } else if (tip === "siparisSil") {
    // ONAY YOLU DA KARTLA AYNI KAPIDAN GEÇER (v1.509.0 / v1.512.0): `siparisKapat` işlem görmüş siparişi
    // İPTAL eder (fişler bağımsız kalır, ayrılan serbest kalır), boş siparişi siler; çöp kaydını da o alır.
    islerRef.current.siparisKapat(p.siparisId);
  } else if (tip === "uretimSil") {
    islerRef.current.uretimSil(p.uretimId, p.cascade);
  } else if (tip === "muhasebeHareketSil" || tip === "muhasebeHesapSil" || tip === "muhasebeCekSil" || tip === "muhasebeHareketGuncelle") {
    // nonce: aynı işlem iki kez onaylanırsa (ya da aynı parametrelerle tekrar gelirse) useEffect'in
    // bunu YENİ bir görev olarak görmesi için. Referans eşitliği yeterli olmazdı.
    setMuhasebeOnayliIslem({ tip, ...p, nonce: Date.now() });
  }
}

// KARAR ÖNCE KAYDEDİLİR, İŞLEM SONRA UYGULANIR (1.744.970, M15). Önceden işlem (ürün / cari / sipariş silme…) karar yazılmadan
// uygulanıyordu: sunucu kararı reddederse (M1507 — istek başka cihazda zaten karara bağlanmış; M1505 — oturum Yönetici değil) silme
// yapılmış, karar kaydedilmemiş olurdu. Şimdi işlem yalnız sunucu kararı kabul edince (bulut kapalıyken yerel yazma başarılıysa) uygulanır.
// Çift tık / iki karar: karar verilmiş istek yeniden karara bağlanmaz.
//
// REDDEDİLEN KARAR SONRAKİ YAZMAYLA GİTMEZ (1.744.971 — M15 tarayıcı ölçümü OE5/OE6'da bulundu). Onaylar tek liste olarak farkla yazılır;
// `onaySave` yerel listeyi yazmadan ÖNCE değiştirir. Bayat ekrandaki karar reddedilince (sürüm çakışması ya da M1507) karar yerel listede
// kalıyordu → aynı Yönetici'nin SONRAKİ kararında farkla birlikte yeniden gidiyordu; o yazma da çakışınca sunucuda yazılmış olan yeni karar
// (ör. "Onaylandı") "uygulanmadı" sayılıyordu: istek sunucuda onaylı, işlem (ürün silme) hiç yapılmamış ve panelde artık düğmesi yok.
// Şimdi yazma başarısızsa:
//   1. Sunucudaki satır tek okumayla sorulur (`onaylar?id=eq.…`). Satır BU kararı taşıyorsa (aynı durum + bu tıklamanın `kararTarihi`)
//      karar sunucuda demektir → işlem uygulanır (başka Yönetici'nin aynı kararı sayılmaz — tarih farklı; işlem iki kez uygulanmaz).
//   2. Değilse karar BIRAKILIR (SEÇİM): yerel listede istek karar öncesi hâline döner (fark belleği zaten karar öncesinde — düşen yazma
//      onu geri alır), bu satırın inceleme kaydı ve bekleyen kayıt defteri girdisi silinir (tablonun öteki bekleyenleri kalır) → kendiliğinden,
//      sonraki yazmayla ya da "Yeniden dene"yle GİTMEZ. Liste sunucudan tazelenir; ileti sunucudaki durumu söyler. Yerel kopya günlüğe yazılır.
//      Geçici hata (ağ / 5xx) da bırakılır: karar sonra kendiliğinden gitseydi işlem yine hiç uygulanmazdı. Yönetici kararı yeniden verir.
function onayaKarar(onayId, kararVer) {
  const istek = onaylar.find((o) => o.id === onayId);
  if (!istek) return;
  if (istek.durum !== "Bekliyor") { showToast(`Bu istek zaten karara bağlanmış (${istek.durum}).`); return; }
  showToast("Karar kaydediliyor…");
  if (onayBelirsizOku()[onayId]) { showToast("Bu isteğe verilen önceki kararın sonucu henüz bilinmiyor — sunucu sorulana kadar yeni karar verilmez."); return; }
  const kararTarihi = new Date().toISOString();
  // 972: gönderimden ÖNCE kayıt (yanıt kaybında kararın izi kalsın).
  onayBelirsizKoy(onayId, { kararVer, kararTarihi, istek, zaman: kararTarihi });
  const basarili = () => {
    onayBelirsizSil(onayId);
    if (kararVer === "Onaylandı") onayUygula(istek);
    showToast(kararVer === "Onaylandı" ? "İşlem onaylandı ve uygulandı" : "İşlem reddedildi");
  };
  onaySave(onaylar.map((o) => (o.id === onayId ? { ...o, durum: kararVer, kararTarihi } : o))).then(async (r) => {
    if (r && r.ok !== false) { basarili(); return; }
    let sunucu = null; let okundu = !supabaseAcikMi();   // bulut kapalıysa yazma yereldir — "sunucu" yok, sonuç bilinir (yazılmadı)
    if (supabaseAcikMi()) {
      try { const s = await supabaseIstek(`onaylar?id=eq.${encodeURIComponent(onayId)}&select=durum,veri`); sunucu = (Array.isArray(s) && s[0]) || null; okundu = true; } catch (e) { sunucu = null; }
    }
    // 972: sunucu satırı OKUNAMADI ve yazma kalıcı ret değil (ağ / 5xx / yanıt kaybı) → karar sunucuda olabilir. "KAYDEDİLMEDİ" denmez;
    // kayıt kalır, işlem uygulanmaz; yerel liste karar öncesine döner (sonraki yazmayla gitmesin), panel isteği karara kapatır.
    const belirsiz = !okundu && !(r && r.kaliciRet);
    if (sunucu && sunucu.durum === kararVer && sunucu.veri && sunucu.veri.kararTarihi === kararTarihi) {
      gunlukYaz(`Onay kararı yazma sonucu başarısız göründü ama sunucuda bu karar var: ${onayId} ${kararVer}`, "guvenlik", { onayId, kararVer, hata: r && r.hata });
      basarili(); if (bulutYenile) bulutYenile(["onaylar"]).catch(() => {});
      return;
    }
    if (!belirsiz) onayBelirsizSil(onayId);
    gunlukYaz(belirsiz ? `Onay kararının sonucu bilinmiyor (yanıt alınamadı), sunucu sorulacak: ${onayId} ${kararVer}` : `Onay kararı kaydedilmedi, bırakıldı: ${onayId} ${kararVer}`, "guvenlik", { onayId, kararVer, hata: r && r.hata, sunucuDurum: sunucu && sunucu.durum, yerelYedek: istek });
    try { if (typeof incelemeSil === "function") incelemeSil("onaylar", String(onayId)); } catch (e) { /* */ }
    try {
      const defter = (bekleyenKayitlariOku().onaylar) || null;
      if (defter) {
        const tut = new Set([...Object.keys(defter.ana || {}), ...Object.values(defter.cocuk || {}).flatMap((c) => Object.keys(c || {}))].filter((x) => x !== String(onayId)));
        bekleyenKayitTemizle("onaylar", tut);
        if (!(bekleyenKayitlariOku().onaylar)) bekleyenYazmaSil("onaylar:data");
      }
    } catch (e) { /* defter yoksa bırakılacak kayıt da yok */ }
    setOnaylar((cur) => {
      const geri = cur.map((o) => (o.id === onayId ? istek : o));
      // katman-muaf: bırakılan kararın YEREL kopyası karar öncesine döner; buluta gitmesi istenmeyen tam da bu (sunucu reddetti).
      guvenliYaz("onaylar:data", JSON.stringify(geri), true);
      return geri;
    });
    if (bulutYenile) bulutYenile(["onaylar"]).catch(() => {});
    const neden = r && r.cakisma ? "istek başka bir cihazda değişmiş (sürüm çakışması)" : String((r && r.hata) || "").replace(/^[^:]*?(M15\d\d:)/, "$1").slice(0, 160);
    if (belirsiz) {
      showToast(`Karar sonucu BİLİNMİYOR — sunucudan yanıt alınamadı (${neden.slice(0, 80)}). Karar sunucuya ulaşmış olabilir; işlem henüz UYGULANMADI. `
        + "Bağlantı gelince sunucu sorulacak: karar oradaysa işlem bir kez uygulanır, değilse istek yeniden karara açılır.");
      return;
    }
    showToast(`Karar sunucuya KAYDEDİLMEDİ — ${neden}${sunucu ? ` · sunucuda bu istek: ${sunucu.durum}` : ""} — işlem UYGULANMADI; karar bu cihazda geri alındı, gönderilmeyecek.`);
  });
}

// 972: sonucu bilinmeyen kararları sunucuya sorar (bkz. ONAY_BELIRSIZ_TABAN). Karar kendiliğinden yeniden GÖNDERİLMEZ; yalnız okunur.
const cozuluyorRef = useRef(false);
const onayBelirsizCoz = useCallback(async () => {
  if (cozuluyorRef.current || !hazir || !supabaseAcikMi()) return;
  const kayitlar = onayBelirsizOku();
  const idler = Object.keys(kayitlar);
  setOnayBelirsizIdler(idler);
  if (!idler.length) return;
  cozuluyorRef.current = true;
  try {
    for (const id of idler) {
      const k = kayitlar[id];
      let satir;
      try { const s = await supabaseIstek(`onaylar?id=eq.${encodeURIComponent(id)}&select=durum,veri`); if (!Array.isArray(s)) continue; satir = s[0] || null; }
      catch (e) { continue; }   // hâlâ okunamıyor — kayıt kalır
      const bizim = satir && satir.durum === k.kararVer && satir.veri && satir.veri.kararTarihi === k.kararTarihi;
      if (bizim) {
        // Kayıt silme + işlem AYNI eşzamanlı blokta: ikisinin arasında bekleme yok (çift uygulama / kayıp uygulama olmasın).
        onayBelirsizSil(id);
        if (k.kararVer === "Onaylandı") onayUygula(k.istek);
        gunlukYaz(`Sonucu bilinmeyen onay kararı sunucuda bulundu: ${id} ${k.kararVer}${k.kararVer === "Onaylandı" ? " — işlem uygulandı" : ""}`, "guvenlik", { onayId: id, kararVer: k.kararVer });
        showToast(k.kararVer === "Onaylandı"
          ? "Sonucu bilinmeyen onay kararı sunucuda bulundu — işlem şimdi uygulandı (bir kez)."
          : "Sonucu bilinmeyen ret kararı sunucuda bulundu — istek reddedildi olarak kayıtlı.");
      } else {
        onayBelirsizSil(id);
        const ne = !satir ? "istek sunucuda yok" : satir.durum === "Bekliyor" ? "karar sunucuya ulaşmamış" : `istek başka bir kararla kapanmış (${satir.durum})`;
        gunlukYaz(`Sonucu bilinmeyen onay kararı sunucuda YOK (${ne}): ${id} ${k.kararVer}`, "guvenlik", { onayId: id, kararVer: k.kararVer, sunucuDurum: satir && satir.durum });
        showToast(`Önceki onay kararı kaydedilmemiş — ${ne}; işlem bu cihazda UYGULANMADI.${satir && satir.durum === "Bekliyor" ? " İsteğe yeniden karar verin." : ""}`);
      }
    }
  } finally {
    cozuluyorRef.current = false;
    setOnayBelirsizIdler(Object.keys(onayBelirsizOku()));
    if (bulutYenile) bulutYenile(["onaylar"]).catch(() => {});
  }
}, [hazir, onayUygula, showToast, bulutYenile]);
useEffect(() => {
  const yenile = () => setOnayBelirsizIdler(Object.keys(onayBelirsizOku()));
  window.addEventListener("onay-belirsiz-degisti", yenile);
  return () => window.removeEventListener("onay-belirsiz-degisti", yenile);
}, []);
// Çözümleyici her çizimde yeniden kurulur (onayUygula güncel listeleri kullanır); tetikler onu ref'ten çağırır — yoksa sık yeniden çizimde
// bağımlılık değişip ilk zamanlayıcı hiç ateşlenmiyordu (ölçüldü: YK2b ilk koşu).
const cozRef = useRef(onayBelirsizCoz);
cozRef.current = onayBelirsizCoz;
useEffect(() => {
  if (!hazir) return undefined;
  const coz = () => { cozRef.current().catch(() => {}); };
  const ilk = setTimeout(coz, 1500);   // veriler yüklendikten kısa süre sonra (işlem ürün / cari listesini kullanır)
  const aralik = setInterval(() => { if (Object.keys(onayBelirsizOku()).length) coz(); }, 60000);
  const gorunur = () => { if (document.visibilityState === "visible") coz(); };
  window.addEventListener("online", coz); document.addEventListener("visibilitychange", gorunur);
  return () => { clearTimeout(ilk); clearInterval(aralik); window.removeEventListener("online", coz); document.removeEventListener("visibilitychange", gorunur); };
}, [hazir]);

// "Kaydedilemedi, tekrar deneyin" mesajı, sorunu ÇÖZMEK için hiçbir bilgi vermiyordu — üstelik
// "tekrar deneyin" yanlış yönlendirmeydi: boyut aşımında tekrar denemek hiçbir zaman işe yaramaz.
// Bu fonksiyon hatanın gerçek sebebini ve ne yapılması gerektiğini söyler.



  return {
    onaySave, onayIste, onayUygula, onayaKarar, onayliIslem, setOnayliIslem,
    muhasebeOnayliIslem, setMuhasebeOnayliIslem, onayBelirsizIdler, onayBelirsizCoz,
  };
}
