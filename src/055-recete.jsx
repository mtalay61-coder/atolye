// =============================================================================================
// REÇETE KAPSAM DENETİMİ
//
// Üretim tüketimi, reçete satırlarının `mamulBeden` alanına bakar: her satır YALNIZCA kendi
// bedeninin üretilen adediyle çarpılır. Bir hammadde için yalnızca bazı bedenlerin satırı varsa,
// kalan bedenler için HİÇ tüketim olmaz — stok sessizce eksik düşer.
//
// Görülen belirti tam olarak buydu: 72 çiftlik üretimde 7,2 metre yerine 0,9 metre düşülmesi,
// reçetede o hammaddenin yalnızca 36 bedeni için satırı olduğu anlamına gelir (9 × 0,1).
//
// Bu fonksiyon, bir mamul rengin her hammaddesi için HANGİ bedenlerin eksik olduğunu döndürür.
// "Tüm Bedenler" satırı (bedensiz hammadde) her bedeni kapsar, eksik saymaz.
// Tek bir siparişin TOPLAM hammadde ihtiyacını, reçetelerinden hesaplar.
//
// mrpHesapla'dan farkı: o, TÜM siparişleri birlikte değerlendirir ve planlama durumuna göre süzer.
// Burada ise "bu sipariş tek başına neye mal olur?" sorusu cevaplanır — sipariş kartında, karar
// vermeden önce bakılan sayı budur. Planlanmış/planlanmamış ayrımı yapılmaz; sipariş ne kadar
// hammadde gerektiriyorsa o gösterilir.
//
// Kalem seviyesindeki kutu tercihi (ambalajRengiUygula) burada da uygulanır — aksi halde ekranda
// reçetedeki varsayılan kutunun stoğu görünür, oysa o siparişte başka bir kutu kullanılacaktır.
// ORTAK ÇEKİRDEK (Planlama bütünlüğü, 4 Aralık): hesap artık 056 `ortakIhtiyacHesapla`dan gelir — MRP ve rezervasyon deposuyla AYNI.
// Önceki hâli (a) tamamlanan üretimi düşmüyor, sipariş ne kadar hammadde gerektiriyorsa hepsini "gereken" sayıyor, (b) eksi stoğu
// eksiğe ekliyordu (120 − (−120) = 240) — canlı SAT-1013'te kayıtlara göre ihtiyaç 0 iken kart yüzlerce birim eksik gösteriyordu.
// Şimdi: `gereken` = KALAN ihtiyaç (kalan işten; tüketimden türetilmez), `planlanan` / `yapilan` / `gerceklesen` bilgi olarak yanında;
// eksi stok 0 kullanılabilir sayılır ve `stokEksi` ile ayrıca işaretlenir; bağ eksikse `kesin: false` + nedenler (sıfır verilmez).
// `uretim` verilmezse emir bağı çözülemez → planlı kalemler "bağlı üretim emri bulunamadı" ile kesin değil görünür.
function siparisHammaddeIhtiyaci(siparis, stok, tumSiparisler, stokRez, kurlar, uretim, koliler) {
  // Kart her zaman bir satış siparişi için açılır; tipi yazılmamış (eski / taslak) kayıt satış sayılır — yoksa çekirdek onu
  // satış listesine almaz ve kart sessizce boş kalırdı.
  const sp = siparis.tip ? siparis : { ...siparis, tip: "Satış" };
  const liste = (tumSiparisler || []).some((s) => s.id === siparis.id)
    ? (tumSiparisler || []).map((s) => (s.id === siparis.id ? sp : s))
    : [...(tumSiparisler || []), sp];
  const o = ortakIhtiyacHesapla(liste, stok, uretim || [], stokRez, koliler || []);
  const kart = o.siparis(siparis.id) || { satirlar: [], kesin: true, nedenler: [], kalemDurumu: [], kapsam: IHTIYAC_KAPSAM.kart };
  // Gerçekleşen tüketim (bilgi): siparişin emirlerinin hareketleri — kalan ihtiyaçtan ÇIKARILMAZ.
  const emirNolari = new Set((siparis.kalemler || []).filter((k) => k.planlama && k.planlama.tip === "Üretim").map((k) => String(k.planlama.referansNo)));
  const gercek = new Map();
  (uretim || []).filter((u) => emirNolari.has(String(u.siparisNo))).forEach((u) => uretimGerceklesen(u, stok).forEach((v, a) => {
    const g = gercek.get(a) || { tuketilen: 0, iadeEk: 0 };
    gercek.set(a, { tuketilen: stokYuvarla(g.tuketilen + v.tuketilen), iadeEk: stokYuvarla(g.iadeEk + v.iadeEk) });
  }));
  let recetesizKalem = 0;
  (siparis.kalemler || []).forEach((k) => {
    const urun = (stok || []).find((p) => p.id === k.urunId);
    if (satinAlinanMi(urun)) return;
    if (!urun || !Array.isArray(urun.recete) || !urun.recete.some((r) => receteSatiriMamulRenginde(r, k.urunId, k.renk, k.renkId)
      && (r.mamulBeden === "Tüm Bedenler" || receteSatiriBedenAdi(r, k.urunId, [k.beden], { [k.beden]: k.olcuId }) === k.beden))) recetesizKalem++;
  });
  const sonuc = kart.satirlar.map((r) => {
    const hm = (stok || []).find((p) => p.id === r.hammaddeUrunId);
    const alisFiyatiTL = hm ? (hammaddeBirimFiyati(hm, r.renk, r.beden, kurlar || {}).tl || 0) : 0;
    const gr = gercek.get(r.anahtar) || { tuketilen: 0, iadeEk: 0 };
    return {
      ...r, gereken: r.ihtiyac, mevcutStok: r.stok, rezerve: r.ayrilan, rezerveAcik: 0, yolda: r.yoldaki, netEksik: r.net,
      gerceklesen: gr.tuketilen, iadeEk: gr.iadeEk, alisFiyati: hm ? (hm.alisFiyati || 0) : 0, alisFiyatiTL,
      eksikMaliyet: Math.round(r.eksik * alisFiyatiTL * 100) / 100, durum: hammaddeDurumu(r.eksik, r.yoldaki), proses: "",
    };
  });
  // Proses sırasına göre değil, EKSİĞİ olanlar önce: kullanıcının bu ekranda aradığı şey eksiklerdir.
  sonuc.sort((a, b) => (b.eksik > 0) - (a.eksik > 0) || a.hammaddeAd.localeCompare(b.hammaddeAd, "tr"));
  return { kalemler: sonuc, recetesizKalem, kesin: kart.kesin, nedenler: kart.nedenler, kapsam: kart.kapsam, kalemDurumu: kart.kalemDurumu };
}

// REÇETE KARTI (v1.744.104, AÇIK-8 — kullanıcı: "aynı adımda aynı hammaddeye ait kartlar bağımsız tüketim kalemleriyse her kart ayrı
// denetlenmeli"). Ekrandaki kart = eklemeId + hammadde + proses (145 `receteGrupla`); pozisyon satırı ("1. Renk" / "2. Renk") kartın içinde
// ayrı bir kullanımdır. Kapsam denetimleri bu anahtarla yapılır — sunucu (Paket R sürüm 16, KR096 / KR098) aynı anahtarı kullanır:
// hammadde + açıklama + eklemeId (adım zaten ayrı). 4 MM ve 8 MM SÜNGER iki karttır; 4 MM tamam diye 8 MM'in boş renkleri gizlenmez.
function receteKartAnahtari(r) {
  return `${r.hammaddeUrunId}|${r.proses || ""}|${r.aciklama || ""}|${r.eklemeId || ""}`;
}
// POZİSYON KARTI KİMDE GEREKLİ (v1.744.104): "N. Renk" açıklamalı satır yalnız N'inci bileşeni OLAN model rengine uygulanır — yeni renk
// eşleştirmesiyle (`grupYeniRenkSatirlari` (b)) ve sunucuyla aynı kural: "1004 - Kırmızı/Bej" iki bileşenli, "1028 - Siyah" ya da düz
// "Siyah" tek bileşenli. Tek bileşenli renkte "2. Renk" kartının boş olması EKSİK değildir.
function recetePozisyonRengeUygulanirMi(aciklama, mamulRenk) {
  const m = String(aciklama || "").match(/^(\d+)\. Renk$/);
  if (!m) return true;
  const n = parseInt(m[1], 10);
  return kombinasyonEtiketiFormatindaMi(mamulRenk) ? !!kombinasyonRengiCoz(mamulRenk, n) : n === 1;
}

// Bir ürünün reçetesinde HANGİ MAMUL RENKLERİN eksik kaldığını bulur (kart başına).
//
// Beden kapsamından (receteKapsamEksikleri) farklı bir eksiklik türü: orada bir renk için bazı
// bedenler eksiktir; burada ise bir kart, bazı model renkleri için HİÇ tanımlanmamıştır.
// Bağcık üç renge tanımlanıp diğer üçü boş bırakıldığında, o üç renkli üretimde bağcık hiç
// düşmez ve eksik ancak sayımda fark edilir.
// KUTU ARTIK MUAF DEĞİL (v1.744.104 — kullanıcı: "kutu da denetlensin"). Eskiden değişken ambalaj satırları muaftı ("ambalaj rengi
// siparişte seçilir"); ama satır yoksa o renkte kutu hiç düşmüyordu. Kutusuz satılan renk için hücrede "Bu renkte kullanılmaz" seçilir.
// "Bu renkte kullanılmaz" satırı (v1.744.102) hücreyi kapsar. `stok` yalnız kutu işareti için (`kutu: true` — ileti / ekran).
function receteRenkKapsamEksikleri(urun, stok) {
  if (!urun || !Array.isArray(urun.recete) || urun.recete.length === 0) return [];
  const mamulRenkler = Array.from(new Set((urun.variants || []).map((v) => v.renk)));
  if (mamulRenkler.length === 0) return [];
  const gruplar = new Map();
  urun.recete.forEach((r) => {
    const anahtar = receteKartAnahtari(r);
    if (!gruplar.has(anahtar)) {
      gruplar.set(anahtar, { hammaddeAd: r.hammaddeAd, hammaddeUrunId: r.hammaddeUrunId, proses: r.proses || "", aciklama: r.aciklama || "", eklemeId: r.eklemeId || "",
        kutu: !!stok && ambalajDegiskenSatirMi(r, (stok || []).find((x) => x.id === r.hammaddeUrunId)), renkler: new Set() });
    }
    gruplar.get(anahtar).renkler.add(r.mamulRenk);
  });
  // Aynı adımda aynı hammaddenin (ve açıklamanın) birden çok kartı varsa ileti hangisi olduğunu söyler ("2. kart").
  const kartSirasi = new Map();
  const eksikler = [];
  gruplar.forEach((g) => {
    const temel = `${g.hammaddeUrunId}|${g.proses}|${g.aciklama}`;
    const sira = (kartSirasi.get(temel) || 0) + 1;
    kartSirasi.set(temel, sira);
    const eksik = mamulRenkler.filter((mr) => !g.renkler.has(mr) && recetePozisyonRengeUygulanirMi(g.aciklama, mr));
    if (eksik.length > 0) eksikler.push({ hammaddeAd: g.hammaddeAd, proses: g.proses, aciklama: g.aciklama, eklemeId: g.eklemeId, kutu: g.kutu, kartSira: sira, eksikRenkler: eksik });
  });
  // Kart sırası yalnız aynı temelde birden çok kart varsa yazılır.
  eksikler.forEach((e) => { const t = [...gruplar.values()].filter((g) => g.hammaddeAd === e.hammaddeAd && g.proses === e.proses && g.aciklama === e.aciklama).length; if (t < 2) e.kartSira = null; });
  return eksikler;
}
// Eksik kartın okunur adı: "SÜNGER · 2. kart", "DERİ · 2. Renk", "KUTU".
function receteKartEtiketi(e) {
  return `${e.hammaddeAd || "?"}${e.aciklama ? ` · ${e.aciklama}` : ""}${e.kartSira ? ` · ${e.kartSira}. kart` : ""}`;
}

function receteKapsamEksikleri(urun, mamulRenk, mamulBedenler) {
  if (!urun || !Array.isArray(urun.recete) || urun.recete.length === 0) return [];
  const bedenler = (mamulBedenler || []).filter(Boolean);
  if (bedenler.length === 0) return [];

  // Hammadde + proses bazında grupla: aynı hammadde farklı proseslerde ayrı ayrı kullanılabilir ve
  // her kullanım kendi kapsamına sahiptir.
  const gruplar = {};
  urun.recete
    .filter((r) => r.mamulRenk === mamulRenk)
    .forEach((r) => {
      const anahtar = receteKartAnahtari(r);   // kart başına (v1.744.104; sunucu KR096 ile aynı)
      if (!gruplar[anahtar]) {
        gruplar[anahtar] = { hammaddeAd: r.hammaddeAd, proses: r.proses || "", aciklama: r.aciklama || "", kapsanan: new Set(), tumBedenlerMi: false };
      }
      if (r.mamulBeden === "Tüm Bedenler") gruplar[anahtar].tumBedenlerMi = true;
      else gruplar[anahtar].kapsanan.add(r.mamulBeden);
    });

  const eksikler = [];
  Object.values(gruplar).forEach((g) => {
    if (g.tumBedenlerMi) return;
    const eksik = bedenler.filter((b) => !g.kapsanan.has(b));
    if (eksik.length > 0) {
      eksikler.push({ hammaddeAd: g.hammaddeAd, proses: g.proses, aciklama: g.aciklama, eksikBedenler: eksik, kapsananSayi: g.kapsanan.size });
    }
  });
  return eksikler;
}

function ambalajUrunuMu(urun) {
  return !!urun && urun.kategori !== "Mamul" && (urun.malzemeTipi || "") === "Ambalaj";
}

// Bir REÇETE SATIRI için: rengi siparişteki ambalaj tercihi mi belirliyor?
//
// İki koşul birden: hammadde ambalaj tipinde OLMALI **ve** satır "değişken" işaretli olmalı.
// Yalnızca ürün tipine bakmak yetmiyordu — ambalaj tipinde birden çok malzeme tanımlanıyor ve
// hepsinin rengi siparişten gelmiyor: kutu müşteriye göre değişir, koruyucu poşet modelin sabit
// parçasıdır. Karar bu yüzden satır bazında.
//
// ESKİ SATIRLARDA ALAN YOK: `undefined` "değişken" sayılır, çünkü bu alan eklenmeden önce ambalaj
// tipli her satır zaten öyle davranıyordu. Geriye dönük uyum böyle korunuyor; "sabit" seçilmiş
// satırda alan açıkça `false` yazılır.
function ambalajDegiskenSatirMi(receteSatiri, urun) {
  // AÇIK İŞARET HER ŞEYİN ÖNÜNDE. Satırda `ambalajDegisken` yazıyorsa ürünün malzeme tipine
  // BAKILMAZ. Sebep: kural eskiden yalnızca `malzemeTipi === "Ambalaj"` metnine bağlıydı ve
  // kullanıcı kutusunu "Kutu" diye tanımlayınca seçenek hiç görünmüyordu — kuralın varlığı,
  // kullanıcının bir alana tam olarak doğru kelimeyi yazmasına bağlıydı.
  if (receteSatiri && receteSatiri.ambalajDegisken !== undefined) {
    return receteSatiri.ambalajDegisken === true;
  }
  // ESKİ SATIRLAR: alan yok. O günkü kural neyse o geçerli — ambalaj tipli hammadde = değişken.
  return ambalajUrunuMu(urun);
}

// Bir MAMUL için siparişte seçilebilecek ambalaj renkleri.
//
// Kaynak, o mamulün reçetesindeki DEĞİŞKEN ambalaj satırlarıdır. Sipariş ekranı eskiden stoktaki
// bütün ambalaj renklerini listeliyordu: o modelde hiç kullanılmayan kutular da listede çıkıyor,
// yanlış seçime davetiye oluyordu. Artık liste reçeteden geliyor.
//
// Satırda `ambalajSecenekleri` yoksa (ya da boşsa) o hammaddenin TÜM renkleri geçerlidir —
// "hepsi" durumu bilinçli olarak satıra yazılmıyor ki sonradan eklenen bir renk de listeye girsin.
function ambalajRenkSecenekleri(mamul, stok) {
  const cikan = [];
  ((mamul && mamul.recete) || []).forEach((r) => {
    const urun = (stok || []).find((x) => x.id === r.hammaddeUrunId);
    if (!ambalajDegiskenSatirMi(r, urun)) return;
    if (!urun) return;
    const izinli = Array.isArray(r.ambalajSecenekleri) && r.ambalajSecenekleri.length > 0
      ? r.ambalajSecenekleri
      : (urun.variants || []).map((v) => v.renk);
    izinli.forEach((renk) => { if (renk && !cikan.includes(renk)) cikan.push(renk); });
  });
  return cikan;
}

// KUTU RENGİ KİMLİKLE (A3-R2, v1.744.904 — kullanıcı: "Ambalaj renk kimliğini ... hedefli sınamalarla doğrula"). Kalem ve üretim kartındaki
// kutu seçicisi renk ADINI yazıyordu (`{ renk }`); aynı adlı iki renk kaydı (ör. iki «Beyaz») varsa sunucu hangisinin düşeceğini bilemez ve
// durur (M3 `stk2_recete_ihtiyac` «2 etkin kayda çıkıyor»). Artık seçenekler kutu ürününün VARYANT kayıtlarından kimlikle üretilir: değer =
// renk kaydının kimliği, ekranda ad (aynı ad iki kayıtta ise kayıt kimliği yanında — hangisi olduğu görünür, tahmin edilmez). Yazılan:
// `{ renk: ad, renkId }`; ad yalnız gösterim ve model 1 (Paket R adla okur, değişmez). Kimliği okunamayan varyant (stok v2 kapalı / eski veri)
// ADLA seçenek olarak kalır ve "(kimliksiz)" yazar — yeni modelde sunucu adı tek kayda çözemezse yine durur. `sadeceSatirlar` verilirse
// (üretim kartında kutunun düştüğü adımın satırları) yalnız onların kutu ürünleri.
function ambalajRenkKimlikSecenekleri(mamul, stok, sadeceSatirlar) {
  const cikan = []; const gorulen = new Set();
  const satirlar = sadeceSatirlar || ((mamul && mamul.recete) || []).filter((r) => r && ambalajDegiskenSatirMi(r, (stok || []).find((x) => x.id === r.hammaddeUrunId)));
  satirlar.forEach((r) => {
    const urun = (stok || []).find((x) => x.id === r.hammaddeUrunId);
    if (!urun) return;
    const izinli = Array.isArray(r.ambalajSecenekleri) && r.ambalajSecenekleri.length > 0 ? r.ambalajSecenekleri : null;
    (urun.variants || []).forEach((v) => {
      if (!v || !v.renk || stokV2YerTutucuMu(v.renk)) return;
      if (izinli && !izinli.includes(v.renk)) return;
      const deger = v.renkId ? v.renkId : `__ad__${v.renk}`;
      if (gorulen.has(deger)) return;
      gorulen.add(deger);
      cikan.push({ deger, renkId: v.renkId || null, ad: v.renk });
    });
  });
  const adSayisi = {};
  cikan.forEach((x) => { adSayisi[x.ad] = (adSayisi[x.ad] || 0) + 1; });
  return cikan.map((x) => ({ ...x, etiket: !x.renkId ? `${x.ad} (kimliksiz)` : adSayisi[x.ad] > 1 ? `${x.ad} (kayıt ${x.renkId})` : x.ad }));
}
// Bir hammaddenin renk kayıtları (kimlikli seçici için; Modelhane satırı). Kutu seçicisiyle aynı kural: değer kimlik, aynı ad iki kayıtta
// kimliğiyle ayrılır, kimliksiz varyant "(kimliksiz)" işaretli. Renk kaydı yoksa boş liste (renksiz hammadde).
function hammaddeRenkKimlikSecenekleri(hammaddeId, stok) {
  return hammaddeId ? ambalajRenkKimlikSecenekleri(null, stok, [{ hammaddeUrunId: hammaddeId }]) : [];
}
// Seçici değerinden kalem / emir tercihi: "" → seçilmedi (null), Kutusuz → { kutusuz: true }, renk → { renk: ad, renkId } (kimliksizse yalnız ad).
function ambalajSecimdenTercih(deger, secenekler) {
  if (!deger) return null;
  if (deger === AMBALAJ_KUTUSUZ) return { kutusuz: true };
  const s = (secenekler || []).find((x) => x.deger === deger);
  if (!s) return null;
  return s.renkId ? { renk: s.ad, renkId: s.renkId } : { renk: s.ad };
}

