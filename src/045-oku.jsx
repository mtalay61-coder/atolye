let supabaseSonHata = null;

// =============================================================================================
// SUPABASE'DEN OKUMA
//
// Yazma tarafı kayıt bazlı; okuma tarafı ise TÜM tabloları çekip uygulamanın beklediği iç içe
// yapıya geri kurar. Uygulama kodu `stok[i].variants` ve `stok[i].hareketler` bekliyor —
// veritabanında bunlar ayrı tablolar. Dönüşüm burada yapılıyor ki uygulamanın geri kalanı
// veritabanı yapısını hiç bilmesin.
//
// Sayfalama: Supabase varsayılan olarak 1000 satır döndürür. Stok hareketleri kısa sürede bunu
// aşar, bu yüzden aralık başlığıyla parça parça çekiliyor — aksi halde eski hareketler sessizce
// kaybolur ve bakiye tutmaz.
let _siparisDurumSunucu = false;
// MALİ GİZLİLİK OKUMA YOLU (7-0b-1, 15 Aralık — yalnız yerel dal; sunucu paketi M7-0b1). Sunucuda `mali_gizlilik` bayrağı açıkken
// `urunler` / `cop` / `gunluk` / `silinen_arsiv` tablolarının fiyat (ve fiyat taşıyan) sütunları HİÇBİR rol için doğrudan okunamaz
// (sütun hakkı; `select=*` 42501). Okuma maskeli sunucu işleviyle yapılır: `urunler_oku` / `cop_oku` / `gunluk_oku` / `arsiv_oku`.
// Bu işlevler yetkiye göre gizli alanı yanıttan KALDIRIR ve satıra `gizli_alanlar` (çöp kopyasında `gizliAlanlar`) yazar — 036'daki
// maskeleme sözleşmesi; çıplak null hiç dönmez.
// NEDEN BAYRAK OKUMASI DEĞİL DE "RET GÖRÜLÜNCE GEÇ": bayrak kapalıyken istemci BUGÜNKÜ isteği gönderir, ek istek yok — bayrak kapalı
// davranış (ve bütün sınama çıktıları) aynı kalır. Bayrak açılınca ilk doğrudan okuma 42501 alır; o tablo için maskeli yola geçilir ve
// oturum boyunca orada kalınır (işlev bayrak kapalıyken de doğru, yine yetkiye göre maskeli sonuç verir — güvenli yön). İşlev sunucuda
// YOKSA (paket kurulmamış, 404 / 42883) asıl hata gösterilir: sessizce boş liste dönmez.
// Sürüm beyanı (başlıklar) bu karara girmez: hangi yolun açık olduğunu sunucu söyler.
const _maskeliOkuma = new Set();
function maskeliOkumaSifirla() { _maskeliOkuma.clear(); }
function maskeliOkumaKullaniliyorMu(tablo) { return _maskeliOkuma.has(tablo); }
// 7b-1 (16 Aralık): `cari_hareketleri` de — sunucu M7b1-cari 'cari' bayrağı açıkken car_hareket'in tutar / aciklama / ek sütunlarını
// kapatır (görünüm security_invoker → `select=*` 42501, Yönetici dahil); okuma `cari_hareketleri_oku` (S-3 satır kuralıyla maskeli).
// 7b-1 devamı (17 Aralık, sunucu M7b1-fk): aynı cari tutarının öteki yolları — `fis_listesi` (stk_fis başlığı + hareket kopyaları),
// `muhasebe` (kas_hareket / kas_cek veri), `fis_defteri` (eski defter, lst_kayit). Bayrak açıkken doğrudan okuma Yönetici dahil 42501
// (fiş defteri satır kuralı: tam görmeyene 42501); okuma fis_listesi_oku / muhasebe_oku / fis_defteri_oku. Tam gören (cari ∧ alış ∧
// satış ya da Yönetici) maskesiz tabanın AYNISINI alır → fiş defteri / kasa ekranları yetkiliye bugünkü gibi çalışır (K12F F2).
// 7b-2 (17 Aralık, sunucu M7b2): `siparis_kalemleri` — 'siparis' bayrağı açıkken tablo hakkı `fiyat` sütunu HARİÇ sütunlara iner
// (`select=*` 42501, Yönetici dahil); okuma `siparis_kalemleri_oku` (satır başına: Satış → satış, Alış → alış, öteki tür → ikisi birden;
// gizli kalemde `fiyat` yok, `gizli_alanlar: ["fiyat"]`). Açık sütun listesiyle okuma (159 stk2 kabul / ihtiyaç) bayraktan etkilenmez.
// 7b-3 (17 Aralık, M7b3): `teklifler` / `faturalar` — 'teklif' bayrağı açıkken `lst_belge` (görünüm) görmeyene de Yönetici dahil herkese 42501
// verir; okuma `teklif_oku` (görene tam belge, görmeyene maskeli: kalem fiyatı / KDV / not / kur yok, `gizliAlanlar`). Yanıttaki `imzalar`
// (kayıt başına sunucu imzası) `_teklifImzalari`nda tutulur: siparişe dönüşümde "okuduğum hâl hâlâ güncel mi" denetimi için sunucuya gider.
// 948 (M7b4 §10): `tanimlar` — kullanıcı listesi. `veri` sütunu doğrudan okunmaz (bayraktan bağımsız, Yönetici dahil); okuma `tanimlar_oku`
// (030 `tanimlarIslevleOku`; Yönetici tam liste, öteki kendi kaydı tam + ötekilerin yalnız id / ad / rol / pasif, e-posta yok).
// 961 (M13, 19 Aralık; K-1 açık okuma bulgusu): `cariler` / `siparisler` / `siparisler_okuma` — sunucu M13 kuruluysa tablo hakkı dar sütunlara
// iner (cariler: id, unvan, tip, kod, pasif, para birimi, fiyat grubu, sürüm, barkod, bağlı prosesler; siparisler: kimlik / no / tür / cari /
// durum / tarihler / ambalaj / defter-kur bilgisi), `select=*` herkese (Yönetici dahil) 42501. Tam satır `cariler_oku` / `siparisler_oku`
// işlevinden: kişisel bilgi (telefon, vergi no, adres, ek iletişim / kimlik) Cari görüntüleme, müşteri kodu / not / ek Sipariş görüntüleme
// ister; gizli alan satırdan KALKAR ve `gizli_alanlar`a yazılır (036 — yazma yükü gizli alanı göndermez, sunucu M1301 / M1302 ayrıca reddeder).
// M13 kurulmamış sunucuda doğrudan okuma bugünkü gibi çalışır (ret gelmez, geçiş olmaz).
const MASKELI_OKUMA_TABLOLARI = new Set(["urunler", "cop", "cari_hareketleri", "fis_listesi", "muhasebe", "fis_defteri", "siparis_kalemleri", "teklifler", "faturalar", "tanimlar",
  "cariler", "siparisler", "siparisler_okuma"]);
let _teklifImzalari = {};
function teklifImzasi(id) { return _teklifImzalari[id] || null; }
function teklifImzalariniBirlestir(yeni) { if (yeni && typeof yeni === "object") _teklifImzalari = { ..._teklifImzalari, ...yeni }; }
function sutunHakkiReddiMi(durum, metin) { return (durum === 401 || durum === 403) && /42501|permission denied/i.test(String(metin || "")); }
// `select=a,b,c` → ["a","b","c"]; `*` ya da yok → null (bütün izinli alanlar). Öteki sorgu parçaları (order / süzgeç) maskeli
// işlevde YOK: `urunler` ve `cop` 045'te süzgeçsiz okunur, sıra işlevde kimliğe göredir (sayfalama kararlı).
function _secimSutunlari(sorgu) {
  const m = String(sorgu || "").match(/(?:^|&)select=([^&]*)/);
  if (!m || m[1] === "*" || m[1] === "") return null;
  return decodeURIComponent(m[1]).split(",").map((x) => x.trim()).filter(Boolean);
}
// Cari hareketi sırası (045 `supabasedenOku`: order=tarih.desc,id.asc) istemcide kurulur: işlev sayfalamayı kararlı tutmak için
// cari_id, id sırasıyla verir. Tarih metin (YYYY-MM-DD…) — doğrudan karşılaştırma REST sırasıyla aynı (boş tarih sonda: desc'te
// PostgreSQL null'ları başa koyar; boş metin '' en küçüktür → sonda. Fark yalnız tarihsiz satırda; ekranlar kendi sırasını kurar).
function cariHareketSirasi(a, b) {
  const t = String(b.tarih || "").localeCompare(String(a.tarih || ""));
  return t !== 0 ? t : String(a.id || "").localeCompare(String(b.id || ""));
}
async function maskeliTumSatirlar(tablo, sorgu) {
  if (tablo === "cari_hareketleri") {
    const parcaBoyu = 1000;
    const hepsi = [];
    for (let atla = 0; ; atla += parcaBoyu) {
      const parca = await supabaseIstek("rpc/cari_hareketleri_oku", { method: "POST",
        body: JSON.stringify({ p_cari_idler: null, p_sinir: parcaBoyu, p_atla: atla }) });
      const dizi = Array.isArray(parca) ? parca : [];
      hepsi.push(...dizi);
      if (dizi.length < parcaBoyu) break;
    }
    return /order=tarih\.desc/.test(String(sorgu || "")) ? hepsi.sort(cariHareketSirasi) : hepsi;
  }
  // Sipariş kalemleri (7b-2): işlev istemcinin doğrudan okumasıyla AYNI sırayı verir (sira, id — 045 `order=sira.asc,id.asc`), 1000'lik
  // sayfalarla. Süzgeç yok (045 bütün kalemleri okur; kalemler siparişe göre istemcide gruplanır).
  if (tablo === "siparis_kalemleri") {
    const parcaBoyu = 1000;
    const hepsi = [];
    for (let atla = 0; ; atla += parcaBoyu) {
      const parca = await supabaseIstek("rpc/siparis_kalemleri_oku", { method: "POST",
        body: JSON.stringify({ p_sinir: parcaBoyu, p_atla: atla, p_siparis_idler: null }) });
      const dizi = Array.isArray(parca) ? parca : [];
      hepsi.push(...dizi);
      if (dizi.length < parcaBoyu) break;
    }
    return hepsi;
  }
  // Teklif / fatura (7b-3): görünümle AYNI satır biçimi ([{ id: "tekil", veri }]); imzalar yalnız tekliflerde tutulur.
  if (tablo === "teklifler" || tablo === "faturalar") {
    const r = await supabaseIstek("rpc/teklif_oku", { method: "POST", body: JSON.stringify({ p_tablo: tablo }) });
    const dizi = Array.isArray(r) ? r : [];
    if (tablo === "teklifler") _teklifImzalari = (dizi[0] && dizi[0].imzalar && typeof dizi[0].imzalar === "object") ? { ...dizi[0].imzalar } : {};
    return dizi.map((s) => ({ id: s.id, veri: s.veri }));
  }
  if (tablo === "tanimlar") {
    _tanimlarIslevle = true;
    return tanimlarIslevleOku(`tanimlar?${String(sorgu || "select=*")}`);
  }
  if (tablo === "cop") {
    const r = await supabaseIstek("rpc/cop_oku", { method: "POST", body: "{}" });
    return Array.isArray(r) ? r : [];
  }
  // Tek satırlık belgeler: işlev görünümle AYNI satır biçimini döner ([{ id: "tekil", veri }]).
  if (tablo === "muhasebe" || tablo === "fis_defteri") {
    const r = await supabaseIstek(tablo === "muhasebe" ? "rpc/muhasebe_oku" : "rpc/fis_defteri_oku", { method: "POST", body: "{}" });
    return Array.isArray(r) ? r : [];
  }
  // Fiş listesi: satır {id, olusturma, iptal, veri}; işlev olusturma desc, id sırasıyla sayfalar (istemcinin tek sorgusu
  // 078 `sunucuFisleriniOku`: select=veri&order=olusturma.desc — sıra aynı).
  if (tablo === "fis_listesi") {
    const parcaBoyu = 1000;
    const hepsi = [];
    for (let atla = 0; ; atla += parcaBoyu) {
      const parca = await supabaseIstek("rpc/fis_listesi_oku", { method: "POST", body: JSON.stringify({ p_sinir: parcaBoyu, p_atla: atla }) });
      const dizi = Array.isArray(parca) ? parca : [];
      hepsi.push(...dizi);
      if (dizi.length < parcaBoyu) break;
    }
    return hepsi;
  }
  // Cari / sipariş (M13): urunler_oku ile aynı biçim (DB sütun adları + `gizli_alanlar`, kimlik sırası, 1000'lik sayfa). `siparisler_okuma`
  // görünümünün yerine geçerken durum sunucuda hesaplanır (p_durum_hesap — görünümle aynı `siparis_durum_hesap`).
  if (tablo === "cariler" || tablo === "siparisler" || tablo === "siparisler_okuma") {
    const islev = tablo === "cariler" ? "rpc/cariler_oku" : "rpc/siparisler_oku";
    const sutunlar = _secimSutunlari(sorgu);
    const hepsi = [];
    for (let atla = 0; ; atla += 1000) {
      const govde = { p_sutunlar: sutunlar, p_sinir: 1000, p_atla: atla, p_idler: null };
      if (tablo !== "cariler") govde.p_durum_hesap = tablo === "siparisler_okuma";
      const parca = await supabaseIstek(islev, { method: "POST", body: JSON.stringify(govde) });
      const dizi = Array.isArray(parca) ? parca : [];
      hepsi.push(...dizi);
      if (dizi.length < 1000) break;
    }
    return hepsi;
  }
  const sutunlar = _secimSutunlari(sorgu);
  const parcaBoyu = 1000;
  const hepsi = [];
  for (let atla = 0; ; atla += parcaBoyu) {
    const parca = await supabaseIstek("rpc/urunler_oku", { method: "POST",
      body: JSON.stringify({ p_sutunlar: sutunlar, p_sinir: parcaBoyu, p_atla: atla, p_idler: null }) });
    const dizi = Array.isArray(parca) ? parca : [];
    hepsi.push(...dizi);
    if (dizi.length < parcaBoyu) break;
  }
  return hepsi;
}

