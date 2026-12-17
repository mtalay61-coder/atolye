// ═══════════════ 159 (fatura2) — E-1: KESİN FATURANIN MALİ DÜZELTMESİ VE FİZİKSEL İADESİ (17 Aralık; YALNIZ YEREL DAL) ═══════════════
// Sunucu: stok-v2/model2/M9-fatura-duzeltme.sql (kapsam wplan 244). Bu dosya yalnız M9 kuruluysa görünür (stk2M9Kurulu).
//
// UYGULAMA İÇİ MALİ BELGE: düzeltme resmî e-fatura / e-arşiv iadesi ya da iptali DEĞİLDİR; dış servise veri gitmez.
//
// KURALLAR (ekran):
//  * Kesin fatura DEĞİŞMEZ. Düzeltme ayrı belgedir (SD- / AD-): önce önizlenir, sonra BEKLEYEN olarak hazırlanır, ayrı adımda onaylanınca
//    tek ters cari satırı yazılır (satış → Alacak, alış → Borç). Onaylanmış düzeltme iptal edilmez.
//  * Ekran HESAPLAMAZ, TUTAR / FİYAT KAYNAĞI GÖNDERMEZ: yalnız satır no + miktar (iade / eksik) ya da yeni birim fiyat (indirim). Tutarlar,
//    KDV, TRY karşılığı ve cari bakiye etkisi sunucu önizlemesinden; yazım önizleme izini taşır, girdi değişirse önizleme düşer.
//  * Net (önceki KESİN düzeltmeler düşülmüş) sunucu görünümünden okunur (stk2_fatura_net_v); tutar görme izni yoksa "gizli" (0 değil).
//  * Fiziksel iade ayrı işlem: "Fiziksel iade" bölümü stok yazar, cariye yazmaz. Düzeltmede "fiziksel iade de yaz" seçilirse iade düzeltmenin
//    ONAYINDA aynı sunucu işleminde yazılır (biri reddedilirse hiçbiri kalmaz).
//  * Düzeltme / iade faturalanabilir miktarı AÇMAZ: aynı mal yeniden faturalanacaksa kalem miktarı artırılır, yeni sevk / kabul + yeni fatura.
//  * Yazmalar Stk2Modulu `gonder` yolundan, istek kimlikli (belirsiz sonuç kaydı; doğrulama stk2_fatura_duzeltme_istek_sonuc).

const STK2_DUZELTME_NOTU = "Kesin fatura değişmez: hata, kaynağa bağlı AYRI düzeltme belgesiyle (ters cari kaydı) ve gerekirse ayrı fiziksel iade fişiyle giderilir. "
  + "Uygulama içi mali belgedir — resmî e-fatura / e-arşiv iade ya da iptali değildir. Düzeltme ve iade, miktarı yeniden faturalanabilir yapmaz.";
let stk2M9KuruluBellek = false;   // yalnız "kurulu" sonucu saklanır
function stk2M9Kurulu() {
  const [m9, setM9] = useState(stk2M9KuruluBellek);
  useEffect(() => {
    if (stk2M9KuruluBellek) return undefined;
    let iptal = false;
    stk2Oku("stk2_fatura_duzeltme_v?select=id&limit=1").then(() => { stk2M9KuruluBellek = true; if (!iptal) setM9(true); }, () => {});
    return () => { iptal = true; };
  }, []);
  return m9;
}
// Sayı girdisi metni: boşluk kırpılır, ondalık virgül noktaya çevrilir (159-stk2-kabul stk2Metin başka iş görür; ad çakışmasın).
const stk2FdSayi = (x) => String(x == null ? "" : x).trim().replace(",", ".");

