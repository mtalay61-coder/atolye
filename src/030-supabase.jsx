// =============================================================================================
// SUPABASE BAĞLANTISI
//
// Aşağıdaki iki değeri Supabase panelinden alıp yapıştırın: Settings > API Keys
//   · Project URL      -> https://xxxxx.supabase.co
//   · Publishable key  -> sb_publishable_...
//
// Publishable anahtar GİZLİ DEĞİLDİR; tarayıcıda çalışan koda gömülmek üzere tasarlanmıştır.
// Güvenlik, anahtarı saklamakla değil, veritabanındaki satır seviyesi yetkiyle (RLS) sağlanır.
// SECRET anahtarı buraya ASLA yazmayın — o bütün güvenlik kurallarını atlar.
//
// Boş bırakılırsa uygulama eskisi gibi tarayıcı deposuyla çalışmaya devam eder; hiçbir şey bozulmaz.
//
// FİRMA BAĞLANTISI (v1.642.0 — kullanıcı: "Uygulamayı pazarlamak için nasıl yapmalıyım?" → "Başla"). Aynı uygulama
// birden çok firmaya satılacak; HER FİRMANIN AYRI Supabase projesi var (veri karışma riski sıfır, bir firmanın
// kuralı/yedeği ötekine dokunmaz). Hangi projeye bağlanılacağı CİHAZDA seçili firmadan (`firma:secim`) okunur;
// seçim yoksa uygulama AÇILMAZ, firma kodu sorulur (v1.643.0, kullanıcı: "benim kullandığım dahil herkeste istensin";
// kapı 100 AtolyeERP'de). VARSAYILAN_FIRMA yalnız iki yerde kalıyor: kapı kapalıyken sabitlerin bir değeri olsun diye
// ve "seçimsiz cihazın yerel verisi hangi projeye ait" sorusunun cevabı olarak (v1.642 öncesi hep ana proje — ilk
// seçimde aynı proje seçilirse veri taşınmaz, yerinde kalır). Seçim 032-firma'daki pencereden yapılır (firma kodu ya da adres + anahtar) ve sayfa yeniden yüklenir:
// bağlantı açılışta BİR KEZ çözülür ve sabittir — çalışırken başka projeye kaymak bellekteki veriyi öteki firmaya
// yazdırabilirdi.
// Bu bölüm 030'un başında ve yalnız düz fonksiyon + sabit kullanıyor: SUPABASE_URL dosya yüklenirken hesaplanıyor,
// sonraki dosyalardaki `const`lar o an henüz tanımlı değil.
const VARSAYILAN_FIRMA = Object.freeze({
  kod: "",
  url: "https://mqdgucoomgqcvhvgixbl.supabase.co",
  anahtar: "sb_publishable_MKOjcTQ8Dod9Ofh-P-V-uA_3kKm_Ei2",
});
const FIRMA_SECIM_ANAHTARI = "firma:secim";

