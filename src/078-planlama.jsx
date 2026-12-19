// ================= TEDARİK PLANLAMA =================
//
// 19 Eylül (2. madde, 12. tur): satış siparişini karşılamak için üretim açma, satın alma siparişi
// açma ve hammadde satın alma planlama.
//
// KURALLAR:
//   • KALEM İKİYE BÖLÜNÜR: kısmi planlamada kalemin planlanan parçası ayrı, kalan parçası ayrı
//     kayıt olur. Miktarı azaltmak, kalan miktarı sessizce kaybetmek ve bir daha planlanamaz hale
//     getirmek demekti. (Üst matris bu bölünmeyi göstermez — bkz. v1.339.0.)
//   • REZERVASYON DEFTERİ: üretim kararı alındığında MEVCUT stoktan da ayırmak gerekir; o
//     miktarın alışı yoktur, dolayısıyla alış kaleminde izi de yoktur. Ayrı defter tutuluyor.
//   • Aynı ürün/renk/beden için FARKLI fişlere planlanmış tekrar eden kalemler otomatik
//     birleştirilmiyor: ayrı tedarik kayıtlarını temsil ediyorlar, birleştirmek hangi malın
//     hangi fişten geldiğini kaybettirirdi.
// SAF PLAN HESABI (v1.744.221 — yerel ve sunucu yolu ORTAK): seçilen kalemlerden üretim emirleri, hammadde rezervasyonları ve siparişin yeni
// kalem listesi (planlanan kalem bağlı; kısmi planlamada bölünen yeni kalem). Kayıt yazmaz. `numara(i)`: i. emrin numarası (0'dan).
// Planlanacak bir şey yoksa null. Kurallar aşağıda, eskiden planlaUretim'in içindeydi (değişmedi).
function uretimPlaniKur({ satisSiparis, satisSiparisId, girdiListesi, uretim, stok, tanimlar, siparisler, stokRezervasyonlari, numara }) {
  // Aynı ÜRÜN + RENKTEKİ kalemleri tek üretim siparişinde topla.
  // ANAHTARDA ÜRÜN DE VAR (v1.532.0 — toplu planlama): eskiden yalnız renkti; çağrı hep TEK ürünün
  // satırlarıyla geldiği için yetiyordu. Toplu planlamada farklı modellerin aynı adlı rengi (iki modelde
  // "Siyah") tek üretime karışırdı. Her grup bir üretim: 20 satır seçildiyse 20 üretim.
  const renkGruplari = {};
  girdiListesi.forEach((g) => {
    const k = satisSiparis.kalemler.find((x) => x.id === g.kalemId);
    if (!k) return;
    const kalan = k.miktar - (k.karsilanan || 0);
    const miktar = g.miktar != null ? Math.min(g.miktar, kalan) : kalan;
    if (miktar <= 0) return;
    // KUTU RENGİ DE ANAHTARDA (v1.569.0, denetim): aynı ürün+renkte farklı kutu seçilmiş satırlar tek üretimde
    // birleşiyor, üretimin `ambalaj`ı yalnız ilk satırın kutusunu taşıyor — öbür satırlar yanlış kutudan düşüyordu.
    const grupAnahtari = `${k.urunId}|${k.renk}|${(k.ambalaj && k.ambalaj.renk) || ""}`;
    if (!renkGruplari[grupAnahtari]) renkGruplari[grupAnahtari] = [];
    renkGruplari[grupAnahtari].push({ renk: k.renk, renkId: k.renkId || null, kalemId: k.id, beden: k.beden, miktar, urunAd: k.urunAd, urunId: k.urunId, ambalaj: k.ambalaj || null });
  });

  const yeniUretimler = [];
  const referanslar = {}; // kalemId -> uretimNo
  const kaynaklar = {};   // bölünen yeni kalemId -> kaynak kalemId (sunucu yeni kalemin plan dışı alanlarını kaynağın SUNUCUDAKİ hâlinden kurar)
  // HATA DÜZELTMESİ: numara eskiden `uretim.length` üzerinden üretiliyordu. Bir üretim siparişi
  // silindiğinde dizi kısalıyor ve BİR SONRAKİ planlama, hâlâ kullanımda olan bir numarayı
  // yeniden veriyordu. İki farklı üretim aynı numarayı taşıyınca, satış kalemlerinin
  // `planlama.referansNo` bağlantısı yanlış kayda gidiyor; silme işlemi de ilgisiz kalemlerin
  // planlamasını temizliyordu. Doğrusu: dizinin uzunluğu değil, KULLANILMIŞ EN BÜYÜK numara.
  // SİLİNENLER DE SAYILIYOR: numara serbest kalmıyor, çöpteki üretimin numarası yeniden
  // verilmiyor. Aksi halde eski etiket ve parça barkodları yeni üretime aitmiş gibi görünürdü.
  // NUMARA ÇAĞIRANDAN (v1.744.221): yerel kipte en büyük + 1 (aşağıdaki kural), bulutta yer tutucu — numarayı sunucu verir.
  let sira = -1;
  Object.values(renkGruplari).forEach((satirlar) => {
    const renk = satirlar[0].renk;
    sira++;
    const uretimNo = numara(sira);
    const urun = stok.find((p) => p.id === satirlar[0].urunId);
    // Elle açılan üretimle AYNI adım kuralı (v1.477.0, `uretimProsesAdimlari`): ara prosesler baştan
    // yerinde (önceden iş verilirken sonradan ekleniyordu) ve ara proses adı normal adım olmuyor.
    const prosesIlerleme = uretimIlkIlerleme(urun, renk, tanimlar, (satirlar.find((x) => x.renkId) || {}).renkId || null);
    yeniUretimler.push({
      id: uid("uretim"),
      siparisNo: uretimNo,
      // takipKodu: barkod/tarama amaçlı, siparisNo'dan BAĞIMSIZ bir alan — siparisNo fiş/cari takibinde
      // kullanılan iş mantığına bağlıyken, takipKodu sadece bu üretimi (kendi id'sinden) bulmak için
      // kullanılır. İkisi ayrı tutulduğu için biri değişse/yeniden adlandırılsa bile diğeri etkilenmez.
      takipKodu: uretimNo,
      // rezervasyonSiparisId: bu üretimi TALEP EDEN satış siparişinin GERÇEK kimliği (id, siparisNo
      // değil). Üretim tamamlanıp mamul stoğa eklendiğinde bu kimlik stok hareketine de taşınır —
      // böylece "bu ürün hangi satıştan geldi" sorusu tahmine değil, kesin bir zincire dayanır.
      rezervasyonSiparisId: satisSiparisId,
      // Kutu bilgisi üretim emrine KOPYALANIR (referansla bırakılmaz): atölyedeki kişi üretim
      // kartına baktığında hangi kutuya gireceğini görmeli, satış siparişini açmak zorunda
      // kalmamalı. Ayrıca satış siparişi sonradan değişse bile o an basılmış emir tutarlı kalır.
      // Kutu tercihi ÖNCE kalemden, yoksa siparişten alınır — kutu artık kalem bazında
      // seçiliyor (bkz. ambalajRengiUygula). Yalnızca siparişe bakmak, kalem bazlı seçimi
      // görmüyordu ve üretim hep reçetedeki varsayılan kutuyu (Standart) tüketiyordu.
      ambalaj: (() => {
        // "Kutusuz" (v1.744.104) da bir SEÇİMDİR: emre taşınır (tercih yoksa kutu, kutunun düştüğü adımda üretim kartından seçilir).
        const kalemAmbalaj = satirlar.find((x) => x.ambalaj && (x.ambalaj.renk || x.ambalaj.kutusuz));
        if (kalemAmbalaj) return kalemAmbalaj.ambalaj;
        const kaynakSip = siparisler.find((x) => x.id === satisSiparisId);
        return kaynakSip && kaynakSip.ambalaj && (kaynakSip.ambalaj.renk || kaynakSip.ambalaj.kutusuz) ? kaynakSip.ambalaj : null;
      })(),
      model: satirlar[0].urunAd,
      adet: satirlar.reduce((s, x) => s + x.miktar, 0),
      beden: `${olcuGoster(renk) ? `${olcuGoster(renk)} · ` : ""}${satirlar.map((x) => `${olcuMiktarMetni(x.beden, x.miktar)}`).join(", ")}`,
      urunId: satirlar[0].urunId,
      renk,
      // Aynı beden iki satırda gelirse TOPLANIR (v1.569.0): tüketim/rezervasyon `.find` ile ilk kaydı okuyordu,
      // ikinci satırın malzemesi eksik düşülüp eksik ayrılıyordu.
      bedenMiktarlari: satirlar.reduce((liste, x) => {
        const var_ = liste.find((b) => b.beden === x.beden);
        if (var_) var_.miktar += x.miktar; else liste.push({ beden: x.beden, miktar: x.miktar });
        return liste;
      }, []),
      stogaEklendiMi: false,
      prosesIlerleme,
      termin: "",
      not: `Kaynak: ${satisSiparis.siparisNo}`,
      asama: "Planlandı",
      olusturuldu: new Date().toISOString(),
    });
    satirlar.forEach((x) => { referanslar[x.kalemId] = uretimNo; });
  });
  if (yeniUretimler.length === 0) return null;

  // ---- OTOMATİK HAMMADDE REZERVASYONU ----
  // Üretim kararı alındığı an, reçeteye göre gereken hammaddenin MEVCUT STOKTA bulunan kısmı
  // bu siparişe ayrılır. Ayırmazsak, aynı malzeme başka bir siparişin üretimine gidebilir ve
  // bu sipariş üretime girdiğinde malzeme yok olur — eksik ancak o anda fark edilir.
  //
  // Yalnızca SERBEST (başka siparişe ayrılmamış) miktar rezerve edilir; zaten rezerve olanı
  // ikinci kez ayırmak, aynı malı iki siparişe söz vermek olurdu.
  // Stokta olmayan kısım rezerve EDİLMEZ — o, satın alma ile karşılanır ve alış rezervasyonu
  // olarak zaten kaydediliyor.
  const yeniStokRez = [];
  yeniUretimler.forEach((u) => {
    const mamul = uretimUrunu(u, stok);
    if (!mamul || !Array.isArray(mamul.recete)) return;
    const toplamAdet = (u.bedenMiktarlari || []).reduce((t, bm) => t + (bm.miktar || 0), 0);
    // Hammadde+renk+beden bazında toplam ihtiyaç
    const ihtiyac = {};
    mamul.recete
      .filter((r) => /* "bu renkte kullanılmaz" (v1.744.102, AÇIK-8): tüketim / ihtiyaç yok */ !r.kullanilmaz && !ambalajKutusuzSatirMi(r, u, stok) && receteSatiriMamulRenginde(r, u.urunId, u.renk, u.renkId))
      .forEach((r) => {
        const bm = (u.bedenMiktarlari || []).find((x) => x.beden === receteSatiriBedenAdi(r, u.urunId, (u.bedenMiktarlari || []).map((y) => y.beden), u.olcuIdleri));
        const adet = r.mamulBeden === "Tüm Bedenler" ? toplamAdet : (bm ? bm.miktar : 0);
        if (!adet) return;
        const etkinRenk = ambalajRengiUygula(r, u, stok);
        const anahtar = `${r.hammaddeUrunId}|${etkinRenk}|${r.beden}`;
        if (!ihtiyac[anahtar]) {
          ihtiyac[anahtar] = { urunId: r.hammaddeUrunId, ad: r.hammaddeAd, renk: etkinRenk, beden: r.beden, birim: hammaddeBirimi(r.hammaddeUrunId, stok, r.birim), miktar: 0 };
        }
        ihtiyac[anahtar].miktar = stokYuvarla(ihtiyac[anahtar].miktar + receteTuketimi(r.miktar, adet));   // ortak kural (050, v1.744.128)
      });

    Object.values(ihtiyac).forEach((h) => {
      if (!(h.miktar > 0)) return;
      // AYNI ÜRETİM İÇİN İKİNCİ KEZ REZERVASYON YAZILMAZ.
      //
      // Bildirilen belirti: bir malzemenin talep listesinde AYNI sipariş dört kez, hepsi
      // "talep 20". Planlama aynı üretim için tekrar çalıştığında rezervasyon defterine ikinci
      // bir kayıt ekliyordu; talep de o kadar kat büyüyordu.
      //
      // Anahtar (üretim no + malzeme): bir üretimin bir malzemeye ihtiyacı TEK bir taleptir.
      // Miktar değiştiyse doğru davranış eskisini güncellemek olurdu; ama planlama miktarı
      // yeniden hesapladığı için ikinci yazımı ATLAMAK yeterli — eski kayıt zaten aynı hesabın
      // sonucu. Kullanıcı üretimi değiştirdiyse planlamayı temizleyip yeniden planlıyor.
      const zatenVar = [...(stokRezervasyonlari || []), ...yeniStokRez].some((r) =>
        r.uretimNo === u.siparisNo && r.urunId === h.urunId && r.renk === h.renk && r.beden === h.beden);
      if (zatenVar) return;
      // Rezervasyon TAM İHTİYAÇ kadar yazılır — stokta olan kadarıyla SINIRLANMAZ.
      //
      // Rezervasyon bir TALEPTİR: "bu sipariş bu malzemeden şu kadar isteyecek". Talebi stokla
      // kısmak, mevcut olmayanı hiç talep etmemek demekti; o zaman açık ihtiyaç görünmez ve
      // satın alma neye göre yapılacağını bilemezdi.
      //
      // Stokun yetip yetmediği AYRI bir hesaptır (bkz. rezervasyonKarsilama): talepler stoğa
      // tarih sırasıyla dağıtılır, karşılanamayan kısım "açık" olarak kalır ve satın almayı o
      // sayı yönlendirir.
      yeniStokRez.push({
        id: uid("srez"),
        urunId: h.urunId, urunAd: h.ad, renk: h.renk, beden: h.beden, birim: h.birim,
        siparisId: satisSiparisId, siparisNo: satisSiparis.siparisNo,
        uretimNo: u.siparisNo,
        miktar: h.miktar, tuketilen: 0,
        tarih: new Date().toISOString(),
      });
    });
  });

  // ÖNEMLİ: bir kalemin SADECE BİR KISMI planlanmışsa (örn. 2 çiftlik bir kalemin 1 çifti üretime
  // verildiyse), o kalemi OLDUĞU GİBİ "planlandı" işaretlemek YANLIŞTIR — geri kalan (planlanmamış)
  // miktar sessizce kaybolur, bir daha planlanamaz hale gelir. Bunun yerine kalem İKİYE BÖLÜNÜR:
  // planlanan miktar kadar bir kalem (planlama dolu) + kalan miktar kadar YENİ bir kalem (planlama
  // boş, hâlâ "bekleyen" listesinde görünmeye devam eder).
  const girdiMiktarlari = {}; // kalemId -> bu çağrıda planlanan miktar
  girdiListesi.forEach((g) => {
    const k = satisSiparis.kalemler.find((x) => x.id === g.kalemId);
    if (!k) return;
    const kalanOncesi = k.miktar - (k.karsilanan || 0);
    const planlanan = g.miktar != null ? Math.min(g.miktar, kalanOncesi) : kalanOncesi;
    if (planlanan > 0) girdiMiktarlari[g.kalemId] = planlanan;
  });

  const yeniKalemler = [];
  {
    const s = satisSiparis;
    s.kalemler.forEach((k) => {
      const uretimNo = referanslar[k.id];
      const planlananMiktar = girdiMiktarlari[k.id];
      if (!uretimNo || !planlananMiktar) { yeniKalemler.push(k); return; }
      const kalanOncesi = k.miktar - (k.karsilanan || 0);
      if (planlananMiktar >= kalanOncesi) {
        // Kalemin TÜM kalan miktarı planlandı — bölmeye gerek yok, doğrudan işaretle.
        yeniKalemler.push({ ...k, planlama: { tip: "Üretim", referansNo: uretimNo } });
      } else {
        // KISMİ planlama: kalemi ikiye böl. İlk parça (planlananMiktar kadar) planlanmış sayılır;
        // ikinci parça (kalan fark) YENİ bir kalem olarak, planlanmamış şekilde eklenir — böylece
        // "Tedarik Planlama" ekranında hâlâ bekleyen olarak görünüp AYRICA planlanabilir. Orijinal
        // kalemde ZATEN teslim alınmış (karsilanan) bir miktar varsa, bu bilgi İLK (planlanan)
        // parçaya aktarılır — planlananMiktar zaten "karşılanmamış" kısımdan hesaplandığı için bu
        // tutarlıdır; ikinci (yeni ayrılan, henüz hiç planlanmamış) parça her zaman karsilanan=0'dır.
        yeniKalemler.push({ ...k, miktar: planlananMiktar + (k.karsilanan || 0), planlama: { tip: "Üretim", referansNo: uretimNo } });
        const yeniId = uid("kalem");
        kaynaklar[yeniId] = k.id;
        yeniKalemler.push({ ...k, id: yeniId, miktar: k.miktar - planlananMiktar - (k.karsilanan || 0), karsilanan: 0, planlama: null });
      }
    });
  }
  return { yeniUretimler, yeniStokRez, yeniKalemler, referanslar, kaynaklar };
}

