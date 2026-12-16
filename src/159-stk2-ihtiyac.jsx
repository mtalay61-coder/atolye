// ═══════════════ 159 (ihtiyaç) — A3-E1: AYIRMA, ÇÖZME, DEVİR, AYRILMIŞ TRANSFER, YOLDA BAĞI (12 Aralık; YALNIZ YEREL DAL) ═══════════════
// Kapsam (226 §A3-E1, kullanıcı 12 Aralık: "yalnız A3-E1 ekranlarını yerelde uygula ve sına; diğer üretim ekranlarına geçme"):
// genel ihtiyaç bileşeni — sahip türüne (üretim / satış kalemi) bakmaz, İHTİYAÇ KİMLİĞİYLE açılır. Üretime başlat, İşi Ver, Teslim Al,
// iade / aktarım / kapanış ekranları BURADA YOK (A3-E2..E5).
//
// KURALLAR:
//  * Ekran hesaplamaz: ihtiyaç / ayrılan / yolda / ustada / tüketilen / fire / eksik ve depo depo depoda / ayrılmış / serbest sunucu
//    görünümlerinden (`stk2_ihtiyac_v`, `stk2_uretim_ihtiyac_v`, `stk2_ayirma_oneri_v`, `stk2_tahsis_v`, `stk2_yolda_v`).
//  * K-A3-1: ayırmada miktar HER DEPO İÇİN AYRI girilir; varsayılan depo yalnız işaretlenir, hiçbir depoya kendiliğinden miktar yazılmaz.
//    Sunucuya yalnız kullanıcının miktar girdiği (depo, miktar) satırları gider.
//  * K-A3-2: başka işin ayrılmış malı yalnız DEVİR bölümünden (ayrı yetki `stok.devir`, neden zorunlu).
//  * Ayrılmış mal transferi AYRI düğme ve AYRI başlık: depo değiştirir, ayırma korunur. Normal TRF ekranı ayrılmış malı taşımaz.
//  * K-A3-5: yolda bağını çözme zorunlu ekran. Eşleme değişikliği M2113 ile reddedilince eşleme adımı bu bileşeni o kalemle süzülmüş
//    olarak AYNI FORMUN altında açar; bağ çözülünce kullanıcı aynı formda "Eşlemeyi kaydet"e döner (form kaybolmaz).
//  * BAYAT KALEM (kullanıcı, 12 Aralık): eşlemesi bayat kalemde olağan çözme (YOL) M2114 ile durur; bütün YOL fişini geri almak ilgisiz
//    ihtiyaçların bağlarını da çözerdi. O satırda olağan "Çözülecek" kutusu KAPALI; yerine yalnız BU bağın kalanının TAMAMINI çözen ayrı
//    işlem (`stk2_yolda_bayat_coz`, YCZ belgesi): gerekçe zorunlu, beklenen miktar = ekranda görülen bağ kalanı (sunucu farklıysa M2273
//    ile durur — kabul arada düşmüş olabilir). Kısmi çözme yok; yeni kabul / ayırma yok; başka ihtiyacın bağına dokunmaz.
//  * Her yazma TEK istek kimlikli RPC, Stk2Modulu'nün `gonder` yolundan (belirsiz sonuç kaydı gönderimden ÖNCE yazılır; doğrulama
//    `stk2_istek_sonuc`, yeniden gönderim aynı kimlikle). Çevrimdışı kilit ve yazma kapısı aynen (`supabaseIstek`).
//  * Kimlik: ihtiyaç, depo, alış kalemi, neden kimlikle seçilir; ad yalnız gösterim. Mali alan (fiyat, tutar, maliyet) okunmaz, gösterilmez.
//  * Geri alma: bağlı fişler panelinde ayırma / çözme / devir / ayrılmış transfer / yolda fişleri A1 geri alma yoluyla (`stk2_geri_al`).
//    SINIR: A2 fişleri için önceden hesaplanmış engel görünümü yok; engel sunucu reddinde adıyla ve koduyla görünür (226 §2.2'nin
//    üretim işlemleri için olan görünümü `stk2_uretim_geri_v` A3-E2..E5'te).

const STK2_IHTIYAC_FIS_AD = { AYR: "Ayırma", COZ: "Ayırma çözme", DEV: "Devir", TRF: "Ayrılmış transfer", YOL: "Yolda bağı", ALG: "Mal kabul",
  UST: "Ustaya teslim", TUK: "Tüketim", IAD: "İade", AKT: "Aktarım", KAP: "Kapanış", MAM: "Mamul girişi", YCZ: "Bayat kalem bağ çözme" };