// Supabase proje adresi: yalnız https://<ref>.supabase.co. Serbest adres kabul edilmez — kullanıcıyı sahte bir
// sunucuya yönlendirip şifresini oraya yazdırmak (oltalama) bir bağlantıyla mümkün olurdu.
function firmaAdresiGecerli(url) {
  return /^https:\/\/[a-z0-9]{8,40}\.supabase\.co$/.test(String(url || ""));
}
// Anahtar: yalnız AÇIK (publishable / eski "anon" JWT) anahtar. SECRET anahtar (sb_secret_ ya da service_role JWT)
// bütün güvenlik kurallarını atlar — biri yanlışlıkla yapıştırırsa cihaza kaydedilmeden REDDEDİLİR. Sonuç: null =
// geçerli, metin = ret sebebi.
function firmaAnahtariSorunu(anahtar) {
  const a = String(anahtar || "").trim();
  if (!a) return "Anahtar boş";
  if (/^sb_secret_/i.test(a)) return "Bu GİZLİ (secret) anahtar — asla kullanılmaz. Supabase > Settings > API Keys'teki Publishable anahtarı girin.";
  if (/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(a)) return null;
  const parca = a.split(".");
  if (parca.length === 3) {
    try {
      const yuk = JSON.parse(atob(parca[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (yuk && yuk.role === "anon") return null;
      if (yuk && yuk.role === "service_role") return "Bu service_role (gizli) anahtar — asla kullanılmaz. anon / publishable anahtarı girin.";
    } catch (e) { /* çözülemeyen JWT: aşağıda reddedilir */ }
  }
  return "Anahtar tanınmadı — Supabase > Settings > API Keys'teki Publishable anahtarı (sb_publishable_…) girin.";
}
function firmaBaglantisiGecerli(f) {
  return !!(f && firmaAdresiGecerli(f.url) && !firmaAnahtariSorunu(f.anahtar));
}
// Cihazdaki seçim; bozuk ya da geçersizse yok sayılır (varsayılana düşer — sessizce yanlış projeye değil).
function firmaSecimiOku() {
  try {
    const h = typeof localStorage !== "undefined" && localStorage ? localStorage.getItem(FIRMA_SECIM_ANAHTARI) : null;
    const f = h ? JSON.parse(h) : null;
    // DEMO FİRMA (v1.645.0, 034): bulut YOK — adres/anahtar boş, `supabaseAcikMi()` false, uygulama yalnız bu
    // cihazın kendi (firma başına ayrı) yerel deposuyla çalışır. Gerçek veri değil; örnek veri 034'te yüklenir.
    if (f && f.demo === true) return { kod: "demo", demo: true, url: "", anahtar: "", ad: "" };
    return firmaBaglantisiGecerli(f) ? { kod: String(f.kod || ""), url: f.url, anahtar: String(f.anahtar).trim(), ad: f.ad || "" } : null;
  } catch (e) { return null; }
}
const AKTIF_FIRMA = firmaSecimiOku() || VARSAYILAN_FIRMA;
const SUPABASE_URL = AKTIF_FIRMA.url;
const SUPABASE_ANAHTAR = AKTIF_FIRMA.anahtar;

const supabaseAcikMi = () => !!(SUPABASE_URL && SUPABASE_ANAHTAR);

// =============================================================================================
// KİMLİK DOĞRULAMA
//
// SORUN: publishable anahtar HTML'in içinde ve RLS `anon` rolüne tam yetki veriyor. Yani dosyayı
// eline geçiren herkes — e-postayla gönderilmiş, USB'de taşınmış ya da sayfa kaynağını açmış —
// veritabanının tamamını dünyanın herhangi bir yerinden okuyup yazabilir. Atölye ağında bu kabul
// edilebilirdi; uzaktan erişim açılacaksa edilemez.
//
// Ayrıca uygulamanın kendi giriş ekranı GÖRSEL bir kontroldü: şifreyi tarayıcı karşılaştırıyordu
// ve şifreler `tanimlar.kullanicilar[].sifre` alanında DÜZ METİN olarak buluta gidiyordu.
//
// ÇÖZÜM: Supabase Auth. Kullanıcı giriş yapınca sunucudan süreli bir jeton alıyor; bütün istekler
// artık o jetonla imzalanıyor. Şifre sunucuda doğrulanıyor, tarayıcıya hiç inmiyor.
//
// İKİ AŞAMALI AÇILIŞ — bilerek:
//   1. AŞAMA (bu sürüm): uygulama jeton kullanmaya başlar, RLS'e DOKUNULMAZ. Bir şey ters giderse
//      anon yolu hâlâ açık olduğu için atölye durmaz.
//   2. AŞAMA (rls-kimlik.sql): birinci aşamanın beş bilgisayarda da çalıştığı doğrulandıktan
//      SONRA anon yetkisi kaldırılır. Bu sırayı bozmak, tek bir hatada beş bilgisayarı birden
//      veritabanından koparır.
let _oturum = null;              // { erisim, yenileme, sonaErme, email }
let _yenilemeIslemi = null;      // paralel isteklerin paylaştığı tek yenileme sözü
const OTURUM_ANAHTARI = "atolye:oturum";

function oturumOku() {
  try { const h = localStorage.getItem(OTURUM_ANAHTARI); return h ? JSON.parse(h) : null; }
  catch (e) { return null; }
}
function oturumYaz(o) {
  _oturum = o;
  _oturumOkundu = true;
  try {
    if (o) localStorage.setItem(OTURUM_ANAHTARI, JSON.stringify(o));
    else localStorage.removeItem(OTURUM_ANAHTARI);
  } catch (e) { /* depo dolu ya da kapalı: oturum bellekte yaşamaya devam eder */ }
}
// KAYITLI OTURUM İLK İSTEKTE OKUNUR (v1.609.0 — kullanıcı: "ilk açılışta 'buluta yazılamadı: muhasebe' yapıyor, sonra
// gidiyor"): `oturumBaslat` yükleme akışının ortasında çağrılıyor; açılışta ondan ÖNCE koşan yazmalar (döviz kuru
// güncellemesi muhasebeyi hemen yazıyor) `_oturum` boşken anonim gidip 401/42501 alıyordu. Jeton isteyen her yer
// (`gecerliJeton`) oturum hiç okunmadıysa önce depodan okur; çıkış (`oturumYaz(null)`) "okundu" sayılır ki eski
// oturum geri gelmesin.
let _oturumOkundu = false;
function oturumBaslat() { _oturum = oturumOku(); _oturumOkundu = true; return _oturum; }

// Kullanıcı adından e-posta türetir. Supabase Auth e-posta istiyor ama atölyede kimsenin
// kurumsal adresi yok; `@atolye.local` gerçek posta kutusu değil, yalnızca tekil bir kimlik.
// Türkçe harfler ASCII'ye indiriliyor: e-posta alanı onları kabul etmiyor.
// GÖRÜNEN AD (1.744.978, 249 §16.33 — pilotta kullanıcı menüsü "?" gösteriyordu): kaydında `ad` alanı olmayan kullanıcı (pilot yöneticisi
// yalnız `kullaniciAdi` + `eposta` ile kurulmuş) için YALNIZ EKRANDA kullanıcı adı gösterilir. Kaynak, sunucudan okunan Tanımlar kaydı
// (jeton ya da yazılan giriş metni DEĞİL). Kayda yazılmaz; damga/iz adları bundan etkilenmez. E-posta gizli bilgi — gösterilmez.
function kullaniciGorunenAdi(k) {
  if (!k) return "";
  return String(k.ad || "").trim() || String(k.kullaniciAdi || "").trim();
}

function kullaniciEposta(k) {
  if (k && k.eposta) return k.eposta;
  const harita = { "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u" };
  // SIRA ÖNEMLİ: önce küçült, sonra eşle. Ters sırada büyük Ş/Ç/Ğ/Ö/Ü eşlemeye takılmıyor,
  // küçültüldükten sonra da ASCII süzgecinde siliniyordu: "Şükrü Çağ" -> "ukruag" oluyordu.
  // İki farklı kullanıcı aynı e-postaya düşebilirdi.
  const sade = String((k && k.kullaniciAdi) || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşü]/g, (h) => harita[h] || h)
    .replace(/[^a-z0-9._-]/g, "");
  return `${sade}@atolye.local`;
}

async function authIstek(yol, govde) {
  const yanit = await fetch(`${SUPABASE_URL}/auth/v1/${yol}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANAHTAR, "Content-Type": "application/json" },
    body: JSON.stringify(govde),
  });
  const veri = await yanit.json().catch(() => null);
  if (!yanit.ok) {
    throw new Error((veri && (veri.error_description || veri.msg || veri.message)) || `HTTP ${yanit.status}`);
  }
  return veri;
}

function oturumKur(veri, email) {
  oturumYaz({
    erisim: veri.access_token,
    yenileme: veri.refresh_token,
    // 60 saniye pay bırakılıyor: jeton tam istek yolda iken dolarsa gereksiz 401 yenir.
    sonaErme: Date.now() + Math.max(0, (veri.expires_in || 3600) - 60) * 1000,
    email: email || (veri.user && veri.user.email) || "",
  });
}

async function supabaseGiris(email, sifre) {
  const veri = await authIstek("token?grant_type=password", { email, password: sifre });
  oturumKur(veri, email);
  return _oturum;
}

function supabaseCikis() { oturumYaz(null); }
// BULUT OTURUMUNUN KİMLİĞİ (1.744.977 — pilot olayı 21 Aralık, 249 §16.28): ekrandaki kullanıcı (`oturum:aktif` / App `aktifKullanici`)
// ile isteklerin jetonu (`atolye:oturum`) AYRI anahtarlarda; ikisinin aynı kişiye ait olduğu hiçbir yerde denetlenmiyordu. ÖLÇÜLDÜ
// (test/senaryo-giris-oturum.js S2): `oturum:aktif` depo, jeton Yönetici iken uygulama depo ekranıyla açıldı ve BÜTÜN istekler —
// urunler / cariler / gunluk yazmaları dahil — Yönetici jetonuyla gitti. Bu işlev jetonun e-postasını verir (küçük harf; jeton yoksa null);
// App açılışta ve çalışırken ekran kullanıcısının e-postasıyla karşılaştırır (100 `kimlikTutarliMi`).
function bulutOturumEpostasi() {
  const o = _oturumOkundu ? _oturum : oturumOku();
  return o && o.email ? String(o.email).toLowerCase() : null;
}

// ---- SÜRÜM DUYURUSU (kullanıcı, 14 Eylül: "her defasında ayrı HTML geliyor, tek tek atmak
// zorundayız; son uygulamada güncel sürüm eklense, içeri giren günceli indirse") ----------------
//
// Yayınlanan sürüm bilgisi buluttaki `surum` tablosunda tek satır olarak duruyor:
//   { surum: "1.279.0", url: "…", not: "…", zaman: ISO }
// Yönetici yeni HTML'i bir yere (Supabase Storage, Drive, şirket sitesi — fark etmez) yükleyip
// Tanımlar'dan bu üç alanı yazıyor. Herkesin uygulaması açılışta okuyup KENDİ sürümüyle
// karşılaştırıyor; yenisi varsa üstte bir şerit ve indirme bağlantısı çıkıyor. Kimseye dosya
// göndermek gerekmiyor.
//
// Okuma anahtarla yapılıyor (giriş gerekmez): sürüm bilgisi gizli değil ve giriş ekranından önce
// de görünmeli — eski sürümle girilemeyen bir durumda güncelleme yolunu göstermek gerekiyor.
async function yayinlananSurumuOku() {
  if (!supabaseAcikMi()) return null;
  try {
    const satirlar = await supabaseTumSatirlar("surum");
    return (satirlar[0] && satirlar[0].veri) || null;
  } catch (e) {
    return null;   // tablo yoksa ya da ağ yoksa: sessiz — güncelleme şeridi çıkmaz
  }
}

// YAYINDAKİ SÜRÜM DOSYASI (25 Eylül, v1.447.0). Yayın artık GitHub'da birleştirmeyle yapılıyor ve
// buluttaki `surum` kaydı güncellenmiyor; başlatıcının (index.html) okuduğu `surum.json` ise her
// yayında güncel. Uygulama da aynı dosyayı, KENDİ KLASÖRÜNDEN okuyor. Yalnız http(s)'te: dosyadan
// (file://) açılmışsa göreli adres okunamaz, sessizce null.
async function yayinlananSurumuDosyadanOku() {
  if (typeof location === "undefined" || !/^https?:$/.test(location.protocol)) return null;
  try {
    const y = await fetch(new URL("surum.json", location.href).href + "?t=" + Date.now(), { cache: "no-store" });
    if (!y.ok) return null;
    const v = await y.json();
    return v && v.surum && v.url ? v : null;
  } catch (e) {
    return null;
  }
}

// İKİ KAYNAKTAN YENİ OLANI: surum.json (GitHub yayını) ve buluttaki kayıt (eski "GitHub'a yayınla"
// yolu). Hangisi daha yeni sürümü söylüyorsa o geçerli; biri okunamazsa diğeri.
async function guncelSurumuOku() {
  const [dosya, bulut] = await Promise.all([yayinlananSurumuDosyadanOku(), yayinlananSurumuOku()]);
  if (dosya && bulut) return surumDahaYeniMi(bulut.surum, dosya.surum) ? bulut : dosya;
  return dosya || bulut;
}

// OTOMATİK GEÇİŞ — kullanıcı (25 Eylül): "Yeni sürüm haber versin ve ona geçiş yapsın. Uygulama
// olarak girdikleri için eski sürüm çıkabilir veya otomatik geçsin."
// Geçiş yalnız http(s)'te ve yayındaki sürüm bizimkinden YENİYSE. DÖNGÜ KORUMASI: aynı sürüme bu
// sekmede bir kez geçiliyor (sessionStorage). Yayın yanlış kurulmuşsa (surum.json 1.447 der ama
// dosya içeride eski sürümse) sayfa kendini sonsuza kadar yenilemez; şerit çıkar, gerisi kullanıcıda.
function surumeOtomatikGec(v, mevcutSurum) {
  if (!v || !v.url || !surumDahaYeniMi(v.surum, mevcutSurum)) return false;
  if (typeof location === "undefined" || !/^https?:$/.test(location.protocol)) return false;
  const anahtar = "surumGecisi:" + v.surum;
  try {
    if (window.sessionStorage.getItem(anahtar)) return false;
    window.sessionStorage.setItem(anahtar, "1");
  } catch (e) {
    return false;   // koruma kaydı yazılamıyorsa geçiş de yok — döngü riski alınmıyor
  }
  location.replace(v.url);   // `replace`: geri tuşu eski sürüme dönmesin
  return true;
}

// "1.279.0" > "1.278.0" — sayı sayı karşılaştırma. Metin karşılaştırması "1.9" ile "1.10"u ters
// sıralardı; sürüm numaraları ikinci haneyi geçtiğinde bu kesin bir hata olurdu.
function surumDahaYeniMi(aday, mevcut) {
  const par = (v) => String(v || "").split(".").map((x) => parseInt(x, 10) || 0);
  const a = par(aday), b = par(mevcut);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0, y = b[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

// ---- E-POSTA GÖNDERİMİ (Supabase fonksiyonu `eposta`, bkz. supabase-eposta-fonksiyonu.ts) ----
// PDF base64 olarak gidiyor; SMTP ayarlarını fonksiyon Tanımlar'dan okuyor (şifre ağdan geçmez).
async function epostaGonder({ kime, konu, metin, dosyaAdi, pdfBase64 }) {
  if (!supabaseAcikMi()) return { tamam: false, hata: "Supabase bağlantısı tanımlı değil" };
  const jeton = await gecerliJeton();
  if (!jeton) return { tamam: false, hata: "Bulut oturumu yok — e-posta için bulut kimliğiyle giriş yapılmalı" };
  let yanit;
  try {
    yanit = await fetch(`${SUPABASE_URL}/functions/v1/eposta`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANAHTAR, Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify({ kime, konu, metin, dosyaAdi, pdfBase64 }),
    });
  } catch (e) {
    return { tamam: false, hata: "Fonksiyona ulaşılamadı: " + bulutGirisSebebi(e) };
  }
  if (yanit.status === 404) return { tamam: false, hata: "Supabase'de `eposta` fonksiyonu kurulu değil (bkz. supabase-eposta-fonksiyonu.ts)" };
  const metinY = await yanit.text().catch(() => "");
  let veri = null; try { veri = JSON.parse(metinY); } catch (e) { /* */ }
  if (veri && veri.tamam) return veri;
  if (veri && veri.hata) return { tamam: false, hata: veri.hata };
  if (/hello/i.test(metinY) && /message/i.test(metinY)) return { tamam: false, hata: "`eposta` fonksiyonu ŞABLON kodla çalışıyor — dosya yapıştırılıp Deploy edilmemiş." };
  return { tamam: false, hata: `Fonksiyon beklenmeyen yanıt verdi (HTTP ${yanit.status}): ${metinY.slice(0, 200) || "(boş)"}` };
}

// ---- BULUT KULLANICI İŞLEMLERİ (Supabase fonksiyonu `kullanici`, bkz. supabase-kullanici-fonksiyonu.ts)
//
// Kullanıcı (11 Eylül): "Supabase'e girmeden uygulamadan Supabase kullanıcısı yazamaz mıyız?"
// Hesap açmak gizli anahtar ister; anahtar HTML'e giremez (iki kez yapılan hata). İş, Supabase
// sunucusunda çalışan fonksiyona devredildi: uygulama OTURUM JETONUYLA çağırır, fonksiyon çağıranın
// Tanımlar'da Yönetici olduğunu doğrular, sonra hesabı açar / şifre değiştirir / siler.
//
// Oturum yoksa (yerel giriş) hiç çağrılmıyor: fonksiyon zaten 401 döner. Hata mesajı OLDUĞU GİBİ
// çağırana dönüyor (7z-45 dersi: sebep görünmezse panelde ne düzeltileceği bilinmez).
async function bulutKullaniciIslemi(islem, eposta, sifre) {
  if (!supabaseAcikMi()) return { tamam: false, hata: "Supabase bağlantısı tanımlı değil" };
  const jeton = await gecerliJeton();
  if (!jeton) return { tamam: false, hata: "Bulut oturumu yok — bu işlem için bulut kimliğiyle giriş yapılmalı" };
  let yanit;
  try {
    yanit = await fetch(`${SUPABASE_URL}/functions/v1/kullanici`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANAHTAR, Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify({ islem, eposta, sifre: sifre || undefined }),
    });
  } catch (e) {
    return { tamam: false, hata: "Fonksiyona ulaşılamadı: " + bulutGirisSebebi(e) };
  }
  if (yanit.status === 404) {
    return { tamam: false, hata: "Supabase'de `kullanici` fonksiyonu kurulu değil (bkz. supabase-kullanici-fonksiyonu.ts)" };
  }
  const metin = await yanit.text().catch(() => "");
  let veri = null; try { veri = JSON.parse(metin); } catch (e) { /* JSON değil */ }
  if (veri && veri.tamam) return veri;
  if (veri && veri.hata) return { tamam: false, hata: veri.hata };
  // BEKLENMEYEN GÖVDE OLDUĞU GİBİ GÖSTERİLİYOR (kullanıcı, 12 Eylül: "Bulut hesabı açılamadı: HTTP
  // 200" — 200 ama `tamam` yok; sebep görünmeyince ne düzeltileceği bilinmez). En sık sebep:
  // panelde fonksiyon açılmış ama dosya yapıştırılmamış, Supabase'in "Hello" şablonu çalışıyor.
  if (/hello/i.test(metin) && /message/i.test(metin)) {
    return { tamam: false, hata: "Supabase'deki `kullanici` fonksiyonu ŞABLON kodla çalışıyor — dosya içeriği (supabase-kullanici-fonksiyonu.ts) yapıştırılıp Deploy edilmemiş." };
  }
  return { tamam: false, hata: `Fonksiyon beklenmeyen yanıt verdi (HTTP ${yanit.status}): ${metin.slice(0, 200) || "(boş)"}` };
}

// BULUT GİRİŞİ NEDEN OLMADI — kullanıcının okuyabileceği dille.
//
// Kullanıcı (11 Eylül): "Kullanıcı açtım ama yerel bağlantı diyor yine." Supabase'de hesap açılmıştı
// ama giriş yerel şifreye düşüyordu ve SEBEP hiçbir yerde görünmüyordu: hata yalnız konsola
// yazılıyor, ekranda "bu kullanıcının bulut hesabı yok" deniyordu — hesap VARKEN. Telefonda konsol
// da yok. Sebep görünmeden panelde neyin düzeltileceği tahmin edilemezdi.
//
// Supabase'in İngilizce mesajı eşleniyor; tanınmayan mesaj OLDUĞU GİBİ gösteriliyor (yutulmuyor).
function bulutGirisSebebi(hata) {
  const ham = String((hata && hata.message) || hata || "").trim();
  if (/invalid login credentials/i.test(ham)) {
    return "Kullanıcı adı ya da şifre hatalı (Supabase reddetti). Şifre Tanımlar > Kullanıcılar'dan yeniden verilebilir.";
  }
  if (/email not confirmed/i.test(ham)) {
    return "Bulut hesabı onaylanmamış. Supabase > Authentication > Users'da kullanıcıyı onaylayın (Confirm).";
  }
  if (/logins? are disabled|provider is disabled|email provider/i.test(ham)) {
    return "Supabase'de e-postayla giriş kapalı. Authentication > Sign In / Providers > Email açılmalı.";
  }
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(ham)) {
    return "Supabase'e ulaşılamadı (bağlantı yok ya da engelli).";
  }
  return ham || "Bilinmeyen hata";
}

async function jetonTazele() {
  if (!_oturum || !_oturum.yenileme) return null;
  // ÖTEKİ SEKME YENİLEMİŞSE ONUN OTURUMU (v1.640.0, denetim): aynı tarayıcıda iki sekme açıkken her sekme bellekteki
  // kendi yenileme jetonuyla yeniliyordu; Supabase yenileme jetonunu döndürdüğü için ikinci sekmenin eski jetonu
  // reddediliyor ("already used") ve `oturumYaz(null)` ORTAK anahtarı silip iki sekmeyi de düşürüyordu. Depodaki kayıt
  // daha yeniyse önce o alınır; erişim jetonu hâlâ geçerliyse yenilemeye hiç gidilmez.
  const kayitli = oturumOku();
  if (kayitli && kayitli.yenileme && kayitli.yenileme !== _oturum.yenileme && (kayitli.sonaErme || 0) >= (_oturum.sonaErme || 0)) {
    _oturum = kayitli;
    if ((kayitli.sonaErme || 0) > Date.now() + 30000) return _oturum;
  }
  // Açılışta on tablo aynı anda çekiliyor. Her biri ayrı yenileme başlatsaydı, ilk dönen
  // yenileme jetonu diğerlerini geçersiz kılar ve oturum kendi kendini düşürürdü.
  if (!_yenilemeIslemi) {
    _yenilemeIslemi = authIstek("token?grant_type=refresh_token", { refresh_token: _oturum.yenileme })
      .then((veri) => { oturumKur(veri, _oturum && _oturum.email); return _oturum; })
      .catch((e) => {
        // GEÇİCİ HATA OTURUMU DÜŞÜRMEZ (v1.609.0 — kullanıcı: "ilk açılışta 'buluta yazılamadı' yapıyor, sonra gidiyor"):
        // bilgisayar uykudan dönerken / Wi-Fi bağlanırken yenileme isteği ağa çıkamıyor (Failed to fetch) ya da sunucu
        // 5xx veriyordu; oturum siliniyor, o anki yazma anonim gidip 42501 alıyordu. Yenileme jetonu aslında geçerli.
        // Artık yalnız Supabase'in AÇIKÇA reddettiği (400/401, invalid grant) yenileme oturumu düşürür; geçici hatada
        // oturum durur, bu istek jetonsuz gider ve bir sonraki istek yenilemeyi yeniden dener (dakikalık otomatik
        // yeniden gönderim bekleyen kaydı götürür).
        const ham = String((e && e.message) || e || "");
        // 429 (hız sınırı) da geçicidir (v1.640.0).
        if (/failed to fetch|networkerror|load failed|network request failed|HTTP 5\d\d|HTTP 429|too many|timeout/i.test(ham)) {
          console.warn("Jeton yenilenemedi (geçici), oturum korunuyor:", ham);
          return null;
        }
        console.warn("Jeton yenilenemedi, oturum düştü:", e);
        oturumYaz(null);
        // OTURUM DÜŞTÜ BİLDİRİMİ (kullanıcı, 21 Eylül: "hiç işlem yapılmadı kasada" — ekranda
        // 42501/anon hatası). Jeton yenilenemeyince oturum sessizce siliniyor ve sonraki her
        // yazma ANONİM gidip reddediliyordu; kullanıcı ancak kırmızı şeritte ham hatayı görünce
        // fark ediyordu. Artık uygulama hemen haberdar ediliyor ve yeniden giriş istiyor.
        try { if (typeof _oturumDustuDinleyici === "function") _oturumDustuDinleyici(); } catch (x) { /* yut */ }
        return null;
      })
      .then((sonuc) => { _yenilemeIslemi = null; return sonuc; });
  }
  return _yenilemeIslemi;
}

let _oturumDustuDinleyici = null;
function oturumDustuDinle(fn) { _oturumDustuDinleyici = fn; }
function oturumVarMi() { if (!_oturum && !_oturumOkundu) oturumBaslat(); return !!_oturum; }

async function gecerliJeton() {
  if (!_oturum && !_oturumOkundu) oturumBaslat();
  if (!_oturum) return null;
  if (Date.now() >= _oturum.sonaErme) { const y = await jetonTazele(); return y ? y.erisim : null; }
  return _oturum.erisim;
}

// Oturum varsa jetonla, yoksa anon anahtarla imzalanır. İkinci aşamada anon yetkisi kalkınca
// jetonsuz istekler kendiliğinden reddedilmeye başlar — kod değişikliği gerekmez.
async function yetkiBasliklari() {
  const jeton = await gecerliJeton();
  return { apikey: SUPABASE_ANAHTAR, Authorization: `Bearer ${jeton || SUPABASE_ANAHTAR}` };
}

// Supabase REST çağrısı. supabase-js kütüphanesi yerine doğrudan REST kullanılıyor: tek ihtiyacımız
// upsert ve delete, bunun için 300 KB'lık bir kütüphane eklemek gereksiz.
// BAĞLANTI DURUMU (v1.556.1 — kullanıcı: "İnternet olmayınca uygulama çalışmayı durdursun. Kökten çözüm").
// Her bulut isteği sonucu bildirir: istek ağa hiç çıkamadıysa (fetch reddedildi) bağlantı YOK; herhangi bir
// HTTP cevabı geldiyse (401/500 dahil) internet VAR. App (`__baglantiDegisti`) yokken ekranı kilitler — internetsiz
// girilen işin buluta gitmeyip kaybolması (v1.556.0 "Jut") en baştan engellensin.
let _baglantiVar = true;
function baglantiBildir(varMi, sebep) {
  if (_baglantiVar === varMi) return;
  _baglantiVar = varMi;
  if (varMi && typeof tanimlarBayatla === "function") tanimlarBayatla("bağlantı geri geldi");
  if (typeof window !== "undefined" && window.__baglantiDegisti) window.__baglantiDegisti(varMi, sebep || "");
}
// Hafif yoklama: herhangi bir HTTP cevabı = internet var. Önbellek kapalı (eski cevap "var" demesin).
async function baglantiSina() {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/surum?select=surum&limit=1`, { headers: { apikey: SUPABASE_ANAHTAR }, cache: "no-store" });
    baglantiBildir(true);
    return true;
  } catch (e) {
    baglantiBildir(false, String((e && e.message) || e));
    return false;
  }
}

// AĞ HATASINDA YENİDEN DENEME (v1.724.1 — kullanıcı, telefonda 305 renk dönüştürürken: "Failed to fetch"). `fetch`in
// kendisi atarsa (cevap yok: bağlantı koptu, zaman aşımı) istek kısa aralıklarla 3 kez daha denenir. HTTP hatası (4xx/5xx)
// denenmez. Yazmalar bu yinelemeye dayanıklı: POST merge-duplicates ve DELETE aynı sonucu verir; sürüm koşullu PATCH ilk
// seferde yere inmişse ikinci deneme 0 satır döner, bunu 040'taki teşhis "sunucu bir fazla → sahte çakışma" olarak çözer.
const SUPABASE_YENIDEN_DENEME_MS = [700, 1500, 3000];

// ================= YAZMA KAPISI (v1.744.16) =================
// Kullanıcı (11 Kasım, günlük: 20:19 "Bilinmeyen — Tanımlar bulutla birleştirildi: başka cihazda eklenen 81 öğe korundu"):
// giriş ekranında sabahtan bekleyen bir cihaz, akşam bağlantı gelince sabahki tanım kopyasıyla kendiliğinden yazdı; bugün
// açılmış 81 öğeyi yalnız birleştirme kurtardı. Kurallar (kullanıcı kararı):
//   · OTURUM KAPALIYKEN sunucuya YAZMA YOK — otomatik yazma da, bekleyen kayıtların yeniden gönderilmesi de. Kuyrukta
//     beklerken oturum kapanırsa gönderim de durur: kapı her isteğin GÖNDERİLDİĞİ anda sorulur, kuyruğa girdiği anda değil.
//   · EKSİK YÜKLEME KİLİDİ (VERI_KILIDI, 060) sunucuya giden yazmayı da durdurur (eskiden yalnız yerel yazmayı durduruyordu).
// Oturum: App bildirir (`yazmaOturumuAyarla`): giriş sistemi açıkken kullanıcı girmiş ve bulut oturumu düşmemişse "acik";
// giriş sistemi kapalı kurulumda (girişsiz çalışma) "acik"; giriş ekranında / çıkışta / oturum düşünce "kapali". Açılış
// yüklemesi sürerken "bilinmiyor": yalnız kayıtlı bir bulut oturumu (jeton) varsa yazılır.
// Kapıdan MUAF: günlük kaydı (POST gunluk — engellenen işin izi de oraya düşer) ve salt-okur sunucu işlevleri.
let _yazmaOturumu = "bilinmiyor";
function yazmaOturumuAyarla(durum) { _yazmaOturumu = durum === "acik" || durum === "kapali" ? durum : "bilinmiyor"; }
function yazmaOturumuDurumu() { return _yazmaOturumu; }
// GİRİŞ DURUMU İPUCU (090 açılış): tanımlar okununca bildirilir. Girişsiz çalışan firmada (girisAktifMi=false) kimse giriş
// yapmaz, bulut jetonu da olmaz — açılıştaki göç yazmaları (App henüz "acik" demeden) "oturum kapalı" sanılmasın.
let _girisAktifIpucu = null;
function yazmaGirisDurumuBildir(girisAktif) { _girisAktifIpucu = !!girisAktif; }
function yazmaGirisIpucu() { return _girisAktifIpucu; }
// AÇILIŞTA GİRİŞ GEREKEN FİRMADA JETON YETMEZ (v1.744.451 — kullanıcı: "giriş gerekliliği ve oturum doğrulanana kadar … otomatik
// yazmalar başlamasın"). Yükleme sürerken ("bilinmiyor") kayıtlı bulut jetonu yazmayı açıyordu; ölçüldü: 12 saati dolmuş oturumla
// (uygulama birazdan şifre soracak) açılış göçü `tanimlar`ı, bağlantı hatasında `urunler`/`cariler`i giriş ekranından ÖNCE gönderiyordu.
// Açılış giriş gerektiğini bildirdiyse (090 → `yazmaGirisDurumuBildir(true)`) karar App'in: oturum geri yüklenip "acik" diyene kadar
// kapalı. Engellenen yazma her zamanki gibi bekleyen kayıt defterine düşer ve giriş doğrulanınca gönderilir (oturumsuz açılışta zaten
// böyleydi). Girişsiz firma (ipucu false) ve tanımlar okunmadan önceki yazma (ipucu null: jeton varsa açık) DEĞİŞMEDİ.
// GİRİŞ KARARI BELİRSİZKEN KAPALI (1.744.930 — kullanıcı: "Giriş kararı belirsizse yazma kapalı kalsın"): tanımlar okunmadan önce
// (ipucu null) kayıtlı jeton yazmayı açıyordu; o an firmanın giriş isteyip istemediği ve jetonun bu firmadaki geçerli kullanıcıya ait
// olup olmadığı bilinmiyor. Artık yükleme sürerken yalnız girişsiz olduğu BİLİNEN firmada (ipucu false) açık; giriş açık ya da
// bilinmiyorsa App "acik" diyene kadar kapalı (engellenen yazma her zamanki gibi bekleyen deftere düşer).
function yazmaOturumuAcikMi() {
  return _yazmaOturumu === "acik" || (_yazmaOturumu === "bilinmiyor" && _girisAktifIpucu === false);
}
// Mali gizlilik maskeli OKUMA işlevleri (1.744.925, 7-0b-1, 045 `maskeliTumSatirlar` / 025 `gunlukOku` / 130 arşiv): POST ama yazmaz —
// kapıya takılınca giriş sonrası yükleme ("bilinmiyor" + giriş ipucu) maskeli okumayı reddedip yerel kopyaya düşüyordu (Ö-4 ölçümü).
const YAZMA_KAPISI_MUAF_RPC = /^rpc\/(?:site_hesap_bilgi|site_kayit_listesi|site_raporu|kurulum_betigi|urunler_oku|cop_oku|gunluk_oku|arsiv_oku|cari_hareketleri_oku|cari_bakiye_oku|fis_listesi_oku|muhasebe_oku|fis_defteri_oku|siparis_kalemleri_oku|teklif_oku|tanimlar_oku|cariler_oku|siparisler_oku)(?:\?|$)/;   // 7b-2: siparis_kalemleri_oku salt okuma
// 961 (M13): cariler_oku / siparisler_oku salt okuma — açılış okumasında yazma oturumu henüz açık değil; muaf olmasa cari ve sipariş
// listesi "oturum kapalı" ile düşer, uygulama yerel kopyaya kalırdı (k1-ekran M13 fazının ilk koşusunda görüldü).
function yazmaKapisiMuafMi(yol, yontem) {
  if (YAZMA_KAPISI_MUAF_RPC.test(String(yol))) return true;
  return /^POST$/i.test(yontem) && /^gunluk(?:\?|$)/.test(String(yol));
}
// Engel yoksa null; varsa { kod, mesaj }. kod: "eksik-yukleme" | "oturum-kapali".
function bulutYazmaEngeli() {
  if (typeof VERI_KILIDI !== "undefined" && VERI_KILIDI.aktif) {
    return { kod: "eksik-yukleme", mesaj: "Veriler eksik yüklendi — sunucuya yazma kapalı (sayfayı yenileyin)" };
  }
  if (!yazmaOturumuAcikMi()) return { kod: "oturum-kapali", mesaj: "Oturum kapalı — sunucuya yazılmadı (giriş yapınca gönderilir)" };
  return null;
}

// ================= TANIM TAZELİĞİ (v1.744.16) =================
// Otomatik tanım yazmadan önce (100 `otomatikTanimYaz`) bu cihazın tanımları güncel mi? Son sunucu okumasından sonra
// bağlantı geri geldiyse ya da sekme UZUN süre arka planda kaldıysa (yoklama o sırada durur) ya da son okuma 5 dk'dan eskiyse
// BAYAT: önce sunucudan okunur, okunamazsa yazılmaz. Okuma: açılış (045), değişiklik yoklaması (100), tanım yazmasının
// birleştirme okuması (aşağıda), tazeleme (100 `tanimlariTazele`).
const TANIM_TAZE_MS = 5 * 60 * 1000;
// Sıra numarası (`sira`) zaman damgası yerine: bayatlatma ile okuma AYNI milisaniyeye düşerse (bağlantı gelir gelmez okuma) damga
// eşitliği "bayat" sanıyordu; sıra hangisinin sonra olduğunu kesin söyler.
const _tanimTazelik = { okuma: 0, okumaSira: 0, bayatSira: 0, sira: 0, sebep: "", gizlendi: 0 };
function tanimlarOkundu() { _tanimTazelik.okuma = Date.now(); _tanimTazelik.okumaSira = ++_tanimTazelik.sira; }
function tanimlarBayatla(sebep) {
  _tanimTazelik.bayatSira = ++_tanimTazelik.sira; _tanimTazelik.sebep = sebep || "";
  // App dinler (100 `tanimBayatDalgasi`): okuyamadığı için vazgeçmiş otomatik tanım yazmaları bağlantı gelince / uzun beklemeden
  // dönünce yeniden denensin (önce tazeleyerek).
  try { if (typeof window !== "undefined" && window.dispatchEvent && typeof Event === "function") window.dispatchEvent(new Event("atolye:tanim-bayat")); } catch (e) { /* */ }
}
function tanimlarTazeMi() {
  const o = _tanimTazelik.okuma;
  return o > 0 && _tanimTazelik.okumaSira > _tanimTazelik.bayatSira && Date.now() - o < TANIM_TAZE_MS;
}
function tanimBayatlikSebebi() {
  if (!_tanimTazelik.okuma) return "hiç okunmadı";
  if (_tanimTazelik.bayatSira > _tanimTazelik.okumaSira) return _tanimTazelik.sebep || "bayat";
  return Date.now() - _tanimTazelik.okuma >= TANIM_TAZE_MS ? "son okuma 5 dakikadan eski" : "";
}
// Uzun bekleme eşiği (sınamalar `window.__uzunBeklemeMs` ile kısaltır).
const UZUN_BEKLEME_MS = 60 * 1000;
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("online", () => tanimlarBayatla("bağlantı geri geldi"));
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { _tanimTazelik.gizlendi = Date.now(); return; }
      const esik = typeof window.__uzunBeklemeMs === "number" ? window.__uzunBeklemeMs : UZUN_BEKLEME_MS;
      if (_tanimTazelik.gizlendi && Date.now() - _tanimTazelik.gizlendi >= esik) tanimlarBayatla("uzun süre arka planda kaldı");
      _tanimTazelik.gizlendi = 0;
    });
  }
}

