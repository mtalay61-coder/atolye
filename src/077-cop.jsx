// ================= ÇÖP KUTUSU =================
//
// 19 Eylül (2. madde, 12. tur): silinen kayıtların gittiği yer ve geri alma.
//
// NEDEN VAR: bu sistemde silme, tek bir kartı değil ona bağlı bütün zinciri götürüyor (ekstre,
// fişler, stok hareketleri, kasa karşılıkları). Geri alınamayan böyle bir silme, aylarca sürmüş
// bir kaydın bir dokunuşla yok olması demekti. Çöp kutusu, "emin misiniz" sorusundan daha
// güvenli: soruyu yanlış cevaplamak da geri alınabilir oluyor.
// SAKLAMA KURALLARI (v1.549.0 — kullanıcı: "Çöp kutusunu daha verimli kullanalım, güvenliğe karşı" → "hepsini yap").
//   · SÜRE, SAYI DEĞİL: kayıt 90 gün çöpte kalır, sonra kendiliğinden düşer. Önce 300 kayıt sınırı vardı; yoğun bir
//     haftada eski silinenler haber vermeden kayboluyordu. Yine de sonsuz büyümesin diye sert bir tavan (5000) var;
//     ona yaklaşılınca uyarı.
//   · EN AZ 30 GÜN: 30 günden yeni kayıt kimse tarafından kalıcı silinemez ("sil, sonra çöpten de sil" ile iz
//     yok etmek mümkün olmasın).
//   · KALICI SİLME / BOŞALTMA YALNIZ YÖNETİCİ: diğerleri görür ve geri yükler.
//   · Sunucu tarafında ayrıca `silinen_arsiv` (silinen-arsiv.sql) var: çöpten düşen kayıt da orada durur.
const COP_SAKLAMA_GUN = 90;
const COP_EN_AZ_GUN = 30;
const COP_SERT_SINIR = 5000;
const GUN_MS = 24 * 60 * 60 * 1000;

function copYasiGun(kayit, simdi = Date.now()) {
  const t = Date.parse((kayit && kayit.silinmeTarihi) || "");
  return Number.isFinite(t) ? (simdi - t) / GUN_MS : 0;
}

// Saklama süresini aşanları atar ve sert tavanı uygular. Saf.
function copuBuda(liste, simdi = Date.now()) {
  return (liste || []).filter((k) => copYasiGun(k, simdi) <= COP_SAKLAMA_GUN).slice(0, COP_SERT_SINIR);
}

// Kalıcı silme izni. Döner: { ok, sebep }.
function copKaliciSilinebilirMi(kayit, kullanici, simdi = Date.now()) {
  if (!kullanici || kullanici.rol !== "Yönetici") return { ok: false, sebep: "Çöpten kalıcı silmeyi yalnız Yönetici yapabilir" };
  const yas = copYasiGun(kayit, simdi);
  if (yas < COP_EN_AZ_GUN) {
    const kalan = Math.ceil(COP_EN_AZ_GUN - yas);
    return { ok: false, sebep: `Kayıt en az ${COP_EN_AZ_GUN} gün çöpte kalır — ${kalan} gün sonra silinebilir` };
  }
  return { ok: true, sebep: "" };
}

// TOPLU SİLME ALARMI: son 10 dakikada aynı kişinin çöpe attığı kayıt sayısı. Eşik aşılınca (20) uyarı; aynı
// pencere içinde ikinci kez uyarmaz. Saf: zaman damgası listesi ve son uyarı zamanı dışarıda tutulur.
const TOPLU_SILME_PENCERE_MS = 10 * 60 * 1000;
const TOPLU_SILME_ESIK = 20;
function topluSilmeDurumu(zamanlar, sonUyari, simdi = Date.now()) {
  const pencere = (zamanlar || []).filter((t) => simdi - t <= TOPLU_SILME_PENCERE_MS);
  const uyar = pencere.length >= TOPLU_SILME_ESIK && !(sonUyari && simdi - sonUyari <= TOPLU_SILME_PENCERE_MS);
  return { pencere, sayi: pencere.length, uyar };
}
// LİSTEDEN DÜŞENLER (v1.549.0): görev/model gibi tek parça listelerde silmeyi yakalamak için. Kimlikle karşılaştırır.
function listedenDusenler(onceki, sonraki) {
  const kalan = new Set((sonraki || []).map((x) => x && x.id).filter(Boolean));
  return (onceki || []).filter((x) => x && x.id && !kalan.has(x.id));
}

