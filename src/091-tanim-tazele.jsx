// ================= TANIMLARI SUNUCUDAN TAZELE + CİHAZ KİMLİĞİ (v1.744.16) =================
//
// Kullanıcı (11 Kasım, günlük 20:19 "Bilinmeyen — Tanımlar bulutla birleştirildi: başka cihazda eklenen 81 öğe korundu"):
// giriş ekranında sabahtan bekleyen bir cihaz akşam bağlantı gelince sabahki tanım kopyasıyla kendiliğinden yazdı. Kurallar:
//   · otomatik tanım yazmadan önce (100 `otomatikTanimYaz`) ve bekleyen tanım kaydını yeniden göndermeden önce tanımlar BAYATSA
//     (030 `tanimlarTazeMi`: bağlantı geri geldi / uzun süre arka plan / son okuma 5 dk'dan eski) sunucudan okunur;
//   · OKUMA BAŞARISIZSA YAZMA YOK (null döner, çağıran vazgeçer);
//   · okunan hâl ekrandakiyle UZLAŞTIRILIR (089 `tanimlarUzlastir`, taban üstünden üç yönlü): bu cihazdaki gerçek kullanıcı
//     değişikliği kaybolmaz, başka cihazın eklediği / değiştirdiği / sildiği öğe korunur — eski kopya bütünüyle gönderilmez.
// Bu dosya App'e bağlı değil: `mevcut` verilir, uzlaşmış hâl döner; ekranı App günceller.

// Döner: { tanimlar, ozet } | null (okunamadı). Okuma başarılıysa taban = sunucu hâli, tazelik işareti yenilenir.
async function tanimlariSunucudanTazele(mevcut, secenek) {
  if (!supabaseAcikMi()) return { tanimlar: mevcut, ozet: null };
  let bulut;
  try {
    const r = await supabaseIstek("tanimlar?id=eq.tekil&select=veri");
    bulut = Array.isArray(r) && r[0] ? r[0].veri : null;
  } catch (e) {
    // SINAMA ANAHTARI (`__tanimTazelemeSerbest`, test/ortak.js): senaryolar ağsız koşar, sunucu hiç okunamaz — otomatik tanım
    // tamamlamalarını (işçilik kartı, logo, kod onarımı) ölçen eski senaryolar için okuma "fark yok" sayılır. Yazma yine
    // tekilYaz'ın okumasına takılır (deftere düşer). Kapının kendisini ölçen senaryo (yazma-kapisi) anahtarsız koşar.
    if (typeof window !== "undefined" && window.__tanimTazelemeSerbest) return { tanimlar: mevcut, ozet: null };
    console.warn("Tanımlar sunucudan tazelenemedi — otomatik tanım yazması yapılmadı:", e);
    return null;
  }
  // TABAN YOKSA (açılışta sunucu okunamamış, saklı taban da yok) iki yönlü birleştirmede AYNI KİMLİKTE bu cihaz kazanıyordu:
  // eski kopya, başka cihazın değiştirdiği adı / kodu geri alırdı. Taban kurulur (`tabansizTaban`):
  //   · bekleyen tanım kaydı YOK → bu cihazda gönderilmemiş gerçek değişiklik yok (internetsiz kayıt girilmez; düşen kullanıcı
  //     yazması deftere ve saklı tabana iner) → taban = yerel hâl: sunucunun her farkı (ekleme / değişiklik / silme) uygulanır;
  //   · bekleyen VAR ama tabanı saklanmamış (açılış göçü sunucu okunamazken düştü, ya da eski sürümün kaydı) → yalnız bu
  //     cihazda olan öğeler "bu cihazın eklediği" sayılır ve kalır; ortak kimlikte sunucu hâli esas (eski kopya geri almaz).
  let taban = tekilTabanOku("tanimlar");
  if (taban === undefined && bulut) {
    const bekleyenVar = typeof bekleyenYazmalariOku === "function" && !!bekleyenYazmalariOku()["tanimlar:data"];
    //   · bekleyen VAR ve taban KAYBOLMUŞ (vardı, saklanamadı — 030 `tanimTabanKayipMi`) → `tanimKayipTaban`: ortak kayıttaki her fark
    //     çakışmadır; aşağıdaki denetim uzlaştırmayı ve yazmayı durdurur, kullanıcıya sorulur (sunucu sessizce esas alınmaz).
    // 7-0a tamamlama T0: bekleyen VAR ama taban yok → her durumda taban kayıp kuralı (030 `tanimSurumlu` ile aynı). Tabansız kural
    // (ortak kimlikte sunucu esas) bekleyen GERÇEK düzenlemeyi sessizce düşürüyordu.
    taban = bekleyenVar ? tanimKayipTaban(mevcut, bulut) : mevcut;
    // KURULAN TABAN BELLEĞE DE YAZILIR (v1.744.66 — tanı: stok-v2/guvenlik/81). Eskiden yalnız bu işlevin yerel değişkenindeydi:
    // aşağıdaki çakışma dalı "taban olduğu gibi kalsın, yazma çakışmayı kendi bulur" diyerek dönünce yazma (030 `tanimSurumlu`)
    // TABANSIZ kalıyor, tabansızken çakışma görülemiyor ve iki yönlü birleştirmede aynı kimlikte bu cihaz kazanıyordu — başka
    // cihazın ad / kod değişikliği eski kopyayla SESSİZCE geri alınıyordu. Yazma artık bu işlevin gördüğü tabanla karşılaştırır.
    tekilTabanAyarla("tanimlar", taban);
  }
  // ÇAKIŞMA VARSA UZLAŞTIRMA YOK (v1.744.48 — test/inceleme/ekran-tanim-tazele.js T4). Bekleyen tanım kaydı yeniden gönderilirken
  // (100, `secenek.cakismaKontrol`) bu cihazın bekleyen değişikliği ile başka cihazın bu arada yaptığı değişiklik AYNI öğedeyse,
  // aşağıdaki uzlaştırma bu cihazı kazandırıp TABANI sunucu hâline çekiyordu → ardından gelen sürüm koşullu yazma (030) çakışmayı
  // göremiyor, bu cihaz öbürünü SESSİZCE eziyordu (çakışma şeridi hiç çıkmıyordu). Çakışma varken ekran ve taban OLDUĞU GİBİ bırakılır;
  // yazma çakışmayı kendi bulur, değişiklik "inceleme"ye düşer, kullanıcıya sorulur ("Benimkini uygula" / "Sunucudakini al").
  // HER TAZELEMEDE (v1.744.66): otomatik tanım işi (işçilik kartı vb.) bekleyen işten ÖNCE sıraya girerse aynı uzlaştırmayı
  // denetimsiz yapıp tabanı sunucuya çekiyordu — sıra hangisi olursa olsun çakışma varken ekran ve taban yerinde kalır.
  if (bulut && taban !== undefined && typeof tanimCakismalari === "function"
      && tanimCakismalari(mevcut, bulut, taban).length > 0) {
    tanimlarOkundu();
    return { tanimlar: mevcut, ozet: null, cakisma: true };
  }
  const u = tanimlarUzlastir(mevcut, bulut, taban, tanimSilinenleriOku());
  if (bulut) tekilTabanAyarla("tanimlar", bulut);
  tanimlarOkundu();
  return { tanimlar: u.tanimlar, ozet: u };
}