async function supabaseTumSatirlar(tablo, sorgu = "select=*") {
  if (tablo === "siparisler" && _siparisDurumSunucu) tablo = "siparisler_okuma";
  if (MASKELI_OKUMA_TABLOLARI.has(tablo) && _maskeliOkuma.has(tablo)) return maskeliTumSatirlar(tablo, sorgu);
  const parcaBoyu = 1000;
  let baslangic = 0;
  let jetonTekrari = 0;
  const hepsi = [];
  for (;;) {
    const yanit = await fetch(`${SUPABASE_URL}/rest/v1/${tablo}?${sorgu}`, {
      headers: {
        ...(await yetkiBasliklari()),
        Range: `${baslangic}-${baslangic + parcaBoyu - 1}`,
      },
    });
    // Jeton yenilenip aynı aralık tekrar isteniyor. SAYAÇ ŞART: yenileme başarılı olup sunucu
    // yine de 401 verirse (RLS reddi) koşul her turda tutar ve döngü hiç bitmezdi.
    if (yanit.status === 401 && _oturum && jetonTekrari === 0 && (await jetonTazele())) {
      jetonTekrari++;
      continue;
    }
    if (!yanit.ok) {
      // Sütun hakkı reddi (mali gizlilik bayrağı açık) → maskeli işleve geç; yalnız ilk sayfada (yarıda geçiş karışık liste verirdi).
      // YALNIZ KULLANICI OTURUMUYLA (1.744.925, Ö-4 ölçümü): oturumsuz (yalnız yayımlanabilir anahtarla) okuma da 42501 alır — giriş
      // açık kurulumda anonim rolün tabloya hiç hakkı yoktur, bayrakla ilgisi yoktur. Eskiden bu da maskeli yola geçiriyordu: bayrak
      // KAPALIYKEN davranış değişiyor (giriş ekranı yerine maskeli işlev çağrısı). Oturumsuz ret eskisi gibi HTTP hatası → 090 giriş ekranı.
      if (MASKELI_OKUMA_TABLOLARI.has(tablo) && baslangic === 0 && oturumVarMi()) {
        const metin = await yanit.text().catch(() => "");
        if (sutunHakkiReddiMi(yanit.status, metin)) { _maskeliOkuma.add(tablo); return maskeliTumSatirlar(tablo, sorgu); }
      }
      throw new Error(`${tablo}: HTTP ${yanit.status}`);
    }
    const parca = await yanit.json();
    hepsi.push(...parca);
    if (parca.length < parcaBoyu) break;
    baslangic += parcaBoyu;
  }
  return hepsi;
}

// v2 GEÇİŞ BAYRAKLARI (038) — `stk_ayar` satırı. v1.726.0'dan beri açılış okumasının içindeydi; v1.730.1'de (baştan aşağı
// denetim) ayrı: okuma AĞDAN düşerse ilk açılışta bayraklar "kapalı" kalıyor, yazmalar ESKİ yola — görünüme / kapalı tabloya —
// gidip yarım kalıyordu (ana satır yazılır, alt satır 42501). Artık durum tutulur:
//   · okundu → bayraklar ayarlandı;
//   · tablo YOK (stok-v2.sql hiç çalıştırılmamış: 404 / PGRST205 / 42P01) → v2 yok, bayraklar kapalı — doğru durum, "okundu";
//   · başka hata (ağ) → önce hiç okunmadıysa "bilinmiyor": v2'ye geçebilecek tabloların yazması bekletilir (040 / 030
//     `v2AyarBilinmiyorMu`), bekleyen yeniden gönderimi önce bayrakları yeniden okur (100).
// Başlangıç "okundu": açılış okuması hiç denenmeden yazma olmaz (uygulama önce yükler); birim testleri ayar okumadan yazar.
let _v2AyarDurumu = "okundu";
let _v2AyarBasarili = false;
function v2AyarBilinmiyorMu() { return _v2AyarDurumu !== "okundu"; }
function v2AyarDurumuAyarla(d) { _v2AyarDurumu = d; }
function v2AyarlariniOku() {
  return supabaseTumSatirlar("stk_ayar", "select=*").then(
    (ayar) => {
      stokV2AktifAyarla(!!(ayar && ayar[0] && ayar[0].aktif));
      cariV2AktifAyarla(!!(ayar && ayar[0] && ayar[0].cari_aktif));
      altV2AktifAyarla(!!(ayar && ayar[0] && ayar[0].alt_aktif));
      kasaV2AktifAyarla(!!(ayar && ayar[0] && ayar[0].kasa_aktif));   // Kasa & Banka v2 (v1.729.0, 030 tekilYaz)
      // Tek parça listeler v2 (v1.730.0, 030 tekilYaz): yalnız geçişte gerçekten taşınan listeler (tablosu olmayan atlanır).
      listeV2TablolariAyarla(ayar && ayar[0] && ayar[0].liste_aktif ? ayar[0].liste_tablolari : []);
      // Tek fiş defteri (v1.732.0, 078): fis-defteri.sql kurulduysa `fis_aktif` sütunu var — fiş kesen yollar fis_kes'e gider.
      fisDefteriKuruluAyarla(!!(ayar && ayar[0] && Object.prototype.hasOwnProperty.call(ayar[0], "fis_aktif")));
      _siparisDurumSunucu = !!(ayar && ayar[0] && ayar[0].siparis_durum_sunucu);
      _v2AyarDurumu = "okundu";
      _v2AyarBasarili = true;
    },
    (e) => {
      const m = String((e && e.message) || e);
      if (/\b404\b|PGRST205|42P01|does not exist|bulunamad/i.test(m)) { _v2AyarDurumu = "okundu"; _v2AyarBasarili = true; fisDefteriKuruluAyarla(false); return; }   // v2 kurulmamış
      if (!_v2AyarBasarili) _v2AyarDurumu = "bilinmiyor";   // daha önce okunduysa o değer kalır
    });
}
// v2'ye geçebilecek bulut tabloları: ayar bilinmezken bunlara yazılmaz (bekleyen deftere düşer).
const V2_ETKILI_TABLOLAR = new Set(["urunler", "cariler", "siparisler", "uretim", "muhasebe",
  "teklifler", "faturalar", "koliler", "gorevler", "modeller", "fis_defteri", "mesajlar"]);
function v2AyarYazmaEngeli(tablo) {
  if (!V2_ETKILI_TABLOLAR.has(tablo) || !v2AyarBilinmiyorMu()) return null;
  return new Error(`Sunucu ayarı (v2 geçişi) henüz okunamadı — ${tablo} yazması bekletildi, bağlantı gelince gönderilir`);
}