// TANIMLARDAN DÜŞENLER: Tanımlar tek kayıt; içindeki listelerden (renk, beden, proses, kullanıcı, asorti, gider
// kartı…) silinen her öğe. Kimlikli nesnelerde kimlikle, düz değer listelerinde (hammadde tipleri gibi) değerle
// karşılaştırılır. Tek tek her silme düğmesine bağlamak yerine kaydetme anında fark — yeni bir tanım listesi
// eklendiğinde de kendiliğinden çöpe düşer. Döner: [{ alan, kayit }].
// GİZLİ ALANLAR çöpe yazılmaz (kullanıcı kaydındaki şifre benzeri her alan): çöp bulutta, Tanımlar'a giren herkes görür.
const GIZLI_ALAN = /sifre|şifre|parola|password|hash|token|secret|apiKey|smtp/i;
// Derin: arşivdeki tanımlar görüntüsünde şifre `kullanicilar[].sifre` gibi iç içe duruyor.
function gizliAlanlariAt(kayit) {
  if (Array.isArray(kayit)) return kayit.map(gizliAlanlariAt);
  if (!kayit || typeof kayit !== "object") return kayit;
  const y = {};
  Object.keys(kayit).forEach((k) => { if (!GIZLI_ALAN.test(k)) y[k] = gizliAlanlariAt(kayit[k]); });
  return y;
}
function tanimdanDusenler(onceki, sonraki) {
  const sonuc = [];
  Object.keys(onceki || {}).forEach((alan) => {
    const a = onceki[alan];
    const b = (sonraki || {})[alan];
    if (!Array.isArray(a) || !Array.isArray(b)) return;
    if (a.every((x) => x && typeof x === "object" && x.id)) {
      listedenDusenler(a, b).forEach((kayit) => sonuc.push({ alan, kayit: gizliAlanlariAt(kayit) }));
    } else if (a.every((x) => typeof x === "string" || typeof x === "number")) {
      const kalan = new Set(b);
      a.filter((x) => !kalan.has(x)).forEach((kayit) => sonuc.push({ alan, kayit }));
    }
  });
  return sonuc;
}
const TANIM_ALAN_ADLARI = {
  renkler: "Renk", bedenler: "Beden/ölçü", birimler: "Birim", prosesler: "Proses", araProsesler: "Ara proses",
  kullanicilar: "Kullanıcı", asortiler: "Asorti", fiyatGruplari: "Fiyat grubu", ozelKodAlanlari: "Özel kod alanı",
  receteSablonlari: "Reçete şablonu", renkKombinasyonlari: "Renk kombinasyonu", giderKartlari: "Gider/gelir kartı",
  hammaddeTipleri: "Hammadde tipi", malzemeTipleri: "Malzeme tipi", mamulTipleri: "Mamul tipi",
};
function tanimKaydiAdi(alan, kayit) {
  const tur = TANIM_ALAN_ADLARI[alan] || alan;
  const ad = kayit && typeof kayit === "object" ? (kayit.ad || kayit.kullaniciAdi || kayit.kod || kayit.id) : kayit;
  return `${tur}: ${ad}`;
}

// Oturum boyunca silme zamanları (modül düzeyi: kancanın her çizimde yeniden kurulması sayacı sıfırlamasın).
const _silmeZamanlari = { liste: [], sonUyari: 0 };

