// =============================================================================================
// VERİ KATMANI — kayıt bazlı yazma
//
// Uygulama bugüne kadar her değişiklikte TÜM diziyi diske yazıyordu:
//     guvenliYaz("stok:items", JSON.stringify(tumUrunler))
//
// Tek kullanıcıda sorun değil. ÜÇ kullanıcıda veri kaybettirir: Mehmet kaydettiğinde elindeki
// (Ahmet'in az önce eklediği siparişi içermeyen) listeyi diske yazar ve o siparişi SESSİZCE siler.
//
// Çözüm: yazmadan önce eski hâl ile yeni hâli karşılaştırıp yalnızca DEĞİŞEN kayıtları belirlemek.
// Çağrı yerlerini tek tek "hangi kayıt değişti" bilecek şekilde yazmak yerine farkı burada
// hesaplıyoruz — 84 çağrı yerinde bir kaydı atlama riski ortadan kalkıyor ve mantık tek yerde.
//
// Bugün fark yalnızca HESAPLANIYOR, yazma hâlâ toplu yapılıyor (davranış birebir aynı).
// Supabase'e geçildiğinde `tabloYaz` içindeki toplu yazma, satır bazlı upsert/delete ile
// değiştirilecek — başka hiçbir yere dokunmadan.
const _sonHal = {}; // tablo -> Map(id -> JSON dizesi)

// Bir tablonun eski ve yeni hâlini karşılaştırır.
function tabloFarki(tablo, kayitlar) {
  const onceki = _sonHal[tablo] || new Map();
  const yeni = new Map();
  const eklenen = [];
  const guncellenen = [];
  const silinen = [];

  (kayitlar || []).forEach((k) => {
    if (!k || k.id === undefined) return;
    const dize = JSON.stringify(k);
    yeni.set(k.id, dize);
    const eski = onceki.get(k.id);
    if (eski === undefined) eklenen.push(k);
    else if (eski !== dize) guncellenen.push(k);
  });
  // Silinen kaydın yalnızca KİMLİĞİ değil, KENDİSİ de dönüyor. Kimliği yapay olan tablolarda
  // (varyantlar: urun_id+renk+beden) silme sorgusu ancak sütun değerleriyle kurulabilir; o
  // değerler yalnızca burada, bellekteki eski hâlde duruyor. Kayıt gitmişse başka kaynağı yok.
  const silinenKayitlar = [];
  onceki.forEach((dize, id) => {
    if (yeni.has(id)) return;
    silinen.push(id);
    // JSON.parse KORUMASIZ: bu dizeyi biz yazdık, bozuksa bir şeyler ciddi biçimde yanlış
    // demektir. Yutulursa silme sessizce atlanır — düzeltmeye çalıştığımız hatanın ta kendisi.
    silinenKayitlar.push(JSON.parse(dize));
  });

  _sonHal[tablo] = yeni;
  return { eklenen, guncellenen, silinen, silinenKayitlar };
}

