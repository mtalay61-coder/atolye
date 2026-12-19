// Kimlik listesiyle silme. Kimlikler URL'ye gömüldüğü için KAÇIŞ ŞART:
// içinde nokta, virgül, eğik çizgi ya da parantez geçen bir kimlik sorguyu bozar ve
// PostgREST'in yanlış satırları hedeflemesine — ya da isteğin tamamen başarısız olmasına — yol açar.
//
// Ayrıca liste uzun olabilir: URL uzunluk sınırına takılmamak için parçalara bölünür.
async function supabaseSil(tablo, idler) {
  const parcaBoyu = 100;
  for (let i = 0; i < idler.length; i += parcaBoyu) {
    const parca = idler.slice(i, i + parcaBoyu);
    const liste = parca
      .map((id) => encodeURIComponent(`"${String(id).replace(/"/g, '\\"')}"`))
      .join(",");
    await supabaseIstek(`${tablo}?id=in.(${liste})`, { method: "DELETE" });
  }
}

// BİLEŞİK ANAHTARLI SİLME — kimliği tek bir `id` sütunu OLMAYAN tablolar için.
//
// `varyantlar`ın kimliği urun_id+renk+beden'dir; uygulamanın ürettiği `urun_id|renk|beden`
// dizesi yalnızca fark hesabı için var, veritabanında böyle bir sütun YOK. Bu yüzden
// `id=in.(...)` ile silmek hiçbir satıra denk gelmez — eskiden bu tablolar silmeden tamamen
// muaf tutuluyordu (`!cocuk.cakisma`) ve silinen renk/beden buluttan hiç kalkmıyordu.
//
// Satır satır gidiyor: bir istekte birleştirmek `or=(and(...),...)` mantık ağacı gerektirir ve
// oradaki tırnak kuralları `eq.`ten farklıdır. Bu projede tam o fark yüzünden HİÇBİR güncelleme
// buluta gitmemişti (v1.11–v1.18); eşleşmeyen bir DELETE de aynı biçimde sessiz kalırdı.
// Varyant silme seyrek bir işlem, istek sayısı sorun değil.
//
// KOŞUL BİÇİMİ `in.("deger")`, `eq.deger` DEĞİL. İkisi de çalışabilirdi ama `in.()` bu projede
// ZATEN KANITLANMIŞ yol (`supabaseSil` onu kullanıyor) ve tırnak kuralı orada nettir: ayırıcı
// sayılıp soyulur. Böylece virgül, parantez ve nokta içeren renk adları da güvenle geçer,
// bedensiz malzemenin boş dizesi (`in.("")`) de belirsizlik bırakmaz. `eq.` tarafında tırnak
// değerin PARÇASI sayılır — bu proje tam o yüzden yedi sürüm boyunca buluta hiç yazamadı.
// GRUPLU (v1.724.1 — kullanıcı, telefonda 305 renk · 57 ürün dönüştürürken "Failed to fetch"): yeniden adlandırma binlerce
// varyantı siliyor; satır başına bir istek telefon bağlantısında kopuyordu. Son alan dışındaki alanları aynı olan satırlar
// tek istekte gider: `urun_id=in.("X")&renk=in.("R")&beden=in.("40","41",…)` — filtreler VE'lenir, son alan listede olanlar
// tam o satırlardır (çapraz çarpım yok; ürün+renk grubu içinde beden listesi). Son alanı NULL olan satır listeye giremez
// (`is.null` gerekir), o satır tek başına gider. Liste 100'er parça (URL uzunluğu).
async function supabaseSilBilesik(tablo, alanlar, kayitlar) {
  const kosul = (alan, deger) => {
    // Yazarken alan hiç gönderilmediyse sütun NULL'dır; eşitlik NULL'a denk gelmez, `is.null` gelir.
    if (deger === null || deger === undefined) return `${alan}=is.null`;
    return `${alan}=in.(${encodeURIComponent(`"${String(deger).replace(/"/g, '\\"')}"`)})`;
  };
  const sonAlan = alanlar[alanlar.length - 1];
  const onAlanlar = alanlar.slice(0, -1);
  const gruplar = new Map();   // ön alanların koşul dizesi → son alan değerleri
  const tekler = [];           // son alanı NULL olanlar
  for (const k of kayitlar) {
    if (k[sonAlan] === null || k[sonAlan] === undefined) { tekler.push(k); continue; }
    const anahtar = onAlanlar.map((a) => kosul(a, k[a])).join("&");
    if (!gruplar.has(anahtar)) gruplar.set(anahtar, []);
    gruplar.get(anahtar).push(String(k[sonAlan]));
  }
  for (const [onKosul, degerler] of gruplar) {
    for (let i = 0; i < degerler.length; i += 100) {
      const liste = degerler.slice(i, i + 100).map((d) => encodeURIComponent(`"${d.replace(/"/g, '\\"')}"`)).join(",");
      await supabaseIstek(`${tablo}?${onKosul ? `${onKosul}&` : ""}${sonAlan}=in.(${liste})`, { method: "DELETE" });
    }
  }
  for (const k of tekler) {
    await supabaseIstek(`${tablo}?${alanlar.map((a) => kosul(a, k[a])).join("&")}`, { method: "DELETE" });
  }
}

// PARÇALI EKLEME/GÜNCELLEME (v1.724.1, aynı olay): binlerce satır tek POST gövdesinde (birkaç MB) gidince telefonda
// istek düşüyordu. Satırlar `satirlariEsitle`den sonra 400'erlik parçalarla sırayla gönderilir; merge-duplicates
// olduğu için yarıda kalan bir parça bir sonraki denemede yeniden gönderilebilir.
// BOYUTA GÖRE DE (v1.725.1 — telefonda her denemede düşen stok yazması): ürün satırı görselleri (base64) taşıyor; 400 ürünlük
// bir parça onlarca MB edebiliyor. Parça hem 400 satırı hem ~900 KB'ı aşmaz; tek satır sınırdan büyükse tek başına gider.
const POST_PARCA_BOYU = 400;
const POST_PARCA_BAYT = 900 * 1024;
function postParcalari(satirlar, enFazlaSatir = POST_PARCA_BOYU, enFazlaBayt = POST_PARCA_BAYT) {
  const parcalar = [];
  let parca = [], boy = 2;
  (satirlar || []).forEach((r) => {
    const b = JSON.stringify(r).length + 1;
    if (parca.length && (parca.length >= enFazlaSatir || boy + b > enFazlaBayt)) { parcalar.push(parca); parca = []; boy = 2; }
    parca.push(r); boy += b;
  });
  if (parca.length) parcalar.push(parca);
  return parcalar;
}
// KORUNAN SÜTUN NULL'LA TAMAMLANMAZ (v1.744.923, 7-0a — 036): `satirlariEsitle` pakette olan anahtarı öteki satırlara null olarak
// ekliyor; korunan mali sütunu (fiyat, tamir ücreti…) gönderilmeyen satıra null eklenirse upsert o değeri SİLERDİ. `korunanlar`
// verilirse satırlar önce "hangi korunan sütunu taşıyor" imzasına göre gruplanır, eşitleme grup içinde yapılır. Korunan sütunu
// olmayan tablolarda (korunanlar boş) davranış ve istek sayısı DEĞİŞMEDİ.
function korunanImzayaGorePaketle(satirlar, korunanlar) {
  if (!korunanlar || !korunanlar.length) return [satirlar || []];
  const gruplar = new Map();
  (satirlar || []).forEach((r) => {
    const imza = korunanlar.map((k) => (r && r[k] !== undefined ? "1" : "0")).join("");
    if (!gruplar.has(imza)) gruplar.set(imza, []);
    gruplar.get(imza).push(r);
  });
  return [...gruplar.values()];
}
async function supabasePostParcali(yol, satirlar, korunanlar) {
  const parcalar = korunanImzayaGorePaketle(satirlar, korunanlar).flatMap((g) => postParcalari(satirlariEsitle(g)));
  for (const parca of parcalar) {
    await supabaseIstek(yol, {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(parca),
    });
  }
}

// Bir tablonun ana ve alt kayıtlarını buluta yazar.
// =============================================================================================
// TABLO BAŞINA YAZMA KUYRUĞU
//
// SORUN: aynı tabloya iki yazma zaman içinde ÖRTÜŞÜRSE ikisi de farkı aynı anda hesaplıyor ve
// ikisi de aynı `surum=eq.N` koşulunu gönderiyor. Birincisi geçiyor, sunucudaki sürüm N+1
// oluyor; ikincisi sıfır satır alıp "başka bilgisayar değiştirdi" diyor. Oysa çakıştığı taraf
// KENDİSİ. Kullanıcıya yalan söylenmiş, işi de boşa gitmiş oluyor.
//
// Bu, iyimser kilitlemenin klasik tuzağı: kilit ancak yazmalar sıralıysa doğru cevap verir.
// Fark hesabı da kuyruğun İÇİNDE kalmalı — dışarıda kalsaydı ikinci yazma yine bayat sürümle
// hesaplanırdı ve kuyruk hiçbir şey çözmezdi.
//
// Kuyruk yalnızca AYNI tablo için bekletir; farklı tablolar paralel gitmeye devam eder.
// AD NOTU: `_yazmaKuyrugu` adı zaten alınmış (aşağıda, localStorage yazmalarını sıraya sokan
// kuyruk). Aynı adı ikinci kez tanımlamak modülü komple çökertiyor ve uygulama hiç açılmıyor —
// bir kez yaşandı. Bulut kuyruğu ayrı bir adla duruyor.
const _bulutYazmaKuyrugu = {};
function tabloKuyrugunaAl(tablo, is) {
  const onceki = _bulutYazmaKuyrugu[tablo] || Promise.resolve();
  // Önceki yazma hata verse de kuyruk ilerlemeli: `then(is, is)` her iki dalda da devam eder.
  const yeni = onceki.then(is, is);
  // Kuyruk referansı hatayı yutan bir sözle tutuluyor, yoksa bir hata tüm sırayı kilitlerdi.
  _bulutYazmaKuyrugu[tablo] = yeni.then(() => {}, () => {});
  return yeni;
}

// TOPLU YAZMADA ALAN KÜMELERİ EŞİT OLMALI (v1.602.0 — kullanıcı, çoklu cihaza geçince: "Yeniden dene tıklayınca
// sayı artıyor", Supabase 400 PGRST102 "All object keys must match"). PostgREST tek istekte birden çok satır
// alırken her satırın AYNI anahtarları taşımasını ister. Bizim satırlar `semaDisiAlanlar` yüzünden farklı
// çıkabiliyor: şema dışı alanı olan kayıt `ek` taşır, olmayan taşımaz. Tek kayıtlı yazmalarda görünmez; iki
// cihazdan arka arkaya girilen siparişler aynı pakete düşünce (10 kalemden 3'ünde ek alan var) istek
// reddediliyor ve bekleyen defter her denemede büyüyor. Çözüm: paketteki bütün anahtarların birleşimi alınır,
// eksik olan anahtar `null` ile doldurulur. Yalnız pakette ZATEN olan anahtarlar eklenir — olmayan bir sütun
// uydurulmaz. Saf; birim testi `birim-satir-esitle`.
function satirlariEsitle(satirlar) {
  const anahtarlar = [];
  const gorulen = new Set();
  (satirlar || []).forEach((r) => Object.keys(r || {}).forEach((k) => { if (!gorulen.has(k)) { gorulen.add(k); anahtarlar.push(k); } }));
  return (satirlar || []).map((r) => {
    const s = {};
    anahtarlar.forEach((k) => { s[k] = r && r[k] !== undefined ? r[k] : null; });
    return s;
  });
}

function supabaseTabloEsitle(tablo, kayitlar, secenek) {
  // Yazma zarfı (v1.727.0, aşağıda): işlemin öteki tablolarıyla birlikte tek sunucu işleminde yazılır.
  if (secenek && secenek.zarf && secenek.zarf.kabul(tablo)) return secenek.zarf.ekle(tablo, kayitlar, secenek);
  return tabloKuyrugunaAl(tablo, () => _tabloEsitleUygula(tablo, kayitlar, secenek));
}

// =============================================================================================
// TOPLU SİLME KİLİDİ (v1.712.0 — kullanıcı, 19 Ekim: "Üretim fişleri silindi … çok sıkı kontrol etmemiz
// gerekiyor, bu çok önemli. Bunun yüzünden hâlâ kullanmaya başlamadım!")
//
// Fark katmanı "bellekteki eski hâlde olup yeni hâlde olmayan" her kaydı SİLİNECEK sayar ve buluta DELETE
// gönderir. Bu, tek kaydın silinmesi için doğru; ama ekrandaki liste bir sebeple EKSİK ya da BAYAT gelmişse
// (eski bir JSON yedeği, bekleyen yazması olan eski bir yerel kopya, yarım okunmuş bir tablo) aynı mekanizma
// buluttaki bütün üretimleri / hareketleri sessizce siler — ve bunu "N silindi" diye günlüğe yazıp geçer.
// Kullanıcının hiçbir işlemi "bütün üretimleri sil" demek değildir; o ölçekte silme ancak sıfırlama ya da
// çöp boşaltma gibi AÇIKÇA izin verilen yollardan gelebilir.
//
// Kural (saf, birim testi `birim-toplu-silme-kilidi`): bir yazmada bir tablodan (ana ya da alt) silinecek kayıt
// sayısı hem TOPLU_SILME_ESIGI'ne ulaşıyor hem de bellekteki eski hâlin yarısından azı kalmıyorsa yazma
// DURUR — hiçbir istek gitmez, bellek geri alınır, bekleyen deftere YAZILMAZ (yazılsaydı açılışta yeniden
// denenirdi), günlüğe "TOPLU SİLME ENGELLENDİ" düşer ve kullanıcıya şerit çıkar. Tek siparişin 40 kalemi,
// bir üretimin 60 hareketi (tablonun küçük bir yüzdesi) geçer; tablonun yarısını götüren yazma geçmez.
// Yeni kurulumdaki küçük tablolarda (20 kayıttan az) kilit devreye girmez — eşik mutlak sayıyla da korunur.
const TOPLU_SILME_ESIGI = 20;
function topluSilmeEngeliMi(silinenSayisi, oncekiSayi) {
  const silinen = Number(silinenSayisi) || 0;
  const onceki = Number(oncekiSayi) || 0;
  return silinen >= TOPLU_SILME_ESIGI && silinen * 2 >= onceki;
}
// Yazma öncesi bütün ana/alt farkları ölçer; engel varsa ilkini döner, yoksa null.
function topluSilmeEngeliBul(tablo, fark, cocukFarklari, bellekYedegi) {
  const boy = (ad) => (bellekYedegi && bellekYedegi[ad] ? bellekYedegi[ad].size : 0);
  if (topluSilmeEngeliMi((fark.silinen || []).length, boy(tablo))) {
    return { tablo, silinen: fark.silinen.length, onceki: boy(tablo) };
  }
  for (const { cocuk, cFark } of cocukFarklari || []) {
    const ad = `${tablo}::${cocuk.tablo}`;
    const silinen = cocuk.cakisma ? bilesikNetKayip(cocuk.cakisma, cFark) : (cFark.silinen || []).length;
    if (topluSilmeEngeliMi(silinen, boy(ad))) {
      return { tablo: cocuk.tablo, silinen, onceki: boy(ad) };
    }
  }
  return null;
}
// YENİDEN ADLANDIRMA SİLME DEĞİLDİR (v1.725.0 — kullanıcı, 28 Ekim: telefonda 24 Ekim'den beri "Buluta gönderilemeyen kayıt
// var: Stok kartları", "Yeniden dene" sonuç vermiyor). Bileşik anahtarlı alt tabloda (varyantlar: urun_id+renk+beden) renk adı
// değişince kimlik değişir: fark katmanı eski satırı SİLİNEN, yenisini EKLENEN sayar. 305 rengin kodlanması binlerce "silinen"
// üretti; ilk yazma ağda düştü (Failed to fetch), izinli çağrı bir daha yapılmadı, dakikada bir çalışan "Yeniden dene" ise
// izinsiz gittiği için her seferinde bu kilide takıldı — üstelik kilit hatası deftere yazılmadığından ekranda dört gün boyunca
// eski "Failed to fetch" kaldı. Ölçü artık NET KAYIP: ana kayıt (urun_id) başına silinen − eklenen, eksiye düşmez, toplanır.
// Ürünün bütün satırları gidip yerine bir şey gelmezse (gerçek toplu silme) sayılır; adı değişen satırlar sayılmaz. Bir ürünün
// kaybını başka ürünün artışı örtemez (ürün başına hesap). Kimlikli alt tablolarda (hareketler…) ad değişikliği güncellemedir,
// kural değişmedi. Saf; birim testi `birim-toplu-silme-kilidi`.
function bilesikNetKayip(cakisma, cFark) {
  const ebeveyn = String(cakisma).split(",")[0].trim();
  const fark = new Map();
  (cFark.silinenKayitlar || []).forEach((k) => { const p = String(k && k[ebeveyn]); fark.set(p, (fark.get(p) || 0) + 1); });
  (cFark.eklenen || []).forEach((k) => { const p = String(k && k[ebeveyn]); fark.set(p, (fark.get(p) || 0) - 1); });
  let net = 0;
  fark.forEach((n) => { if (n > 0) net += n; });
  return net;
}