// Bir reçete satırı ambalaj tercihinden etkileniyorsa yeni rengi, etkilenmiyorsa kendi rengini döner.
//
// Öncelik sırası: KALEM > SİPARİŞ > reçete.
// Kalem seviyesi asıl olandır: aynı siparişte farklı modeller farklı kutuya girebilir, hatta aynı
// modelin iki rengi farklı kutu isteyebilir. Sipariş seviyesi ise "bu siparişin tamamı şu kutuya"
// demek isteyenler için kısayol olarak kalır — kalem kendi tercihini belirtmediğinde devreye girer.
// KUTU SEÇİMİ (v1.744.104 — kullanıcı: "Kutu da denetlensin. Ancak kutu seçimi ambalajlama aşamasında yapılıyorsa kontrol o aşamada çalışsın;
// önceki üretim teslimlerini kutu henüz seçilmedi diye durdurmasın. Bilinçli 'kutusuz' seçim ile eksik kutu seçimi ayrı olsun").
// Tercih kalemde (`kalem.ambalaj`) ya da emirde (`siparis.ambalaj`): { renk } seçilmiş kutu rengi · { kutusuz: true } BİLİNÇLİ kutusuz ·
// yok = SEÇİLMEMİŞ. Seçilmemiş kutu, kutunun düştüğü adımın teslimine kadar seçilmeli (üretim kartı); sunucu (R16) o adımda KR099 ile durdurur,
// reçetedeki varsayılan rengi tahminle düşmez. Kutusuz emirde değişken ambalaj satırı ne tüketilir ne ihtiyaçta sayılır.
const AMBALAJ_KUTUSUZ = "__kutusuz__";
function ambalajTercihi(siparis, kalem) {
  if (kalem && kalem.ambalaj && (kalem.ambalaj.renk || kalem.ambalaj.kutusuz)) return kalem.ambalaj;
  return (siparis && siparis.ambalaj && (siparis.ambalaj.renk || siparis.ambalaj.kutusuz)) ? siparis.ambalaj : null;
}
function ambalajKutusuzSatirMi(receteSatiri, siparis, stok, kalem) {
  const t = ambalajTercihi(siparis, kalem);
  if (!t || !t.kutusuz || !receteSatiri) return false;
  return ambalajDegiskenSatirMi(receteSatiri, (stok || []).find((x) => x.id === receteSatiri.hammaddeUrunId));
}
// İŞ VERİLİRKEN OTOMATİK KUTU YAZILMAZ (v1.744.108 — kullanıcı: "'İşi Ver' sırasında otomatik doldurulan varsayılan kutu, kullanıcının bilinçli
// kutu seçimi sayılmamalı"). Emirde kutu seçimi (renk / kutusuz) yokken değişken ambalaj satırı iş verme listesine girmez: iş verme ekranında
// renk seçilmez, dokunulmayan hücre reçetedeki VARSAYILAN rengi "verilen" olarak yazıyordu ve sunucu R16 bunu seçim sayıyordu (KR099 aşılıyordu).
// Kutu, kutunun düştüğü adımda üretim kartından seçilir; seçimden sonra tüketim reçeteden (seçilen renkle) hesaplanır.
function isVermedeKutuAtlanirMi(receteSatiri, siparis, stok) {
  if (!receteSatiri || ambalajTercihi(siparis, null)) return false;
  return ambalajDegiskenSatirMi(receteSatiri, (stok || []).find((x) => x.id === receteSatiri.hammaddeUrunId));
}
// TESLİMDEN ÖNCE KUTU SEÇİMİ EKSİK Mİ (v1.744.108) — üretim kartı, atölye ve barkodlu atölye ekranı AYNI kapıdan geçer (teslim fonksiyonu
// 079'da da). Önceden yalnız üretim kartı "Teslim Al"ı kapatıyordu; atölye / barkod ekranı seçimsiz emirde reçetedeki varsayılan kutuyu
// gönderiyordu. Tamir işinde yalnız seçilen hammaddeler yeniden çıkar: kutu seçilmemişse kutu aranmaz (sunucu da öyle).
function teslimKutuSecimiEksik(siparis, proses, atama, stok) {
  const g = uretimKutuSecimiGerekli(siparis, uretimUrunu(siparis, stok), proses, stok);
  if (!g) return null;
  if (atama && atama.tamirMi && !g.hammaddeler.some((h) => (atama.tamirHammaddeler || []).includes(h.id))) return null;
  return g;
}
function teslimKutuEksikIletisi(siparis, proses, g) {
  return `Teslim kaydedilmedi — "${(siparis && (siparis.siparisNo || siparis.takipKodu)) || "?"}" üretiminde "${proses}" adımında kutu seçilmemiş (${g.hammaddeler.map((h) => h.ad).join(", ")}). Üretim kartında kutu rengini ya da "Kutusuz"u seçin.`;
}
// Üretim emrinin bu adımında kutu seçimi gerekli mi? Döner: null (gerekmez / seçilmiş) | { hammaddeler: [{ id, ad, renkler }] }.
// Yalnız BU adımın, emrin rengine uyan, "kullanılmaz" olmayan değişken ambalaj satırları sayılır — önceki adımlar etkilenmez.
function uretimKutuSecimiGerekli(siparis, urun, proses, stok) {
  if (!siparis || !urun || ambalajTercihi(siparis, null)) return null;
  const satirlar = (urun.recete || []).filter((r) => r && !r.kullanilmaz && (r.proses || "") === (proses || "")
    && receteSatiriMamulRenginde(r, urun.id, siparis.renk, siparis.renkId)
    && ambalajDegiskenSatirMi(r, (stok || []).find((x) => x.id === r.hammaddeUrunId)));
  if (!satirlar.length) return null;
  const hammaddeler = Array.from(new Set(satirlar.map((r) => r.hammaddeUrunId))).map((id) => {
    const h = (stok || []).find((x) => x.id === id);
    return { id, ad: (h && h.ad) || (satirlar.find((r) => r.hammaddeUrunId === id) || {}).hammaddeAd || "Kutu",
      renkler: Array.from(new Set(((h && h.variants) || []).map((v) => v.renk).filter((x) => x && !stokV2YerTutucuMu(x)))) };
  });
  // A3-R2: seçici KİMLİKLE (055 ambalajRenkKimlikSecenekleri) — yalnız bu adımın kutu satırlarının ürünleri.
  return { hammaddeler, secenekler: ambalajRenkKimlikSecenekleri(urun, stok, satirlar) };
}

function ambalajRengiUygula(receteSatiri, siparis, stok, kalem) {
  const tercih = (kalem && kalem.ambalaj && kalem.ambalaj.renk)
    ? kalem.ambalaj
    : (siparis && siparis.ambalaj);
  if (!tercih || !tercih.renk) return receteSatiri.renk;   // kutusuz ({ kutusuz: true }) renk değildir: satırı çağıran atlar (`ambalajKutusuzSatirMi`)
  // Normal akışta yalnızca RENK saklanır: reçetedeki ambalaj tipli satırların rengi değiştirilir.
  // Hangi kutu ürününün kullanıldığı zaten reçetede yazılıdır, kullanıcıya tekrar sordurmaya gerek yok.
  // `urunId` dallanması yalnızca GERİYE DÖNÜK UYUM içindir — bu alanın yazıldığı sürümde
  // oluşturulmuş sipariş kayıtları hâlâ doğru çalışsın diye korunuyor.
  if (tercih.urunId) return receteSatiri.hammaddeUrunId === tercih.urunId ? tercih.renk : receteSatiri.renk;
  const urun = (stok || []).find((x) => x.id === receteSatiri.hammaddeUrunId);
  return ambalajDegiskenSatirMi(receteSatiri, urun) ? tercih.renk : receteSatiri.renk;
}

// REÇETE SATIRI HANGİ MAMUL RENGİNİN / BEDENİNİN (v1.744.60 — kullanıcı: "reçete satırı seçimi renk/beden kimliğiyle yapılsın … 'Tüm
// Bedenler' kapsamı korunsun"). Üretim emri ve sipariş kalemi için satır seçimi ADLA yapılıyordu (`r.mamulRenk === emir.renk`): üründe
// aynı adlı iki renk kaydı (düz renk + model etiketi) varsa ya da adın yazımı farklıysa yanlış satır seçilebiliyordu. Artık KİMLİKLE:
//   satırın kimliği = satırda yazılı `mamulRenkId` / `mamulOlcuId` → yoksa adının MAMULÜN KENDİ varyantlarındaki tek kaydı
//   hedefin kimliği = emrin / kalemin sunucunun yazdığı kimliği (`renkId`, `olcuIdleri` / `olcuId`) → yoksa aynı yolla adından
// İki kimlik de biliniyorsa onlar karşılaştırılır; biri bilinmiyorsa (kimlikler okunamadı, stok v2 kapalı, yer tutucu) bugünkü ad
// karşılaştırması. Sunucu (Paket R sürüm 5) aynı uygunluğu tüketimde ayrıca doğrular (KR089). "Tüm Bedenler" bir kapsamdır: çağıran
// onu ayrıca ele alır, burada beden kaydı gibi çözülmez.
function receteMamulKimligi(tur, urunId, ad, yazili) {
  if (yazili) return yazili;
  if (!urunId || typeof stokV2Aktif !== "function" || !stokV2Aktif() || stokV2YerTutucuMu(ad) || typeof urunKimlikVaryantlari !== "function") return null;
  const idler = new Set((urunKimlikVaryantlari(urunId) || []).filter((v) => kimlikAdAnahtari(tur === "renk" ? v.renkAd : v.olcuAd) === kimlikAdAnahtari(ad)).map((v) => (tur === "renk" ? v.renkId : v.olcuId)).filter(Boolean));
  return idler.size === 1 ? [...idler][0] : null;
}
function receteSatiriMamulRenginde(r, urunId, renk, renkId) {
  const satir = receteMamulKimligi("renk", urunId, r.mamulRenk, r.mamulRenkId), hedef = receteMamulKimligi("renk", urunId, renk, renkId);
  return satir && hedef ? satir === hedef : r.mamulRenk === renk;
}
// Satırın geçerli olduğu beden ADI (hedefin beden adları içinden) ya da null. `olcuIdleri`: { beden adı: ölçü kimliği } (emirde sunucu yazar).
function receteSatiriBedenAdi(r, urunId, bedenAdlari, olcuIdleri) {
  const satir = receteMamulKimligi("olcu", urunId, r.mamulBeden, r.mamulOlcuId);
  let adla = null;
  for (const ad of bedenAdlari || []) {
    const hedef = receteMamulKimligi("olcu", urunId, ad, (olcuIdleri || {})[ad]);
    if (satir && hedef) { if (satir === hedef) return ad; } else if (ad === r.mamulBeden && adla === null) adla = ad;
  }
  return adla;
}

// TÜKETİM HAREKETİNİN REÇETE BAĞI (v1.744.57): reçeteden düşen hareket hangi ürünün reçetesindeki hangi satırdan geldiğini taşır. Sunucu
// (Paket R) hedef varyantı O SATIRDAN çözer ve gönderilen renk / ölçüyü reçeteyle karşılaştırır: reçete bu arada değişmişse (bayat) ya da
// yük başka varyantı gösteriyorsa teslim bütünüyle reddedilir. `ambalajRengi`: renk reçeteden değil siparişteki kutu tercihinden geldi
// (`ambalajRengiUygula`) — sunucu o satırda rengi yükten alır. Kimliği olmayan (çok eski) reçete satırında bağ YOK: bugünkü adlı yol.
function receteTuketimBagi(mamul, receteSatiri, etkinRenk) {
  if (!mamul || !mamul.id || !receteSatiri || !receteSatiri.id) return {};
  // GÖRÜLEN REÇETE (v1.744.58): hesabın dayandığı birim miktar ve proses de gider. Açık üretim emri reçeteyi dondurmaz — tüketim teslim
  // anındaki GÜNCEL reçeteyle yapılır; sunucudaki satır bu arada değiştiyse (başka cihaz) eski miktarla tüketim reddedilir (KR087).
  return { receteUrunId: mamul.id, receteSatirId: receteSatiri.id, receteMiktar: Number(receteSatiri.miktar) || 0, receteProses: receteSatiri.proses || "",
    ...((etkinRenk || "") !== (receteSatiri.renk || "") ? { ambalajRengi: true } : {}) };
}

// REÇETE DÜZENLEMESİNDE SATIR KİMLİĞİ KORUNUR (v1.744.58 — kullanıcı: "Reçete satırı düzenlemesinde mevcut satır kimliğini koru; yalnız
// gerçek kopyada yeni kimlik üret. Böylece miktar değişikliği yeni satır sayılmasın ve açık teslim formunun bağı gereksiz yere kopmasın").
// Ekran bir satırı düzenlerken eskisini silip yenisini kimliksiz ekliyordu (`receteGrubuGuncelle`): her düzenleme yeni satır kimliği
// üretiyor, miktar değişikliği bile sunucuda "yeni satır" sayılıyor, tüketim bağı kopuyordu. Burada kimliksiz her yeni satır, AYNI
// çağrıda silinen satırlardan birinin YERİNE geçiyorsa onun kimliğini alır. Eşleme (her eski kimlik bir kez): aynı mamul rengi + mamul
// bedeni + hammadde + hammadde ölçüsü → aynı mamul rengi + mamul bedeni + hammadde → aynı mamul rengi + mamul bedeni (hammadde değişimi)
// → silinen ve eklenen sayısı eşitse sırayla. Karşılığı olmayan yeni satır (gerçek kopya / yeni ekleme) yeni kimlik alır. Kimliğiyle
// gelen satır aynen. Saf: `kimlikUret` sınamada sabitlenebilir.
function receteSatirKimlikleriniKoru(eskiRecete, silinecekIdler, yeniSatirlar, kimlikUret) {
  const uret = kimlikUret || (() => uid("recete"));
  const sil = new Set(silinecekIdler || []);
  const eskiler = (eskiRecete || []).filter((r) => r && r.id && sil.has(r.id));
  const kullanilan = new Set((yeniSatirlar || []).map((s) => s && s.id).filter(Boolean));
  const a = (x) => String(x == null ? "" : x);
  const kurallar = [
    (o, s) => a(o.mamulRenk) === a(s.mamulRenk) && a(o.mamulBeden) === a(s.mamulBeden) && o.hammaddeUrunId === s.hammaddeUrunId && a(o.beden) === a(s.beden),
    (o, s) => a(o.mamulRenk) === a(s.mamulRenk) && a(o.mamulBeden) === a(s.mamulBeden) && o.hammaddeUrunId === s.hammaddeUrunId,
    (o, s) => a(o.mamulRenk) === a(s.mamulRenk) && a(o.mamulBeden) === a(s.mamulBeden),
  ];
  const sonuc = (yeniSatirlar || []).map((s) => (s && s.id ? s : null));
  kurallar.forEach((uyar) => {
    (yeniSatirlar || []).forEach((s, i) => {
      if (sonuc[i] || !s) return;
      const o = eskiler.find((e) => !kullanilan.has(e.id) && uyar(e, s));
      if (o) { kullanilan.add(o.id); sonuc[i] = { ...s, id: o.id }; }
    });
  });
  const bos = eskiler.filter((e) => !kullanilan.has(e.id));
  const kalan = sonuc.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
  if (kalan.length && eskiler.length === (yeniSatirlar || []).length && bos.length === kalan.length) kalan.forEach((i, n) => { sonuc[i] = { ...yeniSatirlar[i], id: bos[n].id }; });
  return sonuc.map((x, i) => x || { ...yeniSatirlar[i], id: uret() });
}


// ================= REÇETE GERÇEKLEŞMESİ =================
//
// Kullanıcı (6 Eylül): "Bununla hem reçete kontrolü yaparız, gerçek maliyet yakalanıyor mu diye.
// Hammadde birim adedi reçeteye NOT olarak yansısın — deri 30 desi planlandı ama 31 desiden
// çıkıyor gibi."
//
// Reçete bir TAHMİNDİR. Gerçekte ne harcandığı ancak iş bitince belli olur: prosese verilen
// hammaddeden artan geri gelir (7z-18) ve aradaki fark GERÇEK tüketimdir.
//
//     gerçek birim tüketim = (verilen − iade) / teslim alınan adet
//
// TEK ÖLÇÜMDEN KARAR VERİLMEZ. Bir üretimde deri kötü çıkmış olabilir, kesici acemi olabilir,
// parti farklı gelmiş olabilir. Bu yüzden tek tek kayıt tutulmuyor; ÖZET biriktiriliyor:
// kaç ölçüm yapıldı ve toplam ne kadar tüketildi. Ortalama ikisinden çıkıyor.
//
// Özet tutmanın ikinci sebebi yer: her üretimin her hammaddesi için ayrı satır, ürün kaydını
// (ve dolayısıyla `urunler` tablosunu) sürekli şişirirdi.

// En az bu kadar ölçüm olmadan öneri yapılmaz.
//
// 3, "tesadüf değil" demek için yeterli en küçük sayı: iki ölçüm birbirini doğrulayabilir ama
// üçüncüsü olmadan hangisinin sapma olduğu bilinemez. Daha yükseği (5-10) daha güvenli olurdu
// ama atölyede bir modelden yılda birkaç üretim geçiyor; öneri hiç görünmezdi.
const RECETE_OLCUM_ESIGI = 3;

// Bu orandan küçük farklar için öneri yapılmaz.
//
// %5: kesim payı, tartı hassasiyeti ve yuvarlama zaten bu mertebede oynuyor. Daha düşük bir eşik
// gerçek bir sapmayı değil, ölçüm gürültüsünü bildirirdi.
const RECETE_FARK_ESIGI = 0.05;

function receteGerceklesmeAnahtari(hammaddeUrunId, renk, beden) {
  return `${hammaddeUrunId}|${renk || ""}|${beden || ""}`;
}

// Bir teslim almadan çıkan ölçümleri mevcut özete ekler.
//
// `olcumler`: [{ hammaddeUrunId, renk, beden, planlanan, gerceklesen }] — ADET BAŞINA değerler.
// Dönen: yeni özet nesnesi. Girdi nesnesi DEĞİŞTİRİLMEZ.
function receteGerceklesmeEkle(mevcut, olcumler) {
  const ozet = { ...(mevcut || {}) };
  (olcumler || []).forEach((o) => {
    if (!o || !o.hammaddeUrunId) return;
    // Sıfır ya da negatif tüketim ölçüm sayılmaz: veri girilmemiş demektir, ortalamayı bozar.
    if (!(o.gerceklesen > 0)) return;
    const anahtar = receteGerceklesmeAnahtari(o.hammaddeUrunId, o.renk, o.beden);
    const eski = ozet[anahtar] || { olcum: 0, toplam: 0, planlanan: o.planlanan || 0 };
    ozet[anahtar] = {
      olcum: eski.olcum + 1,
      toplam: Math.round((eski.toplam + o.gerceklesen) * 10000) / 10000,
      // Planlanan HER SEFERİNDE güncelleniyor: reçete değiştirilmişse karşılaştırma yeni
      // değere göre yapılmalı, yoksa kullanıcı çoktan düzelttiği bir farkı görmeye devam eder.
      planlanan: o.planlanan || eski.planlanan || 0,
      sonTarih: o.tarih || eski.sonTarih || null,
      // FARKLI ÜRETİMLER (21 Eylül): reçeteden sapan her ölçüm üretim numarasıyla saklanıyor
      // (son 30). Reçeteyle tutan ölçüm listeye girmiyor — kullanıcı: "üretimde fark yoksa
      // göstermesine gerek yok, fark olan üretimde üretim no, stok ve fark miktarı yeterli".
      sapmalar: (() => {
        const onceki = eski.sapmalar || [];
        const plan = o.planlanan || eski.planlanan || 0;
        const farkVar = plan > 0 && Math.abs(o.gerceklesen - plan) / plan >= 0.005;
        if (!farkVar) return onceki;
        return [{ uretimNo: o.uretimNo || "?", tarih: o.tarih || null, birimFark: Math.round((o.gerceklesen - plan) * 10000) / 10000,
          toplamFark: o.toplamFark != null ? o.toplamFark : null }, ...onceki].slice(0, 30);
      })(),
      // ÖLÇÜM BAŞINA KAYIT (v1.592.0 — kullanıcı: "üretimler silindi, eski üretimdeki farkları hesapladı; gerçekleşen
      // üretimden alsın, silinenleri almasın"). Toplam/olcum sayacı silinen üretimi geri çıkaramıyordu; artık her ölçüm
      // üretim numarasıyla duruyor (son 60), özet var olan üretimlere göre yeniden kurulur (`receteGerceklesmeCanli`).
      olcumler: [{ uretimNo: o.uretimNo || null, tarih: o.tarih || null, gerceklesen: o.gerceklesen, planlanan: o.planlanan || 0,
        toplamFark: o.toplamFark != null ? o.toplamFark : null }, ...(eski.olcumler || [])].slice(0, 60),
    };
  });
  return ozet;
}

