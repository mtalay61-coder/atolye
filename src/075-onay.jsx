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
//     Satır BU kararı (aynı durum + aynı `kararTarihi`) taşıyorsa: (973) kayıt "uygulama" aşamasına geçer ve işlem başlatılır; kayıt
//     ancak sunucu işlemin tamamlandığını gösterince silinir (bkz. UYGULAMA AŞAMASI — 972'de burada silinirdi: KS1b). Satır "Bekliyor" ise karar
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

// UYGULAMA AŞAMASI (1.744.973 — kullanıcı: "Kalıcı işlem kaydı, asıl işlemin sunucuda tamamlandığı doğrulanmadan kaldırılmasın … Belirsiz
// durumda kayıt korunsun; sunucuya sorularak tamamlandığı anlaşılsın veya kullanıcıya açık 'Tamamla/Yeniden dene' işlemi sunulsun. Yeni onay
// istemesin, mükerrer işlem üretmesin."). ÖLÇÜLDÜ (k1-ekran-onay-kesinti KS1b, 972): kayıt işlem başlarken siliniyordu; çöp niyeti gönderilip
// kaynak silme yazması ağa çıkmadan sayfa kapanınca istek "Onaylandı", ürün duruyor, niyet yayınlanmamış kalıyordu ve hiçbir şey onu
// tamamlamıyordu. Şimdi karar sunucuda doğrulanınca kayıt SİLİNMEZ, `asama: "uygulama"`ya geçer (işlemden ÖNCE yazılır) ve:
//   · işlemin ürettiği çöp kaydı (kimlik + içerik) AYNI eşzamanlı blokta kayda konur → "Tamamla" yeni çöp kaydı üretmez, sunucu `cop_yaz`
//     aynı kimlik + içerikte eşgüçlüdür (M14) — mükerrer çöp / niyet olmaz;
//   · kayıt yalnız sunucu okuması işlemin TAMAMLANDIĞINI gösterince silinir (`ONAY_DOGRULAYICI`: kaynak satır sunucuda yok). "Uygulandı"
//     iletisi ancak o zaman çıkar;
//   · satır sunucuda hâlâ varsa kayıt kalır, panelde "Tamamla / Yeniden dene" (aynı çöp kaydıyla, yeni onay istemeden; yerelde kaynak
//     zaten yoksa yeniden silmez — yazma bekleyen kayıtlardadır);
//   · DOĞRULAYICISI OLMAYAN türler (sipariş/üretim silme, muhasebe işlemleri) kendiliğinden "uygulandı" sayılmaz: kayıt kalır, panelde
//     "sunucuda doğrulanamıyor" görünür; yalnız kullanıcı kontrol edip kapatabilir (günlüğe yazılır). Bunlar yeniden ÇALIŞTIRILMAZ —
//     yeniden çalıştırmanın tekrar üretmediği kanıtlanmadı (ör. İptal siparişte `siparisKapat` siler).
// SINIR (ölçülmedi): iki ayrı cihazın aynı belirsiz işlemi birlikte çözmesi; kayıt cihaz + kullanıcıya bağlı (158 sahip kovası).
const ONAY_DOGRULAYICI = {
  urunSil: (p) => `urunler?id=eq.${encodeURIComponent(p.productId)}&select=id`,
  cariSil: (p) => `cariler?id=eq.${encodeURIComponent(p.cariId)}&select=id`,
};
// "Başlatıldı" iletisi türe göre: doğrulayıcısı olmayan türde "doğrulanınca bildirilecek" denmez (hiç doğrulanmayacak). 974'ten beri bulut
// açıkken yalnız ürün / cari silme bu yoldan geçer (öteki türler sunucuda uygulanır — aşağıda).
function onayBaslatildiIletisi(istek, bas) {
  const tip = istek && istek.uygulaTipi;
  if (ONAY_DOGRULAYICI[tip]) return `${bas} — işlem başlatıldı; sunucuda doğrulanınca bildirilecek.`;
  return `${bas} — işlem başlatıldı. Bu türün sonucu sunucuda otomatik doğrulanamıyor: onay panelinden kontrol edip kaydı kapatın.`;
}

