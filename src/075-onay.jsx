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
function useOnaySistemi(d) {
  const { onaylar, setOnaylar, aktifKullanici, showToast, siparisler, setSiparisler, islerRef, tanimlar, bulutYenile } = d;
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
  const kararTarihi = new Date().toISOString();
  const basarili = () => {
    if (kararVer === "Onaylandı") onayUygula(istek);
    showToast(kararVer === "Onaylandı" ? "İşlem onaylandı ve uygulandı" : "İşlem reddedildi");
  };
  onaySave(onaylar.map((o) => (o.id === onayId ? { ...o, durum: kararVer, kararTarihi } : o))).then(async (r) => {
    if (r && r.ok !== false) { basarili(); return; }
    let sunucu = null;
    if (supabaseAcikMi()) {
      try { const s = await supabaseIstek(`onaylar?id=eq.${encodeURIComponent(onayId)}&select=durum,veri`); sunucu = (Array.isArray(s) && s[0]) || null; } catch (e) { sunucu = null; }
    }
    if (sunucu && sunucu.durum === kararVer && sunucu.veri && sunucu.veri.kararTarihi === kararTarihi) {
      gunlukYaz(`Onay kararı yazma sonucu başarısız göründü ama sunucuda bu karar var: ${onayId} ${kararVer}`, "guvenlik", { onayId, kararVer, hata: r && r.hata });
      basarili(); if (bulutYenile) bulutYenile(["onaylar"]).catch(() => {});
      return;
    }
    gunlukYaz(`Onay kararı kaydedilmedi, bırakıldı: ${onayId} ${kararVer}`, "guvenlik", { onayId, kararVer, hata: r && r.hata, sunucuDurum: sunucu && sunucu.durum, yerelYedek: istek });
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
    showToast(`Karar sunucuya KAYDEDİLMEDİ — ${neden}${sunucu ? ` · sunucuda bu istek: ${sunucu.durum}` : ""} — işlem UYGULANMADI; karar bu cihazda geri alındı, gönderilmeyecek.`);
  });
}

// "Kaydedilemedi, tekrar deneyin" mesajı, sorunu ÇÖZMEK için hiçbir bilgi vermiyordu — üstelik
// "tekrar deneyin" yanlış yönlendirmeydi: boyut aşımında tekrar denemek hiçbir zaman işe yaramaz.
// Bu fonksiyon hatanın gerçek sebebini ve ne yapılması gerektiğini söyler.



  return {
    onaySave, onayIste, onayUygula, onayaKarar, onayliIslem, setOnayliIslem,
    muhasebeOnayliIslem, setMuhasebeOnayliIslem,
  };
}