// CANLI ÖZET (v1.592.0): yalnız VAR OLAN üretimlerin ölçümleri. `uretimNolari`: mamulün bugünkü üretim kayıtlarının
// numaraları (Set). Ölçüm başına kaydı olan anahtarlar ondan yeniden kurulur; eski toplu kayıt (ölçüm listesi yok) ancak
// mamulün hâlâ en az bir üretimi varsa gösterilir — hangi üretimden geldiği bilinmediği için silinenle ayrıştırılamaz.
// Giriş nesnesi değiştirilmez.
function receteGerceklesmeCanli(ozet, uretimNolari) {
  const sonuc = {};
  const kume = uretimNolari instanceof Set ? uretimNolari : new Set(uretimNolari || []);
  Object.entries(ozet || {}).forEach(([anahtar, kayit]) => {
    if (!kayit) return;
    if (Array.isArray(kayit.olcumler)) {
      const canli = kayit.olcumler.filter((o) => o && o.gerceklesen > 0 && (!o.uretimNo || kume.has(String(o.uretimNo))));
      if (!canli.length) return;
      const plan = canli[0].planlanan || kayit.planlanan || 0;
      sonuc[anahtar] = {
        olcum: canli.length,
        toplam: Math.round(canli.reduce((t, o) => t + o.gerceklesen, 0) * 10000) / 10000,
        planlanan: plan,
        sonTarih: canli[0].tarih || kayit.sonTarih || null,
        sapmalar: canli.filter((o) => plan > 0 && Math.abs(o.gerceklesen - plan) / plan >= 0.005)
          .map((o) => ({ uretimNo: o.uretimNo || "?", tarih: o.tarih, birimFark: Math.round((o.gerceklesen - plan) * 10000) / 10000, toplamFark: o.toplamFark })),
        olcumler: canli,
      };
      return;
    }
    if (kume.size === 0) return;   // eski toplu kayıt, mamulün üretimi kalmamış → gösterme
    const sapmalar = (kayit.sapmalar || []).filter((sp) => !sp.uretimNo || sp.uretimNo === "?" || kume.has(String(sp.uretimNo)));
    sonuc[anahtar] = { ...kayit, sapmalar };
  });
  return sonuc;
}

// Silinen üretimin ölçümleri mamulden düşer (v1.592.0, 076 uretimSil). Değişiklik yoksa aynı nesne döner.
function receteGerceklesmeUretimSil(ozet, uretimNo) {
  if (!ozet || !uretimNo) return ozet;
  let degisti = false;
  const sonuc = {};
  Object.entries(ozet).forEach(([anahtar, kayit]) => {
    if (!kayit) return;
    const olcumler = Array.isArray(kayit.olcumler) ? kayit.olcumler.filter((o) => String(o.uretimNo) !== String(uretimNo)) : null;
    const sapmalar = (kayit.sapmalar || []).filter((sp) => String(sp.uretimNo) !== String(uretimNo));
    if ((olcumler && olcumler.length !== kayit.olcumler.length) || sapmalar.length !== (kayit.sapmalar || []).length) degisti = true;
    if (olcumler) {
      if (!olcumler.length) return;   // bu hammaddenin bütün ölçümleri o üretimdendi
      sonuc[anahtar] = { ...kayit, olcumler, sapmalar, olcum: olcumler.length,
        toplam: Math.round(olcumler.reduce((t, o) => t + (o.gerceklesen || 0), 0) * 10000) / 10000 };
    } else {
      sonuc[anahtar] = { ...kayit, sapmalar };
    }
  });
  return degisti ? sonuc : ozet;
}

// Bir hammadde için okunabilir durum döner; gösterilecek bir şey yoksa null.
function receteGerceklesmeDurumu(ozet, hammaddeUrunId, renk, beden) {
  const kayit = (ozet || {})[receteGerceklesmeAnahtari(hammaddeUrunId, renk, beden)];
  if (!kayit || !(kayit.olcum > 0)) return null;
  const ortalama = Math.round((kayit.toplam / kayit.olcum) * 10000) / 10000;
  const planlanan = kayit.planlanan || 0;
  const fark = planlanan > 0 ? (ortalama - planlanan) / planlanan : 0;
  return {
    olcum: kayit.olcum,
    ortalama,
    planlanan,
    fark,
    // ÖNERİ İKİ ŞARTA BAĞLI: yeterli ölçüm VE anlamlı fark. Biri eksikse rakamlar yine
    // gösteriliyor (bilgi saklanmıyor) ama "reçeteni değiştir" denmiyor.
    oneriVar: kayit.olcum >= RECETE_OLCUM_ESIGI && Math.abs(fark) >= RECETE_FARK_ESIGI && planlanan > 0,
    sonTarih: kayit.sonTarih || null,
    sapmalar: kayit.sapmalar || [],
  };
}

// EKSİ STOĞUN SEBEBİNİ TAHMİN EDER.
//
// Kullanıcı (7 Eylül), "eksi stoklar giriş fişi eksikliğinden mi, reçete fazla düştüğü için mi
// oluşuyor?" sorusuna: "İKİSİ DE OLABİLİR."
//
// İkisi de olabiliyorsa hangisi olduğunu VERİDEN çıkarmak gerekiyor — ve elimizde tam bunu
// ayırt eden veri var: reçete gerçekleşmesi (7z-29). Mantık şu:
//
//   Reçete FAZLA düşüyorsa (ölçülen < planlanan), her üretimde stoktan gereğinden çok düşülüyor
//   demektir. Eksi stok kendiliğinden birikir; giriş fişi eksik olmasa bile.
//
//   Tüketim reçeteyle UYUMLUYSA, düşülen miktar doğru demektir. O hâlde eksi, malzemenin
//   girişinin hiç yapılmamış olmasından geliyordur.
//
//   Hiç ölçüm yoksa bir şey söylenemez — ve SÖYLENMEZ. Uydurma bir teşhis, yanlış yeri
//   düzelttirir: reçeteyle uğraşırken asıl sorun kesilmemiş alış fişiyse eksi birikmeye devam eder.
//
// Reçete gerçekleşmesi MAMUL üzerinde tutuluyor, eksi stok ise HAMMADDE'de. Bu yüzden o hammaddeyi
// kullanan bütün mamullerin ölçümlerine bakılıyor.
function eksiStokSebebi(stok, hammaddeUrunId, renk, beden) {
  const supheliler = [];
  let olcumBulundu = false;

  (stok || []).forEach((urun) => {
    const durum = receteGerceklesmeDurumu(urun.receteGerceklesme, hammaddeUrunId, renk, beden);
    if (!durum) return;
    olcumBulundu = true;
    // YALNIZ "REÇETE FAZLA DÜŞÜYOR" yönü ilgilendiriyor: ölçülen planlanandan AZ.
    // Tersi (ölçülen fazla) eksi stoğu açıklamaz — o durumda reçete zaten az düşüyor demektir.
    if (durum.oneriVar && durum.ortalama < durum.planlanan) {
      supheliler.push({
        urunId: urun.id,
        urunAd: urun.ad,
        planlanan: durum.planlanan,
        olculen: durum.ortalama,
        olcum: durum.olcum,
      });
    }
  });

  if (supheliler.length > 0) return { tur: "recete", supheliler };
  if (olcumBulundu) return { tur: "giris" };
  return { tur: "bilinmiyor" };
}

// ================= REÇETE ŞABLONLARI =================
//
// Kullanıcı (21 Eylül): "Modelhane ve reçete için reçete şablonu olsun: ayakkabı için olmazsa
// olmaz veya standart kullanılan malzemeleri eklediğimiz. Örnek: reçetede yapıştırıcı, taban
// silme, fort bombe gibi malzemelerin standart kullanıldığı alan; şablondan reçeteye ekle veya
// şablondan reçete oluştur."
//
// Şablon RENKTEN BAĞIMSIZ: standart malzemeler (yapıştırıcı T-28, silme suyu, fort bombe 1 mm)
// her mamul renginde aynıdır. Şablon satırı = { hammaddeUrunId, hammaddeAd, renk, beden (boy),
// miktar, birim, proses }. Tanımlarda `receteSablonlari: [{ id, ad, satirlar }]`.

// RENK POZİSYONU (v1.558.0 — kullanıcı: "Şablondan ekleme doğru çalışmıyor", 27080 D'den kurulan şablon 27081 D'ye
// uygulanınca dört mamul renginin HEPSİNDE deri "Kahve Süet" geldi). Şablon hammadde rengini harfiyen saklıyordu;
// oysa "mamul Kahve Süet → deri Kahve Süet" satırı rengi MAMUL RENGİNDEN alıyor. Artık şablon satırı bu bağı
// `pozisyon` olarak saklar: hammadde rengi mamul rengiyle aynıysa 1; model rengi (kombinasyon) etiketinde
// "1004 - Kırmızı/Bej" k'ıncı bileşenle aynıysa k; satır zaten "N. Renk" açıklamalıysa N. Uygulanırken her mamul
// rengi kendi rengini alır (`kombinasyonRengiCoz`). Mamul rengiyle bağı olmayan (Nikel, Standart) sabit kalır.
function sablonPozisyonu(r) {
  const m = String((r && r.aciklama) || "").match(/^(\d+)\. Renk$/);
  if (m) return Number(m[1]);
  const mr = String((r && r.mamulRenk) || "");
  if (!r || !r.renk || !mr) return null;
  if (kombinasyonEtiketiFormatindaMi(mr)) {
    const k = mr.match(/^.+? - (.+)$/);
    const parcalar = k ? k[1].split("/").map((x) => x.trim()) : [];
    const i = parcalar.findIndex((p) => kodEsit(p, r.renk));
    return i >= 0 ? i + 1 : null;
  }
  return kodEsit(r.renk, mr) ? 1 : null;
}
function sablonHedefRengi(sa, mamulRenk) {
  if (!sa.pozisyon) return sa.renk || "Standart";
  if (kombinasyonEtiketiFormatindaMi(mamulRenk)) return kombinasyonRengiCoz(mamulRenk, sa.pozisyon) || sa.renk || "Standart";
  return sa.pozisyon === 1 ? mamulRenk : (sa.renk || "Standart");
}

// Şablonu ürüne uygula: ürünün HER mamul rengi için bir satır ("Tüm Bedenler"). Aynı mamul
// renginde aynı hammadde+renk+boy+proses zaten varsa eklenmez — şablonu iki kez uygulamak
// reçeteyi ikiye katlamasın. Pozisyonlu satırın rengi hedef mamul renginden çözülür.
// İŞÇİLİK (v1.558.0): şablon işçilik ücretlerini ve ara prosesleri de taşır; hedefte BOŞ olanlar doldurulur,
// dolu olan EZİLMEZ. Döner: { eklenecekler, atlanan, ekAlanlar, iscilikSayisi, bedenEksikler, bosEslesmeler, gecmisSayisi, bedenGecmisSayisi }.
// RENK EŞLEŞTİRME — normal "Reçeteye Ekle" ile AYNI sistem (v1.561.0, kullanıcı: "renk eşleştirmeleri aynı
// sistemde getir, hatırla ve bilmediğini boş getir; renkli belirt, kullanıcı gözden kaçırmasın"). Eskiden şablon
// satırının rengi (kaynak modelin rengi, ör. Taban "Kahve") hedefin BÜTÜN renklerine aynen yazılıyordu.
// Sıra: (1) hammaddede mamul (pozisyon) rengiyle AYNI ADLI renk; (2) geçmiş reçetelerde bu mamul rengine
// verilmiş karar (`gecmisRenkOnerisi` — işaretlenir: `renkGecmisten`); (3) renksiz / tek renkli / "Standart"
// rengi olan hammaddede o renk (sabit); (4) BİLİNMİYOR → "" (satır açılmaz, matriste turuncu "eşleştir…").
// `ctx.tumUrunler` verilmezse (eski çağrı) şablonun rengi aynen — `sablonHedefRengi`.
function sablonRengiCoz(sa, mr, ctx, gecmisHarita) {
  if (!ctx || !ctx.tumUrunler) return { renk: sablonHedefRengi(sa, mr), gecmis: false };
  // Stok kartı bulunamayan hammadde (v1.566.0): kaynak rengi körlemesine kopyalanmaz; renk seçenekleri reçetelerde
  // kullanılmış renklerden kurulur ve aynı ad / geçmiş kuralı işler — bilinmeyen BOŞ kalır.
  const h = ctx.tumUrunler.find((u) => u.id === sa.hammaddeUrunId)
    || { id: sa.hammaddeUrunId, variants: hammaddeRenkSecenekleri(sa.hammaddeUrunId, ctx.tumUrunler).map((renk) => ({ renk, beden: "" })), kartYok: true };
  if (!h.kartYok && urunRenksizMi(h)) return { renk: sa.renk || "Standart", gecmis: false };
  const kombi = kombinasyonEtiketiFormatindaMi(mr);
  const pozisyonRengi = kombi ? (kombinasyonRengiCoz(mr, sa.pozisyon || 1) || mr) : mr;
  return hammaddeOtomatikRengi(h, pozisyonRengi, gecmisHarita, sa.proses);
}

// HAMMADDE RENGİNİ KENDİLİĞİNDEN SEÇ — "Reçeteye Ekle" (160), yeni mamul rengi / eksik eşleşme / şablon / stok değişimi (055) AYNI kural.
// Sıra: (1) mamul (pozisyon) rengiyle AYNI ADLI hammadde rengi; (2) geçmiş reçete kararı (kırmızı, `gecmis: true`); (3) "Standart" yalnız
// RENKSİZ hammaddede; (4) tek seçenek; (5) bilinmiyor → "" (matriste turuncu "eşleştir…" + EKSİK, toast'ta "eşleştirin").
// RENKLİ HAMMADDEDE KENDİLİĞİNDEN RENKSİZ YOK (v1.744.100 — kullanıcı, 2 Aralık: "beyaz yeni renk ekledim otomatik renksiz ile eşleşti …
// otomatik renksiz ile eşleşmemeli, uyarı verip boş kalmalı; yeni hammadde eklediğimdeki gibi olmalı"). DENEME HAMMADDE'nin Bej'in
// yanında renksiz ("Standart") varyantı da var; kural (3) bilinmeyen her mamul rengini renksize bağlıyordu, geçmiş de başka ürünlerdeki
// "Beyaz → Standart" (Jut gibi renksiz malzeme) kararını buraya taşıyabiliyordu. Hammaddede en az bir GERÇEK renk varsa yer tutucu
// (Standart / boş) yalnız AYNI AD kuralıyla ya da kullanıcının elle seçimiyle gelir; geçmiş ve "Standart" kuralı onu önermez. Tek seçenek
// kuralı da hammadde gerçekten tek seçenekliyse işler: "Bej + renksiz" iki seçenektir, Beyaz'ı Bej'e bağlamak da tahmin olurdu.
// Renksiz hammadde (yalnız Standart/boş — Takviye Bezi, Jut) değişmedi: çağıranlar onu önce `urunRenksizMi` ile ayırır.
function hammaddeOtomatikRengi(h, pozisyonRengi, gecmisHarita, proses) {
  const nrm = (x) => String(x || "").trim().toLocaleLowerCase("tr-TR");
  const hRenkler = Array.from(new Set(((h && h.variants) || []).map((v) => v.renk).filter(Boolean)));
  const gercek = hRenkler.filter((a) => !stokV2YerTutucuMu(a));
  const renkli = gercek.length > 0;
  const yerTutucuVar = ((h && h.variants) || []).some((v) => stokV2YerTutucuMu(v.renk));
  const isim = hRenkler.find((a) => nrm(a) === nrm(pozisyonRengi));
  if (isim) return { renk: isim, gecmis: false };
  const gecmis = gecmisRenkOnerisi(gecmisHarita, pozisyonRengi, h && h.id, renkli ? gercek : hRenkler, proses);
  if (gecmis) return { renk: gecmis, gecmis: true };
  if (!renkli) {
    const standart = hRenkler.find((a) => nrm(a) === "standart");
    if (standart) return { renk: standart, gecmis: false };
  }
  if (renkli ? (gercek.length === 1 && !yerTutucuVar) : hRenkler.length === 1) return { renk: (renkli ? gercek : hRenkler)[0], gecmis: false };
  return { renk: "", gecmis: false };
}

// Şablon satırının reçetedeki açıklaması (v1.744.304). "N. Renk" kuralın parçasıdır (pozisyon ≥ 2 yalnız o bileşeni olan renge
// uygulanır — istemci `recetePozisyonRengeUygulanirMi`, sunucu KR098); pozisyon 1 her renge uygulandığı için kullanım adı ("Yüz",
// "Astar") onun yerine yazılabilir — kural aynı, kartlar ayırt edilir. Açıklamasız eski şablon kaydı: "1. Renk" / "şablon: ad" (eski davranış).
function sablonSatirAciklamasi(sa, sablon) {
  if (sa.pozisyon && sa.pozisyon > 1) return `${sa.pozisyon}. Renk`;
  if (sa.aciklama) return sa.aciklama;
  return sa.pozisyon ? `${sa.pozisyon}. Renk` : `şablon: ${(sablon && sablon.ad) || ""}`;
}

