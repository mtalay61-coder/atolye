// ================= RENK AÇI FOTOĞRAFLARI (9 Aralık, 1.744.385) =================
//
// KULLANICI: "Stok kartında renklere 1'er tane foto ekleyebiliyor, bunu artıralım: 1 rengin 5 açısını yandan, üstten, önden v.s.
// şekilde fotolarını ekleyebilelim." Kararlar (kullanıcı): AYRI TABLO (`urun_renk_gorselleri`, urun-renk-gorselleri.sql), açı adı
// sabit listeden (RENK_ACI_SABIT) ya da serbest yazı, renk başına en fazla 5 açı, kartta ve katalogda görünür.
//
// NEDEN AYRI TABLO VE İSTEK ÜZERİNE OKUMA: açılış `urunler?select=*` okuyor (045); açılar ürün satırına girseydi her açılışta bütün
// fotoğraflar inerdi. Burada ürün kartı / katalog detayı açılınca YALNIZ o ürünün açı LİSTESİ (görselsiz, birkaç yüz bayt) okunur;
// görseller yalnız gösterilecek rengin açıları için ayrıca çekilir. Yerel depoya (IndexedDB) YAZILMAZ — açılar yalnız sunucuda.
//
// YAZMA SUNUCU ÖNCE (kullanıcı kararı): ekleme / silme sunucu onaylayınca ekrana yansır; olmazsa açık hata, ekranda hiçbir şey
// değişmez. Bekleyen yazma defterine (030) düşmez — burada "sonra gönderilir" yok; bağlantı yoksa kullanıcı yeniden dener. Yazma
// kapısı (030 `bulutYazmaEngeli`, çevrimdışı kilit) supabaseIstek içinde aynen geçerli.
//
// TABLO YOKSA (SQL çalıştırılmamış ya da geri alınmış: 404 / PGRST205 / 42P01): özellik KAPALI, sebep yazılır; ana renk fotoğrafı ve
// bütün öteki ekranlar etkilenmez. Ana fotoğraf (`urun.renkResimleri[renk]`) bu modülde YALNIZ gösterilir, değiştirilmez.
//
// RENK BAĞI: satır varyantın `renkId`'siyle (Tanımlar renk kimliği) yazılır — renk adı değişince açılar kaybolmaz. Kimliksiz eski
// varyantlarda ad yedek anahtardır (sunucu `renk_anahtar` = renk_id ya da 'ad:'+renk).
// SINIRLAR (bilerek bu kapsamda yok): ürün kopyalanınca açılar kopyalanmaz; yedekleme (093) açıları içermez; renk üründen
// kaldırılınca açıları sunucuda kalır (renk geri eklenirse yine görünür); fiyat listesi ve öteki ekranlar yalnız ana fotoğrafı kullanır.

const RENK_ACI_TABLO = "urun_renk_gorselleri";
const RENK_ACI_SABIT = ["Önden", "Yandan", "Arkadan", "Üstten", "Alttan"];
const RENK_ACI_EN_FAZLA = 5;
const RENK_ACI_AD_EN_UZUN = 40;

// Bellek: urun[urunId] = { durum: "yukleniyor" | "hazir" | "kapali" | "hata", satirlar: [...], sebep }; gorsel[id] = dataURL.
// belirsiz[id] = sonucu belli olmayan yazma (aşağıda BEKLEYEN İŞLEM); duyuru[urunId] = { no, metin } — arka planda çözülen sonucun
// açık pencereye iletisi.
const _renkAci = { urun: {}, gorsel: {}, gorselYolda: new Set(), dinleyici: new Set(), belirsiz: {}, duyuru: {}, duyuruNo: 0 };
function renkAciBildir() { _renkAci.dinleyici.forEach((f) => { try { f(); } catch (e) { /* */ } }); }

