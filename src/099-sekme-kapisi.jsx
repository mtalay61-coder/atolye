// =============================================================================================
// TEK SEKME KAPISI (v1.744.172, açık madde Ç3 — kullanıcı, 5 Aralık: "Çok sekmede aynı bekleyen işlemin iki kez gönderilmesini ve aynı
// üretime iki sekmeden işlem yapılmasını hedefli testle doğrula"; "veri kaybı … ihtimali varsa kapat").
//
// SORUN (ölçüldü, test/inceleme/ekran-yanit-kaybi.js Ç3): bekleyen kayıt defteri, uçuş işareti ve yazım kayıtları (025) tarayıcının
// yerel deposunda — aynı adresteki BÜTÜN sekmeler için tek kopya. Fark belleği ve tablo yazma kuyruğu (040) ise sekme başına. A sekmesi
// üretim teslimini yaptı, ana satır yazması yoldayken B sekmesi başka bir üretimi teslim etti: B'nin başarılı yazması (`_yazmaBitti`)
// "uretim" tablosunun defterini, uçuş işaretini ve yazım kayıtlarını TOPTAN sildi — A'nın ön kaydı da gitti. A kapanıp açılınca
// gönderilecek bir şey kalmadı: sunucuda fiş, stok ve atama var, üretim kartı "Kesim / adım açık" (kalıcı). Çakışma yolundaki defter geri
// kurulumu (040 `oncekiDefter`) da aradaki başka sekmenin kaydını ezebiliyor. Defterleri sekme başına sahiplikle yamamak beş ayrı yeri
// değiştirir ve her biri yeni bir yarış penceresi bırakır.
// ÇÖZÜM: uygulama aynı tarayıcıda AYNI ANDA TEK SEKMEDE çalışır. Tarayıcının kilit servisi (`navigator.locks`) sekme kapanınca — çökse
// de — kilidi kendisi bırakır; elle temizlenecek bayat işaret kalmaz. Kilidi alamayan sekme uygulamayı HİÇ başlatmaz (yükleme, yoklama,
// dakikalık gönderim çalışmaz; firma kapısı gibi bileşenin dışında): yalnız açıklama ekranı. Öteki sekme kapanınca bekleyen istek kilidi
// alır ve uygulama kendiliğinden açılır (o an açılış, öteki sekmenin bıraktığı bekleyen kayıtları normal yoldan gönderir — 090).
// "Burada devam et" düğmesi BİLEREK yok: öteki sekmenin yolda olan yazması varken kilidi devretmek tam olarak kapatılan yarışı açardı.
// Kilit servisi olmayan tarayıcıda (çok eski, güvenli olmayan adres) kapı açık kalır — eski davranış; konsola bir kez yazılır.
// =============================================================================================
const SEKME_KILIDI_ADI = "atolye-erp-tek-sekme";

function SekmeKapisi({ children }) {
  // "bekliyor": kilit soruluyor (ilk çizim, çok kısa) · "acik": bu sekme çalışıyor · "kilitli": başka sekme açık.
  const [durum, setDurum] = useState(() => {
    try { return typeof navigator !== "undefined" && navigator.locks && typeof navigator.locks.request === "function" ? "bekliyor" : "acik"; }
    catch (e) { return "acik"; }
  });
  useEffect(() => {
    if (durum !== "bekliyor") return undefined;
    let iptal = false;
    let birak = null;
    // Kilit, döndürülen söz çözülene kadar tutulur; sekme kapanınca tarayıcı bırakır. `birak` yalnız bileşen sökülürse (sayfa kapanmadan,
    // ör. firma çıkışı) kullanılır.
    const tut = () => new Promise((coz) => { birak = coz; });
    const al = (secenek) => navigator.locks.request(SEKME_KILIDI_ADI, secenek, (kilit) => {
      if (!kilit) return null;          // ifAvailable: başka sekmede
      if (iptal) return null;
      setDurum("acik");
      return tut();
    });
    (async () => {
      try {
        // Önce beklemeden sor: yenileme anında eski belgenin kilidi bir an daha durabilir — o durumda aşağıdaki bekleyen istek alır.
        let alindi = false;
        await navigator.locks.request(SEKME_KILIDI_ADI, { ifAvailable: true }, (kilit) => {
          if (!kilit || iptal) return null;
          alindi = true;
          setDurum("acik");
          return tut();
        }).catch(() => {});
        if (alindi || iptal) return;
      } catch (e) { /* aşağıda */ }
      if (iptal) return;
      // Kilit başka sekmede: ekran söylenir, kilit boşalınca kendiliğinden alınır.
      setDurum((d) => (d === "acik" ? d : "kilitli"));
      try { await al({}); } catch (e) {
        // Kilit servisi hata verdi (ör. opak köken): kapı açılır — eski davranış.
        console.warn("Tek sekme kilidi kullanılamadı; kapı açık:", e && e.message);
        if (!iptal) setDurum("acik");
      }
    })();
    return () => { iptal = true; if (birak) birak(); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps — yalnız ilk açılışta
  if (durum === "acik") return children;
  if (durum === "bekliyor") return null;
  return (
    <div data-sekme-kilidi="1" role="alertdialog" aria-modal="true"
      style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
        background: "var(--erp-bg, #F6F1EA)" }}>
      <div style={{ background: "#fff", borderRadius: 12, padding: "22px 24px", maxWidth: 460, width: "100%", textAlign: "center",
        boxShadow: "0 10px 40px rgba(0,0,0,.18)", fontFamily: "inherit" }}>
        <div style={{ fontSize: 40, lineHeight: 1 }}>🗂️</div>
        <div style={{ fontSize: 18, fontWeight: 800, margin: "10px 0 6px" }}>Uygulama başka bir sekmede açık</div>
        <div style={{ fontSize: 13, color: "#5b5047", lineHeight: 1.6 }}>
          Kayıtlar karışmasın diye uygulama bu tarayıcıda aynı anda tek sekmede (ya da tek pencerede) çalışır — iki sekme birbirinin
          gönderilmeyi bekleyen kayıtlarını silebiliyordu. Öteki sekmeyi kapatın; bu sekme kendiliğinden açılacak.
        </div>
      </div>
    </div>
  );
}