function sablonuUruneUygula(sablon, product, ctx) {
  const gecmisHarita = ctx && ctx.tumUrunler ? gecmisRenkEslesmeleri(ctx.tumUrunler) : null;
  const bedenHarita = ctx && ctx.tumUrunler ? gecmisBedenEslesmeleri(ctx.tumUrunler) : null;
  let bedenGecmisSayisi = 0;
  const bosEslesmeler = [];
  let gecmisSayisi = 0;
  const renkler = Array.from(new Set((product.variants || []).map((v) => v.renk)));
  const mevcut = product.recete || [];
  // HER ŞABLON SATIRINA AYRI eklemeId (v1.559.0). Reçete görünümü eklemeId'ye göre kart açar (145); tek kimlik
  // 13 hammaddeyi tek "Deri" kartına sıkıştırıyordu, öbürleri görünmüyordu. Kimlik mamul renkleri arasında
  // ORTAK — aynı hammaddenin tüm renk satırları tek kartta. "sablon-" öneki geri almada kullanılıyor (160).
  const eklemeIdleri = (sablon.satirlar || []).map(() => uid("sablon"));
  const eklemeTarihi = new Date().toISOString();
  const eklenecekler = [];
  let atlanan = 0;
  // Hedefte zaten olan satır BİREBİR sayılır (v1.744.304, `receteBirebirEslestirici`): hedefte 1 Toka varken şablondaki üç ayrı Toka'nın
  // üçü de atlanıyordu. Renge bakılmaz (v1.561.0 kuralı aynen); boy ve mamul bedeni (verildiyse) bakılır.
  const zatenVar = receteBirebirEslestirici(mevcut, (m, r) => m.mamulRenk === r.mamulRenk && m.hammaddeUrunId === r.hammaddeUrunId
    && (r.mamulBeden == null || m.mamulBeden === r.mamulBeden) && (m.beden || "Standart") === r.beden && (m.proses || "") === (r.proses || ""));
  const temsilEdilen = new Set();   // en az bir renkte satırı olan (eklenen ya da zaten var) şablon satırları
  // BEDENE GÖRE DEĞİŞEN MALZEME (v1.560.0): `sa.bedenler = { mamulBedeni: { beden, miktar } }` taşıyan şablon satırı
  // hedefin HER mamul bedenine ayrı satır açar. `bedenAyni` (taban/fusbet: hammadde no = mamul no) kaynakta
  // olmayan bedene de uyar; haritalı satırda karşılığı olmayan beden atlanır ve ADI döner (sessiz eksik olmasın).
  const bedenEksikler = new Set();
  renkler.forEach((mr) => {
    const mamulBedenleri = bedenSirala(Array.from(new Set((product.variants || []).filter((v) => v.renk === mr).map((v) => v.beden).filter(Boolean))));
    (sablon.satirlar || []).forEach((sa, i) => {
      const eklemeId = eklemeIdleri[i];
      const cozum = sablonRengiCoz(sa, mr, ctx, gecmisHarita);
      const renk = cozum.renk;
      if (!renk) {
        // Kullanıcı boş eşleşmeyi sonradan doldurduysa (satır var) yeniden uygulamada "boş" sayılmaz.
        if (mevcut.some((r) => r.mamulRenk === mr && r.hammaddeUrunId === sa.hammaddeUrunId && (r.proses || "") === (sa.proses || ""))) { atlanan += 1; temsilEdilen.add(i); return; }
        bosEslesmeler.push({ hammaddeAd: sa.hammaddeAd || "?", mamulRenk: mr });
        return;
      }
      const ortak = {
        hammaddeUrunId: sa.hammaddeUrunId, hammaddeAd: sa.hammaddeAd, renk, birim: sa.birim || "", proses: sa.proses || "",
        // Kullanım adı (v1.744.304): şablonda açıklama varsa ("Yüz" / "Astar") o; eski şablon kaydında yok → "şablon: ad" (eski davranış).
        aciklama: sablonSatirAciklamasi(sa, sablon), eklemeId, eklemeTarihi, ambalajDegisken: false,
        ...(cozum.gecmis ? { renkGecmisten: true } : {}),
      };
      // Tekrar kontrolü RENGE BAKMAZ (v1.561.0): kullanıcı geçmişten gelen rengi değiştirdikten sonra şablon yeniden
      // uygulanınca aynı malzeme eski renkle ikinci kez eklenmesin.
      const ayniVarMi = (mb, hb, miktar) => {
        temsilEdilen.add(i);
        return zatenVar({ mamulRenk: mr, hammaddeUrunId: sa.hammaddeUrunId, mamulBeden: mb, beden: hb, proses: sa.proses || "", miktar, aciklama: ortak.aciklama });
      };
      if (sa.bedenler) {
        if (mamulBedenleri.length === 0) { bedenEksikler.add(sa.hammaddeAd || "?"); return; }
        mamulBedenleri.forEach((mb) => {
          const e = sa.bedenler[mb];
          // Kısmi malzeme (kaynakta yalnız bazı bedenlerde) karşılıksız bedende BİLEREK yok — uyarı gürültü olur.
          if (!e && sa.kismi) return;
          let hb = e ? e.beden : (sa.bedenAyni ? mb : null);
          // KARŞILIKSIZ BEDEN (v1.570.0): eskiden satır hiç açılmıyor, yalnız toast söylüyordu. Renkteki sıra: geçmiş
          // reçetelerde bu hammaddeye bu bedenle verilmiş boy (kırmızı, `bedenGecmisten`); o da yoksa satır açılmaz,
          // beden eşleşme şeridinde turuncu "eşleştir…" kutusu çıkar (ve `bedenEksikler`de adı geçer).
          let bedenGecmis = false;
          if (!hb) { const g = gecmisBedenOnerisi(bedenHarita, sa.hammaddeUrunId, mb); if (g) { hb = g; bedenGecmis = true; } }
          // Miktar bedene göre değişiyorsa (sa.miktar yok) karşılıksız bedene EN YAKIN bedenin miktarı — eskiden
          // boy = numara olan tabanda bile miktar bulunamayınca beden düşüyordu.
          let miktar = e ? e.miktar : sa.miktar;
          if (miktar == null && !e) { const yb = enYakinBeden(Object.keys(sa.bedenler), mb); miktar = yb ? sa.bedenler[yb].miktar : null; }
          if (!hb || miktar == null) { bedenEksikler.add(`${sa.hammaddeAd || "?"} (${mb})`); return; }
          if (ayniVarMi(mb, hb, miktar)) { atlanan += 1; return; }
          if (bedenGecmis) bedenGecmisSayisi += 1;
          eklenecekler.push({ mamulRenk: mr, mamulBeden: mb, beden: hb, miktar: parseFloat(miktar) || 0, ...ortak, ...(bedenGecmis ? { bedenGecmisten: true } : {}) });
        });
        return;
      }
      if (ayniVarMi(null, sa.beden || "Standart", sa.miktar)) { atlanan += 1; return; }
      eklenecekler.push({ mamulRenk: mr, mamulBeden: "Tüm Bedenler", beden: sa.beden || "Standart", miktar: parseFloat(sa.miktar) || 0, ...ortak });
    });
  });
  const ekAlanlar = {};
  let iscilikSayisi = 0;
  const isc = sablon.iscilik || {};
  // 7a (955): işçilik ÜCRETLERİ yalnız ücret · görme + tanımlama yetkili oturumda ve hedefin ücreti görünürken kopyalanır. Gizliyse hedefin
  // mevcut ücretleri bilinmez (boş sanılıp ezilirdi); yetkisizde sunucu ürün yazmasının tamamını 42501 ile reddederdi (reçete de yazılmazdı).
  const ucretKopyala = !urunUcretGizliMi(product) && oturumUcretYazabilirMi();
  const pu = { ...(product.prosesUcretleri || {}) };
  if (ucretKopyala) Object.entries(isc.prosesUcretleri || {}).forEach(([p, u]) => { if (u > 0 && !(pu[p] > 0)) { pu[p] = u; iscilikSayisi++; } });
  if (iscilikSayisi) ekAlanlar.prosesUcretleri = pu;
  const ape = { ...(product.araProsesEklentileri || {}) };
  let apeSayisi = 0;
  Object.entries(isc.araProsesEklentileri || {}).forEach(([asil, v]) => { if (ape[asil] == null || (Array.isArray(ape[asil]) && ape[asil].length === 0)) { ape[asil] = v; apeSayisi++; } });
  if (apeSayisi) ekAlanlar.araProsesEklentileri = ape;
  const apu = { ...(product.araProsesUcretleri || {}) };
  let apuSayisi = 0;
  if (ucretKopyala) Object.entries(isc.araProsesUcretleri || {}).forEach(([id, u]) => { if (apu[id] == null) { apu[id] = u; apuSayisi++; } });
  if (apuSayisi) ekAlanlar.araProsesUcretleri = apu;
  // Hammaddesiz prosesler (v1.744.304) ve hiçbir renkte eşleşmeyen şablon satırları (bekleyen listesi; bkz. `receteEslesmeBekleyenleri`).
  const ekp = receteEkProsesBirlestir(product.receteEkProsesler, isc.receteEkProsesler);
  if (ekp) ekAlanlar.receteEkProsesler = ekp;
  if (renkler.length) {
    const kartlar = new Map();
    // Şablon satırı → kart satırları (örnek): bedene göre değişen satır mamul bedeni başına bir satır, öbürü "Tüm Bedenler".
    (sablon.satirlar || []).forEach((sa, i) => {
      const ortak = { hammaddeUrunId: sa.hammaddeUrunId, hammaddeAd: sa.hammaddeAd, birim: sa.birim || "", proses: sa.proses || "",
        aciklama: sablonSatirAciklamasi(sa, sablon), ambalajDegisken: false };
      kartlar.set(i, sa.bedenler
        ? Object.entries(sa.bedenler).map(([mb, e]) => ({ ...ortak, mamulBeden: mb, beden: (e && e.beden) || "Standart", miktar: parseFloat(e && e.miktar) || 0 }))
        : [{ ...ortak, mamulBeden: "Tüm Bedenler", beden: sa.beden || "Standart", miktar: parseFloat(sa.miktar) || 0 }]);
    });
    const bek = receteEslesmeBekleyenEkle(product, kartlar, temsilEdilen, `şablon: ${sablon.ad}`, (i) => ({ e: eklemeIdleri[i], g: i }));
    if (bek) ekAlanlar.receteEslesmeBekleyen = bek;
  }
  gecmisSayisi = eklenecekler.filter((r) => r.renkGecmisten).length;
  return { eklenecekler, atlanan, ekAlanlar, iscilikSayisi: iscilikSayisi + apeSayisi, bedenEksikler: Array.from(bedenEksikler), bosEslesmeler, gecmisSayisi, bedenGecmisSayisi };
}

// Reçeteden şablon çıkar: EN ÇOK satırı olan mamul rengindeki (eskiden ilk renk — o renkte eksik malzeme varsa
// şablon eksik kalıyordu) satırlar. Bedenden bağımsız olan tek satır; bedene göre değişen (taban numarası,
// fusbet) v1.560.0'dan beri beden haritasıyla girer. Giremeyen (belirsiz) olursa ADI döner.
// Döner: { satirlar, atlanan, atlananlar }.
// `variants` (ürünün varyantları, isteğe bağlı): yalnız BAZI bedenlerde olan malzeme (ör. sadece 42'de) "tüm
// bedenler"e yayılmasın diye kaynak rengin beden sayısı bilinmeli; verilmezse eski davranış.
function recetedenSablonSatirlari(recete, variants) {
  // "Bu renkte kullanılmaz" satırı (v1.744.102) o ürünün o rengi için verilmiş bir karardır — şablona (başka modele) taşınmaz.
  const satirlar = (recete || []).filter((r) => !r.kullanilmaz);
  if (satirlar.length === 0) return { satirlar: [], atlanan: 0, atlananlar: [] };
  const sayac = {};
  satirlar.forEach((r) => { sayac[r.mamulRenk] = (sayac[r.mamulRenk] || 0) + 1; });
  const ilkRenk = Object.keys(sayac).sort((a, b) => sayac[b] - sayac[a])[0];
  const gruplar = {};
  // KULLANIM BAŞINA GRUP (v1.744.304 — denetim, 8 Aralık). Eskiden yalnız hammadde + renk + proses: aynı hammaddenin AYRI kullanımları
  // (Deri "Yüz" ve "Astar"; üç ayrı "Reçeteye Ekle" ile girilmiş Toka) tek gruba düşüyor, miktarları farklı olunca "bedene göre"
  // sanılıyor, "Tüm Bedenler" satırları karışık olduğu için de şablondan BÜTÜNÜYLE atılıyordu (Deri ve Toka şablona hiç girmiyordu).
  // Artık kart kimliği (ekleme) ve açıklama da anahtarda: her kullanım kendi şablon satırı; açıklama şablona taşınır.
  satirlar.filter((r) => r.mamulRenk === ilkRenk).forEach((r) => {
    const a = `${r.eklemeId || ""}|${r.hammaddeUrunId}|${r.renk || ""}|${r.proses || ""}|${r.aciklama || ""}`;
    (gruplar[a] = gruplar[a] || []).push(r);
  });
  const sonuc = [];
  const atlananlar = [];
  Object.values(gruplar).forEach((g) => {
    const boylar = new Set(g.map((r) => r.beden || "Standart"));
    const miktarlar = new Set(g.map((r) => r.miktar));
    const r = g[0];
    const pozisyon = sablonPozisyonu(r);
    // Açıklama (v1.744.304): "Yüz" / "Astar" gibi kullanım adı şablonda kalır; "N. Renk" pozisyondan, "şablon: …" önceki uygulamadan gelir — taşınmaz.
    // Pozisyonlu satırda da kalır: uygulamada pozisyon 1 kullanım adını korur, 2 ve sonrası "N. Renk" yazar (`sablonSatirAciklamasi`).
    const aciklama = String(r.aciklama || "");
    const temel = { id: uid("ss"), hammaddeUrunId: r.hammaddeUrunId, hammaddeAd: r.hammaddeAd, renk: r.renk || "Standart",
      ...(pozisyon ? { pozisyon } : {}), birim: r.birim || "", proses: r.proses || "",
      ...(aciklama && !/^\d+\. Renk$/.test(aciklama) && !/^şablon: /.test(aciklama) ? { aciklama } : {}) };
    const ozelBedenler = new Set(g.map((x) => x.mamulBeden).filter((b) => b && b !== "Tüm Bedenler")); // sirasiz-tamam
    const kaynakBedenSayisi = new Set((variants || []).filter((v) => v.renk === ilkRenk && v.beden).map((v) => v.beden)).size; // sirasiz-tamam (yalnız sayılıyor)
    const kismi = ozelBedenler.size === g.length && kaynakBedenSayisi > 0 && ozelBedenler.size < kaynakBedenSayisi;
    if (boylar.size <= 1 && miktarlar.size <= 1 && !kismi) {
      sonuc.push({ ...temel, beden: r.beden || "Standart", miktar: r.miktar });
      return;
    }
    // BEDENE GÖRE DEĞİŞEN (v1.560.0 — kullanıcı: "yine eksik hammadde çekti"; taban, fusbet girmiyordu): mamul
    // bedeni → hammadde boyu + miktar haritası. "Tüm Bedenler" satırıyla karışık grup (belirsiz) yine girmez.
    if (g.some((x) => !x.mamulBeden || x.mamulBeden === "Tüm Bedenler")) { atlananlar.push(r.hammaddeAd || "?"); return; }
    const bedenler = {};
    g.forEach((x) => { bedenler[x.mamulBeden] = { beden: x.beden || "Standart", miktar: x.miktar }; });
    const bedenAyni = g.every((x) => kodEsit(x.beden || "", x.mamulBeden));
    sonuc.push({ ...temel, beden: bedenAyni ? "mamul bedeni" : "bedene göre", miktar: miktarlar.size === 1 ? r.miktar : null,
      bedenler, ...(bedenAyni ? { bedenAyni: true } : {}), ...(kismi ? { kismi: true } : {}) });
  });
  return { satirlar: sonuc, atlanan: atlananlar.length, atlananlar };
}

// Üründen şablonun işçilik kısmı: sıfırdan büyük proses ücretleri, ara proses seçimleri ve ücretleri. Saf.
function urundenSablonIsciligi(product) {
  const prosesUcretleri = {};
  Object.entries((product && product.prosesUcretleri) || {}).forEach(([p, u]) => { if (u > 0) prosesUcretleri[p] = u; });
  // Hammaddesiz prosesler de (v1.744.304): şablon / kopya işçiliği getirip adımın kendisini getirmiyordu.
  return { prosesUcretleri, araProsesEklentileri: { ...((product && product.araProsesEklentileri) || {}) },
    araProsesUcretleri: { ...((product && product.araProsesUcretleri) || {}) },
    receteEkProsesler: ((product && product.receteEkProsesler) || []).slice() };
}

// ================= YENİ RENK → REÇETE EŞLEŞTİRMESİ GEÇMİŞTEN (v1.564.0) =================
//
// Kullanıcı: "Yeni renk eklenince eşleştirmeyi geçmişten otomatik doldursun." Ürüne renk eklenince reçetede o renk
// için hiç satır açılmıyordu; her hammaddede turuncu "eşleştir…" kutusundan tek tek seçmek gerekiyordu.
// Her reçete grubu (ekleme + hammadde + proses + pozisyon) için ÖRNEK bir mevcut rengin satırları (bedenler, boy,
// miktar AYNEN) yeni renge kopyalanır; hammadde rengi şablonla AYNI kuralla çözülür (`sablonRengiCoz`): aynı ad →
// geçmiş karar (kırmızı, `renkGecmisten`) → tek renkli / Standart. Ek kural: grubun BÜTÜN mevcut renkleri (en az
// iki) aynı hammadde rengini kullanıyorsa o renk (ör. Silme Suyu hep Standart, Yapıştırıcı hep Beyaz) — sabit
// malzeme. Hiçbiri tutmazsa satır AÇILMAZ (matris turuncu "eşleştir…"). Ambalajda değişken satır aynen kopyalanır.
// Döner: { satirlar (id'siz), gecmisSayisi, bosGruplar: [hammaddeAd] }.
function yeniRenkReceteSatirlari(product, yeniRenk, tumUrunler) {
  const recete = (product && product.recete) || [];
  const sonuc = { satirlar: [], gecmisSayisi: 0, bosGruplar: [] };
  // v1.605.0: "renk zaten reçetede varsa hiç dokunma" erken dönüşü KALKTI — model rengi ekleme yolu (100
  // yeniRenkVeReceteEkle) kaynak renkten bazı satırları kopyalayıp kalan gruplar için buraya geliyor; grup zaten
  // kapsıyorsa `grupYeniRenkSatirlari` null döner, çift satır açılmaz.
  if (!yeniRenk || recete.length === 0) return sonuc;
  const gecmisHarita = gecmisRenkEslesmeleri(tumUrunler || []);
  const gruplar = new Map();
  recete.forEach((r) => {
    const k = `${r.eklemeId || ""}|${r.hammaddeUrunId}|${r.proses || ""}|${r.aciklama || ""}`;
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k).push(r);
  });
  const eklemeTarihi = new Date().toISOString();
  gruplar.forEach((satirlar) => {
    const g = grupYeniRenkSatirlari(satirlar, yeniRenk, tumUrunler, gecmisHarita, eklemeTarihi, recete.concat(sonuc.satirlar));
    if (!g) return;
    if (g.bos) { sonuc.bosGruplar.push(g.hammaddeAd); return; }
    sonuc.satirlar.push(...g.satirlar);
    if (g.gecmis) sonuc.gecmisSayisi += 1;
  });
  return sonuc;
}

// "BU RENKTE KULLANILMAZ" (v1.744.102, AÇIK-8 — kullanıcı: "Bilinçli 'bu renkte kullanılmaz' durumu gerekiyorsa bunu eksik eşleşmeden açıkça
// ayır; tahminle tüketim oluşturma"). Sunucu (Paket R sürüm 16, KR098) bir adımın her hammadde grubunun teslim edilen renge EŞLEŞMİŞ olmasını
// ister; hücre boşsa teslim durur. Bir hammadde o renkte gerçekten kullanılmıyorsa kullanıcı hücrede "Bu renkte kullanılmaz"ı seçer: satır
// `kullanilmaz: true`, renk boş, miktar 0 yazılır. Grubu o renk için KAPSAR (onay, açılış ve sunucu eksik saymaz) ama TÜKETİM yoktur —
// istemci düşmez (079 / 080), sunucu beklemez, gönderilirse KR093 ile reddeder. "Renksiz" DEĞİLDİR: renksiz bir RENK seçimidir ve tüketir.
// Seçici bu değeri döndürür; satırlar reçeteye yazılmadan önce `receteKullanilmazUygula` ile işaretli satıra çevrilir (tek yer, 160).
const RECETE_KULLANILMAZ = "__kullanilmaz__";
// Reçeteye yazılacak satırları normalleştirir (saf). `recete`: ürünün güncel reçetesi (gerçek renge dönen satırın miktarı için).
//   · renk === RECETE_KULLANILMAZ → işaretli satır (renk "", miktar 0; renk kimliği / geçmiş / onay işaretleri silinir)
//   · işaretli satırda GERÇEK bir renk seçildi (renk boş değil) → işaret kalkar; miktar satırda yoksa grubun (hammadde + proses + açıklama)
//     tüketen bir satırından alınır — eksik hücreyi doldurmanın bugünkü yolu da örnek satırdan kopyadır; o da yoksa 0 kalır ve onay
//     "miktarı girilmemiş" der (miktar uydurulmaz)
//   · işaretli satır boş renkle kalırsa miktarı 0'a çekilir (işaretli satır tüketmez)
function receteKullanilmazUygula(satirlar, recete) {
  return (satirlar || []).map((y) => {
    if (!y) return y;
    if (y.renk === RECETE_KULLANILMAZ) {
      const { renkId: _ri, renkGecmisten: _rg, renkOnayli: _ro, ...rest } = y;
      return { ...rest, renk: "", miktar: 0, kullanilmaz: true };
    }
    if (!y.kullanilmaz) return y;
    if (String(y.renk || "") === "") return { ...y, miktar: 0 };
    const { kullanilmaz: _k, ...rest } = y;
    if (Number(rest.miktar) > 0) return rest;
    const ornek = (recete || []).find((r) => r && !r.kullanilmaz && Number(r.miktar) > 0 && r.hammaddeUrunId === y.hammaddeUrunId
      && (r.proses || "") === (y.proses || "") && (r.aciklama || "") === (y.aciklama || ""));
    return { ...rest, miktar: ornek ? ornek.miktar : 0 };
  });
}

