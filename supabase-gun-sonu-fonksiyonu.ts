// @ts-nocheck — çekirdek uygulamanın JavaScript kodundan otomatik çıkarılıyor (tipsiz).
// ================= GÜN SONU RAPORU — SUNUCU FONKSİYONU (Supabase Edge Function `gun-sonu`) =================
//
// Kullanıcı: "Sunucudan otomatik gönderilsin, uygulama açık olmasa da."
//
// BU DOSYA ÜRETİLİR: `gun-sonu-sablon.ts` + uygulamanın rapor çekirdeği (`./yap.sh` → `gun-sonu-sunucu.js`).
// Elle düzenlemeyin; şablonu ya da src/264-gun-sonu.jsx'i düzenleyip yap.sh çalıştırın. Rapor hesabı uygulamadaki
// "Gün Sonu Raporu" ekranıyla AYNI koddur; uygulamada rapor değiştiğinde bu dosyayı Supabase'e yeniden yapıştırın.
//
// ---------------------------------------------------------------------------------------------
// KURULUM (bir kez)
//   1. Supabase > Edge Functions > Create function > adı:  gun-sonu
//      Şablon kodu silin, bu dosyanın TAMAMINI yapıştırın > Deploy.
//      "Verify JWT with legacy secret" KAPALI (fonksiyon çağıranı kendisi doğruluyor).
//   2. Edge Functions > Secrets: GUN_SONU_ANAHTAR = uzun rastgele bir metin (zamanlayıcının parolası; koda girmez).
//      SMTP_SIFRE zaten `eposta` fonksiyonu için girildiyse yeterli (aynı ayar kullanılır).
//   3. SQL Editor'de `gun-sonu.sql`'i çalıştırın (gönderim kaydı tablosu + her 15 dakikada bir çağıran zamanlayıcı;
//      içindeki <PROJE> ve <GUN_SONU_ANAHTAR> yerlerini doldurun).
//   4. Uygulama: Finans › Gün Sonu Raporu › Otomatik gönderim: "her gün", saat, alıcılar. "Sunucudan şimdi gönder
//      (deneme)" ile kurulumu sınayın.
//
// ÇALIŞMA: zamanlayıcı her 15 dakikada çağırır. Fonksiyon Tanımlar'daki ayarı okur; otomatik açıksa ve İstanbul saatiyle
// belirlenen saat geçmişse, o günün raporu `gun_sonu_gonderim` tablosunda yoksa önce satırı YAZAR (gün birincil
// anahtar: iki çağrı yarışsa da yalnız biri gönderir), sonra gönderir ve sonucu satıra yazar.
// E-posta: özet metin + raporun tamamı HTML gövde + aynı rapor ek dosya (indirilip tarayıcıda açılır/yazdırılır).
// ---------------------------------------------------------------------------------------------

import { createClient } from "npm:@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-gun-sonu-anahtar",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const yanit = (durum: number, govde: unknown) =>
  new Response(JSON.stringify(govde), { status: durum, headers: { ...CORS, "Content-Type": "application/json" } });

// ---- ÇEKİRDEK: atolye-erp.jsx'ten OTOMATİK çıkarıldı (gun-sonu-sunucu.js) — ELLE DÜZENLEMEYİN ----
// Tanımlar: alisPbKodu, YAZIM_KIMLIK_ALANI, GIZLI_ALAN_ADI, GIZLI_HUCRE, gizliAlanKumesi, _gizlilikGoruldu, gizlilikGorulduIsaretle, OKUMA_ISTISNA, alanAdi, ekiKokeAc, ekAcilacak, kayitaCevir, TARIH_BICIM, SAAT_BICIM, tarihYaz, stokYuvarla, stokHareketUrunOnbellek, stokHareketUrunDizini, hareketUrunKimligi, urunAdDizinOnbellek, urunAdDizini, hareketUrunAdi, FIS_ON_EKI, fisOnEki, PDF_CIKTI_STILI, pdfCiktiBelgesi, hareketEkAlanGizliMi, GIZLI_BAKIYE, gizliBakiye, bakiyeGizliMi, cariTutarGizliMi, alanGizliMi, BOZUK_HUCRE, tutarDurumu, EKSIK_HUCRE, hesaplanamazMetni, bakiyeMetni, hareketDefterde, cariDefterHareketleri, defterKapsar, PARA_SEMBOLU, cariMutabakatBakiyesi, gunSonuGun, gunSonuGizliMi, gunSonuYuv, gunSonuPara, gunSonuPBToplam, gunSonuSonAlislar, gunSonuAlisFiyati, gunSonuVerisi, gunSonuPBMetni, GUN_SONU_HARF_BEDEN, gunSonuBedenSirala, gunSonuMatris, gunSonuMatrisBolumu, gunSonuBolumleri, fisDenetimiSorunSayisi, karsilananHTML, fisDenetimiHTML, gunSonuHTML, GS_CARI_EK_GUVENLI, GS_CARI_KOPYA_GUVENLI, GS_KASA_GUVENLI, GS_CEK_GUVENLI, gunSonuSuz, gunSonuAliciGormesi, gunSonuSatirGorur, gunSonuGirdiMaskele, gunSonuDenetimSuz, gunSonuAliciVerileri, gunSonuAlicilari, htmlKacis

function alisPbKodu(urun) {
  const ham = String((urun && urun.alisParaBirimi) || "").trim();
  if (!ham || ham === "₺" || ham === "TL" || ham === "TRY") return "TRY";
  const esleme = { "$": "USD", "€": "EUR", "£": "GBP", USD: "USD", EUR: "EUR", GBP: "GBP" };
  return esleme[ham] || ham.toUpperCase();
}

const YAZIM_KIMLIK_ALANI = "__yz";

const GIZLI_ALAN_ADI = "gizliAlanlar";

const GIZLI_HUCRE = "gizli";

function gizliAlanKumesi(kayit) {
  const l = kayit && kayit[GIZLI_ALAN_ADI];
  return new Set(Array.isArray(l) ? l.map(String) : []);
}

let _gizlilikGoruldu = false;

function gizlilikGorulduIsaretle() { _gizlilikGoruldu = true; }

const OKUMA_ISTISNA = {
  not_metni: "not", fiyat: "birimFiyat", min_stok: "minStok",
  on_yuz: "on", arka_yuz: "arka",
};

function alanAdi(sutun) {
  if (OKUMA_ISTISNA[sutun]) return OKUMA_ISTISNA[sutun];
  return sutun.replace(/_([a-z])/g, (_, h) => h.toUpperCase());
}

function ekiKokeAc(kayit) {
  const { ek, ...kalan } = kayit || {};
  return ek && typeof ek === "object" && !Array.isArray(ek) ? { ...ekAcilacak(ek), ...kalan } : kalan;
}

function ekAcilacak(ek) {
  if (!ek || typeof ek !== "object" || !(YAZIM_KIMLIK_ALANI in ek)) return ek || {};
  const { [YAZIM_KIMLIK_ALANI]: _yz, ...kalan } = ek;
  return kalan;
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

const TARIH_BICIM = new Intl.DateTimeFormat("tr-TR");

const SAAT_BICIM = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" });

function tarihYaz(deger, saatliMi) {
  if (!deger) return "";

  // SADECE GÜN olan değerler ("2026-08-30") ayrı ele alınır. JavaScript bu biçimi UTC gece
  // yarısı sayıyor; Türkiye UTC+3 olduğu için ekrana "30.08.2026 03:00" diye basılıyordu.
  // O 03:00 gerçek bir saat değil, saat dilimi çevirisinin artığı — kullanıcı haklı olarak
  // "tarih yanlış" diyordu. Cari hareketleri gün damgasıyla saklanıyor (bugunYerel), saatleri
  // yok; olmayan bir saati uydurmak yerine hiç göstermiyoruz.
  const sadeGun = /^\d{4}-\d{2}-\d{2}$/.test(String(deger).trim());
  if (sadeGun) {
    const [y, a, g] = String(deger).trim().split("-");
    return `${g}.${a}.${y}`;
  }

  const d = new Date(deger);
  if (isNaN(d.getTime())) return String(deger);
  const tarih = TARIH_BICIM.format(d);

  // SAAT ARTIK VARSAYILAN. Önceden çağıranın açıkça istemesi gerekiyordu ve 13 çağrının 9'u
  // istemiyordu; sonuçta saati kaydedilmiş bir hareket bile ekranda yalnızca günle görünüyordu.
  // Kural basitleşti: değerde saat VARSA gösterilir, yoksa gösterilmez. Gün damgaları zaten
  // yukarıda ayrılıyor, yani buraya gelen her değerin gerçek bir saati var.
  // Çağıran açıkça `false` derse yine saatsiz yazılır (dar sütunlar için).
  if (saatliMi === false) return tarih;
  return `${tarih} ${SAAT_BICIM.format(d)}`;
}

function stokYuvarla(sayi) {
  return Math.round((Number(sayi) || 0) * 1e6) / 1e6;
}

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

function hareketUrunKimligi(h, stok) {
  if (!h) return null;
  if (h.urunId) return String(h.urunId);
  if (h.id == null) return null;
  return stokHareketUrunDizini(stok).get(String(h.id)) || null;
}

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

const FIS_ON_EKI = { "Alış": "AF", "Satış": "SF", "Ödeme": "ODM", "Tahsilat": "THS" };

function fisOnEki(tip) {
  return FIS_ON_EKI[tip] || "EL";
}

const PDF_CIKTI_STILI = "html,body{margin:0;padding:0;zoom:1}body{width:794px;box-sizing:border-box;padding:24px;background:#fff;color:#33281C;" +
  "font-family:-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%;" +
  "letter-spacing:normal;word-spacing:normal;font-kerning:normal}" +
  "table{width:100%;border-collapse:collapse}th,td{padding:4px 8px;text-align:left;font-size:12px;text-transform:none;letter-spacing:normal}" +
  ".mono{font-family:'Courier New',Courier,'Liberation Mono',monospace}img{max-width:100%}";

function pdfCiktiBelgesi(govdeHTML) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=794"><style>${PDF_CIKTI_STILI}</style></head><body>${govdeHTML}</body></html>`;
}

