function StokModule({ koliler, onStokFisiKes, kapsam = "genel", onFiyatGrubuMarj, onReceteSablonuKaydet, kurlar, kurGecmisi, onFiseGitNo, hedefUrunId, hedefSekme, onHedefTuketildi, donusHedefi, onDonusYap, stokRezervasyonlari, tumSiparisler, items, onSave: onSaveHam, showToast, tanimlar, onGoToTanimlar, cariler, onCariHareket, onGoToCari, onRemoveHareketGlobal, siparisler, uretim, onGoToSiparis, onSiparisPenceresiAc, onGoToUretim, onCopaAt, onYeniRenkKaydet, onBarkodTamamla, onRenkleriTipeBagla, onHizliCariEkle, onYeniMalzemeTipiKaydet, onYeniOlcuKaydet, onYeniMamulTipiKaydet, onYeniOzelKodAlani, onKombinasyonOlustur, onMamulRenkEtiketleri, onAsortiOlustur, kullaniciYetkisiVar, onayIste, onPencereAc, aktifPencereId, onPencereKapat, onPencereKucult, acikUrunIdleri, onCevirilerKaydet, onSiteGruplariKaydet, onStk2OkumaYenile }) {
  // A3-R (v1.744.903): KAYIT SINIRINDA reçete proses kimliği — yalnız bu kayıtta DEĞİŞEN ürünler (önceki `items` nesnesinden farklı olanlar)
  // 055 `receteKimlikDamgasi`ndan geçer; dokunulmayan ürün aynı nesne kalır (gereksiz yazma yok). Ayrıntı ve kurallar 055'te.
  const onSave = (next, ...dig) => onSaveHam(Array.isArray(next) ? next.map((p) => {
    const e = p && (items || []).find((x) => x.id === p.id);
    return !p || e === p ? p : receteKimlikDamgasi(p, e, tanimlar && tanimlar.prosesler, tanimlar && tanimlar.araProsesler);
  }) : next, ...dig);
  const [showForm, setShowForm] = useState(false);
  // ARAMA KAPSAMA GÖRE AYRI (v1.596.0 — kullanıcı: "mamul arama ile stok arama aynıları kalıyor, hammadde ile ayrılsın"):
  // Stok ve Mamul Stok aynı bileşen (kapsam prop'u), tek `query` iki ekranda da görünüyordu. Metin kapsam başına tutulur.
  const [aramaMetinleri, setAramaMetinleri] = useState({});
  const query = aramaMetinleri[kapsam] || "";
  const setQuery = (v) => setAramaMetinleri((x) => ({ ...x, [kapsam]: typeof v === "function" ? v(x[kapsam] || "") : v }));
  const [filterCat, setFilterCat] = useState("Tümü");
  // Pasif görünümü: açıkken YALNIZCA pasif kartlar listelenir. Ayrı bir sekme olması bilinçli —
  // pasifleri aktiflerin arasına karıştırmak, pasife almanın amacını ortadan kaldırırdı.
  const [pasifSekme, setPasifSekme] = useState(false);
  // KATALOG AYRI SEKME DEĞİL, AYNI EKRANIN İKİNCİ GÖRÜNÜMÜ (kullanıcı kararı, 6 Eylül: "İlave
  // sekme açmayalım, burayı daha katalog gibi kullanalım"). Aynı `filtered` verisi, farklı çizim:
  // arama, kategori sekmeleri ve süzgeçler ikisinde de aynı işi görüyor. Ayrı sekme olsaydı
  // süzgeçler iki yerde durur ve ikisi ayrışırdı.
  const [katalogMod, setKatalogMod] = useState(false);
  // MÜŞTERİ GÖRÜNÜMÜ: maliyet tarafı gizlenir (alış fiyatı, tedarikçi, stok değeri). Ekranı
  // müşteriye çevirmek fuarda tek hareket; o hareketin maliyeti göstermemesi gerekiyor.
  const [musteriGorunumu, setMusteriGorunumu] = useState(false);
  // KATALOG FİYATLARI (v1.584.0 → v1.590.0): hangi kaynakların gösterileceği artık BULUTTA (`tanimlar.katalogFiyatKaynaklari`,
  // Fiyat Listesi ekranından seçilir, en fazla 3) — "herkes farklı fiyatlar görmesin". Cihaza özel yerel seçim kalktı.
  // CARİYE ÖZEL fiyatlar BİLEREK yok (aşağıdaki "fiyatBul çağrılmaz" kuralı aynen); maliyet de yok. Müşteri görünümünde
  // alış tipli kaynaklar gizli.
  const katalogKaynaklari = katalogFiyatAnahtarlari(tanimlar);
  const [katalogUrunId, setKatalogUrunId] = useState(null);
  const [katalogRenk, setKatalogRenk] = useState("");
  const [katalogFotoAcik, setKatalogFotoAcik] = useState(false);
  // ÖZEL KOD SÜZGECİ — iki aşamalı: önce HANGİ alan, sonra hangi DEĞER.
  // Tek aşamalı olsaydı bütün alanların bütün değerleri tek listede karışırdı; "147" hem taban
  // numarası hem kalıp numarası olabilir ve ikisi aynı şey değil.
  const [filterOzelKodId, setFilterOzelKodId] = useState("");
  const [filterOzelKodDeger, setFilterOzelKodDeger] = useState("Tümü");
  const [yeniKodAlaniGiris, setYeniKodAlaniGiris] = useState(false);
  const [yeniKodAlaniAdi, setYeniKodAlaniAdi] = useState("");
  // HANGİ ÜRÜN KARTI GÖRÜNÜYOR — TEK KAYNAK: uygulamanın pencere yöneticisi.
  //
  // Kullanıcı (11 Eylül): "Üst sekmeler düzgün çalışmıyor, stok içinden küçültüyoruz sonra geri
  // dönüşte o stoğu değil stok yönetimini açıyor."
  //
  // Eskiden modül KENDİ `acikUrunId`sini tutuyordu — tek bir değer. Şeritte birden çok ürün sekmesi
  // durabiliyordu ama modül yalnız EN SON açılanı hatırlıyordu: Deri küçültülüp Bot açılınca
  // `acikUrunId` Bot oluyor, şeritten Deri'ye dokunulunca `aktifPencereId` Deri ama kart koşulu
  // Bot'u beklediği için hiçbir kart çizilmiyor, Stok listesi görünüyordu — şerit "Deri" derken
  // ekran listeyi gösteriyordu. Bot kapatılınca da `acikUrunId` null oluyor, şerit Deri'yi etkin
  // gösterip ekran yine liste kalıyordu.
  //
  // Artık iki doğruluk kaynağı yok: açık kartlar `acikUrunIdleri`nden (şeritteki ürün sekmeleri),
  // görünen kart `aktifPencereId`den okunuyor.
  //
  // HER AÇIK KART KURULU KALIYOR, yalnız etkin olmayanlar gizli — modüllerin sekme değişiminde
  // durumunu korumasıyla aynı mantık. Tek kart çizilseydi Deri → Bot → Deri geçişinde Deri'nin
  // kartı yeniden kurulur, içindeki sekme ve yarım girişler kaybolurdu ("girdiğiniz bilgiler
  // korunur" sözü bozulurdu).
  //
  // Yönlendirmeyle gelen sekme ÜRÜN BAŞINA: { [urunId]: { sekme, sayac } }. `sayac` her
  // yönlendirmede artıyor ve kartın anahtarına giriyor — aynı ürüne aynı sekmeyle ikinci kez
  // gelindiğinde de kart yeniden kurulup sekme uygulanıyor (eski anahtar `id-sekme` bunu yapamıyordu).
  const [hedefSekmeleri, setHedefSekmeleri] = useState({});

  // Başka bir modülden gelen yönlendirme: ürünü aç ve istenen sekmeyi hazırla.
  // Hedef TÜKETİLİR (onHedefTuketildi) — aksi halde kullanıcı ürünü kapattığında aynı hedef
  // yeniden tetiklenir ve kart kendiliğinden tekrar açılırdı.
  useEffect(() => {
    if (!hedefUrunId) return;
    const p = items.find((x) => x.id === hedefUrunId);
    if (!p) { onHedefTuketildi && onHedefTuketildi(); return; }
    setHedefSekmeleri((onceki) => ({
      ...onceki,
      [hedefUrunId]: { sekme: hedefSekme || null, sayac: ((onceki[hedefUrunId] || {}).sayac || 0) + 1 },
    }));
    if (onPencereAc) onPencereAc("urun", hedefUrunId, `Ürün: ${p.ad}`, {});
    onHedefTuketildi && onHedefTuketildi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hedefUrunId]);

  // Reçete kurarken eksik hammaddeyi akışı bölmeden açar.
  //
  // Ürün AYRINTISIZ doğar: yalnızca ad, kategori ve birim. Renk/beden, fiyat ve tedarikçi
  // sonradan ürün kartından tamamlanır. Amaç reçeteyi bitirebilmek; eksiksiz bir ürün kartı
  // doldurmak için akışı durdurmak, kullanıcıyı asıl işinden koparıyordu.
  //
  // Dönüş: yeni ürünün kimliği — çağıran onu doğrudan seçebilsin.
  function hizliHammaddeEkle(ad) {
    const yeniAd = String(ad || "").trim();
    if (!yeniAd) return null;

    // Aynı adlı ürün varsa YENİSİ AÇILMAZ. Kopya ürün, stoğu ikiye böler ve reçeteler
    // farklı kayıtlara bağlanır — sonradan birleştirmesi çok zor bir karışıklık.
    const mevcut = items.find(
      (p) => p.ad.toLocaleLowerCase("tr-TR").trim() === yeniAd.toLocaleLowerCase("tr-TR")
    );
    if (mevcut) { showToast(`"${yeniAd}" zaten kayıtlı — mevcut ürün seçildi`); return mevcut.id; }

    const birim = (tanimlar.birimler && tanimlar.birimler.length > 0) ? tanimlar.birimler[0].ad : "";
    if (!birim) { showToast("Önce Tanımlar → Birimler bölümünden en az bir birim ekleyin"); return null; }

    // Kullanıcı kaydı (v1.744.87, 013): yazılan ad oluşturma anında düzelir; çağıran (ürün seçici) kimliği kullanır.
    const urun = kullaniciKaydi({
      id: uid("stok"), ad: yeniAd, kategori: "Hammadde", birim,
      // Alış fiyatı girilmedi → null (fiyat eksik; B-1c, 1.744.951 — önceden 0 yazılıyordu).
      alisFiyati: null, alisParaBirimi: "₺", satisFiyati: 0, satisParaBirimi: "₺",
      tedarikciId: "", kapakResmi: "", olcuTipi: "Boyut",
      varsayilanProses: "", malzemeTipi: "", mamulTipi: "", sezon: "", sezonYili: "",
      hareketler: [], ekFiyatlar: [], recete: [], prosesUcretleri: {},
      ozelKodlar: {},
      // Standart/Standart YER TUTUCU ile doğar, boş dizi ile değil.
      //
      // Varyantsız bir ürün, uygulamanın birçok yerinde "hiç satırı yok" durumuna düşüyor:
      // renk eklemek boş sonuç veriyor, stok girişi yapılamıyor, matris çizilmiyor.
      // Yer tutucu satır, ilk gerçek renk eklendiğinde onun yerini alır (bkz. placeholderMi).
      variants: [{ renk: "Standart", beden: "Standart", miktar: 0, minStok: 0 }],
      renkResimleri: {},
    });
    onSave([urun, ...items]);
    if (onBarkodTamamla) onBarkodTamamla(urun.id, true);   // v1.603.0: barkod kendiliğinden (stok no + kodlar)
    showToast(`"${urun.ad}" hammadde olarak eklendi — ayrıntıları ve renk / ölçü kullanımını Stok kartından tamamlayın`);
    return urun.id;
  }

  function urunAc(id) {
    const p = items.find((x) => x.id === id);
    if (onPencereAc && p) onPencereAc("urun", id, `Ürün: ${p.ad}`, {});
  }
  const [showBagimsizGiris, setShowBagimsizGiris] = useState(false);

  const [form, setForm] = useState(emptyForm());
  const [yeniTedarikciAcik, setYeniTedarikciAcik] = useState(false);
  const [yeniTedarikciAd, setYeniTedarikciAd] = useState("");

  function yeniTedarikciKaydet() {
    const yeniId = onHizliCariEkle && onHizliCariEkle(yeniTedarikciAd, "Tedarikçi");
    if (!yeniId) return;
    // Oluşan cari DOĞRUDAN seçili hale gelir: kullanıcının bir de listeden bulup seçmesi
    // gereksiz bir adım olurdu.
    setForm((onceki) => ({ ...onceki, tedarikciId: yeniId, tedarikciKodu: "" }));
    setYeniTedarikciAcik(false);
    setYeniTedarikciAd("");
  }
  const [selRenkler, setSelRenkler] = useState([]);
  const [selBedenler, setSelBedenler] = useState([]);
  const [bedensiz, setBedensiz] = useState(false);
  const [yeniMalzemeTipiGiris, setYeniMalzemeTipiGiris] = useState(false);
  const [yeniMalzemeTipiAdi, setYeniMalzemeTipiAdi] = useState("");
  // Ürün eklerken listede olmayan ölçüyü (beden/boyut) yerinde tanımlamak için.
  const [yeniOlcuAcik, setYeniOlcuAcik] = useState(false);
  const [yeniOlcuAdi, setYeniOlcuAdi] = useState("");
  const [yeniMamulTipiGiris, setYeniMamulTipiGiris] = useState(false);
  const [yeniMamulTipiAdi, setYeniMamulTipiAdi] = useState("");
  const [yeniRenkGiris, setYeniRenkGiris] = useState(false);
  const [yeniRenkAdi, setYeniRenkAdi] = useState("");
  const [renkDegiskenSayisi, setRenkDegiskenSayisi] = useState(1);
  const [kombiRenkSecimleri, setKombiRenkSecimleri] = useState({}); // { [pozisyon]: renkAdi }
  const [yeniModelRengiModuStok, setYeniModelRengiModuStok] = useState(false);
  const [matrix, setMatrix] = useState(null); // { renkler, bedenler, values, renkResimleri }

  function emptyForm() {
    // Varsayılan birim TANIMLARDAN gelir, sabit değil.
    //
    // Önceden "çift" sabit yazılıydı: kullanıcının birim listesinde olmayan bir değer, yeni açılan
    // her ürüne varsayılan olarak yapışıyordu. Sonra o ürünün kartında birim yanlış görünüyor,
    // reçete ve ihtiyaç tabloları da yanlış birimle çalışıyordu.
    //
    // Liste boşsa boş bırakılır — uydurulmuş bir birim, boş bırakmaktan daha zararlı.
    const ilkBirim = (tanimlar.birimler && tanimlar.birimler.length > 0) ? tanimlar.birimler[0].ad : "";
    return {
      ad: "", kategori: "Hammadde", birim: ilkBirim, minStok: "",
      alisFiyati: "", alisParaBirimi: "₺", satisFiyati: "", satisParaBirimi: "₺", tedarikciId: "", kapakResmi: "",
      olcuTipi: "Beden", varsayilanProses: "", malzemeTipi: "", mamulTipi: "", sezon: "", sezonYili: "",
      renkBasligi: "",
      // Hammadde renk kullanımı (v1.744.116): varsayılanı YOK — kullanıcı seçer.
      renkKullanimi: "",
    };
  }

  const isMamul = form.kategori === "Mamul";

  function toggleRenk(ad) {
    setSelRenkler((prev) => (prev.includes(ad) ? prev.filter((x) => x !== ad) : [...prev, ad]));
  }
  function toggleBeden(ad) {
    setSelBedenler((prev) => (prev.includes(ad) ? prev.filter((x) => x !== ad) : [...prev, ad]));
  }

  function buildMatrix() {
    if (!form.ad.trim()) return showToast("Ürün adı gerekli");
    // Hammadde renk / ölçü kullanımı (v1.744.116): seçim eksik ya da seçilen kalemlerle çelişiyorsa matris kurulmaz.
    const hyHata = hyFormDenetle(form, bedensiz, selRenkler, selBedenler);
    if (hyHata) return showToast(hyHata);
    // Renk/beden seçilmemişse varsayılan olarak "Standart" (renksiz/bedensiz basit stok kartı) kullanılır —
    // seçim zorunlu değildir, istenirse sonradan Stok kartından "Renk Ekle"/"Beden Ekle" ile genişletilebilir.
    const renkler = selRenkler.length > 0 ? selRenkler : ["Standart"];
    const bedenler = bedensiz ? ["Standart"] : (selBedenler.length > 0 ? selBedenler : ["Standart"]);
    const values = {};
    renkler.forEach((r) => bedenler.forEach((b) => (values[cellKey(r, b)] = "0")));
    setMatrix({ renkler, bedenler, values, renkResimleri: {} });
  }

  function setMatrixRenkResmi(renk, url) {
    setMatrix((m) => ({ ...m, renkResimleri: { ...m.renkResimleri, [renk]: url } }));
  }

  function removeMatrixRenkResmi(renk) {
    setMatrix((m) => {
      const ri = { ...m.renkResimleri };
      delete ri[renk];
      return { ...m, renkResimleri: ri };
    });
  }

  // KİMLİK ESASLI (v1.744.55): yeni ürünün HER varyantı yenidir — seçilen her renk ve ölçü adı tek bir KAYDA bağlanmalı. Aynı adda
  // birden çok kayıt varsa hangisi olduğu sorulur (kayıt seçme penceresi); vazgeçilirse, kimlikler okunamıyorsa ya da kayıt pasifse
  // ürün KAYDEDİLMEZ (hiçbir şey yazılmadan çıkılır). Seçilen kimlikler köprüye kadar taşınır (045 `kimlikSecimiYaz`).
  // Sorular BEKLEME içerdiği için ayrı adımda: form ve matris bekleme ÖNCESİ alınır (pencere açıkken form değiştirilemez), kayıt
  // gövdesi (`urunuKaydet`) aynı çizimin değerleriyle çalışır.
  async function saveProduct() {
    const m = matrix, f = form;
    if (!m) return;
    const yeniUrunId = uid("stok");
    const mamulBilesenleri = {};
    // Hammadde renk / ölçü kullanımı (v1.744.116): renksiz / ölçüsüz seçilen kartta "Standart" satırı bir KAYDA bağlanmaz — adı
    // "Standart" olan gerçek bir renk / ölçü kaydı varsa bile (renksizlik addan değil karttan gelir). Kayıt sorusu hiç sorulmaz.
    const hyAlan = hyFormAlanlari(f, bedensiz);
    for (const rHam of m.renkler) {
      if (hyAlan.renkKullanimi === "renksiz") break;
      if (kombinasyonEtiketiFormatindaMi(rHam)) continue;   // model rengi etiketi: kodu tekil
      const s = await kimlikKaydiSec("renk", rHam, null, tanimlar, null);
      if (!s.tamam) { if (s.vazgecildi) showToast(`Ürün kaydedilmedi — "${rHam}" için renk kaydı seçilmedi`); return; }
      if (s.id) { mamulBilesenleri[rHam] = s.id; kimlikSecimiYaz("renk", yeniUrunId, rHam, s.id); }
    }
    for (const b of m.bedenler) {
      if (hyAlan.olcuKullanimi === "olcusuz") break;
      const s = await kimlikKaydiSec("olcu", b, f.olcuTipi || "Beden", tanimlar, null);
      if (!s.tamam) { if (s.vazgecildi) showToast(`Ürün kaydedilmedi — "${b}" için ölçü kaydı seçilmedi`); return; }
      if (s.id) kimlikSecimiYaz("olcu", yeniUrunId, b, s.id);
    }
    // Sunucu paketi (156) kurulu değilse alanlar GÖNDERİLMEZ (sütun yok; toplu ürün yazması düşerdi) — kart bugünkü gibi belirlenmemiş açılır.
    // İleti AYRI gösterilmez, kayıt iletisine eklenir: hemen ardından gelen "Ürün ve matris kaydedildi" aynı anda üstüne yazıyor ve
    // bu uyarı ekrana hiç çıkmıyordu (senaryo-hammadde-yapi, 4 Aralık).
    let hyYaz = !!hyAlan.renkKullanimi, hyNotu = "";
    if (hyYaz && !(await hyPaketKurulu())) {
      hyYaz = false;
      hyNotu = " — DİKKAT: sunucuda hammadde renk / ölçü paketi kurulu değil, kartın renk / ölçü kullanımı BELİRLENMEDİ (sonra kartta belirlenebilir)";
    }
    return urunuKaydet(yeniUrunId, mamulBilesenleri, hyYaz ? hyAlan : {}, hyNotu);
  }
  async function urunuKaydet(yeniUrunId, mamulBilesenleri, hyAlan, hyNotu = "") {
    hyAlan = hyAlan || {};
    if (!matrix) return;

    // MÜKERRER AD KONTROLÜ. Aynı ürünün iki kez açılması, stok ve reçetelerin ikiye bölünmesi
    // demektir: siparişte hangisinin seçildiğine göre farklı hammadde ihtiyacı çıkar, stok
    // miktarları hiçbir zaman toplanmaz ve sorun genellikle çok geç fark edilir.
    // Kategori ayrımı YAPILMAZ: "Kutu" adında hem mamul hem hammadde olması da karışıklık üretir.
    const yeniAd = form.ad.trim();
    if (!yeniAd) { showToast("Ürün adı girin"); return; }
    // Birimsiz ürün, reçete ve ihtiyaç tablolarında boş sütun üretir. Tanımlarda hiç birim
    // yoksa kullanıcı önce oraya yönlendirilir; uydurulmuş bir varsayılan atamak yanlış olur.
    if (!form.birim) {
      showToast("Önce Tanımlar → Birimler bölümünden en az bir birim ekleyin");
      return;
    }
    const cakisan = items.find((p) => urunAdiAnahtari(p.ad) === urunAdiAnahtari(yeniAd));
    if (cakisan) {
      showToast(
        `"${cakisan.ad}" adında bir ürün zaten var (${cakisan.kategori})` +
        (cakisan.pasif ? " — pasif durumda, Pasifler sekmesinden aktife alabilirsiniz" : "")
      );
      return;
    }

    // Minimum stok artık ürün seviyesinde girilmiyor. Sebep: eşik renk/bedene göre değişir —
    // 38 numara siyahtan 20 çift bulundurulurken 45 numara bordodan 2 çift yeterli olabilir.
    // Tek bir ürün geneli değer, gerçek ihtiyacı yansıtmadığı için ya hep boş bırakılıyor ya da
    // yanlış uyarı üretiyordu. Yeni varyantlar 0 ile başlar; eşik, matristeki hücreye tıklanarak
    // renk/beden bazında girilir (StokGirisHucre > "min: 0").
    const varsayilanMinStok = 0;
    const variants = [];
    // MAMULDE DÜZ RENK ADI → KODLU MODEL RENGİ (v1.717.0, 083): formda listeden/yeni girilen tek renkler düz adla duruyor;
    // kayıtta Tanımlar'da 1 renkli model rengi açılır ("1058 - Siyah"). Kombinasyon biçimli olanlar olduğu gibi kalır.
    const mamulEtiket = form.kategori === "Mamul" && onMamulRenkEtiketleri ? onMamulRenkEtiketleri(matrix.renkler, { renkIdleri: mamulBilesenleri }) : {};
    matrix.renkler.forEach((rHam) => {
      const r = mamulEtiket[rHam] || rHam;
      matrix.bedenler.forEach((b) => {
        variants.push({ renk: r, renkId: (hyAlan.renkKullanimi === "renksiz" ? null : (kimlikSatirKimligi("renk", yeniUrunId, r) || renkKimligiBul(r, (tanimlar.renkler || [])))), beden: b, miktar: parseFloat(matrix.values[cellKey(rHam, b)]) || 0, minStok: varsayilanMinStok });
      });
    });
    const yeniStokKodu = (form.stokKodu || "").trim();
    const kodCakisan = yeniStokKodu && items.find((p) => stokKoduAnahtari(p.stokKodu) === stokKoduAnahtari(yeniStokKodu));
    if (kodCakisan) { showToast(`"${yeniStokKodu}" stok kodu "${kodCakisan.ad}" ürününde kullanılıyor`); return; }
    // ALIŞ FİYATI (B-1c, 1.744.951; 035 `alisFiyatiGirdisiCoz`): boş → null (eksik), 0 → 0, bozuk / eksi → kayıt yok, neden söylenir.
    const yeniAlisFiyati = alisFiyatiGirdisiCoz(form.alisFiyati);
    if (yeniAlisFiyati.hata) { showToast(yeniAlisFiyati.hata); return; }
    // Kullanıcı kaydı (v1.744.87, 013): ad oluşturma anında düzelir — hangi yoldan kaydedilirse kaydedilsin.
    const product = kullaniciKaydi({
      id: yeniUrunId,
      ad: form.ad.trim(),
      ...(yeniStokKodu ? { stokKodu: yeniStokKodu } : {}),
      kategori: form.kategori,
      birim: form.birim,
      alisFiyati: yeniAlisFiyati.deger,
      alisParaBirimi: form.alisParaBirimi || "₺",
      satisParaBirimi: form.satisParaBirimi || "₺",
      // HAMMADDEDE DE SATIŞ FİYATI VAR (kullanıcı, 6 Eylül). Atölye artan deriyi, fazla tabanı
      // satabiliyor; satış fişi kesilirken fiyatın bir yerden gelmesi gerekiyor. Eskiden bu alan
      // hammaddede sıfıra çekiliyordu.
      satisFiyati: parseFloat(form.satisFiyati) || 0,
      tedarikciId: form.tedarikciId || "",
      // Tedarikçi kodu (v1.744.370): yalnız tedarikçi seçili ve kod girilmişse yazılır (`ek` içinde; kodsuz kart alanı hiç taşımaz).
      ...(form.tedarikciId && (form.tedarikciKodu || "").trim() ? { tedarikciKodu: form.tedarikciKodu.trim() } : {}),
      // Satın alınan ürün (v1.744.29): yalnız mamulde ve işaretliyse yazılır (`ek` alanında saklanır).
      ...(isMamul && form.satinAlinan ? { satinAlinan: true } : {}),
      kapakResmi: form.kapakResmi || "",
      olcuTipi: form.olcuTipi,
      // Hammadde renk / ölçü kullanımı (v1.744.116): yalnız yeni hammaddede ve sunucu paketi kuruluysa (saveProduct sorar).
      ...(hyAlan.renkKullanimi ? { renkKullanimi: hyAlan.renkKullanimi, olcuKullanimi: hyAlan.olcuKullanimi } : {}),
      // Renk alanının başlığı (v1.494.0): "Renk" varsayılanı kayda yazılmaz.
      renkBasligi: ((form.renkBasligi || "").trim() === "Renk" ? "" : (form.renkBasligi || "").trim()),
      varsayilanProses: form.varsayilanProses || "",
      malzemeTipi: form.kategori === "Hammadde" ? (form.malzemeTipi || "") : "",
      mamulTipi: form.kategori === "Mamul" ? (form.mamulTipi || "") : "",
      sezon: form.kategori === "Mamul" ? (form.sezon || "") : "",
      // Yıl da yalnız mamulde: hammaddenin koleksiyon yılı yok.
      sezonYili: form.kategori === "Mamul" ? (form.sezonYili || "") : "",
      // Boş bırakılan alanlar kayda YAZILMIYOR: boş anahtarlar kaydı şişirir ve "dolu mu"
      // kontrollerini yanıltır.
      ozelKodlar: Object.fromEntries(
        Object.entries(form.ozelKodlar || {}).filter(([, v]) => String(v || "").trim())),
      // AÇILIŞ HAREKETLERİ — ürün oluşturulurken girilen miktarlar için hareket yazılır.
      //
      // Önceden miktar doğrudan varyanta yazılıyor, hiç hareket üretmiyordu. Sonuç: kayıtlı stok
      // ile hareket geçmişi tutmuyor ("Fark: +264" uyarısı tam olarak bunun belirtisiydi) ve
      // stoğun nereden geldiği izlenemiyordu.
      //
      // Kaynak "Manuel": bu bir alım ya da üretim değil, sayım/devir kaydıdır.
      hareketler: variants
        .filter((v) => v.miktar > 0)
        .map((v) => ({
          id: uid("hrk"),
          tarih: new Date().toISOString(),
          renk: v.renk, beden: v.beden, miktar: v.miktar,
          kaynak: "Manuel",
          fisNo: `ACILIS-${bugunYerel()}`,
          aciklama: "Açılış stoğu (ürün oluşturulurken girildi)",
        })),
      ekFiyatlar: [],
      recete: [],
      prosesUcretleri: {},
      variants,
      renkResimleri: matrix.renkResimleri || {},
    });
    // TEK FİŞ DEFTERİ (v1.739.0): sunucu yolunda başlangıç miktarı AÇILIŞ FİŞİ (ACL-…). Fişin satırı ürünü sunucuda bulmalı: önce
    // ürün STOKSUZ kaydedilir (kart + renk/ölçü), sonra miktarlar fişle. Fiş yazılamazsa ürün sıfır stokla kalır, kullanıcı uyarılır
    // (Stok Girişi'nden girilebilir). Listeler bekleme ÖNCESİ kurulur.
    const matrisRenkleri = matrix.renkler;   // bekleme sonrası da kullanılır — ÖNCE alınır (bayat okuma olmasın)
    const sunucuYolu = !!onStokFisiKes && fisKesYolu() && product.hareketler.length > 0;
    if (sunucuYolu) {
      const stoksuz = { ...product, hareketler: [], variants: product.variants.map((v) => ({ ...v, miktar: 0 })) };
      const tam = { ...product, hareketler: product.hareketler.map((h) => ({ ...h, fisNo: FIS_YER })) };
      const once = [stoksuz, ...items];
      const sonra = [tam, ...items];
      await onSave(once);
      onStokFisiKes({ fis: { tur: "Açılış", onek: "ACL", kaynak: "Manuel", aciklama: `Açılış stoğu — ${product.ad} (ürün oluşturulurken girildi)` },
        eskiStok: once, yeniStok: sonra, anahtar: `acilis-urun|${product.id}`, hataEtiketi: `${product.ad} başlangıç stoğu` })
        .then((no) => { if (no) showToast(`Ürün ve matris kaydedildi — başlangıç stoğu ${no}${hyNotu}`); else if (no === null) showToast(`Ürün kaydedildi ama başlangıç stoğu YAZILAMADI — Stok › Stok Girişi'nden girin${hyNotu}`); });
    } else {
      onSave([product, ...items]);
    }
    // BARKOD KENDİLİĞİNDEN (v1.603.0): kart kaydedilince stok no + renk/ölçü kodları atanır, Barkodlar sekmesinde
    // "Barkodları oluştur"a ya da Paketleme'ye gerek kalmaz. Ürün henüz state'te değil; 100 kuyruğa alır.
    if (onBarkodTamamla) onBarkodTamamla(product.id, true);
    // Seçilen renkler ürünün malzeme tipine bağlanıyor (v1.471.0, bkz. `renkleriTipeBagla`).
    if (product.malzemeTipi && onRenkleriTipeBagla) onRenkleriTipeBagla(matrisRenkleri, product.malzemeTipi);
    setForm(emptyForm());
    setSelRenkler([]);
    setSelBedenler([]);
    setBedensiz(false);
    setMatrix(null);
    setShowForm(false);
    if (!sunucuYolu) showToast(`Ürün ve matris kaydedildi${hyNotu}`);
  }

  // Defter ile bakiye arasındaki farkı, BAKİYEYİ DEĞİŞTİRMEDEN deftere yazar.
  //
  // Normal stok girişi hem hareket ekler hem miktarı değiştirir. Burada istenen bunun yarısı:
  // miktar zaten doğru (kullanıcının saydığı, elindeki stok), eksik olan onu açıklayan KAYIT.
  // Bu yüzden yalnızca hareket eklenir, varyanta dokunulmaz.
  //
  // Muhasebede doğru olan da budur: tutmayan bir bakiyeyi silmek değil, farkı açıklayan kaydı
  // oluşturmak. Böylece geçmiş izlenebilir kalır ve bundan sonraki denetimler temiz çıkar.
  // Kayıtlı stok ile hareket geçmişini eşitler.
  //
  // FARKI TEK VARYANTA YAZMAK YANLIŞTI: 15 adetlik bir kutu stoğu üç ayrı renkte olabilir; hepsini
  // ilk renge yazmak toplamı düzeltir ama varyant bazında yeni bir yanlış üretir. Hangi rengin
  // hareketi eksikse ona yazılmalı.
  //
  // Bu yüzden fark VARYANT VARYANT hesaplanır: her renk/beden için "kayıtlı miktar − o varyantın
  // hareket neti" bulunur, sıfırdan farklı olanlara ayrı hareket yazılır.
  //
  // variants BİLEREK değiştirilmiyor: kayıtlı stok doğru kabul edilir, eksik olan geçmiştir.
  async function defterDuzeltmeYaz(productId) {
    const urun = items.find((p) => p.id === productId);
    if (!urun) return;
    // TEK FİŞ DEFTERİ (v1.734.0): sunucu yolunda düzeltme satırları tek açılış fişinde (ACL-…, numarayı sunucu verir).
    const sunucuYolu = !!onStokFisiKes && fisKesYolu();
    const duzeltmeNo = sunucuYolu ? FIS_YER : null;

    const hareketNeti = {};
    (urun.hareketler || []).forEach((h) => {
      const anahtar = `${h.renk}|${h.beden}`;
      hareketNeti[anahtar] = stokYuvarla((hareketNeti[anahtar] || 0) + (h.miktar || 0));
    });

    const zaman = new Date().toISOString();
    const yeniHareketler = [];
    (urun.variants || []).forEach((v) => {
      const anahtar = `${v.renk}|${v.beden}`;
      const fark = stokYuvarla((v.miktar || 0) - (hareketNeti[anahtar] || 0));
      if (Math.abs(fark) < 0.000001) return;
      yeniHareketler.push({
        id: uid("hrk"), tarih: zaman,
        renk: v.renk, beden: v.beden, miktar: fark,
        kaynak: "Manuel", cariId: null,
        fisNo: duzeltmeNo || `ACILIS-${zaman.slice(0, 10)}`,
        aciklama: "Açılış / defter düzeltmesi — kayıtlı stok ile hareket geçmişi eşitlendi",
      });
    });

    // Hareketi olup varyantı olmayan durum: geçmişte silinmiş bir renk. Bunları da sıfırlamak
    // gerekir, yoksa defter toplamı tutmaz.
    Object.entries(hareketNeti).forEach(([anahtar, net]) => {
      const [renk, beden] = anahtar.split("|");
      const varyantVar = (urun.variants || []).some((v) => v.renk === renk && v.beden === beden);
      if (varyantVar || Math.abs(net) < 0.000001) return;
      yeniHareketler.push({
        id: uid("hrk"), tarih: zaman,
        renk, beden, miktar: -net,
        kaynak: "Manuel", cariId: null,
        fisNo: duzeltmeNo || `ACILIS-${zaman.slice(0, 10)}`,
        aciklama: "Defter düzeltmesi — bu renk/beden artık üründe tanımlı değil",
      });
    });

    if (yeniHareketler.length === 0) { showToast("Fark yok — defter zaten tutuyor"); return; }

    const next = items.map((p) =>
      p.id === productId
        ? { ...p, hareketler: [...yeniHareketler, ...(p.hareketler || [])].slice(0, HAREKET_GECMIS_SINIRI) }
        : p
    );
    const toplam = stokYuvarla(yeniHareketler.reduce((t, h) => t + h.miktar, 0));
    if (sunucuYolu) {
      const no = await onStokFisiKes({ fis: { tur: "Açılış", onek: "ACL", kaynak: "Manuel", aciklama: `Defter düzeltmesi — ${urun.ad}` },
        eskiStok: items, yeniStok: next, anahtar: `duzeltme|${productId}`, hataEtiketi: "Defter düzeltmesi" });
      if (!no) return;
      showToast(`${no} · ${yeniHareketler.length} düzeltme hareketi yazıldı (net ${toplam > 0 ? "+" : ""}${toplam} ${urun.birim || ""}) — stok miktarı değişmedi`);
      return;
    }
    onSave(next);
    showToast(`${yeniHareketler.length} düzeltme hareketi yazıldı (net ${toplam > 0 ? "+" : ""}${toplam} ${urun.birim || ""}) — stok miktarı değişmedi`);
  }


  // Herhangi bir siparişe bağlı olmadan, birden fazla beden için TEK seferde (atomik) stok girişi/çıkışı yapar.
  // bedenMiktarlari: { [beden]: miktarString }, yon: "Giriş" (+) veya "Çıkış" (-).
  // `kimlikSatirlari` (v1.744.52): form kimlik esaslı çalıştıysa seçilen varyantlar — [{ varyantId, renkId, olcuId, beden, miktar }].
  // Hareket yine ad taşır (ekran ve defter gösterimi); sunucuya giden satır varyant KİMLİĞİYLE gider (`kimlik` haritası, hareket kimliği →).
  async function bagimsizStokGirisiYap(productId, renk, bedenMiktarlari, yon, not, cariBaglantisi, kimlikSatirlari) {
    // SIRALI NUMARA (16 Eylül): rastgele dört hane çakışabiliyordu — aynı numarayı taşıyan iki
    // ayrı giriş, geri alma ve defter eşleştirmesini bozar. `fisNoUret` sayaçlı ve tarihli.
    // TEK FİŞ DEFTERİ (v1.734.0): sunucu yolunda numarayı SUNUCU verir (MNL-…), fiş ve satırları tek işlemde; yazılamazsa form
    // açık kalır. Cari bağlantılı giriş (formda kullanılmıyor — hep null) eski yoldan: cari satırı bu kapıdan geçmiyor.
    const sunucuYolu = !!onStokFisiKes && !cariBaglantisi && fisKesYolu();
    const fisNo = sunucuYolu ? FIS_YER : fisNoUret("MNL");
    const tarih = new Date().toISOString();
    let toplamDegisen = 0;
    let toplamMiktar = 0;
    let urunRef = null;
    const kaynak = cariBaglantisi ? (cariBaglantisi.tip === "Alış" ? "Satınalma" : "Satış") : "Manuel";
    const kimlik = {};
    const next = items.map((p) => {
      if (p.id !== productId) return p;
      urunRef = p;
      const yeniHareketler = [];
      const girdiler = kimlikSatirlari ? kimlikSatirlari.map((k) => [k.beden, k.miktar, k]) : Object.entries(bedenMiktarlari).map(([b, m]) => [b, m, null]);
      girdiler.forEach(([beden, miktarStr, k]) => {
        const miktar = parseFloat(miktarStr) || 0;
        if (miktar <= 0) return;
        const delta = yon === "Çıkış" ? -miktar : miktar;
        toplamDegisen++;
        toplamMiktar += miktar;
        const h = {
          id: uid("hrk"), tarih, renk, beden, miktar: delta,
          kaynak, cariId: (cariBaglantisi && cariBaglantisi.cariId) || null, fisNo, not: not || "",
        };
        if (k && k.varyantId) kimlik[h.id] = { varyantId: k.varyantId, renkId: k.renkId || null, olcuId: k.olcuId || null };
        yeniHareketler.push(h);
      });
      if (yeniHareketler.length === 0) return p;
      return {
        ...p,
        variants: p.variants.map((v) => {
          // Aynı adlı iki varyant kimlikle ayrı ayrı girildiyse ekrandaki (adla gruplu) satıra ikisinin toplamı işlenir.
          const top = yeniHareketler.filter((x) => x.renk === v.renk && x.beden === v.beden).reduce((t, x) => t + x.miktar, 0);
          return top ? { ...v, miktar: stokYuvarla(v.miktar + top) } : v;
        }),
        hareketler: [...yeniHareketler, ...(p.hareketler || [])].slice(0, HAREKET_GECMIS_SINIRI),
      };
    });
    if (toplamDegisen === 0) {
      showToast("Girilen bir miktar yok");
      return false;
    }
    if (sunucuYolu) {
      const no = await onStokFisiKes({
        fis: { tur: yon === "Çıkış" ? "Çıkış" : "Giriş", onek: "MNL", kaynak, aciklama: `Bağımsız stok ${yon === "Çıkış" ? "çıkışı" : "girişi"}${not ? ` — ${not}` : ""}` },
        eskiStok: items, yeniStok: next, anahtar: `bagimsiz|${productId}|${renk}`, hataEtiketi: `Stok ${yon === "Çıkış" ? "çıkışı" : "girişi"}`,
        kimlik,
      });
      if (!no) return false;
      showToast(`Stok ${yon === "Çıkış" ? "çıkışı" : "girişi"} kaydedildi — fiş: ${no}`);
      return true;
    }
    onSave(next);

    if (cariBaglantisi && cariBaglantisi.cariId && urunRef) {
      const tutar = toplamMiktar * (parseFloat(cariBaglantisi.birimFiyat) || 0);
      const ortakHareket = {
        tarih: tarih.slice(0, 10),
        yon: cariBaglantisi.tip === "Alış" ? "Borç" : "Alacak",
        tutar,
        odemeSekli: "Nakit",
        vade: "",
        fisNo,
        urunAd: urunRef.ad, renk, beden: "Karma", miktar: toplamMiktar, birim: urunRef.birim,
        aciklama: `${cariBaglantisi.tip === "Alış" ? "Cariden Alış" : "Cariye Satış"}: ${urunRef.ad} · ${renk} · ${toplamMiktar} ${urunRef.birim}`,
      };
      const defter = cariBaglantisi.defter || "Genel";
      const hareketler = (() => {
        if (defter !== "Muhasebe") return [{ ...ortakHareket, id: uid("hrk"), defter }];
        const genelId = uid("hrk");
        const resmiId = uid("hrk");
        return [
          { ...ortakHareket, id: genelId, defter: "Muhasebe" },
        ];
      })();
      onCariHareket(cariBaglantisi.cariId, hareketler);
      showToast(`${cariBaglantisi.tip === "Alış" ? "Cariden alış" : "Cariye satış"} kaydedildi — fiş: ${fisNo}`);
    } else {
      showToast(`Stok ${yon === "Çıkış" ? "çıkışı" : "girişi"} kaydedildi — fiş: ${fisNo}`);
    }
  }

  // KALDIRILDI: stokDuzelt — matristeki miktara tıklayıp doğrudan yeni sayı yazma özelliği.
  // Sorun şuydu: miktarı değiştiriyor ama HİÇBİR HAREKET KAYDI oluşturmuyordu. Böylece stok
  // hareketleri listesiyle gerçek miktar birbirinden sessizce ayrılıyor, "bu 40 adet nereden
  // geldi?" sorusunun cevabı hiçbir yerde bulunamıyordu. Envanterin denetlenebilir kalması için
  // stok SADECE hareket üzerinden (bağımsız stok girişi, sipariş teslimi, üretim girişi) değişmeli.
  // Sayım farkı girmek gerekiyorsa doğru yol, "Bağımsız Stok Girişi" formundan giriş/çıkış fişi
  // oluşturmaktır — o zaman fark hem miktara işler hem geçmişte iz bırakır.

  function minStokGuncelle(productId, renk, beden, yeniMinStok) {
    const next = items.map((p) => {
      if (p.id !== productId) return p;
      return {
        ...p,
        variants: p.variants.map((v) =>
          v.renk === renk && v.beden === beden ? { ...v, minStok: Math.max(0, yeniMinStok) } : v
        ),
      };
    });
    onSave(next);
  }

  // Ürünün hâlâ "renksiz/bedensiz" varsayılan (tek Standart/Standart) durumda olup olmadığını tespit eder.
  // Ürün henüz "gerçek" bir renk/beden yapısına sahip değil mi?
  //
  // İKİ DURUM VAR ve önceden yalnızca birincisi kapsanıyordu:
  //   1. Tek bir Standart/Standart yer tutucu satırı
  //   2. HİÇ VARYANT YOK — reçeteden hızlı eklenen hammaddeler böyle doğuyor
  //
  // İkincisi kapsanmadığı için renk eklemek hiçbir şey yapmıyordu: `bedenler` listesi boş
  // olduğundan `bedenler.map(...)` boş dizi üretiyor, ürüne hiçbir varyant eklenmiyordu.
  // Kullanıcı düğmeye basıyor, hiçbir şey olmuyor ve sebebi de görünmüyordu.
  function placeholderMi(p) {
    if (!p.variants || p.variants.length === 0) return true;
    // Tek satırın rengi VE bedeni yer tutucu ("Standart" ya da boş — v1.493.0, `olcuGoster` ortak kural).
    return p.variants.length === 1 && !olcuGoster(p.variants[0].renk) && !olcuGoster(p.variants[0].beden);
  }

  // `secenek.renkKodu`: kartın "renk aç" sorusundan gelen görünüm rengi (yeni açılan renk tanımına yazılır).
  // `secenek.renkId` (v1.744.54): kartta listeden SEÇİLEN renk kaydının kimliği. Varyant ada bakılarak açılmaz: kimlik tek değilse
  // (aynı adda iki kayıt, seçim yok), okunamıyorsa ya da kayıt pasifse hiçbir şey eklenmez, sebebi söylenir (045 `kimlikSecimCoz`).
  // Yalnız stok v2 açıkken (varyantı sunucu kimlikle açar); eski yolda davranış aynen.
  function kimlikliEkleKontrol(tur, urunId, ad, tip, secilenId) {
    if (!stokV2Aktif()) return true;
    kimlikReddiTemizle(urunId, tur === "renk" ? ad : null, tur === "olcu" ? ad : null);   // yeniden deneme: eski ret işareti kalkar
    const s = kimlikSecimCoz(tur, ad, tip, tanimlar, secilenId);
    if (s.durum === "tek") { kimlikSecimiYaz(tur, urunId, ad, s.id); return true; }
    if (s.durum === "yok") return true;   // hiçbir yerde kayıt yok: bu işlemde yeni tanım açılıyor, ad tek anlamlı
    showToast(kimlikSecimHatasi(tur, ad, s));
    return false;
  }
  // Ekleme sonucu: sunucu yazmayı reddettiyse (ya da köprü kimlik yüzünden göndermediyse) satır "sunucuya kaydedilmedi" işaretlidir
  // (045 ret deposu) ve bildirim bunu söyler; yoksa başarı bildirimi verilir. Ağ hatasında kayıt bekleyen deftere düşer (eski davranış).
  function eklemeSonucunuBildir(yazim, urunId, basari, ne) {
    const baslangic = Date.now();
    showToast(`${ne} ekleniyor — sunucuya gönderiliyor…`);
    Promise.resolve(yazim).then((r) => {
      const retler = kimlikReddiUrunde(urunId).filter((x) => x.zaman >= baslangic);   // yalnız BU eklemenin reddi (önceki işaretler sayılmaz)
      if (retler.length) showToast(`${ne} SUNUCUYA KAYDEDİLMEDİ — ${retler[retler.length - 1].sebep} Satır kartta "Sunucuya kaydedilmedi" olarak işaretlendi; kaldırıp düzelterek yeniden ekleyin.`);
      else if (r && r.ok === false) showToast(`${ne} bu cihazda eklendi ama sunucuya henüz yazılamadı (${String(r.hata || "").slice(0, 140)}) — bekleyen kayıtlarda.`);
      else showToast(basari);
    });
  }
  function addRenkToProduct(productId, renk, secenek = {}) {
    renk = renk.trim();
    if (!renk) return;
    if (!kimlikliEkleKontrol("renk", productId, renk, null, secenek.renkId)) return;
    // MAMULE TEK RENK DE MODEL RENGİ (v1.717.0, 083): "Taba Süet" → "1058 - Taba Süet". Sipariş/teklif formu zaten
    // böyle açıyordu; kart ve stok formu düz ad yazıyor, aynı ürünün renkleri iki biçimde kalıyordu.
    const hedef = items.find((p) => p.id === productId);
    let modelRengiOldu = false;
    let modelRengiKimligi = null;   // aynı tıklamada açılan model renginin kaydı (v1.744.96) — varyant ve reçete satırı bununla doğar
    if (hedef && hedef.kategori === "Mamul" && onMamulRenkEtiketleri && !kombinasyonEtiketiFormatindaMi(renk)) {
      const bilesenId = stokV2Aktif() ? kimlikSatirKimligi("renk", productId, renk) : null;   // az önce `kimlikliEkleKontrol` yazdı (tek / seçilen kayıt)
      const kimlikSonuc = {};
      const etiketler = onMamulRenkEtiketleri([renk], { renkKodlari: secenek.renkKodu ? { [renk]: secenek.renkKodu } : undefined, renkIdleri: bilesenId ? { [renk]: bilesenId } : undefined, kimlikSonuc });
      modelRengiKimligi = kimlikSonuc[renk] || null;
      modelRengiOldu = !!etiketler[renk] && etiketler[renk] !== renk;
      renk = etiketler[renk] || renk;
      // Model rengi etiketi ("1058 - Taba Süet") ayrı bir kayıttır (kodu tekil); o da tek anlamlı olmalı.
      if (modelRengiOldu && !kimlikliEkleKontrol("renk", productId, renk, null, null)) return;
    }
    let receteOzeti = null;
    const next = items.map((p) => {
      if (p.id !== productId) return p;
      const s = urunRenkEkleHali(p, renk, modelRengiOldu ? modelRengiKimligi : null);
      receteOzeti = s.receteOzeti;
      return s.urun;
    });
    const yazim = onSave(next);
    // Model rengine çevrildiyse etiket bildirimde görünsün: kullanıcı karttaki "1058 - Taba Süet" adının nereden geldiğini bilsin.
    const eklendi = modelRengiOldu ? `Model rengi ${renk} eklendi` : "Renk eklendi";
    // BAŞARI BİLDİRİMİ SUNUCU SONUCUNA GÖRE (v1.744.55 — ölçüm: sunucu varyantı reddettiğinde ekranda "Renk eklendi" kalıyordu). Stok v2'de
    // varyantı sunucu açar: önce "gönderiliyor", sonuç gelince "eklendi" ya da "EKLENMEDİ". Eski yolda bildirim eskisi gibi hemen verilir.
    // REÇETE ÖZETİ BİLDİRİMDE (v1.744.100 — kullanıcı: "otomatik renksiz ile eşleşmemeli, uyarı verip boş kalmalı"). Stok v2 yolu (canlı)
    // yalnız "eklendi" diyordu; eşleşmeyen hammadde ancak reçete matrisinde görülüyordu. Artık iki yolda da boş kalan hammaddeler ADIYLA yazılır.
    const ozetli = receteOzeti && (receteOzeti.satirlar.length || receteOzeti.bosGruplar.length)
      ? `${eklendi} · reçete: ${receteOzeti.satirlar.length} satır kopyalandı${receteOzeti.gecmisSayisi ? ` · ${receteOzeti.gecmisSayisi} renk geçmişten (kırmızı) — kontrol edin` : ""}${receteOzeti.bosGruplar.length ? ` · ${Array.from(new Set(receteOzeti.bosGruplar)).join(", ")}: eşleştirin (reçetede turuncu "eşleştir…")` : ""}`
      : eklendi;
    if (stokV2Aktif()) { eklemeSonucunuBildir(yazim, productId, ozetli, modelRengiOldu ? `Model rengi ${renk}` : `"${renk}" rengi`); return; }
    showToast(ozetli);
  }

  // Ürüne renk ekle — SAF (v1.571.0'da `addRenkToProduct`tan ayrıldı; reçeteden yeni renk de kullanıyor).
  // Döner: { urun, receteOzeti }.
  // `renkIdOnce` (v1.744.96): bu işlemde açılan kaydın kimliği (ör. model rengi) — Tanımlar / sunucu henüz bilmediği için ad aramasından önce.
  function urunRenkEkleHali(p, renk, renkIdOnce) {
    let receteOzeti = null;
    const urun = (() => {
      const varsayilanMinStok = (p.variants[0] || {}).minStok || 0;
      // Ürün hâlâ renksiz/bedensiz placeholder durumundaysa, yeni renk eklenince placeholder'ın
      // yerine geçilir (Standart/Standart satırı kalkar, gerçek renk devam eder).
      // YENİ RENK EKLE RENKSİZİ ELLEMEZ (v1.744.73 — kullanıcı: "Bu üründe yeni bir renk mi ekliyorum, yoksa mevcut renksiz varyanta renk
      // mı atıyorum, uygulama bunu ayırsın"; "İşlem görmüş varyant sessizce silinmesin"). Eskiden tek renksiz varyantlı kartta renksiz
      // SESSİZCE yeni rengin yerine geçiyor, değilse engelsizse sessizce kaldırılıyordu (`standartYerTutucuyuKaldir`). İstemci iptal
      // edilmiş hareketleri görmediği için "hareketsiz" sandığı varyantı kaldırabiliyordu (canlı: DENEME HAMMADDE, 4 iptal hareket).
      // Artık renksiz yerinde kalır; ona renk vermek ayrı işlemdir (`renksizeRenkAta`), kaldırmak satırdaki silme düğmesidir.
      // Hiç varyantı olmayan kart (reçeteden hızlı açılan hammadde) için ilk renk tek satır olarak açılır — yoksa hiçbir şey eklenmezdi.
      if (!p.variants || p.variants.length === 0) {
        return { ...p, variants: [{ renk, renkId: (kimlikSatirKimligi("renk", p.id, renk) || renkKimligiBul(renk, (tanimlar.renkler || []))), beden: "Standart", miktar: 0, minStok: varsayilanMinStok }] };
      }
      const bedenler = bedenSirala(Array.from(new Set(p.variants.map((v) => v.beden))));
      if (p.variants.some((v) => v.renk === renk)) return p;
      // Yeni varyant KİMLİKLE doğar: sonradan damgalanmayı beklemez, yeniden adlandırma
      // ilk andan itibaren güvenilir çalışır.
      const yeniRenkId = renkIdOnce || kimlikSatirKimligi("renk", p.id, renk) || renkKimligiBul(renk, (tanimlar.renkler || []));   // kartta seçilen kayıt önce
      const newVariants = bedenler.map((b) => ({ renk, renkId: yeniRenkId, beden: b, miktar: 0, minStok: varsayilanMinStok }));
      // REÇETE GEÇMİŞTEN (v1.564.0): yeni renk için reçete satırları mevcut renkten kopyalanır, hammadde rengi
      // aynı ad / geçmiş karar (kırmızı) / sabit malzeme kuralıyla; bilinmeyen boş kalır (turuncu "eşleştir…").
      const rc = yeniRenkReceteSatirlari(p, renk, items);
      receteOzeti = rc;
      const yeniRecete = rc.satirlar.map((r) => ({ id: uid("recete"), ...r }));
      return { ...p, variants: [...p.variants, ...newVariants], ...(yeniRecete.length ? { recete: [...(p.recete || []), ...yeniRecete] } : {}) };
    })();
    return { urun, receteOzeti };
  }

  // Tek beden ya da BEDEN LİSTESİ (beden grubu, 14 Eylül). Liste tek `onSave` ile yazılıyor: art
  // arda çağrılan tekil eklemeler birbirinin üstüne yazıyor ve yalnız sonuncusu kalıyordu.
  // `secenek`: { olcuId — listeden seçilen ölçü kaydı (tek ölçü eklerken), olcuTipi — kartta seçilen grup (Beden / Boyut) }.
  function addBedenToProduct(productId, beden, secenek = {}) {
    const adlar = (Array.isArray(beden) ? beden : [beden]).map((b) => String(b || "").trim()).filter(Boolean);
    if (adlar.length === 0) return;
    const hedefUrun = items.find((p) => p.id === productId);
    const tip = secenek.olcuTipi || (hedefUrun && hedefUrun.olcuTipi) || "Beden";
    for (const ad of adlar) { if (!kimlikliEkleKontrol("olcu", productId, ad, tip, adlar.length === 1 ? secenek.olcuId : null)) return false; }
    const next = items.map((p) => {
      if (p.id !== productId) return p;
      let sonuc = p;
      adlar.forEach((ad) => { sonuc = bedeniUrunEkle(sonuc, ad); });
      return sonuc;
    });
    const yazim = onSave(next);
    if (stokV2Aktif()) { eklemeSonucunuBildir(yazim, productId, adlar.length > 1 ? `${adlar.length} ölçü eklendi` : `${tip} eklendi`, adlar.length > 1 ? `${adlar.length} ölçü` : `"${adlar[0]}" ölçüsü`); return; }
    showToast(adlar.length > 1 ? `${adlar.length} beden eklendi` : "Beden eklendi");
  }

  // Tek üründe tek beden: yeni ürün nesnesini döndürür, yazmaz (toplu ekleme için).
  function bedeniUrunEkle(urun, beden) {
    const next = [urun].map((p) => {
      const varsayilanMinStok = (p.variants[0] || {}).minStok || 0;
      // Aynı mantık: placeholder durumundaysa, yeni beden eklenince Standart/Standart satırı kalkar.
      if (placeholderMi(p) && bosYerTutucuMu(p)) {   // stoklu/hareketli yer tutucu ezilmez (v1.568.0)
        return { ...p, variants: [{ renk: "Standart", beden, miktar: 0, minStok: varsayilanMinStok }] };
      }
      const renkler = Array.from(new Set(p.variants.map((v) => v.renk)));
      if (p.variants.some((v) => v.beden === beden)) return p;
      const newVariants = renkler.map((r) => ({ renk: r, renkId: renkKimligiBul(r, (tanimlar.renkler || [])), beden, miktar: 0, minStok: varsayilanMinStok }));
      return standartYerTutucuyuKaldir({ ...p, variants: [...p.variants, ...newVariants] }, "beden");
    });
    return next[0];
  }

  // "STANDART" YER TUTUCUSU GERÇEK DEĞER GELİNCE KALKAR (26 Eylül, v1.467.0 — kullanıcı: "standart
  // rengi kaldırmıştık, burada yine çıktı"). Ürüne önce renk eklenince bedeni "Standart" bir satır
  // doğuyor; sonra 36–40 eklenince o sütun kalıyordu (tersi: önce beden, sonra renk → "Standart"
  // renk satırı). Placeholder durumu (`placeholderMi`) yalnız TEK Standart/Standart satırını
  // kapsıyordu. Artık gerçek bir beden/renk eklendiğinde Standart sütun/satır kaldırılıyor — ama
  // YALNIZ silme kuralları izin veriyorsa (stok, hareket, sipariş, üretim, reçete bağı yok):
  // üzerinde iş olan bir Standart kaydı sessizce silinmez, kullanıcı kendisi karar verir.
  // v1.493.0: yer tutucu = "Standart" YA DA boş dize (`olcuGoster` ortak kural); boş kayıtlı eski satır
  // gerçek değer eklenince de kalıyordu. Engel kontrolü her iki yazımla ayrı ayrı yapılıyor.
  // DENETİM (v1.568.0): yer tutucu (Standart/Standart) yalnız ADINA bakılarak siliniyordu; hızlı açılıp 50 birim stok
  // girilmiş hammaddeye ilk renk eklenince o varyant miktar 0 ile yenisine dönüşüyor, stok hareketsiz kayboluyordu.
  // Stoğu ya da hareketi olan yer tutucu yerinde kalır; normal ekleme yolu (`standartYerTutucuyuKaldir` korumalı) işler.
  function bosYerTutucuMu(urun) {
    return !(urun.variants || []).some((v) => (Number(v.miktar) || 0) !== 0) && !(urun.hareketler || []).length;
  }

  function standartYerTutucuyuKaldir(urun, eksen) {
    const yerTutucu = (v) => !olcuGoster(v[eksen]);
    const baskaVar = (urun.variants || []).some((v) => !yerTutucu(v));
    const standartVar = (urun.variants || []).some(yerTutucu);
    if (!baskaVar || !standartVar) return urun;
    const yazimlar = Array.from(new Set((urun.variants || []).filter(yerTutucu).map((v) => v[eksen] == null ? "" : v[eksen])));
    if (yazimlar.some((y) => renkBedenSilmeEngelleri(urun, { [eksen]: y }).length > 0)) return urun;
    // Hareketlerde "Standart" boş dize olarak da yazılabiliyor (`stokAnahtarNrm`): o da iş sayılır.
    if ((urun.hareketler || []).some((h) => stokAnahtarNrm(h[eksen]) === "")) return urun;
    return { ...urun, variants: urun.variants.filter((v) => !yerTutucu(v)) };
  }

  // Bir renk/beden satır ya da sütununun silinmesini ENGELLEYEN nedenleri toplar.
  // Neden gerekli: silme işlemi variants dizisinden ilgili kayıtları çıkarır — yani üzerindeki
  // STOK MİKTARI da hiçbir hareket kaydı bırakmadan yok olur. Bu, envanterin kendiliğinden
  // eksilmesi demektir ve geri alınamaz. Ayrıca siparişler, üretimler ve reçeteler renk/beden
  // adına göre eşleştiği için, silinen bir beden o bağlantıları da sessizce kopartır.
  // Tek bir engel bile bulunursa silme reddedilir; kullanıcıya NEDEN reddedildiği tek tek söylenir.
  function renkBedenSilmeEngelleri(product, { renk, beden }) {
    const engeller = [];
    const eslesir = (v) => (renk ? v.renk === renk : true) && (beden ? v.beden === beden : true);

    const stokluVaryantlar = (product.variants || []).filter((v) => eslesir(v) && (v.miktar || 0) !== 0);
    if (stokluVaryantlar.length > 0) {
      const toplam = stokluVaryantlar.reduce((s, v) => s + v.miktar, 0);
      engeller.push(`üzerinde ${toplam} adet stok var`);
    }

    const hareketSayisi = (product.hareketler || []).filter((h) => (renk ? h.renk === renk : true) && (beden ? h.beden === beden : true)).length;
    if (hareketSayisi > 0) engeller.push(`${hareketSayisi} stok hareketi kayıtlı`);

    const siparisSayisi = (siparisler || []).filter((s) =>
      s.durum !== "İptal" && (s.kalemler || []).some((k) => k.urunId === product.id && (renk ? k.renk === renk : true) && (beden ? k.beden === beden : true))
    ).length;
    if (siparisSayisi > 0) engeller.push(`${siparisSayisi} siparişte kullanılıyor`);

    const uretimSayisi = (uretim || []).filter((o) => {
      if (o.urunId !== product.id) return false;
      if (renk && o.renk !== renk) return false;
      if (beden && !(o.bedenMiktarlari || []).some((bm) => bm.beden === beden)) return false;
      return true;
    }).length;
    if (uretimSayisi > 0) engeller.push(`${uretimSayisi} üretim siparişinde geçiyor`);

    // Bu ürün BAŞKA bir mamulün reçetesinde hammadde olarak, tam da bu renk/bedenle kullanılıyor olabilir.
    const receteKullanan = (items || []).filter((p2) =>
      (p2.recete || []).some((r) => r.hammaddeUrunId === product.id && (renk ? r.renk === renk : true) && (beden ? r.beden === beden : true))
    );
    if (receteKullanan.length > 0) {
      engeller.push(`${receteKullanan.length} ürünün reçetesinde hammadde olarak geçiyor (${receteKullanan.slice(0, 2).map((x) => x.ad).join(", ")}${receteKullanan.length > 2 ? "…" : ""})`);
    }

    // Mamulün KENDİ reçetesi renk/beden bazlı satırlar içeriyorsa, o satırlar sahipsiz kalırdı.
    const kendiRecete = (product.recete || []).filter((r) => (renk ? r.mamulRenk === renk : true) && (beden ? r.mamulBeden === beden : true)).length;
    if (kendiRecete > 0) engeller.push(`kendi reçetesinde ${kendiRecete} satıra bağlı`);

    return engeller;
  }

  // RENKSİZ VARYANTA RENK ATA (v1.744.73) — tasarım ve etki tablosu: stok-v2/RENKSIZ-VARYANT-TASARIM.md §3.
  // Sunucuda bu işlem "yeni renkli varyant aç + renksizi kaldır" olarak yürür (köprü varyantı renk KİMLİĞİYLE anahtarlar; aynı varyant
  // kaydının rengini değiştiren yol yok). Bu yüzden renksizin taşıdığı hiçbir şey yeni renge AKTARILMAZ ve aktarılması gereken bir bağ
  // varsa işlem YAPILMAZ: hedef renk kartta varsa (birleştirme yok), stok, istemcinin gördüğü hareket, sipariş / üretim, reçete bağı,
  // tedarikçi barkodu. Sunucuda yalnız İPTAL edilmiş hareketi olan renksiz silinmez, pasife alınır (geçmiş onda kalır).
  // Döner { engeller, barkodlar: [{ olcu, eski, yeni }], renkId }; engel yoksa atama yapılabilir.
  function renksizAtamaDurumu(product, renk) {
    const ad = String(renk || "").trim();
    const engeller = [];
    // Kimlikle (v1.744.76): gerçek "Standart" kaydına bağlı varyant renksiz değildir, atamaya girmez.
    const renksizler = (product.variants || []).filter((v) => varyantRenksizMi(v, tanimlar));
    if (!renksizler.length) engeller.push("bu kartta renksiz varyant yok");
    // Kimliği dolu ama Tanımlar'da bulunamayan "Standart" adlı varyant renksiz SAYILMAZ (v1.744.78): atamaya girmez, nedeni yazılır.
    const dogrulanamayan = (product.variants || []).filter((v) => !olcuGoster(v.renk) && renkKimligiDogrulanamaz(v, tanimlar)).length;
    if (dogrulanamayan) engeller.push(`${dogrulanamayan} varyantın renk kimliği Tanımlar'da bulunamadı (bozuk ya da okunamayan kimlik) — renksiz sayılmadı, atamaya girmez`);
    if (product.kategori === "Mamul") engeller.push("mamulde renksize renk ataması yok (model rengi ayrı açılır)");
    if (!ad || !olcuGoster(ad)) engeller.push("atanacak rengi seçin");
    if (ad && olcuGoster(ad) && (product.variants || []).some((v) => olcuGoster(v.renk) && kodEsit(v.renk, ad))) {
      engeller.push(`"${ad}" bu kartta zaten ayrı bir varyant — iki varyant otomatik birleştirilmez, ikisi olduğu gibi kalır`);
    }
    const yazimlar = Array.from(new Set(renksizler.map((v) => (v.renk == null ? "" : v.renk))));
    yazimlar.forEach((y) => renkBedenSilmeEngelleri(product, { renk: y }).forEach((e) => engeller.push(`renksiz varyant: ${e}`)));
    // Hareketlerde renksiz "Standart" ya da boş yazılabilir (`stokAnahtarNrm`); ikisi de geçmiştir, yeni renge taşınmaz.
    const hrk = (product.hareketler || []).filter((h) => stokAnahtarNrm(h.renk) === "").length;
    if (hrk) engeller.push(`renksiz varyant: ${hrk} stok hareketi var — geçmiş yeni renge taşınmaz`);
    const harici = (product.hariciBarkodlar || []).filter((x) => !olcuGoster(x.renk)).length;
    if (harici) engeller.push(`renksiz varyanta bağlı ${harici} tedarikçi barkodu var`);
    const renkId = ad ? (kimlikSatirKimligi("renk", product.id, ad) || renkKimligiBul(ad, (tanimlar.renkler || []))) : null;
    const barkodlar = renksizler.map((v) => ({
      olcu: v.beden,
      eski: varyantinBarkodu(product, v, tanimlar) || "",
      yeni: ad ? (varyantinBarkodu(product, { ...v, renk: ad, renkId }, tanimlar) || "") : "",
    }));
    return { engeller: Array.from(new Set(engeller)), barkodlar, renkId };
  }

  function renksizeRenkAta(productId, renk, secilenId) {
    const product = items.find((p) => p.id === productId);
    if (!product) return false;
    const d = renksizAtamaDurumu(product, renk);
    if (d.engeller.length) { showToast(`Renk atanmadı — ${d.engeller.join(" · ")}`); return false; }
    const ad = String(renk).trim();
    const renkId = secilenId || d.renkId;
    if (secilenId) kimlikSecimiYaz("renk", productId, ad, secilenId);
    const next = items.map((p) => (p.id !== productId ? p : {
      ...p,
      variants: (p.variants || []).map((v) => (varyantRenksizMi(v, tanimlar) ? { ...v, renk: ad, renkId } : v)),
    }));
    onSave(next);
    showToast(`Renksiz varyanta "${ad}" atandı`);
    return true;
  }

  function removeRenkFromProduct(productId, renk) {
    const product = items.find((p) => p.id === productId);
    if (!product) return;
    const engeller = renkBedenSilmeEngelleri(product, { renk });
    if (engeller.length > 0) {
      showToast(`"${renk}" rengi silinemez — ${engeller.join(", ")}. Önce bu kayıtları temizleyin.`);
      return;
    }
    const next = items.map((p) =>
      p.id === productId
        ? {
            ...p,
            variants: p.variants.filter((v) => v.renk !== renk),
            renkResimleri: Object.fromEntries(Object.entries(p.renkResimleri || {}).filter(([k]) => k !== renk)),
          }
        : p
    );
    onSave(next);
    showToast(`"${renk}" rengi kaldırıldı`);
  }

  function removeBedenFromProduct(productId, beden) {
    const product = items.find((p) => p.id === productId);
    if (!product) return;
    const engeller = renkBedenSilmeEngelleri(product, { beden });
    if (engeller.length > 0) {
      showToast(`"${beden}" bedeni silinemez — ${engeller.join(", ")}. Önce bu kayıtları temizleyin.`);
      return;
    }
    const next = items.map((p) =>
      p.id === productId ? { ...p, variants: p.variants.filter((v) => v.beden !== beden) } : p
    );
    onSave(next);
    showToast(`"${beden}" bedeni kaldırıldı`);
  }

  // Bir ürünün silinmesini engelleyen bağlantıları toplar. Renk/beden silmedeki
  // renkBedenSilmeEngelleri ile aynı mantık, ürün seviyesinde.
  function urunSilmeEngelleri(product) {
    const engeller = [];
    const hareketler = product.hareketler || [];
    const alisSayisi = hareketler.filter((h) => h.kaynak === "Satınalma").length;
    const satisSayisi = hareketler.filter((h) => h.kaynak === "Satış").length;
    const uretimHareketi = hareketler.filter((h) => h.uretimId || (h.kaynak || "").startsWith("Üretim")).length;
    const digerHareket = hareketler.length - alisSayisi - satisSayisi - uretimHareketi;

    if (alisSayisi > 0) engeller.push(`${alisSayisi} alış hareketi`);
    if (satisSayisi > 0) engeller.push(`${satisSayisi} satış hareketi`);
    if (uretimHareketi > 0) engeller.push(`${uretimHareketi} üretim hareketi`);
    if (digerHareket > 0) engeller.push(`${digerHareket} stok hareketi`);

    const bagliUretimler = (uretim || []).filter((o) => o.urunId === product.id);
    if (bagliUretimler.length > 0) {
      engeller.push(`${bagliUretimler.length} üretim siparişi (${bagliUretimler.slice(0, 3).map((o) => o.siparisNo).join(", ")}${bagliUretimler.length > 3 ? "…" : ""})`);
    }
    const bagliSiparisler = (siparisler || []).filter((s) => s.kalemler.some((k) => k.urunId === product.id));
    if (bagliSiparisler.length > 0) {
      engeller.push(`${bagliSiparisler.length} sipariş (${bagliSiparisler.slice(0, 3).map((s) => s.siparisNo).join(", ")}${bagliSiparisler.length > 3 ? "…" : ""})`);
    }
    const hammaddesiOlarakKullanan = items.filter(
      (p) => p.id !== product.id && (p.recete || []).some((r) => r.hammaddeUrunId === product.id)
    );
    if (hammaddesiOlarakKullanan.length > 0) {
      engeller.push(`${hammaddesiOlarakKullanan.length} ürünün reçetesi (${hammaddesiOlarakKullanan.slice(0, 3).map((p) => p.ad).join(", ")}${hammaddesiOlarakKullanan.length > 3 ? "…" : ""})`);
    }
    return engeller;
  }

  // ÖNEMLİ POLİTİKA DEĞİŞİKLİĞİ: bağlantılı ürünler ARTIK HİÇ SİLİNMİYOR — onayla bile.
  //
  // Eskiden "hepsini birlikte sil" (cascade) seçeneği vardı: ürünle beraber stok hareketleri, üretim
  // siparişleri, sipariş kalemleri ve diğer ürünlerin reçete satırları da siliniyordu. Sorun şu ki
  // bu kayıtlar birbirine bağlı bir AĞ oluşturuyor; bir düğümü çekip almak, bağlı olduğu her yerde
  // delik açıyor. Silinen bir sipariş kaleminin karşılığı cari ekstresinde duruyor, geri sarılan bir
  // üretim başka bir ürünün stoğunu değiştiriyor, boşalan reçete satırı maliyeti sessizce bozuyor.
  // Tek bir "evet" ile geri alınamaz bir zincir başlıyordu.
  //
  // Yeni kural: geçmişi olan kayıt silinmez. Kullanımdan kaldırılması gereken ürün silinmez, pasife
  // alınır ya da yeni işlem girilmez. Yalnızca HİÇ dokunulmamış (hareketsiz, siparişsiz, reçetesiz)
  // ürünler silinebilir — onların silinmesi hiçbir yerde delik açmaz.
  function removeProduct(id) {
    const product = items.find((p) => p.id === id);
    // Dönüş: gerçekten silindiyse true (v1.569.0) — çağıran pencereyi yalnız o zaman kapatır.
    if (!product) return false;

    const engeller = urunSilmeEngelleri(product);
    if (engeller.length > 0) {
      showToast(`"${product.ad}" silinemez — ${engeller.join(", ")} var. Geçmişi olan ürün silinmez; kullanımdan kaldırmak için yeni işlem girmeyin.`);
      return false;
    }

    // Yetkisi olmayan bir kullanıcı silme yapmaya çalışırsa, doğrudan silmek yerine yöneticinin
    // onayına düşürülür; onay bekleyenler panelinden onaylanırsa bu fonksiyon bypassOnay=true ile
    // tekrar çağrılıp gerçek silme işlemi uygulanır.
    if (kullaniciYetkisiVar && !kullaniciYetkisiVar("stok", "silme")) {
      onayIste("stok", "Sil", `"${product.ad}" ürününü sil`, "urunSil", { productId: id });
      return false;
    }

    // Buraya yalnızca bağlantısız ürünler ulaşır — yan etkisi yok, sorunsuz geri yüklenebilir.
    if (onCopaAt) {
      onCopaAt("urun", product.ad, product, {
        ozet: `${product.kategori || "Ürün"}${product.kod ? " · " + product.kod : ""} — bağlantısız`,
        yanEtkiliMi: false,
      });
    }
    onSave(items.filter((p) => p.id !== id));
    showToast("Ürün silindi — Tanımlar > Çöp Kutusu'ndan geri alınabilir");
    return true;
  }


  function ekFiyatEkle(productId, tip, paraBirimi, tutar) {
    const n = parseFloat(tutar);
    if (!n || n <= 0) return;
    const next = items.map((p) =>
      p.id === productId
        ? { ...p, ekFiyatlar: [...(p.ekFiyatlar || []), { id: uid("fiyat"), tip, paraBirimi, tutar: n }] }
        : p
    );
    onSave(next);
  }

  function ekFiyatSil(productId, ekFiyatId) {
    const next = items.map((p) =>
      p.id === productId ? { ...p, ekFiyatlar: (p.ekFiyatlar || []).filter((f) => f.id !== ekFiyatId) } : p
    );
    onSave(next);
  }



  // Birden fazla reçete satırını TEK seferde (tek onSave çağrısıyla) siler — döngü içinde art arda
  // receteSatiriSil çağırmak, her çağrının aynı (henüz güncellenmemiş) items'ı kullanması yüzünden
  // sadece SON silinen id'nin etkili olmasına yol açıyordu (öncekiler geri "diriliyordu").
  function receteSatirlariSilToplu(productId, satirIdleri) {
    if (!satirIdleri || satirIdleri.length === 0) return;
    const idSet = new Set(satirIdleri);
    const next = items.map((p) =>
      p.id === productId ? { ...p, recete: (p.recete || []).filter((r) => !idSet.has(r.id)) } : p
    );
    onSave(next);
  }

  // Bir reçete grubunu tek seferde günceller: eski satırları siler ve yenilerini ekler (tutarlılık için tek işlemde).
  // `ekAlanlar` (v1.558.0): reçeteyle AYNI yazımda üründe değişecek başka alanlar (şablondan gelen işçilik
  // ücretleri, ara prosesler). Ayrı bir `urunGuncelle` çağrısı aynı çizimdeki eski `items`tan hesaplayıp
  // reçete eklemesini EZERDİ.
  // `hammaddeRengi` (v1.571.0): { hammaddeId, renk } — reçeteden "yeni renk" seçildiyse hammadde kartına o renk
  // AYNI yazımda eklenir (ayrı `onSave` eski listeyle yazıp reçete değişikliğini silerdi).
  // `onceId` (v1.744.317): silme yokken yeni satırlar sona değil bu kimlikli satırın ÖNÜNE konur (bekleyen kart kaynaktaki yerinde açılsın).
  function receteGrubuGuncelle(productId, silinecekIdler, yeniSatirlar, ekAlanlar, hammaddeRengi, onceId) {
    const next = items.map((p) => {
      if (hammaddeRengi && p.id === hammaddeRengi.hammaddeId && p.id !== productId) return urunRenkEkleHali(p, hammaddeRengi.renk).urun;
      if (p.id !== productId) return p;
      // Düzenlenen satır KİMLİĞİNİ korur (v1.744.58, 055 `receteSatirKimlikleriniKoru`); yalnız karşılığı olmayan (gerçek kopya / yeni) satır yeni kimlik alır.
      const eklenenler = receteSatirKimlikleriniKoru(p.recete, silinecekIdler, yeniSatirlar);
      // YERİNDE GÜNCELLE (v1.567.0): değişen satırlar (renk, boy, açıklama…) silinip SONA ekleniyordu; reçete kartı
      // her düzenlemede listenin sonuna kayıyordu. Yeni satırlar ilk silinen satırın yerine konur; silme yoksa sona.
      const sil = new Set(silinecekIdler);
      const sonuc = [];
      let yerlesti = false;
      (p.recete || []).forEach((r) => {
        if (!yerlesti && sil.size === 0 && onceId && r.id === onceId) { sonuc.push(...eklenenler); yerlesti = true; }
        if (!sil.has(r.id)) { sonuc.push(r); return; }
        if (!yerlesti) { sonuc.push(...eklenenler); yerlesti = true; }
      });
      if (!yerlesti) sonuc.push(...eklenenler);
      return { ...p, ...(ekAlanlar || {}), recete: sonuc };
    });
    onSave(next);
  }

  function prosesUcretGuncelle(productId, proses, ucret) {
    const next = items.map((p) =>
      p.id === productId ? { ...p, prosesUcretleri: { ...(p.prosesUcretleri || {}), [proses]: ucret } } : p
    );
    onSave(next);
  }



  // SONUÇ DÖNER + İLETİ SUNUCU SONUCUNA GÖRE (1.744.960 devamı): saveStok tabloYaz sonucunu döndürür. "Ürün güncellendi" yalnız sunucu
  // kabulünde; reddedilen / henüz gönderilemeyen değişiklik başarılı gösterilmez (ekranda kalır — Jut). Çağıran (ör. 160 asorti barkodu)
  // kendi iletisini aynı sonuca bağlar; bu iletiden SONRA çıkar (aynı sözün sonraki .then'i) ve onun yerine geçer.
  function urunGuncelle(productId, fields) {
    const next = items.map((p) => (p.id === productId ? { ...p, ...fields } : p));
    const yazim = Promise.resolve(onSave(next));
    yazim.then((r) => showToast(yazimSonucIletisi(r, "Ürün güncellendi", "Ürün değişikliği")), () => showToast("Ürün değişikliği SUNUCUYA KAYDEDİLMEDİ"));
    return yazim;
  }

  function updateKategori(productId, kategori) {
    // Mamule çevrilen bir ürünün ölçü tipi de Beden'e alınır: mamulde boyut kavramı yok, aksi halde
    // ürün "Boyut bazlı" görünmeye devam eder ve beden ekleme listesi boş kalırdı.
    const next = items.map((p) =>
      p.id === productId
        ? { ...p, kategori, olcuTipi: kategori === "Mamul" ? "Beden" : (p.olcuTipi || "Beden") }
        : p
    );
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.962): urunGuncelle ile aynı kural; onSave (saveStok) yazım sonucunu döndürür.
    const yazim = Promise.resolve(onSave(next));
    yazim.then((r) => showToast(yazimSonucIletisi(r, "Kategori güncellendi", "Kategori değişikliği")), () => showToast("Kategori değişikliği SUNUCUYA KAYDEDİLMEDİ"));
    return yazim;
  }

  function updateKapakResmi(productId, url) {
    const next = items.map((p) => (p.id === productId ? { ...p, kapakResmi: url } : p));
    onSave(next);
  }

  // TEKNİK ÇİZİM (17 Eylül): ürünün üretim çizimleri ve teknik notu.
  // Görseller `teknikCizimler: [{ id, gorsel, baslik }]`, not `teknikNot` (serbest metin).
  // Kapak resmiyle aynı yolu kullanıyor: ColorSwatch görseli veriyor, burada listeye giriyor.
  function teknikCizimEkle(productId, url) {
    if (!url) return;
    const next = items.map((p) => (p.id === productId
      ? { ...p, teknikCizimler: [...(p.teknikCizimler || []), { id: uid("tcz"), gorsel: url, baslik: "" }] }
      : p));
    onSave(next);
    showToast("Teknik çizim eklendi");
  }

  function teknikCizimSil(productId, cizimId) {
    const next = items.map((p) => (p.id === productId
      ? { ...p, teknikCizimler: (p.teknikCizimler || []).filter((c) => c.id !== cizimId) }
      : p));
    onSave(next);
  }

  function teknikCizimGuncelle(productId, cizimId, alanlar) {
    const next = items.map((p) => (p.id === productId
      ? { ...p, teknikCizimler: (p.teknikCizimler || []).map((c) => (c.id === cizimId ? { ...c, ...alanlar } : c)) }
      : p));
    onSave(next);
  }

  function kapasiteKaydet(productId, kapasite) {
    onSave(items.map((p) => (p.id === productId ? { ...p, kapasite } : p)));
  }

  function teknikNotDegistir(productId, metin) {
    const next = items.map((p) => (p.id === productId ? { ...p, teknikNot: metin } : p));
    onSave(next);
  }

  function updateRenkResmi(productId, renk, url) {
    const next = items.map((p) =>
      p.id === productId ? { ...p, renkResimleri: { ...(p.renkResimleri || {}), [renk]: url } } : p
    );
    onSave(next);
  }

  function removeRenkResmi(productId, renk) {
    const next = items.map((p) => {
      if (p.id !== productId) return p;
      const ri = { ...(p.renkResimleri || {}) };
      delete ri[renk];
      return { ...p, renkResimleri: ri };
    });
    onSave(next);
  }

  // KAPSAM (25 Eylül, v1.455.0 — kullanıcı: "stokta mamul stoğunu ayıralım, sekme şeklinde değil,
  // deponun alt sekmesi olsun"). Aynı modül iki menü öğesinden açılıyor: "Stok" hammadde / yarı
  // mamul / hizmet, "Mamul Stok" yalnız mamul. TEK modül, iki kopya değil: ürün pencereleri, formlar
  // ve kurallar tek yerde; iki kopya aynı ürünü iki pencerede açıp birbirini ezerdi.
  // `items` yine TÜM stok (reçete, ad çakışması, kullanılan yerler); yalnız LİSTE kapsama göre.
  const kapsamKategorileri = kapsam === "mamul" ? ["Mamul"] : kapsam === "hammadde" ? KATEGORILER.filter((k) => k !== "Mamul") : KATEGORILER;
  const kapsamItems = items.filter((p) => kapsamKategorileri.includes(p.kategori));
  // Kapsam değişince kategori süzgeci sıfırlanıyor; mamulde tek kategori olduğundan "Mamul"
  // (yeni ürün de mamul açılsın diye — `yeniKategori` bu süzgeçten okuyor).
  useEffect(() => { setFilterCat(kapsam === "mamul" ? "Mamul" : "Tümü"); }, [kapsam]);
  const aktifItems = kapsamItems.filter((p) => !p.pasif);
  const pasifSayisi = kapsamItems.length - aktifItems.length;

  function pasifDegistir(id, yeniDurum) {
    const urun = items.find((p) => p.id === id);
    if (!urun) return;
    onSave(items.map((p) => (p.id === id ? { ...p, pasif: yeniDurum } : p)));
    showToast(
      yeniDurum
        ? `"${urun.ad}" pasife alındı — geçmişi duruyor, yeni işlemlerde seçilemez`
        : `"${urun.ad}" yeniden aktif`
    );
  }

  // TANIM SIRASI ÖNEMLİ: aşağıdaki `filtered` bunu kullanıyor. Sonra tanımlansaydı bileşen
  // "Cannot access before initialization" ile çöküyordu — TDZ denetleyicisi bileşen içindeki
  // `const` sırasına bakmadığı için bunu yakalamadı, tarayıcı senaryosu yakaladı.
  const ozelKodAlanlari = tanimlar.ozelKodAlanlari || [];

  const filtered = kapsamItems.filter((p) => {
    // Pasifler ayrı sekmede. Varsayılan görünüm yalnızca aktifleri gösterir — pasifi de listelemek,
    // "pasife alma"nın işe yaramaması demek olurdu.
    if (pasifSekme ? !p.pasif : !!p.pasif) return false;
    // Özel kodlar ARAMAYA da giriyor: hem alan adı hem değer. "taban" yazmak taban alanı dolu
    // olanları, "147" yazmak o değere sahip olanı buluyor. Yalnızca ÜRÜNE UYGULANAN alanlar
    // taranıyor (genel + kendi tipi); başka tipin alanı bu üründe zaten yok.
    // TEK SÜZGEÇ: ARAMA ÇUBUĞU (kullanıcı, 6 Eylül: "stok yönetimi ekranı çok dolu, filtreler her
    // tarafı kapattı; üstteki hepsini kapat, arama çubuğundan filtre yapalım sadece").
    //
    // Beş ayrı açılır süzgeç (malzeme tipi, mamul tipi, sezon, sezon yılı, özel kod + değeri)
    // ekranın üst şeridini dolduruyordu. Hepsi ARAMANIN İÇİNE alındı: yazılan kelime ürün adında,
    // renk/bedende, özel kodlarda, KATEGORİDE, tipte, sezonda ve YILDA aranıyor.
    //
    // "hammadde" yazmak kategoriyi, "yazlık" sezonu, "2027" yılı, "taban" özel kod alanını
    // süzüyor — eskiden bunların her biri ayrı bir açılır listeydi.
    const haystack = [
      p.ad, p.stokKodu,
      p.kategori,
      p.malzemeTipi, p.mamulTipi,
      p.sezon, p.sezonYili,
      ozelKodMetni(p, ozelKodAlanlari),
      // Tedarikçi kodu (v1.744.370): tedarikçinin numarasıyla da bulunsun.
      tedarikciKoduMetni(p),
      p.variants.map((v) => `${v.renk} ${v.beden}`).join(" "),
    ].filter(Boolean).join(" ").toLocaleLowerCase("tr-TR");
    // BOŞLUKLA AYRILAN HER KELİME AYRI ARANIYOR: "mamul yazlık" ikisini de taşıyanı bulur.
    // Tek dize olarak arasaydık kelime sırası önemli olurdu ve "yazlık mamul" hiçbir şey bulmazdı.
    const matchQ = query.trim().toLocaleLowerCase("tr-TR").split(/\s+/).filter(Boolean)
      .every((kelime) => haystack.includes(kelime));
    const matchCat = filterCat === "Tümü" || p.kategori === filterCat;
    // Alan seçili ama değer "Tümü" ise: O ALANI DOLU OLANLAR. "Tabanı olanları göster" ayrı ve
    // sık sorulan bir soru; boş bırakılmış kayıtları ayıklamanın da yolu bu.
    //
    // Eşleşme ALAN KİMLİĞİYLE. İndisle olsaydı, tipe göre alan listesi değiştiği için aynı indis
    // iki üründe iki farklı alanı gösterirdi.
    const matchOzelKod = !filterOzelKodId ? true : (() => {
      const dgr = String(((p.ozelKodlar || {})[filterOzelKodId]) || "").trim();
      return filterOzelKodDeger === "Tümü" ? !!dgr : dgr === filterOzelKodDeger;
    })();
    return matchQ && matchCat && matchOzelKod;
  });

  // ---- KATALOG ---------------------------------------------------------------------------------
  //
  // FİYAT KURALI — işin en ince noktası (kullanıcı, 6 Eylül): "Fiyatlar çekilecek ama burada ince
  // nokta, sadece ana ekrandaki fiyatlar; çünkü özel fiyatlar görünmesi tehlikeli."
  //
  // Bu yüzden katalog `fiyatBul`u HİÇ ÇAĞIRMIYOR. `fiyatBul` cari kimliği ve fiyat grubuyla
  // çalışıp müşteriye özel fiyatı döndürüyor; ekranda bir müşteriye başka bir müşterinin fiyatını
  // göstermek pahalı bir hata olurdu. Katalog yalnızca ürün kaydının KENDİ alanlarını okuyor:
  // `satisFiyati` ve `alisFiyati`. Fiyatlandırma sekmesindeki kurallar buraya sızmıyor.
  // İKİ FİYATIN İKİ AYRI BİRİMİ VAR. Önceden tek `paraBirimi` vardı ve ALIŞIN birimiydi:
  // katalogda satış fiyatı yanlış birimle gösteriliyordu.
  const katalogSecenekleri = fiyatListesiKaynaklari(tanimlar.fiyatGruplari || []).filter((k) => !k.maliyet);
  const katalogGosterilen = katalogKaynaklari.map((key) => katalogSecenekleri.find((k) => k.key === key)).filter(Boolean)
    .filter((k) => !(musteriGorunumu && k.tip === "Alış"));
  const katalogFiyatSatirlari = (p) => katalogGosterilen.map((k) => {
    const f = urunKaynakFiyati(p, k);
    const yazi = f.gizli ? GIZLI_HUCRE : f.fiyat > 0 ? `${Number(f.fiyat).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[f.paraBirimi] || f.paraBirimi}` : "—";
    return { key: k.key, ad: k.genel ? (k.tip === "Satış" ? "Satış" : "Alış") : k.ad, yazi, var: f.fiyat > 0 || !!f.gizli };   // gizli → "gizli" yazar, "fiyat girilmemiş" DEĞİL
  });
  const katalogFiyat = (p) => ({
    satis: p.satisFiyati || 0,
    satisBirimi: p.satisParaBirimi || "₺",
    alis: p.alisFiyati || 0,
    alisBirimi: p.alisParaBirimi || "₺",
  });

  const katalogRenkleri = (p) => Array.from(new Set((p.variants || []).map((v) => v.renk)));   // sirasiz-tamam
  // Tam ekran gösterilen görsel: { url, ad } | null
  const [buyukGorsel, setBuyukGorsel] = useState(null);

  const katalogGorsel = (p, renk) => (renk ? (p.renkResimleri || {})[renk] : "") || p.kapakResmi || "";
  const katalogStok = (p, renk) => (p.variants || [])
    .filter((v) => !renk || v.renk === renk)
    .reduce((t, v) => t + (v.miktar || 0), 0);

  // Fotoğrafla bulma havuzu: SÜZÜLMÜŞ listenin ürün+renkleri. Kategori sekmesi ya da arama
  // daraltılmışsa arama da o kadar daralıyor — süzgeç ile aramanın ayrışmaması bu sayede.
  const katalogHavuzu = filtered.flatMap((p) => katalogRenkleri(p).map((r) => ({
    urunId: p.id, urunAd: p.ad, renk: r, gorsel: katalogGorsel(p, r),
    etiket: p.kategori,
  })));

  const katalogUrun = katalogUrunId ? filtered.find((p) => p.id === katalogUrunId) : null;

  function katalogAc(urunId, renk) {
    const p = items.find((x) => x.id === urunId);
    setKatalogUrunId(urunId);
    setKatalogRenk(renk || (p ? (katalogRenkleri(p)[0] || "") : ""));
    setKatalogFotoAcik(false);
  }

  // ---- KATALOG DETAYI — büyük görsel + çevresinde varyantlar --------------------------------
  //
  // Kullanıcı: "1 büyük resim ve etrafında varyant resimleri listelenecek… amaç web sitesinden
  // alışveriş yapıyor gibi." Varyanta tıklamak büyük görseli ve stok dökümünü birlikte
  // değiştiriyor: seçilen renk, bakılan şeyin tamamı.
  //
  // DETAY IZGARANIN İÇİNDE, TIKLANAN KARTIN HEMEN ALTINDA çiziliyor. Önceden ızgaranın ÜSTÜNDE
  // duruyordu: aşağıdaki bir karta tıklayan kullanıcı, açılan detayı görmek için sayfayı yukarı
  // kaydırmak zorunda kalıyordu (kullanıcı bildirdi, 6 Eylül). Fonksiyona çıkarıldı ki ızgaranın
  // içinden çağrılabilsin.
  const katalogDetayiCiz = (p) => {
        const fiyat = katalogFiyat(p);
        const renkler = katalogRenkleri(p);
        const seciliRenk = renkler.includes(katalogRenk) ? katalogRenk : (renkler[0] || "");
        const bedenler = (p.variants || [])
          .filter((v) => v.renk === seciliRenk)
          .slice()
          .sort((a, b) => String(a.beden).localeCompare(String(b.beden), "tr", { numeric: true }));
        const dolular = ozelKodCiftleri(p, ozelKodAlanlari);
        return (
          <div style={{ border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-lg)", background: "#fff", padding: 16, marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
              <h3 style={{ margin: 0, fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, color: "var(--erp-text)" }}>{p.ad}</h3>
              <KategoriIkonu kategori={p.kategori} size={16} />
              <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>{p.kategori}{p.mamulTipi ? ` · ${p.mamulTipi}` : ""}{p.sezon ? ` · ${p.sezon}` : ""}</span>
              <button className="btn-ghost" data-katalog-detay-kapat="1" style={{ marginLeft: "auto", padding: "4px 12px", fontSize: 12 }} onClick={() => setKatalogUrunId(null)}>
                <X size={13} /> Kapat
              </button>
            </div>

            <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "flex-start" }}>
              {/* BÜYÜK GÖRSEL + ÇEVRESİNDEKİ VARYANTLAR */}
              <div style={{ display: "grid", gap: 8, flex: "0 0 auto" }}>
                {/* RESME TIKLAYINCA TAM EKRAN (kullanıcı, 10 Eylül): 280 pikselik kutuda `objectFit: cover` görüntüyü KIRPIYOR; deri deseni,
                    taban dişi gibi ayrıntılar için tam hâli gerekiyor. AÇI ŞERİDİ (1.744.385, 116 `KatalogAciGorseli`): rengin açı
                    fotoğrafları varsa büyük kutunun altında; dokunulan açı büyük kutuda. Açı yoksa görünüm öncekiyle aynı. */}
                <KatalogAciGorseli urun={p} renk={seciliRenk} anaGorsel={(seciliRenk ? (p.renkResimleri || {})[seciliRenk] : "") || p.kapakResmi || ""}
                  onBuyut={setBuyukGorsel} />
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", maxWidth: 280 }}>
                  {renkler.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setKatalogRenk(r)}
                      title={r}
                      style={{
                        width: 54, height: 54, borderRadius: "var(--erp-r-md)", overflow: "hidden", cursor: "pointer", padding: 0,
                        border: `2px solid ${r === seciliRenk ? "var(--erp-info)" : "var(--erp-border-2)"}`,
                        background: "var(--erp-panel)",
                      }}
                    >
                      {katalogGorsel(p, r)
                        ? <img src={katalogGorsel(p, r)} alt={r} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        : <span style={{ fontSize: 9, color: "var(--erp-text-2)" }}>{r}</span>}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>{seciliRenk || "—"}</div>
              </div>

              {/* BİLGİLER */}
              <div style={{ display: "grid", gap: 12, flex: 1, minWidth: 260 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
                  {katalogFiyatSatirlari(p).map((f, i) => (
                    <span key={f.key} className="mono" data-katalog-detay-fiyat={f.ad} style={{ fontSize: i === 0 ? 24 : 16, fontWeight: 700, color: f.var ? (i === 0 ? "var(--erp-info)" : "var(--erp-text)") : "var(--erp-text-3)" }}>
                      {katalogGosterilen.length > 1 && <span style={{ fontSize: 11, fontWeight: 400, color: "var(--erp-text-2)", marginRight: 4 }}>{f.ad}</span>}
                      {f.var ? f.yazi : (i === 0 ? "fiyat girilmemiş" : "—")}
                    </span>
                  ))}
                  {/* ALIŞ FİYATI YALNIZCA PERSONEL GÖRÜNÜMÜNDE. Müşteriye maliyet göstermek,
                      pazarlığın tamamını karşı tarafa vermek demek. */}
                  {!musteriGorunumu && maliAlanGizliMi(p, "alisFiyati") ? (
                    <span className="mono" style={{ fontSize: 13, color: "var(--erp-text-3)" }}>alış {GIZLI_HUCRE}</span>
                  ) : !musteriGorunumu && fiyat.alis ? (
                    <span className="mono" style={{ fontSize: 13, color: "var(--erp-brown)" }}>alış {fiyat.alis} {fiyat.alisBirimi}</span>
                  ) : null}
                </div>

                {/* SEÇİLİ RENGİN BEDEN/STOK DÖKÜMÜ.
                    matris-muaf: tek renk için beden başına tek sayı; bu bir ürün kartı özeti,
                    malzeme·beden ihtiyaç listesi değil. */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)", marginBottom: 5 }}>
                    {musteriGorunumu ? "MEVCUT ÖLÇÜLER" : "ÖLÇÜ / STOK"}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {bedenler.length === 0 ? <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>—</span> : bedenler.map((v) => (
                      <span
                        key={v.beden}
                        className="mono"
                        style={{
                          fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: "var(--erp-r-pill)",
                          border: "1px solid var(--erp-line-soft)",
                          background: (v.miktar || 0) > 0 ? "#EEF4F8" : "var(--erp-panel)",
                          color: (v.miktar || 0) > 0 ? "var(--erp-info)" : "var(--erp-text-3)",
                        }}
                      >
                        {/* Müşteriye ADET değil, VARLIK gösteriliyor: "3 tane kaldı" pazarlık
                            malzemesi, "var/yok" ise siparişin cevabı. */}
                        {v.beden}{musteriGorunumu ? "" : `: ${v.miktar || 0}`}
                      </span>
                    ))}
                  </div>
                </div>

                {/* ÖZEL KODLAR — kullanıcı: "ürün bilgileri çekilecek, özel kodlar burada devreye
                    girecek". Boş olanlar çizilmiyor: beş boş satır bilgi değil gürültü. */}
                {dolular.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)", marginBottom: 5 }}>ÜRÜN BİLGİLERİ</div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 6 }}>
                      {dolular.map((x) => (
                        <div key={x.etiket} style={{ fontSize: 12 }}>
                          <span style={{ color: "var(--erp-text-2)" }}>{x.etiket}: </span>
                          <span style={{ color: "var(--erp-text)", fontWeight: 600 }}>{x.deger}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!musteriGorunumu && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button className="btn-ghost" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => urunAc(p.id)}>
                      Ürün kartını aç
                    </button>
                    {onGoToSiparis && (
                      <button className="btn-primary" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => onGoToSiparis(null)}>
                        Sipariş ekranına git
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
  };

  // Seçili alanın kullanılan değerleri — açılır listeyi dolduruyor. Elle yazdırmak yerine
  // seçtirmek, "147" ile "147 " arasındaki farkın süzgeci boş döndürmesini engelliyor.
  const ozelKodDegerleri = !filterOzelKodId ? [] : Array.from(new Set(
    aktifItems.map((p) => String(((p.ozelKodlar || {})[filterOzelKodId]) || "").trim()).filter(Boolean)
  )).sort((a, b) => String(a).localeCompare(String(b), "tr", { numeric: true }));

  // Süzgeçte YALNIZCA gerçekten kullanılan alanlar listeleniyor. Hiç doldurulmamış bir alanı
  // seçtirmek, boş bir sonuç listesine giden bir yol açmaktan başka bir işe yaramaz.
  const kullanilanOzelKodAlanlari = ozelKodAlanlari
    .filter((a) => aktifItems.some((p) => String(((p.ozelKodlar || {})[a.id]) || "").trim()));

  const lowStockProductCount = aktifItems.filter((p) => p.variants.some((v) => { const esik = v.minStok ?? p.minStok ?? 0; return esik > 0 && v.miktar < esik; })).length;
  const toplamStokDegeri = items.reduce((sum, p) => {
    const miktar = p.variants.reduce((s, v) => s + v.miktar, 0);
    const birimDeger = p.kategori === "Mamul" ? (p.satisFiyati || 0) : (p.alisFiyati || 0);
    return sum + miktar * birimDeger;
  }, 0);
  // Mamul artık DIŞARIDA BIRAKILMIYOR: satış para birimi eklenmeden önce mamulün dövizli bir
  // fiyatı olamıyordu, şimdi olabiliyor. Dışarıda bırakmak, dövizli mamulü olan bir kurulumda
  // toplamın sessizce yanlış çıkmasına yol açardı.
  const farkliParaBirimiVar = items.some((p) =>
    (p.alisParaBirimi || "₺") !== "₺" || (p.satisParaBirimi || "₺") !== "₺");

  const tanimEksik = tanimlar.renkler.length === 0 || tanimlar.bedenler.length === 0;

  const [bagliOlmayanGoster, setBagliOlmayanGoster] = useState(false);

  // Bir stok hareketi, bir siparişe/üretime/cariye referans (siparisId/uretimId/cariId) TAŞIYABİLİR —
  // eğer bu referans DOLU ama işaret ettiği kayıt artık YOKSA (sipariş/üretim/cari başka bir yerden
  // silinmiş ama BU hareket temizlenmemişse), bu hareket "bağlantısız" (yetim) sayılır. Bu, "Fişler"
  // modülündeki fişNo bazlı gruplamadan BAĞIMSIZ, doğrudan ham hareket seviyesinde bir kontroldür —
  // fişNo'su olmayan ya da fiş gruplamasına hiç girmemiş tekil hareketleri de yakalar.
  const bagliOlmayanHareketler = [];
  items.forEach((p) => {
    (p.hareketler || []).forEach((h) => {
      const sorunlar = [];
      // "Bağlı sipariş silinmiş" ARTIK SORUN DEĞİL (v1.512.0 — kullanıcı: "sipariş silindiğinde fişler
      // silinmez, bağımsız fiş olur"). Hareket doğru; kalan kimlik kalıntısını Tanımlar > Veri Denetimi
      // "Bağları çöz" temizler. Burada listelemek, yanındaki çöp simgesiyle YALNIZ stok tarafını silmeye
      // (cari tarafı kalır, fiş yarım kalır) davet ediyordu.
      if (h.uretimId && !(uretim || []).some((o) => o.id === h.uretimId)) sorunlar.push("bağlı üretim silinmiş");
      if (h.cariId && !(cariler || []).some((c) => c.id === h.cariId)) sorunlar.push("bağlı cari silinmiş");
      if (sorunlar.length > 0) {
        bagliOlmayanHareketler.push({ urunId: p.id, urunAd: p.ad, ...h, sorunlar });
      }
    });
  });

  function bagliOlmayanHareketiSil(urunId, hareketId) {
    onSave(items.map((p) => {
      if (p.id !== urunId) return p;
      const h = (p.hareketler || []).find((x) => x.id === hareketId);
      if (!h) return p;
      return {
        ...p,
        variants: p.variants.map((v) => (v.renk === h.renk && v.beden === h.beden ? { ...v, miktar: stokYuvarla(v.miktar - h.miktar) } : v)),
        hareketler: (p.hareketler || []).filter((x) => x.id !== hareketId),
      };
    }));
    showToast("Bağlantısız hareket temizlendi, stok miktarı düzeltildi");
  }

  return (
    <div>
      {/* U1 (045b): D1'de miktarlar yeni stok modelinden — şerit bunu ve eşlenemeyen renk / bedenleri söyler. D0'da çizilmez. */}
      <Stk2OkumaSeridi eslesmeyen={stk2GorunumEslesmeyenSayisi(items)} onYenile={onStk2OkumaYenile} kapsam="Stok miktarları" />
      {/* TAM EKRAN GÖRSEL — kullanıcı, 10 Eylül: "stok resmine tıklayınca büyük resmini açsın".
          Zemin ve resim TIKLANINCA KAPANIYOR: ayrı bir kapatma düğmesi aramak zorunda kalmasın.
          `zIndex` 900: pencerelerin (600) üstünde ama şeridin altında değil — görsel her şeyin
          önünde durmalı. */}
      {buyukGorsel && (
        <div
          onClick={() => setBuyukGorsel(null)}
          title="Kapatmak için tıklayın"
          style={{
            position: "fixed", inset: 0, zIndex: 900, background: "rgba(30,24,16,.86)",
            display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column",
            gap: 12, padding: 20, cursor: "zoom-out",
          }}
        >
          <img
            src={buyukGorsel.url}
            alt={buyukGorsel.ad}
            // `contain`: kırpma YOK — büyütmenin amacı tam hâli görmek.
            style={{ maxWidth: "100%", maxHeight: "85vh", objectFit: "contain", borderRadius: "var(--erp-r-md)" }}
          />
          <div className="mono" style={{ color: "var(--erp-panel-2)", fontSize: 13 }}>{buyukGorsel.ad}</div>
        </div>
      )}

      {bagliOlmayanHareketler.length > 0 && (
        <div style={{ background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 12, marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <AlertTriangle size={16} color="var(--erp-warn)" />
            <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-warn)" }}>
              {bagliOlmayanHareketler.length} bağlantısız stok hareketi bulundu — bunlar silinmiş sipariş/üretim/cari kayıtlarına işaret ediyor, stok miktarınızı yanlış şişiriyor olabilir.
            </span>
            <button type="button" className="btn-ghost" style={{ marginLeft: "auto", fontSize: 12 }} onClick={() => setBagliOlmayanGoster((v) => !v)}>
              {bagliOlmayanGoster ? "Gizle" : "Listeyi Göster"}
            </button>
          </div>
          {bagliOlmayanGoster && (
            <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
              {bagliOlmayanHareketler.map((h) => (
                <div key={h.id} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: "6px 10px", fontSize: 12 }}>
                  <span className="mono" style={{ color: "var(--erp-text-3)" }}>{h.tarih ? tarihYaz(h.tarih) : "—"}</span>
                  <span style={{ fontWeight: 700 }}>{h.urunAd}</span>
                  {/* matris-muaf: bu bir denetim listesi, miktar dökümü değil. Her satır tek bir
                      BOZUK HAREKET kaydı ve tek tek silinebiliyor; birleştirmek silme hedefini
                      belirsizleştirirdi. */}
                  <span className="mono">{[olcuGoster(h.renk), olcuGoster(h.beden)].filter(Boolean).join(" · ") || "—"}</span>
                  <span className="mono" style={{ fontWeight: 700, color: h.miktar >= 0 ? "var(--erp-primary)" : "var(--erp-warn)" }}>{h.miktar > 0 ? "+" : ""}{h.miktar}</span>
                  {h.fisNo && <span className="mono" style={{ color: "var(--erp-text-2)" }}>Fiş: {h.fisNo}</span>}
                  <span style={{ color: "var(--erp-warn)", fontStyle: "italic" }}>{h.sorunlar.join(", ")}</span>
                  <SilOnayButonu onConfirm={() => bagliOlmayanHareketiSil(h.urunId, h.id)} boyut={11} baslikNormal="Bu hareketi sil" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* KAYIP HAMMADDE UYARISI (v1.556.0 — "Jut" olayı, 089): reçetede kullanılan ama stokta OLMAYAN
          hammadde. Stok tamamen yüklüyken (ürün varken) gösterilir; aynı kimlikle geri kurulur, reçete bağı
          kendiliğinden yerine oturur. */}
      {items.length > 0 && kapsam !== "mamul" && (() => {
        const kayip = kayipHammaddeler(items);
        if (kayip.length === 0) return null;
        return (
          <div data-kayip-hammadde={kayip.length} style={{ border: "1px solid #C9A063", background: "var(--erp-hover)", borderRadius: "var(--erp-r-md)",
            padding: 10, marginBottom: 10, fontSize: 12, color: "#7A3B22", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 240 }}>
              <b>{kayip.length} hammadde reçetelerde kullanılıyor ama stokta yok:</b>{" "}
              <span className="mono">{kayip.map((h) => `${h.ad} (${h.kullananlar.join(", ")})`).join(" · ")}</span>
              <div style={{ color: "var(--erp-text-2)", marginTop: 3 }}>
                Büyük olasılıkla internetsizken açıldı ve buluta hiç gitmedi (v1.556.0'da düzeltildi). Geri kurulunca aynı kimlikle
                açılır, reçeteler yeniden bağlanır; fiyat, tedarikçi ve stok bilgisini kartta tamamlayın.
              </div>
            </div>
            <button type="button" className="btn-primary" data-kayip-hammadde-kur="1" style={{ padding: "5px 12px", fontSize: 12 }}
              onClick={() => {
                const yeniler = kayip.map(kayipHammaddeKarti);
                onSave([...items, ...yeniler]);
                gunlukYaz(`${yeniler.length} kayıp hammadde reçetelerden geri kuruldu: ${yeniler.map((u) => u.ad).join(", ")}`, "veri", { idler: yeniler.map((u) => u.id) });
                showToast(`${yeniler.length} hammadde geri kuruldu: ${yeniler.map((u) => u.ad).join(", ")} — fiyat ve tedarikçiyi kartta tamamlayın`);
              }}>
              Geri kur
            </button>
          </div>
        );
      })()}

      {/* TEK SATIR, SIKI (kullanıcı, 12 Eylül): arama · stok değeri · iki düğme. Dolgular küçüldü,
          düğmeler kısa; telefonda iki satıra sarılsa da liste bir ekran yukarı geldi. */}
      <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ position: "relative", flex: "1 1 200px" }}>
          <Search size={14} style={{ position: "absolute", left: 9, top: 8, color: "var(--erp-text-3)" }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ara: ürün, renk, beden, kategori, tip, sezon…"
            title="Boşlukla ayırarak birden çok kelime yazabilirsiniz — hepsini birden taşıyan ürünler listelenir (örn. &quot;mamul yazlık 2027&quot;)"
            style={{
              width: "100%",
              padding: "6px 26px 6px 28px",
              borderRadius: "var(--erp-r-md)",
              border: "1px solid var(--erp-line)",
              background: "var(--erp-panel)",
              fontSize: 13,
            }}
          />
          {/* HIZLI TEMİZLE (v1.596.0 — kullanıcı: "silme için × olsun"). */}
          {query && (
            <button type="button" data-stok-arama-temizle="1" title="Aramayı temizle" onClick={() => setQuery("")}
              style={{ position: "absolute", right: 6, top: 4, border: "none", background: "none", cursor: "pointer", color: "var(--erp-text-3)", fontSize: 16, lineHeight: 1, padding: "2px 4px" }}>×</button>
          )}
        </div>
        {lowStockProductCount > 0 && (
          <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: "var(--erp-warn)" }}>
            <AlertTriangle size={14} /> {lowStockProductCount} üründe kritik seviyede varyant var
          </span>
        )}
        {items.length > 0 && (
          <span className="mono" style={{ fontSize: 11, color: "var(--erp-primary)", fontWeight: 600, whiteSpace: "nowrap" }} title="Toplam stok değeri">
            Stok değeri: {toplamStokDegeri.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
            {farkliParaBirimiVar && (
              <span title="Bazı ürünlerin alış ya da satış fiyatı ₺ dışında girilmiş; bu toplam kur çevrimi yapılmadan ham sayıyla hesaplanmıştır" style={{ color: "var(--erp-warn)", marginLeft: 4 }}>
                *
              </span>
            )}
          </span>
        )}
        <button
          className="btn-ghost"
          style={{ marginLeft: "auto", padding: "5px 10px", fontSize: 12 }}
          title="Bağımsız stok girişi — siparişsiz giriş/çıkış"
          onClick={() => setShowBagimsizGiris((s) => !s)}
        >
          <ArrowRight size={14} style={{ transform: "rotate(-90deg)" }} /> Stok Girişi
        </button>
        <button
          className="btn-primary"
          style={{ padding: "5px 12px", fontSize: 12 }}
          onClick={() => {
            if (tanimEksik) {
              showToast("Önce Tanımlar ekranından renk ve beden ekleyin");
              onGoToTanimlar();
              return;
            }
            // Hangi kategori sekmesi açıksa yeni ürün doğrudan o kategoriyle açılır — "Tümü" sekmesindeyken varsayılan Hammadde.
            const yeniKategori = filterCat !== "Tümü" ? filterCat : "Hammadde";
            // Mamul her zaman beden bazlıdır; kategori Mamul ise ölçü tipi zorla Beden'e alınır.
            // Aksi halde önce hammadde açıp "Boyut" seçen, sonra mamul açan kullanıcıda ölçü tipi
            // Boyut'ta takılı kalıyor ve beden listesi boş görünüyordu.
            setForm((f) => ({
              ...f,
              kategori: yeniKategori,
              malzemeTipi: "",
              olcuTipi: yeniKategori === "Mamul" ? "Beden" : f.olcuTipi,
            }));
            // Mamulde "bedensiz" seçeneği yok; önceki üründen kalan işaret temizlenir, aksi halde
            // kutu görünmediği için kaldırılamayan gizli bir durum oluşurdu.
            if (yeniKategori === "Mamul") setBedensiz(false);
            setSelBedenler([]);
            setSelRenkler([]);
            setShowForm((s) => !s);
            setMatrix(null);
          }}
        >
          <Plus size={14} /> Ürün Ekle
        </button>
      </div>

      {showBagimsizGiris && (
        <BagimsizStokGirisiFormu
          items={items}
          asortiler={tanimlar.asortiler || []}
          onKaydet={bagimsizStokGirisiYap}
          onAsortiOlustur={onAsortiOlustur}
          onKapat={() => setShowBagimsizGiris(false)}
        />
      )}

      <div style={{ display: "flex", gap: 2, marginBottom: 8, borderBottom: "1px solid var(--erp-line-soft)", flexWrap: "wrap", alignItems: "center" }}>
        {/* PASİF SEKMESİ — pasife alınan kartlar buradan görülür ve geri alınabilir.
            Sayı sıfırsa sekme hiç gösterilmez: hiç pasif kaydı olmayan bir kullanıcıya boş bir
            sekme sunmak, arayüzü sebepsiz kalabalıklaştırırdı. */}
        {pasifSayisi > 0 && (
          <button
            type="button"
            onClick={() => setPasifSekme((v) => !v)}
            style={{
              padding: "8px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer",
              border: "none", background: "transparent",
              color: pasifSekme ? "var(--erp-purple)" : "var(--erp-text-3)",
              borderBottom: pasifSekme ? "2px solid #6B4E8A" : "2px solid transparent",
            }}
          >
            Pasifler ({pasifSayisi})
          </button>
        )}
        {/* Mamul Stok'ta tek kategori var: kategori sekmeleri gösterilmiyor. */}
        {(kapsam === "mamul" ? [] : ["Tümü", ...kapsamKategorileri]).map((k) => {
          const sayi = k === "Tümü" ? aktifItems.length : aktifItems.filter((p) => p.kategori === k).length;
          const aktif = filterCat === k;
          const renk = k === "Tümü" ? "var(--erp-text)" : (CAT_COLORS[k] || "var(--erp-text-2)");
          return (
            <button
              key={k}
              type="button"
              onClick={() => setFilterCat(k)}
              // Seçili sekme DOLU: ince alt çizgi, hangi kategoride çalışıldığını yeterince
              // söylemiyordu — özellikle uzun bir listede aşağı inildiğinde sekme görüş alanından
              // çıkıyor ve kullanıcı hangi kategoride olduğunu unutabiliyor.
              style={{
                padding: "5px 10px", fontSize: 12, fontWeight: aktif ? 700 : 600, cursor: "pointer",
                background: aktif ? renk : "transparent",
                color: aktif ? "var(--erp-panel-2)" : "var(--erp-text-3)",
                border: "none",
                borderRadius: "6px 6px 0 0",
                display: "flex", alignItems: "center", gap: 6,
              }}
            >
              {k !== "Tümü" && <KategoriIkonu kategori={k} size={14} renkSabit={aktif ? "var(--erp-panel-2)" : undefined} />}
              {k}
              <span
                className="mono"
                style={{
                  fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: "var(--erp-r-pill)",
                  background: aktif ? "rgba(255,255,255,.22)" : "var(--erp-panel-2)", color: aktif ? "var(--erp-panel-2)" : "var(--erp-text-3)",
                }}
              >
                {sayi}
              </span>
            </button>
          );
        })}
        {/* GÖRÜNÜM ANAHTARI AYNI SATIRDA (kullanıcı, 12 Eylül: "ekranın yarısına yakını arama, sekme
            vs. — bunları saralım"). Liste/Katalog ayrı bir satır kaplıyordu; kategori sekmelerinin
            sağına alındı. Katalog ayrı bir sekme DEĞİL: arama, kategori ve süzgeçler ikisinde de
            aynı listeyi belirliyor, yalnız çizim değişiyor. */}
        <span style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginLeft: "auto", padding: "3px 0" }}>
        {[{ k: false, ad: "Liste" }, { k: true, ad: "Katalog" }].map((g) => (
          <button
            key={g.ad}
            type="button"
            onClick={() => { setKatalogMod(g.k); setKatalogUrunId(null); }}
            style={{
              padding: "4px 12px", borderRadius: "var(--erp-r-pill)", fontWeight: 700, fontSize: 12, cursor: "pointer",
              border: `1.5px solid ${katalogMod === g.k ? "var(--erp-info)" : "var(--erp-border)"}`,
              background: katalogMod === g.k ? "#3D6B8A1A" : "#fff",
              color: katalogMod === g.k ? "var(--erp-info)" : "var(--erp-text)",
            }}
          >
            {g.ad}
          </button>
        ))}
        {katalogMod && (
          <>
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: "5px 12px", fontSize: 12 }}
              onClick={() => setKatalogFotoAcik(!katalogFotoAcik)}
            >
              <Camera size={13} /> Fotoğrafla Bul
            </button>
            {/* MÜŞTERİ GÖRÜNÜMÜ tek düğme: ekranı müşteriye çevirmek fuarda bir hareket, o yüzden
                gizlemenin de tek hareket olması gerekiyor. Menüye gömülü bir ayar, gerektiği anda
                hatırlanmazdı. */}
            <button
              type="button"
              onClick={() => setMusteriGorunumu(!musteriGorunumu)}
              style={{
                padding: "4px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700,
                cursor: "pointer",
                border: `1.5px solid ${musteriGorunumu ? "#5B7B4A" : "var(--erp-border)"}`,
                background: musteriGorunumu ? "#5B7B4A1A" : "#fff",
                color: musteriGorunumu ? "#3F5A33" : "var(--erp-text-2)",
              }}
              title={musteriGorunumu
                ? "Müşteri görünümü AÇIK — alış fiyatı, tedarikçi ve stok değeri gizli"
                : "Personel görünümü — maliyet bilgileri görünür"}
            >
              {musteriGorunumu ? "Müşteri görünümü" : "Personel görünümü"}
            </button>
            {/* Katalogda görünen fiyatlar — Fiyat Listesi'nden seçilir, bulutta (v1.590.0). */}
            <span data-katalog-fiyat-secimi="1" style={{ display: "inline-flex", alignItems: "center", gap: 4, flexWrap: "wrap", fontSize: 11, color: "var(--erp-text-2)" }}>
              <span>Katalog fiyatları:</span>
              {katalogGosterilen.map((k, i) => (
                <span key={k.key} data-katalog-kaynak={k.ad} style={{ padding: "2px 8px", borderRadius: "var(--erp-r-pill)", fontWeight: 700,
                  border: "1px solid var(--erp-info)", background: "#3D6B8A1A", color: "var(--erp-info)" }}>{i + 1}. {k.ad}</span>
              ))}
              <span style={{ color: "var(--erp-text-3)" }}>(Depo › Fiyat Listesi'nden seçilir)</span>
            </span>
          </>
        )}
        </span>
      </div>


      {showForm && (
        <div style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 16, marginBottom: 20 }}>
          {/* MOR KAYIT ŞERİDİ (v1.625.0): Kaydet · Vazgeç formun üstünde (önce matrisin altındaydı). */}
          <KayitSeridi baslik="Yeni Stok Kartı" ikon={<Package size={15} color="#5B3F75" />} veri="data-stok-form-seridi">
            <button className="btn-primary btn-save" onClick={saveProduct} disabled={!matrix}><Save size={14} /> Kaydet</button>
            {/* Vazgeç formu da boşaltır (v1.639.0, denetim): önceki giriş ve gizlenmiş tipin özel kodları bir sonraki açılışta kalıyordu. */}
            <button className="btn-ghost" onClick={() => { setShowForm(false); setMatrix(null); setForm(emptyForm()); setSelRenkler([]); setSelBedenler([]); setBedensiz(false); }}><X size={14} /> Vazgeç</button>
          </KayitSeridi>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 10, marginBottom: 10 }}>
            <div>
              <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 4 }}>Kapak Resmi</div>
              <ColorSwatch
                src={form.kapakResmi}
                onUrlSave={(url) => setForm({ ...form, kapakResmi: url })}
                onRemove={() => setForm({ ...form, kapakResmi: "" })}
                size={48}
                damga={stokResmiDamgasi(tanimlar.firmaBilgileri, [form.ad])}
              />
            </div>
            <div style={{ fontSize: 11, color: "var(--erp-text-3)", marginBottom: 8 }}>
              Renkten bağımsız, ürünün genel görseli — listede detaya girmeden görünür.
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr 1fr 0.8fr", gap: 10 }}>
            <Field label="Ürün Adı">
              <input data-ad-alani="1" value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} placeholder="Örn. Klasik Loafer 402" style={inputStyle} />
            </Field>
            <Field label="Stok Kodu">
              <input data-yeni-stok-kodu value={form.stokKodu || ""} onChange={(e) => setForm({ ...form, stokKodu: e.target.value })} placeholder="opsiyonel, örn. AYK-402" style={inputStyle} />
            </Field>
            <Field label="Kategori">
              <div
                className="mono"
                style={{
                  padding: "8px 10px", borderRadius: "var(--erp-r-md)", border: "1px solid var(--erp-line-soft)", background: "var(--erp-panel-2)",
                  fontSize: 14, fontWeight: 700, color: CAT_COLORS[form.kategori] || "var(--erp-text)",
                }}
                title="Kategori, hangi sekmede olduğunuza göre otomatik belirlenir"
              >
                {form.kategori}
              </div>
            </Field>
            <Field label="Birim">
              {/* Varsayılan "çift" değeri Tanımlar'daki listede olmayabilir; o durumda tarayıcı
                  ilk seçeneği gösterir ve kullanıcı yanlış birimle ürün açar. Değer listede
                  yoksa açıkça gösterilir. */}
              {(() => {
                const secenekler = birimSecenekleri(tanimlar.birimler, form.birim);
                return (
                  <select
                    value={form.birim}
                    onChange={(e) => setForm({ ...form, birim: e.target.value })}
                    style={inputStyle}
                  >
                    {secenekler.map((ad) => <option key={ad} value={ad}>{ad}</option>)}
                  </select>
                );
              })()}
            </Field>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: isMamul ? "1fr 1fr" : "1fr 1fr 1fr", gap: 10, marginTop: 10 }}>
            <Field label={isMamul ? "Alış Fiyatı (çift başına)" : "Alış Fiyatı (birim başına)"}>
              <div style={{ display: "flex", gap: 4 }}>
                <select
                  value={form.alisParaBirimi}
                  onChange={(e) => setForm({ ...form, alisParaBirimi: e.target.value })}
                  style={{ ...inputStyle, width: 52, flex: "0 0 auto", padding: "8px 4px", textAlign: "center" }}
                >
                  {PARA_BIRIMLERI.map((p) => <option key={p}>{p}</option>)}
                </select>
                <input type="number" step="0.01" value={form.alisFiyati} disabled={!((typeof window !== "undefined" && window.__fiyatYetki) || { alis: true }).alis} title={((typeof window !== "undefined" && window.__fiyatYetki) || { alis: true }).alis ? undefined : "Alış fiyatını değiştirme yetkiniz yok (muhasebe: düzenleme)"} onChange={(e) => setForm({ ...form, alisFiyati: e.target.value })} placeholder="Örn. 450" style={inputStyle} />
              </div>
            </Field>
            {/* SATIŞIN KENDİ PARA BİRİMİ — alışla AYNI OLMAK ZORUNDA DEĞİL ve bu HER KATEGORİDE
                geçerli: artan deri dolarla alınıp lirayla satılabiliyor. Etikette "₺" sabit
                yazılıydı; ürün kartında seçici varken formda olmaması, kartı açıp düzeltmeyi
                gerektiren gereksiz bir ikinci adımdı.
                Birim etiketten okunuyor: hammaddede "çift başına" yanlış olurdu (desi, metre, adet). */}
            <Field label={`Satış Fiyatı${form.birim ? ` (${form.birim} başına)` : ""}`}>
              <div style={{ display: "flex", gap: 4 }}>
                <select
                  value={form.satisParaBirimi}
                  onChange={(e) => setForm({ ...form, satisParaBirimi: e.target.value })}
                  style={{ ...inputStyle, width: 52, flex: "0 0 auto", padding: "8px 4px", textAlign: "center" }}
                >
                  {PARA_BIRIMLERI.map((p) => <option key={p}>{p}</option>)}
                </select>
                <input type="number" step="0.01" value={form.satisFiyati} disabled={!((typeof window !== "undefined" && window.__fiyatYetki) || { satis: true }).satis} title={((typeof window !== "undefined" && window.__fiyatYetki) || { satis: true }).satis ? undefined : "Satış fiyatını değiştirme yetkiniz yok (sipariş: düzenleme)"} onChange={(e) => setForm({ ...form, satisFiyati: e.target.value })} placeholder={isMamul ? "Örn. 890" : "Örn. 12"} style={inputStyle} />
              </div>
            </Field>
            {/* TEDARİKÇİ MAMULDE DE (v1.744.29 — kullanıcı: "ürün stok kartında tedarikçi ekleyelim"): satın alınan modelde
                alış siparişinin / planlamanın varsayılan carisi. Eskiden mamulde gizliydi ve kayıtta boşaltılıyordu. */}
            {(
              <>
                <Field label="Tedarikçi">
                  {/* Serbest metin yerine cari seçimi: bu bilgi alış siparişi oluştururken
                      tedarikçiyi otomatik doldurmak için kullanılıyor, metin eşleştirmesi güvenilmez. */}
                  <select
                    value={form.tedarikciId || ""}
                    onChange={(e) => {
                      // Listede olmayan tedarikçi buradan açılır; Cari modülüne gidip geri dönmek
                      // yarım kalan ürün formunun kaybolmasına yol açıyordu.
                      if (e.target.value === "__yeni__") { setYeniTedarikciAcik(true); return; }
                      // Tedarikçi değişince kod boşalır (v1.744.370): kod önceki tedarikçinin numarasıydı.
                      setForm({ ...form, tedarikciId: e.target.value, tedarikciKodu: e.target.value === (form.tedarikciId || "") ? form.tedarikciKodu : "" });
                    }}
                    style={inputStyle}
                    title="Bu ürünün varsayılan tedarikçisi — alış siparişi açarken hazır gelir"
                  >
                    <option value="">Seçilmedi</option>
                    {(cariler || [])
                      .filter((c) => (c.tip === "Tedarikçi" || c.tip === "Her İkisi") && !c.pasif)
                      .map((c) => <option key={c.id} value={c.id}>{c.unvan}</option>)}
                    {onHizliCariEkle && <option value="__yeni__">+ Yeni tedarikçi tanımla…</option>}
                  </select>
                  {yeniTedarikciAcik && (
                    <span style={{ display: "flex", gap: 5, marginTop: 5 }}>
                      <input
                        autoFocus
                        value={yeniTedarikciAd}
                        onChange={(e) => setYeniTedarikciAd(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") { setYeniTedarikciAcik(false); setYeniTedarikciAd(""); }
                          if (e.key !== "Enter") return;
                          e.preventDefault();
                          yeniTedarikciKaydet();
                        }}
                        placeholder="Tedarikçi unvanı"
                        style={{ ...inputStyle, padding: "6px 8px", fontSize: 12 }}
                      />
                      <button type="button" className="btn-primary" style={{ padding: "6px 10px", fontSize: 11 }} onClick={yeniTedarikciKaydet}>
                        <Check size={12} />
                      </button>
                      <button type="button" className="btn-ghost" style={{ padding: "6px 10px", fontSize: 11 }} onClick={() => { setYeniTedarikciAcik(false); setYeniTedarikciAd(""); }}>
                        <X size={12} />
                      </button>
                    </span>
                  )}
                </Field>
                {/* TEDARİKÇİ KODU (v1.744.370): tedarikçi seçilmeden pasif — kod, o tedarikçinin kataloğundaki numara. */}
                <Field label="Tedarikçi Kodu">
                  <input data-yeni-urun-tedarikci-kodu="1" value={form.tedarikciId ? (form.tedarikciKodu || "") : ""} disabled={!form.tedarikciId}
                    onChange={(e) => setForm({ ...form, tedarikciKodu: e.target.value })}
                    placeholder={form.tedarikciId ? "örn. TK-1610" : "önce tedarikçi seçin"}
                    title="Tedarikçinin kendi kataloğundaki ürün kodu — o tedarikçiden alış yaparken görünür, aramada bulunur"
                    style={{ ...inputStyle, opacity: form.tedarikciId ? 1 : 0.55 }} />
                </Field>
                {isMamul && (
                  <Field label="Tedarik">
                    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, minHeight: 36 }}
                      title="Tedarikçiden hazır alınıp satılan ürün: reçetesi yok, üretilmez, planlamada satın almaya gider">
                      <input type="checkbox" data-yeni-urun-satin-alinan="1" checked={!!form.satinAlinan}
                        onChange={(e) => setForm({ ...form, satinAlinan: e.target.checked })} />
                      Satın alınan ürün (reçetesiz)
                    </label>
                  </Field>
                )}
              </>
            )}
          </div>

          {!isMamul && (
            <div style={{ marginTop: 10, maxWidth: 260 }}>
              <Field label="Varsayılan Proses (opsiyonel)">
                {(tanimlar.prosesler || []).length > 0 ? (
                  <select value={form.varsayilanProses} onChange={(e) => setForm({ ...form, varsayilanProses: e.target.value })} style={inputStyle}>
                    <option value="">Belirtilmedi</option>
                    {tanimlar.prosesler.map((p) => <option key={p.id} value={p.ad}>{p.ad}</option>)}
                  </select>
                ) : (
                  <div style={{ fontSize: 11, color: "var(--erp-text-3)" }}>Tanımlar ekranından proses ekleyebilirsiniz</div>
                )}
              </Field>
            </div>
          )}

          {form.kategori === "Mamul" && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 6 }}>
                Mamül Tipi (Spor Ayakkabı, Sandalet, Bot… — opsiyonel)
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <select
                  value={form.mamulTipi || ""}
                  onChange={(e) => setForm({ ...form, mamulTipi: e.target.value })}
                  style={{ ...inputStyle, width: 180 }}
                >
                  <option value="">Genel</option>
                  {(tanimlar.mamulTipleri || []).map((m) => <option key={m.id} value={m.ad}>{m.ad}</option>)}
                </select>
                {yeniMamulTipiGiris ? (
                  <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <input
                      autoFocus
                      value={yeniMamulTipiAdi}
                      onChange={(e) => setYeniMamulTipiAdi(e.target.value)}
                      placeholder="Örn. Sandalet"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const eklenenAd = onYeniMamulTipiKaydet(yeniMamulTipiAdi);
                          if (eklenenAd) setForm({ ...form, mamulTipi: eklenenAd });
                          setYeniMamulTipiAdi(""); setYeniMamulTipiGiris(false);
                        }
                      }}
                      style={{ ...inputStyle, width: 120, padding: "5px 8px", fontSize: 13 }}
                    />
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: "5px 10px" }}
                      onClick={() => {
                        const eklenenAd = onYeniMamulTipiKaydet(yeniMamulTipiAdi);
                        if (eklenenAd) setForm({ ...form, mamulTipi: eklenenAd });
                        setYeniMamulTipiAdi(""); setYeniMamulTipiGiris(false);
                      }}
                    >
                      <Check size={14} />
                    </button>
                    <button type="button" className="btn-ghost" style={{ padding: "5px 8px" }} onClick={() => { setYeniMamulTipiGiris(false); setYeniMamulTipiAdi(""); }}>
                      <X size={14} />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setYeniMamulTipiGiris(true)}
                    className="btn-ghost"
                    style={{ padding: "6px 12px", fontSize: 13, fontWeight: 600, color: "var(--erp-info)", display: "flex", alignItems: "center", gap: 4 }}
                  >
                    <Plus size={13} /> Yeni Tip
                  </button>
                )}
              </div>
            </div>
          )}

          {form.kategori === "Mamul" && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 6 }}>
                Sezon (opsiyonel)
              </div>
              {/* SEZON VE YIL YAZARAK SEÇİLİYOR (25 Eylül, v1.457.0 — kullanıcı: "Mamul stokta sezon,
                  yıl seçmeli olsun, özel kodlardaki gibi"). Sezon yalnız listeden (kapsam ekseni);
                  yıl serbest sayı, öneriler diğer mamullerde girilmiş yıllar + bu yıl ve sonraki
                  yıl — sabit bir aralık yazmak birkaç yıl sonra eskirdi. */}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <div style={{ width: 180 }}>
                  <AramaliMetin
                    veriAdi="data-sezon-arama"
                    deger={form.sezon || ""}
                    onDegis={(v) => setForm((f) => ({ ...f, sezon: v }))}
                    oneriler={SEZONLAR}
                    yalnizListeden
                    placeholder="Sezon seçin…"
                  />
                </div>
                <div style={{ width: 100 }}>
                  <AramaliMetin
                    veriAdi="data-sezon-yili-arama"
                    deger={form.sezonYili || ""}
                    onDegis={(v) => setForm((f) => ({ ...f, sezonYili: v.slice(0, 4) }))}
                    oneriler={[
                      ...(items || []).map((u) => u.sezonYili),
                      String(new Date().getFullYear()), String(new Date().getFullYear() + 1),
                    ]}
                    sayisal
                    placeholder="Yıl"
                    stil={{ fontFamily: "\"IBM Plex Mono\", ui-monospace, monospace" }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ÖZEL KODLAR ÜRÜN AÇILIŞINDA (kullanıcı, 6 Eylül: "ürün açılışında özel kodlar da
              girilsin"). Alanlar seçilen KATEGORİ/TİP/SEZONA göre değişiyor, o yüzden blok
              onların ALTINDA: kullanıcı önce tipi seçiyor, alanlar ona göre beliriyor.
              Sonradan kartı açıp doldurmak, iki adımlı bir iş ve ikincisi unutuluyordu. */}
          {(() => {
            const formUrun = {
              kategori: form.kategori, malzemeTipi: form.malzemeTipi,
              mamulTipi: form.mamulTipi, sezon: form.sezon,
            };
            const alanlar = urunOzelKodAlanlari(formUrun, ozelKodAlanlari);
            // BLOK HER ZAMAN ÇİZİLİYOR. Önceden alan yoksa hiç görünmüyordu ve özellik yok
            // sanılıyordu — henüz alan tanımlamamış bir kurulumda tam olarak böyle oluyordu.
            // Şimdi boşken bile başlık ve "Alan Ekle" duruyor.
            const kapsamTuru = form.kategori === "Mamul" ? "mamul" : "malzeme";
            const kapsamAd = form.kategori === "Mamul" ? (form.mamulTipi || "") : (form.malzemeTipi || "");
            // Tip seçilmemişse alan GENEL açılıyor; kapsamsız alan her üründe görünür.
            const eklenecekKapsam = kapsamAd ? kapsamTuru : "genel";
            return (
              <div style={{ marginTop: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                  <span style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                    Özel Kodlar (opsiyonel — tipe göre değişir)
                  </span>
                  {yeniKodAlaniGiris ? (
                    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <input
                        autoFocus
                        value={yeniKodAlaniAdi}
                        onChange={(e) => setYeniKodAlaniAdi(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.nextSibling.click(); }}
                        placeholder="Örn. Taban"
                        style={{ ...inputStyle, width: 150, padding: "5px 8px", fontSize: 12 }}
                      />
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ padding: "5px 8px" }}
                        onClick={() => {
                          const ad = yeniKodAlaniAdi.trim();
                          if (!ad) return;
                          const id = onYeniOzelKodAlani && onYeniOzelKodAlani(ad, eklenecekKapsam, kapsamAd);
                          if (!id) { showToast("Alan eklenemedi"); return; }
                          setYeniKodAlaniGiris(false);
                          setYeniKodAlaniAdi("");
                          showToast(eklenecekKapsam === "genel"
                            ? `"${ad}" genel alan olarak eklendi — her üründe görünür`
                            : `"${ad}" yalnız "${kapsamAd}" tipinde görünür`);
                        }}
                      >
                        <Check size={13} />
                      </button>
                      <button type="button" className="btn-ghost" style={{ padding: "5px 8px" }} onClick={() => { setYeniKodAlaniGiris(false); setYeniKodAlaniAdi(""); }}>
                        <X size={13} />
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setYeniKodAlaniGiris(true)}
                      className="btn-ghost"
                      style={{ padding: "4px 10px", fontSize: 12, fontWeight: 600, color: "var(--erp-info)", display: "flex", alignItems: "center", gap: 4 }}
                      title={kapsamAd
                        ? `Yeni alan "${kapsamAd}" tipine ait olur`
                        : "Tip seçilmedi — yeni alan GENEL olur, her üründe görünür"}
                    >
                      <Plus size={13} /> Alan Ekle
                    </button>
                  )}
                </div>
                {alanlar.length === 0 && !yeniKodAlaniGiris && (
                  <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginBottom: 6 }}>
                    {kapsamAd
                      ? `"${kapsamAd}" tipine ve genele tanımlı alan yok.`
                      : "Henüz alan yok. Tip seçerseniz yeni alan o tipe ait olur."}
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 8, maxWidth: 720 }}>
                  {alanlar.map((alan) => (
                    <label key={alan.id} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                      <span style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                        {alan.ad}
                        {!ozelKodGenelMi(alan) && (
                          <span className="mono" style={{ fontSize: 9, marginLeft: 5, color: "var(--erp-text-3)" }}>{ozelKodKapsamMetni(alan)}</span>
                        )}
                      </span>
                      {/* YAZARKEN ÖNERİ (25 Eylül): bu alana diğer ürünlerde girilmiş değerler süzülerek
                          öneriliyor; yeni değer de yazılabiliyor (serbest alan). */}
                      <AramaliMetin
                        veriAdi="data-ozel-kod-arama"
                        deger={(form.ozelKodlar || {})[alan.id] || ""}
                        onDegis={(v) => setForm((f) => ({ ...f, ozelKodlar: { ...(f.ozelKodlar || {}), [alan.id]: v } }))}
                        oneriler={(items || []).map((u) => (u.ozelKodlar || {})[alan.id])}
                        placeholder="Yazın ya da seçin…"
                        stil={{ fontSize: 12, padding: "6px 8px" }}
                      />
                    </label>
                  ))}
                </div>
              </div>
            );
          })()}

          {form.kategori === "Hammadde" && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 6 }}>
                Malzeme Tipi (deri, taban, bağcık… — opsiyonel, renk listesini buna göre daraltır)
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <select
                  value={form.malzemeTipi || ""}
                  onChange={(e) => { setForm({ ...form, malzemeTipi: e.target.value }); setSelRenkler([]); }}
                  style={{ ...inputStyle, width: 160 }}
                >
                  <option value="">Genel</option>
                  {(tanimlar.hammaddeTipleri || []).map((h) => <option key={h.id} value={h.ad}>{h.ad}</option>)}
                </select>
                {yeniMalzemeTipiGiris ? (
                  <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <input
                      autoFocus
                      value={yeniMalzemeTipiAdi}
                      onChange={(e) => setYeniMalzemeTipiAdi(e.target.value)}
                      placeholder="Örn. Astar"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const eklenenAd = onYeniMalzemeTipiKaydet(yeniMalzemeTipiAdi);
                          if (eklenenAd) { setForm({ ...form, malzemeTipi: eklenenAd }); setSelRenkler([]); }
                          setYeniMalzemeTipiAdi(""); setYeniMalzemeTipiGiris(false);
                        }
                      }}
                      style={{ ...inputStyle, width: 120, padding: "5px 8px", fontSize: 13 }}
                    />
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: "5px 10px" }}
                      onClick={() => {
                        const eklenenAd = onYeniMalzemeTipiKaydet(yeniMalzemeTipiAdi);
                        if (eklenenAd) { setForm({ ...form, malzemeTipi: eklenenAd }); setSelRenkler([]); }
                        setYeniMalzemeTipiAdi(""); setYeniMalzemeTipiGiris(false);
                      }}
                    >
                      <Check size={14} />
                    </button>
                    <button type="button" className="btn-ghost" style={{ padding: "5px 8px" }} onClick={() => { setYeniMalzemeTipiGiris(false); setYeniMalzemeTipiAdi(""); }}>
                      <X size={14} />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setYeniMalzemeTipiGiris(true)}
                    className="btn-ghost"
                    style={{ padding: "6px 12px", fontSize: 13, fontWeight: 600, color: "var(--erp-purple)", display: "flex", alignItems: "center", gap: 4 }}
                  >
                    <Plus size={13} /> Yeni Tip
                  </button>
                )}
              </div>
            </div>
          )}

          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 6 }}>
              Renkler (tek renk listesinden seçin — opsiyonel, hiç seçmezseniz ürün renksiz/tek stok kalemi olarak kaydedilir)
            </div>
            {isMamul ? (() => {
              // Mamul'de renk/kombinasyon sayısı çok olabilir — hepsini buton olarak dökmek yerine
              // "seç + ekle" deseni kullanılır: dropdown'dan seçip Ekle'ye basılır, seçilenler alttaki
              // listede çıkarılabilir chip olarak birikir. Ekran daha sade kalır.
              // Mamul renk seçimi hem Mamul hem Hammadde renk havuzundan beslenir — Tanımlar'daki Model
              // Rengi sistemi zaten Hammadde renklerinden kombinasyon kuruyor; ikisini ayrı tutmak
              // aynı rengin iki yerde tekrar tanımlanmasını gerektirirdi.
              // Mamul renk seçimi hem Mamul hem Hammadde renk havuzundan beslenir — Tanımlar'daki Model
              // Rengi sistemi zaten Hammadde renklerinden kombinasyon kuruyor; ikisini ayrı tutmak
              // aynı rengin iki yerde tekrar tanımlanmasını gerektirirdi. Aynı isim iki tipte de
              // tanımlıysa (örn. hem Mamul hem Hammadde "Siyah"), dropdown'da bir kez görünür.
              // Mamul renkleri, hammadde renklerinden AYRI bir listedir (bkz. eklenebilirRenkler).
              const tumRenklerTekil = Array.from(
                new Map(
                  tanimlar.renkler
                    .filter((r) => !kombinasyonEtiketiFormatindaMi(r.ad))   // tek renk havuzu (9g)
                    .map((r) => [r.ad, r])
                ).values()
              );
              // Yalnız "Ürün Stok" işaretli renkler (v1.691). Hiç işaretli renk yoksa (eski kurulum) hepsi — liste boş kalmasın.
              const urunStokRenkleri = tumRenklerTekil.some((r) => r.urunStok) ? tumRenklerTekil.filter((r) => r.urunStok) : tumRenklerTekil;
              const secilebilirRenkler = urunStokRenkleri.filter((r) => !selRenkler.includes(r.ad));
              const mamulRenkTanimli = tumRenklerTekil;
              return (
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                    <span style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                      Bu rengin kaç parçadan (değişkenden) oluştuğunu seçin:
                    </span>
                    {[1, 2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => { setRenkDegiskenSayisi(n); setKombiRenkSecimleri({}); setYeniModelRengiModuStok(false); }}
                        style={{
                          width: 26, height: 26, borderRadius: "50%", border: `1.5px solid ${renkDegiskenSayisi === n ? "var(--erp-purple)" : "var(--erp-border)"}`,
                          background: renkDegiskenSayisi === n ? "#EDE7F2" : "#fff", color: renkDegiskenSayisi === n ? "var(--erp-purple)" : "var(--erp-text-2)",
                          cursor: "pointer", fontSize: 12, fontWeight: 700,
                        }}
                      >
                        {n}
                      </button>
                    ))}
                    <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>
                      {renkDegiskenSayisi === 1 ? "(tek renk)" : `(${renkDegiskenSayisi} rengin bir arada kullanıldığı "Model Rengi" kombinasyonu)`}
                    </span>
                  </div>

                  {renkDegiskenSayisi === 1 ? (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
                    {secilebilirRenkler.length > 0 ? (
                      <>
                        {/* YAZARAK SEÇ (kullanıcı, 25 Eylül: "renk ekleme yazma ile seçici olsun,
                            yazdıkça elensin liste"). Seçilen renk HEMEN eklenir, kutu boşalıp odakta
                            kalır — art arda renk eklemek "seç → Ekle" iki adımından tek adıma iner.
                            Eklenmiş renkler listeden zaten düşüyor (`secilebilirRenkler`). */}
                        <AramaliSecici
                          veriAdi="data-renk-ekle-arama"
                          secenekler={secilebilirRenkler.map((r) => ({ deger: r.ad, etiket: r.ad }))}
                          onSec={(ad) => toggleRenk(ad)}
                          placeholder="Renk yazın ya da seçin…"
                        />
                      </>
                    ) : (
                      <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>
                        {mamulRenkTanimli.length > 0
                          ? "Tanımlı renklerin tamamı zaten eklendi."
                          : "Mamul rengi tanımlanmadı — önce Tanımlar ekranından ekleyin."}
                      </span>
                    )}
                    {yeniRenkGiris ? (
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <input
                          autoFocus
                          value={yeniRenkAdi}
                          onChange={(e) => setYeniRenkAdi(e.target.value)}
                          placeholder="Örn. Kırmızı"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              const ad = yeniRenkAdi.trim();
                              if (ad) { onYeniRenkKaydet(ad, "Hammadde", undefined); toggleRenk(ad); }
                              setYeniRenkAdi(""); setYeniRenkGiris(false);
                            }
                          }}
                          style={{ ...inputStyle, width: 120, padding: "5px 8px", fontSize: 13 }}
                        />
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ padding: "5px 10px" }}
                          onClick={() => {
                            const ad = yeniRenkAdi.trim();
                            if (ad) { onYeniRenkKaydet(ad, "Hammadde", undefined); toggleRenk(ad); }
                            setYeniRenkAdi(""); setYeniRenkGiris(false);
                          }}
                        >
                          <Check size={14} />
                        </button>
                        <button type="button" className="btn-ghost" style={{ padding: "5px 8px" }} onClick={() => { setYeniRenkGiris(false); setYeniRenkAdi(""); }}>
                          <X size={14} />
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setYeniRenkGiris(true)}
                        className="btn-ghost"
                        style={{ padding: "6px 12px", fontSize: 13, fontWeight: 600, color: "var(--erp-purple)", display: "flex", alignItems: "center", gap: 4 }}
                      >
                        <Plus size={13} /> Yeni Renk
                      </button>
                    )}
                  </div>
                  ) : (() => {
                    // 2+ renkli: ÖNCE bu sayıda ZATEN TANIMLI Model Rengi kombinasyonu var mı bakılır
                    // (henüz bu üründe seçilmemiş olanlar) — varsa doğrudan listeden seçilip eklenir.
                    // Yoksa (ya da kullanıcı "yeni oluştur" derse) pozisyon bazlı oluşturma ekranı açılır.
                    const uygunKombinasyonlarStok = (tanimlar.renkKombinasyonlari || [])
                      .filter((k) => k.renkIdler.length === renkDegiskenSayisi)
                      .map((k) => ({
                        id: k.id,
                        etiket: `${k.kod} - ${k.renkIdler.map((id) => ((tanimlar.renkler.find((r) => r.id === id) || {}).ad || "?")).join("/")}`,
                      }))
                      .filter((k) => !selRenkler.includes(k.etiket));
                    return (
                      <div style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 12, marginBottom: 8 }}>
                        {!yeniModelRengiModuStok ? (
                          <div>
                            {uygunKombinasyonlarStok.length > 0 ? (
                              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                                {/* Tek renkteki gibi yazarak seçilir ve seçince hemen eklenir. */}
                                <AramaliSecici
                                  veriAdi="data-model-rengi-arama"
                                  genislik={260}
                                  secenekler={uygunKombinasyonlarStok.map((k) => ({ deger: k.etiket, etiket: k.etiket }))}
                                  onSec={(etiket) => toggleRenk(etiket)}
                                  placeholder="Model rengi yazın ya da seçin…"
                                />
                              </div>
                            ) : (
                              <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginBottom: 8 }}>
                                {renkDegiskenSayisi} renkli tanımlı bir Model Rengi yok.
                              </div>
                            )}
                            <button
                              type="button"
                              className="btn-ghost"
                              style={{ color: "var(--erp-purple)", fontSize: 12 }}
                              onClick={() => setYeniModelRengiModuStok(true)}
                            >
                              <Plus size={12} /> Bu sayıda yeni Model Rengi oluştur
                            </button>
                          </div>
                        ) : (
                          <div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                              {/* Not: aynı renk birden fazla pozisyonda tekrar edebilir (örn.
                                  1.Renk=Siyah, 2.Renk=Kahve, 3.Renk=Siyah geçerli, farklı bir modeldir) —
                                  pozisyonlar arasında kısıtlama yok. */}
                              {Array.from({ length: renkDegiskenSayisi }, (_, i) => i + 1).map((poz) => {
                                return (
                                  <label key={poz} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                    <span style={{ fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600 }}>{poz}. Renk</span>
                                    {/* YAZARAK SEÇİM (v1.466.0 — kullanıcı: "buradaki renkleri de arama ile liste
                                        daralsın"). Yalnız tanımlı renkler: serbest yazım model rengi kurmazdı. */}
                                    <div style={{ width: 170 }}>
                                      <AramaliMetin
                                        veriAdi="data-model-rengi-poz"
                                        deger={kombiRenkSecimleri[poz] || ""}
                                        onDegis={(v) => setKombiRenkSecimleri((s) => ({ ...s, [poz]: v }))}
                                        oneriler={mamulRenkTanimli.map((r) => r.ad)}
                                        yalnizListeden
                                        placeholder="Yazın ya da seçin…"
                                      />
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button
                                type="button"
                                className="btn-primary"
                                disabled={Array.from({ length: renkDegiskenSayisi }, (_, i) => i + 1).some((poz) => !mamulRenkTanimli.some((r) => r.ad === kombiRenkSecimleri[poz]))}
                                onClick={() => {
                                  const renkAdlari = Array.from({ length: renkDegiskenSayisi }, (_, i) => kombiRenkSecimleri[i + 1]);
                                  const etiket = onKombinasyonOlustur(renkAdlari);
                                  if (etiket) {
                                    toggleRenk(etiket);
                                    setKombiRenkSecimleri({});
                                    setYeniModelRengiModuStok(false);
                                  }
                                }}
                              >
                                <Plus size={13} /> Model Rengi Olarak Ekle
                              </button>
                              <button type="button" className="btn-ghost" onClick={() => setYeniModelRengiModuStok(false)}>
                                ← Listeden Seçmeye Dön
                              </button>
                            </div>
                            {mamulRenkTanimli.length === 0 && (
                              <div style={{ fontSize: 11, color: "var(--erp-warn)", marginTop: 6 }}>
                                Önce en az bir Mamul rengi tanımlamanız gerekiyor (Tanımlar ekranından ya da "1" seçip "Yeni Renk" ile).
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {selRenkler.length > 0 && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {selRenkler.map((ad) => (
                        <span
                          key={ad}
                          className="mono"
                          style={{
                            display: "flex", alignItems: "center", gap: 6, padding: "5px 10px",
                            borderRadius: "var(--erp-r-pill)", border: "1.5px solid #E1611F", background: "var(--erp-orange-bg)", fontSize: 13, fontWeight: 600,
                          }}
                        >
                          {ad}
                          <button type="button" onClick={() => toggleRenk(ad)} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--erp-warn)", display: "flex" }}>
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })() : (
            <>
            {/* RENK KULLANIMI (v1.744.116, tasarım 155): hammadde açılırken ZORUNLU seçilir, varsayılanı yok. Renksiz seçilince renk
                seçicisi hiç görünmez (tek renksiz kalem açılır); Renkli seçilince en az bir renk seçilmeden kaydedilmez. Kart kullanıldıktan
                sonra sunucu değiştirmez (KR121). */}
            <div data-renk-kullanimi="1" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>Renk kullanımı *</span>
              {HY_RENK_SECENEKLERI.map((s) => (
                <button key={s.deger} type="button" data-renk-kullanimi-secenek={s.deger} title={s.aciklama}
                  onClick={() => { setForm({ ...form, renkKullanimi: s.deger }); if (s.deger === "renksiz") setSelRenkler([]); setMatrix(null); }}
                  style={{
                    padding: "6px 12px", borderRadius: "var(--erp-r-pill)", fontSize: 13, fontWeight: 600, cursor: "pointer",
                    border: `1.5px solid ${form.renkKullanimi === s.deger ? "var(--erp-orange)" : "var(--erp-border)"}`,
                    background: form.renkKullanimi === s.deger ? "var(--erp-orange-bg)" : "#fff",
                  }}>
                  {s.etiket}
                </button>
              ))}
              {!form.renkKullanimi && <span style={{ fontSize: 11, color: "var(--erp-warn)" }}>seçilmedi</span>}
            </div>
            {form.renkKullanimi === "renksiz" ? (
              <div data-renksiz-not="1" style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Renksiz hammadde — renk seçilmez, renk sonradan da eklenemez.</div>
            ) : (
            <>
            {/* RENK ALANININ BAŞLIĞI (v1.494.0 — kullanıcı: "renk alanını bazen tip, bazen marka, bazen
                cins olarak kullanıyoruz"): stok açılırken seçilir, kartta sonradan değiştirilir. */}
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 8 }}>
              Bu stokta renk alanının başlığı
              <input list="yeni-stok-renk-baslik" data-yeni-stok-renk-basligi="1" value={form.renkBasligi || ""}
                onChange={(e) => setForm({ ...form, renkBasligi: e.target.value })} placeholder="Renk"
                style={{ ...inputStyle, width: 140, padding: "5px 8px", fontSize: 13 }} />
              <datalist id="yeni-stok-renk-baslik">
                {RENK_BASLIK_ONERILERI.map((o) => <option key={o} value={o} />)}
              </datalist>
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {tanimlar.renkler.filter((r) => !kombinasyonEtiketiFormatindaMi(r.ad)).length === 0 && (
                <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>
                  Hammadde rengi tanımlanmadı — önce Tanımlar ekranından ekleyin.
                </span>
              )}
              {/* TEK LİSTE, YAZARAK SEÇ (kullanıcı, 25 Eylül: "bu tek liste olsun, az önceki gibi kutu
                  boş gelsin, yazdıkça liste daralsın"). Eskiden BÜTÜN renkler düğme olarak diziliyordu;
                  renk sayısı arttıkça form ekranı kaplıyordu. Artık mamuldeki gibi arama kutusu —
                  seçilen renk hemen eklenir ve listeden düşer; seçilenler aşağıda etiket olarak durur
                  ve × ile çıkarılır. Malzeme tipi süzgeci aynen geçerli. */}
              {/* MALZEME TİPİNE GÖRE SIRA (v1.471.0 — kullanıcı: "malzeme tipini seçip renk eklendiğinde
                  renkler o malzeme tipine ait olsun, ortak renk varsa onu da işaretlesin"):
                    1. bu tipin renkleri (başka tipte de kullanılıyorsa "ortak" yazıyor),
                    2. genel (tipsiz) renkler — "genel",
                    3. başka tiplerin renkleri — kutu boşken görünmez, YAZINCA bulunur, yanında tipi.
                  Eskiden 3. grup hiç seçilemiyordu: Deri'nin "Kahve"si astar olarak kullanılamıyor,
                  aynı renk ikinci kez açılıyordu. Kaydedince seçilenlerin hepsi bu tipe bağlanıyor
                  (`renkleriTipeBagla`); başka tipin rengi iki tipi birden taşıyan ORTAK renk oluyor. */}
              {(() => {
                const tip = form.kategori === "Hammadde" ? (form.malzemeTipi || "") : "";
                const tumu = Array.from(new Map(tanimlar.renkler
                  .filter((r) => !kombinasyonEtiketiFormatindaMi(r.ad))
                  .map((r) => [r.ad, r])).values());
                const uygunRenkler = tumu.filter((r) => renkTipeUygunMu(r, tip));
                const grup = (r) => (!tip ? 0 : renkTipleri(r).includes(tip) ? 0 : renkTipleri(r).length === 0 ? 1 : 2);
                const secilebilir = tumu
                  .filter((r) => !selRenkler.includes(r.ad))
                  .map((r, i) => ({ r, i, g: grup(r) }))
                  .sort((a, b) => a.g - b.g || a.i - b.i)
                  .map(({ r, g }) => {
                    const tipler = renkTipleri(r);
                    const ek = !tip ? (tipler.length ? tipler.join(", ") : "")
                      : g === 0 ? (tipler.length > 1 ? `ortak: ${tipler.join(", ")}` : "")
                      : g === 1 ? `genel · ${tip} olur`
                      : `${tipler.join(", ")} · ortak olur`;
                    return { deger: r.ad, etiket: r.ad, ek, yalnizAramada: g === 2 };
                  });
                return secilebilir.length > 0 ? (
                  <AramaliSecici
                    veriAdi="data-hammadde-renk-arama"
                    secenekler={secilebilir}
                    onSec={(ad) => toggleRenk(ad)}
                    placeholder={tip ? `Renk yazın ya da seçin (${tip})…` : "Renk yazın ya da seçin…"}
                    genislik={260}
                  />
                ) : uygunRenkler.length > 0 ? (
                  <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Uygun renklerin tamamı eklendi.</span>
                ) : null;
              })()}
              {yeniRenkGiris ? (
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <input
                    autoFocus
                    value={yeniRenkAdi}
                    onChange={(e) => setYeniRenkAdi(e.target.value)}
                    placeholder="Örn. Ham Bej"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const ad = yeniRenkAdi.trim();
                        if (ad) {
                          onYeniRenkKaydet(ad, "Hammadde", form.malzemeTipi);
                          toggleRenk(ad);
                        }
                        setYeniRenkAdi(""); setYeniRenkGiris(false);
                      }
                    }}
                    style={{ ...inputStyle, width: 120, padding: "5px 8px", fontSize: 13 }}
                  />
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: "5px 10px" }}
                    onClick={() => {
                      const ad = yeniRenkAdi.trim();
                      if (ad) {
                        onYeniRenkKaydet(ad, "Hammadde", form.malzemeTipi);
                        toggleRenk(ad);
                      }
                      setYeniRenkAdi(""); setYeniRenkGiris(false);
                    }}
                  >
                    <Check size={14} />
                  </button>
                  <button type="button" className="btn-ghost" style={{ padding: "5px 8px" }} onClick={() => { setYeniRenkGiris(false); setYeniRenkAdi(""); }}>
                    <X size={14} />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setYeniRenkGiris(true)}
                  style={{
                    padding: "6px 12px", borderRadius: "var(--erp-r-pill)", border: "1.5px dashed var(--erp-line)",
                    background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "var(--erp-purple)",
                    display: "flex", alignItems: "center", gap: 4,
                  }}
                  title={form.malzemeTipi ? `"${form.malzemeTipi}" malzeme tipine bağlı olarak eklenir` : undefined}
                >
                  <Plus size={13} /> Yeni Renk
                </button>
              )}
            </div>
            {/* Seçilen renkler: mamuldeki etiketlerle aynı görünüm, × ile çıkarılır. */}
            {selRenkler.length > 0 && (
              <div data-secili-renkler="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                {selRenkler.map((ad) => (
                  <span key={ad} className="mono" style={{
                    display: "flex", alignItems: "center", gap: 6, padding: "5px 10px",
                    borderRadius: "var(--erp-r-pill)", border: "1.5px solid #E1611F", background: "var(--erp-orange-bg)", fontSize: 13, fontWeight: 600,
                  }}>
                    {ad}
                    {/* ORTAK İŞARETİ (v1.471.0): kaydedince birden çok malzeme tipinin rengi olacak. */}
                    {(() => {
                      const tip = form.kategori === "Hammadde" ? (form.malzemeTipi || "") : "";
                      const r = tanimlar.renkler.find((x) => x.ad === ad);
                      const tipler = r ? renkTipleri(r) : [];
                      const sonra = tip && !tipler.includes(tip) ? [...tipler, tip] : tipler;
                      return sonra.length > 1 ? (
                        <span data-ortak-renk="1" title={`Ortak renk: ${sonra.join(", ")}`}
                          style={{ fontSize: 10, fontWeight: 700, fontFamily: "var(--erp-font, sans-serif)", color: "var(--erp-purple)", background: "#EDE7F2", padding: "1px 6px", borderRadius: "var(--erp-r-pill)" }}>
                          ortak
                        </span>
                      ) : null;
                    })()}
                    <button type="button" aria-label={`${ad} rengini çıkar`} onClick={() => toggleRenk(ad)}
                      style={{ border: "none", background: "none", cursor: "pointer", color: "var(--erp-warn)", display: "flex" }}>
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            </>
            )}
            </>
            )}
          </div>

          <div style={{ marginTop: 14 }}>
            {/* "Beden/ölçü yok" YALNIZCA hammadde/yarı mamulde anlamlı: iplik, tutkal, kumaş gibi
                ölçüsüz kalemler için. Bir ayakkabı modelinin bedensiz açılması diye bir durum yok;
                seçenek mamulde gösterilince yanlışlıkla işaretlenmeye açık, boş bir tuzak oluyordu. */}
            {!isMamul && (
            <label style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={bedensiz}
                onChange={(e) => {
                  setBedensiz(e.target.checked);
                  setSelBedenler([]);
                  setMatrix(null);
                }}
              />
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--erp-text)" }}>
                Bu üründe beden/ölçü yok (iplik, tutkal, kumaş vb. — tek stok kalemi olarak açılır)
              </span>
            </label>
            )}

            {!bedensiz && (
              <>
                {/* Ölçü tipi seçimi YALNIZCA hammadde/yarı mamulde çıkar. Mamul (ayakkabı) her zaman
                    BEDEN bazlıdır; "Boyut" seçeneğini sunmak, seçildiğinde beden listesini boşaltıp
                    kullanıcıyı çıkmaza sokan anlamsız bir seçenekti. */}
                {form.kategori !== "Mamul" && (
                <>
                <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 6 }}>Ölçü Tipi</div>
                <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                  {["Beden", "Boyut"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setForm({ ...form, olcuTipi: t });
                        setSelBedenler([]);
                        setMatrix(null);
                      }}
                      style={{
                        padding: "6px 14px", borderRadius: "var(--erp-r-pill)",
                        border: `1.5px solid ${form.olcuTipi === t ? "var(--erp-orange)" : "var(--erp-border)"}`,
                        background: form.olcuTipi === t ? "var(--erp-orange-bg)" : "#fff",
                        cursor: "pointer", fontSize: 13, fontWeight: 600,
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                </>
                )}

                <div style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 6 }}>
                  {form.olcuTipi === "Boyut" ? "Boyutlar" : "Bedenler"}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {/* Boyutlar da renkler gibi malzeme tipine göre süzülür: bağcık ürününde yalnızca
                      bağcık boyutları, kutuda yalnızca kutu ebatları listelenir. Tipi olmayan
                      (Genel) ölçüler her üründe görünmeye devam eder. Bedenler süzülmez —
                      ayakkabı numarası malzemeye göre değişmez. */}
                  {(() => {
                    const uygunOlculer = tanimlar.bedenler.filter((b) => {
                      if ((b.tip || "Beden") !== form.olcuTipi) return false;
                      if (form.olcuTipi !== "Boyut") return true;
                      // Mamul yalnızca tipsiz (Genel) ölçüleri kullanır — bkz. eklenebilirBedenler.
                      if (form.kategori === "Mamul") return olcuTipleri(b).length === 0;
                      return olcuTipeUygunMu(b, form.malzemeTipi);
                    });
                    if (uygunOlculer.length === 0) {
                      return (
                        <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>
                          {form.olcuTipi === "Boyut" && form.malzemeTipi
                            ? `"${form.malzemeTipi}" tipinde boyut tanımlanmadı — Tanımlar > Boyut bölümünden ekleyin.`
                            : `${form.olcuTipi} tanımlanmadı — önce Tanımlar ekranından ekleyin.`}
                        </span>
                      );
                    }
                    // BEDEN GRUBU KISAYOLU (kullanıcı, 14 Eylül: "oluşturduğumuz beden grubunu stok
                    // kartından seçtirelim ve o bedenleri stoğa eklesin"). Grup düğmesi, grubun
                    // bedenlerinden bu üründe UYGUN olanları işaretliyor; ikinci dokunuş kaldırıyor.
                    // Ürün kartındaki "Beden Ekle" içindeki grup düğmeleriyle aynı iş (v1.283.0),
                    // burada YENİ ürün kurulurken.
                    const gruplar = form.olcuTipi === "Beden" ? (tanimlar.bedenGruplari || []) : [];
                    const uygunAdlar = uygunOlculer.map((b) => b.ad);
                    return [
                      ...gruplar.map((g) => {
                        const adlar = (g.bedenler || []).filter((b) => uygunAdlar.includes(b));
                        if (adlar.length === 0) return null;
                        const hepsiSecili = adlar.every((b) => selBedenler.includes(b));
                        return (
                          <button
                            key={`grup-${g.id}`}
                            type="button"
                            data-yeni-urun-grup={g.ad}
                            title={`${adlar.join(", ")} — ${hepsiSecili ? "seçimi kaldır" : "hepsini seç"}`}
                            onClick={() => setSelBedenler((o) => (hepsiSecili
                              ? o.filter((x) => !adlar.includes(x))
                              : [...o, ...adlar.filter((x) => !o.includes(x))]))}
                            style={{
                              padding: "6px 12px", borderRadius: "var(--erp-r-pill)", border: `1.5px dashed ${hepsiSecili ? "var(--erp-purple)" : "var(--erp-border)"}`,
                              background: hepsiSecili ? "#6B4E8A1A" : "#fff", cursor: "pointer", fontSize: 12, fontWeight: 700,
                              color: hepsiSecili ? "var(--erp-purple)" : "var(--erp-text-2)",
                            }}
                          >
                            {g.ad}
                          </button>
                        );
                      }).filter(Boolean),
                      ...uygunOlculer.map((b) => {
                      const active = selBedenler.includes(b.ad);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => toggleBeden(b.ad)}
                          className="mono"
                          style={{
                            padding: "6px 12px", borderRadius: "var(--erp-r-pill)", border: `1.5px solid ${active ? "var(--erp-orange)" : "var(--erp-border)"}`,
                            background: active ? "var(--erp-orange-bg)" : "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600,
                          }}
                        >
                          {b.ad}
                        </button>
                      );
                    })];
                  })()}

                  {/* YENİ ÖLÇÜ — listede yoksa Tanımlar'a gitmeden burada tanımlanır.
                      Boyut eklerken o an seçili MALZEME TİPİNE bağlanır: "Bağcık" seçiliyken eklenen
                      "16 cm", Tanımlar > Boyut listesinde bağcık tipiyle görünür ve yalnızca bağcık
                      ürünlerinde listelenir. Tip bilgisi zaten formda seçili olduğu için kullanıcıya
                      ikinci kez sorulmaz. */}
                  {onYeniOlcuKaydet && (
                    yeniOlcuAcik ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <input
                          autoFocus
                          value={yeniOlcuAdi}
                          onChange={(e) => setYeniOlcuAdi(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") { setYeniOlcuAcik(false); setYeniOlcuAdi(""); }
                            if (e.key !== "Enter") return;
                            const eklenen = onYeniOlcuKaydet(
                              yeniOlcuAdi,
                              form.olcuTipi,
                              form.olcuTipi === "Boyut" ? form.malzemeTipi : ""
                            );
                            if (eklenen) { toggleBeden(eklenen); setYeniOlcuAdi(""); setYeniOlcuAcik(false); }
                          }}
                          placeholder={form.olcuTipi === "Boyut" ? "örn. 16 cm" : "örn. 42"}
                          className="mono"
                          style={{ ...inputStyle, width: 120, padding: "5px 8px", fontSize: 13 }}
                        />
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ padding: "6px 10px", fontSize: 12 }}
                          onClick={() => {
                            const eklenen = onYeniOlcuKaydet(
                              yeniOlcuAdi,
                              form.olcuTipi,
                              form.olcuTipi === "Boyut" ? form.malzemeTipi : ""
                            );
                            if (eklenen) { toggleBeden(eklenen); setYeniOlcuAdi(""); setYeniOlcuAcik(false); }
                          }}
                        >
                          <Check size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: "6px 9px", fontSize: 12 }}
                          onClick={() => { setYeniOlcuAcik(false); setYeniOlcuAdi(""); }}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: "6px 12px", fontSize: 13, borderStyle: "dashed" }}
                        title={
                          form.olcuTipi === "Boyut" && form.malzemeTipi
                            ? `Yeni boyut ekle — "${form.malzemeTipi}" tipine kaydedilir`
                            : `Yeni ${form.olcuTipi.toLocaleLowerCase("tr-TR")} ekle`
                        }
                        onClick={() => setYeniOlcuAcik(true)}
                      >
                        <Plus size={13} /> Yeni {form.olcuTipi}
                        {form.olcuTipi === "Boyut" && form.malzemeTipi && (
                          <span style={{ fontSize: 10, color: "var(--erp-text-3)" }}>· {form.malzemeTipi}</span>
                        )}
                      </button>
                    )
                  )}
                </div>
              </>
            )}
          </div>

          <div style={{ marginTop: 12 }}>
            <button className="btn-ghost" onClick={buildMatrix}>Matris Oluştur</button>
          </div>

          {matrix && (
            <div style={{ marginTop: 16, overflowX: "auto" }}>
              <div style={{ fontSize: 12, color: "var(--erp-text-2)", marginBottom: 8, fontWeight: 600 }}>
                Her renk satırının solundaki kutuya bu ürüne özel görsel ekleyebilirsiniz. Başlangıç miktarları 0'dır —
                stok girişleri kaydettikten sonra Üretim veya Satınalma kaynağıyla yapılır.
              </div>
              <table data-stok-matrisi="form" style={{ width: "auto", minWidth: "100%" }}>
                <thead>
                  <tr>
                    <th>{matrisKoseBasligi(matrix.renkler, matrix.bedenler, renkBasligi(form), form.olcuTipi || "Beden")}</th>
                    {/* "Standart" yer tutucusu yazılmıyor (v1.472.0, `olcuGoster` — tablolardaki kuralın
                        aynısı, kullanıcı: "standart beden renk olayını halletmiştik, hâlâ çıkıyor"). */}
                    {matrix.bedenler.map((b) => (
                      <th key={b} className="mono" style={{ textAlign: "center" }}>{olcuGoster(b, "Miktar")}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.renkler.map((r) => (
                    <tr key={r}>
                      <td style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                        <ColorSwatch
                          src={matrix.renkResimleri[r]}
                          onUrlSave={(url) => setMatrixRenkResmi(r, url)}
                          onRemove={() => removeMatrixRenkResmi(r)}
                          size={26}
                          damga={stokResmiDamgasi(tanimlar.firmaBilgileri, [form.ad, kodEsit(r, OLCUSUZ_AD) ? "" : r])}
                        />
                        {olcuGoster(r)}
                      </td>
                      {matrix.bedenler.map((b) => (
                        <td key={b} className="mono" style={{ textAlign: "center", color: "var(--erp-text-3)" }}>
                          0
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </div>
      )}

      {katalogMod && (
        <GorselIleBul
          havuz={katalogHavuzu}
          acikMi={katalogFotoAcik}
          onKapat={() => setKatalogFotoAcik(false)}
          onSec={(secim) => { setKatalogFotoAcik(false); katalogAc(secim.urunId, secim.renk); }}
          showToast={showToast}
        />
      )}


      {katalogMod && (
        filtered.length === 0 ? (
          <EmptyState text={kapsamItems.length === 0 ? "Henüz stok kaydı yok. İlk ürünü ekleyerek başlayın." : "Aramanızla eşleşen ürün yok."} />
        ) : (
          // IZGARA — vitrin düzeni. Kart başına TEK görsel: kapak ya da ilk rengin görseli.
          // Renklerin hepsi ızgarada gösterilseydi tek model onlarca kutu kaplar ve "gezinme"
          // hissi kaybolurdu; renkler detayda.
          // DETAY PENCEREDE (v1.609.0 — kullanıcı: "kataloğa tıklayınca açılımı üste yapsın" → "sayfa oraya kaymasın,
          // pencere açılsın orada büyüsün"): detay eskiden tıklanan kartın altındaki tam satırda açılıyordu (CSS `1 / -1`),
          // sonra ızgaranın üstüne alınıp sayfa kaydırıldı; ikisi de kullanıcıyı yerinden oynatıyordu. Şimdi ızgara olduğu
          // yerde kalır, detay ÜSTÜNE AÇILAN pencerede (sabit katman, ortalı, kendi içinde kayar). Dışına tıklamak ya da ×
          // kapatır; büyük görsel katmanı (900) bunun üstünde kalsın diye z 800.
          <>
          {(() => {
            const acik = katalogUrunId ? filtered.find((x) => x.id === katalogUrunId) : null;
            if (!acik) return null;
            return (
              <div data-katalog-detay={acik.ad} onClick={() => setKatalogUrunId(null)} title="Kapatmak için dışına tıklayın"
                style={{ position: "fixed", inset: 0, zIndex: 800, background: "rgba(30,24,16,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
                <div onClick={(e) => e.stopPropagation()} title=""
                  style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", width: "min(980px, 100%)", maxHeight: "92vh", overflowY: "auto", boxShadow: "0 18px 60px rgba(0,0,0,.35)" }}>
                  {katalogDetayiCiz(acik)}
                </div>
              </div>
            );
          })()}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14 }}>
            {filtered.map((p) => {
              const fiyat = katalogFiyat(p);
              const renkler = katalogRenkleri(p);
              const kapak = katalogGorsel(p, renkler[0]);
              const acikMi = katalogUrunId === p.id;
              return (
                <React.Fragment key={p.id}>
                <button
                  type="button"
                  // Açık karta tekrar tıklamak KAPATIYOR: detayı kapatmak için ayrı bir düğmeye
                  // uzanmak, tıklanan yerin uzağına gitmek demekti.
                  onClick={() => (acikMi ? setKatalogUrunId(null) : katalogAc(p.id, renkler[0]))}
                  style={{
                    display: "grid", gap: 6, padding: 0, cursor: "pointer", textAlign: "left",
                    border: `1px solid ${katalogUrunId === p.id ? "var(--erp-info)" : "var(--erp-border-2)"}`,
                    borderRadius: "var(--erp-r-lg)", overflow: "hidden", background: "#fff",
                  }}
                >
                  <div style={{ width: "100%", aspectRatio: "1 / 1", background: "var(--erp-panel)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {kapak
                      ? <img src={kapak} alt={p.ad} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <KategoriIkonu kategori={p.kategori} size={28} />}
                  </div>
                  <div style={{ padding: "0 10px 10px", display: "grid", gap: 3 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)", lineHeight: 1.25 }}>{p.ad}</span>
                    {/* Seçilen katalog fiyatları (v1.584.0) — tek kaynak seçiliyse eskisi gibi yalnız fiyat, birden çoksa adıyla. */}
                    {katalogFiyatSatirlari(p).map((f, i) => (
                      <span key={f.key} className="mono" data-katalog-fiyat={f.ad} style={{ fontSize: i === 0 ? 13 : 12, fontWeight: 700, color: f.var ? (i === 0 ? "var(--erp-info)" : "var(--erp-text)") : "var(--erp-text-3)", display: "flex", justifyContent: "space-between", gap: 6 }}>
                        {katalogGosterilen.length > 1 && <span style={{ fontFamily: "inherit", fontWeight: 400, color: "var(--erp-text-2)", fontSize: 11 }}>{f.ad}</span>}
                        <span>{f.yazi}</span>
                      </span>
                    ))}
                    <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
                      {renkler.length} renk{musteriGorunumu ? "" : ` · stok ${katalogStok(p)}`}
                    </span>
                  </div>
                </button>
                </React.Fragment>
              );
            })}
          </div>
          </>
        )
      )}

      {!katalogMod && (
      filtered.length === 0 ? (
        <EmptyState text={kapsamItems.length === 0 ? "Henüz stok kaydı yok. İlk ürünü ekleyerek başlayın." : "Aramanızla eşleşen ürün yok."} />
      ) : filterCat !== "Tümü" ? (
        // Belirli bir kategori sekmesindeyken tek düz liste — başlık gereksiz, sekme zaten kategoriyi gösteriyor.
        <div style={{ display: "grid", gap: 8 }}>
          {filtered.map((p) => (
            <UrunOzetSatiri key={p.id} product={p} onAc={() => urunAc(p.id)} ozelKodAlanlari={ozelKodAlanlari} siteGruplari={tanimlar.siteGruplari} />
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 28 }}>
          {kapsamKategorileri.map((kat) => {
            const grup = filtered.filter((p) => p.kategori === kat);
            if (grup.length === 0) return null;
            return (
              <div key={kat}>
                {/* Kategori başlığı bir bant: düz yazı başlık listede "ayraç" gibi okunmuyordu.
                    AÇIK BANT (kullanıcı, 25 Eylül: "stok kategori şeritlerini de açık renk yap"):
                    dolu koyu zemin + beyaz yazı yerine kategori renginin açık tonu, yazı ve ikon
                    kategori renginde. Kategoriler yine renginden ayırt ediliyor, sayfa sakinleşiyor. */}
                {(() => {
                  const renk = CAT_COLORS[kat] || "var(--erp-text-2)";
                  return (
                    <div
                      data-stok-kategori-bandi={kat}
                      style={{
                        display: "flex", alignItems: "center", gap: 8, marginBottom: 10,
                        background: alfaEkle(renk, "14"), color: renk,
                        border: `1px solid ${alfaEkle(renk, "33")}`,
                        padding: "7px 12px", borderRadius: "var(--erp-r-md)",
                      }}
                    >
                      <KategoriIkonu kategori={kat} size={16} renkSabit={renk} />
                      <span style={{ fontSize: 14, fontWeight: 700 }}>
                        {kat}
                      </span>
                      <span className="mono" style={{ fontSize: 11, fontWeight: 700, padding: "1px 8px", borderRadius: "var(--erp-r-pill)", background: alfaEkle(renk, "22") }}>
                        {grup.length}
                      </span>
                    </div>
                  );
                })()}
                <div style={{ display: "grid", gap: 8 }}>
                  {grup.map((p) => (
                    <UrunOzetSatiri
                      key={p.id}
                      product={p}
                      onAc={() => urunAc(p.id)}
                      ozelKodAlanlari={ozelKodAlanlari}
                      siteGruplari={tanimlar.siteGruplari}
                      stokRezervasyonlari={stokRezervasyonlari}
                      tumSiparisler={tumSiparisler}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )
      )}

      {(acikUrunIdleri || []).map((acikId) => {
        const p = items.find((x) => x.id === acikId);
        if (!p) return null;
        const pencereId = `urun-${acikId}`;
        const gorunur = aktifPencereId === pencereId;
        const hedef = hedefSekmeleri[acikId] || null;
        return (
          <div
            key={pencereId}
            data-urun-karti={acikId}
            // TAM EKRAN: ürün kartı (reçete matrisi, beden/renk tabloları) yatayda çok yer istiyor.
            // 760px'lik dar bir pencerede tablolar sürekli kaydırma çubuğuna düşüyordu. Artık pencere
            // ekranı doldurur; başlık sabit kalır, yalnızca içerik kayar.
            style={{
              position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: "var(--menu-genislik, 0px)", right: 0, bottom: "var(--alt-cubuk-h, 0px)",
              zIndex: 100, background: "rgba(34,27,20,.55)",
              display: gorunur ? "flex" : "none", alignItems: "stretch", justifyContent: "center", padding: 0,
            }}
            onClick={(e) => { if (e.target === e.currentTarget && onPencereKucult) onPencereKucult(); }}
          >
            <div style={{ background: "var(--erp-panel-2)", width: "100%", height: "100%", display: "flex", flexDirection: "column", minWidth: 0 }}>
            {/* Ürün penceresinin başlığı da kategori renginde: hangi ürüne ve hangi kategoriye
                baktığın, sekme çubuğundaki küçük yazıya bakmadan görünür. Sipariş penceresiyle
                aynı dil — iki pencere de aynı biçimde tanıtıyor kendini. */}
              <div
                style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "12px 16px",
                  background: CAT_COLORS[p.kategori] || "var(--erp-text-2)", color: "var(--erp-panel-2)", flexShrink: 0,
                }}
              >
                <KategoriIkonu kategori={p.kategori} size={20} renkSabit="var(--erp-panel-2)" />
                <span style={{ display: "flex", flexDirection: "column", minWidth: 0, lineHeight: 1.25 }}>
                  {/* Belge türü — sipariş penceresiyle aynı kalıp. */}
                  <span
                    className="mono"
                    style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", opacity: 0.75 }}
                  >
                    Stok Kartı
                  </span>
                  <span style={{ fontSize: 18, fontWeight: 700, overflowWrap: "anywhere" }}>{p.ad}</span>
                  <span className="mono" style={{ fontSize: 11, opacity: 0.85, display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span>{p.kategori}</span>
                    {p.malzemeTipi && <span>{p.malzemeTipi}</span>}
                    {p.mamulTipi && <span>{p.mamulTipi}</span>}
                    <span>{p.variants.length} renk/beden</span>
                  </span>
                </span>
                <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
                {/* GERİ DÖN — yalnızca buraya başka bir ekrandan yönlendirilerek gelindiyse çıkar.
                    Doğrudan Stok ekranından açılan bir üründe dönülecek bir yer yok. */}
                {donusHedefi && onDonusYap && (
                  <button
                    className="btn-ghost"
                    style={{ padding: "6px 12px", fontSize: 12, background: "rgba(255,255,255,.14)", borderColor: "rgba(255,255,255,.35)", color: "var(--erp-panel-2)" }}
                    onClick={() => { if (onPencereKapat) onPencereKapat(`urun-${p.id}`); onDonusYap(); }}
                    title="Geldiğiniz ekrana dönün — girdiğiniz bilgiler korunur"
                  >
                    <ArrowLeft size={14} /> {donusHedefi.etiket || "Geri dön"}
                  </button>
                )}
                {onPencereKucult && (
                  <button
                    className="btn-ghost"
                    style={{ background: "rgba(255,255,255,.14)", borderColor: "rgba(255,255,255,.35)", color: "var(--erp-panel-2)" }}
                    onClick={onPencereKucult}
                    title="Sekmede bırak, kapatma"
                  >
                    <span style={{ fontWeight: 900, fontSize: 16, lineHeight: 1 }}>−</span>
                  </button>
                )}
                <button
                  className="btn-ghost"
                  style={{ background: "rgba(255,255,255,.14)", borderColor: "rgba(255,255,255,.35)", color: "var(--erp-panel-2)" }}
                  // Kapatmak da geldiğin yere döndürür. Aksi halde kullanıcı Stok ekranında kalıyor
                  // ve yarım bıraktığı sipariş formunu bulmak için sekmeyi elle aramak zorundaydı.
                  onClick={() => {
                    if (onPencereKapat) onPencereKapat(pencereId);
                    if (donusHedefi && onDonusYap) onDonusYap();
                  }}
                >
                  <X size={16} /> Kapat
                </button>
                </span>
              </div>
              <div style={{ padding: "12px 16px 16px", flex: 1, overflowY: "auto", minWidth: 0 }}>
                <ProductMatrixCard
                  koliler={koliler}
                  kurlar={kurlar}
                  kurGecmisi={kurGecmisi}
                  tanimlarAylikUretimHedefi={tanimlar.aylikUretimHedefi}
                  tanimlarGenelGiderler={tanimlar.genelGiderler}
                  onFiseGitNo={onFiseGitNo}
                  asortiler={tanimlar.asortiler || []}
                  // key'e hedef sekme dahil: aynı ürün zaten açıkken tekrar "Reçeteyi aç" denirse
                  // bileşen yeniden kurulur ve istenen sekme uygulanır. Aksi halde başlangıç değeri
                  // yalnızca ilk kurulumda okunduğu için ikinci yönlendirme etkisiz kalırdı.
                  key={`${p.id}-${hedef ? hedef.sayac : 0}`}
                  product={p}
                  baslangicAcik
                  baslangicSekme={hedef ? hedef.sekme : null}
                  tanimlarRenkler={tanimlar.renkler}
                  tanimlarKombinasyonlar={tanimlar.renkKombinasyonlari || []}
                  tanimlarBedenler={tanimlar.bedenler}
              tanimlarBedenGruplari={tanimlar.bedenGruplari || []}
                  onAddRenk={addRenkToProduct}
                  onRenkleriTipeBagla={onRenkleriTipeBagla}
                  onAddBeden={addBedenToProduct}
                  onRemoveRenk={removeRenkFromProduct}
                  renksizAtamaDurumu={renksizAtamaDurumu}
                  onRenksizeRenkAta={renksizeRenkAta}
                  onRemoveBeden={removeBedenFromProduct}
                  onRemoveProduct={(id, cascade) => { if (removeProduct(id, cascade) && onPencereKapat) onPencereKapat(pencereId); }}
                  onEkFiyatEkle={ekFiyatEkle}
                  onEkFiyatSil={ekFiyatSil}
                  tumUrunler={items}
                  tanimlarProsesler={tanimlar.prosesler || []}
                  tanimlarAraProsesler={tanimlar.araProsesler || []}
                  tanimlarSiparisSezonlari={tanimlar.siparisSezonlari || []}
                  tanimlarBirimler={tanimlar.birimler || []}
                  tanimlarHammaddeTipleri={tanimlar.hammaddeTipleri || []}
                  onUrunGuncelle={urunGuncelle}
                  tanimlarCeviriler={tanimlar.ceviriler || {}}
                  onCevirilerKaydet={onCevirilerKaydet}
                  tanimlarSiteGruplari={tanimlar.siteGruplari || []}
                  onSiteGruplariKaydet={onSiteGruplariKaydet}
                  onMinStokGuncelle={minStokGuncelle}
                  onReceteGrubuGuncelle={receteGrubuGuncelle}
                  onProsesUcretGuncelle={prosesUcretGuncelle}
                  tanimlarOzelKodAlanlari={ozelKodAlanlari}
                  onReceteSilToplu={receteSatirlariSilToplu}
                  onYeniRenkKaydet={onYeniRenkKaydet}
                  onBarkodTamamla={onBarkodTamamla}
                  onPasifDegistir={pasifDegistir}
                  onDefterDuzeltmeYaz={defterDuzeltmeYaz}
                  stokRezervasyonlari={stokRezervasyonlari}
                  tumSiparisler={tumSiparisler}
                  onKullanilanUrunAc={urunAc}
                  onHizliCariEkle={onHizliCariEkle}
                  onHizliHammaddeEkle={hizliHammaddeEkle}
                  onYeniOlcuKaydet={onYeniOlcuKaydet}
                  receteSablonlari={tanimlar.receteSablonlari || []}
                  onReceteSablonuKaydet={onReceteSablonuKaydet}
                  onYeniOzelKodAlani={onYeniOzelKodAlani}
                  onFiyatGrubuMarj={onFiyatGrubuMarj}
                  showToast={showToast}
                  onKategoriChange={updateKategori}
                  onKapakResmiChange={updateKapakResmi}
                  onTeknikCizimEkle={teknikCizimEkle}
                  onTeknikCizimSil={teknikCizimSil}
                  onTeknikCizimGuncelle={teknikCizimGuncelle}
                  onTeknikNotChange={teknikNotDegistir}
                  tanimlarTum={tanimlar}
                  onKapasiteKaydet={kapasiteKaydet}
                  // Büyütme, katalogdaki büyük görsel penceresinin aynısı: { url, ad } bekliyor.
                  onTeknikCizimAc={(c) => setBuyukGorsel({ url: c.gorsel, ad: c.baslik || "Teknik çizim" })}
                  cariler={cariler}
                  onGoToCari={onGoToCari}
                  onRemoveHareketGlobal={onRemoveHareketGlobal}
                  onRenkResmiChange={updateRenkResmi}
                  onRenkResmiRemove={removeRenkResmi}
                  siparisler={siparisler}
                  uretim={uretim}
                  onGoToSiparis={onGoToSiparis}
                  onSiparisPenceresiAc={onSiparisPenceresiAc}
                  onGoToUretim={onGoToUretim}
                  firmaBilgileri={tanimlar.firmaBilgileri}
                  tanimlarFiyatGruplari={tanimlar.fiyatGruplari || []}
                  onPencereAc={onPencereAc}
                  onKombinasyonOlustur={onKombinasyonOlustur}
                  onGoToUrun={urunAc}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