// KOPYALANAN REÇETE SATIRININ KİMLİK TEMİZLİĞİ (v1.744.96, AÇIK-7). Bir satır başka bir satırdan türetilirken (yeni mamul rengine
// kopya, model rengi ekleme) ADI DEĞİŞEN alanın kimliği eski kaydı gösterir: renk adı "Standart" ya da başka renk olurken `renkId`
// eski rengin kaydında, mamul rengi değişirken `mamulRenkId` eski mamul renginin kaydında kalıyordu. Kural:
//   · hammadde rengi / ölçüsü ve mamul rengi / bedeni için: AD DEĞİŞTİYSE o alanın kimliği SİLİNİR (eski kaydı gösterir); ad aynıysa
//     kimlik aynen kalır (aynı kayıt) — "Standart" adlı alan da: gerçek "Standart" kaydına bağlıysa yalnız adı yüzünden silinmez
//     (v1.744.98, kullanıcı kararı). Ad aynı ama kaynak satır zaten çelişkiliyse (ad "Standart", kimlik Bej) kayıtta 045 ayıklar.
//   · Kimlik burada UYDURULMAZ: doğru kimlik kayıtta 045 `receteKimlikleriniYaz` ile adın tek kaydından yazılır (birden çok kayıt
//     varsa kullanıcıya sorulur). Kimliksiz "Standart" = renksiz; hiçbir kayda ad aramasıyla bağlanmaz.
// Saf: `kaynak` türetilen satırın eski hâli, `yeni` türetilmiş hâli; `yeni`nin kopyasını döner.
function receteSatirKimlikTemizle(kaynak, yeni) {
  const y = { ...yeni };
  [["renk", "renkId"], ["beden", "olcuId"], ["mamulRenk", "mamulRenkId"], ["mamulBeden", "mamulOlcuId"]].forEach(([adAlani, kimlikAlani]) => {
    if (!y[kimlikAlani]) return;
    if (String((kaynak || {})[adAlani] || "") !== String(y[adAlani] || "")) delete y[kimlikAlani];
  });
  return y;
}

// Tek reçete grubunun (aynı ekleme+hammadde+proses+açıklama) satırlarını `yeniRenk` için kurar. Döner:
// null (grup yeni rengi zaten kapsıyor) | { bos: true, hammaddeAd } | { satirlar, gecmis }.
function grupYeniRenkSatirlari(satirlar, yeniRenk, tumUrunler, gecmisHarita, eklemeTarihi, tumRecete) {
  const nrmRenk = (x) => String(x || "").trim().toLocaleLowerCase("tr-TR");
  if (satirlar.some((r) => r.mamulRenk === yeniRenk)) return null;
  const s0g = satirlar[0];
  // DENETİM (v1.568.0): (a) aynı hammadde+proses+açıklama bu renkte BAŞKA bir eklemeyle zaten varsa grup o renk için
  // tamamdır — "Reçeteye Ekle" renk renk ayrı işlemlerle yapılabiliyor; yoksa çift satır (tüketim 2 kat) açılıyordu.
  // YALNIZ RENK RENK BÖLÜNMÜŞ KULLANIMDA (v1.744.304 — kullanıcı, 8 Aralık: "reçete kopyalandığında aynı ham maddeden alt alta
  // 2 veya 3 tane varsa sadece bir tanesini alıyor"). Eski denetim "aynı hammadde bu renkte var mı" diye bakıyordu; aynı Toka'yı üç
  // ayrı "Reçeteye Ekle" ile (üç ayrı kullanım, miktar 1 / 2 / 3) giren reçetede 1. kart yeni renge geçince 2. ve 3. kart "zaten var"
  // sayılıp SESSİZCE düşüyordu (yeni renkte tüketim eksik; onay da görmüyordu çünkü kart 1 doluydu). Ayrım: yeni renkteki satırın
  // eklemesi (kartı) bu grubun renklerinden HİÇBİRİNİ taşımıyorsa ikisi aynı kullanımın renk renk girilmiş parçalarıdır (Siyah'ı
  // ayrı, Kahve'yi ayrı ekleme) ya da yeni renk elle ayrıca eklenmiştir → grup tamam. Ortak rengi varsa (ikisi de Siyah + Kahve'de)
  // ayrı kullanımlardır → bu grup da yeni renge geçer.
  const ayniKullanim = (r) => r.hammaddeUrunId === s0g.hammaddeUrunId && (r.proses || "") === (s0g.proses || "") && (r.aciklama || "") === (s0g.aciklama || "");
  const grupRenkleri = new Set(satirlar.map((r) => r.mamulRenk));
  const kartRenkleri = (eid) => (tumRecete || []).filter((x) => ayniKullanim(x) && (x.eklemeId || "") === eid && x.mamulRenk !== yeniRenk).map((x) => x.mamulRenk);
  if ((tumRecete || []).some((r) => r.mamulRenk === yeniRenk && ayniKullanim(r) && (r.eklemeId || "") !== (s0g.eklemeId || "")
    && !kartRenkleri(r.eklemeId || "").some((m) => grupRenkleri.has(m)))) return null;
  // (b) "N. Renk" pozisyon satırı yalnız N'inci bileşeni OLAN model rengine uygulanır; tekli renge "2. Renk" açılmaz.
  const pozNo = parseInt((String(s0g.aciklama || "").match(/^(\d+)\. Renk$/) || [])[1] || "", 10) || null;
  if (pozNo && (kombinasyonEtiketiFormatindaMi(yeniRenk) ? !kombinasyonRengiCoz(yeniRenk, pozNo) : pozNo > 1)) return null;
  {
    // "BU RENKTE KULLANILMAZ" YENİ RENGE GEÇMEZ (v1.744.102, AÇIK-8 — kullanıcı: "bilinçli 'bu renkte kullanılmaz' durumunu eksik eşleşmeden
    // açıkça ayır; tahminle … oluşturma"). Karar o renk için verildi; örnek, sabit malzeme ve renksiz kullanım kuralları yalnız TÜKETEN
    // satırlara bakar. Grubun bütün satırları "kullanılmaz" ise yeni renk BOŞ kalır ("eşleştir…") — kullanıcı karar verir.
    satirlar = satirlar.filter((r) => !r.kullanilmaz);
    if (satirlar.length === 0) return { bos: true, hammaddeAd: s0g.hammaddeAd || "?" };
    const renkler = Array.from(new Set(satirlar.map((r) => r.mamulRenk)));
    // Örnek: en çok satırı olan mamul rengi (bedenleri en eksiksiz olan).
    const ornekRenk = renkler.sort((a, b) => satirlar.filter((r) => r.mamulRenk === b).length - satirlar.filter((r) => r.mamulRenk === a).length)[0];
    const ornek = satirlar.filter((r) => r.mamulRenk === ornekRenk);
    const s0 = ornek[0];
    const poz = parseInt((String(s0.aciklama || "").match(/^(\d+)\. Renk$/) || [])[1] || "", 10) || null;
    let cozum;
    if (s0.ambalajDegisken) cozum = { renk: s0.renk, gecmis: false };
    else {
      const kullanilan = Array.from(new Set(satirlar.map((r) => r.renk)));
      // (c) SABİT MALZEME ÖNCE (v1.568.0): en az iki renk aynı hammadde rengini kullanıyorsa (Toka hep Nikel) o renk —
      // "aynı ad" kuralı yeni rengi (Siyah) Toka Siyah'a çeviriyordu.
      // RENKLİ hammaddede (gerçek rengi olan) "hep Standart" kullanımı sabit malzeme sayılmaz (v1.744.100): yeni renk renksize
      // kendiliğinden bağlanmaz, "eşleştir…" ile boş kalır (bkz. `hammaddeOtomatikRengi`). Kart bulunamazsa eski davranış.
      const hKart = (tumUrunler || []).find((u) => u.id === s0.hammaddeUrunId);
      const renkliHammadde = !!hKart && !urunRenksizMi(hKart);
      const yerTutucuKullanim = kullanilan.every((x) => stokV2YerTutucuMu(x));
      if (renkler.length >= 2 && kullanilan.length === 1 && kullanilan[0] && !(renkliHammadde && yerTutucuKullanim)) cozum = { renk: kullanilan[0], gecmis: false };
      else cozum = sablonRengiCoz({ hammaddeUrunId: s0.hammaddeUrunId, renk: s0.renk, pozisyon: poz }, yeniRenk, { tumUrunler }, gecmisHarita);
      // Renksiz kullanım (hep "Standart") tek renkte de sabittir (v1.566.0: Takviye Bezi, Jut) — renksiz hammaddede.
      if (!cozum.renk && !renkliHammadde && kullanilan.every((x) => !x || nrmRenk(x) === "standart")) cozum = { renk: kullanilan[0] || "Standart", gecmis: false };
    }
    if (!cozum.renk) return { bos: true, hammaddeAd: s0.hammaddeAd || "?" };
    return { gecmis: !!cozum.gecmis, satirlar: ornek.map((r) => {
      const { id, renkGecmisten: _rg, ...rest } = r;
      // KİMLİK ÖRNEK SATIRDAN TAŞINMAZ (v1.744.96, AÇIK-7): satır başka bir mamul renginden kopyalanıyor; adı değişen alanın kimliği eski
      // kaydı gösterir (canlı: 1047 "Standart" satırı Bordo Süet satırının Bej kimliğiyle kaldı). Yeni kimlik kayıtta yazılır (045).
      return receteSatirKimlikTemizle(r, { ...rest, mamulRenk: yeniRenk, renk: cozum.renk, eklemeTarihi: rest.eklemeTarihi || eklemeTarihi,
        ...(cozum.gecmis ? { renkGecmisten: true } : {}) });
    }) };
  }
}

// REÇETEDE STOK DEĞİŞİMİ = SIFIRDAN EKLEME (v1.636.1 — kullanıcı: "stok değiştiğinde stoğun renk eşleştirme mantığı da
// değişmesi gerekli, sıfırdan stok ekler gibi davranmalı"). v1.636.0 eski hammadde rengini yeni stokta AYNI AD varsa
// koruyordu; ama eski renk eski stoğun kararıydı (Deri "Taba" ↔ mamul "Siyah"), yeni stokta anlamsız. Artık her
// satırın rengi ve boyu, yeni stok "Reçeteye Ekle"den eklenseydi nasıl çözülecekse öyle çözülür:
//   renk: mamul (pozisyon) rengiyle aynı ad → geçmiş reçete kararı (kırmızı, `renkGecmisten`) → Standart / tek renk;
//         renksiz stokta "Standart"; ambalajda (değişken) yeni stoğun ilk rengi (üretimde siparişten değişir).
//   boy:  bedensiz stokta mamul beden başına satırlar tek "Tüm Bedenler" satırına iner (miktarlar aynıysa —
//         farklıysa bedenler korunur, boy "Standart"); bedenli stokta "Tüm Bedenler" satırı mamulün her bedenine açılır,
//         boy aynı ad → geçmiş → Standart / tek boy.
// KONUM VE MİKTAR KALIR (mamul renk/beden, proses, pozisyon, açıklama, miktar) — kullanıcının girdiği emek bunlar.
// Çözülemeyen hücre ESKİ değeriyle kalır ve sayılır (matriste "(stokta yok)", kullanıcı eşleştirir): satırı düşürmek
// miktarı kaybettirirdi. Döner: { satirlar, gecmisSayisi, bosRenk, bosBeden }.
function stokDegisimSatirlari(satirlar, yeni, tumUrunler, mamulBedenleriFn) {
  const nrm = (x) => String(x || "").trim().toLocaleLowerCase("tr-TR");
  const sonuc = { satirlar: [], gecmisSayisi: 0, bosRenk: 0, bosBeden: 0 };
  const harita = gecmisRenkEslesmeleri(tumUrunler || []);
  const bedenHarita = gecmisBedenEslesmeleri(tumUrunler || []);
  const renksiz = urunRenksizMi(yeni);
  const bedensiz = urunBedensizMi(yeni);
  const hBedenler = Array.from(new Set((yeni.variants || []).map((v) => v.beden).filter((b) => olcuGoster(b))));  // sirasiz-tamam (yalnız arama)
  const ilkRenk = ((yeni.variants || [])[0] || {}).renk || "Standart";
  const bedenCoz = (mb) => {
    const isim = hBedenler.find((b) => nrm(b) === nrm(mb));
    if (isim) return { beden: isim, gecmis: false };
    const g = gecmisBedenOnerisi(bedenHarita, yeni.id, mb);
    if (g && hBedenler.some((b) => nrm(b) === nrm(g))) return { beden: g, gecmis: true };
    const st = hBedenler.find((b) => nrm(b) === "standart");
    if (st) return { beden: st, gecmis: false };
    if (hBedenler.length === 1) return { beden: hBedenler[0], gecmis: false };
    return { beden: "", gecmis: false };
  };
  const temiz = (satirlar || []).map(({ id: _id, renkGecmisten: _rg, renkOnayli: _ro, bedenGecmisten: _bg, ...rest }) => rest);
  // 1) BOY — önce satır kümesi yeni stoğun ölçü yapısına göre kurulur.
  let kume = [];
  if (bedensiz) {
    const gruplar = new Map();
    temiz.forEach((r) => { const k = `${r.mamulRenk}|${r.aciklama || ""}`; if (!gruplar.has(k)) gruplar.set(k, []); gruplar.get(k).push(r); });
    gruplar.forEach((l) => {
      const ayniMiktar = l.every((r) => Number(r.miktar) === Number(l[0].miktar));
      if (ayniMiktar) kume.push({ ...l[0], mamulBeden: "Tüm Bedenler", beden: "Standart" });
      else l.forEach((r) => kume.push({ ...r, beden: "Standart" }));
    });
  } else {
    temiz.forEach((r) => {
      const mbler = r.mamulBeden === "Tüm Bedenler" ? (mamulBedenleriFn ? mamulBedenleriFn(r.mamulRenk) : []) : [r.mamulBeden];
      if (!mbler.length) { kume.push(r); return; }
      mbler.forEach((mb) => {
        const c = bedenCoz(mb);
        if (!c.beden) sonuc.bosBeden += 1;
        kume.push({ ...r, mamulBeden: mb, beden: c.beden || r.beden, ...(c.gecmis ? { bedenGecmisten: true } : {}) });
      });
    });
  }
  // 2) RENK — "Reçeteye Ekle" ile aynı çözüm (`sablonRengiCoz`, yeni stok üzerinden).
  kume.forEach((r) => {
    // "Bu renkte kullanılmaz" satırı (v1.744.102): kullanıcının o renk için kararı — yeni stokta da aynen (renk çözülmez, tüketim yok).
    if (r.kullanilmaz) { sonuc.satirlar.push({ ...r, hammaddeUrunId: yeni.id, hammaddeAd: yeni.ad, birim: yeni.birim || r.birim, renk: "", miktar: 0 }); return; }
    let renk; let gecmis = false;
    if (renksiz) renk = "Standart";
    else if (r.ambalajDegisken) renk = ilkRenk;
    else {
      const poz = parseInt((String(r.aciklama || "").match(/^(\d+)\. Renk$/) || [])[1] || "", 10) || null;
      const c = sablonRengiCoz({ hammaddeUrunId: yeni.id, pozisyon: poz }, r.mamulRenk, { tumUrunler }, harita);
      renk = c.renk; gecmis = !!c.gecmis;
    }
    if (!renk) sonuc.bosRenk += 1;
    if (gecmis) sonuc.gecmisSayisi += 1;
    sonuc.satirlar.push({ ...r, hammaddeUrunId: yeni.id, hammaddeAd: yeni.ad, birim: yeni.birim || r.birim,
      renk: renk || r.renk, ...(r.ambalajDegisken ? { ambalajSecenekleri: undefined } : {}), ...(gecmis ? { renkGecmisten: true } : {}) });
  });
  return sonuc;
}

// EKSİK RENK EŞLEŞMELERİNİ DOLDUR (v1.566.0 — kullanıcı: "Eşleştirmede renk ve bedensizler otomatik eşleşecek, renk
// uyanlar otomatik, eskiden hatırlama mantığı da olacak"). v1.564'ten ÖNCE eklenen renkler (ya da elle bırakılmış
// boşluklar) için: ürünün her rengi × her reçete grubu, satırı yoksa `grupYeniRenkSatirlari` ile (aynı ad → geçmiş
// [kırmızı] → sabit/Standart → boş). Döner: { satirlar, gecmisSayisi, bosSayisi }.
function eksikRenkEslesmeleri(product, tumUrunler) {
  const recete = (product && product.recete) || [];
  const sonuc = { satirlar: [], gecmisSayisi: 0, bosSayisi: 0 };
  if (recete.length === 0) return sonuc;
  const renkler = Array.from(new Set((product.variants || []).map((v) => v.renk).filter(Boolean)));
  const gecmisHarita = gecmisRenkEslesmeleri(tumUrunler || []);
  const gruplar = new Map();
  recete.forEach((r) => {
    const k = `${r.eklemeId || ""}|${r.hammaddeUrunId}|${r.proses || ""}|${r.aciklama || ""}`;
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k).push(r);
  });
  const eklemeTarihi = new Date().toISOString();
  gruplar.forEach((satirlar) => renkler.forEach((mr) => {
    const g = grupYeniRenkSatirlari(satirlar, mr, tumUrunler, gecmisHarita, eklemeTarihi, recete.concat(sonuc.satirlar));
    if (!g) return;
    if (g.bos) { sonuc.bosSayisi += 1; return; }
    sonuc.satirlar.push(...g.satirlar);
    if (g.gecmis) sonuc.gecmisSayisi += 1;
  }));
  return sonuc;
}

// BİREBİR "ZATEN VAR" SAYIMI (v1.744.304 — denetim, 8 Aralık). Kopya / şablon hedefte zaten olan satırı tekrar eklemez; ama
// denetim "hedefte BİR tane var mı" diye bakıyordu: hedefte 1 Toka varken kaynaktaki 3 ayrı Toka kullanımının üçü de "zaten
// var" sayılıp atlanıyordu. Artık hedefteki her satır yalnız BİR kaynak satırını karşılar; önce miktarı ve açıklaması aynı
// olan seçilir (aynı kaynaktan ikinci kez çekmekte her satır kendi karşılığını bulsun). Saf: döndürdüğü işlev `true` = karşılığı
// var (atla), `false` = yok (ekle).
function receteBirebirEslestirici(mevcut, ayniMi) {
  const kullanildi = new Set();
  return (r) => {
    const adaylar = [];
    (mevcut || []).forEach((m, i) => { if (!kullanildi.has(i) && ayniMi(m, r)) adaylar.push(i); });
    if (adaylar.length === 0) return false;
    const tam = adaylar.find((i) => Number(mevcut[i].miktar) === Number(r.miktar) && (mevcut[i].aciklama || "") === (r.aciklama || ""));
    kullanildi.add(tam != null ? tam : adaylar[0]);
    return true;
  };
}

// HAMMADDESİZ PROSESLER (v1.744.304 — kullanıcı: "saya ham maddesinde bir şey ekledim ama o gelmedi"). Ürünün `receteEkProsesler`
// listesi (satırı olmayan proses adımı, v1.593.0) kopyada / şablonda taşınmıyordu: işçiliği geliyor, adımın kendisi gelmiyordu.
// Hedefteki liste korunur, kaynakta olup hedefte olmayanlar sırayla eklenir. Döner: yeni liste ya da (eklenen yoksa) null.
function receteEkProsesBirlestir(hedefListe, kaynakListe) {
  const sonuc = (hedefListe || []).slice();
  let eklendi = 0;
  (kaynakListe || []).forEach((p) => { if (p && !sonuc.includes(p)) { sonuc.push(p); eklendi += 1; } });
  return eklendi ? sonuc : null;
}

