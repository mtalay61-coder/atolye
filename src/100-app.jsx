// SEKME İKONLARI (v1.589.0 — kullanıcı: "sekmeler logo ile ve renkli olsun"): üst şeritteki sayfa ve kayıt
// sekmeleri menüdeki ikonun küçüğüyle; Lucide bileşenleri 000'da içe aktarılıyor. Rengi 015 MODUL_RENK / pencereRengi.
const SEKME_IKON_BILESENI = {
  anasayfa: Home, tanimlar: Settings, stok: Boxes, mamulstok: Package, fiyatlistesi: Tag, depo: Layers, paketleme: PackageCheck, sevkiyat: Truck, alissatis: ArrowLeftRight,
  uretim: Hammer, modelhane: Palette, planlama: Compass, siparis: ClipboardList, satinalma: PackageCheck,
  cari: Users, muhasebe: Wallet, cekler: Receipt, odemetahsilat: ArrowDownCircle, odemerapor: TrendingUp, bankaexcel: Upload, mutabakat: FileText, finansrapor: TrendingUp, gelirgider: FileText, fisler: FileText,
  gorevler: ClipboardList, gunluk: ScrollText, kilavuz: BookOpen, atolye: ScanLine,
};
function sekmeIkonu(anahtar) {
  const B = SEKME_IKON_BILESENI[anahtar] || FileText;
  return <B size={13} />;
}
const PENCERE_IKON_BILESENI = {
  urun: Boxes, recete: Scissors, maliyet: Tag, fis: FileText, "stok-fisi": FileText, fatura: ScrollText, cek: Receipt,
  ekstre: Users, siparis: ClipboardList, uretim: Hammer, "depo-satinal": Compass, "depo-alis": PackageCheck,
};
function pencereIkonu(p) {
  const B = PENCERE_IKON_BILESENI[(p || {}).tip] || FileText;
  return <B size={13} />;
}

// FİRMA KAPISI (v1.643.0 — kullanıcı: "Firma adı benim şuan kullandığım dahil herkeste istensin, standart olsun"):
// cihazda firma seçimi yoksa uygulamanın HİÇBİR parçası çalışmaz — yalnız firma kodu ekranı. Kapı uygulama bileşeninin
// DIŞINDA: içeride erken dönüş olsaydı yükleme efektleri yine çalışır, varsayılan projeye bağlanıp yerel veri açardı.
export default function AtolyeERP() {
  const secim = firmaSecimiOku();
  if (!secim) return <FirmaGirisEkrani />;
  // DEMO (v1.645.0, 034): örnek veri demo deposuna yazılmadan uygulama açılmaz (yükleme boş depoyu okumasın).
  // TEK SEKME (v1.744.172, 099 `SekmeKapisi`): firma kapısından sonra, uygulama bileşeninin DIŞINDA — kilitli sekmede yükleme efektleri hiç çalışmaz.
  if (secim.demo) return <SekmeKapisi><DemoKapisi><AtolyeUygulamasi /></DemoKapisi></SekmeKapisi>;
  return <SekmeKapisi><AtolyeUygulamasi /></SekmeKapisi>;
}

function AtolyeUygulamasi() {
  useFonts();
  // ---- SEKME KURALI (kullanıcı, 6 Eylül) --------------------------------------------------
  //
  // "Soldaki pencereden açılan her sayfa açık kalsın, bir sonraki sayfa onu ezmesin, üstte açık
  // sekmeler olsun. Bu bundan sonra NET KURAL olsun. Bir ekrandan bir yere geçiş var ise, geçiş
  // yapılan ekran kapatılınca önceki ekrana geri dönsün."
  //
  // Modüller zaten `display:none` ile gizleniyor, yani sekme değiştirmek form state'ini
  // KAYBETTİRMİYORDU — eksik olan şey açık sayfaların GÖRÜNMESİ ve kapatılabilmesiydi.
  // Kullanıcı hangi sayfaları açtığını sol menüye bakarak hatırlamak zorundaydı.
  //
  // `setTab` sarmalandı: her çağrı sekmeyi listeye ekliyor ve geçmişe yazıyor. Uygulamada
  // ~50 `setTab` çağrısı var; her birini elle değiştirmek, birini atlamak demekti.
  // YENİLEMEDE EKRAN KORUNUYOR (25 Eylül, v1.448.0 — bkz. `arayuzDurumuOku`): sekmeler ve canlı
  // pencereler sayfa yenilenince geri geliyor. İlk değerler kayıttan; kayıt yoksa ana sayfa.
  const kayitliArayuz = useRef(arayuzDurumuOku()).current;
  // Kayıtlı sekmelerde alan ekranları (eski sürümden "muhasebe", "cekler"…) tek sayfa sekmesine katlanır (v1.645.12).
  const sayfaSekmesi = (k) => SAYFA_SEKMESI_ALANI[k] || k;
  const [tab, setTabHam] = useState(kayitliArayuz ? sayfaSekmesi(kayitliArayuz.tab) : "anasayfa");
  const katla = (liste) => Array.from(new Set((liste || []).map(sayfaSekmesi)));
  const [acikSekmeler, setAcikSekmeler] = useState(kayitliArayuz ? katla(kayitliArayuz.acikSekmeler) : ["anasayfa"]);
  // Ziyaret sırası. Sekme kapatılınca ÖNCEKİNE dönmek için gerekiyor: liste sırası "hangi sırayla
  // açıldı"yı söyler, "en son neredeydim"i değil.
  const sekmeGecmisi = useRef(kayitliArayuz ? katla(kayitliArayuz.sekmeGecmisi) : ["anasayfa"]);
  // Alanın son açık ekranı: menüden ya da üst şeritten Ödeme & Tahsilat'a dönünce kalınan yer (Kasa & Banka, Rapor…) açılır.
  const alanSonEkranRef = useRef(kayitliArayuz && SAYFA_SEKMESI_ALANI[kayitliArayuz.tab] ? kayitliArayuz.tab : null);

  // `dogrudan`: alanın kendi sekme şeridi / bağlantıları — istenen ekran açılır, "son ekrana dön" uygulanmaz.
  const setTab = useCallback((anahtar, dogrudan) => {
    if (!anahtar) return;
    let ekran = anahtar;
    if (anahtar === "odemetahsilat" && !dogrudan && alanSonEkranRef.current) ekran = alanSonEkranRef.current;
    if (SAYFA_SEKMESI_ALANI[ekran] || ekran === "odemetahsilat") alanSonEkranRef.current = ekran;
    const sayfa = SAYFA_SEKMESI_ALANI[ekran] || ekran;
    setTabHam(ekran);
    setAcikSekmeler((prev) => (prev.includes(sayfa) ? prev : [...prev, sayfa]));
    sekmeGecmisi.current = [...sekmeGecmisi.current.filter((k) => k !== sayfa), sayfa];
  }, []);

  const sekmeKapat = useCallback((anahtar) => {
    // ANA SAYFA KAPANMIYOR: her sekme kapandığında dönülecek bir yer kalmalı.
    if (anahtar === "anasayfa") return;
    setAcikSekmeler((prev) => {
      const kalan = prev.filter((k) => k !== anahtar);
      sekmeGecmisi.current = sekmeGecmisi.current.filter((k) => k !== anahtar);
      setTabHam((aktif) => {
        if ((SAYFA_SEKMESI_ALANI[aktif] || aktif) !== anahtar) return aktif;
        // "Kapatılınca önceki ekrana dön": geçmişte hâlâ açık olan son sekme.
        const onceki = [...sekmeGecmisi.current].reverse().find((k) => kalan.includes(k));
        return onceki || "anasayfa";
      });
      return kalan.length > 0 ? kalan : ["anasayfa"];
    });
  }, []);
  const [siparisHedefId, setSiparisHedefId] = useState(null);
  // Başka bir modülden bir ürüne (ve gerekirse belirli bir sekmesine) yönlendirme.
  // Yalnızca pencere açmak yetmiyor: ürün kartını GÖSTEREN durum Stok modülünün içinde, bu yüzden
  // hedef oraya iletilir ve Stok sekmesine geçilir.
  const [stokHedefUrunId, setStokHedefUrunId] = useState(null);
  const [stokHedefSekme, setStokHedefSekme] = useState(null);

  // Nereden gelindiği. Kullanıcı sipariş girerken reçeteye atladığında, işi bitince elle sekme
  // aramak zorunda kalmamalı — hele ki kaydedilmemiş bir sipariş formu doldurmuşsa, o formu
  // bulmak için doğru sekmeyi hatırlaması gerekir.
  // Not: modüller display:none ile gizlendiği için form state'i korunur; sekmeye dönmek yeterlidir.
  const [donusHedefi, setDonusHedefi] = useState(null); // { tab, etiket } | null

  const uruneGit = useCallback((urunId, sekme, donus) => {
    setStokHedefUrunId(urunId);
    setStokHedefSekme(sekme || null);
    setDonusHedefi(donus || null);
    setTab("stok");
  }, []);

  const donusYap = useCallback(() => {
    if (!donusHedefi) return;
    setTab(donusHedefi.tab);
    setDonusHedefi(null);
  }, [donusHedefi]);
  const [uretimHedefId, setUretimHedefId] = useState(null);
  const [loading, setLoading] = useState(true);
  // Boş değilse: açılışta veri okunamadı, yazma kilitli. Ekranın tepesinde kalıcı uyarı gösterilir.
  const [veriKilidiSebep, setVeriKilidiSebep] = useState("");
  // ÇÖP KUTUSU: silinen her kaydın tam kopyası + kim/ne zaman/neden bilgisi. İki işi birden görür:
  // (1) denetim kaydı — "bu sipariş nereye gitti?" sorusunun cevabı, (2) geri yükleme.
  const [cop, setCop] = useState([]);
  // KOLİLER — paketleme defteri. Ayrı anahtarda: koli kaydı stok ya da siparişin alt kırılımı
  // değil, kendi başına bir belge (içinde farklı ürünler olabiliyor).
  const [koliler, setKoliler] = useState([]);
  // GÖREVLER (14 Eylül): koliler/muhasebe gibi tekil tablo; buluttan okunur, yerel kopya yedek.
  // FİŞ DEFTERİ (15 Eylül, Adım 1): her fişin tek kaydı. Doğruluğun kaynağı burası; stok/sipariş/
  // cari onun türevi.
  const [fisDefteri, setFisDefteri] = useState([]);
  const fisKaydediliyorRef = useRef(new Set());   // kaydı süren fiş pencereleri (v1.732.0: sunucu yanıtı beklenirken çift basış)
  // Fiş defterinin ekrandaki hâli (v1.732.0): sunucu fişleri yerel depoya yazılmadığı için senaryolar ve destek buradan okur.
  useEffect(() => { if (typeof window !== "undefined") window.__fisDefteriOku = () => fisDefteri; }, [fisDefteri]);
  // MODELHANE (17 Eylül): koleksiyona girmemiş modeller. Stok ürünü DEĞİL — ayrı tablo.
  const [modeller, setModeller] = useState([]);
  // FATURALAR (27 Eylül, v1.500.0 — e-fatura Aşama 2): tekil tablo (`faturalar`), görevlerle aynı kalıp.
  // Taslakta yalnız kullanıcı seçimleri durur; içerik fişten kurulur (bkz. 080-efatura).
  const [faturalar, setFaturalar] = useState([]);
  // TEKLİFLER (v1.715.0, 326-teklif): tekil tablo (`teklifler`), faturalar kalıbı. Siparişten AYRI liste — bkz. 326 başlığı.
  const [teklifler, setTeklifler] = useState([]);
  const teklifRef = useRef([]);
  teklifRef.current = teklifler;
  const [hedefTeklifId, setHedefTeklifId] = useState(null);
  const [gorevler, setGorevler] = useState([]);
  const [hedefGorevId, setHedefGorevId] = useState(null);
  // SOHBET (14 Eylül): mesajlar görevlerle aynı kalıpta tekil tablo. `okumalar` kanal başına son
  // okunan mesajın damgası — okunmamış sayacı buradan.
  const [mesajlar, setMesajlar] = useState([]);
  const [mesajOkumalari, setMesajOkumalari] = useState({});
  const [gorevSekmesi, setGorevSekmesi] = useState("sohbet"); // sohbet | liste
  // YAYINLANAN SÜRÜM (14 Eylül): buluttaki `surum` kaydı; kendi sürümümüzden yeniyse üst şeritte
  // indirme bağlantısı çıkar. Kullanıcıya tek tek dosya göndermeye son.
  const [yayinSurum, setYayinSurum] = useState(null);
  // Buluta gidememiş yazmalar (030-supabase defteri). Şeritte sayı + "Yeniden dene".
  const [bekleyenYazmalar, setBekleyenYazmalar] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem("bekleyen:yazma") || "{}") || {}; } catch (e) { return {}; }
  });
  useEffect(() => {
    window.__bekleyenYazmaDegisti = (d) => setBekleyenYazmalar({ ...d });
    return () => { window.__bekleyenYazmaDegisti = null; };
  }, []);
  // İNCELEME GEREKEN SATIRLAR (v1.744.0, F2 — 030 incelemeOku): sunucunun kalıcı olarak reddettiği satırlar; ayrı şerit.
  const [incelemeKayitlari, setIncelemeKayitlari] = useState(() => (typeof incelemeOku === "function" ? incelemeOku() : {}));
  useEffect(() => {
    // Kimlik retleri de inceleme kaydıdır (045): depo değişince (başka sekme, "kaydı kapat") bellekteki ayna eşitlenir.
    window.__incelemeDegisti = (d) => { kimlikReddiEsitle(d); setIncelemeKayitlari({ ...d }); };
    kimlikReddiEsitle();   // açılış: önceki oturumdan kalan ret kayıtları işaretleri geri getirir
    return () => { window.__incelemeDegisti = null; };
  }, []);
  const [surumSeridiKapali, setSurumSeridiKapali] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  const [aktifKullanici, setAktifKullanici] = useState(null);
  // YENİ STOK MODELİ VAR MI (A1-E, yalnız yerel dal): oturum açılınca bir kez sessiz yoklama (158 stk2KuruluMu — bağlantı durumuna
  // dokunmaz). Yalnız model kurulu veritabanında menü öğesi çıkar.
  const [stk2Kurulu, setStk2Kurulu] = useState(false);
  const aktifKullaniciRef = useRef(null);   // v1.744.42: kayıt yolları (saveStok / saveCariler) fiyat yetkisini render beklemeden okur
  aktifKullaniciRef.current = aktifKullanici;
  damgaKullanicisiAyarla(aktifKullanici && aktifKullanici.ad);   // kayıt damgası (048) — her çizimde güncel
  // OTURUM SÜRDÜRME (kullanıcı, 15 Eylül: "sayfa yenilendiğinde tekrar kullanıcı adı ve şifre
  // girmemi istiyor"). `aktifKullanici` yalnız bellekteydi; her yenilemede giriş ekranı geliyordu.
  //
  // Saklanan: kullanıcı KİMLİĞİ, giriş zamanı ve kimliğin bulut mu yerel mi olduğu. ŞİFRE
  // SAKLANMIYOR — kullanıcı açılışta tanımlardaki listeden kimliğiyle bulunuyor; listede yoksa
  // (silinmiş/pasif) oturum geçersiz sayılıyor.
  //
  // SÜRE SINIRI 12 SAAT: atölye bilgisayarı paylaşılan bir cihaz olabilir; süresiz açık oturum,
  // ertesi gün başka birinin o kişinin adıyla işlem yapması demekti. 12 saat bir vardiyayı
  // kapsıyor, ertesi güne sarkmıyor.
  const OTURUM_ANAHTAR = "oturum:aktif";
  const OTURUM_SURESI = 12 * 60 * 60 * 1000;
  const oturumSakla = useCallback((kullanici, bulutMu) => {
    try {
      if (!kullanici || kullanici.id === "test-modu") return;
      window.localStorage.setItem(OTURUM_ANAHTAR, JSON.stringify({
        kullaniciId: kullanici.id, zaman: Date.now(), bulut: !!bulutMu,
      }));
    } catch (e) { /* özel sekme: oturum sürdürülemez, giriş istenir */ }
  }, []);
  const oturumTemizle = useCallback(() => {
    try { window.localStorage.removeItem(OTURUM_ANAHTAR); } catch (e) { /* */ }
  }, []);
  // Ekran kullanıcısı ile bulut jetonu aynı kişi mi (1.744.977, 030 `bulutOturumEpostasi`). Jeton yoksa karışma yok (istek anonim
  // gider, reddedilir — "oturum düştü" yolu); girişsiz sahte kullanıcı denetlenmez.
  const kimlikTutarliMi = (k) => {
    if (!k || k.id === "test-modu") return true;
    const e = bulutOturumEpostasi();
    return !e || String(kullaniciEposta(k)).toLowerCase() === e;
  };
  const oturumOku = useCallback(() => {
    try {
      const k = JSON.parse(window.localStorage.getItem(OTURUM_ANAHTAR) || "null");
      if (!k || !k.kullaniciId) return null;
      if (Date.now() - (k.zaman || 0) > OTURUM_SURESI) { oturumTemizle(); return null; }
      return k;
    } catch (e) { return null; }
  }, [oturumTemizle]);
  // Girişin BULUT kimliğiyle mi yoksa yerel şifreyle mi yapıldığı. İkinci aşamaya (RLS'i
  // sıkmaya) geçmeden önce herkesin bulut kimliğiyle girebildiğini görmek gerekiyor; bu
  // rozet o doğrulamanın gözle görülür hâli.
  const [bulutKimligi, setBulutKimligi] = useState(false);
  // Yerel girişe düşüldüyse NEDEN düşüldüğü ({ eposta, sebep }) ve açıklama kartının açık olup
  // olmadığı. Kart girişte kendiliğinden açılıyor; rozete dokununca yeniden açılıyor.
  const [bulutGirisAyrinti, setBulutGirisAyrinti] = useState(null);
  const [bulutAyrintiAcik, setBulutAyrintiAcik] = useState(false);
  // Sol menü VARSAYILAN OLARAK DARALTILMIŞ açılır. Bu uygulamanın asıl içeriği (stok matrisleri,
  // reçete tabloları, ekstreler) yatayda geniş; 220px'lik menü sürekli yer kaplayıp tabloları
  // kaydırma çubuğuna düşürüyordu. Menü ikonlarla çalışmaya devam eder, tek tıkla genişletilir.
  // Üst menüde açık olan açılır liste: grup adı ya da "kullanici" (v1.449.0 — yan menü kalktı).
  const [acikUstMenu, setAcikUstMenu] = useState(null);
  // ÜST MENÜ SIĞDIRMA: menü taşarsa kademeli sıkışır (CSS: .ust-menu.sik-N). Ölçüm DOM sınıfıyla,
  // React durumu olmadan: durumla yapılsa her ölçüm yeniden çizim → yeniden ölçüm döngüsü olurdu.
  const ustMenuRef = useRef(null);
  const ustMenuNavRef = useRef(null);
  // SON KADEME HATIRLANIYOR (v1.492.0). Kullanıcı: "Yenileyince sekmeler açılıp daralıyor." İlk
  // ölçüm DM Sans inmeden, dar yedek yazı tipiyle yapılıyordu: yazılar sığıyor → açık çiziliyor, yazı
  // tipi gelince taşıyor → simgeye daralıyor. Yazı tipi hazır olana kadar ölçüm son bilinen kademeden
  // AŞAĞI inmiyor (yalnız daha sıkışık olabilir); hazır olunca tam ölçülüp kademe saklanıyor.
  const ustMenuKademeRef = useRef((() => {
    try { return Math.min(4, Math.max(0, parseInt(window.localStorage.getItem("ustMenu:kademe"), 10) || 0)); } catch (e) { return 0; }
  })());
  const ustMenuSigdir = useCallback(() => {
    const menu = ustMenuRef.current, nav = ustMenuNavRef.current;
    if (!menu || !nav) return;
    // Önce yerleşimi zorla: yazı tipi indirmesi ilk yerleşim hesabında başlar; ondan önce sorulursa
    // `status` henüz "loaded" döner (bekleyen yok) ve yedek yazı tipiyle ölçülürdü.
    void nav.scrollWidth;
    const yaziHazir = !document.fonts || document.fonts.status === "loaded";
    let secilen = 4;
    for (let k = yaziHazir ? 0 : ustMenuKademeRef.current; k <= 4; k++) {
      menu.classList.remove("sik-1", "sik-2", "sik-3", "sik-4");
      if (k > 0) menu.classList.add(`sik-${k}`);
      // Taşma: içerik, ayrılan alandan geniş. (overflow görünür olsa da scrollWidth taşanı sayar.)
      if (nav.scrollWidth <= nav.clientWidth + 1) { secilen = k; break; }
    }
    if (yaziHazir && secilen !== ustMenuKademeRef.current) {
      ustMenuKademeRef.current = secilen;
      try { window.localStorage.setItem("ustMenu:kademe", String(secilen)); } catch (e) { /* özel sekme */ }
    }
  }, []);
  // Menü öğelerinin BOYUTU değişince (etkin sekme kalınlaşınca, yetkiyle öğe eklenince), ekran boyutu
  // değişince ve yazı tipi yüklenince (DM Sans gelince yazılar genişler) yeniden ölçülür.
  //
  // HER ÇİZİMDE DEĞİL (v1.633.0 — kullanıcı: "uygulama doldukça yavaşlama başladı, menüler geç açılıyor").
  // Önce her App çiziminden sonra ölçülüyordu; `scrollWidth` okumak bütün sayfanın yerleşimini ZORLA
  // hesaplatıyor ve kademe denemesi bunu 5 kez yapabiliyordu. Büyük veriyle (binlerce fiş kartı) her
  // tıklama saniyeler sürüyordu — profilde en pahalı tek iş buydu. Artık ResizeObserver menünün ve
  // öğelerinin boyutunu izliyor, MutationObserver öğe eklenip çıkarılmasını; yalnız gerçekten değişince
  // ölçülüyor. Ölçüm bir sonraki kareye erteleniyor: gözlemci içinde sınıf değiştirmek "ResizeObserver
  // loop" uyarısı üretirdi.
  const ustMenuGozlemRef = useRef(null);
  React.useLayoutEffect(() => {
    const nav = ustMenuNavRef.current;
    if (ustMenuGozlemRef.current && ustMenuGozlemRef.current.nav === nav) return;
    if (ustMenuGozlemRef.current) ustMenuGozlemRef.current.birak();
    ustMenuGozlemRef.current = null;
    if (!nav) return;
    ustMenuSigdir();
    if (typeof ResizeObserver === "undefined") return;
    let kare = 0;
    const planla = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; ustMenuSigdir(); }); };
    const boyut = new ResizeObserver(planla);
    const cocuklariIzle = () => { boyut.disconnect(); boyut.observe(nav); Array.from(nav.children).forEach((c) => boyut.observe(c)); };
    cocuklariIzle();
    const agac = new MutationObserver(() => { cocuklariIzle(); planla(); });
    agac.observe(nav, { childList: true });
    ustMenuGozlemRef.current = { nav, birak: () => { boyut.disconnect(); agac.disconnect(); if (kare) cancelAnimationFrame(kare); } };
  });
  useEffect(() => () => { if (ustMenuGozlemRef.current) ustMenuGozlemRef.current.birak(); }, []);
  useEffect(() => {
    window.addEventListener("resize", ustMenuSigdir);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ustMenuSigdir).catch(() => {});
    return () => window.removeEventListener("resize", ustMenuSigdir);
  }, [ustMenuSigdir]);
  // Bekleyen yazma şeridinde ayrıntısı açık olan kayıt (19 Eylül).
  const [bekleyenAcikAnahtar, setBekleyenAcikAnahtar] = useState(null);
  // Pencere başlığındaki eylem çubuğu modül tarafından bildiriliyor; bildirim gelince başlığın
  // yeniden çizilmesi için abone olunuyor (bkz. 352-eylem-cubugu).
  const [, setEylemTetik] = useState(0);
  useEffect(() => pencereEylemAbone(() => setEylemTetik((n) => n + 1)), []);

  // Menü genişliği hesabı için: mobil düzen bayrağı (aşağıda hesaplanıyor) ref'te tutuluyor.
  const mobilDuzenRef = useRef(false);
  const [mobilDuzenSurumu, setMobilDuzenSurumu] = useState(0);
  const [mobilMenuAcik, setMobilMenuAcik] = useState(false);

  // Sol menünün genişliği bir CSS değişkenine yazılır; tam ekran pencereler menünün SAĞINDAN
  // başlasın diye onu okurlar. Önceden pencereler `left: 0` ile menünün üstünü örtüyordu ve
  // pencere açıkken modüller arasında geçiş yapmak imkânsızdı — pencereyi kapatmak gerekiyordu.
  //
  // Mobilde sol menü hiç yok (alt sekme çubuğu var), o yüzden değer 0 olmalı. Genişliği burada,
  // ekran boyutuna bakarak belirliyoruz.
  useEffect(() => {
    const uygula = () => {
      // 720px, CSS'teki .sidebar { display: none } kırılma noktasıyla AYNI olmalı; farklı
      // olursa menü gizliyken pencere hâlâ boşluk bırakır ya da tersi.
      // YAN MENÜ YOK (v1.449.0): pencereler soldan 0'dan başlıyor. Yükseklik farkı artık ÜSTTE:
      // masaüstünde üst menü + sekme şeridi, mobilde yalnız şerit (menü gizli, alt çubuk var).
      document.documentElement.style.setProperty("--menu-genislik", "0px");
      document.documentElement.style.setProperty("--ust-menu-h", mobilDuzenRef.current ? "0px" : `${UST_MENU_YUKSEKLIGI}px`);
    };
    uygula();
    window.addEventListener("resize", uygula);
    return () => window.removeEventListener("resize", uygula);
    // `mobilDuzen` bileşenin aşağısında hesaplanıyor (TDZ); ref üzerinden okunuyor ve mobil düzen
    // değişince ayrıca çağrılıyor (aşağıdaki etki). Sınıfa bakmak yanlıştı: sınıf DOM'a effect
    // sırasında giriyor, ilk hesap 0 çıkıp sol menü sıfır genişlikte kalıyordu (15 Eylül).
  }, [mobilDuzenSurumu]);
  const [onaylar, setOnaylar] = useState([]);
  // "muhasebe" listeye SONRADAN eklendi. Mevcut kullanıcıların yetki nesnesinde bu anahtar yok;
  // kullaniciYetkisiVar tanımsız yetkiyi "yok" saydığı için, eskiden beri var olan kullanıcılar
  // muhasebeye erişemez hale gelir — bu bilinçli bir tercihtir: para hareketlerine erişim,
  // sessizce devralınacak bir hak değil, yöneticinin açıkça vermesi gereken bir yetkidir.
  const MODULLER = ["tanimlar", "stok", "uretim", "siparis", "cari", "fisler", "muhasebe"];
  const MODUL_ADLARI = { tanimlar: "Tanımlar", stok: "Stok", uretim: "Üretim", siparis: "Sipariş", cari: "Cari", fisler: "Fişler", muhasebe: "Muhasebe" };

  // AÇILIŞTA SON GÖRÜLEN LOGO (v1.492.0). Kullanıcı: "Yenileyince kısa bir süre eski logo görünüyor,
  // sol üst logo yerinde." Tanımlar depodan birkaç yüz ms'de geliyor; o arada başlangıç değerindeki
  // VARSAYILAN_LOGO çiziliyordu. Firma logosu ve unvanı bu cihazda saklanıyor (`firma:gorunum`,
  // aşağıdaki efekt yazar) ve başlangıç değeri oradan; hiç saklanmamışsa (ilk açılış) eskisi gibi.
  const [tanimlar, setTanimlar] = useState(() => {
    let onbellek = null;
    try { onbellek = JSON.parse(window.localStorage.getItem("firma:gorunum") || "null"); } catch (e) { /* özel sekme */ }
    return { renkler: [], bedenler: [], birimler: BIRIMLER.map((ad) => ({ id: `birim-${ad}`, ad })), prosesler: [], asortiler: [], ozelKodAlanlari: [], renkKombinasyonlari: [], hammaddeTipleri: [], araProsesler: [], kullanicilar: [],
      firmaBilgileri: { logo: onbellek ? (onbellek.logo || "") : VARSAYILAN_LOGO, unvan: (onbellek && onbellek.unvan) || "", telefon: "", adres: "", email: "", website: "", vergiNo: "" }, girisAktifMi: false };
  });
  // Görünen logo/unvan değişince cihazda sakla (bir sonraki açılışın ilk karesi için). Büyük logo
  // (≈1,5 MB üstü) saklanmaz: localStorage kotası küçük, başka tercihler de orada.
  // Dönem kilidi tek kaynakta (015 DONEM_KAPANIS_TARIHI); her çizimde güncellenir, hunilerde okunur.
  DONEM_KAPANIS_TARIHI = (tanimlar.firmaBilgileri || {}).donemKapanis || null;
  const firmaLogosu = (tanimlar.firmaBilgileri || {}).logo || "";
  const firmaUnvani = (tanimlar.firmaBilgileri || {}).unvan || "";
  useEffect(() => {
    try {
      if (firmaLogosu.length > 1500000) window.localStorage.removeItem("firma:gorunum");
      else window.localStorage.setItem("firma:gorunum", JSON.stringify({ logo: firmaLogosu, unvan: firmaUnvani }));
    } catch (e) { /* kota dolu / özel sekme: açılışta varsayılan görünür, iş etkilenmez */ }
  }, [firmaLogosu, firmaUnvani]);
  // STOK MİKTARI TÜRETİLİR (16 Eylül, Parça 1). `setStok` artık doğrudan state'i yazmıyor: gelen
  // liste önce `stokMiktarlariniHesapla` ile hareketlerden yeniden hesaplanıyor. Böylece
  // `variants[].miktar` ile `hareketler[]` ayrışamaz — tek sayı var, kaynağı hareketler.
  // Çağıranlar değişmedi; hepsi eskisi gibi `setStok(next)` diyor.
  const [stok, setStokHam] = useState([]);
  // Stok modülünün kapsamı: son açılan stok sekmesine göre (Stok → hammadde, Mamul Stok → mamul).
  const stokKapsamRef = useRef("hammadde");
  if (tab === "stok") stokKapsamRef.current = "hammadde";
  if (tab === "mamulstok") stokKapsamRef.current = "mamul";
  // KASA & BANKA / ÇEK & SENET (v1.458.0, kullanıcı: "Muhasebe olan adı Kasa & Banka olsun, Finans
  // altına Çek & Senet ekleyelim"): Mamul Stok ile aynı desen — TEK MuhasebeModule örneği iki menü
  // öğesinde görünür, kapsam son görünen sekmeden. Ayrı örnek açılsaydı çek formu/kur durumu
  // ikisinde ayrı tutulur, çek işlemi (onaylı işlem) yanlış örneğe düşebilirdi.
  const muhasebeKapsamRef = useRef("kasabanka");
  if (tab === "muhasebe") muhasebeKapsamRef.current = "kasabanka";
  if (tab === "cekler") muhasebeKapsamRef.current = "cek";
  const cariKapsamRef = useRef("cari");
  if (tab === "cari") cariKapsamRef.current = "cari";
  if (tab === "odemetahsilat") cariKapsamRef.current = "odeme";
  if (tab === "odemerapor") cariKapsamRef.current = "odemerapor";
  // Bir ürüne gidilince (uruneGit — sipariş, reçete, anasayfa…) doğru stok sekmesi: mamul ürün
  // "Mamul Stok"ta, diğerleri "Stok"ta açılsın; yoksa ürün penceresinin arkasında yanlış liste kalır.
  useEffect(() => {
    if (!stokHedefUrunId || (tab !== "stok" && tab !== "mamulstok")) return;
    const u = stok.find((x) => x.id === stokHedefUrunId);
    if (!u) return;
    const dogru = u.kategori === "Mamul" ? "mamulstok" : "stok";
    if (dogru !== tab) setTab(dogru);
  }, [stokHedefUrunId, tab, stok, setTab]);
  // PARÇA 2 (16 Eylül): stok yazımı TEK geçit olduğu için yeni hareketler burada toplanıp deftere
  // gönderiliyor — üretim, açılış, elle giriş, onarım; hangi kapıdan gelirse gelsin.
  // Güncelleyici saf kalsın diye hareketler bir ref'e biriktiriliyor, deftere yazma effect'te.
  const defterBekleyenHareketler = useRef([]);
  const defterYazmaGerekli = useRef(false);
  const [defterTetik, setDefterTetik] = useState(0);
  // `secenek.buluttan` (v1.731.3): BULUTTAN gelen stok (değişiklik yoklaması) deftere TOPLANMAZ — o hareketleri yazan cihaz
  // fişini kendi deftere yazdı; burada toplanırsa defter tazelemesi gelmeden aynı fiş numarasıyla "otomatik" kayıt kurulup
  // buluttaki asıl fişin üstüne yazılırdı (kalemler, kullanıcı, zaman gider).
  const setStok = useCallback((next, secenek) => {
    const buluttan = !!(secenek && secenek.buluttan);
    setStokHam((onceki) => {
      const ham = typeof next === "function" ? next(onceki) : next;
      // TEK FİŞ DEFTERİ (v1.740.0 — "kendiliğinden yazanlar kalkar"): sunucuda fiş defteri kuruluysa bütün hareket yolları fişi
      // SUNUCUDA keser; burada numara verilmez, "otomatik" defter kaydı kurulmaz (30 Ekim hatasının kaynağı buydu). Fişsiz bir
      // hareket gelirse sessizce numaralanmaz — sunucu kuralı (19. adım) reddeder ve görünür hata olur.
      const sunucuDefteri = fisKesYolu();
      // FİŞSİZ HAREKET YAZILAMAZ (16 Eylül): numarasız gelen harekete burada numara veriliyor (eski yol).
      const numarali = sunucuDefteri ? ham : fissizHareketlereNumaraVer(ham, (onEk) => fisNoUret(onEk));
      // Numara verildiyse kalıcı yazma gerekir: aksi halde numara yalnız bellekte kalır ve bir
      // sonraki açılışta hareket yine numarasız görünürdü.
      if (numarali !== ham) defterYazmaGerekli.current = true;
      const yeni = stokMiktarlariniHesapla(numarali);
      const eklenen = buluttan || sunucuDefteri ? [] : defteryeGirmemisHareketler(onceki, yeni, []);
      if (eklenen.length > 0 || defterYazmaGerekli.current) {
        defterBekleyenHareketler.current = [...defterBekleyenHareketler.current, ...eklenen];
        sonStokRef.current = yeni;
        // setState güncelleyicisinin içinden başka state'i tetiklemek yasak; mikro görev kuyruğuna
        // atılıyor.
        Promise.resolve().then(() => setDefterTetik((n) => n + 1));
      }
      return yeni;
    });
  }, []);

  const sonStokRef = useRef(null);
  // GÜNCEL STOK REFERANSI (v1.639.0, denetim — kritik): tazeleme (aşağıda `bulutDegisikligiUygula`) görselleri
  // `sonStokRef`ten alıyordu; o ref yalnız hareket eklenince doluyor — oturumda fiş kesilmediyse null, kesildiyse o anki hâl.
  // Başka cihaz kayıt yapınca ekrandaki bütün görseller düşüyor, sonraki düzenleme bulutu görselsiz yazıyordu.
  const stokGuncelRef = useRef(null);
  useEffect(() => { stokGuncelRef.current = stok; }, [stok]);
  useEffect(() => {
    // AÇILIŞ BİTMEDEN DEFTERE YAZILMAZ (v1.731.3 — kullanıcı, 30 Ekim: veri sıfırlamadan sonra denetim "Fiş defterinde var,
    // stokta yok" diye 5 ESKİ fiş gösterdi; bulutta lst_kayit'te sıfırlamadan 38 sn sonra aynı saniyede yazılmış, hepsinin
    // `zaman`ı 12:18:06.065, `kullanici`sı boş). Açılışta stok, fiş defterinden ÖNCE yükleniyor (090: setStok → muhasebe,
    // koliler… → fis_defteri); setStok boş başlangıç hâlini "önceki" sayıp BÜTÜN hareketleri buraya topluyor, bu effect de
    // henüz BOŞ olan defterle karşılaştırıp her fişi "otomatik" kayıt olarak yeniden kuruyordu (zaman = açılış anı, kullanıcı
    // boş, kalemler yalnız hareketten). Yazma buluta gidemeyince (liste v2: taban henüz kurulmamış) bekleyen deftere düştü;
    // açılış yerel kopyayı buluttakiyle birleştirdi ve yeniden gönderim bunları — sıfırlamadan sonra — boş buluta yazdı.
    // Artık toplanan hareketler açılış bitene kadar bekler (ref'te kalır); açılış bitince gerçek defterle süzülür: yalnız
    // GERÇEKTEN fişi olmayan hareket deftere düşer. Stok numaralama yazması da açılıştan sonra (taban kurulmadan yazmasın).
    if (loading) return;
    // Sunucu defterinde (v1.740.0) otomatik defter kaydı kurulmaz; açılıştan kalan toplama atılır.
    if (fisKesYolu()) { defterBekleyenHareketler.current = []; defterYazmaGerekli.current = false; return; }
    // Numara verilmişse stoğu da kalıcı yaz.
    if (defterYazmaGerekli.current && sonStokRef.current) {
      defterYazmaGerekli.current = false;
      yazimiIzle(tabloYaz("stok:items", "urunler", sonStokRef.current), "Stok kartları", sonStokRef.current);
    }
    // YAZMA SONUCU BEKLENEN HAREKETLER (v1.744.165, 079 `defterBekletilenMi`, 170 B9): teslim / iş verme yazması sonuçlanana kadar toplamada
    // kalır; sonuç gelince 079 `defterBekletmeBitir` ya bırakır (deftere) ya atar (kesin çakışma) ve bu effect'i yeniden tetikler.
    const toplanan = defterBekleyenHareketler.current;
    const bekleyen = toplanan.filter((h) => !defterBekletilenMi(h && h.id));
    defterBekleyenHareketler.current = toplanan.filter((h) => defterBekletilenMi(h && h.id));
    if (bekleyen.length === 0) return;
    setFisDefteri((onceki) => {
      // Deftere GİRMEMİŞ olanları süz: aynı hareket iki kez toplanmış olabilir (React'in
      // güncelleyiciyi iki kez çalıştırdığı geliştirme kipi).
      const defterdekiler = new Set((onceki || []).flatMap((f) => (f.stokHareketleri || []).map((h) => h.id)));
      const suzulmus = bekleyen.filter((h) => h.id && !defterdekiler.has(h.id));
      if (suzulmus.length === 0) return onceki;
      const yeni = defteriHareketlerleGuncelle(onceki, suzulmus, {
        kullanici: (aktifKullanici && aktifKullanici.ad) || "",
      });
      if (yeni === onceki) return onceki;
      yazimiIzle(tekilYaz(FIS_DEFTERI_ANAHTAR, "fis_defteri", yeni), "Fiş defteri", yeni);
      return yeni;
    });
  }, [defterTetik, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  // 079 bekletme sonucu: atılan (kesin çakışma — işlem yerelden geri alındı) hareketler toplamadan çıkar; ötekiler bir sonraki turda deftere.
  useEffect(() => {
    defterBekletmeDinleyicisiAyarla((atilan) => {
      if (atilan && atilan.size) defterBekleyenHareketler.current = defterBekleyenHareketler.current.filter((h) => !atilan.has(h && h.id));
      setDefterTetik((n) => n + 1);
    });
    return () => defterBekletmeDinleyicisiAyarla(null);
  }, []);
  const [uretim, setUretim] = useState([]);
  const [cariler, setCariler] = useState([]);
  const [siparisler, setSiparisler] = useState([]);
  // Son çizimdeki sipariş listesi: saveSiparisler yeni siparişi buna göre ayırır (048 damgası).
  const siparislerGuncelRef = useRef([]);
  siparislerGuncelRef.current = siparisler;
  const [muhasebe, setMuhasebe] = useState({ kasalar: [], bankalar: [], cekler: [] });
  // ÇEK GÖRSELLERİ ayrı tabloda: [{ id: cekId, on, arka }]. `muhasebe` içine koymak, tek kaydın
  // 5 MB sınırına çek başına iki fotoğrafla hızlıca çarpmak demekti (bkz. cek-gorselleri.sql).
  const [cekGorselleri, setCekGorselleri] = useState([]);
  // ---- STOK REZERVASYON DEFTERİ ----
  // Alış kalemindeki rezervasyonlar "bu malı şu sipariş için ALDIK" der. Ama üretim kararı
  // alındığında MEVCUT stoktan da ayırmak gerekir — o miktarın asılacağı bir alış yoktur.
  // Bu yüzden ayrı bir defter: { id, urunId, renk, beden, siparisId, siparisNo, miktar, tuketilen }
  // İki kaynak da aynı soruyu cevaplar: "bu hammaddenin ne kadarı hangi siparişe ayrılmış?"
  const [stokRezervasyonlari, setStokRezervasyonlari] = useState([]);
  // EKRANLARA GEÇERLİ LİSTE (v1.713.0, 020 `gecerliRezervasyonlar`): silinmiş üretimin rezervasyonu talebe girmez. Ham liste
  // yazma kancalarında ve Tanımlar (veri denetimi) ekranında kalır.
  const stokRezervasyonlariGecerli = useMemo(() => gecerliRezervasyonlar(stokRezervasyonlari, uretim), [stokRezervasyonlari, uretim]);
  // U1 (v1.744.979, 045b): D1'de Stok / Ürün Stok / Depo yeni modelin sayılarını gösterir. `stk2OkumaSurum` depo her yenilendiğinde artar
  // (ekranlar yeniden çizilsin). `stokGorunum` YALNIZ ekrana giden kopya: state'e, yerel kopyaya ve buluta gitmez (saveStok başında soyulur,
  // 035 varyant satırında asıl miktar yazılır). D0'da / model yokken `stok`un kendisidir.
  const [stk2OkumaSurum, setStk2OkumaSurum] = useState(0);
  const stokGorunum = useMemo(() => stk2UrunGorunumu(stok), [stok, stk2OkumaSurum]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [gocDurumu, setGocDurumu] = useState(null);
  // Verinin nereden geldiği: buluttan mı, yerel kopyadan mı. Kullanıcı hangi hâle baktığını
  // bilmeli — bulut okunamadığında sessizce eski veriyle çalışmak, farkında olmadan yanlış
  // karar vermeye yol açar.
  const [veriKaynagi, setVeriKaynagi] = useState(null);
  // 2. AŞAMA (rls-kimlik.sql): bulut anahtarla okunamıyorsa (401/403) yerel kopyaya DÜŞÜLMEZ —
  // eski yerel kopya bayat veri, boşsa ilk kurulum ekranı demek. Bulut ön giriş ekranı gösterilir,
  // girişten sonra yükleme baştan çalışır (`yuklemeSayaci`). `bulutOnGiris`: girişi yapan kullanıcı;
  // veri gelince Tanımlar kaydıyla eşlenip doğrudan içeri alınır.
  const [bulutGirisGerekli, setBulutGirisGerekli] = useState(null); // null | { sebep }
  // Oturum kullanım SIRASINDA düştü mü (21 Eylül). Açılış girişinden farklı: veri yerelde duruyor,
  // yalnız buluta yazılamıyor — tam ekran giriş yerine üstte şerit + "Yeniden giriş yap".
  const [oturumDustu, setOturumDustu] = useState(false);
  useEffect(() => { oturumDustuDinle(() => setOturumDustu(true)); return () => oturumDustuDinle(null); }, []);
  // YAZMA OTURUMU (v1.744.16, 030 yazma kapısı — kullanıcı: "oturum kapalıyken otomatik yazma ve bekleyen kayıtları yeniden
  // gönderme çalışmasın; kuyrukta beklerken oturum kapanırsa da gönderim durmalı"). Çizim sırasında bildirilir (efekt beklenmez):
  // çıkışla aynı anda kuyruktan çıkan yazma kapıyı kapalı bulsun. Yükleme sürerken "bilinmiyor" (kapı: kayıtlı bulut jetonu
  // varsa açık). Giriş sistemi kapalı kurulumda (girişsiz çalışma) açık; giriş sistemi açıkken kullanıcı girmiş ve bulut
  // oturumu düşmemişse açık; giriş ekranında / çıkışta / oturum düşünce kapalı.
  // GİRİŞ GEREKLİ Mİ: açılışın bildirdiği (090 → 030 `yazmaGirisIpucu`) de sayılır — tanımlar ekrana yerleşmeden önceki ara
  // çizimde varsayılan tanımlar (girisAktifMi yok) kapıyı bir an "acik" yapıyor, giriş ekranındaki cihazın açılış göçü
  // yazmaları (urunler, cariler) sunucuya gidiyordu (v1.744.16 sınaması, senaryo-yazma-kapisi B).
  const girisGerekli = !!tanimlar.girisAktifMi || yazmaGirisIpucu() === true;
  // GİRİŞ YAPILMIŞ MI: "Test Kullanıcısı" (girişsiz çalışmanın sahte oturumu, aşağıda `test-modu`) giriş SAYILMAZ — ilk çizimde
  // tanımlar yokken (girisAktifMi yok) kuruluyor, giriş açık tanımlar gelince bir çizim sonra kalkıyor; o arada kapı açılıp
  // giriş ekranındaki cihazın göç yazmaları sunucuya gidiyordu (sınamada paralel yük altında görüldü).
  const girisYapildi = !!aktifKullanici && aktifKullanici.id !== "test-modu";
  // GİRİŞ EKRANINDA KAPALI (1.744.925, 7-0b-1 Ö-4 ölçümü — 1.744.924'te de vardı): oturumsuz açılış yetki reddiyle giriş ekranına
  // düşünce (090 `setBulutGirisGerekli`) veri HİÇ okunmamıştır — tanımlar varsayılanda (girisAktifMi yok) ve stok/sipariş listeleri
  // boştur. Kapı burada "acik" çıkıyordu: dakikalık yeniden gönderme (aşağıda `bekleyenleriYenidenGonder`) ekrandaki BOŞ ürün listesini
  // yerele yazıp "gönderiyor", fark olmadığı için başarı sayıp bekleyen kayıt defterini siliyordu — giriş ekranında sayfa yenilenince
  // önceki kullanıcının gönderilemeyen kaydı KAYBOLUYORDU (ölçüldü: test/inceleme/o4-yerel-kopya). Giriş ekranı = yazma kapalı.
  const yazmaOturumu = loading ? "bilinmiyor"
    : (bulutGirisGerekli ? "kapali"
      : ((!girisGerekli || girisYapildi) && !oturumDustu ? "acik" : "kapali"));
  yazmaOturumuAyarla(yazmaOturumu);
  // Otomatik tanım yazma girişi (aşağıda `otomatikTanimYaz`): kendisinden ÖNCE tanımlı efektler ref'ten çağırır (TDZ).
  const otomatikTanimYazRef = useRef(null);
  // TANIM İŞLERİ SIRALI (v1.744.16 — sınamada görüldü): bağlantı gelince işçilik kartı tamamlama, kod onarımı ve bekleyen kaydı
  // yeniden gönderme AYNI ANDA başlıyordu. İlki sunucuyu okuyup "Siyah Süet"i (başka cihazın değişikliği) yazıyor ve tabanı
  // ilerletiyordu; ikincisi işe başlarken aldığı ESKİ ekran kopyasıyla ("Siyah") uzlaştırınca bu, "bu cihaz geri adlandırdı"
  // sayılıp sunucuya gidiyordu. Her iş öncekinin YAZMASI bitince başlar ve ekran hâlini o anda (tanimRef) alır.
  const tanimIsZinciriRef = useRef(Promise.resolve());
  // SINAMA ANAHTARI (`window.__tanimIsBeklet`, v1.744.66): { "bekleyen" | "otomatik": Promise } — o etiketli iş sıraya ancak söz
  // çözülünce girer. İki işin sırası zamanlamaya bağlıydı (yük altında değişiyordu); senaryo iki sırayı da ZORLAR
  // (senaryo-tanim-is-sirasi). Uygulamada anahtar yoktur: davranış aynı.
  const tanimIsiSirala = (is, etiket) => {
    const sirala = () => { const p = tanimIsZinciriRef.current.then(is, is); tanimIsZinciriRef.current = p.catch(() => {}); return p; };
    const beklet = typeof window !== "undefined" && window.__tanimIsBeklet && etiket ? window.__tanimIsBeklet[etiket] : null;
    return beklet && typeof beklet.then === "function" ? beklet.then(sirala, sirala) : sirala();
  };
  // TANIM BAYATLIK DALGASI (v1.744.16, 030 `tanimlarBayatla`): bağlantı geri geldi / uzun süre arka planda kaldı. Otomatik tanım
  // yazan efektler bağımlılığına alır — okuyamadığı için vazgeçmiş yazma bu anda (önce sunucudan tazeleyerek) yeniden denenir.
  const [tanimBayatDalgasi, setTanimBayatDalgasi] = useState(0);
  useEffect(() => {
    const dinle = () => setTanimBayatDalgasi((n) => n + 1);
    window.addEventListener("atolye:tanim-bayat", dinle);
    return () => window.removeEventListener("atolye:tanim-bayat", dinle);
  }, []);
  const [yuklemeSayaci, setYuklemeSayaci] = useState(0);
  const [bulutOnGiris, setBulutOnGiris] = useState(null);
  // Buluta yazma hatası. Sessiz kalması, hiçbir şeyin kaydedilmediğinin günlerce fark
  // edilmemesine yol açabilirdi — bu yüzden ekranda görünür.
  const [yazmaHatasi, setYazmaHatasi] = useState(null);

  // Sürüm çakışması. Yazma hatasından AYRI tutuluyor çünkü sonucu farklı: yazma hatasında veri
  // bu bilgisayarda duruyor ve bağlantı düzelince gidiyor, çakışmada ise değişiklik KALICI OLARAK
  // kaydedilmedi ve kullanıcının yenileyip yeniden yapması gerekiyor.
  const [surumCakismasi, setSurumCakismasi] = useState(null);
  // Yazma sonrası doğrulama (v1.714.0, 040 `yazmayiDogrula`): bulutta bizdekinden az satır varsa kırmızı şerit.
  const [yazmaDogrulama, setYazmaDogrulama] = useState(null);

  useEffect(() => {
    // Yazma katmanı bileşen dışında olduğu için hatayı bu köprüyle bildiriyor.
    window.__supabaseHataBildir = (tablo, mesaj) => {
      setYazmaHatasi({ tablo, mesaj, zaman: Date.now() });
      // KİMLİK KURALI REDDİ GÖRÜNÜR OLSUN (v1.744.54 — ölçüm: ürün kartında pasif renk kaydıyla varyant eklenince sunucu reddediyor
      // (KR074), ekranda ise "Renk eklendi" kalıyor, başka hiçbir şey görünmüyordu; köşedeki küçük uyarı açık kartın arkasında kalıyor).
      // Varyant / renk / ölçü kuralları (KR060–KR076) yeniden denemekle geçmez: sebebi hemen ve açıkça söylenir.
      const m = /KR0(6\d|7\d)[^\n]*/.exec(String(mesaj || ""));
      if (m && window.__kuralReddiGoster) window.__kuralReddiGoster(`SUNUCUYA KAYDEDİLMEDİ — ${m[0].slice(0, 300)} Ekrandaki değişiklik sunucuda yok; sayfayı yenileyip düzelterek yeniden deneyin.`);
    };
    // TEK PARÇA TABLO BİRLEŞTİ (v1.725.0, 030 `tekilYaz`): yazma sırasında buluttan gelen kayıtlar (başka cihazın yeni teklifi,
    // kasa hareketi…) ekrana da işlenir. Ekran o arada değiştiyse aynı üç yönlü kuralla (taban = gönderilen hâl) birleştirilir.
    window.__tekilBirlesti = (tablo, birlesik, gonderilen) => {
      const ayarla = { muhasebe: setMuhasebe, koliler: setKoliler, gorevler: setGorevler, faturalar: setFaturalar, teklifler: setTeklifler,
        fis_defteri: setFisDefteri, modeller: setModeller, mesajlar: setMesajlar }[tablo];
      if (ayarla) ayarla((cur) => (cur === gonderilen ? birlesik : ucYonluBirlestir(cur, birlesik, gonderilen)));
    };
    // KENDİLİĞİNDEN KALKAR (v1.696.1, kullanıcı: "buluta yazılamadı çok karşılaşıyorum"): uyarı, aynı tablo sonra
    // başarıyla yazılsa da elle kapatılana kadar duruyordu — geçici bir ağ kesintisi saatlerce "hata" gibi görünüyordu.
    // Aynı tablonun sonraki başarılı yazması uyarıyı kaldırır (veri artık bulutta).
    window.__supabaseBasariBildir = (tablo) => setYazmaHatasi((h) => (h && h.tablo === tablo ? null : h));
    window.__surumCakismaBildir = (tablo, idler, teshis) =>
      setSurumCakismasi({ tablo, adet: (idler || []).length, teshis: teshis || [], zaman: Date.now() });
    window.__yazmaDogrulamaBildir = (tablo, eksikler) => setYazmaDogrulama({ tablo, eksikler: eksikler || [], zaman: Date.now() });
    return () => {
      delete window.__supabaseHataBildir;
      delete window.__supabaseBasariBildir;
      delete window.__surumCakismaBildir;
      delete window.__yazmaDogrulamaBildir;
    };
  }, []);

  const [toast, setToast] = useState(null);
  // KALICI HATA PANELİ.
  //
  // Hatalar toast olarak gösteriliyordu: 2,2 saniye sonra kayboluyor, telefonda uzun metin
  // kırpılıyor ve KOPYALANAMIYOR. Kullanıcı "hata veriyor ama okuyamıyorum" dedi — haklı: bir
  // hatayı bildiremiyorsa o hata yok sayılmış demektir. Hatalar artık kullanıcı kapatana kadar
  // duruyor ve kopyalanabiliyor.
  const [sonHata, setSonHata] = useState(null);

  // Pencere Yöneticisi: Reçete Yazdır, Fiş Yazdır, Cari Ekstre gibi "referans" pencereler artık
  // hangi modülde açıldığına bakılmaksızın ORTAK bir sekme çubuğunda listelenir. Aynı anda birden
  // fazlası açık kalabilir, aralarında sekme gibi geçiş yapılabilir — biri açıkken diğerini açmak
  // öncekini KAPATMAZ. Aynı pencere (aynı tip+id) tekrar açılırsa, yeni bir kopya oluşturmak yerine
  // var olanın sekmesine odaklanılır.
  // PENCERE SİSTEMİ AYRI DOSYADA (19 Eylül, 2. madde): `100-app.jsx` 7.758 satırdı ve her
  // değişiklik buraya dokunuyordu — Adım 3'ün yarım kalması gibi hatalar bu yoğunluktan çıktı.
  // Pencere açma/kapatma/küçültme mantığı kendi dosyasına (`095-pencereler.jsx`) taşındı;
  // App yalnız sonucu kullanıyor.
  const {
    acikPencereler, setAcikPencereler, aktifPencereId, setAktifPencereId,
    acikUrunIdleri, acikUretimIdleri, acikSiparisPencereleri,
    pencereAc, pencereKapat, pencereKucult,
  } = usePencereler(kayitliArayuz);
  // MENÜDEN / ŞERİTTEN SEKME SEÇİMİ (v1.744.80 — kullanıcı: "Deneme Ürün kartı açıkken menüden 'Ürün Stok' seçiyorum. Sekmesi açılıyor
  // ama ekran önceki ürün kartında kalıyor. Başka ekranlarda da benzeri oluyor."). Kayıt pencereleri (ürün kartı, üretim, sipariş…) kendi
  // modüllerinin İÇİNDE tam ekran çiziliyor ve `aktifPencereId` doluyken modülün önünü örtüyor. Kullanıcının bir modülü SEÇTİĞİ her yol
  // (üst menü, mobil alt çubuk, mobil "Tümü", sekme şeridi) bu işlevden geçer: modül öne gelir, etkin pencere KÜÇÜLTÜLÜR — kapatılmaz,
  // şeritte kalır, içindeki form durumu korunur (bileşen açık kalır); kapatma onayları olduğu gibi. Eskiden yalnız şerit küçültüyordu.
  // Program içinden sekme değiştiren akışlar (pencere açıp onun modülüne geçen `siparisPenceresiAc` gibi) `setTab`'ı kullanmaya devam eder:
  // `setTab`'ın kendisi pencereyi küçültseydi, pencereyi açıp hemen ardından sekme değiştiren akışlar yeni pencereyi gizlerdi.
  const menudenSekmeSec = useCallback((anahtar, dogrudan) => {
    setTab(anahtar, dogrudan);
    setAktifPencereId(null);
  }, [setTab, setAktifPencereId]);

  // Ekranın hâli her değişimde kaydediliyor; yenilemede geri gelsin (bkz. 095-pencereler).
  useEffect(() => {
    arayuzDurumuYaz({ tab, acikSekmeler, sekmeGecmisi: sekmeGecmisi.current, acikPencereler, aktifPencereId });
  }, [tab, acikSekmeler, acikPencereler, aktifPencereId]);

  // GERİ GELEN PENCERENİN KAYDI SİLİNMİŞ OLABİLİR (başka bilgisayardan silindi, yenileme de tam
  // bunun için yapıldı). Yükleme bitince bir kez ayıklanıyor: kaydı olmayan pencere şeritte boş
  // bir sekme olarak kalmasın.
  const pencereAyiklandi = useRef(false);
  useEffect(() => {
    if (loading || pencereAyiklandi.current) return;
    pencereAyiklandi.current = true;
    const kayitVar = (p) => {
      if (p.tip === "urun") return stok.some((x) => x.id === p.kayitId);
      if (p.tip === "uretim") return uretim.some((x) => x.id === p.kayitId);
      if (p.tip === "siparis") return siparisler.some((x) => x.id === p.kayitId);
      return true;
    };
    if (acikPencereler.every(kayitVar)) return;
    const kalan = acikPencereler.filter(kayitVar);
    setAcikPencereler(kalan);
    if (!kalan.some((p) => p.id === aktifPencereId)) setAktifPencereId(null);
  }, [loading, stok, uretim, siparisler, acikPencereler, aktifPencereId, setAcikPencereler, setAktifPencereId]);

  // CANLI PENCERENİN SEKMESİ: pencereyi ÇİZEN modül (ürün → Stok / Mamul Stok, sipariş → Satış / Satın Alma, üretim → Üretim).
  // Kart, kendi modülünün içinde çiziliyor (GizliModul); ekran başka modüldeyken pencere "etkin" olsa da görünmüyordu.
  const pencereninSekmesi = useCallback((p) => {
    if (!p) return null;
    if (p.tip === "urun") return ((stok.find((x) => x.id === p.kayitId) || {}).kategori === "Mamul") ? "mamulstok" : "stok";
    if (p.tip === "siparis") {
      const kayit = siparisler.find((x) => x.id === p.kayitId);
      const sahipTip = (p.veri && p.veri.sahipTip) || (kayit && kayit.tip);
      return sahipTip === "Alış" ? "satinalma" : "siparis";
    }
    if (p.tip === "uretim") return "uretim";
    return null;
  }, [stok, siparisler]);
  // KAPATINCA GELİNEN PENCEREYE DÖNÜŞ EKRANDA DA (v1.744.26 — kullanıcı: "sekmedeki siparişi kapatınca geri stoğa dönsün";
  // önce: "kapatınca stok kartı da kapanıyor"). 095 pencereKapat etkin pencereyi `gelinen`e (ör. ürün kartı) çeviriyordu ama
  // ekran sipariş modülünde kalıyordu → ürün kartı gizli Stok modülünde, kullanıcıya kapanmış görünüyordu. Yalnız bir pencere
  // KAPANDIĞINDA (açık pencere sayısı azaldı) ve yeni etkin pencere canlı bir kayıt penceresiyse ekran onun modülüne geçer;
  // açma yolları ve menüden sekme değiştirme etkilenmez.
  const oncekiPencereSayisi = useRef(acikPencereler.length);
  useEffect(() => {
    const onceki = oncekiPencereSayisi.current;
    oncekiPencereSayisi.current = acikPencereler.length;
    if (loading || acikPencereler.length >= onceki || !aktifPencereId) return;
    const hedef = pencereninSekmesi(acikPencereler.find((p) => p.id === aktifPencereId));
    if (hedef && hedef !== tab) setTab(hedef);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acikPencereler.length, aktifPencereId]);

  // KISAYOLLAR (ERP standardı): aktif pencerenin çubuğundaki işlere bağlı. Ctrl+S tarayıcının
  // "sayfayı kaydet" penceresini, F5 yenilemeyi açmasın diye varsayılan engelleniyor — ama
  // yalnız çubukta karşılığı VARSA; yoksa tarayıcı davranışı korunuyor.
  useEffect(() => {
    const dinle = (e) => {
      if (!aktifPencereId) return;
      const hedef = kisayolEylemi(e, pencereEylemleriOku(aktifPencereId));
      if (!hedef) return;
      e.preventDefault();
      hedef.onClick();
    };
    window.addEventListener("keydown", dinle);
    return () => window.removeEventListener("keydown", dinle);
  }, [aktifPencereId]);

  // DEPO'DAN AÇILAN ÇALIŞMA PENCERELERİ.
  // Depo'daki bir satırdan iki iş doğuyor: "bunu planla" ve "bunun fişini kes". İkisi de sekme
  // DEĞİŞTİRMİYOR — sekme değiştirmek kullanıcıyı Depo'dan koparıyordu ve geri dönmek için
  // hangi satırda olduğunu hatırlaması gerekiyordu. Bunun yerine hedef ekran, var olan pencere
  // yöneticisiyle Depo'nun ÜSTÜNDE açılıyor: "−" ile küçültülür, "Kapat" ile kapanır, ikisinde
  // de altta Depo aynı yerde duruyor. Yeni bir ekran tasarlanmadı; pencerenin içinde var olan
  // Hammadde İhtiyaç ve Satın Alma ekranlarının kendisi çiziliyor.
  // Aynı satırın penceresi ZATEN AÇIKSA yeniden kurulmuyor, yalnızca öne getiriliyor.
  // `pencereAc` açık pencerenin verisini bilinçli olarak tazeler (bayat ekstre sorunu); burada
  // bu istenmez: yarım doldurulmuş bir alış formu, kullanıcı aynı satıra ikinci kez bastığında
  // sıfırlanır ve girdiği miktarlar sessizce kaybolurdu.
  const depoPencereAc = useCallback((pencereId, ac) => {
    if (acikPencereler.some((p) => p.id === pencereId)) setAktifPencereId(pencereId);
    else ac();
  }, [acikPencereler]);

  // `kalemler`: Depo'daki açık satırlar — renk + beden + miktar. Alış fişiyle AYNI biçim
  // (kullanıcı, 12 Eylül: "satın al ile alışta yaptığımızın aynısı olması gerekli, stok zaten
  // belli renk beden vs."). Eskiden tek bir `renk` ve yalnız bedene göre toplanmış `miktarlar`
  // gidiyordu; Depo satırı bütün renkleri tek grupta topladığı için renk boş kalıyordu.
  const hammaddeyiPlanla = useCallback((urunId, urunAd, kalemler) => {
    depoPencereAc(`depo-satinal-${urunId}`, () =>
      pencereAc("depo-satinal", urunId, `Satın Al: ${urunAd}`, {
        urunId, urunAd,
        // `odakla`: pencere tek bir malzeme için açıldığından liste o malzemeye daraltılır.
        hedef: { urunId, urunAd, odakla: true, kalemler: kalemler || [] },
      }));
  }, [pencereAc, depoPencereAc]);

  // Cari kartından açılan Alış/Satış fişi. Aynı cari + aynı tip için ikinci kez basıldığında
  // yarım kalan fiş korunur (bkz. depoPencereAc).
  // `baslangicKalemler`: fiş açılırken hazır gelen satırlar (siparişten geliniyorsa siparişin
  // bekleyen kalemleri).
  const stokFisiAc = useCallback((cariId, tip, cariUnvan, baslangicKalemler, gelinen) => {
    depoPencereAc(`stok-fisi-${cariId}|${tip}`, () =>
      pencereAc("stok-fisi", `${cariId}|${tip}`, `${tip} Fişi: ${cariUnvan}`, {
        cariId, tip, cariUnvan,
        baslangicKalemler: baslangicKalemler && baslangicKalemler.length > 0 ? baslangicKalemler : null,
      }, gelinen));
  }, [pencereAc, depoPencereAc]);

  // TEK SATIŞ EKRANI KÖPRÜSÜ (23 Eylül, v1.422.0): sipariş kartı bu fonksiyonu, Depo > Sevkiyat
  // `stokFisiAc`ı çağırır; ekran (255) ve kayıt kapısı (089) tek. Sipariş kartındaki satış formu ve
  // Depo > Sevkiyat'ın kendi kaydı kalktı — hata tek yerde aranır.
  // Fiş tipi siparişin tipinden geliyor: alış taşınmaya hazır olduğunda (bkz. 340, onay penceresi
  // kararı) burada değişiklik gerekmeyecek.
  const satisFisiAcSiparisten = useCallback((siparis, kalemler) => {
    const cari = cariler.find((c) => c.id === siparis.cariId);
    const fisTipi = siparis.tip === "Alış" ? "Alış" : "Satış";
    stokFisiAc(siparis.cariId, fisTipi, cari ? cari.unvan : "", kalemler, `sipariş ${siparis.siparisNo}`);
  }, [cariler, stokFisiAc]);

  // SİPARİŞTEN YENİ FİŞ KESME KALDIRILDI (10 Eylül).
  //
  // v1.215.0'da eklenmişti ama istek YANLIŞ ANLAŞILMIŞTI: kullanıcı yeni fiş kesmek değil,
  // KESİLMİŞ fişin içine girmek istiyordu ("zaten siparişten fiş kesebiliyor"). İki ayrı yol
  // yan yana durunca hangisinin ne yaptığı karışıyordu — kullanıcı kaldırılmasını istedi.
  //
  // KESİLMİŞ FİŞE GİT (kullanıcı, 10 Eylül). Sipariş kartındaki fiş geçmişinde fiş numarası
  // DÜZ METİNDİ; kullanıcı fişi görüyor ama içine giremiyordu. Artık numaraya tıklayınca Fişler
  // ekranı o fişle süzülmüş olarak açılıyor.
  const [hedefFisNo, setHedefFisNo] = useState(null);
  const fiseGit = useCallback((fisNo) => {
    if (!fisNo) return;
    setHedefFisNo(fisNo);
    setTab("fisler");
  }, [setTab]);


  // DEPO > ALIŞ FİŞİ — DOĞRUDAN ALIŞ GİRİŞİ.
  //
  // Bu düğme "depo-alis" penceresini açıyordu ve o pencere SİPARİŞ formunu çiziyordu: yani
  // "Alış Fişi"ne basınca alış SİPARİŞİ oluşuyordu. Kullanıcı ayrımı net koydu:
  //   alış fişi → sipariş olmadan, doğrudan cariden alım (mal elde, borç doğdu)
  //   satın al  → alış siparişi girişi (henüz mal yok, söz var)
  //
  // Artık cari kartındaki ile AYNI fiş ekranı açılıyor (`stok-fisi`). İki ayrı "alış girişi"
  // ekranı yazmak, ikisinin zamanla ayrışması demekti — bu projede tekrar eden hata.
  //
  // ÇİFT KAYIT KORUMASI: pencere anahtarı cari + tip. İkinci kez basıldığında YENİ bir form
  // değil, yarım kalan form geri geliyor (bkz. depoPencereAc). Eskiden her basış yeni bir
  // sipariş üretiyordu ve aynı miktarlar ikinci kez ekleniyordu.
  //
  // PLANLAMA BU ALIMI GÖRÜR: fiş stoğu ANINDA artırır, MRP de ihtiyacı mevcut stoktan hesaplar.
  // Yani doğrudan alış yapıldığında planlama o malzemeyi bir daha "eksik" göstermez — ayrı bir
  // bağ kurmaya gerek yok, tek gerçek kaynak stok.
  const alisFisiAc = useCallback((taslak) => {
    const urun = (stok || []).find((p) => p.id === taslak.urunId);
    const cariId = (urun && urun.tedarikciId) || "";
    const cari = (cariler || []).find((c) => c.id === cariId);
    const anahtar = `${cariId || "secilmemis"}|Alış`;

    // YALNIZ TIKLANAN İHTİYAÇ FİŞE GİRİYOR (kullanıcı, 12 Eylül: "sadece tıkladığım gelsin").
    //
    // 7 Eylül'de (7z-36) aynı tedarikçinin DİĞER eksikleri de kendiliğinden ekleniyordu; kullanıcı
    // bunu ekran görüntüsüyle bildirdi: Monta Çivisi'nden 1 paket ihtiyaç için basıldığında fişe
    // iki Yapıştırıcı satırı daha geliyordu. Kullanıcı tek ihtiyaç için fiş kesiyor; istemediği
    // satırları tek tek silmek, elle eklemekten daha çok iş.
    //
    // Diğer eksikler KAYBOLMUYOR: Depo'da satır satır duruyor, her birinin kendi "Alış Fişi"
    // düğmesi var ve aynı tedarikçiye ikinci kez basıldığında YARIM KALAN fiş geri geliyor
    // (pencere anahtarı cari + tip, bkz. depoPencereAc) — yani satırlar aynı fişte toplanabiliyor.
    //
    // TIKLANAN SATIR DOĞRUDAN KALEM OLUYOR (kullanıcı, 7 Eylül: "alış fişine tıkladığımda
    // tıklanan ihtiyacı otomatik ekrana getirsin; şu anda hammadde, renk ve miktar giriyoruz").
    //
    // Önce yalnız FORM ALANLARI dolduruluyordu (`baslangicKalem`): ürün ve renk seçili geliyor ama
    // kalem listesine girmesi için kullanıcının "Kalem Ekle"ye basması gerekiyordu. Depo'da zaten
    // "bunu alacağım" denmiş bir satır için bu fazladan bir adım.
    //
    // Artık satır, açık miktarlarıyla birlikte kalem olarak listeye giriyor.
    const tiklananKalemler = (() => {
      if (!urun || !taslak.urunId) return [];
      // Açık miktar yoksa (ör. yalnız "yolda" olan bir satır) kalem üretilmiyor: sıfır miktarlı
      // satır fişte anlamsız ve kaydetmeyi de engelliyor.
      const satirlar = (taslak.kalemler || []).filter((x) => (parseFloat(x.miktar) || 0) > 0);
      if (satirlar.length === 0) return [];
      const kod = paraKoduna(urun.alisParaBirimi);
      // RENK BOŞ GELİRSE ÜRÜNDEN ÇÖZÜLÜYOR. Depo'da renksiz bir satırdan gelindiğinde kalem
      // renksiz kalıyor, fiş kesilince hiçbir varyanta denk gelmiyordu (9 Eylül, stok
      // tutarsızlığı). Ürünün TEK rengi varsa o kullanılıyor; birden fazlaysa boş bırakılıyor —
      // yanlış varyanta yazmaktansa kullanıcıya sordurmak doğru.
      // Renk artık SATIR BAŞINA geliyor (11 Eylül): Depo satırı bütün renkleri tek grupta
      // topladığından grubun tek bir rengi yok (bkz. StokDurumuMatrisi, Alış Fişi düğmesi).
      const renkler = [...new Set((urun.variants || []).map((v) => v.renk).filter(Boolean))];
      return satirlar.map((x) => ({
        urunId: urun.id, urunAd: urun.ad, birim: urun.birim || "",
        renk: x.renk || (renkler.length === 1 ? renkler[0] : ""),
        beden: x.beden || "", miktar: parseFloat(x.miktar) || 0,
        // Karşılığı olmayan sembolde fiyat taşınmıyor (bkz. aşağıdaki gerekçe).
        birimFiyat: kod ? (urun.alisFiyati || 0) : 0,
        paraBirimi: kod || "TRY",
      }));
    })();

    depoPencereAc(`stok-fisi-${anahtar}`, () =>
      pencereAc("stok-fisi", anahtar, `Alış Fişi: ${cari ? cari.unvan : (taslak.urunAd || "yeni")}`, {
        cariId, tip: "Alış", cariUnvan: cari ? cari.unvan : "Tedarikçi seçin",
        baslangicKalemler: tiklananKalemler.length > 0 ? tiklananKalemler : null,
      }));
  }, [pencereAc, depoPencereAc, stok, cariler]);

  // Hata paneli: başlık + ayrıntı. Toast'tan farkı kendiliğinden kaybolmaması.
  const hataGoster = useCallback((baslik, ayrinti) => {
    setSonHata({ baslik, ayrinti, zaman: new Date().toISOString() });
  }, []);

  // ÖNCEKİ bildirimin zamanlayıcısı İPTAL EDİLMELİ. Edilmezse eski bildirimin sayacı dolduğunda
  // ekranda duran YENİ bildirimi siliyor: art arda barkod okutulduğunda uyarı 200 ms görünüp
  // kayboluyordu. Fuarda hızlı okutan biri "Tanınmayan barkod" uyarısını hiç görmezdi —
  // bildirimin görünmemesi, hiç uyarmamakla aynı şey.
  const toastZamanlayici = useRef(null);
  // UYARI SÜRESİ (kullanıcı, 15 Eylül: "uyarılar çok kısa sürüyor, okunmuyor; üzerine tıklayınca
  // kapansın"). 2,2 saniye kısa bir cümle için bile yetmiyordu; uzun uyarılar (kur bulunamadı, fiş
  // kaydedilemedi, onarım özeti) hiç okunamıyordu. Artık süre UZUNLUĞA GÖRE: temel 4 sn + her 20
  // karakter için 1 sn, en fazla 12 sn. Ve kullanıcı okuyunca dokunup kapatabiliyor.
  // GERİ AL (ERP standardı: "kaydetme sonrası sol altta toast + Geri al"). İkinci parametre
  // bir fonksiyon verirse toast'ta "Geri al" düğmesi çıkar; tıklanınca çağrılır. Fiş kesen
  // akışlar `fisNo` verir, düğme fişi geri alır (mevcut geri alma kapısı, yetkisi ve engelleri
  // ile — çek, üretim kilidi aynen geçerli).
  const [toastGeriAl, setToastGeriAl] = useState(null);
  const showToast = useCallback((msg, secenek) => {
    setToast(msg);
    setToastGeriAl(secenek && typeof secenek.geriAl === "function" ? () => secenek.geriAl : null);
    if (toastZamanlayici.current) clearTimeout(toastZamanlayici.current);
    const uzunluk = String(msg || "").length;
    const sure = Math.min(12000, 4000 + Math.ceil(uzunluk / 20) * 1000);
    // Geri al'lı toast daha uzun kalır: karar için zaman gerekir.
    const toplam = secenek && secenek.geriAl ? Math.max(sure, 9000) : sure;
    toastZamanlayici.current = setTimeout(() => { setToast(null); setToastGeriAl(null); toastZamanlayici.current = null; }, toplam);
  }, []);
  // SONUCU BELİRSİZ FİŞLERİN SONRADAN DOĞRULANMASI (1.744.265, B1 — 078 `belirsizFisleriDenetle`): yanıtı gelmeyen ve o an sunucudan da
  // okunamayan fiş, bağlantı gelince ve dakikada bir aynı işlem kimliğiyle sorulur; sonuç (kayıtlı → fiş no, ya da ulaşmamış → yeniden
  // girilebilir) kullanıcıya bildirilir. Açılışta da bir kez (önceki oturumdan kalan girdi). Ağ yoksa / liste boşsa hiçbir istek gitmez.
  useEffect(() => {
    const tur = () => { belirsizFisleriDenetle((m) => showToast(m)).catch(() => {}); };
    const ilk = setTimeout(tur, 5000);
    const dongu = setInterval(tur, typeof window !== "undefined" && window.__fisDogrulamaTurMs ? window.__fisDogrulamaTurMs : 60000);
    window.addEventListener("online", tur);
    return () => { clearTimeout(ilk); clearInterval(dongu); window.removeEventListener("online", tur); };
  }, [showToast]);
  // Yazma katmanının kural reddini (yukarıda `__supabaseHataBildir`) bildirime taşıyan köprü: showToast orada henüz tanımlı değil.
  useEffect(() => { window.__kuralReddiGoster = (metin) => showToast(metin); return () => { delete window.__kuralReddiGoster; }; }, [showToast]);
  // KAYIT SEÇME PENCERESİ (v1.744.55, 045 `kimlikKaydiSec`): aynı adda birden çok renk / ölçü kaydı varken hangisi olduğu kullanıcıya
  // sorulur; her ekran aynı pencereyi kullanır. Seçim kaydın KİMLİĞİDİR; vazgeçilirse null döner ve varyant açılmaz.
  const [kimlikSorusu, setKimlikSorusu] = useState(null);
  useEffect(() => {
    window.__kimlikSor = (soru) => new Promise((coz) => setKimlikSorusu({ ...soru, coz }));
    return () => { delete window.__kimlikSor; };
  }, []);
  const kimlikSorusuKapat = useCallback((id) => { setKimlikSorusu((s) => { if (s && s.coz) s.coz(id || null); return null; }); }, []);

  const toastKapat = useCallback(() => {
    if (toastZamanlayici.current) { clearTimeout(toastZamanlayici.current); toastZamanlayici.current = null; }
    setToast(null); setToastGeriAl(null);
  }, []);

  // GEÇİŞ (16 Eylül, Parça 1): hareketi olmayan başlangıç miktarlarını açılış hareketine bağlar.
  // Bir kez çalışır (`acilis:goc` damgası); çalışmazsa düz hesap o stokları sıfırlardı.
  // Damga TANIMLARDA tutuluyor, cihazda değil: veri ortak, göç de hesap başına bir kez olmalı.
  // (İlk sürümde `localStorage` kullanılmıştı; her cihazda tekrar çalışıp ikinci kez açılış
  // hareketi yazma riski vardı.)
  const acilisGocuUygula = useCallback((urunler, tanimlarSimdi) => {
    if (tanimlarSimdi && tanimlarSimdi.acilisGocuYapildi) return urunler;
    // Sunucu defterinde (v1.740.0) açılış göçü yok: hareketsiz başlangıç miktarı kendiliğinden fişe dökülmez (veri sıfırdan;
    // gerekirse Veri Denetimi › Açılış fişi kes — o da ACL fişi).
    if (_fisDefteriKurulu || (supabaseAcikMi() && v2AyarBilinmiyorMu())) return urunler;
    const { urunler: yeni, yazilan, satirlar } = acilisFarklariniHareketeCevir(urunler, {
      tarih: bugunYerel(),
      fisNoUret: () => fisNoUret("ACL"),
    });
    if (yazilan > 0) {
      yazimiIzle(tabloYaz("stok:items", "urunler", yeni), "Stok kartları", yeni);
      setTanimlar((onceki) => {
        const yeniT = { ...onceki, acilisGocuYapildi: true };
        yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", yeniT, { tetikleyen: "açılış göçü (stok başlangıç)" }), "Tanımlar", yeniT);
        return yeniT;
      });
      gunlukYaz(`Açılış göçü: ${yazilan} varyantın hareketsiz başlangıç miktarı açılış fişine bağlandı`, "stok", { satirlar });
      setTimeout(() => showToast(`${yazilan} varyantın başlangıç stoğu açılış fişine bağlandı — stok artık hareketlerden hesaplanıyor`), 1500);
    }
    return yeni;
  }, [showToast]);


  // AÇILIŞ YÜKLEME AYRI DOSYADA (19 Eylül, 2. madde, 4. tur): en büyük tek parça (627 satır).
  // Bütün state'leri o dolduruyor — bulut mu yerel mi, hangi tablo hangi sırayla, göç gerekiyor mu.
  // `090-yukleme.jsx`e taşındı; App yalnız çağırıyor.
  useAcilisYukleme({
    yuklemeSayaci, acilisGocuUygula, showToast,
    setBekleyenYazmalar, setBulutGirisGerekli, setCariler, setCekGorselleri, setCop, setFisDefteri, setGorevler, setKoliler, setLoading, setMesajOkumalari, setMesajlar, setModeller, setMuhasebe, setOnaylar, setSiparisler, setStok, setStokRezervasyonlari, setStorageOk, setTanimlar, setUretim, setVeriKaynagi, setVeriKilidiSebep,
    setFaturalar, setTeklifler,
  });

  // PEŞİN ÖDEME YÖNÜ GÖÇÜ (v1.537.0 — son denetim): alış fişinden peşin ödenen tutar cariye yanlış yönle
  // yazılmıştı (bkz. 078-fisyaz `pesinOdemeYonuDuzelt`). Veri yüklendikten sonra hem cari hareketinde hem fiş
  // defterindeki kopyasında düzeltilir. DAMGA YOK: onarım kendini sınırlıyor (düzelen kayıt "Borç" olur, bir daha
  // eşleşmez); yalnız düzeltilecek kayıt varsa yazar — damga her hesaba gereksiz bir tanımlar yazması eklerdi.
  // Veri kilidi (salt okuma) varken çalışmaz.
  useEffect(() => {
    // Sunucu defterinde (v1.740.0) açılış onarımı YOK: satırlar yerinde değiştirilmez (kurallar açılınca reddedilir); veri sıfırdan.
    // GİRİŞ KARARI VE OTURUM BEKLENİR (1.744.930 — kullanıcı: "Onarım günlüğü de giriş kararını ve gereken oturumu beklesin"): açılışta
    // giriş ekranı beklenirken bu onarım günlüğe "Bilinmeyen" adıyla OTURUMSUZ yazıyordu (günlük yazma kapısından muaf; k8 ölçümü).
    // Yazma kapısı açılınca (girişsiz firma ya da kullanıcı girdi) çalışır; onarım kendini sınırladığı için yeniden tetiklenmesi zararsız.
    if (loading || veriKilidiSebep || fisKesYolu() || yazmaOturumu !== "acik") return;
    let sayi = 0;
    const yeniCariler = (cariler || []).map((c) => {
      let degisti = false;
      const hareketler = (c.hareketler || []).map((h) => { const y = pesinOdemeYonuDuzelt(h); if (y !== h) { degisti = true; sayi++; } return y; });
      return degisti ? { ...c, hareketler } : c;
    });
    const yeniDefter = (fisDefteri || []).map((k) => {
      if (!k || !Array.isArray(k.cariHareketleri)) return k;
      let degisti = false;
      const ch = k.cariHareketleri.map((h) => { const y = pesinOdemeYonuDuzelt(h); if (y !== h) degisti = true; return y; });
      return degisti ? { ...k, cariHareketleri: ch } : k;
    });
    // DEFTERDEN EKSİK ALAN ONARIMI (v1.546.0 — bkz. 077 `defterdenEksikAlanlariTamamla`): buluta gitmeyen hareket
    // alanları (işlem tipi, birim fiyat…) fiş defterindeki tam kopyadan geri doldurulur; yeni şema (`ek`) artık
    // onları buluta da taşır. Peşin onarımının SONUCU üzerinden — iki onarım aynı cari listesini ayrı ayrı yazıp
    // birbirini ezmesin. Kendini sınırlıyor: doldurulan alan bir dahaki açılışta eksik olmaz.
    // GÜNCEL DEĞER ÜZERİNDEN (fonksiyonlu güncelleme): açılıştaki diğer göçler (görsel ayırma vb.) aynı anda stoğu
    // değiştiriyor; kapanıştaki eski listeden yazmak onların sonucunu ezerdi (gorsel-depo senaryosu yakaladı).
    // Peşin onarımı varsa onun setCariler'ı önce uygulanır, bu güncelleme onun üzerine kurulur.
    if (sayi > 0) {
      setCariler(yeniCariler);
      yazimiIzle(tabloYaz("cari:data", "cariler", yeniCariler), "Cari kartları", yeniCariler);
    }
    const defterKaynak = sayi > 0 ? yeniDefter : fisDefteri;
    setCariler((onceki) => {
      const r = defterdenEksikAlanlariTamamla(onceki, [], defterKaynak);
      if (r.cariler === onceki) return onceki;
      yazimiIzle(tabloYaz("cari:data", "cariler", r.cariler), "Cari kartları", r.cariler);
      gunlukYaz(`Fiş defterinden eksik alan onarımı: ${r.cariSayi} cari hareketi`, "veri", { cari: r.cariSayi });
      return r.cariler;
    });
    setStok((onceki) => {
      const r = defterdenEksikAlanlariTamamla([], onceki, defterKaynak);
      if (r.stok === onceki) return onceki;
      // Yerele GÖRSELSİZ (saveStok kuralı): stok state'i görselleri taşıyor, `stok:items` taşımamalı.
      const yerelStok = gorselleriAyir(r.stok).stok;
      yazimiIzle(tabloYaz("stok:items", "urunler", r.stok, yerelStok), "Stok kartları", yerelStok);
      gunlukYaz(`Fiş defterinden eksik alan onarımı: ${r.stokSayi} stok hareketi`, "veri", { stok: r.stokSayi });
      return r.stok;
    });
    if (sayi > 0) {
      setFisDefteri(yeniDefter);
      yazimiIzle(tekilYaz(FIS_DEFTERI_ANAHTAR, "fis_defteri", yeniDefter), "Fiş defteri", yeniDefter);
      gunlukYaz(`Peşin ödeme yönü onarıldı: ${sayi} alış peşin kaydı (tedarikçi borcu iki kat görünüyordu)`, "cari", { sayi });
      setTimeout(() => showToast(`${sayi} peşin ödeme kaydı düzeltildi — tedarikçi bakiyeleri artık doğru`), 1800);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, veriKilidiSebep, showToast, yazmaOturumu]);

  // YÖNETİCİSİZ LİSTE KİLİDİ (kullanıcı, 13 Eylül: sıfırladıktan sonra "Kullanıcı" rolüyle ekleyip
  // girişi açtı, kısıtlı girdi). Kısıtlı kullanıcı Tanımlar'ı bile göremediği için hiçbir ekrandan
  // düzeltemez. Giriş yapmış kullanıcı Yönetici değil ve listede HİÇ Yönetici yoksa, giren kişi
  // Yönetici yapılır — başka çıkış yok; Yönetici varsa dokunulmaz.
  useEffect(() => {
    // `girisSistemiAktif` bileşenin daha aşağısında tanımlı (const, TDZ) — burada doğrudan okunuyor.
    if (!tanimlar.girisAktifMi || !aktifKullanici || aktifKullanici.id === "test-modu") return;
    if (aktifKullanici.rol === "Yönetici") return;
    const liste = tanimlar.kullanicilar || [];
    if (liste.some((k) => k.rol === "Yönetici") || !liste.some((k) => k.id === aktifKullanici.id)) return;
    // OTOMATİK TANIM YAZMASI (v1.744.16): ortak girişten — kapı, tazelik, güncel tanımlar üzerinde yeniden hesap.
    const giren = aktifKullanici;
    if (!otomatikTanimYazRef.current) return;
    otomatikTanimYazRef.current("yöneticisiz liste düzeltmesi", (t) => {
      const l = t.kullanicilar || [];
      if (l.some((k) => k.rol === "Yönetici") || !l.some((k) => k.id === giren.id)) return t;
      return { ...t, kullanicilar: l.map((k) => (k.id === giren.id ? { ...k, rol: "Yönetici" } : k)) };
    }).then((r) => {
      if (!r || !r.yazildi) return;
      setAktifKullanici((a) => (a && a.id === giren.id ? { ...a, rol: "Yönetici" } : a));
      gunlukYaz("Yöneticisiz liste: giren kullanıcı Yönetici yapıldı", "oturum", { kullanici: giren.ad, tetikleyen: "yöneticisiz liste düzeltmesi" });
      showToast(`Listede yönetici yoktu — ${giren.ad} Yönetici yapıldı`);   // bayat-muaf: showToast kararlı (useCallback, boş bağımlılık)
    });
  }, [aktifKullanici, tanimlar, yazmaOturumu, tanimBayatDalgasi]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bulut ön girişi yapan kullanıcı, veri gelince Tanımlar kaydıyla eşleniyor ve içeri alınıyor.
  // Kayıt yoksa (Tanımlar'da olmayan ama bulutta hesabı olan biri) normal giriş ekranına düşer.
  useEffect(() => {
    if (!bulutOnGiris || loading || aktifKullanici) return;
    const ad = bulutOnGiris.kullaniciAdi.toLocaleLowerCase("tr-TR");
    // MASKELİ KAYITLA EŞLEŞME YOK (948, sunucu M7b4 §10 — K22 L5 ölçümü): Yönetici olmayan oturuma öteki kullanıcılar `epostaGizli` ile
    // (e-postasız, yetkisiz) gelir; yalnız KENDİ kaydı tamdır. Ad eşleşmesi maskeli kayda düşerse oturum başka bir hesabın kaydına
    // bağlanırdı (ölçülen: türetilmiş adresle açılan başka hesap, aynı kullanıcı adlı kişinin maskeli kaydıyla içeri alındı). Önce e-posta,
    // sonra ad — ikisi de yalnız maskesiz kayıtta. Yönetici tam listeyi aldığından onun için davranış değişmedi.
    const liste = (tanimlar.kullanicilar || []).filter((x) => x && !x.epostaGizli);
    const k = liste.find((x) => x.eposta && x.eposta.toLowerCase() === bulutOnGiris.eposta)
      || liste.find((x) => String(x.kullaniciAdi || "").toLocaleLowerCase("tr-TR") === ad);
    setBulutOnGiris(null);
    if (!k) { showToast("Bulut hesabı var ama Tanımlar'da bu kullanıcı yok — yöneticiye başvurun"); return; }
    // B-1 (1.744.978, 249 §16.33 — pilotta iki kez ölçüldü: ilk bulut girişinden sonra sayfa yenilenince giriş yeniden soruluyordu).
    // Bu yol `oturum:aktif`i HİÇ yazmıyordu (normal giriş ekranı yazar): yenilemede geri yüklenecek kayıt yoktu. Kayıt artık yazılıyor,
    // ama ÖNCE jetonun sahibi ile eşlenen kayıt aynı kişi olmalı — ad eşleşmesi (aşağıdaki ikinci arama) e-postası farklı bir kayda
    // düşebilir; o durumda ekran bir kişi, istekler başka kişi olurdu. Jeton yoksa ya da kişi farklıysa içeri ALINMAZ, jeton düşürülür.
    // Süre (12 sa) ve geri yüklemedeki kimlik denetimi aynen geçerli; bekleyen kayıt defterine dokunulmaz (sahip etiketi 025'te).
    if (!bulutOturumEpostasi() || !kimlikTutarliMi(k)) {
      gunlukYaz("Ön giriş reddedildi: bulut jetonu ile eşlenen kullanıcı kaydı farklı kişiler", "guvenlik", { kullaniciId: k.id });
      supabaseCikis(); oturumTemizle();
      showToast("Doğrulanan bulut hesabı bu kullanıcı kaydıyla eşleşmiyor — giriş yapılmadı, yöneticiye başvurun");
      return;
    }
    setAktifKullanici(k);
    setBulutKimligi(true);
    oturumSakla(k, true);
    gunlukKullaniciAyarla(k);
    gunlukYaz("Giriş yaptı", "oturum", { rol: k.rol, kimlik: "bulut", onGiris: true });
  }, [bulutOnGiris, loading, aktifKullanici, tanimlar]); // eslint-disable-line react-hooks/exhaustive-deps

  // (Bekleyen yazma defteri — state yukarıda; bu blok bütün state'ler ve showToast tanımlandıktan
  // SONRA duruyor: bağımlılık listesi tanım anında değerlendirilir, önce yazmak TDZ çöküşü.)
  // Yeniden gönder: defterdeki her anahtar için state'teki GÜNCEL veriyle yazma yolu tekrar.
  const bekleyenleriYenidenGonder = useCallback(async (sessiz) => {
    // OTURUM KAPALI / EKSİK YÜKLEME (v1.744.16, 030 yazma kapısı): yeniden gönderme hiç başlamaz. Defter durur; oturum açılınca
    // (aşağıdaki geçiş efekti) ya da dakikalık denemede gönderilir. Elle "Yeniden dene" sebebi söyler.
    const kapiEngeli = bulutYazmaEngeli();
    if (kapiEngeli) { if (!sessiz) showToast(kapiEngeli.mesaj); return; }
    // BEKLEYEN DEMETİN SAHİBİ (1.744.926, 049): sahiplik bu oturum kullanıcısı için uygulanmadıysa (giriş sayfa yenilemeden oldu, aşağıdaki
    // giriş denetimi henüz çalışmadı ya da uygulanamadı) defter GÖNDERİLMEZ — başkasının yazması bu jetonla gitmesin.
    if (bekleyenGonderimKapaliMi()) { if (!sessiz) showToast("Bu cihazdaki gönderilmemiş kayıtların sahibi denetleniyor — şimdi gönderilmedi"); return; }
    // Sunucu ayarı açılışta okunamadıysa önce o (v1.730.1, 045): okunmadan v2'ye geçebilecek tablolar yine bekletilirdi. Okuma
    // başlatılır, bu tur atlanır (beklenmez — bekleme sonrası ekranın eski fotoğrafı gönderilirdi); dakikalık deneme sonra gönderir.
    if (typeof v2AyarBilinmiyorMu === "function" && v2AyarBilinmiyorMu()) {
      v2AyarlariniOku();
      if (!sessiz) showToast("Sunucu ayarı okunuyor — bekleyen kayıtlar birazdan gönderilecek");
      return;
    }
    // KALICI RET KENDİLİĞİNDEN DENENMEZ (v1.744.0, kullanıcı kararı 2 Kasım): sunucu kuralının reddettiği kayıt (030 `inceleme`)
    // dakikalık / "online" denemede ATLANIR — eskiden sınırsız yeniden gönderiliyordu (t-bekleyen-red, senaryo-kalici-red).
    // "Yeniden dene" (sessiz değil) elle bir kez dener.
    // İstisna (v1.744.247, 030 `eskiSurumKapisiReddiMi`): ESKİ sürümün aldığı AT001 güncellemeden sonra kendiliğinden denenir.
    const d = Object.fromEntries(Object.entries(bekleyenYazmalariOku()).filter(([, v]) => !(sessiz && v && v.inceleme && !eskiSurumKapisiReddiMi(v, SURUM))));
    const isler = [];
    if (d["stok:items"]) isler.push(tabloYaz("stok:items", "urunler", stok));
    if (d["siparis:data"]) isler.push(tabloYaz("siparis:data", "siparisler", siparisler));
    if (d["uretim:siparisler"]) isler.push(tabloYaz("uretim:siparisler", "uretim", uretim));
    if (d["cari:data"]) isler.push(tabloYaz("cari:data", "cariler", cariler));
    // TANIMLAR (v1.744.16): ekrandaki kopya bütünüyle gönderilmez — önce sunucu okunur ve uzlaştırılır (091, üç yönlü: bu cihazın
    // gerçek değişikliği kalır, başka cihazınki korunur). Okunamazsa bu tur tanımlar GÖNDERİLMEZ (defterde kalır).
    // Otomatik tanım işleriyle aynı sırada (tanimIsiSirala): ekran hâli iş başlarken alınır.
    if (d["tanimlar:data"]) {
      isler.push(tanimIsiSirala(async () => {   // bayat-muaf: tanimIsiSirala yalnız ref (tanimIsZinciriRef) kullanır, her çizimde aynı
        if (bulutYazmaEngeli()) return;
        const taze = await tanimlariSunucudanTazele(tanimRef.current || tanimlar, { cakismaKontrol: true });
        if (!taze) return;
        if (bulutYazmaEngeli()) return;   // okuma sürerken çıkış yapıldı / kilit indi
        if (taze.ozet && taze.ozet.toplam > 0) {
          tanimRef.current = taze.tanimlar; setTanimlar(taze.tanimlar);
          gunlukYaz(`Tanımlar sunucuyla uzlaştırıldı (bekleyen kayıt yeniden gönderilirken): ${taze.ozet.metin}`, "tanimlar",
            { tetikleyen: "bekleyen kayıt yeniden gönderme", ozet: taze.ozet.metin });
        }
        // 969: elle "Yeniden dene" (sessiz değil) incelemedeki tanım çıkarmasının onayıdır (030 çöp kapısı) — dakikalık deneme değildir.
        await tekilYaz("tanimlar:data", "tanimlar", taze.tanimlar, { tetikleyen: "bekleyen kayıt yeniden gönderme", elleYenidenDeneme: !sessiz });
      }, "bekleyen"));
    }
    if (d["muhasebe:data"]) isler.push(tekilYaz("muhasebe:data", "muhasebe", muhasebe));
    if (d["koli:data"]) isler.push(tekilYaz("koli:data", "koliler", koliler));
    if (d["gorev:data"]) isler.push(tekilYaz("gorev:data", "gorevler", gorevler));
    if (d["mesaj:data"]) isler.push(tekilYaz("mesaj:data", "mesajlar", mesajlar));
    if (d["fatura:data"]) isler.push(tekilYaz("fatura:data", "faturalar", faturalar));
    if (d["teklif:data"]) isler.push(tekilYaz("teklif:data", "teklifler", teklifler));
    // Fiş defteri bu listede YOKTU (v1.545.0): "Yeniden dene" onu hiç göndermiyor, uyarı ancak bir sonraki fişte kalkıyordu.
    if (d[FIS_DEFTERI_ANAHTAR]) isler.push(tekilYaz(FIS_DEFTERI_ANAHTAR, "fis_defteri", fisDefteri));
    // EKSİK BEŞ TABLO (v1.639.0, denetim): çöp, onaylar, rezervasyonlar, modeller, çek görselleri listede yoktu — biri
    // gönderilemezse defterde kalıyor, şerit sürüyor ve 047 bekleyen anahtarlı alanı tazelemiyordu (başka cihazın değişikliği gelmiyordu).
    if (d["cop:data"]) isler.push(tabloYaz("cop:data", "cop", cop));
    if (d["onaylar:data"]) isler.push(tabloYaz("onaylar:data", "onaylar", onaylar));
    // Rezervasyon (v1.744.247): yazma indikten sonra 178'in yok saydığı tüketim inceleme şeridine alınır (078 `bekleyenRezYazVeDogrula`).
    if (d["stokrez:data"]) isler.push(bekleyenRezYazVeDogrula(stokRezervasyonlari));
    if (d["model:data"]) isler.push(tekilYaz("model:data", "modeller", modeller));
    if (d["cekgorsel:data"]) isler.push(tabloYaz("cekgorsel:data", "cek_gorselleri", cekGorselleri, []));
    await Promise.all(isler.map((p2) => Promise.resolve(p2).catch(() => {})));
    const kalan = Object.keys(bekleyenYazmalariOku()).length;
    if (sessiz && Object.keys(d).length === 0) return;
    if (!sessiz || kalan === 0) showToast(kalan === 0 ? "Bekleyen kayıtların hepsi buluta gönderildi" : `${kalan} tablo hâlâ gönderilemedi — "Hata" düğmesinden sebebini okuyun`);
  }, [stok, siparisler, uretim, cariler, tanimlar, muhasebe, koliler, gorevler, mesajlar, faturalar, teklifler, fisDefteri, cop, onaylar, stokRezervasyonlari, modeller, cekGorselleri, showToast]);
  // Bağlantı gelince ve açılıştan kısa süre sonra kendiliğinden dene.
  // Kendiliğinden deneme: bağlantı geri gelince ve dakikada bir — SESSİZ (toast yok), yalnız
  // başarı bildirilir. Her açılışta hemen denemek, ağ yokken sürekli hata üretirdi.
  //
  // VERİ KAYBI (22 Eylül, v1.408.0, denetim 18 C): zamanlayıcı ve "online" dinleyicisi, efektin
  // SON kurulduğu çizimdeki `bekleyenleriYenidenGonder`i çağırıyordu. Efekt yalnız bekleyen tablo
  // SAYISI değişince yeniden kuruluyor; o kopya stok/cari/siparişin O ANKİ hâlini `tabloYaz` ile
  // hem yerele hem buluta yazıyordu. İnternet kesikken girilen iş, bağlantı gelince SİLİNİYORDU
  // (kanıt: iki fiş kesildi, "online" olayından sonra ikisi de yerel depodan gitti). Artık her
  // tetiklemede GÜNCEL fonksiyon çağrılıyor.
  const yenidenGonderRef = useRef(bekleyenleriYenidenGonder);
  yenidenGonderRef.current = bekleyenleriYenidenGonder;
  // OTURUM AÇILINCA (v1.744.16): kapalı / bilinmiyorken kapıya takılıp deftere düşen kayıtlar bir kez gönderilir (uzlaştırarak).
  // "bilinmiyor → açık" da sayılır: girişli firmada açılış göçü jeton yenilenmeden yazılamamış olabilir. Sessiz denemedir.
  const oncekiYazmaOturumuRef = useRef(yazmaOturumu);
  useEffect(() => {
    const onceki = oncekiYazmaOturumuRef.current;
    oncekiYazmaOturumuRef.current = yazmaOturumu;
    if (yazmaOturumu === "acik" && onceki && onceki !== "acik" && Object.keys(bekleyenYazmalariOku()).length) yenidenGonderRef.current(true);
  }, [yazmaOturumu]);
  // GİRİŞTE BEKLEYEN DEMETİN SAHİBİ (1.744.926, 049). Giriş sayfa yenilemeden olur (065 → setAktifKullanici): açılışta sahiplik
  // "oturumsuz" ya da önceki kullanıcı için uygulandı. Yeni kullanıcı için yeniden uygulanır: başkasının demeti park edilir, kendi parkı
  // geri konur — ikisinde de sayfa yeniden yüklenir (bellek o demetle kurulmuş / kurulmamış; açılış "yerel kazanır" yolunu yeniden kurar).
  // Değişiklik yoksa yalnız onay verilir ve bekleyen (kendi) defter gönderilir.
  const sahiplikUyguluyorRef = useRef(false);
  useEffect(() => {
    if (loading || !supabaseAcikMi() || !bekleyenGonderimKapaliMi() || sahiplikUyguluyorRef.current) return;
    // Yalnız GERÇEK kullanıcı belirince (giriş). Jeton düşünce / çıkışta ("oturumsuz") burada park edilmez: gönderim zaten kapalı
    // (kapı + yazma oturumu), çıkışta demet doluysa sayfa yeniden yüklenir ve açılış uygular.
    if (yerelSahipSimdiki(null, false).kullanici === "oturumsuz") return;
    sahiplikUyguluyorRef.current = true;
    (async () => {
      try {
        const r = await bekleyenSahiplikUygula(yerelSahipSimdiki(null, false), { yenidenYuklenecek: true });   // demet değişirse kapı yenilemeye dek kapalı
        if (r.parklanan || r.geriKonan) { setTimeout(() => { try { window.location.reload(); } catch (e) { /* */ } }, 50); return; }
        const b = bekleyenParkBildirimi(r);
        if (b) showToast(b);   // bayat-muaf: showToast her çizimde aynı işi yapar
        yenidenGonderRef.current(true);
      } catch (e) {
        console.error("Bekleyen demet sahipliği girişte uygulanamadı — gönderim kapalı:", e);
      } finally { sahiplikUyguluyorRef.current = false; }
    })();
  }, [loading, aktifKullanici && aktifKullanici.id, yazmaOturumu]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (loading || Object.keys(bekleyenYazmalar).length === 0) return;
    const z = setInterval(() => { yenidenGonderRef.current(true); }, 60000);
    const cevrimici = () => yenidenGonderRef.current(true);
    window.addEventListener("online", cevrimici);
    return () => { clearInterval(z); window.removeEventListener("online", cevrimici); };
  }, [loading, Object.keys(bekleyenYazmalar).length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ÇEVRİMDIŞI KİLİT (v1.556.1 — kullanıcı: "İnternet olmayınca uygulama çalışmayı durdursun. Kökten çözüm").
  // "Jut" olayı (v1.556.0): internetsiz girilen kayıt buluta gitmedi, sonra kayboldu. Yazma katmanı onarıldı ama
  // kökten çözüm internetsiz HİÇ kayıt girilmemesi: bağlantı yoksa tam ekran kilit, hiçbir düğme çalışmaz.
  //   • Yokluk üç yoldan öğrenilir: bir bulut isteği ağa çıkamaz (030 `baglantiBildir`), tarayıcı "offline"
  //     der, ya da yoklama (`baglantiSina`, kilitliyken 5 sn'de, açıkken 30 sn'de bir) cevap alamaz.
  //   • Buluttan okunamayıp YEREL kopyayla açıldıysa da kilitli (eski hâl üstüne iş girilmesin).
  //   • Bağlantı gelince: bekleyen kayıtlar gönderilir; yerel kopyayla açılmışsa sayfa buluttan YENİDEN açılır.
  // Supabase kurulu değilse (yalnız yerel kurulum) kilit yok. Testler `__cevrimdisiSerbest` ile açar (ağsız koşuyorlar).
  const [baglantiYok, setBaglantiYok] = useState(false);
  const cevrimdisiSerbest = typeof window !== "undefined" && !!window.__cevrimdisiSerbest;
  const yerelAcildi = !!(veriKaynagi && veriKaynagi.tur === "yerel");
  const kilitli = !cevrimdisiSerbest && supabaseAcikMi() && !loading && (baglantiYok || yerelAcildi);

  // BAŞKA CİHAZIN DEĞİŞİKLİĞİ ANINDA (v1.611.0, 047 + degisiklik-sayaci.sql). Sekme görünürken 8 sn'de bir tek satır
  // okunur; sayacı artan tablolar bizim yazmamız değilse (12 sn) ve bekleyen yazması yoksa buluttan yeniden çekilir,
  // state ve fark tabanı yenilenir, kısa toast. Stok görselsiz okunur (15 MB inmesin), görseller ekrandakinden korunur.
  // Tablo yoksa (SQL çalıştırılmadı) ilk hata sonrası yoklama 5 dk susar — konsolda bir kez söylenir.
  const degisiklikRef = useRef({ gorulen: null, mesgul: false, susturulana: 0 });
  // Ekrandaki son hâl (v1.645.7): tazelemede buluttan gelenle karşılaştırmak için — aynıysa "başka cihaz" değil (047
  // `degisiklikIcerikAyni`). Her çizimde güncellenir; geri çağırma bayat kapanış yerine bunu okur.
  const guncelDurumRef = useRef({});
  if (typeof window !== "undefined" && window.__TANI_AC) window.__TANI = guncelDurumRef;   // sınama gözlemi (yalnız okuma)
  guncelDurumRef.current = { stok, cariler, siparisler, uretim, stokRezervasyonlari, onaylar, cop, tanimlar, muhasebe, koliler, gorevler, faturalar, teklifler, fisDefteri, modeller };
  // AD ALANINI TERK ETME (v1.744.81, 013 `adAlaniDinleyicisi`): `data-ad-alani` işaretli kutu terk edilince "Her Kelime Büyük" düzenine
  // geçer; kısaltma listesi o anki Tanımlar'dan okunur. Tek dinleyici, bütün formlar.
  useEffect(() => {
    // Kullanıcı kaydı oluşturulurken (013 `kullaniciKaydi`) kısaltma listesi buradan okunur.
    adKisaltmaOkuyucuAyarla(() => (guncelDurumRef.current.tanimlar || {}).adKisaltmalari);
    return adAlaniDinleyicisi(() => (guncelDurumRef.current.tanimlar || {}).adKisaltmalari);
  }, []);
  // FİYAT KUTULARI (v1.744.42, 094 `fiyatAlanYetkileri`): ekranlar kutuyu kapatmak için buradan okur (prop zinciri kurmadan).
  if (typeof window !== "undefined") window.__fiyatYetki = fiyatAlanYetkileri(tanimlar, aktifKullanici);
  // FİŞ İPTALİ / GERİ AL DÜĞMELERİ (v1.744.44, 094 `fisIptalYetkisi`): sunucu altı modülden birinde silme ister; yetkisi olmayan
  // kullanıcıya düğme çizilmez (onay sistemi açıksa eski davranış). Ekranlar `fisIptalGizliMi()` ile okur.
  if (typeof window !== "undefined") {
    window.__fisIptalYetki = fisIptalYetkisi(tanimlar, aktifKullanici);
    window.__fisIptalGizli = fisIptalDugmesiGizli(tanimlar, aktifKullanici);
  }
  // Döner: içeriği GERÇEKTEN değişen alanlar (not yalnız bunlar için çıkar). Aynı olan alan state'e yazılmaz.
  // OKUMA BİTİNCE YENİDEN DENETİM (v1.744.155, #400 açık bulgu — 169 §8.3; gerçek PG: ekran-eski-yol-bekleyen B). Bekleyen yazma ve "kendi
  // yazmamız" denetimi (047 `degisiklikFarki`) okuma BAŞLAMADAN yapılıyordu; okuma sürerken (yavaş ağ, yük) bu cihaz aynı alanı değiştirip
  // yazması düşerse, okuma bitince ekran ve fark tabanı yine bulut hâline çevriliyordu: bekleyen değişiklik (teslimin mamul girişi, tüketimi)
  // ekrandan ve fark belleğinden silinir, bağlantı gelince yapılan gönderim farksız gider, "başarılı" sayılır ve bekleyen defter boşalırdı
  // (ölçüm: atama + işçilik sunucuda, stok YOK, "Bekleyen kayıtların hepsi buluta gönderildi"). Şimdi her alan, okuma bittikten SONRA, ekrana
  // işlenmeden hemen önce yeniden denetlenir; şunlardan biri varsa o alan bu turda İŞLENMEZ (ertelenir, sayaç "görüldü" sayılmaz, sonraki
  // turda yeniden okunur — başka cihazın değişikliği kaybolmaz, yalnız gecikir):
  //   • alanın bekleyen yazması (030 defteri) ya da bekleyen kayıt defteri (025) girdisi,
  //   • alanın tablolarından birine yazma yolda ya da okuma başladıktan sonra bu cihaz yazmış (030 `bulutSonYazma`),
  //   • alanın ekrandaki hâli okuma sürerken değişmiş (yerel değişiklik henüz yazmaya bile çıkmamış olabilir).
  // Döner dizinin `ertelenenAlanlar` alanı bu alanları taşır; yoklama onların tablolarını erteler.
  const bulutDegisikligiUygula = useCallback(async (alanlar) => {
    const tablolar = alanlar.flatMap(alaninTablolari);
    const okumaBasi = Date.now();
    const onceki = { ...guncelDurumRef.current };
    // Sürümler okuma anında YÜKLENMEZ (v1.744.165, B8): aşağıda yalnız ERTELENMEYEN alanların tablolarına yüklenir.
    const bulut = await supabasedenOku({ yalniz: tablolar, resimsiz: true, surumYukleme: false });
    const g = guncelDurumRef.current;
    const ALAN_KAYIT_TABLOSU = { stok: "urunler", cariler: "cariler", siparisler: "siparisler", uretim: "uretim", stokRezervasyonlari: "stok_rezervasyonlari", onaylar: "onaylar", cop: "cop" };
    const bekleyenDefter = bekleyenYazmalariOku();
    const kayitDefteri = typeof bekleyenKayitlariOku === "function" ? bekleyenKayitlariOku() : {};
    const ertelenenAlanlar = [];
    const ertelenmeli = (alan) => {
      const anahtar = DEGISIKLIK_ALAN_ANAHTARI[alan];
      const kayitTablo = ALAN_KAYIT_TABLOSU[alan];
      const kendiYazma = Math.max(0, ...alaninTablolari(alan).map((t) => Number(bulutSonYazma(t)) || 0));
      return (anahtar && bekleyenDefter[anahtar]) || (kayitTablo && kayitDefteri[kayitTablo]) || kendiYazma >= okumaBasi
        || (alan !== "tanimlar" && g[alan] !== onceki[alan]);
    };
    // YALNIZ ÇAKIŞMADAN KALAN KAYIT DEFTERİ (v1.744.172, bağımsız inceleme 2. tur A): gerçek sürüm çakışmasında çakışmayan kayıtların ön kaydı
    // defterde kalır (ana satırı yazıldı, alt kayıtları gitmedi — 040 `_anaKayitlariYaz`). Alan bu yüzden ertelenirse ekran / sürüm buluta
    // hiç dönmez: çakışan bayat kayıt sonraki her yazmada yeniden çakışır, tablo yenilemeye kadar kilitlenirdi. Alanın başka erteleme
    // nedeni yoksa (030 bekleyen yazması yok, tablo uçuşta değil, yazma yolda değil, ekran okuma sürerken değişmedi) açılıştaki (090)
    // birleştirme uygulanır: defterdeki kayıtlar YEREL hâliyle (gönderilmemiş alt kayıtları korunur), gerisi BULUTTAN; fark tabanı buluttan
    // kurulup defterdekiler tabandan düşer (025 `tabloBaslangicBekleyen`), sürümler yüklenirken defterdekilerin beklenen sürümü geri konur
    // (025 `bekleyenSurumleriUygula`) — sonraki yazma çakışan kaydı ezmez, kalanı kendi kimliğinden tanıyıp tamamlar.
    const birlesikAlanlar = new Set();
    const yalnizKayitDefteri = (alan) => {
      const anahtar = DEGISIKLIK_ALAN_ANAHTARI[alan];
      const kayitTablo = ALAN_KAYIT_TABLOSU[alan];
      if (!kayitTablo || !kayitDefteri[kayitTablo] || (anahtar && bekleyenDefter[anahtar])) return false;
      // Uçuş işareti burada ÖLÇÜT DEĞİL (inceleme 3. tur): çakışmadan sonra kalan için işaret bilerek durur (sayfa kapanırsa 090 tamamlasın).
      // Gerçekten yoldaki yazma `bulutSonYazma` ile görülür (030: yazma yoldayken "şimdi" döner → aşağıdaki koşul tutmaz).
      const kendiYazma = Math.max(0, ...alaninTablolari(alan).map((t) => Number(bulutSonYazma(t)) || 0));
      return kendiYazma < okumaBasi && g[alan] === onceki[alan] && Array.isArray(bulut && bulut[alan]) && Array.isArray(g[alan]);
    };
    alanlar = alanlar.filter((alan) => {
      if (!ertelenmeli(alan)) return true;
      if (yalnizKayitDefteri(alan)) { birlesikAlanlar.add(alan); return true; }
      ertelenenAlanlar.push(alan); return false;
    });
    const bulutAsil = {};
    birlesikAlanlar.forEach((alan) => {
      bulutAsil[alan] = bulut[alan];
      bulut[alan] = yereliBulutlaBirlestir(g[alan], bulut[alan], ALAN_KAYIT_TABLOSU[alan]);
    });
    // SÜRÜM = EKRANDAKİ HÂL (v1.744.165, bağımsız inceleme B8): işlenecek alanların sürümü yüklenir (içerik aynı çıksa da: ekran zaten bulut
    // hâlinde demektir). Ertelenen alanın sürümü ESKİ kalır — ekran bayatken bir sonraki yazma çakışır, başka cihazın değişikliğini ezmez.
    const surumSatirlari = (bulut && bulut.__surumSatirlari) || {};
    const yuklenecek = {};
    alanlar.forEach((alan) => alaninTablolari(alan).forEach((t) => { if (surumSatirlari[t]) yuklenecek[t] = surumSatirlari[t]; }));
    surumSatirlariniYukle(yuklenecek);
    const degisen = [];
    degisen.ertelenenAlanlar = ertelenenAlanlar;
    // Çok satırlı alanlar YAZMA biçiminde karşılaştırılır (047 `tabloIcerikAyni`, v1.645.11); tek satırlılar düz.
    const ALAN_TABLOSU = { stok: "urunler", cariler: "cariler", siparisler: "siparisler", uretim: "uretim",
      stokRezervasyonlari: "stok_rezervasyonlari", onaylar: "onaylar", cop: "cop" };
    const farklar = {};
    const ayni = (alan, yeni) => {
      const fark = ALAN_TABLOSU[alan] ? tabloIcerikFarki(ALAN_TABLOSU[alan], g[alan], yeni) : (degisiklikIcerikAyni(g[alan], yeni) ? null : "içerik");
      if (!fark) return true; degisen.push(alan); farklar[alan] = fark; return false;
    };
    alanlar.forEach((alan) => {
      if (alan === "stok") {
        const mevcutGorsel = {};
        (stokGuncelRef.current || sonStokRef.current || []).forEach((u) => { const gr = urunGorselleri(u); if (gr) mevcutGorsel[u.id] = gr; });
        const yeni = gorselleriBirlestir(bulut.stok, mevcutGorsel);
        if (!ayni("stok", yeni)) { setStok(yeni, { buluttan: true }); tabloBaslangicTam("urunler", yeni); }
      } else if (alan === "cariler") { if (!ayni(alan, bulut.cariler)) { setCariler(bulut.cariler); tabloBaslangicTam("cariler", bulut.cariler); } }
      else if (alan === "siparisler") { if (!ayni(alan, bulut.siparisler)) { setSiparisler(bulut.siparisler); tabloBaslangicTam("siparisler", bulut.siparisler); } }
      else if (alan === "uretim") { if (!ayni(alan, bulut.uretim)) { setUretim(bulut.uretim); tabloBaslangicTam("uretim", bulut.uretim); } }
      else if (alan === "stokRezervasyonlari") { if (!ayni(alan, bulut.stokRezervasyonlari || [])) { setStokRezervasyonlari(bulut.stokRezervasyonlari || []); tabloBaslangicTam("stok_rezervasyonlari", bulut.stokRezervasyonlari || []); } }
      else if (alan === "onaylar") { if (!ayni(alan, bulut.onaylar || [])) { setOnaylar(bulut.onaylar || []); tabloBaslangicTam("onaylar", bulut.onaylar || []); } }
      else if (alan === "cop") { const c = copuBuda(bulut.cop || []); if (!ayni(alan, c)) { setCop(c); tabloBaslangicTam("cop", bulut.cop || []); } }
      else if (alan === "tanimlar") {
        // Tanımlar bulut hâli ekrandakine EKLENİR: yalnız buluttan gelen anahtarlar karşılaştırılır.
        if (bulut.tanimlar) {
          const mevcut = Object.fromEntries(Object.keys(bulut.tanimlar).map((k) => [k, (g.tanimlar || {})[k]]));
          // KARŞILAŞTIRMA BULUTLA (v1.744.48): burada `ayni(alan, mevcut)` çağrılıyordu — o yardımcı ekrandaki Tanımlar'ı (g.tanimlar)
          // verilen değerle karşılaştırır, `mevcut` ise ekrandaki hâlin KENDİ alt kümesi: anahtar kümeleri aynıyken hep "aynı" çıkıyor,
          // buluttan gelen Tanımlar ekrana HİÇ işlenmiyordu; taban ise (aşağıda) bulut hâline geçiyordu. Sonuç (canlıda 27 Kasım, renk
          // adı sunucuda değiştikten sonra "N üründe" rozeti kayboldu): ekranda eski ad kalıyor, aynı cihazın SONRAKİ Tanımlar kaydı
          // eski adı "yerel değişiklik" sanıp sunucuya geri yazıyor, kalemler yeni adda kaldığı için bağ kopuyordu. Doğrusu: ekrandaki
          // değerler (bulutun getirdiği anahtarlar için) BULUT hâliyle karşılaştırılır.
          if (!degisiklikIcerikAyni(mevcut, bulut.tanimlar)) { degisen.push(alan); farklar[alan] = "içerik"; setTanimlar((t) => ({ ...t, ...bulut.tanimlar })); }
          // TABAN + TAZELİK (v1.744.16): ekran sunucu hâline geçti — sonraki tanım yazması bununla üç yönlü uzlaşır.
          tekilTabanAyarla("tanimlar", bulut.tanimlar);
          tanimlarOkundu();
        }
      }
    });
    // Birleşik uygulanan alanların fark TABANI buluttandır (yukarıdaki dal ekranı = birleşik hâli tabana da koydu): defterdeki kayıtlar
    // tabandan düşer ki sonraki yazma onları (ve gönderilmemiş alt kayıtlarını) göndersin. Stokta görseller ekrandakiyle aynı biçimde.
    birlesikAlanlar.forEach((alan) => {
      const tablo = ALAN_KAYIT_TABLOSU[alan];
      let taban = bulutAsil[alan] || [];
      if (alan === "stok") {
        const mevcutGorsel = {};
        (stokGuncelRef.current || sonStokRef.current || []).forEach((u) => { const gr = urunGorselleri(u); if (gr) mevcutGorsel[u.id] = gr; });
        taban = gorselleriBirlestir(taban, mevcutGorsel);
      }
      tabloBaslangicBekleyen(tablo, taban, bulut[alan]);
      gunlukYaz(`Yoklama: ${tablo} çakışmadan kalan bekleyen kayıtlarla birleştirildi (defterdekiler yerelden, gerisi buluttan)`, "veri", { tablo });
    });
    // Tek satırlık tablolar: `veri` sütunu bütün hâl.
    const tekil = { muhasebe: setMuhasebe, koliler: setKoliler, gorevler: setGorevler, faturalar: setFaturalar, teklifler: setTeklifler, fis_defteri: setFisDefteri, modeller: setModeller };
    const tekilAlan = { muhasebe: "muhasebe", koliler: "koliler", gorevler: "gorevler", faturalar: "faturalar", teklifler: "teklifler", fis_defteri: "fisDefteri", modeller: "modeller" };
    for (const [tablo, setX] of Object.entries(tekil)) {
      if (!alanlar.includes(tekilAlan[tablo])) continue;
      const sat = await supabaseTumSatirlar(tablo);
      if (sat[0] && sat[0].veri != null) {
        // Ekran bulut hâline geçiyor → taban da (v1.725.0, 030): sonraki yazma bu hâlden üç yönlü birleşir.
        // K-249-6 (1.744.964, 038): incelemedeki liste kayıtları ekranda yerel (gönderilmemiş) hâliyle kalır; taban yine bulut.
        const gosterilen = listeV2Aktif(tablo) ? listeIncelemeUygula(tablo, sat[0].veri) : sat[0].veri;
        if (!ayni(tekilAlan[tablo], gosterilen)) setX(tablo === "fis_defteri" ? (onceki) => defterSunucuFisleriyleBirlestir(gosterilen, (onceki || []).filter((f) => f && f.sunucu)) : gosterilen);
        tekilTabanAyarla(tablo, sat[0].veri);
      }
    }
    // SUNUCU FİŞLERİ (v1.732.0, 078): stok, cari, kasa ya da defter değiştiyse fiş listesi de tazelenir (başka cihazın fişi).
    if (fisKesYolu() && alanlar.some((a) => ["stok", "cariler", "muhasebe", "fisDefteri"].includes(a))) {
      try { const sf = await sunucuFisleriniOku(); setFisDefteri((d) => defterSunucuFisleriyleBirlestir(d, sf)); }
      catch (e) { /* bir sonraki turda */ }
    }
    degisen.farklar = farklar;   // tanı: günlüğe (aşağıda) — hangi kayıt / alan farklı çıktı
    return degisen;
  }, []);
  // SUNUCUNUN AÇTIĞI CARİ (güvenlik 22, 266): site kayıt onayı cariyi SUNUCUDA açar; ekran onu buluttan alır (state + fark tabanı +
  // sürüm birlikte — yerelde açılsaydı aynı kimlik bulut yazmasıyla tekrar giderdi). Değişiklik sayacının kuralları aynen: bekleyen cari
  // yazması varsa ya da bu cihaz son 12 sn'de carilere yazdıysa (ya da yazma yoldaysa) tazelenmez — yerel değişiklik ezilmesin; sayaç
  // birkaç saniye sonra yine getirir.
  const carileriBuluttanTazele = useCallback(() => {
    if (!supabaseAcikMi()) return;
    if (bekleyenYazmalariOku()["cari:data"]) return;
    const sonYazma = Math.max(0, ...alaninTablolari("cariler").map((t) => Number(bulutSonYazma(t)) || 0));
    if (Date.now() - sonYazma < DEGISIKLIK_KENDI_YAZMA_MS) return;
    bulutDegisikligiUygula(["cariler"]).catch((e) => console.warn("Cariler buluttan tazelenemedi:", e && e.message));
  }, [bulutDegisikligiUygula]);
  // SUNUCU İŞLEVİNİN YAZDIĞI ÜRÜN SATIRI EKRANA (v1.744.120, 057 `HammaddeYapiSatiri`). Kullanıcı (4 Aralık, canlı 1.744.118): "Belirle
  // sonrası sürüm çakışması çıkıyor: beklenen 11, sunucuda 12, muhtemelen bu bilgisayar". Neden: `hy_kart_kullanim_degistir` ürünü
  // SUNUCUDA günceller, `urunler_surum` tetikleyicisi sürümü 11→12 yapar; istemci ardından alanı `onUrunGuncelle` ile ekrana koyuyordu —
  // o da OLAĞAN ürün yazmasıdır, bildiği eski sürümle (11) PATCH gönderir, koşul tutmaz → çakışma şeridi (gerçek yerel PG ile yeniden
  // üretildi: ONCE-ekran-surum-1.744.118). Doğrusu: sunucunun yazdığı satır, başka cihaz değişikliğini ekrana işleyen yolla gelir
  // (`bulutDegisikligiUygula`: state + fark tabanı + sürüm birlikte, yazma YOK) — ikinci yazma oluşmaz, sürüm 12 öğrenilir.
  // YEREL DEĞİŞİKLİK EZİLMEZ: bütün stok buluttan okunup ekrana konduğu için, bu cihazın stok yazması yoldaysa bitmesi beklenir (en çok
  // ~10 sn); hâlâ yoldaysa ya da gönderilememiş stok yazması (bekleyen defter) varsa tazelenmez → false. Değer sunucuda kalır; değişiklik
  // yoklaması yazma bitince aynı yolla getirir (o yol da bekleyen / kendi yazmasını aynı kuralla erteler). Döner: true = ekran sunucu hâlinde,
  // false = yazma yolda / bekliyor (dokunulmadı). Okuma düşerse hata FIRLATIR (çağıran "okunamadı" der; ekran değişmez).
  const stokuSunucudanUygula = useCallback(async () => {
    if (!supabaseAcikMi()) return false;
    const tablolar = alaninTablolari("stok");
    const yolda = () => tablolar.some((t) => (_bulutYoldakiYazma[t] || 0) > 0);
    for (let i = 0; i < 40 && yolda(); i += 1) await new Promise((r) => setTimeout(r, 250));
    if (yolda() || bekleyenYazmalariOku()["stok:items"]) return false;
    const _d = await bulutDegisikligiUygula(["stok"]);
    // Okuma sürerken bekleyen / yerel değişiklik çıktıysa ekran sunucu hâline geçmedi (v1.744.155): "dokunulmadı" sözleşmesi.
    return !(_d.ertelenenAlanlar || []).length;
  }, [bulutDegisikligiUygula]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    window.__stokuSunucudanUygula = stokuSunucudanUygula;
    return () => { if (window.__stokuSunucudanUygula === stokuSunucudanUygula) delete window.__stokuSunucudanUygula; };
  }, [stokuSunucudanUygula]);
  useEffect(() => {
    if (loading || !supabaseAcikMi()) return undefined;
    const yokla = async () => {
      const d = degisiklikRef.current;
      if (d.mesgul || document.hidden || baglantiYok || !oturumVarMi() || Date.now() < d.susturulana) return;
      d.mesgul = true;
      try {
        const sat = await supabaseIstek("degisiklik?id=eq.tekil&select=sayaclar");
        const yeni = (Array.isArray(sat) && sat[0] && sat[0].sayaclar) || {};
        if (d.gorulen === null) { d.gorulen = yeni; return; }
        const f = degisiklikFarki(d.gorulen, yeni, { sonYazma: bulutSonYazma, simdi: Date.now(), bekleyenAnahtarlar: Object.keys(bekleyenYazmalariOku()) });
        const sonErtelenenAlanlar = [];
        if (f.alanlar.length) {
          const degisen = await bulutDegisikligiUygula(f.alanlar);
          (degisen.ertelenenAlanlar || []).forEach((a) => sonErtelenenAlanlar.push(a));
          // İçeriği aynı çıkan alan (kendi geç görülen yazmamız) notta yazılmaz; hiçbiri değişmediyse not yok.
          if (degisen.length) {
            const adlar = degisen.map((a) => DEGISIKLIK_ALAN_ADI[a] || a).join(", ");
            gunlukYaz(`Başka cihazdan güncellendi: ${adlar}`, "veri", { tablolar: f.tablolar, farklar: degisen.farklar });
            console.info("[değişiklik] tazelendi:", adlar, JSON.stringify(degisen.farklar || {}));
            showToast(`Başka cihazdan güncellendi: ${adlar}`);
          }
        }
        // İŞLENMEDEN ERTELENEN ALANLAR (v1.744.155, `bulutDegisikligiUygula`): okuma sürerken bekleyen / kendi yazması çıkan alanın tabloları
        // "görüldü" sayılmaz — sonraki turda yeniden okunur.
        const ertelenen = [...(f.ertelenen || [])];
        sonErtelenenAlanlar.forEach((alan) => f.tablolar.forEach((t) => { if (DEGISIKLIK_TABLO_ALANI[t] === alan) ertelenen.push(t); }));
        d.gorulen = degisiklikGoruldu(d.gorulen, yeni, ertelenen);
      } catch (e) {
        // Tablo yok (SQL çalıştırılmadı) ya da yetki yok: 5 dk sus, bir kez söyle. Ağ hatası: bir sonraki tur.
        if (/HTTP 4|Supabase 4|42P01|does not exist|permission/i.test(String((e && e.message) || e))) {
          if (!degisiklikRef.current.susturulana) console.warn("Değişiklik sayacı okunamadı — degisiklik-sayaci.sql çalıştırılmalı:", e);
          degisiklikRef.current.susturulana = Date.now() + 5 * 60 * 1000;
        }
      } finally { degisiklikRef.current.mesgul = false; }
    };
    const z = setInterval(yokla, DEGISIKLIK_YOKLAMA_MS);
    const gorunurluk = () => { if (!document.hidden) yokla(); };
    document.addEventListener("visibilitychange", gorunurluk);
    yokla();
    return () => { clearInterval(z); document.removeEventListener("visibilitychange", gorunurluk); };
  }, [loading, baglantiYok, bulutDegisikligiUygula, showToast]);

  useEffect(() => {
    if (cevrimdisiSerbest || !supabaseAcikMi()) return undefined;
    window.__baglantiDegisti = (varMi) => setBaglantiYok(!varMi);
    // Katmandaki durum da güncellenir: yoksa yoklama "var" dediğinde değişiklik sayılmaz, kilit kalkmazdı.
    const cevrimdisi = () => { baglantiBildir(false, "tarayıcı çevrimdışı"); setBaglantiYok(true); };
    const cevrimici = () => { baglantiSina(); };
    window.addEventListener("offline", cevrimdisi);
    window.addEventListener("online", cevrimici);
    if (typeof navigator !== "undefined" && navigator.onLine === false) setBaglantiYok(true);
    return () => { window.__baglantiDegisti = null; window.removeEventListener("offline", cevrimdisi); window.removeEventListener("online", cevrimici); };
  }, [cevrimdisiSerbest]);
  useEffect(() => {
    if (cevrimdisiSerbest || !supabaseAcikMi() || loading) return undefined;
    const z = setInterval(() => { if (!document.hidden || baglantiYok || yerelAcildi) baglantiSina(); }, baglantiYok || yerelAcildi ? 5000 : 30000);
    return () => clearInterval(z);
  }, [cevrimdisiSerbest, loading, baglantiYok, yerelAcildi]);
  // Bağlantı geri geldi: önce bekleyenler gider; yerel kopyayla açılmışsa bulut hâliyle yeniden açılır.
  const yenidenAcildiRef = useRef(false);
  useEffect(() => {
    if (cevrimdisiSerbest || loading || baglantiYok) return;
    (async () => {
      try { await yenidenGonderRef.current(true); } catch (e) { /* defterde kalır, sonra yine denenir */ }
      if (yerelAcildi && !yenidenAcildiRef.current) {
        // Döngü freni: internet var ama bulut OKUNAMIYORSA (sunucu hatası) yeniden açmak yine yerele düşer ve sayfa
        // kendini yenileyip dururdu. Önce bulut gerçekten okunuyor mu bakılır; son 30 sn'de yenilendiyse beklenir.
        try { await supabaseIstek("tanimlar?select=id&limit=1"); } catch (e) { return; }
        let son = 0;
        try { son = Number(window.sessionStorage.getItem("kilit:yenidenAcilis")) || 0; } catch (e) { /* */ }
        if (Date.now() - son < 30000) return;
        try { window.sessionStorage.setItem("kilit:yenidenAcilis", String(Date.now())); } catch (e) { /* */ }
        yenidenAcildiRef.current = true;
        window.location.reload();
      }
    })();
  }, [baglantiYok, loading, yerelAcildi, cevrimdisiSerbest]);

  // SÜRÜM KONTROLÜ VE OTOMATİK GEÇİŞ (25 Eylül, v1.447.0 — bkz. `surumeOtomatikGec`).
  //   • AÇILIŞTA: yeni sürüm varsa sormadan geçilir. Henüz bir şey girilmedi, kaybolacak iş yok.
  //   • UZUN SÜRE ARKA PLANDA KALIP GERİ GELİNCE (telefonda "uygulama" olarak açılan ekran böyle
  //     döner — sayfa yeniden yüklenmez, eski sürüm bellekte kalır): 10 dakikadan uzun gizli
  //     kaldıysa geçilir. Kısa süreli geçişte (WhatsApp'a bakıp dönmek) GEÇİLMEZ: yarım form kaybolurdu.
  //   • ÇALIŞIRKEN (10 dakikada bir bakılır): geçilmez, üstte "Yeni sürüm — Güncelle" şeridi çıkar.
  // Yerel veri ve bekleyen yazmalar aynı adresin deposunda; yeni sürüm onları aynen görür.
  useEffect(() => {
    let durduruldu = false;
    let gizlenme = null;
    const esik = window.__surumGeriDonusEsigiMs || 10 * 60 * 1000;   // test kancası
    const bak = async (gecisSerbest) => {
      const v = await guncelSurumuOku();
      if (durduruldu) return;
      if (gecisSerbest && surumeOtomatikGec(v, SURUM)) return;
      setYayinSurum(v);
    };
    bak(true);
    const z = setInterval(() => bak(false), 10 * 60 * 1000);
    const gorunurluk = () => {
      if (document.visibilityState === "hidden") { gizlenme = Date.now(); return; }
      const uzunSure = gizlenme !== null && Date.now() - gizlenme >= esik;
      gizlenme = null;
      bak(uzunSure);
    };
    document.addEventListener("visibilitychange", gorunurluk);
    return () => { durduruldu = true; clearInterval(z); document.removeEventListener("visibilitychange", gorunurluk); };
  }, []);

  // ---- Kullanıcı yetkilendirme ve onay sistemi ----
  // Not: Bu, tarayıcı tarafında (client-side) çalışan bir yetki kontrolüdür — gerçek bir güvenlik
  // duvarı değildir, ama günlük kullanımda kimin ne yapabileceğini düzenlemek ve hassas işlemleri
  // yöneticinin onayına bağlamak için yeterlidir.
  // PANEL KULLANICISI (17 Eylül): menüsü yok, tek ekrana kilitli.
  const panelKullanicisi = !!(tanimlar.girisAktifMi && aktifKullanici && aktifKullanici.rol === "Panel");
  const panelEkranAyari = panelKullanicisi
    ? (PANEL_EKRANLARI.find((x) => x.key === (aktifKullanici.panelEkrani || "barkod")) || PANEL_EKRANLARI[0])
    : null;
  // Panel kullanıcısı hangi sekmede olursa olsun kendi ekranına döner: adres/geçmiş ya da
  // uygulamanın kendi yönlendirmesi onu başka bir modüle taşımasın.
  useEffect(() => {
    if (panelEkranAyari && tab !== panelEkranAyari.tab) setTab(panelEkranAyari.tab);
  }, [panelEkranAyari, tab]);

  // YETKİ KARARI AYRI DOSYADA (19 Eylül, 2. madde): saf bir kural — girdisi tanımlar, kullanıcı,
  // modül ve işlem; çıktısı evet/hayır. App'in içinde durmasının tek sebebi state'e yakınlığıydı.
  // `094-yetki.jsx`e taşındı; burada yalnız o kurala bağlanan ince bir sarmalayıcı kaldı.
  function kullaniciYetkisiVar(modul, islemTipi) {
    return yetkiVarMi(tanimlar, aktifKullanici, modul, islemTipi);
  }

  useEffect(() => {
    if (!aktifKullanici) { setStk2Kurulu(false); return undefined; }
    let iptal = false;
    stk2KuruluMu().then((v) => { if (!iptal) setStk2Kurulu(v); });
    return () => { iptal = true; };
  }, [aktifKullanici && aktifKullanici.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  // U1 OKUMA DEPOSU (045b): model kurulu + açık dönem D1 iken, D1 sayısını gösteren ekranlardan birine her geçişte yeniden okunur
  // (yeni model ekranında yapılan iş geri dönünce görünsün). Seçim: sürekli yoklama yok; ekrandaki "Yenile" elle okur.
  const stk2OkumaYenile = useCallback(async () => {
    const d1 = !!stk2Kurulu && eskiYolD1Kapali();
    if (d1 && STK2_OKUMA.durum !== "acik") { STK2_OKUMA.durum = "yukleniyor"; setStk2OkumaSurum((n) => n + 1); }
    await stk2OkumaYukle(d1);
    setStk2OkumaSurum((n) => n + 1);
  }, [stk2Kurulu]);
  useEffect(() => {
    if (!stk2Kurulu) { if (STK2_OKUMA.durum !== "kapali") { stk2OkumaYukle(false); setStk2OkumaSurum((n) => n + 1); } return; }
    if (["stok", "mamulstok", "depo", "siparis", "satinalma"].includes(tab)) stk2OkumaYenile();
  }, [stk2Kurulu, tab]);   // eslint-disable-line react-hooks/exhaustive-deps

  // SEKME YETKİ KAPISI (v1.569.0, denetim): modüller hep kurulu, yalnız gizleniyor; görüntüleme yetkisi yalnız MENÜYÜ
  // süzüyordu. Ürün/sipariş kartındaki "cariye git" gibi bağlantılar yetkisiz kullanıcıya Cari'yi, Üretim'i açıyordu.
  // Menüde yetkiye bağlı her sekme burada da bağlı; yetkisiz sekmeye geçilirse Anasayfa'ya dönülür.
  const SEKME_MODULU = { cari: "cari", uretim: "uretim", modelhane: "stok", fiyatlistesi: "stok", muhasebe: "muhasebe",
    cekler: "muhasebe", odemetahsilat: "muhasebe", odemerapor: "muhasebe", bankaexcel: "muhasebe", mutabakat: "cari", finansrapor: "muhasebe", gelirgider: "muhasebe", fisler: "fisler", tanimlar: "tanimlar", stk2: "stok" };
  useEffect(() => {
    // FİNANS RAPORLARI GÖRÜNÜRLÜĞÜ (v1.689.0, 094): modül yetkisi olsa da görünürlük kutusu kapalıysa girilmez.
    if (FINANS_RAPOR_SEKMELERI.includes(tab) && aktifKullanici && !gorebilirMi(tanimlar, aktifKullanici, "finansRaporlari")) {
      setTab("anasayfa"); showToast("Bu bölüm için yetkiniz yok"); return;
    }
    const m = SEKME_MODULU[tab];
    if (!m || !aktifKullanici || yetkiVarMi(tanimlar, aktifKullanici, m, "goruntuleme")) return;
    setTab("anasayfa");
    showToast("Bu bölüm için yetkiniz yok");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, tanimlar, aktifKullanici]);

  // YETKİ TAZELEME (v1.569.0): oturumdaki kullanıcı nesnesi girişte bir kez alınıyordu; Yönetici yetkiyi kaldırsa ya da
  // kullanıcıyı pasif yapsa yeniden girişe kadar eski yetkiler geçerliydi. Tanımlardaki güncel kaydın rolü/yetkileri/
  // pasifliği oturuma yansıtılır; pasifleşen kullanıcının oturumu kapanır.
  useEffect(() => {
    if (!aktifKullanici || aktifKullanici.id === "test-modu") return;
    const guncel = (tanimlar.kullanicilar || []).find((k) => k.id === aktifKullanici.id);
    // 948 (M7b4 §10): bellekteki liste başka kullanıcının MASKELİ görüşü olabilir (aynı cihazda kullanıcı değişimi, sunucu okuması
    // gelmeden): kendi kaydı maskeliyse yetkiler bundan alınmaz (yetkisi boş görünür ve oturum yetkileri silinirdi). Sunucu okuması
    // gelince kendi tam kaydı gelir.
    if (!guncel || guncel.epostaGizli) return;
    if (guncel.pasif) { setAktifKullanici(null); showToast("Hesabınız pasif yapıldı — oturum kapatıldı"); return; }
    if (guncel.rol !== aktifKullanici.rol || JSON.stringify(guncel.yetkiler || {}) !== JSON.stringify(aktifKullanici.yetkiler || {})) {
      setAktifKullanici((a) => (a ? { ...a, rol: guncel.rol, yetkiler: guncel.yetkiler } : a));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tanimlar.kullanicilar, aktifKullanici]);

  // ONAY SİSTEMİ APP'TE KALIYOR (19 Eylül denemesi): ayrı dosyaya taşınmak istendi ama
  // `onayUygula` SİLME ZİNCİRLERİNİ çağırıyor ve onlar App'te çok daha sonra tanımlanıyor.
  // Hook'a almak, henüz var olmayan fonksiyonları parametre olarak istemek demekti; taşıma geri
  // alındı. Bu blok, bölünmesi için önce silme zincirleriyle arasındaki bağın çözülmesi gereken
  // bir parça — bölmek her zaman doğru cevap değil.

  // HAYALET KARŞILANAN ONARIMI (20 Eylül): sipariş kaleminin sayacını, stok hareketlerinden
  // hesaplanan GERÇEK sevk miktarına çeker. Sevkiyat/üretim silindiğinde sayaç geri alınmadığı
  // için sipariş kısmen planlanamaz kalıyordu — 136 çiftin 16'sı hiçbir yerde görünmeden
  // kayboluyordu.
  // KARŞILANAN HAREKETLERDEN TÜRETİLİYOR (20 Eylül): stok ya da siparişler değiştiğinde yeniden
  // hesaplanıyor. `setStok` içinde yapmak yetmiyordu — açılışta stok, siparişlerden ÖNCE
  // yükleniyor ve türetme boş listeyle çalışıp sonra üzerine yazılıyordu.
  //
  // Sonsuz döngü yok: hesap bir şey değiştirmezse AYNI dizi referansı dönüyor, effect durur.




  // SİLİNMİŞ SİPARİŞİN BAĞ KALINTISI (v1.512.0). v1.512.0 öncesi doğrudan silme yolu siparişi siliyor,
  // fişlerini bırakıyordu. Kullanıcının kuralına göre bu DOĞRU sonuç (fiş bağımsız kalır) — yanlış olan
  // yalnız hareketlerde kalan sipariş kimliği ("bağlı sipariş silinmiş" uyarısı). Temizlik yalnız kimliği
  // kaldırır, numarayı "(iptal)" yapar; miktar, tutar, stok DEĞİŞMEZ (bkz. 088 `yetimSiparisBaglariniCoz`).
  const yetimSiparisBaglariniTemizle = useCallback(async () => {
    const r = yetimSiparisBaglariniCoz(stok, cariler, siparisler);
    if (r.sayi === 0) { showToast("Silinmiş siparişe bağlı hareket yok"); return; }
    // Değişim bayrakları beklemeden ÖNCE hesaplanıyor (bekleme sonrası state fotoğrafı okunmasın).
    const stokDegisti = r.stok.some((x, i) => x !== stok[i]);
    const cariDegisti = r.cariler.some((x, i) => x !== cariler[i]);
    const sonuclar = [];
    if (stokDegisti) { setStok(r.stok); sonuclar.push(await yazimiIzle(tabloYaz("stok:items", "urunler", r.stok), "Stok kartları", r.stok)); }
    if (cariDegisti) { setCariler(r.cariler); sonuclar.push(await yazimiIzle(tabloYaz("cari:data", "cariler", r.cariler), "Cari kartları", r.cariler)); }
    const basarisiz = sonuclar.filter((x) => x && x.ok === false);
    gunlukYaz(`Silinmiş sipariş bağları çözüldü: ${r.siparisNolar.join(", ")}`, "veri", { hareket: r.sayi, basarisizYazma: basarisiz.length });
    showToast(basarisiz.length
      ? `⚠ Bağlar bu bilgisayarda çözüldü ama buluta yazılamadı (${basarisiz[0].hata})`
      : `${r.sayi} hareketin silinmiş sipariş bağı çözüldü (${r.siparisNolar.join(", ")}) — fişler bağımsız, stok ve cari değişmedi`);
  }, [stok, cariler, siparisler, showToast]);


  // ONAY SİSTEMİ AYRI DOSYADA (19 Eylül, 2. madde, 13. tur): `075-onay.jsx`.
  //
  // İlk denemede (v1.350.0) taşınamamıştı: `onayUygula` SİLME ZİNCİRLERİNİ çağırıyor, onlar ise
  // App'te çok daha sonra tanımlanıyor. Bağ artık bir REF ile çözüldü — hook işleri ref üzerinden
  // çağırıyor, App zincirler hazır olunca ref'i dolduruyor. Böylece tanım sırası bağımlılık
  // olmaktan çıktı.
  const onayIsleriRef = useRef({});
  const {
    onaySave, onayIste, onayUygula, onayaKarar, onayliIslem, setOnayliIslem,
    muhasebeOnayliIslem, setMuhasebeOnayliIslem, onayBelirsizIdler, onayBelirsizCoz,
    onayUygulamaKayitlari, onayUygulamaTamamla, onayUygulamaKapat, onayMaliYerelBitti,
  } = useOnaySistemi({ onaylar, setOnaylar, aktifKullanici, showToast, siparisler, setSiparisler, islerRef: onayIsleriRef, tanimlar, bulutYenile: bulutDegisikligiUygula,
    hazir: !loading && !!aktifKullanici });   // 972: sonucu bilinmeyen kararlar veriler yüklenince sorulur

  const kaydetmeHatasiBildir = useCallback((hata, etiket, veri) => {
    const mesaj = String((hata && hata.message) || "");
    if (mesaj.startsWith("BOYUT_ASIMI")) {
      const bayt = veriBoyutu(veri);
      hataGoster(
        `${etiket} kaydedilemedi — boyut sınırı aşıldı`,
        `${etiket} verisi ${boyutMetni(bayt)}, sınır ${boyutMetni(DEPO_SINIRI)}.\n\n` +
        "Sebep genellikle ürün görselleridir: görseller ürün kaydının İÇİNDE saklanıyor ve hepsi tek " +
        "kayda sığmak zorunda. Bu kayıt buluta YAZILAMADI — değişiklik yalnızca bu cihazda duruyor, " +
        "sayfayı yenilerseniz kaybolur.\n\n" +
        "Ne yapmalı: Tanımlar > Depolama Durumu'ndan hangi kayıtların yer kapladığını görün ve " +
        "kullanılmayan ürün görsellerini kaldırın."
      );
      return;
    }
    // TARAYICI DEPOSU DOLDU. Bu, kaydın kendi boyutuyla ilgili DEĞİL: 523 KB'lık bir kayıt bile,
    // depoda yer kalmadıysa yazılamıyor. "Veri boyutu 523 KB" demek kullanıcıyı yanlış yere
    // bakmaya yönlendiriyordu — asıl soru "depoyu ne dolduruyor".
    if (kotaHatasiMi(hata)) {
      const kullanim = depoKullanimi();
      const enBuyukler = kullanim
        ? kullanim.kayitlar.slice(0, 8).map((k) => `  ${k.anahtar} — ${boyutMetni(k.bayt)}`).join("\n")
        : "  (okunamadı)";
      const karakter = depoKarakterYuku();
      hataGoster(
        `${etiket} kaydedilemedi — tarayıcı deposu dolu`,
        `Bu kayıt ${boyutMetni(veriBoyutu(veri))}, yani sorun onun büyüklüğü değil: TARAYICININ ` +
        `yerel deposunda yer kalmamış (çoğu tarayıcıda toplam sınır ~5 MB).\n\n` +
        (kullanim ? `Toplam kullanım: ${boyutMetni(kullanim.toplam)}` : "") +
        // localStorage kotası KARAKTER sayar (UTF-16), bayt değil. İkisini birlikte yazmak,
        // "850 KB veri var ama kota doldu" çelişkisini açıklıyor.
        (karakter != null ? ` · ${(karakter / 1024).toFixed(1)} bin karakter\n\n` : "\n\n") +
        `En çok yer kaplayanlar:\n${enBuyukler}\n\n` +
        "Bu değişiklik KAYDEDİLMEDİ — sayfayı yenilerseniz kaybolur.\n\n" +
        (kullanim && kullanim.yabanci > kullanim.bizim
          ? "DİKKAT: deponun çoğunu BU UYGULAMAYA AİT OLMAYAN kayıtlar kullanıyor " +
            `(${boyutMetni(kullanim.yabanci)}). Dosyadan açılan sayfalar aynı tarayıcı deposunu ` +
            "paylaşır. Buradan görsel silmek yer AÇMAZ; o kaydı ait olduğu uygulamadan temizlemeniz gerekir."
          : "Ne yapmalı: Tanımlar > Çöp Kutusu'nu boşaltmak en hızlı yer açma yolu; " +
            "ardından kullanılmayan ürün görsellerini kaldırın.")
      );
      return;
    }

    // Yazmalar artık sıraya alınıyor ve üç kez deneniyor; buraya düşen bir hata GEÇİCİ DEĞİL demektir.
    // Bu yüzden "tekrar deneyin" demiyoruz — gerçek sebebi gösterip ne yapılacağını söylüyoruz.
    hataGoster(
      `${etiket} kaydedilemedi`,
      `${mesaj || "depolama yanıt vermedi"}\n\n` +
      `Veri boyutu: ${boyutMetni(veriBoyutu(veri))}\n` +
      "Yazma sıraya alınıp üç kez denendi; buraya düşen hata GEÇİCİ DEĞİL. " +
      "Sorun sürerse sayfayı yenileyip tekrar deneyin."
    );
  }, [hataGoster]);
  // Yazma katmanının (`yazimiIzle`) yerel hata köprüsü — bkz. 040-esitle.
  useEffect(() => {
    window.__kayitHatasiBildir = kaydetmeHatasiBildir;
    return () => { if (window.__kayitHatasiBildir === kaydetmeHatasiBildir) delete window.__kayitHatasiBildir; };
  }, [kaydetmeHatasiBildir]);

  // ÇÖP BAĞLANTILARI (v1.549.0). `copaAt` ve görev/model/mesaj kaydediciler bu noktadan SONRA tanımlanıyor; doğrudan
  // kullanmak tanımlanmadan erişim (TDZ) olurdu. Ref'ler burada kurulur, aşağıda tanımlandıkları yerde doldurulur.
  // Hepsi erken dönüşlerden (BULUT ÖN GİRİŞ) ÖNCE — kanca sırası her çizimde aynı kalmalı.
  const copaAtRef = useRef(null);
  const ekGeriYukleRef = useRef({});
  const topluSilmeBildirRef = useRef(null);
  const tanimRef = useRef(tanimlar);
  tanimRef.current = tanimlar;
  // Stok v2 köprüsü (038) renk/beden adını Tanımlar'dan kimliğe çevirir: yazma anındaki Tanımlar'ı bilsin.
  stokV2TanimlarAyarla(tanimlar);
  const gorevRef = useRef(gorevler);
  gorevRef.current = gorevler;
  const modelRef = useRef(modeller);
  modelRef.current = modeller;
  const mesajRef = useRef(mesajlar);
  mesajRef.current = mesajlar;
  // FİYAT LİSTESİ İLK AÇILIŞTA KURULUR (v1.550.0), sonra kurulu kalır: gizli (display:none) hâlde baştan
  // DOM'da durunca başka ekranların tablo/kutu aramalarına karışıyordu; her açılışta yeniden kurulursa da
  // kaydedilmemiş düzenlemeler kaybolurdu.
  const fiyatListesiAcildiRef = useRef(false);
  if (tab === "fiyatlistesi") fiyatListesiAcildiRef.current = true;
  // TANIMDAN SİLİNEN HER ÖĞE ÇÖPE: renk, beden, proses, kullanıcı, asorti, gider kartı… Tek tek düğmelere bağlamak
  // yerine kaydetme anındaki fark (077 `tanimdanDusenler`) — yeni bir tanım listesi de kendiliğinden kapsanır.
  // Tanımları yazan iki yol da (saveTanimlar, tanimlarKodluYaz) bundan geçer.
  // Yalnız ref okur → bağımlılıksız useCallback; kimliği sabit.
  const tanimSilinenleriCopeAt = useCallback((sonraki) => {
    const dusenler = tanimdanDusenler(tanimRef.current, sonraki);
    // Bu cihazda silindi defteri (089): buluttaki hâlle birleştirirken silinen geri gelmesin.
    tanimSilinenleriKaydet(dusenler.map((d) => d.kayit && d.kayit.id).filter(Boolean));
    if (copaAtRef.current) {
      dusenler.forEach(({ alan, kayit }) => {
        copaAtRef.current("tanim", tanimKaydiAdi(alan, kayit), { alan, kayit }, {
          ozet: `Tanımlar › ${TANIM_ALAN_ADLARI[alan] || alan}`,
          ustKayit: { tur: "tanimlar", id: alan, ad: TANIM_ALAN_ADLARI[alan] || alan },
        });
      });
    }
    tanimRef.current = sonraki;
    // Yeni renk aynı işlemde stoğa girebilir (ürün kartında "renk aç"): köprü kimliği çizimi beklemeden görsün.
    stokV2TanimlarAyarla(sonraki);
  }, []);

  // Katman (030 tekilYaz) buluttaki tanımlarla birleştirip eksik öğe eklediğinde ekran da güncellensin.
  useEffect(() => {
    window.__tanimlarBirlesti = ({ birlesik, gonderilen, ozet, tetikleyen }) => {
      // Ref de güncellenir: başka cihazda silinip buradan çıkarılan öğe, bir sonraki kayıtta "bu cihazda silindi"
      // sanılıp ikinci kez çöpe atılmasın (v1.569.0).
      // v1.744.16: ekran sunucuya giden birleşik hâle geçer; gönderimden sonra ekranda yapılmış değişiklik (prev ≠ gönderilen)
      // üç yönlü korunur (taban = gönderilen).
      // Ref HEMEN (güncelleyici render'da çalışır; sıradaki otomatik tanım işi beklemeden güncel hâli görmeli).
      const r = tanimRef.current;
      if (r) tanimRef.current = r === gonderilen ? birlesik : ucYonluBirlestir(r, birlesik, gonderilen);
      setTanimlar((prev) => { const m = prev === gonderilen ? birlesik : ucYonluBirlestir(prev, birlesik, gonderilen); tanimRef.current = m; return m; });
      // OKUNUR ÖZET (v1.744.16 — kullanıcı: ham liste yerine "renkler 33, kombinasyonlar 10…"); öğe adı / değeri yazılmaz.
      // Cihaz kimliği ve sürüm gunlukYaz'da (025) her kayda eklenir.
      gunlukYaz(`Tanımlar bulutla birleştirildi (${tetikleyen}): ${ozet.metin}`, "tanimlar", { tetikleyen, ozet: ozet.metin });
    };
    return () => { window.__tanimlarBirlesti = null; };
  }, []);

  // `secenek.tetikleyen` (v1.744.16): günlükte bu yazmayı neyin başlattığı ("kayıt" = kullanıcı; otomatik yollar kendi adını verir).
  const saveTanimlar = useCallback(async (nextHam, secenek = {}) => {
    // YENİ ÖĞELERİN ADI (v1.744.81, 013 `yeniTanimAdlari`): renk, beden, proses, gider kartı, kullanıcı… listelerinde YENİ öğenin adı
    // "Her kelime büyük harfle" düzenlenir; var olan öğelere dokunulmaz.
    const next = yeniTanimAdlari(guncelDurumRef.current && guncelDurumRef.current.tanimlar, nextHam, { yalnizKullanici: true });   // v1.744.87: yalnız kaynağı "kullanici" olan yeni kayıt (013)
    // YENİ TANIMA KODU ANINDA VERİLİYOR. Kod atamayı ayrı bir düğmeye bırakmak, kullanıcının rengi
    // tanımlayıp etiket basmaya kalktığında "kod atanmamış" görmesi demekti. `kodlariAta` kodu
    // OLANA dokunmuyor, o yüzden her kayıtta güvenle çağrılabilir.
    // Stok no burada atanmıyor: ürün listesi bu yolda değil, onu `kodlariTamamla` dolduruyor.
    const kodlu = kodlariAta([], next).tanimlar;
    tanimSilinenleriCopeAt(kodlu);
    setTanimlar(kodlu);
    tanimRef.current = kodlu;   // v1.744.16: sıradaki tanım işi (otomatik / yeniden gönderme) render beklemeden bu hâli görür
    try {
      // SONUÇ DÖNER (1.744.960): tekilYaz sözü sunucu hatasında da çözülür (hata yolu defteri yazar, şerit gösterir); çağıranın "oluşturuldu"
      // demesi için sonuç bekleyen yazma defterinden okunur — kayıt varsa bu yazma sunucuya GİTMEDİ (inceleme ya da bekliyor). Öteki
      // çağıranlar sonucu kullanmıyor; davranışları değişmez. Karar 040 `tekilYazimSonucu`nda (eksik yükleme kilidi de başarı sayılmaz).
      return await tekilYazimSonucu("tanimlar:data", tanimYazimiIzle(tekilYaz("tanimlar:data", "tanimlar", kodlu, { tetikleyen: secenek.tetikleyen })));
    } catch (e) {
      kaydetmeHatasiBildir(e, "Tanımlar", kodlu);
      return { ok: false, yerel: true, hata: String((e && e.message) || e) };
    }
  }, [showToast, kaydetmeHatasiBildir, tanimSilinenleriCopeAt]);

  // ESKİ GITHUB ANAHTARI SİLİNİR (v1.636.0): "GitHub'a yayınla" bölümü kalktı (bkz. 137); bu cihazda kalmış yazma
  // yetkili anahtar gereksiz risk.
  useEffect(() => { ghAnahtariTemizle(); }, []);

  // MEVCUT BÜYÜK LOGO BİR KEZ KÜÇÜLTÜLÜR (v1.635.0). v1.635'ten önce yüklenen logo ham dosya (kullanıcıda 500 KB).
  // Yükleme bittikten sonra 200 KB'tan büyükse küçültülüp kaydedilir; küçülen logo eşiğin altına indiği için tekrar
  // tetiklenmez. En az %20 kazanç yoksa yazılmaz (gereksiz yazma, sunucu arşivine boş kopya). Oturum başına bir deneme.
  const logoKucultmeDenendiRef = useRef(false);
  useEffect(() => {
    if (loading || logoKucultmeDenendiRef.current || firmaLogosu.length <= 200000) return;
    logoKucultmeDenendiRef.current = true;
    const asil = firmaLogosu;
    logoKucult(asil).then((kucuk) => {
      if (kucuk.length > asil.length * 0.8) return;
      // OTOMATİK TANIM YAZMASI (v1.744.16): ortak girişten. Arada başka bir logo yüklendiyse (güncel tanımlarda) dokunma.
      otomatikTanimYazRef.current("logo küçültme", (guncel) => {
        if (!guncel || (guncel.firmaBilgileri || {}).logo !== asil) return guncel;
        return { ...guncel, firmaBilgileri: { ...(guncel.firmaBilgileri || {}), logo: kucuk } };
      }).then((r) => { if (r && !r.yazildi && r.sebep !== "degisiklik-yok") logoKucultmeDenendiRef.current = false; });
    });
  }, [loading, firmaLogosu, saveTanimlar, yazmaOturumu, tanimBayatDalgasi]);

  // REÇETE ŞABLONLARI (21 Eylül): tanımlarda tutuluyor; ürün kartı ve modelhane buradan yazar.
  const receteSablonuKaydet = useCallback((sablon) => {
    if (!sablon || !sablon.ad) return;
    const mevcut = tanimlar.receteSablonlari || [];
    const var_ = mevcut.find((x) => x.id === sablon.id);
    saveTanimlar({ ...tanimlar, receteSablonlari: var_ ? mevcut.map((x) => (x.id === sablon.id ? sablon : x)) : [...mevcut, sablon] });
  }, [tanimlar, saveTanimlar]);

  // KAYITLI RAPORLAR `tanimlar.raporlar`da (245-rapor). Tanımlar kaydı zaten buluta bütün olarak
  // gidiyor; ayrı bir tablo açmadan ortak/kişisel raporlar her cihazda görünüyor.
  const raporlariKaydet = useCallback((raporlar) => {
    saveTanimlar({ ...tanimlar, raporlar });
  }, [tanimlar, saveTanimlar]);


  // Bir mamule YENİ RENK ekler ve aynı anda reçetesini kurar.
  //
  // Neden tek fonksiyon: renk eklemek ile reçetesini kurmak ayrı adımlar olduğunda ikincisi
  // unutuluyor. Reçetesi olmayan bir renk için sipariş girildiğinde hammadde ihtiyacı SIFIR çıkıyor
  // ve eksik ancak üretim aşamasında fark ediliyor. İkisi birlikte, tek işlemde yapılır.
  //
  // Reçete VAR OLAN bir renkten kopyalanır — sıfırdan reçete kurmak sipariş ekranında yapılacak iş
  // değildir. `hammaddeRenkleri` ile kopyadaki hammadde renkleri (kutu dahil) satır satır değiştirilir.
  const yeniRenkVeReceteEkle = useCallback((urunId, yeniRenk, kaynakRenk, hammaddeRenkleri) => {
    const ad = String(yeniRenk || "").trim();
    if (!ad) { showToast("Renk seçin"); return false; }
    const urun = stok.find((p) => p.id === urunId);
    if (!urun) return false;
    if (urun.variants.some((v) => v.renk === ad)) { showToast(`"${ad}" bu üründe zaten var`); return false; }

    // Yeni renge, mevcut bedenlerin AYNISI açılıyor; bu liste ekrana çıkmıyor, varyant üretiyor.
    const bedenler = Array.from(new Set(urun.variants.map((v) => v.beden)));  // sirasiz-tamam
    const varsayilanMinStok = (urun.variants[0] || {}).minStok || 0;
    const yeniVariants = bedenler.map((b) => ({ renk: ad, renkId: renkKimligiBul(ad, (tanimlar.renkler || [])), beden: b, miktar: 0, minStok: varsayilanMinStok }));

    // Kaynak rengin reçete satırları yeni renge kopyalanır.
    //
    // ÖNEMLİ: kopya, kaynak satırın `eklemeId`sini AYNEN DEVRALIR — yeni bir kimlik ÜRETİLMEZ.
    // Sebep: reçete görünümü eklemeId'ye göre gruplanıyor. Yeni kimlik verildiğinde aynı hammadde
    // ekranda iki ayrı kart olarak beliriyordu ("Fermuar (15 satır)" ve altında "Fermuar (5 satır)"),
    // sanki ayrı bir kullanım eklenmiş gibi. Oysa yeni bir mamul rengi eklemek, VAR OLAN reçete
    // satırının yeni bir renge uzatılmasıdır — matriste yeni bir SÜTUN olarak görünmelidir.
    //
    // eklemeId ayrımı, "aynı hammadde farklı amaçla ikinci kez eklendi" durumu içindir (ör. Deri
    // Nubuk hem yüz hem astar). Renk kopyalama o durum değildir.
    const kaynakSatirlar = kaynakRenk ? (urun.recete || []).filter((r) => r.mamulRenk === kaynakRenk) : [];
    const kopyalanan = kaynakSatirlar.map((r) => {
      const { id, ...kalan } = r;
      const degistirilmis = hammaddeRenkleri && hammaddeRenkleri[r.id];
      // Kimlik kaynak satırdan taşınmaz (v1.744.96, AÇIK-7): mamul rengi değişti, hammadde rengi de değişmiş olabilir (055 `receteSatirKimlikTemizle`).
      return receteSatirKimlikTemizle(r, { ...kalan, id: uid("recete"), mamulRenk: ad, renk: degistirilmis || r.renk });
    });
    // KALAN GRUPLAR OTOMATİK (v1.605.0 — kullanıcı: "Standart'ta eşleşme olmayacaktı, yeni renk ekleyince eşleşme
    // istedi"): kaynak renk seçilmediyse ya da seçilen renk her hammaddeyi kapsamıyorsa, Stok ekranındaki renk ekleme
    // ile aynı kurallar (aynı ad → geçmiş [kırmızı] → sabit/renksiz → Standart) burada da çalışır. Renksiz hammadde
    // (Takviye Bezi, Jut) böylece hiçbir yolda turuncu "eşleştir…" sormaz.
    const otomatik = yeniRenkReceteSatirlari({ ...urun, recete: [...(urun.recete || []), ...kopyalanan] }, ad, stok);
    const yeniRecete = [...kopyalanan, ...otomatik.satirlar.map((r) => ({ id: uid("recete"), ...r }))];

    setStok((prev) => {
      // Kopyalanan / kendiliğinden eşleşen reçete satırlarına hammadde kimliği (v1.744.57): tek anlamlıysa yazılır, belirsizse BOŞ kalır
      // (bu yolda soru yok — satır adla durur, kullanıcı reçetede rengi seçince kimlik sorulur).
      const next = receteKimlikleriniYaz(prev, prev.map((p) =>
        p.id === urunId
          ? { ...p, variants: [...p.variants, ...yeniVariants], recete: [...(p.recete || []), ...yeniRecete] }
          : p
      ), tanimlar).liste;
      yazimiIzle(tabloYaz("stok:items", "urunler", next), "Stok kartları", next);
      return next;
    });

    showToast(
      yeniRecete.length > 0
        ? `"${ad}" rengi eklendi — ${kopyalanan.length ? `"${kaynakRenk}" reçetesinden ${kopyalanan.length} satır kopyalandı` : ""}${kopyalanan.length && otomatik.satirlar.length ? ", " : ""}${otomatik.satirlar.length ? `${otomatik.satirlar.length} satır kendiliğinden eşleşti${otomatik.gecmisSayisi ? ` (${otomatik.gecmisSayisi} geçmişten — kırmızı, kontrol edin)` : ""}` : ""}${otomatik.bosGruplar.length ? ` · ${Array.from(new Set(otomatik.bosGruplar)).join(", ")}: eşleştirin` : ""}`
        : `"${ad}" rengi eklendi — reçete kopyalanmadı, Stok ekranından tanımlayın`
    );
    return true;
  }, [stok, showToast, tanimlar]);

  const saveStok = useCallback(async (nextHamGelenGorunum) => {
    // U1 (045b): Stok ekranı görünüm kopyasıyla çalışır; kayda görünüm izi (yeni model miktarı) girmez — asıl ürün / asıl miktar geri konur.
    const nextHamGelen = stk2GorunumuSoy(nextHamGelenGorunum);
    // YENİ ÜRÜNÜN ADI (v1.744.81, 013 `yeniKayitAdlari`): kaydet'e doğrudan basılsa da düzenlenir; var olan ürünlerin adı değişmez.
    const nextHam = yeniKayitAdlari(guncelDurumRef.current.stok, nextHamGelen, ["ad"], (guncelDurumRef.current.tanimlar || {}).adKisaltmalari, { yalnizKullanici: true });
    // FİYAT ALANI YETKİSİ (v1.744.42, B3a-2): yetkisiz fiyat değişikliği eski değerine döner; ürünün öteki alanları kaydedilir.
    // Sunucu aynı kuralı uygular (29-b3a2) — burada ayıklanmasa kaydın TAMAMI reddedilirdi.
    const fy = fiyatAlanYetkileri(guncelDurumRef.current.tanimlar, aktifKullaniciRef.current);
    const suz = fiyatDegisiklikleriniSuz(guncelDurumRef.current.stok, nextHam, fy);
    // REÇETE SATIRINA HAMMADDE KİMLİĞİ (v1.744.57, 045 `receteKimlikleriniYaz`): yeni / değişen satıra renk ve ölçü KAYDININ kimliği yazılır.
    // Aynı adda birden çok kayıt varsa hangisi olduğu SORULUR; kullanıcı vazgeçerse reçete kaydedilmez (ada bakarak tahmin yok).
    let rk = receteKimlikleriniYaz(guncelDurumRef.current.stok, suz.liste, guncelDurumRef.current.tanimlar);
    if (rk.belirsiz.length) {
      if (!(await receteKimlikBelirsizleriSor(rk.belirsiz))) {
        receteKimlikSecimiTemizle();
        showToast("Reçete KAYDEDİLMEDİ — aynı adda birden çok renk / ölçü kaydı var ve hangisi olduğu seçilmedi.");
        return { ok: false, vazgecildi: true, hata: "kimlik seçilmedi" };
      }
      rk = receteKimlikleriniYaz(guncelDurumRef.current.stok, suz.liste, guncelDurumRef.current.tanimlar);
    }
    receteKimlikSecimiTemizle();
    if (rk.pasif.length) {
      const p0 = rk.pasif[0];
      showToast(`Reçete KAYDEDİLMEDİ — ${p0.sahipAd}: "${p0.ad}" ${p0.tur === "renk" ? "rengi" : "ölçüsü"} pasif bir kayda bağlı. Pasif kayıtla yeni reçete bağlantısı kurulmaz; önce Tanımlar'da etkinleştirin ya da başka kayıt seçin.`);
      return { ok: false, hata: "pasif kayıt" };
    }
    const next = rk.liste;
    if (suz.geriAlinan > 0) {
      showToast(`Fiyat değişikliği KAYDEDİLMEDİ — yetkiniz yok (${[suz.satis ? "satış fiyatı: sipariş düzenleme" : "", suz.alis ? "alış fiyatı: muhasebe düzenleme" : ""].filter(Boolean).join("; ")}). Öteki alanlar kaydedildi.`);
      gunlukYaz(`Yetkisiz fiyat değişikliği kayıttan ayıklandı: ${suz.satis} satış, ${suz.alis} alış`, "guvenlik", { satis: suz.satis, alis: suz.alis });
    }
    setStok(next);
    // GÖRSELLER AYRI YAZILIYOR. `stok:items` tek anahtar ve `guvenliYaz` 5 MB'ı aşan kaydı
    // depoya sormadan reddediyor; görseller o anahtarın içindeyken yüz ürünün birkaç rengi
    // sınırı dolduruyor ve STOK KAYDEDİLEMEZ hâle geliyordu. Buluta görselli gidiyor (orada her
    // ürün kendi satırında, sıkışma yok), yerele görselsiz.
    const { stok: yerelStok, gorseller } = gorselleriAyir(next);
    try {
      await tanimYazimiBekle();   // yeni açılan renk / model rengi önce sunucuya yazılsın (030): varyant isteği onun kimliğini taşır
      const yazim = await tabloYaz("stok:items", "urunler", next, yerelStok);
      // Görsel yazımı stok yazımını BEKLETMİYOR ve hatası stok kaydını düşürmüyor: görsel
      // kaybı can sıkıcı, stok kaybı iş durduran bir şey.
      gorselleriYaz(gorseller).catch((e) => console.error("Görsel yazılamadı:", e));
      return yazim;   // { ok, hata, kaliciRet } — çağıran başarı bildirimini SUNUCU SONUCUNA göre verir (v1.744.55)
    } catch (e) {
      kaydetmeHatasiBildir(e, "Stok", yerelStok);
      return { ok: false, yerel: true, hata: String((e && e.message) || e) };
    }
  }, [showToast, kaydetmeHatasiBildir]);

  // AÇILIŞ FİŞİ — stok önbelleğinin hareketlerle açıklanamayan kısmını tek satıra döker.
  // Miktarları DEĞİŞTİRMEZ; yalnız nereden geldiklerini kayda geçirir. Bir kereye mahsus:
  // ikinci çağrıda üretecek fark kalmıyor.
  // PEŞİN HAREKET KÖPRÜSÜ — `addCariHareketFromStok`ün muhasebe karşılığı.
  //
  // Hareketi BURASI ÜRETMİYOR: `fisYaz` üretiyor, burası yalnızca hesabın defterine yerleştirip
  // kaydediyor. Ayrı bir fonksiyon olmasının sebebi kapı sayımı: `stokFisiKaydet`in içinde
  // kalsaydı o fonksiyon "hareket yazan yeni bir kapı" gibi görünür ve 16. denetimin ölçtüğü
  // kopya sayısı yanıltıcı olurdu.
  // `secenek.zarf` (v1.729.0): peşin fişte kasa satırı fişin stok / cari satırlarıyla tek sunucu işleminde (030 tekilYaz).
  const muhasebeyePesinIsle = useCallback((p, secenek) => {
    if (!p || !p.hesapId) return;
    if (donemKilidiEngel(p.hareket && p.hareket.tarih, showToast, "Kasa/banka hareketi")) return;
    setMuhasebe((onceki) => {
      const yeni = hesabaHareketEkle(onceki, p.hesapTur, p.hesapId, p.hareket);
      yazimiIzle(tekilYaz("muhasebe:data", "muhasebe", yeni, secenek || {}), "Muhasebe", yeni);
      return yeni;
    });
  }, [showToast]);

  // YALNIZ STOK SATIRLI FİŞ — ORTAK KAPI (v1.734.0, tek fiş defteri): numune, açılış fişi, stok kartındaki bağımsız giriş/çıkış ve
  // defter düzeltmesi. Çağıran yeni hâli yer tutuculu (FIS_YER) hareketlerle hesaplar; burada `fis_kes` (fiş + satırlar tek işlem),
  // başarıda ekran + yerel kopya + fark tabanı + fiş defteri. Döner: fiş numarası; yazılamazsa null (ekranda hiçbir şey değişmez,
  // kullanıcı uyarılır). Satır yoksa "" (fiş gerekmez). `anahtar` verilirse yanıt beklenirken aynı anahtarla ikinci fiş kesilmez.
  const stokFisiSuruyorRef = useRef(new Set());
  const stokFisiKes = useCallback(async ({ fis, eskiStok, yeniStok, anahtar, hataEtiketi, kimlik }) => {
    const h = stokFisiYuku({ fis: { kullanici: damgaKullaniciAdi() || null, ...fis }, eskiStok, yeniStok, istek: uid("fis"), kimlik });
    if (h.bos) return "";
    if (anahtar && stokFisiSuruyorRef.current.has(anahtar)) return null;
    if (anahtar) stokFisiSuruyorRef.current.add(anahtar);
    let r;
    try {
      r = await fisKesGonder(h.yuk);
    } catch (e) {
      // B1 (1.744.265): metin 078 `fisKayitHataMetni` — sunucu reddi "hiçbir değişiklik yapılmadı"; yanıtsız istek işlem kimliğiyle doğrulanır, sonuç
      // belirsizse "Sonuç doğrulanamadı; yeniden kayıt girmeyin", ulaşmadıysa "kaydedilmedi (doğrulandı)".
      showToast(fisKayitHataMetni(hataEtiketi || "Fiş", e));
      gunlukYaz(`${hataEtiketi || "Stok fişi"} kaydedilemedi: ${String((e && e.message) || e).slice(0, 200)}`, "stok", { tur: fis.tur });
      return null;
    } finally {
      if (anahtar) stokFisiSuruyorRef.current.delete(anahtar);
    }
    const no = r.fisNo;
    fisKesStokUygula(setStok, h.etkStok, (x) => fisYerTutucuDoldur(x, no));
    setFisDefteri((onceki) => [sunucuFisKaydi(h.yuk, no, h.stokHareketleri), ...(onceki || [])]);
    gunlukYaz(`Stok fişi kesildi: ${fis.tur} → ${no} (${h.yuk.stok.satirlar.length} satır)`, "stok", { fisNo: no });
    return no;
  }, [showToast, setStok]);

  const acilisFisiKes = useCallback(async () => {
    // TEK FİŞ DEFTERİ (v1.734.0): sunucu yolunda bütün açılış satırları TEK ACL fişinde (numarayı sunucu verir); eski yolda ürün başına.
    const sunucuYolu = fisKesYolu();
    const sonuc = acilisFisleriUret(stok, {
      fisNoUretici: () => (sunucuYolu ? FIS_YER : fisNoUret("ACL")),
      tarih: bugunYerel(),
    });
    if (sonuc.hareketler.length === 0) { showToast("Açık yok — bütün miktarların hareket karşılığı var"); return; }
    if (sunucuYolu) {
      const no = await stokFisiKes({ fis: { tur: "Açılış", onek: "ACL", kaynak: "Açılış", aciklama: "Açılış fişi — hareket karşılığı olmayan miktarlar" },
        eskiStok: stok, yeniStok: sonuc.stok, anahtar: "acilis", hataEtiketi: "Açılış fişi" });
      if (no) showToast(`Açılış fişi kesildi — ${no} · ${sonuc.urunSayisi} üründe ${sonuc.hareketler.length} satır`);
      return;
    }
    saveStok(sonuc.stok);
    gunlukYaz(`Açılış fişi: ${sonuc.hareketler.length} satır, ${sonuc.urunSayisi} üründe`, "stok");
    showToast(`Açılış fişi kesildi — ${sonuc.urunSayisi} üründe ${sonuc.hareketler.length} satır`);
  }, [stok, saveStok, showToast, stokFisiKes]);

  const saveUretim = useCallback(async (next) => {
    setUretim(next);
    try {
      // SONUÇ DÖNER (1.744.960 devamı): Üretim ekranı "Üretim siparişi oluşturuldu" iletisini SUNUCU SONUCUNA göre verir. Öteki çağıranlar
      // dönüşü kullanmıyor; davranışları değişmez.
      return await tabloYaz("uretim:siparisler", "uretim", next);
    } catch (e) {
      kaydetmeHatasiBildir(e, "Üretim", next);
      return { ok: false, yerel: true, hata: String((e && e.message) || e) };
    }
  }, [showToast, kaydetmeHatasiBildir]);

  // Satış siparişindeki eksik bir kalemi Üretim'e planlar: yeni üretim siparişi açar, kalemi işaretler.
  // Bir veya birden fazla kalemi Üretim'e planlar. Aynı renk için tek üretim siparişi (çoklu beden),
  // farklı renkler için ayrı üretim siparişleri açar; hepsi tek çağrıda oluşturulur.
  // girdiler: kalemId string dizisi (eskiden kalan tam miktar kullanılır) YA DA
  // {kalemId, miktar} çiftleri dizisi (kullanıcının girdiği özel adet kullanılır).
  // ---- HURDA TELAFİ ÜRETİMİ ----
  // Hurdaya çıkan çiftler için, aynı ürün/renk/bedende İLK PROSESTEN başlayan yeni bir üretim emri
  // açar. Sipariş eksik kalmasın diye gereklidir; elle açtırmak, unutulmaya ve siparişin eksik
  // teslim edilmesine açık bir adım olurdu.
  //
  // Kaynak üretimin bilgileri (renk, kutu tercihi, satış bağlantısı) kopyalanır — telafi üretimi
  // aslen aynı işin tekrarıdır ve aynı kurallara tabidir.
  // HURDA TELAFİ ÜRETİMİ AYRI DOSYADA (19 Eylül, 2. madde, 8. tur): `084-hurda-telafi.jsx`.
  const hurdaTelafiUretimiAc = useHurdaTelafi({ uretim, setUretim, stok, showToast, tanimlar, cop });

  // TEDARİK PLANLAMA AYRI DOSYADA (19 Eylül, 2. madde, 12. tur): `078-planlama.jsx`.
  const { planlaUretim, planlaSatinAlma, planlaHammaddeSatinAlma } = usePlanlama({
    uretim, stok, tanimlar, siparisler, cariler, stokRezervasyonlari, showToast, setUretim, setSiparisler, setStokRezervasyonlari, setStok, cop,
  });

  // Üretim siparişi "Tamamlandı" durumuna geçince, bağlı stok ürününe otomatik Üretim kaynaklı stok girişi yapar.
  // Bir üretim siparişinin belirli bir prosesini tamamlar: o proses için gereken hammaddeyi düşer,
  // atanan personele proses ücretini işler, ve tüm prosesler bitince mamulü otomatik stoğa ekler.
  // AŞAMA 1: İşi personele "ver" — hammadde ve işçilik bu proses için rezerve edilir (görüntüde),
  // ama stoktan HENÜZ düşülmez ve cariye HENÜZ işlenmez. Bunlar sadece "Teslim Al" aşamasında olur.
  // Bir proses adımı artık BİRDEN FAZLA personele KISMİ miktarlarla dağıtılabilir (örn. 100 çiftin
  // 30'u Ahmet'e, 70'i Mehmet'e). Her dağıtım "atama" olarak adım içindeki `atamalar` dizisine eklenir.
  // Adımın kendisi, TÜM adet dağıtılana kadar `verildiMi:false` kalır (kısmi dağıtım hâlâ devam ediyor demektir).
  // `parcaBarkod`: bir parça SONRAKİ prosese geçerken KENDİ kodunu taşır. Kullanıcı: "bölünen parça
  // yoluna -1 eki almış olarak devam edecek, sanki ayrı üretimmiş gibi." Kod verilmezse bölünme
  // kuralına göre üretilir (aşağıda).
  // PROSESE İŞ VERME AYRI DOSYADA (19 Eylül, 2. madde, 10. tur): `080-proses-ver.jsx`.
  const uretimProsesVer = useProsesVer({
    uretim, stok, cariler, tanimlar, siparisler, stokRezervasyonlari, showToast, setUretim, setStok, setCariler, setStokRezervasyonlari, setSiparisler, setFisDefteri,
  });

  // Geri alma kilidi (v1.744.292, I3): üretim emri kimlikleri — o emirde teslim geri alma ya da iş verme iptali sürüyor.
  const geriAlIslemdeRef = useRef(new Set());

  // İŞ VERMEYİ İPTAL ET (v1.744.292 — I3 atama kaybı, 193/194). "Verildi" ama henüz "teslim alınmadı" bir ATAMAYI kaldırır —
  // yanlış personele / miktarla iş verildiyse. Stok / cari etkisi yoktur (malzeme ancak teslimde düşer); atama satırı ve adımın
  // "verildi" işareti kalkar, dağıtılan miktar "kalan"a döner.
  //
  // NEDEN DEĞİŞTİ (canlı F zinciri I3, 7 Aralık; yerel yeniden üretim 194): bu işin düğmesi teslim geri alma düğmesiyle AYNI adı ("Geri Al")
  // taşıyordu ve teslim geri alınınca ekran yenilenip AYNI yerde beliriyordu. Onay sorulmadığı, günlüğe ayrı kayıt düşmediği için ikinci
  // dokunuş (çift dokunma ya da "bir daha bas") iki atamayı sessizce sildi. Şimdi:
  //   • ekran düğmesi ayrı adlı ("İş vermeyi iptal et") ve önce açık onay ister (310 — personel, miktar, malzeme kaydı);
  //   • aynı atamada işlem sürerken ikinci çağrı reddedilir (`geriAlIslemdeRef`, teslim geri almayla ORTAK — biri sürerken öteki başlamaz);
  //   • yazma BEKLENİR; başarı yalnız sunucudan okunarak doğrulanınca söylenir (atama satırı yok + adım "verilmedi"); doğrulanamazsa ya da
  //     yarım kaldıysa (emir yazıldı, atama silinemedi — iki ayrı istek, bkz. 195) bu açıkça söylenir;
  //   • günlüğe emir + atama kimliği ve SONUÇ yazılır (tamam / yazılamadı / yarım / doğrulanamadı).
  // Düşen yazmanın korumaları (fark belleği, bekleyen kayıt defteri) DEĞİŞMEDİ: yazma tabloYaz'dan geçer; burada yalnız sonuç okunur.
  // Dönüş: { sonuc } — 310 düğme kilidini çözmek için bekler.
  // SUNUCU SONUCUNU EKRANA UYGULA (v1.744.293): iptal sunucuda yapıldı; ekran, fark tabanı ve kayıt sürümü SUNUCU satırından kurulur (079
  // `uretimAnaSatiriniYenidenUygula` ile aynı okuma) — böylece yazma katmanı bu değişikliği "gönderilecek fark" sanmaz, bir daha göndermez,
  // başka cihazın emre yaptığı değişiklik de ekrana gelir. Sunucu satırı okunamazsa yerel hesap + sunucunun döndürdüğü sürüm kullanılır
  // (taban "sunucuda bu var" der; sonraki yazma yalnız gerçekten değişen alanı, doğru sürüm koşuluyla gönderir — ezme yok).
  const isVermeSunucuHaliniUygula = useCallback(async (uretimId, r, yerelHedef) => {
    let bulut = null;
    try { bulut = await supabasedenOku({ yalniz: alaninTablolari("uretim"), resimsiz: true, surumYukleme: false }); } catch (e) { bulut = null; }
    const sunucuKaydi = ((bulut && bulut.uretim) || []).find((u) => u && u.id === uretimId) || null;
    const surumSatiri = ((((bulut && bulut.__surumSatirlari) || {}).uretim) || []).find((x) => x && x.id === uretimId) || null;
    const kayit = (sunucuKaydi && surumSatiri) ? sunucuKaydi : yerelHedef;
    const surum = (sunucuKaydi && surumSatiri) ? surumSatiri.surum : r.surum;
    await new Promise((coz) => setUretim((onceki) => {
      const eski = (onceki || []).find((u) => u.id === uretimId);
      fisKesTabaniKur("uretim", eski ? [eski] : [], [kayit]);
      if (surum !== undefined && surum !== null) kayitSurumunuYukle("uretim", uretimId, surum);
      const n = (onceki || []).map((u) => (u.id === uretimId ? kayit : u));
      fisKesYerelYaz("uretim:siparisler", n);
      coz();
      return n;
    }));
    return { kayit, kaynak: sunucuKaydi && surumSatiri ? "sunucu" : "yerel-hesap" };
  }, [setUretim]);

  // İŞ VERME İPTALİ — SUNUCU YOLU (v1.744.293, 196 `is_verme_iptal`). Sonuçlar:
  //   • tamam — sunucu yaptı (ya da aynı istek zaten yapılmıştı: `tekrar`); ekran sunucu satırından kurulur; günlük "tamam".
  //   • paket-yok — işlev kurulu değil: HİÇBİR ŞEY yazılmaz, eski iki istekli yola DÖNÜLMEZ.
  //   • reddedildi — sunucu kesin ret (yetki, teslimli, başka cihazda iptal / değişmiş, sürüm kapısı): işlem geri alındı, hiçbir şey değişmedi.
  //   • belirsiz (ağ / ağ geçidi) — önce AYNI istek kimliğiyle bir kez yeniden gönderilir (sunucu ilk sonucu döndürür, ikinci işlem olmaz);
  //     yine belirsizse sunucu OKUNUR: iptal görünüyorsa tamam, iş duruyorsa "yapılmadı", okunamazsa "sonuç BİLİNMİYOR". Son iki durumda
  //     sonradan izleyici sunucuyu okur (YAZMAZ; kendiliğinden yeniden gönderim YOK — kullanıcı onaylı işlemi zaman geçtikten sonra tekrar
  //     yollamak, arada değişmiş bir işi iptal edebilirdi; kullanıcı yeniden basarsa yeni istek sunucuda yine denetlenir).
  // Hiçbir durumda bekleyen kayıt defterine yazılmaz: iyimser yerel değişiklik yapılmadığı için gönderilecek bir fark da yoktur.
  const isVermeIptalSunucuYolu = useCallback(async ({ siparis, prosesAdi, atama, atamaId, uretimId, iz, Tur, metin, personelAdi, yerelHedef }) => {
    const yuk = { istek: uid("ivi"), uretimId, proses: prosesAdi, atamaId,
      once: { miktar: Number(atama.miktar) || 0, personelId: atama.personelId || null, tamirMi: !!atama.tamirMi } };
    const izI = { ...iz, istek: yuk.istek, yol: "sunucu-tek-islem" };
    const basari = async (r, ek) => {
      const { kayit, kaynak } = await isVermeSunucuHaliniUygula(uretimId, r, yerelHedef);
      const emirBitti = !!(r.emirTamamlandi || (kayit && kayit.asama === "Tamamlandı" && atama.tamirMi));
      gunlukYaz(`İş verme iptal edildi: ${metin}${r.tekrar ? " (yeniden gönderim: sunucu ilk sonucu döndürdü)" : ""}`, "uretim",
        { ...izI, sonuc: "tamam", tekrar: !!r.tekrar, surum: r.surum, ekran: kaynak, ...(ek || {}) });
      showToast(`"${prosesAdi}" için ${atama.miktar} adetlik ${atama.tamirMi ? "tamir işi" : "iş verme"} iptal edildi${personelAdi ? ` (${personelAdi})` : ""} — sunucuda tek işlemde yapıldı${emirBitti ? ` · ${siparis.siparisNo} tamamlandı (açık iş kalmadı)` : ""}`);
      return { sonuc: "tamam" };
    };
    // Gönderim ile uygulama AYRI: ekrana uygulamadaki bir hata "sunucu reddetti" sanılmasın (sunucu yapmıştır).
    let hata = null;
    let r = null;
    try { r = await isVermeIptalGonder(yuk); } catch (e) { hata = e; }
    if (r) return basari(r);
    if (isVermeIptalBelirsizMi(hata)) {
      const ilkHata = String((hata && hata.message) || hata).slice(0, 160);
      try { r = await isVermeIptalGonder(yuk); } catch (e2) { hata = e2; }
      if (r) return basari(r, { yenidenGonderim: true, ilkHata });
    }
    const hataMetni = String((hata && hata.message) || hata || "bilinmeyen hata").slice(0, 200);
    if (isVermeIptalPaketYokMu(hata)) {
      gunlukYaz(`İş verme iptali yapılmadı (sunucu paketi 196 yok): ${metin}`, "uretim", { ...izI, sonuc: "paket-yok", hata: hataMetni });
      showToast(`⚠ ${isVermeIptalHataMetni(hata, Tur)}`);
      return { sonuc: "paket-yok" };
    }
    if (!isVermeIptalBelirsizMi(hata)) {
      gunlukYaz(`İş verme iptali reddedildi: ${metin}`, "uretim", { ...izI, sonuc: "reddedildi", kod: (hata && hata.kod) || null, hata: hataMetni });
      showToast(`⚠ ${isVermeIptalHataMetni(hata, Tur)}`);
      return { sonuc: "reddedildi", kod: (hata && hata.kod) || null };
    }
    const durum = await isVermeSunucuDurumu(uretimId, prosesAdi, atamaId);
    if (durum.okundu && !durum.atamaVar && durum.adimVerildi === false) {
      return basari({ surum: undefined }, { dogrulama: "okuma", ilkHata: hataMetni });
    }
    const sonuc = durum.okundu ? "yapilmadi" : "bilinmiyor";
    gunlukYaz(`İş verme iptali ${durum.okundu ? "yapılmadı (sunucuya ulaşılamadı; iş sunucuda duruyor)" : "sonucu BİLİNMİYOR"}: ${metin}`, "uretim",
      { ...izI, sonuc, hata: hataMetni, sunucu: durum });
    showToast(durum.okundu
      ? `${Tur} iptali yapılmadı — sunucuya ulaşılamadı (${hataMetni}); iş sunucuda duruyor, hiçbir kayıt değişmedi. Bağlantıyı kontrol edip yeniden deneyin.`
      : `${Tur} iptali: sunucuya ulaşılamadı, sonuç BİLİNMİYOR (istek sunucuya ulaşmış olabilir). İptal ya tamamen yapıldı ya hiç yapılmadı — yarım kalmaz. Bağlantı gelince listeyi yenileyip işin durumuna bakın.`);
    isVermeSonradanIzle({ iz: izI, ilkSonuc: sonuc, ilkHata: hataMetni, metin, bildir: showToast });
    return { sonuc };
  }, [isVermeSunucuHaliniUygula, showToast]);

  const uretimProsesVerGeriAl = useCallback(async (uretimId, prosesAdi, atamaId) => {
    const siparis = uretim.find((o) => o.id === uretimId);
    if (!siparis || !siparis.prosesIlerleme) return { sonuc: "yok" };
    const adimIndex = siparis.prosesIlerleme.findIndex((p) => p.proses === prosesAdi);
    if (adimIndex === -1) return { sonuc: "yok" };
    const adim = siparis.prosesIlerleme[adimIndex];
    const atama = (adim.atamalar || []).find((a) => a.id === atamaId);
    if (!atama) { showToast("Bu iş artık listede yok — ekran güncel olmayabilir; değişiklik yapılmadı"); return { sonuc: "yok" }; }
    if (atama.tamamlandiMi) { showToast("Bu iş teslim alınmış — önce teslimi geri alın; değişiklik yapılmadı"); return { sonuc: "teslimli" }; }
    const kilit = uretimId;   // emir başına TEK geri alma işlemi (teslim geri alma ile ortak)
    if (geriAlIslemdeRef.current.has(kilit)) {
      showToast("Bu iş için bir işlem sürüyor — bitmesini bekleyin; ikinci istek gönderilmedi");
      return { sonuc: "islemde" };
    }
    geriAlIslemdeRef.current.add(kilit);
    const personelAdi = ((cariler || []).find((c) => c.id === atama.personelId) || {}).unvan || null;
    const iz = { uretimId, siparisNo: siparis.siparisNo, proses: prosesAdi, atamaId, personelId: atama.personelId || null, miktar: atama.miktar,
      tamirMi: !!atama.tamirMi };
    const tur = atama.tamirMi ? "tamir işi" : "iş verme";
    // "iş".toUpperCase() → "IŞ" (noktasız I) — Türkçe büyük harf: "İş".
    const Tur = `${tur[0].toLocaleUpperCase("tr-TR")}${tur.slice(1)}`;
    const metin = `${siparis.siparisNo} · ${prosesAdi} · ${atama.miktar} adet${personelAdi ? ` · ${personelAdi}` : ""}`;
    try {
      const nextProsesIlerleme = siparis.prosesIlerleme.map((p, i) => {
        if (i !== adimIndex) return p;
        const yeniAtamalar = (p.atamalar || []).filter((a) => a.id !== atamaId);
        return { ...p, atamalar: yeniAtamalar, verildiMi: false };
      });
      // Tamir işi geri alındıysa adımın / emrin tamamlanması yeniden hesaplanır (G1 — 079 `tamirGeriAlinincaDurum`); olağan atamada değişmez.
      const yeniKayit = atama.tamirMi ? tamirGeriAlinincaDurum({ ...siparis, prosesIlerleme: nextProsesIlerleme }, adimIndex) : { ...siparis, prosesIlerleme: nextProsesIlerleme };
      // BULUT AÇIK → TEK SUNUCU İŞLEMİ (v1.744.293, 196). Yerel hesap (`yeniKayit`) yalnız sunucu satırı okunamazsa ekran için yedektir;
      // sunucuya GİTMEZ. Bulut kapalıysa (yalnız yerel çalışma) aşağıdaki eski yerel yol sürer.
      if (typeof supabaseAcikMi === "function" && supabaseAcikMi()) {
        return await isVermeIptalSunucuYolu({ siparis, prosesAdi, atama, atamaId, uretimId, iz, Tur, metin, personelAdi, yerelHedef: yeniKayit });
      }
      const nextUretim = uretim.map((o) => (o.id === uretimId ? yeniKayit : o));
      setUretim(nextUretim);
      const yazim = await yazimiIzle(tabloYaz("uretim:siparisler", "uretim", nextUretim), "Üretim", nextUretim);
      if (!yazim || yazim.ok === false) {
        const hata = String((yazim && yazim.hata) || "bilinmeyen hata").slice(0, 200);
        // Düşen yazma bekleyen kayıt defterinde (bağlantı gelince yeniden gider) ya da kalıcı ret incelemede — sunucuda ne olduğu okunur.
        const durum = await isVermeSunucuDurumu(uretimId, prosesAdi, atamaId);
        const yarim = durum.okundu && durum.atamaVar && durum.adimVerildi === false;
        gunlukYaz(`İş verme iptali ${yarim ? "YARIM KALDI" : "sunucuya yazılamadı"} (${siparis.siparisNo} · ${prosesAdi} · ${atama.miktar} adet${personelAdi ? ` · ${personelAdi}` : ""})`, "uretim",
          { ...iz, sonuc: yarim ? "yarim" : "yazilamadi", hata, sunucu: durum });
        showToast(yarim
          ? `${Tur} iptali YARIM kaldı: üretim emri güncellendi ama atama sunucudan kaldırılamadı (${hata}). ${yazim && yazim.kaliciRet ? "Sunucu reddetti — kayıt incelemede, kendiliğinden yeniden GÖNDERİLMEZ." : "Kayıt bekleyen kayıtlarda; bağlantı gelince yeniden gönderilecek."} İşin durumunu kontrol edin.`
          : `${Tur} iptali sunucuya yazılamadı (${hata}). ${yazim && yazim.kaliciRet ? "Sunucu reddetti — kayıt incelemede." : "Kayıt bekleyen kayıtlarda; bağlantı gelince yeniden gönderilecek."} İş henüz iptal edilmiş sayılmaz.`);
        // Bekleyen kayıt defteri bağlantı gelince yeniden gönderir; sonucu (ve çevrimdışında düşen günlük satırının yerini) izleyici yazar.
        isVermeSonradanIzle({ iz, ilkSonuc: yarim ? "yarim" : "yazilamadi", ilkHata: hata, metin, bildir: showToast });
        return { sonuc: yarim ? "yarim" : "yazilamadi" };
      }
      const durum = await isVermeSunucuDurumu(uretimId, prosesAdi, atamaId);
      if (!durum.okundu || durum.atamaVar || durum.adimVerildi !== false) {
        const yarim = durum.okundu && durum.atamaVar;
        gunlukYaz(`İş verme iptali sunucuda ${yarim ? "YARIM görünüyor" : "doğrulanamadı"} (${siparis.siparisNo} · ${prosesAdi} · ${atama.miktar} adet${personelAdi ? ` · ${personelAdi}` : ""})`, "uretim",
          { ...iz, sonuc: yarim ? "yarim" : "dogrulanamadi", sunucu: durum });
        showToast(yarim
          ? `${Tur} iptali gönderildi ama sunucuda atama hâlâ duruyor — işin durumunu kontrol edin.`
          : `${Tur} iptali gönderildi ama sunucudan doğrulanamadı — listeyi yenileyip işin durumunu kontrol edin.`);
        isVermeSonradanIzle({ iz, ilkSonuc: yarim ? "yarim" : "dogrulanamadi", ilkHata: null, metin, bildir: showToast });
        return { sonuc: yarim ? "yarim" : "dogrulanamadi" };
      }
      gunlukYaz(`İş verme iptal edildi: ${siparis.siparisNo} · ${prosesAdi} · ${atama.miktar} adet${personelAdi ? ` · ${personelAdi}` : ""}`, "uretim", { ...iz, sonuc: "tamam", sunucu: durum });
      showToast(`"${prosesAdi}" için ${atama.miktar} adetlik ${atama.tamirMi ? "tamir işi" : "iş verme"} iptal edildi${personelAdi ? ` (${personelAdi})` : ""} — sunucuda doğrulandı${atama.tamirMi && yeniKayit.asama === "Tamamlandı" ? ` · ${siparis.siparisNo} tamamlandı (açık iş kalmadı)` : ""}`);
      return { sonuc: "tamam" };
    } finally {
      geriAlIslemdeRef.current.delete(kilit);
    }
  }, [uretim, cariler, showToast, isVermeIptalSunucuYolu]);

  // PERSONELSİZ TAMİR ATAMASINA PERSONEL (v1.639.0, denetim): atölye ekranından ya da "Sonra atanacak" ile doğan tamir
  // ataması `verildiMi: false` doğuyor; adımda dağıtılmış sayıldığı için "alınabilir iş"te çıkmıyor, kartta da personel
  // atayan bir yol yoktu — tek çıkış atamayı silmekti (tamir ücreti ve hammadde seçimi kayboluyordu).
  const uretimAtamayaPersonelVer = useCallback((uretimId, prosesAdi, atamaId, personelId) => {
    if (!personelId) { showToast("Önce bir personel seçin"); return; }
    const siparis = uretim.find((o) => o.id === uretimId);
    if (!siparis) return;
    const nextUretim = uretim.map((o) => (o.id !== uretimId ? o : {
      ...o,
      prosesIlerleme: (o.prosesIlerleme || []).map((p) => (p.proses !== prosesAdi ? p : {
        ...p,
        atamalar: (p.atamalar || []).map((a) => (a.id === atamaId && !a.tamamlandiMi
          ? { ...a, personelId, verildiMi: true, verilmeTarihi: new Date().toISOString() } : a)),
      })),
    }));
    setUretim(nextUretim);
    yazimiIzle(tabloYaz("uretim:siparisler", "uretim", nextUretim), "Üretim", nextUretim);
    showToast("Tamir işi personele verildi");
  }, [uretim, showToast]);

  // AŞAMA 2: Belirli bir ATAMAYI personelden "teslim al" — bu, o atamanın miktarına karşılık gelen
  // hammaddeyi gerçekten stoktan düşer ve işçilik ücretini gerçekten o personelin cari hesabına işler.
  // Adımın TAMAMI (tüm atamalar) bitmeden bir sonraki prosese geçilemez.
  // sonuc: { saglam:{beden:adet}, tamir:[{beden,miktar,hedefProses,sebep,hammaddeler:[urunId],ucret}],
  //          hurda:[{beden,miktar,sebep}] } — verilmezse tamamı sağlam sayılır.
  // ÜRETİM TESLİM ALMA AYRI DOSYADA (19 Eylül, 2. madde, 11. tur): `079-uretim-teslim.jsx`.
  const uretimProsesAtamaTeslimAl = useUretimTeslim({
    stok, cariler, uretim, siparisler, tanimlar, showToast, setStok, setCariler, setUretim, aktifKullanici,
    stokRezervasyonlari, setSiparisler, setStokRezervasyonlari, setFisDefteri,
  });

  // FİŞ DEFTERİ KANCASI BURADA (22 Eylül, v1.407.0): aşağıdaki geri alma bağımlılık dizisinde
  // `fisDefterindeIptal`i istiyor; dizi çizim anında okunduğu için ad ÖNCE tanımlı olmalı
  // (aşağıda tanımlıyken uygulama "before initialization" ile açılmıyordu). Eksik bağımlılığın
  // asıl sebebi de bu sıralamaydı.
  const { fisDefterineKayitYaz, fisDefterineYaz, fisDefterindeIptal, fisDefteriniDonustur } = useFisDefteriYazma({
    fisDefteri, setFisDefteri, showToast, kaydetmeHatasiBildir, aktifKullanici,
  });

  // Zaten "teslim alınmış" (tamamlandiMi) bir adımı geri alır: o prosese ait hammadde tüketimini
  // stoğa geri ekler, personele işlenmiş işçilik cari kaydını kaldırır, ve (son proses ise) stoğa
  // eklenmiş mamulü de geri düşer. Yalnızca bu adımdan SONRAKİ hiçbir adım başlamamışsa (verilmemişse)
  // izin verilir — aksi halde sıralı ilerleme bozulur.
  const teslimGeriAlGovde = useCallback(async (uretimId, prosesAdi, atamaId) => {
    const siparis = uretim.find((o) => o.id === uretimId);
    if (!siparis || !siparis.prosesIlerleme) return;
    const adimIndex = siparis.prosesIlerleme.findIndex((p) => p.proses === prosesAdi);
    if (adimIndex === -1) return;
    const adim = siparis.prosesIlerleme[adimIndex];
    const araProsesMi = !!adim.araProsesMi;

    // ---- UYGUNLUK ----
    // Ara prosesler tek parça (atamasız) tamamlanır — kendi basit dalı.
    const atama = araProsesMi ? null : (adim.atamalar || []).find((a) => a.id === atamaId);
    if (araProsesMi ? !adim.tamamlandiMi : (!atama || !atama.tamamlandiMi)) return;

    // SONDAN GERİYE DOĞRU: bu adımdan sonraki hiçbir adım başlamamış olmalı. Prosesler sıralıdır,
    // bir adımın çıktısı sonraki adımın girdisi; ortadaki bir adımı geri almak zinciri koparır.
    // Fişler ekranı ve cari ekstresi bu yüzden kilitli — kural burada, tek yerde.
    const sonrakilerBaslamamis = siparis.prosesIlerleme.slice(adimIndex + 1)
      .every((p) => !p.verildiMi && !p.tamamlandiMi && (!p.atamalar || p.atamalar.length === 0));
    if (!sonrakilerBaslamamis) {
      showToast("Sonraki prosesler başlamış — önce onları geri almalısınız");
      return;
    }
    if (!araProsesMi && teslimTamirleriTamamlandiMi(siparis, atamaId)) {
      showToast("Bu teslimden ayrılan tamir işi teslim alınmış — önce tamiri geri alın");
      return;
    }

    // ---- TEK KAPI ----
    // Stok, cari ve üretim ilerlemesinin geri alınması `fisGeriAl`da. Fiş numarası ailesi de orada
    // kuruluyor (`uretimFisAdlari`) — teslim almadaki formülün tek kopyası. Burada kalan iş
    // rezervasyon iadesi, yazma ve bildirim.
    const sonuc = fisGeriAl({ stok, cariler, siparisler, uretim, muhasebe, koliler, faturalar }, {
      uretimHedefi: { uretimId, prosesAdi, atamaId: araProsesMi ? null : atamaId },
      uretimeIzinVer: true,
    });
    if (sonuc.engel) { showToast("Geri alınamadı — ilgili üretim kaydı bulunamadı"); return; }

    // ---- REZERVASYON İADESİ ----
    // Geri alınan ÇIKIŞLAR serbest bırakılmalı: rezervasyondan düşülmüş paylar iade edilmezse
    // rezervasyon kapalı görünmeye devam eder ve malzeme "kullanılmış" sayılır.
    // Kaynak, silinen NEGATİF stok hareketleri (tüketim); iade, tüketimin TERSİ sırayla yapılır:
    // önce alış rezervasyonu, sonra stok rezervasyonu.
    //
    // ARA PROSES DE (v1.477.0): ara prosesin hammaddesi artık rezervasyondan düşüyor (normal proses
    // gibi), geri alınınca da iade ediliyor — ayrışma 10 kapandı.
    let nextSiparislerRez = siparisler;
    let nextStokRezGeri = stokRezervasyonlari;
    let iadeEdilenRez = 0;
    // NET HESAP (1.744.483, H2): satır satır işlem sıraya bağlıydı (çıkış önce gelirse iade, serbest bırakılmış rezervasyonu yeniden
    // tutuyordu); artık anahtar başına net — 020 `geriAlRezervasyonHesapla`. Satır türü (`-İade`, `-EkMalzeme`) eski adında (`uretimFisAdi`;
    // sunucu fişinde v1.733.0'dan beri numara ÜRT-…). DENGE (v1.569.0) aynı: EkMalzeme rezervasyona girmez, "-İade" yeniden tutulur.
    if (siparis.rezervasyonSiparisId) {
      const g = geriAlRezervasyonHesapla(stokRezervasyonlari, siparisler, siparis.rezervasyonSiparisId,
        sonuc.silinenStokKayitlari.map(({ urun, hareket: h }) => ({ urunId: urun.id, renk: h.renk, beden: h.beden, miktar: h.miktar, fisAdi: h.uretimFisAdi || h.fisNo || "" })));
      nextStokRezGeri = g.stokRez; nextSiparislerRez = g.siparisler; iadeEdilenRez = g.iadeEdilen;
    }

    const siparisDegisti = nextSiparislerRez !== siparisler;
    const stokRezDegisti = nextStokRezGeri !== stokRezervasyonlari;

    // ---- TEK FİŞ DEFTERİ (v1.733.0, 078) ----
    // Teslim sunucu fişiyle (ÜRT-…) kesildiyse geri alma o fişin İPTALİDİR: satırlar silinmez, fiş ve bütün satırları sunucuda
    // iptal işaretlenir; atamanın geri dönüşü (teslim alınmadı, tamir işi kalktı) AYNI işlemde. Sunucu iptal edemezse hiçbir şey
    // değişmez. İptal edilen satırlar fark tabanından çıkar (eski yoldan bir daha "silinmesin"); kalan iş (üretimin ana satırı,
    // sipariş rezervasyonu, eski usul satırlar) bugünkü yoldan.
    const sunucuSatirlari = fisKesYolu() ? uretimSunucuFisSatirlari(sonuc.silinenStokKayitlari, sonuc.silinenCariKayitlari) : null;
    let zatenGeriAlinmis = false;   // v1.744.41: sunucu "fişler zaten iptal" dedi (aşağıda)
    let geriAlIptalYaniti = null;   // 1.744.238: `rez` satırları (aşağıda, rezervasyon)
    // 1.744.256: iade farkı BEKLEMEDEN ÖNCE bir kez hesaplanır — sunucuya giden (fis_iptal_rez) ile sonradan doğrulanan (rezIadesiniDogrula)
    // aynı fark olsun; await sonrası `stokRezervasyonlari` bekleme öncesinin fotoğrafıdır (denetim 18).
    const geriAlRezFarki = rezTuketimFarki(stokRezervasyonlari, nextStokRezGeri);
    if (fisKesYolu() && (!sunucuSatirlari || !sunucuSatirlari.fisler.length) && (sonuc.silinenStokKayitlari.length || sonuc.silinenCariKayitlari.length)) {
      showToast("Üretim tesliminin fişleri doğrulanamadı — kayıtlar korunuyor. Listeyi yenileyip tekrar deneyin.");
      return;
    }
    if (sunucuSatirlari && sunucuSatirlari.fisler.length) {
      const etkU = fisKesEtkilenen(uretim, sonuc.uretim, [uretimId]);
      const atamaFarki = fisKesAltFarki("uretim", "uretim_atamalari", etkU.eskiler[0], etkU.yeniler[0]);
      const alt = atamaFarki.satirlar.length || atamaFarki.sil.length ? { uretim_atamalari: atamaFarki } : null;
      let iptalYaniti = null;
      try {
        // 1.744.238 (178): rezervasyon iadesi iptalle AYNI sunucu işleminde (078 `fisIptalTopluGonder` → `fis_iptal_rez`); 178 yoksa bugünkü yol.
        iptalYaniti = await fisIptalTopluGonder({ fisler: sunucuSatirlari.fisler, sebep: `Üretim teslimi geri alındı (${siparis.siparisNo} · ${prosesAdi})`, alt,
          rez: geriAlRezFarki });
        geriAlIptalYaniti = iptalYaniti;
      } catch (e) {
        showToast(`Geri alınamadı — hiçbir değişiklik yapılmadı (${String((e && e.message) || e).slice(0, 160)})`);
        gunlukYaz(`Üretim teslimi geri alınamadı (${siparis.siparisNo} · ${prosesAdi}): ${String((e && e.message) || e).slice(0, 200)}`, "uretim", { uretimId, atamaId });
        return;
      }
      // BAYAT GERİ AL (v1.744.41, inceleme 25 B5): sunucu bütün fişler için "zaten iptal" dediyse bu çağrı fişlerde HİÇBİR şeyi
      // değiştirmedi — teslim başka cihazda ya da yanıtı kaybolan önceki denemede geri alınmıştı. Sonuç SUNUCUDAN doğrulanır:
      //   • adımın GEÇERLİ bir fişi var mı (078 `uretimAdimiSunucudaGecerliMi`) — ara proses dahil (ataması yok, tek kanıt fiş);
      //   • atamalı adımda ayrıca atama satırı teslim alınmış mı.
      // Geçerli fiş VAR / atama teslimli / okunamadı → bu cihazın bayat hesabı UYGULANMAZ; ekran sunucudaki hâle getirilir ve
      // kullanıcıya gerçekleşmeyen işlem için başarı denmez. İkisi de "yok / bekliyor" → geri alma gerçekten yapılmış (yanıt kaybı
      // tekrarı): olağan yol sürer (üretimin ana satırını istemci yazar), ileti önceden yapıldığını söyler.
      if (fisIptalHepsiZatenIptal(iptalYaniti)) {
        zatenGeriAlinmis = true;
        const gecerliFis = await uretimAdimiSunucudaGecerliMi(uretimId, uretimFisAdlari(siparis, adimIndex, araProsesMi ? null : atamaId));
        let sunucudaTeslim = false;
        if (!araProsesMi) {
          try {
            const r = await supabaseIstek(`uretim_atamalari?id=eq.${encodeURIComponent(atamaId)}&select=tamamlandi_mi`);
            sunucudaTeslim = Array.isArray(r) && r[0] ? !!r[0].tamamlandi_mi : null;
          } catch (e) { sunucudaTeslim = null; }
        }
        if (gecerliFis !== false || sunucudaTeslim !== false) {
          gunlukYaz(`Üretim teslimi geri alma: fişler zaten iptal, değişiklik yapılmadı (${sunucuSatirlari.fisler.join(", ")} · ${siparis.siparisNo} · ${prosesAdi})`, "uretim",
            { uretimId, atamaId, gecerliFis, sunucudaTeslim });
          try { await bulutDegisikligiUygula(["uretim", "stok", "cariler", "siparisler", "stokRezervasyonlari", "fisDefteri"]); } catch (e) { /* yoklama birazdan tazeler */ }
          const durumNotu = gecerliFis === true
            ? (araProsesMi ? " ve adım yeniden tamamlanmış (geçerli bir fişi var)" : sunucudaTeslim ? " ve iş yeniden teslim alınmış (geçerli bir fişi var)"
              : "; ancak sunucuda bu adımın geçerli bir fişi duruyor — Fişler ekranından kontrol edin")
            : (sunucudaTeslim ? " ve iş yeniden teslim alınmış" : "; sunucudaki güncel durum doğrulanamadı");
          showToast(`"${prosesAdi}" ${araProsesMi ? "ara prosesi" : "teslimi"} zaten geri alınmıştı (başka cihazdan ya da önceki denemede)${durumNotu} — bu işlem yeni bir değişiklik yapmadı. Ekran güncel duruma getirildi; işin şimdiki durumunu kontrol edin.`);
          return;
        }
      }
      fisKesTabandanCikar("urunler", "stok_hareketleri", sunucuSatirlari.stokIdler);
      fisKesTabandanCikar("cariler", "cari_hareketleri", sunucuSatirlari.cariIdler);
      fisKesTabaniKur("uretim", etkU.eskiler, etkU.yeniler, { anaDahil: false });
      gunlukYaz(`Üretim fişi iptal edildi: ${sunucuSatirlari.fisler.join(", ")} (${siparis.siparisNo} · ${prosesAdi})`, "uretim", { uretimId, atamaId });
    }
    (sonuc.silinenFisNolar || []).forEach(fisDefterindeIptal);   // defterde iptal işareti (Adım 1)

    setStok(sonuc.stok);
    setCariler(sonuc.cariler);
    setUretim(sonuc.uretim);
    // Stok, cari, üretim ve (değiştiyse) sipariş geri alması TEK ZARFTA (v1.727.0 / v1.728.0): v2'de tek sunucu işlemi.
    const geriAlYazmalari = [
      { anahtar: "stok:items", tablo: "urunler", kayitlar: sonuc.stok, etiket: "Stok kartları" },
      { anahtar: "cari:data", tablo: "cariler", kayitlar: sonuc.cariler, etiket: "Cari kartları" },
      { anahtar: "uretim:siparisler", tablo: "uretim", kayitlar: sonuc.uretim, etiket: "Üretim" },
    ];
    if (siparisDegisti) {
      setSiparisler(nextSiparislerRez);
      geriAlYazmalari.push({ anahtar: "siparis:data", tablo: "siparisler", kayitlar: nextSiparislerRez, etiket: "Siparişler" });
    }
    const geriAlYazimi = birlikteYaz(geriAlYazmalari);
    if (geriAlIptalYaniti && geriAlIptalYaniti.rezSunucu) {
      // Sunucu rezervasyonu iptalle aynı işlemde geri aldı (izden tam uygulanan kadar ya da eski fişte doğrulanan fark): ekran ve taban sunucu
      // satırlarından; istemcinin hesabı YAZILMAZ (tuketilen'in tek yazarı sunucu).
      const satirlar = Array.isArray(geriAlIptalYaniti.rez) ? geriAlIptalYaniti.rez : [];
      if (satirlar.length) setStokRezervasyonlari((onceki) => { const g = rezSunucuSatirlariniBirlestir(onceki, satirlar); rezSunucuTabaniniKur(g, satirlar); return g; });
    } else if (stokRezDegisti) {
      setStokRezervasyonlari(nextStokRezGeri);
      const rezYazimi = tabloYaz("stokrez:data", "stok_rezervasyonlari", nextStokRezGeri);
      yazimiIzle(rezYazimi, "Stok rezervasyonları", nextStokRezGeri);
      // 1.744.256 (yayın öncesi madde 1): iptal sunucuda eski yoldan gittiyse iadenin gerçekten işlendiği okunur (078 `rezIadesiniDogrula`).
      if (geriAlIptalYaniti) {
        rezIadesiniDogrula(rezYazimi, geriAlRezFarki, nextStokRezGeri, `${siparis.siparisNo} · ${prosesAdi}`)
          .then((n) => { if (n) showToast(`Dikkat: teslim geri alındı ama ${n} rezervasyon iadesi sunucuya işlenmedi — satır inceleme şeridine alındı (yerel hâl saklı).`); })
          .catch(() => {});
      }
    }

    showToast(
      araProsesMi
        ? (zatenGeriAlinmis
            ? `"${prosesAdi}" ara prosesinin tamamlanması zaten geri alınmıştı (önceki denemede ya da başka cihazdan) — kayıtlar geri alınmış durumda`
            : `"${prosesAdi}" ara prosesinin otomatik tamamlanması geri alındı — hammadde ve işçilik geri alındı`) +
          (iadeEdilenRez > 0 ? " · rezervasyon payları serbest bırakıldı" : "")
        : (zatenGeriAlinmis
            ? `"${prosesAdi}" için ${atama.miktar} adetlik teslim zaten geri alınmıştı (önceki denemede ya da başka cihazdan) — kayıtlar geri alınmış durumda, iş yeniden teslim alınabilir`
            : `"${prosesAdi}" için ${atama.miktar} adetlik teslim alma işlemi geri alındı — hammadde ve işçilik geri alındı`) +
          (iadeEdilenRez > 0 ? " · rezervasyon payları serbest bırakıldı" : "")
    );
    // Kilit (yukarıda) üretim / stok / cari yazması bitene kadar sürsün; sonuç bildirimi tabloYaz'ın kendi yolundan (şerit, bekleyen defter).
    await geriAlYazimi;
    return { sonuc: "tamam" };
  }, [faturalar, uretim, stok, cariler, siparisler, stokRezervasyonlari, showToast, muhasebe, koliler, fisDefterindeIptal, bulutDegisikligiUygula]);
  // TEKRAR BASMA KİLİDİ (v1.744.292, I3): aynı emirde bir geri alma (teslim ya da iş verme iptali) sürerken ikincisi başlamaz. Eskiden
  // `fis_iptal_rez` yanıtı beklenirken ekran eski hâldeydi; ikinci dokunuş aynı teslimi bir kez daha geri almaya çalışıyordu. Kilit,
  // üretim satırının yazılması da bitene kadar tutulur (aşağıda `geriAlYazimi` beklenir) — böylece teslimi geri alınan işin "iş vermeyi
  // iptal et"i de, iptal yazması bitmeden ve sunucuda sıra karışmadan çalışamaz.
  const uretimProsesAtamaTeslimGeriAl = useCallback(async (uretimId, prosesAdi, atamaId) => {
    if (geriAlIslemdeRef.current.has(uretimId)) {
      showToast("Bu üretim emrinde bir geri alma işlemi sürüyor — bitmesini bekleyin; ikinci istek gönderilmedi");
      return { sonuc: "islemde" };
    }
    geriAlIslemdeRef.current.add(uretimId);
    try { return await teslimGeriAlGovde(uretimId, prosesAdi, atamaId); } finally { geriAlIslemdeRef.current.delete(uretimId); }
  }, [teslimGeriAlGovde, showToast]);

  // Bir üretim siparişini siler; bu üretime bağlı (Tedarik Planlama ile oluşmuş) bir satış kalemi varsa
  // o kalemin planlama referansını temizleyerek yeniden planlanabilir hale getirir.
  // cascade=true ise: bu üretimin tamamlanmış proseslerinde stoktan düşülen hammaddeleri geri ekler,
  // personele işlenmiş işçilik cari hareketlerini kaldırır, ve stoğa eklenmiş mamulü geri düşer.

  // ÇÖP KUTUSU AYRI DOSYADA (19 Eylül, 2. madde, 12. tur): `077-cop.jsx`.
  const { copaAt, coptanKaliciSil, copuBosalt, coptanGeriYukle } = useCopKutusu({
    cop, setCop, showToast, aktifKullanici,
    stok, cariler, siparisler, uretim, koliler, muhasebe,
    setStok, setCariler, setSiparisler, setUretim, setKoliler, setMuhasebe,
    ekGeriYukleRef, topluSilmeBildirRef,
  });
  copaAtRef.current = copaAt;

  const adimlariYurut = useCallback(async (adimlar) => {
    const yapilan = [];
    for (const adim of adimlar) {
      adim.yerelUygula();
      const sonuc = await adim.yaz();
      if (!sonuc || sonuc.ok === false) {
        return { ok: false, yapilan, kalan: adim.ad, hata: (sonuc && sonuc.hata) || "bilinmeyen hata" };
      }
      yapilan.push(adim.ad);
    }
    return { ok: true, yapilan };
  }, []);

  // ÜRETİM SİLME AYRI DOSYADA (19 Eylül, 2. madde, 13. tur): `076-uretim-sil.jsx`.
  const uretimSil = useUretimSil({
    uretim, siparisler, stok, cariler, showToast, adimlariYurut, setUretim, setSiparisler, setStok, setCariler, copaAt, stokRezervasyonlari, setStokRezervasyonlari, aktifKullanici,
    fisDefteriniDonustur,
  });

  // Bir satış kalemindeki geçersiz (bağlı kaydı silinmiş) planlama referansını temizler.
  // TEK ya da ÇOK kalem, GÜNCEL listeden (v1.537.0 — son denetim): kapanıştaki `siparisler`'den tam dizi kurup
  // yazıyordu; bir döngüde art arda çağrılınca her çağrı aynı eski diziden başlıyor, yalnız SONUNCUSU kalıyordu.
  // YETİM REZERVASYONLARI SİL (v1.713.0): veri denetiminin "Silinmiş üretimin rezervasyonu duruyor" bulgusundan, kullanıcı
  // onayıyla. Güncel listeden (işlevsel güncelleme), kimlikle; günlüğe yazar. Ekranlar zaten türetilmiş listeyi gördüğü
  // için bu yalnız defteri temizler.
  const yetimRezervasyonlariSil = useCallback(async (idler) => {
    const kume = new Set((idler || []).filter(Boolean));
    if (kume.size === 0) return;
    // Güncel liste ekrandaki son hâlden (guncelDurumRef, her çizimde yenilenir) — kapanış bayat olabilir.
    const onceki = (guncelDurumRef.current && guncelDurumRef.current.stokRezervasyonlari) || stokRezervasyonlari || [];
    const next = onceki.filter((r) => !(r && kume.has(r.id)));
    if (next.length === onceki.length) { showToast("Silinecek yetim rezervasyon bulunamadı"); return; }
    setStokRezervasyonlari(next);
    const sonuc = await yazimiIzle(tabloYaz("stokrez:data", "stok_rezervasyonlari", next), "Stok rezervasyonları", next);
    if (sonuc && sonuc.ok === false) { showToast(`Yetim rezervasyonlar silinemedi: ${sonuc.hata || "yazılamadı"}`); return; }
    gunlukYaz(`Yetim rezervasyonlar silindi: ${onceki.length - next.length} kayıt (üretimi silinmiş)`, "stok", { idler: [...kume] });
    showToast(`${onceki.length - next.length} yetim rezervasyon silindi`);
  }, [showToast, stokRezervasyonlari]);

  const planlamaTemizle = useCallback((satisSiparisId, kalemIdOrIds) => {
    const idler = new Set(Array.isArray(kalemIdOrIds) ? kalemIdOrIds : [kalemIdOrIds]);
    setSiparisler((onceki) => {
      const nextSiparisler = onceki.map((s) =>
        s.id === satisSiparisId
          ? { ...s, kalemler: bekleyenKalemleriBirlestir(s.kalemler.map((k) => (idler.has(k.id) ? { ...k, planlama: null } : k))) }
          : s
      );
      yazimiIzle(tabloYaz("siparis:data", "siparisler", nextSiparisler), "Siparişler", nextSiparisler);
      return nextSiparisler;
    });
    showToast("Geçersiz planlama referansı temizlendi — kalem yeniden planlanabilir");
  }, [showToast]);

  // ---- KOLİ (PAKETLEME) ----
  // Koli kodu SIRALI: "K-20260902-001". Fiş numaralarıyla aynı gerekçe — barkod okunmadığında
  // insan gözüyle okunup elle aranabilmeli, rastgele bir blok bunu imkânsız kılıyordu.
  // SOHBET ANLIK AKSIN (kullanıcı, 17 Eylül: "sohbet anlık değil, gönderildiği gibi gitmiyor,
  // sayfa yenileyince gözüküyor").
  //
  // Mesajlar açılışta bir kez okunuyordu; karşı tarafın yazdığı, sayfa yenilenene kadar
  // görünmüyordu. Artık sohbet ekranı AÇIKKEN 6 saniyede bir buluttan tazeleniyor; ekran kapalıyken
  // yoklama durur (boşa istek atmamak için). Gerçek zamanlı abonelik daha zarif olurdu ama ayrı bir
  // bağlantı katmanı gerektiriyor; 6 saniyelik yoklama atölye için yeterince "anlık" ve basit.
  //
  // KENDİ MESAJIM ZATEN EKRANDA: gönderince yerel listeye giriyor, yoklama onu ezmiyor çünkü
  // gelen liste kendi yazdığımızı da içeriyor (aynı tekil tablo).
  useEffect(() => {
    if (tab !== "gorevler" || !supabaseAcikMi()) return;
    let durduruldu = false;
    const tazele = async () => {
      // YOLDAKİ YAZMA VARSA BEKLE (v1.730.1 denetim): mesaj gönderilirken yoklama mesajsız listeyi getirip ekranı ve tabanı
      // ona çekerse, sonraki mesajın farkı ilk mesajı "silinmiş" sayıp iptal ediyordu. Yazma bitip 12 sn geçene kadar tazeleme yok.
      if (Date.now() - bulutSonYazma("mesajlar") < DEGISIKLIK_KENDI_YAZMA_MS) return;
      try {
        const satir = await supabaseTumSatirlar("mesajlar");
        if (durduruldu || !satir[0] || !satir[0].veri) return;
        setMesajlar((onceki) => {
          const gelen = satir[0].veri;
          // Referansı ancak GERÇEKTEN değiştiyse yenile: her yoklamada yeni dizi vermek
          // sohbet ekranını boşa yeniden çizer ve yazma alanını sıçratır.
          if (Array.isArray(gelen) && gelen.length === (onceki || []).length) return onceki;
          // Okuma sürerken yazma başladıysa ekranı eski bulut hâline çekme (yukarıdaki kuralın ikinci yarısı).
          if (Date.now() - bulutSonYazma("mesajlar") < DEGISIKLIK_KENDI_YAZMA_MS) return onceki;
          // Ekran bulut hâline geçti → taban da (030; liste v2'de sonraki mesaj yalnız farkını yazar, v1.730.0).
          tekilTabanAyarla("mesajlar", gelen);
          return gelen;
        });
      } catch (e) { /* çevrimdışıysa sessizce geç: yerel liste duruyor */ }
    };
    tazele();
    const zamanlayici = setInterval(tazele, 6000);
    return () => { durduruldu = true; clearInterval(zamanlayici); };
  }, [tab]);

  const saveMesajlar = useCallback(async (next) => {
    setMesajlar(next);
    try {
      await tekilYaz("mesaj:data", "mesajlar", next);
    } catch (e) {
      kaydetmeHatasiBildir(e, "Mesajlar", next);
    }
  }, [kaydetmeHatasiBildir]);

  // Okuma damgası YALNIZ YEREL: "hangi mesajı okudum" bilgisi cihaza ait, buluta yazmak başka
  // kullanıcının sayacını da etkilerdi.
  const okumaKaydet = useCallback((kanal, zaman) => {
    setMesajOkumalari((o) => {
      const next = { ...o, [kanal]: zaman };
      // Okuma damgası YALNIZ BU CİHAZA ait (kimin neyi okuduğu kişisel); buluta yazmak başka
      // kullanıcının okunmamış sayacını da değiştirirdi.
      guvenliYaz("mesaj:okuma", JSON.stringify(next), true).catch(() => {}); // katman-muaf: kişisel okuma damgası
      return next;
    });
  }, []);

  // ATOMİK FİŞ KAPISI (Adım 1). Fişin bütün yan etkileri BURADAN geçer:
  //   1. `fisYaz` sonucu hesaplanır (hiçbir şey kaydedilmez),
  //   2. fiş kaydı deftere TEK yazmada gider,
  //   3. yazma başarısızsa İŞLEM İPTAL: stok/sipariş/cari'ye dokunulmaz, çağıran `false` alır,
  //   4. başarılıysa çağıran türev tabloları günceller.
  // Böylece "yarısı yazıldı" durumu ortadan kalkar: ya fiş vardır ya yoktur.
  // Hazır kayıt yazan sürüm (sipariş yolu kaydı kendisi kuruyor).
  // FİŞ DEFTERİ YAZMA YOLLARI AYRI DOSYADA (19 Eylül, 2. madde): `091-fisdefter-yaz.jsx`.
  // Kancanın çağrısı YUKARIDA, üretim teslim geri almadan önce (bkz. orada).

  // FATURA TASLAĞI YAZIMI (v1.500.0). Tek kayıt ekler/günceller ya da siler; liste her zaman en güncel
  // hâlden (fonksiyonel set) kurulur — iki pencerede aynı anda kaydedilen taslak birbirini ezmesin.
  // Gönderilmiş (numaralı) fatura SİLİNMEZ — yasal belge; iptal/iade ayrı işlem (Aşama 3).
  const faturaKaydet = useCallback((kayit, sil) => {
    setFaturalar((onceki) => {
      const mevcut = (onceki || []).find((f) => f.id === kayit.id);
      if (sil && mevcut && mevcut.faturaNo) { showToast("Numara almış fatura silinemez"); return onceki; }
      const next = sil
        ? (onceki || []).filter((f) => f.id !== kayit.id)
        : mevcut ? onceki.map((f) => (f.id === kayit.id ? { ...f, ...kayit } : f)) : [kayit, ...(onceki || [])];
      yazimiIzle(tekilYaz("fatura:data", "faturalar", next), "Faturalar", next);
      return next;
    });
  }, [showToast]);

  // SONUÇ DÖNER (1.744.960 devamı): Modelhane "oluşturuldu / açıldı" iletisini sunucu sonucuna bağlar (040 `tekilYazimSonucu`). Öteki
  // çağıranlar dönüşü kullanmıyor; davranışları değişmez.
  const saveModeller = useCallback((nextHam) => {
    const next = yeniKayitAdlari(modelRef.current, nextHam, ["ad"], (guncelDurumRef.current.tanimlar || {}).adKisaltmalari, { yalnizKullanici: true });   // v1.744.81
    // Silinen model çöpe (v1.549.0).
    if (copaAtRef.current) listedenDusenler(modelRef.current, next).forEach((m) => {
      copaAtRef.current("model", `${m.kod || ""} ${m.ad || ""}`.trim() || "Model", m, { ozet: `Modelhane · aşama: ${m.asama || "—"}` });
    });
    modelRef.current = next;
    setModeller(next);
    return tekilYazimSonucu("model:data", yazimiIzle(tekilYaz("model:data", "modeller", next), "Modeller", next));
  }, []);

  // KOLEKSİYONA AL: model → mamul ürün kartı. Teknik çizimler, teknik not ve künye bilgisi
  // taşınıyor; model kaydı SİLİNMİYOR, "koleksiyon" aşamasına geçip arşivde kalıyor (gelecek
  // sezonda ona bakılacak) ve oluşan ürünün kimliğini taşıyor.
  // NUMUNE ÜRETİMİ (Modelhane 3. tur, 20 Eylül). Kullanıcı: "üretimi çift yapıyoruz ama
  // numune tek de üretilebiliyor, yani 1/2 çift."
  //
  // NEDEN ÜRETİM MODÜLÜ DEĞİL: numune modelcinin elinde, tek parça, proses takibi olmadan
  // yapılır. Üretim modülü stok ÜRÜNÜ ister; model ürün değil (1. tur kararı). Onu sanal ürünle
  // kandırmak, her okuma noktasına istisna koymak demekti. Numune için gereken tek şey:
  //   hammadde reçete × miktar kadar DÜŞER, mamul stoğuna GİRMEZ, kendi fişi olur (NUM-MMDD-n),
  //   maliyeti tura yazılır.
  //
  // YARIM ÇİFT: miktar çift cinsinden ama 0,5 olabilir (tek ayak). Reçete çift başına
  // yazıldığı için tüketim = reçete × 0,5. Kesirli tüketim stokYuvarla ile iki hanede.
  // TEK FİŞ DEFTERİ (v1.733.1, 078): sunucuda fiş defteri kuruluysa numune fişini sunucu keser (NUM-…), stok satırlarıyla tek
  // işlemde; yazılamazsa hiçbir şey değişmez. Çift basışta (yanıt beklenirken) ikinci numune fişi kesilmez (`stokFisiKes` anahtarı).
  const numuneUret = useCallback(async (model, turId, { miktar, beden }) => {
    const adet = parseFloat(miktar) || 0;
    if (!(adet > 0)) { showToast("Numune miktarı girin (0,5 = tek ayak, 1 = çift)"); return false; }
    const recete = model.recete || [];
    if (recete.length === 0) { showToast("Önce reçete girin — numune neyden yapılacak?"); return false; }
    const sunucuYolu = fisKesYolu();
    const fisNo = sunucuYolu ? FIS_YER : fisNoUret("NUM");
    const tarih = new Date().toISOString();
    let maliyet = 0;
    const eksikler = [];
    const nextStok = stok.map((u) => {
      const satirlar = recete.filter((r) => r.hammaddeUrunId === u.id);
      if (satirlar.length === 0) return u;
      let variants = u.variants || [];
      const yeniHareketler = [];
      satirlar.forEach((r) => {
        const tuket = stokYuvarla((parseFloat(r.miktar) || 0) * adet);
        if (tuket <= 0) return;
        // Renk eşleşmesi: reçetede renk yazılıysa o varyant, yoksa ilk varyant.
        const v = variants.find((x) => (r.renk ? (x.renk || "") === r.renk : true)) || variants[0];
        if (!v) { eksikler.push(`${u.ad}: varyant yok`); return; }
        if ((v.miktar || 0) < tuket) eksikler.push(`${u.ad} ${v.renk || ""}: stok ${v.miktar || 0}, gerekli ${tuket}`);
        variants = variants.map((x) => (x === v ? { ...x, miktar: stokYuvarla((x.miktar || 0) - tuket) } : x));
        maliyet += tuket * (u.alisFiyati || 0);
        yeniHareketler.push({
          id: uid("hrk"), tarih, renk: v.renk || "", beden: v.beden || "", miktar: -tuket,
          kaynak: "Numune", fisNo, siparisNo: model.kod, cariId: null,
          aciklama: `Numune ${model.kod} · ${adet} çift${beden ? ` · ${beden}` : ""}`,
        });
      });
      if (yeniHareketler.length === 0) return u;
      return { ...u, variants, hareketler: [...yeniHareketler, ...(u.hareketler || [])].slice(0, HAREKET_GECMIS_SINIRI) };
    });
    // OLMAYAN MALZEMEYLE NUMUNE YAPILMAZ: stok yetmiyorsa hiç yazma (satış kuralıyla aynı).
    if (eksikler.length > 0) { showToast(`Stok yetmiyor — ${eksikler.join(" · ")}`); return false; }
    // Model kaydı (numune turu) fiş numarasıyla; GÜNCEL liste ref'ten (sunucu yolunda bekleme sonrası çağrılır).
    const modeleYaz = (no) => saveModeller((modelRef.current || []).map((m) => (m.id !== model.id ? m : {
      ...m,
      numuneler: (m.numuneler || []).map((n) => (n.id !== turId ? n : {
        ...n, uretim: { fisNo: no, miktar: adet, beden: beden || "", tarih, maliyet: Math.round(maliyet * 100) / 100 },
      })),
      gecmis: [...(m.gecmis || []), { tarih, olay: `Numune üretildi: ${adet} çift${beden ? ` · ${beden}` : ""} · ${no}` }],
    })));
    if (sunucuYolu) {
      const no = await stokFisiKes({
        fis: { tur: "Numune", onek: "NUM", kaynak: "Numune", siparisNo: model.kod || null,
          aciklama: `Numune ${model.kod || ""} · ${adet} çift${beden ? ` · ${beden}` : ""}`, ek: { modelId: model.id, numuneTurId: turId } },
        eskiStok: stok, yeniStok: nextStok, anahtar: `numune|${model.id}|${turId}`, hataEtiketi: "Numune",
      });
      if (no === null) return false;
      if (no) {
        modeleYaz(no);
        showToast(`Numune üretildi — ${no} · hammadde ${Math.round(maliyet)} ₺`);
        return true;
      }
    }
    // KALICI YAZMA: `setStok` yalnız bellek; diğer kapılar gibi `saveStok` (yerel + bulut).
    // Sunucu yolunda satırsız numune (reçeteden düşecek miktar yok) fiş doğurmaz — kayıt eski usul numarayla.
    const eskiNo = fisNo === FIS_YER ? fisNoUret("NUM") : fisNo;
    saveStok(nextStok);
    modeleYaz(eskiNo);
    showToast(`Numune üretildi — ${eskiNo} · hammadde ${Math.round(maliyet)} ₺`);
    return true;
  }, [stok, saveStok, saveModeller, fisNoUret, showToast, stokFisiKes]);

  // NUMUNE ÜRETİMİ (Modelhane 3. tur, 20 Eylül): model kartından üretim emri açılır.
  // Ürün kartı YOK — reçete ve ad emre kopyalanır, üretim modülü `uretimUrunu()` ile sanal
  // ürün görür. Hammadde düşer; mamul stoğuna girmez (girecek ürün yok). Beden serisi künyeden
  // (yoksa tek çift "—"). Onaylı numune kararı numune sekmesinde verilir, buradan değil.
  const numuneUretimiAc = useCallback((model) => {
    if (!model) return;
    const siraMap = {};
    (tanimlar.prosesler || []).forEach((p) => { siraMap[p.ad] = p.sira ?? 999; });
    const uretimNo = String(enBuyukUretimNo(uretim, cop) + 1);
    const recete = (model.recete || []).map((r) => ({ ...r, mamulRenk: r.mamulRenk || "Numune" }));
    const prosesler = Array.from(new Set(recete.filter((r) => r.proses).map((r) => r.proses)));
    const prosesIlerleme = prosesler.length > 0
      ? prosesler.map((p) => ({ proses: p, sira: siraMap[p] ?? 999, tamamlandiMi: false, personelId: null, tamamlanmaTarihi: null }))
          .sort((a, b) => a.sira - b.sira)
      : [{ proses: "Üretim", sira: 0, tamamlandiMi: false, personelId: null, tamamlanmaTarihi: null }];
    const bedenler = String(model.bedenSerisi || "").split(/[,\s\-–]+/).map((x) => x.trim()).filter(Boolean);
    const bedenMiktarlari = bedenler.length > 0 ? [{ beden: bedenler[0], miktar: 1 }] : [{ beden: "—", miktar: 1 }];
    const yeni = {
      id: uid("uretim"), siparisNo: uretimNo, takipKodu: uretimNo,
      numuneMi: true, modelId: model.id, modelKod: model.kod || "",
      model: `${model.ad || model.kod || "Model"} (NUMUNE)`,
      urunId: null, renk: "Numune", recete, prosesUcretleri: {},
      adet: 1, beden: `Numune · ${bedenMiktarlari[0].beden}:1`, bedenMiktarlari,
      stogaEklendiMi: false, prosesIlerleme, termin: "",
      not: `Numune üretimi — model ${model.kod || ""}`, asama: "Planlandı",
      olusturuldu: new Date().toISOString(),
    };
    const nextUretim = [...uretim, yeni];
    setUretim(nextUretim);
    yazimiIzle(tabloYaz("uretim:siparisler", "uretim", nextUretim), "Üretim", nextUretim);
    // Model geçmişine yaz.
    setModeller((onceki) => {
      const next = (onceki || []).map((m) => (m.id === model.id
        ? { ...m, gecmis: [...(m.gecmis || []), { tarih: new Date().toISOString(), olay: `Numune üretimi açıldı: ${uretimNo}` }],
            asama: m.asama === "fikir" || m.asama === "cizim" || m.asama === "kalip" ? "numune" : m.asama }
        : m));
      // `tekilYaz` (v1.639.0, denetim): "modeller" TABLO_SEMA'da yok, `tabloYaz` yalnız yerele yazıyordu — numune aşaması buluta gitmiyordu.
      yazimiIzle(tekilYaz("model:data", "modeller", next), "Modeller", next);
      return next;
    });
    showToast(`Numune üretimi açıldı: ${uretimNo}`);
    return uretimNo;
  }, [uretim, cop, tanimlar, setUretim, setModeller, showToast]);

  const modeliKoleksiyonaAl = useCallback((model) => {
    if (model.urunId && stok.some((p) => p.id === model.urunId)) {
      showToast(`${model.kod} zaten ürüne dönüştürülmüş`);
      return;
    }
    // AD ÇAKIŞMASI (v1.569.0, denetim): ürün kaydetmedeki kural (152 `urunAdiAnahtari`) burada yoktu — "Bot" adlı model,
    // "Bot" ürünü varken koleksiyona alınınca aynı adlı iki ürün oluşuyor, stok ve reçete bölünüyordu.
    if (stok.some((p) => urunAdiAnahtari(p.ad) === urunAdiAnahtari(model.ad))) {
      showToast(`"${model.ad}" adında bir ürün zaten var — modelin adını değiştirip tekrar deneyin`);
      return;
    }
    // Birim: tanımlı birimlerden "çift" (yoksa ilk birim) — sabit "çift" tanımlarda olmayabiliyordu.
    const tanimliBirimler = (tanimlar.birimler || []).map((b) => b.ad || b).filter(Boolean);
    const birim = tanimliBirimler.find((b) => String(b).toLocaleLowerCase("tr-TR") === "çift") || tanimliBirimler[0] || "çift";
    const yeniUrun = {
      id: uid("urun"),
      ad: model.ad,
      kategori: "Mamul",
      birim,
      olcuTipi: "Beden",
      kapakResmi: model.kapakResmi || ((model.tasarimGorselleri || [])[0] || {}).gorsel || "",
      teknikCizimler: (model.teknikCizimler || []).map((c) => ({ ...c })),
      teknikNot: model.teknikNot || "",
      // Künye bilgisi ürün kartında not olarak duruyor: kalıp/taban/topuk alanları ürün kartında
      // yok, uydurmak yerine okunur biçimde taşınıyor.
      not: [model.kod, model.sezon && `Sezon: ${model.sezon}`, model.kalip && `Kalıp: ${model.kalip}`,
        model.taban && `Taban: ${model.taban}`, model.topuk && `Topuk: ${model.topuk}`]
        .filter(Boolean).join(" · "),
      variants: [],
      hareketler: [],
      recete: (model.recete || []).map((r) => ({ ...r })),
      modelId: model.id,
      olusturuldu: new Date().toISOString(),
    };
    const nextStok = [...stok, yeniUrun];
    setStok(nextStok);
    yazimiIzle(tabloYaz("stok:items", "urunler", nextStok), "Stok kartları", nextStok);
    barkodBekleyenRef.current.push(yeniUrun.id);   // v1.603.0: barkod kendiliğinden (stok güncellenince efekt işler)
    saveModeller((modeller || []).map((m) => (m.id === model.id
      ? { ...m, asama: "koleksiyon", urunId: yeniUrun.id,
        gecmis: [...(m.gecmis || []), { zaman: new Date().toISOString(), olay: "Koleksiyona alındı — ürün kartı oluşturuldu" }] }
      : m)));
    gunlukYaz(`Model koleksiyona alındı: ${model.kod} → ${model.ad}`, "modelhane", { modelId: model.id });
    showToast(`${model.kod} koleksiyona alındı — Stok'ta "${model.ad}" ürün kartı açıldı`);
  }, [stok, modeller, saveModeller, showToast, tanimlar]);

  // TEKLİFLER (v1.715.0, 326): kaydet / sil (çöpe) / siparişe dönüştür.
  const saveTeklifler = useCallback(async (next) => {
    teklifRef.current = next;
    setTeklifler(next);
    // SONUÇ DÖNER (1.744.960 devamı): Teklif formu "oluşturuldu / güncellendi" iletisini sunucu sonucuna bağlar (040 `tekilYazimSonucu`).
    try { return await tekilYazimSonucu("teklif:data", tekilYaz("teklif:data", "teklifler", next)); }
    catch (e) { kaydetmeHatasiBildir(e, "Teklifler", next); return { ok: false, yerel: true, hata: String((e && e.message) || e) }; }
  }, [kaydetmeHatasiBildir]);
  const teklifSil = useCallback((t) => {
    if (!t) return;
    copaAt("teklif", `Teklif ${t.teklifNo}`, t, { ozet: `${(cariler.find((c) => c.id === t.cariId) || {}).unvan || "—"} · ${(t.kalemler || []).length} kalem · ${t.durum || "Hazırlanıyor"}` });
    saveTeklifler((teklifRef.current || []).filter((x) => x.id !== t.id));
    gunlukYaz(`Teklif silindi: ${t.teklifNo}`, "siparis", { teklifId: t.id });
    showToast(`${t.teklifNo} çöpe taşındı`);
  }, [copaAt, cariler, saveTeklifler, showToast]);

  const saveGorevler = useCallback(async (next) => {
    // Silinen görev çöpe (v1.549.0).
    if (copaAtRef.current) listedenDusenler(gorevRef.current, next).forEach((g) => {
      copaAtRef.current("gorev", g.baslik || g.metin || "Görev", g, { ozet: `${g.atananAd ? `→ ${g.atananAd} · ` : ""}durum: ${g.durum || "—"}` });
    });
    gorevRef.current = next;
    setGorevler(next);
    try {
      await tekilYaz("gorev:data", "gorevler", next);
    } catch (e) {
      kaydetmeHatasiBildir(e, "Görevler", next);
    }
  }, [kaydetmeHatasiBildir]);

  // ÇÖPTEN GERİ YÜKLEME — tanım, görev, model (v1.549.0). Aynı kimlik (ya da düz değer) zaten varsa geri yüklenmez.
  ekGeriYukleRef.current = {
    tanim: async ({ alan, kayit } = {}) => {
      const t = tanimRef.current || {};
      const liste = Array.isArray(t[alan]) ? t[alan] : [];
      const varMi = kayit && typeof kayit === "object" ? liste.some((x) => x && x.id === kayit.id) : liste.includes(kayit);
      if (varMi) return { ok: false, mesaj: "Bu tanım zaten listede — geri yükleme yapılmadı" };
      await saveTanimlar({ ...t, [alan]: [...liste, kayit] });
      return { ok: true, not: alan === "kullanicilar" ? "şifre çöpte saklanmaz; bulut hesabı silindiyse Kullanıcılar'dan yeniden açın" : "" };
    },
    gorev: async (g) => {
      if ((gorevRef.current || []).some((x) => x.id === g.id)) return { ok: false, mesaj: "Bu görev zaten listede" };
      await saveGorevler([g, ...(gorevRef.current || [])]);
      return { ok: true };
    },
    teklif: async (t) => {
      if ((teklifRef.current || []).some((x) => x.id === t.id)) return { ok: false, mesaj: "Bu teklif zaten listede" };
      await saveTeklifler([t, ...(teklifRef.current || [])]);
      return { ok: true };
    },
    model: async (m) => {
      if ((modelRef.current || []).some((x) => x.id === m.id)) return { ok: false, mesaj: "Bu model zaten listede" };
      saveModeller([m, ...(modelRef.current || [])]);
      return { ok: true };
    },
  };

  // TOPLU SİLME ALARMI (v1.549.0): 10 dakikada 20+ kayıt çöpe atılınca günlüğe "güvenlik" kaydı, silen kişiye uyarı
  // ve her Yöneticiye özel mesaj (sohbet kanalı = iki kimliğin sıralı birleşimi, 372-sohbet). Silen kişi tek
  // Yöneticiyse mesaj gitmez, günlük kaydı kalır.
  topluSilmeBildirRef.current = (sayi) => {
    const ben = aktifKullanici || {};
    const metin = `⚠ Güvenlik uyarısı: ${ben.ad || "Bir kullanıcı"} son 10 dakikada ${sayi} kayıt sildi. Çöp kutusundan kontrol edin (Tanımlar › Çöp Kutusu).`;
    gunlukYaz(`Toplu silme uyarısı: ${ben.ad || "—"} 10 dakikada ${sayi} kayıt sildi`, "guvenlik", { sayi, kullaniciId: ben.id || null });
    showToast(`⚠ Kısa sürede ${sayi} kayıt sildiniz — Yöneticiye bildirildi`);
    const yoneticiler = ((tanimRef.current && tanimRef.current.kullanicilar) || []).filter((k) => k.rol === "Yönetici" && k.id !== ben.id);
    if (!ben.id || yoneticiler.length === 0) return;
    const zaman = new Date().toISOString();
    const yeni = yoneticiler.map((y) => ({ id: uid("msj"), kanal: [ben.id, y.id].sort().join("|"), kullaniciId: ben.id,
      kullaniciAd: ben.ad || "", metin, zaman, hedef: null, gorevId: null }));
    saveMesajlar([...(mesajRef.current || []), ...yeni]);
  };

  // KOLİ (PAKETLEME) AYRI DOSYADA (19 Eylül, 2. madde): `092-koliler.jsx`.
  const { saveKoliler, koliEkle, koliEkleCoklu, koliSil } = useKoliler({ koliler, setKoliler, stok, showToast, copaAt, kaydetmeHatasiBildir, aktifKullanici });

  // KALICI KODLARI TAMAMLAR — ürünlere stok no, renk/ölçü/asorti tanımlarına kod atar.
  //
  // Barkodun tamamı bu kodlardan kuruluyor (90 + stok + renk + [beden | asorti]); biri eksikse
  // etiket basılamaz. Var olan kodlara DOKUNULMUYOR: kod bir kez atanır, basılmış etiket geçerli
  // kalır. Aralık dolarsa sessizce sarmak yerine söyleniyor — sarmak, aynı kodu iki kayda vermek
  // ve basılmış etiketin YANLIŞ malı göstermesi demek.
  const kodlariTamamla = useCallback(() => {
    const sonuc = kodlariAta(stok, tanimlar);
    const toplam = sonuc.atanan.stok + sonuc.atanan.renk + sonuc.atanan.beden + sonuc.atanan.asorti;
    if (toplam > 0) {
      if (sonuc.atanan.stok > 0) saveStok(sonuc.stok);
      saveTanimlar(sonuc.tanimlar);
    }
    if (sonuc.dolan.length) {
      const AILE_ADI = { stok: "stok no", renk: "renk kodu", beden: "ölçü kodu", asorti: "asorti kodu" };
      showToast(`Kod aralığı doldu: ${sonuc.dolan.map((a) => AILE_ADI[a] || a).join(", ")} — barkod şeması genişletilmeli`);
      return;
    }
    showToast(toplam > 0
      ? `${toplam} kod atandı — stok no ${sonuc.atanan.stok}, renk kodu ${sonuc.atanan.renk}, ölçü kodu ${sonuc.atanan.beden}, asorti kodu ${sonuc.atanan.asorti}`
      : "Kodu eksik kayıt yok");
  }, [stok, tanimlar, saveStok, saveTanimlar, showToast]);

  // KAYIP MODEL RENKLERİNİ GERİ KUR (v1.552.0, 089): ürünlerde "1017 - Beyaz Deri/Gümüş" gibi kullanılan ama
  // tanımlarda kombinasyonu olmayan model renkleri etiketlerinden geri kurulur — KOD AYNI kalır, basılmış
  // barkodlar geçerli. Eksik renk varsa o da tanımlanır (kodunu `kodlariAta` verir).
  const modelRenkleriniOnar = useCallback(() => {
    const k = kayipModelRenkleri(stok, tanimlar, uid);
    if (k.kombinasyonlar.length === 0) { showToast("Kayıp model rengi yok"); return; }
    saveTanimlar({ ...tanimlar, renkler: [...(tanimlar.renkler || []), ...k.renkler],
      renkKombinasyonlari: [...(tanimlar.renkKombinasyonlari || []), ...k.kombinasyonlar] });
    gunlukYaz(`${k.kombinasyonlar.length} model rengi ürün etiketlerinden geri kuruldu`, "tanimlar", { etiketler: k.etiketler, yeniRenk: k.renkler.map((r) => r.ad) });
    showToast(`${k.kombinasyonlar.length} model rengi geri kuruldu (${k.etiketler.map((e) => e.split(" - ")[0]).join(", ")})`
      + (k.renkler.length ? ` · ${k.renkler.length} renk de yeniden tanımlandı: ${k.renkler.map((r) => r.ad).join(", ")}` : ""));
  }, [stok, tanimlar, saveTanimlar, showToast]);

  const saveCariler = useCallback(async (next, secenek) => {
    // FONKSİYON DA KABUL EDİLİR (v1.639.0, denetim): kasa/banka ekranı (205) kasa yazımını bekledikten sonra cari listesini
    // kapanıştaki hâliyle yazıyordu; bu arada gelen değişiklik eziliyordu. Fonksiyon verilirse güncel liste üzerinden
    // kurulur (addCariHareketFromStok kalıbı). Kod ataması yine `cariKodlariAta`; tanım yazımı mikro göreve.
    // MÜŞTERİNİN FİYAT GRUBU (v1.744.42, B3a-2): sipariş düzenleme VE cari düzenleme ister; yetkisiz değişiklik eski değerine döner.
    const fgIzin = fiyatAlanYetkileri(guncelDurumRef.current.tanimlar, aktifKullaniciRef.current).cariFiyatGrubu;
    const fgSuz = (eski, yeni) => {
      // YENİ CARİNİN ÜNVANI (v1.744.81): müşteri, tedarikçi, personel — iki yol da (liste / fonksiyon) buradan geçer.
      const z0 = cariFiyatGrubuSuz(eski, yeni, fgIzin);
      const z = { ...z0, liste: yeniKayitAdlari(eski, z0.liste, ["unvan"], (guncelDurumRef.current.tanimlar || {}).adKisaltmalari, { yalnizKullanici: true }) };
      if (z.geriAlinan > 0) showToast("Müşterinin fiyat grubu DEĞİŞTİRİLMEDİ — yetkiniz yok (sipariş düzenleme ve cari düzenleme gerekir). Öteki alanlar kaydedildi.");
      return z.liste;
    };
    if (typeof next === "function") {
      setCariler((prev) => {
        const sonuc = cariKodlariAta(fgSuz(prev, next(prev)), tanimlar);
        if (sonuc.atanan > 0) Promise.resolve().then(() => {
          setTanimlar(sonuc.tanimlar);
          yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", sonuc.tanimlar), "Tanımlar", sonuc.tanimlar);
        });
        yazimiIzle(tabloYaz("cari:data", "cariler", sonuc.cariler, undefined, secenek), "Cari kartları", sonuc.cariler);
        return sonuc.cariler;
      });
      return;
    }
    // YENİ CARİYE KODU ANINDA VERİLİYOR. Ayrı bir "kodları ata" adımına bırakmak, kullanıcının
    // cariyi açıp koduna baktığında boş görmesi demekti. `cariKodlariAta` kodu OLANA dokunmuyor,
    // o yüzden her kayıtta güvenle çağrılabiliyor.
    const sonuc = cariKodlariAta(fgSuz(guncelDurumRef.current.cariler, next), tanimlar);
    if (sonuc.atanan > 0) {
      setTanimlar(sonuc.tanimlar);
      yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", sonuc.tanimlar), "Tanımlar", sonuc.tanimlar);
    }
    if (sonuc.doldu) showToast("Cari kod aralığı doldu — şema genişletilmeli");
    setCariler(sonuc.cariler);
    try {
      await tabloYaz("cari:data", "cariler", sonuc.cariler, undefined, secenek);
    } catch (e) {
      kaydetmeHatasiBildir(e, "Cari", sonuc.cariler);
    }
  }, [tanimlar, showToast, kaydetmeHatasiBildir]);

  const saveSiparisler = useCallback(async (next) => {
    // KİMİN AÇTIĞI (v1.645.9, 048): yeni siparişe `olusturan` (+ eksikse `olusturuldu`) — Son işlemler akışı "—" diyordu.
    // Sipariş formu kaydı bu kapıdan geçiyor; durum ve yazma aynı damgalı listeyi alır.
    next = yeniSiparisleriDamgala(siparislerGuncelRef.current, next, damgaKullaniciAdi(), new Date().toISOString());
    setSiparisler(next);
    try {
      // SONUÇ DÖNER (1.744.960): sipariş formu başarı iletisini SUNUCU SONUCUNA göre verir (ölçüm: yetkisiz kayıtta 403 varken ekran
      // "Sipariş oluşturuldu" diyordu). Öteki çağıranlar sonucu kullanmıyor; davranışları değişmez.
      return await tabloYaz("siparis:data", "siparisler", next);
    } catch (e) {
      kaydetmeHatasiBildir(e, "Sipariş", next);
      return { ok: false, yerel: true, hata: String((e && e.message) || e) };
    }
  }, [showToast, kaydetmeHatasiBildir]);

  // ONAYLANAN TEKLİF → SATIŞ SİPARİŞİ (326 `teklifiSipariseCevir`, saf). Sipariş formunun kaydıyla aynı kapıdan
  // (`saveSiparisler`: damga + yazma) geçer; o andan sonra planlama/rezervasyon/sevkiyat her zamanki yolundan.
  // 7b-3 (17 Aralık, M7b3): 'teklif' bayrağı açıkken (maskeli okuma görüldü) dönüşümü SUNUCU kurar (`teklif_siparise_cevir`): sipariş ve kalemleri,
  // fiyat / KDV dahil, sunucudaki kaynak tekliften yazılır — istemci fiyatı görmese de 0'a dönmez, fiyat eksikse açık retle durur (KR170).
  // İstemciden yalnız yeni kimlikler / numara / tarih / okuduğu belgenin imzası gider; imza değişmişse bayat önizleme reddedilir (KR169).
  // Başarıdan sonra ekran SUNUCUDAN yenilenir (`bulutDegisikligiUygula`): istemci kendi başına sipariş ya da teklif durumu YAZMAZ.
  const donusumDevamRef = useRef(false);
  const sunucudanSipariseDonustur = useCallback(async (t) => {
    if (donusumDevamRef.current) { showToast("Bir dönüşüm sürüyor; bitmesini bekleyin"); return; }
    const imza = teklifImzasi(t.id);
    if (!imza) { showToast("Teklifin sunucu imzası okunamadı; listeyi yenileyip tekrar deneyin"); return; }
    const guncelSiparisler = siparislerGuncelRef.current || siparisler;
    const sipNo = sonrakiSiparisNo(guncelSiparisler, "SAT-", cop);
    const sipId = uid("sip");
    const kalemIdleri = (t.kalemler || []).filter((k) => (Number(k.miktar) || 0) > 0).map(() => uid("kalem"));
    donusumDevamRef.current = true;
    try {
      const r = await supabaseIstek("rpc/teklif_siparise_cevir", { method: "POST", body: JSON.stringify({ p: {
        teklif_id: t.id, imza, siparis_id: sipId, siparis_no: sipNo, kalem_idler: kalemIdleri,
        tarih: bugunYerel(), olusturuldu: new Date().toISOString() } }) });
      teklifImzalariniBirlestir({ [t.id]: r && r.imza });
      await bulutDegisikligiUygula(["teklifler", "siparisler"]);
      // İZ: dönüşümün günlük satırı SUNUCUDA, işlemle aynı işlemde ve doğrulanmış kullanıcı kimliğiyle yazılır (M7b4). Burada ayrıca
      // gunlukYaz çağrılmaz (çift satır olurdu) ve `olusturan` gönderilmez: istemcinin adı güvenilir değildir.
      showToast(`${t.teklifNo} → ${(r && r.siparis_no) || sipNo} siparişi açıldı${r && r.tekrar ? " (daha önce açılmıştı)" : ""}`);
      setSiparisHedefId((r && r.siparis_id) || sipId);
      setTab("siparis");
    } catch (e) {
      const kod = String((e && (e.kod || e.code)) || ""); const metin = String((e && e.message) || e);
      if (/KR169/.test(kod + metin)) { try { await bulutDegisikligiUygula(["teklifler"]); } catch (x) { /* yenileme olmadı: ileti yeter */ } showToast("Teklif siz okuduktan sonra değişti; liste yenilendi. Kontrol edip yeniden dönüştürün. Hiçbir şey değişmedi." ); }
      else if (/KR170/.test(kod + metin)) showToast("Teklif kaleminin fiyatı eksik ya da geçersiz; fiyatsız sipariş oluşturulmaz. Teklifi fiyat görebilen biri düzeltmeli. Hiçbir şey değişmedi.");
      else if (/KR171/.test(kod + metin)) { try { await bulutDegisikligiUygula(["teklifler", "siparisler"]); } catch (x) { /* */ } showToast(`Dönüştürülemedi: ${metin.slice(0, 200)}`); }
      else showToast(`Dönüştürülemedi: ${metin.slice(0, 160)}. Hiçbir şey değişmedi ya da yeniden deneyebilirsiniz; sunucu aynı kimlikle ikinci sipariş kurmaz.`);
    } finally { donusumDevamRef.current = false; }
  }, [siparisler, cop, showToast, bulutDegisikligiUygula, gunlukYaz]);
  const teklifiSipariseDonustur = useCallback((teklifId) => {
    const t = (teklifRef.current || []).find((x) => x.id === teklifId);
    if (!t) { showToast("Teklif bulunamadı"); return; }
    if (t.durum === "Siparişe dönüştü") { showToast(`${t.teklifNo} zaten siparişe dönüştü`); return; }
    if (maskeliOkumaKullaniliyorMu("teklifler")) { sunucudanSipariseDonustur(t); return; }
    const guncelSiparisler = siparislerGuncelRef.current || siparisler;
    const siparis = teklifiSipariseCevir(t, { siparisler: guncelSiparisler, cop, simdi: new Date().toISOString(), bugun: bugunYerel() });
    if (siparis.hata) { showToast(siparis.hata); return; }   // gizli fiyatlı kalem: dönüştürülmez (326, E-4)
    if (!siparis.kalemler.length) { showToast("Teklifte miktarlı kalem yok"); return; }
    saveSiparisler([siparis, ...guncelSiparisler]);
    saveTeklifler((teklifRef.current || []).map((x) => (x.id === teklifId
      ? { ...x, durum: "Siparişe dönüştü", siparisId: siparis.id, siparisNo: siparis.siparisNo, durumZamani: new Date().toISOString() } : x)));
    gunlukYaz(`Teklif siparişe dönüştü: ${t.teklifNo} → ${siparis.siparisNo}`, "siparis", { teklifId, siparisId: siparis.id, kalem: siparis.kalemler.length });
    showToast(`${t.teklifNo} → ${siparis.siparisNo} siparişi açıldı`);
    setSiparisHedefId(siparis.id);
    setTab("siparis");
  }, [siparisler, cop, saveSiparisler, saveTeklifler, showToast, sunucudanSipariseDonustur]);

  const karsilananTuretmeRef = useRef(false);
  useEffect(() => {
    // KARŞILANANIN TEK YAZARI SUNUCU (v1.742.3 — R1b, kontrol raporu 31 Ekim): fiş sistemi açıkken karşılanan yalnız sunucunun atomik
    // işlemleriyle değişir (fis_kes / fis_iptal → fis_kalem_artis). Bu efekt karşılananı YEREL stok hareketlerinden hesaplayıp mutlak
    // yazıyordu: siparişleri yenilenmiş ama stoğu henüz yenilenmemiş bir cihaz, sunucunun doğru değerini ezdi (yerel sınama: 10 → 5).
    // Karar sunucunun GERÇEK yapılandırmasından: `fisKesYolu()` = stk_ayar'da fiş defteri kurulu (fis_aktif sütunu) + bütün v2
    // modülleri etkin + bulut açık (045 v2AyarlariniOku). Ayar henüz OKUNAMADIYSA da yazılmaz: o anda yazılan değer bekleyen
    // deftere düşer ve ayar okununca eski yoldan gönderilirdi. Fiş sistemi yoksa (bulutsuz ya da v2 kurulmamış) bugünkü davranış.
    // Hesap fonksiyonu (013 siparisKarsilananlariHesapla) denetim için yerinde duruyor; yalnız bu otomatik yazma kapalı.
    if (fisKesYolu() || (supabaseAcikMi() && v2AyarBilinmiyorMu())) return;
    const yeni = siparisKarsilananlariHesapla(siparisler, stok);
    if (yeni === siparisler) return;
    // Düzeltme KALICI olarak da yazılıyor: yalnız bellekte düzeltmek, diskte hayalet sayacı
    // bırakmak demekti — başka bir cihaz eski değeri okumaya devam ederdi.
    karsilananTuretmeRef.current = true;
    saveSiparisler(yeni);
  }, [stok, siparisler, saveSiparisler]);

  // Kur güncelleme, önce SADECE Muhasebe modülünün içindeydi. Kur artık her ekranın başlığında
  // görüneceği için (sipariş girerken, maliyet bakarken de gerekli), çekme mantığı uygulama
  // seviyesine taşındı; Muhasebe modülü de aynı fonksiyonu prop olarak kullanır — iki ayrı kopya
  // tutmak, birinin güncellenip diğerinin unutulmasına açık kapı bırakırdı.
  const [kurYukleniyorGlobal, setKurYukleniyorGlobal] = useState(false);

  // Kurları kaydeden ortak yol — hem otomatik çekim hem elle giriş buradan geçer, böylece kaynak
  // (TCMB / proxy / elle) ve zaman damgası HER ZAMAN birlikte yazılır. Kaynağı saklamak önemli:
  // elle girilmiş bir kurla resmî TCMB kurunu ekranda ayırt edememek, fatura/maliyet tarafında
  // sessiz bir güven sorunu yaratır.
  // Kur değişiklikleri GEÇMİŞE yazılır. Sebebi muhasebe: geçmiş bir faturanın hangi kurla
  // hesaplandığını sonradan açıklamak gerekebiliyor. Yalnızca "son kur" tutulursa, üç ay önce
  // girilmiş dövizli bir siparişin neden o tutara denk geldiği kanıtlanamaz.
  // `kurTarihi`: kurun AİT OLDUĞU gün (TCMB'nin XML'inde yazan tarih). Verilmezse kayıt anı
  // kullanılıyor.
  //
  // İkisi aynı şey değil: TCMB kuru günde bir açıklar, hafta sonu ve tatillerde son iş gününün
  // kurunu döner. Kayıt anını yazsaydık pazar günü çekilen cuma kuru "bugün alındı" görünür ve
  // bayatlık uyarısı hiç çalışmazdı — oysa o kur gerçekten iki günlük.
  const kurlariKaydet = useCallback((usd, eur, kaynak, kurTarihi) => {
    setMuhasebe((prev) => {
      const onceki = prev.kurlar || {};
      const zaman = kurTarihi || new Date().toISOString();
      // Yalnızca DEĞER DEĞİŞTİYSE geçmişe yazılır; aynı kuru tekrar kaydetmek geçmişi
      // anlamsız tekrarlarla doldururdu.
      const degistiMi = onceki.USD !== usd || onceki.EUR !== eur;
      const gecmis = degistiMi
        ? [{
            id: uid("kur"), tarih: zaman, USD: usd, EUR: eur, kaynak: kaynak || "Elle",
            oncekiUSD: onceki.USD ?? null, oncekiEUR: onceki.EUR ?? null,
          }, ...(prev.kurGecmisi || [])].slice(0, 500)
        : (prev.kurGecmisi || []);
      const next = { ...prev, kurlar: { USD: usd, EUR: eur, tarih: zaman, kaynak }, kurGecmisi: gecmis };
      yazimiIzle(tekilYaz("muhasebe:data", "muhasebe", next), "Muhasebe", next);
      return next;
    });
  }, []);

  // TCMB'nin XML akışı `Access-Control-Allow-Origin` başlığı GÖNDERMEZ. Bu, TCMB sunucusunun bir
  // tercihidir — tarayıcıdan doğrudan `fetch` etmek istemci tarafında ne yaparsak yapalım
  // engellenir; kodla çözülebilecek bir hata değildir. Bu yüzden üç katmanlı ilerliyoruz:
  //   1) Doğrudan TCMB — masaüstü/uygulama kabuğu gibi CORS uygulanmayan ortamlarda çalışır.
  //   2) Genel CORS proxy'leri — isteği sunucu tarafında yapıp yanıtı CORS başlığıyla döner.
  //      RESMİ TCMB verisi korunur (kur başka bir kaynaktan üretilmez), sadece taşıyıcı değişir.
  //      Üçüncü taraf servislerdir: yavaşlayabilir veya kapanabilir, bu yüzden zorunlu değiller.
  //   3) Elle giriş — internet/proxy hiç çalışmasa bile kullanıcı kuru başlıktaki rozetten girer.
  const kurlariCek = useCallback(async (sessiz) => {
    setKurYukleniyorGlobal(true);
    // Zincir uzun (birkaç saniye sürebilir) — kullanıcı elle tetiklediyse hemen bir işaret görmeli,
    // yoksa "tepki vermiyor" izlenimi doğar.
    if (!sessiz) showToast("Kur alınıyor…");

    // Ayrıştırma iki aşamalı: önce düzgün XML olarak denenir; bazı aracılar yanıtı HTML'e sarar ya
    // da kaçış karakterleriyle bozar, o durumda ham metin üzerinde desen araması yapılır. Tek bir
    // ayrıştırıcıya bağlı kalmak, aracı zincirinin yarısını boşa harcardı.
    // Kaynaklar sayıyı farklı biçimlerde döner: TCMB "48.0788" (nokta ondalık), Harem "48,0788"
    // (virgül ondalık, binlik nokta olabilir). Körü körüne nokta silmek "48.0788"i 480788 yapardı —
    // bu yüzden ondalık ayıracı, virgülün VARLIĞINA göre belirlenir.
    const sayiyaCevir = (ham) => {
      if (typeof ham === "number") return ham > 0 ? ham : null;
      if (ham == null) return null;
      const s = String(ham).trim();
      if (!s) return null;
      const v = s.includes(",") ? parseFloat(s.replace(/\./g, "").replace(",", ".")) : parseFloat(s);
      return v > 0 ? v : null;
    };

    const kurlariAyristir = (metin) => {
      if (!metin || metin.length < 50) return null;
      const xml = new DOMParser().parseFromString(metin, "text/xml");
      if (xml.getElementsByTagName("parsererror").length === 0) {
        const birimler = Array.from(xml.getElementsByTagName("Currency"));
        const oku = (kod) => {
          const d = birimler.find((b) => b.getAttribute("CurrencyCode") === kod);
          const alan = d && (d.getElementsByTagName("ForexSelling")[0] || d.getElementsByTagName("BanknoteSelling")[0]);
          const v = alan ? parseFloat(alan.textContent) : null;
          return v > 0 ? v : null;
        };
        const USD = oku("USD"), EUR = oku("EUR");
        if (USD && EUR) return { USD, EUR };
      }
      // Ham metin üzerinden: <Currency ... CurrencyCode="USD"> ... <ForexSelling>48,07</ForexSelling>
      const desenle = (kod) => {
        const blok = new RegExp(`CurrencyCode=["\\\\]*"?${kod}[\\s\\S]{0,600}?<ForexSelling>([\\d.,]+)<`, "i").exec(metin);
        if (!blok) return null;
        return sayiyaCevir(blok[1]);
      };
      const USD = desenle("USD"), EUR = desenle("EUR");
      return USD && EUR ? { USD, EUR } : null;
    };

    // ---- 0. KAYNAK: KENDİ ARACIMIZ (Supabase Edge Function) ----
    // Halka açık aracılar (allorigins, codetabs…) sık çöküyor, hız sınırına takılıyor ve ne zaman
    // çalışacağı belli olmuyor. Kendi fonksiyonumuz aynı işi yapar ama bize ait: TCMB'den XML'i
    // alır, ayrıştırır, CORS başlığıyla iki sayı döner. Veri yine RESMİ TCMB verisidir.
    //
    // Fonksiyon kurulmamışsa (404) sessizce sıradaki kaynağa geçilir — zorunlu değil, hızlandırıcı.
    // KUR FONKSİYONUNUN NEDEN ÇALIŞMADIĞI KAYDEDİLİYOR.
    //
    // Önceden bütün başarısızlıklar sessizce yutuluyordu: fonksiyon kurulu değil mi, adı mı yanlış,
    // JWT doğrulaması mı reddediyor, TCMB mi cevap vermiyor — hepsi aynı "Kur alınamadı" mesajına
    // çıkıyordu. Kullanıcı hangisini düzelteceğini bilemiyordu (7 Eylül: fonksiyon kuruldu ama
    // yine çekmedi, sebebi ancak elle denenerek bulunabildi).
    let fonksiyonTeshis = null;

    // ZAMAN AŞIMLI FETCH — zincirin HER adımı için.
    //
    // Kullanıcı (7 Eylül): "Kur alınıyor diyor ama hata da vermiyor." Sebep: son iki adımda
    // (Frankfurter ve model araması) zaman aşımı YOKTU. İndirilen HTML dosyasında dış isteklere
    // yanıt hiç gelmeyebiliyor; `await fetch(...)` süresiz askıda kalıyor, zincir ilerlemiyor ve
    // "Kur alınıyor…" bildirimi son söz oluyordu — ne sonuç ne hata.
    //
    // Sessiz bekleme, hatanın en kötü biçimi: kullanıcı çalıştığını sanıp bekliyor.
    const zamanAsimliGetir = async (url, secenekler = {}, sure = 8000) => {
      const kontrol = new AbortController();
      const sayac = setTimeout(() => kontrol.abort(), sure);
      try {
        return await fetch(url, { ...secenekler, signal: kontrol.signal });
      } finally {
        clearTimeout(sayac);
      }
    };
    if (supabaseAcikMi()) {
      try {
        const kontrol = new AbortController();
        // 8 SANİYE YETMİYORDU: fonksiyon TCMB'yi bekliyor (kendi sınırı 10 sn) ve biz ondan ÖNCE
        // vazgeçiyorduk — yani fonksiyon cevabını yetiştiremeden kesiyorduk ve ekranda hep
        // "ulaşılamadı" yazıyordu (kullanıcı bildirdi, 7 Eylül). Bekleme süresi fonksiyonun kendi
        // süresinden UZUN olmalı, yoksa fonksiyonun ürettiği gerçek teşhis hiç görünmez.
        const zamanAsimi = setTimeout(() => kontrol.abort(), 15000);
        // Authorization başlığı GÖNDERİLMİYOR: yeni tip anahtarlar (sb_publishable_…) JWT değildir
        // ve Edge Function'ın JWT doğrulaması bunları reddeder. Fonksiyon herkese açık kurulur
        // (Verify JWT kapalı) — taşıdığı veri zaten herkese açık TCMB kurudur.
        const res = await fetch(`${SUPABASE_URL}/functions/v1/kur`, {
          headers: { apikey: SUPABASE_ANAHTAR },
          signal: kontrol.signal,
        });
        clearTimeout(zamanAsimi);
        if (!res.ok) {
          // Durum koduna göre NE YAPILACAĞI söyleniyor; kod numarası tek başına bir şey anlatmıyor.
          // Fonksiyonun KENDİ hata metni varsa o gösteriliyor: "TCMB 6 saniyede yanıt vermedi"
          // gibi bir cümle, çıplak durum kodundan çok daha kullanışlı.
          let govde = null;
          try { govde = (await res.clone().json()).hata || null; } catch (e2) { /* JSON değilse boş ver */ }
          fonksiyonTeshis =
            res.status === 404 ? "Supabase'de 'kur' fonksiyonu bulunamadı — adı tam olarak 'kur' olmalı"
            : (res.status === 401 || res.status === 403) ? "Supabase 'kur' fonksiyonu yetki istedi — fonksiyon ayarlarından 'Verify JWT' seçeneğini KAPATIN"
            : govde ? `Supabase 'kur' fonksiyonu: ${govde}`
            : `Supabase 'kur' fonksiyonu ${res.status} döndü`;
        }
        if (res.ok) {
          const d = await res.json();
          if (d && d.USD > 0 && d.EUR > 0) {
            // TCMB'nin kendi tarihi ("02.09.2026" biçiminde) ISO'ya çevriliyor; ayrıştırılamazsa
            // kayıt anına düşülüyor.
            const parca = String(d.tarih || "").match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
            const tcmbTarihi = parca ? new Date(`${parca[3]}-${parca[2]}-${parca[1]}T12:00:00`).toISOString() : null;
            kurlariKaydet(d.USD, d.EUR, "TCMB", tcmbTarihi);
            showToast(
              `TCMB kurları güncellendi — USD: ${d.USD.toFixed(4)} ₺, EUR: ${d.EUR.toFixed(4)} ₺` +
              (d.tarih ? ` (${d.tarih})` : "")
            );
            setKurYukleniyorGlobal(false);
            return true;
          }
          // 200 döndü ama içinde USD/EUR yok: fonksiyon çalışıyor, TCMB tarafı sorunlu.
          fonksiyonTeshis = "Supabase 'kur' fonksiyonu çalıştı ama TCMB'den kur okuyamadı";
        }
      } catch (e) {
        // Ağ hatası ya da zaman aşımı: fonksiyon adresi hiç yanıt vermedi.
        if (!fonksiyonTeshis) fonksiyonTeshis = "Supabase 'kur' fonksiyonuna ulaşılamadı (ağ ya da zaman aşımı)";
        // Kurulu değil ya da ulaşılamadı — aşağıdaki zincir devam etsin.
      }
    }

    const TCMB = "https://www.tcmb.gov.tr/kurlar/today.xml";
    const enc = encodeURIComponent(TCMB);
    // Sıra bilinçli: önce doğrudan (en doğru ve en hızlı), sonra aracılar. Hepsi AYNI resmî TCMB
    // verisini taşır; aracı sadece CORS başlığını ekleyen bir postacıdır, kuru kendisi üretmez.
    const denemeler = [
      { ad: "TCMB", url: TCMB },
      { ad: "TCMB", url: `https://api.allorigins.win/raw?url=${enc}` },
      { ad: "TCMB", url: `https://api.codetabs.com/v1/proxy?quest=${enc}` },
      { ad: "TCMB", url: `https://corsproxy.io/?url=${enc}` },
      { ad: "TCMB", url: `https://thingproxy.freeboard.io/fetch/${TCMB}` },
    ];

    for (const deneme of denemeler) {
      try {
        // Takılan bir aracı, sıradakine geçişi süresiz geciktirmesin diye her denemeye zaman sınırı.
        const kontrol = new AbortController();
        const zamanAsimi = setTimeout(() => kontrol.abort(), 8000);
        const res = await fetch(deneme.url, { signal: kontrol.signal });
        clearTimeout(zamanAsimi);
        if (!res.ok) continue;
        const kurlar = kurlariAyristir(await res.text());
        if (!kurlar) continue;
        kurlariKaydet(kurlar.USD, kurlar.EUR, deneme.ad);
        showToast(`TCMB kurları güncellendi — USD: ${kurlar.USD.toFixed(4)} ₺, EUR: ${kurlar.EUR.toFixed(4)} ₺`);
        setKurYukleniyorGlobal(false);
        return true;
      } catch (e) {
        // Sıradaki kaynağa geç — her başarısız denemeyi ayrı ayrı bildirmek kullanıcıyı yorardı.
      }
    }

    // ---- 2. KAYNAK: HAREM DÖVİZ ----
    // TCMB'ye hiçbir yoldan ulaşılamadığında devreye girer. Harem'in canlı piyasa akışı JSON döner ve
    // USDTRY/EURTRY için alış-satış içerir; biz SATIŞ tarafını alırız (TCMB tarafında da satış kurunu
    // kullandığımız için tutarlı kalır). Bu bir PİYASA kurudur, TCMB'nin resmî kuru değildir — kaynak
    // adı ayrı kaydedilir ve rozette farklı görünür, çünkü resmî kayıt gerektiren yerlerde aradaki
    // fark önemlidir. Harem uç noktası da CORS göndermeyebilir; bu yüzden aynı aracı zinciri kullanılır.
    const haremAyristir = (metin) => {
      let d;
      try { d = JSON.parse(metin); } catch (e) { return null; }
      // Yanıt bazen doğrudan, bazen { data: {...} } sarmalı içinde gelir.
      const kok = (d && d.data) || d;
      if (!kok || typeof kok !== "object") return null;
      const al = (...adaylar) => {
        for (const ad of adaylar) {
          const x = kok[ad];
          if (!x) continue;
          const v = sayiyaCevir(typeof x === "object" ? (x.satis != null ? x.satis : x.alis) : x);
          if (v) return v;
        }
        return null;
      };
      const USD = al("USDTRY", "USD", "USDTRY_SATIS");
      const EUR = al("EURTRY", "EUR", "EURTRY_SATIS");
      return USD && EUR ? { USD, EUR } : null;
    };

    const HAREM = "https://canlipiyasalar.haremaltin.com/tmp/altin.json?dil_kodu=tr";
    const haremEnc = encodeURIComponent(HAREM);
    const haremDenemeleri = [
      HAREM,
      `https://api.allorigins.win/raw?url=${haremEnc}`,
      `https://api.codetabs.com/v1/proxy?quest=${haremEnc}`,
      `https://corsproxy.io/?url=${haremEnc}`,
    ];

    for (const url of haremDenemeleri) {
      try {
        const kontrol = new AbortController();
        const zamanAsimi = setTimeout(() => kontrol.abort(), 8000);
        const res = await fetch(url, { signal: kontrol.signal });
        clearTimeout(zamanAsimi);
        if (!res.ok) continue;
        const kurlar = haremAyristir(await res.text());
        if (!kurlar) continue;
        kurlariKaydet(kurlar.USD, kurlar.EUR, "Harem");
        showToast(`TCMB'ye ulaşılamadı — Harem Döviz kuru alındı (piyasa kuru): USD ${kurlar.USD.toFixed(4)} ₺, EUR ${kurlar.EUR.toFixed(4)} ₺`);
        setKurYukleniyorGlobal(false);
        return true;
      } catch (e) { /* sıradakine geç */ }
    }

    // SON ÇARE: TCMB'ye hiçbir yoldan ulaşılamadıysa, CORS'a açık bir piyasa kuru servisi denenir.
    // Bu kur TCMB'nin RESMÎ satış kuru DEĞİLDİR (birkaç binde fark eder) — bu yüzden ayrı bir kaynak
    // adıyla kaydedilir ve rozette farklı görünür. Muhasebe kaydı için elle doğrulanmalıdır.
    try {
      const res = await zamanAsimliGetir("https://api.frankfurter.app/latest?from=TRY&to=USD,EUR", {}, 8000);
      if (res.ok) {
        const d = await res.json();
        const usd = d && d.rates && d.rates.USD ? 1 / d.rates.USD : null;
        const eur = d && d.rates && d.rates.EUR ? 1 / d.rates.EUR : null;
        if (usd > 0 && eur > 0) {
          kurlariKaydet(Math.round(usd * 10000) / 10000, Math.round(eur * 10000) / 10000, "Piyasa");
          showToast(`⚠ TCMB'ye ulaşılamadı — piyasa kuru alındı (resmî kur değil): USD ${usd.toFixed(4)} ₺, EUR ${eur.toFixed(4)} ₺`);
          setKurYukleniyorGlobal(false);
          return true;
        }
      }
    } catch (e) { /* yoksay */ }

    // ---- SON KAYNAK: model üzerinden web araması ----
    // Bu uygulama bir Claude artifact'i olarak çalışıyor (verileri window.storage'da tutuyor). Bu
    // ortamda dış alan adlarına yapılan fetch istekleri güvenlik politikasıyla engellenebilir —
    // yukarıdaki TÜM kaynaklar (TCMB, aracılar, Harem) o zaman daha ağa çıkmadan başarısız olur.
    // Ancak Anthropic API'sine erişim açıktır ve web arama aracını kullanabilir. Yani kuru, modele
    // aratarak alabiliriz. Yavaştır (birkaç saniye) ve bu yüzden EN SONA konur, ama diğer her yol
    // kapalıyken çalışan tek otomatik yöntemdir.
    try {
      // Model araması doğası gereği yavaş (web araması yapıyor): 25 saniye. Ama SINIRSIZ değil —
      // bu adım askıda kalırsa kullanıcı hiçbir zaman cevap alamıyordu.
      const res = await zamanAsimliGetir("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content:
              "TCMB (Türkiye Cumhuriyet Merkez Bankası) günlük döviz SATIŞ kurunu web'de ara: " +
              "1 USD kaç TL ve 1 EUR kaç TL. Sadece şu JSON'u döndür, başka hiçbir şey yazma, " +
              "markdown kod bloğu da kullanma: " +
              '{"USD": 48.0788, "EUR": 56.0948, "kaynak": "TCMB", "tarih": "2026-08-25"}',
          }],
          tools: [{ type: "web_search_20250305", name: "web_search" }],
        }),
      }, 25000);
      if (res.ok) {
        const veri = await res.json();
        const metin = (veri.content || []).map((x) => (x.type === "text" ? x.text : "")).filter(Boolean).join("\n");
        const temiz = metin.replace(/```json|```/g, "").trim();
        // Model araç kullanırken açıklama da yazabilir — metnin içindeki İLK JSON nesnesini ayıklıyoruz.
        const eslesme = /\{[\s\S]*?\}/.exec(temiz);
        if (eslesme) {
          const d = JSON.parse(eslesme[0]);
          const usd = sayiyaCevir(d.USD), eur = sayiyaCevir(d.EUR);
          // Akla yatkınlık kontrolü: model yanlış bir sayı üretirse sessizce kabul etmeyelim.
          // (Bu aralık, kurun makul sınırlarını çok geniş tutar; amaç saçma değerleri elemektir.)
          if (usd && eur && usd > 1 && usd < 10000 && eur > 1 && eur < 10000) {
            kurlariKaydet(Math.round(usd * 10000) / 10000, Math.round(eur * 10000) / 10000, "Web");
            showToast(`Kur web aramasıyla alındı (doğrulayın) — USD ${usd.toFixed(4)} ₺, EUR ${eur.toFixed(4)} ₺`);
            setKurYukleniyorGlobal(false);
            return true;
          }
        }
      }
    } catch (e) {
      // Zaman aşımı burada da yutulmamalı: bu SON adım, sonrasında kullanıcıya söylenecek tek şey
      // aşağıdaki mesaj. Sebebi ona ekliyoruz.
      if (!fonksiyonTeshis) {
        fonksiyonTeshis = e && e.name === "AbortError"
          ? "hiçbir kaynak zamanında yanıt vermedi"
          : "hiçbir kaynağa ulaşılamadı";
      }
    }

    setKurYukleniyorGlobal(false);
    // Mesaj, kullanıcıya YAPABİLECEĞİ şeyi söylemeli. "Alınamadı" tek başına çaresizlik bildirir;
    // kendi aracımız kurulu değilse asıl çözüm odur.
    if (!sessiz) {
      // TEŞHİS VARSA ONU SÖYLE. Genel "alınamadı" mesajı, sorunu düzeltebilecek tek bilgiyi
      // (fonksiyon mu yok, yetki mi kapalı, TCMB mi cevapsız) gizliyordu.
      showToast(
        fonksiyonTeshis
          ? `Kur alınamadı — ${fonksiyonTeshis}`
          : (supabaseAcikMi()
            ? "Kur alınamadı — Supabase'de 'kur' fonksiyonu kuruluysa yeniden deneyin, yoksa rozetteki kalem ikonundan elle girin"
            : "Kur alınamadı — rozetteki kalem ikonundan elle girebilirsiniz")
      );
    }
    // Teşhis konsola da yazılıyor: bildirim birkaç saniyede kayboluyor, sorun giderirken
    // geriye dönüp bakılabilmeli.
    if (fonksiyonTeshis) console.warn("Kur fonksiyonu:", fonksiyonTeshis);
    return false;
  }, [showToast, kurlariKaydet]);

  // OTOMATİK ÇEKİM — kullanıcı hiç tıklamadan. Uygulama açıldığında kur yoksa ya da bugün
  // güncellenmemişse bir kez denenir. Bir kez: her render'da tekrar denemek, aracılar yavaşken
  // uygulamayı boğar ve başarısızlıkta sonsuz döngüye girerdi. Sessiz modda başarısızlık için
  // uyarı çıkarılmaz — açılışta karşılaşılan bir hata mesajı, kullanıcının yapabileceği bir şey
  // yokken sadece gürültüdür; rozetteki "Kur girilmedi" işareti zaten durumu anlatır.
  const kurOtomatikDenendi = useRef(false);
  useEffect(() => {
    if (loading || kurOtomatikDenendi.current) return;
    const k = muhasebe.kurlar || {};
    const bugun = new Date().toDateString();
    const guncelMi = k.USD && k.EUR && k.tarih && new Date(k.tarih).toDateString() === bugun;
    if (guncelMi) { kurOtomatikDenendi.current = true; return; }
    kurOtomatikDenendi.current = true;
    kurlariCek(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // ---------------------------------------------------------------------------------------------
  // ÇÖP KUTUSU
  //
  // Silme işlemleri artık kaydı yok etmiyor; tam kopyasını buraya taşıyor. Bu hem denetim kaydı
  // (kim, ne zaman, neyi sildi) hem de geri dönüş imkânı sağlıyor.
  //
  // DÜRÜST OLUNMASI GEREKEN SINIR: geri yükleme, kaydın KENDİSİNİ geri getirir; silme sırasında
  // yapılmış YAN ETKİLERİ geri almaz. Bir sipariş silinirken stok hareketleri de geri sarılmıştı;
  // siparişi geri yüklemek o stok hareketlerini yeniden oluşturmaz. Bu yüzden yan etkisi olan
  // türler `yanEtkiliMi: true` işaretlenir ve kullanıcı geri yüklemeden ÖNCE açıkça uyarılır.
  // Sessizce "geri yüklendi" demek, tutarsız bir veriyi doğruymuş gibi göstermek olurdu.
  // ---------------------------------------------------------------------------------------------
  // `secenek.zarf` (v1.729.0): kasa tahsilat / ödemesi cari satırıyla tek sunucu işleminde (205, 040 `yazmaZarfi`).
  const saveMuhasebe = useCallback(async (nextHam, secenek) => {
    const next = yeniTanimAdlari(guncelDurumRef.current && guncelDurumRef.current.muhasebe, nextHam, { yalnizKullanici: true });   // v1.744.81: yeni hesap / kalem adları
    setMuhasebe(next);
    try {
      await tekilYaz("muhasebe:data", "muhasebe", next, secenek || {});
    } catch (e) {
      kaydetmeHatasiBildir(e, "Muhasebe", next);
    }
  }, [showToast, kaydetmeHatasiBildir]);

  // TÜM verileri (stok, sipariş, üretim, cari, tanımlar) kalıcı olarak siler ve varsayılana döner.
  const veritabaniSifirla = useCallback(async () => {
    if (eskiYolD1Kapali()) { showToast("Yeni stok modeli açık: veritabanı sıfırlama kullanılmaz (yalnız eski tabloları boşaltırdı). Hiçbir şey silinmedi."); return; }   // E-8 (943), 135 ile aynı kural
    // Sıfırlama uygulamadaki EN AĞIR SONUÇLU işlem.
    //
    // SIRA ÖNEMLİ: önce günlük boşaltılır, SONRA sıfırlama kaydı yazılır. Ters sırada kayıt da
    // silinirdi. "Her şeyi sıfırla" sözü günlüğü de kapsıyor — ama tamamen boş bir günlük,
    // aylar sonra "burada ne oldu" sorusunu cevapsız bırakır. Bu yüzden günlük boşalır ama boş
    // kalmaz: ilk satırı kimin, ne zaman, kaç kaydı sildiğidir.
    //
    // MALİ GİZLİLİK KAPISI (7-0a tamamlama, 036 `tamTabloYoluEngeli`): gizlilik etkinken (sunucu bu oturumda gizli alan bildirdi)
    // sıfırlama kapalı — günlük boşaltılmadan, hiçbir şey silinmeden durur. Sunucu tarafı kapanış 7-0b önkoşulu (239).
    { const engel = tamTabloYoluEngeli("sifirlama", stok, cariler, uretim, tanimlar);
      if (engel) { showToast(engel.message); gunlukYaz("Veritabanı sıfırlama reddedildi (KR165, mali gizlilik)", "guvenlik", {}); return; } }
    // Sayılar silmeden ÖNCE okunuyor; sonra okunsaydı hepsi sıfır yazardı.
    const sifirlananSayilar = {
      urun: (stok || []).length, cari: (cariler || []).length,
      siparis: (siparisler || []).length, uretim: (uretim || []).length,
      cop: (cop || []).length,
    };
    try {
      await gunlukBosalt();
    } catch (e) {
      // Günlük silinemezse sıfırlama yine de sürer: eski kayıtların kalması, verinin
      // silinmemesinden iyidir. gunluk-silme.sql çalıştırılmamış olabilir.
      console.warn("Günlük boşaltılamadı (sıfırlama devam ediyor):", e && e.message);
    }
    gunlukYaz("VERİTABANI SIFIRLANDI", "veri", sifirlananSayilar);

    // SIFIRLAMA GERÇEKTEN SIFIRLAR: tanımlar da tamamen boşalır.
    //
    // Önceden birimler, özel kod etiketleri ve firma logosu varsayılan değerlerle geri geliyordu.
    // "Sıfırladım" diyen kullanıcı, temiz bir kurulum bekliyor; geri gelen değerler hem şaşırtıyor
    // hem de "acaba başka ne kaldı" şüphesi doğuruyordu.
    //
    // Özel kod ETİKETLERİ boş bırakılmıyor ama: alan başlıksız kalırsa ekranda beş adsız kutu
    // görünür. Boş dizi verilip bölüm hiç gösterilmiyor.
    const varsayilanTanimlar = {
      renkler: [], bedenler: [], birimler: [], prosesler: [], asortiler: [],
      ozelKodAlanlari: [], renkKombinasyonlari: [], hammaddeTipleri: [], mamulTipleri: [],
      araProsesler: [], fiyatGruplari: [], fireSebepleri: [], kullanicilar: [],
      firmaBilgileri: { logo: "", unvan: "", telefon: "", adres: "", email: "", website: "", vergiNo: "" },
      girisAktifMi: false,
    };
    setStok([]);
    setSiparisler([]);
    setUretim([]);
    setCariler([]);
    setTanimlar(varsayilanTanimlar);
    // Çöp kutusu da temizlenir: aksi halde "her şeyi sıfırladım" denen bir kurulumda, silinen
    // kayıtların TAM KOPYALARI çöpte durmaya devam ederdi — sıfırlama sözünü tutmayan bir davranış.
    setCop([]);

    setStokRezervasyonlari([]);
    setOnaylar([]);

    // Depolama isteklerini PARALEL değil SIRALI (birer birer) gönderiyoruz — aynı anda çok
    // istek atmak bazı durumlarda hız sınırına takılıp hataya yol açabiliyor. Her biri ayrıca
    // bir kere başarısız olursa tekrar deneniyor.
    //
    // tabloYaz/tekilYaz KULLANILIYOR, guvenliYaz DEĞİL: doğrudan yazmak veri katmanını atlıyordu
    // ve BULUT EL DEĞMEDEN KALIYORDU. "Veritabanı sıfırlandı" denip Supabase'de her şeyin durması,
    // sıfırlama sözünü tutmayan bir davranıştı — üstelik uygulama yeniden açıldığında veriler
    // buluttan geri geliyordu.
    const yazilacaklar = [
      ["stok:items", "urunler", []],
      ["siparis:data", "siparisler", []],
      ["uretim:siparisler", "uretim", []],
      ["cari:data", "cariler", []],
      ["stokrez:data", "stok_rezervasyonlari", []],
      ["onaylar:data", "onaylar", []],
      ["cop:data", "cop", []],
    ];
    const basarisizlar = [];
    for (const [key, tablo, deger] of yazilacaklar) {
      let denemeSayisi = 0;
      let basarili = false;
      while (denemeSayisi < 2 && !basarili) {
        try {
          // Sıfırlama bilerek her şeyi siler: toplu silme kilidi (040) bu yazma için açık.
          await tabloYaz(key, tablo, deger, undefined, { topluSilmeIzni: true });
          basarili = true;
        } catch (e) {
          denemeSayisi++;
          if (denemeSayisi < 2) await new Promise((r) => setTimeout(r, 400));
        }
      }
      if (!basarili) basarisizlar.push(key);
    }
    // Tanımlar tek satırlık tablo — ayrı yol.
    try { await tekilYaz("tanimlar:data", "tanimlar", varsayilanTanimlar, { birlestirme: false }); }
    catch (e) { basarisizlar.push("tanimlar:data"); }

    if (basarisizlar.length === 0) {
      showToast(supabaseAcikMi()
        ? "Veritabanı sıfırlandı — bulut ve bu bilgisayar temizlendi"
        : "Veritabanı sıfırlandı");
    } else {
      showToast(`Şunlar sıfırlanamadı: ${basarisizlar.join(", ")} — lütfen tekrar deneyin`);
    }
  }, [showToast, stok, cariler, siparisler, uretim, cop, tanimlar]);

  // Not: Bireysel işlemlerin her biri (sipariş kaydetme, üretim proses ilerlemesi, cari hareketi vb.)
  // kendi window.storage.set çağrısını zaten yapıyor — yani her işlem anında kaydediliyor, ayrı bir
  // "genel kaydet" adımına gerek yok. Her işlemden sonra sağ altta bir bildirim (showToast) çıkar.


  // Tüm verinin (stok, sipariş, üretim, cari, tanımlar) tam ve kayıpsız bir JSON yedeğini indirir.
  // Bu, geri yükleme için en güvenilir formattır — hiçbir iç içe yapı (varyantlar, hareketler, reçete vb.)
  // kaybolmaz. Claude aboneliği/erişimi değişse bile atölye verilerinin elinizde kalmasını sağlar.
  // ---------------------------------------------------------------------------------------------
  // OTOMATİK YEDEKLEME
  //
  // Elle yedekleme, alınması unutulduğunda hiç yoktur. Bu yüzden günde bir kez, arka planda ve
  // kullanıcıdan bir şey istemeden yedek alınır. Yedekler depolamada AYRI anahtarlarda tutulur
  // (yedek:YYYY-AA-GG) — asıl veri bozulsa bile yedekler ayrı yerde durur.
  //
  // Neden tarayıcıya indirilmiyor: indirme kullanıcı etkileşimi ister ve sekmeyi kesintiye uğratır.
  // Otomatik yedek "sessiz" olmalı. Elle indirme seçeneği zaten var ve yerinde duruyor; ikisi
  // birbirini tamamlar — otomatik olan yakın geçmişi, elle indirilen ise dış kopyayı sağlar.
  // YEDEK SAYISI 7 DEĞİL 3.
  //
  // Yedekler tam bir veri kopyası: bildirilen olayda üç günlük yedek 773 KB tutuyordu ve depo
  // 4,92 MB'de tıkanmıştı. Yedi gün tutmak, tıkanan bir depoda 1,8 MB'a kadar çıkabilirdi.
  // Yedeğin amacı "dün ne vardı"yı kurtarmak; üç gün bunu karşılıyor ve bulut yedeği zaten ayrı.

  const [sonYedekTarihi, setSonYedekTarihi] = useState(null);


  // ---- SUPABASE'E GÖÇ ----
  //
  // Tarayıcı deposundaki mevcut veriyi buluta taşır. TEK SEFERLİK bir işlemdir ama tekrar
  // çalıştırmak zarar vermez: kayıtlar id üzerinden upsert edilir, aynı kayıt iki kez oluşmaz.
  //
  // Gömülü diziler (varyantlar, hareketler, kalemler, atamalar) ayrı tablolara açılır — asıl iş
  // budur. Bunlar ürünün/siparişin içinde kaldığı sürece üç kişi aynı anda çalışamaz.
  // SUPABASE GÖÇÜ VE DEFTER ONARIMI AYRI DOSYADA (19 Eylül, 2. madde, 8. tur): `086-goc.jsx`.
  const { supabaseyeGoc, defterTopluOnar } = useGocVeOnarim({
    cariler, showToast, siparisler, stok, stokRezervasyonlari, tanimlar, uretim, setStok,
    setGocDurumu,
  });

  // HIZLI CARİ YETKİSİ (1.744.975, M19): yeni cari kartı Cari kaydetme ister (kullanıcı, 19 Aralık: "hızlı cari eklemede Cari kaydetme
  // yetkisi istensin"). Sunucu (M19 m19_cari_ekleme_koru) yetkisiz yeni kartı KR040 ile reddeder; burada da açılmaz — reddedilecek kartı
  // ekranda "eklendi" gösterip bekleyen yazmaya koymamak için. Düğme ("+ Yeni tedarikçi tanımla…") yetkisizde hiç gösterilmez (aşağıda
  // onHizliCariEkle verilmez); bu denetim ikinci kapıdır. Aynı unvanlı MEVCUT cariyi seçmek yeni kart değildir, yetki istemez.
  const cariKaydetYetkili = kullaniciYetkisiVar("cari", "kaydetme");
  const hizliCariEkle = useCallback((unvan, tip) => {
    const ad = String(unvan || "").trim();
    if (!ad) return null;
    // Aynı unvanlı cari varsa YENİSİ AÇILMAZ, mevcut olan döner. Aksi halde her yazımda
    // kopya cari birikir ve bakiyeler ikiye bölünür.
    const mevcut = cariler.find(
      (c) => c.unvan.toLocaleLowerCase("tr-TR").trim() === ad.toLocaleLowerCase("tr-TR")
    );
    if (mevcut) { showToast(`"${ad}" zaten kayıtlı — mevcut cari seçildi`); return mevcut.id; }
    if (!cariKaydetYetkili) { showToast("Yeni cari kartı için Cari kaydetme yetkisi gerekir — kart açılmadı"); return null; }

    // Kullanıcı kaydı (v1.744.87, 013): unvan oluşturma anında düzelir. Çağıranlar dönen KİMLİĞİ kullanır, adı değil.
    const cari = kullaniciKaydi({
      id: uid("cari"), unvan: ad, tip: tip || "Tedarikçi",
      telefon: "", vergiNo: "", adres: "", notlar: "", hareketler: [],
      // Yeni müşteride sitede ödeme şekli sorulur (v1.652.0, bkz. 260 cari ekleme).
      ...(tip === "Müşteri" || tip === "Her İkisi" ? { siteOdemeSor: true } : {}),
    }, ["unvan"]);
    saveCariler([cari, ...cariler]);
    showToast(`"${cari.unvan}" ${(tip || "Tedarikçi").toLowerCase()} olarak eklendi`);
    return cari.id;
  }, [cariler, showToast, saveCariler, cariKaydetYetkili]);

  // YEDEKLEME AYRI DOSYADA (19 Eylül, 2. madde): `093-yedekleme.jsx`. Bütün veriyi okuyup bütün
  // state'i yeniden yazan işler orada; App yalnız sonucu kullanıyor.
  const {
    otomatikYedekAl, yedegiUygula, jsonDosyasindanGeriYukle, yedektenGeriYukle, yedekGorunurMu, sahipsizKurtarmaIslemi,
    verileriJsonYedekle, verileriExcelAktar,
  } = useYedekleme({
    loading,
    stok, cariler, siparisler, uretim, muhasebe, tanimlar, gorevler, mesajlar, koliler, faturalar,
    cekGorselleri, showToast,
    setStok, setCariler, setSiparisler, setUretim, setMuhasebe, setTanimlar, setGorevler,
    setMesajlar, setKoliler, setFaturalar, setCekGorselleri, setSonYedekTarihi,
    stokRezervasyonlari, onaylar, fisDefteri, modeller, setStokRezervasyonlari, setOnaylar, setFisDefteri, setModeller,
    teklifler, setTeklifler,
    // 1.744.927: günlük yedeğin sahibi — giriş ekranındayken yok (yedek alınmaz).
    yedekKullanici: girisGerekli ? (girisYapildi ? String(aktifKullanici.id) : null) : "girissiz",
    // 1.744.929: YALNIZ sahipsiz kurtarma kopyasının açık kurtarma işlemi için (kopya Yönetici'ye kendiliğinden açılmaz); girişsiz kurulumda
    // kullanıcı ayrımı yok (seçim).
    yedekYoneticiMi: girisGerekli ? !!(girisYapildi && aktifKullanici.rol === "Yönetici") : true,
  });


  // ÖLÇÜ (BEDEN/BOYUT) ADI DEĞİŞTİRME (kullanıcı, 14 Eylül: "Tanımlarda beden adı düzenleme olsun").
  // Renk adı değiştirmenin (aşağıda) ölçü karşılığı: tanım değişince ADLA eşleşen bütün kayıtlar
  // hizalanmalı — ürün varyantları, reçete satırları, stok hareketleri, sipariş kalemleri, üretim
  // beden dağılımları, koli kalemleri, asorti oranları. Yoksa "41" ile "41 " iki ayrı beden olur ve
  // üretim/stok eşleşmesi kopar. Eşleştirme büyük/küçük harf ve boşluk farkını yok sayar.
  // AD DEĞİŞTİRME (ÖLÇÜ VE RENK) AYRI DOSYADA (19 Eylül, 2. madde, 9. tur): `082-ad-degistir.jsx`.
  const {
    olcuAdDegistir, kullanimdakiOlculer, hammaddeRenkAdDegistir,
    tanimsizOlcuCevir,
  } = useAdDegistirme({
    tanimlar, stok, siparisler, uretim, koliler, stokRezervasyonlari, showToast, setStok, setSiparisler, setUretim, saveTanimlar, saveKoliler,
    setTanimlar, setKoliler, setStokRezervasyonlari, cariler, buluttanTazele: bulutDegisikligiUygula,
  });

  // TANIMLARI KODLU YAZ (26 Eylül, v1.467.0 — kullanıcı: "renk kodunu otomatik veriyor, burada
  // vermemiş; stok kartı içerisinden açılan renk bu, tüm açılan renklere otomatik renk kodu versin").
  // Barkod kodunu `saveTanimlar` atıyordu (`kodlariAta`), ama stok kartından/siparişten renk, beden,
  // model rengi açan kısa yollar tanımları DOĞRUDAN yazıyordu — kod adımını atlayıp. Artık hepsi bu
  // yardımcıdan geçiyor; `kodlariAta` kodu olana dokunmuyor, her yazımda güvenle çağrılabilir.
  const kodluYazSonRef = useRef(null);
  // SUNUCU SONUCU (1.744.960 devamı): bu yazmanın { ok, kaliciRet, … } sonucu — "model rengi / asorti oluşturuldu" iletisi buna bağlı
  // (040 `tekilYazimSonucu`; tekilYaz sunucu reddinde de çözülür). Dönüş değeri (kodlu) DEĞİŞMEDİ: çağıranlar etiketi / kodu hemen kullanıyor.
  const kodluYazSonucRef = useRef(Promise.resolve({ ok: true }));
  const tanimlarKodluYaz = useCallback((next, tetikleyen) => {
    const kodlu = kodlariAta([], next).tanimlar;
    tanimSilinenleriCopeAt(kodlu);
    setTanimlar(kodlu);
    tanimRef.current = kodlu;
    kodluYazSonRef.current = tanimYazimiIzle(yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", kodlu, { tetikleyen }), "Tanımlar", kodlu));   // otomatik tanım işi (sıralı) bunu bekler
    kodluYazSonucRef.current = tekilYazimSonucu("tanimlar:data", kodluYazSonRef.current);
    return kodlu;
  }, [tanimSilinenleriCopeAt]);

  // ================= OTOMATİK TANIM YAZMA GİRİŞİ (v1.744.16) =================
  // Kullanıcı (11 Kasım): bütün otomatik tanım yazma yolları (işçilik gider kartı tamamlama, kod / stok no onarımı, logo
  // küçültme, yöneticisiz liste) bu girişten geçer:
  //   1. YAZMA KAPISI (030): oturum kapalı ya da eksik yükleme → hiç başlamaz (ekrana / yerele de dokunmaz);
  //   2. TAZELİK (030 `tanimlarTazeMi`): bağlantı geri geldiyse, sekme uzun süre arka plandaysa ya da son okuma eskiyse önce
  //      sunucu okunur ve ekranla uzlaştırılır (091); OKUMA BAŞARISIZSA YAZMA YOK;
  //   3. değişiklik GÜNCEL tanımlar üzerinde hesaplanır (`hesapla(t)` — değişiklik yoksa aynı nesneyi döndürür) ve yazılır;
  //      tekilYaz yine sunucuyla üç yönlü birleştirerek yazar (mevcut koruma).
  // Döner: { yazildi, sebep, tanimlar } — sebep: "oturum-kapali" | "eksik-yukleme" | "tazeleme-basarisiz" | "degisiklik-yok".
  // İş SIRASI GELİNCE en son çizimin işlevleriyle çalışır (ref) — sırada beklerken eskiyen kapanış kullanılmaz.
  const otomatikTanimYazIsiRef = useRef(null);
  const otomatikTanimYaz = (tetikleyen, hesapla, secenek = {}) => tanimIsiSirala(() => otomatikTanimYazIsiRef.current(tetikleyen, hesapla, secenek), "otomatik");
  const otomatikTanimYazIsi = async (tetikleyen, hesapla, { kodlu = false } = {}) => {
    const engel = supabaseAcikMi() ? bulutYazmaEngeli() : null;
    if (engel) return { yazildi: false, sebep: engel.kod };
    let guncel = tanimRef.current || tanimlar;
    if (supabaseAcikMi() && !tanimlarTazeMi()) {
      const bayatlik = tanimBayatlikSebebi();
      const taze = await tanimlariSunucudanTazele(guncel);
      if (!taze) {
        gunlukYaz(`Otomatik tanım yazması yapılmadı (${tetikleyen}): tanımlar sunucudan okunamadı`, "tanimlar", { tetikleyen, bayatlik });
        return { yazildi: false, sebep: "tazeleme-basarisiz" };
      }
      // ÇAKIŞMA VARKEN OTOMATİK YAZMA YOK (v1.744.66): bu cihazın bekleyen değişikliği ile başka cihazın değişikliği aynı öğede.
      // Otomatik iş kendi değişikliğini o hâlin üstüne yazmaz; bekleyen kayıt yeniden gönderilirken yazma çakışmayı bulur,
      // değişiklik "inceleme"ye düşer ve kullanıcıya sorulur. Sonraki denemede (karar verildikten sonra) yeniden çalışır.
      if (taze.cakisma) {
        gunlukYaz(`Otomatik tanım yazması yapılmadı (${tetikleyen}): bekleyen tanım değişikliği sunucudakiyle çakışıyor`, "tanimlar", { tetikleyen, bayatlik });
        return { yazildi: false, sebep: "cakisma" };
      }
      // Okuma sürerken oturum kapanmış / kilit inmiş olabilir.
      const engel2 = bulutYazmaEngeli();
      if (engel2) return { yazildi: false, sebep: engel2.kod };
      if (taze.ozet && taze.ozet.toplam > 0) {
        tanimRef.current = taze.tanimlar; setTanimlar(taze.tanimlar);
        gunlukYaz(`Tanımlar sunucudan tazelendi (${tetikleyen}, ${bayatlik}): ${taze.ozet.metin}`, "tanimlar", { tetikleyen, bayatlik, ozet: taze.ozet.metin });
      }
      guncel = taze.tanimlar;
    }
    const next = hesapla(guncel);
    if (!next || next === guncel) return { yazildi: false, sebep: "degisiklik-yok", tanimlar: guncel };
    if (kodlu) { tanimlarKodluYaz(next, tetikleyen); await kodluYazSonRef.current; } else await saveTanimlar(next, { tetikleyen });
    return { yazildi: true, tanimlar: next };
  };
  otomatikTanimYazIsiRef.current = otomatikTanimYazIsi;
  otomatikTanimYazRef.current = otomatikTanimYaz;

  // ÜRÜNÜN BARKODUNU TAMAMLA (v1.579.0 — kullanıcı: "Stokta renk, beden, boyut vs. açıldığında barkodunu otomatik
  // oluştursun; sadece asorti barkodunu kullanıcı oluştursun"). Bağcık'ta "100 Cm" / "120 cm" Tanımlar'da yoktu → ölçü kodu "—",
  // barkod "kurulamıyor". YALNIZ O ÜRÜN için: tanımsız renk/ölçüleri tanımlar (`eksikBarkodTanimlari`), kodsuz tanımlara kod
  // ve ürüne stok no verir (`kodlariAta`; var olan koda dokunmaz). Ürün kartı renk/ölçü EKLENİNCE kendiliğinden, eski ürünlerde
  // Barkodlar sekmesindeki "Barkodları oluştur" ile çağırır. BİLEREK GENEL DEĞİL: açılışta bütün stoğu tanımlamak, yazım
  // hatalı ölçüleri ("3840") ve göç bekleyen renkleri de kalıcı tanıma çeviriyor, "tanımsız ölçü — düzelt" akışını yutuyordu.
  // YENİ STOK AÇILINCA BARKOD KENDİLİĞİNDEN (v1.603.0 — kullanıcı: "Barkod için stok açınca barkodları otomatik kursun,
  // tekrar paketlemeden barkod oluşturmaya gerek yok"). Ürünü oluşturan yol (152 stok formu, hızlı hammadde; burada
  // modelden koleksiyon) kaydeder kaydetmez `urunBarkodunuTamamla(id, true)` çağırır. O anda ürün henüz `stok`
  // state'inde olmayabilir (setState sonrası aynı tur) — o zaman kimlik bu kuyruğa alınır ve `stok` güncellenince
  // aşağıdaki efekt işler. Yalnız BU CİHAZDA açılan ürünler: buluttan gelen ürünü burada da kodlamak iki cihazın aynı
  // anda stok no / kod ataması demek olurdu.
  const barkodBekleyenRef = useRef([]);
  const urunBarkodunuTamamla = useCallback((urunId, sessiz) => {
    const urun = (stok || []).find((u) => u.id === urunId);
    if (!urun) { if (sessiz && !barkodBekleyenRef.current.includes(urunId)) barkodBekleyenRef.current.push(urunId); return false; }
    const e = eksikBarkodTanimlari([urun], tanimlar, uid);
    const t2 = (e.renkler.length || e.bedenler.length)
      ? { ...tanimlar, renkler: [...(tanimlar.renkler || []), ...e.renkler], bedenler: [...(tanimlar.bedenler || []), ...e.bedenler] }
      : tanimlar;
    const k = kodlariAta(stok, t2);
    const yeniNo = urun.stokNo ? null : ((k.stok.find((u) => u.id === urunId) || {}).stokNo || null);
    const tanimDegisti = e.renkler.length || e.bedenler.length || k.atanan.renk || k.atanan.beden || k.atanan.asorti;
    if (!yeniNo && !tanimDegisti) { if (!sessiz) showToast("Bu ürünün barkod kodları tamam"); return false; }
    if (yeniNo) saveStok(stok.map((u) => (u.id === urunId ? { ...u, stokNo: yeniNo } : u)));
    // Sayaçlar başka stok no'suz ürünleri de saymış olabilir (yalnız boşluk bırakır, çakışma yapmaz); stok no'yu
    // yalnız bu ürüne yazdığımız için sayaç yalnız onunkine kadar ilerletilir.
    const sayac = { ...(k.tanimlar.kodSayaclari || {}) };
    if (yeniNo) sayac.stok = Math.max(Number((tanimlar.kodSayaclari || {}).stok) || 0, yeniNo); else sayac.stok = (tanimlar.kodSayaclari || {}).stok;
    if (tanimDegisti || yeniNo) tanimlarKodluYaz({ ...k.tanimlar, kodSayaclari: sayac });
    const parca = [
      e.renkler.length ? `${e.renkler.length} renk tanımlandı (${e.renkler.map((r) => r.ad).join(", ")})` : "",
      e.bedenler.length ? `${e.bedenler.length} ölçü tanımlandı (${e.bedenler.map((b) => b.ad).join(", ")})` : "",
      yeniNo ? `stok no ${String(yeniNo).padStart(4, "0")}` : "",
    ].filter(Boolean);
    gunlukYaz(`Barkod tamamlandı: ${urun.ad} — ${parca.join(" · ") || "kodlar atandı"}`, "tanimlar", { urunId, renkler: e.renkler.map((r) => r.ad), olculer: e.bedenler.map((b) => b.ad), stokNo: yeniNo });
    showToast(`${urun.ad}: barkod oluşturuldu${parca.length ? ` — ${parca.join(" · ")}` : ""}`);
    return true;
  }, [stok, tanimlar, saveStok, tanimlarKodluYaz, showToast]);
  // Kuyruktaki ürünler `stok` güncellenince işlenir. Tek turda EN FAZLA BİR yazan çağrı: fonksiyon kapanımdaki
  // stok/tanımları okuyor, art arda iki yazma ikincisinin ilkini ezmesi demek. Yazan çıkınca efekt yeni state ile
  // yeniden koşar ve sıradakini alır; yazmayan (kodları zaten tam) çağrılar aynı turda ardı ardına geçilir.
  useEffect(() => {
    if (!barkodBekleyenRef.current.length) return undefined;
    const z = setTimeout(() => {
      const kalan = [];
      let yazildi = false;
      barkodBekleyenRef.current.forEach((id) => {
        if (yazildi || !(stok || []).some((u) => u.id === id)) { kalan.push(id); return; }
        // Ürün artık state'te: çağrı ya yazar (true) ya da kodları tam diye geçer (false) — iki hâlde de kuyruktan çıkar.
        if (urunBarkodunuTamamla(id, true) === true) yazildi = true;
      });
      barkodBekleyenRef.current = kalan;   // state'te henüz olmayanlar bir sonraki stok güncellemesini bekler
    }, 700);
    return () => clearTimeout(z);
  }, [stok, urunBarkodunuTamamla]);

  // AY BAŞI MAAŞ TAHAKKUKU (v1.585.0 — kullanıcı kararı: "ay başı kendiliğinden"). Atölye içi bölüm personeline bu ayın
  // maaşı (Tanımlar'daki tutar) bir kez "Maaş" alacağı olarak yazılır; fiş numarası MAAS-YYYY-MM-<kod> tekilliği sağlar
  // (cari bulutla birleşik okunur; aynı fiş varsa yazılmaz). Ödeme kasadan cariye — bakiye kapanır. İnternet yokken ve
  // yükleme bitmeden çalışmaz. Aynı imza ikinci kez yazılmaz (yazım düşerse döngü olmasın).
  const maasImzaRef = useRef("");
  // ONAYLI MAAŞ TAHAKKUKU (v1.740.0 — kullanıcı kararı 3 "maaş tahakkuku onayla", tek fiş defteri): sunucu yolunda kendiliğinden
  // YAZILMAZ; bekleyenler şeritte görünür, "Onayla" ile her personele MAŞ fişi kesilir. Ayın / kişinin anahtarı
  // ("MAAS-2026-10-0007") satırda `maasAnahtari` alanında — sunucu numara verdiği için tekrar kontrolü onunla.
  const [maasBekleyen, setMaasBekleyen] = useState([]);
  const [maasEksik, setMaasEksik] = useState([]);   // 7a (955): maaşı tanımsız / bozuk / sıfır — yazılmaz, şeritte adlarıyla
  const [maasErtelendi, setMaasErtelendi] = useState(false);
  const maasIstekRef = useRef({});    // ay anahtarı → istek kimliği (bu oturumda aynı onay aynı kimlikle; sunucu zaten anahtarla tekil)
  const maasOkumaRef = useRef(0);     // eski okuma yanıtı yenisinin üstüne yazmasın
  // Adlı yazıcı (kapidenetim.js `IZINLI_YAZICILAR`): cari hareketini yalnız bu fonksiyon yazar; efekt yalnız çağırır.
  const maasTahakkukEt = useCallback(() => {
    const bolumler = tanimlar.bolumler || [];
    if (!bolumler.length) return;
    const simdi = new Date();
    const ay = `${simdi.getFullYear()}-${String(simdi.getMonth() + 1).padStart(2, "0")}`;
    const ayAdi = simdi.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
    // SUNUCU YOLU (7a, 955 — 096): bekleyenleri ve tutarı SUNUCU belirler; maaş bu oturuma inmemiş olabilir (ücret görme yok) ve
    // istemcinin hesabına güvenilmez. Aşağıdaki istemci hesabı yalnız sunucusuz (yerel) kipte çalışır.
    if (fisKesYolu()) {
      const sira = ++maasOkumaRef.current;
      maasDurumuOku(ay).then((liste) => {
        if (sira !== maasOkumaRef.current) return;
        const { bekleyen, eksik } = maasDurumundanSerit(liste, { ay, ayAdi, cariler, tanimlar, istekler: maasIstekRef.current });
        setMaasBekleyen(bekleyen); setMaasEksik(eksik);
      }).catch((e) => {
        if (sira !== maasOkumaRef.current) return;
        if (maasYetkisizMi(e)) { setMaasBekleyen([]); setMaasEksik([]); return; }
        console.warn("Maaş tahakkuku durumu okunamadı:", e && e.message);   // ağ: sonraki tazelemede yeniden
      });
      return;
    }
    const yeniler = [];
    bolumler.forEach((b) => (b.personel || []).forEach((p) => {
      const maas = parseFloat(p.maas) || 0;
      if (!(maas > 0)) return;
      const c = (cariler || []).find((x) => x.id === p.cariId);
      if (!c || c.pasif) return;
      const fisNo = maasFisNo(ay, c);
      // fis-muaf: MAAS-YYYY-MM-<kod> fişi işçilik eki taşımaz, tam eşleşme doğru (fisdenetim 12).
      if ((c.hareketler || []).some((h) => (h.maasAnahtari || h.fisNo) === fisNo)) return;
      yeniler.push({ cariId: c.id, h: { id: uid("hrk"), tarih: `${ay}-01`, zaman: new Date().toISOString(), islemTipi: "Maaş",
        yon: hareketYonu("Maaş"), tutar: maas, odemeSekli: "Nakit", vade: "", defter: iscilikDefteri(tanimlar.firmaBilgileri),
        // GİDER KARTI (v1.587.0): bölümün işçilik kartı — Kâr-Zarar bu maaşı "Kesimhane işçiliği" gideri olarak sayar.
        fisNo, bolumId: b.id, giderKartId: (bolumGiderKarti(tanimlar, b) || {}).id, aciklama: `${b.ad} — ${ayAdi} maaşı`, kullanici: "sistem" } });
    }));
    if (fisKesYolu()) return;   // (yukarıda döndü; savunma)
    if (!yeniler.length) return;
    const imza = yeniler.map((y) => y.h.fisNo).join("|");
    if (maasImzaRef.current === imza) return;
    maasImzaRef.current = imza;
    const next = (cariler || []).map((c) => { const l = yeniler.filter((y) => y.cariId === c.id); return l.length ? { ...c, hareketler: [...l.map((y) => y.h), ...(c.hareketler || [])] } : c; });
    setCariler(next);
    yazimiIzle(tabloYaz("cari:data", "cariler", next), "Cari kartları", next);
    gunlukYaz(`${ayAdi} maaşları tahakkuk etti: ${yeniler.length} personel`, "cari", { ay, fisler: yeniler.map((y) => y.h.fisNo) });
    showToast(`${ayAdi}: ${yeniler.length} bölüm personeline maaş tahakkuk etti (kasadan ödeme kapatır)`);
  }, [tanimlar, cariler, showToast]);
  // OTURUM BAĞI (7a, 955 — 7a-ekran M-1'de ölçüldü): sunucu yolunda durum okuması oturum gerektirir. Uygulama girişten ÖNCE yüklenirse ilk
  // okuma "Oturum kapalı" ile düşer; giriş Tanımlar / cariler değişmeden olursa şerit hiç çıkmazdı. Oturum açılınca (`yazmaOturumu`) yeniden okunur.
  useEffect(() => {
    if (loading || baglantiYok) return;
    if (fisKesYolu() && yazmaOturumu !== "acik") return;
    maasTahakkukEt();
  }, [loading, baglantiYok, maasTahakkukEt, yazmaOturumu]);
  // Onay: her personele ayrı MAŞ fişi (sırayla); yazılamayan şeritte kalır (cari değişince yeniden hesaplanır).
  const maasOnaySuruyorRef = useRef(false);
  const maasTahakkukOnayla = useCallback(async () => {
    if (maasOnaySuruyorRef.current) return;
    if (donemKilidiEngel(maasBekleyen.map((y) => y.h.tarih), showToast, "Maaş tahakkuku")) return;
    maasOnaySuruyorRef.current = true;
    let yazilan = 0, zaten = 0;
    const hatalar = [];
    const kullaniciAd = (aktifKullanici && aktifKullanici.ad) || damgaKullaniciAdi() || null;
    try {
      // Her personele ayrı MAŞ fişi (sırayla). Yük 078 `paraFisiYuku`yla (fişin öteki alanları aynı), TUTARSIZ: tutarı sunucu koyar (096).
      for (const y of maasBekleyen) {
        const h = paraFisiYuku({ fis: { tur: "Maaş", onek: paraFisOneki("Maaş"), kaynak: "Maaş tahakkuku", ek: { bolumId: y.bolumId } },
          cariId: y.cariId, hareketler: [{ ...y.h, islemTipi: undefined }], istek: y.istek, zaman: new Date().toISOString(), kullaniciAd });
        try {
          const r = await maasTahakkukGonder({ istek: y.istek, ay: y.ay, bolumId: y.bolumId, cariId: y.cariId, yuk: h.yuk });
          if (r && r.zatenVar) zaten++; else if (r && r.fisNo) yazilan++;
        } catch (e) {
          // Sunucu reddi (eksik maaş, yetki, dönem…) → hiçbir şey yazılmadı. Ağ / yanıt kaybı → sonuç bilinmiyor AMA yeniden onay güvenli:
          // sunucu aynı ay anahtarıyla ikinci fiş yazmaz, ilkini döndürür.
          // 956 (7a Mİ): M7A06 = bu istek kimliği iptal edilmiş (ya da başka ay / kişinin) fişe ait — yazılmadı. Kimlik bırakılır; yeniden
          // "Onayla" yeni kimlikle gider (sunucu ay anahtarıyla yine tek aktif fiş yazar).
          if (e && e.kod === "M7A06") delete maasIstekRef.current[y.maasAnahtari];
          hatalar.push(`${y.ad}: ${String((e && e.message) || e).slice(0, 220)}`);
        }
      }
    } finally { maasOnaySuruyorRef.current = false; }
    // Yazılan fiş ve cari satırları sunucudan okunur (tutar yetkiye göre maskeli gelir — 7b-1); şerit yeniden hesaplanır.
    try { await bulutDegisikligiUygula(["cariler", "fisDefteri"]); } catch (e) { /* yoklama birazdan tazeler */ }
    maasTahakkukEt();
    if (yazilan || zaten) {
      gunlukYaz(`Maaş tahakkuku onaylandı: ${yazilan} personel${zaten ? ` (${zaten} zaten yazılmıştı)` : ""}`, "cari", { sayi: yazilan, zaten });
      showToast(`${yazilan} personele maaş tahakkuk etti (MAŞ fişi, tutar sunucudan)${zaten ? ` · ${zaten} kişinin bu ayki fişi zaten vardı — ikinci fiş yazılmadı` : ""}`);
    }
    if (hatalar.length) {
      showToast(`Maaş tahakkuku — ${hatalar.length} personel yazılamadı: ${hatalar.join(" · ")}. Bağlantı koptuysa "Onayla"ya yeniden basmak güvenlidir`
        + " (aynı ay için ikinci fiş yazılmaz).", "error");
    }
  }, [maasBekleyen, showToast, aktifKullanici, bulutDegisikligiUygula, maasTahakkukEt]);
  // BÖLÜM GİDER KARTLARI (v1.587.0): kartı olmayan bölüme (v1.585'te açılmış Kesimhane gibi) "<Bölüm> işçiliği" kartı
  // açılır; maaş tahakkukları oraya bağlanır. Tanımlar bütün olarak, bulutla birleşerek yazılır (v1.552). Bir kez.
  // OTOMATİK TANIM YAZMASI (v1.744.16 — 11 Kasım 20:19 kaydının olası tetikleyicisi): ortak girişten (`otomatikTanimYaz`):
  // oturum kapalı / eksik yükleme → hiç başlamaz; tanımlar bayatsa önce sunucu okunur, okunamazsa yazılmaz; kartlar GÜNCEL
  // tanımlar üzerinde hesaplanır. İşaret yalnız gerçekten denendiğinde (kapı açık, tazeleme başarılı) konur — kapalıyken
  // oturum açılınca (bağımlılık `yazmaOturumu`) yeniden denenir.
  const bolumKartImzaRef = useRef(false);
  useEffect(() => {
    if (loading || baglantiYok || bolumKartImzaRef.current) return;
    // PROSES GİDER KARTLARI da (v1.693, 246): bağı olmayan prosese "<Proses> işçiliği", hammadde çıkışına kart.
    const hesapla = (t) => prosesGiderKartlariniTamamla(bolumKartlariniTamamla(t));
    if (hesapla(tanimlar) === tanimlar) return;
    bolumKartImzaRef.current = true;
    otomatikTanimYazRef.current("işçilik gider kartı tamamlama", hesapla).then((r) => {
      if (r && r.yazildi) showToast("İşçilik gider kartları açılıp proseslere bağlandı (Finans › Gelir / Gider)");
      else if (r && r.sebep !== "degisiklik-yok") bolumKartImzaRef.current = false;
    });
  }, [loading, baglantiYok, tanimlar, saveTanimlar, showToast, yazmaOturumu, tanimBayatDalgasi]);

  // YENİ ÖĞE KODU AYRILDI (v1.744.39, B2 — 030 / 089 `tanimYeniKodlariAyir`): iki cihaz aynı kodu vermişti; bu cihazın henüz yazılmamış
  // yeni öğesi sıradaki koda geçti (sunucudakine dokunulmadı) — söylenir.
  useEffect(() => {
    window.__tanimKodlariAyrildi = (liste) => showToast(`Kod çakışması önlendi — başka cihaz aynı kodu az önce vermişti: ${(liste || []).map((d) => `${d.ad} ${d.alan === "kod" ? "renk kodu" : "barkod kodu"} ${d.eski} → ${d.yeni}`).join(" · ")}`);
    return () => { window.__tanimKodlariAyrildi = null; };
  }, [showToast]);

  // KOD ÇAKIŞMASI KENDİLİĞİNDEN ONARILIR (v1.556.0, 089 `tanimKodlariniOnar`). Kullanıcı: "Renk kodları
  // çakışıyor, burayı düzeltmiştik daha önce!" — iki cihazın aynı anda verdiği barkod kodları tanım
  // birleştirmesiyle yan yana geldi. Tanımlar her değiştiğinde (açılış, bulutla birleştirme, kayıt) denetlenir;
  // çakışan/eksik kod varsa en eski kayıt kodunu korur, diğerine sıradaki boş kod verilir ve SÖYLENİR (etiket
  // basıldıysa yeniden basılmalı). Aynı imza ikinci kez onarılmaz — onarım hatalıysa döngü olmasın.
  const kodOnarimImzaRef = useRef("");
  useEffect(() => {
    if (loading) return;
    const o = tanimKodlariniOnar(tanimlar);
    if (o.degisenler.length === 0) return;
    const imza = o.degisenler.map((d) => `${d.id}:${d.alan}:${d.eski}`).join("|");
    if (kodOnarimImzaRef.current === imza) return;
    kodOnarimImzaRef.current = imza;
    // OTOMATİK TANIM YAZMASI (v1.744.16): ortak girişten; onarım GÜNCEL tanımlar üzerinde yeniden hesaplanır (bayat kopyada
    // görülen "çakışma" sunucuda çoktan çözülmüş olabilir). Yazılamazsa imza silinir — oturum açılınca yeniden denenir.
    let son = null;
    otomatikTanimYazRef.current("kod çakışması onarımı", (t) => { son = tanimKodlariniOnar(t); return son.degisenler.length ? son.tanimlar : t; }, { kodlu: true }).then((r) => {
      if (!r || !r.yazildi) { if (r && r.sebep !== "degisiklik-yok") kodOnarimImzaRef.current = ""; return; }
      const metin = son.degisenler.map((d) => `${d.ad}: ${d.alan === "kod" ? "renk kodu" : `${d.aile} barkod kodu`} ${d.eski || "yok"} → ${d.yeni}`).join(" · ");
      gunlukYaz(`Kod çakışması onarıldı: ${metin}`, "tanimlar", { degisenler: son.degisenler, tetikleyen: "kod çakışması onarımı" });
      showToast(`Kod çakışması onarıldı — ${metin}. Bu renklerin etiketini bastıysanız yeniden basın.`);
    });
  }, [loading, tanimlar, tanimlarKodluYaz, showToast, yazmaOturumu, tanimBayatDalgasi]);

  // STOK NO ÇAKIŞMASI (v1.606.0, 089 `stokNoCakismalariniOnar`): (1) yerelde aynı numaralı iki ürün → en eski korur,
  // diğeri yeni numara; stok her değişince denetlenir, aynı imza bir kez. (2) Bulut 409 `urunler_stok_no_tekil` deyince
  // (çakışan ürün bu cihazda henüz yoksa yerel denetim göremez) buluttaki stok no listesi çekilir, çakışan yerel ürün yeni
  // numara alır ve bekleyenler yeniden gönderilir — "Yeniden dene" 315 kez aynı hatayı almasın.
  const stokNoOnarimImzaRef = useRef("");
  useEffect(() => {
    if (loading) return;
    const o = stokNoCakismalariniOnar(stok, tanimlar);
    if (o.degisenler.length === 0) return;
    const imza = o.degisenler.map((d) => `${d.id}:${d.eski}`).join("|");
    if (stokNoOnarimImzaRef.current === imza) return;
    stokNoOnarimImzaRef.current = imza;
    // OTOMATİK TANIM YAZMASI (v1.744.16): önce tanımlar (sayaç) ortak girişten — kapı kapalı / tazeleme başarısızsa stok da
    // yazılmaz; onarım güncel sayaç üzerinde yeniden hesaplanır.
    let son = null;
    const stokSimdi = stok;
    otomatikTanimYazRef.current("stok no çakışması onarımı", (t) => { son = stokNoCakismalariniOnar(stokSimdi, t); return son.degisenler.length ? son.tanimlar : t; }, { kodlu: true }).then((r) => {
      if (!r || !r.yazildi) { if (r && r.sebep !== "degisiklik-yok") stokNoOnarimImzaRef.current = ""; return; }
      saveStok(son.stok);
      const metin = son.degisenler.map((d) => `${d.ad}: ${String(d.eski).padStart(4, "0")} → ${String(d.yeni).padStart(4, "0")}`).join(" · ");
      gunlukYaz(`Stok no çakışması onarıldı: ${metin}`, "stok", { degisenler: son.degisenler, tetikleyen: "stok no çakışması onarımı" });
      showToast(`Stok no çakışması onarıldı — ${metin}. Bu ürünün etiketini bastıysanız yeniden basın.`);
    });
  }, [loading, stok, tanimlar, saveStok, tanimlarKodluYaz, showToast, yazmaOturumu, tanimBayatDalgasi]);
  const bulutStokNoOnarimRef = useRef(0);
  useEffect(() => {
    if (!yazmaHatasi || !/urunler_stok_no_tekil/.test(String(yazmaHatasi.mesaj || ""))) return;
    if (bulutStokNoOnarimRef.current === yazmaHatasi.zaman) return;
    bulutStokNoOnarimRef.current = yazmaHatasi.zaman;
    supabaseIstek("urunler?select=id,stok_no&stok_no=not.is.null").then((satirlar) => {
      const bulut = {};
      (Array.isArray(satirlar) ? satirlar : []).forEach((r) => { if (r && r.stok_no > 0) bulut[r.stok_no] = r.id; });
      const o = stokNoCakismalariniOnar(stok, tanimlar, bulut);
      if (o.degisenler.length === 0) { showToast("Stok no çakışması: bulutla karşılaştırıldı, bu cihazda çakışan ürün bulunamadı — sayfayı yenileyip tekrar deneyin"); return; }
      // v1.744.16: kapı kapalıysa (oturum / eksik yükleme) onarım yazılmaz — sonraki hata bildiriminde yeniden denenir.
      if (bulutYazmaEngeli()) { bulutStokNoOnarimRef.current = 0; return; }
      saveStok(o.stok);
      tanimlarKodluYaz(o.tanimlar, "stok no çakışması onarımı (bulut)");
      const metin = o.degisenler.map((d) => `${d.ad}: ${String(d.eski).padStart(4, "0")} → ${String(d.yeni).padStart(4, "0")}`).join(" · ");
      gunlukYaz(`Stok no çakışması bulutla onarıldı: ${metin}`, "stok", { degisenler: o.degisenler });
      showToast(`Stok no çakışması onarıldı (bulutta aynı numara başka üründe) — ${metin}. Etiket bastıysanız yeniden basın.`);
      setTimeout(() => yenidenGonderRef.current(true), 1500);
    }).catch((e) => console.warn("Stok no onarımı için bulut okunamadı", e));
  }, [yazmaHatasi, stok, tanimlar, saveStok, tanimlarKodluYaz, showToast]);

  // Stok kartından serbest metinle YENİ bir renk eklendiğinde, bu rengi Tanımlar'daki renk listesine de
  // kaydeder — tip (Mamul/Hammadde) ve varsa malzeme tipiyle (Deri/Taban/Bağcık…) birlikte. Renk zaten
  // tanımlıysa dokunmaz.
  // `renkKodu` (v1.555.0): kartta "renk aç" sorusunda seçilen görünüm rengi (yoksa varsayılan).
  const yeniRenkKaydet = useCallback((ad, tip, malzemeTipi, renkKodu) => {
    const temizAd = (ad || "").trim();
    if (!temizAd) return;

    // Aynı adlı renk zaten varsa YENİDEN OLUŞTURULMAZ — ama istenen malzeme tipi listesinde
    // yoksa ona EKLENİR. Eskiden bu durumda işlem sessizce iptal ediliyordu: "Kahve" astar olarak
    // tanımlıysa taban rengi olarak eklenemiyor, kullanıcı da sebebini göremiyordu.
    // TEK RENK HAVUZU (9g): tip artık ayırt etmiyor — aynı adlı renk varsa o kullanılır.
    const mevcut = tanimlar.renkler.find((r) => r.ad.toLowerCase() === temizAd.toLowerCase());
    if (mevcut) {
      const mevcutTipler = renkTipleri(mevcut);
      if (!malzemeTipi || mevcutTipler.includes(malzemeTipi)) return;
      const nextT = {
        ...tanimlar,
        renkler: tanimlar.renkler.map((r) =>
          r.id === mevcut.id ? { ...r, malzemeTipleri: [...mevcutTipler, malzemeTipi], malzemeTipi: undefined } : r
        ),
      };
      tanimlarKodluYaz(nextT);
      showToast(`"${temizAd}" rengine "${malzemeTipi}" tipi eklendi`);
      return;
    }
    // KOD HER TİPE VERİLİYOR (kullanıcı, 10 Eylül: "tanımlı model renklerine renk kodu sistem
    // otomatik atmadığı için barkod oluşturamıyor").
    //
    // Burası yalnız `tip === "Hammadde"` için kod üretiyordu; MAMUL renkleri kodsuz kalıyordu.
    // Barkod şeması renk kodunu ZORUNLU kullanıyor (077-barkod.jsx), kodsuz renk için barkod
    // üretilemiyordu. Tanımlar ekranındaki mamul rengi ekleme yolu kod veriyordu (130-tanimlar),
    // buradaki (model/reçete üzerinden eklenen) vermiyordu — aynı işi yapan iki yer, biri eksik.
    //
    // KOD TEK HAVUZDAN (13 Eylül, kullanıcı: "hammadde ve mamul rengi kodları çakışıyor"). Buradaki
    // sayaç tipe göre AYRI ilerliyordu ("birbirinin numarasını yemesin" diye) — sonuç, hammadde 101 ile
    // mamul 101'in aynı kodu taşıması oldu; kod etikette ve barkod eşleşmesinde tek anlam taşımalı.
    // Tanımlar ekranındaki `sonrakiRenkKodu` ile aynı kural: bütün renkler + kombinasyon kodları.
    const kullanilanKodlar = new Set([
      ...tanimlar.renkler.map((r) => parseInt(r.kod, 10)),
      ...(tanimlar.renkKombinasyonlari || []).map((k) => parseInt(k.kod, 10)),
    ].filter((n) => !isNaN(n)));
    const renkKodlari = tanimlar.renkler.map((r) => parseInt(r.kod, 10)).filter((n) => !isNaN(n));
    let sonrakiKod = (renkKodlari.length > 0 ? Math.max(...renkKodlari) : 100) + 1;
    while (kullanilanKodlar.has(sonrakiKod)) sonrakiKod += 1;
    const otomatikKod = String(sonrakiKod);
    const yeniRenkObj = { id: uid("renk"), ad: temizAd, tip: "Hammadde", renkKodu: renkKodu || "#C9B99A", kod: otomatikKod, malzemeTipleri: malzemeTipi ? [malzemeTipi] : [] };
    const nextTanimlar = { ...tanimlar, renkler: [...tanimlar.renkler, yeniRenkObj] };
    const kodlu = tanimlarKodluYaz(nextTanimlar);
    // Hangi kodları aldığı söylenir: kullanıcı etikette/barkodda göreceği numarayı bilsin.
    const acilan = ((kodlu && kodlu.renkler) || []).find((r) => r.id === yeniRenkObj.id) || yeniRenkObj;
    showToast(`"${temizAd}" renk tanımlarına eklendi — renk kodu ${acilan.kod}${acilan.barkodKodu != null ? `, barkod kodu ${acilan.barkodKodu}` : ""}${malzemeTipi ? ` · ${malzemeTipi}` : ""}`);
  }, [tanimlar, showToast, tanimlarKodluYaz]);

  // RENKLER MALZEME TİPİNE AİT OLSUN (26 Eylül, v1.471.0 — kullanıcı: "Stok açarken malzeme tipini
  // seçip renk eklendiğinde renkler o malzeme tipine ait olsun. Ortak renk varsa onu da işaretlesin.
  // Mantık o şekilde idi.") Yalnız YENİ açılan renk tipe bağlanıyordu (`yeniRenkKaydet`); listeden
  // seçilen genel (tipsiz) ya da başka tipin rengi ürüne girip tipsiz / o tipte kalıyordu — Tanımlar'da
  // "Astar" süzgecinde görünmüyordu, bir sonraki Astar ürününde listenin başına gelmiyordu.
  //
  // Üyelik EKLENİR, hiçbir tip SİLİNMEZ: "Deri" rengi Astar'da da kullanılınca ikisini birden taşır
  // (ortak renk). Tek `tanimlarKodluYaz`: renkler tek tek yazılsaydı her çağrı eski `tanimlar`dan
  // başlayıp öncekini ezerdi.
  const renkleriTipeBagla = useCallback((adlar, malzemeTipi) => {
    if (!malzemeTipi || !(adlar || []).length) return;
    const istenen = new Set(adlar.map((a) => String(a || "").trim().toLocaleLowerCase("tr-TR")));
    let degisen = 0;
    const renkler = tanimlar.renkler.map((r) => {
      if (!istenen.has(String(r.ad || "").trim().toLocaleLowerCase("tr-TR"))) return r;
      const tipler = renkTipleri(r);
      if (tipler.includes(malzemeTipi)) return r;
      degisen++;
      return { ...r, malzemeTipleri: [...tipler, malzemeTipi], malzemeTipi: undefined };
    });
    if (!degisen) return;
    tanimlarKodluYaz({ ...tanimlar, renkler });
    showToast(`${degisen} renk "${malzemeTipi}" tipine bağlandı`);
  }, [tanimlar, showToast, tanimlarKodluYaz]);

  // Stok ekranında ürün eklerken/düzenlerken, listede olmayan bir Malzeme Tipi (deri, taban, bağcık…)
  // gerekiyorsa Tanımlar'a gitmeden doğrudan burada tanımlanabilir — yeniRenkKaydet ile aynı desen.
  const yeniMalzemeTipiKaydet = useCallback((ad) => {
    const temizAd = (ad || "").trim();
    if (!temizAd) return null;
    const mevcut = tanimlar.hammaddeTipleri || [];
    const zatenVarOlan = mevcut.find((h) => h.ad.toLowerCase() === temizAd.toLowerCase());
    if (zatenVarOlan) return zatenVarOlan.ad;
    // Kullanıcı kaydı (v1.744.87, 013): ad oluşturma anında düzelir; çağıran DÖNEN adı ürüne yazar (152) — bağ tutarlı kalır.
    const yeniTip = kullaniciKaydi({ id: uid("htip"), ad: temizAd });
    const nextTanimlar = { ...tanimlar, hammaddeTipleri: [...mevcut, yeniTip] };
    tanimlarKodluYaz(nextTanimlar);
    return yeniTip.ad;
  }, [tanimlar, tanimlarKodluYaz]);

  // Stok ekranında ürün eklerken, listede olmayan bir ölçü (beden/boyut) gerekiyorsa Tanımlar'a
  // gitmeden burada tanımlanabilir.
  //
  // `malzemeTipi` verilirse ölçü O TİPE bağlanır — "Bağcık" seçiliyken eklenen "16 cm", Tanımlar >
  // Boyut listesinde bağcık tipiyle görünür ve yalnızca bağcık ürünlerinde listelenir. Kullanıcının
  // ayrıca Tanımlar'a gidip tip ataması gerekmez; ürünü açarken zaten hangi malzemeyle çalıştığını
  // söylemiş oluyor.
  //
  // Aynı adlı ölçü zaten varsa yeniden oluşturulmaz; istenen tip listesinde yoksa ona eklenir —
  // renk tarafındaki davranışın aynısı ("16 cm" hem bağcık hem fermuar ölçüsü olabilir).
  const yeniOlcuKaydet = useCallback((ad, olcuTipi, malzemeTipi) => {
    const temizAd = (ad || "").trim();
    if (!temizAd) return null;
    const tip = olcuTipi === "Boyut" ? "Boyut" : "Beden";
    const mevcut = tanimlar.bedenler || [];
    const zatenVar = mevcut.find((b) => b.ad.toLowerCase() === temizAd.toLowerCase() && (b.tip || "Beden") === tip);

    if (zatenVar) {
      const mevcutTipler = olcuTipleri(zatenVar);
      // Boyut değilse ya da tip zaten varsa dokunma; adı yine de döndür ki çağıran seçebilsin.
      if (tip !== "Boyut" || !malzemeTipi || mevcutTipler.includes(malzemeTipi)) return zatenVar.ad;
      const nextT = {
        ...tanimlar,
        bedenler: mevcut.map((b) =>
          b.id === zatenVar.id ? { ...b, malzemeTipleri: [...mevcutTipler, malzemeTipi] } : b
        ),
      };
      tanimlarKodluYaz(nextT);
      showToast(`"${temizAd}" ölçüsüne "${malzemeTipi}" tipi eklendi`);
      return zatenVar.ad;
    }

    const yeni = { id: uid("olcu"), ad: temizAd, tip };
    if (tip === "Boyut" && malzemeTipi) yeni.malzemeTipleri = [malzemeTipi];
    const nextTanimlar = { ...tanimlar, bedenler: [...mevcut, yeni] };
    tanimlarKodluYaz(nextTanimlar);
    showToast(
      tip === "Boyut" && malzemeTipi
        ? `"${temizAd}" boyutu "${malzemeTipi}" tipine eklendi`
        : `"${temizAd}" ${tip.toLocaleLowerCase("tr-TR")} olarak eklendi`
    );
    return yeni.ad;
  }, [tanimlar, showToast, tanimlarKodluYaz]);

  // Stok ekranında Mamul ürün eklerken, listede olmayan bir Mamul Tipi (Spor Ayakkabı, Sandalet…)
  // gerekiyorsa Tanımlar'a gitmeden doğrudan burada tanımlanabilir — yeniMalzemeTipiKaydet ile aynı desen.
  // ÖZEL KOD ALANINI YERİNDE AÇMA — kullanıcı (6 Eylül): "Özel kodu burada stok açarken de
  // ekleyebiliriz, eklediğimiz özel kod o stoğa ait olur."
  //
  // Kapsam ÇAĞIRANDAN geliyor: stok formu, o an seçili malzeme/mamul tipini veriyor. Tip
  // seçilmemişse alan "Genel" oluyor — kapsamsız bir alan her üründe görünür, ki bu da
  // kullanıcının "bu stoğa ait olsun" niyetinin en yakın karşılığı.
  //
  // Aynı kapsamda aynı ad varsa YENİSİ AÇILMIYOR, var olanın kimliği dönüyor: iki özdeş başlık
  // ürün kartında hangisine yazdığınızı ayırt edilemez kılardı.
  // FİYAT GRUBU MARJI (v1.597.0): ürün kartı › Maliyet'teki grup satırından yazılır; tanımlar bütün olarak (bulutla birleşik).
  const fiyatGrubuMarjKaydet = useCallback((grupId, marj) => {
    const v = marj === "" || marj == null ? null : (parseFloat(marj) || 0);
    tanimlarKodluYaz({ ...tanimlar, fiyatGruplari: (tanimlar.fiyatGruplari || []).map((g) => (g.id === grupId ? { ...g, marj: v } : g)) });
  }, [tanimlar, tanimlarKodluYaz]);
  const yeniOzelKodAlaniKaydet = useCallback((ad, kapsamTuru, kapsamAd) => {
    const temizAd = (ad || "").trim();
    if (!temizAd) return null;
    const tur = kapsamTuru || "genel";
    // AYNI ADLI ALAN VARSA ONA BU TİP EKLENİR (v1.636.0, bkz. 008 ozelKodAlaniAdla) — tip başına ikiz alan açılmaz.
    const sonuc = ozelKodAlaniAdla(tanimlar.ozelKodAlanlari || [], temizAd, tur === "genel" ? "" : `${tur}|${kapsamAd || ""}`, uid("oka"));
    // Yeni alan kullanıcı kaydı (v1.744.87, 013) — geçitsiz yol (tanimlarKodluYaz) da düzeltilmiş adı yazar.
    if (sonuc.degisti) tanimlarKodluYaz({ ...tanimlar, ozelKodAlanlari: sonuc.yeniMi ? sonuc.alanlar.map((a) => (a.id === sonuc.id ? kullaniciKaydi(a) : a)) : sonuc.alanlar });
    return sonuc.id;
  }, [tanimlar, tanimlarKodluYaz]);

  // AYNI ADLI ÖZEL KOD ALANLARINI BİRLEŞTİR (v1.636.0): tanım + ürün değerleri birlikte yazılır (bkz. 008).
  const ozelKodAlanlariniBirlestirYaz = useCallback(() => {
    const sonuc = ozelKodAlanlariniBirlestir(tanimlar.ozelKodAlanlari || [], stok);
    if (sonuc.birlesenSayisi === 0) return sonuc;
    tanimlarKodluYaz({ ...tanimlar, ozelKodAlanlari: sonuc.alanlar });
    if (sonuc.urunler.length > 0) {
      const degisen = new Map(sonuc.urunler.map((u) => [u.id, u]));
      saveStok(stok.map((u) => degisen.get(u.id) || u));
    }
    return sonuc;
  }, [tanimlar, stok, tanimlarKodluYaz, saveStok]);

  const yeniMamulTipiKaydet = useCallback((ad) => {
    const temizAd = (ad || "").trim();
    if (!temizAd) return null;
    const mevcut = tanimlar.mamulTipleri || [];
    const zatenVarOlan = mevcut.find((m) => m.ad.toLowerCase() === temizAd.toLowerCase());
    if (zatenVarOlan) return zatenVarOlan.ad;
    // Kullanıcı kaydı (v1.744.87, 013): ad oluşturma anında düzelir; çağıran DÖNEN adı ürüne yazar (152) — bağ tutarlı kalır.
    const yeniTip = kullaniciKaydi({ id: uid("mtip"), ad: temizAd });
    const nextTanimlar = { ...tanimlar, mamulTipleri: [...mevcut, yeniTip] };
    tanimlarKodluYaz(nextTanimlar);
    return yeniTip.ad;
  }, [tanimlar, tanimlarKodluYaz]);

  // Stok'ta ürün eklerken, Mamul rengi birden fazla renk bileşeninden (örn. gövde + taban rengi)
  // oluşuyorsa, seçilen renk adlarından bir "Model Rengi" kombinasyonu oluşturur (ya da aynı renk
  // seti zaten bir kombinasyon olarak tanımlıysa onu yeniden kullanır) ve mamul varyantlarında
  // kullanılacak nihai etiketi ("1001 - Siyah/Beyaz") döndürür.
  const kombinasyonOlusturGlobal = useCallback((renkAdlari) => {
    // Renk bileşenleri hem Mamul hem Hammadde renk havuzundan seçilebildiği için, isimden id
    // bulurken artık tip kısıtlaması uygulanmıyor.
    const renkIdler = renkAdlari.map((ad) => {
      const bulunan = tanimlar.renkler.find((r) => r.ad === ad);
      return bulunan ? bulunan.id : null;
    }).filter(Boolean);
    if (renkIdler.length !== renkAdlari.length) {
      showToast("Seçilen renklerden biri bulunamadı");
      return null;
    }
    const mevcut = tanimlar.renkKombinasyonlari || [];
    // ÖNEMLİ: karşılaştırma SIRALI yapılır (index index) — "Siyah/Kahve/Siyah" ile "Kahve/Siyah/Siyah"
    // aynı renkleri içerse de POZİSYON SIRALARI farklı olduğu için FARKLI modeller kabul edilir.
    // Sadece pozisyonların TEK TEK aynı renkte olduğu, gerçek bir tekrar durumunda "zaten var" denir.
    const zatenVar = mevcut.find(
      (k) => k.renkIdler.length === renkIdler.length && k.renkIdler.every((id, i) => id === renkIdler[i])
    );
    if (zatenVar) return `${zatenVar.kod} - ${renkAdlari.join("/")}`;
    const mevcutKodlar = mevcut.filter((k) => /^\d+$/.test(k.kod || "")).map((k) => parseInt(k.kod, 10));
    const otomatikKod = String((mevcutKodlar.length > 0 ? Math.max(...mevcutKodlar) : 1000) + 1);
    const yeniKombi = { id: uid("kombi"), kod: otomatikKod, renkIdler };
    const nextTanimlar = { ...tanimlar, renkKombinasyonlari: [...mevcut, yeniKombi] };
    tanimlarKodluYaz(nextTanimlar);
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960 devamı): reddedilen yazmada "oluşturuldu" denmez; etiket yine döner (değişiklik bu cihazda korunur,
    // şeritte / bekleyen kayıtlarda görünür) — ürüne eklenen renk silinmez.
    const sonucSozu = kodluYazSonucRef.current;
    Promise.resolve(sonucSozu).then((r) => showToast(yazimSonucIletisi(r, `Model rengi ${otomatikKod} olarak oluşturuldu`, `Model rengi ${otomatikKod}`)));
    return `${otomatikKod} - ${renkAdlari.join("/")}`;
  }, [tanimlar, showToast, tanimlarKodluYaz]);

  // MAMUL RENGİ HER YERDE KODLU (v1.717.0, 083 — kullanıcı: "İKİSİNİ DE YAP"). Ürün kartı / stok formu mamule tek renk
  // eklerken buradan geçer: verilen düz adlar için Tanımlar'da renk + 1 renkli model rengi hazırlanır, "KOD - Ad"
  // etiketleri döner. `tanimRef` okunur: aynı tıklamada az önce `yeniRenkKaydet`in açtığı renk de görünsün (state
  // henüz tazelenmemiş olur). Kodlu ad olduğu gibi döner; değişiklik yoksa tanımlar yazılmaz.
  const mamulRenkEtiketleri = useCallback((adlar, secenek = {}) => {
    const plan = mamulRenkKodlamaPlani(tanimRef.current, adlar, { uidUret: uid, renkKodlari: secenek.renkKodlari, renkIdleri: secenek.renkIdleri });
    // Aynı adda birden çok renk kaydı varken hangisi olduğu seçilmediyse model rengi AÇILMAZ (ilk kayıt sessizce seçilmez).
    if (plan.belirsizler && plan.belirsizler.length) showToast(`Model rengi açılmadı: "${plan.belirsizler.join('", "')}" adında birden çok renk kaydı var — önce kaydı seçin.`);
    if (plan.degisti) {
      tanimlarKodluYaz(plan.tanimlar);
      const renkAdi = (id) => ((plan.tanimlar.renkler || []).find((r) => r.id === id) || {}).ad || "?";
      const acilan = plan.acilanKombinasyonlar.map((k) => `${k.kod} - ${k.renkIdler.map(renkAdi).join("/")}`);
      const renkNotu = plan.acilanRenkler.map((r) => `"${r.ad}" renk kodu ${r.kod}`).join(", ");
      showToast(`Model rengi açıldı: ${acilan.join(", ")}${renkNotu ? ` · ${renkNotu}` : ""}`);
    }
    // `secenek.kimlikSonuc` verildiyse ad → model rengi kaydının kimliği oraya yazılır (v1.744.96; dönüş değeri aynı kalır).
    if (secenek.kimlikSonuc && plan.kimlikler) Object.assign(secenek.kimlikSonuc, plan.kimlikler);
    return plan.etiketler;
  }, [tanimlarKodluYaz, showToast]);

  // MEVCUT KODSUZ MAMUL RENKLERİNİ DÖNÜŞTÜR (v1.717.0, Tanımlar › Bakım; yalnız kullanıcı düğmesiyle — "veri denetimi
  // yalnız bildirir" kuralı). Önce tanımlar (kombinasyon var olsun), sonra stok, sipariş, üretim, koli, teklif — yalnız
  // değişen listeler yazılır. Hepsi beklenir, sonuç günlüğe ve bildirime; yazma hataları `kaydetmeHatasiBildir`den geçer.
  const mamulRenkleriniKodla = useCallback(async () => {
    const kodsuz = kodsuzMamulRenkleri(stok);
    if (kodsuz.length === 0) { showToast("Kodsuz mamul rengi yok"); return null; }
    const plan = mamulRenkKodlamaPlani(tanimRef.current, kodsuz.map((k) => k.renk), { uidUret: uid });
    if (plan.degisti) tanimlarKodluYaz(plan.tanimlar);
    const eslesmeler = kodsuz.map((k) => ({ urunId: k.urunId, eski: k.renk, yeni: plan.etiketler[k.renk] })).filter((e) => e.yeni && e.yeni !== e.eski);
    const sonuc = mamulRenkleriniYenidenAdlandir({ stok, siparisler, uretim, koliler, teklifler }, eslesmeler);
    // Değişenler bekleme ÖNCESİ belirlenir (sunucu çağrısı `await` ediyor — sonrasında bayat state okunmasın).
    const stokOnce = stok;
    const degisti = { stok: sonuc.stok !== stok, siparis: sonuc.siparisler !== siparisler, uretim: sonuc.uretim !== uretim,
      koli: sonuc.koliler !== koliler, teklif: sonuc.teklifler !== teklifler };
    const isler = [];
    // KİLİT İZNİ (v1.724.0 — kullanıcı, 305 renk · 57 ürün dönüştürdükten sonra: "kodsuz ürünlere kod da verilmişti, o da
    // kayıt olmamış"): varyantlar bulutta urun_id+renk+beden ile anahtarlı; 305 rengin adı değişince binlerce eski varyant
    // satırı silinip yenisi yazılıyor, bu da TOPLU SİLME KİLİDİNE (040) takılıp stok yazmasını düşürüyordu (günlükte
    // "TOPLU SİLME ENGELLENDİ: varyantlar"). Sipariş/üretim/koli/teklif yazmaları geçtiği için kayıtlar yarım kalmıştı.
    // Bu işlem kullanıcının iki adımla onayladığı, satır sayısını koruyan bir YENİDEN ADLANDIRMA: izinle yazılır.
    // `saveStok` kalıbı (görseller ayrı), yalnız seçenek eklendi.
    // TEK FİŞ DEFTERİ (v1.742.0, kullanıcı kararı 31 Ekim "Varyant düzeyinde"): hareketin rengi yerinde değişmez (kurallar açılınca
    // köprüden satır güncellemesi reddedilir). Sunucuda VARYANTIN rengi değişir (`stk_renk_tasi`; hedef varyant varsa hareketler ona
    // taşınır) — stok ve geçmiş aynen. Yerel kopya aynı yeniden adlandırmayı alır, fark tabanı ilerler. Sunucu yapamazsa stok
    // tarafı durur (Tanımlar'daki yeni kodlar kalır — yeniden denendiğinde aynı kodlar kullanılır).
    if (degisti.stok && fisKesYolu()) {
      try {
        await supabaseIstek("rpc/stk_renk_tasi", { method: "POST", body: JSON.stringify({ p: { eslesmeler } }) });
      } catch (e) {
        showToast(`Mamul renkleri stokta kodlanamadı — stok değişmedi (${String((e && e.message) || e).slice(0, 160)})`);
        gunlukYaz(`Mamul renk kodlaması durdu (stk_renk_tasi): ${String((e && e.message) || e).slice(0, 200)}`, "tanimlar", { renk: eslesmeler.length });
        return null;
      }
      fisKesStokUygula(setStok, fisKesEtkilenen(stokOnce, sonuc.stok, fisKesDegisenIdler(stokOnce, sonuc.stok)), (x) => x);
    } else if (degisti.stok) {
      setStok(sonuc.stok);
      const { stok: yerelStok, gorseller } = gorselleriAyir(sonuc.stok);
      isler.push(tabloYaz("stok:items", "urunler", sonuc.stok, yerelStok, { topluSilmeIzni: true })
        .then(() => { gorselleriYaz(gorseller).catch((e) => console.error("Görsel yazılamadı:", e)); })
        .catch((e) => kaydetmeHatasiBildir(e, "Stok", yerelStok)));
    }
    if (degisti.siparis) isler.push(saveSiparisler(sonuc.siparisler));
    if (degisti.uretim) isler.push(saveUretim(sonuc.uretim));
    if (degisti.koli) isler.push(saveKoliler(sonuc.koliler));
    if (degisti.teklif) isler.push(saveTeklifler(sonuc.teklifler));
    await Promise.all(isler);
    const s = sonuc.sayilar;
    gunlukYaz(`Mamul renkleri kodlandı: ${eslesmeler.length} renk`, "tanimlar", {
      renk: eslesmeler.length, yeniRenkTanimi: plan.acilanRenkler.length, yeniModelRengi: plan.acilanKombinasyonlar.length,
      urun: s.urun, siparisKalemi: s.kalem, uretim: s.uretim, koliKalemi: s.koli, teklifKalemi: s.teklif,
      eslesmeler: eslesmeler.map((e) => `${e.eski} → ${e.yeni}`),
    });
    showToast(`${eslesmeler.length} mamul rengi kodlandı · ${s.urun} ürün, ${s.kalem} sipariş kalemi, ${s.uretim} üretim, ${s.koli} koli kalemi, ${s.teklif} teklif kalemi güncellendi`);
    return sonuc.sayilar;
  }, [stok, siparisler, uretim, koliler, teklifler, tanimlarKodluYaz, saveSiparisler, saveUretim, saveKoliler, saveTeklifler, showToast, kaydetmeHatasiBildir]);

  // Sipariş ekranından MODEL RENGİ oluşturup ürüne ekler ve reçetesini kurar.
  //
  // Serbest metinle renk yazmak yerine Tanımlar'daki Model Rengi mantığı kullanılır: pozisyon
  // pozisyon (1. Renk, 2. Renk…) renk seçilir, koda dönüştürülür ("1011 - Siyah/Beyaz").
  // Sebep: mamul renkleri zaten bu biçimde tutuluyor. Serbest yazılan bir ad, aynı rengi iki farklı
  // yazımla ("Bordo" / "bordo ") ikiye böler ve kombinasyon kodu üretmediği için reçetedeki
  // pozisyon mantığıyla (1. Renk / 2. Renk) hiç bağ kuramaz.
  //
  // Dönüş: oluşturulan renk etiketi (string) veya null.
  const modelRengiVeReceteEkle = useCallback((urunId, renkIdler, kaynakRenk, hammaddeRenkleri) => {
    if (!renkIdler || renkIdler.length === 0) { showToast("En az bir pozisyon için renk seçin"); return null; }
    const renkAdlari = renkIdler.map((id) => (tanimlar.renkler.find((r) => r.id === id) || {}).ad).filter(Boolean);
    if (renkAdlari.length !== renkIdler.length) { showToast("Seçilen renklerden biri bulunamadı"); return null; }

    // Kombinasyon zaten varsa yeniden oluşturulmaz, mevcut kodu kullanılır.
    const etiket = kombinasyonOlusturGlobal(renkAdlari);
    if (!etiket) return null;

    const eklendi = yeniRenkVeReceteEkle(urunId, etiket, kaynakRenk, hammaddeRenkleri);
    return eklendi ? etiket : null;
  }, [tanimlar, kombinasyonOlusturGlobal, yeniRenkVeReceteEkle, showToast]);


  const asortiOlustur = useCallback((ad, oranlar) => {
    const temizAd = (ad || "").trim();
    if (!temizAd) return showToast("Asorti adı gerekli");
    if ((tanimlar.asortiler || []).some((a) => a.ad.toLowerCase() === temizAd.toLowerCase())) {
      return showToast("Bu asorti adı zaten kullanılıyor");
    }
    const nextTanimlar = {
      ...tanimlar,
      asortiler: [...(tanimlar.asortiler || []), { id: uid("asorti"), ad: temizAd, oranlar }],
    };
    tanimlarKodluYaz(nextTanimlar);   // asortinin barkod kodu da anında (v1.467.0)
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960 devamı): sunucu reddettiyse / henüz yazmadıysa "oluşturuldu" denmez.
    const sonucSozu = kodluYazSonucRef.current;
    Promise.resolve(sonucSozu).then((r) => showToast(yazimSonucIletisi(r, `"${temizAd}" asortisi oluşturuldu`, `"${temizAd}" asortisi`)));
  }, [tanimlar, showToast, tanimlarKodluYaz]);

  // `secenek.zarf` (v1.727.0): fiş akışı stokla aynı yazma zarfını verir — cari satırları stokla tek sunucu işleminde gider.
  const addCariHareketFromStok = useCallback((cariId, hareketVeyaDizi, secenek) => {
    if (donemKilidiEngel((Array.isArray(hareketVeyaDizi) ? hareketVeyaDizi : [hareketVeyaDizi]).map((h) => h && h.tarih), showToast, "Cari hareketi")) return;
    setCariler((prev) => {
      const gelenler = Array.isArray(hareketVeyaDizi) ? hareketVeyaDizi : [hareketVeyaDizi];
      // TEK ÇAĞRI = TEK FİŞ (bkz. CariModule'deki aynı huni).
      const yeniNo = fisNoSiradaki(fisOnEki((gelenler[0] || {}).islemTipi), tumFisNumaralari(prev));
      const eklenecekler = gelenler
        // SON SAVUNMA HATTI: her cari hareketi bu huniden geçiyor. Fiş numarasını burada
        // tamamlamak, kuralı çağıran tarafın hatırlamasına bağlı olmaktan çıkarır. "OTO" ön eki
        // ayrıca bilgi taşır: kaynak numara vermemiş, sistem üretmiş demektir.
        // SON SAVUNMA HATTI (fiş numarasıyla aynı gerekçe): zaman damgası burada tamamlanır ki
        // yeni bir kayıt yolu eklendiğinde kimse eklemeyi unutamasın.
        .map((h) => ({
          ...h, id: h.id || uid("hrk"),
          fisNo: h.fisNo || yeniNo,
          zaman: h.zaman || new Date().toISOString(),
          // Kimin yaptığı da burada tamamlanır — fiş numarası ve zaman damgasıyla aynı gerekçe:
          // yeni bir kayıt yolu eklendiğinde kimse eklemeyi unutamasın.
          kullanici: h.kullanici || (aktifKullanici && aktifKullanici.ad) || null,
          // İşlem tipi varsa KORUNUR (v1.639.0, denetim): fişin peşin kaydı (078) "Ödeme"/"Tahsilat" yazıyor ("AF-" numarası
          // tipi Alış sanmasın diye); huni alanı siliyordu, ana sayfa akışı ve veri denetimi yeniden yüklenene kadar yanlış tip görüyordu.
          islemTipi: h.islemTipi || undefined,
        }));
      const next = prev.map((c) =>
        c.id === cariId ? { ...c, hareketler: [...eklenecekler, ...(c.hareketler || [])] } : c
      );
      yazimiIzle(tabloYaz("cari:data", "cariler", next, undefined, secenek && secenek.zarf ? { zarf: secenek.zarf } : undefined), "Cari kartları", next);
      return next;
    });
  }, [aktifKullanici, showToast]);




  // ---- ALIŞ / SATIŞ FİŞİ ----
  // Cari kartındaki "Alış Fişi" / "Satış Fişi" ekranından gelir. Sipariş OLUŞTURMAZ: fiş, olmuş
  // bir işlemin belgesidir (mal elde, borç doğdu), sipariş ise gelecek bir malı anlatır.
  //
  // TEK FİŞ NUMARASI bütün kalemleri bağlar. Önceki sürüm her ürün+renk için ayrı numara
  // üretiyordu; bir alışverişte üç malzeme varsa o üç satırın aynı belgeye ait olduğu bilgisi
  // hiçbir yerde durmuyordu. Cari tarafına da TEK hareket yazılıyor — cari ekstresi belge
  // bazlıdır, kalem bazlı değil; üç satır görmek ekstreyi okunmaz yapardı.
  // ÇEK İŞLEMLERİ — TEK KAPI.
  //
  // Kullanıcı (6 Eylül): "Çek hareketi 'ciro et' yetersiz. Çeki iade et, bankaya tahsil için ver
  // olmalı." Beş işlem var (ciro, iade, tahsile ver, tahsil edildi, karşılıksız) ve hepsi aynı
  // kapıdan geçiyor: hangi geçişin yapılabileceğine `cekIslemUygula` karar veriyor, buradaki iş
  // yalnız YAN ETKİLERİ (cari hareketi) kurmak ve kaydetmek.
  // ÇEK GÖRSELİ KAYDET.
  //
  // Buluta TAM LİSTE (`cek_gorselleri` tablosu, satır başına bir çek), yerele BOŞ liste —
  // `tabloYaz`ın dördüncü parametresi. Yerel kopya çek başına ayrı anahtarda tutuluyor
  // (`cekGorselYaz`), yoksa bütün fotoğraflar tek anahtarda toplanır ve 5 MB sınırına çarpardı.
  // ÇEK İŞLEMLERİ AYRI DOSYADA (19 Eylül, 2. madde, 6. tur): `088-cekler.jsx`.
  const paraFisiKesRef = useRef(null);   // ortak para fişi kapısı aşağıda tanımlı (fisGeriAlRef'ten sonra) — geç bağ
  const { cekGorselKaydet, cekEkleVeIsle, cekIslemYap } = useCekler({
    addCariHareketFromStok, aktifKullanici, cariler, cekGorselleri, kaydetmeHatasiBildir, muhasebe, saveMuhasebe, setCekGorselleri, showToast,
    paraFisiKesRef,
  });

  // ATOMİK (Adım 1): fiş önce deftere yazılır; yazılamazsa hiçbir türev tabloya dokunulmaz.
  // CARİ KARTINDAN FİŞ KESME AYRI DOSYADA (19 Eylül, 2. madde, 5. tur): `089-carifisi.jsx`.
  // GERİ AL KÖPRÜSÜ (ERP standardı): fiş geri alma (`yetimFisTemizle`) bu hook'tan SONRA
  // tanımlı; ref ile geç bağlanıyor (onay sistemindeki çözümün aynısı).
  const fisGeriAlRef = useRef(null);
  const stokFisiKaydet = useCariFisiKaydet({
    fisGeriAlRef,
    addCariHareketFromStok, aktifKullanici, cariler, fisDefterineYaz, muhasebeyePesinIsle, setSiparisler, setStok, showToast, siparisler, stok,
    koliler, saveKoliler, setCariler, setMuhasebe, setFisDefteri,
  });

  // PARA FİŞİ — ORTAK KAPI (v1.735.0, tek fiş defteri): bir carinin satırları + (para hareketiyse) kasa / banka satırı TEK fişte,
  // numarayı sunucu verir (TH / ÖD / AF / SF …). Cari kartı hareket formu ve sipariş ödemesi buradan; kasa ekranı, gider, virman
  // sonraki adımda. Eskiden cari ve kasa ayağı AYRI yazılıyordu (cari kartında zarfsız): biri düşüp öteki kalabiliyordu.
  // Döner: { no, hareketIdler } ya da null (yazılamadı — ekranda hiçbir şey değişmez, kullanıcı uyarılır). `anahtar`la çift basış yok.
  const paraFisiSuruyorRef = useRef(new Set());
  const paraFisiKes = useCallback(async ({ fis, cariId, hareketler, kasa, cekler, anahtar, hataEtiketi, ekCariler }) => {
    const tarihler = [...(hareketler || []).map((h) => h && h.tarih), ...(Array.isArray(kasa) ? kasa : [kasa]).map((k) => k && k.hareket && k.hareket.tarih),
      ...(ekCariler || []).flatMap((e) => ((e && e.hareketler) || []).map((h) => h && h.tarih))];
    if (donemKilidiEngel(tarihler.filter(Boolean), showToast, hataEtiketi || "Kayıt")) return null;
    if (anahtar && paraFisiSuruyorRef.current.has(anahtar)) return null;
    const kullaniciAd = (aktifKullanici && aktifKullanici.ad) || damgaKullaniciAdi() || null;
    const h = paraFisiYuku({ fis, cariId, hareketler, kasa, cekler, cekOnceki: (muhasebe && muhasebe.cekler) || [], istek: uid("fis"), zaman: new Date().toISOString(), kullaniciAd, ekCariler });
    const cariEski = cariId ? (cariler || []).find((c) => c.id === cariId) : null;   // taban: bekleme ÖNCESİ fotoğraf
    const ekCariEskiler = h.ekCariHareketleri.map((e) => (cariler || []).find((c) => c.id === e.cariId)).filter(Boolean);
    if (anahtar) paraFisiSuruyorRef.current.add(anahtar);
    let r;
    try {
      r = await fisKesGonder(h.yuk);
    } catch (e) {
      // B1 (1.744.265): metin 078 `fisKayitHataMetni` — sunucu reddi "hiçbir değişiklik yapılmadı"; yanıtsız istek işlem kimliğiyle doğrulanır, sonuç
      // belirsizse "Sonuç doğrulanamadı; yeniden kayıt girmeyin", ulaşmadıysa "kaydedilmedi (doğrulandı)".
      showToast(fisKayitHataMetni(hataEtiketi || "Kayıt", e));
      gunlukYaz(`${hataEtiketi || "Para fişi"} kaydedilemedi: ${String((e && e.message) || e).slice(0, 200)}`, "cari", { cariId, tur: fis && fis.tur });
      return null;
    } finally {
      if (anahtar) paraFisiSuruyorRef.current.delete(anahtar);
    }
    const no = r.fisNo;
    const d = (x) => fisYerTutucuDoldur(x, no);
    const yeniHareketler = d(h.cariHareketleri);
    if (cariId && yeniHareketler.length) {
      setCariler((onceki) => {
        const n = (onceki || []).map((c) => (c.id === cariId ? { ...c, hareketler: [...yeniHareketler, ...(c.hareketler || [])] } : c));
        fisKesYerelYaz("cari:data", n);
        return n;
      });
      if (cariEski) fisKesTabaniKur("cariler", [cariEski], [{ ...cariEski, hareketler: [...yeniHareketler, ...(cariEski.hareketler || [])] }]);
    }
    // Fişin öteki carileri (v1.744.35 cari virmanı): her biri kendi satırlarıyla, aynı numarayla.
    const ekYeni = h.ekCariHareketleri.map((e) => ({ cariId: e.cariId, hareketler: d(e.hareketler) }));
    if (ekYeni.length) {
      const ekle = (c) => { const e = ekYeni.find((x) => x.cariId === c.id); return e ? { ...c, hareketler: [...e.hareketler, ...(c.hareketler || [])] } : c; };
      setCariler((onceki) => { const n = (onceki || []).map(ekle); fisKesYerelYaz("cari:data", n); return n; });
      if (ekCariEskiler.length) fisKesTabaniKur("cariler", ekCariEskiler, ekCariEskiler.map(ekle));
    }
    const tumCariHareketleri = [...yeniHareketler, ...ekYeni.flatMap((e) => e.hareketler)];
    const ayaklar = h.ayaklar.map((k) => ({ hesapTur: k.hesapTur, hesapId: k.hesapId, hareket: d(k.hareket) }));
    // Çek kayıtları (v1.738.0): fişle birlikte sunucuda yazıldı — yeni çek eklenir, değişen çek kimliğiyle yerini alır.
    const cekKayitlari = (cekler || []).map(d);
    if (ayaklar.length || cekKayitlari.length) {
      setMuhasebe((onceki) => {
        let n = ayaklar.reduce((m, k) => hesabaHareketEkle(m, k.hesapTur, k.hesapId, k.hareket), onceki);
        if (cekKayitlari.length) {
          const yeniler = new Map(cekKayitlari.map((c) => [String(c.id), c]));
          const eskiIdler = new Set((n.cekler || []).map((c) => String(c.id)));
          n = { ...n, cekler: [...cekKayitlari.filter((c) => !eskiIdler.has(String(c.id))),
            ...(n.cekler || []).map((c) => yeniler.get(String(c.id)) || c)] };
        }
        fisKesYerelYaz("muhasebe:data", n);
        return n;
      });
      fisKesKasaTabaniKur(ayaklar, [], cekKayitlari);
    }
    setFisDefteri((onceki) => [sunucuFisKaydi(h.yuk, no, [], tumCariHareketleri, ayaklar.map((k) => k.hareket)), ...(onceki || [])]);
    gunlukYaz(`Para fişi kesildi: ${(fis && fis.tur) || ""} → ${no}`, "cari", { fisNo: no, cariId, tutar: h.yuk.fis.tutar });
    return { no, hareketIdler: tumCariHareketleri.map((x) => x.id), kasaHareketIdler: ayaklar.map((k) => k.hareket.id) };
  }, [cariler, muhasebe, aktifKullanici, showToast]);
  paraFisiKesRef.current = paraFisiKes;
  // Geri al (bildirimden): sunucu fişi → fis_iptal (100 yetimFisTemizle, sunucu dalı).
  const paraFisiGeriAl = useCallback((sonuc) => () => fisGeriAlRef.current && fisGeriAlRef.current(sonuc.no, sonuc.hareketIdler), []);
  // Ekranlar için: kes + numarayla bildir (Geri al düğmeli). Döner: paraFisiKes sonucu.
  const paraFisiKesBildir = useCallback(async (p) => {
    const sonuc = await paraFisiKes(p);
    // Geri al her fişte (v1.737.0): yalnız kasa satırlı fiş (gider kartı, virman) de `sunucuFisiniIptalEt` ile numarasından bulunur.
    if (sonuc) showToast(`${p.hataEtiketi || "Kayıt"} kaydedildi — ${sonuc.no}`, { geriAl: paraFisiGeriAl(sonuc) });
    return sonuc;
  }, [paraFisiKes, paraFisiGeriAl, showToast]);

  // Bir hareketi (stok veya cari tarafında oluşmuş olsun) her iki taraftan da kaldırır.
  // Stok tarafında bulunursa miktarı geri düşer; cari tarafında bulunursa listeden çıkarır.
  // KASA/BANKA KARŞI KAYDINI TEMİZLER — `muhasebeBagId` ile bağlı olanlar.
  //
  // Kullanıcı (6 Eylül): "Kasa hareketleri fişler ile bağımsız! Fişlerden sildiğim kasadan
  // silinmiyor! Çok önemli bu bağlantılar."
  //
  // SEBEP: bu temizlik `removeHareketEverywhere` (cari kartından tek hareket silme) içinde YAZILI
  // ama `yetimFisTemizle` (Fişler ekranından fişin tamamını silme) içinde YOKTU. İki silme yolu
  // aynı `fisGeriAl` sonucunu alıyor, biri `muhasebeBagIdler`ı uyguluyor diğeri görmezden
  // geliyordu — hareket cariden gidiyor, kasada YETİM kalıyordu ve kasa bakiyesi kalıcı olarak
  // şişik duruyordu.
  //
  // Ortak fonksiyona alındı: notun "aynı şeyi yapan iki yer, ayrışacak iki yer" kuralı. Üçüncü bir
  // silme yolu eklenirse de buradan geçecek.
  //
  // `temel`: temizliğin uygulanacağı muhasebe hâli. Çağıran zaten değiştirilmiş bir hâl
  // tutuyorsa (fiş silerken çek kayıtları da gidiyor) onu vermeli; yoksa mevcut state.
  //
  // SONUCU `setMuhasebe`nin İÇİNDE HESAPLAMIYORUZ: state güncelleyicisi ASENKRON çalışıyor,
  // yani fonksiyon dönerken yeni hâl henüz hazır değil ve diske yazılacak nesne `null` kalıyordu.
  // İlk denemede tam olarak bu oldu — cari hareketi siliniyor, kasa kaydı yerinde duruyordu.
  // MUHASEBE BAĞI TEMİZLEME AYRI DOSYADA (19 Eylül, 2. madde, 8. tur): `085-muhasebe-bagi.jsx`.
  const muhasebeBaglariniTemizle = useMuhasebeBagiTemizle({ muhasebe, setMuhasebe, cariler, showToast });

  const sunucuFisiIptalRef = useRef(null);
  const removeHareketEverywhere = useCallback((hareketId) => {
    // TEK FİŞ DEFTERİ (v1.737.0): hareket bir sunucu fişininse TEK satır silinmez — fiş bütün iptal edilir (iz kalır; plan: "tek
    // hareket silinmez, fiş bütün iptal edilir"). Eski usul kayıt bugünkü yoldan.
    if (fisKesYolu() && sunucuFisiIptalRef.current) {
      const h = [...(stok || []).flatMap((u) => u.hareketler || []), ...(cariler || []).flatMap((c) => c.hareketler || [])].find((x) => x && x.id === hareketId);
      const iptal = h && h.fisNo ? sunucuFisiIptalRef.current(h.fisNo, "Hareket silindi") : null;
      if (iptal) return iptal;
      showToast("Hareketin fiş kaydı doğrulanamadı — hiçbir kayıt silinmedi.");
      return false;
    }
    // TEK KAPI: geri almanın kendisi `fisGeriAl`da. Burada kalan iş çöp kaydı, yazma ve bildirim.
    // `cariHareketindenSiparisDus`: bu yol tek bir hareketi siler ve o hareket yalnızca cari
    // tarafında duruyor olabilir (ürünsüz kayıt); sipariş bağı oradan okunur.
    const sonuc = fisGeriAl({ stok, cariler, siparisler, uretim, muhasebe, koliler, faturalar }, {
      hareketIdler: [hareketId],
      cariHareketindenSiparisDus: true,
      kullanici: (aktifKullanici && aktifKullanici.ad) || null,
    });

    // FATURA KİLİDİ (v1.504.0): faturası kesilmiş fiş silinmez.
    if (sonuc.engel && sonuc.engel.sebep === "fatura-kesildi") {
      showToast(sonuc.engel.mesaj);
      gunlukYaz(`Faturalı fişin hareketi silinmek istendi (reddedildi): ${sonuc.engel.fisNo} · ${sonuc.engel.faturaNo}`, "cari", { fisNo: sonuc.engel.fisNo });
      return;
    }
    // ÇEK KİLİDİ: işlem görmüş çekin giriş hareketi silinmez. Mesaj ne yapılacağını söylüyor.
    if (sonuc.engel && sonuc.engel.sebep === "cek-islemde") {
      showToast(sonuc.engel.mesaj);
      gunlukYaz(`Çeke bağlı hareket silinmek istendi (reddedildi): ${sonuc.engel.cekNo || "no yok"}`, "muhasebe",
        { cekId: sonuc.engel.cekId, durum: sonuc.engel.durum });
      return;
    }

    // ÜRETİM KİLİDİ: üretim fişi buradan silinmez, üretim kartından geri alınır (sıra kontrolü orada).
    if (sonuc.engel && sonuc.engel.sebep === "uretim-fisi") {
      showToast(
        `Bu hareket "${sonuc.engel.uretimNo}" üretiminin "${sonuc.engel.proses || "?"}" prosesine ait — ` +
        `buradan silinemez. Üretim kartından o prosesin teslim alınmasını geri alın (prosesler sondan geriye doğru geri alınır).`
      );
      return;
    }

    // Çöp kayıtları state güncellemesinden ÖNCE alınır (sebep için bkz. 087 silme zincirleri).
    // Hareketler otomatik geri yüklenemez: geri koymak stok/bakiye düzeltmesi de gerektirir ve o
    // arada başka hareketler girmiş olabilir. Kayıt yine de değerli — "bu tutar/miktar nereden
    // gelip nereye gitti?" sorusunun tek cevabı burasıdır.
    sonuc.silinenStokKayitlari.forEach(({ urun: p, hareket: h }) => {
      copaAt("stokHareketi", `${p.ad} · ${h.renk || ""} ${h.beden || ""}`.trim(), h, {
        ozet: `${h.miktar > 0 ? "+" : ""}${h.miktar} — ${h.kaynak || "hareket"}${h.fisNo ? " · " + h.fisNo : ""}`,
        ustKayit: { tur: "urun", id: p.id, ad: p.ad },
        yanEtkiliMi: true,
        geriAlinabilirMi: false,
      });
    });
    sonuc.silinenCariKayitlari.forEach(({ cari: c, hareket: h }) => {
      copaAt("cariHareketi", c.unvan, h, {
        ozet: `${h.yon || ""} ${h.tutar || 0} ${h.paraBirimi || "TRY"}${h.aciklama ? " — " + h.aciklama : ""}${h.fisNo ? " · " + h.fisNo : ""}`,
        ustKayit: { tur: "cari", id: c.id, ad: c.unvan },
        yanEtkiliMi: true,
        geriAlinabilirMi: false,
      });
    });

    // Stok ve cari geri alması TEK ZARFTA (v1.727.0): v2'de tek sunucu işlemi.
    const geriAlYazmalari = [];
    if (sonuc.silinenStok > 0) {
      (sonuc.silinenFisNolar || []).forEach(fisDefterindeIptal);   // defterde iptal işareti (Adım 1)
      setStok(sonuc.stok);
      geriAlYazmalari.push({ anahtar: "stok:items", tablo: "urunler", kayitlar: sonuc.stok, etiket: "Stok kartları" });
    }
    if (sonuc.silinenCari > 0) {
      setCariler(sonuc.cariler);
      geriAlYazmalari.push({ anahtar: "cari:data", tablo: "cariler", kayitlar: sonuc.cariler, etiket: "Cari kartları" });
    }
    if (sonuc.etkilenenSiparisler.size > 0) {
      setSiparisler(sonuc.siparisler);
      geriAlYazmalari.push({ anahtar: "siparis:data", tablo: "siparisler", kayitlar: sonuc.siparisler, etiket: "Siparişler" });   // v1.728.0: aynı zarfta
    }
    // MUHASEBE TEK YAZIMLA. Kasa karşı kaydı ve çek değişikliği AYNI kayda (`muhasebe`) düşüyor.
    // Eskiden önce kasa temizliği yazılıp ardından çek değişikliği `sonuc.muhasebe` ile yazılıyordu:
    // ikincisi kasa temizliğini içermediği için onu EZİYORDU. Temizlik `sonuc.muhasebe` üzerine
    // yapıldığında çek değişikliği de içinde; ayrı bir yazıma gerek kalmıyor.
    // AYNI ZARFTA (v1.729.0): Kasa & Banka v2'deyse kasa satırları stok / cari geri alımıyla tek sunucu işleminde.
    const kasaGeriAl = sonuc.muhasebeBagIdler.length > 0
      ? { tablo: "muhasebe", yaz: (zarf) => muhasebeBaglariniTemizle(sonuc.muhasebeBagIdler, sonuc.muhasebe, { zarf }) }
      : sonuc.cekDegisti ? { tablo: "muhasebe", yaz: (zarf) => saveMuhasebe(sonuc.muhasebe, { zarf }) } : null;
    if (geriAlYazmalari.length || kasaGeriAl) birlikteYaz(geriAlYazmalari, [kasaGeriAl]);
    // ÇEK: harekete bağlı çek kaydı da gider. Ödemesi silinmiş bir çekin vadesi gelince
    // hatırlatılması, kullanıcıyı olmayan bir alacağın peşine düşürürdü.
    sonuc.silinenCekler.forEach((c) => {
      copaAt("cek", `${c.cekNo || "çek"} · ${c.banka || ""}`.trim(), c, {
        ozet: `${c.tip} · ${c.tutar} ${c.paraBirimi || "TRY"} · vade ${c.vadeTarihi || "—"}`,
        yanEtkiliMi: true,
        geriAlinabilirMi: false,
      });
    });
    // İŞLEM hareketi (ciro/iade) silindiyse çek bir önceki durumuna döndü (bkz. `cekIslemGeriAl`).
    sonuc.geriAlinanCekler.forEach((c) => {
      gunlukYaz(`Çek işlemi geri alındı: ${c.cekNo || "no yok"}`, "muhasebe", { cekId: c.id, durum: c.durum });
    });
    if (sonuc.geriAlinanCekler.length > 0) {
      const ilk = sonuc.geriAlinanCekler[0];
      const etiket = ((ilk.gecmis || [])[(ilk.gecmis || []).length - 1] || {}).islem || "İşlem geri alındı";
      showToast(sonuc.geriAlinanCekler.length === 1
        ? `${etiket} — ${ilk.cekNo || "çek"} yeniden "${ilk.durum}"`
        : `${sonuc.geriAlinanCekler.length} çekin işlemi geri alındı`);
    }
    // (Muhasebe yazması yukarıda, stok / cari geri alımıyla aynı zarfta.)
    // KOLİ: sevkiyat fişi geri alınınca koli yeniden "Hazır" olur ve tekrar okutulabilir.
    if (sonuc.etkilenenKoliler.length > 0) {
      saveKoliler(sonuc.koliler);
      showToast(`${sonuc.etkilenenKoliler.length} koli "Hazır" durumuna döndü`);
    }
    // ÜRETİM: hareket bir üretim fişine aitse o prosesin "teslim alındı" işareti de geri alınır.
    // Aksi halde mal stoğa geri gelir ama üretim kartında proses bitmiş görünür.
    if (sonuc.etkilenenUretimler.size > 0) {
      setUretim(sonuc.uretim);
      yazimiIzle(tabloYaz("uretim:siparisler", "uretim", sonuc.uretim), "Üretim", sonuc.uretim);
    }
    if (sonuc.etkilenenSiparisler.size > 0 || sonuc.etkilenenUretimler.size > 0) {
      showToast(
        "Hareket; stok, cari" +
        (sonuc.etkilenenSiparisler.size > 0 ? ", sipariş" : "") +
        (sonuc.etkilenenUretimler.size > 0 ? ", üretim" : "") +
        " kayıtlarından birlikte silindi"
      );
    }
  }, [faturalar, showToast, copaAt, stok, cariler, siparisler, uretim, muhasebe, saveMuhasebe, koliler, saveKoliler, muhasebeBaglariniTemizle, aktifKullanici, fisDefterindeIptal]);

  // ÇEKİ BAĞLI GİRİŞ HAREKETİYLE BİRLİKTE SİL.
  //
  // Çek ekranından silinen çekin DOĞDUĞU cari hareketi (tahsilat/ödeme) caride kalıyordu: çek
  // gidiyor, bakiyeyi değiştirmiş "Çek No …" satırı ekstrede yetim duruyordu. Değişmez kuralın
  // ters yönü — silme hangi uçtan başlarsa başlasın aynı kapıdan geçmeli.
  //
  // İKİNCİ BİR SİLME MANTIĞI YAZILMADI: hareket `removeHareketEverywhere` ile siliniyor, çek de
  // `fisGeriAl`ın çek tarafında onunla birlikte gidiyor (çöp kaydı dahil). Buradaki iş yalnız
  // hareketi bulmak ve ne olduğunu söylemek.
  //
  // `false` dönerse çağıran çeki tek başına siler: bağlı hareket yoksa (kimliksiz eski kayıt ya da
  // hareket zaten silinmiş) silinecek başka bir şey de yoktur.
  const cekHareketiyleSil = useCallback((cekId) => {
    const cek = ((muhasebe && muhasebe.cekler) || []).find((c) => c.id === cekId);
    if (!cek || !cek.hareketId) return false;
    const sahip = cariler.find((c) => (c.hareketler || []).some((h) => h.id === cek.hareketId));
    if (!sahip) return false;
    const hareket = sahip.hareketler.find((h) => h.id === cek.hareketId);
    removeHareketEverywhere(cek.hareketId);
    showToast(`Çek ve bağlı ${hareket.islemTipi || "cari"} hareketi (${hareket.fisNo || "fiş no yok"} · ${sahip.unvan}) birlikte silindi`);
    return true;
  }, [muhasebe, cariler, removeHareketEverywhere, showToast]);

  // Bir cariyi (hareketleri varsa) siler — önce o cariye ait TÜM hareketleri (removeHareketEverywhere
  // ile aynı güvenli, sıralı, fonksiyonel state güncelleme deseniyle) temizler, sonra cariyi siler.
  // Bu iki adım aynı anda karışık şekilde yapılırsa (biri fonksiyonel, biri doğrudan state ataması)
  // React'ın state güncellemelerini işleme sırası yüzünden bazı hareketler "geri gelebilir" — o yüzden
  // cari silme işlemi de aynı fonksiyonel (prev => ...) desenle, hareket silmelerin ARDINDAN kuyruğa girer.
  // Adı geriye dönük uyumluluk için korunuyor ama artık CASCADE DEĞİL, KORUMALI silme yapıyor.
  // Buraya yalnızca yönetici onayından geçen istekler düşüyor; onay bile hareketi olan bir cariyi
  // sildiremez. Aksi halde yetkisiz kullanıcı, doğrudan yapamadığı silmeyi onay üzerinden
  // yaptırarak politikayı dolanabilirdi — ürün tarafında da aynı arka kapı kapatıldı.
  // SİLME ZİNCİRLERİ AYRI DOSYADA (19 Eylül, 2. madde, 7. tur): `087-silme-zinciri.jsx`.
  const { cariSilCascade, urunSilCascade, siparisKapat } = useSilmeZincirleri({
    cariler, copaAt, showToast, siparisler, stok, uretim, koliler, stokRezervasyonlari, aktifKullanici,
    fisDefteriniDonustur, setCariler, setStok, setSiparisler, setUretim, setKoliler, setStokRezervasyonlari,
  });

  // ONAY SİSTEMİNİN İŞ KANCALARI: zincirler ve üretim silme burada hazır olduğuna göre ref
  // doldurulabilir. Onay ekranından "onayla" denince hook bunları ref üzerinden çağırıyor.
  onayIsleriRef.current = { urunSilCascade, cariSilCascade, siparisKapat, uretimSil, copaAt };

  // Kaynağı (sipariş/üretim) artık var olmayan "yetim" bir fişi tamamen temizler — o fişe ait TÜM
  // stok ve cari hareketlerini siler, stok miktarlarını da (o hareketlerin etkisini geri alarak) düzeltir.
  // SUNUCU FİŞİNİ İPTAL ET (v1.737.0 — fiş geri alma, Fişler ekranı, cari ekstresi, kasa hareketi silme, gelir/gider silme ortak).
  // Fiş tek tek hareket silinerek değil, sunucuda İPTAL edilerek geri alınır: fiş, bağlı makbuzu ve bütün satırları (stok, cari,
  // kasa) tek işlemde; satırlar silinmez, iz kalır. Satırlar NUMARADAN bulunur (fiş ve bağlı makbuzun numarası) — çağıranın verdiği
  // kimlikler de katılır. Hesap `fisGeriAl`ın (sipariş karşılananı, kasa bağı, kilitler); kasa satırları ayrıca numarayla kalkar
  // (gider kartı / virman satırının cari bağı yok). Sunucu iptal edince yerel durum uygulanır, edemezse hiçbir şey değişmez.
  // Döner: true (iptal edildi) / false.
  const sunucuFisiniIptalEt = useCallback(async (sunucuFisi, fis) => {
    if (sunucuFisi.iptal) { showToast(`"${sunucuFisi.fisNo}" zaten iptal edilmiş`); return false; }
    const nolar = new Set([sunucuFisi.fisNo, sunucuFisi.bagliFis].filter(Boolean));
    const idler = new Set(((fis && fis.hareketler) || []).map((h) => h && h.id).filter(Boolean));
    (stok || []).forEach((u) => (u.hareketler || []).forEach((h) => { if (nolar.has(h.fisNo)) idler.add(h.id); }));
    (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => { if (nolar.has(h.fisNo)) idler.add(h.id); }));
    const kasaSatirlari = [];
    [...((muhasebe && muhasebe.kasalar) || []), ...((muhasebe && muhasebe.bankalar) || [])]
      .forEach((hs) => (hs.hareketler || []).forEach((h) => { if (nolar.has(h.fisNo)) kasaSatirlari.push(h); }));
    if (donemKilidiEngel(kasaSatirlari.map((h) => h.tarih), showToast, "Silme")) return false;
    const sonuc = fisGeriAl({ stok, cariler, siparisler, uretim, muhasebe, koliler, faturalar }, {
      hareketIdler: [...idler], kullanici: (aktifKullanici && aktifKullanici.ad) || null,
    });
    if (sonuc.engel) {
      const e = sonuc.engel;
      showToast(e.mesaj || (e.sebep === "uretim-fisi"
        ? `"${sunucuFisi.fisNo}" bir üretim fişi ("${e.uretimNo}" · ${e.proses || "?"}) — buradan iptal edilemez. Üretim kartından prosesin teslim alınmasını geri alın.`
        : `"${sunucuFisi.fisNo}" iptal edilemedi (${e.sebep})`));
      gunlukYaz(`Sunucu fişi iptali reddedildi: ${sunucuFisi.fisNo} (${e.sebep})`, "stok", { fisNo: sunucuFisi.fisNo });
      return false;
    }
    if (sonuc.silinenStok === 0 && sonuc.silinenCari === 0 && kasaSatirlari.length === 0) {
      showToast(`⚠ "${sunucuFisi.fisNo}" fişinin satırları bu cihazda bulunamadı — sayfayı yenileyip tekrar deneyin.`);
      return false;
    }
    const etkSip = fisKesEtkilenen(siparisler, sonuc.siparisler, [...sonuc.etkilenenSiparisler]);
    // Taban için eski / yeni hâller bekleme ÖNCESİ (geri almayı hesaplayan fotoğraf).
    const etkStok = fisKesEtkilenen(stok, sonuc.stok, fisKesDegisenIdler(stok, sonuc.stok));
    const etkCari = fisKesEtkilenen(cariler, sonuc.cariler, fisKesDegisenIdler(cariler, sonuc.cariler));
    const altSatirlar = etkSip.yeniler.flatMap((x) => fisKesSiparisKalemleri(x, (x.kalemler || []).map((k) => k.id)));
    // Kasa: cari bağlı satırlar (muhasebeBagId) + numarası bu fişin olan satırlar.
    const k = kasadanBaglariCikar(sonuc.muhasebe, sonuc.muhasebeBagIdler);
    const kasaNoIdleri = new Set(kasaSatirlari.map((h) => String(h.id)));
    const temizle = (liste) => (liste || []).map((hs) => ({ ...hs, hareketler: (hs.hareketler || []).filter((h) => !kasaNoIdleri.has(String(h.id))) }));
    let yeniMuhasebe = kasaNoIdleri.size ? { ...k.muhasebe, kasalar: temizle(k.muhasebe.kasalar), bankalar: temizle(k.muhasebe.bankalar) } : k.muhasebe;
    // ÇEK TAHSİLİ GERİ (v1.739.0): iptal edilen kasa satırı bir çekin tahsil kaydıysa çek bir önceki durumuna döner (205 hareketSil'deki
    // kuralın aynısı — `cekIslemGeriAl`). fisGeriAl yalnız cari satırlarına bakıyor.
    let kasaCekiDegisti = false;
    if (kasaNoIdleri.size && (yeniMuhasebe.cekler || []).length) {
      const cekler2 = yeniMuhasebe.cekler.map((c) => {
        const geri = cekIslemGeriAl(c, kasaNoIdleri, { kullanici: (aktifKullanici && aktifKullanici.ad) || null });
        if (!geri) return c;
        kasaCekiDegisti = true;
        gunlukYaz(`Çek işlemi geri alındı (fiş iptali): ${c.cekNo || "no yok"}`, "muhasebe", { cekId: c.id, durum: geri.durum });
        return geri;
      });
      if (kasaCekiDegisti) yeniMuhasebe = { ...yeniMuhasebe, cekler: cekler2 };
    }
    const cekDegisti = sonuc.cekDegisti || kasaCekiDegisti;
    const kasaSilinen = [...new Set([...k.silinen, ...kasaNoIdleri])];
    let iptalYaniti = null;
    try {
      // Karşılanan DEĞİŞİMİ de gider (v1.742.2, R1): fişin düşürdüğü adet (`kalemDusumu`, kırpmasız). v1.743.0 (F1) sunucusu artışı
      // yok sayar ve karşılananı hareketlerden hesaplar; alan 1.742.2 / 1.742.3 sunucusu için duruyor.
      const kalemArtisi = fisKesKalemArtisi(Object.entries(sonuc.kalemDusumu || {}).map(([a, d]) => ({ id: a.split("|")[1], miktar: -d })));
      iptalYaniti = await fisIptalGonder(sunucuFisi.fisNo, (fis && fis.sebep) || "Geri alındı", altSatirlar.length ? { siparis_kalemleri: { satirlar: altSatirlar, artis: kalemArtisi } } : null);
    } catch (e) {
      showToast(`"${sunucuFisi.fisNo}" iptal edilemedi — hiçbir değişiklik yapılmadı (${String((e && e.message) || e).slice(0, 160)})`);
      return false;
    }
    if (etkStok.yeniler.length) {
      setStok(sonuc.stok, { buluttan: true });
      fisKesYerelYaz("stok:items", sonuc.stok);
      fisKesTabaniKur("urunler", etkStok.eskiler, stokMiktarlariniHesapla(etkStok.yeniler));
    }
    if (etkCari.yeniler.length) {
      setCariler(sonuc.cariler);
      fisKesYerelYaz("cari:data", sonuc.cariler);
      fisKesTabaniKur("cariler", etkCari.eskiler, etkCari.yeniler);
    }
    const sunucuCekleri = iptalYaniti && iptalYaniti.cekler;
    if (Array.isArray(sunucuCekleri) && sunucuCekleri.length) {
      const degisen = new Map(sunucuCekleri.map((c) => [String(c.id), c.veri]));
      yeniMuhasebe = { ...yeniMuhasebe, cekler: (yeniMuhasebe.cekler || [])
        .filter((c) => !degisen.has(String(c.id)) || degisen.get(String(c.id)))
        .map((c) => degisen.has(String(c.id)) ? degisen.get(String(c.id)) : c) };
      // Önceki durum yerel geri alma hesabında silinmişse sunucu kaydını geri ekle.
      for (const c of sunucuCekleri) if (c.veri && !yeniMuhasebe.cekler.some((x) => String(x.id) === String(c.id))) yeniMuhasebe.cekler.push(c.veri);
      const taban = tekilTabanOku("muhasebe");
      if (taban) tekilTabanAyarla("muhasebe", { ...taban, cekler: [
        ...(taban.cekler || []).filter((c) => !degisen.has(String(c.id))), ...sunucuCekleri.filter((c) => c.veri).map((c) => c.veri) ] });
    }
    if (kasaSilinen.length || cekDegisti || (sunucuCekleri && sunucuCekleri.length)) {
      setMuhasebe(yeniMuhasebe);
      fisKesYerelYaz("muhasebe:data", yeniMuhasebe);
      fisKesKasaTabaniKur([], kasaSilinen);
      // Çek değişikliği (iade / ciro / tahsil geri) fiş satırı değil — bugünkü yoldan.
      if (cekDegisti && !Array.isArray(sunucuCekleri)) yazimiIzle(tekilYaz("muhasebe:data", "muhasebe", yeniMuhasebe), "Muhasebe", yeniMuhasebe);
    }
    if (etkSip.yeniler.length > 0) {
      // Karşılanan SUNUCUNUN değeri (v1.743.0, F1): fis_iptal yanıtındaki `kalemler` (eski sunucuda yok → fisGeriAl hesabı aynen).
      const kalemlerS = iptalYaniti && iptalYaniti.kalemler;
      const siparislerS = fisKesKalemleriUygula(sonuc.siparisler, kalemlerS);
      fisKesTabaniKur("siparisler", etkSip.eskiler, fisKesKalemleriUygula(etkSip.yeniler, kalemlerS), { anaDahil: false });
      setSiparisler(siparislerS);
      yazimiIzle(tabloYaz("siparis:data", "siparisler", siparislerS), "Siparişler", siparislerS);
    }
    const iptalZamani = new Date().toISOString();
    setFisDefteri((onceki) => (onceki || []).map((f) => (f && nolar.has(f.fisNo) && !f.iptal ? { ...f, iptal: true, iptalZamani } : f)));
    if (sonuc.etkilenenKoliler.length > 0) { setKoliler(sonuc.koliler); yazimiIzle(tekilYaz("koli:data", "koliler", sonuc.koliler), "Koliler", sonuc.koliler); }
    sonuc.silinenCariKayitlari.forEach(({ cari: c, hareket: h }) => gunlukYaz(`Fiş iptal — cari satırı: ${c.unvan} ${h.yon || ""} ${h.tutar || 0}`, "cari", { fisNo: sunucuFisi.fisNo }));
    gunlukYaz(`Fiş iptal edildi: ${sunucuFisi.fisNo}${sunucuFisi.bagliFis ? ` + ${sunucuFisi.bagliFis}` : ""}`, "stok",
      { fisNo: sunucuFisi.fisNo, bagliFisNo: sunucuFisi.bagliFis || null, stokHareketi: sonuc.silinenStok, cariHareketi: sonuc.silinenCari, kasaHareketi: kasaSilinen.length });
    // v1.744.41: sunucu "zaten iptal" dediyse bu işlem yeni bir şey değiştirmedi — ileti bunu söyler (satırlar ekrandan yine kalkar:
    // sunucuda da iptaller).
    showToast(`"${sunucuFisi.fisNo}" ${iptalYaniti && iptalYaniti.zatenIptal ? "zaten iptal edilmişti (başka cihazdan ya da önceki denemede) — ekran güncellendi" : "iptal edildi"}${sunucuFisi.bagliFis ? ` (bağlı ${sunucuFisi.bagliFis} de)` : ""} — `
      + [sonuc.silinenStok ? `${sonuc.silinenStok} stok` : "", sonuc.silinenCari ? `${sonuc.silinenCari} cari` : "", kasaSilinen.length ? `${kasaSilinen.length} kasa` : ""].filter(Boolean).join(", ") + " satırı");
    return true;
  }, [faturalar, stok, cariler, siparisler, uretim, muhasebe, koliler, showToast, aktifKullanici]);

  // Ekranlar için (kasa hareketi silme, gelir/gider silme): numara bir sunucu fişininse onu iptal eder (Promise<bool>), değilse null
  // döner — çağıran bugünkü yoldan devam eder (eski usul kayıt).
  const sunucuFisiIptal = useCallback((fisNo, sebep) => {
    if (!fisKesYolu()) return null;
    const f = fisNo && (fisDefteri || []).find((x) => x && x.sunucu && x.fisNo === fisNo);
    if (f) return sunucuFisiniIptalEt(f, { sebep });
    // Bayat/eksik yerel defter eski satır silme yolunu açamaz. Önce sunucudaki fiş doğrulanır.
    return (async () => {
      try {
        const fisler = await sunucuFisleriniOku();
        const bulunan = (fisler || []).find((x) => x.fisNo === fisNo);
        if (bulunan) return sunucuFisiniIptalEt(bulunan, { sebep });
      } catch (e) { /* kayıtlar korunur; kullanıcı yenileyebilir */ }
      showToast("Fiş kaydı doğrulanamadı — hiçbir kayıt silinmedi. Listeyi yenileyip tekrar deneyin.");
      return false;
    })();
  }, [fisDefteri, sunucuFisiniIptalEt, showToast]);
  sunucuFisiIptalRef.current = sunucuFisiIptal;   // removeHareketEverywhere bu kancadan ÖNCE tanımlı
  const sunucuFisiMi = useCallback((fisNo) => !!(fisNo && fisKesYolu() && (fisDefteri || []).some((x) => x && x.sunucu && x.fisNo === fisNo)), [fisDefteri]);
  // İRSALİYE BİLGİSİ (v1.739.0, 239 Sevkiyat Merkezi): sunucu fişinde satır yerinde değiştirilmez (kurallar açılınca reddedilir) —
  // bilgi fişin BAŞLIĞINA (`fis_bilgi`: ek.irsaliye) yazılır; ekranda cari satırında da görünür (yalnız bu cihazın kopyası + taban,
  // yeniden gönderilmez). Eski usul fişte bugünkü yol (cari satırına). Döner: true / false.
  const fisIrsaliyeKaydet = useCallback(async (fisNo, cariId, irsaliye) => {
    // fis-muaf: satış fişinin cari satırı (irsaliye) — üretim işçiliği ("-İşçilik" eki) bu yola gelmez.
    const isle = (c) => (c.id !== cariId ? c : { ...c, hareketler: (c.hareketler || []).map((h) => (h.fisNo === fisNo && !h.muhasebeBagId ? { ...h, irsaliye } : h)) });
    if (!sunucuFisiMi(fisNo)) { saveCariler((cariler || []).map(isle)); return true; }
    const eski = (cariler || []).find((c) => c.id === cariId);
    try {
      await supabaseIstek("rpc/fis_bilgi", { method: "POST", body: JSON.stringify({ p: { no: fisNo, ek: { irsaliye } } }) });
    } catch (e) {
      showToast(`İrsaliye bilgisi kaydedilemedi (${String((e && e.message) || e).slice(0, 160)})`);
      return false;
    }
    if (eski) {
      const yeni = isle(eski);
      setCariler((onceki) => { const n = degisenKayitlariBirlestir(onceki, [eski], [yeni]); fisKesYerelYaz("cari:data", n); return n; });
      fisKesTabaniKur("cariler", [eski], [yeni]);
    }
    setFisDefteri((onceki) => (onceki || []).map((f) => (f && f.fisNo === fisNo ? { ...f, ek: { ...(f.ek || {}), irsaliye } } : f)));
    return true;
  }, [cariler, sunucuFisiMi, showToast, saveCariler]);

  const yetimFisTemizle = useCallback(async (fis) => {
    // KAPALI DÖNEM FİŞİ SİLİNMEZ: fişin cari/stok hareketlerinden biri kapalı dönemdeyse (id ya da fiş no ile bulunur).
    {
      const idler = new Set(((fis && fis.hareketler) || []).map((h) => h.id));
      const tarihler = [];
      (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => { if (idler.has(h.id) || (fis && fis.fisNo && h.fisNo === fis.fisNo)) tarihler.push(h.tarih); }));
      (stok || []).forEach((u) => (u.hareketler || []).forEach((h) => { if (idler.has(h.id) || (fis && fis.fisNo && h.fisNo === fis.fisNo)) tarihler.push(h.tarih); }));
      if (donemKilidiEngel(tarihler, showToast, "Silme")) return;
    }
    // SUNUCU FİŞİ (v1.732.0; v1.737.0'da en başa alındı): fiş defteri tablosunda kesilmiş fiş satır satır silinmez, sunucuda İPTAL
    // edilir (`sunucuFisiniIptalEt`). Yalnız kasa satırlı fiş (virman, gider) aşağıdaki "eşleşme yok" kontrolüne takılıyordu.
    {
      const sunucuFisi = fisKesYolu() && fis && fis.fisNo && (fisDefteri || []).find((f) => f && f.sunucu && f.fisNo === fis.fisNo);
      if (sunucuFisi) return sunucuFisiniIptalEt(sunucuFisi, fis);
      if (fisKesYolu()) return sunucuFisiIptal(fis && fis.fisNo, (fis && fis.sebep) || "Geri alındı");
    }
    // Bu fonksiyon eskiden mesajı KOŞULSUZ basıyordu: hiçbir hareket eşleşmese bile "temizlendi"
    // diyordu. Kullanıcı temizlendiğini sanıp fişin listede durmasına anlam veremiyordu.
    // Artık her dal kendi gerçeğini söylüyor.
    const hareketIdler = (fis.hareketler || []).map((h) => h.id).filter(Boolean);
    if (hareketIdler.length === 0) {
      showToast(`"${fis.fisNo || "?"}" fişindeki hareketlerin kimliği yok — silinecek kayıt bulunamadı.`);
      gunlukYaz(`Yetim fiş temizlenemedi (kimliksiz): ${fis.fisNo || "?"}`, "stok", { fisNo: fis.fisNo || null });
      return;
    }

    // TEK KAPI: geri almanın kendisi `fisGeriAl`da (sipariş `karsilanan` düşümü ve `esId` kardeş
    // kaydının silinmesi dahil). Burada kalan iş çöp kaydı, yazma ve bildirim.
    const sonuc = fisGeriAl({ stok, cariler, siparisler, uretim, muhasebe, koliler, faturalar }, {
      hareketIdler, kullanici: (aktifKullanici && aktifKullanici.ad) || null,
    });

    // FATURA KİLİDİ — bkz. removeHareketEverywhere.
    if (sonuc.engel && sonuc.engel.sebep === "fatura-kesildi") {
      showToast(sonuc.engel.mesaj);
      gunlukYaz(`Faturalı fiş silinmek istendi (reddedildi): ${sonuc.engel.fisNo} · ${sonuc.engel.faturaNo}`, "cari", { fisNo: sonuc.engel.fisNo });
      return;
    }
    // ÇEK KİLİDİ — bkz. removeHareketEverywhere.
    if (sonuc.engel && sonuc.engel.sebep === "cek-islemde") {
      showToast(sonuc.engel.mesaj);
      gunlukYaz(`Çeke bağlı fiş silinmek istendi (reddedildi): ${fis.fisNo || "?"}`, "muhasebe",
        { fisNo: fis.fisNo || null, cekId: sonuc.engel.cekId, durum: sonuc.engel.durum });
      return;
    }

    // ÜRETİM KİLİDİ — bkz. removeHareketEverywhere. Üretim fişleri (çıkış / işçilik / mamul girişi)
    // Fişler ekranından temizlenmez: prosesler sıralı ilerler ve geri alma da sondan geriye doğru
    // yapılmalıdır. O kontrol üretim kartında; burada delinmesin diye kapı reddediyor.
    if (sonuc.engel && sonuc.engel.sebep === "uretim-fisi") {
      showToast(
        `"${fis.fisNo || "?"}" bir üretim fişi ("${sonuc.engel.uretimNo}" · ${sonuc.engel.proses || "?"}) — ` +
        `buradan temizlenemez. Üretim kartından prosesin teslim alınmasını geri alın; prosesler sondan geriye doğru geri alınır.`
      );
      gunlukYaz(`Üretim fişi Fişler ekranından silinmek istendi (reddedildi): ${fis.fisNo || "?"}`, "stok",
        { fisNo: fis.fisNo || null, uretimNo: sonuc.engel.uretimNo });
      return;
    }

    // ÇÖP KUTUSU — silinen cari hareketleri geri alınabilir kalsın.
    sonuc.silinenCariKayitlari.forEach(({ cari: c, hareket: h }) => {
      copaAt("cariHareketi", c.unvan, h, {
        ozet: `${h.yon || ""} ${h.tutar || 0} ${h.paraBirimi || "TRY"}${h.aciklama ? " — " + h.aciklama : ""}${h.fisNo ? " · " + h.fisNo : ""}`,
        ustKayit: { tur: "cari", id: c.id, ad: c.unvan },
        yanEtkiliMi: true,
        geriAlinabilirMi: false,
      });
    });

    // HİÇBİR EŞLEŞME YOK. Sessizce "oldu" demek yerine teşhis için gereken sayıyı veriyoruz: fişte
    // kaç hareket kimliği var ve hiçbiri bulunamadı. Bu, fişin ekrandaki hâliyle depodaki hâli
    // arasında bir kopukluk olduğunu söyler.
    if (sonuc.silinenStok === 0 && sonuc.silinenCari === 0) {
      showToast(
        `⚠ "${fis.fisNo || "?"}" temizlenemedi — fişteki ${sonuc.hareketIdler.size} hareketin hiçbiri ` +
        `stok/cari kayıtlarında bulunamadı. Sayfayı yenileyip tekrar deneyin; sorun sürerse bildirin.`
      );
      gunlukYaz(`Yetim fiş temizlenemedi (eşleşme yok): ${fis.fisNo || "?"}`, "stok",
        { fisNo: fis.fisNo || null, aranan: sonuc.hareketIdler.size });
      return;
    }

    // Yazmalar BEKLENİR. "Temizlendi" mesajı ancak buluta gerçekten yazıldıktan sonra verilir;
    // aksi halde kullanıcı silindiğini sanıp diğer bilgisayarda fişi görmeye devam ederdi.
    const sonuclar = [];
    (sonuc.silinenFisNolar || []).forEach(fisDefterindeIptal);   // defterde iptal işareti (Adım 1)
    // Stok ve cari TEK ZARFTA (v1.727.0) — sıralı `await` zarfı kilitlerdi; ikisi birlikte başlatılıp birlikte beklenir.
    const geriAlYazmalari = [];
    if (sonuc.silinenStok > 0) { setStok(sonuc.stok); geriAlYazmalari.push({ anahtar: "stok:items", tablo: "urunler", kayitlar: sonuc.stok }); }
    if (sonuc.silinenCari > 0) { setCariler(sonuc.cariler); geriAlYazmalari.push({ anahtar: "cari:data", tablo: "cariler", kayitlar: sonuc.cariler }); }
    if (sonuc.etkilenenSiparisler.size > 0) { setSiparisler(sonuc.siparisler); geriAlYazmalari.push({ anahtar: "siparis:data", tablo: "siparisler", kayitlar: sonuc.siparisler }); }   // v1.728.0: aynı zarfta
    // Kasa karşı kaydı (peşin kısım) ve çek değişikliği de aynı zarfta (v1.729.0) — Kasa & Banka v2'deyse tek sunucu işlemi.
    // TEK YAZIM: temizlik `sonuc.muhasebe` üzerine yapılıyor, yani çek değişikliği de içinde.
    const kasaTemizligi = sonuc.muhasebeBagIdler.length > 0
      ? { tablo: "muhasebe", yaz: (zarf) => muhasebeBaglariniTemizle(sonuc.muhasebeBagIdler, sonuc.muhasebe, { zarf }) }
      : sonuc.cekDegisti
        ? { tablo: "muhasebe", yaz: (zarf) => { setMuhasebe(sonuc.muhasebe); return tekilYaz("muhasebe:data", "muhasebe", sonuc.muhasebe, { zarf }); } }
        : null;
    if (geriAlYazmalari.length || kasaTemizligi) sonuclar.push(...(await birlikteYaz(geriAlYazmalari, [kasaTemizligi])).sonuclar);
    // ÇEK: fişe bağlı çek kayıtları gider, ciro fişi silindiyse çek portföye döner
    // (bkz. removeHareketEverywhere).
    sonuc.silinenCekler.forEach((c) => {
      copaAt("cek", `${c.cekNo || "çek"} · ${c.banka || ""}`.trim(), c, {
        ozet: `${c.tip} · ${c.tutar} ${c.paraBirimi || "TRY"} · vade ${c.vadeTarihi || "—"}`,
        yanEtkiliMi: true,
        geriAlinabilirMi: false,
      });
    });
    sonuc.geriAlinanCekler.forEach((c) => {
      gunlukYaz(`Çek işlemi geri alındı: ${c.cekNo || "no yok"}`, "muhasebe", { cekId: c.id, fisNo: fis.fisNo || null });
    });
    // KASA/BANKA KARŞI KAYDI — BU SATIR EKSİKTİ. Fişten silinen bir peşin tahsilat/ödeme cariden
    // gidiyor ama kasada yetim kalıyordu (kullanıcı bildirdi, 6 Eylül). (Yazma yukarıda, stok / cariyle aynı zarfta.)
    // KOLİ: bkz. removeHareketEverywhere.
    if (sonuc.etkilenenKoliler.length > 0) {
      setKoliler(sonuc.koliler);
      sonuclar.push(await tekilYaz("koli:data", "koliler", sonuc.koliler));
    }
    // ÜRETİM: üretim fişi silindiyse prosesin ilerlemesi de geri alınır (bkz. fisGeriAl).
    if (sonuc.etkilenenUretimler.size > 0) { setUretim(sonuc.uretim); sonuclar.push(await tabloYaz("uretim:siparisler", "uretim", sonuc.uretim)); }
    const basarisiz = sonuclar.filter((r) => r && r.ok === false);

    gunlukYaz(
      basarisiz.length ? `Yetim fiş temizleme YARIM KALDI: ${fis.fisNo || "?"}` : `Yetim fiş temizlendi: ${fis.fisNo || "?"}`,
      "stok",
      { fisNo: fis.fisNo || null, stokHareketi: sonuc.silinenStok, cariHareketi: sonuc.silinenCari,
        siparisKalemi: Object.keys(sonuc.kalemDusumu).length, uretim: sonuc.etkilenenUretimler.size,
        basarisizYazma: basarisiz.length }
    );

    if (basarisiz.length > 0) {
      showToast(
        `⚠ "${fis.fisNo || "?"}" bu bilgisayarda temizlendi ama BULUTA YAZILAMADI ` +
        `(${basarisiz[0].hata}). Diğer bilgisayarlarda fiş durmaya devam eder. Sayfayı yenileyip tekrar deneyin.`
      );
      return;
    }
    showToast(
      `"${fis.fisNo || "?"}" temizlendi — ${sonuc.silinenStok} stok, ${sonuc.silinenCari} cari hareketi silindi` +
      (Object.keys(sonuc.kalemDusumu).length > 0 ? `, ${Object.keys(sonuc.kalemDusumu).length} sipariş kalemi geri alındı` : "") +
      (sonuc.etkilenenUretimler.size > 0 ? ", üretim ilerlemesi geri alındı" : "") +
      (sonuc.geriAlinanCekler.length > 0 ? `, ${sonuc.geriAlinanCekler.length} çekin işlemi geri alındı (önceki durumuna döndü)` : "")
    );
  }, [faturalar, stok, cariler, siparisler, uretim, muhasebe, koliler, showToast, copaAt, muhasebeBaglariniTemizle, aktifKullanici, fisDefterindeIptal, fisDefteri, sunucuFisiniIptalEt, sunucuFisiIptal]);
  // Toast'taki "Geri al" düğmesi fiş numarasıyla buraya gelir.
  useEffect(() => {
    fisGeriAlRef.current = (fisNo, hareketIdler) => {
      // Kimlikler verilmişse deftere bakılmaz; yoksa defterden aranır.
      const fis = (hareketIdler && hareketIdler.length > 0)
        ? { fisNo, hareketler: hareketIdler.map((id) => ({ id })) }
        : (fisDefteri || []).find((f) => f && f.fisNo === fisNo && !f.iptal);
      if (!fis) { showToast(`${fisNo} fişi bulunamadı — geri alınamadı`); return; }
      yetimFisTemizle(fis);
    };
  }, [fisDefteri, yetimFisTemizle, showToast]);

  // Bir siparişten seçilen kalemler için stok hareketi + cari hareketi oluşturur,
  // karşılanan miktarları günceller ve duruma göre siparişi otomatik tamamlar/kısmi işaretler.
  // ADIM 3 (15 Eylül): ARTIK ATOMİK. Eskiden bütün gövde `setSiparisler` güncelleyicisinin İÇİNDE
  // çalışıyordu; orada `await` edilemediği için fiş defterine yazma ancak güncelleme bittikten
  // SONRA yapılabiliyordu — yani "defter yazılamazsa hiçbir şey olmasın" güvencesi bu yolda yoktu.
  //
  // Şimdi sıra: (1) hesap (saf, hiçbir state'e dokunmaz) → (2) fiş defterine TEK yazma →
  // (3) başarısızsa ÇIK, hiçbir yan etki uygulanmaz → (4) başarılıysa sipariş/stok/cari/koli
  // güncellenir. Güncelleyici içinde `siparisler` yerine state'in kendisi okunuyor: düğmeye
  // basıldığı anda güncel olan odur, ve iki teslim aynı anda yapılmıyor.
  // SİPARİŞ TESLİM ALMA AYRI DOSYADA (19 Eylül, 2. madde, 10. tur): `081-siparis-teslim.jsx`.
  const siparisGerceklestir = useSiparisTeslim({
    siparisler, stok, cariler, muhasebe, koliler, showToast, aktifKullanici, saveKoliler, fisDefterineKayitYaz, setSiparisler, setStok, setCariler,
    tanimlar, setFisDefteri, fisGeriAlRef,
  });

  // Her modülün atölye paletinden kendine özgü vurgu rengi — gezinme ve başlıkta kullanılır.
  // Bir siparişe yönlendirirken tipine göre doğru ana sekme açılır: alış siparişleri artık
  // "Satın Alma" sekmesinde yaşıyor ve "siparis" sekmesinde hiç görünmüyor.
  const sipariseGit = useCallback((siparisId) => {
    setSiparisHedefId(siparisId);
    const hedef = siparisler.find((x) => x.id === siparisId);
    setTab(hedef && hedef.tip === "Alış" ? "satinalma" : "siparis");
  }, [siparisler]);
  // SİPARİŞİ AYRI SEKMEDE AÇ (v1.744.26 — kullanıcı: "stok kartı içerisinden siparişlere tıklayınca … siparişi filtreleyip
  // açıyor, sekme olarak açsın; sekmedeki siparişi kapatınca geri stoğa dönsün"). `sipariseGit` sipariş LİSTESİNE gidip
  // aramayı süzüyordu: kayıt sekmesi açılmıyor, şeritte etkin görünen hâlâ ürün sekmesiydi. Burada siparişin kendi penceresi
  // açılır — başlık ve sahip modül (`sahipTip`) 325'teki tam ekran düğmesiyle aynı, aynı sipariş iki kopyada çizilmesin.
  // `gelinen`: açan pencere (ör. `urun-<id>`); sipariş sekmesi kapanınca oraya dönülür (095 pencereKapat), ekran da o pencereyi
  // çizen modüle geçer (aşağıdaki etkin pencere → sekme eşlemesi).
  const siparisPenceresiAc = useCallback((siparisId, gelinen) => {
    const kayit = siparisler.find((x) => x.id === siparisId);
    if (!kayit) { sipariseGit(siparisId); return; }
    const sahipTip = kayit.tip === "Alış" ? "Alış" : "Satış";
    pencereAc("siparis", kayit.id, `${kayit.tip}: ${kayit.siparisNo}`, { sahipTip }, gelinen || null);
    setTab(sahipTip === "Alış" ? "satinalma" : "siparis");
  }, [siparisler, sipariseGit, pencereAc, setTab]);

  // SİPARİŞTEN TAHSİLAT/ÖDEME (v1.612.0 — kullanıcı: "Siparişte ödeme girişi de olsun"). Sipariş kartı hedefi verir
  // ({ cariId, tip, tutar, paraBirimi, siparisId, siparisNo }); Cari ekranı açılır, CariModule o kartı açıp formu
  // doldurur ve hedefi tüketir. Form tek yerde (265) kalıyor — kasa/banka, kur, çek mantığı çoğaltılmıyor.
  const [cariOdemeHedefi, setCariOdemeHedefi] = useState(null);
  // CARİ KARTINA GİT (v1.638.0 — kullanıcı: sipariş sağ tıkında "cari kartına git"). Eskiden `onGoToCari` yalnız Cari
  // ekranına geçiyordu, kullanıcı kartı listede arıyordu. Kimlik verilirse CariModule o kartı açıp ona kaydırır.
  const [cariHedefId, setCariHedefId] = useState(null);
  const cariyeGit = useCallback((cariId) => {
    if (cariId && typeof cariId === "string") setCariHedefId(cariId);
    setTab("cari");
  }, []);
  const siparisOdemesineGit = useCallback((hedef) => {
    setCariOdemeHedefi(hedef);
    setTab("cari");
  }, []);
  // SİPARİŞ KARTINDAKİ FORMDAN KAYIT (v1.613.0): cari hareketi VAR OLAN huniden (addCariHareketFromStok: fiş no
  // THS-/ODM-, zaman, kullanıcı), kasa/banka hareketi muhasebeyePesinIsle'den — yeni yazıcı kapısı açılmıyor (denetim 16).
  // Döner (v1.735.0): sunucu yolunda { no } (kapı numarayla bildirir — çağıran kendi bildirimini göstermez) ya da false (yazılamadı,
  // form açık kalsın); eski yolda undefined. `eskiYol`: Banka Excel toplu aktarımı (satır satır bildirim) — bir sonraki adımda taşınacak.
  const siparisOdemesiKaydet = useCallback(async (k, secenek) => {
    if (!k || !k.cariId || !k.cariHareketi) return;
    // TEK FİŞ DEFTERİ (v1.735.0): sunucu yolunda tahsilat / ödeme makbuzu (TH / ÖD) — cari ve kasa ayağı tek fişte.
    if (fisKesYolu() && !(secenek && secenek.eskiYol)) {
      const tip = k.cariHareketi.islemTipi || (hareketYonu("Ödeme") === k.cariHareketi.yon ? "Ödeme" : "Tahsilat");
      const kasa = k.muhasebe && k.muhasebe.hesapId ? { hesapTur: k.muhasebe.hesapTur, hesapId: k.muhasebe.hesapId, hareket: k.muhasebe.hareket } : null;
      const sonuc = await paraFisiKes({
        fis: { tur: tip, onek: paraFisOneki(tip), kaynak: "Sipariş ödemesi", siparisId: k.cariHareketi.siparisId || null, siparisNo: k.cariHareketi.siparisNo || null,
          ...(k.cariHareketi.fisNo ? { ek: { belgeNo: k.cariHareketi.fisNo } } : {}) },
        cariId: k.cariId, hareketler: [{ ...k.cariHareketi, islemTipi: k.cariHareketi.islemTipi || undefined }], kasa,
        hataEtiketi: tip,
      });
      if (!sonuc) return false;
      showToast(`${tip} kaydedildi — ${sonuc.no}`, { geriAl: paraFisiGeriAl(sonuc) });
      return sonuc;
    }
    // Önce tek kontrol: cari ve kasa ayağından biri kapalı dönemdeyse İKİSİ de yazılmaz (yarım kayıt olmasın).
    if (donemKilidiEngel([k.cariHareketi.tarih, k.muhasebe && k.muhasebe.hareket && k.muhasebe.hareket.tarih], showToast)) return;
    // Cari ve kasa ayağı tek sunucu işleminde (v1.729.0) — Kasa & Banka v2'deyse (040 `kasaZarfiAc`).
    const zarf = kasaZarfiAc(!!(k.muhasebe && k.muhasebe.hesapId));
    addCariHareketFromStok(k.cariId, k.cariHareketi, zarf ? { zarf } : undefined);
    if (k.muhasebe && k.muhasebe.hesapId) muhasebeyePesinIsle({ hesapTur: k.muhasebe.hesapTur, hesapId: k.muhasebe.hesapId, hareket: k.muhasebe.hareket }, zarf ? { zarf } : undefined);
  }, [addCariHareketFromStok, muhasebeyePesinIsle, showToast, paraFisiKes, paraFisiGeriAl]);


  const TAB_TITLES = {
    anasayfa: "Atölye ERP",
    tanimlar: "Tanımlar",
    stok: "Stok Yönetimi",
    mamulstok: "Ürün Stok",
    stk2: "Stok (yeni model)",
    sevkiyat: "Sevkiyat",
    alissatis: "Alış / Satış",
    fiyatlistesi: "Fiyat Listesi",
    uretim: "Üretim Takibi",
    cari: "Cari Hesaplar",
    siparis: "Sipariş Yönetimi",
    // ALIŞ SİPARİŞİ SEKMESİNİN BAŞLIĞI EKSİKTİ (kullanıcı ekran görüntüsüyle bildirdi,
    // 10 Eylül: "üst başlıkta Sipariş Yönetimi yazmıyor"). Anahtar `satinalma`; tabloda
    // karşılığı olmadığı için başlık başka bir yerden düşüyordu.
    satinalma: "Alış Siparişi",
    modelhane: "Modelhane",
    uretimrapor: "Üretim Raporu",
    fisler: "Fişler",
    gelirgider: "Gelir / Gider Kartları",
    muhasebe: "Kasa & Banka",
    cekler: "Çek & Senet",
    odemetahsilat: "Ödeme & Tahsilat",
    odemerapor: "Ödeme & Tahsilat Raporu",
    bankaexcel: "Banka Excel'i",
    mutabakat: "Cari Mutabakat",
    finansrapor: "Finans Raporu",
    planlama: "Planlama",
    // DEPO BAŞLIĞI EKSİKTİ (kullanıcı ekran görüntüsüyle, 12 Eylül): üst şeritte boş bir nokta ve
    // çizgi duruyor, modül kendi büyük başlığını bir daha basıyordu. Başlık buraya, modülünki kalktı.
    depo: "Depo",
    // Paketleme de eksikti (aynı ekran görüntüsü): üst şeritte boş nokta.
    paketleme: "Paketleme",
  };
  const TAB_DESC = {
    anasayfa: "Atölyenizin günlük özeti burada.",
    tanimlar: "Renk, beden, proses, kullanıcı gibi tüm atölye tanımlarını buradan yönetin.",
    stok: "Tanımlı renk/bedenlerden seçerek ürün matrisi oluşturun; her ürünün rengine kendi görselini ekleyin.",
    uretim: "Sipariş aşamalarını kesimden sevkiyata kadar izleyin.",
    cari: "Müşteri ve tedarikçi bakiyelerini, çek/senet dahil hareketleriyle takip edin.",
    siparis: "Satış ve alış siparişlerinizi ayrı ayrı takip edin.",
    modelhane: "Koleksiyona girmeyen modeller: çizim, teknik resim, kalıp ve taban bilgisi. Onaylanan model Stok'a ürün olarak geçer.",
    fisler: "Kesilen bütün fişler tek listede: alış, satış, üretim, işçilik, tahsilat, ödeme. Tip çipleriyle daraltın.",
    gelirgider: "Alış olmayan gider ve gelirlerin kartları: kira, elektrik, personel, nakliye. Kâr-zarar raporu bu kartlardan okunuyor.",
    muhasebe: "Kasa, banka ve çek/senet hareketlerinizi tek yerden takip edin.",
    planlama: "Bekleyen siparişlere göre gereken hammaddeyi hesaplayın (MRP) ve stokla karşılaştırın.",
  };

  // KURTARMA KOPYASI (1.744.928, 049): çıkıştan ÖNCE. Sonuçlanmış + indirilmiş kopya sessizce silinir; indirilmemiş ya da sonucu belirsiz
  // kopya için sahibine sorulur (indir+doğrula / sil onayı) — İPTAL ederse çıkış YAPILMAZ (kopya güvenceye alınmadan sessizce silinmez).
  // Otomatik çıkışta soru sorulamaz: kopya cihazda kalır, yalnız sahibine görünür. Depo takılırsa (3 sn) aynı: kopya kalır, çıkış sürer.
  const kullaniciCikisYap = async (secenek) => {
    const otomatik = !!(secenek && secenek.otomatik);
    const kimlik = { simdiki: kurtarmaSahipKimligi(aktifKullanici ? String(aktifKullanici.id) : null) };
    const kurtarmaVar = await Promise.race([kurtarmaKopyasiVarMi(), new Promise((r) => setTimeout(() => r(false), 3000))]);
    if (kurtarmaVar) {
      if (otomatik) {
        // Soru yok → yalnız sonuçlanmış+indirilmiş kopya silinir; takılırsa beklenmez.
        await Promise.race([kurtarmaKopyasiniKapat({ ...kimlik, etkilesimli: false }), new Promise((r) => setTimeout(r, 3000))]);
      } else if (!(await kurtarmaKopyasiniKapat({ ...kimlik, etkilesimli: true }))) {
        showToast("Çıkış yapılmadı — cihazdaki kurtarma kopyası güvenceye alınmadı ya da silinemedi (kopya yerinde, yalnız size görünür)");
        return false;
      }
    }
    gunlukYaz("Çıkış yaptı", "oturum", {});
    yazmaOturumuAyarla("kapali");   // v1.744.16: çizimi beklemeden — kuyruktaki yazma bu andan sonra sunucuya gitmez
    // Bulut jetonu da düşürülür. Yalnızca ekranı kapatıp jetonu bırakmak, "çıkış yaptım"
    // sanan kullanıcının oturumunun açık kalması demekti.
    supabaseCikis();
    oturumTemizle();
    arayuzDurumuSil();   // sonraki kullanıcı yenileyince bu kişinin ekranları açılmasın
    setBulutKimligi(false);
    setBulutGirisAyrinti(null);
    setBulutAyrintiAcik(false);
    setAktifKullanici(null);
    try { window.localStorage.removeItem("oturum:sonEtkinlik"); } catch (e) { /* */ }
    // GÜNLÜK CİHAZ YEDEKLERİ (1.744.927, 049): çıkışta hepsi silinir — yeniden üretilebilir yerel kopya, bu kullanıcının gördüğü
    // fiyatlarla alınmış olabilir. Bekleyen demeti / parklar / belirsiz işlemler bu temizliğe GİRMEZ. Yeniden yükleme temizlik bitince
    // (en çok 3 sn beklenir; bitmezse sonraki açılışta etiket yok sayılıp yine temizlenir).
    const _yedekTemizligi = Promise.race([gunlukYedekleriCikistaTemizle(), new Promise((r) => setTimeout(r, 3000))]);
    // MALİ GİZLİLİK (7-0b-1, 240 §9.1): mali gizlilik yolu görüldüyse bellekte bu kullanıcının görme yetkisine göre okunmuş veri var
    // (Yönetici ise TAM fiyatlar). Sonraki kullanıcı aynı sekmede girerse o bellek ona açılırdı. Sayfa yeniden yüklenir: bellek boşalır,
    // açılış 049 sahiplik denetiminden geçer. Bayrak hiç görülmediyse bugünkü davranış (yeniden yükleme yok).
    // BEKLEYEN DEMET (1.744.926, 049): gönderilmemiş kayıt varsa da yeniden yüklenir — bellekteki (ekrandaki) gönderilmemiş değişiklik
    // sonraki kullanıcının oturumuna taşınmasın; açılış onu sahibi adına park eder.
    if ((typeof maskeliOkumaKullaniliyorMu === "function" && maskeliOkumaKullaniliyorMu("urunler")) || (typeof gizlilikEtkinMi === "function" && gizlilikEtkinMi())
      || bekleyenDemetiDoluMu()) {
      _yedekTemizligi.then(() => setTimeout(() => { try { window.location.reload(); } catch (e) { /* */ } }, 50));
    }
    return true;
  };
  const [onayPaneliAcik, setOnayPaneliAcik] = useState(false);
  // SİTE YOKLAMASI GİRİŞ KARARINDAN SONRA (v1.744.451 — kullanıcı: "giriş gerekliliği ve oturum doğrulanana kadar … korumalı veriler
  // başlamasın"). Yoklama (site talepleri + kayıt listesi) App açılır açılmaz başlıyordu: ölçümde giriş ekranından ÖNCE, yükleme sürerken
  // `site_kayit_listesi` gidiyordu. Artık yükleme bitmiş, bulut giriş ekranı yok (tanımlar okunamadıysa "giriş gerekmez" sanılmasın —
  // ölçüldü: 401 sonrası bulut giriş ekranındayken yoklama gidiyordu) ve giriş gerekmiyor ya da gerçek bir kullanıcı girmiş olmalı.
  const siteBildirim = useSiteBildirimleri(siparisler, showToast, !loading && !bulutGirisGerekli && (!tanimlar.girisAktifMi || girisYapildi));
  const bekleyenOnaylar = onaylar.filter((o) => o.durum === "Bekliyor");
  const girisSistemiAktif = !!tanimlar.girisAktifMi;
  // HAREKETSİZLİKTE OTOMATİK ÇIKIŞ (v1.641.0, denetim — kullanıcı: güvenlik maddeleri). Sayfa yenilenince 12 saatlik
  // `oturum:aktif` süresi zaten işliyor; AÇIK BIRAKILAN sekme ise süresiz oturumda kalıyordu — ortak tablette ilk gelenin
  // önüne düşüyordu. Son dokunuş/tuş zamanı dakikada en çok bir kez yerel anahtara yazılır; açılışta ve dakikada bir
  // bakılır: Tanımlar'daki SAAT aşıldıysa çıkış. 0 = kapalı.
  const otomatikCikisSaat = Number((tanimlar.firmaBilgileri || {}).otomatikCikisSaat) || 0;
  useEffect(() => {
    if (!girisSistemiAktif || !aktifKullanici || !(otomatikCikisSaat > 0)) return undefined;
    const ANAHTAR = "oturum:sonEtkinlik";
    const oku = () => { try { return Number(window.localStorage.getItem(ANAHTAR)) || 0; } catch (e) { return 0; } };
    const yaz = () => { try { window.localStorage.setItem(ANAHTAR, String(Date.now())); } catch (e) { /* */ } };
    let sonYazim = 0;
    const etkinlik = () => { const t = Date.now(); if (t - sonYazim > 60000) { sonYazim = t; yaz(); } };
    const kontrol = () => {
      const son = oku();
      if (!son) { yaz(); return; }
      if (Date.now() - son > otomatikCikisSaat * 3600000) {
        showToast(`${otomatikCikisSaat} saat hareketsizlik — güvenlik için çıkış yapıldı`);   // bayat-muaf: showToast kararlı
        kullaniciCikisYap({ otomatik: true });   // bayat-muaf: çıkış işi her çizimde aynı (jeton + yerel anahtarlar), eski kapanış da doğru çalışır
      }
    };
    kontrol();
    window.addEventListener("pointerdown", etkinlik);
    window.addEventListener("keydown", etkinlik);
    const zamanlayici = setInterval(kontrol, 60000);
    return () => { window.removeEventListener("pointerdown", etkinlik); window.removeEventListener("keydown", etkinlik); clearInterval(zamanlayici); };
  }, [girisSistemiAktif, !!aktifKullanici, otomatikCikisSaat]);   // bayat-muaf: kullaniciCikisYap/showToast her çizimde aynı işi yapar

  // ÇALIŞIRKEN KİMLİK BEKÇİSİ (1.744.977, 249 §16.28): açılış ve yeniden giriş denetiminin ardındaki son kat. Ekran kullanıcısı ile
  // jetonun sahibi herhangi bir yoldan ayrışırsa (başka pencerenin aynı depoya yazması, ileride eklenecek bir giriş yolu) bu sekme
  // YAZMAYI hemen durdurur ve çıkış yapar — yanlış kimlikle tek bir yazma bile gitmesin. Giriş anında, depo değişince ve dakikada bir.
  useEffect(() => {
    if (!girisSistemiAktif || !aktifKullanici || aktifKullanici.id === "test-modu") return undefined;
    let bitti = false;
    const denetle = () => {
      if (bitti || kimlikTutarliMi(aktifKullanici)) return;   // bayat-muaf: kimlikTutarliMi durumsuz, her çağrıda depodan okur
      bitti = true;
      yazmaOturumuAyarla("kapali");
      gunlukYaz("Kimlik uyuşmazlığı: ekran kullanıcısı ile bulut jetonu farklı kişiler — yazma durduruldu, çıkış yapıldı", "guvenlik", { kullaniciId: aktifKullanici.id });
      showToast("Bu sekmedeki kullanıcı ile bulut oturumu farklı kişilere ait — güvenlik için çıkış yapıldı, yeniden giriş yapın");   // bayat-muaf: showToast kararlı
      kullaniciCikisYap({ otomatik: true });   // bayat-muaf: çıkış işi her çizimde aynı (jeton + yerel anahtarlar)
    };
    denetle();
    const depoOlayi = (e) => { if (!e || e.key === null || e.key === "atolye:oturum" || e.key === "oturum:aktif") denetle(); };
    window.addEventListener("storage", depoOlayi);
    const zamanlayici = setInterval(denetle, 60000);
    return () => { window.removeEventListener("storage", depoOlayi); clearInterval(zamanlayici); };
  }, [girisSistemiAktif, aktifKullanici]);   // bayat-muaf: kullaniciCikisYap/showToast her çizimde aynı işi yapar

  // Açılışta oturumu geri yükle: tanımlar (dolayısıyla kullanıcı listesi) hazır olduğunda bir kez.
  // `oturumDenetlendi` (v1.744.451): denetim YAPILDI mı — giriş kapısı (aşağıda `girisKarariBekliyor`) bunu bekler. Ref yetmez: kayıt
  // yoksa efekt hiçbir state değiştirmez, kapı "Yükleniyor"da asılı kalırdı. Kayıt geçerliyse kullanıcıyla AYNI çizimde (toplu güncelleme)
  // true olur: giriş ekranı bir an bile görünmez (önce ölçüldü: kayıtlı oturumla açılışta giriş ekranı ~0,1 sn yanıp sönüyordu).
  const oturumGeriYuklendi = useRef(false);
  const [oturumDenetlendi, setOturumDenetlendi] = useState(false);
  useEffect(() => {
    if (loading || oturumGeriYuklendi.current || aktifKullanici) return;
    if (!girisSistemiAktif) return;
    const liste = tanimlar.kullanicilar || [];
    if (liste.length === 0) return;
    oturumGeriYuklendi.current = true;
    setOturumDenetlendi(true);
    const kayit = oturumOku();
    if (!kayit) return;
    // 948: maskeli kayıt (`epostaGizli`) bu oturumun sahibi değildir — sunucu yalnız oturum sahibinin kaydını tam döner (M7b4 §10).
    const kullanici = liste.find((k) => k.id === kayit.kullaniciId && !k.pasif && !k.epostaGizli);
    if (!kullanici) { oturumTemizle(); return; }
    // KİMLİK TUTARLILIĞI (1.744.977, 249 §16.28; ölçüldü — senaryo-giris-oturum S2): kayıtlı ekran kullanıcısı ile bulut jetonunun sahibi
    // farklıysa oturum GERİ YÜKLENMEZ — ekran bir kişi, istekler başka kişi olurdu. İki anahtar da silinir; giriş ekranı açılır.
    // Bekleyen kayıt defterine dokunulmaz (sahip etiketi 025'te — kimin girdiğine göre gönderilir ya da bekler).
    if (kayit.bulut && !kimlikTutarliMi(kullanici)) {
      gunlukYaz("Oturum geri yüklenmedi: ekran kullanıcısı ile bulut jetonu farklı kişiler", "guvenlik", { kullaniciId: kullanici.id });
      supabaseCikis(); oturumTemizle();
      showToast("Bu cihazdaki oturum kaydı ile bulut kimliği farklı kişilere ait — güvenlik için yeniden giriş yapın");
      return;
    }
    setAktifKullanici(kullanici);
    setBulutKimligi(!!kayit.bulut);
    gunlukKullaniciAyarla(kullanici);
  }, [loading, girisSistemiAktif, tanimlar.kullanicilar, aktifKullanici, oturumOku, oturumTemizle]);

  // Giriş sistemi pasifken (uygulama test aşamasındayken), hiçbir hesap oluşturmaya/giriş yapmaya
  // gerek kalmadan, herkes tam yetkili bir "Yönetici" gibi doğrudan uygulamaya girer.
  useEffect(() => {
    if (!girisSistemiAktif && !aktifKullanici) {
      setAktifKullanici({ id: "test-modu", ad: "Test Kullanıcısı", rol: "Yönetici", yetkiler: {} });
    }
    if (girisSistemiAktif && aktifKullanici && aktifKullanici.id === "test-modu") {
      setAktifKullanici(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [girisSistemiAktif]);

  // SAHA MODU: giriş yapılmışsa ve mod açıksa tam ekranın YERİNE. Menüden çıkılabiliyor.
  // Giriş ekranı, ilk kurulum ve bulut ön girişi her zaman önce gelir — mod onların yerini almaz.
  const mobilGorunum = mobilGorunumCoz(tanimlar.mobilGorunum);

  // MOBİL DÜZEN KİPİ: "oto" (ekran/işaretçi), "acik" (her zaman mobil), "kapali" (her zaman masaüstü).
  // Tercih CİHAZA ait (`localStorage`), buluta yazılmıyor: aynı hesabı hem telefondan hem
  // bilgisayardan kullanan biri için doğru olan cihaz başına ayrı karar.
  const [mobilDuzenKipi, setMobilDuzenKipi] = useState(() => {
    try { return window.localStorage.getItem("mobil:duzen") || "oto"; } catch (e) { return "oto"; }
  });
  const mobilDuzenKipiAyarla = useCallback((kip) => {
    setMobilDuzenKipi(kip);
    try { window.localStorage.setItem("mobil:duzen", kip); } catch (e) { /* özel sekme */ }
  }, []);
  // İLK KAREDE DOĞRU KİP (v1.491.0). Kullanıcı: "Ekranı yenileyince eski tema geliyor gibi, alt
  // tarafta titreme oluyor." `false` ile başlayıp efektte düzeltiliyordu: telefonda ilk kare
  // MASAÜSTÜ düzenle çiziliyor (üstte pencere şeridi, alt sekme çubuğu yok), bir sonraki karede
  // mobile geçiyordu — ana alan 56 px inip çıkıyor, alt çubuk sonradan beliriyordu (ölçüldü:
  // layout-shift 0,13). Sorgu artık başlangıç değerinde de çalışıyor.
  const OTO_MOBIL_SORGUSU = "(max-width: 720px), (pointer: coarse) and (max-width: 1180px)";
  const [otoMobil, setOtoMobil] = useState(() => {
    try { return window.matchMedia(OTO_MOBIL_SORGUSU).matches; } catch (e) { return false; }
  });
  useEffect(() => {
    // Dokunmatik geniş telefon/tablet de mobil sayılıyor: parmakla kullanılan bir ekranda sol menü
    // ve yoğun tablolar 900px'te de zor.
    const sorgu = window.matchMedia(OTO_MOBIL_SORGUSU);
    const uygula = () => setOtoMobil(sorgu.matches);
    uygula();
    if (sorgu.addEventListener) sorgu.addEventListener("change", uygula);
    else sorgu.addListener(uygula);
    return () => {
      if (sorgu.removeEventListener) sorgu.removeEventListener("change", uygula);
      else sorgu.removeListener(uygula);
    };
  }, []);
  const mobilDuzen = mobilDuzenKipi === "acik" ? true : mobilDuzenKipi === "kapali" ? false : otoMobil;
  // useLayoutEffect: gövde sınıfı (alt sekme çubuğunu CSS ile açan `mobil-duzen`) ekran ÇİZİLMEDEN
  // uygulanır; useEffect'te çizimden sonra geliyordu ve alt çubuk bir kare geç beliriyordu.
  useLayoutEffect(() => {
    const g = document.body;
    g.classList.toggle("mobil-duzen", mobilDuzen);
    g.classList.toggle("masaustu-duzen", !mobilDuzen);
    mobilDuzenRef.current = mobilDuzen;
    setMobilDuzenSurumu((n) => n + 1);   // menü genişliği yeniden hesaplansın
  }, [mobilDuzen]);
  // ALT ÇUBUK PENCERELERİN ALTINDA KALMASIN (v1.744.80). Tam ekran pencereler (ürün kartı, sipariş, üretim, yazdırma, fatura…)
  // `bottom: 0` ile açılıyordu: telefonda mobil alt çubuğu (`nav.mobile-tabs`) tamamen örtüyor, kart açıkken menüye ulaşılamıyordu.
  // Çubuğun GERÇEK yüksekliği (güvenli alan payı dahil) `--alt-cubuk-h` değişkenine yazılır; pencereler alt kenarını ona göre bırakır.
  // Masaüstünde çubuk gizli → 0.
  useLayoutEffect(() => {
    const kok = document.documentElement;
    const olc = () => {
      const n = document.querySelector("nav.mobile-tabs");
      const h = n && getComputedStyle(n).display !== "none" ? Math.ceil(n.getBoundingClientRect().height) : 0;
      kok.style.setProperty("--alt-cubuk-h", `${h}px`);
    };
    olc();
    const n = document.querySelector("nav.mobile-tabs");
    const ro = typeof ResizeObserver === "function" && n ? new ResizeObserver(olc) : null;
    if (ro) ro.observe(n);
    window.addEventListener("resize", olc);
    return () => { if (ro) ro.disconnect(); window.removeEventListener("resize", olc); };
  }, [mobilDuzen]);

  // Ekran düzeni kaydı için en güncel tanımlar (bkz. ekranDuzeniDegeri). KANCA BURADA — aşağıdaki erken dönüşlerden
  // (giriş ekranları) ÖNCE; sonrasında olsaydı çizimler arasında kanca sayısı değişir, uygulama çökerdi.
  const ekranTanimRef = useRef(tanimlar);
  ekranTanimRef.current = tanimlar;

  // BULUT ÖN GİRİŞ (2. aşama): veri okunamadıysa her şeyden önce.
  //
  if (!loading && bulutGirisGerekli) {
    return (
      <BulutGirisEkrani
        sebep={bulutGirisGerekli.sebep}
        showToast={showToast}
        beklenenEposta={aktifKullanici && aktifKullanici.id !== "test-modu" ? kullaniciEposta(aktifKullanici) : null}
        beklenenAd={aktifKullanici ? aktifKullanici.kullaniciAdi || aktifKullanici.ad : null}
        onGiris={(kim) => {
          setBulutOnGiris(kim);
          setBulutGirisGerekli(null);
          setOturumDustu(false);
          setLoading(true);
          setYuklemeSayaci((n) => n + 1);
        }}
      />
    );
  }

  // GİRİŞ KAPISI (v1.744.451 — kullanıcı, 10 Aralık: "uygulama ilk açılışta menüler gözüküyor sonra giriş ekranı çıkıyor … ilk giriş
  // ekranı olsun, şifre istemeyecekse direk açılsın"; "giriş gerekliliği ve oturum doğrulanana kadar yalnız Yükleniyor göster").
  // ÖNCE (ölçüldü, test/inceleme/acilis-giris-451): yükleme sürerken ana düzen (üst menü + "Yükleniyor…") çiziliyordu — giriş gerekip
  // gerekmediği tanımlar okununca belli oluyor, ilk çizimde varsayılan tanımlar (girisAktifMi yok) ve girişsiz çalışmanın sahte
  // "Test Kullanıcısı" (aşağıda `test-modu`) vardı. Kayıtlı oturumla açılışta da giriş ekranı bir an görünüp kayboluyordu (oturum geri
  // yüklemesi efektte, bir çizim sonra).
  // ŞİMDİ karar verilene kadar YALNIZ "Yükleniyor" (menü, modül, kullanıcı bilgisi yok):
  //   · yükleme sürüyor;
  //   · giriş açık firmada kullanıcı listesi var ve (a) sahte "Test Kullanıcısı" henüz kalkmadı, (b) kayıtlı oturum henüz denetlenmedi,
  //     (c) bulut ön girişi yapılmış, eşleşme bekleniyor;
  //   · giriş kapalı firmada sahte oturum henüz kurulmadı (ilk çizim).
  // DOKUNULMAYANLAR: bulut giriş ekranı (yukarıda, önce gelir), ilk kurulum (liste boş), depolama hatası (storageOk), demo firma
  // (bulutsuz; yükleme biter bitmez açılır), çevrimdışı kilit (aşağıda kapı ekranında da çizilir — kilit hiçbir ekranın arkasında kalmaz).
  const girisKarariBekliyor = loading
    || (storageOk && girisSistemiAktif && (tanimlar.kullanicilar || []).length > 0
      && ((aktifKullanici && aktifKullanici.id === "test-modu") || (!aktifKullanici && (!!bulutOnGiris || !oturumDenetlendi))))
    || (storageOk && !girisSistemiAktif && !aktifKullanici);
  if (girisKarariBekliyor) {
    return (
      <div data-acilis-kapisi="1" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        background: "var(--erp-panel-2)", color: "var(--erp-text-2)", fontFamily: "'Inter', sans-serif" }}>
        {kilitli && (
          <CevrimdisiKilit yerelAcildi={yerelAcildi} bekleyenSayisi={Object.keys(bekleyenYazmalar).length}
            sebep={veriKaynagi && veriKaynagi.hata} onDene={() => baglantiSina()} />
        )}
        <Loader2 size={18} style={{ animation: "spin 1s linear infinite" }} />
        Yükleniyor…
      </div>
    );
  }

  if (!loading && storageOk && girisSistemiAktif) {
    if ((tanimlar.kullanicilar || []).length === 0) {
      return (
        <IlkKurulumEkrani
          onOlustur={(ad, kullaniciAdi, eposta) => {
            // Şifre YOK (v1.445.0): ekran bulut hesabını doğruladı, kimlik Supabase'de.
            const yeniKullanici = {
              id: uid("kullanici"), ad, kullaniciAdi, rol: "Yönetici", yetkiler: {}, eposta, bulutHesabi: true,
            };
            const nextTanimlar = { ...tanimlar, kullanicilar: [yeniKullanici] };
            saveTanimlar(nextTanimlar);
            setAktifKullanici(yeniKullanici);
            setBulutKimligi(true);
            oturumSakla(yeniKullanici, true);
          }}
        />
      );
    }
    if (!aktifKullanici) {
      return (
        <GirisEkrani
          kullanicilar={tanimlar.kullanicilar}
          onGiris={(kullanici, bulutMu, bulutAyrinti) => {
            setAktifKullanici(kullanici);
            // OTURUM DÜŞTÜ İŞARETİ SIFIRLANIYOR (24 Eylül, v1.443.0 — kullanıcının telefonunda:
            // Supabase "Last sign in" giriş yapıldığını gösteriyor ama kırmızı "Bulut oturumunuz
            // kapandı" şeridi ekranda duruyordu). `oturumDustu` yalnız BulutGirisEkrani yolunda
            // temizleniyordu; normal giriş ekranından bulutla girilince işaret asılı kalıyor ve
            // kullanıcı giriş yaptığı hâlde "hâlâ kapalı" diye okuyordu.
            // YEREL girişte işaret DURUYOR: bulut oturumu gerçekten yok, uyarı doğru.
            if (bulutMu) {
              setOturumDustu(false);
              // BEKLEYENLER KENDİLİĞİNDEN GÖNDERİLİYOR (24 Eylül, v1.443.0): şerit yalnız
              // `oturumDustu`dan değil, BEKLEYEN KAYDIN eski 401 hatasından da çiziliyor. Giriş
              // yapıldıktan sonra kayıt gönderilmedikçe uyarı ekranda kalıyor ve kullanıcı
              // "giriş yaptım ama hâlâ kapalı" diye okuyordu. Şeridin metni zaten bunu vaat
              // ediyor: "Yeniden giriş yapınca gönderilir."
              setTimeout(() => { try { yenidenGonderRef.current(true); } catch (e) { /* sessiz */ } }, 400);
            }
            oturumSakla(kullanici, bulutMu);
            setBulutKimligi(!!bulutMu);
            setBulutGirisAyrinti(bulutMu ? null : (bulutAyrinti || null));
            setBulutAyrintiAcik(!bulutMu);
            gunlukKullaniciAyarla(kullanici);
            gunlukYaz("Giriş yaptı", "oturum", {
              rol: kullanici.rol, kimlik: bulutMu ? "bulut" : "yerel",
              ...(bulutAyrinti ? { bulutEposta: bulutAyrinti.eposta, bulutSebep: bulutAyrinti.sebep } : {}),
            });
          }}
          showToast={showToast}
        />
      );
    }
  }

  // EKRAN DÜZENİ BAĞLAMI (v1.522.0, 387): düzenleme kipindeki ekranlar kayıtlı düzeni buradan okur ve buraya
  // yazar (tanimlar.ekranDuzenleri — bulut, bütün cihazlar). Düzeni değiştirme yetkisi Tanımlar'ı görebilene.
  const ekranDuzeniDegeri = {
    duzenler: tanimlar.ekranDuzenleri || {},
    yetkili: kullaniciYetkisiVar("tanimlar", "goruntuleme"),
    // EN GÜNCEL TANIMLARDAN (v1.537.0 — son denetim): kapanıştaki `tanimlar` kullanılıyordu; ürün kartında sekme ve
    // blok düzeni aynı tıklamada kaydedilince ikincisi birincinin üstüne yazıyordu. Ref her yazımda anında güncellenir.
    kaydet: (ekran, liste) => {
      const guncel = ekranTanimRef.current || tanimlar;
      const yeni = { ...guncel, ekranDuzenleri: { ...(guncel.ekranDuzenleri || {}), [ekran]: (liste || []).map(({ id, genislik, gizli }) => ({ id, genislik, gizli: !!gizli })) } };
      ekranTanimRef.current = yeni;
      saveTanimlar(yeni);
      showToast("Ekran düzeni kaydedildi — bütün cihazlarda geçerli");
    },
  };
  return (
    <EkranDuzeniBaglami.Provider value={ekranDuzeniDegeri}>
    {kilitli && (
      <CevrimdisiKilit yerelAcildi={yerelAcildi} bekleyenSayisi={Object.keys(bekleyenYazmalar).length}
        sebep={veriKaynagi && veriKaynagi.hata} onDene={() => baglantiSina()} />
    )}
    {AKTIF_FIRMA.demo ? <DemoSeridi /> : null}
    {/* KURULUM SİHİRBAZI (v1.644.0, 033): yalnız boş firmada, Yöneticiye. Testlerde kapalı (`__kurulumSihirbaziKapali`):
        tohumların çoğu boş tanımla açılıyor; sihirbazı ölçen senaryo bayrağı kaldırır. */}
    {!loading && storageOk && !kilitli && !(typeof window !== "undefined" && window.__kurulumSihirbaziKapali)
      && kurulumSihirbaziGerekli({ tanimlar, stok, cariler, aktifKullanici, girisAktif: girisSistemiAktif }) ? (
      <KurulumSihirbazi tanimlar={tanimlar} onKaydet={(t, atlandi) => { saveTanimlar(t); showToast(atlandi ? "Kurulum atlandı — tanımları Tanımlar ekranından yapabilirsiniz" : "Kurulum tamamlandı"); }} />
    ) : null}
    <div
      // RENKLİ KENARLIK HER YERDE (v1.664.0 — kullanıcı: "tüm uygulamada bu şekilde renkli kenarlıklar olsun"): uygulama
      // kabuğu .renkli-form; varsayılan renk tema vurgusu. İç formlar (fiş, cari hareket, kasa) kendi --hrk-renk'ini verir.
      className="renkli-form"
      style={{
        "--hrk-renk": "var(--erp-accent)",
        // TEMA KABUĞU (kullanıcı, 21 Eylül: "tema olmadı mı?"). Token CSS yüklüydü ama bu
        // kapsayıcı kendi fontunu (Inter) ve yeşil gradyanını basıp temayı EZİYORDU — görünen
        // tek fark birkaç düğmeydi. Font ve zemin artık standarttan: Archivo, --erp-page.
        // Gradyan efekti kaldırıldı; standart "panel her zaman zeminden açık, gölge yok" diyor.
        fontFamily: "var(--erp-font)",
        background: "var(--erp-page)",
        // `fixed`: gradyan sayfayla birlikte KAYMIYOR, ekrana sabitleniyor. Akıp gitseydi uzun
        // sayfalarda aşağı inildikçe zemin tek renge dönerdi — efekt yalnız sayfa başında
        // görünür, aşağısı düz kalırdı.
        backgroundAttachment: "fixed",
        minHeight: "100vh",
        color: "var(--erp-text)",
        display: "flex",
        // Şerit `absolute` olduğu için akıştan çıkıyor; sayfanın en üstündeki içerik onun altında
        // kalmasın diye boşluk yine gerekli. Fark şu: bu boşluk SAYFANIN BAŞINDA, ekranın değil —
        // aşağı kaydırıldığında şerit de boşluk da yukarıda kalıyor.
        paddingTop: PENCERE_SERIT_YUKSEKLIGI,
      }}
    >
      {/* İKON SPRITE (ERP standardı 2. adım): body açılışında bir kez; her yerde
          <svg><use href="#i-plus"/></svg> ile kullanılır. */}
      <div dangerouslySetInnerHTML={{ __html: ERP_ICONS_SVG }} aria-hidden="true" />
      <style>{`
        /* RENKLİ FORM (v1.663.5 — kullanıcı: cari ödeme formu gibi "kasa banka ekranı da, fiş ekranı da renkli olsun"):
           .renkli-form kabındaki bütün kutular kabın --hrk-renk renginde kalın çerçeveli; satır içi inputStyle çerçevesini
           !important ezer. Kendi rengini koruması gereken kutu data-renk-koru taşır. */
        /* v1.689: kullanıcı "çerçeve renkleri baskın, üst bar gibi soluk olsun" — 2px tam renk yerine 1px, rengin %35'i
           (başlık şeridinin çerçevesiyle aynı tonda). ARAMA KABI (.arama-kabi: büyüteç + içteki input) tek kutu sayılır:
           çerçeve kapta, içteki input çerçevesiz — yoksa kutu içinde ikinci, oturmayan bir çerçeve çıkıyordu. */
        .renkli-form input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=range]):not([type=file]):not([data-renk-koru]):not(td *):not(.arama-kabi input),
        .renkli-form select:not([data-renk-koru]):not(td *), .renkli-form textarea:not([data-renk-koru]):not(td *), .renkli-form .arama-kabi:not(td *) {
          border: 1px solid color-mix(in srgb, var(--hrk-renk, var(--erp-accent)) 35%, var(--erp-line)) !important; background-color: #fff; border-radius: 8px; }
        .renkli-form .arama-kabi input { border: none !important; box-shadow: none !important; background: transparent; }
        /* Tablo / matris hücresindeki kutular: ince ama renkli (kalın çerçeve hücreyi boğardı). */
        .renkli-form td input:not([type=checkbox]):not([type=radio]):not([data-renk-koru]), .renkli-form td select:not([data-renk-koru]) {
          border-color: color-mix(in srgb, var(--hrk-renk, var(--erp-accent)) 60%, transparent) !important; }
        .renkli-form input:focus, .renkli-form select:focus, .renkli-form textarea:focus {
          outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--hrk-renk, var(--erp-accent)) 25%, transparent); }
        /* ---- TASARIM TOKENLARI (ERP standardı, 20 Eylül) ----
           Kullanıcı: "tasarımı ortak yapmamız lazım." 3.625 renk kullanımı, 119 farklı ton
           vardı; en sık 16'sı burada tek kaynakta. Kullanıcının erp-tokens.css'i gelince
           aynı isimlerle bu satırların ÜZERİNE yazar — kod değişmez, tema değişir. */
        ${erpTokenCss()}
        * { box-sizing: border-box; }
        input, select, button, textarea { font-family: inherit; }
        /* ---- BOYUT AYARLARI (v1.521.0, 386-boyut-ayari) ----
           Tanımlar > Görünüm > Boyut. zoom satır içi piksel stilleri de ölçeklediği için yüzlerce ekrana
           dokunmadan bütün uygulamada geçerli. Değişkenler kök öğede; ayar yoksa 1 (hiçbir şey değişmez). */
        html { zoom: var(--olcek-genel, 1); }
        /* YATAY KAYDIRMA KUTUSU (v1.636.0, 350 YatayKaydirma): kalın, görünür çubuk; ilk sütun (Pozisyon) sabit kalır. */
        .yatay-kutu::-webkit-scrollbar { height: 12px; }
        .yatay-kutu::-webkit-scrollbar-thumb { background: #B9A88F; border-radius: 6px; }
        .yatay-kutu::-webkit-scrollbar-track { background: #F1EBE1; border-radius: 6px; }
        .yatay-kutu table tr > :first-child { position: sticky; left: 0; z-index: 1; background: var(--erp-panel); }
        .btn-primary, .btn-ghost, .btn-save, .btn-danger { zoom: var(--olcek-dugme, 1); }
        input:not([type="checkbox"]):not([type="radio"]), select, textarea { zoom: var(--olcek-kutu, 1); }
        /* ---- EKRAN DÜZENİ (v1.522.0, 387) — blok ızgarası: Dar = 4/12, Yarım = 6/12, Tam = 12/12.
           Dar ekranda Dar/Yarım bloklar tam genişliğe iner: telefonda yan yana üç blok okunmaz. */
        .duzen-alani { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); align-items: start; }
        .duzen-blok { grid-column: span var(--duzen-sutun, 12); min-width: 0; position: relative; }
        @media (max-width: 760px) { .duzen-blok { grid-column: span 12; } .duzen-boyut-tutamagi { display: none !important; } }
        input:focus-visible, select:focus-visible, button:focus-visible {
          outline: 2px solid var(--modul-renk, #E1611F); outline-offset: 1px;
        }
        ::placeholder { color: var(--erp-text-3); }
        /* Fiyatlandırma matrisinde boş hücrenin gösterdiği UYGULANAN fiyat kırmızı (v1.485.0). */
        .fk-uygulanan::placeholder { color: var(--erp-void); font-weight: 700; opacity: 1; }
        .mono { font-family: 'IBM Plex Mono', monospace; }
        /* ---- BUTON DİLİ ----
           Üç anlam, üç görünüm. Renk burada süs değil, İŞLEVİN KENDİSİ: kullanıcı butonu okumadan,
           sadece rengine bakarak ne olacağını kestirebilmeli.
             • btn-primary  : modülün kendi rengi — "asıl eylem" (ekle, oluştur, uygula)
             • btn-save     : yeşil — "kaydet/onayla", geri alınabilir ve güvenli
             • btn-danger   : kiremit — "sil", geri alınamaz
           Silme butonu VARSAYILAN OLARAK dolu değil, çerçeveli: ekranda onlarca silme ikonu varken
           hepsi dolu kırmızı olsaydı ekran bir uyarı tablosuna dönerdi. Tehlike, üzerine gelindiğinde
           ve onay beklerken doluya geçerek belirir. */
        .btn-primary {
          background: var(--modul-renk, #221B14); color: #F2E8D8; border: none; border-radius: 6px;
          padding: 10px 16px; font-weight: 600; font-size: 14px; cursor: pointer;
          display: inline-flex; align-items: center; gap: 6px;
          box-shadow: 0 1px 2px rgba(34,27,20,.18);
          transition: filter .15s, transform .08s, box-shadow .15s;
        }
        .btn-primary:hover { filter: brightness(1.12); box-shadow: 0 2px 6px rgba(34,27,20,.24); }
        .btn-primary:active { transform: translateY(1px); box-shadow: 0 1px 1px rgba(34,27,20,.2); }
        .btn-primary:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; filter: none; transform: none; }

        /* Kaydet: yeşil. btn-primary'nin YANINA yazılır (className="btn-primary btn-save") —
           böylece boyut/hizalama tek yerde tanımlı kalır, sadece renk değişir. */
        .btn-save { background: #4E6B4E; color: #F3F7F1; box-shadow: 0 1px 2px rgba(40,60,40,.28); }
        .btn-save:hover { background: #435C43; filter: none; box-shadow: 0 2px 7px rgba(40,60,40,.3); }
        .btn-save:disabled { background: #4E6B4E; }

        .btn-ghost {
          background: #fff; border: 1px solid #C9B99A; color: #4A3B28;
          border-radius: 6px; padding: 8px 12px; font-size: 13px; cursor: pointer;
          display: inline-flex; align-items: center; gap: 6px;
          transition: border-color .15s, color .15s, background .15s;
        }
        .btn-ghost:hover { border-color: var(--modul-renk, #E1611F); color: var(--modul-renk, #E1611F); background: #FDF9F2; }
        .btn-ghost:disabled { opacity: .45; cursor: not-allowed; }

        .btn-danger {
          background: #fff; border: 1.5px solid #E0B4A4; color: #A63D2B;
          border-radius: 6px; padding: 6px 10px; font-size: 12px; font-weight: 600; cursor: pointer;
          display: inline-flex; align-items: center; gap: 5px;
          transition: background .15s, color .15s, border-color .15s;
        }
        .btn-danger:hover { background: #A63D2B; border-color: #A63D2B; color: #fff; }
        .btn-danger.onay { background: #A63D2B; border-color: #A63D2B; color: #fff; }

        /* Sadece ikon taşıyan kompakt buton — tablo satırlarındaki sil/düzenle için. */
        .btn-ikon {
          background: transparent; border: 1px solid transparent; border-radius: 5px;
          padding: 3px; cursor: pointer; color: #A6957A;
          display: inline-flex; align-items: center; justify-content: center;
          transition: background .15s, color .15s, border-color .15s;
        }
        .btn-ikon:hover { background: #F2E8D8; color: #4A3B28; border-color: #E4D8C0; }
        .btn-ikon.tehlike:hover { background: #A63D2B; color: #fff; border-color: #A63D2B; }
        table { border-collapse: collapse; width: 100%; }
        th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .06em;
             color: var(--erp-text-2); font-weight: 600; padding: 10px 12px; border-bottom: 1px solid var(--erp-line); }
        td { padding: 12px; border-bottom: 1px solid var(--erp-line-soft); font-size: 14px; }
        tr:hover td { background: var(--erp-hover); }
        /* MOBIL DUZEN SINIFLA DA ACILABILIR (kullanici, 15 Eylul: "alt cubuk mobilde gorunmuyor,
           tanimlarda yaptigim duzenleme cikmiyor"). SEBEP: kurallar yalniz 720px genislik esigine
           bagliydi; genis telefonlar/tabletler ve "masaustu site" kipi 720'nin ustunde kaliyor, bu
           yuzden alt cubuk hic cikmiyor ve mobil ayarlari uygulanmiyordu. Artik govdeye
           mobil-duzen sinifi konunca ayni kurallar genislikten bagimsiz gecerli; masaustu-duzen
           sinifi ise dar ekranda bile masaustu duzenini zorluyor.
           NOT: bu blok bir sablon dizesi icinde — yorumlarda ters tirnak KULLANILMAZ. */
        .ust-menu { display: flex; }
        body.mobil-duzen .sidebar, body.mobil-duzen .ust-menu { display: none; }
        body.mobil-duzen .mobile-tabs { display: flex !important; }
        body.mobil-duzen .main-area { padding: 16px !important; padding-bottom: 84px !important; max-width: 100% !important; }
        body.mobil-duzen .main-area.no-pad { padding: 0 0 84px !important; }
        body.mobil-duzen .tanimlar-grid { grid-template-columns: 1fr !important; }
        /* TANIMLAR ACILIR BASLIK (v1.588.0, 115 TanimBasligi): kapali basligi izleyen kardesler gizli. */
        [data-tanim-baslik][data-kapali="1"] ~ *, div[data-kapali="1"] ~ * { display: none !important; }
        [data-tanim-baslik]:hover { color: var(--erp-primary); }
        body.mobil-duzen table { font-size: 12px; }
        body.mobil-duzen th { padding: 6px 7px; font-size: 10px; }
        body.mobil-duzen td { padding: 6px 7px; font-size: 12px; }
        /* Masaustu kipinde sidebar'in KENDI display degeri korunuyor: "flex" diye zorlamak ic
           duzeni bozuyor ve dugmeler sifir genislige dusuyordu (15 Eylul). Yalnizca dar ekran
           media sorgusunun gizlemesini geri aliyoruz. */
        body.masaustu-duzen .sidebar { display: revert !important; }
        body.masaustu-duzen .ust-menu { display: flex !important; }
        /* UST MENU DAR EKRANDA (tablet dikey ~900px): once firma adi, sonra grup ikonlari gizlenir
           ki menu sagdaki ikonlarin altina girmesin. Kaydirma cozum degil: acilir listeler kirpilir. */
        @media (max-width: 1100px) { .ust-menu-unvan { display: none; } }
        /* SIKISIKLIK KADEMELERI (25 Eylul, kullanici tabletinde "Finans" ikonlarin altina girdi):
           genislik esigi yetmiyor, cihazin yazi boyutu ayari menuyu genisletiyor. Kademeyi olcum
           belirliyor (ustMenuSigdir): 1 grup ikonlari gizli, 2 yalniz ikon (yazilar gizli),
           3 ek olarak Anasayfa dugmesi gizli (logo zaten anasayfaya goturuyor), 4 butun gruplar tek
           "Menu" dugmesinde (telefon masaustu gorunumunde 3 bile sigmadi, 25 Eylul). */
        .ust-menu.sik-1 .ust-menu-grup-ikon { display: none !important; }
        .ust-menu.sik-2 .ust-menu-etiket, .ust-menu.sik-3 .ust-menu-etiket { display: none; }
        .ust-menu.sik-3 [data-nav="Anasayfa"] { display: none !important; }
        .ust-menu-dar { display: none; }
        .ust-menu.sik-4 .ust-menu-normal { display: none !important; }
        .ust-menu.sik-4 .ust-menu-dar { display: block; }
        body.masaustu-duzen .mobile-tabs { display: none !important; }

        /* MATRIS TABLO GORUNUMU (15 Eylul): baslik zemini, ince dikey cizgiler, zebra satir.
           Tek yerde duruyor ki butun matrisler ayni gorunsun (siparis, planlama, fis, tedarik). */
        .matris-tablo th { background: var(--erp-head); }
        .matris-tablo th, .matris-tablo td { border-right: 1px solid var(--erp-line-soft); }
        .matris-tablo th:last-child, .matris-tablo td:last-child { border-right: none; }
        .matris-tablo tbody tr:nth-child(even) > td { background: var(--erp-zebra); }
        .matris-tablo tbody tr:hover > td { background: var(--erp-hover); }
        /* RAPOR: SABİT BAŞLIK (v1.629.0 — kullanıcı: "aşağı indiğimizde başlıklar yukarıda kalıyor"). Tablo kendi
           kaydırma kutusunda (245 .rapor-kaydirma); başlık + arama satırı üstte, toplam satırı altta yapışık kalır.
           Zemin beyaz — yapışık satırın arkasından kayan liste görünmesin. */
        .rapor-kaydirma thead { position: sticky; top: 0; z-index: 3; }
        .rapor-kaydirma thead th { background: #fff; }
        .rapor-kaydirma tfoot { position: sticky; bottom: 0; z-index: 2; }
        .rapor-kaydirma tfoot td { background: #fff; }
        /* SİPARİŞ KARTI BAŞLIK SATIRI (v1.628.0 — kullanıcı: "Başlıkların rengi değişsin", ardından "Renkler çok baskın
           oldu, tonunu açalım"): sipariş tipinin AÇIK tonu (satış açık mavi, alış açık kahve), yazı aynı rengin koyusu.
           Hücrelerde satır içi renk var; !important o yüzden. */
        .matris-tablo[data-siparis-kart-tablo] tbody tr[data-siparis-kart-baslik] > th { background: #E3EDF5 !important; color: #1F4E73 !important; }
        .matris-tablo[data-siparis-kart-tablo][data-tip="alis"] tbody tr[data-siparis-kart-baslik] > th { background: #F1E6DA !important; color: #6B4426 !important; }
        /* NOTLU SİPARİŞ SATIRI (v1.623.0): zebra/hover sarıyı ezmesin — not var, bir bakışta. Ürün hücresi (rowspan) hariç. */
        .matris-tablo tbody tr[data-kart-notlu-satir] > td:not([rowspan]), .matris-tablo tbody tr[data-kart-not-satiri] > td { background: #FFF6DA; }
        .matris-tablo tbody tr[data-kart-notlu-satir]:hover > td:not([rowspan]) { background: #FFEFC2; }

        @media (max-width: 720px) {
          .sidebar, .ust-menu { display: none; }
          .mobile-tabs { display: flex !important; }
          .main-area { padding: 16px !important; padding-bottom: 84px !important; max-width: 100% !important; }
          .main-area.no-pad { padding: 0 0 84px !important; }
          .tanimlar-grid { grid-template-columns: 1fr !important; }
          /* MATRİS DAR EKRANDA (kullanıcı, 14 Eylül: "matris her yerde olsun, ekrana sığmayacağı
             zaman küçülebilir veya alt satıra inebilir"). Tablolar satır kırmak yerine YATAY
             KAYDIRILIYOR ve bir tık küçülüyor: beden sütunlarını alt satıra indirmek matrisin
             okunma biçimini bozar (aynı beden aynı sütunda kalmalı). Kaydırma parmakla doğal. */
          table { font-size: 12px; }
          th { padding: 6px 7px; font-size: 10px; }
          td { padding: 6px 7px; font-size: 12px; }
          .matris-kap, .main-area table { max-width: 100%; }
          .matris-kap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        }
        @media print {
          body * { visibility: hidden; }
          #ekstre-yazdir-alani, #ekstre-yazdir-alani *,
          .yazdir-alani, .yazdir-alani * { visibility: visible; }
          #ekstre-yazdir-alani, .yazdir-alani { position: absolute; top: 0; left: 0; width: 100%; padding: 24px; }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* Mobil sekme çubuğu (üstte, sidebar gizliyken görünür) */}
      <nav
        className="mobile-tabs"
        style={{
          display: "none",
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          background: "var(--erp-topbar)",
          borderTop: "2px solid var(--erp-line)",
          padding: "8px 8px calc(8px + env(safe-area-inset-bottom))",
          gap: 4,
        }}
      >
        {/* ALT ÇUBUK KULLANICININ AYARINDAN (14 Eylül): Tanımlar > Mobil Görünüm'de sıralanan
            GÖRÜNÜR modüllerin ilk dördü. Ayar yoksa varsayılan sıra geçerli; on iki sekmeyi dar
            ekrana sığdırmaya çalışmak yerine dördü burada, gerisi "Tümü" listesinde. */}
        {(() => {
          const ikonlar = {
            anasayfa: <Home size={18} />, tanimlar: <Palette size={18} />, stok: <Boxes size={18} />, mamulstok: <Package size={18} />, fiyatlistesi: <Tag size={18} />, sevkiyat: <Truck size={18} />, alissatis: <ArrowLeftRight size={18} />,
            uretim: <Hammer size={18} />, cari: <Users size={18} />, siparis: <ClipboardList size={18} />,
            satinalma: <PackageCheck size={18} />, depo: <Layers size={18} />, paketleme: <PackageCheck size={18} />,
            gorevler: <MessageCircle size={18} />, planlama: <Compass size={18} />, fisler: <FileText size={18} />,
            muhasebe: <Wallet size={18} />,
          };
          return mobilGorunum.gorunur.slice(0, mobilGorunum.altCubukSayisi).map((k) => ({
            key: k, label: (MOBIL_MODULLER.find((m) => m.key === k) || {}).ad || k, icon: ikonlar[k] || <Home size={18} />,
          }));
        })().map((t) => (
          <button
            key={t.key}
            onClick={() => menudenSekmeSec(t.key)}
            style={{
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
              padding: "6px 4px", borderRadius: "var(--erp-r-md)", border: "none",
              borderTop: "2px solid transparent",
              // SEÇİLİ ÖGE ZEMİNİ — palet değişikliğinde ATLANMIŞTI (kullanıcı ekran görüntüsüyle
              // bildirdi, 7 Eylül): koyu kahve kutu açık mor çubuğun içinde duruyor, üzerindeki
              // mor yazı okunmuyordu. Sol menüdeki `NavItem` ile aynı ton.
              // YENİ TASARIM (v1.449.0): üst menüyle aynı dil — açık kırmızı zemin, kırmızı ikon.
              background: tab === t.key ? "var(--erp-accent-tint)" : "transparent",
              color: tab === t.key ? "var(--erp-accent)" : "var(--erp-text-2)",
              fontSize: 11, fontWeight: 600, cursor: "pointer",
            }}
          >
            {t.icon}
            <span style={{ color: tab === t.key ? "var(--erp-accent)" : "var(--erp-text-2)" }}>{t.label}</span>
          </button>
        ))}

        {/* TÜMÜ (kullanıcı, 15 Eylül: "masaüstü moda nasıl geçeceğiz"). Alt çubuğa sığmayan
            modüller ve DÜZEN ANAHTARI burada. Bu düğme olmadan telefonda ne diğer modüllere ne de
            masaüstü görünümüne dönmenin yolu vardı — "her zaman mobil" seçen kullanıcı kilitleniyordu. */}
        <button
          type="button"
          data-mobil-tumu="1"
          onClick={() => setMobilMenuAcik(true)}
          style={{
            flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
            border: "none", background: "transparent", color: "var(--erp-text-2)",
            fontSize: 11, fontWeight: 600, cursor: "pointer", padding: "4px 2px",
          }}
        >
          <Layers size={18} />
          <span>Tümü</span>
        </button>
      </nav>

      {/* TÜMÜ paneli: görünür bütün modüller + "Masaüstü görünümü" düğmesi. */}
      {mobilMenuAcik && (
        <div data-mobil-menu="1" onClick={() => setMobilMenuAcik(false)}
          // zIndex 520 (v1.744.80): kayıt pencereleri (100–200) açıkken "Tümü" listesi kartın ARKASINDA açılıyordu; üst menü (510) gibi önde.
          style={{ position: "fixed", inset: 0, zIndex: 520, background: "rgba(34,27,20,.45)", display: "flex", alignItems: "flex-end" }}>
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: "var(--erp-panel-2)", width: "100%", maxHeight: "80vh", overflowY: "auto",
              borderRadius: "14px 14px 0 0", padding: 14, paddingBottom: "calc(14px + env(safe-area-inset-bottom))" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}>
              <b style={{ fontSize: 15 }}>Tüm ekranlar</b>
              <button type="button" onClick={() => setMobilMenuAcik(false)}
                style={{ marginLeft: "auto", border: "none", background: "none", cursor: "pointer", color: "var(--erp-text-2)", display: "flex" }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
              {mobilGorunum.gorunur.map((k) => (
                <button key={k} type="button" data-mobil-menu-modul={k}
                  onClick={() => { menudenSekmeSec(k); setMobilMenuAcik(false); }}
                  style={{ padding: "12px 10px", borderRadius: "var(--erp-r-lg)", border: `1px solid ${tab === k ? "var(--erp-text)" : "var(--erp-border)"}`,
                    background: tab === k ? "var(--erp-hover)" : "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left" }}>
                  {(MOBIL_MODULLER.find((m) => m.key === k) || {}).ad || k}
                </button>
              ))}
            </div>
            <button type="button" data-mobil-masaustu="1"
              onClick={() => { mobilDuzenKipiAyarla("kapali"); setMobilMenuAcik(false); showToast("Masaüstü görünümüne geçildi — geri dönmek için Tanımlar > Mobil Görünüm"); }}
              style={{ marginTop: 12, width: "100%", padding: "13px", borderRadius: "var(--erp-r-lg)", border: "1px solid #6B4E8A",
                background: "#6B4E8A1A", color: "var(--erp-purple)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
              Masaüstü görünümüne geç
            </button>
          </div>
        </div>
      )}

      {/* ---- ÜST MENÜ (25 Eylül, v1.449.0) ----
          Kullanıcı: "Tasarımımız çok eski… siyah kolon hoş değil, güncel tasarım lazım." Üç yön
          gösterildi, seçim "C'nin yerleşimi, A'nın renkleri": YAN KOLON YOK. Modüller üstte yatay
          menüde, gruplar açılır liste; açık sekmeler hemen altındaki şeritte. Tablette ekranın
          tamamı içeriğe kalıyor (yan kolon genişliğin dörtte birini yiyordu).

          Menü grupları ve yetki koşulları eski yan menüyle AYNI (17 Eylül kararları): Anasayfa ve
          Planlama grupsuz; Depo, Üretim, Siparişler, Finans açılır. Sohbet, Günlük, Onay ve
          Tanımlar sağda ikon; kullanıcı, sürüm ve çıkış kullanıcı menüsünde.

          AÇILIR LİSTE İÇERİĞİ KAPALIYKEN DE DOM'DA (display:none): modül düğmeleri `data-nav` ile
          her an bulunabiliyor (testler ve klavye kısayolları aynı düğmeye basıyor).

          PANEL kullanıcısında hiç çizilmiyor: menü yoksa yanlış ekrana gidilemez. Mobilde de
          gizli (CSS): orada alt sekme çubuğu var. */}
      {!panelKullanicisi && (() => {
        const grupAc = (ad) => setAcikUstMenu((o) => (o === ad ? null : ad));
        const git = (anahtar) => { menudenSekmeSec(anahtar); setAcikUstMenu(null); };
        const benId = aktifKullanici ? aktifKullanici.id : null;
        // ROZET = açık görevlerim + okunmamış mesajlar (eski yan menüdeki hesap, aynen).
        const sohbetRozeti = (() => {
          if (!benId) return 0;
          const gorevSayisi = acikGorevSayisi(gorevler, benId);
          const mesajSayisi = [...new Set((mesajlar || []).map((m) => m.kanal))]
            .filter((k) => k === "ekip" || String(k).split("|").includes(benId))
            .reduce((t, k) => t + okunmamisSayisi(mesajlar, k, (mesajOkumalari || {})[k], benId), 0);
          return gorevSayisi + mesajSayisi;
        })();
        const ustDugme = (etkin) => ({
          height: 36, display: "flex", alignItems: "center", gap: 5, padding: "0 11px", border: "none",
          borderRadius: "var(--erp-r-md)", cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0,
          fontSize: 13.5, fontWeight: etkin ? 700 : 600,
          background: etkin ? "var(--erp-accent-tint)" : "transparent",
          color: etkin ? "var(--erp-accent)" : "var(--erp-text-2)",
        });
        const ikonDugme = { width: 38, height: 38, position: "relative", display: "flex", alignItems: "center", justifyContent: "center",
          border: "none", borderRadius: "var(--erp-r-md)", background: "transparent", cursor: "pointer", color: "var(--erp-text-2)", flexShrink: 0 };
        const rozetStili = { position: "absolute", top: 2, right: 2, minWidth: 16, height: 16, padding: "0 4px", borderRadius: "var(--erp-r-pill)",
          background: "var(--erp-accent)", color: "#fff", fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" };
        // ALAN ÜYELERİ (v1.645.11): Kasa & Banka, Çek & Senet ve Rapor menüde yok, Ödeme & Tahsilat alanının sekmeleri —
        // açıkken menüde "Ödeme & Tahsilat" ve Finans grubu seçili görünür.
        const menuSekmesi = ({ muhasebe: "odemetahsilat", cekler: "odemetahsilat", odemerapor: "odemetahsilat", bankaexcel: "odemetahsilat" })[tab] || tab;
        const Grup = ({ ad, ikon, sekmeler, children }) => {
          const icindeAktif = sekmeler.includes(menuSekmesi);
          const acik = acikUstMenu === ad;
          return (
            <div style={{ position: "relative", flexShrink: 0 }}>
              <button type="button" data-nav-grup={ad} aria-label={`${ad} menüsü`} aria-expanded={acik}
                onClick={() => grupAc(ad)} style={ustDugme(icindeAktif)}>
                <span className="ust-menu-grup-ikon" style={{ display: "flex" }}>{ikon}</span><span className="ust-menu-etiket">{ad}</span>{acik ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
              <div data-ust-menu-liste={ad} style={{
                display: acik ? "flex" : "none", flexDirection: "column", gap: 2, position: "absolute", top: 42, left: 0, zIndex: 20,
                minWidth: 200, padding: 6, background: "var(--erp-panel)", border: "1px solid var(--erp-line)",
                borderRadius: "var(--erp-r-lg)", boxShadow: "0 12px 32px rgba(16, 24, 40, 0.12)",
              }}>
                {children}
              </div>
            </div>
          );
        };
        const oge = (anahtar, label, icon) => (
          <NavItem icon={icon} label={label} active={menuSekmesi === anahtar} onClick={() => git(anahtar)} renk={MODUL_RENK[anahtar]} />
        );
        return (
          <header className="ust-menu" ref={ustMenuRef} data-aktif-kullanici={aktifKullanici ? String(aktifKullanici.id) : ""} style={{
            // `display` burada YOK, CSS'te (.ust-menu): satır içi stil mobilde gizleyen kuralı ezerdi.
            position: "fixed", top: 0, left: 0, right: 0, zIndex: 510, height: UST_MENU_YUKSEKLIGI,
            alignItems: "center", gap: 2, padding: "0 12px",
            background: "var(--erp-topbar)", borderBottom: "1px solid var(--erp-line-soft)",
          }}>
            {/* Açık liste varken dışarı tıklamak kapatır (sayfanın geri kalanı tıklamayı almaz). */}
            {acikUstMenu && (
              <div onClick={() => setAcikUstMenu(null)} style={{ position: "fixed", inset: 0, zIndex: 1 }} aria-hidden="true" />
            )}
            <button type="button" onClick={() => git("anasayfa")} title="Anasayfa"
              style={{ display: "flex", alignItems: "center", gap: 9, marginRight: 10, padding: 0, border: "none", background: "none", cursor: "pointer", flexShrink: 0 }}>
              {(tanimlar.firmaBilgileri || {}).logo ? (
                <img src={tanimlar.firmaBilgileri.logo} alt="Logo" style={{ width: 32, height: 32, objectFit: "contain", borderRadius: "var(--erp-r-md)", background: "#fff" }} />
              ) : (
                <span style={{ width: 32, height: 32, borderRadius: "var(--erp-r-md)", background: "var(--erp-accent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Hammer size={17} color="#fff" />
                </span>
              )}
              <span className="ust-menu-unvan" style={{ fontWeight: 800, fontSize: 15, color: "var(--erp-text)", letterSpacing: "-0.01em" }}>
                {(tanimlar.firmaBilgileri || {}).unvan || "Atölye ERP"}
              </span>
            </button>
            <div ref={ustMenuNavRef} style={{ display: "flex", alignItems: "center", gap: 2, flex: 1, minWidth: 0, position: "relative", zIndex: 2 }}>
              {(() => {
                // MENÜ TANIMI TEK YERDE: normal menü ve dar ekrandaki ☰ listesi aynı tablodan
                // çiziliyor — biri güncellenip öteki unutulmasın. Gruplar ve yetki koşulları
                // eski yan menüyle aynı (17 Eylül kararları; Planlama grupsuz).
                const yetki = (m) => kullaniciYetkisiVar(m, "goruntuleme");
                const menu = [
                  { tek: "anasayfa", ad: "Anasayfa", ikon: <Home size={15} /> },
                  { ad: "Depo", ikon: <Layers size={15} />, ogeler: [
                    // MAMUL STOK ayrı öğe (v1.455.0, kullanıcı: "stokta mamul stoğunu ayıralım, deponun
                    // alt sekmesi olsun"): Stok hammadde/yarı mamul/hizmet, Mamul Stok yalnız mamul.
                    ["stok", "Stok", <Boxes size={16} />], ["mamulstok", "Ürün Stok", <Package size={16} />],
                    // FİYAT LİSTESİ (v1.550.0): fiyat grubu seç → modellerin o fiyatı, düzelt, toplu % / tutar, farklı kaydet.
                    yetki("stok") && ["fiyatlistesi", "Fiyat Listesi", <Tag size={16} />],
                    ["depo", "Depo", <Layers size={16} />], ["paketleme", "Paketleme", <PackageCheck size={16} />],
                    // SEVKİYAT + ALIŞ/SATIŞ (v1.667.0, 239): ürün satışı depodan; ikisi de aynı fiş penceresini açar.
                    ["sevkiyat", "Sevkiyat", <Truck size={16} />], ["alissatis", "Alış / Satış", <ArrowLeftRight size={16} />],
                    // YENİ STOK MODELİ (A1-E, yalnız yerel dal): yalnız model kurulu veritabanında (stk2Kurulu, sessiz yoklama) ve stok
                    // görüntüleme yetkisiyle görünür. Kurulu olmayan her yerde menü bugünküyle aynı kalır.
                    stk2Kurulu && yetki("stok") && ["stk2", "Stok (yeni model)", <Boxes size={16} />]] },
                  { ad: "Üretim", ikon: <Hammer size={15} />, ogeler: [
                    yetki("uretim") && ["uretim", "Üretim", <Hammer size={16} />],
                    // ÜRETİM RAPORU (v1.706.0, 276): anlık durum, proses hedef/gerçekleşen, personel günlük üretimi.
                    yetki("uretim") && ["uretimrapor", "Üretim Raporu", <TrendingUp size={16} />], yetki("stok") && ["modelhane", "Modelhane", <Palette size={16} />]] },
                  { tek: "planlama", ad: "Planlama", ikon: <Compass size={15} /> },
                  { ad: "Siparişler", ikon: <ClipboardList size={15} />, ogeler: [
                    // TEKLİF menüden kalktı (v1.723.0): Sipariş'in alt sekmesi (Liste · Raporlar · Teklif).
                    ["siparis", "Sipariş", <ClipboardList size={16} />], ["satinalma", "Alış Siparişi", <PackageCheck size={16} />]] },
                  { ad: "Finans", ikon: <Wallet size={15} />, ogeler: [
                    yetki("cari") && ["cari", "Cari", <Users size={16} />],
                    // ÖDEME & TAHSİLAT ALANI (v1.645.8 / v1.645.10 / v1.645.11): giriş + Kasa & Banka + Çek & Senet + Rapor tek alan
                    // (üstte ortak sekme şeridi, 260 OdemeAlaniSeridi). Kullanıcı (v1.645.11): "Kasa & Banka, Çek & Senet'i kaldırabilirsin,
                    // tek çatıya topladık" — menüde yalnız alan var; iki ekran şeritten açılır (sekme anahtarları muhasebe / cekler aynı,
                    // bağlantılar ve "kasaya git" yolları çalışmaya devam eder). Yetki: muhasebe (cari yetkisi olmayan muhasebeci de girer).
                    yetki("muhasebe") && ["odemetahsilat", "Ödeme & Tahsilat", <ArrowDownCircle size={16} />],
                    // FİNANS RAPORU (v1.463.0): varlık özeti ve kayıtlı finans raporları.
                    // CARİ MUTABAKAT (v1.673.0, 263): dönem sonu mutabakat mektupları.
                    yetki("cari") && ["mutabakat", "Cari Mutabakat", <FileText size={16} />],
                    yetki("muhasebe") && gorebilirMi(tanimlar, aktifKullanici, "finansRaporlari") && ["finansrapor", "Finans Raporu", <TrendingUp size={16} />],
                    // GELİR / GİDER (20 Eylül): her gün kullanılan bir defter, finansın içinde.
                    yetki("muhasebe") && gorebilirMi(tanimlar, aktifKullanici, "finansRaporlari") && ["gelirgider", "Gelir / Gider", <FileText size={16} />], yetki("fisler") && ["fisler", "Fişler", <FileText size={16} />]] },
                ].map((g) => (g.ogeler ? { ...g, ogeler: g.ogeler.filter(Boolean) } : g));
                return (
                  <>
                    <div className="ust-menu-normal" style={{ display: "flex", alignItems: "center", gap: 2 }}>
                      {menu.map((g) => (g.tek ? (
                        <button key={g.tek} type="button" data-nav={g.ad} title={g.ad} onClick={() => git(g.tek)} style={ustDugme(tab === g.tek)}>
                          <span className="ust-menu-grup-ikon" style={{ display: "flex" }}>{g.ikon}</span><span className="ust-menu-etiket">{g.ad}</span>
                        </button>
                      ) : (
                        // İŞLEV ÇAĞRISI, <Grup> DEĞİL (v1.491.0): `Grup` render içinde tanımlı; JSX etiketi
                        // olarak kullanılınca her çizimde YENİ bir bileşen türü sayılıyor ve React bütün
                        // grubu söküp yeniden kuruyordu (ölçüldü: her veri yüklemesinde 4 grup silinip
                        // eklendi). Düz çağrıda yalnız DOM öğeleri kalır, yerinde güncellenir.
                        <React.Fragment key={g.ad}>
                          {Grup({ ad: g.ad, ikon: g.ikon, sekmeler: g.ogeler.map((o) => o[0]),
                            children: g.ogeler.map(([anahtar, label, icon]) => <React.Fragment key={anahtar}>{oge(anahtar, label, icon)}</React.Fragment>) })}
                        </React.Fragment>
                      )))}
                    </div>
                    {/* ☰ MENÜ — en dar kademe (sik-4): en sıkışık hâl bile sığmayınca (telefon masaüstü
                        görünümünde, kullanıcı ekran görüntüsü 25 Eylül) bütün modüller tek listede.
                        Öğeler `data-nav` TAŞIMIYOR: aynı ad iki düğmede olmasın (testler ve kısayollar
                        ilkini bulur); tıklama aynı `git`e gidiyor. */}
                    <div className="ust-menu-dar" style={{ position: "relative" }}>
                      <button type="button" aria-label="Menü" title="Menü" aria-expanded={acikUstMenu === "dar"} onClick={() => grupAc("dar")}
                        style={{ ...ustDugme(false), gap: 6 }}>
                        <Menu size={18} /> <span>Menü</span>
                      </button>
                      <div style={{
                        display: acikUstMenu === "dar" ? "flex" : "none", flexDirection: "column", gap: 2, position: "absolute", top: 42, left: 0, zIndex: 20,
                        width: 240, maxHeight: "calc(100vh - 80px)", overflowY: "auto", padding: 6, background: "var(--erp-panel)",
                        border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-lg)", boxShadow: "0 12px 32px rgba(16, 24, 40, 0.12)",
                      }}>
                        {menu.map((g) => (g.tek ? (
                          <button key={g.tek} type="button" data-nav-dar={g.ad} onClick={() => git(g.tek)} style={{ ...ustDugme(tab === g.tek), width: "100%", justifyContent: "flex-start", fontWeight: tab === g.tek ? 700 : 500 }}>
                            {g.ikon}{g.ad}
                          </button>
                        ) : g.ogeler.length > 0 && (
                          <div key={g.ad} style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 4 }}>
                            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--erp-text-3)", padding: "4px 10px 2px" }}>{g.ad}</div>
                            {g.ogeler.map(([anahtar, label, icon]) => (
                              <button key={anahtar} type="button" data-nav-dar={label} onClick={() => git(anahtar)}
                                style={{ ...ustDugme(menuSekmesi === anahtar), width: "100%", justifyContent: "flex-start", fontWeight: menuSekmesi === anahtar ? 700 : 500 }}>
                                {icon}{label}
                              </button>
                            ))}
                          </div>
                        )))}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 2, position: "relative", zIndex: 2 }}>
              {/* SOHBET: her an lazım, ikon + rozet. */}
              <button type="button" data-nav="Sohbet" aria-label="Sohbet" title="Sohbet" onClick={() => git("gorevler")}
                style={{ ...ikonDugme, ...(tab === "gorevler" ? { background: "var(--erp-accent-tint)", color: "var(--erp-accent)" } : {}) }}>
                <MessageCircle size={18} />
                {sohbetRozeti > 0 && <span className="mono" data-nav-rozet={sohbetRozeti} style={rozetStili}>{sohbetRozeti}</span>}
              </button>
              {/* KILAVUZ (v1.698, 271): herkes görür; rolüne göre ilgili bölüm önde açılır. */}
              <button type="button" data-nav="Kılavuz" aria-label="Kullanım kılavuzu" title="Kullanım kılavuzu" onClick={() => git("kilavuz")}
                style={{ ...ikonDugme, ...(tab === "kilavuz" ? { background: "var(--erp-accent-tint)", color: "var(--erp-accent)" } : {}) }}>
                <BookOpen size={18} />
              </button>
              {kullaniciYetkisiVar("tanimlar", "goruntuleme") && (
                <button type="button" data-nav="Günlük" aria-label="Günlük" title="Günlük" onClick={() => git("gunluk")}
                  style={{ ...ikonDugme, ...(tab === "gunluk" ? { background: "var(--erp-accent-tint)", color: "var(--erp-accent)" } : {}) }}>
                  <ScrollText size={18} />
                </button>
              )}
              {aktifKullanici && aktifKullanici.rol === "Yönetici" && (
                <button type="button" aria-label="Onay Bekleyenler" title="Onay Bekleyenler" onClick={() => setOnayPaneliAcik(true)}
                  style={{ ...ikonDugme, color: bekleyenOnaylar.length + onayUygulamaKayitlari.length > 0 ? "var(--erp-wait)" : "var(--erp-text-2)" }}>
                  <AlertTriangle size={18} />
                  {/* 973: sunucuda doğrulanmamış onaylı işlemler de sayılır (istek "Onaylandı" — bekleyenlerde yok). */}
                  {bekleyenOnaylar.length + onayUygulamaKayitlari.length > 0 && <span className="mono" style={{ ...rozetStili, background: "var(--erp-wait)" }}>{bekleyenOnaylar.length + onayUygulamaKayitlari.length}</span>}
                </button>
              )}
              {/* SİTE BİLDİRİMİ (v1.658.0, 266 useSiteBildirimleri): bekleyen siteden sipariş + kayıt talebi. */}
              {(siteBildirim.siparis + siteBildirim.kayit) > 0 && (
                <button type="button" data-site-bildirim="1" aria-label="Siteden gelen talepler"
                  title={`Siteden: ${siteBildirim.siparis} sipariş talebi · ${siteBildirim.kayit} kayıt talebi`}
                  onClick={() => git(siteBildirim.siparis > 0 ? "siparis" : "cari")}
                  style={{ ...ikonDugme, color: "#2F6B3A" }}>
                  <Globe size={18} />
                  <span className="mono" style={{ ...rozetStili, background: "#2F6B3A" }}>{siteBildirim.siparis + siteBildirim.kayit}</span>
                </button>
              )}
              {kullaniciYetkisiVar("tanimlar", "goruntuleme") && (
                <button type="button" aria-label="Tanımlar / Ayarlar" title="Tanımlar / Ayarlar" onClick={() => git("tanimlar")}
                  style={{ ...ikonDugme, ...(tab === "tanimlar" ? { background: "var(--erp-accent-tint)", color: "var(--erp-accent)" } : {}) }}>
                  <Settings size={18} />
                </button>
              )}
              {/* KULLANICI MENÜSÜ: ad, rol, sürüm (hata bildirirken hangi paket), çıkış. */}
              <div style={{ position: "relative", marginLeft: 4 }}>
                <button type="button" aria-label="Kullanıcı menüsü" title={kullaniciGorunenAdi(aktifKullanici) || "Kullanıcı"}
                  onClick={() => grupAc("kullanici")}
                  style={{ width: 34, height: 34, border: "none", borderRadius: "var(--erp-r-pill)", cursor: "pointer",
                    background: "var(--erp-text)", color: "#fff", fontSize: 12, fontWeight: 700 }}>
                  {(kullaniciGorunenAdi(aktifKullanici) || "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toLocaleUpperCase("tr-TR")}
                </button>
                <div style={{
                  display: acikUstMenu === "kullanici" ? "flex" : "none", flexDirection: "column", gap: 8, position: "absolute", top: 42, right: 0, zIndex: 20,
                  width: 250, padding: 14, background: "var(--erp-panel)", border: "1px solid var(--erp-line)",
                  borderRadius: "var(--erp-r-lg)", boxShadow: "0 12px 32px rgba(16, 24, 40, 0.12)",
                }}>
                  {aktifKullanici && (
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>{kullaniciGorunenAdi(aktifKullanici)}</div>
                      <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>{aktifKullanici.rol}</div>
                    </div>
                  )}
                  {!girisSistemiAktif && (
                    <div style={{ fontSize: 11, color: "var(--erp-text-2)", fontStyle: "italic" }}>Test modu — kullanıcı girişi pasif</div>
                  )}
                  <div style={{ fontSize: 11, color: "var(--erp-text-3)", lineHeight: 1.5 }}>
                    Veriler tüm kullanıcılar arasında paylaşılır. Ekip üyeleri aynı liste ve stokları görür.
                  </div>
                  {/* SÜRÜM — hata bildirilirken hangi paketin kullanıldığı bilinmeli. */}
                  <div className="mono" title={`${SURUM_NOTU}\n${SURUM_TARIHI}`} style={{ fontSize: 11, color: "var(--erp-text-3)" }}>
                    v{SURUM} · {SURUM_TARIHI}
                  </div>
                  {aktifKullanici && girisSistemiAktif && (
                    <button type="button" onClick={() => { setAcikUstMenu(null); kullaniciCikisYap(); }} title="Çıkış Yap"
                      style={{ display: "flex", alignItems: "center", gap: 8, height: 36, padding: "0 10px", border: "1px solid var(--erp-line)",
                        borderRadius: "var(--erp-r-md)", background: "var(--erp-panel)", color: "var(--erp-text)", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
                      <LogOut size={15} /> Çıkış yap
                    </button>
                  )}
                </div>
              </div>
            </div>
          </header>
        );
      })()}

      {/* Content */}
      <main
        className={`main-area${tab === "anasayfa" ? " no-pad" : ""}`}
        style={{
          // GENİŞLİK SINIRI KALDIRILDI.
          //
          // 1100px, uzun metin okumak için makul bir ölçüdür; ama bu uygulama metin okutmuyor,
          // TABLO gösteriyor: 40 bedenlik reçete matrisi, stok durumu, sipariş kalemleri.
          // Sınır yüzünden tablolar yatay kaydırmaya düşüyor ve ekranın sağı boş kalıyordu.
          //
          // Üst sınır yine de var (1800px): çok geniş ekranlarda satırlar okunamayacak kadar
          // uzamasın diye.
          flex: 1, padding: tab === "anasayfa" ? 0 : "14px 32px 28px", maxWidth: tab === "anasayfa" ? "none" : 1800,
          minWidth: 0,
          "--modul-renk": MODUL_RENK[tab],
        }}
      >
        {/* BEKLEYEN YAZMA ŞERİDİ (15 Eylül): buluta gidememiş tablolar. Kapatılamaz — kapanması
            için gönderilmesi gerekir; gizlemek kullanıcıyı tekrar ikiye bölünmüş veriye götürür. */}
        {/* OTURUM DÜŞTÜ ŞERİDİ (21 Eylül): jeton yenilenemedi ya da bir yazma anonim gidip
            reddedildi. Veri bu cihazda duruyor; tek yapılacak yeniden giriş — sonra bekleyen
            kayıtlar "Yeniden dene" ile ya da kendiliğinden gönderilir. */}
        {(oturumDustu || Object.values(bekleyenYazmalar).some((v) => v && /42501|permission denied|yetkisi yok/i.test(String(v.hata || ""))
          && /anon|giriş yap/i.test(String(v.hata || "")))) && (
          <div data-oturum-dustu="1" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
            background: "var(--erp-void-tint)", border: "1px solid var(--erp-void)", borderRadius: "var(--erp-r-md)",
            padding: "8px 12px", marginBottom: 8, fontSize: 13, color: "var(--erp-void)" }}>
            <AlertTriangle size={16} />
            <span style={{ flex: "1 1 260px" }}>
              <b>Bulut oturumunuz kapandı.</b> Yaptığınız kayıtlar bu cihazda duruyor ama buluta gitmiyor.
              Yeniden giriş yapınca gönderilir.
            </span>
            <button type="button" className="btn-primary" data-yeniden-giris="1"
              onClick={() => setBulutGirisGerekli({ sebep: "oturum-dustu" })}
              style={{ padding: "6px 14px", fontSize: 13 }}>
              Yeniden giriş yap
            </button>
          </div>
        )}
        {/* MAAŞ TAHAKKUKU BEKLİYOR (v1.740.0, karar 3): ay başı maaşları kendiliğinden yazılmaz — onaylanınca MAŞ fişi kesilir. */}
        {maasBekleyen.length === 0 && maasEksik.length > 0 && !maasErtelendi && (
          <div data-maas-eksik={maasEksik.length} style={{ marginBottom: 8, background: "var(--erp-purple-bg, #F1ECF7)", border: "1.5px solid var(--erp-purple, #6B4E8A)",
            borderRadius: "var(--erp-r-md)", padding: "7px 12px", fontSize: 13 }}>
            <b>Maaş tahakkuku yazılamıyor:</b> {maasEksik.map((x) => `${x.ad} — ${MAAS_EKSIK_ADI[x.durum] || x.durum}`).join(", ")}. Sıfır yazılmaz; maaşı ücret
            tanımlama yetkisi olan kullanıcı Tanımlar › Bölümler'de girmeli.
            <button type="button" className="btn-ghost" data-maas-sonra="1" onClick={() => setMaasErtelendi(true)} style={{ padding: "4px 10px", fontSize: 12, marginLeft: 8 }}>Sonra</button>
          </div>
        )}
        {maasBekleyen.length > 0 && !maasErtelendi && (
          <div data-maas-bekliyor={maasBekleyen.length} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8,
            background: "var(--erp-purple-bg, #F1ECF7)", border: "1.5px solid var(--erp-purple, #6B4E8A)", borderRadius: "var(--erp-r-md)", padding: "7px 12px", fontSize: 13 }}>
            <span style={{ flex: "1 1 260px" }}>
              <b>Maaş tahakkuku bekliyor — {maasBekleyen[0].ayAdi}:</b> {maasBekleyen.length} personel,
              {/* 7a (955): toplam yalnız HER satırın tutarı biliniyorsa (ücret gören); değilse "tutar gizli" — 0 ₺ YAZILMAZ. Sunucusuz kipte h.tutar. */}
              {" "}{maasBekleyen.every((y) => typeof (y.tutar ?? y.h.tutar) === "number")
                ? `${maasBekleyen.reduce((t, y) => t + (y.tutar ?? y.h.tutar), 0).toLocaleString("tr-TR")} ₺`
                : <span data-maas-tutar-gizli="1">tutar gizli (sunucu Tanımlar'daki maaşı yazar)</span>}
              <span style={{ color: "var(--erp-text-2)" }}> ({maasBekleyen.map((y) => { const c = (cariler || []).find((x) => x.id === y.cariId); return c ? c.unvan : "?"; }).join(", ")})</span>
              {maasEksik.length > 0 && (
                <span data-maas-eksik={maasEksik.length} style={{ display: "block", color: "var(--erp-red, #B3261E)" }}>
                  Yazılmayacak (sıfır yazılmaz): {maasEksik.map((x) => `${x.ad} — ${MAAS_EKSIK_ADI[x.durum] || x.durum}`).join(", ")}
                </span>
              )}
            </span>
            <button type="button" className="btn-primary" data-maas-onayla="1" onClick={maasTahakkukOnayla} style={{ padding: "6px 14px", fontSize: 13 }}>Onayla</button>
            <button type="button" className="btn-ghost" data-maas-sonra="1" onClick={() => setMaasErtelendi(true)} style={{ padding: "6px 12px", fontSize: 12 }}>Sonra</button>
          </div>
        )}
        {/* İNCELEME GEREKİYOR (v1.744.0, F2 — kullanıcı kararı 2 Kasım): sunucunun KURAL gereği reddettiği değişiklikler. Kendiliğinden
            yeniden gönderilmez; aynı tablonun öteki değişiklikleri gönderilmiştir. Reddedilen yerel hâl yedekte durur (silinmez);
            Yönetici "Yerel hâli bırak" ile sunucudaki hâli kabul eder (yedek günlüğe yazılır), "Yeniden dene" bir kez daha gönderir. */}
        {Object.keys(incelemeKayitlari).length > 0 && (
          <div data-inceleme-gerekiyor={Object.values(incelemeKayitlari).reduce((t, x) => t + Object.keys(x || {}).length, 0)}
            style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8, background: "var(--erp-void-tint)",
              border: "1.5px solid var(--erp-void)", borderRadius: "var(--erp-r-md)", padding: "8px 12px", fontSize: 12, color: "var(--erp-void)" }}>
            <b>İnceleme gerekiyor — sunucu bu değişiklikleri kural gereği reddetti (kendiliğinden yeniden gönderilmez):</b>
            {Object.entries(incelemeKayitlari).flatMap(([tablo, satirlar]) => Object.entries(satirlar || {}).map(([sid, v]) => (
              <div key={`${tablo}:${sid}`} data-inceleme-satir={sid} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", color: "var(--erp-text)" }}>
                <span style={{ flex: "1 1 320px" }}><b>{tabloAciklamasi(tablo).ad}</b> · {tablo === KIMLIK_REDDI_TABLO && v.kimlikReddi ? `${((stok || []).find((p) => p.id === v.kimlikReddi.urunId) || {}).ad || "ürün"} · ` : ""}{String(v.sebep || "").replace(/^Supabase \d+:\s*/, "")}</span>
                <span className="mono" style={{ fontSize: 10, color: "var(--erp-text-2)" }}>{v.zaman ? tarihYaz(v.zaman) : ""}</span>
                {/* SÜRÜM ÇAKIŞMASI AÇIKLAMASI (v1.744.186, 173 madde 15 — kullanıcı, 6 Aralık: "gerçek çakışmanın durması kabul edilebilir;
                    kullanıcıya aynı denemenin neden geçmeyeceği ve 'Yerel hâli bırak' işleminin sonucu açık yazsın"). Bekleyen kayıt, başka
                    cihazın sunucuda değiştirdiği satıra yazılamadı (040). Bu cihazın değişikliği kaydın ESKİ sürümüne göre yapıldı; sürüm bilerek
                    tazelenmez (ezmeme kuralı, 040 B2) → aynı değişiklik hiçbir zaman geçemez. "Yeniden dene" bu yüzden bu satırda YOK: ölçümde
                    (Ç7 / Ç8, 186 öncesi) basılınca hiçbir istek gitmedi, şerit kalktı ve yerel değişiklik YEDEKSİZ düştü (çakışan kayıt defterde
                    değil; yeniden gönderimde gidecek fark yok). Bırakınca kayıt sunucudaki hâliyle açılır; yerel hâlin kopyası YALNIZ `v.kayit` doluysa (040 incelemeKayitYedekle) saklanır — inceleme 6 Aralık. Üretimde:
                    fişi kesilmiş teslim / iş vermenin kart etkisi onarım listesinden (025, 079 — ilk tur 8 sn, sonra dakikada bir) sunucunun güncel
                    kaydına uygulanır; sunucuya hiç ulaşmamış iş verme (fişsiz, satırsız yol) kartta görünmez — yeniden verilir (Ç8). */}
                {v.kod === "SURUM" && (
                  <span data-inceleme-surum-aciklama={sid} style={{ flexBasis: "100%", fontSize: 11, color: "var(--erp-text-2)", lineHeight: 1.45 }}>
                    Bu cihazdaki değişiklik gönderilemeden kayıt başka bir cihazda değişti. Değişiklik kaydın eski hâline göre yapıldığı için aynı
                    deneme <b>geçmez</b>: başkasının değişikliğinin üzerine yazılmaz (bu yüzden "Yeniden dene" yok). <b>Yerel hâli bırak</b> dendiğinde
                    bu cihazdaki gönderilmemiş değişiklik uygulanmaz{v.kayit ? " (kopyası günlüğe saklanır)" : " (bu cihazda kaydın yerel kopyası bulunamadı; günlüğe yalnız sebep yazılır)"} ve kayıt sunucudaki hâliyle açılır.
                    {tablo === "uretim"
                      ? " Bıraktıktan sonra fişi kesilmiş teslim ve iş vermenin kart etkisi (adım, tahakkuk) kısa süre içinde sunucudaki karta kendiliğinden işlenir; sunucuya hiç ulaşmamış iş verme kartta görünmez — kartı kontrol edip işi yeniden verin."
                      : " Bıraktıktan sonra sunucudaki hâli kontrol edin; değişiklik orada yoksa yeniden girin."}
                    {aktifKullanici && aktifKullanici.rol !== "Yönetici" && " Bu kayıt yalnız bu cihazda bekliyor: bırakmak için bu cihazda Yönetici olarak giriş yapılmalı."}
                  </span>
                )}
                {/* BU CİHAZ / SUNUCU KARŞILAŞTIRMASI (1.744.944, K-E4-1 — 030 `incelemeKarsilastirmasi`): incelemedeki yerel kopya (`v.kayit`)
                    ile ekrandaki sunucu hâli alan alan. Görme yetkisi olmayan alan (fiyat / tutar; kayıtta gizli işaretli alan) karşılaştırılmaz,
                    yalnız tek not çıkar. Yerel kopya yoksa ya da kayıt ekranda yoksa gösterilmez (tahmin yok). */}
                {v.kod === "SURUM" && v.kayit && (() => {
                  const durumKayitlari = { siparisler, urunler: stok, cariler, uretim, onaylar, cop, stok_rezervasyonlari: stokRezervasyonlari }[tablo];
                  const sunucuKaydi = (durumKayitlari || []).find((x) => x && String(x.id) === String(sid));
                  if (!sunucuKaydi) return null;
                  const maliGorur = tablo === "siparisler" ? siparisTipFiyatGorur(aktifKullanici, sunucuKaydi.tip || v.kayit.tip)
                    : !(typeof gizlilikEtkinMi === "function" && gizlilikEtkinMi());
                  const kr = incelemeKarsilastirmasi(tablo, v.kayit, sunucuKaydi, maliGorur);
                  return (
                    <span data-inceleme-karsilastirma={sid} style={{ flexBasis: "100%", display: "flex", flexDirection: "column", gap: 2, fontSize: 11, color: "var(--erp-text)" }}>
                      {kr.satirlar.length === 0
                        ? <span data-inceleme-karsilastirma-bos="1">Görebildiğiniz alanlarda bu cihazdaki kayıt ile ekrandaki sunucu hâli arasında fark bulunmadı.</span>
                        : kr.satirlar.map((x, i) => (
                          <span key={i} data-inceleme-karsilastirma-satir={x.alan}>
                            <b>{x.alan}</b>: bu cihazda <span className="mono" data-yerel="1">{x.yerel}</span> · sunucuda <span className="mono" data-sunucu="1">{x.sunucu}</span>
                          </span>
                        ))}
                      {kr.gizliVar && <span data-inceleme-karsilastirma-gizli="1" style={{ color: "var(--erp-text-2)" }}>Görme yetkiniz olmayan alanlar (fiyat / tutar) karşılaştırılmaz ve gösterilmez.</span>}
                    </span>
                  );
                })()}
                {/* TANIM ÇAKIŞMASI (v1.744.38, B2): iki cihaz aynı öğeyi farklı değiştirdi; hiçbiri sessizce seçilmedi. Bu cihazın değişikliği
                    yerelde duruyor. Kullanıcı açıkça seçer: kendi değerleri (yazma yine sürüm koşullu) ya da sunucudaki hâl (yerel kopya
                    günlüğe yedeklenir). Herkes seçebilir — kendi bekleyen değişikliği. */}
                {tablo === "tanimlar" && v.kod === "CAKISMA" && (
                  <span data-tanim-cakisma="1" style={{ flexBasis: "100%", display: "flex", flexDirection: "column", gap: 4 }}>
                    {(v.cakismalar || []).map((c, i) => (
                      <span key={i} data-tanim-cakisma-satir={c.yol} style={{ fontSize: 11, color: "var(--erp-text)" }}>
                        <b>{c.yol}</b>: bu cihazda <span className="mono">{typeof c.yerel === "string" ? c.yerel : JSON.stringify(c.yerel)}</span> · sunucuda <span className="mono">{typeof c.bulut === "string" ? c.bulut : JSON.stringify(c.bulut)}</span>
                      </span>
                    ))}
                    <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button type="button" className="btn-primary" data-tanim-cakisma-benim="1" style={{ padding: "3px 8px", fontSize: 11 }}
                        onClick={() => {
                          if ((v.cakismalar || []).some((c) => c.tur === "kod")) { showToast("Kombinasyon kodu çakışması 'Benimkini uygula' ile çözülmez (kod etikette görünür) — 'Sunucudakini al' deyip kombinasyonu yeniden açın"); return; }
                          if (!window.confirm("Yukarıda listelenen çakışan öğelerde BU CİHAZDAKİ değerler yazılacak; başka cihazın yalnız bu öğelerdeki değişikliği geri alınır, öbür değişiklikleri korunur. Bu arada yeni bir çakışma olduysa yeniden sorulur. Devam?")) return;
                          gunlukYaz("Tanım çakışması: bu cihazın değerleri uygulandı", "tanimlar", { cakismalar: v.cakismalar || [] });
                          incelemeSil(tablo, sid);
                          // Yalnız GÖRÜLEN çakışmalar onaylanır; arada yenisi doğduysa yazma yine durur ve şerit yeniden sorar (030).
                          yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", tanimlar, { onaylananCakismalar: v.cakismalar || [], tetikleyen: "çakışma kararı" }), "Tanımlar", tanimlar);
                        }}>Benimkini uygula</button>
                      <button type="button" className="btn-ghost" data-tanim-cakisma-sunucu="1" style={{ padding: "3px 8px", fontSize: 11 }}
                        onClick={() => {
                          if (!window.confirm("Bu cihazın gönderilmemiş Tanımlar değişiklikleri BIRAKILACAK; sunucudaki hâl geçerli olur (yerel kopya günlüğe yedeklenir). Devam?")) return;
                          gunlukYaz("Tanım çakışması: sunucudaki hâl alındı, yerel değişiklik bırakıldı", "tanimlar", { cakismalar: v.cakismalar || [], yerelYedek: tanimlar });
                          try { window.localStorage.setItem(`inceleme-yedek:tanimlar:${Date.now()}`, JSON.stringify(tanimlar)); } catch (e) { /* */ }
                          incelemeSil(tablo, sid);
                          if (v.anahtar) bekleyenYazmaSil(v.anahtar);
                          tanimBekleyenTabanSil();
                          bulutDegisikligiUygula(["tanimlar"]).then(() => showToast("Sunucudaki Tanımlar alındı")).catch((e) => showToast(`Tanımlar alınamadı: ${e && e.message}`));
                        }}>Sunucudakini al</button>
                    </span>
                  </span>
                )}
                {/* TANIM TABANI DOĞRULANAMADI (1.744.931, 030 `tanimIlkYazmaSerbestMi`): sunucu Tanımlar okumasına satırsız yanıt verdi; bu cihaz
                    satırın var olduğunu biliyor. Değişiklik gönderilmedi, yerel kopyada duruyor. "Sunucuyla yeniden karşılaştır" yazmayı bir kez
                    daha dener: sunucu artık okunuyorsa sürüm koşullu üç yönlü yol çalışır — ortak öğedeki farklar ÇAKIŞMA olarak sorulur (eski kopya
                    sessizce yazılmaz); okunamıyorsa yine burada durur. "Sunucudakini al" çakışma şeridindekiyle aynı (yerel kopya günlüğe yedeklenir). */}
                {tablo === "tanimlar" && v.kod === "TABAN_DOGRULANAMADI" && (
                  <span data-tanim-taban="1" style={{ flexBasis: "100%", display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button type="button" className="btn-primary" data-tanim-taban-karsilastir="1" style={{ padding: "3px 8px", fontSize: 11 }}
                      onClick={() => {
                        incelemeSil(tablo, sid);
                        yazimiIzle(tekilYaz("tanimlar:data", "tanimlar", tanimlar, { tetikleyen: "taban doğrulama" }), "Tanımlar", tanimlar);
                      }}>Sunucuyla yeniden karşılaştır</button>
                    <button type="button" className="btn-ghost" data-tanim-taban-sunucu="1" style={{ padding: "3px 8px", fontSize: 11 }}
                      onClick={() => {
                        if (!window.confirm("Bu cihazın gönderilmemiş Tanımlar değişiklikleri BIRAKILACAK; sunucudaki hâl geçerli olur (yerel kopya günlüğe yedeklenir). Devam?")) return;
                        gunlukYaz("Tanım tabanı doğrulanamadı: sunucudaki hâl alındı, yerel değişiklik bırakıldı", "tanimlar", { yerelYedek: tanimlar });
                        try { window.localStorage.setItem(`inceleme-yedek:tanimlar:${Date.now()}`, JSON.stringify(tanimlar)); } catch (e) { /* */ }
                        incelemeSil(tablo, sid);
                        if (v.anahtar) bekleyenYazmaSil(v.anahtar);
                        tanimBekleyenTabanSil();
                        bulutDegisikligiUygula(["tanimlar"]).then(() => showToast("Sunucudaki Tanımlar alındı")).catch((e) => showToast(`Tanımlar alınamadı: ${e && e.message}`));
                      }}>Sunucudakini al</button>
                  </span>
                )}
                {/* KİMLİK REDDİ (v1.744.56): satır sunucuda YOK. "Yeniden dene" anlamsız (aynı kural yine reddeder) — sebep düzeltilip renk / ölçü
                    yeniden eklenir. "Kaydı kapat" satırı bu ekrandan da kaldırır ve inceleme kaydını siler; günlüğe yazılır. */}
                {tablo === KIMLIK_REDDI_TABLO && (
                  <button type="button" className="btn-ghost" data-kimlik-reddi-kapat={sid} style={{ padding: "3px 8px", fontSize: 11 }}
                    onClick={() => {
                      const kr = v.kimlikReddi || {};
                      gunlukYaz(`Kimlik reddi kapatıldı: ${v.sebep || sid}`, "guvenlik", { satir: sid, kod: v.kod, kimlikReddi: kr });
                      const mevcut = guncelDurumRef.current.stok || [];
                      const u = mevcut.find((p) => p.id === kr.urunId);
                      const kaldirilacak = u && (u.variants || []).some((x) => kimlikReddiAnahtari(u.id, x.renk, x.beden) === sid);
                      // Satır ekranda duruyorsa önce o kaldırılır (köprü işaretli satır için sunucuya istek göndermez, işareti kendisi kaldırır).
                      if (kaldirilacak) saveStok(mevcut.map((p) => (p.id === u.id ? { ...p, variants: p.variants.filter((x) => kimlikReddiAnahtari(u.id, x.renk, x.beden) !== sid) } : p)));
                      incelemeSil(tablo, sid);
                      showToast("Kayıt kapatıldı — reddedilen satır bu ekrandan da kaldırıldı");
                    }}>Kaydı kapat</button>
                )}
                {tablo !== KIMLIK_REDDI_TABLO && (<>
                {v.kod !== "SURUM" && (
                <button type="button" className="btn-ghost" data-inceleme-yeniden={sid} style={{ padding: "3px 8px", fontSize: 11 }}
                  onClick={() => {
                    incelemeSil(tablo, sid);
                    if (v.anahtar) bekleyenYazmaEkle(v.anahtar, tablo, "inceleme: elle yeniden deneme");
                    bekleyenleriYenidenGonder(false);
                  }}>Yeniden dene</button>
                )}
                {(!aktifKullanici || aktifKullanici.rol === "Yönetici") && (
                  <button type="button" className="btn-ghost" data-inceleme-birak={sid}
                    style={{ padding: "3px 8px", fontSize: 11, color: "var(--erp-danger, #B3261E)", borderColor: "var(--erp-danger, #B3261E)" }}
                    onClick={() => {
                      // SÜRÜM ÇAKIŞMASINDA SONUÇ AÇIK (v1.744.186, 173 madde 15): ne bırakılır, ne kendiliğinden tamamlanır, ne yeniden yapılmalı.
                      // Bağımsız inceleme (6 Aralık): `bekleyenKayitTemizle(tablo)` tablonun bütün bekleyen kayıt defterini siler — o tabloda
                      // gönderilmeyi bekleyen başka değişiklik kaldıysa o da bırakılır; bu yazılır (kapsam "yalnız bu kayıt" sanılmasın).
                      const surumNotu = v.kod !== "SURUM" ? "" : (tablo === "uretim"
                        ? "Başka cihazın değişikliği korunur. Fişi kesilmiş teslim / iş vermenin kart etkisi kısa süre içinde sunucudaki karta kendiliğinden işlenir; sunucuya hiç ulaşmamış iş verme kartta görünmez — kartı kontrol edip işi yeniden verin.\n\n"
                        : "Başka cihazın değişikliği korunur. Sonra sunucudaki hâli kontrol edin; değişiklik orada yoksa yeniden girin.\n\n")
                        + (v.kod === "SURUM" ? `${tabloAciklamasi(tablo).ad} tablosunda bu cihazda gönderilmeyi bekleyen başka değişiklik kaldıysa o da bırakılır.\n\n` : "");
                      if (!window.confirm(`${tabloAciklamasi(tablo).ad}: ${v.kod === "SURUM" ? "gönderilemeyen" : "sunucunun reddettiği"} bu değişiklik BIRAKILACAK; sunucudaki hâl geçerli kalır.\n\n`
                        + surumNotu + (v.kayit ? "Bu cihazdaki hâlin kopyası günlüğe (güvenlik) yazılır." : "Bu cihazda kaydın yerel kopyası bulunamadı; günlüğe (güvenlik) yalnız sebep yazılır.") + " Sayfa buluttan yeniden açılır. Devam?")) return;
                      gunlukYaz(`İnceleme bırakıldı: ${tabloAciklamasi(tablo).ad} ${sid}`, "guvenlik", { tablo, satir: sid, kod: v.kod, sebep: v.sebep, yerelYedek: v.kayit || null });
                      try { window.localStorage.setItem(`inceleme-yedek:${tablo}:${sid}:${Date.now()}`, JSON.stringify(v)); } catch (e) { /* */ }
                      incelemeSil(tablo, sid);
                      if (v.anahtar) { bekleyenKayitTemizle(tablo); bekleyenYazmaSil(v.anahtar); }
                      showToast("Bırakıldı — sayfa buluttan yeniden açılıyor");
                      setTimeout(() => window.location.reload(), 1200);
                    }}>Yerel hâli bırak, sunucudakini al</button>
                )}
                </>)}
              </div>
            )))}
          </div>
        )}
        {Object.keys(bekleyenYazmalar).length > 0 && (
          <div data-bekleyen-yazma={Object.keys(bekleyenYazmalar).length}
            style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8, background: "var(--erp-orange-bg)",
              border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: "7px 12px", fontSize: 12, color: "#8A3F1A" }}>
            <b>Buluta gönderilemeyen kayıt var:</b>
            {/* TIKLANABİLİR ÇİPLER (kullanıcı, 19 Eylül: "buluta gönderilmeyenlere detay versin,
                'bu stok' veya 'bu fiş' diye, üzerine tıklayınca"). Tablo adı veritabanının dili;
                kullanıcı "urunler" yazısından hangi işinin havada kaldığını anlamıyordu. Çip artık
                insan dilinde yazıyor, tıklanınca ayrıntı açılıyor. */}
            <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {Object.entries(bekleyenYazmalar).map(([k, v]) => {
                const bilgi = tabloAciklamasi(v.tablo);
                const acik = bekleyenAcikAnahtar === k;
                return (
                  <button key={k} type="button" data-bekleyen-cip={v.tablo}
                    onClick={() => setBekleyenAcikAnahtar(acik ? null : k)}
                    title="Ayrıntı için dokunun"
                    style={{ padding: "3px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 11, fontWeight: 700, cursor: "pointer",
                      border: `1px solid ${acik ? "#8A3F1A" : "var(--erp-orange)"}`,
                      background: acik ? "#8A3F1A14" : "#fff", color: "#8A3F1A" }}>
                    {bilgi.ad}{v.inceleme ? " — inceleme gerekiyor (kendiliğinden denenmez)" : (v.deneme > 1 ? ` (${v.deneme}×)` : "")}
                  </button>
                );
              })}
            </span>
            <span style={{ color: "var(--erp-warn)" }}>Bu cihazdaki veri güncel; diğer cihazlar eksik görür, kapatmadan önce gönderin.</span>
            <button type="button" className="btn-primary" data-bekleyen-gonder="1" style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 11 }}
              onClick={() => bekleyenleriYenidenGonder(false)}>Yeniden dene</button>
            <button type="button" className="btn-ghost" data-bekleyen-hata="1" style={{ padding: "4px 8px", fontSize: 11 }}
              title="Son hata mesajı"
              onClick={() => hataGoster("Buluta yazılamadı", Object.entries(bekleyenYazmalar).map(([k, v]) => `${v.tablo} (${k})\n${v.zaman}\n${v.hata}`).join("\n\n"))}>
              Hata
            </button>
            {/* AYRINTI PANELİ — seçilen kayıt için: ne olduğu, kaç denendiği, ne zaman ve hata. */}
            {bekleyenAcikAnahtar && bekleyenYazmalar[bekleyenAcikAnahtar] && (() => {
              const v = bekleyenYazmalar[bekleyenAcikAnahtar];
              const bilgi = tabloAciklamasi(v.tablo);
              return (
                <div data-bekleyen-ayrinti={v.tablo} style={{ flexBasis: "100%", background: "#fff", border: "1px solid #E1611F",
                  borderRadius: "var(--erp-r-md)", padding: "8px 10px", marginTop: 4, fontSize: 12, color: "var(--erp-text)", lineHeight: 1.5 }}>
                  <b>{bilgi.ad}</b> — {bilgi.ayrinti}
                  <div className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)", marginTop: 4 }}>
                    {v.deneme} deneme · son: {v.zaman ? tarihYaz(v.zaman) : "—"}
                  </div>
                  {v.hata && bulutHatasiAciklamasi(v.hata) && (
                    <div data-bulut-hata-aciklama="1" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)", marginTop: 4 }}>
                      {bulutHatasiAciklamasi(v.hata)}
                    </div>
                  )}
                  {v.hata && (
                    <div className="mono" style={{ fontSize: bulutHatasiAciklamasi(v.hata) ? 9 : 11, color: "var(--erp-danger)", marginTop: 4, wordBreak: "break-word" }}>
                      {v.hata}
                    </div>
                  )}
                  <div style={{ fontSize: 11, color: "var(--erp-text-2)", marginTop: 4 }}>
                    Bu cihazdaki kayıt güncel. Gönderilene kadar diğer cihazlar bu veriyi eksik görür.
                  </div>
                  {/* TAKILI KAYDI BIRAK (v1.725.1 — kullanıcı, telefonda günlerdir gönderilemeyen renk kodlaması: "Kullanmaya
                      başlamak için ne yapmalıyım?"). Gönderilemeyen yazma bazen hiç gitmez (cihazın ağı, isteğin boyutu); kullanıcının
                      elinde onu bırakıp buluttaki hâle dönme yolu yoktu. Yalnız Yönetici; ne bırakılacağı sayıyla gösterilir ve
                      onaylanır; günlüğe "güvenlik" kaydı düşer; sayfa buluttan yeniden açılır. Bırakılan iş başka cihazda yeniden
                      yapılabilir (ör. Bakım › Kodsuz Mamul Renkleri). */}
                  {(!aktifKullanici || aktifKullanici.rol === "Yönetici") && (
                    <button type="button" className="btn-ghost" data-bekleyen-birak={v.tablo}
                      style={{ marginTop: 8, padding: "4px 10px", fontSize: 11, color: "var(--erp-danger, #B3261E)", borderColor: "var(--erp-danger, #B3261E)" }}
                      onClick={() => {
                        const anahtar = bekleyenAcikAnahtar;
                        const d = bekleyenKayitlariOku()[v.tablo] || { ana: {}, cocuk: {} };
                        const anaYaz = Object.values(d.ana || {}).filter((x) => x === "yaz").length;
                        const anaSil = Object.values(d.ana || {}).filter((x) => x === "sil").length;
                        const cocuk = Object.entries(d.cocuk || {}).map(([t, k]) => `${Object.keys(k || {}).length} ${(ARSIV_TABLO_ADLARI[t] || t).toLocaleLowerCase("tr-TR")}`).filter((x) => !/^0 /.test(x));
                        const ozet = [anaYaz ? `${anaYaz} kayıt değişikliği` : "", anaSil ? `${anaSil} kayıt silme` : "", ...cocuk].filter(Boolean).join(", ") || "ayrıntı yok";
                        if (!window.confirm(`${bilgi.ad}: bu cihazda bekleyen ve buluta gidemeyen değişiklikler BIRAKILACAK (${ozet}).\n\n`
                          + `Sayfa buluttaki hâlle yeniden açılır; bu cihazda yapılıp gönderilemeyen ${bilgi.ad.toLocaleLowerCase("tr-TR")} değişiklikleri kaybolur. `
                          + `Başka cihazlardaki ve buluttaki kayıtlara dokunulmaz. Devam?`)) return;
                        gunlukYaz(`Bekleyen yazma bırakıldı: ${bilgi.ad} (${ozet})`, "guvenlik", { tablo: v.tablo, anahtar, deneme: v.deneme, hata: v.hata });
                        bekleyenKayitTemizle(v.tablo);
                        bekleyenYazmaSil(anahtar);
                        showToast(`${bilgi.ad} bırakıldı — sayfa buluttan yeniden açılıyor`);
                        setTimeout(() => window.location.reload(), 1200);
                      }}>
                      Bu cihazdakini bırak, buluttan yükle
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        )}
        {/* GÜNCELLEME ŞERİDİ HER EKRANDA: önce modül başlığının yanındaydı ve ANASAYFADA
            görünmüyordu (başlık bloğu yalnız diğer sekmelerde çiziliyor) — güncellemeyi en çok
            anasayfada duran kişinin görmesi gerekiyor (14 Eylül, senaryoda yakalandı). */}
        {/* GÜNCELLEME ŞERİDİ: yayınlanan sürüm bizimkinden yeniyse. Tıklanınca indirme
            bağlantısı açılır; kapatılırsa bu oturumda bir daha çıkmaz. */}
        {yayinSurum && !surumSeridiKapali && surumDahaYeniMi(yayinSurum.surum, SURUM) && (
          <span data-surum-seridi={yayinSurum.surum} style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: "auto", marginRight: 10,
            background: "#E7F0E3", border: "1.5px solid #4E6B4E", borderRadius: "var(--erp-r-pill)", padding: "4px 12px", fontSize: 11, fontWeight: 700, color: "#3F5A33" }}>
            <ArrowRight size={13} style={{ transform: "rotate(90deg)" }} />
            Yeni sürüm v{yayinSurum.surum}
            {/* NE DEĞİŞTİ (23 Eylül, v1.421.0): not artık sürüm geçmişinden geliyor; kullanıcı görsün. */}
            {yayinSurum.not && (
              <span data-surum-notu="1" title={yayinSurum.not} style={{ fontWeight: 400, maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                — {yayinSurum.not}
              </span>
            )}
            {yayinSurum.url && (
              (() => {
                // Storage'dan (http/https) çalışıyorsak yeni sürüm AYNI SEKMEDE açılır — bu bir
                // "indirme" değil, güncellemedir. Dosyadan (file://) açıldıysa indirilir
                // (14 Eylül, bkz. storage-kurulum.md).
                const acilisYolu = typeof location !== "undefined" && /^https?:$/.test(location.protocol);
                return (
                  <a href={yayinSurum.url} data-surum-indir={acilisYolu ? "guncelle" : "indir"}
                    {...(acilisYolu ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                    title={yayinSurum.not || (acilisYolu ? "Yeni sürüme geç" : "Yeni sürümü indir")}
                    style={{ color: "var(--erp-primary-2)", fontWeight: 700 }}>
                    {acilisYolu ? "Güncelle" : "İndir"}
                  </a>
                );
              })()
            )}
            <button type="button" data-surum-kapat="1" onClick={() => setSurumSeridiKapali(true)} title="Şimdilik kapat"
              style={{ border: "none", background: "none", cursor: "pointer", color: "#3F5A33", display: "flex", padding: 0 }}><X size={11} /></button>
          </span>
        )}

        {tab !== "anasayfa" && (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 2, flexWrap: "wrap", rowGap: 6 }}>
              {/* BAŞLIK 24 → 17: modül adı bir yön levhası, manşet değil. Zaten sekme şeridinde ve
                  sol menüde de yazıyor; üçüncü kez büyük puntoyla tekrar etmesi gereksiz. */}
              {/* YENİ TASARIM (v1.449.0): renkli nokta ve kesikli çizgi kalktı; başlık temanın
                  yazı tipinde, sade. Modül adı üst menüde ve sekmede de yazıyor — manşet değil. */}
              <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", margin: 0, color: "var(--erp-text)", whiteSpace: "nowrap" }}>
                {TAB_TITLES[tab]}
              </h1>
              {/* BAŞLIK EYLEM YUVASI (v1.520.0 — kullanıcı: "Kaydet ve Vazgeç Alış Siparişi yazısının sağına gelsin, hem
                  ekran toparlanır"). Açık bir kayıt formu Kaydet/Vazgeç düğmelerini buraya çizer (createPortal); böylece
                  düğmeler başlıkla aynı satırda ve formun kendi içinde yer kaplamıyor. Boşken görünmez. */}
              <div id="modul-baslik-eylemleri" data-modul-baslik-eylemleri="1" style={{ display: "flex", gap: 8, alignItems: "center", marginLeft: 12, flexShrink: 0 }} />
              {/* VERİ KAYNAĞI ROZETİ — yalnızca bulut okunamadığında görünür.
                  Her şey yolundayken rozet göstermek gürültü olur; ama eski veriyle çalışıldığında
                  kullanıcının bunu BİLMESİ şart, yoksa farkında olmadan yanlış karar verir. */}
              {yazmaHatasi && (
                <button
                  type="button"
                  data-yazma-hatasi={yazmaHatasi.tablo}
                  // TELEFONDA OKUNUR (v1.696.1): ayrıntı yalnız fareyle üzerine gelince (title) görünüyordu; dokununca
                  // hata metni pencerede açılır, sonra uyarı kapanır.
                  onClick={() => { hataGoster(`Buluta yazılamadı: ${yazmaHatasi.tablo}`, `${new Date(yazmaHatasi.zaman).toLocaleString("tr-TR")}\n${yazmaHatasi.mesaj}\n\nVeri bu cihazda kayıtlı; bağlantı düzelince yeniden gönderilir.`); setYazmaHatasi(null); }}
                  title={`Buluta yazılamadı — ${yazmaHatasi.tablo}\n${yazmaHatasi.mesaj}\n\nVeri bu bilgisayarda kayıtlı; bağlantı düzelince yeniden denenecek. Kapatmak için tıklayın.`}
                  style={{
                    display: "flex", alignItems: "center", gap: 6, marginLeft: "auto", marginRight: 10,
                    background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-pill)",
                    padding: "4px 12px", fontSize: 11, fontWeight: 700, color: "var(--erp-warn)", cursor: "pointer",
                  }}
                >
                  <AlertTriangle size={13} />
                  Buluta yazılamadı: {yazmaHatasi.tablo}
                </button>
              )}
              {/* YAZMA DOĞRULAMA (v1.714.0): yazma bitti ama bulutta elimizdekinden az satır var. Kırmızı: bu bir ağ
                  kesintisi değil, "bulutta eksik var" bilgisidir; kullanıcı tıklayıp ne olduğunu okur, Bakım'a gider. */}
              {yazmaDogrulama && (
                <button
                  type="button"
                  data-yazma-dogrulama={yazmaDogrulama.tablo}
                  onClick={() => {
                    hataGoster("Bulutta eksik satır var",
                      `${new Date(yazmaDogrulama.zaman).toLocaleString("tr-TR")}\n`
                      + yazmaDogrulama.eksikler.map((e) => `${ARSIV_TABLO_ADLARI[e.tablo] || e.tablo}: bu cihazda ${e.beklenen}, bulutta ${e.bulut} (${e.eksik} eksik)`).join("\n")
                      + "\n\nYazma tamamlandı dendi ama bulut geri okununca satır sayısı bu cihazdakinden az çıktı. Ya yazma yere inmedi ya da biri aynı anda sildi. "
                      + "Tanımlar › Bakım › Bulut sayımı ile tablo tablo bakın; Günlük'te \"YAZMA DOĞRULAMA\" satırı ayrıntıyı tutar. Sayfayı yenilemek bulutun hâlini gösterir.");
                    setYazmaDogrulama(null);
                  }}
                  title="Bulutta bu cihazdakinden az satır var — tıklayın"
                  style={{
                    display: "flex", alignItems: "center", gap: 6, marginLeft: "auto", marginRight: 10,
                    background: "#FDECEC", border: "1.5px solid #C62828", borderRadius: "var(--erp-r-pill)",
                    padding: "4px 12px", fontSize: 11, fontWeight: 700, color: "#B71C1C", cursor: "pointer",
                  }}
                >
                  <AlertTriangle size={13} />
                  Bulutta eksik: {yazmaDogrulama.eksikler.map((e) => `${ARSIV_TABLO_ADLARI[e.tablo] || e.tablo} ${e.eksik}`).join(", ")}
                </button>
              )}
              {veriKaynagi && veriKaynagi.tur === "yerel" && veriKaynagi.hata && (
                <span
                  title={`Bulut okunamadı: ${veriKaynagi.hata}\nYerel kopyayla çalışıyorsunuz — başka bilgisayarlarda yapılan değişiklikler görünmüyor olabilir.`}
                  style={{
                    display: "flex", alignItems: "center", gap: 6, marginLeft: "auto", marginRight: 10,
                    background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-pill)",
                    padding: "4px 12px", fontSize: 11, fontWeight: 700, color: "var(--erp-warn)", cursor: "help",
                  }}
                >
                  <AlertTriangle size={13} />
                  Çevrimdışı — yerel kopya
                </span>
              )}
              {girisSistemiAktif && aktifKullanici && !bulutKimligi && (
                // DÜĞME: dokununca sebep kartı açılıyor. Eskiden `title` ipucuydu — telefonda
                // üzerine gelinemediği için hiç okunamıyordu.
                <button
                  type="button"
                  data-yerel-giris="1"
                  onClick={() => setBulutAyrintiAcik(true)}
                  title={"Bu oturum YEREL şifreyle açıldı — bulut kimliği kullanılmadı.\n" +
                         "Veritabanı hâlâ anahtarı bilen herkese açık."}
                  style={{
                    display: "flex", alignItems: "center", gap: 6, marginLeft: "auto", marginRight: 10,
                    background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-pill)",
                    padding: "4px 12px", fontSize: 11, fontWeight: 700, color: "var(--erp-warn)", cursor: "pointer",
                  }}
                >
                  <AlertTriangle size={13} />
                  Yerel giriş — bulut kimliği yok
                </button>
              )}
              {/* KUR ROZETİ BURADAN ALINDI → sol menünün en altına (kullanıcı, 7 Eylül).
                  Her modülün başlık satırında duruyordu ve genişliğinin yarısını yiyordu; oysa
                  kur MODÜLE AİT bir bilgi değil, uygulamanın geneline ait. Menüde tek yerde
                  durunca hangi ekranda olursanız olun aynı yerde. */}
            </div>
            {/* AÇIKLAMA SATIRI KALDIRILDI (kullanıcı: "başlıklar bilgiden fazla yer kaplıyor").
                "Tanımlı renk/bedenlerden seçerek ürün matrisi oluşturun…" gibi cümleler ilk gün
                işe yarar; her açılışta iki satır yer kaplamaları bilgiyi aşağı itiyordu.
                Ne olduğu başlığın kendisinde zaten yazılı. */}
            <div style={{ height: 14 }} />
          </>
        )}

        {/* ---- SÜRÜM ÇAKIŞMASI UYARISI ----
            Değişiklik buluta YAZILAMADI çünkü kaydı başka bir bilgisayar bu arada değiştirdi.
            Ekranda hâlâ kullanıcının yazdığı hâl duruyor; kaydedildiğini sanıp devam etmesi
            asıl tehlike. Bu yüzden uyarı kapatılamıyor ve tek çıkış yolu yenilemek. */}
        {surumCakismasi && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10, background: "var(--erp-orange-bg)", border: "2px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 12, marginBottom: 14 }}>
            <AlertTriangle size={18} color="var(--erp-warn)" style={{ flexShrink: 0, marginTop: 1 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "var(--erp-warn)", marginBottom: 3 }}>
                Bu kaydı başka bir bilgisayar değiştirdi — değişikliğiniz kaydedilmedi
              </div>
              <div style={{ fontSize: 12, color: "#7A3B22", lineHeight: 1.6 }}>
                <b className="mono">{surumCakismasi.tablo}</b> tablosunda {surumCakismasi.adet} kayıt,
                siz düzenlerken başka bir bilgisayarda güncellenmiş. Onun yaptığı değişikliğin
                üzerine yazmamak için sizinki <b>buluta gönderilmedi</b>. Ekranda gördüğünüz hâl
                kaydedilmiş değildir — <b>sayfayı yenileyip</b> güncel hâli görün ve düzenlemenizi
                tekrar yapın.
              </div>
              {/* TEŞHİS: beklenen ve sunucudaki sürüm yan yana. Bu bilgisayarın yanıtı kaybolan yazması artık yazım kimliğinden
                  tanınır (040 `yazimSonucunuSor`, v1.744.165) ve bu şeride düşmez; buradaki her satır başka bir yazmadır. */}
              {(surumCakismasi.teshis || []).length > 0 && (
                <div className="mono" style={{ fontSize: 10, color: "#7A3B22", marginTop: 6, opacity: 0.85 }}>
                  {surumCakismasi.teshis.slice(0, 5).map((t, i) => (
                    <div key={i}>
                      {String(t.id).slice(0, 18)} · beklenen {String(t.beklenen)} · sunucuda {String(t.sunucu)}
                      {/* "muhtemelen bu bilgisayar" notu kaldırıldı (v1.744.165): kendi yazmamız (yanıt kaybı) artık yazım kimliğinden tanınıyor
                          ve buraya gelmiyor (040); +1 fark da başka bir cihazın tek yazmasıdır. */}
                    </div>
                  ))}
                </div>
              )}
              <button
                className="btn-primary"
                style={{ marginTop: 8, padding: "6px 12px", fontSize: 12 }}
                onClick={() => window.location.reload()}
              >
                <RefreshCw size={12} /> Sayfayı yenile
              </button>
            </div>
          </div>
        )}

        {/* ---- VERİ KİLİDİ UYARISI ----
            Açılışta bir veya daha fazla kayıt okunamadıysa ekranda gördüğün veri EKSİKTİR. Bu
            uyarı gizlenemez ve kapatılamaz; yazma işlemleri kilitlidir. Kullanıcının bu durumda
            çalışmaya devam edip "kaydettim sandığı" bir işlem yapması, eksik hâli kalıcılaştırırdı. */}
        {veriKilidiSebep && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10, background: "var(--erp-orange-bg)", border: "2px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 12, marginBottom: 14 }}>
            <AlertTriangle size={18} color="var(--erp-warn)" style={{ flexShrink: 0, marginTop: 1 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "var(--erp-warn)", marginBottom: 3 }}>
                Veriler eksik yüklendi — kayıt yapma geçici olarak kapatıldı
              </div>
              <div style={{ fontSize: 12, color: "#7A3B22", lineHeight: 1.6 }}>
                Şu kayıtlar okunamadı: <b className="mono">{veriKilidiSebep}</b>. Ekranda gördüğünüz liste
                eksik olabilir. Verinin üzerine eksik hâlinin yazılmaması için tüm kaydetme işlemleri
                durduruldu — <b>sayfayı yenileyin</b>. Sorun sürerse bu ekranı kapatmadan bildirin;
                kayıtlar diskte duruyor, silinmiş değil.
              </div>
              <button
                className="btn-primary"
                style={{ marginTop: 8, padding: "6px 12px", fontSize: 12 }}
                onClick={() => window.location.reload()}
              >
                <RefreshCw size={12} /> Sayfayı yenile
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--erp-text-2)", padding: 40 }}>
            <Loader2 size={18} className="mono" style={{ animation: "spin 1s linear infinite" }} />
            Yükleniyor…
          </div>
        ) : !storageOk ? (
          <div style={{ color: "var(--erp-warn)", padding: 28 }}>Depolama şu anda erişilemiyor. Sayfayı yenileyip tekrar deneyin.</div>
        ) : (
          <>
          {/* Her modül HER ZAMAN mount edilir, sadece aktif OLMAYANLAR "display:none" ile gizlenir.
              Böylece bir modülün İÇ STATE'İ (örn. Stok'ta açık bir ürün kartı, bir formun doldurulmuş
              hali) başka bir sekmeye geçilip geri dönüldüğünde KAYBOLMAZ — modül hiç unmount olmaz. */}
          <GizliModul aktif={tab === "anasayfa"}>
            <AnaSayfaModule
              gorevler={gorevler}
              aktifKullanici={aktifKullanici}
              onGoreveGit={() => setTab("gorevler")}
              stok={stok} uretim={uretim} tanimlar={tanimlar} cariler={cariler} siparisler={siparisler}
              muhasebe={muhasebe}
              uretim={uretim}
              stokRezervasyonlari={stokRezervasyonlariGecerli}
              onNavigate={setTab}
              onGoToSiparis={sipariseGit}
              onGoToUretim={(id) => { setUretimHedefId(id || null); setTab("uretim"); }}
              onGoToUrun={(urunId) => uruneGit(urunId, null, { tab: "anasayfa", etiket: "Ana sayfaya dön" })}
              onGoToCari={cariyeGit}
            />
          </GizliModul>
          <GizliModul aktif={tab === "tanimlar"}>
            <TanimlarModule
              onaylar={onaylar}
              // ÜRETİM LİSTESİ EKSİKTİ (v1.729.1 — kullanıcı, 29 Ekim: Bakım › Bulut sayımı "Üretim 0, bulut 1 · İş ataması 0 / 2";
              // "bu sorun son güncellemelerden önce de vardı"). v1.713.0'dan beri Tanımlar `uretim` prop'unu bekliyor ama burada
              // verilmiyordu: Bakım'daki denetim üretimi BOŞ sanıp her rezervasyonu "silinmiş üretimin rezervasyonu" sayıyor
              // (23 kayıt), bulut sayımı üretimi 0 gösteriyordu. Veri yerindeydi; yanlış olan yalnız bu ekranın gördüğüydü.
              uretim={uretim}
              stokRezervasyonlari={stokRezervasyonlari}
              onYetimRezervasyonSil={yetimRezervasyonlariSil}
              onCariHareketEkle={addCariHareketFromStok}
              onParaFisiKes={paraFisiKes}
              onCarilerKaydet={saveCariler}
              fisDefteri={fisDefteri}
              onYetimSiparisBagiCoz={yetimSiparisBaglariniTemizle}
              muhasebe={muhasebe}
              mobilDuzenKipi={mobilDuzenKipi}
              onMobilDuzenKipi={mobilDuzenKipiAyarla}
              mobilDuzenAktif={mobilDuzen}
              kullanimdakiOlculer={kullanimdakiOlculer}
              onTanimsizOlcuCevir={tanimsizOlcuCevir}
              onAktifKullaniciGuncelle={setAktifKullanici} onAcilisFisiKes={acilisFisiKes}
              onDefterFisIptal={(nolar) => { (nolar || []).forEach(fisDefterindeIptal); gunlukYaz(`Silinmiş üretimin fişleri defterde iptal işaretlendi: ${(nolar || []).join(", ")}`, "uretim", { fisler: nolar }); }} tanimlar={tanimlar} onSave={(sonraki) => {
                // TANIMLARDA DÜZENLEME YETKİSİ (v1.569.0): görüntüleme yetkisi olan herkes her şeyi değiştirip silebiliyordu.
                // Yöneticisiz listede (kurtarma: "Bu hesabı Yönetici yap") kayda izin var.
                const yoneticiVar = (tanimlar.kullanicilar || []).some((k) => k.rol === "Yönetici");
                if (yoneticiVar && !kullaniciYetkisiVar("tanimlar", "duzenleme")) { showToast("Tanımlarda değişiklik yetkiniz yok"); return undefined; }
                return saveTanimlar(sonraki);
              }} showToast={showToast} onVeritabaniSifirla={veritabaniSifirla} supabaseBagli={supabaseAcikMi()} gocDurumu={gocDurumu} onSupabaseyeGoc={supabaseyeGoc} onDefterTopluOnar={defterTopluOnar} onHammaddeRenkAdDegistir={hammaddeRenkAdDegistir} onMamulRenkleriniKodla={mamulRenkleriniKodla} onOlcuAdDegistir={olcuAdDegistir} onOzelKodBirlestir={ozelKodAlanlariniBirlestirYaz} stok={stok} cariler={cariler} siparisler={siparisler} aktifKullanici={aktifKullanici} MODULLER={MODULLER} MODUL_ADLARI={MODUL_ADLARI} onJsonYedekle={verileriJsonYedekle} onJsonGeriYukle={jsonDosyasindanGeriYukle} onExcelAktar={verileriExcelAktar} sonYedekTarihi={sonYedekTarihi} onSimdiYedekle={() => otomatikYedekAl(false)} onYedektenGeriYukle={yedektenGeriYukle} yedekGorunurMu={yedekGorunurMu} onSahipsizKurtarma={sahipsizKurtarmaIslemi} yedekYoneticiMi={girisGerekli ? !!(girisYapildi && aktifKullanici && aktifKullanici.rol === "Yönetici") : true} cop={cop} onCopGeriYukle={coptanGeriYukle} onCopKaliciSil={coptanKaliciSil} onCopBosalt={copuBosalt} />
          </GizliModul>
          {tab === "modelhane" && (
            <ModelhaneModule
              receteSablonlari={tanimlar.receteSablonlari || []}
              tanimlarProsesler={tanimlar.prosesler || []}
              tanimlarAraProsesler={tanimlar.araProsesler || []}
              onReceteSablonuKaydet={receteSablonuKaydet}
              stok={stok}
              kurlar={muhasebe.kurlar || {}}
              cariler={cariler}
              kurGecmisi={muhasebe.kurGecmisi}
              onNumuneUret={numuneUret}
              modeller={modeller}
              onSave={saveModeller}
              onKoleksiyonaAl={modeliKoleksiyonaAl}
              onNumuneUretimi={numuneUretimiAc}
              showToast={showToast}
              kullaniciYetkisiVar={kullaniciYetkisiVar}
            />
          )}
          {/* STOK + MAMUL STOK TEK MODÜL (v1.455.0): iki menü öğesi aynı modülü farklı KAPSAMLA
              gösteriyor. Kapsam yalnız bu iki sekmeden birindeyken güncelleniyor; başka modüle
              geçince son hâli korunuyor (gizli modülün süzgeci boş yere sıfırlanmasın). */}
          <GizliModul aktif={tab === "stok" || tab === "mamulstok"}>
            <StokModule
              koliler={koliler}
              kapsam={stokKapsamRef.current}
              kurlar={muhasebe.kurlar || {}}
              kurGecmisi={muhasebe.kurGecmisi}
              onFiseGitNo={fiseGit}
              stokRezervasyonlari={stokRezervasyonlariGecerli}
              stokRezervasyonlari={stokRezervasyonlariGecerli}
              tumSiparisler={siparisler}
              hedefUrunId={stokHedefUrunId}
              hedefSekme={stokHedefSekme}
              onHedefTuketildi={() => { setStokHedefUrunId(null); setStokHedefSekme(null); }}
              donusHedefi={donusHedefi}
              onDonusYap={donusYap}
              items={stokGorunum}
              onSave={saveStok}
              stk2OkumaSurum={stk2OkumaSurum}
              onStk2OkumaYenile={stk2OkumaYenile}
              showToast={showToast}
              tanimlar={tanimlar}
              onGoToTanimlar={() => setTab("tanimlar")}
              cariler={cariler}
              onCariHareket={addCariHareketFromStok}
              onStokFisiKes={stokFisiKes}
              onGoToCari={cariyeGit}
              onRemoveHareketGlobal={removeHareketEverywhere}
              siparisler={siparisler}
              uretim={uretim}
              onGoToSiparis={sipariseGit}
              onSiparisPenceresiAc={siparisPenceresiAc}
              onGoToUretim={(uretimId) => { setUretimHedefId(uretimId || null); setTab("uretim"); }}
              onYeniRenkKaydet={yeniRenkKaydet}
              onBarkodTamamla={urunBarkodunuTamamla}
              onHizliCariEkle={cariKaydetYetkili ? hizliCariEkle : null}
              onRenkleriTipeBagla={renkleriTipeBagla}
              onYeniMalzemeTipiKaydet={yeniMalzemeTipiKaydet}
              onYeniOlcuKaydet={yeniOlcuKaydet}
              onReceteSablonuKaydet={receteSablonuKaydet}
              onYeniMamulTipiKaydet={yeniMamulTipiKaydet}
              onCevirilerKaydet={(c) => tanimlarKodluYaz({ ...tanimlar, ceviriler: c })}
              onSiteGruplariKaydet={(g) => tanimlarKodluYaz({ ...tanimlar, siteGruplari: g })}
              onYeniOzelKodAlani={yeniOzelKodAlaniKaydet}
              onFiyatGrubuMarj={fiyatGrubuMarjKaydet}
              onKombinasyonOlustur={kombinasyonOlusturGlobal}
              onMamulRenkEtiketleri={mamulRenkEtiketleri}
              onAsortiOlustur={asortiOlustur}
              kullaniciYetkisiVar={kullaniciYetkisiVar}
              onayIste={onayIste}
              onCopaAt={copaAt}
              onPencereAc={pencereAc}
              aktifPencereId={aktifPencereId}
              onPencereKapat={pencereKapat}
              onPencereKucult={pencereKucult}
              // Şeritteki ürün sekmeleri — Stok modülü hangi kartları kurulu tutacağını buradan
              // okuyor (bkz. StokModule, "tek kaynak").
              acikUrunIdleri={acikUrunIdleri}
            />
          </GizliModul>
          <GizliModul aktif={tab === "uretim"}>
            <UretimModule
              cop={cop}
              onAtamaPersonelVer={uretimAtamayaPersonelVer}
              panelKipi={panelEkranAyari && panelEkranAyari.tab === "uretim" ? panelEkranAyari.key : null}
              onPencereAc={pencereAc}
              aktifPencereId={aktifPencereId}
              onPencereKapat={pencereKapat}
              onPencereKucult={pencereKucult}
              acikUretimIdleri={acikUretimIdleri}
              onHurdaTelafi={hurdaTelafiUretimiAc}
              orders={uretim}
              onSave={saveUretim}
              showToast={showToast}
              stok={stok}
              tanimlar={tanimlar}
              onProsesTamamla={uretimProsesAtamaTeslimAl}
              onProsesVer={uretimProsesVer}
              onProsesVerGeriAl={uretimProsesVerGeriAl}
              onProsesTeslimGeriAl={uretimProsesAtamaTeslimGeriAl}
              /* Üretim silme yetkisi yoksa "Üretimi sil" hiç çizilmez (v1.744.433; sunucu uretim_sil de stk_yetki uretim/silme ister —
                 yetkisiz hesap düğmeyi görüp 403 alıyordu). Kural (teslim / verilmiş iş) ayrıca 076 uretimSilmeEngeli'nde. */
              onRemoveOrder={kullaniciYetkisiVar("uretim", "silme") ? uretimSil : null}
              cariler={cariler}
              onGoToCari={cariyeGit}
              siparisler={siparisler}
              onGoToSiparis={sipariseGit}
              hedefUretimId={uretimHedefId}
              onHedefTuketildi={() => setUretimHedefId(null)}
              onAsortiOlustur={asortiOlustur}
            />
          </GizliModul>
          {/* ÖDEME & TAHSİLAT ALANI (v1.645.10, 260): giriş, Kasa & Banka ve Çek & Senet tek alanın sekmeleri. */}
          <OdemeAlaniSeridi tab={tab} onGit={(t) => setTab(t, true)} gizli={gorebilirMi(tanimlar, aktifKullanici, "finansRaporlari") ? [] : FINANS_RAPOR_SEKMELERI} />
          {/* Cari ve Ödeme & Tahsilat AYNI örnek (Mamul Stok / Çek & Senet deseni): kapsam son görünen sekmeden. */}
          <GizliModul aktif={tab === "mutabakat"}>
            <MutabakatEkrani cariler={cariler} firmaBilgileri={tanimlar.firmaBilgileri || {}} onCarilerKaydet={saveCariler} showToast={showToast} />
          </GizliModul>
          <GizliModul aktif={tab === "bankaexcel"}>
            <BankaExcelEkrani muhasebe={muhasebe} cariler={cariler} giderKartlari={tanimlar.giderKartlari || []} showToast={showToast}
              onParaFisiKes={paraFisiKes} onCariliKaydet={(k) => siparisOdemesiKaydet(k, { eskiYol: true })} onBankaHareketi={muhasebeyePesinIsle} />
          </GizliModul>
          <GizliModul aktif={tab === "cari" || tab === "odemetahsilat" || tab === "odemerapor"}>
            <CariModule
              tanimlar={tanimlar} onTanimlarKaydet={saveTanimlar}
              giderKartlari={tanimlar.giderKartlari || []}
              kapsam={cariKapsamRef.current}
              onOdemeAlaniGit={(t) => setTab(t, true)}
              onOdemeKaydet={siparisOdemesiKaydet}
              onFiseGitNo={fiseGit}
              muhasebe={muhasebe}
              kurlar={muhasebe.kurlar}
              onMuhasebeHareketi={muhasebeyePesinIsle}
              onParaFisi={paraFisiKesBildir}
              onFisIptal={sunucuFisiIptal}
              onMuhasebeKaydet={saveMuhasebe} kullaniciYetkisiVar={kullaniciYetkisiVar} siteYonetici={siteYonetimiYetkisi(tanimlar, aktifKullanici)} onCarilerTazele={carileriBuluttanTazele} onayIste={onayIste} onayAcik={onaySistemiAcikMi(tanimlar)}
              cariler={cariler}
              onSave={saveCariler}
              // ÇEK KAYDI TEK YERE DÜŞSÜN: caride girilen çek Muhasebe > Çekler listesine de
              // yazılıyor. Aksi halde aynı çek iki ayrı yerde ayrı ayrı tutuluyordu — bu projede
              // "aynı bilgi iki yerde" kalıbı defalarca hataya döndü.
              onCekEkle={(cek) => saveMuhasebe({ ...muhasebe, cekler: [{ id: uid("cek"), durum: "Portföyde", ...cek }, ...(muhasebe.cekler || [])] })}
              showToast={showToast}
              onFisSil={yetimFisTemizle}
              siparisler={siparisler}
              stok={stok}
              onGoToSiparis={sipariseGit}
              firmaBilgileri={tanimlar.firmaBilgileri}
              tanimlarProsesler={tanimlar.prosesler || []}
              tanimlarAraProsesler={tanimlar.araProsesler || []}
              tanimlarSiparisSezonlari={tanimlar.siparisSezonlari || []}
              onCopaAt={copaAt}
              onStokFisiAc={stokFisiAc}
              tanimlarFiyatGruplari={tanimlar.fiyatGruplari || []}
              onPencereAc={pencereAc}
              odemeHedefi={cariOdemeHedefi}
              onOdemeHedefiTuketildi={() => setCariOdemeHedefi(null)}
              hedefCariId={cariHedefId}
              onHedefCariTuketildi={() => setCariHedefId(null)}
            />
          </GizliModul>
          {fiyatListesiAcildiRef.current && <div style={{ display: tab === "fiyatlistesi" ? undefined : "none" }}>
            <FiyatListesiModule
              stok={stok}
              tanimlar={tanimlar}
              kurlar={muhasebe.kurlar || {}}
              kurGecmisi={muhasebe.kurGecmisi || []}
              cariler={cariler}
              onStokKaydet={saveStok}
              onTanimlarKaydet={saveTanimlar}
              showToast={showToast}
              aktifKullanici={aktifKullanici}
            />
          </div>}
          <GizliModul aktif={tab === "paketleme"}>
            <PaketlemeModule
              koliler={koliler}
              stok={stok}
              siparisler={siparisler}
              cariler={cariler}
              uretim={uretim}
              asortiler={tanimlar.asortiler}
              onKoliEkle={koliEkle}
              onKoliEkleCoklu={koliEkleCoklu}
              onKolileriElleKapat={(idler, sebep) => {
                const zaman = new Date().toISOString();
                const kim = (aktifKullanici && aktifKullanici.ad) || "";
                saveKoliler((koliler || []).map((k) => (idler.includes(k.id)
                  ? { ...k, durum: "Sevk edildi", sevkFisNo: "", sevkZamani: zaman, elleKapatildi: { sebep, kim, zaman } }
                  : k)));
                gunlukYaz(`${idler.length} koli elle kapatıldı: ${sebep}`, "koli", { idler, kim });
                showToast(`${idler.length} koli "Sevk edildi" olarak kapatıldı (stok değişmedi)`);
              }}
              onKoliSil={koliSil}
              onKodlariAta={kodlariTamamla}
              onModelRenkleriniOnar={modelRenkleriniOnar}
              tanimlar={tanimlar}
              showToast={showToast}
            />
          </GizliModul>
          <GizliModul aktif={tab === "gorevler"}>
            {/* SOHBET + GÖREVLER TEK EKRAN (kullanıcı, 14 Eylül: "sohbette olsun, kullanıcıyla aynı
                bu ekrandan devam etsin; sohbete görev ekleme gibi hepsi sohbetin parçası olsun").
                Sohbet ana sekme; görev listesi (süzgeç, kontrol, yazışma) ikinci sekmede, aynı veri. */}
            <div style={{ display: "flex", gap: 4, marginBottom: 8, borderBottom: "1px solid var(--erp-line)", alignItems: "center" }}>
              {[{ k: "sohbet", ad: "Sohbet" }, { k: "liste", ad: `Görevler${aktifKullanici && acikGorevSayisi(gorevler, aktifKullanici.id) ? ` (${acikGorevSayisi(gorevler, aktifKullanici.id)})` : ""}` }].map((x) => (
                <button key={x.k} type="button" data-gorev-sekme={x.k} onClick={() => setGorevSekmesi(x.k)}
                  style={{ padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", background: "none", border: "none",
                    borderBottom: `3px solid ${gorevSekmesi === x.k ? "var(--erp-purple)" : "transparent"}`,
                    color: gorevSekmesi === x.k ? "var(--erp-purple)" : "var(--erp-text-3)" }}>
                  {x.ad}
                </button>
              ))}
            </div>
            <div style={{ display: gorevSekmesi === "sohbet" ? undefined : "none" }}>
              <SohbetModule
                aktifMi={tab === "gorevler" && gorevSekmesi === "sohbet"}
                mesajlar={mesajlar}
                gorevler={gorevler}
                kullanicilar={(tanimlar.kullanicilar || [])}
                aktifKullanici={aktifKullanici}
                onMesajKaydet={saveMesajlar}
                onGorevKaydet={saveGorevler}
                okumalar={mesajOkumalari}
                onOkumaKaydet={okumaKaydet}
                showToast={showToast}
                siparisler={siparisler}
                uretim={uretim}
                stok={stok}
                onKaydaGit={(hedef) => {
                  if (!hedef) return;
                  if (hedef.tip === "siparis") sipariseGit(hedef.id);
                  else if (hedef.tip === "uretim") { setUretimHedefId(hedef.id); setTab("uretim"); }
                  else if (hedef.tip === "urun") uruneGit(hedef.id, null, { tab: "gorevler", etiket: "Sohbete dön" });
                }}
                onGoreveGit={(id) => { setGorevSekmesi("liste"); setHedefGorevId(id); }}
              />
            </div>
            <div style={{ display: gorevSekmesi === "liste" ? undefined : "none" }}>
            <GorevlerModule
              gorevler={gorevler}
              siparisler={siparisler}
              uretim={uretim}
              stok={stok}
              kullanicilar={(tanimlar.kullanicilar || [])}
              aktifKullanici={aktifKullanici}
              onKaydet={saveGorevler}
              showToast={showToast}
              hedefGorevId={hedefGorevId}
              onHedefTuketildi={() => setHedefGorevId(null)}
              onKaydaGit={(hedef) => {
                if (!hedef) return;
                if (hedef.tip === "siparis") sipariseGit(hedef.id);
                else if (hedef.tip === "uretim") { setUretimHedefId(hedef.id); setTab("uretim"); }
                else if (hedef.tip === "urun") uruneGit(hedef.id, null, { tab: "gorevler", etiket: "Görevlere dön" });
              }}
            />
            </div>
          </GizliModul>
          {/* YENİ STOK MODELİ (A1-E, yalnız yerel): GizliModul değil — yalnız açıkken kurulu; kapalıyken hiç istek atmaz. */}
          {tab === "stk2" && <Stk2Modulu urunler={stok} tanimlar={tanimlar} kullaniciYetkisiVar={kullaniciYetkisiVar} showToast={showToast} yonetici={!!(aktifKullanici && aktifKullanici.rol === "Yönetici")} />}
          <GizliModul aktif={tab === "depo"}>
            <RezervasyonDeposu
              koliler={koliler}
              tanimlar={tanimlar}
              onFisAc={stokFisiAc}
              showToast={showToast}
              siparisler={siparisler}
              stok={stokGorunum}
              stk2OkumaSurum={stk2OkumaSurum}
              onStk2OkumaYenile={stk2OkumaYenile}
              stokRezervasyonlari={stokRezervasyonlariGecerli}
              uretim={uretim}
              cariler={cariler}
              onGoToSiparis={sipariseGit}
              // GERİ DÖNÜŞ HEDEFİ VERİLİYOR. Ürün kartı kapanınca Stok ekranında bırakmak, kullanıcıyı
              // Depo'da baktığı satırı yeniden bulmaya zorluyordu. Sekmeler `display:none` ile
              // duruyor, yani Depo'nun kaydırma konumu ve açık satırları yerinde kalıyor.
              onGoToUrun={(id) => uruneGit(id, null, { tab: "depo", etiket: "Depoya dön" })}
              onSatinAlPlanla={hammaddeyiPlanla}
              onAlisFisi={alisFisiAc}
            />
          </GizliModul>
          <GizliModul aktif={tab === "sevkiyat"}>
            <SevkiyatMerkezi koliler={koliler} siparisler={siparisler} cariler={cariler} stok={stok} tanimlar={tanimlar}
              uretim={uretim} onFisAc={stokFisiAc} muhasebe={muhasebe} onFisKaydet={(cariId, tip, fis) => stokFisiKaydet(cariId, tip, fis)} onCarilerKaydet={saveCariler}
              onIrsaliyeKaydet={fisIrsaliyeKaydet} fisDefteri={fisDefteri}
              showToast={showToast} onGoToSiparis={sipariseGit} />
          </GizliModul>
          <GizliModul aktif={tab === "alissatis"}>
            <AlisSatisEkrani cariler={cariler} stok={stok} siparisler={siparisler} koliler={koliler} uretim={uretim} tanimlar={tanimlar} muhasebe={muhasebe}
              showToast={showToast} onFisAc={stokFisiAc} onFiseGit={fiseGit} onFisKaydet={(cariId, tip, fis) => stokFisiKaydet(cariId, tip, fis)} />
          </GizliModul>
          <GizliModul aktif={tab === "siparis"}>
            <SiparisModule
              cop={cop}
              aktifSekme={tab === "siparis"}
              onSiparisGitGlobal={sipariseGit}
              hedefTeklifId={hedefTeklifId}
              // TEKLİF SİPARİŞİN ALT SEKMESİ (v1.723.0 — kullanıcı: "teklifi siparişin içine al, alt sekmesi olsun"). 326 TeklifModule
              // ayrı menü/sekme değil, Satış Siparişi ekranının "Teklif" üst sekmesi; dönüştürme aynı ekranın listesine düşer.
              teklifSekmesi={(
                <TeklifModule
                  teklifler={teklifler}
                  onSave={saveTeklifler}
                  siparisler={siparisler}
                  cariler={cariler}
                  stok={stok}
                  firmaBilgileri={tanimlar.firmaBilgileri}
                  tanimlar={tanimlar}
                  showToast={showToast}
                  onSipariseDonustur={teklifiSipariseDonustur}
                  onSil={teklifSil}
                  onGoToSiparis={sipariseGit}
                  onGoToCari={cariyeGit}
                  aktifKullanici={aktifKullanici}
                  cop={cop}
                  hedefTeklifId={hedefTeklifId}
                  onHedefTuketildi={() => setHedefTeklifId(null)}
                  // SİPARİŞ FORMUNUN İHTİYAÇLARI (v1.716.0): teklif girişi 325 SiparisModule'ün teklif kipi — Satış modülüne verilen
                  // form bağımlılıklarının aynısı (liste/pencere/teslim kancaları hariç).
                  siparisFormuProps={{
                    uretim, stokRezervasyonlari: stokRezervasyonlariGecerli, koliler, muhasebe,
                    asortiler: tanimlar.asortiler || [], onAsortiOlustur: asortiOlustur,
                    onUruneGit: uruneGit, onYeniRenkKaydet: yeniRenkKaydet, onModelRengiVeRecete: modelRengiVeReceteEkle,
                    tanimlarRenkler: tanimlar.renkler || [], tanimlarKombinasyonlar: tanimlar.renkKombinasyonlari || [],
                    tanimlarBedenler: tanimlar.bedenler || [], tanimlarBedenGruplari: tanimlar.bedenGruplari || [],
                    tanimlarOzelKodAlanlari: tanimlar.ozelKodAlanlari || [], tanimlarProsesler: tanimlar.prosesler || [],
                    tanimlarAraProsesler: tanimlar.araProsesler || [], kurlar: muhasebe.kurlar || {},
                    onPencereAc: pencereAc, acikSiparisPencereleri: [], raporlar: [],
                  }}
                />
              )}
              mobilBolumAyari={mobilBolumCoz(tanimlar.mobilGorunum, "siparis")}
              onFiseGitNo={fiseGit}
              koliler={koliler}
              sabitTip="Satış"
              stokRezervasyonlari={stokRezervasyonlariGecerli}
              siparisler={siparisler}
              onSave={saveSiparisler}
              showToast={showToast}
              cariler={cariler}
              stok={stok}
              uretim={uretim}
              onGoToCari={cariyeGit}
              onGoToUretim={(uretimId) => { setUretimHedefId(uretimId || null); setTab("uretim"); }}
              onGerceklestir={siparisGerceklestir}
              onSatisFisiAc={satisFisiAcSiparisten}
              onOdemeGir={siparisOdemesineGit}
              muhasebe={muhasebe}
              onOdemeKaydet={siparisOdemesiKaydet}
              onSiparisKapat={siparisKapat}
              onCopaAt={copaAt}
              onPlanlaUretim={planlaUretim}
              onPlanlaSatinAlma={planlaSatinAlma}
              onPlanlamaTemizle={planlamaTemizle}
              asortiler={tanimlar.asortiler || []}
              hedefSiparisId={siparisHedefId}
              onHedefTuketildi={() => setSiparisHedefId(null)}
              onAsortiOlustur={asortiOlustur}
              firmaBilgileri={tanimlar.firmaBilgileri}
              onPencereAc={pencereAc}
              aktifPencereId={aktifPencereId}
              onPencereKapat={pencereKapat}
              onPencereKucult={() => setAktifPencereId(null)}
              acikSiparisPencereleri={acikSiparisPencereleri}
              raporlar={tanimlar.raporlar || []}
              onRaporlarKaydet={raporlariKaydet}
              aktifKullanici={aktifKullanici}
              tanimlarProsesler={tanimlar.prosesler || []}
              onUruneGit={uruneGit}
              onYeniRenkKaydet={yeniRenkKaydet}
              onModelRengiVeRecete={modelRengiVeReceteEkle}
              tanimlarRenkler={tanimlar.renkler || []}
              tanimlarKombinasyonlar={tanimlar.renkKombinasyonlari || []}
              tanimlarBedenler={tanimlar.bedenler || []}
              tanimlarBedenGruplari={tanimlar.bedenGruplari || []}
              tanimlarOzelKodAlanlari={tanimlar.ozelKodAlanlari || []}
                            tanimlarAraProsesler={tanimlar.araProsesler || []}
                            tanimlarSiparisSezonlari={tanimlar.siparisSezonlari || []}
              kurlar={muhasebe.kurlar || {}}
            />
          </GizliModul>
          {/* SATIN ALMA — aynı modül, alış tarafına sabitlenmiş. Ayrı bir bileşen yazmak,
              iki ekranın zamanla birbirinden ayrışmasına ve bir tarafta yapılan düzeltmenin
              diğerine taşınmamasına yol açardı. */}
          <GizliModul aktif={tab === "satinalma"}>
            <SiparisModule
              cop={cop}
              aktifSekme={tab === "satinalma"}
              onSiparisGitGlobal={sipariseGit}
              mobilBolumAyari={mobilBolumCoz(tanimlar.mobilGorunum, "satinalma")}
              onFiseGitNo={fiseGit}
              koliler={koliler}
              sabitTip="Alış"
              stokRezervasyonlari={stokRezervasyonlariGecerli}
              siparisler={siparisler}
              onSave={saveSiparisler}
              showToast={showToast}
              cariler={cariler}
              stok={stok}
              uretim={uretim}
              onGoToCari={cariyeGit}
              onGoToUretim={(uretimId) => { setUretimHedefId(uretimId || null); setTab("uretim"); }}
              onGerceklestir={siparisGerceklestir}
              onSatisFisiAc={satisFisiAcSiparisten}
              onOdemeGir={siparisOdemesineGit}
              muhasebe={muhasebe}
              onOdemeKaydet={siparisOdemesiKaydet}
              onSiparisKapat={siparisKapat}
              onCopaAt={copaAt}
              onPlanlaUretim={planlaUretim}
              onPlanlaSatinAlma={planlaSatinAlma}
              onPlanlamaTemizle={planlamaTemizle}
              asortiler={tanimlar.asortiler || []}
              hedefSiparisId={siparisHedefId}
              onHedefTuketildi={() => setSiparisHedefId(null)}
              onAsortiOlustur={asortiOlustur}
              firmaBilgileri={tanimlar.firmaBilgileri}
              onPencereAc={pencereAc}
              aktifPencereId={aktifPencereId}
              onPencereKapat={pencereKapat}
              onPencereKucult={() => setAktifPencereId(null)}
              acikSiparisPencereleri={acikSiparisPencereleri}
              raporlar={tanimlar.raporlar || []}
              onRaporlarKaydet={raporlariKaydet}
              aktifKullanici={aktifKullanici}
              tanimlarProsesler={tanimlar.prosesler || []}
              onUruneGit={uruneGit}
              onYeniRenkKaydet={yeniRenkKaydet}
              onModelRengiVeRecete={modelRengiVeReceteEkle}
              tanimlarRenkler={tanimlar.renkler || []}
              tanimlarKombinasyonlar={tanimlar.renkKombinasyonlari || []}
              tanimlarBedenler={tanimlar.bedenler || []}
              tanimlarBedenGruplari={tanimlar.bedenGruplari || []}
              tanimlarOzelKodAlanlari={tanimlar.ozelKodAlanlari || []}
                            tanimlarAraProsesler={tanimlar.araProsesler || []}
                            tanimlarSiparisSezonlari={tanimlar.siparisSezonlari || []}
              kurlar={muhasebe.kurlar || {}}
            />
          </GizliModul>
          <GizliModul aktif={tab === "fisler"}>
            <FislerModule
              fisDefteri={fisDefteri}
              tanimlar={tanimlar}
              muhasebe={muhasebe}
              hedefFisNo={hedefFisNo}
              onHedefTuketildi={() => setHedefFisNo(null)}
              cariler={cariler}
              stok={stok}
              siparisler={siparisler}
              uretim={uretim}
              onGoToCari={cariyeGit}
              onGoToSiparis={sipariseGit}
              onGoToUretim={(uretimId) => { setUretimHedefId(uretimId || null); setTab("uretim"); }}
              onYetimFisTemizle={yetimFisTemizle}
              faturalar={faturalar}
              onFaturaAc={(fisNo) => pencereAc("fatura", fisNo, `Fatura: ${fisNo}`, { fisNo })}
            />
          </GizliModul>
          {/* Menüyü gizlemek TEK BAŞINA yeterli değil (bkz. muhasebe): gövde de yetkiye bağlı.
              Günlük ayrıca `display:none` ile gizlenmiyor, HİÇ RENDER EDİLMİYOR — gizli bir
              sekmede duran veri, ağ sekmesini açan herkese görünür olurdu. */}
          {tab === "uretimrapor" && <UretimRaporu uretim={uretim} cariler={cariler} tanimlar={tanimlar} onSave={saveTanimlar}
            onGoToUretim={(id) => { setUretimHedefId(id || null); setTab("uretim"); }} />}
          {tab === "kilavuz" && <KilavuzEkrani aktifKullanici={aktifKullanici} tanimlar={tanimlar} showToast={showToast} />}
          {tab === "gunluk" && aktifKullanici && aktifKullanici.rol === "Yönetici" && (
            <GunlukPaneli showToast={showToast} />
          )}
          {/* FİNANS RAPORU (v1.463.0): varlık özeti + kayıtlı finans raporları (248-finans-rapor).
              Yalnız açıkken çiziliyor — bütün cari/stok/çek verisini dolaşan ağır bir hesap. */}
          {tab === "finansrapor" && (
            !kullaniciYetkisiVar("muhasebe", "goruntuleme") ? (
              <EmptyState text="Finans raporunu görüntüleme yetkiniz yok." />
            ) : (
              <FinansRaporu
                cariler={cariler}
                muhasebe={muhasebe}
                stok={stok}
                uretim={uretim}
                araProsesler={tanimlar.araProsesler || []}
                raporlar={tanimlar.raporlar || []}
                onRaporlarKaydet={raporlariKaydet}
                aktifKullanici={aktifKullanici}
                showToast={showToast}
                firmaBilgileri={tanimlar.firmaBilgileri}
                tanimlar={tanimlar} saveTanimlar={saveTanimlar}
              />
            )
          )}
          {/* GELİR / GİDER EKRANI (20 Eylül): sekme vardı ama ekran bağlı değildi — menüden
              tıklanınca boş sayfa açılıyordu. */}
          {tab === "gelirgider" && (
            !kullaniciYetkisiVar("muhasebe", "goruntuleme") ? (
              <EmptyState text="Gelir / Gider ekranını görüntüleme yetkiniz yok." />
            ) : (
              <GelirGiderEkrani
                onFisIptal={sunucuFisiIptal}
                stok={stok}
                siparisler={siparisler}
                tanimlar={tanimlar}
                onSave={saveTanimlar}
                muhasebe={muhasebe}
                cariler={cariler}
                uretim={uretim}
                showToast={showToast}
                onMuhasebeKaydet={saveMuhasebe} kullaniciYetkisiVar={kullaniciYetkisiVar} siteYonetici={siteYonetimiYetkisi(tanimlar, aktifKullanici)} onCarilerTazele={carileriBuluttanTazele} onayIste={onayIste} onayAcik={onaySistemiAcikMi(tanimlar)} onCopaAt={copaAt}
              />
            )
          )}

          <GizliModul aktif={tab === "muhasebe" || tab === "cekler"}>
            {!kullaniciYetkisiVar("muhasebe", "goruntuleme") ? (
              <EmptyState text="Kasa & Banka ekranını görüntüleme yetkiniz yok. Erişim için yöneticinize başvurun." />
            ) : (
            <MuhasebeModule
              onParaFisiKes={paraFisiKes}
              onFisIptal={sunucuFisiIptal}
              sunucuFisiMi={sunucuFisiMi}
              kapsam={muhasebeKapsamRef.current}
              tanimlar={tanimlar}
              stok={stok}
              uretim={uretim}
              giderKartlari={tanimlar.giderKartlari || []}
              onCekIslem={cekIslemYap}
              onCekEkleIsle={cekEkleVeIsle}
              onCekHareketiyleSil={cekHareketiyleSil}
              // SON İŞLEMİ GERİ AL (v1.459.0): ciro/iade fişini fiş silme kapısından siler; çek
              // `cekIslemGeriAl` ile bir önceki durumuna döner. Hareket bulunamazsa false.
              // ÇEK BORDROSU (v1.460.0): pencere yalnız çek + işlem satırı kimliğini taşıyor, çek
              // her çizimde güncel `muhasebe`den okunuyor (CekYazdir). Satır yoksa giriş bordrosu.
              onCekYazdir={(cekId, satirId) => {
                const ck = (muhasebe.cekler || []).find((x) => x.id === cekId);
                const st = satirId && ck ? (ck.gecmis || []).find((g) => g.id === satirId) : null;
                pencereAc("cek", satirId ? `${cekId}|${satirId}` : cekId,
                  `${st ? st.islem : "Çek girişi"}: ${(ck && ck.cekNo) || "çek"}`, { cekId, satirId: satirId || null });
              }}
              onCekCariHareketSil={(hareketId) => {
                if (!cariler.some((c) => (c.hareketler || []).some((h) => h.id === hareketId))) return false;
                removeHareketEverywhere(hareketId);
                return true;
              }}
              cekGorselleri={cekGorselleri}
              onCekGorselKaydet={cekGorselKaydet}
              muhasebe={muhasebe}
              onSave={saveMuhasebe}
              onCopaAt={copaAt}
              kullaniciYetkisiVar={kullaniciYetkisiVar}
              onayIste={onayIste}
              onayliIslem={muhasebeOnayliIslem}
              bulutYenile={bulutDegisikligiUygula}
              onOnayliIslemBitti={() => { onayMaliYerelBitti(muhasebeOnayliIslem); setMuhasebeOnayliIslem(null); }}
              showToast={showToast}
              cariler={cariler}
              onCarilerGuncelle={saveCariler}
            />
            )}
          </GizliModul>
          <GizliModul aktif={tab === "planlama"}>
            <PlanlamaModule
              koliler={koliler}
              stokRezervasyonlari={stokRezervasyonlariGecerli}
              tanimlar={tanimlar}
              onUretimKaydet={saveUretim}
              kurlar={muhasebe.kurlar || {}}
              siparisler={siparisler}
              stok={stok}
              uretim={uretim}
              cariler={cariler}
              asortiler={tanimlar.asortiler || []}
              onGoToSiparis={sipariseGit}
              // Ürün kimliği KULLANILIYOR: eskiden yalnızca sekme değiştiriliyordu, kullanıcı
              // tıkladığı ürünü Stok listesinde elle aramak zorunda kalıyordu.
              onGoToUrun={(urunId) => uruneGit(urunId, null, { tab: "planlama", etiket: "Planlamaya dön" })}
              onGoToUretim={(uretimId) => { setUretimHedefId(uretimId || null); setTab("uretim"); }}
              onPlanlaUretim={planlaUretim}
              onPlanlaSatinAlma={planlaSatinAlma}
              onPlanlaHammaddeSatinAlma={planlaHammaddeSatinAlma}
              onPlanlamaTemizle={planlamaTemizle}
              onAsortiOlustur={asortiOlustur}
            />
          </GizliModul>
          </>
        )}
      </main>

      {(() => {
        // NOT: fallback OLARAK "son pencere" seçilmiyor — aktifPencereId bilinçli olarak null yapıldıysa
        // (örn. "−" ile küçültüldüğünde) hiçbir pencere içeriği gösterilmez, SADECE sekme çubuğu kalır.
        // Kullanıcı bir sekmeye tıklayınca ilgili pencere tekrar (kaldığı yerden, hâlâ mount'lu değilse
        // yeniden oluşturularak) açılır.
        const aktifPencere = acikPencereler.find((p) => p.id === aktifPencereId) || null;
        return (
          <>
            <div
              style={{
                // ŞERİT HER ZAMAN EKRANDA (kullanıcı, 7 Eylül: "sol menü ve üst sekmeler HİÇ
                // KAYBOLMASIN!").
                //
                // Bir gün önce tersi istenmişti ("sekme bitene kadar kaysın") ve `absolute`
                // yapılmıştı; ama şerit kayınca sol menüyle birlikte ekranda hiçbir gezinme aracı
                // kalmadığı görüldü. Karar geri alındı: `fixed`, yani sayfa nereye kaydırılırsa
                // kaydırılsın tepede durur.
                //
                // Bedeli ekranın 40 pikseli; karşılığı her an gezinebilmek. Kullanıcı bu dengeyi
                // deneyerek seçti — iki hâli de gördü.
                // v1.449.0: şerit üst menünün ALTINDA (masaüstü); mobilde menü gizli, top 0.
                position: "fixed", top: "var(--ust-menu-h, 0px)", left: 0, right: 0, zIndex: 500,
                height: SEKME_SERIDI_YUKSEKLIGI, boxSizing: "border-box",
                // İKİ BÖLGE: solda kaydırılabilir sekmeler, sağda SABİT kur rozeti.
                // Kaydırma dış kapta olsaydı rozet de sekmelerle birlikte kayar, çok sekme
                // açıldığında ekrandan çıkardı — oysa kur her an görünmeli.
                display: "flex", alignItems: "center", gap: 8, padding: "0 10px",
                // `overflow: hidden` KALDIRILDI: kur rozetinin açılır paneli (elle giriş + kur
                // geçmişi) şeridin İÇİNDE `absolute` konumlu ve kırpılıyordu — panel açılıyor ama
                // görünmüyordu (kullanıcı bildirdi, 7 Eylül). Kaydırma zaten iç sarmalda.
                // Şerit sayfa zemininde; etkin sekme beyaz kart olarak öne çıkıyor.
                background: "var(--erp-page)", borderBottom: "1px solid var(--erp-line-soft)",
                boxShadow: "none",
              }}
            >
              <div style={{
                display: "flex", alignItems: "center", gap: 2,
                flex: 1, minWidth: 0, height: "100%",
                overflowX: "auto", overflowY: "hidden",
              }}>
              {/* AÇIK SAYFALAR — sol menüden açılan modüller. Pencerelerle AYNI şeritte, çünkü
                  kullanıcı için ikisi de "açık duran bir şey"; iki ayrı çubuk, ikisinin ne
                  farkı olduğunu sordururdu. Sayfalar solda, kayıt pencereleri sağda. */}
              {acikSekmeler.map((k) => {
                const bilgi = SEKME_BILGISI[k] || { ad: k };
                const aktifMi = (SAYFA_SEKMESI_ALANI[tab] || tab) === k && !aktifPencereId;
                // İKON + MODÜL RENGİ (v1.589.0 — kullanıcı: "sekmeler logo ile ve renkli olsun"): ikon her zaman modül
                // renginde; etkin sekmede yazı da o renkte ve üstte 3 piksel renkli çizgi — menüdeki renk diliyle aynı.
                const renk = MODUL_RENK[k] || "var(--erp-text-2)";
                return (
                  <div
                    key={`sayfa-${k}`}
                    data-serit-sekme={k}
                    onClick={() => menudenSekmeSec(k)}
                    // Etkin sekme görünür kalsın (v1.639.0, denetim): çok sekmede şerit kayıyor, etkin sekme ekran dışında kalıyordu.
                    ref={aktifMi ? (el) => { if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest", inline: "nearest" }); } : undefined}
                    title={bilgi.ad}
                    style={{
                      display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: "var(--erp-r-md) var(--erp-r-md) 0 0",
                      // YENİ TASARIM (v1.449.0): pasif sekme zeminsiz, etkin sekme beyaz kart gibi.
                      background: aktifMi ? "var(--erp-panel)" : "transparent",
                      // Kısayol + tekil kenar karışmıyor (v1.639.0: React "conflicting border/borderBottom" uyarısı veriyordu).
                      borderLeft: `1px solid ${aktifMi ? "var(--erp-line-soft)" : "transparent"}`,
                      borderRight: `1px solid ${aktifMi ? "var(--erp-line-soft)" : "transparent"}`,
                      borderBottom: "none",
                      borderTop: `3px solid ${aktifMi ? renk : "transparent"}`,
                      color: aktifMi ? renk : "var(--erp-text-2)",
                      fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0,
                    }}
                  >
                    <span style={{ display: "flex", color: renk }}>{sekmeIkonu(k)}</span>
                    {bilgi.ad}
                    {/* Ana sayfanın kapatma düğmesi YOK: dönülecek bir yer hep kalmalı. */}
                    {k !== "anasayfa" && (
                      <button
                        title={`${bilgi.ad} sekmesini kapat`}
                        onClick={(e) => { e.stopPropagation(); sekmeKapat(k); }}
                        style={{ border: "none", background: "none", color: "inherit", cursor: "pointer", display: "flex", opacity: 0.7 }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
              {acikPencereler.length > 0 && (
                <span style={{ width: 1, alignSelf: "stretch", background: "var(--erp-line)", margin: "6px 6px 0", flexShrink: 0 }} />
              )}
              {acikPencereler.map((p) => (
                <div
                  key={p.id}
                  data-serit-pencere={p.tip}
                  // Sekmeye tıklayınca ilgili kayda GİDİLİR.
                  //
                  // Beş pencere tipi açılıyor (urun, recete, fis, ekstre, siparis, uretim) ama
                  // yalnızca üçünün çizimi var; `siparis` ve `uretim` sekmeleri ne çiziliyor ne
                  // yönlendiriliyordu — tıklayınca hiçbir şey olmuyordu. `urun` için yönlendirme
                  // zaten vardı, diğer ikisi eklendi. Pencere kimliği zaten kaydın kimliği.
                  onClick={() => {
                    setAktifPencereId(p.id);
                    // KARTI ÇİZEN MODÜLE GİDİLİYOR; modül hangi kartı göstereceğini `aktifPencereId`den
                    // okuyor (kullanıcı, 11 Eylül: "üst sekmeler düzgün çalışmıyor").
                    //
                    // Eskiden sipariş için `sipariseGit(p.id)` çağrılıyordu: pencere kimliği
                    // (`siparis-s1`) kayıt kimliği sanılıyor, sipariş bulunamıyor, Alış siparişinde
                    // bile SATIŞ ekranına gidiliyordu — kart hiç görünmüyordu. Üretimde de aynı
                    // kimlik hedef olarak veriliyor ve hiçbir karta uymuyordu.
                    // Ürün penceresi: mamulse "Mamul Stok", değilse "Stok" sekmesi (v1.455.0).
                    // Tek kural `pencereninSekmesi`te (kapatınca dönüş de onu kullanıyor).
                    const hedefSekme = pencereninSekmesi(p);
                    if (hedefSekme) setTab(hedefSekme);
                  }}
                  style={{
                    display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: "6px 6px 0 0",
                    background: aktifPencere && p.id === aktifPencere.id ? "var(--erp-panel)" : "transparent",
                    // KAYIT PENCERESİ DE RENKLİ (v1.589.0): ait olduğu modülün rengi (015 `pencereRengi`), ikonlu.
                    border: `1px solid ${aktifPencere && p.id === aktifPencere.id ? "var(--erp-line-soft)" : "transparent"}`, borderBottom: "none",
                    borderTop: `3px solid ${aktifPencere && p.id === aktifPencere.id ? pencereRengi(p) : "transparent"}`,
                    color: aktifPencere && p.id === aktifPencere.id ? pencereRengi(p) : "var(--erp-text-2)",
                    fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0,
                  }}
                >
                  <span style={{ display: "flex", color: pencereRengi(p) }}>{pencereIkonu(p)}</span>
                  {p.baslik}
                  <button
                    onClick={(e) => { e.stopPropagation(); pencereKapat(p.id); }}
                    style={{ border: "none", background: "none", color: "inherit", cursor: "pointer", display: "flex", opacity: 0.7 }}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              </div>

              {/* KUR ROZETİ — ŞERİDİN SAĞ UCUNDA (kullanıcı, 7 Eylül: "bunu sağ üst bara alalım
                  en iyisi").
                  Sol menünün altındayken menü daraltılınca 64 piksele sıkışıyor ve iki satıra
                  kırılıyordu; ayrıca menü dibi ekranın en az bakılan köşesi. Şeritte hem her
                  ekranda görünür hem de yatay yerleşimle tek satıra sığıyor.
                  `flexShrink: 0`: sekmeler ne kadar çoğalırsa çoğalsın rozet daralmıyor —
                  daralsaydı sayılar yine kırılırdı. */}
              <div style={{ flexShrink: 0 }}>
                <KurRozeti
                  kurlar={muhasebe.kurlar}
                  kurGecmisi={muhasebe.kurGecmisi}
                  yukleniyor={kurYukleniyorGlobal}
                  onGuncelle={kurlariCek}
                  serit
                  onElleKaydet={(usd, eur) => {
                    kurlariKaydet(usd, eur, "Elle");
                    showToast(`Kurlar elle kaydedildi — USD: ${usd.toFixed(4)} ₺, EUR: ${eur.toFixed(4)} ₺`);
                  }}
                />
              </div>
            </div>

            {aktifPencere && aktifPencere.tip === "recete" && (
              <ReceteYazdir
                product={aktifPencere.veri.product}
                tumUrunler={aktifPencere.veri.tumUrunler}
                tanimlarProsesler={aktifPencere.veri.tanimlarProsesler}
                tanimlarAraProsesler={aktifPencere.veri.tanimlarAraProsesler}
                tanimlarSiparisSezonlari={tanimlar.siparisSezonlari || []}
                firmaBilgileri={aktifPencere.veri.firmaBilgileri}
                onClose={() => pencereKapat(aktifPencere.id)}
                onMinimize={() => setAktifPencereId(null)}
              />
            )}
            {aktifPencere && aktifPencere.tip === "maliyet" && (
              <MaliyetYazdir
                product={aktifPencere.veri.product}
                tumUrunler={stok}
                tanimlarProsesler={tanimlar.prosesler}
                tanimlarAraProsesler={tanimlar.araProsesler}
                tanimlarSiparisSezonlari={tanimlar.siparisSezonlari || []}
                kurlar={muhasebe.kurlar || {}}
                cariler={cariler}
                kurGecmisi={muhasebe.kurGecmisi}
                aylikUretimHedefi={tanimlar.aylikUretimHedefi}
                genelGiderler={tanimlar.genelGiderler}
                fiyatGruplari={tanimlar.fiyatGruplari}
                firmaBilgileri={tanimlar.firmaBilgileri}
                onClose={() => pencereKapat(aktifPencere.id)}
                onMinimize={() => setAktifPencereId(null)}
              />
            )}
            {aktifPencere && aktifPencere.tip === "fis" && (
              <FisYazdir
                fis={aktifPencere.veri.fis}
                siparis={aktifPencere.veri.siparis}
                cari={aktifPencere.veri.cari}
                stok={aktifPencere.veri.stok}
                firmaBilgileri={aktifPencere.veri.firmaBilgileri}
                onClose={() => pencereKapat(aktifPencere.id)}
                onMinimize={() => setAktifPencereId(null)}
              />
            )}
            {aktifPencere && aktifPencere.tip === "fatura" && (
              <FaturaPenceresi
                key={aktifPencere.id}
                fisNo={aktifPencere.veri.fisNo}
                faturalar={faturalar}
                cariler={cariler}
                stok={stok}
                tanimlar={tanimlar}
                muhasebe={muhasebe}
                aktifKullanici={aktifKullanici}
                onKaydet={faturaKaydet}
                showToast={showToast}
                onClose={() => pencereKapat(aktifPencere.id)}
                onMinimize={() => setAktifPencereId(null)}
              />
            )}
            {aktifPencere && aktifPencere.tip === "cek" && (() => {
              const ck = (muhasebe.cekler || []).find((x) => x.id === aktifPencere.veri.cekId) || null;
              return (
                <CekYazdir
                  cek={ck}
                  satir={ck && aktifPencere.veri.satirId ? (ck.gecmis || []).find((g) => g.id === aktifPencere.veri.satirId) || null : null}
                  cariler={cariler}
                  gorsel={(cekGorselleri || []).find((g) => g.id === aktifPencere.veri.cekId) || null}
                  firmaBilgileri={tanimlar.firmaBilgileri}
                  onClose={() => pencereKapat(aktifPencere.id)}
                  onMinimize={() => setAktifPencereId(null)}
                />
              );
            })()}
            {aktifPencere && aktifPencere.tip === "ekstre" && (
              <CariEkstre
                cari={aktifPencere.veri.cari}
                firmaBilgileri={aktifPencere.veri.firmaBilgileri}
                defterFiltre={aktifPencere.veri.defterFiltre}
                onClose={() => pencereKapat(aktifPencere.id)}
                onMinimize={() => setAktifPencereId(null)}
              />
            )}

            {/* ---- DEPO ÇALIŞMA PENCERELERİ ----
                Depo'daki "Satın Al" ve "Alış Fişi" butonları buraya düşer. İçlerinde YENİ bir
                ekran yok: Hammadde İhtiyaç ve Satın Alma ekranlarının kendisi çiziliyor, yalnızca
                bir pencere kabuğunun içinde. Böylece iki ekran tek yerde kalıyor.

                DİKKAT — `display:none` ile gizleniyor, unmount EDİLMİYOR. Küçültünce bileşen
                sökülseydi yarım kalan alış formu (girilen miktarlar, seçilen tedarikçi) silinir,
                geri açan kullanıcı boş form bulurdu. Pencerenin anlamı zaten "kaldığı yerden
                devam"; sökmek o sözü bozardı. */}
            {acikPencereler
              .filter((p) => p.tip === "depo-satinal" || p.tip === "depo-alis" || p.tip === "stok-fisi")
              .map((p) => {
                const planlamaMi = p.tip === "depo-satinal";
                const fisMi = p.tip === "stok-fisi";
                const fisAlisMi = fisMi && p.veri.tip === "Alış";
                return (
                  <div
                    key={p.id}
                    style={{
                      display: aktifPencereId === p.id ? "flex" : "none",
                      position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
                      zIndex: 100, background: "rgba(34,27,20,.55)",
                      alignItems: "stretch", justifyContent: "center",
                    }}
                    onClick={(e) => { if (e.target === e.currentTarget) pencereKucult(); }}
                  >
                    <div style={{ background: "var(--erp-panel-2)", width: "100%", height: "100%", display: "flex", flexDirection: "column", minWidth: 0 }}>
                      <div
                        className="erp-pencere-baslik"
                        style={{
                          display: "flex", alignItems: "center", gap: 10, padding: "12px 16px",
                          background: fisMi
                            ? (fisAlisMi ? MODUL_RENK.satinalma : MODUL_RENK.siparis)
                            : (planlamaMi ? MODUL_RENK.planlama : MODUL_RENK.satinalma),
                          color: "var(--erp-panel-2)", flexShrink: 0,
                        }}
                      >
                        {planlamaMi ? <Compass size={20} /> : <Receipt size={20} />}
                        <span style={{ display: "flex", flexDirection: "column", minWidth: 0, lineHeight: 1.25 }}>
                          <span className="mono" style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", opacity: 0.75 }}>
                            {fisMi ? `Cari · ${fisAlisMi ? "Alış Fişi" : "Satış Fişi"}` : `Depo · ${planlamaMi ? "Hammadde İhtiyaç" : "Yeni Alış"}`}
                          </span>
                          <span style={{ fontSize: 18, fontWeight: 700, overflowWrap: "anywhere" }}>
                            {/* Planlama penceresinde ARTIK TEK RENK YOK: Depo satırı ürünün bütün renklerini
                                kapsıyor (12 Eylül). Eskiden `p.veri.renk` basılıyordu ve başlıkta
                                "Deri · undefined" görünüyordu. */}
                            {fisMi ? p.veri.cariUnvan : p.veri.urunAd}
                          </span>
                        </span>
                        <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
                          {/* MODÜLÜN EYLEMLERİ (18 Eylül): Kaydet/Düzenle/Sil burada, Kapat'ın
                              SOLUNDA. Yıkıcı olan Sil sağ köşeye konmuyor — kapatma refleksiyle
                              giden parmak ona çarpmasın. Modül `pencereEylemleriBildir` ile
                              bildirir; bildirmeyen ekranda bu alan boş kalır. */}
                          <EylemCubugu eylemler={pencereEylemleriOku(p.id)} kucuk />
                          <button
                            className="btn-ghost"
                            style={PENCERE_BASLIK_BUTONU}
                            onClick={pencereKucult}
                            title="Sekmede bırak, kapatma — girdiğiniz bilgiler korunur"
                          >
                            <span style={{ fontWeight: 900, fontSize: 16, lineHeight: 1 }}>−</span>
                          </button>
                          <button
                            className="btn-ghost"
                            style={PENCERE_BASLIK_BUTONU}
                            onClick={() => pencereKapat(p.id)}
                            title="Pencereyi kapat — Depo'ya dönersiniz"
                          >
                            <X size={16} /> Kapat
                          </button>
                        </span>
                      </div>
                      <div style={{ flex: 1, overflow: "auto", padding: 16, minWidth: 0 }}>
                        {fisMi ? (
                          <StokFisiFormu
                            pencereId={p.id}
                            muhasebe={muhasebe}
                            firmaBilgileri={tanimlar.firmaBilgileri}
                            tip={p.veri.tip}
                            cari={cariler.find((c) => c.id === p.veri.cariId) || null}
                            baslangicKalemler={p.veri.baslangicKalemler}
                            onCariDegisti={(cariId, unvan) => {
                              // Pencerenin başlığı ve kayıt hedefi güncelleniyor; ikisi ayrı
                              // kalırsa ekran bir cariyi, kayıt başkasını gösterir.
                              setAcikPencereler((prev) => prev.map((x) => (x.id === p.id
                                ? { ...x, baslik: `${p.veri.tip} Fişi: ${unvan || "Cari seçin"}`,
                                    veri: { ...x.veri, cariId, cariUnvan: unvan || "Cari seçin" } }
                                : x)));
                            }}
                            cariler={cariler}
                            stok={stok}
                            siparisler={siparisler}
                            koliler={koliler}
                            uretim={uretim}
                            asortiler={tanimlar.asortiler || []}
                            kurlar={muhasebe.kurlar || {}}
                            showToast={showToast}
                            onVazgec={() => pencereKapat(p.id)}
                            onKaydet={async (fis) => {
                              // Kaydettikten sonra pencere KAPANIR: fiş tek seferlik bir belgedir,
                              // açık bırakmak aynı fişin ikinci kez kaydedilme riskini doğururdu.
                              // Cari FİŞTEN okunuyor: kullanıcı formda başka bir cari seçmiş
                              // olabilir. Pencerenin açıldığı cariyi kullanmak, seçimi yok sayardı.
                              // YALNIZ KAYIT OLUNCA KAPANIR (v1.732.0): fiş kaydedilemezse (sunucu reddi, kur yok…) pencere açık kalır,
                              // girilen kalemler kaybolmaz. Sunucu yanıtı beklenirken ikinci basış yok sayılır (çift fiş olmasın).
                              if (fisKaydediliyorRef.current.has(p.id)) return;
                              fisKaydediliyorRef.current.add(p.id);
                              try {
                                const no = await stokFisiKaydet(fis.cariId || p.veri.cariId, p.veri.tip, fis);
                                if (no) pencereKapat(p.id);
                              } finally {
                                fisKaydediliyorRef.current.delete(p.id);
                              }
                            }}
                          />
                        ) : planlamaMi ? (
                          <HammaddeIhtiyacSekmesi
                            koliler={koliler}
                            stokRezervasyonlari={stokRezervasyonlariGecerli}
                            siparisler={siparisler}
                            stok={stok}
                            uretim={uretim}
                            cariler={cariler}
                            onGoToSiparis={(id) => { pencereKapat(p.id); sipariseGit(id); }}
                            onGoToUrun={(id) => { pencereKapat(p.id); uruneGit(id); }}
                            onGoToUretim={(id) => { pencereKapat(p.id); setUretimHedefId(id || null); setTab("uretim"); }}
                            onPlanlaHammaddeSatinAlma={planlaHammaddeSatinAlma}
                            showToast={showToast}
                            hedefHammadde={p.veri.hedef}
                            onHedefTuketildi={() => {}}
                          />
                        ) : (
                          /* Pencere yöneticisi propları BİLİNÇLİ olarak verilmiyor. Bu ekranın
                             içinden ikinci bir pencere açılsaydı, o pencere bu pencerenin İÇİNDE
                             çizilecekti; aktif pencere değiştiği an bu kap gizlendiği için içerideki
                             pencere de görünmez olurdu — tıklayınca hiçbir şey olmayan bir ekran.
                             Tam ekran sipariş ve fiş yazdırma, Satın Alma sekmesinden yapılır. */
                          <SiparisModule
                            cop={cop}
              onSiparisGitGlobal={sipariseGit}
              mobilBolumAyari={mobilBolumCoz(tanimlar.mobilGorunum, "satinalma")}
              onFiseGitNo={fiseGit}
              koliler={koliler}
                            sabitTip="Alış"
                            stokRezervasyonlari={stokRezervasyonlariGecerli}
                            siparisler={siparisler}
                            onSave={saveSiparisler}
                            showToast={showToast}
                            cariler={cariler}
                            stok={stok}
                            uretim={uretim}
                            onGoToCari={(id) => { pencereKapat(p.id); cariyeGit(id); }}
                            onGoToUretim={(id) => { pencereKapat(p.id); setUretimHedefId(id || null); setTab("uretim"); }}
                            onGerceklestir={siparisGerceklestir}
              onSatisFisiAc={satisFisiAcSiparisten}
              onOdemeGir={siparisOdemesineGit}
              muhasebe={muhasebe}
              onOdemeKaydet={siparisOdemesiKaydet}
                            onSiparisKapat={siparisKapat}
                            onCopaAt={copaAt}
                            onPlanlaUretim={planlaUretim}
                            onPlanlaSatinAlma={planlaSatinAlma}
                            onPlanlamaTemizle={planlamaTemizle}
                            asortiler={tanimlar.asortiler || []}
                            onAsortiOlustur={asortiOlustur}
                            firmaBilgileri={tanimlar.firmaBilgileri}
                            onUruneGit={uruneGit}
                            onYeniRenkKaydet={yeniRenkKaydet}
                            onModelRengiVeRecete={modelRengiVeReceteEkle}
                            tanimlarRenkler={tanimlar.renkler || []}
                            tanimlarKombinasyonlar={tanimlar.renkKombinasyonlari || []}
                            tanimlarBedenler={tanimlar.bedenler || []}
              tanimlarBedenGruplari={tanimlar.bedenGruplari || []}
                            tanimlarOzelKodAlanlari={tanimlar.ozelKodAlanlari || []}
                            tanimlarProsesler={tanimlar.prosesler || []}
                            tanimlarAraProsesler={tanimlar.araProsesler || []}
                            tanimlarSiparisSezonlari={tanimlar.siparisSezonlari || []}
                            kurlar={muhasebe.kurlar || {}}
                            hedefYeniAlis={p.veri.taslak}
                            onYeniAlisTuketildi={() => {}}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </>
        );
      })()}

      {sonHata && (
        <div
          style={{
            position: "fixed", left: 12, right: 12, bottom: 12, zIndex: 400,
            background: "var(--erp-hover)", border: "2px solid #B85C2E", borderRadius: "var(--erp-r-md)",
            padding: 14, boxShadow: "none", maxWidth: 620, margin: "0 auto",
            maxHeight: "60vh", overflowY: "auto",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
            <AlertTriangle size={16} color="var(--erp-warn)" style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-warn)" }}>{sonHata.baslik}</span>
          </div>
          {/* `pre-wrap`: satır sonları korunur, uzun metin kırpılmaz. Toast'ta kaybolan buydu. */}
          <div style={{ fontSize: 12, color: "var(--erp-text)", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
            {sonHata.ayrinti}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button
              className="btn-ghost"
              style={{ padding: "5px 10px", fontSize: 12 }}
              onClick={() => {
                const metin = `${sonHata.baslik}\n\n${sonHata.ayrinti}\n\nSürüm: ${SURUM} · ${sonHata.zaman}`;
                // Pano API'si HTTPS dışında ve bazı tarayıcılarda yok; sessizce başarısız olmasın
                // diye eski yönteme düşülüyor.
                if (navigator.clipboard && navigator.clipboard.writeText) {
                  navigator.clipboard.writeText(metin).then(() => showToast("Hata metni kopyalandı"), () => showToast("Kopyalanamadı — metni seçip elle kopyalayın"));
                } else {
                  showToast("Kopyalanamadı — metni seçip elle kopyalayın");
                }
              }}
            >
              Kopyala
            </button>
            <button className="btn-primary" style={{ padding: "5px 10px", fontSize: 12 }} onClick={() => setSonHata(null)}>
              Kapat
            </button>
          </div>
        </div>
      )}

      {/* BULUT GİRİŞİ NEDEN OLMADI. Toast 2 saniyede kayboluyordu ve sebep hiç gösterilmiyordu;
          kart kullanıcı kapatana kadar duruyor ve Supabase'in cevabını okunur dille söylüyor. */}
      {girisSistemiAktif && aktifKullanici && !bulutKimligi && bulutAyrintiAcik && (
        <div
          data-bulut-giris-ayrinti="1"
          style={{
            position: "fixed", top: 12, left: "50%", transform: "translateX(-50%)", zIndex: 950,
            width: "min(520px, calc(100vw - 24px))", background: "var(--erp-panel)", border: "1.5px solid #E1611F",
            borderRadius: "var(--erp-r-lg)", padding: "12px 14px", boxShadow: "none", color: "var(--erp-text)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <AlertTriangle size={15} color="var(--erp-warn)" />
            <b style={{ fontSize: 13 }}>Yerel şifreyle girildi — bulut girişi olmadı</b>
            <button className="btn-ghost" style={{ marginLeft: "auto", padding: "2px 10px", fontSize: 12 }} onClick={() => setBulutAyrintiAcik(false)}>
              <X size={12} /> Kapat
            </button>
          </div>
          {bulutGirisAyrinti ? (
            <div style={{ fontSize: 12, display: "grid", gap: 4 }}>
              <div>Denenen bulut hesabı: <b className="mono">{bulutGirisAyrinti.eposta}</b></div>
              <div>Sebep: <b>{bulutGirisAyrinti.sebep}</b></div>
            </div>
          ) : (
            <div style={{ fontSize: 12 }}>Bulut girişi denenmedi (Supabase bağlantısı tanımlı değil).</div>
          )}
        </div>
      )}

      {kimlikSorusu && (
        <div data-kimlik-sor={kimlikSorusu.tur} style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(16,24,40,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "#fff", borderRadius: "var(--erp-r-md)", border: "1.5px solid var(--erp-purple)", padding: 16, maxWidth: 460, width: "100%" }}>
            {kimlikSorusu.baglam ? <div data-kimlik-sor-baglam style={{ fontSize: 11.5, color: "var(--erp-ink-soft)", marginBottom: 4 }}>{kimlikSorusu.baglam}</div> : null}
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>"{kimlikSorusu.ad}" adında {kimlikSorusu.adaylar.length} {kimlikSorusu.tur === "renk" ? "renk" : "ölçü"} kaydı var</div>
            <div style={{ fontSize: 12, color: "var(--erp-text-2)", marginBottom: 10 }}>Hangisi olduğu addan anlaşılmıyor. Kullanılacak kaydı seçin; seçilmeden varyant açılmaz.</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {kimlikSorusu.adaylar.map((k) => (
                <button key={k.id} type="button" className="btn-ghost" data-kimlik-aday={k.id} onClick={() => kimlikSorusuKapat(k.id)}
                  style={{ textAlign: "left", padding: "8px 10px", fontSize: 13 }}>
                  <b>{k.ad}</b> — {[RENK_TUR_ETIKETI[k.tur] || k.tur, k.kod ? `kod ${k.kod}` : `no ${String(k.id).slice(-4)}`].filter(Boolean).join(" · ")}
                </button>
              ))}
            </div>
            <div style={{ textAlign: "right", marginTop: 10 }}>
              <button type="button" className="btn-ghost" data-kimlik-vazgec="1" onClick={() => kimlikSorusuKapat(null)}>Vazgeç</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          data-toast="1"
          onClick={toastKapat}
          title="Kapatmak için dokunun"
          style={{
            position: "fixed",
            // ÜST ORTA (v1.487.0). Kullanıcı (fiş, "1 kalem eklendi" Kaydet düğmesinin üstünde):
            // "Bilgi butonların üzerini kapatıyor." Sol alttaydı — fiş/sipariş formlarında Kaydet ve
            // Vazgeç tam orada. Üstte yalnız menü çubuğunu birkaç saniye örter; o sırada zaten
            // yapılan işe bakılıyor, menüye değil. Dokununca kapanır.
            // SOL ALT (v1.701.1). Kullanıcı: "Üstte çıkan bilgiler sekmeleri kapatıyor, sol alttaki
            // olsa daha iyi." v1.487'deki Kaydet/Vazgeç örtme şikâyeti için dar tutulur (masaüstü
            // 360px); dokununca kapanır, birkaç saniyede kendiliğinden kaybolur.
            // ALT MENÜNÜN ÜSTÜNDE (v1.744.87 — kullanıcı: "Bildirim alt menüyü örtmesin"). Telefonda bildirim tam genişlikte alt kenara
            // oturuyor, mobil alt çubuğu (`nav.mobile-tabs`) ve "Tümü"yü 4–12 sn örtüyordu; o sürede hiçbir ekrana geçilemiyordu
            // (BULGU-BILDIRIM-ALT-CUBUK.md, ekran-sekme-gecis ~8 sn). Alt kenar çubuğun ölçülen yüksekliğinin (`--alt-cubuk-h`, güvenli alan
            // dahil — 1.744.80) 8 px üstü; masaüstünde çubuk gizli (0) → eski yer (12 px + güvenli alan) aynen.
            bottom: "max(calc(12px + env(safe-area-inset-bottom, 0px)), calc(var(--alt-cubuk-h, 0px) + 8px))",
            left: 12,
            right: mobilDuzen ? 12 : undefined,
            width: mobilDuzen ? undefined : "max-content",
            maxWidth: mobilDuzen ? undefined : 360,
            // Üst menü (510) ve sekme şeridinin (500) ÜSTÜNDE (v1.639.0, denetim: 300 ile masaüstünde menünün, telefonda şeridin arkasında kalıyordu).
            // Telefon menü panelinin ("Tümü" listesi, 520) ALTINDA (v1.744.87): liste açıkken öğeleri bildirimin arkasında kalmasın — bildirim
            // görünürken de menüden ekran seçilebilsin.
            zIndex: 515,
            background: "var(--erp-toast)",
            color: "var(--erp-panel-2)",
            padding: "12px 16px",
            borderRadius: "var(--erp-r-md)",
            fontSize: 13,
            lineHeight: 1.45,
            cursor: "pointer",
            boxShadow: "none",
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
          }}
        >
          <span style={{ flex: 1 }}>{toast}</span>
          {/* Bildirimdeki "Geri al" her çağıranda fişin İPTALİDİR (fisGeriAlRef → yetimFisTemizle → fis_iptal): silme yetkisi
              olmayan kullanıcıya çizilmez (v1.744.44) — tahsilatı kaydeden muhasebeci tıklayınca sunucudan 403 alıyordu. */}
          {toastGeriAl && !fisIptalGizliMi() && (
            <button type="button" data-toast-geri-al="1"
              onClick={() => { const f = toastGeriAl; toastKapat(); f(); }}
              style={{ background: "transparent", border: "1px solid var(--erp-shell-ink)", color: "var(--erp-shell-ink)",
                borderRadius: "var(--erp-r-sm)", padding: "4px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              Geri al
            </button>
          )}
          <X size={14} style={{ flexShrink: 0, marginTop: 2, opacity: .7 }} />
        </div>
      )}

      {onayPaneliAcik && (
        <div
          style={{
            position: "fixed", inset: 0, zIndex: 300, background: "rgba(34,27,20,.55)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
          }}
        >
          <div style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", maxWidth: 640, width: "100%", maxHeight: "85vh", overflow: "auto", padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 18, fontWeight: 700 }}>Onay Bekleyenler</div>
              <button className="btn-ghost" onClick={() => setOnayPaneliAcik(false)}><X size={14} /></button>
            </div>

            {/* 973 UYGULAMA AŞAMASI (075): onaylanmış ama sonucu sunucuda henüz doğrulanmamış işlemler. Kayıt doğrulanınca kendiliğinden kapanır. */}
            {onayUygulamaKayitlari.length > 0 && (
              <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
                {onayUygulamaKayitlari.map((u) => (
                  <div key={u.id} data-onay-uygulama={u.id} data-onay-uygulama-durum={u.durum}
                    style={{ background: "var(--erp-orange-bg)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 12, fontSize: 12 }}>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>{u.durum === "inceleme" ? "Onaylanan işlem — İNCELEME" : "Onaylanan işlem — sonuç sunucuda doğrulanmadı"}: {u.istek.islemTipi}</div>
                    <div style={{ marginBottom: 8 }}>{u.istek.aciklama}</div>
                    {/* 974 (M18): sunucuda uygulanan türlerde ret / gönderilmedi / belirsiz / inceleme AYRI gösterilir; kapatma uygulandı sayılmaz. */}
                    <div style={{ color: "var(--erp-warn)", marginBottom: 8 }}>
                      {u.durum === "dogrulaniyor" ? "Sunucu soruluyor…"
                        : u.durum === "gonderiliyor" ? "Sunucuda uygulanıyor…"
                        : u.durum === "gonderilmedi" ? "Sunucuya GÖNDERİLMEDİ — işlem yapılmadı. Bağlantı gelince aynı istek kimliğiyle gönderilir."
                        : u.durum === "belirsiz" ? `Sonuç BİLİNMİYOR (deneme ${u.deneme}) — istek sunucuya gitti, yanıt alınamadı. Sunucu yeniden sorulur; aynı istek kimliğiyle işlem en çok bir kez yapılır.`
                        : u.durum === "m18yok" ? "Sunucuda onay uygulama işlevi yok (M18) — işlem yapılmadı; kayıt korunuyor."
                        : u.durum === "eskiKayit" ? "Önceki sürümle verilmiş onay — sonucu sunucuya soruluyor."
                        : u.durum === "inceleme" ? `${u.ileti || "Bu onayın uygulanıp uygulanmadığı sunucuda kayıtlı değil."} Kapatırsanız işlem uygulanmış SAYILMAZ.`
                        : u.durum === "eksik" ? `İşlem sunucuda TAMAMLANMAMIŞ görünüyor (deneme ${u.deneme}). Yeni onay gerekmez: "Tamamla" aynı işlemi aynı çöp kaydıyla yeniden dener.`
                        : u.durum === "okunamadi" ? "Sunucu okunamadı — sonuç bilinmiyor; bağlantı gelince yeniden sorulur."
                        : `Bu işlem türünün sonucu sunucuda otomatik doğrulanamıyor${u.maliYerelBitti ? " (bu cihazda Muhasebe ekranında çalıştı)" : " (bu cihazda çalıştığı görülmedi)"}. Kontrol edip kaydı kapatın.`}
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button className="btn-ghost" data-onay-sor={u.id} style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => onayBelirsizCoz()}>Sunucuya sor</button>
                      {u.durum === "eksik" && (
                        <button className="btn-primary" data-onay-tamamla={u.id} style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => onayUygulamaTamamla(u.id)}>Tamamla / Yeniden dene</button>
                      )}
                      {(u.durum === "dogrulanamaz" || u.durum === "eksik" || u.durum === "inceleme") && (
                        <button className="btn-ghost" data-onay-kapat={u.id} style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => onayUygulamaKapat(u.id)}>{u.durum === "inceleme" ? "İncelendi — kaydı kapat (uygulandı sayılmaz)" : "Kontrol ettim — kaydı kapat"}</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {bekleyenOnaylar.length === 0 ? (
              <EmptyState text="Bekleyen onay isteği yok." />
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {bekleyenOnaylar.map((istek) => (
                  <div key={istek.id} style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                      <span
                        className="mono"
                        style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-warn)", background: "var(--erp-orange-bg)", padding: "2px 8px", borderRadius: "var(--erp-r-pill)" }}
                      >
                        {istek.islemTipi}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--erp-text)" }}>{istek.kullaniciAd}</span>
                      <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-3)", marginLeft: "auto" }}>
                        {new Date(istek.tarih).toLocaleString("tr-TR")}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: "var(--erp-text)", marginBottom: 10 }}>{istek.aciklama}</div>
                    {/* 972: önceki kararın sonucu bilinmiyorsa istek karara KAPALI (iki karar / çift işlem olmasın); yalnız sunucu sorulur. */}
                    {onayBelirsizIdler.includes(istek.id) ? (
                      <div data-onay-belirsiz={istek.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, color: "var(--erp-warn)" }}>
                        Bu isteğe verilen kararın sonucu bilinmiyor (sunucudan yanıt alınamadı) — sunucu sorulana kadar karar verilemez.
                        <button className="btn-ghost" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => onayBelirsizCoz()}>Sunucuya sor</button>
                      </div>
                    ) : (
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="btn-primary" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => onayaKarar(istek.id, "Onaylandı")}>
                        Onayla
                      </button>
                      <button className="btn-ghost" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => onayaKarar(istek.id, "Reddedildi")}>
                        Reddet
                      </button>
                    </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
    </EkranDuzeniBaglami.Provider>
  );
}

