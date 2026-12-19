// ═════════════ MALİ GİZLİLİK — YEREL KOPYANIN SAHİBİ (7-0b-1, 15 Aralık 2026; yalnız yerel dal) ═════════════
// SORUN (240 §9.1, Ö-4): tarayıcının yerel deposu (`stok:items`, `cop:data`) son açılışın TAM kopyasıdır. Aynı cihazda önce fiyat görebilen
// (ör. Yönetici) sonra görmeyen kullanıcı açarsa, ikincisinin oturumunda öncekinin fiyatları cihazda durur ve iki yoldan belleğe girer:
// (a) bekleyen yazma varsa açılış YEREL kopyayı esas alır (090 `yerelKazansin`), (b) bulut okunamazsa açılış yerel kopyayla yapılır.
// (a) ayrıca öncekinin gönderilmemiş yazmasını İKİNCİ kullanıcının oturumuyla sunucuya yollar.
//
// KURAL (kullanıcı kararı, 15 Aralık — aynen yönler):
//  · Yeniden okunabilir mali önbellek SİLİNEBİLİR: sahibi değişen, gönderilmemiş yazması olmayan `stok:items` / `cop:data` silinir; açılış
//    buluttan (maskeli) yapılır.
//  · Bekleyen yazmalar ve sonucu belirsiz işlemler SİLİNMEZ. Sahibine bağlı korunur ("park"): içerik ve defter girdisi sahibin adıyla ayrı
//    anahtara taşınır, başka kullanıcıya GÖSTERİLMEZ (ayrıştırılmaz) ve onun oturumuyla GÖNDERİLMEZ. Sahibi aynı cihazda yeniden açınca geri
//    konur; olağan bekleyen yazma yolu (Jut, v1.556) gönderir. Jut koruması gevşemez: hiçbir yol defter girdisini silmez.
//  · Sonucu belirsiz stk2 işlemleri zaten sahip kovasında (158 `stk2SahipliAnahtar`) — burada dokunulmaz.
//
// SAHİP = firma deposu kimliği + oturum kullanıcısı (158: jetonun `sub`u; yoksa e-posta) + fiyat görme özeti ("A" alış, "S" satış;
// Yönetici "AS"). Görme özeti sunucudaki karar (`gorebilir`) ile AYNI kayıttan okunur: Tanımlar `kullanicilar[].yetkiler.fiyat.*Gor`.
// Yetki DARALIRSA (aynı kullanıcı) da önbellek eski geniş görmeyle indirildiği için aynı kural uygulanır.
//
// NE ZAMAN ÇALIŞIR: yalnız mali gizlilik yolu görüldüyse (bu açılışta maskeli okuma kullanıldı ya da önceki etiket "maskeli" diyor). Bayrak
// hiç açılmamış kurulumda davranış BUGÜNKÜYLE AYNIDIR (silme / taşıma yok) — bayrak kapalı sınama çıktıları değişmez.
// SINIR: giriş sistemi kapalı firmada jeton yok → kullanıcı "oturumsuz"; o cihazdaki herkes aynı sahiptir (158 ile aynı sınır, ölçülmedi).
const YEREL_SAHIP_TABAN = "yerel:sahip";
// 7b-1 (17 Aralık, 937): CARİ AİLESİ — `cari:data` (cari hareketleri), `muhasebe:data` (kasa / banka / çek), `fisdefter:data` (eski fiş
// defteri) da aynı cari tutarını taşır (sunucu M7b1-cari + M7b1-fk). ÖLÇÜM (test/inceleme/k13-cari-yerel-kopya, ÖNCE = 936): cariGor'u
// kaldırılan kullanıcının bekleyen cari yazması varken eski TAM `cari:data` kopyası "yerel kazanır" yoluyla belleğe girdi, ekranda tutarlar
// ve açıklamalar göründü; daralmış oturumla yeniden gönderim değişmemiş satırları da KR168'e soktu; günlük cihaz yedeği (`yedek:<gün>`)
// bütün tohumları taşıdı (görme özetinde cari yoktu). Bu üç anahtar aşağıdaki kurala bağlanır; bekleyen varken "maskele" DEĞİL "park"
// (CARI_MALI_YEREL — yerelMaliKarar'daki not).
// 7b-2 (17 Aralık, M7b2): `siparis:data` (siparişler + kalemleri, birimFiyat) aynı aileye — sipariş fiyatının gizli olup olmadığını
// siparişin TÜRÜ belirler (Satış → satış, Alış → alış, öteki → ikisi); bekleyen değişiklik maskelenirse kullanıcının gönderilmemiş fiyat
// değişikliği sessizce düşerdi (cari ailesindeki gerekçe). Bekleyen VARSA demet park, yoksa kopya silinir (buluttan maskeli okunur).
const CARI_MALI_YEREL = { "cari:data": "cariler", "muhasebe:data": "muhasebe", "fisdefter:data": "fis_defteri", "siparis:data": "siparisler", "teklif:data": "teklifler", "fatura:data": "faturalar" };
const MALI_YEREL_ANAHTARLAR = { "stok:items": "urunler", "cop:data": "cop", ...CARI_MALI_YEREL };
// Sahip etiketinin cari görmeyi de izlediğini söyleyen işaret (937). İşaretsiz etiket (936 ve öncesi) cari görmeyi bilmez: o etikette
// görme özeti "cari VARDI" sayılır (en geniş varsayım → daralma kaçmaz).
const MALI_ETIKET_CARI = 1;
// 7a (1.744.955): görme özetine "U" (ücret / maaş görme, `yetkiler.ucret.gor`; sunucu M11 `m11_ucret_gorur` aynı kayıttan okur). Önce özet
// yalnız C/A/S idi: ücret gören kullanıcıdan sonra aynı cihazda ücret görmeyen açınca ürün kopyasındaki işçilik ücretleri (proses_ucretleri,
// ek.araProsesUcretleri) silinmiyor / maskelenmiyordu, ücret görmesi kaldırılan kullanıcıda daralma hiç görülmüyordu. İşaretsiz (954 ve öncesi)
// etiket ücreti İZLEMİYORDU: o etikette "U vardı" sayılır (cari işaretindeki gibi en geniş varsayım — daralma kaçmaz; ilk açılışta ücret
// görmeyen kullanıcının yeniden okunabilir ürün / çöp kopyası bir kez silinir, buluttan maskeli okunur).
const MALI_ETIKET_UCRET = 1;
const YEREL_PARK_TABAN = "bekleyen:park";