// Hata sınıfı: tablo yok → özellik kapalı; öteki her şey açık hata.
function renkAciTabloYokMu(e) {
  return /\b404\b|PGRST205|42P01|does not exist|Could not find the table/i.test(String((e && e.message) || e));
}
// Kullanıcıya gösterilen metin. Sunucunun Türkçe ret metni (5 sınırı, yetki) olduğu gibi; teknik kodlar insan diline.
function renkAciHataMetni(e) {
  const m = String((e && e.message) || e || "");
  if (e && e.istemci) return m;   // istemcinin kendi denetimi (istek gitmedi): metin zaten kullanıcı dilinde
  const sunucu = (m.match(/"message"\s*:\s*"([^"]+)"/) || [])[1];
  if (/en fazla 5 açı/i.test(m)) return (sunucu || m).replace(/\s*\[.*$/, "");
  if (/23505|duplicate key|urg_tek_aci/i.test(m)) return "Bu renkte aynı adlı bir açı zaten var — başka bir ad seçin.";
  if (/urg_gorsel_gecerli/.test(m)) return "Görsel sunucunun kabul ettiği biçimde değil (çok büyük olabilir). Başka bir fotoğraf deneyin.";
  if (/urg_aci_gecerli/.test(m)) return `Açı adı boş olamaz, en çok ${RENK_ACI_AD_EN_UZUN} karakter.`;
  if (e && e.yazmaKapisi) return `${m.split(" — ")[0]}. Kaydedilmedi.`;
  // Ağ hatası "kaydedilmedi" DEMEK DEĞİL (istek sunucuya ulaşmış olabilir): kesin ret yalnız sunucunun kodlu yanıtıdır.
  if (e && e.agHatasi) return "Sunucuya ulaşılamadı — sonuç belirsiz. Bağlantıyı kontrol edin; liste yenilenince gerçek durum görünür.";
  if (renkAciTabloYokMu(e)) return "Açı fotoğrafları kapalı: sunucuda tablo yok. Kaydedilmedi.";
  return `Kaydedilemedi: ${sunucu || m.slice(0, 160)}`;
}

function renkAciKapaliSebep(e) {
  return "Açı fotoğrafları kapalı: sunucuda `urun_renk_gorselleri` tablosu yok (Supabase'de urun-renk-gorselleri.sql çalıştırılmamış ya da geri alınmış). "
    + "Ana renk fotoğrafı her zamanki gibi çalışır.";
}

// Ürünün o renkteki varyantından renk kimliği (yoksa "": ad anahtarı kullanılır).
// Stok v2'de ürünün `variants` dizisi kimliği taşımayabilir; asıl kaynak sunucunun kimlik tabloları (045 KIMLIK_DEPOSU,
// `urunKimlikVaryantlari`). Ürünün o adlı varyantları TEK renk kimliğine çıkıyorsa o kimlik kullanılır; birden fazlaysa (aynı adlı iki
// renk) tahmin edilmez, ad anahtarına düşülür.
function renkAciRenkId(urun, renk) {
  const v = ((urun && urun.variants) || []).find((x) => x && x.renk === renk && x.renkId);
  if (v) return String(v.renkId);
  const kv = (urun && typeof urunKimlikVaryantlari === "function") ? urunKimlikVaryantlari(urun.id) : null;
  if (!kv) return "";
  const idler = new Set(kv.filter((x) => x.renkId && x.renkAd === renk).map((x) => String(x.renkId)));
  return idler.size === 1 ? [...idler][0] : "";
}
// Bir satır bu ürünün bu rengine mi ait? Kimlikli satır kimlikle, kimliksiz satır adla eşleşir.
function renkAciSatirRengeAit(satir, urun, renk) {
  if (satir.renk_id) return satir.renk_id === renkAciRenkId(urun, renk);
  return satir.renk === renk;
}
function renkAciRenkSatirlari(durum, urun, renk) {
  if (!durum || !Array.isArray(durum.satirlar)) return [];
  return durum.satirlar.filter((s) => renkAciSatirRengeAit(s, urun, renk))
    .slice().sort((a, b) => (a.sira - b.sira) || String(a.olusturuldu || "").localeCompare(String(b.olusturuldu || "")));
}
const renkAciAdAnahtari = (ad) => String(ad || "").trim().toLocaleLowerCase("tr");

// LİSTE (görselsiz). Her kart / katalog açılışında yeniden okunur (`zorla`): başka cihazın eklediği açı görünsün. Okunurken eski liste
// ekranda kalır (titreme yok).
async function renkAciListeYukle(urunId, zorla = false) {
  if (!urunId) return;
  if (typeof supabaseAcikMi === "function" && !supabaseAcikMi()) {
    // Bulutsuz (yerel / tanıtım) kurulum: özellik yok sayılır, düğme çizilmez — açılar yalnız sunucuda tutulur.
    _renkAci.urun[urunId] = { durum: "bulutsuz", satirlar: [], sebep: "Bulut bağlı değil — açı fotoğrafları yalnız sunucuda tutulur." };
    renkAciBildir();
    return;
  }
  const once = _renkAci.urun[urunId];
  if (once && once.yolda) return;
  if (once && !zorla && once.durum === "hazir") return;
  _renkAci.urun[urunId] = { ...(once || { durum: "yukleniyor", satirlar: [] }), yolda: true };
  renkAciBildir();
  try {
    const r = await supabaseIstek(`${RENK_ACI_TABLO}?select=id,urun_id,renk_id,renk,aci,sira,olusturuldu&urun_id=eq.${encodeURIComponent(urunId)}&order=sira.asc,olusturuldu.asc`);
    _renkAci.urun[urunId] = { durum: "hazir", satirlar: Array.isArray(r) ? r : [] };
    renkAciBelirsizUzlastir(urunId);
  } catch (e) {
    _renkAci.urun[urunId] = renkAciTabloYokMu(e)
      ? { durum: "kapali", satirlar: [], sebep: renkAciKapaliSebep(e) }
      : { durum: "hata", satirlar: (once && once.satirlar) || [], sebep: `Açı fotoğrafları okunamadı: ${String((e && e.message) || e).slice(0, 160)}` };
  }
  renkAciBildir();
}

// GÖRSELLER: yalnız istenen satırlar, bellekte olmayanlar. Kimlikler istemcinin ürettiği güvenli karakterler (urg-…).
async function renkAciGorselYukle(idler) {
  const eksik = (idler || []).filter((id) => id && !_renkAci.gorsel[id] && !_renkAci.gorselYolda.has(id));
  if (!eksik.length) return;
  eksik.forEach((id) => _renkAci.gorselYolda.add(id));
  try {
    const r = await supabaseIstek(`${RENK_ACI_TABLO}?select=id,gorsel&id=in.(${eksik.map((id) => encodeURIComponent(id)).join(",")})`);
    (Array.isArray(r) ? r : []).forEach((s) => { if (s && s.id && s.gorsel) _renkAci.gorsel[s.id] = s.gorsel; });
  } catch (e) {
    // Görsel okunamazsa kutu "yüklenemedi" der (aşağıda); liste yine görünür.
    eksik.forEach((id) => { if (!_renkAci.gorsel[id]) _renkAci.gorsel[id] = ""; });
  } finally {
    eksik.forEach((id) => _renkAci.gorselYolda.delete(id));
    renkAciBildir();
  }
}

// EKLE — sunucu satırı geri döndürünce (return=representation) belleğe girer. İstemci denetimi yalnız hızlı cevap için; asıl kural
// sunucuda (5 sınırı, aynı ad, yetki).
const renkAciIstemciHatasi = (m) => { const e = new Error(m); e.istemci = true; return e; };

// YANIT KAYBI (9 Aralık, inceleme #421 — kullanıcı: "yanıt kaybında ekleme/silme sonucunu sunucudan doğrula; doğrulanamıyorsa 'sonuç
// belirsiz' de, kesin başarısızlık bildirme; yeniden deneme çift kayıt üretmesin"). Ölçülen hata (385): sunucu ekleme / silmeyi yapıp
// yanıt cihaza ulaşmayınca ekran "kaydedilmedi" diyordu; otomatik yeniden deneme (030) aynı satırı ikinci kez gönderince birincil anahtar
// çakışması "aynı adlı açı var" diye gösteriliyordu.
// SONUÇ BELİRSİZ = ağ hatası (`agHatasi`: istek gitmiş olabilir) ya da ağ geçidi 5xx (`agGecidi`, 030 B1: işlem veritabanında bitmiş
// olabilir). Bu iki durumda satır KİMLİKLE sunucudan okunur.
//
// DOĞRULAMA OKUMASI YALNIZ OLUMLU SONUCU KANITLAR (9 Aralık, 1.744.417 — kullanıcı: "ilk yazma isteği sunucuda beklerken doğrulama
// okumasının önce döndüğü durumu sına … kesin ret kanıtı yoksa 'ulaşmadı/kaydedilmedi' deme; 'şu an görünmüyor, sonuç belirsiz' olarak
// bildir. Geciken işlem tamamlandığında sonuç doğru görünmeli ve ikinci kayıt oluşmamalı"). 401 "satır yok → ulaşmadı (doğrulandı),
// kaydedilmedi" ve silmede "satır var → silme ulaşmadı (doğrulandı)" diyordu. Ölçüldü (test/inceleme/renk-aci-417): ilk POST sunucuda
// kilit beklerken (renk anahtarı danışma kilidi; silmede satır kilidi) okuma ÖNCE döner ve henüz işlenmemiş durumu görür; sonra ilk istek
// tamamlanır. Yani "şu an yok / şu an var" ret kanıtı DEĞİL. Kanıt sayılanlar:
//   ekleme  → satır kimlikle bulundu = KAYDEDİLDİ (kesin). Kesin RET yalnız sunucunun kodlu yanıtı (5 sınırı, aynı ad, yetki, kısıt).
//   silme   → satır kimlikle bulunamadı = SİLİNDİ (kesin; kim sildiyse). Kesin ret yine yalnız kodlu yanıt.
// Öteki her durum "sonuç belirsiz": ekranda bekleyen kart / işaret kalır, sunucu arka planda (RENK_ACI_DOGRULAMA_MS aralıklarıyla) ve her
// liste okumasında yeniden denetlenir; geciken işlem tamamlanınca ekran kendiliğinden düzelir ve iletiyle bildirilir.
// ÇİFT KAYIT OLMAZ: satır kimliği istemcide bir kez üretilir; otomatik yeniden deneme ve "Yeniden gönder" AYNI kimliği gönderir (birincil
// anahtar — ilk istek sonradan tamamlansa da ikinci satır yazılamaz, 23505 gelir, satır kimlikle bulunup başarı sayılır). Bekleyen açının
// adıyla yeni bir ekleme istemcide durdurulur; sunucuda da aynı ürün + renk + açı adı tekil (`urg_tek_aci`) — ilk istek renk anahtarı
// kilidini beklerken gelen ikinci ekleme aynı kilidi bekler, sonra tekil indekse takılır.
// Bekleyen yazma defterine (030) yine DÜŞMEZ: takip yalnız bu oturumun belleğinde; sayfa yenilenince takip biter, liste sunucudan okunur.
const RENK_ACI_DOGRULAMA_MS = [2000, 5000, 15000, 30000, 60000];
const renkAciBelirsizMi = (e) => !!(e && (e.agHatasi || e.agGecidi));
const renkAciBelirsizHatasi = (m) => { const e = new Error(m); e.istemci = true; e.belirsiz = true; return e; };
async function renkAciSatirOku(id) {
  const r = await supabaseIstek(`${RENK_ACI_TABLO}?select=id,urun_id,renk_id,renk,aci,sira,olusturuldu&id=eq.${encodeURIComponent(id)}`);
  return Array.isArray(r) && r[0] && r[0].id === id ? r[0] : null;
}
function renkAciBellegeEkle(urunId, liste, gorsel) {
  const simdi = _renkAci.urun[urunId] || { durum: "hazir", satirlar: [] };
  _renkAci.urun[urunId] = { ...simdi, satirlar: [...(simdi.satirlar || []).filter((s) => s.id !== liste.id), liste] };
  if (gorsel) _renkAci.gorsel[liste.id] = gorsel;
  renkAciBildir();
}
function renkAciBellektenSil(urunId, id) {
  const d = _renkAci.urun[urunId];
  if (d) _renkAci.urun[urunId] = { ...d, satirlar: (d.satirlar || []).filter((s) => s.id !== id) };
  delete _renkAci.gorsel[id];
  renkAciBildir();
}

// ---- BEKLEYEN İŞLEM (sonucu belirsiz yazma) ----------------------------------------------------------------------------------
// k = { tur: "ekle" | "sil", id, urunId, aci, renk, satir (ekle: gönderilen gövde, görsel dahil), gorsel, durum: "denetleniyor" |
// "bekliyor" (aralıklar bitti, hâlâ belirsiz) | "gonderiliyor", nesil (yeniden gönderilince eski takip durur) }.
function renkAciDuyur(urunId, metin) {
  _renkAci.duyuruNo += 1;
  _renkAci.duyuru[urunId] = { no: _renkAci.duyuruNo, metin };
  renkAciBildir();
}
function renkAciBelirsizBirak(id) {
  if (_renkAci.belirsiz[id]) { delete _renkAci.belirsiz[id]; renkAciBildir(); }
}
function renkAciBelirsizCoz(k, satir) {
  delete _renkAci.belirsiz[k.id];
  if (k.tur === "ekle") {
    const liste = { ...satir }; delete liste.gorsel;   // takip okuması görselsiz; görsel gönderilen gövdeden
    renkAciBellegeEkle(k.urunId, liste, k.gorsel);
    renkAciDuyur(k.urunId, `"${k.aci}" sunucuda göründü — geciken gönderim kaydedilmiş (sunucudan doğrulandı; tek kayıt).`);
  } else {
    renkAciBellektenSil(k.urunId, k.id);
    renkAciDuyur(k.urunId, `"${k.aci}" sunucudan silinmiş — geciken silme gerçekleşti (sunucudan doğrulandı).`);
  }
}
function renkAciBelirsizKaydet(k) {
  const once = _renkAci.belirsiz[k.id];
  const nesil = ((once && once.nesil) || 0) + 1;
  _renkAci.belirsiz[k.id] = { ...k, durum: "denetleniyor", nesil };
  renkAciBildir();
  renkAciBelirsizTakip(k.id, nesil);
}
// Arka plan denetimi: yalnız OLUMLU kanıt çözer (ekle: satır var; sil: satır yok). Okuma düşerse sıradaki aralık beklenir.
async function renkAciBelirsizTakip(id, nesil) {
  const aralar = (typeof window !== "undefined" && Array.isArray(window.__renkAciDogrulamaMs)) ? window.__renkAciDogrulamaMs : RENK_ACI_DOGRULAMA_MS;
  const gecerli = () => { const k = _renkAci.belirsiz[id]; return k && k.nesil === nesil ? k : null; };
  for (const ms of aralar) {
    await new Promise((r) => setTimeout(r, ms));
    if (!gecerli()) return;
    let satir;
    try { satir = await renkAciSatirOku(id); } catch (e) { continue; }
    const k = gecerli(); if (!k) return;
    if (k.tur === "ekle" && satir) { renkAciBelirsizCoz(k, satir); return; }
    if (k.tur === "sil" && !satir) { renkAciBelirsizCoz(k, null); return; }
  }
  const k = gecerli();
  if (k) { _renkAci.belirsiz[id] = { ...k, durum: "bekliyor" }; renkAciBildir(); }
}
// Liste okunduğunda (pencere / kart / katalog açılışı) bekleyenler listeyle uzlaştırılır — aynı olumlu kanıt kuralı.
function renkAciBelirsizUzlastir(urunId) {
  const d = _renkAci.urun[urunId];
  if (!d || d.durum !== "hazir") return;
  Object.values(_renkAci.belirsiz).filter((k) => k.urunId === urunId && k.durum !== "gonderiliyor").forEach((k) => {
    const satir = (d.satirlar || []).find((s) => s.id === k.id);
    if (k.tur === "ekle" && satir) renkAciBelirsizCoz(k, satir);
    else if (k.tur === "sil" && !satir) renkAciBelirsizCoz(k, null);
  });
}
const renkAciBekleyenEklemeler = (urunId, renk) => Object.values(_renkAci.belirsiz)
  .filter((k) => k.tur === "ekle" && k.urunId === urunId && k.renk === renk);

// GÖNDER — ekleme ve "Yeniden gönder" ortak yolu (aynı kimlik). Sonuç: satır (kesin kaydedildi) ya da hata: kesin ret (sunucunun kodlu
// yanıtı) ya da `belirsiz` (bekleyen kart kalır, takip başlar).
async function renkAciGonder(urunId, satir, gorsel, ad) {
  let r;
  try {
    r = await supabaseIstek(RENK_ACI_TABLO, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(satir) });
  } catch (e) {
    const belirsiz = renkAciBelirsizMi(e);
    // 23505: yeniden deneme aynı kimliği ikinci kez gönderdiyse birincil anahtar çakışır — satır BİZİMDİR (ilk deneme yazmış). Aynı ad
    // başka bir satırdaysa gerçek "aynı adlı açı" reddidir. İkisini kimlikle okuyarak ayırırız.
    const cakisma = /23505|duplicate key/i.test(String((e && e.message) || ""));
    if (!belirsiz && !cakisma) { renkAciBelirsizBirak(satir.id); throw e; }   // sunucu kodlu yanıtla reddetti: KESİN
    let bulunan = null, okunamadi = false;
    try { bulunan = await renkAciSatirOku(satir.id); } catch (e2) { okunamadi = true; }
    if (bulunan) {
      renkAciBelirsizBirak(satir.id);
      renkAciBellegeEkle(urunId, bulunan, gorsel);
      return { ...bulunan, dogrulandi: true };
    }
    // Sunucu 23505 ile YANIT VERDİ ve satır bizim değil: aynı ad başka satırda — kesin ret (23505 metni gösterilir).
    if (!belirsiz && !okunamadi) { renkAciBelirsizBirak(satir.id); throw e; }
    renkAciBelirsizKaydet({ tur: "ekle", id: satir.id, urunId, aci: ad, renk: satir.renk, satir, gorsel });
    throw renkAciBelirsizHatasi(okunamadi
      ? `Sonuç belirsiz: "${ad}" gönderildi ama sunucudan yanıt alınamadı ve kayıt doğrulanamadı — sunucuya kaydedilmiş olabilir. `
        + "Sunucu arka planda yeniden denetleniyor; kayıt belirirse burada kendiliğinden görünür. \"Yeniden gönder\" aynı kaydı gönderir, çift kayıt oluşmaz."
      : `Sonuç belirsiz: "${ad}" şu an sunucuda görünmüyor, ama kesin bir ret yanıtı da gelmedi — istek sunucuya ulaşmamış olabilir ya da hâlâ işleniyor olabilir. `
        + "Sunucu arka planda yeniden denetleniyor; kayıt belirirse burada kendiliğinden görünür. \"Yeniden gönder\" aynı kaydı gönderir, çift kayıt oluşmaz.");
  }
  const donen = Array.isArray(r) ? r[0] : null;
  if (!donen || donen.id !== satir.id) throw renkAciIstemciHatasi("Sunucu kaydı doğrulamadı — ekranda gösterilmiyor. Listeyi yenileyip kontrol edin.");
  renkAciBelirsizBirak(satir.id);
  const { gorsel: g, ...liste } = donen;
  renkAciBellegeEkle(urunId, liste, g || gorsel);
  return donen;
}

