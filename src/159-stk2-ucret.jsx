// ─────────────── A4-1E / E1 — Ücret önerisi doğrulama (YALNIZ YEREL DAL; 230 §2 E1) ───────────────
// Kullanıcı (13 Aralık, 1-E turu): "Ardından yalnız E1 güvenli öneri doğrulama ekranını yerelde uygula. Yetkisiz erişim, değişmiş öneri, yanıt
// kaybı ve iki kullanıcının aynı öneriyi onaylamasını sına. Sonuç kesinleşmeden yeniden onay çift tanım oluşturmasın." ve "Üç doğrulama kutusu
// tek başına güvence değil; esas güvence görülen kaydın sunucuda aynı içerikle doğrulanması olsun."
//
// NE YAPAR: eski ücret alanlarından (ürün proses ücretleri, ürüne özel ara ücretler, ara proses tanım ücretleri) sunucunun ürettiği önerileri
// listeler; kullanıcı TEK bir öneriyi açar, içeriğini görür, doğrular, gerekçe yazar ve onaylar → sunucu ücretli, kişisiz bir ücret tanımı
// yazar (yalnız SONRAKİ teslimler). Eski alanı değiştirmez; geçmiş teslimlere dokunmaz.
//
// GÜVENCENİN YERİ SUNUCU: ekran, listeden aldığı `icerik` nesnesini (ürün kimliği + adı + birimi, adım türü, proses kimliği + adı, birim ücret,
// para birimi, kapsam, kişi, geçerlilik, eski kaynak / anahtar / değer, mevcut tanım) HİÇ DEĞİŞTİRMEDEN `gorulen` olarak geri gönderir. Sunucu
// öneriyi danışma kilidi altında yeniden hesaplar; tek alan farklıysa M2422 (bayat) — kayıt yapılmaz, ekran listeyi yeniden okur, kullanıcı yeni
// içeriği görüp yeniden karar verir. Ekrandaki ad / ücret / birim BU nesneden çizilir (başka kaynaktan değil): gösterilen = gönderilen = sunucuda
// karşılaştırılan. Doğrulama kutuları yalnız ekran düzeyi dikkat adımıdır; sunucuya gitmez (biçim doğrulaması dışında — aşağıda).
//
// ADLAR: ürün / proses adları yalnız bu listenin sunucu yanıtından gelir (`stk2_ucret_tasima_onerileri`, ucret.gor). Ekran ürünler / Tanımlar /
// cariler tablolarını ad için indirmez (kullanıcı: "geniş mali tablolar indirilmesin").
//
// BİÇİM EŞLEMESİ (kullanıcı kararı Q3): eski ad hedef prosesle yalnız boşluk / büyük-küçük harf farkıyla TEK adayla eşleştiyse öneri
// onaylanabilir, ama yalnız AYRI ve açık bir "biçim farkını doğruladım" işaretiyle; bu işaret sunucuya `bicim_farki_onay: true` olarak gider ve
// sunucu tanımın kaynak izine "[biçim farkı kullanıcıca doğrulandı]" yazar. Birden çok aday varsa sınıf `belirsiz` — onay yok.
//
// TEK YETKİLİ (Q4): ikinci kişi onayı yok; gerekçe zorunlu, işlem izi sunucuda (tanımın gerekçesi + öneri kaynağı + istek kimliği).
//
// YANIT KAYBI: istek kimliği ve yük göndermeden ÖNCE tarayıcıya yazılır (STK2_UCRET_BELIRSIZ_ANAHTAR). Yanıt gelmezse bütün onay düğmeleri
// kilitlenir; tek çıkış "Sonucu doğrula": AYNI istek + AYNI yük yeniden gönderilir. Sunucu istek defteri (stk2_ucret_istek + danışma kilidi)
// ilk işlem yazıldıysa İLK sonucu döndürür, yazılmadıysa bir kez yazar ya da güncel durumla reddeder (ör. başka kullanıcı arada onayladıysa
// M2422). Yeni istek kimliğiyle yeniden deneme YOK; kayıt yalnız kesin sonuçla (başarı ya da kodlu ret) silinir.
//
// KAPSAM DIŞI (230 §8 + kullanıcı): toplu / çoklu onay, otomatik sıradaki, açılışta yazma, E2–E4, eski alanların gizlenmesi, canlıdaki adayların
// onaylanması. Yetki düzenleyicisi ucret anahtarlarını 1-E kapanış turunda aldı (159-stk2-kabul, Stk2YetkiEki); karar yine sunucuda.

