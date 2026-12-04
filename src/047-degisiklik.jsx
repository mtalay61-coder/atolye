// DEĞİŞİKLİK SAYACI — başka cihazın yazdığını anında görmek (7 Ekim 2026, v1.611.0).
//
// Kullanıcı: "Başka kullanıcıların yaptığı işlemler geç düşüyor, anında nasıl görebiliriz?" Uygulama buluttaki
// değişiklikleri yalnız AÇILIŞTA okuyordu (sohbet hariç). Supabase'de tek satırlık `degisiklik` tablosu var
// (degisiklik-sayaci.sql): her tabloya tetikleyici, yazmada o tablonun sayacını artırır. Uygulama sekme açıkken
// birkaç saniyede bir bu satırı okur; sayacı artan tabloları (kendi yazmamız değilse) buluttan yeniden çeker ve
// ekrana sessizce işler (100 `bulutDegisikligiUygula`). Gerçek zamanlı WebSocket (Supabase Realtime) yerine yoklama:
// kurulumu tek SQL, bağlantı kopması / uyku derdi yok; gecikme en çok bir yoklama aralığı.
//
// Bu dosya SAF parçaları taşır (birim testi `birim-degisiklik`); okuma/yazma 100'de.

// Bulut tablosu → uygulama alanı (state). Alt tablolar ana alana düşer: kalem değişince siparişler tazelenir.
const DEGISIKLIK_TABLO_ALANI = {
  urunler: "stok", varyantlar: "stok", stok_hareketleri: "stok",
  // Stok v2 (v1.726.0): geçişten sonra varyantlar / stok_hareketleri görünüm — sayacı v2 tabloları artırır.
  stk_varyant: "stok", stk_hareket: "stok", stk_fis: "stok", stk_renk: "stok", stk_olcu: "stok",
  cariler: "cariler", cari_hareketleri: "cariler", car_hareket: "cariler",   // car_hareket: cari v2 (v1.727.0)
  siparisler: "siparisler", siparis_kalemleri: "siparisler",
  uretim: "uretim", uretim_atamalari: "uretim",
  stok_rezervasyonlari: "stokRezervasyonlari", onaylar: "onaylar", cop: "cop",
  tanimlar: "tanimlar", muhasebe: "muhasebe", koliler: "koliler", gorevler: "gorevler",
  // Kasa & Banka v2 (v1.729.0): geçişten sonra `muhasebe` görünüm — sayacı v2 tabloları artırır.
  kas_hesap: "muhasebe", kas_hareket: "muhasebe", kas_cek: "muhasebe", kas_ayar: "muhasebe",
  faturalar: "faturalar", fis_defteri: "fisDefteri", modeller: "modeller", teklifler: "teklifler",
  // mesajlar: sohbet kendi 6 sn yoklamasıyla tazeleniyor (100); cek_gorselleri: kendi yazma yolu, nadir — burada yok.
};
// Alan → yerel anahtar (bekleyen yazma defteri bu anahtarla tutuluyor): bekleyeni olan alan TAZELENMEZ, yerel kazanır.
const DEGISIKLIK_ALAN_ANAHTARI = {
  stok: "stok:items", cariler: "cari:data", siparisler: "siparis:data", uretim: "uretim:siparisler",
  stokRezervasyonlari: "stokrez:data", onaylar: "onaylar:data", cop: "cop:data", tanimlar: "tanimlar:data",
  muhasebe: "muhasebe:data", koliler: "koli:data", gorevler: "gorev:data", faturalar: "fatura:data", teklifler: "teklif:data",
  fisDefteri: "fisdefter:data", modeller: "model:data",
};
const DEGISIKLIK_ALAN_ADI = {
  stok: "Stok", cariler: "Cariler", siparisler: "Siparişler", uretim: "Üretim", stokRezervasyonlari: "Rezervasyonlar",
  onaylar: "Onaylar", cop: "Çöp", tanimlar: "Tanımlar", muhasebe: "Kasa / Banka", koliler: "Koliler", gorevler: "Görevler",
  faturalar: "Faturalar", fisDefteri: "Fiş defteri", modeller: "Modelhane", teklifler: "Teklifler",
};
const DEGISIKLIK_YOKLAMA_MS = 8000;
const DEGISIKLIK_KENDI_YAZMA_MS = 12000;

