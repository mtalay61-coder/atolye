// A3-R2 (v1.744.904): malzemesiz adımın nedeni sunucudan açıkça gelir (stk2_recete_ihtiyac adimlar[].malzemesiz_neden). Malzemesiz adım
// tüketimsiz teslim edilebilir; malzemeli adımda tüketim satırı zorunlu (unutulmuş reçete satırı malzemesiz sayılmaz).
const STK2_MALZEMESIZ_NEDEN = { hammaddesiz: "hammaddesiz proses", ara_proses: "ara proses — malzeme gerektirmez (açık işaret)", tanimsiz: "ara proses — malzeme tanımı YOK (satır ya da işaret gerekir)", bu_renkte_kullanilmaz: "bu renkte kullanılmaz", kapsam: "satırları bu emrin bedenlerine / kutu tercihine düşmüyor" };
// ═══════════════ 159 (üretim) — A3-E2 / A3-R: ÜRETİME BAŞLAT (YALNIZ YEREL DAL) ═══════════════
// Kapsam: 226 §A3-E2 + 227 (A3-R, kullanıcı 12 Aralık: "Her üretimde varyant ve ihtiyaç miktarlarını yeniden elle girmek, hedeflediğimiz
// kullanılabilir planlama akışı değil." → reçeteden ihtiyaç; "Reçete doğrulaması zorunlu olsun ... Her üretimde yeniden reçete onayı
// istenmesin"). İşi Ver, Teslim Al, iade / aktarım / kapanış, başlatmanın geri alınması BURADA YOK (A3-E3..E5).
//
// NEDEN ELLE ADIM / İHTİYAÇ GİRİŞİ KALKTI: A3-E2'nin ilk hâlinde adım ve ihtiyaçlar her üretimde elle seçiliyordu (reçete yalnız başvuru).
// Bu hem yavaş hem hataya açıktı (yanlış varyant / unutulan satır). Artık ADIMLAR VE İHTİYAÇLAR YALNIZ SUNUCUDAN gelir:
// `stk2_recete_ihtiyac(p_uretim)` doğrulanmış reçete sürümünden (kimlikli: prosesId, birimId, renkId/olcuId → varyant) ve emrin
// beden adetlerinden hesaplar. Ekran hiçbir miktarı kendisi hesaplamaz, yuvarlamaz; satır kırılımını (katsayı × adet × birim katsayısı =
// ana miktar) sunucunun döndürdüğü sayılarla GÖSTERİR. Kullanıcının girdiği tek şey depo depo ayırma miktarıdır (K-A3-1).
//
// KURALLAR:
//  * Önizlemede sorun varsa (doğrulanmamış sürüm, kimliksiz alan, emir kimliği, kutu, hassasiyet) başlatma KAPALI; sorunlar sunucunun
//    iletisiyle aynen listelenir. Doğrulama gerektiren sorunlarda "Reçete doğrulama" sekmesine geçiş düğmesi çıkar (ürün seçili açılır).
//    Kapı yine sunucuda (M2275 / M2276): ekranın kapalı tutması koruma değil, kolaylık.
//  * BAYAT HESAP: başlatma yükü önizlemenin `hesap_iz`'ini taşır. Arada reçete, doğrulama ya da emir değiştiyse sunucu M2277 ile reddeder;
//    ekran önizlemeyi yeniden okur, ayırma girdilerini SIFIRLAR (ihtiyaçlar değişmiş olabilir — eski miktar yeni satıra kaymasın) ve
//    kullanıcı yeni hesaba bakıp yeniden onaylar. Hiçbir şey kendiliğinden yeniden gönderilmez.
//  * Ayırma satırı (proses_id, varyant_id) ile ihtiyacı belirtir — sunucu bunu kendi hesabındaki ihtiyaçla eşler (sıra numarası değil:
//    sıra hesapla değişebilir, kimlik değişmez). Depo zorunlu; hiçbir depoya kendiliğinden miktar yazılmaz. Miktar ana birimde.
//  * Başlatılabilirlik ön bilgisi (aşama, proses ilerlemesi, stoğa eklenmiş, eski bağ / atama, açık dönemden önce açılmış) yalnız ekran
//    kolaylığı; kararı SUNUCU verir (M2204).
//  * TEK İŞLEM: `stk2_uretim_baslat` (istek kimlikli) Stk2Modulu `gonder` yolundan; belirsiz sonuçta "Durumu doğrula" / "Aynı işlemi
//    yeniden gönder" (aynı kimlik, ikinci başlatma / ikinci AYR fişi açılmaz).
//  * Mali alan (fiyat, tutar, maliyet, ücret) okunmaz, gösterilmez.