function useCopKutusu(d) {
  const {
    cop, setCop, showToast, aktifKullanici,
    stok, cariler, siparisler, uretim, koliler, muhasebe,
    setStok, setCariler, setSiparisler, setUretim, setKoliler, setMuhasebe,
    // v1.549.0: tanım/görev/model geri yükleyicileri ve toplu silme bildirimi — App'te bu kancadan SONRA
    // tanımlanan fonksiyonlara ref ile ulaşılıyor (tanımlanmadan önce kullanılmasınlar diye).
    ekGeriYukleRef, topluSilmeBildirRef,
  } = d;

const copaAt = useCallback((tur, baslik, veri, secenekler) => {
  // Yazma kilitliyken çöpe kayıt EKLENMEZ. Aksi halde silme diske yazılamadığı için gerçekleşmez,
  // ama çöp kutusunda "silindi" görünen bir kayıt belirir; kullanıcı silinmemiş bir kaydı silinmiş
  // sanar. Bildirilen davranış tam olarak buydu.
  if (VERI_KILIDI.aktif) return;
  const s = secenekler || {};
  // HAZIR KAYIT (1.744.973, KS1b): onaylı işlemin "Tamamla / Yeniden dene"si ilk denemenin çöp kaydını AYNI kimlik ve AYNI içerikle
  // yeniden kullanır. Sunucuda `cop_yaz` aynı kimlik + aynı içerikte yeni niyet açmaz (M14 eşgüçlülük) → kaynak silinince tek niyet
  // yayınlanır, çöpte ikinci satır oluşmaz. Yeni kimlik üretseydik tekrar deneme mükerrer çöp kaydı demekti.
  const kayit = s.hazirKayit && s.hazirKayit.id ? s.hazirKayit : {
    id: uid("cop"),
    tur,                                   // "urun" | "cari" | "siparis" | "uretim" | "hareket" | ...
    baslik,                                // listede görünen ad
    ozet: s.ozet || "",                    // tek satırlık açıklama
    veri,                                  // kaydın TAM kopyası
    ustKayit: s.ustKayit || null,          // alt kayıtlar için: hangi kaydın içindeydi
    yanEtkiliMi: !!s.yanEtkiliMi,
    geriAlinabilirMi: s.geriAlinabilirMi !== false,
    silinmeTarihi: new Date().toISOString(),
    kullaniciAd: (aktifKullanici && aktifKullanici.ad) || "—",
    kullaniciId: (aktifKullanici && aktifKullanici.id) || null,
  };
  // ÇÖP NİYETİ ÖNCE (1.744.965, M14): kaynak silme yazması ağa çıkmadan bu çöp yazmasını bekler (040 `copNiyetleriBekle`) — sunucu çöp
  // kaydını kaynağın silindiği işlemde yayınlasın. İşaret burada, eşzamanlı açılır (güncelleyici React çiziminde sonra da koşabilir).
  const niyetBitti = typeof copNiyetIsaretle === "function" ? copNiyetIsaretle() : () => {};
  setCop((prev) => {
    const next = copuBuda([kayit, ...prev.filter((x) => x.id !== kayit.id)]);
    Promise.resolve(yazimiIzle(tabloYaz("cop:data", "cop", next), "Çöp kutusu", next)).then(niyetBitti, niyetBitti);
    return next;
  });
  // Toplu silme alarmı (oturum içi sayaç).
  const simdi = Date.now();
  const durum = topluSilmeDurumu([..._silmeZamanlari.liste, simdi], _silmeZamanlari.sonUyari, simdi);
  _silmeZamanlari.liste = durum.pencere;
  if (durum.uyar) {
    _silmeZamanlari.sonUyari = simdi;
    if (topluSilmeBildirRef && topluSilmeBildirRef.current) topluSilmeBildirRef.current(durum.sayi);
  }
  return kayit;
}, [aktifKullanici]);

// Çöpten çıkarma — İZİN KONTROLÜ YOK; yalnız iç kullanım (geri yükleme sonrası). Dışarıya `coptanKaliciSil` açılır.
const coptanCikar = useCallback((copId) => {
  setCop((prev) => {
    const next = prev.filter((k) => k.id !== copId);
    yazimiIzle(tabloYaz("cop:data", "cop", next), "Çöp kutusu", next);
    return next;
  });
}, []);

// REDDEDİLEN SİLME KARTI GERİ GELİR (1.744.967 — tarayıcı ölçümü CE2, M14 3. tur; kullanıcı: "Yeni çöp silme ve durum etiketlerini son
// istemciyle kısa tarayıcı testinde doğrula", 2. tur: "tamamlanmış silme gibi gösterme"). ÖLÇÜLEN: sunucu kalıcı silmeyi reddedince (`cop_sil`
// CS001; M14 yokken CS-YOK) kayıt sunucuda DURUYORDU ama kart çöp kutusundan kalkıyordu, şerit bir şey demiyordu; yerel kopya (kalıcı ret →
// inceleme, "yerel esas") yenilemede de kartı geri getirmiyordu → reddedilen silme tamamlanmış gibi görünüyordu. ÇÖZÜM: yazma sonucu beklenir;
// incelemeye düşen (sunucunun reddettiği) kimlikler listeye GERİ KONUR — kart "⚠ Çöp kaydı reddedildi" etiketiyle görünür (040
// `copKayitDurumu`). Geri koyma yazması sunucuya o kayıt için istek göndermez (fark belleği reddedilen kaydı zaten tutuyor — birim U9b).
// Sunucuya GİTMEYEN (bekleyen) silme geri konmaz: yeniden gönderilecek; ileti "silinmiş sayılmaz" der. Başarı iletisi yalnız sunucu silince.
const copSilmeSonucu = useCallback((sonuc, kayitlar, basari) => {
  const inc = typeof incelemedekiSatirlar === "function" ? incelemedekiSatirlar("cop") : new Set();
  const red = (kayitlar || []).filter((k) => inc.has(String(k.id)));
  if (red.length) {
    // Bekleyen kayıt defterinde (025) bu kimlikler "sil" olarak kalır (ön kayıt; kalıcı ret onu kapatmaz). Açılış birleştirmesi
    // (`yereliBulutlaBirlestir`) defterde "sil" olanı BULUTTAN DA düşürür → geri konan kart yenilemede yine kaybolurdu (tarayıcı CE2,
    // ölçüldü). Yalnız bu kimliklerin "sil" girdisi kaldırılır; defterin geri kalanı (başka bekleyen çöp yazmaları) olduğu gibi kalır.
    try {
      const t = (bekleyenKayitlariOku().cop || {}).ana || {};
      const cikar = new Set(red.map((k) => String(k.id)).filter((id) => t[id] === "sil"));
      if (cikar.size) { const tut = new Set(Object.keys(t).filter((id) => !cikar.has(String(id)))); bekleyenKayitTemizle("cop", tut.size ? tut : null); }
    } catch (e) { /* defter okunamadı: kart yine geri konur; yenilemede kaybolabilir (inceleme kaydı durur) */ }
    setCop((prev) => {
      const var_ = new Set(prev.map((k) => String(k.id)));
      const ekle = red.filter((k) => !var_.has(String(k.id)));
      if (!ekle.length) return prev;
      const next = [...ekle, ...prev];
      yazimiIzle(tabloYaz("cop:data", "cop", next), "Çöp kutusu", next);
      return next;
    });
  }
  if (!sonuc || sonuc.ok !== false) { showToast(basari); return true; }
  const neden = String(sonuc.hata || "").replace(/\s+/g, " ").slice(0, 200);
  if (sonuc.yerel) showToast(`Çöp kaydı silinemedi — cihaza yazılamadı${neden ? `: ${neden}` : ""}`);
  else if (red.length || sonuc.kaliciRet || sonuc.kismi) showToast(`Çöp kaydı SUNUCUDA SİLİNMEDİ — sunucu reddetti${neden ? `: ${neden}` : ""}. Kayıt sunucuda duruyor; çöp kutusunda "Çöp kaydı reddedildi" olarak işaretli.`);
  else showToast(`Çöp kaydı silmesi sunucuya henüz gönderilemedi${neden ? `: ${neden}` : ""} — bekleyen kayıtlarda; silinmiş SAYILMAZ.`);
  return false;
}, [showToast]);

const coptanKaliciSil = useCallback(async (copId) => {
  const kayit = (cop || []).find((k) => k.id === copId);
  if (!kayit) return;
  const izin = copKaliciSilinebilirMi(kayit, aktifKullanici);
  if (!izin.ok) { showToast(izin.sebep); return; }
  // Sonuç beklenir (coptanCikar sonucu döndürmez). Yazma işlevsel güncellemenin İÇİNDE başlar (bu arada çöpe düşen kayıt silinmiş sayılmasın);
  // güncelleyici React'in sonraki çiziminde çalışabilir → söz dışarıdan çözülür (tek kez: güncelleyici iki kez çağrılsa da tek yazma).
  let coz; const soz = new Promise((r) => { coz = r; }); let basladi = false;
  setCop((prev) => {
    const next = prev.filter((k) => k.id !== copId);
    if (!basladi) { basladi = true; coz(yazimiIzle(tabloYaz("cop:data", "cop", next), "Çöp kutusu", next)); }
    return next;
  });
  const sonuc = await soz;
  if (copSilmeSonucu(sonuc, [kayit], `Çöpten kalıcı silindi: ${kayit.baslik}`)) gunlukYaz(`Çöpten kalıcı silindi: ${kayit.baslik}`, "cop", { copId, tur: kayit.tur });
}, [cop, aktifKullanici, showToast, copSilmeSonucu]);

// BOŞALT: yalnız Yönetici; yalnız en az 30 gündür çöpte olanlar gider, yeniler kalır.
const copuBosalt = useCallback(async () => {
  if (!aktifKullanici || aktifKullanici.rol !== "Yönetici") { showToast("Çöpü yalnız Yönetici boşaltabilir"); return; }
  const simdi = Date.now();
  const mevcut = cop || [];
  const silinecek = mevcut.filter((k) => copYasiGun(k, simdi) >= COP_EN_AZ_GUN);
  if (silinecek.length === 0) { showToast(`Çöpte ${COP_EN_AZ_GUN} günden eski kayıt yok — yeni kayıtlar en az ${COP_EN_AZ_GUN} gün kalır`); return; }
  const ids = new Set(silinecek.map((k) => k.id));
  // Kalan sayı setCop'tan ÖNCE hesaplanır (sonra `cop` okumak eski değeri verir — 18A).
  const kalan = mevcut.length - silinecek.length;
  // Durum işlevsel güncellenir (bu arada çöpe düşen kayıt kaybolmasın); yazma sözü dışarı alınıp
  // BEKLENİR — "silindi" mesajı ancak yazma tuttuysa verilir (13).
  // 967: söz dışarıdan çözülür (coptanKaliciSil ile aynı neden — güncelleyici sonraki çizimde çalışabilir; eskiden `soz` boşsa başarı sayılıyordu).
  let coz; const soz = new Promise((r) => { coz = r; }); let basladi = false;
  setCop((prev) => {
    const next = prev.filter((k) => !ids.has(k.id));
    // Çöp boşaltma bilerek çok kayıt siler: toplu silme kilidi (040) bu yazma için açık.
    if (!basladi) { basladi = true; coz(yazimiIzle(tabloYaz("cop:data", "cop", next, undefined, { topluSilmeIzni: true }), "Çöp kutusu", next)); }
    return next;
  });
  const sonuc = await soz;
  // 967: ileti ve kart sunucu sonucuna göre (`copSilmeSonucu`) — reddedilenler listeye geri gelir, "silindi" yalnız sunucu sildiyse.
  if (copSilmeSonucu(sonuc, silinecek, `${silinecek.length} eski kayıt silindi${kalan > 0 ? ` — ${kalan} yeni kayıt ${COP_EN_AZ_GUN} gün dolana kadar kalıyor` : ""}`)) {
    gunlukYaz(`Çöp boşaltıldı: ${silinecek.length} kayıt (${COP_EN_AZ_GUN} günden eski)`, "cop", { sayi: silinecek.length });
  }
}, [cop, aktifKullanici, showToast, copSilmeSonucu]);

const coptanGeriYukle = useCallback(async (copId) => {
  const kayit = cop.find((k) => k.id === copId);
  if (!kayit) return;
  if (!kayit.geriAlinabilirMi) { showToast("Bu kayıt geri yüklenemez — yalnızca kayıt amaçlı saklanıyor"); return; }

  // Aynı kimlikle bir kayıt zaten varsa üzerine yazmıyoruz: silinen kayıt geri gelmiş olabilir
  // (ör. yedekten) ve mevcut hâli daha güncel olabilir.
  const zatenVarMi = (liste) => liste.some((x) => x.id === kayit.veri.id);

  // SIRA (22 Eylül, v1.410.0 — 13. denetim borcu): önce kayıt geri YAZILIR ve sonucu BEKLENİR;
  // kayıt çöpten ANCAK yazma diske tuttuysa çıkarılır. Eskiden yazma beklenmeden çöpten
  // siliniyordu: disk yazması başarısız olursa kayıt ne listede ne çöpte kalıyordu (sayfa
  // yenilenince kayıp). Bulut yazılamadıysa kayıt yine geri gelir (yerelde duruyor, bulut
  // kendiliğinden yeniden denenir) ama mesaj bunu açıkça söyler.
  const TUR = {
    urun: { liste: stok, set: setStok, anahtar: "stok:items", tablo: "urunler", etiket: "Stok kartları", basa: false, ad: "ürün" },
    cari: { liste: cariler, set: setCariler, anahtar: "cari:data", tablo: "cariler", etiket: "Cari kartları", basa: false, ad: "cari" },
    siparis: { liste: siparisler, set: setSiparisler, anahtar: "siparis:data", tablo: "siparisler", etiket: "Siparişler", basa: true, ad: "sipariş" },
    uretim: { liste: uretim, set: setUretim, anahtar: "uretim:siparisler", tablo: "uretim", etiket: "Üretim", basa: true, ad: "üretim siparişi" },
  }[kayit.tur];
  if (!TUR) {
    // Tanım / görev / model (v1.549.0): kendi kaydetme yolları App'te — ref üzerinden.
    const ek = ekGeriYukleRef && ekGeriYukleRef.current && ekGeriYukleRef.current[kayit.tur];
    if (ek) {
      const r = await ek(kayit.veri);
      if (r && r.ok) {
        coptanCikar(copId);
        gunlukYaz(`Çöpten geri yüklendi: ${kayit.baslik}`, "cop", { copId, tur: kayit.tur });
        showToast(`"${kayit.baslik}" geri yüklendi${r.not ? ` — ${r.not}` : ""}`);
      } else showToast((r && r.mesaj) || "Geri yüklenemedi");
      return;
    }
    showToast("Bu tür kayıt otomatik geri yüklenemiyor — içeriği görüntüleyip elle girebilirsiniz");
    return;
  }
  if (zatenVarMi(TUR.liste)) { showToast(`Bu ${TUR.ad} zaten listede — geri yükleme yapılmadı`); return; }
  // HAREKETLİ ESKİ ÇÖP KAYDI (v1.744.8 — kural provası, 4 Kasım): fiş defteri kuruluyken hareket yalnız fiş kesilerek yazılır;
  // çöpteki ürün / cari kopyasının hareketleri geri yazılmak istense köprü onları ağa çıkmadan durdurur (038, KR009), 040 satırı
  // incelemeye ayırıp kalanı gönderir → kart geri gelir, hareketleri GELMEZ (yarım). Bugün hareketli kart silinemiyor (087), bu
  // yalnız eski çöp kayıtlarında olur. Hiçbir şeye dokunmadan durulur: kayıt çöpte kalır, ekran ve sunucu değişmez.
  const copHareketi = (kayit.tur === "urun" || kayit.tur === "cari") ? ((kayit.veri && kayit.veri.hareketler) || []).length : 0;
  if (copHareketi > 0 && fisKesYolu()) {
    gunlukYaz(`Çöpten geri yükleme durduruldu: ${kayit.baslik} (${copHareketi} hareket)`, "cop", { copId, tur: kayit.tur, hareket: copHareketi });
    showToast(`⚠ "${kayit.baslik}" geri yüklenemez — ${copHareketi} hareketi var; fiş defterinde hareket yalnız fiş kesilerek yazılır. `
      + "Kayıt çöpte kalıyor, hiçbir şey değişmedi. Kartı hareketsiz yeniden açıp hareketleri fişle girin.");
    return;
  }

  const onceki = TUR.liste;
  const n = TUR.basa ? [kayit.veri, ...onceki] : [...onceki, kayit.veri];
  TUR.set(n);
  const sonuc = await yazimiIzle(tabloYaz(TUR.anahtar, TUR.tablo, n), TUR.etiket, n);
  if (sonuc.yerel) {
    // Diske yazılamadı: ekranı eski hâline döndür, kayıt ÇÖPTE KALSIN (bildirim penceresi açıldı).
    TUR.set((simdiki) => simdiki.filter((x) => x.id !== kayit.veri.id));
    gunlukYaz(`Çöpten geri yükleme YAPILAMADI: ${kayit.baslik}`, "cop", { copId, hata: sonuc.hata });
    showToast(`⚠ "${kayit.baslik}" geri yüklenemedi — bu bilgisayara yazılamadı. Kayıt çöpte duruyor.`);
    return;
  }

  coptanCikar(copId);
  const yanEtki = kayit.yanEtkiliMi ? " — dikkat: silme sırasındaki stok/cari etkileri geri alınmadı, kontrol edin" : "";
  if (sonuc.ok === false) {
    gunlukYaz(`Çöpten geri yüklendi, BULUT YAZILAMADI: ${kayit.baslik}`, "cop", { copId, hata: sonuc.hata });
    showToast(`⚠ "${kayit.baslik}" bu bilgisayarda geri yüklendi ama buluta yazılamadı (${sonuc.hata}) — ` +
      `bağlantı gelince kendiliğinden yeniden denenecek${yanEtki}`);
  } else {
    showToast(`"${kayit.baslik}" geri yüklendi${yanEtki}`);
  }
}, [cop, stok, cariler, siparisler, uretim, coptanCikar, showToast]);

// Birden çok tabloya yazan silme işlemleri için ortak yürütücü.
//
// Tarayıcıdan çok tablolu işlem (transaction) açılamıyor: PostgREST her tabloyu ayrı istekle
// yazıyor. Bu yüzden "hepsi ya da hiçbiri" garantisi VERİLEMEZ. Verilebilecek olan şudur:
//   1. SIRA — etkiler önce geri alınır, ana kayıt EN SON silinir. Böylece yarıda kalırsa
//      geride öksüz hareket değil, etkileri geri alınmış bir kayıt kalır: görünür ve
//      tekrar denenebilir. Ters sırada kalan şey görünmez bir artık olurdu.
//   2. DURMA — ilk hatada devam edilmez. Devam etmek, hasarı büyütmekten başka bir şey değil.
//   3. DÜRÜST RAPOR — ne yapıldı, ne yapılamadı, kullanıcı ne yapmalı; hepsi söylenir.
  return { copaAt, coptanKaliciSil, copuBosalt, coptanGeriYukle };
}

