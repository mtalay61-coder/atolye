// ================= FİYAT LİSTESİ (3 Ekim, v1.550.0) =================
//
// Kullanıcı: "Fiyat listesi yapmamız gerekli. Modellerin seçili fiyatları ile alakalı. Örnek Toptan TL
// fiyat seçip filtreleyince modellerin Toptan TL fiyatları çıkmalı, fiyat yoksa boş göstermeli ve aynı
// ekrandan girip düzeltilebilmeli ve kaydedilebilmeli. Bu ekranda farklı kaydet de olmalı. Örnek olarak
// Toptan TL %14 + yapıp o fiyatın üzerine yüzde 14 artırarak veya 10 TL indirim gibi seçeneklerle pratik
// şekilde başka fiyat grubu da oluşturalım."
//
// VERİ YENİ DEĞİL: fiyat grubu Tanımlar'da (`tanimlar.fiyatGruplari`: ad, tip, paraBirimi), ürünün o
// gruptaki fiyatı ürünün `fiyatKurallari`nda (`kapsam: "fiyatGrubu"`, `deger: grupId`). Fiş ve sipariş
// `fiyatBul` ile AYNI kuralı okuyor — bu ekran ayrı bir fiyat deposu açmıyor, var olanı toplu gösterip
// yazıyor. Böylece burada girilen fiyat, gruba atanmış cariye kesilen fişte kendiliğinden gelir.
// "Genel satış / Genel alış" da kaynak olarak seçilebilir (ürün kartındaki satisFiyati / alisFiyati).
//
// Her yazım ürünün `fiyatGecmisi`ne düşer (ürün kartındaki "Fiyat Değişiklik Geçmişi") — kim değiştirdi
// sorusu toplu işlemde de cevapsız kalmasın.

const FL_GENEL_SATIS = "__genelSatis";
const FL_GENEL_ALIS = "__genelAlis";
// MALİYET KAYNAĞI (v1.551.0): reçeteli üründe tam maliyet, reçetesizde (dışarıdan alınan) alış fiyatı — TL.
// SALT OKUNUR: maliyet ürün kartında hesaplanır; buradan yalnız üzerine kâr koyup "Farklı kaydet" ile satış
// fiyatı (grup ya da genel) üretilir.
const FL_MALIYET = "__maliyet";

// Seçilebilir kaynaklar: iki genel fiyat + Tanımlar'daki her fiyat grubu. Saf.
// KATALOG FİYATLARI BULUTTA (v1.590.0 — kullanıcı: "Buluta gitsin fiyatlar, herkes farklı fiyatlar görmesin; fiyat
// listesinden katalog fiyatı oluşturalım, 3 adet, onları girdiğimizde katalogda çıksın"). v1.584'te seçim cihazın yerel
// deposundaydı; artık `tanimlar.katalogFiyatKaynaklari` (kaynak anahtarları, en fazla 3; maliyet olamaz) ve Fiyat Listesi
// ekranından yönetiliyor. Liste boşsa katalog genel satış fiyatını gösterir (eski davranış).
const KATALOG_FIYAT_SAYISI = 3;
function katalogFiyatAnahtarlari(tanimlar) {
  const l = (tanimlar && Array.isArray(tanimlar.katalogFiyatKaynaklari)) ? tanimlar.katalogFiyatKaynaklari.filter((k) => k && k !== FL_MALIYET) : [];
  return l.length ? l.slice(0, KATALOG_FIYAT_SAYISI) : [FL_GENEL_SATIS];
}

function fiyatListesiKaynaklari(fiyatGruplari) {
  return [
    { key: FL_GENEL_SATIS, ad: "Genel satış fiyatı", tip: "Satış", genel: true, paraBirimi: null },
    { key: FL_GENEL_ALIS, ad: "Genel alış fiyatı", tip: "Alış", genel: true, paraBirimi: null },
    { key: FL_MALIYET, ad: "Maliyet (reçete / alış)", tip: "Maliyet", maliyet: true, genel: false, paraBirimi: "TRY" },
    ...(fiyatGruplari || []).map((g) => ({ key: g.id, grupId: g.id, ad: g.ad, tip: g.tip || "Satış", genel: false,
      paraBirimi: alisPbKodu({ alisParaBirimi: g.paraBirimi }) })),
  ];
}

// Grubun ürün üzerindeki kuralı: renk/beden kırılımı OLMAYAN grup kuralı (fiyatBul da onu okuyor).
function flGrupKurali(urun, kaynak) {
  return (urun.fiyatKurallari || []).find((k) => k.kapsam === "fiyatGrubu" && k.deger === kaynak.grupId
    && k.tip === kaynak.tip && !k.renk && !k.beden) || null;
}

// LİSTEDEKİ ÜRÜN RESMİ (v1.607.0 — kullanıcı: "Stok resmi değişti ama fiyat listesinde resim değişmedi"): kullanıcı
// yeni fotoğrafı RENK resmi olarak yükledi; liste kapak resmini öne alıyordu (eski fotoğraf), katalog ise ilk renk
// resmini. Kural artık katalogla (152 `katalogGorsel`) aynı: ilk renk resmi, yoksa kapak. Saf.
function fiyatListesiGorseli(urun) {
  const g = urunGorselleri(urun);
  if (!g) return "";
  return Object.values(g.renkResimleri || {}).find(Boolean) || g.kapakResmi || "";
}

// SON FİYAT DEĞİŞİKLİĞİ (v1.607.0 — kullanıcı: "fiyat listesine fiyat değiştirme tarihleri de yazsın"). Ürünün fiyat
// geçmişinden (`fiyatGecmisi`, her yazıcı bir satır bırakır) seçili kaynağa ait EN YENİ kaydın tarihi. Kaynak eşleşmesi:
// yeni kayıtlarda `grupId` (v1.607'den beri fiyat listesi yazıyor); eskilerde etiket metni — grup kaynağında grup adını
// içeren, genel kaynakta grup/renk/beden kuralı olmayan ve tipi tutan kayıt. Maliyetten yazılan kuralın `kaynakTarih`i de
// aday. Hiçbiri yoksa null (ekranda "—"): tarih uydurulmaz. Saf.
function fiyatSonDegisiklik(urun, kaynak, fiyatGruplari) {
  if (!urun || !kaynak || kaynak.maliyet) return null;
  const grupAdlari = (fiyatGruplari || []).map((g) => g.ad).filter(Boolean);
  const adaylar = [];
  (urun.fiyatGecmisi || []).forEach((l) => {
    if (!l || !l.tarih) return;
    if (l.tip && l.tip !== kaynak.tip) return;
    const e = String(l.etiket || "");
    let uyar;
    if (kaynak.grupId) uyar = l.grupId ? l.grupId === kaynak.grupId : e.includes(kaynak.ad);
    else uyar = !l.grupId && !/^Grup:|^Renk:|^Beden:|^Boy:| \/ /.test(e) && !grupAdlari.some((ad) => e.includes(ad));
    if (uyar) adaylar.push(l.tarih);
  });
  if (kaynak.grupId) {
    const k = flGrupKurali(urun, kaynak);
    if (k && k.kaynakTarih) adaylar.push(k.kaynakTarih);
  }
  if (!adaylar.length) return null;
  return adaylar.sort().reverse()[0];
}