// Tanım satırı okuması mı (`tanimlar?…`; seçilen sütunlar `veri` içeriyor ya da `*` / seçimsiz). `select=id` gibi veri istemeyen yoklama
// (100 `tanimlar?select=id&limit=1`) doğrudan gider — `id` sütunu herkese okunur.
let _tanimlarIslevle = false;
function tanimSatirOkumasiMi(yol) {
  const y = String(yol);
  if (!/^tanimlar(?:\?|$)/.test(y)) return false;
  const m = y.match(/[?&]select=([^&]*)/);
  if (!m) return true;
  const sutunlar = decodeURIComponent(m[1]).split(",").map((x) => x.trim());
  return sutunlar.includes("*") || sutunlar.includes("veri");
}
// İşlev yanıtı istenen sütunlara ve `id=eq.` süzgecine indirilir (istemcinin bütün tanım okumaları tek satırlık `tekil`).
async function tanimlarIslevleOku(yol) {
  const r = await supabaseIstek("rpc/tanimlar_oku", { method: "POST", body: "{}" });
  const dizi = Array.isArray(r) ? r : [];
  const y = String(yol);
  const idM = y.match(/[?&]id=eq\.([^&]*)/);
  const selM = y.match(/[?&]select=([^&]*)/);
  const sutunlar = selM ? decodeURIComponent(selM[1]).split(",").map((x) => x.trim()) : ["*"];
  return dizi.filter((x) => !idM || x.id === decodeURIComponent(idM[1]))
    .map((x) => (sutunlar.includes("*") ? x : Object.fromEntries(sutunlar.filter((k) => k in x).map((k) => [k, x[k]]))));
}