// ================= OKUNUR DEĞİŞİKLİK ÖZETİ (v1.744.17) =================
// Kullanıcı (12 Kasım, günlük ekran görüntüsü — "urunler: 1 güncellendi · guncellenen: 1" satırları): "Burada yapılan işlemi
// detaylı ver: X modeline Y rengi eklendi, Z modeline 5 beden eklendi…". Günlük yalnız SAYI tutuyordu; neyin değiştiği hiçbir
// yerde kalmıyordu. Yazma katmanı (040 `_yazmaHazirla`) kaydın ESKİ hâlini (fark belleği) ve YENİ hâlini biliyor; buradan
// kayıt başına okunur cümleler çıkar ("Bot (No 101): renk eklendi: Lacivert · beden eklendi: 42, 43 · kapak resmi değişti").
// Saf işlev (birim-degisim-ozeti). Görsel / büyük veri DEĞERİ yazılmaz (yalnız "eklendi / değişti"); kısa metin ve sayılar yazılır.
const DEGISIM_TABLO_ADI = { urunler: "Ürün", cariler: "Cari", siparisler: "Sipariş", uretim: "Üretim", stok_rezervasyonlari: "Rezervasyon", onaylar: "Onay", cop: "Çöp" };
// Alan → okunur ad. `deger: true` olanların eski → yeni değeri yazılır (kısa metin / sayı); ötekiler yalnız "değişti".
const DEGISIM_ALAN = {
  ad: { ad: "ad", deger: true }, unvan: { ad: "ünvan", deger: true }, kategori: { ad: "kategori", deger: true }, birim: { ad: "birim", deger: true },
  olcuTipi: { ad: "ölçü tipi", deger: true }, malzemeTipi: { ad: "malzeme tipi", deger: true }, mamulTipi: { ad: "mamul tipi", deger: true },
  alisFiyati: { ad: "alış fiyatı", deger: true }, alisParaBirimi: { ad: "alış para birimi", deger: true }, satisFiyati: { ad: "satış fiyatı", deger: true },
  satisParaBirimi: { ad: "satış para birimi", deger: true }, birimFiyat: { ad: "birim fiyat", deger: true }, kdvOrani: { ad: "KDV oranı", deger: true },
  sezon: { ad: "sezon", deger: true }, sezonYili: { ad: "sezon yılı", deger: true }, stokNo: { ad: "stok no", deger: true },
  durum: { ad: "durum", deger: true }, asama: { ad: "aşama", deger: true }, tarih: { ad: "tarih", deger: true }, teslimTarihi: { ad: "teslim tarihi", deger: true },
  adet: { ad: "adet", deger: true }, tip: { ad: "tip", deger: true }, paraBirimi: { ad: "para birimi", deger: true }, telefon: { ad: "telefon", deger: true },
  varsayilanProses: { ad: "varsayılan proses", deger: true }, tedarikciId: { ad: "tedarikçi" }, tedarikciKodu: { ad: "tedarikçi kodu", deger: true }, satinAlinan: { ad: "satın alınan ürün", deger: true }, paketlemeNotu: { ad: "paketleme notu" },
  recete: { ad: "reçete" }, receteGerceklesme: { ad: "reçete gerçekleşmesi" }, fiyatKurallari: { ad: "fiyat kuralları" }, prosesUcretleri: { ad: "proses ücretleri" },
  ozelKodlar: { ad: "özel kodlar" }, hariciBarkodlar: { ad: "harici barkodlar" }, kapasite: { ad: "kapasite" }, notlar: { ad: "notlar" }, aciklama: { ad: "açıklama" },
  bedenMiktarlari: { ad: "beden miktarları" }, prosesIlerleme: { ad: "proses ilerlemesi" }, prosesPlani: { ad: "proses planı" }, adres: { ad: "adres" },
  vergiNo: { ad: "vergi no", deger: true }, vergiDairesi: { ad: "vergi dairesi", deger: true }, eposta: { ad: "e-posta", deger: true },
};
const MALI_DEGER_ALANLARI = new Set(["alisFiyati", "satisFiyati"]);
// Okunmayan / gürültü alanlar: sürüm damgaları, zaman, görsel ayrıntısı (aşağıda ayrıca söylenir).
const DEGISIM_ATLA = new Set(["id", "surum", "guncellendi", "guncelleme", "degistiren", "degistirmeZamani", "zaman", "sonGuncelleme", "kapakResmi", "renkResimleri", "variants", "hareketler", "kalemler"]);
function _degisimKisa(v) {
  if (v === undefined || v === null || v === "") return "boş";
  if (typeof v === "boolean") return v ? "evet" : "hayır";
  const m = typeof v === "object" ? JSON.stringify(v) : String(v);
  return m.length > 40 ? `${m.slice(0, 37)}…` : m;
}
function _degisimEtiket(tablo, k) {
  if (!k) return "?";
  const ad = k.ad || k.unvan || k.baslik || k.siparisNo || k.fisNo || k.model || k.id;
  const no = tablo === "urunler" && k.stokNo ? ` (No ${k.stokNo})` : (tablo === "uretim" && k.takipKodu ? ` (${k.takipKodu})` : "");
  return `${ad}${no}`;
}
const _benzersiz = (l) => [...new Set(l.filter((x) => x !== undefined && x !== null && x !== ""))];
const _liste = (l, n = 8) => (l.length > n ? `${l.slice(0, n).join(", ")} … (+${l.length - n})` : l.join(", "));
// Kimlikli alt liste (hareketler, kalemler): eklenen / çıkarılan / değişen sayısı.
function _altListeFarki(eski, yeni) {
  const e = new Map((eski || []).filter((x) => x && x.id).map((x) => [x.id, JSON.stringify(x)]));
  const y = new Map((yeni || []).filter((x) => x && x.id).map((x) => [x.id, JSON.stringify(x)]));
  let eklenen = 0; let cikan = 0; let degisen = 0;
  y.forEach((d, id) => { if (!e.has(id)) eklenen++; else if (e.get(id) !== d) degisen++; });
  e.forEach((d, id) => { if (!y.has(id)) cikan++; });
  return { eklenen, cikan, degisen };
}
// Tek kaydın eski → yeni değişiklik cümleleri.
function kayitDegisiklikleri(tablo, eski, yeni) {
  const c = [];
  const o = eski || {}; const n = yeni || {};
  if (tablo === "urunler") {
    const ov = o.variants || []; const nv = n.variants || [];
    const oRenk = _benzersiz(ov.map((v) => v.renk)); const nRenk = _benzersiz(nv.map((v) => v.renk));
    const oBeden = _benzersiz(ov.map((v) => v.beden)); const nBeden = bedenSirala(_benzersiz(nv.map((v) => v.beden)));
    const renkEk = nRenk.filter((r) => !oRenk.includes(r)); const renkCik = oRenk.filter((r) => !nRenk.includes(r));
    const bedenEk = nBeden.filter((b) => !oBeden.includes(b)); const bedenCik = oBeden.filter((b) => !nBeden.includes(b));
    if (renkEk.length) c.push(`${renkEk.length} renk eklendi: ${_liste(renkEk)}`);
    if (renkCik.length) c.push(`${renkCik.length} renk çıkarıldı: ${_liste(renkCik)}`);
    if (bedenEk.length) c.push(`${bedenEk.length} beden eklendi: ${_liste(bedenEk)}`);
    if (bedenCik.length) c.push(`${bedenCik.length} beden çıkarıldı: ${_liste(bedenCik)}`);
    // Stok miktarı (renk/beden aynı kalıp miktarı değişen varyantlar).
    const anahtar = (v) => `${v.renk}|${v.beden}`;
    const om = new Map(ov.map((v) => [anahtar(v), Number(v.miktar) || 0]));
    const miktarDegisen = nv.filter((v) => om.has(anahtar(v)) && om.get(anahtar(v)) !== (Number(v.miktar) || 0));
    if (miktarDegisen.length) {
      const top = (l) => l.reduce((t, v) => t + (Number(v.miktar) || 0), 0);
      c.push(`stok miktarı değişti (${miktarDegisen.length} renk/beden; toplam ${top(ov)} → ${top(nv)})`);
    }
    const nvMap = new Map(nv.map((v) => [anahtar(v), v]));
    const minDegisen = ov.filter((v) => nvMap.has(anahtar(v)) && (Number(v.minStok) || 0) !== (Number(nvMap.get(anahtar(v)).minStok) || 0));
    if (minDegisen.length) c.push(`min. stok değişti (${minDegisen.length} renk/beden)`);
    const h = _altListeFarki(o.hareketler, n.hareketler);
    if (h.eklenen) c.push(`${h.eklenen} stok hareketi eklendi`);
    if (h.cikan) c.push(`${h.cikan} stok hareketi silindi`);
    if (h.degisen) c.push(`${h.degisen} stok hareketi düzeltildi`);
    // Görseller: değer YAZILMAZ (büyük veri) — yalnız ne olduğu.
    if ((o.kapakResmi || "") !== (n.kapakResmi || "") && !(o.kapakResmi === undefined || n.kapakResmi === undefined)) {
      c.push(!o.kapakResmi ? "kapak resmi eklendi" : !n.kapakResmi ? "kapak resmi kaldırıldı" : "kapak resmi değişti");
    }
    if (o.renkResimleri !== undefined && n.renkResimleri !== undefined) {
      const or = o.renkResimleri || {}; const nr = n.renkResimleri || {};
      const ekR = Object.keys(nr).filter((k) => nr[k] && !or[k]); const cikR = Object.keys(or).filter((k) => or[k] && !nr[k]);
      const degR = Object.keys(nr).filter((k) => nr[k] && or[k] && JSON.stringify(nr[k]) !== JSON.stringify(or[k]));
      if (ekR.length) c.push(`renk resmi eklendi: ${_liste(ekR)}`);
      if (cikR.length) c.push(`renk resmi kaldırıldı: ${_liste(cikR)}`);
      if (degR.length) c.push(`renk resmi değişti: ${_liste(degR)}`);
    }
    if (!!o.pasif !== !!n.pasif) c.push(n.pasif ? "pasife alındı" : "yeniden aktif yapıldı");
  } else {
    const altAd = { hareketler: "hareket", kalemler: "kalem" };
    Object.keys(altAd).forEach((alan) => {
      if (!Array.isArray(o[alan]) && !Array.isArray(n[alan])) return;
      const f = _altListeFarki(o[alan], n[alan]);
      if (f.eklenen) c.push(`${f.eklenen} ${altAd[alan]} eklendi`);
      if (f.cikan) c.push(`${f.cikan} ${altAd[alan]} silindi`);
      if (f.degisen) c.push(`${f.degisen} ${altAd[alan]} değişti`);
    });
    if (!!o.pasif !== !!n.pasif) c.push(n.pasif ? "pasife alındı" : "yeniden aktif yapıldı");
  }
  // Kalan alanlar: tanımlıysa okunur adla, değilse ham adla — "ad: Bot → Bot Deri", "reçete değişti".
  const digerleri = [];
  new Set([...Object.keys(o), ...Object.keys(n)]).forEach((alan) => {
    if (DEGISIM_ATLA.has(alan) || alan === "pasif") return;
    if (JSON.stringify(o[alan] === undefined ? null : o[alan]) === JSON.stringify(n[alan] === undefined ? null : n[alan])) return;
    const t = DEGISIM_ALAN[alan];
    // MALİ GİZLİLİK (7-0b-1): bu kullanıcıya gizli alan görülmüşse (036 `gizlilikEtkinMi`) fiyat DEĞERİ günlüğe yazılmaz, yalnız "değişti".
    // Bu kullanıcı gizli fiyatı zaten bilmez ve değiştiremez (sunucu KR167); bu, kendi cihazında oluşan metnin değer taşımamasının
    // güvencesidir. Görme yetkisi olan kullanıcının yazdığı değerli satırı okurken sunucu (`gunluk_oku`) okuyanın yetkisine göre süzer.
    if (t && t.deger && !(MALI_DEGER_ALANLARI.has(alan) && typeof gizlilikEtkinMi === "function" && gizlilikEtkinMi())) {
      c.push(`${t.ad}: ${_degisimKisa(o[alan])} → ${_degisimKisa(n[alan])}`);
    }
    else if (t) c.push(`${t.ad} değişti`);
    else digerleri.push(alan);
  });
  if (digerleri.length) c.push(`öteki alanlar değişti: ${_liste(digerleri, 5)}`);
  return c;
}
// Bir yazmanın (040) bütün kayıtları için cümleler. `eskiHal`: fark belleğinin yazmadan önceki hâli (Map id → JSON dizesi).
// Döner: [{ etiket, islem: "eklendi"|"güncellendi"|"silindi", ayrinti: [cümle…] }] — en çok `sinir` kayıt.
function degisimOzeti(tablo, fark, eskiHal, sinir = 20) {
  const sonuc = [];
  const eskiOku = (id) => { try { const d = eskiHal && eskiHal.get(id); return d ? JSON.parse(d) : null; } catch (e) { return null; } };
  (fark.eklenen || []).forEach((k) => {
    const a = [];
    if (tablo === "urunler") {
      const v = k.variants || [];
      const r = _benzersiz(v.map((x) => x.renk)); const b = bedenSirala(_benzersiz(v.map((x) => x.beden)));
      if (r.length) a.push(`${r.length} renk: ${_liste(r)}`);
      if (b.length) a.push(`${b.length} beden: ${_liste(b)}`);
    }
    sonuc.push({ etiket: _degisimEtiket(tablo, k), islem: "eklendi", ayrinti: a });
  });
  (fark.guncellenen || []).forEach((k) => {
    const eski = eskiOku(k.id);
    sonuc.push({ etiket: _degisimEtiket(tablo, k), islem: "güncellendi", ayrinti: eski ? kayitDegisiklikleri(tablo, eski, k) : [] });
  });
  (fark.silinenKayitlar || []).forEach((k) => sonuc.push({ etiket: _degisimEtiket(tablo, k), islem: "silindi", ayrinti: [] }));
  return sonuc.slice(0, sinir);
}
// Günlük satırı: "Ürün güncellendi — Bot (No 101): 1 renk eklendi: Lacivert · 2 beden eklendi: 42, 43".
function degisimMetni(tablo, ozet) {
  const tur = DEGISIM_TABLO_ADI[tablo] || tablo;
  return (ozet || []).map((o) => `${tur} ${o.islem} — ${o.etiket}${o.ayrinti.length ? `: ${o.ayrinti.join(" · ")}` : ""}`);
}

