// Bir tarih değerinin ÜST SINIRINI verir.
//
// Cari hareketleri tarihi GÜN bazlı saklar ("2026-08-27"), stok hareketleri ise tam zaman damgası
// ("2026-08-27T16:45:00Z"). İkisini doğrudan karşılaştırmak, aynı gün öğleden sonra yapılmış bir
// üretim girişini "teslimden sonra" saydırıyordu — çünkü gün bazlı değer gece yarısına denk gelir.
// Bu yüzden gün bazlı bir tarih, o günün SONU olarak ele alınır.
// =============================================================================================
// REZERVASYON TÜKETİMİ
//
// Bir hammadde, belirli bir satış siparişi için satın alındığında alış kaleminde bir rezervasyon
// kaydı oluşur: { siparisId, siparisNo, miktar }. Bu kayıt teslim alındığında "yolda" olmaktan
// çıkar ama AÇIK kalır — malzeme stokta durur ve hâlâ o sipariş içindir.
//
// Eksik olan, tüketim tarafıydı: üretim hammaddeyi tükettiğinde rezervasyona dokunulmuyordu.
// Bu yüzden bir rezervasyonun gerçekten kullanılıp kullanılmadığı hiçbir yerde görünmüyor,
// başka bir siparişin üretimi rezerveli malzemeyi yediğinde de iz kalmıyordu.
//
// Çözüm: rezervasyon kaydına `tuketilen` alanı eklenir. kalan = miktar − tuketilen.
// Kalan sıfırlanınca rezervasyon KAPANMIŞ olur.
//
// KARARLAR (bkz. konuşma):
//  · FIFO — birden fazla açık rezervasyon varsa en ESKİ alıştan düşülür; maliyet takibiyle tutarlı.
//  · Tüketim rezervasyonu aşarsa ENGELLENMEZ, yalnızca uyarılır. Atölyede fire gerçektir ve işi
//    durdurmak yanlış olur; aşan kısım "rezervasyonsuz tüketim" olarak işaretlenir.
//  · Kısmi teslimde bile tüketime izin verilir (stok eksiye düşebilir) — malzeme gelmeden üretimi
//    kilitlemek, atölyenin fiilen çalışma biçimine aykırı.
const rezervasyonKalan = (r) => Math.max(0, (r.miktar || 0) - (r.tuketilen || 0));

// GEÇERLİ REZERVASYONLAR (v1.713.0 — kullanıcı: "üretimi ben sildim bilerek, sorunum hatanın çıkması"). Üretim silinince
// silme zinciri rezervasyonunu da siler (076); ama rezervasyon defteri bütün liste hâlinde yazılan bir tablo ve başka bir
// yazma (iş verme, teslim, planlama) bayat kapanış listesiyle silinmiş üretimin satırlarını geri getirebiliyor — kullanıcıda
// üretim 10033 yokken 136 birimlik talebi duruyordu, Deri "3016 açık" gösteriyordu. Talep ARTIK TÜRETİLİR: üretim
// numarası taşıyan rezervasyon, o üretim listede yoksa kapanmış sayılır ve hiçbir ekranda talebe girmez (karşılanan
// sayacında v1.367.0'da yapılan geçişin aynısı). Ham defter yazma yollarında ve veri denetiminde olduğu gibi kalır;
// denetim yetimleri bildirir, kullanıcı isterse tek düğmeyle siler. Saf; birim testi `birim-gecerli-rezervasyon`.
function gecerliRezervasyonlar(rezervasyonlar, uretimListesi) {
  const nolar = new Set((uretimListesi || []).map((u) => u && String(u.siparisNo)));
  const liste = rezervasyonlar || [];
  const sonuc = liste.filter((r) => r && (!r.uretimNo || nolar.has(String(r.uretimNo))));
  return sonuc.length === liste.length ? liste : sonuc;
}

// =============================================================================================
// REZERVASYON KARŞILAMA
//
// Rezervasyon bir TALEPTİR; stok ise ARZ. İkisi ayrı büyüklüklerdir ve talep arzı aşabilir —
// aşması normaldir, satın almayı zaten o aşım tetikler.
//
// Bu fonksiyon talepleri stoğa dağıtır:
//   · Sıra TARİHE göre — önce rezerve eden sipariş önce karşılanır. Sonradan gelen bir sipariş,
//     önce söz verilmiş malı alamaz.
//   · Yoldaki alışlar da arz sayılır ama AYRI: o siparişe özel gelen mal yalnızca o talebi karşılar,
//     genel havuza girmez.
//   · Karşılanamayan kısım "açık"tır — satın alınması gereken miktar budur.
//
// Dönüş: { stok, talepler: [{...rez, karsilanan, yolda, acik}], toplamTalep, stoktanKarsilanan,
//          yoldaToplam, acikToplam, serbestStok }
// "Standart" / "" / null AYNI varyant (v1.639.0, denetim): varyant `stokAnahtarNrm` ile bulunurken defter ve alış
// kalemleri birebir karşılaştırılıyordu — "" kayıtlı varyanta bakınca talep 0 / açık 0 çıkıyordu.
function ayniVaryantMi(renk1, beden1, renk2, beden2) {
  return stokAnahtarNrm(renk1) === stokAnahtarNrm(renk2) && stokAnahtarNrm(beden1) === stokAnahtarNrm(beden2);
}

