// ================= KÂR / ZARAR =================
//
// Kullanıcı (17 Eylül): *"Kârlılığımızı kontrol edecek, giderleri listeleyecek... kartlar olması
// gerekli."* Gelir/gider kartları v1.322.0'da kuruldu; bu ekran onların meyvesi.
//
// HESAP — üç katman, muhasebenin gelir tablosu sırası:
//   Satış geliri                        satış fişlerinin tutarı
// − Satılan malın maliyeti (SMM)        satılan ürünün ALIŞ değeri
// = BRÜT KÂR
// − Giderler (gruplara göre)            gider kartlı kasa/banka çıkışları
// + Diğer gelir                         gelir kartlı girişler
// = NET KÂR
//
// SMM NEDEN YAKLAŞIK: gerçek maliyet muhasebede parti parti (FIFO/ortalama) izlenir; bizde ürünün
// KART ALIŞ FİYATI kullanılıyor. Atölye için yeterli — alış fiyatı zaten son alışlardan güncelleniyor
// ve kullanıcı kartta görüyor. Ekranda bu açıkça yazıyor: uydurulmuş bir kesinlik göstermek,
// yaklaşık olduğunu söylemekten kötü.
//
// DÖVİZ: tutarlar kendi para biriminde toplanıyor ve TL karşılığı kurla hesaplanıyor. Kur bugünün
// kuru; geçmiş dönemde işlem anındaki kur farklı olabilir. Bu da ekranda yazıyor.

function kzDonemAraligi(donem) {
  const bugun = new Date();
  const yil = bugun.getFullYear();
  const ay = bugun.getMonth();
  if (donem === "buAy") return { bas: new Date(yil, ay, 1), son: new Date(yil, ay + 1, 0, 23, 59, 59) };
  if (donem === "gecenAy") return { bas: new Date(yil, ay - 1, 1), son: new Date(yil, ay, 0, 23, 59, 59) };
  if (donem === "buYil") return { bas: new Date(yil, 0, 1), son: new Date(yil, 11, 31, 23, 59, 59) };
  // SON 3 / 6 AY (v1.744.32 — kullanıcı: "raporu ne kadar zaman için alırsak ona bölmesi gerekir, 6 ay × maaş ÷ 6 aylık adet"):
  // içinde bulunulan ay dahil son N tam ay. Tek ay yanıltır (az iş çıkan ay da maaş aynı); dönem uzadıkça çift başı oturur.
  if (donem === "son3Ay") return { bas: new Date(yil, ay - 2, 1), son: new Date(yil, ay + 1, 0, 23, 59, 59) };
  if (donem === "son6Ay") return { bas: new Date(yil, ay - 5, 1), son: new Date(yil, ay + 1, 0, 23, 59, 59) };
  // TARİH ARALIĞI (v1.744.32 — kullanıcı: "tarih aralığı da ekleyebiliriz, bu tarihler arası gibi"): "aralik:YYYY-MM-DD:YYYY-MM-DD",
  // iki uç dahil. Tarih eksik ya da ters verilirse (başlangıç > bitiş) "Tümü" yerine BOŞ aralık — yanlışlıkla bütün yılları
  // gösterip doğru sanılmasın.
  if (typeof donem === "string" && donem.startsWith("aralik:")) {
    const [, b, s] = donem.split(":");
    const bas = b ? new Date(`${b}T00:00:00`) : null, son = s ? new Date(`${s}T23:59:59`) : null;
    if (!bas || !son || Number.isNaN(bas.getTime()) || Number.isNaN(son.getTime()) || bas > son) return { bas: new Date(2100, 0, 1), son: new Date(2000, 0, 1) };
    return { bas, son };
  }
  return { bas: new Date(2000, 0, 1), son: new Date(2100, 0, 1) };
}

function kzTarihUygun(tarih, aralik) {
  if (!tarih) return false;
  const t = new Date(tarih);
  if (Number.isNaN(t.getTime())) return false;
  return t >= aralik.bas && t <= aralik.son;
}

// Tutarı TL'ye çevirir (kur yoksa olduğu gibi bırakır — sıfırlamak toplamı sessizce bozardı).
// `eksik` (Set, v1.538.0 — kullanıcı kararı): kuru olmayan para birimi buraya yazılır; rapor "şu tutarlar TL
// sayıldı" uyarısını gösterir. Önce uyarı yoktu — kur çekilemediğinde EUR/USD gelir-gider sessizce TL sayılıyordu.
function kzTL(tutar, paraBirimi, kurlar, eksik) {
  const pb = paraBirimi || "TRY";
  if (pb === "TRY") return tutar || 0;
  const kur = (kurlar || {})[pb];
  if (!kur && eksik && (tutar || 0) !== 0) eksik.add(pb);
  return kur ? (tutar || 0) * kur : (tutar || 0);
}

