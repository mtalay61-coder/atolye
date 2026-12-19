// ═══════════════ 159 (sevk) — A5: SATIŞ SEVKİ (İRSALİYE) EKRANI (17 Aralık; YALNIZ YEREL DAL) ═══════════════
// Kapsam (242; kullanıcı 17 Aralık: "ayırma → kısmi sevk → irsaliye → geri alma zincirini fiyat görmeyen kullanıcıyla doğrula"):
// satış siparişi seçilir; kalem başına eşleme durumu, ayrılan, sevk edilen, kalan, faturalanabilir sunucu görünümünden (`stk2_satis_kalem_v`)
// okunur. Eşleme (kimliksiz kalemde kullanıcı doğrulaması), ihtiyaç açma + ayırmaya geçiş (A3-E1 ihtiyaç bileşeni bu kalemin ihtiyacıyla
// süzülü), kısmi sevk (kalem başına depo + miktar, teslim şubesi, irsaliye bilgisi), irsaliye listesi / yazdırma / bilgi düzeltme /
// geri alma. İade, çeki listesi, ambalaj, sevk tartımı YOK (242 §5).
// Dilim 8 (17 Aralık): fatura izni (fatura.satis) olan kullanıcı «Faturalı sevk» seçerse sevk + satış faturası TEK sunucu işleminde
// (stk2_sevk_faturali_yaz; panel 159-stk2-fatura Stk2FaturaliSevk). Seçmezse sevk bugünkü gibi faturasız; fatura sonradan Faturalar sekmesinden.
//
// KURALLAR:
//  * FİYAT YOK: hiçbir okuma fiyat / tutar / para birimi sütunu istemez (sipariş ve kalem okumaları sütun adıyla); irsaliye çıktısında
//    tutar yok. Sevk için gereken izin yalnız stok.sevk (fiyat görme izni ne gerekir ne engeller — 242 §1).
//  * Ekran hesaplamaz: kalan / ayrılan / faturalanabilir sunucudan. "Ana miktar" önizlemesi (girilen × eşleme katsayısı) yalnız gösterim;
//    kesin miktarı ve her reddi sunucu verir (M25nn / M2060 aynen, kalıcı kutuda).
//  * Kimlik: kalem, depo, şube, fiş kimlikle; ad yalnız gösterim. Eşlemede varyant ve birim listesi BOŞ başlar (S-A2-1; adla öneri yok).
//  * Yazmalar: eşleme / sevk / bilgi düzeltme / geri alma Stk2Modulu'nün `gonder` yolundan, istek kimlikli (belirsiz sonuç kaydı gönderimden
//    ÖNCE yazılır; doğrulama `stk2_istek_sonuc`). İhtiyaç açma (`stk2_satis_ihtiyac_ac`) istek kimliği taşımaz — sunucuda kalem başına tekil,
//    tekrar çağrı aynı ihtiyacı döner; doğrudan çağrılır.
//  * Sipariş iptali bu ekranda YOK: iptal sipariş ekranından (fis_bag_coz). D1'de ayrılmış malı olan sipariş iptal edilemez (M2528) —
//    önce burada / İhtiyaçlar'da ÇÖZ.

const STK2_SATIS_TIP = "Satış";

// SEVK EKRANININ CARİ BİLGİSİ (961, M13): unvan + merkez adresi + şubeler. M13 kuruluysa `adres` ve `ek` sütunları doğrudan okunamaz (42501);
// aynı bilgi `cariler_oku` işlevinden gelir — Stok görüntüleme yetkilisine adres ve şubeler açıktır (M13 S-2), öteki iletişim / kimlik
// bilgisi gelmez. M13 kurulmamış sunucuda doğrudan okuma bugünkü gibi. İşlevde adres yoksa (yetki dışı) alan boş kalır, uydurulmaz.
async function stk2SevkCarisiOku(cariId) {
  try {
    return (await stk2Oku(`cariler?id=eq.${stk2Q(cariId)}&select=id,unvan,adres,subeler:ek->subeler`))[0] || null;
  } catch (e) {
    if (!(e && (e.yetkiReddi || /42501|permission denied/i.test(String(e.message || ""))))) throw e;
    const r = await supabaseIstek("rpc/cariler_oku", { method: "POST",
      body: JSON.stringify({ p_sutunlar: ["id", "unvan", "adres", "ek"], p_sinir: 1, p_atla: 0, p_idler: [String(cariId)] }) });
    const c = Array.isArray(r) ? r[0] : null;
    return c ? { id: c.id, unvan: c.unvan, adres: c.adres, subeler: c.ek && Array.isArray(c.ek.subeler) ? c.ek.subeler : null } : null;
  }
}