// Uygulama ilk açıldığında diskten okunan hâli "başlangıç" olarak işaretler.
// Bu yapılmazsa ilk kayıtta her satır "yeni eklendi" görünür ve gereksiz yazma olur.
// Ana kayıtla BİRLİKTE alt kayıtların da fark belleğini kurar.
//
// SORUN (yaşandı): açılışta yalnızca ana tablolar kuruluyordu. Alt tabloların belleği boş
// kalıyor, sayfa açıldıktan sonraki İLK yazmada `silinen` listesi boş çıkıyordu — çünkü
// karşılaştırılacak bir "eski hâl" yoktu. Silinen hareket yerelde gidiyor, ekrandan kayboluyor,
// ama buluttan HİÇ silinmiyordu; yenileyince geri geliyordu. "Fiş temizlendi ama temizlenmiyor"
// şikâyetinin sebebi buydu. Aynı oturumda ikinci deneme çalışıyordu, çünkü bellek o arada
// dolmuş oluyordu — hatayı bu aralıklı davranış gizledi.
//
// Kayıt biçimi `_tabloEsitleUygula`'daki ile BİREBİR aynı olmalı (`__k` ve `id` dahil), yoksa
// ilk yazmada her alt kayıt "değişmiş" görünür ve gereksiz yazma seli olur.
function tabloBaslangicTam(tablo, kayitlar) {
  tabloBaslangic(tablo, kayitlar);
  const sema = TABLO_SEMA[tablo];
  if (!sema) return;
  (sema.cocuklar || []).forEach((cocuk) => {
    const duz = [];
    (kayitlar || []).forEach((k) => {
      cocuk.cikar(k).forEach((c) => {
        const anahtar = cocuk.anahtar(c);
        duz.push({ ...c, __k: anahtar, id: anahtar });
      });
    });
    tabloBaslangic(`${tablo}::${cocuk.tablo}`, duz);
  });
}

function tabloBaslangic(tablo, kayitlar) {
  const m = new Map();
  (kayitlar || []).forEach((k) => { if (k && k.id !== undefined) m.set(k.id, JSON.stringify(k)); });
  _sonHal[tablo] = m;
}

// =============================================================================================
// BEKLEYEN KAYIT DEFTERİ (v1.556.0) — buluta GİDEMEMİŞ kayıtlar, oturumlar arası.
//
// "Bekleyen yazma" defteri (030) yalnız "bu TABLO buluttan geride" der; HANGİ kayıtların gitmediğini
// bilmez. Fark belleği ise oturumla ölür. Sonuç (kullanıcı, 3 Ekim — "Jut" olayı): internetsizken açılan
// ürün buluta hiç gitmedi; açılışta yerel kopya esas alınıp fark tabanı da YERELDEN kuruldu, yani Jut
// "bulutta var" sayıldı; sonraki başarılı yazma bekleyen yazma defterini sildi; bir sonraki açılışta Jut
// yoktu. Bu defter, düşen yazmanın kayıt kimliklerini tutar; açılışta fark tabanından düşülür (ya da
// silinecekse tabana eklenir) ki ilk yazma onları da göndersin. Başarılı yazma tabloyu defterden siler.
// Biçim: { tablo: { ana: { id: "yaz" | "sil" }, cocuk: { altTablo: { anahtar: { t: "yaz" } | { t: "sil", k: kayıt } } } } }
const BEKLEYEN_KAYIT_ANAHTAR = "bekleyen:kayitlar";
function bekleyenKayitlariOku() {
  try {
    const d = JSON.parse((typeof window !== "undefined" && window.localStorage && window.localStorage.getItem(BEKLEYEN_KAYIT_ANAHTAR)) || "{}");
    return d && typeof d === "object" ? d : {};
  } catch (e) { return {}; }
}
function bekleyenKayitlariYaz(d) {
  try { window.localStorage.setItem(BEKLEYEN_KAYIT_ANAHTAR, JSON.stringify(d)); } catch (e) { /* depo yoksa defter yok */ }
  bekleyenTabanBuda(d);   // 1.744.963: taban defteri yalnız defterde "yaz" olan kayıtlar için durur (aşağıda)
}
// Düşen bir yazmanın farklarını deftere işler (öncekilerle birleşir; son durum kazanır).
function bekleyenKayitEkle(tablo, fark, cocukFarklari) {
  const d = bekleyenKayitlariOku();
  const t = d[tablo] || { ana: {}, cocuk: {} };
  t.ana = t.ana || {}; t.cocuk = t.cocuk || {};
  [...(fark.eklenen || []), ...(fark.guncellenen || [])].forEach((k) => { if (k && k.id !== undefined) t.ana[k.id] = "yaz"; });
  (fark.silinen || []).forEach((id) => { t.ana[id] = "sil"; });
  (cocukFarklari || []).forEach(({ cocuk, cFark }) => {
    const c = t.cocuk[cocuk.tablo] || {};
    // `p`: alt kaydın ANA kaydı (v1.569.0) — açılışta yalnız defterdeki ana kayıtlar yerelden alınabilsin.
    const ebeveynAlan = { urunler: "urun_id", cariler: "cari_id", siparisler: "siparis_id", uretim: "uretim_id" }[tablo];
    const ebeveyn = (k) => (ebeveynAlan && k[ebeveynAlan] != null ? String(k[ebeveynAlan]) : null);
    [...(cFark.eklenen || []), ...(cFark.guncellenen || [])].forEach((k) => { if (k && k.id !== undefined) c[k.id] = { t: "yaz", p: ebeveyn(k) }; });
    (cFark.silinenKayitlar || []).forEach((k) => { if (k && k.id !== undefined) c[k.id] = { t: "sil", k, p: ebeveyn(k) }; });
    t.cocuk[cocuk.tablo] = c;
  });
  // BOŞ GİRDİ YAZILMAZ (v1.744.172, bağımsız inceleme 1): girdinin VARLIĞI "bu tabloda gönderilmemiş kayıt var" demektir (100 yoklama
  // ertelemesi, 032 firma engeli, 090 açılış). Kaydı olmayan girdi kalırsa tablo boşuna kilitlenir.
  Object.keys(t.cocuk).forEach((ct) => { if (!Object.keys(t.cocuk[ct] || {}).length) delete t.cocuk[ct]; });
  if (Object.keys(t.ana).length || Object.keys(t.cocuk).length) d[tablo] = t; else delete d[tablo];
  bekleyenKayitlariYaz(d);
}
// Saf: farkta (ana ya da alt) gönderilecek kayıt var mı.
function farkDoluMu(fark, cocukFarklari) {
  const dolu = (f) => !!f && ((f.eklenen || []).length + (f.guncellenen || []).length + (f.silinen || []).length + (f.silinenKayitlar || []).length) > 0;
  return dolu(fark) || (cocukFarklari || []).some(({ cFark }) => dolu(cFark));
}
// UÇUŞTAKİ YAZMA İŞARETİ (v1.744.172, D1 — bağımsız inceleme 1–3). Ön kayıt (040 `_yazmaOnKaydi`) tabloyu işaretler; yazma sonuçlanınca
// (başarı `_yazmaBitti`, düşme `_yazmaDustu`, gerçek çakışma) kalkar. Sayfa yazma YOLDAYKEN kapandıysa işaret kalır: 090 YALNIZ bu
// tabloları tablo düzeyindeki bekleyen yazma defterine alır ("yerel kazanır" + dakikalık gönderim). Kayıt defterinin kendisi bunun için
// yetmez: düşen yazma da oraya yazar ve o durumda karar (eksik yükleme kilidinde bilerek "bekleyen değil") 040 `tabloYaz`ındır.
// Çakışmada işaret yalnız gönderilecek (çakışmayan) kayıt kaldıysa durur.
const UCUS_ANAHTAR = "bekleyen:ucusta";
function ucustakiTablolar() {
  try {
    const d = JSON.parse((typeof window !== "undefined" && window.localStorage && window.localStorage.getItem(UCUS_ANAHTAR)) || "{}");
    return d && typeof d === "object" ? d : {};
  } catch (e) { return {}; }
}
function ucustaIsaretle(tablo, var_) {
  try {
    const d = ucustakiTablolar();
    if (var_) d[tablo] = Date.now(); else if (d[tablo]) delete d[tablo]; else return;
    window.localStorage.setItem(UCUS_ANAHTAR, JSON.stringify(d));
  } catch (e) { /* depo yoksa işaret yok */ }
}
// `tut` (1.744.964, K-249-6): incelemedeki (kalıcı reddedilmiş, gönderilmemiş) ana kayıt kimlikleri — başarılı yazma tablonun defterini
// silerken bunlar (ve alt kayıtları) kalır: kullanıcının değişikliği açılışta yerel kazanır (090), sunucu hâli onu ezmez.
function bekleyenKayitTemizle(tablo, tut) {
  const d = bekleyenKayitlariOku();
  if (!d[tablo]) { bekleyenTabanBuda(d); return; }
  if (tut && tut.size) {
    const t = d[tablo];
    const ana = {};
    Object.entries(t.ana || {}).forEach(([id, v]) => { if (tut.has(String(id))) ana[id] = v; });
    const cocuk = {};
    Object.entries(t.cocuk || {}).forEach(([ct, c]) => {
      const kalan = {};
      Object.entries(c || {}).forEach(([id, v]) => { if (tut.has(String(id)) || (v && v.p != null && tut.has(String(v.p)))) kalan[id] = v; });
      if (Object.keys(kalan).length) cocuk[ct] = kalan;
    });
    if (Object.keys(ana).length || Object.keys(cocuk).length) { d[tablo] = { ana, cocuk }; bekleyenKayitlariYaz(d); return; }
  }
  delete d[tablo];
  bekleyenKayitlariYaz(d);
}