// SUNUCUDA UYGULANAN ONAYLAR (1.744.974, M18 — kullanıcı: "Mali onayları ekranın açık olmasına bağlı olmaktan çıkar. … İşlem başlamadan
// kalıcı kayda alınsın; sunucu sonucu doğrulanmadan tamamlandı sayılmasın. Ret, hiç gönderilmeme ve sonucu belirsiz durumlar ayrı
// gösterilsin. Yenileme, ekranın kapalı olması, yanıt kaybı ve iki ayrı cihazda aynı işlemin tamamlanması mükerrer mali hareket üretmesin.
// Bu güvence sunucuda sağlansın."). ÖLÇÜLDÜ (973, KS3a): muhasebe onayı yalnız Muhasebe ekranı açıkken çalışıyordu; ekran kapalıyken onaylanıp
// sayfa yenilenince HİÇ uygulanmıyordu. Şimdi bulut açıkken bu altı türde karar + işlem TEK sunucu çağrısı (`onay_karar_uygula`, M18):
//   · istek kimliği onaya bağlı ve kalıcı (`ou:<onay>`; saat değil), karar zamanı ayrıca gider; kayıt GÖNDERİMDEN ÖNCE yazılır
//     (`asama: "sunucu"`, `gonderim` zamanı) — `gonderim` yoksa istek kesinlikle gönderilmemiştir;
//   · sunucu isteğin açıldığı andaki hedef görüntüsünü saklar; kayıt sonradan değiştiyse uygulamaz ("istek açıldıktan sonra kayıt değişti");
//     aynı onay ikinci kez gelirse (yeniden deneme, yanıt kaybı, başka cihaz) işlem yapmaz, kayıtlı sonucu döner ("zaten");
//   · SONUÇ: uygulandı / zaten → kayıt silinir, "uygulandı (bir kez)"; RET (4xx, sunucu tek işlemde geri aldı) → kayıt silinir, istek
//     "Bekliyor" kalır, ileti nedeni söyler; GÖNDERİLMEDİ (yazma kapısı) ve BELİRSİZ (ağ / 5xx) → kayıt kalır, çözümleyici aynı istek
//     kimliğiyle kendiliğinden yeniden gönderir (sunucu eşgüçlü — mükerrer işlem olmaz); İNCELEME (M18 öncesi verilmiş karar) → kayıt kalır,
//     kullanıcı kapatabilir ama kapatma "uygulandı" SAYILMAZ;
//   · Muhasebe ekranına bağımlılık yok; sipariş / üretim silme onayı sunucuda UYGULANMAZ (inceleme — tekrar denemenin farklı iş yapabildiği
//     yerel yol kapandı; bu istekleri bugün açan istemci yolu da yok).
// Bulut KAPALIYKEN eski yerel yol (sunucu yok).
const ONAY_SUNUCU_TIPLERI = ["muhasebeHareketSil", "muhasebeHareketGuncelle", "muhasebeHesapSil", "muhasebeCekSil", "siparisSil", "uretimSil"];
function onaySunucudaMi(istek) { return !!(istek && ONAY_SUNUCU_TIPLERI.includes(istek.uygulaTipi)); }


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
// Dönüş (1.744.973): ürün/cari silmede { durum, copKayit } (087); öteki türlerde undefined. `secenek.copKayit`: "Tamamla" ilk denemenin
// çöp kaydını yeniden kullanır. `secenek.onayId`: muhasebe görevi bitince kayda işaret konur (yalnız yerel çalışma — sunucu doğrulaması değil).
function onayUygula(istek, secenek) {
  const { uygulaTipi: tip, uygulaParametreleri: p } = istek;
  const sec = secenek || {};
  if (tip === "urunSil") {
    return islerRef.current.urunSilCascade(p.productId, { copKayit: sec.copKayit, sessiz: !!sec.onayId });
  } else if (tip === "cariSil") {
    return islerRef.current.cariSilCascade(p.cariId, { copKayit: sec.copKayit, sessiz: !!sec.onayId });
  } else if (tip === "siparisSil") {
    // ONAY YOLU DA KARTLA AYNI KAPIDAN GEÇER (v1.509.0 / v1.512.0): `siparisKapat` işlem görmüş siparişi
    // İPTAL eder (fişler bağımsız kalır, ayrılan serbest kalır), boş siparişi siler; çöp kaydını da o alır.
    islerRef.current.siparisKapat(p.siparisId);
  } else if (tip === "uretimSil") {
    islerRef.current.uretimSil(p.uretimId, p.cascade);
  } else if (tip === "muhasebeHareketSil" || tip === "muhasebeHesapSil" || tip === "muhasebeCekSil" || tip === "muhasebeHareketGuncelle") {
    // nonce: aynı işlem iki kez onaylanırsa (ya da aynı parametrelerle tekrar gelirse) useEffect'in
    // bunu YENİ bir görev olarak görmesi için. Referans eşitliği yeterli olmazdı.
    setMuhasebeOnayliIslem({ tip, ...p, nonce: Date.now(), onayId: sec.onayId || null });
  }
  return undefined;
}