// ================= SUNUCU ARŞİVİ (v1.549.0) =================
// `silinen-arsiv.sql`: veritabanı tetikleyicisi silinen her satırı `silinen_arsiv`e kopyalar; uygulama
// yalnız OKUR (yazma/silme yetkisi yok). Çöp kutusu boşaltılsa ya da hesabı ele geçen biri çöpü de
// silse bile iz orada kalır. Aşağıdakiler okunan satırı insan diline çevirir.
const ARSIV_TABLO_ADLARI = {
  urunler: "Ürün", varyantlar: "Ürün varyantı", stok_hareketleri: "Stok hareketi", stk_varyant: "Ürün varyantı", stk_hareket: "Stok hareketi", stk_fis: "Stok fişi", car_hareket: "Cari hareketi", cariler: "Cari",
  cari_hareketleri: "Cari hareketi", siparisler: "Sipariş", siparis_kalemleri: "Sipariş kalemi",
  uretim: "Üretim", uretim_atamalari: "İş ataması", stok_rezervasyonlari: "Rezervasyon", onaylar: "Onay",
  cek_gorselleri: "Çek görseli", urun_renk_gorselleri: "Renk açı fotoğrafı", cop: "Çöp kaydı", tanimlar: "Tanımlar", modeller: "Modeller",
  gorevler: "Görevler", koliler: "Koliler", faturalar: "Faturalar", muhasebe: "Kasa/Banka", teklifler: "Teklifler",
  kas_hesap: "Kasa/Banka hesabı", kas_hareket: "Kasa/Banka hareketi", kas_cek: "Çek",   // Kasa & Banka v2 (v1.729.0)
  lst_kayit: "Liste kaydı (teklif, fatura, koli, görev, model, fiş defteri, mesaj)",   // liste v2 (v1.730.0)
};

