// =============================================================================================================
// CARİ / FİŞ SATIRINDAN ÜRÜN KİMLİĞİ (v1.744.83) — ad değil kimlik
// =============================================================================================================
// Kullanıcı (30 Kasım): "Stok kartının adı değişse de bağlantılar ve hesaplar değişmemeli." Canlıda "DENEME ÜRÜN" → "Deneme Ürün"
// yapılınca gün sonu eski adı gösterdi, Fişler ekranında SF-261130001'in fiyatı "—" oldu. Sebep: fiş kaleminin cari satırı (fiyat,
// tutar orada) ürünü yalnız ADIYLA (`urunAd`) taşıyordu; fiyat, son alış, maliyet ve gün sonu bu adla ürüne bağlanıyordu.
//
// KİMLİK İKİ YOLDAN, AD HİÇBİR YOLDAN:
//   1. `h.urunId` — 1.744.83'ten sonra yazılan cari satırı ürün kimliğini kendisi taşır (`fisYaz`; bulutta `ek` içinde, şema dışı alan).
//   2. ORTAK HAREKET KİMLİĞİ — fişin stok satırı ile cari satırı v1.41'den beri AYNI kimliği taşır (`fisYaz` `kimlikler`; sunucu
//      `stk_hareket.id` = `car_hareket.id`). Stok satırı ürünün içinde durduğu için ürün kimliği oradan kesin bilinir. Eski kayıtların
//      büyük çoğunluğu (canlıdaki SF-261130001 dahil — bkz. 93 salt okur sorgusu) bu yoldan çözülür; veri DEĞİŞTİRİLMEZ.
//   Hiçbiri yoksa (stok satırı olmayan çok eski kayıt, silinmiş ürün, yerelde geçmiş sınırından düşmüş hareket) kimlik BİLİNMEZ: null döner.
//   ADLA TAHMİN YAPILMAZ — aynı adlı iki kart olabilir, ad değişmiş olabilir; yanlış karta bağlanmış bir fiyat, bağlanmamış bir fiyattan
//   daha zararlı. Çağıran belirsizliği AÇIKÇA gösterir (ör. ürün kartında "kimliksiz eski alış" uyarısı, `kimliksizAlislar`).
//
// İŞLEM ANINDAKİ AD korunur: cari satırındaki `urunAd` hiç değiştirilmez (geçmiş kayıtlara toplu düzeltme yok). Ekranlar GÜNCEL adı
// kimlikten gösterir, işlem anındaki adı ayrıca (`islemAdi`) taşır.

// Stok hareket kimliği → ürün kimliği. Stok dizisi değişmedikçe bir kez kurulur (WeakMap: dizi değişince eski dizin bırakılır).
const stokHareketUrunOnbellek = new WeakMap();
function stokHareketUrunDizini(stok) {
  if (!Array.isArray(stok)) return new Map();
  const onceki = stokHareketUrunOnbellek.get(stok);
  if (onceki) return onceki;
  const m = new Map();
  stok.forEach((p) => { if (p && p.id) (p.hareketler || []).forEach((h) => { if (h && h.id != null) m.set(String(h.id), p.id); }); });
  stokHareketUrunOnbellek.set(stok, m);
  return m;
}

// Cari (ya da stok) satırının ürün kimliği; bilinmiyorsa null. Stok satırı (`kaynakTip: "stok"`) zaten ürünün içinden geliyor:
// çağıran onu `urunId` ile verir (200 `tumFisleriTopla`).
function hareketUrunKimligi(h, stok) {
  if (!h) return null;
  if (h.urunId) return String(h.urunId);
  if (h.id == null) return null;
  return stokHareketUrunDizini(stok).get(String(h.id)) || null;
}

// Gösterim: GÜNCEL kart adı (kimlik çözüldüyse ve kart duruyorsa), yoksa satırdaki ad. `islemAdi` satırdaki (işlem anındaki) addır.
const urunAdDizinOnbellek = new WeakMap();
function urunAdDizini(stok) {
  if (!Array.isArray(stok)) return new Map();
  const onceki = urunAdDizinOnbellek.get(stok);
  if (onceki) return onceki;
  const m = new Map();
  stok.forEach((p) => { if (p && p.id) m.set(String(p.id), p.ad); });
  urunAdDizinOnbellek.set(stok, m);
  return m;
}
function hareketUrunAdi(h, stok) {
  const urunId = hareketUrunKimligi(h, stok);
  const guncel = urunId ? urunAdDizini(stok).get(urunId) : undefined;
  const islemAdi = (h && h.urunAd) || "";
  return { urunId, ad: guncel || islemAdi, islemAdi, adFarkli: !!(guncel && islemAdi && guncel !== islemAdi) };
}