// snake_case sütunları camelCase alanlara çevirir (okuma yönü).
// Sütun adı ile uygulama alanı birebir örtüşmediğinde açık eşleme gerekir; otomatik kural
// yetmez. `fiyat` sütunu uygulamada `birimFiyat` olarak yaşıyor.
// `on_yuz`/`arka_yuz` → `on`/`arka`: sütun adında "yüz" var çünkü "on" tek başına SQL'de
// okunaksız; uygulamada ise nesne zaten `cekGorsel` bağlamında, ikinci kelime gürültü.
const OKUMA_ISTISNA = {
  not_metni: "not", fiyat: "birimFiyat", min_stok: "minStok",
  on_yuz: "on", arka_yuz: "arka",
};
function alanAdi(sutun) {
  if (OKUMA_ISTISNA[sutun]) return OKUMA_ISTISNA[sutun];
  return sutun.replace(/_([a-z])/g, (_, h) => h.toUpperCase());
}
// `ek` köke açılır (v1.545.0, 035 `semaDisiAlanlar`): KDV oranı, kalem notları, iptal zamanı… Açılmazsa
// uygulama `k.kdvOrani` diye bakar, `k.ek.kdvOrani`yi görmez. Sütun değeri ek'tekini ezer (sütun asıl).
function ekiKokeAc(kayit) {
  const { ek, ...kalan } = kayit || {};
  return ek && typeof ek === "object" && !Array.isArray(ek) ? { ...ekAcilacak(ek), ...kalan } : kalan;
}
// YAZIM KİMLİĞİ köke AÇILMAZ (v1.744.165, 025 `YAZIM_KIMLIK_ALANI`): yalnız yazma katmanının yanıt kaybını tanıması içindir; kayda girerse
// ekranda / dışa aktarmada görünür ve başka yazmalara taşınırdı. Her PATCH kendi kimliğini yeniden koyar.
function ekAcilacak(ek) {
  if (!ek || typeof ek !== "object" || !(YAZIM_KIMLIK_ALANI in ek)) return ek || {};
  const { [YAZIM_KIMLIK_ALANI]: _yz, ...kalan } = ek;
  return kalan;
}
// Yoklamada ekrana işlenen alanların sürüm haritalarını yükler (100, B8). `surumleriYukle` bekleyen kayıtların son denemedeki sürümünü
// kendisi geri koyar (025 `bekleyenSurumleriUygula`).
function surumSatirlariniYukle(tabloSatirlari) {
  Object.entries(tabloSatirlari || {}).forEach(([t, satirlar]) => surumleriYukle(t, satirlar));
}