// Önizleme: satırlar (net önce → sonra), toplamlar, yön, cari bakiye önce / sonra (faturanın para biriminde; diğer para birimleri ayrı, çevrimsiz).
function Stk2DuzeltmeOnizleme({ o }) {
  if (!o) return null;
  const pb = (o.kaynak || {}).para_birimi;
  const bak = Array.isArray(o.bakiye) ? o.bakiye : null;
  return (
    <div data-stk2-fd-onizleme="1" style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Düzeltme önizlemesi (sunucu hesabı; kaynak faturanın sabit fiyat / KDV / kur değerleri)</div>
      <div style={{ marginBottom: 6 }}>Kaynak <b>{(o.kaynak || {}).no}</b> · belge tarihi <b data-stk2-fd-onz-tarih={o.belge_tarihi}>{o.belge_tarihi}</b> · para birimi <b>{pb}</b>
        {pb !== "TRY" ? <span> · kur <b>{stk2Sayi(String((o.kaynak || {}).kur))}</b> (kaynak)</span> : null} · cari kaydı <b data-stk2-fd-onz-yon={o.yon}>{o.yon}</b></div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ textAlign: "left" }}><th>Kaynak satır</th><th>Tür</th><th>Miktar (ana)</th><th>Yeni birim fiyat</th><th>Net miktar</th><th>Net matrah</th><th>Matrah</th><th>KDV</th><th>Toplam</th></tr></thead>
          <tbody>{(o.satirlar || []).map((s) => (
            <tr key={s.satir_no} data-stk2-fd-onz-satir={s.kaynak_satir_no} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
              <td>{s.kaynak_satir_no}</td><td>{s.tur === "miktar" ? "miktar (iade / eksik)" : "fiyat indirimi"}</td>
              <td>{s.tur === "miktar" ? stk2Sayi(String(s.miktar)) : "—"}</td>
              <td>{s.tur === "fiyat" ? `${stk2Sayi(String(s.gecerli_fiyat_once))} → ${stk2Sayi(String(s.yeni_birim_fiyat))} ${pb}` : "—"}</td>
              <td>{stk2Sayi(String(s.net_miktar_once))} → {stk2Sayi(String(s.net_miktar_sonra))}</td>
              <td><Stk2Para x={s.net_matrah_once} pb={pb} /> → <Stk2Para x={s.net_matrah_sonra} pb={pb} /></td>
              <td><Stk2Para x={s.matrah} pb={pb} /></td><td><Stk2Para x={s.kdv_tutari} pb={pb} /></td><td><Stk2Para x={s.toplam} pb={pb} ad={`fd-satir-${s.kaynak_satir_no}`} /></td>
            </tr>))}</tbody>
        </table>
      </div>
      <div style={{ marginTop: 6 }} data-stk2-fd-onz-toplam="1">
        Matrah <Stk2Para x={o.matrah} pb={pb} ad="fd-matrah" /> · KDV <Stk2Para x={o.kdv_tutari} pb={pb} ad="fd-kdv" /> · <b>Düzeltme toplamı <Stk2Para x={o.toplam} pb={pb} ad="fd-toplam" /></b>
        {pb !== "TRY" && <span> · TRY karşılığı <Stk2Para x={o.toplam_try} pb="TRY" ad="fd-toplam-try" /></span>}
        {o.tam_ters && <div data-stk2-fd-tam-ters="1" style={{ fontSize: 12 }}>Bu düzeltmeyle faturanın kalan bütün neti sıfırlanır.</div>}
      </div>
      <div style={{ marginTop: 6 }} data-stk2-fd-bakiye="1">
        <b>Cari bakiye etkisi</b> (Σ Borç − Σ Alacak, defter bakışına göre; ödeme kayıtlarına dokunulmaz, ödeme eşleştirmesi yapılmaz):{" "}
        {!bak ? <span data-stk2-fd-bakiye-gizli="1" style={{ color: "var(--erp-idle)" }}>gizli (cari tutarlarını görme izni yok)</span>
          : bak.map((b) => (
            <div key={b.bakis} data-stk2-fd-bakis={b.bakis}>
              {b.bakis}: {b.durum === "hesaplandi"
                ? <span><span data-stk2-fd-bakiye-once={String(b.once)}>{stk2ParaBicim(b.once)}</span> → <b data-stk2-fd-bakiye-sonra={String(b.sonra)}>{stk2ParaBicim(b.sonra)}</b> {b.para_birimi}
                  {b.diger && Object.keys(b.diger).length ? <span> · öteki para birimleri (çevrilmez): {Object.entries(b.diger).map(([k, v]) => `${stk2ParaBicim(v)} ${k}`).join(", ")}</span> : null}</span>
                : <span data-stk2-fd-bakiye-hesaplanamiyor="1">hesaplanamıyor — {b.neden}</span>}
            </div>))}
      </div>
    </div>
  );
}

