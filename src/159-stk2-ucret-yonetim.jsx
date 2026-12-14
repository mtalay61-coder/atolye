// ─────────────── A4-1E / E2–E4 — Ücret tanımları, ücreti açık teslimler, işçilik kayıtları (YALNIZ YEREL DAL; 230 §2 E2–E4) ───────────────
// Kullanıcı (14 Aralık): "Sınırlı ad okuma yollarıyla E2–E4'ü uygula. Yetki, geçmişin korunması, çevrimdışı/belirsiz işlem, yanıt kaybı ve
// eşzamanlılık sınamalarını yapıp 230 kapsamıyla karşılaştırmalı raporla." Aynı mesajda: "İşçilik listesinde ücret görme + Üretim ve Cari
// görüntüleme yetkilerini sunucuda birlikte denetle. Yetkisiz belge ve kişi bilgilerini de döndürme" ve "Ücretli tanımı kaldırmak için
// tanımlama, ücretsiz tanımı kaldırmak için ücretsiz doğrulama yetkisi iste; ikisinde de ücret görme şart olsun. Kaldırma gerekçeli
// pasifleştirme olsun, geçmiş teslim ücretlerini değiştirmesin."
//
// ÜÇ BİLEŞEN:
//   Stk2UcretTanimlari   (E2) geçerli tanımlar + "geçmişi göster", yeni tanım, değiştir (onceki_id + gerekçe), kaldır (gerekçeli
//                        pasifleştirme), tanım geçmişi. Sekme: ucret.gor.
//   Stk2UcretAcikTeslimler (E3) ücreti tanımsız teslimi tamamla / ücretsiz doğrula; çakışmalı teslimi teslim anındaki adaylardan seçerek çöz.
//                        Sekme: (tamamla | ucretsiz_dogrula) + uretim + cari görüntüleme; çakışmalı bölümü ayrıca ucret.gor.
//   Stk2IscilikKayitlari (E4) salt okur liste + süzgeçler + kayıt geçmişi. Sekme: (gor | tamamla | ucretsiz_dogrula) + uretim + cari
//                        görüntüleme; ücret sütunları ve geçmiş yalnız ucret.gor (sunucu zaten boş döndürür / 42501 verir).
// Sekme kapıları yalnız gösterimdir; her kural sunucuda (M4-mali.sql) ayrıca denetlenir — ekran gizlemesi güvenlik değildir.
//
// SINIRLI AD OKUMA (S-1E-4 + kullanıcı "geniş mali tablolar indirilmesin"): adlar YENİ tablo indirmeden gelir.
//   * Liste adları sunucu yanıtından: stk2_ucret_tanimlari (urun_ad / proses_ad / cari_ad — her biri kendi modülünün görüntülemesiyle,
//     yoksa boş ve ekran yalnız kimliği gösterir) ve stk2_iscilik_kayitlari (siparis_no / urun_ad / proses_ad / personel_ad — liste zaten
//     Üretim + Cari görüntülemesi ister).
//   * Yeni tanım seçicileri: ürün → uygulamanın bellekteki ürün listesi (props, yeni okuma yok); proses / ara proses → bellekteki Tanımlar
//     (props); kişi → stk2_usta_aday_v (yalnız id, ad, rol; İşi Ver'in usta listesiyle aynı dar görünüm) ve YALNIZ cari görüntüleme
//     yetkisiyle okunur (BENİM SEÇİMİM: kişiye özel tanımın geçmişi de cari görüntüleme ister — 230 §3a). Cari tablosu (bakiye, iletişim)
//     okunmaz.
//
// YANIT KAYBI / ÇEVRİMDIŞI (E1 ile aynı kalıp, ayrı anahtar): her yazma için istek kimliği ve gövde göndermeden ÖNCE tarayıcıya yazılır
// (STK2_UCRET_YON_BELIRSIZ). Yanıt gelmezse E2 ve E3'ün bütün yazma düğmeleri kilitlenir; tek çıkış "Sonucu doğrula": AYNI işlev + AYNI
// istek + AYNI gövde. Sunucu istek defteri (stk2_ucret_istek + danışma kilidi) ilk sonucu döndürür ya da bir kez yazar ya da güncel durumla
// reddeder (ör. aradaki başka kullanıcının değişikliği → M2422 / M2423). Yeni kimlikle yeniden deneme YOK. Tarayıcı çevrimdışı derken
// hiçbir yazma / doğrulama gönderilmez, kimlik üretilmez, belirsiz kayıt değişmez; bağlantı dönünce kendiliğinden gönderim yok.
//
// EŞZAMANLILIK: değiştirme ekranın gördüğü tanımı (onceki_id) gönderir; araya başka değişiklik girdiyse M2422 → liste yeniden okunur.
// Çakışma çözümü ve tamamlama kaydın güncel durumunu sunucuda kilitle okur; başkası önce çözdüyse M2423 → liste yeniden okunur.
//
// GEÇMİŞİN KORUNMASI: tanım değiştirmek / kaldırmak yalnız SONRAKİ teslimleri etkiler. Sabitlenmiş işçilik kaydının birim ücreti, tutarı
// ve çakışma adaylarının teslim anındaki değerleri değişmez (sunucu tetikleyicisi korur; ekran bunu metinle söyler, hesaplamaz).
//
// SON TAMAMLAMA TURU (kullanıcı 14 Aralık): E2 süzgeçleri (geçerlilik / ürün / proses / kişi), çakışma panelinde teslim anı değeri ile
// adayın bugünkü durumu ayrı sütunlarda, E3 / E4 tamir ve telafi işareti, ortak belirsiz kaydın ezilmemesi (aşağıda).
//
// KAPSAM DIŞI (230 §8 + kullanıcı): toplu işlem, hakediş taslağı (dilim 2), canlıdaki 51 adayın taşınması, sabit kaydın ücretini düzeltme.

const STK2_UCRET_YON_BELIRSIZ = "stk2:ucret-yonetim-belirsiz";
const STK2_UCRET_YON_OLAY = "stk2-ucret-yonetim-belirsiz";
function stk2UcretYonBelirsizOku() {
  try { const x = JSON.parse(localStorage.getItem(stk2SahipliAnahtar(STK2_UCRET_YON_BELIRSIZ)) || "null"); return x && x.istek && x.govde && x.rpc ? x : null; } catch (e) { return null; }
}
function stk2UcretYonBelirsizYaz(x) {
  try { if (x) localStorage.setItem(stk2SahipliAnahtar(STK2_UCRET_YON_BELIRSIZ), JSON.stringify(x)); else localStorage.removeItem(stk2SahipliAnahtar(STK2_UCRET_YON_BELIRSIZ)); } catch (e) { /* bellekte kalır */ }
  try { window.dispatchEvent(new Event(STK2_UCRET_YON_OLAY)); } catch (e) { /* olay yoksa bileşenler kendi durumunu tutar */ }
}
// ORTAK KAYDIN KORUNMASI (son tamamlama turu; kullanıcı: "Ortak belirsiz işlem kaydı kullanılabilir; çözülmeden başka yazma bu kaydı
// ezemesin"). Ekran durumu (React) bayat olabilir: başka sekme / bileşen kaydı yazmış ama bu bileşen henüz duymamış olabilir. Bu yüzden
// her yazma göndermeden HEMEN ÖNCE tarayıcıdaki kaydı yeniden okur (stk2UcretYonBelirsizAl): başka bir işlemin kaydı varsa yazma
// GÖNDERİLMEZ, kayıt olduğu gibi kalır ve ekran o kayda kilitlenir. Kayıt da yalnız kendi işlem kimliğiyle silinir
// (stk2UcretYonBelirsizBirak): bir yanıt, sonradan yazılmış başka bir kaydı temizleyemez.
function stk2UcretYonBelirsizAl(kayit) {
  const v = stk2UcretYonBelirsizOku();
  if (v && v.istek !== kayit.istek) { stk2UcretYonBelirsizYaz(v); return v; }   // yeniden yazmak yalnız bileşenleri uyandırır (içerik aynı)
  stk2UcretYonBelirsizYaz(kayit);
  return null;
}
function stk2UcretYonBelirsizBirak(istek) {
  const v = stk2UcretYonBelirsizOku();
  if (v && v.istek !== istek) return;
  stk2UcretYonBelirsizYaz(null);
}
const stk2UcretYonEngelMetni = (v) => `Gönderilmedi — bu cihazda sonucu belirsiz başka bir ücret işlemi var (${v.etiket || v.rpc} · işlem kimliği ${v.istek}). `
  + `Önce "Sonucu doğrula" ile onu çözün; saklı kayıt değiştirilmedi, yeni işlem kimliği üretilmedi.`;
