// ═══════════════ 159 (üretim) — A3-E2: ÜRETİME BAŞLAT (12 Aralık; YALNIZ YEREL DAL) ═══════════════
// Kapsam (226 §A3-E2, kullanıcı 12 Aralık: "yalnız A3-E2 'Üretime başlat' ekranını yerelde uygula: bütün proses ihtiyaçları, depo bazında
// ayırma, yolda ve eksik miktarlar açıkça gösterilsin. Başlatma tek işlem olsun; yanıt kaybında aynı istek güvenle doğrulansın.
// A3-E3 ve sonrasına geçme."). İşi Ver, Teslim Al, iade / aktarım / kapanış, başlatmanın geri alınması BURADA YOK (A3-E3..E5).
//
// KURALLAR:
//  * Başlatılabilirlik ön bilgisi yalnız ekran kolaylığı (aşama, proses ilerlemesi, stoğa eklenmiş, eski rezervasyon bağı, eski atama,
//    açık dönemden önce açılmış). Kararı SUNUCU verir (M2204); ekran bayat olabilir, ret aynen gösterilir.
//  * KİMLİK (kullanıcı kuralı: seçimler kimlik taşır, ad yalnız gösterim; belirsizlikte kayıt durur): adımın prosesi Tanımlar'daki proses
//    KİMLİĞİYLE seçilir, ihtiyacın malzemesi ürün kimliği + `stk2_varyant_v` varyant kimliğiyle. Reçete (bugünkü kart) proses ve renkleri
//    AD olarak tuttuğu için reçete satırları yalnız BAŞVURU olarak gösterilir (adımın altında, Tanımlar proses adıyla eşleşenler; eşleşmeyen
//    satırlar ayrı listede, hiçbiri gizlenmez). Reçeteden adım ya da varyant KENDİLİĞİNDEN kurulmaz (Claude'un teknik kararı; adla otomatik
//    eşleme kullanıcı kararına açık nokta). Reçete satırındaki hammadde ürün kimliği (hammaddeUrunId) kimliktir: "İhtiyaç olarak ekle" yalnız
//    ürünü doldurur; varyantı ve miktarı kullanıcı seçer / girer. Miktar önerisi yalnız yazı olarak görünür, kendiliğinden yazılmaz.
//  * K-A3-1: ayırma her ihtiyaçta DEPO DEPO ayrı girilir (stk2_ayirma_oneri_v: depoda / ayrılmış / serbest + varsayılan işareti). Hiçbir depoya
//    kendiliğinden miktar yazılmaz; sunucuya yalnız miktar girilen (depo, miktar) satırları gider.
//  * Yolda: yeni açılan ihtiyacın yolda bağı yoktur (0) — alışa bağlama başlatmadan sonra İhtiyaçlar sekmesinde. Sütun yine görünür.
//    Eksik = ihtiyaç − ayrılacak − yolda (önizleme; kırmızı, başlatmayı ENGELLEMEZ). Başlatmadan sonra sayılar sunucu görünümünden
//    (`stk2_uretim_ihtiyac_v`) okunur — ekran hesabı yalnız önizleme.
//  * TEK İŞLEM: adımlar + ihtiyaçlar + ayırma tek `stk2_uretim_baslat` çağrısı (istek kimlikli). Stk2Modulu `gonder` yolu: belirsiz kaydı
//    gönderimden ÖNCE yazılır; yanıt kaybında "Durumu doğrula" (`stk2_istek_sonuc`) ya da "Aynı işlemi yeniden gönder" (aynı kimlik,
//    sunucu saklı sonucu döner — ikinci başlatma / ikinci AYR fişi açılmaz).
//  * Mali alan (fiyat, tutar, maliyet, ücret) okunmaz, gösterilmez. Tanımlar prosesinden yalnız kimlik / ad / sıra kullanılır.