// KİMLİK DEPOSU (v1.744.52 — kullanıcı: "Renk/ölçü seçeneğinin değeri ID olsun; adı yalnız gösterilsin. Aynı adlı kayıtlar tür ve kod
// gibi anlaşılır bilgilerle ayırt edilsin."). Ekranın okuduğu `varyantlar` görünümü ADLA grupludur: aynı adlı iki kaydı ayıramaz. Seçiciler
// için sunucunun KENDİ kimlik tabloları (stk_varyant, stk_renk, stk_olcu — oturum açmış kullanıcıya zaten açık) ayrıca okunur ve burada
// tutulur. Ürün nesnesine KONMAZ: ürün kaydı yerel kopyaya ve fark katmanına gider; oraya sızan alan şema dışı sayılıp sunucuya yazılırdı.
// Okunamazsa (eski sunucu, ağ) depo boş kalır ve ekranlar bugünkü adlı seçime döner — kimlik UYDURULMAZ.
const KIMLIK_DEPOSU = { hazir: false, urun: new Map(), renk: new Map(), olcu: new Map(), renkAdSayisi: new Map() };
const kimlikAdAnahtari = (ad) => String(ad == null ? "" : ad).trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
function kimlikDeposuKur(varyantSatir, renkSatir, olcuSatir) {
  KIMLIK_DEPOSU.hazir = false;
  KIMLIK_DEPOSU.denendi = true;   // bu oturumda okuma denendi (başarısız da olsa): köprü denetimi yalnız o zaman çalışır (birim testinde değil)
  KIMLIK_DEPOSU.urun = new Map(); KIMLIK_DEPOSU.renk = new Map(); KIMLIK_DEPOSU.olcu = new Map(); KIMLIK_DEPOSU.renkAdSayisi = new Map();
  if (!Array.isArray(varyantSatir) || !Array.isArray(renkSatir) || !Array.isArray(olcuSatir)) return;
  renkSatir.forEach((r) => {
    KIMLIK_DEPOSU.renk.set(r.id, { id: r.id, ad: r.ad, tur: r.tur || "", kod: r.kod || r.barkod_kodu || r.renk_kodu || "", aktif: r.aktif !== false });
    if (r.aktif !== false) { const k = kimlikAdAnahtari(r.ad); KIMLIK_DEPOSU.renkAdSayisi.set(k, (KIMLIK_DEPOSU.renkAdSayisi.get(k) || 0) + 1); }
  });
  olcuSatir.forEach((o) => KIMLIK_DEPOSU.olcu.set(o.id, { id: o.id, ad: o.ad, tur: o.tur || "", aktif: o.aktif !== false }));
  varyantSatir.forEach((v) => {
    const r = v.renk_id ? KIMLIK_DEPOSU.renk.get(v.renk_id) : null, o = v.olcu_id ? KIMLIK_DEPOSU.olcu.get(v.olcu_id) : null;
    if ((v.renk_id && !r) || (v.olcu_id && !o)) return;   // bağı çözülemeyen varyant seçiciye girmez
    if (!KIMLIK_DEPOSU.urun.has(v.urun_id)) KIMLIK_DEPOSU.urun.set(v.urun_id, []);
    KIMLIK_DEPOSU.urun.get(v.urun_id).push({
      varyantId: v.id, aktif: v.aktif !== false,
      renkId: v.renk_id || null, renkAd: r ? r.ad : "Standart", renkTur: r ? r.tur : "", renkKod: r ? r.kod : "", renkAktif: r ? r.aktif : true,
      olcuId: v.olcu_id || null, olcuAd: o ? o.ad : "Standart", olcuTur: o ? o.tur : "", olcuAktif: o ? o.aktif : true,
    });
  });
  KIMLIK_DEPOSU.hazir = true;
}
// Ürünün kimlikli varyantları; depo hazır değilse ya da ürünün kaydı yoksa null (ekran adlı seçime döner).
function urunKimlikVaryantlari(urunId) {
  if (!KIMLIK_DEPOSU.hazir) return null;
  const l = KIMLIK_DEPOSU.urun.get(urunId);
  return l && l.length ? l : null;
}
// Görünüm satırının (ad + ad) kimliği: üründe o adlarla TEK varyant varsa onun kimlikleri; birden çoksa boş (tahmin yok).
function kimlikVaryantBul(urunId, renk, beden) {
  const l = urunKimlikVaryantlari(urunId);
  if (!l) return null;
  const es = l.filter((k) => k.renkAd === (renk || "Standart") && k.olcuAd === (beden || "Standart"));
  if (es.length === 1) return es[0];
  if (es.length < 2) return null;
  // AYNI ADLI BİRDEN ÇOK VARYANT (eski veri; v1.744.56): kullanıcı ekranda kaydı SEÇTİYSE (açık seçim) o varyant; seçim yoksa hiçbiri.
  const sr = KIMLIK_SECIMI.get(`renk|${urunId}|${kimlikAdAnahtari(renk || "Standart")}`), so = KIMLIK_SECIMI.get(`olcu|${urunId}|${kimlikAdAnahtari(beden || "Standart")}`);
  if (!sr && !so) return null;
  const dar = es.filter((k) => (!sr || k.renkId === sr) && (!so || k.olcuId === so));
  return dar.length === 1 ? dar[0] : null;
}
// AÇIK SEÇİM (v1.744.54): kullanıcı ürün kartında bir renk / ölçü KAYDINI seçtiğinde (ürün + ad → kimlik) burada tutulur; köprü
// (038 `stokV2SatirKimligi`) varyantı açarken adı Tanımlar'dan yeniden aramaz, bu kimliği gönderir.
const KIMLIK_SECIMI = new Map();
function kimlikSecimiYaz(tur, urunId, ad, id) { if (id) KIMLIK_SECIMI.set(`${tur}|${urunId}|${kimlikAdAnahtari(ad)}`, id); }
// Köprü satırının kimliği: açık seçim → ürünün o adla MEVCUT varyantlarının (depo) tek kimliği → yoksa null (çağıran Tanımlar'a bakar).
function kimlikSatirKimligi(tur, urunId, ad) {
  const s = KIMLIK_SECIMI.get(`${tur}|${urunId}|${kimlikAdAnahtari(ad)}`);
  if (s) return s;
  const l = urunKimlikVaryantlari(urunId);
  if (!l) return null;
  const idler = new Set(l.filter((k) => (tur === "renk" ? k.renkAd : k.olcuAd) === ad).map((k) => (tur === "renk" ? k.renkId : k.olcuId)).filter(Boolean));
  return idler.size === 1 ? [...idler][0] : null;
}
// YENİ VARYANT İÇİN KİMLİK ÇÖZÜMÜ (kullanıcı: "Kimlikler okunamazsa belirsiz ad eşleşmesiyle varyant oluşturma; açıklayıcı hata göster").
// Adaylar: sunucudaki ETKİN kayıtlar (depo) + Tanımlar'da olup sunucuya henüz yansımamış kayıtlar. `tip`: ölçüde Beden / Boyut grubu.
// Döner { durum, id, adaylar }:
//   okunamadi — kimlik deposu yok (sunucudan okunamadı): ad eşleşmesine güvenilmez, varyant AÇILMAZ
//   tek       — tek kayıt (ya da kullanıcının seçtiği kayıt)        cok   — aynı adda birden çok kayıt, seçim yok: AÇILMAZ
//   pasif     — seçilen / bulunan tek kayıt sunucuda pasif: AÇILMAZ  yok   — hiçbir yerde yok (bu işlemde yeni tanım açılıyor)
function kimlikSecimCoz(tur, ad, tip, tanimlar, secilenId) {
  if (!KIMLIK_DEPOSU.hazir) return { durum: "okunamadi", id: null, adaylar: [] };
  const anahtar = kimlikAdAnahtari(ad);
  const depo = tur === "renk" ? KIMLIK_DEPOSU.renk : KIMLIK_DEPOSU.olcu;
  const grupUyar = (t) => tur === "renk" || !["Beden", "Boyut"].includes(tip) || t === tip;
  if (secilenId) {
    const k = depo.get(secilenId);
    return k && !k.aktif ? { durum: "pasif", id: secilenId, adaylar: [k] } : { durum: "tek", id: secilenId, adaylar: k ? [k] : [] };
  }
  const adaylar = new Map();
  depo.forEach((k) => { if (kimlikAdAnahtari(k.ad) === anahtar && grupUyar(k.tur)) adaylar.set(k.id, k); });
  const t = tanimlar || {};
  if (tur === "renk") {
    (t.renkler || []).forEach((r) => { if (r && r.id && kimlikAdAnahtari(r.ad) === anahtar && !adaylar.has(r.id)) adaylar.set(r.id, { id: r.id, ad: r.ad, tur: "renk", kod: r.kod || r.barkodKodu || "", aktif: true }); });
    const m = /^\s*(\S+)\s+-\s+\S/.exec(String(ad));   // model rengi etiketi "KOD - Ad1/Ad2": kod esas
    if (m) (t.renkKombinasyonlari || []).forEach((k) => { if (k && k.id && String(k.kod).trim() === m[1] && !adaylar.has(k.id)) adaylar.set(k.id, { id: k.id, ad, tur: "model", kod: String(k.kod), aktif: true }); });
  } else {
    (t.bedenler || []).forEach((b) => { if (b && b.id && kimlikAdAnahtari(b.ad) === anahtar && grupUyar(b.tip || "Beden") && !adaylar.has(b.id)) adaylar.set(b.id, { id: b.id, ad: b.ad, tur: b.tip || "Beden", aktif: true }); });
  }
  const hepsi = [...adaylar.values()], etkin = hepsi.filter((k) => k.aktif);
  if (etkin.length === 1) return { durum: "tek", id: etkin[0].id, adaylar: etkin };
  if (etkin.length > 1) return { durum: "cok", id: null, adaylar: etkin };
  if (hepsi.length) return { durum: "pasif", id: hepsi[0].id, adaylar: hepsi };
  return { durum: "yok", id: null, adaylar: [] };
}
// Kullanıcıya gösterilecek açıklama (durum "tek" / "yok" değilse); varyant açılmaz.
function kimlikSecimHatasi(tur, ad, sonuc) {
  const ne = tur === "renk" ? "renk" : "ölçü";
  if (sonuc.durum === "okunamadi") return `"${ad}" eklenmedi: ${ne} kimlikleri sunucudan okunamadı. Ada bakarak varyant açılmaz — sayfayı yenileyip yeniden deneyin.`;
  if (sonuc.durum === "cok") return `"${ad}" eklenmedi: bu adda ${sonuc.adaylar.length} ${ne} kaydı var (${sonuc.adaylar.map((k) => [RENK_TUR_ETIKETI[k.tur] || k.tur, k.kod ? `kod ${k.kod}` : `no ${String(k.id).slice(-4)}`].filter(Boolean).join(" ")).join(" · ")}). Hangisi olduğu addan anlaşılmaz — listeden kaydı seçin.`;
  if (sonuc.durum === "pasif") return `"${ad}" eklenmedi: bu ${ne} kaydı pasif. Pasif kayıtla varyant açılmaz — önce Tanımlar'da etkinleştirin.`;
  return "";
}
// KAYIT SEÇTİR (v1.744.55): yeni varyant açacak her ekranın ortak adımı. Tek kayıt → kimliği; aynı adda birden çok kayıt → kullanıcıya
// sorulur (100 `__kimlikSor` penceresi, tür ve kodla); okunamadı / pasif → açıklama gösterilir. Döner { tamam, id }; tamam değilse
// çağıran varyantı AÇMAZ. Stok v2 kapalıyken (varyantı sunucu kimlikle açmıyor) ve yer tutucuda hep tamam.
async function kimlikKaydiSec(tur, ad, tip, tanimlar, bilinenId) {
  if (!stokV2Aktif() || stokV2YerTutucuMu(ad)) return { tamam: true, id: null };
  const s = kimlikSecimCoz(tur, ad, tip, tanimlar, bilinenId);
  if (s.durum === "tek") return { tamam: true, id: s.id };
  if (s.durum === "yok") return { tamam: true, id: null };
  if (s.durum === "cok" && typeof window !== "undefined" && window.__kimlikSor) {
    const id = await window.__kimlikSor({ tur, ad, adaylar: s.adaylar });
    return id ? { tamam: true, id } : { tamam: false, vazgecildi: true };
  }
  if (typeof window !== "undefined" && window.__kuralReddiGoster) window.__kuralReddiGoster(kimlikSecimHatasi(tur, ad, s));
  return { tamam: false };
}
// AYNI ADLI BİRDEN ÇOK VARYANTTA KAYIT SOR (cari fişi ve sipariş kalem girişi ortak adımı): ürün + renk adı + ölçü adları için, ad
// birden çok varyanta denk geliyorsa hangi renk / ölçü KAYDI olduğu sorulur ve seçim yazılır (`kimlikSecimiYaz`). Tek varyantta ya da
// kimlikler okunamıyorsa soru yok. Döner: true (devam) · false (kullanıcı vazgeçti — kalem eklenmez; sorulan ad `vazgecilen`de).
async function ikizVaryantSor(urunId, renk, olcuAdlari, nrm) {
  const liste = typeof urunKimlikVaryantlari === "function" ? urunKimlikVaryantlari(urunId) : null;
  if (!liste || typeof window === "undefined" || !window.__kimlikSor) return { tamam: true };
  const n = nrm || ((x) => kimlikAdAnahtari(x));
  for (const b of olcuAdlari || []) {
    const es = liste.filter((k) => n(k.renkAd) === n(renk || "Standart") && n(k.olcuAd) === n(b || "Standart"));
    if (es.length < 2 || kimlikVaryantBul(urunId, es[0].renkAd, es[0].olcuAd)) continue;   // tek varyant ya da kayıt zaten seçilmiş
    for (const [tur, idAl, depo, ad] of [["renk", (k) => k.renkId, KIMLIK_DEPOSU.renk, es[0].renkAd], ["olcu", (k) => k.olcuId, KIMLIK_DEPOSU.olcu, es[0].olcuAd]]) {
      const idler = Array.from(new Set(es.map(idAl).filter(Boolean)));
      if (idler.length < 2) continue;
      const id = await window.__kimlikSor({ tur, ad, adaylar: idler.map((x) => depo.get(x)).filter(Boolean) });
      if (!id) return { tamam: false, vazgecilen: ad };
      kimlikSecimiYaz(tur, urunId, ad, id);
    }
  }
  return { tamam: true };
}
// YENİ VARYANT AÇILABİLİR Mİ (saf; köprü ve fiş kapısı kullanır): `urunId` + renk adı + ölçü adı için, kullanıcının seçimi ya da ürünün
// mevcut varyantından kimlik yoksa ad TEK kayda çıkmalı. Döner { renkId, olcuId, hata } — hata doluysa varyant açılmaz.
function kimlikYeniVaryantDenetimi(urunId, renk, beden, olcuTipi, tanimlar) {
  const sonuc = { renkId: null, olcuId: null, hata: "" };
  for (const [tur, ad] of [["renk", renk], ["olcu", beden]]) {
    if (stokV2YerTutucuMu(ad)) continue;
    let id = kimlikSatirKimligi(tur, urunId, ad);
    if (!id) {
      const s = kimlikSecimCoz(tur, ad, tur === "olcu" ? olcuTipi : null, tanimlar, null);
      if (s.durum === "tek") id = s.id;
      else if (s.durum !== "yok") { sonuc.hata = kimlikSecimHatasi(tur, ad, s); return sonuc; }
    } else {
      const k = (tur === "renk" ? KIMLIK_DEPOSU.renk : KIMLIK_DEPOSU.olcu).get(id);
      if (k && !k.aktif) { sonuc.hata = kimlikSecimHatasi(tur, ad, { durum: "pasif", adaylar: [k] }); return sonuc; }
    }
    if (tur === "renk") sonuc.renkId = id; else sonuc.olcuId = id;
  }
  return sonuc;
}
// REÇETE SATIRININ HAMMADDE KİMLİĞİ (v1.744.57 — kullanıcı: "Reçete seçicilerini kimlik esaslı tamamla"). Reçete satırı hammaddenin rengini
// ve ölçüsünü ADLA tutuyordu; aynı adlı iki kayıt olan hammaddede tüketim adın ilk çıktığı kayda düşebiliyordu. Artık YENİ / DEĞİŞEN
// satıra hammadde renk kaydının (`renkId`) ve ölçü kaydının (`olcuId`) kimliği yazılır; sunucu (Paket R) tüketimde hedef varyantı bu
// satırdan çözer. Kurallar (sunucudaki `rct_satir_denetle` ile aynı):
//   · DEĞİŞMEYEN satıra dokunulmaz (mevcut veri doldurulmaz). "Değişen": yeni satır kimliği ya da hammadde / renk / ölçü adı ya da kimliği.
//   · Adı YER TUTUCU ("Standart" / boş) alanın kimliğine dokunulmaz (canlıda 90 satır "Standart" kaydının kimliğini taşıyor — kullanıcı kararı).
//   · Kimlik: kullanıcının seçicide seçtiği kayıt → satırda adıyla uyuşan kimlik varsa aynen → hammaddenin o adla TEK varyant kaydı → hiç varyantı
//     yoksa Tanımlar'da tek etkin kayıt. Aynı adda birden çok aday → `belirsiz` (kayıt kullanıcıya sorulur). Bulunamazsa alan BOŞ kalır;
//     adı değişmiş satırdaki eski kimlik saklanmaz. Kimlikler okunamadıysa (depo yok) yalnız bu son kural çalışır — kimlik uydurulmaz.
// Saf. Döner { liste, belirsiz: [{ hammaddeId, hammaddeAd, tur, ad, adaylar }] } — hiçbir satır değişmediyse `liste` verilen dizinin KENDİSİ.
// Reçete seçicisinde (160 `ReceteRenkArama`) ya da kayıt sorusunda seçilen kayıt: hammadde + ad → kimlik. YALNIZ bir sonraki reçete kaydı
// içindir (100 `saveStok` kayıttan sonra temizler) — başka bir reçetenin aynı adlı satırına sessizce taşınmaz.
const RECETE_KIMLIK_SECIMI = new Map();
// Kimliğin KAYDININ adı (v1.744.98): önce sunucudan okunan depo, yoksa Tanımlar listesi; bulunamazsa null (bilinmiyor — tahmin yok).
function recetKimlikKaydiAdi(tur, id, tanimlar) {
  if (!id) return null;
  const d = (tur === "renk" ? KIMLIK_DEPOSU.renk : KIMLIK_DEPOSU.olcu).get(id);
  if (d) return d.ad == null ? "" : d.ad;
  const t = ((tanimlar || {})[tur === "renk" ? "renkler" : "bedenler"] || []).find((q) => q && q.id === id);
  return t ? (t.ad == null ? "" : t.ad) : null;
}
function receteKimlikSecimiYaz(tur, hammaddeId, ad, id) { if (id) RECETE_KIMLIK_SECIMI.set(`${tur}|${hammaddeId}|${kimlikAdAnahtari(ad)}`, id); }
function receteKimlikSecimiTemizle() { RECETE_KIMLIK_SECIMI.clear(); }
function receteKimlikleriniYaz(eskiStok, yeniStok, tanimlar) {
  const sonuc = { liste: yeniStok, belirsiz: [], pasif: [] };
  if (typeof stokV2Aktif !== "function" || !stokV2Aktif() || !Array.isArray(yeniStok)) return sonuc;
  const eskiUrun = new Map((eskiStok || []).map((u) => [u.id, u]));
  const urunBul = (id) => yeniStok.find((u) => u.id === id);
  const belirsizAnahtar = new Set();
  const alanCoz = (tur, hammaddeId, ad, eldeki, tip) => {
    const depo = tur === "renk" ? KIMLIK_DEPOSU.renk : KIMLIK_DEPOSU.olcu;
    if (!KIMLIK_DEPOSU.hazir) return { id: null };
    const secim = RECETE_KIMLIK_SECIMI.get(`${tur}|${hammaddeId}|${kimlikAdAnahtari(ad)}`);   // kullanıcının BU kayıtta seçtiği kayıt her şeyin önünde
    if (secim && depo.get(secim) && kimlikAdAnahtari(depo.get(secim).ad) === kimlikAdAnahtari(ad)) return { id: secim };
    const k = eldeki ? depo.get(eldeki) : null;
    if (k && kimlikAdAnahtari(k.ad) === kimlikAdAnahtari(ad)) return { id: eldeki };
    // YENİDEN ADLANDIRMA: depo (sunucudan son okunan) eski adı taşıyor olabilir; Tanımlar'da AYNI kimlik yeni adla duruyorsa kimlik korunur.
    if (eldeki) { const tl = tur === "renk" ? ((tanimlar || {}).renkler || []) : ((tanimlar || {}).bedenler || []); const tk = tl.find((q) => q && q.id === eldeki); if (tk && kimlikAdAnahtari(tk.ad) === kimlikAdAnahtari(ad)) return { id: eldeki }; }
    const idler = Array.from(new Set((urunKimlikVaryantlari(hammaddeId) || [])
      .filter((v) => kimlikAdAnahtari(tur === "renk" ? v.renkAd : v.olcuAd) === kimlikAdAnahtari(ad)).map((v) => (tur === "renk" ? v.renkId : v.olcuId)).filter(Boolean)));
    if (idler.length === 1) return { id: idler[0] };
    if (idler.length > 1) return { id: null, adaylar: idler.map((x) => depo.get(x)).filter(Boolean) };
    // AYNI KAYITTA AÇILAN RENK (v1.744.96, AÇIK-7): ürüne yeni renk eklenip reçetesi aynı kayıtta kuruluyorsa yeni renk kaydı ve varyant
    // henüz sunucudan okunmadı (depo / Tanımlar listesi bilmiyor) — satır kimliksiz kalıyordu. Ürünün KENDİ (bu kayıttaki) varyantlarında
    // bu adla TEK kimlik varsa o yazılır (varyantı açan seçimin kimliği; tahmin değil). Birden çoksa aşağıdaki kurallar / soru.
    if (tur === "renk") {
      const yerel = Array.from(new Set(((urunBul(hammaddeId) || {}).variants || [])
        .filter((v) => v && v.renkId && kimlikAdAnahtari(v.renk) === kimlikAdAnahtari(ad)).map((v) => v.renkId)));
      if (yerel.length === 1) return { id: yerel[0] };
    }
    const s = kimlikSecimCoz(tur, ad, tur === "olcu" ? tip : null, tanimlar, null);
    if (s.durum === "tek") return { id: s.id };
    if (s.durum === "cok") return { id: null, adaylar: s.adaylar };
    return { id: null };
  };
  let listeDegisti = false;
  const liste = yeniStok.map((u) => {
    const e = eskiUrun.get(u.id);
    if (!Array.isArray(u.recete) || !u.recete.length || (e && e.recete === u.recete)) return u;
    const eskiSatir = new Map(((e && e.recete) || []).filter((r) => r && r.id).map((r) => [r.id, r]));
    let degisti = false;
    const recete = u.recete.map((r) => {
      if (!r || !r.hammaddeUrunId) return r;
      const o = r.id ? eskiSatir.get(r.id) : null;
      // İKİ TARAF AYRI İZLENİR (v1.744.60, sunucudaki `rct_satir_denetle` ile aynı): hammadde tarafı (hammadde, renk, ölçü) ve mamul tarafı
      // (mamul rengi, mamul bedeni). Değişmeyen tarafa dokunulmaz; miktar / proses hiçbir tarafı değiştirmez.
      const hAyni = !!o && o.hammaddeUrunId === r.hammaddeUrunId && (o.renk || "") === (r.renk || "") && (o.renkId || "") === (r.renkId || "")
        && (o.beden || "") === (r.beden || "") && (o.olcuId || "") === (r.olcuId || "");
      const mAyni = !!o && (o.mamulRenk || "") === (r.mamulRenk || "") && (o.mamulRenkId || "") === (r.mamulRenkId || "")
        && (o.mamulBeden || "") === (r.mamulBeden || "") && (o.mamulOlcuId || "") === (r.mamulOlcuId || "");
      if (hAyni && mAyni) return r;
      const h = urunBul(r.hammaddeUrunId);
      const alanlar = [];
      if (!hAyni) alanlar.push(["renk", r.hammaddeUrunId, r.renk, "renkId", (h && h.olcuTipi) || "Beden", (h && h.ad) || r.hammaddeAd || ""], ["olcu", r.hammaddeUrunId, r.beden, "olcuId", (h && h.olcuTipi) || "Beden", (h && h.ad) || r.hammaddeAd || ""]);
      // MAMUL TARAFI: kimlik MAMULÜN renk / beden kaydıdır. "Tüm Bedenler" kapsamdır — beden kimliği yazılmaz, var olan alana dokunulmaz.
      if (!mAyni) {
        alanlar.push(["renk", u.id, r.mamulRenk, "mamulRenkId", u.olcuTipi || "Beden", `${u.ad || ""} · mamul rengi`]);
        if (r.mamulBeden !== "Tüm Bedenler") alanlar.push(["olcu", u.id, r.mamulBeden, "mamulOlcuId", u.olcuTipi || "Beden", `${u.ad || ""} · mamul bedeni`]);
      }
      let y = r;
      alanlar.forEach(([tur, sahipId, ad, alan, tip, sahipAd]) => {
        // YER TUTUCU ADLI ALAN — RENKSİZ İLE GERÇEK "STANDART" KAYDI AYRI (v1.744.98, AÇIK-7). Kullanıcı: "Tanımlar'daki gerçek Standart rengi
        // ile renksiz seçiminin ayrımını netleştir: gerçek bir renk kaydının yalnız adı Standart olduğu için bağı silinmemeli."
        //   · kimlik YOK → renksiz; kimlik yazılmaz (ad aramasıyla Tanımlar'daki "Standart" kaydına BAĞLANMAZ).
        //   · kimlik, adı da yer tutucu ("Standart") olan gerçek bir kayda çıkıyor → TUTARLI bağ; korunur (adı "Standart" diye silinmez).
        //   · kimlik, adı BAŞKA olan bir kayda çıkıyor (canlı: Deneme Ürün 1047 / 1069 — ad "Standart", kimlik Bej; yeni renge kopyada
        //     örnek satırdan kalmış) → ÇELİŞKİ; alan YENİ ya da adı / kimliği DEĞİŞTİYSE silinir (satır renksiz olur — adın söylediği).
        //   · kimliğin kaydı okunamıyor (depo / Tanımlar bilmiyor) → çelişki kanıtlanamaz; dokunulmaz (tahmin yok).
        // Değişmeyen eski satırın alanı hiçbir durumda değiştirilmez (mevcut veri bu katmanda değişmez — v1.744.57 kullanıcı kararı).
        // Sunucu (Paket R) yer tutucu adlı alanın kimliğini tüketimde yok sayar: her iki durumda da tüketim renksiz varyanta düşer (KR077 —
        // adı yer tutucu olan kayıt varyant kimliği olamaz). Bağ yalnız kayıttır; doğru tutulması kaydın yalan söylememesi içindir.
        if (stokV2YerTutucuMu(ad)) {
          const adAlani = { renkId: "renk", olcuId: "beden", mamulRenkId: "mamulRenk", mamulOlcuId: "mamulBeden" }[alan];
          const ayniAlan = !!o && (o[adAlani] || "") === (ad || "") && (o[alan] || "") === (r[alan] || "");
          if (ayniAlan || !r[alan]) return;
          const kayitAdi = recetKimlikKaydiAdi(tur, r[alan], tanimlar);
          if (kayitAdi == null || stokV2YerTutucuMu(kayitAdi)) return;   // okunamıyor ya da gerçek "Standart" kaydı: bağ korunur
          if (y === r) y = { ...r };
          delete y[alan];
          return;
        }
        const c = alanCoz(tur, sahipId, ad, r[alan] || null, tip);
        if (c.adaylar && c.adaylar.length > 1) {
          const a = `${tur}|${sahipId}|${kimlikAdAnahtari(ad)}`;
          if (!belirsizAnahtar.has(a)) { belirsizAnahtar.add(a); sonuc.belirsiz.push({ hammaddeId: sahipId, hammaddeAd: sahipAd, tur, ad, adaylar: c.adaylar }); }
        }
        // YENİ PASİF BAĞLANTI YOK (v1.744.60, inceleme): yeni / bağlantısı değişen alanda kimlik pasif bir kayda çıkıyorsa reçete kaydedilmez
        // (sunucu aynı durumda KR082 verir). Eski satırın değişmeyen bağlantısı ve yalnız miktar düzenlemesi buraya hiç gelmez.
        const kd = c.id ? (tur === "renk" ? KIMLIK_DEPOSU.renk : KIMLIK_DEPOSU.olcu).get(c.id) : null;
        if (kd && kd.aktif === false) sonuc.pasif.push({ sahipAd, tur, ad });
        if ((c.id || "") === (r[alan] || "")) return;
        if (y === r) y = { ...r };
        if (c.id) y[alan] = c.id; else delete y[alan];
      });
      if (y !== r) degisti = true;
      return y;
    });
    if (!degisti) return u;
    listeDegisti = true;
    return { ...u, recete };
  });
  if (listeDegisti) sonuc.liste = liste;
  return sonuc;
}
// Belirsiz reçete kimliklerini kullanıcıya sorar (100 `__kimlikSor`; tür ve kodla ayırt edilir), seçimi yazar (`receteKimlikSecimiYaz`) — çağıran
// `receteKimlikleriniYaz`ı yeniden çalıştırır. Döner: true (hepsi seçildi) · false (kullanıcı vazgeçti: reçete KAYDEDİLMEZ).
async function receteKimlikBelirsizleriSor(belirsiz) {
  for (const b of belirsiz || []) {
    if (typeof window === "undefined" || !window.__kimlikSor) return false;
    const id = await window.__kimlikSor({ tur: b.tur, ad: b.ad, adaylar: b.adaylar, baglam: `Reçete · ${b.hammaddeAd}` });
    if (!id) return false;
    receteKimlikSecimiYaz(b.tur, b.hammaddeId, b.ad, id);
  }
  return true;
}
// REDDEDİLEN VARYANTLAR (v1.744.55 — kullanıcı: "sunucunun reddettiği satır normal kaydedilmiş gibi görünmesin: satırda 'Sunucuya
// kaydedilmedi' durumu göster … kalıcı reddedilen isteğin tekrar gönderilme davranışını da doğrula"). Ölçüm (1.744.54): reddedilen
// varyant kendiliğinden yeniden denenmiyordu, ama aynı ürüne sonra eklenen GEÇERLİ renkle birlikte yeniden gönderiliyor ve onu da
// düşürüyordu. Reddedilen satır burada tutulur: ekranda işaretlenir, köprü onu bir daha göndermez (öteki değişiklikler takılmaz).
// Satır yerelde durur (bekleyen yazma koruması gevşetilmedi); kullanıcı kaldırınca ya da sayfa yenilenince işaret kalkar.
// KALICI KAYIT (v1.744.56 — kullanıcı: "reddedilen değişikliğin sonraki başarılı yazmada inceleme kaydını kaybetmesini düzelt"):
// ret yalnız bellekte tutuluyordu; bekleyen defterdeki "inceleme gerekiyor" kaydı ise aynı tablonun SONRAKİ başarılı yazmasında
// siliniyordu — reddedilen değişikliğin izi kalmıyor, sayfa yenilenince satır da işaret de kayboluyordu. Artık her ret satır düzeyinde
// İNCELEME KAYDI olur (030 `incelemeEkle`, tablo `kimlik_reddi`, yerel depoda kalıcı): başka yazmalar onu silmez, sayfa yenilense de
// "İnceleme gerekiyor" şeridinde durur; kullanıcı satırı kaldırınca / kaydı kapatınca ya da aynı rengi yeniden ekleyince kalkar.
// Bellekteki harita o kaydın aynasıdır (hücre başına depo okumamak için); `kimlikReddiEsitle` ikisini eşitler.
const KIMLIK_REDDI_TABLO = "kimlik_reddi";
const KIMLIK_REDDI = new Map();
const _kimlikReddiDinleyenler = new Set();
function kimlikReddiEsitle(inceleme) {
  let d = inceleme;
  if (!d) { try { d = typeof incelemeOku === "function" && typeof window !== "undefined" ? incelemeOku() : {}; } catch (e) { d = {}; } }
  const kayitlar = (d && d[KIMLIK_REDDI_TABLO]) || {};
  const once = [...KIMLIK_REDDI.keys()].sort().join("\n");
  KIMLIK_REDDI.clear();
  Object.entries(kayitlar).forEach(([a, v]) => KIMLIK_REDDI.set(a, { sebep: (v && v.hamSebep) || (v && v.sebep) || "", kaynak: (v && v.kaynak) || "sunucu", zaman: (v && v.zamanMs) || 0 }));
  if ([...KIMLIK_REDDI.keys()].sort().join("\n") !== once) kimlikReddiDuyur();
}
const kimlikReddiAnahtari = (urunId, renk, beden) => `${urunId}|${stokV2YerTutucuMu(renk) ? "" : kimlikAdAnahtari(renk)}|${stokV2YerTutucuMu(beden) ? "" : kimlikAdAnahtari(beden)}`;
function kimlikReddiOku(urunId, renk, beden) { return KIMLIK_REDDI.get(kimlikReddiAnahtari(urunId, renk, beden)) || null; }
function kimlikReddiDuyur() { _kimlikReddiDinleyenler.forEach((f) => { try { f(); } catch (e) { /* dinleyen kapanmış */ } }); }
// Döner: yeni işaretlendiyse true (aynı satır yeniden işaretlenmez — bildirim yinelenmesin).
function kimlikReddiYaz(urunId, renk, beden, sebep, kaynak) {
  const a = kimlikReddiAnahtari(urunId, renk, beden);
  if (KIMLIK_REDDI.has(a)) return false;
  const kayit = { sebep: String(sebep || "").slice(0, 400), kaynak: kaynak || "sunucu", zaman: Date.now() };
  KIMLIK_REDDI.set(a, kayit);
  // Kalıcı inceleme kaydı: şeritte "ÜRÜN · renk / ölçü — sebep" olarak okunur; `kimlikReddi` satırın kendisini taşır.
  if (typeof incelemeEkle === "function" && typeof window !== "undefined") {
    const kod = (/KR0\d\d/.exec(kayit.sebep) || [])[0] || (kaynak === "istemci" ? "KIMLIK" : null);
    try { incelemeEkle(KIMLIK_REDDI_TABLO, a, { kod, kaynak: kayit.kaynak, hamSebep: kayit.sebep, zamanMs: kayit.zaman, kimlikReddi: { urunId, renk: renk || "Standart", beden: beden || "Standart" },
      sebep: `${stokV2YerTutucuMu(renk) ? "renksiz" : renk} / ${stokV2YerTutucuMu(beden) ? "ölçüsüz" : beden} — sunucuya kaydedilmedi: ${kayit.sebep}` }); } catch (e) { /* depo yoksa yalnız bellekte */ }
  }
  kimlikReddiDuyur();
  return true;
}
function kimlikReddiSil(urunId, renk, beden) {
  const a = kimlikReddiAnahtari(urunId, renk, beden);
  if (!KIMLIK_REDDI.delete(a)) return;
  if (typeof incelemeSil === "function" && typeof window !== "undefined") { try { incelemeSil(KIMLIK_REDDI_TABLO, a); } catch (e) { /* */ } }
  kimlikReddiDuyur();
}
// Kullanıcı aynı rengi / ölçüyü YENİDEN ekliyor (sebebi düzeltmiş olabilir): o ürün + renk (ya da ölçü) için eski ret işaretleri kalkar,
// yoksa köprü yeni denemeyi de "önceki ret" diye göndermezdi.
function kimlikReddiTemizle(urunId, renk, beden) {
  const on = `${urunId}|`;
  [...KIMLIK_REDDI.keys()].filter((a) => a.startsWith(on)).forEach((a) => {
    const [, r, b] = a.split("|");
    if ((renk != null && r === (stokV2YerTutucuMu(renk) ? "" : kimlikAdAnahtari(renk))) || (beden != null && b === (stokV2YerTutucuMu(beden) ? "" : kimlikAdAnahtari(beden)))) {
      KIMLIK_REDDI.delete(a);
      if (typeof incelemeSil === "function" && typeof window !== "undefined") { try { incelemeSil(KIMLIK_REDDI_TABLO, a); } catch (e) { /* */ } }
    }
  });
  kimlikReddiDuyur();
}
function kimlikReddiDinle(f) { _kimlikReddiDinleyenler.add(f); return () => { _kimlikReddiDinleyenler.delete(f); }; }
// Ürünün reddedilmiş satırı var mı (başarı bildirimi için).
function kimlikReddiUrunde(urunId) { const on = `${urunId}|`; return [...KIMLIK_REDDI.entries()].filter(([a]) => a.startsWith(on)).map(([, v]) => v); }
const RENK_TUR_ETIKETI = { renk: "Renk", model: "Kombinasyon", serbest: "Serbest" };
// Seçenek etiketi: ad; aynı adda başka ETKİN renk kaydı da varsa (ya da listede aynı ad yineleniyorsa) tür ve kodla ayırt edilir.
function kimlikRenkEtiketi(k, listedeYinelenen) {
  const ad = k.renkId ? k.renkAd : "Standart";
  const cok = k.renkId && (listedeYinelenen || (KIMLIK_DEPOSU.renkAdSayisi.get(kimlikAdAnahtari(k.renkAd)) || 0) > 1);
  const ek = cok ? [RENK_TUR_ETIKETI[k.renkTur] || k.renkTur, k.renkKod ? `kod ${k.renkKod}` : `no ${String(k.renkId).slice(-4)}`].filter(Boolean).join(" · ") : "";
  return `${ad}${ek ? ` — ${ek}` : ""}${k.renkAktif === false ? " (pasif)" : ""}`;
}