// Sayaç farkından tazelenecek alanları çıkarır. Saf.
//   onceki/yeni: { tablo: sayı }. `sonYazma(tablo)` → bu cihazın o tabloya son yazma zamanı (ms), `simdi` → şimdi.
//   `bekleyenAnahtarlar`: bekleyen yazma defterindeki yerel anahtarlar.
// Döner: { alanlar: [...], tablolar: [...], ertelenen: [...tablolar] } — ertelenen: bizim yazmamız olabilir, bu turda
// geçilir ama "görüldü" sayılmaz; sonraki turda yazma yaşlanınca tazelenir (başka cihazın aynı andaki kaydı kaçmasın).
function degisiklikFarki(onceki, yeni, { sonYazma, simdi, bekleyenAnahtarlar } = {}) {
  const alanlar = new Set(); const tablolar = []; const ertelenen = []; const bekleyen = new Set(bekleyenAnahtarlar || []);
  Object.entries(yeni || {}).forEach(([tablo, sayi]) => {
    const alan = DEGISIKLIK_TABLO_ALANI[tablo];
    if (!alan) return;
    if (Number(sayi) === Number((onceki || {})[tablo] || 0)) return;
    // KENDİ YAZMAMIZ ALAN BAZINDA (v1.645.2 — kullanıcı tek cihazla çalışırken "Başka cihazdan güncellendi: Kasa / Banka"
    // gördü). Damga ana tablo adıyla basılıyor (urunler) ama aynı kayıt alt tabloları da (varyantlar, stok_hareketleri…)
    // yazıyor ve onların sayacı da artıyor; tablo bazında bakınca alt tablonun artışı "başka cihaz" sayılıyordu. Aynı
    // alana ait HERHANGİ bir tabloya bu cihaz son 12 sn içinde yazdıysa (ya da yazma hâlâ yoldaysa — 030
    // `bulutSonYazma` o durumda "şimdi" döner) bu turda ertelenir.
    const kendiYazma = sonYazma ? Math.max(0, ...alaninTablolari(alan).map((t) => Number(sonYazma(t)) || 0)) : 0;
    if (sonYazma && simdi != null && simdi - kendiYazma < DEGISIKLIK_KENDI_YAZMA_MS) { ertelenen.push(tablo); return; }
    const anahtar = DEGISIKLIK_ALAN_ANAHTARI[alan];
    if (anahtar && bekleyen.has(anahtar)) { ertelenen.push(tablo); return; }
    alanlar.add(alan); tablolar.push(tablo);
  });
  return { alanlar: Array.from(alanlar), tablolar, ertelenen };
}

// Bir alan için buluttan okunacak tablolar (alt tablolar dahil).
function alaninTablolari(alan) {
  return Object.entries(DEGISIKLIK_TABLO_ALANI).filter(([, a]) => a === alan).map(([t]) => t);
}

// "Görüldü" sayaçları: tazelenen ve değişmeyen tablolar yeni değeri alır, ertelenenler eski değerde kalır.
function degisiklikGoruldu(onceki, yeni, ertelenen) {
  const e = new Set(ertelenen || []);
  const sonuc = { ...(yeni || {}) };
  e.forEach((t) => { if ((onceki || {})[t] !== undefined) sonuc[t] = onceki[t]; else delete sonuc[t]; });
  return sonuc;
}

