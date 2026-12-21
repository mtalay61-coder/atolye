// NOT: Otomatik camelCase -> snake_case çevirisi KALDIRILDI. Kaydı olduğu gibi çevirmek,
// `variants` ve `hareketler` gibi tabloda KARŞILIĞI OLMAYAN alanları da sütun sanıp göndermeye
// yol açıyordu; PostgREST 400 döndürüyor ve hiçbir şey yazılmıyordu.
// Artık TABLO_SEMA her tablo için sütunları AÇIKÇA sayıyor — hangi alanın nereye gittiği belli.

// =============================================================================================
// TABLO ŞEMASI — uygulama kaydını veritabanı satırlarına ayrıştırır
//
// Uygulamada ürün, varyantlarını ve hareketlerini İÇİNDE taşır:
//     { id, ad, variants: [...], hareketler: [...] }
// Veritabanında bunlar AYRI TABLOLARDIR. Kaydı olduğu gibi göndermek "column does not exist"
// hatası verir — ilk denemede tam olarak bu oldu ve hata sessizce yutulduğu için hiçbir şey
// yazılmadı, kimse de fark etmedi.
//
// Aşağıdaki şema her tablo için iki şeyi tanımlar:
//   satir()    — ana tabloya gidecek sütunlar (SADECE var olanlar, açıkça sayılmış)
//   cocuklar[] — alt tablolara açılacak diziler
//
// Alt kayıtlar da fark hesabına girer: 500 hareketi olan bir üründe tek hareket eklendiğinde
// yalnızca o satır yazılır, 500'ü birden değil.
// ŞEMA DIŞI ALANLAR → `ek` (v1.545.0). Sütunları açıkça sayan şema, sayılmayan alanı SESSİZCE düşürüyordu
// (bu projede üçüncü kez: sipariş kaleminin KDV oranı ve notları, siparişin iptal zamanı/eden, rezervasyon
// zinciri buluta hiç gitmiyordu — başka cihazda ve yeniden açılışta kayboluyordu). Artık siparişte ve kalemde
// sütunu olmayan HER alan `ek` jsonb'ye gider; okuma tarafı (045) köke açar. Yeni alan eklemek şema
// değişikliği istemez. `ek` yalnız doluysa gönderilir: `siparis-ek.sql` çalıştırılmadan ek'siz kayıtlar
// etkilenmesin.
function semaDisiAlanlar(kayit, bilinenler) {
  const ek = {};
  Object.keys(kayit || {}).forEach((k) => {
    if (bilinenler.has(k)) return;
    // GİZLİ ALAN LİSTESİ YAZMAYA GİRMEZ (v1.744.923, 7-0a K-10 — 036): sunucunun okuma yanıtında verdiği liste yalnız bu istemcinin
    // bilgisidir; `ek`e düşseydi buluta yazılır ve sunucu ona yetki beyanı gibi bakabilirdi.
    if (k === "gizliAlanlar") return;
    const v = kayit[k];
    if (v === undefined || typeof v === "function") return;
    ek[k] = v;
  });
  return Object.keys(ek).length ? { ek } : {};
}
// Ham hâli (sarmalayıcısız): elle yazılmış `ek` alanlarıyla birleştirmek için (cari, cari hareketi).
function semaDisiHam(kayit, bilinenler) {
  const r = semaDisiAlanlar(kayit, bilinenler);
  return r.ek || {};
}
// v1.546.0 — aynı kayıp üretimde, cari hareketinde (işlem tipi!), stok hareketinde ve üründe (renk başlığı)
// de vardı. Her tablonun sütuna eşlenen alanları; geri kalan her şey `ek`e.
const URUN_SUTUNLARI = new Set(["id", "ad", "kategori", "birim", "malzemeTipi", "mamulTipi", "olcuTipi", "alisFiyati",
  "alisParaBirimi", "satisFiyati", "satisParaBirimi", "sezonYili", "tedarikciId", "varsayilanProses", "paketlemeNotu",
  "kapakResmi", "renkResimleri", "recete", "receteGerceklesme", "fiyatKurallari", "prosesUcretleri", "ozelKodlar",
  "pasif", "stokNo", "kdvOrani", "hariciBarkodlar", "variants", "hareketler", "ek", "surum"]);
