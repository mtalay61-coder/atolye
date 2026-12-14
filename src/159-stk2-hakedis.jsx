// ─────────────── A4-2E — Hakediş taslağı ve ücretlendirme sınıfı ekranları (YALNIZ YEREL DAL; 232) ───────────────
// Kullanıcı (14 Aralık, 4. tur): "Önce gerekli sınırlı sunucu okuma/doğrulama eklerini ve ilgili sınamaları tamamla. Sonra 232 kapsamındaki
// ekranları yalnız yerelde uygula. Hakediş hazırlama, sınıf yönetimi ve ücret görme yetkileri birbirini kendiliğinden vermesin." Aynı mesajda:
//   "Doğrulama ekranı teslim anındaki sınıfı ve bölüm–proses bağlarını göstersin. Güncel bilgiler ayrı, yalnız bilgi amaçlı gösterilsin."
//   "Maaşlı doğrulamada bölüm normalde teslim anındaki iş bağlamından seçilsin. O bağlam eksik veya yanlışsa kayıt çıkmazda kalmasın: yalnız
//    sınıf yönetimi yetkisiyle, zorunlu gerekçe ve ayrı düzeltme iziyle farklı bölüm seçilebilsin. Eski anlık kayıt değiştirilmesin."
//   "Taslak ve sınıf yönetimi için ayrı belirsiz işlem anahtarları kullanılabilir. Gerçek iki sekmeyle aynı anda yazma sınansın; biri diğerinin
//    kaydını ezmesin." · "Taslak hiçbir cari veya mali fiş oluşturmasın."
//
// İKİ BİLEŞEN, İKİ AYRI SEKME (158):
//   Stk2HakedisSiniflar  (S1–S3) çalışan sınıfları, bölüm–proses bağları (çoklu), doğrulama bekleyen kayıtlar. Sekme: hakedis.sinif_yonet +
//                        Üretim / Cari görüntüleme. Tutar / ücret GÖRMEZ (uçlar zaten döndürmez).
//   Stk2HakedisTaslak    (T1–T4) adaylar, kısmi pay (önizleme + ekle), taslak ayrıntısı (çıkar / gözden geçirdim), iptal. Sekme: hakedis.hazirla +
//                        ucret.gor + Üretim / Cari görüntüleme. Sınıf tanımlayamaz / doğrulayamaz.
// Sekme kapıları yalnız gösterimdir; her kural sunucuda (M4-2-hakedis-taslak.sql) ayrıca denetlenir. Biri diğerini AÇMAZ (sunucu H-P1).
//
// SUNUCU TEK KAYNAK (232 §1.4): uygunluk, neden, tutar, son parça, sınırlama, kalan — hepsi uçlardan okunur; ekran hesaplamaz, yuvarlamaz.
// "Kalanın tamamı" yalnız alana sunucunun bekleyen değerini yazar (ağ isteği yok). Önizleme yazmaz; kayıt anında sunucu kilit altında yeniden
// hesaplar. Kuruş yüzünden 0,00 çıkan pay "kuruş kalanı"dır, "ücretsiz" DEĞİL (232 §1.3; sifir_tutar_nedeni).
//
// BELİRSİZ İŞLEM (232 §3 B; 230 E1 kalıbı, AYRI iki anahtar): her yazmanın istek kimliği ve gövdesi göndermeden ÖNCE tarayıcıya yazılır.
// Yanıt gelmezse o grubun BÜTÜN yazma düğmeleri kilitlenir; tek çıkış "Sonucu doğrula". Taslakta önce istek defteri okunur
// (stk2_hakedis_istek_sonuc), işlenmemişse AYNI istek + AYNI gövde yeniden gönderilir; sınıf uçlarında doğrudan aynı istek + gövde (sunucu istek
// defteri ilk sonucu döndürür ya da bir kez yazar). Yeni kimlikle yeniden deneme YOK. Kodlu ret kaydı temizler (sunucu yazmadı); kodsuz hata
// temizlemez. M2426 (aynı kimlik, farklı içerik) kaydı SİLMEZ — gösterir (sessiz silme yok).
// İKİ SEKME: kaydı almak (oku → başka kayıt yoksa yaz) tarayıcının Web Locks kilidi altında ve kaydın ASIL yeri IndexedDB'dedir; localStorage
// yalnız ekranın eşzamanlı okuduğu yansıdır. NEDEN (ekran sınaması H2E-K4, 14 Aralık): Chromium'da localStorage sekmeler (ayrı süreçler)
// arasında eşzamansız eşitlenir — kilit sırayı verse de B, A'nın az önce yazdığını göremeyebilir. Ölçüm (test/model2/cikti/a4h-iki-sekme-
// depo-deneyi.txt): kilit + localStorage 200 eşzamanlı denemenin 16'sında iki sekme de "boş" gördü ve ikisi de gönderdi (sunucuda iki taslak,
// bir sekmenin belirsiz kaydı ötekininkini ezdi); kilit + IndexedDB 200'de 0. IndexedDB işlemi tamamlanmadan kilit bırakılmaz.
// Kilit ya da IndexedDB yoksa (eski tarayıcı / özel kip) eski yol: yalnız localStorage oku-yaz (en kötü durumda sunucu istek defteri ve sürüm
// koruması aynı işlemin çift yazılmasını yine engeller; iki AYRI işlemin aynı anda gönderilmesini engellemez). Normal kullanımda uygulama
// zaten tek sekmede çalışır (099 sekme kapısı, H2E-K1); bu koruma kapının ötesindeki ikinci savunmadır.
// Başka sekmenin kaydı varsa bu sekme GÖNDERMEZ ve kayda kilitlenir; kayıt yalnız kendi kimliğiyle silinir.
// Aynı taslağa iki sekmeden yazma ayrıca sunucuda sürümle korunur (M2434 — bayat ekran; biri diğerinin satırını ezemez).
//
// ÇEVRİMDIŞI (v1.557 kilidi gevşetilmez): bağlantı yokken hiçbir yazma / doğrulama gönderilmez, kimlik üretilmez, belirsiz kayıt değişmez.
//
// KAPSAM DIŞI (232 + kullanıcı): onay / kesinleştirme / cari (3. dilim), toplu doğrulama, doğrulanmış kaydın düzeltilmesi (yol henüz yok),
// 51 ücret adayının taşınması. Bu ekranlar hiçbir cari ya da mali fiş yazmaz (çağırdığı uçlar yalnız stk2_hakedis* / sınıf tablolarına yazar).

// IndexedDB yardımcıları (yalnız belirsiz kayıt deposu için): tek veritabanı, tek tablo; anahtar = depo anahtarı. Hata → çağıran eski yola düşer.
const STK2_HK_IDB = "stk2-hakedis-belirsiz";
function stk2HkIdbAc() {
  return new Promise((ok, red) => {
    const idb = typeof window !== "undefined" ? window.indexedDB : null;
    if (!idb) { red(new Error("indexedDB yok")); return; }
    const r = idb.open(STK2_HK_IDB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("kayit")) r.result.createObjectStore("kayit"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => red(r.error || new Error("indexedDB açılamadı")); r.onblocked = () => red(new Error("indexedDB engellendi"));
  });
}
// Bir işlem: tamamlanınca (oncomplete) sonuç döner — kilit bundan SONRA bırakılır, öteki sekme bu yazmayı mutlaka görür.
async function stk2HkIdb(kip, f) {
  const db = await stk2HkIdbAc();
  try {
    return await new Promise((ok, red) => {
      const tx = db.transaction("kayit", kip); const q = f(tx.objectStore("kayit")); let v;
      if (q) q.onsuccess = () => { v = q.result; };
      tx.oncomplete = () => ok(v); tx.onerror = () => red(tx.error); tx.onabort = () => red(tx.error || new Error("indexedDB işlemi durdu"));
    });
  } finally { db.close(); }
}
const stk2HkGecerli = (x) => (x && x.istek && x.govde && x.rpc ? x : null);

function stk2HkDepo(taban, olay) {
  // SAHİPLİ ANAHTAR (158-stk2-sahip): her işlemde yeniden hesaplanır — firma + bulut kullanıcısı. Bir işlem (al / bırak / eşitle)
  // başında bir kez alınır; işlem boyunca aynı kova kullanılır. Yansı, IndexedDB anahtarı ve tarayıcı kilidinin adı aynı anahtardır.
  const A = () => stk2SahipliAnahtar(taban);
  // Yansı (localStorage): ekranın eşzamanlı okuduğu kopya; olay ve "storage" ile bileşen yenilenir.
  const oku = (anahtar = A()) => { try { return stk2HkGecerli(JSON.parse(localStorage.getItem(anahtar) || "null")); } catch (e) { return null; } };
  const yaz = (x, anahtar = A()) => {
    try { if (x) localStorage.setItem(anahtar, JSON.stringify(x)); else localStorage.removeItem(anahtar); } catch (e) { /* depo yoksa bellek */ }
    try { window.dispatchEvent(new Event(olay)); } catch (e) { /* olay yoksa bileşen kendi durumunu tutar */ }
  };
  const kilitVar = () => typeof navigator !== "undefined" && navigator.locks && navigator.locks.request;
  // Kilit içinde: asıl kayıt IndexedDB'den okunur; varsa yansı ona eşitlenir.
  const asil = async (anahtar = A()) => stk2HkGecerli(await stk2HkIdb("readonly", (s) => s.get(anahtar)));
  const alKilitsiz = (kayit, anahtar = A()) => { const v = oku(anahtar); if (v && v.istek !== kayit.istek) { yaz(v, anahtar); return v; } yaz(kayit, anahtar); return null; };
  const al = async (kayit) => {
    const anahtar = A();
    if (kilitVar()) {
      try {
        return await navigator.locks.request(anahtar, async () => {
          const v = await asil(anahtar);
          if (v && v.istek !== kayit.istek) { yaz(v, anahtar); return v; }
          await stk2HkIdb("readwrite", (s) => s.put(kayit, anahtar));   // tamamlanmadan kilit bırakılmaz
          yaz(kayit, anahtar); return null;
        });
      } catch (e) { /* kilit / IndexedDB hatası: eski yola düş */ }
    }
    return alKilitsiz(kayit, anahtar);
  };
  const birak = async (istek) => {
    const anahtar = A();
    if (kilitVar()) {
      try {
        return await navigator.locks.request(anahtar, async () => {
          const v = await asil(anahtar);
          if (v && v.istek !== istek) { yaz(v, anahtar); return; }      // başka işlemin kaydı: dokunma, yansıyı eşitle
          await stk2HkIdb("readwrite", (s) => s.delete(anahtar));
          const y = oku(anahtar); if (!y || y.istek === istek) yaz(null, anahtar);
        });
      } catch (e) { /* eski yola düş */ }
    }
    const v = oku(anahtar); if (v && v.istek !== istek) return; yaz(null, anahtar);
  };
  // Açılışta yansıyı asıl kayda eşitle (başka sekmenin yazdığı, yansıya henüz düşmemiş kayıt da görünsün). Yalnız KENDİ kovası.
  const esitle = async () => { const anahtar = A(); try { const v = await asil(anahtar); const y = oku(anahtar); if ((v && v.istek) !== (y && y.istek)) yaz(v, anahtar); } catch (e) { /* IndexedDB yok: yansı tek kaynak */ } };
  return { taban, anahtar: A, olay, oku, yaz, al, birak, esitle };
}
const STK2_HK_TASLAK = stk2HkDepo("stk2:hakedis-taslak-belirsiz", "stk2-hakedis-taslak-belirsiz");
const STK2_HK_SINIF = stk2HkDepo("stk2:hakedis-sinif-belirsiz", "stk2-hakedis-sinif-belirsiz");

function useStk2HkBelirsiz(depo) {
  const [b, setB] = useState(() => depo.oku());
  useEffect(() => {
    const f = () => setB(depo.oku());
    window.addEventListener(depo.olay, f); window.addEventListener("storage", f);
    depo.esitle();
    return () => { window.removeEventListener(depo.olay, f); window.removeEventListener("storage", f); };
  }, [depo]);
  return b;
}

const stk2HkTl = (x) => (x == null ? "—" : `${Number(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`);
const stk2HkMiktar = (x, birimAd) => (x == null ? "—" : `${stk2Sayi(String(x))} ${birimAd || "(birim doğrulanmamış)"}`);
const stk2HkGun = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join(".") : "—");
const STK2_HK_SINIF_AD = { fason: "Fason", parca_basi: "Parça başı", maasli_bolum: "Maaşlı bölüm" };
const stk2HkTarihStr = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const STK2_HK_BELIRSIZ_NEDEN = new Set(["sinif_dogrulanmamis", "sinif_tanimsiz", "celiski_fason_rol", "celiski_bolum_proses", "bolum_proses_tanimsiz", "birim_tanimsiz"]);