// İÇERİK AYNI MI (v1.645.7 — kullanıcı tek cihazla koli etiketi basarken "Başka cihazdan güncellendi: Koliler" gördü).
// Kendi yazmamızı SÜREYLE ayırt etmek (12 sn) yetmiyor: yoklama sekme gizliyken durur — etiket yazdırma penceresi,
// başka uygulamaya geçiş — ve dönüşte kendi kaydımızın sayaç artışı 12 sn'yi aşmış oluyor. Son kapı içerik: buluttan
// okunan hâl ekrandakiyle aynıysa hiçbir şey değişmemiştir; tazeleme ve not yapılmaz. Anahtar sırası önemsiz (jsonb
// anahtarları yeniden sıralar), `undefined` alan yok sayılır (JSON gibi). Fark çıkarsa — gerçekten başka cihaz ya da
// bulutun eklediği alan — eski davranış: tazelenir ve not çıkar. Saf.
// `bosuAt`: null / "" alanlar da yok sayılır (yazma biçiminde boş alan null, ekranda hiç yok — v1.645.11).
function kararliJson(x, bosuAt) {
  if (x === null || typeof x !== "object") return JSON.stringify(x === undefined ? null : x);
  if (Array.isArray(x)) return "[" + x.map((v) => kararliJson(v, bosuAt)).join(",") + "]";
  return "{" + Object.keys(x).filter((k) => x[k] !== undefined && !(bosuAt && (x[k] === null || x[k] === ""))).sort()
    .map((k) => JSON.stringify(k) + ":" + kararliJson(x[k], bosuAt)).join(",") + "}";
}
function degisiklikIcerikAyni(a, b) {
  try { return kararliJson(a) === kararliJson(b); } catch (e) { return false; }
}