// ORTAK ÇEKİRDEK (Planlama bütünlüğü, 4 Aralık): `ihtiyac` (056 `ortakIhtiyacHesapla` sonucu) verilirse defterdeki her talep, sahibinin
// o hammaddedeki KALAN ihtiyacıyla sınırlanır (kart ve MRP ile aynı sayı); aşan kısım `fazlaRezerve` (ihtiyaç kalmadı — serbest
// bırakılabilir) olarak ayrıca döner, stoktan pay almaz. Verilmezse eski davranış (talep = defter kalanı). Her iki durumda EKSİ STOK
// dağıtılmaz: önceden `kalanStok` eksi başlıyor, talebe eksi "karşılanan" yazılıyor, açık büyüyordu (220 / 230'daki eksi stok kuralı).
function rezervasyonKarsilama(urunId, renk, beden, tumSiparisler, stokRez, stokListesi, ihtiyac) {
  // U1 (v1.744.979, 045b): D1'de stok / ayrılan / serbest / ihtiyaç yeni modelin görünümlerinden — eski defter FIFO'su çalışmaz.
  // Eşleşme yoksa ya da okunamadıysa SIFIR + işaret (eski donmuş sayı "güncel" diye gösterilmez). D0'da bu dal hiç girmez.
  if (stk2OkumaD1Mi()) return stk2StokDurumu(urunId, renk, beden, tumSiparisler) || stk2EslesmeyenStokDurumu();
  const urun = (stokListesi || []).find((p) => p.id === urunId);
  // `stokAnahtarNrm` (v1.493.0): reçete renksiz hammaddeyi "Standart" yazar, hammaddenin kaydı ""
  // olabilir — birebir karşılaştırmada stok 0 görünüyordu (MRP 230, planlama 335, reçete 055 aynı).
  const varyant = urun ? (urun.variants || []).find((v) => stokAnahtarNrm(v.renk) === stokAnahtarNrm(renk) && stokAnahtarNrm(v.beden) === stokAnahtarNrm(beden)) : null;
  const stok = varyant ? varyant.miktar : 0;

  // Talepler: stok rezervasyon defteri (üretim kararında yazılan tam ihtiyaç).
  const tavan = new Map();   // talepId → kalan ihtiyaç (defter satırları tarih sırasıyla tüketir)
  const talepler = (stokRez || [])
    .filter((r) => r.urunId === urunId && ayniVaryantMi(r.renk, r.beden, renk, beden) && rezervasyonKalan(r) > 0)
    .sort((a, b) => String(a.tarih).localeCompare(String(b.tarih)))
    .map((r) => {
      const defter = rezervasyonKalan(r);
      if (!ihtiyac) return { ...r, kalan: defter, defterKalan: defter, fazlaRezerve: 0 };
      const { talepId, ihtiyac: ih } = ihtiyac.defterIhtiyaci(r);
      const anahtar = talepId || "yok";
      if (!tavan.has(anahtar)) tavan.set(anahtar, talepId ? ih : 0);
      const kalan = stokYuvarla(Math.min(defter, tavan.get(anahtar)));
      tavan.set(anahtar, stokYuvarla(tavan.get(anahtar) - kalan));
      return { ...r, kalan, defterKalan: defter, fazlaRezerve: stokYuvarla(defter - kalan), kalanIhtiyac: talepId ? ih : 0 };
    });

  // Sipariş bazında yoldaki (teslim alınmamış) alış rezervasyonları — o talebe özel arz.
  const yoldaHaritasi = {};
  (tumSiparisler || []).forEach((s) => {
    if (s.tip !== "Alış" || s.durum === "İptal") return;
    (s.kalemler || []).forEach((k) => {
      if (k.urunId !== urunId || !ayniVaryantMi(k.renk, k.beden, renk, beden)) return;

      // YOLDAKİ MİKTAR ORANLA DEĞİL, FIFO PAYLAŞTIRMAYLA HESAPLANIR.
      //
      // Eskiden kalemin teslim oranı (karsilanan / miktar) rezervasyonların her birine ÇARPAN
      // olarak uygulanıyordu. Bu, çift/adet gibi BÖLÜNMEZ birimlerde küsurat üretiyordu:
      // ekranda "beklenen serbest 15.87", "açık 3.87" gibi sayılar çıkıyordu — yarım taban diye
      // bir şey yok. Kullanıcının bildirdiği belirti buydu.
      //
      // Doğrusu: kalemin HENÜZ GELMEMİŞ miktarı (miktar − karsilanan) bir havuzdur; rezervasyonlara
      // sırayla dağıtılır. Teslim alınan kısım zaten STOK sütununda sayılıyor, ikinci kez
      // düşülmemeli. Sonuç her zaman tam sayı kalır (girdiler tam sayıysa).
      let kalemBekleyen = stokYuvarla(Math.max(0, (k.miktar || 0) - (k.karsilanan || 0)));
      (k.rezervasyonlar || []).forEach((r) => {
        if (kalemBekleyen <= 0) return;
        const kalan = rezervasyonKalan(r);
        if (kalan <= 0) return;
        const yolda = Math.min(kalan, kalemBekleyen);
        kalemBekleyen = stokYuvarla(kalemBekleyen - yolda);
        yoldaHaritasi[r.siparisId] = stokYuvarla((yoldaHaritasi[r.siparisId] || 0) + yolda);
      });
    });
  });

  let kalanStok = Math.max(0, stok);   // eksi stok dağıtılmaz (kayıt sorunu; `stokEksi` ile ayrıca döner)
  const sonuc = talepler.map((t) => {
    const stoktan = Math.min(kalanStok, t.kalan);
    kalanStok = stokYuvarla(kalanStok - stoktan);
    const kalanTalep = stokYuvarla(t.kalan - stoktan);
    const yolda = Math.min(yoldaHaritasi[t.siparisId] || 0, kalanTalep);
    yoldaHaritasi[t.siparisId] = stokYuvarla((yoldaHaritasi[t.siparisId] || 0) - yolda);
    return { ...t, karsilanan: stoktan, yolda, acik: stokYuvarla(kalanTalep - yolda) };
  });

  return {
    stok,
    stokEksi: stok < 0,
    ortakHesap: !!ihtiyac,
    fazlaRezerveToplam: stokYuvarla(sonuc.reduce((s, t) => s + (t.fazlaRezerve || 0), 0)),
    talepler: sonuc,
    toplamTalep: stokYuvarla(sonuc.reduce((s, t) => s + t.kalan, 0)),
    stoktanKarsilanan: stokYuvarla(sonuc.reduce((s, t) => s + t.karsilanan, 0)),
    yoldaToplam: stokYuvarla(sonuc.reduce((s, t) => s + t.yolda, 0)),
    acikToplam: stokYuvarla(sonuc.reduce((s, t) => s + t.acik, 0)),
    serbestStok: stokYuvarla(kalanStok),
  };
}