// Kodlu ret → ekran metni (232 §8). Sunucu metni her zaman aynen eklenir.
function stk2HkRetMetni(r) {
  const m = r.metin || "";
  switch (r.kod) {
    case "42501": return `Kaydedilmedi — bu işlem için yetkiniz yok.\n${m}`;
    case "M2434": return `Kaydedilmedi — siz bakarken değişti (başka kullanıcı / sekme önce yazdı). Liste ve taslak sunucudan yeniden okundu; hiçbir şey kendiliğinden yeniden gönderilmedi.\n${m}`;
    case "M2424": return `Kaydedilmedi — gerekçe zorunlu.\n${m}`;
    case "M2431": return `Kaydedilmedi — kaydın sınıfı doğrulanmamış / belirsiz ya da maaşlı bölüm işi. Doğrulama sınıf yöneticisinin işidir (Ücretlendirme sınıfları sekmesi).\n${m}`;
    case "M2425": case "M2437": return `Beklenmeyen ret — ekran yolunda olmamalı; denetim gerekir. Hiçbir değişiklik yapılmadı.\n${m}`;
    case "M2439": return `Kaydedilmedi — doğrulanmış kayıt normal yolla değişmez; yanlışsa gerekçeli düzeltme yolu ileride ayrıca tanımlanacak (şu an yok).\n${m}`;
    // A4-3E (onay / red; 234 §6). Bu kodlar dilim 2 uçlarından gelmez.
    case "M2440": return `Onaylanmadı — hakediş zaten onaylanmış / reddedilmiş. Liste yenilendi; ikinci onay denemesi yapılmadı.\n${m}`;
    case "M2441": return `Onaylanmadı — önizleme eskidi (taslak gözden geçirme bekliyor, defter ayarı ya da görülen satırlar değişti). Önizleme yeniden okundu; yeni önizlemeyi kontrol edip yeniden onaylayın. Hiçbir şey kendiliğinden gönderilmedi.\n${m}`;
    case "M2442": return `Onaylanmadı — boş ya da sıfır tutarlı taslak.\n${m}`;
    case "M2443": return `Onaylanmadı — bir işçilik kaydı artık uygun değil; hazırlayan taslağı düzeltmeli.\n${m}`;
    case "M2444": return `Onaylanmadı — çalışanın cari kaydı yok.\n${m}`;
    case "M2448": return `Onaylanmadı — işçilik defteri ayarı eksik ya da geçersiz (Tanımlar › Firma › İşçilik defteri: Genel / Resmi / Muhasebe seçilmeli). Hiçbir kayıt yazılmadı.\n${m}`;
    case "M2445": case "M2446": case "M2447": return `Beklenmeyen ret — ekran yolunda olmamalı; hiçbir şey yazılmadı, denetim gerekir.\n${m}`;
    // A4-4E (düzeltme / talep; 236 §6). Bu kodlar yalnız M4-4 uçlarından gelir.
    case "M2450": return `Kaydedilmedi — belge ya da kaynak bulunamadı, ya da artık bu durumda değil (ör. taslak değil, başka cihaz kesinleştirdi). Liste yenilendi.\n${m}`;
    case "M2451": return `Kaydedilmedi — önizleme eskidi (belge, kalemler, tutar ya da cari bakiyesi siz bakarken değişti). Önizleme yeniden okundu; yeni önizlemeyi kontrol edip yeniden deneyin. Hiçbir şey kendiliğinden gönderilmedi. Kalemler eskidiyse taslağı iptal edip yeniden hazırlayın.\n${m}`;
    case "M2452": return `Kaydedilmedi — kaynak sınırı: kalemin net payı aşılıyor, net payı kalmadı ya da toplam fark sıfır.\n${m}`;
    case "M2453": return `Kaydedilmedi — tür / miktar adımı / fiyat yönü uymuyor ya da aynı satır iki kez seçildi.\n${m}`;
    case "M2454": return `Kaydedilmedi — teslim kesin hakediş payı taşımıyor ya da zaten geri alınmış; düzeltme gerekmiyorsa olağan geri alma (Malzeme hesabı › İşlem geri al) kullanılır.\n${m}`;
    case "M2458": return `Kaydedilmedi — talep: bu teslim için zaten açık talep var, talep gerekmiyor ya da talep açık değil. Liste yenilendi.\n${m}`;
    case "M2459": return `Kaydedilmedi — başka çalışanın satırı (bir belge tek çalışan içindir) ya da çalışanın cari kaydı yok.\n${m}`;
    case "M2455": case "M2456": case "M2457": return `Beklenmeyen ret — ekran yolunda olmamalı; hiçbir şey yazılmadı, denetim gerekir.\n${m}`;
    case "M2433": return `Kaydedilmedi — kayıt bulunamadı ya da bu durumda işlem yapılamaz (ör. taslak zaten gözden geçirilmiş). Liste yenilendi.\n${m}`;
    default: return `Kaydedilmedi — hiçbir değişiklik yapılmadı.\n${m}`;
  }
}

// DOĞRULAMADA KESİN OLMAYAN RET (A4/2 kabul öncesi tur). Sunucu kayıtlı sonucu döndürmeden önce GÜNCEL yetkiyi ve SAHİPLİĞİ denetler
// (M4-mali / M4-2 stk2_a4_istek, stk2_a4h_istek). "Sonucu doğrula"da (aynı istek + aynı gövde) gelen 42501 ya da sahiplik M2426'sı
// "sunucu yazmadı" DEMEK DEĞİLDİR: ilk gönderim işlenmiş olabilir, yalnız bu kullanıcı şu an sonucu göremez. Saklı kayıt KORUNUR (silinirse
// ekran yanlışlıkla "kaydedilmedi" der ve kullanıcı aynı işi yeni kimlikle yeniden yapabilir). Üç ekran ortak kullanır: hakediş (bu dosya),
// ücret önerileri (159-stk2-ucret), ücret tanımı / açık teslimler (159-stk2-ucret-yonetim). İlk gönderimde bu iki ret kesindir (yeni kimlik).
function stk2DogrulamaKesinDegilMi(e) {
  const kod = e && e.kod;
  return kod === "42501" || (kod === "M2426" && /başka bir kullanıcıya ait/.test(String((e && e.message) || e)));
}
function stk2DogrulamaKesinDegilMetni(kod, istek, metin) {
  return (kod === "42501"
    ? `Doğrulanamadı — bu işlemin sonucunu görmek için şu an yetkiniz yok (yetki sonradan değişmiş olabilir). İşlem yapılmış OLABİLİR: saklı kayıt `
      + `(işlem kimliği ${istek}) KORUNUYOR, yeni kimlikle yeniden gönderilmedi. Yetki geri verilince "Sonucu doğrula" yeniden denenebilir.`
    : `Doğrulanamadı — saklı işlem (${istek}) başka bir kullanıcıya ait; sonucunu yalnız o kullanıcı görebilir. Saklı kayıt KORUNUYOR, yeni kimlikle `
      + `yeniden gönderilmedi; o kullanıcı bu cihazda "Sonucu doğrula"yı kullanmalı.`) + `\n${metin || ""}`;
}

async function stk2HkGonder(depo, kayit, dogrulama = false) {
  try {
    const r = await stk2Rpc(kayit.rpc, kayit.govde);
    await depo.birak(kayit.istek);
    return { durum: "ok", sonuc: r };
  } catch (e) {
    if (stk2SonucBelirsizMi(e)) return { durum: "belirsiz" };
    if (dogrulama && stk2DogrulamaKesinDegilMi(e)) return { durum: "dogrulanamadi", kod: e.kod, metin: String(e.message || e) };   // kayıt KORUNUR
    if (e && e.kod === "M2426") return { durum: "bozuk", kod: e.kod, metin: String(e.message || e) };   // kayıt KORUNUR
    await depo.birak(kayit.istek);
    return { durum: "ret", kod: e && e.kod, metin: String((e && e.message) || e) };
  }
}

// Bir yazma grubunun (taslak ya da sınıf) ortak durumu. `sonra(r, kayit)` kesin sonuçtan sonra listeleri yeniden okur.
function useStk2HkYazma(depo, sonra, sonucOku) {
  const belirsiz = useStk2HkBelirsiz(depo);
  const [cevrimici, setCevrimici] = useStk2Cevrimici();
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [ileti, setIleti] = useState(null);
  const kilitli = !!belirsiz || gonderiliyor || !cevrimici;
  const isle = async (r, kayit) => {
    if (r.durum === "belirsiz") {
      setIleti({ tur: "belirsiz", metin: `Sonuç belirsiz: sunucu yanıtı gelmedi, işlem yapılmış OLABİLİR. Yeniden göndermeyin — "Sonucu doğrula" aynı işlem kimliğini (${kayit.istek}) ve aynı içeriği kullanır.` });
      return r;
    }
    if (r.durum === "dogrulanamadi") {
      setIleti({ tur: "ret", metin: stk2DogrulamaKesinDegilMetni(r.kod, kayit.istek, r.metin), kod: r.kod });
      return r;
    }
    if (r.durum === "bozuk") {
      setIleti({ tur: "ret", metin: `Saklı işlem (${kayit.istek}) sunucudaki kayıtla aynı içeriği taşımıyor [M2426]. Kayıt SİLİNMEDİ; yöneticiye bildirin.\n${r.metin}` });
      return r;
    }
    if (r.durum === "ok") setIleti({ tur: "ok", metin: `${kayit.ok} (işlem kimliği ${kayit.istek}).` });
    else setIleti({ tur: "ret", metin: stk2HkRetMetni(r), kod: r.kod });
    await sonra(r, kayit);
    return r;
  };
  const gonder = async (rpc, p, etiket, okMetni) => {
    if (belirsiz || gonderiliyor) return { durum: "kilitli" };
    if (!stk2CevrimiciMi()) { setCevrimici(false); return { durum: "cevrimdisi" }; }
    const kayit = { rpc, istek: p.istek, govde: JSON.stringify({ p }), etiket, zaman: new Date().toISOString(), ok: okMetni };
    setGonderiliyor(true);
    try {
      const engel = await depo.al(kayit);
      if (engel) {
        setIleti({ tur: "ret", metin: `Gönderilmedi — bu cihazda sonucu belirsiz başka bir işlem var (${engel.etiket || engel.rpc} · işlem kimliği ${engel.istek}). Önce "Sonucu doğrula" ile onu çözün; saklı kayıt değiştirilmedi.` });
        return { durum: "engel" };
      }
      return await isle(await stk2HkGonder(depo, kayit), kayit);
    } finally { setGonderiliyor(false); }
  };
  const coz = async () => {
    const k = depo.oku();
    if (!k || gonderiliyor) return;
    if (!stk2CevrimiciMi()) { setCevrimici(false); return; }
    setGonderiliyor(true);
    try {
      const kk = { ...k, ok: k.ok || "İşlem sonucu doğrulandı" };
      if (sonucOku) {
        // Taslak: önce istek defteri (yazmaz). İşlendiyse ilk sonuç; işlenmemişse AYNI istek + gövde.
        let s;
        try { s = await sonucOku(k.istek); }
        catch (e) {
          if (stk2SonucBelirsizMi(e)) { await isle({ durum: "belirsiz" }, kk); return; }
          setIleti({ tur: "ret", metin: `Sonuç okunamadı — saklı kayıt korunuyor.\n${String(e.message || e)}` });
          return;
        }
        if (s) { await depo.birak(k.istek); await isle({ durum: "ok", sonuc: s.sonuc }, kk); return; }
      }
      await isle(await stk2HkGonder(depo, k, true), kk);
    } finally { setGonderiliyor(false); }
  };
  return { belirsiz, cevrimici, gonderiliyor, kilitli, ileti, setIleti, gonder, coz };
}