// =============================================================================================
// BEKLEYEN KAYDIN SUNUCU TABANI (1.744.963 — park küçültme B; kullanıcı, 19 Aralık: "Park B'yi yalnız yerelde uygula … Alan farkını,
// değiştirilmeden önceki güvenilir sunucu kopyasına göre hesapla. Bu kopya yoksa tahminle alan çıkarma; kaydı koruyup incelemeye al.").
// SORUN: kullanıcı değişince önceki kullanıcının gönderilmemiş demeti park edilir (049); içerik kopyası TABLONUN TAMAMIYDI (bütün cariler,
// kişisel alanlarıyla). Yalnız değişen alanları saklamak için kaydın DEĞİŞTİRİLMEDEN ÖNCEKİ sunucu hâli bilinmeli; park anında bu yoktur
// (fark belleği `_sonHal` oturumla ölür, yenilemede bekleyen kimlikler tabandan düşülür). Bu defter o hâli, yazma ağa çıkmadan (040 ön kaydı)
// ve düştüğünde, kalıcı tutar: { tablo: { id: { b: beklenen sürüm, s: sunucu satırı } | { yeni: 1 } | { bilinmiyor: 1 } } }.
//   · GÜVENİLİR TABAN: yazmadan önceki fark belleğinde kayıt var VE sürüm haritası (yalnız buluttan yüklenir — 045 `surumleriYukle`) o
//     kaydı biliyor. Taban ile `b` birlikte tutulur: aynı kayıt yeniden düşerse (birden çok düzenleme) taban DEĞİŞMEZ — fark hep ilk sunucu
//     hâline göre birikir. Sürüm başkaysa (arada başarılı yazma olmuş) taban yenilenir.
//   · YENİ: fark belleğinde de sürüm haritasında da yok ve tablo buluttan okunmuş → yeni kayıt (tam satırı zaten kullanıcının kendi girdisi).
//   · BİLİNMİYOR: öteki her durum (eski sürümden kalan defter, buluttan okunmamış tablo, sürüm desteği yok). Tahmin YOK: park bu kaydı tam
//     satırıyla saklar, geri konunca inceleme ister (049).
// Yalnız defterde "yaz" olan ana kayıtlar için durur (`bekleyenTabanBuda`); başarılı yazma tablonun girdisini siler. FİRMAYA ÖZEL (032).
// PARK EDİLMEZ: park yalnız alan farkını ve değişen alanların önceki değerini taşır, bu defter park anında silinir (049) — yoksa başka
// kullanıcının cihaz deposunda tam sunucu satırları kalırdı. Geri konan farkın tabanı açılışta güncel sunucu satırından yeniden kurulur.
const BEKLEYEN_TABAN_ANAHTAR = "bekleyen:taban";
// Kaydın sunucu tabanı olmayan / farkı anlamsız alanları: sürüm ve yazım kimliği (gönderimde 040 koyar).
// "__yz" = YAZIM_KIMLIK_ALANI (aşağıda tanımlı; dosya sırası yüzünden yazıyla).
const TABAN_FARK_DISI = new Set(["surum", "__yz"]);
function bekleyenTabanOku() {
  try {
    const d = JSON.parse((typeof window !== "undefined" && window.localStorage && window.localStorage.getItem(BEKLEYEN_TABAN_ANAHTAR)) || "{}");
    return d && typeof d === "object" && !Array.isArray(d) ? d : {};
  } catch (e) { return {}; }
}
function bekleyenTabanYaz(d) {
  try {
    const bos = !d || !Object.keys(d).length;
    if (bos) window.localStorage.removeItem(BEKLEYEN_TABAN_ANAHTAR);
    else window.localStorage.setItem(BEKLEYEN_TABAN_ANAHTAR, JSON.stringify(d));
  } catch (e) { /* depo yoksa taban yok — park o kaydı tam saklar (bilinmiyor) */ }
}
// Defterde "yaz" olmayan girdiler atılır (başarı, çakışmada geri alınan ön kayıt, sil). `defter` verilmezse okunur.
function bekleyenTabanBuda(defter) {
  let t;
  try { t = window.localStorage.getItem(BEKLEYEN_TABAN_ANAHTAR); } catch (e) { return; }
  if (!t) return;
  const d = bekleyenTabanOku();
  const df = defter || bekleyenKayitlariOku();
  let degisti = false;
  Object.keys(d).forEach((tablo) => {
    const ana = (df[tablo] && df[tablo].ana) || {};
    Object.keys(d[tablo] || {}).forEach((id) => { if (ana[id] !== "yaz") { delete d[tablo][id]; degisti = true; } });
    if (!Object.keys(d[tablo] || {}).length) { delete d[tablo]; degisti = true; }
  });
  if (degisti) bekleyenTabanYaz(d);
}
// 040 ön kaydı ve düşen yazma çağırır. `tabanHarita` = yazmadan ÖNCEKİ fark belleği (040 `bellekYedegi[tablo]`).
function bekleyenTabanKaydet(tablo, fark, tabanHarita) {
  if (!fark) return;
  const kayitlar = [...(fark.eklenen || []), ...(fark.guncellenen || [])].filter((k) => k && k.id !== undefined);
  if (!kayitlar.length) return;
  const d = bekleyenTabanOku();
  const t = d[tablo] || {};
  const surumMap = _surumler[tablo] instanceof Map ? _surumler[tablo] : null;
  kayitlar.forEach((k) => {
    const id = String(k.id);
    const tabanDize = tabanHarita ? tabanHarita.get(k.id) : undefined;
    const surum = surumMap && !surumDesteklenmiyor && surumMap.has(k.id) ? Number(surumMap.get(k.id)) : null;
    const onceki = t[id];
    if (tabanDize !== undefined && surum != null && Number.isFinite(surum)) {
      if (onceki && onceki.s && Number(onceki.b) === surum) return;   // birden çok düzenleme: ilk sunucu hâli korunur
      let satir = null;
      try { satir = JSON.parse(tabanDize); } catch (e) { satir = null; }
      t[id] = satir && typeof satir === "object" ? { b: surum, s: satir } : { bilinmiyor: 1 };
      return;
    }
    if (onceki) return;   // yenilemeden sonra kayıt tabanda yok (bekleyen) — önceki girdi geçerli
    t[id] = (tabanDize === undefined && surumMap && !surumDesteklenmiyor && surum == null) ? { yeni: 1 } : { bilinmiyor: 1 };
  });
  d[tablo] = t;
  bekleyenTabanYaz(d);
  bekleyenTabanBuda();
}
// Saf: tabana göre alan farkı. Döner { alanlar: { ad: yeni değer }, silinen: [ad], onceki: { ad: taban değeri } }. Açıkça boşaltılan alan
// (değer "" / null) `alanlar`da o değerle, kayıttan kaldırılan alan `silinen`de durur — ikisi ayrı.
function kayitAlanFarki(taban, yerel) {
  const alanlar = {}; const silinen = []; const onceki = {};
  const t = taban && typeof taban === "object" ? taban : {};
  const y = yerel && typeof yerel === "object" ? yerel : {};
  Object.keys(y).forEach((a) => {
    if (TABAN_FARK_DISI.has(a)) return;
    if (!(a in t) || JSON.stringify(t[a]) !== JSON.stringify(y[a])) { alanlar[a] = y[a]; if (a in t) onceki[a] = t[a]; }
  });
  Object.keys(t).forEach((a) => {
    if (TABAN_FARK_DISI.has(a) || a in y) return;
    silinen.push(a); onceki[a] = t[a];
  });
  return { alanlar, silinen, onceki };
}
// Saf: farkı sunucu satırına uygular (kopya).
function kayitAlanFarkiniUygula(sunucu, f) {
  const r = { ...(sunucu || {}) };
  (f.silinen || []).forEach((a) => { delete r[a]; });
  Object.entries(f.alanlar || {}).forEach(([a, v]) => { r[a] = v; });
  return r;
}
// Açılışta, fark tabanı kurulduktan SONRA çağrılır: defterdeki "yaz"lar tabandan düşer (gönderilsin),
// "sil"ler tabana eklenir (silme gönderilsin). Döner: işlenen kayıt sayısı.
function bekleyenKayitlariTabanaUygula(tablo) {
  const t = bekleyenKayitlariOku()[tablo];
  if (!t) return 0;
  let n = 0;
  const m = _sonHal[tablo] || new Map();
  Object.entries(t.ana || {}).forEach(([id, tur]) => {
    n++;
    if (tur === "yaz") m.delete(id);
    else if (!m.has(id)) m.set(id, JSON.stringify({ id }));
  });
  _sonHal[tablo] = m;
  Object.entries(t.cocuk || {}).forEach(([alt, kayitlar]) => {
    const ad = `${tablo}::${alt}`;
    const cm = _sonHal[ad] || new Map();
    Object.entries(kayitlar || {}).forEach(([k, v]) => {
      n++;
      if (v && v.t === "yaz") cm.delete(k);
      else if (v && v.t === "sil" && v.k && !cm.has(k)) cm.set(k, JSON.stringify(v.k));
    });
    _sonHal[ad] = cm;
  });
  return n;
}
// BEKLEYEN YAZMASI OLAN TABLONUN AÇILIŞ TABANI. Durum (ekran) yerel kopyadır — bulutun gerisinde
// değil İLERİSİNDE. Taban ise BULUTUN GERÇEK HÂLİ olmalı ki yerelde olup bulutta olmayan her şey
// (internetsiz açılan ürün) ilk yazmada gitsin. Alt kayıtlarda bulutta olup yerelde OLMAYANLAR (başka
// cihazın aynı ürüne eklediği hareket) tabandan çıkarılır: silinmezler — veri kaybı silmekten değil
// eklenmemekten olsun. Yerelde bilerek silinenler defterden ("sil") tabana geri eklenir.
function tabloBaslangicBekleyen(tablo, bulutKayitlar, durumKayitlar) {
  tabloBaslangicTam(tablo, bulutKayitlar);
  const sema = TABLO_SEMA[tablo];
  (sema && sema.cocuklar || []).forEach((cocuk) => {
    const durumdakiler = new Set();
    (durumKayitlar || []).forEach((k) => cocuk.cikar(k).forEach((c) => durumdakiler.add(cocuk.anahtar(c))));
    const m = _sonHal[`${tablo}::${cocuk.tablo}`];
    if (m) [...m.keys()].forEach((k) => { if (!durumdakiler.has(k)) m.delete(k); });
  });
  bekleyenKayitlariTabanaUygula(tablo);
}
// Bekleyen yazma varken açılış durumu: YEREL kopya + bulutta olup yerelde olmayan ana kayıtlar (başka
// cihazın eklediği) — bu cihazda bilerek silinenler (defterde "sil") hariç. Saf.
function yereliBulutlaBirlestir(yerel, bulut, tablo) {
  const t = bekleyenKayitlariOku()[tablo] || {};
  const silinen = new Set(Object.entries(t.ana || {}).filter(([, v]) => v === "sil").map(([id]) => id));
  const yazilan = new Set(Object.entries(t.ana || {}).filter(([, v]) => v === "yaz").map(([id]) => id));
  const cocukYazVar = Object.values(t.cocuk || {}).some((kayitlar) => Object.keys(kayitlar || {}).length > 0);
  // YALNIZ DEFTERDEKİLER YERELDEN (v1.569.0, denetim — çok cihaz): önce bekleyen yazması olan tablonun TAMAMI yerelden
  // alınıyordu; yerelle bulut arasındaki BÜTÜN farklar (bayat kayıtlar dahil) gönderiliyor, başka cihazın bu arada
  // değiştirdiği kayıt (fiyat, varyant) eski hâline dönüyordu. Ayrıntılı defter (v1.556) varsa: defterde "yaz" olan
  // kayıt yerelden (+ buluttaki, bu cihazda silinmemiş hareketleri), "sil" olan hiç, GERİSİ BULUTTAN. Defter yoksa ya da
  // yalnız alt kayıt içeriyorsa (eski sürümden kalan bekleyen) eski davranış: yerel esas + buluttaki yeniler.
  const ebeveynsizCocuk = Object.values(t.cocuk || {}).some((kayitlar) => Object.values(kayitlar || {}).some((v) => v && v.p == null));
  if ((yazilan.size === 0 && silinen.size === 0 && !cocukYazVar) || ebeveynsizCocuk) {
    const yerelIdler = new Set((yerel || []).map((k) => k && k.id));
    return [...(yerel || []), ...(bulut || []).filter((k) => k && !yerelIdler.has(k.id) && !silinen.has(String(k.id)))];
  }
  const silinenCocuk = new Set();
  const cocukYazilan = new Set();   // alt kaydı defterde olan ana kayıtlar
  Object.values(t.cocuk || {}).forEach((kayitlar) => Object.entries(kayitlar || {}).forEach(([k, v]) => {
    if (v && v.t === "sil") silinenCocuk.add(String(k));
    if (v && v.p != null) cocukYazilan.add(String(v.p));
  }));
  const yerelHarita = new Map((yerel || []).filter(Boolean).map((k) => [String(k.id), k]));
  const hareketBirlestir = (yer, bul) => {
    if (!yer || !bul || !Array.isArray(yer.hareketler) || !Array.isArray(bul.hareketler)) return yer;
    const var_ = new Set(yer.hareketler.map((h) => h && String(h.id)));
    const ek = bul.hareketler.filter((h) => h && !var_.has(String(h.id)) && !silinenCocuk.has(String(h.id)));
    return ek.length ? { ...yer, hareketler: [...yer.hareketler, ...ek] } : yer;
  };
  // Alt kaydı defterde olan ana kayıt (yalnız hareket eklenmiş ürün) da yerelden — `p` ile bilinir. Eski defterde `p`
  // yoksa (`ebeveynsizCocuk`) yukarıdaki eski davranışa düşülür.
  const yereldenMi = (id) => yazilan.has(id) || cocukYazilan.has(id);
  const bulutIdler = new Set();
  const sonuc = [];
  (bulut || []).forEach((k) => {
    if (!k) return;
    const id = String(k.id);
    bulutIdler.add(id);
    if (silinen.has(id)) return;
    sonuc.push(yereldenMi(id) && yerelHarita.has(id) ? hareketBirlestir(yerelHarita.get(id), k) : k);
  });
  (yerel || []).forEach((k) => { if (k && !bulutIdler.has(String(k.id)) && (yazilan.has(String(k.id)) || cocukYazilan.has(String(k.id)))) sonuc.push(k); });
  return sonuc;
}