function kayitaCevir(satir) {
  // Maskeleme sözleşmesi (036): sunucu bu satırda gizli alan bildirdiyse oturum "gizlilik etkin" sayılır — tam tablo yolları kapanır.
  if (satir && Array.isArray(satir.gizli_alanlar) && satir.gizli_alanlar.length) gizlilikGorulduIsaretle();
  const k = {};
  Object.entries(satir || {}).forEach(([s, v]) => {
    // `surum` UYGULAMA ALANI DEĞİL, altyapı sayacıdır. Kayda sızarsa fark hesabına girer ve
    // her başarılı yazmadan sonra kayıt "değişmiş" görünüp yeniden yazılır (bkz. _surumler).
    if (s === "surum") return;
    k[alanAdi(s)] = v;
  });
  return k;
}

// `urunler` sütunları görselsiz: şemanın satır üreticisinden (035) okunur ki sütun listesi ikinci bir yerde
// tekrarlanmasın; `ek` (şema dışı alanlar) ve `surum` (iyimser kilit) eklenir — ikisi şema satırında görünmez.
function urunResimsizSutunlari() {
  // `alisFiyati: null` (B-1c, 1.744.951): 035 satırı alış fiyatını yalnız alan TANIMLIYSA yazar (maskeli kopya eski değeri ezmesin).
  // Örnek alanı taşımazsa `alis_fiyati` bu listeden düşüyor, tazeleme fiyatı hiç okumuyor ve ürünler fiyatsız kalıyordu — satın alma
  // planlaması da 25,5'lik ürünü "fiyat eksik" (NULL) yazıyordu (K21 B2 / C2 yakaladı). Okuma listesi yazma koşulundan bağımsız olmalı.
  const ornek = TABLO_SEMA.urunler.satir({ id: "x", variants: [], hareketler: [], alisFiyati: null });
  const sutunlar = Object.keys(ornek).filter((k) => k !== "kapak_resmi" && k !== "renk_resimleri" && k !== "ek");
  sutunlar.push("ek");
  if (!surumDesteklenmiyor) sutunlar.push("surum");
  _urunVarOlanSecimli.forEach((k) => { if (!sutunlar.includes(k)) sutunlar.push(k); });
  return sutunlar;
}
// SUNUCUDA VARSA OKUNAN SÜTUNLAR (v1.744.120 — hammadde renk / ölçü kullanımı, 156). Şema bu iki sütunu yalnız üründe alan VARSA yazar
// (paket kurulmadan sütun yok), bu yüzden yukarıdaki örnek satırda yoklar: değişiklik yoklamasının görselsiz okuması onları SEÇMİYOR,
// açılışta gelen değer de aşağıda "uygulama dışı" sayılıp karşılaştırmada atlanıyordu. Sonuç (yerelde gerçek PG ile görüldü): başka
// cihazın — ya da bu cihazın sunucu işleviyle yaptığı — "Belirle"si ekrana hiç gelmiyor, tazeleme ekrandaki kartları bu alanlar OLMADAN
// yeniden kuruyordu. Kural: açılış okumasında (`select=*`) sütun GÖRÜLDÜYSE sunucuda vardır → yoklama da okur ve karşılaştırır.
// Görülmediyse (paket kurulu değil) seçilmez: var olmayan sütunu istemek bütün ürün okumasını düşürürdü.
// KDV ORANI / HARİCİ BARKODLAR (v1.744.122, gerçek PG sınaması `ekran-kdv-harici-tazeleme.js`): aynı sınıf (035 "alan varsa yazılır";
// `kdv-orani.sql` / `harici-barkod.sql` ile açılan sütunlar) ve 1.744.120'den ÖNCE DE aynı kusur: yoklama (ve 1.744.120'de Belirle sonrası
// tazeleme) bu iki alanı okumuyor, bellekteki kart onlarsız kuruluyordu → KDV kutusu "Varsayılan", fişe kartın oranı yerine varsayılan
// oran, harici barkod okutması çözülmüyor; en kötüsü Barkodlar sekmesinde bir bedenin harici kodu değiştirilince liste bellekteki BOŞ
// listeden kurulup sunucuya gidiyor, öteki bedenlerin kodları SUNUCUDA siliniyordu. Aynı kuralla okunur (açılışta görüldüyse).
// Bilerek DIŞARIDA kalanlar: kapak_resmi / renk_resimleri (tazelemede ekrandakinden korunur, 100 `gorselleriBirlestir`), `olusturma`
// (sunucu damgası) ve site sütunları (ad_en, vitrinde_mi, web_* …: uygulama bu sütunları YAZMAZ; okunursa kayda kökten girip `ek`e
// kopyalanırdı) — sınama her ürün yazmasında bu sütunların gönderilmediğini ölçer.
const URUN_SECIMLI_SUTUNLAR = ["renk_kullanimi", "olcu_kullanimi", "kdv_orani", "harici_barkodlar"];
const _urunVarOlanSecimli = new Set();

