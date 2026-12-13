// ================= BARKODLA ATÖLYE =================
//
// Kullanıcı: "Her personelin kendi barkodu var. Barkod okutup kendi alabileceği ve teslim
// edebileceği ürünleri görüyor. Her üretimin kendi barkodu olacak; üretim barkodunu okutunca
// alınmış ise teslim edilecek, alınmamış ise alınacak. İlk okutma iş alma, ikinci okutma teslim.
// Hiçbir tuşa basmadan sadece barkod okutarak."
//
// TASARIM: TEK KUTU, İKİ AŞAMA.
// Ekranda tek bir okutma kutusu var ve odak hep onda. Ne okutulduğuna göre ne yapılacağına
// UYGULAMA karar veriyor:
//   personel barkodu  → o kişinin ekranı açılır
//   üretim/parça kodu → o iş ALINMAMIŞSA alınır, ALINMIŞSA teslim edilir
// Kullanıcıya "şimdi şunu seç" dedirtecek hiçbir adım yok; kalfanın elinde okuyucudan başka bir
// şey olmayabilir.
//
// PARÇALANMA — kullanıcının "ince ayrıntı" dediği yer:
// 32 çiftlik bir iş 12 + 20 diye iki kalfaya bölünebiliyor. Her parça KENDİ barkodunu alıyor ve
// kod ana koddan türüyor: `1001-1`, `1001-2`. Böylece elindeki etikete bakan biri hangi üretimin
// parçası olduğunu okuyabiliyor. Kod ATAMAYA YAZILIP SAKLANIYOR, sıradan türetilmiyor: bir atama
// silinirse sıradaki parçanın kodu kaymaz ve basılmış etiket geçersiz olmaz.
// (Varyant barkodlarında da aynı karar verildi; sebep aynı.)

// Bir atamaya kalıcı barkod üretir. `mevcutKodlar` aynı üretimdeki diğer parçaların kodları.
function parcaBarkoduUret(anaKod, mevcutKodlar) {
  const kok = `${anaKod}-`;
  let enBuyuk = 0;
  (mevcutKodlar || []).forEach((k) => {
    if (!k || !String(k).startsWith(kok)) return;
    const son = String(k).slice(kok.length);
    if (/^\d+$/.test(son)) enBuyuk = Math.max(enBuyuk, parseInt(son, 10));
  });
  return `${kok}${enBuyuk + 1}`;
}

// Okutulan kodun ne olduğunu bulur. Tek kutu, tek arama: kod önce personelde, sonra üretim
// parçalarında, sonra ana üretim kodlarında aranıyor.
function barkodCoz(kod, cariler, uretim) {
  const temiz = String(kod || "").trim();
  if (!temiz) return null;
  const kucuk = temiz.toLocaleLowerCase("tr-TR");

  const personel = (cariler || []).find(
    (c) => c.barkodKodu && String(c.barkodKodu).toLocaleLowerCase("tr-TR") === kucuk);
  if (personel) return { tur: "personel", personel };

  // AYNI KOD BİRDEN ÇOK ATAMADA OLABİLİR.
  //
  // Bölünme yoksa parça, üretimin kendi kodunu taşıyor (v1.94.0): aynı bohça Kesim'de de Saya'da
  // da "1000". Eski atamalar bitmiş olarak duruyor, o yüzden AÇIK olan aranıyor — okutulan etiket
  // her zaman "şu an elde olan iş"i gösterir. Hepsi bitmişse parça olarak eşleşme YOK; kod ana
  // üretim kodu gibi çözülüp sıradaki prosese iş verilir.
  for (const u of uretim || []) {
    for (const adim of u.prosesIlerleme || []) {
      const atama = (adim.atamalar || []).find((a) => a.barkod === temiz && !a.tamamlandiMi);
      if (atama) return { tur: "parca", uretim: u, adim, atama };
    }
  }

  // BİTMİŞ PARÇA = SONRAKİ PROSESE HAZIR BOHÇA.
  //
  // Parça bir proseste teslim edildiğinde etiketi üzerinde kalıyor ve aynı etiket sonraki proseste
  // okutuluyor. Kod bohçayı tanıyor, prosesi değil: "1000-1" Kesim'de teslim edildiyse Saya'da
  // yine "1000-1" olarak alınır — kullanıcının deyişiyle "sanki ayrı üretimmiş gibi" yoluna
  // devam eder. En SON teslim edilen eşleşme alınıyor: aynı kod birden çok proseste geçmiş olabilir.
  for (const u of uretim || []) {
    const ilerleme = u.prosesIlerleme || [];
    for (let i = ilerleme.length - 1; i >= 0; i--) {
      const atama = (ilerleme[i].atamalar || []).find((a) => a.barkod === temiz && a.tamamlandiMi);
      if (!atama) continue;
      const sonraki = ilerleme[i + 1];
      if (!sonraki || sonraki.tamamlandiMi) break;   // gidecek proses yok
      return { tur: "bitmisParca", uretim: u, adim: sonraki, kaynakAdim: ilerleme[i], atama };
    }
  }

  const ana = (uretim || []).find((u) => u.takipKodu === temiz || u.siparisNo === temiz);
  if (ana) return { tur: "uretim", uretim: ana };

  return null;
}

// Bir üretimde ŞU AN dağıtılabilir durumdaki adım: sırası gelmiş, tamamlanmamış ilk proses.
// "Sırası gelmiş" demek: kendinden öncekiler bitmiş. Sıra atlatmak, yapılmamış işin üstüne iş
// vermek olurdu.
function siradakiAdim(u) {
  const ilerleme = u.prosesIlerleme || [];
  for (let i = 0; i < ilerleme.length; i++) {
    const oncekilerBitti = ilerleme.slice(0, i).every((p) => p.tamamlandiMi);
    if (!ilerleme[i].tamamlandiMi && oncekilerBitti) return { adim: ilerleme[i], adimIndex: i };
  }
  return null;
}