function hareketEkAlanGizliMi(h, ad) {
  if (!h || (h[ad] !== undefined && h[ad] !== null)) return false;
  const g = gizliAlanKumesi(h);
  return g.has(ad) || g.has(`ek.${ad}`);
}

const GIZLI_BAKIYE = "__gizliBakiye";

function gizliBakiye() { const o = {}; Object.defineProperty(o, GIZLI_BAKIYE, { value: true, enumerable: false }); return o; }

function bakiyeGizliMi(b) { return !!(b && b[GIZLI_BAKIYE]); }

function cariTutarGizliMi(h) { return !!h && (h.tutar === undefined || h.tutar === null) && gizliAlanKumesi(h).has("tutar"); }

function alanGizliMi(x, alan) { return !!x && (x[alan] === undefined || x[alan] === null) && gizliAlanKumesi(x).has(alan); }

const BOZUK_HUCRE = "hatalı veri";

function tutarDurumu(x, alan = "tutar") {
  if (alanGizliMi(x, alan)) return "gizli";
  const v = x ? x[alan] : undefined;
  if (v === undefined || v === null || v === "") return "tamam";
  return Number.isFinite(Number(v)) ? "tamam" : "bozuk";
}

const EKSIK_HUCRE = "fiyat eksik";

function hesaplanamazMetni(durum) { return durum === "gizli" ? GIZLI_HUCRE : durum === "eksik" ? EKSIK_HUCRE : BOZUK_HUCRE; }

function bakiyeMetni(bakiyeler, isaretli = true) {
  if (bakiyeGizliMi(bakiyeler)) return GIZLI_HUCRE;
  const girdiler = Object.entries(bakiyeler || {});
  if (girdiler.length === 0) return "0 ₺";
  return girdiler
    .map(([pb, t]) => `${isaretli && t > 0 ? "+" : ""}${t.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb}`)
    .join(" · ");
}

function hareketDefterde(h, defter) {
  // AÇIKLAMA DA DEFTERE GÖRE (v1.682.0 — kullanıcı: "açıklamalar deftere göre değişsin; hepsi kendi tarafında görünsün"):
  // Resmi bakışında `resmiAciklama` (Resmi karşılığı), diğerlerinde asıl açıklama (Genel karşılığı).
  if (defter === "Resmi" && h && h.resmiPB && h.resmiTutar != null)
    return { ...h, tutar: h.resmiTutar, paraBirimi: h.resmiPB, aciklama: h.resmiAciklama || h.aciklama };
  return h;
}

function cariDefterHareketleri(hareketler, defter) {
  return (hareketler || []).filter((h) => defterKapsar(h.defter, defter)).map((h) => hareketDefterde(h, defter));
}

function defterKapsar(kayitDefteri, secilen) {
  if (!secilen || secilen === "Tümü") return true;
  const d = kayitDefteri || "Genel";
  return d === secilen || d === "Muhasebe";
}

const PARA_SEMBOLU = { TRY: "₺", USD: "$", EUR: "€" };

function cariMutabakatBakiyesi(cari, donem, defter) {
  const toplam = {};
  const kapsam = cariDefterHareketleri((cari && cari.hareketler) || [], defter)
    .filter((h) => String(h.tarih || "").slice(0, 10) <= donem);
  // 7b-1 (17 Aralık, M7b1-fk): kapsamda gizli tutarlı hareket varsa bakiye GİZLİ (200 `gizliBakiye`; `cariBakiyeleri` ile aynı kural,
  // 240 S-2). Eskiden `h.tutar || 0` gizliyi 0 sayıyordu: mutabakat mektubuna yanlış bakiye yazılırdı. Saf kalır (264 sunucu çekirdeği).
  if (kapsam.some(cariTutarGizliMi)) return gizliBakiye();
  kapsam
    .forEach((h) => {
      const pb = h.paraBirimi || "TRY";
      toplam[pb] = (toplam[pb] || 0) + (h.yon === "Borç" ? (h.tutar || 0) : -(h.tutar || 0));
    });
  Object.keys(toplam).forEach((pb) => { if (stokYuvarla(toplam[pb]) === 0) delete toplam[pb]; });
  return toplam;
}

function gunSonuGun(t) { return String(t || "").slice(0, 10); }

function gunSonuGizliMi(t) { return typeof t === "number" && Number.isNaN(t); }

function gunSonuYuv(t) { return gunSonuGizliMi(t) ? NaN : stokYuvarla(t); }

function gunSonuPara(t, pb, durum = "gizli") {
  if (gunSonuGizliMi(t)) return hesaplanamazMetni(durum);
  return `${(Number(t) || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb || ""}`.trim();
}

function gunSonuPBToplam(liste, tutarAl, pbAl) {
  const m = {};
  // 7b-1: kapsamdaki tek bir gizli tutar o para biriminin toplamını gizler (240 S-2) — atlanmaz, 0 sayılmaz.
  liste.forEach((x) => { const pb = pbAl(x) || "TRY"; const t = tutarAl(x); m[pb] = gunSonuGizliMi(t) || gunSonuGizliMi(m[pb]) ? NaN : stokYuvarla((m[pb] || 0) + (Number(t) || 0)); });
  return m;
}

function gunSonuSonAlislar(cariler, gun, stok) {
  const onEk = `${fisOnEki("Alış")}-`;
  const m = new Map();
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!h || !h.fisNo || !String(h.fisNo).startsWith(onEk) || gunSonuGun(h.tarih) > gun) return;
    const ad = hareketUrunKimligi(h, stok);
    const cevrildi = h.hamBirimFiyat != null && h.kalemParaBirimi;
    // 7b-1 (17 Aralık, M7b1-fk): birim fiyatı gizli alış "en son alış" adayıdır (atlanırsa bir önceki görünen fiyat son alış sanılırdı);
    // fiyatı NaN, stok tutarı da gizli olur.
    const fiyatGizli = !cevrildi && (hareketEkAlanGizliMi(h, "birimFiyat") || hareketEkAlanGizliMi(h, "hamBirimFiyat"));
    const fiyat = fiyatGizli ? NaN : Number(cevrildi ? h.hamBirimFiyat : h.birimFiyat);
    if (!ad || (!fiyatGizli && !(fiyat > 0))) return;
    const anahtar = `${gunSonuGun(h.tarih)}${h.zaman || ""}`;
    const onceki = m.get(ad);
    if (!onceki || anahtar > onceki.anahtar) m.set(ad, { anahtar, fiyat, pb: cevrildi ? h.kalemParaBirimi : (h.paraBirimi || "TRY"), kaynak: `son alış ${tarihYaz(gunSonuGun(h.tarih))}` });
  }));
  return m;
}

function gunSonuAlisFiyati(urun, gun, sonAlislar) {
  const son = urun.id ? sonAlislar.get(String(urun.id)) : null;
  if (son) return son;
  // 7b-1: kart alış fiyatı gizli (7-0b-1 maskeli ürün okuması) → "fiyat yok" değil, gizli fiyat.
  if ((urun.alisFiyati === undefined || urun.alisFiyati === null) && ["alis_fiyati", "alisFiyati", "ek.alisFiyati"].some((a) => gizliAlanKumesi(urun).has(a))) {
    return { fiyat: NaN, pb: alisPbKodu(urun), kaynak: "kart" };
  }
  const f = Number(urun.alisFiyati) || 0;
  return f > 0 ? { fiyat: f, pb: alisPbKodu(urun), kaynak: "kart" } : null;
}