function _yerelFirma() {
  try { return firmaDepoKimligi(AKTIF_FIRMA) || "varsayilan"; } catch (e) { return "varsayilan"; }
}
function yerelSahipAnahtari() { return `${YEREL_SAHIP_TABAN}@${_yerelFirma()}`; }
function yerelSahipOku() {
  try { const v = JSON.parse(window.localStorage.getItem(yerelSahipAnahtari()) || "null"); return v && typeof v === "object" ? v : null; } catch (e) { return null; }
}
function yerelSahipYaz(et) {
  try { window.localStorage.setItem(yerelSahipAnahtari(), JSON.stringify(et)); } catch (e) { /* depo yok */ }
}
// Oturumdaki kullanıcının Tanımlar kaydı: önce e-posta, yoksa kullanıcı adından türetilen (030 `kullaniciEposta`) — sunucudaki
// `gorebilir` eşleşmesiyle aynı sıra. Bulunamazsa null.
function _oturumTanimKullanicisi(tanimlar) {
  let e = "";
  try { e = String((_oturum && _oturum.email) || "").trim().toLowerCase(); } catch (x) { e = ""; }
  if (!e) return null;
  const liste = (tanimlar && Array.isArray(tanimlar.kullanicilar)) ? tanimlar.kullanicilar : [];
  return liste.find((k) => k && String(kullaniciEposta(k) || "").trim().toLowerCase() === e) || null;
}
// "CAS" / "AS" / "C" / … / "" ; kayıt bulunamazsa "?" (bilinmiyor — daralma sayılır, temkinli yön).
// 7b-1 (17 Aralık, 937): "C" = cari tutarlarını görme (`yetkiler.fiyat.cariGor`; sunucu `gorebilir('cari')` aynı kayıttan okur). Önce
// yalnız "A" / "S" vardı: cariGor'u kaldırılan kullanıcıda daralma görülmüyor, günlük cihaz yedeği (093) ve mali önbellek tutuluyordu
// (K13 ÖNCE). Harf sırası sabit (C, A, S); karşılaştırma harf kümesiyle (`_gormeDaraldiMi`), sıra önemsiz.
function maliGormeOzeti(tanimlar) { return kullaniciMaliGormeOzeti(_oturumTanimKullanicisi(tanimlar)); }
// Bir Tanımlar kullanıcı kaydının görme özeti (7b-2: 320 `siparisTipFiyatGorur` ekrandaki kullanıcı kaydıyla çağırır). Kayıt yoksa "?".
function kullaniciMaliGormeOzeti(k) {
  if (!k) return "?";
  if (k.rol === "Yönetici") return "CASU";
  const f = (k.yetkiler && k.yetkiler.fiyat) || {};
  const u = (k.yetkiler && k.yetkiler.ucret) || {};
  return `${f.cariGor === true ? "C" : ""}${f.alisGor === true ? "A" : ""}${f.satisGor === true ? "S" : ""}${u.gor === true ? "U" : ""}`;
}
function yerelSahipSimdiki(tanimlar, maskeli) {
  let kullanici = "oturumsuz";
  try { kullanici = stk2OturumKullanicisi() || "oturumsuz"; } catch (e) { /* */ }
  return { firma: _yerelFirma(), kullanici, gor: tanimlar ? maliGormeOzeti(tanimlar) : "?", maskeli: !!maskeli, cari: MALI_ETIKET_CARI, ucret: MALI_ETIKET_UCRET };
}
// Etiketin görme özeti (937): cari işareti olmayan eski etikette "C" EKLENİR (o sürüm cariyi izlemiyordu; vardı say — daralma kaçmasın).
function _etiketGorme(et) {
  if (!et) return "?";
  let g = String(et.gor == null ? "?" : et.gor);
  if (g === "?") return g;
  if (et.cari !== MALI_ETIKET_CARI && !g.includes("C")) g = `C${g}`;
  if (et.ucret !== MALI_ETIKET_UCRET && !g.includes("U")) g = `${g}U`;   // 7a: ücret işaretsiz eski etiket — "U vardı"
  return g;
}
// Görme daraldı mı: eskide olup yenide olmayan harf varsa ya da yeni "?" ise.
function _gormeDaraldiMi(eski, yeni) {
  if (yeni === "?") return eski !== "?";
  return [...String(eski || "")].some((h) => h !== "?" && !String(yeni).includes(h));
}
// SAF KARAR (birim sınaması): eski etiket, şimdiki etiket, bekleyen defterler → her mali anahtar için "tut" | "sil" | "maskele".
//   Bu karar GENEL SAHİPLİKTEN (aşağıda `bekleyenSahiplikUygula`) SONRA verilir: başka kullanıcının bekleyeni o noktada zaten park
//   edilmiştir; canlı defterde kalan bekleyen ŞİMDİKİ kullanıcınındır.
//   eski yok + maskeli → sahibi bilinmeyen kopya: bir kez temizlik (240 §9.1 "bayrak ilk etkinleştiğinde her cihazda bir kez").
//   aynı kullanıcı + görme daralmadı → tut.
//   aksi (kullanıcı değişti / görme daraldı) ve maskeli yol görüldü → bekleyen yoksa sil (buluttan maskeli okunur); bekleyen VARSA
//   "maskele": kopya silinmez (gönderilmemiş değişiklik onda), açılışta belleğe alınırken şimdiki görmeye göre maskelenir (090
//   `yerelKazansin` → `yerelUrunMaskele`). Maskelenen alan kayıtta YOKTUR ve `gizliAlanlar`dadır → yazma katmanı onu göndermez (036
//   `korunanGonderilmezMi`); sunucu gizli değeri eskisinden korur (M7-0b1 tetikleyicisi). Sahip GÜNCEL yetkisiyle uzlaşır.
//   7b-1 (17 Aralık, 937) — CARİ AİLESİ (`CARI_MALI_YEREL`): bekleyen VARSA "park". Kullanıcı (17 Aralık): "bekleyen yazmaları ve belirsiz
//   işlemleri sahibine bağlı koru"; ölçüm (K13 ÖNCE): maskeleme yerine yerel kopya kazanınca tutarlar ekranda göründü, daralmış oturumla
//   yeniden gönderim değişmemiş satırları KR168'e soktu. Cari satırının hangi alanının gizleneceğini istemci bilemez (S-3 fiş bağına göre
//   sunucuda karar verilir) ve gizli alan gönderilmeyince kullanıcının o alandaki gönderilmemiş değişikliği sessizce düşerdi. Bu yüzden
//   demet (bekleyen defterler + içerik) SAHİBİNE VE O ANKİ GÖRMESİNE bağlı park edilir (`<kullanıcı>~<görme>`): içerik gösterilmez, daralmış
//   yetkiyle GÖNDERİLMEZ; aynı kullanıcı o görmeyi (ya da genişini) yeniden aldığında geri konur ve olağan yoldan (Jut) gönderilir. Demetin
//   TAMAMI park edilir (yalnız cari kısmı değil): bir fiş birden çok tabloyu birlikte yazar (zarf); parçalamak stok kısmını cari kısmı olmadan
//   gönderebilirdi. Sonucu belirsiz fiş doğrulaması (`fis:dogrulanacak`) da cari ailesi için bekleyen sayılır.
//   Ürün / çöp anahtarları (7-0b-1) önceki kuralla aynen: "maskele".
function yerelMaliKarar(eski, yeni, bekleyenYazma, bekleyenKayit, inceleme, belirsizFis) {
  const sonuc = {};
  const maskeli = !!((eski && eski.maskeli) || (yeni && yeni.maskeli));
  const degisti = !eski || eski.kullanici !== yeni.kullanici || _gormeDaraldiMi(_etiketGorme(eski), yeni.gor);
  const bekliyorMu = (anahtar, tablo) => !!((bekleyenYazma || {})[anahtar] || (bekleyenKayit || {})[tablo]
    || ((inceleme || {})[tablo] && Object.keys(inceleme[tablo]).length));
  // Cari ailesi TEK birim: park bütün demeti taşır (zarf bütünlüğü), bu yüzden ailenin herhangi bir anahtarında bekleyen (ya da belirsiz
  // fiş) varsa üçü birden "park" — biri park, öteki "sil" denince aynı demetin iki farklı sona gittiği izlenimi doğmasın.
  const cariBekliyor = !!belirsizFis || Object.entries(CARI_MALI_YEREL).some(([a, t]) => bekliyorMu(a, t));
  for (const [anahtar, tablo] of Object.entries(MALI_YEREL_ANAHTARLAR)) {
    if (!maskeli || !degisti) { sonuc[anahtar] = "tut"; continue; }
    if (CARI_MALI_YEREL[anahtar]) { sonuc[anahtar] = cariBekliyor ? "park" : "sil"; continue; }
    sonuc[anahtar] = bekliyorMu(anahtar, tablo) ? "maskele" : "sil";
  }
  return sonuc;
}
// Mali park sahibi adı: `<kullanıcı>~<görme>`. Görme bilinmiyorsa (eski etiket yok) en geniş sayılır — geri koyma ancak tam görmeyle
// (temkinli yön; seçim — 240 §26). Saf.
// BİLİNMEYEN GÖRMEDE "U" YALNIZ ÜCRET DEĞERİ TAŞIYAN PARKTA (1.744.959, son aday K22 ölçümü). 955 varsayılanı koşulsuz "CASU" yaptı. K22
// F (fatura / teklif × kes / kayıp): tg (cari + alış + satış, ücret görmez) yazar, ağ keser, g girer (genel sahiplik parkı), tg döner; genel
// park geri konunca mali karar önceki kullanıcının etiketini görür (görmesi "?") ve demeti `k22tg~CASU` adıyla yeniden park eder.
// `maliParkGeriKonurMu("CASU","CAS")` hiç tutmadığı için tg kendi bekleyenini bir daha GÖNDEREMEDİ (veri düşmedi, parkta takıldı; K22 7 ✗,
// 948'de 157/0 idi). "U" yalnız ücret DEĞERİNİ korur; ücret değeri demette yalnız Tanımlar (maaş / ara proses ücreti / şablon işçiliği),
// ürün ve çöp kopyasında (proses / ara proses ücretleri) bulunur. Çağıran park içeriğinde gerçekten ücret değeri olup olmadığını ölçer
// (`_parkIcerikUcretTasiyorMu`); ölçülemediyse (`ucretli` verilmedi / okunamadı) "U" yine istenir — temkinli yön gevşemez. C/A/S harfleri
// bilinmeyen görmede her zaman istenir (fiyat / cari değerinin hangi kopyada olduğu ayrıca ölçülmüyor; seçim).
function maliParkSahibi(kullanici, gor, ucretli) {
  if (gor && gor !== "?") return `${kullanici}~${gor}`;
  return `${kullanici}~CAS${ucretli === false ? "" : "U"}`;
}
// Park edilecek içerikte ücret DEĞERİ var mı (yalnız bilinmeyen görmeli parkın adı için). Okunamayan / tanınmayan biçim → true (temkinli).
function _urunUcretDegeriVar(u) {
  return !!u && typeof u === "object" && ["prosesUcretleri", "araProsesUcretleri"].some((k) => k in u && u[k] != null);
}
async function _parkIcerikUcretTasiyorMu(icerik) {
  for (const a of icerik) {
    if (!["tanimlar:data", "stok:items", "cop:data"].includes(a)) continue;
    let v;
    try { const r = await window.storage.get(a, true); v = r && r.value != null ? JSON.parse(r.value) : null; } catch (e) { return true; }
    if (v == null) continue;
    if (a === "tanimlar:data") { if (tanimUcretDegerleriniAt(v) !== v) return true; continue; }
    if (!Array.isArray(v)) return true;
    if (a === "stok:items" && v.some(_urunUcretDegeriVar)) return true;
    if (a === "cop:data" && v.some((c) => c && c.veri && ((c.tur === "urun" && _urunUcretDegeriVar(c.veri))
      || (c.tur === "tanim" && JSON.stringify(tanimOgeUcretAt(c.veri.alan, c.veri.kayit)) !== JSON.stringify(c.veri.kayit))))) return true;
  }
  return false;
}
// Park geri konabilir mi: şimdiki görme parktakinin bütün harflerini içeriyor. Saf.
function maliParkGeriKonurMu(parkGor, simdikiGor) {
  if (simdikiGor == null || simdikiGor === "?") return false;   // "" = BİLİNEN "hiç mali görme yok" (bilinmiyor değil)
  return [...String(parkGor || "")].every((h) => String(simdikiGor).includes(h));
}
// Mali önbellek kararını uygular (bulut okunduktan sonra; görme özeti Tanımlar'dan). "sil" → yeniden okunabilir kopya silinir;
// "maskele" → kopya durur, 090 belleğe alırken maskeler. Etiketin görme özeti ve "maskeli" işareti güncellenir.
// 7b-1 (937): önce bu kullanıcının görme yüzünden park edilmiş demeti varsa ve şimdiki görme onu karşılıyorsa (canlı demet boşken) GERİ
// KONUR — ardından karar "tut" çıkar (etiket güncellenir) ve demet olağan yoldan gönderilir. Karar "park" ise demet `<kullanıcı>~<görme>`
// adına park edilir (049 `_demetiParkEt`, bekleyen sahipliğiyle AYNI biçim ve sıra: içerik kopyası → park kaydı → canlı defter → canlı
// içerik), ardından cari ailesinin canlı kopyaları silinir (yeniden okunabilir; sahibin içeriği parkta). Hata yukarı çıkar: çağıran (090)
// maskelemeyi yine yapar; park yarıda kalırsa kayıt iki yerde olur, hiçbir yerde olmaması mümkün değildir (Jut).
async function yerelMaliSahiplikUygula(yeni) {
  const eski = yerelSahipOku();
  const rapor = { silinen: [], maskelenecek: [], parklanan: null, geriKonan: false, bekleyenMaliPark: 0 };
  let geriKonanIcerik = new Set();
  const firma = yeni.firma || _yerelFirma();
  // (1) Görme geri geldiyse kendi mali parkını geri koy (en eskisi). Canlı demet boşsa doğrudan; doluysa ÇAKIŞMASIZ birleştirerek
  // (maliParkBirlestir). Neden birleştirme: K13 SONRA ilk koşu — Yönetici olmayan kullanıcının girişte reddedilen (KR040) Tanımlar yazması
  // defterde kalıcı duruyor (936'da da aynı; bu işin kapsamı dışı), "canlı demet boş" şartıyla park PRATİKTE HİÇ geri konmuyordu. Çakışma
  // varsa geri koyma YAPILMAZ, park olduğu gibi kalır (Jut: hiçbir kayıt düşmez; bildirim parkın sürdüğünü söyler).
  if (yeni.gor != null && yeni.gor !== "?") {
    const on = _demetParkOnEki(firma, `${yeni.kullanici}~`).replace(/#$/, "");
    const uygun = _parkAnahtarlari(on).filter((a) => {
      const sahip = a.slice(`${YEREL_PARK_TABAN}@${firma}/`.length, a.lastIndexOf("#"));
      return sahip.startsWith(`${yeni.kullanici}~`) && maliParkGeriKonurMu(sahip.slice(yeni.kullanici.length + 1), yeni.gor);
    });
    if (uygun.length) {
      const pa = uygun[0];
      const sahipAd = pa.slice(`${YEREL_PARK_TABAN}@${firma}/`.length, pa.lastIndexOf("#"));
      try { geriKonanIcerik = new Set((JSON.parse(window.localStorage.getItem(pa) || "null") || {}).icerik || []); } catch (e) { geriKonanIcerik = new Set(); }
      if (!bekleyenDemetiDoluMu()) { await _parkiGeriKoy(pa, sahipAd); rapor.geriKonan = true; }
      else {
        const b = await _parkiBirlestirerekGeriKoy(pa, sahipAd);
        rapor.geriKonan = b.tamam;
        if (!b.tamam) rapor.geriKonamadi = b.cakisma;
      }
    }
  }
  let bekleyenYazma = {}; let bekleyenKayit = {}; let inceleme = {}; let belirsiz = false;
  try { bekleyenYazma = bekleyenYazmalariOku(); } catch (e) { /* */ }
  try { bekleyenKayit = bekleyenKayitlariOku(); } catch (e) { /* */ }
  try { inceleme = incelemeOku(); } catch (e) { /* */ }
  try { belirsiz = _demetDegeriDoluMu(_lsOku("fis:dogrulanacak")); } catch (e) { /* */ }
  const karar = yerelMaliKarar(eski, yeni, bekleyenYazma, bekleyenKayit, inceleme, belirsiz);
  // Az önce geri konan içerik BU kullanıcınındır ve şimdiki görme onu karşılar (maliParkGeriKonurMu): etiket önceki kullanıcıya ait olsa
  // bile (K13 D: hic'ten sonra tam) yeniden park edilmez / silinmez — "tut" (K13 SONRA 3. koşu: geri konup hemen yeniden park ediliyordu).
  // Canlı demet artık bu kullanıcınındır (başkasınınki 090'da bekleyen sahipliğiyle park edildi): geri koyma olduysa "park" kalmaz —
  // geri konmayan cari anahtarı önceki kullanıcının yeniden okunabilir kopyasıdır, silinir.
  if (rapor.geriKonan) Object.keys(karar).forEach((a) => { if (geriKonanIcerik.has(a)) karar[a] = "tut"; else if (karar[a] === "park") karar[a] = "sil"; });
  if (Object.values(karar).includes("park")) {
    let ucretli;   // undefined → ölçülemedi → "U" istenir (maliParkSahibi)
    try { const g = {}; BEKLEYEN_DEMET_ANAHTARLARI.forEach((a) => { g[a] = _lsOku(a); }); ucretli = await _parkIcerikUcretTasiyorMu(bekleyenDemetIcerikAnahtarlari(g)); } catch (e) { ucretli = undefined; }
    const sahip = maliParkSahibi(yeni.kullanici, eski ? _etiketGorme(eski) : "?", ucretli);
    await _demetiParkEt(firma, sahip);
    rapor.parklanan = sahip;
    for (const a of Object.keys(CARI_MALI_YEREL)) {
      try { await window.storage.delete(a); rapor.silinen.push(a); } catch (e) { /* yoksa zaten yok */ }
    }
  }
  for (const [anahtar, k] of Object.entries(karar)) {
    if (k === "sil") { try { await window.storage.delete(anahtar); if (!rapor.silinen.includes(anahtar)) rapor.silinen.push(anahtar); } catch (e) { /* yoksa zaten silinmiş */ } }
    else if (k === "maskele" && !rapor.parklanan) rapor.maskelenecek.push(anahtar);
  }
  // CANLI TANIMLAR KOPYASI ÜCRETSİZ (956 — 7a-ekran S-2a / S-3a ölçümü). Park ilkesi gereği Tanımlar canlıda KALIR (yukarıdaki "TANIMLAR
  // canlıda KALIR" notu: girişli firmada oturumsuz açılış Tanımlar'ı bulabilsin). Ölçüm: ücret tanımlayan kullanıcının (bekleyen maaş
  // değişikliğiyle) çıkışından sonra aynı tarayıcıda Depo / Sevk girince cihazdaki `tanimlar:data` onun maaş / ücret değerlerini taşımaya
  // devam ediyordu (ekrana gelmiyordu ama cihaz kopyasında okunabilirdi). Şimdiki oturum ücret görmüyorsa ("U" yok) değerler canlı kopyadan
  // atılır; Tanımlar'ın geri kalanı (giriş ayarı vb.) yerinde kalır. Gönderilmemiş değişiklik kaybolmaz: başkasınınki bu çağrıdan önce
  // bekleyen sahipliğiyle park edildi (içerik kopyası `tanimlar:data@park:<sahip>`); kendisininkinin ücret kısmı zaten sunucuda yetkisiz
  // (M11 42501) ve 090 `tanimYerelUcretMaskele` aynı kuralla atar. Görme bilinmiyorsa ("?") dokunulmaz.
  if (yeni.gor != null && yeni.gor !== "?" && !String(yeni.gor).includes("U")) {
    try {
      const r = await window.storage.get("tanimlar:data", true);
      const t = r && r.value ? JSON.parse(r.value) : null;
      const temiz = t ? tanimUcretDegerleriniAt(t) : t;
      if (t && temiz !== t) { await window.storage.set("tanimlar:data", JSON.stringify(temiz)); rapor.ucretAtilan = ["tanimlar:data"]; }
    } catch (e) { /* kopya yok / okunamadı: atılacak değer de yok */ }
  }
  // Etiket: park edildiyse ESKİ (geniş) görme korunmaz — park kendi görmesini adında taşır; etiket şimdiki görmeyle yazılır.
  yerelSahipYaz({ ...yeni, maskeli: !!((eski && eski.maskeli) || yeni.maskeli), cari: MALI_ETIKET_CARI, ucret: MALI_ETIKET_UCRET });
  try { rapor.bekleyenMaliPark = _parkAnahtarlari(`${YEREL_PARK_TABAN}@${firma}/${yeni.kullanici}~`).length; } catch (e) { /* */ }
  return rapor;
}
// Kullanıcıya bildirim (içerik yok): görme yüzünden bekleyen demet.
function maliParkBildirimi(r) {
  if (!r) return "";
  if (r.geriKonan) return "Yetkiniz geri geldiği için bu cihazda bekleyen kayıtlarınız geri kondu; olağan yoldan gönderilecek.";
  if (r.geriKonamadi && r.geriKonamadi.length) return `Mali görme yetkiniz geri geldi, ancak bu cihazda korunan ${r.bekleyenMaliPark || 1} kayıt demetiniz şimdiki bekleyen kayıtlarla çakıştığı için geri konamadı; içeriği gösterilmez, silinmez — Yönetici ile ele alınmalıdır.`;
  if (r.bekleyenMaliPark) return `Mali görme yetkiniz daraldığı için bu cihazda gönderilmemiş ${r.bekleyenMaliPark} kayıt demetiniz korunuyor; içeriği gösterilmez, bu yetkiyle gönderilmez — yetki geri verilince gönderilir ya da Yönetici ile ele alınmalıdır.`;
  return "";
}

// ═════════════ BEKLEYEN YAZMANIN SAHİBİ — BÜTÜN TABLOLAR (1.744.926, 16 Aralık; yalnız yerel dal) ═════════════
// SORUN (kullanıcı, 16 Aralık: "başka kullanıcının bekleyen yazmasının yeni oturumla gönderilmesi, işlem yetkisi ve izinin yanlış kişiye
// bağlanması"): 925'te sahiplik yalnız mali iki anahtar (`stok:items`, `cop:data`) içindi ve yalnız maskeli yol görüldüyse çalışıyordu.
// Ölçüm (test/inceleme/k1-bekleyen-sahip, ÖNCE = 925): A'nın gönderilemeyen mali olmayan değişikliği, aynı cihazda B girince B'nin
// jetonuyla sunucuya gidiyor.
//
// KURAL (kullanıcı kararı, 16 Aralık — aynen yönler):
//  · Başkasının MALİ OLMAYAN yazması da yeni oturumla otomatik GÖNDERİLMEZ. Sahibine bağlı korunur ("park").
//  · Sahibi geri gelince kendi oturumuyla, GÜNCEL yetkisiyle gönderilir: park geri konur, sayfa yeniden açılır, olağan bekleyen yazma yolu
//    (Jut, v1.556) gönderir; sunucu o anki yetkiye göre kabul / ret verir (ret → inceleme defteri, silinmez).
//  · Sahipsiz eski kayıt OTOMATİK SAHİPLENİLMEZ: etiket yokken bulunan bekleyen "sahipsiz" adına park edilir, kimse adına gönderilmez,
//    içeriği gösterilmez; yalnız SAYISI söylenir ("Yönetici ile ele alınmalıdır" — 158 stk2 belirsiz sahiplik emsali).
//  · Hiçbir yol defter girdisini SİLMEZ (Jut korunur). Park sırası: içerik kopyası → park kaydı → canlı defter → canlı içerik (aşağıda).
//    Yarıda kesilirse kayıt iki yerde olur; hiçbir yerde olmaması mümkün değildir.
//  · İÇERİK ÖNCE KOPYALANIR, SONRA CANLI KOPYA KALDIRILIR — TANIMLAR HARİÇ. Sıra: içerik kopyası → park kaydı → canlı defter → canlı içerik.
//    TANIMLAR canlıda KALIR (16 Aralık ölçümü, senaryo-yazma-kapisi B): canlı Tanımlar kopyası kaldırıldığında girişli firmada oturumsuz
//    açılış Tanımlar'ı bulamadı, varsayılanla (giriş kapalı) açıldı ve sunucuya oturumsuz yazdı.
//    Öteki tablolar (sipariş, üretim, cari, ürün, çöp…) KALDIRILIR (16 Aralık ölçümü, test/inceleme/k1-siparis-bekleyen B/S): ilk sürüm
//    hepsini yerinde bırakıyor, "bulut okununca kopya bulut hâliyle yenilenir" diye varsayıyordu — ölçümde açılış okuması sipariş kopyasını
//    YAZMADI; g7sip'in gönderilmemiş notu hic oturumunda canlı `siparis:data`da kaldı (sahipsiz demette de aynı). Bulut okunamayan bir
//    açılışta o kopya ekrana gelir, hic'in sonraki yazması onu kendi jetonuyla gönderebilirdi (yol ölçülmedi; kapı kapatıldı). Kaldırılan
//    kopya yeniden okunabilir önbellektir: defteri park edildiği için zaten "yerel kazanır" yoluna girmezdi; sahibin içeriği parktadır,
//    geri konunca canlıya yazılır. SINIR: Tanımlar'daki başka kullanıcının gönderilmemiş tanım değişikliği canlı kopyada kalır (ölçülmedi).
//
// KAPSAM — canlı "bekleyen demeti" (localStorage, firmaya özel; 032 `FIRMAYA_OZEL_ANAHTARLAR` ile aynı aile):
//   tablo düzeyi bekleyen yazma, kayıt düzeyi defter, kalıcı ret (inceleme), uçuş işareti, yazım kayıtları, ana satır onarım listesi,
//   rezervasyon tüketim defteri, Tanımlar bekleyen tabanı (+ kayıp işareti), sonucu belirsiz fişlerin doğrulama defteri.
//   İÇERİK: bu defterlerin işaret ettiği tabloların yerel kopyası (`window.storage`) — gönderilmemiş değişiklik ondadır.
//   DIŞI: `tanim:silinenler` (cihazın Tanımlar silme belleği: bekleyen yazma değil, birleştirmenin "bu cihazda silindi" bilgisi; taşınırsa
//   silinmiş tanım geri gelebilirdi), stk2 belirsiz işlemleri (zaten 158 sahip kovasında).
// SAHİP = firma deposu + oturum kullanıcısı (158 `stk2OturumKullanicisi`: jetonun `sub`u, yoksa e-posta; jeton yoksa "oturumsuz").
// Etiket (`bekleyen:sahip@<firma>`) CANLI demetin sahibidir: canlı demet boşken her açılış / girişte şimdiki kullanıcıya yazılır; oturum içinde
// oluşan bekleyen girdi kendiliğinden o kullanıcınındır. MALİ ÖNBELLEK ETİKETİNDEN (`yerel:sahip@<firma>`, yukarıda) AYRIDIR: ikisi aynı
// etiket olsaydı demet kararı kullanıcıyı yeni kişiye yazınca mali karar "aynı kullanıcı" görür, önceki kullanıcının fiyatlı kopyasını
// TUTARDI (16 Aralık tasarım incelemesinde bulundu; birim sınaması "mali etiket demetten etkilenmez").
// DEMO firma (034) bu kuralın DIŞINDADIR: demo buluta hiçbir şey göndermez (032), yanlış kişi adına gönderim yoktur.
// BİLİNEN SINIR (önceden var, kapsam dışı): `bekleyen:inceleme`, `fis:dogrulanacak`, `tanimlar:bekleyen-taban-kayip` 032 firma saklama
// kutusunda değil; gerçek firma değişiminden sonra kalırlarsa yeni firmada etiketsizdirler → "sahipsiz" park edilir (silinmez, gönderilmez).
// SINIR (tasarım): giriş sistemi kapalı firmada herkes "oturumsuz" — tek sahip, ayrım yoktur (158 ile aynı sınır).
// GEÇİŞ ETKİSİ (yayın koşulu; kapsam dışı ama KAYITLI, 240 §14): bu sürümden önce oluşmuş bekleyen girdinin etiketi yoktur → ilk açılışta
// "sahipsiz" park edilir ve gönderilmez. Yayından önce cihazlarda bekleyen kalmamalı ya da ayrı karar verilmeli.
const BEKLEYEN_DEMET_ANAHTARLARI = [
  "bekleyen:yazma", "bekleyen:kayitlar", "bekleyen:inceleme", "bekleyen:ucusta", "bekleyen:yazim", "bekleyen:anaSatirOnarim",
  "bekleyen:rezTuketim", "tanimlar:bekleyen-taban", "tanimlar:bekleyen-taban-kayip", "fis:dogrulanacak",
];
// Kayıt düzeyi defterlerin tablo adı → yerel içerik anahtarı (090 `KAYIT_DEFTERI_ANAHTARI` ile aynı).
const BEKLEYEN_TABLO_ANAHTARI = { urunler: "stok:items", siparisler: "siparis:data", uretim: "uretim:siparisler", cariler: "cari:data",
  cop: "cop:data", onaylar: "onaylar:data", stok_rezervasyonlari: "stokrez:data", teklifler: "teklif:data", faturalar: "fatura:data" };
const SAHIPSIZ = "sahipsiz";
const BEKLEYEN_SAHIP_TABAN = "bekleyen:sahip";
function bekleyenSahipAnahtari() { return `${BEKLEYEN_SAHIP_TABAN}@${_yerelFirma()}`; }
function bekleyenSahipOku() {
  try { const v = JSON.parse(window.localStorage.getItem(bekleyenSahipAnahtari()) || "null"); return v && typeof v === "object" ? v : null; } catch (e) { return null; }
}

function _lsOku(a) { try { return window.localStorage.getItem(a); } catch (e) { return null; } }
// Değer "boş" mu: yok / "" / "null" / "{}" / "[]" — ya da yalnız boş alt nesneler. Anlamlı bekleyen taşımaz.
function _demetDegeriDoluMu(ham) {
  if (ham == null) return false;
  const t = String(ham).trim();
  if (t === "" || t === "null" || t === "{}" || t === "[]") return false;
  try {
    const v = JSON.parse(t);
    if (v == null || v === false) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === "object") {
      return Object.values(v).some((x) => x != null && !(Array.isArray(x) && !x.length) && !(typeof x === "object" && !Array.isArray(x) && !Object.keys(x).length));
    }
    return true;
  } catch (e) { return true; }   // ayrıştırılamayan değer "dolu" sayılır: temkinli yön (silinmez, sahibine bağlanır)
}
// Saf: localStorage anlık görüntüsünden (anahtar → ham) canlı demetin dolu anahtarları.
function bekleyenDemetDoluAnahtarlar(goruntu) {
  return BEKLEYEN_DEMET_ANAHTARLARI.filter((a) => _demetDegeriDoluMu((goruntu || {})[a]));
}
// Saf: demetin işaret ettiği içerik anahtarları (window.storage). Defter ayrıştırılamazsa ondan içerik çıkarılmaz (defter yine taşınır).
function bekleyenDemetIcerikAnahtarlari(goruntu) {
  const k = new Set();
  const js = (a) => { try { return JSON.parse((goruntu || {})[a] || "null"); } catch (e) { return null; } };
  const yazma = js("bekleyen:yazma");
  if (yazma && typeof yazma === "object" && !Array.isArray(yazma)) Object.keys(yazma).forEach((a) => k.add(a));
  [js("bekleyen:kayitlar"), js("bekleyen:inceleme"), js("bekleyen:ucusta")].forEach((d) => {
    if (d && typeof d === "object" && !Array.isArray(d)) Object.keys(d).forEach((t) => { if (BEKLEYEN_TABLO_ANAHTARI[t]) k.add(BEKLEYEN_TABLO_ANAHTARI[t]); });
  });
  if (_demetDegeriDoluMu((goruntu || {})["tanimlar:bekleyen-taban"])) k.add("tanimlar:data");
  return [...k].sort();
}
// Saf karar: { park: sahip | null, geriKoy: bool, onay: bool, etiket: kullanici }.
//   canlı dolu + etiket YOK (ya da başka firma / boş kullanıcı) → "sahipsiz" adına park (otomatik sahiplenilmez).
//   canlı dolu + etiket şimdiki kullanıcı → park yok, onay (sahibi burada; gönderim olağan yoldan).
//   canlı dolu + şimdiki "oturumsuz", etiket gerçek kullanıcı → BEKLET: park yok, ONAY YOK (gönderim kapalı), etiket korunur. Girişli
//     firmada çıkıştan / jeton düşmesinden sonraki açılış budur; park edilseydi canlı içerik (ör. Tanımlar: "giriş gerekli") yerinde kalır,
//     oturumsuz otomatik yazma onu YENİ demet olarak kuyruğa koyar ve sonra girenin jetonuyla giderdi (16 Aralık ölçümü). Sahibi girerse
//     kendi jetonuyla gönderir; başkası girerse o an park edilir.
//   canlı dolu + etiket "oturumsuz", şimdiki gerçek kullanıcı → SAHİPLENİR (seçim): etiket ancak demet BOŞKEN oturumsuz yazılır, demek ki
//     içindekiler oturum açılmadan cihazın kendi otomatik işleri (göç, tamamlama — v1.744.16 "giriş → gönderilir"); başkasının gönderilmemiş
//     değişikliği yoktur (o, kendi etiketiyle beklerdi).
//   canlı dolu + etiket başka gerçek kullanıcı → o kullanıcı adına park.
//   canlı boşsa (ya da park edildiyse) şimdiki kullanıcının parkı geri konabilir.
function bekleyenSahiplikKarari(eski, simdiki, canliDolu) {
  const eskiGecerli = !!eski && eski.firma === simdiki.firma && !!eski.kullanici;
  const k = simdiki.kullanici;
  if (!canliDolu) return { park: null, geriKoy: k !== SAHIPSIZ, onay: true, etiket: k };
  if (!eskiGecerli) return { park: SAHIPSIZ, geriKoy: k !== SAHIPSIZ, onay: true, etiket: k };
  if (eski.kullanici === k) return { park: null, geriKoy: false, onay: true, etiket: k };
  if (k === "oturumsuz") return { park: null, geriKoy: false, onay: false, etiket: eski.kullanici };
  if (eski.kullanici === "oturumsuz") return { park: null, geriKoy: false, onay: true, etiket: k };
  return { park: eski.kullanici, geriKoy: true, onay: true, etiket: k };
}
function _demetParkOnEki(firma, kullanici) { return `${YEREL_PARK_TABAN}@${firma}/${kullanici}#`; }
function _parkIcerikAnahtari(anahtar, kullanici, damga) { return `${anahtar}@park:${kullanici}#${damga}`; }
function _parkAnahtarlari(on) {
  try { return Object.keys(window.localStorage).filter((a) => a.startsWith(on)).sort(); } catch (e) { return []; }
}