// ALIŞ KAYNAK FİYATI (v1.744.950 — B-1b; 1.744.951 — B-1c). Planlamanın açtığı YENİ alış kalemine ürünün alış fiyatı yazılır (mevcut kural;
// satış fiyatından TÜRETİLMEZ). Önceden `(urun.alisFiyati) || 0` idi: ürünün alış fiyatı YOKSA alış kalemine GERÇEK SIFIR yazılıyordu.
// Kullanıcı (17 Aralık): "Yeni alış kaleminde kaynak alış fiyatı yoksa NULL/eksik kalsın, açıkça kayıtlı 0 ise 0 korunsun. Fiziksel
// planlama eksik fiyat yüzünden durmasın; fiyat tamamlanmadan fatura kesinleşmesin." (B-1c): "Bozuk, eksi veya sonsuz fiyatı sessizce
// NULL sayma; anlamlı veri hatası ver. Gerçek eksik/null ile açık sıfır ayrımı korunsun."
// Döner: sayı (açık 0 dahil) ya da null (eksik: ürün yok / alan yok / null / boş metin). Sayıya çevrilemeyen, eksi, sonsuz → HATA
// (`veriHatasi`; ileti ürünü ve değeri söyler). Çağıranlar planlamadan ÖNCE `alisFiyatAlani` ile denetler: hata varsa hiçbir şey yazılmaz.
// Fatura eksik fiyatı sunucuda reddeder (M8 K-8-1: "null → ret (eksik), 0 → geçerli açık sıfır").
function alisKaynakFiyati(urun) {
  if (!urun) return null;
  const v = urun.alisFiyati;
  if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) return null;
  const n = typeof v === "number" ? v : (typeof v === "string" && /^\s*\d+(\.\d+)?([eE][+-]?\d+)?\s*$/.test(v) ? Number(v) : NaN);
  if (Number.isFinite(n) && n >= 0) return n;
  const g = typeof v === "number" && !Number.isNaN(v) && !Number.isFinite(v) ? "sonsuz" : `"${String(v).slice(0, 40)}"`;
  const e = new Error(`Veri hatası: "${urun.ad || urun.id}" ürününün alış fiyatı geçersiz (${g}). Eksi, sonsuz ya da sayı olmayan fiyat `
    + "alış kalemine yazılmaz, eksik ya da 0 da sayılmaz. Ürün kartında alış fiyatını düzeltin (bilinmiyorsa boş bırakın: fiyat eksik). "
    + "Planlama yapılmadı, hiçbir kayıt değişmedi.");
  e.veriHatasi = true; e.istemci = true; e.urunId = urun.id;
  throw e;
}