// ---------------------------------------------------------------------------------------------------------------------
// YAZMA AŞAMALARA AYRILDI (v1.727.0 — YAZMA ZARFI). Bir fişin stok ve cari farkı TEK sunucu işlemiyle (fis_yaz) gidebilsin
// diye tek tablonun yazması dört aşamaya bölündü: hazırlık (fark + bellek yedeği + toplu silme kilidi) → ana kayıtlar
// (sürüm kilitli) → alt kayıtlar (REST ya da v2 köprüsü, 038) → silinen ana kayıtlar. Tek tablo `_tabloEsitleUygula`,
// birden çok tablo `_zarfUygula` bu aşamaları sırayla çağırır; hata yolu (bellek geri + bekleyen defter) ikisinde aynı.
// Davranış tek tablo için DEĞİŞMEDİ.
// ---------------------------------------------------------------------------------------------------------------------
function _yazmaHazirla(tablo, kayitlar, secenek = {}) {
  const sema = TABLO_SEMA[tablo];

  // BELLEK YEDEĞİ — ANA + ALT (v1.556.0). tabloFarki belleği çağrıldığı anda "yazıldı" diye işaretliyor.
  // Yazma DÜŞERSE (internet/elektrik kesintisi, sunucu hatası) bu yalan olur ve kayıt bir daha hiç
  // gönderilmez: kullanıcı (3 Ekim): "Jut stoğu açtım, reçeteye ekledim, silmedim ama stokta görünmüyor;
  // reçetede görünüyor — bir ara elektrik gitti, internetsiz çalıştım". Jut internetsiz açıldı → POST düştü
  // → bellek "Jut bulutta" dedi → internet gelince sıradaki yazma yalnız reçeteyi gönderdi, başarılı olunca
  // bekleyen yazma defteri de silindi → bir sonraki açılışta buluttan okununca Jut YOKTU.
  // Artık: hata/çakışmada ana ve alt belleklerin hepsi geri alınır; değişenler kalıcı deftere yazılır
  // (`bekleyenKayitEkle`) ki uygulama kapanıp açılsa da gönderilsin.
  const bellekAdlari = [tablo, ...(sema.cocuklar || []).map((c) => `${tablo}::${c.tablo}`)];
  const bellekYedegi = {};
  bellekAdlari.forEach((b) => { bellekYedegi[b] = _sonHal[b] ? new Map(_sonHal[b]) : null; });
  const bellegiGeriAl = () => bellekAdlari.forEach((b) => {
    if (bellekYedegi[b]) _sonHal[b] = bellekYedegi[b]; else delete _sonHal[b];
  });

  // 1) ANA KAYITLAR — ve ALT KAYIT FARKLARI ÖNCEDEN (ağa çıkmadan): yazma yarıda düşerse ne
  // gönderilecekti, tamamı bilinsin (deftere o yazılır).
  const fark = tabloFarki(tablo, kayitlar);
  const cocukFarklari = (sema.cocuklar || []).map((cocuk) => {
    const duz = [];
    (kayitlar || []).forEach((k) => { cocuk.cikar(k).forEach((c) => duz.push(c)); });
    const kimlikli = duz.map((c) => ({ ...c, __k: cocuk.anahtar(c) }));
    return { cocuk, cFark: tabloFarki(`${tablo}::${cocuk.tablo}`, kimlikli.map((c) => ({ ...c, id: c.__k }))) };
  });
  // İNCELEMEDEKİ SATIRLAR PAKETTEN AYRILIR (v1.744.0, F2): sunucunun kalıcı olarak reddettiği satır (030 incelemeOku) gönderilmez;
  // fark belleği o satır için ESKİ hâline döner (gönderilmedi sayılır, sonraki yazmada yine farktır), yerel hâli yedeklenir.
  incelemeyiAyikla(tablo, fark, cocukFarklari, bellekYedegi);
  // OKUNUR ÖZET (v1.744.17, 025 `degisimOzeti`): eski hâl = fark belleğinin yazmadan önceki kopyası. Hata günlüğü kirletmesin.
  let degisimler = null;
  try { degisimler = degisimMetni(tablo, degisimOzeti(tablo, fark, bellekYedegi[tablo])); } catch (e) { degisimler = null; }
  // TOPLU SİLME KİLİDİ — ağa çıkmadan önce (yukarıdaki yorum). `secenek.topluSilmeIzni` yalnız sıfırlama,
  // çöp boşaltma ve kullanıcının silinecek sayıyı görüp onayladığı yedek geri yüklemesinden gelir.
  const engel = secenek && secenek.topluSilmeIzni ? null : topluSilmeEngeliBul(tablo, fark, cocukFarklari, bellekYedegi);
  if (engel) {
    bellegiGeriAl();
    gunlukYaz(`TOPLU SİLME ENGELLENDİ: ${engel.tablo} — ${engel.silinen} kayıt silinecekti (eski hâlde ${engel.onceki})`, "guvenlik",
      { tablo: engel.tablo, anaTablo: tablo, silinen: engel.silinen, onceki: engel.onceki });
    const e = new Error(`Toplu silme engellendi: ${engel.tablo} tablosundan ${engel.silinen} kayıt (eldeki ${engel.onceki} kayıttan) `
      + `tek yazmada silinecekti; bu bir hata belirtisidir, buluta DOKUNULMADI. Sayfayı yenileyip buluttaki hâli yükleyin. `
      + `Silme gerçekten isteniyorsa Tanımlar › Bakım'dan (sıfırlama / çöp / yedek) açık onayla yapılır.`);
    e.topluSilmeEngeli = true;
    throw e;
  }
  return { tablo, kayitlar, secenek: secenek || {}, sema, bellekYedegi, bellegiGeriAl, fark, cocukFarklari, sayim: null, degisimler };
}

// İnceleme ayıklaması (yukarıda). Satır kimliğiyle ya da üst kaydının kimliğiyle (silinen siparişin kalemleri) eşleşen kayıt
// farktan çıkar; bellek o kayıt için yedekteki hâline döner. Saf değil (fark belleği); incelemedeki satır yoksa hiçbir şey yapmaz.
function incelemeyiAyikla(tablo, fark, cocukFarklari, bellekYedegi) {
  const haric = typeof incelemedekiSatirlar === "function" ? incelemedekiSatirlar(tablo) : null;
  if (!haric || haric.size === 0) return;
  const ustAlanlar = ["siparis_id", "uretim_id", "urun_id", "cari_id"];
  const eslesir = (k) => !!k && (haric.has(String(k.id)) || ustAlanlar.some((a) => k[a] != null && haric.has(String(k[a]))));
  const geriKoy = (bellek, kayitlar) => {
    const yedek = bellekYedegi[bellek];
    if (!_sonHal[bellek]) _sonHal[bellek] = new Map();
    kayitlar.forEach((k) => {
      if (yedek && yedek.has(k.id)) _sonHal[bellek].set(k.id, yedek.get(k.id)); else _sonHal[bellek].delete(k.id);
      if (typeof incelemeKayitYedekle === "function" && haric.has(String(k.id))) incelemeKayitYedekle(tablo, String(k.id), k);
    });
  };
  const ayikla = (bellek, f) => {
    const cikan = [];
    ["eklenen", "guncellenen"].forEach((a) => { f[a] = f[a].filter((k) => (eslesir(k) ? (cikan.push(k), false) : true)); });
    const silinenKayitlar = [];
    f.silinenKayitlar = (f.silinenKayitlar || []).filter((k) => (eslesir(k) ? (silinenKayitlar.push(k), false) : true));
    const silinenIdler = new Set(silinenKayitlar.map((k) => String(k.id)));
    f.silinen = f.silinen.filter((id) => !silinenIdler.has(String(id)) && !haric.has(String(id)));
    geriKoy(bellek, [...cikan, ...silinenKayitlar]);
  };
  ayikla(tablo, fark);
  cocukFarklari.forEach(({ cocuk, cFark }) => ayikla(`${tablo}::${cocuk.tablo}`, cFark));
}

// YAZIM SONUCUNU SOR (v1.744.165, 025 "yazım kimliği"): koşullu PATCH 0 satır döndü — kendi yazmamız mı (yanıt kaybı), başkası mı?
// Döner { kendi, okundu, sunucu }: `okundu` false → satır okunamadı (ağ; karar verilmez, çakışma sayılır — ezme yönünde hata yapılmaz);
// `sunucu` null → satır sunucuda yok. Kendi yazma yalnız sürüm TAM beklenen+1 ise mümkündür. `ek`li tablolarda yazım kimliği, alt kaydı
// olmayan küçük tablolarda (satır = kaydın tamamı) içerik karşılaştırması karar verir; alt kaydı olup kimliği taşımayan tablo yok — olsa
// çakışma sayılır.
async function yazimSonucunuSor(tablo, sema, kayit, beklenen, yz, govde) {
  const kimlikli = YAZIM_KIMLIGI_TABLOLARI.has(tablo);
  let satir;
  try {
    // 961 (M13): cariler / siparisler `ek` sütunu doğrudan okunamaz (dar sütun hakkı → 42501). Aynı üç alan okuma işlevinden gelir; işlev
    // görmeyen kullanıcıya da `ek`te yazım kimliğini (`__yz`) bırakır — karar aynı kalır. İşlev yoksa (M13 kurulmamış) ret de gelmez.
    let r;
    try {
      r = await supabaseIstek(`${tablo}?id=eq.${pgKimlik(kayit.id)}&select=${kimlikli ? "id,surum,ek" : "*"}`);
    } catch (e0) {
      if (!(kimlikli && (tablo === "cariler" || tablo === "siparisler") && (e0.yetkiReddi || /42501|permission denied/i.test(String(e0.message || ""))))) throw e0;
      r = await supabaseIstek(tablo === "cariler" ? "rpc/cariler_oku" : "rpc/siparisler_oku", { method: "POST",
        body: JSON.stringify({ p_sutunlar: ["id", "surum", "ek"], p_sinir: 1, p_atla: 0, p_idler: [String(kayit.id)] }) });
    }
    satir = Array.isArray(r) ? (r[0] || null) : undefined;
  } catch (e) {
    console.warn("Yazım sonucu okunamadı:", e && e.message);
    satir = undefined;
  }
  if (satir === undefined) return { kendi: false, okundu: false, sunucu: undefined };
  if (satir === null) return { kendi: false, okundu: true, sunucu: null };
  const sunucu = satir.surum;
  if (Number(sunucu) !== Number(beklenen) + 1) return { kendi: false, okundu: true, sunucu };
  if (kimlikli) return { kendi: !!(satir.ek && satir.ek[YAZIM_KIMLIK_ALANI] === yz), okundu: true, sunucu };
  if ((sema.cocuklar || []).length) return { kendi: false, okundu: true, sunucu };
  return { kendi: satirIcerikAyni(govde, satir), okundu: true, sunucu };
}
// Saf: gönderilen satırın her sütunu sunucudakiyle aynı mı (sürüm hariç). Sayı / sayısal metin ve null / undefined eşit sayılır; nesneler
// anahtar sırasından bağımsız. Tarih biçimi farklıysa (sunucu saat dilimi ekler) "aynı değil" çıkar — bu güvenli yöndür: çakışma sayılır.
function satirIcerikAyni(gonderilen, sunucu) {
  const norm = (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === "number") return v;
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) && /^-?\d+(\.\d+)?(e-?\d+)?$/i.test(v.trim())) return Number(v);
    if (Array.isArray(v)) return v.map(norm);
    if (typeof v === "object") { const o = {}; Object.keys(v).sort().forEach((k) => { const n = norm(v[k]); if (n !== null) o[k] = n; }); return o; }
    return v;
  };
  return Object.keys(gonderilen || {}).filter((k) => k !== "surum")
    .every((k) => JSON.stringify(norm(gonderilen[k])) === JSON.stringify(norm(sunucu ? sunucu[k] : undefined)));
}