// =============================================================================================
// SÜRÜM KONTROLÜ — İYİMSER KİLİTLEME
//
// SORUN: fark katmanı "hangi kayıt değişti" sorusunu çözdü ama "ben bu kaydı okuduktan SONRA
// başkası değiştirdi mi" sorusunu çözmedi. Ahmet ile Mehmet aynı siparişi açar; Ahmet kaydeder,
// ardından Mehmet kaydeder. Mehmet'in gönderdiği satır Ahmet'in değişikliğini SESSİZCE siler —
// uyarı yok, günlük yok, iz yok. Bir hafta sonra "ben bunu girmiştim" denir ve kimse bulamaz.
//
// ÇÖZÜM: her ana kaydın bir `surum` sayacı var. Güncelleme "sürümü hâlâ N ise yaz" koşuluyla
// gönderiliyor. Aradan başkası geçtiyse sürüm N+1 olmuştur, koşul tutmaz ve sunucu SIFIR satır
// günceller. Çakışmayı buradan anlıyoruz — tahminle değil, veritabanının cevabıyla.
//
// Sayacın UYGULAMA KAYDININ İÇİNDE tutulmaması bilinçli: içeride olsaydı her başarılı yazmadan
// sonra kayıt "değişmiş" görünür, fark katmanı onu yeniden yazmak ister ve kendi kendini besleyen
// bir yazma döngüsü kurulurdu.
// =============================================================================================
// GÜNLÜK (denetim izi)
//
// "Kim ne yaptı" sorusunun cevabı. Üç kural:
//
// 1. SALT EKLEME. Günlük kaydı güncellenmez, silinmez, fark katmanından geçmez. Değiştirilebilen
//    bir günlük günlük değildir. Bu yüzden `tabloYaz` kullanılmıyor — o katman fark hesaplayıp
//    üzerine yazıyor; günlük ise yalnızca ekleniyor.
//
// 2. HİÇBİR ZAMAN ENGELLEMEZ. Günlük yazılamazsa iş durmaz. Atölyenin fiş kesmesi, günlük
//    sunucusuna erişilemediği için durmamalı — günlük yardımcı bir kayıttır, işin kendisi değil.
//    Bu yüzden `await` edilmiyor ve hatası yalnızca konsola düşüyor.
//
// 3. İKİ KATMAN. Elle yazılan anlamlı kayıtlar ("Mahmut fiş sildi") VE yazma katmanına bağlı
//    otomatik taban ("urunler: 1 güncellendi"). Yalnızca elle yazılsaydı, bir sonraki özellikte
//    biri çağırmayı unutur ve günlükte sessiz bir delik açılırdı — bu projede aynı hata sınıfı
//    hareket/fiş tarafında zaten yaşandı.
let _gunlukKullanici = { id: null, ad: "Bilinmeyen" };
function gunlukKullaniciAyarla(k) {
  _gunlukKullanici = k ? { id: k.id || null, ad: k.ad || k.kullaniciAdi || "Bilinmeyen" } : { id: null, ad: "Bilinmeyen" };
}

// İŞLEMİ YAPAN KULLANICI (17 Eylül: "kullanıcı göstermiyor"). Günlük zaten bu bilgiyi tutuyordu;
// kayıtlara damga basmak isteyen yerler (kasa/cari hareketi, virman) de buradan okuyor. Prop
// zinciriyle taşımak yerine tek kaynaktan sormak, "bir yol unutuldu" hatasını engelliyor.
function islemKullanicisiAd() {
  const ad = (_gunlukKullanici && _gunlukKullanici.ad) || "";
  // "Bilinmeyen" damgalamıyoruz: giriş sistemi kapalıyken her satıra "Bilinmeyen" yazmak,
  // bilgi vermeden listeyi kirletir. Boş kalması "kayıt girişsiz yapıldı" demek.
  return ad === "Bilinmeyen" ? "" : ad;
}