async function supabaseIstek(yol, secenekler = {}, tekrarMi = false, islemDenemesi = 0) {
  // YAZMA KAPISI (yukarıda): gönderilecek yazma bu anda sorulur — kuyrukta beklerken oturum kapandıysa burada durur.
  const yontem = String(secenekler.method || "GET").toUpperCase();
  if (/^(POST|PATCH|DELETE|PUT)$/.test(yontem) && !yazmaKapisiMuafMi(yol, yontem)) {
    const engel = bulutYazmaEngeli();
    if (engel) {
      const e = new Error(`${engel.mesaj} — ${yontem} ${String(yol).split("?")[0]}`);
      e.yazmaKapisi = engel.kod;
      throw e;
    }
  }
  // KULLANICI LİSTESİ (948, sunucu M7b4 §10): `tanimlar.veri` doğrudan okunmaz (sütun hakkı, Yönetici dahil); okuma `tanimlar_oku`
  // (Yönetici tam liste; öteki kullanıcı KENDİ kaydını tam, ötekileri yalnız id / ad / rol / pasif — e-posta ve yetkiler yok). İlk 42501'de
  // öğrenilir (aşağıda), sonraki tanım okumaları doğrudan işleve gider; dönen satır görünümle aynı biçim ([{ id, surum, veri }]).
  if (yontem === "GET" && _tanimlarIslevle && tanimSatirOkumasiMi(yol)) return tanimlarIslevleOku(yol);
  let yanit;
  for (let deneme = 0; ; deneme++) {
    try {
      yanit = await fetch(`${SUPABASE_URL}/rest/v1/${yol}`, {
        ...secenekler,
        headers: {
          ...(await yetkiBasliklari()),
          "Content-Type": "application/json",
          "x-atolye-surum": SURUM,
          ...(secenekler.headers || {}),
        },
      });
      break;
    } catch (e) {
      // Tarayıcı "çevrimdışı" diyorsa beklemenin anlamı yok: kilit (v1.557) hemen insin. Testler `window.__supabaseYenidenDenemeMs`
      // ile aralıkları kısaltır (davranış aynı, bekleme yok).
      const aralar = (typeof window !== "undefined" && Array.isArray(window.__supabaseYenidenDenemeMs)) ? window.__supabaseYenidenDenemeMs : SUPABASE_YENIDEN_DENEME_MS;
      const cevrimdisi = typeof navigator !== "undefined" && navigator.onLine === false;
      // YALNIZ YAZMALAR denenir: okumalar (açılış yüklemesi, yoklamalar) hemen düşsün ki bulut yokken yerel kopyaya geçiş ve
      // çevrimdışı kilit gecikmesin — 15 okuma × 5 sn beklemek açılışı dakikaya çıkarırdı.
      const yazma = /^(POST|PATCH|DELETE|PUT)$/i.test(String(secenekler.method || "GET"));
      if (yazma && !cevrimdisi && deneme < aralar.length) {
        await new Promise((r) => setTimeout(r, aralar[deneme]));
        continue;
      }
      baglantiBildir(false, String((e && e.message) || e));
      // HANGİ İSTEK DÜŞTÜ (v1.725.1 — kullanıcı, telefonda 5 denemede de "Failed to fetch"). Tarayıcı, sunucunun CORS
      // başlıksız döndüğü hatayı (gövde çok büyük, adres çok uzun, ağ geçidi reddi) da "Failed to fetch" diye verir; mesaj
      // hangi tablonun, ne boyutta isteğin düştüğünü söylemiyordu. Asıl metin başta kalır (bağlantı yok sınıflandırması
      // `bulutHatasiAciklamasi` ona bakıyor), istek özeti eklenir.
      const govdeBoyu = typeof secenekler.body === "string" ? secenekler.body.length : 0;
      const ozet = `${String(secenekler.method || "GET").toUpperCase()} ${String(yol).split("?")[0]} · gövde ${Math.round(govdeBoyu / 1024)} KB · adres ${String(yol).length} karakter`;
      const hata = new Error(`${String((e && e.message) || e)} — ${ozet}`);
      hata.agHatasi = true;
      throw hata;
    }
  }
  baglantiBildir(true);
  // Jeton istek yoldayken dolmuş olabilir. Bir kez yenileyip tekrar deniyoruz; ikinci 401
  // gerçekten yetki yok demektir ve hata yukarı çıkar. Sonsuz döngü `tekrarMi` ile kesiliyor.
  if (yanit.status === 401 && !tekrarMi && _oturum) {
    const yeni = await jetonTazele();
    if (yeni) return supabaseIstek(yol, secenekler, true);
  }
  if (!yanit.ok) {
    const metin = await yanit.text().catch(() => "");
    if (yontem === "GET" && !_tanimlarIslevle && tanimSatirOkumasiMi(yol) && _oturum && /42501|permission denied/i.test(metin)) {
      _tanimlarIslevle = true;
      return tanimlarIslevleOku(yol);
    }
    let islemKodu = null;
    try { islemKodu = JSON.parse(metin).code; } catch (e) { /* geçersiz yanıt: normal hata */ }
    // Bu SQLSTATE'lerde transaction tamamen geri alınmıştır. Aynı istek kimliğiyle sınırlı tekrar güvenlidir.
    const atomikRpc = /^rpc\/(?:fis_(?:kes|iptal|iptal_toplu|bag_coz)|kas_yaz|alt_yaz|stk_yaz|tanim_renk_ad_degistir|uretim_planla|uretim_plan_geri_al|satinalma_planla|siparis_uretim_planla|siparis_uretim_plan_geri_al|is_verme_iptal|stk2_fis_yaz|stk2_geri_al|stk2_kabul_(?:yaz|tartim|sayim|onay)|stk2_kalem_esle)(?:\?|$)/.test(yol);
    if (atomikRpc && (islemKodu === "40P01" || islemKodu === "40001") && islemDenemesi < 2) {
      await new Promise((r) => setTimeout(r, 40 * (islemDenemesi + 1)));
      return supabaseIstek(yol, secenekler, tekrarMi, islemDenemesi + 1);
    }

    // YETKİ HATASI İNSAN DİLİNDE (kullanıcı, 21 Eylül: "hiç işlem yapılmadı kasada" — ekranda
    // `{"code":"42501"..."permission denied for table muhasebe"}` görüp anlam verememişti).
    // 42501 = Postgres "yetersiz yetki". Bizde tek sebebi var: rls-kimlik.sql ile anonim rolün
    // yetkileri kaldırıldı, uygulama ise GİRİŞ YAPILMADAN (anon) yazmaya çalışıyor. Teknik
    // metin yerine ne olduğu ve ne yapılacağı yazılıyor; ham hata sonda, küçük.
    // MODÜL YETKİSİ / YÖNETİCİ KURALI (v1.642.0): rls-yazma.sql, rls-rol.sql ve kurulum_betigi() da 42501 döndürüyor ama
    // sebep "giriş yapılmamış" DEĞİL — kullanıcının o işe yetkisi yok. Sunucunun Türkçe mesajı olduğu gibi gösterilir.
    // KURAL REDDİ (v1.744.0, F2 — kullanıcı kararı 2 Kasım): sunucunun veri kuralları `KRnnn` koduyla reddeder (teslimli kalem
    // silinemez, bağı çözülmüş hareket yeniden bağlanamaz…). Bu KALICI bir rettir: aynı yazma tekrar gönderilse aynı cevabı alır.
    // Hata `kaliciRet` taşır — 040 tabloYaz reddedilen satırı paketten ayırıp "inceleme gerekiyor"a alır, kalanları gönderir; 100
    // bekleyen deneme döngüsü bu kaydı kendiliğinden yeniden göndermez. Mesaj sunucunun Türkçe metni (42501 çevirisine düşmez).
    const kural = kuralReddiOku(metin);
    if (kural) {
      const e = new Error(`${kural.mesaj} [${kural.kod}]`);
      e.kaliciRet = true; e.kod = kural.kod; e.satirId = kural.satirId;
      throw e;
    }
    // YENİ STOK MODELİ REDDİ (A1-E, 12 Aralık — yalnız yerel dal): stk2 işlevleri `M20nn` koduyla, yetki denetimi 42501 ile reddeder.
    // A2-E (12 Aralık): A2 işlevleri (mal kabul, tartım, eşleme, ayırma) `M21nn` kodlarını kullanır; kalıp `M2nnn`e genişledi — aksi hâlde
    // M21xx reddi "Supabase 400: {…}" ham metniyle görünür, kod kesilirdi (224 §6 S-E3).
    // Kullanıcı kararı: ret iletisi anlaşılır adlarla birlikte HATA KODUNU korur. Sunucunun Türkçe metni aynen + "[kod]"; kalıcı rettir
    // (aynı yazma aynı cevabı alır). Yalnız stk2 çağrılarında ve M20nn kodunda çalışır: mevcut KR / 42501 yolları değişmez.
    const stk2Ret = (() => {
      let j = null;
      try { j = JSON.parse(metin); } catch (e) { return null; }
      if (!j || typeof j.code !== "string" || typeof j.message !== "string") return null;
      if (/^M2\d\d\d$/.test(j.code) || (/^rpc\/stk2_/.test(yol) && j.code === "42501")) return j;
      // 956 (7a): maaş tahakkuku retleri (M7A01 maaş tanımsız … M7A06 istek kimliği iptal / başka ay) — sunucunun Türkçe metni + kod.
      if (/^rpc\/maas_tahakkuk_kes(?:\?|$)/.test(yol) && /^M7A\d\d$/.test(j.code)) return j;
      // 974 (M18): onaylanan işlemin sunucuda uygulanması reddi (M1803 … M1820) — işlem tek işlemde geri alındı; kesin ret.
      if (/^rpc\/onay_karar_uygula(?:\?|$)/.test(yol) && /^M18\d\d$/.test(j.code)) return j;
      // 977 (M21): kasa / banka hesabı silme tek işlemi reddi (KH001 … KH010) — işlem geri alındı, hesap açık; kesin ret.
      if (/^rpc\/kasa_hesap_sil(?:\?|$)/.test(yol) && /^KH\d\d\d$/.test(j.code)) return j;
      return null;
    })();
    if (stk2Ret) {
      const e = new Error(`${stk2Ret.message} [${stk2Ret.code}]`);
      e.kaliciRet = true; e.kod = stk2Ret.code;
      throw e;
    }
    const kuralMesaji = (metin.match(/"message"\s*:\s*"((?:Bu işlem için yetkiniz yok|[^"]*yalnız Yönetici)[^"]*)"/) || [])[1];
    // YETKİ REDDİ KALICIDIR (1.744.960, K-1 yerel ölçümü — kullanıcı: "403/42501 ve ilgili kalıcı retler incelemeye alınsın; otomatik yeniden
    // gönderilmesin. Kullanıcının değişikliği silinmesin, kesin sunucu kaydı gibi de sunulmasın"). Ölçüm: yalnız sipariş GÖRÜNTÜLEME yetkili
    // kullanıcının sipariş kaydı 403 / 42501 "Bu işlem için yetkiniz yok" aldı; hata `kaliciRet` taşımadığı için defterde inceleme işaretsiz
    // (deneme 1, kod yok) kaldı → dakikalık deneme onu yeniden gönderebilirdi; ekran da "Sipariş oluşturuldu" diyordu. Aynı yazma, yetki
    // değişmeden, her seferinde aynı cevabı alır: KR kuralları gibi kalıcı rettir (040 / 030 hata yolu tabloyu ya da satırı incelemeye alır;
    // kayıt defterde kalır, silinmez; sahibe park değişmez). `yetkiReddi`: kural reddinden (KRnnn) ayrı — veri kuralı değil yetki; KR'ye özel
    // onarım silmeleri (079 rez tüketimi) bunu kapsamaz.
    if (kuralMesaji) {
      const e = new Error(kuralMesaji);
      e.kaliciRet = true; e.yetkiReddi = true; e.kod = islemKodu || "42501";
      throw e;
    }
    // Oturum AÇIKKEN gelen 42501 / "permission denied" da kalıcıdır (girişle düzelmez: tablo ya da işlev hakkı yok). Oturum yokken eski
    // davranış korunur (giriş yapınca bekleyen kayıtlar gönderilir).
    if (_oturum && /42501|permission denied/i.test(metin)) {
      const tablo = (metin.match(/for table (\w+)/) || [])[1] || "";
      const e = new Error(`Sunucu yazmayı reddetti — bu hesabın yetkisi yok${tablo ? ` (${tablo})` : ""}. Kayıt sunucuya KAYDEDİLMEDİ, `
        + `incelemede bekliyor. Ham hata: ${yanit.status} ${metin.slice(0, 80)}`);
      e.kaliciRet = true; e.yetkiReddi = true; e.kod = islemKodu || "42501";
      throw e;
    }
    if (/42501|permission denied/i.test(metin)) {
      const tablo = (metin.match(/for table (\w+)/) || [])[1] || "";
      throw new Error(`Buluta yazma yetkisi yok${tablo ? ` (${tablo})` : ""} — kimlik koruması açık ama giriş yapılmamış. `
        + `Sağ üstten kullanıcı girişi yapın; giriş yapınca bekleyen kayıtlar gönderilir. `
        + `(Girişsiz çalışmak istiyorsanız Supabase'de rls-kimlik.sql'in GERİ ALMA bloğunu çalıştırın.) `
        + `Ham hata: ${yanit.status} ${metin.slice(0, 80)}`);
    }
    const sonHata = new Error(`Supabase ${yanit.status}: ${metin.slice(0, 200)}`);
    // AĞ GEÇİDİ YANITI (1.744.265, B1): 5xx ama gövdede veritabanı hata kodu YOK (502 / 503 / 504 — ağ geçidi, zaman aşımı). Bu yanıtı
    // veritabanı değil aradaki katman verdi; işlem veritabanında sürmüş ve TAMAMLANMIŞ olabilir. Kod taşıyan yanıt (PostgREST'in
    // veritabanı hatası) işlemin geri alındığını kesin söyler; bu söylemez. 078 `fisKesGonder` bu işareti ağ hatası gibi "sonuç belirsiz"
    // sayar ve aynı istek kimliğiyle sunucudan doğrular.
    if (yanit.status >= 500 && !islemKodu) sonHata.agGecidi = true;
    sonHata.httpDurum = yanit.status;   // 974: onay sunucu uygulaması 4xx (kesin ret) ile 5xx'i (sonuç belirsiz) ayırır
    sonHata.kod = sonHata.kod || islemKodu || null;
    throw sonHata;
  }
  return yanit.status === 204 ? null : yanit.json().catch(() => null);
}

// Tek satırlık tablolar (tanımlar) için: bir bütün olarak okunup yazılıyorlar, fark almanın
// anlamı yok. Yine de buluta gitmeleri gerekiyor — renkler, prosesler ve fire sebepleri
// tüm makinelerde aynı olmalı.
// ================= BEKLEYEN YAZMA DEFTERİ =================
//
// Kullanıcı (15 Eylül, dört ekran görüntüsü): "Stok tutarsızlığı var. Stoğun giriş ve çıkış
// fişleri var ama stokta sıkıntı var. Bu konu çok önemli; test aşamasının sonuna yaklaştık, gerçek
// veriyle devam edeceğiz."
//
// TEŞHİS: satış fişi kesildi → sipariş "karşılandı", cari fişi yazıldı, ama stok ÇIKIŞ hareketi
// ekranda yok. Ekranlarda sürekli "Buluta yazılamadı: cariler" uyarısı var. Yazma katmanı
// buluta yazamayınca YEREL kopyayı yine de güncelliyor (doğru), ama bir sonraki açılışta bulut
// okunuyor ve bulutun ESKİ hâli yerelin GÜNCEL hâlinin üstüne yazılıyor. Sonuç: bazı tablolar
// (sipariş, cari) buluta gitmiş, stok gitmemiş → veri ikiye bölünmüş. Tutarsızlık uygulamanın
// hesabında değil, yazma yolunun YARIM kalmasında.
//
// ÇÖZÜM: buluta gidemeyen her yazma bu deftere düşer (`bekleyen:yazma`, yerel). Açılışta defterde
// kayıtlı tablo varsa o tablo için BULUT DEĞİL YEREL kopya esas alınır ve yazma yeniden denenir.
// Başarılı yazma kaydı defterden siler. Ekranda "N tablo buluta bekliyor — Yeniden dene" şeridi.
// Böylece bulut bir süre yazılamasa da veri bölünmez; en kötü ihtimalle "henüz gönderilmedi" olur.
const BEKLEYEN_ANAHTAR = "bekleyen:yazma";
function bekleyenYazmalariOku() {
  try { return JSON.parse(window.localStorage.getItem(BEKLEYEN_ANAHTAR) || "{}") || {}; } catch (e) { return {}; }
}
// `ek` (v1.744.0): { inceleme: true, kod } — KALICI sunucu reddi (KRnnn): kendiliğinden yeniden denenmez (100), şeritte ayrı.
function bekleyenYazmaEkle(anahtar, tablo, hata, ek) {
  try {
    const d = bekleyenYazmalariOku();
    d[anahtar] = { tablo, hata: String(hata || "").slice(0, 300), zaman: new Date().toISOString(), deneme: ((d[anahtar] && d[anahtar].deneme) || 0) + 1,
      ...(ek && ek.inceleme ? { inceleme: true, kod: ek.kod || null } : {}) };
    window.localStorage.setItem(BEKLEYEN_ANAHTAR, JSON.stringify(d));
    if (window.__bekleyenYazmaDegisti) window.__bekleyenYazmaDegisti(d);
  } catch (e) { /* depo yoksa defter de yok */ }
}
// SON KAYIT DÜZEYİ RET (1.744.964, K-249-6): liste v2'de kalıcı ret tablo düzeyinde bekleyen işaret bırakmaz (030 tekilYaz catch); 040
// `tekilYazimSonucu` yanlış başarı demesin diye yazmanın sonucu anahtar başına burada tutulur (yalnız bellekte; başarıda silinir).
const _tekilKayitRetleri = {};
function tekilKayitReddi(anahtar) { return _tekilKayitRetleri[anahtar] || null; }
function bekleyenYazmaSil(anahtar) {
  try {
    const d = bekleyenYazmalariOku();
    if (!(anahtar in d)) return;
    delete d[anahtar];
    window.localStorage.setItem(BEKLEYEN_ANAHTAR, JSON.stringify(d));
    if (window.__bekleyenYazmaDegisti) window.__bekleyenYazmaDegisti(d);
  } catch (e) { /* */ }
}

// KURAL REDDİ OKUMA (v1.744.0): PostgREST gövdesi {"code":"KR002","message":"…(kalem k-1: …)…"}. Satır kimliği mesajdaki
// "(stk_hareket <id>", "(kalem <id>" ya da "(sipariş <id>" kalıbından — 040 o satırı paketten ayırır. Saf (birim testi).
function kuralReddiOku(metin) {
  let j = null;
  try { j = JSON.parse(metin); } catch (e) { j = null; }
  const kod = j && typeof j.code === "string" && /^(?:KR\d{3}|AT001)$/.test(j.code) ? j.code : null;
  if (!kod) return null;
  const mesaj = String(j.message || `Sunucu kuralı reddetti (${kod})`);
  const m = mesaj.match(/\((?:stk_hareket|kalem|sipariş)\s+([^\s:),]+)/);
  return { kod, mesaj, satirId: m ? m[1] : null };
}

// SÜRÜM KAPISI REDDİ GÜNCELLEMEDEN SONRA (v1.744.247, kapı sınaması K1–K4). AT001 "uygulama eski — yenileyin" de kalıcı ret gibi
// "inceleme" işaretlenir ve dakikalık denemede ATLANIR. Ama sebebi cihazın kendi sürümüdür: aynı cihaz güncellenince (kalıcı depolar
// yerinde) kayıt artık geçebilir — ölçüm: 1.744.221'in kapıya takılan teslim kaydı 1.744.247'ye güncellemeden sonra 75 sn'de hiç
// gönderilmedi, yalnız "Yeniden dene"yi bekliyordu (ihtiyaç o sürece yanlış). Reddeden sürüm (mesajdaki "(1.744.221)") bugünkünden
// ESKİYSE kayıt kendiliğinden denenir; bugünkü sürüm de reddedilirse mesaj bugünkü sürümü taşır → bir daha kendiliğinden denenmez
// (döngü yok). Saf (birim testi).
function eskiSurumKapisiReddiMi(v, surum) {
  if (!v || v.kod !== "AT001") return false;
  const m = String(v.hata || "").match(/Uygulama eski \((\d+(?:\.\d+)+)\)/);
  return !!m && surumDahaYeniMi(String(surum || ""), m[1]);
}

