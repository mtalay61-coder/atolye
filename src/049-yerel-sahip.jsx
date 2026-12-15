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
const MALI_YEREL_ANAHTARLAR = { "stok:items": "urunler", "cop:data": "cop" };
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
// "AS" / "A" / "S" / "" ; kayıt bulunamazsa "?" (bilinmiyor — daralma sayılır, temkinli yön).
function maliGormeOzeti(tanimlar) {
  const k = _oturumTanimKullanicisi(tanimlar);
  if (!k) return "?";
  if (k.rol === "Yönetici") return "AS";
  const f = (k.yetkiler && k.yetkiler.fiyat) || {};
  return `${f.alisGor === true ? "A" : ""}${f.satisGor === true ? "S" : ""}`;
}
function yerelSahipSimdiki(tanimlar, maskeli) {
  let kullanici = "oturumsuz";
  try { kullanici = stk2OturumKullanicisi() || "oturumsuz"; } catch (e) { /* */ }
  return { firma: _yerelFirma(), kullanici, gor: tanimlar ? maliGormeOzeti(tanimlar) : "?", maskeli: !!maskeli };
}
// Görme daraldı mı: eskide olup yenide olmayan harf varsa ya da yeni "?" ise.
function _gormeDaraldiMi(eski, yeni) {
  if (yeni === "?") return eski !== "?";
  return [...String(eski || "")].some((h) => h !== "?" && !String(yeni).includes(h));
}
// SAF KARAR (birim sınaması): eski etiket, şimdiki etiket, bekleyen defterler → her mali anahtar için "tut" | "sil" | "park".
//   eski yok + maskeli → sahibi bilinmeyen kopya: bir kez temizlik (240 §9.1 "bayrak ilk etkinleştiğinde her cihazda bir kez").
//   aynı kullanıcı + görme daralmadı → tut.
//   aksi (kullanıcı değişti / görme daraldı) ve maskeli yol görüldü → bekleyen varsa park, yoksa sil.
function yerelMaliKarar(eski, yeni, bekleyenYazma, bekleyenKayit, inceleme) {
  const sonuc = {};
  const maskeli = !!((eski && eski.maskeli) || (yeni && yeni.maskeli));
  const degisti = !eski || eski.kullanici !== yeni.kullanici || _gormeDaraldiMi(eski.gor, yeni.gor);
  for (const [anahtar, tablo] of Object.entries(MALI_YEREL_ANAHTARLAR)) {
    if (!maskeli || !degisti) { sonuc[anahtar] = "tut"; continue; }
    const bekliyor = !!((bekleyenYazma || {})[anahtar] || (bekleyenKayit || {})[tablo] || ((inceleme || {})[tablo] && Object.keys(inceleme[tablo]).length));
    sonuc[anahtar] = bekliyor ? "park" : "sil";
  }
  return sonuc;
}
function _parkAnahtari(sahip) { return `${YEREL_PARK_TABAN}@${sahip.firma}/${sahip.kullanici}`; }
function _parkDepoAnahtari(anahtar, sahip) { return `${anahtar}@park:${sahip.kullanici}`; }

