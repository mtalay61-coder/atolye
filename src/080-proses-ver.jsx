// ================= PROSESE İŞ VERME =================
//
// 19 Eylül (2. madde, 10. tur): bir üretim adımının personele/atölyeye verilmesi. Hammadde
// stoktan düşer, ara proses işçiliği varsa cariye yazılır, rezervasyonlar tüketilir.
//
// KURALLAR:
//   • Hammadde ÇIKIŞI iş verilirken olur, teslim alınırken değil: malzeme kalfanın eline
//     geçtiği anda stoktan çıkmıştır; teslimi beklemek, depoda olmayan malı var göstermekti.
//   • Rezervasyonlar önce TÜKETİLİR: o miktar zaten bu sipariş için ayrılmıştı, ikinci kez
//     ayırmak serbest stoğu olduğundan az gösterirdi.
//   • Ara proses işçiliği AYRI FİŞ: iki farklı kişiye iki farklı ücret ödeniyor, tek fişte
//     toplamak "kime ne ödendi" sorusunu cevapsız bırakırdı.
// ================= ARA PROSESLER — BİRDEN ÇOK, HAMMADDELİ (26 Eylül, v1.477.0) =================
//
// Kullanıcı: "Ara prosese de hammadde eklenebilir olmalı, normal proses gibi hareket edecek ve bir
// prosesin altına birden fazla ara proses eklenebilmeli." (Seçim: hammaddesi normal proses gibi;
// ara proses yine kendiliğinden tamamlanır — fasoncu.)
//
// `urun.araProsesEklentileri[asılProses]` artık DİZİ (eski kayıtta tek kimlik — ikisi de okunur).
// Üretim adımları tek fonksiyondan (`uretimProsesAdimlari`): hem elle açılan üretim (300) hem
// planlamadan doğan (078) aynı sırayı kuruyor. Önceden planlama ara adımı hiç eklemiyordu (iş
// verilirken sonradan yerleştiriliyordu) ve reçetede ara proses adına bağlı hammadde satırı varsa
// o ad İKİNCİ KEZ normal adım olarak açılıyordu — ara proses adları normal adımdan çıkarıldı.
function araProsesIdleri(urun, asilProses) {
  const v = ((urun && urun.araProsesEklentileri) || {})[asilProses];
  return (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean);
}
// Ürünün bütün (asıl proses, ara proses kimliği) çiftleri — maliyet ve baskı listeleri için.
function araProsesCiftleri(urun) {
  return Object.keys((urun && urun.araProsesEklentileri) || {}).flatMap((asil) => araProsesIdleri(urun, asil).map((id) => [asil, id]));
}
// İŞÇİLİK SATIRLARI PROSES SIRASIYLA (v1.582.0 — kullanıcı: "İşçilik sıralamasını sıralamaya göre ver"). Maliyet özetinde
// işçilik ücret kaydının sırasıyla (Saya, Kalfa, Kesim…) ve ara prosesler en sonda geliyordu. Artık: ana prosesler ürünün
// özel sırası (`receteProsesSirasiOverride`) ya da Tanımlar'daki sıra; her ara proses KENDİ ana prosesinin hemen altında.
// Döner: [{ tur: "ana", proses, ucret } | { tur: "ara", anaProses, apId, ad, ucret }] (yalnız ücreti > 0). Saf.
function iscilikSiraliSatirlar(urun, tanimlarProsesler, tanimlarAraProsesler) {
  const siraMap = {};
  (tanimlarProsesler || []).forEach((p) => { siraMap[p.ad] = p.sira ?? 999; });
  const ozel = (urun && urun.receteProsesSirasiOverride) || {};
  const sira = (p) => (ozel[p] != null ? ozel[p] : (siraMap[p] ?? 999));
  const ucretler = (urun && urun.prosesUcretleri) || {};
  const aralar = araProsesCiftleri(urun).filter(([, id]) => id).map(([ana, id]) => {
    const t = (tanimlarAraProsesler || []).find((x) => x.id === id);
    const oz = ((urun && urun.araProsesUcretleri) || {})[id];
    return { tur: "ara", anaProses: ana, apId: id, ad: t ? t.ad : "ara proses", ucret: oz != null ? oz : (t ? (t.ucret || 0) : 0) };
  }).filter((x) => x.ucret > 0);
  const anaAdlari = Array.from(new Set([...Object.keys(ucretler).filter((p) => (ucretler[p] || 0) > 0), ...aralar.map((a) => a.anaProses)]));
  const sonuc = [];
  anaAdlari.map((p, i) => ({ p, i, s: sira(p) })).sort((a, b) => a.s - b.s || a.i - b.i).forEach(({ p }) => {
    if ((ucretler[p] || 0) > 0) sonuc.push({ tur: "ana", proses: p, ucret: ucretler[p] });
    aralar.filter((a) => a.anaProses === p).forEach((a) => sonuc.push(a));
  });
  return sonuc;
}
// RENK EŞLEŞMESİ KİMLİKLE (v1.744.94 — AÇIK-4 (c)): adımlar eskiden ADLA (`r.mamulRenk === renk`) seçiliyordu; tüketim ise kimlikle
// (`receteSatiriMamulRenginde`, sunucuda `rct_mamul_renk_uygun`). Renk adı değişmiş ya da aynı adlı iki renk kaydı olan üründe üretim
// tüketimin göreceğinden FARKLI adım kümesi alabiliyordu (en kötü hâli: hiç adım bulunamaz → tek "Üretim" adımı → hammaddesiz teslim).
// `renkId`: emrin bilinen renk kimliği (telafi / planlama); yoksa işlev adından ürünün kendi varyantlarıyla çözer.
function uretimProsesAdimlari(urun, renk, tanimlar, renkId) {
  const siraMap = {};
  ((tanimlar && tanimlar.prosesler) || []).forEach((p) => { siraMap[p.ad] = p.sira ?? 999; });
  const araTanimlari = (tanimlar && tanimlar.araProsesler) || [];
  const araAdlari = new Set(araTanimlari.map((ap) => ap.ad));
  // Hammaddesiz prosesler de adım (v1.593.0, `receteEkProsesler`).
  const asillar = Array.from(new Set([
    ...((urun && urun.recete) || []).filter((r) => r.proses && !araAdlari.has(r.proses) && receteSatiriMamulRenginde(r, urun && urun.id, renk, renkId)).map((r) => r.proses),
    ...((urun && urun.receteEkProsesler) || []).filter((p) => p && !araAdlari.has(p)),
  ]));
  if (asillar.length === 0) {
    return [{ proses: "Üretim", sira: 0, tamamlandiMi: false, personelId: null, tamamlanmaTarihi: null, atamalar: [] }];
  }
  const sonuc = [];
  asillar
    .map((p) => ({ proses: p, sira: siraMap[p] ?? 999, tamamlandiMi: false, personelId: null, tamamlanmaTarihi: null, atamalar: [] }))
    .sort((a, b) => a.sira - b.sira)
    .forEach((adim) => {
      sonuc.push(adim);
      // Ara adım kendisinden SONRAKİ asıl proses işe verilince otomatik tamamlanır; personel/verme
      // alanları boş doğar, yalnız hangi ara proses ve sabit carisi işaretli.
      araProsesIdleri(urun, adim.proses).forEach((id, i) => {
        const ap = araTanimlari.find((x) => x.id === id);
        if (!ap || sonuc.some((x) => x.proses === ap.ad)) return;   // aynı ad iki kez adım olmasın
        sonuc.push({ proses: ap.ad, sira: adim.sira + 0.5 + i * 0.01, tamamlandiMi: false, personelId: null, tamamlanmaTarihi: null,
          araProsesMi: true, araProsesId: ap.id, araProsesCariId: ap.cariId, atamalar: [] });
      });
    });
  return sonuc;
}