function stk2IrsaliyeHtml(s, satirlar, firma) {
  const k = (v) => htmlKacis(v == null ? "" : String(v));
  const tarih = s.tarih ? new Date(s.tarih).toLocaleString("tr-TR") : "";
  const govde = satirlar.map((x, i) => `<tr><td>${i + 1}</td><td>${k(x.urun_ad || x.urun_id)}</td><td>${k(x.renk_ad || "—")}</td><td>${k(x.olcu_ad || "—")}</td>`
    + `<td style="text-align:right">${k(stk2Sayi(x.girilen_miktar))} ${k(x.birim_ad || "")}</td><td style="text-align:right">${k(stk2Sayi(x.miktar))}</td><td>${k(x.depo_ad || x.depo_id)}</td></tr>`).join("");
  return `<div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div><div style="font-size:18px;font-weight:700">${k((firma && firma.unvan) || "")}</div><div style="font-size:12px">${k((firma && firma.adres) || "")}</div></div>
      <div style="text-align:right"><div style="font-size:18px;font-weight:700">SEVK İRSALİYESİ</div><div class="mono">${k(s.fis_no)}</div><div style="font-size:12px">${k(tarih)}</div>
      ${s.gecerli === false ? `<div style="color:#b00;font-weight:700">GERİ ALINDI</div>` : ""}</div></div>
    <hr/>
    <table><tr><td style="width:50%;vertical-align:top"><b>Alıcı</b><br/>${k(s.cari_ad || s.cari_id)}${s.sube_ad ? `<br/>Şube: ${k(s.sube_ad)}` : ""}<br/>${k(s.teslim_adres || "")}</td>
      <td style="vertical-align:top"><b>Sipariş</b> ${k(s.siparis_no || s.siparis_id)}<br/>Plaka: ${k(s.plaka || "—")}<br/>Şoför: ${k(s.sofor || "—")}<br/>Koli: ${k(s.koli_sayisi == null ? "—" : s.koli_sayisi)}</td></tr></table>
    <table style="margin-top:12px;border-top:1px solid #999"><thead><tr><th>#</th><th>Ürün</th><th>Renk</th><th>Ölçü</th><th style="text-align:right">Miktar</th><th style="text-align:right">Ana miktar</th><th>Depo</th></tr></thead>
    <tbody>${govde}</tbody></table>
    ${s.aciklama ? `<p style="font-size:12px">Açıklama: ${k(s.aciklama)}</p>` : ""}
    <table style="margin-top:40px"><tr><td>Teslim eden</td><td>Teslim alan</td></tr></table>`;
}