// Kararı uygular. `eski` (park edilecek verinin sahibi) — eski etiket yoksa sahip bilinmez: bekleyen varsa "sahipsiz" adına park edilir
// (otomatik sahiplenilmez, gönderilmez; 158 kural 4 ile aynı). Dönüş: { silinen: [...], parklanan: [...], geriKonan: [...] }.
async function yerelMaliSahiplikUygula(yeni, secenek = {}) {
  const eski = yerelSahipOku();
  const rapor = { silinen: [], parklanan: [], geriKonan: [], baskaSahipParki: 0 };
  let bekleyenYazma = {}; let bekleyenKayit = {}; let inceleme = {};
  try { bekleyenYazma = bekleyenYazmalariOku(); } catch (e) { /* */ }
  try { bekleyenKayit = bekleyenKayitlariOku(); } catch (e) { /* */ }
  try { inceleme = incelemeOku(); } catch (e) { /* */ }
  const karar = yerelMaliKarar(eski, yeni, bekleyenYazma, bekleyenKayit, inceleme);
  const eskiSahip = eski || { firma: yeni.firma, kullanici: "sahipsiz" };
  for (const [anahtar, k] of Object.entries(karar)) {
    const tablo = MALI_YEREL_ANAHTARLAR[anahtar];
    if (k === "sil") {
      try { await window.storage.delete(anahtar); rapor.silinen.push(anahtar); } catch (e) { /* yoksa zaten silinmiş */ }
    } else if (k === "park") {
      // İçerik önce (depo), defter sonra (localStorage): yarıda kesilirse içerik iki yerde olur, defter yerinde kalır → hiçbir şey kaybolmaz.
      let deger = null;
      try { const r = await window.storage.get(anahtar, true); deger = r ? r.value : null; } catch (e) { deger = null; }
      if (deger != null) await window.storage.set(_parkDepoAnahtari(anahtar, eskiSahip), deger);
      const park = (() => { try { return JSON.parse(window.localStorage.getItem(_parkAnahtari(eskiSahip)) || "{}") || {}; } catch (e) { return {}; } })();
      park[anahtar] = { yazma: bekleyenYazma[anahtar] || null, kayit: bekleyenKayit[tablo] || null,
        inceleme: (inceleme[tablo] || null), icerik: deger != null, zaman: new Date().toISOString() };
      window.localStorage.setItem(_parkAnahtari(eskiSahip), JSON.stringify(park));
      // Canlı defterden çıkar (park kopyası yazıldıktan SONRA).
      if (bekleyenYazma[anahtar]) bekleyenYazmaSil(anahtar);
      if (bekleyenKayit[tablo]) { const d = bekleyenKayitlariOku(); delete d[tablo]; bekleyenKayitlariYaz(d); }
      if (inceleme[tablo]) { try { const d = incelemeOku(); delete d[tablo]; window.localStorage.setItem(INCELEME_ANAHTAR, JSON.stringify(d)); } catch (e) { /* */ } }
      try { await window.storage.delete(anahtar); } catch (e) { /* */ }
      rapor.parklanan.push(anahtar);
    }
  }
  // Bu kullanıcının parkı varsa ve canlı defterde aynı anahtar için bekleyen YOKSA geri konur (yoksa ikisi çakışırdı: park beklemede kalır).
  try {
    const benim = _parkAnahtari(yeni);
    const park = JSON.parse(window.localStorage.getItem(benim) || "null");
    if (park && typeof park === "object") {
      const kalan = {};
      const by = bekleyenYazmalariOku(); const bk = bekleyenKayitlariOku();
      for (const [anahtar, p] of Object.entries(park)) {
        const tablo = MALI_YEREL_ANAHTARLAR[anahtar];
        if (by[anahtar] || bk[tablo]) { kalan[anahtar] = p; continue; }
        if (p.icerik) {
          const r = await window.storage.get(_parkDepoAnahtari(anahtar, yeni), true);
          await window.storage.set(anahtar, r ? r.value : null);
        }
        if (p.kayit) { const d = bekleyenKayitlariOku(); d[tablo] = p.kayit; bekleyenKayitlariYaz(d); }
        if (p.inceleme) { try { const d = incelemeOku(); d[tablo] = p.inceleme; window.localStorage.setItem(INCELEME_ANAHTAR, JSON.stringify(d)); } catch (e) { /* */ } }
        if (p.yazma) { const d = bekleyenYazmalariOku(); d[anahtar] = p.yazma; window.localStorage.setItem(BEKLEYEN_ANAHTAR, JSON.stringify(d)); }
        if (p.icerik) { try { await window.storage.delete(_parkDepoAnahtari(anahtar, yeni)); } catch (e) { /* */ } }
        rapor.geriKonan.push(anahtar);
      }
      if (Object.keys(kalan).length) window.localStorage.setItem(benim, JSON.stringify(kalan));
      else window.localStorage.removeItem(benim);
    }
  } catch (e) { /* geri koyma başarısızsa park yerinde kalır — kayıp yok */ }
  // Başka sahiplerin parkları: YALNIZ SAYI (içerik ayrıştırılmaz).
  try {
    const on = `${YEREL_PARK_TABAN}@${yeni.firma}/`;
    rapor.baskaSahipParki = Object.keys(window.localStorage).filter((a) => a.startsWith(on) && a !== _parkAnahtari(yeni)).length;
  } catch (e) { /* */ }
  if (secenek.etiketYaz !== false) yerelSahipYaz({ ...yeni, maskeli: !!((eski && eski.maskeli) || yeni.maskeli) });
  return rapor;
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