// Bu açılışta / girişte sahiplik hangi kullanıcı için uygulandı. Gönderim kapısı (100 `bekleyenleriYenidenGonder`) buna bakar: uygulanmadıysa
// ya da oturum kullanıcısı o andan beri değiştiyse defter GÖNDERİLMEZ. Giriş sayfa yenilemeden olur; kapı, giriş denetimi (100) çalışana
// kadar önceki kullanıcının demetinin yeni jetonla gitmesini engeller.
let _bekleyenSahipOnayi = null;
function bekleyenSahipligiOnayliMi() {
  if (!_bekleyenSahipOnayi) return false;
  let kullanici = "oturumsuz";
  try { kullanici = stk2OturumKullanicisi() || "oturumsuz"; } catch (e) { /* */ }
  return _bekleyenSahipOnayi.firma === _yerelFirma() && _bekleyenSahipOnayi.kullanici === kullanici;
}
// Kendiliğinden gönderen / bildiren her tur (100 yeniden gönderim, 079 ana satır ve rezervasyon onarımı, 078 belirsiz fiş doğrulaması)
// bunu sorar: sahiplik bu oturum kullanıcısı için uygulanmadıysa defter içeriği GÖNDERİLMEZ ve BİLDİRİLMEZ (başkasının fişi gösterilmez).
// Sahiplik mekanizması hiç başlamadıysa (birim sınaması, Supabase'siz yerel kip — o kipte zaten gönderim yok) kapalı sayılmaz.
let _bekleyenSahiplikBasladi = false;
function bekleyenGonderimKapaliMi() { return _bekleyenSahiplikBasladi && !bekleyenSahipligiOnayliMi(); }
function bekleyenDemetiDoluMu() {
  const g = {}; BEKLEYEN_DEMET_ANAHTARLARI.forEach((a) => { g[a] = _lsOku(a); });
  return bekleyenDemetDoluAnahtarlar(g).length > 0;
}