// Kimliksiz satış kaleminin eşlemesi (kullanıcı doğrulaması). Alış eşleme adımının (159 kabul) satış karşılığı: birimler ürünün `satis`
// izinli birimleri; işlev stk2_satis_kalem_esle. Kimlikli kalem için aynı işlev kimlikten eşler (doğrulama işareti gerekmez).
function Stk2SatisEsleme({ kalem, birimler, pasif, gonder, setIleti, kapat, bitti }) {
  const [bilgi, setBilgi] = useState(null);
  const [hata, setHata] = useState("");
  const [varyantId, setVaryantId] = useState("");
  const [birimId, setBirimId] = useState("");
  const [onay, setOnay] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  useEffect(() => {
    let iptal = false;
    stk2UrunBilgiOku(kalem.urun_id).then((b) => { if (!iptal) setBilgi(b); }, (e) => { if (!iptal) setHata(String((e && e.message) || e).slice(0, 160)); });
    return () => { iptal = true; };
  }, [kalem.urun_id]);
  const birimAd = (id) => (birimler.find((b) => b.id === id) || {}).ad || "?";
  if (hata) return <div style={stk2Kutu}>Ürün bilgisi okunamadı: {hata}</div>;
  if (!bilgi) return <div style={stk2Kutu}>Ürün bilgisi okunuyor…</div>;
  const izinli = stk2AlisBirimleri(bilgi, birimler, "satis");
  const v = bilgi.varyantlar.find((x) => x.varyant_id === varyantId);
  const katsayi = (izinli.find((x) => x.birim_id === birimId) || {}).katsayi;
  const ana = katsayi != null ? stk2Carp(stk2Metin(kalem.miktar), katsayi) : null;
  const ana0 = bilgi.ayar ? birimAd(bilgi.ayar.ana_birim_id) : "";
  const kapali = pasif || calisiyor;
  const kaydet = async () => {
    if (kapali || !v || !birimId || !onay) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2se");
      const p = { istek, kalem_id: kalem.id, varyant_id: v.varyant_id, birim_id: birimId, kalem_miktar: stk2Metin(kalem.miktar), dogrulama: true };
      const s = await gonder({ tur: "satis_esleme", istek, govde: JSON.stringify({ p }), etiket: `${kalem.urun_ad} / ${kalem.renk || "—"} / ${kalem.beden || "—"}`, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `Satış kalemi eşlendi: ${kalem.urun_ad} → ${v.etiket} · ${stk2Sayi((s.r || {}).ana_miktar)} ${ana0} (ana).` }); bitti(); }
    } finally { setCalisiyor(false); }
  };
  return (
    <div style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }} data-stk2-satis-esleme={kalem.id}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Satış kalemi eşlemesi — kullanıcı doğrulaması</div>
      <div>Kalemde yazan: {kalem.urun_ad} · renk {kalem.renk || "—"} · ölçü {kalem.beden || "—"} · {stk2Sayi(kalem.miktar)} {kalem.birim || ""}</div>
      <div style={{ marginTop: 6 }}>
        <label>Varyant <select data-stk2="sesle-varyant" style={stk2Girdi} disabled={kapali} value={varyantId} onChange={(e) => { setVaryantId(e.target.value); setOnay(false); }}>
          <option value="">— seçin —</option>
          {bilgi.varyantlar.map((x) => <option key={x.varyant_id} value={x.varyant_id} disabled={x.ayirtEdilemez}>{x.etiket}{x.ayirtEdilemez ? " (ayırt edilemiyor)" : ""}</option>)}</select></label>{" "}
        <label>Birim <select data-stk2="sesle-birim" style={stk2Girdi} disabled={kapali} value={birimId} onChange={(e) => { setBirimId(e.target.value); setOnay(false); }}>
          <option value="">— seçin —</option>{izinli.map((b) => <option key={b.birim_id} value={b.birim_id}>{birimAd(b.birim_id)}</option>)}</select></label>
        {katsayi != null && <div>Ana miktar = {stk2Sayi(kalem.miktar)} × {stk2Sayi(katsayi)} = <b data-stk2-sesle-ana={ana}>{stk2Sayi(ana)} {ana0}</b></div>}
      </div>
      {v && birimId && (
        <label style={{ display: "block", marginTop: 8 }}><input type="checkbox" data-stk2="sesle-onay" disabled={kapali} checked={onay} onChange={(e) => setOnay(e.target.checked)} />{" "}
          Kalemdeki «{kalem.renk || "—"} / {kalem.beden || "—"} / {kalem.birim || "—"}» bilgisinin {v.etiket} varyantına ve {birimAd(birimId)} birimine karşılık geldiğini doğruluyorum.</label>
      )}
      <div style={{ marginTop: 8 }}>
        <button type="button" data-stk2="sesle-kaydet" disabled={kapali || !v || !birimId || !onay} style={stk2Dugme(true, kapali || !v || !birimId || !onay)} onClick={kaydet}>Eşlemeyi kaydet</button>{" "}
        <button type="button" style={stk2Dugme(false, false)} onClick={kapat}>Vazgeç</button>
      </div>
    </div>
  );
}