// Dönemin kâr-zarar tablosunu kurar.
// DEFTER (v1.543.0 — kullanıcı: "Resmi defter olmayan yer kaldı mı?" → "Diğerlerini yap"). `defter`
// "Genel"/"Resmi" verilirse her kalem kendi kaydının defterine göre süzülür (`defterKapsar`: Muhasebe
// ikisine de girer): satış geliri ve SMM satışın CARİ ayağının defterinden (stok hareketinde defter yok),
// gider/diğer gelir kasa-banka hareketinden, işçilik personel carisindeki hareketten. Cari ayağı olmayan
// eski satış Genel sayılır (fiş defterinin varsayılanı). Boş/"Tümü" = eskisi gibi hepsi.
function karZararHesapla({ stok, cariler, muhasebe, giderKartlari, donem, defter, uretim, tanimlar }) {
  const aralik = kzDonemAraligi(donem);
  const kapsar = (d) => defterKapsar(d, defter);
  const kurlar = (muhasebe && muhasebe.kurlar) || {};
  const kurEksik = new Set();
  // 7b-1 (17 Aralık, 937): NaN'ın NEDENİ. Gizli girdi NaN olarak taşınır; ama gizli OLMAYAN, sayı da olmayan (bozuk) tutar da
  // NaN (döviz) ya da metin birleştirme (TL: `"abc" || 0`) üretiyordu ve ekranda "gizli" yazıyordu. Artık bozuk tutar açıkça NaN
  // ve `bozukGirdi`; gizli girdi `gizliGirdi`. Gösterim (`hesaplanamazDurumu`): gizli varsa "gizli", yoksa "hatalı veri".
  // SINIR: neden RAPOR düzeyinde tutulur — hem gizli hem bozuk girdi olan raporda yalnız bozuktan NaN olan bir toplam da "gizli"
  // yazar (gizli öncelikli). Rakam yine gösterilmez; yalnız etiket kabadır.
  let gizliGirdi = false; let bozukGirdi = false;
  const gz = () => { gizliGirdi = true; return NaN; };
  const kzT = (t, pb) => { if (t != null && t !== "" && !Number.isFinite(Number(t))) { bozukGirdi = true; return NaN; } return kzTL(t, pb, kurlar, kurEksik); };

  // ---- 1) SATIŞ GELİRİ ve SMM — stok hareketlerinden.
  // Cari hareketinden değil stok hareketinden okunuyor: fişin PARA ayağı cari defterinde,
  // MAL ayağı stokta. Satılan malın maliyetini bilmek için hangi üründen kaç adet çıktığı gerekiyor.
  //
  // GELİR CARİ AYAĞINDAN (27 Eylül, v1.498.0). Rapor fiyatı stok hareketinin `birimFiyat`ından
  // okuyordu; `fisYaz` (078) ise fiyatı YALNIZ cari hareketine yazıyor — stok hareketinde fiyat hiç
  // yok. Sonuç: gerçek veride satış geliri 0, brüt ve net kâr eksi görünüyordu (senaryo tohumu stok
  // hareketine fiyat koyduğu için test yakalamadı; KDV çalışmasında fark edildi).
  // Fişin iki ayağı AYNI kimliği taşıyor (078: "Kimlik stok hareketiyle ORTAK") — mal stoktan (ürün,
  // adet → maliyet), para cariden (tutar → gelir) okunuyor. Eski fişler de böylece düzeliyor; göç yok.
  // KDV'li fişte gelir MATRAHTIR: KDV devlete ödenecek para, satışın geliri değil (cari `tutar`ı KDV dahil).
  // Cari ayağı bulunamazsa (çok eski/elle kayıt) stoktaki fiyat varsa o; o da yoksa gelir 0 ve satır
  // "fiyatı bulunamadı" sayılır — ekranda sayısı yazıyor, sessizce eksik göstermiyoruz.
  // SATILAN MALIN MALİYETİ (v1.499.0 — kullanıcı: "maliyet ilk olarak son hammadde rengin alış fiyatlarının
  // ortalamasından çeksin"). Önce yalnız kart alış fiyatı okunuyordu; üretilen mamulde o alan çoğu zaman
  // boş → SMM 0, brüt kâr şişkin. Artık:
  //   • Mamul: reçetedeki hammaddeler × son alış ortalaması (o renk; 077-alis-ortalama). İŞÇİLİK YOK —
  //     aşağıda "Üretim işçiliği" satırı ayrıca sayıyor; ikisini toplamak çift sayım olurdu.
  //     Reçetesi yoksa kart alış fiyatı (dışarıdan alınıp satılan mamul).
  //   • Hammadde vb. (doğrudan satılan): kendi son alış ortalaması → kural → kart.
  // Fiyat BUGÜNÜN maliyeti (satış günününki değil) — ekrandaki açıklama bunu söylüyor.
  // ALAN ADI (20 Eylül): kart `alisParaBirimi` yazıyor — `alisFiyatiTL` onu okuyor.
  const maliyetBaglami = { cariler, stok, kurGecmisi: muhasebe && muhasebe.kurGecmisi };
  const birimMaliyetOnbellek = new Map();
  const kzBirimMaliyet = (p, h) => {
    const anahtar = `${p.id}|${stokAnahtarNrm(h.renk)}|${stokAnahtarNrm(h.beden)}`;
    if (birimMaliyetOnbellek.has(anahtar)) return birimMaliyetOnbellek.get(anahtar);
    let deger;
    // KUR EKSİĞİ MALİYETTE DE (v1.568.0, denetim): döviz fiyatlı malın kuru yoksa maliyet TL gibi sayılıyor ama
    // gelir tarafındaki "kur eksik" uyarısına girmiyordu — brüt kâr sessizce şişiyordu.
    const kurYoksa = (pb) => { if (pb && pb !== "TRY" && !(parseFloat((kurlar || {})[pb]) > 0)) kurEksik.add(pb); };
    if (p.kategori === "Mamul") {
      const d = (p.recete || []).length ? finansMamulBirimDegeri(p, h.renk, h.beden, "hammadde", stok, kurlar, [], maliyetBaglami) : null;
      if (d && d.kurYok) kurEksik.add(d.kurYok);
      // 7b-1 (17 Aralık, M7b1-fk): reçete hammaddesinin son alış fiyatı gizli (077) → maliyet gizli (NaN). Eskiden `d.hammadde > 0`
      // tutmayınca kart alış fiyatına düşülüyordu: gizli fiyat yerine başka bir rakam. Kartın kendi alış fiyatı gizliyse de aynı.
      if (d && d.gizli) deger = gz();
      else if (!(d && d.hammadde > 0) && finansKartFiyatGizliMi(p, "alisFiyati")) deger = gz();
      else if (d && d.hammadde > 0) deger = d.hammadde;
      else { deger = alisFiyatiTL(p, kurlar); if (parseFloat(p.alisFiyati) > 0) kurYoksa(alisPbKodu(p)); }
    } else {
      const bf = hammaddeBirimFiyati(p, h.renk, h.beden, kurlar, maliyetBaglami);
      if (bf.kendiFiyat > 0) kurYoksa(bf.pb);
      // 7b-1 (17 Aralık, M7b1-fk): alış yok ve kart alış fiyatı gizli → maliyet gizli (karttan okunan 0 değil). Gizli son alış zaten NaN.
      deger = (bf.kaynak === "Kart" && finansKartFiyatGizliMi(p, "alisFiyati")) || bf.gizli ? gz() : bf.tl;
    }
    birimMaliyetOnbellek.set(anahtar, deger);
    return deger;
  };
  const cariAyagi = new Map();
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => { if (h && h.id) cariAyagi.set(h.id, h); }));
  let satisGeliri = 0;
  let smm = 0;
  let fiyatsizSatir = 0;
  const satisKalemleri = [];
  (stok || []).forEach((p) => {
    (p.hareketler || []).forEach((h) => {
      if (h.kaynak !== "Satış" || (h.miktar || 0) >= 0) return;
      if (!kzTarihUygun(h.tarih, aralik)) return;
      const adet = Math.abs(h.miktar || 0);
      const ch = cariAyagi.get(h.id);
      if (!kapsar(ch ? ch.defter : "Genel")) return;
      let gelir = 0;
      // 7b-1 (17 Aralık, M7b1-fk): cari ayağının tutarı / matrahı gizli → gelir gizli (NaN). Eskiden `ch.tutar || 0` → 0 gelir.
      // Matrah gizliyken KDV dahil tutar da kullanılmaz (gelir matrahtır).
      if (ch && typeof ch.matrah !== "number" && (cariTutarGizliMi(ch) || hareketEkAlanGizliMi(ch, "matrah"))) {
        gelir = gz();
      } else if (ch) {
        const net = typeof ch.matrah === "number" ? ch.matrah : (ch.tutar || 0);
        gelir = kzT(net, ch.paraBirimi);
      } else if (h.birimFiyat) {
        gelir = kzTL(h.birimFiyat * adet, h.paraBirimi, kurlar, kurEksik);
      } else {
        fiyatsizSatir += 1;
      }
      const maliyet = kzBirimMaliyet(p, h) * adet;
      satisGeliri += gelir;
      smm += maliyet;
      satisKalemleri.push({ urun: p.ad, renk: h.renk, beden: h.beden, adet, gelir, maliyet, tarih: h.tarih, fisNo: h.fisNo });
    });
  });

  // ---- 2) GİDERLER ve DİĞER GELİR — gider/gelir kartlı kasa/banka hareketlerinden.
  const kartAdi = {};
  (giderKartlari || []).forEach((k) => { kartAdi[k.id] = k; });
  const gruplar = {};
  let digerGelir = 0;
  let giderToplam = 0;
  const hesaplar = [...((muhasebe && muhasebe.kasalar) || []), ...((muhasebe && muhasebe.bankalar) || [])];
  hesaplar.forEach((hes) => {
    (hes.hareketler || []).forEach((h) => {
      if (!h.giderKartId || h.virmanMi) return;
      if (!kzTarihUygun(h.tarih, aralik) || !kapsar(h.defter)) return;
      const kart = kartAdi[h.giderKartId] || { ad: h.giderKartAd || "Bilinmeyen", grup: h.giderGrubu || "yonetim", tur: "gider" };
      // DEFTERE GÖRE TUTAR (v1.677.0): Resmi raporda `resmiTutar/resmiPB`, aksi halde Genel çevrimi `karsiTutar/karsiPB`
      // (kasa TL çıksa da gider USD tutulmuş olabilir); yoksa kasanın kendi tutarı.
      // 7b-1 (17 Aralık, M7b1-fk): maskeli kasa / banka hareketinde tutar ve çevrim alanları yoktur; hangisi kullanılacak olsa
      // bilinmediği için biri gizliyse tutar gizli (NaN — `kzTL` NaN'ı `|| 0` ile sıfırlardı). Gider grubu / kart toplamı gizli olur.
      const tutar = ["tutar", "karsiTutar", "resmiTutar"].some((a) => alanGizliMi(h, a)) ? gz()
        : (defter === "Resmi" && h.resmiPB && h.resmiTutar != null) ? kzT(h.resmiTutar, h.resmiPB)
        : (defter !== "Resmi" && h.karsiPB && h.karsiTutar != null) ? kzT(h.karsiTutar, h.karsiPB)
        : kzT(h.tutar || 0, hes.paraBirimi);
      if (h.yon === "Giriş") { digerGelir += tutar; return; }
      giderToplam += tutar;
      const anahtar = kart.grup || "yonetim";
      if (!gruplar[anahtar]) gruplar[anahtar] = { toplam: 0, kartlar: {} };
      gruplar[anahtar].toplam += tutar;
      gruplar[anahtar].kartlar[kart.ad] = (gruplar[anahtar].kartlar[kart.ad] || 0) + tutar;
    });
  });

  // ÜRETİM İŞÇİLİĞİ (kullanıcı, 20 Eylül: "üretim işçiliklerini bu kartlara bağlayabiliriz;
  // rapor alırken işçilik ödemeleri ve işçilik karşılıkları gibi rapor alabiliriz").
  //
  // İşçilik ücreti üretim sırasında personel carisine yazılıyor (`-İşçilik` fişi). Kâr-zarar
  // raporu bunu hiç saymıyordu; malın maliyeti yalnız hammadde sayılıyor, brüt kâr gerçekte
  // olduğundan YÜKSEK görünüyordu.
  //
  // NEDEN SMM'NİN İÇİNDE, AYRI BİR GİDER DEĞİL: işçilik malın üzerine biner — ayakkabı
  // kesilmeden, dikilmeden satılamaz. Kira gibi dönemsel bir gider değil, üretilen malın
  // parçasıdır. Muhasebede de 730 (Direkt İşçilik) satılan malın maliyetine girer.
  //
  // ÖLÇÜ CARİ HAREKETİ: işçilik ödenmiş olsun olmasın DOĞMUŞTUR; ödeme ayrı bir olaydır
  // (o da kasa tarafında görünür). "Karşılık" mantığı budur — hak edilen ücret, ödenmemiş bile
  // olsa o dönemin maliyetidir.
  let uretimIscilik = 0;
  const iscilikDetay = {};
  (cariler || []).forEach((c) => {
    (c.hareketler || []).forEach((h) => {
      // BÖLÜM MAAŞI GİDER KARTINDA (v1.587.0 — kullanıcı: "kesimhane için işçilikler kesim işçiliği gideri olarak yazsın").
      // v1.585'te maaş "Üretim işçiliği" satırına giriyordu; artık bölümün "<Bölüm> işçiliği" gider kartına yazılır ve
      // aşağıda Giderler altında o kartla görünür. Burada SAYILMAZ — çift sayım olmasın. Kartı olmayan (bölümsüz) bir
      // maaş hareketi yine işçilik sayılır ki rapordan düşmesin.
      const maasMi = maasHareketiMi(h);
      if (maasMi && maasGiderKarti(tanimlar, h)) return;
      // Prosesi gider kartına bağlı işçilik (v1.692, 246) aşağıda kartında sayılır.
      if (!maasMi && iscilikGiderKarti(tanimlar, h)) return;
      if (!maasMi && (!h.fisNo || !/-İşçilik$/.test(h.fisNo))) return;
      // YÖNE BAKILMIYOR (v1.409.0): işçilik v1.408'e kadar yanlışlıkla "Borç", sonra doğru
      // yönde "Alacak" yazıldı. İkisi de aynı olayı (hak edilen ücret) anlatıyor; işçilik
      // fişinin geri alınması karşı kayıtla değil SİLMEYLE yapıldığı için ters yönlü bir
      // işçilik hareketi yok. Yöne bakmak eski kayıtları ya da yenileri rapordan düşürürdü.
      if (!kzTarihUygun(h.tarih, aralik) || !kapsar(h.defter)) return;
      // 7b-1 (17 Aralık, M7b1-fk): gizli işçilik tutarı NaN (0 değil) → işçilik ve kâr gizli.
      const tutar = cariTutarGizliMi(h) ? gz() : kzT(h.tutar || 0, h.paraBirimi);
      uretimIscilik += tutar;
      iscilikDetay[c.unvan] = (iscilikDetay[c.unvan] || 0) + tutar;
    });
  });

  // BÖLÜM MAAŞLARI → GİDER KARTI (v1.587.0): kasa hareketi gibi kartın grubuna ve kartına eklenir.
  (cariler || []).forEach((c) => {
    (c.hareketler || []).forEach((h) => {
      const maasMi = maasHareketiMi(h);
      if (!maasMi) return;
      const kart = maasGiderKarti(tanimlar, h);
      if (!kart) return;
      if (!kzTarihUygun(h.tarih, aralik) || !kapsar(h.defter)) return;
      // 7b-1 (17 Aralık, M7b1-fk): gizli maaş / işçilik tutarı NaN — gider kartı ve toplam gizli.
      const tutar = cariTutarGizliMi(h) ? gz() : kzT(h.tutar || 0, h.paraBirimi);
      giderToplam += tutar;
      const anahtar = kart.grup || "uretim";
      if (!gruplar[anahtar]) gruplar[anahtar] = { toplam: 0, kartlar: {} };
      gruplar[anahtar].toplam += tutar;
      gruplar[anahtar].kartlar[kart.ad] = (gruplar[anahtar].kartlar[kart.ad] || 0) + tutar;
    });
  });

  // BAĞLI İŞÇİLİK → GİDER KARTI (v1.692): prosesin kartına, kartın grubunda.
  (cariler || []).forEach((c) => {
    (c.hareketler || []).forEach((h) => {
      if (!h.fisNo || !/-İşçilik$/.test(h.fisNo)) return;
      const kart = iscilikGiderKarti(tanimlar, h);
      if (!kart) return;
      if (!kzTarihUygun(h.tarih, aralik) || !kapsar(h.defter)) return;
      // 7b-1 (17 Aralık, M7b1-fk): gizli maaş / işçilik tutarı NaN — gider kartı ve toplam gizli.
      const tutar = cariTutarGizliMi(h) ? gz() : kzT(h.tutar || 0, h.paraBirimi);
      giderToplam += tutar;
      const anahtar = kart.grup || "uretim";
      if (!gruplar[anahtar]) gruplar[anahtar] = { toplam: 0, kartlar: {} };
      gruplar[anahtar].toplam += tutar;
      gruplar[anahtar].kartlar[kart.ad] = (gruplar[anahtar].kartlar[kart.ad] || 0) + tutar;
    });
  });

  // BAĞIMSIZ STOK GİRİŞ/ÇIKIŞ (v1.694, 246): giriş Diğer gelir, çıkış kartının grubunda gider.
  const sm = stokManuelToplamlari(tanimlar, stok, kurlar, (t) => kzTarihUygun(t, aralik));
  // 7b-1 (937): gizli birim fiyatlı stok fişi toplamı NaN (246) — `NaN > 0` yanlış olduğu için sessizce DÜŞERDİ (0 sayılmak).
  if (sm.girisGizli || sm.cikisGizli) gizliGirdi = true;
  if (sm.girisKart && (sm.giris > 0 || sm.girisGizli)) digerGelir += sm.giris;
  if (sm.cikisKart && (sm.cikis > 0 || sm.cikisGizli)) {
    giderToplam += sm.cikis;
    const anahtar = sm.cikisKart.grup || "uretim";
    if (!gruplar[anahtar]) gruplar[anahtar] = { toplam: 0, kartlar: {} };
    gruplar[anahtar].toplam += sm.cikis;
    gruplar[anahtar].kartlar[sm.cikisKart.ad] = (gruplar[anahtar].kartlar[sm.cikisKart.ad] || 0) + sm.cikis;
  }
  // DEMİRBAŞ AMORTİSMANI (v1.705.0, 273): makine/kalıp/bıçak alımının bu döneme düşen aylık payı, "Üretim" grubunda
  // "Makine Amortismanı" gibi kartlara. Alım hareketi (Alış) rapora tam girmiyor; yalnız bu pay → çift sayım yok.
  const amort = donemAmortismani(cariler, kurlar, aralik, kapsar);
  if (amort.gizli) gizliGirdi = true;   // 7b-1 (937): gizli alımın dönem payı NaN (273)
  Object.entries(amort.kartlar).forEach(([ad, v]) => {
    giderToplam += v;
    if (!gruplar.uretim) gruplar.uretim = { toplam: 0, kartlar: {} };
    gruplar.uretim.toplam += v;
    gruplar.uretim.kartlar[ad] = (gruplar.uretim.kartlar[ad] || 0) + v;
  });
  const brutKar = satisGeliri - smm - uretimIscilik;
  const netKar = brutKar - giderToplam + digerGelir;
  // ATÖLYE İÇİ BÖLÜMLER (v1.585.0): bölümün dönem tahakkuku (ürünlere yüklenen parça başı) − maaşları.
  const bolumler = ((tanimlar && tanimlar.bolumler) || []).map((b) => ({ id: b.id, ad: b.ad,
    // 7b-1 (937): gizli maaşlı bölümde maaş / kâr gizli (246 `bolumKarZararGizliDahil`; 015 `bolumKarZarar` 0 sayıyordu).
    ...bolumKarZararGizliDahil(b, uretim, cariler, (t) => kzTarihUygun(t, aralik)) }));
  if (bolumler.some((b) => b.gizli)) gizliGirdi = true;
  return {
    aralik, satisGeliri, smm, fiyatsizSatir, uretimIscilik, iscilikDetay, brutKar, giderToplam, digerGelir, netKar, bolumler,
    gruplar, satisKalemleri,
    kurEksik: [...kurEksik],
    hesaplanamazDurumu: gizliGirdi ? "gizli" : bozukGirdi ? "bozuk" : "tamam",
    // Gider kartı hiç yoksa kullanıcıya yol göstermek için.
    kartYok: (giderKartlari || []).length === 0,
  };
}