// SONUCU BELİRSİZ SATIN ALMA İSTEĞİ — KALICI, KULLANICI / FİRMA SAHİPLİ KAYIT (B-1c, 1.744.951). 1.744.950'de kayıt yalnız bellekteydi:
// sayfa yenilenince istek kimliği kayboluyor, kullanıcı aynı seçimi yeni kimlikle gönderiyordu (ilk gönderim yazıldıysa KR131 — ne olduğu
// görünmüyordu). Kullanıcı (17 Aralık): "yeni satın alma isteğinin belirsiz sonucunu mevcut kalıcı, kullanıcı/firma sahipli kayıt
// mekanizmasına bağla. Sayfa yenilendiğinde kimlik ve gövde korunsun; kendiliğinden gönderilmesin. … Yeni bir kuyruk sistemi yazma."
// MEKANİZMA: 158 `stk2SahipliAnahtar` (A4 belirsiz işlem kayıtları; anahtar `<taban>@<firma>/<kullanıcı>`, kullanıcı = jetonun `sub`ı).
// Taban `STK2_BELIRSIZ_TABANLAR` listesinde: başkasının kaydı okunmaz / gösterilmez / gönderilmez, yalnız sayısı söylenir; silinmez.
// AKIŞ (158 fiş yazması ile aynı): gönderimden ÖNCE kayıt yazılır (sayfa istek sürerken kapanırsa da kalır); başarıda ya da kesin "yazılmadı"
// yanıtında silinir; belirsizde kalır. Kayıt varken YENİ satın alma planlaması yapılmaz (çift alış riski); çözüm yalnız "Aynı isteği gönder"
// (AYNI kimlik + AYNI gövde — yazıldıysa sunucu ilk sonucu döner, ikinci alış oluşmaz). Açılışta / yenilemede KENDİLİĞİNDEN GÖNDERİLMEZ.
const SATINALMA_BELIRSIZ_TABAN = "stk2:satinalma-plan-belirsiz";
const SATINALMA_BELIRSIZ_OLAY = "satinalma-belirsiz-degisti";
let _satinalmaBelirsizBellek = {};   // depo yazılamazsa (kota / gizli kip) yalnız bu sekmede, sahip anahtarıyla
function satinalmaBelirsizOku() {
  const a = stk2SahipliAnahtar(SATINALMA_BELIRSIZ_TABAN);
  try {
    const x = JSON.parse(window.localStorage.getItem(a) || "null") || _satinalmaBelirsizBellek[a] || null;
    return x && x.yuk && x.yuk.istek && x.parmak && x.satisSiparisId ? x : null;
  } catch (e) { return _satinalmaBelirsizBellek[a] || null; }
}
function satinalmaBelirsizYaz(x) {
  const a = stk2SahipliAnahtar(SATINALMA_BELIRSIZ_TABAN);
  let kalici = true;
  try { if (x) window.localStorage.setItem(a, JSON.stringify(x)); else window.localStorage.removeItem(a); }
  catch (e) { kalici = false; }
  if (x && !kalici) _satinalmaBelirsizBellek[a] = x; else delete _satinalmaBelirsizBellek[a];
  try { window.dispatchEvent(new Event(SATINALMA_BELIRSIZ_OLAY)); } catch (e) { /* */ }
  return kalici;
}
// Bu cihazdaki BAŞKA kullanıcı / firmaya ait (ya da sahipsiz) satın alma belirsiz kayıtlarının SAYISI — değerleri okunmaz.
function satinalmaBelirsizDigerSayisi() {
  const benim = stk2SahipliAnahtar(SATINALMA_BELIRSIZ_TABAN);
  let n = 0;
  try { Object.keys(window.localStorage).forEach((k) => { if (k !== benim && (k === SATINALMA_BELIRSIZ_TABAN || k.startsWith(SATINALMA_BELIRSIZ_TABAN + "@"))) n += 1; }); }
  catch (e) { /* depo yok */ }
  return n;
}
// SONUCU BELİRSİZ D1 ÜRETİM PLANI İSTEĞİ (1.744.953 — kullanıcı, 17 Aralık: "yanıt kaybında çift emrin reddedilmesi tek başına sonuç doğrulama
// değildir. Mevcut kalıcı, sahipli istek mekanizmasını kullanarak kullanıcıya ilk işlemin sonucunu buldur; sayfa yenilemesinde belirsiz işlem
// kaybolmasın. Yeni kuyruk sistemi kurma."). Satın alma kaydıyla AYNI mekanizma (158 sahip kovası, `STK2_BELIRSIZ_TABANLAR`), ayrı taban.
// Kayıt gönderimden ÖNCE yazılır (yalnız D1 `siparis_uretim_planla`; karışık onayda satın alma yarısı aynı kayıttadır — tek işlem). Sonucu
// bulmak: şerit düğmesi (URETIM_BELIRSIZ_DUGME) AYNI istek kimliği + AYNI gövdeyi gönderir; sunucu (M10) `pln_istek`te bu kimliği bulursa İLK işlemin kayıtlı
// sonucunu döndürür (zatenVar) — ekran o sonucu uygular. İlk gönderim sunucuya hiç ulaşmadıysa aynı onay şimdi yazılır ya da nedeni söylenir.
// Salt-okur bir "sonuç sorgula" işlevi YOK (seçim: sunucu değişikliği gerektirirdi; aynı kimlikli yeniden gönderim bunu güvenle karşılıyor).
const URETIM_BELIRSIZ_TABAN = "stk2:uretim-plan-belirsiz";
// Şerit düğmesinin adı (1.744.954 — kullanıcı: metin gerçek davranışa uysun). Düğme SORGU DEĞİL: aynı istek kimliği + aynı gövdeyi YENİDEN
// GÖNDERİR. Sunucu (M10, idempotent) ilk isteği yazmışsa onun sonucunu döndürür; ilk istek hiç ulaşmamışsa aynı istek şimdi yazılır, yani işlem
// şimdi tamamlanır. Eski ad ("Sonucu sunucudan öğren") ikinci durumu gizliyordu. Mekanizma değişmedi, yalnız ad ve açıklamalar.
const URETIM_BELIRSIZ_DUGME = "Aynı isteği gönder (sonucu getir ya da tamamla)";
const URETIM_BELIRSIZ_OLAY = "uretim-belirsiz-degisti";
let _uretimBelirsizBellek = {};
function uretimBelirsizOku() {
  const a = stk2SahipliAnahtar(URETIM_BELIRSIZ_TABAN);
  try {
    const x = JSON.parse(window.localStorage.getItem(a) || "null") || _uretimBelirsizBellek[a] || null;
    return x && x.yuk && x.yuk.istek && x.parmak && x.satisSiparisId && x.plan ? x : null;
  } catch (e) { return _uretimBelirsizBellek[a] || null; }
}
function uretimBelirsizYaz(x) {
  const a = stk2SahipliAnahtar(URETIM_BELIRSIZ_TABAN);
  let kalici = true;
  try { if (x) window.localStorage.setItem(a, JSON.stringify(x)); else window.localStorage.removeItem(a); }
  catch (e) { kalici = false; }
  if (x && !kalici) _uretimBelirsizBellek[a] = x; else delete _uretimBelirsizBellek[a];
  try { window.dispatchEvent(new Event(URETIM_BELIRSIZ_OLAY)); } catch (e) { /* */ }
  return kalici;
}
function uretimBelirsizDigerSayisi() {
  const benim = stk2SahipliAnahtar(URETIM_BELIRSIZ_TABAN);
  let n = 0;
  try { Object.keys(window.localStorage).forEach((k) => { if (k !== benim && (k === URETIM_BELIRSIZ_TABAN || k.startsWith(URETIM_BELIRSIZ_TABAN + "@"))) n += 1; }); }
  catch (e) { /* depo yok */ }
  return n;
}
// Yanıt kesin "yazılmadı" mı? Yazılmadığı ancak sunucu istek defterine BAKTIKTAN sonra dönen retlerde kesindir. Defterden ÖNCE dönebilen
// retler (yetki 42501, oturum, paket yok, başkasının isteği M2426) ilk gönderimin sonucunu söylemez: yeniden gönderimde kayıt KALIR.
// İlk gönderimde (kayıt bu çağrıda yazıldı) her kodlu ret kesindir — sunucu hiçbir şey yazmadan döndü.
function satinalmaSonucuBelirsizMi(e, tekrar) {
  const m = String((e && e.message) || e || "");
  if ((e && e.agHatasi) || /Supabase 50[234]\b/.test(m)) return true;
  if (!tekrar) return false;
  return /\b42501\b|permission denied|Supabase 40[134]\b|PGRST20[12]|PGRST30\d|JWT|Could not find the function|M2426/.test(m) || (e && (e.kod === "42501" || e.kod === "M2426"));
}