// Bir satış siparişinin, belirli bir hammadde+renk+beden için AÇIK rezervasyonlarını, en eski
// alıştan başlayarak sıralı döndürür.
function acikRezervasyonlar(satisSiparisId, hammaddeUrunId, renk, beden, tumSiparisler) {
  const sonuc = [];
  (tumSiparisler || []).forEach((s) => {
    if (s.tip !== "Alış" || s.durum === "İptal") return;
    (s.kalemler || []).forEach((k) => {
      if (k.urunId !== hammaddeUrunId || !ayniVaryantMi(k.renk, k.beden, renk, beden)) return;
      (k.rezervasyonlar || []).forEach((r, i) => {
        if (r.siparisId !== satisSiparisId) return;
        if (rezervasyonKalan(r) <= 0) return;
        sonuc.push({ alisId: s.id, alisNo: s.siparisNo, alisTarihi: s.tarih || "", kalemId: k.id, index: i, kalan: rezervasyonKalan(r) });
      });
    });
  });
  // FIFO: en eski alış önce. Tarih eşitse sipariş numarası ayırıcı olur.
  sonuc.sort((a, b) => String(a.alisTarihi).localeCompare(String(b.alisTarihi)) || String(a.alisNo).localeCompare(String(b.alisNo)));
  return sonuc;
}

// Verilen miktarı, o satış siparişinin açık rezervasyonlarından FIFO ile düşer.
// Dönüş: { yeniSiparisler, dusulen, rezervasyonsuz, kapananlar }
// `yon` = -1 tüketim, +1 geri alma (geri almada `tuketilen` azaltılır).
function rezervasyonTuket(tumSiparisler, satisSiparisId, hammaddeUrunId, renk, beden, miktar, yon = -1) {
  const bos = { yeniSiparisler: tumSiparisler, dusulen: 0, rezervasyonsuz: miktar, kapananlar: [] };
  if (!satisSiparisId || !(miktar > 0)) return bos;

  if (yon > 0) {
    // GERİ ALMA: tüketilmiş payları serbest bırakır. Bu adım atlanırsa, geri alınan bir üretimin
    // rezervasyonu kapalı görünmeye devam eder ve malzeme "kullanılmış" sayılır.
    let kalanIade = miktar;
    const yeni = (tumSiparisler || []).map((s) => {
      if (kalanIade <= 0 || s.tip !== "Alış") return s;
      let sDegisti = false;
      const kalemler = (s.kalemler || []).map((k) => {
        if (kalanIade <= 0) return k;
        if (k.urunId !== hammaddeUrunId || !ayniVaryantMi(k.renk, k.beden, renk, beden)) return k;
        if (!Array.isArray(k.rezervasyonlar)) return k;
        let kDegisti = false;
        const rez = k.rezervasyonlar.map((r) => {
          if (kalanIade <= 0 || r.siparisId !== satisSiparisId) return r;
          const iade = Math.min(r.tuketilen || 0, kalanIade);
          if (iade <= 0) return r;
          kalanIade = stokYuvarla(kalanIade - iade);
          kDegisti = true; sDegisti = true;
          return { ...r, tuketilen: stokYuvarla((r.tuketilen || 0) - iade) };
        });
        return kDegisti ? { ...k, rezervasyonlar: rez } : k;
      });
      return sDegisti ? { ...s, kalemler } : s;
    });
    return { yeniSiparisler: yeni, dusulen: miktar - kalanIade, rezervasyonsuz: kalanIade, kapananlar: [] };
  }

  const acik = acikRezervasyonlar(satisSiparisId, hammaddeUrunId, renk, beden, tumSiparisler);
  if (acik.length === 0) return bos;

  // Hangi kayıttan ne kadar düşüleceğini önce planla, sonra tek geçişte uygula.
  let kalanIhtiyac = miktar;
  const plan = new Map(); // "alisId|kalemId|index" -> dusulecek
  const kapananlar = [];
  acik.forEach((a) => {
    if (kalanIhtiyac <= 0) return;
    const dus = Math.min(a.kalan, kalanIhtiyac);
    plan.set(`${a.alisId}|${a.kalemId}|${a.index}`, dus);
    kalanIhtiyac = stokYuvarla(kalanIhtiyac - dus);
    if (dus >= a.kalan - 0.0001) kapananlar.push(a.alisNo);
  });

  const yeniSiparisler = (tumSiparisler || []).map((s) => {
    if (s.tip !== "Alış") return s;
    let sDegisti = false;
    const kalemler = (s.kalemler || []).map((k) => {
      if (k.urunId !== hammaddeUrunId || !ayniVaryantMi(k.renk, k.beden, renk, beden)) return k;
      if (!Array.isArray(k.rezervasyonlar)) return k;
      let kDegisti = false;
      const rez = k.rezervasyonlar.map((r, i) => {
        const dus = plan.get(`${s.id}|${k.id}|${i}`);
        if (!dus) return r;
        kDegisti = true; sDegisti = true;
        return { ...r, tuketilen: stokYuvarla((r.tuketilen || 0) + dus) };
      });
      return kDegisti ? { ...k, rezervasyonlar: rez } : k;
    });
    return sDegisti ? { ...s, kalemler } : s;
  });

  return {
    yeniSiparisler,
    dusulen: stokYuvarla(miktar - kalanIhtiyac),
    rezervasyonsuz: kalanIhtiyac,
    kapananlar,
  };
}

