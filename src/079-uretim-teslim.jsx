// ================= ÜRETİM TESLİM ALMA =================
//
// 19 Eylül (2. madde, 11. tur): App'ten çıkarılan EN BÜYÜK tek fonksiyon (489 satır). Bir üretim
// adımının personelden teslim alınması: sağlam/hurda ayrımı, işçilik ücreti, tamir ataması,
// son adımda mamul girişi.
//
// KURALLAR (hepsi pahalıya öğrenildi):
//   • HURDA ÜCRET ALMAZ: hurdanın çıktığı aşama o aşamadır; hurdaya işçilik ödemek, hatayı
//     ödüllendirmekti. Açıklamada "(N hurda ödenmedi)" diye yazılıyor ki tartışma olmasın.
//   • İŞÇİLİK AYRI FİŞ (`-İşçilik` ekiyle): mal hareketi ile para hareketi aynı numarada
//     toplanırsa "bu fiş neyi anlatıyor" sorusu cevapsız kalıyordu.
//   • TAMİR AYRI ATAMA: tamir, aynı adımın yeniden verilmesi olarak kaydediliyor ve kaynağı
//     yazılıyor — "kaç kez tamir gitti" sorusu ancak böyle cevaplanabiliyor.
//   • SON ADIMDA MAMUL GİRER: mamul stoğa yalnız üretim tamamlandığında girer; ara adımda girmek,
//     satılamayacak malı satılabilir göstermekti.
// TEK FİŞ — SUNUCU YÜKÜ (v1.733.0, saf). Teslimin yerel hesabından (bugünkü kurallar) `fis_kes` yükünü kurar: yer tutuculu
// (FIS_YER) yeni stok ve cari satırları, değişen üretim atamaları (tamamlandı / kısmi kalan / tamir) ve rezervasyonu değişen
// sipariş kalemleri — hepsi TEK işlemde. Satır yoksa `bos` (fiş kesilmez). Hammadde satırı yoksa (yalnız işçilik) fiş para ailesinden.
// `aile` (080 ara proses, v1.733.1): bir işlemde BİRDEN ÇOK fiş doğuyorsa (ardışık iki ara proses aynı anda tamamlanır — her biri
// kendi fişi, çünkü her biri ayrı geri alınır) yalnız `uretimFisAdi` bu kümede olan yer tutuculu satırlar alınır. `altDahil: false`:
// atama / sipariş kalemi bu fişle değil, sıradaki fişle gider (alt yalnız son fişte, bkz. 080).
function uretimTeslimSunucuYuku({ siparis, prosesAdi, atamaFisAdi, eskiStok, yeniStok, eskiCariler, yeniCariler, eskiUretim, yeniUretim,
  eskiSiparisler, yeniSiparisler, kullaniciAd, istek, aile = null, altDahil = true }) {
  const buFisin = (h) => h.fisNo === FIS_YER && (!aile || aile.has(h.uretimFisAdi));
  const etkStok = fisKesEtkilenen(eskiStok, yeniStok, fisKesDegisenIdler(eskiStok, yeniStok));
  const stokSatirlari = [];
  const kalemler = [];
  const stokHareketleri = [];
  etkStok.yeniler.forEach((u) => (u.hareketler || []).forEach((h) => {
    if (!buFisin(h)) return;
    stokSatirlari.push(fisKesStokSatiri(u.id, h, u));
    kalemler.push({ urunId: u.id, urunAd: u.ad, renk: h.renk, beden: h.beden, miktar: h.miktar, hareketId: h.id, uretimFisAdi: h.uretimFisAdi });
    stokHareketleri.push({ ...h, urunId: u.id, urunAd: u.ad });
  }));
  const etkCari = fisKesEtkilenen(eskiCariler, yeniCariler, fisKesDegisenIdler(eskiCariler, yeniCariler));
  const cariSatirlari = [];
  const cariHareketleri = [];
  etkCari.yeniler.forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!buFisin(h)) return;
    cariSatirlari.push(fisKesCariSatiri(c.id, h));
    cariHareketleri.push({ ...h, cariId: c.id });
  }));
  const etkUretim = fisKesEtkilenen(eskiUretim, yeniUretim, [siparis.id]);
  const atamaFarki = fisKesAltFarki("uretim", "uretim_atamalari", etkUretim.eskiler[0], etkUretim.yeniler[0]);
  const etkSiparis = fisKesEtkilenen(eskiSiparisler, yeniSiparisler, fisKesDegisenIdler(eskiSiparisler, yeniSiparisler));
  const kalemSatirlari = etkSiparis.yeniler.flatMap((s) => fisKesAltFarki("siparisler", "siparis_kalemleri",
    etkSiparis.eskiler.find((e) => e.id === s.id), s).satirlar);
  const alt = {};
  if (altDahil && (atamaFarki.satirlar.length || atamaFarki.sil.length)) alt.uretim_atamalari = atamaFarki;
  if (altDahil && kalemSatirlari.length) alt.siparis_kalemleri = { satirlar: kalemSatirlari, sil: [] };
  const iscilik = stokYuvarla(cariHareketleri.reduce((t, h) => t + (h.tutar || 0), 0));
  const yuk = {
    istek,
    fis: {
      aile: stokSatirlari.length ? "stok" : "para", tur: "Üretim", onek: "ÜRT", kaynak: "Üretim", defter: "Genel",
      tarih: new Date().toISOString(), uretimId: siparis.id, siparisNo: siparis.siparisNo,
      cariId: cariHareketleri.length ? cariHareketleri[0].cariId : null, tutar: iscilik || null,
      aciklama: `Üretim ${siparis.siparisNo} · ${prosesAdi} teslimi — ${siparis.model || ""}${siparis.renk ? ` ${siparis.renk}` : ""}`.trim(),
      kullanici: kullaniciAd, kalemler,
      // Atamanın eski usul adı: fiş defterinden üretime dönüş (hangi adım, hangi atama) bununla kurulur.
      // REÇETE TÜKETİMİ İŞARETİ (v1.744.69 — Paket R sürüm 8): bu fişin tüketimi istemcide REÇETEDEN hesaplandı. Sunucu tüketimi bu
      // teslimin beden dağılımıyla karşılaştırır (`rct_teslim_denetle`): beklenmeyen satır, yanlış miktar ve EKSİK satır reddedilir.
      // Eksik satır ancak işaretle anlaşılır: form açıkken reçetede bedeni değişen satır için istemci hiç tüketim satırı göndermemiş
      // olabilir. Eski istemci işaret göndermez — sunucu onların fişinde bugünkü yolu sürdürür.
      ek: { proses: prosesAdi, uretimFisAdi: atamaFisAdi, receteTuketimi: true },
    },
    stok: { satirlar: stokSatirlari },
    cari: { satirlar: cariSatirlari },
    ...(Object.keys(alt).length ? { alt } : {}),
  };
  return { yuk, bos: !stokSatirlari.length && !cariSatirlari.length, etkStok, etkCari, etkUretim, etkSiparis, stokHareketleri, cariHareketleri };
}

// SUNUCU YAZDIKTAN SONRA EKRAN (v1.733.1 — 079 teslim ve 080 ara proses ortak). Eski hâller bekleme ÖNCESİ alınmış (hazırlık);
// `doldur` yeni hâllerde yer tutucuyu numara(lar)la değiştirir. Taban ve durum: stok + cari satırları sunucuda (taban), ürünün ana
// satırı değiştiyse (reçete gerçekleşmesi — fiş satırı değil) o ana satır bugünkü yoldan; üretimin atamaları sunucuda (taban), ana
// satırı (aşama, adım tamamlandı, tahakkuk) bugünkü yoldan; sipariş kalemleri sunucuda, ana satır bugünkü yoldan.
function uretimFisleriniUygula(d, { etkStok, etkCari, etkUretim, etkSiparis, doldur, uretimYeni, kayitlar }) {
  const { setStok, setCariler, setUretim, setSiparisler, setFisDefteri } = d;
  fisKesStokUygula(setStok, etkStok, doldur);
  if (etkCari.yeniler.length) {
    const cariYeniler = doldur(etkCari.yeniler);
    fisKesTabaniKur("cariler", etkCari.eskiler, cariYeniler);
    setCariler((onceki) => { const n = degisenKayitlariBirlestir(onceki, etkCari.eskiler, cariYeniler); fisKesYerelYaz("cari:data", n); return n; });
  }
  fisKesTabaniKur("uretim", etkUretim.eskiler, uretimYeni, { anaDahil: false });
  // Üretimin ana satırı yazmasının SONUCU döner (v1.744.172, M — 079 `uretimTeslimSunucuyaKes` bekler): fiş kesildikten sonra ana satır
  // (aşama, adım tamamlandı, tahakkuk) geride kalırsa işlem tamamlanmış sayılmaz. Güncelleyici iki kez çalışırsa (React) ilk söz geçerli.
  let uretimCoz = null;
  const uretimYazmasi = new Promise((coz) => { uretimCoz = coz; });
  setUretim((onceki) => {
    const n = degisenKayitlariBirlestir(onceki, etkUretim.eskiler, uretimYeni);
    const soz = tabloYaz("uretim:siparisler", "uretim", n);
    yazimiIzle(soz, "Üretim", n);
    if (uretimCoz) { uretimCoz(soz); uretimCoz = null; }
    return n;
  });
  if (etkSiparis.yeniler.length && setSiparisler) {
    fisKesTabaniKur("siparisler", etkSiparis.eskiler, etkSiparis.yeniler, { anaDahil: false });
    setSiparisler((onceki) => {
      const n = degisenKayitlariBirlestir(onceki, etkSiparis.eskiler, etkSiparis.yeniler);
      yazimiIzle(tabloYaz("siparis:data", "siparisler", n), "Siparişler", n);
      return n;
    });
  }
  if (setFisDefteri && kayitlar.length) setFisDefteri((onceki) => [...kayitlar, ...(onceki || [])]);
  return { uretimYazmasi };
}

// TESLİM SONRASI ANA SATIR DURUMU (v1.744.172, M — kesinti doğrulaması, 171). Kullanıcı (5 Aralık): "hareketler, atama ve işçilik yazılmışken
// üretim durumunun geride kalması tamamlanmış işlem sayılmasın."
// Fiş defteri yolunda stok + cari satırları, atamalar ve sipariş kalemleri `fis_kes` ile TEK işlemde yazılır; üretimin ANA satırı (aşama,
// adım tamamlandı, mamul stoğa eklendi, bölüm tahakkuku) ardından ayrı, sürüm kilitli bir yazmayla gider. O yazma başka cihazın aynı anda
// yaptığı değişiklikle çakışırsa (gerçek çakışma — 040 ezmez) ana satır geride kalır: atama tamamlandı, adım açık. Ekran bulut hâline
// geçtikten sonra bu teslimin ana satıra etkisi, GÜNCEL kayıt üzerinde yeniden hesaplanır (başka cihazın değişikliği korunur): bu
// adımın atamaları (sunucudan, bizimki dahil) hepsi tamam ve toplam hedefi karşılıyorsa adım tamamlanır; teslimin açtığı tamir işi olan
// adım açılır; bütün adımlar tamamsa üretim "Tamamlandı" ve mamul stoğa eklendi; bölüm tahakkuku (atama kimliğiyle) yoksa eklenir.
// Döner: güncel kayıt (değişiklik yoksa aynı nesne) ya da null — bu teslimin ataması güncel kayıtta tamamlanmış görünmüyorsa (ekran henüz
// bulut hâlinde değil; tahmin yürütülmez). Saf.
function teslimAnaSatiriniUygula(kayit, { prosesAdi, atamaId, bolumTahakkuku }) {
  if (!kayit || !Array.isArray(kayit.prosesIlerleme)) return null;
  const idx = kayit.prosesIlerleme.findIndex((p) => p.proses === prosesAdi);
  if (idx === -1) return null;
  const adim = kayit.prosesIlerleme[idx];
  const bizim = (adim.atamalar || []).find((a) => a.id === atamaId);
  if (!bizim || !bizim.tamamlandiMi) return null;
  const toplamAdet = (kayit.bedenMiktarlari || []).reduce((t, bm) => t + (Number(bm.miktar) || 0), 0);
  const oncekiHurda = kayit.prosesIlerleme.slice(0, idx).reduce((t, x) => t + (x.atamalar || [])
    .filter((a) => a.tamamlandiMi).reduce((t2, a) => t2 + ((atamaSonucu(a).hurda) || []).reduce((t3, h) => t3 + (h.miktar || 0), 0), 0), 0);
  const tamamlanan = (adim.atamalar || []).filter((a) => a.tamamlandiMi).reduce((t, a) => t + (Number(a.miktar) || 0), 0);
  const adimTamam = (adim.atamalar || []).every((a) => a.tamamlandiMi) && tamamlanan >= Math.max(0, toplamAdet - oncekiHurda);
  let degisti = false;
  const ilerleme = kayit.prosesIlerleme.map((p, i) => {
    if (i === idx && adimTamam && !p.tamamlandiMi) { degisti = true; return { ...p, tamamlandiMi: true, tamamlanmaTarihi: bizim.tamamlanmaTarihi || new Date().toISOString() }; }
    const tamirAcik = (p.atamalar || []).some((a) => a.tamirKaynakAtamaId === atamaId && !a.tamamlandiMi);
    if (tamirAcik && p.tamamlandiMi) { degisti = true; return { ...p, tamamlandiMi: false, tamamlanmaTarihi: null }; }
    return p;
  });
  const tumuTamam = ilerleme.every((p) => p.tamamlandiMi);
  const asama = tumuTamam ? "Tamamlandı" : (degisti ? prosesAdi : kayit.asama);
  const stoga = tumuTamam || kayit.stogaEklendiMi;
  const tahakkukVar = !bolumTahakkuku || (kayit.bolumTahakkuklari || []).some((b) => b && b.atamaId === bolumTahakkuku.atamaId && b.proses === bolumTahakkuku.proses);
  if (!degisti && asama === kayit.asama && stoga === kayit.stogaEklendiMi && tahakkukVar) return kayit;
  return { ...kayit, prosesIlerleme: ilerleme, asama, stogaEklendiMi: stoga,
    ...(tahakkukVar ? {} : { bolumTahakkuklari: [...(kayit.bolumTahakkuklari || []), bolumTahakkuku] }) };
}
// TAMİR İŞİ GERİ ALINDIKTAN SONRA ADIM / EMİR DURUMU (G1, 7 Aralık): verilmiş ama teslim alınmamış tamir ataması "geri al" ile kaldırılınca
// (100 `uretimProsesVerGeriAl`) hedef adım, tamir eklenirken açıldığı (`tamamlandiMi:false`) hâlde kalıyordu; emrin başka işi kalmasa da
// hiç "Tamamlandı" olamıyordu. Adımın tamamlanması teslimdeki kuralla yeniden hesaplanır (bütün atamalar teslim alındı ve teslim alınan
// toplam ≥ önceki adımların hurdası düşülmüş hedef); bütün adımlar tamamsa emir "Tamamlandı" + üretim kapandı işareti. Stok ve işçilik
// yazılmaz: geri alınan tamir işi henüz hiçbir hareket üretmemişti.
function tamirGeriAlinincaDurum(kayit, adimIndex) {
  if (!kayit || !Array.isArray(kayit.prosesIlerleme) || !kayit.prosesIlerleme[adimIndex]) return kayit;
  const adim = kayit.prosesIlerleme[adimIndex];
  const atamalar = adim.atamalar || [];
  const toplamAdet = (kayit.bedenMiktarlari || []).reduce((t, bm) => t + (Number(bm.miktar) || 0), 0);
  const oncekiHurda = kayit.prosesIlerleme.slice(0, adimIndex).reduce((t, x) => t + (x.atamalar || [])
    .filter((a) => a.tamamlandiMi).reduce((t2, a) => t2 + ((atamaSonucu(a).hurda) || []).reduce((t3, h) => t3 + (h.miktar || 0), 0), 0), 0);
  const tamamlanan = atamalar.filter((a) => a.tamamlandiMi).reduce((t, a) => t + (Number(a.miktar) || 0), 0);
  const adimTamam = atamalar.length > 0 && atamalar.every((a) => a.tamamlandiMi) && tamamlanan >= Math.max(0, toplamAdet - oncekiHurda);
  if (!adimTamam || adim.tamamlandiMi) return kayit;
  const sonTeslim = atamalar.map((a) => a.tamamlanmaTarihi).filter(Boolean).sort().pop() || new Date().toISOString();
  const ilerleme = kayit.prosesIlerleme.map((p, i) => (i === adimIndex ? { ...p, tamamlandiMi: true, tamamlanmaTarihi: sonTeslim } : p));
  const emirTamam = ilerleme.every((p) => p.tamamlandiMi);
  return { ...kayit, prosesIlerleme: ilerleme, ...(emirTamam ? { asama: "Tamamlandı", stogaEklendiMi: true } : {}) };
}
// Sözü en çok `ms` bekler; dolarsa ZAMAN_DOLDU döner (söz sürer — yazma kuyrukta / yolda, kaydı bekleyen defterde).
const ZAMAN_DOLDU = "zaman-doldu";
// Onarım: kayıt incelemede (079 `uretimAnaSatiriniYenidenUygula`) — çağıranlar başarısızlık gibi sayar, onarım listesi bekler.
const ANA_SATIR_INCELEMEDE = "ana-satir-incelemede";
function sureliBekle(soz, ms) {
  return Promise.race([Promise.resolve(soz), new Promise((coz) => setTimeout(() => coz(ZAMAN_DOLDU), ms))]);
}
// SON TESLİM HATASI (v1.744.108 — kullanıcı: "barkod ekranında bütün başarısız teslimlerde yanlış başarı mesajı kaldırılsın"). Teslim fonksiyonu
// artık her yolda AÇIK sonuç döndürür: true (kaydedildi) | false (kaydedilmedi) — sunucu yolunda bu bir Promise'tir. Kaydedilmediğinde neden
// burada durur; atölye / barkod ekranı kendi günlüğüne bunu yazar ("teslim edildi" yalnız gerçek başarıda). Tek iş parçacığı: değer, false
// dönen çağrının hemen ardından okunur.
let sonTeslimHatasi = "";
// Son teslim EKSİK kaydedildi (v1.744.165): bir satır kalıcı retle incelemede, öteki kayıtlar gitti — "iş elinizde açık" DENMEZ.
let sonTeslimEksik = false;
// Son iş verme bildirimi (080 `useProsesVer`): barkod ekranı iş verilemeyince nedeni buradan yazar.
let sonVerIletisi = "";
// Aynı iş / teslim zaten gönderiliyorken gelen ikinci çağrının dönüşü (v1.744.141): "kaydedilmedi" DEĞİL — ilki sürüyor.
const ISLEM_SURUYOR = "suruyor";
// İş verildi ama BULUTA YAZILAMADI (v1.744.148): bellek ve ekran değişti (iş verilmiş görünür), yazma bekleyen kayıt defterinde, bağlantı
// düzelince yeniden gönderilir. "Kaydedildi" DEĞİL (barkod "alındı" yazmaz), ama "hiçbir şey olmadı" da değil: barkod ekranı miktar kutusunu
// temizler — yoksa aynı kutu değeriyle yapılan sonraki okutma, ekranda zaten verilmiş görünen işin üstüne bir kısmi iş daha verirdi
// (tam koşu, senaryo barkod-atolye: çevrimdışı ortamda kalan 20 yerine yine 12 alındı).
const YAZMA_BEKLIYOR = "yazma-bekliyor";
// Bekleyen kaydın ekrandaki tek cümlesi (v1.744.155 — kullanıcı: "Sonradan otomatik gönderilecek kayda 'KAYDEDİLMEDİ' deme; 'Cihazda
// bekliyor — yeniden okutmayın' göster"). Barkod ekranı, atölye ve bildirimler aynı metni kullanır.
const CIHAZDA_BEKLIYOR = "Cihazda bekliyor — yeniden okutmayın";