// SATIN ALMA PLANI (saf; v1.744.949 — B-1; 1.744.950'de kancanın dışına alındı — birim sınaması, davranış aynı). Bugünkü kurallar AYNEN (eskiden planlaSatinAlma'nın içindeydi): her girdi kalanla kırpılır,
// alış kalemi ürünün alış fiyatını taşır (`alisFiyatAlani` — görmeyen kullanıcıda fiyat alanı hiç oluşmaz; fiyat yoksa null, 1.744.950), `ayriAyri`de ürün+renk başına
// ayrı alış; kısmi planlamada satış kalemi ikiye bölünür (planlanan + karşılanan / kalan; kalan parça yeni kimlik, bağ boş, karşılanan 0).
// `numara(i)`: i. alışın numarası (yerel kipte sırayla ALS-n, bulutta yer tutucu «ALSn» — numarayı sunucu verir).
// Döner: null (planlanacak yok) ya da { yeniAlislar, yeniKalemler (satışın yeni kalem listesi), planlananlar: [{ kalem, miktar, alisNo,
// alisKalem, kalanKalem }] }.
function satinAlmaPlaniKur({ satisSiparis, satisSiparisId, girdiListesi, cariId, ayriAyri, stok, alisFiyatAlani, numara }) {
  const alisKalemleri = [];
  const referanslar = {}; // kalemId -> bu çağrıda planlanan miktar (0'dan büyükse referans oluşur)
  const kalemGrubu = {}; // kalemId -> alış grubu anahtarı (ayriAyri'da ürün|renk, değilse tek grup)
  const alisKalemiNe = {}; // satış kalemId -> alış kalemi
  girdiListesi.forEach((g) => {
    const k = satisSiparis.kalemler.find((x) => x.id === g.kalemId);
    if (!k) return;
    const kalan = k.miktar - (k.karsilanan || 0);
    const miktar = g.miktar != null ? Math.min(g.miktar, kalan) : kalan;
    if (miktar <= 0) return;
    const urun = (stok || []).find((p) => p.id === k.urunId);
    const grup = ayriAyri ? `${k.urunId}|${k.renk}` : "tek";
    const ak = {
      id: uid("kalem"), urunId: k.urunId, urunAd: k.urunAd, birim: k.birim,
      renk: k.renk, beden: k.beden, miktar, ...alisFiyatAlani(urun), karsilanan: 0,
      _grup: grup,
    };
    alisKalemleri.push(ak);
    alisKalemiNe[k.id] = ak;
    referanslar[k.id] = miktar;
    kalemGrubu[k.id] = grup;
  });
  if (alisKalemleri.length === 0) return null;

  // Grup başına bir alış siparişi; numaralar sırayla.
  const grupSirasi = [];
  alisKalemleri.forEach((x) => { if (!grupSirasi.includes(x._grup)) grupSirasi.push(x._grup); });
  const yeniAlislar = [];
  const grupNo = {};
  grupSirasi.forEach((g, i) => {
    const alisNo = numara(i, yeniAlislar);
    grupNo[g] = alisNo;
    yeniAlislar.push(alisSiparisiKur(alisNo, alisKalemleri.filter((x) => x._grup === g).map(({ _grup, ...x }) => x)));
  });

  function alisSiparisiKur(alisNo, kalemler) { return {
    id: uid("sip"),
    siparisNo: alisNo,
    tip: "Alış", cariId,
    tarih: bugunYerel(), teslimTarihi: "",
    not: `Kaynak: ${satisSiparis.siparisNo}`,
    // rezervasyonSiparisId: bu alışı TALEP EDEN satış siparişinin GERÇEK kimliği (id). Alış teslim
    // alınıp stoğa girdiğinde bu kimlik stok hareketine de taşınır — "bu ürün hangi satıştan geldi"
    // sorusu artık tahmine değil, kesin bir zincire dayanır.
    rezervasyonSiparisId: satisSiparisId,
    durum: "Bekliyor",
    kalemler,
    teslimSayaci: 0,
    // Bağlı satış siparişinde daha önce bir defter tercihi seçildiyse, oluşan alış siparişi de
    // aynı tercihle başlar — kullanıcı tekrar seçmek zorunda kalmaz.
    defterTercihi: satisSiparis.defterTercihi || "",
    olusturuldu: new Date().toISOString(),
    olusturan: damgaKullaniciAdi() || undefined,   // kimin açtığı (v1.645.9, 048) — Son işlemler akışı
  }; }

  // ÖNEMLİ: bir kalemin SADECE BİR KISMI planlanmışsa, kalemi olduğu gibi "planlandı" işaretlemek
  // YANLIŞTIR — geri kalan (planlanmamış) miktar sessizce kaybolur. Bunun yerine kalem İKİYE
  // BÖLÜNÜR: planlanan miktar kadar bir kalem (planlama dolu) + kalan miktar kadar YENİ bir kalem
  // (planlama boş, hâlâ "bekleyen" listesinde görünmeye devam eder) — üretim planlamasıyla BİREBİR
  // aynı mantık (bkz. planlaUretim).
  const yeniKalemler = [];
  const planlananlar = [];
  satisSiparis.kalemler.forEach((k) => {
    const planlananMiktar = referanslar[k.id];
    if (!planlananMiktar) { yeniKalemler.push(k); return; }
    const alisNo = grupNo[kalemGrubu[k.id]];
    const kalanOncesi = k.miktar - (k.karsilanan || 0);
    if (planlananMiktar >= kalanOncesi) {
      yeniKalemler.push({ ...k, planlama: { tip: "Satınalma", referansNo: alisNo } });
      planlananlar.push({ kalem: k, miktar: planlananMiktar, alisNo, alisKalem: alisKalemiNe[k.id], kalanKalem: null, kalanSira: null });
    } else {
      yeniKalemler.push({ ...k, miktar: planlananMiktar + (k.karsilanan || 0), planlama: { tip: "Satınalma", referansNo: alisNo } });
      const kalanKalem = { ...k, id: uid("kalem"), miktar: k.miktar - planlananMiktar - (k.karsilanan || 0), karsilanan: 0, planlama: null };
      yeniKalemler.push(kalanKalem);
      planlananlar.push({ kalem: k, miktar: planlananMiktar, alisNo, alisKalem: alisKalemiNe[k.id], kalanKalem, kalanSira: yeniKalemler.length - 1 });
    }
  });
  return { yeniAlislar, yeniKalemler, planlananlar };
}