function gunSonuVerisi({ gun, defter = "Tümü", cariler, muhasebe, stok, uretim }) {
  const cariAd = {}; (cariler || []).forEach((c) => { cariAd[c.id] = c.unvan; });
  const urunAd = {}; (stok || []).forEach((p) => { urunAd[p.id] = p.ad; });
  const defterUyar = (d) => defter === "Tümü" || defterKapsar(d, defter);
  // 7b-1 (937): girdi tutarı — gizli / bozuk NaN (nedeni bayrakta), aksi eski okuma (`|| 0`).
  let gizliVar = false; let bozukVar = false;
  const gsTutar = (x, alan = "tutar") => {
    const d = tutarDurumu(x, alan);
    if (d === "gizli") { gizliVar = true; return NaN; }
    if (d === "bozuk") { bozukVar = true; return NaN; }
    return Number(x[alan]) || 0;
  };

  // ---- 1) ALIŞ / SATIŞ FİŞLERİ: ürünlü cari hareketleri fiş numarasıyla gruplanır (fiş kalem kalem yazılıyor) ----
  const fisMap = new Map();
  const cariHareketleri = [];
  (cariler || []).forEach((c) => {
    cariDefterHareketleri(c.hareketler || [], defter === "Tümü" ? "Tümü" : defter)
      .filter((h) => gunSonuGun(h.tarih) === gun)
      .forEach((h) => {
        if (h.urunAd && h.fisNo) {
          const a = `${c.id}|${h.fisNo}`;
          if (!fisMap.has(a)) fisMap.set(a, { fisNo: h.fisNo, cari: c.unvan, cariTip: c.tip || "", tur: h.yon === "Borç" ? "Satış" : "Alış", kalemler: [], toplam: {}, defter: h.defter || "Genel" });
          const f = fisMap.get(a);
          // GÜNCEL AD KİMLİKTEN (v1.744.83, 074): kalem adı cari satırına işlem anında kopyalanmıştı; kart adı değişince rapor eski adı
          // gösteriyordu. Kimlik (satırdaki `urunId` ya da stok satırıyla ortak hareket kimliği) çözülürse kartın bugünkü adı; çözülmezse
          // satırdaki ad. İşlem anındaki ad `islemAdi`nda korunur (kayıt değiştirilmez).
          const ua = hareketUrunAdi(h, stok);
          // ÜRÜN BAĞI DOĞRULANAMADI (v1.744.90): kimlik çözülemediyse (satırda urunId yok, aynı kimlikli stok satırı yok) ürün TAHMİN
          // EDİLMEZ; görünen ad işlem anındaki ad + işaret, satır kendi hareket kimliğiyle ayrı tutulur (`gunSonuMatris`).
          // 7b-1 (17 Aralık, M7b1-fk): gizli tutar / birim fiyat NaN (0 değil); fişin o para birimindeki toplamı da gizli.
          const kalemTutar = gsTutar(h);
          const birimFiyatGizli = hareketEkAlanGizliMi(h, "birimFiyat");
          if (birimFiyatGizli) gizliVar = true;
          f.kalemler.push({ urun: ua.urunId ? ua.ad : `${ua.ad} (ürün bağı doğrulanamadı)`, islemAdi: ua.islemAdi, urunId: ua.urunId, hareketId: h.id != null ? String(h.id) : null, urunBagiDogrulanamadi: !ua.urunId, renk: h.renk || "", beden: h.beden || "", miktar: h.miktar || 0, birim: h.birim || "", birimFiyat: birimFiyatGizli ? NaN : (h.birimFiyat || 0), tutar: kalemTutar, pb: h.paraBirimi || "TRY" });
          const pb = h.paraBirimi || "TRY";
          f.toplam[pb] = gunSonuGizliMi(kalemTutar) || gunSonuGizliMi(f.toplam[pb]) ? NaN : stokYuvarla((f.toplam[pb] || 0) + kalemTutar);
        } else {
          // 7b-1: gizli tutar NaN, gizli açıklama "gizli" (boş açıklama sanılmasın).
          cariHareketleri.push({ cari: c.unvan, tip: h.islemTipi || (h.yon === "Borç" ? "Borç" : "Alacak"), yon: h.yon, aciklama: alanGizliMi(h, "aciklama") ? GIZLI_HUCRE : (h.aciklama || ""), fisNo: h.fisNo || "", tutar: gsTutar(h), pb: h.paraBirimi || "TRY", defter: h.defter || "Genel" });
        }
      });
  });
  const fisler = [...fisMap.values()].sort((a, b) => a.tur.localeCompare(b.tur) || a.fisNo.localeCompare(b.fisNo));

  // ---- 2) KASA / BANKA: günün hareketleri + gün sonu bakiyesi ----
  const hesaplar = [
    ...((muhasebe && muhasebe.kasalar) || []).map((h) => ({ ...h, tur: "Kasa" })),
    ...((muhasebe && muhasebe.bankalar) || []).map((h) => ({ ...h, tur: "Banka" })),
  ];
  const kasaHareketleri = [];
  const hesapBakiyeleri = hesaplar.map((h) => {
    const pb = h.paraBirimi || "TRY";
    let bakiye = 0, giris = 0, cikis = 0;
    (h.hareketler || []).filter((x) => defterUyar(x.defter)).forEach((x) => {
      const g = gunSonuGun(x.tarih);
      if (g > gun) return;
      // 7b-1 (17 Aralık, M7b1-fk): maskeli kasa / banka hareketinin tutarı NaN → gün sonu bakiyesi ve günün giriş / çıkışı gizli.
      const t = gsTutar(x);
      bakiye += x.yon === "Giriş" ? t : -t;
      if (g === gun) {
        if (x.yon === "Giriş") giris += t; else cikis += t;
        kasaHareketleri.push({ hesap: `${h.tur}: ${h.ad}`, yon: x.yon, tutar: t, pb, karsi: x.cariId ? (cariAd[x.cariId] || "") : (x.giderKartAd || (x.virmanMi ? "virman" : "")), aciklama: alanGizliMi(x, "aciklama") ? GIZLI_HUCRE : (x.aciklama || ""), fisNo: x.fisNo || "" });
      }
    });
    return { hesap: `${h.tur}: ${h.ad}`, tur: h.tur, pb, giris: gunSonuYuv(giris), cikis: gunSonuYuv(cikis), bakiye: gunSonuYuv(bakiye) };
  });

  // ---- 3) STOK: günün hareketleri (üretim ayrı başlıkta) + gün sonu miktarları ----
  const stokHareketleri = [];
  const uretimHareketleri = [];
  const sonAlislar = gunSonuSonAlislar(cariler, gun, stok);
  const stokMiktarlari = [];
  (stok || []).forEach((p) => {
    if (!p || p.kategori === "Hizmet") return;
    const hareketler = p.hareketler || [];
    hareketler.filter((x) => gunSonuGun(x.tarih) === gun).forEach((x) => {
      // `urunId` (v1.744.89): bölümler (HTML / e-posta, Excel, ekran) satırları ÜRÜN KİMLİĞİYLE gruplar (`gunSonuMatris`); `urun` görünen addır.
      const satir = { urun: p.ad, urunId: p.id, kategori: p.kategori || "", renk: x.renk || "", beden: x.beden || "", miktar: x.miktar || 0, birim: p.birim || "", kaynak: x.kaynak || "", fisNo: x.fisNo || "", cari: x.cariId ? (cariAd[x.cariId] || "") : "", siparisNo: x.siparisNo || "" };
      (x.kaynak === "Üretim" ? uretimHareketleri : stokHareketleri).push(satir);
    });
    // ÜRÜN BAŞINA TEK SATIR (v1.687.0 — kullanıcı: "stok miktarları detaysız olsun; stok miktarı, alış fiyatı ve stok
    // tutarı yeterli, renk beden gerek yok"). Miktar = renk/beden toplamı.
    const miktar = stokYuvarla(hareketler.length
      ? hareketler.filter((x) => gunSonuGun(x.tarih) <= gun).reduce((t, x) => t + (Number(x.miktar) || 0), 0)
      : (p.variants || []).reduce((t, v) => t + (Number(v.miktar) || 0), 0));
    if (!miktar) return;
    const fiyat = gunSonuAlisFiyati(p, gun, sonAlislar);
    if (fiyat && gunSonuGizliMi(fiyat.fiyat)) gizliVar = true;   // 937: alış fiyatında NaN yalnız gizliden (bozuk fiyat aday olmaz)
    stokMiktarlari.push({ urun: p.ad, urunId: p.id, kategori: p.kategori || "", miktar, birim: p.birim || "",
      fiyat: fiyat ? fiyat.fiyat : null, pb: fiyat ? fiyat.pb : "", kaynak: fiyat ? fiyat.kaynak : "",
      tutar: fiyat ? gunSonuYuv(miktar * fiyat.fiyat) : null });   // 7b-1: gizli fiyat → gizli tutar
  });
  stokMiktarlari.sort((a, b) => a.kategori.localeCompare(b.kategori, "tr") || a.urun.localeCompare(b.urun, "tr") || String(a.urunId).localeCompare(String(b.urunId)));   // aynı adlı kartlar: sıra kararlı

  // ---- 4) ÜRETİM AŞAMALARI: o gün verilen / tamamlanan proses atamaları ----
  // Model adı ÜRÜN KİMLİĞİNDEN güncel ad (v1.744.89); üretim kaydındaki `model` (oluşturulduğu andaki ad kopyası) yalnız kart bulunamazsa.
  const uretimAsamalari = [];
  (uretim || []).forEach((u) => (u.prosesIlerleme || []).forEach((pr) => (pr.atamalar || []).forEach((at) => {
    const kim = cariAd[at.personelId] || "";
    if (gunSonuGun(at.verilmeTarihi) === gun) uretimAsamalari.push({ siparisNo: u.takipKodu || u.siparisNo || "", model: urunAd[u.urunId] || u.model || "", renk: u.renk || "", proses: pr.proses, olay: "Verildi", personel: kim, miktar: at.miktar || 0 });
    if (at.tamamlandiMi && gunSonuGun(at.tamamlanmaTarihi) === gun) uretimAsamalari.push({ siparisNo: u.takipKodu || u.siparisNo || "", model: urunAd[u.urunId] || u.model || "", renk: u.renk || "", proses: pr.proses, olay: "Tamamlandı", personel: kim, miktar: at.miktar || 0 });
  })));

  // ---- 5) CARİ BAKİYELERİ ve ÇEKLER ----
  const bakiyeDefter = defter === "Tümü" ? "Genel" : defter;
  const cariBakiyeListesi = (cariler || [])
    .map((c) => ({ cari: c.unvan, tip: c.tip || "", bakiye: cariMutabakatBakiyesi(c, gun, bakiyeDefter) }))
    // 7b-1 (17 Aralık, M7b1-fk): gizli bakiye (263 → 200 `gizliBakiye`) sayılan anahtar taşımaz; listeden düşmesin.
    .filter((x) => Object.keys(x.bakiye).length > 0 || bakiyeGizliMi(x.bakiye))
    .sort((a, b) => a.tip.localeCompare(b.tip, "tr") || a.cari.localeCompare(b.cari, "tr"));
  const cekler = ((muhasebe && muhasebe.cekler) || [])
    .filter((c) => (c.durum || "Portföyde") === "Portföyde" && defterUyar(c.defter))
    // 7b-1: maskeli çekin tutarı NaN (portföy toplamı gizli olur).
    .map((c) => ({ cekNo: c.cekNo || "", banka: c.banka || "", cari: cariAd[c.cariId] || "", vade: c.vadeTarihi || "", tutar: gsTutar(c), pb: c.paraBirimi || "TRY" }))
    .sort((a, b) => String(a.vade).localeCompare(String(b.vade)));

  return {
    gun, defter, bakiyeDefter,
    nanDurumu: gizliVar ? "gizli" : bozukVar ? "bozuk" : "tamam",   // 937: NaN hücrelerin nedeni
    fisler, cariHareketleri, kasaHareketleri, hesapBakiyeleri, stokHareketleri, uretimHareketleri, uretimAsamalari,
    stokMiktarlari, cariBakiyeListesi, cekler,
    ozet: {
      satis: gunSonuPBToplam(fisler.filter((f) => f.tur === "Satış").flatMap((f) => Object.entries(f.toplam)), (x) => x[1], (x) => x[0]),
      alis: gunSonuPBToplam(fisler.filter((f) => f.tur === "Alış").flatMap((f) => Object.entries(f.toplam)), (x) => x[1], (x) => x[0]),
      kasaGiris: gunSonuPBToplam(kasaHareketleri.filter((x) => x.yon === "Giriş"), (x) => x.tutar, (x) => x.pb),
      kasaCikis: gunSonuPBToplam(kasaHareketleri.filter((x) => x.yon !== "Giriş"), (x) => x.tutar, (x) => x.pb),
      kasaBakiye: gunSonuPBToplam(hesapBakiyeleri, (x) => x.bakiye, (x) => x.pb),
      cekToplam: gunSonuPBToplam(cekler, (x) => x.tutar, (x) => x.pb),
      stokTutar: gunSonuPBToplam(stokMiktarlari.filter((x) => x.tutar != null), (x) => x.tutar, (x) => x.pb),
      uretimGiris: stokYuvarla(uretimHareketleri.filter((x) => x.miktar > 0).reduce((t, x) => t + x.miktar, 0)),
    },
  };
}