// TEK PARÇA TABLO GÖRÜNTÜSÜNE DÖNÜŞ (v1.725.0 — kullanıcı, 28 Ekim: telefonda Kasa & Banka "0 hesap"; "yapıda sorun varsa
// yapıyı baştan kuralım"). Sunucu arşivi tek parça tabloların değişiklik öncesi hâlini günde bir kez, 30 gün tutuyor
// (silinen-arsiv.sql `arsive_kopyala_goruntu`, teklifler.sql). Bakım › Sunucu arşivi'nde görüntü özetlenir ve bugünkü
// hâlle BİRLEŞTİRİLEREK geri yazılır (089 `derinBirlestir`: ortak kayıtta bugünkü hâl, yalnız görüntüde olan kayıtlar geri
// gelir) — görüntüden sonra girilen hiçbir kayıt kaybolmaz; bilinen bedel: o tarihten sonra silinenler de geri gelir.
// Tanımlar hariç (kendi silinenler defteriyle birleşiyor, 089 `tanimlariBirlestir`).
const TEKIL_GORUNTU_TABLOLARI = { muhasebe: "muhasebe:data", teklifler: "teklif:data", koliler: "koli:data", faturalar: "fatura:data", gorevler: "gorev:data", modeller: "model:data" };
// Görüntünün kısa özeti — hangi günün görüntüsünün dolu olduğu listeden okunabilsin. Saf.
function tekilGoruntuOzeti(tablo, veri) {
  if (veri == null) return "boş";
  if (tablo === "muhasebe" && typeof veri === "object" && !Array.isArray(veri)) {
    const hesaplar = [...(veri.kasalar || []), ...(veri.bankalar || [])];
    const hareket = hesaplar.reduce((t, h) => t + ((h && h.hareketler) || []).length, 0);
    return `${(veri.kasalar || []).length} kasa · ${(veri.bankalar || []).length} banka · ${hareket} hareket · ${(veri.cekler || []).length} çek`;
  }
  if (Array.isArray(veri)) return `${veri.length} kayıt`;
  if (typeof veri === "object") return `${Object.keys(veri).length} alan`;
  return String(veri).slice(0, 40);
}
// Görüntü + bugünkü hâl → geri yazılacak hâl. Saf.
function tekilGoruntuBirlestir(guncel, goruntu) {
  if (guncel === null || guncel === undefined) return goruntu;
  return derinBirlestir(guncel, goruntu);
}