const STOK_HAREKET_SUTUNLARI = new Set(["id", "urunId", "renk", "beden", "miktar", "kaynak", "tarih", "fisNo", "siparisNo",
  "cariId", "uretimId", "siparisId", "kalemId", "rezervasyonSiparisId", "fazlaGonderim", "aciklama", "ek", "surum"]);
const CARI_SUTUNLARI = new Set(["id", "unvan", "tip", "telefon", "vergiNo", "adres", "paraBirimi", "resim", "barkodKodu",
  "kod", "bagliProsesler", "fiyatGrubu", "pasif", "hareketler", "ek", "surum"]);
// CARİ HAREKETİ MALİ EK ALANLARI (934, k11 devamı; kullanıcı: "KDV ve diğer ek mali alanlarda gönderilmeyen alanla açık null ayrımı").
// Eskiden `h.x ?? null` idi: alan YOKKEN de null gidiyordu — "gönderilmedi" ile "açıkça boş" ayırt edilemiyordu. Artık 036
// `korunanAltSutun` kuralı: yok / gizli → anahtar `ek`e girmez; null / "" → null; sayı (0 dahil) aynen. Okuma null'ı zaten atlıyor.
// SEÇİM (dar kapsam): kur / kurHedef, miktar / beden ve para birimi alanları değişmedi (tutar değil; eski `?? null` kuralı).
const CARI_HAREKET_MALI_EK = ["birimFiyat", "hamBirimFiyat", "matrah", "kdvOrani", "kdvTutari", "hesapTutar"];
// Boş mali değer null'dır (0 DEĞİL): "" form alanından gelebilir.
function bosMaliNull(v) { return v === "" ? null : v; }
// ÜRÜN ALIŞ FİYATI GİRDİSİ (B-1c, 1.744.951). Ürün kartı boş alış fiyatını 0 yazıyordu (`parseFloat(x) || 0`): fiyatı bilinmeyen ürün
// "0 TL alış" görünüyor, satın alma planlaması da bu sıfırı yeni alış kalemine taşıyordu. Kullanıcı (17 Aralık): "eksik fiyatı koruma
// kararı zaten verildi. Yeni sistemin kullandığı bu yazma yolunu dar biçimde düzelt." Kural: boş → null (fiyat eksik); 0 ya da pozitif
// sayı → aynen (açık 0 korunur); eksi, sonsuz, sayı olmayan → { hata } (sessizce 0 ya da null YAPILMAZ — kayıt yapılmaz, neden söylenir).
// Saf; girdi form metni ya da sayı. Döner { deger } | { hata }.
function alisFiyatiGirdisiCoz(m) {
  if (m === undefined || m === null) return { deger: null };
  if (typeof m === "number") return Number.isFinite(m) && m >= 0 ? { deger: m } : { hata: alisFiyatiGirdiHatasi(m) };
  const s = String(m).trim();
  if (s === "") return { deger: null };
  const n = /^\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s) ? Number(s) : NaN;
  return Number.isFinite(n) && n >= 0 ? { deger: n } : { hata: alisFiyatiGirdiHatasi(m) };
}
function alisFiyatiGirdiHatasi(m) {
  const g = typeof m === "number" && !Number.isNaN(m) && !Number.isFinite(m) ? "sonsuz" : `"${String(m).slice(0, 40)}"`;
  return `Alış fiyatı geçersiz (${g}): eksi, sonsuz ya da sayı olmayan değer yazılmaz. Fiyat bilinmiyorsa boş bırakın (fiyat eksik); `
    + "ücretsizse 0 girin. Kayıt yapılmadı.";
}
function cariHareketMaliEk(h) {
  const o = {};
  CARI_HAREKET_MALI_EK.forEach((a) => Object.assign(o, korunanAltSutun(h, a, a, bosMaliNull(h[a]))));
  return o;
}
// Şema dışı alanlar (v1.546.0 genel kuralı) — sunucunun gizli dediği anahtar (ör. `resmiTutar`, gizli listesinde "resmiTutar" ya da
// "ek.resmiTutar") yazmaya girmez (934): gizli değer yerelde null'dır; gönderilseydi sunucudaki değeri null'la değiştirmeye kalkardı.
function cariHareketSemaDisi(h) {
  const ek = semaDisiHam(h, CARI_HAREKET_SUTUNLARI);
  const g = gizliAlanKumesi(h);
  if (g.size) Object.keys(ek).forEach((k) => { if (g.has(k) || g.has(`ek.${k}`)) delete ek[k]; });
  return ek;
}
const CARI_HAREKET_SUTUNLARI = new Set(["id", "cariId", "tarih", "zaman", "yon", "tutar", "paraBirimi", "odemeSekli", "vade",
  "defter", "fisNo", "siparisNo", "uretimId", "urunAd", "renk", "aciklama", "ek", "surum"]);