// PARK İLKELLERİ (937'de bekleyenSahiplikUygula'dan ayrıldı; davranış aynı). Park: canlı demetin içerik kopyası → park kaydı → canlı defter
// → canlı içerik (Tanımlar canlıda kalır). Geri koyma: içerik → defter → park kaydı silinir → park içerikleri silinir.
// İNCELEME ŞERİDİ HABERİ (1.744.944, K18 P6 ölçümü): `bekleyen:inceleme` demetin parçasıdır; park / geri koyma onu yerel depoda değiştirir ama
// 100'deki şerit durumu (`incelemeKayitlari`) açılışta bir kez okunur. Haber verilmezse yetki daralınca park edilen kaydın şeridi (sebep, yerel
// kopya karşılaştırması) eski durumla ekranda kalıyordu. Her park / geri koymadan sonra şerit yerel depodaki güncel hâle çekilir.
function _incelemeHaberVer() {
  try { if (window.__incelemeDegisti && typeof incelemeOku === "function") window.__incelemeDegisti(incelemeOku()); } catch (e) { /* */ }
}
// ═════════════ PARK FARKI — TABLO KOPYASI YERİNE ALAN FARKI (1.744.963; YALNIZ YEREL) ═════════════
// Kullanıcı (19 Aralık): "Park B'yi yalnız yerelde uygula … Kullanıcının gönderilmemiş değişiklikleri kaybolmasın; sahiplik, proje ayrımı,
// aynı istekle yeniden gönderme ve sürüm denetimi korunsun. Alan farkını, değiştirilmeden önceki güvenilir sunucu kopyasına göre hesapla.
// Bu kopya yoksa tahminle alan çıkarma; kaydı koruyup incelemeye al. … Eski park kayıtlarına dokunma."
// ÖLÇÜLEN SORUN (k1-ekran B4-park, 961): park içerik kopyası tablonun TAMAMIYDI — önceki kullanıcının reddedilen tek cari değişikliği için
// cihaz deposunda bütün cariler, kişisel alanlarıyla kalıyordu (ekranda gösterilmez; cihaz deposunda okunur).
// NEDEN YETERLİ: geri konunca 090 "yerel kazanır" yolu (025 `yereliBulutlaBirlestir`) ayrıntılı defterde YALNIZ defterdeki kayıtları
// yerelden alır, gerisini buluttan. Yani tablo kopyasının o kayıtlar dışındaki satırları hiç kullanılmıyordu. Aynı koşul sağlanmıyorsa
// (defter ayrıntısız / ebeveynsiz alt kayıt — eski sürüm defteri) bu içerik ESKİ BİÇİMDE (tam kopya) park edilir; davranış aynı kalır.
// BİÇİM (içerik anahtarının park kopyası): { __parkFark: 1, tablo, kayitlar: { id: girdi } }; girdi:
//   { t: "fark", b, alanlar, silinen, onceki } — güvenilir taban var (025 `bekleyenTabanKaydet`): yalnız değişen alanlar, kayıttan
//      kaldırılanlar ve ÇAKIŞMA BİLGİSİ olarak o alanların taban değerleri; `b` tabanın sürümü (= yazım kaydındaki beklenen sürüm).
//   { t: "yeni", satir } — yeni kayıt: tam satır (kullanıcının kendi girdisi; sunucuda karşılığı yok).
//   { t: "tam", satir } — taban YOK (tahmin yapılmaz): tam satır korunur, geri konunca İNCELEME (otomatik gönderilmez).
//   { t: "sil" } — silme: içerik gerekmez (defterdeki "sil" + 090 taban kuralı gönderir).
//   { t: "yok" } — defterde var, yerel kopyada satır yok (saklanacak içerik yok; işaret olarak kalır).
// Park kaydı { surum: 3, …, fark: [bu biçimdeki içerik anahtarları] }; fark yoksa kayıt eskisi gibi surum 2.
// GERİ KOYMA (sahibinin oturumunda; `_parkiGeriKoy`, `_parkiBirlestirerekGeriKoy`): fark içerikleri canlı tabloya YAZILMAZ (sunucu satırı o
// anda yok — açılışta bulut okumasından ÖNCE çalışır); `bekleyen:parkFark` deposunda bekler. Bulut okunduktan sonra 090 `parkFarkiUygula`
// her fark girdisini GÜNCEL sunucu satırına uygular ve canlı kopyaya yazar; ardından olağan gönderim yazım kaydındaki BEKLENEN SÜRÜM ve AYNI
// YAZIM KİMLİĞİYLE gider (944 / 040): sunucu arada değişmemişse yazma tutar; kendi yanıtı kaybolmuş yazmamızsa kimlikten tanınır; başkası
// değiştirdiyse gerçek çakışma → inceleme. Yeni bir çakışma kuralı YOK.
// PROJE AYRIMI: `window.storage` firmaya özel depodur; `bekleyen:taban` 032 firma saklama kutusunda.
// ESKİ PARKLAR (surum 2, tam kopya): dokunulmaz, dönüştürülmez; sahibi dönünce bugünkü gibi geri konur.
const PARK_FARK_ICERIK = "bekleyen:parkFark";
function _icerikTablosu(a) { return Object.keys(BEKLEYEN_TABLO_ANAHTARI).find((t) => BEKLEYEN_TABLO_ANAHTARI[t] === a) || null; }
function _parkFarkTablosuMu(t) { return !!t && typeof TABLO_SEMA === "object" && !!TABLO_SEMA[t]; }
// Saf: tablo kopyası + defter + taban → fark girdileri, ya da null (ayrıntısız defter → eski biçim). 025 `yereliBulutlaBirlestir`'in
// "ayrıntılı defter" koşuluyla AYNI koşul.
function parkFarkiKur(tablo, defterTablo, liste, tabanTablo) {
  const t = defterTablo || {};
  const ana = t.ana || {};
  const yazilan = Object.keys(ana).filter((id) => ana[id] === "yaz");
  const silinen = Object.keys(ana).filter((id) => ana[id] === "sil");
  const cocukGirdiler = Object.values(t.cocuk || {}).flatMap((kayitlar) => Object.values(kayitlar || {}));
  const cocukYazVar = cocukGirdiler.length > 0;
  const ebeveynsiz = cocukGirdiler.some((v) => v && v.p == null);
  if ((yazilan.length === 0 && silinen.length === 0 && !cocukYazVar) || ebeveynsiz || !Array.isArray(liste)) return null;
  const idler = new Set([...Object.keys(ana), ...cocukGirdiler.map((v) => v && v.p).filter((p) => p != null).map(String)]);
  const harita = new Map(liste.filter((k) => k && k.id !== undefined).map((k) => [String(k.id), k]));
  const taban = tabanTablo || {};
  const kayitlar = {};
  idler.forEach((id) => {
    if (ana[id] === "sil") { kayitlar[id] = { t: "sil" }; return; }
    const satir = harita.get(id);
    if (!satir) { kayitlar[id] = { t: "yok" }; return; }
    const e = taban[id];
    if (e && e.yeni) { kayitlar[id] = { t: "yeni", satir }; return; }
    if (e && e.s && Number.isFinite(Number(e.b))) {
      const f = kayitAlanFarki(e.s, satir);
      // Ürün görselleri yerel kopyada BOŞALTILMIŞ tutulur (062 `gorselleriAyir`, ayrı depo); taban ise sunucu satırını görselleriyle taşır.
      // Görsel alanları farka girerse geri koymada sunucu görseli "" ile ezilirdi: ne değer, ne silinen, ne önceki olarak taşınır.
      // Görsel değişikliği ayrı görsel deposunda kalır (bu turda park farkının kapsamı dışında — belge 249 §B sınırlar).
      if (tablo === "urunler") {
        ["kapakResmi", "renkResimleri"].forEach((a) => { delete f.alanlar[a]; delete f.onceki[a]; });
        f.silinen = f.silinen.filter((a) => a !== "kapakResmi" && a !== "renkResimleri");
      }
      kayitlar[id] = { t: "fark", b: Number(e.b), alanlar: f.alanlar, silinen: f.silinen, onceki: f.onceki };
      return;
    }
    kayitlar[id] = { t: "tam", satir };
  });
  return kayitlar;
}
// Geri konan fark içeriğini (ya da daha önce park edilmiş `bekleyen:parkFark` kopyasını) bekleyen fark deposuna ekler. Var olan girdi
// korunur (yalnız "yok" işareti gerçek girdiyle değişir) — hiçbir girdi üzerine yazılarak kaybolmaz.
async function _parkFarkiBekleyeneEkle(deger) {
  let gelen = null;
  try { gelen = JSON.parse(deger); } catch (e) { gelen = null; }
  if (!gelen || typeof gelen !== "object") throw new Error("Park farkı okunamadı");
  const tablolar = gelen.__parkFark ? { [gelen.tablo]: gelen.kayitlar || {} } : gelen;
  let mevcut = {};
  try { const r = await window.storage.get(PARK_FARK_ICERIK, true); mevcut = r && r.value ? JSON.parse(r.value) || {} : {}; } catch (e) { mevcut = {}; }
  Object.entries(tablolar).forEach(([tablo, kayitlar]) => {
    const m = mevcut[tablo] || {};
    Object.entries(kayitlar || {}).forEach(([id, g]) => { if (!(id in m) || (m[id] && m[id].t === "yok")) m[id] = g; });
    mevcut[tablo] = m;
  });
  await window.storage.set(PARK_FARK_ICERIK, JSON.stringify(mevcut));
}
async function parkFarkiVarMi(tablo) {
  try { const r = await window.storage.get(PARK_FARK_ICERIK, true); const d = r && r.value ? JSON.parse(r.value) : null; return !!(d && d[tablo] && Object.keys(d[tablo]).length); } catch (e) { return false; }
}
// AÇILIŞTA, BULUT OKUNDUKTAN SONRA (090 `yerelKazansin`). `yerel` = canlı yerel kopya (yoksa null), `bulut` = bulutun gerçek hâli.
// Döner { liste, uygulandi }. Sıra (Jut): yeni liste canlı kopyaya YAZILIR → taban defteri kurulur → bekleyen fark girdisi silinir.
// Yazma hata verirse girdi silinmez (sonraki açılışta yeniden denenir).
async function parkFarkiUygula(anahtar, tablo, yerel, bulut) {
  let H = null;
  try { const r = await window.storage.get(PARK_FARK_ICERIK, true); H = r && r.value ? JSON.parse(r.value) : null; } catch (e) { H = null; }
  const g = H && H[tablo];
  if (!g || !Object.keys(g).length) return { liste: yerel, uygulandi: 0 };
  const bulutHarita = new Map((bulut || []).filter((k) => k && k.id !== undefined).map((k) => [String(k.id), k]));
  const liste = (Array.isArray(yerel) ? yerel : (bulut || [])).slice();
  const yerine = (row) => {
    const i = liste.findIndex((k) => k && String(k.id) === String(row.id));
    if (i >= 0) liste[i] = row; else liste.push(row);
  };
  const tabanD = bekleyenTabanOku();
  const tt = tabanD[tablo] || {};
  const bs = typeof _bulutSurumleri === "object" ? _bulutSurumleri[tablo] : null;
  const inceleme = [];
  let n = 0;
  Object.entries(g).forEach(([id, e]) => {
    if (!e) return;
    if (e.t === "yeni") { yerine(e.satir); tt[id] = { yeni: 1 }; n++; return; }
    if (e.t === "fark") {
      const r = bulutHarita.get(id);
      if (!r) {
        inceleme.push([id, { kod: "PARK_SATIR_YOK", sebep: "Bu cihazda korunan değişikliğin sunucu kaydı okunamadı (silinmiş ya da yetki dışı) — değişiklik incelemede korunuyor, gönderilmedi.",
          anahtar, kayit: { id, parkFark: { alanlar: e.alanlar, silinen: e.silinen, onceki: e.onceki, b: e.b } } }]);
        return;
      }
      yerine(kayitAlanFarkiniUygula(r, e));
      // Taban yalnız sunucu hâlâ farkın dayandığı sürümdeyse geçerli (sonraki düzenlemeler aynı tabana göre birikir).
      const su = bs && bs.has(r.id) ? Number(bs.get(r.id)) : null;
      tt[id] = su != null && su === Number(e.b) ? { b: Number(e.b), s: r } : { bilinmiyor: 1 };
      n++;
      return;
    }
    if (e.t === "tam") {
      yerine(e.satir);
      tt[id] = { bilinmiyor: 1 };
      inceleme.push([id, { kod: "PARK_TABAN_YOK", sebep: "Bu değişikliğin değiştirilmeden önceki sunucu hâli bilinmiyordu; alan tahmin edilmedi. Kayıt bu cihazda korunuyor, kendiliğinden gönderilmez — sunucu hâliyle karşılaştırıp yeniden deneyin ya da bırakın.",
        anahtar, kayit: e.satir }]);
      n++;
    }
    // "sil" / "yok": içerik yok — defter yürütür.
  });
  let yazilacak = liste;
  if (tablo === "urunler" && typeof gorselleriAyir === "function") yazilacak = gorselleriAyir(liste).stok;   // yerel stok kopyası görselsiz (062)
  await window.storage.set(anahtar, JSON.stringify(yazilacak));
  inceleme.forEach(([id, bilgi]) => incelemeEkle(tablo, id, bilgi));
  tabanD[tablo] = tt;
  bekleyenTabanYaz(tabanD);
  bekleyenTabanBuda();
  delete H[tablo];
  if (Object.keys(H).length) await window.storage.set(PARK_FARK_ICERIK, JSON.stringify(H));
  else await window.storage.delete(PARK_FARK_ICERIK);
  if (inceleme.length) _incelemeHaberVer();
  return { liste, uygulandi: n, inceleme: inceleme.length };
}