// Adımda henüz dağıtılmamış miktar (beden bazında).
function dagitilmamis(u, adim) {
  const toplam = {};
  ((u.bedenMiktarlari || []).length ? u.bedenMiktarlari : [{ beden: u.beden || "", miktar: u.adet || 0 }])
    .forEach((b) => { toplam[b.beden] = (toplam[b.beden] || 0) + (b.miktar || 0); });
  (adim.atamalar || []).forEach((a) => {
    Object.entries(a.bedenMiktarlari || {}).forEach(([beden, m]) => {
      toplam[beden] = (toplam[beden] || 0) - (m || 0);
    });
  });
  return Object.entries(toplam).filter(([, m]) => m > 0).map(([beden, miktar]) => ({ beden, miktar }));
}

// BARKOD BEKLEYEN İŞLEMLERİ (v1.744.165, aşağıda "CİHAZDA BEKLEYEN İŞLER"): yerel depoda kalıcı — sayfa yenilemesinde koruma ve sonuç
// kaybolmaz. Biçim { uretimId: { kod, ad, kimlikler, zaman } }; depo yoksa yalnız bu oturumda (bellekte) tutulur.
const BARKOD_ISLEM_ANAHTAR = "barkod:bekleyenIslemler";
let _barkodIslemBellek = {};
function barkodIslemleriOku() {
  try {
    const d = JSON.parse(window.localStorage.getItem(BARKOD_ISLEM_ANAHTAR) || "{}");
    return d && typeof d === "object" ? d : {};
  } catch (e) { return { ..._barkodIslemBellek }; }
}
function barkodIslemiYaz(uretimId, girdi) {
  const d = barkodIslemleriOku();
  if (girdi) d[uretimId] = girdi; else delete d[uretimId];
  _barkodIslemBellek = d;
  try { window.localStorage.setItem(BARKOD_ISLEM_ANAHTAR, JSON.stringify(d)); } catch (e) { /* depo yoksa bellekte */ }
}