function arsivSatiriOzeti(satir, kullanicilar) {
  const v = (satir && satir.veri) || {};
  // Satır tablolarında `veri` sütunu yoksa satırın kendisi; varsa (cop, onaylar) asıl kayıt içeride.
  const ic = v.veri && typeof v.veri === "object" && !Array.isArray(v.veri) ? v.veri : v;
  const baslik = satir && satir.islem === "GORUNTU"
    ? `Değişiklik öncesi anlık görüntü${TEKIL_GORUNTU_TABLOLARI[satir.tablo] ? ` · ${tekilGoruntuOzeti(satir.tablo, v.veri)}` : ""}`
    : (v.baslik || ic.ad || ic.unvan || ic.siparisNo || ic.urunAdi || ic.aciklama || ic.no || satir.satir_id || "—");
  // Dilim 6 dar kapanış (M7b4 §8j): sunucu `silen_eposta` / `silen` (uuid) DÖNDÜRMEZ; `silen_ad` yalnız "işlemi yapan kişiyi görme" iznine göre
  // dolu. Alan varsa (yeni sunucu) e-postaya hiç bakılmaz; boşsa "gizli". Eski sunucuda (alan yok) önceki eşleme aynen.
  if (satir && "silen_ad" in satir) {
    return { tabloAdi: ARSIV_TABLO_ADLARI[satir.tablo] || satir.tablo || "?", baslik: String(baslik), kim: satir.silen_ad || "gizli" };
  }
  const ep = String((satir && satir.silen_eposta) || "").toLowerCase();
  const k = ep && (kullanicilar || []).find((x) => String(kullaniciEposta(x)).toLowerCase() === ep);
  return {
    tabloAdi: ARSIV_TABLO_ADLARI[satir && satir.tablo] || (satir && satir.tablo) || "?",
    baslik: String(baslik),
    kim: k ? k.ad || k.kullaniciAdi : (ep || "bilinmiyor"),
  };
}