// E2 ile E3 aynı belirsiz kaydı paylaşır (biri belirsizken öbürü de yazmaz): tek doğru kaynak localStorage, değişiklik olayla duyurulur.
function useStk2UcretYonBelirsiz() {
  const [b, setB] = useState(() => stk2UcretYonBelirsizOku());
  useEffect(() => {
    const f = () => setB(stk2UcretYonBelirsizOku());
    window.addEventListener(STK2_UCRET_YON_OLAY, f); window.addEventListener("storage", f);
    return () => { window.removeEventListener(STK2_UCRET_YON_OLAY, f); window.removeEventListener("storage", f); };
  }, []);
  return [b, (x) => { stk2UcretYonBelirsizYaz(x); setB(x); }];
}
const stk2CevrimiciMi = () => typeof navigator === "undefined" || navigator.onLine !== false;
function useStk2Cevrimici() {
  const [c, setC] = useState(stk2CevrimiciMi);
  useEffect(() => {
    const a = () => setC(true), b = () => setC(false);
    window.addEventListener("online", a); window.addEventListener("offline", b);
    return () => { window.removeEventListener("online", a); window.removeEventListener("offline", b); };
  }, []);
  return [c, setC];
}

// Tek yazma: kayıt ÖNCE yazılır, sonra gönderilir. Döner { durum: "ok" | "ret" | "belirsiz", sonuc?, kod?, metin? }.
async function stk2UcretYonGonder(kayit, dogrulama = false) {
  try {
    const r = await stk2Rpc(kayit.rpc, kayit.govde);
    stk2UcretYonBelirsizBirak(kayit.istek);
    return { durum: "ok", sonuc: r };
  } catch (e) {
    if (stk2SonucBelirsizMi(e)) return { durum: "belirsiz" };
    // "Sonucu doğrula"da 42501 / sahiplik M2426 kesin değildir (stk2DogrulamaKesinDegilMi, 159-stk2-hakedis): kayıt KORUNUR.
    if (dogrulama && stk2DogrulamaKesinDegilMi(e)) return { durum: "dogrulanamadi", kod: e.kod, metin: String(e.message || e) };
    stk2UcretYonBelirsizBirak(kayit.istek);   // kodlu yanıt: sunucu işlemi geri aldı ya da bu kimlikle hiç yazmadı — kesin sonuç
    return { durum: "ret", kod: e && e.kod, metin: String((e && e.message) || e) };
  }
}
const stk2UcretRetMetni = (r, bayatMetni) => {
  if (r.kod === "42501") return `Kaydedilmedi — bu işlem için yetkiniz yok.\n${r.metin}`;
  if (r.kod === "M2422" || r.kod === "M2423" || r.kod === "M2421") return `Kaydedilmedi — ${bayatMetni} Liste sunucudan yeniden okunuyor; hiçbir şey kendiliğinden yeniden gönderilmedi.\n${r.metin}`;
  if (r.kod === "M2424") return `Kaydedilmedi — gerekçe zorunlu.\n${r.metin}`;
  return `Kaydedilmedi — hiçbir değişiklik yapılmadı.\n${r.metin}`;
};

// Belirsiz şerit + çevrimdışı şeridi (E2 ve E3 ortak).
function Stk2UcretYonSeritler({ belirsiz, cevrimici, gonderiliyor, coz }) {
  return (
    <>
      {!cevrimici && (
        <div data-stk2-uy-cevrimdisi="1" style={{ ...stk2Kutu, borderColor: "var(--erp-void)", background: "var(--erp-void-tint)" }}>
          Bağlantı yok — ücret yazmaları ve sonuç doğrulaması gönderilmez.{belirsiz ? ` Sonucu belirsiz işlem (${belirsiz.istek}) bu cihazda saklı; bağlantı dönünce "Sonucu doğrula" aynı kimlikle gönderir.` : ""}
        </div>
      )}
      {belirsiz && (
        <div data-stk2-uy-belirsiz={belirsiz.istek} style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)" }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Sonucu belirsiz ücret işlemi: {belirsiz.etiket} · işlem kimliği {belirsiz.istek}</div>
          <div style={{ marginBottom: 8 }}>Bu işlem çözülene kadar ücret tanımı ve açık teslim ekranlarında başka yazma yapılamaz. "Sonucu doğrula" aynı işlem
            kimliğini ve aynı içeriği yeniden gönderir: sunucu ilk sonucu döndürür ya da bir kez yazar — ikinci kayıt oluşmaz.</div>
          <button type="button" data-stk2="uy-belirsiz-coz" disabled={gonderiliyor || !cevrimici} style={stk2Dugme(true, gonderiliyor || !cevrimici)} onClick={coz}>Sonucu doğrula</button>
        </div>
      )}
    </>
  );
}

// Tamir / telafi işareti (son tamamlama turu; 230 §2 E3 "tamir / telafi işareti"). Kaynak sunucu satırı: atama_tur 'tamir' (tamir işi her
// zaman ücreti tanımsız doğar) ve telafi (hurdanın yerine yapılan iş; normal ücret). Yalnız gösterim.
function Stk2UyIsaret({ k }) {
  return (
    <>
      {k.atama_tur === "tamir" && <span data-stk2-uy-isaret="tamir" style={{ marginLeft: 6, padding: "0 6px", borderRadius: 8, fontSize: 11, background: "var(--erp-wait-tint)", border: "1px solid var(--erp-wait)" }}>tamir</span>}
      {k.telafi && <span data-stk2-uy-isaret="telafi" style={{ marginLeft: 6, padding: "0 6px", borderRadius: 8, fontSize: 11, background: "var(--erp-info-tint)", border: "1px solid var(--erp-info)" }}>telafi</span>}
    </>
  );
}
const stk2UyAd = (ad, id) => (id ? `${ad || "(adı gösterilmiyor)"} · ${id}` : "—");
const stk2UyTutar = (x) => (x == null ? "—" : `${stk2Sayi(String(x))} TRY`);
const stk2UyZaman = (z) => { try { return z ? new Date(z).toLocaleString("tr-TR") : "—"; } catch (e) { return String(z); } };
const STK2_UY_ONCELIK = { 1: "1 · ürüne + kişiye özel", 2: "2 · ürüne özel", 3: "3 · genel + kişiye özel", 4: "4 · genel" };
const stk2UyOncelik = (t) => (t.kapsam === "urun" ? (t.cari_id ? 1 : 2) : (t.cari_id ? 3 : 4));

// Geçmiş paneli (tanım ya da işçilik). Sunucu belge türüne göre yetki ister; ret metni aynen gösterilir.
function Stk2UcretGecmis({ tur, kimlik, kapat }) {
  const [g, setG] = useState(null);
  useEffect(() => {
    let iptal = false;
    stk2Rpc("stk2_ucret_gecmisi", { p_tur: tur, p_kimlik: kimlik })
      .then((r) => { if (!iptal) setG(Array.isArray(r) ? r : []); })
      .catch((e) => { if (!iptal) setG({ hata: String(e.message || e).slice(0, 300) }); });
    return () => { iptal = true; };
  }, [tur, kimlik]);
  return (
    <div data-stk2-uy-gecmis={kimlik} style={{ ...stk2Kutu, borderColor: "var(--erp-info)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Geçmiş — {tur === "tanim" ? "ücret tanımı" : "işçilik kaydı"} {kimlik}
        <button type="button" style={{ ...stk2Dugme(false, false), marginLeft: 12 }} onClick={kapat}>Kapat</button></div>
      {g === null && <div>Okunuyor…</div>}
      {g && g.hata && <Stk2Ileti ileti={{ tur: "ret", metin: `Geçmiş okunamadı: ${g.hata}` }} />}
      {Array.isArray(g) && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12 }}>
          <thead><tr>{["#", "Zaman", "Olay", "Kayıt", "Durum", "Birim ücret", "Gerekçe", "Kaynak", "Ben"].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{g.map((x) => (
            <tr key={x.sira} data-stk2-uy-gecmis-olay={x.olay}>
              <td style={stk2Hucre}>{x.sira}</td><td style={stk2Hucre}>{stk2UyZaman(x.zaman)}</td><td style={stk2Hucre}>{x.olay}</td>
              <td style={stk2Hucre}>{x.ilgili_kimlik}</td>
              <td style={stk2Hucre}>{x.durum || [x.eski_durum, x.yeni_durum].filter(Boolean).join(" → ") || "—"}</td>
              <td style={stk2Hucre}>{stk2UyTutar(x.birim_ucret)}</td><td style={stk2Hucre}>{x.gerekce || "—"}</td><td style={stk2Hucre}>{x.kaynak || "—"}</td>
              <td style={stk2Hucre}>{x.yapan_ben ? "evet" : ""}</td>
            </tr>))}</tbody>
        </table>
      )}
    </div>
  );
}