// KİMLİK (M7b4, dilim 6): aşağıdaki kullanici_id / kullanici_ad yalnız yerel gösterim içindir; M7b4 kuruluyken SUNUCU bunları yok sayar ve
// doğruladığı oturum kimliğini yazar (gunluk_kimlik_zorla). İstemcinin adı güvenilir sayılmaz. Önemli işlemlerin izi sunucu işleminin içinde yazılır.
function gunlukYaz(eylem, kapsam, ayrinti) {
  if (!supabaseAcikMi()) return;
  const kayit = {
    id: uid("log"),
    zaman: new Date().toISOString(),
    kullanici_id: _gunlukKullanici.id,
    kullanici_ad: _gunlukKullanici.ad,
    eylem: String(eylem || "").slice(0, 200),
    kapsam: kapsam || null,
    // CİHAZ + SÜRÜM (v1.744.16 — kullanıcı: 20:19 "Bilinmeyen" kaydının hangi cihazdan geldiği bilinmiyordu). Her kayda bu
    // tarayıcının kimliği (091 `cihazKimligi`, rastgele), kısa tarifi ve uygulama sürümü; parola / oturum anahtarı YAZILMAZ.
    ayrinti: { ...(ayrinti || {}), cihaz: typeof cihazKimligi === "function" ? cihazKimligi() : null,
      cihazTarifi: typeof cihazTarifi === "function" ? cihazTarifi() : null, surum: typeof SURUM !== "undefined" ? SURUM : null },
  };
  supabaseIstek("gunluk", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify([kayit]),
  }).catch((e) => console.warn("Günlük yazılamadı (iş durmadı):", e && e.message));
}

// Günlüğü tamamen boşaltır. YALNIZCA veritabanı sıfırlamada çağrılır; uygulamada tekil kayıt
// silme arayüzü yok. PostgREST süzgeçsiz DELETE kabul etmiyor (kazara tüm tabloyu silmeye karşı
// bir koruma), o yüzden "kimliği boş olmayan" koşulu veriliyor.
async function gunlukBosalt() {
  if (!supabaseAcikMi()) return;
  await supabaseIstek("gunluk?id=not.is.null", { method: "DELETE" });
}

// MALİ GİZLİLİK (7-0b-1): bayrak açıkken `gunluk` tablosunun metin sütunları doğrudan okunamaz (sütun hakkı, 42501). Okuma o zaman
// `gunluk_oku` işlevinden yapılır: eski satırlar DEĞİŞTİRİLMEZ, okuyanın fiyat görme yetkisine göre "alış/satış fiyatı: X → Y" kısmı
// "değişti (gizli)" olarak döner (alış görebilen alış ayrıntısını, satış görebilen satış ayrıntısını görür). Bayrak kapalıyken bugünkü
// istek gider, ek istek yok (045 `supabaseTumSatirlar` ile aynı "ret görülünce geç" kuralı).
let _gunlukMaskeli = false;
async function gunlukOku(sinir = 300) {
  if (!supabaseAcikMi()) return [];
  const limit = Math.min(sinir, 1000);
  if (_gunlukMaskeli) return supabaseIstek("rpc/gunluk_oku", { method: "POST", body: JSON.stringify({ p_sinir: limit }) });
  try {
    return await supabaseIstek(`gunluk?select=*&order=zaman.desc&limit=${limit}`);
  } catch (e) {
    if (!/42501|permission denied/i.test(String((e && e.message) || e))) throw e;
    const r = await supabaseIstek("rpc/gunluk_oku", { method: "POST", body: JSON.stringify({ p_sinir: limit }) });
    _gunlukMaskeli = true;
    return r;
  }
}

const _surumler = {}; // tablo -> Map(id -> surum)

// =============================================================================================
// NEDEN STOK SIFIRIN ALTINA İNEBİLİR
//
// Hareket geri alma yolları eskiden `Math.max(0, ...)` kullanıyordu: miktarın eksiye düşmesi
// çirkin göründüğü için sıfırda tutuluyordu. Kırpma aradaki farkı SESSİZCE yutuyor ve defterle
// stoğu ayırıyordu.
//
// "Kampre Bezi" olayında yaşandı: stok −13,2 iken üç üretim hareketi geri alındı.
//     −13,2 + 0,8 = −12,4  ->  kırpıldı, 0 oldu        (12,4 metre buhar oldu)
//        0 + 0,8 =   0,8
//      0,8 + 13,2 =  14,0                               (defter 0 derken stok 14)
//
// Eksi stok bir GÖRÜNTÜ sorunu değil BİLGİDİR: "kayıtta olduğundan fazlasını tükettin, girişlerin
// eksik" demektir. Sıfırda tutmak o bilgiyi siler ve yerine uydurma bir sayı koyar. Sekiz yerde
// kırpma vardı, hepsi kaldırıldı; eksi stok artık olduğu gibi görünüyor.
// =============================================================================================

// Şema eski olabilir (`surum` sütunu eklenmemiş). O durumda kilitleme sessizce kapanır ve yazma
// eski yoluyla sürer; aksi hâlde şema güncellenene kadar hiçbir şey kaydedilemezdi.
let surumDesteklenmiyor = false;

const _bulutSurumleri = {}; // tablo -> Map(id -> buluttaki sürüm); bekleyen kayıtların beklenen sürümü konmadan ÖNCEKİ hâl (1.744.963, 049 park farkı)
function surumleriYukle(tablo, satirlar) {
  const m = new Map();
  (satirlar || []).forEach((r) => {
    if (r && r.id !== undefined && r.surum !== undefined && r.surum !== null) m.set(r.id, r.surum);
  });
  _surumler[tablo] = m;
  _bulutSurumleri[tablo] = new Map(m);
  // Bekleyen kayıtların son denemedeki sürümü geri konur (v1.744.165, aşağıda `bekleyenSurumleriUygula`; B2 + yenileme).
  bekleyenSurumleriUygula(tablo);
}