async function _demetiParkEt(firma, sahip) {
  const goruntu = {}; BEKLEYEN_DEMET_ANAHTARLARI.forEach((a) => { goruntu[a] = _lsOku(a); });
  const damga = `${Date.now()}`;
  // Geri konup henüz sunucu satırına uygulanmamış park farkları (1.744.963, `bekleyen:parkFark`) da demetin içeriğidir: yeniden park
  // edilirse onlar da taşınır (yalnız varsa kopyalanır; geri koymada mevcut girdilerle birleşir, üzerine yazılmaz).
  const icerik = [...bekleyenDemetIcerikAnahtarlari(goruntu), PARK_FARK_ICERIK];
  const kopyalanan = [];
  const farkli = [];
  let defterJs = {};
  try { defterJs = JSON.parse(goruntu["bekleyen:kayitlar"] || "{}") || {}; } catch (e) { defterJs = {}; }
  const taban = bekleyenTabanOku();
  for (const a of icerik) {
    let deger = null;
    try { const r = await window.storage.get(a, true); deger = r ? r.value : null; } catch (e) { deger = null; }
    if (deger == null) continue;
    // FARK BİÇİMİ (1.744.963, yukarıda): defter ayrıntılıysa tablonun tamamı yerine yalnız defterdeki kayıtların farkı. Tanımlar canlıda kalır.
    const tablo = a === "tanimlar:data" ? null : _icerikTablosu(a);
    let yazilacak = deger;
    if (_parkFarkTablosuMu(tablo)) {
      let liste = null;
      try { liste = JSON.parse(deger); } catch (e) { liste = null; }
      const kayitlar = parkFarkiKur(tablo, defterJs[tablo], liste, taban[tablo]);
      if (kayitlar) { yazilacak = JSON.stringify({ __parkFark: 1, tablo, kayitlar }); farkli.push(a); }
    }
    await window.storage.set(_parkIcerikAnahtari(a, sahip, damga), yazilacak);
    kopyalanan.push(a);
  }
  const defter = {};
  BEKLEYEN_DEMET_ANAHTARLARI.forEach((a) => { if (goruntu[a] != null) defter[a] = goruntu[a]; });
  window.localStorage.setItem(`${_demetParkOnEki(firma, sahip)}${damga}`,
    JSON.stringify(farkli.length ? { surum: 3, zaman: new Date().toISOString(), defter, icerik: kopyalanan, fark: farkli }
      : { surum: 2, zaman: new Date().toISOString(), defter, icerik: kopyalanan }));
  BEKLEYEN_DEMET_ANAHTARLARI.forEach((a) => { try { window.localStorage.removeItem(a); } catch (e) { /* */ } });
  // Sunucu tabanı park EDİLMEZ (025): farkın ihtiyacı olan önceki değerler parkta; tam sunucu satırları başka kullanıcının oturumunda kalmasın.
  try { window.localStorage.removeItem(BEKLEYEN_TABAN_ANAHTAR); } catch (e) { /* */ }
  // Canlı içerik (Tanımlar hariç — yukarıdaki not): yalnız parka KOPYALANMIŞ olanlar kaldırılır; kopyalanamayan (okunamayan) dokunulmaz.
  for (const a of kopyalanan) {
    if (a === "tanimlar:data") continue;
    try { await window.storage.delete(a); } catch (e) { /* kaldırılamazsa önbellek olarak kalır — içerik parkta da var */ }
  }
  try { if (window.__bekleyenYazmaDegisti) window.__bekleyenYazmaDegisti({}); } catch (e) { /* */ }
  _incelemeHaberVer();
}
// PARK DÖNÜŞÜNDE BEKLENEN SÜRÜM (1.744.944, K-E4-1 — kullanıcı, 17 Aralık: "Park dönüşünde mevcut sürüm/alan karşılaştırmalı yazma
// korumasını kullan. Yeni bir çakışma sistemi kurma. … Yetki geri gelmesi, eski kaydı koşulsuz yazma izni sayılmasın."). Park, yazım
// defterini (`bekleyen:yazim`: kayıt başına son denemenin BEKLENEN sürümü + yazım kimliği) demetle birlikte taşır; ama mali park bulut
// okunduktan SONRA geri konur (090: `supabasedenOku` → `yerelMaliSahiplikUygula`) — sürüm haritası o anda buluttan GÜNCEL sürümle
// yüklenmiş, 025 `bekleyenSurumleriUygula` (yükleme anında çalışır) geri konan kaydı hiç görmemiştir. Sonuç (K18 P5 ölçümü, 943): eski
// park `surum=eq.<güncel>` koşuluyla gitti, aradaki daha yeni 14 değeri 12 ile ezildi. Burada geri koymanın hemen ardından aynı mevcut işlev
// çağrılır: defterde "yaz" olan kaydın beklenen sürümü geri konur → koşullu yazma sunucu aradan değiştiyse tutmaz, 040 yazım kimliğine
// bakar (kendi yanıtı kaybolmuş yazmamızsa benimser), değilse gerçek çakışmadır: kayıt "inceleme gerekiyor"a alınır, sunucudaki değer
// korunur, yerel hâl incelemede yedeklenir. Başka kayıtlar olağan yoldan gider. Saf değil (sürüm haritası); geri konan defter yoksa 0.
function parkSurumleriniUygula() {
  let n = 0;
  try {
    const d = typeof yazimKayitlariOku === "function" ? yazimKayitlariOku() : {};
    Object.keys(d || {}).forEach((t) => { n += bekleyenSurumleriUygula(t) || 0; });
  } catch (e) { /* yazım defteri okunamazsa sürüm haritası olduğu gibi kalır — hata yukarı çıkmaz, geri koyma geçerli */ }
  return n;
}
// Park içeriğini geri yazar: fark biçimi (ve park edilmiş bekleyen fark deposu) bekleyen fark deposuna EKLENİR (090 bulut okumasından sonra
// uygular); eski biçim içerik canlı anahtara aynen (bugünkü davranış).
async function _parkIceriginiGeriYaz(p, a, deger) {
  if (a === PARK_FARK_ICERIK || (Array.isArray(p.fark) && p.fark.includes(a))) await _parkFarkiBekleyeneEkle(deger);
  else await window.storage.set(a, deger);
}
async function _parkiGeriKoy(pa, sahip) {
  const damga = pa.slice(pa.lastIndexOf("#") + 1);
  const p = JSON.parse(window.localStorage.getItem(pa) || "null");
  if (!p || typeof p !== "object") return false;
  for (const a of (p.icerik || [])) {
    const r = await window.storage.get(_parkIcerikAnahtari(a, sahip, damga), true);
    if (r && r.value != null) await _parkIceriginiGeriYaz(p, a, r.value);
  }
  Object.entries(p.defter || {}).forEach(([a, v]) => { if (BEKLEYEN_DEMET_ANAHTARLARI.includes(a) && v != null) window.localStorage.setItem(a, v); });
  window.localStorage.removeItem(pa);
  for (const a of (p.icerik || [])) { try { await window.storage.delete(_parkIcerikAnahtari(a, sahip, damga)); } catch (e) { /* */ } }
  parkSurumleriniUygula();
  _incelemeHaberVer();
  try { if (window.__bekleyenYazmaDegisti) window.__bekleyenYazmaDegisti(bekleyenYazmalariOku()); } catch (e) { /* */ }
  return true;
}

// ÇAKIŞMASIZ BİRLEŞTİRME (937, saf). Canlı demet + park defteri → birleşik defter ya da çakışma listesi. Kural: değer yalnız bir yanda
// doluysa o alınır; ikisi eşitse aynı kalır; ikisi de JSON nesnesiyse anahtar anahtar (iki düzey: defter → tablo → kimlik) birleşir.
// Tek istisna TANIMLAR: `bekleyen:yazma` içindeki "tanimlar:data" ve Tanımlar'ın bekleyen tabanı (`tanimlar:bekleyen-taban`, `-kayip`).
// Tanımlar park sırasında canlıda kaldı (049 park ilkesi), canlıdaki girdi daha yeni — canlı tutulur, parktaki düşer (içeriği canlıda). Başka her farklılık ÇAKIŞMA: geri koyma yapılmaz.
function maliParkBirlestir(canli, parkDefter) {
  const js = (v) => { try { const o = JSON.parse(v); return o && typeof o === "object" && !Array.isArray(o) ? o : null; } catch (e) { return null; } };
  const sonuc = {}; const cakisma = [];
  BEKLEYEN_DEMET_ANAHTARLARI.forEach((a) => {
    const L = (canli || {})[a]; const P = (parkDefter || {})[a];
    if (!_demetDegeriDoluMu(P)) { if (L != null) sonuc[a] = L; return; }
    if (!_demetDegeriDoluMu(L) || L === P) { sonuc[a] = P; return; }
    // Tanımlar'ın bekleyen tabanı da Tanımlar'a aittir (canlıda kaldı, canlıdaki yenidir) — canlı tutulur (K13 SONRA 2. koşu çakışması).
    if (a === "tanimlar:bekleyen-taban" || a === "tanimlar:bekleyen-taban-kayip") { sonuc[a] = L; return; }
    const lo = js(L); const po = js(P);
    if (!lo || !po) { cakisma.push(a); return; }
    const m = { ...lo };
    Object.keys(po).forEach((k) => {
      if (!(k in lo)) { m[k] = po[k]; return; }
      if (JSON.stringify(lo[k]) === JSON.stringify(po[k])) return;
      if (a === "bekleyen:yazma" && k === "tanimlar:data") return;
      const l2 = lo[k]; const p2 = po[k];
      // İkinci düzey yalnız tablo → kimlik defterlerinde (kayıtlar / inceleme / uçuşta); yazma defterinin girdisi tek birimdir.
      if (a !== "bekleyen:yazma" && l2 && p2 && typeof l2 === "object" && typeof p2 === "object" && !Array.isArray(l2) && !Array.isArray(p2)) {
        const m2 = { ...l2 };
        Object.keys(p2).forEach((id) => {
          if (!(id in l2)) m2[id] = p2[id];
          else if (JSON.stringify(l2[id]) !== JSON.stringify(p2[id])) cakisma.push(`${a}/${k}/${id}`);
        });
        m[k] = m2; return;
      }
      cakisma.push(`${a}/${k}`);
    });
    sonuc[a] = JSON.stringify(m);
  });
  return { defter: sonuc, cakisma };
}
// Birleştirerek geri koyma: çakışma yoksa içerik (Tanımlar HARİÇ — canlıdaki yenidir) → birleşik defter → park kaydı silinir → park
// içerikleri silinir (park ilkeleriyle aynı sıra; yarıda kalırsa kayıt iki yerde olur, hiçbir yerde olmaz değil). Çakışma varsa hiçbir şey
// yazılmaz.
async function _parkiBirlestirerekGeriKoy(pa, sahip) {
  const damga = pa.slice(pa.lastIndexOf("#") + 1);
  const p = JSON.parse(window.localStorage.getItem(pa) || "null");
  if (!p || typeof p !== "object") return { tamam: false, cakisma: ["park okunamadı"] };
  const canli = {}; BEKLEYEN_DEMET_ANAHTARLARI.forEach((a) => { canli[a] = _lsOku(a); });
  const b = maliParkBirlestir(canli, p.defter || {});
  if (b.cakisma.length) return { tamam: false, cakisma: b.cakisma };
  for (const a of (p.icerik || [])) {
    if (a === "tanimlar:data") continue;
    const r = await window.storage.get(_parkIcerikAnahtari(a, sahip, damga), true);
    if (r && r.value != null) await _parkIceriginiGeriYaz(p, a, r.value);
  }
  Object.entries(b.defter).forEach(([a, v]) => { if (v != null) window.localStorage.setItem(a, v); });
  window.localStorage.removeItem(pa);
  for (const a of (p.icerik || [])) { try { await window.storage.delete(_parkIcerikAnahtari(a, sahip, damga)); } catch (e) { /* */ } }
  parkSurumleriniUygula();
  _incelemeHaberVer();
  try { if (window.__bekleyenYazmaDegisti) window.__bekleyenYazmaDegisti(bekleyenYazmalariOku()); } catch (e) { /* */ }
  return { tamam: true, cakisma: [] };
}