async function renkAciEkle(urun, renk, aci, gorsel) {
  const ad = String(aci || "").trim();
  if (!ad) throw renkAciIstemciHatasi("Açı adı seçin ya da yazın.");
  if (ad.length > RENK_ACI_AD_EN_UZUN) throw renkAciIstemciHatasi(`Açı adı en çok ${RENK_ACI_AD_EN_UZUN} karakter.`);
  const durum = _renkAci.urun[urun.id];
  if (!durum || durum.durum !== "hazir") throw renkAciIstemciHatasi((durum && durum.sebep) || "Açı listesi henüz okunmadı — biraz bekleyip yeniden deneyin.");
  const mevcut = renkAciRenkSatirlari(durum, urun, renk);
  const bekleyen = renkAciBekleyenEklemeler(urun.id, renk).filter((k) => !mevcut.some((s) => s.id === k.id));
  if (bekleyen.some((k) => renkAciAdAnahtari(k.aci) === renkAciAdAnahtari(ad))) {
    throw renkAciIstemciHatasi(`"${ad}" için önceki gönderimin sonucu henüz belli değil — kartındaki "Yeniden gönder" düğmesini kullanın (aynı kayıt gider, çift kayıt oluşmaz) ya da "Vazgeç" deyip yeniden ekleyin.`);
  }
  // Sınır sayımına bekleyenler de girer (sunucuda kaydedilmiş olabilirler); asıl sınır yine sunucuda.
  if (mevcut.length + bekleyen.length >= RENK_ACI_EN_FAZLA) throw renkAciIstemciHatasi(`Bu renge en fazla ${RENK_ACI_EN_FAZLA} açı fotoğrafı eklenebilir. Önce birini silin.`);
  if (mevcut.some((s) => renkAciAdAnahtari(s.aci) === renkAciAdAnahtari(ad))) throw renkAciIstemciHatasi("Bu renkte aynı adlı bir açı zaten var — başka bir ad seçin.");
  const satir = {
    id: `urg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    urun_id: urun.id, renk_id: renkAciRenkId(urun, renk) || null, renk, aci: ad,
    sira: [...mevcut.map((s) => s.sira), ...bekleyen.map((k) => k.satir && k.satir.sira)].reduce((m, x) => Math.max(m, Number(x) || 0), -1) + 1, gorsel,
  };
  return renkAciGonder(urun.id, satir, gorsel, ad);
}
// YENİDEN GÖNDER — bekleyen eklemenin AYNI gövdesi ve kimliği. İlk istek sunucuda hâlâ bekliyorsa bu istek de onu bekler (aynı kilit /
// birincil anahtar), sonra 23505 alır ve satır kimlikle bulunur: tek kayıt.
async function renkAciYenidenGonder(id) {
  const k = _renkAci.belirsiz[id];
  if (!k || k.tur !== "ekle") throw renkAciIstemciHatasi("Bu gönderimin takibi artık yok — liste yenilenince gerçek durum görünür.");
  _renkAci.belirsiz[id] = { ...k, durum: "gonderiliyor", nesil: k.nesil + 1 };   // eski takip durur
  renkAciBildir();
  return renkAciGonder(k.urunId, k.satir, k.gorsel, k.aci);
}

// SİL — sunucu tam olarak bu satırı sildiğini döndürürse ekrandan kalkar. Sonuç: { silindi: true } ya da { zatenYok: true } (sunucu
// 0 satır sildi: ilk deneme yanıtı kaybolup yeniden deneme boş döndüyse ya da başka cihaz silmişse — fotoğraf sunucuda YOK, ekrandan
// kalkar, liste yeniden okunur). Yanıt kaybında kimlikle okunur: satır YOKSA silinmiştir (kesin); satır VARSA ya da okunamazsa sonuç
// belirsiz (silme sunucuda bekliyor olabilir — yukarıdaki DOĞRULAMA notu), kart işaretli kalır ve arka planda denetlenir.
async function renkAciSil(urunId, id, aci = "") {
  let r;
  try {
    r = await supabaseIstek(`${RENK_ACI_TABLO}?id=eq.${encodeURIComponent(id)}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
  } catch (e) {
    if (!renkAciBelirsizMi(e)) { renkAciBelirsizBirak(id); throw e; }   // sunucu kodlu yanıtla reddetti (yetki): KESİN
    let bulunan = null, okunamadi = false;
    try { bulunan = await renkAciSatirOku(id); } catch (e2) { okunamadi = true; }
    if (!okunamadi && !bulunan) {
      renkAciBelirsizBirak(id);
      renkAciBellektenSil(urunId, id);
      return { silindi: true, dogrulandi: true };
    }
    renkAciBelirsizKaydet({ tur: "sil", id, urunId, aci });
    const ad = aci ? `"${aci}" ` : "";
    throw renkAciBelirsizHatasi(okunamadi
      ? `Sonuç belirsiz: ${ad}silme gönderildi ama sunucudan yanıt alınamadı ve doğrulanamadı — fotoğraf silinmiş olabilir. `
        + "Sunucu arka planda yeniden denetleniyor; silme gerçekleştiyse fotoğraf buradan kendiliğinden kalkar."
      : `Sonuç belirsiz: ${ad}şu an sunucuda görünüyor, ama kesin bir ret yanıtı da gelmedi — silme sunucuya ulaşmamış olabilir ya da hâlâ işleniyor olabilir. `
        + "Sunucu arka planda yeniden denetleniyor; silme gerçekleşirse fotoğraf buradan kendiliğinden kalkar.");
  }
  renkAciBelirsizBirak(id);
  if (!Array.isArray(r) || r.length !== 1) {
    renkAciBellektenSil(urunId, id);
    await renkAciListeYukle(urunId, true);
    return { zatenYok: true };
  }
  renkAciBellektenSil(urunId, id);
  return { silindi: true };
}