// ════════════════ E2 — Ücret tanımları ════════════════
function Stk2UcretTanimlari({ urunler, tanimlar, tanimlaYetkili, ucretsizYetkili, cariGor }) {
  // Süzgeçler (son tamamlama turu; 230 §2 E2): geçerlilik sunucu okumasını seçer (geçersiz kılınmışlar yalnız p_gecmis ile ve yalnız
  // belge yetkisiyle döner — süzgeç bunu genişletmez); ürün / proses / kişi yalnız DÖNEN satırlar üzerinde ekranda süzer (yeni okuma yok).
  const [suz, setSuz] = useState({ gecerlilik: "gecerli", urun: "", proses: "", kisi: "" });
  const gecmis = suz.gecerlilik !== "gecerli";
  const [liste, setListe] = useState(null);
  const [ileti, setIleti] = useState(null);
  const [form, setForm] = useState(null);        // { mod: "yeni" | "degistir", ...alanlar, onceki }
  const [kaldir, setKaldir] = useState(null);    // { t, gerekce }
  const [gecmisAcik, setGecmisAcik] = useState(null);
  const [ustalar, setUstalar] = useState(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [belirsiz] = useStk2UcretYonBelirsiz();
  const [cevrimici, setCevrimici] = useStk2Cevrimici();
  const yazabilir = tanimlaYetkili || ucretsizYetkili;
  const kilitli = !!belirsiz || gonderiliyor || !cevrimici;

  const oku = useCallback(async (g) => {
    setListe(null);
    try { const r = await stk2Rpc("stk2_ucret_tanimlari", { p_gecmis: !!g }); setListe(Array.isArray(r) ? r : []); }
    catch (e) { setListe({ hata: String(e.message || e).slice(0, 300) }); }
  }, []);
  useEffect(() => { oku(gecmis); }, [gecmis, oku]);
  // Kişi seçici yalnız cari görüntülemesiyle ve yalnız form açılınca (usta adayları: id, ad, rol).
  useEffect(() => {
    if (!form || !cariGor || ustalar) return;
    stk2Oku("stk2_usta_aday_v?select=id,unvan,rol&order=unvan").then(setUstalar).catch(() => setUstalar([]));
  }, [form, cariGor, ustalar]);

  const tum = Array.isArray(liste) ? liste : [];
  const dizi = tum.filter((t) => (suz.gecerlilik !== "gecersiz" || !t.gecerli)
    && (!suz.urun || (suz.urun === "-" ? t.kapsam !== "urun" : t.urun_id === suz.urun))
    && (!suz.proses || `${t.adim_turu}:${t.proses_id}` === suz.proses)
    && (!suz.kisi || (suz.kisi === "-" ? !t.cari_id : t.cari_id === suz.kisi)));
  // Seçenekler dönen satırlardan (ad yetkiye göre; yoksa kimlik).
  const secenek = (anahtar, ad) => [...new Map(tum.filter((t) => anahtar(t)).map((t) => [anahtar(t), ad(t)])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), "tr"));
  const sUrun = secenek((t) => (t.kapsam === "urun" ? t.urun_id : null), (t) => t.urun_ad || t.urun_id);
  const sProses = secenek((t) => `${t.adim_turu}:${t.proses_id}`, (t) => `${t.adim_turu === "ara_proses" ? "Ara proses" : "Proses"}: ${t.proses_ad || t.proses_id}`);
  const sKisi = secenek((t) => t.cari_id || null, (t) => t.cari_ad || t.cari_id);
  const prosesler = (tanimlar && tanimlar.prosesler) || [];
  const araProsesler = (tanimlar && tanimlar.araProsesler) || [];
  const urunAd = (id) => ((urunler || []).find((u) => u.id === id) || {}).ad;
  const prosesAd = (tur, id) => ((tur === "ara_proses" ? araProsesler : prosesler).find((p) => p.id === id) || {}).ad;

  const bos = () => ({ mod: "yeni", kapsam: "genel", urun_id: "", adim_turu: "proses", proses_id: "", cari_id: "", durum: tanimlaYetkili ? "ucretli" : "ucretsiz", birim_ucret: "", gerekce: "", onceki: null });
  const yeniAc = () => { setIleti(null); setKaldir(null); setForm(bos()); };
  const degistirAc = (t) => {
    setIleti(null); setKaldir(null);
    setForm({ mod: "degistir", kapsam: t.kapsam, urun_id: t.urun_id || "", adim_turu: t.adim_turu, proses_id: t.proses_id, cari_id: t.cari_id || "",
      durum: t.durum === "ucretsiz" ? (ucretsizYetkili ? "ucretsiz" : "ucretli") : (tanimlaYetkili ? "ucretli" : "ucretsiz"), birim_ucret: "", gerekce: "", onceki: t });
  };
  // Aynı anahtarın ekranın gördüğü geçerli tanımı (yeni formda da: varsa "değiştirme" olarak gider ve gerekçe ister).
  const anahtarTanimi = (f) => tum.find((t) => t.gecerli && t.kapsam === f.kapsam && (t.urun_id || "") === (f.kapsam === "urun" ? f.urun_id : "")
    && t.adim_turu === f.adim_turu && t.proses_id === f.proses_id && (t.cari_id || "") === (f.cari_id || "")) || null;

  const sonucIsle = async (r, kayit, okMetni) => {
    if (r.durum === "dogrulanamadi") { setIleti({ tur: "ret", metin: stk2DogrulamaKesinDegilMetni(r.kod, kayit.istek, r.metin) }); return; }
    if (r.durum === "belirsiz") {
      setIleti({ tur: "belirsiz", metin: `Sonuç belirsiz: sunucu yanıtı gelmedi, işlem yapılmış OLABİLİR. Yeniden göndermeyin — "Sonucu doğrula" aynı işlem kimliğini (${kayit.istek}) ve aynı içeriği gönderir.` });
      return;
    }
    setForm(null); setKaldir(null);
    if (r.durum === "ok") setIleti({ tur: "ok", metin: `${okMetni} (işlem kimliği ${kayit.istek}). Yalnız SONRAKİ teslimlere uygulanır; sabitlenmiş teslim ücretleri değişmez.` });
    else setIleti({ tur: "ret", metin: stk2UcretRetMetni(r, "ekranın gördüğü tanım artık güncel değil (başka bir kullanıcı / cihaz değiştirmiş ya da kaldırmış olabilir).") });
    await oku(gecmis);
  };
  const gonder = async (rpc, p, etiket, okMetni) => {
    if (belirsiz || gonderiliyor) return;
    if (!stk2CevrimiciMi()) { setCevrimici(false); return; }
    const kayit = { rpc, istek: p.istek, govde: JSON.stringify({ p }), etiket, zaman: new Date().toISOString(), ok: okMetni };
    const engel = stk2UcretYonBelirsizAl(kayit);
    if (engel) { setIleti({ tur: "ret", metin: stk2UcretYonEngelMetni(engel) }); return; }
    setGonderiliyor(true);
    try { await sonucIsle(await stk2UcretYonGonder(kayit), kayit, okMetni); } finally { setGonderiliyor(false); }
  };
  const belirsizCoz = async () => {
    const k = stk2UcretYonBelirsizOku() || belirsiz;
    if (!k || gonderiliyor) return;
    if (!stk2CevrimiciMi()) { setCevrimici(false); return; }
    setGonderiliyor(true);
    try { await sonucIsle(await stk2UcretYonGonder(k, true), k, k.ok || "İşlem sonucu doğrulandı"); } finally { setGonderiliyor(false); }
  };

  const formGonder = () => {
    const f = form;
    const onceki = f.mod === "degistir" ? f.onceki : anahtarTanimi(f);
    const p = { istek: uid("stk2t"), kapsam: f.kapsam, urun_id: f.kapsam === "urun" ? f.urun_id : null, adim_turu: f.adim_turu, proses_id: f.proses_id,
      cari_id: f.cari_id || null, durum: f.durum, birim_ucret: f.durum === "ucretli" ? String(f.birim_ucret).trim().replace(",", ".") : null,
      onceki_id: onceki ? onceki.id : null, gerekce: f.gerekce.trim() };
    const etiket = `${onceki ? "Tanım değişikliği" : "Yeni tanım"} · ${prosesAd(f.adim_turu, f.proses_id) || f.proses_id}`;
    gonder("stk2_ucret_tanimla", p, etiket, onceki ? `Tanım değiştirildi (önceki ${onceki.id} geçersiz kılındı, satırı durur)` : "Ücret tanımı kaydedildi");
  };
  const kaldirGonder = () => {
    const p = { istek: uid("stk2k"), tanim_id: kaldir.t.id, gerekce: kaldir.gerekce.trim() };
    gonder("stk2_ucret_tanim_kaldir", p, `Tanım kaldırma · ${kaldir.t.id}`, `Tanım ${kaldir.t.id} kaldırıldı (pasifleştirildi; satır ve geçmişi durur)`);
  };
  const turYetkili = (durum) => (durum === "ucretsiz" ? ucretsizYetkili : tanimlaYetkili);

  return (
    <div data-stk2-uy="tanimlar">
      <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)", background: "var(--erp-info-tint)" }}>
        Ücret tanımı yalnız bundan SONRAKİ teslimlerde kullanılır. Değiştirmek eski tanımı gerekçeyle geçersiz kılıp yenisini yazar; kaldırmak gerekçeli
        pasifleştirmedir (satır ve geçmişi durur). İkisi de sabitlenmiş teslim ücretlerini DEĞİŞTİRMEZ. Öncelik: ürüne + kişiye özel → ürüne özel →
        genel + kişiye özel → genel.
      </div>
      <Stk2UcretYonSeritler belirsiz={belirsiz} cevrimici={cevrimici} gonderiliyor={gonderiliyor} coz={belirsizCoz} />
      <div data-stk2-uy-ileti="1"><Stk2Ileti ileti={ileti} onKapat={() => setIleti(null)} /></div>
      <div style={{ marginBottom: 8, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        {yazabilir && <button type="button" data-stk2="uy-yeni" disabled={kilitli} style={stk2Dugme(true, kilitli)} onClick={yeniAc}>Yeni tanım</button>}
        <button type="button" data-stk2="uy-yenile" style={stk2Dugme(false, false)} onClick={() => oku(gecmis)}>Listeyi yenile</button>
        <span style={{ fontSize: 12, color: "var(--erp-text-2)" }} data-stk2-uy-sayi={dizi.length} data-stk2-uy-sayi-tum={tum.length}>{dizi.length === tum.length ? `${tum.length} tanım` : `${dizi.length} / ${tum.length} tanım (süzgeçli)`}</span>
      </div>
      <div style={{ marginBottom: 8, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13 }} data-stk2-uy-suzgecler="1">
        <select data-stk2-uy-suz="gecerlilik" value={suz.gecerlilik} style={stk2Girdi} onChange={(e) => setSuz({ ...suz, gecerlilik: e.target.value })}>
          <option value="gecerli">Yalnız geçerli</option><option value="hepsi">Geçerli + geçersiz kılınmış</option><option value="gecersiz">Yalnız geçersiz kılınmış</option>
        </select>
        <select data-stk2-uy-suz="urun" value={suz.urun} style={stk2Girdi} onChange={(e) => setSuz({ ...suz, urun: e.target.value })}>
          <option value="">Bütün ürünler</option><option value="-">Genel (ürünsüz)</option>{sUrun.map(([k, a]) => <option key={k} value={k}>{a}</option>)}
        </select>
        <select data-stk2-uy-suz="proses" value={suz.proses} style={stk2Girdi} onChange={(e) => setSuz({ ...suz, proses: e.target.value })}>
          <option value="">Bütün prosesler</option>{sProses.map(([k, a]) => <option key={k} value={k}>{a}</option>)}
        </select>
        <select data-stk2-uy-suz="kisi" value={suz.kisi} style={stk2Girdi} onChange={(e) => setSuz({ ...suz, kisi: e.target.value })}>
          <option value="">Bütün kişiler</option><option value="-">Kişiden bağımsız</option>{sKisi.map(([k, a]) => <option key={k} value={k}>{a}</option>)}
        </select>
        {(suz.urun || suz.proses || suz.kisi || suz.gecerlilik !== "gecerli") && (
          <button type="button" data-stk2="uy-suz-temizle" style={stk2Dugme(false, false)} onClick={() => setSuz({ gecerlilik: "gecerli", urun: "", proses: "", kisi: "" })}>Süzgeçleri temizle</button>
        )}
      </div>
      {tum.length > 0 && dizi.length === 0 && <div style={stk2Kutu} data-stk2-uy-suz-bos="1">Süzgece uyan tanım yok.</div>}
      {form && (
        <Stk2UcretTanimFormu form={form} setForm={setForm} urunler={urunler} prosesler={prosesler} araProsesler={araProsesler} ustalar={cariGor ? ustalar : null}
          tanimlaYetkili={tanimlaYetkili} ucretsizYetkili={ucretsizYetkili} mevcut={form.mod === "degistir" ? form.onceki : anahtarTanimi(form)}
          kilitli={kilitli} gonder={formGonder} kapat={() => setForm(null)} urunAd={urunAd} prosesAd={prosesAd} />
      )}
      {kaldir && (
        <div data-stk2-uy-kaldir={kaldir.t.id} style={{ ...stk2Kutu, borderColor: "var(--erp-void)" }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Tanımı kaldır — {kaldir.t.id}</div>
          <div style={{ fontSize: 13, marginBottom: 6 }}>{kaldir.t.durum === "ucretsiz" ? "Ücretsiz" : `Ücretli ${stk2UyTutar(kaldir.t.birim_ucret)}`} ·
            {" "}{stk2UyAd(kaldir.t.proses_ad, kaldir.t.proses_id)}. Kaldırılınca bu kapsam için sonraki teslimler bir alt önceliğe düşer (yoksa ücreti tanımsız doğar).
            Geçmiş teslimlerin ücreti değişmez.</div>
          <div style={{ fontSize: 12 }}>Gerekçe (zorunlu)</div>
          <textarea data-stk2-uy-kaldir-gerekce="1" rows={2} value={kaldir.gerekce} disabled={kilitli} onChange={(e) => setKaldir({ ...kaldir, gerekce: e.target.value })} style={{ ...stk2Girdi, width: "100%" }} />
          <div style={{ marginTop: 6, display: "flex", gap: 8 }}>
            <button type="button" data-stk2="uy-kaldir-onayla" disabled={kilitli || !kaldir.gerekce.trim()} style={stk2Dugme(true, kilitli || !kaldir.gerekce.trim())} onClick={kaldirGonder}>Kaldır</button>
            <button type="button" style={stk2Dugme(false, false)} onClick={() => setKaldir(null)}>Vazgeç</button>
          </div>
        </div>
      )}
      {gecmisAcik && <Stk2UcretGecmis tur="tanim" kimlik={gecmisAcik} kapat={() => setGecmisAcik(null)} />}
      {liste === null && <div style={stk2Kutu}>Tanımlar okunuyor…</div>}
      {liste && liste.hata && <Stk2Ileti ileti={{ tur: "ret", metin: `Tanımlar okunamadı: ${liste.hata}` }} />}
      {dizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
          <thead><tr>{["Öncelik", "Ürün", "Adım", "Kişi", "Durum", "Birim ücret", "Gerekçe", "Oluşturma", "Geçerlilik", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{dizi.map((t) => (
            <tr key={t.id} data-stk2-uy-tanim={t.id} data-stk2-uy-gecerli={t.gecerli ? "1" : "0"} style={t.gecerli ? null : { opacity: 0.6 }}>
              <td style={stk2Hucre}>{STK2_UY_ONCELIK[stk2UyOncelik(t)]}</td>
              <td style={stk2Hucre}>{t.kapsam === "urun" ? stk2UyAd(t.urun_ad, t.urun_id) : "genel"}</td>
              <td style={stk2Hucre}>{t.adim_turu === "ara_proses" ? "Ara proses" : "Proses"}: {stk2UyAd(t.proses_ad, t.proses_id)}</td>
              <td style={stk2Hucre}>{t.cari_id ? stk2UyAd(t.cari_ad, t.cari_id) : "kişiden bağımsız"}</td>
              <td style={stk2Hucre}>{t.durum === "ucretsiz" ? "ücretsiz" : "ücretli"}</td>
              <td style={stk2Hucre} data-stk2-uy-ucret={t.birim_ucret == null ? "" : String(t.birim_ucret)}>{stk2UyTutar(t.birim_ucret)}</td>
              <td style={stk2Hucre}>{t.gerekce || "—"}{t.onceki_id ? ` (önceki: ${t.onceki_id})` : ""}</td>
              <td style={stk2Hucre}>{stk2UyZaman(t.olusturma)}</td>
              <td style={stk2Hucre}>{t.gecerli ? "geçerli" : `geçersiz ${stk2UyZaman(t.gecersiz_zamani)} — ${t.gecersiz_gerekce || ""}`}</td>
              <td style={{ ...stk2Hucre, whiteSpace: "nowrap" }}>
                <button type="button" data-stk2="uy-tanim-gecmis" style={stk2Dugme(false, false)} onClick={() => setGecmisAcik((x) => (x === t.id ? null : t.id))}>Geçmiş</button>
                {t.gecerli && turYetkili(t.durum) && (
                  <button type="button" data-stk2="uy-degistir" disabled={kilitli} style={{ ...stk2Dugme(false, kilitli), marginLeft: 4 }} onClick={() => degistirAc(t)}>Değiştir</button>
                )}
                {t.gecerli && turYetkili(t.durum) && (
                  <button type="button" data-stk2="uy-kaldir" disabled={kilitli} style={{ ...stk2Dugme(false, kilitli), marginLeft: 4 }} onClick={() => { setForm(null); setIleti(null); setKaldir({ t, gerekce: "" }); }}>Kaldır</button>
                )}
              </td>
            </tr>))}</tbody>
        </table>
      )}
    </div>
  );
}

// Yeni / değiştir formu. Kimlikle seçilir (ad gösterim). Değiştirmede anahtar sabittir; yalnız durum / ücret / gerekçe değişir.
function Stk2UcretTanimFormu({ form, setForm, urunler, prosesler, araProsesler, ustalar, tanimlaYetkili, ucretsizYetkili, mevcut, kilitli, gonder, kapat, urunAd, prosesAd }) {
  const f = form;
  const deg = f.mod === "degistir";
  const set = (k, v) => setForm({ ...f, [k]: v });
  const liste = f.adim_turu === "ara_proses" ? araProsesler : prosesler;
  const ucretGecerli = /^\d+([.,]\d{1,4})?$/.test(String(f.birim_ucret).trim()) && Number(String(f.birim_ucret).replace(",", ".")) > 0;
  const durumYetkili = f.durum === "ucretsiz" ? ucretsizYetkili : tanimlaYetkili;
  // Değiştirmek eskisini kaldırmaktır: eski tanımın türünün yetkisi de gerekir (sunucu stk2_ucret_tanimla aynı kuralı uygular).
  const mevcutYetkili = !mevcut || (mevcut.durum === "ucretsiz" ? ucretsizYetkili : tanimlaYetkili);
  const hazir = f.proses_id && (f.kapsam === "genel" || f.urun_id) && durumYetkili && mevcutYetkili && (f.durum === "ucretsiz" || ucretGecerli)
    && (!(mevcut || f.durum === "ucretsiz") || f.gerekce.trim());
  const oncelik = STK2_UY_ONCELIK[stk2UyOncelik({ kapsam: f.kapsam, cari_id: f.cari_id || null })];
  const secOzel = { ...stk2Girdi, minWidth: 220 };
  return (
    <div data-stk2-uy-form={f.mod} style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }}>
      <div style={{ fontWeight: 700, marginBottom: 8 }}>{deg ? `Tanımı değiştir — ${mevcut ? mevcut.id : ""}` : "Yeni ücret tanımı"}</div>
      <div style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: 6, fontSize: 13, alignItems: "center" }}>
        <span>Kapsam</span>
        <select data-stk2-uy-alan="kapsam" value={f.kapsam} disabled={deg || kilitli} style={secOzel} onChange={(e) => setForm({ ...f, kapsam: e.target.value, urun_id: "" })}>
          <option value="genel">Genel (bütün ürünler)</option><option value="urun">Ürüne özel</option>
        </select>
        {f.kapsam === "urun" && <span>Ürün</span>}
        {f.kapsam === "urun" && (
          <select data-stk2-uy-alan="urun" value={f.urun_id} disabled={deg || kilitli} style={secOzel} onChange={(e) => set("urun_id", e.target.value)}>
            <option value="">— seçin —</option>
            {deg && f.urun_id && !(urunler || []).some((u) => u.id === f.urun_id) && <option value={f.urun_id}>{f.urun_id}</option>}
            {(urunler || []).filter((u) => !u.pasif || u.id === f.urun_id).slice().sort((a, b) => String(a.ad).localeCompare(String(b.ad), "tr"))
              .map((u) => <option key={u.id} value={u.id}>{u.ad} · {u.id}</option>)}
          </select>
        )}
        <span>Adım türü</span>
        <select data-stk2-uy-alan="adim_turu" value={f.adim_turu} disabled={deg || kilitli} style={secOzel} onChange={(e) => setForm({ ...f, adim_turu: e.target.value, proses_id: "" })}>
          <option value="proses">Proses</option><option value="ara_proses">Ara proses</option>
        </select>
        <span>{f.adim_turu === "ara_proses" ? "Ara proses" : "Proses"}</span>
        <select data-stk2-uy-alan="proses" value={f.proses_id} disabled={deg || kilitli} style={secOzel} onChange={(e) => set("proses_id", e.target.value)}>
          <option value="">— seçin —</option>
          {deg && f.proses_id && !liste.some((p) => p.id === f.proses_id) && <option value={f.proses_id}>{f.proses_id}</option>}
          {liste.filter((p) => p && p.id).map((p) => <option key={p.id} value={p.id}>{p.ad} · {p.id}</option>)}
        </select>
        <span>Kişi</span>
        {ustalar ? (
          <select data-stk2-uy-alan="kisi" value={f.cari_id} disabled={deg || kilitli} style={secOzel} onChange={(e) => set("cari_id", e.target.value)}>
            <option value="">Kişiden bağımsız</option>
            {deg && f.cari_id && !ustalar.some((u) => u.id === f.cari_id) && <option value={f.cari_id}>{f.cari_id}</option>}
            {ustalar.map((u) => <option key={u.id} value={u.id}>{u.unvan} · {u.id}</option>)}
          </select>
        ) : (
          <span data-stk2-uy-alan="kisi-yok" style={{ color: "var(--erp-text-2)" }}>{deg && f.cari_id ? f.cari_id : "Kişiden bağımsız"} (kişiye özel tanım için cari görüntüleme yetkisi gerekir)</span>
        )}
        <span>Durum</span>
        <select data-stk2-uy-alan="durum" value={f.durum} disabled={kilitli} style={secOzel} onChange={(e) => setForm({ ...f, durum: e.target.value, birim_ucret: "" })}>
          {tanimlaYetkili && <option value="ucretli">Ücretli</option>}
          {ucretsizYetkili && <option value="ucretsiz">Ücretsiz (ayrı yetki)</option>}
        </select>
        {f.durum === "ucretli" && <span>Birim ücret (TRY)</span>}
        {f.durum === "ucretli" && <input data-stk2-uy-alan="birim_ucret" value={f.birim_ucret} disabled={kilitli} style={stk2Girdi} onChange={(e) => set("birim_ucret", e.target.value)} placeholder="ör. 12,50" />}
        <span>Gerekçe{mevcut || f.durum === "ucretsiz" ? " (zorunlu)" : ""}</span>
        <textarea data-stk2-uy-alan="gerekce" rows={2} value={f.gerekce} disabled={kilitli} style={{ ...stk2Girdi, width: "100%" }} onChange={(e) => set("gerekce", e.target.value)} />
      </div>
      <div data-stk2-uy-onizleme="1" style={{ fontSize: 12, margin: "8px 0" }}>
        Öncelik basamağı: <b>{oncelik}</b>.{" "}
        {mevcut
          ? <>Bu kapsamda geçerli tanım var (<span data-stk2-uy-onceki={mevcut.id}>{mevcut.id}</span>: {mevcut.durum === "ucretsiz" ? "ücretsiz" : stk2UyTutar(mevcut.birim_ucret)}); kaydedince o tanım gerekçeyle geçersiz kılınır, yerine bu yazılır. Sunucu ekranın gördüğü tanımı karşılaştırır: arada değiştiyse kaydetmez.</>
          : <>Bu kapsamda geçerli tanım yok; yeni tanım yazılır.</>}
        {!mevcutYetkili && <span data-stk2-uy-mevcut-yetkisiz="1"> Mevcut tanım {mevcut.durum === "ucretsiz" ? "ücretsiz; değiştirmek için ücretsiz doğrulama" : "ücretli; değiştirmek için ücret tanımlama"} yetkisi gerekir.</span>}
        {" "}Seçim: {f.kapsam === "urun" ? `«${urunAd(f.urun_id) || f.urun_id || "?"}» ürünü` : "bütün ürünler"} · «{prosesAd(f.adim_turu, f.proses_id) || f.proses_id || "?"}» · sonraki teslimler.
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" data-stk2="uy-kaydet" disabled={!hazir || kilitli} style={stk2Dugme(true, !hazir || kilitli)} onClick={gonder}>{mevcut ? "Değiştir" : "Kaydet"}</button>
        <button type="button" style={stk2Dugme(false, false)} onClick={kapat}>Vazgeç</button>
      </div>
    </div>
  );
}