// =============================================================================================
// YAZIM KİMLİĞİ (v1.744.165 — #400 bağımsız inceleme B1 / B2, 170). Kullanıcı (5 Aralık): "Yanıt kaybında yeniden deneme aynı
// işlemi tanısın; eksik veya çift kayıt oluşmasın. Gerçek çakışmadan sonra bayat cihaz verisi başka cihazın değişikliğini ezmesin.
// Bekleyen işlem kimliği ve koruması sayfa yenilemesinde korunsun."
//
// SORUN (ölçüldü, 170 §2): ana satır PATCH'i (`surum=eq.N`) sunucuda işlenip YANITI kaybolunca 030 aynı isteği yeniden dener; sürüm
// artık N+1 olduğu için 0 satır döner. 0 satır üç ayrı durumda aynıdır: (a) kendi yazmamızın yanıtı kayboldu, (c) başka cihaz yazdı.
// Eskiden ikisi de "çakışma" sayılıyordu: zarf duruyor, stok hareketi (`fis_yaz`) hiç gitmiyordu — atama + işçilik sonradan başka işle
// gidince hareketsiz tamamlanmış teslim oluşuyordu (B1). Üstelik çakışmada sürüm sunucudakine tazeleniyordu: bayat cihazın bir sonraki
// yazması koşulu geçip başkasının değişikliğini eziyordu (B2).
//
// AYIRT EDİCİ: içerik karşılaştırması YETMEZ — ürünün stok miktarı alt tablolarda (`variants`), başka cihaz yalnız stoğu değiştirdiyse ana
// satır sütunları aynı kalır, sürüm yine +1 olur; "içerik aynı → benim yazmam" demek onu ezerdi. Bu yüzden her PATCH, ana satırın `ek`
// alanına tek kullanımlık bir YAZIM KİMLİĞİ koyar. 0 satırdan sonra sunucu satırı okunur: sürüm TAM beklenen+1 VE yazım kimliği bizimki
// → kendi yazmamızdır (araya kimse girmedi: girseydi sürüm +2 olurdu; kimliğimizi taşıyan başka yazma ancak bizimkini okuduktan sonra,
// yani yine +2'de olabilir). Değilse gerçek çakışmadır.
//
// KALICILIK: kimlik PATCH'ten ÖNCE yerel depoya yazılır ({ tablo: { id: { beklenen, yz } } }) — sayfa istek yoldayken yenilense de
// yeniden gönderim (bekleyen kayıt defteri, 090 / 100) aynı kimlikle ve AYNI beklenen sürümle gider. Kesin sonuçta (1 satır, kendi yazma
// tanındı, gerçek çakışma, kayıt yok) silinir; yalnız istek düştüğünde (ağ) kalır.
// `ek` sütunu olan ana tablolar: urunler, cariler, siparisler, uretim (alt kaydı olanların hepsi). Alt kaydı olmayan küçük tablolarda
// (rezervasyon, onay, çöp, çek görseli) ana satır kaydın tamamıdır — orada içerik karşılaştırması güvenlidir (040).
const YAZIM_ANAHTAR = "bekleyen:yazim";
const YAZIM_KIMLIK_ALANI = "__yz";
const YAZIM_KIMLIGI_TABLOLARI = new Set(["urunler", "cariler", "siparisler", "uretim"]);
function yazimKayitlariOku() {
  try {
    const d = JSON.parse((typeof window !== "undefined" && window.localStorage && window.localStorage.getItem(YAZIM_ANAHTAR)) || "{}");
    return d && typeof d === "object" ? d : {};
  } catch (e) { return {}; }
}
function yazimKaydiAl(tablo, id) {
  const t = yazimKayitlariOku()[tablo];
  return (t && t[String(id)]) || null;
}
// girdi null → silinir.
function yazimKaydiYaz(tablo, id, girdi) {
  try {
    const d = yazimKayitlariOku();
    const t = d[tablo] || {};
    if (girdi) t[String(id)] = girdi; else delete t[String(id)];
    if (Object.keys(t).length) d[tablo] = t; else delete d[tablo];
    window.localStorage.setItem(YAZIM_ANAHTAR, JSON.stringify(d));
  } catch (e) { /* depo yoksa kimlik yalnız bu istekte geçerli */ }
}
// ANA SATIR ONARIM LİSTESİ (v1.744.172, açık madde Ç4 — kullanıcı: "başka cihazın değişikliğini ezme ihtimali varsa kapat"; ölçüldü,
// test/inceleme/ekran-yanit-kaybi.js Ç4). Üretim teslimi fişi sunucuda kestikten sonra üretim kartının ana satırı (aşama, adım tamam) ayrı
// yazılır. O yazma yoldayken sayfa kapanır, arada başka cihaz aynı kartı değiştirirse açılıştaki yeniden gönderim doğru biçimde ÇAKIŞIR (sürüm
// koşulu — başkasının notu korunur) ama teslimin kart üzerindeki etkisi hiçbir yerde kalmaz: kart kalıcı "Kesim / adım açık", iş yeniden
// okutulamaz ("dağıtılacak iş kalmamış"). Canlı yoldaki çakışma onarımı (079 `uretimAnaSatiriniYenidenUygula`) yalnız sayfa açıkken çalışır.
// Bu liste teslimin kart etkisini (üretim, proses, atama, bölüm tahakkuku) fiş kesilir kesilmez kalıcı tutar; ana satır yazıldığı ya da
// sunucu kaydında etki zaten bulunduğu an silinir. Açılışta / dakikada bir (079) bekleyen üretim yazması kalmamışsa sunucu kaydı okunur, etki
// YOKSA sunucunun GÜNCEL hâli üzerine uygulanıp sürüm koşuluyla yazılır (başka cihazın değişikliği korunur; arada yine yazan olursa yine
// çakışır, sonraki turda yeniden denenir). Tek sekme kapısı (099) sayesinde liste tek yazarlıdır.
const ANA_ONARIM_ANAHTAR = "bekleyen:anaSatirOnarim";
function anaSatirOnarimlariOku() {
  try {
    const d = JSON.parse((typeof window !== "undefined" && window.localStorage && window.localStorage.getItem(ANA_ONARIM_ANAHTAR)) || "[]");
    return Array.isArray(d) ? d.filter((x) => x && x.uretimId && x.atamaId !== undefined) : [];
  } catch (e) { return []; }
}
function _anaSatirOnarimlariYaz(d) {
  try {
    if (d.length) window.localStorage.setItem(ANA_ONARIM_ANAHTAR, JSON.stringify(d));
    else window.localStorage.removeItem(ANA_ONARIM_ANAHTAR);
  } catch (e) { /* depo yoksa liste yok — canlı yol yine çalışır */ }
}
// Aynı atama için tek girdi (son kazanır).
function anaSatirOnarimEkle(g) {
  const d = anaSatirOnarimlariOku().filter((x) => !(x.uretimId === g.uretimId && String(x.atamaId) === String(g.atamaId)));
  d.push({ ...g, zaman: Date.now(), deneme: 0 });
  _anaSatirOnarimlariYaz(d);
}
function anaSatirOnarimSil(uretimId, atamaId) {
  const d = anaSatirOnarimlariOku();
  const k = d.filter((x) => !(x.uretimId === uretimId && String(x.atamaId) === String(atamaId)));
  if (k.length !== d.length) _anaSatirOnarimlariYaz(k);
}
function anaSatirOnarimDenemeArtir(uretimId, atamaId) {
  const d = anaSatirOnarimlariOku().map((x) => (x.uretimId === uretimId && String(x.atamaId) === String(atamaId) ? { ...x, deneme: (x.deneme || 0) + 1 } : x));
  _anaSatirOnarimlariYaz(d);
}
// TESLİMİN REZERVASYON TÜKETİMİ DEFTERİ (dört bölüm kapanışı, Z3). Sunucu yolunda teslim fişi (`fis_kes`) stok, atama, işçilik ve sipariş
// kalemlerini TEK işlemde yazar; stok rezervasyonunun `tuketilen` artışı ise fiş yanıtı geldikten SONRA ayrı yazılıyordu. Yanıt yolda
// kalıp sayfa kapanınca (zincir E1: fiş sunucuda, yanıt dönmedi) bu yazma hiç yapılmıyordu: hammadde tüketildiği hâlde rezervasyon açık
// kalıyor (miktar 3, tüketilen 0), emir bitse de kapanmıyor, serbest stok 3 eksik görünüyordu ("hayalet ayrılmış").
// Artık fark fiş GÖNDERİLMEDEN önce buraya yazılır: { istek (fişin istek kimliği), fark: [{ id, once, sonra }], uretimId, siparisNo, zaman }.
// Yanıt gelince fark bugünkü yoldan yazılır ve girdi silinir. Gelmezse (079, açılışta / dakikada bir) sunucuya fişin istek kimliğiyle
// sorulur: fiş VARSA fark güncel rezervasyona uygulanır; YOKSA (fiş hiç yazılmadı) ve girdi 5 dakikadan eskiyse bırakılır; okunamazsa kalır.
// Uygulama tek yönlü ve tekrar güvenli (`rezTuketimFarkiniUygula`): değer hâlâ `once` ise `sonra` yazılır, zaten `sonra` ise dokunulmaz,
// başka bir değere değişmişse yalnız fark eklenir (0 ile miktar arasında kırpılarak). Tek sekme kapısı (099) sayesinde liste tek yazarlıdır.
const REZ_ONARIM_ANAHTAR = "bekleyen:rezTuketim";
function rezTuketimOnarimlariOku() {
  try {
    const d = JSON.parse((typeof window !== "undefined" && window.localStorage && window.localStorage.getItem(REZ_ONARIM_ANAHTAR)) || "[]");
    return Array.isArray(d) ? d.filter((x) => x && x.istek && Array.isArray(x.fark)) : [];
  } catch (e) { return []; }
}
function _rezTuketimOnarimlariYaz(d) {
  try {
    if (d.length) window.localStorage.setItem(REZ_ONARIM_ANAHTAR, JSON.stringify(d));
    else window.localStorage.removeItem(REZ_ONARIM_ANAHTAR);
  } catch (e) { /* depo yoksa liste yok — canlı yol yine çalışır */ }
}
function rezTuketimOnarimEkle(g) {
  if (!g || !g.istek || !Array.isArray(g.fark) || g.fark.length === 0) return;
  const d = rezTuketimOnarimlariOku().filter((x) => x.istek !== g.istek);
  d.push({ ...g, zaman: Date.now() });
  _rezTuketimOnarimlariYaz(d);
}
function rezTuketimOnarimSil(istek) {
  const d = rezTuketimOnarimlariOku();
  const k = d.filter((x) => x.istek !== istek);
  if (k.length !== d.length) _rezTuketimOnarimlariYaz(k);
}
// İki rezervasyon listesi arasındaki `tuketilen` farkı (kimlikli kayıtlar; saf). Teslim / iş verme hesabının sonucu → deftere yazılacak fark.
function rezTuketimFarki(eskiListe, yeniListe) {
  const eski = new Map((eskiListe || []).filter((r) => r && r.id != null).map((r) => [r.id, r]));
  const fark = [];
  (yeniListe || []).forEach((r) => {
    if (!r || r.id == null) return;
    const o = eski.get(r.id);
    const once = stokYuvarla((o && o.tuketilen) || 0), sonra = stokYuvarla(r.tuketilen || 0);
    if (o && Math.abs(once - sonra) > 1e-9) fark.push({ id: r.id, once, sonra });
  });
  return fark;
}
// Farkı güncel listeye uygula (saf, tekrar güvenli — yukarıdaki kural). Değişmediyse aynı dizi döner. Listede olmayan kayıt atlanır
// (bu arada silinmiş — örn. plan geri alındı; geri getirilmez).
function rezTuketimFarkiniUygula(liste, fark) {
  const f = new Map((fark || []).map((x) => [x.id, x]));
  let degisti = false;
  const yeni = (liste || []).map((r) => {
    const x = r && f.get(r.id);
    if (!x) return r;
    const simdi = stokYuvarla(r.tuketilen || 0);
    let hedef;
    if (Math.abs(simdi - x.sonra) < 1e-9) return r;
    if (Math.abs(simdi - x.once) < 1e-9) hedef = x.sonra;
    else hedef = stokYuvarla(Math.min(Math.max(0, simdi + (x.sonra - x.once)), r.miktar || 0));
    if (Math.abs(hedef - simdi) < 1e-9) return r;
    degisti = true;
    return { ...r, tuketilen: hedef };
  });
  return degisti ? yeni : liste;
}
// TEK KAYDIN SÜRÜMÜ (v1.744.172, M — 079 `uretimAnaSatiriniYenidenUygula`): o kayıt sunucudan az önce okunduğunda ve ekranı / fark tabanı
// aynı anda sunucu hâline kurulduğunda. Başka hiçbir kayda dokunmaz (ertelenmiş alanların sürümü bayat kalmalı — 100 B8).
function kayitSurumunuYukle(tablo, id, surum) {
  if (surum === undefined || surum === null) return;
  if (!_surumler[tablo]) _surumler[tablo] = new Map();
  _surumler[tablo].set(id, surum);
}
// Sınama gözlemi (birim-yazim-kimligi): tablonun sürüm haritası — yalnız okuma.
function surumHaritasi(tablo) { return _surumler[tablo] || null; }
function yazimKimligiUret() {
  return `yz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
// GÖNDERİLEN İÇERİĞİN ÖZÜ (v1.744.172, D2 — bağımsız inceleme bulgusu 1, 171). Kullanıcı (5 Aralık): "Aynı kayda yeni değişiklik eklenmesi,
// önceki yazmanın kimliğiyle 'zaten gönderildi' sayılmasın. Gönderilen içerik ile yeni değişiklik ayrı izlensin."
// SORUN: yazım kimliği "aynı beklenen sürüm → aynı kimlik" kuralıyla yeniden kullanılıyor (yanıt kaybını ancak öyle tanırız). Kimlik ilk
// gönderimde sunucuya işlenmiş, sayfa kapanmış, açılınca kayda YENİ bir değişiklik eklenmişse ikinci gönderim 0 satır alır, sunucu satırı
// bizim kimliğimizi taşır → "kendi yazmamız" denip yeni değişiklik gönderilmiş sayılırdı (sessiz kayıp). Kimliğin yanında, o kimlikle
// sunucuya giden satırın ÖZÜ tutulur; "kendi" kararında öz farklıysa ana satır yeni sürüm koşuluyla (ve yeni kimlikle) bir kez daha yazılır
// (040). Öz: gövdenin sürüm ve yazım kimliği dışındaki her alanı, anahtar sırasından bağımsız; 32 bitlik iki karma (çakışma olasılığı
// ihmal edilir, çakışsa da sonuç "bir kez fazla yazıldı" değil "yeni değişiklik gönderilmedi" olurdu — bu yüzden iki ayrı karma). Saf.
function yazimOzu(govde) {
  const sirali = (v) => {
    if (v === undefined || v === null) return null;
    if (Array.isArray(v)) return v.map(sirali);
    if (typeof v === "object") { const o = {}; Object.keys(v).sort().forEach((k) => { const n = sirali(v[k]); if (n !== null) o[k] = n; }); return o; }
    return v;
  };
  const g = { ...(govde || {}) };
  delete g.surum;
  if (g.ek && typeof g.ek === "object") { const { [YAZIM_KIMLIK_ALANI]: _yz, ...ek } = g.ek; g.ek = ek; }
  const metin = JSON.stringify(sirali(g));
  let a = 5381, b = 52711;
  for (let i = 0; i < metin.length; i++) { const c = metin.charCodeAt(i); a = ((a * 33) ^ c) >>> 0; b = (Math.imul(b, 31) + c) >>> 0; }
  return `${metin.length.toString(36)}.${a.toString(36)}.${b.toString(36)}`;
}
// BEKLEYEN DEFTERİN TABLO KOPYASI / GERİ KURULMASI (v1.744.172, D1): ön kayıt (040 `_yazmaOnKaydi`) defteri ağa çıkmadan doldurur; gerçek
// sürüm çakışmasında çakışan kayıtların ön kaydı geri alınır (onlar bayat yerel hâldir, yeniden gönderilmeleri başkasını ezerdi).
function bekleyenDefterTablosu(tablo) {
  const t = bekleyenKayitlariOku()[tablo];
  return t ? JSON.parse(JSON.stringify(t)) : null;
}
function bekleyenDefterTablosunuKur(tablo, t) {
  const d = bekleyenKayitlariOku();
  const bos = !t || (!Object.keys(t.ana || {}).length && !Object.values(t.cocuk || {}).some((c) => Object.keys(c || {}).length));
  if (bos) delete d[tablo]; else d[tablo] = t;
  bekleyenKayitlariYaz(d);
}
// Tablonun yazım kayıtlarının hepsi (başarılı yazma sonu, 040 `_yazmaBitti`: defterle birlikte temizlenir — tablo kuyruğu sıralı).
function yazimKayitlariniTemizle(tablo) {
  try {
    const d = yazimKayitlariOku();
    if (!d[tablo]) return;
    delete d[tablo];
    window.localStorage.setItem(YAZIM_ANAHTAR, JSON.stringify(d));
  } catch (e) { /* */ }
}
// BEKLEYEN KAYDIN SÜRÜMÜ (B2, yenileme): bekleyen kayıt defterindeki ("yaz") ana kayıt ekranda YEREL hâliyle durur (090 "yerel kazanır").
// Sürüm sunucudan taze yüklenirse, o yerel hâl başka cihazın arada yaptığı değişikliğin ÜSTÜNE koşulsuz gider. Son denemenin beklediği
// sürüm geri konur: sunucu hâlâ oradaysa yazma tutar; kendi (yanıtı kaybolmuş) yazmamızsa 040 yazım kimliğinden tanır; başkası yazdıysa
// gerçek çakışmadır (040: kayıt incelemeye alınır, öteki kayıtlar gider). Sürüm haritası yüklendikten hemen sonra çağrılır.
function bekleyenSurumleriUygula(tablo) {
  const k = yazimKayitlariOku()[tablo];
  const t = bekleyenKayitlariOku()[tablo];
  if (!k || !t || !t.ana) return 0;
  const m = _surumler[tablo] || (_surumler[tablo] = new Map());
  let n = 0;
  Object.entries(k).forEach(([id, g]) => {
    if (t.ana[id] !== "yaz" || !g || !Number.isFinite(Number(g.beklenen))) return;
    // YENİ KAYIT (v1.744.172, D1): ön kaydı "beklenen 0" ile tutulur (POST sürüm 1 yazar). Bulutta yoksa POST hiç işlenmemiştir → sürüm
    // konmaz, yeniden POST gider. Bulutta varsa sürüm 0 konur: PATCH 0 satır alır, 040 yazım kimliğinden kendi POST'umuz mu (sürüm 1,
    // kimlik bizim) yoksa başka cihaz mı değiştirmiş, ona bakar — bulut sürümüyle koşulsuz üzerine yazılmaz.
    if (g.yeni && !m.has(id)) return;
    m.set(id, Number(g.beklenen)); n++;
  });
  return n;
}

function surumCakismasiBildir(tablo, idler, teshis) {
  console.warn("Sürüm çakışması:", tablo, idler, teshis);
  if (typeof window !== "undefined" && window.__surumCakismaBildir) {
    window.__surumCakismaBildir(tablo, idler, teshis);
  }
}

// Sütunun varlığı açılışta BİR KEZ yoklanır. Boş tabloya bakıp karar vermek yetmez: satır yoksa
// hangi sütunların olduğu anlaşılmaz. Sütun sorgusu ise tablo boş olsa da kesin cevap verir.
async function surumDesteginiYokla() {
  try {
    await supabaseIstek("urunler?select=surum&limit=1");
    surumDesteklenmiyor = false;
  } catch (e) {
    surumDesteklenmiyor = true;
    console.warn("`surum` sütunu bulunamadı — iyimser kilitleme kapalı. surum-sutunu.sql çalıştırılmalı.", e);
  }
}

// Renk yeniden adlandırma gibi işlemler yüzlerce kaydı birden güncelleyebiliyor. Her kayıt ayrı
// istek olduğu için hepsini aynı anda açmak tarayıcıyı da sunucuyu da tıkar; sınırlı sayıda
// istek paralel yürütülür.
async function sirayla(isler, esZamanli = 6) {
  for (let i = 0; i < isler.length; i += esZamanli) {
    await Promise.all(isler.slice(i, i + esZamanli).map((f) => f()));
  }
}

// Kimliği PostgREST koşuluna gömer.
//
// TIRNAK YOK — ve bu ayrım pahalıya mal oldu. PostgREST'te `in.("a","b")` içindeki çift tırnaklar
// AYIRICI görevi görür ve soyulur; `eq."a"` içindekiler ise DEĞERİN PARÇASI sayılır. Yani tırnaklı
// bir eq koşulu, tırnak karakterlerini de içeren bir kimlik arar ve hiçbir satıra denk gelmez.
//
// Sonuç: her koşullu güncelleme sıfır satır günceller ve iyimser kilitleme bunu "başka bilgisayar
// değiştirdi" sanır. Kullanıcı sürekli sahte çakışma görür, hiçbir kaydı güncelleyemez. Teşhis
// satırında "beklenen 7 · sunucuda 7" (yani EŞİT) görülmesi bunu ele verdi — sürümler tutuyorsa
// koşulun tutmamasının tek sebebi kimlik filtresidir.
//
// `in.()` tarafında tırnak DOĞRU ve gerekli (bkz. supabaseSil); ikisini karıştırmamak lazım.
// encodeURIComponent nokta, virgül, parantez gibi karakterleri zaten güvenli hâle getiriyor.
function pgKimlik(id) {
  return encodeURIComponent(String(id));
}