// Yerel hâlden, kimlikli listelerde yalnız sunucuda da OLAN öğeleri tutan taban (yukarıdaki ikinci durum). Kimliksiz alanlar
// (firma bilgileri, ayarlar) yerel hâlden: onlarda bu cihaz kazanmaz, sunucu farkı uygulanır.
function tabansizTaban(yerel, bulut) {
  const t = { ...(yerel || {}) };
  Object.keys(t).forEach((alan) => {
    const y = t[alan]; const b = (bulut || {})[alan];
    if (!Array.isArray(y) || !y.length || !y.every((x) => x && typeof x === "object" && x.id)) return;
    // SUNUCUDA BU LİSTE HİÇ YOKSA taban da "yok": yerel öğeler bu cihazın eklediğidir (boş taban listesi çakışma hesabında
    // "sunucu listeyi sildi, bu cihaz değiştirdi" sanılıyordu — açılışta üretilen varsayılan "Özel Kod 1" kaydıyla ölçüldü).
    if (b === undefined || b === null) { delete t[alan]; return; }
    const bulutta = new Set((Array.isArray(b) ? b : []).filter((x) => x && x.id).map((x) => x.id));
    // BAŞKA CİHAZDA GERÇEKTEN SİLİNMİŞ ÖĞE (sunucunun silinenler defterinde, `__silinenler`) tabanda KALIR: "tabanda var, sunucuda
    // yok, bu cihazda değişmemiş" = silme uygulanır. Tabandan çıkarılsaydı "bu cihazın eklediği yeni öğe" sayılır, silinen kayıt
    // sunucuda YENİDEN oluşurdu. Defterde olmayan, yalnız bu cihazda bulunan öğe ise bu cihazın yenisidir ve kalır.
    const silinmis = (bulut && bulut.__silinenler && typeof bulut.__silinenler === "object") ? bulut.__silinenler : {};
    t[alan] = y.filter((x) => bulutta.has(x.id) || silinmis[x.id]);
  });
  return t;
}