// İNCELEME GEREKEN SATIRLAR (v1.744.0, kullanıcı kararı 2 Kasım: "reddedilen bu tür işlemler bekleyen kayıt defterinde sonsuz
// otomatik tekrar döngüsüne girmemeli; yerel kayıt silinmeden kullanıcıya açık hata gösterilmeli ve inceleme gerektiren duruma
// alınmalı"). Sunucunun kalıcı olarak reddettiği satır burada durur: { [tablo]: { [satirId]: { kod, sebep, anahtar, zaman,
// kayit } } }. 040 yazma hazırlığı bu satırları paketten AYIRIR (aynı tablonun öteki değişiklikleri gider), fark belleğinde
// "gönderilmedi" kalırlar; `kayit` reddedilen yerel hâlin yedeğidir (kullanıcı bırakmadan silinmez). Şerit (100) gösterir.
const INCELEME_ANAHTAR = "bekleyen:inceleme";
function incelemeOku() {
  try { return JSON.parse(window.localStorage.getItem(INCELEME_ANAHTAR) || "{}") || {}; } catch (e) { return {}; }
}
function incelemeYaz(d) {
  try {
    window.localStorage.setItem(INCELEME_ANAHTAR, JSON.stringify(d));
    if (window.__incelemeDegisti) window.__incelemeDegisti(d);
  } catch (e) { /* depo yoksa yalnız bellekte */ }
}
function incelemeEkle(tablo, satirId, bilgi) {
  const d = incelemeOku();
  d[tablo] = d[tablo] || {};
  d[tablo][satirId] = { ...(d[tablo][satirId] || {}), ...bilgi, zaman: new Date().toISOString() };
  incelemeYaz(d);
}
function incelemeKayitYedekle(tablo, satirId, kayit) {
  const d = incelemeOku();
  if (!d[tablo] || !d[tablo][satirId] || d[tablo][satirId].kayit) return;
  d[tablo][satirId].kayit = kayit;
  incelemeYaz(d);
}
function incelemeSil(tablo, satirId) {
  const d = incelemeOku();
  if (!d[tablo]) return;
  if (satirId === undefined) delete d[tablo]; else delete d[tablo][satirId];
  if (d[tablo] && Object.keys(d[tablo]).length === 0) delete d[tablo];
  incelemeYaz(d);
}
function incelemedekiSatirlar(tablo) { return new Set(Object.keys(incelemeOku()[tablo] || {})); }

// İNCELEME KARŞILAŞTIRMASI (1.744.944, K-E4-1 — kullanıcı, 17 Aralık: "İncelemede kullanıcıya kendi değişikliğiyle güncel sunucu değeri
// gösterilsin; güncel yetkisinin görmesine izin vermediği alan açılmasın."). SÜRÜM çakışmasında (040) bu cihazın kaydı incelemede
// yedeklenir (`kayit`, 040 `incelemeKayitYedekle`); ekran o arada sunucu hâline döner (100 değişiklik yoklaması — K18 P5'te ölçüldü:
// kart 14 gösterdi). Bu işlev ikisini alan alan karşılaştırır. YENİ BİR ÇAKIŞMA / BİRLEŞTİRME KURALI DEĞİLDİR: hiçbir şey yazmaz, yalnız
// şeritte gösterilecek satırları üretir. Saf (birim-inceleme-karsilastirma).
//   · `maliGorur` false → fiyat / tutar türü alanlar HİÇ karşılaştırılmaz (değer de, "farklı" bilgisi de çıkmaz — fark bilgisi de gizli
//     değer hakkında bilgi olurdu); `gizliVar` true döner, şerit tek bir "görme yetkiniz olmayan alanlar gösterilmez" notu yazar.
//   · Kayıtta (iki yandan biri) `gizliAlanlar` / `gizli_alanlar` ile işaretli alan da aynı biçimde atlanır (sunucu o alanı bu kullanıcıya
//     göstermedi); sipariş kaleminde sunucu adı "fiyat", istemci adı "birimFiyat".
//   · Sipariş kalemleri kimlikle eşlenir (miktar, renk, beden…); başka alt listeler (varyant, hareket) yalnız "liste farklı" der.
// Döner { satirlar: [{ alan, yerel, sunucu }], gizliVar }.
const INCELEME_MALI_ALANLAR = new Set(["birimFiyat", "fiyat", "alisFiyati", "satisFiyati", "tutar", "bakiye", "maas", "ucret", "fiyatKurallari",
  "prosesUcretleri", "kdvTutari", "araToplam", "genelToplam", "toplam"]);
const INCELEME_ATLA = new Set(["id", "surum", "guncellendi", "guncelleme", "degistiren", "degistirmeZamani", "zaman", "sonGuncelleme", "gizliAlanlar",
  "gizli_alanlar", "rezervasyonlar", "sira", "siparisId", "renkId", "olcuId", "__k", "__yz", "kapakResmi", "renkResimleri"]);