const STK2_IHTIYAC_GERI_TUR = ["AYR", "COZ", "DEV", "TRF", "YOL", "YCZ"];   // A3 fişleri üretim işlemi olarak geri alınır (A3-E2..E5)

function Stk2Ihtiyaclar({ depolar, nedenler, ayirmaYetkili, devirYetkili, yoldaYetkili, geriYetkili, yazilabilir, gonder, setIleti, yenile, setYenile,
  odak, gomulu, baslik }) {
  const [liste, setListe] = useState(null);
  const [uretimNo, setUretimNo] = useState({});        // üretim kimliği → sipariş no (yalnız gösterim)
  const [secili, setSecili] = useState(null);           // ihtiyaç kimliği
  const [panel, setPanel] = useState(null);             // { u, depo, tahsis, yolda, kalemler, fisler, sipNo }
  const [ayir, setAyir] = useState({});                 // depo_id → girilen
  const [coz, setCoz] = useState({});                   // depo_id → girilen
  const [dev, setDev] = useState({ hedef: "", depo: "", miktar: "", neden: "", aciklama: "" });
  const [trf, setTrf] = useState({ kaynak: "", hedef: "", miktar: "" });
  const [yolCoz, setYolCoz] = useState({});             // alis_kalem_id → girilen
  const [bayatGerekce, setBayatGerekce] = useState({});   // alis_kalem_id → gerekçe (bayat kalemde bağın tamamını çözme)
  const [bag, setBag] = useState({ kalem: "", miktar: "" });
  const [calisiyor, setCalisiyor] = useState(false);
  const depoAd = (id) => (depolar.find((d) => d.id === id) || {}).ad || id;
  // Süzgeç dizeyle taşınır: gömülü kullanımda `odak` her çizimde yeni nesne — nesneye bağlı okuma sonsuz yeniden okumaya girerdi.
  const odakKalem = (odak && odak.kalem_id) || "", odakUretim = (odak && odak.uretim_id) || "";
  // A3 15. tur (M2243): malzeme kapanışından «İhtiyaçlar'da aç» — o ihtiyaç kimlikle seçili açılır (yolda bağları paneli).
  const odakIhtiyac = (odak && odak.ihtiyac_id) || "";
  // A5 (159 sevk): satış kaleminin ayırma paneli YALNIZ o ihtiyacı gösterir (başka işlerin ihtiyaçları listelenmez).
  const odakYalniz = !!(odak && odak.yalniz) && !!odakIhtiyac;

  const oku = useCallback(async () => {
    try {
      let l = await stk2Oku("stk2_ihtiyac_v?iptal=is.false&select=id,sahip_tur,sahip_id,adim_id,varyant_id,urun_id,urun_ad,renk_ad,olcu_ad,miktar,ayrilan,yolda,eksik&order=sahip_id,id");
      if (odakKalem) {
        const y = await stk2Oku(`stk2_yolda_v?alis_kalem_id=eq.${stk2Q(odakKalem)}&select=ihtiyac_id`);
        const ids = new Set(y.map((x) => x.ihtiyac_id));
        l = l.filter((x) => ids.has(x.id));
      }
      if (odakUretim) l = l.filter((x) => x.sahip_tur === "uretim" && x.sahip_id === odakUretim);
      if (odakYalniz) l = l.filter((x) => x.id === odakIhtiyac);
      setListe(l);
      const ur = [...new Set(l.filter((x) => x.sahip_tur === "uretim").map((x) => x.sahip_id))];
      if (ur.length) {
        const u = await stk2Oku(`uretim?id=in.(${ur.map(stk2Q).join(",")})&select=id,siparis_no`);
        setUretimNo(Object.fromEntries(u.map((x) => [x.id, x.siparis_no])));
      }
    } catch (e) { setListe([]); setIleti({ tur: "ret", metin: `İhtiyaçlar okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, [odakKalem, odakUretim, odakYalniz, odakIhtiyac]); // eslint-disable-line
  useEffect(() => { oku(); }, [oku, yenile]);

  useEffect(() => { if (odakIhtiyac && liste && liste.some((x) => x.id === odakIhtiyac)) setSecili(odakIhtiyac); }, [odakIhtiyac, liste]);
  const ih = liste && secili ? liste.find((x) => x.id === secili) : null;
  const panelOku = useCallback(async (x) => {
    if (!x) { setPanel(null); return; }
    try {
      const [u, depo, tahsis, yolda, kalemler, fisler] = await Promise.all([
        x.sahip_tur === "uretim" ? stk2Oku(`stk2_uretim_ihtiyac_v?ihtiyac_id=eq.${stk2Q(x.id)}&select=adim_sira,ihtiyac,ayrilan,yolda,ustada,tuketilen,fire,eksik`) : Promise.resolve([]),
        stk2Oku(`stk2_ayirma_oneri_v?varyant_id=eq.${stk2Q(x.varyant_id)}&select=depo_id,depo_ad,depoda,ayrilan,serbest,varsayilan`),
        stk2Oku(`stk2_tahsis_v?ihtiyac_id=eq.${stk2Q(x.id)}&select=depo_id,depo_ad,ayrilan`),
        stk2Oku(`stk2_yolda_v?ihtiyac_id=eq.${stk2Q(x.id)}&select=alis_kalem_id,siparis_id,yolda,sira&order=sira`),
        stk2Oku(`stk2_kalem_esleme_v?varyant_id=eq.${stk2Q(x.varyant_id)}&gecerli=is.true&select=kalem_id,siparis_id,ana_miktar,kabul_edilmemis,yolda,bayat`),
        stk2Oku(`stk2_ihtiyac_fis_v?ihtiyac_id=eq.${stk2Q(x.id)}&select=defter,fis_id,fis_no,fis_tur,fis_iptal,miktar,olusturma&order=olusturma,fis_no`),
      ]);
      // Kendi kimliğini (ek.stk2) taşıyan ama henüz eşlenmemiş alış kalemleri de bağlanabilir: sunucu ilk bağlamada kimlikten eşler
      // (stk2_a2_esleme_al, kaynak 'kimlik'). Yalnız eşleme görünümünü okumak bu kalemleri gizlerdi. Başka bir varyantla geçerli
      // eşlemesi olan kalem (kimlik alanı sonradan değişmiş, bayat) burada ÖNERİLMEZ — o kalem eşleme ekranında yeniden eşlenir.
      const kimlikli = await stk2Oku(`siparis_kalemleri?ek->stk2->>varyant_id=eq.${stk2Q(x.varyant_id)}&select=id,siparis_id,miktar,karsilanan,birim`);
      const adayIds = kimlikli.map((k) => k.id).filter((id) => !kalemler.some((e) => e.kalem_id === id));
      const eslenmis = adayIds.length ? await stk2Oku(`stk2_kalem_esleme_v?kalem_id=in.(${adayIds.map(stk2Q).join(",")})&gecerli=is.true&select=kalem_id`) : [];
      const yeniKalem = kimlikli.filter((k) => adayIds.includes(k.id) && !eslenmis.some((e) => e.kalem_id === k.id));
      const sipIds = [...new Set([...yolda, ...kalemler, ...yeniKalem].map((y) => y.siparis_id).filter(Boolean))];
      const sip = sipIds.length ? await stk2Oku(`siparisler?id=in.(${sipIds.map(stk2Q).join(",")})&select=id,siparis_no,tip`) : [];
      const alis = new Set(sip.filter((s) => s.tip === "Alış").map((s) => s.id));
      const tumKalem = [...kalemler, ...yeniKalem.filter((k) => alis.has(k.siparis_id))
        .map((k) => ({ kalem_id: k.id, siparis_id: k.siparis_id, eslenmemis: true, miktar: k.miktar, birim: k.birim, bayat: false }))];
      setPanel({ u: u[0] || null, depo, tahsis, yolda, kalemler: tumKalem, fisler, sipNo: Object.fromEntries(sip.map((s) => [s.id, s.siparis_no])) });
    } catch (e) { setPanel(null); setIleti({ tur: "ret", metin: `İhtiyaç ayrıntısı okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { panelOku(ih); }, [ih && ih.id, ih && ih.ayrilan, ih && ih.yolda, yenile]); // eslint-disable-line
  const temizle = () => { setAyir({}); setCoz({}); setDev({ hedef: "", depo: "", miktar: "", neden: "", aciklama: "" }); setTrf({ kaynak: "", hedef: "", miktar: "" }); setYolCoz({}); setBayatGerekce({}); setBag({ kalem: "", miktar: "" }); };
  useEffect(() => { temizle(); }, [secili]);

  // Tek yazma yolu: istek kimliği + gövde Stk2Modulu.gonder'e (belirsiz kaydı gönderimden önce yazılır).
  const yaz = async (tur, p, etiket, basari) => {
    if (calisiyor || !yazilabilir) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2t");
      const s = await gonder({ tur, istek, govde: JSON.stringify({ p: { istek, ...p } }), etiket, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: basari(s.r || {}) }); temizle(); setYenile((n) => n + 1); }
      // Kesin ret (kodlu): girilen değerler KORUNUR, sayılar yeniden okunur (bayat ekran — başka cihaz arada yazmış olabilir); kendiliğinden
      // yeniden gönderim yok. Belirsizde yeniden okuma da yok: karar "Durumu doğrula" / "Aynı işlemi yeniden gönder"de.
      else if (!s.belirsiz) setYenile((n) => n + 1);
    } finally { setCalisiyor(false); }
  };
  const geriAl = async (f) => {
    if (calisiyor || !yazilabilir) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2g");
      const s = await gonder({ tur: "geri", istek, govde: JSON.stringify({ p: { istek, fis_id: f.fis_id } }), fisId: f.fis_id, fisNo: f.fis_no, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `Fiş ${f.fis_no} geri alındı.` }); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };

  const etiket = (x) => `${x.urun_ad || x.urun_id} / ${x.renk_ad || "—"} / ${x.olcu_ad || "—"}`;
  const sahip = (x) => (x.sahip_tur === "uretim" ? `Üretim ${uretimNo[x.sahip_id] || x.sahip_id}` : `Satış kalemi ${x.sahip_id}`);
  const kapali = calisiyor || !yazilabilir;
  const ayirSatir = Object.entries(ayir).filter(([, v]) => stk2Pozitif(v));
  const cozSatir = Object.entries(coz).filter(([, v]) => stk2Pozitif(v));
  const tahsisDepo = (d) => ((panel && panel.tahsis.find((t) => t.depo_id === d)) || {}).ayrilan;
  const devHedefler = liste && ih ? liste.filter((x) => x.id !== ih.id && x.varyant_id === ih.varyant_id) : [];
  const devNedenler = (nedenler || []).filter((n) => n.aktif && (n.turler || []).includes("DEV"));
  // Bayat satırın olağan kutusu kapalı; eski bir girdi kalmışsa da gönderilmez.
  const kalemBayat = (k) => !!((panel && panel.kalemler.find((x) => x.kalem_id === k)) || {}).bayat;
  const yolSatir = Object.entries(yolCoz).filter(([k, v]) => stk2Pozitif(v) && !kalemBayat(k));

  return (
    <div data-stk2-ihtiyaclar={gomulu ? "gomulu" : "1"} style={gomulu ? { ...stk2Kutu, borderColor: "var(--erp-wait)" } : undefined}>
      {gomulu && <div style={{ fontWeight: 700, marginBottom: 6 }}>{baslik || "Bu kalemin yolda bağları — önce bağları çözün, sonra aynı formda \"Eşlemeyi kaydet\" ile devam edin."}</div>}
      {liste && !liste.length && <div style={{ color: "var(--erp-idle)" }} data-stk2-ihtiyac-yok="1">{odakKalem ? "Bu kaleme bağlı açık yolda bağı yok." : "Açık ihtiyaç yok (ihtiyaçlar üretime başlatmayla açılır)."}</div>}
      {liste && liste.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
          <thead><tr><th style={stk2Hucre}>Sahip</th><th style={stk2Hucre}>Ürün / renk / ölçü</th><th style={stk2Hucre}>İhtiyaç</th>
            <th style={stk2Hucre}>Ayrılan</th><th style={stk2Hucre}>Yolda</th><th style={stk2Hucre}>Eksik</th></tr></thead>
          <tbody>{liste.map((x) => (
            <tr key={x.id} data-stk2-ihtiyac-satir={x.id} onClick={() => setSecili(secili === x.id ? null : x.id)}
              style={{ cursor: "pointer", background: secili === x.id ? "var(--erp-accent-tint, var(--erp-info-tint))" : undefined }}>
              <td style={stk2Hucre}>{sahip(x)}</td><td style={stk2Hucre}>{etiket(x)}</td><td style={stk2Hucre}>{stk2Sayi(x.miktar)}</td>
              <td style={stk2Hucre}>{stk2Sayi(x.ayrilan)}</td><td style={stk2Hucre}>{stk2Sayi(x.yolda)}</td><td style={stk2Hucre}>{stk2Sayi(x.eksik)}</td>
            </tr>))}</tbody>
        </table>
      )}
      {ih && !panel && <div>Okunuyor…</div>}
      {ih && panel && (
        <div style={stk2Kutu} data-stk2-ihtiyac-panel={ih.id}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{sahip(ih)}{panel.u && panel.u.adim_sira != null ? ` · adım ${panel.u.adim_sira}` : ""} — {etiket(ih)}</div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 8 }} data-stk2-ihtiyac-sayilar="1">
            {[["ihtiyac", "İhtiyaç", ih.miktar], ["ayrilan", "Ayrılan", ih.ayrilan], ["yolda", "Yolda", ih.yolda],
              ["ustada", "Ustada", panel.u ? panel.u.ustada : null], ["tuketilen", "Tüketilen", panel.u ? panel.u.tuketilen : null],
              ["fire", "Fire", panel.u ? panel.u.fire : null], ["eksik", "Eksik", panel.u ? panel.u.eksik : ih.eksik]].map(([k, ad, v]) => (
              <span key={k}>{ad}: <b data-stk2-sayi={k}>{v == null ? "—" : stk2Sayi(v)}</b></span>))}
          </div>

          {/* ── Ayır / Çöz: depo depo ── */}
          <div style={{ fontWeight: 600, marginTop: 6 }}>Ayır / çöz (depo depo; varsayılan depo yalnız işaretli — miktarı siz girersiniz)</div>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={stk2Hucre}>Depo</th><th style={stk2Hucre}>Depoda</th><th style={stk2Hucre}>Ayrılmış (hepsi)</th><th style={stk2Hucre}>Serbest</th>
              <th style={stk2Hucre}>Bu ihtiyaca ayrılan</th><th style={stk2Hucre}>Ayır</th><th style={stk2Hucre}>Çöz</th></tr></thead>
            <tbody>{panel.depo.map((d) => (
              <tr key={d.depo_id} data-stk2-ayir-depo={d.depo_id}>
                <td style={stk2Hucre}>{d.depo_ad}{d.varsayilan ? <span data-stk2-varsayilan="1"> (varsayılan)</span> : null}</td>
                <td style={stk2Hucre}>{stk2Sayi(d.depoda)}</td><td style={stk2Hucre}>{stk2Sayi(d.ayrilan)}</td><td style={stk2Hucre}>{stk2Sayi(d.serbest)}</td>
                <td style={stk2Hucre} data-stk2-bu-ayrilan="1">{stk2Sayi(tahsisDepo(d.depo_id) || 0)}</td>
                <td style={stk2Hucre}><input data-stk2="ayir-miktar" style={{ ...stk2Girdi, width: 80 }} disabled={kapali || !ayirmaYetkili} value={ayir[d.depo_id] || ""}
                  onChange={(e) => setAyir({ ...ayir, [d.depo_id]: e.target.value })} /></td>
                <td style={stk2Hucre}><input data-stk2="coz-miktar" style={{ ...stk2Girdi, width: 80 }} disabled={kapali || !ayirmaYetkili || !Number(tahsisDepo(d.depo_id) || 0)}
                  value={coz[d.depo_id] || ""} onChange={(e) => setCoz({ ...coz, [d.depo_id]: e.target.value })} /></td>
              </tr>))}
              {!panel.depo.length && <tr><td colSpan={7} style={stk2Hucre}>Bu varyantın hiçbir depoda bakiyesi yok.</td></tr>}</tbody>
          </table>
          {ayirmaYetkili ? (
            <div style={{ marginTop: 6 }}>
              <button type="button" data-stk2="ayir-kaydet" disabled={kapali || !ayirSatir.length} style={stk2Dugme(true, kapali || !ayirSatir.length)}
                onClick={() => yaz("tahsis", { tur: "AYR", satirlar: ayirSatir.map(([depo, m]) => ({ ihtiyac_id: ih.id, depo_id: depo, girilen_miktar: stk2Nokta(m) })) },
                  `Ayırma · ${etiket(ih)}`, (r) => `Ayrıldı: fiş ${r.no || ""} (${ayirSatir.map(([dp, m]) => `${depoAd(dp)} ${stk2Sayi(stk2Nokta(m))}`).join(", ")}).`)}>Ayır</button>{" "}
              <button type="button" data-stk2="coz-kaydet" disabled={kapali || !cozSatir.length} style={stk2Dugme(false, kapali || !cozSatir.length)}
                onClick={() => yaz("tahsis", { tur: "COZ", satirlar: cozSatir.map(([depo, m]) => ({ ihtiyac_id: ih.id, depo_id: depo, girilen_miktar: stk2Nokta(m) })) },
                  `Ayırma çözme · ${etiket(ih)}`, (r) => `Ayırma çözüldü: fiş ${r.no || ""}.`)}>Ayırmayı çöz</button>
            </div>
          ) : <div style={{ color: "var(--erp-idle)" }} data-stk2-yetki-yok="ayirma">Ayırma yetkiniz yok (stok · ayırma).</div>}

          {/* ── Devir ── */}
          <div style={{ fontWeight: 600, marginTop: 12 }}>Devir — bu ihtiyacın ayrılmış malını başka ihtiyaca aktar (aynı depo; neden zorunlu)</div>
          {devirYetkili ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }} data-stk2-devir="1">
              <label>Hedef ihtiyaç <select data-stk2="dev-hedef" style={stk2Girdi} disabled={kapali} value={dev.hedef} onChange={(e) => setDev({ ...dev, hedef: e.target.value })}>
                <option value="">— seçin —</option>{devHedefler.map((x) => <option key={x.id} value={x.id}>{sahip(x)} · eksik {stk2Sayi(x.eksik)}</option>)}</select></label>
              <label>Depo <select data-stk2="dev-depo" style={stk2Girdi} disabled={kapali} value={dev.depo} onChange={(e) => setDev({ ...dev, depo: e.target.value })}>
                <option value="">— seçin —</option>{panel.tahsis.map((t) => <option key={t.depo_id} value={t.depo_id}>{t.depo_ad} (ayrılan {stk2Sayi(t.ayrilan)})</option>)}</select></label>
              <label>Miktar <input data-stk2="dev-miktar" style={{ ...stk2Girdi, width: 80 }} disabled={kapali} value={dev.miktar} onChange={(e) => setDev({ ...dev, miktar: e.target.value })} /></label>
              <label>Neden <select data-stk2="dev-neden" style={stk2Girdi} disabled={kapali} value={dev.neden} onChange={(e) => setDev({ ...dev, neden: e.target.value })}>
                <option value="">— seçin —</option>{devNedenler.map((n) => <option key={n.id} value={n.id}>{n.ad}</option>)}</select></label>
              <label>Açıklama <input data-stk2="dev-aciklama" style={stk2Girdi} disabled={kapali} value={dev.aciklama} onChange={(e) => setDev({ ...dev, aciklama: e.target.value })} /></label>
              <button type="button" data-stk2="dev-kaydet" disabled={kapali || !dev.hedef || !dev.depo || !dev.neden || !stk2Pozitif(dev.miktar)}
                style={stk2Dugme(true, kapali || !dev.hedef || !dev.depo || !dev.neden || !stk2Pozitif(dev.miktar))}
                onClick={() => yaz("tahsis", { tur: "DEV", neden_id: dev.neden, ...(dev.aciklama.trim() ? { aciklama: dev.aciklama.trim() } : {}),
                  satirlar: [{ ihtiyac_id: ih.id, hedef_ihtiyac_id: dev.hedef, depo_id: dev.depo, girilen_miktar: stk2Nokta(dev.miktar) }] },
                  `Devir · ${etiket(ih)}`, (r) => `Devredildi: fiş ${r.no || ""}.`)}>Devret</button>
            </div>
          ) : <div style={{ color: "var(--erp-idle)" }} data-stk2-yetki-yok="devir">Devir yetkiniz yok (stok · devir).</div>}

          {/* ── Ayrılmış mal transferi ── */}
          <div style={{ fontWeight: 600, marginTop: 12 }} data-stk2-baslik="ayrilmis-transfer">Ayrılmış mal — depo değiştirir, ayırma korunur</div>
          {ayirmaYetkili ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }} data-stk2-ayrilmis-transfer="1">
              <label>Kaynak depo <select data-stk2="trf-kaynak" style={stk2Girdi} disabled={kapali} value={trf.kaynak} onChange={(e) => setTrf({ ...trf, kaynak: e.target.value })}>
                <option value="">— seçin —</option>{panel.tahsis.map((t) => <option key={t.depo_id} value={t.depo_id}>{t.depo_ad} (ayrılan {stk2Sayi(t.ayrilan)})</option>)}</select></label>
              <label>Hedef depo <select data-stk2="trf-hedef" style={stk2Girdi} disabled={kapali} value={trf.hedef} onChange={(e) => setTrf({ ...trf, hedef: e.target.value })}>
                <option value="">— seçin —</option>{depolar.filter((d) => d.aktif && d.id !== trf.kaynak).map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select></label>
              <label>Miktar <input data-stk2="trf-miktar" style={{ ...stk2Girdi, width: 80 }} disabled={kapali} value={trf.miktar} onChange={(e) => setTrf({ ...trf, miktar: e.target.value })} /></label>
              <button type="button" data-stk2="trf-kaydet" disabled={kapali || !trf.kaynak || !trf.hedef || !stk2Pozitif(trf.miktar)}
                style={stk2Dugme(true, kapali || !trf.kaynak || !trf.hedef || !stk2Pozitif(trf.miktar))}
                onClick={() => yaz("tahsis_transfer", { kaynak_depo_id: trf.kaynak, hedef_depo_id: trf.hedef, satirlar: [{ ihtiyac_id: ih.id, girilen_miktar: stk2Nokta(trf.miktar) }] },
                  `Ayrılmış transfer · ${etiket(ih)}`, (r) => `Ayrılmış mal taşındı: fiş ${r.no || ""} (${depoAd(trf.kaynak)} → ${depoAd(trf.hedef)}).`)}>Ayrılmış malı taşı</button>
            </div>
          ) : <div style={{ color: "var(--erp-idle)" }}>Ayrılmış mal transferi ayırma yetkisi ister (stok · ayırma).</div>}

          {/* ── Yolda bağları ── */}
          <div style={{ fontWeight: 600, marginTop: 12 }}>Yolda bağları (alış siparişi)</div>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={stk2Hucre}>Sıra</th><th style={stk2Hucre}>Alış siparişi</th><th style={stk2Hucre}>Kalem</th><th style={stk2Hucre}>Bağlı (yolda)</th><th style={stk2Hucre}>Çözülecek</th></tr></thead>
            <tbody>{panel.yolda.map((y) => (
              <tr key={y.alis_kalem_id} data-stk2-yolda={y.alis_kalem_id}>
                <td style={stk2Hucre}>{y.sira}</td><td style={stk2Hucre}>{panel.sipNo[y.siparis_id] || y.siparis_id || "—"}</td><td style={stk2Hucre}>{y.alis_kalem_id}</td>
                <td style={stk2Hucre}>{stk2Sayi(y.yolda)}</td>
                <td style={stk2Hucre}>{kalemBayat(y.alis_kalem_id) ? (
                  <div data-stk2-yolda-bayat={y.alis_kalem_id}>
                    <div style={{ color: "var(--erp-wait)" }}>Kalem eşlemeden sonra değişti (bayat): olağan çözme kapalı.</div>
                    {yoldaYetkili && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
                        <input data-stk2="yol-bayat-gerekce" placeholder="Gerekçe (zorunlu)" style={{ ...stk2Girdi, minWidth: 180 }} disabled={kapali}
                          value={bayatGerekce[y.alis_kalem_id] || ""} onChange={(e) => setBayatGerekce({ ...bayatGerekce, [y.alis_kalem_id]: e.target.value })} />
                        <button type="button" data-stk2="yol-bayat-coz" disabled={kapali || !(bayatGerekce[y.alis_kalem_id] || "").trim()}
                          style={stk2Dugme(true, kapali || !(bayatGerekce[y.alis_kalem_id] || "").trim())}
                          onClick={() => yaz("yolda_bayat_coz", { alis_kalem_id: y.alis_kalem_id, ihtiyac_id: ih.id, beklenen_miktar: String(y.yolda),
                            gerekce: bayatGerekce[y.alis_kalem_id].trim() }, `Bayat kalemde bağ çözme · ${etiket(ih)}`,
                            (r) => `Bağın tamamı (${stk2Sayi(y.yolda)}) çözüldü: belge ${r.no || ""}. Diğer bağlar, kabul ve stok değişmedi.`)}>
                          Bu bağın tamamını çöz ({stk2Sayi(y.yolda)})</button>
                      </div>)}
                  </div>
                ) : <input data-stk2="yol-coz-miktar" style={{ ...stk2Girdi, width: 80 }} disabled={kapali || !yoldaYetkili} value={yolCoz[y.alis_kalem_id] || ""}
                  onChange={(e) => setYolCoz({ ...yolCoz, [y.alis_kalem_id]: e.target.value })} />}</td>
              </tr>))}
              {!panel.yolda.length && <tr><td colSpan={5} style={stk2Hucre}>Yolda bağı yok.</td></tr>}</tbody>
          </table>
          {yoldaYetkili ? (
            <>
              <div style={{ marginTop: 6 }}>
                <button type="button" data-stk2="yol-coz-kaydet" disabled={kapali || !yolSatir.length} style={stk2Dugme(true, kapali || !yolSatir.length)}
                  onClick={() => yaz("yolda", { satirlar: yolSatir.map(([k, m]) => ({ alis_kalem_id: k, ihtiyac_id: ih.id, yon: "coz", girilen_miktar: stk2Nokta(m) })) },
                    `Yolda bağı çözme · ${etiket(ih)}`, (r) => `Yolda bağı çözüldü: fiş ${r.no || ""}.`)}>Yolda bağını çöz</button>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 6 }} data-stk2-alisa-bagla="1">
                <label>Alışa bağla — kalem <select data-stk2="bag-kalem" style={stk2Girdi} disabled={kapali} value={bag.kalem} onChange={(e) => setBag({ ...bag, kalem: e.target.value })}>
                  <option value="">— seçin —</option>{panel.kalemler.filter((k) => !k.bayat).map((k) => (
                    <option key={k.kalem_id} value={k.kalem_id}>{panel.sipNo[k.siparis_id] || k.siparis_id} · {k.kalem_id} · {k.eslenmemis
                      ? `henüz eşlenmemiş (kalem ${stk2Sayi(k.miktar)} ${k.birim || ""}; ilk bağlamada kalemin kendi kimliğiyle eşlenir)`
                      : `kabul edilmemiş ${stk2Sayi(k.kabul_edilmemis)} · bağlı ${stk2Sayi(k.yolda)}`}</option>))}</select></label>
                <label>Miktar <input data-stk2="bag-miktar" style={{ ...stk2Girdi, width: 80 }} disabled={kapali} value={bag.miktar} onChange={(e) => setBag({ ...bag, miktar: e.target.value })} /></label>
                <button type="button" data-stk2="bag-kaydet" disabled={kapali || !bag.kalem || !stk2Pozitif(bag.miktar)} style={stk2Dugme(false, kapali || !bag.kalem || !stk2Pozitif(bag.miktar))}
                  onClick={() => yaz("yolda", { satirlar: [{ alis_kalem_id: bag.kalem, ihtiyac_id: ih.id, yon: "bagla", girilen_miktar: stk2Nokta(bag.miktar) }] },
                    `Alışa bağlama · ${etiket(ih)}`, (r) => `Alışa bağlandı: fiş ${r.no || ""}.`)}>Alışa bağla</button>
              </div>
            </>
          ) : <div style={{ color: "var(--erp-idle)" }} data-stk2-yetki-yok="mal_kabul">Yolda bağı yetkisi yok (stok · mal kabul).</div>}

          {/* ── Bağlı fişler ── */}
          <div style={{ fontWeight: 600, marginTop: 12 }}>Bağlı fişler</div>
          <table style={{ borderCollapse: "collapse", width: "100%" }} data-stk2-bagli-fisler="1">
            <thead><tr><th style={stk2Hucre}>Fiş</th><th style={stk2Hucre}>Tür</th><th style={stk2Hucre}>Miktar (ana)</th><th style={stk2Hucre}>Durum</th><th style={stk2Hucre}></th></tr></thead>
            <tbody>{panel.fisler.map((f) => {
              const tur = f.fis_tur === "TRF" ? "TRF" : f.fis_tur;
              const geri = !f.fis_iptal && STK2_IHTIYAC_GERI_TUR.includes(tur) && geriYetkili(tur === "TRF" ? "AYR" : tur);
              return (
                <tr key={`${f.fis_id}|${f.defter}`} data-stk2-bagli-fis={f.fis_no} data-stk2-bagli-durum={f.fis_iptal ? "geri" : "gecerli"}>
                  <td style={stk2Hucre}>{f.fis_no}</td><td style={stk2Hucre}>{STK2_IHTIYAC_FIS_AD[tur] || tur}</td><td style={stk2Hucre}>{stk2Sayi(f.miktar)}</td>
                  <td style={{ ...stk2Hucre, color: f.fis_iptal ? "var(--erp-void)" : "var(--erp-ok)" }}>{f.fis_iptal ? "Geri alındı" : "Geçerli"}</td>
                  <td style={stk2Hucre}>{geri && <button type="button" data-stk2="bagli-geri" disabled={kapali} style={stk2Dugme(false, kapali)} onClick={() => geriAl(f)}>Geri al</button>}</td>
                </tr>);
            })}
              {!panel.fisler.length && <tr><td colSpan={5} style={stk2Hucre}>Bağlı fiş yok.</td></tr>}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