function usePlanlama(d) {
  const {
    uretim, stok, tanimlar, siparisler, cariler, stokRezervasyonlari, showToast,
    setUretim, setSiparisler, setStokRezervasyonlari, setStok, cop,
  } = d;
  // 7b-2 (17 Aralık): satın alma planlaması yeni ALIŞ kalemine ürünün alış fiyatını yazar. Bu kullanıcı alış siparişi fiyatını görmüyorsa
  // (320 `siparisTipFiyatGorur`; görme özeti oturumun Tanımlar kaydından — sunucuyla aynı eşleşme) fiyat alanı hiç oluşmaz (`gizliAlanlar`);
  // yazılsaydı sunucu KR168 ile bütün planlamayı reddederdi. Fiyatı yetkili kullanıcı sonra girer. Koruma görülmediyse bugünkü davranış.
  // B-1c (1.744.951): girdi ÜRÜNDÜR; fiyat yalnız gören kullanıcıda okunur (`alisKaynakFiyati` — bozuk fiyat hata atar; görmeyende hiç okunmaz).
  const alisFiyatAlani = useCallback((urun) => (siparisTipFiyatGorur(_oturumTanimKullanicisi(tanimlar), "Alış") ? { birimFiyat: alisKaynakFiyati(urun) } : { gizliAlanlar: ["fiyat"] }), [tanimlar]);
  // Planlamadan ÖNCE veri denetimi: hata varsa ileti + hiçbir şey yazılmaz (yerel kipte güncelleyicinin içinde hata atılmasın).
  const alisFiyatVeriHatasi = useCallback((urunler) => {
    try { (urunler || []).forEach((u) => alisFiyatAlani(u)); return null; }
    catch (e) { if (e && e.veriHatasi) return e; throw e; }
  }, [alisFiyatAlani]);
  // Sonucu bilinmeyen satın alma isteği: kalıcı sahipli kayıt (yukarıda `satinalmaBelirsizOku` — B-1c; 1.744.950'deki bellek kaydının yerine).

// ÜRETİM PLANLAMA — SUNUCU YOLU (v1.744.221, 174 `uretim_planla`). Plan bugünkü kurallarla yerelde hesaplanır (uretimPlaniKur), numara yerine
// yer tutucuyla; sunucu emir + kalem bağı / bölme + rezervasyonu TEK işlemde yazar ve numarayı verir. Ancak "yazıldı" yanıtından sonra ekran,
// yerel kopya ve fark tabanı güncellenir — yazma katmanı bu kayıtları bir daha göndermez. Reddedilirse (başka cihaz aynı kalemi planlamış:
// KR131, paket yok, bağlantı yok) HİÇBİR şey değişmez; false döner, çağıran formu temizlemez.
// Kalem farkı YALNIZ planın dokunduğu kalemler (bağlanan + bölünen yeni): bölme sonraki kalemlerin `sira`sını kaydırır, onlar sunucuya bu
// işlemle gitmez (kayma bir sonraki sipariş yazmasında olağan yoldan gider; sunucu başka cihazın bağına dokunulmasını reddederdi).
// D1 (YENİ STOK MODELİ AÇIK; 1.744.952, M10 `siparis_uretim_planla`, tasarım 246 + kullanıcı kararları K-1…K-4). Eski yol D1'de HER ZAMAN
// reddedilir (M2130: emirde rezervasyon bağı; eski rezervasyon tablosu kapalı). D1'de: emir rezervasyon bağı BOŞ (A2-R / A3-R), eski
// hammadde rezervasyonu YAZILMAZ (yeni modelde ayırma üretime başlatırken açıkça yapılır), "bu emir şu kalem için açıldı" bilgisi sunucunun
// KÖKEN tablosuna yazılır (tahsis değildir — stok / ihtiyaç hesaplarına girmez). Paket yoksa açık iletiyle durur (6 Aralık); 174'e dönülmez.
// KARIŞIK ONAY (K-4, mevcut kural): aynı onaydaki satın alma kalemleri `secenek.satinalma` ile gelir ve AYNI sunucu işleminde yazılır —
// biri reddedilirse ikisi de yazılmaz. Satın alma planı üretim planının kalemlerinin ÜSTÜNE kurulur (aynı fotoğraf; bölmeler tutarlı).
// Sonucu bilinmeyen istek için ayrı kalıcı kayıt BU DİLİMDE YOK (seçim): aynı kalemin yeni bir istekle yeniden planlanması sunucuda KR131
// ile reddedilir (siparis-uretim P-13 ölçümü) — çift emir / çift alış oluşmaz; ileti sonucu bilinmediğini söyler.
const uretimPlaniSunucuyaKaydet = async (satisSiparisId, girdiListesi, secenek) => {
  const d1 = eskiYolD1Kapali();
  const sa0 = d1 && secenek && secenek.satinalma && (secenek.satinalma.girdiler || []).length ? secenek.satinalma : null;
  // Seçimin parmak izi (sipariş + üretim kalemleri / miktarları + aynı onaydaki satın alma kalemleri ve tedarikçisi).
  const sirala = (l) => (l || []).map((g) => [String(g.kalemId), g.miktar == null ? null : Number(g.miktar)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const parmak = JSON.stringify([satisSiparisId, sirala(girdiListesi), sa0 ? [sa0.cariId || "", sirala(sa0.girdiler)] : null]);
  const belirsiz = d1 ? uretimBelirsizOku() : null;
  // Çözüm isteği yalnız kayıttaki isteği gönderir; kayıt yoksa (başka sekmede çözüldü / dönem değişti) YENİ planlama açmaz.
  if (secenek && secenek.belirsizCoz && (!belirsiz || belirsiz.parmak !== parmak)) {
    showToast("Bu oturumda sonucu belirsiz üretim planlama isteği bulunamadı (başka sekmede çözülmüş olabilir). Hiçbir şey gönderilmedi.");
    return false;
  }
  if (belirsiz && belirsiz.parmak !== parmak) {
    showToast(`Sonucu belirsiz bir üretim planlama isteği var (${belirsiz.siparisNo || belirsiz.satisSiparisId}: ${belirsiz.kalemMetni || ""}). `
      + `Önce onu çözün: «${URETIM_BELIRSIZ_DUGME}» düğmesi (sipariş listesinin ya da planlama bölümünün başında) aynı isteği yeniden gönderir — ilk istek yazıldıysa sonucu gelir, hiç ulaşmadıysa şimdi tamamlanır. `
      + "Yeni planlama yapılmadı.");
    return false;
  }
  const satisSiparis = belirsiz ? belirsiz.satisSiparis : (siparisler || []).find((s) => s.id === satisSiparisId);
  if (!satisSiparis) return false;
  // bayat-muaf: tek bekleme sunucu yanıtı; plan ve yük ondan ÖNCE bu fotoğraftan kurulur, uygulama güncel listeye yalnız dokunulan kalemleri işler.
  // Yeniden gönderimde plan, satın alma planı ve yük KAYITTAN gelir (aynı kimlik + aynı gövde) — bugünkü ekrandan yeniden kurulmaz.
  const plan = belirsiz ? belirsiz.plan
    : uretimPlaniKur({ satisSiparis, satisSiparisId, girdiListesi, uretim, stok, tanimlar, siparisler, stokRezervasyonlari, numara: PLAN_YER });
  if (!plan) return true;
  if (d1 && !belirsiz) {
    plan.yeniUretimler = plan.yeniUretimler.map((u) => ({ ...u, rezervasyonSiparisId: null }));
    plan.yeniStokRez = [];
  }
  const sa = belirsiz ? belirsiz.sa : sa0;
  let saPlan = belirsiz ? belirsiz.saPlan : null;
  if (sa && !belirsiz) {
    try {
      saPlan = satinAlmaPlaniKur({ satisSiparis: { ...satisSiparis, kalemler: plan.yeniKalemler }, satisSiparisId, girdiListesi: sa.girdiler, cariId: sa.cariId,
        ayriAyri: false, stok, alisFiyatAlani, numara: (i) => ALIS_YER(i) });
    } catch (e) {
      if (e && e.veriHatasi) { showToast(`${e.message} Üretim de planlanmadı (aynı onay tek işlem).`); return false; }
      throw e;
    }
  }
  const yeniSiparis = { ...satisSiparis, kalemler: plan.yeniKalemler };
  const eskiIdler = new Set((satisSiparis.kalemler || []).map((k) => k.id));
  const dokunulan = new Set([...Object.keys(plan.referanslar), ...plan.yeniKalemler.filter((k) => !eskiIdler.has(k.id)).map((k) => k.id)]);
  const tamFark = planKalemFarki([satisSiparis], [yeniSiparis]);
  const kalemOnce = tamFark.kalemOnce.filter((x) => dokunulan.has(x.id));
  const kalemSatirlari = tamFark.kalemSatirlari.filter((x) => dokunulan.has(x.id));
  const yuk = belirsiz ? belirsiz.yuk : {
    istek: uid("pln"), siparisId: satisSiparisId, noTaban: String(enBuyukUretimNo(uretim, cop)),
    kalemOnce, kalemSatirlari,
    // Bölünen yeni kalemin kaynağı (yalnız dokunulanlar): sunucu yeni kalemi kaynağın GÜNCEL satırından kurar — bu ekranın bayat fiyat / notu gitmez.
    kalemKaynak: Object.fromEntries(Object.entries(plan.kaynaklar || {}).filter(([id]) => dokunulan.has(id))),
    uretim: plan.yeniUretimler.map((u) => TABLO_SEMA.uretim.satir(u)),
    // D1: eski rezervasyon alanı HİÇ gönderilmez (sunucu tanımadığı alanı reddeder — KR132).
    ...(d1 ? {} : { rezervasyonlar: plan.yeniStokRez.map((r) => TABLO_SEMA.stok_rezervasyonlari.satir(r)) }),
    ...(saPlan ? { satinalma: satinAlmaNiyetYuku(saPlan, sa.cariId) } : {}),
  };
  const kalemMetni = [...dokunulan].map((id) => plan.yeniKalemler.find((k) => k.id === id)).filter((k) => k && plan.referanslar[k.id])
    .map((k) => `${k.renk || ""} ${k.beden || ""} × ${k.miktar}`.trim()).join(", ")
    + (saPlan ? ` + satın alma ${saPlan.planlananlar.map((x) => `${x.kalem.renk || ""} ${x.kalem.beden || ""} × ${x.miktar}`.trim()).join(", ")}` : "");
  // GÖNDERİMDEN ÖNCE KALICI KAYIT (yalnız D1 ve yalnız ilk gönderimde; yeniden gönderimde kayıt zaten var — kimlik ve gövde aynen).
  if (d1 && !belirsiz) {
    uretimBelirsizYaz({ parmak, satisSiparisId, siparisNo: satisSiparis.siparisNo, girdiListesi, sa, kalemMetni,
      emirSayisi: plan.yeniUretimler.length, satisSiparis, plan, saPlan, yuk, zaman: new Date().toISOString() });
  }
  let r;
  try {
    r = d1 ? await siparisUretimPlanlaGonder(yuk) : await uretimPlanlaGonder(yuk);
  } catch (e) {
    const bilinmiyor = d1 && satinalmaSonucuBelirsizMi(e, !!belirsiz);
    if (d1 && !bilinmiyor) uretimBelirsizYaz(null);
    const metin = planKaydiHataMetni(e, saPlan ? "Üretim + satın alma (tek işlem)" : "Üretim açma",
      d1 ? (saPlan ? "M10: siparis_uretim_planla ve içinden çağrılan M7b2b: satinalma_planla" : "M10: siparis_uretim_planla") : undefined)
      + (bilinmiyor
        ? ` Bu onay (${kalemMetni}) ya bütünüyle yazıldı ya hiç yazılmadı — sonuç BİLİNMİYOR. İstek bu cihazda sizin adınıza saklandı (sayfa yenilense `
          + `de kalır, kendiliğinden gönderilmez). «${URETIM_BELIRSIZ_DUGME}» aynı istek kimliğiyle yeniden gönderir: ilk gönderim yazıldıysa o sonuç getirilir `
          + "(ikinci emir oluşmaz); hiç ulaşmadıysa işlem aynı istekle şimdi tamamlanır. Çözülene kadar yeni üretim planlaması yapılmaz."
        : (saPlan && !(e && e.agHatasi) ? " Aynı onaydaki satın alma da yazılmadı." : ""));
    showToast(metin);
    gunlukYaz(`Üretim planlama kaydedilemedi (${satisSiparis.siparisNo}): ${String((e && e.message) || e).slice(0, 200)}`, "siparis",
      { siparisId: satisSiparisId, kod: (e && e.kod) || null, agHatasi: !!(e && e.agHatasi), istek: yuk.istek, sonucBilinmiyor: !!bilinmiyor });
    return false;
  }
  if (d1) uretimBelirsizYaz(null);
  const doldur = (x) => planYerTutucuDoldur(x, r.numaralar);
  const uretimYeni = doldur(plan.yeniUretimler);
  const rezYeni = doldur(plan.yeniStokRez);
  const siparisYeni = doldur(yeniSiparis);
  const idler = [...dokunulan];
  // Taban (yazma katmanı bunları "bulutta" bilsin) → ekran + yerel kopya. Üretim ve rezervasyon yeni kayıt; kalemler yalnız dokunulanlar.
  fisKesTabaniKur("uretim", [], uretimYeni);
  if (rezYeni.length) fisKesTabaniKur("stok_rezervasyonlari", [], rezYeni);
  // YALNIZ PLAN ALANLARI (kapanış — bayat ekran): sunucu kalemde yalnız miktar + bağ yazdı (bölünen kalem kaynağın sunucu satırından); taban ve
  // ekran da yalnız bunları alır — bu ekranın bayat fiyat / notu ne tabana "sunucuda" diye ne ekrandaki güncel değerin üstüne yazılır.
  fisKesKalemTabaniKur([satisSiparis], [siparisYeni], idler, plan.kaynaklar);
  // SÜRÜM (bağımsız inceleme 7): sunucu yeni satırları surum = 1 ile yazdı. Bilinmezse sonraki ilk değişiklik "yeni kayıt" sayılıp ekleme
  // olarak gider ve var olan satıra çarpar (sahte çakışma). Yeniden gönderimde (zatenVar) satır bu arada başka cihazda değişmişse 1
  // bayattır — bu ezme değil, sürüm çakışması olarak yakalanır (güvenli yön).
  uretimYeni.forEach((u) => kayitSurumunuYukle("uretim", u.id, 1));
  rezYeni.forEach((x) => kayitSurumunuYukle("stok_rezervasyonlari", x.id, 1));
  setUretim((onceki) => { const n = [...uretimYeni, ...(onceki || []).filter((o) => !uretimYeni.some((y) => y.id === o.id))]; fisKesYerelYaz("uretim:siparisler", n); return n; });
  if (rezYeni.length) {
    setStokRezervasyonlari((onceki) => { const n = [...(onceki || []).filter((o) => !rezYeni.some((y) => y.id === o.id)), ...rezYeni]; fisKesYerelYaz("stokrez:data", n); return n; });
  }
  setSiparisler((onceki) => {
    const n = (onceki || []).map((s) => (s.id !== satisSiparisId ? s : { ...s, kalemler: planKalemleriUygula(s.kalemler || [], siparisYeni.kalemler, idler, plan.kaynaklar) }));
    fisKesYerelYaz("siparis:data", n);
    return n;
  });
  const nolar = uretimYeni.map((u) => u.siparisNo);
  // Karışık onay: satın alma yarısı aynı işlemde yazıldı; sonucu üretimin uygulanmış kalemlerinin ÜSTÜNE işlenir (aynı fotoğraf).
  const alisNolar = saPlan && r.satinalma ? satinAlmaSonucUygula(siparisYeni, satisSiparisId, saPlan, r.satinalma.numaralar || {}) : [];
  gunlukYaz(`Üretim planlandı (tek işlem${d1 ? ", yeni model: köken bağı" : ""}): ${satisSiparis.siparisNo} → ${nolar.join(", ")}${alisNolar.length ? ` + alış ${alisNolar.join(", ")}` : ""}${r.zatenVar ? " (yeniden gönderim: sunucu ilk sonucu döndürdü)" : ""}`,
    "siparis", { siparisId: satisSiparisId, uretimNolar: nolar, alisNolar, istek: yuk.istek });
  showToast((r.zatenVar && belirsiz ? "Sonuç bulundu — ilk istek sunucuda YAZILMIŞTI: " : "")
    + (uretimYeni.length === 1 ? `${nolar[0]} üretim siparişi oluşturuldu` : `${uretimYeni.length} üretim siparişi oluşturuldu`)
    + (alisNolar.length ? ` + ${alisNolar.join(", ")} alış siparişi (aynı işlem)` : "")
    + (belirsiz && !r.zatenVar ? " (ilk istek sunucuya ulaşmamıştı; onay şimdi yazıldı)" : "")
    + (d1 ? ". Mal siparişe kendiliğinden ayrılmaz — teslimde «kaynak siparişe ayır» ile ayrılır." : ""));
  return true;
};

const planlaUretim = useCallback((satisSiparisId, girdiler, secenek) => {
  const girdiListesi = (Array.isArray(girdiler) ? girdiler : [girdiler])
    .map((x) => (typeof x === "string" ? { kalemId: x, miktar: null } : x));
  // SONUCU BELİRSİZ İSTEĞİN ÇÖZÜMÜ (1.744.953, şerit düğmesi URETIM_BELIRSIZ_DUGME): kayıttaki AYNI istek gönderilir — kapılar yeniden işletilmez
  // (ilk gönderimde geçti; bugünkü ekran durumu ilk işlemin sonucunu öğrenmeyi engellememeli). Sunucu kuralları her durumda yeniden işler.
  if (secenek && secenek.belirsizCoz) return supabaseAcikMi() ? uretimPlaniSunucuyaKaydet(satisSiparisId, girdiListesi, secenek) : false;
  // REÇETE ONAY KAPISI (v1.634.0 — kullanıcı: "reçete onaysız üretim başlamasın"). Güncelleyicinin DIŞINDA:
  // içeride uyarı göstermek yan etki olurdu. Toplu planlamada tek bir modelin reçetesi bile onaysızsa HİÇBİR üretim
  // açılmıyor — yarısı açılıp yarısı açılmayan bir toplu işlem, hangi satırın planlandığını karıştırırdı.
  {
    const kaynak = (siparisler || []).find((s) => s.id === satisSiparisId);
    const urunIdleri = Array.from(new Set(girdiListesi
      .map((g) => kaynak && (kaynak.kalemler || []).find((k) => k.id === g.kalemId))
      .filter(Boolean).map((k) => k.urunId)));
    // REÇETE ↔ RENK BAĞI (v1.744.94, AÇIK-4): her (ürün, renk) grubu ayrı; reçetesi olup bu renge satırı olmayan grup engeller.
    const renkEngelleri = Array.from(new Map(girdiListesi
      .map((g) => kaynak && (kaynak.kalemler || []).find((k) => k.id === g.kalemId)).filter(Boolean)
      .map((k) => [`${k.urunId}|${k.renk}`, k])).values())
      .map((k) => uretimReceteRenkEksigi((stok || []).find((p) => p.id === k.urunId), k.renk, k.renkId || null, stok));
    const engeller = [...urunIdleri
      .map((id) => uretimReceteKapisi((stok || []).find((p) => p.id === id), stok)), ...renkEngelleri]
      .filter(Boolean);
    if (engeller.length > 0) {
      showToast(engeller.length === 1 ? engeller[0] : `${engeller.length} model / renk için reçete engeli — üretim açılmadı. ${engeller[0]}`);
      // false: çağıran ekran formu temizlemesin / yönlendirmesin (kullanıcı reçeteyi onaylayıp aynı seçimle dönebilsin).
      return false;
    }
  }
  // BULUT AÇIKKEN TEK SUNUCU İŞLEMİ (v1.744.221, 078-fis-kes "PLAN KAYDI"): emir + kalem bağı + rezervasyon birlikte; numara sunucudan.
  // Paket yoksa ya da reddederse hiçbir şey yazılmaz (aşağıdaki üç ayrı yazmaya DÖNÜLMEZ). Çağıran sonucu bekler (true / false).
  if (supabaseAcikMi()) return uretimPlaniSunucuyaKaydet(satisSiparisId, girdiListesi, secenek);
  setSiparisler((prevSiparisler) => {
    const satisSiparis = prevSiparisler.find((s) => s.id === satisSiparisId);
    if (!satisSiparis) return prevSiparisler;
    // HATA DÜZELTMESİ (numara): bkz. uretimPlaniKur — kullanılmış EN BÜYÜK numara + 1, çöptekiler dahil.
    const baslangic = enBuyukUretimNo(uretim, cop);
    const plan = uretimPlaniKur({ satisSiparis, satisSiparisId, girdiListesi, uretim, stok, tanimlar, siparisler, stokRezervasyonlari,
      numara: (i) => String(baslangic + i + 1) });
    if (!plan) return prevSiparisler;
    const { yeniUretimler, yeniStokRez, yeniKalemler } = plan;

    const nextUretim = [...yeniUretimler, ...uretim];
    setUretim(nextUretim);
    yazimiIzle(tabloYaz("uretim:siparisler", "uretim", nextUretim), "Üretim", nextUretim);

    if (yeniStokRez.length > 0) {
      // GÜNCEL LİSTEYE EKLENİR (v1.713.0): kapanıştaki `stokRezervasyonlari` bayat olabilir (az önce silinen üretimin
      // satırlarını hâlâ taşır) ve bütün liste yazıldığı için silinen rezervasyonu buluta geri getirirdi.
      setStokRezervasyonlari((onceki) => {
        const nextStokRez = [...(onceki || []), ...yeniStokRez];
        yazimiIzle(tabloYaz("stokrez:data", "stok_rezervasyonlari", nextStokRez), "Stok rezervasyonları", nextStokRez);
        return nextStokRez;
      });
    }

    const nextSiparisler = prevSiparisler.map((s) => (s.id !== satisSiparisId ? s : { ...s, kalemler: yeniKalemler }));
    yazimiIzle(tabloYaz("siparis:data", "siparisler", nextSiparisler), "Siparişler", nextSiparisler);
    showToast(
      yeniUretimler.length === 1
        ? `${yeniUretimler[0].siparisNo} üretim siparişi oluşturuldu`
        : `${yeniUretimler.length} üretim siparişi oluşturuldu`
    );
    return nextSiparisler;
  });
  return true;
}, [uretim, stok, tanimlar, siparisler, stokRezervasyonlari, showToast, cop, uretimPlaniSunucuyaKaydet]);

// SATIN ALMA PLANLAMA — SUNUCU YOLU (v1.744.949, M7b2b `satinalma_planla`; E-4 bulgusu B-1). Önce bölünen kalan parça EKRANDAKİ kopyadan
// yazılıyordu: fiyatı görmeyen kullanıcının ekranında fiyat yok → gerçek satış fiyatı sunucuda kayboluyordu (K20, 17 Aralık).
// Kullanıcı (17 Aralık): "Kaynak güncellemesi, kalan parça ve alış siparişi aynı işlemde yazılsın; herhangi bir ret hepsini geri alsın."
// Şimdi: plan yerelde bugünkü kurallarla kurulur (yer tutucu numaralarla); sunucuya yalnız NİYET gider (kalem, miktar, önceki hâl, yeni
// kimlikler, tedarikçi, alış fiyatı — görülüyorsa). Satış kaleminin içeriği ve kalan parçanın fiyatı / mali alanları SUNUCUDAKİ satırdan
// kopyalanır; numara sunucudan. "Yazıldı" yanıtından SONRA ekran, yerel kopya ve fark tabanı güncellenir (üretim yolu deseni). Reddedilirse
// (başka cihaz planlamış KR131, yetki, paket yok, bağlantı yok) HİÇBİR şey değişmez; false döner, çağıran formu temizlemez.
// Paket yoksa açık nedenle durur — eski parçalı yola dönülmez (kullanıcı kararı, 6 Aralık).
// Satın alma NİYET yükü (istek / siparisId hariç) — tek başına satın alma planlamasında ve D1 karışık onayda (siparis_uretim_planla'nın
// `satinalma` alt yükü; K-4, 1.744.952) AYNI biçim. Sunucu (satinalma_planla) kalem içeriğini kendi satırından okur.
const satinAlmaNiyetYuku = (plan, cariId) => {
  // İstemcinin gördüğü en büyük ALS numarası (çöp dahil) — sunucu bunu, kendi tablolarını, çöpünü ve silinen arşivini birlikte alt sınır alır.
  const gorulenNo = parseInt(String(sonrakiSiparisNo(siparisler || [], "ALS-", cop)).slice(4), 10) - 1;
  const ilkAlis = plan.yeniAlislar[0];
  return {
    cariId,
    noTaban: Number.isFinite(gorulenNo) ? String(gorulenNo) : "0",
    tarih: ilkAlis.tarih, olusturuldu: ilkAlis.olusturuldu, ...(ilkAlis.olusturan ? { olusturan: ilkAlis.olusturan } : {}),
    alislar: plan.yeniAlislar.map((a) => ({ yer: a.siparisNo, id: a.id })),
    kalemler: plan.planlananlar.map((x) => ({
      id: x.kalem.id, miktar: x.miktar,
      once: { miktar: Number(x.kalem.miktar) || 0, karsilanan: Number(x.kalem.karsilanan) || 0 },
      alis: x.alisNo, alisKalemId: x.alisKalem.id,
      ...(x.kalanKalem ? { kalanKalemId: x.kalanKalem.id, kalanSira: x.kalanSira } : {}),
      // ALIŞ FİYATI (mevcut kural): yalnız alış fiyatını gören kullanıcının planında alan vardır; görmeyende hiç gönderilmez (sunucu KR168).
      ...(Object.prototype.hasOwnProperty.call(x.alisKalem, "birimFiyat") ? { fiyat: x.alisKalem.birimFiyat == null ? null : Number(x.alisKalem.birimFiyat) } : {}),
    })),
  };
};
// Satın alma planının sunucu sonucunu ekrana / yerel kopyaya / fark tabanına uygular (yalnız "yazıldı" yanıtından SONRA). Döner: alış numaraları.
const satinAlmaSonucUygula = (satisSiparis, satisSiparisId, plan, numaralar) => {
  const doldur = (x) => planYerTutucuDoldur(x, numaralar);
  const alislarYeni = doldur(plan.yeniAlislar);
  const satisYeni = doldur({ ...satisSiparis, kalemler: plan.yeniKalemler });
  const kaynaklar = {};
  plan.planlananlar.forEach((x) => { if (x.kalanKalem) kaynaklar[x.kalanKalem.id] = x.kalem.id; });
  const idler = [...plan.planlananlar.map((x) => x.kalem.id), ...Object.keys(kaynaklar)];
  // Taban (yazma katmanı bunları "bulutta" bilsin) → ekran + yerel kopya. Alışlar yeni kayıt (kalemleriyle); satışta yalnız dokunulan kalemler
  // ve yalnız plan alanları (miktar + bağ) — bölünen kalan parça kaynağın taban satırından (ekranın bayat / gizli fiyatı "sunucuda" sayılmaz).
  // Yenilemeden sonra yazılmış istek: ekran sunucudan zaten okumuş olabilir — kimlikle güncellenir, çoğalmaz (planKalemleriUygula / filtre).
  fisKesTabaniKur("siparisler", [], alislarYeni);
  fisKesKalemTabaniKur([satisSiparis], [satisYeni], idler, kaynaklar);
  // SÜRÜM: sunucu alış başlıklarını surum = 1 ile yazdı (üretim yolu ile aynı gerekçe — bilinmezse ilk değişiklik "yeni kayıt" sanılırdı).
  alislarYeni.forEach((a) => kayitSurumunuYukle("siparisler", a.id, 1));
  setSiparisler((onceki) => {
    const n = [...alislarYeni.slice().reverse(), ...(onceki || []).filter((o) => !alislarYeni.some((y) => y.id === o.id))
      .map((s) => (s.id !== satisSiparisId ? s : { ...s, kalemler: planKalemleriUygula(s.kalemler || [], satisYeni.kalemler, idler, kaynaklar) }))];
    fisKesYerelYaz("siparis:data", n);
    return n;
  });
  return alislarYeni.map((a) => a.siparisNo);
};
const ALIS_YER = (i) => `«ALS${i + 1}»`;
const satinAlmaPlaniSunucuyaKaydet = async (satisSiparisId, girdiListesi, cariId, ayriAyri, onEk) => {
  // Seçimin parmak izi: sonucu belirsiz önceki gönderimle AYNI seçim mi (sipariş, tedarikçi, ayrı/tek alış, kalem + miktar)?
  const parmak = JSON.stringify([satisSiparisId, cariId || "", !!ayriAyri, girdiListesi
    .map((g) => [String(g.kalemId), g.miktar == null ? null : Number(g.miktar)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))]);
  const belirsiz = satinalmaBelirsizOku();
  if (belirsiz && belirsiz.parmak !== parmak) {
    // Başka bir seçimin sonucu belirsiz: önce o çözülür (yeni istek açılırsa aynı kalem için ikinci alış riski / KR131 karmaşası).
    showToast(`Sonucu belirsiz bir satın alma isteği var (${belirsiz.siparisNo || belirsiz.satisSiparisId}: ${belirsiz.kalemMetni || ""}). `
      + "Önce onu çözün: \"Aynı isteği gönder\" düğmesi (sipariş listesinin ya da planlama bölümünün başında) aynı isteği yeniden gönderir; "
      + "ilk gönderim yazıldıysa o sonuç gelir. Yeni planlama yapılmadı.");
    return false;
  }
  const satisSiparis = belirsiz ? belirsiz.satisSiparis : (siparisler || []).find((s) => s.id === satisSiparisId);
  if (!satisSiparis) return false;
  // bayat-muaf: tek bekleme sunucu yanıtı; plan ve yük ondan ÖNCE bu fotoğraftan kurulur, uygulama güncel listeye yalnız dokunulan kalemleri işler.
  let plan;
  try {
    plan = belirsiz ? belirsiz.plan
      : satinAlmaPlaniKur({ satisSiparis, satisSiparisId, girdiListesi, cariId, ayriAyri, stok, alisFiyatAlani, numara: (i) => ALIS_YER(i) });
  } catch (e) {
    if (e && e.veriHatasi) { showToast((onEk || "") + e.message); return false; }
    throw e;
  }
  if (!plan) return true;
  const yuk = belirsiz ? belirsiz.yuk : { istek: uid("pln"), siparisId: satisSiparisId, ...satinAlmaNiyetYuku(plan, cariId) };
  // HANGİ KALEMLER: tek sunucu işlemi — ya bu onaydaki kalemlerin HEPSİ planlanır ya HİÇBİRİ.
  const kalemMetni = plan.planlananlar.map((x) => `${x.kalem.renk || ""} ${x.kalem.beden || ""} × ${x.miktar}`.trim()).join(", ");
  // GÖNDERİMDEN ÖNCE KALICI KAYIT (yalnız ilk gönderimde; yeniden gönderimde kayıt zaten var — kimlik ve gövde aynen).
  if (!belirsiz) {
    satinalmaBelirsizYaz({ parmak, satisSiparisId, siparisNo: satisSiparis.siparisNo, girdiListesi, cariId: cariId || "", ayriAyri: !!ayriAyri,
      kalemMetni, kalemSayisi: plan.planlananlar.length, satisSiparis, plan, yuk, zaman: new Date().toISOString() });
  }
  let r;
  try {
    r = await satinAlmaPlanlaGonder(yuk);
  } catch (e) {
    const bilinmiyor = satinalmaSonucuBelirsizMi(e, !!belirsiz);
    if (!bilinmiyor) satinalmaBelirsizYaz(null);
    const metin = (onEk || "") + planKaydiHataMetni(e, "Satın alma planlama", "M7b2b: satinalma_planla") + (bilinmiyor
      ? ` Bu onaydaki ${plan.planlananlar.length} kalem (${kalemMetni}) birlikte yazıldı ya da hiçbiri yazılmadı — sonuç BİLİNMİYOR. İstek `
        + "bu cihazda sizin adınıza saklandı (sayfa yenilense de kalır, kendiliğinden gönderilmez). \"Aynı isteği gönder\" ile aynı istek "
        + "gönderilir: ilk gönderim yazıldıysa o sonuç gelir, ikinci alış oluşmaz. Çözülene kadar yeni satın alma planlaması yapılmaz."
      : ` Bu onaydaki ${plan.planlananlar.length} kalemin (${kalemMetni}) hiçbiri planlanmadı.`);
    showToast(metin);
    gunlukYaz(`Satın alma planlama kaydedilemedi (${satisSiparis.siparisNo}): ${String((e && e.message) || e).slice(0, 200)}`, "siparis",
      { siparisId: satisSiparisId, kod: (e && e.kod) || null, agHatasi: !!(e && e.agHatasi), istek: yuk.istek, sonucBilinmiyor: bilinmiyor });
    return false;
  }
  satinalmaBelirsizYaz(null);
  const nolar = satinAlmaSonucUygula(satisSiparis, satisSiparisId, plan, r.numaralar);
  const alislarYeniSayi = plan.yeniAlislar.length;
  gunlukYaz(`Satın alma planlandı (tek işlem): ${satisSiparis.siparisNo} → ${nolar.join(", ")}${r.zatenVar ? " (yeniden gönderim: sunucu ilk sonucu döndürdü)" : ""}`,
    "siparis", { siparisId: satisSiparisId, alisNolar: nolar, istek: yuk.istek });
  const kalemSayisi = plan.planlananlar.length;
  showToast((onEk || "") + (alislarYeniSayi === 1
    ? `${nolar[0]} alış siparişi oluşturuldu (${kalemSayisi} kalem)`
    : `${alislarYeniSayi} alış siparişi oluşturuldu (${nolar[0]} – ${nolar[nolar.length - 1]})`)
    + (r.zatenVar ? " — önceki gönderim sunucuda yazılmıştı; aynı sonuç alındı, ikinci alış oluşmadı" : ""));
  return true;
};

// Bir veya birden fazla kalemi (farklı renk/beden dahil) TEK bir Alış siparişinde, seçilen TEK tedarikçiye planlar.
// girdiler: kalemId string dizisi (kalan tam miktar) YA DA {kalemId, miktar} çiftleri (özel adet).
// `secenek.ayriAyri` (v1.532.0 — toplu planlama, kullanıcı: "20 alış siparişini tek tedarikçiden WhatsApp'tan
// gönderebilelim"): her ürün+renk satırı AYRI bir alış siparişi olur (aynı tedarikçi). Numaralar tek güncellemede
// art arda verilir — ayrı ayrı çağırmak aynı `prev` üzerinden aynı numarayı üretebilirdi.
// Döner (v1.744.949): bulutta Promise<boolean> (false → hiçbir şey yazılmadı, çağıran formu korur); bulutsuz yerel kipte true.
const planlaSatinAlma = useCallback((satisSiparisId, girdiler, cariId, secenek) => {
  const ayriAyri = !!(secenek && secenek.ayriAyri);
  const girdiListesi = (Array.isArray(girdiler) ? girdiler : [girdiler])
    .map((x) => (typeof x === "string" ? { kalemId: x, miktar: null } : x));
  // BULUT AÇIKKEN TEK SUNUCU İŞLEMİ (B-1): alış + satış kalem bağı + bölünen kalan parça birlikte; paket yoksa / reddederse hiçbir şey yazılmaz.
  // `secenek.onEk`: aynı onayda önceden kaydedilen işin metni (335: üretim yarısı yazıldı) — satın alma iletisinin başına eklenir.
  // VERİ DENETİMİ (B-1c): bozuk / eksi / sonsuz alış fiyatı → ileti, hiçbir şey yazılmaz (yeniden gönderimde plan kayıttan gelir, denetlenmez).
  if (!(supabaseAcikMi() && satinalmaBelirsizOku())) {
    const kaynak = (siparisler || []).find((s) => s.id === satisSiparisId);
    const urunler = girdiListesi.map((g) => kaynak && (kaynak.kalemler || []).find((k) => k.id === g.kalemId)).filter(Boolean)
      .map((k) => (stok || []).find((p) => p.id === k.urunId)).filter(Boolean);
    const vh = alisFiyatVeriHatasi(urunler);
    if (vh) { showToast(((secenek && secenek.onEk) || "") + vh.message); return supabaseAcikMi() ? Promise.resolve(false) : false; }
  }
  if (supabaseAcikMi()) return satinAlmaPlaniSunucuyaKaydet(satisSiparisId, girdiListesi, cariId, ayriAyri, secenek && secenek.onEk);
  // Bulutsuz yerel kip (sunucu yok — kurulum öncesi, senaryolar): bugünkü yol, tek kayıt yeri cihaz.
  setSiparisler((prevSiparisler) => {
    const satisSiparis = prevSiparisler.find((s) => s.id === satisSiparisId);
    if (!satisSiparis) return prevSiparisler;
    const plan = satinAlmaPlaniKur({ satisSiparis, satisSiparisId, girdiListesi, cariId, ayriAyri, stok, alisFiyatAlani,
      // Numaralar sırayla (önce üretilen sonrakinin "prev"inde sayılır).
      numara: (i, oncekiler) => sonrakiSiparisNo([...oncekiler, ...prevSiparisler], "ALS-", cop) });
    if (!plan) return prevSiparisler;
    const { yeniAlislar } = plan;
    const nextKalemli = prevSiparisler.map((s) => (s.id !== satisSiparisId ? s : { ...s, kalemler: plan.yeniKalemler }));
    const nextSiparisler = [...yeniAlislar.slice().reverse(), ...nextKalemli];
    yazimiIzle(tabloYaz("siparis:data", "siparisler", nextSiparisler), "Siparişler", nextSiparisler);
    showToast(yeniAlislar.length === 1
      ? `${yeniAlislar[0].siparisNo} alış siparişi oluşturuldu (${plan.planlananlar.length} kalem)`
      : `${yeniAlislar.length} alış siparişi oluşturuldu (${yeniAlislar[0].siparisNo} – ${yeniAlislar[yeniAlislar.length - 1].siparisNo})`);
    return nextSiparisler;
  });
  return true;
}, [stok, siparisler, showToast, cop, alisFiyatAlani, alisFiyatVeriHatasi, satinAlmaPlaniSunucuyaKaydet]);   // alisFiyatAlani: 7b-2 alış fiyatı görme izni (tanimlar'a bağlı)

// HAMMADDE SATIN ALMA — Planlama > Sipariş İhtiyaç Planlama ekranından çağrılır.
// planlaSatinAlma'dan (mamul satın alma) BİLİNÇLİ OLARAK ayrı tutulmuştur; ikisi farklı şeylerdir:
//   • planlaSatinAlma: MAMULÜ dışarıdan hazır alır -> satış kalemini "Satınalma" olarak işaretler,
//     gerekirse kalemi ikiye böler, o kalem artık üretilmeyeceği için hammadde ihtiyacından düşer.
//   • planlaHammaddeSatinAlma: mamul yine BİZDE üretilecek, sadece GİRDİSİ satın alınır -> satış
//     kalemine HİÇ DOKUNMAZ. Kaleme dokunmak, MRP'nin o mamulü "dışarıdan gelecek" sanıp hammadde
//     ihtiyacını tamamen silmesine yol açardı.
//
// `talepler`: [{ hammaddeUrunId, hammaddeAd, renk, beden, birim, miktar,
//                rezervasyonlar: [{ siparisId, siparisNo, miktar }] }]
// Birden fazla hammadde kalemi ve her kalemde birden fazla kaynak satış siparişi olabilir; hepsi
// TEK bir alış siparişinde toplanır (tedarikçi ortak olduğu için), ama rezervasyon kaydı kalem
// kalem, sipariş sipariş ayrı tutulur.
const planlaHammaddeSatinAlma = useCallback((talepler, cariId) => {
  const gecerli = (talepler || [])
    .map((t) => ({ ...t, miktar: stokOndalik(parseFloat(t.miktar) || 0) }))   // kayıt hassasiyeti (050, v1.744.128)
    .filter((t) => t.hammaddeUrunId && t.miktar > 0);
  if (gecerli.length === 0) { showToast("Sipariş edilecek bir miktar girilmedi"); return; }
  if (!cariId) { showToast("Önce bir tedarikçi seçin"); return; }
  {   // VERİ DENETİMİ (B-1c): bozuk alış fiyatı sessizce null / 0 sayılmaz — ileti, alış açılmaz.
    const vh = alisFiyatVeriHatasi(gecerli.map((t) => (stok || []).find((p) => p.id === t.hammaddeUrunId)).filter(Boolean));
    if (vh) { showToast(vh.message); return; }
  }

  setSiparisler((prev) => {
    const alisNo = sonrakiSiparisNo(prev, "ALS-", cop);
    const tumKaynakIdler = new Set();
    const kaynakNolar = new Set();

    const kalemler = gecerli.map((t) => {
      const urun = stok.find((p) => p.id === t.hammaddeUrunId);
      // Rezervasyon toplamı kalem miktarını AŞAMAZ. Kullanıcı ihtiyaçtan FAZLA sipariş verirse
      // (ör. minimum sipariş adedi yüzünden), fazlalık hiçbir siparişe atfedilmez — serbest stoktur.
      // Kullanıcı ihtiyaçtan AZ sipariş verirse paylar orantılı olarak küçültülür.
      const ham = (t.rezervasyonlar || []).filter((r) => r.siparisId && (r.miktar || 0) > 0);
      const hamToplam = ham.reduce((s, r) => s + r.miktar, 0);
      const olcek = hamToplam > t.miktar && hamToplam > 0 ? t.miktar / hamToplam : 1;
      const rezervasyonlar = ham
        .map((r) => {
          tumKaynakIdler.add(r.siparisId);
          if (r.siparisNo) kaynakNolar.add(r.siparisNo);
          // tuketilen: üretimde kullanılan pay. Yeni kayıtlar 0 ile başlar; eski kayıtlarda alan yoksa
          // rezervasyonKalan() onu 0 sayar, bu yüzden veri göçü gerekmez.
          return { siparisId: r.siparisId, siparisNo: r.siparisNo || null, miktar: stokOndalik(r.miktar * olcek), tuketilen: 0 };   // kayıt hassasiyeti (050, v1.744.128): 2 hane rezervasyonu tüketimden ayırıyordu
        })
        .filter((r) => r.miktar > 0);

      return {
        id: uid("kalem"),
        urunId: t.hammaddeUrunId,
        urunAd: t.hammaddeAd || (urun ? urun.ad : ""),
        birim: t.birim || (urun ? urun.birim : ""),
        renk: t.renk, beden: t.beden, miktar: t.miktar,
        // Fiyat yoksa null (eksik) — 0 DEĞİL (B-1b, 1.744.950; bkz. alisKaynakFiyati). Açık 0 korunur.
        ...alisFiyatAlani(urun),
        karsilanan: 0,
        rezervasyonlar,
      };
    });

    const idListesi = Array.from(tumKaynakIdler);
    const yeniAlis = {
      id: uid("sip"),
      siparisNo: alisNo,
      tip: "Alış",
      cariId,
      tarih: bugunYerel(),
      teslimTarihi: "",
      hammaddeTalebiMi: true,
      rezervasyonSiparisIdleri: idListesi,
      // Tek kaynak varsa eski alan da doldurulur — stok hareketine taşınan zincir (bkz.
      // siparisGerceklestir) böylece hiç değiştirilmeden çalışmaya devam eder. Çok kaynaklıysa
      // tekil alan BİLEREK boş bırakılır: rastgele birini seçmek yanlış bir zincir üretirdi.
      rezervasyonSiparisId: idListesi.length === 1 ? idListesi[0] : null,
      not: kaynakNolar.size > 0
        ? `Hammadde ihtiyacı — Kaynak: ${Array.from(kaynakNolar).join(", ")}`
        : "Hammadde ihtiyacı",
      durum: "Bekliyor",
      kalemler,
      teslimSayaci: 0,
      olusturuldu: new Date().toISOString(),
      olusturan: damgaKullaniciAdi() || undefined,   // kimin açtığı (v1.645.9, 048) — Son işlemler akışı
    };

    const next = [yeniAlis, ...prev];
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960 devamı): bu yol (mamul / üretim planlamasının aksine) tek sunucu işlemi DEĞİL, olağan sipariş
    // yazması; ileti tabloYaz sonucunu bekler — sunucu reddettiyse / henüz gönderilemediyse "oluşturuldu" denmez. Alış ekranda kalır (Jut).
    const basari =
      `${alisNo} hammadde alış siparişi oluşturuldu — ${kalemler.length} kalem` +
      (idListesi.length > 1 ? `, ${idListesi.length} satış siparişine rezerve` : "") +
      // REZERVASYONSUZ KALEM (1.744.132/134): hiçbir siparişe tahsis edilmedi — teslim alınana dek ihtiyaç açık; gelince serbest stok (5 Aralık).
      (kalemler.some((k) => k.rezervasyonlar.length === 0)
        ? ` · ${kalemler.filter((k) => k.rezervasyonlar.length === 0).length} kalem rezervasyonsuz: siparişe tahsis edilmedi, teslim alınınca serbest stoğa girer`
        : "");
    yazimiIzle(tabloYaz("siparis:data", "siparisler", next), "Siparişler", next)
      .then((r) => showToast(yazimSonucIletisi(r, basari, `${alisNo} hammadde alış siparişi`)));
    return next;
  });
}, [stok, showToast, cop, alisFiyatAlani, alisFiyatVeriHatasi]);   // alisFiyatAlani: 7b-2 alış fiyatı görme izni (tanimlar'a bağlı)

  return { planlaUretim, planlaSatinAlma, planlaHammaddeSatinAlma };
}