function Stk2UretimBaslat({ urunler, tanimlar, depolar, birimler, acikDonem, baslatYetkili, ayirmaYetkili, yazilabilir, formSifir, gonder, setIleti,
  yenile, setYenile, receteDogrulamaAc }) {
  const [liste, setListe] = useState(null);          // aday üretimler (+ nedenler) ve başlatılmışlar
  const [secili, setSecili] = useState("");          // üretim kimliği
  const [onizleme, setOnizleme] = useState(null);    // stk2_recete_ihtiyac sonucu (sunucu hesabı) | {okunamadi: metin}
  const [ayir, setAyir] = useState({});              // "proses_id|varyant_id" → {depo_id: girilen}
  const [oneri, setOneri] = useState({});            // varyant_id → [{depo_id, depo_ad, depoda, ayrilan, serbest, varsayilan}]
  const [onay, setOnay] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [baslamis, setBaslamis] = useState(null);    // seçili üretim başlatılmışsa sunucu görünümleri

  const prosesAd = (id) => ((((tanimlar && tanimlar.prosesler) || []).find((p) => p && p.id === id)) || {}).ad || id;
  const urunAd = (id) => ((urunler || []).find((u) => u.id === id) || {}).ad || id;
  const birimAd = (id) => { const b = (birimler || []).find((x) => x.id === id); return b ? (b.ad || b.kisa) : (id || ""); };
  const adSade = (t) => String(t || "").replace(/[«»]/g, "");   // sunucu adları «…» tırnağıyla döner (iletilerde); tabloda sade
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

  // ── Reçeteden hesap (önizleme) ──
  const oneriOku = useCallback(async (vid) => {
    if (!vid) return;
    try {
      const r = await stk2Oku(`stk2_ayirma_oneri_v?varyant_id=eq.${stk2Q(vid)}&select=depo_id,depo_ad,depoda,ayrilan,serbest,varsayilan&order=depo_ad`);
      setOneri((m) => ({ ...m, [vid]: r }));
    } catch (e) { setIleti({ tur: "ret", metin: `Depo durumu okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  const onizlemeOku = useCallback(async (id, sifirla) => {
    if (!id) { setOnizleme(null); return; }
    if (sifirla) { setAyir({}); setOnay(false); }
    try {
      const h = await stk2Rpc("stk2_recete_ihtiyac", { p_uretim: id });
      setOnizleme(h || null);
      [...new Set(((h && h.ihtiyaclar) || []).map((x) => x.varyant_id).filter(Boolean))].forEach(oneriOku);
    } catch (e) { setOnizleme({ okunamadi: String(e.message || e).slice(0, 200) }); }
  }, [oneriOku]);
  const acik = !!(u && !u.baslatildi && !u.nedenler.length && !baslamis);
  useEffect(() => { if (acik) onizlemeOku(secili, false); else setOnizleme(null); }, [secili, acik, yenile]); // eslint-disable-line
  useEffect(() => { setAyir({}); setOnay(false); }, [secili]);
  useEffect(() => { if (formSifir) { setAyir({}); setOnay(false); } }, [formSifir]);

  const ih = (onizleme && onizleme.ihtiyaclar) || [];
  const hatalar = (onizleme && onizleme.hatalar) || [];
  const anahtar = (x) => `${x.proses_id}|${x.varyant_id}`;
  const ayirSatirlari = (x) => Object.entries(ayir[anahtar(x)] || {}).filter(([, v]) => stk2Pozitif(v));
  const ayrilacak = (x) => ayirSatirlari(x).reduce((t, [, v]) => stk2Topla(t, String(v).replace(",", ".")) || t, "0");
  const eksik = (x) => stk2Topla(String(x.ana_miktar), `-${ayrilacak(x)}`);   // − yolda (yeni ihtiyaçta 0)
  const negatif = (s) => typeof s === "string" && s.startsWith("-");
  const ayirGuncelle = (x, depo, v) => { setOnay(false); setAyir((m) => ({ ...m, [anahtar(x)]: { ...(m[anahtar(x)] || {}), [depo]: v } })); };
  // Doğrulama ekranında çözülebilen sorunlar: sürüm doğrulanmamış ya da reçete satırında / hammaddesiz proseste kimlik eksik.
  const dogrulamaIlgili = hatalar.some((e) => e.sinif === "dogrulama" || e.satir_id || e.ek_ad) && !!(onizleme && onizleme.urun_id);
  const sorunlar = [];
  if (onizleme && onizleme.okunamadi) sorunlar.push("ihtiyaç hesabı okunamadı");
  if (hatalar.length) sorunlar.push("reçete / emir sorunları giderilmeli");
  if (onizleme && !onizleme.okunamadi && !hatalar.length && !ih.length) sorunlar.push("hesaplanan ihtiyaç yok");
  if (ih.some((x) => negatif(eksik(x)))) sorunlar.push("ayrılacak toplam ihtiyacı aşmamalı");
  if (!ayirmaYetkili && ih.some((x) => ayirSatirlari(x).length)) sorunlar.push("ayırma yetkisi (stok · ayırma)");
  const ayirmaToplam = ih.reduce((t, x) => t + ayirSatirlari(x).length, 0);
  const depoOzet = (() => { const g = {}; ih.forEach((x) => ayirSatirlari(x).forEach(([d]) => { g[d] = (g[d] || 0) + 1; })); return Object.entries(g).map(([d, n]) => `${depoAd(d)}: ${n}`).join(", "); })();
  const eksikler = ih.filter((x) => { const e = eksik(x); return e && e !== "0" && !negatif(e); });
  const kapali = calisiyor || !yazilabilir || !baslatYetkili || !onizleme || !!onizleme.okunamadi;

  const baslat = async () => {
    if (kapali || sorunlar.length || !u) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2u");
      const p = { istek, uretim_id: u.id, hesap_iz: onizleme.hesap_iz };
      const ay = ih.flatMap((x) => ayirSatirlari(x).map(([d, v]) => ({ proses_id: x.proses_id, varyant_id: x.varyant_id, depo_id: d, girilen_miktar: String(v).replace(",", ".") })));
      if (ay.length) p.ayirma = ay;
      const s = await gonder({ tur: "uretim_baslat", istek, govde: JSON.stringify({ p }), etiket: `üretim ${u.siparis_no || u.id}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: `Üretim ${u.siparis_no || u.id} yeni modelde başlatıldı: işlem ${r.islem_id || "—"} · ${r.no ? `AYR fişi ${r.no}` : "ayırma yok, fiş yazılmadı"} · `
          + `${(r.ihtiyaclar || []).length} ihtiyaç açıldı (reçete sürümü ${r.dogrulama_id || "—"} sabitlendi).` });
        setAyir({}); setOnay(false); setYenile((n) => n + 1);
      } else if (!s.belirsiz) {
        // Kesin ret: hesap bayatsa (M2277) ayırma girdileri sıfırlanır — ihtiyaçlar değişmiş olabilir; değilse girilenler korunur.
        const bayat = /M2277|artık geçerli değil/.test(String(s.hata || ""));
        setOnay(false); onizlemeOku(u.id, bayat); setYenile((n) => n + 1);
      }
    } finally { setCalisiyor(false); }
  };

  const sayiHucre = (v, kirmizi) => <td style={{ ...stk2Hucre, color: kirmizi ? "var(--erp-danger)" : undefined, fontWeight: kirmizi ? 700 : undefined }}>{v}</td>;
  const kapsamYazi = (t) => (t.kapsam === "beden" ? `beden ${((onizleme.bedenler || []).find((b) => b.olcu_id === t.mamul_olcu_id) || {}).beden || t.mamul_olcu_id}` : "tüm bedenler");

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

      {acik && (
        <div data-stk2-baslat-form={u.id}>
          <div style={stk2Kutu} data-stk2-onizleme={onizleme ? (onizleme.okunamadi ? "okunamadi" : hatalar.length ? "sorunlu" : "hazir") : "okunuyor"}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Reçeteden ihtiyaç — {urunAd(u.urun_id)}{u.renk ? ` / ${u.renk}` : ""}, {stk2Sayi(u.adet)} adet
              {onizleme && onizleme.bedenler && onizleme.bedenler.some((b) => b.beden) ? ` (${onizleme.bedenler.map((b) => `${b.beden}: ${stk2Sayi(b.adet)}`).join(", ")})` : ""}</div>
            {!onizleme && <div style={{ color: "var(--erp-idle)" }}>Hesap okunuyor…</div>}
            {onizleme && onizleme.okunamadi && <div style={{ color: "var(--erp-danger)" }} data-stk2-onizleme-hata="1">İhtiyaç hesabı okunamadı: {onizleme.okunamadi}</div>}
            {onizleme && !onizleme.okunamadi && (
              <div style={{ fontSize: 12, marginBottom: 6 }} data-stk2-recete-surum={onizleme.dogrulandi ? onizleme.dogrulama_id : "dogrulanmamis"}>
                Reçete sürümü: {onizleme.dogrulandi ? `doğrulanmış (${onizleme.dogrulama_id})` : "doğrulanmamış"} · adımlar: <span data-stk2-adimlar="1">{(onizleme.adimlar || []).map((a) => `${a.sira}. ${a.proses_ad || prosesAd(a.proses_id)}${a.ara ? " (ara)" : ""}${a.malzemesiz ? ` [malzemesiz: ${STK2_MALZEMESIZ_NEDEN[a.malzemesiz_neden] || a.malzemesiz_neden || "—"}]` : ""}`).join(" → ") || "yok"}</span>
              </div>
            )}
            {hatalar.length > 0 && (
              <div style={{ ...stk2Kutu, borderColor: "var(--erp-danger)" }} data-stk2-onizleme-sorun={hatalar.length}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>Başlatılamaz — {hatalar.length} sorun (hiçbir şey yazılmaz):</div>
                <ul style={{ margin: "0 0 0 18px", padding: 0 }}>{hatalar.slice(0, 40).map((e, i) => <li key={i} data-stk2-sorun-sinif={e.sinif || ""}>{e.ileti}</li>)}</ul>
                {hatalar.length > 40 && <div>… ve {hatalar.length - 40} sorun daha</div>}
                {dogrulamaIlgili && receteDogrulamaAc && (
                  <button type="button" data-stk2="recete-dogrulamaya-git" style={{ ...stk2Dugme(true, false), marginTop: 6 }} onClick={() => receteDogrulamaAc(onizleme.urun_id)}>Reçete doğrulama ekranına git</button>
                )}
                {hatalar.some((e) => e.sinif === "emir" || e.sinif === "kutu") && <div style={{ marginTop: 4 }}>Emir sorunları (renk / beden kimliği, adet, kutu) üretim emrinin kendisinde düzeltilir.</div>}
              </div>
            )}
            {ih.map((x) => {
              const dp = oneri[x.varyant_id] || [];
              const e = eksik(x);
              return (
                <div key={anahtar(x)} data-stk2-ihtiyac-satir={x.varyant_id} data-stk2-ihtiyac-proses={x.proses_id} style={{ ...stk2Kutu, marginBottom: 6 }}>
                  <div><b>{x.adim_sira}. {prosesAd(x.proses_id)}</b> · {adSade(x.varyant_ad) || x.varyant_id} · ihtiyaç <b data-stk2-onizleme-ihtiyac="1">{stk2Sayi(x.ana_miktar)}</b> {adSade(x.ana_birim)}</div>
                  <table style={{ borderCollapse: "collapse", fontSize: 12, marginTop: 4 }} data-stk2-kirilim="1"><tbody>
                    {(x.satirlar || []).map((t) => (
                      <tr key={t.satir_id} data-stk2-kirilim-satir={t.satir_id}>
                        <td style={stk2Hucre}>{kapsamYazi(t)}</td>
                        <td style={stk2Hucre}>{stk2Sayi(t.katsayi)} {birimAd(t.birim_id)} / adet × {stk2Sayi(t.adet)} adet = {stk2Sayi(t.recete_miktar)} {birimAd(t.birim_id)}</td>
                        <td style={stk2Hucre}>{String(t.birim_katsayi) === "1" ? "" : `× ${stk2Sayi(t.birim_katsayi)} = `}{stk2Sayi(t.ana_miktar)} {adSade(x.ana_birim)}</td>
                      </tr>
                    ))}
                  </tbody></table>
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
                          <td style={stk2Hucre}><input data-stk2="ayir-miktar" value={(ayir[anahtar(x)] || {})[d.depo_id] || ""} disabled={calisiyor || !ayirmaYetkili || hatalar.length > 0} style={{ ...stk2Girdi, width: 90 }}
                            inputMode="decimal" placeholder={ayirmaYetkili ? "" : "yetki yok"} onChange={(ev) => ayirGuncelle(x, d.depo_id, ev.target.value)} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ display: "flex", gap: 16, marginTop: 6, flexWrap: "wrap" }} data-stk2-ihtiyac-ozet="1">
                    <span>Ayrılacak: <b data-stk2-onizleme-ayrilacak="1">{stk2Sayi(ayrilacak(x))}</b></span>
                    <span title="Yeni ihtiyacın yolda bağı yoktur; alışa bağlama başlatmadan sonra İhtiyaçlar sekmesinde.">Yolda: <b data-stk2-onizleme-yolda="1">0</b> (alışa bağlama başlatmadan sonra)</span>
                    <span style={{ color: e && e !== "0" ? "var(--erp-danger)" : undefined, fontWeight: 700 }}>Eksik: <span data-stk2-onizleme-eksik="1">{e == null ? "—" : stk2Sayi(e)}</span></span>
                  </div>
                </div>
              );
            })}
            {onizleme && !onizleme.okunamadi && <div style={{ color: "var(--erp-idle)", fontSize: 12 }}>Miktarlar sunucunun reçete hesabıdır (ekran hesaplamaz, yuvarlamaz). Başlatınca bu sürüm üretime sabitlenir; sonradan değişen reçete bu üretimi etkilemez.</div>}
          </div>

          <div style={stk2Kutu} data-stk2-baslat-ozet="1">
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Onay özeti</div>
            <div data-stk2-ozet-metin="1">{(onizleme && onizleme.adimlar || []).length} adım, {ih.length} ihtiyaç, {ayirmaToplam} ayırma satırı{ayirmaToplam ? ` (${depoOzet})` : ""}
              {" · eksik: "}{eksikler.length ? eksikler.map((x) => `${adSade(x.varyant_ad) || x.varyant_id}: ${stk2Sayi(eksik(x))} ${adSade(x.ana_birim)}`.trim()).join("; ") : "yok"}</div>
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
