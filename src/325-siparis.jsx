// sabitTip: "Satış" | "Alış". Verildiğinde modül tek tarafa kilitlenir ve iç sekme çubuğu
// gösterilmez — sol menüde zaten ayrı iki giriş var, ikinci bir sekme katmanı gereksiz tekrar olurdu.
function SiparisModule({ cop, aktifSekme, onSiparisGitGlobal, mobilBolumAyari, onFiseGitNo, sabitTip, siparisler, onSave, showToast, cariler, stok, stokRezervasyonlari, uretim, onGoToCari, onGoToUretim, onGerceklestir, onSatisFisiAc, onSiparisKapat, onCopaAt, onPlanlaUretim, onPlanlaSatinAlma, onPlanlamaTemizle, asortiler, hedefSiparisId, onHedefTuketildi, hedefYeniAlis, onYeniAlisTuketildi, onAsortiOlustur, firmaBilgileri, onPencereAc, aktifPencereId, onPencereKapat, onPencereKucult, acikSiparisPencereleri, onUruneGit, onModelRengiVeRecete, onYeniRenkKaydet, tanimlarRenkler, tanimlarKombinasyonlar, tanimlarBedenler, tanimlarOzelKodAlanlari, kurlar , koliler, raporlar, onRaporlarKaydet, aktifKullanici, tanimlarProsesler, tanimlarAraProsesler, tanimlarSiparisSezonlari, onOdemeGir, muhasebe, onOdemeKaydet,
  // TEKLİF KİPİ (v1.716.0 — kullanıcı: "Teklifte ürün girişi siparişin aynısı olacak, bire bir"): modül YALNIZ FORM olarak
  // çizilir (liste, sekme, pencereler yok), kayıt `onSave` yerine `onTeklifKaydet(nesne, duzenlenenId)`e gider, kapanınca
  // `onTeklifVazgec`. `teklifDuzenle` verilirse form o kayıtla açılır (siparisler=[o kayıt] ile). 326 TeklifModule sarmalar.
  teklifKipi = false, teklifDuzenle = null, onTeklifKaydet, onTeklifVazgec, teklifSekmesi = null, hedefTeklifId = null }) {
  // RAPORLAR SEKMESİ (kullanıcı, 12 Eylül: "her modülün içine sekme olarak rapor"). Liste ile
  // raporlar aynı ekranda yan yana durmasın diye üst sekme; motor 245-rapor'da, burada yalnız
  // sipariş kalemleri düz satıra çevriliyor.
  const [ustSekme, setUstSekme] = useState("liste"); // "liste" | "raporlar" | "teklif"
  // TEKLİF SİPARİŞİN ALT SEKMESİ (v1.723.0 — kullanıcı: "teklifi siparişin içine al, alt sekmesi olsun"): `teklifSekmesi`
  // App'in kurduğu <TeklifModule/>; Liste · Raporlar · Teklif. Hedef teklif (ana sayfa / cari kartından) gelince sekme açılır.
  useEffect(() => { if (hedefTeklifId && teklifSekmesi) setUstSekme("teklif"); }, [hedefTeklifId, teklifSekmesi]);
  // sabitTip verilmişse sekme ona kilitlenir; setSiparisSekme çağrıları etkisiz kalır.
  const [siparisSekmeSerbest, setSiparisSekmeSerbest] = useState("satis");
  const siparisSekme = sabitTip ? (sabitTip === "Alış" ? "alis" : "satis") : siparisSekmeSerbest;
  const setSiparisSekme = sabitTip ? (() => {}) : setSiparisSekmeSerbest;
  const [durumFiltre, setDurumFiltre] = useState("Bekliyor");
  // TERMİN SÜZGECİ (v1.672.0): durum süzgecinin üstüne biner — "Geciken" / "Bu hafta" (siparisTermin, 320).
  const [terminFiltre, setTerminFiltre] = useState(null);
  const [siparisArama, setSiparisArama] = useState("");
  // Alan bazlı filtre. Üstteki genel arama kutusu "her yerde ara" yapar; bu şerit ise her kutunun
  // KENDİ alanında arar — "cari adında Ahmet geçen" ile "notunda Ahmet geçen" ayrımı burada kurulur.
  // `belge` / `sezon` (v1.624.1 — kullanıcı: "Sezon ve belge no ile siparişleri filtreleyebilelim"): belge no metinle,
  // sezon kayıtlı sezonlardan seçilerek (birebir eşleşme — "2026 Yaz" ararken "2026 Yaz Ek" gelmesin).
  const BOS_SIPARIS_FILTRE = { no: "", cari: "", tarih: "", belge: "", sezon: "" };
  const [siparisKolonFiltre, setSiparisKolonFiltre] = useState(BOS_SIPARIS_FILTRE);
  const siparisKolonAktif = Object.values(siparisKolonFiltre).some((v) => String(v).trim() !== "");
  const [acikSiparisId, setAcikSiparisId] = useState(null);
  // Listeden sağ tık (v1.636.0): hangi kartın menüsü, nerede açılacak (bkz. SiparisCard `disMenuIstegi`).
  const [listeMenuIstegi, setListeMenuIstegi] = useState(null);
  const [showForm, setShowForm] = useState(!!teklifKipi);
  // VAR OLAN SİPARİŞE KALEM EKLEME. Karta ayrı bir kalem formu yazmak yerine, ZATEN OLAN form
  // hedefe yönlendiriliyor: ürün seçici, asorti uygulama, barkod okutma, fiyat bulma, ölçü
  // matrisi — hepsi burada. İkinci bir form, ayrışacak ikinci bir form demekti.
  // Dolu olduğunda "Siparişi Kaydet" yerine "Bu Siparişe Ekle" çalışıyor.
  // DÜZENLENEN SİPARİŞ (25 Eylül): doluysa form yeni sipariş değil, bu siparişin düzenlemesi.
  const [duzenlenenId, setDuzenlenenId] = useState(null);
  // Düzenleme başlangıcındaki sipariş nesnesi (v1.640.0, denetim): form açıkken tazelemeyle gelen değişiklik Kaydet'te
  // uyarısız ezilmesin — referans değiştiyse sorulur.
  const duzenlemeKaynagiRef = useRef(null);
  const [tip, setTip] = useState("Satış");
  // SİPARİŞ FİYATI GİZLİLİĞİ (7b-2, 320): bu türdeki siparişin fiyatını bu kullanıcı görmüyorsa yeni / birleştirilen kaleme fiyat
  // YAZILMAZ (alan hiç oluşmaz, `gizliAlanlar` ["fiyat"] — 036 göndermez; sunucu fiyat anahtarını KR168 ile reddederdi ve kayıt —
  // miktar dahil — hiç yazılmazdı). Fiziksel iş (miktar, renk, ölçü, not, planlama) aynen sürer. Koruma görülmediyse bugünkü davranış.
  const fiyatGorurTip = (t) => siparisTipFiyatGorur(aktifKullanici, t);
  const fiyatAlani = (deger, t = tip) => (fiyatGorurTip(t) ? { birimFiyat: deger } : { gizliAlanlar: ["fiyat"] });
  const [cariId, setCariId] = useState("");
  const [tarih, setTarih] = useState(bugunYerel());
  const [teslimTarihi, setTeslimTarihi] = useState("");
  const [gecerlilikTarihi, setGecerlilikTarihi] = useState("");   // yalnız teklif kipinde (v1.716.0)
  const [not, setNot] = useState("");
  // FORMDA NOTLAR PANELİ (v1.621.0 — kullanıcı: "Sipariş girişinde not ekleyebilelim, şu anda sipariş girdikten sonra not
  // giriyoruz, aynı not mantığı sipariş girişinde de olsun"). Kartın "Notlar" penceresiyle aynı içerik, ama düzenlenebilir.
  const [formNotlariAcik, setFormNotlariAcik] = useState(false);
  const [siparisDefter, setSiparisDefter] = useState("Genel"); // "Genel" | "Resmi" | "Muhasebe"
  // BELGE NO + SEZON (v1.624.0): kullanıcının kendi belge numarası (ör. kâğıt sipariş formu) ve sezon (ör. "2026 Yaz").
  // Şemada sütun yok → `ek`te saklanır (035 semaDisiAlanlar), SQL gerekmez.
  const [belgeNo, setBelgeNo] = useState("");
  const [sezon, setSezon] = useState("");
  const [musteriKodu, setMusteriKodu] = useState(""); // Müşteri/tedarikçinin kendi verdiği referans kodu — sipariş no'nun YERİNE değil, YANINDA tutulur.
  // Siparişin ambalajı (kutu). { urunId, renk } — ikisi de boşsa reçetedeki varsayılan kutu geçerlidir.
  // Kutu tercihi KALEM bazındadır. Yalnızca renk tutulur — hangi ambalaj ürünü olduğu reçeteden
  // gelir ve değişmez. (Sipariş seviyesindeki eski alan kaldırıldı; iki seviyeyi birlikte tutmak
  // "hangisi geçerli?" belirsizliği yaratıyordu.)
  const [kAmbalajRenk, setKAmbalajRenk] = useState("");
  // Tam ekran açılan sipariş. Liste içindeki önizlemeden AYRI tutulur: biri salt-okunur bakış,
  // diğeri üzerinde çalışılan ekran.
  // TAM EKRAN SİPARİŞLER — tek kaynak pencere yöneticisi (bkz. StokModule, kullanıcı 11 Eylül:
  // "üst sekmeler düzgün çalışmıyor"). Eskiden modül tek bir `tamEkranSiparisId` tutuyordu; iki
  // sipariş sekmesi açıkken şeritten öncekine dönülünce kart çizilmiyordu.
  //
  // Satış ve Alış bu modülün İKİ AYRI kopyası (sabitTip). Pencere hangi kopyadan açıldıysa o kopya
  // çiziyor (`veri.sahipTip`): ikisi birden çizseydi aynı sipariş iki ayrı kartta, iki ayrı
  // yarım girişle dururdu. Şerit sekmesi de kullanıcıyı o kopyanın ekranına götürüyor.
  const tamEkranAc = (siparisId, baslik) => {
    if (onPencereAc) onPencereAc("siparis", siparisId, baslik, { sahipTip: sabitTip || null });
  };
  // Sipariş ekranından yeni renk ekleme paneli.
  const [yeniRenkPaneli, setYeniRenkPaneli] = useState(false);
  const [yrRenkSayisi, setYrRenkSayisi] = useState(1);
  const [yrPozisyonlar, setYrPozisyonlar] = useState({}); // { pozisyonNo: renkId }
  const [yrKaynakRenk, setYrKaynakRenk] = useState("");
  // Pozisyon kutularında yazılan metin (v1.469.0); seçim `yrPozisyonlar`da kimlikle.
  const [yrPozisyonYazi, setYrPozisyonYazi] = useState({});
  const [yrHammaddeRenkleri, setYrHammaddeRenkleri] = useState({});
  // Panel içinden yeni mamul rengi oluşturma: hangi pozisyon için ve hangi ad.
  const [yrYeniPozisyon, setYrYeniPozisyon] = useState(null);
  const [yrYeniAd, setYrYeniAd] = useState("");
  // Oluşturulmuş ama henüz listeye düşmemiş renk adları: { pozisyonNo: ad }
  const [yrBekleyenAdlar, setYrBekleyenAdlar] = useState({}); // receteSatirId -> yeni hammadde rengi
  const [kayitParaBirimi, setKayitParaBirimi] = useState(null); // Fiş toplamının hangi para biriminde takip edileceği (opsiyonel).
  const [kayitKurlari, setKayitKurlari] = useState({});
  const [kalemler, setKalemler] = useState([]);
  // SİTEDEN GELEN TALEP (v1.646.0): form bir site talebinden doldurulduysa onun kimliği; kaydedilen siparişe
  // `siteTalepId` olarak yazılır ve talep "Siteden gelen" listesinden düşer (bkz. 266-site-erisim).
  const [siteTalepId, setSiteTalepId] = useState(null);
  // Asorti barkodu okutma kutusu (fuar akışı).
  const [barkodGirisi, setBarkodGirisi] = useState("");
  // SON OKUTMANIN SONUCU, kutunun altında KALICI (v1.541.0). Toast ekranın tepesinde birkaç saniye
  // duruyor; kamerayla okuturken göz kamerada, kullanıcı "titriyor ama eklemiyor, hatayı söylemiyor"
  // dedi. { tamam, metin } — bir sonraki okutmaya kadar kalır.
  const [barkodSonuc, setBarkodSonuc] = useState(null);
  // OKUTULAN SATIR VURGUSU (v1.615.0 — kullanıcı: "Barkod okutunca sipariş satırı da vurgulansın"). Kamerayla
  // okuturken göz telefonda; hangi satıra eklendiği tabloda bir bakışta görünsün. { anahtar: "urunId|renk",
  // bedenler: [...], zaman } — 2,5 sn sonra söner; satır görünür alana kaydırılır.
  const [okutulanSatir, setOkutulanSatir] = useState(null);
  useEffect(() => {
    if (!okutulanSatir) return undefined;
    const t = setTimeout(() => setOkutulanSatir(null), 2500);
    try {
      const tr = document.querySelector(`[data-okutulan-satir="1"]`);
      if (tr && tr.scrollIntoView) tr.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch (e) { /* kaydırma yoksa yalnız vurgu */ }
    return () => clearTimeout(t);
  }, [okutulanSatir]);
  // BARKOD PANELİ KATLANIR (v1.470.0 — kullanıcı: "barkod okutu da tıklayınca açılsın, kullanmayınca
  // çok yer kaplıyor"). Kapalıyken tek ince düğme. Son tercih bu cihazda hatırlanıyor: fuarda
  // okutarak çalışan açık bırakır, elle giren kapalı — her sipariş açılışında yeniden tıklamasın.
  const [barkodPaneli, setBarkodPaneli] = useState(() => {
    try { return window.localStorage.getItem("siparis:barkodPaneli") === "acik"; } catch (e) { return false; }
  });
  const barkodPaneliDegistir = (acik) => {
    setBarkodPaneli(acik);
    try { window.localStorage.setItem("siparis:barkodPaneli", acik ? "acik" : "kapali"); } catch (e) { /* özel pencere: yalnız bu oturum */ }
  };

  const [kUrunId, setKUrunId] = useState("");
  // FOTOĞRAFTAN ÜRÜN TANIMA (24 Eylül, v1.439.0 — kullanıcı: "kamera ile ürün okuma da olsun,
  // barkodsuz ürünün fotoğrafından ürünün ne olduğunu tanısın"). Paketlemedeki (315) ve stok
  // kartındaki (152) ile AYNI bileşen: karşılaştırma KULLANICININ KENDİ ürün görselleriyle,
  // cihazın içinde yapılıyor — dışarıya hiçbir şey gitmiyor, uydurma ürün üretilemez.
  const [fotoAcik, setFotoAcik] = useState(false);
  const [kRenk, setKRenk] = useState("");
  // Renk kutusunda YAZILAN metin (v1.469.0): seçim `kRenk`, yazı bu. Dışarıdan değişen seçim
  // (barkod, ürün değişimi, kalem eklendikten sonra sıfırlama) kutuya yansıtılıyor; yarım yazım
  // (listede olmayan) seçimi boşaltır ama yazıyı silmez.
  const [kRenkYazi, setKRenkYazi] = useState("");
  // Eklenecek kalemin RENK BAZLI notları (v1.470.0 açıklama → v1.476.0 proses bazlı notlar): "Ekle" ile
  // bu ürün+rengin bütün ölçülerine yazılır. `kNotTaslak`: yazılıp "+"lanmamış not (o da eklenir).
  // `kNotAnahtar`: Ekle'den sonra not düzenleyicisini sıfırlamak için (iç yazı durumu temizlensin).
  const [kNotlar, setKNotlar] = useState([]);
  const [kNotTaslak, setKNotTaslak] = useState(null);
  const [kNotAnahtar, setKNotAnahtar] = useState(0);
  const oncekiKRenk = useRef("");
  useEffect(() => {
    const onceki = oncekiKRenk.current;
    oncekiKRenk.current = kRenk;
    // Seçim geldiyse kutuya yazılır; seçim DIŞARIDAN boşaldıysa (kutuda hâlâ eski renk yazıyor)
    // kutu da boşalır. Yazarken boşalan seçimde kutudaki yarım metin korunur.
    setKRenkYazi((y) => (kRenk ? kRenk : (y === onceki ? "" : y)));
  }, [kRenk]);
  const [kMiktarlar, setKMiktarlar] = useState({}); // { beden: miktarString }

  useEffect(() => {
    if (!hedefSiparisId) return;
    const hedef = siparisler.find((s) => s.id === hedefSiparisId);
    // TİPİ TUTMAYAN HEDEF BU MODÜLÜN DEĞİL (v1.638.0): satış ve alış modülleri aynı `hedefSiparisId`'yi alıyor; satış
    // modülü alış hedefini de uygulayıp aramasına "ALS-…" yazıyor (dönünce liste boş: "eşleşen satış siparişi yok") ve
    // hedefi tüketip alış modülünün önüne geçebiliyordu. Sipariş sağ tıkındaki "Alış siparişi" ile ortaya çıktı.
    if (hedef && sabitTip && hedef.tip !== sabitTip) return;
    if (hedef) {
      setSiparisSekme(hedef.tip === "Alış" ? "alis" : "satis");
      // DURUM SÜZGECİ HEDEFİ GİZLİYORDU (kullanıcı ekran görüntüsüyle bildirdi, 10 Eylül).
      //
      // Süzgeç varsayılan "Bekliyor"da kalıyor; hedef sipariş "Tamamlandı" ise ekran açılıyor ama
      // liste BOŞ görünüyordu: "Bu filtre/aramayla eşleşen alış siparişi yok." Kullanıcı doğru
      // yere geldiğini bile anlamıyordu.
      //
      // TÜMÜ + ARAMAYA SİPARİŞ NO (kullanıcı, 10 Eylül: "tümünü açıp arama ekranına o sipariş no
      // yazsa daha sade olur; şu anda hepsini gösteriyor, aşağıda kalabiliyor").
      //
      // Önce hedefin KENDİ durumu seçiliyordu; o durumda onlarca sipariş olabiliyor ve hedef
      // listenin altında kayboluyordu. Süzgeç yerine ARAMA kullanılıyor: tek sipariş kalıyor,
      // kullanıcı aramayı silince tam listeye dönüyor. Fişler ekranındaki (v1.217.0) yol.
      setDurumFiltre("Tümü");
      setSiparisArama(hedef.siparisNo || "");
      setAcikSiparisId(hedefSiparisId);
      setUstSekme("liste");   // Teklif / Raporlar sekmesindeyken "Siparişe git" (v1.723.0): hedef listede, sekme oraya dönsün
      if (onHedefTuketildi) onHedefTuketildi();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hedefSiparisId]);
  const [kFiyat, setKFiyat] = useState("");
  const [kParaBirimi, setKParaBirimi] = useState("TRY");
  // CARİNİN PARA BİRİMİ (v1.744.27 — kullanıcı: "Siparişte cari seçildiğinde cariye seçilen para tipi ile sipariş açılsın ve
  // eklenen siparişler de o cari para tipi ile girilsin"). Kalem para birimi her zaman TRY ile başlıyordu; USD çalışılan
  // müşteride her kalemde elle değiştirmek gerekiyordu, unutulunca kalem TRY girilip sipariş toplamı karışıyordu.
  // Cari SEÇİLDİĞİ / DEĞİŞTİĞİ an (yeni sipariş, düzenleme, site talebi, depodan alış) kalem para birimi carinin kartındaki
  // para birimine (260 `paraBirimi`, yoksa TRY) geçer; cari boşaltılınca TRY. Kalem satırındaki seçim elle değiştirilebilir
  // kalır; daha önce eklenmiş kalemlere dokunulmaz (kendi para birimleriyle kayıtlı).
  // SİPARİŞİN PARA TİPİ BAŞLIKTA (v1.744.33 — kullanıcı: "siparişte p.tipi olsun üst kısımda; örn. müşteri USD tipinde ama
  // satırlar TL olacak. Şu mantığı bozmasın: cari girildiğinde tüm sipariş cari p.tipine dönsün, eklenen kalemler o p.tipiyle").
  // `siparisPB` siparişin para tipi (kayıtta `paraBirimi`, şema dışı → `ek`): cari seçilince carinin para birimi; başlıktan
  // elle değiştirilebilir (bu sipariş için); kalem para birimi (`kParaBirimi`) onu izler, kalem satırında yine elle değişebilir.
  // Düzenleme açılışında KAYITLI para tipi korunur (`duzenlemePbRef`): cari "değişti" sayılıp carininkiyle ezilmesin.
  const [siparisPB, setSiparisPB] = useState("TRY");
  const duzenlemePbRef = useRef(null);
  const oncekiCariRef = useRef(cariId);
  useEffect(() => {
    if (oncekiCariRef.current === cariId) return;
    oncekiCariRef.current = cariId;
    const c = cariId ? (cariler || []).find((x) => x.id === cariId) : null;
    const pb = duzenlemePbRef.current || (c && c.paraBirimi) || "TRY";
    duzenlemePbRef.current = null;
    setSiparisPB(pb);
    setKParaBirimi(pb);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cariId]);
  // Fiyat ELLE mi yazıldı (v1.482.0)? Yazılmadıysa her beden kendi kural fiyatını alır; yazıldıysa
  // kullanıcının fiyatı bütün bedenlere. Eskiden kutudaki TEK fiyat bütün bedenlere yazılıyordu:
  // Fiyatlandırma'da bedenlere ayrı fiyat girilmiş üründe beden fiyatları hiç çekilmiyordu.
  const [kFiyatElle, setKFiyatElle] = useState(false);

  // DEPO'DAN GELEN ALIŞ TASLAĞI — Depo matrisindeki "Alış Fişi" butonu buraya düşer.
  // Yeni bir ekran tasarlanmadı: var olan alış formu, kalem girişi ÖN DOLGULU açılıyor.
  // Kalem otomatik EKLENMİYOR — miktar ve fiyat tedarikçiye göre değişir; kullanıcı görüp
  // gerekirse değiştirerek "Kalemlere Ekle" der. Otomatik eklemek, yanlış miktarın fark
  // edilmeden fişe girmesi demekti.
  useEffect(() => {
    if (!hedefYeniAlis) return;
    const bitir = () => { if (onYeniAlisTuketildi) onYeniAlisTuketildi(); };
    const p = (stok || []).find((x) => x.id === hedefYeniAlis.urunId);
    if (!p) {
      if (showToast) showToast("Ürün bulunamadı — stok kartı silinmiş olabilir");
      bitir();
      return;
    }
    setTip("Alış");
    setShowForm(true);
    setKUrunId(p.id);
    setKRenk(hedefYeniAlis.renk || "");
    setKMiktarlar(hedefYeniAlis.miktarlar || {});
    const { fiyat } = fiyatBul(p, hedefYeniAlis.renk || null, null, cariId, "Alış", cariler);
    setKFiyat(String(fiyat || ""));
    // Cari DOLUYSA dokunulmuyor: kullanıcı bilinçli bir tedarikçi seçmiş olabilir; onu ezmek
    // sessizce yanlış cariye kayıt açardı. urunSec içinde de aynı kural geçerli.
    if (!cariId && p.tedarikciId) {
      const ted = (cariler || []).find((c) => c.id === p.tedarikciId && !c.pasif);
      if (ted) setCariId(ted.id);
    }
    // Form listenin altında; ekranın dışında kalırsa buton çalışmamış sanılır.
    setTimeout(() => {
      const el = typeof document !== "undefined" ? document.getElementById("siparis-yeni-form") : null;
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    bitir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hedefYeniAlis]);


  // PASİF CARİ YENİ SİPARİŞTE SEÇİLEMEZ (v1.639.0, denetim): fiş, kasa ve çek formları süzüyor, burası süzmüyordu.
  // Düzenlenen siparişin carisi pasife alınmışsa listede kalır (kayıt bozulmasın).
  const cariUygun = cariler.filter((c) => (c.tip === (tip === "Satış" ? "Müşteri" : "Tedarikçi") || c.tip === "Her İkisi") && (!c.pasif || c.id === cariId));
  const urunUygun = tip === "Satış" ? stok.filter((p) => p.kategori === "Mamul") : stok;
  const seciliUrun = urunUygun.find((p) => p.id === kUrunId);
  // YENİ STOK MODELİ — ALIŞ / SATIŞ KALEMİ KİMLİĞİ (A2-E, A5; yalnız yerel dal; 159 `stk2AlisKalemKipiOku`). Alış ya da Satış türünde, model
  // kurulu ve D1 açıkken: kaleme `stk2 { varyant_id, birim_id }` yazılır; alışta kabulde, satışta sevkte eski kalem doğrulamasına düşmez
  // (sunucu kimlikli kalemi kendiliğinden eşler). Birim: alışta ürünün `alis`, satışta `satis` izinli birimleri (ana birim her ikisinde). Model yoksa kip "kapali" ve
  // form bugünkü gibidir (hiçbir alan / çizim eklenmez).
  const [stk2AlisKip, setStk2AlisKip] = useState(null);
  const [stk2AlisBilgi, setStk2AlisBilgi] = useState(null);
  const [stk2AlisOkuHata, setStk2AlisOkuHata] = useState("");
  const [kStk2Birim, setKStk2Birim] = useState("");
  // Model durumu formun HER açılışında yeniden okunur (modül açık kalırken dönem açılabilir / A2 kurulabilir; eski okuma kullanılmaz).
  // Okuma bitene dek kip boş: alan görünmez ama Ekle de beklemez — stk2AlisAcik yanlışken kalem eski yolla eklenmesin diye kalemEkle
  // kip yokken (Alış formunda) ekleme yapmaz.
  useEffect(() => {
    setStk2AlisKip(null);
    if ((tip !== "Alış" && tip !== "Satış") || !showForm) return undefined;
    let iptal = false;
    stk2AlisKalemKipiOku().then((k) => { if (!iptal) setStk2AlisKip(k); });
    return () => { iptal = true; };
  }, [tip, showForm]);
  useEffect(() => {
    setStk2AlisBilgi(null); setStk2AlisOkuHata(""); setKStk2Birim("");
    if (!(stk2AlisKip && stk2AlisKip.durum === "acik") || !kUrunId) return undefined;
    let iptal = false;
    stk2AlisKalemUrunOku(kUrunId, tip === "Satış" ? "satis" : "alis").then((b) => {
      if (iptal) return;
      setStk2AlisBilgi(b);
      if (b.birimler.length === 1) setKStk2Birim(b.birimler[0].birim_id);   // tek seçenek: tahmin değil
    }).catch((e) => { if (!iptal) setStk2AlisOkuHata(String((e && e.message) || e).slice(0, 160)); });
    return () => { iptal = true; };
  }, [stk2AlisKip, kUrunId, tip]);
  const stk2KimlikTip = tip === "Alış" || tip === "Satış";
  const stk2AlisAcik = stk2KimlikTip && !!stk2AlisKip && stk2AlisKip.durum !== "kapali";
  const stk2AlisDurumBekleniyor = stk2KimlikTip && !stk2AlisKip && typeof supabaseAcikMi === "function" && supabaseAcikMi();
  // KDV ORANI SATIR EKLENİRKEN (v1.502.0 — kullanıcı: "siparişte de satır eklerken KDV girilsin"; fişle aynı
  // kural, v1.501.0). Boş = ürünün oranı; ürün değişince boşa döner. Oran kaleme yazılır ve teslimde kesilen
  // fişe (081) aynen geçer — siparişten kesilen satış da KDV'li olur, faturası çıkar.
  const kdvAktif = kdvAktifMi(firmaBilgileri);
  const [kKdv, setKKdv] = useState("");
  const kKdvDeger = kKdv === "" ? urunKdvOrani(seciliUrun, firmaBilgileri) : Number(kKdv);
  useEffect(() => { setKKdv(""); }, [kUrunId]);
  // Eski (oransız) kalemde teslimin kullanacağı oran: ürününki.
  const kalemKdv = (k) => kalemKdvOrani(k, urunUygun, firmaBilgileri);
  // Liste artık STOKTAKİ TÜM ambalaj renkleri değil, bu modelin reçetesinde izin verilenler.
  // Kullanıcı reçetede o satır için hangi renkleri işaretlediyse siparişte onlar çıkıyor;
  // işaretlemediyse o hammaddenin tüm renkleri. Reçetede değişken ambalaj yoksa liste boş kalır
  // ve alan hiç gösterilmez — seçilecek bir şey olmadığında soru sormanın anlamı yok.
  const kAmbalajRenkleri = ambalajRenkSecenekleri(seciliUrun, stok);
  // A3-R2 (v1.744.904): seçici KİMLİKLE — değer = kutu renk kaydının kimliği; kalem tercihine { renk: ad, renkId } yazılır (055).
  const kAmbalajSecenekleri = ambalajRenkKimlikSecenekleri(seciliUrun, stok);
  const renkSecenekleri = seciliUrun ? Array.from(new Set(seciliUrun.variants.map((v) => v.renk))) : [];
  // TEK SEÇENEK SORULMAZ (23 Eylül, v1.432.0) — fiş ekranındaki (255) kuralın aynısı: tek renk
  // varsa kendiliğinden seçilir; o renk "Standart" (renksiz yer tutucu) ise alan hiç çizilmez.
  // RENKSİZ ÜRÜN GENİŞ TANIMLI (26 Eylül, v1.478.0 — kullanıcı: "renk olmadığı için alış giremiyorum,
  // renksiz stoklarda renk seçici açılmayacak"). Yalnız tek rengi tam "Standart" olan ürün renksiz
  // sayılıyordu; rengi BOŞ ("") kaydedilmiş ya da HİÇ varyantı olmayan ürün (renk/beden seçmeden
  // açılan hammadde) renk kutusunu boş gösteriyor, kutu boş kalınca miktar da açılmıyordu. Artık bütün
  // renk değerleri yer tutucuysa (`olcuGoster` boş) ya da hiç yoksa renk sorulmaz; renk kendiliğinden
  // seçilir (varyant yoksa "Standart" — fiş yazımı eksik varyantı kendisi açıyor, bkz. 078-fisyaz).
  const renksizUrun = urunRenksizMi(seciliUrun);   // ortak kural (012, v1.493.0)
  // Boş renk "Standart" olarak seçilir: boş dize "seçilmedi" sayılıyor ve miktar kutularını kapatıyordu;
  // varyant eşleşmesi `stokAnahtarNrm` ile ("" = "Standart").
  const tekRenk = renksizUrun ? "Standart" : (renkSecenekleri.length === 1 ? renkSecenekleri[0] : "");
  const renkSorulmaz = renksizUrun;
  useEffect(() => {
    if (tekRenk && kRenk !== tekRenk) { setKRenk(tekRenk); setKMiktarlar({}); }
    // `kUrunId` de bağımlılıkta (v1.639.0, denetim): art arda iki renksiz (ya da aynı tek renkli) ürün seçilince `tekRenk`
    // değişmiyor, `urunSec` rengi boşalttığı için miktar kutuları hiç açılmıyordu.
  }, [tekRenk, kUrunId]);   // eslint-disable-line react-hooks/exhaustive-deps
  // BEDENLER KÜÇÜKTEN BÜYÜĞE.
  //
  // Varyantlar EKLENME sırasında duruyor; kullanıcı 40'ı önce eklediyse sipariş formunda sütunlar
  // "40 36 37 38 39" diye çıkıyordu. Beden bir SIRA ifade eder; ekleme sırası değil sayısal sıra
  // beklenir. `bedenSirala` sayıyı sayı gibi sıralıyor ("10" > "9"), sayısal olmayanları
  // (S/M/L gibi) alfabetik bırakıyor.
  // Varyantı hiç olmayan renksiz üründe tek bir "Standart" kutusu (v1.478.0, fiş ekranıyla aynı).
  const bedenSecenekleri = seciliUrun
    ? (() => {
        const l = bedenSirala(Array.from(new Set(seciliUrun.variants.filter((v) => stokAnahtarNrm(v.renk) === stokAnahtarNrm(kRenk)).map((v) => v.beden))));
        return l.length ? l : (renksizUrun && kRenk ? ["Standart"] : []);
      })()
    : [];

  // FİYAT KUTUSU KURALDAN (v1.484.0, fiş formuyla aynı): renk/para birimi değişince — fiyat elle
  // yazılmadıysa — bedenlerin kural fiyatı TEK ise kutuya o; farklıysa renk/genel fiyatı, farklı
  // bedenler matrisin altında. Eskiden kutu ürün seçilirken bir kez doluyordu, beden fiyatı görünmüyordu.
  const bedenAnahtari = bedenSecenekleri.join("|");
  useEffect(() => {
    if (!seciliUrun || !kRenk || kFiyatElle) return;
    const kf = (b) => olcuKuralFiyati(seciliUrun, kRenk, b, cariId, tip, cariler, kParaBirimi, kurlar);
    const olcu = bedenSecenekleri.map(kf).filter((k) => k.kaynak && k.kaynak !== "Genel" && k.fiyat > 0).map((k) => k.fiyat);
    const tek = olcu.length && olcu.length === bedenSecenekleri.length && new Set(olcu).size === 1 ? olcu[0] : null;
    const f = tek != null ? tek : kf(null).fiyat;
    setKFiyat(f ? String(f) : "");
  }, [seciliUrun, kRenk, bedenAnahtari, kParaBirimi, cariId, tip, cariler, kurlar]);   // eslint-disable-line react-hooks/exhaustive-deps

  // KALEM SATIRI — FİŞ FORMUYLA AYNI DÜZEN (v1.491.0). Kullanıcı: "Siparişte de aynı düzeni
  // yapalım" (fiş v1.490.0: "üst satır stok ve renk, alt satır asorti, bedenler, toplam, beden
  // fiyat, p.tipi, tutar ve ekle butonu; ekran büyükse tümü tek satırda"). Soldan sağa iş sırası:
  // asorti seç → kutular dolsun → toplamı gör → fiyat → tutar → Ekle. Grup bütün olarak sarar;
  // geniş ekranda ürün/renk ile aynı satıra, telefonda onun altına. Önceki düzende asorti + not +
  // Ekle bir satır, beden tablosu altında ayrı bir blok, fiyat en üstteydi — göz üç yere gidiyordu.
  // Proses notları grubun ALTINDA (serbest metin, genişliğe ihtiyacı var).
  const kgBedenli = !!(kRenk && bedenSecenekleri.length > 0);
  const kgOlculer = kgBedenli ? bedenSecenekleri : [];
  const kgKutuGen = kgOlculer.length > 6 ? 42 : kgOlculer.length > 4 ? 44 : 46;
  const kgToplam = kgOlculer.reduce((t, b) => t + (parseFloat(kMiktarlar[b]) || 0), 0);
  const kgTutar = kgOlculer.reduce((t, b) => t + (parseFloat(kMiktarlar[b]) || 0) * olcuBirimFiyati(b), 0);
  const kgPbSembol = PARA_SEMBOLU[kParaBirimi] || kParaBirimi;
  const kalemGrubu = (
    <div data-siparis-kalem-grup="1" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
      {kgBedenli && (
        <AsortiUygulaKontrolu
          dar
          asortiler={asortiler}
          bedenSecenekleri={bedenSecenekleri}
          olcuTipi={seciliUrun && seciliUrun.olcuTipi}
          onUygula={(sonuc) => setKMiktarlar({ ...kMiktarlar, ...sonuc })}
        />
      )}
      {kgBedenli && (
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
          Miktar
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {kgOlculer.map((b) => {
              const mevcutStok = stokMiktari(seciliUrun, kRenk, b);
              // v1.482.0: fiyat kalemin birimine ÇEVRİLMİŞ gösteriliyor ve elle fiyat
              // yazılmadıysa kalem eklenirken bu beden BU fiyatı alır (ipucu değil, uygulanan).
              const { fiyat: bedenFiyati, kaynak: bedenKaynak } = olcuKuralFiyati(seciliUrun, kRenk, b, cariId, tip, cariler, kParaBirimi, kurlar);
              const girilenFiyat = parseFloat(kFiyat) || 0;
              const fiyatFarkli = bedenKaynak !== "Genel" && bedenFiyati > 0 && bedenFiyati !== girilenFiyat;
              return (
                <span key={b} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                  <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text)" }}>{olcuGoster(b, "Miktar")}</span>
                  <input
                    type="number"
                    min="0"
                    value={kMiktarlar[b] || ""}
                    data-olcu-miktar={b}
                    onChange={(e) => setKMiktarlar({ ...kMiktarlar, [b]: e.target.value })}
                    className="mono"
                    style={{ width: kgKutuGen, padding: "5px 4px", fontSize: 11, textAlign: "center", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }}
                  />
                  <span className="mono" style={{ fontSize: 9, fontWeight: 600, color: mevcutStok <= 0 ? "var(--erp-warn)" : "var(--erp-text-3)" }}>stok: {mevcutStok}</span>
                  {fiyatFarkli && (
                    <button
                      type="button"
                      data-olcu-fiyat={b}
                      title={kFiyatElle
                        ? `${bedenKaynak} kuralına göre bu bedenin fiyatı ${bedenFiyati} ${kgPbSembol}; elle fiyat yazıldığı için o kullanılacak. Kurala dönmek için tıklayın.`
                        : `${bedenKaynak} kuralı — bu beden ${bedenFiyati} ${kgPbSembol} fiyatla eklenecek.`}
                      onClick={() => { setKFiyat(""); setKFiyatElle(false); }}
                      className="mono"
                      style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                    >
                      {kFiyatElle ? "özel: " : ""}{fiyatYazi(bedenFiyati)} {kgPbSembol}
                    </button>
                  )}
                </span>
              );
            })}
            {kgOlculer.length > 1 && (
              <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, paddingLeft: 6, borderLeft: "1px dashed var(--erp-line)" }}>
                <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text)" }}>Top.</span>
                <span className="mono" data-siparis-kalem-toplam="1" style={{ minWidth: 30, padding: "5px 2px", fontSize: 12, fontWeight: 700, textAlign: "center", color: "var(--erp-text)" }}>
                  {stokYuvarla(kgToplam)}
                </span>
              </span>
            )}
          </div>
        </label>
      )}
      {stk2AlisAcik && (
        <Stk2AlisKalemBirimi kip={stk2AlisKip} bilgi={stk2AlisBilgi} okuHata={stk2AlisOkuHata} deger={kStk2Birim} onChange={setKStk2Birim} satis={tip === "Satış"} />
      )}
      <Field label={<span title="Bu kalemin bütün ölçüleri için">Birim Fiyat</span>}>
        <div style={{ display: "flex", gap: 4 }}>
          {fiyatGorurTip(tip) ? (
          <input type="number" step="0.01" min="0" value={kFiyat} onChange={(e) => { setKFiyat(e.target.value); setKFiyatElle(true); }}
            data-siparis-birim-fiyat="1" placeholder="0"
            style={{ ...inputStyle, width: 64, fontSize: 13, padding: "8px 5px" }} />
          ) : (
            // 7b-2: fiyat görme izni yok — kutu yerine "gizli" (yazılan değer zaten gönderilmezdi).
            <span className="mono" data-siparis-birim-fiyat-gizli="1" title="Bu sipariş türünde fiyat görme izniniz yok"
              style={{ ...inputStyle, width: 64, fontSize: 13, padding: "8px 5px", color: "var(--erp-text-3)" }}>{GIZLI_HUCRE}</span>
          )}
          <select value={kParaBirimi} onChange={(e) => setKParaBirimi(e.target.value)}
            style={{ ...inputStyle, width: 60, fontSize: 12, padding: "8px 2px" }}>
            {MUHASEBE_PARA_BIRIMLERI.map((pb) => <option key={pb} value={pb}>{pb}</option>)}
          </select>
        </div>
      </Field>
      {kgBedenli && (
        <Field label="Tutar">
          <span className="mono" data-siparis-kalem-tutar="1" style={{ display: "inline-block", minWidth: 52, padding: "8px 0", fontSize: 12, fontWeight: 700, color: "var(--erp-text)", whiteSpace: "nowrap" }}>
            {kgTutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {kgPbSembol}
          </span>
        </Field>
      )}
      {kdvAktif && (
        <Field label="KDV">
          <select value={kKdvDeger} data-siparis-kalem-kdv="1" onChange={(e) => setKKdv(e.target.value)} className="mono"
            title={kKdv === "" ? "Ürünün oranı (ürün kartı ya da Tanımlar varsayılanı)" : "Bu satır için seçildi"}
            style={{ ...inputStyle, width: 64, fontSize: 12, padding: "8px 2px" }}>
            {Array.from(new Set([...KDV_ORANLARI, kKdvDeger])).sort((a, b) => a - b).map((o) => <option key={o} value={o}>%{o}</option>)}
          </select>
        </Field>
      )}
      <Field label={"\u00a0"}>
        <button type="button" data-kalemlere-ekle="1" onClick={kalemEkle} style={{ ...EKLE_DUGMESI, padding: "8px 10px" }}>
          <PackagePlus size={15} /> Ekle
        </button>
      </Field>
    </div>
  );

  // Seçili mamul rengin reçetesi var mı? Yeni bir renk eklendiğinde reçete satırları otomatik
  // oluşmaz — o renk için eşleştirme yapılmadan sipariş girilirse hammadde ihtiyacı SIFIR çıkar ve
  // eksik sessizce fark edilmez. Bu yüzden sipariş ekranında, kalem eklenmeden ÖNCE uyarılır.
  const seciliRenkReceteDurumu = (() => {
    // Satın alınan ürünün reçetesi yoktur, uyarı da yok (v1.744.29 — kullanıcı: "satın aldığımız ürünler için reçete olmasın").
    if (!seciliUrun || !kRenk || seciliUrun.kategori !== "Mamul" || satinAlinanMi(seciliUrun)) return null;
    const recete = seciliUrun.recete || [];
    if (recete.length === 0) return { durum: "recetesiz", satirSayisi: 0 };
    const buRenk = recete.filter((r) => r.mamulRenk === kRenk);
    if (buRenk.length === 0) return { durum: "renkEksik", satirSayisi: 0 };

    // Renk için satır VAR ama bazı hammaddeler bu renge hiç tanımlanmamış olabilir.
    // Örnek: bağcık yalnızca üç renge eşleştirilmiş, seçilen dördüncü renkte hiç bağcık yok.
    // Bu durumda sipariş girilebilir ama üretimde o hammadde düşmez — sessiz kalmamalı.
    const eksikHammaddeler = receteRenkKapsamEksikleri(seciliUrun, stok)
      .filter((e) => e.eksikRenkler.includes(kRenk))
      .map((e) => receteKartEtiketi(e) + (e.proses ? ` (${e.proses})` : ""));
    if (eksikHammaddeler.length > 0) {
      return { durum: "hammaddeEksik", satirSayisi: buRenk.length, eksikHammaddeler };
    }
    return { durum: "tamam", satirSayisi: buRenk.length };
  })();


  // Bedenin kalemde alacağı birim fiyat (v1.491.0'da kalemEkle'den çıkarıldı): elle yazıldıysa o,
  // yazılmadıysa bedenin kuralı (yoksa kutudaki). Formdaki TUTAR da bununla — ekranda görünen tutar
  // ile eklenen kalemlerin toplamı ayrışmasın (fiş formuyla aynı).
  function olcuBirimFiyati(b) {
    const fiyat = parseFloat(kFiyat) || 0;
    if (kFiyatElle) return fiyat;
    const k = olcuKuralFiyati(seciliUrun, kRenk, b, cariId, tip, cariler, kParaBirimi, kurlar);
    return k.kaynak && k.kaynak !== "Genel" && k.fiyat > 0 ? k.fiyat : fiyat;
  }

  function stokMiktari(urun, renk, beden) {
    if (!urun) return 0;
    // "" ile "Standart" aynı varyant (renksiz ürün, v1.478.0).
    const v = urun.variants.find((x) => stokAnahtarNrm(x.renk) === stokAnahtarNrm(renk) && stokAnahtarNrm(x.beden) === stokAnahtarNrm(beden));
    return v ? v.miktar : 0;
  }

  // TEKLİF KİPİ AÇILIŞI (v1.716.0): düzenlenecek teklif verildiyse formu onunla aç; yoksa boş form + varsayılan geçerlilik.
  // Form kapanınca (Kaydet ya da Vazgeç → showForm=false) sarmalayıcıya haber ver ki modülü kaldırsın.
  const teklifAcildiRef = useRef(false);
  useEffect(() => {
    if (!teklifKipi) return;
    if (teklifDuzenle && teklifDuzenle.id) siparisDuzenlemeyiBaslat(teklifDuzenle.id);
    else { setShowForm(true); setGecerlilikTarihi((g) => g || teklifGecerlilikVarsayilani(bugunYerel())); }
    teklifAcildiRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teklifKipi, teklifDuzenle && teklifDuzenle.id]);
  useEffect(() => {
    if (!teklifKipi || !teklifAcildiRef.current || showForm) return;
    if (onTeklifVazgec) onTeklifVazgec();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm]);

  function resetForm() {
    setCariId(""); setTarih(bugunYerel()); setTeslimTarihi(""); setNot("");
    setGecerlilikTarihi(teklifKipi ? teklifGecerlilikVarsayilani(bugunYerel()) : "");
    setKalemler([]); setKUrunId(""); setKRenk(""); setKMiktarlar({}); setKFiyat(""); setKNotlar([]); setKNotTaslak(null); setKNotAnahtar((x) => x + 1); setSiparisDefter("Genel");
    setMusteriKodu(""); setBelgeNo(""); setSezon(""); setKayitParaBirimi(null); setKayitKurlari({});
    setSiparisPB("TRY"); setKParaBirimi("TRY"); duzenlemePbRef.current = null;
    setKAmbalajRenk(""); setSiteTalepId(null);
    // ÖNCEKİ SİPARİŞİN OKUTMA SONUCU TEMİZLENİR (v1.614.0 — kullanıcı: "Yeni sipariş açınca eski barkodu gösteriyor
    // ekranda hâlâ 27454, önceki siparişten kalma"). Sonuç satırı bir sonraki okutmaya kadar kalıyordu; yeni sipariş
    // de "sonraki" sayılmıyordu.
    setBarkodSonuc(null); setBarkodGirisi(""); setOkutulanSatir(null);
  }

  // HAVUZ: siparişe girilebilecek ürünlerin görselleri (ürün+renk). Havuzu ÇAĞIRAN belirliyor;
  // burada `urunUygun` zaten tipe göre süzülmüş (alışta hammadde, satışta mamul) — fotoğrafın
  // yanlış listede aranması böylece engelleniyor.
  const fotoHavuzu = (urunUygun || []).flatMap((u) =>
    Array.from(new Set((u.variants || []).map((v) => v.renk))).map((renk) => ({
      urunId: u.id, renk, urunAd: u.ad, etiket: "",
      gorsel: (u.renkResimleri || {})[renk] || u.kapakResmi || null,
    })));

  // SEÇİM ÖNERİDİR: kalem ekleme alanı DOLDURULUYOR, kalem KENDİLİĞİNDEN EKLENMİYOR. Miktarı ve
  // fiyatı kullanıcı görüp onaylıyor — yanlış modeli sessizce siparişe yazmak, hiç önermemekten
  // pahalı olurdu (bileşenin kendi kuralı da bu).
  function fotoSecimi(secim) {
    setFotoAcik(false);
    urunSec(secim.urunId);
    setKRenk(secim.renk);
    showToast(`${secim.urunAd} · ${secim.renk} seçildi — miktarı girip ekleyin`);
  }

  function urunSec(urunId) {
    setKUrunId(urunId);
    setKRenk(""); setKMiktarlar({});
    // Kutu rengi de sıfırlanır (v1.639.0, denetim): önceki ürünün "Kırmızı" kutusu, alanı olmayan sonraki ürünün kalemine
    // sessizce yazılıyordu (ekranda görünmeden).
    setKAmbalajRenk("");
    const p = urunUygun.find((u) => u.id === urunId);
    if (p) {
      // Kuralın kendi para birimi (v1.481.0) kalemin birimine çevrilir — dolar kuralı TL diye yazılmasın.
      const { fiyat } = olcuKuralFiyati(p, null, null, cariId, tip, cariler, kParaBirimi, kurlar);
      setKFiyat(String(fiyat || ""));
      setKFiyatElle(false);

      // ALIŞ siparişinde: ürünün varsayılan tedarikçisi henüz cari seçilmemişse otomatik doldurulur.
      // Zaten bir cari seçiliyse DOKUNULMAZ — kullanıcının bilinçli seçimini ezmek, farklı bir
      // tedarikçiden alım yaparken sessizce yanlış cariye kayıt açardı.
      if (tip === "Alış" && !cariId && p.tedarikciId) {
        const ted = cariler.find((c) => c.id === p.tedarikciId && !c.pasif);
        if (ted) {
          setCariId(ted.id);
          showToast(`Tedarikçi "${ted.unvan}" olarak dolduruldu — ürün kartındaki varsayılan`);
        }
      }
    }
  }


  // Barkod kurmak/çözmek için gereken üç liste; çözücü üçüne birden bakıyor.
  // v1.602.0: model rengi (kombinasyon) barkodları da çözülsün diye kombinasyonlar da burada.
  const barkodTanimlari = { renkler: tanimlarRenkler, bedenler: tanimlarBedenler, asortiler, renkKombinasyonlari: tanimlarKombinasyonlar || [] };

  // BARKOD OKUTMA — fuar akışı.
  //
  // Kullanıcı: "Sipariş giriş ekranında barkod okut bölümü olsun ve okutulan ürün asorti kadar
  // eklensin. Sonradan asorti katları veya adet düzenlemek için satır düzenlemek de gerekli."
  //
  // Okutma, asortinin BEDEN DAĞILIMINI kalemlere ekliyor (36:1, 37:2, 38:2, 39:2, 40:1 = 8 çift).
  // Aynı kod ikinci kez okutulursa miktarlar ARTIYOR — asorti katı böyle oluşuyor, ayrı bir
  // "kaç kat" kutusuna gerek kalmıyor. Eklenen satırlar normal kalemler; miktarları aşağıdaki
  // listeden tek tek düzenlenebiliyor.
  function asortiBarkodOkut(kod) {
    const temiz = String(kod || "").trim();
    if (!temiz) return;
    // Her sonuç iki yere: toast + kutunun altındaki kalıcı satır. Başarısızlıkta ÇİFT titreşim — kamera
    // her okumada kısa titretiyor (236), başarılı/başarısız ayırt edilemiyordu.
    const bildir = (metin, tamam) => {
      setBarkodSonuc({ tamam, metin, kod: temiz });
      showToast(metin);
      if (!tamam) okutmaHatasiTitret();
      // SES (v1.614.0 — kullanıcı: "Okuyunca ses çıkarsın daha belirgin"): başarıda iki yüksek ton, hatada alçak ton.
      okutmaSesi(!!tamam);
    };
    // Yeni stok modeli (alış, D1): barkod yolu birim seçmez, kaleme kimlik yazamaz → kimliksiz kalem kabulde doğrulamaya düşerdi.
    // Bu kipte barkodla alış kalemi EKLENMEZ (kod çözülmeden, her okutmada aynı açık ileti); form (ürün + renk + ölçü + birim) kullanılır.
    if (stk2AlisDurumBekleniyor && tip === "Alış") { bildir("Yeni stok modeli durumu okunuyor — bir an sonra yeniden okutun", false); setBarkodGirisi(""); return; }
    // Satışta barkodla ekleme açık kalır (seçim, A5): kalem kimliksiz yazılır, sevk ekranında kullanıcı doğrulamasıyla eşlenir.
    if (stk2AlisAcik && tip === "Alış") { bildir("Yeni stok modeli açık: alış kalemi barkodla eklenmez — ürün, renk, ölçü ve alış birimini formdan seçin", false); setBarkodGirisi(""); return; }
    const cozum = urunBarkoduCoz(temiz, stok || [], barkodTanimlari);
    if (!cozum) { bildir(`Tanınmayan barkod: ${temiz} — ${barkodTaninmamaSebebi(temiz)}`, false); setBarkodGirisi(""); return; }

    // SEVİYE SEVİYE ne yapılacağı farklı. Renksiz/bedensiz bir kod okutulunca ne ekleneceği belli
    // değil — hangi renk, hangi beden? Kaleme çevirmek yerine sebebi söyleniyor: sessizce yanlış
    // satır yazmaktansa hiç yazmamak doğru.
    if (cozum.seviye === "stok") {
      bildir(`${cozum.urun.ad}: bu kod yalnızca ürünü gösteriyor, renk/beden içermiyor`, false);
      setBarkodGirisi("");
      return;
    }
    if (cozum.seviye === "renk") {
      bildir(`${cozum.urun.ad} · ${cozum.renk}: bu kod beden içermiyor`, false);
      setBarkodGirisi("");
      return;
    }

    const fiyat = parseFloat(kFiyat) || cozum.urun.birimFiyat || 0;

    // TEK ÇİFT — 12 haneli kod. Aynı kodu tekrar okutmak miktarı artırıyor; kutuları tek tek
    // okutarak sipariş girmenin yolu bu.
    if (cozum.seviye === "beden") {
      const i = kalemler.findIndex((k) => k.urunId === cozum.urun.id && k.renk === cozum.renk && k.beden === cozum.beden && !kalemKilitSebebi(k));
      if (i >= 0) setKalemler(kalemler.map((k, j) => (j === i ? { ...k, miktar: k.miktar + 1 } : k)));
      else setKalemler([...kalemler, {
        id: uid("kalem"), urunId: cozum.urun.id, urunAd: cozum.urun.ad, renk: cozum.renk,
        beden: cozum.beden, miktar: 1, karsilanan: 0, birim: cozum.urun.birim || "çift",
        ...fiyatAlani(fiyat), paraBirimi: kParaBirimi,
        // Barkodla eklenen satır ürünün oranını alır (okuturken oran sorulmaz).
        ...(kdvAktif ? { kdvOrani: urunKdvOrani(cozum.urun, firmaBilgileri) } : {}),
      }]);
      setBarkodGirisi("");
      bildir(`${olcuMetni([cozum.urun.ad, cozum.renk, cozum.beden])}: 1 eklendi`, true);
      setOkutulanSatir({ anahtar: `${cozum.urun.id}|${cozum.renk}`, bedenler: [cozum.beden], zaman: Date.now() });
      return;
    }

    if (cozum.dagilim.length === 0) { bildir(`${cozum.urun.ad} · ${cozum.renk}: asortideki bedenler bu üründe yok`, false); setBarkodGirisi(""); return; }

    let sonraki = [...kalemler];
    cozum.dagilim.forEach((d) => {
      const i = sonraki.findIndex((k) => k.urunId === cozum.urun.id && k.renk === cozum.renk && k.beden === d.beden && !kalemKilitSebebi(k));
      if (i >= 0) sonraki = sonraki.map((k, j) => (j === i ? { ...k, miktar: k.miktar + d.adet } : k));
      else sonraki.push({
        id: uid("kalem"), urunId: cozum.urun.id, urunAd: cozum.urun.ad, renk: cozum.renk,
        beden: d.beden, miktar: d.adet, karsilanan: 0, birim: cozum.urun.birim || "çift",
        ...fiyatAlani(fiyat), paraBirimi: kParaBirimi,
        ...(kdvAktif ? { kdvOrani: urunKdvOrani(cozum.urun, firmaBilgileri) } : {}),
      });
    });
    setKalemler(sonraki);
    setBarkodGirisi("");
    setOkutulanSatir({ anahtar: `${cozum.urun.id}|${cozum.renk}`, bedenler: cozum.dagilim.map((d) => d.beden), zaman: Date.now() });
    // Üründe olmayan bedenler SESSİZCE atlanmıyor: sipariş eksik girilmiş olacak, kullanıcı bilsin.
    bildir(cozum.eksikBedenler.length
      ? `${cozum.urun.ad} · ${cozum.renk} · ${cozum.asorti.ad}: ${cozum.toplam} çift eklendi — ${cozum.eksikBedenler.join(", ")} bedeni üründe yok`
      : `${cozum.urun.ad} · ${cozum.renk} · ${cozum.asorti.ad}: ${cozum.toplam} çift eklendi`, true);
  }

  // AYNI ADLI BİRDEN ÇOK VARYANT (v1.744.56): seçilen renk + ölçü birden çok varyanta denk geliyorsa hangi kayıt olduğu sorulur;
  // seçilen kimlik kaleme yazılır, vazgeçilirse kalem eklenmez. Bekleme içerdiği için ayrı adımda (değerler bekleme öncesi alınır).
  async function kalemEkle() {
    const u = seciliUrun, renk = kRenk, miktarlar = kMiktarlar;
    // Yeni stok modeli değerleri de bekleme ÖNCESİ alınır (ikiz seçimi sırasında kip / birim değişirse eski fotoğraf kullanılmaz).
    const s2Acik = stk2AlisAcik, s2Kip = stk2AlisKip, s2Bilgi = stk2AlisBilgi, s2Birim = kStk2Birim, s2Satis = tip === "Satış";
    // Model durumu henüz okunmadıysa (form yeni açıldı) beklenir: okuma bitmeden kalem eski yolla (kimliksiz) yazılmasın.
    if (stk2AlisDurumBekleniyor) return showToast("Yeni stok modeli durumu okunuyor — bir an sonra Ekle'ye yeniden basın");
    if (u && renk) {
      const s = await ikizVaryantSor(u.id, renk, Object.keys(miktarlar || {}).filter((b) => (parseFloat(miktarlar[b]) || 0) > 0));
      if (!s.tamam) { showToast(`Kalem eklenmedi — "${s.vazgecilen}" için kayıt seçilmedi`); return; }
    }
    // Yeni stok modeli (alış): kimlikler ikiz seçimden SONRA çözülür (seçim `kimlikVaryantBul`'a orada yazılır). Çözülemezse kalem eklenmez.
    let stk2 = null;
    if (s2Acik) {
      if (s2Kip.durum !== "acik") return showToast(`Yeni stok modeli durumu okunamadı — ${s2Satis ? "satış" : "alış"} kalemi eklenmedi`);
      if (u && renk !== undefined) {
        const bedenler = bedenSecenekleri.filter((b) => (parseFloat((miktarlar || {})[b]) || 0) > 0);
        const k = stk2AlisKalemKimlikleri(s2Bilgi, u.id, renk, bedenler, s2Birim);
        if (!k.tamam) return showToast(k.hata);
        stk2 = k;
      }
    }
    return kalemEkleGovde(stk2);
  }
  function kalemEkleGovde(stk2 = null) {
    if (!seciliUrun || !kRenk) return showToast("Ürün ve renk seçin");
    if (stk2 && bedenSecenekleri.some((b) => (parseFloat(kMiktarlar[b]) || 0) > 0 && !stk2.kimlikler[b])) return showToast("Ölçü miktarları değişti — Ekle'ye yeniden basın");
    const fiyat = parseFloat(kFiyat) || 0;
    // Beden başına fiyat (v1.482.0): elle yazıldıysa o, yazılmadıysa bedenin kuralı (yoksa kutudaki).
    const olcuFiyati = olcuBirimFiyati;
    const notlar = notlariTekille([...kNotlar, ...(kNotTaslak ? [kNotTaslak] : [])]);
    const eklenecekler = bedenSecenekleri
      .map((b) => ({ beden: b, miktar: parseFloat(kMiktarlar[b]) || 0 }))
      .filter((x) => x.miktar > 0);
    if (eklenecekler.length === 0) return showToast("En az bir ölçüye miktar girin");
    // ÖNEMLİ: aynı ürün+renk+beden için "Kalemlere Ekle" birden fazla kez tıklanırsa (örn. kullanıcı
    // butona ard arda basarsa, ya da aynı rengi unutup tekrar eklerse), YENİ bir SATIR eklemek yerine
    // VAR OLAN satırın miktarı ARTIRILIR — aksi halde aynı beden için birbirini tekrar eden onlarca
    // kalem birikir (tam da bu hatanın kaynağı buydu). Birim fiyat/para birimi çakışırsa en SON girilen
    // değer kullanılır.
    let eklenenSayisi = 0;
    let birlestirilenSayisi = 0;
    let sonrakiKalemler = [...kalemler];
    eklenecekler.forEach((x) => {
      const kimlik = stk2 ? stk2.kimlikler[x.beden] : null;
      const mevcutIndex = sonrakiKalemler.findIndex(
        // Düzenlemede kilitli (planlanmış/teslim alınmış) kalemin miktarı buradan ARTMAZ: yeni satır açılır.
        // Yeni stok modelinde birleşme yalnız AYNI kimlikli (varyant + birim) kalemle: kimliksiz eski kaleme ya da başka birimli kaleme
        // miktar eklemek, o kalemin eşlemesini bayatlatır / iki birimi tek miktarda karıştırırdı.
        (k) => k.urunId === seciliUrun.id && k.renk === kRenk && k.beden === x.beden && !kalemKilitSebebi(k)
          && (!stk2 || (k.stk2 && k.stk2.varyant_id === kimlik.varyant_id && k.stk2.birim_id === kimlik.birim_id))
      );
      if (mevcutIndex >= 0) {
        birlestirilenSayisi++;
        sonrakiKalemler = sonrakiKalemler.map((k, i) =>
          i === mevcutIndex
            // Notlar EKLENİR (eskiler korunur): ikinci "Ekle" miktar artırmak içindir, önce yazılan
            // notu sessizce silmesin.
            // GİZLİ FİYAT EZİLMEZ (7b-2): fiyatı görülmeyen kalemde (ya da bu türde fiyat görme yoksa) birim fiyat yazılmaz — yazılsaydı
            // görmediği fiyatın üstüne kutudaki değer gider, sunucu KR168 ile bütün kaydı (eklenen miktar dahil) reddederdi.
            ? { ...k, miktar: k.miktar + x.miktar, ...(fiyatGorurTip(tip) && !siparisFiyatGizliMi(k) ? { birimFiyat: olcuFiyati(x.beden) } : {}), paraBirimi: kParaBirimi, ambalaj: ambalajSecimdenTercih(kAmbalajRenk, kAmbalajSecenekleri) || k.ambalaj,
                ...(kdvAktif ? { kdvOrani: kKdvDeger } : {}),
                ...(notlar.length ? { notlar: notlariTekille([...kalemNotlari(k), ...notlar]), aciklama: undefined } : {}) }
            : k
        );
      } else {
        eklenenSayisi++;
        sonrakiKalemler = [
          ...sonrakiKalemler,
          {
            id: uid("kalem"), urunId: seciliUrun.id, urunAd: seciliUrun.ad, birim: stk2 ? stk2.birimAd : seciliUrun.birim,
            renk: kRenk, beden: x.beden, miktar: x.miktar, ...fiyatAlani(olcuFiyati(x.beden)), paraBirimi: kParaBirimi,
            // Yeni stok modeli (alış): varyant + birim KİMLİĞİ (ek.stk2). Yalnız kip açıkken; yoksa alan hiç oluşmaz.
            ...(kimlik ? { stk2: kimlik } : {}),
            // YENİ SEÇİMDE KİMLİK ESAS (v1.744.51): seçilen renk + ölçünün varyantından, sunucunun verdiği kimlikler kaleme yazılır
            // (ek alanında gider; sunucu doğrular). Kimlik yoksa alan hiç oluşmaz, sunucu belirsizlik yoksa kendisi doldurur.
            ...(() => { const kb = kimlikVaryantBul(seciliUrun.id, kRenk, x.beden); const kim = kb && kb.aktif && kb.renkAktif !== false && kb.olcuAktif !== false ? { renkId: kb.renkId, olcuId: kb.olcuId } : fisKesVaryantKimligi(seciliUrun, { renk: kRenk, beden: x.beden }); return { ...(kim.renkId ? { renkId: kim.renkId } : {}), ...(kim.olcuId ? { olcuId: kim.olcuId } : {}) }; })(),
            // KDV oranı satırla birlikte yazılır (v1.502.0); eklendikten sonra değişmez.
            ...(kdvAktif ? { kdvOrani: kKdvDeger } : {}),
            // Kutu tercihi kaleme yazılır. Boşsa alan hiç oluşmaz; "seçildi ama rengi yok" gibi
            // yanıltıcı bir durum kalmasın.
            // urunId tutulmaz: hangi ambalaj ürünü olduğu reçeteden gelir, burada yalnızca renk sapması saklanır.
            ambalaj: ambalajSecimdenTercih(kAmbalajRenk, kAmbalajSecenekleri),
            // Boşsa alan hiç yazılmıyor (eski kayıtlarla aynı biçim).
            ...(notlar.length ? { notlar } : {}),
          },
        ];
      }
    });
    setKalemler(sonrakiKalemler);
    setKUrunId(""); setKRenk(""); setKMiktarlar({}); setKFiyat(""); setKFiyatElle(false); setKNotlar([]); setKNotTaslak(null); setKNotAnahtar((x) => x + 1);
    setKAmbalajRenk("");
    // Kullanıcıya AÇIKÇA geri bildirim: eğer birleştirme olduysa bunu belirtiyoruz — böylece "hiçbir şey
    // olmadı" sanıp tekrar tıklama isteği duyulmaz, tam tersi netlik sağlanır.
    if (birlestirilenSayisi > 0 && eklenenSayisi > 0) {
      showToast(`${eklenenSayisi} yeni kalem eklendi, ${birlestirilenSayisi} kalem var olan satırla birleştirildi`);
    } else if (birlestirilenSayisi > 0) {
      showToast(`${birlestirilenSayisi} kalem, var olan satır(lar)la birleştirildi (miktar arttırıldı)`);
    } else {
      showToast(`${eklenenSayisi} kalem eklendi`);
    }
  }

  // Kilitli kalem (düzenlemede planlanmış/teslim alınmış olan) formda da silinemez, değişmez —
  // arayüz kutuyu hiç çizmiyor, bu kapı da ikinci güvence.
  function kalemSil(id) {
    const k = kalemler.find((x) => x.id === id);
    if (k && kalemKilitSebebi(k)) return showToast(kalemKilitSebebi(k));
    setKalemler((onceki) => onceki.filter((x) => x.id !== id));
  }

  // Bir kalemin miktarını ya da birim fiyatını, satırı silip yeniden eklemeye gerek kalmadan
  // doğrudan yerinde günceller. `id` tek kimlik ya da kimlik dizisi (satırın bütün bedenleri).
  //
  // FONKSİYONLU GÜNCELLEME ŞART (v1.513.0 — kullanıcı ekran görüntüsü: alış siparişinde fiyat 550 yazıldı,
  // sonuç "0–550 ₺", toplam 550). Satır fiyatı bedenlere `forEach(kalemDuzenle)` ile dağıtılıyordu ve her
  // çağrı AYNI çizimin `kalemler` fotoğrafından kuruyordu: her yazma bir öncekini ezdi, yalnız SON beden
  // fiyatı aldı. Satır sonra "farklı" görünüp fiyat kutusu da kayboluyordu (düzeltmenin yolu kalmıyordu).
  // Fiş formunda (255) aynı fonksiyon baştan fonksiyonluydu; hata yalnız sipariş formundaydı.
  // SİLİNEN BEDENİ SATIRA GERİ EKLE (v1.614.0). Satırın (aynı ürün + renk) ilk kalemi şablon: fiyat, para birimi,
  // KDV, kutu ve notlar ondan; satırda bedenler farklı fiyattaysa o ölçünün fiyat kuralı yoksa ilk kalemin fiyatı.
  // Aynı ürün+renk+beden zaten varsa (başka satırda) miktarı artırılır — kalemEkle ile aynı birleştirme kuralı.
  function bedenGeriEkle(g, beden, miktar) {
    const ilk = (g.kalemler || [])[0];
    if (!ilk) return;
    setKalemler((onceki) => {
      const i = onceki.findIndex((k) => k.urunId === ilk.urunId && k.renk === ilk.renk && k.beden === beden && !kalemKilitSebebi(k));
      if (i >= 0) return onceki.map((k, j) => (j === i ? { ...k, miktar: (k.miktar || 0) + miktar } : k));
      const { id, beden: _b, miktar: _m, karsilanan, planlama, stk2: ilkStk2, ...sablon } = ilk;
      // Yeni stok modeli kimliği ölçüye özgüdür: şablonun (başka ölçünün) varyant kimliği KOPYALANMAZ. Bu ölçünün varyantı kimlik deposundan
      // çözülürse (045, açık seçim kuralıyla) birim aynı kalarak yeni kimlik yazılır, renk / ölçü kimliği de ona göre; çözülemezse kimliksiz.
      let ek = {};
      if (ilkStk2) {
        const kb = kimlikVaryantBul(ilk.urunId, ilk.renk, beden);
        if (kb && kb.varyantId) ek = { stk2: { varyant_id: kb.varyantId, birim_id: ilkStk2.birim_id }, renkId: kb.renkId || undefined, olcuId: kb.olcuId || undefined };
        else ek = { renkId: undefined, olcuId: undefined };
      }
      return [...onceki, { ...sablon, ...ek, id: uid("kalem"), beden, miktar }];
    });
  }

  function kalemDuzenle(id, alan, deger) {
    const idler = new Set(Array.isArray(id) ? id : [id]);
    setKalemler((onceki) => onceki.map((k) => (idler.has(k.id) && !kalemKilitSebebi(k) ? { ...k, [alan]: deger } : k)));
  }

  // Sesli komuttan (Claude API ile ayrıştırılmış) dönen bilgiyi forma işler. Hiçbir şeyi otomatik
  // kaydetmez — sadece formu doldurur, kullanıcı gözden geçirip "Kalemler'e Ekle" / "Siparişi Kaydet" der.

  // ---- KAYDEDİLMİŞ SİPARİŞİ DÜZENLEME — YENİ SİPARİŞ FORMUYLA (25 Eylül) ----------------------
  //
  // Kullanıcı: "Siparişte düzenleme düzgün çalışmıyor, düzenle deyince arkada yeni sipariş girişi
  // gibi çalışıyor ve üstteki ekranı kapatman gerekiyor. Yeni sipariş gibi hareket edecek ama altta
  // girilenler gösterecek ve girilenler de düzenlenebilir olacak: renk, adet, stok gibi
  // değiştirilebilir (planlananlar değişemez)."
  //
  // Eskiden iki ayrı yol vardı: kartın içinde başlık kutuları (✎) ve formu kartın ARKASINDA açan
  // "kalem ekle". Şimdi tek yol: form siparişin başlığı ve kalemleriyle dolu açılıyor, tam ekran
  // kartın ÖNÜNDE duruyor; kaydedince sipariş yerinde güncelleniyor.
  //
  // KİLİT KURALI DEĞİŞMEDİ (`kalemKilitSebebi`): planlanmış ya da teslim alınmış kalem formda
  // görünür ama değiştirilemez/silinemez. Kaydederken de kilitli kalem ASIL kayıttan alınıyor —
  // ekranda bir şekilde değişmiş olsa bile karşı kaydı (üretim, alış, fiş) yalancı çıkaramaz.
  function siparisDuzenlemeyiBaslat(siparisId) {
    const siparis = siparisler.find((s) => s.id === siparisId);
    if (!siparis) return;
    resetForm();
    duzenlemeKaynagiRef.current = siparisler.find((x) => x.id === siparisId) || null;
    setDuzenlenenId(siparisId);
    setTip(siparis.tip);
    {
      // Kayıtlı para tipi; eski siparişte yoksa ilk kalemin, o da yoksa carinin para birimi.
      const kc = (cariler || []).find((x) => x.id === siparis.cariId);
      const pb = siparis.paraBirimi || ((siparis.kalemler || [])[0] || {}).paraBirimi || (kc && kc.paraBirimi) || "TRY";
      duzenlemePbRef.current = (siparis.cariId || "") !== cariId ? pb : null;   // cari değişecekse etki bunu kullansın
      setSiparisPB(pb); setKParaBirimi(pb);
    }
    setCariId(siparis.cariId || "");
    setTarih(siparis.tarih || bugunYerel());
    setTeslimTarihi(siparis.teslimTarihi || "");
    setGecerlilikTarihi(siparis.gecerlilikTarihi || "");
    setNot(siparis.not || "");
    setMusteriKodu(siparis.musteriKodu || "");
    setBelgeNo(siparis.belgeNo || ""); setSezon(siparis.sezon || "");
    setSiparisDefter(siparis.defterTercihi || "Genel");
    setKayitParaBirimi(siparis.kayitParaBirimi || null);
    setKayitKurlari(siparis.kayitKurlari || {});
    setKalemler((siparis.kalemler || []).map((k) => ({ ...k })));
    setShowForm(true);
  }

  function duzenlemedenCik() {
    setDuzenlenenId(null);
    resetForm();
    setShowForm(false);
  }

  function siparisDuzenlemeKaydet() {
    const siparis = siparisler.find((s) => s.id === duzenlenenId);
    if (!siparis) { duzenlemedenCik(); return showToast("Düzenlenen sipariş bulunamadı — silinmiş olabilir"); }
    if (duzenlemeKaynagiRef.current && duzenlemeKaynagiRef.current !== siparis
      && !window.confirm("Bu sipariş siz düzenlerken başka yerden (başka cihaz ya da pencere) değişti. Formdaki hâl o değişikliğin üstüne yazılsın mı?")) return;
    if (!cariId) return showToast(tip === "Satış" ? "Müşteri seçin" : "Tedarikçi seçin");
    // CARİ, TESLİMAT YAPILMIŞSA DEĞİŞMEZ: fişler o cariye kesildi; değiştirmek ekstre ile siparişi
    // birbirinden koparırdı.
    const teslimVar = (siparis.kalemler || []).some((k) => (k.karsilanan || 0) > 0);
    if (teslimVar && cariId !== siparis.cariId) return showToast("Bu siparişten teslimat/fiş yapılmış — cari değiştirilemez");

    const asillar = siparis.kalemler || [];
    // KAPALI SİPARİŞE YENİ KALEM YOK (eski "kalem ekle" kuralı korunuyor): kapanmış bir işi yeni
    // kalemle sessizce yeniden açmak olurdu. Var olan kalemlerin düzeltilmesi serbest.
    const yeniKalemVar = kalemler.some((k) => !asillar.some((a) => a.id === k.id));
    if (yeniKalemVar && (siparis.durum === "Tamamlandı" || siparis.durum === "İptal")) {
      return showToast(`Sipariş "${siparis.durum}" durumunda — yeni kalem eklenemez`);
    }
    const kilitliAsil = asillar.filter((k) => kalemKilitSebebi(k));
    const kilitliIdler = new Set(kilitliAsil.map((k) => k.id));
    const serbest = kalemler.filter((k) => !kilitliIdler.has(k.id));
    if (kilitliAsil.length + serbest.length === 0) return showToast("En az 1 kalem olmalı — siparişi kaldırmak için Sil'i kullanın");
    for (const k of serbest) {
      if (!(k.miktar > 0)) return showToast(`${olcuMetni([k.urunAd, k.renk, k.beden])}: miktar sıfır olamaz`);
      const urun = (stok || []).find((u) => u.id === k.urunId);
      // Yalnız BOŞ renk engelleniyor (ürün değişince renk boşalıyor). Kayıtlı ama üründen sonradan
      // kalkmış bir renk engellenmiyor: dokunulmamış eski bir satır yüzünden sipariş kaydedilemez
      // olmamalı; seçicide "(listede yok)" olarak görünüyor.
      if (urunRenkleri(urun).length > 0 && !k.renk) return showToast(`${k.urunAd}: renk seçin`);
    }
    // Form siparişin kopyasıyla açıldığı için sıra korunuyor. Kilitli kalem ASIL kayıttan alınıyor;
    // formdan bir şekilde düşmüşse de sona geri ekleniyor — kilitli kalem bu yoldan silinemez.
    // NOTLAR istisna (v1.476.0): kilitli kalemin miktarı/fiyatı asıldan, NOTU formdan — notlar
    // üretimde canlı okunuyor, planlanmış işe not eklemek bu yüzden serbest (`grupNotDegistir`).
    const sonKalemler = kalemler.map((k) => {
      if (!kilitliIdler.has(k.id)) return kalemKimligiYenile(k, stok);   // ürün / renk / ölçü değişmiş olabilir: kimlik yeniden çözülür
      const asil = asillar.find((a) => a.id === k.id);
      const notlar = kalemNotlari(k);
      return { ...asil, notlar: notlar.length ? notlar : undefined, aciklama: undefined };
    });
    kilitliAsil.forEach((k) => { if (!kalemler.some((x) => x.id === k.id)) sonKalemler.push(k); });

    const guncelAlanlar = {
      cariId, tarih, teslimTarihi, not: not.trim(), musteriKodu: musteriKodu.trim(),
      belgeNo: belgeNo.trim() || undefined, sezon: sezon.trim() || undefined,
      defterTercihi: siparisDefter, kayitParaBirimi, kayitKurlari, paraBirimi: siparisPB,
      kalemler: sonKalemler,
    };
    // TEKLİF KİPİ: kayıt sarmalayıcıya (326) gider; sipariş listesine dokunulmaz.
    if (teklifKipi) { if (onTeklifKaydet) onTeklifKaydet({ ...siparis, ...guncelAlanlar, gecerlilikTarihi }, siparis.id); duzenlemedenCik(); return; }
    const yazim = onSave(siparisler.map((s) => (s.id !== siparis.id ? s : { ...s, ...guncelAlanlar })));
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960; yeni sipariş kaydıyla aynı kural).
    Promise.resolve(yazim).then((r) => showToast(yazimSonucIletisi(r, `${siparis.siparisNo} güncellendi`, `Sipariş ${siparis.siparisNo} değişikliği`)),
      () => showToast(`Sipariş ${siparis.siparisNo} değişikliği SUNUCUYA KAYDEDİLMEDİ`));
    duzenlemedenCik();
  }

  // Ürünün seçilebilir renkleri (varyantlardan). Renksiz ürünlerde boş liste döner.
  function urunRenkleri(urun) {
    return Array.from(new Set(((urun && urun.variants) || []).map((v) => v.renk).filter(Boolean)));
  }

  // FORMDAKİ BİR SATIRI (ürün+renk grubu) DEĞİŞTİRME — ürün ya da renk. Yalnız kilitsiz kalemlere
  // uygulanıyor. Değişiklikten sonra aynı ürün+renk+ölçüye düşen kilitsiz kalemler TEK SATIRDA
  // birleşiyor (miktarlar toplanıyor): aynı hücrede iki kalem dururken biri ekranda görünmezdi.
  function grupDegistir(grupKalemIdleri, degisiklik) {
    const idler = new Set(grupKalemIdleri);
    // Ürün / renk / ölçü değişince kalemin yeni model kimliği (stk2) ARTIK o seçimi anlatmaz: kaldırılır (kalem kabulde açık doğrulamaya
    // düşer). Yanlış kimliği taşımaktansa kimliksiz kalmak güvenli: sunucu kimliksiz kalemi adla eşlemez.
    const kimlikBozar = ["urunId", "renk", "beden"].some((a) => a in degisiklik);
    let kimlikKalkti = 0;
    const degismis = kalemler.map((k) => {
      if (!idler.has(k.id) || kalemKilitSebebi(k)) return k;
      if (kimlikBozar && k.stk2) { kimlikKalkti++; const { stk2: _s, ...kalan } = k; return { ...kalan, ...degisiklik }; }
      return { ...k, ...degisiklik };
    });
    if (kimlikKalkti) showToast(`${kimlikKalkti} kalemin yeni stok modeli kimliği kaldırıldı (ürün/renk değişti) — kabulde doğrulama istenecek; kimlikli olsun isterseniz satırı silip yeniden ekleyin`);
    const sonuc = [];
    degismis.forEach((k) => {
      if (kalemKilitSebebi(k)) { sonuc.push(k); return; }
      const i = sonuc.findIndex((x) => !kalemKilitSebebi(x) && x.urunId === k.urunId && x.renk === k.renk && x.beden === k.beden);
      if (i >= 0) sonuc[i] = { ...sonuc[i], miktar: sonuc[i].miktar + k.miktar };
      else sonuc.push(k);
    });
    if (sonuc.length < degismis.length) showToast("Aynı ürün/renk/ölçüdeki satırlar birleştirildi (miktarlar toplandı)");
    setKalemler(sonuc);
  }

  // NOTLAR KİLİTLİ SATIRDA DA DEĞİŞİR (v1.476.0): planlanmış kalemin miktarı/fiyatı donuk, ama nota
  // üretim sürerken de ihtiyaç doğuyor ("temizlemede her tek poşete") — üretim notu siparişten canlı
  // okuduğu için buraya yazılan hemen atölyeye düşer. Birleştirme yok: yalnız not alanı değişiyor.
  function grupNotDegistir(grupKalemIdleri, notlar) {
    const idler = new Set(grupKalemIdleri);
    setKalemler((onceki) => onceki.map((k) => (idler.has(k.id) ? { ...k, notlar: notlar.length ? notlar : undefined, aciklama: undefined } : k)));
  }
  // Notun proses seçenekleri — üretim emrinin kuracağı sırayla: ürünün o rengi için reçetedeki
  // prosesler, her birinin ardına ürün kartında bağlı ARA proses ("Temizleme" gibi, üretimde ayrı
  // satır olur). Sonra tanımlı diğer prosesler: reçete sonradan genişleyebilir, not kaybolmasın.
  function notProsesleri(urun, renk) {
    const sira = {};
    (tanimlarProsesler || []).forEach((p, i) => { sira[p.ad] = p.sira != null ? p.sira : 100 + i; });
    const recetedekiler = [...new Set(((urun && urun.recete) || []).filter((r) => r.proses && (!renk || r.mamulRenk === renk)).map((r) => r.proses))]
      .sort((a, b) => (sira[a] ?? 999) - (sira[b] ?? 999));
    const liste = [];
    recetedekiler.forEach((p) => {
      liste.push(p);
      araProsesIdleri(urun, p).forEach((araId) => {   // v1.477.0: birden çok ara proses
        const ara = (tanimlarAraProsesler || []).find((x) => x.id === araId);
        if (ara && !liste.includes(ara.ad)) liste.push(ara.ad);
      });
    });
    (tanimlarProsesler || []).map((p) => p.ad).sort((a, b) => (sira[a] ?? 999) - (sira[b] ?? 999))
      .forEach((p) => { if (!liste.includes(p)) liste.push(p); });
    return liste;
  }

  function grupUrunDegistir(grupKalemIdleri, urunId) {
    const urun = urunUygun.find((u) => u.id === urunId);
    if (!urun) return;
    const ilk = kalemler.find((k) => k.id === grupKalemIdleri[0]);
    // Renk yeni üründe de varsa korunuyor; yoksa boşalıyor ve satır "renk seçin" diye işaretleniyor.
    // Başka bir renge sessizce atamak, yanlış rengin siparişe girmesi demekti.
    const renk = ilk && urunRenkleri(urun).includes(ilk.renk) ? ilk.renk : "";
    // Kutu (ambalaj) tercihi ürüne özgü; ürün değişince geçersiz.
    grupDegistir(grupKalemIdleri, { urunId: urun.id, urunAd: urun.ad, birim: urun.birim, renk, ambalaj: null });
  }

  // SİTE TALEBİNİ FORMA DÖK (v1.646.0). Talep doğrudan sipariş olmaz (kullanıcı kararı): form doldurulup açılır, kullanıcı
  // kontrol edip "Kaydet"e basar. Ürün/renk ERP'de bulunamayan satır ALINMAZ ve söylenir — sessizce yanlış ürün
  // yazmaktansa eksik dökülür. Fiyat talebinkidir (sunucu müşterinin fiyatını bulmuştu); formda değiştirilebilir.
  function siteTalebiniAc(t, secenek = {}) {
    // İNDİRİM + ÖDEME (v1.652.0): indirim % satır fiyatlarına uygulanır (fiyatsız satır 0 gelir — formda girilir);
    // müşterinin seçtiği ödeme şekli siparişin notuna ve `siteOdeme` alanına yazılır.
    const indirim = Number(secenek.indirim) || 0;
    const od = t.odeme || null;
    const atlanan = [];
    const yeniKalemler = (t.kalemler || []).flatMap((k) => {
      const u = (stok || []).find((x) => x.id === k.urunId);
      if (!u || !(u.variants || []).some((v) => v.renk === k.renk && v.beden === k.beden)) { atlanan.push(`${k.urunAd} ${k.renk} ${k.beden}`); return []; }
      return [{ id: uid("kalem"), urunId: u.id, urunAd: u.ad, birim: u.birim || "çift", renk: k.renk, beden: k.beden,
        miktar: Number(k.miktar) || 0, ...fiyatAlani(Math.round((Number(k.birimFiyat) || 0) * (1 - indirim / 100) * 100) / 100, "Satış"), paraBirimi: k.paraBirimi || "TRY",
        ...(kdvAktif ? { kdvOrani: urunKdvOrani(u, firmaBilgileri) } : {}), ambalaj: null }];
    }).filter((k) => k.miktar > 0);
    if (!yeniKalemler.length) return showToast("Talepteki ürünler stokta bulunamadı");
    resetForm();
    setSiparisSekme("satis"); setTip("Satış"); setDuzenlenenId(null);
    setCariId(t.cari_id); setKalemler(yeniKalemler); setSiteTalepId(t.id);
    setNot(["Web sitesinden", od ? `Ödeme: ${od.tip}${od.vadeGun ? `, ${od.vadeGun} gün vade` : ""}` : "", indirim ? `İndirim %${indirim}` : "", t.not_metni].filter(Boolean).join(" — "));
    setShowForm(true);
    setTimeout(() => { const el = typeof document !== "undefined" ? document.getElementById("siparis-yeni-form") : null; if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
    const fiyatsiz = yeniKalemler.filter((k) => !(k.birimFiyat > 0)).length;
    showToast([atlanan.length ? `Forma döküldü — bulunamayan satır: ${atlanan.join(", ")}` : "Talep forma döküldü; kontrol edip kaydedin",
      fiyatsiz ? `${fiyatsiz} satırın fiyatı yok, girin` : ""].filter(Boolean).join(" · "));
  }

  function siparisKaydet() {
    if (!cariId) return showToast(tip === "Satış" ? "Müşteri seçin" : "Tedarikçi seçin");
    if (kalemler.length === 0) return showToast("En az 1 kalem ekleyin");
    const siparis = {
      id: uid("sip"),
      siparisNo: sonrakiSiparisNo(siparisler, tip === "Satış" ? "SAT-" : "ALS-", cop),
      tip, cariId, tarih, teslimTarihi, not: not.trim(),
      musteriKodu: musteriKodu.trim(),
      ...(belgeNo.trim() ? { belgeNo: belgeNo.trim() } : {}), ...(sezon.trim() ? { sezon: sezon.trim() } : {}),
      kayitParaBirimi, kayitKurlari, paraBirimi: siparisPB,
      durum: "Bekliyor", kalemler,
      defterTercihi: siparisDefter,
      olusturuldu: new Date().toISOString(),
      ...(siteTalepId ? { siteTalepId } : {}),
    };
    // TEKLİF KİPİ: aynı kayıt nesnesi (kalemler, not, defter, para birimi…) + geçerlilik, sarmalayıcıya (326).
    if (teklifKipi) { if (onTeklifKaydet) onTeklifKaydet({ ...siparis, gecerlilikTarihi }, null); resetForm(); setShowForm(false); return; }
    const yazim = onSave([siparis, ...siparisler]);
    resetForm();
    setShowForm(false);
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960): ölçümde sunucu 403 ile reddettiği hâlde "Sipariş oluşturuldu" yazıyordu. Sipariş yerelde
    // korunur (Jut: bekleyen kayıt defteri) ama listede "sunucuya kaydedilmedi" işaretiyle durur (KaydedilmediIsareti, 040).
    Promise.resolve(yazim).then((r) => showToast(yazimSonucIletisi(r, "Sipariş oluşturuldu", `Sipariş ${siparis.siparisNo}`)),
      () => showToast(`Sipariş ${siparis.siparisNo} SUNUCUYA KAYDEDİLMEDİ`));
  }

  // ELLE DURUM GÜNCELLEME KALDIRILDI (7 Eylül). Durum siparişin HAREKETLERİNDEN hesaplanıyor;
  // elle seçim onunla çelişebiliyordu: kullanıcı "Tamamlandı" seçse de teslim edilmemiş kalem
  // duruyorsa liste onu bekleyen sayıyordu. İki kaynak varsa biri yalan söyler.

  // Bir siparişin "kayıt para birimi"ni (fişin genel toplamının hangi para biriminde takip edileceğini)
  // ve kullanılan kurları KALICI olarak siparişe kaydeder — ürün satırlarının kendi fiyatı/para birimi
  // DEĞİŞMEZ, sadece bu üst düzey tercih saklanır. Bu tercih, siparişin başlığındaki toplam gösteriminde
  // VE gerçekleştirilip cariye borç/alacak işlenirken KULLANILIR — yani sipariş bir kez bu para birimine
  // ayarlandıktan sonra, sonraki tüm aşamalarda (teslimat, cari hareketi) aynı para birimiyle devam eder.
  function siparisKayitParaGuncelle(siparisId, kayitParaBirimi, kayitKurlari) {
    onSave(siparisler.map((s) => (s.id === siparisId ? { ...s, kayitParaBirimi, kayitKurlari } : s)));
  }

  // "Kalemlere Ekle" butonuna ard arda basılması gibi durumlarda oluşmuş, AYNI ürün+renk+beden'e sahip
  // ve HÂLÂ PLANLANMAMIŞ (bekleyen) tekrar eden kalemleri tek bir satırda birleştirir — miktarları
  // toplar. Planlanmış/işlenmiş kalemlere KESİNLİKLE dokunmaz (bekleyenKalemleriBirlestir zaten sadece
  // planlama=null olanları birleştirir).
  function siparisKalemleriniBirlestir(siparisId) {
    const siparis = siparisler.find((s) => s.id === siparisId);
    if (!siparis) return;
    const oncekiSayi = siparis.kalemler.length;
    const birlesmis = bekleyenKalemleriBirlestir(siparis.kalemler);
    if (birlesmis.length === oncekiSayi) return showToast("Birleştirilecek tekrar eden kalem bulunamadı");
    onSave(siparisler.map((s) => (s.id === siparisId ? { ...s, kalemler: birlesmis } : s)));
    showToast(`${oncekiSayi - birlesmis.length} tekrar eden kalem birleştirildi`);
  }

  // ---- KAYDEDİLMİŞ SİPARİŞİ DÜZENLEME ---------------------------------------------------------
  //
  // Kullanıcı (6 Eylül): "Kaydedilmiş siparişi düzenlemek yok, düzenleme ekleyelim."
  //
  // Kalem SİLME zaten vardı ve iki kapısı vardı (planlanmış / karşılanmış). Düzenleme AYNI
  // kapılardan geçiyor — ayrı bir kural seti yazmak, birinin diğerinden gevşek kalması demekti.
  //
  // NEDEN BU KADAR SIKI: sipariş tek başına duran bir kayıt değil. Karşılanan miktar fişten
  // geliyor, planlama üretim/alış siparişine bağlı, hazır koliler siparişin kalanından düşülüyor.
  // Bunlardan biri varken kalemi değiştirmek, karşı taraftaki kaydı sessizce yalancı çıkarır.
  function kalemKilitSebebi(kalem) {
    if (!kalem) return "Kalem bulunamadı";
    if (kalem.planlama) return "Bu kalem planlanmış — önce planlamayı temizleyin";
    if ((kalem.karsilanan || 0) > 0) return "Bu kalem için teslimat/üretim girilmiş — düzenlenemez";
    return "";
  }

  // SİPARİŞ SİL / İPTAL ET (v1.512.0). Karar ve işin tamamı App'te (`siparisKapat`, 087): işlem görmüş sipariş
  // İPTAL edilir — fişler bağımsız kalır, alış/üretim devam eder, ayrılan serbest stoğa düşer; işlem görmemiş
  // (ya da zaten iptal) sipariş silinip çöpe gider. Burada ayrı bir yol yok: iki yol vardı ve biri (doğrudan
  // silme) fişleri yetim bırakıyor, öteki (zincir) fişleri siliyordu — ikisi de kullanıcının kuralına aykırıydı.
  // "Önce bağlı alışı silin" engeli de kalktı: kurala göre alış devam eder, yalnız bağı kopar.
  // (Başlık yuvası — Kaydet/Vazgeç modül başlığına portal ile çiziliyordu, v1.520.0 — v1.625.0'da kalktı: düğmeler
  // formun üstündeki mor KAYIT ŞERİDİnde, bkz. `KayitSeridi`.)

  function siparisSil(id) {
    if (!siparisler.some((s) => s.id === id)) return;
    onSiparisKapat(id);
  }

  const siparisSirala = (a, b) => new Date(b.tarih || 0) - new Date(a.tarih || 0) || new Date(b.olusturuldu || 0) - new Date(a.olusturuldu || 0);
  const satisListeTumu = siparisler.filter((s) => s.tip === "Satış").sort(siparisSirala);
  const alisListeTumu = siparisler.filter((s) => s.tip === "Alış").sort(siparisSirala);

  function siparisAramaEslesiyor(s) {
    const q = siparisArama.trim().toLocaleLowerCase("tr-TR");
    if (!q) return true;
    const cariAdi = (cariler.find((c) => c.id === s.cariId) || {}).unvan || "";
    const parcalar = [
      s.siparisNo || "",
      s.musteriKodu || "",
      s.belgeNo || "", s.sezon || "",
      cariAdi,
      s.not || "",
      ...s.kalemler.flatMap((k) => [k.urunAd, k.renk, k.beden]),
    ];
    return parcalar.join(" ").toLocaleLowerCase("tr-TR").includes(q);
  }

  function siparisKolonEslesiyor(s) {
    const esle = (metin, aranan) =>
      String(metin || "").toLocaleLowerCase("tr-TR").includes(aranan.toLocaleLowerCase("tr-TR"));
    if (siparisKolonFiltre.no.trim() && !esle(s.siparisNo, siparisKolonFiltre.no.trim()) && !esle(s.musteriKodu, siparisKolonFiltre.no.trim())) return false;
    if (siparisKolonFiltre.belge.trim() && !esle(s.belgeNo, siparisKolonFiltre.belge.trim())) return false;
    if (siparisKolonFiltre.sezon && (s.sezon || "") !== siparisKolonFiltre.sezon) return false;
    if (siparisKolonFiltre.cari.trim()) {
      const cariAdi = (cariler.find((c) => c.id === s.cariId) || {}).unvan || "";
      if (!esle(cariAdi, siparisKolonFiltre.cari.trim())) return false;
    }
    if (siparisKolonFiltre.tarih.trim()) {
      // Sipariş tarihi ve teslim tarihi birlikte taranır — kullanıcı hangi tarihi aradığını
      // önceden seçmek zorunda kalmasın.
      // "16.10" / "16.10.2026" (ekrandaki biçim) kayıttaki "2026-10-16" ile eşlensin (245 raporTarihGirdisi, v1.688.10).
      const tq = raporTarihGirdisi(siparisKolonFiltre.tarih.trim());
      if (!esle(s.tarih, tq) && !esle(s.teslimTarihi, tq)) return false;
    }
    return true;
  }

  const terminTutar = (s) => { if (!terminFiltre) return true; const t = siparisTermin(s); return !!t && (terminFiltre === "gecikti" ? t.durum === "gecikti" : t.durum !== "ileri"); };
  const satisListe = satisListeTumu.filter((s) => (terminFiltre || durumFiltre === "Tümü" || s.durum === durumFiltre) && terminTutar(s) && siparisAramaEslesiyor(s) && siparisKolonEslesiyor(s));
  const alisListe = alisListeTumu.filter((s) => (terminFiltre || durumFiltre === "Tümü" || s.durum === durumFiltre) && terminTutar(s) && siparisAramaEslesiyor(s) && siparisKolonEslesiyor(s));


  // Model rengi pozisyonlarında seçilebilecek MAMUL renkleri. Kombinasyon etiketleri havuza girmez
  // (iç içe kombinasyon oluşmasın), hammadde renkleri de girmez (ayrı liste).
  // TEK RENK HAVUZU (9g): pozisyonlarda bütün stok renkleri seçilebilir; kombinasyon etiketleri hariç.
  const mamulRenkSecenekleri = (tanimlarRenkler || []).filter(
    (r) => !/^\d+\s*-\s*/.test(String(r.ad || ""))
  );

  // Panelden yeni mamul rengi oluşturur ve o pozisyona atar.
  // Renk Tanımlar'a "Mamul" tipiyle kaydedilir; bir daha her ürün için yeniden yazılması gerekmez.
  //
  // Kayıt eşzamanlı DEĞİL: onYeniRenkKaydet state'i günceller ve yeni kimlik ancak bir sonraki
  // render'da listeye düşer. Bu yüzden ad "bekleyen" olarak saklanır; aşağıdaki efekt, renk listede
  // belirdiği anda kimliği bulup pozisyona atar. Kimliği burada tahmin etmeye çalışmak, yanlış
  // renge bağlanma riski taşırdı.
  function yeniMamulRengiOlustur(poz) {
    const ad = yrYeniAd.trim();
    if (!ad) { showToast("Renk adı girin"); return; }
    if (!onYeniRenkKaydet) return;
    onYeniRenkKaydet(ad, "Hammadde", undefined);
    setYrBekleyenAdlar((onceki) => ({ ...onceki, [poz]: ad }));
    setYrYeniPozisyon(null);
    setYrYeniAd("");
  }

  useEffect(() => {
    const bekleyenler = Object.entries(yrBekleyenAdlar);
    if (bekleyenler.length === 0) return;
    const cozulen = {};
    const kalan = {};
    bekleyenler.forEach(([poz, ad]) => {
      // Tek renk havuzu (9g): tip filtresi yok — bütün renkler aynı listede.
      const bulunan = (tanimlarRenkler || []).find(
        (r) => !kombinasyonEtiketiFormatindaMi(r.ad) &&
          String(r.ad || "").toLocaleLowerCase("tr-TR") === ad.toLocaleLowerCase("tr-TR")
      );
      if (bulunan) cozulen[poz] = bulunan.id;
      else kalan[poz] = ad;
    });
    if (Object.keys(cozulen).length === 0) return;
    setYrPozisyonlar((onceki) => ({ ...onceki, ...cozulen }));
    setYrPozisyonYazi({});
    setYrBekleyenAdlar(kalan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tanimlarRenkler, yrBekleyenAdlar]);


  return (
    <div>
      {/* Sonucu belirsiz satın alma isteği (B-1c, 1.744.951; 335 `SatinalmaBelirsizSerit`): sayfa yenilense de burada görünür. */}
      {supabaseAcikMi() && <SatinalmaBelirsizSerit onPlanlaSatinAlma={onPlanlaSatinAlma} />}
      {/* Sonucu belirsiz D1 üretim planı isteği (1.744.953; 335 `UretimPlanBelirsizSerit`): sayfa yenilense de burada görünür. */}
      {supabaseAcikMi() && <UretimPlanBelirsizSerit onPlanlaUretim={onPlanlaUretim} />}
      {/* ---- TAM EKRAN SİPARİŞ ----
          Listedeki önizleme salt-okunurdur; düzenleme, teslim alma ve tedarik planlama BURADA
          yapılır. Pencere yöneticisinin sekme şeridiyle uyumlu çalışır: küçültülünce sekmede kalır,
          tıklanınca geri açılır. */}
      {(acikSiparisPencereleri || [])
        .filter((pn) => ((pn.veri && pn.veri.sahipTip) || null) === (sabitTip || null))
        .map((pn) => {
        const tamEkranSiparisId = pn.kayitId;
        const tamEkranSiparis = siparisler.find((x) => x.id === tamEkranSiparisId);
        if (!tamEkranSiparis) return null;
        // Etkin olmayan kart KURULU KALIYOR, yalnız gizli: içindeki yarım girişler korunuyor.
        const gorunur = aktifPencereId === `siparis-${tamEkranSiparisId}`;
        return (
        <div
          key={pn.id}
          data-siparis-karti={tamEkranSiparisId}
          style={{
            position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
            zIndex: 100, background: "rgba(34,27,20,.55)",
            display: gorunur ? "flex" : "none", alignItems: "stretch", justifyContent: "center", padding: 0,
          }}
          onClick={(e) => { if (e.target === e.currentTarget && onPencereKucult) onPencereKucult(); }}
        >
          <div style={{ background: "var(--erp-panel-2)", width: "100%", height: "100%", display: "flex", flexDirection: "column", minWidth: 0 }}>
            {/* Başlık şeridi, siparişin tipine göre renklenir: satış çini mavisi, alış taba.
                Müşteri adı buradaki EN BELİRGİN öğe — tam ekranda çalışırken "kimin siparişindeyim"
                sorusu sürekli sorulan bir soru ve önceki halde sipariş numarasıyla aynı ağırlıktaydı. */}
            <div
              style={{
                display: "flex", alignItems: "center", gap: 10, padding: "12px 16px",
                background: tamEkranSiparis.tip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)",
                color: "var(--erp-panel-2)", flexShrink: 0,
              }}
            >
              {tamEkranSiparis.tip === "Alış" ? <PackageCheck size={20} /> : <Truck size={20} />}
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0, lineHeight: 1.25 }}>
                {/* BELGE TÜRÜ — hangi tür kayda bakıldığını söyleyen üst başlık.
                    Müşteri adı tek başına, satış mı satın alma mı olduğunu söylemiyordu; renk ve ikon
                    ipucu veriyor ama okunabilir bir etiket kadar kesin değil. */}
                <span
                  className="mono"
                  style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", opacity: 0.75 }}
                >
                  {tamEkranSiparis.tip === "Alış" ? "Alış Siparişi" : "Satış Siparişi"}
                </span>
                <span style={{ fontSize: 18, fontWeight: 700, overflowWrap: "anywhere" }}>
                  {(cariler.find((c) => c.id === tamEkranSiparis.cariId) || {}).unvan || "—"}
                </span>
                <span className="mono" style={{ fontSize: 11, opacity: 0.85, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <span>{tamEkranSiparis.siparisNo}</span>
                  {tamEkranSiparis.musteriKodu && <span>#{tamEkranSiparis.musteriKodu}</span>}
                  {tamEkranSiparis.belgeNo && <span>Belge: {tamEkranSiparis.belgeNo}</span>}
                  {tamEkranSiparis.sezon && <span>Sezon: {tamEkranSiparis.sezon}</span>}
                  <span>{tamEkranSiparis.tarih}</span>
                </span>
              </span>
              <button
                className="btn-ghost"
                // Koyu zemin üzerinde ghost düğme okunmuyor; kendi renkleri veriliyor.
                style={{ marginLeft: "auto", padding: "6px 12px", fontSize: 12, background: "rgba(255,255,255,.14)", borderColor: "rgba(255,255,255,.35)", color: "var(--erp-panel-2)" }}
                onClick={() => onPencereKucult && onPencereKucult()}
                title="Küçült — sekme çubuğunda kalır"
              >
                <ChevronDown size={14} /> Küçült
              </button>
              <button
                className="btn-ghost"
                style={{ padding: "6px 12px", fontSize: 12, background: "rgba(255,255,255,.14)", borderColor: "rgba(255,255,255,.35)", color: "var(--erp-panel-2)" }}
                onClick={() => { onPencereKapat && onPencereKapat(`siparis-${tamEkranSiparisId}`); }}
              >
                <X size={14} /> Kapat
              </button>
            </div>
            <div style={{ padding: "12px 16px 16px", flex: 1, overflowY: "auto", minWidth: 0 }}>
              <SiparisCard
                mobilBolumAyari={mobilBolumAyari}
                showToast={showToast}
                siparis={tamEkranSiparis}
                koliler={koliler}
                cariler={cariler}
                stok={stok}
                stokRezervasyonlari={stokRezervasyonlari}
                tumSiparisler={siparisler}
                uretimSiparisleri={uretim}
                onSil={(id) => { siparisSil(id); onPencereKapat && onPencereKapat(`siparis-${id}`); }}
                onGerceklestir={onGerceklestir}
                onSatisFisiAc={onSatisFisiAc}
                onOdemeGir={onOdemeGir}
                muhasebe={muhasebe}
                onOdemeKaydet={onOdemeKaydet}
                onPlanlaUretim={onPlanlaUretim}
                onPlanlaSatinAlma={onPlanlaSatinAlma}
                baslangicAcik
                onSiparisGit={(hedefId) => tamEkranAc(hedefId, "Sipariş")}
                onGoToUretim={onGoToUretim}
                onPlanlamaTemizle={onPlanlamaTemizle}
                asortiler={asortiler}
                onAsortiOlustur={onAsortiOlustur}
                firmaBilgileri={firmaBilgileri}
                onPencereAc={onPencereAc}
                onDuzenle={siparisDuzenlemeyiBaslat}
                onFiseGitNo={onFiseGitNo}
                onCariGit={onGoToCari}
                onUruneGit={onUruneGit}
                kurlar={kurlar}
                onKayitParaGuncelle={siparisKayitParaGuncelle}
                onKalemleriBirlestir={siparisKalemleriniBirlestir}
              />
            </div>
          </div>
        </div>
        );
        })}


      {showForm && (
        // DÜZENLEMEDE FORM ÖNDE (25 Eylül): düzenleme tam ekran sipariş kartından başlıyor. Form
        // modülün normal yerinde açılınca kartın ARKASINDA kalıyordu ve kullanıcı kartı kapatmak
        // zorundaydı. Düzenlemede form, kartla aynı konumda ve onun üstünde (zIndex) çiziliyor;
        // kaydedince/vazgeçince kapanıyor ve kart güncel hâliyle yerinde duruyor.
        <div
          data-siparis-duzenleme={duzenlenenId || undefined}
          data-siparis-yeni-tam-ekran={duzenlenenId ? undefined : "1"}
          // YENİ SİPARİŞ DE TAM EKRAN (v1.688.10 — kullanıcı: "yeni sipariş girişi tam ekranda olsun"): liste ve süzgeçler
          // formun altında kalıyor, uzun siparişte form sayfanın ortasında sıkışıyordu. Düzenlemeyle aynı katman.
          style={showForm ? {
            position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
            zIndex: 110, background: "var(--erp-panel-2)", overflowY: "auto", padding: "0 0 16px",
          } : undefined}
        >
        {duzenlenenId && (() => {
          const hedef = siparisler.find((s) => s.id === duzenlenenId) || {};
          // Başlık şeridi tam ekran kartınkiyle aynı: kullanıcı hangi siparişte olduğunu ve
          // DÜZENLEMEDE olduğunu (yeni sipariş değil) ilk bakışta görmeli.
          return (
            <div style={{
              display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", marginBottom: 12,
              background: hedef.tip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)", color: "var(--erp-panel-2)",
              // Yapışkan DEĞİL (v1.625.0): kaydırınca üstte kalan, Kaydet'i taşıyan mor kayıt şeridi; ikisi aynı yere
              // yapışıp birbirini örtmesin.
            }}>
              <Pencil size={18} />
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0, lineHeight: 1.25 }}>
                <span className="mono" style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", opacity: 0.75 }}>
                  {teklifKipi ? "Teklif düzenleniyor" : (hedef.tip === "Alış" ? "Alış siparişi düzenleniyor" : "Satış siparişi düzenleniyor")}
                </span>
                <span style={{ fontSize: 17, fontWeight: 700, overflowWrap: "anywhere" }}>
                  {(cariler.find((c) => c.id === hedef.cariId) || {}).unvan || "—"}
                  <span className="mono" style={{ fontSize: 12, fontWeight: 500, marginLeft: 8, opacity: 0.85 }}>{hedef.siparisNo}</span>
                </span>
              </span>
              {/* Vazgeç mor kayıt şeridinde (v1.625.0), Kaydet'in yanında. */}
            </div>
          );
        })()}
        <div id="siparis-yeni-form" style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 16, marginBottom: 20, margin: duzenlenenId ? "0 16px" : "12px 16px" }}>
          {/* KAYDET / VAZGEÇ ÜSTTE (v1.519.0 — kullanıcı: "Satın almayı kaydet ile Ekle karışıyor, kaydet vazgeç
              butonlarını üste alalım standart gibi; not ve cari defteri de yukarıda olsun, bunları standart yapmak
              lazım"). Eskiden kalem girişinin hemen altındaydılar: yeşil "Ekle" ile koyu yeşil "Satın Almayı Kaydet"
              alt alta duruyor, kalem eklemek isteyen siparişi kaydediyordu. Fiş formunda kaydet başlıkta; burada da
              formun başında, kalem girişinden uzak. Düzenlemede Vazgeç turuncu başlıkta zaten var — burada yalnız Kaydet.
              DÜZENLEMEDE DÜĞMENİN ADI DEĞİŞİR: "Siparişi Kaydet"e basıp var olan siparişe eklendiğini fark etmek
              (ya da tersi) geri alınması zahmetli bir sürpriz olurdu. */}
          {/* MOR KAYIT ŞERİDİ (v1.625.0 — kullanıcı: "Sipariş düzenleyip kaydet tuşu mor şeride alalım", "Tüm kaydetler
              üst mor şeritte olsun"). Yeni siparişte de düzenlemede de Kaydet · Vazgeç formun en üstünde, kartlardaki mor
              şeritle aynı görünümde; kaydırınca üstte kalır (yapışkan). Önce yeni siparişte modül başlığına taşınıyor
              (v1.520.0), düzenlemede formun başında ayrı bir satırdı; Vazgeç ise mavi düzenleme başlığındaydı. */}
          {(() => {
            const hedef = duzenlenenId ? (siparisler.find((s) => s.id === duzenlenenId) || {}) : null;
            const kalemSayisi = kalemler.length;
            return (
              <KayitSeridi yapiskan veri="data-siparis-form-eylemler"
                ikon={duzenlenenId ? <Pencil size={15} color="#5B3F75" /> : (tip === "Alış" ? <PackageCheck size={15} color="#5B3F75" /> : <Truck size={15} color="#5B3F75" />)}
                baslik={duzenlenenId ? `${hedef.siparisNo} düzenleniyor` : (teklifKipi ? "Yeni Teklif" : (tip === "Alış" ? "Yeni Alış Siparişi" : "Yeni Satış Siparişi"))}
                ozet={<span className="mono" data-siparis-form-kalem-sayisi={kalemSayisi} style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{kalemSayisi} kalem</span>}>
                {duzenlenenId ? (
                  <button className="btn-primary btn-save" onClick={siparisDuzenlemeKaydet} data-siparis-duzenle-kaydet="1" style={{ padding: "6px 12px", fontSize: 13, whiteSpace: "nowrap" }}>
                    <Save size={14} /> Değişiklikleri Kaydet
                  </button>
                ) : (
                  <button className="btn-primary btn-save" onClick={siparisKaydet} data-siparis-kaydet="1" style={{ padding: "6px 12px", fontSize: 13, whiteSpace: "nowrap" }}>
                    <Save size={14} /> {teklifKipi ? "Teklifi Kaydet" : (tip === "Alış" ? "Satın Almayı Kaydet" : "Siparişi Kaydet")}
                  </button>
                )}
                <button className="btn-ghost" data-siparis-form-vazgec="1" style={{ padding: "6px 12px", fontSize: 13 }}
                  onClick={duzenlenenId ? duzenlemedenCik : () => { setShowForm(false); resetForm(); }}>
                  <X size={14} /> Vazgeç
                </button>
              </KayitSeridi>
            );
          })()}

          {/* TİP SEÇİCİ — YALNIZ SABİT TİP YOKKEN. Alış ve satış siparişleri AYRI ana sekmelere
              bölündüğünde (`sabitTip`) bu satır İKİNCİ bir seçim noktası oluyordu: kullanıcı
              "Alış Siparişi" sekmesinden girip formda "Satış"a basabiliyordu ve hangisinin
              geçerli olduğu belirsizdi. Kullanıcı (6 Eylül): "nereden girmiş isek o kalsın." */}
          <div style={{ display: sabitTip || duzenlenenId ? "none" : "flex", gap: 8, marginBottom: 12 }}>
            {[{ t: "Satış", Icon: Truck, renk: "var(--erp-info)" }, { t: "Alış", Icon: PackageCheck, renk: "var(--erp-brown)" }].map(({ t, Icon, renk }) => (
              <button
                key={t}
                type="button"
                onClick={() => { setTip(t); setCariId(""); setKUrunId(""); setKRenk(""); setKMiktarlar({}); }}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "7px 16px", borderRadius: "var(--erp-r-pill)", fontWeight: 700, fontSize: 13, cursor: "pointer",
                  border: `1.5px solid ${tip === t ? renk : "var(--erp-border)"}`,
                  background: tip === t ? alfaEkle(renk, "1A") : "#fff",
                  color: tip === t ? renk : "var(--erp-text)",
                }}
              >
                <Icon size={14} />
                {t} Siparişi
              </button>
            ))}
          </div>

          {/* EKRAN DÜZENİ (v1.522.0 — kullanıcı: "sürükle gibi yerini taşıyabileceğimiz, boyutlarını değiştirebileceğimiz").
              Form dört bloktan oluşuyor; "Düzen" düğmesiyle sıralanır, genişliği (Dar/Yarım/Tam) seçilir, gizlenir
              (387 `DuzenAlani`, kayıt tanimlar.ekranDuzenleri.siparisFormu — bütün cihazlar). Kaydet/Vazgeç başlıkta
              sabit; düzen onlara dokunmaz. Başlık ve kalemler gizlenemez (siparişin kendisi). */}
          <DuzenAlani ekran="siparisFormu" bloklar={[
            { id: "baslik", ad: "Sipariş bilgileri", gizlenemez: true, icerik: (<>
          {/* TELEFONDA TAŞMA (v1.622.0 — kullanıcı: "ekran kaymış"): sabit dört sütun dar ekranda sağa
              taşıyor, "Müşteri Sipariş Kodu" kesiliyordu. Artık sütunlar sığdığı kadar; sığmayan alt satıra iner,
              cari alanı ötekilerin iki katı pay alır (geniş ekranda eski 1.4/0.8 oranına yakın). Izgara değil esnek
              satır: tek sütuna düşen telefonda "span 2" ızgarayı yeniden taşırırdı. */}
          <div data-siparis-baslik-alanlari style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <div style={{ flex: "2 1 260px", minWidth: 0 }}>
            <Field label={tip === "Satış" ? "Müşteri" : "Tedarikçi"}>
              {/* Düzenlemede teslimat yapılmışsa CARİ KİLİTLİ: fişler o cariye kesildi. Sebep
                  yanında yazılı — kaydedince reddedilmek yerine baştan görünsün. */}
              {(() => {
                const cariKilitli = duzenlenenId && kalemler.some((k) => (k.karsilanan || 0) > 0);
                return (
                  <>
                    {/* ARAMALI (v1.620.0 — kullanıcı: "Müşteri seçerken filtreli olsun, cari arttıkça içinden çıkılmıyor"):
                        yazdıkça süzülür (ünvan / cari kodu / telefon). Seçili id `data-cari-id`de. */}
                    <CariSecici cariler={cariUygun} deger={cariId} onDegis={setCariId} disabled={cariKilitli} veriAdi="data-siparis-cari"
                      placeholder={tip === "Alış" ? "Tedarikçi ara: ünvan, kod, telefon…" : "Müşteri ara: ünvan, kod, telefon…"} />
                    {cariKilitli && <span style={{ fontSize: 10, color: "var(--erp-brown)" }}>teslimat yapılmış, değiştirilemez</span>}
                  </>
                );
              })()}
            </Field>
            </div>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
            <Field label={teklifKipi ? "Teklif Tarihi" : "Sipariş Tarihi"}>
              <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} style={inputStyle} />
            </Field>
            </div>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
            <Field label="Teslim Tarihi">
              <input type="date" value={teslimTarihi} onChange={(e) => setTeslimTarihi(e.target.value)} style={inputStyle} />
            </Field>
            </div>
            {teklifKipi && (
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
            <Field label="Geçerlilik Tarihi">
              <input type="date" value={gecerlilikTarihi} onChange={(e) => setGecerlilikTarihi(e.target.value)} data-teklif-gecerlilik="1" style={inputStyle} />
            </Field>
            </div>
            )}
            <div style={{ flex: "1 1 180px", minWidth: 0 }}>
            <Field label={tip === "Satış" ? "Müşteri Sipariş Kodu (opsiyonel)" : "Tedarikçi Sipariş Kodu (opsiyonel)"}>
              <input
                value={musteriKodu}
                onChange={(e) => setMusteriKodu(e.target.value)}
                placeholder="örn. karşı tarafın kendi sipariş/referans numarası"
                title="Sipariş No'nun yerine değil, yanında tutulur — müşterinin/tedarikçinin kendi sisteminde bu siparişe verdiği kod"
                style={inputStyle}
              />
            </Field>
            </div>

            {/* BELGE NO + SEZON (v1.624.0). Sezon önerileri önceki siparişlerden (datalist) — aynı sezon adı tek
                yazımla kalsın ("2026 Yaz" / "Yaz 2026" ikiliği listelerde ayrı grup çıkarırdı). */}
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
            <Field label="Belge No">
              <input value={belgeNo} onChange={(e) => setBelgeNo(e.target.value)} data-siparis-belge-no placeholder="opsiyonel" style={inputStyle} />
            </Field>
            </div>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
            <Field label="Sezon">
              {/* TANIMLI SEZONDAN SEÇİM (v1.744.19, 131): Tanımlar › Ürün › Sezonlar'da sezon varsa yalnız AKTİF olanlar seçilir;
                  düzenlenen siparişin pasif / listede olmayan sezonu kendi seçeneğiyle kalır (sessizce silinmez). Hiç sezon
                  tanımlanmamışsa eskisi gibi serbest yazı + önceki siparişlerden öneri. */}
              {siparisSezonlari(tanimlarSiparisSezonlari).length > 0 ? (
                <select value={sezon} onChange={(e) => setSezon(e.target.value)} data-siparis-sezon style={inputStyle}>
                  <option value="">— Sezon seçin —</option>
                  {siparisSezonSecenekleri(tanimlarSiparisSezonlari, sezon).map((o) => <option key={o.deger} value={o.deger}>{o.etiket}</option>)}
                </select>
              ) : (
                <>
                  <input value={sezon} onChange={(e) => setSezon(e.target.value)} data-siparis-sezon list="siparis-sezon-onerileri" placeholder="örn. 2026 Yaz" style={inputStyle}
                    title="Sezonları Tanımlar › Ürün › Sezonlar'da tanımlarsanız buradan seçilir" />
                  <datalist id="siparis-sezon-onerileri">
                    {[...new Set((siparisler || []).map((x) => x.sezon).filter(Boolean))].sort().map((z) => <option key={z} value={z} />)}
                  </datalist>
                </>
              )}
            </Field>
            </div>

            {/* NOT VE CARİ DEFTERİ BAŞLIKTA (v1.519.0): siparişin kendi bilgileri, kalemlerden önce — fişte de öyle. */}
            <div style={{ flex: "3 1 260px", minWidth: 0 }}>
              <Field label="Not">
                <input value={not} onChange={(e) => setNot(e.target.value)} placeholder="Opsiyonel" style={inputStyle} />
              </Field>
            </div>
            {/* PARA TİPİ (v1.744.33): cari seçilince carinin para birimi; bu sipariş için değiştirilebilir, yeni kalemler bununla. */}
            <div style={{ flex: "1 1 110px", minWidth: 0, maxWidth: 160 }}>
            <Field label="Para Tipi">
              <select value={siparisPB} data-siparis-para-tipi="1"
                onChange={(e) => { setSiparisPB(e.target.value); setKParaBirimi(e.target.value); }} style={inputStyle}
                title="Siparişin para tipi — cari seçilince carinin para birimi gelir; yeni kalemler bu para tipiyle eklenir">
                {MUHASEBE_PARA_BIRIMLERI.map((pb) => <option key={pb} value={pb}>{pb}</option>)}
              </select>
            </Field>
            {kalemler.some((k) => (k.paraBirimi || "TRY") !== siparisPB) && (
              <div data-siparis-para-farkli="1" style={{ fontSize: 11, color: "var(--erp-warn)", marginTop: 3 }}>
                {kalemler.filter((k) => (k.paraBirimi || "TRY") !== siparisPB).length} kalem başka para biriminde
              </div>
            )}
            </div>
            {/* Kısa seçim: tek başına kalınca satırı boydan boya kaplamasın (v1.625.0). */}
            <div style={{ flex: "1 1 140px", minWidth: 0, maxWidth: 260 }}>
            <Field label="Cari Defteri">
              <select value={siparisDefter} onChange={(e) => setSiparisDefter(e.target.value)} style={inputStyle}>
                <option value="Genel">Genel</option>
                <option value="Resmi">Resmi</option>
                <option value="Muhasebe">Muhasebe (ikisine de)</option>
              </select>
            </Field>
            </div>

            {/* Sipariş BAŞLIĞINDAKİ kutu alanı KALDIRILDI: kutu kalem bazında seçiliyor ve iki
                seviyenin birlikte durması "hangisi geçerli?" belirsizliği yaratıyordu. Kalem
                seviyesi zaten daha güçlü — aynı siparişte farklı modeller farklı kutuya girebilir. */}
          </div>

            </>) },
            { id: "barkod", ad: "Barkod · kamera · ses · fotoğraf", icerik: (<>
          {/* BARKOD OKUT — fuarda en hızlı yol: müşteriyi seç, kodları okut, kaydet.
              Asorti barkodu dağılımı toptan ekliyor, çift barkodu tek çift ekliyor; ikisi de
              aynı kutudan geçiyor çünkü personel eline hangi etiketin geldiğini seçmiyor. */}
          {!barkodPaneli ? (
            <button type="button" data-barkod-paneli-ac="1" onClick={() => barkodPaneliDegistir(true)}
              title="Barkod okutma, kamera ve fotoğraftan bulma"
              style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", marginBottom: 10, padding: "6px 10px", fontSize: 12, fontWeight: 700,
                color: "#2E5670", background: "#EAF0F4", border: "1px dashed #3D6B8A", borderRadius: "var(--erp-r-md)", cursor: "pointer" }}>
              <ScanLine size={14} /> Barkod okut · kamera · ses · fotoğraf
              <ChevronDown size={14} style={{ marginLeft: "auto" }} />
            </button>
          ) : (
          <div style={{ border: "1.5px solid #3D6B8A", borderRadius: "var(--erp-r-md)", padding: 10, background: "#EAF0F4", marginBottom: 10, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
            <label style={{ display: "grid", gap: 3, flex: 1, minWidth: 200 }}>
              <span style={{ display: "flex", alignItems: "center", fontSize: 11, fontWeight: 700, color: "#2E5670" }}>
                Barkod okut (asorti ya da tek çift)
                {/* Kapat düğmesi etiketin içinde ama label'a tıklamayı kutuya odaklamaya çevirmesin. */}
                <button type="button" data-barkod-paneli-kapat="1" title="Barkod panelini kapat"
                  onClick={(e) => { e.preventDefault(); barkodPaneliDegistir(false); }}
                  style={{ marginLeft: "auto", border: "none", background: "none", color: "#2E5670", cursor: "pointer", display: "flex", alignItems: "center", gap: 2, padding: 0, fontSize: 11, fontWeight: 600 }}>
                  Gizle <ChevronUp size={14} />
                </button>
              </span>
              <input
                value={barkodGirisi}
                onChange={(e) => setBarkodGirisi(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); asortiBarkodOkut(barkodGirisi); } }}
                placeholder="Okutun ya da kodu yazıp Enter"
                title="Barkod"
                style={{ ...inputStyle, fontFamily: "monospace" }}
              />
            </label>
            <button type="button" className="btn-primary" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => asortiBarkodOkut(barkodGirisi)}>
              <ScanLine size={13} /> Ekle
            </button>
            {/* SESLİ GİRİŞ BARKODUN SAĞINDA (kullanıcı, 6 Eylül: "sola barkod girişi, sağda
                mikrofon amblemi ile ses ile kayıt olsun, ekranı çok kaplamasın"). Kendi mor
                kutusunda formun en üstünde duruyordu ve açıklama satırıyla dört satır yer
                kaplıyordu. İkisi de "kalem eklemenin hızlı yolu" olduğu için aynı satırda
                olmaları da doğru. */}
            {/* KAMERAYLA OKUT (24 Eylül, v1.438.0 — kullanıcı: "siparişte kamera ile barkod okuma
                ekranı ekleyelim, daha önce yaptık"). Depo > Okut ve Depo > Sevkiyat'taki AYNI
                bileşen (`KameraOkuyucu`, 236): önce cihazın kendi okuyucusu (Android Chrome),
                yoksa yerleşik Code128 çözücü (iPhone). Okunan kod, elle yazılan barkodla AYNI
                kapıdan geçiyor (`asortiBarkodOkut`) — ikinci bir okuma mantığı yok.
                `flexBasis: "100%"`: kamera açılınca görüntü kendi satırına iniyor, barkod kutusunu
                ve mikrofonu ezmiyor. */}
            {/* FOTOĞRAFTAN TANI: barkodu olmayan / etiketi düşmüş ürün için. Barkod okutmanın
                yanında duruyor çünkü ikisi de "kalemi hızlı ekleme" yolu. */}
            <button type="button" className="btn-ghost" data-foto-ac="1"
              style={{ padding: "6px 12px", fontSize: 12 }}
              onClick={() => setFotoAcik(true)}
              title="Ürünün fotoğrafını çekip kayıtlı görsellerle eşleştir">
              <Camera size={13} /> Fotoğraftan bul
            </button>
            <OkutmaSonucu sonuc={barkodSonuc} onKapat={() => setBarkodSonuc(null)} />
            <div style={{ flexBasis: "100%" }}>
              <KameraOkuyucu onKod={(kod) => asortiBarkodOkut(kod)} />
            </div>
          </div>
          )}

          <GorselIleBul
            havuz={fotoHavuzu}
            acikMi={fotoAcik}
            onKapat={() => setFotoAcik(false)}
            onSec={fotoSecimi}
            showToast={showToast}
            altBilgi={(
              <div style={{ fontSize: 12, color: "#2E5670", marginBottom: 8 }}>
                {tip === "Alış" ? "Hammadde ve malzemeler" : "Mamuller"} aranıyor — kayıtlı ürün
                görselleriyle karşılaştırılıyor, dışarıya hiçbir şey gönderilmiyor.
              </div>
            )}
          />
            </>) },
            { id: "kalemEkle", ad: "Kalem ekle", icerik: (<>
          <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 700, marginBottom: 8 }}>Kalem Ekle</div>
          {/* YENİ MODEL RENGİ PANELİ — Tanımlar'daki Model Rengi mantığının aynısı.
              Renk adı serbest yazılmaz: kaç pozisyondan oluştuğu seçilir (1-4), her pozisyona
              Tanımlar'daki renklerden biri atanır ve kod otomatik verilir ("1011 - Siyah/Beyaz").
              Sebep: mamul renkleri zaten bu biçimde tutuluyor. Serbest yazılan bir ad aynı rengi iki
              yazımla ikiye böler ve reçetedeki pozisyon mantığıyla (1. Renk / 2. Renk) bağ kuramaz. */}
          {yeniRenkPaneli && seciliUrun && (() => {
            const kaynakSatirlar = (seciliUrun.recete || []).filter((r) => r.mamulRenk === yrKaynakRenk);
            // Aynı hammadde+proses+açıklama birden çok bedende tekrar eder; kullanıcıya TEK satır
            // gösterilir, seçim o gruptaki tüm satırlara uygulanır.
            const gruplar = [];
            const index = {};
            kaynakSatirlar.forEach((r) => {
              const key = `${r.hammaddeUrunId}__${r.aciklama || ""}__${r.proses || ""}__${r.renk}`;
              if (!(key in index)) {
                index[key] = gruplar.length;
                gruplar.push({ key, ornek: r, satirlar: [] });
              }
              gruplar[index[key]].satirlar.push(r);
            });

            const pozisyonlar = Array.from({ length: yrRenkSayisi }, (_, i) => i + 1);
            const tumPozisyonlarDolu = pozisyonlar.every((poz) => yrPozisyonlar[poz]);
            const secilenAdlar = pozisyonlar.map((poz) => {
              const r = (tanimlarRenkler || []).find((x) => x.id === yrPozisyonlar[poz]);
              return r ? r.ad : null;
            });
            const onizleme = tumPozisyonlarDolu ? secilenAdlar.join("/") : "";

            return (
              <div style={{ background: "#F4EFF7", border: "1.5px solid #C9B3D9", borderRadius: "var(--erp-r-md)", padding: 12, marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                  <Palette size={14} color="var(--erp-purple)" />
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-purple)" }}>
                    {seciliUrun.ad} — yeni model rengi
                  </span>
                  <button type="button" className="btn-ghost" style={{ fontSize: 11, padding: "4px 9px", marginLeft: "auto" }} onClick={() => setYeniRenkPaneli(false)}>
                    <X size={11} /> Kapat
                  </button>
                </div>

                {/* Kaç renkten oluşuyor? — Tanımlar ekranındaki kontrolün aynısı. */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>Kaç renkten oluşuyor?</span>
                  {[1, 2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => { setYrRenkSayisi(n); setYrPozisyonlar({}); setYrPozisyonYazi({}); }}
                      style={{
                        width: 26, height: 26, borderRadius: "50%",
                        border: `1.5px solid ${yrRenkSayisi === n ? "var(--erp-purple)" : "var(--erp-border)"}`,
                        background: yrRenkSayisi === n ? "#EDE7F2" : "#fff",
                        color: yrRenkSayisi === n ? "var(--erp-purple)" : "var(--erp-text-2)",
                        cursor: "pointer", fontSize: 12, fontWeight: 700,
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                  {pozisyonlar.map((poz) => (
                    <label key={poz} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                      <span style={{ fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>{poz}. Renk</span>
                      {/* Seçim VE oluşturma bir arada. Mamul renkleri hammadde renklerinden ayrıldığı
                          için mamul listesi boş kalabiliyor; o durumda kullanıcı Tanımlar'a gidip renk
                          açmadan sipariş giremiyordu — tam da bu tıkanma yaşandı.
                          Aradığı renk listede yoksa buradan oluşturuyor; "Mamul" tipiyle kaydedilir. */}
                      {/* YAZARAK SEÇİM (v1.469.0). Etiket "Ad (ton kodu)"; seçim kimlikle tutuluyor.
                          "+ Yeni" düğmesi listede olmayan rengi oluşturuyor (eski "+ Yeni renk oluştur…"). */}
                      {(() => {
                        const etiket = (r) => `${r.ad}${r.kod ? ` (${r.kod})` : ""}`;
                        const secili = mamulRenkSecenekleri.find((r) => r.id === yrPozisyonlar[poz]);
                        return (
                          <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
                            <span style={{ width: 170 }}>
                              <AramaliMetin
                                veriAdi="data-siparis-yeni-renk-poz"
                                deger={yrPozisyonYazi[poz] != null ? yrPozisyonYazi[poz] : (secili ? etiket(secili) : "")}
                                onDegis={(v) => {
                                  setYrPozisyonYazi((y) => ({ ...y, [poz]: v }));
                                  const bulunan = mamulRenkSecenekleri.find((r) => etiket(r) === v);
                                  setYrPozisyonlar((p) => ({ ...p, [poz]: bulunan ? bulunan.id : "" }));
                                }}
                                oneriler={mamulRenkSecenekleri.map(etiket)}
                                yalnizListeden
                                placeholder={mamulRenkSecenekleri.length === 0 ? "Renk tanımlı değil" : "Yazın ya da seçin…"}
                              />
                            </span>
                            {onYeniRenkKaydet && (
                              <button type="button" className="btn-ghost" title="Listede olmayan rengi oluştur"
                                style={{ padding: "5px 7px", fontSize: 11, whiteSpace: "nowrap" }}
                                onClick={() => { setYrYeniPozisyon(poz); setYrYeniAd(""); }}>
                                <Plus size={11} /> Yeni
                              </button>
                            )}
                          </span>
                        );
                      })()}
                      {yrYeniPozisyon === poz && (
                        <span style={{ display: "flex", gap: 4, marginTop: 3 }}>
                          <input
                            autoFocus
                            value={yrYeniAd}
                            onChange={(e) => setYrYeniAd(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") { setYrYeniPozisyon(null); setYrYeniAd(""); }
                              if (e.key !== "Enter") return;
                              e.preventDefault();
                              yeniMamulRengiOlustur(poz);
                            }}
                            placeholder="örn. Bordo"
                            style={{ ...inputStyle, width: 105, padding: "5px 7px", fontSize: 12 }}
                          />
                          <button
                            type="button"
                            className="btn-primary"
                            style={{ padding: "5px 8px", fontSize: 11 }}
                            onClick={() => yeniMamulRengiOlustur(poz)}
                          >
                            <Check size={12} />
                          </button>
                        </span>
                      )}
                    </label>
                  ))}
                </div>

                {onizleme && (
                  <div style={{ fontSize: 12, color: "var(--erp-text)", marginBottom: 10 }}>
                    Model rengi: <b className="mono">{onizleme}</b>
                    <span style={{ color: "var(--erp-text-3)" }}> — kod otomatik atanır</span>
                  </div>
                )}

                <div style={{ marginBottom: 10, maxWidth: 320 }}>
                  <Field label="Reçeteyi şu renkten kopyala">
                    <select
                      value={yrKaynakRenk}
                      onChange={(e) => { setYrKaynakRenk(e.target.value); setYrHammaddeRenkleri({}); }}
                      style={inputStyle}
                    >
                      <option value="">Kopyalama (boş reçete)</option>
                      {renkSecenekleri.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </Field>
                </div>

                {yrKaynakRenk && gruplar.length === 0 && (
                  <div style={{ fontSize: 11, color: "var(--erp-warn)", marginBottom: 10 }}>
                    "{yrKaynakRenk}" renginin de reçetesi yok — kopyalanacak satır bulunamadı.
                  </div>
                )}

                {gruplar.length > 0 && (
                  <div style={{ background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 8, marginBottom: 10 }}>
                    <div style={{ fontSize: 10, color: "var(--erp-text-2)", fontWeight: 700, marginBottom: 6 }}>
                      Kopyalanacak reçete — hammadde renklerini yeni renge göre ayarlayın
                    </div>
                    <div style={{ display: "grid", gap: 5 }}>
                      {gruplar.map((g) => {
                        const hm = (stok || []).find((x) => x.id === g.ornek.hammaddeUrunId);
                        const secenekler = hm ? Array.from(new Set(hm.variants.map((v) => v.renk))) : [];
                        // "kutu" rozeti yalnızca DEĞİŞKEN ambalaj satırında: sabit ambalaj satırının
                        // rengi reçetede belirleniyor, siparişteki kutu seçimi onu değiştirmiyor.
                        const ambalajMi = ambalajDegiskenSatirMi(g.ornek, hm);
                        // Satır bir POZİSYONA aitse (aciklama "2. Renk"), o pozisyon için seçilen renk
                        // varsayılan olarak önerilir — model rengiyle reçete arasındaki bağ budur ve
                        // elle tek tek seçmeyi çoğu durumda gereksiz kılar.
                        const pozNo = parseInt((g.ornek.aciklama || "").match(/^(\d+)\./)?.[1] || "", 10);
                        const pozRenkAdi = Number.isFinite(pozNo) ? secilenAdlar[pozNo - 1] : null;
                        const onerilen = pozRenkAdi && secenekler.includes(pozRenkAdi) ? pozRenkAdi : g.ornek.renk;
                        const secili = yrHammaddeRenkleri[g.ornek.id] || onerilen;
                        return (
                          <div key={g.key} style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                            <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text)", minWidth: 118 }}>
                              {g.ornek.hammaddeAd}
                              {ambalajMi && (
                                <span style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-brown)", background: "#8A5A3818", padding: "1px 6px", borderRadius: "var(--erp-r-pill)", marginLeft: 5 }}>kutu</span>
                              )}
                            </span>
                            {g.ornek.aciklama && (
                              <span className="mono" style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-purple)", background: "#6B4E8A18", padding: "1px 6px", borderRadius: "var(--erp-r-pill)" }}>
                                {g.ornek.aciklama}
                              </span>
                            )}
                            {g.ornek.proses && (
                              <span className="mono" style={{ fontSize: 9, color: prosesRengi(g.ornek.proses), background: alfaEkle(prosesRengi(g.ornek.proses), "1A"), padding: "1px 6px", borderRadius: "var(--erp-r-pill)" }}>
                                {g.ornek.proses}
                              </span>
                            )}
                            <ArrowRight size={11} color="var(--erp-text-3)" />
                            <select
                              value={secili}
                              onChange={(e) => {
                                const yeni = { ...yrHammaddeRenkleri };
                                g.satirlar.forEach((r) => { yeni[r.id] = e.target.value; });
                                setYrHammaddeRenkleri(yeni);
                              }}
                              className="mono"
                              style={{ ...inputStyle, width: 130, padding: "4px 6px", fontSize: 12 }}
                            >
                              {secenekler.length === 0 && <option value={g.ornek.renk}>{g.ornek.renk}</option>}
                              {secenekler.map((r) => <option key={r} value={r}>{r}</option>)}
                            </select>
                            <span className="mono" style={{ fontSize: 10, color: "var(--erp-text-3)" }}>
                              {g.ornek.miktar} {g.ornek.birim} · {g.satirlar.length} beden
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  className="btn-primary btn-save"
                  disabled={!tumPozisyonlarDolu}
                  style={{ padding: "7px 13px", fontSize: 12 }}
                  onClick={() => {
                    // Pozisyon önerilerini de gönderiyoruz: kullanıcı elle değiştirmediği satırlar
                    // için pozisyon rengi kullanılsın, ekranda görünenle kaydedilen aynı olsun.
                    const renkIdler = pozisyonlar.map((poz) => yrPozisyonlar[poz]);
                    const etkinRenkler = { ...yrHammaddeRenkleri };
                    gruplar.forEach((g) => {
                      if (etkinRenkler[g.ornek.id]) return;
                      const hm = (stok || []).find((x) => x.id === g.ornek.hammaddeUrunId);
                      const secenekler = hm ? Array.from(new Set(hm.variants.map((v) => v.renk))) : [];
                      const pozNo = parseInt((g.ornek.aciklama || "").match(/^(\d+)\./)?.[1] || "", 10);
                      const pozRenkAdi = Number.isFinite(pozNo) ? secilenAdlar[pozNo - 1] : null;
                      if (pozRenkAdi && secenekler.includes(pozRenkAdi)) {
                        g.satirlar.forEach((r) => { etkinRenkler[r.id] = pozRenkAdi; });
                      }
                    });
                    const etiket = onModelRengiVeRecete(seciliUrun.id, renkIdler, yrKaynakRenk || null, etkinRenkler);
                    if (!etiket) return;
                    setKRenk(etiket);
                    setKMiktarlar({});
                    setYeniRenkPaneli(false);
                    setYrPozisyonlar({}); setYrPozisyonYazi({}); setYrHammaddeRenkleri({});
                  }}
                >
                  <Save size={13} /> Model rengini ve reçetesini ekle
                </button>
              </div>
            );
          })()}

          {/* REÇETE DURUMU — kalem eklenmeden ÖNCE görünür. Reçetesi olmayan bir renk için sipariş
              girmek hammadde ihtiyacını SIFIR gösterir; eksik ancak üretim aşamasında, iş işten
              geçtikten sonra fark edilir. Buradaki bağlantı ürün kartını doğrudan reçete sekmesinde
              açar, böylece yeni renk eşleştirmesi sipariş ekranından ayrılmadan yapılabilir. */}
          {seciliRenkReceteDurumu && seciliRenkReceteDurumu.durum !== "tamam" && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: "8px 10px", marginBottom: 10 }}>
              <AlertTriangle size={14} color="var(--erp-warn)" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: "#7A3B22", flex: 1, minWidth: 200 }}>
                {seciliRenkReceteDurumu.durum === "recetesiz"
                  ? <><b>{seciliUrun.ad}</b> için hiç reçete tanımlı değil — bu siparişten hammadde ihtiyacı hesaplanamaz.</>
                  : seciliRenkReceteDurumu.durum === "hammaddeEksik"
                    ? <><b>{kRenk}</b> rengi için şu hammaddelerin eşleşmesi yok: <b>{seciliRenkReceteDurumu.eksikHammaddeler.join(", ")}</b>. Üretimde bu hammaddeler düşülmez.</>
                    : <><b>{kRenk}</b> rengi için reçete eşleştirmesi yok. Sipariş girilebilir ama bu renk hammadde ihtiyacı üretmez.</>}
              </span>
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: "5px 10px", fontSize: 11, borderColor: "var(--erp-warn)", color: "var(--erp-warn)" }}
                onClick={() => onUruneGit && onUruneGit(seciliUrun.id, "recete", {
                  // Alış ve satış ayrı ana sekmelerde; hangisinden gelindiyse oraya dönülür.
                  tab: tip === "Alış" ? "satinalma" : "siparis",
                  etiket: tip === "Alış" ? "Satın Almaya dön" : "Siparişe dön",
                })}
              >
                <ArrowRight size={12} /> Reçeteyi aç
              </button>
            </div>
          )}

          <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
            {/* SABİT ORANLAR (1.4fr 0.9fr 0.8fr) DAR EKRANDA ÇÖKÜYORDU: Renk sütununa düşen pay,
                içindeki "+ Renk" düğmesi kırılmadığı için seçiciye ~50 px bırakıyordu — seçili renk
                okunamıyordu (kullanıcı bildirdi, 6 Eylül).
                `auto-fit` + `minmax`: her sütunun bir ALT SINIRI var; sığmayınca sütun daralmıyor,
                ALT SATIRA iniyor. Geniş ekranda üçü yan yana, dar ekranda alt alta. */}
            {/* FİYAT DA ÜST SATIRDA (v1.470.0 — kullanıcı: "birim fiyatı, para tipini üst satıra al,
                gerekirse yazıları ufalt"). Eşit sütunlu ızgara fiyatı ürün/renk kadar geniş istiyordu ve
                tablet genişliğinde üçüncü sütun alt satıra düşüyordu. Esnek satır: ürün ve renk geniş,
                fiyat dar (alt sınırları var); sığmayan yine alt satıra iner, telefonda alt alta. */}
            {/* ÜRÜN VE RENK AYNI ÖLÇÜDE (v1.744.28 — kullanıcı: "sipariş ürün ve renk girişleri aynı ölçüde olsun … üzerine binen
                yerler var"). Ürün seçici bir kap (.arama-kabi) içinde çerçevesiz kutu: Boyut ayarındaki kutu büyütmesi (zoom) yalnız
                İÇTEKİ yazıya uygulanıyor, dolgusu da farklıydı → renk kutusundan kısa kalıyordu. Bu satırda kap, renk kutusuyla aynı
                dolguyu ve aynı büyütmeyi alır; içteki yazı ikinci kez büyütülmez. Alt sınır 180 → 240 px: dar kalınca "+ Renk"
                düğmesi alt satıra kayıyordu; artık sığmazsa miktar grubu BÜTÜN OLARAK alt satıra iner. */}
            <style>{`
              [data-siparis-urun-renk] .arama-kabi { zoom: var(--olcek-kutu, 1); padding: 8px 10px !important; min-height: 38px; }
              [data-siparis-urun-renk] .arama-kabi input { zoom: 1; }
              [data-siparis-urun-renk] input[data-siparis-renk-arama] { min-height: 38px; }
            `}</style>
            <div data-siparis-urun-renk="1" style={{
              flex: "1 1 500px", minWidth: 0,
              display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-start",
            }}>
              <div style={{ flex: "1 1 240px", minWidth: 0 }}>
              <Field label="Ürün">
                {/* Sipariş girişinde de aramalı seçici: stok büyüdükçe açılır listeden ürün bulmak
                    reçetedeki kadar yavaşlıyor ve sipariş girişi seri yapılan bir iş. */}
                <AramaliUrunSecici
                  veriAdi="data-siparis-urun"
                  urunler={urunUygun}
                  seciliId={kUrunId}
                  onSec={urunSec}
                  placeholder={tip === "Alış" ? "Ürün ara…" : "Model ara…"}
                  ozelKodAlanlari={tanimlarOzelKodAlanlari}
                />
                {/* TEDARİKÇİ KODU (v1.744.370 — kullanıcı: "o tedarikçiden satın alım yaptığımızda satın almadan göreceğiz"):
                    yalnız alışta ve seçili cari kartın tedarikçisiyse (060 tedarikciKoduAlis). */}
                {tip === "Alış" && seciliUrun && tedarikciKoduAlis(seciliUrun, cariId) && (
                  <div style={{ marginTop: 4 }}><TedarikciKoduRozeti kod={tedarikciKoduAlis(seciliUrun, cariId)} veri="giris" /></div>
                )}
              </Field>
              </div>
              {!renkSorulmaz && (
              <div style={{ flex: "1 1 240px", minWidth: 0 }}>
              <Field label={renkBasligi(seciliUrun)}>
                {/* "+ Renk" düğmesi kutunun YANINDA kalır (v1.744.28): alt satıra kayınca renk kutusu ürün kutusundan
                    farklı yükseklikte bir blok gibi görünüyordu. Yer daralınca kutu daralır (alt sınırı var). */}
                <div style={{ display: "flex", gap: 5, flexWrap: "nowrap", alignItems: "stretch" }}>
                  {/* RENK YAZARAK + RESİMLİ (v1.469.0 — kullanıcı: "stok renk resimleri tanımlı ise renk
                      içinde resim göstersin, yazdıkça daralan liste"). Kutudaki metin ayrı tutuluyor
                      (`kRenkYazi`); `kRenk` yalnız listedeki bir renk seçilince değişiyor — yarım
                      yazım miktar matrisini ve kalemi bozmasın. */}
                  <div style={{ flex: "1 1 160px", minWidth: 120 }}>
                    <AramaliMetin
                      veriAdi="data-siparis-renk-arama"
                      deger={kRenkYazi}
                      onDegis={(v) => {
                        setKRenkYazi(v);
                        const gecerli = renkSecenekleri.includes(v) ? v : "";
                        if (gecerli !== kRenk) { setKRenk(gecerli); setKMiktarlar({}); }
                      }}
                      oneriler={renkSecenekleri}
                      resimler={(seciliUrun && seciliUrun.renkResimleri) || {}}
                      yalnizListeden
                      disabled={!seciliUrun}
                      placeholder={seciliUrun ? `${renkBasligi(seciliUrun)} yazın ya da seçin…` : "Önce ürün seçin"}
                    />
                  </div>
                  {/* Aranan renk stokta yoksa sipariş girişini bırakıp Stok ekranına gitmek, oradan
                      renk ekleyip reçetesini kurmak ve geri dönmek gerekiyordu. Bu düğme aynı işi
                      sipariş ekranından yaptırır — renk ve reçete TEK adımda kurulur. */}
                  {seciliUrun && seciliUrun.kategori === "Mamul" && onModelRengiVeRecete && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: "8px 9px", fontSize: 11, whiteSpace: "nowrap", flex: "0 0 auto" }}
                      title="Bu ürüne yeni renk ekle ve reçetesini mevcut bir renkten kopyala"
                      onClick={() => {
                        setYeniRenkPaneli((v) => !v);
                        setYrRenkSayisi(1);
                        setYrPozisyonlar({});
                        setYrPozisyonYazi({});
                        setYrKaynakRenk(renkSecenekleri[0] || "");
                        setYrHammaddeRenkleri({});
                      }}
                    >
                      <Plus size={12} /> Renk
                    </button>
                  )}
                </div>
              </Field>
              </div>
              )}
              {/* BİRİM FİYAT buradan alt satırdaki gruba taşındı (v1.491.0, fiş formuyla aynı düzen). */}

              {/* KUTU — ürün/renk seçimiyle AYNI satırda. Kutu, modele ve renge göre değişen bir
                  tercihtir: aynı siparişte iki farklı model iki farklı kutuya girebilir. Bu yüzden
                  sipariş başlığında değil, kalem eklerken seçilir. Başlıktaki seçim varsayılan
                  olarak kalır — kalem kendi tercihini belirtmezse o kullanılır. */}
              {/* Yalnızca RENK seçilir; hangi ambalaj ÜRÜNÜ olduğu reçeteden gelir ve değişmez.
                  Kutu ürünü seçtirmek gereksiz bir adımdı: reçete zaten hangi kutunun kullanıldığını
                  biliyor, değişen tek şey rengi. */}
              {tip === "Satış" && (kAmbalajRenkleri.length > 0 || kAmbalajSecenekleri.length > 0) && (
                <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                <Field label="Kutu rengi (bu kalem için)">
                  <select
                    value={kAmbalajRenk}
                    onChange={(e) => setKAmbalajRenk(e.target.value)}
                    style={inputStyle}
                    title="Kutu rengi ya da bilinçli kutusuz. Boş bırakılırsa kutu, kutunun düştüğü üretim adımında üretim kartından seçilir (v1.744.104)."
                    data-kalem-kutu-sec="1"
                  >
                    {/* BOŞ = SEÇİLMEDİ (v1.744.104): reçetedeki varsayılan renk artık kendiliğinden düşmez; kutu adımında seçilir. "Kutusuz"
                        BİLİNÇLİ seçimdir — kutu düşmez, ihtiyaçta sayılmaz. */}
                    <option value="">Ambalajlamada seçilecek</option>
                    <option value={AMBALAJ_KUTUSUZ}>Kutusuz</option>
                    {kAmbalajSecenekleri.map((r) => <option key={r.deger} value={r.deger} data-kutu-renk-kimlik={r.renkId || ""}>{r.etiket}</option>)}
                  </select>
                </Field>
                </div>
              )}
            </div>
            {/* Ürün resmi küçük ve sağ üstte — önceden 144px ile çok yer kaplıyor, form alanlarının
                okunabilirliğini bozuyordu. Seçili ürünü/rengi doğrulamak için küçük önizleme yeterli. */}
            {seciliUrun && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, flexShrink: 0 }}>
                <ColorSwatch
                  src={(kRenk && (seciliUrun.renkResimleri || {})[kRenk]) || seciliUrun.kapakResmi}
                  editable={false}
                  size={56}
                />
                <span style={{ fontSize: 10, color: "var(--erp-text-2)", textAlign: "center", maxWidth: 90 }}>{seciliUrun.ad}{kRenk ? ` · ${kRenk}` : ""}</span>
              </div>
            )}
            {/* KALEM GRUBU aynı esnek satırda (v1.491.0): geniş ekranda ürün/renk ve resmin yanında tek
                satır; sığmazsa BÜTÜN OLARAK alt satıra iner ve tam genişliği kullanır (resimle paylaşılan
                iç satırda kalsaydı telefonda 5 bedenlik grup ~100 px eksik kalıyordu). */}
            {kalemGrubu}
          </div>

          {/* Notlar ve "asorti olarak kaydet" önerisi kalem satırının ALTINDA (grup ürün/renk ile aynı
              esnek satırda — bkz. `kalemGrubu`). */}
          {kRenk && bedenSecenekleri.length > 0 && (
            <div style={{ marginTop: 2 }}>
              {/* PROSES BAZLI NOT (v1.476.0 — kullanıcı: "kesim için 'deriyi iyi yerinden kes', temizleme
                  için 'her tek poşete konacak'"). Proses "Genel" ya da reçetedeki bir proses; üretimde
                  o prosesin satırında görünür. Birden çok not "+" ile eklenir. */}
              <div data-siparis-kalem-notlari="1" style={{ marginTop: 8, maxWidth: 560 }}>
                <KalemNotDuzenleyici key={kNotAnahtar} notlar={kNotlar} prosesler={notProsesleri(seciliUrun, kRenk)}
                  onDegis={setKNotlar} onTaslak={setKNotTaslak} />
              </div>
              <AsortiOlusturTeklifi
                degerler={kMiktarlar}
                bedenSecenekleri={bedenSecenekleri}
                asortiler={asortiler}
                onOlustur={onAsortiOlustur}
              />
            </div>
          )}

            </>) },
            { id: "kalemler", ad: "Kalemler ve toplam", gizlenemez: true, icerik: (<>
          {/* NOTLAR (v1.621.0): sipariş kartındaki "Notlar" düğmesinin formdaki karşılığı — burada DÜZENLENİR. Genel sipariş
              notu (başlıktaki "Not" kutusuyla aynı alan) + her model/renk satırının proses etiketli notları, geniş alanda.
              Tablodaki dar not kutusu telefonda neredeyse görünmüyordu; sipariş kaydedilmeden önce de not girilebilsin. */}
          {(() => {
            const sayi = siparisNotSayisi({ not, kalemler });
            const gruplar = [];
            kalemler.forEach((k) => {
              const a = `${k.urunId || k.urunAd}|${k.renk || ""}`;
              let g = gruplar.find((x) => x.anahtar === a);
              if (!g) { g = { anahtar: a, urunId: k.urunId, urunAd: k.urunAd, renk: k.renk || "", kalemler: [] }; gruplar.push(g); }
              g.kalemler.push(k);
            });
            return (
              <div data-form-notlar-alani="1" style={{ margin: "6px 0 10px" }}>
                <button type="button" data-form-notlar={sayi} onClick={() => setFormNotlariAcik((v) => !v)}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", fontSize: 13, fontWeight: 800, cursor: "pointer",
                    borderRadius: "var(--erp-r-pill)", border: "1.5px solid #B7791F", color: "#8A5A10", background: formNotlariAcik ? "#FFE9A8" : "#FFF6DA" }}>
                  <FileText size={14} /> Notlar ({sayi}) {formNotlariAcik ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {formNotlariAcik && (
                  <div data-form-notlar-paneli="1" style={{ marginTop: 8, background: "#FFFBEF", border: "1.5px solid #B7791F", borderRadius: "var(--erp-r-md)", padding: 10, display: "grid", gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 800, color: "var(--erp-text-3)", letterSpacing: ".04em", marginBottom: 3 }}>SİPARİŞ NOTU (genel)</div>
                      <textarea data-form-genel-not="1" value={not} onChange={(e) => setNot(e.target.value)} rows={2} placeholder="Siparişin geneli için not — örn. kutular logolu"
                        style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "inherit" }} />
                    </div>
                    {gruplar.length === 0 ? (
                      <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Model/renk notu için önce kalem ekleyin (ya da "Kalem Ekle"deki not kutusunu kullanın).</div>
                    ) : gruplar.map((g) => {
                      const urun = urunUygun.find((u) => u.id === g.urunId) || urunUygun.find((u) => u.ad === g.urunAd);
                      return (
                        <div key={g.anahtar} data-form-not-grubu={`${g.urunAd} · ${g.renk}`}>
                          <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 3 }}>{g.urunAd}{g.renk ? <span style={{ fontWeight: 600, color: "var(--erp-text-2)" }}> · {olcuGoster(g.renk)}</span> : null}</div>
                          <KalemNotDuzenleyici notlar={grupNotlari(g.kalemler)} prosesler={notProsesleri(urun, g.renk)}
                            onDegis={(yeni) => grupNotDegistir(g.kalemler.map((k) => k.id), yeni)} veriAdi="data-form-panel-notlari" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
          {kalemler.length > 0 && (() => {
            // Satırlar = Ürün+Renk grubu, sütunlar = o gruptaki tüm bedenlerin birleşimi. Aynı ürün+renk
            // için farklı bedenler tek satırda yan yana görünür — kart kart / satır satır tekrar etmez.
            const gruplar = [];
            const grupIndex = {};
            // KİLİTLİ KALEMLER AYRI SATIRDA (düzenleme, 25 Eylül): planlanmış/teslim alınmış bir
            // kalemle bekleyen bir kalem aynı ürün+renkte olabilir; tek satırda dursalar ürün/renk
            // seçicisi kilitliyi de değiştirecekmiş gibi görünürdü.
            kalemler.forEach((k) => {
              const kilit = kalemKilitSebebi(k);
              // Kilit SEBEBİ anahtarda: planlanmış ile teslim alınmış ayrı satırda, etiketi doğru kalsın.
              const key = `${k.urunId || k.urunAd}__${k.renk}__${kilit || "serbest"}`;
              if (!(key in grupIndex)) {
                grupIndex[key] = gruplar.length;
                gruplar.push({ key, urunId: k.urunId, urunAd: k.urunAd, renk: k.renk, kilit, kalemler: [] });
              }
              gruplar[grupIndex[key]].kalemler.push(k);
            });
            // SÜTUNLAR = kalemlerin ölçüleri + satırlardaki ürünlerin BÜTÜN ölçüleri, sıralı (v1.614.0 — kullanıcı:
            // "Silinen rengi tekrar ekleyemiyorum"). Yalnız kalemlerden türetilince bir ölçünün son kalemi silindiğinde
            // sütun da yok oluyordu: geri yazacak hücre kalmıyordu. Ürünün ölçüleri sütunda dursun; boş hücre geri
            // ekleme kutusu (bedenGeriEkle). Sıra küçükten büyüğe (denetim 17; eskiden ekleme sırasıydı: "36 37 38 40 39").
            const formUrunleri = Array.from(new Set(kalemler.map((k) => k.urunId))).map((id) => urunUygun.find((p) => p.id === id)).filter(Boolean);
            const tumBedenler = bedenSirala(Array.from(new Set([
              ...kalemler.map((k) => k.beden),
              ...formUrunleri.flatMap((p) => (p.variants || []).map((v) => v.beden)),
            ].filter((b) => b != null && b !== ""))));
            // RENK SÜTUNUNUN BAŞLIĞI (v1.494.0, fiş kalem tablosuyla aynı kural): ürünlerin renk başlığı
            // ortaksa sütunda o; karışıksa başlıklar birlikte ve başlık değiştiği her yerde ara satır.
            const grupUrunu = (g) => urunUygun.find((p) => p.id === g.urunId) || urunUygun.find((p) => p.ad === g.urunAd);
            const grupRenkBasligi = (g) => renkBasligi(grupUrunu(g));
            const ortakBaslik = ortakRenkBasligi(gruplar.map((g) => grupUrunu(g) || {}));
            const renkSutunBasligi = ortakBaslik || Array.from(new Set(gruplar.map(grupRenkBasligi))).join(" / ");

            return (
            <div style={{ marginTop: 12 }}>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ fontSize: 11, textAlign: "left", padding: "4px 8px" }}>Ürün</th>
                      <th data-siparis-renk-sutunu="1" style={{ fontSize: 11, textAlign: "left", padding: "4px 8px" }}>{renkSutunBasligi}</th>
                      {tumBedenler.map((b) => (
                        <th key={b} style={{ fontSize: 11, textAlign: "center", padding: "4px 8px", whiteSpace: "nowrap" }}>{olcuGoster(b, "Miktar")}</th>
                      ))}
                      <th style={{ fontSize: 11, textAlign: "right", padding: "4px 8px", borderLeft: "1px dashed var(--erp-line)" }}>Birim Fiyat</th>
                      {kdvAktif && <th data-siparis-kdv-sutunu="1" style={{ fontSize: 11, textAlign: "center", padding: "4px 8px" }}>KDV</th>}
                      <th style={{ fontSize: 11, textAlign: "right", padding: "4px 8px" }}>{kdvAktif ? "Tutar (KDV hariç)" : "Tutar"}</th>
                      <th aria-label="Satırı sil" style={{ width: 28 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {gruplar.map((g, gi) => {
                      const araBaslikVar = !ortakBaslik && (gi === 0 || grupRenkBasligi(gruplar[gi - 1]) !== grupRenkBasligi(g));
                      const birimFiyatlarFarkli = new Set(g.kalemler.map((k) => k.birimFiyat)).size > 1;
                      // 7b-2: gizli fiyatlı kalem tutarı 0 sayılmaz — grup tutarı "gizli" (200 `gizliToplamMetni`).
                      const grupFiyatGizli = g.kalemler.some(siparisFiyatGizliMi) || !fiyatGorurTip(tip);
                      const grupTutarT = siparisKalemToplami(g.kalemler);
                      const urun = urunUygun.find((p) => p.id === g.urunId) || urunUygun.find((p) => p.ad === g.urunAd);
                      const gorsel = urun ? ((urun.renkResimleri || {})[g.renk] || urun.kapakResmi) : null;
                      const idler = g.kalemler.map((k) => k.id);
                      const renkSecenekleri = urunRenkleri(urun);
                      const renkEksik = !g.kilit && renkSecenekleri.length > 0 && !g.renk;
                      // Son okutulan barkodun satırı (v1.615.0): sarı zemin + yeşil sol çizgi, okutulan ölçüler kalın yeşil.
                      const okutulan = !!okutulanSatir && !g.kilit && okutulanSatir.anahtar === `${g.urunId}|${g.renk}`;
                      return (
                        <React.Fragment key={g.key}>
                        {araBaslikVar && (
                          <tr data-siparis-renk-ara-baslik={grupRenkBasligi(g)}>
                            <td colSpan={tumBedenler.length + 5 + (kdvAktif ? 1 : 0)} /* ürün, renk, fiyat, tutar, sil */ style={{ padding: "6px 8px 2px", fontSize: 10, fontWeight: 800, letterSpacing: ".04em", color: "var(--erp-text-2)", background: "var(--erp-head)" }}>
                              {grupRenkBasligi(g).toLocaleUpperCase("tr-TR")}
                            </td>
                          </tr>
                        )}
                        <tr key={g.key} data-form-kalem-satiri={g.kilit ? "kilitli" : "serbest"} data-okutulan-satir={okutulan ? "1" : undefined}
                          style={{ borderTop: "1px solid var(--erp-line-soft)", background: okutulan ? "#FFF1B8" : (g.kilit ? "var(--erp-panel-2)" : undefined),
                            boxShadow: okutulan ? "inset 4px 0 0 #2E8B57" : undefined, transition: "background .4s" }}>
                          <td style={{ padding: "6px 8px", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
                            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <ColorSwatch src={gorsel} editable={false} size={26} />
                              {/* ÜRÜN (STOK) DEĞİŞTİRİLEBİLİR — yalnız kilitsiz satırda. Kilitli satırda
                                  kilit ikonu ve sebebi (planlanmış / teslim alınmış) ipucunda. */}
                              {g.kilit ? (
                                <span title={g.kilit} data-kilitli-kalem="1" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                  {g.urunAd}
                                  {/* NEDEN KİLİTLİ, satırın üstünde yazıyor: ikon tek başına "neden
                                      değiştiremiyorum" sorusunu cevaplamıyordu. */}
                                  <span className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10, fontWeight: 700, color: "var(--erp-brown)", background: "#8A5A3818", padding: "1px 7px", borderRadius: "var(--erp-r-pill)" }}>
                                    <Lock size={10} />
                                    {g.kalemler.some((k) => k.planlama) ? "planlandı" : "teslim alındı"}
                                  </span>
                                </span>
                              ) : (
                                // ARAMALI (v1.631.0 — kullanıcı: "Stok içinde yazma filtreleme olsun"): satırda ürün değiştirmek de Kalem
                                // Ekle'deki aramalı seçiciyle (ad, stok no, özel kodlarla süzülür); açılır liste yüzlerce modelde
                                // ekranı kaplıyordu. Kayıtlı ürün listede yoksa kutu boş, ipucunda eski ad.
                                <div style={{ minWidth: 170, maxWidth: 220 }} title="Ürünü değiştir — renk yeni üründe yoksa yeniden seçilmeli">
                                  <AramaliUrunSecici urunler={urunUygun} seciliId={urun ? urun.id : ""} kucuk temizle={false}
                                    veriAdi="data-form-kalem-urun" ozelKodAlanlari={tanimlarOzelKodAlanlari}
                                    placeholder={urun ? "Model ara…" : `${g.urunAd} (listede yok)`}
                                    onSec={(id) => { if (id && (!urun || id !== urun.id)) grupUrunDegistir(idler, id); }} />
                                </div>
                              )}
                              {/* Alış satırında tedarikçi kodu (v1.744.370): siparişin carisi kartın tedarikçisiyse. */}
                              {tip === "Alış" && <TedarikciKoduRozeti kod={tedarikciKoduAlis(urun, cariId)} veri="satir" />}
                            </span>
                          </td>
                          <td className="mono" style={{ padding: "6px 8px", fontSize: 12, whiteSpace: "nowrap" }}>
                            {/* NOTLAR RENGİN YANINDA (v1.503.0 — kullanıcı: "sipariş notu renk ile alt alta olmasın, yanında
                                olsun"). Solda renk (+ kutu rozeti), sağda notlar. Sarmaz: dar ekranda tablo yatay kayar (kapsayıcı overflowX). */}
                            <div data-form-kalem-renk-notlar="1" style={{ display: "flex", alignItems: "flex-start", gap: 10, flexWrap: "nowrap" }}>
                            <span style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
                            {g.kilit || renkSecenekleri.length === 0 ? olcuGoster(g.renk) : (
                              // ARAMALI + RESİMLİ (v1.631.0 — kullanıcı: "Renk değiştirirken hep kullandığımız şekilde olsun"):
                              // Kalem Ekle'deki renk kutusunun aynısı; açılır liste tarayıcının ekranı kaplayan menüsünü açıyordu.
                              <SatirRenkKutusu deger={g.renk || ""} secenekler={renkSecenekleri} eksik={renkEksik}
                                resimler={(urun && urun.renkResimleri) || {}}
                                onSec={(r) => grupDegistir(idler, { renk: r })}
                                placeholder={renkEksik ? "Renk seçin…" : "Renk ara…"} />
                            )}
                            {/* Kutu rozeti taslak listede de görünür: kalem eklendikten sonra
                                hangisine hangi kutunun atandığını kontrol etmek, siparişi
                                kaydetmeden önce yapılabilmeli. */}
                            {(() => {
                              const kutu = (g.kalemler.find((x) => x.ambalaj && x.ambalaj.renk) || {}).ambalaj;
                              if (!kutu) return null;
                              return (
                                <span
                                  className="mono"
                                  title={`Bu kalemin kutusu: ${kutu.renk}`}
                                  style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-brown)", background: "#8A5A3818", padding: "1px 6px", borderRadius: "var(--erp-r-pill)", marginLeft: 5, whiteSpace: "nowrap" }}
                                >
                                  {kutu.renk}
                                </span>
                              );
                            })()}
                            </span>
                            {/* RENK BAZLI NOTLAR SATIRDA (v1.470.0 → v1.476.0 proses bazlı): bu ürün+rengin bütün
                                ölçülerine yazılır. Kilitli (planlanmış) satırda da düzenlenir — üretim notu
                                siparişten canlı okuyor (`grupNotDegistir`). */}
                            <div data-form-kalem-notlari="1" style={{ flex: 1, minWidth: 200, whiteSpace: "normal" }}>
                              <KalemNotDuzenleyici notlar={grupNotlari(g.kalemler)} prosesler={notProsesleri(urun, g.renk)}
                                onDegis={(yeni) => grupNotDegistir(idler, yeni)} kucuk />
                            </div>
                            </div>
                          </td>
                          {tumBedenler.map((b) => {
                            const k = g.kalemler.find((x) => x.beden === b);
                            // SİLİNEN BEDEN YERİNDE GERİ YAZILIR (v1.614.0 — kullanıcı: "Silinen rengi tekrar ekleyemiyorum").
                            // "×" ile silinen hücre "—" kalıyor ve bir daha doldurulamıyordu; tek yol kalemi baştan eklemekti.
                            // Kilitsiz satırda, ürünün o ölçüsü varsa boş kutu: miktar yazılınca satırın fiyatı, birimi, KDV'si,
                            // kutusu ve notlarıyla yeni kalem açılır (`bedenGeriEkle`).
                            if (!k) {
                              // Ölçü SATIRIN RENGİNDE var mı (v1.639.0, denetim): yalnız bedene bakılınca Beyaz satırında Siyah'ın 39'u
                              // için kutu çıkıyor, olmayan Beyaz/39 varyantına kalem açılıyordu.
                              const olcuVar = !g.kilit && g.renk && urun && (urun.variants || []).some((v) => v.beden === b && stokAnahtarNrm(v.renk) === stokAnahtarNrm(g.renk));
                              if (!olcuVar) return <td key={b} style={{ padding: "4px 6px", textAlign: "center" }}><span style={{ fontSize: 11, color: "var(--erp-border)" }}>—</span></td>;
                              return (
                                <td key={b} style={{ padding: "4px 6px", textAlign: "center" }}>
                                  <input
                                    type="number" step="0.01" min="0" placeholder="+"
                                    data-form-kalem-beden-ekle={b}
                                    title={`${b} ölçüsünü bu satıra geri ekle — miktarı yazın`}
                                    onBlur={(e) => {
                                      const yeni = parseFloat(e.target.value);
                                      if (!(yeni > 0)) { e.target.value = ""; return; }
                                      bedenGeriEkle(g, b, yeni);
                                      e.target.value = "";
                                    }}
                                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                                    className="mono"
                                    style={{ width: 48, padding: "3px 4px", fontSize: 11, border: "1px dashed var(--erp-line)", borderRadius: "var(--erp-r-sm)", textAlign: "center", background: "transparent" }}
                                  />
                                </td>
                              );
                            }
                            if (g.kilit) {
                              return (
                                <td key={b} className="mono" title={g.kilit} style={{ padding: "4px 6px", textAlign: "center", fontSize: 12, fontWeight: 600 }}>
                                  {k.miktar}
                                </td>
                              );
                            }
                            return (
                              <td key={b} style={{ padding: "4px 6px", textAlign: "center" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                                  <input
                                    key={`${k.id}-${k.miktar}`}
                                    type="number" step="0.01" min="0"
                                    defaultValue={k.miktar}
                                    onBlur={(e) => {
                                      const yeni = parseFloat(e.target.value);
                                      if (!(yeni > 0) || yeni === k.miktar) return;
                                      kalemDuzenle(k.id, "miktar", yeni);
                                    }}
                                    className="mono"
                                    data-okutulan-hucre={okutulan && okutulanSatir.bedenler.includes(b) ? "1" : undefined}
                                    style={{ width: 48, padding: "3px 4px", fontSize: 11, border: okutulan && okutulanSatir.bedenler.includes(b) ? "2px solid #2E8B57" : "1px solid var(--erp-line)", fontWeight: okutulan && okutulanSatir.bedenler.includes(b) ? 800 : undefined, borderRadius: "var(--erp-r-sm)", textAlign: "center" }}
                                  />
                                  <button
                                    onClick={() => kalemSil(k.id)}
                                    title="Bu bedeni sil"
                                    style={{ border: "none", background: "none", color: "var(--erp-text-3)", cursor: "pointer", display: "flex", padding: 0 }}
                                  >
                                    <X size={10} />
                                  </button>
                                </div>
                              </td>
                            );
                          })}
                          <td style={{ padding: "6px 8px", textAlign: "right", borderLeft: "1px dashed var(--erp-line)" }}>
                            {grupFiyatGizli ? (
                              <span className="mono" data-siparis-kalem-fiyat-gizli="1" title="Bu sipariş türünde fiyat görme izniniz yok" style={{ fontSize: 12, color: "var(--erp-text-3)" }}>
                                {GIZLI_HUCRE}
                              </span>
                            ) : g.kilit ? (
                              <span className="mono" title={g.kilit} style={{ fontSize: 12 }}>
                                {birimFiyatlarFarkli ? "farklı" : `${g.kalemler[0].birimFiyat} ${g.kalemler[0].paraBirimi || "TRY"}`}
                              </span>
                            ) : birimFiyatlarFarkli ? (
                              // FARKLI FİYATLI SATIR DA DÜZENLENEBİLİR (v1.513.0): önce yalnız "farklı" yazıyor ve "hücre
                              // bazında düzenleyin" diyordu ama hücrede fiyat kutusu yok — satır kilitli kalıyordu. Yazılan
                              // fiyat satırın bütün bedenlerine uygulanır; boş bırakılırsa hiçbir şey değişmez.
                              <input
                                key={`${g.key}-farkli-${g.kalemler.map((k) => k.birimFiyat).join("|")}`}
                                type="number" step="0.01" min="0" placeholder="farklı"
                                data-form-kalem-farkli-fiyat="1"
                                title={`Bedenlerin fiyatı farklı (${Array.from(new Set(g.kalemler.map((k) => (siparisKalemFiyatDurumu(k) === "eksik" ? EKSIK_HUCRE : k.birimFiyat)))).join(" / ")}) — yazılan fiyat bütün bedenlere uygulanır`}
                                onBlur={(e) => {
                                  const yeni = parseFloat(e.target.value);
                                  if (!(yeni >= 0)) return;
                                  kalemDuzenle(g.kalemler.map((k) => k.id), "birimFiyat", yeni);
                                }}
                                className="mono"
                                style={{ width: 60, padding: "3px 5px", fontSize: 12, border: "1px solid var(--erp-warn)", borderRadius: "var(--erp-r-sm)", textAlign: "right" }}
                              />
                            ) : (
                              <div style={{ display: "flex", gap: 3, justifyContent: "flex-end" }}>
                                <input
                                  key={`${g.key}-${g.kalemler[0].birimFiyat}-${g.kalemler[0].paraBirimi}`}
                                  type="number" step="0.01" min="0"
                                  defaultValue={g.kalemler[0].birimFiyat}
                                  // B-3: fiyatı olmayan satır boş kutuyla "0" sanılmasın — ipucu "fiyat eksik" (gerçek 0 kutuda 0 yazar).
                                  placeholder={siparisKalemFiyatDurumu(g.kalemler[0]) === "eksik" ? EKSIK_HUCRE : undefined}
                                  onBlur={(e) => {
                                    const yeni = parseFloat(e.target.value);
                                    if (!(yeni >= 0) || yeni === g.kalemler[0].birimFiyat) return;
                                    // Bu gruptaki (aynı ürün+renk) TÜM bedenlerin birim fiyatı tek seferde güncellenir.
                                    kalemDuzenle(g.kalemler.map((k) => k.id), "birimFiyat", yeni);
                                  }}
                                  className="mono"
                                  style={{ width: 60, padding: "3px 5px", fontSize: 12, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", textAlign: "right" }}
                                />
                                <select
                                  value={g.kalemler[0].paraBirimi || "TRY"}
                                  onChange={(e) => kalemDuzenle(g.kalemler.map((k) => k.id), "paraBirimi", e.target.value)}
                                  className="mono"
                                  style={{ width: 56, padding: "3px 2px", fontSize: 11, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }}
                                >
                                  {MUHASEBE_PARA_BIRIMLERI.map((pb) => <option key={pb} value={pb}>{pb}</option>)}
                                </select>
                              </div>
                            )}
                          </td>
                          {/* KDV — satır eklenirken seçilir ve SATIRDA DEĞİŞTİRİLEBİLİR (v1.514.0 — kullanıcı: "satırda KDV
                              düzenleme de olsun"); seçilen oran satırın bütün bedenlerine yazılır. Kilitli (planlanmış/
                              teslim alınmış) satırda yalnız gösterilir. Oransız eski kalemde ürünün oranı (teslimde o
                              kullanılacak) soluk yazılır. */}
                          {kdvAktif && (() => {
                            const oranlar = Array.from(new Set(g.kalemler.map(kalemKdv)));
                            const tahmini = g.kalemler.some((k) => typeof k.kdvOrani !== "number");
                            const tek = oranlar.length === 1 ? oranlar[0] : null;
                            if (g.kilit) {
                              return (
                                <td data-siparis-satir-kdv={g.key} className="mono" title={tahmini ? "Ürünün oranı — satırda oran kayıtlı değil" : g.kilit}
                                  style={{ padding: "6px 8px", textAlign: "center", fontSize: 12, fontWeight: 700, color: tahmini ? "var(--erp-text-3)" : undefined }}>
                                  {tek != null ? `%${tek}` : <span style={{ fontSize: 10, color: "var(--erp-warn)" }}>karışık</span>}
                                </td>
                              );
                            }
                            return (
                              <td data-siparis-satir-kdv={g.key} style={{ padding: "4px 6px", textAlign: "center" }}>
                                <select
                                  data-siparis-satir-kdv-sec={g.key}
                                  value={tek == null ? "" : String(tek)}
                                  title={tahmini ? "Ürünün oranı — satırda oran kayıtlı değil; seçerseniz satıra yazılır" : "KDV oranı — satırın bütün bedenlerine uygulanır"}
                                  onChange={(e) => { const oran = Number(e.target.value); if (Number.isFinite(oran) && e.target.value !== "") kalemDuzenle(idler, "kdvOrani", oran); }}
                                  className="mono"
                                  style={{ padding: "3px 4px", fontSize: 12, fontWeight: 700, color: tahmini ? "var(--erp-text-3)" : undefined, border: `1px solid ${tek == null ? "var(--erp-warn)" : "var(--erp-line)"}`, borderRadius: "var(--erp-r-sm)", background: "#fff" }}
                                >
                                  {tek == null && <option value="">karışık</option>}
                                  {Array.from(new Set([...KDV_ORANLARI, ...oranlar])).sort((a, b) => a - b).map((o) => <option key={o} value={String(o)}>%{o}</option>)}
                                </select>
                              </td>
                            );
                          })()}
                          <td className="mono" style={{ padding: "6px 8px", textAlign: "right", fontWeight: 700, whiteSpace: "nowrap" }}>
                            {gizliToplamMetni(grupTutarT, (x) => `${x.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[g.kalemler[0].paraBirimi || "TRY"] || g.kalemler[0].paraBirimi}`)}
                          </td>
                          {/* SATIRI SİL (v1.515.0 — kullanıcı: "sipariş formunda da satır silme olsun"; fiş formunda
                              v1.514.0). Satırın bütün bedenleri tek tıkla çıkar; kaydedilene kadar sipariş değişmez.
                              Kilitli (planlanmış/teslim alınmış) satırda düğme yok — `kalemKilitSebebi` kapısıyla aynı. */}
                          <td style={{ padding: "4px 6px", textAlign: "center" }}>
                            {!g.kilit && (
                              <button
                                type="button"
                                data-form-kalem-satir-sil={g.key}
                                title="Bu satırı siparişten çıkar (bütün bedenler)"
                                onClick={() => { const kume = new Set(idler); setKalemler((onceki) => onceki.filter((x) => !kume.has(x.id) || kalemKilitSebebi(x))); }}
                                style={{ border: "1px solid var(--erp-line)", background: "#fff", color: "var(--erp-danger)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 4, borderRadius: "var(--erp-r-sm)" }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div style={{ textAlign: "right", marginTop: 8, fontSize: 14, fontWeight: 700 }}>
                {(() => {
                  // Farklı para birimlerindeki kalemleri TOPLAMAK anlamsız olduğu için, kalem para
                  // birimleri farklıysa toplam da her para birimi için AYRI AYRI gösterilir.
                  const pbToplamlari = {};
                  // 7b-2: gizli fiyatlı kalem varsa toplam, KDV dökümü ve çeviri paneli GÖSTERİLMEZ ("gizli") — kısmi toplam gizli tutarı
                  // farkla ele verirdi (240 S-2); 0 saymak yanlış ama inandırıcı rakam olurdu.
                  const toplamT = siparisKalemToplami(kalemler);
                  if (toplamT.durum !== "tamam") {
                    return <>Toplam: <span className="mono" data-siparis-toplam-gizli="1">{hesaplanamazMetni(toplamT.durum)}</span></>;
                  }
                  gruplar.forEach((g) => {
                    const pb = g.kalemler[0].paraBirimi || "TRY";
                    pbToplamlari[pb] = (pbToplamlari[pb] || 0) + g.kalemler.reduce((s, k) => s + k.miktar * k.birimFiyat, 0);
                  });
                  const pbler = Object.keys(pbToplamlari);
                  const pb = pbler[0] || "TRY";
                  return (
                    <>
                      {pbler.length <= 1 ? (
                        <>Toplam: <span className="mono">{(pbToplamlari[pb] || 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[pb] || pb}</span></>
                      ) : (
                        <span>
                          Toplam:{" "}
                          {pbler.map((p, i) => (
                            <span key={p} className="mono">
                              {i > 0 && " + "}{pbToplamlari[p].toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[p] || p}
                            </span>
                          ))}
                        </span>
                      )}
                      {/* Kalem satırlarının kendi fiyatı/para birimi HİÇ DEĞİŞTİRİLMEZ — bu panel sadece
                          fişin GENEL toplamını, kur üzerinden TEK bir para biriminde HESAPLAYIP GÖSTERİR
                          (görüntüleme amaçlı, kalemlere geri yazılmaz). Tek para birimi olsa bile
                          gösterilir — kullanıcı isterse o tek toplamı da başka bir para birimine çevirebilir.
                          Seçim, form seviyesindeki state'e (kayitParaBirimi/kayitKurlari) yazılır ve
                          "Sipariş Kaydet" ile birlikte GERÇEKTEN siparişe kaydedilir — artık sadece bu
                          ekran açıkken geçerli olan, kaydedince kaybolan geçici bir önizleme DEĞİLDİR. */}
                      {/* KDV DÖKÜMÜ (v1.502.0): tek para birimindeyse oran bazında KDV ve KDV dahil toplam — teslimde
                          kesilecek fişin cariye yazacağıyla aynı hesap (satır bazında, kuruşa yuvarlı). */}
                      {kdvAktif && pbler.length === 1 && (() => {
                        const oz = kdvOzeti(kalemler.map((k) => ({ matrah: k.miktar * k.birimFiyat, kdvOrani: kalemKdv(k) })));
                        const yaz = (x) => `${x.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb}`;
                        return (
                          <div data-siparis-kdv-dokumu="1" style={{ fontSize: 12, fontWeight: 600, color: "var(--erp-text-2)", marginTop: 2 }}>
                            {oz.oranlar.map((o) => <span key={o.oran} style={{ marginLeft: 10 }}>KDV %{o.oran}: <span className="mono">{yaz(o.kdv)}</span></span>)}
                            <span style={{ marginLeft: 10, color: "var(--erp-text)", fontWeight: 700 }}>KDV dahil: <span className="mono" data-siparis-kdv-dahil="1">{yaz(oz.genelToplam)}</span></span>
                          </div>
                        );
                      })()}
                      <FisToplamCeviriPaneli
                        pbToplamlari={pbToplamlari}
                        kurlar={kurlar}
                        deger={{ kayitParaBirimi, kayitKurlari }}
                        onDegistir={(yeni) => { setKayitParaBirimi(yeni.kayitParaBirimi); setKayitKurlari(yeni.kayitKurlari); }}
                      />
                    </>
                  );
                })()}
              </div>
            </div>
            );
          })()}
            </>) },
          ]} />

        </div>
        </div>
      )}

      {/* TEKLİF KİPİNDE YALNIZ FORM (v1.716.0): aşağısı sipariş listesi/sekmeleri — teklifte çizilmez. */}
      {!teklifKipi && (<>
      {siparisSekme === "satis" && ustSekme === "liste" && (
        <SiteTalepleriPaneli siparisler={siparisler} cariler={cariler} onSipariseCevir={siteTalebiniAc} showToast={showToast} />
      )}

      {/* SIKI ÜST (kullanıcı, 13 Eylül: "sekmeler, üst bilgiler çok yer kaplıyor"): arama ve
          "Yeni Sipariş" tek satırda; modül alt başlığı sekme satırına küçük metin olarak; dolgular küçük. */}
      {/* Teklif sekmesinde sipariş araması / Yeni Sipariş yok — Teklif modülünün kendi araması ve "Yeni Teklif"i var. */}
      <div style={{ display: ustSekme === "teklif" ? "none" : "flex", gap: 8, alignItems: "center", marginBottom: 8, flexWrap: "wrap" }}>
      <div style={{ position: "relative", flex: "1 1 220px", maxWidth: 420 }}>
        <Search size={14} style={{ position: "absolute", left: 9, top: 8, color: "var(--erp-text-3)" }} />
        <input
          value={siparisArama}
          onChange={(e) => setSiparisArama(e.target.value)}
          placeholder={ustSekme === "raporlar" ? "Raporda ara — cari, ürün, renk, sipariş no, aşama…" : "Cari, ürün, renk, sipariş no veya müşteri kodu ara…"}
          style={{
            width: "100%", padding: "6px 8px 6px 28px", borderRadius: "var(--erp-r-md)",
            border: "1px solid var(--erp-line)", background: "var(--erp-panel)", fontSize: 13,
          }}
        />
        <AramaTemizle deger={siparisArama} onTemizle={() => setSiparisArama("")} veri="siparis" />
        {siparisArama && (
          <button
            type="button"
            onClick={() => setSiparisArama("")}
            style={{ position: "absolute", right: 8, top: 7, border: "none", background: "none", color: "var(--erp-text-3)", cursor: "pointer", display: "flex" }}
          >
            <X size={14} />
          </button>
        )}
      </div>
      {ustSekme !== "raporlar" && (
        <button
          data-yeni-siparis="1"
          className="btn-primary"
          style={{ padding: "6px 12px", fontSize: 12, marginLeft: "auto" }}
          onClick={() => {
            if (cariler.length === 0) {
              showToast(siparisSekme === "alis" ? "Önce Cari ekranından tedarikçi ekleyin" : "Önce Cari ekranından müşteri ekleyin");
              onGoToCari();
              return;
            }
            setTip(siparisSekme === "alis" ? "Alış" : "Satış");
            // Yeni sipariş açılırken önceki okutmanın sonucu ekranda kalmasın (v1.614.0).
            setBarkodSonuc(null); setBarkodGirisi("");
            setShowForm((v) => !v);
          }}
        >
          {/* "Satın Alma" değil "Alış Siparişi" (kullanıcı, 10 Eylül): ekranın adı Alış Siparişi,
              düğmenin başka bir ad kullanması hangi kaydın oluşacağını belirsizleştiriyordu. */}
          <Plus size={14} /> {siparisSekme === "alis" ? "Yeni Alış Siparişi" : "Yeni Sipariş"}
        </button>
      )}
      </div>

      {/* ÜST SEKME: Liste · Raporlar — sağda modül alt başlığı (20px h2 yerine küçük metin) */}
      <div style={{ display: "flex", gap: 4, marginBottom: 8, borderBottom: "1px solid var(--erp-line)", alignItems: "center" }}>
        {[{ key: "liste", ad: "Liste" }, { key: "raporlar", ad: "Raporlar" }, ...(teklifSekmesi ? [{ key: "teklif", ad: "Teklif" }] : [])].map((t) => (
          <button key={t.key} type="button" data-ust-sekme={t.key} onClick={() => setUstSekme(t.key)}
            style={{
              padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", background: "none",
              border: "none", borderBottom: `3px solid ${ustSekme === t.key ? "var(--erp-text)" : "transparent"}`,
              color: ustSekme === t.key ? "var(--erp-text)" : "var(--erp-text-3)",
            }}>
            {t.ad}
          </button>
        ))}
        {sabitTip && (
          <span className="mono" style={{ marginLeft: "auto", fontSize: 11, color: sabitTip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)", display: "inline-flex", alignItems: "center", gap: 5, paddingRight: 4 }}>
            {sabitTip === "Alış" ? <PackageCheck size={12} /> : <Truck size={12} />}
            {sabitTip === "Alış" ? "Alış Siparişi" : "Satış Siparişi"} · {(sabitTip === "Alış" ? alisListeTumu : satisListeTumu).length} kayıt
          </span>
        )}
      </div>
      {ustSekme === "teklif" && teklifSekmesi && (
        <div data-siparis-teklif-sekmesi="1">{teklifSekmesi}</div>
      )}
      {ustSekme === "raporlar" && onRaporlarKaydet && (
        <RaporSekmesi
          modulAnahtari={sabitTip === "Alış" ? "siparis-alis" : "siparis-satis"}
          baslik={sabitTip === "Alış" ? "Alış Siparişi Raporu" : "Satış Siparişi Raporu"}
          alanlar={SIPARIS_RAPOR_ALANLARI}
          satirlar={siparisRaporSatirlari(siparisler, cariler, sabitTip || (siparisSekme === "alis" ? "Alış" : "Satış"), uretim, stok)}
          raporlar={raporlar}
          onRaporlarKaydet={onRaporlarKaydet}
          aktifKullanici={aktifKullanici}
          showToast={showToast}
          arama={siparisArama}
          tanimlarProsesler={tanimlarProsesler}
        />
      )}
      <div style={{ display: ustSekme === "raporlar" || ustSekme === "teklif" ? "none" : undefined }}>
      <div style={{ display: sabitTip ? "none" : "flex", gap: 6, marginBottom: 8 }}>
        {[
          { key: "satis", label: "Sipariş", renk: "var(--erp-info)", sayi: satisListeTumu.length, Icon: Truck },
          { key: "alis", label: "Alış Siparişi", renk: "var(--erp-brown)", sayi: alisListeTumu.length, Icon: PackageCheck },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setSiparisSekme(t.key)}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "7px 16px", borderRadius: "var(--erp-r-pill)", fontWeight: 700, fontSize: 13, cursor: "pointer",
              border: `1.5px solid ${siparisSekme === t.key ? t.renk : "var(--erp-border)"}`,
              background: siparisSekme === t.key ? alfaEkle(t.renk, "1A") : "#fff",
              color: siparisSekme === t.key ? t.renk : "var(--erp-text)",
            }}
          >
            <t.Icon size={14} />
            {t.label} <span className="mono" style={{ fontWeight: 400 }}>({t.sayi})</span>
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 4, marginBottom: 6, flexWrap: "wrap" }}>
        {["Tümü", "Bekliyor", "Onaylandı", "Hazırlanıyor", "Kısmi Teslim", "Tamamlandı", "İptal"].map((d) => {
          const aktif = durumFiltre === d;
          const renk = d === "Tümü" ? "var(--erp-text)" : (SIPARIS_DURUM_RENK[d] || "var(--erp-text-2)");
          const sayi = d === "Tümü"
            ? (siparisSekme === "satis" ? satisListeTumu.length : alisListeTumu.length)
            : (siparisSekme === "satis" ? satisListeTumu : alisListeTumu).filter((s) => s.durum === d).length;
          return (
            <button
              key={d}
              type="button"
              data-durum-cip={d}
              onClick={() => setDurumFiltre(d)}
              style={{
                padding: "3px 8px", borderRadius: "var(--erp-r-pill)", fontSize: 11, fontWeight: 600, cursor: "pointer",
                border: `1.5px solid ${aktif ? renk : "var(--erp-border)"}`,
                background: aktif ? alfaEkle(renk, "1A") : "#fff",
                color: aktif ? renk : "var(--erp-text-2)",
              }}
            >
              {d} <span className="mono" style={{ fontWeight: 400 }}>({sayi})</span>
            </button>
          );
        })}
        {[["gecikti", "Geciken", "var(--erp-danger, #B3261E)"], ["hafta", "7 gün içinde", "var(--erp-warn, #B8860B)"]].map(([k, ad, renk]) => {
          const kaynak = siparisSekme === "satis" ? satisListeTumu : alisListeTumu;
          const sayi = kaynak.filter((s) => { const t = siparisTermin(s); return !!t && (k === "gecikti" ? t.durum === "gecikti" : t.durum !== "ileri"); }).length;
          const aktif = terminFiltre === k;
          return (
            <button key={k} type="button" data-termin-cip={k} onClick={() => setTerminFiltre(aktif ? null : k)}
              title="Termin süzgeci — durumdan bağımsız, açık siparişler"
              style={{ padding: "3px 8px", borderRadius: "var(--erp-r-pill)", fontSize: 11, fontWeight: 700, cursor: "pointer", marginLeft: k === "gecikti" ? 10 : 0,
                border: `1.5px solid ${aktif || sayi > 0 ? renk : "var(--erp-border)"}`, background: aktif ? alfaEkle(renk, "1A") : "#fff", color: sayi > 0 ? renk : "var(--erp-text-2)" }}>
              ⏰ {ad} <span className="mono" style={{ fontWeight: 400 }}>({sayi})</span>
            </button>
          );
        })}
      </div>

      {/* ---- ALAN BAZLI FİLTRE ŞERİDİ + SÜZÜLEN TOPLAM ---- */}
      {(() => {
        const aktifListe = siparisSekme === "satis" ? satisListe : alisListe;
        const aktifTumu = siparisSekme === "satis" ? satisListeTumu : alisListeTumu;
        const suzulduMu = siparisKolonAktif || durumFiltre !== "Tümü" || !!siparisArama.trim();

        // Toplamlar PARA BİRİMİ BAZINDA ayrı tutulur. Farklı birimleri tek sayıda toplamak
        // matematiksel olarak anlamsız; ayrıca birimleri çevirmek için hangi kurun kullanılacağı
        // (sipariş anındaki mi, bugünkü mü) muhasebe açısından tartışmalı bir karardır — bu yüzden
        // çevirmiyor, olduğu gibi ayrı gösteriyoruz.
        const pbToplamlar = {};
        let karisikSayisi = 0;
        aktifListe.forEach((s) => {
          const oz = siparisOzetToplami(s, kurlar);
          if (oz.karisik) karisikSayisi++;
          if (!pbToplamlar[oz.paraBirimi]) pbToplamlar[oz.paraBirimi] = { tutar: 0, adet: 0 };
          // 7b-2: gizli fiyatlı siparişin toplamı bilinmez — o para biriminin toplamı "gizli" (kısmi toplam gösterilmez).
          // B-3 (v1.744.949): fiyatı eksik sipariş de aynı: toplam "fiyat eksik" (gizli > bozuk > eksik).
          if (oz.durum && oz.durum !== "tamam") pbToplamlar[oz.paraBirimi].durum = durumBirlestir(pbToplamlar[oz.paraBirimi].durum || "tamam", oz.durum);
          else pbToplamlar[oz.paraBirimi].tutar += oz.toplam;
          pbToplamlar[oz.paraBirimi].adet += s.kalemler.reduce((t, k) => t + k.miktar, 0);
        });

        const sFiltreKutusu = (alan, ipucu) => (
          <input
            type="text"
            value={siparisKolonFiltre[alan]}
            onChange={(e) => setSiparisKolonFiltre({ ...siparisKolonFiltre, [alan]: e.target.value })}
            placeholder={ipucu}
            className="mono"
            style={{
              padding: "4px 7px", fontSize: 11, minWidth: 110, flex: "1 1 110px", maxWidth: 200,
              border: `1px solid ${siparisKolonFiltre[alan].trim() ? "var(--erp-brown)" : "var(--erp-border-2)"}`,
              background: siparisKolonFiltre[alan].trim() ? "var(--erp-hover)" : "#fff",
              borderRadius: "var(--erp-r-sm)", boxSizing: "border-box",
            }}
          />
        );

        return (
          <>
            {/* Kolon süzgeçleri ve toplam AYNI satırda (13 Eylül): toplam kutusu tek başına bir
                satır kaplıyordu. Dar ekranda sarılır. */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
              <Search size={13} color="var(--erp-text-3)" style={{ flexShrink: 0 }} />
              {sFiltreKutusu("no", "sipariş / müşteri kodu…")}
              {sFiltreKutusu("cari", "cari…")}
              {sFiltreKutusu("tarih", "tarih / teslim…")}
              {sFiltreKutusu("belge", "belge no…")}
              {(() => {
                const sezonlar = [...new Set(siparisler.filter((x) => (siparisSekme === "satis" ? x.tip !== "Alış" : x.tip === "Alış")).map((x) => x.sezon).filter(Boolean))].sort();
                if (!sezonlar.length && !siparisKolonFiltre.sezon) return null;
                const aktif = !!siparisKolonFiltre.sezon;
                return (
                  <select value={siparisKolonFiltre.sezon} data-siparis-sezon-filtre="1" title="Sezona göre süz"
                    onChange={(e) => setSiparisKolonFiltre({ ...siparisKolonFiltre, sezon: e.target.value })}
                    className="mono"
                    style={{ padding: "4px 7px", fontSize: 11, minWidth: 110, flex: "0 1 150px", borderRadius: "var(--erp-r-sm)",
                      border: `1px solid ${aktif ? "var(--erp-brown)" : "var(--erp-border-2)"}`, background: aktif ? "var(--erp-hover)" : "#fff" }}>
                    <option value="">Tüm sezonlar</option>
                    {sezonlar.map((z) => <option key={z} value={z}>{z}</option>)}
                  </select>
                );
              })()}
              {siparisKolonAktif && (
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ fontSize: 10, padding: "4px 8px" }}
                  onClick={() => setSiparisKolonFiltre(BOS_SIPARIS_FILTRE)}
                >
                  <X size={10} /> Temizle
                </button>
              )}
            {aktifListe.length > 0 && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", padding: "4px 8px", background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", marginLeft: "auto" }}>
                <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text-2)" }}>
                  {suzulduMu ? "SÜZÜLEN TOPLAM" : "TOPLAM"}
                </span>
                <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
                  {aktifListe.length}{suzulduMu ? ` / ${aktifTumu.length}` : ""} sipariş
                </span>
                {Object.entries(pbToplamlar).map(([pbx, v]) => (
                  <span key={pbx} className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>
                    {v.durum && v.durum !== "tamam" ? hesaplanamazMetni(v.durum) : `${v.tutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pbx] || pbx}`}
                    <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}> · {Math.round(v.adet * 100) / 100} adet</span>
                  </span>
                ))}
                {karisikSayisi > 0 && (
                  <span
                    className="mono"
                    title="Bu siparişlerde birden fazla para birimi var ve kur bilgisi eksik olduğu için çevrilemedi — toplamları ham değerleriyle ₺ altında sayıldı."
                    style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-warn)", background: "#B85C2E18", padding: "2px 7px", borderRadius: "var(--erp-r-pill)" }}
                  >
                    {karisikSayisi} sipariş karışık para birimi
                  </span>
                )}
              </div>
            )}
            </div>
          </>
        );
      })()}

      {siparisSekme === "satis" ? (
        satisListe.length === 0 ? (
          <>
            <EmptyState text={
              (durumFiltre !== "Tümü" || siparisArama || siparisKolonAktif)
                ? "Bu filtre/aramayla eşleşen satış siparişi yok."
                : "Henüz satış siparişi yok. Yeni sipariş oluşturarak başlayın."
            } />
            {/* Süzgeç boş ama kayıt var (v1.640.0, denetim): liste "Bekliyor" ile açılıyor, tek kayıt başka durumdaysa ilk görünüm boştu. */}
            {durumFiltre !== "Tümü" && !siparisArama && !siparisKolonAktif && satisListeTumu.length > 0 && (
              <div style={{ textAlign: "center", marginTop: -8 }}>
                <button type="button" className="btn-ghost" data-siparis-tumunu-goster="1" onClick={() => setDurumFiltre("Tümü")} style={{ fontSize: 12 }}>
                  Tümünü göster ({satisListeTumu.length})
                </button>
              </div>
            )}
          </>
        ) : (
          // KUTU + KAYDIRICI (v1.688.10 — kullanıcı: "Siparişler ekranını da böyle yap"): liste çerçeveli kutuda kayar.
          <div data-siparis-liste-kutu="satis" style={{ display: "grid", gap: 12, maxHeight: "min(72vh, 820px)", overflow: "auto", border: "1.5px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 8, background: "#fff" }}>
            {satisListe.map((s) => (
              /* Her sipariş TEK bir dış çerçeve içinde: özet satırı ve açık detay birlikte.
                 Önceden ikisi ayrı kutulardı ve aralarındaki boşluk, bir siparişin nerede bitip
                 diğerinin nerede başladığını belirsizleştiriyordu — özellikle detay açıkken. */
              <div
                key={s.id}
                style={{
                  // ÇERÇEVE (v1.612.0 — kullanıcı: "Sipariş ayrıştırmak için çerçeveye al, çok baskın olmasın"): kapalı
                  // satırda da görünür bir çizgi (--erp-line, 1.5px) — önceki soft çizgi açık zeminde kayboluyor, iki
                  // sipariş birbirine karışıyordu. Açıkken tip rengi + gölge (değişmedi).
                  border: `${acikSiparisId === s.id ? "1px" : "1.5px"} solid ${acikSiparisId === s.id ? (s.tip === "Alış" ? "var(--erp-brown)" : "var(--erp-info)") : "var(--erp-line)"}`,
                  borderRadius: "var(--erp-r-lg)",
                  overflow: "hidden",
                  boxShadow: acikSiparisId === s.id ? "0 2px 10px rgba(34,27,20,.12)" : "none",
                }}
              >
                <SiparisOzetSatiri siparis={s} cariler={cariler} onAc={() => setAcikSiparisId(acikSiparisId === s.id ? null : s.id)} onTamEkran={() => tamEkranAc(s.id, `${s.tip}: ${s.siparisNo}`)} tumSiparisler={siparisler} uretimSiparisleri={uretim} acikMi={acikSiparisId === s.id} kurlar={kurlar}
                  onSagTik={(x, y) => { setAcikSiparisId(s.id); setListeMenuIstegi({ id: s.id, x, y, n: Date.now() }); }} />
                {acikSiparisId === s.id && (
                  <div style={{ background: "var(--erp-panel-2)", padding: 12 }}>
                    <SiparisCard
                      mobilBolumAyari={mobilBolumAyari}
                      showToast={showToast}
                showToast={showToast}
                      key={s.id}
                      siparis={s}
                      koliler={koliler}
                      cariler={cariler}
                      stok={stok}
                      stokRezervasyonlari={stokRezervasyonlari}
                      tumSiparisler={siparisler}
                      uretimSiparisleri={uretim}
                            onSil={(id) => { siparisSil(id); setAcikSiparisId(null); }}
                      onGerceklestir={onGerceklestir}
                onSatisFisiAc={onSatisFisiAc}
                onOdemeGir={onOdemeGir}
                muhasebe={muhasebe}
                onOdemeKaydet={onOdemeKaydet}
                      onPlanlaUretim={onPlanlaUretim}
                      onPlanlaSatinAlma={onPlanlaSatinAlma}
                      baslangicAcik
                      saltOkunur
                      listeIcinde
                      disMenuIstegi={listeMenuIstegi && listeMenuIstegi.id === s.id ? listeMenuIstegi : null}
                      onSiparisGit={(hedefId) => {
                        const hedef = siparisler.find((x) => x.id === hedefId);
                        // BAŞKA MODÜLDEKİ SİPARİŞ (15 Eylül): alış kartındaki "Kaynak: SAT-…" satış
                        // siparişine gider; bu modülde satış siparişi listelenmediği için tıklama
                        // sessizce hiçbir şey yapmıyordu. Tip uyuşmuyorsa App'in gezinmesi çağrılıyor
                        // (modülü de değiştirir); sekme çubuğu sayesinde kapatınca buraya dönülür.
                        if (hedef && sabitTip && hedef.tip !== sabitTip && onSiparisGitGlobal) { onSiparisGitGlobal(hedefId); return; }
                        if (hedef) setSiparisSekme(hedef.tip === "Alış" ? "alis" : "satis");
                        setAcikSiparisId(hedefId);
                      }}
                      onGoToUretim={onGoToUretim}
                      onPlanlamaTemizle={onPlanlamaTemizle}
                      asortiler={asortiler}
                      onAsortiOlustur={onAsortiOlustur}
                      firmaBilgileri={firmaBilgileri}
                      onPencereAc={onPencereAc}
                onFiseGitNo={onFiseGitNo}
                onCariGit={onGoToCari}
                onUruneGit={onUruneGit}
                      kurlar={kurlar}
                      onKayitParaGuncelle={siparisKayitParaGuncelle}
                      onKalemleriBirlestir={siparisKalemleriniBirlestir}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        alisListe.length === 0 ? (
          <>
            <EmptyState text={
              (durumFiltre !== "Tümü" || siparisArama || siparisKolonAktif)
                ? "Bu filtre/aramayla eşleşen alış siparişi yok."
                : "Henüz alış siparişi yok. Yeni sipariş oluşturarak başlayın."
            } />
            {durumFiltre !== "Tümü" && !siparisArama && !siparisKolonAktif && alisListeTumu.length > 0 && (
              <div style={{ textAlign: "center", marginTop: -8 }}>
                <button type="button" className="btn-ghost" data-siparis-tumunu-goster="1" onClick={() => setDurumFiltre("Tümü")} style={{ fontSize: 12 }}>
                  Tümünü göster ({alisListeTumu.length})
                </button>
              </div>
            )}
          </>
        ) : (
          <div data-siparis-liste-kutu="alis" style={{ display: "grid", gap: 12, maxHeight: "min(72vh, 820px)", overflow: "auto", border: "1.5px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 8, background: "#fff" }}>
            {alisListe.map((s) => (
              <div
                key={s.id}
                style={{
                  border: `${acikSiparisId === s.id ? "1px" : "1.5px"} solid ${acikSiparisId === s.id ? "var(--erp-brown)" : "var(--erp-line)"}`,
                  borderRadius: "var(--erp-r-lg)",
                  overflow: "hidden",
                  boxShadow: acikSiparisId === s.id ? "0 2px 10px rgba(34,27,20,.12)" : "none",
                }}
              >
                <SiparisOzetSatiri siparis={s} cariler={cariler} onAc={() => setAcikSiparisId(acikSiparisId === s.id ? null : s.id)} onTamEkran={() => tamEkranAc(s.id, `${s.tip}: ${s.siparisNo}`)} tumSiparisler={siparisler} uretimSiparisleri={uretim} acikMi={acikSiparisId === s.id} kurlar={kurlar}
                  onSagTik={(x, y) => { setAcikSiparisId(s.id); setListeMenuIstegi({ id: s.id, x, y, n: Date.now() }); }} />
                {acikSiparisId === s.id && (
                  <div style={{ background: "var(--erp-panel-2)", padding: 12 }}>
                    <SiparisCard
                      mobilBolumAyari={mobilBolumAyari}
                      showToast={showToast}
                showToast={showToast}
                      key={s.id}
                      siparis={s}
                      koliler={koliler}
                      cariler={cariler}
                      stok={stok}
                      stokRezervasyonlari={stokRezervasyonlari}
                      tumSiparisler={siparisler}
                      uretimSiparisleri={uretim}
                            onSil={(id) => { siparisSil(id); setAcikSiparisId(null); }}
                      onGerceklestir={onGerceklestir}
                onSatisFisiAc={onSatisFisiAc}
                onOdemeGir={onOdemeGir}
                muhasebe={muhasebe}
                onOdemeKaydet={onOdemeKaydet}
                      onPlanlaUretim={onPlanlaUretim}
                      onPlanlaSatinAlma={onPlanlaSatinAlma}
                      baslangicAcik
                      saltOkunur
                      listeIcinde
                      disMenuIstegi={listeMenuIstegi && listeMenuIstegi.id === s.id ? listeMenuIstegi : null}
                      onSiparisGit={(hedefId) => {
                        const hedef = siparisler.find((x) => x.id === hedefId);
                        // BAŞKA MODÜLDEKİ SİPARİŞ (15 Eylül): alış kartındaki "Kaynak: SAT-…" satış
                        // siparişine gider; bu modülde satış siparişi listelenmediği için tıklama
                        // sessizce hiçbir şey yapmıyordu. Tip uyuşmuyorsa App'in gezinmesi çağrılıyor
                        // (modülü de değiştirir); sekme çubuğu sayesinde kapatınca buraya dönülür.
                        if (hedef && sabitTip && hedef.tip !== sabitTip && onSiparisGitGlobal) { onSiparisGitGlobal(hedefId); return; }
                        if (hedef) setSiparisSekme(hedef.tip === "Alış" ? "alis" : "satis");
                        setAcikSiparisId(hedefId);
                      }}
                      onGoToUretim={onGoToUretim}
                      onPlanlamaTemizle={onPlanlamaTemizle}
                      asortiler={asortiler}
                      onAsortiOlustur={onAsortiOlustur}
                      firmaBilgileri={firmaBilgileri}
                      onPencereAc={onPencereAc}
                onFiseGitNo={onFiseGitNo}
                onCariGit={onGoToCari}
                onUruneGit={onUruneGit}
                      kurlar={kurlar}
                      onKayitParaGuncelle={siparisKayitParaGuncelle}
                      onKalemleriBirlestir={siparisKalemleriniBirlestir}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}
      </div>
      </>)}
    </div>
  );
}