const STK2_UCRET_BELIRSIZ_ANAHTAR = "stk2:ucret-belirsiz";
function stk2UcretBelirsizOku() {
  try { const x = JSON.parse(localStorage.getItem(stk2SahipliAnahtar(STK2_UCRET_BELIRSIZ_ANAHTAR)) || "null"); return x && x.istek && x.govde ? x : null; } catch (e) { return null; }
}
function stk2UcretBelirsizYaz(x) {
  try { if (x) localStorage.setItem(stk2SahipliAnahtar(STK2_UCRET_BELIRSIZ_ANAHTAR), JSON.stringify(x)); else localStorage.removeItem(stk2SahipliAnahtar(STK2_UCRET_BELIRSIZ_ANAHTAR)); } catch (e) { /* yazılamazsa durum bellekte kalır */ }
}

// Sınıf sırası ve açıklaması (230 §2 E1). Onaylanabilir gruplar önce; diğerleri gizlenmez, açılabilir.
const STK2_UCRET_SINIF = [
  ["tek_aday", "Tek aday (tam eşleşme)", "Eski anahtar tek bir hedefle birebir eşleşti. Yine de tutarı ve kapsamı tek tek doğrulayın."],
  ["tek_aday_bicim", "Tek aday — yalnız biçim farkı", "Eski ad hedefle yalnız boşluk / büyük-küçük harf farkıyla eşleşti; onay için biçim farkını ayrıca doğrulamanız gerekir."],
  ["belirsiz", "Birden çok aday", "Aynı ada birden çok hedef uyuyor ya da aynı hedefe birden çok eski değer var — öneri onaylanmaz; tanımı elle, kimlikle yapın."],
  ["adaysiz", "Aday yok", "Eski anahtar hiçbir geçerli proses / ara prosesle eşleşmedi (silinmiş ya da adı değişmiş olabilir) — onaylanmaz."],
  ["gecersiz_deger", "Geçersiz değer", "Eski değer sıfır, eksi ya da sayı değil (0 «ücretsiz» anlamına gelmez) — onaylanmaz."],
  ["tanim_var_ayni", "Tanım zaten var (aynı değer)", "Bu kapsamda geçerli ücret tanımı zaten var ve değeri aynı — bilgi."],
  ["tanim_var_farkli", "Tanım zaten var (farklı değer)", "Bu kapsamda geçerli ücret tanımı var ve değeri farklı — öneri onaylanmaz; değişiklik ücret tanımı ekranından, gerekçeyle."],
];
const STK2_UCRET_KAYNAK = {
  "urun.proses_ucretleri": "Ürün kartı · proses ücreti (adla)",
  "urun.ek.araProsesUcretleri": "Ürün kartı · ürüne özel ara proses ücreti (kimlikle)",
  "tanimlar.araProsesler.ucret": "Tanımlar · ara proses ücreti (genel)",
};
const stk2UcretKapsamMetni = (ic) => (ic.kapsam === "urun" ? "Ürüne özel — yalnız bu ürün" : ic.kapsam === "genel" ? "Genel — bu proses için ürün belirtilmeden" : String(ic.kapsam || "?"));
const stk2UcretAdimMetni = (t) => (t === "ara_proses" ? "Ara proses" : t === "proses" ? "Proses" : String(t || "?"));
const stk2UcretSayi = (x) => (x == null || x === "" ? "—" : stk2Sayi(String(typeof x === "object" ? JSON.stringify(x) : x)));
// Ad + kısa kimlik birlikte (230 ilke 6: aynı adlı iki kayıt ayırt edilsin). Ad yoksa gizlenmez: "(adı okunamadı)" + kimlik.
const stk2UcretAdKimlik = (ad, id) => (id ? `${ad ? ad : "(adı okunamadı)"} · ${id}` : "—");