// ════════════════ E3 — Ücreti açık teslimler ════════════════
function Stk2UcretAcikTeslimler({ gorYetkili, tamamlaYetkili, ucretsizYetkili }) {
  const cakismaYetkili = gorYetkili && (tamamlaYetkili || ucretsizYetkili);
  const [bolum, setBolum] = useState("tanimsiz");
  const [liste, setListe] = useState(null);
  const [ileti, setIleti] = useState(null);
  const [acik, setAcik] = useState(null);     // { k, islem: "tamamla" | "ucretsiz" | "coz", birim, gerekce, aday }
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [belirsiz] = useStk2UcretYonBelirsiz();
  const [cevrimici, setCevrimici] = useStk2Cevrimici();
  const kilitli = !!belirsiz || gonderiliyor || !cevrimici;

  const oku = useCallback(async (b) => {
    setListe(null);
    try { const r = await stk2Rpc("stk2_iscilik_kayitlari", { p_durum: b }); setListe(Array.isArray(r) ? r : []); }
    catch (e) { setListe({ hata: String(e.message || e).slice(0, 300) }); }
  }, []);
  useEffect(() => { oku(bolum); }, [bolum, oku]);

  const sonucIsle = async (r, kayit) => {
    if (r.durum === "dogrulanamadi") { setIleti({ tur: "ret", metin: stk2DogrulamaKesinDegilMetni(r.kod, kayit.istek, r.metin) }); return; }
    if (r.durum === "belirsiz") {
      setIleti({ tur: "belirsiz", metin: `Sonuç belirsiz: sunucu yanıtı gelmedi, işlem yapılmış OLABİLİR. Yeniden göndermeyin — "Sonucu doğrula" aynı işlem kimliğini (${kayit.istek}) ve aynı içeriği gönderir.` });
      return;
    }
    setAcik(null);
    if (r.durum === "ok") setIleti({ tur: "ok", metin: `${kayit.ok} (işlem kimliği ${kayit.istek}).` });
    else setIleti({ tur: "ret", metin: stk2UcretRetMetni(r, "kayıt artık bu durumda değil (başka bir kullanıcı / cihaz önce işlemiş olabilir) ya da ekranın gördüğü değer güncel değil.") });
    await oku(bolum);
  };
  const gonder = async (rpc, p, etiket, okMetni) => {
    if (belirsiz || gonderiliyor) return;
    if (!stk2CevrimiciMi()) { setCevrimici(false); return; }
    const kayit = { rpc, istek: p.istek, govde: JSON.stringify({ p }), etiket, zaman: new Date().toISOString(), ok: okMetni };
    const engel = stk2UcretYonBelirsizAl(kayit);
    if (engel) { setIleti({ tur: "ret", metin: stk2UcretYonEngelMetni(engel) }); return; }
    setGonderiliyor(true);
    try { await sonucIsle(await stk2UcretYonGonder(kayit), kayit); } finally { setGonderiliyor(false); }
  };
  const belirsizCoz = async () => {
    const k = stk2UcretYonBelirsizOku() || belirsiz;
    if (!k || gonderiliyor) return;
    if (!stk2CevrimiciMi()) { setCevrimici(false); return; }
    setGonderiliyor(true);
    try { await sonucIsle(await stk2UcretYonGonder(k, true), { ...k, ok: k.ok || "İşlem sonucu doğrulandı" }); } finally { setGonderiliyor(false); }
  };

  const kaydet = () => {
    const a = acik, k = a.k;
    const et = `${k.proses_ad || k.proses_id} · ${k.personel_ad || k.personel_id} · ${k.adet} adet`;
    if (a.islem === "tamamla") {
      gonder("stk2_iscilik_tamamla", { istek: uid("stk2m"), kayit_id: k.id, birim_ucret: String(a.birim).trim().replace(",", "."), gerekce: a.gerekce.trim() },
        `Ücret tamamlama · ${et}`, `Teslim ücretle tamamlandı (kayıt ${k.id}; tutarı sunucu hesapladı)`);
    } else if (a.islem === "ucretsiz") {
      gonder("stk2_iscilik_ucretsiz_dogrula", { istek: uid("stk2z"), kayit_id: k.id, gerekce: a.gerekce.trim() },
        `Ücretsiz doğrulama · ${et}`, `Teslim ücretsiz doğrulandı (kayıt ${k.id}; hakedişe girmez)`);
    } else {
      const ad = (k.cakisma_adaylar || []).find((x) => x.tanim_id === a.aday);
      const p = { istek: uid("stk2c"), kayit_id: k.id, tanim_id: a.aday, gerekce: a.gerekce.trim() };
      if (ad && ad.durum === "ucretli") p.birim_ucret = ad.birim_ucret;   // görülen değer AYNEN yankılanır (sunucu teslim anı değeriyle karşılaştırır)
      gonder("stk2_iscilik_cakisma_coz", p, `Çakışma çözümü · ${et}`, `Çakışma çözüldü (kayıt ${k.id}, seçilen tanım ${a.aday}; teslim anındaki değerle)`);
    }
  };

  const dizi = Array.isArray(liste) ? liste : [];
  const bolumler = [["tanimsiz", "Ücreti tanımsız"], ...(cakismaYetkili ? [["cakismali", "Çakışmalı"]] : [])];
  return (
    <div data-stk2-uy="acik">
      <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)", background: "var(--erp-info-tint)" }}>
        Teslim anında ücreti bulunamayan (tanımsız) ya da birden çok tanıma uyan (çakışmalı) teslimler. Her kayıt TEK TEK, gerekçeyle kapanır; toplu işlem yoktur.
        Tutarı sunucu hesaplar. Çakışma yalnız teslim anındaki adaylardan, teslim anındaki değeriyle çözülür (sonradan değişen tanım eski teslimi etkilemez).
      </div>
      <Stk2UcretYonSeritler belirsiz={belirsiz} cevrimici={cevrimici} gonderiliyor={gonderiliyor} coz={belirsizCoz} />
      <div data-stk2-uy-ileti="1"><Stk2Ileti ileti={ileti} onKapat={() => setIleti(null)} /></div>
      <div style={{ marginBottom: 8, display: "flex", gap: 6 }}>
        {bolumler.map(([b, ad]) => (
          <button key={b} type="button" data-stk2-uy-bolum={b} style={stk2Dugme(bolum === b, false)} onClick={() => { setAcik(null); setBolum(b); }}>{ad}</button>
        ))}
        <button type="button" data-stk2="uy-acik-yenile" style={stk2Dugme(false, false)} onClick={() => oku(bolum)}>Listeyi yenile</button>
        <span style={{ fontSize: 12, color: "var(--erp-text-2)", alignSelf: "center" }} data-stk2-uy-acik-sayi={dizi.length}>{dizi.length} kayıt</span>
      </div>
      {liste === null && <div style={stk2Kutu}>Kayıtlar okunuyor…</div>}
      {liste && liste.hata && <Stk2Ileti ileti={{ tur: "ret", metin: `Kayıtlar okunamadı: ${liste.hata}` }} />}
      {Array.isArray(liste) && dizi.length === 0 && <div style={stk2Kutu} data-stk2-uy-bos="1">Bu bölümde açık teslim yok.</div>}
      {dizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
          <thead><tr>{["Teslim", "Sipariş", "Ürün", "Adım", "Usta", "Adet", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{dizi.map((k) => (
            <tr key={k.id} data-stk2-uy-kayit={k.id} data-stk2-uy-durum={k.durum}>
              <td style={stk2Hucre}>{stk2UyZaman(k.olusturma)}</td>
              <td style={stk2Hucre}>{k.siparis_no || "—"} · {k.uretim_id}</td>
              <td style={stk2Hucre}>{stk2UyAd(k.urun_ad, k.urun_id)}</td>
              <td style={stk2Hucre}>{k.adim_turu === "ara_proses" ? "Ara proses" : "Proses"}: {stk2UyAd(k.proses_ad, k.proses_id)}<Stk2UyIsaret k={k} /></td>
              <td style={stk2Hucre}>{stk2UyAd(k.personel_ad, k.personel_id)}{k.usta_rol ? ` (${k.usta_rol})` : ""}</td>
              <td style={stk2Hucre}>{stk2Sayi(String(k.adet))}</td>
              <td style={{ ...stk2Hucre, whiteSpace: "nowrap" }}>
                {k.durum === "tanimsiz" && tamamlaYetkili && (
                  <button type="button" data-stk2="uy-tamamla-ac" disabled={kilitli} style={stk2Dugme(false, kilitli)} onClick={() => { setIleti(null); setAcik({ k, islem: "tamamla", birim: "", gerekce: "" }); }}>Ücretle tamamla</button>
                )}
                {k.durum === "tanimsiz" && ucretsizYetkili && (
                  <button type="button" data-stk2="uy-ucretsiz-ac" disabled={kilitli} style={{ ...stk2Dugme(false, kilitli), marginLeft: 4 }} onClick={() => { setIleti(null); setAcik({ k, islem: "ucretsiz", gerekce: "" }); }}>Ücretsiz doğrula</button>
                )}
                {k.durum === "cakismali" && cakismaYetkili && (
                  <button type="button" data-stk2="uy-coz-ac" disabled={kilitli} style={stk2Dugme(false, kilitli)} onClick={() => { setIleti(null); setAcik({ k, islem: "coz", aday: "", gerekce: "" }); }}>Çakışmayı çöz</button>
                )}
              </td>
            </tr>))}</tbody>
        </table>
      )}
      {acik && <Stk2UcretAcikPanel acik={acik} setAcik={setAcik} kilitli={kilitli} tamamlaYetkili={tamamlaYetkili} ucretsizYetkili={ucretsizYetkili} kaydet={kaydet} />}
    </div>
  );
}