// TABAN KAYBOLMUŞKEN TABAN (v1.744.66). Bu cihazın bekleyen GERÇEK değişikliği olabilir ama hangi öğede olduğu bilinemez (taban
// saklanamadı). Taban, iki tarafın ÜZERİNDE ANLAŞTIĞI kısımdır: ortak kimlikli öğede yalnız iki tarafta AYNI olan alanlar; farklı
// alan tabanda YOKTUR → çakışma hesabı (089) "iki taraf da tabandan farklı" der ve o alanı listeler ("renkler › Siyah › ad").
// Yalnız bir tarafta olan alan çakışma değildir (öbür tarafın eklediği). Kimliksiz üst alanlarda (ayarlar, firma bilgisi) da aynı
// kural. Yalnız bu cihazda olan öğe ve sunucunun silinenler defteri `tabansizTaban` ile aynı. Otomatik alanlar (sayaçlar, silinenler
// defteri) birleştirmenin kendi kuralıyla gider. Saf.
function tanimKayipTaban(yerel, bulut) {
  const t = tabansizTaban(yerel, bulut);
  const es = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  const duz = (o) => o && typeof o === "object" && !Array.isArray(o);
  const ortak = (y, b) => { const o = {}; Object.keys(y).forEach((k) => { if (k in b ? es(y[k], b[k]) : true) o[k] = y[k]; }); return o; };
  const kimlikli = (d) => Array.isArray(d) && d.length > 0 && d.every((x) => x && typeof x === "object" && x.id);
  Object.keys(t).forEach((alan) => {
    if (alan === "__silinenler" || alan === "kodSayaclari") return;
    const y = (yerel || {})[alan]; const b = (bulut || {})[alan];
    if (b === undefined || b === null) { delete t[alan]; return; }   // sunucuda yok: bu cihazın eklediği — taban da "yok"
    if (kimlikli(t[alan]) && Array.isArray(b)) {
      const bH = new Map(b.filter((x) => x && x.id).map((x) => [x.id, x]));
      t[alan] = t[alan].map((x) => (bH.has(x.id) && duz(x) && duz(bH.get(x.id)) ? ortak(x, bH.get(x.id)) : x));
    } else if (duz(y) && duz(b)) t[alan] = ortak(y, b);
    else if (!es(y, b)) delete t[alan];
  });
  return t;
}

// CİHAZ KİMLİĞİ (günlük için): bu tarayıcıya bir kez rastgele verilir (`cihaz:kimlik`, yerel). Kişisel veri / oturum anahtarı
// DEĞİL — yalnız "aynı cihaz mı?" sorusuna cevap; kullanıcı girmeden (giriş ekranında) yapılan işin hangi cihazdan geldiği görünsün.
const CIHAZ_KIMLIK_ANAHTARI = "cihaz:kimlik";
let _cihazKimligi = null;
function cihazKimligi() {
  if (_cihazKimligi) return _cihazKimligi;
  try {
    let k = window.localStorage.getItem(CIHAZ_KIMLIK_ANAHTARI);
    if (!k) { k = `cihaz-${Math.random().toString(36).slice(2, 8)}`; window.localStorage.setItem(CIHAZ_KIMLIK_ANAHTARI, k); }
    _cihazKimligi = k;
  } catch (e) { _cihazKimligi = "cihaz-bilinmiyor"; }
  return _cihazKimligi;
}
// Kısa cihaz tarifi (tarayıcı ailesi + dokunmatik mi): "Chrome · dokunmatik". Kimlik bilgisi değil.
function cihazTarifi() {
  try {
    const ua = String(navigator.userAgent || "");
    const tarayici = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : /Firefox\//.test(ua) ? "Firefox" : "tarayıcı";
    const tur = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? "tablet" : /Mobile|iPhone|Android/i.test(ua) ? "telefon" : "bilgisayar";
    return `${tarayici} · ${tur}`;
  } catch (e) { return ""; }
}
