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
//      olmayan) ad alanlarını `yeniKayitAdlari` ile düzeltir — kaydet'e doğrudan basılsa da. v1.744.85: YALNIZ kullanıcının yazdığı adlar
//      (girdi kaydı, aşağıda); uygulamanın otomatik kurduğu adlar değişmez. Var olan kayıtlar değişmez (adını elle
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

// YALNIZ KULLANICININ YAZDIĞI AD (v1.744.85 — kullanıcı kararı: "Uygulamanın otomatik oluşturduğu kart adları değişmesin").
// 1.744.81'de kayıt geçidi Tanımlar / Muhasebe'ye giren HER yeni öğenin adını düzeltiyordu: uygulamanın kendi açtığı kartlar da
// ("Kesim işçiliği" → "Kesim İşçiliği", "Satış gelirleri" → "Satış Gelirleri"). Eski kurulumlarla yenilerin adı ayrışıyor, adla arayan
// sınamalar düşüyordu (kesimhane HATALI, 4 senaryo FARKLI). Kaynağı tek tek işaretlemek kırılgan (otomatik ad üreten 10+ yer var, yenisi
// eklenince unutulur); bunun yerine GİRDİ KAYDI: kullanıcının bir giriş kutusuna (input / textarea) yazdığı ya da `kullaniciAdSor`la
// (window.prompt) verdiği değerler tutulur; geçit yeni kaydın adını YALNIZ o değerlerden biriyse düzeltir. Uygulamanın kurduğu ad hiçbir
// kutuya yazılmadığı için dokunulmaz ("SAYA" yazılınca açılan "SAYA işçiliği" kartı da). Kayıt bellekte, yalnız bu sekmede; son 3000 değer.
const KULLANICI_AD_GIRDILERI = new Set();
const KULLANICI_AD_GIRDI_SINIRI = 3000;
function adGirdiAnahtari(v) { return String(v == null ? "" : v).trim().replace(/\s+/g, " "); }
function kullaniciAdGirdisiKaydet(v) {
  const k = adGirdiAnahtari(v);
  if (!k) return;
  KULLANICI_AD_GIRDILERI.delete(k);
  KULLANICI_AD_GIRDILERI.add(k);
  if (KULLANICI_AD_GIRDILERI.size > KULLANICI_AD_GIRDI_SINIRI) KULLANICI_AD_GIRDILERI.delete(KULLANICI_AD_GIRDILERI.values().next().value);
}
function kullaniciAdGirdisiMi(v) { return KULLANICI_AD_GIRDILERI.has(adGirdiAnahtari(v)); }
// Ad soran prompt pencereleri bunu kullanır: dönen değer kullanıcı girdisi sayılır.
function kullaniciAdSor(mesaj, varsayilan) {
  const c = window.prompt(mesaj, varsayilan);
  if (c != null) kullaniciAdGirdisiKaydet(c);
  return c;
}

// Kaydetme geçidi: `sonraki` listedeki YENİ kayıtların (`onceki`de kimliği yok) `alanlar`ı düzeltilir. Değişiklik yoksa aynı dizi döner.
// `secenek.yalnizGirilen(deger)` verilirse yalnız true dönen değerler düzeltilir (uygulamada `kullaniciAdGirdisiMi`; verilmezse hepsi —
// birim testleri ve saf kullanım).
function yeniKayitAdlari(onceki, sonraki, alanlar, ekKisaltmalar, secenek) {
  const yalnizGirilen = secenek && typeof secenek.yalnizGirilen === "function" ? secenek.yalnizGirilen : null;
  if (!Array.isArray(sonraki)) return sonraki;
  const eski = new Set((Array.isArray(onceki) ? onceki : []).map((x) => x && x.id).filter(Boolean));
  let degisti = false;
  const yeni = sonraki.map((x) => {
    if (!x || !x.id || eski.has(x.id)) return x;
    let y = x;
    alanlar.forEach((a) => {
      if (typeof y[a] !== "string") return;
      if (yalnizGirilen && !yalnizGirilen(y[a])) return;   // uygulamanın kurduğu ad: dokunulmaz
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
  // GİRDİ KAYDI (v1.744.85): kullanıcının yazdığı her metin kutusu değeri (yazarken her hâli; tam değer de dahil). Parola kutusu alınmaz.
  const girdi = (e) => {
    const el = e.target;
    if (!el || !(el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(password|number|date|time|checkbox|radio|color|file|range|hidden)$/i.test(el.type || "")))) return;
    kullaniciAdGirdisiKaydet(el.value);
  };
  document.addEventListener("focusout", dinle, true);
  document.addEventListener("input", girdi, true);
  return () => { document.removeEventListener("focusout", dinle, true); document.removeEventListener("input", girdi, true); };
}