const gunSonuPBMetni = (m, durum) => (Object.keys(m || {}).length ? Object.entries(m).map(([pb, t]) => gunSonuPara(t, pb, durum)).join(" · ") : "—");

const GUN_SONU_HARF_BEDEN = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "3XL", "4XL", "5XL"];

function gunSonuBedenSirala(liste) {
  // Sıra: sayısal bedenler (sayı sırası) → harfli bedenler (XS…XL) → ötekiler (alfabetik) → bedensiz "—" en sonda.
  const sinif = (x) => (x === "—" ? 3 : !isNaN(parseFloat(x)) ? 0 : GUN_SONU_HARF_BEDEN.includes(String(x).toUpperCase()) ? 1 : 2);
  return [...liste].sort((a, b) => {
    const sa = sinif(a), sb = sinif(b);
    if (sa !== sb) return sa - sb;
    if (sa === 0) return parseFloat(a) - parseFloat(b) || String(a).localeCompare(String(b), "tr");
    if (sa === 1) return GUN_SONU_HARF_BEDEN.indexOf(String(a).toUpperCase()) - GUN_SONU_HARF_BEDEN.indexOf(String(b).toUpperCase());
    return String(a).localeCompare(String(b), "tr");
  });
}

function gunSonuMatris(liste, anahtar) {
  const m = new Map();
  const bedenler = new Set();
  (liste || []).forEach((x, sira) => {
    const alanlar = anahtar(x);
    // Kaynak satırına göre ayırma YALNIZ ürün bağı doğrulanamayan satırda (`urunBagiDogrulanamadi` — fiş kalemi, 264 gunSonuVerisi). Stok ve
    // üretim satırları kartın içinden gelir, hep `urunId` taşır. Ürün bilgisi taşımayan genel satır (matrisin kendi kullanımı / eski çağıran)
    // eskisi gibi görünen alanlarla toplanır — aynı ürün satırının bedenleri bir satırda sütun olur.
    const bag = x && x.urunId != null ? `urun:${x.urunId}`
      : x && x.urunBagiDogrulanamadi ? (x.hareketId != null ? `satir:${x.hareketId}` : `kaynak:${sira}`) : null;
    const k = JSON.stringify([bag, alanlar]);
    if (!m.has(k)) m.set(k, { alanlar, hucre: {}, toplam: 0, birim: x.birim || "", tutar: {} });
    const g = m.get(k);
    const beden = String(x.beden || "") || "—";
    bedenler.add(beden);
    g.hucre[beden] = stokYuvarla((g.hucre[beden] || 0) + (Number(x.miktar) || 0));
    g.toplam = stokYuvarla(g.toplam + (Number(x.miktar) || 0));
    // 7b-1: gizli kalem tutarı grubun o birimdeki tutarını gizler.
    if (x.tutar != null) { const pb = x.pb || "TRY"; g.tutar[pb] = gunSonuGizliMi(x.tutar) || gunSonuGizliMi(g.tutar[pb]) ? NaN : stokYuvarla((g.tutar[pb] || 0) + (Number(x.tutar) || 0)); }
  });
  return { bedenler: gunSonuBedenSirala([...bedenler]), gruplar: [...m.values()] };
}

function gunSonuMatrisBolumu(mx, basKolonlar, sonKolonlar = [], sonHucreler = () => []) {
  const say = (n) => (n ? Number(n).toLocaleString("tr-TR") : "");
  const kolonlar = [...basKolonlar, ...mx.bedenler.map((bd) => [bd, 1]), ["Toplam", 1], ...sonKolonlar];
  const satirlar = mx.gruplar.map((g) => [...g.alanlar, ...mx.bedenler.map((bd) => say(g.hucre[bd])),
    `${Number(g.toplam).toLocaleString("tr-TR")} ${g.birim}`.trim(), ...sonHucreler(g)]);
  return { kolonlar, satirlar };
}