function Stk2SatisSevk({ depolar, birimler, sevkYetkili, ayirmaYetkili, geriYetkili, yazilabilir, gonder, setIleti, yenile, setYenile, ihtiyacEki, firma, faturaliSevk }) {
  const [siparisler, setSiparisler] = useState(null);
  const [cariAd, setCariAd] = useState({});
  const [secili, setSecili] = useState("");
  const [ayrinti, setAyrinti] = useState(null);       // { sp, cari, kalemler, durum, sevkler, satirlar }
  const [esleKalem, setEsleKalem] = useState(null);
  const [ayirIhtiyac, setAyirIhtiyac] = useState(null); // açık ayırma paneli: ihtiyaç kimliği
  const [satir, setSatir] = useState({});              // kalem_id → { depo, miktar }
  const [teslim, setTeslim] = useState({ sube_id: "", adres: "", plaka: "", sofor: "", koli_sayisi: "", aciklama: "" });
  const [bilgiFis, setBilgiFis] = useState(null);       // düzeltilen irsaliye: { fis_id, adres, plaka, sofor, koli_sayisi, aciklama }
  const [calisiyor, setCalisiyor] = useState(false);
  const [faturali, setFaturali] = useState(false);       // kullanıcı seçimi: sevk + fatura birlikte
  const [fatBas, setFatBas] = useState(STK2_BOS_BASLIK);
  const [fatOnz, setFatOnz] = useState(null);            // { anahtar, o } — 159-stk2-fatura Stk2FaturaliSevk
  const aktifDepolar = (depolar || []).filter((d) => d.aktif);
  const depoAd = (id) => ((depolar || []).find((d) => d.id === id) || {}).ad || id;
  const birimAd = (id) => ((birimler || []).find((b) => b.id === id) || {}).ad || "";

  const listeOku = useCallback(async () => {
    try {
      const l = await stk2Oku(`siparisler?tip=eq.${stk2Q(STK2_SATIS_TIP)}&durum=neq.${stk2Q("İptal")}&select=id,siparis_no,cari_id,durum,tarih&order=tarih.desc.nullslast,siparis_no.desc`);
      setSiparisler(l);
      const ids = [...new Set(l.map((x) => x.cari_id).filter(Boolean))];
      if (ids.length) {
        const c = await stk2Oku(`cariler?id=in.(${ids.map(stk2Q).join(",")})&select=id,unvan`);
        setCariAd(Object.fromEntries(c.map((x) => [x.id, x.unvan])));
      }
    } catch (e) { setSiparisler([]); setIleti({ tur: "ret", metin: `Satış siparişleri okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { listeOku(); }, [listeOku, yenile]);

  const ayrintiOku = useCallback(async (id) => {
    if (!id) { setAyrinti(null); return; }
    try {
      const q = stk2Q(id);
      const [sp, kalemler, durum, sevkler, satirlar] = await Promise.all([
        stk2Oku(`siparisler?id=eq.${q}&select=id,siparis_no,cari_id,durum,tarih`),
        stk2Oku(`siparis_kalemleri?siparis_id=eq.${q}&select=id,urun_id,urun_ad,renk,beden,miktar,birim,sira,ek&order=sira.nullslast,id`),
        stk2Oku(`stk2_satis_kalem_v?siparis_id=eq.${q}&select=kalem_id,esleme_id,varyant_id,birim_id,katsayi,ana_miktar,esleme_guncel,ihtiyac_id,ayrilan,sevk_edilen,kalan,faturalanan,faturalanabilir`),
        stk2Oku(`stk2_sevk_v?siparis_id=eq.${q}&select=fis_id,fis_no,tarih,gecerli,iptal_zamani,siparis_id,siparis_no,cari_id,cari_ad,sube_id,sube_ad,teslim_adres,plaka,sofor,koli_sayisi,aciklama,satir_sayisi,toplam_miktar&order=tarih.desc`),
        stk2Oku(`stk2_sevk_satir_v?siparis_id=eq.${q}&select=sevk_satir_id,fis_id,satir_no,kalem_id,urun_id,urun_ad,renk_ad,olcu_ad,depo_id,depo_ad,girilen_miktar,birim_ad,miktar,tahsisten,gecerli,faturalanan,faturalanabilir&order=fis_id,satir_no`),
      ]);
      const s = sp[0] || null;
      const cari = s && s.cari_id ? await stk2SevkCarisiOku(s.cari_id) : null;
      // Kalemin satış ihtiyacının depo depo ayrılmışı: sevk satırında "bu depodan önce ayrılmış düşer" önizlemesi için (yalnız gösterim).
      const ihIds = durum.map((d) => d.ihtiyac_id).filter(Boolean);
      const tahsis = ihIds.length ? await stk2Oku(`stk2_tahsis_v?ihtiyac_id=in.(${ihIds.map(stk2Q).join(",")})&select=ihtiyac_id,depo_id,depo_ad,ayrilan`) : [];
      setAyrinti({ sp: s, cari, kalemler, durum: Object.fromEntries(durum.map((d) => [d.kalem_id, d])), sevkler, satirlar, tahsis });
    } catch (e) { setAyrinti(null); setIleti({ tur: "ret", metin: `Sipariş ayrıntısı okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, []); // eslint-disable-line
  useEffect(() => { ayrintiOku(secili); }, [secili, yenile, ayrintiOku]);
  useEffect(() => { setSatir({}); setTeslim({ sube_id: "", adres: "", plaka: "", sofor: "", koli_sayisi: "", aciklama: "" }); setEsleKalem(null); setAyirIhtiyac(null); setBilgiFis(null); setFaturali(false); setFatBas(STK2_BOS_BASLIK); setFatOnz(null); }, [secili]);

  const kapali = calisiyor || !yazilabilir;
  const subeler = (ayrinti && ayrinti.cari && Array.isArray(ayrinti.cari.subeler) ? ayrinti.cari.subeler : []).filter((x) => x && x.id);
  const gonderilecek = ayrinti ? ayrinti.kalemler.map((k) => ({ k, s: satir[k.id] || {} })).filter(({ s }) => s.depo && stk2Pozitif(s.miktar)) : [];
  const sevkSatirlari = gonderilecek.map(({ k, s }) => ({ kalem_id: k.id, depo_id: s.depo, girilen_miktar: String(s.miktar).replace(",", ".") }));
  const fatAnahtar = ayrinti && ayrinti.sp ? JSON.stringify({ siparisId: ayrinti.sp.id, s: sevkSatirlari, b: stk2BaslikYuk(fatBas, false) }) : "";
  const fatHazir = !faturali || (fatOnz && fatOnz.anahtar === fatAnahtar);

  const ihtiyacAc = async (k) => {
    if (calisiyor || !yazilabilir) return;
    setCalisiyor(true);
    try {
      const r = await stk2Rpc("stk2_satis_ihtiyac_ac", { p: { kalem_id: k.id } });
      setAyirIhtiyac(r && r.ihtiyac_id);
      setYenile((n) => n + 1);
    } catch (e) {
      setIleti({ tur: "ret", metin: `İhtiyaç açılamadı — hiçbir değişiklik yapılmadı.\n${String(e.message || e)}` });
    } finally { setCalisiyor(false); }
  };
  const sevkEt = async () => {
    if (kapali || !gonderilecek.length || !ayrinti) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2sv");
      const t = {};
      if (teslim.sube_id) t.sube_id = teslim.sube_id;
      ["adres", "plaka", "sofor"].forEach((a) => { if (String(teslim[a] || "").trim()) t[a] = String(teslim[a]).trim(); });
      if (String(teslim.koli_sayisi || "").trim()) t.koli_sayisi = String(teslim.koli_sayisi).trim();
      const fat = faturali;   // gönderim anındaki seçim (await sonrası state okunmaz)
      if (fat && !fatHazir) return;
      const p = { istek, siparis_id: ayrinti.sp.id, teslim: t, satirlar: sevkSatirlari };
      if (String(teslim.aciklama || "").trim()) p.aciklama = String(teslim.aciklama).trim();
      if (fat) p.fatura = { onizleme_iz: fatOnz.o.iz, ...stk2BaslikYuk(fatBas, false) };
      const s = await gonder({ tur: fat ? "sevk_fatura" : "sevk", istek, govde: JSON.stringify({ p }), etiket: `Sipariş ${ayrinti.sp.siparis_no || ayrinti.sp.id}${fat ? " (faturalı)" : ""}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: fat
          ? `Faturalı sevk kesinleşti: irsaliye ${(r.sevk || {}).no || ""} + satış faturası ${(r.fatura || {}).no || ""} aynı işlemde · ${gonderilecek.length} satır.${(r.fatura || {}).cari_hareketi === false ? " Sıfır toplamlı belge: cari hareketi yazılmadı." : ""}`
          : `Sevk kesinleşti: irsaliye ${r.no || ""} · ${gonderilecek.length} satır. Stok düştü; fatura bekliyor.` });
        setSatir({}); setTeslim({ sube_id: "", adres: "", plaka: "", sofor: "", koli_sayisi: "", aciklama: "" }); setFatOnz(null); setFatBas(STK2_BOS_BASLIK);
        setYenile((n) => n + 1);
      } else if (!s.belirsiz) { setFatOnz(null); setYenile((n) => n + 1); }   // kesin ret: girilenler korunur (önizleme düşer), sayılar yeniden okunur
    } finally { setCalisiyor(false); }
  };
  const bilgiKaydet = async () => {
    if (kapali || !bilgiFis) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2sb");
      const fisNo = bilgiFis.fis_no;
      const p = { istek, fis_id: bilgiFis.fis_id, adres: bilgiFis.adres || "", plaka: bilgiFis.plaka || "", sofor: bilgiFis.sofor || "", aciklama: bilgiFis.aciklama || "" };
      if (String(bilgiFis.koli_sayisi == null ? "" : bilgiFis.koli_sayisi).trim()) p.koli_sayisi = String(bilgiFis.koli_sayisi).trim();
      const s = await gonder({ tur: "sevk_bilgi", istek, govde: JSON.stringify({ p }), etiket: `İrsaliye ${bilgiFis.fis_no}`, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `İrsaliye ${fisNo} bilgisi düzeltildi (satırlar değişmedi).` }); setBilgiFis(null); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };
  const geriAl = async (f) => {
    if (kapali) return;
    if (!window.confirm(`İrsaliye ${f.fis_no} geri alınsın mı? Stok depoya, ayrılmıştan düşen kısım ayırmaya döner; irsaliye "geri alındı" olarak kalır.`)) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2g");
      const s = await gonder({ tur: "geri", istek, govde: JSON.stringify({ p: { istek, fis_id: f.fis_id } }), fisId: f.fis_id, fisNo: f.fis_no, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `İrsaliye ${f.fis_no} geri alındı: stok ve ayırma eski hâline döndü.` }); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };
  const yazdir = (f) => {
    const sat = (ayrinti ? ayrinti.satirlar : []).filter((x) => x.fis_id === f.fis_id);
    if (!belgeyiYazdir(stk2IrsaliyeHtml(f, sat, firma), `İrsaliye ${f.fis_no}`)) setIleti({ tur: "ret", metin: "Yazdırma penceresi açılamadı." });
  };

  const kimlikli = (k) => !!(k.ek && k.ek.stk2 && k.ek.stk2.varyant_id && k.ek.stk2.birim_id);
  const durumMetni = (k, d) => {
    if (!d || !d.esleme_id) return kimlikli(k) ? "kimlikli (sevkte / ayırmada eşlenir)" : "eşlenmemiş — doğrulama gerekir";
    return d.esleme_guncel ? "eşlendi" : "BAYAT — kalem değişmiş, yeniden eşleyin";
  };

  return (
    <div data-stk2-satis-sevk="1">
      {!sevkYetkili && <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)" }} data-stk2-sevk-salt-okur="1">Yalnız görüntüleme: sevk için Stok · Sevk izni gerekir.</div>}
      <div style={stk2Kutu}>
        <label>Satış siparişi <select data-stk2="sevk-siparis" style={stk2Girdi} value={secili} onChange={(e) => setSecili(e.target.value)}>
          <option value="">— seçin —</option>
          {(siparisler || []).map((s) => <option key={s.id} value={s.id}>{s.siparis_no || s.id} · {cariAd[s.cari_id] || s.cari_id || "—"} · {s.durum || ""}</option>)}
        </select></label>
        {siparisler && !siparisler.length && <span style={{ marginLeft: 8, color: "var(--erp-idle)" }}>Açık satış siparişi yok.</span>}
      </div>
      {ayrinti && ayrinti.sp && (
        <div data-stk2-sevk-siparis={ayrinti.sp.id}>
          <div style={stk2Kutu}>
            <div style={{ fontWeight: 700 }}>Sipariş {ayrinti.sp.siparis_no || ayrinti.sp.id} · {(ayrinti.cari && ayrinti.cari.unvan) || ayrinti.sp.cari_id} · {ayrinti.sp.durum}</div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8, fontSize: 13 }}>
                <thead><tr style={{ textAlign: "left" }}><th>Kalem</th><th>Miktar</th><th>Eşleme</th><th>Ana</th><th>Ayrılan</th><th>Sevk edilen</th><th>Kalan</th><th>Faturalanabilir</th><th>Sevk: depo</th><th>Sevk: miktar</th><th></th></tr></thead>
                <tbody>
                  {ayrinti.kalemler.map((k) => {
                    const d = ayrinti.durum[k.id];
                    const s = satir[k.id] || {};
                    const ayrDepo = (ayrinti.tahsis || []).filter((t) => d && t.ihtiyac_id === d.ihtiyac_id && Number(t.ayrilan) > 0);
                    const eslenik = d && d.esleme_id && d.esleme_guncel;
                    const sevkEdilebilir = sevkYetkili && (eslenik ? Number(d.kalan) > 0 : kimlikli(k));
                    const onAna = eslenik && stk2Pozitif(s.miktar) ? stk2Carp(String(s.miktar).replace(",", "."), stk2Metin(d.katsayi)) : null;
                    return (
                      <tr key={k.id} data-stk2-sevk-kalem={k.id} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                        <td>{k.urun_ad} / {k.renk || "—"} / {k.beden || "—"}</td>
                        <td>{stk2Sayi(k.miktar)} {k.birim || ""}</td>
                        <td data-stk2-sevk-esleme={d && d.esleme_id ? (d.esleme_guncel ? "guncel" : "bayat") : kimlikli(k) ? "kimlikli" : "yok"}>{durumMetni(k, d)}</td>
                        <td>{d && d.esleme_id ? stk2Sayi(d.ana_miktar) : "—"}</td>
                        <td data-stk2-sevk-ayrilan={d ? d.ayrilan : ""}>{d ? stk2Sayi(d.ayrilan) : "—"}{ayrDepo.length ? <div style={{ fontSize: 11 }}>{ayrDepo.map((t) => `${t.depo_ad || depoAd(t.depo_id)}: ${stk2Sayi(t.ayrilan)}`).join(" · ")}</div> : null}</td>
                        <td data-stk2-sevk-edilen={d ? d.sevk_edilen : ""}>{d ? stk2Sayi(d.sevk_edilen) : "—"}</td>
                        <td data-stk2-sevk-kalan={d ? d.kalan : ""}>{d && d.esleme_id ? stk2Sayi(d.kalan) : "—"}</td>
                        <td data-stk2-sevk-faturalanabilir={d ? d.faturalanabilir : ""}>{d ? stk2Sayi(d.faturalanabilir) : "—"}</td>
                        <td>{sevkEdilebilir && (
                          <select data-stk2="sevk-depo" style={stk2Girdi} disabled={kapali} value={s.depo || ""} onChange={(e) => setSatir({ ...satir, [k.id]: { ...s, depo: e.target.value } })}>
                            <option value="">—</option>{aktifDepolar.map((dp) => <option key={dp.id} value={dp.id}>{dp.ad}</option>)}</select>)}</td>
                        <td>{sevkEdilebilir && (
                          <span><input data-stk2="sevk-miktar" style={{ ...stk2Girdi, width: 80 }} disabled={kapali} value={s.miktar || ""} inputMode="decimal"
                            onChange={(e) => setSatir({ ...satir, [k.id]: { ...s, miktar: e.target.value } })} /> {eslenik ? birimAd(d.birim_id) : (k.birim || "")}
                            {onAna != null && <div style={{ fontSize: 11 }} data-stk2-sevk-onizleme={onAna}>= {stk2Sayi(onAna)} ana (önizleme)</div>}</span>)}</td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {(sevkYetkili || ayirmaYetkili) && (!d || !d.esleme_id || !d.esleme_guncel) && !kimlikli(k) && (
                            <button type="button" data-stk2="sevk-esle" disabled={kapali} style={stk2Dugme(false, kapali)} onClick={() => setEsleKalem(k)}>Eşle</button>)}
                          {ayirmaYetkili && (d && d.esleme_id ? d.esleme_guncel : kimlikli(k)) && (
                            <button type="button" data-stk2="sevk-ayir" disabled={kapali} style={stk2Dugme(false, kapali)} onClick={() => ihtiyacAc(k)}>Ayır / çöz</button>)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          {esleKalem && (
            <Stk2SatisEsleme kalem={esleKalem} birimler={birimler} pasif={kapali} gonder={gonder} setIleti={setIleti}
              kapat={() => setEsleKalem(null)} bitti={() => { setEsleKalem(null); setYenile((n) => n + 1); }} />
          )}
          {ayirIhtiyac && ihtiyacEki && (
            <div data-stk2-sevk-ayirma={ayirIhtiyac}>
              <div style={{ marginBottom: 4 }}><button type="button" style={stk2Dugme(false, false)} onClick={() => setAyirIhtiyac(null)}>Ayırma panelini kapat</button></div>
              <Stk2Ihtiyaclar {...ihtiyacEki} odak={{ ihtiyac_id: ayirIhtiyac, yalniz: true }} gomulu baslik="Bu satış kaleminin ayırması (depo depo ayır / çöz)" />
            </div>
          )}
          {sevkYetkili && (
            <div style={stk2Kutu} data-stk2-sevk-form="1">
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Sevk (irsaliye) — fiyat yok; stok seçilen depodan düşer, önce o depodaki ayrılmış</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <label>Teslim şubesi <select data-stk2="sevk-sube" style={stk2Girdi} disabled={kapali} value={teslim.sube_id} onChange={(e) => setTeslim({ ...teslim, sube_id: e.target.value })}>
                  <option value="">— merkez / cari adresi —</option>{subeler.map((x) => <option key={x.id} value={x.id}>{x.ad || x.id}</option>)}</select></label>
                <label>Adres (boşsa şube / cari adresi) <input data-stk2="sevk-adres" style={{ ...stk2Girdi, width: 240 }} disabled={kapali} value={teslim.adres} onChange={(e) => setTeslim({ ...teslim, adres: e.target.value })} /></label>
                <label>Plaka <input data-stk2="sevk-plaka" style={{ ...stk2Girdi, width: 100 }} disabled={kapali} value={teslim.plaka} onChange={(e) => setTeslim({ ...teslim, plaka: e.target.value })} /></label>
                <label>Şoför <input data-stk2="sevk-sofor" style={{ ...stk2Girdi, width: 140 }} disabled={kapali} value={teslim.sofor} onChange={(e) => setTeslim({ ...teslim, sofor: e.target.value })} /></label>
                <label>Koli <input data-stk2="sevk-koli" style={{ ...stk2Girdi, width: 60 }} disabled={kapali} value={teslim.koli_sayisi} inputMode="numeric" onChange={(e) => setTeslim({ ...teslim, koli_sayisi: e.target.value })} /></label>
                <label>Açıklama <input data-stk2="sevk-aciklama" style={{ ...stk2Girdi, width: 200 }} disabled={kapali} value={teslim.aciklama} onChange={(e) => setTeslim({ ...teslim, aciklama: e.target.value })} /></label>
              </div>
              {faturaliSevk && (
                <label style={{ display: "block", marginTop: 8 }}><input type="checkbox" data-stk2="sevk-faturali" disabled={kapali} checked={faturali}
                  onChange={(e) => { setFaturali(e.target.checked); setFatOnz(null); }} /> Faturalı sevk: sevk ile birlikte satış faturası da kesilsin (tek işlem)</label>)}
              {faturaliSevk && faturali && (
                <Stk2FaturaliSevk siparisId={ayrinti.sp.id} sevkSatirlari={sevkSatirlari} bas={fatBas} setBas={setFatBas} onz={fatOnz} setOnz={setFatOnz} pasif={kapali}
                  setIleti={setIleti} birimAd={birimAd} />)}
              <div style={{ marginTop: 8 }}>
                <button type="button" data-stk2="sevk-kaydet" disabled={kapali || !gonderilecek.length || !fatHazir} style={stk2Dugme(true, kapali || !gonderilecek.length || !fatHazir)} onClick={sevkEt}>
                  {faturali ? `Sevk et + faturayı kes (${gonderilecek.length} satır)` : `Sevk et (${gonderilecek.length} satır)`}</button>
              </div>
            </div>
          )}
          <div style={stk2Kutu} data-stk2-irsaliyeler="1">
            <div style={{ fontWeight: 700, marginBottom: 6 }}>İrsaliyeler</div>
            {!ayrinti.sevkler.length && <div style={{ color: "var(--erp-idle)" }}>Bu siparişin irsaliyesi yok.</div>}
            {ayrinti.sevkler.map((f) => (
              <div key={f.fis_id} data-stk2-irsaliye={f.fis_no} data-stk2-irsaliye-gecerli={f.gecerli ? "1" : "0"} style={{ borderTop: "1px solid var(--erp-line-soft)", padding: "6px 0" }}>
                <div><b>{f.fis_no}</b> · {f.tarih ? new Date(f.tarih).toLocaleString("tr-TR") : ""} · {f.gecerli ? "geçerli" : "GERİ ALINDI"} · {f.sube_ad ? `şube ${f.sube_ad} · ` : ""}{f.teslim_adres || "adres yok"}
                  {" · "}plaka {f.plaka || "—"} · şoför {f.sofor || "—"} · koli {f.koli_sayisi == null ? "—" : f.koli_sayisi} · {f.satir_sayisi} satır, {stk2Sayi(f.toplam_miktar)} ana</div>
                <div style={{ fontSize: 12 }}>{ayrinti.satirlar.filter((x) => x.fis_id === f.fis_id).map((x) => `${x.urun_ad} ${x.renk_ad || "—"}/${x.olcu_ad || "—"} ${stk2Sayi(x.girilen_miktar)} ${x.birim_ad || ""} (${x.depo_ad || x.depo_id}; ayrılmıştan ${stk2Sayi(x.tahsisten)}; faturalanabilir ${stk2Sayi(x.faturalanabilir)})`).join(" · ")}</div>
                <div style={{ marginTop: 4 }}>
                  <button type="button" data-stk2="irsaliye-yazdir" style={stk2Dugme(false, false)} onClick={() => yazdir(f)}>Yazdır</button>{" "}
                  {sevkYetkili && f.gecerli && <button type="button" data-stk2="irsaliye-bilgi" disabled={kapali} style={stk2Dugme(false, kapali)}
                    onClick={() => setBilgiFis({ fis_id: f.fis_id, fis_no: f.fis_no, adres: f.teslim_adres || "", plaka: f.plaka || "", sofor: f.sofor || "", koli_sayisi: f.koli_sayisi == null ? "" : String(f.koli_sayisi), aciklama: f.aciklama || "" })}>Bilgiyi düzelt</button>}{" "}
                  {geriYetkili("SEV") && f.gecerli && <button type="button" data-stk2="irsaliye-geri" disabled={kapali} style={stk2Dugme(false, kapali)} onClick={() => geriAl(f)}>Geri al</button>}
                </div>
                {bilgiFis && bilgiFis.fis_id === f.fis_id && (
                  <div style={{ marginTop: 6, display: "flex", gap: 8, flexWrap: "wrap" }} data-stk2-irsaliye-bilgi-form="1">
                    {["adres", "plaka", "sofor", "koli_sayisi", "aciklama"].map((a) => (
                      <label key={a}>{({ adres: "Adres", plaka: "Plaka", sofor: "Şoför", koli_sayisi: "Koli", aciklama: "Açıklama" })[a]} <input data-stk2={`bilgi-${a}`} style={stk2Girdi} disabled={kapali} value={bilgiFis[a]} onChange={(e) => setBilgiFis({ ...bilgiFis, [a]: e.target.value })} /></label>
                    ))}
                    <button type="button" data-stk2="bilgi-kaydet" disabled={kapali} style={stk2Dugme(true, kapali)} onClick={bilgiKaydet}>Kaydet</button>
                    <button type="button" style={stk2Dugme(false, false)} onClick={() => setBilgiFis(null)}>Vazgeç</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