// Stok rezervasyon defterinden FIFO düşer (yon=-1) ya da iade eder (yon=+1).
// Alış rezervasyonlarıyla aynı kurallar: en eski kayıt önce, aşan kısım engellenmez.
function stokRezervasyonTuket(defter, satisSiparisId, urunId, renk, beden, miktar, yon = -1) {
  if (!satisSiparisId || !(miktar > 0)) return { defter, dusulen: 0, kalanIhtiyac: miktar, kapananlar: [] };
  const sirali = (defter || [])
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.siparisId === satisSiparisId && r.urunId === urunId && ayniVaryantMi(r.renk, r.beden, renk, beden))
    .sort((a, b) => String(a.r.tarih).localeCompare(String(b.r.tarih)));

  let kalanIhtiyac = miktar;
  const plan = new Map();
  const kapananlar = [];
  sirali.forEach(({ r, i }) => {
    if (kalanIhtiyac <= 0) return;
    const uygun = yon > 0 ? (r.tuketilen || 0) : rezervasyonKalan(r);
    if (uygun <= 0) return;
    const d = Math.min(uygun, kalanIhtiyac);
    plan.set(i, d);
    kalanIhtiyac = stokYuvarla(kalanIhtiyac - d);
    if (yon < 0 && d >= uygun - 0.0001) kapananlar.push(r.uretimNo || r.siparisNo);
  });
  if (plan.size === 0) return { defter, dusulen: 0, kalanIhtiyac, kapananlar: [] };

  const yeni = (defter || []).map((r, i) => {
    const d = plan.get(i);
    if (!d) return r;
    return { ...r, tuketilen: stokYuvarla((r.tuketilen || 0) + (yon > 0 ? -d : d)) };
  });
  return { defter: yeni, dusulen: stokYuvarla(miktar - kalanIhtiyac), kalanIhtiyac, kapananlar };
}