function gunSonuBolumleri(v) {
  const sonuc = [];
  const b = (baslik, kolonlar, satirlar) => sonuc.push({ baslik, kolonlar, satirlar });
  const bm = (baslik, x) => b(baslik, x.kolonlar, x.satirlar);
  bm("Alış / Satış fişleri", gunSonuMatrisBolumu(
    gunSonuMatris(v.fisler.flatMap((f) => f.kalemler.map((k) => ({ ...k, f }))), (k) => [k.f.tur, k.f.fisNo, k.f.cari, k.urun, k.renk]),
    [["Tür"], ["Fiş No"], ["Cari"], ["Ürün"], ["Renk"]], [["Tutar", 1]], (g) => [gunSonuPBMetni(g.tutar, v.nanDurumu)]));
  b("Tahsilat / ödeme ve diğer cari hareketleri", [["Cari"], ["İşlem"], ["Açıklama"], ["Borç", 1], ["Alacak", 1]],
    v.cariHareketleri.map((x) => [x.cari, x.tip, x.aciklama, x.yon === "Borç" ? gunSonuPara(x.tutar, x.pb, v.nanDurumu) : "", x.yon !== "Borç" ? gunSonuPara(x.tutar, x.pb, v.nanDurumu) : ""]));
  b("Kasa / banka hareketleri", [["Hesap"], ["Karşı taraf"], ["Açıklama"], ["Giriş", 1], ["Çıkış", 1]],
    v.kasaHareketleri.map((x) => [x.hesap, x.karsi, x.aciklama, x.yon === "Giriş" ? gunSonuPara(x.tutar, x.pb, v.nanDurumu) : "", x.yon !== "Giriş" ? gunSonuPara(x.tutar, x.pb, v.nanDurumu) : ""]));
  bm("Üretim — stok hareketleri", gunSonuMatrisBolumu(gunSonuMatris(v.uretimHareketleri, (x) => [x.urun, x.renk, x.siparisNo, x.fisNo]),
    [["Ürün"], ["Renk"], ["Sipariş"], ["Fiş"]]));
  b("Üretim — proses atamaları", [["Sipariş"], ["Model"], ["Proses"], ["Olay"], ["Personel"], ["Miktar", 1]],
    v.uretimAsamalari.map((x) => [x.siparisNo, `${x.model} ${x.renk}`.trim(), x.proses, x.olay, x.personel, x.miktar.toLocaleString("tr-TR")]));
  bm("Diğer stok hareketleri", gunSonuMatrisBolumu(gunSonuMatris(v.stokHareketleri, (x) => [x.urun, x.renk, x.kaynak, x.cari, x.fisNo]),
    [["Ürün"], ["Renk"], ["Kaynak"], ["Cari"], ["Fiş"]]));
  b("Kasa ve banka bakiyeleri (gün sonu)", [["Hesap"], ["Giriş", 1], ["Çıkış", 1], ["Bakiye", 1]],
    v.hesapBakiyeleri.map((x) => [x.hesap, gunSonuPara(x.giris, x.pb, v.nanDurumu), gunSonuPara(x.cikis, x.pb, v.nanDurumu), gunSonuPara(x.bakiye, x.pb, v.nanDurumu)]));
  b("Portföydeki çekler (bugünkü durum)", [["Vade"], ["Çek No"], ["Banka"], ["Cari"], ["Tutar", 1]],
    v.cekler.map((x) => [x.vade ? tarihYaz(x.vade) : "", x.cekNo, x.banka, x.cari, gunSonuPara(x.tutar, x.pb, v.nanDurumu)]));
  b(`Cari bakiyeleri (gün sonu, ${v.bakiyeDefter} defter)`, [["Cari"], ["Tip"], ["Bakiye (+ bize borçlu / − bizden alacaklı)", 1]],
    v.cariBakiyeListesi.map((x) => [x.cari, x.tip, bakiyeMetni(x.bakiye)]));
  b("Stok (gün sonu)", [["Kategori"], ["Ürün"], ["Miktar", 1], ["Alış fiyatı", 1], ["Stok tutarı", 1]],
    v.stokMiktarlari.map((x) => [x.kategori, x.urun, `${x.miktar.toLocaleString("tr-TR")} ${x.birim}`,
      x.fiyat != null ? `${gunSonuPara(x.fiyat, x.pb, v.nanDurumu)} (${x.kaynak})` : "fiyat yok", x.tutar != null ? gunSonuPara(x.tutar, x.pb, v.nanDurumu) : ""]));
  return sonuc;
}

function fisDenetimiSorunSayisi(d) {
  if (!d) return 0;
  const n = (x) => Number(x) || 0;
  return n(d.fissizCari && d.fissizCari.kuraldanSonra) + n(d.fissizKasa && d.fissizKasa.kuraldanSonra)
    + (d.satirsizFis || []).length + (d.iptalTutarsiz || []).length + (d.tutarFarki || []).length;
}

function karsilananHTML(k) {
  if (!k) return "";
  const e = htmlKacis;
  const n = (x) => Number(x && x.sayi) || 0;
  const liste = (x, bicim) => ((x && x.ornek) || []).map((o) => e(bicim(o))).join("<br/>");
  const bolum = (renk, baslik, x, bicim) => !n(x) ? "" :
    `<div style="margin-top:6px;font-size:11px"><b style="color:${renk}">${e(baslik)} (${e(n(x))})</b><br/>${liste(x, bicim)}${n(x) > ((x.ornek || []).length) ? `<br/>… ve ${e(n(x) - x.ornek.length)} tane daha` : ""}</div>`;
  return `<div style="margin-top:8px;font-size:11px"><b>Sipariş karşılananı</b> — hayalet ${e(n(k.hayalet))} · hareketle farklı ${e(n(k.fark))} · bugün düzeltilen ${e(n(k.duzeltme))}</div>`
    + bolum("#B3261E", "Karşılanan stok hareketleriyle uyuşmuyor", k.fark, (o) => `${o.siparisNo || "?"} · kalem ${o.kalem}: karşılanan ${o.karsilanan}, hareket ${o.hareket}`)
    + bolum("#B26A00", "Hareketi olmayan karşılanan (hayalet — sıfırlanmadı)", k.hayalet, (o) => `${o.siparisNo || "?"} · kalem ${o.kalem}: ${o.karsilanan}`)
    + bolum("#B26A00", "Bugün bir fiş işleminin değiştirdiği önceki fark", k.duzeltme, (o) => `${o.fisNo || "?"} · kalem ${o.kalem}: ${o.onceki} → ${o.yeni} (hareket ${o.hesap}${o.tur === "hayalet_korundu" ? ", hayalet korundu" : ""})${o.eden ? ` — ${o.eden}` : ""}`);
}

function fisDenetimiHTML(d) {
  if (!d) return "";
  const e = htmlKacis;
  const sorun = fisDenetimiSorunSayisi(d);
  const g = d.gun || {};
  const k = g.kesilen || {};
  const satir = (baslik, liste, bicim) => (liste || []).length === 0 ? "" :
    `<div style="margin-top:6px;font-size:11px"><b style="color:#B3261E">${e(baslik)} (${liste.length})</b><br/>${liste.map((x) => e(bicim(x))).join("<br/>")}</div>`;
  const fissiz = (ad, x) => !x || !Number(x.sayi) ? "" : `<div style="margin-top:6px;font-size:11px">${Number(x.kuraldanSonra) ? `<b style="color:#B3261E">` : "<span>"}Fişsiz ${e(ad)} satırı: ${e(x.sayi)}${Number(x.kuraldanSonra) ? ` — ${e(x.kuraldanSonra)} tanesi kurallar açıldıktan SONRA</b>` : " (kurallar açılmadan önceki eski kayıtlar)</span>"}</div>`;
  return `
    <h3 style="margin:18px 0 6px;font-size:14px;border-bottom:2px solid ${sorun ? "#B3261E" : "#2F6B4F"};padding-bottom:3px">Fiş defteri denetimi
      <span style="font-weight:700;font-size:11px;color:${sorun ? "#B3261E" : "#2F6B4F"}">${sorun ? `${sorun} sorun` : "temiz"}</span></h3>
    <div style="font-size:11px">Bugün kesilen: ${e(k.stok || 0)} stok fişi, ${e(k.para || 0)} para fişi · iptal edilen: ${e((g.iptal || []).length)}${d.kuralAcik ? "" : " · kurallar henüz kapalı"}</div>
    ${fissiz("cari", d.fissizCari)}${fissiz("kasa", d.fissizKasa)}
    ${satir("Satırsız fiş", d.satirsizFis, (x) => `${x.fisNo} · ${x.tur}`)}
    ${satir("İptal edilmiş fişin geçerli satırı", d.iptalTutarsiz, (x) => `${x.fisNo} · ${x.tur} (stok ${x.stok}, cari ${x.cari}, kasa ${x.kasa})`)}
    ${satir("Başlık tutarı satırlardan farklı", d.tutarFarki, (x) => (x.tutarGizli ? `${x.fisNo} · ${x.tur}: başlık ve satır tutarı farklı (tutar gizli)` : `${x.fisNo} · ${x.tur}: başlık ${x.baslik}, satırlar ${x.satirlar}`))}
    ${karsilananHTML(d.karsilanan)}
    ${(g.iptal || []).length ? `<div style="margin-top:6px;font-size:11px;color:#555"><b>Bugün iptal edilen fişler</b><br/>${g.iptal.map((x) => e(`${x.fisNo} · ${x.tur}${x.sebep ? ` — ${x.sebep}` : ""}${x.eden ? ` (${x.eden})` : ""}`)).join("<br/>")}</div>` : ""}
  `;
}