// YENİ EMRİN İLK İLERLEMESİ (v1.744.953): D1'de (eski yol kapalı, bulut) yeni emir yeni modelin KENDİ başlangıç hâliyle yazılır —
// boş liste (sunucu stk2_a3_durum_hesap'in başlamamış üretim için yazdığı değerle aynı). Adımlar yeni modelde reçeteden kurulur ve
// başlatmadan sonra eski alanlara durum hesabı yazar. Eski adım şablonu yazılırsa sunucu başlatma kuralı (K-A3-3: "proses ilerlemesi
// boş") ve Stok (yeni model) › Üretim listesi onu "proses ilerlemesi var" sayıp emri BAŞLATILAMAZ bırakıyordu (uçtan uca ekran
// sınamasında bulundu: planlamadan doğan emir başlatılamıyordu). Kural değiştirilmedi; istemci yanlış başlangıç değeri yazıyordu.
// Elle açılan (siparişe bağsız) emir de aynı kapıdan geçer — stok için bağımsız üretim meşru akış. Eski kip (D0 / yerel) aynen.
function uretimIlkIlerleme(urun, renk, tanimlar, renkId) {
  if (supabaseAcikMi() && eskiYolD1Kapali()) return [];
  return uretimProsesAdimlari(urun, renk, tanimlar, renkId);
}

// Yer tutucuyu aileye göre doldurur (saf, v1.733.1): aynı işlemde birden çok fiş doğduğunda (ardışık ara prosesler) her satır
// KENDİ fişinin numarasını alır — `uretimFisAdi` → numara.
function fisYerTutucuAileyeDoldur(kayitlar, numaralar) {
  return (kayitlar || []).map((k) => ({
    ...k,
    hareketler: (k.hareketler || []).map((h) => (h.fisNo === FIS_YER && numaralar.has(h.uretimFisAdi)
      ? fisYerTutucuDoldur(h, numaralar.get(h.uretimFisAdi)) : h)),
  }));
}

// ARA PROSESİN KART ETKİSİ, SUNUCU KAYDI ÜZERİNE (v1.744.172, Ç4 — 025 `anaSatirOnarimEkle`, 079 onarım efekti). Saf. İş verirken
// kendiliğinden tamamlanan ara proses(ler)in "tamamlandı / verildi / personel" işareti ve atölye içi bölüm tahakkukları üretimin ANA
// satırında; yeni atama ve fişler sunucuda tek işlemde (fis_kes). Ana satır yazılamazsa (yanıt kaybı + kapanış + başka cihaz) kart ara prosesi
// açık, tahakkuku eksik gösterirdi (tahakkuk, bölüm işçiliğinin tek kaydı). Zaten uygulanmışsa kaydın KENDİSİ döner (yazma yok); adım
// bulunamazsa null. Tahakkuk kimliği: proses + fiş adı (ara proses tahakkukunda atama yok).
// `verilenler` (v1.744.186, 173 madde 14 — Ç7 uçtan uca): iş verilen adım(lar)ın "verildi" işareti. Atamanın kendisi fis_kes ile
// sunucuda; işaret yalnız ana satırda. Eksik kalırsa Üretim › Proses özetinde adım "henüz verilmedi" sayılıyordu (Ç7: 8/8 atama,
// Saya verildi=false). İşaret girdiden KÖRÜ KÖRÜNE kurulmaz: sunucu kaydındaki atamalarla adımın tüm adedi dağıtılmışsa kurulur (080
// `hepsiDagitildi` ile aynı hesap, `adimBedenDurumu`). Bağımsız inceleme (6 Aralık): arada başka cihaz atamayı geri aldıysa (adımda
// atama yok / eksik) onarım "verildi" yazıp onu ezmesin — o durumda işarete dokunulmaz.
function araProsesAnaSatiriniUygula(kayit, { araAdimlari, tahakkuklar, verilenler }) {
  if (!kayit || !Array.isArray(kayit.prosesIlerleme)) return null;
  let degisti = false;
  const araUygulanmis = kayit.prosesIlerleme.map((p) => {
    const a = (araAdimlari || []).find((x) => x && x.proses === p.proses);
    if (!a || p.tamamlandiMi) return p;
    degisti = true;
    return { ...p, tamamlandiMi: true, verildiMi: true, personelId: a.personelId === undefined ? p.personelId : a.personelId,
      tamamlanmaTarihi: a.tamamlanmaTarihi || new Date().toISOString() };
  });
  const bedenler = kayit.bedenMiktarlari || [];
  const ilerleme = araUygulanmis.map((p, i) => {
    if (!(verilenler || []).includes(p.proses) || p.verildiMi || p.tamamlandiMi || p.araProsesMi) return p;
    if (!(p.atamalar || []).length || !bedenler.length) return p;
    const durum = adimBedenDurumu(p, bedenler, oncekiAdimdanMevcutBedenler(araUygulanmis, i, bedenler), araUygulanmis);
    if (!durum.every((x) => x.kalan === 0)) return p;
    degisti = true;
    return { ...p, verildiMi: true };
  });
  if ((araAdimlari || []).some((a) => a && !kayit.prosesIlerleme.some((p) => p.proses === a.proses))) return null;
  const mevcut = kayit.bolumTahakkuklari || [];
  const eksik = (tahakkuklar || []).filter((t) => t && !mevcut.some((b) => b && b.proses === t.proses && b.fisNo === t.fisNo));
  if (!degisti && !eksik.length) return kayit;
  return { ...kayit, prosesIlerleme: ilerleme, ...(eksik.length ? { bolumTahakkuklari: [...mevcut, ...eksik] } : {}) };
}