// Ana kayıtlar (ekle / sürüm kilitli güncelle). Çakışmada bellek geri alınır ve { __cakisma } döner — alt kayıtlara geçilmez.
// ÇÖP KAYDI DAR SUNUCU İŞLEVİYLE (1.744.965, M14 — kullanıcı: "Yalnız çöp yazmasına özel dar bir sunucu işlevi hazırla. Genel tablo yazma
// yetkisi veya gizli sütunlara SELECT açma … Asıl silme başarılı, çöp kaydı başarısız kalabiliyor mu incele. Gerekliyse ikisini aynı işlemde
// tamamla; ayrı istemci istekleriyle başarı varsayma.").
// SORUN (ölçüldü, 249 §10.4): çöp kaydı `POST cop` + merge-duplicates ile gidiyordu → sunucu DO UPDATE için gizli sütunları okumak istiyordu
// → her kullanıcıda 42501; kaynak silmesi AYRI istekle gidip başarılı oluyordu → asıl silme var, çöp kaydı yok.
// ÇÖZÜM: yeni çöp kaydı yalnız `rpc/cop_yaz` ile gider (sunucu M14). Sunucu kaydı bir NİYET olarak saklar; kaynak silindiğini KANITLAYINCA
// yayınlar — kaynağı bu oturum silmişse hemen (`yayinlandi`), kaynak henüz duruyorsa (`bekliyor`) silme isteğinin İÇİNDE, aynı veritabanı
// işleminde (silme tetiği). Kimlik / zaman alanlarını sunucu oturumdan yazar. Sonuç kayıt kayıt:
//   yayinlandi / zaten → gitti (aynı kimlikle tekrar ikinci kayıt açmaz — yanıt kaybında güvenli yeniden deneme);
//   bekliyor → GİTMEDİ sayılır: fark belleği o kayıt için geri alınır, bekleyen kayıt defterinde kalır ve kaynak silme yazması bitince
//              hemen yeniden sorulur (`copNiyetTazele`); kaynak silinemezse çöp kaydı hiç görünmez (sahte "silindi" yok);
//   ret        → kalıcı ret (CP001 yetki, CP002 başkasının kaydı, CP003 kaynak bu oturumda silinmedi, CP004 farklı içerik, CP005 yayın hatası,
//              KR167 mali görme): kayıt incelemeye (K-249-6 yolu), kalanlar gönderilir.
// Güncellenen çöp kaydı gönderilmez (çöp kaydı değişmez; sunucudaki hâl esastır — M14 UPDATE hakkını kaldırır). Silme (kalıcı sil /
// boşalt / geri yükleme sonrası çıkarma) `rpc/cop_sil` ile (aşağıda). İşlev sunucuda yoksa 967'de kalıcı ret (`_copIslevYokRet`) — eski yol yok.
let _copIslevVar = null;
const _copBekleyenler = new Set();     // sunucunun `bekliyor` dediği çöp kimlikleri (kaynak silmesini bekliyor)
const _copBekleyenIcerik = new Map();  // o kimliklerin gönderilen içeriği (tazeleme aynı içeriği yollar — sunucu tekrarı tanır)
// M14 YOKSA DUR (1.744.967 — kullanıcı, M14 3. tur: "M14 kaldırılınca istemcinin eski güvensiz DELETE yoluna dönmesi yerine güvenli biçimde
// durmasını sağla"). 965/966 işlev bulunamayınca (404 / PGRST202 / 42883) oturum boyunca eski yola dönüyordu: yeni çöp kaydı `POST cop`
// (M14 öncesi sunucuda her kullanıcıda 42501 — 249 §10.4), çöpten çıkarma / kalıcı silme / boşaltma doğrudan `DELETE cop` (M14 öncesi
// haklarla, yetki denetimi YOK — başkasının çöp kaydı silinebilirdi). 967'de eski yol YOK: işlev yoksa o çöp yazması KALICI RET olur
// (K-249-6 yolu: kimlikler incelemeye, fark belleği geri alınır, şerit ve çöp kutusu "⚠ Çöp kaydı reddedildi" gösterir) — hiçbir şey
// silinmez, doğrudan tabloya yazılmaz. Sonuç: M14 geri alınırsa (ya da hiç kurulmamışsa) çöp kaydı açma ve çöpten silme DURUR; kaynak
// kayıt silmeleri bu kapsamın dışında (kendi korumalarıyla, 966 ile aynı). Zorunlu sıra (belge 249 §13): M14 geri alınacaksa önce 967
// kalır; ≤966 istemciye dönülecekse M14 geri alma dosyası cop'a DELETE hakkını GERİ VERMEZ — ≤966'nın eski DELETE yolu da 42501 alır.
function _copIslevYokRet(y, idler, ne) {
  if (ne === "yaz") {
    const yedek = y.bellekYedegi && y.bellekYedegi.cop;
    if (!_sonHal.cop) _sonHal.cop = new Map();
    idler.forEach((id) => { if (yedek && yedek.has(id)) _sonHal.cop.set(id, yedek.get(id)); else _sonHal.cop.delete(id); });
  }
  copDurumDegisti();
  const e = new Error(ne === "yaz"
    ? "Çöp kaydı yazılamadı: sunucuda çöp yazma işlevi yok (M14 kurulu değil) — eski doğrudan yazma yolu kullanılmaz; yöneticiye bildirin"
    : "Çöp kaydı silinmedi: sunucuda çöp silme işlevi yok (M14 kurulu değil) — eski doğrudan silme yolu kullanılmaz; yöneticiye bildirin");
  e.kaliciRet = true; e.kod = ne === "yaz" ? "CP-YOK" : "CS-YOK"; e.farkSatirlari = { cop: idler };
  throw e;
}
async function _copNiyetleriYaz(y) {
  const { fark } = y;
  const yeniler = fark.eklenen || [];
  y.sayim = { eklenen: 0, guncellenen: 0, silinen: fark.silinen.length };
  if (!yeniler.length) return null;
  if (_copIslevVar === false) _copIslevYokRet(y, yeniler.map((k) => String(k.id)), "yaz");
  let r;
  try {
    r = await supabaseIstek("rpc/cop_yaz", { method: "POST", body: JSON.stringify({ p: { kayitlar: yeniler } }) });
    _copIslevVar = true;
  } catch (e) {
    // 969: önceden "var" bilinse de 404 / PGRST202 artık "yok" demektir (M14 oturum ortasında geri alındı) — önbellek düşer, kalıcı ret.
    if (korumaliYazIslevYokMu(e)) { _copIslevVar = false; _copIslevYokRet(y, yeniler.map((k) => String(k.id)), "yaz"); }
    throw e;   // ağ / sunucu hatası: belirsiz — bekleyen deftere düşer, aynı kimlikle yeniden denenir (sunucu tekrarı tanır)
  }
  const durum = new Map((Array.isArray(r) ? r : []).map((x) => [String(x && x.id), x || {}]));
  const geriAl = (k) => {
    const yedek = y.bellekYedegi && y.bellekYedegi.cop;
    if (!_sonHal.cop) _sonHal.cop = new Map();
    if (yedek && yedek.has(k.id)) _sonHal.cop.set(k.id, yedek.get(k.id)); else _sonHal.cop.delete(k.id);
  };
  const ret = [];
  let gitti = 0;
  yeniler.forEach((k) => {
    const d = durum.get(String(k.id));
    if (!d) { const e = new Error(`Çöp kaydı yanıtı eksik (${k.id}) — sonuç bilinmiyor, yeniden denenecek`); throw e; }
    if (d.durum === "yayinlandi" || d.durum === "zaten") { gitti++; _copBekleyenler.delete(String(k.id)); _copBekleyenIcerik.delete(String(k.id)); return; }
    geriAl(k);
    if (d.durum === "bekliyor") { _copBekleyenler.add(String(k.id)); _copBekleyenIcerik.set(String(k.id), k); return; }
    _copBekleyenler.delete(String(k.id)); _copBekleyenIcerik.delete(String(k.id));
    ret.push({ id: String(k.id), kod: d.kod || "CP", sebep: d.sebep || "çöp kaydı reddedildi" });
  });
  y.sayim.eklenen = gitti;
  y.copBekleyen = new Set(yeniler.map((k) => String(k.id)).filter((id) => _copBekleyenler.has(id)));
  copDurumDegisti();
  if (ret.length) {
    const e = new Error(ret.length === 1 ? ret[0].sebep : `${ret[0].sebep} (+${ret.length - 1} çöp kaydı)`);
    e.kaliciRet = true; e.kod = ret[0].kod; e.farkSatirlari = { cop: ret.map((x) => x.id) };
    throw e;
  }
  return null;
}
// ÇÖP KAYDININ SUNUCU DURUMU (1.744.966 — kullanıcı: "Kaynak silmesi reddedildiğinde yerel çöp kaydını tamamlanmış silme gibi gösterme;
// bekleyen/reddedilen durumunu açık göster."). Çöp kutusu (130) her kart için sorar; tamamlanmış silmede null döner. Durumlar:
//   reddedildi       — çöp kaydının kendisi sunucuda reddedildi (cop incelemede: CP001 yetki, CP003 kanıt yok, KR167 …);
//   silme-reddedildi — kaynak kaydın silinmesi sunucuda reddedildi (kaynak tablo incelemede) → kayıt duruyor, çöp kaydı tamamlanmış değil;
//   bekliyor         — sunucu niyeti aldı, kaynağın silinmesini bekliyor (`bekliyor`);
//   gonderilmedi     — çöp kaydı bekleyen kayıt defterinde (henüz sunucuya ulaşmadı ya da sonucu doğrulanmadı; sayfa yenilense de kalır).
// Kaynak tablosu (inceleme anahtarı) türden — M14 `m14__tur` ile aynı ad. Tanım tek satırdır (inceleme kimliği `tekil`).
const COP_KAYNAK_TABLOSU = { urun: "urunler", cari: "cariler", siparis: "siparisler", uretim: "uretim", koli: "koliler", teklif: "teklifler",
  model: "modeller", gorev: "gorevler", tanim: "tanimlar" };