// UYGULAMA DIŞI ÜRÜN SÜTUNLARI (v1.744.19 — canlı günlük, 12-13 Kasım: farklı cihazlarda ve günlerde hep aynı satır,
// "Başka cihazdan güncellendi: Stok · urunler|stok-mwc6b80t-7vno: ek.vitrindeMi"; alanı değiştiren tek kayıt yok). `urunler`
// tablosunda uygulamanın tanımadığı bir sütun var (`vitrinde_mi`, bu depoda geçmiyor — site tarafında eklenmiş). Açılış
// okuması `select=*` ile onu da getiriyor, şema dışı olduğu için kaydın `ek`ine düşüyor; değişiklik yoklamasının görselsiz
// okuması (`urunResimsizSutunlari`) yalnız uygulama sütunlarını seçtiği için orada YOK → o ürün her stok değişikliğinden sonra
// "değişmiş" görünüyordu. 1.744.11'deki `ek.olusturma` ile aynı sınıf; bu kez ad listesi yerine: açılışta gelen ama yoklamanın
// okumadığı sütunlar burada toplanır, karşılaştırma (047 `tabloIcerikFarki`) onları yok sayar. Değerleri kayıtta kalır.
const URUN_DIS_SUTUNLAR = new Set();
function urunDisSutunlariniKaydet(satirlar) {
  (satirlar || []).forEach((r) => URUN_SECIMLI_SUTUNLAR.forEach((k) => { if (r && k in r) _urunVarOlanSecimli.add(k); }));
  const bilinen = new Set([...urunResimsizSutunlari(), "kapak_resmi", "renk_resimleri", "surum"]);
  (satirlar || []).forEach((r) => Object.keys(r || {}).forEach((s) => { if (!bilinen.has(s)) URUN_DIS_SUTUNLAR.add(alanAdi(s)); }));
}