function useProsesVer(d) {
  const {
    uretim, stok, cariler, tanimlar, siparisler, stokRezervasyonlari, showToast: bildirimGoster,
    setUretim, setStok, setCariler, setStokRezervasyonlari, setSiparisler, setFisDefteri,
  } = d;
  // Her bildirim `sonVerIletisi`ne de yazılır: barkod ekranı iş verilemeyince nedeni oradan okur (285).
  const showToast = useCallback((m, ...k) => { sonVerIletisi = String(m == null ? "" : m); return bildirimGoster(m, ...k); }, [bildirimGoster]);
  const verSuruyorRef = useRef(new Set());
  // ÇİFT OKUTMA / ÇİFT BASIŞ KİLİDİ (v1.744.141 — bulgu 1, gerçek PG'de üretildi). Sarmalayıcı önce sunucunun tüketim kuralını soruyor
  // (bekleme); `verSuruyorRef` ancak ara proses fişi kesilirken kuruluyordu. Bekleme sırasında aynı iş ikinci kez okutulunca iki çağrı da
  // aynı eski ekranla hesap yapıp iki yazma gönderiyordu (ölçüm: `PATCH uretim` ×2, `alt_yaz` ×2; barkod iki kez "alındı" yazdı — sonuncu
  // yazan kazandı). Kilit artık BEKLEMEDEN ÖNCE kurulur ve sonuç belli olunca (başarı / ret / hata) bırakılır; ikinci çağrı hiçbir şey
  // hesaplamaz, yazmaz, `ISLEM_SURUYOR` döner.
  const verKilidiRef = useRef(new Set());

// ARA PROSES — SUNUCU YOLU (v1.733.1, tek fiş defteri). İş verirken önceki ara proses(ler) kendiliğinden tamamlanıyorsa her biri
// KENDİ üretim fişini (ÜRT) alır: hammadde çıkışı + işçilik. Her biri ayrı geri alındığı için ayrı fiş (100 geri al, ara proses
// dalı). Fişler sırayla kesilir; iş vermenin kendisi (yeni atama, sipariş kalemi rezervasyonu) SON fişle aynı işlemde gider — tek ara
// proseste (olağan durum) hepsi tek işlem. Biri yazılamazsa önce yazılanlar İPTAL edilir ve ekranda hiçbir şey değişmez.
const araProsesSunucuyaKes = useCallback(async ({ hazirliklar, siparis, anahtar, nextUretim, stokRezervasyonuYaz, rezFarki, mesaj }) => {
  verSuruyorRef.current.add(anahtar);
  // REZERVASYON TÜKETİMİ DEFTERE (Z3, 079 ile aynı — 025 `rezTuketimOnarimEkle`): fişlerden ÖNCE, SON fişin istek kimliğiyle (iş verme
  // son fişle tamamlanır; biri yazılamazsa öncekiler iptal edilir — son fiş yoksa fark uygulanmaz).
  // Sonucu belirsiz kalmış aynı fiş yeniden deneniyorsa aynı işlem kimliği (078 `fisIstegiYenidenKullan`) — onarım defterinden ÖNCE.
  hazirliklar.forEach((h) => fisIstegiYenidenKullan(h.yuk));
  const sonIstek = hazirliklar[hazirliklar.length - 1].yuk.istek;
  // 1.744.238 (178): fark SON fişle aynı sunucu işleminde (`fis_kes_rez`; önceki fişler `rezFisler` — kapasiteleri o fişlerin satırları).
  // Defter yalnız 178'in varlığı bilinmiyorsa / yoksa (1.744.229 yolu).
  // 1.744.247: defter HER ZAMAN (079 ile aynı — oturumun "178 var" bilgisi bayat olabilir).
  const onarimGirdisi = { istek: sonIstek, fark: rezFarki, uretimId: siparis.id, siparisNo: siparis.siparisNo };
  if (rezFarki && rezFarki.length) rezTuketimOnarimEkle(onarimGirdisi);
  const yazilan = [];   // { no, h }
  let sonYanit = null;
  try {
    for (let i = 0; i < hazirliklar.length; i++) {
      const h = hazirliklar[i];
      const son = i === hazirliklar.length - 1;
      const r = await fisKesGonder(h.yuk, son ? { rez: rezFarki, rezFisler: yazilan.map((y) => y.no) } : undefined);
      yazilan.push({ no: r.fisNo, h });
      if (son) sonYanit = r;
    }
  } catch (e) {
    const geriAlinamayan = [];
    // B1 (1.744.265): son fiş sunucuda VAR ama yanıtı alınamadıysa (078 `sunucudaVar`) o da geri alınır — numarası doğrulamadan biliniyor.
    if (e && typeof e.sunucudaVar === "string") yazilan.push({ no: e.sunucudaVar, h: null });
    for (const y of yazilan) {
      try { await fisIptalGonder(y.no, "İş verme kaydedilemedi — ara proses fişi geri alındı"); } catch (e2) { geriAlinamayan.push(y.no); }
    }
    // Sonucu belirsiz fiş (078 `sonucBelirsiz`) geri alınamaz — numarası yok; metin "Sonuç doğrulanamadı; yeniden kayıt girmeyin" der.
    showToast((e && e.sonucBelirsiz ? fisKayitHataMetni("İş verme", e) : `İş verilemedi — hiçbir değişiklik yapılmadı (${String((e && e.message) || e).slice(0, 160)})`)
      + (geriAlinamayan.length ? ` ⚠ ${geriAlinamayan.join(", ")} fişi sunucuda kaldı, iptal edilemedi — Fiş Defteri'nden kontrol edin` : ""));
    gunlukYaz(`İş verme kaydedilemedi (${siparis.siparisNo}): ${String((e && e.message) || e).slice(0, 200)}`, "uretim",
      { uretimId: siparis.id, yazilipIptalEdilen: yazilan.map((y) => y.no), iptalEdilemeyen: geriAlinamayan });
    return false;
  } finally {
    verSuruyorRef.current.delete(anahtar);
  }
  // Etkilenen kayıtlar: ilk hazırlık bütün farkı taşır (eski / yeni liste aynı); her satır kendi fişinin numarasıyla dolar.
  const ilk = hazirliklar[0];
  const numaralar = new Map();
  yazilan.forEach(({ no, h }) => [h.yuk.fis.ek.uretimFisAdi, `${h.yuk.fis.ek.uretimFisAdi}-İşçilik`].forEach((ad) => numaralar.set(ad, no)));
  const son = hazirliklar[hazirliklar.length - 1];
  const { uretimYazmasi } = uretimFisleriniUygula({ setStok, setCariler, setUretim, setSiparisler, setFisDefteri }, {
    etkStok: ilk.etkStok, etkCari: ilk.etkCari, etkUretim: son.etkUretim, etkSiparis: son.etkSiparis,
    doldur: (x) => fisYerTutucuAileyeDoldur(x, numaralar),
    uretimYeni: (nextUretim || []).filter((u) => u.id === siparis.id),
    kayitlar: yazilan.map(({ no, h }) => sunucuFisKaydi(h.yuk, no, h.stokHareketleri, h.cariHareketleri)),
  });
  if (sonYanit && sonYanit.rezSunucu) {
    rezTuketimOnarimSil(sonIstek);
    if (Array.isArray(sonYanit.rez) && sonYanit.rez.length) {
      setStokRezervasyonlari((onceki) => { const g = rezSunucuSatirlariniBirlestir(onceki, sonYanit.rez); rezSunucuTabaniniKur(g, sonYanit.rez); return g; });
    }
  } else if (rezFarki && rezFarki.length) {
    // SON FİŞ 178'SİZ YOLDAN KESİLDİ (079 ile aynı): fark önce sunucuya, önceki fişleriyle (kapasite); işlev yoksa REST yazması. Defter girdisi
    // önceki fişleri de taşır ki açılış / dakikalık tur aynı kapasiteyle tamamlayabilsin.
    const rezFisler = yazilan.slice(0, -1).map((y) => y.no);
    rezTuketimOnarimEkle({ ...onarimGirdisi, rezFisler });
    let t = null, hata = null;
    try { t = await rezTuketimTamamlaGonder(sonIstek, rezFarki, rezFisler); } catch (e) { hata = e; }
    if (t) {
      rezTuketimOnarimSil(sonIstek);
      if (Array.isArray(t.rez) && t.rez.length) {
        setStokRezervasyonlari((onceki) => { const g = rezSunucuSatirlariniBirlestir(onceki, t.rez); rezSunucuTabaniniKur(g, t.rez); return g; });
      }
    } else {   // işlev yok / yanıt onay değil / ağ hatası → REST yolu (079 ile aynı gerekçe)
      if (hata) gunlukYaz(`Ara proses: rezervasyon tüketimi sunucuda tamamlanamadı, ayrı yazmayla gidiyor (${siparis.siparisNo}): ${String((hata && hata.message) || hata).slice(0, 160)}`, "uretim", { uretimId: siparis.id });
      stokRezervasyonuYaz(sonIstek);
    }
  } else stokRezervasyonuYaz(sonIstek);
  const nolar = yazilan.map((y) => y.no).join(", ");
  gunlukYaz(`Ara proses tamamlandı: ${siparis.siparisNo} → ${nolar}`, "uretim", { uretimId: siparis.id });
  // KART ETKİSİ KALICI (Ç4, 079 ile aynı — 025 `anaSatirOnarimEkle`): yazılan kayıttaki ara proses işaretleri ve YENİ tahakkuklar.
  const onarimAnahtari = `ara:${anahtar}:${yazilan.map((y) => y.no).join("+")}`;
  {
    const eskiK = (ilk.etkUretim && (ilk.etkUretim.eskiler || []).find((u) => u.id === siparis.id)) || {};
    const yeniK = (nextUretim || []).find((u) => u.id === siparis.id) || {};
    const araAdimlari = (yeniK.prosesIlerleme || []).filter((p) => p.araProsesMi && p.tamamlandiMi
      && !((eskiK.prosesIlerleme || []).find((e) => e.proses === p.proses) || {}).tamamlandiMi)
      .map((p) => ({ proses: p.proses, personelId: p.personelId === undefined ? null : p.personelId, tamamlanmaTarihi: p.tamamlanmaTarihi || null }));
    const eskiT = eskiK.bolumTahakkuklari || [];
    const tahakkuklar = (yeniK.bolumTahakkuklari || []).filter((t) => !eskiT.includes(t));
    const verilenler = (yeniK.prosesIlerleme || []).filter((p) => !p.araProsesMi && p.verildiMi
      && !((eskiK.prosesIlerleme || []).find((e) => e.proses === p.proses) || {}).verildiMi).map((p) => p.proses);
    if (araAdimlari.length || tahakkuklar.length) {
      anaSatirOnarimEkle({ tur: "ara", uretimId: siparis.id, atamaId: onarimAnahtari, araAdimlari, tahakkuklar, verilenler, fisNo: nolar, siparisNo: siparis.siparisNo });
    }
  }
  // ÜRETİM DURUMU BEKLENİR (v1.744.172, M — 079 `uretimTeslimSunucuyaKes` ile aynı kural): fişler kesildi, ama yeni atama ve ara prosesin
  // "tamamlandı" işareti üretimin ana satırıyla ayrı yazılır. O yazma gitmeden "iş verildi" denmez.
  const r = await sureliBekle(uretimYazmasi, 20000);
  if (r && r !== ZAMAN_DOLDU && r.ok !== false) { anaSatirOnarimSil(siparis.id, onarimAnahtari); showToast(`${nolar} · ${mesaj}`); return true; }
  if (r === ZAMAN_DOLDU) {
    // Süre doldu, yazma yolda (079 ile aynı — bağımsız inceleme 4): "kendiliğinden gönderilecek" denmez; sonuç gelince başarısızsa bildirilir.
    sonVerIletisi = `${CIHAZDA_BEKLIYOR}. Fiş ${nolar} kesildi; iş ve üretim kartının durumu gönderiliyor, yanıt henüz gelmedi — sonuç gelince bildirilecek.`;
    showToast(sonVerIletisi);
    Promise.resolve(uretimYazmasi).then((son) => {
      if (son && son.ok !== false) { anaSatirOnarimSil(siparis.id, onarimAnahtari); return; }
      if (eskiYolYazmaSonucu({ ok: false, sonuclar: [son] }, [{ anahtar: "uretim:siparisler", tablo: "uretim" }]) === YAZMA_BEKLIYOR) return;
      gunlukYaz(`İş verme eksik (${siparis.siparisNo}, ${nolar}): üretim ana satırı yazılamadı (gecikmiş sonuç)`, "uretim", { uretimId: siparis.id, hata: String((son && son.hata) || "") });
      showToast(`İş eksik kaydedildi — fiş ${nolar} kesildi ama üretim kartı güncellenemedi. İş ve fiş sunucuda kayıtlı — yeniden vermeyin; kartta adımın durumunu kontrol edin.`);
    }, () => {});
    return YAZMA_BEKLIYOR;
  }
  if (eskiYolYazmaSonucu({ ok: false, sonuclar: [r] }, [{ anahtar: "uretim:siparisler", tablo: "uretim" }]) === YAZMA_BEKLIYOR) {
    sonVerIletisi = `${CIHAZDA_BEKLIYOR}. Fiş ${nolar} kesildi; iş ve üretim kartının durumu bu cihazda bekliyor, bağlantı gelince kendiliğinden gönderilecek.`;
    showToast(sonVerIletisi);
    return YAZMA_BEKLIYOR;
  }
  showToast(`İş eksik kaydedildi — fiş ${nolar} kesildi ama üretim kartı güncellenemedi (${r && r.cakisma ? "kart aynı anda başka bir cihazda değişti"
    : String((r && r.hata) || "bilinmeyen hata").slice(0, 160)}). İş ve fiş sunucuda kayıtlı — yeniden vermeyin; kart durumu bir dakika içinde yeniden denenecek, sonra kartta adımın durumunu kontrol edin.`);
  gunlukYaz(`İş verme eksik (${siparis.siparisNo}, ${nolar}): üretim ana satırı yazılamadı`, "uretim", { uretimId: siparis.id, hata: String((r && r.hata) || "") });
  return false;
}, [showToast, setStok, setCariler, setUretim, setSiparisler, setFisDefteri, setStokRezervasyonlari]);

const uretimProsesVer = useCallback((uretimId, prosesAdi, personelId, bedenMiktarlariHam, parcaBarkod, verilenHammaddeler) => {
  const sunucuYolu = fisKesYolu();
  // ÇİFT BASIŞ (sunucu yolu): yanıt gelene kadar ekran eski hâlde; aynı adıma ikinci basış ara prosesi ikinci kez tamamlamasın.
  const verAnahtari = `${uretimId}|${prosesAdi}`;
  if (verSuruyorRef.current.has(verAnahtari)) return;
  // TEK FİŞ DEFTERİ (v1.733.1, 078 / 079): sunucu yolunda satırın numarası yer tutucu, eski adı ("10001-Boya", "-İşçilik")
  // `uretimFisAdi`nda — geri alma ailesi (079-fisgerial) ve fişler bu adla eşleşir.
  const satirFisNo = (ad) => (sunucuYolu ? FIS_YER : ad);
  const satirTuru = (ad) => (sunucuYolu ? { uretimFisAdi: ad } : {});
  const siparis = uretim.find((o) => o.id === uretimId);
  if (!siparis || !siparis.prosesIlerleme) return;
  const adimIndex = siparis.prosesIlerleme.findIndex((p) => p.proses === prosesAdi);
  if (adimIndex === -1 || siparis.prosesIlerleme[adimIndex].tamamlandiMi) return;
  if (!personelId) {
    showToast("Önce bir personel seçin");
    return;
  }

  const urun = uretimUrunu(siparis, stok);

  // "İyileştirme": bu üretim siparişi, ara proses ürüne bağlanmadan ÖNCE oluşturulmuş olabilir —
  // o zaman prosesIlerleme dizisinde ara proses adımı hiç yoktur. Hemen önceki GERÇEK adımın
  // ardına, ÜRÜNÜN GÜNCEL tanımına göre bağlı bir ara proses varsa, burada eksikse diziye ekleriz.
  // v1.477.0: birden çok ara proses — önceki ASIL adıma bağlı olup dizide olmayanların hepsi, hedef
  // adımın hemen önüne (varolan ara adımlardan sonra) ekleniyor.
  let calismaProsesIlerleme = siparis.prosesIlerleme;
  if (urun && adimIndex > 0 && !calismaProsesIlerleme[adimIndex].araProsesMi) {
    let k = adimIndex - 1;
    while (k >= 0 && calismaProsesIlerleme[k].araProsesMi) k--;
    const asil = k >= 0 ? calismaProsesIlerleme[k] : null;
    if (asil) {
      const eksikler = araProsesIdleri(urun, asil.proses)
        .map((id) => (tanimlar.araProsesler || []).find((ap) => ap.id === id))
        .filter((ap) => ap && !calismaProsesIlerleme.some((x) => x.araProsesId === ap.id || x.proses === ap.ad));
      if (eksikler.length) {
        const yeniAdimlar = eksikler.map((ap, i) => ({
          proses: ap.ad, sira: (asil.sira ?? 0) + 0.5 + (adimIndex - 1 - k + i) * 0.01, tamamlandiMi: false,
          personelId: null, tamamlanmaTarihi: null, verildiMi: false, verilmeTarihi: null,
          araProsesMi: true, araProsesId: ap.id, araProsesCariId: ap.cariId,
        }));
        calismaProsesIlerleme = [...calismaProsesIlerleme.slice(0, adimIndex), ...yeniAdimlar, ...calismaProsesIlerleme.slice(adimIndex)];
      }
    }
  }
  // Ara proses eklendiyse, hedef prosesin dizideki index'i bir kaydırılmış olabilir — yeniden bul.
  const gercekAdimIndex = calismaProsesIlerleme.findIndex((p) => p.proses === prosesAdi && !p.tamamlandiMi);
  const adim = calismaProsesIlerleme[gercekAdimIndex];
  const mevcutAtamalar = adim.atamalar || [];

  // Hemen önceki adım bir Ara Proses ise ve henüz tamamlanmadıysa, bu asıl proses işe verilirken
  // otomatik olarak tamamlanır — kendi sabit cariye (personele) işçiliği işlenir. Bu SADECE bu adıma
  // İLK KEZ bir atama yapılırken (yani adım daha önce hiç iş görmemişken) tetiklenir.
  const ilkAtamaMi = mevcutAtamalar.length === 0;
  // Birden çok ara proses (v1.477.0): hedefin hemen önündeki ARDIŞIK ara adımların tamamlanmamış
  // olanları, sırayla.
  const tamamlanacakAralar = [];
  if (ilkAtamaMi) {
    for (let k = gercekAdimIndex - 1; k >= 0 && calismaProsesIlerleme[k].araProsesMi; k--) {
      if (!calismaProsesIlerleme[k].tamamlandiMi) tamamlanacakAralar.unshift(calismaProsesIlerleme[k]);
    }
  }
  const araProsesOtomatikTamamlanacakMi = tamamlanacakAralar.length > 0;

  // "Önceki adımdan akan miktar" hesaplanır — ara proses adımları (araProsesMi) zaten kendi
  // doğaları gereği her zaman tam akış sağlar (bkz. oncekiAdimdanMevcutBedenler içindeki not),
  // bu yüzden burada ekstra bir "sanki tamamlanmış" varsayımına gerek yoktur.
  const mevcutBedenler = oncekiAdimdanMevcutBedenler(calismaProsesIlerleme, gercekAdimIndex, siparis.bedenMiktarlari);
  const bedenDurumu = adimBedenDurumu(adim, siparis.bedenMiktarlari, mevcutBedenler, calismaProsesIlerleme);

  // Girilen beden bazlı miktarları temizle (sayıya çevir, 0/negatif/boş olanları at) ve her bedenin
  // KENDİ kalan kotasını aşmadığını kontrol et.
  const bedenMiktarlari = {};
  let toplamGirilen = 0;
  for (const [beden, degerHam] of Object.entries(bedenMiktarlariHam || {})) {
    const deger = bedenMiktariSayi(degerHam);   // 050: İşi Ver ekranının hammadde hesabıyla AYNI çevirme (H1)
    if (!deger) continue;
    const bd = bedenDurumu.find((x) => x.beden === beden);
    if (!bd) {
      showToast(`"${beden}" bu siparişte tanımlı değil`);
      return;
    }
    if (deger > bd.kalan) {
      showToast(`"${beden}" için en fazla ${bd.kalan} adet verebilirsiniz`);
      return;
    }
    bedenMiktarlari[beden] = deger;
    toplamGirilen += deger;
  }
  if (toplamGirilen <= 0) {
    showToast("En az bir bedene miktar girin");
    return;
  }

  // Artık önceki prosesin TAMAMEN bitmesi ŞART DEĞİL — önceki adımdan kısmen teslim alınmış
  // (tamamlandiMi=true olan atamalara ait) miktarlar, bu adıma dağıtılabilir hale gelir. Bu yüzden
  // burada sert bir "tümü tamamlanmalı" kontrolü YOK; onun yerine bedenDurumu zaten yukarıda önceki
  // adımdan akan miktarla sınırlandığı için, hiç akış yoksa (toplamGirilen<=0) doğal olarak reddedilir.
  const hicAkisYokMu = bedenDurumu.every((bd) => bd.toplam === 0);
  if (hicAkisYokMu) {
    showToast("Önceki prosesten henüz teslim alınmış (biten) bir ürün yok — iş dağıtılamaz");
    return;
  }

  const toplamAdet = siparis.bedenMiktarlari.reduce((s, bm) => s + bm.miktar, 0);
  let nextCariler = cariler;
  let araMesaj = "";

  // PARÇA BARKODU. Bir üretim ilerledikçe bölünebiliyor (32 çift → 12 + 20, iki ayrı kalfaya).
  // Her parça kendi barkodunu alıyor ve kod ANA KODDAN türüyor: "1001-1", "1001-2". Elindeki
  // etikete bakan biri hangi üretimin parçası olduğunu okuyabiliyor.
  //
  // Kod ATAMAYA YAZILIP SAKLANIYOR, sırasından türetilmiyor: bir atama silinirse sıradaki
  // parçanın kodu kayar ve basılmış etiket başka bir işi gösterirdi. (Varyant barkodlarında da
  // aynı karar verildi, sebep aynı.)
  // BÖLÜNME YOKSA KOD DEĞİŞMEZ.
  //
  // Önce her iş verme yeni bir kod alıyordu; bölünme olmasa bile Kesim "1000-1", Saya "1000-2"
  // oluyordu. Kullanıcı haklı olarak sordu: "mantık ne burada?" Numara MALI tanımalı, prosesi
  // değil — 32 çift bölünmeden ilerliyorsa Kesim'de de Saya'da da aynı bohça, aynı etiket.
  //
  // Kural: bu atama adımın KALANININ TAMAMINI alıyorsa ve adımda başka atama yoksa, bölünme
  // yok demektir → kod üretimin kendi kodudur. Aksi halde parça kodu doğar: "1000-1", "1000-2".
  // Parça numarası üretim boyunca ARTAR ve yeniden kullanılmaz (bkz. parcaBarkoduUret).
  const anaKod = siparis.takipKodu || siparis.siparisNo;
  const adimKalani = adimBedenDurumu(
    { ...calismaProsesIlerleme[gercekAdimIndex], atamalar: mevcutAtamalar },
    siparis.bedenMiktarlari, mevcutBedenler, calismaProsesIlerleme
  ).reduce((t, x) => t + (x.kalan || 0), 0);
  // ANA KOD BİR KEZ BÖLÜNDÜKTEN SONRA BİR DAHA VERİLMEZ. Üretim kartından yapılan atamalarda da
  // geçerli: bölünmüş bir üretimde yeni bir atama ana kodu alsaydı, iki parça yeniden tek işmiş
  // gibi görünürdü (bildirilen hata: 64 + 40 bölündü, sonraki proseste 104 olarak geldi).
  const bolunmeVar = mevcutAtamalar.length > 0
    || toplamGirilen < adimKalani - 0.001
    || uretimBolunmusMu(siparis);
  const uretimdekiKodlar = (calismaProsesIlerleme || [])
    .flatMap((p) => (p.atamalar || []).map((a) => a.barkod))
    .filter(Boolean);
  const yeniAtama = {
    id: uid("atama"), personelId, bedenMiktarlari, miktar: toplamGirilen, verildiMi: true, verilmeTarihi: new Date().toISOString(),
    // GERÇEKTE VERİLEN HAMMADDE (kullanıcı, 6 Eylül): reçete 300 desi diyor ama deri bölünmediği
    // için kesiciye 390 desilik kanat veriliyor. Artan ancak bu fark bilinirse hesaplanabilir.
    // Reçete kadar verildiyse alan yine yazılıyor — "girilmedi" ile "reçete kadar" ayrımı
    // sonradan yapılamaz ve teslim ekranı hangisi olduğunu bilmek zorunda.
    verilenHammaddeler: verilenHammaddeler || null,
    // Devralınan kod her şeyin önünde: parça hangi koda sahipse onunla devam eder.
    barkod: parcaBarkod || (bolunmeVar ? parcaBarkoduUret(anaKod, uretimdekiKodlar) : anaKod),
    tamamlandiMi: false, tamamlanmaTarihi: null,
  };
  let nextProsesIlerleme = calismaProsesIlerleme.map((p, i) => {
    if (i !== gercekAdimIndex) return p;
    const yeniAtamalar = [...mevcutAtamalar, yeniAtama];
    const yeniBedenDurumu = adimBedenDurumu({ ...p, atamalar: yeniAtamalar }, siparis.bedenMiktarlari, mevcutBedenler, calismaProsesIlerleme);
    const hepsiDagitildi = yeniBedenDurumu.every((x) => x.kalan === 0);
    return { ...p, atamalar: yeniAtamalar, verildiMi: hepsiDagitildi };
  });

  let nextStok = stok;

  // Ara prosesin hammaddesi REZERVASYONDAN da düşer (v1.477.0 — normal proses gibi): teslimdeki
  // `rezervasyonDusulecek` ile aynı biçim, aşağıda aynı sırayla (önce stok, sonra alış rezervasyonu).
  const araRezervasyonDusulecek = [];
  const araMesajlari = [];
  const araTahakkuklar = [];   // atölye içi bölüm tahakkukları (v1.585.0)
  tamamlanacakAralar.forEach((oncekiAdim) => {
    // Ara prosesin ücreti, önce BU ÜRÜNE ÖZEL bir geçersiz kılma (override) var mı diye bakılır;
    // yoksa Tanımlar'da o ara proses için tanımlanmış GENEL/varsayılan ücret kullanılır.
    const araTanim = (tanimlar.araProsesler || []).find((ap) => ap.id === oncekiAdim.araProsesId)
      || (tanimlar.araProsesler || []).find((ap) => ap.cariId === oncekiAdim.araProsesCariId && ap.ad === oncekiAdim.proses);
    const ozelUcret = araTanim && urun ? (urun.araProsesUcretleri || {})[araTanim.id] : undefined;
    const araUcret = ozelUcret != null ? ozelUcret : (araTanim ? (araTanim.ucret || 0) : 0);
    // Cari de aynı şekilde ürüne özel değiştirilebilir — belirtilmemişse ara prosesin kendi sabit carisi kullanılır.
    const ozelCariId = araTanim && urun ? (urun.araProsesCariOverride || {})[araTanim.id] : undefined;
    const araCariId = ozelCariId || oncekiAdim.araProsesCariId;
    const araTutar = toplamAdet * araUcret;
    const araFisNo = `${siparis.siparisNo}-${oncekiAdim.proses}`;

    // Ara proses de tıpkı asıl bir proses gibi kendi reçetesindeki (aynı proses adına bağlı)
    // hammaddeleri tüketir — tek seferde TÜM sipariş adedi için (ara proses parçalı atama desteklemez).
    const hareketOzetAra = [];
    if (urun && urun.recete) {
      nextStok = nextStok.map((p) => {
        let pDegisti = false;
        let variants = p.variants;
        const yeniHareketler = [];
        urun.recete
          .filter((r) => /* "bu renkte kullanılmaz" (v1.744.102, AÇIK-8): tüketim / ihtiyaç yok */ !r.kullanilmaz && !ambalajKutusuzSatirMi(r, siparis, stok) && r.proses === oncekiAdim.proses && receteSatiriMamulRenginde(r, urun.id, siparis.renk, siparis.renkId) && r.hammaddeUrunId === p.id)
          .forEach((r) => {
            const bm = siparis.bedenMiktarlari.find((x) => x.beden === receteSatiriBedenAdi(r, urun.id, siparis.bedenMiktarlari.map((y) => y.beden), siparis.olcuIdleri));
            const uretilenMiktar = r.mamulBeden === "Tüm Bedenler" ? toplamAdet : (bm ? bm.miktar : 0);
            if (!uretilenMiktar) return;
            const tuketilecek = receteSatirTuketimi(r.miktar, uretilenMiktar);   // sunucunun kuralı (050, v1.744.128): R18 ortak kural, R17 2 hane
            // HATA DÜZELTMESİ: burada doğrudan r.renk kullanılıyordu; siparişte seçilen KUTU RENGİ
            // yok sayılıyor ve üretim hep reçetedeki varsayılan renkten (genellikle "Standart")
            // düşüyordu. Sonuç: doğru renkten kutu satın alınıyor ama yanlış renkten stok çıkıyor —
            // alınan renk hiç azalmıyor, "Standart" ise eksiye düşüyordu.
            const etkinRenk = ambalajRengiUygula(r, siparis, stok);
            variants = variants.map((v) =>
              v.renk === etkinRenk && v.beden === r.beden ? { ...v, miktar: stokYuvarla(v.miktar - tuketilecek) } : v
            );
            pDegisti = true;
            hareketOzetAra.push(`${r.hammaddeAd} -${tuketilecek} ${r.birim}`);
            araRezervasyonDusulecek.push({ hammaddeUrunId: r.hammaddeUrunId, hammaddeAd: r.hammaddeAd, renk: etkinRenk, beden: r.beden, miktar: tuketilecek, birim: r.birim });
            yeniHareketler.push({
              id: uid("hrk"), tarih: new Date().toISOString(),
              renk: etkinRenk, beden: r.beden, miktar: -tuketilecek,
              kaynak: "Üretim", cariId: null, siparisNo: siparis.siparisNo, uretimId: siparis.id, fisNo: satirFisNo(araFisNo), ...satirTuru(araFisNo),
              ...receteTuketimBagi(urun, r, etkinRenk),
            });
          });
        if (!pDegisti) return p;
        return { ...p, variants, hareketler: [...yeniHareketler, ...(p.hareketler || [])].slice(0, HAREKET_GECMIS_SINIRI) };
      });
    }

    // ATÖLYE İÇİ BÖLÜM (v1.585.0): ara proses bir bölüme bağlıysa cariye değil üretim kaydına tahakkuk.
    const araBolum = iscilikBolumu(tanimlar, cariler, araTanim ? araTanim.ad : "", araTanim ? araTanim.cariId : null);   // v1.700: kişi önce
    if (araBolum && araTutar > 0) {
      araTahakkuklar.push(bolumTahakkukKaydi(araBolum, { proses: araTanim.ad, atamaId: null, fisNo: `${araFisNo}-İşçilik`,
        adet: toplamAdet, ucret: araUcret, personelId: araCariId || null, model: siparis.model, renk: siparis.renk }));
      araMesajlari.push(` — "${oncekiAdim.proses}" ara prosesi otomatik tamamlandı (${araBolum.ad} tahakkuku ${araTutar.toLocaleString("tr-TR")} ₺, cariye yazılmadı)`);
    } else if (araCariId && araTutar > 0) {
      nextCariler = nextCariler.map((c) =>
        c.id === araCariId
          ? {
              ...c,
              hareketler: [{
                id: uid("hrk"), tarih: bugunYerel(), zaman: new Date().toISOString(),
                // YÖN (22 Eylül, v1.409.0 — kullanıcı: "işçilik fişleri ters yazılıyor, bizim personele
                // borçlanmamız gerekli"). "Borç" yazılıyordu: personel bize borçlu görünüyor, ödeme de
                // bakiyeyi kapatmak yerine BÜYÜTÜYORDU. İşçilik bir hizmet alımıdır — alış gibi ALACAK.
                // Yön tek kaynaktan (`hareketYonu`), elle yazılmıyor: kural üç kez kurulmuştu, ikisi yanlıştı.
                // İŞLEM TİPİ YAZILIYOR (23 Eylül, v1.433.0 — kullanıcı: "işçilik olan sanki alım yapmışız gibi
                // gösteriyor"). Tip yoktu: cari ekstresi fiş numarasının önekine bakıp karar veriyor
                // (AF- alış, SF- satış…), işçilik hiçbirine uymadığı için ROZETSİZ kalıyor ve ürün alanları
                // olduğu için alış fişi gibi tablolanıyordu. Artık kendi tipiyle geliyor.
                islemTipi: "İşçilik",
                yon: hareketYonu("İşçilik"), tutar: araTutar, odemeSekli: "Nakit", vade: "",
              // Defter Tanımlar ayarından (v1.543.0; varsayılan Genel).
              defter: iscilikDefteri(tanimlar && tanimlar.firmaBilgileri),
                // İŞÇİLİK AYRI FİŞ. Hammadde çıkışı depodan mal çıkarır, işçilik bir kişiye
                // borç doğurur — iki farklı olay. Aynı fiş numarasını paylaştıkları için
                // Fişler ekranında tek satır görünüyor ve "bu fişin tutarı ne" sorusunun net
                // cevabı olmuyordu. Ayrı numara, ayrı satır, ayrı toplam.
                siparisNo: siparis.siparisNo, fisNo: satirFisNo(`${araFisNo}-İşçilik`), ...satirTuru(`${araFisNo}-İşçilik`), uretimId: siparis.id,
                urunAd: siparis.model, renk: siparis.renk,
              // ADET VE BİRİM FİYAT ALAN OLARAK (kullanıcı, 19 Eylül: "üretim işçilikte br fiyat
              // ve adet göstermeli, sonuçta var bu"). Bilgi açıklama metninde vardı ama fiş
              // listesi ALANLARI okuyor; metinden ayrıştırmak kırılgan olurdu, o yüzden
              // miktar/birimFiyat/birim doğrudan yazılıyor.
                miktar: toplamAdet, birimFiyat: araUcret, birim: "adet",
                aciklama: `${oncekiAdim.proses} işçilik ücreti (ara proses) — ${siparis.model} · ${toplamAdet} adet × ${araUcret} ₺`,
              }, ...(c.hareketler || [])],
            }
          : c
      );
      araMesajlari.push(` — "${oncekiAdim.proses}" ara prosesi otomatik tamamlandı (${araTutar.toLocaleString("tr-TR")} ₺)${hareketOzetAra.length ? ` · ${hareketOzetAra.join(", ")}` : ""}`);
    } else if (!araCariId) {
      araMesajlari.push(` — ⚠ "${oncekiAdim.proses}" ara prosesi tamamlandı AMA cariye işlenemedi (cari tanımlı değil)`);
    } else if (!araTanim) {
      araMesajlari.push(` — ⚠ "${oncekiAdim.proses}" ara prosesi tamamlandı AMA cariye işlenemedi (tanımı bulunamadı — Tanımlar'dan kontrol edin)`);
    } else {
      araMesajlari.push(` — "${oncekiAdim.proses}" ara prosesi tamamlandı (ücreti 0 ₺ olduğu için cariye işlem yapılmadı)${hareketOzetAra.length ? ` · ${hareketOzetAra.join(", ")}` : ""}`);
    }
    nextProsesIlerleme = nextProsesIlerleme.map((p) =>
      p === oncekiAdim ? { ...p, tamamlandiMi: true, verildiMi: true, personelId: araCariId, tamamlanmaTarihi: new Date().toISOString() } : p
    );
  });
  araMesaj = araMesajlari.join("");

  let nextSiparislerRez = siparisler;
  let nextStokRez = stokRezervasyonlari;
  if (siparis.rezervasyonSiparisId && araRezervasyonDusulecek.length > 0) {
    araRezervasyonDusulecek.forEach((d) => {
      const stokSonuc = stokRezervasyonTuket(nextStokRez, siparis.rezervasyonSiparisId, d.hammaddeUrunId, d.renk, d.beden, d.miktar, -1);
      nextStokRez = stokSonuc.defter;
      if (stokSonuc.kalanIhtiyac > 0.0001) {
        const sonuc = rezervasyonTuket(nextSiparislerRez, siparis.rezervasyonSiparisId, d.hammaddeUrunId, d.renk, d.beden, stokSonuc.kalanIhtiyac, -1);
        nextSiparislerRez = sonuc.yeniSiparisler;
      }
    });
  }

  const nextUretim = uretim.map((o) => (o.id === uretimId
    ? { ...o, prosesIlerleme: nextProsesIlerleme, ...(araTahakkuklar.length ? { bolumTahakkuklari: [...(o.bolumTahakkuklari || []), ...araTahakkuklar] } : {}) }
    : o));
  // KİMİN YAPTIĞI (v1.645.9, 048): yeni stok hareketleri (üretim çıkışı/girişi) ve cari hareketleri (işçilik) etkin
  // kullanıcıyla damgalanır — durum ve yazma AYNI damgalı veriyi alır. Anasayfa › Son işlemler "—" gösteriyordu.
  { const ad = damgaKullaniciAdi(); const simdi = new Date().toISOString();
    nextStok = yeniHareketleriDamgala(stok, nextStok, ad, simdi);
    nextCariler = yeniHareketleriDamgala(cariler, nextCariler, ad, simdi); }
  // GÜNCEL LİSTEYE FARK OLARAK (v1.713.1, 020 rezervasyonFarkiniUygula): kapanış listesi bayatsa (az önce silinen
  // üretimin satırları) bütün listeyi yazmak o satırları buluta geri getiriyordu.
  // `istek` (sunucu yolu): tablo yazması bekleyen deftere alındıktan sonra rezervasyon defteri girdisi silinir (Z3).
  // 1.744.247: defter girdisi yazma sunucuya ULAŞINCA silinir (079 ile aynı).
  const stokRezervasyonuYaz = (istek) => {
    if (nextStokRez === stokRezervasyonlari) { if (istek) rezTuketimOnarimSil(istek); return; }
    const fark = rezTuketimFarki(stokRezervasyonlari, nextStokRez);   // 1.744.247: girdi yalnız yazma ETKİLİYSE silinir (078 `rezYazmasiEtkiliMi`)
    setStokRezervasyonlari((onceki) => {
      const guncel = rezervasyonFarkiniUygula(onceki, stokRezervasyonlari, nextStokRez);
      if (guncel !== onceki) yazimiIzle(tabloYaz("stokrez:data", "stok_rezervasyonlari", guncel), "Stok rezervasyonları", guncel)
        .then(async (s) => { if (istek && s && s.ok !== false && await rezYazmasiEtkiliMi(fark)) rezTuketimOnarimSil(istek); });
      else if (istek) rezYazmasiEtkiliMi(fark).then((e) => { if (e) rezTuketimOnarimSil(istek); });
      return guncel;
    });
  };
  const personelAdi = ((cariler || []).find((c) => c.id === personelId) || {}).unvan || "personel";
  const bedenOzet = Object.entries(bedenMiktarlari).map(([b, m]) => `${b}:${m}`).join(", ");
  const mesaj = `${toplamGirilen} adet (${bedenOzet}) ${personelAdi}'a verildi${araMesaj}`;

  // ---- SUNUCU YOLU: tamamlanan her ara proses kendi fişi; iş verme son fişle aynı işlemde ----
  // Satırı olmayan ara proses (reçetesiz, ücretsiz) fiş doğurmaz; hiçbirinin satırı yoksa iş verme bugünkü yoldan (hareket yok).
  if (sunucuYolu && araProsesOtomatikTamamlanacakMi) {
    const ortak = { siparis, eskiStok: stok, yeniStok: nextStok, eskiCariler: cariler, yeniCariler: nextCariler, eskiUretim: uretim,
      yeniUretim: nextUretim, eskiSiparisler: siparisler, yeniSiparisler: nextSiparislerRez, kullaniciAd: damgaKullaniciAdi() || null };
    const doluAralar = tamamlanacakAralar.map((a) => {
      const ad = `${siparis.siparisNo}-${a.proses}`;
      const yukKur = (altDahil) => uretimTeslimSunucuYuku({ ...ortak, prosesAdi: a.proses, atamaFisAdi: ad, istek: uid("fis"),
        aile: new Set([ad, `${ad}-İşçilik`]), altDahil });
      return { h: yukKur(false), yukKur };
    }).filter((x) => !x.h.bos);
    if (doluAralar.length) {
      // Atama ve sipariş kalemi (alt) yalnız SON fişte.
      const hazirliklar = doluAralar.map((x, i) => (i === doluAralar.length - 1 ? x.yukKur(true) : x.h));
      return araProsesSunucuyaKes({ hazirliklar, siparis, anahtar: verAnahtari, nextUretim, stokRezervasyonuYaz, rezFarki: rezTuketimFarki(stokRezervasyonlari, nextStokRez), mesaj });
    }
  }

  // ESKİ YOL KAPISI (v1.744.155, 079 `eskiYolReceteKapisi`): kendiliğinden tamamlanan ara prosesin reçeteye bağlı tüketimi bulut kipinde eski
  // yoldan asla yazılamaz (Paket R ≥ 17, KR091) — yerelde uygulanmadan, hiçbir şey yazılmadan durulur.
  const _kapi = eskiYolReceteKapisi(stok, nextStok);
  if (_kapi) { sonVerIletisi = `İş verilmedi — ${_kapi}`; showToast(sonVerIletisi); return false; }
  // İşlem ÖNCESİ hâl (v1.744.165): kimlik çıkarma ve çakışmada yerelden geri alma bunu kullanır (set'lerden önce yakalanır).
  const once = { stok, cariler, uretim, siparisler };
  // İşlemin kimlikleri (v1.744.165, 040 `islemKimlikleri`): barkod sonucu (285) yalnız bunlara bağlanır. Set'lerden ÖNCE: yeni hareketler
  // fiş defteri toplamasında yazma sonucu gelene kadar bekletilir (079 `defterBekletmeBaslat`, 170 B9).
  const kimlikler = islemKimlikleri([
    ...(araProsesOtomatikTamamlanacakMi ? [{ tablo: "urunler", eski: once.stok, yeni: nextStok }, { tablo: "cariler", eski: once.cariler, yeni: nextCariler }] : []),
    { tablo: "uretim", eski: once.uretim, yeni: nextUretim },
    ...(nextSiparislerRez !== once.siparisler && setSiparisler ? [{ tablo: "siparisler", eski: once.siparisler, yeni: nextSiparislerRez }] : []),
  ]);
  const hareketKimlikleri = islemHareketKimlikleri(kimlikler);
  defterBekletmeBaslat(hareketKimlikleri);
  setStok(nextStok);
  setCariler(nextCariler);
  setUretim(nextUretim);
  // Stok + cari (ara proses kendiliğinden tamamlanıyorsa), sipariş (değiştiyse) ve üretim TEK ZARFTA (v1.728.0).
  const verYazmalari = [];
  if (araProsesOtomatikTamamlanacakMi) {
    verYazmalari.push({ anahtar: "stok:items", tablo: "urunler", kayitlar: nextStok, etiket: "Stok kartları" });
    verYazmalari.push({ anahtar: "cari:data", tablo: "cariler", kayitlar: nextCariler, etiket: "Cari kartları" });
  }
  stokRezervasyonuYaz();
  if (nextSiparislerRez !== siparisler && setSiparisler) {
    setSiparisler(nextSiparislerRez);
    verYazmalari.push({ anahtar: "siparis:data", tablo: "siparisler", kayitlar: nextSiparislerRez, etiket: "Siparişler" });
  }
  verYazmalari.push({ anahtar: "uretim:siparisler", tablo: "uretim", kayitlar: nextUretim, etiket: "Üretim" });
  // "VERİLDİ" İLETİSİ YAZMA SONUCUNA GÖRE (v1.744.41, inceleme 25): ileti yazmadan ÖNCE gösteriliyordu. İki cihaz aynı işi verince
  // ikincinin üretim satırı sürüm çakışmasıyla reddedilir (040: atama gönderilmez, bellek geri alınır) — o cihaz yine "verildi" görüyordu.
  // Artık: yazma tuttuysa "verildi"; tutmadıysa olan söylenir (çakışmada ayrıca turuncu şerit çıkar).
  // ÜÇ DURUM (v1.744.155, 079 `eskiYolYazmaSonucu` — kullanıcı: "Kesin ret ile bekleyen işlemi ayır"): YAZMA_BEKLIYOR yalnız yazılamayan her
  // tablo bekleyen defterde ve inceleme işaretsizse (kendiliğinden gidecek); sürüm çakışması / kalıcı ret / deftere girmeyen hata → false.
  _sonIslemKimlikleri.set(uretimId, kimlikler);
  return birlikteYaz(verYazmalari).then((r) => {
    const sonuc = eskiYolYazmaSonucu(r, verYazmalari);
    defterBekletmeBitir(hareketKimlikleri, !(sonuc && sonuc.kesin && sonuc.cakisma));
    if (sonuc === true) { showToast(mesaj); return true; }
    // GERÇEK ÇAKIŞMA → İŞ VERME YERELDEN GERİ ALINIR (v1.744.165, 079 `islemiYereldenGeriAl`): gizli fark başka bir yazmaya binmesin; ekran
    // "verilmedi" derken iş verilmiş görünmesin.
    if (sonuc && sonuc.kesin && sonuc.cakisma) {
      islemiYereldenGeriAl([
        { tablo: "urunler", set: setStok, eski: once.stok, yeni: nextStok }, { tablo: "cariler", set: setCariler, eski: once.cariler, yeni: nextCariler },
        { tablo: "uretim", set: setUretim, eski: once.uretim, yeni: nextUretim },
        ...(nextSiparislerRez !== once.siparisler && setSiparisler ? [{ tablo: "siparisler", set: setSiparisler, eski: once.siparisler, yeni: nextSiparislerRez }] : []),
      ]);
    }
    if (sonuc === YAZMA_BEKLIYOR) {
      sonVerIletisi = `${CIHAZDA_BEKLIYOR}. İş bu cihazda verildi, buluta henüz gitmedi; bağlantı gelince kendiliğinden gönderilecek.`;
      showToast(sonVerIletisi);
      return YAZMA_BEKLIYOR;
    }
    sonVerIletisi = sonuc.cakisma
      ? `İş VERİLEMEDİ — bu işin ${KAYIT_TABLO_ADI[sonuc.tablo] || "kayıtlarından biri"} az önce başka bir cihazda değişti (iş oradan verilmiş olabilir). Kaydınız gönderilmedi ve bu cihazda geri alındı; güncel durum birkaç saniye içinde ekrana gelir (gelmezse sayfayı yenileyin).`
      : sonuc.kismi
      ? `İş eksik kaydedildi — sunucu bir satırı reddetti (${String(sonuc.hata || "bilinmeyen hata").slice(0, 160)}); o satır inceleme bekliyor (üstteki şerit), kendiliğinden tamamlanmayacak.`
      : `İş VERİLEMEDİ — sunucu reddetti (${String(sonuc.hata || "bilinmeyen hata").slice(0, 160)}). Kayıt kendiliğinden gönderilmeyecek; sayfayı yenileyip kontrol edin.`;
    showToast(sonVerIletisi);
    return false;
  }, (e) => { defterBekletmeBitir(hareketKimlikleri, true); throw e; });
}, [uretim, stok, cariler, tanimlar, siparisler, stokRezervasyonlari, showToast, araProsesSunucuyaKes]);

  // KURAL TESPİTİ (v1.744.128): iş verirken kendiliğinden tamamlanan ara prosesin reçete tüketimi de sunucuda denetlenir — hesaptan önce
  // sunucunun tüketim kuralı sorulur (050 `receteTuketimKesin`). Okunamazsa iş VERİLMEZ (hiçbir şey yazılmaz), neden bildirilir.
  // DÖNÜŞ (v1.744.141): yalnız `true` = iş verildi ve kaydedildi. `ISLEM_SURUYOR` = aynı iş zaten veriliyor (bu çağrı hiçbir şey yapmadı).
  // `YAZMA_BEKLIYOR` (v1.744.148) = yerelde verildi, buluta yazılamadı, bekleyen defterde (kaydedildi sayılmaz). Başka her değer = verilmedi;
  // neden `sonVerIletisi`nde (son bildirim). Barkod ekranı "alındı"yı yalnız `true`da yazar.
  return useCallback(async (uretimId, prosesAdi, ...kalan) => {
    const kilit = `${uretimId}|${prosesAdi}`;
    if (verKilidiRef.current.has(kilit)) { showToast("Bu iş zaten veriliyor — yanıt bekleniyor"); return ISLEM_SURUYOR; }
    verKilidiRef.current.add(kilit);
    sonVerIletisi = "";
    try {
      try { await receteTuketimKuraliniTazele(); }
      catch (e) { showToast(`İş verilemedi — hiçbir değişiklik yapılmadı (${String((e && e.message) || e).slice(0, 160)})`); return false; }
      return await uretimProsesVer(uretimId, prosesAdi, ...kalan);
    } finally {
      verKilidiRef.current.delete(kilit);
    }
  }, [uretimProsesVer, showToast]);
}