function Stk2UretimBaslat({ urunler, tanimlar, depolar, birimler, acikDonem, baslatYetkili, ayirmaYetkili, yazilabilir, formSifir, gonder, setIleti,
  yenile, setYenile }) {
  const [liste, setListe] = useState(null);          // aday üretimler (+ nedenler) ve başlatılmışlar
  const [secili, setSecili] = useState("");          // üretim kimliği
  const [adimlar, setAdimlar] = useState([]);        // [{k, proses_id}] — sıra = dizideki yer + 1
  const [ihtiyaclar, setIhtiyaclar] = useState([]);  // [{k, adimK, urun_id, varyant_id, miktar, ayir: {depo_id: girilen}}]
  const [varyantlar, setVaryantlar] = useState({});  // urun_id → [{varyant_id, renk_ad, renk_kod, olcu_ad}]
  const [anaBirim, setAnaBirim] = useState({});      // urun_id → ana birim kimliği
  const [oneri, setOneri] = useState({});            // varyant_id → [{depo_id, depo_ad, depoda, ayrilan, serbest, varsayilan}]
  const [onay, setOnay] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [baslamis, setBaslamis] = useState(null);    // seçili üretim başlatılmışsa sunucu görünümleri
  const sayac = useRef(0);
  const yeniK = () => `k${++sayac.current}`;

  const prosesler = useMemo(() => ((tanimlar && tanimlar.prosesler) || []).filter((p) => p && p.id)
    .map((p) => ({ id: p.id, ad: p.ad, sira: p.sira })).sort((a, b) => (a.sira ?? 999) - (b.sira ?? 999) || String(a.ad).localeCompare(String(b.ad), "tr")), [tanimlar]);
  const prosesAd = (id) => (prosesler.find((p) => p.id === id) || {}).ad || id;
  const urunAd = (id) => ((urunler || []).find((u) => u.id === id) || {}).ad || id;
  const birimAd = (id) => { const b = (birimler || []).find((x) => x.id === id); return b ? (b.kisa || b.ad) : ""; };
  const depoAd = (id) => ((depolar || []).find((d) => d.id === id) || {}).ad || id;

  // ── Aday üretimler + ön bilgi ──
  const oku = useCallback(async () => {
    try {
      const [u, s2, don] = await Promise.all([
        stk2Oku("uretim?select=id,siparis_no,urun_id,model,adet,asama,renk,olusturma,rezervasyon_siparis_id,stoga_eklendi_mi,proses_ilerleme&order=olusturma.desc&limit=100"),
        stk2Oku("stk2_uretim_v?select=uretim_id"),
        acikDonem ? stk2Oku(`stk2_donem?id=eq.${stk2Q(acikDonem)}&select=id,baslangic`) : Promise.resolve([]),
      ]);
      const ids = u.map((x) => x.id);
      const at = ids.length ? await stk2Oku(`uretim_atamalari?uretim_id=in.(${ids.map(stk2Q).join(",")})&select=uretim_id`) : [];
      const atamali = new Set(at.map((x) => x.uretim_id));
      const basladi = new Set(s2.map((x) => x.uretim_id));
      const bas = don[0] && don[0].baslangic ? new Date(don[0].baslangic).getTime() : null;
      setListe(u.map((x) => {
        const n = [];
        if (bas != null && (!x.olusturma || new Date(x.olusturma).getTime() < bas)) n.push(`açık dönemden (${acikDonem}) önce açılmış`);
        if ((x.asama || "") !== "Planlandı") n.push(`aşama «${x.asama || "boş"}»`);
        if (Array.isArray(x.proses_ilerleme) && x.proses_ilerleme.length) n.push("proses ilerlemesi var");
        if (x.stoga_eklendi_mi) n.push("stoğa eklenmiş");
        if (x.rezervasyon_siparis_id) n.push("eski rezervasyon bağı var");
        if (atamali.has(x.id)) n.push("eski ataması var");
        return { ...x, baslatildi: basladi.has(x.id), nedenler: n };
      }));
    } catch (e) { setListe([]); setIleti({ tur: "ret", metin: `Üretimler okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, [acikDonem]); // eslint-disable-line
  useEffect(() => { oku(); }, [oku, yenile]);
  const u = liste && secili ? liste.find((x) => x.id === secili) : null;

  // Başlatılmış üretim: sonuç ve sayılar sunucudan (işlem / AYR fiş no, ihtiyaç / ayrılan / yolda / eksik, depo depo ayrılan, bağlı fişler).
  const baslamisOku = useCallback(async (id) => {
    if (!id) { setBaslamis(null); return; }
    try {
      const v = await stk2Oku(`stk2_uretim_v?uretim_id=eq.${stk2Q(id)}&select=uretim_id,uretim_durumu,malzeme_hesabi,adim_sayisi`);
      if (!v.length) { setBaslamis(null); return; }
      const [ih, islem, fis] = await Promise.all([
        stk2Oku(`stk2_uretim_ihtiyac_v?uretim_id=eq.${stk2Q(id)}&select=ihtiyac_id,adim_sira,proses_id,varyant_id,urun_ad,renk_ad,olcu_ad,ihtiyac,ayrilan,yolda,eksik&order=adim_sira,ihtiyac_id`),
        stk2Oku(`stk2_uretim_islem_v?uretim_id=eq.${stk2Q(id)}&select=islem_id,tur,fis_no,fis_tur,iptal,olusturma&order=olusturma`),
        stk2Oku(`stk2_uretim_islem_fis_v?uretim_id=eq.${stk2Q(id)}&select=islem_id,islem_tur,sira,fis_no,fis_tur,fis_iptal&order=islem_id,sira`),
      ]);
      const tah = ih.length ? await stk2Oku(`stk2_tahsis_v?ihtiyac_id=in.(${ih.map((x) => stk2Q(x.ihtiyac_id)).join(",")})&select=ihtiyac_id,depo_ad,ayrilan`) : [];
      setBaslamis({ v: v[0], ih, islem, fis, tah });
    } catch (e) { setBaslamis(null); setIleti({ tur: "ret", metin: `Başlatılmış üretim okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { baslamisOku(secili); }, [secili, yenile, u && u.baslatildi]); // eslint-disable-line

  const temizle = () => { setAdimlar([]); setIhtiyaclar([]); setOnay(false); };
  useEffect(() => { temizle(); }, [secili]);
  useEffect(() => { if (formSifir) temizle(); }, [formSifir]);

  // ── İhtiyaç satırı yardımcıları ──
  const urunHazirla = async (urunId) => {
    if (!urunId || varyantlar[urunId]) return;
    try {
      const [vr, ay] = await Promise.all([
        stk2Oku(`stk2_varyant_v?urun_id=eq.${stk2Q(urunId)}&aktif=is.true&select=varyant_id,renk_ad,renk_kod,olcu_ad&order=renk_ad,olcu_ad`),
        stk2Oku(`urun_stok_ayar?urun_id=eq.${stk2Q(urunId)}&select=urun_id,ana_birim_id`),
      ]);
      setVaryantlar((m) => ({ ...m, [urunId]: vr }));
      setAnaBirim((m) => ({ ...m, [urunId]: ay[0] ? ay[0].ana_birim_id : "" }));
    } catch (e) { setIleti({ tur: "ret", metin: `Ürün varyantları okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  };
  const oneriOku = async (vid) => {
    if (!vid) return;
    try {
      const r = await stk2Oku(`stk2_ayirma_oneri_v?varyant_id=eq.${stk2Q(vid)}&select=depo_id,depo_ad,depoda,ayrilan,serbest,varsayilan&order=depo_ad`);
      setOneri((m) => ({ ...m, [vid]: r }));
    } catch (e) { setIleti({ tur: "ret", metin: `Depo durumu okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  };
  // Kesin ret / yenilemede depo sayıları yeniden okunur (başka cihaz arada ayırmış olabilir); girilenler korunur.
  useEffect(() => { [...new Set(ihtiyaclar.map((x) => x.varyant_id).filter(Boolean))].forEach(oneriOku); }, [yenile]); // eslint-disable-line
  const ihGuncelle = (k, ek) => { setOnay(false); setIhtiyaclar((l) => l.map((x) => (x.k === k ? { ...x, ...ek } : x))); };
  const ihEkle = (adimK, urunId) => { setOnay(false); setIhtiyaclar((l) => [...l, { k: yeniK(), adimK, urun_id: urunId || "", varyant_id: "", miktar: "", ayir: {} }]); if (urunId) urunHazirla(urunId); };

  // ── Reçete başvurusu (yalnız gösterim) ──
  const urun = u ? (urunler || []).find((x) => x.id === u.urun_id) : null;
  const recete = (urun && Array.isArray(urun.recete) ? urun.recete : []);
  const renkUygun = (r) => !r.mamulRenk || !u || !u.renk || r.mamulRenk === u.renk;
  const receteUygun = recete.filter(renkUygun);
  const receteBaskaRenk = recete.length - receteUygun.length;
  const secilenProsesAdlari = new Set(adimlar.map((a) => prosesAd(a.proses_id)).filter(Boolean));
  const receteEslesmeyen = receteUygun.filter((r) => !secilenProsesAdlari.has(r.proses));
  const receteProsesSirasi = [...new Set(receteUygun.map((r) => r.proses).filter(Boolean))];
  const oneriMiktar = (r) => (r.mamulBeden || !u ? null : stk2Carp(String(r.miktar ?? ""), String(u.adet ?? "")));
  const receteSatir = (r, i, adimK) => (
    <tr key={`${r.id || i}`} data-stk2-recete-satir={r.hammaddeUrunId || ""}>
      <td style={stk2Hucre}>{r.hammaddeAd || urunAd(r.hammaddeUrunId)}</td>
      <td style={stk2Hucre}>{[r.renk, r.beden].filter(Boolean).join(" / ") || "—"}</td>
      <td style={stk2Hucre}>{r.mamulBeden ? `beden ${r.mamulBeden}` : "tüm bedenler"}</td>
      <td style={stk2Hucre}>{stk2Sayi(r.miktar)} {r.birim || ""} / adet{oneriMiktar(r) ? ` · öneri ${stk2Sayi(oneriMiktar(r))} ${r.birim || ""} (× ${stk2Sayi(u.adet)})` : ""}</td>
      <td style={stk2Hucre}>{adimK && r.hammaddeUrunId
        ? <button type="button" data-stk2="recete-ekle" disabled={calisiyor} style={stk2Dugme(false, calisiyor)} onClick={() => ihEkle(adimK, r.hammaddeUrunId)}>İhtiyaç olarak ekle</button>
        : (r.hammaddeUrunId ? "" : "hammadde kimliği yok — elle seçin")}</td>
    </tr>
  );

  // ── Yük ve önizleme ──
  const adimSira = (k) => adimlar.findIndex((a) => a.k === k) + 1;
  const ayirSatirlari = (x) => Object.entries(x.ayir || {}).filter(([, v]) => stk2Pozitif(v));
  const ayrilacak = (x) => ayirSatirlari(x).reduce((t, [, v]) => stk2Topla(t, String(v).replace(",", ".")) || t, "0");
  const eksik = (x) => (stk2Pozitif(x.miktar) ? stk2Topla(String(x.miktar).replace(",", "."), `-${ayrilacak(x)}`) : null);   // − yolda (0)
  const negatif = (s) => typeof s === "string" && s.startsWith("-");
  const varyantEtiket = (x) => { const v = (varyantlar[x.urun_id] || []).find((y) => y.varyant_id === x.varyant_id); return v ? `${v.renk_ad || "Renksiz"} / ${v.olcu_ad || "—"}` : ""; };
  const ciftler = (() => { const g = {}; ihtiyaclar.forEach((x) => { if (x.varyant_id) { const a = `${x.adimK}|${x.varyant_id}`; g[a] = (g[a] || 0) + 1; } }); return new Set(Object.keys(g).filter((a) => g[a] > 1)); })();
  const sorunlar = [];
  if (!adimlar.length) sorunlar.push("en az bir adım");
  if (adimlar.some((a) => !a.proses_id)) sorunlar.push("her adımda proses seçimi");
  if (!ihtiyaclar.length) sorunlar.push("en az bir ihtiyaç");
  if (ihtiyaclar.some((x) => !x.varyant_id)) sorunlar.push("her ihtiyaçta varyant seçimi");
  if (ihtiyaclar.some((x) => !stk2Pozitif(x.miktar))) sorunlar.push("her ihtiyaçta sıfırdan büyük miktar");
  if (ciftler.size) sorunlar.push("aynı adımda aynı varyant tek satırda toplanmalı");
  if (ihtiyaclar.some((x) => negatif(eksik(x)))) sorunlar.push("ayrılacak toplam ihtiyacı aşmamalı");
  if (!ayirmaYetkili && ihtiyaclar.some((x) => ayirSatirlari(x).length)) sorunlar.push("ayırma yetkisi (stok · ayırma)");
  const ayirmaToplam = ihtiyaclar.reduce((t, x) => t + ayirSatirlari(x).length, 0);
  const depoOzet = (() => { const g = {}; ihtiyaclar.forEach((x) => ayirSatirlari(x).forEach(([d]) => { g[d] = (g[d] || 0) + 1; })); return Object.entries(g).map(([d, n]) => `${depoAd(d)}: ${n}`).join(", "); })();
  const eksikler = ihtiyaclar.filter((x) => { const e = eksik(x); return e && e !== "0" && !negatif(e); });
  const kapali = calisiyor || !yazilabilir || !baslatYetkili;

  const baslat = async () => {
    if (kapali || sorunlar.length || !u) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2u");
      const p = {
        istek, uretim_id: u.id,
        adimlar: adimlar.map((a, i) => ({ sira: i + 1, proses_id: a.proses_id })),
        ihtiyaclar: ihtiyaclar.map((x) => ({ adim_sira: adimSira(x.adimK), varyant_id: x.varyant_id, girilen_miktar: String(x.miktar).replace(",", ".") })),
      };
      const ay = ihtiyaclar.flatMap((x, i) => ayirSatirlari(x).map(([d, v]) => ({ ihtiyac_sira: i + 1, depo_id: d, girilen_miktar: String(v).replace(",", ".") })));
      if (ay.length) p.ayirma = ay;
      const s = await gonder({ tur: "uretim_baslat", istek, govde: JSON.stringify({ p }), etiket: `üretim ${u.siparis_no || u.id}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: `Üretim ${u.siparis_no || u.id} yeni modelde başlatıldı: işlem ${r.islem_id || "—"} · ${r.no ? `AYR fişi ${r.no}` : "ayırma yok, fiş yazılmadı"} · `
          + `${(r.ihtiyaclar || []).length} ihtiyaç açıldı.` });
        temizle(); setYenile((n) => n + 1);
      } else if (!s.belirsiz) { setOnay(false); setYenile((n) => n + 1); }   // kesin ret: girilenler korunur, sayılar yeniden okunur
    } finally { setCalisiyor(false); }
  };

  const sayiHucre = (v, kirmizi) => <td style={{ ...stk2Hucre, color: kirmizi ? "var(--erp-danger)" : undefined, fontWeight: kirmizi ? 700 : undefined }}>{v}</td>;

  return (
    <div data-stk2-uretim-baslat="1">
      {!baslatYetkili && <div style={{ ...stk2Kutu, borderColor: "var(--erp-wait)" }} data-stk2-uretim-yetki="yok">Üretime başlatma yetkiniz yok (üretim · uretim_baslat) — yalnız görüntüleme.</div>}
      <div style={stk2Kutu}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Üretim seçin</div>
        {liste && !liste.length && <div style={{ color: "var(--erp-idle)" }}>Üretim yok.</div>}
        {liste && liste.length > 0 && (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={stk2Hucre}>Üretim</th><th style={stk2Hucre}>Ürün / renk</th><th style={stk2Hucre}>Adet</th><th style={stk2Hucre}>Aşama</th><th style={stk2Hucre}>Durum</th><th style={stk2Hucre}></th></tr></thead>
            <tbody>
              {liste.map((x) => (
                <tr key={x.id} data-stk2-uretim={x.id} data-stk2-baslatilabilir={x.baslatildi ? "baslatildi" : x.nedenler.length ? "hayir" : "evet"}
                  style={{ background: secili === x.id ? "var(--erp-info-tint)" : undefined }}>
                  <td style={stk2Hucre}>{x.siparis_no || x.id}</td>
                  <td style={stk2Hucre}>{urunAd(x.urun_id)}{x.renk ? ` / ${x.renk}` : ""}</td>
                  <td style={stk2Hucre}>{stk2Sayi(x.adet)}</td>
                  <td style={stk2Hucre}>{x.asama || "—"}</td>
                  <td style={stk2Hucre} data-stk2-uretim-neden="1">{x.baslatildi ? "Yeni modelde başlatıldı" : x.nedenler.length ? `Başlatılamaz: ${x.nedenler.join("; ")}` : "Başlatılabilir"}</td>
                  <td style={stk2Hucre}><button type="button" data-stk2="uretim-sec" style={stk2Dugme(secili === x.id, false)} onClick={() => setSecili(secili === x.id ? "" : x.id)}>{secili === x.id ? "Kapat" : "Aç"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ color: "var(--erp-idle)", fontSize: 12, marginTop: 6 }}>Ön bilgi ekranda hesaplanır; son kararı sunucu verir (eski üretim eski yolda kalır).</div>
      </div>

      {u && baslamis && (
        <div style={stk2Kutu} data-stk2-baslamis={u.id}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Üretim {u.siparis_no || u.id} — yeni modelde başlatıldı ({baslamis.v.adim_sayisi} adım)</div>
          <div style={{ marginBottom: 6 }} data-stk2-baslat-islem="1">{baslamis.islem.filter((e) => e.tur === "baslat").map((e) => (
            <span key={e.islem_id}>Başlatma işlemi {e.islem_id}{e.iptal ? " (geri alındı)" : ""} · {e.fis_no ? `AYR fişi ${e.fis_no}` : "ayırma yok, fiş yazılmadı"}</span>))}</div>
          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 8 }}>
            <thead><tr><th style={stk2Hucre}>Adım</th><th style={stk2Hucre}>Malzeme</th><th style={stk2Hucre}>İhtiyaç</th><th style={stk2Hucre}>Ayrılan (depo depo)</th>
              <th style={stk2Hucre}>Yolda</th><th style={stk2Hucre}>Eksik</th></tr></thead>
            <tbody>
              {baslamis.ih.map((x) => {
                const t = baslamis.tah.filter((y) => y.ihtiyac_id === x.ihtiyac_id && Number(y.ayrilan) !== 0);
                return (
                  <tr key={x.ihtiyac_id} data-stk2-baslamis-ihtiyac={x.varyant_id}>
                    <td style={stk2Hucre}>{x.adim_sira}. {prosesAd(x.proses_id)}</td>
                    <td style={stk2Hucre}>{x.urun_ad} / {x.renk_ad || "Renksiz"} / {x.olcu_ad || "—"}</td>
                    <td style={stk2Hucre}>{stk2Sayi(x.ihtiyac)}</td>
                    <td style={stk2Hucre} data-stk2-baslamis-ayrilan="1">{stk2Sayi(x.ayrilan)}{t.length ? ` (${t.map((y) => `${y.depo_ad}: ${stk2Sayi(y.ayrilan)}`).join(", ")})` : ""}</td>
                    <td style={stk2Hucre}>{stk2Sayi(x.yolda)}</td>
                    {sayiHucre(<span data-stk2-baslamis-eksik="1">{stk2Sayi(x.eksik)}</span>, Number(x.eksik) > 0)}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ fontSize: 12 }} data-stk2-baslamis-fisler="1">Bağlı fişler: {baslamis.fis.length ? baslamis.fis.map((f) => `${f.fis_no} (${STK2_IHTIYAC_FIS_AD[f.fis_tur] || f.fis_tur}${f.fis_iptal ? ", geri alındı" : ""})`).join(", ") : "yok"}</div>
          <div style={{ color: "var(--erp-idle)", fontSize: 12, marginTop: 4 }}>Sonraki ayırma, çözme, devir ve alışa bağlama: İhtiyaçlar (ayırma) sekmesinde.</div>
        </div>
      )}

      {u && !baslamis && !u.baslatildi && u.nedenler.length > 0 && (
        <div style={{ ...stk2Kutu, borderColor: "var(--erp-wait)" }} data-stk2-baslatilamaz={u.id}>Üretim {u.siparis_no || u.id} yeni modelde başlatılamaz: {u.nedenler.join("; ")}. Eski üretim eski yolda kalır.</div>
      )}

      {u && !baslamis && !u.baslatildi && !u.nedenler.length && (
        <div data-stk2-baslat-form={u.id}>
          <div style={stk2Kutu}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Adımlar — {urunAd(u.urun_id)}{u.renk ? ` / ${u.renk}` : ""}, {stk2Sayi(u.adet)} adet</div>
            <div style={{ fontSize: 12, marginBottom: 6 }} data-stk2-recete-proses="1">Reçetedeki prosesler (ad, yalnız başvuru): {receteProsesSirasi.length ? receteProsesSirasi.join(" → ") : "reçetede proses yok"}
              {receteBaskaRenk ? ` · başka renge ait ${receteBaskaRenk} reçete satırı listelenmedi` : ""}</div>
            {adimlar.map((a, ai) => {
              const ad = prosesAd(a.proses_id);
              const ref = a.proses_id ? receteUygun.filter((r) => r.proses === ad) : [];
              const ihs = ihtiyaclar.filter((x) => x.adimK === a.k);
              return (
                <div key={a.k} data-stk2-adim={ai + 1} style={{ borderTop: "1px solid var(--erp-line-soft)", paddingTop: 8, marginTop: 8 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <b>{ai + 1}.</b>
                    <select data-stk2="adim-proses" value={a.proses_id} disabled={calisiyor} style={stk2Girdi}
                      onChange={(e) => { setOnay(false); const v = e.target.value; setAdimlar((l) => l.map((y) => (y.k === a.k ? { ...y, proses_id: v } : y))); }}>
                      <option value="">— proses (Tanımlar) —</option>
                      {prosesler.map((p) => <option key={p.id} value={p.id}>{p.ad}</option>)}
                    </select>
                    <button type="button" data-stk2="adim-sil" disabled={calisiyor} style={stk2Dugme(false, calisiyor)}
                      onClick={() => { setOnay(false); setAdimlar((l) => l.filter((y) => y.k !== a.k)); setIhtiyaclar((l) => l.filter((x) => x.adimK !== a.k)); }}>Adımı sil</button>
                  </div>
                  {a.proses_id && (
                    <div style={{ margin: "6px 0 0 18px" }}>
                      <div style={{ fontSize: 12, color: "var(--erp-idle)" }}>Reçetede «{ad}» satırları (başvuru): {ref.length ? "" : "yok"}</div>
                      {ref.length > 0 && <table style={{ borderCollapse: "collapse", fontSize: 12 }}><tbody>{ref.map((r, i) => receteSatir(r, i, a.k))}</tbody></table>}
                    </div>
                  )}
                  <div style={{ margin: "6px 0 0 18px" }}>
                    {ihs.map((x) => {
                      const vr = varyantlar[x.urun_id] || [];
                      const dp = oneri[x.varyant_id] || [];
                      const e = eksik(x);
                      return (
                        <div key={x.k} data-stk2-ihtiyac-satir={x.varyant_id || "yeni"} style={{ ...stk2Kutu, marginBottom: 6, borderColor: ciftler.has(`${x.adimK}|${x.varyant_id}`) ? "var(--erp-danger)" : undefined }}>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                            <select data-stk2="ihtiyac-urun" value={x.urun_id} disabled={calisiyor} style={stk2Girdi}
                              onChange={(ev) => { const v = ev.target.value; ihGuncelle(x.k, { urun_id: v, varyant_id: "", ayir: {} }); urunHazirla(v); }}>
                              <option value="">— malzeme (ürün) —</option>
                              {(urunler || []).filter((y) => y && y.id).slice().sort((p, q) => String(p.ad).localeCompare(String(q.ad), "tr")).map((y) => <option key={y.id} value={y.id}>{y.ad}</option>)}
                            </select>
                            <select data-stk2="ihtiyac-varyant" value={x.varyant_id} disabled={calisiyor || !x.urun_id} style={stk2Girdi}
                              onChange={(ev) => { const v = ev.target.value; ihGuncelle(x.k, { varyant_id: v, ayir: {} }); oneriOku(v); }}>
                              <option value="">— renk / ölçü (varyant) —</option>
                              {vr.map((v) => <option key={v.varyant_id} value={v.varyant_id}>{v.renk_ad || "Renksiz"}{v.renk_kod ? ` (${v.renk_kod})` : ""} / {v.olcu_ad || "—"}</option>)}
                            </select>
                            <label>İhtiyaç <input data-stk2="ihtiyac-miktar" value={x.miktar} disabled={calisiyor} style={{ ...stk2Girdi, width: 90 }} inputMode="decimal"
                              onChange={(ev) => ihGuncelle(x.k, { miktar: ev.target.value })} /> {birimAd(anaBirim[x.urun_id]) || "ana birim"}</label>
                            <button type="button" data-stk2="ihtiyac-sil" disabled={calisiyor} style={stk2Dugme(false, calisiyor)} onClick={() => { setOnay(false); setIhtiyaclar((l) => l.filter((y) => y.k !== x.k)); }}>Sil</button>
                          </div>
                          {ciftler.has(`${x.adimK}|${x.varyant_id}`) && <div style={{ color: "var(--erp-danger)" }}>Bu adımda aynı varyant iki kez — tek satırda toplayın.</div>}
                          {x.varyant_id && (
                            <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 6 }}>
                              <thead><tr><th style={stk2Hucre}>Depo</th><th style={stk2Hucre}>Depoda</th><th style={stk2Hucre}>Ayrılmış</th><th style={stk2Hucre}>Serbest</th><th style={stk2Hucre}>Ayrılacak</th></tr></thead>
                              <tbody>
                                {!dp.length && <tr><td style={stk2Hucre} colSpan={5}>Bu varyant hiçbir depoda yok — ayırma yapılamaz; ihtiyacın tamamı eksik görünür.</td></tr>}
                                {dp.map((d) => (
                                  <tr key={d.depo_id} data-stk2-ayir-depo={d.depo_id}>
                                    <td style={stk2Hucre}>{d.depo_ad}{d.varsayilan ? " ★ varsayılan" : ""}</td>
                                    <td style={stk2Hucre}>{stk2Sayi(d.depoda)}</td>
                                    <td style={stk2Hucre}>{stk2Sayi(d.ayrilan)}</td>
                                    <td style={stk2Hucre}>{stk2Sayi(d.serbest)}</td>
                                    <td style={stk2Hucre}><input data-stk2="ayir-miktar" value={(x.ayir || {})[d.depo_id] || ""} disabled={calisiyor || !ayirmaYetkili} style={{ ...stk2Girdi, width: 90 }}
                                      inputMode="decimal" placeholder={ayirmaYetkili ? "" : "yetki yok"} onChange={(ev) => ihGuncelle(x.k, { ayir: { ...(x.ayir || {}), [d.depo_id]: ev.target.value } })} /></td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                          <div style={{ display: "flex", gap: 16, marginTop: 6, flexWrap: "wrap" }} data-stk2-ihtiyac-ozet="1">
                            <span>Ayrılacak: <b data-stk2-onizleme-ayrilacak="1">{stk2Sayi(ayrilacak(x))}</b></span>
                            <span title="Yeni ihtiyacın yolda bağı yoktur; alışa bağlama başlatmadan sonra İhtiyaçlar sekmesinde.">Yolda: <b data-stk2-onizleme-yolda="1">0</b> (alışa bağlama başlatmadan sonra)</span>
                            <span style={{ color: e && e !== "0" ? "var(--erp-danger)" : undefined, fontWeight: 700 }}>Eksik: <span data-stk2-onizleme-eksik="1">{e == null ? "—" : stk2Sayi(e)}</span></span>
                          </div>
                        </div>
                      );
                    })}
                    <button type="button" data-stk2="ihtiyac-ekle" disabled={calisiyor} style={stk2Dugme(false, calisiyor)} onClick={() => ihEkle(a.k, "")}>Bu adıma ihtiyaç ekle</button>
                  </div>
                </div>
              );
            })}
            <div style={{ marginTop: 8 }}>
              <button type="button" data-stk2="adim-ekle" disabled={calisiyor} style={stk2Dugme(false, calisiyor)} onClick={() => { setOnay(false); setAdimlar((l) => [...l, { k: yeniK(), proses_id: "" }]); }}>Adım ekle</button>
            </div>
            {receteEslesmeyen.length > 0 && (
              <div style={{ marginTop: 10 }} data-stk2-recete-eslesmeyen={receteEslesmeyen.length}>
                <div style={{ fontSize: 12, color: "var(--erp-idle)" }}>Seçilen adımların hiçbirine düşmeyen reçete satırları (başvuru; ihtiyaç olarak eklemek için önce adımı seçin):</div>
                <table style={{ borderCollapse: "collapse", fontSize: 12 }}><tbody>
                  {receteEslesmeyen.map((r, i) => (
                    <tr key={`${r.id || i}`}><td style={stk2Hucre}>{r.proses || "proses yok"}</td><td style={stk2Hucre}>{r.hammaddeAd || urunAd(r.hammaddeUrunId)}</td>
                      <td style={stk2Hucre}>{[r.renk, r.beden].filter(Boolean).join(" / ") || "—"}</td><td style={stk2Hucre}>{stk2Sayi(r.miktar)} {r.birim || ""} / adet</td></tr>
                  ))}
                </tbody></table>
              </div>
            )}
          </div>

          <div style={stk2Kutu} data-stk2-baslat-ozet="1">
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Onay özeti</div>
            <div data-stk2-ozet-metin="1">{adimlar.length} adım, {ihtiyaclar.length} ihtiyaç, {ayirmaToplam} ayırma satırı{ayirmaToplam ? ` (${depoOzet})` : ""}
              {" · eksik: "}{eksikler.length ? eksikler.map((x) => `${urunAd(x.urun_id)} ${varyantEtiket(x)}: ${stk2Sayi(eksik(x))} ${birimAd(anaBirim[x.urun_id])}`.trim()).join("; ") : "yok"}</div>
            {!ayirmaToplam && <div data-stk2-ozet-fissiz="1" style={{ marginTop: 4 }}>Ayırma satırı yok — AYR fişi yazılmaz; yalnız adımlar ve ihtiyaçlar açılır.</div>}
            {eksikler.length > 0 && <div style={{ color: "var(--erp-danger)", marginTop: 4 }}>Eksik başlatmayı engellemez; sonra ayırma ya da alışa bağlama ile kapatılır.</div>}
            {!ayirmaYetkili && <div style={{ marginTop: 4 }} data-stk2-ayirma-yetki="yok">Ayırma yetkiniz yok (stok · ayırma): ayırmasız başlatılabilir; ayırmayı yetkili kişi İhtiyaçlar sekmesinde yapar.</div>}
            {sorunlar.length > 0 && <div style={{ marginTop: 4, color: "var(--erp-wait)" }} data-stk2-baslat-eksik-bilgi="1">Başlatmak için gereken: {sorunlar.join("; ")}.</div>}
            <div style={{ marginTop: 8 }}>
              {!onay
                ? <button type="button" data-stk2="baslat-onaya" disabled={kapali || sorunlar.length > 0} style={stk2Dugme(true, kapali || sorunlar.length > 0)} onClick={() => setOnay(true)}>Üretime başlat…</button>
                : <>
                    <span style={{ marginRight: 8 }}>Tek işlem olarak yazılacak. Onaylıyor musunuz?</span>
                    <button type="button" data-stk2="baslat-onayla" disabled={kapali || sorunlar.length > 0} style={stk2Dugme(true, kapali || sorunlar.length > 0)} onClick={baslat}>Onayla ve başlat</button>{" "}
                    <button type="button" data-stk2="baslat-vazgec" disabled={calisiyor} style={stk2Dugme(false, calisiyor)} onClick={() => setOnay(false)}>Vazgeç</button>
                  </>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