// Ürünün seçili kaynaktaki fiyatı. Fiyat yoksa `fiyat: null` (ekranda BOŞ — 0 yazmak "bedava" sanılır).
// `ctx` yalnız maliyet kaynağında gerekir (urunMaliyetHesabi bağlamı: tumUrunler, kurlar, tanımlar…).
function urunKaynakFiyati(urun, kaynak, ctx) {
  if (!urun || !kaynak) return { fiyat: null, paraBirimi: "TRY" };
  if (kaynak.maliyet) {
    const hesap = urunMaliyetHesabi(urun, ctx || {});
    return { fiyat: hesap.tamTL, paraBirimi: "TRY", hesap };
  }
  // MALİ GİZLİLİK (7-0b-1): kaynağın tipi bu kullanıcıya gizliyse fiyat "yok" değil "gizli"dir — liste, katalog ve dışa aktarım
  // boş / 0 göstermez (036 `maliTipGizliMi`). Düzenleme de açılmaz: sunucu gizli tipi zaten reddeder (KR167).
  if (!kaynak.maliyet && kaynak.tip && maliTipGizliMi(urun, kaynak.tip)) return { fiyat: null, paraBirimi: "TRY", gizli: true };
  if (kaynak.genel) {
    const satis = kaynak.tip === "Satış";
    const f = parseFloat(satis ? urun.satisFiyati : urun.alisFiyati);
    return { fiyat: f > 0 ? f : null, paraBirimi: alisPbKodu({ alisParaBirimi: satis ? urun.satisParaBirimi : urun.alisParaBirimi }) };
  }
  const k = flGrupKurali(urun, kaynak);
  return {
    fiyat: k && k.fiyat > 0 ? k.fiyat : null,
    // Kural kendi birimini taşır; taşımıyorsa (eski kayıt) grubun birimi.
    paraBirimi: (k && k.paraBirimi) || kaynak.paraBirimi || "TRY",
  };
}

// BİRİM UYUMSUZLUĞU (v1.600.0 — kullanıcı: "VOOG özel fiyat TL idi, USD olarak değiştirdim ama para birimi değişmedi
// ve değiştirilemiyor"): her kural kendi birimini taşır (v1.575), grubun birimi Tanımlar'da değişince eski kurallar
// ₺ kalır ve ekranda grubun değil kuralın birimi görünür — doğru, çünkü 1349 ₺'yi sessizce 1349 $ yapmak yanlış olur.
// Bu yardımcı grubun biriminden farklı kayıtlı fiyatları bulur; ekran bunları şeritle gösterir ve iki seçenek sunar:
// birimi değiştir (rakam aynı) ya da kurla çevir. Genel ve maliyet kaynaklarında grup birimi yok. Saf.
function grupBirimUyumsuzlari(satirlar, kaynak) {
  if (!kaynak || kaynak.genel || kaynak.maliyet) return [];
  const hedef = kaynak.paraBirimi || "TRY";
  return (satirlar || []).filter((r) => r.kayitli > 0 && r.paraBirimi && r.paraBirimi !== hedef);
}

// TOPLU İŞLEM: yüzde ya da tutar, artış ya da indirim, isteğe bağlı yuvarlama adımı. Saf.
//   islem = { tur: "yuzde" | "tutar", yon: 1 | -1, deger, adim }  (adim: 0.01, 0.05, 0.5, 1, 5, 10)
// Sonuç 0 ya da eksiye düşerse null (o ürün yeni listede boş kalır, eksi fiyat yazılmaz).
function fiyatDonustur(fiyat, islem) {
  if (!(fiyat > 0)) return null;
  const d = parseFloat(islem && islem.deger);
  let y = fiyat;
  // `islem.marj` (v1.583.0): kaynak MALİYET iken "Kâr ekle %" kârı SATIŞ fiyatından alır (fiyat = maliyet ÷ (1 − %)).
  // Var olan fiyat listesine zam/indirim (yüzde) ise eskisi gibi fiyatın yüzdesi.
  if (d > 0) y = islem.tur === "tutar" ? fiyat + (islem.yon < 0 ? -d : d)
    : (islem.marj && islem.yon >= 0 ? (d < 100 ? fiyat / (1 - d / 100) : fiyat) : fiyat * (1 + (islem.yon < 0 ? -d : d) / 100));
  const adim = parseFloat(islem && islem.adim) > 0 ? parseFloat(islem.adim) : 0.01;
  y = Math.round(y / adim) * adim;
  y = Math.round(y * 100) / 100;   // kayan nokta artığı (0.1 + 0.2) temizlensin
  return y > 0 ? y : null;
}

// FİYATLARI KAYNAĞA YAZ. Saf: yeni ürün listesini ve değişen ürün sayısını döndürür.
//   fiyatlar: { urunId: sayı | null }  — null "fiyatı kaldır" demek (grupta kural silinir, genelde 0).
//   s: { zaman, kim, not, paraBirimleri: { urunId: pb } }  — pb verilmezse var olan kuralın birimi, yoksa grubun.
function fiyatListesiYaz(urunler, kaynak, fiyatlar, s = {}) {
  // Maliyet hesaplanan bir değer, yazılacak yeri yok (kart hesaplar).
  if (!kaynak || kaynak.maliyet) return { urunler, degisen: 0 };
  const zaman = s.zaman || new Date().toISOString();
  let degisen = 0;
  const sonuc = (urunler || []).map((u) => {
    if (!Object.prototype.hasOwnProperty.call(fiyatlar, u.id)) return u;
    const yeni = fiyatlar[u.id] > 0 ? Math.round(fiyatlar[u.id] * 100) / 100 : null;
    const eski = urunKaynakFiyati(u, kaynak);
    const pb = (s.paraBirimleri && s.paraBirimleri[u.id]) || null;
    if ((eski.fiyat || null) === yeni && (!pb || pb === eski.paraBirimi)) return u;
    degisen++;
    const log = { id: uid("flog"), tarih: zaman, tip: kaynak.tip, ...(kaynak.grupId ? { grupId: kaynak.grupId } : {}),
      etiket: `${kaynak.genel ? kaynak.ad : `Grup: ${kaynak.ad}`} (fiyat listesi${s.not ? ` · ${s.not}` : ""}${s.kim ? ` · ${s.kim}` : ""})`,
      eskiFiyat: eski.fiyat, yeniFiyat: yeni, eskiParaBirimi: eski.fiyat != null ? eski.paraBirimi : null,
      paraBirimi: pb || eski.paraBirimi };
    const gecmis = [log, ...(u.fiyatGecmisi || [])].slice(0, HAREKET_GECMIS_SINIRI);
    if (kaynak.genel) {
      const alan = kaynak.tip === "Satış" ? "satisFiyati" : "alisFiyati";
      const pbAlan = kaynak.tip === "Satış" ? "satisParaBirimi" : "alisParaBirimi";
      return { ...u, [alan]: yeni || 0, ...(pb ? { [pbAlan]: PARA_SEMBOLU[pb] || pb } : {}), fiyatGecmisi: gecmis };
    }
    const kurallar = u.fiyatKurallari || [];
    const mevcut = flGrupKurali(u, kaynak);
    let yeniKurallar;
    if (yeni == null) {
      yeniKurallar = kurallar.filter((k) => !mevcut || k.id !== mevcut.id);
    } else {
      const kural = { ...(mevcut || {}), id: mevcut ? mevcut.id : uid("fkural"), kapsam: "fiyatGrubu", deger: kaynak.grupId,
        tip: kaynak.tip, fiyat: yeni, paraBirimi: pb || (mevcut && mevcut.paraBirimi) || kaynak.paraBirimi || "TRY",
        etiket: kaynak.ad, renk: null, beden: null, kaynak: "fiyatListesi" };
      yeniKurallar = mevcut ? kurallar.map((k) => (k.id === mevcut.id ? kural : k)) : [...kurallar, kural];
    }
    return { ...u, fiyatKurallari: yeniKurallar, fiyatGecmisi: gecmis };
  });
  return { urunler: sonuc, degisen };
}

// FARKLI KAYDET İÇİN BİRİM ÇEVİRME: hedef grubun birimi satırın biriminden farklıysa kurla çevrilir;
// kur yoksa satır atlanır ve sayılır (yanlış birimde fiyat yazmaktansa boş bırakmak). Saf.
function fiyatlariHedefBirime(satirlar, hedefPb, kurlar) {
  const fiyatlar = {}; const paraBirimleri = {}; let cevrilemeyen = 0;
  (satirlar || []).forEach((r) => {
    if (!(r.fiyat > 0)) return;
    if (!hedefPb || r.paraBirimi === hedefPb) { fiyatlar[r.urunId] = r.fiyat; paraBirimleri[r.urunId] = r.paraBirimi; return; }
    const c = fiyatFiseCevir(r.fiyat, r.paraBirimi, hedefPb, kurlar || {});
    if (c.cevrilemedi || !(c.fiyat > 0)) { cevrilemeyen++; return; }
    fiyatlar[r.urunId] = Math.round(c.fiyat * 100) / 100; paraBirimleri[r.urunId] = hedefPb;
  });
  return { fiyatlar, paraBirimleri, cevrilemeyen };
}