function copKayitDurumu(k) {
  if (!k || k.id === undefined || k.id === null) return null;
  const id = String(k.id);
  const inc = (t) => (typeof incelemedekiSatirlar === "function" ? incelemedekiSatirlar(t) : new Set());
  if (inc("cop").has(id)) return { durum: "reddedildi", ileti: "Çöp kaydı sunucuda reddedildi — incelemede; bu silme sunucuda kayıtlı değil" };
  const kaynakTablo = COP_KAYNAK_TABLOSU[k.tur];
  const kaynakId = k.tur === "tanim" ? "tekil" : k.veri && k.veri.id !== undefined ? String(k.veri.id) : null;
  const defterde = !!(((bekleyenKayitlariOku().cop || {}).ana || {})[id]);
  if ((_copBekleyenler.has(id) || defterde) && kaynakTablo && kaynakId && inc(kaynakTablo).has(kaynakId)) {
    return { durum: "silme-reddedildi", ileti: "Kaynak kaydın silinmesi sunucuda reddedildi — kayıt sunucuda duruyor; bu, tamamlanmış bir silme değil" };
  }
  if (_copBekleyenler.has(id)) return { durum: "bekliyor", ileti: "Silme sunucuda bekliyor — kaynak kayıt henüz silinmedi (tamamlanmış silme değil)" };
  if (defterde) return { durum: "gonderilmedi", ileti: "Çöp kaydı henüz sunucuya ulaşmadı — bekleyen kayıtlarda; silme doğrulanmadı" };
  return null;
}
// Çöp kutusunun yeniden çizilmesi için (130 dinler). Bekleyen küme / inceleme değişince çağrılır.
function copDurumDegisti() {
  try { if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") window.dispatchEvent(new Event("atolye:cop-durum")); } catch (e) { /* */ }
}

// Çöp niyeti kaynak silmesinden ÖNCE gitsin (silme tetiği aynı işlemde yayınlasın). `copaAt` (077) eşzamanlı işaret açar; çöp yazması bitince
// kapanır. Kaynak silen yazmalar (bu dosyada `_tabloEsitleUygula` / `_zarfUygula`, 030 liste yazması, 078 `uretim_sil`) ağa çıkmadan açık
// işaretleri bekler — en çok COP_NIYET_BEKLE_MS (takılı işaret silmeyi durdurmasın; o zaman sıra kaçar, sunucu kanıtla yine doğru karar verir).
const COP_NIYET_BEKLE_MS = 5000;
const _copNiyetIsaretleri = new Set();
function copNiyetIsaretle() {
  let coz;
  const p = new Promise((r) => { coz = r; });
  _copNiyetIsaretleri.add(p);
  const bitir = () => { if (_copNiyetIsaretleri.delete(p)) coz(); };
  setTimeout(bitir, COP_NIYET_BEKLE_MS);
  return bitir;
}
async function copNiyetleriBekle() {
  if (!_copNiyetIsaretleri.size) return;
  await Promise.race([Promise.allSettled([..._copNiyetIsaretleri]), new Promise((r) => setTimeout(r, COP_NIYET_BEKLE_MS))]);
}
// M14 YOKSA KAYNAK SİLME DE DURUR (1.744.968 — kullanıcı, M14 4. tur: "M14 kaldırıldığında çöp niyeti başarısızsa istemci kaynak silmesini
// göndermesin"). 967 M14 yokken yalnız ÇÖP yazmasını durduruyordu; kaynak kayıt silmesi (ürün / cari / sipariş / üretim DELETE, liste
// iptali, tanım öğesi çıkarma) yine gidiyordu: çöp kaydı reddedilmiş, kaynak silinmiş — geri yüklenecek kopya YOK (yalnız silmeye karşı
// iz kalmadan veri kaybı). Ayrıca M14 geri alınınca sunucudaki 4. tur korumaları (liste iptal kapısı, görev veren kuralı) da gider
// (249 §14) — o aralıkta istemci silmeyi kendisi durdurmalı. Kural: çöp kaydı tutulan kaynak tablolardan (aşağıdaki küme — `copaAt`
// türleri, 249 §13 tür tablosu) silme / iptal / tanım çıkarma ağa çıkmadan önce sunucuda `cop_yaz` işlevinin VARLIĞI bilinmeli:
//   var (true)        → bugünkü yol (sunucu M14 kapısı + silme_koruma yetkiyi ayrıca doğrular);
//   yok (false)       → KALICI RET "CP-YOK-KAYNAK": o satırlar incelemeye (K-249-6 yolu), fark belleği geri alınır, kayıt yerinde kalır;
//   bilinmiyor (null) → (968) geçici hata, bekleyen deftere; (969) KALICI RET "CP-BILINMIYOR-KAYNAK" — aşağıdaki 969 notu. Her iki
//                       sürümde de "bilinmiyor" silmeye izin sayılmaz. Yoklama: boş `cop_yaz` çağrısı (hiçbir şey yazmaz), 969'da her seferinde.
// Seçim: M14 yokken bu tablolardaki BÜTÜN kaynak silmeleri durur (çöp niyeti başarısız olsun olmasın) — niyet sonucu ile silme satırını
// eşleştirmek yerine tek kural; M14'süz aralık bakım penceresidir (249 §14 sırası). Fiş / hareket / çek iptali bu kapsamda değil (fiş yolu,
// kendi korumaları; D1 + fiş defterinde stk_hareket istemci yolundan değişmez — 249 §14 ölçümü).
const COP_KAYNAK_SILME_TABLOLARI = new Set(["urunler", "cariler", "siparisler", "uretim", "koliler", "teklifler", "modeller", "gorevler", "tanimlar"]);
async function copIslevDurumu(taze) {
  if (!taze && _copIslevVar !== null) return _copIslevVar;
  try {
    await supabaseIstek("rpc/cop_yaz", { method: "POST", body: JSON.stringify({ p: { kayitlar: [] } }) });
    _copIslevVar = true;
  } catch (e) {
    if (korumaliYazIslevYokMu(e)) _copIslevVar = false;
    // İşlev var ama çağrıyı reddetti (yetki 403 / 42501, CP kodu): varlık kanıtı. 401 (oturum) vb. kanıt değildir → bilinmiyor.
    else if (e && (e.kaliciRet || /Supabase 403|42501|CP0\d\d/.test(String(e.message || "")))) _copIslevVar = true;
    else return null;   // ağ / sunucu belirsiz
  }
  return _copIslevVar;
}
// 1.744.969 (kullanıcı: "968 yalnız o istemcinin silme isteklerini durdurur … Bekleyen silmeler yeniden kurulum sonrası kullanıcı onayı olmadan
// gönderilmesin."): iki açık kapatıldı.
//   · ÖNBELLEK YOK: kapı her kaynak silmesinde sunucuya YENİDEN sorar (boş cop_yaz — hiçbir şey yazmaz). 968 oturumun ilk cevabını
//     saklıyordu: M14 oturum ortasında geri alınırsa "var" bilgisiyle kaynak silmesi giderdi (çöp kaydı reddedilmiş, kaynak silinmiş).
//     Silme seyrek; bir ek istek bedeli bilerek ödenir (seçim).
//   · BİLİNMİYOR = İNCELEME: yoklama ağda / sunucuda düşerse silme artık bekleyen deftere (kendiliğinden yeniden gönderim) DÜŞMEZ; kalıcı
//     ret "CP-BILINMIYOR-KAYNAK" → satırlar incelemeye, fark belleği geri, kayıt yerinde. Gönderim yalnız kullanıcının şeritteki
//     "Yeniden dene"siyle (o anda kapı yine yoklar). Böylece bakım aralığında (M14 yok ya da durumu bilinmiyor) denenen hiçbir kaynak
//     silmesi, M14 yeniden kurulunca kendiliğinden gitmez. (İnternet kesikken kayıt zaten girilmez — çevrimdışı kilit, v1.557.)
// SINIR (249 §14.5): bu yalnız 969 istemcisini durdurur. M14'süz sunucuda başka (eski) istemci ya da doğrudan API silmesi bu kapıdan
// geçmez — bakım sırası sunucu tarafında tutulmalı.
async function copKaynakSilmeKapisi(tablo, idler) {
  if (!COP_KAYNAK_SILME_TABLOLARI.has(tablo) || !idler || !idler.length) return;
  const var_ = await copIslevDurumu(true);
  if (var_ === true) return;
  const e = var_ === false
    ? new Error(`Silme gönderilmedi: sunucuda çöp işlevi yok (M14 kurulu değil) — silinen kayıt çöpe yazılamayacağı için kaynak kayıt `
      + `silinmedi (${tablo}, ${idler.length} kayıt); yöneticiye bildirin`)
    : new Error(`Silme gönderilmedi: sunucuda çöp işlevinin durumu doğrulanamadı — kaynak kayıt silinmedi (${tablo}, ${idler.length} kayıt); `
      + `kendiliğinden yeniden gönderilmez, "Yeniden dene" ile gönderin`);
  e.kaliciRet = true; e.kod = var_ === false ? "CP-YOK-KAYNAK" : "CP-BILINMIYOR-KAYNAK"; e.farkSatirlari = { [tablo]: idler.map(String) };
  throw e;
}
// Kaynak silme yazması bitti: `bekliyor` çöp kayıtları hemen yeniden sorulur (sunucu silme işleminde yayınladıysa `zaten` döner). Tablo
// yazması (tabloYaz) KULLANILMAZ: elde güncel çöp listesi yok, eski listeyle fark başka cihazın çöp kaydını silinmiş sayardı. Yalnız bekleyen
// kimlikler, saklanan içerikleriyle; gidenin fark belleği ve defter girdisi kapanır. Kalıcı ret / hata burada incelemeye alınmaz — sonraki
// olağan çöp yazmasında (aynı kimlik, aynı içerik) aynı karar yeniden verilir.
async function copNiyetTazele() {
  if (!_copBekleyenler.size || !_copIslevVar || !supabaseAcikMi()) return null;
  const kayitlar = [..._copBekleyenler].map((id) => _copBekleyenIcerik.get(id)).filter(Boolean);
  if (!kayitlar.length) return null;
  let r;
  try { r = await supabaseIstek("rpc/cop_yaz", { method: "POST", body: JSON.stringify({ p: { kayitlar } }) }); } catch (e) { return null; }
  const giden = [];
  (Array.isArray(r) ? r : []).forEach((d) => {
    if (!d || (d.durum !== "yayinlandi" && d.durum !== "zaten")) return;
    const k = _copBekleyenIcerik.get(String(d.id));
    if (!k) return;
    if (!_sonHal.cop) _sonHal.cop = new Map();
    _sonHal.cop.set(k.id, JSON.stringify(k));
    _copBekleyenler.delete(String(d.id)); _copBekleyenIcerik.delete(String(d.id));
    giden.push(String(d.id));
  });
  if (giden.length) {
    const d = bekleyenKayitlariOku();
    const ana = ((d.cop || {}).ana) || {};
    const kalan = new Set(Object.keys(ana).filter((id) => !giden.includes(String(id))));
    bekleyenKayitTemizle("cop", kalan.size ? kalan : null);
  }
  copDurumDegisti();
  return giden;
}

async function _anaKayitlariYaz(y) {
  const { tablo, sema, fark, bellegiGeriAl } = y;
  if (tablo === "cop") return _copNiyetleriYaz(y);   // 967: eski `POST cop` yolu yok (işlev yoksa kalıcı ret — `_copIslevYokRet`)
  if (!_surumler[tablo]) _surumler[tablo] = new Map();
  const surumMap = _surumler[tablo];
  const degisen = [...fark.eklenen, ...fark.guncellenen];

  // Ayrım "eklenen mi güncellenen mi"ye göre DEĞİL, sürümünü bilip bilmediğimize göre yapılır.
  // Fark belleği sıfırlandığında (göç, veritabanı sıfırlama) veritabanında zaten var olan
  // kayıtlar da "eklenen" görünüyor; onları INSERT saymak yinelenen anahtar hatası verirdi.
  const yeniler = [];
  const guncellemeler = [];
  degisen.forEach((k) => {
    if (!surumDesteklenmiyor && surumMap.has(k.id)) guncellemeler.push(k);
    else yeniler.push(k);
  });

  // 7-0a YAZMA KORUMASI (v1.744.923 — 036): korunan mali alan kayıtta yoksa / gizliyse satırdan çıkar (`suzulmusSatir`). Korunan alanı
  // olan ana tablolar (urunler, cariler, uretim) sunucuda kurulu ise `korumali_yaz` ile gider: yalnız gönderilen sütun ve `ek`te yalnız
  // gönderilen anahtar yazılır, silinecek `ek` anahtarı açıkça listelenir (036 `korumaliYazOgesi`). İşlev yoksa (PGRST202) oturum boyunca
  // eski PATCH / POST yolu — süzülmüş satırla (gönderilmeyen sütuna PATCH dokunmaz).
  const suzulmusSatir = (k) => korunanAlanlariSuz(tablo, k, sema.satir(k)).satir;
  const oncekiSatir = (k) => {
    const d = y.bellekYedegi && y.bellekYedegi[tablo] ? y.bellekYedegi[tablo].get(k.id) : undefined;
    if (d === undefined) return null;
    try { return sema.satir(JSON.parse(d)); } catch (e) { return null; }
  };
  const korumaliYol = () => KORUMALI_YAZ_TABLOLARI.has(tablo) && !surumDesteklenmiyor && _korumaliYazVar !== false;
  const korumaliYazCagir = async (ogeler) => {
    try {
      const r = await supabaseIstek("rpc/korumali_yaz", { method: "POST", body: JSON.stringify({ p_tablo: tablo, p_satirlar: ogeler }) });
      _korumaliYazVar = true;
      return Array.isArray(r) ? r : [];
    } catch (e) {
      if (_korumaliYazVar !== true && korumaliYazIslevYokMu(e)) {
        _korumaliYazVar = false;
        gunlukYaz(`Korumalı yazma işlevi sunucuda yok (M7-0a kurulmamış): ${tablo} eski yoldan yazılıyor`, "veri", { tablo });
        return null;   // çağıran eski yola düşer
      }
      throw e;
    }
  };
  const eskiYolDenetle = (k) => {
    if (eskiYolKorunanEkKaybiVarMi(tablo, k)) {
      const e = new Error(`${tablo} ${k.id}: sunucu bu kaydın mali alanlarını gizli bildirdi ama korumalı yazma işlevi yok — eski yol gizli `
        + `alanları silebilirdi; kayıt gönderilmedi, bekliyor.`);
      e.kod = "KR164";
      throw e;
    }
  };

  const cakisanlar = [];
  if (yeniler.length > 0) {
    // Yeni kayıt da ön kaydındaki yazım kimliğini taşır (v1.744.172, D1; 025 `bekleyenSurumleriUygula`): POST işlenip sayfa kapandıysa
    // açılıştaki yeniden gönderim kendi kaydımızı kimlikten tanır.
    const yeniKimlik = (k) => {
      const on = YAZIM_KIMLIGI_TABLOLARI.has(tablo) ? yazimKaydiAl(tablo, k.id) : null;
      return on && on.yeni && on.yz ? on.yz : null;
    };
    let yazildi = false;
    const alanCakisan = new Set();
    if (korumaliYol()) {
      // Sürümü bilinmeyen kayıt: koşulsuz "varsa güncelle, yoksa ekle" (sunucu önce günceller; var olan satırda gönderilmeyen sütun kalır).
      const ogeler = yeniler.map((k) => korumaliYazOgesi(tablo, k, sema.satir(k), oncekiSatir(k), null, yeniKimlik(k)));
      yazildi = true;
      for (const parca of postParcalari(ogeler)) {
        const r = await korumaliYazCagir(parca);
        if (r === null) { yazildi = false; break; }
        // Koşulsuz öğede işlev her satır için kimlik döndürür (güncelledi, ekledi ya da zaten aynıydı) ya da hata verir. ALAN DÜZEYİNDEKİ öğe
        // (036: `degisen` taşır) dönmediyse sunucuda o alanı BAŞKASI değiştirmiştir: alan çakışması — aşağıdaki çakışma yolu (bellek geri,
        // ezme yok). Aday listesi taşımayan öğenin eksik yanıtı "yazıldı" SAYILMAZ (sessiz başarı olurdu) — hata atılır, kayıt bekleyen
        // defterde kalır (Jut, v1.556).
        const donen = new Set(r.map((x) => String(x && typeof x === "object" ? x.id : x)));
        const eksik = parca.filter((o) => !donen.has(String(o.alanlar.id)));
        eksik.filter((o) => Array.isArray(o.degisen)).forEach((o) => alanCakisan.add(String(o.alanlar.id)));
        if (eksik.some((o) => !Array.isArray(o.degisen))) {
          throw new Error(`${tablo}: korumalı yazma ${parca.length} satırdan ${r.length} tanesini doğruladı — yazma doğrulanamadı, kayıt bekliyor`);
        }
      }
    }
    if (!yazildi) {
      yeniler.forEach(eskiYolDenetle);
      const korunan = YAZMA_KORUNAN_ALANLAR[tablo];
      await supabasePostParcali(tablo, yeniler.map((k) => {
        if (surumDesteklenmiyor) return suzulmusSatir(k);
        const g = { ...suzulmusSatir(k), surum: 1 };
        const yz = yeniKimlik(k);
        if (yz && !gizliEkDuzYazma(tablo, k)) g.ek = { ...(g.ek || {}), [YAZIM_KIMLIK_ALANI]: yz };   // 961: gizli `ek` → kimlik eklenmez (PATCH ile aynı)
        return g;
      }), korunan ? Object.keys(korunan.kolon || {}) : null);
    }
    if (!surumDesteklenmiyor) yeniler.filter((k) => !alanCakisan.has(String(k.id))).forEach((k) => surumMap.set(k.id, 1));
    alanCakisan.forEach((id) => cakisanlar.push({ id, okundu: true, sunucu: null, alan: true, beklenen: null }));
  }

  // Güncellemeler tek tek gider. Toplu upsert ile sürüm koşulu kurulamıyor: upsert "varsa üzerine
  // yaz" demektir, "sürümü buysa üzerine yaz" diyemez. Kaydın ezilmemesi, tek istekte bitmesinden
  // önemli — fark katmanı sayesinde bir işlemde genelde tek kayıt değişiyor zaten.
  if (guncellemeler.length > 0) {
    await sirayla(guncellemeler.map((k) => async () => {
      const beklenen = surumMap.get(k.id);
      // YAZIM KİMLİĞİ (v1.744.165, 025): aynı kayıt aynı beklenen sürümle yeniden gönderiliyorsa (yanıtı kaybolan istek, sayfa yenilemesi,
      // bekleyen defter) ÖNCEKİ kimlik kullanılır — kendi yazmamız ancak öyle tanınır. Kimlik istekten ÖNCE kalıcı depoya yazılır.
      // ÖN KAYIT (v1.744.172, D1): kimlik + beklenen sürüm + gönderilecek içeriğin özü zarf ağa çıkmadan yazıldı (`_yazmaOnKaydi`); burada
      // yalnız okunur. Ön kayıt yoksa (sürüm sonradan geldi) aynı kural burada uygulanır.
      const govdeTaban = suzulmusSatir(k);
      const oz = yazimOzu(govdeTaban);
      const onceki = yazimKaydiAl(tablo, k.id);
      // Yeni kaydın ön kaydı "beklenen 0" taşır (POST sürüm 1 yazar; açılışta sürüm 0 konur — 025 `bekleyenSurumleriUygula`): o da aynı denemedir.
      // ÖZSÜZ KAYIT AYNI DENEME SAYILMAZ (v1.744.172, bağımsız inceleme 6): 1.744.165'ten kalan yazım kaydında öz yok — o kimlikle sunucuya
      // hangi içeriğin gittiği bilinmez; "kendi" kararı yeni değişikliği gönderilmiş sayardı (sessiz kayıp). Yeni kimlik üretilir: eski
      // yazma işlendiyse sonuç gerçek çakışmadır (görünür, inceleme), ezme ve kayıp yok.
      const ayniDeneme = !!(onceki && Number(onceki.beklenen) === Number(beklenen) && onceki.yz && onceki.oz);
      const yz = ayniDeneme ? onceki.yz : yazimKimligiUret();
      // Öz: bu kimlikle sunucuya İLK giden içerik (D2) — aynı kimliğin yeniden kullanımında değiştirilmez; sunucuda hangisi varsa o.
      const gidenOz = ayniDeneme ? onceki.oz : oz;
      if (!ayniDeneme) yazimKaydiYaz(tablo, k.id, { beklenen, yz, oz: gidenOz, zaman: Date.now() });
      const patchGonder = async (kosul, kimlik) => {
        const govde = { ...govdeTaban, surum: kosul + 1 };
        // 961 (M13): `ek` görmeyen kullanıcının yükünde YOK (036 — gizli `ek` hiç gönderilmez); kimlik eklenseydi `ek` {__yz} olur, gizli
        // anahtarlar silinirdi (sunucu M1302 reddeder). Kimliksiz yazmada yanıt kaybı "çakışma" sayılır — güvenli yön (ezme yok).
        // Ek'i BOŞ olan (gizli olmayan) kayıtta kimlik eskisi gibi eklenir — yanıt kaybı tanıma bozulmasın (birim-yazim-kimligi 1).
        if (YAZIM_KIMLIGI_TABLOLARI.has(tablo) && !gizliEkDuzYazma(tablo, k)) govde.ek = { ...(govde.ek || {}), [YAZIM_KIMLIK_ALANI]: kimlik };
        // Sürüm koşullu korumalı yazma: dönen kimlik listesi PATCH'in `select=id` yanıtıyla aynı anlamda (boş = koşul tutmadı).
        if (korumaliYol()) {
          const donen = await korumaliYazCagir([korumaliYazOgesi(tablo, k, sema.satir(k), oncekiSatir(k), kosul, YAZIM_KIMLIGI_TABLOLARI.has(tablo) ? kimlik : null)]);
          if (donen !== null) return { donen, govde };
        }
        eskiYolDenetle(k);
        return supabaseIstek(`${tablo}?id=eq.${pgKimlik(k.id)}&surum=eq.${kosul}&select=id`,
          { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(govde) })
          .then((donen) => ({ donen, govde }));
      };
      const { donen, govde } = await patchGonder(beklenen, yz);
      // Sıfır satır döndüyse koşul tutmadı. Bu "başkası değiştirdi" DEMEK DEĞİL (v1.744.165, B1): kendi yazmamızın yanıtı kaybolup 030
      // isteği yeniden denediyse de 0 satır döner. Sunucuya sorulur (`yazimSonucunuSor`): kendi yazmamızsa sürüm benimsenir ve zarf
      // DEVAM EDER (alt kayıtlar kimliğe göre upsert — tekrar çift kayıt üretmez); değilse gerçek çakışma.
      if (Array.isArray(donen) && donen.length === 0) {
        const karar = await yazimSonucunuSor(tablo, sema, k, beklenen, yz, govde);
        if (karar.kendi && gidenOz !== oz) {
          // KENDİ YAZMAMIZ AMA İÇERİK DEĞİŞMİŞ (v1.744.172, D2): sunucudaki satır bu kimlikle ÖNCEKİ içeriği taşıyor; yeni değişiklik
          // gönderilmiş sayılmaz. Sunucunun sürümü koşul olarak, YENİ kimlikle bir kez daha yazılır. Arada başka cihaz yazdıysa bu da 0 satır
          // alır ve sunucuya yine sorulur: yeni kimlik bizimse (yanıt kaybı) benimsenir, değilse gerçek çakışmadır — ezme yok.
          const yz2 = yazimKimligiUret();
          yazimKaydiYaz(tablo, k.id, { beklenen: Number(karar.sunucu), yz: yz2, oz, zaman: Date.now() });
          const ikinci = await patchGonder(Number(karar.sunucu), yz2);
          if (Array.isArray(ikinci.donen) && ikinci.donen.length === 0) {
            const karar2 = await yazimSonucunuSor(tablo, sema, k, Number(karar.sunucu), yz2, ikinci.govde);
            if (karar2.kendi) surumMap.set(k.id, karar2.sunucu);
            else cakisanlar.push({ id: k.id, sunucu: karar2.sunucu, okundu: karar2.okundu, beklenen: Number(karar.sunucu) });
          } else surumMap.set(k.id, Number(karar.sunucu) + 1);
          gunlukYaz(`Kendi yazmamız sunucuda, içerik değişmiş: ${tablo} ${k.id} — yeni değişiklik ayrıca yazıldı (sürüm ${karar.sunucu})`, "veri",
            { tablo, id: k.id, beklenen, sunucu: karar.sunucu });
        } else if (karar.kendi) {
          surumMap.set(k.id, karar.sunucu);
          gunlukYaz(`Yanıtı kaybolan yazma tanındı: ${tablo} ${k.id} (sürüm ${beklenen} → ${karar.sunucu}, yazım kimliği aynı) — çakışma sayılmadı`, "veri",
            { tablo, id: k.id, beklenen, sunucu: karar.sunucu });
        } else cakisanlar.push({ id: k.id, sunucu: karar.sunucu, okundu: karar.okundu, beklenen });
      } else {
        surumMap.set(k.id, beklenen + 1);
        // Sunucuda artık bu içerik var: öz güncellenir (aynı kimlikle değişmiş içerik gönderildiyse yeniden yazma gereksiz tetiklenmesin).
        // Kayıt SİLİNMEZ (D1): zarfın alt kayıtları bitmeden sayfa kapanırsa açılıştaki yeniden gönderim beklenen sürümü ve kimliği bulmalı.
        yazimKaydiYaz(tablo, k.id, { beklenen, yz, oz, zaman: Date.now() });
      }
    }));
  }
  y.sayim = { eklenen: fark.eklenen.length, guncellenen: fark.guncellenen.length, silinen: fark.silinen.length };
  if (y.degisimler && y.degisimler.length) Object.defineProperty(y.sayim, "degisimler", { value: y.degisimler, enumerable: false });

  // ÇAKIŞMA VARSA BURADA DURULUR — alt kayıtlara hiç dokunulmaz.
  //
  // Kilit yalnızca ana satırın SÜTUNLARINI koruyor. Oysa bu uygulamada asıl veri alt tablolarda:
  // bir ürünün stok miktarı `variants`ta, defteri `hareketler`de. Çakışmadan sonra alt yazmaya
  // devam etmek, korunan ana satırın altından varyantı ezmek demekti.
  //
  // "Kampre Bezi" olayı tam olarak buydu: iki 0,8'lik kesim bir bilgisayarda işlendi, üçüncü
  // kesim o ikisini görmemiş bayat bir kopyada hesaplandı. Hareketler kimliğe göre birleştiği
  // için üçü de deftere düştü, varyant ise komple üzerine yazıldı — defter −14,8 derken stok
  // −13,2'de kaldı.
  //
  // Çakışma, elimizdeki tablonun bayat olduğunun kanıtıdır. Bayat veriyle yazmaya devam etmek
  // tahmin yürütmektir; doğru davranış durup kullanıcıyı yenilemeye yönlendirmektir.
  if (cakisanlar.length > 0) {
    bellegiGeriAl();

    // TEŞHİS (sunucu satırı `yazimSonucunuSor`da zaten okundu): beklenen ve sunucudaki sürüm. Kendi yazmamız (yanıt kaybı) buraya
    // GELMEZ — yazım kimliğinden tanınıp yukarıda benimsendi; buradaki her kayıt gerçekten başka bir yazmayla değişmiştir.
    const teshis = cakisanlar.filter((c) => c.okundu && c.sunucu != null).map((c) => ({ id: c.id, sunucu: c.sunucu, beklenen: c.beklenen }));
    // SÜRÜM TAZELENMEZ (v1.744.165, B2 — kullanıcı: "gerçek çakışmadan sonra bayat cihaz verisi başka cihazın değişikliğini ezmesin").
    // Eskiden burada sürüm sunucudakine çekiliyordu ("kullanıcı aynı duvara ikinci kez toslamasın"): ekran hâlâ BAYATKEN bir sonraki yazma
    // koşulu geçip başka cihazın değişikliğini eziyordu (ör. bayat cihazda aynı iş ikinci kez teslim edilebiliyordu). Sürüm artık yalnız
    // ekran bulut hâline geçince yüklenir (045 / 100 `bulutDegisikligiUygula`, değişiklik yoklaması birkaç saniyede getirir); o zamana
    // kadar aynı kayda yazma yine çakışır — ezmez.
    // SUNUCUDA HİÇ OLMAYAN kayıt (v1.568.0, denetim — kritik): silinip aynı oturumda geri yüklenen kaydın eski sürümü bellekte kalıyordu;
    // PATCH boş dönüyor, sahte çakışma tablonun SONRAKİ BÜTÜN yazmalarını durduruyordu. Satır okunabildiyse ve yoksa sürüm unutulur →
    // bir sonraki deneme ekleme (POST). (Bu ezme değildir: satır yok.)
    cakisanlar.forEach((c) => {
      if (c.okundu && c.sunucu == null) surumMap.delete(c.id);
      yazimKaydiYaz(tablo, c.id, null);
    });
    const idler = cakisanlar.map((c) => c.id);

    // BEKLEYEN KAYIT GERÇEK ÇAKIŞMADA (v1.744.165, B2 + yenileme): defterdeki (bu cihazda daha önce gönderilemeyen) kayıt yeniden
    // gönderilirken sunucuda başka cihazın değişikliği bulundu. Sürüm tazelenmediği için her yeniden deneme yine çakışır ve AYNI TABLONUN
    // öteki bütün kayıtlarını durdururdu. Bu kayıt "inceleme gerekiyor"a alınır (030; yerel hâli yedeklenir, kullanıcı şeritten bırakır
    // ya da yeniden dener): 040 ayıklaması onu (ve alt kayıtlarını) paketten çıkarır, öteki değişiklikler gider. Kalıcı ret yolu
    // (`tabloYaz`) bunu yapar — o yüzden aynı biçimde hata atılır. Ezme yok, sessiz kayıp yok.
    // Ön kayıt geri (v1.744.172, D1): defter bu zarftan ÖNCEKİ hâline döner, çakışmayan kayıtlar (ana satırı yazıldı, alt kayıtları
    // gitmedi) yeniden eklenir — sayfa kapansa da tamamlanırlar. Çakışan kayıt bayat yerel hâldir: deftere girmez (yeniden gönderim
    // başkasının değişikliğinin üstüne giderdi). "Bekleyen" sınaması da ön kayda değil ÖNCEKİ deftere bakar (yoksa her çakışma
    // bekleyen sayılırdı).
    const defter = y.oncekiDefter !== undefined ? y.oncekiDefter : bekleyenKayitlariOku()[tablo];
    if (y.onKayitYapildi) {
      bekleyenDefterTablosunuKur(tablo, defter ? JSON.parse(JSON.stringify(defter)) : null);
      const { fark: kalanFark, cocukFarklari: kalanCocuk } = farktanCikar(tablo, fark, y.cocukFarklari, new Set(idler.map(String)));
      // BOŞ GİRDİ KALMAZ (bağımsız inceleme 1 — kritik): tek kayıtlık yazma çakışınca kalan fark boştur; `bekleyenKayitEkle` boş da olsa
      // tablo girdisi yazardı → 100 yoklaması alanı her turda erteler (ekran / sürüm buluta dönmez, tablo kilitlenir), yenilemede 090 onu
      // "yarım kalan yazma" sayıp yerel tabloyu kazandırırdı (başka cihazın değişikliği ezilirdi). 025 `bekleyenKayitEkle` artık boş
      // girdi yazmaz; "uçuşta" işareti de yalnız gönderilecek kayıt kaldıysa durur.
      // ZARFTA KALAN YOK (bağımsız inceleme 2. tur B): zarf bir işlemdir (fiş: stok + cari); öteki tabloların ön kaydı geri alınırken
      // (`_zarfUygula`) bu tablonun çakışmayan kayıtları tek başına tamamlanırsa yarım işlem doğardı. Defter yalnız önceki hâline döner.
      if (!y.zarfta) bekleyenKayitEkle(tablo, kalanFark, kalanCocuk);
      ucustaIsaretle(tablo, !y.zarfta && !!bekleyenKayitlariOku()[tablo] && farkDoluMu(kalanFark, kalanCocuk));
    }
    // Alan çakışması (sürümsüz alan düzeyindeki yazma, yukarıda `alan: true`) da gerçek çakışmadır: bekleyen kayıtsa aynı inceleme yolu.
    const bekleyenCakisan = cakisanlar.find((c) => c.okundu && (c.sunucu != null || c.alan) && defter && defter.ana && defter.ana[String(c.id)] === "yaz");
    if (bekleyenCakisan) {
      gunlukYaz(`Bekleyen kayıt sunucuda başka cihazda değişmiş: ${tablo} ${bekleyenCakisan.id} — inceleme gerekiyor (üzerine yazılmadı)`, "guvenlik",
        { tablo, id: bekleyenCakisan.id, beklenen: bekleyenCakisan.beklenen, sunucu: bekleyenCakisan.sunucu });
      const e = new Error(`Bu cihazda bekleyen kayıt (${tablo} ${bekleyenCakisan.id}) sunucuda başka bir cihazda değişmiş `
        + (bekleyenCakisan.alan ? "(bu cihazın değiştirdiği alan sunucuda başka değerde)" : `(beklenen sürüm ${bekleyenCakisan.beklenen}, sunucuda ${bekleyenCakisan.sunucu})`)
        + "; başkasının değişikliğinin üzerine yazılmadı.");
      e.kaliciRet = true; e.satirId = String(bekleyenCakisan.id); e.kod = "SURUM"; e.tablo = tablo;
      throw e;
    }

    gunlukYaz(`Sürüm çakışması: ${tablo}`, "veri", { tablo, adet: cakisanlar.length, teshis });
    surumCakismasiBildir(tablo, idler, teshis);

    // ÇAKIŞMA BİR BAŞARISIZLIKTIR. Eskiden buradan normal dönülüyor, `tabloYaz` da { ok: true }
    // üretiyordu; sonuçta üstte "kaydedilmedi" şeridi çıkarken altta "silindi" yazıyordu.
    return { __cakisma: true, sayim: y.sayim, teshis };
  }
  return null;
}

// Alt kayıtlar — bugünkü yol: REST, satır satır fark. v2'ye geçmiş tablolarda (038) bunun yerine köprü çalışır.
async function _altKayitlariRestYaz(y) {
  // 2) ALT KAYITLAR — hepsi düzleştirilip kendi tablosu gibi fark alınır (fark yukarıda hesaplandı).
  // Böylece 500 hareketi olan bir üründe tek hareket eklendiğinde yalnızca o satır gider.
  for (const { cocuk, cFark } of y.cocukFarklari) {

    const cYaz = [...cFark.eklenen, ...cFark.guncellenen].map(({ id, __k, ...temiz }) =>
      // Varyantta `id` yapay bir anahtardır, sütun değil — çıkarılır.
      // Hareket gibi gerçek kimliği olan tablolarda geri konur.
      cocuk.cakisma ? temiz : { ...temiz, id: __k }
    );
    if (cYaz.length > 0) {
      const yol = cocuk.cakisma ? `${cocuk.tablo}?on_conflict=${cocuk.cakisma}` : cocuk.tablo;
      const korunan = YAZMA_KORUNAN_ALANLAR[`${y.tablo}::${cocuk.tablo}`];
      await supabasePostParcali(yol, cYaz, korunan ? Object.keys(korunan.kolon || {}) : null);
    }
    // Silinen alt kayıtlar (kalem çıkarıldı, hareket geri alındı, renk/beden kaldırıldı)
    // veritabanından da düşer. Bileşik anahtarlı tablolarda `id` sütunu olmadığı için silme
    // sütun değerleriyle kurulur — eskiden bu tablolar silmeden büsbütün muaftı.
    if (cFark.silinen.length > 0) {
      if (cocuk.cakisma) {
        // Alan listesi `cakisma` dizesinden okunuyor: ikisini ayrı tutmak, birini
        // güncelleyip diğerini unutma riskiydi.
        const alanlar = cocuk.cakisma.split(",").map((a) => a.trim()).filter(Boolean);
        await supabaseSilBilesik(cocuk.tablo, alanlar, cFark.silinenKayitlar);
      } else {
        await supabaseSil(cocuk.tablo, cFark.silinen);
      }
    }
  }

}

// ÇÖP SİLME DAR SUNUCU İŞLEVİYLE (1.744.966, M14 2. tur — kullanıcı: "Çöp silme yetkisini daralt. Başkasının çöp kaydını yetkisiz kullanıcı
// silemesin."). M14 cop'ta DELETE hakkını kaldırır; çöpten çıkarma (geri yükleme sonrası), kalıcı silme, boşaltma ve 90 gün budaması
// `rpc/cop_sil` ile gider. Koşulları SUNUCU verir (sahip / yönetici / süre / geri yükleme — M14 başlığı); istemcinin 077 denetimleri yalnız
// düğmeyi gizler. Sonuç kimlik kimlik: silindi / iptal / yok → gitti; ret (CS001 yetki, CS002 başkasının bekleyen kaydı) → KALICI RET:
// kimlikler incelemeye (K-249-6 yolu), fark belleği geri alınır — kayıt yerelde silinmiş görünse de sunucuda durur, şerit bunu söyler.
// BEKLEYEN NİYET İPTALİ: sunucunun `bekliyor` dediği (kaynağı henüz silinmemiş) çöp kaydı yerel listeden çıkarılırsa fark belleğinde
// hiç yoktu (`_copNiyetleriYaz` geri aldı) — silme farkı oluşmaz, sunucudaki niyet kalırdı (sonra kaynak silinince yeniden doğardı). Bu
// kimlikler de cop_sil'e gider (`iptal`). İşlev yoksa (M14 kurulmamış / geri alınmış) 967'de KALICI RET — eski DELETE yolu yok (`_copIslevYokRet`).
let _copSilVar = null;
async function _copSilinenleriYaz(y) {
  const mevcut = new Set((y.kayitlar || []).map((k) => String(k && k.id)));
  const iptal = [..._copBekleyenler].filter((id) => !mevcut.has(id));
  const idler = [...new Set([...(y.fark.silinen || []).map(String), ...iptal])];
  if (!idler.length) return null;
  if (_copSilVar === false) _copIslevYokRet(y, idler, "sil");
  let r;
  try {
    r = await supabaseIstek("rpc/cop_sil", { method: "POST", body: JSON.stringify({ p: { idler } }) });
    _copSilVar = true;
  } catch (e) {
    if (_copSilVar !== true && korumaliYazIslevYokMu(e)) { _copSilVar = false; _copIslevYokRet(y, idler, "sil"); }
    throw e;   // ağ / sunucu hatası: belirsiz — bekleyen deftere düşer; tekrar güvenli (sunucu `yok` der)
  }
  const durum = new Map((Array.isArray(r) ? r : []).map((x) => [String(x && x.id), x || {}]));
  const ret = [];
  idler.forEach((id) => {
    const d = durum.get(id);
    if (!d) throw new Error(`Çöp silme yanıtı eksik (${id}) — sonuç bilinmiyor, yeniden denenecek`);
    if (d.durum === "silindi" || d.durum === "iptal" || d.durum === "yok") { _copBekleyenler.delete(id); _copBekleyenIcerik.delete(id); return; }
    ret.push({ id, kod: d.kod || "CS", sebep: d.sebep || "çöp kaydı silinemedi" });
  });
  copDurumDegisti();
  if (ret.length) {
    const e = new Error(ret.length === 1 ? ret[0].sebep : `${ret[0].sebep} (+${ret.length - 1} çöp kaydı)`);
    e.kaliciRet = true; e.kod = ret[0].kod; e.farkSatirlari = { cop: ret.map((x) => x.id) };
    throw e;
  }
  return null;
}

// Silinen ana kayıtlar.
async function _silinenAnaKayitlariYaz(y) {
  const { tablo, fark } = y;
  if (!_surumler[tablo]) _surumler[tablo] = new Map();
  const surumMap = _surumler[tablo];
  if (tablo === "cop") {   // 967: eski `DELETE cop` yolu yok (işlev yoksa kalıcı ret — `_copIslevYokRet`)
    await _copSilinenleriYaz(y);
    fark.silinen.forEach((id) => surumMap.delete(id));
    return;
  }
  // 3) SİLİNEN ANA KAYITLAR — alt kayıtlar cascade ile birlikte gider.
  if (fark.silinen.length > 0) {
    await copKaynakSilmeKapisi(tablo, fark.silinen);   // 1.744.968: M14 yoksa kaynak silme gitmez (yukarıda)
    await supabaseSil(tablo, fark.silinen);
    // Silinen kaydın sürümü unutulur (v1.568.0): aynı kimlik yeniden yazılırsa (Çöp'ten geri yükleme) PATCH değil
    // POST gitsin — yoksa sahte çakışma.
    fark.silinen.forEach((id) => surumMap.delete(id));
  }
}

// ÖN KAYIT (v1.744.172, D1 — kesinti doğrulaması K, 171). Kullanıcı (5 Aralık): "İşlem, ilk ağ isteğinden önce kalıcı bekleyen deftere
// yazılsın. Tarayıcı kapanıp açılınca eksik parçalar aynı işlem kimliğiyle tamamlansın."
// SORUN (ölçüldü, K): defter yalnız yazma DÜŞÜNCE (`_yazmaDustu`) dolduruluyordu. Ana satır yazılıp alt kayıtlar gitmeden sekme kapanırsa
// hata yakalanmıyor, defter boş kalıyordu; açılışta fark tabanı buluttan kurulunca ana satır "gitti" sayılıyor, alt kayıtlar hiç
// gönderilmiyordu (sunucuda üretim Tamamlandı, stok hareketi yok). Yazım kaydı da her PATCH'ten sonra siliniyordu: yeniden gönderim
// beklenen sürümü bilmeden bulut sürümüyle (başkasının değişikliğinin üstüne) gidebilirdi.
// ÇÖZÜM: zarf ağa çıkmadan bütün ana / alt kayıt kimlikleri deftere, sürümü bilinen (ya da yeni) her ana kaydın beklenen sürümü, yazım
// kimliği ve içerik özü yazım kayıtlarına yazılır. Başarılı sonda (`_yazmaBitti`) ikisi birlikte silinir; düşünce kalır; gerçek çakışmada
// çakışan kayıtlarınki geri alınır. Açılışta (090) defterdeki kayıtlar tabandan düşer, sürüm ön kayıttan konur (025
// `bekleyenSurumleriUygula`): sunucuda kendi yazmamız varsa kimlikten tanınır ve eksik alt kayıtlar gönderilir (kimliğe göre upsert, çift
// kayıt yok), başka cihaz değiştirmişse çakışmadır (kayıt incelemeye, ezme yok).
function _yazmaOnKaydi(y) {
  const { tablo, sema, fark, cocukFarklari } = y;
  y.oncekiDefter = bekleyenDefterTablosu(tablo);
  const anaVar = fark.eklenen.length + fark.guncellenen.length + fark.silinen.length > 0;
  const cocukVar = (cocukFarklari || []).some(({ cFark }) => cFark.eklenen.length + cFark.guncellenen.length + (cFark.silinen || []).length > 0);
  if (!anaVar && !cocukVar) return;
  bekleyenKayitEkle(tablo, fark, cocukFarklari);
  // SUNUCU TABANI (1.744.963, 025 `bekleyenTabanKaydet`): değişmeden önceki sunucu hâli ağa çıkmadan kalıcı — park yalnız alan farkını saklar.
  bekleyenTabanKaydet(tablo, fark, y.bellekYedegi ? y.bellekYedegi[tablo] : null);
  y.onKayitYapildi = true;
  ucustaIsaretle(tablo, true);
  if (surumDesteklenmiyor) return;
  const surumMap = _surumler[tablo] || new Map();
  const kimlikli = YAZIM_KIMLIGI_TABLOLARI.has(tablo);
  [...fark.eklenen, ...fark.guncellenen].forEach((k) => {
    if (!k || k.id === undefined) return;
    const onceki = yazimKaydiAl(tablo, k.id);
    if (surumMap.has(k.id)) {
      const beklenen = surumMap.get(k.id);
      if (onceki && Number(onceki.beklenen) === Number(beklenen) && onceki.yz && onceki.oz) return;   // aynı deneme: kimlik ve öz korunur
      yazimKaydiYaz(tablo, k.id, { beklenen, yz: yazimKimligiUret(), oz: yazimOzu(korunanAlanlariSuz(tablo, k, sema.satir(k)).satir), zaman: Date.now() });
    } else if (kimlikli) {
      if (onceki && onceki.yeni && onceki.yz && onceki.oz) return;
      yazimKaydiYaz(tablo, k.id, { beklenen: 0, yeni: true, yz: yazimKimligiUret(), oz: yazimOzu(korunanAlanlariSuz(tablo, k, sema.satir(k)).satir), zaman: Date.now() });
    }
  });
}
// Saf: farktan (ana ve alt) verilen ana kayıt kimliklerini ve onlara bağlı alt kayıtları çıkarır.
function farktanCikar(tablo, fark, cocukFarklari, haric) {
  const ebeveynAlan = { urunler: "urun_id", cariler: "cari_id", siparisler: "siparis_id", uretim: "uretim_id" }[tablo];
  const disari = (k) => !!k && (haric.has(String(k.id)) || (ebeveynAlan && k[ebeveynAlan] != null && haric.has(String(k[ebeveynAlan]))));
  const suz = (f) => ({ ...f, eklenen: (f.eklenen || []).filter((k) => !disari(k)), guncellenen: (f.guncellenen || []).filter((k) => !disari(k)),
    silinen: (f.silinen || []).filter((id) => !haric.has(String(id))), silinenKayitlar: (f.silinenKayitlar || []).filter((k) => !disari(k)) });
  return { fark: suz(fark), cocukFarklari: (cocukFarklari || []).map(({ cocuk, cFark }) => ({ cocuk, cFark: suz(cFark) })) };
}

// Yazma düştü: bellek geri, gönderilemeyenler kalıcı deftere (hata yukarı gider; tabloYaz bekleyen şeridini açar).
function _yazmaDustu(y, e) {
  // Kural provası (v1.742.0, 038 eskiYolKaydinaYaz): düşen yazmanın farkı da kaydedilir — test ortamında bulut okunmadığı için
  // eski yol yazmaları köprüye varmadan buraya düşüyor. Yalnız test açar; hesap saf (v2KopruYuku).
  if (typeof window !== "undefined" && Array.isArray(window.__eskiYolKaydi)) { try { eskiYolKaydinaYaz([v2KopruYuku(y)].filter(Boolean), true); } catch (e) { /* */ } }
  y.bellegiGeriAl();
  // SATIRI BELİRTİLMEYEN KALICI RET (1.744.964, K-249-6 — kullanıcı: "Kalıcı reddedilen değişiklik, aynı listedeki başka bir kayıt başarılı
  // olduğunda gönderilmesin"). KR iletisi satır kimliği taşımıyorsa (ör. kategori kuralı) 040 `tabloYaz` eskiden yalnız TABLOYU inceleme
  // işaretliyordu; fark belleği geri alındığı için reddedilen satır, sonraki (başka satırın) yazmasında yeniden fark olup gidiyordu.
  // Bu yazmanın gönderdiği ana kayıtlar (alt kayıtlarda ana kaydı) hataya iliştirilir; tabloYaz onları incelemeye alır. Başka tablonun
  // reddi (zarf, `e.tablo`) bu tabloya yüklenmez.
  if (e && typeof e === "object" && e.kaliciRet && !e.satirId && !(e.tablo && e.tablo !== y.tablo) && !(e.farkSatirlari && e.farkSatirlari[y.tablo])) {
    const ids = new Set();
    const ekle = (k) => { if (k && k.id !== undefined && k.id !== null) ids.add(String(k.id)); };
    [...(y.fark.eklenen || []), ...(y.fark.guncellenen || [])].forEach(ekle);
    (y.fark.silinen || []).forEach((id) => ids.add(String(id)));
    const ebeveynAlan = { urunler: "urun_id", cariler: "cari_id", siparisler: "siparis_id", uretim: "uretim_id" }[y.tablo];
    (y.cocukFarklari || []).forEach(({ cFark }) => {
      [...(cFark.eklenen || []), ...(cFark.guncellenen || []), ...(cFark.silinenKayitlar || [])].forEach((k) => {
        if (k && ebeveynAlan && k[ebeveynAlan] != null) ids.add(String(k[ebeveynAlan]));
      });
    });
    e.farkSatirlari = { ...(e.farkSatirlari || {}), [y.tablo]: Array.from(ids) };
  }
  bekleyenKayitEkle(y.tablo, y.fark, y.cocukFarklari);
  bekleyenTabanKaydet(y.tablo, y.fark, y.bellekYedegi ? y.bellekYedegi[y.tablo] : null);   // 1.744.963 (ön kayıt yapılmadan düşen yazma da)
  // Yazma SONUÇLANDI (düştü): uçuş işareti kalkar — açılışta "yerel kazanır" kararını artık tablo düzeyindeki bekleyen yazma defteri (030,
  // `tabloYaz` hata yolu) verir. O yol eksik yükleme kilidinde bilerek yazmaz (eksik hâl yerel esas sayılmasın); 090 da onu çiğnemez
  // (bağımsız inceleme 3).
  // KALICI RETTE İŞARET KALIR (v1.744.172, açık madde 2D — kullanıcı: "veri kaybı ihtimali varsa kapat"): kalıcı retten sonra 030 hata yolu
  // reddedilen satırı incelemeye alıp AYNI tabloyu hemen yeniden gönderir; satır bilinmiyorsa / tur sınırı dolduysa tablo inceleme kaydı olur
  // (030 defteri). İşaret burada inerse yeniden gönderimin ön kaydına kadar ne işaret ne 030 kaydı kalırdı: o aralıkta sekme kapanırsa
  // açılışta tablo buluttan gelir, gönderilmemiş değişiklikler kaybolurdu. İşaret kalınca açılış 090 onu yazma defterine alır (030 inceleme
  // kaydı varsa almaz) ve reddedilen satır incelemede olduğu için yeniden gönderime girmez.
  ucustaIsaretle(y.tablo, !!(e && e.kaliciRet && !(e.tablo && e.tablo !== y.tablo)));
  if (y.tablo === "cop" || (y.fark && y.fark.silinen && y.fark.silinen.length)) copDurumDegisti();   // 1.744.966: çöp kutusu durumu
}
// Hepsi gitti: defterdeki önceki bekleyenler de bu yazmayla gönderildi (tabanda yoklardı); yazma sonrası doğrulama.
async function _yazmaBitti(y) {
  // K-249-6 (1.744.964): incelemedeki satırların defter girdisi kalır (bkz. 025 `bekleyenKayitTemizle`).
  const tut = new Set(typeof incelemedekiSatirlar === "function" ? incelemedekiSatirlar(y.tablo) : []);
  (y.copBekleyen || []).forEach((id) => tut.add(id));   // 1.744.965: kaynağın silinmesini bekleyen çöp kaydı defterde kalır
  bekleyenKayitTemizle(y.tablo, tut.size ? tut : null);
  ucustaIsaretle(y.tablo, false);
  // Kaynak silen yazma bitti → bekleyen çöp kayıtları hemen yeniden sorulur (1.744.965).
  if (y.tablo !== "cop" && y.fark && y.fark.silinen && y.fark.silinen.length) copNiyetTazele();
  if (y.tablo === "cop") copDurumDegisti();
  // Yazım kayıtları zarfın SONUNDA temizlenir (v1.744.172, D1) — tablo kuyruğu sıralı, defterle aynı kapsam.
  yazimKayitlariniTemizle(y.tablo);
  await yazmayiDogrula(y.tablo, y.sema, y.sayim, y.cocukFarklari);
  return y.sayim;
}

// Alt kayıtlar: tablo v2'ye geçtiyse köprüyle (tek sunucu işlemi), değilse REST.
async function _altKayitlariYaz(y) {
  const kopru = v2KopruYuku(y);
  if (kopru) await v2KopruGonder([kopru]);
  else await _altKayitlariRestYaz(y);
}

async function _tabloEsitleUygula(tablo, kayitlar, secenek = {}) {
  if (!TABLO_SEMA[tablo]) return;
  if (tablo !== "cop") await copNiyetleriBekle();   // 1.744.965: çöp niyeti kaynak silmesinden önce (yukarıda)
  const y = _yazmaHazirla(tablo, kayitlar, secenek);
  try {
    // Sunucu ayarı (v2 bayrakları) okunamadıysa ağa çıkılmaz (v1.730.1, 045 `v2AyarYazmaEngeli`): eski yola gitse alt satırlar
    // görünüme / kapalı tabloya yazılamaz, yazma yarım kalırdı. Hazırlıktan SONRA atılır ki düşen yazmanın iki koruması işlesin
    // (v1.556 "Jut"): fark belleği geri alınır, değişen kayıtlar bekleyen kayıt defterine yazılır.
    _yazmaOnKaydi(y);
    const ayarEngeli = typeof v2AyarYazmaEngeli === "function" ? v2AyarYazmaEngeli(tablo) : null;
    if (ayarEngeli) throw ayarEngeli;
    const cakisma = await _anaKayitlariYaz(y);
    if (cakisma) return cakisma;
    await _altKayitlariYaz(y);
    await _silinenAnaKayitlariYaz(y);
  } catch (e) {
    _yazmaDustu(y, e);
    throw e;
  }
  return _yazmaBitti(y);
}

// ---------------------------------------------------------------------------------------------------------------------
// YAZMA ZARFI (v1.727.0) — bir işlemin birden çok tablosu (fiş: ürünler + cariler) TEK SUNUCU İŞLEMİYLE.
//
// Kullanıcı (28 Ekim, stok v2'den sonra): "devam et" — plan: fişin cari satırları stokla aynı işlemde. Bir alış/satış fişi
// stoğu ve cariyi AYRI isteklerle yazıyordu; biri düşerse mal stoktan çıkmış, borç yazılmamış kalıyordu. Akış zarfı açar
// (`yazmaZarfi(["urunler", "cariler"])`) ve iki `tabloYaz` çağrısına `{ zarf }` verir; zarf ikisi de gelince (ya da
// `beklemeMs` dolunca — gelmeyen tablo olursa takılmasın) ikisinin kuyruğunu birlikte tutar ve:
//   1. iki tablonun farkını hazırlar (kilit herhangi birinde tutarsa HİÇBİRİ yazılmaz),
//   2. ana kayıtları yazar (sürüm çakışması → hiçbirinin altı yazılmaz, bellekler geri),
//   3. v2'ye geçmiş tabloların alt farkını TEK `fis_yaz` isteğinde gönderir (stok + cari aynı veritabanı işlemi);
//      geçmemiş tablo bugünkü REST yolundan,
//   4. hata olursa İKİSİNİN de belleği geri alınır, ikisi de bekleyen deftere yazılır (yeniden gönderim her parçada
//      tekrara dayanıklı).
// Her çağrının sözü kendi tablosunun sonucuyla çözülür — çağıranlar (`yazimiIzle`) değişmez.
// ---------------------------------------------------------------------------------------------------------------------
function cokluKuyrugaAl(tablolar, is) {
  const oncekiler = tablolar.map((t) => _bulutYazmaKuyrugu[t] || Promise.resolve());
  const yeni = Promise.all(oncekiler).then(is, is);
  tablolar.forEach((t) => { _bulutYazmaKuyrugu[t] = yeni.then(() => {}, () => {}); });
  return yeni;
}

async function _zarfUygula(isler) {
  const hazir = [];
  if (!isler.some((i) => i.tablo === "cop")) await copNiyetleriBekle();   // 1.744.965 (çöp yazan zarf kendini beklemesin)
  // KASA & BANKA (v1.729.0, 030 `tekilYaz`): tek parça belge, fark belleği yok — farkı taban ile yeni hâlden 038 hesaplar
  // (toplu iptal kilidi dahil: tutarsa zarfın HİÇBİR tablosu yazılmaz). Düşerse belleği geri alınacak bir şey yok: taban
  // ilerlemez, 030 bekleyen deftere yazar.
  let ozelKopruler = [];
  try {
    isler.forEach((i) => { if (TABLO_SEMA[i.tablo]) hazir.push(_yazmaHazirla(i.tablo, i.kayitlar, i.secenek)); });
    ozelKopruler = isler.filter((i) => i.tablo === "muhasebe" && kasaV2Aktif())
      .map((i) => ({ tur: "kasa", yuk: kasaV2YukHazirla(i.kayitlar, i.secenek) }));
  } catch (e) {
    hazir.forEach((y) => y.bellegiGeriAl());   // kilit: hiçbiri yazılmaz (hazırlananın da belleği geri)
    throw e;
  }
  const sonuclar = {};
  try {
    // Sunucu ayarı okunamadıysa ağa çıkılmaz (bkz. _tabloEsitleUygula) — zarfın hiçbir tablosu; hepsi bekleyen deftere.
    // Kasa & Banka köprüsü `hazir`'da değil (TABLO_SEMA dışı) ama zarfın bir parçası: kasa + cari zarfı da zarftır (inceleme 3. tur).
    hazir.forEach((y) => { y.zarfta = hazir.length + ozelKopruler.length > 1; });
    hazir.forEach(_yazmaOnKaydi);   // ön kayıt (D1): zarfın bütün tabloları ağa çıkmadan
    for (const y of hazir) {
      const ayarEngeli = typeof v2AyarYazmaEngeli === "function" ? v2AyarYazmaEngeli(y.tablo) : null;
      if (ayarEngeli) throw ayarEngeli;
    }
    for (const y of hazir) {
      const cakisma = await _anaKayitlariYaz(y);
      if (cakisma) {
        // Bir tablo bayat: zarfın hiçbir alt kaydı yazılmaz. Öteki tabloların belleği de geri — sonraki yazma
        // (yenilemeden sonra) hepsini yeniden gönderir.
        hazir.forEach((x) => { if (x !== y) x.bellegiGeriAl(); });
        // ÖTEKİ TABLOLARIN ÖN KAYDI GERİ (v1.744.172, bağımsız inceleme 2): zarf bir işlemdir (fiş: stok + cari). Ön kayıt kalırsa yenilemeden
        // sonra 090 onları "yarım kalan yazma" sayıp TEK BAŞINA gönderirdi (cari hareketi var, stok tarafı yok). Önceki davranış korunur:
        // defter zarftan önceki hâline döner, kullanıcı çakışmayı çözünce işlem bütün olarak yeniden yapılır. (Çakışan tablodan ÖNCE ana
        // satırı yazılmış tablo sunucuda yazılı kalır — 171 §3 #3, eski davranış, belgelendi.)
        hazir.forEach((x) => { if (x !== y && x.onKayitYapildi) { bekleyenDefterTablosunuKur(x.tablo, x.oncekiDefter); ucustaIsaretle(x.tablo, false); } });
        hazir.forEach((x) => { sonuclar[x.tablo] = cakisma; });
        if (ozelKopruler.length) sonuclar.muhasebe = cakisma;
        return sonuclar;
      }
    }
    const kopruler = [...ozelKopruler];
    for (const y of hazir) {
      const kopru = v2KopruYuku(y);
      if (kopru) kopruler.push(kopru);
      else await _altKayitlariRestYaz(y);
    }
    if (kopruler.length) await v2KopruGonder(kopruler);
    for (const y of hazir) await _silinenAnaKayitlariYaz(y);
  } catch (e) {
    hazir.forEach((y) => _yazmaDustu(y, e));
    throw e;
  }
  for (const y of hazir) sonuclar[y.tablo] = await _yazmaBitti(y);
  if (ozelKopruler.length) sonuclar.muhasebe = {};
  return sonuclar;
}

function yazmaZarfi(tablolar, beklemeMs = 4000) {
  // Kasa & Banka zarfa yalnız v2'deyken girer (030): değilse tekilYaz belgeyi kendi yolundan yazar, zarf onu BEKLEMESİN.
  const beklenen = new Set((tablolar || []).filter((t) => t !== "muhasebe" || kasaV2Aktif()));
  const isler = new Map();   // tablo → { kayitlar, secenek, cozenler }
  let basladi = false;
  let zamanlayici = null;
  const baslat = () => {
    if (basladi) return;
    basladi = true;
    if (zamanlayici) clearTimeout(zamanlayici);
    const liste = Array.from(isler.entries());
    cokluKuyrugaAl(liste.map(([t]) => t), () => _zarfUygula(liste.map(([tablo, i]) => ({ tablo, kayitlar: i.kayitlar, secenek: i.secenek }))))
      .then((sonuclar) => liste.forEach(([t, i]) => i.cozenler.forEach(({ coz }) => coz(sonuclar && sonuclar[t]))),
        (e) => liste.forEach(([, i]) => i.cozenler.forEach(({ red }) => red(e))));
  };
  return {
    kabul: (tablo) => !basladi && beklenen.has(tablo),
    ekle(tablo, kayitlar, secenek) {
      return new Promise((coz, red) => {
        const i = isler.get(tablo) || { cozenler: [] };
        // Aynı tablo iki kez gelirse (React güncelleyicisi iki kez çalıştı) son liste geçerli: tam liste, öncekini kapsar.
        i.kayitlar = kayitlar;
        i.secenek = { ...(secenek || {}), zarf: undefined };
        i.cozenler.push({ coz, red });
        isler.set(tablo, i);
        if (Array.from(beklenen).every((t) => isler.has(t))) Promise.resolve().then(baslat);
        else if (!zamanlayici) zamanlayici = setTimeout(baslat, beklemeMs);
      });
    },
  };
}

// =============================================================================================
// YAZMA SONRASI DOĞRULAMA (v1.714.0 — kullanıcı: "Veri buluta giderken hâlâ korkularım var", seçtiği madde: 2)
//
// Yazma katmanı her isteğin HTTP cevabına bakıyor; ama "istek 2xx döndü" ile "tablo bizim elimizdeki hâlde" arasında
// boşluk var: sessiz bir RLS reddi (0 satır etkilenir, 2xx döner), yarıda kalmış parça, başka cihazın aynı anda sildiği
// satırlar. Artık kritik tablolarda yazma bitince tablonun BULUTTAKİ SATIR SAYISI geri okunur (HEAD + count=exact, 078
// `supabaseSatirSayisi`; satır inmez, tek başlık) ve elimizdeki sayıyla (fark belleği `_sonHal`, az önce yazılan hâl)
// karşılaştırılır. Yalnız BULUTTA EKSİK varsa alarm: bulutta fazla olması normaldir (başka cihaz eklemiş, biz henüz
// tazelemedik); eksik olması ise ya bizim yazmamızın yere inmediği ya da birinin sildiği anlamına gelir — ikisi de
// kullanıcının BİLMESİ gereken şey. Alarm yazmayı geri almaz (geri alınacak bir şey yok), günlüğe "YAZMA DOĞRULAMA" düşer
// ve üstte kırmızı şerit çıkar (100 `__yazmaDogrulamaBildir`); kullanıcı Bakım › Bulut sayımı'ndan ayrıntıya gider.
// Yalnız değişiklik olan yazmalarda ve yalnız kritik tablolarda (iş verisi; onaylar/çöp/çek görseli değil). Doğrulama
// okunamazsa (ağ) sessiz geçilir: yazma zaten tamamlandı. Köprü (`window.__yazmaDogrulamaBildir`) yoksa — birim testleri,
// sunucu — hiç çalışmaz. Kuyruğun İÇİNDE beklenir: aynı tablonun sıradaki yazması sayıyı değiştirmeden ölçülsün.
const DOGRULANAN_TABLOLAR = new Set(["urunler", "cariler", "siparisler", "uretim", "stok_rezervasyonlari"]);
// Saf: beklenen/bulut çiftlerinden eksik olanları döner. `bulut == null` (okunamadı) atlanır.
function yazmaDogrulamaEksikleri(olcumler) {
  return (olcumler || []).filter((o) => o && o.bulut != null && Number(o.bulut) < Number(o.beklenen))
    .map((o) => ({ tablo: o.tablo, beklenen: Number(o.beklenen), bulut: Number(o.bulut), eksik: Number(o.beklenen) - Number(o.bulut) }));
}
async function yazmayiDogrula(tablo, sema, sayim, cocukFarklari) {
  if (typeof window === "undefined" || typeof window.__yazmaDogrulamaBildir !== "function") return;
  if (!DOGRULANAN_TABLOLAR.has(tablo) || typeof supabaseSatirSayisi !== "function") return;
  const anaDegisti = sayim && (sayim.eklenen || sayim.guncellenen || sayim.silinen);
  const cocukDegisti = (cocukFarklari || []).some(({ cFark }) => cFark && (cFark.eklenen.length || cFark.guncellenen.length || cFark.silinen.length));
  if (!anaDegisti && !cocukDegisti) return;
  // Stok v2'de ürünün alt tabloları sunucu işlemiyle (tek işlem) yazılıyor; `varyantlar` / `stok_hareketleri` birer görünüm
  // ve satır sayıları bellekle bire bir değil (sıfır miktarlı hareket yazılmaz, aynı adlı varyantlar tek satır) — yalnız
  // ana tablo sayılır.
  const cocuklarSayilir = !(tablo === "urunler" && stokV2Aktif());
  const hedefler = [{ tablo, bellek: tablo }, ...(cocuklarSayilir ? ((sema && sema.cocuklar) || []) : []).map((c) => ({ tablo: c.tablo, bellek: `${tablo}::${c.tablo}` }))];
  const olcumler = await Promise.all(hedefler.map(async (h) => {
    const beklenen = _sonHal[h.bellek] ? _sonHal[h.bellek].size : 0;
    let bulut = null;
    try { bulut = await supabaseSatirSayisi(h.tablo); } catch (e) { /* okunamadı: sessiz */ }
    return { tablo: h.tablo, beklenen, bulut };
  }));
  const eksikler = yazmaDogrulamaEksikleri(olcumler);
  if (eksikler.length === 0) return;
  gunlukYaz(`YAZMA DOĞRULAMA: ${eksikler.map((e) => `${e.tablo} bulutta ${e.eksik} eksik (elde ${e.beklenen}, bulut ${e.bulut})`).join("; ")}`, "guvenlik", { anaTablo: tablo, eksikler });
  try { window.__yazmaDogrulamaBildir(tablo, eksikler); } catch (e) { /* köprü hatası yazmayı etkilemesin */ }
}

// Dizi tabanlı tablolar için tek giriş noktası.
// Yerel kopya HER ZAMAN yazılır: internet kesildiğinde uygulama son bilinen hâlle açılabilsin diye.
// SONUÇ DÖNDÜRÜR: { ok, bulut, hata }
//
// Eskiden hata burada yutulup çağırana hiçbir şey söylenmiyordu; çağıranların hepsi de
// `.catch(() => {})` yazdığı için o catch zaten hiç tetiklenmiyordu. Sonuç: bulut yazması
// başarısız olsa bile çağıran koda "oldu" gibi görünüyordu ve ekrana "silindi/kaydedildi"
// basılıyordu. YAPILDI DEYİP YAPILMAMAK, yapılmamaktan daha zararlı — kullanıcı yanlış bilgiyle
// bir sonraki adıma geçiyor.
//
// Artık söz her zaman çözülüyor (çağıranlar patlamasın) ama sonucun içinde ne olduğu yazıyor.
// Hata bildirimi ve şerit yine çalışıyor; çağıran isterse ek olarak kendi kararını verebilir.
// `yerelKayitlar`: yerele BAŞKA bir hâl yazılacaksa verilir. Tek kullanıcısı stok: görseller
// yerelde ürün başına ayrı anahtarlarda tutuluyor (bkz. 062-gorsel-depo), buluta ise ürünün kendi
// satırında gidiyor. Bulut satır bazında olduğu için orada sıkışma yok; sıkışan yerel tek anahtar.
// YAZIMI İZLE (22 Eylül, v1.410.0 — 13. denetimin borçları).
// `tabloYaz(...).catch(() => {})` YEREL yazma hatasını sessizce yutuyordu (depo dolu, boyut aşımı):
// değişiklik yalnız bellekte kalıyor, sayfa yenilenince kayboluyor, kimse haberdar olmuyordu.
// BULUT hatası zaten ayrı yoldan görünür (tabloYaz → `__supabaseHataBildir` şeridi + bekleyen
// yazma, kendiliğinden yeniden denenir); burada yalnız yerel ret ele alınıyor.
// Söz REDDEDİLMEZ, sonuç nesnesine çevrilir: çağıran `await` edip `yerel`/`ok`a bakabilir
// (çöpten geri yüklemede kaydı çöpten ancak yazma tuttuysa çıkarmak için).
// Bildirici App'ten köprüyle geliyor (`__kayitHatasiBildir` = kaydetmeHatasiBildir): kancalara
// parametre taşımak ve tanım sırası (TDZ) derdi yok.
function yazimiIzle(soz, etiket, veri) {
  return Promise.resolve(soz).then(
    (sonuc) => sonuc || { ok: true },
    (hata) => {
      console.error("Yerel yazma hatası:", etiket, hata);
      if (typeof window !== "undefined" && window.__kayitHatasiBildir) {
        window.__kayitHatasiBildir(hata, etiket, veri);
      }
      return { ok: false, yerel: true, hata: String((hata && hata.message) || hata) };
    }
  );
}

// STOK YERELE GÖRSELSİZ (v1.548.0). `saveStok` yerel kopyayı `gorselleriAyir` ile görselsiz veriyordu; ama
// üretim teslimi, ara proses, ad değiştirme, silme zinciri, onarımlar… (25 çağrı) doğrudan `tabloYaz` çağırıp
// GÖRSELLİ listeyi yerel `stok:items`a yazıyordu — anahtar gereksiz büyüyor, görsel deposu kuralı deliniyordu.
// Kural artık tek yerde: yerel kopya verilmediyse burada ayrılır. Buluta yine görselli gider (ürün satırında).
// Görsel deposuna (`gorselleriYaz`) BURADAN yazılmıyor: listede olmayan ürünün görselini siliyor, görselsiz
// bir liste gelirse depo boşalırdı; depo zaten ürün kaydedilirken (`saveStok`) ve açılış göçünde güncelleniyor.
// `secenek.topluSilmeIzni` (v1.712.0): toplu silme kilidini yalnız bu yazma için açar — bkz. `topluSilmeEngeliMi`.
// BİRLİKTE YAZ (v1.727.0) — aynı işlemin birden çok tablosunu tek zarfla yazar (bkz. `yazmaZarfi`). Sıralı `await` eden
// akışlar için: zarf ikinci tabloyu beklerken birinciyi `await` etmek kilitlenirdi (zarf beklemesi dolana kadar).
// yazmalar: [{ anahtar, tablo, kayitlar, etiket? }] → { ok, hata, sonuclar } (adim yürütücüsünün beklediği biçim).
// `ozeller` (v1.729.0): tabloYaz'dan geçmeyen yazmalar — [{ tablo, yaz: (zarf) => söz }] (Kasa & Banka: 030 tekilYaz). Zarfa
// tabloları da eklenir; `yaz` zarfı kendi yazmasına verir (vermezse zarf onu beklemeden yola çıkar).
function birlikteYaz(yazmalar, ozeller) {
  const liste = (yazmalar || []).filter(Boolean);
  const ozel = (ozeller || []).filter(Boolean);
  const zarf = yazmaZarfi([...liste.map((y) => y.tablo), ...ozel.map((o) => o.tablo)]);
  return Promise.all([...liste.map((y) => {
    const soz = tabloYaz(y.anahtar, y.tablo, y.kayitlar, undefined, { zarf });
    return y.etiket ? yazimiIzle(soz, y.etiket, y.kayitlar) : soz;
  }), ...ozel.map((o) => Promise.resolve(o.yaz(zarf)).then((r) => r || { ok: true }))]).then((sonuclar) => {
    const dusen = sonuclar.find((r) => !r || r.ok === false);
    return { ok: !dusen, hata: dusen ? (dusen.hata || "bilinmeyen hata") : null, sonuclar };
  });
}

// İŞLEMİN KAYIT KİMLİKLERİ (v1.744.165 — #400 bağımsız inceleme B4 / B6, 170; kullanıcı: "Sonuç, yalnız ilgili işlemin kayıtlarına ve
// okutulan koda bağlansın. İlgisiz inceleme kaydı sonucu değiştirmesin; eksik satır varken başarı gösterilmesin"). Barkod ekranı bekleyen
// sonucu BÜTÜN deftere bakarak veriyordu: başka bir tablonun eski inceleme kaydı, eksiksiz yazılmış teslimi "KAYDEDİLMEDİ" gösteriyordu.
// Saf: yazmalar [{ tablo, eski, yeni }] → { tablo: { ana: [id], cocuk: { altTablo: [anahtar] } } } — bu işlemin değiştirdiği / eklediği ana
// kayıtlar ve alt satırlar (anahtar biçimi bekleyen kayıt defteri ve inceleme ile aynı: 035 `cocuk.anahtar`).
function islemKimlikleri(yazmalar) {
  const sonuc = {};
  (yazmalar || []).forEach(({ tablo, eski, yeni }) => {
    const sema = TABLO_SEMA[tablo];
    if (!sema || eski === yeni) return;
    const eskiHarita = new Map((eski || []).filter(Boolean).map((k) => [String(k.id), k]));
    const js = (x) => { try { return JSON.stringify(sema.satir(x)); } catch (e) { return null; } };
    const ana = [];
    const cocuk = {};
    (yeni || []).forEach((k) => {
      if (!k || k.id === undefined) return;
      const o = eskiHarita.get(String(k.id));
      if (o === k) return;
      let degisti = !o || js(o) !== js(k);
      (sema.cocuklar || []).forEach((c) => {
        const eskiC = new Map(o ? c.cikar(o).map((r) => [String(c.anahtar(r)), JSON.stringify(r)]) : []);
        c.cikar(k).forEach((r) => {
          const a = String(c.anahtar(r));
          if (eskiC.get(a) !== JSON.stringify(r)) { (cocuk[c.tablo] = cocuk[c.tablo] || []).push(a); degisti = true; }
        });
      });
      if (degisti) ana.push(String(k.id));
    });
    if (ana.length) sonuc[tablo] = { ana, cocuk };
  });
  return sonuc;
}
// İŞLEMİN DURUMU (yerel defterlerden; saf değil — localStorage okur): "red" | "bekliyor" | "gonderildi" | null (kimlik yok).
//   red       — işlemin bir satırı / kaydı incelemede (sunucu kalıcı reddetti, 030) ya da işlemin bekleyen kaydının tablosu bütünüyle
//               inceleme işaretli (satırı bilinmeyen ret): kendiliğinden GİTMEYECEK.
//   bekliyor  — işlemin kayıtlarından biri bekleyen kayıt defterinde (025): bağlantı gelince gidecek.
//   gonderildi— hiçbiri: bütün kayıtları buluta yazıldı.
// Başka tabloların / başka kayıtların defter ve inceleme girdileri sonucu DEĞİŞTİRMEZ.
function islemDurumu(kimlikler) {
  const tablolar = Object.entries(kimlikler || {});
  if (!tablolar.length) return null;
  const kayit = typeof bekleyenKayitlariOku === "function" ? bekleyenKayitlariOku() : {};
  const yazma = typeof bekleyenYazmalariOku === "function" ? bekleyenYazmalariOku() : {};
  let bekliyor = false;
  for (const [tablo, k] of tablolar) {
    const ana = (k && k.ana) || [];
    const cocuk = (k && k.cocuk) || {};
    const inc = typeof incelemedekiSatirlar === "function" ? incelemedekiSatirlar(tablo) : new Set();
    if ([...ana, ...Object.values(cocuk).flat()].some((id) => inc.has(String(id)))) return "red";
    const t = kayit[tablo];
    const defterde = !!t && (ana.some((id) => t.ana && t.ana[id])
      || Object.entries(cocuk).some(([alt, liste]) => (liste || []).some((a) => t.cocuk && t.cocuk[alt] && t.cocuk[alt][a])));
    if (defterde) {
      if (Object.values(yazma).some((v) => v && v.tablo === tablo && v.inceleme)) return "red";
      bekliyor = true;
    }
  }
  return bekliyor ? "bekliyor" : "gonderildi";
}

// TEK KAYDIN SUNUCU DURUMU (1.744.960, K-1 yerel ölçümü — kullanıcı: "Yerel değişiklik korunuyorsa açıkça 'sunucuya kaydedilmedi' olarak ayrı
// gösterilsin … kesin sunucu kaydı gibi de sunulmasın"). Ölçüm: yetkisiz kullanıcının reddedilen cari unvanı (KR040) ve sipariş kaydı (42501)
// listede, yenilemeden sonra da, sunucuda kayıtlıymış gibi duruyordu. Değişiklik SİLİNMEZ (Jut kuralı: bekleyen kayıt defterinde kalır); yalnız
// yanına açık işaret konur. Karar `islemDurumu`nun (yukarıda) aynısı: "red" (inceleme — kendiliğinden gitmeyecek) | "bekliyor" (bağlantı / geçici
// hata — gidecek) | null (defterde yok: sunucudaki hâl).
function kayitSunucuDurumu(tablo, id) {
  if (id === undefined || id === null) return null;
  const d = islemDurumu({ [tablo]: { ana: [String(id)], cocuk: {} } });
  return d === "red" || d === "bekliyor" ? d : null;
}
function KaydedilmediIsareti({ tablo, id, style }) {
  const d = kayitSunucuDurumu(tablo, id);
  if (!d) return null;
  const red = d === "red";
  return (
    <span data-kaydedilmedi={d}
      title={red ? "Sunucu bu değişikliği reddetti. Değişiklik bu cihazda korunuyor ama sunucuya KAYDEDİLMEDİ; kendiliğinden yeniden gönderilmeyecek (Bekleyen kayıtlar › inceleme)."
        : "Bu değişiklik henüz sunucuya gönderilemedi; bekleyen kayıtlarda, bağlantı gelince gönderilecek."}
      style={{ display: "inline-block", padding: "1px 7px", borderRadius: 999, fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap",
        background: red ? "#fdecea" : "#fff4e0", color: red ? "#b42318" : "#9a5b00", border: `1px solid ${red ? "#f5c2bd" : "#f3d39a"}`, ...(style || {}) }}>
      {red ? "sunucuya kaydedilmedi — inceleme" : "sunucuya gönderilmedi — bekliyor"}
    </span>
  );
}

// YAZIMIN SUNUCU SONUCUNA GÖRE İLETİ (1.744.960, K-1 yerel ölçümü — kullanıcı: "sunucunun reddettiği sipariş ve fiyat grubu 'oluşturuldu' diye
// gösterilmesin"). `r`: tabloYaz / saveX sonucu ({ ok, hata, kaliciRet, kismi, cakisma, yerel, bulut }). Başarı iletisi YALNIZ sunucu yazdıysa
// (ya da bulut kapalıyken yerel kayıt tuttuysa: ok !== false). Saf (birim testi).
function yazimSonucIletisi(r, basari, ne) {
  if (!r || r.ok !== false) return basari;
  const neden = String(r.hata || "").replace(/\s+/g, " ").slice(0, 180);
  const ek = neden ? `: ${neden}` : "";
  if (r.kaliciRet || r.kismi) return `${ne} SUNUCUYA KAYDEDİLMEDİ — sunucu reddetti${ek}. Değişiklik bu cihazda korunuyor ve "sunucuya kaydedilmedi — inceleme" olarak işaretli; kendiliğinden yeniden gönderilmeyecek.`;
  if (r.cakisma) return `${ne} SUNUCUYA KAYDEDİLMEDİ — sürüm çakışması${ek}.`;
  if (r.yerel) return `${ne} KAYDEDİLMEDİ — cihaza yazılamadı${ek}.`;
  if (r.bulut === false) return `${ne} SUNUCUYA KAYDEDİLMEDİ${ek}.`;
  return `${ne} sunucuya henüz gönderilemedi${ek} — bekleyen kayıtlarda; bağlantı gelince gönderilecek. Sunucuya kaydedilmiş SAYILMAZ.`;
}

// TEK PARÇA YAZMANIN SUNUCU SONUCU (1.744.960 devamı — kalan erken başarı iletileri: koli, teklif, model, model rengi, asorti).
// NEDEN AYRI: 030 `tekilYaz` sunucu hatasında da ÇÖZÜLÜR (hata yolu kaydı bekleyen yazma defterine yazar, şerit gösterir) ve yerel yazmanın
// sonucunu döndürür — "çözüldü" sunucunun kabul ettiği anlamına gelmez. Sonuç, 100 `saveTanimlar`ın 960'ta yaptığı gibi, yazma bittikten sonra
// bekleyen yazma defterinden okunur: bu anahtar defterdeyse yazma sunucuya GİTMEDİ (inceleme = kalıcı ret; değilse bekliyor). Değişiklik
// silinmez, defter kaydı ve şerit olduğu gibi kalır; yalnız çağıranın iletisi buna göre seçilir (`yazimSonucIletisi`).
// EKSİK YÜKLEME KİLİDİ: kilitliyken tekilYaz sunucuya göndermez ve deftere de YAZMAZ (eksik hâl "yerel esas" sayılmasın) — defter boş diye
// başarı sanılmasın. Kilit çağrı anında (tekilYaz'ın kendi denetimiyle aynı an) ya da bitişte açıksa sonuç "kaydedilmedi"dir; bitişteki
// denetim, yoldayken kilitlenip 030 kapısında (`yazmaKapisi: eksik-yukleme`, deftere yazılmaz) düşen yazmayı da başarı saymaz (güvenli yön).
// `soz` REDDEDİLİRSE ret aynen geçer (çağıranın kendi hata bildirimi — kaydetmeHatasiBildir — çalışsın). Çağıran tekilYaz'la AYNI anda çağırır.
function tekilYazimSonucu(anahtar, soz) {
  // Kilit bulutsuz kipte de yazmayı keser (060 guvenliYaz kilitliyken yerele de yazmaz) — denetim bulut açık / kapalı ayırmaz.
  const kilitli = () => typeof VERI_KILIDI !== "undefined" && !!VERI_KILIDI.aktif;
  const bastaKilitli = kilitli();
  return Promise.resolve(soz).then((r) => {
    if (r && typeof r === "object" && r.ok === false) return r;   // yazimiIzle: yerel yazma reddi
    if (bastaKilitli || kilitli()) return { ok: false, bulut: false, hata: "veriler eksik yüklendi — kaydetme kapalı" };
    if (!supabaseAcikMi()) return { ok: true, bulut: false };
    const kalan = (typeof bekleyenYazmalariOku === "function" ? bekleyenYazmalariOku() : {})[anahtar];
    const kayitReddi = typeof tekilKayitReddi === "function" ? tekilKayitReddi(anahtar) : null;   // K-249-6 (030): liste kaydı incelemede
    if (!kalan && kayitReddi) return { ok: false, bulut: true, hata: kayitReddi.hata || "", kaliciRet: true };
    return kalan ? { ok: false, bulut: true, hata: kalan.hata || "", kaliciRet: !!kalan.inceleme } : { ok: true, bulut: true };
  });
}

// KASA + CARİ ZARFI (v1.729.0, 205): kasa/banka hareketi ile cari karşılığı tek işlemde — yalnız Kasa & Banka v2'deyken.
// Değilse null: iki yazma eskisi gibi sırayla (kasa beklenir, sonra cari).
function kasaZarfiAc(cariVar) { return cariVar && kasaV2Aktif() ? yazmaZarfi(["muhasebe", "cariler"]) : null; }

function tabloYaz(anahtar, tablo, kayitlar, yerelKayitlar, secenek) {
  // TAM TABLO KAPISI (7-0a tamamlama, 036 `tamTabloYoluEngeli`): toplu silme izniyle yazma (yedek, sıfırlama) gizlilik etkinken ya da
  // kayıtlar gizli işaret taşırken yerel kopyaya da yazılmadan reddedilir (KR165).
  if (secenek && secenek.topluSilmeIzni) { const engel = tamTabloYoluEngeli("topluSilme", kayitlar); if (engel) return Promise.reject(engel); }
  if (!yerelKayitlar && tablo === "urunler" && Array.isArray(kayitlar)) yerelKayitlar = gorselleriAyir(kayitlar).stok;
  const yerel = guvenliYaz(anahtar, JSON.stringify(yerelKayitlar || kayitlar), true);
  // EKSİK YÜKLEME (v1.744.16, 030 yazma kapısı): kilitliyken sunucuya da gitmez, bekleyen deftere de düşmez.
  if (supabaseAcikMi() && typeof VERI_KILIDI !== "undefined" && VERI_KILIDI.aktif) {
    return Promise.resolve(yerel).then(() => ({ ok: false, bulut: false, hata: "veriler eksik yüklendi — kaydetme kapalı" }));
  }
  if (!supabaseAcikMi() || !TABLO_SEMA[tablo]) {
    if (!TABLO_SEMA[tablo]) tabloFarki(tablo, kayitlar); // fark belleği yine de güncellensin
    return Promise.resolve(yerel).then(() => ({ ok: true, bulut: false }));
  }
  // Yoldaki yazma (v1.645.2, 030): bitene kadar değişiklik yoklaması bu tabloyu "bizim yazmamız" sayar.
  bulutYazmaBasladi(tablo);
  const bulutIsi = supabaseTabloEsitle(tablo, kayitlar, secenek);
  bulutIsi.then(() => bulutYazmaBitti(tablo), () => bulutYazmaBitti(tablo));
  if (tablo === "uretim") uretimYazimiIzle(bulutIsi);   // reçeteye bağlı tüketim emrin yazılmasını bekler (030)
  return Promise.all([
    yerel,
    bulutIsi.then(
      (sayim) => {
        // Çakışma: yazma OLMADI. Başarı gibi raporlamak çağıranın "silindi" demesine yol açıyordu.
        if (sayim && sayim.__cakisma) {
          return { ok: false, bulut: true, cakisma: true, hata: "sürüm çakışması — buluta yazılmadı" };
        }
        // gitti — defterdeyse çık. İNCELEMEDEKİ SATIR KALDIYSA (K-249-6, 1.744.964) tablo inceleme işaretiyle defterde kalır: açılışta
        // (090) defterdeki o satırlar yerel kazanır (kullanıcının değişikliği kaybolmaz), dakikalık deneme onu atlar (100); gönderim
        // yalnız şeritteki "Yeniden dene" ile.
        const kalanInceleme = typeof incelemedekiSatirlar === "function" ? incelemedekiSatirlar(tablo) : new Set();
        const defterAna = ((bekleyenKayitlariOku()[tablo] || {}).ana) || {};
        const defterdeki = Object.keys(defterAna).filter((id) => kalanInceleme.has(String(id)));
        if (defterdeki.length) {
          const ilk = (incelemeOku()[tablo] || {})[defterdeki[0]] || {};   // sunucunun ret nedeni ve kodu korunur (şerit / ileti)
          bekleyenYazmaEkle(anahtar, tablo, ilk.sebep || `inceleme bekleyen satır: ${defterdeki.slice(0, 5).join(", ")}`, { inceleme: true, kod: ilk.kod || "INCELEME" });
        } else bekleyenYazmaSil(anahtar);
        if (typeof window !== "undefined" && window.__supabaseBasariBildir) window.__supabaseBasariBildir(tablo);
        // OTOMATİK TABAN: her veri değişikliği, kimse çağırmayı unutmasa da unutsa da günlüğe
        // düşer. Değişiklik yoksa yazılmaz — yoksa günlük gürültüden okunmaz hâle gelir.
        if (sayim && (sayim.eklenen || sayim.guncellenen || sayim.silinen)) {
          const parcalar = [];
          if (sayim.eklenen) parcalar.push(`${sayim.eklenen} eklendi`);
          if (sayim.guncellenen) parcalar.push(`${sayim.guncellenen} güncellendi`);
          if (sayim.silinen) parcalar.push(`${sayim.silinen} silindi`);
          // OKUNUR ÖZET (v1.744.17): kayıt başına ne değişti — işlem sütununda ilk kayıt, ayrıntıda hepsi.
          const d = sayim.degisimler;
          if (d && d.length) {
            const ilk = d[0].length > 160 ? `${d[0].slice(0, 157)}…` : d[0];
            gunlukYaz(d.length > 1 ? `${ilk} (+${d.length - 1} kayıt)` : ilk, "veri",
              { eklenen: sayim.eklenen, guncellenen: sayim.guncellenen, silinen: sayim.silinen, degisiklikler: d.join("\n") });
          } else gunlukYaz(`${tablo}: ${parcalar.join(", ")}`, "veri", sayim);
        }
        return { ok: true, bulut: true };
      },
      (e) => {
        console.error("Supabase yazma hatası:", tablo, e);
        const mesaj = String((e && e.message) || e);
        supabaseSonHata = { tablo, mesaj, zaman: Date.now() };
        // TOPLU SİLME ENGELİ bekleyen yazma DEĞİLDİR: deftere düşerse açılışta "yerel kazanır" ve eksik liste
        // bulutun önüne geçer — korumanın engellediği şeyin ta kendisi. Yalnız şerit ve günlük.
        // AMA anahtar defterde ZATEN varsa (önceki bir ağ hatasından) kaydın metni güncellenir (v1.725.0): yoksa ekranda
        // eski sebep ("Failed to fetch") kalıyor, asıl engel hiç görünmüyordu. Yeni kayıt açılmaz.
        // KALICI RET (v1.744.0, F2): sunucu kuralı reddetti (KRnnn). Satır biliniyorsa "inceleme gerekiyor"a alınır ve paketten
        // ayrılarak AYNI tablo hemen yeniden gönderilir (öteki değişiklikler takılmasın); her turda en çok bir yeni satır ayrılır,
        // 5 turdan sonra durur. Satır bilinmiyorsa bütün tablo inceleme kaydı olur — 100'deki dakikalık deneme onu atlar.
        // BAŞKA TABLONUN KALICI REDDİ (v1.744.165): zarfta bir tablonun reddi (ör. bekleyen kaydın gerçek çakışması, 040 `e.tablo`) bütün
        // zarfın tablolarına aynı hatayla döner. Bu tablonun satırı değildir: incelemeye alınmaz, tablo bekleyen deftere düşer (bellek zaten
        // geri, kayıtlar bekleyen kayıt defterinde) ve sonraki gönderimde kendi başına gider.
        if (e && e.kaliciRet && e.tablo && e.tablo !== tablo) {
          bekleyenYazmaEkle(anahtar, tablo, mesaj);
          if (typeof window !== "undefined" && window.__supabaseHataBildir) window.__supabaseHataBildir(tablo, mesaj);
          return { ok: false, bulut: true, hata: mesaj };
        }
        if (e && e.kaliciRet) {
          const tur = (secenek && secenek.__incelemeTuru) || 0;
          // Satır biliniyorsa o; bilinmiyorsa bu yazmanın gönderdiği satırlar (K-249-6, 1.744.964 — `_yazmaDustu` iliştirir). Zaten
          // incelemedekiler sayılmaz (tur sınırı + sonsuz döngü koruması).
          const haricOnce = typeof incelemedekiSatirlar === "function" ? incelemedekiSatirlar(tablo) : new Set();
          const adaylar = (e.satirId ? [String(e.satirId)] : ((e.farkSatirlari && e.farkSatirlari[tablo]) || [])).filter((id) => !haricOnce.has(id));
          if (adaylar.length && tur < 5) {
            adaylar.forEach((id) => incelemeEkle(tablo, id, { kod: e.kod || null, sebep: mesaj.slice(0, 300), anahtar }));
            gunlukYaz(`Sunucu kuralı reddetti (${e.kod}): ${tablo} ${adaylar.slice(0, 5).join(", ")}${adaylar.length > 5 ? ` (+${adaylar.length - 5})` : ""} — inceleme gerekiyor, öteki değişiklikler gönderiliyor`, "guvenlik",
              { tablo, satir: adaylar.join(","), kod: e.kod, hata: mesaj.slice(0, 300) });
            const { zarf: _z, ...kalan } = secenek || {};
            // EKSİK SATIRLA BAŞARI YOK (v1.744.165, bağımsız inceleme "ters yön" — kullanıcı: "eksik satır varken başarı gösterilmesin").
            // Öteki değişiklikler gönderilir ama sonuç { ok: true } DEĞİLDİR: bir satır sunucuya gitmedi, inceleme bekliyor. Çağıranlar
            // (teslim, iş verme, barkod) "kaydedildi / gönderildi" yazmasın; `incelemeSatirlari` hangi satırın kaldığını söyler.
            return tabloYaz(anahtar, tablo, kayitlar, yerelKayitlar, { ...kalan, __incelemeTuru: tur + 1 }).then((r) => {
              if (!r || r.ok === false) return r;
              return { ...r, ok: false, kismi: true, kaliciRet: true, kod: e.kod || null, hata: mesaj,
                incelemeSatirlari: [...adaylar, ...((r && r.incelemeSatirlari) || [])] };
            });
          }
          bekleyenYazmaEkle(anahtar, tablo, mesaj, { inceleme: true, kod: e.kod });
          if (typeof window !== "undefined" && window.__supabaseHataBildir) window.__supabaseHataBildir(tablo, mesaj);
          return { ok: false, bulut: true, hata: mesaj, kaliciRet: true };
        }
        // Eksik yükleme kilidi (030 yazma kapısı, v1.744.16): bekleyen değildir — eksik hâl açılışta "yerel esas" sayılmasın.
        if (e && e.yazmaKapisi === "eksik-yukleme") return { ok: false, bulut: true, hata: mesaj };
        if (!(e && e.topluSilmeEngeli) || bekleyenYazmalariOku()[anahtar]) bekleyenYazmaEkle(anahtar, tablo, mesaj);   // yerel güncel, bulut değil: açılışta yerel kazansın
        if (typeof window !== "undefined" && window.__supabaseHataBildir) {
          window.__supabaseHataBildir(tablo, mesaj);
        }
        return { ok: false, bulut: true, hata: mesaj };
      }
    ),
  ]).then(([, sonuc]) => sonuc);
}