// İşlemi başlatır; kaydı silmez (bkz. UYGULAMA AŞAMASI). Kayıt işlemden ÖNCE "uygulama" aşamasına yazılır; çöp kaydı aynı eşzamanlı blokta
// eklenir (yazmalar ağa sonra çıkar — sayfa bu ikisinin arasında kapanamaz).
const [onayUygulamaDurum, setOnayUygulamaDurum] = useState({});
function onayUygulamaBaslat(id, k, neden) {
  const once = onayBelirsizOku()[id] || k;
  const kayit = { ...once, asama: "uygulama", deneme: (once.deneme || 0) + 1, uygulamaZamani: new Date().toISOString() };
  onayBelirsizKoy(id, kayit);
  const sonuc = onayUygula(kayit.istek, { copKayit: kayit.copKayit, onayId: id });
  if (sonuc && sonuc.copKayit && !kayit.copKayit) onayBelirsizKoy(id, { ...kayit, copKayit: sonuc.copKayit });
  gunlukYaz(`Onaylı işlem başlatıldı (${neden}, deneme ${kayit.deneme}): ${id} ${kayit.istek.uygulaTipi}${sonuc ? ` — ${sonuc.durum}` : ""}`, "guvenlik", { onayId: id, deneme: kayit.deneme, sonuc: sonuc && sonuc.durum });
  setOnayUygulamaDurum((d) => ({ ...d, [id]: ONAY_DOGRULAYICI[kayit.istek.uygulaTipi] ? "dogrulaniyor" : "dogrulanamaz" }));
  [2500, 6000, 15000].forEach((ms) => setTimeout(() => { dogrulaRef.current(id).catch(() => {}); }, ms));
  return sonuc;
}

// Sunucu okumasıyla işlemin tamamlanıp tamamlanmadığını sorar. Yalnız "tamam"da kayıt silinir ve "uygulandı" denir.
const dogrulaniyorRef = useRef({});
async function onayUygulamaDogrula(id) {
  const k = onayBelirsizOku()[id];
  if (!k || k.asama !== "uygulama" || dogrulaniyorRef.current[id]) return null;
  const yol = ONAY_DOGRULAYICI[k.istek.uygulaTipi];
  if (!yol) { setOnayUygulamaDurum((d) => ({ ...d, [id]: "dogrulanamaz" })); return "dogrulanamaz"; }
  if (!supabaseAcikMi()) return null;
  dogrulaniyorRef.current[id] = true;
  try {
    let s;
    try { s = await supabaseIstek(yol(k.istek.uygulaParametreleri || {})); } catch (e) { s = null; }
    if (!Array.isArray(s)) { setOnayUygulamaDurum((d) => ({ ...d, [id]: "okunamadi" })); return "okunamadi"; }
    if (!onayBelirsizOku()[id]) return null;   // bu arada başka yol kapattı
    if (s.length === 0) {
      onayBelirsizSil(id);
      setOnayUygulamaDurum((d) => { const x = { ...d }; delete x[id]; return x; });
      gunlukYaz(`Onaylı işlem sunucuda doğrulandı (kaynak satır yok): ${id} ${k.istek.uygulaTipi} — deneme ${k.deneme || 1}`, "guvenlik", { onayId: id, deneme: k.deneme });
      showToast("Onaylanan işlem sunucuda doğrulandı — uygulandı (bir kez).");
      return "tamam";
    }
    setOnayUygulamaDurum((d) => ({ ...d, [id]: "eksik" }));
    return "eksik";
  } finally { delete dogrulaniyorRef.current[id]; }
}
const dogrulaRef = useRef(onayUygulamaDogrula);
dogrulaRef.current = onayUygulamaDogrula;