// Kesin faturanın düzeltme / iade paneli (fatura listesinde "Düzelt / iade").
function Stk2FaturaDuzeltme({ f, yetki, depolar, yazilabilir, gonder, setIleti, yenile, setYenile }) {
  const satis = f.tur === "satis";
  const hazirlaY = yetki("fatura", satis ? "satis" : "alis");
  const onayY = yetki("fatura", satis ? "satis" : "alis_onay");
  const iadeY = yetki("stok", satis ? "sevk" : "mal_kabul");
  const [net, setNet] = useState(null);
  const [liste, setListe] = useState(null);
  const [iadeler, setIadeler] = useState(null);
  const [kip, setKip] = useState("kismi");
  const [girdi, setGirdi] = useState({});             // kaynak satır no → { tur: "miktar" | "fiyat", deger }
  const [tarih, setTarih] = useState("");
  const [gerekce, setGerekce] = useState("");
  const [fiz, setFiz] = useState(false);
  const [iadeDepo, setIadeDepo] = useState("");       // boş = kaynak satırın deposu (sunucu)
  const [onz, setOnz] = useState(null);
  const [iptalNeden, setIptalNeden] = useState({});
  const [ayriIade, setAyriIade] = useState({});       // satır no → { miktar, depo }
  const [calisiyor, setCalisiyor] = useState(false);
  useEffect(() => {
    let iptal = false;
    const q = stk2Q(f.id);
    Promise.all([
      stk2Oku(`stk2_fatura_net_v?fatura_id=eq.${q}&select=satir_no,urun_ad,depo_id,katsayi,kaynak_miktar,net_miktar,iade_edilen,iade_edilebilir,kdv_orani,tutar_gizli,birim_fiyat,gecerli_fiyat,kaynak_matrah,net_matrah,net_kdv&order=satir_no`),
      stk2Oku(`stk2_fatura_duzeltme_v?kaynak_fatura_id=eq.${q}&select=id,no,kip,durum,belge_tarihi,gerekce,fiziksel_iade,iade_fis_no,cari_hareketi,cari_yon,hazirlayan,onaylayan,hazirlayan_ayni,iptal_eden,iptal_nedeni,tutar_gizli,matrah,kdv_tutari,toplam,para_birimi&order=olusturma.desc`),
      stk2Oku(`stk2_fatura_iade_v?kaynak_fatura_id=eq.${q}&select=id,kaynak_satir_no,miktar,iade_fis_no,iade_fis_tur,duzeltme_no,yazan,cozuldu&order=id`),
    ]).then(([n, l, i]) => { if (!iptal) { setNet(n); setListe(l); setIadeler(i); } },
      (e) => { if (!iptal) { setNet([]); setListe([]); setIadeler([]); setIleti({ tur: "ret", metin: `Düzeltme bilgisi okunamadı: ${String(e.message || e).slice(0, 160)}` }); } });
    return () => { iptal = true; };
  }, [f.id, yenile]); // eslint-disable-line
  const kapali = calisiyor || !yazilabilir;
  const pb = f.para_birimi;
  // Miktar pozitif olmalı; yeni fiyat 0 olabilir (tam indirim) — biçim denetimi burada, sınır denetimi sunucuda.
  const satirlarYuk = Object.entries(girdi).filter(([, g]) => g && (g.tur === "fiyat" ? /^\d+([.,]\d+)?$/.test(String(g.deger).trim()) : stk2Pozitif(g.deger)))
    .map(([no, g]) => ({ satir_no: Number(no), ...(g.tur === "fiyat" ? { yeni_birim_fiyat: stk2FdSayi(g.deger) } : { miktar: stk2FdSayi(g.deger) }),
      ...(fiz && g.tur !== "fiyat" && iadeDepo ? { iade_depo_id: iadeDepo } : {}) }))
    .sort((a, b) => a.satir_no - b.satir_no);
  const yuk = { fatura_id: f.id, kip, gerekce: gerekce.trim(), ...(tarih ? { belge_tarihi: tarih } : {}), ...(fiz ? { fiziksel_iade: true } : {}),
    ...(kip === "kismi" ? { satirlar: satirlarYuk } : {}), ...(kip === "tam" && fiz && iadeDepo ? { iade_depo_id: iadeDepo } : {}) };
  // Önizleme anahtarı = sunucu izinin kapsadığı alanlar (stk2_m9_iz: gerekçe DIŞINDA). Gerekçe yazmak önizlemeyi bayatlatmaz; gerekçe yazım
  // yüküyle gider (e1-ekran E-3: önceden gerekçe yazılınca «hazırla» hiç açılmıyordu).
  const anahtar = JSON.stringify({ ...yuk, gerekce: undefined });
  const onzGecerli = onz && onz.anahtar === anahtar;
  const hazirlanabilir = hazirlaY && (kip === "tam" || satirlarYuk.length > 0);
  const onizle = async () => {
    if (kapali || !hazirlanabilir) return;
    setCalisiyor(true);
    try { const o = await stk2Rpc("stk2_fatura_duzeltme_onizle", { p: yuk }); setOnz({ anahtar, o }); setIleti(null); }
    catch (e) { setOnz(null); setIleti({ tur: "ret", metin: `Düzeltme önizlemesi yapılamadı — hiçbir şey yazılmadı.\n${String(e.message || e)}` }); }
    finally { setCalisiyor(false); }
  };
  const hazirla = async () => {
    if (kapali || !onzGecerli || !gerekce.trim()) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2fd");
      const p = { istek, ...yuk, onizleme_iz: onz.o.iz };
      const s = await gonder({ tur: "fatura_duzeltme", istek, govde: JSON.stringify({ p }), etiket: `Fatura düzeltmesi · ${f.no}`, zaman: new Date().toISOString() });
      if (s.ok) {
        setIleti({ tur: "ok", metin: `Düzeltme ${(s.r || {}).no} hazırlandı: ONAY BEKLİYOR — cariye ve stoğa henüz yazılmadı.` });
        setGirdi({}); setGerekce(""); setTarih(""); setFiz(false); setIadeDepo(""); setOnz(null); setYenile((n) => n + 1);
      } else if (!s.belirsiz) { setOnz(null); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };
  const onayla = async (d) => {
    if (kapali || !window.confirm(`Düzeltme ${d.no} onaylansın mı? Kesinleşir: cariye ${d.cari_yon} yazılır${d.fiziksel_iade ? " ve fiziksel iade fişi aynı işlemde yazılır" : ""}; sonra iptal edilemez.`)) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2fo");
      const s = await gonder({ tur: "fatura_duzeltme_onay", istek, govde: JSON.stringify({ p: { istek, duzeltme_id: d.id } }), etiket: `Fatura düzeltmesi ${d.no}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: `Düzeltme ${r.no} kesinleşti${r.cari_hareketi ? ` — cariye ${d.cari_yon} yazıldı` : ""}${r.iade_fis_no ? ` · iade fişi ${r.iade_fis_no}` : ""}.` });
        setYenile((n) => n + 1);
      } else if (!s.belirsiz) setYenile((n) => n + 1);
    } finally { setCalisiyor(false); }
  };
  const iptalEt = async (d) => {
    const neden = String(iptalNeden[d.id] || "").trim();
    if (kapali || !neden) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2fi");
      const s = await gonder({ tur: "fatura_duzeltme_iptal", istek, govde: JSON.stringify({ p: { istek, duzeltme_id: d.id, neden } }), etiket: `Fatura düzeltmesi ${d.no}`, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `Bekleyen düzeltme ${d.no} iptal edildi (cari / stok yazılmamıştı).` }); setIptalNeden((x) => ({ ...x, [d.id]: "" })); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };
  const ayriIadeYuk = Object.entries(ayriIade).filter(([, a]) => a && stk2Pozitif(a.miktar))
    .map(([no, a]) => ({ satir_no: Number(no), miktar: stk2FdSayi(a.miktar), ...(a.depo ? { depo_id: a.depo } : {}) })).sort((a, b) => a.satir_no - b.satir_no);
  const iadeYaz = async () => {
    if (kapali || !iadeY || !ayriIadeYuk.length) return;
    if (!window.confirm(`${ayriIadeYuk.length} satır fiziksel iade yazılsın mı? ${satis ? "Mal depoya GİRER" : "Mal depodan ÇIKAR"}; cari ve fatura tutarı DEĞİŞMEZ (mali düzeltme ayrı).`)) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2fia");
      const s = await gonder({ tur: "fatura_iade", istek, govde: JSON.stringify({ p: { istek, fatura_id: f.id, satirlar: ayriIadeYuk } }), etiket: `Fatura iadesi · ${f.no}`, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `Fiziksel iade yazıldı: ${(s.r || {}).iade_fis_no} (${satis ? "giriş" : "çıkış"}); cari değişmedi.` }); setAyriIade({}); setYenile((n) => n + 1); }
      else if (!s.belirsiz) setYenile((n) => n + 1);
    } finally { setCalisiyor(false); }
  };
  const depoAd = (id) => ((depolar || []).find((d) => d.id === id) || {}).ad || id;
  const aktifDepolar = (depolar || []).filter((d) => d.aktif !== false);
  const durumAd = { kesin: "kesin", bekleyen: "ONAY BEKLİYOR", iptal: "iptal" };
  const netVar = (net || []).some((n) => Number(n.net_miktar) > 0);
  return (
    <div data-stk2-fd-panel={f.no} style={{ marginTop: 8, padding: 8, border: "1px dashed var(--erp-accent)", borderRadius: "var(--erp-r-md)" }}>
      <div data-stk2-fd-not="1" style={{ fontSize: 12, marginBottom: 6 }}>{STK2_DUZELTME_NOTU}</div>
      {net && (
        <div style={{ overflowX: "auto" }}>
          <div style={{ fontWeight: 700, margin: "4px 0" }}>Satırların net durumu (yalnız KESİN düzeltmeler düşülür)</div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead><tr style={{ textAlign: "left" }}><th>#</th><th>Ürün</th><th>Fatura miktarı</th><th>Net miktar</th><th>Geçerli fiyat</th><th>Net matrah</th><th>Net KDV</th><th>Fiziksel iade (edilen / edilebilir)</th>
              {kip === "kismi" && hazirlaY && <th>Düzeltme</th>}</tr></thead>
            <tbody>{net.map((n) => {
              const g = girdi[n.satir_no] || { tur: "miktar", deger: "" };
              return (
                <tr key={n.satir_no} data-stk2-fd-net={n.satir_no} data-net-miktar={String(n.net_miktar)} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                  <td>{n.satir_no}</td><td>{n.urun_ad}</td><td>{stk2Sayi(String(n.kaynak_miktar))}</td><td><b>{stk2Sayi(String(n.net_miktar))}</b></td>
                  <td>{n.tutar_gizli || n.gecerli_fiyat == null ? <span style={{ color: "var(--erp-idle)" }}>gizli</span> : `${stk2Sayi(String(n.gecerli_fiyat))} ${pb}`}</td>
                  <td><Stk2Para x={n.net_matrah} pb={pb} gizli={n.tutar_gizli} ad={`fd-net-${n.satir_no}`} /></td><td><Stk2Para x={n.net_kdv} pb={pb} gizli={n.tutar_gizli} /></td>
                  <td data-stk2-fd-iade-edilebilir={String(n.iade_edilebilir)}>{stk2Sayi(String(n.iade_edilen))} / {stk2Sayi(String(n.iade_edilebilir))}</td>
                  {kip === "kismi" && hazirlaY && (
                    <td>{Number(n.net_miktar) > 0 && (
                      <span>
                        <select data-stk2="fd-satir-tur" style={stk2Girdi} disabled={kapali} value={g.tur} onChange={(e) => setGirdi({ ...girdi, [n.satir_no]: { tur: e.target.value, deger: "" } })}>
                          <option value="miktar">miktar (iade / eksik)</option><option value="fiyat">yeni birim fiyat (indirim)</option></select>{" "}
                        <input data-stk2="fd-satir-deger" data-satir={n.satir_no} style={{ ...stk2Girdi, width: 90 }} disabled={kapali} inputMode="decimal" value={g.deger}
                          placeholder={g.tur === "fiyat" ? "yeni fiyat" : `en çok ${stk2Sayi(String(n.net_miktar))}`} onChange={(e) => setGirdi({ ...girdi, [n.satir_no]: { tur: g.tur, deger: e.target.value } })} />
                      </span>)}</td>)}
                </tr>);
            })}</tbody>
          </table>
        </div>
      )}
      {hazirlaY && netVar && (
        <div style={{ marginTop: 8 }} data-stk2-fd-form="1">
          <label><input type="radio" name={`fd-kip-${f.id}`} data-stk2="fd-kip-kismi" disabled={kapali} checked={kip === "kismi"} onChange={() => setKip("kismi")} /> Kısmi (satır seçerek)</label>{" "}
          <label><input type="radio" name={`fd-kip-${f.id}`} data-stk2="fd-kip-tam" disabled={kapali} checked={kip === "tam"} onChange={() => setKip("tam")} /> Tam (kalan bütün net ters yazılır)</label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginTop: 6 }}>
            <label>Düzeltme belge tarihi <input type="date" data-stk2="fd-tarih" style={stk2Girdi} disabled={kapali} value={tarih} onChange={(e) => setTarih(e.target.value)} />
              <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}> boş = bugün; kaynak faturadan önce olamaz</span></label>
            <label>Gerekçe (zorunlu) <input data-stk2="fd-gerekce" style={{ ...stk2Girdi, width: 260 }} disabled={kapali} value={gerekce} maxLength={500} onChange={(e) => setGerekce(e.target.value)} /></label>
            <label><input type="checkbox" data-stk2="fd-fiziksel" disabled={kapali} checked={fiz} onChange={(e) => setFiz(e.target.checked)} /> Fiziksel iade de yaz (onayda, aynı işlemde; {satis ? "depoya giriş" : "depodan çıkış"})</label>
            {fiz && <label>İade deposu <select data-stk2="fd-iade-depo" style={stk2Girdi} disabled={kapali} value={iadeDepo} onChange={(e) => setIadeDepo(e.target.value)}>
              <option value="">kaynak satırın deposu</option>{aktifDepolar.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select></label>}
          </div>
          {fiz && !iadeY && <div style={{ fontSize: 12, color: "var(--erp-wait)" }}>Fiziksel iadeli düzeltmenin ONAYI ayrıca {satis ? "Stok · Sevk" : "Stok · Mal kabul"} izni ister.</div>}
          <div style={{ marginTop: 6 }}>
            <button type="button" data-stk2="fd-onizle" disabled={kapali || !hazirlanabilir} style={stk2Dugme(false, kapali || !hazirlanabilir)} onClick={onizle}>Önizle</button>{" "}
            <button type="button" data-stk2="fd-hazirla" disabled={kapali || !onzGecerli || !gerekce.trim()} style={stk2Dugme(true, kapali || !onzGecerli || !gerekce.trim())} onClick={hazirla}>Düzeltmeyi hazırla (onaya)</button>
            {onz && !onzGecerli && <span data-stk2-fd-onz-bayat="1" style={{ marginLeft: 8, color: "var(--erp-wait)" }}>Girdi değişti — yeniden önizleyin.</span>}
          </div>
          {onzGecerli && <Stk2DuzeltmeOnizleme o={onz.o} />}
        </div>
      )}
      {hazirlaY && net && !netVar && <div data-stk2-fd-net-yok="1" style={{ marginTop: 6, color: "var(--erp-idle)" }}>Faturanın düzeltilecek neti kalmadı (tamamen düzeltilmiş).</div>}
      {!hazirlaY && <div style={{ marginTop: 6, fontSize: 12 }}>Düzeltme hazırlamak için {satis ? "Fatura · Satış faturası kesme" : "Fatura · Alış faturası hazırlama"} izni gerekir.</div>}
      {liste && liste.length > 0 && (
        <div style={{ marginTop: 8 }} data-stk2-fd-liste="1">
          <div style={{ fontWeight: 700 }}>Bu faturanın düzeltmeleri</div>
          {liste.map((d) => (
            <div key={d.id} data-stk2-fd={d.no} data-stk2-fd-durum={d.durum} style={{ borderTop: "1px solid var(--erp-line-soft)", padding: "4px 0", fontSize: 12 }}>
              <b>{d.no}</b> · {d.kip === "tam" ? "tam" : "kısmi"} · <span data-stk2-fd-durum-ad={d.durum}>{durumAd[d.durum] || d.durum}</span> · belge tarihi {d.belge_tarihi} · cari {d.cari_yon}
              {" "}· toplam <Stk2Para x={d.toplam} pb={d.para_birimi} gizli={d.tutar_gizli} ad={`fd-${d.no}`} />{d.fiziksel_iade ? ` · fiziksel iadeli${d.iade_fis_no ? ` (${d.iade_fis_no})` : ""}` : ""}
              <div style={{ color: "var(--erp-text-2)" }}>gerekçe: {d.gerekce} · hazırlayan {d.hazirlayan || "gizli"}{d.onaylayan ? ` · onaylayan ${d.onaylayan}${d.hazirlayan_ayni ? " (aynı kişi)" : ""}` : ""}
                {d.iptal_eden ? ` · iptal eden ${d.iptal_eden} (${d.iptal_nedeni || ""})` : ""}</div>
              {d.durum === "bekleyen" && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 2 }}>
                  {onayY && (!d.fiziksel_iade || iadeY) && <button type="button" data-stk2="fd-onayla" disabled={kapali} style={stk2Dugme(true, kapali)} onClick={() => onayla(d)}>Onayla (kesinleştir)</button>}
                  {(hazirlaY || onayY) && (
                    <span><input data-stk2="fd-iptal-neden" placeholder="iptal nedeni (zorunlu)" style={{ ...stk2Girdi, width: 200 }} disabled={kapali} value={iptalNeden[d.id] || ""}
                      onChange={(e) => setIptalNeden({ ...iptalNeden, [d.id]: e.target.value })} />{" "}
                      <button type="button" data-stk2="fd-iptal" disabled={kapali || !String(iptalNeden[d.id] || "").trim()} style={stk2Dugme(false, kapali || !String(iptalNeden[d.id] || "").trim())} onClick={() => iptalEt(d)}>Bekleyeni iptal et</button></span>)}
                </div>)}
              {d.durum === "kesin" && <div style={{ color: "var(--erp-text-2)" }}>Kesin: değiştirilemez / iptal edilemez.</div>}
            </div>))}
        </div>
      )}
      {iadeY && net && net.some((n) => Number(n.iade_edilebilir) > 0) && (
        <div style={{ marginTop: 8 }} data-stk2-fd-ayri-iade="1">
          <div style={{ fontWeight: 700 }}>Fiziksel iade (mali düzeltmeden AYRI; cariye yazmaz, {satis ? "depoya giriş" : "depodan çıkış"})</div>
          {net.filter((n) => Number(n.iade_edilebilir) > 0).map((n) => {
            const a = ayriIade[n.satir_no] || { miktar: "", depo: "" };
            return (
              <div key={n.satir_no} data-stk2-fd-iade-satir={n.satir_no} style={{ fontSize: 12, marginTop: 2 }}>
                Satır {n.satir_no} ({n.urun_ad}) — en çok {stk2Sayi(String(n.iade_edilebilir))}:{" "}
                <input data-stk2="fd-iade-miktar" data-satir={n.satir_no} style={{ ...stk2Girdi, width: 80 }} disabled={kapali} inputMode="decimal" value={a.miktar}
                  onChange={(e) => setAyriIade({ ...ayriIade, [n.satir_no]: { ...a, miktar: e.target.value } })} />{" "}
                <select data-stk2="fd-iade-depo-satir" style={stk2Girdi} disabled={kapali} value={a.depo} onChange={(e) => setAyriIade({ ...ayriIade, [n.satir_no]: { ...a, depo: e.target.value } })}>
                  <option value="">kaynak deposu ({depoAd(n.depo_id)})</option>{aktifDepolar.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select>
              </div>);
          })}
          <button type="button" data-stk2="fd-iade-yaz" disabled={kapali || !ayriIadeYuk.length} style={{ ...stk2Dugme(false, kapali || !ayriIadeYuk.length), marginTop: 4 }} onClick={iadeYaz}>Fiziksel iadeyi yaz</button>
        </div>
      )}
      {iadeler && iadeler.length > 0 && (
        <div style={{ marginTop: 8, fontSize: 12 }} data-stk2-fd-iadeler="1">
          <div style={{ fontWeight: 700 }}>Fiziksel iadeler</div>
          {iadeler.map((i) => (
            <div key={i.id} data-stk2-fd-iade={i.iade_fis_no}>Satır {i.kaynak_satir_no}: {stk2Sayi(String(i.miktar))} · {i.iade_fis_no} ({i.iade_fis_tur}){i.duzeltme_no ? ` · düzeltme ${i.duzeltme_no}` : " · ayrı iade"}
              {i.cozuldu ? " · fiş geri alındı (bağ çözüldü)" : ""} · yazan {i.yazan || "gizli"}</div>))}
        </div>
      )}
    </div>
  );
}