// Adayın bugünkü durumu (sunucu cakisma_bugun). Yerine yazılan tanımın değeri "bugünkü geçerli tanım" olarak gösterilir, çözümde KULLANILMAZ.
const stk2UyBugun = (bg) => {
  if (!bg) return "—";
  if (bg.durum === "gecerli") return "hâlâ geçerli (değeri teslimdekiyle aynı tanım)";
  if (bg.durum === "kaldirildi") return `sonradan kaldırıldı ${stk2UyZaman(bg.gecersiz_zamani)}${bg.gecersiz_gerekce ? ` — ${bg.gecersiz_gerekce}` : ""}`;
  if (bg.durum === "degistirildi") return `sonradan değiştirildi ${stk2UyZaman(bg.gecersiz_zamani)} → yerine ${bg.yerine_id}: ${bg.yerine_durum === "ucretsiz" ? "ücretsiz" : `ücretli ${stk2UyTutar(bg.yerine_birim_ucret)}`}${bg.yerine_gecerli ? "" : " (o da artık geçerli değil)"} — bu teslime UYGULANMAZ`;
  return "tanım bulunamadı";
};
function Stk2UcretAcikPanel({ acik, setAcik, kilitli, tamamlaYetkili, ucretsizYetkili, kaydet }) {
  const k = acik.k;
  const ucretGecerli = /^\d+([.,]\d{1,4})?$/.test(String(acik.birim || "").trim()) && Number(String(acik.birim).replace(",", ".")) > 0;
  const adaylar = k.cakisma_adaylar || [];
  const secili = adaylar.find((x) => x.tanim_id === acik.aday);
  const adayYetkili = (x) => (x.durum === "ucretli" ? tamamlaYetkili : ucretsizYetkili);
  const hazir = acik.gerekce && acik.gerekce.trim() && (acik.islem === "tamamla" ? ucretGecerli : acik.islem === "ucretsiz" ? true : !!(secili && adayYetkili(secili)));
  const baslik = acik.islem === "tamamla" ? "Ücretle tamamla" : acik.islem === "ucretsiz" ? "Ücretsiz doğrula" : "Çakışmayı çöz";
  return (
    <div data-stk2-uy-panel={acik.islem} data-stk2-uy-panel-kayit={k.id} style={{ ...stk2Kutu, borderColor: "var(--erp-accent)", marginTop: 12 }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>{baslik} — tek kayıt</div>
      <div style={{ fontSize: 13, marginBottom: 8 }}>
        Kayıt {k.id} · sipariş {k.siparis_no || "—"} · {stk2UyAd(k.urun_ad, k.urun_id)} · {stk2UyAd(k.proses_ad, k.proses_id)}<Stk2UyIsaret k={k} /> · usta {stk2UyAd(k.personel_ad, k.personel_id)} · {stk2Sayi(String(k.adet))} adet
      </div>
      {acik.islem === "tamamla" && (
        <div style={{ marginBottom: 8, fontSize: 13 }}>
          Birim ücret (TRY): <input data-stk2-uy-birim="1" value={acik.birim} disabled={kilitli} style={stk2Girdi} onChange={(e) => setAcik({ ...acik, birim: e.target.value })} />
          <div style={{ fontSize: 12, marginTop: 4 }}>Yalnız bu teslim için yazılır; ücret tanımı oluşturmaz. Tutarı (adet × birim ücret) sunucu hesaplar ve sabitler.</div>
        </div>
      )}
      {acik.islem === "ucretsiz" && <div style={{ fontSize: 12, marginBottom: 8 }}>Teslim «ücretsiz — kapandı» olur; hakedişe ya da sıfır tutarlı cari satırına girmez.</div>}
      {acik.islem === "coz" && (
        <div style={{ marginBottom: 8 }} data-stk2-uy-adaylar={adaylar.length}>
          <div style={{ fontSize: 12, marginBottom: 4 }}>Çözüm YALNIZ teslim anındaki adaylardan ve YALNIZ teslim anındaki değerle yapılır. Sağdaki "bugünkü durum" yalnız bilgidir:
            aday sonradan değiştirilmiş ya da kaldırılmış olsa da seçilirse teslim anındaki değer yazılır; bugünkü değer bu teslime uygulanmaz. Yeni ücret yazılamaz.</div>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
            <thead><tr>{["", "Aday tanım", "Teslim anındaki değer (çözümde kullanılır)", "Bugünkü durum (yalnız bilgi)"].map((h, i) => <th key={i} style={stk2Hucre}>{h}</th>)}</tr></thead>
            <tbody>{adaylar.map((x) => {
              const bg = (k.cakisma_bugun || []).find((z) => z.tanim_id === x.tanim_id);
              return (
                <tr key={x.tanim_id} data-stk2-uy-aday-satir={x.tanim_id} style={{ opacity: adayYetkili(x) ? 1 : 0.5 }}>
                  <td style={stk2Hucre}>
                    <input type="radio" name={`uy-aday-${k.id}`} data-stk2-uy-aday={x.tanim_id} checked={acik.aday === x.tanim_id} disabled={kilitli || !adayYetkili(x)}
                      onChange={() => { if (adayYetkili(x)) setAcik({ ...acik, aday: x.tanim_id }); }} />
                  </td>
                  <td style={stk2Hucre}>{x.tanim_id}{adayYetkili(x) ? "" : <div style={{ fontSize: 11 }} data-stk2-uy-aday-yetkisiz="1">seçilemez — bu aday için {x.durum === "ucretsiz" ? "ücretsiz doğrulama" : "tamamlama"} yetkisi gerekir</div>}</td>
                  <td style={stk2Hucre} data-stk2-uy-aday-teslim={x.durum === "ucretsiz" ? "ucretsiz" : String(x.birim_ucret)}>{x.durum === "ucretsiz" ? "ücretsiz" : `ücretli ${stk2UyTutar(x.birim_ucret)}`}</td>
                  <td style={stk2Hucre} data-stk2-uy-aday-bugun={bg ? bg.durum : ""}>{stk2UyBugun(bg)}</td>
                </tr>);
            })}</tbody>
          </table>
        </div>
      )}
      <div style={{ fontSize: 12 }}>Gerekçe (zorunlu)</div>
      <textarea data-stk2-uy-gerekce="1" rows={2} value={acik.gerekce} disabled={kilitli} style={{ ...stk2Girdi, width: "100%" }} onChange={(e) => setAcik({ ...acik, gerekce: e.target.value })} />
      <div style={{ marginTop: 6, display: "flex", gap: 8 }}>
        <button type="button" data-stk2="uy-acik-kaydet" disabled={!hazir || kilitli} style={stk2Dugme(true, !hazir || kilitli)} onClick={kaydet}>{baslik}</button>
        <button type="button" style={stk2Dugme(false, false)} onClick={() => setAcik(null)}>Vazgeç</button>
      </div>
    </div>
  );
}

// ════════════════ E4 — İşçilik kayıtları (salt okur) ════════════════
const STK2_UY_DURUM = { sabit: "ücret sabit", ucretsiz: "ücretsiz", tanimsiz: "ücreti tanımsız", cakismali: "çakışmalı" };
function Stk2IscilikKayitlari({ gorYetkili }) {
  const [durum, setDurum] = useState("");
  const [uretim, setUretim] = useState("");
  const [iptal, setIptal] = useState(false);
  const [liste, setListe] = useState(null);
  const [gecmisAcik, setGecmisAcik] = useState(null);
  const oku = useCallback(async () => {
    setListe(null);
    try {
      const r = await stk2Rpc("stk2_iscilik_kayitlari", { p_durum: durum || null, p_uretim: uretim.trim() || null, p_iptal: iptal });
      setListe(Array.isArray(r) ? r : []);
    } catch (e) { setListe({ hata: String(e.message || e).slice(0, 300) }); }
  }, [durum, uretim, iptal]);
  useEffect(() => { oku(); }, [durum, iptal]);   // eslint-disable-line — üretim süzgeci "Uygula" ile
  const dizi = Array.isArray(liste) ? liste : [];
  const toplam = gorYetkili ? dizi.filter((k) => k.hakedise_uygun && k.tutar != null).reduce((s, k) => stk2Topla(s, String(k.tutar)) || s, "0") : null;
  return (
    <div data-stk2-uy="iscilik">
      <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)", background: "var(--erp-info-tint)" }}>
        Teslimlerde sabitlenen işçilik kayıtları (salt okur). {gorYetkili ? "Birim ücret, tutar ve kaynak tanım görünür." : "Ücret görme yetkiniz olmadığı için birim ücret, tutar ve kaynak tanım gösterilmez."}
        {" "}«Hakedişe uygun» yalnız iptal olmamış, ücreti sabit kayıttır; hakediş taslağı bu dilimde yoktur.
      </div>
      <div style={{ marginBottom: 8, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
        <select data-stk2-uy-suz="durum" value={durum} style={stk2Girdi} onChange={(e) => setDurum(e.target.value)}>
          <option value="">Bütün durumlar</option>{Object.entries(STK2_UY_DURUM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input data-stk2-uy-suz="uretim" value={uretim} placeholder="Üretim kimliği" style={stk2Girdi} onChange={(e) => setUretim(e.target.value)} />
        <button type="button" data-stk2="uy-isc-uygula" style={stk2Dugme(false, false)} onClick={oku}>Uygula</button>
        <label><input type="checkbox" data-stk2-uy-suz="iptal" checked={iptal} onChange={(e) => setIptal(e.target.checked)} /> İptal edilenler dahil</label>
        <span style={{ color: "var(--erp-text-2)" }} data-stk2-uy-isc-sayi={dizi.length}>{dizi.length} kayıt{toplam != null ? ` · hakedişe uygun toplam ${stk2UyTutar(toplam)}` : ""}</span>
      </div>
      {gecmisAcik && <Stk2UcretGecmis tur="iscilik" kimlik={gecmisAcik} kapat={() => setGecmisAcik(null)} />}
      {liste === null && <div style={stk2Kutu}>Kayıtlar okunuyor…</div>}
      {liste && liste.hata && <Stk2Ileti ileti={{ tur: "ret", metin: `Kayıtlar okunamadı: ${liste.hata}` }} />}
      {dizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
          <thead><tr>{["Teslim", "Sipariş", "Ürün", "Adım", "Usta", "Adet", "Durum", "Kaynak", ...(gorYetkili ? ["Birim ücret", "Tutar", "Tanım"] : []), "Hakedişe uygun", ...(gorYetkili ? [""] : [])].map((h, i) => <th key={i} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{dizi.map((k) => (
            <tr key={k.id} data-stk2-uy-isc={k.id} data-stk2-uy-isc-durum={k.durum} style={k.iptal ? { opacity: 0.6 } : null}>
              <td style={stk2Hucre}>{stk2UyZaman(k.olusturma)}{k.iptal ? " (iptal)" : ""}</td>
              <td style={stk2Hucre}>{k.siparis_no || "—"} · {k.uretim_id}</td>
              <td style={stk2Hucre}>{stk2UyAd(k.urun_ad, k.urun_id)}</td>
              <td style={stk2Hucre}>{k.adim_turu === "ara_proses" ? "Ara proses" : "Proses"}: {stk2UyAd(k.proses_ad, k.proses_id)}<Stk2UyIsaret k={k} /></td>
              <td style={stk2Hucre}>{stk2UyAd(k.personel_ad, k.personel_id)}</td>
              <td style={stk2Hucre}>{stk2Sayi(String(k.adet))}</td>
              <td style={stk2Hucre}>{STK2_UY_DURUM[k.durum] || k.durum}</td>
              <td style={stk2Hucre}>{k.kaynak || "—"}</td>
              {gorYetkili && <td style={stk2Hucre} data-stk2-uy-isc-birim={k.birim_ucret == null ? "" : String(k.birim_ucret)}>{stk2UyTutar(k.birim_ucret)}</td>}
              {gorYetkili && <td style={stk2Hucre} data-stk2-uy-isc-tutar={k.tutar == null ? "" : String(k.tutar)}>{stk2UyTutar(k.tutar)}</td>}
              {gorYetkili && <td style={stk2Hucre}>{k.tanim_id || (k.cakisma_tanimlar ? `adaylar: ${k.cakisma_tanimlar.join(", ")}` : "—")}</td>}
              <td style={stk2Hucre}>{k.hakedise_uygun ? "evet" : "hayır"}</td>
              {gorYetkili && <td style={stk2Hucre}><button type="button" data-stk2="uy-isc-gecmis" style={stk2Dugme(false, false)} onClick={() => setGecmisAcik((x) => (x === k.id ? null : k.id))}>Geçmiş</button></td>}
            </tr>))}</tbody>
        </table>
      )}
    </div>
  );
}