function Stk2HkSeritler({ grup, y, ad }) {
  return (
    <>
      {!y.cevrimici && (
        <div data-stk2-hk-cevrimdisi={grup} style={{ ...stk2Kutu, borderColor: "var(--erp-void)", background: "var(--erp-void-tint)" }}>
          Bağlantı yok — {ad} yazmaları ve sonuç doğrulaması gönderilmez.{y.belirsiz ? ` Sonucu belirsiz işlem (${y.belirsiz.istek}) bu cihazda saklı; bağlantı dönünce "Sonucu doğrula" aynı kimlikle gönderir.` : ""}
        </div>
      )}
      {y.belirsiz && (
        <div data-stk2-hk-belirsiz={grup} data-stk2-hk-belirsiz-istek={y.belirsiz.istek} style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)" }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>İşlem sonucu bilinmiyor: {y.belirsiz.etiket} · işlem kimliği {y.belirsiz.istek}</div>
          <div style={{ marginBottom: 8 }}>Bu işlem çözülene kadar {ad} ekranlarında başka yazma yapılamaz. "Sonucu doğrula" aynı işlem kimliğini ve aynı içeriği
            kullanır: sunucu ilk sonucu döndürür ya da bir kez yazar — ikinci kayıt oluşmaz.</div>
          <button type="button" data-stk2={`hk-${grup}-coz`} disabled={y.gonderiliyor || !y.cevrimici} style={stk2Dugme(true, y.gonderiliyor || !y.cevrimici)} onClick={y.coz}>Sonucu doğrula</button>
        </div>
      )}
      <div data-stk2-hk-ileti={grup}><Stk2Ileti ileti={y.ileti} onKapat={() => y.setIleti(null)} /></div>
    </>
  );
}

// Liste okuma: 42501 "yetkiniz yok" (boş liste GÖSTERİLMEZ), kurulu değil, diğer hata.
async function stk2HkListe(rpc, govde) {
  try { const r = await stk2Rpc(rpc, govde); return Array.isArray(r) ? r : (r == null ? [] : r); }
  catch (e) {
    if (e && e.kod === "42501") return { hata: "Yetkiniz yok — sunucu bu listeyi bu kullanıcıya göstermiyor (42501).", yetkisiz: true };
    if (stk2KuruluDegilMi(e)) return { hata: "Hakediş taslağı (dilim 2) bu veritabanında kurulu değil.", kurulu: false };
    return { hata: `Okunamadı: ${String((e && e.message) || e).slice(0, 300)}` };
  }
}
function Stk2HkListeDurum({ liste, bos, ad }) {
  if (liste === null) return <div style={stk2Kutu}>{ad} okunuyor…</div>;
  if (liste && liste.hata) return <div data-stk2-hk-liste-hata={liste.yetkisiz ? "yetkisiz" : liste.kurulu === false ? "kurulu-degil" : "hata"}><Stk2Ileti ileti={{ tur: "ret", metin: liste.hata }} /></div>;
  if (Array.isArray(liste) && liste.length === 0) return <div style={stk2Kutu} data-stk2-hk-bos="1">{bos}</div>;
  return null;
}
function useStk2HkUstalar() {
  const [u, setU] = useState([]);
  useEffect(() => { stk2Oku("stk2_usta_aday_v?select=id,unvan,rol&order=unvan").then(setU).catch(() => setU([])); }, []);
  return u;
}

// ═══════════════════════════ S1–S3 — ÜCRETLENDİRME SINIFLARI ═══════════════════════════
function Stk2HakedisSiniflar({ tanimlar }) {
  const [alt, setAlt] = useState("bekleyen");
  const [yenile, setYenile] = useState(0);
  const y = useStk2HkYazma(STK2_HK_SINIF, async () => setYenile((n) => n + 1));
  const ustalar = useStk2HkUstalar();
  const bolumler = ((tanimlar && tanimlar.bolumler) || []).filter((b) => b && b.id);
  return (
    <div data-stk2-hk="sinif">
      <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)", background: "var(--erp-info-tint)", fontSize: 13 }}>
        Çalışanın ücretlendirme sınıfı ve prosesin bağlı olduğu bölümler TESLİM ANINDA işçilik kaydına sabitlenir; buradaki değişiklik yalnız bundan
        sonraki teslimleri etkiler. Bu ekran tutar / ücret göstermez ve hakediş hazırlamaz (ayrı yetki). Parça başı çalışan, prosesi bir bölüme bağlı olsa da parça başı sayılır.
      </div>
      <Stk2HkSeritler grup="sinif" y={y} ad="sınıf yönetimi" />
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        {[["bekleyen", "Doğrulama bekleyenler"], ["sinif", "Çalışan sınıfları"], ["bag", "Bölüm–proses bağları"]].map(([k, a]) => (
          <button key={k} type="button" data-stk2-hk-alt={k} style={stk2Dugme(alt === k, false)} onClick={() => setAlt(k)}>{a}</button>
        ))}
      </div>
      {alt === "sinif" && <Stk2HkSinifListesi y={y} yenile={yenile} ustalar={ustalar} bolumler={bolumler} />}
      {alt === "bag" && <Stk2HkBagListesi y={y} yenile={yenile} bolumler={bolumler} tanimlar={tanimlar} />}
      {alt === "bekleyen" && <Stk2HkBekleyenler y={y} yenile={yenile} ustalar={ustalar} bolumler={bolumler} />}
    </div>
  );
}

// S1 — çalışan sınıfları (geçmişli).
function Stk2HkSinifListesi({ y, yenile, ustalar, bolumler }) {
  const [gecmis, setGecmis] = useState(false);
  const [liste, setListe] = useState(null);
  const [form, setForm] = useState({ cari_id: "", sinif: "", bolum_id: "", gerekce: "" });
  const [kaldir, setKaldir] = useState(null);   // { id, gerekce }
  useEffect(() => { let i = false; setListe(null); stk2HkListe("stk2_calisan_siniflari", { p_gecmis: gecmis }).then((r) => { if (!i) setListe(r); }); return () => { i = true; }; }, [gecmis, yenile]);
  const dizi = Array.isArray(liste) ? liste : [];
  const mevcut = dizi.find((x) => x.cari_id === form.cari_id && x.gecerli);
  const bolumAd = (id) => ((bolumler.find((b) => b.id === id) || {}).ad);
  const hazir = form.cari_id && form.sinif && (form.sinif !== "maasli_bolum" || form.bolum_id) && (!mevcut || form.gerekce.trim());
  const kaydet = async () => {
    const p = { istek: uid("hks"), cari_id: form.cari_id, sinif: form.sinif };
    if (form.sinif === "maasli_bolum") p.bolum_id = form.bolum_id;
    if (mevcut) p.onceki_id = mevcut.id;   // ekranın gördüğü geçerli sınıf: araya değişiklik girdiyse sunucu M2434 verir
    if (form.gerekce.trim()) p.gerekce = form.gerekce.trim();
    const ad = (ustalar.find((u) => u.id === form.cari_id) || {}).unvan || form.cari_id;
    const r = await y.gonder("stk2_calisan_sinif_tanimla", p, `Sınıf ${mevcut ? "değiştir" : "tanımla"} · ${ad} → ${STK2_HK_SINIF_AD[form.sinif]}`,
      `${ad}: ${STK2_HK_SINIF_AD[form.sinif]}${p.bolum_id ? ` (${bolumAd(p.bolum_id) || p.bolum_id})` : ""} — yalnız bundan sonraki teslimler`);
    if (r && r.durum === "ok") setForm({ cari_id: "", sinif: "", bolum_id: "", gerekce: "" });
  };
  return (
    <div data-stk2-hk-s1="1">
      <div style={stk2Kutu}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>{mevcut ? "Sınıfı değiştir" : "Sınıf tanımla"}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
          <select data-stk2-hk-s1-kisi="1" value={form.cari_id} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setForm({ ...form, cari_id: e.target.value })}>
            <option value="">Çalışan seçin</option>{ustalar.map((u) => <option key={u.id} value={u.id}>{u.unvan}{u.rol ? ` (${u.rol})` : ""}</option>)}
          </select>
          <select data-stk2-hk-s1-sinif="1" value={form.sinif} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setForm({ ...form, sinif: e.target.value, bolum_id: "" })}>
            <option value="">Sınıf seçin</option>{Object.entries(STK2_HK_SINIF_AD).map(([k, a]) => <option key={k} value={k}>{a}</option>)}
          </select>
          {form.sinif === "maasli_bolum" && (
            <select data-stk2-hk-s1-bolum="1" value={form.bolum_id} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setForm({ ...form, bolum_id: e.target.value })}>
              <option value="">Bölüm seçin</option>{bolumler.map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
            </select>
          )}
          <input data-stk2-hk-s1-gerekce="1" placeholder={mevcut ? "Gerekçe (zorunlu)" : "Gerekçe (isteğe bağlı)"} value={form.gerekce} disabled={y.kilitli} style={{ ...stk2Girdi, minWidth: 220 }}
            onChange={(e) => setForm({ ...form, gerekce: e.target.value })} />
          <button type="button" data-stk2="hk-s1-kaydet" disabled={y.kilitli || !hazir} style={stk2Dugme(true, y.kilitli || !hazir)} onClick={kaydet}>{mevcut ? "Değiştir" : "Tanımla"}</button>
        </div>
        {mevcut && <div style={{ fontSize: 12, marginTop: 6 }} data-stk2-hk-s1-mevcut={mevcut.id}>Geçerli sınıf: {STK2_HK_SINIF_AD[mevcut.sinif]}{mevcut.bolum_ad ? ` · ${mevcut.bolum_ad}` : ""}. Değişiklik yalnız bundan sonraki teslimleri etkiler; geçmiş teslimlerin sınıfı değişmez.</div>}
      </div>
      <label style={{ fontSize: 13 }}><input type="checkbox" data-stk2-hk-s1-gecmis="1" checked={gecmis} onChange={(e) => setGecmis(e.target.checked)} /> Geçmişi göster</label>
      <Stk2HkListeDurum liste={liste} ad="Sınıflar" bos="Tanımlı sınıf yok." />
      {dizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, marginTop: 6 }}>
          <thead><tr>{["Çalışan", "Sınıf", "Bölüm", "Tanım", "Gerekçe", "Durum", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{dizi.map((s) => (
            <tr key={s.id} data-stk2-hk-s1-satir={s.id} data-stk2-hk-s1-gecerli={s.gecerli ? "1" : "0"} style={{ opacity: s.gecerli ? 1 : 0.6 }}>
              <td style={stk2Hucre}>{stk2UyAd(s.cari_ad, s.cari_id)}</td>
              <td style={stk2Hucre}>{STK2_HK_SINIF_AD[s.sinif] || s.sinif}</td>
              <td style={stk2Hucre}>{s.bolum_id ? (s.bolum_ad || s.bolum_id) : "—"}</td>
              <td style={stk2Hucre}>{stk2UyZaman(s.olusturma)}{s.olusturan_ben ? " · ben" : ""}</td>
              <td style={stk2Hucre}>{s.gerekce || "—"}</td>
              <td style={stk2Hucre}>{s.gecerli ? "geçerli" : `geçersiz ${stk2UyZaman(s.gecersiz_zamani)} — ${s.gecersiz_gerekce || ""}`}</td>
              <td style={stk2Hucre}>{s.gecerli && (kaldir && kaldir.id === s.id ? (
                <span>
                  <input data-stk2-hk-s1-kaldir-gerekce="1" placeholder="Kaldırma gerekçesi" value={kaldir.gerekce} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setKaldir({ ...kaldir, gerekce: e.target.value })} />
                  <button type="button" data-stk2="hk-s1-kaldir-onay" disabled={y.kilitli || !kaldir.gerekce.trim()} style={stk2Dugme(true, y.kilitli || !kaldir.gerekce.trim())}
                    onClick={async () => { const r = await y.gonder("stk2_calisan_sinif_kaldir", { istek: uid("hkk"), sinif_id: s.id, gerekce: kaldir.gerekce.trim() }, `Sınıf kaldır · ${s.cari_ad || s.cari_id}`, `${s.cari_ad || s.cari_id}: sınıf kaldırıldı (yalnız bundan sonraki teslimler)`); if (r && r.durum !== "belirsiz") setKaldir(null); }}>Kaldır</button>
                </span>
              ) : <button type="button" data-stk2="hk-s1-kaldir" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setKaldir({ id: s.id, gerekce: "" })}>Kaldır…</button>)}</td>
            </tr>))}</tbody>
        </table>
      )}
    </div>
  );
}