// ESKİ YOL + REÇETEYE BAĞLI TÜKETİM = SUNUCUDA ASLA TAMAMLANMAZ (v1.744.155, #400 açık bulgu — 169 §8.3, gerçek PG: ekran-eski-yol-bekleyen).
// Paket R ≥ 17 reçeteye bağlı tüketimi YALNIZ fiş defteri işleminde (`fis_kes`, `rct.fis_kes`) kabul eder; doğrudan stok yazması (eski yol,
// `stk_yaz`) KR091 ile reddedilir. Teslimden önce kural zaten sorulduğu için (`receteTuketimKuraliniTazele`: `rct_surum` okunamazsa teslim
// başlamaz) bulut kipinde bu ret KESİNDİR. Eski kod yine de önce yerelde uygulayıp ekrana "teslim edildi" yazıyor, üretim ve cari ayrı
// yazmalarla sunucuya gidiyor, stok KR091 ile "inceleme"ye düşüyordu: sunucuda atama + işçilik var, tüketim ve mamul girişi YOK.
// Şimdi bulut kipinde eski yol bu teslimi / ara prosesi hiç başlatmaz: hiçbir şey yazılmaz, ekran değişmez, neden söylenir. (Bulutsuz
// yerel kipte — sınama, kurulum öncesi — sunucu yok, eski yol bugünkü gibi çalışır.) Saf: yeni (eskide olmayan) hareketlerden biri reçete
// bağı taşıyor mu.
function receteBagliYeniHareketVarMi(eskiStok, yeniStok) {
  const eski = new Map((eskiStok || []).map((p) => [p.id, p]));
  return (yeniStok || []).some((p) => {
    const o = eski.get(p.id);
    if (o === p) return false;
    const vardi = new Set(((o && o.hareketler) || []).map((h) => h.id));
    // Bağ bellekte hareketin KENDİ alanlarında durur (055 `receteTuketimBagi` → 079 / 080); `ek`e yalnız tablo satırına çevrilirken
    // geçer (038 `stokV2ReceteBagi`). İkisi de sayılır: ilk sürüm yalnız `ek`e bakıyordu, kapı gerçek teslimde hiç tutmadı (ölçüldü).
    const bagli = (h) => (h.receteSatirId && h.receteUrunId) || (h.ek && h.ek.receteSatirId && h.ek.receteUrunId);
    return (p.hareketler || []).some((h) => h && !vardi.has(h.id) && bagli(h));
  });
}
function eskiYolReceteKapisi(eskiStok, yeniStok) {
  if (!supabaseAcikMi() || fisKesYolu() || !receteBagliYeniHareketVarMi(eskiStok, yeniStok)) return null;
  return "sunucu reçeteye bağlı tüketimi yalnız fiş defterinden kabul ediyor, bu cihaz ise fiş defterini kullanmıyor (sunucu ayarı "
    + "okunamadı ya da fiş defteri kurulu değil). Hiçbir şey yazılmadı; sayfayı yenileyip yeniden deneyin, sürerse yöneticinize bildirin.";
}