function Stk2UcretOnerileri({ gorYetkili, tanimlaYetkili }) {
  const [liste, setListe] = useState(null);            // null: okunuyor | { hata } | dizi
  const [ileti, setIleti] = useState(null);
  const [acik, setAcik] = useState(null);              // açık öneri anahtarı (tek)
  const [gruplar, setGruplar] = useState({ tek_aday: true, tek_aday_bicim: true });
  const [isaret, setIsaret] = useState({ tutar: false, hedef: false, kisi: false, bicim: false });
  const [gerekce, setGerekce] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [belirsiz, setBelirsizHam] = useState(() => stk2UcretBelirsizOku());
  const setBelirsiz = (x) => { stk2UcretBelirsizYaz(x); setBelirsizHam(x); };
  // ÇEVRİMDIŞI KAPISI (1-E kapanış turu; kullanıcı: "çevrimdışıyken yeni onay gönderilmesin. Önceden belirsiz kalan işlem ve kimliği
  // korunsun; bağlantı dönünce aynı işlem doğrulansın"). Uygulamanın çevrimdışı kilidi (v1.557) zaten ekranı örter; bu kapı onun YERİNE
  // değil ÜSTÜNE: kilit yoklamayla birkaç saniye geç inebilir ya da katman dışından bir tıklama gelebilir. Tarayıcı çevrimdışı derken
  // onay ve "Sonucu doğrula" HİÇ istek göndermez, yeni işlem kimliği üretmez, belirsiz kaydı silmez / değiştirmez. Bağlantı dönünce
  // kendiliğinden gönderim YOK: kullanıcı "Sonucu doğrula"ya basar, saklı istek + gövde aynen gider.
  const cevrimiciMi = () => typeof navigator === "undefined" || navigator.onLine !== false;
  const [cevrimici, setCevrimici] = useState(cevrimiciMi);
  useEffect(() => {
    const a = () => setCevrimici(true), b = () => setCevrimici(false);
    window.addEventListener("online", a); window.addEventListener("offline", b);
    return () => { window.removeEventListener("online", a); window.removeEventListener("offline", b); };
  }, []);

  const oku = useCallback(async () => {
    try {
      const r = await stk2Rpc("stk2_ucret_tasima_onerileri", {});
      setListe(Array.isArray(r) ? r : []);
      return Array.isArray(r) ? r : [];
    } catch (e) {
      setListe({ hata: String(e.message || e).slice(0, 300) });
      return null;
    }
  }, []);
  useEffect(() => { if (gorYetkili) oku(); }, [gorYetkili, oku]);

  const panelSifirla = () => { setIsaret({ tutar: false, hedef: false, kisi: false, bicim: false }); setGerekce(""); };
  const ac = (anahtar) => { setAcik((x) => (x === anahtar ? null : anahtar)); panelSifirla(); setIleti(null); };

  // Kesin sonucu işler (ilk gönderim ve "Sonucu doğrula" ortak). Döner: "ok" | "ret" | "belirsiz".
  const sonucIsle = async (kayit, gonderim, dogrulama = false) => {
    try {
      const r = await gonderim;
      setBelirsiz(null);
      setAcik(null); panelSifirla();
      setIleti({ tur: "ok", metin: `Ücret tanımı kaydedildi (tanım ${r && r.id ? r.id : "?"} · işlem kimliği ${kayit.istek}). Yalnız sonraki teslimlere uygulanır; `
        + `geçmiş teslimler ve eski kaynak alan değişmedi. Liste sunucudan yeniden okunuyor.` });
      setListe(null);   // okuma bitene kadar eski satırlar (ve «Doğrula» düğmeleri) görünmez
      await oku();
      return "ok";
    } catch (e) {
      if (stk2SonucBelirsizMi(e)) {
        setIleti({ tur: "belirsiz", metin: `Sonuç belirsiz: sunucu yanıtı gelmedi, tanım kaydedilmiş OLABİLİR. Yeniden onaylamayın — "Sonucu doğrula" aynı işlem `
          + `kimliğini (${kayit.istek}) ve aynı içeriği gönderir; ikinci tanım oluşmaz.` });
        return "belirsiz";
      }
      // "Sonucu doğrula"da 42501 / sahiplik M2426 kesin DEĞİL (stk2DogrulamaKesinDegilMi, 159-stk2-hakedis): belirsiz kayıt korunur.
      if (dogrulama && stk2DogrulamaKesinDegilMi(e)) {
        setIleti({ tur: "ret", metin: stk2DogrulamaKesinDegilMetni(e.kod, kayit.istek, String(e.message || e)) });
        return "dogrulanamadi";
      }
      // Kodlu yanıt: sunucu işlemi geri aldı (ya da bu kimlikle hiç yazmadı) — kesin sonuç.
      setBelirsiz(null);
      const kod = e && e.kod;
      const metin = String(e.message || e);
      if (kod === "M2422" || kod === "M2421") {
        // İleti ÖNCE: liste okuması birkaç saniye sürebilir; ret o sürede de görünmeli (panel hemen kapanır, eski içerikle yeniden gönderilemez).
        setAcik(null); panelSifirla();
        setIleti({ tur: "ret", metin: `Kaydedilmedi — ekrandaki öneri artık sunucudakiyle aynı değil ya da bu kapsamda tanım zaten yazılmış (başka bir kullanıcı / cihaz `
          + `onaylamış olabilir). Liste sunucudan yeniden okunuyor; öneriyi yeniden açıp güncel içeriği görün. Hiçbir şey kendiliğinden yeniden gönderilmedi.\n${metin}` });
        setListe(null);   // bayat satırlar okuma bitene kadar görünmez: eski içerikle yeniden açılamaz
        await oku();
      } else if (kod === "42501") {
        setIleti({ tur: "ret", metin: `Kaydedilmedi — bu işlem için yetkiniz yok (öneri onayı ücret tanımlama ve ücret görme yetkisini birlikte ister).\n${metin}` });
      } else {
        setIleti({ tur: "ret", metin: `Kaydedilmedi — hiçbir değişiklik yapılmadı.\n${metin}` });
      }
      return "ret";
    }
  };

  const onayla = async (o) => {
    if (belirsiz || gonderiliyor) return;
    if (!cevrimiciMi()) { setCevrimici(false); return; }   // kimlik üretilmeden, iz bırakılmadan dur
    const ic = o.icerik;
    const bicim = ic && ic.eslesme === "bicim";
    const istek = uid("stk2u");
    // gorulen: listeden gelen nesne AYNEN (yeniden kurulmaz, alan eklenmez / çıkarılmaz).
    const p = { istek, oneri_anahtari: o.oneri_anahtari, gorulen: ic, gerekce: gerekce.trim() };
    if (bicim) p.bicim_farki_onay = true;
    const kayit = { istek, govde: JSON.stringify({ p }), etiket: `${ic.urun_ad || "genel"} · ${ic.proses_ad || ic.proses_id}`, zaman: new Date().toISOString() };
    setBelirsiz(kayit);              // ÖNCE iz: yanıt gelmeden sayfa kapanırsa da aynı kimlikle çözülür
    setGonderiliyor(true);
    try { await sonucIsle(kayit, stk2Rpc("stk2_ucret_oneri_onayla", kayit.govde)); } finally { setGonderiliyor(false); }
  };
  const belirsizCoz = async () => {
    const k = stk2UcretBelirsizOku() || belirsiz;
    if (!k || gonderiliyor) return;
    if (!cevrimiciMi()) { setCevrimici(false); return; }   // belirsiz kayıt olduğu gibi kalır
    setGonderiliyor(true);
    try { await sonucIsle(k, stk2Rpc("stk2_ucret_oneri_onayla", k.govde), true); } finally { setGonderiliyor(false); }
  };

  if (!gorYetkili) {
    return <div style={stk2Kutu} data-stk2-ucret="yetkisiz">Ücret önerilerini görmek için ücret görme yetkisi gerekir.</div>;
  }
  const dizi = Array.isArray(liste) ? liste : [];
  const sayi = (s) => dizi.filter((x) => x.sinif === s).length;
  const acikO = dizi.find((x) => x.oneri_anahtari === acik) || null;
  return (
    <div data-stk2-ucret="liste">
      <div data-stk2-ucret-uyari="1" style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)" }}>
        Tek aday eşlemeyi kolaylaştırır; ücretin tutarını ve hangi ürün / proses / kişi için geçerli olduğunu KANITLAMAZ. Her satırı ayrı ayrı doğrulayın.
        Onaylanan öneri yalnız SONRAKİ teslimlere uygulanan bir ücret tanımı olur; geçmiş teslimler ve eski kaynak alan değişmez. Toplu onay yoktur.
      </div>
      {!cevrimici && (
        <div data-stk2-ucret-cevrimdisi="1" style={{ ...stk2Kutu, borderColor: "var(--erp-void)", background: "var(--erp-void-tint)" }}>
          Bağlantı yok — öneri onayı ve sonuç doğrulaması gönderilmez.{belirsiz ? ` Sonucu belirsiz işlem (${belirsiz.istek}) bu cihazda saklı; bağlantı dönünce "Sonucu doğrula" aynı kimlikle gönderir.` : ""}
        </div>
      )}
      {belirsiz && (
        <div data-stk2-ucret-belirsiz={belirsiz.istek} style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)" }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Sonucu belirsiz öneri onayı: {belirsiz.etiket} · işlem kimliği {belirsiz.istek}</div>
          <div style={{ marginBottom: 8 }}>Bu onay çözülene kadar başka öneri onaylanamaz. "Sonucu doğrula" aynı işlem kimliğini ve aynı içeriği yeniden gönderir:
            sunucu ilk sonucu döndürür ya da bir kez yazar — ikinci tanım oluşmaz.</div>
          <button type="button" data-stk2="ucret-belirsiz-coz" disabled={gonderiliyor || !cevrimici} style={stk2Dugme(true, gonderiliyor || !cevrimici)} onClick={belirsizCoz}>Sonucu doğrula</button>
        </div>
      )}
      <div data-stk2-ucret-ileti="1"><Stk2Ileti ileti={ileti} onKapat={() => setIleti(null)} /></div>
      {liste === null && <div style={stk2Kutu}>Öneriler okunuyor…</div>}
      {liste && liste.hata && <Stk2Ileti ileti={{ tur: "ret", metin: `Öneriler okunamadı: ${liste.hata}` }} />}
      <div style={{ marginBottom: 8 }}>
        <button type="button" data-stk2="ucret-yenile" style={stk2Dugme(false, false)} onClick={() => { setAcik(null); panelSifirla(); oku(); }}>Listeyi yenile</button>
        <span style={{ marginLeft: 12, fontSize: 12, color: "var(--erp-text-2)" }} data-stk2-ucret-toplam={dizi.length}>Toplam {dizi.length} öneri</span>
      </div>
      {STK2_UCRET_SINIF.map(([s, ad, aciklama]) => {
        const satirlar = dizi.filter((x) => x.sinif === s);
        const goster = !!gruplar[s];
        return (
          <div key={s} data-stk2-ucret-grup={s} data-stk2-ucret-grup-sayi={satirlar.length} style={stk2Kutu}>
            <button type="button" data-stk2="ucret-grup-ac" onClick={() => setGruplar((g) => ({ ...g, [s]: !g[s] }))}
              style={{ border: "none", background: "none", cursor: "pointer", color: "var(--erp-text)", fontWeight: 700, padding: 0 }}>
              {goster ? "▾" : "▸"} {ad} ({satirlar.length})
            </button>
            <div style={{ fontSize: 12, color: "var(--erp-text-2)", margin: "4px 0" }}>{aciklama}</div>
            {goster && satirlar.length > 0 && (
              <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
                <thead><tr>{["Eski kaynak", "Eski anahtar", "Eski değer", "Ürün", "Hedef", "Önerilen birim ücret", "Mevcut tanım", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
                <tbody>
                  {satirlar.map((o) => {
                    const ic = o.icerik || {};
                    return (
                      <tr key={o.oneri_anahtari} data-stk2-ucret-oneri={o.oneri_anahtari} data-stk2-ucret-sinif={o.sinif}>
                        <td style={stk2Hucre}>{STK2_UCRET_KAYNAK[ic.kaynak] || ic.kaynak}</td>
                        <td style={stk2Hucre}><code>{JSON.stringify(ic.kaynak_anahtar)}</code></td>
                        <td style={stk2Hucre}>{stk2UcretSayi(ic.eski_deger)}</td>
                        <td style={stk2Hucre}>{ic.urun_id ? stk2UcretAdKimlik(ic.urun_ad, ic.urun_id) : "—"}</td>
                        <td style={stk2Hucre}>{ic.proses_id ? `${stk2UcretAdimMetni(ic.adim_turu)}: ${stk2UcretAdKimlik(ic.proses_ad, ic.proses_id)}` : (ic.aday_kimlikler ? `adaylar: ${ic.aday_kimlikler}` : "—")}</td>
                        <td style={stk2Hucre}>{ic.birim_ucret == null ? "—" : `${stk2UcretSayi(ic.birim_ucret)} ${ic.para_birimi || ""}`}</td>
                        <td style={stk2Hucre}>{ic.mevcut_tanim_id ? `${ic.mevcut_tanim_id} (${ic.mevcut_durum === "ucretsiz" ? "ücretsiz" : `${stk2UcretSayi(ic.mevcut_birim_ucret)} ${ic.para_birimi || ""}`})` : "—"}</td>
                        <td style={stk2Hucre}>
                          {o.onaylanabilir && tanimlaYetkili && (
                            <button type="button" data-stk2="ucret-oneri-ac" disabled={!!belirsiz || !cevrimici} style={stk2Dugme(acik === o.oneri_anahtari, !!belirsiz || !cevrimici)} onClick={() => ac(o.oneri_anahtari)}>
                              {acik === o.oneri_anahtari ? "Kapat" : "Doğrula"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
      {acikO && acikO.onaylanabilir && tanimlaYetkili && (
        <Stk2UcretPanel o={acikO} dizi={dizi} isaret={isaret} setIsaret={setIsaret} gerekce={gerekce} setGerekce={setGerekce}
          kilitli={!!belirsiz || gonderiliyor || !cevrimici} onayla={() => onayla(acikO)} />
      )}
    </div>
  );
}

// Tek öneri doğrulama paneli. Gösterilen HER değer o.icerik'ten (sunucuya `gorulen` olarak aynen dönen nesne).
function Stk2UcretPanel({ o, dizi, isaret, setIsaret, gerekce, setGerekce, kilitli, onayla }) {
  const ic = o.icerik || {};
  const bicim = ic.eslesme === "bicim";
  const kutular = [
    ["tutar", `Birim ücret doğru: ${stk2UcretSayi(ic.birim_ucret)} ${ic.para_birimi} / ${ic.urun_birim || "birim"}`],
    ["hedef", `Bu ${ic.kapsam === "urun" ? "ürün" : "kapsam"} ve bu ${ic.adim_turu === "ara_proses" ? "ara proses" : "proses"} için: ${ic.urun_id ? `${stk2UcretAdKimlik(ic.urun_ad, ic.urun_id)} — ` : ""}${stk2UcretAdKimlik(ic.proses_ad, ic.proses_id)}`],
    ["kisi", "Kişiden bağımsız (kişiye özel bir ücretse bu öneri onaylanmaz; elle kişiye özel tanım yapılır)"],
  ];
  const hazir = isaret.tutar && isaret.hedef && isaret.kisi && (!bicim || isaret.bicim) && gerekce.trim().length > 0;
  const ayniUrun = dizi.filter((x) => x.oneri_anahtari !== o.oneri_anahtari && x.icerik && x.icerik.urun_id && x.icerik.urun_id === ic.urun_id);
  const S = ({ e, d, k }) => <tr><th style={{ ...stk2Hucre, width: 220 }}>{e}</th><td style={stk2Hucre} data-stk2-ucret-alan={k}>{d}</td></tr>;
  return (
    <div data-stk2-ucret-panel={o.oneri_anahtari} style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }}>
      <div style={{ fontWeight: 700, marginBottom: 8 }}>Öneriyi doğrula — tek kayıt</div>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, marginBottom: 8 }}><tbody>
        <S e="Eski kaynak" k="kaynak" d={STK2_UCRET_KAYNAK[ic.kaynak] || ic.kaynak} />
        <S e="Eski anahtar (olduğu gibi)" k="kaynak_anahtar" d={<code>{JSON.stringify(ic.kaynak_anahtar)}</code>} />
        <S e="Eski değer" k="eski_deger" d={stk2UcretSayi(ic.eski_deger)} />
        <S e="Ürün" k="urun" d={ic.urun_id ? `${stk2UcretAdKimlik(ic.urun_ad, ic.urun_id)} · birim: ${ic.urun_birim || "—"}` : "— (genel tanım: ürün belirtilmez)"} />
        <S e="Hedef" k="hedef" d={`${stk2UcretAdimMetni(ic.adim_turu)}: ${stk2UcretAdKimlik(ic.proses_ad, ic.proses_id)}`} />
        <S e="Eşleme" k="eslesme" d={bicim ? "Yalnız boşluk / büyük-küçük harf farkıyla tek aday (biçim farkı) — ayrıca doğrulanmalı" : "Tam eşleşme, tek aday"} />
        <S e="Önerilen birim ücret" k="birim_ucret" d={`${stk2UcretSayi(ic.birim_ucret)} ${ic.para_birimi}`} />
        <S e="Para birimi" k="para_birimi" d={ic.para_birimi === "TRY" ? "TRY (Türk lirası) — eski alanlarda para birimi yoktu; tanım TRY olarak yazılır" : ic.para_birimi} />
        <S e="Kapsam" k="kapsam" d={`${stk2UcretKapsamMetni(ic)} · ${ic.kisi === "kisiden_bagimsiz" ? "kişiden bağımsız" : ic.kisi}`} />
        <S e="Geçerlilik" k="gecerlilik" d={ic.gecerlilik === "sonraki_teslimler" ? "Bundan SONRAKİ teslimler (geçmiş teslimler değişmez)" : ic.gecerlilik} />
        <S e="Öncelik" k="oncelik" d={ic.kapsam === "urun" ? "Ürüne özel + kişisiz: bu ürün ve proses için kişiye özel tanım varsa o önce gelir" : "Genel + kişisiz: ürüne özel ya da kişiye özel tanım varsa onlar önce gelir"} />
      </tbody></table>
      {ayniUrun.length > 0 && (
        <div style={{ fontSize: 12, marginBottom: 8 }} data-stk2-ucret-ayni-urun={ayniUrun.length}>
          Aynı ürünün diğer önerileri: {ayniUrun.map((x) => `${(x.icerik.proses_ad || x.icerik.kaynak_anahtar)} (${(STK2_UCRET_SINIF.find((s) => s[0] === x.sinif) || [])[1] || x.sinif})`).join(" · ")}
        </div>
      )}
      {kutular.map(([k, metin]) => (
        <label key={k} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, marginBottom: 4 }}>
          <input type="checkbox" data-stk2-ucret-isaret={k} checked={!!isaret[k]} disabled={kilitli} onChange={(e) => setIsaret((x) => ({ ...x, [k]: e.target.checked }))} />
          <span>{metin}</span>
        </label>
      ))}
      {bicim && (
        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, margin: "6px 0", padding: 6, border: "1px solid var(--erp-wait)", borderRadius: "var(--erp-r-md)" }}>
          <input type="checkbox" data-stk2-ucret-isaret="bicim" checked={!!isaret.bicim} disabled={kilitli} onChange={(e) => setIsaret((x) => ({ ...x, bicim: e.target.checked }))} />
          <span>Biçim farkını doğruladım: eski ad <code>{JSON.stringify(ic.kaynak_anahtar)}</code> ile hedef <b>{ic.proses_ad}</b> AYNI prosestir
            (fark yalnız boşluk / büyük-küçük harf).</span>
        </label>
      )}
      <div style={{ margin: "8px 0" }}>
        <div style={{ fontSize: 12, marginBottom: 4 }}>Gerekçe (zorunlu)</div>
        <textarea data-stk2-ucret-gerekce="1" value={gerekce} disabled={kilitli} onChange={(e) => setGerekce(e.target.value)} rows={2} style={{ ...stk2Girdi, width: "100%" }} />
      </div>
      <div data-stk2-ucret-onay-metni="1" style={{ fontSize: 12, marginBottom: 8 }}>
        Bu ücret ({stk2UcretSayi(ic.birim_ucret)} {ic.para_birimi}), {ic.kapsam === "urun" ? `«${ic.urun_ad || ic.urun_id}» ürünü için ` : "ürün belirtilmeden (genel) "}
        «{ic.proses_ad || ic.proses_id}» {ic.adim_turu === "ara_proses" ? "ara prosesine" : "prosesine"}, kişiden bağımsız, bundan SONRAKİ teslimlerde geçerli tanım olarak
        kaydedilecek. Geçmiş teslimler değişmez. Eski kaynak alan yerinde kalır. Sunucu, ekranda gördüğünüz içeriği güncel kayıtla karşılaştırır; farklıysa kaydetmez.
      </div>
      <button type="button" data-stk2="ucret-onayla" disabled={!hazir || kilitli} style={stk2Dugme(true, !hazir || kilitli)} onClick={onayla}>Bu öneriyi onayla</button>
    </div>
  );
}