function BarkodAtolyeEkrani({ cariler, uretim, stok, onProsesVer, onProsesTamamla, onClose }) {
  const [personel, setPersonel] = useState(null);
  const [kod, setKod] = useState("");
  // KISMİ ALMA İÇİN MİKTAR KUTUSU.
  //
  // Okutma varsayılan olarak kalanın TAMAMINI alıyor; en sık yapılan iş bu. Ama kullanıcının
  // özellikle belirttiği durum var: 32 çiftlik iş 12 + 20 diye iki kalfaya bölünebiliyor.
  // Tamamını alan bir okutma bölmeyi imkânsız kılardı — ikinci kalfaya hiçbir şey kalmazdı.
  // Kutu BOŞ bırakılırsa tamamı alınır; sayı yazılırsa o kadarı. Yazmak tek hareket, tuş değil.
  const [miktar, setMiktar] = useState("");
  const [gunluk, setGunluk] = useState([]);   // son işlemler, en yenisi başta
  // BU OTURUMDA TESLİM EDİLENLER. Kalfa gün içinde onlarca parça teslim ediyor; "bugün ne yaptım"
  // sorusunun cevabı ekranda kalmalı. Kayıt üretimde zaten tutuluyor ama oradan okumak, kalfanın
  // yapamayacağı bir gezinme gerektirirdi. Oturum = personel girişinden çıkışına kadar; başka
  // biri barkodunu okuttuğunda liste sıfırlanıyor, çünkü artık başka birinin işi görünürdü.
  const [teslimEdilenler, setTeslimEdilenler] = useState([]);
  const kutuRef = React.useRef(null);

  // ODAK HEP OKUTMA KUTUSUNDA. Barkod okuyucu klavye gibi yazıyor; odak başka yerdeyse okutma
  // hiçbir işe yaramıyor ve kullanıcı sebebini anlamıyor.
  // Yalnız açılışta ve personel değişince (v1.639.0, denetim): her çizimde odaklanınca Miktar kutusuna ikinci rakam
  // yazılamıyordu (setMiktar → çizim → odak okutma kutusuna). Okutma sonrası kutu zaten odakta kalıyor.
  useEffect(() => { if (kutuRef.current) kutuRef.current.focus(); }, [personel]);

  // KENDİLİĞİNDEN OKUMA YOK — KULLANICI KARARI (v1.102.0).
  //
  // Bir ara "yazma durunca kendiliğinden okut" eklenmişti (Enter göndermeyen okuyucular için).
  // Ama kodlar ELLE de giriliyor ve o durumda yazarken verilen kısa duraklamalar yarım kodu
  // okutuyordu. Tetikleyici artık AÇIK: Enter ya da yanındaki "Okut" düğmesi. Belirsiz bir
  // otomatik davranıştansa iki net yol daha iyi.

  const bildir = (tur, metin) => setGunluk((o) => [{ tur, metin, zaman: new Date() }, ...o].slice(0, 12));

  // CİHAZDA BEKLEYEN İŞLER (v1.744.155 — kullanıcı: "Sonradan otomatik gönderilecek kayda 'KAYDEDİLMEDİ' deme; 'Cihazda bekliyor — yeniden
  // okutmayın' göster"). İş verme / teslim bu cihazda uygulandı ama buluta yazılamadıysa (079 / 080 `YAZMA_BEKLIYOR`) üretimin SON İŞLEMİ izlenir.
  //
  // KALICI VE İŞLEME BAĞLI (v1.744.165 — #400 bağımsız inceleme B3 / B4 / B7, 170; kullanıcı: "Bekleyen işlem kimliği ve koruması sayfa
  // yenilemesinde korunsun; yeniden okutma kendiliğinden teslim başlatmasın. Sonuç, yalnız ilgili işlemin kayıtlarına ve okutulan koda
  // bağlansın. İlgisiz inceleme kaydı sonucu değiştirmesin"). 155'te üç açık ölçüldü:
  //   B3 — koruma bellekteydi: sayfa yenilenince kalkıyordu; iş alınıp "cihazda bekliyor" denen kod yeniden okutulunca TESLİM başlıyordu.
  //   B4 — sonuç bütün deftere bakıyordu: başka tablonun eski inceleme kaydı, eksiksiz gönderilen teslimi "KAYDEDİLMEDİ" gösteriyordu.
  //   B7 — bekleyen sonuç "son okutulan kod"a (ortak ref) bağlanıyordu: yavaş bağlantıda araya okutulan başka kod korumayı alıyordu.
  // Şimdi her üretimin son bekleyen işlemi yerel depoda durur: { uretimId: { kod, ad, kimlikler, zaman } } — `kod` OKUTMA ANINDA yakalanan
  // kod, `kimlikler` işlemin kayıt kimlikleri (040 `islemKimlikleri`, 079 `sonIslemKimlikleriniAl`). Durum yalnız bu kimliklerden okunur
  // (040 `islemDurumu`): defterdeyse "bekliyor", incelemedeyse "KAYDEDİLMEDİ", hiçbiri değilse "gönderildi".
  // YENİDEN OKUTMA KORUMASI: okutulan kod, bir üretimin hâlâ bekleyen SON işleminin koduysa hiçbir şey yapılmaz (yenilemeden sonra da).
  // Aynı üretimde başka kodla yapılan sonraki işlem (bekleyen iş alınmasının ardından parça teslimi, ardından kalanın alınması —
  // senaryo-barkod-atolye) son işlem olur; ilk kod yeniden serbest kalır (ekrandaki hâl ilk işlemi zaten içerir).
  const okutmaKilitliMi = (deger) => Object.values(barkodIslemleriOku()).some((g) => g && g.kod === deger && islemDurumu(g.kimlikler) === "bekliyor");
  // Sonuç döndükten sonra çağrılır: YAZMA_BEKLIYOR → üretimin son işlemi olarak kaydedilir; true → bu üretimin önceki bekleyen kaydı (varsa)
  // koruma vermez, yalnız sonucunun bildirilmesi için kalır. Başka sonuç (hiçbir şey uygulanmadı) önceki kaydı değiştirmez.
  const islemSonucunuKaydet = (uretimId, kod, ad, sonuc, kimlikler) => {
    if (!uretimId) return;
    if (sonuc === YAZMA_BEKLIYOR && kimlikler && Object.keys(kimlikler).length) barkodIslemiYaz(uretimId, { kod, ad, kimlikler, zaman: Date.now() });
    else if (sonuc === true) { const o = barkodIslemleriOku()[uretimId]; if (o) barkodIslemiYaz(uretimId, { ...o, kod: null }); }
  };
  const personelRef = React.useRef(personel);
  personelRef.current = personel;
  useEffect(() => {
    const z = setInterval(() => {
      // Personel girmeden sonuç yazılmaz: giriş günlüğü temizler, sonuç kaybolurdu (yenilemeden sonra kayıt bekler).
      if (!personelRef.current) return;   // bayat-muaf: ref her çizimde güncellenir
      const kayitlar = barkodIslemleriOku();   // bayat-muaf: localStorage okur, durum taşımaz
      Object.entries(kayitlar).forEach(([uretimId, g]) => {
        const d = g ? islemDurumu(g.kimlikler) : null;
        if (d === "bekliyor") return;
        barkodIslemiYaz(uretimId, null);
        if (d === "red") bildir("hata", `${g.ad} · KAYDEDİLMEDİ — cihazda bekleyen kayıt sunucuda reddedildi (inceleme gerekiyor); ekrandaki şeritten kontrol edin`);   // bayat-muaf: bildir fonksiyonlu set kullanır
        else if (d === "gonderildi") bildir("teslim", `${g.ad} · cihazda bekleyen kayıt buluta gönderildi`);
      });
    }, 3000);
    return () => clearInterval(z);
  }, []);

  // Bu personelin ELİNDEKİ işler: kendisine verilmiş ve henüz teslim etmemiş parçalar.
  const elindekiler = [];
  (uretim || []).forEach((u) => {
    (u.prosesIlerleme || []).forEach((adim) => {
      (adim.atamalar || []).forEach((a) => {
        if (personel && a.personelId === personel.id && !a.tamamlandiMi) {
          elindekiler.push({ uretim: u, adim, atama: a });
        }
      });
    });
  });

  // PLAN = ÖNERİ (v1.709.2 — kullanıcı: "sırası gelmeyen proses verilemesin, adım adım ilerler ve adım adım silinir; cari
  // ekranında bu cari işi yapacak diye önerecek"). Plan hiçbir şey VERMEZ: alınabilir işler yine yalnız sırası gelenler
  // (önceki adımın teslim aldığı kadar). Planlanan kişiye "Size planlandı" rozeti ve üstte; başkasına planlıysa adıyla uyarı
  // — okutmak yine serbest (plan öneri, kilit değil).
  const planliKisi = (u, proses) => ((((u.prosesPlani || {})[proses]) || {}).personelId) || null;

  // BANA PLANLANAN İŞLER (v1.709.0 — kullanıcı: "barkod ekranında cari kendi ekranına girdiğinde ona planlanan işleri
  // görecek"). Planlama › Proses Planlama'da bu kişiye ayrılmış, henüz verilmemiş adımlar; sırası gelmişse "hazır".
  const planlananlar = [];
  if (personel) {
    (uretim || []).forEach((u) => {
      if (u.iptal || uretimKapaliMi(u)) return;   // «Eksikle kapandı» da planlanan iş göstermez
      Object.entries(u.prosesPlani || {}).forEach(([proses, plan]) => {
        if (!plan || plan.personelId !== personel.id) return;
        const d = prosesAdimDurumu(u, proses);
        if (d) planlananlar.push({ uretim: u, proses, hazir: d.hazir, sira: plan.sira || 0 });
      });
    });
    planlananlar.sort((a, b) => (b.hazir - a.hazir) || (a.sira - b.sira));
  }

  // Bu personelin ALABİLECEĞİ işler: bağlı olduğu proseslerde sırası gelmiş ve dağıtılmamış
  // miktarı olan üretimler. Bağlı proses tanımlı değilse hiçbir şey gösterilmiyor — herkesin her
  // işi alabilmesi, atölyede kimin ne yaptığını izlenemez hale getirirdi.
  const alinabilirler = [];
  if (personel) {
    const bagli = personel.bagliProsesler || [];
    (uretim || []).forEach((u) => {
      // BÖLÜNMÜŞ ÜRETİMDE PARÇALAR LİSTELENİR, ana kod değil. Ana kodu göstermek "tamamını
      // alabilirsin" demekti ve bölünmeyi geri birleştiriyordu.
      if (uretimBolunmusMu(u)) {
        const ilerleme = u.prosesIlerleme || [];
        ilerleme.forEach((adim, i) => {
          const sonraki = ilerleme[i + 1];
          if (!sonraki || sonraki.tamamlandiMi || sonraki.araProsesMi) return;
          if (!bagli.includes(sonraki.proses)) return;
          (adim.atamalar || []).forEach((a) => {
            if (!a.tamamlandiMi || !a.barkod) return;
            // Bu parça sonraki adımda zaten alınmışsa listede durmamalı.
            if ((sonraki.atamalar || []).some((x) => x.barkod === a.barkod)) return;
            const tasinacak = (a.sonuc && a.sonuc.saglam) || a.bedenMiktarlari || {};
            const kalan = Object.entries(tasinacak)
              .filter(([, m]) => (m || 0) > 0)
              .map(([beden, miktar]) => ({ beden, miktar }));
            if (kalan.length === 0) return;
            alinabilirler.push({ uretim: u, adim: sonraki, kalan, parcaKod: a.barkod });
          });
        });
        return;
      }
      const s = siradakiAdim(u);
      if (!s || s.adim.araProsesMi) return;
      if (!bagli.includes(s.adim.proses)) return;
      const kalan = dagitilmamis(u, s.adim);
      if (kalan.length === 0) return;
      alinabilirler.push({ uretim: u, adim: s.adim, kalan });
    });
  }

  // YALNIZ GERÇEK BAŞARIDA "alındı" (v1.744.141 — bulgu 1/2, gerçek PG'de ölçüldü). Önceden iş verme çağrılıp beklenmeden "… çift alındı"
  // yazılıyordu: kural okunamayınca (bağlantı) ya da yazma reddedilince hiçbir şey kaydedilmediği hâlde ekran başarı gösteriyordu; aynı kod hızlı
  // iki kez okutulunca iki kez "alındı" yazıyordu. Şimdi sonuç beklenir: `true` → alındı; `ISLEM_SURUYOR` → ilk okutma sürüyor (bu okutma
  // hiçbir şey yapmadı); başka her sonuç → "İŞ KAYDEDİLMEDİ" ve neden (bağlantı düştüyse bekleyen defter yeniden gönderir; neden metni bunu söyler) (son bildirim).
  // YAZMA_BEKLIYOR (v1.744.155): iş bu cihazda verildi, buluta henüz gitmedi, kendiliğinden gönderilecek → "KAYDEDİLMEDİ" DEĞİL,
  // "Cihazda bekliyor — yeniden okutmayın"; üretim bekleyenler listesine girer (yeniden okutma engellenir).
  async function isVerSonucunuYaz(etiket, proses, adet, ek, cagri, uretimId, kod) {
    let _r = await Promise.resolve(cagri()).catch((e) => { sonVerIletisi = String((e && e.message) || e); return false; });
    const kimlikler = uretimId && _r !== ISLEM_SURUYOR ? sonIslemKimlikleriniAl(uretimId) : null;
    // ANLIK BAŞARI + İNCELEMEDEKİ SATIR = KAYDEDİLMEDİ (v1.744.165): işlemin bir satırı incelemedeyse "alındı" yazılmaz.
    if (_r === true && kimlikler && islemDurumu(kimlikler) === "red") { _r = false; sonVerIletisi = sonVerIletisi || "sunucu işin bir satırını reddetti (inceleme gerekiyor)"; }
    islemSonucunuKaydet(uretimId, kod, `${etiket} · ${proses}`, _r, kimlikler);
    if (_r === true) { bildir("al", `${etiket} · ${proses} · ${adet} çift alındı${ek || ""}`); return _r; }
    if (_r === ISLEM_SURUYOR) { bildir("hata", `${etiket} · ${proses} · zaten alınıyor — ilk okutmanın sonucu bekleniyor`); return _r; }
    if (_r === YAZMA_BEKLIYOR) {
      bildir("bekliyor", `${etiket} · ${proses} · ${adet} çift · ${CIHAZDA_BEKLIYOR} (iş bu cihazda verildi; bağlantı gelince kendiliğinden gönderilecek)`);
      return _r;
    }
    bildir("hata", `${etiket} · ${proses} · İŞ KAYDEDİLMEDİ — ${sonVerIletisi || "nedeni ekrandaki bildirimde"}`);
    return false;
  }

  async function isAl(u, adim, kod) {
    const kalan = dagitilmamis(u, adim);
    if (kalan.length === 0) { bildir("hata", `${u.takipKodu}: dağıtılacak iş kalmamış`); return; }
    const kalanToplam = kalan.reduce((t, k) => t + k.miktar, 0);
    const istenen = parseFloat(miktar);

    const bedenMiktarlari = {};
    if (istenen > 0 && istenen < kalanToplam) {
      // KISMİ ALMA: istenen adet bedenlere SIRAYLA dağıtılıyor. Oransal bölmek küsurat üretirdi
      // (12 çiftin 3 bedene bölünmesi 4.33 gibi); atölyede çift bölünmez.
      let kalanIstek = istenen;
      kalan.forEach((k) => {
        if (kalanIstek <= 0) return;
        const pay = Math.min(k.miktar, kalanIstek);
        bedenMiktarlari[k.beden] = pay;
        kalanIstek -= pay;
      });
    } else {
      kalan.forEach((k) => { bedenMiktarlari[k.beden] = k.miktar; });
    }

    const adet = Object.values(bedenMiktarlari).reduce((t, m) => t + m, 0);
    const pid = personel.id;
    // Miktar kutusu: başarıda ve YAZMA_BEKLIYOR'da (iş yerelde verildi) temizlenir; hiçbir şey değişmediyse (kural okunamadı, ret, sürüyor)
    // kalır ki aynı miktarla yeniden okutulabilsin.
    const _s = await isVerSonucunuYaz(u.takipKodu, adim.proses, adet, adet < kalanToplam ? ` (${kalanToplam - adet} çift başkasına kaldı)` : "",
      () => onProsesVer(u.id, adim.proses, pid, bedenMiktarlari), u.id, kod);
    if (_s === true || _s === YAZMA_BEKLIYOR) setMiktar("");
  }

  async function teslimEt(u, adim, atama, kod) {
    // Teslim de tek okutmayla: tamamı sağlam kabul ediliyor. Fire/tamir varsa üretim kartındaki
    // ayrıntılı teslim ekranı kullanılıyor — atölyede okuyucudan başka bir şey olmayabilir.
    //
    // BİÇİM `saglam`/`tamir`/`hurda` OLMAK ZORUNDA. İlk yazımda `bedenMiktarlari` gönderilmişti;
    // teslim alma fonksiyonu sağlam haritasını boş buluyor, toplam sıfır çıkıyor ve SESSİZCE
    // dönüyordu. Ekranda hiçbir şey olmuyordu: "barkod sadece alma yapıyor, teslim etmiyor".
    // Sessiz dönüş, yanlış biçimden daha pahalıya mal oldu — hata görünmedi.
    const sonuc = { saglam: { ...(atama.bedenMiktarlari || {}) }, tamir: [], hurda: [] };
    // KUTU SEÇİLMEMİŞ (v1.744.108): okutmayla teslim, kutunun düştüğü adımda emirde seçim yoksa yapılmaz — "teslim edildi" listesine de
    // girmez. Önceden reçetedeki varsayılan kutu gönderiliyordu (sunucu R16 iş verilirken yazılan kutuyu seçim sayıp kabul ediyordu).
    const _kutuEksik = teslimKutuSecimiEksik(u, adim.proses, atama, stok);
    if (_kutuEksik) { bildir("hata", teslimKutuEksikIletisi(u, adim.proses, _kutuEksik)); return; }
    // YALNIZ GERÇEK BAŞARIDA "teslim edildi" (v1.744.108 — kullanıcı: "barkod ekranında bütün başarısız teslimlerde yanlış başarı mesajını
    // kaldır"). Önceden okutur okutmaz "… teslim edildi" yazılıyor ve listeye ekleniyordu; sunucu reddetse de (KR093, KR098, KR099, ağ) ekran
    // başarı gösteriyordu. Şimdi teslim fonksiyonunun sonucu beklenir (sunucu yolunda yanıt); kaydedilmediyse hata satırı ve nedeni yazılır,
    // iş elde açık kalır.
    let _ok = await Promise.resolve(onProsesTamamla(u.id, adim.proses, atama.id, sonuc)).catch(() => false);
    const kimlikler = _ok !== ISLEM_SURUYOR ? sonIslemKimlikleriniAl(u.id) : null;
    // ANLIK BAŞARI + İNCELEMEDEKİ SATIR = KAYDEDİLMEDİ (v1.744.165, "eksik satır varken başarı gösterilmesin").
    if (_ok === true && kimlikler && islemDurumu(kimlikler) === "red") {
      _ok = false; sonTeslimEksik = true;
      sonTeslimHatasi = sonTeslimHatasi || "sunucu teslimin bir satırını reddetti (inceleme gerekiyor); teslim eksik";
    }
    islemSonucunuKaydet(u.id, kod, `${atama.barkod || u.takipKodu} · ${adim.proses}`, _ok, kimlikler);
    if (_ok === ISLEM_SURUYOR) {
      // İkinci okutma: ilki sürüyor. "KAYDEDİLMEDİ" yazılmaz (v1.744.141) — ilk okutma kaydedebilir; sonucu kendi satırında yazılır.
      bildir("hata", `${atama.barkod || u.takipKodu} · ${adim.proses} · zaten teslim ediliyor — ilk okutmanın sonucu bekleniyor`);
      return;
    }
    if (_ok !== true && _ok !== YAZMA_BEKLIYOR) {
      // "İş elinizde açık" yalnız teslim hiç uygulanmadıysa doğrudur (v1.744.165): eksik kayıtta (bir satır incelemede) söylenmez.
      bildir("hata", `${atama.barkod || u.takipKodu} · ${adim.proses} · TESLİM KAYDEDİLMEDİ — ${String(sonTeslimHatasi || "nedeni ekrandaki bildirimde").replace(/\.+$/, "")}.${sonTeslimEksik ? "" : " İş elinizde açık."}`);
      return;
    }
    const adet = Object.values(atama.bedenMiktarlari || {}).reduce((t, m) => t + (m || 0), 0);
    const urun = (stok || []).find((x) => x.id === u.urunId);
    setTeslimEdilenler((o) => [{
      barkod: atama.barkod || u.takipKodu,
      urunAd: (urun && urun.ad) || u.model || "",
      renk: u.renk || "",
      proses: adim.proses,
      adet,
      zaman: new Date(),
      bekliyor: _ok === YAZMA_BEKLIYOR,
    }, ...o]);
    if (_ok === YAZMA_BEKLIYOR) {
      // TESLİM BU CİHAZDA UYGULANDI, BULUTA HENÜZ GİTMEDİ (v1.744.155, 079): kendiliğinden gönderilecek — "KAYDEDİLMEDİ" denmez, "teslim
      // edildi" de denmez. Oturum listesinde "cihazda bekliyor" işaretiyle durur (iş bu cihazda teslim edildi, elde değil); aynı kod hemen
      // yeniden okutulursa engellenir; defter boşalınca / reddedilince günlüğe ayrıca yazılır.
      bildir("bekliyor", `${atama.barkod || u.takipKodu} · ${adim.proses} · ${adet} çift · ${CIHAZDA_BEKLIYOR} (teslim bu cihazda kayıtlı; bağlantı gelince kendiliğinden gönderilecek)`);
      return;
    }
    bildir("teslim", `${atama.barkod || u.takipKodu} · ${adim.proses} · ${adet} çift teslim edildi`);
  }

  function okut(deger) {
    const sonuc = barkodCoz(deger, cariler, uretim);
    setKod("");
    if (!sonuc) {
      // Neden bulunamadığını da söyle: kullanıcı kodu mu yanlış okuttu, kod mu tanımsız?
      bildir("hata", personel
        ? `Tanınmayan barkod: ${deger} — bu üretim/parça kodu bulunamadı`
        : `Tanınmayan barkod: ${deger} — bu kod hiçbir personele tanımlı değil`);
      return;
    }

    if (sonuc.tur === "personel") {
      setPersonel(sonuc.personel);
      setGunluk([]);
      setTeslimEdilenler([]);
      setMiktar("");
      bildir("giris", `${sonuc.personel.unvan} girdi`);
      return;
    }
    if (!personel) { bildir("hata", "Önce kendi barkodunuzu okutun"); return; }
    // AYNI KODUN ART ARDA OKUTULMASI (v1.744.155, yukarıda): bekleyen sonucu üreten kod hemen yine okutulduysa ve defterde gönderilmemiş kayıt
    // varsa hiçbir şey yapılmaz. Başka kod okutulunca koruma kalkar.
    // Kalıcı kayıttan (v1.744.165, yukarıda): sayfa yenilense de geçerli; yalnız bu kodun işleminin kayıtları hâlâ bekliyorsa.
    if (okutmaKilitliMi(deger)) {
      bildir("bekliyor", `${deger} · ${CIHAZDA_BEKLIYOR} — önceki okutma bu cihazda kayıtlı, bağlantı gelince kendiliğinden gönderilecek`);
      return;
    }

    if (sonuc.tur === "bitmisParca") {
      // Bohçayı sonraki prosese al — KODU DEĞİŞMEDEN.
      const { uretim: u, adim, atama } = sonuc;
      if ((personel.bagliProsesler || []).length && !(personel.bagliProsesler || []).includes(adim.proses)) {
        bildir("hata", `${atama.barkod}: sıradaki proses "${adim.proses}", size tanımlı değil`);
        return;
      }
      // Teslim edilen SAĞLAM miktar taşınır; hurda/tamire ayrılan çift sonraki prosese gitmez.
      const tasinacak = (atama.sonuc && atama.sonuc.saglam) || atama.bedenMiktarlari || {};
      const adet = Object.values(tasinacak).reduce((t, m) => t + (m || 0), 0);
      if (adet <= 0) { bildir("hata", `${atama.barkod}: taşınacak sağlam çift yok`); return; }
      isVerSonucunuYaz(atama.barkod, adim.proses, adet, "", () => onProsesVer(u.id, adim.proses, personel.id, tasinacak, atama.barkod), u.id, deger);
      return;
    }

    if (sonuc.tur === "parca") {
      const { uretim: u, adim, atama } = sonuc;
      if (atama.tamamlandiMi) { bildir("hata", `${atama.barkod}: bu parça zaten teslim edilmiş`); return; }
      if (atama.personelId !== personel.id) {
        // Başkasının işini teslim etmeye izin verilmiyor: kimin ne yaptığı kaydın kendisi.
        const sahip = (cariler || []).find((c) => c.id === atama.personelId);
        bildir("hata", `${atama.barkod}: bu iş ${sahip ? sahip.unvan : "başka birinde"}`);
        return;
      }
      teslimEt(u, adim, atama, deger);
      return;
    }

    // Ana üretim kodu: sırası gelen adımda dağıtılmamış iş varsa AL.
    const u = sonuc.uretim;
    const s = siradakiAdim(u);
    // ANA KOD BÖLÜNMEDEN SONRA YENİ ADIMDA KAPALI.
    //
    // Kural iki durumu ayırmak zorunda:
    //   - Bölünen adımın KALANI (64 alındı, 40 duruyor): ana kod hâlâ geçerli, çünkü o 40 çiftin
    //     henüz bir parça etiketi yok. İkinci kalfa ana kodu okutup kalanı alıyor.
    //   - YENİ bir adım (Saya bitti, Kalfa açıldı): ana kod KAPALI. Burada ana kodu kabul etmek,
    //     iki parçayı tek iş gibi birleştiriyordu — bildirilen hata buydu (64 + 40 → 104).
    //
    // Ayırt edici: hedef adımda hiç atama var mı? Varsa dağıtım sürüyor, yoksa adım yeni.
    if (s && uretimBolunmusMu(u) && (s.adim.atamalar || []).length === 0) {
      bildir("hata", `${u.takipKodu} bölündü — parça barkodunu okutun: ${uretimParcaKodlari(u).join(", ")}`);
      return;
    }
    if (!s) { bildir("hata", `${u.takipKodu}: bütün prosesler bitmiş`); return; }
    if ((personel.bagliProsesler || []).length && !(personel.bagliProsesler || []).includes(s.adim.proses)) {
      bildir("hata", `${u.takipKodu}: sıradaki proses "${s.adim.proses}", size tanımlı değil`);
      return;
    }
    // Bu personelin bu üretimde teslim etmediği parçası varsa, ana kod TESLİM anlamına gelir.
    // "İlk okutma alma, ikinci okutma teslim" kuralı: parça etiketi yanında olmayan kalfa ana
    // kodu okutarak da teslim edebilsin.
    const kendiParcasi = (s.adim.atamalar || []).find((a) => a.personelId === personel.id && !a.tamamlandiMi);
    if (kendiParcasi) { teslimEt(u, s.adim, kendiParcasi, deger); return; }
    isAl(u, s.adim, deger);
  }

  const barkodluPersonelSayisi = (cariler || []).filter((c) => c.barkodKodu).length;
  const RENK = { al: "var(--erp-brown)", teslim: "var(--erp-primary)", giris: "var(--erp-info)", hata: "var(--erp-warn)", bekliyor: "var(--erp-info)" };

  // ÜST ŞERİDİN ALTINDAN BAŞLIYOR. `inset: 0` ile ekranın tepesinden başlıyordu ama sekme
  // şeridinin zIndex'i daha yüksek (500 > 200): şerit bu ekranın başlığının ÜZERİNE oturuyordu
  // (kullanıcı bildirdi, 6 Eylül). Diğer tam ekran paneller zaten `top: PENCERE_SERIT_YUKSEKLIGI`
  // kullanıyordu; bu ikisi o kuralın dışında kalmıştı.
  return (
    <div style={{ position: "fixed", top: PENCERE_SERIT_YUKSEKLIGI, left: 0, right: 0, bottom: "var(--alt-cubuk-h, 0px)", background: "var(--erp-text)", zIndex: 200, display: "flex", flexDirection: "column", padding: 16, overflowY: "auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <ScanLine size={20} color="var(--erp-panel-2)" />
        <span style={{ fontSize: 18, fontWeight: 700, color: "var(--erp-panel-2)" }}>Barkodla Atölye</span>
        {personel && (
          <span style={{ fontSize: 15, fontWeight: 700, color: "#E1C699" }}>· {personel.unvan}</span>
        )}
        <button className="btn-ghost" style={{ marginLeft: "auto" }} onClick={onClose}>
          <X size={14} /> Kapat
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
      {/* HİÇ BARKOD TANIMLI DEĞİLSE bunu ekranda söyle. Okutup tepki alamayan kullanıcının ilk
          düşüneceği şey "uygulama bozuk" oluyor; oysa sebep çoğu zaman kodun hiç atanmamış olması. */}
      {barkodluPersonelSayisi === 0 && (
        <div style={{ background: "var(--erp-hover)", border: "2px solid #B85C2E", borderRadius: "var(--erp-r-md)", padding: 12, marginBottom: 12, fontSize: 13, color: "#7A3B22" }}>
          <b>Hiçbir personelin barkod kodu tanımlı değil.</b> Cari → personel kartı → Düzenle →
          Barkod Kodu alanından kod verin (ya da "Kod Ata" ile otomatik üretin). Kod olmadan bu
          ekranda okutma çalışmaz.
        </div>
      )}

      <input
        ref={kutuRef}
        value={kod}
        onChange={(e) => setKod(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); okut(kod); } }}
        // Odak başka bir giriş alanına (Miktar kutusu, düğme) bilerek gittiyse geri çekilmez (v1.639.0).
        onBlur={(e) => { const hedef = e.relatedTarget; if (hedef && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(hedef.tagName)) return; if (kutuRef.current) setTimeout(() => kutuRef.current && kutuRef.current.focus(), 50); }}
        placeholder={personel ? "Üretim / parça barkodu — okutun ya da yazıp Enter" : "Kendi barkodunuzu okutun ya da yazıp Enter"}
        title="Barkod"
        style={{
          flex: 1, padding: "14px 16px", fontSize: 20, fontFamily: "monospace",
          borderRadius: "var(--erp-r-md)", border: "2px solid #C9A063", background: "var(--erp-panel)",
        }}
      />
      {/* ELLE GİRİŞ İÇİN AÇIK DÜĞME. Okuyucu Enter göndermiyorsa ya da kod elle yazılıyorsa
          tetikleyici burada; kendiliğinden okumaya gerek kalmıyor. */}
      <button
        type="button"
        className="btn-primary"
        style={{ padding: "0 18px", fontSize: 15 }}
        title="Kutudaki kodu okut"
        onClick={() => okut(kod)}
      >
        <ScanLine size={16} /> Okut
      </button>
      {personel && (
        <label style={{ display: "grid", gap: 2 }}>
          <span style={{ fontSize: 10, color: "var(--erp-border)" }}>Miktar (boş = tamamı)</span>
          <input
            type="number"
            min="0"
            value={miktar}
            onChange={(e) => setMiktar(e.target.value)}
            placeholder="tamamı"
            title="Alınacak miktar"
            style={{
              width: 120, padding: "12px 10px", fontSize: 18, textAlign: "center",
              borderRadius: "var(--erp-r-md)", border: "2px solid #C9A063", background: "var(--erp-panel)",
            }}
          />
        </label>
      )}
      </div>

      {/* SON İŞLEMLER — kalfanın tek geri bildirimi bu. Okuyucuyla çalışırken ekrana bakılmıyor
          bile; bakıldığında ne olduğunun tek satırda görünmesi gerekiyor. */}
      {gunluk.length > 0 && (
        <div data-barkod-gunluk style={{ marginBottom: 12 }}>
          {gunluk.slice(0, 4).map((g, i) => (
            <div key={i} data-tur={g.tur} style={{ fontSize: i === 0 ? 16 : 13, fontWeight: i === 0 ? 700 : 400, color: i === 0 ? RENK[g.tur] : "var(--erp-border)", background: i === 0 ? "var(--erp-panel)" : "transparent", borderRadius: "var(--erp-r-md)", padding: i === 0 ? "8px 12px" : "2px 12px" }}>
              {g.metin}
            </div>
          ))}
        </div>
      )}

      {personel && planlananlar.length > 0 && (
        <div data-bana-planlanan style={{ background: "#B8860B14", border: "1px solid #B8860B55", borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#8A6508", marginBottom: 6 }}>Bana planlanan işler ({planlananlar.length})</div>
          {planlananlar.map(({ uretim: u, proses, hazir }) => {
            const urun = (stok || []).find((x) => x.id === u.urunId);
            return (
              <div key={`${u.id}-${proses}`} data-planlanan-satir={u.siparisNo} style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 13, padding: "4px 0", borderTop: "1px solid #B8860B22", opacity: hazir ? 1 : 0.6 }}>
                <b className="mono">{u.siparisNo}</b>
                <span>{u.model || (urun && urun.ad) || ""} · {u.renk}</span>
                <span style={{ fontWeight: 700 }}>{proses}</span>
                <span>{u.adet} çift</span>
                <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: hazir ? "var(--erp-ok)" : "var(--erp-text-3)" }}>{hazir ? "sırası geldi" : "önceki proseste"}</span>
              </div>
            );
          })}
        </div>
      )}

      {personel && (
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
          <div style={{ background: "var(--erp-panel-2)", borderRadius: "var(--erp-r-md)", padding: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)", marginBottom: 6 }}>
              Alabileceğim işler ({alinabilirler.length})
            </div>
            {alinabilirler.length === 0 ? (
              <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                {(personel.bagliProsesler || []).length === 0
                  ? "Cari kartınızda bağlı proses tanımlı değil."
                  : "Sıradaki işlerde size uygun iş yok."}
              </div>
            ) : alinabilirler.slice().sort((a, b) => (planliKisi(b.uretim, b.adim.proses) === personel.id) - (planliKisi(a.uretim, a.adim.proses) === personel.id))
              .map(({ uretim: u, adim, kalan, parcaKod }) => {
              const planli = planliKisi(u, adim.proses);
              const baskasi = planli && planli !== personel.id ? ((cariler || []).find((c) => c.id === planli) || {}).unvan : null;
              const adet = kalan.reduce((t, k) => t + k.miktar, 0);
              const urun = (stok || []).find((x) => x.id === u.urunId);
              return (
                <div key={`${u.id}|${adim.proses}|${parcaKod || ""}`} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderTop: "1px solid var(--erp-line-soft)", fontSize: 13 }}>
                  {/* Bölünmüş üretimde PARÇA kodu görünür; ana kod artık kapalı. */}
                  <span className="mono" style={{ fontWeight: 700 }}>{parcaKod || u.takipKodu}</span>
                  <span>{(urun && urun.ad) || u.model || ""} · {adim.proses}</span>
                  {planli === personel.id && <span data-size-planli style={{ fontSize: 11, fontWeight: 700, color: "#8A6508", background: "#B8860B1A", padding: "1px 8px", borderRadius: "var(--erp-r-pill)" }}>Size planlandı</span>}
                  {baskasi && <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{baskasi}'e planlı</span>}
                  <span className="mono" style={{ marginLeft: "auto", fontWeight: 700 }}>{adet} çift</span>
                </div>
              );
            })}
          </div>
          <div style={{ background: "var(--erp-panel-2)", borderRadius: "var(--erp-r-md)", padding: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-text)", marginBottom: 6 }}>
              Elimdeki işler ({elindekiler.length})
            </div>
            {elindekiler.length === 0 ? (
              <div style={{ fontSize: 12, color: "var(--erp-text-2)" }}>Teslim edilecek iş yok.</div>
            ) : elindekiler.map(({ uretim: u, adim, atama }) => {
              const adet = Object.values(atama.bedenMiktarlari || {}).reduce((t, m) => t + (m || 0), 0);
              return (
                <div key={atama.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderTop: "1px solid var(--erp-line-soft)", fontSize: 13 }}>
                  <span className="mono" style={{ fontWeight: 700 }}>{atama.barkod || u.takipKodu}</span>
                  <span>{adim.proses}</span>
                  <span className="mono" style={{ marginLeft: "auto", fontWeight: 700 }}>{adet} çift</span>
                </div>
              );
            })}
          </div>

        </div>
      )}

      {/* ALTTA: BU OTURUMDA TESLİM EDİLENLER. Üstteki iki sütun "ne yapacağım", buradaki "ne
          yaptım". Kalfa gün sonunda ustaya bunu gösteriyor; ekrandan çıkmadan görülebilmeli. */}
      {personel && teslimEdilenler.length > 0 && (
        <div style={{ background: "var(--erp-primary)", borderRadius: "var(--erp-r-md)", padding: 10, marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "var(--erp-panel-2)" }}>Bu oturumda teslim ettiklerim</span>
            <span className="mono" style={{ fontSize: 15, fontWeight: 700, color: "#fff", marginLeft: "auto" }}>
              {teslimEdilenler.reduce((t, x) => t + x.adet, 0)} çift · {teslimEdilenler.length} parça
            </span>
          </div>
          <div style={{ background: "var(--erp-panel-2)", borderRadius: "var(--erp-r-md)", overflow: "hidden" }}>
            {teslimEdilenler.map((x, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 8px", fontSize: 12, borderTop: i ? "1px solid var(--erp-line-soft)" : "none" }}>
                <span className="mono" style={{ fontSize: 10, color: "var(--erp-text-3)", minWidth: 44 }}>
                  {x.zaman.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                </span>
                <span className="mono" style={{ fontWeight: 700 }}>{x.barkod}</span>
                <span>{x.urunAd}{x.renk ? ` · ${x.renk}` : ""}</span>
                <span style={{ color: "var(--erp-text-2)" }}>{x.proses}</span>
                {x.bekliyor && <span style={{ color: "var(--erp-info)", fontWeight: 700 }}>cihazda bekliyor</span>}
                <span className="mono" style={{ marginLeft: "auto", fontWeight: 700 }}>{x.adet} çift</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