// Buluttan tüm veriyi çeker ve uygulamanın iç yapısına dönüştürür.
// `secenek.yalniz` (v1.611.0, değişiklik sayacı): yalnız bu TABLOLAR okunur, ötekiler boş gelir ve sürüm haritaları
// yalnız okunanlar için yenilenir — kısmi tazelemede okunmayan tablonun haritası silinirse sonraki yazması INSERT'e
// düşer ve başka cihazın kaydını ezer. `secenek.resimsiz`: `urunler` görsel sütunları dışarıda (kapak_resmi,
// renk_resimleri) — tazelemede 15 MB inmesin; görseller ekrandakinden korunur (100 `bulutDegisikligiUygula`).
async function supabasedenOku(secenek = {}) {
  const yalniz = secenek.yalniz ? new Set(secenek.yalniz) : null;
  const okunur = (tablo) => !yalniz || yalniz.has(tablo);
  const oku = (tablo, sorgu) => (okunur(tablo) ? supabaseTumSatirlar(tablo, sorgu) : Promise.resolve([]));
  // Sürüm sütunu var mı? Yazma başlamadan önce bilinmesi gerekiyor; sonra öğrenilirse ilk yazma
  // 400 alıp boşa giderdi.
  if (!yalniz) await surumDesteginiYokla();
  // STOK v2 BAYRAĞI (v1.726.0, 038): geçiş yapıldıysa stok yazmaları sunucu işlemine gider. Tablo yoksa (stok-v2.sql
  // çalıştırılmamış) okuma hata verir → bugünkü yol. Okunamazsa (ağ) önceki değer kalır: yolda bir okuma hatası açık
  // bayrağı kapatıp yazmaları görünüme (yazılamaz) yöneltmesin.
  // Öteki okumalarla AYNI ANDA gider (açılış bir istek kadar uzamasın); aşağıda, satırlar işlenmeden önce beklenir.
  // `select=*` (v1.727.0): cari v2 sütunu (`cari_aktif`) cari-v2.sql çalıştırılmadan yok — sütun adıyla istenirse okuma
  // hata verir ve stok bayrağı da okunmazdı.
  const stokV2Ayari = yalniz ? null : v2AyarlariniOku();
  // Kimlik tabloları (yukarıda KİMLİK DEPOSU): varyantlarla BİRLİKTE okunur; okunamazsa null → depo boş, ekranlar adlı seçimde kalır.
  const kimlikOkumasi = okunur("varyantlar")
    ? Promise.all([
      supabaseTumSatirlar("stk_varyant", "select=id,urun_id,renk_id,olcu_id,aktif&order=id.asc"),
      supabaseTumSatirlar("stk_renk", "select=id,ad,tur,kod,barkod_kodu,renk_kodu,aktif&order=id.asc"),
      supabaseTumSatirlar("stk_olcu", "select=id,ad,tur,aktif&order=id.asc"),
    ]).catch(() => null)
    : null;

  const [
    tanimSatir, cariSatir, cariHareket, urunSatir, varyantSatir, hareketSatir,
    sipSatir, kalemSatir, uretSatir, atamaSatir, rezSatir, onaySatir, copSatir, cekGorselSatir,
  ] = await Promise.all([
    oku("tanimlar"),
    oku("cariler"),
    // KARARLI SIRA (v1.730.1 denetim): okuma 1000'lik sayfalarla (Range → LIMIT/OFFSET). Eşit sıra değerli satırlar sayfa
    // sınırında kayabilir — biri iki kez gelir, biri hiç gelmez; v2'de bu adlar her sayfada yeniden hesaplanan görünüm.
    // Kimlik ikinci anahtar; varyantlar bütün anahtarıyla sıralanır (ekran sırası ürün içinde zaten yeniden kurulur).
    oku("cari_hareketleri", "select=*&order=tarih.desc,id.asc"),
    oku("urunler", secenek.resimsiz ? `select=${urunResimsizSutunlari().join(",")}` : "select=*"),
    oku("varyantlar", "select=*&order=urun_id.asc,renk.asc,beden.asc"),
    oku("stok_hareketleri", "select=*&order=tarih.desc,id.asc"),
    oku("siparisler"),
    oku("siparis_kalemleri", "select=*&order=sira.asc,id.asc"),
    oku("uretim"),
    oku("uretim_atamalari"),
    oku("stok_rezervasyonlari"),
    oku("onaylar"),
    oku("cop"),
    oku("cek_gorselleri"),
  ]);

  if (stokV2Ayari) await stokV2Ayari;
  if (kimlikOkumasi) { const ks = await kimlikOkumasi; kimlikDeposuKur(ks && ks[0], ks && ks[1], ks && ks[2]); }
  if (okunur("urunler") && !secenek.resimsiz) urunDisSutunlariniKaydet(urunSatir);

  // Sürüm sayaçları uygulama kaydına DEĞİL, ayrı haritaya alınır (bkz. _surumler yorumu).
  // Ham satırlar burada elde olduğu için okuma yeri burası.
  // Çek görselleri de sürüm takibine giriyor: olmazsa her güncelleme koşulsuz INSERT yoluna
  // düşer ve ikinci cihazdaki değişiklik sessizce ezilir (10. denetim bunu yakaladı).
  // SÜRÜM YALNIZ EKRANA İŞLENEN HÂLLE (v1.744.165, bağımsız inceleme B8 — B2'nin ikinci kapısı): değişiklik yoklaması (100
  // `bulutDegisikligiUygula`) okuduğu alanı bekleyen yazma / yoldaki yazma / ekran değişimi yüzünden ERTELEYEBİLİR (v1.744.155). Sürüm
  // burada okuma anında yüklenince ertelenen alanda ekran bayat, sürüm taze kalıyordu: bir sonraki yazma koşulu geçip başka cihazın
  // değişikliğini ezerdi. `secenek.surumYukleme === false` ise sürümler YÜKLENMEZ, ham satırlar `__surumSatirlari` ile döner; çağıran
  // yalnız ekrana işlediği alanların sürümünü yükler. Açılış (090) bütün hâli işler — eskisi gibi burada yükler.
  const surumSatirlari = {
    urunler: urunSatir, cariler: cariSatir, siparisler: sipSatir, uretim: uretSatir, stok_rezervasyonlari: rezSatir,
    onaylar: onaySatir, cop: copSatir, cek_gorselleri: cekGorselSatir,
  };
  const okunanSurumler = {};
  Object.entries(surumSatirlari).forEach(([t, satirlar]) => { if (okunur(t)) okunanSurumler[t] = satirlar; });
  const surumYukle = secenek.surumYukleme !== false;
  if (surumYukle && okunur("urunler")) surumleriYukle("urunler", urunSatir);
  if (surumYukle && okunur("cariler")) surumleriYukle("cariler", cariSatir);
  if (surumYukle && okunur("siparisler")) surumleriYukle("siparisler", sipSatir);
  if (surumYukle && okunur("uretim")) surumleriYukle("uretim", uretSatir);
  if (surumYukle && okunur("stok_rezervasyonlari")) surumleriYukle("stok_rezervasyonlari", rezSatir);
  if (surumYukle && okunur("onaylar")) surumleriYukle("onaylar", onaySatir);
  if (surumYukle && okunur("cop")) surumleriYukle("cop", copSatir);
  if (surumYukle && okunur("cek_gorselleri")) surumleriYukle("cek_gorselleri", cekGorselSatir);

  // Alt kayıtları ana kayda göre grupla — her seferinde filter çalıştırmak yerine tek geçiş.
  const grupla = (satirlar, alan) => {
    const m = new Map();
    satirlar.forEach((s) => {
      const a = s[alan];
      if (!m.has(a)) m.set(a, []);
      m.get(a).push(s);
    });
    return m;
  };
  const varyantMap = grupla(varyantSatir, "urun_id");
  const hareketMap = grupla(hareketSatir, "urun_id");
  const cariHareketMap = grupla(cariHareket, "cari_id");
  const kalemMap = grupla(kalemSatir, "siparis_id");
  const atamaMap = grupla(atamaSatir, "uretim_id");

  const cariler = cariSatir.map((c) => ({
    ...kayitaCevir(c),
    // Cari kökündeki `ek` (whatsapp) açılıyor — hareketlerdekiyle aynı gerekçe. Yazım kimliği açılmaz (yukarıda `ekAcilacak`).
    ...ekAcilacak(c.ek),
    // `ek` AÇILIR: içindeki alanlar (beden, miktar, birim, birimFiyat, esId…) uygulamanın
    // doğrudan beklediği adlarla kaydın köküne konur. Açılmazsa yazılmış olmalarının bir
    // faydası olmaz — okuma tarafı `h.ek.miktar` diye bakmıyor, `h.miktar` diye bakıyor.
    // Boş/eksik değerler ELENİR: `beden: null` yazmak, hiç yazmamaktan farklı davranıyor
    // (ekranda "null" rozeti çıkardı).
    hareketler: (cariHareketMap.get(c.id) || []).map((h) => {
      const kayit = kayitaCevir(h);
      const ek = kayit.ek || {};
      delete kayit.ek;
      Object.entries(ek).forEach(([alan, deger]) => {
        if (deger !== null && deger !== undefined) kayit[alan] = deger;
      });
      return kayit;
    }),
  }));

  const stok = urunSatir.map((u) => ({
    ...ekiKokeAc(kayitaCevir(u)),
    variants: (varyantMap.get(u.id) || []).map((v) => {
      // KİMLİKLER (v1.744.51 / .52): ölçü kimliği, HER türden rengin kimliği (renkId yalnız düz renkte dolu — ad değiştirme onu kullanır,
      // dokunulmadı) ve varyant kimliği. Kaynak: kimlik deposu (sunucunun varyant tablosu) — üründe o adlarla TEK varyant varsa. Depo yoksa
      // alanlar hiç oluşmaz ve her şey adla çalışır. Aynı adla birden çok varyant varsa kimlik BOŞ kalır: istemci tahmin etmez.
      // YALNIZ ETKİN KAYITLAR (ölçüm, 28 Kasım — teslimde reçete rengi "Kahve", hammaddenin Kahve varyantı PASİF renk kaydında): kimlik
      // kendiliğinden taşınınca tüketim sessizce o varyanttan düşüyordu; adla giderken sunucu reddediyordu (KR060). Pasif renk kaydına
      // tüketim kuralı kullanıcı kararını bekliyor — karar gelene kadar pasif varyant / renk / ölçü kaydında kimlik TAŞINMAZ, satır bugünkü
      // gibi adla gider ve sonuç değişmez. (Stok girişi formunda pasif kayıt AÇIKÇA seçilebilir; orada kullanıcı neyi seçtiğini görür.)
      const kb = kimlikVaryantBul(u.id, v.renk, v.beden);
      const k = kb && kb.aktif && kb.renkAktif !== false && kb.olcuAktif !== false ? kb : null;
      return {
        renk: v.renk, renkId: v.renk_id || null, beden: v.beden,
        miktar: stokYuvarla(v.miktar), minStok: v.min_stok || 0,
        ...(k && k.renkId ? { renkKimlik: k.renkId } : {}), ...(k && k.olcuId ? { olcuId: k.olcuId } : {}), ...(k && k.varyantId ? { varyantId: k.varyantId } : {}),
      };
    }),
    hareketler: (hareketMap.get(u.id) || []).map((h) => ekiKokeAc(kayitaCevir(h))),
  }));

  const siparisler = sipSatir.map((s) => ({
    ...ekiKokeAc(kayitaCevir(s)),
    kalemler: (kalemMap.get(s.id) || []).map((k) => ekiKokeAc(kayitaCevir(k))),
  }));

  // Atamalar prosesIlerleme'nin içine GERİ yerleştirilir: uygulama onları orada bekliyor.
  const uretim = uretSatir.map((o) => {
    const atamalar = atamaMap.get(o.id) || [];
    const ilerleme = (o.proses_ilerleme || []).map((p) => ({
      ...p,
      atamalar: atamalar.filter((a) => a.proses === p.proses).map((a) => ekiKokeAc(kayitaCevir(a))),
    }));
    return { ...ekiKokeAc(kayitaCevir(o)), prosesIlerleme: ilerleme };
  });

  // TANIM TABANI + TAZELİK (v1.744.16, 030): tanım okuması bu cihazın bildiği son sunucu hâlidir — tanım yazmasının üç yönlü
  // uzlaştırması (089 `tanimlarUzlastir`) ve otomatik tanım yazmalarının "taze mi?" sorusu buna dayanır.
  if (okunur("tanimlar")) {
    const tv = (tanimSatir[0] && tanimSatir[0].veri) || null;
    if (tv) { tekilTabanAyarla("tanimlar", tv); tanimSunucudaGoruldu(); }   // 1.744.931 (030): satır sunucuda görüldü
    tanimlarOkundu();
  }
  const sonuc = {
    tanimlar: (tanimSatir[0] && tanimSatir[0].veri) || null,
    cariler, stok, siparisler, uretim,
    stokRezervasyonlari: rezSatir.map(kayitaCevir),
    // Onaylar ve çöp `veri` sütununda bir bütün olarak duruyor; kayıt olduğu gibi geri alınır.
    onaylar: onaySatir.map((o) => o.veri || {}),
    cop: copSatir.map((c) => c.veri || {}),
    // Sütun adları alan adlarına çevriliyor: `on_yuz` → `on`. Kayıt köküne AÇILMIYOR çünkü
    // görseller ürünün/çekin kendi kaydının parçası değil, ayrı bir liste.
    cekGorselleri: (cekGorselSatir || []).map((g) => ({ id: g.id, on: g.on_yuz || "", arka: g.arka_yuz || "" })),
  };
  // `surumYukleme: false` ile okunduysa çağıran (100) ekrana işlediği alanların sürümünü bununla yükler (yukarıda, B8). Sayılamaz alan:
  // sonucu dolaşan / kopyalayan yerler görmez.
  if (secenek.surumYukleme === false) Object.defineProperty(sonuc, "__surumSatirlari", { value: okunanSurumler, enumerable: false });
  return sonuc;
}

