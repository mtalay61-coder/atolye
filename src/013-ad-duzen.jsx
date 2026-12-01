// =============================================================================================================
// YENİ KAYITLARDA AD DÜZENİ (v1.744.80) — "DİAMOND" → "Diamond", "DENEME HAMMADDE" → "Deneme Hammadde"
// =============================================================================================================
// Kullanıcı (30 Kasım): "Yeni kayıtların ad alanlarını kaydetmeden önce otomatik düzenle … Her kelimenin ilk harfi büyük, kalanı küçük
// olsun; Türkçe İ/i ve I/ı kurallarına uyulsun. Kullanıcı alanı terk ettiğinde düzeltilmiş hâli görsün; kaydetmeye doğrudan bassa da kural
// uygulansın. Kod, barkod, stok numarası, e-posta, URL, parola ve belirlenen kısaltmalar değişmesin. Mevcut kayıtlar topluca
// değiştirilmesin." Kararlar: BÜTÜN yeni ad alanları; kısaltma listesi sabit + Tanımlar'dan eklenebilir (`tanimlar.adKisaltmalari`).
//
// İKİ NOKTA:
//   1. ALANI TERK ETME: `data-ad-alani` işaretli kutu terk edilince (focusout) değer düzeltilir ve React'e bildirilir (`adAlaniDinleyicisi`,
//      100'de bir kez kurulur). İşaret yeni kayıt formlarının ad kutularında.
//   2. KAYDETME GEÇİDİ: tabloların kayıt işlevleri (`saveStok`, `saveCariler`, `saveTanimlar`…) YENİ kayıtların (önceki listede kimliği
//      olmayan) ad alanlarını `yeniKayitAdlari` ile düzeltir — kaydet'e doğrudan basılsa da. v1.744.87: YALNIZ kaynağı "kullanici"
//      olan kayıtlar (KAYIT KAYNAĞI, aşağıda); ad zaten oluşturma anında `kullaniciKaydi` ile düzelir, geçit ikinci savunmadır. Var olan kayıtlar değişmez (adını elle
//      büyük harfle düzelten kullanıcının kaydı ezilmez); toplu dönüştürme YOK.
//
// KELİME KURALI: boşlukla ayrılan her parça; parça içinde "-", "/", "(" sonrası da kelime başıdır, kesme işaretinden (') sonrası DEĞİLDİR
// (Ali'nin). Dokunulmayan parçalar: RAKAM içeren (27001, MT268, 4MM, 15MM), "@" ya da "://" / "www." içeren (e-posta, adres), kısaltma
// listesinde olan (noktalı biçimler dahil: A.Ş.). Türkçe: büyük → küçük `tr-TR` (I → ı, İ → i), ilk harf büyük `tr-TR` (i → İ, ı → I).
const VARSAYILAN_AD_KISALTMALARI = ["LTD", "ŞTİ", "A.Ş.", "AŞ", "SAN", "TİC", "PVC", "EVA", "TPU", "PU", "MM", "CM", "KG", "TL", "USD", "EUR", "KDV", "XS", "XL", "XXL", "XXXL"];

function adKisaltmaKumesi(ek) {
  const s = new Set();
  [...VARSAYILAN_AD_KISALTMALARI, ...((Array.isArray(ek) ? ek : []))].forEach((k) => {
    const t = String(k || "").trim();
    if (t) s.add(t.toLocaleUpperCase("tr-TR"));
  });
  return s;
}