function gunSonuHTML(v, firma, hazirlanma = new Date().toLocaleString("tr-TR"), yalnizUst = false) {
  const e = htmlKacis;
  const f = firma || {};
  const tablo = (baslik, kolonlar, satirlar, bosMetin = "Kayıt yok") => `
    <h3 style="margin:18px 0 6px;font-size:14px;border-bottom:2px solid #2F6B4F;padding-bottom:3px">${e(baslik)} <span style="font-weight:400;color:#777;font-size:11px">(${satirlar.length})</span></h3>
    ${satirlar.length === 0 ? `<div style="font-size:11px;color:#888">${e(bosMetin)}</div>` : `<table><thead><tr>${kolonlar.map(([k, sag]) => `<th style="border-bottom:1px solid #999;font-size:11px;${sag ? "text-align:right" : ""}">${e(k)}</th>`).join("")}</tr></thead><tbody>
    ${satirlar.map((s) => `<tr>${s.map((h, i) => `<td style="border-bottom:1px solid #eee;font-size:11px;${kolonlar[i][1] ? "text-align:right;white-space:nowrap" : ""}">${e(h)}</td>`).join("")}</tr>`).join("")}</tbody></table>`}`;
  const o = v.ozet;
  const kutu = (b, d) => `<td style="border:1px solid #ddd;padding:6px;vertical-align:top"><div style="font-size:10px;color:#777">${e(b)}</div><div style="font-weight:700;font-size:12px">${e(d)}</div></td>`;
  return `
    <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2F6B4F;padding-bottom:6px">
      <div><div style="font-size:18px;font-weight:800">${e(f.unvan || "")}</div><div style="font-size:15px">Gün Sonu Raporu — ${e(tarihYaz(v.gun))}</div></div>
      <div style="font-size:10px;color:#666;text-align:right">Defter: ${e(v.defter)}${v.defter === "Tümü" ? ` (bakiyeler ${e(v.bakiyeDefter)})` : ""}<br/>Hazırlanma: ${e(hazirlanma)}</div>
    </div>
    <table style="margin-top:10px"><tr>
      ${kutu("Satış", gunSonuPBMetni(o.satis, v.nanDurumu))}${kutu("Alış", gunSonuPBMetni(o.alis, v.nanDurumu))}${kutu("Kasa/Banka giriş", gunSonuPBMetni(o.kasaGiris, v.nanDurumu))}${kutu("Kasa/Banka çıkış", gunSonuPBMetni(o.kasaCikis, v.nanDurumu))}
    </tr><tr>
      ${kutu("Kasa + Banka gün sonu", gunSonuPBMetni(o.kasaBakiye, v.nanDurumu))}${kutu("Portföydeki çekler", gunSonuPBMetni(o.cekToplam, v.nanDurumu))}${kutu("Stok tutarı (alış fiyatıyla)", gunSonuPBMetni(o.stokTutar, v.nanDurumu))}${kutu("Üretimden stoğa giriş", `${o.uretimGiris.toLocaleString("tr-TR")}`)}
    </tr></table>
    ${yalnizUst ? "" : gunSonuBolumleri(v).map((x) => tablo(x.baslik, x.kolonlar, x.satirlar)).join("")}
    ${yalnizUst ? "" : fisDenetimiHTML(v.fisDenetimi)}
  `;
}

const GS_CARI_EK_GUVENLI = ["beden", "miktar", "birim", "kalemParaBirimi", "esId", "siparisId", "kalemId", "cariAd", "kullanici", "muhasebeBagId",
  "hesapAd", "hesapPB", "islemTipi", "uretimFisAdi", "giderKartId", "karsiCariId", "cekId", "cekNo", "bolumId", "demirbasId", "faturaNo", "faturaId",
  "yazimKimligi", "urunId", "renkId"];

const GS_CARI_KOPYA_GUVENLI = [...GS_CARI_EK_GUVENLI, "id", "cariId", "tarih", "zaman", "yon", "paraBirimi", "odemeSekli", "vade", "defter", "fisNo",
  "siparisNo", "uretimId", "urunAd", "renk", "fisId", "surum"];

const GS_KASA_GUVENLI = ["id", "hesapId", "iptal", "tarih", "zaman", "yon", "tip", "islemTipi", "defter", "kullanici", "fisNo", "fisId", "cariId",
  "cariAd", "muhasebeBagId", "cekId", "cekNo", "giderKartId", "karsiCariId", "virmanMi", "paraBirimi", "hesapAd", "hesapPB", "bolumId", "demirbasId",
  "faturaNo", "faturaId", "yazimKimligi", "esId", "odemeSekli", "vade", "siparisId", "siparisNo", "uretimId", "surum"];

const GS_CEK_GUVENLI = ["id", "tip", "cekNo", "cariId", "cariAd", "vadeTarihi", "paraBirimi", "cariPB", "banka", "sube", "iban", "kesideci",
  "sahiplik", "durum", "defter", "kullanici", "tarih", "zaman", "bankaId", "bankaAd", "surum"];

function gunSonuSuz(x, guvenli) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return x;
  const r = {}; const gizli = new Set(Array.isArray(x.gizliAlanlar) ? x.gizliAlanlar.map(String) : []);
  Object.keys(x).forEach((k) => {
    if (k === "gizliAlanlar") return;
    if (guvenli.includes(k)) r[k] = x[k]; else gizli.add(k);
  });
  r.gizliAlanlar = [...gizli].sort();
  return r;
}

function gunSonuAliciGormesi(tanimlar, eposta) {
  const yok = { c: false, a: false, s: false };
  const t = tanimlar || {};
  if (t.girisAktifMi !== true || !Array.isArray(t.kullanicilar)) return yok;
  const e = String(eposta || "").trim().toLowerCase();
  if (!e) return yok;
  const tr = { "Ç": "C", "Ğ": "G", "I": "I", "İ": "I", "Ö": "O", "Ş": "S", "Ü": "U", "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u" };
  for (const k of t.kullanicilar) {
    let aday = String((k && k.eposta) || "").toLowerCase();
    if (!aday) aday = `${String((k && k.kullaniciAdi) || "").split("").map((h) => tr[h] || h).join("").toLowerCase().replace(/[^a-z0-9._-]/g, "")}@atolye.local`;
    if (aday !== e) continue;
    if (k.rol === "Yönetici") return { c: true, a: true, s: true };
    const f = (k.yetkiler && k.yetkiler.fiyat) || {};
    return { c: f.cariGor === true, a: f.alisGor === true, s: f.satisGor === true };
  }
  return yok;
}

function gunSonuSatirGorur(fisId, g, fisTur) {
  if (!g.c) return false;
  if (!fisId) return true;
  if (g.a && g.s) return true;
  const f = fisTur && typeof fisTur.get === "function" ? fisTur.get(String(fisId)) : null;
  if (!f) return g.a && g.s;
  if (f.aile === "stok") return f.onek === "AF" ? g.a : f.onek === "SF" ? g.s : g.a && g.s;
  if (f.aile === "para") return f.tur === "Alış" ? g.a : f.tur === "Satış" ? g.s : true;
  return g.a && g.s;
}

function gunSonuGirdiMaskele({ cariler, muhasebe, stok }, g, bayrak, fisTur) {
  let c2 = cariler; let m2 = muhasebe; let s2 = stok;
  if (bayrak && bayrak.cari) {
    c2 = (cariler || []).map((c) => ({ ...c, hareketler: (c.hareketler || []).map((h) => (gunSonuSatirGorur(h && h.fisId, g, fisTur) ? h : gunSonuSuz(h, GS_CARI_KOPYA_GUVENLI))) }));
    const hesap = (h) => ({ ...h, hareketler: (h.hareketler || []).map((x) => (gunSonuSatirGorur(x && (x.fisId || x.fisNo), g, fisTur) ? x : gunSonuSuz(x, GS_KASA_GUVENLI))) });
    m2 = { ...(muhasebe || {}), kasalar: ((muhasebe && muhasebe.kasalar) || []).map(hesap), bankalar: ((muhasebe && muhasebe.bankalar) || []).map(hesap),
      cekler: ((muhasebe && muhasebe.cekler) || []).map((k) => (g.c ? k : gunSonuSuz(k, GS_CEK_GUVENLI))) };
  }
  if (bayrak && bayrak.urunler && !(g.a && g.s)) {
    s2 = (stok || []).map((p) => {
      if (!p || typeof p !== "object") return p;
      const r = { ...p }; const gizli = new Set(Array.isArray(p.gizliAlanlar) ? p.gizliAlanlar : []);
      const kaldir = (alan) => { if (alan in r) { delete r[alan]; } gizli.add(alan); };
      if (!g.a) kaldir("alisFiyati");
      if (!g.s) { kaldir("satisFiyati"); kaldir("fiyatKurallari"); }
      r.gizliAlanlar = [...gizli].sort();
      return r;
    });
  }
  return { cariler: c2, muhasebe: m2, stok: s2 };
}

function gunSonuDenetimSuz(d, gor) {
  if (!d || typeof d !== "object" || gor == null || gor === "CAS") return d;
  const ornekSuz = (x) => (x && typeof x === "object" ? { ...x, ornek: (Array.isArray(x.ornek) ? x.ornek : []).map((o) => {
    const k = { ...(o || {}) }; delete k.tutar; return { ...k, tutarGizli: true }; }) } : x);
  const g = d.gun && typeof d.gun === "object" ? d.gun : null;
  return {
    ...d,
    fissizCari: ornekSuz(d.fissizCari),
    fissizKasa: ornekSuz(d.fissizKasa),
    tutarFarki: (Array.isArray(d.tutarFarki) ? d.tutarFarki : []).map((x) => { const k = { ...(x || {}) }; delete k.baslik; delete k.satirlar; return { ...k, tutarGizli: true }; }),
    ...(g ? { gun: { ...g, iptal: (Array.isArray(g.iptal) ? g.iptal : []).map((x) => { const k = { ...(x || {}) }; delete k.sebep; return k; }) } } : {}),
  };
}