// =============================================================================================
// RENK KİMLİĞİ
//
// SORUN: varyant, reçete, hareket ve sipariş kayıtları rengi METİN olarak tutuyor. Aynı metin
// dokuz ayrı yerde tekrarlanıyor. Tanımlardaki ad değiştiğinde hepsinin tek tek bulunup
// güncellenmesi gerekiyor; bir tanesi atlanınca renk iki isimle var olmaya başlıyor ve
// eşleşmeler sessizce kopuyor.
//
// ÇÖZÜM — İKİ AŞAMALI:
//   1. AŞAMA (bu): kayda `renkId` eklenir, `renk` alanı ÖNBELLEK olarak kalır.
//      Yeniden adlandırma kayıtları KİMLİKLE bulur — metin eşleştirmesi yok, kopukluk oluşamaz.
//      Mevcut 56 karşılaştırma (v.renk === h.renk gibi) bozulmadan çalışmaya devam eder.
//   2. AŞAMA (sonra): karşılaştırmalar da kimliğe çevrilir ve `renk` alanı tamamen kalkar.
//
// Aşamalara bölmenin sebebi: 56 karşılaştırmayı tek seferde çevirmek, birini atlama riskiyle
// gelir ve atlanan yer sessizce bozulur. Bu projede tam bu türden hatalar yaşandı.
//
// Kimliği olmayan eski kayıtlar ada göre eşleştirilip damgalanır (bkz. renkKimlikleriniDamgala).
function renkKimligiBul(ad, tanimliRenkler) {
  // YER TUTUCU KİMLİK ALMAZ (v1.744.73): "Standart" / boş renk RENKSİZ demektir, bir renk kaydı değil. Tanımlar'da kullanıcının açtığı
  // gerçek bir "Standart" kaydı varsa (canlı: barkod 21, ton 109) ad eşlemesi renksiz varyantı ve reçete satırını O KAYDA bağlıyordu:
  // kart renksiz satıra o kaydın kodlarını yazıyor, reçetede ad değişince kimlik "Standart" kalıyor → KR081 (30 Kasım 12:05).
  // Sunucu ve köprü zaten yer tutucuyu kimliksiz yazar (Paket Y, 038 `stokV2YerTutucuMu`); damga da artık atılmaz. Mevcut veri değişmez.
  if (!ad || !olcuGoster(ad)) return null;
  const n = String(ad).trim().toLocaleLowerCase("tr-TR");
  const bulunan = (tanimliRenkler || []).find(
    (r) => String(r.ad || "").trim().toLocaleLowerCase("tr-TR") === n
  );
  return bulunan ? bulunan.id : null;
}

// Kimliğe göre GÜNCEL adı verir. Kimlik yoksa ya da tanım silinmişse önbellekteki ada düşer —
// silinmiş bir rengin geçmiş kaydı okunamaz hale gelmemeli.
function renkAdiGetir(renkId, onbellekAd, tanimliRenkler) {
  if (!renkId) return onbellekAd || "";
  const bulunan = (tanimliRenkler || []).find((r) => r.id === renkId);
  return bulunan ? bulunan.ad : (onbellekAd || "");
}

// Kimliği olmayan kayıtları ada göre eşleştirip damgalar.
//
// Yükleme sırasında BİR KEZ çalışır. Damgalanan kayıtlar bundan sonra kimlikle bulunacağı için
// yeniden adlandırma metin eşleştirmesine muhtaç kalmaz.
//
// Adı tanımlarda bulunamayan kayıt damgalanmaz — uydurma bir kimlik atamak, yanlış renge
// bağlanmaktan daha kötü sonuç verirdi. O kayıtlar eskisi gibi metinle çalışmaya devam eder.
function renkKimlikleriniDamgala(urunler, tanimliRenkler) {
  let damgalanan = 0;
  const yeni = (urunler || []).map((u) => {
    let degisti = false;
    const variants = (u.variants || []).map((v) => {
      if (v.renkId) return v;
      const id = renkKimligiBul(v.renk, tanimliRenkler);
      if (!id) return v;
      degisti = true; damgalanan++;
      return { ...v, renkId: id };
    });
    const recete = (u.recete || []).map((r) => {
      if (r.renkId && r.mamulRenkId) return r;
      const hid = r.renkId || renkKimligiBul(r.renk, tanimliRenkler);
      const mid = r.mamulRenkId || renkKimligiBul(r.mamulRenk, tanimliRenkler);
      if (!hid && !mid) return r;
      degisti = true;
      return { ...r, ...(hid ? { renkId: hid } : {}), ...(mid ? { mamulRenkId: mid } : {}) };
    });
    return degisti ? { ...u, variants, recete } : u;
  });
  return { urunler: yeni, damgalanan };
}