const URETIM_SUTUNLARI = new Set(["id", "siparisNo", "takipKodu", "urunId", "model", "renk", "adet", "bedenMiktarlari",
  "prosesIlerleme", "rezervasyonSiparisId", "ambalaj", "termin", "asama", "stogaEklendiMi", "hurdaTelafisiMi",
  "hurdaKaynakUretimNo", "not", "olusturuldu", "ek", "surum"]);
const ATAMA_SUTUNLARI = new Set(["id", "uretimId", "proses", "personelId", "bedenMiktarlari", "miktar", "verildiMi",
  "verilmeTarihi", "tamamlandiMi", "tamamlanmaTarihi", "sonuc", "tamirMi", "tamirKaynakProses", "tamirSebep", "tamirUcret",
  "tamirHammaddeler", "barkod", "ek", "surum"]);
const SIPARIS_SUTUNLARI = new Set(["id", "siparisNo", "tip", "cariId", "tarih", "teslimTarihi", "durum", "musteriKodu",
  "defterTercihi", "kayitParaBirimi", "kayitKurlari", "ambalaj", "not", "olusturuldu", "kalemler", "ek", "surum"]);
const SIPARIS_KALEM_SUTUNLARI = new Set(["id", "urunId", "urunAd", "renk", "beden", "miktar", "karsilanan", "birimFiyat",
  "paraBirimi", "birim", "planlama", "ambalaj", "rezervasyonlar", "ek", "siparisId", "sira", "surum"]);