function incelemeKarsilastirmasi(tablo, yerel, sunucu, maliGorur) {
  const satirlar = [];
  let gizliVar = false;
  const gizliKume = (k) => new Set([...(Array.isArray(k && k.gizliAlanlar) ? k.gizliAlanlar : []), ...(Array.isArray(k && k.gizli_alanlar) ? k.gizli_alanlar : [])]);
  const yaz = (v) => {
    if (v === undefined || v === null || v === "") return "boş";
    const m = typeof v === "object" ? JSON.stringify(v) : String(v);
    return m.length > 40 ? `${m.slice(0, 37)}…` : m;
  };
  const ad = (a) => (typeof DEGISIM_ALAN !== "undefined" && DEGISIM_ALAN[a] && DEGISIM_ALAN[a].ad) || (a === "not" ? "not" : a === "miktar" ? "miktar" : a);
  // EŞİTLİK BİÇİMDEN BAĞIMSIZ (K18 ölçümü, 17 Aralık): aynı boş kur nesnesi bir tarafta nesne `{}`, öteki tarafta metin "{}" (jsonb'nin metin
  // dönüşü) geliyordu → şeritte "{} · {}" diye sahte fark. JSON görünümlü metin çözülür, boş nesne/liste/metin "boş" sayılır, anahtarlar sıralanır.
  const nrm = (v) => {
    if (typeof v === "string" && /^\s*[[{]/.test(v)) { try { v = JSON.parse(v); } catch (e) { /* metin olarak kalır */ } }
    if (v === undefined || v === null || v === "") return null;
    if (Array.isArray(v)) return v.length ? v.map(nrm) : null;
    if (typeof v === "object") { const ks = Object.keys(v).filter((k) => v[k] !== undefined).sort(); return ks.length ? ks.map((k) => [k, nrm(v[k])]) : null; }
    return v;
  };
  const ayni = (x, y) => JSON.stringify(nrm(x)) === JSON.stringify(nrm(y));
  const karsilastir = (onEk, y, s) => {
    const g = new Set([...gizliKume(y), ...gizliKume(s)]);
    if (g.has("fiyat")) g.add("birimFiyat");
    new Set([...Object.keys(y || {}), ...Object.keys(s || {})]).forEach((a) => {
      if (INCELEME_ATLA.has(a) || a === "kalemler") return;
      if ((INCELEME_MALI_ALANLAR.has(a) && !maliGorur) || g.has(a)) { gizliVar = true; return; }
      const yv = (y || {})[a]; const sv = (s || {})[a];
      if (ayni(yv, sv)) return;
      if (Array.isArray(yv) || Array.isArray(sv)) { satirlar.push({ alan: `${onEk}${ad(a)}`, yerel: "liste farklı", sunucu: "liste farklı" }); return; }
      satirlar.push({ alan: `${onEk}${ad(a)}`, yerel: yaz(yv), sunucu: yaz(sv) });
    });
  };
  karsilastir("", yerel, sunucu);
  if (tablo === "siparisler") {
    const ym = new Map(((yerel && yerel.kalemler) || []).filter((k) => k && k.id != null).map((k) => [String(k.id), k]));
    const sm = new Map(((sunucu && sunucu.kalemler) || []).filter((k) => k && k.id != null).map((k) => [String(k.id), k]));
    const etiket = (k) => `kalem ${[k.urunAd, k.renk, k.beden].filter(Boolean).join(" · ") || k.id}: `;
    new Set([...ym.keys(), ...sm.keys()]).forEach((id) => {
      const y = ym.get(id); const s = sm.get(id);
      if (!y || !s) { satirlar.push({ alan: etiket(y || s).replace(/: $/, ""), yerel: y ? "var" : "yok", sunucu: s ? "var" : "yok" }); return; }
      karsilastir(etiket(y), y, s);
    });
  }
  return { satirlar, gizliVar };
}

// Anahtar başına yazma sayacı (v1.569.0): kuyrukta bekleyen ESKİ bir yazmanın birleşik hâli, arada yapılmış daha yeni
// yerel kaydın üstüne yazılmasın.
const _tekilSayac = {};
// BU CİHAZIN SON BULUT YAZMASI (v1.611.0, değişiklik sayacı): tablo → zaman. Yoklama, sayacı artan tablonun
// yazması bizden geldiyse (son 12 sn) tazelemeyi erteler — kendi kaydımızı buluttan geri okumak boşa iş.
// YOLDAKİ YAZMA (v1.645.2): damga yazma SIRAYA GİRERKEN basılıyordu. Kuyrukta bekleyen ya da yavaş ağda (mobil) 12 sn'den
// geç biten yazmanın sayaç artışı "başka cihaz" sanılıyor, tablo buluttan yeniden okunuyordu — üstelik o sırada aynı
// tabloya yoldaki DAHA YENİ bir yazma varsa ekrandaki yeni hâl buluttaki eski hâlle değişirdi. Artık yazma bitene kadar
// tablo "yazılıyor" sayılır (bulutSonYazma = şimdi) ve bittiğinde damga yeniden basılır.
const _bulutSonYazma = {};
const _bulutYoldakiYazma = {};
function bulutYazmaBasladi(tablo) { _bulutSonYazma[tablo] = Date.now(); _bulutYoldakiYazma[tablo] = (_bulutYoldakiYazma[tablo] || 0) + 1; }
function bulutYazmaBitti(tablo) { _bulutSonYazma[tablo] = Date.now(); _bulutYoldakiYazma[tablo] = Math.max(0, (_bulutYoldakiYazma[tablo] || 0) - 1); }
function bulutSonYazma(tablo) { return (_bulutYoldakiYazma[tablo] || 0) > 0 ? Date.now() : (_bulutSonYazma[tablo] || 0); }

// TEK PARÇA TABLO TABANI (v1.725.0, 089 `ucYonluBirlestir`): tablo → bu cihazın en son bildiği bulut hâli. Açılış okuması
// (090), değişiklik yoklaması (100 `bulutDegisikligiUygula`) ve bu cihazın başarılı yazması kurar. Yoksa (bulut okunamamış)
// yazma birleşimle gider: buluttaki hiçbir kayıt düşmez.
const _tekilTaban = {};
function tekilTabanAyarla(tablo, veri) {
  if (veri === undefined || veri === null) { delete _tekilTaban[tablo]; return; }
  // Maskeleme sözleşmesi (036): sunucunun Tanımlar okuması gizli anahtar bildirdiyse oturumda gizlilik etkin — tam tablo yolları kapanır.
  if (veri && Array.isArray(veri.__gizliAlanlar) && veri.__gizliAlanlar.length) gizlilikGorulduIsaretle();
  try { _tekilTaban[tablo] = JSON.parse(JSON.stringify(veri)); } catch (e) { delete _tekilTaban[tablo]; }
}
function tekilTabanOku(tablo) {
  if (_tekilTaban[tablo] === undefined && tablo === "tanimlar") return tanimBekleyenTabanOku();
  return _tekilTaban[tablo];
}
// BEKLEYEN TANIM KAYDININ TABANI (v1.744.16). Tanım yazması sunucuya gidemeyince (oturum kapalı, okuma düştü, ağ) değişiklik
// bekleyen deftere düşer; sayfa yenilenince bellekteki taban (değişikliğin dayandığı sunucu hâli) kayboluyordu. Açılışta yerel
// kopya sunucuyla İKİ yönlü birleşince aynı kimlikte bu cihaz kazanıyor → başka cihazın bu arada DEĞİŞTİRDİĞİ tanım (ad, kod)
// eski kopyayla geri alınıyordu. Taban burada saklanır (ilk düşüşteki — sonraki düşüşler aynı tabana göre değişiklik), başarılı
// tanım yazmasında silinir; açılışta (090) ve tabansız yeniden gönderimde üç yönlü uzlaştırmanın tabanı olur.
// Yerel depoda (localStorage) — kullanıcı tanımları; parola / oturum anahtarı DEĞİL (kullanıcı kaydında parola tutulmaz).
// Çok büyükse (1,5 MB) saklanmaz: yer kotası öteki kayıtları (bekleyen defter) düşürmesin; o zaman eski (iki yönlü) davranış.
const TANIM_BEKLEYEN_TABAN = "tanimlar:bekleyen-taban";
function tanimBekleyenTabanOku() {
  try { const m = window.localStorage.getItem(TANIM_BEKLEYEN_TABAN); return m ? JSON.parse(m) : undefined; } catch (e) { return undefined; }
}
// BOŞ SATIR ≠ İLK KURULUM (1.744.931 — kullanıcı, 16 Aralık: "Güncel sunucu tabanı doğrulanamıyorsa otomatik Tanımlar yazması
// beklesin. Kullanıcının bekleyen değişikliği korunup incelemeye alınsın; başarı gösterilmesin."). `tanimSurumlu` (aşağıda) okuma
// BAŞARILI ama satırsız (`200 []`) döndüğünde "ilk kurulum" sayıp bu cihazın bütün yerel kopyasını koşulsuz `POST merge-duplicates`
// ile gönderiyordu. Ölçüldü (test/inceleme/k10, 1.744.930, gerçek PG): başka cihaz yeni kullanıcı eklemiş, yetki / ara proses ücreti /
// fiyat grubu marjı değiştirmiş, yeni renk açmışken (S1) boş okumadan sonra açılış göçü ve bekleyen kayıt bu cihazın ESKİ kopyasını
// yazdı — yeni kullanıcı silindi, yetki / ücret / marj geri döndü, yeni renk kayboldu (sunucu tetikleyicisi `a0_tanim_gizli_anahtar_koru`
// yalnız EKSİK anahtarı geri koyar; değişmiş değeri korumaz). RLS'nin oturumsuz / bozuk istekte hata yerine boş liste vermesi bu yanıtı
// üretebilir. Artık satırsız yanıtla yazma YALNIZ "sunucuda Tanımlar yok" olumlu biçimde biliniyorsa gider:
//   (1) bu açılışta bulut okuması boş döndü VE 090 kararı "yeni" (yerel tanım yok / girişsiz, gerçek kullanıcı izi yok) →
//       `tanimSunucuBosOnayla(true)`; bekleyen kayıt yerel kopyayı esas aldırdıysa ya da yerel tanımlar giriş açık diyorsa verilmez;
//   (2) bu cihazın bilinen bir tabanı yok (`tekilTabanOku` — sunucudan okunmuş hâl ya da bekleyen tabanı);
//   (3) bu cihaz bu firmada Tanımlar satırını sunucuda HİÇ görmemiş (aşağıdaki işaret; okunduğu her yerde kurulur).
// Biri tutmazsa yazma durur: kalıcı ret `TABAN_DOGRULANAMADI` → bekleyen defterde "inceleme" (kendiliğinden yeniden gönderilmez),
// inceleme şeridi (100) "Sunucuyla yeniden karşılaştır" / "Sunucudakini al" sunar; yerel kopya olduğu gibi kalır, başarı bildirilmez.
// SINIR (ölçülmedi): bu firmayı hiç açmamış YENİ bir cihazda (yerel tanım yok, işaret yok) boş yanıt yine "yeni firma" sayılır — 930
// kararıyla aynı; ayırt edecek yerel iz yok.
const TANIM_SUNUCU_GORULDU = "tanimlar:sunucuda-goruldu";
let _tanimSunucuBosOnayli = false;
function tanimSunucuBosOnayla(d) { _tanimSunucuBosOnayli = !!d; }
function tanimSunucudaGoruldu() {
  _tanimSunucuBosOnayli = false;
  try { window.localStorage.setItem(`${TANIM_SUNUCU_GORULDU}@${_yerelFirma()}`, "1"); } catch (e) { /* depo yok: (1) ve (2) yine korur */ }
}
function tanimSunucudaGorulduMu() {
  try { return window.localStorage.getItem(`${TANIM_SUNUCU_GORULDU}@${_yerelFirma()}`) === "1"; } catch (e) { return true; }   // okunamıyorsa güvenli yan
}
function tanimIlkYazmaSerbestMi(tabanCagri) {
  return _tanimSunucuBosOnayli === true && tabanCagri === undefined && !tanimSunucudaGorulduMu();
}
// TABAN KAYBOLDU İŞARETİ (v1.744.66 — kullanıcı, 29 Kasım: "Bekleyen tanım yazması varken gerçek taban kaybolmuşsa, ortak kayıttaki
// farklı değerleri sessizce sunucudakiyle değiştirme. Yerel değişikliğin kopyasını inceleme için koru ve açık karar iste").
// Bu cihazın bir tabanı VARDI (Tanımlar sunucudan okunmuştu) ama bekleyen kayıtla birlikte saklanamadı: 1,5 MB sınırını aştı ya da
// depolama hata verdi (kota). Sayfa yenilenince taban yoktur; "hiç okumamış cihaz" (eski kopya → sunucu esas) ile KARIŞTIRILMAMALI:
// burada bekleyen kayıt kullanıcının GERÇEK değişikliği olabilir. Küçük bir işaret kalır (yerel depo + bellek); işaret varken
// tabansız birleştirme, ortak kayıttaki her farkı ÇAKIŞMA sayar (091 `tanimKayipTaban`) — yazma durur, kullanıcıya sorulur.
// Başarılı tanım yazmasında ve "Sunucudakini al" kararında tabanla birlikte silinir.
const TANIM_TABAN_KAYIP = "tanimlar:bekleyen-taban-kayip";
let _tanimTabanKayipBellek = false;
function tanimTabanKayipMi() {
  if (_tanimTabanKayipBellek) return true;
  try { return window.localStorage.getItem(TANIM_TABAN_KAYIP) === "1"; } catch (e) { return false; }
}
function tanimBekleyenTabanSakla(taban) {
  if (!taban) return;   // taban hiç yoktu (sunucu hiç okunmadı): kaybolan bir şey yok — tabansız kural (091 `tabansizTaban`)
  try {
    if (window.localStorage.getItem(TANIM_BEKLEYEN_TABAN)) return;   // ilk düşüşteki taban kalır
    const m = JSON.stringify(taban);
    if (m.length > 1.5 * 1024 * 1024) throw new Error("taban büyük");
    window.localStorage.setItem(TANIM_BEKLEYEN_TABAN, m);
  } catch (e) {
    // Saklanamadı (büyük / kota / erişim yok): işaret bırakılır. İşaret de yazılamazsa bellekte kalır (bu oturum için geçerli).
    _tanimTabanKayipBellek = true;
    try { window.localStorage.setItem(TANIM_TABAN_KAYIP, "1"); } catch (e2) { /* */ }
  }
}
function tanimBekleyenTabanSil() { _tanimTabanKayipBellek = false; try { window.localStorage.removeItem(TANIM_BEKLEYEN_TABAN); window.localStorage.removeItem(TANIM_TABAN_KAYIP); } catch (e) { /* */ } }

// TANIMLAR YAZMASI YOLDAYKEN STOK YAZMASI BEKLER (v1.744.56 — ölçüm: mamule kartta yeni renk eklenince açılan model rengi Tanımlar'a
// yazılırken stok isteği AYNI ANDA gidiyordu; varyant isteği henüz sunucuda olmayan renk kimliğini taşıyor, Paket Y "kimlik kayıtlı değil"
// (KR070) diye reddediyordu. Eskiden sunucu bilinmeyen kimlikte sessizce ada düşüp aynı adla serbest renk kaydı açıyordu.) Son Tanımlar
// yazmasının sözü burada tutulur; stok yazması (100 `saveStok`) göndermeden önce onu bekler. Hata stok yazmasını durdurmaz.
let _tanimYazimSozu = null;
function tanimYazimiBekle() { const s = _tanimYazimSozu; return s ? Promise.resolve(s).then(() => {}, () => {}) : Promise.resolve(); }
// Tanımlar yazmasının sözünü kaydeder ve AYNEN geri verir (çağıran `tekilYaz("tanimlar:data", …)` sonucunu bununla sarar).
// ÜRETİM EMRİ YAZIMI (v1.744.58 — kullanıcı: "Kimlikli tüketimde üretim emri sunucuda yoksa işlemi reddet; istemci önce emrin başarıyla
// kaydedilmesini beklesin"). Yoldaki son `uretim` tablosu yazması burada tutulur (040 `tabloYaz` kaydeder); reçeteye bağlı tüketim
// gönderilmeden önce beklenir (`receteBagiEmriBekle`). Yazma düşmüşse beklemek yetmez — sunucuda emrin varlığı ayrıca sorulur.
let _uretimYazimSozu = null;
function uretimYazimiIzle(soz) {
  _uretimYazimSozu = soz;
  Promise.resolve(soz).then(() => { if (_uretimYazimSozu === soz) _uretimYazimSozu = null; }, () => { if (_uretimYazimSozu === soz) _uretimYazimSozu = null; });
  return soz;
}
function uretimYazimiBekle() { const s = _uretimYazimSozu; return s ? Promise.resolve(s).then(() => {}, () => {}) : Promise.resolve(); }
// REÇETEYE BAĞLI TÜKETİM SATIRLARININ ÜRETİM EMİRLERİ SUNUCUDA MI: yoldaki emir yazması beklenir, sonra emirler sunucudan sorulur
// (kısa aralıkla üç kez). Yoksa istek GÖNDERİLMEZ (hata fırlatılır; hiçbir şey yazılmaz — sunucu da aynı durumda KR086 ile reddeder).
// Sorgu yanıt vermezse (ağ) karar sunucuya bırakılır. Bağ taşımayan satırlarda hiçbir şey yapılmaz.
// Üretim emri satırı (sunucu biçimi) kimlik taşıyor mu: yer tutucu olmayan renk için ek.renkId, yer tutucu olmayan her beden için
// ek.olcuIdleri[beden]. Saf (sunucudaki KR088 koşuluyla aynı).
function uretimEmriKimliksizMi(u) {
  const ek = u && u.ek && typeof u.ek === "object" ? u.ek : {};
  const yt = (x) => (typeof stokV2YerTutucuMu === "function" ? stokV2YerTutucuMu(x) : !String(x || "").trim());
  if (!yt(u && u.renk) && !ek.renkId) return true;
  const harita = ek.olcuIdleri && typeof ek.olcuIdleri === "object" ? ek.olcuIdleri : {};
  return (Array.isArray(u && u.beden_miktarlari) ? u.beden_miktarlari : []).some((b) => b && !yt(b.beden) && !harita[b.beden]);
}
// SUNUCUDA REÇETE TÜKETİM DENETİMİ VAR MI (v1.744.60 — inceleme bulgusu: "Paket R eksikken yeni istemci tüketimi durdurmuyor"). Reçete bağı
// taşıyan tüketim, sunucuda o bağı doğrulayan paket (Paket R, en az `RECETE_PAKET_SURUMU`) kurulu DEĞİLSE eski yoldan denetimsiz geçerdi.
// Paket kendi sürümünü `rct_surum()` ile bildirir; istemci tüketimden önce sorar. Yoksa / eskiyse / okunamadıysa tüketim GÖNDERİLMEZ.
// SONUÇ SAKLANMAZ (v1.744.64 — inceleme bulgusu: olumlu yanıt oturum boyunca saklanıyordu; paket geri alınınca AÇIK kalan sayfa yeniden
// sormuyor, reçeteye bağlı tüketimi denetimsiz eski yola gönderiyordu). Reçete bağı taşıyan HER gönderimden hemen önce yeniden sorulur:
// küçük, salt okur bir istek; teslim başına bir kez. Olumsuz yanıt da saklanmaz — paket kurulunca sayfa yenilemeden çalışır.
// Sürüm 8 (v1.744.69): sunucu tüketimi bu teslimin beden dağılımıyla da karşılaştırır (KR092 / KR093) — istemci fişe işaret koyar.
// Sürüm 9 (v1.744.71): kısmi teslimin kalan işi hammadde anahtarı başına (`dusulenHammaddeler`) — sunucu listeyi ve kalan tüketimi doğrular.
const RECETE_PAKET_SURUMU = 9;
async function recetePaketiDenetle() {
  let s;
  // GET: yalnız okur (sunucuda `stable`); yazma kapılarına (çevrimdışı kilit, eksik yükleme) takılmaz, kapıları da gevşetmez.
  try { s = await supabaseIstek("rpc/rct_surum"); }
  catch (e) {
    // 404 / PGRST202: fonksiyon yok. 42883: fonksiyon az önce kaldırılmış, sunucunun şema önbelleği henüz bayat (aynı anlam).
    const yok = /Supabase 404|PGRST202|Could not find the function|42883|rct_surum\(\) does not exist/i.test(String((e && e.message) || ""));
    const h = new Error(yok
      ? "Sunucuda reçete tüketim denetimi (Paket R) kurulu değil — reçeteye bağlı tüketim gönderilmedi, hiçbir şey yazılmadı. Durumu yöneticinize bildirin."
      : "Sunucudaki reçete tüketim denetimi doğrulanamadı (bağlantı) — tüketim gönderilmedi, hiçbir şey yazılmadı. Yeniden deneyin.");
    h.recetePaketiYok = yok;
    throw h;
  }
  if (!(Number(s) >= RECETE_PAKET_SURUMU)) {
    const h = new Error(`Sunucudaki reçete tüketim denetimi eski (sürüm ${Number(s) || "?"}, gereken ${RECETE_PAKET_SURUMU}) — reçeteye bağlı tüketim gönderilmedi, hiçbir şey yazılmadı. Durumu yöneticinize bildirin.`);
    h.recetePaketiYok = true;
    throw h;
  }
  // KURAL HÂLÂ AYNI MI (v1.744.128 — kullanıcı: "sorgudan sonra paket değişirse eski hesapla sessiz devam edip yanlış tüketim
  // yazılmasın"). Tüketim teslimin başında sorulan kuralla (`receteTuketimKuraliniTazele`) hesaplandı; gönderimden hemen önce sunucu
  // yeniden okunur. Paket bu arada kurulduysa / geri alındıysa hesap eski kuralladır → GÖNDERİLMEZ, hiçbir şey yazılmaz; kural
  // güncellenir, kullanıcı yeniden dener ve tüketim yeni kuralla hesaplanır. (Bu okuma ile yazma arasındaki son pencerede sunucu
  // eşitlik / tolerans denetimi kalır: R18 eski hesabı reddeder, R17 kesin hesabı ya kabul eder — değerler doğrudur — ya reddeder.)
  const kesin = Number(s) >= RECETE_TUKETIM_KESIN_SURUM;
  if (kesin !== receteTuketimKesin) {
    receteTuketimKesin = kesin;
    const h = new Error(`Sunucunun tüketim kuralı hesaptan sonra değişti (Paket R sürüm ${Number(s)}) — tüketim gönderilmedi, hiçbir şey yazılmadı. Yeniden deneyin; tüketim güncel kuralla hesaplanacak.`);
    h.tuketimKuraliDegisti = true;
    throw h;
  }
}
// BİLİNÇLİ "KUTUSUZ" SUNUCUDA TANINIYOR MU (v1.744.104). Paket R sürüm 16 kutusuz emirde kutu tüketimi beklemez; sürüm 15 bekler ve teslimi
// KR093 ile reddeder (hiçbir şey yazılmaz ama kullanıcı nedenini anlamaz). Kutusuz seçimi kaydedilmeden ve kutusuz emrin kutu adımı teslimi
// gönderilmeden önce sorulur; saklanmaz (paket kurulunca sayfa yenilemeden çalışır). Okunamazsa "hayır".
// TÜKETİM KURALI (v1.744.128): Paket R ≥ 18 ortak kuralı (6 hane, tam çarpım, eşitlik) uygular; 17 eski kuralı (2 hane). Her teslimden
// hemen önce sorulur ve 050 `receteTuketimKesin`e yazılır — paket kurulunca / geri alınınca sayfa yenilemeden doğru kurala geçilir.
// OKUNAMAZSA HATA FIRLATIR (önceki değerle devam EDİLMEZ — kullanıcı: "eski hesapla sessiz devam edip yanlış tüketim yazılmasın"):
// çağıran (079 / 080 sarmalayıcısı) teslimi / iş vermeyi başlatmaz, hiçbir şey yazılmaz. Gönderimde `recetePaketiDenetle` kuralı bir kez
// daha karşılaştırır (sorgudan sonra paket değişirse).
async function receteTuketimKuraliniTazele() {
  let s;
  try { s = await supabaseIstek("rpc/rct_surum"); }
  catch (e) { throw new Error("Sunucunun reçete tüketim kuralı okunamadı (bağlantı) — tüketim hesaplanmadı, hiçbir şey yazılmadı. Yeniden deneyin."); }
  receteTuketimKesin = Number(s) >= RECETE_TUKETIM_KESIN_SURUM;
}
async function kutusuzSunucudaTanimliMi() {
  try { return Number(await supabaseIstek("rpc/rct_surum")) >= 16; } catch (_) { return false; }
}
async function receteBagiEmriBekle(satirlar) {
  const idler = Array.from(new Set((satirlar || []).filter((s) => s && s.receteSatirId && s.receteUrunId && s.uretimId).map((s) => String(s.uretimId))));
  if (!(satirlar || []).some((s) => s && (s.receteSatirId || s.receteUrunId))) return;
  await recetePaketiDenetle();
  if (!idler.length) return;
  await uretimYazimiBekle();
  const liste = idler.map((x) => encodeURIComponent(`"${x.replace(/"/g, '\\"')}"`)).join(",");
  let eksik = idler;
  for (let deneme = 0; deneme < 3; deneme += 1) {
    let r;
    try { r = await supabaseIstek(`uretim?id=in.(${liste})&select=id,siparis_no,renk,beden_miktarlari,ek`); } catch (e) { return; }
    if (!Array.isArray(r)) return;
    const var_ = new Set(r.map((x) => String(x.id)));
    eksik = idler.filter((x) => !var_.has(x));
    if (!eksik.length) {
      // KİMLİKSİZ (ESKİ) EMİR (v1.744.59 — kullanıcı: "Kimliksiz emirle karşılaşılırsa açıklayıcı mesajla işlemi durdur; adla eşleştirme
      // yolu ekleme"). Emrin rengi ve her bedeni kimliğiyle kayıtlı olmalı (sunucu yeni / değişen emre yazar: ek.renkId, ek.olcuIdleri).
      // Değilse tüketim GÖNDERİLMEZ; emir silinmez, değiştirilmez. Sunucu aynı durumda KR088 ile reddeder.
      const kimliksiz = r.find((u) => uretimEmriKimliksizMi(u));
      if (kimliksiz) {
        const h = new Error(`"${kimliksiz.siparis_no || kimliksiz.id}" üretim emri renk / beden kimliği taşımıyor (kimlikler yazılmadan önce açılmış bir emir) — tüketim gönderilmedi, hiçbir şey yazılmadı. Emir silinmedi, değiştirilmedi; durumu yöneticinize bildirin.`);
        h.emirKimliksiz = true;
        throw h;
      }
      return;
    }
    await new Promise((coz) => setTimeout(coz, 1200));
    await uretimYazimiBekle();
  }
  const e = new Error("Üretim emri sunucuya henüz kaydedilmemiş — tüketim gönderilmedi, hiçbir şey yazılmadı. Bağlantıyı kontrol edin; emir kaydedilince yeniden deneyin.");
  e.emirYok = true;
  throw e;
}
function tanimYazimiIzle(soz) {
  _tanimYazimSozu = soz;
  Promise.resolve(soz).then(() => { if (_tanimYazimSozu === soz) _tanimYazimSozu = null; }, () => { if (_tanimYazimSozu === soz) _tanimYazimSozu = null; });
  return soz;
}
function tekilYaz(anahtar, tablo, veri, secenek = {}) {
  // SUNUCU FİŞLERİ (v1.732.0, 078 fiş kes): `sunucu: true` işaretli defter kaydı fiş defteri tablosunda (stk_fis) duruyor;
  // eski liste tablosuna (fis_defteri) yazılırsa ikinci kopya olur. Yerel kopyaya da yazılmaz — açılışta sunucudan okunur.
  if (tablo === "fis_defteri" && Array.isArray(veri) && veri.some((f) => f && f.sunucu)) veri = veri.filter((f) => !(f && f.sunucu));
  // TAM TABLO KAPISI (7-0a tamamlama, 036 `tamTabloYoluEngeli`): birleştirmesiz yazma (yedek, sıfırlama, arşiv dönüşü) gizlilik etkinken
  // ya da veri gizli işaret taşırken YEREL KOPYAYA DA yazılmadan reddedilir — ekranda olmayan alanları yok eden bütün-yazma açılmaz.
  if (secenek.birlestirme === false) { const engel = tamTabloYoluEngeli("birlestirmesiz", veri); if (engel) return Promise.reject(engel); }
  // katman-muaf: tekilYaz'ın kendi gövdesi (yukarıdaki kapı katmanın tanımıyla bu satırın arasına girdi).
  const yerel = guvenliYaz(anahtar, JSON.stringify(veri), true);
  if (!supabaseAcikMi()) return yerel;
  // EKSİK YÜKLEME (v1.744.16): kilitliyken yerel yazma zaten yapılmıyor (guvenliYaz); sunucuya da gitmez ve BEKLEYEN DEFTERE
  // DE DÜŞMEZ — eksik hâl sonraki açılışta "yerel esas" sayılıp buluttakini ezmesin. Kullanıcıyı guvenliYaz uyardı.
  if (typeof VERI_KILIDI !== "undefined" && VERI_KILIDI.aktif) return yerel;
  bulutYazmaBasladi(tablo);
  // TABAN YAZMA ÇAĞRILDIĞI AN YAKALANIR (v1.744.39, B2 3. tur — ölçüldü: ekran-tanim-yaris ALAN=kod). `veri` bu cihazın O ANKİ bildiği
  // sunucu hâline (taban) göre yapılmış değişikliktir. Yazma yoldayken açılış / tazeleme / yoklama tabanı başka cihazın yeni hâline
  // çekebiliyordu (045, 091, 100); yeniden denemede o hâl "bu cihazın bildiği" sanılıyor, çakışma görünmüyor ve bu cihaz öbürünü
  // SESSİZCE eziyordu. Artık her deneme çağrı anındaki tabanla üç yönlü karşılaştırır.
  const tabanCagri = tekilTabanOku(tablo);
  const benimSiram = (_tekilSayac[anahtar] = (_tekilSayac[anahtar] || 0) + 1);
  // TANIMLAR BULUTLA BİRLEŞEREK YAZILIR (v1.552.0, 089). Tanımlar tek satır; bütün hâli yazılınca başka
  // cihazda açılmış model renkleri/renkler bu cihazın eski listesiyle siliniyordu (kullanıcı: Paketleme'de
  // "1017 - Beyaz Deri/Gümüş … Tanımlar'da yok"). Yazmadan önce buluttaki hâl okunur; bu cihazda SİLİNMEMİŞ
  // eksik öğeler eklenir. Bulut okunamazsa birleştirmesiz yazılır. Yedekten geri yükleme ve sıfırlama
  // bilerek bütününü yazar: `{ birlestirme: false }`.
  const birlestir = tablo === "tanimlar" && secenek.birlestirme !== false && typeof tanimlariBirlestir === "function";
  // DİĞER TEK PARÇA TABLOLAR BULUTLA ÜÇ YÖNLÜ BİRLEŞEREK (v1.725.0 — kullanıcı: teklif başka cihazdan kayboldu; telefonda
  // Kasa & Banka "0 hesap"). Bütün hâli basmak, eski listeyi tutan cihazın başka cihazın kaydını silmesi demekti. Bulut
  // OKUNAMAZSA yazılmaz (hata → bekleyen defter, yeniden denenir): birleştirmesiz basmak tam da kapatılan delik.
  // `{ birlestirme: false }` (bilerek bütününü yazanlar: sıfırlama, arşivden geri dönüş) ikisini de kapatır.
  const ucYonlu = tablo !== "tanimlar" && secenek.birlestirme !== false && typeof ucYonluBirlestir === "function";
  const gonderilen = veri;
  // SIRALI (v1.569.0, denetim): tek satırlık tablolar kuyruğa girmiyordu; iki hızlı kayıtta önce başlayan (okuma +
  // birleştirme + yazma) SONRA bitebiliyor, bulutta eski liste kalıyordu. `tabloYaz` ile aynı tablo kuyruğu.
  // TANIMLAR (v1.744.16): (1) sunucu OKUNAMAZSA YAZILMAZ — eskiden birleştirmesiz yazılıyordu, yani tam da korunmak istenen
  // "eski kopyayı bütünüyle gönderme" oluyordu; hata → bekleyen defter, oturum açıkken uzlaştırılarak yeniden denenir.
  // (2) ÜÇ YÖNLÜ (089 `tanimlarUzlastir`): bu cihazın bildiği son sunucu hâli (taban) varsa başka cihazın DEĞİŞTİRDİĞİ öğe
  // de korunur (eskiden aynı kimlikte bu cihaz kazanıyordu); eklenen / silinen koruması (`tanimlariBirlestir`) aynen sürer.
  const tetikleyen = secenek.tetikleyen || "kayıt";
  // TANIMLAR SÜRÜM KOŞULLU (v1.744.38, inceleme 25 B2 — kanıt test/inceleme/ekran-tanim-yaris.js). Oku → birleştir → KOŞULSUZ yaz
  // yolunda, okuma ile yazma arasında başka cihaz yazarsa onun eklediği SESSİZCE siliniyordu (son yazan kazanır; tanimlar_surum
  // tetikleyicisi sürümü artırıyordu ama yazma koşul göndermiyordu). Şimdi: sürümle birlikte okunur, üç yönlü birleştirilir ve
  // `surum=eq.N` koşuluyla yazılır; 0 satır = arada başka yazma oldu → YENİDEN okunur ve birleştirilir (taban aynı kalır: bu cihazın
  // dayandığı hâl). İki taraf AYNI öğeyi farklı değiştirdiyse (089 `tanimCakismalari`) sessizce seçilmez: yazma durur, değişiklik
  // bekleyen deftere "inceleme" olarak düşer (kendiliğinden yeniden gönderilmez, yoklama ekranı ezmez), şerit hangi öğede ne çakıştığını
  // gösterir; kullanıcı "Benimkini uygula" (`secenek.cakismaKarari = "yerel"`) ya da "Sunucudakini al" der (100).
  const tanimSurumlu = async () => {
    for (let deneme = 0; deneme < 6; deneme++) {
      let r;
      try { r = await supabaseIstek("tanimlar?id=eq.tekil&select=veri,surum"); }
      catch (e) {
        const h = new Error(`Tanımlar sunucudan okunamadı — eski kopya gönderilmedi (${String((e && e.message) || e).slice(0, 120)})`);
        if (e && e.yazmaKapisi) h.yazmaKapisi = e.yazmaKapisi;
        throw h;
      }
      const satir = Array.isArray(r) && r[0] ? r[0] : null;
      const bulut = satir ? satir.veri : null;
      const surum = satir ? Number(satir.surum) : NaN;
      // BOŞ SATIR KORUMASI (1.744.931, yukarıda `tanimIlkYazmaSerbestMi`): sunucu tabanı doğrulanamadı → eski kopya gönderilmez.
      if (satir) tanimSunucudaGoruldu();
      else if (!tanimIlkYazmaSerbestMi(tabanCagri)) {
        const e = new Error("Tanımlar sunucuda bulunamadı (boş yanıt) — bu cihaz Tanımlar'ın sunucuda olduğunu biliyor; güncel sunucu hâli doğrulanamadığı için değişiklik GÖNDERİLMEDİ, incelemede bekliyor");
        e.kaliciRet = true; e.kod = "TABAN_DOGRULANAMADI";
        throw e;
      }
      if (typeof tanimlarOkundu === "function") tanimlarOkundu();
      // TABANSIZ YAZMA YOK (v1.744.66 — tanı 81): taban bilinmiyorsa (bu cihaz Tanımlar'ı sunucudan hiç okumamış) üç yönlü
      // karşılaştırma yapılamıyor, iki yönlü birleştirmede aynı kimlikte bu cihaz kazanıyordu. Taban, tazelemeyle AYNI kuralla kurulur
      // (091 `tabansizTaban`): yalnız bu cihazda olan öğe bu cihazın eklediğidir; ortak kimlikte sunucu hâli esas — eski kopya
      // başka cihazın değişikliğini geri almaz, başka cihazda silinmiş kayıt yeniden oluşmaz.
      // TABAN KAYBOLDUYSA (işaret, yukarıda) ortak kayıttaki farklar çakışmadır: aşağıdaki denetim yazmayı durdurur.
      // TABANSIZ YAZMA = TABAN KAYIP (7-0a tamamlama T0, kullanıcı 15 Aralık: "Tanımlar tabanı yoksa 'yazıldı' denmesin. Kayıt korunsun;
      // sunucu okuması ve uzlaştırma tamamlanmadan başarı gösterilmesin."). Ölçüm (test/inceleme/g70c T0, g70b T0): `tabansizTaban` ortak
      // kimlikte sunucuyu esas aldığı için bu cihazın GERÇEK düzenlemesi (bölüm adı) sessizce düşüyor, yerel kopya birleşik (sunucu) hâlle
      // değişiyor ve çağıran "yazıldı" görüyordu — 4/4. Bu çağrı kullanıcının yazmasıdır: ortak öğedeki her fark onun düzenlemesi OLABİLİR,
      // hangisinin eski kopya olduğu taban olmadan bilinemez. Artık `tanimKayipTaban`: farklar çakışma listesine girer, yazma durur
      // (CAKISMA → bekleyen "inceleme", yerel kopya olduğu gibi kalır), kullanıcı "Benimkini uygula" / "Sunucudakini al" der. Yalnız bu
      // cihazda olan öğe ve sunucunun silinenler defteri eskisi gibi (tanimKayipTaban `tabansizTaban` üstüne kurulur).
      const taban = (tabanCagri === undefined && bulut && typeof tanimKayipTaban === "function") ? tanimKayipTaban(veri, bulut) : tabanCagri;
      // ONAY YALNIZ GÖRÜLEN ÇAKIŞMAYI ÇÖZER (kullanıcı, 27 Kasım: "'Benimkini uygula' seçildiğinde sürümü yeniden denetle; bu sırada
      // başka cihazın eklediği kayıt silinmemeli; yalnız onaylanan çatışma çözülmeli"). Kullanıcı şeritte gördüğü listeyi onaylar
      // (`secenek.onaylananCakismalar`); her denemede çakışmalar YENİDEN hesaplanır, onaylanan sayılan yalnız aynı yol + aynı iki değer.
      // Karar verilirken başka cihaz o öğeyi yeniden değiştirdiyse ya da yeni bir çakışma doğduysa yazma yine durur ve yeniden sorulur;
      // çakışmayan değişiklikler (başka cihazın eklediği kayıt dahil) her zamanki gibi birleşir.
      const onay = Array.isArray(secenek.onaylananCakismalar) ? secenek.onaylananCakismalar : [];
      const ayni = (a, c) => a.yol === c.yol && JSON.stringify(a.bulut) === JSON.stringify(c.bulut) && JSON.stringify(a.yerel) === JSON.stringify(c.yerel);
      const cak = bulut ? tanimCakismalari(veri, bulut, taban) : [];
      const kalan = cak.filter((c) => !onay.some((a) => ayni(a, c)));
      const u = tanimlarUzlastir(veri, bulut, taban, tanimSilinenleriOku());
      // Yeni öğenin kodu sunucudakiyle çakışıyorsa yalnız yeni öğe sıradaki koda geçer; kombinasyon kodu çakışması açık çakışma.
      const ka = tanimYeniKodlariAyir(tanimOtomatikBirlestir(u.tanimlar, veri, bulut), bulut);
      kalan.push(...ka.kombiCakismalari);
      if (kalan.length) {
        const e = new Error(`Tanımlar çakışması — başka cihaz aynı öğeleri değiştirdi; bu cihazın değişikliği BEKLETİLİYOR (gönderilmedi): ${tanimCakismaMetni(kalan)}`);
        e.kaliciRet = true; e.kod = "CAKISMA"; e.cakismalar = kalan;
        throw e;
      }
      const v = ka.tanimlar;
      if (ka.degisenler.length) {
        console.info(`Tanımlar: yeni öğenin kodu sunucudakiyle çakıştı, sıradaki koda geçti: ${ka.degisenler.map((d) => `${d.ad} ${d.alan} ${d.eski}→${d.yeni}`).join(", ")}`);
        if (typeof window !== "undefined" && window.__tanimKodlariAyrildi) window.__tanimKodlariAyrildi(ka.degisenler);
      }
      // TANIM ÇIKARMA KAPISI (1.744.968 düzeltmesi — kullanıcı, M14 4. tur sonrası: "968'in tanım silme kapısını kapat: güvenilir başlangıç
      // kopyası yoksa öğe silinmediğini varsayma. M14 yokken veya durumu belirsizken tanım çıkarma gönderilmesin."). İlk 968 kapısı bu cihazın
      // TABANINA bakıyordu (`tanimdanDusenler(tekilTabanOku(...), veri)`): taban yoksa (ilk yükleme, yeni cihaz, yenilemeden sonra bellekte
      // taban yok) "çıkarma yok" sayıp yazıyordu. Doğru karşılaştırma, sunucunun GÜNCEL satırı (az önce okundu, sürüm koşullu yazılacak) ile
      // gerçekten gönderilecek hâl `v`: sunucuda olup `v`de olmayan her liste öğesi bu PATCH'le silinir. Çıkarma varsa sunucuda çöp işlevinin
      // varlığı (040 `copKaynakSilmeKapisi`) bilinmeli — yoksa kalıcı ret (inceleme); 969'dan beri bilinmiyorsa da kalıcı ret (inceleme — kendiliğinden yeniden gönderilmez).
      // Çıkarmasız tanım değişiklikleri (ekleme / düzenleme) etkilenmez. Satırsız ilk oluşturmada çıkarılacak öğe yoktur.
      // 969 (kullanıcı: "Bekleyen silmeler yeniden kurulum sonrası kullanıcı onayı olmadan gönderilmesin."): tanımlar TEK belge — incelemedeki
      // çıkarma, kullanıcının sonraki herhangi bir tanım değişikliğiyle (ölçüldü, birim-tanim-cop-kapi T7) birlikte gidiyordu. Önceki yazma
      // çöp kapısında kalıcı ret aldıysa (CP-YOK-KAYNAK / CP-BILINMIYOR-KAYNAK, defterde inceleme) ve bu yazma hâlâ çıkarma içeriyorsa
      // yalnız şeritteki "Yeniden dene" (100 → `secenek.elleYenidenDeneme`) gönderir; diğer yazmalar aynı kodla incelemede kalır.
      if (satir && typeof copKaynakSilmeKapisi === "function" && typeof tanimdanDusenler === "function" && tanimdanDusenler(bulut, v).length) {
        const onceki = bekleyenYazmalariOku()[anahtar];
        if (onceki && onceki.inceleme && /^CP-(YOK|BILINMIYOR)-KAYNAK$/.test(String(onceki.kod || "")) && !secenek.elleYenidenDeneme) {
          const e = new Error("Tanım öğesi çıkarma incelemede bekliyor — yalnız «Yeniden dene» ile gönderilir; bu değişiklik çıkarmayla birlikte "
            + "gideceği için gönderilmedi (kayıt yerinde, incelemede)");
          e.kaliciRet = true; e.kod = onceki.kod;
          throw e;
        }
        await copKaynakSilmeKapisi("tanimlar", ["tekil"]);
      }
      if (satir && Number.isFinite(surum)) {
        const yazilan = await supabaseIstek(`tanimlar?id=eq.tekil&surum=eq.${surum}&select=id,surum`, {   // 948: dönüş yalnız id / surum (veri sütunu okunmaz)
          method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ veri: v }),
        });
        if (!Array.isArray(yazilan) || yazilan.length === 0) {   // arada başka yazma → yeniden oku-birleştir
          await new Promise((ok) => setTimeout(ok, 60 * (deneme + 1)));
          continue;
        }
      } else if (!satir) {
        // İLK OLUŞTURMA KOŞULLU (v1.744.932; kullanıcı 16 Aralık: "Yeni cihazdan ilk Tanımlar oluşturmanın sunucuda mevcut kaydı
        // değiştiremeyen koşullu oluşturma olduğunu doğrula"). Ölçüm (k10 T-YENI, 931): yeni cihazda 931'in üç koşulu (090 "yeni" kararı,
        // taban yok, "sunucuda görüldü" işareti yok) birlikte sağlanıyor; okuma satırsız döndüğü hâlde sunucuda kayıt VARSA eski
        // `POST resolution=merge-duplicates` (upsert) o kaydı bu cihazın kopyasıyla DEĞİŞTİRİYORDU (kullanıcılar / yetkiler / ücret / marj
        // gidiyordu). Artık `resolution=ignore-duplicates`: kayıt yoksa oluşur, varsa sunucu DOKUNMAZ (`on conflict do nothing`) ve
        // `return=representation` boş dizi döner. Boş dönüş = "sunucuda kayıt var ama okuma göremedi" → işaret konur, döngü yeniden okur;
        // okuma yine satırsızsa 931 kapısı (`tanimIlkYazmaSerbestMi`) yazmayı TABAN_DOGRULANAMADI ile durdurur, kayıt bekleyen defterde kalır.
        const olusan = await supabaseIstek("tanimlar?select=id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify([{ id: "tekil", veri: v }]) });
        if (!Array.isArray(olusan) || olusan.length === 0) {
          tanimSunucudaGoruldu();
          console.warn("Tanımlar: okuma satırsız döndü ama sunucuda kayıt VAR — ilk oluşturma yapılmadı (mevcut kayıt değişmedi); yeniden okunuyor");
          continue;
        }
      } else {
        // Satır var ama sürüm sütunu yok (eski şema): birleşik hâl yazılır. (948: M7b4 kurulu zincirde bu dala girilmez — `surum` hep
        // vardır; `merge-duplicates` orada `tanimlar.veri` okunamadığı için 42501 verirdi, K21 İ6c. Yalnız sürüm sütunsuz eski şema için.)
        await supabaseIstek("tanimlar", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify([{ id: "tekil", veri: v }]) });
      }
      if (u.toplam !== 0 || v !== u.tanimlar) {
        // katman-muaf: tekilYaz'ın kendi gövdesi — birleşik hâl yerele de yazılır (arada daha yeni kayıt yoksa).
        if (_tekilSayac[anahtar] === benimSiram) guvenliYaz(anahtar, JSON.stringify(v), true);
        console.info(`Tanımlar bulutla birleştirildi (${tetikleyen}${deneme ? `, ${deneme + 1}. deneme` : ""}): ${u.metin}`);
        if (typeof window !== "undefined" && window.__tanimlarBirlesti) window.__tanimlarBirlesti({ birlesik: v, gonderilen: veri, ozet: u, tetikleyen });
      }
      return v;
    }
    throw new Error("Tanımlar art arda başka cihazlarca değiştirildi — bu cihazın değişikliği yazılamadı, yeniden denenecek");
  };
  // TANIM ÇÖP NİYETİ ÖNCE (1.744.966, M14 2. tur — kullanıcı: "“Kayıt yok” durumunu silme kanıtı sayma. Tanım … yollarında kaynak, oturum
  // ve silme işlemi güvenilir biçimde eşleşsin."). Tanımlar tek satırdır, silme izi tutulmaz: sunucu tanım çöp kaydını YALNIZ öğeyi
  // çıkaran PATCH ile aynı işlemde yayınlar (M14 `m14_cop_tanim_yayinla`), sonradan gelen niyeti CP003 ile reddeder. 965'te bu yazma çöp
  // niyetini BEKLEMİYORDU (sıra kaçınca tanım çöpü reddedilirdi). Kaynak silen öbür yazmalar gibi açık çöp işaretlerini bekler (040), yazma
  // bitince `bekliyor` çöp kayıtları yeniden sorulur.
  const tanimNiyetBekle = (f) => (tablo === "tanimlar" && typeof copNiyetleriBekle === "function"
    ? () => copNiyetleriBekle().then(f).then((v) => { if (typeof copNiyetTazele === "function") copNiyetTazele(); return v; })
    : f);
  const isi = () => (birlestir
    ? tanimNiyetBekle(tanimSurumlu)()
    // Öbür tek parça tablolar: üç yönlü birleştir → yaz (tanımlar bu yoldan GİTMEZ — yukarıda kendi koşullu yazması var).
    : (ucYonlu
      ? supabaseIstek(`${tablo}?id=eq.tekil&select=veri`).then((r) => {
          const bulut = Array.isArray(r) && r[0] ? r[0].veri : null;
          if (bulut === null || bulut === undefined) return veri;
          const b = ucYonluBirlestir(veri, bulut, tekilTabanOku(tablo));
          if (JSON.stringify(b) !== JSON.stringify(veri)) {
            // katman-muaf: tekilYaz'ın kendi gövdesi — birleşik hâl yerele de yazılır (arada daha yeni kayıt yoksa).
            if (_tekilSayac[anahtar] === benimSiram) guvenliYaz(anahtar, JSON.stringify(b), true);
            if (typeof window !== "undefined" && window.__tekilBirlesti) window.__tekilBirlesti(tablo, b, gonderilen);
          }
          return b;
        })
      : Promise.resolve(veri)).then((v) => supabaseIstek(tablo, {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify([{ id: "tekil", veri: v }]),
    }).then(() => v))).then((v) => {
      // Taban = bu cihazın ekranındaki hâl (gönderdiği), birleşik hâl değil: ekran henüz birleşiği göstermiyorsa bir sonraki
      // yazmada buluttan gelen kayıtlar "bu cihaz sildi" sayılmasın. Ekran birleşiğe geçince (yoklama) taban da güncellenir.
      // TANIMLAR (v1.744.16): ekran birleşik hâle hemen geçer (100 `__tanimlarBirlesti`) — taban sunucuya giden birleşik hâl.
      tekilTabanAyarla(tablo, birlestir ? v : gonderilen);
      if (tablo === "tanimlar") tanimBekleyenTabanSil();
    });
  // KASA & BANKA v2 (v1.729.0, 038 `kasaV2Yuku`): geçiş yapıldıysa (`stk_ayar.kasa_aktif`) belge YAZILMAZ — `muhasebe` artık
  // salt-okur görünüm. Bu cihazın tabanla yeni hâl arasındaki farkı satır olarak `kas_yaz`a gider: başka cihazın kaydına
  // dokunulmaz, bayat ya da boş liste hiçbir şeyi silemez, silme iptaldir. Fark kuyrukta SIRASI GELİNCE hesaplanır (önceki
  // yazmanın kurduğu taban üstünden); düşen yazmada taban ilerlemez, sonraki yazma düşen farkı da taşır. Birleştirme ve
  // `birlestirme: false` burada anlamsız (fark zaten yalnız bu cihazın değişikliği). İşlem zarfı (`secenek.zarf`, 040):
  // tahsilat / ödeme / peşin fişte kasa satırları cari (ve stok) satırlarıyla tek `fis_yaz`da — zarf kendi kuyruğunu tutar.
  const kasaV2 = tablo === "muhasebe" && typeof kasaV2Aktif === "function" && kasaV2Aktif();
  const kasaIsi = () => {
    const yuk = kasaV2YukHazirla(gonderilen, secenek);   // toplu iptal kilidi burada (038)
    return yuk ? v2KopruGonder([{ tur: "kasa", yuk }]) : Promise.resolve();
  };
  // TEK PARÇA LİSTELER v2 (v1.730.0, 038 `listeV2Yuku`): teklif, fatura, koli, görev, model, fiş defteri, mesaj — Kasa ile aynı
  // ilke: geçiş yapılmış listede dizi YAZILMAZ, bu cihazın farkı `lst_yaz`a gider; kuyrukta, taban üstünden, kilitli.
  const listeV2 = !kasaV2 && typeof listeV2Aktif === "function" && listeV2Aktif(tablo);
  // K-249-6 (1.744.964, 038 `listeV2Hazirla`): incelemedeki kayıtlar yükten çıkar; başarıda yeni taban onlarda sunucu hâlini korur. Ret
  // gelirse yük hataya iliştirilir: catch reddedilen kayıtları kayıt kayıt incelemeye alır (taban ilerlemez, sonraki yazma göndermez).
  let listeTabani = gonderilen;
  const listeIsi = () => {
    const h = listeV2Hazirla(tablo, gonderilen, secenek);   // toplu iptal kilidi burada (038)
    listeTabani = h.taban;
    return h.yuk ? listeV2Gonder(tablo, h.yuk).catch((e) => { if (e && typeof e === "object") e.listeYuku = h.yuk; throw e; }) : Promise.resolve();
  };
  // Sunucu ayarı okunamadıysa (045) muhasebe ve listeler bekletilir: hangi yoldan yazılacağı bilinmiyor.
  const ayarEngeli = typeof v2AyarYazmaEngeli === "function" ? v2AyarYazmaEngeli(tablo) : null;
  const gidecek = ayarEngeli
    ? Promise.reject(ayarEngeli)
    : listeV2
    ? tabloKuyrugunaAl(tablo, listeIsi).then(() => { tekilTabanAyarla(tablo, listeTabani); })
    : kasaV2
    ? ((secenek.zarf && secenek.zarf.kabul(tablo)) ? secenek.zarf.ekle(tablo, gonderilen, secenek) : tabloKuyrugunaAl(tablo, kasaIsi))
      .then((r) => {
        // Zarfın öteki tablosunda sürüm çakışması: hiçbiri yazılmadı — kasa da bekleyen deftere (yeniden gönderilir).
        if (r && r.__cakisma) throw new Error("sürüm çakışması — Kasa & Banka buluta yazılmadı");
        tekilTabanAyarla(tablo, gonderilen);
      })
    : (typeof tabloKuyrugunaAl === "function" ? tabloKuyrugunaAl(tablo, isi) : isi());
  gidecek.then(() => bulutYazmaBitti(tablo), () => bulutYazmaBitti(tablo));
  return Promise.all([
    yerel,
    gidecek.then(() => { delete _tekilKayitRetleri[anahtar]; bekleyenYazmaSil(anahtar); if (tablo === "tanimlar" && typeof incelemeSil === "function" && incelemeOku().tanimlar) incelemeSil("tanimlar", "tekil"); if (typeof window !== "undefined" && window.__supabaseBasariBildir) window.__supabaseBasariBildir(tablo); }).catch((e) => {
      console.error("Supabase yazma hatası:", tablo, e);
      // Toplu silme engeli (Kasa & Banka / liste v2, 038) bekleyen yazma DEĞİLDİR — 040 tabloYaz ile aynı kural.
      // Kalıcı ret (v1.744.0, KRnnn): tek parça belgede satır ayrılamaz — kayıt "inceleme" işaretlenir, kendiliğinden denenmez.
      // Eksik yükleme kilidi (kapı, v1.744.16) bekleyen DEĞİLDİR: eksik hâl sonraki açılışta "yerel esas" sayılmasın.
      if (e && e.yazmaKapisi === "eksik-yukleme") return;
      if (tablo === "tanimlar") tanimBekleyenTabanSakla(_tekilTaban.tanimlar);
      // TANIM ÇAKIŞMASI (B2): şeritte (100) hangi öğede ne çakıştığı ve iki seçenek — kendiliğinden yeniden gönderilmez.
      if (tablo === "tanimlar" && e && e.kod === "CAKISMA" && typeof incelemeEkle === "function") {
        incelemeEkle("tanimlar", "tekil", { kod: "CAKISMA", sebep: e.message, anahtar, cakismalar: (e.cakismalar || []).slice(0, 30) });
      }
      if (tablo === "tanimlar" && e && e.kod === "TABAN_DOGRULANAMADI" && typeof incelemeEkle === "function") {
        incelemeEkle("tanimlar", "tekil", { kod: "TABAN_DOGRULANAMADI", sebep: e.message, anahtar, tetikleyen });
      }
      // K-249-6 (1.744.964): liste v2'de kalıcı ret KAYIT düzeyinde incelemeye alınır — reddedilen yükün her kaydı (değişen / yeni →
      // yerel hâli, iptal → silme). Tablo düzeyinde bekleyen işaret KONMAZ: o işaret 090'da "yerel esas" birleşimini açar ve sonraki
      // yazmada farkı yeniden kurdururdu; incelemedeki kayıtlar hazırlıkta (038) zaten ayrılır, gösterim `listeIncelemeUygula` ile.
      // Bu yazmadan önce kalmış bekleyen işaret (ör. ağ hatası) yerinde kalır. Sonucu belirsiz hata (kaliciRet yok) eskisi gibi bekleyen.
      if (e && e.kaliciRet && e.listeYuku && typeof incelemeEkle === "function") {
        const ek = { kod: e.kod, sebep: e.message, anahtar };
        e.listeYuku.kayitlar.forEach((k) => incelemeEkle(tablo, String(k.id), { ...ek, liste: { veri: k.veri } }));
        e.listeYuku.iptal.forEach((id) => incelemeEkle(tablo, String(id), { ...ek, liste: { sil: true } }));
        _tekilKayitRetleri[anahtar] = { hata: e.message, kod: e.kod };
      } else if (!(e && e.topluSilmeEngeli) || bekleyenYazmalariOku()[anahtar]) bekleyenYazmaEkle(anahtar, tablo, e && e.message, e && e.kaliciRet ? { inceleme: true, kod: e.kod } : undefined);
      if (typeof window !== "undefined" && window.__supabaseHataBildir) {
        window.__supabaseHataBildir(tablo, String(e && e.message || e));
      }
    }),
  ]).then(() => yerel);
}