function gunSonuAliciVerileri({ gun, defter, cariler, muhasebe, stok, uretim, tanimlar, alicilar, bayrak, fisTur }) {
  if (!bayrak || (!bayrak.cari && !bayrak.urunler)) return [{ alicilar: [...(alicilar || [])], gor: null, veri: gunSonuVerisi({ gun, defter, cariler, muhasebe, stok, uretim }) }];
  const gruplar = new Map();
  (alicilar || []).forEach((e) => {
    const g = gunSonuAliciGormesi(tanimlar, e);
    const ad = `${g.c ? "C" : ""}${g.a ? "A" : ""}${g.s ? "S" : ""}`;
    if (!gruplar.has(ad)) gruplar.set(ad, { g, alicilar: [] });
    gruplar.get(ad).alicilar.push(e);
  });
  return [...gruplar.entries()].map(([ad, x]) => {
    const m = gunSonuGirdiMaskele({ cariler, muhasebe, stok }, x.g, bayrak, fisTur);
    return { alicilar: x.alicilar, gor: ad, veri: gunSonuVerisi({ gun, defter, cariler: m.cariler, muhasebe: m.muhasebe, stok: m.stok, uretim }) };
  });
}

function gunSonuAlicilari(ayar) {
  return String((ayar && ayar.alicilar) || "").split(/[,;\s]+/).map((x) => x.trim()).filter((x) => /@/.test(x));
}

function htmlKacis(v) {
  return String(v == null ? "" : v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
}
// ---- ÇEKİRDEK SONU ----


// İstanbul'un şu anki günü ve dakikası (sunucu UTC'de çalışır).
function istanbulSimdi() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { gun: `${p.year}-${p.month}-${p.day}`, dakika: Number(p.hour) * 60 + Number(p.minute), metin: `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}` };
}

// PostgREST 1000 satır sınırı: sayfa sayfa okunur (uygulamadaki `supabaseTumSatirlar` gibi).
async function tumSatirlar(db, tablo: string, sutunlar = "*") {
  const hepsi = [];
  for (let bas = 0; ; bas += 1000) {
    const { data, error } = await db.from(tablo).select(sutunlar).range(bas, bas + 999);
    if (error) throw new Error(`${tablo} okunamadı: ${error.message}`);
    hepsi.push(...(data || []));
    if (!data || data.length < 1000) return hepsi;
  }
}

// Uygulamadaki okuma (045 `supabasedenOku`) ile aynı biçime: alt tablolar ana kayda, `ek` köke.
async function veriOku(db) {
  const grupla = (satirlar, alan) => { const m = new Map(); satirlar.forEach((s) => { const a = s[alan]; if (!m.has(a)) m.set(a, []); m.get(a).push(s); }); return m; };
  const [tanimS, muhasebeS, cariS, cariHS, urunS, varyantS, stokHS, uretimS, atamaS] = await Promise.all([
    db.from("tanimlar").select("veri").eq("id", "tekil").maybeSingle(),
    db.from("muhasebe").select("veri").eq("id", "tekil").maybeSingle(),
    tumSatirlar(db, "cariler"),
    tumSatirlar(db, "cari_hareketleri"),
    tumSatirlar(db, "urunler", "id,ad,kategori,birim,alis_fiyati,alis_para_birimi,ek"),
    tumSatirlar(db, "varyantlar", "urun_id,renk,beden,miktar"),
    tumSatirlar(db, "stok_hareketleri"),
    tumSatirlar(db, "uretim"),
    tumSatirlar(db, "uretim_atamalari"),
  ]);
  const cariHMap = grupla(cariHS, "cari_id");
  const cariler = cariS.map((c) => ({
    ...kayitaCevir(c), ...(c.ek || {}),
    hareketler: (cariHMap.get(c.id) || []).map((h) => {
      const k = kayitaCevir(h); const ek = k.ek || {}; delete k.ek;
      Object.entries(ek).forEach(([a, d]) => { if (d !== null && d !== undefined) k[a] = d; });
      return k;
    }),
  }));
  const varyantMap = grupla(varyantS, "urun_id");
  const stokHMap = grupla(stokHS, "urun_id");
  const stok = urunS.map((u) => ({
    ...ekiKokeAc(kayitaCevir(u)),
    variants: (varyantMap.get(u.id) || []).map((v) => ({ renk: v.renk, beden: v.beden, miktar: Number(v.miktar) || 0 })),
    hareketler: (stokHMap.get(u.id) || []).map((h) => ekiKokeAc(kayitaCevir(h))),
  }));
  const atamaMap = grupla(atamaS, "uretim_id");
  const uretim = uretimS.map((o) => {
    const atamalar = atamaMap.get(o.id) || [];
    return { ...ekiKokeAc(kayitaCevir(o)), prosesIlerleme: (o.proses_ilerleme || []).map((p) => ({ ...p, atamalar: atamalar.filter((a) => a.proses === p.proses).map((a) => ekiKokeAc(kayitaCevir(a))) })) };
  });
  // ALICININ YETKİSİ (7b-1, 937): service_role maskesiz okur — bu, alıcıya maskesiz rapor verme gerekçesi DEĞİL. Sunucudaki mali gizlilik
  // bayrakları ve fiş türleri (satır görme kuralı için) okunur; rapor her alıcı grubunun görmesiyle yeniden hesaplanır (264
  // gunSonuAliciVerileri). Bayrak tablosu yoksa (paket kurulmamış) maske yok — bugünkü davranış; başka okuma hatası raporu durdurur (938). Fiş türleri okunamazsa fişli satır a ∧ s ister.
  // 938 turu: bayrak okunamazsa artık "kapalı" SAYILMAZ (eskiden her hata yutuluyor, rapor herkese maskesiz gidiyordu — K15 yerel
  // tabanda service_role hakkı eksikken bunu gösterdi). Yalnız "tablo yok" (42P01 / PostgREST PGRST205: paket kurulmamış) maskesiz
  // sayılır; başka her hata raporu durdurur (gönderim kaydına HATA yazılır, kimseye gitmez).
  const bayrak = { cari: false, urunler: false };
  const { data: mgV, error: mgH } = await db.from("mali_gizlilik").select("tablo,etkin");
  if (mgH && !/^(42P01|PGRST205)$/.test(String(mgH.code || ""))) throw new Error(`mali gizlilik bayrağı okunamadı — rapor gönderilmedi: ${mgH.message}`);
  if (!mgH && Array.isArray(mgV)) mgV.forEach((x) => { if (x && x.etkin === true && (x.tablo === "cari" || x.tablo === "urunler")) bayrak[x.tablo] = true; });
  let fisTur = null;
  if (bayrak.cari) {
    // SATIRIN FİŞİ (938 turu düzeltmesi): `cari_hareketleri` eski uyumluluk görünümünde `fis_id` YOK → 937'de her satır "fişsiz" sayılıyor,
    // S-3 satır kuralı (satış satırı s, alış satırı a ister) gün sonunda hiç uygulanmıyordu (K15 gerçek PostgreSQL'de gösterdi; birim
    // testinin sahte verisi fis_id taşıdığı için görünmemişti). Bağ `car_hareket`'ten kimlikle okunur; okunamazsa rapor DURUR (tumSatirlar
    // hata fırlatır) — bağsız göndermek fişli satırı fişsiz gibi açardı.
    const fisBag = new Map((await tumSatirlar(db, "car_hareket", "id,fis_id")).filter((x) => x && x.fis_id).map((x) => [String(x.id), String(x.fis_id)]));
    cariler.forEach((c) => (c.hareketler || []).forEach((h) => { const f = fisBag.get(String(h.id)); if (f) h.fisId = f; }));
    try { fisTur = new Map((await tumSatirlar(db, "stk_fis", "id,aile,onek,tur")).map((f) => [String(f.id), f])); } catch { fisTur = null; }
  }
  // FİŞ DEFTERİ GECE DENETİMİ (v1.741.0, stok-v2/fis-gece-denetimi.sql): işlev kurulmamışsa (ya da hata verirse) rapor bölümsüz
  // gider — denetim raporu durdurmaz.
  let fisDenetimi = null;
  try {
    const { data, error } = await db.rpc("fis_gece_denetimi", { p_gun: null });
    if (!error && data) fisDenetimi = data;
  } catch { /* kurulmamış */ }
  return { tanimlar: (tanimS.data && tanimS.data.veri) || {}, muhasebe: (muhasebeS.data && muhasebeS.data.veri) || {}, cariler, stok, uretim, fisDenetimi, bayrak, fisTur };
}