// S2 — bölüm–proses bağları (ÇOKLU; prosese göre / bölüme göre).
function Stk2HkBagListesi({ y, yenile, bolumler, tanimlar }) {
  const [gecmis, setGecmis] = useState(false);
  const [gorunum, setGorunum] = useState("proses");
  const [liste, setListe] = useState(null);
  const [form, setForm] = useState({ bolum_id: "", adim_turu: "proses", proses_id: "", gerekce: "" });
  const [kaldir, setKaldir] = useState(null);
  useEffect(() => { let i = false; setListe(null); stk2HkListe("stk2_bolum_prosesleri", { p_gecmis: gecmis }).then((r) => { if (!i) setListe(r); }); return () => { i = true; }; }, [gecmis, yenile]);
  const dizi = Array.isArray(liste) ? liste : [];
  const prosesler = ((form.adim_turu === "ara_proses" ? tanimlar && tanimlar.araProsesler : tanimlar && tanimlar.prosesler) || []).filter((p) => p && p.id);
  const hazir = form.bolum_id && form.proses_id;
  const gruplar = {};
  dizi.forEach((b) => { const k = gorunum === "proses" ? `${b.adim_turu}:${b.proses_id}` : b.bolum_id; (gruplar[k] = gruplar[k] || []).push(b); });
  return (
    <div data-stk2-hk-s2="1">
      <div style={stk2Kutu}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Prosesi bölüme bağla</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
          <select data-stk2-hk-s2-bolum="1" value={form.bolum_id} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setForm({ ...form, bolum_id: e.target.value })}>
            <option value="">Bölüm seçin</option>{bolumler.map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
          </select>
          <select data-stk2-hk-s2-tur="1" value={form.adim_turu} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setForm({ ...form, adim_turu: e.target.value, proses_id: "" })}>
            <option value="proses">Proses</option><option value="ara_proses">Ara proses</option>
          </select>
          <select data-stk2-hk-s2-proses="1" value={form.proses_id} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setForm({ ...form, proses_id: e.target.value })}>
            <option value="">Proses seçin</option>{prosesler.map((p) => <option key={p.id} value={p.id}>{p.ad}</option>)}
          </select>
          <input data-stk2-hk-s2-gerekce="1" placeholder="Gerekçe (isteğe bağlı)" value={form.gerekce} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setForm({ ...form, gerekce: e.target.value })} />
          <button type="button" data-stk2="hk-s2-bagla" disabled={y.kilitli || !hazir} style={stk2Dugme(true, y.kilitli || !hazir)}
            onClick={async () => {
              const p = { istek: uid("hkb"), bolum_id: form.bolum_id, adim_turu: form.adim_turu, proses_id: form.proses_id };
              if (form.gerekce.trim()) p.gerekce = form.gerekce.trim();
              const ad = `${(prosesler.find((x) => x.id === form.proses_id) || {}).ad || form.proses_id} → ${(bolumler.find((b) => b.id === form.bolum_id) || {}).ad || form.bolum_id}`;
              const r = await y.gonder("stk2_bolum_proses_bagla", p, `Bağla · ${ad}`, `Bağlandı: ${ad}`);
              if (r && r.durum === "ok") setForm((x) => ({ ...x, proses_id: "", gerekce: "" }));
            }}>Bağla</button>
        </div>
        <div style={{ fontSize: 12, marginTop: 6 }}>Bir proses birden çok bölümde yapılabilir. Bağ, maaşlı bölüm çalışanının teslimini o bölümün işi olarak tanımak için kullanılır;
          parça başı çalışanın sınıfını değiştirmez. Değişiklik = kaldır + bağla (iki ayrı işlem); geçmiş teslimleri değiştirmez.</div>
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13 }}>
        <button type="button" data-stk2-hk-s2-gorunum="proses" style={stk2Dugme(gorunum === "proses", false)} onClick={() => setGorunum("proses")}>Prosese göre</button>
        <button type="button" data-stk2-hk-s2-gorunum="bolum" style={stk2Dugme(gorunum === "bolum", false)} onClick={() => setGorunum("bolum")}>Bölüme göre</button>
        <label><input type="checkbox" data-stk2-hk-s2-gecmis="1" checked={gecmis} onChange={(e) => setGecmis(e.target.checked)} /> Geçmişi göster</label>
      </div>
      <Stk2HkListeDurum liste={liste} ad="Bağlar" bos="Tanımlı bağ yok." />
      {Object.entries(gruplar).map(([k, satirlar]) => (
        <div key={k} style={{ ...stk2Kutu, marginTop: 8 }} data-stk2-hk-s2-grup={k} data-stk2-hk-s2-gecerli-sayi={satirlar.filter((b) => b.gecerli).length}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>{gorunum === "proses" ? `${satirlar[0].adim_turu === "ara_proses" ? "Ara proses" : "Proses"}: ${satirlar[0].proses_ad || satirlar[0].proses_id}` : `Bölüm: ${satirlar[0].bolum_ad || satirlar[0].bolum_id}`}</div>
          {satirlar.map((b) => (
            <div key={b.id} data-stk2-hk-s2-satir={b.id} data-stk2-hk-s2-gecerli={b.gecerli ? "1" : "0"} style={{ fontSize: 13, opacity: b.gecerli ? 1 : 0.6, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span>{gorunum === "proses" ? (b.bolum_ad || b.bolum_id) : (b.proses_ad || b.proses_id)}</span>
              <span style={{ color: "var(--erp-text-2)" }}>{stk2UyZaman(b.olusturma)}{b.olusturan_ben ? " · ben" : ""}{b.gerekce ? ` · ${b.gerekce}` : ""}</span>
              {!b.gecerli && <span>kaldırıldı {stk2UyZaman(b.gecersiz_zamani)} — {b.gecersiz_gerekce}</span>}
              {b.gecerli && (kaldir && kaldir.id === b.id ? (
                <span>
                  <input data-stk2-hk-s2-kaldir-gerekce="1" placeholder="Kaldırma gerekçesi" value={kaldir.gerekce} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setKaldir({ ...kaldir, gerekce: e.target.value })} />
                  <button type="button" data-stk2="hk-s2-kaldir-onay" disabled={y.kilitli || !kaldir.gerekce.trim()} style={stk2Dugme(true, y.kilitli || !kaldir.gerekce.trim())}
                    onClick={async () => { const r = await y.gonder("stk2_bolum_proses_kaldir", { istek: uid("hkbk"), bag_id: b.id, gerekce: kaldir.gerekce.trim() }, `Bağ kaldır · ${b.proses_ad || b.proses_id} / ${b.bolum_ad || b.bolum_id}`, `Bağ kaldırıldı: ${b.proses_ad || b.proses_id} / ${b.bolum_ad || b.bolum_id}`); if (r && r.durum !== "belirsiz") setKaldir(null); }}>Kaldır</button>
                </span>
              ) : <button type="button" data-stk2="hk-s2-kaldir" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setKaldir({ id: b.id, gerekce: "" })}>Kaldır…</button>)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// S3 — doğrulama bekleyenler + tek kayıt ayrıntısı / doğrulama.
function Stk2HkBekleyenler({ y, yenile, ustalar, bolumler }) {
  const [kisi, setKisi] = useState("");
  const [liste, setListe] = useState(null);
  const [secili, setSecili] = useState(null);   // kayit_id
  const [ay, setAy] = useState(null);
  useEffect(() => { let i = false; setListe(null); stk2HkListe("stk2_iscilik_sinif_bekleyenler", { p_personel: kisi || null }).then((r) => { if (!i) setListe(r); }); return () => { i = true; }; }, [kisi, yenile]);
  useEffect(() => {
    if (!secili) { setAy(null); return undefined; }
    let i = false; setAy(null);
    stk2Rpc("stk2_iscilik_sinif_ayrinti", { p_kayit: secili }).then((r) => { if (!i) setAy(r); }, (e) => { if (!i) setAy({ hata: String((e && e.message) || e) }); });
    return () => { i = true; };
  }, [secili, yenile]);
  const dizi = Array.isArray(liste) ? liste : [];
  return (
    <div data-stk2-hk-s3="1">
      <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 8, fontSize: 13 }}>
        <select data-stk2-hk-s3-kisi="1" value={kisi} style={stk2Girdi} onChange={(e) => { setKisi(e.target.value); setSecili(null); }}>
          <option value="">Bütün çalışanlar</option>{ustalar.map((u) => <option key={u.id} value={u.id}>{u.unvan}</option>)}
        </select>
        <span data-stk2-hk-s3-sayi={dizi.length}>{dizi.length} kayıt doğrulama bekliyor</span>
        <span style={{ fontSize: 12, color: "var(--erp-text-2)" }}>Toplu doğrulama yoktur: her kayıt tek tek, gerekçeyle (tahmin yok).</span>
      </div>
      <Stk2HkListeDurum liste={liste} ad="Bekleyen kayıtlar" bos="Doğrulama bekleyen kayıt yok." />
      {dizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
          <thead><tr>{["Teslim", "Çalışan", "Proses", "İş rolü", "Miktar", "Neden (teslim anı)", "Teslimdeki iş bağlamı", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{dizi.map((k) => (
            <tr key={k.kayit_id} data-stk2-hk-s3-satir={k.kayit_id} data-stk2-hk-s3-neden={k.neden}>
              <td style={stk2Hucre}>{stk2UyZaman(k.teslim_zamani)}</td>
              <td style={stk2Hucre}>{stk2UyAd(k.personel_ad, k.personel_id)}</td>
              <td style={stk2Hucre}>{k.adim_turu === "ara_proses" ? "Ara proses" : "Proses"}: {stk2UyAd(k.proses_ad, k.proses_id)}</td>
              <td style={stk2Hucre}>{k.usta_rol || "—"}</td>
              <td style={stk2Hucre}>{stk2Sayi(String(k.adet))} {k.birim_id ? "" : "(birim doğrulanmamış)"}</td>
              <td style={stk2Hucre} data-stk2-hk-s3-neden-metni="1">{k.neden_metni}</td>
              <td style={stk2Hucre} data-stk2-hk-s3-teslim-baglam={(k.teslim_proses_bolumleri || []).join(",")}>
                {!k.ek_var ? "eski kayıt — teslimde kaydedilmemiş" : (k.teslim_proses_bolumleri || []).length ? (k.teslim_proses_bolumleri || []).map((b) => (bolumler.find((x) => x.id === b) || {}).ad || b).join(", ") : "bağlı bölüm yoktu"}
              </td>
              <td style={stk2Hucre}><button type="button" data-stk2="hk-s3-ac" style={stk2Dugme(secili === k.kayit_id, false)} onClick={() => setSecili(k.kayit_id)}>Ayrıntı / doğrula</button></td>
            </tr>))}</tbody>
        </table>
      )}
      {secili && <Stk2HkDogrulaPanel y={y} ay={ay} kayitId={secili} bolumler={bolumler} kapat={() => setSecili(null)} />}
    </div>
  );
}

function Stk2HkDogrulaPanel({ y, ay, kayitId, bolumler, kapat }) {
  const [f, setF] = useState({ sinif: "", bolum_id: "", disi: false, disiGerekce: "", birim_id: "", adim: "", gerekce: "", onay: false });
  const [birimler, setBirimler] = useState((stk2BirimOnbellek && stk2BirimOnbellek.liste) || []);
  useEffect(() => { setF({ sinif: "", bolum_id: "", disi: false, disiGerekce: "", birim_id: "", adim: "", gerekce: "", onay: false }); }, [kayitId]);
  useEffect(() => { stk2BirimleriYukle().then((b) => setBirimler((b && b.liste) || [])); }, []);
  if (!ay) return <div style={stk2Kutu}>Kayıt ayrıntısı okunuyor…</div>;
  if (ay.hata) return <Stk2Ileti ileti={{ tur: "ret", metin: `Ayrıntı okunamadı: ${ay.hata}` }} />;
  const k = ay.kayit || {}, t = ay.teslim, bg = ay.bugun_bilgi || {}, bd = ay.baglam_disi;
  const birimAd = (id) => (birimler.find((b) => b.id === id) || {}).ad || id;
  const bolumAd = (id) => (bolumler.find((b) => b.id === id) || {}).ad || id;
  const baglam = (t && t.proses_bolumleri) || [];
  const baglamIdler = baglam.map((b) => b.id);
  const sinifBos = !t || !t.sinif, birimBos = !t || !t.birim_id;
  const siniflar = k.usta_rol === "fason" ? ["fason"] : ["parca_basi", "maasli_bolum"];
  const maasli = sinifBos && f.sinif === "maasli_bolum";
  const bolumSecenek = f.disi ? bolumler.filter((b) => !baglamIdler.includes(b.id)) : baglam.map((b) => ({ id: b.id, ad: b.ad || b.id }));
  const adimGecerli = !birimBos || (/^\d+([.,]\d{1,6})?$/.test(f.adim.trim()) && Number(f.adim.replace(",", ".")) > 0);
  const hazir = ay.bekleyen && f.gerekce.trim() && (!sinifBos || f.sinif) && (!maasli || (f.bolum_id && (!f.disi || f.disiGerekce.trim())))
    && (!birimBos || (f.birim_id && adimGecerli));
  const gonder = async () => {
    const p = { istek: uid("hkd"), kayit_id: kayitId, gerekce: f.gerekce.trim() };
    if (sinifBos) p.sinif = f.sinif;
    if (maasli) p.bolum_id = f.bolum_id;
    if (maasli && f.disi) { p.baglam_disi_bolum = true; p.baglam_disi_gerekce = f.disiGerekce.trim(); }
    if (birimBos) { p.birim_id = f.birim_id; p.miktar_adim = Number(f.adim.trim().replace(",", ".")); }
    const et = `${k.personel_ad || k.personel_id} · ${k.proses_ad || k.proses_id} · ${stk2Sayi(String(k.adet))}`;
    await y.gonder("stk2_iscilik_sinif_dogrula", p, `Doğrula · ${et}`, `Kayıt ${kayitId} doğrulandı${p.sinif ? ` (${STK2_HK_SINIF_AD[p.sinif]}${p.bolum_id ? ` · ${bolumAd(p.bolum_id)}` : ""}${p.baglam_disi_bolum ? " · bağlam dışı, izli" : ""})` : ""}`);
    setF((x) => ({ ...x, onay: false }));
  };
  return (
    <div data-stk2-hk-panel={kayitId} data-stk2-hk-panel-bekleyen={ay.bekleyen ? "1" : "0"} style={{ ...stk2Kutu, borderColor: "var(--erp-accent)", marginTop: 12 }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Kayıt {kayitId} — {k.personel_ad || k.personel_id} · {k.proses_ad || k.proses_id} · {stk2Sayi(String(k.adet))} · iş rolü {k.usta_rol || "—"}
        <button type="button" onClick={kapat} style={{ marginLeft: 12, border: "none", background: "none", cursor: "pointer", color: "var(--erp-text)" }}>✕</button></div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div data-stk2-hk-teslim-kutu="1" style={{ ...stk2Kutu, flex: "1 1 320px", borderColor: "var(--erp-accent)" }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Teslim anında sabitlenen (doğrulamanın esası)</div>
          {!t ? <div data-stk2-hk-teslim-yok="1">Eski kayıt — teslimde sınıf, iş bağlamı ve birim kaydedilmemiş. İş bağlamı yok sayılır.</div> : (
            <div style={{ fontSize: 13, lineHeight: 1.6 }}>
              <div data-stk2-hk-teslim-sinif={t.sinif || ""}>Sınıf: {t.sinif ? `${STK2_HK_SINIF_AD[t.sinif]}${t.bolum_ad ? ` · ${t.bolum_ad}` : ""} (kaynak: ${t.sinif_kaynak})` : `boş — ${ay.neden_metni || t.belirsiz_neden}`}</div>
              <div data-stk2-hk-teslim-calisan={t.calisan_sinif ? `${t.calisan_sinif.sinif}:${t.calisan_sinif.bolum_id || ""}` : ""}>
                Çalışanın teslim anındaki sınıf kaydı: {t.calisan_sinif ? `${STK2_HK_SINIF_AD[t.calisan_sinif.sinif]}${t.calisan_sinif.bolum_ad ? ` · ${t.calisan_sinif.bolum_ad}` : ""}${t.calisan_sinif.bugun_gecerli ? "" : " (sonradan değişti)"}` : "tanımsızdı"}</div>
              <div data-stk2-hk-teslim-baglam={baglamIdler.join(",")}>Prosesin teslim anındaki bölümleri (iş bağlamı): {baglam.length ? baglam.map((b) => b.ad || b.id).join(", ") : "yok — proses o an hiçbir bölüme bağlı değildi"}</div>
              <div>Birim / adım: {t.birim_id ? `${birimAd(t.birim_id)} · adım ${stk2Sayi(String(t.miktar_adim))}` : "sabitlenmemiş"}</div>
              {t.belirsiz_neden && t.sinif && <div>Teslimdeki belirsizlik (geçmiş): {t.belirsiz_neden}</div>}
              {t.dogrulama_zamani && <div data-stk2-hk-dogrulandi="1">Doğrulandı: {stk2UyZaman(t.dogrulama_zamani)}{t.dogrulayan_ben ? " · ben" : ""} — {t.dogrulama_gerekce}</div>}
            </div>
          )}
          {bd && (
            <div data-stk2-hk-baglam-disi={bd.bolum_id} style={{ marginTop: 6, padding: 6, border: "1px solid var(--erp-wait)", background: "var(--erp-wait-tint)", borderRadius: 4, fontSize: 13 }}>
              Bağlam dışı bölüm düzeltme izi: {bd.bolum_ad || bd.bolum_id} seçildi (teslim bağlamı: {(bd.teslim_proses_bolumleri || []).map(bolumAd).join(", ") || "yok"}) · {stk2UyZaman(bd.zaman)}{bd.yapan_ben ? " · ben" : ""} — {bd.gerekce}</div>
          )}
        </div>
        <div data-stk2-hk-bugun-kutu="1" style={{ ...stk2Kutu, flex: "1 1 280px", borderStyle: "dashed" }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Bugünkü bilgi — YALNIZ BİLGİ</div>
          <div style={{ fontSize: 12, marginBottom: 4 }}>Teslim anındaki değer değildir; kendiliğinden yazılmaz, doğrulamada esas alınmaz.</div>
          <div style={{ fontSize: 13, lineHeight: 1.6 }}>
            <div data-stk2-hk-bugun-sinif={bg.calisan_sinif || ""}>Çalışanın bugünkü sınıfı: {bg.calisan_sinif ? `${STK2_HK_SINIF_AD[bg.calisan_sinif]}${bg.bolum_ad ? ` · ${bg.bolum_ad}` : ""}` : "tanımsız"}</div>
            <div data-stk2-hk-bugun-baglam={(bg.proses_bolumleri || []).map((b) => b.id).join(",")}>Prosesin bugünkü bölümleri: {(bg.proses_bolumleri || []).map((b) => b.ad || b.id).join(", ") || "yok"}</div>
            <div>Ürünün bugünkü birimi / adımı: {bg.birim_id ? `${birimAd(bg.birim_id)} · ${stk2Sayi(String(bg.miktar_adim))}` : "ayar yok"}</div>
          </div>
        </div>
      </div>
      {!ay.bekleyen && <div data-stk2-hk-bekleyen-degil="1" style={{ fontSize: 13 }}>Bu kayıt doğrulama beklemiyor{k.iptal ? " (teslim geri alınmış)" : ""}. Doğrulanmış kayıt normal yolla değişmez; yanlışsa gerekçeli düzeltme yolu ileride ayrıca tanımlanacak (şu an yok).</div>}
      {ay.bekleyen && (
        <div data-stk2-hk-dogrula-form="1" style={{ fontSize: 13 }}>
          <div style={{ fontWeight: 700, margin: "6px 0" }}>Doğrula — yalnız boş alanlar; dolu (teslimde sabit) alanlar kilitli</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            {sinifBos ? (
              <select data-stk2-hk-d-sinif="1" value={f.sinif} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setF({ ...f, sinif: e.target.value, bolum_id: "", disi: false, disiGerekce: "", onay: false })}>
                <option value="">Sınıf seçin</option>{siniflar.map((s) => <option key={s} value={s}>{STK2_HK_SINIF_AD[s]}</option>)}
              </select>
            ) : <span data-stk2-hk-d-sinif-kilitli="1">Sınıf: {STK2_HK_SINIF_AD[t.sinif]} (teslimde sabit)</span>}
            {maasli && (
              <select data-stk2-hk-d-bolum="1" value={f.bolum_id} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setF({ ...f, bolum_id: e.target.value, onay: false })}>
                <option value="">{f.disi ? "Bağlam dışı bölüm seçin" : (baglam.length ? "Teslim bağlamından bölüm seçin" : "Teslim bağlamı boş")}</option>
                {bolumSecenek.map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
              </select>
            )}
            {birimBos ? (
              <>
                <select data-stk2-hk-d-birim="1" value={f.birim_id} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setF({ ...f, birim_id: e.target.value, onay: false })}>
                  <option value="">Birim seçin</option>{birimler.map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
                </select>
                <input data-stk2-hk-d-adim="1" placeholder="Miktar adımı (ör. 1)" value={f.adim} disabled={y.kilitli} style={{ ...stk2Girdi, width: 140 }} onChange={(e) => setF({ ...f, adim: e.target.value, onay: false })} />
              </>
            ) : <span>Birim: {birimAd(t.birim_id)} · adım {stk2Sayi(String(t.miktar_adim))} (teslimde sabit)</span>}
          </div>
          {maasli && (
            <div style={{ marginTop: 6, padding: 6, border: "1px dashed var(--erp-wait)", borderRadius: 4 }}>
              <label><input type="checkbox" data-stk2-hk-d-disi="1" checked={f.disi} disabled={y.kilitli} onChange={(e) => setF({ ...f, disi: e.target.checked, bolum_id: "", disiGerekce: "", onay: false })} />{" "}
                Teslim bağlamı eksik ya da yanlış — bağlam dışından bölüm seç (düzeltme)</label>
              {f.disi && (
                <div style={{ marginTop: 4 }}>
                  <input data-stk2-hk-d-disi-gerekce="1" placeholder="Bağlam dışı gerekçesi (zorunlu, ayrı izde saklanır)" value={f.disiGerekce} disabled={y.kilitli} style={{ ...stk2Girdi, minWidth: 360 }}
                    onChange={(e) => setF({ ...f, disiGerekce: e.target.value, onay: false })} />
                  <div style={{ fontSize: 12, marginTop: 2 }}>Teslim anındaki iş bağlamı kaydı DEĞİŞMEZ; seçim, teslim bağlamının kopyası ve bu gerekçeyle ayrı bir düzeltme izine yazılır.</div>
                </div>
              )}
            </div>
          )}
          <div style={{ marginTop: 6 }}>
            <input data-stk2-hk-d-gerekce="1" placeholder="Doğrulama gerekçesi (zorunlu)" value={f.gerekce} disabled={y.kilitli} style={{ ...stk2Girdi, minWidth: 360 }} onChange={(e) => setF({ ...f, gerekce: e.target.value, onay: false })} />{" "}
            {!f.onay ? <button type="button" data-stk2="hk-d-dogrula" disabled={y.kilitli || !hazir} style={stk2Dugme(false, y.kilitli || !hazir)} onClick={() => setF({ ...f, onay: true })}>Doğrula…</button> : null}
          </div>
          {f.onay && (
            <div data-stk2-hk-d-onay="1" style={{ marginTop: 6, padding: 8, border: "1px solid var(--erp-accent)", borderRadius: 4 }}>
              Doğrulanan kayıt normal yolla değiştirilemez. Yanlış doğrulamanın gerekçeli düzeltme yolu ileride ayrıca tanımlanacak (şu an yok).{" "}
              <button type="button" data-stk2="hk-d-onayla" disabled={y.kilitli || !hazir} style={stk2Dugme(true, y.kilitli || !hazir)} onClick={gonder}>Onayla ve doğrula</button>{" "}
              <button type="button" data-stk2="hk-d-vazgec" style={stk2Dugme(false, false)} onClick={() => setF({ ...f, onay: false })}>Vazgeç</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════ T1–T4 — HAKEDİŞ TASLAĞI ═══════════════════════════
const stk2HkHaftaBasi = (d) => { const t = new Date(d); const g = (t.getDay() + 6) % 7; t.setDate(t.getDate() - g); return t; };
function stk2HkDonem(tur) {
  const bugun = new Date();
  if (tur === "bu_hafta" || tur === "gecen_hafta") {
    const b = stk2HkHaftaBasi(bugun); if (tur === "gecen_hafta") b.setDate(b.getDate() - 7);
    const s = new Date(b); s.setDate(s.getDate() + 6); return [stk2HkTarihStr(b), stk2HkTarihStr(s)];
  }
  const y0 = bugun.getFullYear(), a0 = bugun.getMonth() - (tur === "gecen_ay" ? 1 : 0);
  return [stk2HkTarihStr(new Date(y0, a0, 1)), stk2HkTarihStr(new Date(y0, a0 + 1, 0))];
}

function Stk2HakedisTaslak() {
  const ustalar = useStk2HkUstalar();
  const [kisi, setKisi] = useState("");
  const [[bas, bit], setDonem] = useState(() => stk2HkDonem("bu_hafta"));
  const [iptalGoster, setIptalGoster] = useState(false);
  const [taslaklar, setTaslaklar] = useState(null);
  const [aktif, setAktif] = useState(null);
  const [ay, setAy] = useState(null);
  const [adaylar, setAdaylar] = useState(null);   // null = henüz istenmedi
  const [yenile, setYenile] = useState(0);
  const y = useStk2HkYazma(STK2_HK_TASLAK, async (r) => { if (r.durum === "ok" && r.sonuc && r.sonuc.hakedis_id) setAktif(r.sonuc.hakedis_id); setYenile((n) => n + 1); },
    (istek) => stk2Rpc("stk2_hakedis_istek_sonuc", { p_istek: istek }));
  useEffect(() => {
    let i = false; setTaslaklar(null);
    stk2HkListe("stk2_hakedis_taslaklari", { p_personel: kisi || null, p_iptal: iptalGoster }).then((r) => { if (!i) setTaslaklar(r); });
    return () => { i = true; };
  }, [kisi, iptalGoster, yenile]);
  useEffect(() => {
    if (!aktif) { setAy(null); return undefined; }
    let i = false;
    stk2Rpc("stk2_hakedis_ayrinti", { p_id: aktif }).then((r) => { if (!i) setAy(r); }, (e) => { if (!i) setAy({ hata: String((e && e.message) || e), kod: e && e.kod }); });
    return () => { i = true; };
  }, [aktif, yenile]);
  const adaylariOku = useCallback(async () => {
    if (!kisi) return;
    setAdaylar(null);
    setAdaylar(await stk2HkListe("stk2_hakedis_adaylari", { p_personel: kisi, p_bas: bas, p_bit: bit }));
  }, [kisi, bas, bit]);
  const [adayIstendi, setAdayIstendi] = useState(false);
  useEffect(() => { if (adayIstendi) adaylariOku(); }, [yenile]);   // eslint-disable-line react-hooks/exhaustive-deps
  const tDizi = Array.isArray(taslaklar) ? taslaklar : [];
  const kisiAd = (id) => (ustalar.find((u) => u.id === id) || {}).unvan || id;
  const baslik = ay && ay.baslik;
  const yazilabilir = baslik && baslik.durum === "taslak";
  return (
    <div data-stk2-hk="taslak">
      <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)", background: "var(--erp-info-tint)", fontSize: 13 }}>
        Hakediş TASLAĞI: işçilik kayıtlarından (parça başı / fason) seçilen paylar. Taslak onay değildir; cari ya da mali fiş YAZMAZ, ödeme oluşturmaz
        (onay ve cari ayrı adımdır, bu sürümde yok). Tutar, son parça ve kuruş kalanı sunucuda hesaplanır. Sınıf tanımı / doğrulaması bu ekranda yapılmaz.
      </div>
      <Stk2HkSeritler grup="taslak" y={y} ad="hakediş taslağı" />
      <div style={stk2Kutu}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
          <select data-stk2-hk-t-kisi="1" value={kisi} style={stk2Girdi} onChange={(e) => { setKisi(e.target.value); setAktif(null); setAdaylar(null); setAdayIstendi(false); }}>
            <option value="">Çalışan seçin</option>{ustalar.map((u) => <option key={u.id} value={u.id}>{u.unvan}{u.rol ? ` (${u.rol})` : ""}</option>)}
          </select>
          <input type="date" data-stk2-hk-t-bas="1" value={bas} style={stk2Girdi} onChange={(e) => setDonem([e.target.value, bit])} />
          <input type="date" data-stk2-hk-t-bit="1" value={bit} style={stk2Girdi} onChange={(e) => setDonem([bas, e.target.value])} />
          {[["bu_hafta", "Bu hafta"], ["gecen_hafta", "Geçen hafta"], ["bu_ay", "Bu ay"], ["gecen_ay", "Geçen ay"]].map(([k, a]) => (
            <button key={k} type="button" data-stk2-hk-t-donem={k} style={stk2Dugme(false, false)} onClick={() => setDonem(stk2HkDonem(k))}>{a}</button>
          ))}
          <button type="button" data-stk2="hk-t-adaylar" disabled={!kisi || !bas || !bit} style={stk2Dugme(false, !kisi)} onClick={() => { setAdayIstendi(true); adaylariOku(); }}>Adayları getir</button>
          <button type="button" data-stk2="hk-t-ac" disabled={y.kilitli || !kisi || !bas || !bit} style={stk2Dugme(true, y.kilitli || !kisi)}
            onClick={() => y.gonder("stk2_hakedis_taslak_ac", { istek: uid("hkt"), personel_id: kisi, donem_bas: bas, donem_bit: bit },
              `Taslak aç · ${kisiAd(kisi)} · ${stk2HkGun(bas)}–${stk2HkGun(bit)}`, `Taslak açıldı: ${kisiAd(kisi)} · ${stk2HkGun(bas)}–${stk2HkGun(bit)}`)}>Taslak aç</button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, marginBottom: 6 }}>
        <b>Taslaklar</b>
        <label><input type="checkbox" data-stk2-hk-t-iptal-goster="1" checked={iptalGoster} onChange={(e) => setIptalGoster(e.target.checked)} /> İptal edilenleri de göster</label>
      </div>
      <Stk2HkListeDurum liste={taslaklar} ad="Taslaklar" bos="Açık taslak yok." />
      {tDizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, marginBottom: 10 }}>
          <thead><tr>{["Çalışan", "Dönem", "Durum", "Satır", "Toplam miktar", "Toplam tutar", "Dönem dışı", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{tDizi.map((h) => (
            <tr key={h.id} data-stk2-hk-t-taslak={h.id} data-stk2-hk-t-durum={h.durum} data-stk2-hk-t-degisti={h.degisti ? "1" : "0"} data-stk2-hk-t-toplam={String(h.toplam_tutar)}>
              <td style={stk2Hucre}>{stk2UyAd(h.personel_ad, h.personel_id)}{h.hazirlayan_ben ? " · ben hazırladım" : ""}</td>
              <td style={stk2Hucre}>{stk2HkGun(h.donem_bas)}–{stk2HkGun(h.donem_bit)}</td>
              <td style={stk2Hucre}>{h.durum === "taslak" ? "taslak" : h.durum === "kesin" ? "kesin (onaylandı)" : h.durum === "reddedildi" ? "reddedildi" : `iptal — ${h.iptal_gerekce || ""}`}{h.degisti && <span data-stk2-hk-t-degisti-isaret="1" style={{ marginLeft: 6, padding: "0 6px", borderRadius: 8, fontSize: 11, background: "var(--erp-wait-tint)", border: "1px solid var(--erp-wait)" }}>değişti — yeniden gözden geçirin{h.degisti_neden ? ` (${h.degisti_neden})` : ""}</span>}</td>
              <td style={stk2Hucre}>{h.satir_sayisi}</td>
              <td style={stk2Hucre}>{stk2Sayi(String(h.toplam_miktar))}</td>
              <td style={stk2Hucre}>{stk2HkTl(h.toplam_tutar)}</td>
              <td style={stk2Hucre}>{h.donem_disi_satir || 0}</td>
              <td style={stk2Hucre}><button type="button" data-stk2="hk-t-sec" style={stk2Dugme(aktif === h.id, false)} onClick={() => setAktif(h.id)}>{aktif === h.id ? "Seçili" : "Aç"}</button></td>
            </tr>))}</tbody>
        </table>
      )}
      {aktif && <Stk2HkTaslakAyrinti y={y} ay={ay} aktif={aktif} adaylar={adaylar} />}
      {adayIstendi && <Stk2HkAdaylar y={y} adaylar={adaylar} baslik={yazilabilir ? baslik : null} />}
    </div>
  );
}

// T1 + T2 — adaylar, önizleme, ekle.
function Stk2HkAdaylar({ y, adaylar, baslik }) {
  const [miktar, setMiktar] = useState({});     // kayit_id → metin
  const [oniz, setOniz] = useState({});         // kayit_id → { miktar, s } | { miktar, hata, kod }
  const [ddGerekce, setDdGerekce] = useState({});
  const dizi = Array.isArray(adaylar) ? adaylar : [];
  const onizle = async (a) => {
    const m = String(miktar[a.kayit_id] || "").trim().replace(",", ".");
    if (!/^\d+(\.\d+)?$/.test(m)) { setOniz({ ...oniz, [a.kayit_id]: { miktar: m, hata: "Miktar sayı olmalı (ör. 1 ya da 0,25)" } }); return; }
    try { const s = await stk2Rpc("stk2_hakedis_onizle", { p: { kayit_id: a.kayit_id, miktar: Number(m) } }); setOniz((o) => ({ ...o, [a.kayit_id]: { miktar: m, s } })); }
    catch (e) { setOniz((o) => ({ ...o, [a.kayit_id]: { miktar: m, hata: String((e && e.message) || e), kod: e && e.kod } })); }
  };
  const ekle = async (a) => {
    const o = oniz[a.kayit_id];
    const p = { istek: uid("hke"), hakedis_id: baslik.id, surum: baslik.surum, kayit_id: a.kayit_id, miktar: Number(o.miktar) };
    if (!a.donem_ici) p.donem_disi_gerekce = String(ddGerekce[a.kayit_id] || "").trim();
    const r = await y.gonder("stk2_hakedis_satir_ekle", p, `Satır ekle · ${a.proses_ad || a.proses_id} · ${stk2Sayi(o.miktar)} ${a.birim_ad || ""}`,
      `Satır eklendi: ${a.proses_ad || a.proses_id} · ${stk2Sayi(o.miktar)} ${a.birim_ad || ""}`);
    if (r && (r.durum === "ok" || r.durum === "ret")) { setOniz((x) => { const n = { ...x }; delete n[a.kayit_id]; return n; }); setMiktar((x) => ({ ...x, [a.kayit_id]: "" })); }
  };
  const durumMetni = (a) => {
    if (a.alinabilir) return "alınabilir";
    if (a.neden === "ucretsiz") return "Ücretsiz iş — kapandı (hakedişe girmez)";
    if (a.neden === "maasli_bolum") return "Maaşlı bölüm işi — bu hakedişe girmez";
    if (STK2_HK_BELIRSIZ_NEDEN.has(a.neden)) return `Açık doğrulama gerekir — ${a.neden_metni} (sınıf yöneticisi: Ücretlendirme sınıfları sekmesi; bu ekrandan doğrulanmaz)`;
    if (!a.neden && Number(a.bekleyen) === 0 && Number(a.kalan_tutar) === 0 && a.durum === "sabit") return "tamamı taslaklarda";
    if (!a.neden && Number(a.bekleyen) === 0) return "bekleyen miktar yok — tamamı taslaklarda";
    return a.neden_metni || a.neden || "alınamaz";
  };
  const satir = (a) => {
    const o = oniz[a.kayit_id];
    const mMetin = miktar[a.kayit_id] || "";
    const onizGecerli = o && o.s && o.s.alinabilir && String(o.miktar) === mMetin.trim().replace(",", ".");
    const ddTamam = a.donem_ici || String(ddGerekce[a.kayit_id] || "").trim();
    const ekleAcik = baslik && onizGecerli && ddTamam && !y.kilitli;
    return (
      <tr key={a.kayit_id} data-stk2-hk-aday={a.kayit_id} data-stk2-hk-aday-alinabilir={a.alinabilir ? "1" : "0"} data-stk2-hk-aday-neden={a.neden || ""}
        data-stk2-hk-aday-kaynak={String(a.tutar)} data-stk2-hk-aday-ayrilan={String(a.ayrilan_tutar)} data-stk2-hk-aday-kalan={String(a.kalan_tutar)} data-stk2-hk-aday-bekleyen={String(a.bekleyen)}
        style={{ opacity: a.alinabilir ? 1 : 0.6 }}>
        <td style={stk2Hucre}>{stk2UyZaman(a.teslim_zamani)}{!a.donem_ici && <div data-stk2-hk-aday-donem-disi="1" style={{ fontSize: 11 }}>önceki dönemden bekleyen</div>}</td>
        <td style={stk2Hucre}>{a.siparis_no || "—"}<div style={{ fontSize: 11 }}>{stk2UyAd(a.urun_ad, a.urun_id)}</div></td>
        <td style={stk2Hucre}>{a.adim_turu === "ara_proses" ? "Ara proses" : "Proses"}: {a.proses_ad || a.proses_id}<Stk2UyIsaret k={a} /><div style={{ fontSize: 11 }}>{a.usta_rol || "—"} · {STK2_HK_SINIF_AD[a.ucret_sinifi] || "sınıf yok"}</div></td>
        <td style={stk2Hucre} data-stk2-hk-aday-miktar="1">
          teslim {stk2HkMiktar(a.adet, a.birim_ad)}<br />taslakta {stk2Sayi(String(a.taslakta))} · kesin {stk2Sayi(String(a.kesin))}<br /><b>bekleyen {stk2HkMiktar(a.bekleyen, a.birim_ad)}</b>
          {a.miktar_adim != null && <div style={{ fontSize: 11 }}>adım {stk2Sayi(String(a.miktar_adim))}</div>}
        </td>
        <td style={stk2Hucre}>birim ücret {stk2HkTl(a.birim_ucret)}<br />kaynak <span data-stk2-hk-aday-kaynak-metin="1">{stk2HkTl(a.tutar)}</span><br />ayrılmış {stk2HkTl(a.ayrilan_tutar)}<br /><b>kalan {stk2HkTl(a.kalan_tutar)}</b></td>
        <td style={stk2Hucre} data-stk2-hk-aday-durum="1">{durumMetni(a)}</td>
        <td style={{ ...stk2Hucre, minWidth: 260 }}>
          {a.alinabilir && (
            <div>
              <input data-stk2-hk-aday-miktar-girdi="1" placeholder={`miktar (${a.birim_ad || "birim"})`} value={mMetin} disabled={y.kilitli} style={{ ...stk2Girdi, width: 110 }}
                onChange={(e) => setMiktar({ ...miktar, [a.kayit_id]: e.target.value })} />{" "}
              <button type="button" data-stk2="hk-aday-tamami" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setMiktar({ ...miktar, [a.kayit_id]: String(a.bekleyen) })}>Kalanın tamamı</button>{" "}
              <button type="button" data-stk2="hk-aday-onizle" disabled={!mMetin.trim()} style={stk2Dugme(false, !mMetin.trim())} onClick={() => onizle(a)}>Önizle</button>
              {!a.donem_ici && <div><input data-stk2-hk-aday-dd-gerekce="1" placeholder="Dönem dışı gerekçesi (zorunlu)" value={ddGerekce[a.kayit_id] || ""} disabled={y.kilitli} style={{ ...stk2Girdi, marginTop: 4, minWidth: 220 }} onChange={(e) => setDdGerekce({ ...ddGerekce, [a.kayit_id]: e.target.value })} /></div>}
              {o && o.hata && <div data-stk2-hk-onizle-hata={o.kod || "1"} style={{ fontSize: 12, color: "var(--erp-void)", marginTop: 4, whiteSpace: "pre-wrap" }}>{o.hata}</div>}
              {o && o.s && <Stk2HkOnizleme o={o.s} />}
              <div style={{ marginTop: 4 }}>
                <button type="button" data-stk2="hk-aday-ekle" disabled={!ekleAcik} style={stk2Dugme(true, !ekleAcik)} onClick={() => ekle(a)}>Taslağa ekle</button>
                {!baslik && <span style={{ fontSize: 11, marginLeft: 6 }}>önce bir taslak açın / seçin</span>}
                {baslik && o && o.s && !onizGecerli && o.s.alinabilir && <span style={{ fontSize: 11, marginLeft: 6 }}>miktar değişti — yeniden önizleyin</span>}
              </div>
            </div>
          )}
        </td>
      </tr>
    );
  };
  return (
    <div data-stk2-hk-adaylar="1" style={{ marginTop: 10 }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Hakediş adayları</div>
      <Stk2HkListeDurum liste={adaylar} ad="Adaylar" bos="Bu çalışan ve dönem için aday kayıt yok." />
      {dizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
          <thead><tr>{["Teslim", "Sipariş / ürün", "Proses / rol / sınıf", "Miktar", "Tutar", "Durum", "Pay"].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>
            {dizi.filter((a) => a.donem_ici).map(satir)}
            {dizi.some((a) => !a.donem_ici) && <tr><td colSpan={7} style={{ ...stk2Hucre, fontWeight: 700 }} data-stk2-hk-aday-onceki="1">Önceki dönemlerden bekleyen</td></tr>}
            {dizi.filter((a) => !a.donem_ici).map(satir)}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Stk2HkOnizleme({ o }) {
  if (!o.alinabilir) {
    return (
      <div data-stk2-hk-onizle="alinamaz" data-stk2-hk-onizle-neden={o.neden} style={{ fontSize: 12, marginTop: 4 }}>
        Alınamaz: {o.neden === "bekleyeni_asiyor" ? `bekleyen miktarı aşıyor (bekleyen ${stk2Sayi(String(o.bekleyen))})` : (o.neden_metni || o.neden)}
        {o.kaynak_tutar != null && <> · kaynak {stk2HkTl(o.kaynak_tutar)} · ayrılmış {stk2HkTl(o.ayrilan_tutar)} · kalan {stk2HkTl(o.kalan_tutar)}</>}
      </div>
    );
  }
  const kurus = o.sifir_tutar_nedeni === "kurus_kalan_sifir";
  return (
    <div data-stk2-hk-onizle="1" data-stk2-hk-onizle-tutar={String(o.tutar)} data-stk2-hk-onizle-son={o.son_parca ? "1" : "0"} data-stk2-hk-onizle-sinir={o.sinirlandi ? "1" : "0"}
      data-stk2-hk-onizle-sifir={o.sifir_tutar_nedeni || ""} data-stk2-hk-onizle-kalan-sonra={String(o.kalan_tutar_sonra)}
      style={{ fontSize: 12, marginTop: 4, padding: 4, border: "1px solid var(--erp-line)", borderRadius: 4 }}>
      {stk2HkMiktar(o.miktar, o.birim_ad)} × {stk2HkTl(o.birim_ucret)} → <b data-stk2-hk-onizle-tutar-metin="1">{kurus ? "0,00 ₺ — kuruş kalanı (kaynak tutar önceki paylarla tamamlandı)" : stk2HkTl(o.tutar)}</b>
      {o.son_parca && <span data-stk2-hk-isaret="son" style={{ marginLeft: 6 }}>· son parça (kaynak tutardan kalan kuruşu alır)</span>}
      {o.sinirlandi && <span data-stk2-hk-isaret="sinir" style={{ marginLeft: 6 }}>· kalanla sınırlandı</span>}
      <br />bekleyen {stk2Sayi(String(o.bekleyen_once))} → {stk2Sayi(String(o.bekleyen_sonra))} · kaynak {stk2HkTl(o.kaynak_tutar)} · ayrılmış {stk2HkTl(o.ayrilan_tutar)} · kalan {stk2HkTl(o.kalan_tutar_once)} → {stk2HkTl(o.kalan_tutar_sonra)}
    </div>
  );
}

// T3 + T4 — taslak ayrıntısı, çıkar, gözden geçirdim, iptal.
function Stk2HkTaslakAyrinti({ y, ay, aktif, adaylar }) {
  const [cikar, setCikar] = useState(null);   // { id, gerekce }
  const [iptal, setIptal] = useState(null);   // { gerekce, onay }
  useEffect(() => { setCikar(null); setIptal(null); }, [aktif]);
  if (!ay) return <div style={stk2Kutu}>Taslak okunuyor…</div>;
  if (ay.hata) return <Stk2Ileti ileti={{ tur: "ret", metin: ay.kod === "42501" ? "Yetkiniz yok — bu taslağı göremezsiniz (42501)." : `Taslak okunamadı: ${ay.hata}` }} />;
  const b = ay.baslik, satirlar = ay.satirlar || [], iz = ay.iz || [];
  const yaz = b.durum === "taslak";
  const etkin = satirlar.filter((s) => s.durum === "gecerli"), cikmis = satirlar.filter((s) => s.durum !== "gecerli");
  const adayDizi = Array.isArray(adaylar) ? adaylar : [];
  const prosesAd = (s) => ((adayDizi.find((a) => a.kayit_id === s.kayit_id) || {}).proses_ad) || s.proses_id;
  const tablo = (dizi, etkinMi) => (
    <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
      <thead><tr>{["Kayıt / teslim", "Proses", "Miktar", "Birim ücret", "Bu payın tutarı", "Kaynak (adet / tutar)", "İşaret", etkinMi ? "" : "Durum"].map((h, i) => <th key={i} style={stk2Hucre}>{h}</th>)}</tr></thead>
      <tbody>{dizi.map((s) => (
        <tr key={s.id} data-stk2-hk-satir={s.id} data-stk2-hk-satir-durum={s.durum} data-stk2-hk-satir-kayit={s.kayit_id} data-stk2-hk-satir-tutar={String(s.tutar)} data-stk2-hk-satir-sifir={s.sifir_tutar_nedeni || ""}>
          <td style={stk2Hucre}>{s.kayit_id}<div style={{ fontSize: 11 }}>{stk2UyZaman(s.teslim_zamani)} · üretim {s.uretim_id}</div></td>
          <td style={stk2Hucre}>{s.adim_turu === "ara_proses" ? "Ara proses" : "Proses"}: {prosesAd(s)}<Stk2UyIsaret k={s} /></td>
          <td style={stk2Hucre}>{stk2HkMiktar(s.miktar, s.birim_ad)}</td>
          <td style={stk2Hucre}>{stk2HkTl(s.birim_ucret)}</td>
          <td style={stk2Hucre}>{s.sifir_tutar_nedeni === "kurus_kalan_sifir" ? <span data-stk2-hk-kurus="1">0,00 ₺ — kuruş kalanı</span> : stk2HkTl(s.tutar)}</td>
          <td style={stk2Hucre}>{stk2HkMiktar(s.kaynak_adet, s.birim_ad)} · {stk2HkTl(s.kaynak_tutar)}</td>
          <td style={stk2Hucre}>{s.son_parca ? "son parça " : ""}{s.sinirlandi ? "kalanla sınırlandı " : ""}{s.donem_disi ? `dönem dışı — ${s.donem_disi_gerekce || ""}` : ""}</td>
          <td style={stk2Hucre}>{etkinMi ? (yaz && (cikar && cikar.id === s.id ? (
            <span>
              <input data-stk2-hk-cikar-gerekce="1" placeholder="Çıkarma gerekçesi" value={cikar.gerekce} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setCikar({ ...cikar, gerekce: e.target.value })} />
              <button type="button" data-stk2="hk-cikar-onay" disabled={y.kilitli || !cikar.gerekce.trim()} style={stk2Dugme(true, y.kilitli || !cikar.gerekce.trim())}
                onClick={async () => { const r = await y.gonder("stk2_hakedis_satir_cikar", { istek: uid("hkc"), hakedis_id: b.id, surum: b.surum, satir_id: s.id, gerekce: cikar.gerekce.trim() }, `Satır çıkar · ${s.kayit_id}`, `Satır çıkarıldı (${s.kayit_id}); miktar serbest kaldı`); if (r && r.durum !== "belirsiz") setCikar(null); }}>Çıkar</button>
            </span>
          ) : <button type="button" data-stk2="hk-cikar" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setCikar({ id: s.id, gerekce: "" })}>Çıkar…</button>))
            : `${s.durum === "cikarildi" ? "çıkarıldı" : s.durum === "dustu" ? "düştü (teslim geri alındı)" : s.durum === "taslak_iptal" ? "taslak iptal" : s.durum}${s.cikis_gerekce ? ` — ${s.cikis_gerekce}` : ""}`}</td>
        </tr>))}</tbody>
    </table>
  );
  return (
    <div data-stk2-hk-ayrinti={b.id} data-stk2-hk-ayrinti-durum={b.durum} data-stk2-hk-ayrinti-surum={b.surum} data-stk2-hk-ayrinti-toplam={String(b.toplam_tutar)}
      style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Taslak {b.id} — {stk2UyAd(b.personel_ad, b.personel_id)} · {stk2HkGun(b.donem_bas)}–{stk2HkGun(b.donem_bit)} · {b.durum === "taslak" ? "taslak" : b.durum === "kesin" ? "KESİN — onaylandı (salt okunur)" : b.durum === "reddedildi" ? "REDDEDİLDİ (salt okunur)" : "İPTAL (salt okunur)"}{b.hazirlayan_ben ? " · ben hazırladım" : ""}</div>
      <div style={{ fontSize: 13, marginBottom: 6 }}>Toplam (etkin satırlar): {stk2Sayi(String(b.toplam_miktar))} miktar · <b>{stk2HkTl(b.toplam_tutar)}</b> · sürüm {b.surum}{b.iptal_gerekce ? ` · iptal gerekçesi: ${b.iptal_gerekce}` : ""}</div>
      {b.degisti && (
        <div data-stk2-hk-degisti={b.id} style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)" }}>
          Değişti — yeniden gözden geçirin{b.degisti_neden ? `: ${b.degisti_neden}` : ""}. Düşen satırlar aşağıda "Çıkmış satırlar" bölümünde.{" "}
          {yaz && <button type="button" data-stk2="hk-gozden" disabled={y.kilitli} style={stk2Dugme(true, y.kilitli)}
            onClick={() => y.gonder("stk2_hakedis_gozden_gecir", { istek: uid("hkg"), hakedis_id: b.id, surum: b.surum }, `Gözden geçirdim · ${b.id}`, "Taslak gözden geçirildi; değişti işareti kalktı")}>Gözden geçirdim</button>}
        </div>
      )}
      {yaz && !b.degisti && (
        // A4-3E: onay, güncel sürümün gözden geçirilmiş olmasını ister (M4-3, K3-3) — "değişti" işareti olmasa da. Ayrıntı ucu (M4-2) son gözden
        // geçirilen sürümü döndürmez; düğme her taslakta görünür, güncel sürüm zaten gözden geçirildiyse sunucu M2433 ile reddeder (yazmaz).
        <div data-stk2-hk-gozden-bilgi={b.id} style={{ fontSize: 13, margin: "6px 0" }}>
          Onaya göndermeden önce taslağı gözden geçirin (taslak her değiştiğinde yeniden gerekir).{" "}
          <button type="button" data-stk2="hk-gozden" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)}
            onClick={() => y.gonder("stk2_hakedis_gozden_gecir", { istek: uid("hkg"), hakedis_id: b.id, surum: b.surum }, `Gözden geçirdim · ${b.id}`, "Taslak gözden geçirildi; onaylayıcı onaylayabilir")}>Gözden geçirdim</button>
        </div>
      )}
      <div style={{ fontWeight: 700, margin: "6px 0" }} data-stk2-hk-etkin-sayi={etkin.length}>Etkin satırlar ({etkin.length})</div>
      {etkin.length ? tablo(etkin, true) : <div style={{ fontSize: 13 }}>Etkin satır yok.</div>}
      {cikmis.length > 0 && <div style={{ fontWeight: 700, margin: "10px 0 6px" }} data-stk2-hk-cikmis-sayi={cikmis.length}>Çıkmış satırlar ({cikmis.length})</div>}
      {cikmis.length > 0 && tablo(cikmis, false)}
      <details style={{ marginTop: 8, fontSize: 12 }}><summary>İz ({iz.length})</summary>
        {iz.map((i, n) => <div key={n} data-stk2-hk-iz={i.olay}>{stk2UyZaman(i.zaman)} · {i.olay}{i.yapan_ben ? " · ben" : ""}{i.gerekce ? ` — ${i.gerekce}` : ""}</div>)}
      </details>
      {yaz && (
        <div style={{ marginTop: 10 }}>
          {!iptal ? <button type="button" data-stk2="hk-iptal" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setIptal({ gerekce: "", onay: false })}>Taslağı iptal et…</button> : (
            <div data-stk2-hk-iptal-panel="1" style={{ padding: 8, border: "1px solid var(--erp-void)", borderRadius: 4, fontSize: 13 }}>
              Taslak iptal edilir, bütün satırların miktarı serbest kalır; geçmiş saklanır (fiziksel silme yok).{" "}
              <input data-stk2-hk-iptal-gerekce="1" placeholder="İptal gerekçesi (zorunlu)" value={iptal.gerekce} disabled={y.kilitli} style={{ ...stk2Girdi, minWidth: 260 }} onChange={(e) => setIptal({ ...iptal, gerekce: e.target.value })} />{" "}
              <button type="button" data-stk2="hk-iptal-onay" disabled={y.kilitli || !iptal.gerekce.trim()} style={stk2Dugme(true, y.kilitli || !iptal.gerekce.trim())}
                onClick={async () => { const r = await y.gonder("stk2_hakedis_taslak_iptal", { istek: uid("hki"), hakedis_id: b.id, surum: b.surum, gerekce: iptal.gerekce.trim() }, `Taslak iptal · ${b.id}`, `Taslak iptal edildi (${b.id}); satırlar serbest kaldı`); if (r && r.durum !== "belirsiz") setIptal(null); }}>İptal et</button>{" "}
              <button type="button" data-stk2="hk-iptal-vazgec" style={stk2Dugme(false, false)} onClick={() => setIptal(null)}>Vazgeç</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