function useRenkAciBellek() {
  const [, setSayac] = useState(0);
  useEffect(() => {
    const f = () => setSayac((x) => x + 1);
    _renkAci.dinleyici.add(f);
    return () => { _renkAci.dinleyici.delete(f); };
  }, []);
}
// Ürünün açı durumu; açıldığında (ürün değişince) sunucudan yeniden okunur.
function useRenkAcilari(urunId, etkin = true) {
  useRenkAciBellek();
  useEffect(() => { if (etkin && urunId) renkAciListeYukle(urunId, true); }, [urunId, etkin]);
  return _renkAci.urun[urunId] || { durum: "yukleniyor", satirlar: [] };
}

// ---- KART: satırdaki düğme ---------------------------------------------------------------------------------------------------
// Ana fotoğraf kutusunun yanında küçük "Açılar n/5" düğmesi; pencereyi açar. Liste ürün kartı açılınca bir kez okunur (kartın
// bütün renkleri için tek istek, `durum` üstten gelir).
function RenkAciDugmesi({ urun, renk, durum, anaGorsel, damga }) {
  const [acik, setAcik] = useState(false);
  const satirlar = renkAciRenkSatirlari(durum, urun, renk);
  const kapali = durum && (durum.durum === "kapali" || durum.durum === "hata");
  if (durum && durum.durum === "bulutsuz") return null;
  return (
    <>
      <button type="button" data-renk-aci-dugme={renk} data-renk-aci-adet={satirlar.length} onClick={() => setAcik(true)}
        title={kapali ? durum.sebep : `${renk} — açı fotoğrafları (${satirlar.length}/${RENK_ACI_EN_FAZLA})`}
        style={{ display: "inline-flex", alignItems: "center", gap: 3, marginRight: 6, padding: "1px 6px", fontSize: 10, fontWeight: 700, verticalAlign: "middle",
          borderRadius: "var(--erp-r-pill)", cursor: "pointer", border: "1px solid var(--erp-line)",
          background: satirlar.length ? "var(--erp-panel)" : "#fff", color: kapali ? "var(--erp-text-3)" : "var(--erp-text-2)" }}>
        <Camera size={11} /> {kapali ? "—" : `${satirlar.length}/${RENK_ACI_EN_FAZLA}`}
      </button>
      {acik && <RenkAciPenceresi urun={urun} renk={renk} anaGorsel={anaGorsel} damga={damga} onKapat={() => setAcik(false)} />}
    </>
  );
}