// Uygular. `simdiki` = { firma, kullanici } (yerelSahipSimdiki'nin ilk iki alanı yeter; görme özeti burada kullanılmaz). Dönüş:
//   { parklanan: sahip | null, geriKonan: bool, digerParkSayisi, sahipsizParkSayisi, beklemede: bool (oturumsuz — gönderim kapalı) }.
// Hata (depo dolu vb.) yukarı çıkar: onay VERİLMEZ, gönderim kapalı kalır (temkinli yön; defterler yerinde).
//
// `secenek.yenidenYuklenecek` (100 giriş denetimi): demet değiştiyse (park / geri koyma) ONAY VERİLMEZ, kapı sayfa yenilenene kadar kapalı
// kalır. Neden (o4 bayrak kapalı C, izli üç koşuda üçü de): girişte geri konan Yönetici düzeltmesi depoya yazıldıktan sonra, yenilemeden
// önceki kısa aralıkta bir gönderim turu (100 `bekleyenleriYenidenGonder` — yazma oturumu geçişi / dakikalık / "online") BELLEKTEKİ eski
// stok hâlini (geri konan içerik belleğe hiç yüklenmedi) `tabloYaz` ile hem yerele hem buluta yazdı; buluttan fark çıkmayınca defter
// silindi — düzeltme gönderilmeden kayboldu. Açılış yolunda (090) bellek bu çağrıdan SONRA kurulduğu için onay hemen verilebilir.
async function bekleyenSahiplikUygula(simdiki, secenek) {
  const rapor = { parklanan: null, geriKonan: false, digerParkSayisi: 0, sahipsizParkSayisi: 0, beklemede: false };
  _bekleyenSahipOnayi = null;
  _bekleyenSahiplikBasladi = true;
  if (simdiki.firma === "demo") { _bekleyenSahipOnayi = { firma: simdiki.firma, kullanici: simdiki.kullanici }; return rapor; }
  const eski = bekleyenSahipOku();
  // Taban defteri yalnız defterdeki bekleyen kayıtlar için durur (025) — boş demette eskisinden kalan sunucu satırı bırakılmaz.
  try { bekleyenTabanBuda(); } catch (e) { /* */ }
  const goruntu = {}; BEKLEYEN_DEMET_ANAHTARLARI.forEach((a) => { goruntu[a] = _lsOku(a); });
  const dolu = bekleyenDemetDoluAnahtarlar(goruntu);
  const karar = bekleyenSahiplikKarari(eski, simdiki, dolu.length > 0);
  if (karar.park) {
    await _demetiParkEt(simdiki.firma, karar.park);
    rapor.parklanan = karar.park;
  }
  // Canlı demet artık boş: kendi parkı varsa EN ESKİSİ geri konur (birden çoksa biri; ötekiler sonraki açılışta, bu demet gönderilince).
  if (karar.geriKoy && (karar.park || !dolu.length)) {
    const parklar = _parkAnahtarlari(_demetParkOnEki(simdiki.firma, simdiki.kullanici));
    if (parklar.length && await _parkiGeriKoy(parklar[0], simdiki.kullanici)) rapor.geriKonan = true;
  }
  // Başka sahiplerin parkları: YALNIZ SAYI (içerik ayrıştırılmaz, gösterilmez).
  try {
    const on = `${YEREL_PARK_TABAN}@${simdiki.firma}/`;
    const kendi = _demetParkOnEki(simdiki.firma, simdiki.kullanici);
    // 937: kendi görme parkı (`<kullanıcı>~<görme>#…`) başkasının sayılmaz (ayrı bildirim: 049 `maliParkBildirimi`).
    const kendiMali = `${on}${simdiki.kullanici}~`;
    const diger = Object.keys(window.localStorage).filter((a) => a.startsWith(on) && !a.startsWith(kendi) && !a.startsWith(kendiMali));
    rapor.digerParkSayisi = diger.length;
    // "oturumsuz" adına park (oturum açılmadan oluşmuş demet; girişli firmada kişiye bağlanamaz) de sahibi belirlenemeyen sayılır.
    rapor.sahipsizParkSayisi = diger.filter((a) => a.startsWith(_demetParkOnEki(simdiki.firma, SAHIPSIZ)) || a.startsWith(_demetParkOnEki(simdiki.firma, "oturumsuz"))).length;
  } catch (e) { /* */ }
  // Demet etiketi: yazılamazsa hata yukarı çıkar → onay yok, gönderim kapalı (temkinli yön).
  window.localStorage.setItem(bekleyenSahipAnahtari(), JSON.stringify({ firma: simdiki.firma, kullanici: karar.etiket, zaman: new Date().toISOString() }));
  rapor.beklemede = !karar.onay;
  if (secenek && secenek.yenidenYuklenecek && (rapor.parklanan || rapor.geriKonan)) return rapor;   // onaysız: yenilemeyi bekler (yukarıdaki not)
  if (karar.onay) _bekleyenSahipOnayi = { firma: simdiki.firma, kullanici: simdiki.kullanici };
  return rapor;
}
// Başka sahip parkı bildirimi (açılış / giriş): içerik yok, yalnız sayı ve ne yapılacağı.
function bekleyenParkBildirimi(r) {
  if (!r || !r.digerParkSayisi) return "";
  const sahipsiz = r.sahipsizParkSayisi;
  const sahipli = r.digerParkSayisi - sahipsiz;
  return [
    sahipli ? `Bu cihazda başka kullanıcıya ait ${sahipli} gönderilmemiş kayıt demeti korunuyor; içeriği gösterilmez, bu oturumla gönderilmez — sahibi bu cihazda girince kendi yetkisiyle gönderilir.` : "",
    sahipsiz ? `Bu cihazda sahibi belirlenemeyen ${sahipsiz} gönderilmemiş kayıt demeti var; kimse adına gönderilmez — Yönetici ile ele alınmalıdır.` : "",
  ].filter(Boolean).join(" ");
}

// Yerel ürün kopyasını şimdiki görmeye göre maskeler — sunucudaki `mg_urun_maskele(…, 'kopya')` ile AYNI kural (uygulama alanları; `ek`
// anahtarları kökte, 045 `ekiKokeAc`). gor: "AS" | "A" | "S" | "" | "?" ("?" = bilinmiyor → ikisi de gizli, temkinli yön). Saf.
function yerelUrunMaskele(u, gor) {
  if (!u || typeof u !== "object" || Array.isArray(u)) return u;
  const a = gor !== "?" && String(gor || "").includes("A");
  const s = gor !== "?" && String(gor || "").includes("S");
  const uc = gor !== "?" && String(gor || "").includes("U");
  if (a && s && uc) return u;
  const r = { ...u };
  const g = new Set(Array.isArray(u[GIZLI_ALAN_ADI]) ? u[GIZLI_ALAN_ADI] : []);
  // 7a: ücret görmeyene işçilik ücretleri (sunucu M11 `mg_urun_maskele` ile aynı adlar). Alanı YOK + işaretli → yazma katmanı göndermez (036).
  if (!uc) { delete r.prosesUcretleri; delete r.araProsesUcretleri; g.add("proses_ucretleri"); g.add("ek.araProsesUcretleri"); }
  if (a && s) { r[GIZLI_ALAN_ADI] = [...g]; return r; }
  const tipSuz = (dizi, alis) => (Array.isArray(dizi) ? dizi.filter((x) => (((x && x.tip) || "Satış") === "Alış") === alis) : []);
  if (!a) { delete r.alisFiyati; g.add("alis_fiyati"); }
  if (!s) { delete r.satisFiyati; g.add("satis_fiyati"); }
  if (!a && !s) { delete r.fiyatKurallari; g.add("fiyat_kurallari"); }
  else if ("fiyatKurallari" in r) { r.fiyatKurallari = tipSuz(r.fiyatKurallari, a); g.add(a ? "fiyat_kurallari[Satış]" : "fiyat_kurallari[Alış]"); }
  ["ekFiyatlar", "fiyatGecmisi"].forEach((k) => {
    if (!a && !s) { delete r[k]; g.add(`ek.${k}`); }
    else if (k in r) { r[k] = tipSuz(r[k], a); g.add(`ek.${k}${a ? "[Satış]" : "[Alış]"}`); }
  });
  r[GIZLI_ALAN_ADI] = [...g];
  return r;
}
// Çöp kopyası: ürün kopyalarının `veri`si maskelenir (sunucu `cop_oku` ile aynı: tur='urun').
function yerelCopMaskele(c, gor) {
  if (!c || typeof c !== "object" || !c.veri) return c;
  // 7a (955): Tanımlar öğesi (bölüm → personel maaşı, ara proses → ücret, reçete şablonu → işçilik) — sunucu `m11_tanim_oge_gizle` ile aynı.
  if (c.tur === "tanim") return gor !== "?" && String(gor || "").includes("U") ? c : { ...c, veri: { ...c.veri, kayit: tanimOgeUcretAt(c.veri.alan, c.veri.kayit) } };
  if (c.tur !== "urun") return c;
  return { ...c, veri: yerelUrunMaskele(c.veri, gor) };
}
function tanimOgeUcretAt(alan, k) {
  if (!k || typeof k !== "object" || Array.isArray(k)) return k;
  const r = { ...k };
  if (alan === "araProsesler") delete r.ucret;
  else if (alan === "receteSablonlari") delete r.iscilik;
  else if (alan === "bolumler" && Array.isArray(r.personel)) r.personel = r.personel.map((p) => { if (!p || typeof p !== "object") return p; const q = { ...p }; delete q.maas; return q; });
  return r;
}

// Bulut okunamadığında (çevrimdışı açılış) yerel mali kopya kullanılabilir mi? Etiket bu kullanıcıya ait ve maskeli yol görülmüşse evet;
// maskeli yol hiç görülmediyse bugünkü davranış (evet). Aksi hâlde HAYIR: o anahtar "okunamadı" sayılır (060 veri kilidi), başkasının
// kopyası belleğe girmez ve üstüne yazılmaz.
function yerelMaliKopyaKullanilabilirMi() {
  const eski = yerelSahipOku();
  if (!eski || !eski.maskeli) return true;
  let kullanici = "oturumsuz";
  try { kullanici = stk2OturumKullanicisi() || "oturumsuz"; } catch (e) { /* */ }
  return eski.firma === _yerelFirma() && eski.kullanici === kullanici;
}