// TESLİMİN REZERVASYON HESABI (1.744.483 — denetim 467 H2; kullanıcı: "iadeyi aynı tüketimin rezervasyonsuz kısmından başlayarak mahsup
// et … İstemci ve sunucu hesabı aynı olsun"). Önceden 079 tüketimi rezervasyondan düşüyor, rezervasyonu aşanı "rezervasyonsuz" sayıyor,
// AYNI teslimin "-İade"sini ise doğrudan rezervasyona +1 yazıyordu. Örnek (EV1): 6 çift, rezervasyon 3 m, ustaya elle 4 m, artan 1 m:
// tüketim 3 rez + 1 rezsiz; iade 1 → rezervasyon tüketileni 3 → 2. Gerçekte geri gelen metre rezervasyonu AŞAN metredir (rezervasyonlu
// 3 m kesildi, fazladan verilen 1 m döndü); emir bitince 1 m "ayrılmış" görünüp serbest stoktan eksik kalıyordu.
// Kural (sunucu 204 `rez_tuketim_uygula` KR160 aynı formülü denetler — değiştirirsen ikisini birlikte değiştir):
//   1) Tüketim: önce stok rezervasyonu (FIFO), sonra alış rezervasyonu; aşan kısım anahtar (ürün+renk+beden) başına rezervasyonsuz havuza.
//   2) İade: önce AYNI teslimin o anahtardaki rezervasyonsuz havuzundan mahsup (rezervasyona dokunmaz), kalan stok rezervasyonuna +1,
//      o da yetmezse alış rezervasyonuna +1 (eski sıra).
//   3) Uyarı ("rezervasyon dışı tüketim") mahsuptan SONRAKİ havuzdan — artan geri geldiyse rezervasyon dışı net tüketim kalmamıştır.
// ÖNCEKİ TESLİMLER (1.744.485 — H3, kullanıcı 10 Aralık: "ilk kısmi teslimde ustada kalan malzeme kendiliğinden iade sayılmasın").
// Artan artık önceden doldurulmadığı için fazla verilen malzeme ilk (kısmi) teslimde rezervasyonsuz tüketilir ve fiziksel olarak SONRAKİ
// teslimde geri gelir. 483'te bu iade "ayrı teslim" sayılıp doğrudan rezervasyona dönüyordu (H2'nin aynı hayaleti). Artık havuz,
// siparişin önceki teslimlerinden kalan rezervasyonsuz kısmı da içerir: `oncekiRezsiz` (aşağıdaki `oncekiRezervasyonsuzHesapla`).
// tuketimler: [{ hammaddeUrunId, hammaddeAd, renk, beden, miktar, birim }], iadeler: [{ urunId, renk, beden, miktar }],
// oncekiRezsiz: [{ urunId, renk, beden, miktar }]. Saf; birim-teslim-rezervasyon.
function teslimRezervasyonHesapla(stokRez, siparisler, satisSiparisId, tuketimler, iadeler, oncekiRezsiz) {
  let defter = stokRez;
  let sip = siparisler;
  const kapananlar = [];
  const havuz = [];   // { urunId, renk, beden, miktar, ad, birim } — rezervasyonu aşan tüketim
  // Önceki teslimlerin rezervasyonsuz kısmı havuza ÖNCE girer; toplam mahsup sıradan bağımsızdır (havuz toplamı aynı), yalnız uyarı
  // metni ("rezervasyon dışı tüketim") bu teslimin kendi aşımını gösterir — öncekiler o teslimde zaten bildirildi.
  (oncekiRezsiz || []).forEach((o) => { if (o && o.miktar > 0.0001) havuz.push({ urunId: o.urunId, renk: o.renk, beden: o.beden, miktar: stokYuvarla(o.miktar), onceki: true }); });
  const kapat = (no) => { if (no && !kapananlar.includes(no)) kapananlar.push(no); };
  if (!satisSiparisId) return { stokRez: defter, siparisler: sip, rezervasyonsuzlar: [], kapananlar, mahsup: 0 };
  (tuketimler || []).forEach((d) => {
    if (!(d && d.miktar > 0)) return;
    const s = stokRezervasyonTuket(defter, satisSiparisId, d.hammaddeUrunId, d.renk, d.beden, d.miktar, -1);
    defter = s.defter; s.kapananlar.forEach(kapat);
    let rezsiz = s.kalanIhtiyac;
    if (rezsiz > 0.0001) {
      const a = rezervasyonTuket(sip, satisSiparisId, d.hammaddeUrunId, d.renk, d.beden, rezsiz, -1);
      sip = a.yeniSiparisler; a.kapananlar.forEach(kapat);
      rezsiz = a.rezervasyonsuz;
    }
    if (rezsiz > 0.0001) havuz.push({ urunId: d.hammaddeUrunId, renk: d.renk, beden: d.beden, miktar: stokYuvarla(rezsiz), ad: d.hammaddeAd, birim: d.birim });
  });
  let mahsup = 0;
  (iadeler || []).forEach((i) => {
    if (!(i && i.miktar > 0)) return;
    let kalan = i.miktar;
    havuz.forEach((h) => {
      if (kalan <= 0.0001 || h.miktar <= 0 || h.urunId !== i.urunId || !ayniVaryantMi(h.renk, h.beden, i.renk, i.beden)) return;
      const m = Math.min(h.miktar, kalan);
      h.miktar = stokYuvarla(h.miktar - m); kalan = stokYuvarla(kalan - m); mahsup = stokYuvarla(mahsup + m);
    });
    if (kalan <= 0.0001) return;
    const s = stokRezervasyonTuket(defter, satisSiparisId, i.urunId, i.renk, i.beden, kalan, +1);
    defter = s.defter;
    const kalanIade = stokYuvarla(kalan - s.dusulen);
    if (kalanIade > 0.0001) sip = rezervasyonTuket(sip, satisSiparisId, i.urunId, i.renk, i.beden, kalanIade, +1).yeniSiparisler;
  });
  const rezervasyonsuzlar = havuz.filter((h) => !h.onceki && h.miktar > 0.0001).map((h) => `${h.ad} ${stokYuvarla(h.miktar)} ${h.birim || ""}`.trim());
  return { stokRez: defter, siparisler: sip, rezervasyonsuzlar, kapananlar, mahsup };
}