// "Tamamla / Yeniden dene": yeni onay istemez; ilk denemenin çöp kaydıyla aynı işlemi yeniden başlatır. Önce sunucu sorulur — tamamlanmışsa
// yeniden çalıştırılmaz. Yerelde kaynak zaten yoksa silme yazması bekleyen kayıtlardadır; yeniden silinmez.
async function onayUygulamaTamamla(id) {
  const k = onayBelirsizOku()[id];
  if (!k || k.asama !== "uygulama") return;
  if (!ONAY_DOGRULAYICI[k.istek.uygulaTipi]) { showToast("Bu işlem türü için sonuç sunucuda doğrulanamıyor — yeniden çalıştırılmaz. Kontrol edip kaydı kapatın."); return; }
  const d = await onayUygulamaDogrula(id);
  if (d === "tamam" || d === null) return;
  if (d === "okunamadi") { showToast("Sunucu okunamadı — işlem yeniden denenmedi; bağlantı gelince yeniden sorulur."); return; }
  const sonuc = onayUygulamaBaslat(id, k, "Tamamla");
  if (sonuc && sonuc.durum === "yok") showToast("Kayıt bu cihazda zaten silinmiş; silme yazması gönderilmeyi bekliyor (bekleyen kayıtlar). Sunucu yeniden sorulacak.");
  else if (sonuc && sonuc.durum === "engel") showToast("İşlem şu an uygulanamıyor (bağlantılı kayıt var) — kayıt korunuyor.");
}

// Kullanıcı kontrol edip kaydı kapatır (doğrulayıcısı olmayan türler ya da artık uygulanamayan işlem). İşlem yapılmaz; günlüğe yazılır.
function onayUygulamaKapat(id) {
  const k = onayBelirsizOku()[id];
  if (!k) return;
  // 974: sunucuda uygulanan türde yalnız İNCELEME kaydı kapatılır; gönderilmedi / belirsiz kayıt sunucu sonucu gelmeden kapatılmaz.
  if (onaySunucudaMi(k.istek) && k.asama !== "inceleme" && k.asama !== "uygulama") { showToast("Bu kaydın sonucu sunucudan gelecek — kapatılamaz. «Sunucuya sor»."); return; }
  const ok = typeof window.confirm !== "function" || window.confirm("Bu onaylı işlemin sonucunu kontrol ettiniz mi? Kayıt kapatılır, işlem YENİDEN ÇALIŞTIRILMAZ ve UYGULANMIŞ SAYILMAZ.");
  if (!ok) return;
  onayBelirsizSil(id);
  setOnayUygulamaDurum((d) => { const x = { ...d }; delete x[id]; return x; });
  gunlukYaz(`Onaylı işlem kaydı kullanıcı tarafından kapatıldı (sunucu doğrulaması olmadan — uygulandı SAYILMAZ): ${id} ${k.istek.uygulaTipi}`, "guvenlik", { onayId: id, deneme: k.deneme, asama: k.asama || null, neden: k.neden || null, maliYerelBitti: !!k.maliYerelBitti });
  showToast("Kayıt kapatıldı — işlem uygulanmış SAYILMADI, sonucu sunucuda doğrulanmadı (günlüğe yazıldı).");
}