// HİÇBİR RENKTE EŞLEŞMEYEN HAMMADDE (v1.744.304 — denetim, 8 Aralık; kullanıcı: "yaptığımız iş tam olsun"). Kopya / şablonla gelen
// bir kart hedefin HİÇBİR renginde çözülemezse (kaynak Siyah / Kahve, hedef yalnız Lacivert; İplik'te Lacivert yok) satır açılmaz —
// kural bu (renk tahmin edilmez). Ama hedefte o hammaddenin hiç satırı olmadığı için kart da yoktu: turuncu "eşleştir…" kutusu
// çıkmıyor, onay hiçbir şey demiyor, üretimde o malzeme hiç düşmüyordu (sessiz eksik tüketim). 27162 → 27164'te Saya'nın tek
// kartı (Aksesuar) böyle düşünce Saya grubu ve altındaki ara proses de görünmez olmuştu.
// YENİ RENKLE AYNI MANTIK (kullanıcı, 8 Aralık: "ürün stoğa renk eklediğimizde eklenen rengin hammadde rengi turuncu ve boş
// geliyor, düzenlememiz için reçetede onaysız sayılıyor; kopyalamada da aynı mantığı kurgulasın"): kart KENDİ PROSESİNİN altında
// görünür, hedefin her rengi turuncu "eşleştir…"; renk seçilince o rengin satırları açılır (`receteBekleyenRenkSatirlari`).
// Yer tutucu reçete SATIRI açılmaz: boş renkli satır sunucuda (Paket R, KR098) kartı "eşleşmiş" sayar ve tüketimi tahmine bırakırdı.
// Kart, ürünün ayrı listesinde durur (`receteEslesmeBekleyen`, şema dışı alan → `ek`; sunucunun tüketim kuralı okumaz):
// { kartId, hammaddeUrunId, hammaddeAd, proses, aciklama, kaynak, miktar, ornek }. `ornek`: kaynak kartın TEK bir renginin satırları
// (kimlik / renk alanları ayıklanmış — bedenler, boy, miktar, birim, pozisyon açıklaması aynen); `kartId`: açılacak satırların ortak
// `eklemeId`'si (bütün renkler tek kartta toplansın). Onay durur (`receteEksikleri`) — yeni üretim açılamaz.
// Kart, örnekteki HER pozisyonun (açıklama) en az bir renkte satırı olunca düşer; kalan renkler artık gerçek kartta, yeni renkte
// olduğu gibi turuncu "eşleştir…" ve kapsam eksiği. Kullanıcı bilerek kullanmayacaksa kartı siler.
// KART BİRLEŞMESİ (v1.744.329 — kullanıcı, 9 Aralık: "renk seçilince satırlar kaynakta ait oldukları tek kartta birleşsin; farklı kullanım
// veya pozisyondaki bağımsız kartlar yanlışlıkla birleşmesin"). Kaynakta TEK kart (ekleme + hammadde + proses, 145 `receteGrupla`) içinde
// iki pozisyon ("" ve "2. Renk") varken biri hedefte açılıp öbürü hiçbir renkte açılamayınca bekleyen kart YENİ kimlik alıyordu; renk
// seçilince "2. Renk" satırları ikinci, ayrı bir Deri kartına yazılıyordu. Artık:
//   · `kartId` = satırların yazılacağı kartın `eklemeId`'si: kaynak kartın hedefteki kimliği (kopyada açılan pozisyonlarıyla aynı) —
//     bekleyen pozisyon o karta yazılır. Kaynak kartın hiçbir satırı hedefe gelmediyse yeni kimlik (eskisi gibi).
//   · Aynı kaynak kartın açılamayan pozisyonları TEK bekleyen kartta toplanır (`ornek` bütün pozisyonları taşır).
//   · Bekleyen kartın kendi kimliği `id` (sil / çözüldü / ekrandaki anahtar): `kartId` artık başka bekleyenle ya da gerçek kartla
//     paylaşılabilir — aynı eklemeyle gelmiş başka hammaddenin kartı gibi. Eski kayıtta `id` yok → `kartId` (eskiden hep benzersizdi).
//   · Kart = `eklemeId` + hammadde + proses: `kartId` eşleşmesi her yerde hammadde ve prosesle birlikte denetlenir; aynı eklemenin başka
//     hammaddesi "kendi kartı" sayılmaz, başka kullanım (başka ekleme) hiç birleşmez.
function receteBekleyenKimligi(b) {
  return (b && (b.id || b.kartId)) || `${(b && b.hammaddeUrunId) || ""}|${(b && b.proses) || ""}|${(b && b.aciklama) || ""}`;
}
function receteBekleyenKartSatiriMi(b, r) {
  return !!(b && b.kartId && r && r.eklemeId === b.kartId && r.hammaddeUrunId === b.hammaddeUrunId && (r.proses || "") === (b.proses || ""));
}
function receteBekleyenCozulduMu(b, recete) {
  if (!b.kartId) return (recete || []).some((r) => r.hammaddeUrunId === b.hammaddeUrunId && (r.proses || "") === (b.proses || ""));
  const kart = (recete || []).filter((r) => receteBekleyenKartSatiriMi(b, r));
  if (!kart.length) return false;
  const gereken = new Set((b.ornek || []).map((r) => r.aciklama || ""));
  return Array.from(gereken).every((a) => kart.some((r) => (r.aciklama || "") === a));
}
function receteEslesmeBekleyenleri(urun) {
  const recete = (urun && urun.recete) || [];
  return ((urun && urun.receteEslesmeBekleyen) || []).filter((b) => b && !receteBekleyenCozulduMu(b, recete));
}
// Bekleyen kartın pozisyonları (açıklama sırasıyla; pozisyonsuz kart → [""]) ve bir pozisyonun hâlâ açılmamış olup olmadığı.
function receteBekleyenPozisyonlari(b) {
  const p = Array.from(new Set((b.ornek || []).map((r) => r.aciklama || "")));
  return p.length ? p.sort((x, y) => (parseInt(x, 10) || 999) - (parseInt(y, 10) || 999)) : [""];
}
// Kaynak kartın satırlarından örnek: ilk mamul renginin satırları, kimlik ve renk alanları ayıklanmış.
function receteOrnekSatirlari(satirlar) {
  const ilk = (satirlar || []).find((x) => !x.kullanilmaz) || (satirlar || [])[0];
  if (!ilk) return [];
  return satirlar.filter((r) => r.mamulRenk === ilk.mamulRenk && !r.kullanilmaz)
    .map(({ id, mamulRenk: _m, mamulRenkId: _mi, renk: _r, renkId: _ri, renkGecmisten: _rg, bedenGecmisten: _bg, eklemeId: _e, eklemeTarihi: _t,
      onaylandi: _o, ...rest }) => rest);
}
// Turuncu kutudan renk seçilince açılacak satırlar: örneğin o pozisyonu (`poz`, açıklama) hedef rengine (`mr`) ve seçilen hammadde
// rengine (`renk`) uyarlanır. Bedenler kopyadaki kuralla: "Tüm Bedenler" aynen; bedenli satırda hedefte olmayan beden alınmaz,
// kaynakta olmayan hedef bedeni boy = numara ise açılır (miktar en yakın bedenden), değilse açılmaz (kartta turuncu beden kutusu).
function receteBekleyenRenkSatirlari(b, mr, renk, poz, hedef) {
  if (!b || !renk) return [];
  const satirlar = (b.ornek || []).filter((r) => (r.aciklama || "") === (poz || ""));
  const bedenler = bedenSirala(Array.from(new Set(((hedef && hedef.variants) || []).filter((v) => v.renk === mr).map((v) => v.beden).filter(Boolean))));
  const tum = satirlar.filter((r) => !r.mamulBeden || r.mamulBeden === "Tüm Bedenler");
  const bedenli = satirlar.filter((r) => r.mamulBeden && r.mamulBeden !== "Tüm Bedenler");
  let son = tum.slice();
  if (bedenli.length) {
    son = son.concat(bedenli.filter((r) => bedenler.length === 0 || bedenler.includes(r.mamulBeden)));
    const kapsanan = new Set(bedenli.map((r) => r.mamulBeden));
    const bedenAyni = bedenli.every((r) => kodEsit(r.beden || "", r.mamulBeden));
    if (bedenAyni) bedenler.filter((x) => !kapsanan.has(x)).forEach((x) => {
      const k = bedenli.find((r) => r.mamulBeden === enYakinBeden(bedenli.map((y) => y.mamulBeden), x)) || bedenli[bedenli.length - 1];
      son.push({ ...k, mamulBeden: x, beden: x });
    });
  }
  const eklemeTarihi = new Date().toISOString();
  // Hammadde / proses örnekte zaten kartınkidir; yoksa karttan (v1.744.329): kart kimliği eklemeId + hammadde + proses olduğundan
  // (`receteBekleyenKartSatiriMi`) açılan satır bunları taşımazsa kendi kartına sayılmazdı.
  return son.map((r) => ({ ...r, hammaddeUrunId: r.hammaddeUrunId || b.hammaddeUrunId, proses: r.proses != null ? r.proses : (b.proses || ""),
    mamulRenk: mr, renk, eklemeId: b.kartId, eklemeTarihi }));
}
// BEKLEYEN KARTIN YERİ (v1.744.317 — kullanıcı, 9 Aralık: "sıralamada eşleşmeyeni en alt satıra atıyor, sıralamayı bozmaması gerekir").
// Kart, proses grubunda kaynaktaki yerinde durur. Kayıt: `kaynakSira` (kaynağın o prosesindeki kartlar sırasıyla, { e: hedefteki karşılığının
// eklemeId'si ya da null, h: hammadde kimliği }) ve `kaynakYer` (kartın o listedeki yeri). Hedefteki gerçek kartlar (`gruplar`, 145
// `receteGrupla` sırası) listeye önce kimlikle (e), kimliği hedefte olmayan için hammaddeyle (h, sırayla, bire bir) bağlanır. Kart:
// kaynakta kendinden önce gelen (kendi yarı açılmış kartı dahil) bağlı kartların EN SONUNCUSUNUN arkasına; öncesinde bağlı kart yoksa
// sonrakilerin İLKİNİN önüne; hiçbiri bağlanmıyorsa grubun sonuna. Döner: 0..gruplar.length (o indisteki gerçek kartın önü). Saf.
function receteBekleyenYeri(b, gruplar, sira) {
  const n = (gruplar || []).length;
  // Eski kayıt yolu (`receteBekleyenKaynakSirasi`) yeri kendisi doğrulayıp mutlak konum verir.
  if (sira && Number.isInteger(sira.konum)) return Math.max(0, Math.min(sira.konum, n));
  const liste = sira && sira.liste;
  const yer = sira ? sira.yer : -1;
  if (!Array.isArray(liste) || !(yer >= 0 && yer < liste.length)) return n;
  const atanan = liste.map(() => -1);
  const dolu = new Set();
  const bagla = (i, j) => { if (j >= 0) { atanan[i] = j; dolu.add(j); } };
  // Kendi kartı: aynı eklemeId + aynı hammadde (v1.744.329). Proses denetlenmez: `gruplar` zaten kartın prosesinin grupları (160) ve
  // 145 `receteGrupla` grubunda `proses` alanı yok.
  const kendi = (g) => !!(b && b.kartId && g.eklemeId === b.kartId && g.hammaddeUrunId === b.hammaddeUrunId);
  if (b && b.kartId) bagla(yer, gruplar.findIndex(kendi));
  liste.forEach((d, i) => {
    if (atanan[i] >= 0 || !d || !d.e) return;
    bagla(i, gruplar.findIndex((g, j) => !dolu.has(j) && g.eklemeId === d.e));
  });
  // Hammaddeyle bağ yalnız TEKSE: hammadde kaynak listesinde bir kez ve hedefin kimlikle bağlanmamış kartlarında bir kez geçiyorsa.
  // Aynı hammadde tekrarlanıyorsa (ör. üç Toka) hangisinin hangisi olduğu bilinmez — bağlanmaz, yer öbür bağlardan çıkar.
  const kalanHedef = (h) => gruplar.filter((g, j) => !dolu.has(j) && !kendi(g) && g.hammaddeUrunId === h).length;
  const listedeKac = (h) => liste.filter((d) => d && d.h === h).length;
  liste.forEach((d, i) => {
    if (i === yer || atanan[i] >= 0 || !d || listedeKac(d.h) !== 1 || kalanHedef(d.h) !== 1) return;
    bagla(i, gruplar.findIndex((g, j) => !dolu.has(j) && !kendi(g) && g.hammaddeUrunId === d.h));
  });
  const once = atanan.slice(0, yer + 1).filter((j) => j >= 0);
  if (once.length) return Math.max(...once) + 1;
  const sonra = atanan.slice(yer + 1).filter((j) => j >= 0);
  if (sonra.length) return Math.min(...sonra);
  return n;
}
// Kartın kaynak sırası: kayıtta varsa o (`{ liste, yer }`). Yoksa (v1.744.317'den önce yazılmış kart) kaynak ürün ADIYLA aranır ve yer YALNIZ
// kesinse verilir (`{ konum }`, hedefin o prosesindeki `receteGrupla` sırasında indis); değilse null → kart grubun sonunda, 306'daki gibi.
// Kaynak sonradan değişmiş olabilir ve kimlik bağı yoktur; kurallar bu yüzden sıkı (kullanıcı, 9 Aralık: "kaynak değişmişse, aynı hammadde
// tekrarlanıyorsa veya eşleşme belirsizse yanlış yere yerleştirmesin; kaynak tekil bulunamadığında mevcut sırayı korusun"):
//   · kaynak: adı tutan, hedef olmayan, reçeteli TEK ürün (şablondan gelen kartın kaynağı ürün değil → null);
//   · kartın kaynaktaki karşılığı: o proseste aynı hammadde + aynı açıklamalı TEK kart;
//   · kartlar İMZAYLA tanınır: hammadde + açıklamalar + "miktar birim"ler (renkten bağımsız). Aynı hammaddenin ayrı kullanımları (üç Toka
//     1 / 2 / 3) imzayla ayrılır; imzası iki tarafta da TEK olan kart "çapa"dır;
//   · komşu: kaynakta karttan önceki / sonraki ilk kart, hedefte hammaddesi HİÇ olmayanlar atlanarak (başka bekleyen kart ya da kaynağa
//     sonradan eklenmiş kart). Komşu çapa değilse (imzası tekrarlı ya da hedefte değişmiş) yer belirsiz → null;
//   · çapaların hedefteki sırası kaynaktakiyle aynı olmalı (kaynak yeniden sıralanmışsa → null);
//   · iki komşu varsa hedefte YAN YANA olmalı; tek komşu varsa hedefin ucunda olmalı (arada / ötede hedefin kendi kartı varsa → null).
//   Kartın kendi yarı açılmış kartı (eklemeId = kartId) hedefte varsa kart onun hemen arkasında durur.
function receteKartImzasi(g) {
  const l = (g.satirlar || []).filter((r) => !r.kullanilmaz);
  const a = Array.from(new Set(l.map((r) => r.aciklama || ""))).sort();
  const m = Array.from(new Set(l.map((r) => `${r.miktar}${r.birim ? " " + r.birim : ""}`))).sort();
  return JSON.stringify([g.hammaddeUrunId, a, m]);
}
function receteBekleyenKaynakSirasi(b, hedef, tumUrunler) {
  if (!b) return null;
  if (Array.isArray(b.kaynakSira)) return { liste: b.kaynakSira, yer: b.kaynakYer };
  if (!b.kaynak || /^şablon/.test(b.kaynak)) return null;
  const proses = b.proses || "";
  const hGruplar = receteGrupla(((hedef && hedef.recete) || []).filter((r) => (r.proses || "") === proses));
  if (b.kartId) { const k = hGruplar.findIndex((g) => g.eklemeId === b.kartId && g.hammaddeUrunId === b.hammaddeUrunId); if (k >= 0) return { konum: k + 1 }; }
  const adaylar = (tumUrunler || []).filter((u) => u && u.ad === b.kaynak && !(hedef && u.id === hedef.id) && (u.recete || []).length);
  if (adaylar.length !== 1) return null;
  const kGruplar = receteGrupla(adaylar[0].recete.filter((r) => (r.proses || "") === proses));
  const kendi = kGruplar.map((g, i) => i).filter((i) => kGruplar[i].hammaddeUrunId === b.hammaddeUrunId
    && kGruplar[i].satirlar.some((r) => (r.aciklama || "") === (b.aciklama || "")));
  if (kendi.length !== 1) return null;
  const yer = kendi[0];
  const kImza = kGruplar.map(receteKartImzasi);
  const hImza = hGruplar.map(receteKartImzasi);
  const cokluk = (l, x) => l.filter((y) => y === x).length;
  const capa = (i) => cokluk(kImza, kImza[i]) === 1 && cokluk(hImza, kImza[i]) === 1 ? hImza.indexOf(kImza[i]) : -1;
  // Sıra denetimi: çapalar hedefte de kaynaktaki sırayla mı?
  const capalar = kGruplar.map((g, i) => (i === yer ? -1 : capa(i))).filter((j) => j >= 0);
  if (capalar.some((j, i) => i > 0 && j < capalar[i - 1])) return null;
  const komsu = (adim) => {
    for (let i = yer + adim; i >= 0 && i < kGruplar.length; i += adim) {
      if (!hGruplar.some((x) => x.hammaddeUrunId === kGruplar[i].hammaddeUrunId)) continue;   // hedefte hiç yok → atla
      const j = capa(i);
      return j >= 0 ? j : -2;                                                                    // -2: belirsiz
    }
    return -1;                                                                                   // bu yönde karşılık yok
  };
  const once = komsu(-1);
  const sonra = komsu(1);
  if (once === -2 || sonra === -2) return null;
  if (once >= 0 && sonra >= 0) return sonra === once + 1 ? { konum: sonra } : null;
  if (once >= 0) return once === hGruplar.length - 1 ? { konum: hGruplar.length } : null;
  if (sonra >= 0) return sonra === 0 ? { konum: 0 } : null;
  return hGruplar.length === 0 ? { konum: 0 } : null;
}
// Kopyada temsil edilmeyen kaynak kartlarından bekleyen kartları kurar ve hedefin listesine katar. `kartlar`: Map(kart anahtarı → satırlar),
// KAYNAK SIRASIYLA. `kartBilgisi(k, satirlar)` → { e: hedefte bu kaynak kartına verilen eklemeId (yoksa null), g: kaynakta aynı ekranda
// tek kart sayılan anahtarlar için ortak grup anahtarı, birlestir: true → aynı gruptaki temsil edilmeyen anahtarlar TEK bekleyen kartta
// toplanır ve `kartId` = e (varsa) } — kartın kaynak sırasındaki yerini kaydetmek için (v1.744.317, `receteBekleyenYeri`). Şablon yolu
// `birlestir` vermez: her şablon satırı kendi kartıdır (eskisi gibi). Döner: yeni liste ya da (yeni kart yoksa) null.
function receteEslesmeBekleyenEkle(hedef, kartlar, temsilEdilen, kaynakAd, kartBilgisi) {
  const liste = ((hedef && hedef.receteEslesmeBekleyen) || []).slice();
  // Açık bekleyenlerin pozisyonları SAYIYLA (v1.744.329): yeniden çekmede aynı kart ikinci kez yazılmaz, ama kaynakta aynı hammadde +
  // proses + pozisyonlu İKİ ayrı kullanım (ayrı ekleme, ör. Toka 1 / Toka 2) ilk çekmede ikisi de bekleyen olur — eskiden anahtar kümesi
  // ikincisini "zaten var" sayıp sessizce atıyordu (birebir kural, 2. hata gibi). Birleşik kart her pozisyonunu bir kez sayar.
  const acik = new Map();
  receteEslesmeBekleyenleri(hedef).forEach((b) => {
    const pozlar = (b.ornek || []).length ? receteBekleyenPozisyonlari(b) : [b.aciklama || ""];
    pozlar.forEach((p) => { const a = `${b.hammaddeUrunId}|${b.proses || ""}|${p}`; acik.set(a, (acik.get(a) || 0) + 1); });
  });
  // Proses başına kaynak kart sırası: [{ e, h }] (ekrandaki kart başına bir öğe) ve her anahtarın o listedeki yeri.
  const siralar = new Map();
  const yerler = new Map();
  kartlar.forEach((satirlar, k) => {
    const r = satirlar.find((x) => !x.kullanilmaz) || satirlar[0];
    if (!r) return;
    const p = r.proses || "";
    if (!siralar.has(p)) siralar.set(p, { liste: [], gruplar: new Map() });
    const s = siralar.get(p);
    const bilgi = (kartBilgisi && kartBilgisi(k, satirlar)) || {};
    const g = bilgi.g != null ? String(bilgi.g) : `k:${k}`;
    if (!s.gruplar.has(g)) { s.gruplar.set(g, s.liste.length); s.liste.push({ e: bilgi.e || null, h: r.hammaddeUrunId }); }
    else if (bilgi.e && !s.liste[s.gruplar.get(g)].e) s.liste[s.gruplar.get(g)].e = bilgi.e;
    yerler.set(k, { p, yer: s.gruplar.get(g), bilgi });
  });
  const miktarYazisi = (satirlar) => Array.from(new Set(satirlar.filter((x) => !x.kullanilmaz).map((x) => `${x.miktar}${x.birim ? " " + x.birim : ""}`))).join(" / ");
  // Birleşen kaynak kartı (proses + kaynak sırasındaki yer) → bu çağrıda kurulan bekleyen kart ve tüm satırları.
  const birlesen = new Map();
  let eklendi = 0;
  kartlar.forEach((satirlar, k) => {
    if (temsilEdilen.has(k)) return;
    const r = satirlar.find((x) => !x.kullanilmaz) || satirlar[0];
    const y = yerler.get(k);
    const bilgi = (y && y.bilgi) || {};
    // Bu pozisyon için açık bekleyen kart zaten varsa (önceki kopyadan) tekrar eklenmez — her açık kart bir kaynak kartını karşılar.
    const pAnahtar = `${r.hammaddeUrunId}|${r.proses || ""}|${r.aciklama || ""}`;
    if (acik.get(pAnahtar) > 0) { acik.set(pAnahtar, acik.get(pAnahtar) - 1); return; }
    const gAnahtar = bilgi.birlestir && y ? `${y.p}\u0000${y.yer}` : null;
    const onceki = gAnahtar && birlesen.get(gAnahtar);
    if (onceki) {
      onceki.satirlar = onceki.satirlar.concat(satirlar);
      onceki.b.ornek = onceki.b.ornek.concat(receteOrnekSatirlari(satirlar));
      onceki.b.miktar = miktarYazisi(onceki.satirlar);
      return;
    }
    const tur = /^şablon/.test(kaynakAd || "") ? "sablon" : "kopya";
    const b = { kartId: (gAnahtar && bilgi.e) || uid(tur), hammaddeUrunId: r.hammaddeUrunId, hammaddeAd: r.hammaddeAd || "?",
      proses: r.proses || "", aciklama: r.aciklama || "", kaynak: kaynakAd || "",
      miktar: miktarYazisi(satirlar), ornek: receteOrnekSatirlari(satirlar) };
    if (gAnahtar) b.id = uid("bekleyen");
    if (y) { b.kaynakSira = siralar.get(y.p).liste; b.kaynakYer = y.yer; }
    // Kaynak sırasında bu kartın hedefteki kimliği artık bekleyenin kartId'si (renk seçilince satırlar onunla açılır): aynı hammaddenin
    // öbür kullanımının bekleyeni (ör. ikinci Taban) bu kartı çözüldükten sonra kimlikle bulur, hammadde belirsizliğine düşmez (v1.744.329).
    if (gAnahtar && y && !siralar.get(y.p).liste[y.yer].e) siralar.get(y.p).liste[y.yer].e = b.kartId;
    if (gAnahtar) birlesen.set(gAnahtar, { b, satirlar });
    liste.push(b);
    eklendi += 1;
  });
  return eklendi ? liste : null;
}

