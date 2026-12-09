// =============================================================================================
// ALIŞ / SATIŞ FİŞİ FORMU
//
// Cari kartındaki "Alış" ve "Satış" düğmeleri buraya açılır. Önceki hâli tek ürün + tek renk
// alan küçük bir paneldi; bir tedarikçiden aynı anda üç malzeme alındığında üç ayrı kayıt, üç
// ayrı fiş numarası çıkıyor ve o alışverişin tek bir belge olduğu bilgisi kayboluyordu.
//
// Düzen bilinçli olarak SATIN ALMA SİPARİŞİ ekranıyla aynı: ürün seç, renk seç, bedenlere miktar
// yaz, "Kalemlere Ekle". Kullanıcı iki ekran öğrenmek zorunda kalmıyor.
//
// FARK — burada SİPARİŞ OLUŞMAZ. Satın alma siparişi "gelecek" bir malı anlatır (yolda, bekleyen,
// teslim alınacak). Fiş ise OLMUŞ bir işlemdir: mal elde, borç doğdu. Bu yüzden kayıt doğrudan
// stok hareketi + cari hareketi olarak yazılır, Satın Alma listesine düşmez.
//
// Bütün kalemler TEK fiş numarasını paylaşır: fiş, işlemin belgesidir; kalemleri ayrı numaralara
// bölmek "bu üç satır aynı alışveriş" bilgisini yok ederdi.
// `baslangicKalemler`: fiş açılırken hazır gelen kalem listesi.
//
// Kullanıcı (7 Eylül): "Depodan alış fişi oluşturduğumuzda ihtiyaç otomatik çeksin, tekrar elle
// girmeyelim."
//
// Depo'dan tek ürünle geliniyordu; o tedarikçiden alınacak DİĞER eksikler ekranda görünmüş olsa
// bile fişe tek tek yazılıyordu. Aynı tedarikçiye zaten fiş kesiliyorsa, onun bütün eksiklerini
// aynı fişe koymak işin doğal hâli.
function StokFisiFormu({ pencereId, tip, cari: gelenCari, cariler, stok, asortiler, kurlar, muhasebe, onKaydet, onVazgec, showToast, baslangicKalemler, onCariDegisti, siparisler, koliler, uretim, firmaBilgileri, siparistenSecAcikBasla = false }) {
  // CARİ SEÇİMİ FORMUN İÇİNDE.
  //
  // Fiş, cari kartından açıldığında cari zaten belliydi ve seçim gerekmiyordu. Ama Depo'dan
  // açıldığında (v1.127.0) tedarikçi malzemenin varsayılanından geliyor — kullanıcı BAŞKA bir
  // cariden alım yapmak istediğinde değiştirecek bir yer yoktu. Satın alma ekranında seçim vardı,
  // fişte yoktu; aynı iş iki ekranda farklı davranıyordu.
  const [seciliCariId, setSeciliCariId] = useState((gelenCari && gelenCari.id) || "");
  const cari = (cariler || []).find((c) => c.id === seciliCariId) || null;
  // PENCERE BAŞLIĞI DA DEĞİŞSİN. Cari formda değiştirilebiliyor ama üstteki başlık açılıştaki
  // cariyi göstermeye devam ediyordu: kayıt doğru cariye gidiyor, ekran yanlış cariyi yazıyordu.
  // Ekranın kayıtla çelişmesi, kullanıcıya hangisinin doğru olduğunu sorduruyor.
  useEffect(() => {
    if (onCariDegisti) onCariDegisti(seciliCariId, cari ? cari.unvan : "");
  }, [seciliCariId]);

  // CARİ DEĞİŞİNCE PARA BİRİMİ DE DEĞİŞİYOR (kullanıcı, 9 Eylül: "cari açarken varsayılan para
  // birimini seçelim, alış veya satışta olan para birimini çeksin").
  //
  // Açılışta carininki alınıyordu ama form içinde cari değiştirilince eski değer kalıyordu:
  // dolarla çalışan bir tedarikçiye geçildiğinde fiş hâlâ TL diyordu ve kullanıcı her seferinde
  // elle düzeltiyordu.
  //
  // KULLANICI ELLE DEĞİŞTİRDİYSE DOKUNULMUYOR (`paraBirimiElle`): otomatik bir varsayılan,
  // kullanıcının bilinçli seçimini ezmemeli. "Varsayılan" ile "dayatma" arasındaki fark bu.
  const [paraBirimiElle, setParaBirimiElle] = useState(false);
  const alisMi = tip === "Alış";
  const ana = alisMi ? "var(--erp-brown)" : "var(--erp-info)";

  const [tarih, setTarih] = useState(bugunYerel());
  // Fiş no elle girilebilir: tedarikçinin kendi irsaliye/fatura numarası varsa ONA bağlanmak,
  // sistemin ürettiği numaradan daha değerlidir. Boş kalırsa sistem üretir (fişsiz hareket olmaz).
  const [fisNo, setFisNo] = useState("");
  const [odemeSekli, setOdemeSekli] = useState("Nakit");
  // KAYIT PARA BİRİMİ. İki işi birden görür:
  //   1) yeni eklenen kalemlerin varsayılan para birimi,
  //   2) fişin cariye HANGİ para biriminde yazılacağı.
  // Satırlar kendi para birimini taşıyabilir (bir fişte lira malzeme ile dolar aksesuar
  // birlikte gelebiliyor); kayıtta hepsi bu para birimine ÇEVRİLİR ve cariye TEK hareket
  // yazılır. Önce para birimi başına ayrı hareket yazılıyordu; "800 TL + 500 USD" iki satır
  // hâlinde duruyor, cari ekstresinde tek bir borç rakamı görünmüyordu.
  // Varsayılan carinin kendi para birimi: dolarla çalışılan tedarikçide her fişte elle
  // değiştirmek, er ya da geç unutulup yanlış para biriminde borç yazılması demekti.
  const [paraBirimi, setParaBirimi] = useState((cari && cari.paraBirimi) || "TRY");
  const pbSembol = PARA_SEMBOLU[paraBirimi] || paraBirimi;
  // Elle girilen kur düzeltmeleri. Biçim, Muhasebe'deki kurlarla BİREBİR aynı: "1 yabancı = X TRY".
  // Ters yönde ("1 TRY = ? USD") sormak kullanıcıyı da kodu da yanıltırdı; `paraCevirGenel`
  // zaten bu yönü bekliyor.
  const [kayitKurlari, setKayitKurlari] = useState({});
  const birlesikKurlar = { ...(kurlar || {}), ...kayitKurlari };
  const [vade, setVade] = useState("");
  // PEŞİN TAHSİLAT/ÖDEME — kullanıcı kararı (6 Eylül): para YALNIZCA burada hesap seçilirse
  // hareket eder. Otomatik olsaydı, varsayılan "Nakit" ile kesilmiş vadeli fişler de kasayı
  // boşaltırdı — ödeme şekli alanı bugün "peşin mi" sorusunu hiç sormuyor.
  // Boş bırakıldığında fiş eskisi gibi yalnız cari borcu yazıyor.
  const [pesinHesap, setPesinHesap] = useState("");        // "kasa:<id>" | "banka:<id>" | ""
  const [pesinTutar, setPesinTutar] = useState("");
  const [defter, setDefter] = useState("Genel");
  // ÇİFT P. TİPİ (v1.685.0 — kullanıcı: "Çift p.tipini faturaya da yapalım"): defter Muhasebe iken fişin Resmi
  // defterdeki para birimi + kuru. Kayıt yine TEK (6 Eylül kuralı); her cari hareketine resmiPB/resmiTutar düşer.
  const [resmi, setResmi] = useState({ pb: "", kur: "", tutar: "" });
  const [aciklama, setAciklama] = useState("");
  const [kalemler, setKalemler] = useState([]);
  useEffect(() => { setOnayGoster(false); }, [kalemler]);
  useEffect(() => {
    if (paraBirimiElle || !cari) return;
    // SİPARİŞTEN GELEN KALEMİN PARA BİRİMİ ÖNCELİKLİ (23 Eylül, v1.431.0): alış teslimi ortak
    // fiş ekranına taşınınca, USD fiyatlı bir sipariş TL fişe düşüyordu ve cari hareketi güncel
    // kurla TL'ye çevriliyordu — döviz borcu TL'ye dönüşüyordu (testte 75 USD → 3.600 TRY olarak
    // yakalandı). Fişteki kalemlerin hepsi tek para birimindeyse fiş o para biriminde açılıyor.
    const kalemPBleri = [...new Set((kalemler || []).map((k) => k.paraBirimi).filter(Boolean))];
    const pb = kalemPBleri.length === 1 ? kalemPBleri[0] : (cari.paraBirimi || "TRY");
    setParaBirimi(pb);
    // Kalem para birimi de aynı yerden: fişin geneli dolar iken satırın TL başlaması, her
    // kalemde iki ayrı yeri düzeltmek demekti.
    setKParaBirimi(pb);
  }, [seciliCariId, paraBirimiElle, kalemler]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Sevkiyat panelinden açılınca (239) liste açık başlar: "Ekle"ye basınca satır koli / asorti / beden olarak eklenir (v1.688.7).
  const [siparistenSecAcik, setSiparistenSecAcik] = useState(!!siparistenSecAcikBasla);
  // ONAY ADIMI (23 Eylül, v1.431.0 — kullanıcı 1. seçeneği seçti: "onay penceresini ortak fiş
  // ekranına taşı, alış ve satışta da çalışsın"). Sipariş kartındaki alış teslim formunda vardı;
  // alış tek ekrana taşınırken kaybolmasın diye buraya alındı. Kaydet artık DOĞRUDAN yazmıyor:
  // önce stok etkisinin özeti çıkıyor, veri hatası varsa kayıt engelleniyor.
  const [onayGoster, setOnayGoster] = useState(false);
  // ONAY AÇIKKEN KALEM DEĞİŞİRSE ONAY KAPANIR (23 Eylül, v1.431.0): eski teslim formunda da
  // böyleydi. Kullanıcı onayı okurken bir satırı değiştirirse, ekranda duran özet artık o fişi
  // anlatmıyor demektir — özet güncel olmayan bir karar için "evet" dedirtmemeli.
  // KOLİ LİSTESİ KATLANIYOR (23 Eylül, v1.428.0 — kullanıcı: "koliler ekranı çok dolduruyor,
  // nasıl azaltırız"). 19 koli tek tek listelenince ekranı kaplıyordu; aynı asortideki koliler tek
  // satırda toplanıp "kaç koli?" sorusuna indirgendi. Kod kod seçmek isteyen listeyi açabiliyor.
  const [acikKoliGruplari, setAcikKoliGruplari] = useState({});   // imza → true
  const [koliAdetleri, setKoliAdetleri] = useState({});           // imza → kaç koli eklenecek
  // DEPO'DAN GELEN BAĞLAM: hangi malzeme için basıldıysa ürün ve renk hazır seçili gelir.
  // Eskiden pencere başlığında ürün adı yazıyor ama form boş açılıyordu; kullanıcı Depo'da
  // gördüğü malzemeyi formda yeniden aramak zorundaydı.
  const [ilkSecimYapildi, setIlkSecimYapildi] = useState(false);


  const [kUrunId, setKUrunId] = useState("");
  const [kRenk, setKRenk] = useState("");
  // İHTİYAÇTAN GELEN KALEMLER — form açılır açılmaz listeye giriyor.
  //
  // Nereden geldikleri SÖYLENİYOR (aşağıdaki bilgi şeridi): kendiliğinden beliren satırlar,
  // söylenmezse "ben bunları girmedim" sorusu doğururdu. Hepsi silinebilir; alım ihtiyaçtan farklı
  // olabilir (tedarikçinin minimum sipariş adedi, yuvarlama, bütçe).
  const [ihtiyactanGelen, setIhtiyactanGelen] = useState(0);
  useEffect(() => {
    if (ilkSecimYapildi || !baslangicKalemler || baslangicKalemler.length === 0) return;
    // GELEN LİSTENİN KENDİ İÇİNDEKİ KOPYALAR da ayıklanıyor (bkz. `hazirKalemleriTekille`). Eskiden
    // yalnız formda ZATEN olan satırlarla karşılaştırılıyordu; aynı ihtiyacın iki kaynaktan
    // (tıklanan satır + MRP) gelmesi iki satır olarak listeye düşüyordu.
    // Depo > Sevkiyat'tan gelen koli satırları da siparişin KDV oranını taşısın (v1.504.0).
    const tekil = hazirKalemleriTekille(baslangicKalemler).map(siparisOraniniTasi);
    setKalemler((onceki) => {
      // Zaten eklenmiş satır TEKRAR EKLENMİYOR: form yeniden çizilirse (cari değişimi, pencere
      // geri gelmesi) miktarlar ikiye katlanırdı.
      const varOlan = new Set(onceki.map(fisKalemAnahtari));
      const yeniler = tekil
        .filter((k) => !varOlan.has(fisKalemAnahtari(k)))
        .map((k) => ({ ...k, id: uid("fkalem") }));
      return [...onceki, ...yeniler];
    });
    // Şeritteki sayı TEKİLLENMİŞ listeden: kopyaları sayan bir "3 kalem" ekrandaki 2 satırla çelişirdi.
    setIhtiyactanGelen(tekil.length);
    setIlkSecimYapildi(true);
  }, [baslangicKalemler, ilkSecimYapildi]);

  // TEKİL `baslangicKalem` YOLU KALDIRILDI (7 Eylül).
  //
  // Form alanlarını dolduruyordu (ürün + renk + miktarlar) ama kalem listesine girmesi için
  // kullanıcının ayrıca "Kalem Ekle"ye basması gerekiyordu. Depo'da zaten "bunu alacağım" denmiş
  // bir satır için fazladan bir adım — kullanıcı bunu bildirdi.
  //
  // Artık tıklanan satır da diğer eksikler gibi `baslangicKalemler` içinde geliyor ve doğrudan
  // listeye düşüyor. TEK YOL: iki ayrı doldurma mekanizması, ikisinin zamanla ayrışması demekti.
  //
  // (Zaten bozulmuştu: iki `useEffect` aynı `ilkSecimYapildi` bayrağını paylaşıyordu ve çoğul
  //  olan önce çalışınca tekil olan HİÇ çalışmıyordu.)
  const [kMiktarlar, setKMiktarlar] = useState({});
  // Boyut/diğer ölçülerde kullanıcının seçtiği ölçü (bkz. olcuSecmeli).
  const [kSeciliOlcu, setKSeciliOlcu] = useState("");
  // Ürün arama kutusunun metni (seçili ürünün etiketiyle eşitleniyor).
  const [kUrunArama, setKUrunArama] = useState("");
  const [kFiyat, setKFiyat] = useState("");
  // Fiyat ELLE mi yazıldı (v1.482.0)? Yazılmadıysa her ölçü kendi kural fiyatını alır (`olcuKuralFiyati`);
  // yazıldıysa kullanıcının fiyatı bütün ölçülere — onun kararı kurala üstün.
  const [kFiyatElle, setKFiyatElle] = useState(false);
  // KALEM PARA BİRİMİ — fiyatın hemen yanında seçilir. Eskiden yalnızca üstteki kayıt para
  // biriminden geliyordu: dolar fiyatlı bir kalem eklemek için önce yukarı çıkıp fişin para
  // birimini değiştirmek, sonra geri inmek gerekiyordu. Fiyat ile para birimi tek bir bilgidir;
  // ayrı yerlerde sorulması, yanlış parada fiyat girilmesine davetiye çıkarıyordu.
  // Kalem eklendikten sonra SIFIRLANMAZ: arka arkaya birkaç dolar kalemi girilecekse her
  // seferinde yeniden seçtirmek gereksiz iş olurdu.
  const [kParaBirimi, setKParaBirimi] = useState((cari && cari.paraBirimi) || "TRY");
  const kPbSembol = PARA_SEMBOLU[kParaBirimi] || kParaBirimi;
  // KDV ORANI SATIR EKLENİRKEN (v1.501.0 — kullanıcı: "KDV satır eklerken girilsin, eklendikten sonra değil.
  // Satır eklerken KDV oranı girilir ve kaydedilir."). Boş = ürünün oranı (kart ya da Tanımlar varsayılanı);
  // kullanıcı seçerse o. Ürün değişince boşa döner — önceki ürünün elle seçilen oranı yenisine taşınmasın.
  const [kKdv, setKKdv] = useState("");

  const cekSenet = odemeSekli === "Çek" || odemeSekli === "Senet";
  const seciliUrun = (stok || []).find((p) => p.id === kUrunId);
  const renkSecenekleri = seciliUrun ? Array.from(new Set(seciliUrun.variants.map((v) => v.renk))) : [];
  // TEK SEÇENEK SORULMAZ (23 Eylül, v1.432.0 — kullanıcı: "renksiz hammaddeler de standart
  // seçtiriyoruz"). Yapıştırıcı, toka, kutu gibi renksiz malzemelerin tek varyantı var ve adı
  // "Standart" — bu bir RENK DEĞİL, yer tutucu (bkz. 077-barkod). Kullanıcıya tek seçenekli bir
  // listeden seçim yaptırmak boş bir adım; "Standart" ise alanı göstermek üstelik yanıltıcı.
  //   • tek renk varsa  → kendiliğinden seçilir
  //   • o renk "Standart" ise → alan hiç çizilmez, doğrudan miktara geçilir
  //   • gerçekten çok renkliyse → eskisi gibi seçtirilir
  // RENKSİZ ÜRÜN GENİŞ TANIMLI (26 Eylül, v1.478.0 — kullanıcı: "renk olmadığı için alış giremiyorum,
  // renksiz stoklarda renk seçici açılmayacak"). Yalnız tek rengi tam "Standart" olan ürün renksiz
  // sayılıyordu; rengi BOŞ ("") kaydedilmiş ya da HİÇ varyantı olmayan ürün (renk/beden seçmeden
  // açılan hammadde) renk kutusunu boş gösteriyor, kutu boş kalınca miktar da açılmıyordu. Artık bütün
  // renk değerleri yer tutucuysa (`olcuGoster` boş) ya da hiç yoksa renk sorulmaz; renk kendiliğinden
  // seçilir (varyant yoksa "Standart" — fiş yazımı eksik varyantı kendisi açıyor, bkz. 078-fisyaz).
  const renksizUrun = urunRenksizMi(seciliUrun);   // ortak kural (012, v1.493.0)
  const kKdvDeger = kKdv === "" ? urunKdvOrani(seciliUrun, firmaBilgileri) : Number(kKdv);
  // Sipariş satırından yüklemede (v1.516.0) oran ürün değişiminden SONRA gelmeli: bu efekt ürün değişince
  // oranı boşaltıyor, bekleyen oran varsa onu koyuyor.
  const bekleyenKdvRef = useRef(null);
  useEffect(() => { setKKdv(bekleyenKdvRef.current != null ? String(bekleyenKdvRef.current) : ""); bekleyenKdvRef.current = null; }, [kUrunId]);
  // SİPARİŞ SATIRINDAN EKLEME (v1.516.0 — kullanıcı: "Bu siparişin kalemlerini ekle'yi satır bazlı ve adet
  // yerlerini de girerek yapabilelim, satırın sağında Ekle butonu olsun. Ekle'ye basınca asorti, manuel giriş
  // vs. ekleme standartlarımızda ekleyebilelim."). Siparişten seç tablosundaki satırın "Ekle"si o ürün+rengi
  // STANDART giriş alanına yükler (kalan adetler kutularda, siparişin fiyatı/para birimi/KDV'si dolu); kullanıcı
  // asorti ya da elle değiştirip yeşil Ekle'ye basar. Bu bağ, eklenen satırları siparişin kalemlerine bağlar.
  // { siparis: {id, siparisNo, rezervasyonSiparisId}, urunId, renk, bedenler: { beden → [{kalemId, kalan, birimFiyat, paraBirimi, kdvOrani}] } }
  const [kSiparisBag, setKSiparisBag] = useState(null);
  const kalemEkleAlaniRef = useRef(null);
  // Boş renk "Standart" olarak seçilir: boş dize "seçilmedi" sayılıyor ve miktar kutularını kapatıyordu;
  // varyant eşleşmesi `stokAnahtarNrm` ile ("" = "Standart").
  const tekRenk = renksizUrun ? "Standart" : (renkSecenekleri.length === 1 ? renkSecenekleri[0] : "");
  const renkSorulmaz = renksizUrun;
  useEffect(() => {
    if (tekRenk && kRenk !== tekRenk) { setKRenk(tekRenk); setKMiktarlar({}); setKSeciliOlcu(""); }
  }, [tekRenk]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Varyantı hiç olmayan renksiz üründe tek bir "Standart" kutusu (v1.478.0) — yoksa miktar girilemezdi.
  const bedenSecenekleri = seciliUrun && kRenk
    ? (() => {
        const l = bedenSirala(Array.from(new Set(seciliUrun.variants.filter((v) => stokAnahtarNrm(v.renk) === stokAnahtarNrm(kRenk)).map((v) => v.beden))));
        return l.length ? l : (renksizUrun ? ["Standart"] : []);
      })()
    : [];

  // ÖLÇÜ SEÇMELİ (kullanıcı, 18 Eylül: "boyut olan ürünlerde tüm boyutlar gelmesin, seçim ile
  // girelim").
  //
  // Ayakkabı BEDENİ'nde bütün numaralara miktar girilir — asorti mantığı bu, kutuların hepsi açık
  // olmalı. Ama BOYUT'ta (bağcık 120/130/140/150/160 cm, deri ebadı…) tek seferde genelde BİR
  // boyut alınıyor; beş kutuyu birden açmak ekranı dolduruyor ve yanlış kutuya yazma riski
  // getiriyor. Onun için boyut/diğer ölçülerde önce ÇİP seçiliyor, kutu ancak seçilen ölçü için
  // açılıyor. Beden tipinde eski davranış aynen duruyor.
  const olcuSecmeli = !!(seciliUrun && seciliUrun.olcuTipi && seciliUrun.olcuTipi !== "Beden"
    && bedenSecenekleri.filter(Boolean).length > 1);
  const gosterilecekOlculer = olcuSecmeli
    ? bedenSecenekleri.filter((b) => b === kSeciliOlcu)
    : bedenSecenekleri;

  function urunSec(urunId) {
    setKUrunId(urunId);
    const secilen = (stok || []).find((x) => x.id === urunId);
    setKUrunArama(secilen ? secenekEtiketi(secilen, secilen.ad) : "");
    setKRenk(""); setKMiktarlar({}); setKSeciliOlcu("");
    const p = (stok || []).find((x) => x.id === urunId);
    if (!p) return;
    // Fiyat `fiyatBul` ile geliyor, ürün kartındaki ham alanla DEĞİL: o alan cariye özel fiyat
    // grubunu ve fiyat kurallarını görmez. Sipariş ekranı fiyatBul kullanıyor; burada ham alana
    // bakmak, aynı müşteri için iki ekranda iki farklı fiyat göstermek demekti.
    const bulunan = fiyatBul(p, null, null, cari ? cari.id : "", tip, cariler || []);
    // Kuralın birimi fişin biriminden farklıysa çevir (21 Eylül).
    const cevrim = fiyatFiseCevir(bulunan.fiyat, bulunan.paraBirimi, kParaBirimi, birlesikKurlar);
    if (cevrim.cevrilemedi) showToast && showToast(`${bulunan.paraBirimi} → ${kParaBirimi} kuru yok — fiyat çevrilmedi`);
    setKFiyat(cevrim.fiyat ? String(cevrim.fiyat) : "");
    setKFiyatElle(false);
  }
  const kuralFiyati = (renk, beden) => olcuKuralFiyati(seciliUrun, renk, beden, cari ? cari.id : "", tip, cariler, kParaBirimi, birlesikKurlar);
  // Ölçünün kalemde alacağı birim fiyat: elle yazıldıysa o, yazılmadıysa ölçünün kuralı (yoksa
  // kutudaki). Kalem eklerken de formdaki TUTAR (v1.490.0) hesabında da AYNI fonksiyon — ekranda
  // görünen tutar ile eklenen kalemlerin toplamı ayrışmasın.
  const olcuBirimFiyati = (b) => {
    const fiyat = parseFloat(kFiyat) || 0;
    if (kFiyatElle) return fiyat;
    const k = kuralFiyati(kRenk, b);
    return k.kaynak && k.kaynak !== "Genel" && k.fiyat > 0 ? k.fiyat : fiyat;
  };
  // FİYAT KUTUSU KURALDAN DOLAR (v1.484.0). Kullanıcı (Fermuar, boyut 20 cm, fiyat kutusu boş, miktarın
  // altında kırmızı "20 ₺"): "Fiyat miktarın altında kırmızı yazıyor, otomatik çekmesi gerekmez mi?"
  // v1.482'de yalnız renk seçilince renk kuralına bakılıyordu; ölçü fiyatı yalnız ipucuydu (kalem yine
  // doğru fiyatla ekleniyordu ama kutu boş görünüyordu). Artık renk/ölçü/para birimi değişince —
  // fiyat elle yazılmadıysa — görünen ölçülerin kural fiyatları TEK ise kutuya o yazılır; ölçüler
  // farklı fiyattaysa kutu renk/genel fiyatında kalır, farklı olanlar miktar altında ipucu olarak durur.
  const gorunenOlcuAnahtari = gosterilecekOlculer.join("|");
  useEffect(() => {
    if (!seciliUrun || !kRenk || kFiyatElle) return;
    const olcuFiyatlari = gosterilecekOlculer.map((b) => kuralFiyati(kRenk, b)).filter((k) => k.kaynak && k.kaynak !== "Genel" && k.fiyat > 0).map((k) => k.fiyat);
    const tekFiyat = olcuFiyatlari.length === gosterilecekOlculer.length && new Set(olcuFiyatlari).size === 1 ? olcuFiyatlari[0] : null;
    const f = tekFiyat != null ? tekFiyat : kuralFiyati(kRenk, null).fiyat;
    setKFiyat(f ? String(f) : "");
  }, [kRenk, gorunenOlcuAnahtari, kParaBirimi]);   // eslint-disable-line react-hooks/exhaustive-deps

  function stokMiktari(renk, beden) {
    if (!seciliUrun) return 0;
    // "" ile "Standart" aynı varyant (renksiz ürün, v1.478.0).
    const v = seciliUrun.variants.find((x) => stokAnahtarNrm(x.renk) === stokAnahtarNrm(renk) && stokAnahtarNrm(x.beden) === stokAnahtarNrm(beden));
    return v ? v.miktar : 0;
  }

  // KİMLİK ESASLI KALEM (v1.744.56 — kullanıcı: "Cari fişi ve sipariş seçicilerini de kimlik esaslı tamamla"). Bu form yalnız ürünün
  // MEVCUT varyantlarını sunar (renk listesi ve ölçü kutuları ürünün varyantlarından); üründe olmayan renk / ölçüye miktar girilemez.
  // Seçilen renk + ölçü tek varyanta denk geliyorsa fiş satırı o varyantın kimliğiyle gider (078). Aynı adla BİRDEN ÇOK varyant varsa
  // (eski veri: "40" hem Beden hem Boyut kaydında) ad hangisi olduğunu söylemez: kalem eklenmeden önce KAYIT sorulur (kayıt seçme
  // penceresi); seçilen kimlik fişe kadar taşınır, vazgeçilirse kalem EKLENMEZ. Kimlikler okunamıyorsa bugünkü yol (ad) aynen.
  // Soru bekleme içerdiği için ayrı adımda; değerler bekleme ÖNCESİ alınır (pencere açıkken form değiştirilemez).
  async function kalemEkle() {
    const u = seciliUrun, renk = kRenk, olculer = gosterilecekOlculer, miktarlar = kMiktarlar;
    if (u && renk) {
      const s = await ikizVaryantSor(u.id, renk, olculer.filter((x) => (parseFloat(miktarlar[x]) || 0) > 0), stokAnahtarNrm);
      if (!s.tamam) { showToast(`Kalem eklenmedi — "${s.vazgecilen}" için kayıt seçilmedi`); return; }
    }
    return kalemEkleGovde();
  }
  function kalemEkleGovde() {
    if (!seciliUrun || !kRenk) return showToast("Ürün ve renk seçin");
    const fiyat = parseFloat(kFiyat) || 0;
    // Ölçü başına fiyat: elle yazıldıysa o, yazılmadıysa ölçünün kuralı (yoksa kutudaki fiyat).
    const olcuFiyati = olcuBirimFiyati;
    // GÖSTERİLEN ölçüler üzerinden: çip seçimi kaldırılmış bir ölçünün eski miktarı kalemlere
    // sızmasın (ekranda görünmeyen bir satır eklenmesi, fişi sessizce bozardı).
    const eklenecekler = gosterilecekOlculer
      .map((b) => ({ beden: b, miktar: parseFloat(kMiktarlar[b]) || 0 }))
      .filter((x) => x.miktar > 0);
    if (eklenecekler.length === 0) return showToast("En az bir ölçüye miktar girin");

    // SİPARİŞE BAĞLI EKLEME (v1.516.0): giriş alanı bir sipariş satırından yüklendiyse (ve ürün/renk hâlâ o
    // satırınsa) her beden o bedenin sipariş kalemine bağlanır. Birden çok kalem aynı bedeni taşıyorsa (planlamada
    // bölünmüş) sırayla kalanları kadar dağıtılır; kalanı aşan miktar son kaleme "sipariş fazlası" olarak yazılır
    // (teslim yolundaki `fazlaGonderim` ile aynı). Siparişte olmayan bir bedene girilen miktar SERBEST satır olur.
    const bag = kSiparisBag && kSiparisBag.urunId === seciliUrun.id && stokAnahtarNrm(kSiparisBag.renk) === stokAnahtarNrm(kRenk) ? kSiparisBag : null;
    if (bag) {
      let sonrakiB = [...kalemler];
      let bagli = 0, serbest = 0;
      const satirEkle = (x, miktar, ek) => {
        const kimlik = ek && ek.kalemId;
        const i = sonrakiB.findIndex((k) => k.urunId === seciliUrun.id && k.renk === kRenk && k.beden === x.beden && (k.kalemId || null) === (kimlik || null) && !k.koliId);
        if (i >= 0) {
          sonrakiB = sonrakiB.map((k, j) => (j === i ? { ...k, miktar: stokYuvarla(k.miktar + miktar), birimFiyat: olcuFiyati(x.beden), paraBirimi: kParaBirimi,
            ...(kdvAktif ? { kdvOrani: kKdvDeger } : {}), ...(ek && ek.fazlaGonderim ? { fazlaGonderim: true } : {}) } : k));
          return;
        }
        sonrakiB = [...sonrakiB, {
          id: uid("fkalem"), urunId: seciliUrun.id, urunAd: seciliUrun.ad, birim: seciliUrun.birim || "",
          renk: kRenk, beden: x.beden, miktar, birimFiyat: olcuFiyati(x.beden), paraBirimi: kParaBirimi,
          ...(kdvAktif ? { kdvOrani: kKdvDeger } : {}), ...(ek || {}),
        }];
      };
      eklenecekler.forEach((x) => {
        const hedefler = bag.bedenler[x.beden] || [];
        if (!hedefler.length) { satirEkle(x, x.miktar, null); serbest++; return; }
        let kalan = x.miktar;
        hedefler.forEach((h, hi) => {
          if (kalan <= 0) return;
          // Fişte bu kaleme zaten eklenmiş miktar düşülür (aynı satır iki kez yüklenirse fazla sayılmasın).
          const fisteki = sonrakiB.filter((k) => k.kalemId === h.kalemId).reduce((t, k) => t + (k.miktar || 0), 0);
          const bos = Math.max(0, stokYuvarla(h.kalan - fisteki));
          const son = hi === hedefler.length - 1;
          const pay = son ? kalan : Math.min(kalan, bos);
          if (pay <= 0) return;
          satirEkle(x, stokYuvarla(pay), { kalemId: h.kalemId, siparis: bag.siparis, ...(pay > bos ? { fazlaGonderim: true } : {}) });
          kalan = stokYuvarla(kalan - pay);
          bagli++;
        });
      });
      setKalemler(sonrakiB);
      setKUrunId(""); setKUrunArama(""); setKRenk(""); setKMiktarlar({}); setKSeciliOlcu(""); setKFiyat(""); setKFiyatElle(false); setKSiparisBag(null);
      showToast(`${bag.siparis.siparisNo}: ${bagli} beden siparişe bağlı eklendi${serbest ? `, ${serbest} beden siparişte yok — serbest eklendi` : ""}`);
      return;
    }

    // Aynı ürün+renk+beden ikinci kez eklenirse YENİ SATIR açılmaz, miktar ARTIRILIR. Sipariş
    // formunda da aynı kural var; ayrışması, aynı fişte aynı bedenin iki kez görünmesi demekti.
    let sonraki = [...kalemler];
    let yeni = 0, birlesen = 0;
    eklenecekler.forEach((x) => {
      // SERBEST satır yalnız SERBEST satırla birleşir (v1.537.0 — son denetim): siparişe ya da koliye bağlı satıra
      // eklenirse elle girilen miktar o sipariş kalemine sayılıyordu (karşılanan 15/10, "fazla" işareti yok) ya da
      // koli içeriğini şişiriyordu. Bağlı yoldaki (yukarıda) eşleşme kuralının aynısı.
      const i = sonraki.findIndex((k) => k.urunId === seciliUrun.id && k.renk === kRenk && k.beden === x.beden && !k.kalemId && !k.koliId);
      if (i >= 0) {
        birlesen++;
        // Birleşen satırın oranı da son girilene döner (fiyat ve para birimiyle aynı kural).
        sonraki = sonraki.map((k, j) => (j === i ? { ...k, miktar: stokYuvarla(k.miktar + x.miktar), birimFiyat: olcuFiyati(x.beden), paraBirimi: kParaBirimi, ...(kdvAktif ? { kdvOrani: kKdvDeger } : {}) } : k));
      } else {
        yeni++;
        sonraki = [...sonraki, {
          id: uid("fkalem"), urunId: seciliUrun.id, urunAd: seciliUrun.ad, birim: seciliUrun.birim || "",
          renk: kRenk, beden: x.beden, miktar: x.miktar, birimFiyat: olcuFiyati(x.beden),
          // Satır kendi para birimini TAŞIR. Fişin ayarına bakıp sonradan çözmek, o ayar
          // değişince eski satırların anlamının da değişmesi demekti.
          paraBirimi: kParaBirimi,
          // Oran satırla birlikte YAZILIR (v1.501.0): eklendikten sonra değiştirilmez; yanlışsa satır silinip yeniden eklenir.
          ...(kdvAktif ? { kdvOrani: kKdvDeger } : {}),
        }];
      }
    });
    setKalemler(sonraki);
    // FORM TAMAMEN SIFIRLANIR (kullanıcı, 18 Eylül: "kalemlere ekle deyince ürünü sıfırla, yeni
    // kalem başka ürün olabilir"). `kUrunId` sıfırlanıyordu ama ARAMA KUTUSUNUN METNİ ve seçili
    // ölçü kalıyordu: ekranda hâlâ eski ürünün adı yazıyor, altında renk alanı yok — kullanıcı
    // "ürün seçili mi değil mi" diye bakmak zorunda kalıyordu.
    setKUrunId(""); setKUrunArama(""); setKRenk(""); setKMiktarlar({}); setKSeciliOlcu(""); setKFiyat(""); setKFiyatElle(false);
    if (birlesen > 0 && yeni > 0) showToast(`${yeni} kalem eklendi, ${birlesen} kalem birleştirildi`);
    else if (birlesen > 0) showToast(`${birlesen} kalem var olan satırla birleştirildi`);
    else showToast(`${yeni} kalem eklendi`);
  }

  function kalemSil(id) { setKalemler((k) => k.filter((x) => x.id !== id)); }
  // AYNI HÜCREDEKİ BİRDEN ÇOK KALEM (dört bölüm kapanışı, Z1). Bölünmüş sipariş kalemi (planlamada bir parçası üretime bağlanan,
  // kalanı stoktan) "Siparişten ekle" ile fişe İKİ ayrı kalem olarak gelir: aynı ürün + renk + beden, ayrı `kalemId`. Matris eskiden
  // hücrede yalnız İLKİNİ gösteriyordu (`find`); ikincisi görünmeden kaydediliyordu — kullanıcı 40'a 4 yazıyor, fiş 4 + 2 çıkarıyordu,
  // "×" de yalnız görünen kalemi siliyordu. Artık hücre toplamı gösterir; girilen yeni toplam kalemlere SIRAYLA dağıtılır: her kalem
  // en çok siparişten gelen kalanı (`siparisKalan`, yoksa mevcut miktarı) alır, artan son kaleme yazılır, 0'a düşen kalem fişten çıkar.
  // Her parçanın sipariş bağı (kalemId) korunur — karşılanan miktar doğru kaleme işlenir, aynı ürün iki kez düşmez.
  function hucreMiktarDagit(idler, yeni) {
    setKalemler((liste) => {
      const hucre = idler.map((id) => liste.find((x) => x.id === id)).filter(Boolean);
      if (hucre.length === 0) return liste;
      const pay = {};
      let kalan = yeni;
      hucre.forEach((x, i) => {
        const tavan = i === hucre.length - 1 ? kalan : Math.min(kalan, x.siparisKalan > 0 ? x.siparisKalan : (x.miktar || 0));
        pay[x.id] = stokYuvarla(Math.max(0, tavan));
        kalan = stokYuvarla(kalan - pay[x.id]);
      });
      return liste.filter((x) => !(x.id in pay) || pay[x.id] > 0).map((x) => (x.id in pay ? { ...x, miktar: pay[x.id] } : x));
    });
  }
  function hucreSil(idler) { setKalemler((k) => k.filter((x) => !idler.includes(x.id))); }
  function kalemDuzenle(id, alan, deger) {
    setKalemler((k) => k.map((x) => (x.id === id ? { ...x, [alan]: deger } : x)));
  }

  // Para birimi başına ara toplam — çevrimin girdisi ve kullanıcıya gösterilen döküm.
  const toplamlar = (() => {
    const m = {};
    kalemler.forEach((k) => {
      const pb = k.paraBirimi || "TRY";
      m[pb] = stokYuvarla((m[pb] || 0) + k.miktar * k.birimFiyat);
    });
    return Object.entries(m);
  })();

  // Kayıt para biriminden FARKLI olan para birimleri — kur bunlar için sorulur.
  const cevrilecekler = toplamlar.filter(([pb]) => pb !== paraBirimi).map(([pb]) => pb);

  // Fişin kayıt para birimindeki toplamı. Gereken kur yoksa `null` döner ve kayıt ENGELLENİR:
  // eksik kurla hesaplanan bir tutar, cariye sessizce yanlış borç yazmak olurdu.
  // KALEM KALEM çevrilir, para birimi başına toplayıp öyle değil. Cariye de kalem kalem
  // yazılıyor; önce toplayıp sonra çevirseydik buradaki toplam ile ekstredeki satırların
  // toplamı yuvarlama kadar ayrışır, "satırlar toplanmıyor" görünürdü.
  // KDV (v1.496.0, 077-kdv): Tanımlar'da açıksa satır matrahından KDV; `toplam` KDV DAHİL olur (peşin
  // sınırı ve "Fiş Toplamı" cariye yazılacak tutarla aynı olsun). Kapalıyken eskisi gibi.
  const kdvAktif = kdvAktifMi(firmaBilgileri);
  // SİPARİŞİN KDV ORANI FİŞE (v1.502.0 / v1.504.0): siparişe bağlı satır (kalemId + siparis) oranı taşımıyorsa
  // sipariş kaleminden alınır — koli okutma (237 derlenmiş dosya, oran burada eklenir) ve Depo > Sevkiyat'ın
  // açtığı fiş (başlangıç satırları) aynı yoldan. Satırda oran zaten varsa ona dokunulmaz.
  function siparisOraniniTasi(x) {
    if (!x || typeof x.kdvOrani === "number" || !x.kalemId || !x.siparis) return x;
    const sp = (siparisler || []).find((o) => o.id === x.siparis.id);
    const sk = sp ? (sp.kalemler || []).find((k) => k.id === x.kalemId) : null;
    return sk && typeof sk.kdvOrani === "number" ? { ...x, kdvOrani: sk.kdvOrani } : x;
  }
  const kalemOrani = (k) => kalemKdvOrani(k, stok, firmaBilgileri);
  const cevrimSonucu = (() => {
    let toplam = 0;
    const eksikler = new Set();
    const satirlar = [];
    kalemler.forEach((k) => {
      const c = paraCevirGenel(k.miktar * k.birimFiyat, k.paraBirimi || paraBirimi, paraBirimi, birlesikKurlar);
      if (c == null) { eksikler.add(k.paraBirimi || paraBirimi); return; }
      toplam += stokYuvarla(c);
      satirlar.push({ matrah: stokYuvarla(c), kdvOrani: kalemOrani(k) });
    });
    const kdv = kdvAktif ? kdvOzeti(satirlar) : null;
    return { toplam: kdv ? kdv.genelToplam : stokYuvarla(toplam), matrah: stokYuvarla(toplam), kdv, eksikler: [...eksikler] };
  })();
  const cevrimEksik = cevrimSonucu.eksikler.length > 0;

  // Kur kutusu HER ZAMAN "1 yabancı = ? TRY" yönünde sorulur. Çevrilecek taraf TRY ise sorulacak
  // yabancı para, kayıt para birimidir (800 TL'yi USD'ye bölmek için gereken kur "1 USD = ? TRY").
  function sorulacakYabanci(pb) {
    return pb !== "TRY" ? pb : (paraBirimi !== "TRY" ? paraBirimi : null);
  }
  // İki yabancı arasında çevrim (USD satır → EUR kayıt) İKİ kur ister; ikisi de sorulur.
  const kurAnahtarlari = Array.from(new Set(
    cevrilecekler.flatMap((pb) => [sorulacakYabanci(pb), paraBirimi !== "TRY" ? paraBirimi : null])
      .filter(Boolean)
  ));

  // Kaydet düğmesi önce onayı açar; asıl yazma `kaydetOnayli`da.
  function kaydet() {
    setOnayGoster(true);
  }

  function kaydetOnayli() {
    setOnayGoster(false);
    kaydetYaz();
  }

  // ÇİFT BASIŞ (v1.739.0, tek fiş defteri): kayıt sonucu BEKLENİR — yanıt gelene kadar ikinci basış yok sayılır (her çağıran için:
  // cari kartı, Sevkiyat Merkezi, Alış / Satış ekranı). Önce bu koruma yalnız 100'deki sarmalayıcıdaydı.
  const kaydediliyorRef = useRef(false);
  async function kaydetYaz() {
    if (kaydediliyorRef.current) return;
    if (kalemler.length === 0) return showToast("Fişte kalem yok");
    // Eksik kurla kaydetmek, cariye uydurma bir borç yazmak olurdu.
    if (cevrimEksik) {
      return showToast(`${cevrimSonucu.eksikler.join(", ")} → ${paraBirimi} kuru girilmeden fiş kaydedilemez`);
    }
    // PEŞİN TUTAR FİŞ TOPLAMINI AŞAMAZ: aşarsa cari ters yöne geçer ve "bu carinin bize borcu
    // var" gibi görünür. Fazla ödeme meşru bir işlem ama kendi kaydı olmalı, fişin içine
    // sıkıştırılmamalı.
    const pesinSayi = pesinHesap ? (parseFloat(pesinTutar) || 0) : 0;
    if (pesinHesap && pesinSayi <= 0) return showToast("Peşin tutar girin ya da hesabı boş bırakın");
    if (pesinSayi > cevrimSonucu.toplam + 0.001) {
      return showToast(`Peşin tutar fiş toplamını aşamaz (${cevrimSonucu.toplam.toLocaleString("tr-TR")} ${paraBirimi})`);
    }
    // HESAP PARA BİRİMİ FARKLIYSA KUR ŞART (v1.639.0, denetim): çevrim 078'de fişin kayıt kuruyla yapılır; kur yoksa
    // "1.000 USD = 1.000 TL" yazmak yerine durulur.
    if (pesinHesap) {
      const [tur0, id0] = pesinHesap.split(":");
      const h0 = (tur0 === "kasa" ? ((muhasebe && muhasebe.kasalar) || []) : ((muhasebe && muhasebe.bankalar) || [])).find((h) => h.id === id0);
      const hesapPB0 = h0 ? (h0.paraBirimi || "TRY") : paraBirimi;
      if (hesapPB0 !== paraBirimi && paraCevirGenel(pesinSayi, paraBirimi, hesapPB0, birlesikKurlar) == null) {
        return showToast(`Hesap ${hesapPB0}, fiş ${paraBirimi} — çevrim için kur girin (Kasa & Banka › Kurlar)`);
      }
    }
    kaydediliyorRef.current = true;
    try { await onKaydet({
      tarih, fisNo: fisNo.trim(), odemeSekli, vade: cekSenet ? vade : "",
      // `paraBirimi` fişin KAYIT para birimi; satırlar kendi para birimini taşımaya devam eder.
      // `kayitKurlari` da gönderilir: kayıt anındaki kur, fişin bir parçasıdır.
      paraBirimi, kayitKurlari: birlesikKurlar, defter, aciklama: aciklama.trim(),
      // Resmi oran fiş toplamından: kalem kalem yazılan hareketler aynı oranla çevrilir (078 son kalemde yuvarlamayı kapatır).
      resmi: (() => {
        const r = resmiAlanlari(defter, paraBirimi, cevrimSonucu.toplam, resmi, birlesikKurlar);
        return r.resmiPB && cevrimSonucu.toplam > 0 ? { pb: r.resmiPB, toplam: r.resmiTutar, oran: r.resmiTutar / cevrimSonucu.toplam } : null;
      })(),
      // KDV açıksa her kalem oranını TAŞIR (anlık kopya): ürünün oranı sonradan değişse de fiş değişmez.
      // `siparisKalan` yalnız formun dağıtım tavanı (hucreMiktarDagit) — kayda geçmez; fiş kalemi eskisiyle aynı alanları taşır.
      kalemler: kalemler.map(({ siparisKalan, ...k }) => (kdvAktif ? { ...k, kdvOrani: kalemOrani(k) } : k)),
      // Seçilen cari fişin bir parçası: pencere hangi cariyle açılmış olursa olsun, KAYIT
      // kullanıcının seçtiğine yazılır.
      cariId: seciliCariId,
      pesin: pesinHesap ? (() => {
        const [tur, id] = pesinHesap.split(":");
        const liste = tur === "kasa" ? ((muhasebe && muhasebe.kasalar) || []) : ((muhasebe && muhasebe.bankalar) || []);
        const hesap = liste.find((h) => h.id === id);
        return { hesapTur: tur, hesapId: id, hesapAd: hesap ? hesap.ad : "", tutar: pesinSayi, paraBirimi, hesapPB: hesap ? (hesap.paraBirimi || "TRY") : paraBirimi };
      })() : null,
    }); } finally { kaydediliyorRef.current = false; }
  }

  // PENCERE BAŞLIĞINA EYLEMLER (18 Eylül): Kaydet ve Vazgeç sağ üstte, Kapat'ın solunda. Formun
  // altındaki düğmeler DURUYOR — uzun formda göz aşağıdayken oraya bakılıyor. Aynı iş, aynı isim,
  // iki yerde: kafa karıştıran şey aynı işin iki farklı isimle durmasıdır, iki yerde olması değil.
  const kaydetPasif = kalemler.length === 0 || cevrimEksik || !seciliCariId;
  // KOLİDEKİ MALI DÜZ SATIRLA SATMA UYARISI (23 Eylül, v1.423.0): satış fişinde koliye bağlı olmayan
  // satır, SERBEST stoktan (stok − hazır kolilerdeki) fazlaysa mal kolidedir: düz satılırsa stok
  // düşer ama koliler "Hazır" kalır ve depo "serbest −N" gösterir (kullanıcının 152 çiftlik vakası).
  const koliUyarilari = tip !== "Satış" ? [] : (() => {
    const duz = new Map();
    kalemler.filter((k) => !k.koliId).forEach((k) => {
      const a = `${k.urunId}|${k.renk}|${k.beden}`;
      duz.set(a, (duz.get(a) || 0) + (k.miktar || 0));
    });
    const sonuc = [];
    duz.forEach((miktar, a) => {
      const [urunId, renk, beden] = a.split("|");
      const urun = (stok || []).find((u) => u.id === urunId);
      const v = urun && (urun.variants || []).find((x) => x.renk === renk && x.beden === beden);
      const kolide = (koliler || []).filter((kl) => (kl.durum || "Hazır") === "Hazır")
        .reduce((t, kl) => t + (kl.kalemler || []).filter((kk) => kk.urunId === urunId && kk.renk === renk && kk.beden === beden)
          .reduce((x, kk) => x + (kk.adet || 0), 0), 0);
      const serbest = stokYuvarla(((v && v.miktar) || 0) - kolide);
      if (kolide > 0 && miktar > serbest) sonuc.push(`${urun ? urun.ad : ""} ${renk} ${beden}: ${miktar} çift düz satırda, serbest ${Math.max(0, serbest)} (kolide ${kolide})`);
    });
    return sonuc;
  })();
  // BAYAT KAYDET (22 Eylül, v1.408.0, denetim 18 C): başlıktaki Kaydet ve Ctrl+S, efektin SON
  // çalıştığı çizimdeki `kaydet`i çağırıyordu. Efekt tarih, fiş no, ödeme şekli, vade ve peşine
  // bağlı DEĞİLDİ: kalemden sonra bunlar değiştirilip Ctrl+S'ye basılınca fiş ESKİ değerlerle
  // kaydediliyordu (kanıt: "SONRADAN-NO" + Havale/EFT → AF-… + Nakit). Alttaki düğme doğruydu.
  // Artık çubuk her zaman GÜNCEL fonksiyonu çağırıyor; efekt yalnız görünen şey (etiket, pasiflik)
  // değişince yeniden bildiriyor.
  const kaydetRef = useRef(kaydet);
  kaydetRef.current = kaydet;
  const vazgecRef = useRef(onVazgec);
  vazgecRef.current = onVazgec;
  useEffect(() => {
    if (!pencereId) return undefined;
    pencereEylemleriBildir(pencereId, [
      { tur: "kaydet", ad: alisMi ? "Alış Fişini Kaydet" : "Satış Fişini Kaydet", onClick: () => kaydetRef.current(), pasif: kaydetPasif,
        ipucu: kaydetPasif ? "Önce cari ve en az bir kalem gerekli" : "Fişi kaydet" },
      { tur: "vazgec", onClick: () => vazgecRef.current && vazgecRef.current(), ipucu: "Fişi kaydetmeden kapat" },
    ]);
    return () => pencereEylemleriBildir(pencereId, []);
  }, [pencereId, kaydetPasif, alisMi]);

  // BÖLÜM ÇİZGİLERİ KALINLAŞTIRILDI (23 Eylül, v1.424.0 — kullanıcı: "masaüstü için ekranı
  // toparladım, ekran 3 bölüm, bölümleri ayıran çizgileri belirginleştirelim ve kalınlaştıralım").
  // Üç ana bölüm — üst bilgi şeridi, Kalem Ekle, kalem tablosu — aynı koyu 2px kenarlık ve hafif
  // gölgeyle ayrılıyor; aralarındaki boşluk (gap) da büyüdü.
  const BOLUM_KENAR = "2px solid var(--erp-brown)";
  const BOLUM_GOLGE = "0 1px 3px rgba(74,54,37,0.08)";
  // KOLİYİ FİŞE EKLE — ORTAK (23 Eylül, v1.426.0): hem "Koli barkodu okut" hem "Siparişten seç"
  // altındaki koli listesi AYNI fonksiyonu çağırıyor — biri düzelince ikisi de düzelsin.
  function koliyiFiseEkle(koli) {
    if ((koli.durum || "Hazır") === "Sevk edildi") return showToast(`${koli.kod} zaten sevk edilmiş${koli.sevkFisNo ? ` (${koli.sevkFisNo})` : ""}`);
    if (kalemler.some((k) => k.koliId === koli.id)) return showToast(`${koli.kod} zaten fişte`);
    const koliCari = koliCarisiniCoz(koli, siparisler, uretim);
    if (!seciliCariId && koliCari) { setSeciliCariId(koliCari); }   // başlık useEffect ile güncellenir
    else if (seciliCariId && koliCari && koliCari !== seciliCariId) {
      const c = (cariler || []).find((x) => x.id === koliCari);
      return showToast(`${koli.kod} başka bir carinin kolisi (${c ? c.unvan : "?"}) — bu fişe eklenmedi`);
    }
    const { satirlar: koliSatirlari, siparis, yol, uyarilar } = koliKalemleriniFisSatirinaCevir(koli, { siparisler, uretim, stok, mevcutKalemler: kalemler });
    const satirlar = koliSatirlari.map(siparisOraniniTasi);
    if (!satirlar.length) return showToast(`${koli.kod} boş`);
    // SİPARİŞTEN YÜKLÜ SATIRLAR "KALAN"DIR (23 Eylül, v1.422.0): sipariş kartından açılan fişte
    // kalan kalemler hazır geliyor; koli aynı sipariş satırını karşılıyorsa o satırdan DÜŞÜLÜR,
    // ikinci kez eklenmez (testte 2+2=4 satır, çift teslim çıkmıştı).
    // YALNIZ TAŞAN KADAR (v1.508.0): önce koli satırının miktarı aynı kalemin kolisiz satırından HER ZAMAN
    // düşülüyordu. Kolide/kolisiz ayrımıyla "Kolisiz kalanı ekle" artık yalnız kolisiz payı ekliyor; sonra
    // koliler eklenince o gerçek kolisiz satır da siliniyor, kalan yeniden görünüyordu (senaryo yakaladı).
    // Artık kalem toplamı siparişin kalanını AŞARSA yalnız aşan kadar düşülür (fiş kalanın tamamıyla dolu
    // açıldığında eski davranışın aynısı).
    const siparisKalemKalani = (r) => {
      const sp = r.siparis ? (siparisler || []).find((o) => o.id === r.siparis.id) : null;
      const k = sp ? (sp.kalemler || []).find((x) => x.id === r.kalemId) : null;
      return k ? stokYuvarla((k.miktar || 0) - (k.karsilanan || 0)) : null;
    };
    setKalemler((o) => {
      const tumu = [...o, ...satirlar];
      const kalan = o.map((r) => {
        if (r.koliId || !r.kalemId) return r;
        const dusen = satirlar.filter((x) => x.kalemId === r.kalemId).reduce((t, x) => t + x.miktar, 0);
        if (!(dusen > 0)) return r;
        const sinir = siparisKalemKalani(r);
        const toplam = tumu.filter((x) => x.kalemId === r.kalemId).reduce((t, x) => t + (x.miktar || 0), 0);
        const tasan = sinir == null ? dusen : Math.max(0, stokYuvarla(toplam - sinir));
        return tasan > 0 ? { ...r, miktar: stokYuvarla(r.miktar - Math.min(tasan, r.miktar)) } : r;
      }).filter((r) => r.miktar > 0);
      return [...kalan, ...satirlar];
    });
    showToast(`${koli.kod} eklendi · ${satirlar.length} satır${siparis ? ` · ${siparis.siparisNo} (${yol})` : " · serbest"}${uyarilar.length ? ` · ⚠ ${uyarilar[0]}` : ""}`);
    return true;
  }


  return (
    // RENKLİ FORM (v1.663.5): kutular fişin renginde çerçeveli (satış mavi, alış kahve) — 100 .renkli-form.
    <div className="renkli-form" data-stok-fisi-formu={tip} style={{ display: "grid", gap: 16, "--hrk-renk": HAREKET_TIPI_RENK[tip] || "var(--erp-accent)" }}>
      {/* KAYDET / VAZGEÇ ÜSTTE (v1.520.0 — kullanıcı: "Fiş formunda da kaydet vazgeç üstte olsun"; sipariş
          formunda v1.519.0). Kaydetmeden önceki ONAY PANELİ ve koli uyarısı da burada: "Kaydet"e basan kişi
          sonucu düğmenin olduğu yerde görür, sayfanın dibine kaydırmaz. Kalem girişindeki yeşil "Ekle" ile
          kayıt düğmesi artık yan yana gelmiyor. */}
      {(koliUyarilari.length > 0 || onayGoster) && (
      <div data-fis-eylemler="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {koliUyarilari.length > 0 && (
          <div data-fis-koli-uyarisi="1" style={{ flexBasis: "100%", fontSize: 12, color: "var(--erp-danger)", background: "#FBEFEA", border: "1px solid #E4B8A8", borderRadius: "var(--erp-r-md)", padding: "6px 10px" }}>
            ⚠ Bu mal kolide. Koliyi okutmadan düz satarsanız stok düşer ama koliler "Hazır" kalır.
            {" "}{koliUyarilari.join(" · ")}
          </div>
        )}
        {/* ONAY PANELİ (23 Eylül, v1.431.0): kaydetmeden önce stok etkisinin özeti. Sipariş
            kartındaki alış teslim formundan taşındı — orada kullanıcının isteğiyle konmuştu ve
            alış tek ekrana geçerken kaybolmaması istendi. Matris (ürün satır, beden sütun) proje
            kuralı: düz liste beş bedenli modeli beş kez yazar, asıl soru tekrarın altında kaybolur.
            VERİ HATASI BARİYERİ: kalemin ürünü stokta tam olarak bir kez bulunmuyorsa kayıt
            engelleniyor — yoksa hareket hiçbir karta işlemez ya da yanlış karta işler. */}
        {onayGoster && (() => {
          const isaret = alisMi ? "+" : "-";
          const kontrollu = kalemler.map((k) => ({
            k, eslesenSayisi: (stok || []).filter((p) => p.id === k.urunId).length,
          }));
          const hataliVarMi = kontrollu.some((x) => x.eslesenSayisi !== 1);
          const ix = {};
          const satirlar = [];
          kontrollu.forEach(({ k }) => {
            const a = `${k.urunId}|${k.renk || ""}`;
            if (!(a in ix)) { ix[a] = satirlar.length; satirlar.push({ ad: k.urunAd, renk: k.renk || "", birim: k.birim || "", hucreler: {}, toplam: 0 }); }
            const st = satirlar[ix[a]];
            st.hucreler[k.beden || ""] = stokYuvarla((st.hucreler[k.beden || ""] || 0) + (k.miktar || 0));
            st.toplam = stokYuvarla(st.toplam + (k.miktar || 0));
          });
          const matris = satirlar.filter((r) => Object.keys(r.hucreler).length > 1);
          const tekil = satirlar.filter((r) => Object.keys(r.hucreler).length <= 1);
          const bedenler = bedenSirala(Array.from(new Set(matris.flatMap((r) => Object.keys(r.hucreler)))));
          const hatalilar = kontrollu.filter((x) => x.eslesenSayisi !== 1);
          return (
            <div data-fis-onay="1" style={{ flexBasis: "100%", background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F",
              borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)", marginBottom: 6 }}>
                Şunu onaylıyor musunuz? Aşağıdaki ürünlerin stoğu değişecek:
              </div>
              {cari && (
                <div style={{ fontSize: 11, color: "var(--erp-text-2)", marginBottom: 6 }}>
                  <b>{cari.unvan}</b> · Cari hareketi <b>{defter === "Muhasebe" ? "hem Genel hem Resmi deftere" : `${defter} defterine`}</b> işlenecek.
                </div>
              )}
              <div style={{ display: "grid", gap: 6, marginBottom: 8 }}>
                {matris.length > 0 && (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-warn)", textAlign: "left", padding: "2px 8px 2px 0" }}>ÜRÜN</th>
                          {bedenler.map((b) => (
                            <th key={b} className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-warn)", textAlign: "center", padding: "2px 7px" }}>{olcuGoster(b, "Miktar")}</th>
                          ))}
                          <th className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-warn)", textAlign: "right", padding: "2px 0 2px 10px" }}>TOP.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {matris.map((r, ri) => (
                          <tr key={ri} data-fis-onay-satir={r.ad}>
                            <td style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px 2px 0", whiteSpace: "nowrap" }}>
                              {r.ad}<span className="mono" style={{ fontSize: 11, fontWeight: 400, color: "#7A3B22" }}> · {r.renk}</span>
                            </td>
                            {bedenler.map((b) => (
                              <td key={b} className="mono" style={{ fontSize: 12, textAlign: "center", padding: "2px 7px", color: r.hucreler[b] ? "var(--erp-text)" : "#B9A88C" }}>
                                {r.hucreler[b] ? `${isaret}${r.hucreler[b]}` : "–"}
                              </td>
                            ))}
                            <td className="mono" style={{ fontSize: 12, fontWeight: 700, textAlign: "right", padding: "2px 0 2px 10px", whiteSpace: "nowrap" }}>
                              {isaret}{r.toplam} <span style={{ fontSize: 10, fontWeight: 400, color: "#7A3B22" }}>{r.birim}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {tekil.map((r, ri) => (
                  <div key={ri} data-fis-onay-satir={r.ad} className="mono" style={{ fontSize: 12 }}>
                    <b>{r.ad}</b>{r.renk ? ` · ${r.renk}` : ""}: {isaret}{r.toplam} {r.birim}
                  </div>
                ))}
                {hatalilar.map((x, i) => (
                  <div key={i} className="mono" style={{ fontSize: 11, color: "var(--erp-warn)", fontWeight: 700 }}>
                    ⚠ {x.k.urunAd} · {x.k.renk} {x.k.beden} —{" "}
                    {x.eslesenSayisi === 0 ? "stokta bu ürün bulunamadı!" : `stokta bu id'ye sahip ${x.eslesenSayisi} ürün var — veri hatası!`}
                  </div>
                ))}
              </div>
              {hataliVarMi && (
                <div style={{ fontSize: 12, fontWeight: 700, color: "#9C3D3D", marginBottom: 8, padding: "6px 8px", background: "#FCEAEA", borderRadius: "var(--erp-r-sm)" }}>
                  ⚠ Yukarıdaki veri hatası nedeniyle kaydetme engellendi. Sorunlu kalemi fişten çıkarıp
                  yalnız hatasız kalemleri kaydedin — sorunlu kaydı bildirin.
                </div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" data-fis-onay-evet="1" className="btn-primary" style={{ padding: "6px 12px", fontSize: 12 }}
                  onClick={kaydetOnayli} disabled={hataliVarMi}>
                  Evet, Onayla ve Kaydet
                </button>
                <button type="button" data-fis-onay-vazgec="1" className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12 }}
                  onClick={() => setOnayGoster(false)}>
                  Vazgeç, Düzenlemeye Dön
                </button>
              </div>
            </div>
          );
        })()}
      </div>
      )}
      {/* EKRAN DÜZENİ (v1.522.0): fiş dört bloktan oluşuyor — sıralanır, genişliği seçilir, gizlenir (387 `DuzenAlani`,
          tanimlar.ekranDuzenleri.fisFormu). Üstteki onay/koli uyarısı düzen dışında: kaydetmenin sonucu hep en üstte. */}
      <DuzenAlani ekran="fisFormu" aralik={16} bloklar={[
        { id: "baslik", ad: "Fiş bilgileri", gizlenemez: true, icerik: (<>
      <div style={{ background: "var(--erp-panel)", border: `2px solid ${ana}`, borderRadius: "var(--erp-r-md)", padding: "10px 12px", boxShadow: BOLUM_GOLGE }}>
        {/* MOR KAYIT ŞERİDİ (v1.625.0 — kullanıcı: "Tüm kaydetler üst mor şeritte olsun"): fişin adı, para birimi,
            defter ve Kaydet · Vazgeç zaten tek satırdaydı (v1.520.0); satır kartlardaki mor şerit görünümünü aldı. */}
        <div data-fis-kayit-seridi="1" style={{ ...MOR_SERIT_STIL, display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap", padding: "6px 10px" }}>
          <Receipt size={16} color={ana} />
          <span style={{ fontSize: 14, fontWeight: 700, color: ana }}>
            {alisMi ? "Cariden Alış Fişi" : "Cariye Satış Fişi"}
          </span>
          <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
            {alisMi ? "mal stoğa girer, cariye borç yazılır" : "mal stoktan çıkar, cariye alacak yazılır"}
            {" · sipariş oluşturmaz"}
          </span>
          {/* PARA BİRİMİ VE DEFTER SAĞ ÜSTTE, KÜÇÜK (kullanıcı, 18 Eylül: "cari defteri ve
              p.birimini ufaltıp sağ üste koy"). İkisi de FİŞİN TAMAMINI ilgilendiren ayar, kalem
              kalem değişmiyor; alan satırında yer kaplıyor ve her fişte göze giriyorlardı. Asıl iş
              ürün/renk/miktar. */}
          <div style={{ marginLeft: "auto", display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
            <select value={paraBirimi} data-fis-pb="1"
              onChange={(e) => { setParaBirimi(e.target.value); setKParaBirimi(e.target.value); setParaBirimiElle(true); }}
              title="Fiş cariye bu para biriminde yazılır; farklı para birimindeki satırlar buna çevrilir"
              style={{ padding: "3px 6px", fontSize: 11, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", background: "#fff" }}>
              {Object.keys(PARA_SEMBOLU).map((pb) => <option key={pb} value={pb}>{pb} {PARA_SEMBOLU[pb]}</option>)}
            </select>
            <select value={defter} data-fis-defter="1" onChange={(e) => setDefter(e.target.value)}
              title="Fişin yazılacağı cari defteri"
              style={{ padding: "3px 6px", fontSize: 11, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", background: "#fff" }}>
              <option value="Genel">Genel</option>
              <option value="Resmi">Resmi</option>
              <option value="Muhasebe">Muhasebe (ikisine de)</option>
            </select>
            <span data-fis-resmi="1" style={{ display: "contents" }}>
              <ResmiTutarAlani defter={defter} anaPB={paraBirimi} anaTutar={cevrimSonucu.toplam} kurlar={birlesikKurlar}
                deger={resmi} onDegis={(d) => setResmi((o) => ({ ...o, ...d }))} />
            </span>
            {/* KAYDET / VAZGEÇ BAŞLIK SATIRINDA (v1.520.0 — kullanıcı: "Fiş formunda da kaydet vazgeç üstte olsun",
                ardından "başlığın sağına gelsin, ekran toparlanır"). Fişin adı, para birimi, defter ve kayıt tek
                satırda; kalem girişindeki yeşil "Ekle"den uzak. Kaydetmeden önceki onay kutusu hemen altta açılır. */}
            {/* Kalem sayacı düğmenin yanında: "kaydedeceğim fişte kaç kalem var" kaydetmeden önce görülsün. */}
            <span data-fis-kalem-sayaci="1" className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)", whiteSpace: "nowrap" }}>{kalemler.length} kalem</span>
            <button className="btn-primary btn-save" data-fis-kaydet="1" style={{ background: ana, padding: "5px 12px", fontSize: 12 }} disabled={kalemler.length === 0 || cevrimEksik || !seciliCariId} onClick={kaydet}
              title={cari ? `${cari.unvan} · ${kalemler.length} kalem` : undefined}>
              <Save size={13} /> {alisMi ? "Alış Fişini Kaydet" : "Satış Fişini Kaydet"}
            </button>
            <button className="btn-ghost" data-fis-vazgec="1" style={{ padding: "5px 10px", fontSize: 12 }} onClick={onVazgec}><X size={13} /> Vazgeç</button>
          </div>
        </div>

        {/* `repeat(N, ...)` SABİT sütun sayısı demekti: beş alan × 125px = 625px, dar ekranda
            satır sarmalanmıyor, tüm pencere yana taşıyordu (telefonda Ödeme Şekli ekran dışında
            kalıyordu). `auto-fit` sütun sayısını genişliğe göre kendi seçer; geniş ekranda yine
            tek satır çıkar. */}
        {/* TOPARLANMIŞ ÜST SATIR (kullanıcı, 18 Eylül: "çok boş alan var, dağılmasına gerek yok,
            ekranı toparla"). `1fr` alanları ekran genişliğine YAYIYORDU: dört alan geniş ekranda
            400px'e kadar uzuyor, aralarında okunmayan boşluk kalıyordu. `max-content` alanı
            içeriği kadar tutuyor; dar ekranda `auto-fit` yine alt satıra sarıyor. */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
          {/* CARİ SEÇİMİ EN BAŞTA: fişin kime yazılacağı, tarihten de fiş numarasından da önce
              gelen karar. Depo'dan açıldığında malzemenin varsayılan tedarikçisi seçili gelir,
              kullanıcı başka bir cariye çevirebilir. */}
          {/* CARİ SEÇİCİ YALNIZ GEREKİRSE (kullanıcı, 18 Eylül: "cari içinden giriş yapıldığı için
              üstte cari adı var, tedarikçiyi kaldır"). Cari kartından açıldığında cari zaten belli
              ve başlıkta yazıyor; aynı bilgiyi ikinci kez seçtirmek satırı boşuna dolduruyordu.
              Depo/stok yolundan açıldığında cari boş gelir — o zaman seçici çıkar. */}
          {!seciliCariId && (
          <Field label={alisMi ? "Tedarikçi" : "Müşteri"}>
            {/* ARAMALI (v1.622.0 — kullanıcı: "Fiş ekranlarında da müşteri seçimi aramalı olsun"):
                sipariş formundaki seçicinin aynısı; ünvan / kod / telefonla süzülür. */}
            <CariSecici
              cariler={(cariler || []).filter((c) => !c.pasif)}
              deger={seciliCariId}
              onDegis={setSeciliCariId}
              veriAdi="data-fis-cari"
              title={alisMi ? "Alışın yapılacağı cari" : "Satışın yapılacağı cari"}
              placeholder={alisMi ? "Tedarikçi ara: ünvan, kod, telefon…" : "Müşteri ara: ünvan, kod, telefon…"}
              minGenislik={220}
            />
          </Field>
          )}
          <Field label="Fiş Tarihi" genislik={150}>
            <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} style={inputStyle} />
          </Field>
          <Field label="Fiş No" genislik={160}>
            <input value={fisNo} onChange={(e) => setFisNo(e.target.value)} placeholder="Boşsa sistem üretir" style={inputStyle} />
          </Field>
          <Field label="Ödeme Şekli" genislik={140}>
            <select value={odemeSekli} onChange={(e) => setOdemeSekli(e.target.value)} style={inputStyle}>
              {ODEME_SEKILLERI.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          {cekSenet && (
            <Field label="Vade Tarihi" genislik={150}>
              <input type="date" value={vade} onChange={(e) => setVade(e.target.value)} style={inputStyle} />
            </Field>
          )}
          {/* PEŞİN KISIM. ÇEK/SENETTE GÖSTERİLMİYOR: orada kasadan para ÇIKMAZ, para vadesinde
              hareket eder ve çekler kendi defterinde takip ediliyor. */}
          {!cekSenet && (
            <>
              <Field label={tip === "Alış" ? "Peşin Ödendi (kasa/banka)" : "Peşin Tahsil (kasa/banka)"} genislik={200}>
                <select
                  value={pesinHesap}
                  onChange={(e) => {
                    setPesinHesap(e.target.value);
                    // Hesap seçilince tutar fişin TOPLAMIYLA doluyor: en sık durum peşinin
                    // tamamı. Kısmi ödeme isteyen üzerine yazıyor — sıfırdan doldurtmak, tam
                    // ödemeyi de elle yazdırmak demekti.
                    if (e.target.value) setPesinTutar(String(cevrimSonucu.toplam || ""));
                    else setPesinTutar("");
                  }}
                  title="Boş bırakılırsa para hareket etmez, yalnız cari borcu yazılır"
                  style={inputStyle}
                >
                  <option value="">Peşin yok (açık hesap)</option>
                  {/* Hesabın para birimi fişinkinden farklıysa tutar KURLA çevrilerek yazılır (v1.639.0, denetim; önce USD fişin
                      peşini TL kasaya çevrimsiz 1.000 (TL) yazıyordu). Kur yoksa kayıt reddedilir (aşağıda `kaydet`). */}
                  {((muhasebe && muhasebe.kasalar) || []).map((k) => (
                    <option key={`kasa:${k.id}`} value={`kasa:${k.id}`}>Kasa: {k.ad}</option>
                  ))}
                  {((muhasebe && muhasebe.bankalar) || []).map((b) => (
                    <option key={`banka:${b.id}`} value={`banka:${b.id}`}>Banka: {b.ad}</option>
                  ))}
                </select>
              </Field>
              {pesinHesap && (
                <Field label={`Peşin Tutar (${paraBirimi})`} genislik={130}>
                  <input
                    type="number" step="any" min="0"
                    value={pesinTutar}
                    onChange={(e) => setPesinTutar(e.target.value)}
                    title="Fişin tamamı peşin değilse buraya peşin kısmı yazın"
                    style={inputStyle}
                  />
                </Field>
              )}
            </>
          )}
        </div>
      </div>

        </>) },
        { id: "aciklama", ad: "Açıklama", icerik: (<>
      {/* AÇIKLAMA FİŞ BİLGİLERİNİN ALTINDA (v1.520.0): belgenin kendi bilgisi, kalemlerden önce (sipariş formuyla aynı standart). */}
      <div style={{ background: "#fff", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: "8px 14px" }}>
        <Field label="Açıklama">
          <input
            value={aciklama}
            onChange={(e) => setAciklama(e.target.value)}
            placeholder={`Opsiyonel — boş kalırsa "${alisMi ? "Cariden Alış" : "Cariye Satış"} fişi" yazılır`}
            style={inputStyle}
          />
        </Field>
      </div>

        </>) },
        { id: "kalemEkle", ad: "Kalem ekle · siparişten seç", icerik: (<>
      {/* ---- KALEM EKLEME ----
          İKİ SÜTUN (23 Eylül, v1.427.0 — kullanıcı: "masaüstü için ekran alt alta yığılmış, sağ
          taraf boş, toparla"). Geniş ekranda SOL sütun elle kalem girişi (ürün/renk/ölçü/fiyat →
          Kalemlere Ekle), SAĞ sütun hazır kaynaklardan ekleme (koli okut + fişteki koliler +
          Siparişten seç). İkisi ayrı iş: biri tek tek yazarak, öteki hazır olanı seçerek. Dar
          ekranda (<900px) tek sütuna iniyor — `minmax` + `auto-fit` ile, medya sorgusu olmadan. */}
      <div style={{ background: "#fff", border: BOLUM_KENAR, borderRadius: "var(--erp-r-md)", padding: 14, boxShadow: BOLUM_GOLGE }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)", marginBottom: 10 }}>Kalem Ekle</div>
        {/* IZGARA → ESNEK (v1.489.0): eşit iki sütunda kalem satırı 559 px'e sıkışıyor, miktar + asorti +
            fiyat + Ekle sığmıyordu. Sol taraf geniş (960 px temel: ürün+renk+asorti…Ekle ≈950 px, "ekran büyükse
            tümü tek satırda" — v1.490.0), koli sütunu dar (300 px temel);
            yan yana sığmazsa koli sütunu alta iner. */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "flex-start" }}>
        <div ref={kalemEkleAlaniRef} style={{ flex: "1 1 960px", minWidth: 0 }}>
        {/* SİPARİŞ SATIRINDAN YÜKLENDİ (v1.516.0): hangi siparişin hangi satırının girildiği ve bağın kaldırılabildiği
            şerit. Ürün ya da renk değişirse bağ uygulanmaz (şerit de kaybolur) — başka bir mal o siparişe yazılmasın. */}
        {kSiparisBag && seciliUrun && kSiparisBag.urunId === seciliUrun.id && stokAnahtarNrm(kSiparisBag.renk) === stokAnahtarNrm(kRenk) && (
          <div data-kalem-siparis-bagi={kSiparisBag.siparis.siparisNo} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 11, marginBottom: 8, padding: "5px 8px", borderRadius: "var(--erp-r-sm)", background: "#3D6B8A1A", color: "var(--erp-info)" }}>
            <ClipboardList size={12} />
            <span><b className="mono">{kSiparisBag.siparis.siparisNo}</b> satırından: kalan adetler kutularda — asorti ya da elle değiştirip Ekle'ye basın, satırlar siparişe bağlı eklenir</span>
            <button type="button" className="btn-ghost" data-kalem-siparis-bagi-kaldir="1" style={{ marginLeft: "auto", padding: "1px 8px", fontSize: 11 }}
              onClick={() => setKSiparisBag(null)}>bağı kaldır</button>
          </div>
        )}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10, alignItems: "flex-start" }}>
          {/* ÜRÜN — YAZARAK ARANIR (kullanıcı, 18 Eylül: "stok ve renk seçmeli ve yazarak da
              aratmak gerek"). Açılır listede 18 ürün varken bile aranan şeyi bulmak kaydırmayla
              oluyordu; 100 üründe imkânsız olur. `datalist` yazdıkça süzüyor ama dokunarak seçmeyi
              de bırakıyor. Seçilen etiket ürün kimliğine çevriliyor; aynı adda iki ürün varsa
              etiketteki kategori/birim ayırıyor. */}
          <Field label="Ürün">
            <input
              value={kUrunArama}
              data-urun-arama="1"
              list="fis-urun-listesi"
              placeholder="Ürün adı yazın ya da seçin"
              onChange={(e) => {
                const metin = e.target.value;
                setKUrunArama(metin);
                const bulunan = secilebilirler(stok, kUrunId)
                  .find((p) => secenekEtiketi(p, p.ad) === metin || p.ad === metin);
                if (bulunan) urunSec(bulunan.id);
                else if (kUrunId) { setKUrunId(""); setKRenk(""); setKMiktarlar({}); setKSeciliOlcu(""); }
              }}
              // TEK SATIRA SIĞSIN (v1.487.0). Kullanıcı (telefon, Boyut seçmeli üründe fiyat alt satıra
              // düşmüş): "Satır aşağı kayıyor yine." Ürün 190 + renk 130 + boyut 130 + fiyat 90+74
              // ≈ 720 px, telefonda kutu içi ~690 px. Genişlikler daraltıldı (v1.488.0: Ekle da satırda — ürün 150, renk 104); ad uzunsa
              // kutuda kayar, seçilen ürün zaten altta renk/ölçü ile teyit ediliyor.
              style={{ ...inputStyle, width: 150 }}
            />
            <datalist id="fis-urun-listesi">
              {/* Tedarikçi kodu seçeneğin ETİKETİNDE (v1.744.370 — kullanıcı: "tedarikçi kodundan da aratabileyim"): tarayıcı
                  öneriyi değerde ve etikette arar; seçilince kutuya yine DEĞER (ürün adı) yazılır, eşleştirme bozulmaz. */}
              {secilebilirler(stok, kUrunId).map((p) => (
                <option key={p.id} value={secenekEtiketi(p, p.ad)} {...(tedarikciKoduMetni(p) ? { label: `Ted. kodu: ${tedarikciKoduMetni(p)}` } : {})} />
              ))}
            </datalist>
            {alisMi && seciliUrun && tedarikciKoduAlis(seciliUrun, seciliCariId) && (
              <div style={{ marginTop: 4 }}><TedarikciKoduRozeti kod={tedarikciKoduAlis(seciliUrun, seciliCariId)} veri="giris" /></div>
            )}
          </Field>
          {seciliUrun && !renkSorulmaz && (
            <Field label={renkBasligi(seciliUrun)}>
              {/* Renk de yazarak aranıyor: çok renkli hammaddede (deri) liste uzuyor. */}
              <input
                value={kRenk}
                data-renk-arama="1"
                list="fis-renk-listesi"
                placeholder={`${renkBasligi(seciliUrun)} yazın ya da seçin`}
                onChange={(e) => { setKRenk(e.target.value); setKMiktarlar({}); setKSeciliOlcu(""); }}
                style={{ ...inputStyle, width: 104 }}
              />
              <datalist id="fis-renk-listesi">
                {renkSecenekleri.map((r) => <option key={r} value={r} />)}
              </datalist>
            </Field>
          )}
          {/* ÖLÇÜ RENGİN YANINDA (kullanıcı, 18 Eylül: "boyutu rengin yanına koy"). Ürün → renk →
              ölçü, seçim sırasıyla aynı hizada: göz soldan sağa akıyor, fiyat ve miktar sonra
              geliyor. Önce miktar kutularının yanındaydı ve seçim sırası kırılıyordu. */}
          {kRenk && olcuSecmeli && (
            <Field label={seciliUrun.olcuTipi || "Ölçü"}>
              <select value={kSeciliOlcu} data-olcu-secici="1"
                onChange={(e) => {
                  // Ölçü değişince eskisinin miktarı temizlenir: kapanan kutudaki sayı
                  // görünmez bir yerde beklemesin.
                  setKMiktarlar({});
                  setKSeciliOlcu(e.target.value);
                }}
                style={{ ...inputStyle, width: 100, padding: "8px 4px" }}>
                <option value="">{(seciliUrun.olcuTipi || "Ölçü").toLocaleLowerCase("tr-TR")} seçin</option>
                {bedenSecenekleri.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </Field>
          )}
          {/* MİKTAR + TOPLAM + FİYAT + EKLE TEK GRUP (v1.489.0). Kullanıcı (Mt276, 5 beden; fiyat ve Ekle
              alt satırlarda, asorti arada): "Miktarın yanına toplam miktar yazsın, yanına br fiyat ve
              ekle sığsın. Bi altta asorti olsun. Ekranı verimli kullanalım." Dört parça bir bütün:
              grup ürün/renk'in yanına sığıyorsa orada, sığmıyorsa BÜTÜN OLARAK alt satıra iner (telefonda
              ürün+renk üstte, miktar…Ekle altta); fiyat/Ekle kutulardan kopup üçüncü satıra düşmez.
              Çok bedenli üründe (7+) grup da sığmazsa içeride sarar. */}
          <div data-kalem-grup="1" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
          {/* ASORTİ MİKTARIN SOLUNDA, DAR (v1.489.0). Kullanıcı: "Asortiyi miktarın sağına alalım ve
              daralsın", ardından "Miktarın solu, yanlış yazdım. İlerleme soldan sağa": önce asorti
              seçilir, kutular dolar, sonra fiyat ve Ekle. Önce grubun altında tam genişlik bir satırdı. */}
          {kRenk && bedenSecenekleri.length > 0 && (asortiler || []).length > 0 && (
            <AsortiUygulaKontrolu
              dar
              asortiler={asortiler}
              bedenSecenekleri={bedenSecenekleri}
              olcuTipi={seciliUrun && seciliUrun.olcuTipi}
              onUygula={(sonuc) => setKMiktarlar({ ...kMiktarlar, ...sonuc })}
            />
          )}
          {kRenk && gosterilecekOlculer.length > 0 && (
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
              Miktar
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {gosterilecekOlculer.map((b) => (
                  <span key={b} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                    {/* "Standart" yer tutucusu yazılmıyor (v1.479.0, `olcuGoster`): renksiz/ölçüsüz üründe
                        kutunun üstünde "Standart" yazıyordu; tek kutuda etiket de gereksiz. */}
                    {(olcuGoster(b) || gosterilecekOlculer.length > 1) && (
                      <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text)" }}>{olcuGoster(b) || "—"}</span>
                    )}
                    <input
                      type="number" step="any" min="0"
                      data-kalem-miktar={b || "tek"}
                      value={kMiktarlar[b] ?? ""}
                      onChange={(e) => setKMiktarlar({ ...kMiktarlar, [b]: e.target.value })}
                      className="mono"
                      // TEK SATIRA SIĞSIN (kullanıcı, 18 Eylül: "miktar da boyutun yanında olsun,
                      // tek satıra sığsın hepsi, gerekirse yazıları küçült"). Kutu 62→52,
                      // yazı 12→11; beden tipinde 5-6 kutu yan yana artık sarmalanmıyor.
                      // 7+ bedende 52→44 (v1.489.0): fiyat ve Ekle yanına sığsın.
                      style={{ width: gosterilecekOlculer.length > 6 ? 42 : 46, padding: "5px 4px", fontSize: 11, textAlign: "center", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }}
                    />
                    <span className="mono" style={{ fontSize: 9, color: "var(--erp-text-3)" }}>stok: {stokMiktari(kRenk, b)}</span>
                    {/* ÖLÇÜNÜN KURAL FİYATI (v1.482.0). Kullanıcı: "Bedenlere fiyat girildi ama satışta
                        çekmedi." Tek fiyat kutusu yalnız ürün/renk fiyatını gösteriyordu; beden fiyatı
                        kalem eklenirken ölçü ölçü uygulanıyor, burada da görünsün ki "hangi fiyattan
                        yazılacak" sorusu kalmasın. Elle fiyat yazılınca ipucu kalkar (elle yazılan geçer). */}
                    {!kFiyatElle && (() => {
                      const k = kuralFiyati(kRenk, b);
                      if (!k.kaynak || k.kaynak === "Genel" || !(k.fiyat > 0) || String(k.fiyat) === String(kFiyat)) return null;
                      return <span className="mono" data-olcu-fiyat={b || "tek"} title={`Fiyatlandırma: ${k.kaynak}`} style={{ fontSize: 9, fontWeight: 700, color: "var(--erp-accent)" }}>{fiyatYazi(k.fiyat)} {kPbSembol}</span>;
                    })()}
                  </span>
                ))}
                {/* TOPLAM (v1.489.0): kaç çift eklenecek, kutuları kafadan toplamadan. Tek kutuda gereksiz. */}
                {gosterilecekOlculer.length > 1 && (
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, paddingLeft: 6, borderLeft: "1px dashed var(--erp-line)" }}>
                    <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text)" }}>Top.</span>
                    <span className="mono" data-kalem-toplam="1" style={{ minWidth: 30, padding: "5px 2px", fontSize: 12, fontWeight: 700, textAlign: "center", color: "var(--erp-text)" }}>
                      {stokYuvarla(gosterilecekOlculer.reduce((t, b) => t + (parseFloat(kMiktarlar[b]) || 0), 0))}
                    </span>
                  </span>
                )}
              </div>
            </label>
          )}
          {/* Para birimi FİYATLA AYNI KUTUDA (v1.486.0, sipariş formundaki gibi). Kullanıcı: "P.birimini
              üst satıra al." Ayrı bir "P.B." alanıydı; dar ekranda tek başına alt satıra düşüyor,
              fiyattan kopuk görünüyordu. İkisi tek bir bilgi: yan yana, tek etiket altında. */}
          <Field label={`Birim Fiyat${seciliUrun && seciliUrun.birim ? ` / ${seciliUrun.birim}` : ""}`}>
            <div style={{ display: "flex", gap: 4 }}>
              {/* step="any": reçete miktarları gibi kesirli birim fiyatlar (0,0125) `0.01` adımında
                  reddediliyordu. */}
              <input type="number" step="any" min="0" data-kalem-fiyat="1" value={kFiyat} onChange={(e) => { setKFiyat(e.target.value); setKFiyatElle(true); }} style={{ ...inputStyle, width: 64, padding: "8px 5px" }} />
              <select value={kParaBirimi} data-kalem-pb="1" onChange={(e) => setKParaBirimi(e.target.value)} style={{ ...inputStyle, width: 60, padding: "8px 2px" }}>
                {Object.keys(PARA_SEMBOLU).map((pb) => (
                  <option key={pb} value={pb}>{pb}</option>
                ))}
              </select>
            </div>
          </Field>
          {kdvAktif && (
            <Field label="KDV">
              <select value={kKdvDeger} data-kalem-kdv="1" onChange={(e) => setKKdv(e.target.value)} className="mono"
                title={kKdv === "" ? "Ürünün oranı (ürün kartı ya da Tanımlar varsayılanı)" : "Bu satır için seçildi"}
                style={{ ...inputStyle, width: 64, padding: "8px 2px" }}>
                {Array.from(new Set([...KDV_ORANLARI, kKdvDeger])).sort((a, b) => a - b).map((o) => <option key={o} value={o}>%{o}</option>)}
              </select>
            </Field>
          )}
          {/* TUTAR (v1.490.0). Kullanıcı: "alt satır asorti, bedenler, toplam, beden fiyat, p.tipi, tutar
              ve ekle butonu." Eklenecek miktar × ölçünün birim fiyatı (`olcuBirimFiyati`). */}
          {kRenk && gosterilecekOlculer.length > 0 && (
            <Field label="Tutar">
              <span className="mono" data-kalem-tutar="1" style={{ display: "inline-block", minWidth: 52, padding: "8px 0", fontSize: 12, fontWeight: 700, color: "var(--erp-text)", whiteSpace: "nowrap" }}>
                {gosterilecekOlculer.reduce((t, b) => t + (parseFloat(kMiktarlar[b]) || 0) * olcuBirimFiyati(b), 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {kPbSembol}
              </span>
            </Field>
          )}
          {/* EKLE AYNI SATIRDA (v1.488.0; v1.489.0'dan beri bedenli üründe de, grubun sonunda).
              Boş etiket, düğmeyi kutularla aynı hizaya indiriyor. */}
          <Field label={"\u00a0"}>
            <button type="button" data-kalemlere-ekle="1" style={{ ...EKLE_DUGMESI, padding: "8px 10px" }} onClick={kalemEkle}>
              <PackagePlus size={15} /> Ekle
            </button>
          </Field>
          </div>

          {/* MİKTAR, ürün/renk/fiyat ile AYNI SATIRDA. Ayrı bir bloktaydı: tek ölçülü malzemede
              (desi, kilo, adet) tek bir kutu için koca bir satır açılıyor, kullanıcı ekranda
              aşağı inip geri çıkıyordu. Çok ölçülü üründe kutular zaten sarmalanıp alt satıra
              geçiyor — dar ekranda da bozulmuyor. */}
        </div>


        </div>

        {/* SAĞ SÜTUN: hazır kaynaklardan ekleme (koli okut, fişteki koliler, siparişten seç).
            Başlık, soldaki "Kalem Ekle" ile aynı hizada — sütunun ne işe yaradığı ilk bakışta
            anlaşılsın; boş kaldığında da sütun boş bir alan gibi durmasın. */}
        <div style={{ display: "grid", gap: 8, alignContent: "start", flex: "1 1 300px", minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)" }}>
            {tip === "Satış" ? "Koliden / siparişten ekle" : "Siparişten ekle"}
          </div>

        {/* SİPARİŞTEN SEÇ (9b, 13 Eylül): bu carinin açık ALIŞ siparişlerinin kalemleri fişe alınır;
            satır siparişe bağlı yazılır (`siparis` + `kalemId`) → kayıtta o siparişin teslim alınanı
            artar, fiş silinince geri düşer (fisGeriAl hareketten okur). Sipariş kartındaki
            "Siparişten seç" ile aynı iş, aynı görünüm. */}
        {/* KOLİ OKUT (23 Eylül, v1.420.0 — kullanıcı: "koli okutulunca direkt cariyi seçip koliyi
            eklesin"). Satış fişinde: koli barkodu → cari boşsa kolininki seçilir → koli içeriği
            satırlara, her satır çözülen siparişe bağlı (237-koli-fis). Depo > Sevkiyat da aynı
            çözücüyü ve aynı kayıt kapısını kullanıyor — "ikisi aynı yere çıksın". */}
        {tip === "Satış" && (
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <BarkodGirdisi ikon={Truck} veriAdi="data-koli-okut" placeholder="Koli barkodu okutun ya da yazın" dugme="Koliyi ekle"
              onKod={(kod) => {
                const koli = (koliler || []).find((k) => (k.kod || "").toLocaleUpperCase("tr") === kod.toLocaleUpperCase("tr"));
                if (!koli) return showToast(`Koli bulunamadı: ${kod}`);
                koliyiFiseEkle(koli);
              }}
            />
            {/* FİŞTEKİ KOLİLER (23 Eylül, v1.423.0 — kullanıcı: "koli koli eklemesi, toplu adet ve koli
                no'larını da göstermesi lazım"). Her koli: no, çift, beden dağılımı; tek tek çıkarılabilir
                (koliye ait bütün satırlar birlikte gider — yarım koli sevk edilmez). */}
            {kalemler.some((k) => k.koliId) && (() => {
              const gruplar = new Map();
              kalemler.filter((k) => k.koliId).forEach((k) => {
                if (!gruplar.has(k.koliId)) gruplar.set(k.koliId, { kod: k.koliKod, cift: 0, bedenler: [] });
                const g = gruplar.get(k.koliId);
                g.cift = stokYuvarla(g.cift + (k.miktar || 0));
                g.bedenler.push(`${olcuMiktarMetni(k.beden, k.miktar)}`);
              });
              const toplam = [...gruplar.values()].reduce((t, g) => t + g.cift, 0);
              return (
                <div data-fis-koliler="1" style={{ fontSize: 11, border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", background: "#fff", padding: "6px 8px" }}>
                  <b>{gruplar.size} koli · {stokYuvarla(toplam)} çift</b>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                    {[...gruplar.entries()].map(([id, g]) => (
                      <span key={id} data-fis-koli={g.kod} style={{ display: "inline-flex", gap: 4, alignItems: "center", padding: "2px 6px", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-sm)" }}>
                        <b className="mono">{g.kod}</b> · {g.cift} çift
                        <span style={{ color: "var(--erp-text-3)" }}>({g.bedenler.join(" ")})</span>
                        <button type="button" title="Bu koliyi fişten çıkar" data-fis-koli-cikar={g.kod}
                          onClick={() => setKalemler((o) => o.filter((k) => k.koliId !== id))}
                          style={{ border: 0, background: "none", cursor: "pointer", padding: 0, color: "var(--erp-text-3)" }}>×</button>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* SATIŞTA DA (23 Eylül, v1.420.0 — kullanıcı: "cari içinden satış açınca siparişten seç
            butonu olsun, alış için de aynı mantık"). Blok tipe göre: alış fişine alış siparişleri,
            satış fişine satış siparişleri. Satırlar aynı biçimde siparişe bağlanıyor. */}
        {cari && (() => {
          // KALAN MİKTAR — VARLIK DEĞİL (23 Eylül, v1.426.0): eskiden "bu kalem fişte VAR MI"
          // diye bakıyordu (`!kalemler.some(f => f.kalemId === k.id)`). Bir koli kalemin yalnızca
          // BİR KISMINI taşıyabilir (152 çiftlik siparişte her koli 8 çift); tek koli eklenince o
          // kalem "fişte var" sayılıp TAMAMI bekleyen listesinden düşüyordu — kalan 144 çift
          // görünmez oluyordu. Artık fişteki bağlı satırların TOPLAM miktarı düşülüyor.
          const kalemKalani = (k) => {
            const eklenen = kalemler.filter((f) => f.kalemId === k.id).reduce((t, f) => t + (f.miktar || 0), 0);
            return stokYuvarla((k.miktar || 0) - (k.karsilanan || 0) - eklenen);
          };
          const acikSiparisler = (siparisler || []).filter((s) => s.tip === tip && s.cariId === cari.id && s.durum !== "İptal"
            && (s.kalemler || []).some((k) => kalemKalani(k) > 0));
          if (acikSiparisler.length === 0 && !siparistenSecAcik) return null;
          return (
            <div style={{ display: "grid", gap: 6 }}>
              <button type="button" className="btn-ghost" data-siparisten-sec="1" style={{ justifySelf: "start", padding: "4px 10px", fontSize: 11 }}
                onClick={() => setSiparistenSecAcik(!siparistenSecAcik)}
                title="Bu tedarikçinin açık alış siparişlerinden kalem al — satırlar siparişe bağlı yazılır, teslim alınan artar">
                <ClipboardList size={12} /> Siparişten seç ({acikSiparisler.length} açık {tip === "Alış" ? "alış" : "satış"} siparişi)
              </button>
              {/* SABİT YÜKSEKLİK (v1.645.7 — kullanıcı: "liste uzadıkça aşağı uzamasın"): siparişler 420 px'lik çerçevede
                  kendi içinde kayar; fiş formu aşağı itilmez. */}
              {siparistenSecAcik && <div data-siparisten-sec-cerceve="1" style={{ display: "grid", gap: 6, maxHeight: 420, overflowY: "auto", paddingRight: 2 }}>
              {acikSiparisler.map((s) => {
                // KOLİDE / KOLİSİZ AYRI (v1.508.0 — kullanıcı: "Kolilenmiş malları ayrı listelesin, kolisiz malları
                // ayrı listelesin; ikisinin toplamı toplam adedi versin. Kolilenmiş ayrı bir stokta durur,
                // kolilenmemiş ayrı bir stokta durur."). Önce "Kolisiz kalanı ekle" siparişin BÜTÜN kalanını
                // ekliyordu — koliler henüz eklenmemişken koli içindekiler de gidiyor, sonra koli okutulunca
                // aynı mal iki kez fişe düşüyordu. Artık siparişin hazır kolileri kalemlere DAĞITILIYOR
                // (ürün+renk+beden, kalemin kalanıyla sınırlı, sırayla): kalem kalanı = koli payı + kolisiz pay.
                const hazirKoliler = tip === "Satış" ? (koliler || []).filter((kl) => (kl.durum || "Hazır") === "Hazır"
                  && !kalemler.some((f) => f.koliId === kl.id)
                  && (koliSiparisiniCoz(kl, siparisler, uretim).siparis || {}).id === s.id)
                  .slice().sort((a, b) => String(a.kod || "").localeCompare(String(b.kod || ""), "tr", { numeric: true })) : [];
                const koliStogu = new Map();   // ürün|renk|beden → hazır kolilerdeki adet (dağıtılmamış)
                const koliAnahtari = (x) => `${x.urunId}|${stokAnahtarNrm(x.renk)}|${stokAnahtarNrm(x.beden)}`;
                hazirKoliler.forEach((kl) => (kl.kalemler || []).forEach((x) => koliStogu.set(koliAnahtari(x), (koliStogu.get(koliAnahtari(x)) || 0) + (x.adet || 0))));
                const tumKalan = (s.kalemler || []).map((k) => {
                  const kalan = kalemKalani(k);
                  if (kalan <= 0) return { k, kalan: 0, kolide: 0, kolisiz: 0 };
                  const a = koliAnahtari(k);
                  const kolide = Math.min(kalan, koliStogu.get(a) || 0);
                  if (kolide > 0) koliStogu.set(a, (koliStogu.get(a) || 0) - kolide);
                  return { k, kalan, kolide: stokYuvarla(kolide), kolisiz: stokYuvarla(kalan - kolide) };
                });
                const toplamKalan = stokYuvarla(tumKalan.reduce((t, x) => t + x.kalan, 0));
                const toplamKolide = stokYuvarla(tumKalan.reduce((t, x) => t + x.kolide, 0));
                // Aşağıdaki tablo ve "Kolisiz kalanı ekle" yalnız KOLİSİZ payı kullanır.
                const bekleyen = tumKalan.map((x) => ({ k: x.k, kalan: x.kolisiz })).filter((x) => x.kalan > 0);
                const bedenler = bedenSirala([...new Set(bekleyen.map((x) => x.k.beden || ""))]);
                const satirlar = [];
                bekleyen.forEach(({ k, kalan }) => {
                  const a = `${k.urunId}|${k.renk || ""}`;
                  let r = satirlar.find((x) => x.a === a);
                  if (!r) { r = { a, urunId: k.urunId, urunAd: k.urunAd, renk: k.renk || "", hucre: {}, kalemler: [] }; satirlar.push(r); }
                  r.hucre[k.beden || ""] = (r.hucre[k.beden || ""] || 0) + kalan;
                  r.kalemler.push({ k, kalan });
                });
                // SATIRI GİRİŞ ALANINA YÜKLE (v1.516.0): ürün, renk, kalan adetler, siparişin fiyatı/para birimi/KDV'si.
                const satiriYukle = (r) => {
                  const bedenler = {};
                  r.kalemler.forEach(({ k, kalan }) => {
                    const b = k.beden || "";
                    (bedenler[b] = bedenler[b] || []).push({ kalemId: k.id, kalan });
                  });
                  const ilk = r.kalemler[0].k;
                  const kdv = r.kalemler.map(({ k }) => k.kdvOrani).find((x) => typeof x === "number");
                  urunSec(r.urunId);
                  setKUrunArama((() => { const p = (stok || []).find((x) => x.id === r.urunId); return p ? secenekEtiketi(p, p.ad) : r.urunAd; })());
                  setKRenk(r.renk || "Standart");
                  setKMiktarlar(Object.fromEntries(Object.entries(r.hucre).map(([b, m]) => [b, String(m)])));
                  // Ölçü seçmeli üründe (boyut) tek ölçülü satır o ölçüyle açılır; çok ölçülüde kullanıcı seçer.
                  setKSeciliOlcu(Object.keys(r.hucre).length === 1 ? Object.keys(r.hucre)[0] : "");
                  setKFiyat(String(ilk.birimFiyat || 0)); setKFiyatElle(true);
                  setKParaBirimi(ilk.paraBirimi || "TRY");
                  if (typeof kdv === "number") { bekleyenKdvRef.current = kdv; setKKdv(String(kdv)); }
                  setKSiparisBag({ siparis: { id: s.id, siparisNo: s.siparisNo, rezervasyonSiparisId: s.rezervasyonSiparisId || null }, urunId: r.urunId, renk: r.renk || "Standart", bedenler });
                  setTimeout(() => { try { kalemEkleAlaniRef.current && kalemEkleAlaniRef.current.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { /* */ } }, 50);
                };
                return (
                  <div key={s.id} data-siparisten-sec-siparis={s.siparisNo} style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 8, background: "#fff" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <b className="mono" style={{ fontSize: 12 }}>{s.siparisNo}</b>
                      <span className="mono" data-siparisten-sec-ozet={s.siparisNo} style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
                        {s.durum} · kalan {toplamKalan}
                        {tip === "Satış" && toplamKolide > 0 && <> = kolide <b>{toplamKolide}</b> + kolisiz <b>{stokYuvarla(toplamKalan - toplamKolide)}</b></>}
                      </span>
                      {bekleyen.length > 0 && (
                      <button type="button" className="btn-primary" data-siparisten-ekle={s.siparisNo} style={{ marginLeft: "auto", padding: "3px 9px", fontSize: 11 }}
                        onClick={() => {
                          setKalemler((o) => [...o, ...bekleyen.map(({ k, kalan }) => ({
                            id: uid("fkalem"), urunId: k.urunId, urunAd: k.urunAd, birim: k.birim || "", renk: k.renk || "", beden: k.beden || "",
                            miktar: kalan, birimFiyat: k.birimFiyat || 0, paraBirimi: k.paraBirimi || "TRY",
                            // Siparişten gelen kalan: aynı hücrede birden çok kalem varken girilen toplamın dağıtım tavanı (hucreMiktarDagit).
                            siparisKalan: kalan,
                            // Siparişte satırla girilen KDV oranı fişe geçer (v1.502.0); yoksa ürünün oranı (kalemOrani).
                            ...(typeof k.kdvOrani === "number" ? { kdvOrani: k.kdvOrani } : {}),
                            kalemId: k.id, siparis: { id: s.id, siparisNo: s.siparisNo, rezervasyonSiparisId: s.rezervasyonSiparisId || null },
                          }))]);
                          showToast(`${s.siparisNo}: ${tip === "Satış" && toplamKolide > 0 ? "kolisiz " : ""}${stokYuvarla(bekleyen.reduce((t, x) => t + x.kalan, 0))} fişe eklendi (siparişe bağlı)${tip === "Satış" && toplamKolide > 0 ? " — kolidekiler koli olarak eklenir" : ""}`);
                        }}>
                        <Plus size={11} /> {tip === "Satış" ? "Kolisiz kalanı ekle" : "Bu siparişin kalemlerini ekle"}
                      </button>
                      )}
                    </div>
                    {/* HAZIR KOLİLER BARKOD TARZINDA LİSTELENİYOR (23 Eylül, v1.426.0 — kullanıcı:
                        "Siparişten seçte tüm siparişi ekliyor, koli olarak listelesin, barkod
                        mantığında"). Her koli: kod, çift, beden dağılımı, tek tıkla ekle — koli
                        barkodu okutmuşçasına AYNI fonksiyon (`koliyiFiseEkle`) çalışıyor. Altındaki
                        matris artık yalnız KOLİYE GİRMEMİŞ (kolisiz) kalanı gösteriyor: eklenen her
                        koli `kalemId` taşıyor, `bekleyen` listesi onu otomatik düşürüyor. */}
                    {tip === "Satış" && (() => {
                      // KOD SIRASI (v1.505.0): "Tümünü ekle", gruplar ve "N koli ekle" hep koda göre (doğal: K-2 < K-10) —
                      // sıralama yukarıda (`hazirKoliler`).
                      const siparisKolileri = hazirKoliler;
                      if (!siparisKolileri.length) return null;
                      const cift = (kl) => stokYuvarla((kl.kalemler || []).reduce((t, x) => t + (x.adet || 0), 0));
                      const koliIcerigi = (kl) => bedenSirala([...new Set((kl.kalemler || []).map((x) => x.beden))])
                        .map((b) => `${b}:${(kl.kalemler || []).filter((x) => x.beden === b).reduce((t, x) => t + (x.adet || 0), 0)}`).join(" ");
                      // ASORTİYE GÖRE GRUPLA: aynı beden dağılımındaki koliler tek satırda. 19 koli
                      // tek tek listeleniyordu; pratikte hepsi AYNI asorti oluyor (aynı üretimden
                      // çıkıyor) ve kullanıcı "şu kadar koli" diyor — kod kod seçmek istisna.
                      const gruplar = new Map();
                      siparisKolileri.forEach((kl) => {
                        const imza = koliIcerigi(kl);
                        if (!gruplar.has(imza)) gruplar.set(imza, { imza, cift: cift(kl), koliler: [] });
                        gruplar.get(imza).koliler.push(kl);
                      });
                      const toplamCift = stokYuvarla(siparisKolileri.reduce((t, kl) => t + cift(kl), 0));
                      return (
                        <div style={{ marginBottom: 8 }}>
                          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginBottom: 4 }}>
                            <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>
                              Hazır koliler: <b>{siparisKolileri.length}</b> koli · <b>{toplamCift}</b> çift
                            </span>
                            <button type="button" className="btn-ghost" data-siparis-koli-tumu={s.siparisNo}
                              style={{ padding: "2px 8px", fontSize: 11 }}
                              onClick={() => siparisKolileri.forEach((kl) => koliyiFiseEkle(kl))}>
                              Tümünü ekle
                            </button>
                          </div>
                          <div style={{ display: "grid", gap: 4 }}>
                            {[...gruplar.values()].map((g) => {
                              const acik = !!acikKoliGruplari[g.imza];
                              const adet = koliAdetleri[g.imza] === undefined ? "" : koliAdetleri[g.imza];
                              const ekleAdet = Math.max(1, Math.min(g.koliler.length, parseInt(adet, 10) || g.koliler.length));
                              return (
                                <div key={g.imza} data-koli-grup={g.imza} style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-sm)", padding: "4px 8px", background: "#fff" }}>
                                  <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", fontSize: 11 }}>
                                    <b>{g.koliler.length} koli</b>
                                    <span className="mono" style={{ color: "var(--erp-text-2)" }}>{g.cift} çift/koli</span>
                                    <span className="mono" style={{ color: "var(--erp-text-3)" }}>({g.imza})</span>
                                    {/* KAÇ KOLİ: boş bırakılırsa hepsi. Koliler kod sırasına göre alınır. */}
                                    <input type="number" min="1" max={g.koliler.length} value={adet}
                                      data-koli-grup-adet={g.imza} placeholder={String(g.koliler.length)}
                                      onChange={(e) => setKoliAdetleri((o) => ({ ...o, [g.imza]: e.target.value }))}
                                      style={{ width: 56, padding: "2px 6px", fontSize: 11, marginLeft: "auto" }} />
                                    <button type="button" className="btn-primary" data-koli-grup-ekle={g.imza}
                                      style={{ padding: "2px 8px", fontSize: 11 }}
                                      onClick={() => {
                                        g.koliler.slice(0, ekleAdet).forEach((kl) => koliyiFiseEkle(kl));
                                        setKoliAdetleri((o) => ({ ...o, [g.imza]: "" }));
                                      }}>
                                      <Plus size={10} /> {ekleAdet} koli ekle
                                    </button>
                                    <button type="button" className="btn-ghost" data-koli-grup-ac={g.imza}
                                      style={{ padding: "2px 6px", fontSize: 11 }}
                                      onClick={() => setAcikKoliGruplari((o) => ({ ...o, [g.imza]: !acik }))}>
                                      {acik ? "gizle" : "tek tek seç"}
                                    </button>
                                  </div>
                                  {acik && (
                                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
                                      {g.koliler.map((kl) => (
                                        <button key={kl.id} type="button" data-siparis-koli-ekle={kl.kod} onClick={() => koliyiFiseEkle(kl)}
                                          style={{ display: "inline-flex", gap: 3, alignItems: "center", padding: "2px 6px", fontSize: 11,
                                            border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", background: "#fff", cursor: "pointer" }}>
                                          <Plus size={9} /><b className="mono">{kl.kod}</b>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                    {bekleyen.length > 0 && tip === "Satış" && toplamKolide > 0 && (
                      <div data-kolisiz-baslik={s.siparisNo} style={{ fontSize: 11, color: "var(--erp-text-3)", margin: "4px 0 2px" }}>
                        Kolisiz: <b>{stokYuvarla(bekleyen.reduce((t, x) => t + x.kalan, 0))}</b> çift
                      </div>
                    )}
                    {bekleyen.length > 0 && (
                    <table data-kolisiz-tablo={s.siparisNo} style={{ borderCollapse: "collapse" }}>
                      <thead><tr>
                        <th style={{ fontSize: 10, color: "var(--erp-text-2)", padding: "2px 6px", textAlign: "left" }}>Ürün</th>
                        <th style={{ fontSize: 10, color: "var(--erp-text-2)", padding: "2px 6px", textAlign: "left" }}>Renk</th>
                        {bedenler.map((b) => <th key={b} className="mono" style={{ fontSize: 10, color: "var(--erp-text-2)", padding: "2px 6px", textAlign: "center" }}>{olcuGoster(b, "Miktar")}</th>)}
                        <th style={{ fontSize: 10, color: "var(--erp-text-2)", padding: "2px 6px", textAlign: "left" }}>Durum</th>
                        <th></th>
                      </tr></thead>
                      <tbody>{satirlar.map((r) => (
                        <tr key={r.a}>
                          <td style={{ fontSize: 11, padding: "2px 6px", fontWeight: 600 }}>{r.urunAd}</td>
                          <td className="mono" style={{ fontSize: 11, padding: "2px 6px" }}>{olcuGoster(r.renk)}</td>
                          {bedenler.map((b) => <td key={b} className="mono" style={{ fontSize: 11, padding: "2px 6px", textAlign: "center" }}>{r.hucre[b] || "—"}</td>)}
                          {/* TEDARİK DURUMU (v1.645.7 — kullanıcı: "burada detay versin, üretimden depo girişi, planlanacak
                              v.s."): sipariş kartındaki satır durumunun aynısı (330 `siparisKalemTedarikDurumu`), altında
                              nereden geldiği. Satırın bedenleri farklı durumdaysa en gerideki yazılır (kartla aynı kural). */}
                          <td data-siparisten-sec-durum={`${s.siparisNo}|${r.urunAd}|${r.renk}`} style={{ fontSize: 10, padding: "2px 6px", whiteSpace: "nowrap" }}>
                            {(() => {
                              const ds = r.kalemler.map(({ k }) => siparisKalemTedarikDurumu(k, siparisler, uretim)).sort((x, y) => x.sira - y.sira);
                              const d = ds[0];
                              if (!d) return null;
                              return (<>
                                <span className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700, padding: "1px 7px",
                                  borderRadius: "var(--erp-r-pill)", background: alfaEkle(d.renk, "22"), color: d.renk }}>
                                  {d.metin}{d.adim && <span style={{ opacity: 0.75, fontWeight: 400 }}>{d.adim}</span>}
                                </span>
                                {d.detay && <span style={{ marginLeft: 6, color: "var(--erp-text-3)" }}>{d.detay}</span>}
                              </>);
                            })()}
                          </td>
                          <td style={{ padding: "2px 6px", textAlign: "right" }}>
                            <button type="button" className="btn-primary" data-siparis-satir-ekle={`${s.siparisNo}|${r.urunAd}|${r.renk}`}
                              title="Bu satırı Kalem Ekle alanına yükle — adetleri asorti ya da elle değiştirip ekleyin (siparişe bağlı)"
                              onClick={() => satiriYukle(r)}
                              style={{ padding: "2px 8px", fontSize: 11, whiteSpace: "nowrap" }}>
                              <Plus size={10} /> Ekle
                            </button>
                          </td>
                        </tr>
                      ))}</tbody>
                    </table>
                    )}
                  </div>
                );
              })}
              </div>}
            </div>
          );
        })()}
        </div>
        </div>
      </div>

        </>) },
        { id: "kalemler", ad: "Fiş kalemleri ve toplam", gizlenemez: true, icerik: (<>
      {/* ---- FİŞ KALEMLERİ ----
          MATRİS: satır = ürün+renk, sütun = beden. Düz liste aynı malzemeyi her beden için
          tekrar ederdi; beş bedenli bir alışta tek malzeme beş satır kaplardı. */}
      {kalemler.length === 0 ? (
        <EmptyState text="Fişte henüz kalem yok — yukarıdan ürün, renk ve miktar girip ekleyin." />
      ) : (() => {
        const gruplar = [];
        const index = {};
        kalemler.forEach((k) => {
          const anahtar = `${k.urunId}|${k.renk}`;
          if (!(anahtar in index)) {
            index[anahtar] = gruplar.length;
            gruplar.push({ anahtar, urunAd: k.urunAd, renk: k.renk, birim: k.birim, kalemler: [] });
          }
          gruplar[index[anahtar]].kalemler.push(k);
        });
        // Yer tutucu tek sütun (v1.494.0): "Standart" ile boş ("") aynı anlam (`stokAnahtarNrm`); ikisi
        // ayrı sütun açıyordu (renksiz Takviye "Standart", Deri "" → yan yana iki "Miktar").
        const tumBedenler = bedenSirala(Array.from(new Set(kalemler.map((k) => stokAnahtarNrm(k.beden)))));
        // RENK SÜTUNUNUN BAŞLIĞI (v1.494.0 — kullanıcı: "ortak isim olduğunda üst başlık ortak olsun,
        // değişince ayrı satır eklesin"). Ürünün `renkBasligi` (Baskı, Kalınlık…); hepsi aynıysa sütun
        // başlığı o, karışıksa sütunda başlıklar birlikte yazar ve başlık değiştiği her yerde ara satır.
        const grupRenkBasligi = (g) => renkBasligi((stok || []).find((p) => p.id === (g.kalemler[0] || {}).urunId));
        const ortakBaslik = ortakRenkBasligi(gruplar.map((g) => (stok || []).find((p) => p.id === (g.kalemler[0] || {}).urunId) || {}));
        const renkSutunBasligi = ortakBaslik || Array.from(new Set(gruplar.map(grupRenkBasligi))).join(" / ");
        // KOLİDEN GELEN SATIRLAR AYRI GÖSTERİLİYOR (23 Eylül, v1.424.0 — kullanıcı: "koli içi miktar
        // ve koli adedi olarak detaylı; farklı asorti oldugunda alt satırda toplasın"). Her ürün+renk
        // grubu, koli içeriğindeki BEDEN DAĞILIMINA (asorti imzası) göre alt satırlara bölünüyor: aynı
        // dağılımdaki koliler TEK satırda toplanıyor (koli içi miktar × koli adet), farklı dağılım
        // ayrı satır. Koliye bağlı olmayan kalemler eskisi gibi tek, düzenlenebilir satırda kalıyor.
        const kolililerVarMi = kalemler.some((k) => k.koliId);
        // Ara başlık satırı bütün sütunları kaplasın (ürün, renk, bedenler, koli×2, toplam, fiyat, P.B., tutar, sil).
        // Beden dışı sütunlar: TOP. ADET, BİRİM FİYAT, P.B., TUTAR ve satır sil (v1.514.0) = 5.
        const sutunSayisi = 2 + tumBedenler.length + (kolililerVarMi ? 2 : 0) + 5 + (kdvAktif ? 1 : 0);
        function grubuBol(g) {
          const koliliKalemler = g.kalemler.filter((k) => k.koliId);
          const duzKalemler = g.kalemler.filter((k) => !k.koliId);
          const koliMap = new Map();   // koliId → { kod, bedenler: Map(beden→miktar), kalemler: [] }
          koliliKalemler.forEach((k) => {
            if (!koliMap.has(k.koliId)) koliMap.set(k.koliId, { kod: k.koliKod, bedenler: new Map(), kalemler: [] });
            const kk = koliMap.get(k.koliId);
            kk.bedenler.set(stokAnahtarNrm(k.beden), (kk.bedenler.get(stokAnahtarNrm(k.beden)) || 0) + (k.miktar || 0));
            kk.kalemler.push(k);
          });
          const asortiGruplari = new Map();   // imza → { bedenler, koliKodlari, kalemler }
          koliMap.forEach((kk) => {
            const imza = [...kk.bedenler.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([b, m]) => `${b}:${m}`).join(",");
            if (!asortiGruplari.has(imza)) asortiGruplari.set(imza, { bedenler: kk.bedenler, koliKodlari: [], kalemler: [] });
            const ag = asortiGruplari.get(imza);
            ag.koliKodlari.push(kk.kod);
            ag.kalemler.push(...kk.kalemler);
          });
          return { koliAsortiGruplari: [...asortiGruplari.values()], duzKalemler };
        }
        return (
          <div style={{ background: "#fff", border: BOLUM_KENAR, borderRadius: "var(--erp-r-md)", padding: 14, boxShadow: BOLUM_GOLGE }}>
            {/* KALEMLERİN NEREDEN GELDİĞİ SÖYLENİYOR. 18 satırın kendiliğinden belirmesi,
                söylenmezse "ben bunları girmedim" sorusu doğurur. */}
            {ihtiyactanGelen > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10, padding: "8px 10px", background: "#F0F5EE", border: "1px solid #8FA888", borderRadius: "var(--erp-r-md)" }}>
                <Layers size={14} color="var(--erp-primary)" />
                <span style={{ fontSize: 12, color: "#2F4A2F" }}>
                  {/* Metin 12 Eylül'de değişti: fişe artık YALNIZ tıklanan ihtiyaç geliyor
                      (bkz. alisFisiAc). "Bu tedarikçinin eksiklerinden" demek yanlış olurdu. */}
                  <b>{ihtiyactanGelen} satır</b> Depo'da tıkladığınız açık ihtiyaçtan dolduruldu
                </span>
                <span style={{ fontSize: 11, color: "#5E7358" }}>
                  miktarlar değiştirilebilir, satırlar silinebilir
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ marginLeft: "auto", padding: "3px 10px", fontSize: 11 }}
                  title="İhtiyaçtan gelen satırların hepsini kaldır"
                  data-ihtiyac-temizle="1"
                  onClick={() => { setKalemler([]); setIhtiyactanGelen(0); }}
                >
                  <X size={12} /> Hepsini temizle
                </button>
              </div>
            )}
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ fontSize: 11, textAlign: "left", padding: "4px 8px", color: "var(--erp-text-2)" }}>ÜRÜN</th>
                    <th data-fis-renk-sutunu="1" style={{ fontSize: 11, textAlign: "left", padding: "4px 8px", color: "var(--erp-text-2)" }}>{renkSutunBasligi.toLocaleUpperCase("tr-TR")}</th>
                    {tumBedenler.map((b) => (
                      <th key={b} className="mono" style={{ fontSize: 11, textAlign: "center", padding: "4px 8px", color: "var(--erp-text-2)", whiteSpace: "nowrap" }}>{olcuGoster(b, "Miktar")}</th>
                    ))}
                    {kolililerVarMi && (
                      <>
                        <th className="mono" style={{ fontSize: 11, textAlign: "right", padding: "4px 8px", color: "var(--erp-danger)", borderLeft: "1px dashed var(--erp-line)", whiteSpace: "nowrap" }}>KOLİ İÇ. MİK.</th>
                        <th className="mono" style={{ fontSize: 11, textAlign: "right", padding: "4px 8px", color: "var(--erp-danger)", whiteSpace: "nowrap" }}>KOLİ ADET</th>
                      </>
                    )}
                    <th style={{ fontSize: 11, textAlign: "right", padding: "4px 8px", color: "var(--erp-text-2)", borderLeft: kolililerVarMi ? undefined : "1px dashed var(--erp-line)", whiteSpace: "nowrap" }}>TOP. ADET</th>
                    <th style={{ fontSize: 11, textAlign: "right", padding: "4px 8px", color: "var(--erp-text-2)", whiteSpace: "nowrap" }}>BİRİM FİYAT</th>
                    <th style={{ fontSize: 11, textAlign: "center", padding: "4px 8px", color: "var(--erp-text-2)" }}>P.B.</th>
                    {kdvAktif && <th data-fis-kdv-sutunu="1" style={{ fontSize: 11, textAlign: "center", padding: "4px 8px", color: "var(--erp-text-2)" }}>KDV</th>}
                    <th style={{ fontSize: 11, textAlign: "right", padding: "4px 8px", color: "var(--erp-text-2)" }}>{kdvAktif ? "TUTAR (KDV HARİÇ)" : "TUTAR"}</th>
                    <th aria-label="Satırı sil" style={{ width: 28 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {gruplar.flatMap((g, gi) => {
                    // ARA BAŞLIK (v1.494.0): başlıklar karışıksa, başlık değiştiği her yerde ayrı satır.
                    const araBaslik = !ortakBaslik && (gi === 0 || grupRenkBasligi(gruplar[gi - 1]) !== grupRenkBasligi(g)) ? (
                      <tr key={`${g.anahtar}|baslik`} data-fis-renk-ara-baslik={grupRenkBasligi(g)}>
                        <td colSpan={sutunSayisi} style={{ padding: "6px 8px 2px", fontSize: 10, fontWeight: 800, letterSpacing: ".04em", color: "var(--erp-text-2)", background: "var(--erp-head)" }}>
                          {grupRenkBasligi(g).toLocaleUpperCase("tr-TR")}
                        </td>
                      </tr>
                    ) : null;
                    const { koliAsortiGruplari, duzKalemler } = grubuBol(g);
                    const altSatirlar = [];
                    koliAsortiGruplari.forEach((ag, i) => {
                      const koliIcMik = stokYuvarla([...ag.bedenler.values()].reduce((t, x) => t + x, 0));
                      altSatirlar.push({
                        tip: "koli", key: `${g.anahtar}|koli|${i}`, kalemler: ag.kalemler, bedenler: ag.bedenler,
                        koliIcMik, koliAdet: ag.koliKodlari.length,
                        toplamAdet: stokYuvarla(ag.kalemler.reduce((t, k) => t + k.miktar, 0)), koliKodlari: ag.koliKodlari,
                      });
                    });
                    if (duzKalemler.length > 0 || altSatirlar.length === 0) {
                      altSatirlar.push({ tip: "duz", key: `${g.anahtar}|duz`, kalemler: duzKalemler });
                    }
                    return [araBaslik, ...altSatirlar.map((alt) => {
                      const fiyatlarFarkli = new Set(alt.kalemler.map((k) => k.birimFiyat)).size > 1;
                      const grupTutar = stokYuvarla(alt.kalemler.reduce((t, k) => t + k.miktar * k.birimFiyat, 0));
                      const grupPBler = Array.from(new Set(alt.kalemler.map((k) => k.paraBirimi || "TRY")));
                      const grupPB = grupPBler.length === 1 ? grupPBler[0] : "";
                      return (
                      <tr key={alt.key} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                        <td style={{ padding: "6px 8px", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
                          {g.urunAd}
                          {/* Tedarikçi kodu (v1.744.370): alış fişinde, fişin carisi kartın tedarikçisiyse (060 tedarikciKoduAlis). */}
                          {alisMi && tedarikciKoduAlis((stok || []).find((p) => p.id === g.kalemler[0].urunId), seciliCariId) && (
                            <span style={{ marginLeft: 6 }}><TedarikciKoduRozeti kod={tedarikciKoduAlis((stok || []).find((p) => p.id === g.kalemler[0].urunId), seciliCariId)} veri="satir" /></span>
                          )}
                          {/* Siparişe bağlı satır rozeti (9b): hangi alış siparişinin teslimi. */}
                          {[...new Set(alt.kalemler.map((k) => k.siparis && k.siparis.siparisNo).filter(Boolean))].map((no) => (
                            <span key={no} className="mono" data-fis-satir-siparis={no} title="Bu satır alış siparişine bağlı — kaydedilince teslim alınan artar"
                              style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: "var(--erp-r-pill)", background: "#3D6B8A1A", color: "var(--erp-info)" }}>{no}</span>
                          ))}
                        </td>
                        <td className="mono" style={{ padding: "6px 8px", fontSize: 12, whiteSpace: "nowrap" }}>{olcuGoster(g.renk)}</td>
                        {tumBedenler.map((b) => {
                          if (alt.tip === "koli") {
                            const m = alt.bedenler.get(b);
                            if (m === undefined) return <td key={b} style={{ padding: "4px 6px", textAlign: "center", color: "var(--erp-line-soft)", fontSize: 11 }}>—</td>;
                            // KOLİ İÇERİĞİ SALT OKUNUR (23 Eylül, v1.424.0): bu değer fiziksel kolinin
                            // içeriği — düzenlenirse fiş kolinin gerçek içeriğinden kopardı. Değiştirmek
                            // için koliyi üstteki listeden çıkarıp elle satır eklenir.
                            return (
                              <td key={b} style={{ padding: "4px 6px", textAlign: "center" }}>
                                <span className="mono" title={`${alt.koliAdet} kolinin her birinde ${m}`}
                                  style={{ display: "inline-block", minWidth: 40, padding: "3px 4px", fontSize: 11,
                                    border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-sm)", background: "#F7F1E3", color: "var(--erp-text-2)" }}>
                                  {m}
                                </span>
                              </td>
                            );
                          }
                          // Hücredeki BÜTÜN kalemler (Z1): bölünmüş sipariş kalemi aynı bedende iki kalem getirir; hücre toplamı gösterir.
                          const ks = alt.kalemler.filter((x) => stokAnahtarNrm(x.beden) === b);
                          const k = ks[0];
                          const hucreToplam = stokYuvarla(ks.reduce((t, x) => t + (x.miktar || 0), 0));
                          const idler = ks.map((x) => x.id);
                          if (!k) return <td key={b} style={{ padding: "4px 6px", textAlign: "center", color: "var(--erp-line-soft)", fontSize: 11 }}>—</td>;
                          return (
                            <td key={b} style={{ padding: "4px 6px", textAlign: "center" }}>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                                <input
                                  key={`${idler.join(",")}-${hucreToplam}`}
                                  type="number" step="any" min="0"
                                  defaultValue={hucreToplam}
                                  data-fis-miktar={`${g.renk}|${b}`}
                                  data-fis-hucre-kalem={ks.length}
                                  title={[k.hazir ? `Hazır ${k.hazir}` : "", ks.length > 1 ? `${ks.length} sipariş kalemi: ${ks.map((x) => x.miktar).join(" + ")}` : ""].filter(Boolean).join(" · ") || undefined}
                                  onBlur={(e) => {
                                    const yeni = parseFloat(e.target.value);
                                    if (!(yeni > 0) || yeni === hucreToplam) return;
                                    if (ks.length === 1) kalemDuzenle(k.id, "miktar", yeni);
                                    else hucreMiktarDagit(idler, yeni);
                                  }}
                                  className="mono"
                                  style={{ width: 52, padding: "3px 4px", fontSize: 11, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", textAlign: "center" }}
                                />
                                <button onClick={() => hucreSil(idler)} title="Bu bedeni fişten çıkar"
                                  style={{ border: "none", background: "none", color: "var(--erp-text-3)", cursor: "pointer", display: "flex", padding: 0 }}>
                                  <X size={10} />
                                </button>
                              </div>
                            </td>
                          );
                        })}
                        {/* KOLİ İÇİ MİKTAR × KOLİ ADET (23 Eylül, v1.424.0 — kullanıcı: "koli içi miktar
                            ve koli adedi olarak detaylı"). Yalnız bu fişte koli varsa sütunlar görünür;
                            düz satırda "—" — o satırın koli karşılığı yok. */}
                        {kolililerVarMi && (
                          <>
                            <td className="mono" style={{ padding: "6px 8px", textAlign: "right", color: "var(--erp-text-2)", borderLeft: "1px dashed var(--erp-line)", whiteSpace: "nowrap" }}>
                              {alt.tip === "koli" ? alt.koliIcMik : "—"}
                            </td>
                            <td className="mono" style={{ padding: "6px 8px", textAlign: "right", color: "var(--erp-text-2)", whiteSpace: "nowrap" }}
                              title={alt.tip === "koli" ? alt.koliKodlari.join(", ") : undefined}>
                              {alt.tip === "koli" ? alt.koliAdet : "—"}
                            </td>
                          </>
                        )}
                        {/* TOPLAM ADET — bedenlere dağılmış miktarın satır toplamı. Matriste
                            her beden ayrı hücrede duruyor; "bu maldan toplam kaç aldım"
                            sorusunun cevabı için kullanıcı hücreleri kafadan toplamak
                            zorundaydı. */}
                        <td className="mono" style={{ padding: "6px 8px", textAlign: "right", fontWeight: 700, whiteSpace: "nowrap", borderLeft: kolililerVarMi ? undefined : "1px dashed var(--erp-line)" }}>
                          {alt.tip === "koli" ? alt.toplamAdet : stokYuvarla(alt.kalemler.reduce((t, k) => t + k.miktar, 0))} {g.birim}
                        </td>
                        <td style={{ padding: "6px 8px", textAlign: "right" }}>
                          {alt.kalemler.length === 0 ? "—" : fiyatlarFarkli ? (
                            // Beden beden döküm (v1.482.0): yalnız "farklı" yazmak, beden fiyatlarının
                            // gerçekten çekilip çekilmediğini göstermiyordu.
                            <span data-fis-satir-fiyat-farkli={alt.key} title="Bu gruptaki bedenler farklı birim fiyatta — hücreleri ayrı ayrı düzenleyin" className="mono" style={{ fontSize: 10, color: "var(--erp-warn)", whiteSpace: "normal" }}>
                              {alt.kalemler.map((k) => `${olcuGoster(k.beden) || "—"}: ${fiyatYazi(k.birimFiyat)}`).join(" · ")}
                            </span>
                          ) : (
                            <input
                              key={`${alt.key}-${alt.kalemler[0].birimFiyat}`}
                              type="number" step="any" min="0"
                              data-fis-satir-fiyat={alt.key}
                              defaultValue={alt.kalemler[0].birimFiyat}
                              onBlur={(e) => {
                                const yeni = parseFloat(e.target.value);
                                if (!(yeni >= 0) || yeni === alt.kalemler[0].birimFiyat) return;
                                alt.kalemler.forEach((k) => kalemDuzenle(k.id, "birimFiyat", yeni));
                              }}
                              className="mono"
                              style={{ width: 70, padding: "3px 5px", fontSize: 12, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", textAlign: "right" }}
                            />
                          )}
                          {/* SON ALIŞ NOTU (kullanıcı, 12 Eylül): bu ürün+renk son ne kadara alındı.
                              Aynı rengin alışı yoksa ürünün herhangi bir rengi. Girilen fiyat
                              sondan farklıysa turuncu — fark ekranda, kaydetmeden önce görülsün. */}
                          {tip === "Alış" && alt.kalemler.length > 0 && (() => {
                            const ilk = alt.kalemler[0];
                            // Ürün KİMLİĞİYLE (v1.744.83): kalemin ürünü stoktan; adla eşleştirme yok.
                            const ilkUrun = (stok || []).find((p) => p.id === ilk.urunId) || null;
                            const son = (sonAlisFiyatlari(cariler, ilkUrun, { renk: ilk.renk, sinir: 1, stok })[0]
                              || sonAlisFiyatlari(cariler, ilkUrun, { sinir: 1, stok })[0]) || null;
                            if (!son) return null;
                            const ayniBirim = (grupPB || ilk.paraBirimi || "TRY") === son.paraBirimi;
                            const farkli = ayniBirim && !fiyatlarFarkli && Math.abs((ilk.birimFiyat || 0) - son.fiyat) > 0.005;
                            const tarih = /^\d{4}-\d{2}-\d{2}/.test(son.tarih) ? `${son.tarih.slice(8, 10)}.${son.tarih.slice(5, 7)}` : son.tarih;
                            return (
                              <div data-son-alis={ilk.urunAd} title={`Son alış: ${son.cariAd} · ${son.fisNo}${son.renk ? ` · ${son.renk}` : ""} · ${son.miktar} ${son.birim}`}
                                style={{ fontSize: 10, marginTop: 2, whiteSpace: "nowrap", color: farkli ? "var(--erp-warn)" : "var(--erp-text-3)", fontWeight: farkli ? 700 : 400 }}>
                                son {son.fiyat.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[son.paraBirimi] || son.paraBirimi} · {tarih}
                                {/* Bu rengin alışı yoksa başka rengin fiyatı: hangi renk olduğu yazılıyor. */}
                                {String(son.renk || "") !== String(ilk.renk || "") && son.renk ? ` (${son.renk})` : ""}
                              </div>
                            );
                          })()}
                        </td>
                        <td style={{ padding: "4px 6px", textAlign: "center" }}>
                          {/* Para birimi SATIR BAZINDA. Grup içindeki bedenler farklı para
                              biriminde kalmışsa (elle karıştırılmışsa) seçici gösterilmez —
                              tek bir kutunun iki değeri birden temsil etmesi yalan olurdu. */}
                          {alt.kalemler.length === 0 ? null : grupPB ? (
                            <select
                              value={grupPB}
                              onChange={(e) => alt.kalemler.forEach((k) => kalemDuzenle(k.id, "paraBirimi", e.target.value))}
                              className="mono"
                              style={{ padding: "3px 4px", fontSize: 11, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", background: "#fff" }}
                            >
                              {Object.keys(PARA_SEMBOLU).map((pb) => <option key={pb} value={pb}>{pb}</option>)}
                            </select>
                          ) : (
                            <span title="Bu gruptaki bedenler farklı para biriminde" style={{ fontSize: 10, color: "var(--erp-warn)" }}>karışık</span>
                          )}
                        </td>
                        {/* KDV ORANI: satır EKLENİRKEN seçilir (v1.501.0 — kullanıcı: "satır eklerken girilsin") ve
                            SATIRDA DA DEĞİŞTİRİLEBİLİR (v1.514.0 — kullanıcı: "satırda KDV düzenleme de olsun").
                            Seçilen oran satırın BÜTÜN bedenlerine yazılır; bedenler farklı oranda kalmışsa seçici
                            "karışık" gösterir, bir oran seçilince hepsi o olur. */}
                        {kdvAktif && (() => {
                          const oranlar = Array.from(new Set(alt.kalemler.map(kalemOrani)));
                          const tek = oranlar.length === 1 ? oranlar[0] : null;
                          return (
                            <td style={{ padding: "4px 6px", textAlign: "center" }}>
                              {alt.kalemler.length === 0 ? null : (
                                <select
                                  data-fis-satir-kdv={alt.key}
                                  value={tek == null ? "" : String(tek)}
                                  title={tek == null ? "Bu satırın bedenleri farklı KDV oranında — seçilen oran hepsine uygulanır" : "KDV oranı — satırın bütün bedenlerine uygulanır"}
                                  onChange={(e) => {
                                    const oran = Number(e.target.value);
                                    if (!Number.isFinite(oran)) return;
                                    const idler = new Set(alt.kalemler.map((k) => k.id));
                                    setKalemler((onceki) => onceki.map((x) => (idler.has(x.id) ? { ...x, kdvOrani: oran } : x)));
                                  }}
                                  className="mono"
                                  style={{ padding: "3px 4px", fontSize: 12, fontWeight: 700, border: `1px solid ${tek == null ? "var(--erp-warn)" : "var(--erp-line)"}`, borderRadius: "var(--erp-r-sm)", background: "#fff" }}
                                >
                                  {tek == null && <option value="">karışık</option>}
                                  {Array.from(new Set([...KDV_ORANLARI, ...oranlar])).sort((a, b) => a - b).map((o) => <option key={o} value={String(o)}>%{o}</option>)}
                                </select>
                              )}
                            </td>
                          );
                        })()}
                        <td className="mono" style={{ padding: "6px 8px", textAlign: "right", fontWeight: 700, whiteSpace: "nowrap" }}>
                          {grupTutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {grupPB ? (PARA_SEMBOLU[grupPB] || grupPB) : "—"}
                        </td>
                        {/* SATIRI SİL (v1.514.0 — kullanıcı: "satır silme yok burada, eklensin"). Yalnız beden
                            başına × vardı; 5 bedenli satırı kaldırmak 5 tıklamaydı. Satırın BÜTÜN kalemleri çıkar:
                            koli satırında o koliler fişten çıkar (koli kaydına dokunulmaz, yeniden okutulabilir),
                            siparişten gelen satırda sipariş etkilenmez — fiş henüz kaydedilmedi. */}
                        <td style={{ padding: "4px 6px", textAlign: "center" }}>
                          {alt.kalemler.length > 0 && (
                            <button
                              type="button"
                              data-fis-satir-sil={alt.key}
                              title={alt.tip === "koli" ? `Bu satırı fişten çıkar (${alt.koliAdet} koli)` : "Bu satırı fişten çıkar (bütün bedenler)"}
                              onClick={() => { const idler = new Set(alt.kalemler.map((k) => k.id)); setKalemler((onceki) => onceki.filter((x) => !idler.has(x.id))); }}
                              style={{ border: "1px solid var(--erp-line)", background: "#fff", color: "var(--erp-danger)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 4, borderRadius: "var(--erp-r-sm)" }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                      );
                    })].filter(Boolean);
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 10, textAlign: "right" }}>
              {/* Ara toplamlar yalnızca birden çok para birimi varsa gösterilir; tek para
                  birimliyse çevrim diye bir şey yok, iki kez aynı sayıyı yazmanın anlamı yok. */}
              {toplamlar.length > 1 && (
                <div className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                  {toplamlar.map(([pb, t], i) => (
                    <span key={pb}>
                      {i > 0 && <span style={{ color: "var(--erp-text-3)" }}> + </span>}
                      {t.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[pb] || pb}
                    </span>
                  ))}
                </div>
              )}

              {/* KUR KUTULARI — Muhasebe'deki güncel kur önerilir, kullanıcı değiştirebilir.
                  Fişe girilen kur kaydın bir parçasıdır: kurlar sonradan değişse de bu fişin
                  tutarı kaymaz. */}
              {cevrilecekler.length > 0 && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center", marginTop: 6 }}>
                  {kurAnahtarlari.map((yp) => (
                    <label key={yp} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>
                      1 {yp} =
                      <input
                        type="number" step="0.0001" min="0"
                        value={kayitKurlari[yp] !== undefined ? kayitKurlari[yp] : ((kurlar || {})[yp] ?? "")}
                        onChange={(e) => {
                          const n = parseFloat(e.target.value);
                          setKayitKurlari((o) => ({ ...o, [yp]: Number.isFinite(n) && n > 0 ? n : e.target.value }));
                        }}
                        placeholder="kur?"
                        title="Güncel kurdan (üst şerit) öneriliyor — değiştirebilirsiniz"
                        className="mono"
                        style={{ width: 72, padding: "3px 5px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", fontSize: 11 }}
                      />
                      TRY
                    </label>
                  ))}
                </div>
              )}

              <div className="mono" style={{ marginTop: 6, fontSize: 15, fontWeight: 700, color: cevrimEksik ? "var(--erp-warn)" : ana }}>
                {cevrimEksik ? (
                  <>Kur eksik: {cevrimSonucu.eksikler.join(", ")} → {paraBirimi}</>
                ) : cevrimSonucu.kdv ? (
                  // KDV DÖKÜMÜ (v1.496.0): matrah, oran başına KDV, genel toplam — faturadaki dip toplamla aynı.
                  // Cariye yazılan GENEL TOPLAM (KDV dahil).
                  <div data-fis-kdv-dokumu="1" style={{ display: "inline-grid", gridTemplateColumns: "auto auto", columnGap: 14, rowGap: 2, textAlign: "right", fontSize: 12, fontWeight: 600, color: "var(--erp-text-2)" }}>
                    <span>Matrah (KDV hariç)</span>
                    <span data-fis-matrah="1">{cevrimSonucu.kdv.matrah.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {pbSembol}</span>
                    {cevrimSonucu.kdv.oranlar.map((o) => (
                      <React.Fragment key={o.oran}>
                        <span>KDV %{o.oran}</span>
                        <span data-fis-kdv-oran={o.oran}>{o.kdv.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {pbSembol}</span>
                      </React.Fragment>
                    ))}
                    <span style={{ fontSize: 15, fontWeight: 700, color: ana }}>Fiş Toplamı (KDV dahil)</span>
                    <span data-fis-genel-toplam="1" style={{ fontSize: 15, fontWeight: 700, color: ana }}>{cevrimSonucu.toplam.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {pbSembol}</span>
                  </div>
                ) : (
                  <>Fiş Toplamı: {cevrimSonucu.toplam.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {pbSembol}</>
                )}
              </div>
              {cevrilecekler.length > 0 && !cevrimEksik && (
                <div style={{ fontSize: 10, fontWeight: 400, color: "var(--erp-text-2)", marginTop: 2 }}>
                  Farklı para birimindeki satırlar {paraBirimi} karşılığına çevrildi; cariye tek hareket yazılır.
                </div>
              )}
            </div>
          </div>
        );
      })()}
        </>) },
      ]} />


    </div>
  );
}