// Muhasebe modülü görevi bitirince: yalnız "bu cihazda çalıştı" işareti. Sunucu doğrulaması DEĞİL — kayıt kalır.
function onayMaliYerelBitti(gorev) {
  const id = gorev && gorev.onayId;
  const k = id && onayBelirsizOku()[id];
  if (k) onayBelirsizKoy(id, { ...k, maliYerelBitti: new Date().toISOString() });
}

// 974 (M18): karar + işlem sunucuda tek çağrı. Dönüş: "uygulandi" | "inceleme" | "ret" | "belirsiz" | "gonderilmedi" | "m18yok" | null.
const sunucuGidiyorRef = useRef({});
async function onaySunucuUygula(id, k0, neden) {
  if (!supabaseAcikMi() || sunucuGidiyorRef.current[id]) return null;
  const once = onayBelirsizOku()[id] || k0;
  if (!once || !once.istek) return null;
  const kayit = { ...once, asama: "sunucu", istekId: `ou:${id}`, gonderim: new Date().toISOString(), deneme: (once.deneme || 0) + 1 };
  onayBelirsizKoy(id, kayit);   // gönderimden ÖNCE (sayfa istek yoldayken kapanırsa da kalır)
  sunucuGidiyorRef.current[id] = true;
  setOnayUygulamaDurum((d) => ({ ...d, [id]: "gonderiliyor" }));
  let yanit = null; let hata = null;
  try {
    yanit = await supabaseIstek("rpc/onay_karar_uygula", { method: "POST",
      body: JSON.stringify({ p: { onay_id: id, istek_id: kayit.istekId, karar_tarihi: kayit.kararTarihi } }) });
  } catch (e) { hata = e; } finally { delete sunucuGidiyorRef.current[id]; }
  const tip = kayit.istek.uygulaTipi;
  const durumKoy = (x) => setOnayUygulamaDurum((d) => ({ ...d, [id]: x }));
  const temizle = () => { onayBelirsizSil(id); setOnayUygulamaDurum((d) => { const x = { ...d }; delete x[id]; return x; }); };
  const iz = (ne, ek) => gunlukYaz(`Onaylı işlem sunucuda (${neden}, deneme ${kayit.deneme}): ${id} ${tip} — ${ne}`, "guvenlik", { onayId: id, istekId: kayit.istekId, deneme: kayit.deneme, ...(ek || {}) });
  if (!hata && yanit && (yanit.durum === "uygulandi" || yanit.durum === "zaten")) {
    temizle(); iz(yanit.durum, { sonuc: yanit.sonuc });
    showToast(yanit.durum === "zaten" ? "Onaylanan işlem sunucuda daha önce uygulanmıştı — yeniden yapılmadı (bir kez)." : "Onaylanan işlem sunucuda uygulandı (bir kez).");
    if (bulutYenile) bulutYenile(["onaylar", "muhasebe", "cariler", "fisDefteri", "cop"]).catch(() => {});
    return "uygulandi";
  }
  if (!hata && yanit && yanit.durum === "inceleme") {
    // Eski karar (sunucuda "Onaylandı", uygulama kaydı yok) kalır; öteki nedenlerde istek "Bekliyor" — Yönetici reddeder, kayıt gerekmez.
    if (yanit.neden === "eski-onay") { onayBelirsizKoy(id, { ...kayit, asama: "inceleme", neden: yanit.neden, ileti: yanit.ileti }); durumKoy("inceleme"); }
    else temizle();
    iz(`inceleme (${yanit.neden})`);
    showToast(`İşlem UYGULANMADI — inceleme: ${yanit.ileti || yanit.neden}`);
    if (bulutYenile) bulutYenile(["onaylar"]).catch(() => {});
    return "inceleme";
  }
  const metin = String((hata && hata.message) || (yanit ? JSON.stringify(yanit).slice(0, 120) : "yanıt yok"));
  if (hata && hata.yazmaKapisi) {
    onayBelirsizKoy(id, { ...kayit, gonderim: null }); durumKoy("gonderilmedi"); iz("gönderilmedi", { hata: metin.slice(0, 160) });
    showToast(`Onay sunucuya GÖNDERİLMEDİ (${metin.slice(0, 80)}) — işlem yapılmadı; bağlantı gelince aynı istek kimliğiyle gönderilir.`);
    return "gonderilmedi";
  }
  if (hata && (hata.httpDurum === 404 || hata.kod === "PGRST202")) {
    // Sunucuda M18 yok: işlem yapılmadı. Yeni karar kaydı silinir; eski (973) kaydı olduğu gibi kalır (sessizce düşmesin).
    if (neden === "karar") temizle(); else { onayBelirsizKoy(id, once); durumKoy("m18yok"); }
    iz("sunucuda onay_karar_uygula yok", { hata: metin.slice(0, 160) });
    showToast("Sunucuda onay uygulama işlevi yok (M18 kurulmamış) — işlem YAPILMADI, karar yazılmadı.");
    return "m18yok";
  }
  const kesinRet = hata && !hata.agHatasi && !hata.agGecidi && (hata.kaliciRet || (hata.httpDurum >= 400 && hata.httpDurum < 500));
  if (kesinRet) {
    temizle(); iz("ret", { hata: metin.slice(0, 200) });
    showToast(`Sunucu işlemi UYGULAMADI — ${metin.replace(/\s*\[M18\d\d\]$/, "").slice(0, 220)} İstek bekliyor; gerekirse reddedin.`);
    if (bulutYenile) bulutYenile(["onaylar"]).catch(() => {});
    return "ret";
  }
  durumKoy("belirsiz"); iz("sonuç belirsiz", { hata: metin.slice(0, 160) });
  showToast(`Onaylanan işlemin sonucu BİLİNMİYOR — sunucudan yanıt alınamadı (${metin.slice(0, 80)}). İşlem yapılmış olabilir; aynı istek kimliğiyle yeniden sorulacak (sunucu işlemi bir kez yapar).`);
  return "belirsiz";
}
const sunucuUygulaRef = useRef(onaySunucuUygula);
sunucuUygulaRef.current = onaySunucuUygula;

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
  // 974 (M18): bu türlerde "Onaylandı" ayrıca yazılmaz — karar ve işlem sunucuda tek işlemde (bkz. SUNUCUDA UYGULANAN ONAYLAR). Ret eski yoldan.
  if (kararVer === "Onaylandı" && supabaseAcikMi() && onaySunucudaMi(istek)) {
    showToast("Onaylanan işlem sunucuda uygulanıyor…");
    onaySunucuUygula(onayId, { kararVer, kararTarihi, istek, zaman: kararTarihi }, "karar");
    return;
  }
  // 972: gönderimden ÖNCE kayıt (yanıt kaybında kararın izi kalsın).
  onayBelirsizKoy(onayId, { kararVer, kararTarihi, istek, zaman: kararTarihi });
  const basarili = () => {
    // 973: bulut açıkken onay işlemi kaydı silmez — sunucu doğrulaması bekler (bkz. UYGULAMA AŞAMASI). Bulut kapalıyken sunucu yok: eski yol.
    if (kararVer === "Onaylandı" && supabaseAcikMi()) {
      onayUygulamaBaslat(onayId, { kararVer, kararTarihi, istek, zaman: kararTarihi }, "karar");
      showToast(onayBaslatildiIletisi(istek, "Karar kaydedildi"));
      return;
    }
    onayBelirsizSil(onayId);
    if (kararVer === "Onaylandı") onayUygula(istek);
    showToast(kararVer === "Onaylandı" ? "İşlem onaylandı ve bu cihazda uygulandı (bulut kapalı — sunucu yok)" : "İşlem reddedildi");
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
        + "Bağlantı gelince sunucu sorulacak: karar oradaysa işlem başlatılır (sonucu sunucuda doğrulanır), değilse istek yeniden karara açılır.");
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
      if (k.asama === "sunucu") { await sunucuUygulaRef.current(id, k, "çözümleyici"); continue; }   // 974: gönderilmedi / belirsiz → aynı kimlikle
      if (k.asama === "inceleme") continue;   // 974: yalnız kullanıcı kapatır (uygulandı sayılmaz)
      // 973 biçimi mali / sipariş / üretim kaydı: sunucuya sorulur — M18 "eski onay" der → inceleme (sessizce tamamlanmaz).
      if (k.asama === "uygulama" && onaySunucudaMi(k.istek)) { await sunucuUygulaRef.current(id, k, "eski kayıt (973)"); continue; }
      if (k.asama === "uygulama") { await onayUygulamaDogrula(id); continue; }   // 973: karar zaten doğrulandı; yalnız işlem sonucu sorulur
      let satir;
      try { const s = await supabaseIstek(`onaylar?id=eq.${encodeURIComponent(id)}&select=durum,veri`); if (!Array.isArray(s)) continue; satir = s[0] || null; }
      catch (e) { continue; }   // hâlâ okunamıyor — kayıt kalır
      const bizim = satir && satir.durum === k.kararVer && satir.veri && satir.veri.kararTarihi === k.kararTarihi;
      if (bizim) {
        // 973: onayda kayıt SİLİNMEZ — "uygulama" aşamasına geçer (işlemden önce yazılır); sunucu işlemin tamamlandığını gösterince silinir.
        // Sayfa işlemin ortasında kapanırsa sonraki açılışta karar yeniden uygulanmaz, yalnız sonuç sorulur (ya da "Tamamla").
        if (k.kararVer === "Onaylandı" && onaySunucudaMi(k.istek)) { await sunucuUygulaRef.current(id, k, "çözümleyici (eski karar)"); continue; }
        if (k.kararVer === "Onaylandı") onayUygulamaBaslat(id, k, "çözümleyici");
        else onayBelirsizSil(id);
        gunlukYaz(`Sonucu bilinmeyen onay kararı sunucuda bulundu: ${id} ${k.kararVer}${k.kararVer === "Onaylandı" ? " — işlem başlatıldı (doğrulama bekliyor)" : ""}`, "guvenlik", { onayId: id, kararVer: k.kararVer });
        showToast(k.kararVer === "Onaylandı"
          ? onayBaslatildiIletisi(k.istek, "Sonucu bilinmeyen onay kararı sunucuda bulundu")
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
}, [hazir, onayUygula, onayUygulamaDogrula, onayUygulamaBaslat, showToast, bulutYenile]);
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



  // Panel için uygulama aşamasındaki kayıtlar (istek sunucuda "Onaylandı" — bekleyen listede görünmez).
  const onayUygulamaKayitlari = onayBelirsizIdler
    .map((id) => {
      const k = onayBelirsizOku()[id];
      if (!k || !["uygulama", "sunucu", "inceleme"].includes(k.asama)) return null;
      const durum = k.asama === "inceleme" ? "inceleme"
        : k.asama === "sunucu" ? (onayUygulamaDurum[id] || (k.gonderim ? "belirsiz" : "gonderilmedi"))
        : onayUygulamaDurum[id] || (onaySunucudaMi(k.istek) ? "eskiKayit" : ONAY_DOGRULAYICI[k.istek.uygulaTipi] ? "dogrulaniyor" : "dogrulanamaz");
      return { id, istek: k.istek, deneme: k.deneme || 1, maliYerelBitti: k.maliYerelBitti || null, sunucuda: onaySunucudaMi(k.istek), ileti: k.ileti || null, durum };
    })
    .filter(Boolean);
  return {
    onaySave, onayIste, onayUygula, onayaKarar, onayliIslem, setOnayliIslem,
    muhasebeOnayliIslem, setMuhasebeOnayliIslem, onayBelirsizIdler, onayBelirsizCoz,
    onayUygulamaKayitlari, onayUygulamaTamamla, onayUygulamaKapat, onayMaliYerelBitti,
  };
}