// ═════════════ GÜNLÜK CİHAZ YEDEĞİNİN SAHİBİ (1.744.927, 16 Aralık; yalnız yerel dal) ═════════════
// SORUN (K3 açık bulgusu, test/inceleme/k3-ciktilar): 093 `otomatikYedekAl` günde bir TAM anlık görüntüyü `yedek:<gün>` adıyla cihaz
// deposuna yazar (son 3 gün). Kullanıcıdan bağımsızdı: Yönetici oturumunda alınan yedek, fiyat görmeyen kullanıcı aynı cihazda girdikten
// sonra da kart fiyatlarıyla dururdu (ölçüldü: 8 tohum).
// KURAL (kullanıcı kararı, 16 Aralık — aynen yönler):
//  · Günlük otomatik cihaz yedeği kalıcı arşiv DEĞİLDİR; yeniden üretilebilir yerel kopyadır.
//  · Kullanıcı / firma değişiminde, çıkışta ve mali görme yetkisi daraldığında ESKİ günlük yedeklerin HEPSİ silinir (yalnız bugünkü değil:
//    `yedek:YYYY-AA-GG` deseninin tamamı). Sonraki yedek o anki kullanıcının bellekteki — yani okuyabildiği (bayrak açıksa maskeli) —
//    verisinden alınır.
//  · Bekleyen yazmalar ve sonucu belirsiz işlemler bu temizliğin DIŞINDADIR: yalnız `yedek:<tarih>` anahtarları silinir; bekleyen demeti,
//    parklar (`bekleyen:park@…`, `…@park:…`), stk2 belirsiz kovası ve inceleme defteri hiç okunmaz / yazılmaz.
//  · SINIR: dışarı İNDİRİLMİŞ yedek dosyaları (JSON / Excel) cihaz deposunda değildir; bu temizlik onlara ulaşmaz, geri alınamazlar.
//  · DIŞI (seçim): `yedek:geri-yukleme-oncesi` — geri yüklemeden hemen önce alınan kurtarma kopyası; geri yükleme buluttaki veriyi
//    değiştirdiği için yeniden üretilemeyebilir (veri koruma). Ayrı açık madde (240 §15).
// SAHİP ETİKETİ: localStorage `gunlukYedek:sahip@<firma>` = { firma, kullanici, gor } — mali önbellek (`yerel:sahip@`) ve bekleyen demeti
// (`bekleyen:sahip@`) etiketlerinden AYRI (birinin güncellenmesi ötekinin kararını değiştirmesin; 16 Aralık tasarım dersi).
// Etiket YOKSA (bu sürümden önce alınmış yedekler) sahibi bilinmez → bir kez temizlenir.
const GUNLUK_YEDEK_DESENI = /^yedek:\d{4}-\d{2}-\d{2}$/;
const GUNLUK_YEDEK_SAHIP_TABAN = "gunlukYedek:sahip";
function gunlukYedekSahipAnahtari() { return `${GUNLUK_YEDEK_SAHIP_TABAN}@${_yerelFirma()}`; }
function gunlukYedekSahipOku() {
  try { const v = JSON.parse(window.localStorage.getItem(gunlukYedekSahipAnahtari()) || "null"); return v && typeof v === "object" ? v : null; } catch (e) { return null; }
}
// Şimdiki günlük yedek sahibi: firma + oturum kimliği (mali önbellekle aynı kaynak, jetonun `sub`'ı) + mali görme özeti. Jeton yoksa
// (bulutsuz giriş) uygulama kullanıcısının kimliği kullanılır (seçim) — yoksa o cihazdaki herkes "oturumsuz" diye aynı sahip sayılırdı.
function gunlukYedekSahibiHesapla(tanimlar, uygulamaKullanicisi) {
  const s = yerelSahipSimdiki(tanimlar, false);
  if (s.kullanici === "oturumsuz" && uygulamaKullanicisi) s.kullanici = "uygulama:" + uygulamaKullanicisi;
  return s;
}
// SAF KARAR (birim sınaması birim-gunluk-yedek): "tut" | "temizle".
function gunlukYedekKarari(eski, simdiki) {
  if (!eski) return "temizle";
  if (eski.firma !== simdiki.firma || eski.kullanici !== simdiki.kullanici) return "temizle";
  if (_gormeDaraldiMi(eski.gor, simdiki.gor)) return "temizle";
  return "tut";
}
// Cihazdaki bütün günlük yedekleri siler; silinen anahtar listesini döner. Liste alınamazsa hata yukarı çıkar (çağıran yedek ALMAZ).
async function gunlukYedekleriTemizle() {
  const liste = await window.storage.list("yedek:", true);
  const silinen = [];
  for (const k of ((liste && liste.keys) || [])) {
    if (!GUNLUK_YEDEK_DESENI.test(k)) continue;
    try { await window.storage.delete(k, true); silinen.push(k); } catch (e) { /* yoksa zaten silinmiş */ }
  }
  return silinen;
}
// Açılış / giriş / yetki değişiminde ve her yedek almadan önce: etiket şimdiki sahiple uyuşmuyorsa temizle, etiketi yaz.
// Temizlik başarısızsa etiket YAZILMAZ ve hata yukarı çıkar: yedek alınmaz (eski kullanıcının yedeğinin üstüne "yeni sahip" etiketi
// konmasın).
async function gunlukYedekSahipligiUygula(simdiki) {
  const eski = gunlukYedekSahipOku();
  const karar = gunlukYedekKarari(eski, simdiki);
  const silinen = karar === "temizle" ? await gunlukYedekleriTemizle() : [];
  try { window.localStorage.setItem(gunlukYedekSahipAnahtari(), JSON.stringify({ firma: simdiki.firma, kullanici: simdiki.kullanici, gor: simdiki.gor })); } catch (e) { /* depo yok */ }
  return { karar, silinen };
}
// Çıkış ve firma değişimi: günlük yedekler silinir, etiket kaldırılır (sonraki açılış kendi kararını verir). Hata yutulur ama döner:
// çıkış akışı durdurulmaz; etiket kalmazsa sonraki açılış "sahibi bilinmiyor" sayıp yine temizler.
async function gunlukYedekleriCikistaTemizle() {
  try { window.localStorage.removeItem(gunlukYedekSahipAnahtari()); } catch (e) { /* */ }
  try { return await gunlukYedekleriTemizle(); } catch (e) { console.error("Günlük yedek temizliği başarısız (sonraki açılışta tekrarlanır):", e); return null; }
}
// GÖRÜNÜRLÜK (1.744.928): panel listesi ve geri yükleme, temizliği BEKLEMEDEN etiketle süzülür. Çıkış/firma temizliği 3 sn'yi aşarsa
// (depo takıldı) silinemeyen eski günlük yedekler cihazda kalabilir; etiket çıkışta ilk iş (eşzamanlı) kaldırıldığı için yeni kullanıcıda
// karar "temizle" çıkar → listelenmez, geri yüklenemez. Ölçüm: k6 (b).
function gunlukYedekGorunurMu(simdiki) { return gunlukYedekKarari(gunlukYedekSahipOku(), simdiki) === "tut"; }