// ================= BAŞKA STOKTAN REÇETE ÇEK (v1.564.0) =================
//
// Kullanıcı: "Aynı şekilde kopyalayınca hiç değişmeyecek ve kopyalanan stoğa olduğu gibi yapıştırılacak. Başka stok
// içinden reçeteyi stoktan çek — o stoğun reçetesini kopyala, konuştuğumuz tüm şeyler eksiksiz olsun."
// Kurallar:
//  • Hedefin KAYNAKTA DA OLAN mamul rengi → kaynak satırları AYNEN (hammadde rengi, bedenler, boy, miktar, açıklama).
//  • Kaynakta OLMAYAN renk → `yeniRenkReceteSatirlari` (aynı ad → geçmiş [kırmızı] → sabit malzeme → boş [turuncu]).
//  • Bedenler: hedefte olmayan mamul bedeninin satırı alınmaz; kaynakta olmayan hedef bedeni, satırın boyu mamul
//    bedenine eşitse (taban/fusbet) aynı numarayla açılır, değilse `bedenEksikler`e (adıyla) yazılır.
//  • Hedefte zaten olan (renk+hammadde+proses+beden+açıklama) satır tekrar eklenmez — BİREBİR (v1.744.304, `receteBirebirEslestirici`).
//  • Hammaddesiz prosesler (`receteEkProsesler`) taşınır (v1.744.304).
//  • Hedefin hiçbir renginde eşleşmeyen kart `receteEslesmeBekleyen` listesine yazılır (v1.744.304; sessiz kayıp yok).
//  • Her kaynak eklemesi yeni bir "kopya-" kimliği alır (kart düzeni aynen; geri alma bu önekle).
//  • İşçilik / ara proses: hedefte BOŞ olanlar kaynaktan (şablonla aynı kural).
// Döner: { eklenecekler, ekAlanlar, iscilikSayisi, gecmisSayisi, bosGruplar, bedenEksikler, atlanan, ayniRenkSayisi, bedenGecmisSayisi }.
function stoktanReceteKopyala(kaynak, hedef, tumUrunler) {
  const kRecete = (kaynak && kaynak.recete) || [];
  const mevcut = (hedef && hedef.recete) || [];
  const hRenkler = Array.from(new Set((hedef.variants || []).map((v) => v.renk)));
  const hBedenleri = (mr) => bedenSirala(Array.from(new Set((hedef.variants || []).filter((v) => v.renk === mr).map((v) => v.beden).filter(Boolean))));
  const kRenkler = new Set(kRecete.map((r) => r.mamulRenk));
  const kimlikler = new Map();
  const yeniKimlik = (eid) => { const k = eid || "_"; if (!kimlikler.has(k)) kimlikler.set(k, uid("kopya")); return kimlikler.get(k); };
  const sonuc = { eklenecekler: [], ekAlanlar: {}, iscilikSayisi: 0, gecmisSayisi: 0, bosGruplar: [], bedenEksikler: [], atlanan: 0, ayniRenkSayisi: 0, bedenGecmisSayisi: 0 };
  const bedenHarita = gecmisBedenEslesmeleri(tumUrunler);
  const bedenEksik = new Set();
  const eklemeTarihi = new Date().toISOString();
  const zatenVar = receteBirebirEslestirici(mevcut, (m, r) => m.mamulRenk === r.mamulRenk && m.hammaddeUrunId === r.hammaddeUrunId && (m.proses || "") === (r.proses || "")
    && (m.mamulBeden || "Tüm Bedenler") === (r.mamulBeden || "Tüm Bedenler") && (m.aciklama || "") === (r.aciklama || ""));
  const temsilEdilen = new Set();   // hedefte karşılığı olan (eklenen ya da zaten var) kaynak kartları
  hRenkler.forEach((mr) => {
    let satirlar;
    if (kRenkler.has(mr)) {
      satirlar = kRecete.filter((r) => r.mamulRenk === mr).map(({ id, renkGecmisten: _rg, bedenGecmisten: _bg, ...rest }) => rest);
      sonuc.ayniRenkSayisi += 1;
    } else {
      const y = yeniRenkReceteSatirlari(kaynak, mr, tumUrunler);
      satirlar = y.satirlar;
      sonuc.gecmisSayisi += y.gecmisSayisi;
      y.bosGruplar.forEach((a) => sonuc.bosGruplar.push(`${a} · ${mr}`));
    }
    const bedenler = hBedenleri(mr);
    // Grup grup beden uyumu: hedefte olmayan bedeni at; kaynakta olmayan hedef bedenini (boy = numara ise) aç.
    const gruplar = new Map();
    satirlar.forEach((r) => {
      const k = `${r.eklemeId || ""}|${r.hammaddeUrunId}|${r.proses || ""}|${r.aciklama || ""}`;
      if (!gruplar.has(k)) gruplar.set(k, []);
      gruplar.get(k).push(r);
    });
    gruplar.forEach((g) => {
      const bedenli = g.filter((r) => r.mamulBeden && r.mamulBeden !== "Tüm Bedenler");
      let son = g.filter((r) => !r.mamulBeden || r.mamulBeden === "Tüm Bedenler");
      if (bedenli.length) {
        const varolan = bedenli.filter((r) => bedenler.length === 0 || bedenler.includes(r.mamulBeden));
        son = son.concat(varolan);
        const kapsanan = new Set(bedenli.map((r) => r.mamulBeden));
        const bedenAyni = bedenli.every((r) => kodEsit(r.beden || "", r.mamulBeden));
        bedenler.filter((b) => !kapsanan.has(b)).forEach((b) => {
          // Karşılıksız hedef bedeni (v1.570.0): kaynak satır = EN YAKIN beden (miktar ondan). Boy = numara ise aynı
          // numara; değilse geçmiş reçetelerde bu bedene verilmiş boy (kırmızı); o da yoksa açılmaz → turuncu kutu.
          const kaynakSatir = bedenli.find((r) => r.mamulBeden === enYakinBeden(bedenli.map((x) => x.mamulBeden), b)) || bedenli[bedenli.length - 1];
          if (bedenAyni) { son.push({ ...kaynakSatir, mamulBeden: b, beden: b }); return; }
          const gb = gecmisBedenOnerisi(bedenHarita, kaynakSatir.hammaddeUrunId, b);
          if (gb) { son.push({ ...kaynakSatir, mamulBeden: b, beden: gb, bedenGecmisten: true }); sonuc.bedenGecmisSayisi += 1; return; }
          bedenEksik.add(`${g[0].hammaddeAd || "?"} (${b})`);
        });
      }
      son.forEach((r) => {
        // Açıklama da karşılaştırılır (v1.568.0): hedefte Deri "Yüz" varken kaynaktaki Deri "Astar" atlanıyordu.
        temsilEdilen.add(receteKartAnahtari(r));
        if (zatenVar({ ...r, mamulRenk: mr })) { sonuc.atlanan += 1; return; }
        sonuc.eklenecekler.push({ ...r, mamulRenk: mr, eklemeId: yeniKimlik(r.eklemeId), eklemeTarihi });
      });
    });
  });
  sonuc.bedenEksikler = Array.from(bedenEksik);
  // İşçilik: şablondaki kuralın aynısı — hedefte boş olan dolar, dolu olan ezilmez.
  const isc = urundenSablonIsciligi(kaynak);
  // 7a (955): ücretler yalnız yetkili oturumda ve iki üründe de görünürken (yukarıdaki şablon kuralıyla aynı gerekçe).
  const ucretKopyala = !urunUcretGizliMi(hedef) && !urunUcretGizliMi(kaynak) && oturumUcretYazabilirMi();
  const pu = { ...(hedef.prosesUcretleri || {}) };
  if (ucretKopyala) Object.entries(isc.prosesUcretleri).forEach(([p, u]) => { if (u > 0 && !(pu[p] > 0)) { pu[p] = u; sonuc.iscilikSayisi++; } });
  if (sonuc.iscilikSayisi) sonuc.ekAlanlar.prosesUcretleri = pu;
  const ape = { ...(hedef.araProsesEklentileri || {}) };
  let n = 0;
  Object.entries(isc.araProsesEklentileri).forEach(([a, v]) => { if (ape[a] == null || (Array.isArray(ape[a]) && ape[a].length === 0)) { ape[a] = v; n++; } });
  if (n) sonuc.ekAlanlar.araProsesEklentileri = ape;
  const apu = { ...(hedef.araProsesUcretleri || {}) };
  let m = 0;
  if (ucretKopyala) Object.entries(isc.araProsesUcretleri).forEach(([id, u]) => { if (apu[id] == null) { apu[id] = u; m++; } });
  if (m) sonuc.ekAlanlar.araProsesUcretleri = apu;
  sonuc.iscilikSayisi += n;
  const ekp = receteEkProsesBirlestir(hedef.receteEkProsesler, isc.receteEkProsesler);
  if (ekp) { sonuc.ekAlanlar.receteEkProsesler = ekp; sonuc.ekProsesSayisi = ekp.length - (hedef.receteEkProsesler || []).length; }
  // ÜRÜNE ÖZEL PROSES SIRASI ve ARA PROSES CARİSİ (v1.744.306 — kullanıcı, 8 Aralık: "Evet, ikisi de kopyada taşınsın"; 27162 →
  // 27164'te ikisi de gelmiyordu). İşçilikteki kural: hedefte boş olan dolar, dolu olan ezilmez.
  //   · Sıra (`receteProsesSirasiOverride`, proses adı → tam sayı) BÜTÜN olarak taşınır: hedefin kendi sırası yoksa kaynağınki
  //     aynen yazılır; varsa hedefinki korunur (`prosesSirasiKorundu`). Proses proses karıştırmak iki prosese aynı yeri verebilirdi.
  //     Değerler Tanımlar'daki genel sırayla aynı ölçekte (145 `receteProsesYerineTasi`), hedefteki öbür prosesler Tanımlar sırasında.
  //   · Cari (`araProsesCariOverride`, ara proses kimliği → cari kimliği): hedefte o ara proses için cari seçilmemişse kaynağınki.
  // Şablon bu alanları TAŞIMAZ (kullanıcı yalnız kopya dedi).
  const kSira = kaynak.receteProsesSirasiOverride || {};
  const hSira = hedef.receteProsesSirasiOverride || {};
  const dolu = (o) => Object.values(o).some((x) => x != null && x !== "");
  sonuc.prosesSirasiKopyalandi = false;
  sonuc.prosesSirasiKorundu = false;
  if (dolu(kSira)) {
    if (!dolu(hSira)) { sonuc.ekAlanlar.receteProsesSirasiOverride = { ...kSira }; sonuc.prosesSirasiKopyalandi = true; }
    else if (JSON.stringify(kSira) !== JSON.stringify(hSira)) sonuc.prosesSirasiKorundu = true;
  }
  const apc = { ...(hedef.araProsesCariOverride || {}) };
  sonuc.araCariSayisi = 0;
  Object.entries(kaynak.araProsesCariOverride || {}).forEach(([id, c]) => {
    if (c == null || c === "" || (apc[id] != null && apc[id] !== "")) return;
    apc[id] = c; sonuc.araCariSayisi++;
  });
  if (sonuc.araCariSayisi) sonuc.ekAlanlar.araProsesCariOverride = apc;
  // Hiçbir renkte eşleşmeyen kartlar (hedefin rengi yoksa kopya zaten yapılmaz; liste de yazılmaz).
  sonuc.eslesmeBekleyen = [];
  if (hRenkler.length) {
    const kartlar = new Map();
    kRecete.forEach((r) => { const k = receteKartAnahtari(r); if (!kartlar.has(k)) kartlar.set(k, []); kartlar.get(k).push(r); });
    // Kaynakta ekranda tek kart = eklemeId + hammadde (145 `receteGrupla`); hedefteki karşılığı aynı kaynak kimliğine verilen yeni kimlik.
    const bek = receteEslesmeBekleyenEkle(hedef, kartlar, temsilEdilen, kaynak && kaynak.ad, (k, satirlar) => {
      const eid = satirlar[0].eklemeId;
      return { e: kimlikler.get(eid || "_") || null, g: eid ? `e:${eid}|${satirlar[0].hammaddeUrunId}` : `h:${satirlar[0].hammaddeUrunId}`, birlestir: true };
    });
    if (bek) { sonuc.ekAlanlar.receteEslesmeBekleyen = bek; sonuc.eslesmeBekleyen = bek.slice((hedef.receteEslesmeBekleyen || []).length); }
  }
  return sonuc;
}

// ================= REÇETE ONAYI (v1.634.0) =================
//
// Kullanıcı (10 Ekim): "mamul stok için reçete tam bitmeden üretim oluşturulamasın, reçete onay olsun, reçete
// onaysız üretim başlamasın". Eksik reçeteyle açılan üretimde eksik hammadde hiç düşülmüyor, fark ancak sayımda
// çıkıyordu (bkz. receteKapsamEksikleri). Kural:
//   • TAM: reçetede en az bir hammadde; her model rengi ve her beden her hammaddede kapsanmış (mevcut iki kapsam
//     denetimi); her satırın miktarı > 0; geçmişten hatırlanan (kırmızı) renk eşleşmesi kalmamış.
//   • ONAY: yalnız tam reçete onaylanır. Onay, reçetenin İMZASIYLA saklanır (`urun.receteOnay = { imza, onaylayan,
//     tarih }`, şema dışı alan → `ek`). Reçete onaydan sonra HANGİ YOLDAN değişirse değişsin (satır, renk/beden
//     eklenmesi, şablon, kopya) imza tutmaz ve onay kendiliğinden düşer — her düzenleme yoluna tek tek "onayı sil"
//     yazmak, unutulan bir yolda bayat onayla üretim açtırırdı.
//   • KAPI: yeni üretim (Üretim modülü + Tedarik Planlama) onaylı reçete ister. Açılmış üretimler, hurda telafisi ve
//     modelhane numunesi kapıdan geçmez: onlar ya karar verilmiş işin devamı ya da reçetesi henüz olmayan numune.
//
// İMZA: satırların ad/kimlik/işaret dışındaki alanları + model renk/beden kümesi + hammaddesiz prosesler. Hammadde
// ADI dışarıda: yeniden adlandırma reçeteyi değiştirmez (bağ kimlikle).
const RECETE_IMZA_DISI = new Set(["id", "eklemeId", "eklemeTarihi", "renkGecmisten", "renkOnayli", "hammaddeAd"]);
function receteImzasi(urun) {
  const satirlar = ((urun && urun.recete) || []).map((r) => JSON.stringify(
    Object.keys(r).filter((k) => !RECETE_IMZA_DISI.has(k) && r[k] !== undefined && r[k] !== null && r[k] !== "").sort().map((k) => [k, r[k]])
  )).sort();
  const varyant = Array.from(new Set(((urun && urun.variants) || []).map((v) => `${v.renk}|${v.beden}`))).sort();
  const metin = JSON.stringify([satirlar, varyant, ((urun && urun.receteEkProsesler) || []).slice().sort()]);
  // djb2 — kısa ve kararlı; güvenlik değil, değişiklik tespiti.
  let h = 5381;
  for (let i = 0; i < metin.length; i++) h = ((h * 33) ^ metin.charCodeAt(i)) >>> 0;
  return `${h.toString(36)}-${metin.length.toString(36)}`;
}

// Reçetenin neden "tam" olmadığını okunur cümlelerle döndürür (boş dizi = tam).
function receteEksikleri(urun, stok) {
  const recete = (urun && urun.recete) || [];
  if (recete.length === 0) return ["Reçetede hiç hammadde yok"];
  const eksikler = [];
  receteRenkKapsamEksikleri(urun, stok).forEach((e) =>
    eksikler.push(`${receteKartEtiketi(e)}${e.proses ? ` (${e.proses})` : ""}: ${e.eksikRenkler.join(", ")} rengi tanımsız`));
  const renkler = Array.from(new Set((urun.variants || []).map((v) => v.renk)));
  renkler.forEach((mr) => {
    const bedenler = (urun.variants || []).filter((v) => v.renk === mr).map((v) => v.beden); // sirasiz-tamam: yalnız kapsam denetimi, eksik listesi kendi sırasında
    receteKapsamEksikleri(urun, mr, bedenler).forEach((e) =>
      eksikler.push(`${mr} · ${e.hammaddeAd}${e.proses ? ` (${e.proses})` : ""}: ${e.eksikBedenler.join(", ")} bedeni eksik`));
  });
  const miktarsiz = recete.filter((r) => !r.kullanilmaz && !(Number(r.miktar) > 0));   // "bu renkte kullanılmaz" (v1.744.102): miktarı bilerek 0
  if (miktarsiz.length > 0) {
    const adlar = Array.from(new Set(miktarsiz.map((r) => r.hammaddeAd || "?")));
    eksikler.push(`Miktarı girilmemiş satır: ${adlar.join(", ")} (${miktarsiz.length} satır)`);
  }
  // Kopya / şablondan gelip hedefin hiçbir renginde eşleşmeyen hammadde (v1.744.304): kartı yok, ama tüketimi eksik — onay durur.
  receteEslesmeBekleyenleri(urun).forEach((b) =>
    eksikler.push(`${b.hammaddeAd || "?"}${b.proses ? ` (${b.proses})` : ""}${b.aciklama ? ` · ${b.aciklama}` : ""}: kopyadan geldi, hammadde rengi seçilmedi — kartın turuncu "eşleştir…" kutularından renk seçin ya da kartı silin`));
  const kirmizi = recete.filter((r) => r.renkGecmisten);
  if (kirmizi.length > 0) {
    const adlar = Array.from(new Set(kirmizi.map((r) => r.hammaddeAd || "?")));
    eksikler.push(`Geçmişten gelen (kırmızı) renk eşleşmesi onaylanmadı: ${adlar.join(", ")} — hücredeki ✓ ile onaylayın`);
  }
  return eksikler;
}