// SİPARİŞİN ÖNCEKİ TESLİMLERİNDEN KALAN REZERVASYONSUZ TÜKETİM (1.744.485 — H3). Sunucu 205 `rez_tuketim_uygula` AYNI hesabı yapar
// (değiştirirsen ikisini birlikte değiştir). Yalnız bu teslimde "-İade" girilen anahtarlar için (sunucu da yalnız onları denetler):
//   net = Σ çıkış (EkMalzeme hariç) − Σ "-İade" girişi — siparişe (rezervasyonSiparisId) bağlı BÜTÜN emirlerin üretim hareketlerinde,
//         bu teslimin hareketleri hariç (çağrı ÖNCESİ stok; sunucu bu çağrının fişlerini dışlar). Geri alınan teslimin hareketleri
//         istemciden silinir, sunucuda fiş iptaldir — ikisi de saymaz.
//   T0  = Σ tüketilen — o siparişin o anahtardaki stok rezervasyonları (+ alış rezervasyonu payları; alış varken sunucu denetlemez).
//   önceki rezervasyonsuz = max(0, net − T0).
// Neden sipariş düzeyi (emir değil): rezervasyon siparişindir; rezervasyonun tüketileni ile siparişin net tüketimi arasındaki fark
// tam olarak "rezervasyonu aşan" kısımdır. Hareket ayrımı `uretimFisAdi` ile (sunucuda hareket `ek.uretimFisAdi`); adı olmayan eski
// yol hareketinde iade tanınmaz, çıkış sayılır — iki tarafta aynı. Saf.
function oncekiRezervasyonsuzHesapla(stok, uretimler, stokRez, siparisler, satisSiparisId, iadeler) {
  if (!satisSiparisId) return [];
  const emirler = new Set((uretimler || []).filter((u) => u && u.rezervasyonSiparisId === satisSiparisId).map((u) => u.id));
  const sonuc = [];
  const gorulen = new Set();
  (iadeler || []).forEach((i) => {
    if (!(i && i.miktar > 0)) return;
    const anahtar = `${i.urunId}|${stokAnahtarNrm(i.renk)}|${stokAnahtarNrm(i.beden)}`;
    if (gorulen.has(anahtar)) return;
    gorulen.add(anahtar);
    const urun = (stok || []).find((p) => p.id === i.urunId);
    let net = 0;
    ((urun && urun.hareketler) || []).forEach((h) => {
      if (!h || !emirler.has(h.uretimId) || !ayniVaryantMi(h.renk, h.beden, i.renk, i.beden)) return;
      const ad = String(h.uretimFisAdi || "");
      if (h.miktar < 0 && !ad.endsWith("-EkMalzeme")) net += -h.miktar;
      else if (h.miktar > 0 && ad.endsWith("-İade")) net -= h.miktar;
    });
    let t0 = 0;
    (stokRez || []).forEach((r) => {
      if (r && r.siparisId === satisSiparisId && r.urunId === i.urunId && ayniVaryantMi(r.renk, r.beden, i.renk, i.beden)) t0 += r.tuketilen || 0;
    });
    (siparisler || []).forEach((s) => {
      if (!s || s.tip !== "Alış") return;
      (s.kalemler || []).forEach((k) => {
        if (k.urunId !== i.urunId || !ayniVaryantMi(k.renk, k.beden, i.renk, i.beden) || !Array.isArray(k.rezervasyonlar)) return;
        k.rezervasyonlar.forEach((r) => { if (r && r.siparisId === satisSiparisId) t0 += r.tuketilen || 0; });
      });
    });
    const m = stokYuvarla(net - t0);
    if (m > 0.0001) sonuc.push({ urunId: i.urunId, renk: i.renk, beden: i.beden, miktar: m });
  });
  return sonuc;
}

// TESLİM GERİ ALMANIN REZERVASYON HESABI (1.744.483 — H2 ile birlikte). Geri alınan satırlar tek tek işleniyordu: çıkış rezervasyonu
// serbest bırakıyor (önce alış, sonra stok), "-İade" girişi yeniden tutuyordu (önce stok, sonra alış). Sonuç SATIR SIRASINA bağlıydı:
// çıkış önce gelirse tüketilen sıfıra iner, ardından iade onu yeniden 1 yapar — rezervasyon kalıcı olarak 1 eksik açılır. Artık
// anahtar (ürün+renk+beden) başına NET alınır: net = Σ|reçete/elle çıkış| − Σ "-İade" ("-EkMalzeme" teslimde rezervasyona girmedi,
// burada da girmez). Net > 0 serbest bırakılır (önce alış, sonra stok — tüketimin tersi), net < 0 yeniden tutulur (önce stok, sonra
// alış). Serbest bırakma her satırda tüketilenle sınırlı: teslimde rezervasyonsuz kalan kısım (H2 mahsubu dahil) rezervasyona
// "iade" edilmez. Sunucu fiş iptalinde izdeki uygulanmış farkı tersine çevirir; bu hesap onunla aynı sonuca varır. Saf.
// satirlar: [{ urunId, renk, beden, miktar (işaretli), fisAdi }]
function geriAlRezervasyonHesapla(stokRez, siparisler, satisSiparisId, satirlar) {
  let defter = stokRez;
  let sip = siparisler;
  let iadeEdilen = 0;
  if (!satisSiparisId) return { stokRez: defter, siparisler: sip, iadeEdilen };
  const netler = [];   // sıra korunur: ilk görülen anahtar önce
  (satirlar || []).forEach((h) => {
    const fisAdi = String(h.fisAdi || "");
    if (fisAdi.endsWith("-EkMalzeme")) return;
    let katki = 0;
    if (h.miktar < 0) katki = Math.abs(h.miktar);
    else if (h.miktar > 0 && fisAdi.endsWith("-İade")) katki = -h.miktar;
    else return;
    let n = netler.find((x) => x.urunId === h.urunId && ayniVaryantMi(x.renk, x.beden, h.renk, h.beden));
    if (!n) { n = { urunId: h.urunId, renk: h.renk, beden: h.beden, net: 0 }; netler.push(n); }
    n.net = stokYuvarla(n.net + katki);
  });
  netler.forEach((n) => {
    if (n.net > 0.0001) {
      const a = rezervasyonTuket(sip, satisSiparisId, n.urunId, n.renk, n.beden, n.net, +1);
      sip = a.yeniSiparisler; iadeEdilen = stokYuvarla(iadeEdilen + a.dusulen);
      const kalan = stokYuvarla(n.net - a.dusulen);
      if (kalan > 0.0001) {
        const s = stokRezervasyonTuket(defter, satisSiparisId, n.urunId, n.renk, n.beden, kalan, +1);
        defter = s.defter; iadeEdilen = stokYuvarla(iadeEdilen + s.dusulen);
      }
    } else if (n.net < -0.0001) {
      const m = -n.net;
      const s = stokRezervasyonTuket(defter, satisSiparisId, n.urunId, n.renk, n.beden, m, -1);
      defter = s.defter;
      const kalan = stokYuvarla(m - s.dusulen);
      if (kalan > 0.0001) sip = rezervasyonTuket(sip, satisSiparisId, n.urunId, n.renk, n.beden, kalan, -1).yeniSiparisler;
    }
  });
  return { stokRez: defter, siparisler: sip, iadeEdilen };
}