// ═════════════ GERİ YÜKLEME ÖNCESİ KURTARMA KOPYASI (1.744.928; sertleştirme 1.744.929 — 16 Aralık; yalnız yerel dal) ═════════════
// `yedek:geri-yukleme-oncesi`: geri yüklemeden hemen önce mevcut hâlin TAM kopyası (093 `yedegiUygula`). Yönetici yaptıysa kart
// fiyatlarını düz metin taşır. 1.744.927'de günlük yedek temizliğinin DIŞINDAYDI ve ortak cihazda süresiz kalıyordu.
// KURAL (kullanıcı kararları, 16 Aralık — aynen yönler):
//  · Geri yüklemeden önce Yönetici kopyayı DOSYA olarak indirir ve kaydettiğini doğrular; doğrulamazsa geri yükleme YAPILMAZ.
//  · İşlem sürerken cihazdaki kopya korunur. İşlem SONUÇLANDIKTAN sonra çıkış / kullanıcı / firma değişiminde cihazdan silinir.
//  · Güvenceye alınmamış (indirilmemiş) ya da sonucu belirsiz kopya SESSİZCE silinmez: sahibine sorulur; soru sorulamıyorsa kopya
//    cihazda KALIR ama yalnız sahibine listelenir / geri yüklenebilir — sonraki oturuma açılmaz.
//  · (1.744.929) Sahibi bilinmeyen (eski sürümden kalan) kopya, sırf Yönetici olunduğu için AÇILMAZ: normal kullanıcı geçişinde içerik
//    kapalı kalır; yalnız AÇIK bir kurtarma işlemiyle (Yönetici + firma/kaynak doğrulaması + uyarı + gerekçe, 093) geri yüklenebilir.
//  · (1.744.929) Kopya ile sahiplik/durum kaydı AYNI IndexedDB işleminde yazılır/silinir (köprü `topluYaz`). localStorage'daki etiket
//    yalnız aynadır; iki kayıt ÇELİŞİRSE güvenli tarafta kalınır: GÖSTERİLMEZ, geri yüklenmez (buluta gönderilmez), SİLİNMEZ.
//  · İndirilen dosyanın güvenli saklanması KULLANICININ sorumluluğudur; cihazdaki otomatik temizlik ona ulaşmaz.
// DURUM KAYDI = { firma, kullanici, asama, indirildi, dosya, ozet, zaman }. asama: "islemde" (yazmalar sürüyor) | "sonuclandi" (yazmalar
//   bitti, bekleyen kalmadı) | "belirsiz" (hata ya da bekleyen yazma kaldı; açılışta "islemde" görülürse de — sayfa işlem sırasında kapandı).
// k6 7. KOŞU BULGUSU (1.744.928; DÜZELTİLDİ SAYILMAZ): çıkış yenilemesinden hemen sonra localStorage'da bu etiket VE bekleyen yazma
//   defteri birlikte yoktu; uygulamada onları silen çağrı bulunamadı, neden ÖLÇÜLMEDİ. Bekleyen yazmaların kaybolması AYRI bir veri
//   bütünlüğü bulgusudur (wplan 240 §16); buradaki tek işlem kaydı yalnız kurtarma kopyasının sahipliğini localStorage'a bağımlı olmaktan
//   çıkarır, o bulguyu çözmez.
const KURTARMA_ANAHTARI = "yedek:geri-yukleme-oncesi";
const KURTARMA_DURUM_TABAN = "kurtarmaKopyasi:durum";   // localStorage AYNASI: `kurtarmaKopyasi:durum@<firma>`
const KURTARMA_DURUM_DEPO = "kurtarmaKopyasi:durum";    // ASIL kayıt: kopyayla aynı (firma başına ayrı) depoda, aynı işlemde
function kurtarmaDurumAnahtari() { return `${KURTARMA_DURUM_TABAN}@${_yerelFirma()}`; }
function kurtarmaDurumOku() {
  try { const v = JSON.parse(window.localStorage.getItem(kurtarmaDurumAnahtari()) || "null"); return v && typeof v === "object" ? v : null; } catch (e) { return null; }
}
function _kurtarmaAynaYaz(d) {
  try { if (d) window.localStorage.setItem(kurtarmaDurumAnahtari(), JSON.stringify(d)); else window.localStorage.removeItem(kurtarmaDurumAnahtari()); } catch (e) { /* */ }
}
// Son denetimin sonucu (eşzamanlı görünürlük süzgeci bunu okur). Denetlenmemişse (null) hiçbir kopya kimseye görünmez.
let _kurtarmaDenetim = null;
function kurtarmaDenetimSonucu() { return _kurtarmaDenetim; }
const _KURTARMA_KIMLIK_ALANLARI = ["firma", "kullanici", "asama", "indirildi", "dosya", "ozet"];
function _kurtarmaKayitlariAyni(a, b) { return _KURTARMA_KIMLIK_ALANLARI.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k])); }
// SAF SINIFLAMA (birim-kurtarma-kopyasi). Girdi: depo okunabildi mi, kopya var mı, asıl kaydın metni, ayna, şimdiki firma.
//   "bilinmiyor" — depo okunamadı: hiçbir şeye dokunulmaz, kopya görünmez.
//   "yok"        — kopya yok (kalan etiketler korunacak bir şey taşımaz, temizlenebilir).
//   "sahipsiz"   — kopya var, iki kayıt da yok (eski sürümden): içerik kapalı; yalnız açık kurtarma işlemi.
//   "celiski"    — kayıtlar uyuşmuyor ya da bozuk: GÖSTERME, GÖNDERME, SİLME.
//   "sahipli"    — asıl kayıt geçerli ve ayna ya aynı ya eksik (eksik ayna asıl kayıttan yeniden yazılır — seçim: aynanın yokluğu bir
//                  karşı iddia değildir; asıl kayıt kopyayla aynı işlemde yazıldığı için kopyanın sahipliğine bağlı tek kanıttır).
function kurtarmaSiniflandir({ okunamadi = false, kopyaVar = false, depoMetni = null, ayna = null, firma } = {}) {
  if (okunamadi) return { sinif: "bilinmiyor", neden: "cihaz deposu okunamadı" };
  if (!kopyaVar) return { sinif: "yok" };
  let d = null;
  if (depoMetni !== null && depoMetni !== undefined) {
    try { d = JSON.parse(depoMetni); } catch (e) { return { sinif: "celiski", neden: "kopyayla birlikte yazılan kayıt okunamıyor" }; }
    if (!d || typeof d !== "object" || !d.kullanici || !d.firma) return { sinif: "celiski", neden: "kopyayla birlikte yazılan kayıt eksik" };
  }
  if (!d && !ayna) return { sinif: "sahipsiz" };
  if (!d) return { sinif: "celiski", neden: "etikette sahip var ama kopyayla birlikte yazılan kayıt yok" };
  if (d.firma !== firma) return { sinif: "celiski", neden: "kayıt başka bir firmaya ait" };
  if (ayna && !_kurtarmaKayitlariAyni(d, ayna)) return { sinif: "celiski", neden: "etiket ile kopyayla birlikte yazılan kayıt farklı" };
  return { sinif: "sahipli", durum: d, aynaEksik: !ayna };
}
// Köprünün tek işlem yazması; eski köprüde / sınama sahtesinde yoksa ardışık (o durumda bölünmez DEĞİL — köprü 1.744.929'da var).
async function _kurtarmaDepoToplu(yaz, sil) {
  const st = window.storage;
  if (st && typeof st.topluYaz === "function") return st.topluYaz(yaz, sil);
  for (const [a, v] of Object.entries(yaz)) await st.set(a, v, true);
  for (const a of sil) await st.delete(a, true);
  return { ok: true };
}
async function kurtarmaDurumunuDenetle() {
  let s;
  try {
    const st = window.storage;
    let kopyaVar, depoMetni = null;
    if (st && typeof st.topluOku === "function") {
      const r = await st.topluOku({ deger: [KURTARMA_DURUM_DEPO], varlik: [KURTARMA_ANAHTARI] });
      kopyaVar = !!r.varlik[KURTARMA_ANAHTARI]; depoMetni = r.deger[KURTARMA_DURUM_DEPO];
    } else {
      // Toplu okuma yok: `list` kayıt yokken hata vermez (get'in "bulunamadı" hatası "depo okunamadı"dan ayrılamaz).
      const r = await st.list("", true);
      const k = (r && r.keys) || [];
      kopyaVar = k.includes(KURTARMA_ANAHTARI);
      if (k.includes(KURTARMA_DURUM_DEPO)) depoMetni = (await st.get(KURTARMA_DURUM_DEPO, true)).value;
    }
    s = kurtarmaSiniflandir({ kopyaVar, depoMetni, ayna: kurtarmaDurumOku(), firma: _yerelFirma() });
  } catch (e) { s = kurtarmaSiniflandir({ okunamadi: true }); }
  if (s.sinif === "sahipli" && s.aynaEksik) _kurtarmaAynaYaz(s.durum);
  _kurtarmaDenetim = s;
  return s;
}
// Eski adlar (093 / 100 / sınamalar): onarım = denetim.
async function kurtarmaDurumunuOnar() { return kurtarmaDurumunuDenetle(); }
async function kurtarmaKopyasiVarMi() { return (await kurtarmaDurumunuDenetle()).sinif !== "yok"; }
// Geri yüklemenin başında: kopya + asıl kayıt TEK işlemde; ardından ayna. Hata yukarı çıkar (çağıran geri yüklemeyi durdurur).
async function kurtarmaKopyasiniYaz(metin, durum) {
  await _kurtarmaDepoToplu({ [KURTARMA_ANAHTARI]: metin, [KURTARMA_DURUM_DEPO]: JSON.stringify(durum) }, []);
  _kurtarmaAynaYaz(durum);
  _kurtarmaDenetim = { sinif: "sahipli", durum };
}
// Aşama güncellemesi: ÖNCE asıl kayıt, SONRA ayna. Asıl kayıt yazılamazsa ayna da yazılmaz (iki kayıt eski hâlde tutarlı kalır; "islemde"
// kalan durum açılışta "belirsiz"e döner). Arada sayfa kapanırsa iki kayıt farklı kalır → çelişki → güvenli taraf (gizli, silinmez).
async function kurtarmaDurumGuncelle(durum) {
  try { await _kurtarmaDepoToplu({ [KURTARMA_DURUM_DEPO]: JSON.stringify(durum) }, []); } catch (e) { return false; }
  _kurtarmaAynaYaz(durum);
  _kurtarmaDenetim = { sinif: "sahipli", durum };
  return true;
}
// 1.744.928 çağrı adı (093): yalnız aşama güncellemesi için; null → silme DEĞİL (silme yalnız `kurtarmaKopyasiniKapat`).
function kurtarmaDurumYaz(d) { if (d) return kurtarmaDurumGuncelle(d); return Promise.resolve(false); }
async function _kurtarmaKopyasiniSil() {
  await _kurtarmaDepoToplu({}, [KURTARMA_ANAHTARI, KURTARMA_DURUM_DEPO]);
  _kurtarmaAynaYaz(null);
  _kurtarmaDenetim = { sinif: "yok" };
}
// Panel listesi / geri yükleme: YALNIZ son denetim "sahipli" ve oturumdaki kişi sahibi ise. Sahipsiz, çelişkili, okunamayan → kimseye.
function kurtarmaKopyasiGorunurMu(simdiki) {
  const s = _kurtarmaDenetim;
  return !!(s && s.sinif === "sahipli" && s.durum && s.durum.kullanici === simdiki);
}
// Açılışta: "islemde" kalmış durum → sayfa işlem sırasında kapanmış demektir → "belirsiz". Yalnız kayıtlar tutarlıysa.
async function kurtarmaAcilisDuzelt() {
  const s = await kurtarmaDurumunuDenetle();
  if (s.sinif === "sahipli" && s.durum.asama === "islemde") await kurtarmaDurumGuncelle({ ...s.durum, asama: "belirsiz", zaman: new Date().toISOString() });
}
// Oturumdaki kişinin kimliği (günlük yedek sahibiyle aynı kaynak): jetonun `sub`'ı, yoksa uygulama kullanıcısının kimliği.
function kurtarmaSahipKimligi(uygulamaKullanicisi) {
  let k = "";
  try { k = stk2OturumKullanicisi() || ""; } catch (e) { k = ""; }
  return k || (uygulamaKullanicisi ? "uygulama:" + uygulamaKullanicisi : "oturumsuz");
}
// SAF KARAR (birim-kurtarma-kopyasi): SAHİPLİ (tutarlı) kopya için ne yapılır? Sahipsiz / çelişkili kopyaya bu karar uygulanmaz.
//   "yok"   — kopya yok;
//   "sil"   — işlem sonuçlandı ve kopya indirildi → sessizce silinebilir (güvencede, işi bitti);
//   "sor"   — sahibi oturumda ve soru sorulabilir → güvenceye al / onayla, sonra sil;
//   "sakla" — soru sorulamıyor, oturumdaki kişi sahibi değil ya da sahip bilinmiyor → cihazda kalır, kapalı.
function kurtarmaKarari(durum, kopyaVar, { simdiki, etkilesimli = false } = {}) {
  if (!kopyaVar) return "yok";
  if (!durum || !durum.kullanici) return "sakla";   // 1.744.929: Yönetici olmak sahipsiz kopyayı açmaz / sordurmaz
  if (durum.asama === "sonuclandi" && durum.indirildi === true) return "sil";
  return durum.kullanici === simdiki && etkilesimli ? "sor" : "sakla";
}
async function _metinOzeti(metin) {
  try {
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(metin));
    return Array.from(new Uint8Array(h)).slice(0, 6).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) { return "—"; }
}
// Kopyayı dosya olarak indirtir ve kullanıcıya kaydettiğini DOĞRULATIR. Dönen: { dosya, ozet } | null (doğrulanmadı).
// SINIR: tarayıcı dosyanın diske yazıldığını sayfaya bildirmez — doğrulama kullanıcının açık onayıdır; dosya adı, boyut ve içerik
// özeti (SHA-256'nın ilk 12 hanesi) gösterilir ki kullanıcı kaydettiği dosyayı tanıyabilsin.
async function kurtarmaKopyasiniIndirVeDogrulat(metin, sebep) {
  const zaman = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const dosya = `atolye-kurtarma-${zaman}.json`;
  const ozet = await _metinOzeti(metin);
  try {
    const url = URL.createObjectURL(new Blob([metin], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = dosya;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { /* */ } }, 60000);
  } catch (e) { return null; }
  const boyut = typeof boyutMetni === "function" ? boyutMetni(new Blob([metin]).size) : `${metin.length} karakter`;
  const tamam = typeof window.confirm === "function" && window.confirm(
    `${sebep}\n\nKurtarma kopyası indirildi:\n  ${dosya}\n  ${boyut} · özet ${ozet}\n\n` +
    "Dosyanın bilgisayarınıza KAYDEDİLDİĞİNİ doğrulayın. Bu dosya tam veri (fiyatlar dahil) içerir; güvenli saklanması sizin " +
    "sorumluluğunuzdadır — uygulama onu silemez.\n\nKaydedilmediyse İPTAL'e basın: işlem durdurulur, hiçbir şey değişmez.");
  return tamam ? { dosya, ozet } : null;
}
// Çıkış / kullanıcı / firma değişimi. Dönen: true → devam edilebilir; false → (etkileşimli) kullanıcı güvenceye almadı, akış durmalı.
//   etkilesimli=false (otomatik çıkış, açılış, firma değişimi yenilemesi): "sor" yerine "sakla" — hiçbir zaman sessizce silmez.
async function kurtarmaKopyasiniKapat({ simdiki, etkilesimli = false } = {}) {
  const s = await kurtarmaDurumunuDenetle();
  if (s.sinif === "yok") {
    // Kopya yok: kalan etiketler korunacak bir şey taşımaz.
    if (kurtarmaDurumOku()) _kurtarmaAynaYaz(null);
    try { await _kurtarmaDepoToplu({}, [KURTARMA_DURUM_DEPO]); } catch (e) { /* kalırsa zararsız: kopya yokken "yok" sayılır */ }
    return true;
  }
  // Depo okunamadı / kayıtlar çelişiyor / sahip bilinmiyor → HİÇBİR ŞEYE DOKUNULMAZ (gösterme, gönderme, silme); çıkış durmaz.
  if (s.sinif !== "sahipli") return true;
  const durum = s.durum;
  const karar = kurtarmaKarari(durum, true, { simdiki, etkilesimli });
  if (karar === "sakla") return true;
  if (karar === "sor") {
    let guvende = durum.indirildi === true ? { dosya: durum.dosya, ozet: durum.ozet } : null;
    if (!guvende) {
      let metin = "";
      try { metin = (await window.storage.get(KURTARMA_ANAHTARI, true)).value; } catch (e) { return false; }
      guvende = await kurtarmaKopyasiniIndirVeDogrulat(metin,
        "Cihazda, önceki bir geri yüklemeden kalan ve henüz indirilmemiş bir kurtarma kopyası var. Ortak cihazda bırakılmaması için önce indirilecek, sonra cihazdan silinecek.");
      if (!guvende) return false;
    } else if (!(typeof window.confirm === "function" && window.confirm(
      `Son geri yüklemenin sonucu ${durum.asama === "sonuclandi" ? "tamamlandı" : "BELİRSİZ"}. Kurtarma kopyası "${durum.dosya}" (özet ${durum.ozet}) olarak indirilmişti.\n\n` +
      "Ortak cihazda düz metin bırakmamak için cihazdaki kopya silinsin mi?\n\nİPTAL: kopya ve oturum yerinde kalır, çıkış yapılmaz."))) return false;
  }
  // Kopya + asıl kayıt TEK işlemde silinir (ya ikisi ya hiçbiri). En çok 3 sn beklenir; silinemediyse kayıtlar yerinde → kopya sahibine
  // gizli kalır; etkileşimli yolda false (çıkış durur, kullanıcıya söylenir), sessiz yolda ("sil") akış sürer.
  const silindi = await Promise.race([_kurtarmaKopyasiniSil().then(() => true, () => false), new Promise((r) => setTimeout(() => r(false), 3000))]);
  if (!silindi) return karar === "sil";
  return true;
}
// SAHİPSİZ KOPYA — AÇIK KURTARMA İŞLEMİNİN SAF DOĞRULAMASI (1.744.929; birim + 093 `sahipsizKurtarmaIslemi`). Etkileşim (uyarı, firma
// yazdırma, gerekçe) 093'te; burada yalnız karar. Dönen: { ok: true, y } | { ok: false, neden }.
//   · Yalnız Yönetici; yalnız son denetim "sahipsiz" ise (çelişkili / okunamayan kopya bu yolla da AÇILMAZ).
//   · Kaynak: kopya bu firmanın kendi cihaz deposunda (köprü firma başına ayrı veritabanı) ve geçerli bir yedek (stok listesi var);
//     kopya firma bilgisi taşıyorsa (1.744.929 sonrası) şimdiki firmayla aynı olmalı. Eski kopyada firma bilgisi yoktur — o zaman
//     yalnız depo ayrımına ve kullanıcının açık firma onayına dayanılır (SINIR, belgede).
//   · Firma doğrulaması: kullanıcı firma deposu kimliğini aynen yazar. Gerekçe: en az 15 karakter.
function sahipsizKurtarmaDogrula({ denetim, yoneticiMi, kopyaMetni, firma, yazilanFirma, gerekce } = {}) {
  if (!yoneticiMi) return { ok: false, neden: "Sahibi bilinmeyen kurtarma kopyası yalnız Yönetici'nin açık kurtarma işlemiyle açılabilir." };
  if (!denetim || denetim.sinif !== "sahipsiz") {
    return { ok: false, neden: denetim && denetim.sinif === "celiski" ? `Kurtarma kopyasının kayıtları çelişiyor (${denetim.neden}); güvenlik için açılmadı, silinmedi.`
      : denetim && denetim.sinif === "bilinmiyor" ? "Cihaz deposu okunamadı; kopya açılmadı." : "Cihazda sahibi bilinmeyen bir kurtarma kopyası yok." };
  }
  let y;
  try { y = JSON.parse(kopyaMetni); } catch (e) { return { ok: false, neden: "Kopya okunamadı (bozuk)." }; }
  if (!y || !Array.isArray(y.stok)) return { ok: false, neden: "Kopya geçerli bir Atölye ERP yedeği değil." };
  if (y.firma && y.firma !== firma) return { ok: false, neden: "Kopya başka bir firmaya ait; açılmadı." };
  if (String(yazilanFirma || "").trim() !== String(firma)) return { ok: false, neden: "Firma doğrulaması tutmadı; açılmadı." };
  if (String(gerekce || "").trim().length < 15) return { ok: false, neden: "Gerekçe en az 15 karakter olmalı; açılmadı." };
  return { ok: true, y };
}