// ÇOK SATIRLI TABLOLARDA İÇERİK KARŞILAŞTIRMASI (v1.645.11 — kullanıcı tek cihazla 1.645.9'da yine "Başka cihazdan
// güncellendi: Cariler" gördü). `degisiklikIcerikAyni` buluttan OKUNMUŞ nesneyi ekrandakiyle düz karşılaştırıyordu;
// tek satırlık tablolarda (koliler: `veri` jsonb) yeterli, ama çok satırlı tablolarda okunan nesne yazılandan farklı
// biçimde geliyor: boş sütunlar `null` (ekranda alan hiç yok), hareketlere `cariId` eklenir, `zaman` "+00:00" ile
// döner ("…Z" değil), sunucu kendi sütunlarını ekleyebilir. İçerik aynıyken hep "farklı" çıkıp not düşüyordu.
// Çözüm: iki tarafı da YAZMA biçimine (035 TABLO_SEMA `satir` + `cocuklar.cikar`) çevirip karşılaştır; yerel satırda
// olan her sütun / `ek` alanı bulutta aynı mı (boş = null = "", tarih dizgesi = aynı an). Bulutun fazladan alanı
// (sunucu sütunu) yok sayılır. Kayıt / alt kayıt kümesi farklıysa (eklenen, silinen) farklıdır. Saf (TABLO_SEMA'yı okur).
function _icerikDegeri(v) {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) { const t = Date.parse(v); return Number.isNaN(t) ? v : t; }
  // BOŞ LİSTE = BOŞ ALAN (v1.744.10 — yanlış "Başka cihazdan güncellendi: Stok"): görselsiz üründe ekrandaki kopya
  // `renkResimleri: {}` taşıyor, buluttaki sütun null (ve görselsiz okumada hiç gelmiyor); ikisi de "görsel yok" ama
  // "{}" ≠ null sayılıp her kayıttan ~12 sn sonra yanlış not çıkıyordu (ekran sınaması 7 Kasım; tanı: tabloIcerikFarki →
  // "urunler|u-ham: renk_resimleri"). Boş nesne / boş dizi null'la aynı sayılır — içerik taşımaz.
  if (typeof v === "object") { const j = kararliJson(v, true); return (j === "{}" || j === "[]") ? null : j; }
  // SAYI = AYNI SAYININ YAZISI (v1.744.11): sütun türü ile uygulamadaki tür ayrışabiliyor (ör. cari `kod`: canlıda integer,
  // eski şemada text) — 1 ile "1" aynı içerik; ekran sınamasında "cariler|c-yeni: kod" yanlış farkı.
  if (typeof v === "number") return String(v);
  return v;
}
// SUNUCU KAYIT BİLGİLERİ İÇERİK DEĞİL (v1.744.11 — canlı günlük, 8 ve 10 Kasım: "urunler|stok-mw7p3274-p56w: ek.olusturma").
// Açılış okuması `select=*` ile sunucunun kendi sütunlarını (olusturma, guncelleme…) da getirir; URUN_SUTUNLARI'nda olmadıkları
// için yazma biçiminde `ek`e düşerler. Değişiklik yoklamasındaki görselsiz okuma yalnız uygulama sütunlarını seçer → bu alan
// orada YOK. Sütunu dolu tek ürün her kayıttan sonra "değişmiş" görünüyor, yanlış "Başka cihazdan güncellendi: Stok" çıkıyordu.
// Bu alanları kullanıcı girmez, sunucu yazar: karşılaştırmada (üst düzeyde de `ek` içinde de) yok sayılır.
const SUNUCU_KAYIT_ALANLARI = new Set(["olusturma", "guncelleme", "olusturan", "guncelleyen"]);
// İlk farklı alanın adı (yoksa null). `ek.alan` biçiminde; fark tanısı için (tabloIcerikFarki).
// BULUTTA DOLU, YERELDE HİÇ OLMAYAN ALAN DA FARKTIR (v1.744.122, gerçek PG sınaması `ekran-kdv-harici-tazeleme.js` 1b). Karşılaştırma
// yalnız YEREL satırın alanlarını geziyordu: başka cihazın ilk kez girdiği alan (ör. boş kartın stok kodu → `ek.stokKodu`) yerelde
// hiç yok → "aynı" → ekrana HİÇ gelmiyordu (sonraki gerçek farka kadar). 1.744.120'de bu kör nokta tesadüfen örtülüyordu: yoklama
// kdv_orani / harici_barkodlar'ı okumadığı için o alanı dolu kartta her turda sahte fark çıkıyor, ekran yine tazeleniyordu (045'teki
// düzeltme o sahte farkı kaldırınca açığa çıktı). Şimdi iki yön: bulutun yerelde olmayan alanı DOLUYSA (boş = null = "" = {} = [] —
// `_icerikDegeri`) farktır. Hariç tutulanlar aynı: sunucu kayıt bilgileri ve uygulama dışı ürün sütunları (`atla`).
// YALNIZ ÜRÜN ANA SATIRINDA (`ikiYon`): öteki tablolarda bulut kendi sütunlarını ekliyor (ör. cari `olusturma_zamani` — birim-degisiklik
// "yazma biçiminde karşılaştırma") ve onlar yazma biçiminde `ek`e düşüp yerelde hiç yok; ürünlerde ise yoklama yalnız seçilen sütunları
// okur, açılışta görülen uygulama dışı sütunlar `URUN_DIS_SUTUNLAR` ile zaten atlanır — buluttaki fazla alan gerçek içeriktir.
function _satirFarki(yerel, bulut, atla, ikiYon) {
  if (!bulut) return "(bulutta yok)";
  const gec = (k) => SUNUCU_KAYIT_ALANLARI.has(k) || (atla && atla.has(k));
  for (const k of Object.keys(yerel)) {
    if (gec(k)) continue;
    if (k === "ek" && yerel.ek && typeof yerel.ek === "object" && !Array.isArray(yerel.ek)) {
      const be = (bulut.ek && typeof bulut.ek === "object") ? bulut.ek : {};
      for (const a of Object.keys(yerel.ek)) {
        if (gec(a)) continue;
        if (_icerikDegeri(yerel.ek[a]) !== _icerikDegeri(be[a])) return `ek.${a}`;
      }
      continue;
    }
    if (_icerikDegeri(yerel[k]) !== _icerikDegeri(bulut[k])) return k;
  }
  if (!ikiYon) return null;
  const ye = (yerel.ek && typeof yerel.ek === "object" && !Array.isArray(yerel.ek)) ? yerel.ek : {};
  for (const k of Object.keys(bulut)) {
    if (gec(k)) continue;
    if (k === "ek" && bulut.ek && typeof bulut.ek === "object" && !Array.isArray(bulut.ek)) {
      for (const a of Object.keys(bulut.ek)) { if (!gec(a) && !(a in ye) && _icerikDegeri(bulut.ek[a]) !== null) return `ek.${a}`; }
      continue;
    }
    if (!(k in yerel) && _icerikDegeri(bulut[k]) !== null) return k;
  }
  return null;
}
function _satirAyni(yerel, bulut) { return _satirFarki(yerel, bulut) === null; }
function _tabloSatirHaritasi(tablo, kayitlar) {
  const sema = TABLO_SEMA[tablo];
  const ana = new Map(); const cocuk = new Map();
  (kayitlar || []).forEach((k) => {
    if (!k || k.id === undefined) return;
    ana.set(k.id, sema.satir(k));
    (sema.cocuklar || []).forEach((c) => c.cikar(k).forEach((r) => cocuk.set(`${c.tablo}|${c.anahtar(r)}`, r)));
  });
  return { ana, cocuk };
}
// FARKIN NEDENİ (v1.744.10): yanlış "Başka cihazdan güncellendi" bildiriminin kaynağını görebilmek için ilk farkı adıyla
// döner (null = aynı): "sayı: yerel 3 / bulut 4", "stok_hareketleri|h1: miktar" gibi — değer YAZILMAZ (kayıt kimliği ve alan adı).
// Uygulama bunu "Başka cihazdan güncellendi" günlük satırına ekler; bir sonraki yanlış bildirim nedenini kendisi söyler.
function tabloIcerikFarki(tablo, yerelKayitlar, bulutKayitlar) {
  if (!TABLO_SEMA[tablo]) return degisiklikIcerikAyni(yerelKayitlar, bulutKayitlar) ? null : "içerik";
  try {
    const y = _tabloSatirHaritasi(tablo, yerelKayitlar); const b = _tabloSatirHaritasi(tablo, bulutKayitlar);
    if (y.ana.size !== b.ana.size) return `${tablo} sayısı: yerel ${y.ana.size} / bulut ${b.ana.size}`;
    if (y.cocuk.size !== b.cocuk.size) {
      const eksik = [...b.cocuk.keys()].find((k) => !y.cocuk.has(k)) || [...y.cocuk.keys()].find((k) => !b.cocuk.has(k));
      return `alt kayıt sayısı: yerel ${y.cocuk.size} / bulut ${b.cocuk.size} (ör. ${eksik})`;
    }
    // Uygulama dışı ürün sütunları (045 `URUN_DIS_SUTUNLAR`: açılışta gelir, yoklamada okunmaz) içerik sayılmaz.
    const atla = tablo === "urunler" && typeof URUN_DIS_SUTUNLAR !== "undefined" ? URUN_DIS_SUTUNLAR : null;
    // VARYANT RENK KİMLİĞİ İÇERİK DEĞİL (v1.744.20 — canlı günlük 13 Kasım 23:13, vitrin düzeltmesinden hemen sonra:
    // "varyantlar|stok-mwbuflq0-bwdl|Standart|4 MM: renk_id"; o saatte başka cihazdan kayıt yok). Stok v2'nin `varyantlar`
    // görünümü renk kimliğini yalnız "renk" türü renklerde döndürüyor (Standart / model rengi → null); ekrandaki kopyada uygulamanın
    // damgaladığı kimlik duruyor → her yoklamada fark. Kimlik ada bağlı bir önbellek: renk ADI (anahtarın parçası, `renk`
    // sütunu) karşılaştırılmaya devam eder, adı değişen varyant yine fark sayılır.
    const cocukAtla = new Set(["renk_id"]);
    // EN FAZLA 3 FARK (v1.744.20): ilk farkta durmak bir sonraki gizli farkı ancak bir sonraki yanlış bildirimde gösteriyordu
    // (vitrin → renk_id). Günlüğe hepsi birden düşsün; bildirim kararı değişmez (biri bile varsa farklı).
    const farklar = [];
    for (const [id, r] of y.ana) { const f = _satirFarki(r, b.ana.get(id), atla, tablo === "urunler"); if (f) { farklar.push(`${tablo}|${id}: ${f}`); if (farklar.length >= 3) break; } }
    if (farklar.length < 3) {
      for (const [id, r] of y.cocuk) {
        const f = _satirFarki(r, b.cocuk.get(id), id.startsWith("varyantlar|") ? cocukAtla : null);
        if (f) { farklar.push(`${id}: ${f}`); if (farklar.length >= 3) break; }
      }
    }
    return farklar.length ? farklar.join(" · ") : null;
  } catch (e) { return "karşılaştırma hatası"; }
}
function tabloIcerikAyni(tablo, yerelKayitlar, bulutKayitlar) { return tabloIcerikFarki(tablo, yerelKayitlar, bulutKayitlar) === null; }