// DIŞA AKTARMA TABLOSU (v1.554.0 — kullanıcı: "Fiyat listesini Excel'e aktarma ve yazdırma ekle"). Excel ve
// yazdırma AYNI tablodan: ekranda ne görünüyorsa (süzgeç, düzenlenmiş fiyat, toplu işlem önizlemesi) o.
// Özel kodlar her alan ayrı sütun — Excel'de süzülebilsin; yalnız listede dolu olan alanlar. Saf.
// `satirlar`: ekrandaki satırlar ({ urun, fiyat, paraBirimi, yeni, onay, hesap }).
function fiyatListesiTablosu(satirlar, { kaynak, ozelAlanlar, islemAktif } = {}) {
  const alanlar = ozelKodSecenekleri((satirlar || []).map((r) => r.urun), ozelAlanlar || []);
  const durumYazi = (r) => {
    if (!r.onay) return "";
    const tarih = r.onay.tarih ? new Date(r.onay.tarih).toLocaleDateString("tr-TR") : "";
    const d = r.onay.durum === "ok" ? `OK ${tarih}` : r.onay.durum === "eskidi" ? `Değişti (onay ${tarih})` : r.onay.durum === "gizli" ? `Onay ${tarih} (tutar ${GIZLI_HUCRE})` : "Onaylanmadı";
    return `${d}${r.hesap && r.hesap.eksikler.length ? ` · ${r.hesap.eksikler.length} eksik` : ""}`;
  };
  const basliklar = ["Stok no", "Model / ürün", "Kategori", ...alanlar.map((a) => a.ad),
    ...(kaynak && kaynak.maliyet ? ["Maliyet durumu"] : []), kaynak && kaynak.maliyet ? "Maliyet" : ((kaynak && kaynak.ad) || "Fiyat"), "P.B.",
    ...(islemAktif ? ["Yeni fiyat"] : [])];
  const govde = (satirlar || []).map((r) => {
    const kod = {};
    // Sütun AD'a göre (v1.580.0): aynı adlı alanlar tek sütun.
    ozelKodCiftleri(r.urun, ozelAlanlar || []).forEach((c) => { kod[ozelKodAdAnahtari(c.etiket)] = c.deger; });
    return [r.urun.stokNo != null ? String(r.urun.stokNo) : "", r.urun.ad || "", r.urun.kategori || "", ...alanlar.map((a) => kod[ozelKodAdAnahtari(a.ad)] || ""),
      ...(kaynak && kaynak.maliyet ? [durumYazi(r)] : []), r.gizli ? GIZLI_HUCRE : (r.fiyat > 0 ? r.fiyat : ""), r.gizli ? "" : (r.paraBirimi || ""),
      ...(islemAktif ? [r.gizli ? GIZLI_HUCRE : (r.yeni > 0 ? r.yeni : "")] : [])];
  });
  const resimler = (satirlar || []).map((r) => fiyatListesiGorseli(r.urun));
  return { basliklar, satirlar: govde, resimler };
}