function adParcaDuzenle(parca, kisaltmalar) {
  if (!parca) return parca;
  if (/\d/.test(parca) || /@|:\/\/|^www\./i.test(parca)) return parca;
  // Kısaltma: noktalama dışında harfleri listeyle karşılaştır ("(PVC)" → PVC, "A.Ş.," → A.Ş.).
  const cekirdek = parca.replace(/^[("'«“]+|[)"'»”,;:!?]+$/g, "");
  // Sonda nokta: "LTD." da "A.Ş." da kısaltmadır — noktalı ve noktasız biçim ayrı ayrı denenir.
  const buyuk = cekirdek.toLocaleUpperCase("tr-TR");
  if (cekirdek && (kisaltmalar.has(buyuk) || kisaltmalar.has(buyuk.replace(/\.+$/, "")))) return parca;
  const kucuk = parca.toLocaleLowerCase("tr-TR");
  // Kelime başları: ilk harf ve "-", "/", "(" sonrası (kesme işaretinden sonrası değil).
  let sonuc = "", bas = true;
  for (const h of kucuk) {
    if (bas && /\p{L}/u.test(h)) { sonuc += h.toLocaleUpperCase("tr-TR"); bas = false; continue; }
    sonuc += h;
    if (h === "-" || h === "/" || h === "(") bas = true;
  }
  return sonuc;
}

// Ad düzenle: baş / son boşluk ve çoklu boşluk sadeleşir; boş değer olduğu gibi döner.
function adDuzenle(metin, ekKisaltmalar) {
  if (metin == null) return metin;
  const s = String(metin);
  if (!s.trim()) return s;
  const k = adKisaltmaKumesi(ekKisaltmalar);
  return s.trim().split(/\s+/).map((p) => adParcaDuzenle(p, k)).join(" ");
}

// KAYIT KAYNAĞI (v1.744.87 — kullanıcı: "Ad düzenini bellekte tutulan metin eşleşmesine bağlama. Kullanıcının oluşturduğu kayıt ile
// sistemin oluşturduğu kaydı açıkça ayır. Kullanıcı kaydı, sayfa yenilense veya başka kayıt yolundan gönderilse de kaydetme anında
// düzenlensin. Sistem adları korunsun.")
// 1.744.85 kullanıcının yazdığı metinleri bellekte tutup adla eşleştiriyordu: sekmeye özgü, yenilemede kayboluyor, metin eşleşmesine dayanıyor.
// Artık kaynak KAYDIN ÜSTÜNDE ve kalıcı: `kayitKaynagi: "kullanici" | "sistem"` (bulutta ürün / cari `ek` içinde, Tanımlar / Muhasebe jsonb'de).
//   • `kullaniciKaydi(kayit, alanlar)`: kullanıcının bir formda / ad sorusunda oluşturduğu kayıt. Ad alanları OLUŞTURMA ANINDA düzeltilir
//     ve kaynak "kullanici" yazılır — kayıt hangi yoldan kaydedilirse kaydedilsin (geçitli ya da geçitsiz yazma, bekleyen kayıt defteri,
//     sayfa yenilenmeden önce ya da sonra) adı zaten düzeltilmiş gider.
//   • `sistemKaydi(kayit)`: uygulamanın kendiliğinden açtığı kayıt ("Kesim işçiliği", "Satış gelirleri"); adına dokunulmaz.
//   • Kayıt geçidi (aşağıda) YENİ kayıtlardan yalnız "kullanici" kaynaklıları yeniden düzeltir (kayıt oluşturulduktan sonra adı değişmişse).
//     Kaynağı OLMAYAN yeni kayıt (gözden kaçmış bir yol, içe aktarma) düzeltilmez: en kötü sonuç bir adın düzeltilmemesidir; sistem adı bozulmaz.
//     Bu yüzden kaynak SİSTEMDE değil KULLANICIDA işaretlenir (otomatik ad üreten 10+ yer var; kullanıcı formları listelidir —
//     stok-v2/AD-DUZENI-KAPSAM.md).
// Kısaltma listesi (Tanımlar `adKisaltmalari`) oluşturma anında `adKisaltmaOkuyucu`dan okunur (100 kurar).
const KAYIT_KAYNAGI_KULLANICI = "kullanici";
const KAYIT_KAYNAGI_SISTEM = "sistem";
let adKisaltmaOkuyucu = () => [];
function adKisaltmaOkuyucuAyarla(fn) { adKisaltmaOkuyucu = typeof fn === "function" ? fn : () => []; }
function kullaniciKaydi(kayit, alanlar = ["ad"], ekKisaltmalar) {
  if (!kayit || typeof kayit !== "object") return kayit;
  const ek = ekKisaltmalar !== undefined ? ekKisaltmalar : (() => { try { return adKisaltmaOkuyucu(); } catch (e) { return []; } })();
  const y = { ...kayit, kayitKaynagi: KAYIT_KAYNAGI_KULLANICI };
  alanlar.forEach((a) => { if (typeof y[a] === "string") y[a] = adDuzenle(y[a], ek); });
  return y;
}
function sistemKaydi(kayit) {
  return kayit && typeof kayit === "object" ? { ...kayit, kayitKaynagi: KAYIT_KAYNAGI_SISTEM } : kayit;
}

// Kaydetme geçidi: `sonraki` listedeki YENİ kayıtların (`onceki`de kimliği yok) `alanlar`ı düzeltilir. Değişiklik yoksa aynı dizi döner.
// `secenek.yalnizKullanici` (uygulamadaki bütün geçitler): yalnız `kayitKaynagi: "kullanici"` olan yeni kayıt düzeltilir; "sistem" ya da
// kaynaksız kayda dokunulmaz. Seçenek verilmezse (saf kullanım, birim testleri) her yeni kayıt.
function yeniKayitAdlari(onceki, sonraki, alanlar, ekKisaltmalar, secenek) {
  const yalnizKullanici = !!(secenek && secenek.yalnizKullanici);
  if (!Array.isArray(sonraki)) return sonraki;
  const eski = new Set((Array.isArray(onceki) ? onceki : []).map((x) => x && x.id).filter(Boolean));
  let degisti = false;
  const yeni = sonraki.map((x) => {
    if (!x || !x.id || eski.has(x.id)) return x;
    if (yalnizKullanici && x.kayitKaynagi !== KAYIT_KAYNAGI_KULLANICI) return x;   // sistem ya da kaynaksız: dokunulmaz
    let y = x;
    alanlar.forEach((a) => {
      if (typeof y[a] !== "string") return;
      const d = adDuzenle(y[a], ekKisaltmalar);
      if (d !== y[a]) { y = y === x ? { ...x } : y; y[a] = d; }
    });
    if (y !== x) degisti = true;
    return y;
  });
  return degisti ? yeni : sonraki;
}

// BAĞLAÇLAR (v1.744.85, kullanıcı kararı): "ve", "ile" de her kelime gibi büyük başlar ("Ve", "İle") — ayrı istisna yok.

// Ölçü (beden / boyut) adları KOD niteliğindedir (36, XL, 4 MM, JUT): Tanımlar'ın `bedenler` listesi düzenlenmez.
const AD_DUZENI_DISI_TANIM_LISTELERI = ["bedenler"];
// Tanımlar: içindeki her liste (renkler, bedenler, prosesler, gider kartları, kullanıcılar, fiyat grupları…) — öğesi `id` + `ad`
// taşıyan her dizide yeni öğelerin `ad`ı düzeltilir. Adı kimlik / kod olan listeler (`adKisaltmalari` gibi düz metin dizileri) dokunulmaz.
function yeniTanimAdlari(onceki, sonraki, secenek) {
  if (!sonraki || typeof sonraki !== "object") return sonraki;
  const ek = sonraki.adKisaltmalari;
  let degisti = false;
  const yeni = { ...sonraki };
  Object.keys(sonraki).forEach((anahtar) => {
    const liste = sonraki[anahtar];
    if (AD_DUZENI_DISI_TANIM_LISTELERI.includes(anahtar)) return;
    if (!Array.isArray(liste) || !liste.some((x) => x && typeof x === "object" && x.id && typeof x.ad === "string")) return;
    const d = yeniKayitAdlari(onceki && onceki[anahtar], liste, ["ad"], ek, secenek);
    if (d !== liste) { yeni[anahtar] = d; degisti = true; }
  });
  return degisti ? yeni : sonraki;
}

// ALANI TERK ETME: `data-ad-alani` işaretli kutu terk edilince değer düzeltilir. Kontrollü React kutusunda değer doğrudan yazılırsa
// React durumu eski kalır: yerel değer ayarlayıcıyla yazılıp "input" olayı tetiklenir (onChange çalışır, form durumu da düzelir).
// Kısaltma listesi `kisaltmaOku()` ile o anki Tanımlar'dan okunur.
function adAlaniDinleyicisi(kisaltmaOku) {
  const dinle = (e) => {
    const el = e.target;
    if (!el || el.tagName !== "INPUT" || !el.hasAttribute("data-ad-alani")) return;
    const d = adDuzenle(el.value, kisaltmaOku ? kisaltmaOku() : []);
    if (d === el.value) return;
    const ayarla = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    ayarla.call(el, d);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  document.addEventListener("focusout", dinle, true);
  return () => document.removeEventListener("focusout", dinle, true);
}