// Döner: { durum: "onayli" | "degisti" | "onaysiz" | "eksik", eksikler, onay }.
// "eksik" önce gelir: onay kaydı olsa bile tam olmayan reçete onaylı sayılmaz (ör. sonradan renk eklendi).
function receteOnayDurumu(urun, stok) {
  const eksikler = receteEksikleri(urun, stok);
  const onay = (urun && urun.receteOnay) || null;
  if (eksikler.length > 0) return { durum: "eksik", eksikler, onay };
  if (!onay || !onay.imza) return { durum: "onaysiz", eksikler, onay };
  if (onay.imza !== receteImzasi(urun) && onay.imza !== receteImzasi(receteKimlikEkleriCikar(urun, onay.kimlikEkleri, stok || []))) return { durum: "degisti", eksikler, onay };
  return { durum: "onayli", eksikler, onay };
}
// A3-R2 (v1.744.904) — MODEL 1 ONAYI KİMLİK EKİYLE BAYATLAMAZ. Neden bayatlıyordu: onay imzası (receteImzasi; sunucuda 174 pln_recete_ozet)
// satırın id / eklemeId / ad işaretleri dışındaki BÜTÜN alanlarını özetler; model 2 doğrulaması satıra prosesId / birimId / renkId …
// eklediğinde içerik aynı kaldığı hâlde imza değişiyor, plan "reçete değişti" diye yeniden onay istiyordu. Çözüm onayı kaldırmaz:
// sunucu (stk2_recete_dogrula) yalnız ONAY TAZEYKEN ve doğrulamanın bütün yazmaları davranışı değiştirmeyen kimlik ekiyse eklenenleri
// `receteOnay.kimlikEkleri = [{satir_id, alan, deger}]` olarak kaydeder. Burada imza, o alanlar AYNI DEĞERLE duruyorsa çıkarılarak yeniden
// hesaplanır: aynıysa onay geçerli. Ekten sonra gerçek içerik değişirse (miktar, renk, proses adı, satır ekleme / silme) ya da kimlik başka
// bir değere çevrilirse imza yine tutmaz → "değişti" (onay gerekir). Saf işlev.
// A3-E3 netleştirmesi (kullanıcı: "Model 1 onayını koruyan yalnız kimlik ekleme istisnası, anlamı değiştirmeyen eşlemeyle sınırlı olsun;
// farklı varyanta yönlendirme eski onayı korumasın"): renk / ölçü eki ancak satırın ADIYLA bulunan TEK varyantı gösteriyorsa çıkarılır
// (`receteKimlikEkiAnlamKorur`). Bir ek bile tutmazsa HİÇBİRİ çıkarılmaz → imza tutmaz → "değişti" (onay yenilenmeli). Sunucu da aynı
// kuralla yazar (stk2_recete_dogrula + stk2_a3r_varyant_esdeger) ve uygulamanın bu listeye kendisi ek yazmasını reddeder (M2284).
function receteKimlikEkiAnlamKorur(urun, satir, ek, stok) {
  if (!ek || !satir) return false;
  if (ek.alan === "prosesId" || ek.alan === "birimId") return true;   // model 1 okumaz; ad tutarlılığı ve tek kayıt sunucuda denetlenir
  const nrm = (s) => kimlikAdAnahtari(s || "");
  const yer = (s) => stokV2YerTutucuMu(s);
  const varyantlar = (id) => (((stok || []).find((x) => x && x.id === id) || {}).variants || []).filter(Boolean);
  if (ek.alan === "renkId" || ek.alan === "olcuId") {
    const vs = varyantlar(satir.hammaddeUrunId).map((v) => ({ ...v, renkId: v.renkId || v.renkKimlik || null }));
    const adla = vs.filter((v) => (yer(satir.renk) || nrm(v.renk) === nrm(satir.renk)) && (yer(satir.beden) || nrm(v.beden) === nrm(satir.beden)));
    const kimlikle = vs.filter((v) => (!satir.renkId || v.renkId === satir.renkId) && (!satir.olcuId || v.olcuId === satir.olcuId));
    const adlaIdler = new Set(adla.map((v) => `${v.renkId || ""}|${v.olcuId || ""}`));
    return adlaIdler.size === 1 && kimlikle.length >= 1 && kimlikle.every((v) => adlaIdler.has(`${v.renkId || ""}|${v.olcuId || ""}`));
  }
  if (ek.alan === "mamulRenkId" || ek.alan === "mamulOlcuId") {
    const renk = ek.alan === "mamulRenkId";
    const ad = renk ? satir.mamulRenk : satir.mamulBeden;
    const ids = new Set(((urun && urun.variants) || []).filter((v) => v && !yer(ad) && nrm(renk ? v.renk : v.beden) === nrm(ad))
      .map((v) => (renk ? v.renkId : v.olcuId)).filter(Boolean));
    return ids.size === 1 && ids.has(ek.deger);
  }
  return false;
}
function receteKimlikEkleriCikar(urun, ekler, stok) {
  if (!urun || !Array.isArray(ekler) || ekler.length === 0) return urun;
  if (stok !== undefined) {
    const satirlar = new Map(((urun && urun.recete) || []).filter((r) => r && r.id).map((r) => [r.id, r]));
    if (!ekler.every((e) => e && receteKimlikEkiAnlamKorur(urun, satirlar.get(e.satir_id), e, stok))) return urun;
  }
  const bySatir = new Map();
  ekler.forEach((e) => { if (e && e.satir_id && e.alan) { if (!bySatir.has(e.satir_id)) bySatir.set(e.satir_id, []); bySatir.get(e.satir_id).push(e); } });
  return { ...urun, recete: (urun.recete || []).map((r) => {
    const l = r && r.id ? bySatir.get(r.id) : null;
    if (!l) return r;
    const y = { ...r };
    l.forEach((e) => { if (y[e.alan] === e.deger) delete y[e.alan]; });
    return y;
  }) };
}

// Üretim açma kapısı: sorun yoksa null, varsa kullanıcıya gösterilecek cümle.
// Testlerde `window.__receteOnaySerbest` kapıyı açar (çevrimdışı kilitteki `__cevrimdisiSerbest` gibi): eski
// senaryoların tohum reçeteleri bilerek eksik (kapsam uyarılarını ölçüyorlar). Kapıyı ölçen senaryo bunu kapatır.
// SATIN ALINAN ÜRÜN (v1.744.29 — kullanıcı: "ürün stok kartında tedarikçi ekleyelim ve satın aldığımız ürünler için reçete
// olmasın"). Mamul kartındaki AYRI işaret (`satinAlinan`, `ek` alanında saklanır): tedarikçiden hazır alınıp satılan model.
// Reçetesi yoktur, ÜRETİLMEZ: siparişte reçete uyarısı çıkmaz, stok kartında Reçete / Maliyet / Kapasite gizlenir, planlamada
// satın almaya gider. İşaret yalnız mamulde anlamlı (hammadde zaten satın alınır). Tek yerde: her ekran bunu sorar.
function satinAlinanMi(urun) {
  return !!(urun && urun.kategori === "Mamul" && urun.satinAlinan);
}

// ÜRETİM AÇILIŞINDA REÇETE ↔ RENK BAĞI (v1.744.94 — AÇIK-4, canlı bulgu: silinen 10001 üretimi açıldığında reçetede Bordo Süet'e uyan satır
// yoktu; üretim tek "Üretim" adımı aldı ve teslimleri hammaddesiz yalnız mamul yazdı). Kullanıcı: "Üründe reçete varsa fakat seçilen renge
// uygun satır yoksa üretim açılışı engellensin; eksik bağlantı açıkça gösterilsin. Gerçekten reçetesiz ürünlerin mevcut akışı korunsun."
// Satır sayımı sunucunun (Paket R sürüm 13, KR095) sayımıyla aynı: hammaddesi seçili VE kayıtlı (stokta kartı olan) satır. Renk uyumu
// tüketimle AYNI işlevden (`receteSatiriMamulRenginde`, kimlik esaslı; kimlik bilinmiyorsa ad). Sorun yoksa null, varsa kullanıcı cümlesi.
// Reçetesiz ürün (sayılacak satır yok) → null: o ürünün bugünkü akışı (reçete onay kapısı, tek "Üretim" adımı) değişmez.
function uretimReceteRenkEksigi(urun, renk, renkId, stok) {
  if (!urun) return null;
  const kayitli = (id) => !stok || (stok || []).some((p) => p && p.id === id);
  const satirlar = (urun.recete || []).filter((r) => r && r.hammaddeUrunId && kayitli(r.hammaddeUrunId));
  if (satirlar.length === 0) return null;
  if (satirlar.some((r) => receteSatiriMamulRenginde(r, urun.id, renk, renkId))) return null;
  const renkler = Array.from(new Set(satirlar.map((r) => (r.mamulRenk && String(r.mamulRenk).trim()) || "(mamul rengi boş)")));
  // Aynı ADLI satır var ama kimlik başka bir renk kaydını gösteriyor: adı aynı göründüğü için kullanıcı "satır var" sanır — ayrıca söylenir.
  const adiAyni = satirlar.some((r) => kimlikAdAnahtari(r.mamulRenk) === kimlikAdAnahtari(renk));
  return `${urun.ad || "Ürün"}: reçetede "${renk}" rengine bağlı satır yok — üretim açılamaz. Reçetedeki mamul renkleri: ${renkler.join(", ")}.`
    + (adiAyni ? ` Reçetedeki "${renk}" satırları aynı adlı BAŞKA bir renk kaydına bağlı (kimlik farklı).` : "")
    + " Ürün kartı › Reçete'de bu rengin satırlarını ekleyin.";
}

function uretimReceteKapisi(urun, stok) {
  if (!urun) return "Ürün bulunamadı";
  // Satın alınan ürün reçete onay serbestisinden ÖNCE: test kısayolu da onu üretime sokmasın.
  if (satinAlinanMi(urun)) return `${urun.ad || "Ürün"}: satın alınan ürün (reçetesiz) — üretim açılmaz, satın almaya gönderin`;
  if (typeof window !== "undefined" && window.__receteOnaySerbest) return null;
  const d = receteOnayDurumu(urun, stok);
  if (d.durum === "onayli") return null;
  const ad = urun.ad || "Ürün";
  if (d.durum === "eksik") return `${ad}: reçete tamamlanmadan üretim açılamaz — ${d.eksikler[0]}${d.eksikler.length > 1 ? ` (+${d.eksikler.length - 1} eksik daha)` : ""}`;
  if (d.durum === "degisti") return `${ad}: reçete onaydan sonra değişti — üretim için reçeteyi yeniden onaylayın`;
  return `${ad}: reçete onaylanmadan üretim açılamaz — ürün kartında Reçete sekmesinden onaylayın`;
}

// ═══ A3-R2: REÇETE KİMLİKLERİ — SEÇİM KİMLİKLE, KAYITTA ADDAN TÜRETME YOK (v1.744.904, yalnız yerel model-2 dalı) ═══
// Kullanıcı kararı (12 Aralık, 8. tur): "Yeni satırda proses ve birim kimlikle seçilsin. Addan proses kimliği bulma kalıcı yöntem olmasın.
// Ürün kartı ve Modelhane aynı doğrulamayı kullansın. Eksik kimlikli kayıt taslak olarak tutulabilir; fakat doğrulanmış reçete gibi
// gösterilmesin ve üretimde kullanılamasın."
//  * Ürün kartı ve Modelhane yeni satırda prosesi listeden KİMLİKLE seçer (seçeneğin değeri kimlik, ad yalnız gösterim) ve birimi
//    hammaddenin birimine uyan Tanımlar birimlerinden kimlikle seçer (`receteBirimAdaylari`). 903'teki "kayıt sınırında addan damga"
//    KALDIRILDI: `receteKimlikDamgasi` artık YALNIZ bayat kimliği siler (adı değişen satırın eski prosesId / birimId'si, Tanımlar'da
//    olmayan ya da adı tutmayan kimlik). Kimliği eksik satır TASLAK kalır — sunucu kaydı kabul eder, reçete doğrulanamaz ve üretimde
//    kullanılamaz (stk2_recete_durum: taslak; stk2_recete_ihtiyac: hata). Eksikler doğrulama ekranında adaylarıyla gösterilir.
//  * Ortak doğrulama: iki ekran da sunucunun `stk2_recete_on_denetim` (kayıt öncesi, salt okur) ve `stk2_recete_durum` (kayıtlı ürün)
//    işlevlerini kullanır; istemcide ayrı bir ad eşleme kuralı yok. `receteKimlikEksikleri` yalnız ekranın anında gösterdiği yerel
//    özettir (kimlik boş / Tanımlar'da yok / adı tutmuyor) — karar sunucunundur.
// Saf işlevler.
function receteProsesKayitlari(prosesler, araProsesler) {
  return [...(prosesler || []).map((p) => ({ ...p, ara: false })), ...(araProsesler || []).map((p) => ({ ...p, ara: true }))].filter((p) => p && p.id);
}
// Hammaddenin birim ADINA uyan Tanımlar birimleri (ad ya da kısa ad). Seçenek değeri kimlik; tek aday olsa da ekranda seçili GÖRÜNÜR
// (kullanıcı hangi kaydın yazılacağını görür) — birden çoksa boş başlar, kullanıcı seçer.
function receteBirimAdaylari(birimler, birimAd) {
  const a = kimlikAdAnahtari(birimAd);
  if (!a) return [];
  return (birimler || []).filter((b) => b && b.id && (kimlikAdAnahtari(b.ad) === a || kimlikAdAnahtari(b.kisa) === a));
}
function receteKimlikEksikleri(satir, { prosesler, araProsesler, birimler } = {}) {
  const e = [];
  if (!satir) return e;
  const kayitlar = receteProsesKayitlari(prosesler, araProsesler);
  if (String(satir.proses || "").trim()) {
    const k = satir.prosesId && kayitlar.find((p) => p.id === satir.prosesId);
    if (!satir.prosesId) e.push({ alan: "prosesId", neden: "proses kimliği yok" });
    else if (!k) e.push({ alan: "prosesId", neden: "proses kimliği Tanımlar'da yok" });
    else if (kimlikAdAnahtari(k.ad) !== kimlikAdAnahtari(satir.proses)) e.push({ alan: "prosesId", neden: "proses kimliği adıyla tutmuyor" });
  }
  const b = satir.birimId && (birimler || []).find((x) => x.id === satir.birimId);
  if (!satir.birimId) e.push({ alan: "birimId", neden: "birim kimliği yok" });
  else if (!b) e.push({ alan: "birimId", neden: "birim kimliği Tanımlar'da yok" });
  else if (satir.birim && kimlikAdAnahtari(b.ad) !== kimlikAdAnahtari(satir.birim) && kimlikAdAnahtari(b.kisa) !== kimlikAdAnahtari(satir.birim))
    e.push({ alan: "birimId", neden: "birim kimliği adıyla tutmuyor" });
  return e;
}
// Bayat kimlik temizliği (kayıt sınırı; 152 StokModule onSave). Ad→kimlik YAZMAZ. Yalnız değişen / yeni satıra bakar:
//  * proses adı boşsa prosesId silinir; prosesId Tanımlar'da yoksa ya da adı satırın prosesiyle tutmuyorsa silinir (adı değişti → bayat);
//  * birim adı değişen satırda birimId silinir;
//  * receteEkProsesKimlik: listede olmayan ad ya da adı tutmayan kimlik silinir; eksik ad için kimlik ÜRETİLMEZ;
//  * araProsesAsilKimlik: bağı kalmayan asıl adın girdisi ve adı tutmayan kimlik silinir.
// Kimliği silinen satır taslak olur (sunucu kabul eder, doğrulama ekranı adaylarla gösterir). `eski` yoksa bütün satırlar yeni sayılır.
function receteKimlikDamgasi(urun, eski, prosesler, araProsesler) {
  if (!urun) return urun;
  const kayitlar = receteProsesKayitlari(prosesler, araProsesler);
  const idOk = (id, ad, liste = kayitlar) => !!id && liste.some((p) => p.id === id && kimlikAdAnahtari(p.ad) === kimlikAdAnahtari(ad));
  const eskiSatir = new Map(((eski && Array.isArray(eski.recete)) ? eski.recete : []).filter((r) => r && r.id).map((r) => [r.id, r]));
  const ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let degisti = false;
  const recete = Array.isArray(urun.recete) ? urun.recete.map((r) => {
    if (!r) return r;
    const o = r.id ? eskiSatir.get(r.id) : null;
    if (o && ayni(o, r)) return r;                                      // değişmeyen satır
    const y = { ...r };
    if (!String(y.proses || "").trim() || (y.prosesId && !idOk(y.prosesId, y.proses))) delete y.prosesId;
    if (y.birimId && o && String(o.birim || "") !== String(y.birim || "")) delete y.birimId;
    if (!ayni(y, r)) degisti = true;
    return y;
  }) : urun.recete;
  const ekler = {};
  if (urun.receteEkProsesKimlik && typeof urun.receteEkProsesKimlik === "object") {
    const ana = (prosesler || []).filter((p) => p && p.id);
    const adlar = new Set((urun.receteEkProsesler || []).map((x) => String(x || "").trim()).filter(Boolean));
    const yeni = {};
    Object.entries(urun.receteEkProsesKimlik).forEach(([ad, id]) => { if (adlar.has(ad) && idOk(id, ad, ana)) yeni[ad] = id; });
    if (!ayni(yeni, urun.receteEkProsesKimlik)) ekler.receteEkProsesKimlik = yeni;
  }
  if (urun.araProsesAsilKimlik && typeof urun.araProsesAsilKimlik === "object") {
    const ana = (prosesler || []).filter((p) => p && p.id);
    const bagli = urun.araProsesEklentileri || {};
    const yeni = {};
    Object.entries(urun.araProsesAsilKimlik).forEach(([ad, id]) => {
      const v = bagli[ad];
      if ((Array.isArray(v) ? v.length : !!v) && idOk(id, ad, ana)) yeni[ad] = id;
    });
    if (!ayni(yeni, urun.araProsesAsilKimlik)) ekler.araProsesAsilKimlik = yeni;
  }
  // A3-E3 netleştirmesi: «malzeme gerektirmez» işareti yalnız bağlı ara proses için anlamlı; bağı kalkanın işareti silinir.
  if (Array.isArray(urun.araProsesMalzemesiz)) {
    const bagliIdler = new Set(Object.keys(urun.araProsesEklentileri || {}).flatMap((ad) => araProsesIdleri(urun, ad)));
    const yeni = urun.araProsesMalzemesiz.filter((id) => bagliIdler.has(id));
    if (yeni.length !== urun.araProsesMalzemesiz.length) ekler.araProsesMalzemesiz = yeni;
  }
  if (!degisti && !Object.keys(ekler).length) return urun;
  return { ...urun, ...(degisti ? { recete } : {}), ...ekler };
}
// A3-E3 netleştirmesi — ARA PROSES «MALZEME GEREKTİRMEZ» AÇIK TANIMI (kullanıcı: "Satırı olmayan ara proses, sırf satırı yok diye
// malzemesiz sayılmasın; açık 'malzeme gerektirmez' tanımı bulunsun"). Ürünün `araProsesMalzemesiz` listesi (ara proses KİMLİKLERİ). Sunucu
// (stk2_a3r_icerik_cekirdek) aynı kuralı uygular: bağlı ara prosesin ya reçete satırı olur ya da bu listede işaretlenir; ikisi birden olamaz.
// Satır ara prosese prosesId'siyle (yoksa adıyla — model 1) bağlıdır.
function araProsesSatiriVar(urun, araId, araAd) {
  return ((urun && urun.recete) || []).some((r) => r && r.hammaddeUrunId && (r.prosesId ? r.prosesId === araId : (araAd && r.proses === araAd)));
}
// Bağlı olup satırı da işareti de olmayan ara prosesler (taslak gösterimi için) → [{ id, ad }].
function araProsesMalzemeTanimsizlari(urun, araProsesler) {
  const isaret = new Set((urun && Array.isArray(urun.araProsesMalzemesiz)) ? urun.araProsesMalzemesiz : []);
  const ids = Object.keys((urun && urun.araProsesEklentileri) || {}).flatMap((ad) => araProsesIdleri(urun, ad));
  return ids.filter((id) => !isaret.has(id)).map((id) => ({ id, ad: ((araProsesler || []).find((a) => a.id === id) || {}).ad || id }))
    .filter((x) => !araProsesSatiriVar(urun, x.id, x.ad));
}

// Bir proses grubunun (kart / proses başlığı) asıl proses kimliği: grubun satırlarında yazılı TEK kimlik ya da hammaddesiz prosesin
// kimliği. Satırlarda kimlik yoksa / birden çoksa null — ara proses bağı o zaman kimliksiz yazılır (taslak), sunucu adayı gösterir.
function receteGrupProsesKimligi(urun, prosesAd) {
  const ids = new Set((urun && urun.recete || []).filter((r) => r && (r.proses || "") === prosesAd && r.prosesId).map((r) => r.prosesId));
  if (ids.size === 1) return [...ids][0];
  if (ids.size === 0 && urun && urun.receteEkProsesKimlik && urun.receteEkProsesKimlik[prosesAd]) return urun.receteEkProsesKimlik[prosesAd];
  return null;
}