// ESKİ YOL YAZMA SONUCU → ÜÇ DURUM (v1.744.155 — kullanıcı: "Kesin ret ile bekleyen işlemi ayır"). `birlikteYaz` sonucu ve yazma listesi:
//   true                  — bütün tablolar buluta yazıldı;
//   YAZMA_BEKLIYOR        — yazılamayan HER tablo bekleyen yazma defterinde ve inceleme işaretsiz: bağlantı gelince kendiliğinden gider
//                           (yerel değişiklik ve fark belleği korunur — 040 `_yazmaDustu`, 025 bekleyen kayıt defteri);
//   { kesin: true, … }    — sunucu reddetti (sürüm çakışması, kalıcı kural reddi KRnnn) ya da kayıt deftere giremedi (toplu silme
//                           engeli, eksik yükleme kilidi, yerel depo hatası): kendiliğinden GİTMEYECEK. Ekran "KAYDEDİLMEDİ" der.
// Karar defterin kendisinden okunur: "bekliyor" demek yalnız kayıt gerçekten yeniden gönderilecekse doğrudur.
function eskiYolYazmaSonucu(r, yazmalar) {
  if (r && r.ok !== false) return true;
  const sonuclar = (r && r.sonuclar) || [];
  const kesinIndeks = sonuclar.findIndex((x) => x && (x.cakisma || x.kaliciRet));
  const kesinRet = kesinIndeks >= 0 ? sonuclar[kesinIndeks] : null;
  // `tablo` (v1.744.165): hangi tablonun reddettiği — çakışma iletisi "bu üretim" yerine gerçekte değişen kaydı söyler (stok kartı da olabilir).
  if (kesinRet) return { kesin: true, cakisma: !!kesinRet.cakisma, kismi: !!kesinRet.kismi, tablo: (yazmalar && yazmalar[kesinIndeks] && yazmalar[kesinIndeks].tablo) || null,
    hata: kesinRet.hata || (r && r.hata) || "" };
  const defter = typeof bekleyenYazmalariOku === "function" ? bekleyenYazmalariOku() : {};
  const hepsiDefterde = (yazmalar || []).every((y, i) => {
    const x = sonuclar[i];
    if (!x || x.ok !== false) return true;
    const k = defter[y.anahtar];
    return !!k && !k.inceleme;
  });
  return hepsiDefterde ? YAZMA_BEKLIYOR : { kesin: true, cakisma: false, hata: (r && r.hata) || "" };
}
// ÇAKIŞAN İŞLEM YERELDEN GERİ ALINIR (v1.744.165 — #400 bağımsız inceleme B1 / B2, 170). Sürüm çakışmasında zarfın HİÇBİR alt kaydı yazılmaz
// ve fark belleği geri alınır (040); ama ekrandaki hâl (stok, cari, üretim) işlemin uygulanmış hâlinde kalıyordu. O "gizli fark" bir sonraki
// yazmaya (başka bir işin teslimine) binip gidiyordu: ölçümde K1'in atama teslimi + işçiliği K3'ün yazmasıyla sunucuya gitti, stok hareketi
// gitmedi (170 §2 adım 6). Ekran da "iş elinizde açık" diyordu — doğru değildi. Şimdi kesin çakışmada bu işlemin değiştirdiği kayıtlar eski
// hâline döner — YALNIZ ekrandaki nesne hâlâ bu işlemin koyduğu nesneyse (arada başka bir değişiklik olduysa ona dokunulmaz). Kalıcı ret
// (KRnnn) için yapılmaz: orada öteki tablolar yazılmış olabilir, reddedilen satır incelemede yerel yedeğiyle durur (030).
// "Aynı nesne" içerikle anlaşılır (yazma biçimi: 035 şema satırı + alt satırlar) — durum ayarlayıcıları (ör. stok: numara, miktar türetme)
// nesneyi yeniden kurabilir, kimlik karşılaştırması yetmez.
function kayitImzasi(tablo, k) {
  const sema = TABLO_SEMA[tablo];
  if (!sema || !k) return null;
  try { return JSON.stringify([sema.satir(k), ...(sema.cocuklar || []).map((c) => c.cikar(k))]); } catch (e) { return null; }
}
function islemiYereldenGeriAl(ciftler) {
  (ciftler || []).forEach(({ tablo, set, eski, yeni }) => {
    if (typeof set !== "function" || eski === yeni) return;
    const eskiHarita = new Map((eski || []).filter(Boolean).map((k) => [k.id, k]));
    const yeniImza = new Map();
    (yeni || []).filter(Boolean).forEach((k) => {
      const e = eskiHarita.get(k.id);
      if (e === k) return;
      const im = kayitImzasi(tablo, k);
      if (im != null && im !== kayitImzasi(tablo, e)) yeniImza.set(k.id, im);   // bu işlemin değiştirdiği kayıt
    });
    if (!yeniImza.size) return;
    set((guncel) => {
      let degisti = false;
      const sonuc = [];
      (guncel || []).forEach((g) => {
        if (g && yeniImza.has(g.id) && kayitImzasi(tablo, g) === yeniImza.get(g.id)) {
          degisti = true;
          if (eskiHarita.has(g.id)) sonuc.push(eskiHarita.get(g.id));   // bu işlemin eklediği kayıt (eskide yok) çıkar
        } else sonuc.push(g);
      });
      return degisti ? sonuc : guncel;
    });
  });
}
const KAYIT_TABLO_ADI = { urunler: "stok kartı", cariler: "cari kartı", uretim: "üretim kaydı", siparisler: "sipariş" };
// SON İŞLEMİN KİMLİKLERİ (v1.744.165, 040 `islemKimlikleri`): teslim / iş verme sonucu döndükten sonra barkod ekranı (285) bu üretimin son
// işleminin kayıt kimliklerini buradan alır; sonucu yalnız bu kimliklere göre izler (ilgisiz defter / inceleme girdisi değiştirmez).
const _sonIslemKimlikleri = new Map();   // uretimId → kimlikler
function sonIslemKimlikleriniAl(uretimId) {
  const k = _sonIslemKimlikleri.get(uretimId) || null;
  _sonIslemKimlikleri.delete(uretimId);
  return k;
}
// FİŞ DEFTERİ BEKLETMESİ (v1.744.165, 170 B9 — iki cihaz sınaması I). Sunucu fiş defteri kurulu değilken (eski yol) fiş defteri girdisi
// 100 `setStok`'un topladığı yeni hareketlerden KENDİLİĞİNDEN kurulur ve `lst_yaz` ile hemen gönderilir — ana satır yazmasının sonucunu
// beklemeden. Ölçüm (155 ve 165 ilk derleme): B cihazı K1'i teslim etti; bayat A cihazı K1'i okutunca ana satır sürüm çakışmasıyla durdu,
// ama A'nın `K1-Kesim-Giriş` fiş defteri girdisi (B'nin girdisiyle AYNI kimlik) A'nın hiç yazılmamış hareket kimlikleriyle B'ninkinin
// üstüne yazıldı: sunucuda fiş belgesi gerçek hareketleri (B'ninkileri) değil, var olmayan hareketleri gösteriyordu. Yanıt kaybında (B1) da
// defter girdisi ana yazmanın sonucundan önce gidiyordu. Şimdi teslim / iş vermenin yeni hareketleri yazma sonucu gelene kadar defter
// toplamasında BEKLETİLİR: kesin çakışmada atılır (işlem yerelden de geri alınır), öteki her sonuçta (yazıldı, cihazda bekliyor, kısmi,
// kalıcı ret) deftere eskisi gibi yazılır. Kimlikle işler; 100'deki toplama ve yazma kuralı değişmez.
const _defterBekletilen = new Set();   // hareket kimlikleri
let _defterBekletmeDinleyici = null;   // 100 kurar: (atilanKimlikler:Set) → toplamadan çıkarır, defteri yeniden tetikler
function defterBekletmeDinleyicisiAyarla(f) { _defterBekletmeDinleyici = typeof f === "function" ? f : null; }
function defterBekletilenMi(id) { return _defterBekletilen.has(id); }
function defterBekletmeBaslat(idler) { (idler || []).forEach((id) => { if (id) _defterBekletilen.add(id); }); }
function defterBekletmeBitir(idler, deftereYaz) {
  const atilan = new Set();
  (idler || []).forEach((id) => { if (_defterBekletilen.delete(id) && !deftereYaz) atilan.add(id); });
  if (_defterBekletmeDinleyici) _defterBekletmeDinleyici(atilan);
}
// İşlem kimliklerinden (040 `islemKimlikleri`) yeni / değişen stok hareketi kimlikleri.
function islemHareketKimlikleri(kimlikler) { return (((kimlikler || {}).urunler || {}).cocuk || {}).stok_hareketleri || []; }
function useUretimTeslim(d) {
  const {
    stok, cariler, uretim, siparisler, tanimlar, showToast,
    setStok, setCariler, setUretim, aktifKullanici,
    stokRezervasyonlari, setSiparisler, setStokRezervasyonlari, setFisDefteri,
  } = d;
  const teslimSuruyorRef = useRef(new Set());
  const teslimKilidiRef = useRef(new Set());

// ÇAKIŞMADAN SONRA ANA SATIR (M): sunucudaki üretim kaydı (ana satır + atamalar) DOĞRUDAN okunur — ekranın bulut hâline geçmesi beklenmez
// (ilk sürüm onu bekliyordu; ölçümde 30 sn içinde gelmedi ve sunucu doğru olduğu hâlde "teslim eksik" dendi — 172 J fiş yolu). Teslimin
// etkisi sunucu kaydı üzerinde yeniden hesaplanır (`teslimAnaSatiriniUygula`): zaten uygulanmışsa (bizim PATCH'imiz işlenmiş, başkası
// üstüne yazmış) yazılacak bir şey yoktur; değilse ekran o kayıt için sunucu hâline + bu teslimin etkisine geçer, fark tabanı ve sürüm
// sunucu hâlinden kurulur ve yalnız ana satır farkı sürüm koşuluyla yazılır (arada yine biri yazarsa yine çakışır — ezme yok).
// Döner: true (sunucu tamam / yazıldı) · YAZMA_BEKLIYOR · false.
// `uygula` (Ç4 onarım listesi, 080 ara proses): teslim dışındaki bir kart etkisi — (sunucu kaydı) → hedef | kaydın kendisi | null.
const uretimAnaSatiriniYenidenUygula = useCallback(async ({ uretimId, prosesAdi, atamaId, bolumTahakkuku, uygula }) => {
  const etki = uygula || ((k) => teslimAnaSatiriniUygula(k, { prosesAdi, atamaId, bolumTahakkuku }));
  let bulut = null;
  try { bulut = await supabasedenOku({ yalniz: alaninTablolari("uretim"), resimsiz: true, surumYukleme: false }); } catch (e) { bulut = null; }
  const sunucuKaydi = ((bulut && bulut.uretim) || []).find((u) => u && u.id === uretimId);
  const surumSatiri = ((((bulut && bulut.__surumSatirlari) || {}).uretim) || []).find((r) => r && r.id === uretimId);
  if (!bulut || !Array.isArray(bulut.uretim)) return false;
  // UYGULANACAK ETKİ YOK (null, Ç4 onarım listesi): sunucu okundu ama kayıt yok (üretim silinmiş) ya da atama orada tamamlanmış değil
  // (teslim geri alınmış) / proses yok. Çağıranlar null'u false gibi sayar; onarım listesi girdiyi sessizce bırakır (yazılacak bir şey yok).
  if (!sunucuKaydi) return null;
  if (!surumSatiri) return false;
  const hedef = etki(sunucuKaydi);
  if (!hedef) return null;
  // İNCELEMEDEKİ KAYIT YAZILMAZ (Ç4 ölçümü, 1.744.176): açılıştaki yeniden gönderim sürüm çakışmasıyla bu kaydı incelemeye aldıysa (030
  // `incelemeEkle`, yerel hâlin yedeği kullanıcı bırakana dek silinmez) 040 yazma hazırlığı onu paketten AYIRIR — yazma "başarılı" döner ama
  // hiçbir şey gitmez (ilk ölçümde onarım sahte "tamamlandı" yazdı). Kullanıcı şeritte seçim yapana dek beklenir; onarım girdisi durur.
  if (hedef !== sunucuKaydi && typeof incelemedekiSatirlar === "function" && incelemedekiSatirlar("uretim").has(String(uretimId))) return ANA_SATIR_INCELEMEDE;
  // SUNUCU ZATEN DOĞRU (bağımsız inceleme 4): çakışma tablo düzeyinde bildirilir — üretim yazmasının farkındaki BAŞKA bir bayat kayıt
  // çakışmış, bizim ana satırımız işlenmiş olabilir. Teslimin etkisi sunucu kaydında zaten varsa yazılacak bir şey yoktur: başarı.
  if (hedef === sunucuKaydi) return true;
  let soz = null;
  await new Promise((coz) => setUretim((onceki) => {
    const eski = (onceki || []).find((u) => u.id === uretimId);
    fisKesTabaniKur("uretim", eski ? [eski] : [], [sunucuKaydi]);
    kayitSurumunuYukle("uretim", uretimId, surumSatiri.surum);
    const n = (onceki || []).map((u) => (u.id === uretimId ? hedef : u));
    if (!soz) { soz = tabloYaz("uretim:siparisler", "uretim", n); yazimiIzle(soz, "Üretim", n); }
    coz();
    return n;
  }));
  if (!soz) return false;
  const r = await sureliBekle(soz, 20000);
  // BAŞARI SUNUCUDAN DOĞRULANIR (Ç4): yazmanın "tamam" demesi kaydın gittiği anlamına gelmeyebilir (paketten ayrılan satır). Kayıt yeniden
  // okunur; teslimin etkisi orada yoksa başarı denmez (girdi kalır, sonraki tur).
  if (r && r !== ZAMAN_DOLDU && r.ok !== false) {
    let b3 = null;
    try { b3 = await supabasedenOku({ yalniz: alaninTablolari("uretim"), resimsiz: true, surumYukleme: false }); } catch (e) { b3 = null; }
    const k3 = ((b3 && b3.uretim) || []).find((u) => u && u.id === uretimId);
    return !!(k3 && etki(k3) === k3);
  }
  if (r === ZAMAN_DOLDU || eskiYolYazmaSonucu({ ok: false, sonuclar: [r] }, [{ anahtar: "uretim:siparisler", tablo: "uretim" }]) === YAZMA_BEKLIYOR) return YAZMA_BEKLIYOR;
  // Yine çakıştı: başka bir kayıt yüzünden olabilir (yukarıda) — sunucu bir kez daha okunur, bizim kaydımız doğruysa başarı.
  if (r && r.cakisma) {
    let b2 = null;
    try { b2 = await supabasedenOku({ yalniz: alaninTablolari("uretim"), resimsiz: true, surumYukleme: false }); } catch (e) { b2 = null; }
    const k2 = ((b2 && b2.uretim) || []).find((u) => u && u.id === uretimId);
    if (k2 && etki(k2) === k2) return true;
  }
  return false;
}, [setUretim]);

// AÇILIŞTA / DAKİKADA BİR ANA SATIR ONARIMI (v1.744.172, Ç4 — 025 `anaSatirOnarimEkle`). Liste boşsa hiçbir şey yapılmaz (ağ yok).
// Doluysa ve üretim tablosunun BEKLEYEN yazması kalmamışsa (kayıt defteri, uçuş işareti, tablo düzeyi defter — önce açılıştaki yeniden
// gönderim sonuçlansın; o başarılıysa etki zaten sunucudadır) her girdi için `uretimAnaSatiriniYenidenUygula`: sunucu kaydı okunur;
//   etki zaten var                 → girdi silinir (yazma yok);
//   etki yok                       → sunucunun GÜNCEL hâli + teslimin etkisi, sürüm koşuluyla yazılır (başka cihazın değişikliği korunur);
//   yazma bekliyor / yine çakıştı  → girdi kalır, sonraki tur;
//   kayıt ekranda yok              → tur atlanır (yükleme bitmemiş: setUretim kaydı listeye koyamaz, yazma onu SİLİNMİŞ sayardı).
// On başarısız turdan sonra girdi bırakılır: günlüğe ve ekrana "teslim eksik" yazılır (sessiz kalmaz; kullanıcı kartı kontrol eder).
const uretimRef = useRef(uretim);
uretimRef.current = uretim;
const onarimSuruyorRef = useRef(false);
useEffect(() => {
  const tur = async () => {
    if (onarimSuruyorRef.current) return;
    const liste = anaSatirOnarimlariOku();
    if (!liste.length || !supabaseAcikMi() || !fisKesYolu()) return;
    if (bekleyenKayitlariOku().uretim || ucustakiTablolar().uretim || bekleyenYazmalariOku()["uretim:siparisler"]) return;
    onarimSuruyorRef.current = true;
    try {
      for (const g of liste) {
        if (!(uretimRef.current || []).some((u) => u && u.id === g.uretimId)) continue;
        let o = false;
        try {
          o = await uretimAnaSatiriniYenidenUygula(g.tur === "ara"
            ? { uretimId: g.uretimId, uygula: (k) => araProsesAnaSatiriniUygula(k, g) }
            : { uretimId: g.uretimId, prosesAdi: g.prosesAdi, atamaId: g.atamaId, bolumTahakkuku: g.bolumTahakkuku || undefined });
        }
        catch (e) { o = false; }
        if (o === ANA_SATIR_INCELEMEDE) continue;   // kullanıcı şeritte seçince ("Yerel hâli bırak" / "Yeniden dene") sonraki tur
        if (o === null) {
          anaSatirOnarimSil(g.uretimId, g.atamaId);
          gunlukYaz(`Üretim teslimi: kart onarımı bırakıldı — sunucuda kayıt ya da tamamlanmış atama yok (${g.siparisNo || g.uretimId}, ${g.fisNo || ""})`, "uretim", { uretimId: g.uretimId, atamaId: g.atamaId, fisNo: g.fisNo });
        } else if (o === true) {
          anaSatirOnarimSil(g.uretimId, g.atamaId);
          gunlukYaz(`Üretim teslimi: kart durumu tamamlandı (${g.siparisNo || g.uretimId}, ${g.fisNo || ""})`, "uretim", { uretimId: g.uretimId, atamaId: g.atamaId, fisNo: g.fisNo });
        } else if (o !== YAZMA_BEKLIYOR) {
          if ((g.deneme || 0) + 1 >= 10) {
            anaSatirOnarimSil(g.uretimId, g.atamaId);
            gunlukYaz(`Üretim teslimi eksik (${g.siparisNo || g.uretimId}, ${g.fisNo || ""}): kart durumu 10 denemede yazılamadı`, "uretim", { uretimId: g.uretimId, atamaId: g.atamaId, fisNo: g.fisNo });
            showToast(`Teslim eksik — ${g.siparisNo || ""} · fiş ${g.fisNo || ""} kesildi ama üretim kartının durumu güncellenemedi. Kartta adım durumunu kontrol edin — yeniden okutmayın.`);
          } else anaSatirOnarimDenemeArtir(g.uretimId, g.atamaId);
        }
      }
    } finally { onarimSuruyorRef.current = false; }
  };
  const ilk = setTimeout(tur, 8000);
  const dongu = setInterval(tur, 60000);
  return () => { clearTimeout(ilk); clearInterval(dongu); };
}, [uretimAnaSatiriniYenidenUygula, showToast]);

// SUNUCUNUN REZERVASYON SATIRLARI EKRANA (1.744.238, 178): `fis_kes_rez` / `fis_iptal_rez` / `rez_tuketim_tamamla` yanıtındaki güncel
// satırlar listeye işlenir, sürüm ve fark tabanı kurulur — yazma katmanı bunları yeniden göndermez (sunucu `tuketilen`in tek yazarı; REST
// yazması zaten yok sayılır). `istek`: teslimin açılış defteri girdisi (varsa) silinir.
const rezSunucuSatirlariniUygula = useCallback((satirlar, istek) => {
  if (istek) rezTuketimOnarimSil(istek);
  if (!Array.isArray(satirlar) || satirlar.length === 0) return;
  setStokRezervasyonlari((onceki) => {
    const guncel = rezSunucuSatirlariniBirlestir(onceki, satirlar);
    rezSunucuTabaniniKur(guncel, satirlar);
    return guncel;
  });
}, [setStokRezervasyonlari]);

// AÇILIŞTA / DAKİKADA BİR REZERVASYON TÜKETİMİ ÇÖZÜMLEMESİ (Z3 — 025 `rezTuketimOnarimEkle`). Liste boşsa ağ yok. Rezervasyon tablosunun
// bekleyen yazması varken beklenir (önce o sonuçlansın). Her girdi için fiş istek kimliğiyle sorulur:
//   fiş var (iptal değil)        → fark GÜNCEL rezervasyon listesine uygulanır (tekrar güvenli), yazılır, girdi silinir;
//   fiş var ama iptal            → girdi silinir (teslim geri alındı; rezervasyonu plan geri alma / iptal kendi yolundan düzenler);
//   fiş yok                      → fiş hiç yazılmadı: girdi 5 dakikadan eskiyse silinir (yolda olabilecek isteğe süre tanınır);
//   okunamadı / emir ekranda yok → girdi kalır, sonraki tur (yükleme bitmemiş olabilir — boş listeye fark uygulanmaz).
const stokRezRef = useRef(stokRezervasyonlari);
stokRezRef.current = stokRezervasyonlari;
const rezCozumSuruyorRef = useRef(false);
useEffect(() => {
  const tur = async () => {
    if (rezCozumSuruyorRef.current) return;
    const liste = rezTuketimOnarimlariOku();
    if (!liste.length || !supabaseAcikMi() || !fisKesYolu()) return;
    if (bekleyenKayitlariOku().stok_rezervasyonlari || ucustakiTablolar().stok_rezervasyonlari || bekleyenYazmalariOku()["stokrez:data"]) return;
    rezCozumSuruyorRef.current = true;
    try {
      for (const g of liste) {
        let fisler = null;
        try { fisler = await supabaseIstek(`stk_fis?istek=eq.${encodeURIComponent(g.istek)}&select=id,iptal`); } catch (e) { fisler = null; }
        if (!Array.isArray(fisler)) continue;
        if (fisler.length === 0) {
          if (Date.now() - (g.zaman || 0) > 5 * 60000) {
            rezTuketimOnarimSil(g.istek);
            gunlukYaz(`Üretim teslimi: fiş sunucuda yok — rezervasyon tüketimi uygulanmadı (${g.siparisNo || g.uretimId})`, "uretim", { uretimId: g.uretimId });
          }
          continue;
        }
        const fisNo = fisler.map((f) => f.id).join(", ");
        if (fisler.every((f) => f.iptal)) { rezTuketimOnarimSil(g.istek); continue; }
        if (!(uretimRef.current || []).some((u) => u && u.id === g.uretimId)) continue;
        if (!(stokRezRef.current || []).some((x) => g.fark.some((f) => f.id === x.id))) {
          // Emir ekranda ama rezervasyonlarından hiçbiri yok: bu arada silinmiş (plan geri alma) — uygulanacak kayıt yok.
          rezTuketimOnarimSil(g.istek);
          gunlukYaz(`Üretim teslimi: rezervasyon kaydı bulunamadı — tüketim uygulanmadı (${g.siparisNo || g.uretimId}, ${fisNo})`, "uretim", { uretimId: g.uretimId, fisNo });
          continue;
        }
        // 178 VARSA: tuketilen'in tek yazarı sunucu — fark `rez_tuketim_tamamla` ile fişin satırlarına karşı doğrulanıp AYNI kuralla
        // sunucuda uygulanır (REST yazması yok sayılırdı). 1.744.247: oturumun son bildiğine bakılmaz, HER turda denenir (078 PAKET DEĞİŞİMİ);
        // işlev yoksa (null) 1.744.229 yolu (aşağıda).
        {
          let t = null, hata = false;
          try { t = await rezTuketimTamamlaGonder(g.istek, g.fark, g.rezFisler); }
          catch (e) {
            hata = true;
            gunlukYaz(`Üretim teslimi: rezervasyon tüketimi tamamlanamadı (${g.siparisNo || g.uretimId}, ${fisNo}): ${String((e && e.message) || e).slice(0, 160)}`, "uretim", { uretimId: g.uretimId, fisNo });
            if (e && e.kaliciRet) rezTuketimOnarimSil(g.istek);   // sunucu kuralı reddetti (KR146–149): yeniden denemek sonucu değiştirmez
          }
          if (hata) continue;   // ağ / geçici hata: girdi kalır, sonraki tur
          if (t) {
            rezSunucuSatirlariniUygula(t.rez, g.istek);
            gunlukYaz(`Üretim teslimi: rezervasyon tüketimi sunucuda ${t.zatenUygulandi ? "zaten uygulanmış" : "tamamlandı"} (${g.siparisNo || g.uretimId}, ${fisNo})`, "uretim", { uretimId: g.uretimId, fisNo });
            continue;
          }
        }
        setStokRezervasyonlari((onceki) => {
          const guncel = rezTuketimFarkiniUygula(onceki, g.fark);
          // 1.744.247: girdi yazma sunucuya ULAŞINCA ve ETKİLİ olunca silinir (078 `rezYazmasiEtkiliMi`): bekleyen deftere düşerse ya da 178
          // koruması yok saydıysa (yerel liste zaten "sonra"da olsa bile) kalır; sonraki tur — 178 görünür olunca sunucuda tamamlanır.
          if (guncel !== onceki) yazimiIzle(tabloYaz("stokrez:data", "stok_rezervasyonlari", guncel), "Stok rezervasyonları", guncel)
            .then(async (s) => { if (s && s.ok !== false && await rezYazmasiEtkiliMi(g.fark)) rezTuketimOnarimSil(g.istek); });
          else rezYazmasiEtkiliMi(g.fark).then((e) => { if (e) rezTuketimOnarimSil(g.istek); });
          return guncel;
        });
        gunlukYaz(`Üretim teslimi: rezervasyon tüketimi tamamlandı (${g.siparisNo || g.uretimId}, ${fisNo})`, "uretim", { uretimId: g.uretimId, fisNo });
      }
    } finally { rezCozumSuruyorRef.current = false; }
  };
  const ilk = setTimeout(tur, 9000);
  const dongu = setInterval(tur, 60000);
  return () => { clearTimeout(ilk); clearInterval(dongu); };
}, [setStokRezervasyonlari, rezSunucuSatirlariniUygula]);

// ÜRETİM TESLİMİ — SUNUCU YOLU (v1.733.0, tek fiş defteri). Önce sunucu (`fis_kes`: fiş + stok + cari satırları + atamalar +
// sipariş kalemleri tek işlemde), sonra ekran. Sunucu yazamazsa HİÇBİR ŞEY değişmez: kullanıcı "kaydedilemedi" görür, iş ustada
// açık kalır, yeniden teslim alınabilir. Üretimin ana satırı (aşama, adım tamamlandı, bölüm tahakkuku) ve stok rezervasyonları
// sonra bugünkü yoldan (fiş satırı değiller; düşerse bekleyen defter yeniden gönderir).
const uretimTeslimSunucuyaKes = useCallback(async ({ hazirlik, siparis, atamaId, nextUretim, stokRezervasyonuYaz, rezFarki, bolumMesaji, mesaj, prosesAdi, bolumTahakkuku }) => {
  const { yuk, etkStok, etkCari, etkUretim, etkSiparis, stokHareketleri, cariHareketleri } = hazirlik;
  // Sonucu belirsiz kalmış aynı teslim yeniden deneniyorsa aynı işlem kimliği (078 `fisIstegiYenidenKullan`) — onarım defterine yazılmadan ÖNCE.
  fisIstegiYenidenKullan(yuk);
  teslimSuruyorRef.current.add(atamaId);
  let r;
  // KUTUSUZ EMRİN KUTU ADIMI (v1.744.104): sunucu Paket R 16'dan eskiyse kutusuzu tanımaz, kutu tüketimi bekleyip reddeder — gönderilmeden
  // açık nedenle durulur (iş ustada açık kalır).
  const _adim = ((yuk && yuk.fis && yuk.fis.ek) || {}).proses || "";
  const _urun = uretimUrunu(siparis, stok);
  if (_urun && (_urun.recete || []).some((x) => (x.proses || "") === _adim && !x.kullanilmaz && ambalajKutusuzSatirMi(x, siparis, stok)
      && receteSatiriMamulRenginde(x, _urun.id, siparis.renk, siparis.renkId)) && !(await kutusuzSunucudaTanimliMi())) {
    sonTeslimHatasi = "Teslim kaydedilmedi — bu emir \"Kutusuz\" ama sunucu bu seçimi henüz tanımıyor (Paket R sürüm 16 gerekli). Üretim kartında kutu rengini seçin ya da sunucu güncellenince yeniden deneyin.";
    showToast(sonTeslimHatasi);
    return false;
  }
  // REZERVASYON TÜKETİMİ (1.744.238, 178): fark fişle AYNI sunucu işleminde gider (078 `fisKesGonder` → `fis_kes_rez`); yanıt kaybolup tarayıcı
  // kapansa da sunucu tam — başka cihaz doğru rezervasyonu görür. Defter (Z3, 025 `rezTuketimOnarimEkle`) yalnız sunucuda 178 olduğu henüz
  // BİLİNMİYORSA ya da YOKSA tutulur (1.744.229 yolu: fiş yanıtından sonra ayrı yazma; açılıştaki tur tamamlar).
  // 1.744.247: defter HER ZAMAN tutulur (oturumun "178 var" bilgisi bayat olabilir — 178 geri alınmış olabilir); sunucu farkı aynı işlemde
  // uygularsa yanıtla silinir (`rezSunucuSatirlariniUygula`).
  if (rezFarki && rezFarki.length) rezTuketimOnarimEkle({ istek: yuk.istek, fark: rezFarki, uretimId: siparis.id, siparisNo: siparis.siparisNo });
  try {
    r = await fisKesGonder(yuk, { rez: rezFarki });
  } catch (e) {
  // B1 (1.744.265): metin 078 `fisKayitHataMetni` — sunucu reddi "hiçbir değişiklik yapılmadı"; yanıtsız istek işlem kimliğiyle doğrulanır, sonuç
  // belirsizse "Sonuç doğrulanamadı; yeniden kayıt girmeyin", ulaşmadıysa "kaydedilmedi (doğrulandı)".
    sonTeslimHatasi = fisKayitHataMetni("Teslim", e);
    showToast(sonTeslimHatasi);
    gunlukYaz(`Üretim teslimi kaydedilemedi (${siparis.siparisNo}): ${String((e && e.message) || e).slice(0, 200)}`, "uretim", { uretimId: siparis.id, atamaId });
    return false;
  } finally {
    teslimSuruyorRef.current.delete(atamaId);
  }
  const no = r.fisNo;
  const uretimYeni = (nextUretim || []).filter((u) => u.id === siparis.id);
  const { uretimYazmasi } = uretimFisleriniUygula({ setStok, setCariler, setUretim, setSiparisler, setFisDefteri }, {
    etkStok, etkCari, etkUretim, etkSiparis, doldur: (x) => fisYerTutucuDoldur(x, no),
    uretimYeni,
    kayitlar: [sunucuFisKaydi(yuk, no, stokHareketleri, cariHareketleri)],
  });
  if (r.rezSunucu) rezSunucuSatirlariniUygula(r.rez, yuk.istek);
  else if (rezFarki && rezFarki.length) {
    // FİŞ 178'SİZ YOLDAN KESİLDİ (o an `fis_kes_rez` yoktu): fark önce sunucuya (078 `rezTuketimTamamlaGonder`) — 178 arada kurulduysa orada
    // doğrulanıp uygulanır; işlev yoksa REST yazması. Başka hata: defter girdisi kalır, açılış / dakikalık tur tamamlar.
    let t = null, hata = null;
    try { t = await rezTuketimTamamlaGonder(yuk.istek, rezFarki); } catch (e) { hata = e; }
    // AĞ / GEÇİCİ HATA DA REST YOLUNA GİDER (1.744.247, tam koşu `ara-proses`): eskiden yalnız defter girdisi kalıyordu — yerel liste farkı hiç
    // almıyor (ekranda ihtiyaç bayat), 178 yoksa da sonraki tur yerel liste "sonra"ya geçmeden REST yazmazdı. Şimdi 1.744.229'daki gibi:
    // yerel liste güncellenir, yazma bekleyen deftere girer; girdi yazma ETKİLİ olana dek kalır. 178 kuruluysa REST yok sayılır, tur
    // `rez_tuketim_tamamla`yı yeniden dener (sunucu zaten "sonra"da olan satırı atlar → çift tüketim yok).
    if (t) rezSunucuSatirlariniUygula(t.rez, yuk.istek);
    else {
      if (hata) gunlukYaz(`Üretim teslimi: rezervasyon tüketimi sunucuda tamamlanamadı, ayrı yazmayla gidiyor (${siparis.siparisNo}, ${r.fisNo}): ${String((hata && hata.message) || hata).slice(0, 160)}`, "uretim", { uretimId: siparis.id, fisNo: r.fisNo });
      stokRezervasyonuYaz(yuk.istek);
    }
  } else stokRezervasyonuYaz(yuk.istek);
  gunlukYaz(`Üretim teslimi: ${siparis.siparisNo} → ${no}`, "uretim", { uretimId: siparis.id, atamaId, fisNo: no });
  // KART ETKİSİ KALICI (Ç4, 025 `anaSatirOnarimEkle`): ana satır yazması yoldayken sayfa kapanır ve arada başka cihaz kartı değiştirirse
  // açılıştaki yeniden gönderim çakışır; teslimin kart etkisi bu listeden sunucunun güncel kaydı üzerine yeniden uygulanır (aşağıda efekt).
  anaSatirOnarimEkle({ uretimId: siparis.id, prosesAdi, atamaId, bolumTahakkuku: bolumTahakkuku || null, fisNo: no, siparisNo: siparis.siparisNo });
  // ÜRETİM DURUMU BEKLENİR (v1.744.172, M — yukarıda `teslimAnaSatiriniUygula`). Eskiden fiş kesilince hemen "teslim edildi" deniyordu; ana
  // satır yazması sonra düşse de (ölçüldü: yanıt kaybı + kapanış → sunucuda atama tamam, üretim "Kesim / adım açık") başarı gösterilmişti.
  //   başarı                    → "teslim edildi";
  //   ağ / süre doldu           → ana satır bekleyen defterde (040 ön kaydı, D1): bağlantı gelince — sayfa kapanıp açılsa da — kendiliğinden
  //                               gider. "Cihazda bekliyor — yeniden okutmayın" (fiş kesildi, yeniden okutmak ikinci fiş açmaz ama gereksiz);
  //   gerçek sürüm çakışması    → ekran bulut hâline geçince teslimin etkisi güncel kayıt üzerinde yeniden uygulanır ve yazılır; olmazsa
  //                               "teslim eksik" (kaydedildi denmez), neden söylenir.
  const ilk = await sureliBekle(uretimYazmasi, 20000);
  const basari = () => { anaSatirOnarimSil(siparis.id, atamaId); if (bolumMesaji) showToast(bolumMesaji); showToast(`${no} · ${mesaj}`); return true; };
  if (ilk && ilk !== ZAMAN_DOLDU && ilk.ok !== false) return basari();
  if (ilk === ZAMAN_DOLDU) {
    // SÜRE DOLDU, YAZMA HÂLÂ YOLDA (bağımsız inceleme 4): sonucu bilinmiyor. "Kendiliğinden gönderilecek" denemez — sonradan gerçek çakışma
    // çıkarsa o kendiliğinden yeniden gönderilmez. Sonuç gelince değerlendirilir: çakışmada onarım denenir, olmazsa "teslim eksik"
    // bildirilir ve günlüğe yazılır (sessiz kalmaz).
    sonTeslimHatasi = `${CIHAZDA_BEKLIYOR}. Fiş ${no} kesildi (stok, atama ve işçilik sunucuda); üretim kartının durumu gönderiliyor, yanıt henüz gelmedi — sonuç gelince bildirilecek.`;
    gunlukYaz(`Üretim teslimi: ana satır yanıtı bekleniyor (${siparis.siparisNo}, ${no})`, "uretim", { uretimId: siparis.id, atamaId, fisNo: no });
    showToast(`${siparis.siparisNo} · ${sonTeslimHatasi}`);
    Promise.resolve(uretimYazmasi).then(async (son) => {
      if (son && son.ok !== false) { anaSatirOnarimSil(siparis.id, atamaId); return; }
      if (eskiYolYazmaSonucu({ ok: false, sonuclar: [son] }, [{ anahtar: "uretim:siparisler", tablo: "uretim" }]) === YAZMA_BEKLIYOR) return;   // bekleyen defter gönderecek
      const o = son && son.cakisma ? await uretimAnaSatiriniYenidenUygula({ uretimId: siparis.id, prosesAdi, atamaId, bolumTahakkuku }) : false;
      if (o === true) { anaSatirOnarimSil(siparis.id, atamaId); return; }
      if (o === YAZMA_BEKLIYOR) return;
      gunlukYaz(`Üretim teslimi eksik (${siparis.siparisNo}, ${no}): ana satır yazılamadı (gecikmiş sonuç)`, "uretim", { uretimId: siparis.id, atamaId, fisNo: no, hata: String((son && son.hata) || "") });
      showToast(`Teslim eksik — ${siparis.siparisNo} · fiş ${no} kesildi ama üretim kartının durumu güncellenemedi. Kartta adım durumunu kontrol edin — yeniden okutmayın.`);
    }, () => {});
    return YAZMA_BEKLIYOR;
  }
  if (eskiYolYazmaSonucu({ ok: false, sonuclar: [ilk] }, [{ anahtar: "uretim:siparisler", tablo: "uretim" }]) === YAZMA_BEKLIYOR) {
    sonTeslimHatasi = `${CIHAZDA_BEKLIYOR}. Fiş ${no} kesildi (stok, atama ve işçilik sunucuda); üretim kartının durumu bu cihazda bekliyor, bağlantı gelince kendiliğinden gönderilecek.`;
    gunlukYaz(`Üretim teslimi: ana satır cihazda bekliyor (${siparis.siparisNo}, ${no})`, "uretim", { uretimId: siparis.id, atamaId, fisNo: no });
    showToast(`${siparis.siparisNo} · ${sonTeslimHatasi}`);
    return YAZMA_BEKLIYOR;
  }
  let onarim = null;
  if (ilk && ilk.cakisma) onarim = await uretimAnaSatiriniYenidenUygula({ uretimId: siparis.id, prosesAdi, atamaId, bolumTahakkuku });
  if (onarim === true) {
    gunlukYaz(`Üretim teslimi: ana satır başka cihazın değişikliği üzerine yeniden uygulandı (${siparis.siparisNo}, ${no})`, "uretim", { uretimId: siparis.id, atamaId, fisNo: no });
    return basari();
  }
  if (onarim === YAZMA_BEKLIYOR) {
    sonTeslimHatasi = `${CIHAZDA_BEKLIYOR}. Fiş ${no} kesildi; üretim kartının durumu bu cihazda bekliyor, bağlantı gelince kendiliğinden gönderilecek.`;
    showToast(`${siparis.siparisNo} · ${sonTeslimHatasi}`);
    return YAZMA_BEKLIYOR;
  }
  sonTeslimEksik = true;
  sonTeslimHatasi = `fiş ${no} kesildi (stok, atama ve işçilik sunucuda kayıtlı) ama üretim kartının durumu güncellenemedi (${ilk && ilk.cakisma
    ? "kart aynı anda başka bir cihazda değişti" : String((ilk && ilk.hata) || "bilinmeyen hata").slice(0, 160)}). Teslim EKSİK: kartta adım durumunu kontrol edin — yeniden okutmayın.`;
  gunlukYaz(`Üretim teslimi eksik (${siparis.siparisNo}, ${no}): ana satır yazılamadı`, "uretim", { uretimId: siparis.id, atamaId, fisNo: no, hata: String((ilk && ilk.hata) || "") });
  showToast(`Teslim eksik — ${sonTeslimHatasi}`);
  return false;
}, [showToast, stok, setStok, setCariler, setUretim, setSiparisler, setFisDefteri, uretimAnaSatiriniYenidenUygula, rezSunucuSatirlariniUygula]);


const uretimProsesAtamaTeslimAl = useCallback((uretimId, prosesAdi, atamaId, sonuc) => {
  const sunucuYolu = fisKesYolu();
  // Kaydedilmedi: neden saklanır (atölye / barkod günlüğü için), istenirse bildirim de verilir. Dönüş HER ZAMAN false.
  const olmadi = (neden, bildir) => { sonTeslimHatasi = neden; if (bildir) showToast(neden); return false; };
  sonTeslimHatasi = "";
  // ÇİFT BASIŞ (sunucu yolu): yanıt gelene kadar ekran eski hâlde; aynı atamaya ikinci basış ikinci fiş kesmesin.
  if (teslimSuruyorRef.current.has(atamaId)) return olmadi("Bu teslim zaten gönderiliyor — yanıt bekleniyor");
  const siparis = uretim.find((o) => o.id === uretimId);
  if (!siparis || !siparis.prosesIlerleme) return olmadi("Üretim bulunamadı");
  const adimIndex = siparis.prosesIlerleme.findIndex((p) => p.proses === prosesAdi);
  if (adimIndex === -1) return olmadi(`"${prosesAdi}" adımı bulunamadı`);
  const adim = siparis.prosesIlerleme[adimIndex];
  const atama = (adim.atamalar || []).find((a) => a.id === atamaId);
  if (!atama || atama.tamamlandiMi) return olmadi("Bu iş zaten teslim alınmış ya da bulunamadı");
  // KUTU SEÇİMİ MERKEZDE (v1.744.108): hangi ekrandan gelirse gelsin (üretim kartı, atölye, barkodlu atölye) kutunun düştüğü adımda emirde
  // seçim yoksa hiçbir şey hazırlanmaz / gönderilmez. Sunucu (Paket R 17) da KR099 ile reddeder; burada durmak açık iletiyi ekranda verir.
  const _kutuEksik = teslimKutuSecimiEksik(siparis, prosesAdi, atama, stok);
  if (_kutuEksik) return olmadi(teslimKutuEksikIletisi(siparis, prosesAdi, _kutuEksik), true);

  // ---- TESLİM SONUCU ----
  // Verilmemişse tamamı sağlam sayılır (eski davranış, geriye dönük uyum).
  const atamaSonuc = sonuc || { saglam: { ...(atama.bedenMiktarlari || {}) }, tamir: [], hurda: [] };
  const saglamHarita = atamaSonuc.saglam || {};
  const tamirListesi = atamaSonuc.tamir || [];
  const hurdaListesi = atamaSonuc.hurda || [];
  const iadeListesi = atamaSonuc.iadeler || [];
  // EK ALINAN HAMMADDE (20 Eylül): iş sırasında depodan fazladan alınan malzeme. İadenin
  // tersi — stoktan ÇIKAR ve kendi fişini alır (`-EkMalzeme`). Tüketimi doğrudan artırmak
  // yerine ayrı hareket: "ne verildi, ne ek alındı, ne geri geldi" üçü de kayıtta kalsın;
  // birim tüketim hesabı ancak böyle doğru çıkar.
  const ekAlinanListesi = atamaSonuc.ekAlinanlar || [];
  const hurdaAdet = hurdaListesi.reduce((t, h) => t + (h.miktar || 0), 0);
  const tamirAdet = tamirListesi.reduce((t, h) => t + (h.miktar || 0), 0);

  // Üçünün toplamı verilen miktara eşit olmalı — tutmuyorsa kayıt yapılmaz. Aksi halde çiftler
  // sessizce kaybolur ya da yoktan var olur.
  const sonucToplam = bedenToplami(saglamHarita) + tamirAdet + hurdaAdet;
  // KISMİ TESLİM: toplam verilenden AZ olabilir; FAZLA olamaz.
  if (sonucToplam - atama.miktar > 0.001) {
    return olmadi(`Teslim edilen ${sonucToplam}, verilen ${atama.miktar} — fazla olamaz`, true);
  }
  if (sonucToplam <= 0) return olmadi("Teslim edilecek adet yok");

  // Beden bazında teslim edilen miktar. Hammadde tüketimi ve ücret buna göre hesaplanır —
  // verilene göre hesaplamak, teslim edilmemiş çiftin malzemesini düşmek olurdu.
  const teslimBedenleri = {};
  Object.entries(saglamHarita).forEach(([b, m]) => { teslimBedenleri[b] = (teslimBedenleri[b] || 0) + m; });
  tamirListesi.forEach((t) => { teslimBedenleri[t.beden] = (teslimBedenleri[t.beden] || 0) + t.miktar; });
  hurdaListesi.forEach((h) => { teslimBedenleri[h.beden] = (teslimBedenleri[h.beden] || 0) + h.miktar; });

  const kismiMi = atama.miktar - sonucToplam > 0.001;
  const kalanBedenleri = {};
  Object.entries(atama.bedenMiktarlari || {}).forEach(([b, m]) => {
    const kalan = stokYuvarla(m - (teslimBedenleri[b] || 0));
    if (kalan > 0) kalanBedenleri[b] = kalan;
  });

  // NOT: Burada "önceki tüm adımlar tamamlanmalı" gibi katı bir kontrol YOK — bu atama zaten
  // uretimProsesVer sırasında, önceki adımdan akan (kısmen teslim alınmış) miktarla sınırlı olarak
  // OLUŞTURULMUŞTU. Yani bu atamanın var olması, zaten önceki adımdan yeterli miktarın aktığının
  // kanıtıdır — burada AYRICA "tüm önceki prosesler tamamlandı mı" diye sormak, kısmi akışı
  // engelleyip bu adımın hiç teslim alınamamasına yol açardı (bu adım henüz gerçekten teslim
  // alınabilir durumdayken bile).

  const urun = uretimUrunu(siparis, stok);
  const toplamAdet = siparis.bedenMiktarlari.reduce((s, bm) => s + bm.miktar, 0);
  // Tüketim TESLİM EDİLEN miktara göre: ustanın elinde duran çiftin malzemesi düşülmez.
  const atamaBedenMiktarlari = teslimBedenleri;
  // Fiş numarası, kullanıcıya görünen cari hareket/ekstre kayıtlarında da kullanıldığı için, atamanın
  // ham teknik id'si (uid("atama") ile üretilen rastgele karakter dizisi) yerine bu prosesteki KAÇINCI
  // atama olduğunu gösteren sade bir sıra numarası kullanılır — tek atama varsa hiç eklenmez.
  // Ek `uretimAtamaEki`den geliyor: parça barkodu varsa ondan, yoksa konumdan. Konumdan türetmek,
  // bir atama silindiğinde diğerlerinin fiş numarasını kaydırıyordu.
  const fisNo = `${siparis.siparisNo}-${prosesAdi}${uretimAtamaEki(siparis, adim.atamalar || [], atama)}`;
  // MAMUL GİRİŞİ AYRI FİŞ.
  //
  // Önceden hammadde tüketimi ve mamul girişi AYNI fişteydi. Fiş listesinde bu, "Üretim Çıkışı"
  // etiketli bir kaydın içinde mamulün stoğa GİRDİĞİNİ göstermek anlamına geliyordu —
  // muhasebe mantığına aykırı ve takibi zor.
  //
  // Artık iki ayrı fiş: `1001-Temizleme` (hammadde çıkışı) ve `1001-Temizleme-Giriş`
  // (mamul girişi). Numara ortak kökten türediği için geri alma ikisini de buluyor.
  const girisFisNo = `${fisNo}-Giriş`;
  // TEK FİŞ DEFTERİ (v1.733.0, 078 — kullanıcı kararı "üretim teslimi = tek fiş"): sunucuda fiş defteri kuruluysa bu teslimin
  // BÜTÜN satırları (hammadde çıkışı, mamul girişi, iade, ek malzeme, işçilik) tek fişte, numarayı sunucu verir (ÜRT-…). Satırın
  // eski adı ("10001-Kesim-İade") `uretimFisAdi` alanında kalır: geri alma ailesi (079-fisgerial `uretimFisAdlari`), rezervasyon
  // dengesi (100 geri alma: "-İade" / "-EkMalzeme") ve atamadaki `fisNo` aynı adı okumaya devam eder — tür bilgisi kaybolmaz.
  const satirFisNo = (ad) => (sunucuYolu ? FIS_YER : ad);
  const satirTuru = (ad) => (sunucuYolu ? { uretimFisAdi: ad } : {});
  // Tüketim özeti artık yalnızca sonucu değil HESABI da taşır: hangi reçete satırı, kaç adetle
  // çarpıldı. "Takviye Bezi -0,9 metre" yazısı, 0,9'un nereden geldiğini söylemiyordu; bir eksik
  // tüketim şüphesinde kullanıcının bakabileceği tek yer burasıydı ve orada bilgi yoktu.
  const hareketOzet = [];
  const tuketimDetay = {}; // hammaddeAd -> { toplam, birim, parcalar: ["0,1 × 9 (36)"] }
  // Rezervasyon düşümü için: hangi hammadde+renk+bedenden ne kadar tüketildi.
  // Stok güncellemesiyle AYNI geçişte toplanır ki iki hesap birbirinden ayrışmasın.
  const rezervasyonDusulecek = []; // { hammaddeUrunId, hammaddeAd, renk, beden, miktar, birim }

  // Bu ATAMAYA ait hammaddeleri (reçeteden, atamanın GERÇEK beden dağılımına göre — oransal tahmin
  // değil, tam doğru) düş.
  let nextStok = stok;

  // KAPSAM UYARISI: bu atamada üretilen bedenlerden bazılarının reçetede karşılığı yoksa, o
  // bedenler için HİÇ hammadde düşülmez. Sessiz kalırsa fark ancak sayımda ortaya çıkar; bu
  // yüzden teslim alma anında, tam da eksiğin oluştuğu yerde bildirilir.
  if (urun && Array.isArray(urun.recete)) {
    const uretilenBedenler = Object.keys(atamaBedenMiktarlari).filter((b) => atamaBedenMiktarlari[b] > 0);
    const kapsamEksik = receteKapsamEksikleri(urun, siparis.renk, uretilenBedenler)
      .filter((e) => !prosesAdi || !e.proses || e.proses === prosesAdi);
    if (kapsamEksik.length > 0) {
      const ozet = kapsamEksik
        .slice(0, 3)
        .map((e) => `${e.hammaddeAd} (${e.eksikBedenler.join(", ")})`)
        .join("; ");
      showToast(
        `Dikkat: reçetede bu bedenler tanımlı değil — ${ozet}${kapsamEksik.length > 3 ? " …" : ""}. ` +
        "Bu bedenler için hammadde DÜŞÜLMEDİ. Ürün kartı > Reçete sekmesinden tamamlayın."
      );
    }
  }

  // KISMİ TESLİMDE İKİ AYRI DURUM (1.744.71; kullanıcı: "elle verilen toplam ilk teslimde tamamen düşüldü ile reçeteden yalnız teslim
  // edilen adet kadar düşüldü durumlarını ayır … tek genel bayrak bunları ayıramaz"). Eskiden kalan iş tek bayrakla (`hammaddeDusuldu`)
  // işaretleniyor, kalan teslimde HİÇBİR hammadde düşülmüyordu: elle verilen için doğru (toplamın tamamı ilk teslimde çıktı), ama
  // reçeteden hesaplanan hammadde için yanlıştı — 20 + 12 teslimde yalnız 20 çiftin malzemesi düşüyordu. Şimdi:
  //   • elle verilen anahtar (hammadde|renk|boy): toplamın TAMAMI bu işin İLK teslimde düşülür (bu teslimde o anahtarın bedeni olmasa
  //     bile — malzeme ustaya bütünüyle verildi) ve anahtar kalan işin `dusulenHammaddeler` listesine yazılır;
  //   • reçeteden hesaplanan anahtar: her teslimde yalnız o teslimin adedi kadar; kalan iş kendi tesliminde kendi adedini düşer.
  // İki kısmi teslimin toplamı tam teslimle aynıdır. Sunucu (Paket R sürüm 9) aynı kuralı ve kalan işin listesini doğrular.
  const dusulenAnahtarlar = new Set(Array.isArray(atama.dusulenHammaddeler) ? atama.dusulenHammaddeler : []);
  const verilenDusuldu = new Set();
  // BU TESLİMDE TÜKETİLEBİLECEK REÇETE SATIRI — stok geçişinin süzgeci; elle verilen satır seçimi de AYNI süzgeci kullanır (iki yer ayrı
  // süzgeç tutarsa seçilen satır stok geçişinde hiç görülmeyebilirdi).
  const tuketimSatiriMi = (r) => {
    // KISMİ TESLİMİN KALANI (v1.639.0, denetim — kritik): ilk teslimde VERİLEN hammaddenin tamamı düşüldü;
    // kalan atama reçeteden bir daha düşmesin (32 çiftte 300 desi veriliyor, 20+12 teslimde 300 + 112,5 çıkıyordu).
    // ESKİ KALAN İŞ (1.744.71 öncesi): tek genel bayrak, anahtar listesi yok → bugünkü gibi hiç düşülmez (eski emirlere dokunulmaz).
    // Yeni kalan işte karar ANAHTAR başına (aşağıda `dusulenAnahtarlar`): elle verilen toplamı ilk teslimde tamamen düşülen
    // anahtar atlanır, reçeteden hesaplanan anahtar kalan teslimin kendi adedi kadar düşülür.
    if (atama.hammaddeDusuldu && !Array.isArray(atama.dusulenHammaddeler)) return false;
    if (r.proses !== prosesAdi || !receteSatiriMamulRenginde(r, urun && urun.id, siparis.renk, siparis.renkId)) return false;
    // "BU RENKTE KULLANILMAZ" (v1.744.102, AÇIK-8): kullanıcının bilinçli kararı — tüketim yok (sunucu R16 da beklemez; gelirse KR093).
    if (r.kullanilmaz) return false;
    // KUTUSUZ emir (v1.744.104): değişken ambalaj satırı tüketilmez (sunucu R16 da beklemez).
    if (ambalajKutusuzSatirMi(r, siparis, stok)) return false;
    // TAMİR atamasında reçetenin TAMAMI değil, yalnızca SEÇİLEN hammaddeler yeniden çıkar.
    // Sökülüp yeniden kullanılan parçalar için ikinci kez malzeme düşmek, stoğu yanlış
    // gösterir; hiç düşmemek de kullanılan malzemeyi görünmez kılardı. Seçim kullanıcıda.
    if (atama.tamirMi) return (atama.tamirHammaddeler || []).includes(r.hammaddeUrunId);
    return true;
  };
  // Satırın BU teslimdeki adedi: "Tüm Bedenler" satırında teslimin toplamı, bedenli satırda o bedenin teslim adedi.
  const satirTeslimAdedi = (r) => (r.mamulBeden === "Tüm Bedenler"
    ? Object.values(atamaBedenMiktarlari).reduce((s, m) => s + m, 0)
    : (atamaBedenMiktarlari[receteSatiriBedenAdi(r, urun && urun.id, Object.keys(atamaBedenMiktarlari), siparis.olcuIdleri)] || 0));
  // Satırın bu İŞTEKİ (atamanın tamamı) adedi — kısmi teslimde bu teslimde olmayan ama işte olan beden.
  const isBedenleri = atama.bedenMiktarlari || {};
  const satirIsAdedi = (r) => (r.mamulBeden === "Tüm Bedenler"
    ? Object.values(isBedenleri).reduce((s, m) => s + (Number(m) || 0), 0)
    : (Number(isBedenleri[receteSatiriBedenAdi(r, urun && urun.id, Object.keys(isBedenleri), siparis.olcuIdleri)]) || 0));
  const verilenAnahtari = (r) => `${r.hammaddeUrunId}|${ambalajRengiUygula(r, siparis, stok)}|${r.beden}`;
  // ELLE VERİLEN SATIR SEÇİMİ (v1.744.112 — canlı bulgu: Deneme Ürün 10006, KR089). İş verilirken yazılan "verilen" miktar anahtar
  // (hammadde | renk | boy) başına TOPLAMDIR ve sunucu (Paket R; KR093 "elle verilen miktar tek satırda tüketilir") onu TEK satırda bekler.
  // Önceden toplam, anahtarın reçetedeki İLK satırına bağlanıyordu — o satırın bu teslimde adedi olmasa da. Bedenli kartta 36–40 aynı boya
  // (ör. kutu "AYAKKABI") bağlıyken ilk satır 36'nınki; 40'lık emirde sunucu "yanlış mamul satırı" (KR089) diye haklı olarak reddediyordu.
  // Şimdi (kullanıcı: "seçilen reçete satırı bu teslimde adedi olan, aynı hammadde/renk/boy anahtarına ait geçerli bir satır olsun; uygun
  // satır yoksa işlem açıklayıcı hatayla dursun"): anahtarın, bu teslimde ADEDİ OLAN ilk geçerli satırı. Tek satır, toplam bir kez —
  // BEDEN BAZINDA DAĞILIM DEĞİLDİR (satır bir bedene bağlı görünür; bedenlere bölme ve sunucu R18 ayrı iş, elle fazlalık tahminle bölünmez).
  // İKİNCİ BASAMAK — KISMİ TESLİM: sunucu elle verilen toplamı işin İLK tesliminde bekler (malzeme ustaya bütünüyle verildi; "bu teslimde
  // o bedeni olmasa da"). İşi Ver dokunulmayan hücreye de reçete kadarını yazdığı için her hammaddenin anahtarı vardır; bedenine göre ayrı
  // boylu hammaddede (41'in ayrı boyu) yalnız 40'ı teslim edilen kısmi teslimde 41 anahtarının bu teslimde adedi olan satırı yoktur. O zaman
  // bu İŞİN bedenlerinden birinin satırı seçilir (bedeni emirde — KR089'a takılmaz). İkisi de yoksa açıklayıcı iletiyle durulur.
  // Önceki kısmi teslimde düşülmüş anahtar (`dusulenAnahtarlar`) yeniden düşülmez; verilen 0 ise tüketim de beklenmez.
  const verilenSatiri = {};
  if (urun && Array.isArray(urun.recete)) {
    const verilenTum = atama.verilenHammaddeler || {};
    urun.recete.filter(tuketimSatiriMi).forEach((r) => {
      const a = verilenAnahtari(r);
      const k = verilenTum[a];
      if (!(k && k.verilen != null) || dusulenAnahtarlar.has(a)) return;
      if (!(a in verilenSatiri)) verilenSatiri[a] = null;
      if (verilenSatiri[a] === null && satirTeslimAdedi(r) > 0) verilenSatiri[a] = r;
    });
    // İkinci basamak: bu teslimde adedi olan satırı olmayan anahtar → işin bedenlerinden birinin ilk satırı.
    urun.recete.filter(tuketimSatiriMi).forEach((r) => {
      const a = verilenAnahtari(r);
      if (a in verilenSatiri && verilenSatiri[a] === null && satirIsAdedi(r) > 0) verilenSatiri[a] = r;
    });
    const uygunsuz = Object.keys(verilenSatiri).filter((a) => verilenSatiri[a] === null && (Number(verilenTum[a].verilen) || 0) > 0);
    if (uygunsuz.length) {
      const ad = (a) => { const v = verilenTum[a] || {}; const h = (stok || []).find((x) => x.id === v.urunId); return `${(h && h.ad) || v.ad || a.split("|")[0]} (${v.renk || "renksiz"} / ${v.beden || "—"}, verilen ${v.verilen})`; };
      return olmadi(`Teslim kaydedilmedi — iş verilirken elle verilen ${uygunsuz.map(ad).join(", ")} bu işin bedenlerinden hiçbirinin reçete satırına bağlanamıyor (reçete iş verildikten sonra değişmiş olabilir); elle verilen toplam tek satırda, işin bir bedeninin satırında düşülmeli. Sayfayı yenileyip reçeteyi ve işin bedenlerini kontrol edin. Hiçbir şey değişmedi.`, true);
    }
  }
  if (urun && urun.recete) {
    nextStok = stok.map((p) => {
      let pDegisti = false;
      let variants = p.variants;
      const yeniHareketler = [];
      urun.recete
        .filter((r) => r.hammaddeUrunId === p.id && tuketimSatiriMi(r))
        .forEach((r) => {
          const uretilenMiktar = satirTeslimAdedi(r);
          // ELLE VERİLEN MİKTAR REÇETEYİ EZER (kullanıcı, 19 Eylül: "elle doldurduğumuzda
          // yazılıyor ama yine reçeteden çekiyor... burada sadece elle girilen miktarı üretime
          // çıkış yapması gerekiyor").
          //
          // İş verirken kullanıcı hammadde miktarını değiştirebiliyor (`verilenHammaddeler`) —
          // reçete 300 desi diyor ama ustaya 390 desi veriliyor. Stok çıkışı yine reçeteden
          // hesaplanınca DEPODA OLMAYAN 90 desi havada kalıyordu: fiilen çıkan mal ile kayıt
          // tutmuyordu. Artan hesabı zaten verilen miktara göre yapılıyordu; çıkış da öyle olmalı.
          const _verilenAnahtar = verilenAnahtari(r);
          const _verilenKayit = (atama.verilenHammaddeler || {})[_verilenAnahtar];
          // Bu anahtarın elle verilen toplamı bu işin önceki (kısmi) tesliminde tamamen düşüldü → bir daha düşülmez.
          if (dusulenAnahtarlar.has(_verilenAnahtar)) return;
          // Reçeteden hesaplanan satır bu teslimde adedi yoksa düşmez.
          if (!(_verilenKayit && _verilenKayit.verilen != null) && !uretilenMiktar) return;
          // ELLE VERİLEN: toplam yalnız SEÇİLEN satırda (yukarıda — bu teslimde adedi olan ilk satır), bir kez.
          // VERİLEN TOPLAM BİR KEZ (v1.568.0, denetim — kritik): aynı anahtara birden çok satır düşünce her satır toplamın TAMAMINI
          // düşüyordu — 3 bedende 3 kat çıkış. Seçilen satır + `verilenDusuldu` bunu iki kez önler.
          if (_verilenKayit && _verilenKayit.verilen != null) {
            if (verilenSatiri[_verilenAnahtar] !== r) return;
            if (verilenDusuldu.has(_verilenAnahtar)) return;
            verilenDusuldu.add(_verilenAnahtar);
          }
          // TÜKETİM HASSASİYETİ (v1.744.128): satır tüketimi 2 haneye yuvarlanıyordu (0,125 × 1 → 0,13; 0,004 × 1 → 0 → hiç düşülmez).
          // Ortak kural (050 `receteTuketimi`): yuvarla6(katsayı) × adet, tam; elle verilen yuvarla6. Sunucu Paket R 18 aynısını EŞİTLİKLE arar.
          // Paket R 17'de 17'nin kuralı (050 `receteSatirTuketimi` / `verilenTuketimi` — kural sunucunun bildirdiği sürümden).
          const tuketilecek = _verilenKayit && _verilenKayit.verilen != null
            ? verilenTuketimi(_verilenKayit.verilen)
            : receteSatirTuketimi(r.miktar, uretilenMiktar);
          if (!(tuketilecek > 0)) return;
          // Siparişte seçilen kutu rengi burada da uygulanır (bkz. ilk tüketim noktasındaki not).
          // `siparis` burada ÜRETİM emridir; kutu tercihi planlama sırasında ona kopyalanmıştır.
          const etkinRenk = ambalajRengiUygula(r, siparis, stok);
          variants = variants.map((v) =>
            v.renk === etkinRenk && v.beden === r.beden ? { ...v, miktar: stokYuvarla(v.miktar - tuketilecek) } : v
          );
          pDegisti = true;
          rezervasyonDusulecek.push({
            hammaddeUrunId: r.hammaddeUrunId, hammaddeAd: r.hammaddeAd,
            renk: etkinRenk, beden: r.beden, miktar: tuketilecek, birim: hammaddeBirimi(r.hammaddeUrunId, stok, r.birim),
          });
          if (!tuketimDetay[r.hammaddeAd]) tuketimDetay[r.hammaddeAd] = { toplam: 0, birim: hammaddeBirimi(r.hammaddeUrunId, stok, r.birim), parcalar: [] };
          tuketimDetay[r.hammaddeAd].toplam = stokYuvarla(tuketimDetay[r.hammaddeAd].toplam + tuketilecek);
          tuketimDetay[r.hammaddeAd].parcalar.push(_verilenKayit && _verilenKayit.verilen != null
            ? `elle verilen ${tuketilecek}`
            : `${r.miktar}×${uretilenMiktar}${r.mamulBeden === "Tüm Bedenler" ? "" : ` (${r.mamulBeden})`}`
          );
          yeniHareketler.push({
            id: uid("hrk"), tarih: new Date().toISOString(),
            renk: etkinRenk, beden: r.beden, miktar: -tuketilecek,
            kaynak: "Üretim", cariId: null, siparisNo: siparis.siparisNo, uretimId: siparis.id,
            fisNo: satirFisNo(fisNo), ...satirTuru(fisNo),
            ...receteTuketimBagi(urun, r, etkinRenk),
          });
        });
      if (!pDegisti) return p;
      return { ...p, variants, hareketler: [...yeniHareketler, ...(p.hareketler || [])].slice(0, HAREKET_GECMIS_SINIRI) };
    });

    // Özet satırları: "Takviye Bezi -7,2 metre (0,1×9 (36) + 0,1×9 (37) + …)"
    Object.entries(tuketimDetay).forEach(([ad, d]) => {
      const parcaMetni = d.parcalar.length > 1
        ? ` [${d.parcalar.slice(0, 6).join(" + ")}${d.parcalar.length > 6 ? " + …" : ""}]`
        : ` [${d.parcalar[0]}]`;
      hareketOzet.push(`${ad} -${d.toplam} ${d.birim}${parcaMetni}`);
    });
  }

  // İşçilik ücreti. TAMİR atamalarında reçetedeki proses ücreti KULLANILMAZ — tamir ücreti
  // atamaya özeldir ve elle girilir: hatayı yapan usta bedelsiz düzeltebilir (0), ya da iş başka
  // bir ustaya yaptırılıp ona ödenir. Normal atamalarda ürünün proses ücreti geçerlidir.
  const ucret = atama.tamirMi
    ? (atama.tamirUcret || 0)
    : (urun && urun.prosesUcretleri ? (urun.prosesUcretleri[prosesAdi] || 0) : 0);
  let nextCariler = cariler;
  // ATÖLYE İÇİ BÖLÜM (v1.585.0, bkz. 015 `prosesBolumu`): proses bir bölüme (Kesimhane) bağlıysa parça başı tutar
  // CARİYE YAZILMAZ — maaşlı personelin carisi alacaklanmaz; tutar üretim kaydına bölüm tahakkuku olarak gider.
  const bolum = iscilikBolumu(tanimlar, cariler, prosesAdi, atama.personelId);   // v1.700: kişi önce (015)
  let bolumTahakkuku = null;
  if (bolum && ucret > 0) {
    const ucretliAdet = Math.max(0, sonucToplam - hurdaAdet);
    if (ucretliAdet > 0) bolumTahakkuku = bolumTahakkukKaydi(bolum, { proses: prosesAdi, atamaId: atama.id, fisNo: `${fisNo}-İşçilik`,
      adet: ucretliAdet, ucret, personelId: atama.personelId, model: siparis.model, renk: siparis.renk });
  } else if (atama.personelId && ucret > 0) {
    // HURDA ÜCRETİ ÖDENMEZ: hurdanın çıktığı aşama bu aşamadır ve o adetler için işçilik
    // hak edilmemiştir. Önceki aşamalarda ödenmiş ücretlere dokunulmaz — o işler yapılmıştı.
    // Tamir edilen çiftler için ücret ÖDENİR: iş yapıldı, kusur tamirde giderilecek.
    // Ücret de teslim edilen üzerinden; hurda yine düşülür.
    const ucretliAdet = Math.max(0, sonucToplam - hurdaAdet);
    const tutar = ucretliAdet * ucret;
    nextCariler = cariler.map((c) =>
      c.id === atama.personelId
        ? {
            ...c,
            hareketler: [{
              id: uid("hrk"), tarih: bugunYerel(), zaman: new Date().toISOString(),
              // YÖN (22 Eylül, v1.409.0 — kullanıcı: "işçilik fişleri ters yazılıyor, bizim personele
              // borçlanmamız gerekli"). "Borç" yazılıyordu: personel bize borçlu görünüyor, ödeme de
              // bakiyeyi kapatmak yerine BÜYÜTÜYORDU. İşçilik bir hizmet alımıdır — alış gibi ALACAK.
              // Yön tek kaynaktan (`hareketYonu`), elle yazılmıyor: kural üç kez kurulmuştu, ikisi yanlıştı.
              // İŞLEM TİPİ YAZILIYOR (23 Eylül, v1.433.0 — kullanıcı: "işçilik olan sanki alım yapmışız gibi
              // gösteriyor"). Tip yoktu: cari ekstresi fiş numarasının önekine bakıp karar veriyor
              // (AF- alış, SF- satış…), işçilik hiçbirine uymadığı için ROZETSİZ kalıyor ve ürün alanları
              // olduğu için alış fişi gibi tablolanıyordu. Artık kendi tipiyle geliyor.
              islemTipi: "İşçilik",
              yon: hareketYonu("İşçilik"), tutar, odemeSekli: "Nakit", vade: "",
              // Defter Tanımlar ayarından (v1.543.0; varsayılan Genel).
              defter: iscilikDefteri(tanimlar && tanimlar.firmaBilgileri),
              // İŞÇİLİK AYRI FİŞ — bkz. ara proses tarafındaki gerekçe.
              siparisNo: siparis.siparisNo, fisNo: satirFisNo(`${fisNo}-İşçilik`), ...satirTuru(`${fisNo}-İşçilik`), uretimId: siparis.id,
              // urunAd/renk, bu hareketin ürün resmini gösterebilmek için yapısal olarak da tutulur —
              // açıklama metnindeki ürün adını ayrıca ayrıştırmaya gerek kalmaz.
              urunAd: siparis.model, renk: siparis.renk,
              // ADET VE BİRİM FİYAT ALAN OLARAK (kullanıcı, 19 Eylül: "üretim işçilikte br fiyat
              // ve adet göstermeli, sonuçta var bu"). Bilgi açıklama metninde vardı ama fiş
              // listesi ALANLARI okuyor; metinden ayrıştırmak kırılgan olurdu.
              miktar: ucretliAdet, birimFiyat: ucret, birim: "adet",
              // Açıklama, fişin NE İÇİN kesildiğini kendi başına anlatmalı: cari ekstresine
              // bakan kişi sipariş numarasını açıp bakmak zorunda kalmasın.
              // "Üretim (Kesim)" ne olduğunu söylemiyordu; "Kesim işçilik ücreti" söylüyor.
              aciklama: (atama.tamirMi ? `${prosesAdi} tamir ücreti` : `${prosesAdi} işçilik ücreti`) +
                ` — ${siparis.model} · ${ucretliAdet} adet × ${ucret} ₺` +
                (atama.tamirMi && atama.tamirKaynakProses ? ` — ${atama.tamirKaynakProses} kaynaklı` : "") +
                (hurdaAdet > 0 ? ` (${hurdaAdet} hurda ödenmedi)` : ""),
            }, ...(c.hareketler || [])],
          }
        : c
    );
  }

  // let: aşağıda tamir atamaları eklenirken yeniden atanır.
  let nextProsesIlerleme = siparis.prosesIlerleme.map((p, i) => {
    if (i !== adimIndex) return p;
    // KISMİ TESLİM — KALAN USTADA AÇIK KALIR (v1.537.0 — son denetim). Eskiden atama tüm miktarıyla "tamamlandı"
    // işaretleniyor, kalan çiftler için hiçbir kayıt kalmıyordu: ekranda "X çift ustada kaldı, sonra teslim edilecek"
    // yazıyor ama teslim alınacak bir iş yoktu; adım (ve son proseste üretim) eksik miktarla BİTMİŞ sayılıyordu.
    // Şimdi: teslim alınan atama TESLİM EDİLEN miktara iner; kalan bedenler aynı ustaya, aynı barkodla, VERİLMİŞ ama
    // tamamlanmamış yeni bir atama olur. Toplam dağıtılan miktar değişmez (adimBedenDurumu aynı sayar).
    const kalanAtama = kismiMi ? {
      id: uid("atama"), personelId: atama.personelId || null,
      bedenMiktarlari: { ...kalanBedenleri }, miktar: stokYuvarla(atama.miktar - sonucToplam),
      verildiMi: true, verilmeTarihi: atama.verilmeTarihi || new Date().toISOString(),
      // Elle verilen toplamlar bu teslimde tamamen düşüldü; kalan iş "verilen" taşımaz (ikinci kez düşülmesin).
      verilenHammaddeler: null,
      // ANAHTAR BAŞINA (1.744.71): elle verilen toplamı tamamen düşülmüş anahtarlar (öncekilerle birlikte). Listede olmayan hammadde kalan
      // teslimde reçeteden, kalan teslimin adedi kadar düşülür. Sıralı: sunucu listeyi birebir karşılaştırır.
      // ESKİ kalan işin (listesiz) kalanı eski biçimde kalır: ilk teslimde neyin elle verildiği bilinmiyor, listeyle reçeteden düşmek
      // elle verileni ikinci kez düşürebilirdi.
      ...(atama.hammaddeDusuldu && !Array.isArray(atama.dusulenHammaddeler) ? {} : { dusulenHammaddeler: [...new Set([...dusulenAnahtarlar, ...verilenDusuldu])].sort() }),
      // Genel bayrak GERİ DÖNÜŞ istemcisi için kalır: liste bilmeyen eski istemci (1.744.70 / 1.744.48) kalan teslimde hiç düşmez — eski
      // eksik düşüm, ama elle verilenin İKİ KEZ düşülmesinden güvenli. Yeni istemci listeyi görünce bayrağı yok sayar.
      hammaddeDusuldu: true,
      // Barkod: parça kodu taşıyan (bölünmüş) işte kalan kısım YENİ parça kodu alır — aynı kod sonraki proseste
      // "zaten alındı" sayılır ve kalan parça oraya hiç akamazdı. Ana kodla ilerleyen işte kod aynı kalır.
      barkod: (() => {
        const anaKod = siparis.takipKodu || siparis.siparisNo;
        if (!atama.barkod || atama.barkod === anaKod) return atama.barkod || null;
        const kodlar = (siparis.prosesIlerleme || []).flatMap((x) => (x.atamalar || []).map((y) => y.barkod)).filter(Boolean);
        return parcaBarkoduUret(anaKod, kodlar);
      })(),
      tamamlandiMi: false, tamamlanmaTarihi: null,
      // Tamirin seçili hammaddeleri kalan işe de geçer (1.744.71): eskiden [] yazılıyor, kalan tamir çiftlerinin malzemesi hiç düşmüyordu.
      ...(atama.tamirMi ? { tamirMi: true, tamirKaynakProses: atama.tamirKaynakProses, tamirSebep: atama.tamirSebep, tamirUcret: atama.tamirUcret, tamirHammaddeler: [...(atama.tamirHammaddeler || [])] } : {}),
      kismiKalanKaynak: atama.id,
    } : null;
    const yeniAtamalar = [...(p.atamalar || []).map((a) =>
      a.id === atamaId
        ? {
            ...a, tamamlandiMi: true, tamamlanmaTarihi: new Date().toISOString(),
            // FİŞ NUMARASI ATAMAYA YAZILIR (v1.639.0, denetim — kritik): ek konumdan türetilince (ana kodlu iş) adıma sonradan
            // tamir/kısmi kalan ataması gelince ilk atamanın eki "" → "-1" oluyor, geri alma "10001-Kesim-1"i arayıp kayıtlı
            // "10001-Kesim"i bulamıyor, stok/cari yerinde kalıyordu. `uretimFisAdlari` ve üretim silme önce bu alana bakar.
            fisNo,
            ...(kismiMi ? { miktar: sonucToplam, bedenMiktarlari: { ...teslimBedenleri } } : {}),
            // Sonuç atamaya yazılır: akış, ücret ve fire raporları buradan okur.
            sonuc: { saglam: saglamHarita, tamir: tamirListesi, hurda: hurdaListesi },
          }
        : a
    ), ...(kalanAtama ? [kalanAtama] : [])];
    const tamamlananToplam = yeniAtamalar.filter((a) => a.tamamlandiMi).reduce((s, a) => s + a.miktar, 0);
    // HURDA SONRASI HEDEF KÜÇÜLÜR (v1.639.0, denetim): önceki adımlarda hurdaya çıkan çift bu adıma hiç gelmez; hedef
    // sipariş adedi kalınca adım (ve son proseste üretim) hiç "tamamlandı" olmuyor, mamul stoğa girse de `stogaEklendiMi`
    // false kalıyor, paketleme/planlama/rezerve hesabı üretimi açık sayıyordu.
    const oncekiHurda = siparis.prosesIlerleme.slice(0, adimIndex).reduce((t, x) => t + (x.atamalar || [])
      .filter((a) => a.tamamlandiMi).reduce((t2, a) => t2 + (atamaSonucu(a).hurda || []).reduce((t3, h) => t3 + (h.miktar || 0), 0), 0), 0);
    const adimHedefi = Math.max(0, toplamAdet - oncekiHurda);
    const adimTamamlandiMi = yeniAtamalar.every((a) => a.tamamlandiMi) && tamamlananToplam >= adimHedefi;
    return { ...p, atamalar: yeniAtamalar, tamamlandiMi: adimTamamlandiMi, tamamlanmaTarihi: adimTamamlandiMi ? new Date().toISOString() : null };
  });
  const tumuTamam = nextProsesIlerleme.every((p) => p.tamamlandiMi);
  const buAdimTamamlandiMi = nextProsesIlerleme[adimIndex].tamamlandiMi;
  const buAdimSonProsesMi = adimIndex === siparis.prosesIlerleme.length - 1;

  // Bu atama SON PROSESE aitse, mamulün BU ATAMAYA karşılık gelen kısmı HEMEN stoğa eklenir —
  // siparişin TAMAMININ bitmesini beklemeye gerek yoktur. Böylece örneğin 56 çiftlik bir siparişte
  // 32 çift son prosesten geçtiyse, o 32 çift derhal satılabilir/stokta görünür hale gelir; kalan 24
  // çift henüz önceki proseste bekliyor olsa bile. Aynı fişNo (bu atamaya özel) kullanılır ki silme/
  // geri alma işlemleri bu mamul eklemesini de doğru şekilde bulup geri alabilsin.
  if (buAdimSonProsesMi) {
    nextStok = nextStok.map((p) => {
      if (p.id !== siparis.urunId) return p;
      let variants = p.variants;
      const yeniHareketler = [];
      // Mamul stoğuna yalnızca SAĞLAM çiftler girer. Hurda gitti; tamirdeki çift henüz bitmedi,
      // tamir tamamlanıp akışa döndüğünde stoğa eklenecek.
      Object.entries(saglamHarita).forEach(([beden, miktar]) => {
        if (!miktar || miktar <= 0) return;
        variants = variants.map((v) =>
          v.renk === siparis.renk && v.beden === beden ? { ...v, miktar: stokYuvarla(v.miktar + miktar) } : v
        );
        yeniHareketler.push({
          id: uid("hrk"), tarih: new Date().toISOString(),
          renk: siparis.renk, beden, miktar,
          kaynak: "Üretim", cariId: null, siparisNo: siparis.siparisNo, uretimId: siparis.id,
          fisNo: satirFisNo(girisFisNo), ...satirTuru(girisFisNo),
          // Bu üretim bir satış siparişinin Tedarik Planlaması ile oluştuysa, o satışın GERÇEK
          // kimliği (rezervasyonSiparisId) buraya taşınır — kesin kaynak izleme için.
          rezervasyonSiparisId: siparis.rezervasyonSiparisId || null,
        });
      });
      return { ...p, variants, hareketler: [...yeniHareketler, ...(p.hareketler || [])].slice(0, HAREKET_GECMIS_SINIRI) };
    });
  }

  // ---- TAMİR ATAMALARI ----
  // Tamire ayrılan çiftler, seçilen prosese GERİ döner ve orada yeni bir atama olarak belirir.
  // Ayrı bir "tamir kuyruğu" kurmak yerine normal atama akışını kullanıyoruz: iş verme, teslim
  // alma, geri alma zaten çalışıyor — ikinci bir akış kurmak, düzeltmeleri iki yerde yapmayı
  // gerektirirdi. Atama `tamirMi` ile işaretlenir; ücreti reçeteden değil, elle girilen değerden
  // gelir (tamir işçiliği değişkendir).
  if (tamirListesi.length > 0) {
    tamirListesi.forEach((t) => {
      const hedefIndex = nextProsesIlerleme.findIndex((x) => x.proses === t.hedefProses);
      if (hedefIndex === -1) return;
      const bedenMiktarlari = { [t.beden]: t.miktar };
      const tamirAtamasi = {
        id: uid("atama"),
        personelId: t.personelId || null,
        bedenMiktarlari, miktar: t.miktar,
        // Personel seçildiyse iş doğrudan VERİLMİŞ sayılır — kim yapacağı zaten belli, ayrıca
        // "iş ver" adımı istemek gereksiz bir tıklama olurdu. Seçilmediyse o proseste bekleyen
        // iş olarak görünür ve normal akışta atanır.
        verildiMi: !!t.personelId,
        verilmeTarihi: t.personelId ? new Date().toISOString() : null,
        tamamlandiMi: false, tamamlanmaTarihi: null,
        tamirMi: true,
        tamirKaynakProses: prosesAdi,
        // Hangi teslimden doğduğu (v1.569.0): teslim geri alınınca bu tamir işi de geri alınır (079-fisgerial).
        tamirKaynakAtamaId: atamaId,
        tamirSebep: t.sebep || "",
        tamirUcret: t.ucret || 0,
        // Tamirde hangi hammaddelerin yeniden çıkacağı seçilir; boşsa hiç hammadde düşülmez.
        tamirHammaddeler: t.hammaddeler || [],
      };
      nextProsesIlerleme = nextProsesIlerleme.map((x, i) =>
        i === hedefIndex ? { ...x, atamalar: [...(x.atamalar || []), tamirAtamasi], tamamlandiMi: false } : x
      );
    });
  }

  // AÇIK TAMİR VARKEN "TAMAMLANDI" YOK (G1, kullanıcı 7 Aralık: "Açık tamir varken durum 'Tamamlandı' olmasın"). `tumuTamam` tamir
  // atamaları eklenmeden ÖNCE hesaplanıyordu: son teslimde tamire ayrılan çift varsa hedef proses yukarıda yeniden açılıyor (`tamamlandiMi:
  // false`) ama emir yine "Tamamlandı" ve `stogaEklendiMi` (üretim kapandı işareti: aktif üretim listesi, sipariş özeti "Üretildi", planlama)
  // true yazılıyordu. Emrin durumu artık tamir atamaları EKLENDİKTEN SONRAKİ ilerlemeden okunur — onarım yolunun (`teslimAnaSatiriniUygula`)
  // zaten yaptığı gibi. Stok ve işçilik bu değere BAĞLI DEĞİL: mamul girişi atama başına (yukarıda, sağlam çiftler), işçilik fiş satırlarında;
  // ikisi de değişmez. Tamir teslim alınınca hedef proses yeniden tamamlanır ve emir o teslimde "Tamamlandı" olur.
  const emirTamam = nextProsesIlerleme.every((p) => p.tamamlandiMi);
  const acikTamirIleBekliyor = tumuTamam && !emirTamam;
  const nextUretim = uretim.map((o) =>
    o.id === uretimId
      ? { ...o, prosesIlerleme: nextProsesIlerleme, asama: emirTamam ? "Tamamlandı" : prosesAdi, stogaEklendiMi: emirTamam || o.stogaEklendiMi,
          ...(bolumTahakkuku ? { bolumTahakkuklari: [...(o.bolumTahakkuklari || []), bolumTahakkuku] } : {}) }
      : o
  );
  // Bildirim yazmadan SONRA (sunucu yolunda yanıt gelince): kaydedilemeyen teslim için "tahakkuk yazıldı" denmesin.
  const bolumMesaji = bolumTahakkuku
    ? `${bolum.ad}: ${bolumTahakkuku.adet} adet × ${ucret} ₺ = ${bolumTahakkuku.tutar.toLocaleString("tr-TR")} ₺ bölüm tahakkuku (cariye yazılmadı — maaşlı bölüm)`
    : null;

  // ---- REÇETE GERÇEKLEŞMESİ ----
  //
  // Kullanıcı (6 Eylül): "Hammadde birim adedi reçeteye NOT olarak yansısın — deri 30 desi
  // planlandı ama 31 desiden çıkıyor gibi. Bununla hem reçete kontrolü yaparız, gerçek maliyet
  // yakalanıyor mu diye."
  //
  //     gerçek birim tüketim = (verilen − iade) / teslim alınan sağlam adet
  //
  // ÖLÇÜM ANI BURASI: verilen hammadde atamada kayıtlı (7z-18), iade de bu teslim almada
  // giriliyor. İkisi ilk kez bir arada yalnız bu noktada bulunuyor.
  //
  // SAĞLAM ADEDE BÖLÜNÜYOR, verilen adede değil: hurda çıkan çift için de deri harcandı ama o
  // çift satılmayacak. "Bir SATILABİLİR çift kaç desi yiyor" sorusunun cevabı maliyet için
  // doğru olanı. (Fire ayrı bir başlık ve kendi ekranında izleniyor.)
  const verilenler = atama.verilenHammaddeler || null;
  const saglamToplam = Object.values(saglamHarita).reduce((t, m) => t + (Number(m) || 0), 0);
  // KISMİ TESLİMDE PAYDA ATAMANIN TAMAMI (v1.639.0, denetim): `verilen`/`beklenen` atamanın tamamı için, sağlam ise bu
  // teslimin — 32 çiftlik atamanın 20'si teslim alınınca ölçüm 1,6 kat şişiyordu. Kalan teslim hammaddesiz (hammaddeDusuldu)
  // olduğu için ölçüm yalnız burada yapılır; payda atamanın (hurda düşülmüş) toplam adedi.
  const olcumPaydasi = kismiMi ? Math.max(0, (atama.miktar || 0) - hurdaAdet) : saglamToplam;
  if (verilenler && olcumPaydasi > 0) {
    const olcumler = [];
    Object.entries(verilenler).forEach(([anahtar, v]) => {
      if (!v || !(v.verilen > 0)) return;
      // Bu hammaddeden bu teslimde geri gelen miktar.
      const iade = iadeListesi
        .filter((i) => `${i.urunId}|${i.renk}|${i.beden}` === anahtar)
        .reduce((t, i) => t + (i.miktar || 0), 0);
      const netTuketim = v.verilen - iade;
      if (!(netTuketim > 0)) return;
      olcumler.push({
        hammaddeUrunId: v.urunId,
        renk: v.renk,
        beden: v.beden,
        // Reçete beklentisi de ADET BAŞINA çevriliyor: `beklenen` bu atamanın TOPLAMI için
        // hesaplanmıştı, karşılaştırma birim bazında olmalı.
        planlanan: v.beklenen > 0 ? Math.round((v.beklenen / olcumPaydasi) * 10000) / 10000 : 0,
        gerceklesen: Math.round((netTuketim / olcumPaydasi) * 10000) / 10000,
        tarih: bugunYerel(),
        // Hangi üretimde (21 Eylül): Maliyet sekmesinde fark "üretim no · stok · fark" diye
        // gösteriliyor; özet ortalama bunu kaybediyordu.
        uretimNo: siparis.siparisNo || null,
        toplamFark: Math.round((netTuketim - (v.beklenen || 0)) * 10000) / 10000,
      });
    });
    if (olcumler.length > 0) {
      // Ölçüm MAMULE yazılıyor: "bu modelden bir çift kaç desi yiyor" sorusu ürünün sorusudur.
      // Aynı deri başka modelde başka miktarda kullanılır.
      nextStok = nextStok.map((p) => (p.id === siparis.urunId
        ? { ...p, receteGerceklesme: receteGerceklesmeEkle(p.receteGerceklesme, olcumler) }
        : p));
    }
  }

  // ---- ARTAN HAMMADDE İADESİ ----
  // Kesimde artan deri, ambalajda artan kutu stoğa geri döner. Tüketim reçeteye göre YAZILMAYA
  // DEVAM EDER; iade ayrı bir GİRİŞ hareketi olur. Tüketimi doğrudan azaltmak daha kısa olurdu
  // ama "ne verildi / ne geri geldi" ayrımını kaybederdik — fire hesabı da yanlış çıkardı.
  if (iadeListesi.length > 0) {
    nextStok = nextStok.map((p) => {
      const bu = iadeListesi.filter((i) => i.urunId === p.id && i.miktar > 0);
      if (bu.length === 0) return p;
      let variants = p.variants;
      const yeniHareketler = [];
      bu.forEach((i) => {
        variants = variants.map((v) =>
          v.renk === i.renk && v.beden === i.beden
            ? { ...v, miktar: stokYuvarla(v.miktar + i.miktar) }
            : v
        );
        yeniHareketler.push({
          id: uid("hrk"), tarih: new Date().toISOString(),
          renk: i.renk, beden: i.beden, miktar: i.miktar,
          // AYRI FİŞ (kullanıcı, 17 Eylül): iade, çıkışla AYNI fiş numarasını taşıyordu; fiş
          // listesinde tek satır ve NET (-168) görünüyor, +8'lik iade hiçbir fişte
          // görünmüyordu. Oysa iade ayrı bir olay: farklı yön, farklı an. Artık kendi fişi var
          // (`10001-Kesim-İade`) ve fiş listesinde ayrı satır olarak duruyor.
          // Geri alma da bu numarayı tanıyor (`uretimFisAdlari`).
          kaynak: "Üretim", fisNo: satirFisNo(`${fisNo}-İade`), ...satirTuru(`${fisNo}-İade`), uretimId: siparis.id, siparisNo: siparis.siparisNo,
          rezervasyonSiparisId: siparis.rezervasyonSiparisId || null,
          aciklama: `Artan iade (${prosesAdi}): ${siparis.model} · ${siparis.renk}`,
        });
      });
      return { ...p, variants, hareketler: [...yeniHareketler, ...(p.hareketler || [])].slice(0, HAREKET_GECMIS_SINIRI) };
    });
  }

  if (ekAlinanListesi.length > 0) {
    nextStok = nextStok.map((p) => {
      const bu = ekAlinanListesi.filter((i) => i.urunId === p.id && i.miktar > 0);
      if (bu.length === 0) return p;
      let variants = p.variants;
      const yeniHareketler = [];
      bu.forEach((i) => {
        variants = variants.map((v) =>
          v.renk === i.renk && v.beden === i.beden
            ? { ...v, miktar: stokYuvarla(v.miktar - i.miktar) }
            : v
        );
        yeniHareketler.push({
          id: uid("hrk"), tarih: new Date().toISOString(),
          renk: i.renk, beden: i.beden, miktar: -i.miktar,
          kaynak: "Üretim", fisNo: satirFisNo(`${fisNo}-EkMalzeme`), ...satirTuru(`${fisNo}-EkMalzeme`), uretimId: siparis.id, siparisNo: siparis.siparisNo,
          rezervasyonSiparisId: siparis.rezervasyonSiparisId || null,
          aciklama: `Ek malzeme (${prosesAdi}): ${siparis.model} · ${siparis.renk}`,
        });
      });
      return { ...p, variants, hareketler: [...yeniHareketler, ...(p.hareketler || [])].slice(0, HAREKET_GECMIS_SINIRI) };
    });
  }

  // ---- REZERVASYON TÜKETİMİ ----
  // Tüketilen hammadde, bu üretimin bağlı olduğu satış siparişinin AÇIK rezervasyonlarından
  // FIFO ile düşülür. Rezervasyonu aşan kısım engellenmez, "rezervasyonsuz" sayılır ve uyarılır —
  // fire atölyede gerçek, işi durdurmak yanlış olurdu.
  let nextSiparislerRez = siparisler;
  let nextStokRez = stokRezervasyonlari;
  const rezervasyonsuzlar = [];
  const kapananRezervasyonlar = [];
  if (siparis.rezervasyonSiparisId && rezervasyonDusulecek.length > 0) {
    rezervasyonDusulecek.forEach((d) => {
      // ÖNCE stok rezervasyonu (üretim kararında ayrılan mevcut mal), SONRA alış rezervasyonu.
      // Sıra önemli: stoktan ayrılan mal fiilen elde, alış rezervasyonu ise satın alınmış maldır.
      // Elde olanı önce tüketmek, hem gerçek akışa hem FIFO'ya uygun.
      const stokSonuc = stokRezervasyonTuket(
        nextStokRez, siparis.rezervasyonSiparisId,
        d.hammaddeUrunId, d.renk, d.beden, d.miktar, -1
      );
      nextStokRez = stokSonuc.defter;
      stokSonuc.kapananlar.forEach((no) => { if (no && !kapananRezervasyonlar.includes(no)) kapananRezervasyonlar.push(no); });

      const kalan = stokSonuc.kalanIhtiyac;
      if (kalan > 0.0001) {
        const sonuc = rezervasyonTuket(
          nextSiparislerRez, siparis.rezervasyonSiparisId,
          d.hammaddeUrunId, d.renk, d.beden, kalan, -1
        );
        nextSiparislerRez = sonuc.yeniSiparisler;
        if (sonuc.rezervasyonsuz > 0.0001) {
          rezervasyonsuzlar.push(`${d.hammaddeAd} ${stokYuvarla(sonuc.rezervasyonsuz)} ${d.birim || ""}`.trim());
        }
        sonuc.kapananlar.forEach((no) => { if (no && !kapananRezervasyonlar.includes(no)) kapananRezervasyonlar.push(no); });
      }
    });
  }

  // KİMİN YAPTIĞI (v1.645.9, 048): yeni stok hareketleri (üretim çıkışı/girişi) ve cari hareketleri (işçilik) etkin
  // kullanıcıyla damgalanır — durum ve yazma AYNI damgalı veriyi alır. Anasayfa › Son işlemler "—" gösteriyordu.
  { const ad = damgaKullaniciAdi(); const simdi = new Date().toISOString();
    nextStok = yeniHareketleriDamgala(stok, nextStok, ad, simdi);
    nextCariler = yeniHareketleriDamgala(cariler, nextCariler, ad, simdi); }
  // SIRA (v1.537.0 — son denetim): bu blok sipariş listesi YAZILDIKTAN SONRA çalışıyordu; alış rezervasyonundaki
  // iade (`tuketilen` düşüşü) bellekte kalıyor, hiç kaydedilmiyordu. Artık yazmadan önce (hesap saf; yazma aşağıda).
  // Artan malzeme rezervasyonu da SERBEST bırakır: geri gelen mal aslında tüketilmemiştir.
  // Bunu atlarsak rezervasyon "kullanıldı" görünür ve o sipariş için stokta duran malzeme
  // ikinci kez talep edilmiş gibi hesaplanır.
  if (siparis.rezervasyonSiparisId && iadeListesi.length > 0) {
    iadeListesi.forEach((i) => {
      const sSonuc = stokRezervasyonTuket(
        nextStokRez, siparis.rezervasyonSiparisId, i.urunId, i.renk, i.beden, i.miktar, +1
      );
      nextStokRez = sSonuc.defter;
      const kalanIade = i.miktar - sSonuc.dusulen;
      if (kalanIade > 0.0001) {
        const aSonuc = rezervasyonTuket(
          nextSiparislerRez, siparis.rezervasyonSiparisId, i.urunId, i.renk, i.beden, kalanIade, +1
        );
        nextSiparislerRez = aSonuc.yeniSiparisler;
      }
    });
  }

  // Bu üretim bir satış siparişi için rezerve edilmişti ama üretim bitene kadar o satış BAŞKA
  // şekilde (mevcut stoktan) zaten karşılanmış olabilir. Böyle bir çakışma varsa kullanıcıyı
  // açıkça bilgilendiriyoruz — üretilen mamul zaten genel stoğa eklendi (yukarıda), ekstra bir
  // işlem gerekmiyor, ama kullanıcının "neden fazla stok var" diye şaşırmaması için bunu belirtiyoruz.
  let rezervasyonUyarisi = "";
  // Kısmi teslimde kalan miktar açıkça söylenir; yoksa "eksik mi girdim" tereddüdü doğar.
  if (kismiMi) {
    rezervasyonUyarisi += ` — ${stokYuvarla(atama.miktar - sonucToplam)} çift ustada kaldı; aynı ustada açık iş olarak duruyor, sonra teslim alınabilir.`;
  }
  // FİRE ÖZETİ — hurda ve tamir sessiz kalmamalı; ikisi de maliyet ve teslim tarihi etkiler.
  if (hurdaAdet > 0) {
    rezervasyonUyarisi += ` — ⚠ ${hurdaAdet} çift HURDA (ücret ödenmedi, harcanan hammadde kayıp).` +
      ` Siparişi tamamlamak için ${hurdaAdet} çift yeniden başlatılmalı.`;
  }
  if (iadeListesi.length > 0) {
    const ozet = iadeListesi.map((i) => `${i.ad} ${i.miktar} ${i.birim || ""}`.trim()).join(", ");
    rezervasyonUyarisi += ` — artan stoğa döndü: ${ozet}`;
  }
  if (tamirAdet > 0) {
    const hedefler = Array.from(new Set(tamirListesi.map((t) => t.hedefProses))).join(", ");
    rezervasyonUyarisi += ` — ${tamirAdet} çift TAMİRE gönderildi (${hedefler}).`;
  }
  if (kapananRezervasyonlar.length > 0) {
    rezervasyonUyarisi += ` — rezervasyon kapandı: ${kapananRezervasyonlar.join(", ")}`;
  }
  if (rezervasyonsuzlar.length > 0) {
    // Rezervasyonu aşan tüketim, BAŞKA bir siparişin rezervesini yemiş olabilir. Sessiz kalırsa
    // eksik ancak o sipariş üretime girdiğinde ortaya çıkar.
    rezervasyonUyarisi += ` — ⚠ rezervasyon dışı tüketim: ${rezervasyonsuzlar.join(", ")}. Başka siparişlerin rezervesi etkilenmiş olabilir.`;
  }
  if (emirTamam && siparis.rezervasyonSiparisId) {
    const bagliSatis = siparisler.find((s) => s.id === siparis.rezervasyonSiparisId);
    if (bagliSatis) {
      const ilgiliKalemler = bagliSatis.kalemler.filter((k) => k.urunId === siparis.urunId && k.renk === siparis.renk);
      const hepsiKarsilanmis = ilgiliKalemler.length > 0 && ilgiliKalemler.every((k) => (k.karsilanan || 0) >= k.miktar);
      if (hepsiKarsilanmis) {
        rezervasyonUyarisi = ` — ⚠ Bu üretim "${bagliSatis.siparisNo}" siparişi için rezerve edilmişti, ama o sipariş üretim bitmeden önce zaten (stoktan) karşılanmış. Üretilen mamul genel stoğa eklendi, başka bir sipariş için kullanılabilir.`;
      }
    }
  }

  const mesaj = (emirTamam
      ? `${siparis.siparisNo} tüm prosesler tamamlandı — mamul stoğa eklendi`
      : acikTamirIleBekliyor
      ? `${siparis.siparisNo}: ${prosesAdi} teslim alındı${buAdimSonProsesMi ? " — sağlam çiftler mamul stoğa eklendi" : ""}; ${tamirAdet} çift tamirde — emir tamir teslim alınınca tamamlanır`
      : buAdimTamamlandiMi && nextProsesIlerleme[adimIndex].tamamlandiMi
      ? `${prosesAdi} adımı tamamen bitti${hareketOzet.length ? ` (${hareketOzet.join(", ")})` : ""}${buAdimSonProsesMi ? " — bu kısım mamul stoğa eklendi" : ""}`
      : `${atama.miktar} adetlik atama teslim alındı${hareketOzet.length ? ` (${hareketOzet.join(", ")})` : ""}${buAdimSonProsesMi ? " — bu kısım mamul stoğa eklendi" : ""}`)
    + rezervasyonUyarisi;

  // ---- YAZMA (eski yol) ----
  // Stok (hammadde çıkışı, mamul girişi), cari (işçilik), üretim (atamanın teslimi) ve — değiştiyse — sipariş (rezervasyon
  // iadesi) TEK ZARFTA (v1.728.0): v2'de satırları tek sunucu işlemiyle gider, biri düşüp öteki kalamaz.
  const eskiYoldanYaz = () => {
    // İşlem ÖNCESİ hâl (v1.744.165): kimlik çıkarma ve çakışmada yerelden geri alma bunu kullanır (aşağıdaki set'lerden önce yakalanır).
    const once = { stok, cariler, uretim, siparisler };
    // İşlemin kimlikleri (v1.744.165) set'lerden ÖNCE çıkarılır: sonuç (285) yalnız bunlara bağlanır; yeni hareketler fiş defteri
    // toplamasında yazma sonucu gelene kadar bekletilir (yukarıda `defterBekletmeBaslat`, 170 B9) — setStok toplamadan önce.
    const kimlikler = islemKimlikleri([
      { tablo: "urunler", eski: once.stok, yeni: nextStok }, { tablo: "cariler", eski: once.cariler, yeni: nextCariler },
      { tablo: "uretim", eski: once.uretim, yeni: nextUretim }, { tablo: "siparisler", eski: once.siparisler, yeni: nextSiparislerRez },
    ]);
    const hareketKimlikleri = islemHareketKimlikleri(kimlikler);
    defterBekletmeBaslat(hareketKimlikleri);
    setStok(nextStok);
    setCariler(nextCariler);
    setUretim(nextUretim);
    const teslimYazmalari = [
      { anahtar: "stok:items", tablo: "urunler", kayitlar: nextStok, etiket: "Stok kartları" },
      { anahtar: "cari:data", tablo: "cariler", kayitlar: nextCariler, etiket: "Cari kartları" },
      { anahtar: "uretim:siparisler", tablo: "uretim", kayitlar: nextUretim, etiket: "Üretim" },
    ];
    if (nextSiparislerRez !== siparisler) {
      setSiparisler(nextSiparislerRez);
      teslimYazmalari.push({ anahtar: "siparis:data", tablo: "siparisler", kayitlar: nextSiparislerRez, etiket: "Siparişler" });
    }
    // SONUÇ BEKLENİR (v1.744.155): eskiden yazma beklenmeden "teslim edildi" deniyordu — sunucu reddetse de, bağlantı düşse de.
    _sonIslemKimlikleri.set(siparis.id, kimlikler);
    const soz = birlikteYaz(teslimYazmalari).then((r) => {
      const sonuc = eskiYolYazmaSonucu(r, teslimYazmalari);
      const kesinCakisma = !!(sonuc && sonuc.kesin && sonuc.cakisma);
      defterBekletmeBitir(hareketKimlikleri, !kesinCakisma);
      if (kesinCakisma) {
        islemiYereldenGeriAl([
          { tablo: "urunler", set: setStok, eski: once.stok, yeni: nextStok }, { tablo: "cariler", set: setCariler, eski: once.cariler, yeni: nextCariler },
          { tablo: "uretim", set: setUretim, eski: once.uretim, yeni: nextUretim },
          ...(nextSiparislerRez !== once.siparisler ? [{ tablo: "siparisler", set: setSiparisler, eski: once.siparisler, yeni: nextSiparislerRez }] : []),
        ]);
      }
      return sonuc;
    }, (e) => { defterBekletmeBitir(hareketKimlikleri, true); throw e; });
    stokRezervasyonuYaz();
    return soz;
  };
  // GÜNCEL LİSTEYE FARK OLARAK (v1.713.1, 020 rezervasyonFarkiniUygula): kapanış listesi bayatsa (az önce silinen
  // üretimin satırları) bütün listeyi yazmak o satırları buluta geri getiriyordu.
  // `istek` (sunucu yolu): tablo yazması bekleyen deftere alındıktan sonra teslimin rezervasyon defteri girdisi silinir (Z3).
  // 1.744.247: defter girdisi yazma sunucuya ULAŞINCA silinir (eskiden deftere alınınca siliniyordu: bekleyen yazma 178 kurulduktan sonra
  // gidince tüketimi yok sayılıyor, girdi de silinmiş olduğundan kayboluyordu). Düşerse girdi kalır; 079 turu tamamlar.
  const stokRezervasyonuYaz = (istek) => {
    if (nextStokRez === stokRezervasyonlari) { if (istek) rezTuketimOnarimSil(istek); return; }
    const fark = rezTuketimFarki(stokRezervasyonlari, nextStokRez);   // 1.744.247: girdi yalnız yazma ETKİLİYSE silinir (078 `rezYazmasiEtkiliMi`)
    setStokRezervasyonlari((onceki) => {
      const guncel = rezervasyonFarkiniUygula(onceki, stokRezervasyonlari, nextStokRez);
      if (guncel !== onceki) yazimiIzle(tabloYaz("stokrez:data", "stok_rezervasyonlari", guncel), "Stok rezervasyonları", guncel)
        .then(async (s) => { if (istek && s && s.ok !== false && await rezYazmasiEtkiliMi(fark)) rezTuketimOnarimSil(istek); });
      else if (istek) rezYazmasiEtkiliMi(fark).then((e) => { if (e) rezTuketimOnarimSil(istek); });
      return guncel;
    });
  };

  // ---- SUNUCU YOLU (tek fiş) ----
  // Satırı olmayan teslim (reçetesiz ara adım, ücretsiz iş) fiş doğurmaz: yalnız üretim kaydı değişir, eski yoldan gider.
  if (sunucuYolu) {
    const hazirlik = uretimTeslimSunucuYuku({
      siparis, prosesAdi, atamaFisAdi: fisNo, eskiStok: stok, yeniStok: nextStok, eskiCariler: cariler, yeniCariler: nextCariler,
      eskiUretim: uretim, yeniUretim: nextUretim, eskiSiparisler: siparisler, yeniSiparisler: nextSiparislerRez,
      kullaniciAd: damgaKullaniciAdi() || null, istek: uid("fis"),
    });
    if (!hazirlik.bos) {
      return uretimTeslimSunucuyaKes({ hazirlik, siparis, atamaId, nextUretim, stokRezervasyonuYaz, rezFarki: rezTuketimFarki(stokRezervasyonlari, nextStokRez),
        bolumMesaji, mesaj, prosesAdi, bolumTahakkuku });
    }
  }
  // ESKİ YOL KAPISI (v1.744.155, yukarıda `eskiYolReceteKapisi`): reçeteye bağlı tüketim bulut kipinde eski yoldan ASLA yazılamaz —
  // yerelde uygulanmadan, hiçbir şey yazılmadan durulur (sunucuda yarım kayıt — atama + işçilik var, stok yok — oluşmaz).
  const _kapi = eskiYolReceteKapisi(stok, nextStok);
  if (_kapi) return olmadi(`Teslim kaydedilmedi — ${_kapi}`, true);
  // ESKİ YOL SONUCU (v1.744.155): yazma beklenir. true → "teslim edildi"; YAZMA_BEKLIYOR → yerelde uygulandı, bekleyen defterde, bağlantı
  // gelince kendiliğinden gider ("Cihazda bekliyor — yeniden okutmayın"; "kaydedilmedi" DEĞİL); kesin ret → "kaydedilmedi" ve neden.
  return eskiYoldanYaz().then((sonuc) => {
    if (sonuc === true) {
      if (bolumMesaji) showToast(bolumMesaji);
      showToast(mesaj);
      return true;
    }
    if (sonuc === YAZMA_BEKLIYOR) {
      sonTeslimHatasi = `${CIHAZDA_BEKLIYOR}. Teslim bu cihazda kayıtlı, buluta henüz gitmedi; bağlantı gelince kendiliğinden gönderilecek.`;
      gunlukYaz(`Üretim teslimi cihazda bekliyor (${siparis.siparisNo}): buluta yazılamadı, bekleyen defterde`, "uretim", { uretimId: siparis.id, atamaId });
      showToast(`${siparis.siparisNo} · ${sonTeslimHatasi}`);
      return YAZMA_BEKLIYOR;
    }
    // ÇAKIŞMA = GERÇEKTEN BAŞKA CİHAZ (v1.744.165): bu cihazın yanıtı kaybolan yazması artık yazım kimliğinden tanınıyor (040) ve buraya
    // gelmiyor; teslim yerelden geri alındı (yukarıda) — iş elde açık, ekran yoklamayla birkaç saniyede güncel hâle geçer.
    sonTeslimHatasi = sonuc.cakisma
      ? `sunucuda bu teslimin ${KAYIT_TABLO_ADI[sonuc.tablo] || "kayıtlarından biri"} az önce başka bir cihazda değişti; teslim gönderilmedi ve bu cihazda geri alındı. Güncel durum birkaç saniye içinde ekrana gelir (gelmezse sayfayı yenileyin); sonra gerekiyorsa yeniden okutun.`
      : sonuc.kismi
      ? `sunucu teslimin bir satırını reddetti (${String(sonuc.hata || "bilinmeyen hata").slice(0, 200)}); o satır gönderilmedi, inceleme bekliyor (üstteki şerit). Teslim eksik — kendiliğinden tamamlanmayacak.`
      : `sunucu reddetti (${String(sonuc.hata || "bilinmeyen hata").slice(0, 200)}). Kayıt kendiliğinden gönderilmeyecek; sayfayı yenileyip kontrol edin.`;
    sonTeslimEksik = !!sonuc.kismi;
    gunlukYaz(`Üretim teslimi kaydedilmedi (${siparis.siparisNo}): ${sonTeslimHatasi}`, "uretim", { uretimId: siparis.id, atamaId });
    showToast(`Teslim kaydedilmedi — ${sonTeslimHatasi}`);
    return false;
  });
}, [stok, cariler, uretim, siparisler, tanimlar, showToast, stokRezervasyonlari, uretimTeslimSunucuyaKes]);

  // KURAL TESPİTİ (v1.744.128): hesap başlamadan sunucunun tüketim kuralı sorulur (050 `receteTuketimKesin`). Okunamazsa teslim
  // BAŞLAMAZ: dönüş false + neden (`sonTeslimHatasi`, atölye / barkod günlüğü) + bildirim — teslimin öteki retleriyle aynı sözleşme.
  // Bütün çağıranlar (kart, atölye, barkod) sonucu zaten Promise olarak bekliyor.
  // ÇİFT OKUTMA KİLİDİ (v1.744.141): kural sorgusu beklenirken aynı atamanın ikinci teslimi hesap yapmasın. Kilit beklemeden ÖNCE kurulur,
  // sonuç belli olunca bırakılır; ikinci çağrı `ISLEM_SURUYOR` döner (ölçüm: önceden barkod ikinci okutmada "TESLİM KAYDEDİLMEDİ … İş
  // elinizde açık" yazıyordu, oysa ilk teslim kaydediliyordu). `teslimSuruyorRef` (sunucu yolu, fiş kesilirken) yerinde kalır.
  return useCallback(async (uretimId, prosesAdi, atamaId, ...kalan) => {
    if (teslimKilidiRef.current.has(atamaId)) { sonTeslimHatasi = "Bu teslim zaten gönderiliyor — yanıt bekleniyor"; return ISLEM_SURUYOR; }
    teslimKilidiRef.current.add(atamaId);
    sonTeslimEksik = false;
    try {
      try { await receteTuketimKuraliniTazele(); }
      catch (e) { sonTeslimHatasi = String((e && e.message) || e); showToast(sonTeslimHatasi); return false; }
      // FİŞ DEFTERİ KAPISI (v1.744.172, D3a — 078 `fisDefteriTeslimEngeli`): hesap ve ekran değişikliğinden ÖNCE. Fiş defteri kullanılamıyorsa
      // eski yola (ayrı istekler, yarım kalabilir) düşülmez; hiçbir yerel / sunucu değişikliği yapılmadan durulur.
      const _fisEngeli = await fisDefteriTeslimEngeli();
      if (_fisEngeli) {
        sonTeslimHatasi = `Teslim kaydedilmedi — ${_fisEngeli}`;
        showToast(sonTeslimHatasi);
        gunlukYaz(`Üretim teslimi durdu (fiş defteri kullanılamıyor): ${_fisEngeli.slice(0, 160)}`, "uretim", { uretimId, atamaId });
        return false;
      }
      return await uretimProsesAtamaTeslimAl(uretimId, prosesAdi, atamaId, ...kalan);
    } finally {
      teslimKilidiRef.current.delete(atamaId);
    }
  }, [uretimProsesAtamaTeslimAl, showToast]);
}