// REZERVASYON FARKINI GÜNCEL LİSTEYE UYGULA (v1.713.1 — kullanıcı: "üçünü de düzelt"). Teslim (079), iş verme (080) ve ad
// değiştirme (082) rezervasyon defterini kapanıştaki (render anındaki) listeden hesaplayıp BÜTÜN listeyi yazıyordu. Bu arada
// silinen bir üretimin satırları kapanışta hâlâ durduğu için yazma onları buluta geri getiriyordu (10033'ün 136'lık
// talebi böyle hayatta kalmış olmalı). Hesap yine kapanış listesinde yapılır (FIFO planı, uyarılar, kapanan rezervasyon
// listesi orada); ama YAZILAN liste güncel listedir: eski→yeni farkı (tuketilen, renk, beden) kayıt kimliğiyle güncel
// listeye uygulanır. Güncel listede olmayan kayıt (bu arada silinmiş) ATLANIR — geri gelmez. Kimliksiz eski kayıtlar
// sipariş+ürün+renk+beden+tarih ile eşlenir. Hiçbir şey değişmediyse aynı dizi döner. Saf; birim-gecerli-rezervasyon.
function rezervasyonAnahtari(r) {
  if (!r) return "";
  if (r.id != null) return `id:${r.id}`;
  return `k:${r.siparisId}|${r.urunId}|${r.renk}|${r.beden}|${r.tarih}`;
}
function rezervasyonFarkiniUygula(guncel, eskiListe, yeniListe) {
  const eski = new Map((eskiListe || []).map((r) => [rezervasyonAnahtari(r), r]));
  const degisen = new Map();
  (yeniListe || []).forEach((y) => {
    const k = rezervasyonAnahtari(y);
    const e = eski.get(k);
    if (!e || e === y) return;
    const fark = {};
    if ((y.tuketilen || 0) !== (e.tuketilen || 0)) fark.tuketilenFarki = stokYuvarla((y.tuketilen || 0) - (e.tuketilen || 0));
    if (y.renk !== e.renk) fark.renk = y.renk;
    if (y.beden !== e.beden) fark.beden = y.beden;
    if (Object.keys(fark).length) degisen.set(k, fark);
  });
  if (degisen.size === 0) return guncel;
  let degisti = false;
  const sonuc = (guncel || []).map((r) => {
    const f = degisen.get(rezervasyonAnahtari(r));
    if (!f) return r;
    degisti = true;
    const yeni = { ...r };
    if (f.tuketilenFarki) yeni.tuketilen = stokYuvarla((r.tuketilen || 0) + f.tuketilenFarki);
    if (f.renk !== undefined) yeni.renk = f.renk;
    if (f.beden !== undefined) yeni.beden = f.beden;
    return yeni;
  });
  return degisti ? sonuc : guncel;
}