// KONU SATIRI GÜVENLİ (v1.724.2 — kullanıcı, Gmail'de ham MIME görünen gün sonu raporu: "Gün sonu raporu bozuldu"). denomailer
// 1.6.0 konuyu `=?utf-8?Q?…?=` ile kodlarken 76. karakterde yumuşak satır sonu ("=\r\n") koyuyor; başlık satırının devamı
// boşlukla başlamadığı için posta sunucusu başlıkları orada bitmiş sayıyor, gövde ve ekler ham metin olarak görünüyor. Firma
// ünvanı uzayınca (Talay Ayakkabı Tekstil İnşaat San Tic Ltd Şti) konu bu sınırı aştı. Konu ASCII'ye çevrilir (ğ→g, ş→s, ı→i…)
// ve 60 karakterle sınırlanır: ASCII metin kodlanınca uzamaz, 60 + 12 sarmalayıcı < 76. Kelime ortasından kesmez.
const TR_ASCII: Record<string, string> = { "ç": "c", "Ç": "C", "ğ": "g", "Ğ": "G", "ı": "i", "İ": "I", "ö": "o", "Ö": "O", "ş": "s", "Ş": "S", "ü": "u", "Ü": "U", "—": "-", "–": "-", "·": "-", "’": "'", "“": "\"", "”": "\"" };
function konuGuvenli(konu: string, enFazla = 60): string {
  const ascii = String(konu || "").split("").map((h) => TR_ASCII[h] ?? (h.charCodeAt(0) < 128 ? h : "-")).join("").replace(/\s+/g, " ").trim();
  if (ascii.length <= enFazla) return ascii;
  const kesik = ascii.slice(0, enFazla);
  const bosluk = kesik.lastIndexOf(" ");
  return (bosluk > enFazla - 20 ? kesik.slice(0, bosluk) : kesik).trim();
}

function base64Utf8(metin: string) {
  const bayt = new TextEncoder().encode(metin);
  let ikili = "";
  for (let i = 0; i < bayt.length; i += 0x8000) ikili += String.fromCharCode(...bayt.subarray(i, i + 0x8000));
  return btoa(ikili);
}

async function raporGonder(veriler, gun: string, saatMetni: string) {
  const firma = (veriler.tanimlar && veriler.tanimlar.firmaBilgileri) || {};
  const ayar = firma.gunSonu || {};
  const smtp = firma.eposta || {};
  const sifre = Deno.env.get("SMTP_SIFRE") || smtp.sifre || "";
  const alicilar = gunSonuAlicilari(ayar);
  if (!smtp.sunucu || !smtp.kullanici || !sifre) throw new Error("E-posta ayarları eksik — Tanımlar › Firma › E-posta ve SMTP_SIFRE sırrı");
  if (alicilar.length === 0) throw new Error("Alıcı yok — Gün Sonu Raporu › Otomatik gönderim › alıcılar");
  const gruplar = gunSonuAliciVerileri({ gun, defter: ayar.defter || "Tümü", cariler: veriler.cariler, muhasebe: veriler.muhasebe, stok: veriler.stok,
    uretim: veriler.uretim, tanimlar: veriler.tanimlar, alicilar, bayrak: veriler.bayrak, fisTur: veriler.fisTur });
  const port = Number(smtp.port) || 465;
  for (const gr of gruplar) {
    const veri = gr.veri;
    // Fiş defteri gece denetimi: service_role'le okunduğu için süzülmemiştir; grubun görmesine göre tutar ve iptal sebebi çıkarılır
    // (264 gunSonuDenetimSuz, 938 turu — 937'deki "tutar taşımaz" notu yanlıştı).
    veri.fisDenetimi = gunSonuDenetimSuz(veriler.fisDenetimi || null, gr.gor);
    const html = pdfCiktiBelgesi(gunSonuHTML(veri, firma, `${saatMetni} (sunucu)`));
    const o = veri.ozet;
    // 937: NaN (gizli / hatalı veri) sayı gibi biçimlenmez ("NaN TRY" yazıyordu) — nedeni yazılır (200 hesaplanamazMetni); öteki
    // tutarların biçimi eskisiyle aynı.
    const yaz = (m) => (Object.keys(m || {}).length ? Object.entries(m).map(([pb, t]) => (gunSonuGizliMi(t) ? `${hesaplanamazMetni(veri.nanDurumu)} ${pb}`
      : `${Number(t).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${pb}`)).join(" · ") : "—");
    const metin = `${gun.split("-").reverse().join(".")} gün sonu özeti\n\nSatış: ${yaz(o.satis)}\nAlış: ${yaz(o.alis)}\n` +
      `Kasa/Banka giriş: ${yaz(o.kasaGiris)}\nKasa/Banka çıkış: ${yaz(o.kasaCikis)}\nKasa + Banka gün sonu: ${yaz(o.kasaBakiye)}\n` +
      `Portföydeki çekler: ${yaz(o.cekToplam)}\nStok tutarı (alış fiyatıyla): ${yaz(o.stokTutar)}\n` +
      (veri.fisDenetimi ? `Fiş defteri denetimi: ${fisDenetimiSorunSayisi(veri.fisDenetimi) ? `${fisDenetimiSorunSayisi(veri.fisDenetimi)} SORUN — rapordaki bölüme bakın` : "temiz"}\n` : "") +
      `\nAyrıntılı rapor ekte.\n${firma.unvan || ""}`;
    const istemci = new SMTPClient({ connection: { hostname: smtp.sunucu, port, tls: (smtp.tls || (port === 465 ? "tls" : "starttls")) === "tls", auth: { username: smtp.kullanici, password: sifre } } });
    try {
      await istemci.send({
        from: smtp.gonderenAd ? `${smtp.gonderenAd} <${smtp.kullanici}>` : smtp.kullanici,
        to: gr.alicilar,
        subject: konuGuvenli(`Gun sonu raporu - ${gun.split("-").reverse().join(".")} - ${firma.unvan || ""}`),
        content: metin,
        html,
        attachments: [{ filename: `Gun-sonu-${gun}.html`, contentType: "text/html; charset=utf-8", encoding: "base64", content: base64Utf8(html) }],
      });
    } finally {
      try { await istemci.close(); } catch { /* */ }
    }
  }
  return `${alicilar.length} alıcı${gruplar.length > 1 ? ` (${gruplar.length} yetki grubu)` : ""}`;
}

Deno.serve(async (istek: Request) => {
  if (istek.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (istek.method !== "POST") return yanit(405, { tamam: false, hata: "Yalnız POST" });
  const url = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // ÇAĞIRAN: zamanlayıcı (GUN_SONU_ANAHTAR başlığı) ya da giriş yapmış kullanıcı (yalnız "deneme").
  const anahtar = Deno.env.get("GUN_SONU_ANAHTAR") || "";
  const zamanlayici = !!anahtar && istek.headers.get("x-gun-sonu-anahtar") === anahtar;
  if (!zamanlayici) {
    const jeton = (istek.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data, error } = jeton ? await anon.auth.getUser(jeton) : { data: null, error: true };
    if (error || !data?.user) return yanit(401, { tamam: false, hata: "Yetkisiz — giriş yapılmalı ya da zamanlayıcı anahtarı" });
  }

  const simdi = istanbulSimdi();
  try {
    if (!zamanlayici) {
      // DENEME: bugünün raporu hemen gönderilir; gönderim kaydına yazılmaz (akşamki otomatik gönderimi engellemesin).
      const veriler = await veriOku(db);
      const mesaj = await raporGonder(veriler, simdi.gun, simdi.metin);
      return yanit(200, { tamam: true, mesaj });
    }
    const { data: tanimS } = await db.from("tanimlar").select("veri").eq("id", "tekil").maybeSingle();
    const ayar = (tanimS?.veri?.firmaBilgileri?.gunSonu) || {};
    if (!ayar.otomatik) return yanit(200, { tamam: true, mesaj: "otomatik gönderim kapalı" });
    const [s, d] = String(ayar.saat || "19:00").split(":").map((x) => parseInt(x, 10) || 0);
    if (simdi.dakika < s * 60 + d) return yanit(200, { tamam: true, mesaj: "saat gelmedi" });
    // SAHİPLEN: günün satırı ilk yazana ait; çakışma (23505) = başka çağrı gönderiyor/göndermiş.
    const { error: sahip } = await db.from("gun_sonu_gonderim").insert({ gun: simdi.gun, durum: "gönderiliyor" });
    if (sahip) return yanit(200, { tamam: true, mesaj: sahip.code === "23505" ? "bugün gönderildi" : `kayıt yazılamadı: ${sahip.message}` });
    try {
      const veriler = await veriOku(db);
      const mesaj = await raporGonder(veriler, simdi.gun, simdi.metin);
      await db.from("gun_sonu_gonderim").update({ durum: `gönderildi (${mesaj})`, zaman: new Date().toISOString() }).eq("gun", simdi.gun);
      return yanit(200, { tamam: true, mesaj });
    } catch (e) {
      // Hata kaydedilir ve satır SİLİNMEZ: her 15 dakikada yeniden denenip aynı hatayla posta kutusu doldurulmasın.
      // Düzeltince "Sunucudan şimdi gönder" ile elle gönderilir.
      await db.from("gun_sonu_gonderim").update({ durum: `HATA: ${String((e as Error)?.message || e)}`, zaman: new Date().toISOString() }).eq("gun", simdi.gun);
      throw e;
    }
  } catch (e) {
    return yanit(500, { tamam: false, hata: String((e as Error)?.message || e) });
  }
});