function KarZararPaneli({ stok, cariler, muhasebe, giderKartlari, tanimlar, uretim, siparisler }) {
  const [donem, setDonem] = useState("buAy");
  const [aralikBas, setAralikBas] = useState("");   // "Tarih aralığı" seçiliyken (v1.744.32)
  const [aralikSon, setAralikSon] = useState("");
  const [defter, setDefter] = useState("Tümü");
  const etkinDonem = donem === "aralik" ? `aralik:${aralikBas}:${aralikSon}` : donem;
  const sonuc = karZararHesapla({ stok, cariler, muhasebe, giderKartlari, donem: etkinDonem, defter, uretim, tanimlar });
  const [acikBolum, setAcikBolum] = useState(null);   // bölüm dökümü (v1.586.0)
  // 7b-1 (17 Aralık, M7b1-fk): gizli kalem NaN taşır → "gizli" (eskiden "NaN ₺" ya da 0).
  // 937: NaN'ın metni kaynaktan — rapor düzeyindeki neden (`hesaplanamazDurumu`): gizli → "gizli", aksi → "hatalı veri".
  const para = (v) => (Number.isNaN(v) ? hesaplanamazMetni(sonuc.hesaplanamazDurumu) : `${Math.round(v).toLocaleString("tr-TR")} ₺`);
  const gizliMi = (v) => Number.isNaN(v);

  const satir = (etiket, deger, renk, kalin, ipucu) => (
    <div title={ipucu} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
      borderBottom: "1px solid var(--erp-head)", background: kalin ? "var(--erp-panel)" : "transparent" }}>
      <span style={{ flex: 1, fontSize: kalin ? 14 : 13, fontWeight: kalin ? 700 : 500, color: "var(--erp-text)" }}>{etiket}</span>
      <span className="mono" style={{ fontSize: kalin ? 15 : 13, fontWeight: 700, color: gizliMi(deger) ? "var(--erp-text-3)" : (renk || "var(--erp-text)") }}>{para(deger)}</span>
    </div>
  );

  return (
    <div data-kar-zarar="1" style={{ display: "grid", gap: 12 }}>
      {sonuc.kurEksik.length > 0 && (
        <div data-kz-kur-eksik={sonuc.kurEksik.join(",")} style={{ padding: "8px 12px", borderRadius: "var(--erp-r-md)", border: "1.5px solid var(--erp-warn)",
          background: "var(--erp-orange-bg)", color: "var(--erp-warn)", fontSize: 12, fontWeight: 600 }}>
          ⚠ {sonuc.kurEksik.join(", ")} kuru yok — bu para birimindeki tutarlar TL gibi sayıldı, rapor yanlış olabilir.
          Üst şeritteki kuru güncelleyin (↻) ya da elle girin.
        </div>
      )}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {[{ k: "buAy", ad: "Bu ay" }, { k: "gecenAy", ad: "Geçen ay" }, { k: "son3Ay", ad: "Son 3 ay" }, { k: "son6Ay", ad: "Son 6 ay" }, { k: "buYil", ad: "Bu yıl" }, { k: "tumu", ad: "Tümü" }, { k: "aralik", ad: "Tarih aralığı" }].map((d) => (
          <button key={d.k} type="button" data-kz-donem={d.k} onClick={() => setDonem(d.k)}
            style={{ padding: "6px 14px", borderRadius: "var(--erp-r-pill)", fontSize: 13, fontWeight: 700, cursor: "pointer",
              border: `1.5px solid ${donem === d.k ? "var(--erp-primary)" : "var(--erp-border)"}`,
              background: donem === d.k ? "#4E6B4E1A" : "#fff", color: donem === d.k ? "var(--erp-primary)" : "var(--erp-text-2)" }}>
            {d.ad}
          </button>
        ))}
        {donem === "aralik" && (
          <span data-kz-aralik="1" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <input type="date" data-kz-aralik-bas="1" value={aralikBas} onChange={(e) => setAralikBas(e.target.value)} style={{ ...inputStyle, width: 150, padding: "5px 8px" }} />
            <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>–</span>
            <input type="date" data-kz-aralik-son="1" value={aralikSon} onChange={(e) => setAralikSon(e.target.value)} style={{ ...inputStyle, width: 150, padding: "5px 8px" }} />
            {(!aralikBas || !aralikSon || aralikBas > aralikSon) && <span style={{ fontSize: 12, color: "var(--erp-warn)" }}>başlangıç ve bitiş tarihini seçin</span>}
          </span>
        )}
        {/* DEFTER SEÇİMİ (v1.543.0) — dönemden ayrı grup; kasa/cari ekranlarındaki Tümü/Genel/Resmi ile aynı. */}
        <span style={{ width: 1, height: 22, background: "var(--erp-line)", margin: "0 4px" }} />
        {["Tümü", "Genel", "Resmi"].map((d) => (
          <button key={d} type="button" data-kz-defter={d} onClick={() => setDefter(d)}
            style={{ padding: "6px 14px", borderRadius: "var(--erp-r-pill)", fontSize: 13, fontWeight: 700, cursor: "pointer",
              border: `1.5px solid ${defter === d ? "var(--erp-primary)" : "var(--erp-border)"}`,
              background: defter === d ? "#4E6B4E1A" : "#fff", color: defter === d ? "var(--erp-primary)" : "var(--erp-text-2)" }}>
            {d}
          </button>
        ))}
      </div>

      {sonuc.fiyatsizSatir > 0 && (
        <div data-kz-fiyatsiz="1" style={{ background: "#FFF4E6", border: "1px solid #E1A03F", borderRadius: "var(--erp-r-md)", padding: "10px 12px", fontSize: 12, color: "#7A5A28" }}>
          {sonuc.fiyatsizSatir} satış satırının fiyatı bulunamadı (cari kaydı yok) — satış gelirine 0 olarak girdi.
        </div>
      )}

      {sonuc.kartYok && (
        <div style={{ background: "#FFF4E6", border: "1px solid #E1A03F", borderRadius: "var(--erp-r-md)", padding: "10px 12px", fontSize: 12, color: "#7A5A28" }}>
          Gider kartı tanımlı değil: kira, elektrik, personel gibi kalemler hesaba girmiyor.
          "Gelir / Gider Kartları" sekmesinden ekleyin.
        </div>
      )}

      <div style={{ background: "#fff", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", overflow: "hidden" }}>
        {satir("Satış geliri", sonuc.satisGeliri, "var(--erp-primary)", false, "Dönemdeki satış fişlerinin tutarı (KDV hariç)")}
        {satir("− Satılan malın maliyeti", -sonuc.smm, "var(--erp-warn)", false, "Mamulde reçete hammaddesi, diğerlerinde kendisi — son alış fiyatlarıyla (yaklaşık)")}
        {/* 7b-1: gizli (NaN) satır da görünür — gizlenirse brüt kârın neden gizli olduğu anlaşılmaz. */}
        {(sonuc.uretimIscilik > 0 || gizliMi(sonuc.uretimIscilik)) && satir("− Üretim işçiliği", -sonuc.uretimIscilik, "var(--erp-warn)", false,
          "Dönemde doğan işçilik ücretleri (ödenmiş olsun olmasın) — malın maliyetine girer")}
        {satir("= Brüt kâr", sonuc.brutKar, sonuc.brutKar >= 0 ? "var(--erp-primary-2)" : "var(--erp-danger)", true)}
        {satir("− Giderler", -sonuc.giderToplam, "var(--erp-warn)", false, "Gider kartına yazılan kasa/banka çıkışları")}
        {(sonuc.digerGelir > 0 || gizliMi(sonuc.digerGelir)) && satir("+ Diğer gelir", sonuc.digerGelir, "var(--erp-primary)", false, "Gelir kartına yazılan girişler")}
        {satir("= NET KÂR", sonuc.netKar, sonuc.netKar >= 0 ? "var(--erp-primary-2)" : "var(--erp-danger)", true)}
      </div>

      {/* İŞÇİLİK DÖKÜMÜ: kime ne kadar hak edildi (kullanıcı: "işçilik ödemeleri ve işçilik
          karşılıkları gibi rapor alabiliriz"). Doğan ücret ile ödenen ücret farklı şeyler —
          burada DOĞAN görünüyor, ödenen kasa tarafında. */}
      {(sonuc.uretimIscilik > 0 || gizliMi(sonuc.uretimIscilik)) && (
        <div data-iscilik-dokumu="1" style={{ background: "#fff", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", overflow: "hidden" }}>
          <div style={{ padding: "8px 12px", background: "var(--erp-hover)", fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>
            Üretim işçiliği — kime ne kadar hak edildi
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", padding: "8px 12px" }}>
            {Object.entries(sonuc.iscilikDetay).sort((a2, b2) => b2[1] - a2[1]).map(([ad, tutar]) => (
              <span key={ad} className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)", background: "var(--erp-panel)",
                border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-pill)", padding: "2px 9px" }}>
                {ad} · {para(tutar)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* GİDER DÖKÜMÜ — grup grup, altında kartlar. "Nereye gitti" sorusunun cevabı. */}
      {(sonuc.giderToplam > 0 || gizliMi(sonuc.giderToplam)) && (
        <div style={{ background: "#fff", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", overflow: "hidden" }}>
          <div style={{ padding: "8px 12px", background: "var(--erp-hover)", fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>
            Giderlerin dağılımı
          </div>
          {giderGelirGruplari(tanimlar).filter((g) => sonuc.gruplar[g.key]).map((g) => {
            const veri = sonuc.gruplar[g.key];
            const oran = sonuc.giderToplam > 0 ? (veri.toplam / sonuc.giderToplam) * 100 : 0;
            // 7b-1: grup ya da genel toplam gizliyse oran gizli; çubuk çizilmez.
            const oranGizli = gizliMi(veri.toplam) || gizliMi(sonuc.giderToplam);
            return (
              <div key={g.key} data-kz-grup={g.key} style={{ borderBottom: "1px solid var(--erp-head)", padding: "8px 12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: "var(--erp-text)" }}>{g.ad}</span>
                  <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{oranGizli ? hesaplanamazMetni(sonuc.hesaplanamazDurumu) : `%${oran.toFixed(0)}`}</span>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-warn)" }}>{para(veri.toplam)}</span>
                </div>
                {/* Oran çubuğu: sayıyı okumadan da hangi grubun ağır bastığı görünsün. */}
                <div style={{ height: 4, background: "var(--erp-panel-2)", borderRadius: "var(--erp-r-sm)", marginTop: 4 }}>
                  <div style={{ width: `${oranGizli ? 0 : oran}%`, height: "100%", background: "var(--erp-warn)", borderRadius: "var(--erp-r-sm)" }} />
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
                  {Object.entries(veri.kartlar).sort((a, b) => b[1] - a[1]).map(([ad, tutar]) => (
                    <span key={ad} className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)", background: "var(--erp-panel)",
                      border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-pill)", padding: "2px 9px" }}>
                      {ad} · {para(tutar)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(sonuc.bolumler || []).length > 0 && (
        <div data-kz-bolumler="1" style={{ background: "#fff", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", overflow: "hidden" }}>
          <div style={{ padding: "8px 12px", fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)", borderBottom: "1px solid var(--erp-head)" }}>
            Atölye içi bölümler <span style={{ fontWeight: 400 }}>— ürünlere yüklenen parça başı tutar − maaşlar</span>
          </div>
          {sonuc.bolumler.map((b) => (<React.Fragment key={b.id}>
            <div data-kz-bolum={b.ad} onClick={() => setAcikBolum(acikBolum === b.id ? null : b.id)} title="Döküm için dokunun"
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderBottom: "1px solid var(--erp-head)", flexWrap: "wrap", cursor: "pointer", background: acikBolum === b.id ? "var(--erp-panel)" : "transparent" }}>
              <span style={{ flex: "1 1 140px", fontSize: 13, fontWeight: 700 }}>{acikBolum === b.id ? "▾ " : "▸ "}{b.ad}</span>
              <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>tahakkuk {para(b.tahakkuk)} <span style={{ fontSize: 11 }}>({b.adet.toLocaleString("tr-TR")} adet)</span></span>
              <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>maaş {para(b.maas)}</span>
              {/* DÖNEM ÇİFT BAŞI GERÇEK (v1.744.32): seçili dönemin maaşı ÷ dönemde bölümün yaptığı adet (boş aylar dahil). */}
              <span className="mono" data-kz-bolum-cift={b.ad} style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}
                title="Seçili dönemin bölüm maaşı ÷ dönemde bölüm personelinin teslim ettiği adet">
                çift başı {b.gizli ? GIZLI_HUCRE : b.adet > 0 ? `${(Math.round((b.maas / b.adet) * 100) / 100).toLocaleString("tr-TR")} ₺` : "—"}
              </span>
              <span className="mono" data-kz-bolum-kar={b.ad} style={{ fontSize: 14, fontWeight: 700, color: b.gizli ? "var(--erp-text-3)" : b.kar >= 0 ? "var(--erp-ok)" : "var(--erp-danger)" }}>
                {b.gizli ? `kâr / zarar ${GIZLI_HUCRE}` : <>{b.kar >= 0 ? "kâr" : "zarar"} {para(Math.abs(b.kar))}</>}
              </span>
            </div>
            {acikBolum === b.id && (() => {
              // BÖLÜM DÖKÜMÜ (v1.586.0): aylık verim + dönem girişleri + personel bazında. Verim = tahakkuk ÷ maaş;
              // çift başı gerçek maliyet = maaş ÷ adet (reçetedeki ücretle kıyaslanır).
              const bolum = ((tanimlar && tanimlar.bolumler) || []).find((x) => x.id === b.id);
              if (!bolum) return null;
              const aylik = bolumAylikDokum(bolum, uretim, cariler);
              // 7b-1 (937): döküm 015'te maaşı `|| 0` ile sayar. Bölüm maaşlarından biri gizliyse (aylık: tüm zamanlar; sezon: dönem)
              // maaştan türeyen sütunlar (maaş, verim, çift başı, kâr) "gizli" — tahakkuk ve adet maaştan bağımsız, gösterilir.
              const aylikGizli = bolumMaasGizliMi(bolum, cariler, null);
              const ayGizli = (k) => aylikGizli && bolumMaasGizliMi(bolum, cariler, (t) => String(t || "").slice(0, 7) === k.ay);
              const girisler = bolumGirisleri(bolum, uretim, cariler, (t) => kzTarihUygun(t, sonuc.aralik));
              const kisiler = bolumPersonelDokumu(girisler);
              const sezon = bolumSezonDokumu(bolum, uretim, cariler, siparisler, (t) => kzTarihUygun(t, sonuc.aralik));
              const yuzde = (v) => (v == null ? "—" : `%${Math.round(v)}`);
              const th = { padding: "5px 8px", fontSize: 10, letterSpacing: ".04em", textTransform: "uppercase", color: "var(--erp-text-2)", textAlign: "right", borderBottom: "1px solid var(--erp-line)", whiteSpace: "nowrap" };
              const td = { padding: "5px 8px", fontSize: 12, textAlign: "right", borderBottom: "1px solid var(--erp-head)", whiteSpace: "nowrap" };
              return (
                <div data-kz-bolum-dokum={b.ad} style={{ padding: "10px 12px", borderBottom: "1px solid var(--erp-head)", background: "#FBFAF7", display: "grid", gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Aylık verim <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}>— verim = tahakkuk ÷ maaş (%100 üstü bölüm kendini çıkarıyor) · çift başı = maaş ÷ adet</span></div>
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ borderCollapse: "collapse", minWidth: "100%" }}>
                        <thead><tr>{["Ay", "Adet", "Tahakkuk", "Maaş", "Verim", "Çift başı gerçek", "Kâr / zarar"].map((h, i) => <th key={h} style={{ ...th, textAlign: i === 0 ? "left" : "right" }}>{h}</th>)}</tr></thead>
                        <tbody>
                          {aylik.length === 0 ? <tr><td colSpan={7} style={{ ...td, textAlign: "left", color: "var(--erp-text-3)" }}>Henüz kayıt yok</td></tr> : aylik.map((k) => (
                            <tr key={k.ay} data-kz-bolum-ay={k.ay}>
                              <td className="mono" style={{ ...td, textAlign: "left", fontWeight: 700 }}>{k.ay}</td>
                              <td className="mono" style={td}>{k.adet.toLocaleString("tr-TR")}</td>
                              <td className="mono" style={td}>{para(k.tahakkuk)}</td>
                              <td className="mono" style={td}>{ayGizli(k) ? GIZLI_HUCRE : para(k.maas)}</td>
                              <td className="mono" style={{ ...td, fontWeight: 700, color: k.verim == null || ayGizli(k) ? "var(--erp-text-3)" : k.verim >= 100 ? "var(--erp-ok)" : "var(--erp-danger)" }}>{ayGizli(k) ? GIZLI_HUCRE : yuzde(k.verim)}</td>
                              <td className="mono" style={td}>{ayGizli(k) ? GIZLI_HUCRE : k.ciftMaliyeti == null ? "—" : `${(Math.round(k.ciftMaliyeti * 100) / 100).toLocaleString("tr-TR")} ₺`}</td>
                              <td className="mono" style={{ ...td, fontWeight: 700, color: ayGizli(k) ? "var(--erp-text-3)" : k.kar >= 0 ? "var(--erp-ok)" : "var(--erp-danger)" }}>{ayGizli(k) ? GIZLI_HUCRE : para(k.kar)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  {/* SEZON BAZINDA (v1.744.32): maaş her ay o ayın adedine göre sezonlara paylaştırılır (015 bolumSezonDokumu). */}
                  <div data-kz-bolum-sezon={b.ad}>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Sezon bazında <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}>— seçili dönem · sezon siparişten · maaş her ay o ayın adedine göre paylaştırılır</span></div>
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ borderCollapse: "collapse", minWidth: "100%" }}>
                        <thead><tr>{["Sezon", "Adet", "Payına düşen maaş", "Çift başı gerçek", "Reçetedeki ortalama"].map((h, i) => <th key={h} style={{ ...th, textAlign: i === 0 ? "left" : "right" }}>{h}</th>)}</tr></thead>
                        <tbody>
                          {sezon.satirlar.length === 0 ? <tr><td colSpan={5} style={{ ...td, textAlign: "left", color: "var(--erp-text-3)" }}>Bu dönemde bölüm teslimi yok</td></tr> : sezon.satirlar.map((z) => (
                            <tr key={z.sezon} data-kz-bolum-sezon-satir={z.sezon}>
                              <td style={{ ...td, textAlign: "left", fontWeight: 700 }}>{z.sezon}</td>
                              <td className="mono" style={td}>{z.adet.toLocaleString("tr-TR")}</td>
                              <td className="mono" style={td}>{b.gizli ? GIZLI_HUCRE : para(z.maliyet)}</td>
                              <td className="mono" style={{ ...td, fontWeight: 700 }}>{b.gizli ? GIZLI_HUCRE : z.ciftMaliyeti == null ? "—" : `${z.ciftMaliyeti.toLocaleString("tr-TR")} ₺`}</td>
                              <td className="mono" style={td}>{z.receteOrtalamasi == null ? "—" : `${z.receteOrtalamasi.toLocaleString("tr-TR")} ₺`}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {/* E-5 (943): gizli maaşlı ay varsa tutar bilinmiyor (NaN) — sayı yerine "gizli" denir, not düşmez. */}
                    {Number.isNaN(sezon.dagitilamayan) && (
                      <div data-kz-bolum-dagitilamayan={b.ad} data-kz-dagitilamayan-gizli style={{ fontSize: 11, color: "var(--erp-text-3)", marginTop: 4 }}>
                        Teslim girilmeyen aylarda maaş var; tutarı {GIZLI_HUCRE} (sezonlara dağıtılamayan kısım gösterilmez).
                      </div>
                    )}
                    {sezon.dagitilamayan > 0 && (
                      <div data-kz-bolum-dagitilamayan={b.ad} style={{ fontSize: 11, color: "var(--erp-warn)", marginTop: 4 }}>
                        Teslim girilmeyen aylardaki {para(sezon.dagitilamayan)} maaş hiçbir sezona dağıtılamadı (dönem çift başına dahil).
                      </div>
                    )}
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Personel bazında <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}>— seçili dönem</span></div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {kisiler.length === 0 ? <span style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Bu dönemde giriş yok</span> : kisiler.map((k) => (
                        <span key={k.personel} data-kz-bolum-personel={k.personel} className="mono" style={{ fontSize: 12, background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-pill)", padding: "3px 10px" }}>
                          <b>{k.personel}</b> · {k.adet.toLocaleString("tr-TR")} adet · {para(k.tahakkuk)}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Girişler <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}>— seçili dönem, {girisler.length} teslim</span></div>
                    <div style={{ overflowX: "auto", maxHeight: 320, overflowY: "auto" }}>
                      <table style={{ borderCollapse: "collapse", minWidth: "100%" }}>
                        <thead><tr>{["Tarih", "Üretim", "Model · renk", "Proses", "Personel", "Adet", "Ücret", "Tutar"].map((h, i) => <th key={h} style={{ ...th, textAlign: i < 5 ? "left" : "right" }}>{h}</th>)}</tr></thead>
                        <tbody>
                          {girisler.map((g) => (
                            <tr key={g.id} data-kz-bolum-giris={g.siparisNo}>
                              <td className="mono" style={{ ...td, textAlign: "left" }}>{tarihYaz ? tarihYaz(g.tarih) : g.tarih}</td>
                              <td className="mono" style={{ ...td, textAlign: "left", fontWeight: 700 }}>{g.siparisNo}</td>
                              <td style={{ ...td, textAlign: "left" }}>{g.model}{g.renk ? ` · ${g.renk}` : ""}</td>
                              <td style={{ ...td, textAlign: "left" }}>{g.proses}</td>
                              <td style={{ ...td, textAlign: "left" }}>{g.personel || "—"}</td>
                              <td className="mono" style={td}>{g.adet.toLocaleString("tr-TR")}</td>
                              <td className="mono" style={td}>{g.ucret.toLocaleString("tr-TR")} ₺</td>
                              <td className="mono" style={{ ...td, fontWeight: 700 }}>{para(g.tutar)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}
          </React.Fragment>))}
        </div>
      )}

      <div style={{ fontSize: 11, color: "var(--erp-text-3)", lineHeight: 1.5 }}>
        Satılan malın maliyeti: mamulde <b>reçetedeki hammaddeler</b>, diğer ürünlerde kendisi — fiyat
        <b>son 3 ayın alış ortalaması</b> (o renk); son alış daha eskiyse o günün dolar kuruyla bugüne
        taşınmış hâli; alış yoksa kart fiyatı. Bugünün maliyeti — parti bazlı gerçek maliyet değil.
        İşçilik ayrı satırda. Döviz tutarları <b>bugünkü kurla</b> TL'ye çevriliyor.
      </div>
    </div>
  );
}