// =============================================================================================
// STOK DURUMU — tek varyantın tam tablosu
//
// Beş büyüklük ve aralarındaki ilişki:
//
//   stok                       elde fiilen duran
//   rezerve                    stoğun siparişlere ayrılmış kısmı
//   serbest    = stok − rezerve            bugün başka bir işe verilebilecek
//   yoldaSerbest               sipariş edilmiş ama HİÇBİR siparişe rezerve edilmemiş alım
//   beklenenSerbest = serbest + yoldaSerbest   mallar geldiğinde elde kalacak serbest miktar
//
// Ayrıca rezerveli yoldaki alım (yoldaRezerve) ayrı tutulur: o mal gelecek ama BAŞKA bir siparişe
// ait olduğu için serbest miktara eklenmez. Bu ayrımı yapmamak, "yolda mal var" diye yeni bir işe
// girişmeye ve o malı iki kez söz vermeye yol açardı.
function stokDurumu(urunId, renk, beden, tumSiparisler, stokRez, stokListesi, ihtiyac) {
  if (stk2OkumaD1Mi()) return stk2StokDurumu(urunId, renk, beden, tumSiparisler) || stk2EslesmeyenStokDurumu();   // U1: bkz. rezervasyonKarsilama
  const kars = rezervasyonKarsilama(urunId, renk, beden, tumSiparisler, stokRez, stokListesi, ihtiyac);

  // Rezervasyonsuz (genel) alımlar: kaleminde hiç rezervasyon taşımayan, henüz teslim alınmamış
  // alış satırları. Bunlar geldiğinde serbest stoğa eklenir.
  let yoldaSerbest = 0;
  // YOLDAKİ TOPLAM ALIM — TALEPTEN BAĞIMSIZ.
  //
  // `yoldaToplam` (rezervasyonKarsilama'dan) talebe göre KIRPILIYOR: bir satırın talebi stoktan
  // karşılandıysa yoldaki alım 0 görünüyor. "Satın alma var mı?" sorusunun cevabı ise talepten
  // bağımsızdır — mal yolda, gelecek. Bildirilen belirti: Beyaz·36'ya 7 çift girildi, talebi (6)
  // stoktan karşılandı ve SATIN ALMA sütunu "—" oldu; oysa o beden için de 12'lik alış vardı.
  let yoldaToplamAlim = 0;
  let yoldaRezerveliAlim = 0;
  const bekleyenAlislar = [];
  (tumSiparisler || []).forEach((s) => {
    if (s.tip !== "Alış" || s.durum === "İptal") return;
    (s.kalemler || []).forEach((k) => {
      if (k.urunId !== urunId || !ayniVaryantMi(k.renk, k.beden, renk, beden)) return;
      const bekleyen = stokYuvarla(Math.max(0, (k.miktar || 0) - (k.karsilanan || 0)));
      if (bekleyen <= 0) return;
      const rezerveliMi = Array.isArray(k.rezervasyonlar) && k.rezervasyonlar.some((r) => rezervasyonKalan(r) > 0);
      bekleyenAlislar.push({
        alisId: s.id, alisNo: s.siparisNo, cariId: s.cariId, durum: s.durum,
        miktar: bekleyen, rezerveliMi,
        rezervasyonlar: (k.rezervasyonlar || []).filter((r) => rezervasyonKalan(r) > 0),
      });
      yoldaToplamAlim = stokYuvarla(yoldaToplamAlim + bekleyen);
      if (rezerveliMi) yoldaRezerveliAlim = stokYuvarla(yoldaRezerveliAlim + bekleyen);
      else yoldaSerbest = stokYuvarla(yoldaSerbest + bekleyen);
    });
  });

  const serbest = stokYuvarla(Math.max(0, kars.stok) - kars.stoktanKarsilanan);   // eksi stokta serbest 0 (eksi değer `stok`ta görünür)
  return {
    ...kars,
    rezerve: kars.stoktanKarsilanan,
    serbest,
    // `yoldaRezerve`: talebe TAHSİS EDİLMİŞ yoldaki miktar (talep hesabında kullanılıyor).
    yoldaRezerve: kars.yoldaToplam,
    // `yoldaToplamAlim` / `yoldaRezerveliAlim`: fiilen yolda olan alım. SATIN ALMA sütunu bunu
    // gösteriyor — talep karşılanmış olsa bile mal yolda.
    yoldaToplamAlim,
    yoldaRezerveliAlim,
    yoldaSerbest,
    // BEKLENEN SERBEST = serbest + TAHSİS EDİLMEMİŞ yoldaki alım.
    //
    // Önce yalnızca "rezervesiz" alım sayılıyordu ve bu eksikti: rezerveli bir alım, talebi
    // STOKTAN karşılanmışsa artık o siparişe gerekmiyor — geldiğinde serbest stoğa girecek.
    // Kullanıcının satırı tam olarak buydu: stok 7, talep 6 (stoktan karşılandı), yolda rezerveli 6.
    // "Beklenen 1" diyordu; oysa o 6 geldiğinde elde 7 serbest kalacak.
    //
    // `kars.yoldaToplam` yoldaki alımın taleplere FİİLEN tahsis edilen kısmı (talep stoktan
    // karşılandıysa 0). Geri kalanı sahipsiz: serbest kalacak.
    beklenenSerbest: stokYuvarla(serbest + Math.max(0, yoldaToplamAlim - kars.yoldaToplam)),
    bekleyenAlislar,
  };
}

function tarihUstSinir(tarihStr) {
  const s = String(tarihStr || "");
  const t = new Date(s).getTime();
  if (isNaN(t)) return Infinity;
  // Saat bilgisi yoksa (yalnızca YYYY-AA-GG) günün sonuna taşınır.
  return s.includes("T") ? t : t + 24 * 60 * 60 * 1000 - 1;
}

// Bir hammaddenin birimi. Reçete satırındaki `birim` alanı, satır OLUŞTURULURKEN kopyalanmış bir
// anlık görüntüdür: hammaddenin birimi sonradan düzeltilse (çift → desi) eski satırlarda yanlış
// kalır ve ekranda "352 çift astar" gibi anlamsız değerler görünür.
//
// Bu yüzden gösterimde ÜRÜN KARTINDAKİ birim esas alınır — tek doğru kaynak odur ve kullanıcı
// birimi düzelttiğinde tüm ekranlar kendiliğinden düzelir. Ürün bulunamazsa reçetedeki değere
// düşülür (silinmiş ürünün geçmiş kaydı okunabilsin diye).
function hammaddeBirimi(urunId, stokListesi, yedekBirim) {
  const u = (stokListesi || []).find((p) => p.id === urunId);
  return (u && u.birim) || yedekBirim || "";
}