// ---- KART: açı penceresi -----------------------------------------------------------------------------------------------------
function RenkAciPenceresi({ urun, renk, anaGorsel, damga, onKapat }) {
  useRenkAciBellek();
  // Her açılışta liste sunucudan yeniden okunur: "sonuç belirsiz" sonrası kullanıcıya önerilen yol bu (385'te pencere bellekteki
  // listeyi gösteriyordu; yalnız kartı yeniden açmak tazeliyordu).
  useEffect(() => { renkAciListeYukle(urun.id, true); }, [urun.id]);
  const durum = _renkAci.urun[urun.id] || { durum: "yukleniyor", satirlar: [] };
  const satirlar = renkAciRenkSatirlari(durum, urun, renk);
  const idler = satirlar.map((s) => s.id).join(",");
  useEffect(() => { if (idler) renkAciGorselYukle(idler.split(",")); }, [idler]);
  // Sonucu belirsiz eklemeler: listede yoksa "bekleyen kart" olarak görünür, adı seçimden düşer, 5 sınırına sayılır.
  const bekleyenler = renkAciBekleyenEklemeler(urun.id, renk).filter((k) => !satirlar.some((s) => s.id === k.id));
  const kullanilan = new Set([...satirlar.map((s) => renkAciAdAnahtari(s.aci)), ...bekleyenler.map((k) => renkAciAdAnahtari(k.aci))]);
  const bosSabit = RENK_ACI_SABIT.filter((a) => !kullanilan.has(renkAciAdAnahtari(a)));
  const [secim, setSecim] = useState("");
  const [serbest, setSerbest] = useState("");
  const [mesgul, setMesgul] = useState("");
  const [hata, setHata] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [silOnay, setSilOnay] = useState("");
  const [bakilan, setBakilan] = useState(null);   // görüntüleyicide gösterilen sıra (0 = ana)
  // Arka planda çözülen sonucun iletisi (takip ya da liste uzlaştırması): yalnız bu pencere açıldıktan SONRA gelenler.
  const ilkDuyuru = useRef((_renkAci.duyuru[urun.id] || { no: 0 }).no);
  const duyuru = _renkAci.duyuru[urun.id];
  useEffect(() => { if (duyuru && duyuru.no > ilkDuyuru.current) { setHata(""); setBilgi(duyuru.metin); } }, [duyuru && duyuru.no]);
  const galeriRef = useRef(null);
  const kameraRef = useRef(null);
  // Seçim boşken ilk boş sabit açı önerilir; hepsi doluysa "Diğer".
  const etkinSecim = secim || bosSabit[0] || "__diger";
  const aciAdi = etkinSecim === "__diger" ? serbest.trim() : etkinSecim;
  const dolu = satirlar.length + bekleyenler.length >= RENK_ACI_EN_FAZLA;
  const hazir = durum.durum === "hazir";

  const kareler = [{ anahtar: "ana", ad: "Ana fotoğraf", url: anaGorsel || "" },
    ...satirlar.map((s) => ({ anahtar: s.id, ad: s.aci, url: _renkAci.gorsel[s.id], satir: s }))];

  useEffect(() => {
    // Tuş başına TEK karar (açık görüntüleyici mi?) olay anındaki `bakilan`'dan; bir dalda yalnız bir set çağrısı.
    const d = (e) => {
      const goruntuAcik = bakilan !== null;
      if (e.key === "Escape") { e.stopPropagation(); if (goruntuAcik) setBakilan(null); else onKapat(); return; }
      if (!goruntuAcik) return;
      if (e.key === "ArrowRight") setBakilan((i) => (i + 1) % kareler.length);
      else if (e.key === "ArrowLeft") setBakilan((i) => (i - 1 + kareler.length) % kareler.length);
    };
    window.addEventListener("keydown", d, true);
    return () => window.removeEventListener("keydown", d, true);
  }, [bakilan, kareler.length, onKapat]);

  async function dosyaSecildi(e) {
    const dosya = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!dosya) return;
    setHata(""); setBilgi("");
    if (!aciAdi) { setHata("Önce açı adını yazın."); return; }
    setMesgul("Fotoğraf küçültülüyor…");
    try {
      let url = await fileToCompressedDataUrl(dosya);
      if (damga) url = await resmeDamgaVur(url, damga);
      setMesgul("Sunucuya gönderiliyor…");
      const sonuc = await renkAciEkle(urun, renk, aciAdi, url);
      setBilgi(sonuc && sonuc.dogrulandi
        ? `"${aciAdi}" sunucuya kaydedildi (yanıt gecikti; kayıt sunucudan doğrulandı).`
        : `"${aciAdi}" sunucuya kaydedildi (${boyutMetni(dosya.size)} → ${boyutMetni(new Blob([url]).size)}).`);
      setSecim(""); setSerbest("");
    } catch (err) {
      setHata(renkAciHataMetni(err));
      // Sunucu reddettiyse (ör. başka cihaz bu arada 5'i doldurdu) ekrandaki liste bayat olabilir: yeniden okunur, kullanıcı gerçek
      // durumu görür. Ağ hatasında okuma da düşer; eski liste kalır (`hata` durumu, sebep yazılı).
      if (!(err && (err.agHatasi || err.belirsiz))) renkAciListeYukle(urun.id, true);
    } finally {
      setMesgul("");
    }
  }

  async function sil(s) {
    if (silOnay !== s.id) { setSilOnay(s.id); return; }
    setSilOnay(""); setHata(""); setBilgi(""); setMesgul("Siliniyor…");
    try {
      const sonuc = await renkAciSil(urun.id, s.id, s.aci);
      setBilgi(sonuc && sonuc.zatenYok ? `"${s.aci}" sunucuda artık yok (silinmiş) — liste yenilendi.`
        : sonuc && sonuc.dogrulandi ? `"${s.aci}" silindi (yanıt gecikti; sunucudan doğrulandı).` : `"${s.aci}" silindi.`);
      setBakilan(null);
    }
    catch (err) { setHata(renkAciHataMetni(err).replace(/^Kaydedilemedi/, "Silinemedi")); }
    finally { setMesgul(""); }
  }

  async function yenidenGonder(k) {
    setHata(""); setBilgi(""); setMesgul(`"${k.aci}" yeniden gönderiliyor (aynı kayıt)…`);
    try {
      await renkAciYenidenGonder(k.id);
      setBilgi(`"${k.aci}" sunucuya kaydedildi (sunucudan doğrulandı; tek kayıt).`);
    } catch (err) {
      setHata(renkAciHataMetni(err));
      if (!(err && (err.agHatasi || err.belirsiz))) renkAciListeYukle(urun.id, true);
    } finally { setMesgul(""); }
  }
  function vazgec(k) {
    renkAciBelirsizBirak(k.id);
    setHata("");
    setBilgi(`"${k.aci}" takibi bırakıldı. Gönderim sunucuya ulaştıysa kayıt liste yenilenince görünür.`);
  }

  const goruntu = bakilan !== null ? kareler[bakilan] : null;
  return createPortal(
    <div data-renk-aci-pencere={renk} onClick={onKapat}
      style={{ position: "fixed", inset: 0, zIndex: 880, background: "rgba(30,24,16,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: "#fff", borderRadius: "var(--erp-r-lg)", padding: 16, width: "min(560px, 100%)", maxHeight: "90vh", overflow: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <Camera size={16} color="var(--erp-brown)" />
          <b style={{ fontSize: 14 }}>{urun.ad} · {renk}</b>
          <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>açı fotoğrafları {hazir ? `(${satirlar.length}/${RENK_ACI_EN_FAZLA})` : ""}</span>
          <button className="btn-ghost" data-renk-aci-kapat="1" style={{ marginLeft: "auto", padding: "3px 10px", fontSize: 12 }} onClick={onKapat}><X size={13} /> Kapat</button>
        </div>
        {(durum.durum === "kapali" || durum.durum === "hata") && (
          <div data-renk-aci-kapali={durum.durum} style={{ fontSize: 12, padding: "8px 10px", borderRadius: "var(--erp-r-md)", background: "#FCF3E3", color: "var(--erp-text)", marginBottom: 10 }}>
            {durum.sebep}
          </div>
        )}
        {durum.durum === "yukleniyor" && <div style={{ fontSize: 12, color: "var(--erp-text-2)", marginBottom: 10 }}>Açı listesi okunuyor…</div>}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 10, marginBottom: 12 }}>
          {kareler.map((k, i) => (
            <div key={k.anahtar} data-renk-aci-kare={k.anahtar === "ana" ? "ana" : k.ad} style={{ display: "grid", gap: 4 }}>
              <button type="button" onClick={() => k.url && setBakilan(i)} title={k.url ? "Büyüt" : ""}
                style={{ width: "100%", aspectRatio: "1 / 1", padding: 0, overflow: "hidden", borderRadius: "var(--erp-r-md)", cursor: k.url ? "zoom-in" : "default",
                  border: `1px solid ${k.anahtar === "ana" ? "var(--erp-info)" : "var(--erp-line)"}`, background: "var(--erp-panel)",
                  display: "flex", alignItems: "center", justifyContent: "center" }}>
                {k.url
                  ? <img src={k.url} alt={k.ad} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : <span style={{ fontSize: 10, color: "var(--erp-text-3)", padding: 4, textAlign: "center" }}>
                      {k.anahtar === "ana" ? "Ana fotoğraf yok (satırdaki kutudan eklenir)" : (k.url === "" ? "görsel yüklenemedi" : "yükleniyor…")}
                    </span>}
              </button>
              {k.satir && _renkAci.belirsiz[k.satir.id] && _renkAci.belirsiz[k.satir.id].tur === "sil" && (
                <span data-renk-aci-belirsiz-sil={k.ad} style={{ fontSize: 10, color: "var(--erp-warn)", fontWeight: 700 }}>
                  silme sonucu belirsiz — {_renkAci.belirsiz[k.satir.id].durum === "bekliyor" ? "hâlâ görünüyor" : "denetleniyor…"}
                </span>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11 }}>
                <span style={{ fontWeight: 700, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={k.ad}>{k.ad}</span>
                {k.satir && hazir && (
                  <button type="button" data-renk-aci-sil={silOnay === k.satir.id ? "onay" : k.ad} disabled={!!mesgul} onClick={() => sil(k.satir)}
                    style={{ padding: "1px 6px", fontSize: 10, fontWeight: 700, borderRadius: "var(--erp-r-sm)", cursor: "pointer",
                      border: "1px solid var(--erp-danger)", background: silOnay === k.satir.id ? "var(--erp-danger)" : "#fff",
                      color: silOnay === k.satir.id ? "#fff" : "var(--erp-danger)" }}>
                    {silOnay === k.satir.id ? "Emin misiniz?" : <Trash2 size={10} />}
                  </button>
                )}
              </div>
            </div>
          ))}
          {bekleyenler.map((k) => (
            <div key={k.id} data-renk-aci-bekleyen={k.aci} data-renk-aci-bekleyen-durum={k.durum} style={{ display: "grid", gap: 4 }}>
              <div style={{ width: "100%", aspectRatio: "1 / 1", borderRadius: "var(--erp-r-md)", border: "1px dashed var(--erp-warn)", overflow: "hidden",
                background: "var(--erp-panel)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
                {k.gorsel && <img src={k.gorsel} alt={k.aci} style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.35 }} />}
                <span style={{ position: "absolute", fontSize: 10, fontWeight: 700, color: "var(--erp-warn)", padding: 4, textAlign: "center", background: "rgba(255,255,255,.8)", borderRadius: 4 }}>
                  {k.durum === "gonderiliyor" ? "yeniden gönderiliyor…" : k.durum === "bekliyor" ? "hâlâ görünmüyor — sonuç belirsiz" : "sonuç belirsiz — denetleniyor…"}
                </span>
              </div>
              <span style={{ fontWeight: 700, fontSize: 11 }}>{k.aci}</span>
              <div style={{ display: "flex", gap: 4 }}>
                <button type="button" data-renk-aci-yeniden-gonder={k.aci} disabled={!!mesgul || k.durum === "gonderiliyor"} onClick={() => yenidenGonder(k)}
                  title="Aynı kaydı (aynı kimlikle) yeniden gönderir — çift kayıt oluşmaz"
                  style={{ flex: 1, padding: "1px 4px", fontSize: 10, fontWeight: 700, borderRadius: "var(--erp-r-sm)", cursor: "pointer", border: "1px solid var(--erp-line)", background: "#fff" }}>
                  Yeniden gönder
                </button>
                <button type="button" data-renk-aci-vazgec={k.aci} disabled={!!mesgul || k.durum === "gonderiliyor"} onClick={() => vazgec(k)}
                  title="Takibi bırak (sunucuya ulaştıysa kayıt liste yenilenince görünür)"
                  style={{ padding: "1px 4px", fontSize: 10, borderRadius: "var(--erp-r-sm)", cursor: "pointer", border: "1px solid var(--erp-line)", background: "#fff" }}>
                  Vazgeç
                </button>
              </div>
            </div>
          ))}
        </div>

        {hazir && !dolu && (
          <div data-renk-aci-ekle="1" style={{ borderTop: "1px solid var(--erp-line-soft)", paddingTop: 10, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>Yeni açı:</span>
              <select data-renk-aci-secim="1" value={etkinSecim} onChange={(e) => setSecim(e.target.value)} style={{ fontSize: 12, padding: "4px 6px" }}>
                {bosSabit.map((a) => <option key={a} value={a}>{a}</option>)}
                <option value="__diger">Diğer (adını yazın)</option>
              </select>
              {etkinSecim === "__diger" && (
                <input data-renk-aci-serbest="1" value={serbest} maxLength={RENK_ACI_AD_EN_UZUN} onChange={(e) => setSerbest(e.target.value)}
                  placeholder="ör. Taban, Detay" style={{ fontSize: 12, padding: "4px 6px", width: 150 }} />
              )}
            </div>
            <input ref={galeriRef} type="file" accept="image/*" style={{ display: "none" }} onChange={dosyaSecildi} data-renk-aci-dosya="galeri" />
            <input ref={kameraRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={dosyaSecildi} data-renk-aci-dosya="kamera" />
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn-primary" disabled={!!mesgul} style={{ flex: 1, padding: "7px 6px", fontSize: 12, justifyContent: "center" }}
                onClick={() => galeriRef.current && galeriRef.current.click()}><ImageIcon size={13} /> Galeriden</button>
              <button type="button" className="btn-ghost" disabled={!!mesgul} style={{ flex: 1, padding: "7px 6px", fontSize: 12, justifyContent: "center" }}
                onClick={() => kameraRef.current && kameraRef.current.click()}><Camera size={13} /> Fotoğraf Çek</button>
            </div>
          </div>
        )}
        {hazir && dolu && (
          <div data-renk-aci-dolu="1" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
            En fazla {RENK_ACI_EN_FAZLA} açı — yenisini eklemek için birini silin.
          </div>
        )}
        {mesgul && <div data-renk-aci-mesgul="1" style={{ fontSize: 11, color: "var(--erp-text-2)", marginTop: 8 }}>{mesgul}</div>}
        {hata && <div data-renk-aci-hata="1" style={{ fontSize: 12, color: "var(--erp-warn)", fontWeight: 700, marginTop: 8 }}>{hata}</div>}
        {bilgi && !hata && <div data-renk-aci-bilgi="1" style={{ fontSize: 11, color: "var(--erp-ok, #3a7d44)", marginTop: 8 }}>{bilgi}</div>}
      </div>

      {goruntu && (
        <div data-renk-aci-buyuk={goruntu.ad} onClick={(e) => { e.stopPropagation(); setBakilan(null); }}
          style={{ position: "fixed", inset: 0, zIndex: 900, background: "rgba(30,24,16,.9)", display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 10, padding: 20, cursor: "zoom-out" }}>
          <img src={goruntu.url} alt={goruntu.ad} style={{ maxWidth: "100%", maxHeight: "78vh", objectFit: "contain", borderRadius: "var(--erp-r-md)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#fff" }} onClick={(e) => e.stopPropagation()}>
            {kareler.length > 1 && <button type="button" className="btn-ghost" data-renk-aci-onceki="1" style={{ background: "#fff", padding: "5px 10px" }}
              onClick={() => setBakilan((i) => (i - 1 + kareler.length) % kareler.length)}><ChevronLeft size={16} /></button>}
            <span style={{ fontSize: 13, fontWeight: 700 }}>{goruntu.ad} ({bakilan + 1}/{kareler.length})</span>
            {kareler.length > 1 && <button type="button" className="btn-ghost" data-renk-aci-sonraki="1" style={{ background: "#fff", padding: "5px 10px" }}
              onClick={() => setBakilan((i) => (i + 1) % kareler.length)}><ChevronRight size={16} /></button>}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}

// ---- KATALOG: büyük görsel + açı şeridi --------------------------------------------------------------------------------------
// Katalog detayındaki 280'lik kutunun yerine. Seçili rengin ana fotoğrafı ve (varsa) açıları; şeritteki küçük kareye dokununca büyük
// kutu o açıyı gösterir, büyük kutuya dokununca tam ekran (152 `setBuyukGorsel`). Açı yoksa görünüm öncekiyle aynı.
function KatalogAciGorseli({ urun, renk, anaGorsel, onBuyut }) {
  const durum = useRenkAcilari(urun && urun.id);
  const satirlar = renkAciRenkSatirlari(durum, urun, renk);
  const idler = satirlar.map((s) => s.id).join(",");
  useEffect(() => { if (idler) renkAciGorselYukle(idler.split(",")); }, [idler]);
  const [secili, setSecili] = useState("ana");
  useEffect(() => { setSecili("ana"); }, [urun && urun.id, renk]);
  const seciliSatir = satirlar.find((s) => s.id === secili);
  const url = seciliSatir ? _renkAci.gorsel[seciliSatir.id] : anaGorsel;
  const ad = `${urun.ad}${renk ? " · " + renk : ""}${seciliSatir ? " · " + seciliSatir.aci : ""}`;
  return (
    <>
      <div data-katalog-buyuk-gorsel={seciliSatir ? seciliSatir.aci : "ana"} style={{
        width: 280, height: 280, borderRadius: "var(--erp-r-lg)", overflow: "hidden",
        border: "1px solid var(--erp-line-soft)", background: "var(--erp-panel)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {url
          ? <img src={url} alt={seciliSatir ? `${urun.ad} · ${seciliSatir.aci}` : urun.ad} onClick={() => onBuyut({ url, ad })} title="Büyütmek için tıklayın"
              style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "zoom-in" }} />
          : <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>{seciliSatir ? "yükleniyor…" : "görsel yok"}</span>}
      </div>
      {satirlar.length > 0 && (
        <div data-katalog-aci-serit="1" style={{ display: "flex", gap: 5, flexWrap: "wrap", maxWidth: 280 }}>
          {[{ id: "ana", aci: "Ana", u: anaGorsel }, ...satirlar.map((s) => ({ id: s.id, aci: s.aci, u: _renkAci.gorsel[s.id] }))].map((k) => (
            <button key={k.id} type="button" data-katalog-aci={k.aci} onClick={() => setSecili(k.id)} title={k.aci}
              style={{ width: 44, padding: 0, cursor: "pointer", background: "none", border: "none", display: "grid", gap: 2, justifyItems: "center" }}>
              <span style={{ width: 44, height: 44, borderRadius: "var(--erp-r-sm)", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center",
                border: `2px solid ${secili === k.id ? "var(--erp-info)" : "var(--erp-border-2)"}`, background: "var(--erp-panel)" }}>
                {k.u ? <img src={k.u} alt={k.aci} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <ImageIcon size={12} color="var(--erp-text-3)" />}
              </span>
              <span style={{ fontSize: 9, color: "var(--erp-text-2)", maxWidth: 44, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{k.aci}</span>
            </button>
          ))}
        </div>
      )}
      {(durum.durum === "kapali" || durum.durum === "hata") && (
        <span data-katalog-aci-kapali={durum.durum} title={durum.sebep} style={{ fontSize: 10, color: "var(--erp-text-3)" }}>
          {durum.durum === "kapali" ? "Açı fotoğrafları kapalı" : "Açı fotoğrafları okunamadı"}
        </span>
      )}
    </>
  );
}