const TABLO_SEMA = {
  urunler: {
    satir: (u) => ({
      // birim || "adet" DEĞİL: uydurulmuş bir varsayılan, veritabanına yanlış birim yazar ve
      // geri okunduğunda ürünün gerçek birimi kaybolmuş olur. Boşsa boş gider.
      id: u.id, ad: u.ad, kategori: u.kategori, birim: u.birim || null,
      malzeme_tipi: u.malzemeTipi || null, mamul_tipi: u.mamulTipi || null,
      // ALIŞ FİYATI (B-1c, 1.744.951): boş ("" / null) → null (fiyat eksik), sayı (0 dahil) aynen. Önceden `u.alisFiyati || 0`: eksik fiyat
      // gerçek sıfır yazılıyordu. Alan hiç yoksa (okunmadı / maskeli) satıra GİRMEZ — 036 korunan alan kuralı (yazılsaydı eski değer ezilirdi).
      olcu_tipi: u.olcuTipi || "Beden", ...(u.alisFiyati === undefined ? {} : { alis_fiyati: bosMaliNull(u.alisFiyati) }),
      alis_para_birimi: u.alisParaBirimi || "₺", satis_fiyati: u.satisFiyati || 0,
      // SATIŞ PARA BİRİMİ ALIŞTAN AYRI. Deriyi dolarla alıp ürünü euroyla satmak mümkün;
      // tek alan varken satış fiyatı ekranlarda "₺" sabitiyle basılıyordu, yani yanlış birimde.
      // `satis-para-birimi.sql` çalıştırılmadan bu alan buluta gitmez.
      satis_para_birimi: u.satisParaBirimi || "₺",
      // SEZON YILI — "İlkbahar/Yaz" tek başına hangi yılın koleksiyonu olduğunu söylemiyor.
      // Ayrı alan: sezon adıyla birleştirip tek metin yapmak ("İlkbahar/Yaz 2027"), süzgecin
      // sezona VE yıla ayrı ayrı bakmasını imkânsız kılardı.
      // `sezon-yili.sql` çalıştırılmadan buluta gitmez.
      sezon_yili: u.sezonYili || null,
      // SEZON YILI — "İlkbahar/Yaz" tek başına hangi yılın koleksiyonu olduğunu söylemiyor.
      // Ayrı alan: sezon adıyla birleştirip tek metin yapmak ("İlkbahar/Yaz 2027"), süzgecin
      // sezona VE yıla ayrı ayrı bakmasını imkânsız kılardı.
      // `sezon-yili.sql` çalıştırılmadan buluta gitmez.
      sezon_yili: u.sezonYili || null,
      tedarikci_id: u.tedarikciId || null, varsayilan_proses: u.varsayilanProses || null,
      paketleme_notu: u.paketlemeNotu || null,
      // GÖRSEL SÜTUNLARI YALNIZ KAYIT TAŞIYORSA (v1.639.0, denetim — kritik): tazeleme (v1.611) ürünleri görselsiz okuyor;
      // görseli bu cihazda olmayan (hiç yüklenmemiş ya da başka cihazın yeni eklediği) ürün düzenlenince PATCH
      // `kapak_resmi: null` gönderiyor ve buluttaki görsel KALICI siliniyordu. Alan yoksa (undefined) sütun gönderilmez —
      // PATCH dokunmaz; kullanıcı görseli silerse alan "" olur ve null gider. Toplu POST'ta eksik alan `satirlariEsitle`
      // ile null tamamlanır (yeni kayıt, görseli zaten yok).
      ...(u.kapakResmi !== undefined ? { kapak_resmi: u.kapakResmi || null } : {}),
      ...(u.renkResimleri !== undefined ? { renk_resimleri: u.renkResimleri || {} } : {}),
      recete: u.recete || [],
      // Reçetenin GERÇEKLEŞMESİ — planlanan ile fiilen tüketilen arasındaki farkın özeti.
      // Reçetenin kendisinden ayrı tutuluyor: reçete kullanıcının yazdığı TAHMİN, bu ise
      // ölçüm. İkisini aynı alanda karıştırmak, "hangisi benim yazdığım" sorusunu doğururdu.
      recete_gerceklesme: u.receteGerceklesme || {},
      fiyat_kurallari: u.fiyatKurallari || [], proses_ucretleri: u.prosesUcretleri || {},
      ozel_kodlar: u.ozelKodlar || {}, pasif: !!u.pasif,
      // STOK NO — barkod şemasının ilk dört hanesi (90 + stokNo + ...). Bir kez atanır, ürün
      // yeniden adlandırılınca DEĞİŞMEZ; basılmış etiketin geçerli kalması buna bağlı.
      // Sütun eklenmeden önce `barkod-semasi.sql` çalıştırılmalı. Okuma tarafı otomatik:
      // `stok_no` -> `stokNo` (bkz. alanAdi).
      stok_no: u.stokNo || null,
      // KDV ORANI (v1.496.0) — ürüne özel; yoksa Tanımlar'daki varsayılan. Alan YALNIZ ürün taşıyorsa
      // gönderilir: `kdv-orani.sql` çalıştırılmadan oranı olmayan ürünlerin kaydı etkilenmesin.
      ...("kdvOrani" in u ? { kdv_orani: u.kdvOrani ?? null } : {}),
      // HAMMADDE RENK / ÖLÇÜ KULLANIMI (v1.744.116, sunucu 156): alan YALNIZ ürün taşıyorsa gönderilir (156 kurulmadan sütun yok; alanı
      // bilmeyen kayıt sütuna dokunmaz). Var olan kartta sunucu bu değeri YOK SAYAR — değişiklik yalnız hy_kart_kullanim_degistir ile
      // (bayat cihaz eski değeri geri yazamaz); yeni kart açılırken burada yazılır.
      ...("renkKullanimi" in u ? { renk_kullanimi: u.renkKullanimi || null } : {}),
      ...("olcuKullanimi" in u ? { olcu_kullanimi: u.olcuKullanimi || null } : {}),
      // HARİCİ BARKODLAR (v1.542.0) — kutu/tedarikçi etiketi → renk+beden. Kdv ile aynı kural: alan YALNIZ
      // ürün taşıyorsa gönderilir; `harici-barkod.sql` çalıştırılmadan öteki ürünlerin kaydı etkilenmesin.
      ...("hariciBarkodlar" in u ? { harici_barkodlar: u.hariciBarkodlar || [] } : {}),
      ...semaDisiAlanlar(u, URUN_SUTUNLARI),
    }),
    cocuklar: [
      {
        tablo: "varyantlar",
        // Varyantın kendi kimliği yok; renk+beden birlikte tekil. Çakışma çözümü de buna göre.
        cakisma: "urun_id,renk,beden",
        anahtar: (v) => `${v.urun_id}|${v.renk}|${v.beden}`,
        cikar: (u) => (u.variants || []).map((v) => ({
          // renk_id ASIL BAĞ; renk yalnızca okunabilir önbellek. Kimlik yazılmazsa geri
          // okunduğunda kaybolur ve yeniden adlandırma tekrar metne muhtaç kalır.
          urun_id: u.id, renk: v.renk, renk_id: v.renkId || null, beden: v.beden,
          // U1 (045b): görünüm işaretli varyant kayda ASIL miktarıyla gider — yeni model sayısı eski `varyantlar.miktar`a sızmaz.
          miktar: stk2VaryantAsilMiktar(v), min_stok: v.minStok || 0,
        })),
      },
      {
        tablo: "stok_hareketleri",
        anahtar: (h) => h.id,
        cikar: (u) => (u.hareketler || []).map((h) => ({
          id: h.id, urun_id: u.id, renk: h.renk || null, beden: h.beden || null,
          miktar: h.miktar || 0, kaynak: h.kaynak || null,
          tarih: h.tarih || new Date().toISOString(),
          fis_no: h.fisNo || null, siparis_no: h.siparisNo || null, cari_id: h.cariId || null,
          uretim_id: h.uretimId || null, siparis_id: h.siparisId || null, kalem_id: h.kalemId || null,
          rezervasyon_siparis_id: h.rezervasyonSiparisId || null,
          fazla_gonderim: !!h.fazlaGonderim, aciklama: h.aciklama || null, ek: semaDisiHam(h, STOK_HAREKET_SUTUNLARI),
        })),
      },
    ],
  },

  cariler: {
    satir: (c) => ({
      id: c.id, unvan: c.unvan, tip: c.tip || null, telefon: c.telefon || null,
      vergi_no: c.vergiNo || null, adres: c.adres || null, para_birimi: c.paraBirimi || "TRY",
      resim: c.resim || null, barkod_kodu: c.barkodKodu || null,
      // CARİ KODU — kalıcı, insan okunur kimlik. `barkod_kodu` ile karıştırılmasın: o, personelin
      // atölyede okuttuğu barkod. `cari-kodu.sql` çalıştırılmadan buluta gitmez.
      kod: c.kod || null,
      bagli_prosesler: c.bagliProsesler || [], fiyat_grubu: c.fiyatGrubu || null,
      // WhatsApp numarası (13 Eylül): tabloda sütunu yok, `ek`te; okuma tarafı kök alana açıyor.
      // E-FATURA ALICI BİLGİLERİ (v1.496.0): vergi dairesi, TC kimlik no (şahıs), il, ilçe — `ek`te,
      // sütun (SQL göçü) gerekmiyor; okuma tarafı `ek`i kök alana açıyor.
      pasif: !!c.pasif, ek: {
        ...semaDisiHam(c, CARI_SUTUNLARI),
        ...(c.whatsapp ? { whatsapp: c.whatsapp } : {}), ...(c.eposta ? { eposta: c.eposta } : {}),
        ...(c.vergiDairesi ? { vergiDairesi: c.vergiDairesi } : {}), ...(c.tckn ? { tckn: c.tckn } : {}),
        ...(c.il ? { il: c.il } : {}), ...(c.ilce ? { ilce: c.ilce } : {}),
        // E-FATURA (v1.500.0): alıcı mükellef mi ("evet"/"hayir"; boş = bilinmiyor) ve posta kutusu etiketi.
        ...(c.efaturaMukellef ? { efaturaMukellef: c.efaturaMukellef } : {}), ...(c.efaturaEtiket ? { efaturaEtiket: c.efaturaEtiket } : {}),
      },
    }),
    cocuklar: [{
      tablo: "cari_hareketleri",
      anahtar: (h) => h.id,
      cikar: (c) => (c.hareketler || []).map((h) => ({
        id: h.id, cari_id: c.id, tarih: (h.tarih || "").slice(0, 10) || null,
        // `tarih` GÜN olarak kalıyor (süzgeçler, vade, sıralama ona bağlı); saat ayrı sütunda.
        // Eski kayıtlarda null — saat hiç kaydedilmemişti, uydurmak yerine boş bırakılıyor.
        zaman: h.zaman || null,
        // TUTAR (k11, 16 Aralık; 934 kullanıcı kararı: "boş mali tutar sessizce sıfıra dönüşmemeli"): eskiden `h.tutar || 0` idi —
        // okunmamış (undefined), sunucunun gizli dediği (`gizliAlanlar`) ve BOŞ (null / "") tutar yükte AÇIK SIFIR oluyordu (ölçüm k11, 932).
        // Artık: yok / gizli → sütun yüke HİÇ girmez; boş (null / "") → null gider; yalnız kullanıcının yazdığı sayı (0 dahil) aynen gider.
        // Sunucu car_yaz boş ya da eksik tutarı KR010 «sonlu bir sayı olmalı» ile reddeder, satırı değiştirmez — yeni kayıtta anlamlı ret.
        // `fisKesCariSatiri` (078), köprü (038) ve fark tabanı (025) aynı satırı kullandığından kural tek yerde.
        yon: h.yon || "Borç", ...korunanAltSutun(h, "tutar", "tutar", bosMaliNull(h.tutar)), para_birimi: h.paraBirimi || "TRY",
        odeme_sekli: h.odemeSekli || null, vade: h.vade || null, defter: h.defter || "Genel",
        fis_no: h.fisNo || null, siparis_no: h.siparisNo || null, uretim_id: h.uretimId || null,
        urun_ad: h.urunAd || null, renk: h.renk || null,
        // 7b-1 (S-1): sunucu gizli açıklamayı kaldırıp `gizli_alanlar`a "aciklama" yazar → gizliyse sütun yüke GİRMEZ (null gitseydi
        // gizli açıklamayı silerdi; sunucu KR168 bu satırı zaten reddeder — iki kat koruma). Gizli değilse bugünkü gibi (boş → null).
        ...(gizliAlanKumesi(h).has("aciklama") ? {} : { aciklama: h.aciklama || null }),
        // KALEM DETAYI `ek` İÇİNDE.
        // `beden`, `miktar`, `birim` ve `birimFiyat` uygulamada kullanılıyor ama tabloda sütunu
        // YOK — buluta hiç gitmiyordu. Yerelde fiş satırları görünüyor, sayfa yenilenip veri
        // buluttan okununca "38: +10 m" rozetleri boşalıyordu. Sütun eklemek şema göçü ister;
        // `ek` zaten bu iş için duruyordu ama boş yazılıyordu.
        // `esId` de buradan gidiyor: Muhasebe defterindeki Genel/Resmi eşleşmesi yenilemeden
        // sonra kopuyor, biri silinince diğeri yetim kalıyordu.
        ek: {
          // Elle sayılmayan HER alan (işlem tipi, çek kimliği, peşin bağı…) — v1.546.0. Aşağıdaki açık liste
          // aynı alanları null'la tamamlıyor; okuma null'ları zaten atlıyor.
          ...cariHareketSemaDisi(h),
          beden: h.beden ?? null, miktar: h.miktar ?? null, birim: h.birim || null,
          kalemParaBirimi: h.kalemParaBirimi || null, kur: h.kur ?? null, kurHedef: h.kurHedef ?? null,
          // KDV (v1.496.0): matrah + oran + KDV tutarı; `tutar` KDV dahil. Sütun değil `ek` — SQL göçü yok.
          // MALİ EK ALANLAR (934): birimFiyat, hamBirimFiyat, matrah, kdvOrani, kdvTutari, hesapTutar — `cariHareketMaliEk` (yukarıda).
          ...cariHareketMaliEk(h),
          esId: h.esId || null, siparisId: h.siparisId || null, kalemId: h.kalemId || null,
          cariAd: h.cariAd || null,
          // KİMİN YAPTIĞI. Ana sayfadaki işlem akışı "kim ne yaptı" diye soruyor; kayıtta bu bilgi
          // hiç yoktu. `ek` içine yazmak yeni sütun (SQL göçü) gerektirmiyor ve okuma tarafı
          // `ek`i zaten kayıt köküne açıyor.
          kullanici: h.kullanici || null,
          // Çek/senet ayrıntıları tek nesne hâlinde: banka, şube, no, IBAN, keşideci, kendi/cirolu.
          cek: h.cek || null,
          // PARANIN NEREYE İŞLENDİĞİ. Kullanıcı (6 Eylül): "Cari hesap hareketlerinde ödeme
          // tahsilatın nereye işlendiği bilgisi görünsün — 1000 USD ödeme, kasa TL gibi."
          // Açıklama metnine gömmek yerine ALAN olarak duruyor: metinden ayrıştırmak, açıklama
          // kullanıcı tarafından değiştirilebildiği için kırılgan olurdu.
          // `muhasebeBagId` de buradan gidiyor — kasa/cari eşleşmesi yenilemeden sonra kopuyordu.
          muhasebeBagId: h.muhasebeBagId || null,
          hesapAd: h.hesapAd || null,
          hesapPB: h.hesapPB || null,
        },
      })),
    }],
  },

  // ÇEK GÖRSELLERİ — kullanıcı (6 Eylül): "Çek resimleri SQL bağlantısı olsun."
  //
  // AYRI TABLO, ÇEK BAŞINA BİR SATIR. Görselleri `muhasebe` tekil kaydına koymak, ürün
  // görsellerinde çarptığımız duvarın aynısı olurdu (7u): tek anahtar, 5 MB, dolduğunda MUHASEBE
  // KAYDEDİLEMEZ. Ayrı tabloda her çek kendi satırında; sıkışma yok.
  //
  // YEREL TARAFTA yine çek başına ayrı anahtar (`cekgorsel:<id>`) kullanılıyor — `tabloYaz`ın
  // dördüncü parametresiyle (bkz. 040-esitle) buluta tam liste, yerele boş liste yazılıyor.
  cek_gorselleri: {
    satir: (g) => ({
      id: g.id,
      on_yuz: g.on || null,
      arka_yuz: g.arka || null,
    }),
  },

  siparisler: {
    satir: (s) => ({
      id: s.id, siparis_no: s.siparisNo, tip: s.tip, cari_id: s.cariId || null,
      tarih: s.tarih || null, teslim_tarihi: s.teslimTarihi || null, durum: s.durum || "Bekliyor",
      musteri_kodu: s.musteriKodu || null, defter_tercihi: s.defterTercihi || "Genel",
      kayit_para_birimi: s.kayitParaBirimi || null, kayit_kurlari: s.kayitKurlari || null,
      // `olusturuldu` şemada YOKTU: uygulama yazıyordu ama buluta gitmiyordu, yenileyince
      // kayboluyordu. Ona dayanan sıralamalar sessizce gün damgasına düşüyordu.
      // `tarih` kullanıcının girdiği sipariş tarihi, `olusturuldu` kaydın sisteme girdiği an —
      // ikisi farklı sorular.
      ambalaj: s.ambalaj || null, not_metni: s.not || null, olusturuldu: s.olusturuldu || null,
      ...semaDisiAlanlar(s, SIPARIS_SUTUNLARI),
    }),
    cocuklar: [{
      tablo: "siparis_kalemleri",
      anahtar: (k) => k.id,
      cikar: (s) => (s.kalemler || []).map((k, i) => ({
        id: k.id, siparis_id: s.id, urun_id: k.urunId || null, urun_ad: k.urunAd || null,
        renk: k.renk || null, beden: k.beden || null, miktar: k.miktar || 0,
        // DİKKAT: uygulamadaki alan adı `birimFiyat`, `fiyat` değil. İlk sürümde yanlış alan
        // yazıldığı için fiyatlar hep 0 gidiyordu ve geri okunduğunda `birimFiyat` tanımsız
        // kalıp sipariş kartını çökertiyordu.
        // KORUNAN MALİ ALAN (v1.744.923, 7-0a — 036 `korunanAltSutun`): kalemde fiyat yoksa (okunmadı / gizli) sütun HİÇ çıkmaz — eskiden
        // `|| 0` ile 0 gidiyor, buluttaki fiyat siliniyordu. Bütün yazma yolları (REST, alt_yaz, fis_kes, plan, teslim) bu satırı kullanır.
        // B-2 (v1.744.949, K20 Y3): `k.birimFiyat || 0` boş fiyatı (null / "") sıfıra çeviriyordu — fiyatı görmeyen kullanıcının eklediği
        // fiyatsız kalemi Yönetici başka bir alanı için kaydedince sunucuda "0 TL" oluyordu. Üç durum ayrı: alan YOK (okunmadı / gizli) →
        // sütun hiç gitmez; açık boş (null / "") → null; açık sayı (0 dahil) → aynen.
        karsilanan: k.karsilanan || 0, ...korunanAltSutun(k, "birimFiyat", "fiyat", bosMaliNull(k.birimFiyat)), para_birimi: k.paraBirimi || "TRY",
        birim: k.birim || null, planlama: k.planlama || null, ambalaj: k.ambalaj || null,
        rezervasyonlar: k.rezervasyonlar || [], sira: i,
        ...semaDisiAlanlar(k, SIPARIS_KALEM_SUTUNLARI),
      })),
    }],
  },

  uretim: {
    // Atamalar prosesIlerleme'nin İÇİNDEN çıkarılır — atölyede üç kişi aynı anda iş alıp
    // teslim ediyor, kayıt bazlı yazılması gereken asıl yer burası.
    satir: (o) => ({
      id: o.id, siparis_no: o.siparisNo, takip_kodu: o.takipKodu || null,
      urun_id: o.urunId || null, model: o.model || null, renk: o.renk || null,
      adet: o.adet || 0, beden_miktarlari: o.bedenMiktarlari || [],
      proses_ilerleme: (o.prosesIlerleme || []).map(({ atamalar, ...kalan }) => kalan),
      rezervasyon_siparis_id: o.rezervasyonSiparisId || null, ambalaj: o.ambalaj || null,
      termin: o.termin || null, asama: o.asama || "Planlandı",
      stoga_eklendi_mi: !!o.stogaEklendiMi, hurda_telafisi_mi: !!o.hurdaTelafisiMi,
      hurda_kaynak_uretim_no: o.hurdaKaynakUretimNo || null, not_metni: o.not || null,
      olusturuldu: o.olusturuldu || null,
      ...semaDisiAlanlar(o, URETIM_SUTUNLARI),
    }),
    cocuklar: [{
      tablo: "uretim_atamalari",
      anahtar: (a) => a.id,
      cikar: (o) => {
        const liste = [];
        (o.prosesIlerleme || []).forEach((p) => {
          (p.atamalar || []).forEach((a) => {
            liste.push({
              id: a.id, uretim_id: o.id, proses: p.proses, personel_id: a.personelId || null,
              beden_miktarlari: a.bedenMiktarlari || {}, miktar: a.miktar || 0,
              verildi_mi: !!a.verildiMi, verilme_tarihi: a.verilmeTarihi || null,
              tamamlandi_mi: !!a.tamamlandiMi, tamamlanma_tarihi: a.tamamlanmaTarihi || null,
              sonuc: a.sonuc || null, tamir_mi: !!a.tamirMi,
              tamir_kaynak_proses: a.tamirKaynakProses || null, tamir_sebep: a.tamirSebep || null,
              // Tamir ücreti de korunan mali alan (7-0a, kalem fiyatıyla aynı kural): kayıtta yoksa / gizliyse sütun çıkmaz.
              ...korunanAltSutun(a, "tamirUcret", "tamir_ucret", a.tamirUcret || 0), tamir_hammaddeler: a.tamirHammaddeler || [],
              // Parça barkodu: "1001-1", "1001-2". Atölyede okutulan kod bu.
              barkod: a.barkod || null,
              ...semaDisiAlanlar(a, ATAMA_SUTUNLARI),
            });
          });
        });
        return liste;
      },
    }],
  },

  stok_rezervasyonlari: {
    satir: (r) => ({
      id: r.id, urun_id: r.urunId, urun_ad: r.urunAd || null, renk: r.renk || null,
      beden: r.beden || null, birim: r.birim || null, siparis_id: r.siparisId || null,
      siparis_no: r.siparisNo || null, uretim_no: r.uretimNo || null,
      miktar: r.miktar || 0, tuketilen: r.tuketilen || 0,
      tarih: r.tarih || new Date().toISOString(),
      // Renk / ölçü kimliği (v1.744.51): yalnız sunucudan GELDİYSE geri gider — sütunu olmayan sunucuya hiç gönderilmez.
      ...(r.renkId ? { renk_id: r.renkId } : {}), ...(r.olcuId ? { olcu_id: r.olcuId } : {}),
    }),
    cocuklar: [],
  },

  onaylar: { satir: (o) => ({ id: o.id, tip: o.tip || null, veri: o, durum: o.durum || "bekliyor" }), cocuklar: [] },
  cop:     { satir: (c) => ({ id: c.id, tur: c.tur || null, baslik: c.baslik || null, veri: c, silen: c.silen || null }), cocuklar: [] },
};