function FiyatListesiModule({ stok, tanimlar, kurlar, cariler, kurGecmisi, onStokKaydet, onTanimlarKaydet, showToast, aktifKullanici }) {
  const kaynaklar = fiyatListesiKaynaklari(tanimlar.fiyatGruplari);
  const maliyetCtx = { tumUrunler: stok, tanimlarProsesler: tanimlar.prosesler || [], tanimlarAraProsesler: tanimlar.araProsesler || [],
    kurlar, cariler: cariler || [], kurGecmisi: kurGecmisi || [], aylikUretimHedefi: tanimlar.aylikUretimHedefi, genelGiderler: tanimlar.genelGiderler, tanimlar };
  // Maliyet kaynağında varsayılan: yalnız "Maliyet OK" olanlar — onaylanmamış maliyetin üstüne fiyat kurmayalım.
  const [yalnizOk, setYalnizOk] = useState(true);
  // Varsayılan: ilk SATIŞ fiyat grubu (kullanıcının örneği "Toptan TL"); grup yoksa genel satış.
  const [kaynakKey, setKaynakKey] = useState(() => ((tanimlar.fiyatGruplari || []).find((g) => (g.tip || "Satış") === "Satış") || {}).id || FL_GENEL_SATIS);
  const kaynak = kaynaklar.find((k) => k.key === kaynakKey) || kaynaklar[0];
  const [kategori, setKategori] = useState("Mamul");
  const [arama, setArama] = useState("");
  const [ozelSecim, setOzelSecim] = useState({});   // { alanId: değer }
  const [buyukResim, setBuyukResim] = useState(null);   // { src, ad }
  const [goster, setGoster] = useState("tumu");   // tumu | fiyatli | fiyatsiz
  // Düzenlemeler KAYNAK BAŞINA tutulur: kaynak değiştirince yazılanlar kaybolmasın, karışmasın da.
  const [duzenler, setDuzenler] = useState({});
  const kaynakDuzen = duzenler[kaynak.key] || {};
  const [islem, setIslem] = useState({ tur: "yuzde", yon: 1, deger: "", adim: "0.01" });
  const islemAktif = parseFloat(String(islem.deger).replace(",", ".")) > 0;
  const islemNorm = { ...islem, deger: parseFloat(String(islem.deger).replace(",", ".")) || 0, marj: !!kaynak.maliyet };
  const [farkli, setFarkli] = useState(null);   // null | { hedef: "yeni" | grupId, ad, paraBirimi }

  const kategoriler = ["Tümü", ...Array.from(new Set((stok || []).map((u) => u.kategori).filter(Boolean)))];
  const q = arama.trim().toLocaleLowerCase("tr-TR");
  // ÖZEL KOD SÜZGECİ (v1.553.0, 008): kategoriye uyan ürünlerde dolu olan her özel kod alanı bir seçim kutusu.
  // Arama kutusu da özel kod değerlerini tarar ("Sezon 2026" gibi).
  const ozelAlanlar = tanimlar.ozelKodAlanlari || [];
  const kategoridekiler = (stok || []).filter((u) => kategori === "Tümü" || u.kategori === kategori);
  const ozelSecenekler = ozelKodSecenekleri(kategoridekiler, ozelAlanlar);
  const satirlar = kategoridekiler
    .filter((u) => ozelKodSuzgeceUyar(u, ozelAlanlar, ozelSecim))
    .filter((u) => !q || [u.ad, u.stokNo, u.kod, u.modelKodu, ozelKodMetni(u, ozelAlanlar)].some((x) => String(x || "").toLocaleLowerCase("tr-TR").includes(q)))
    .map((u) => {
      const k = urunKaynakFiyati(u, kaynak, maliyetCtx);
      const yazi = !kaynak.maliyet && Object.prototype.hasOwnProperty.call(kaynakDuzen, u.id) ? kaynakDuzen[u.id] : null;
      const duzen = yazi == null ? null : (yazi.trim() === "" ? null : fiyatSayisi(yazi));
      const gecerli = yazi == null ? k.fiyat : (duzen > 0 ? duzen : null);
      return { urun: u, urunId: u.id, kayitli: k.fiyat, paraBirimi: k.paraBirimi, yazi, hesap: k.hesap || null, gizli: !!k.gizli,
        sonTarih: fiyatSonDegisiklik(u, kaynak, tanimlar.fiyatGruplari),
        onay: k.hesap ? maliyetOnayDurumu(u, k.hesap) : null, degisti: yazi != null && (gecerli || null) !== (k.fiyat || null),
        fiyat: gecerli, yeni: islemAktif ? fiyatDonustur(gecerli, islemNorm) : gecerli };
    })
    .filter((r) => goster === "tumu" || (goster === "fiyatli" ? r.fiyat > 0 : !(r.fiyat > 0)))
    .filter((r) => !kaynak.maliyet || !yalnizOk || (r.onay && r.onay.durum === "ok"))
    .sort((a, b) => String(a.urun.ad || "").localeCompare(String(b.urun.ad || ""), "tr"));
  // DEĞİŞENLER SÜZGEÇTEN BAĞIMSIZ (v1.639.0, denetim): yalnız ekranda görünen satırlar sayılıp kaydediliyor, ardından
  // `duzenTemizle` kaynağın BÜTÜN düzenlemelerini siliyordu — "A'yı değiştir, B'yi ara, B'yi değiştir, Kaydet" A'yı kaybediyordu.
  // Görünmeyen ürünün düzenlemesi de aynı hesapla sayılır ve kaydedilir.
  const degisenler = (() => {
    if (kaynak.maliyet) return [];
    const gorunen = new Map(satirlar.map((r) => [r.urunId, r]));
    const liste = [];
    Object.keys(kaynakDuzen).forEach((id) => {
      if (gorunen.has(id)) { const r = gorunen.get(id); if (r.degisti) liste.push(r); return; }
      const u = (stok || []).find((x) => x.id === id);
      if (!u) return;
      const k = urunKaynakFiyati(u, kaynak, maliyetCtx);
      const yazi = kaynakDuzen[id];
      const duzen = yazi == null ? null : (String(yazi).trim() === "" ? null : fiyatSayisi(yazi));
      const gecerli = yazi == null ? k.fiyat : (duzen > 0 ? duzen : null);
      if ((gecerli || null) !== (k.fiyat || null)) liste.push({ urun: u, urunId: id, kayitli: k.fiyat, paraBirimi: k.paraBirimi, yazi, fiyat: gecerli, degisti: true, gizli: true });
    });
    return liste;
  })();

  // ---- DIŞA AKTARMA (v1.554.0) ----
  const tabloBasligi = () => {
    const suzgec = [kategori !== "Tümü" ? kategori : "",
      ...ozelSecenekler.filter((a) => ozelSecim[a.id]).map((a) => `${a.ad}: ${ozelSecim[a.id]}`),
      arama.trim() ? `"${arama.trim()}"` : "", kaynak.maliyet && yalnizOk ? "yalnız Maliyet OK" : ""].filter(Boolean).join(" · ");
    return { ad: `Fiyat Listesi — ${kaynak.maliyet ? "Maliyet" : kaynak.ad}`, suzgec,
      not: islemAktif ? `Yeni fiyat: ${islemNorm.yon < 0 ? "−" : "+"}${islemNorm.tur === "yuzde" ? `%${islemNorm.deger}` : islemNorm.deger}` : "" };
  };
  const excelAktar = () => {
    const t = fiyatListesiTablosu(satirlar, { kaynak, ozelAlanlar, islemAktif });
    const b = tabloBasligi();
    const aoa = [[b.ad, new Date().toLocaleDateString("tr-TR")], ...(b.suzgec ? [[`Süzgeç: ${b.suzgec}`]] : []), ...(b.not ? [[b.not]] : []), [], t.basliklar, ...t.satirlar];
    if (typeof window !== "undefined") window.__sonFiyatListesiExcel = aoa;   // test okur (indirme ölçülemiyor)
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "Fiyat Listesi");
    XLSX.writeFile(wb, `${b.ad.replace(/[^\p{L}\p{N}_-]+/gu, "_")}-${bugunYerel()}.xlsx`);
  };
  const yazdir = () => {
    const t = fiyatListesiTablosu(satirlar, { kaynak, ozelAlanlar, islemAktif });
    const b = tabloBasligi();
    const firma = tanimlar.firmaBilgileri || {};
    const kac = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const fiyatSutunlari = new Set([t.basliklar.length - (islemAktif ? 3 : 2), ...(islemAktif ? [t.basliklar.length - 1] : [])]);
    const para = (v) => (typeof v === "number" ? v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v);
    const govde = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px">
        <div style="display:flex;gap:10px;align-items:center">
          ${firma.logo ? `<img src="${kac(firma.logo)}" style="width:44px;height:44px;object-fit:contain" />` : ""}
          <div><div style="font-size:18px;font-weight:700">${kac(firma.unvan || "")}</div>
          <div style="font-size:14px;font-weight:700">${kac(b.ad)}</div></div>
        </div>
        <div style="font-size:12px;text-align:right">${kac(new Date().toLocaleDateString("tr-TR"))}
          ${b.suzgec ? `<div>${kac(b.suzgec)}</div>` : ""}${b.not ? `<div>${kac(b.not)}</div>` : ""}</div>
      </div>
      <table data-fl-yazdir-tablo="1">
        <thead><tr><th></th>${t.basliklar.map((h, i) => `<th style="border-bottom:2px solid #333;${fiyatSutunlari.has(i) ? "text-align:right" : ""}">${kac(h)}</th>`).join("")}</tr></thead>
        <tbody>${t.satirlar.map((row, ri) => `<tr style="border-bottom:1px solid #ddd">
          <td style="width:44px">${t.resimler[ri] ? `<img src="${kac(t.resimler[ri])}" style="width:40px;height:40px;object-fit:cover;border-radius:4px" />` : ""}</td>
          ${row.map((v, i) => `<td style="${fiyatSutunlari.has(i) ? "text-align:right;font-weight:700" : ""}${i === 1 ? "font-weight:700" : ""}">${kac(para(v))}</td>`).join("")}
        </tr>`).join("")}</tbody>
      </table>
      <div style="font-size:10px;color:#777;margin-top:8px">${t.satirlar.length} ürün</div>`;
    if (typeof window !== "undefined") window.__sonFiyatListesiYazdir = govde;   // test okur
    htmlGovdesiniIndir(govde, `${b.ad} ${bugunYerel()}`);
  };
  const fiyatliSayi = satirlar.filter((r) => r.fiyat > 0).length;

  const yaz = (id, metin) => setDuzenler((d) => ({ ...d, [kaynak.key]: { ...(d[kaynak.key] || {}), [id]: metin } }));
  const duzenTemizle = () => setDuzenler((d) => ({ ...d, [kaynak.key]: {} }));
  const kim = (aktifKullanici && aktifKullanici.ad) || "";

  // KAYDET: yalnız elle değiştirilen satırlar, seçili kaynağa.
  const kaydet = () => {
    if (degisenler.length === 0) return;
    const fiyatlar = {};
    degisenler.forEach((r) => { fiyatlar[r.urunId] = r.fiyat; });
    const { urunler, degisen } = fiyatListesiYaz(stok, kaynak, fiyatlar, { kim });
    const soz = degisen ? onStokKaydet(urunler) : null;
    duzenTemizle();
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960; Farklı kaydet ile aynı kural).
    Promise.resolve(soz).then((r) => showToast(yazimSonucIletisi(r, `${degisen} ürünün "${kaynak.ad}" fiyatı kaydedildi`, `${degisen} ürünün "${kaynak.ad}" fiyatı`)),
      () => showToast(`"${kaynak.ad}" fiyatları SUNUCUYA KAYDEDİLMEDİ`));
  };

  // BİRİM EŞİTLE (v1.600.0): grubun biriminden farklı kayıtlı fiyatlar — rakam aynı kalsın (birim etiketi değişir)
  // ya da kurla çevrilsin. Kur yoksa o ürün atlanır ve sayılır. Yazma yine fiyatListesiYaz'dan geçer (fiyat geçmişi
  // satırı düşer: eski birim → yeni birim).
  const uyumsuz = grupBirimUyumsuzlari(satirlar, kaynak);
  const birimiEsitle = (kurla) => {
    if (!uyumsuz.length) return;
    const hedef = kaynak.paraBirimi || "TRY";
    let fiyatlar = {}, paraBirimleri = {}, cevrilemeyen = 0;
    if (kurla) {
      ({ fiyatlar, paraBirimleri, cevrilemeyen } = fiyatlariHedefBirime(uyumsuz.map((r) => ({ urunId: r.urunId, fiyat: r.kayitli, paraBirimi: r.paraBirimi })), hedef, kurlar));
    } else {
      uyumsuz.forEach((r) => { fiyatlar[r.urunId] = r.kayitli; paraBirimleri[r.urunId] = hedef; });
    }
    const { urunler, degisen } = fiyatListesiYaz(stok, kaynak, fiyatlar, { kim, paraBirimleri, not: kurla ? `kurla ${hedef}'ye çevrildi` : `birim ${hedef} yapıldı` });
    const soz = degisen ? onStokKaydet(urunler) : null;
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960 devamı; Kaydet / Farklı kaydet ile aynı kural): saveStok tabloYaz sonucunu döndürür — reddedilen
    // ya da henüz gönderilemeyen eşitleme "yapıldı / çevrildi" diye gösterilmez. Değişiklik ekranda kalır (Jut).
    const basari = `${degisen} fiyat ${pbSembol(hedef)} ${kurla ? "olarak çevrildi" : "yapıldı"}` + (cevrilemeyen ? ` · ${cevrilemeyen} ürün kur olmadığı için atlandı` : "");
    Promise.resolve(soz).then((r) => showToast(yazimSonucIletisi(r, basari, `${degisen} fiyatın birim eşitlemesi (${pbSembol(hedef)})`)),
      () => showToast(`${degisen} fiyatın birim eşitlemesi SUNUCUYA KAYDEDİLMEDİ`));
  };
  // SATIR BİRİMİ: fiyat kutusunun yanındaki sembol artık seçim kutusu — tek ürünün birimi buradan değiştirilir.
  const satirBirimi = (r, pb) => {
    if (!(r.kayitli > 0) || pb === r.paraBirimi) return;
    const { urunler, degisen } = fiyatListesiYaz(stok, kaynak, { [r.urunId]: r.kayitli }, { kim, paraBirimleri: { [r.urunId]: pb }, not: `birim ${pb} yapıldı` });
    if (!degisen) return;
    // BAŞARI İLETİSİ YOK (seçici sessizce değişir) ama SUNUCU REDDİ / BEKLEME SESSİZ KALMASIN (1.744.960 devamı): ekrandaki yeni birim sunucuda
    // kayıtlı sanılmasın — yalnız yazma düştüyse ileti.
    Promise.resolve(onStokKaydet(urunler)).then((s) => { if (s && s.ok === false) showToast(yazimSonucIletisi(s, "", `"${(r.urun && r.urun.ad) || r.urunId}" fiyat birimi (${pb})`)); },
      () => showToast(`"${(r.urun && r.urun.ad) || r.urunId}" fiyat birimi SUNUCUYA KAYDEDİLMEDİ`));
  };

  // TOPLU İŞLEMİ BU LİSTEYE AL: yeni değerler düzenleme olarak yazılır — kullanıcı görür, isterse tek tek
  // düzeltir, sonra Kaydet. Doğrudan yazmıyoruz: yüzlerce fiyatı tek tıkla değiştirmek geri dönüşü zor bir iş.
  const islemiListeyeAl = () => {
    if (!islemAktif) return;
    setDuzenler((d) => {
      const yeni = { ...(d[kaynak.key] || {}) };
      // Sonucu 0/eksi olan (null) ürün ATLANIR (v1.568.0, denetim): kutu boşaltılıyordu, Kaydet de bunu "fiyatı sil"
      // sayıp grubun fiyat kuralını siliyordu — o cariye fişte genel fiyat çıkıyordu. Fiyatı olduğu gibi kalır.
      satirlar.forEach((r) => { if (r.fiyat > 0 && r.yeni != null) yeni[r.urunId] = fiyatYazi(r.yeni); });
      return { ...d, [kaynak.key]: yeni };
    });
    const atlanan = satirlar.filter((r) => r.fiyat > 0 && r.yeni == null).length;
    if (atlanan) showToast(`${atlanan} üründe sonuç sıfır ya da eksi — fiyatı değiştirilmedi`);
    setIslem((i) => ({ ...i, deger: "" }));
  };

  // FARKLI KAYDET: ekrandaki fiyatlar (toplu işlem varsa uygulanmış hâli) başka bir gruba — yeni ya da var
  // olan. Yeni grup Tanımlar'a eklenir; birimi farklıysa kurla çevrilir. Yalnız fiyatı OLAN satırlar yazılır,
  // hedef grupta listede görünmeyen (süzgeç dışı) ürünlere dokunulmaz.
  const farkliKaydet = () => {
    if (!farkli) return;
    let hedef;
    let yeniTanimlar = null;
    if (farkli.hedef === "yeni") {
      const ad = (farkli.ad || "").trim();
      if (!ad) { showToast("Yeni fiyat grubunun adını yazın"); return; }
      if ((tanimlar.fiyatGruplari || []).some((g) => g.ad.toLocaleLowerCase("tr-TR") === ad.toLocaleLowerCase("tr-TR"))) {
        showToast(`"${ad}" adında bir fiyat grubu zaten var — listeden seçin ya da başka ad verin`); return;
      }
      const g = kullaniciKaydi({ id: uid("fgrup"), ad, tip: farkli.tip || "Satış", paraBirimi: farkli.paraBirimi || "TRY" });   // kullanıcı kaydı (v1.744.87, 013)
      yeniTanimlar = { ...tanimlar, fiyatGruplari: [...(tanimlar.fiyatGruplari || []), g] };
      hedef = fiyatListesiKaynaklari([g]).find((k) => k.grupId === g.id);   // sıraya değil kimliğe bak
    } else {
      hedef = kaynaklar.find((k) => k.key === farkli.hedef);
      if (!hedef || hedef.key === kaynak.key) { showToast("Hedef olarak başka bir fiyat grubu seçin"); return; }
    }
    const kaynakSatirlar = satirlar.map((r) => ({ urunId: r.urunId, fiyat: r.yeni, paraBirimi: r.paraBirimi }));
    const { fiyatlar, paraBirimleri, cevrilemeyen } = fiyatlariHedefBirime(kaynakSatirlar, hedef.genel ? null : hedef.paraBirimi, kurlar);
    const not = `${kaynak.ad}${islemAktif ? ` ${islemNorm.yon < 0 ? "−" : "+"}${islemNorm.tur === "yuzde" ? `%${islemNorm.deger}` : islemNorm.deger}` : ""}'dan`;
    const { urunler, degisen } = fiyatListesiYaz(stok, hedef, fiyatlar, { kim, not, paraBirimleri });
    const tanimSozu = yeniTanimlar ? onTanimlarKaydet(yeniTanimlar) : null;
    const stokSozu = degisen ? onStokKaydet(urunler) : null;
    setFarkli(null);
    setIslem((i) => ({ ...i, deger: "" }));
    // Kaynak listedeki KAYDEDİLMEMİŞ düzenlemeler silinmez: kaynak başına tutuluyor, geri dönünce yerinde.
    setKaynakKey(hedef.key);   // sonucu hemen görsün
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960, K-1 yerel ölçümü): sunucu yeni grubu KR040 ile reddettiği hâlde "'X' oluşturuldu — 0 ürün fiyatı
    // yazıldı" görünüyordu. İki yazmanın sonucu beklenir; biri düştüyse başarı iletisi verilmez, hangisinin sunucuya gitmediği söylenir.
    const basari = `"${hedef.ad}" ${yeniTanimlar ? "oluşturuldu" : "güncellendi"} — ${degisen} ürün fiyatı yazıldı`
      + (cevrilemeyen ? ` · ${cevrilemeyen} ürün kur olmadığı için atlandı` : "");
    Promise.all([tanimSozu, stokSozu].map((p) => Promise.resolve(p).catch((e) => ({ ok: false, hata: String((e && e.message) || e) })))).then(([tr, sr]) => {
      const dusen = [
        tr && tr.ok === false ? yazimSonucIletisi(tr, "", `"${hedef.ad}" fiyat grubu`) : "",
        sr && sr.ok === false ? yazimSonucIletisi(sr, "", `${degisen} ürün fiyatı`) : "",
      ].filter(Boolean);
      showToast(dusen.length ? dusen.join(" · ") : basari);
    });
  };

  const pbSembol = (pb) => PARA_SEMBOLU[pb] || pb || "";
  const kutu = { ...inputStyle, fontSize: 13 };
  const cip = (aktif) => ({ padding: "5px 11px", fontSize: 12, fontWeight: 700, borderRadius: "var(--erp-r-pill)", cursor: "pointer",
    border: `1.5px solid ${aktif ? "var(--erp-accent)" : "var(--erp-border-2)"}`, background: aktif ? "var(--erp-accent-tint)" : "#fff",
    color: aktif ? "var(--erp-accent)" : "var(--erp-text-2)" });

  return (
    <div data-fiyat-listesi="1">
      {/* KATALOG LİSTESİ (v1.590.0): hangi fiyatlar katalogda, sırasıyla; × ile kaldırılır. */}
      {(() => {
        const liste = katalogFiyatAnahtarlari(tanimlar).map((key) => kaynaklar.find((k) => k.key === key)).filter(Boolean);
        return (
          <div data-fl-katalog-listesi="1" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10, fontSize: 12 }}>
            <span style={{ fontWeight: 700, color: "var(--erp-text-2)" }}>Katalog fiyatları:</span>
            {liste.map((k, i) => (
              <span key={k.key} data-fl-katalog-kaynak={k.ad} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 4px 2px 9px",
                borderRadius: "var(--erp-r-pill)", border: "1px solid var(--erp-info)", background: "#3D6B8A1A", color: "var(--erp-info)", fontWeight: 700 }}>
                {i + 1}. {k.ad}
                <button type="button" title="Katalogdan kaldır" data-fl-katalog-kaldir={k.ad}
                  onClick={() => onTanimlarKaydet({ ...tanimlar, katalogFiyatKaynaklari: katalogFiyatAnahtarlari(tanimlar).filter((x) => x !== k.key) })}
                  style={{ border: "none", background: "none", cursor: "pointer", color: "inherit", padding: "0 3px", fontSize: 13 }}>×</button>
              </span>
            ))}
            <span style={{ color: "var(--erp-text-3)" }}>— yukarıdaki kaynağı seçip "Katalogda göster" deyin (en fazla {KATALOG_FIYAT_SAYISI}); herkes aynı listeyi görür</span>
          </div>
        );
      })()}
      {/* ÜST: kaynak + süzgeçler */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <label style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)" }}>Fiyat</label>
        <select data-fl-kaynak="1" value={kaynak.key} onChange={(e) => { setKaynakKey(e.target.value); setFarkli(null); }}
          style={{ ...kutu, width: 270, fontWeight: 700 }}>
          {kaynaklar.map((k) => (
            <option key={k.key} value={k.key}>{k.ad}{k.genel || k.maliyet ? "" : ` · ${k.tip} · ${pbSembol(k.paraBirimi)}`}</option>
          ))}
        </select>
        {/* KATALOG FİYATI (v1.590.0): seçili kaynak katalogda gösterilsin mi — bulutta, herkes aynı listeyi görür. */}
        {!kaynak.maliyet && (() => {
          const liste = katalogFiyatAnahtarlari(tanimlar);
          const secili = liste.includes(kaynak.key);
          const sira = liste.indexOf(kaynak.key) + 1;
          return (
            <button type="button" data-fl-katalog={secili ? "1" : "0"} style={cip(secili)}
              title={secili ? `Katalogda ${sira}. fiyat — kaldırmak için dokunun` : `Bu fiyatı katalogda göster (en fazla ${KATALOG_FIYAT_SAYISI})`}
              onClick={() => {
                if (!secili && liste.length >= KATALOG_FIYAT_SAYISI) return showToast(`Katalogda en fazla ${KATALOG_FIYAT_SAYISI} fiyat gösterilir — önce birini kaldırın`);
                const yeni = secili ? liste.filter((k) => k !== kaynak.key) : [...liste, kaynak.key];
                onTanimlarKaydet({ ...tanimlar, katalogFiyatKaynaklari: yeni });
                showToast(secili ? `"${kaynak.ad}" katalogdan kaldırıldı` : `"${kaynak.ad}" katalogda ${yeni.length}. fiyat olarak gösterilecek`);
              }}>
              {secili ? `★ Katalog ${sira}` : "☆ Katalogda göster"}
            </button>
          );
        })()}
        <select data-fl-kategori="1" value={kategori} onChange={(e) => setKategori(e.target.value)} style={{ ...kutu, width: 140 }}>
          {kategoriler.map((k) => <option key={k} value={k}>{k === "Tümü" ? "Tüm kategoriler" : k}</option>)}
        </select>
        <div style={{ display: "flex", gap: 4 }}>
          {[["tumu", "Tümü"], ["fiyatli", "Fiyatı olan"], ["fiyatsiz", "Fiyatı boş"]].map(([k, ad]) => (
            <button key={k} type="button" data-fl-goster={k} onClick={() => setGoster(k)} style={cip(goster === k)}>{ad}</button>
          ))}
        </div>
        {kaynak.maliyet && (
          <button type="button" data-fl-yalniz-ok={yalnizOk ? "1" : "0"} onClick={() => setYalnizOk((x) => !x)} style={cip(yalnizOk)}
            title="Ürün kartı › Maliyet'te 'Maliyet OK' denmiş ve o günden beri maliyeti değişmemiş ürünler">
            {yalnizOk ? "✓ " : ""}Yalnız Maliyet OK
          </button>
        )}
        <input value={arama} onChange={(e) => setArama(e.target.value)} placeholder="Listede ara…" style={{ ...kutu, width: 180, marginLeft: "auto" }} />
        <button type="button" className="btn-ghost" data-fl-excel="1" disabled={satirlar.length === 0} onClick={excelAktar}
          title="Ekrandaki liste (süzgeç ve düzenlemelerle) Excel dosyası olarak" style={{ padding: "6px 10px", fontSize: 12 }}>
          <Download size={13} /> Excel
        </button>
        <button type="button" className="btn-ghost" data-fl-yazdir="1" disabled={satirlar.length === 0} onClick={yazdir}
          title="Resimli fiyat listesi — açılan dosya yazdırma penceresini getirir, PDF olarak da kaydedilebilir" style={{ padding: "6px 10px", fontSize: 12 }}>
          <Printer size={13} /> Yazdır / PDF
        </button>
      </div>
      {ozelSecenekler.length > 0 && (
        <div data-fl-ozel-kodlar="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: -4, marginBottom: 12 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)" }}>Özel kod</span>
          {ozelSecenekler.map((a) => (
            <select key={a.id} data-fl-ozel-kod={a.ad} value={ozelSecim[a.id] || ""}
              onChange={(e) => setOzelSecim((s) => ({ ...s, [a.id]: e.target.value }))}
              style={{ ...kutu, width: "auto", minWidth: 130, fontWeight: ozelSecim[a.id] ? 700 : 400,
                borderColor: ozelSecim[a.id] ? "var(--erp-accent)" : undefined }}>
              <option value="">{a.ad}: Tümü</option>
              {a.degerler.map((d) => <option key={d} value={d}>{a.ad}: {d}</option>)}
            </select>
          ))}
          {Object.values(ozelSecim).some(Boolean) && (
            <button type="button" className="btn-ghost" data-fl-ozel-temizle="1" onClick={() => setOzelSecim({})} style={{ padding: "4px 10px", fontSize: 12 }}>
              Süzgeci temizle
            </button>
          )}
        </div>
      )}
      {buyukResim && (
        <div data-fl-resim-buyuk="1" onClick={() => setBuyukResim(null)}
          style={{ position: "fixed", inset: 0, zIndex: 600, background: "rgba(34,27,20,.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, cursor: "zoom-out" }}>
          <div style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", padding: 10, maxWidth: "90vw", maxHeight: "90vh", textAlign: "center" }}>
            <img src={buyukResim.src} alt={buyukResim.ad} style={{ maxWidth: "85vw", maxHeight: "80vh", objectFit: "contain", display: "block" }} />
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>{buyukResim.ad}</div>
          </div>
        </div>
      )}
      {(tanimlar.fiyatGruplari || []).length === 0 && (
        <div style={{ fontSize: 12, color: "var(--erp-text-2)", marginBottom: 10 }}>
          Henüz fiyat grubu yok — aşağıdan "Farklı kaydet" ile genel fiyattan yeni grup oluşturabilir ya da Tanımlar › Ürün › Fiyat Grupları'ndan açabilirsiniz.
        </div>
      )}

      {/* TOPLU İŞLEM + FARKLI KAYDET */}
      <div data-fl-toplu="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: "var(--erp-panel)",
        border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: "10px 12px", marginBottom: 12 }}>
        <b style={{ fontSize: 12 }}>{kaynak.maliyet ? "Kâr ekle:" : "Toplu işlem:"}</b>
        <div style={{ display: "flex", gap: 4 }}>
          {[[1, "Artır"], [-1, "İndir"]].map(([yon, ad]) => (
            <button key={yon} type="button" data-fl-yon={yon} onClick={() => setIslem((i) => ({ ...i, yon }))} style={cip(islem.yon === yon)}>{ad}</button>
          ))}
        </div>
        <input data-fl-deger="1" value={islem.deger} inputMode="decimal" placeholder={islem.tur === "yuzde" ? "14" : "10"}
          onChange={(e) => setIslem((i) => ({ ...i, deger: e.target.value }))} style={{ ...kutu, width: 80, textAlign: "right" }} />
        <div style={{ display: "flex", gap: 4 }}>
          {[["yuzde", "%"], ["tutar", kaynak.paraBirimi ? `Tutar (${pbSembol(kaynak.paraBirimi)})` : "Tutar (fiyatın biriminde)"]].map(([tur, ad]) => (
            <button key={tur} type="button" data-fl-tur={tur} onClick={() => setIslem((i) => ({ ...i, tur }))} style={cip(islem.tur === tur)}>{ad}</button>
          ))}
        </div>
        <label style={{ fontSize: 12, color: "var(--erp-text-2)" }}>Yuvarla</label>
        <select data-fl-adim="1" value={islem.adim} onChange={(e) => setIslem((i) => ({ ...i, adim: e.target.value }))} style={{ ...kutu, width: 100 }}>
          {[["0.01", "Kuruş"], ["0.05", "0,05"], ["0.5", "0,50"], ["1", "1"], ["5", "5"], ["10", "10"]].map(([v, ad]) => <option key={v} value={v}>{ad}</option>)}
        </select>
        <button type="button" className="btn-ghost" data-fl-listeye-al="1" disabled={!islemAktif || kaynak.maliyet} onClick={islemiListeyeAl}
          title="Yeni fiyatları bu listeye yaz (Kaydet'e basılana kadar kaydedilmez)" style={{ padding: "6px 11px", fontSize: 12 }}>
          Bu listeye uygula
        </button>
        <button type="button" className="btn-primary" data-fl-farkli-ac="1"
          onClick={() => setFarkli(farkli ? null : { hedef: "yeni", ad: "", paraBirimi: kaynak.paraBirimi || "TRY",
            // Maliyetten ve alıştan SATIŞ fiyatı üretilir (kullanıcı: "alış fiyatından satış fiyatı yapalım").
            tip: kaynak.maliyet || kaynak.tip === "Alış" ? "Satış" : kaynak.tip })}
          style={{ padding: "6px 12px", fontSize: 12, marginLeft: "auto" }}>
          <Save size={13} /> Farklı kaydet…
        </button>
        {farkli && (
          <div data-fl-farkli="1" style={{ ...MOR_SERIT_STIL, flexBasis: "100%", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", padding: "6px 10px" }}>
            <span style={{ fontSize: 12 }}>
              Ekrandaki {fiyatliSayi} fiyat{islemAktif ? ` (${islemNorm.yon < 0 ? "−" : "+"}${islemNorm.tur === "yuzde" ? `%${islemNorm.deger}` : `${islemNorm.deger} ${pbSembol(kaynak.paraBirimi || "TRY")}`} uygulanmış)` : ""} →
            </span>
            <select data-fl-hedef="1" value={farkli.hedef} onChange={(e) => setFarkli((f) => ({ ...f, hedef: e.target.value }))} style={{ ...kutu, width: 200 }}>
              <option value="yeni">Yeni fiyat grubu…</option>
              {kaynaklar.filter((k) => k.key !== kaynak.key && !k.maliyet).map((k) => <option key={k.key} value={k.key}>{k.ad}{k.genel ? "" : ` · ${k.tip}`}</option>)}
            </select>
            {farkli.hedef === "yeni" && (
              <>
                <input data-fl-yeni-ad="1" value={farkli.ad} placeholder="Örn. Toptan TL +14" autoFocus
                  onChange={(e) => setFarkli((f) => ({ ...f, ad: e.target.value }))} style={{ ...kutu, width: 190 }} />
                <select data-fl-yeni-tip="1" value={farkli.tip} onChange={(e) => setFarkli((f) => ({ ...f, tip: e.target.value }))} style={{ ...kutu, width: 90 }}>
                  {["Satış", "Alış"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select data-fl-yeni-pb="1" value={farkli.paraBirimi} onChange={(e) => setFarkli((f) => ({ ...f, paraBirimi: e.target.value }))} style={{ ...kutu, width: 90 }}>
                  {["TRY", "USD", "EUR"].map((pb) => <option key={pb} value={pb}>{pbSembol(pb)} {pb}</option>)}
                </select>
              </>
            )}
            <button type="button" className="btn-primary btn-save" data-fl-farkli-kaydet="1" onClick={farkliKaydet} style={{ padding: "6px 12px", fontSize: 12 }}>
              <Check size={13} /> Grubu kaydet
            </button>
            <button type="button" className="btn-ghost" onClick={() => setFarkli(null)} style={{ padding: "6px 10px", fontSize: 12 }}>Vazgeç</button>
          </div>
        )}
      </div>

      {/* KAYDET ÇUBUĞU — yalnız değişiklik varken */}
      {degisenler.length > 0 && (
        // Mor kayıt şeridi görünümü (v1.626.0) — bütün formlardaki Kaydet şeridiyle aynı.
        <div data-fl-degisen={degisenler.length} style={{ ...MOR_SERIT_STIL, display: "flex", gap: 8, alignItems: "center", marginBottom: 10, padding: "8px 12px", fontSize: 13 }}>
          <b>{degisenler.length} fiyat değişti</b> — "{kaynak.ad}" listesine kaydedilmedi.
          <button type="button" className="btn-primary btn-save" data-fl-kaydet="1" onClick={kaydet} style={{ marginLeft: "auto", padding: "6px 14px" }}>
            <Save size={13} /> Kaydet
          </button>
          <button type="button" className="btn-ghost" data-fl-vazgec="1" onClick={duzenTemizle} style={{ padding: "6px 10px" }}>Vazgeç</button>
        </div>
      )}

      {uyumsuz.length > 0 && (
        <div data-fl-birim-uyari={uyumsuz.length} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10, padding: "8px 12px",
          background: "var(--erp-orange-bg)", border: "1.5px solid var(--erp-orange)", borderRadius: "var(--erp-r-md)", fontSize: 13 }}>
          <span>
            <b>Grubun para birimi {pbSembol(kaynak.paraBirimi)}</b>, ama {uyumsuz.length} ürünün fiyatı {Array.from(new Set(uyumsuz.map((r) => pbSembol(r.paraBirimi)))).join(" / ")} olarak kayıtlı.
            <span style={{ color: "var(--erp-text-2)" }}> Fiş ve siparişte kayıtlı birim geçerli; rakamlar kendiliğinden çevrilmez.</span>
          </span>
          <button type="button" className="btn-ghost" data-fl-birim-esitle="1" onClick={() => birimiEsitle(false)} style={{ padding: "4px 10px", fontSize: 12, fontWeight: 700 }}
            title="Rakamlar aynı kalır, yalnız birim etiketi grubun birimine çevrilir (1349 ₺ → 1349 $)">
            Birimi {pbSembol(kaynak.paraBirimi)} yap (rakam aynı)
          </button>
          <button type="button" className="btn-ghost" data-fl-birim-cevir="1" onClick={() => birimiEsitle(true)} style={{ padding: "4px 10px", fontSize: 12, fontWeight: 700 }}
            title="Kayıtlı fiyat güncel kurla grubun birimine çevrilir (1349 ₺ → 28,10 $). Kuru olmayan ürün atlanır.">
            Kurla {pbSembol(kaynak.paraBirimi)}'ye çevir
          </button>
        </div>
      )}

      {/* LİSTE */}
      <div style={{ background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "var(--erp-panel)", textAlign: "left" }}>
              <th style={{ padding: "8px 6px", width: 52 }}></th>
              <th style={{ padding: "8px 10px", width: 90 }}>Stok no</th>
              <th style={{ padding: "8px 10px" }}>Model / ürün</th>
              <th style={{ padding: "8px 10px", width: 100 }}>Kategori</th>
              {kaynak.maliyet && <th style={{ padding: "8px 10px", width: 210 }}>Maliyet durumu</th>}
              <th style={{ padding: "8px 10px", width: 150, textAlign: "right" }}>{kaynak.maliyet ? "Maliyet" : kaynak.ad}</th>
              {islemAktif && <th style={{ padding: "8px 10px", width: 120, textAlign: "right" }}>Yeni fiyat</th>}
            </tr>
          </thead>
          <tbody>
            {satirlar.length === 0 && (
              <tr><td colSpan={7} style={{ padding: 16, textAlign: "center", color: "var(--erp-text-3)" }}>Bu süzgeçle ürün yok.</td></tr>
            )}
            {satirlar.map((r) => (
              <tr key={r.urunId} data-fl-satir={r.urun.ad} style={{ borderTop: "1px solid var(--erp-line-soft)", background: r.degisti ? "#FFF8E6" : undefined }}>
                <td style={{ padding: "4px 6px" }}>
                  {(() => {
                    // STOK RESMİ (v1.553.0; v1.607.0 kural katalogla aynı): ilk renk resmi, yoksa kapak; tıklayınca büyür.
                    const src = fiyatListesiGorseli(r.urun);
                    return src
                      ? <img src={src} alt={r.urun.ad} data-fl-resim={r.urun.ad} onClick={() => setBuyukResim({ src, ad: r.urun.ad })}
                          style={{ width: 40, height: 40, objectFit: "cover", borderRadius: "var(--erp-r-sm)", border: "1px solid var(--erp-line-soft)", cursor: "zoom-in", display: "block" }} />
                      : <div style={{ width: 40, height: 40, borderRadius: "var(--erp-r-sm)", background: "var(--erp-panel)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--erp-text-3)" }}><ImageIcon size={16} /></div>;
                  })()}
                </td>
                <td className="mono" style={{ padding: "6px 10px", fontSize: 11, color: "var(--erp-text-3)" }}>{r.urun.stokNo || "—"}</td>
                <td style={{ padding: "6px 10px", fontWeight: 600 }}>
                  {r.urun.ad}
                  {/* Özel kodlar adın altında küçük: süzerken neyle süzüldüğü görünsün. */}
                  {ozelKodCiftleri(r.urun, ozelAlanlar).length > 0 && (
                    <div data-fl-ozel-satir="1" style={{ fontSize: 10, fontWeight: 400, color: "var(--erp-text-3)", marginTop: 1 }}>
                      {ozelKodCiftleri(r.urun, ozelAlanlar).map((c) => `${c.etiket}: ${c.deger}`).join(" · ")}
                    </div>
                  )}
                </td>
                <td style={{ padding: "6px 10px", fontSize: 11, color: "var(--erp-text-2)" }}>{r.urun.kategori || ""}</td>
                {kaynak.maliyet && (
                  <td data-fl-maliyet-durum={r.urun.ad} style={{ padding: "6px 10px", fontSize: 11 }}>
                    {r.onay.durum === "ok" && <span style={{ color: "var(--erp-ok)", fontWeight: 700 }}>✓ OK · {new Date(r.onay.tarih).toLocaleDateString("tr-TR")}</span>}
                    {r.onay.durum === "eskidi" && <span style={{ color: "var(--erp-warn)", fontWeight: 700 }} title="Onaydan sonra maliyet değişti — ürün kartında yeniden onaylayın">⚠ değişti · onay {new Date(r.onay.tarih).toLocaleDateString("tr-TR")}</span>}
                    {r.onay.durum === "yok" && <span style={{ color: "var(--erp-text-3)" }}>onaylanmadı</span>}
                    {/* 956 (7a): ücret gizli oturumda onay tutarı ve ok/eskidi kıyası yok — yalnız onay tarihi */}
                    {r.onay.durum === "gizli" && <span style={{ color: "var(--erp-text-2)" }} title="İşçilik ücreti bu oturuma gizli — onay tutarı gösterilmez">onay {new Date(r.onay.tarih).toLocaleDateString("tr-TR")} · {GIZLI_HUCRE}</span>}
                    <span style={{ color: "var(--erp-text-3)" }}> · {r.hesap.tur === "alis" ? "alış" : r.hesap.tur === "recete" ? "reçete" : "—"}</span>
                    {r.hesap.eksikler.length > 0 && <span title={r.hesap.eksikler.join("\n")} style={{ color: "var(--erp-warn)" }}> · {r.hesap.eksikler.length} eksik</span>}
                  </td>
                )}
                <td style={{ padding: "4px 10px", textAlign: "right", whiteSpace: "nowrap" }}>
                  {/* Gizli tip (7-0b-1): salt okunur "gizli" — boş kutu "fiyat yok" sanılır, yazılan değer sunucuda KR167 ile reddedilir. */}
                  <input data-fl-fiyat={r.urun.ad} data-fl-gizli={r.gizli ? "1" : undefined} inputMode="decimal" readOnly={!!kaynak.maliyet || r.gizli}
                    value={r.gizli ? GIZLI_HUCRE : (r.yazi != null ? r.yazi : fiyatYazi(r.kayitli))}
                    placeholder="—"
                    onChange={(e) => yaz(r.urunId, e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && degisenler.length) kaydet(); }}
                    style={{ ...kutu, width: 100, textAlign: "right", padding: "5px 8px", fontWeight: r.degisti ? 800 : 600,
                      borderColor: r.degisti ? "var(--erp-warn)" : undefined }} />
                  {!kaynak.maliyet && r.kayitli > 0 ? (
                    <select data-fl-pb={r.urun.ad} value={r.paraBirimi || "TRY"} onChange={(e) => satirBirimi(r, e.target.value)}
                      title="Bu ürünün bu listedeki fiyatının para birimi — değiştirince rakam aynı kalır, yalnız birim değişir"
                      style={{ marginLeft: 5, fontSize: 12, fontWeight: 700, padding: "3px 4px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)",
                        color: !kaynak.genel && (kaynak.paraBirimi || "TRY") !== r.paraBirimi ? "var(--erp-orange)" : "var(--erp-text-2)", background: "#fff" }}>
                      {["TRY", "USD", "EUR"].map((pb) => <option key={pb} value={pb}>{pbSembol(pb)}</option>)}
                    </select>
                  ) : (
                    <span style={{ marginLeft: 5, fontSize: 12, color: "var(--erp-text-2)" }}>{pbSembol(r.paraBirimi)}</span>
                  )}
                  {!kaynak.maliyet && (
                    <div data-fl-tarih={r.urun.ad} title="Bu listedeki fiyatın son değiştirilme tarihi (fiyat geçmişinden)"
                      style={{ fontSize: 10, color: r.sonTarih ? "var(--erp-text-3)" : "var(--erp-line)", marginTop: 2, textAlign: "right" }}>
                      {r.sonTarih ? tarihYaz(r.sonTarih) : "—"}
                    </div>
                  )}
                </td>
                {islemAktif && (
                  <td data-fl-yeni={r.urun.ad} className="mono" style={{ padding: "6px 10px", textAlign: "right", fontWeight: 700, color: "var(--erp-accent)" }}>
                    {r.gizli ? GIZLI_HUCRE : r.yeni > 0 ? `${r.yeni.toFixed(2).replace(".", ",")} ${pbSembol(r.paraBirimi)}` : ""}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 11, color: "var(--erp-text-3)", marginTop: 6 }}>
        {kaynak.maliyet ? (
          <>{satirlar.length} ürün · maliyet TL, ürün kartında hesaplanır (reçeteli: reçete + işçilik + genel gider; reçetesiz: alış fiyatı) —
            buradan değiştirilmez. Onay ürün kartı › Maliyet › "Maliyet OK". Kâr ekleyip "Farklı kaydet" ile satış fiyatı yazın.</>
        ) : (
          <>{satirlar.length} ürün · {fiyatliSayi} fiyatlı · boş kutu = bu listede fiyatı yok (yazıp Kaydet'e basın; kutuyu boşaltmak fiyatı kaldırır).
            Fiş ve siparişte bu fiyat, gruba atanmış cariye kendiliğinden gelir.</>
        )}
      </div>
    </div>
  );
}
