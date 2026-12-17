// ═══════════════ 159 (fatura) — DİLİM 8: SATIŞ / ALIŞ FATURASI EKRANLARI (17 Aralık; YALNIZ YEREL DAL) ═══════════════
// Kapsam (243; kullanıcı 17 Aralık): satış faturası (irsaliye satırlarından, kısmi / çok irsaliye), alış faturası hazırlama (mal kabul
// satırlarından → onay bekler), alış onayı / bekleyen iptali, fatura listesi + ayrıntı + yazdırma, faturalı sevk (sevk ekranında; bu dosyadaki
// Stk2FaturaliSevk paneli) ve yetki düzenleyicisine üç fatura anahtarı.
//
// RESMÎ E-FATURA DEĞİLDİR: buradaki fatura uygulamanın İÇ mali kaydıdır (cari + stok bağı); numara iç belge numarasıdır; hiçbir dış servise
// veri gönderilmez (eski 080-efatura / 277-fatura ekranlarıyla ilgisi yoktur). Kesin fatura değiştirilemez, iptal edilemez (K-8-4).
// E-1 (1.744.942): sunucuda M9 kuruluysa hata, kaynağa bağlı AYRI düzeltme belgesiyle ve gerekirse ayrı fiziksel iadeyle giderilir
// (159-stk2-fatura2-duzeltme.jsx; listede "Düzelt / iade"). M9 yoksa ekran eski sınırı yazar (iade / düzeltme yapılamaz).
//
// KURALLAR:
//  * Ekran HESAPLAMAZ, FİYAT GÖNDERMEZ: fiyat, KDV oranı + kaynağı, satır yuvarlaması, toplam ve TRY karşılığı sunucu önizlemesinden
//    (stk2_fatura_onizle). Yazım önizleme izini (onizleme_iz) taşır; önizlemeden sonra satır / miktar / başlık değişirse ekran önizlemeyi
//    düşürür (yazım düğmesi kapanır), sunucu da bayat izi reddeder (M2810).
//  * Başlık: belge tarihi (boş = bugün, sunucu yazar; gelecek tarih ret), defter ZORUNLU (varsayılan yok), dövizde kur + kur tarihi zorunlu
//    (belge tarihinden ayrı saklanır). Önizlemede hepsi açıkça yazılır.
//  * Gizli ≠ 0: görünümlerde tutar görme izni olmayana tutar NULL + tutar_gizli gelir; ekran "gizli" yazar, toplama / sıralamaya katmaz.
//  * Yazmalar Stk2Modulu `gonder` yolundan, istek kimlikli (belirsiz sonuç kaydı gönderimden ÖNCE; doğrulama stk2_fatura_istek_sonuc).

const STK2_FATURA_SINIR_NOTU = "İç belge: bu fatura uygulamanın iç mali kaydıdır — resmî e-fatura / e-arşiv DEĞİLDİR, hiçbir dış servise gönderilmez. "
  + "Kesin fatura değiştirilemez ve iptal edilemez.";
// Ekrandaki sınır notunun ikinci yarısı sunucunun gerçek durumuna göre (M9 kurulu mu): olmayan bir yolu varmış gibi yazmamak için.
const stk2FaturaSinirNotu = (m9) => STK2_FATURA_SINIR_NOTU + (m9
  ? " Hata, kaynağa bağlı AYRI düzeltme belgesiyle (ters cari kaydı) ve gerekirse ayrı fiziksel iade fişiyle giderilir: Faturalar › fatura › «Düzelt / iade»."
  : " Mali düzeltme / iade faturası bu kurulumda YOK: iade ve fiyat düzeltmesi yapılamaz.");
const STK2_DEFTERLER = ["Genel", "Resmi", "Muhasebe"];
const STK2_FATURA_YETKI_ANAHTARLARI = [
  { key: "satis", ad: "Satış faturası kesme", aciklama: "İrsaliye satırlarından satış faturası keser (kesin; cariye borç yazar). Ayrıca Satış fiyatı görme ve cari yazma koşulu (Cari / Muhasebe / Fişler kaydetme) gerekir. Faturalı sevk için ayrıca Stok · Sevk." },
  { key: "alis", ad: "Alış faturası hazırlama", aciklama: "Mal kabul satırlarından alış faturası hazırlar (onay bekler; cariye yazmaz) ve bekleyen faturayı gerekçeyle iptal eder. Ayrıca Alış fiyatı görme gerekir. Onay vermez." },
  { key: "alis_onay", ad: "Alış faturası onayı", aciklama: "Bekleyen alış faturasını kesinleştirir (cariye alacak yazar) ya da gerekçeyle iptal eder. Ayrıca Alış fiyatı görme ve cari yazma koşulu gerekir. Hazırlama yetkisi de varsa kendi hazırladığını onaylayabilir; hazırlayan ve onaylayan ayrı iz bırakır." },
];
let stk2M8KuruluBellek = false;   // yalnız "kurulu" sonucu saklanır
async function stk2M8KuruluMu() {
  if (stk2M8KuruluBellek) return true;
  try { await stk2Oku("stk2_fatura_v?select=id&limit=1"); stk2M8KuruluBellek = true; return true; }
  catch (e) { return false; }
}
function stk2M8Kurulu() {
  const [m8, setM8] = useState(stk2M8KuruluBellek);
  useEffect(() => {
    if (stk2M8KuruluBellek) return undefined;
    let iptal = false;
    stk2M8KuruluMu().then((v) => { if (!iptal) setM8(v); });
    return () => { iptal = true; };
  }, []);
  return m8;
}

// Para gösterimi: null = gizli (0 DEĞİL). Tutarlar sunucuda 2 ondalık; birim fiyat olduğu gibi.
const stk2ParaBicim = (x) => (x == null ? null : Number(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
function Stk2Para({ x, pb, gizli, ad }) {
  if (gizli || x == null) return <span data-stk2-tutar-gizli={ad || "1"} style={{ color: "var(--erp-idle)" }}>gizli</span>;
  return <span data-stk2-tutar={ad || ""} data-deger={String(x)}>{stk2ParaBicim(x)}{pb ? ` ${pb}` : ""}</span>;
}

function Stk2FaturaYetkiEki({ kullanici, degistir }) {
  const m8 = stk2M8Kurulu();
  if (!m8) return null;
  const yf = (kullanici.yetkiler || {}).fatura || {};
  const yfi = (kullanici.yetkiler || {}).fiyat || {};
  return (
    <div data-stk2-yetki-fatura-bolum="1">
      <div style={{ fontSize: 12, fontWeight: 700, margin: "8px 0 6px" }}>Fatura (yeni model) işlemleri</div>
      <div style={{ fontSize: 11, color: "var(--erp-text-2)", marginBottom: 6 }}>İç mali kayıt; resmî e-fatura değildir. Kutular birbirini vermez.</div>
      {(yf.satis && !yfi.satisGor) && <div data-stk2-yetki-fatura-eksik="satis" style={{ fontSize: 11, marginBottom: 6 }}>Satış faturası için ayrıca «Satış fiyatlarını görebilir» gerekir (kendiliğinden verilmez).</div>}
      {((yf.alis || yf.alis_onay) && !yfi.alisGor) && <div data-stk2-yetki-fatura-eksik="alis" style={{ fontSize: 11, marginBottom: 6 }}>Alış faturası için ayrıca «Alış fiyatlarını görebilir» gerekir.</div>}
      {STK2_FATURA_YETKI_ANAHTARLARI.map((a) => (
        <div key={a.key} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, marginBottom: 4 }}>
          <input type="checkbox" data-stk2-yetki={`fatura.${a.key}`} data-stk2-yetki-kullanici={kullanici.kullaniciAdi} checked={!!yf[a.key]}
            onChange={(e) => degistir(kullanici.id, "fatura", a.key, e.target.checked)} style={{ cursor: "pointer", marginTop: 2 }} />
          <div><b>{a.ad}</b><div style={{ fontSize: 11, color: "var(--erp-text-2)" }}>{a.aciklama}</div></div>
        </div>
      ))}
    </div>
  );
}

// Başlık alanları (tarih / defter / kur / kur tarihi; alışta tedarikçi belge no). Değerler metin; boş tarih = bugün (sunucu).
const STK2_BOS_BASLIK = { tarih: "", defter: "", kur: "", kur_tarihi: "", aciklama: "", tedarikci_belge_no: "" };
function stk2BaslikYuk(bas, alis) {
  const p = { defter: bas.defter };
  if (String(bas.tarih || "").trim()) p.tarih = bas.tarih;
  if (String(bas.kur || "").trim()) p.kur = String(bas.kur).trim().replace(",", ".");
  if (String(bas.kur_tarihi || "").trim()) p.kur_tarihi = bas.kur_tarihi;
  if (String(bas.aciklama || "").trim()) p.aciklama = String(bas.aciklama).trim();
  if (alis) p.tedarikci_belge_no = String(bas.tedarikci_belge_no || "").trim();
  return p;
}
function Stk2FaturaBaslik({ bas, setBas, pasif, alis, onek = "fat" }) {
  const al = (k) => (e) => setBas({ ...bas, [k]: e.target.value });
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }} data-stk2-fatura-baslik={onek}>
      <label>Belge tarihi <input type="date" data-stk2={`${onek}-tarih`} style={stk2Girdi} disabled={pasif} value={bas.tarih} onChange={al("tarih")} />
        <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}> boş = bugün</span></label>
      <label>Defter (zorunlu) <select data-stk2={`${onek}-defter`} style={stk2Girdi} disabled={pasif} value={bas.defter} onChange={al("defter")}>
        <option value="">— seçin —</option>{STK2_DEFTERLER.map((d) => <option key={d} value={d}>{d}</option>)}</select></label>
      <label>Kur <input data-stk2={`${onek}-kur`} style={{ ...stk2Girdi, width: 90 }} disabled={pasif} value={bas.kur} inputMode="decimal" onChange={al("kur")} /></label>
      <label>Kur tarihi <input type="date" data-stk2={`${onek}-kur-tarihi`} style={stk2Girdi} disabled={pasif} value={bas.kur_tarihi} onChange={al("kur_tarihi")} /></label>
      <span style={{ fontSize: 11, color: "var(--erp-text-2)", maxWidth: 260 }}>TRY faturada kur boş (1); dövizde kur ve kur tarihi zorunlu — belge tarihinden ayrı saklanır.</span>
      {alis && <label>Tedarikçinin belge no (zorunlu) <input data-stk2={`${onek}-tedarikci-no`} style={{ ...stk2Girdi, width: 140 }} disabled={pasif} value={bas.tedarikci_belge_no} onChange={al("tedarikci_belge_no")} /></label>}
      <label>Açıklama <input data-stk2={`${onek}-aciklama`} style={{ ...stk2Girdi, width: 200 }} disabled={pasif} value={bas.aciklama} onChange={al("aciklama")} /></label>
    </div>
  );
}

// Sunucu önizlemesi: her satırda fiyat, KDV oranı + kaynağı, satır KDV'si; başlıkta tarih, defter, para birimi, kur, kur tarihi, toplam, TRY.
function Stk2FaturaOnizleme({ o, birimAd, onek = "fat" }) {
  if (!o) return null;
  const pb = o.para_birimi;
  const b = o.baslik || {};
  return (
    <div data-stk2-fatura-onizleme={onek} style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Önizleme (sunucu hesabı) — {o.bag_turu === "birlikte" ? "faturalı sevk: sevk ve fatura birlikte yazılır" : "irsaliye / kabul satırlarından"}</div>
      <div data-stk2-onz-baslik="1" style={{ marginBottom: 6 }}>
        Belge tarihi <b data-stk2-onz-tarih={b.tarih}>{b.tarih}</b> · defter <b data-stk2-onz-defter={b.defter}>{b.defter}</b> · para birimi <b data-stk2-onz-pb={pb}>{pb}</b>
        {" "}· kur <b data-stk2-onz-kur={String(b.kur)}>{stk2Sayi(String(b.kur))}</b> · kur tarihi <b data-stk2-onz-kur-tarihi={b.kur_tarihi}>{b.kur_tarihi}</b>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ textAlign: "left" }}><th>#</th><th>Kaynak</th><th>Sipariş</th><th>Miktar (ana)</th><th>Kalem miktarı</th><th>Birim fiyat</th><th>KDV oranı</th><th>KDV kaynağı</th><th>Matrah</th><th>KDV</th><th>Toplam</th></tr></thead>
          <tbody>{(o.satirlar || []).map((s) => (
            <tr key={s.satir_no} data-stk2-onz-satir={s.satir_no} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
              <td>{s.satir_no}</td><td>{s.kaynak_fis_no || "yeni irsaliye"}</td><td>{s.siparis_no || s.siparis_id}</td>
              <td>{stk2Sayi(String(s.miktar))}</td><td>{stk2Sayi(String(s.kalem_miktar))} {birimAd ? birimAd(s.kalem_birim_id) : ""}</td>
              <td data-stk2-onz-fiyat={String(s.birim_fiyat)}>{stk2Sayi(String(s.birim_fiyat))} {pb}{Number(s.birim_fiyat) === 0 ? " (açık sıfır)" : ""}</td>
              <td data-stk2-onz-oran={String(s.kdv_orani)}>%{stk2Sayi(String(s.kdv_orani))}</td>
              <td data-stk2-onz-kaynak={s.kdv_kaynak}>{s.kdv_kaynak === "kalem" ? "sipariş kalemi" : "ürün kartı"}</td>
              <td><Stk2Para x={s.matrah} pb={pb} /></td><td><Stk2Para x={s.kdv_tutari} pb={pb} /></td><td><Stk2Para x={s.toplam} pb={pb} /></td>
            </tr>))}</tbody>
        </table>
      </div>
      <div style={{ marginTop: 6 }} data-stk2-onz-toplamlar="1">
        Matrah <Stk2Para x={o.matrah} pb={pb} ad="matrah" /> · KDV (satır başına yuvarlanmış satırların toplamı) <Stk2Para x={o.kdv_tutari} pb={pb} ad="kdv" />
        {" "}· <b>Toplam <Stk2Para x={o.toplam} pb={pb} ad="toplam" /></b>{pb !== "TRY" && <span> · TRY karşılığı <Stk2Para x={o.toplam_try} pb="TRY" ad="toplam-try" /></span>}
        {Number(o.toplam) === 0 && <div data-stk2-onz-sifir="1" style={{ fontSize: 12 }}>Sıfır toplamlı belge: fatura ve stok bağı yazılır, cari hareketi YAZILMAZ.</div>}
      </div>
    </div>
  );
}

function stk2FaturaHtml(f, satirlar, firma, birimAd) {
  const k = (v) => htmlKacis(v == null ? "" : String(v));
  const pb = f.para_birimi;
  const p = (x) => (f.tutar_gizli || x == null ? "gizli" : `${stk2ParaBicim(x)} ${pb}`);
  const govde = satirlar.map((x) => `<tr><td>${x.satir_no}</td><td>${k(x.urun_ad || x.urun_id)}</td><td>${k(x.kaynak_fis_no || "")}</td><td>${k(x.siparis_no || "")}</td>`
    + `<td style="text-align:right">${k(stk2Sayi(String(x.kalem_miktar)))} ${k(birimAd(x.kalem_birim_id))}</td>`
    + `<td style="text-align:right">${f.tutar_gizli || x.birim_fiyat == null ? "gizli" : `${k(stk2Sayi(String(x.birim_fiyat)))} ${k(pb)}`}</td><td style="text-align:right">%${k(stk2Sayi(String(x.kdv_orani)))}</td>`
    + `<td style="text-align:right">${k(p(x.matrah))}</td><td style="text-align:right">${k(p(x.kdv_tutari))}</td><td style="text-align:right">${k(p(x.toplam))}</td></tr>`).join("");
  const durum = f.durum === "kesin" ? "" : f.durum === "bekleyen" ? "ONAY BEKLİYOR" : "İPTAL";
  return `<div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div><div style="font-size:18px;font-weight:700">${k((firma && firma.unvan) || "")}</div><div style="font-size:12px">${k((firma && firma.adres) || "")}</div></div>
      <div style="text-align:right"><div style="font-size:18px;font-weight:700">${f.tur === "satis" ? "SATIŞ FATURASI" : "ALIŞ FATURASI"}</div><div class="mono">${k(f.no)}</div>
      <div style="font-size:12px">Belge tarihi ${k(f.fatura_tarihi)} · defter ${k(f.defter)}</div>${durum ? `<div style="color:#b00;font-weight:700">${durum}</div>` : ""}</div></div>
    <hr/>
    <table><tr><td style="width:50%;vertical-align:top"><b>${f.tur === "satis" ? "Alıcı" : "Satıcı"}</b><br/>${k(f.cari_ad || f.cari_id)}${f.tedarikci_belge_no ? `<br/>Tedarikçi belge no: ${k(f.tedarikci_belge_no)}` : ""}</td>
      <td style="vertical-align:top">Para birimi ${k(pb)} · kur ${k(stk2Sayi(String(f.kur)))} (kur tarihi ${k(f.kur_tarihi)})${f.sevk_fis_no ? `<br/>Birlikte yazıldığı irsaliye ${k(f.sevk_fis_no)}` : ""}</td></tr></table>
    <table style="margin-top:12px;border-top:1px solid #999"><thead><tr><th>#</th><th>Ürün</th><th>Kaynak</th><th>Sipariş</th><th style="text-align:right">Miktar</th><th style="text-align:right">Birim fiyat</th><th style="text-align:right">KDV</th><th style="text-align:right">Matrah</th><th style="text-align:right">KDV tutarı</th><th style="text-align:right">Toplam</th></tr></thead>
    <tbody>${govde}</tbody></table>
    <table style="margin-top:12px;width:auto;margin-left:auto"><tr><td>Matrah</td><td style="text-align:right">${k(p(f.matrah))}</td></tr><tr><td>KDV</td><td style="text-align:right">${k(p(f.kdv_tutari))}</td></tr>
      <tr><td><b>Toplam</b></td><td style="text-align:right"><b>${k(p(f.toplam))}</b></td></tr>${pb !== "TRY" ? `<tr><td>TRY karşılığı</td><td style="text-align:right">${f.tutar_gizli || f.toplam_try == null ? "gizli" : `${k(stk2ParaBicim(f.toplam_try))} TRY`}</td></tr>` : ""}</table>
    ${f.aciklama ? `<p style="font-size:12px">Açıklama: ${k(f.aciklama)}</p>` : ""}
    <p style="font-size:11px">Hazırlayan ${k(f.olusturan_eposta || "gizli")}${f.onay_zamani || f.onaylayan_eposta ? ` · onaylayan ${k(f.onaylayan_eposta || "gizli")}` : ""}</p>
    <p style="font-size:11px;border-top:1px solid #999;padding-top:6px">${k(STK2_FATURA_SINIR_NOTU)}</p>`;
}

// Satış / alış faturası hazırlama. tur: "satis" (irsaliye satırları; kesin) | "alis" (mal kabul satırları; onay bekler).
function Stk2FaturaHazirla({ tur, yetkili, yazilabilir, gonder, setIleti, yenile, setYenile, birimAd }) {
  const alis = tur === "alis";
  const [satirlar, setSatirlar] = useState(null);
  const [cari, setCari] = useState("");
  const [secim, setSecim] = useState({});              // stok_hareket_id → miktar (metin)
  const [bas, setBas] = useState(STK2_BOS_BASLIK);
  const [onz, setOnz] = useState(null);                 // { anahtar, o }
  const [calisiyor, setCalisiyor] = useState(false);
  useEffect(() => {
    let iptal = false;
    const yol = alis
      ? "stk2_kabul_faturalanacak_v?faturalanabilir=gt.0&select=stok_hareket_id,kabul_no,fis_no,tarih,kalem_id,siparis_id,siparis_no,cari_id,cari_ad,urun_ad,miktar,faturalanabilir&order=tarih,stok_hareket_id"
      : "stk2_sevk_faturalanacak_v?faturalanabilir=gt.0&select=stok_hareket_id,fis_no,tarih,kalem_id,siparis_id,siparis_no,cari_id,cari_ad,urun_ad,renk_ad,olcu_ad,girilen_miktar,birim_ad,miktar,faturalanabilir&order=tarih,stok_hareket_id";
    stk2Oku(yol).then((l) => { if (!iptal) setSatirlar(l); }, (e) => { if (!iptal) { setSatirlar([]); setIleti({ tur: "ret", metin: `Faturalanacak satırlar okunamadı: ${String(e.message || e).slice(0, 160)}` }); } });
    return () => { iptal = true; };
  }, [tur, yenile]); // eslint-disable-line
  useEffect(() => { setSecim({}); setOnz(null); }, [cari, tur]);
  const cariler = [...new Map((satirlar || []).map((x) => [x.cari_id, x.cari_ad || x.cari_id])).entries()];
  const gorunen = (satirlar || []).filter((x) => x.cari_id === cari);
  const gonderilecek = gorunen.filter((x) => secim[x.stok_hareket_id] != null && stk2Pozitif(secim[x.stok_hareket_id]))
    .map((x) => ({ stok_hareket_id: x.stok_hareket_id, miktar: String(secim[x.stok_hareket_id]).trim().replace(",", ".") }));
  // Tedarikçi belge no önizleme izine girmez (yazımda denetlenir): yazılması önizlemeyi düşürmesin.
  const anahtar = JSON.stringify({ tur, s: gonderilecek, b: stk2BaslikYuk(bas, false) });
  const onzGecerli = onz && onz.anahtar === anahtar;
  const kapali = calisiyor || !yazilabilir || !yetkili;
  const onizle = async () => {
    if (kapali || !gonderilecek.length) return;
    if (!bas.defter) { setIleti({ tur: "ret", metin: "Defter seçin (zorunlu) — önizleme yapılmadı." }); return; }
    setCalisiyor(true);
    try {
      const b = stk2BaslikYuk(bas, false);
      const o = await stk2Rpc("stk2_fatura_onizle", { p: { tur, satirlar: gonderilecek, ...b } });
      setOnz({ anahtar, o });
      setIleti(null);
    } catch (e) { setOnz(null); setIleti({ tur: "ret", metin: `Önizleme yapılamadı — hiçbir şey yazılmadı.\n${String(e.message || e)}` }); }
    finally { setCalisiyor(false); }
  };
  const yaz = async () => {
    if (kapali || !onzGecerli) return;
    setCalisiyor(true);
    try {
      const istek = uid(alis ? "stk2af" : "stk2sf");
      const p = { istek, satirlar: gonderilecek, onizleme_iz: onz.o.iz, ...stk2BaslikYuk(bas, alis) };
      const s = await gonder({ tur: alis ? "alis_faturasi" : "satis_faturasi", istek, govde: JSON.stringify({ p }), etiket: `${alis ? "Alış" : "Satış"} faturası · ${(cariler.find((c) => c[0] === cari) || [])[1] || cari}`, zaman: new Date().toISOString() });
      if (s.ok) {
        const r = s.r || {};
        setIleti({ tur: "ok", metin: alis ? `Alış faturası ${r.no} kaydedildi: ONAY BEKLİYOR (cariye henüz yazılmadı).`
          : `Satış faturası ${r.no} kesinleşti${r.cari_hareketi ? " — cariye borç yazıldı" : " — sıfır toplamlı belge: cari hareketi yazılmadı"}.` });
        setSecim({}); setOnz(null); setBas(STK2_BOS_BASLIK); setYenile((n) => n + 1);
      } else if (!s.belirsiz) { setOnz(null); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };
  return (
    <div data-stk2-fatura-hazirla={tur}>
      {!yetkili && <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)" }}>Yalnız görüntüleme: {alis ? "alış faturası için Fatura · Alış faturası hazırlama" : "satış faturası için Fatura · Satış faturası kesme"} izni gerekir.</div>}
      <div style={stk2Kutu}>
        <label>{alis ? "Tedarikçi" : "Müşteri"} <select data-stk2={`${tur}f-cari`} style={stk2Girdi} value={cari} onChange={(e) => setCari(e.target.value)}>
          <option value="">— seçin —</option>{cariler.map(([id, ad]) => <option key={id} value={id}>{ad}</option>)}</select></label>
        {satirlar && !satirlar.length && <span style={{ marginLeft: 8, color: "var(--erp-idle)" }} data-stk2-fatura-bos={tur}>Faturalanacak {alis ? "mal kabul" : "irsaliye"} satırı yok.</span>}
      </div>
      {cari && (
        <div style={stk2Kutu}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{alis ? "Faturalanacak mal kabul satırları" : "Faturalanacak irsaliye satırları"} (fiyat burada girilmez; sunucu sipariş kaleminden alır)</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead><tr style={{ textAlign: "left" }}><th></th><th>{alis ? "Kabul / fiş" : "İrsaliye"}</th><th>Tarih</th><th>Sipariş</th><th>Ürün</th><th>Stok miktarı (ana)</th><th>Faturalanabilir</th><th>Faturalanacak</th></tr></thead>
              <tbody>{gorunen.map((x) => {
                const sec = secim[x.stok_hareket_id] != null;
                return (
                  <tr key={x.stok_hareket_id} data-stk2-fat-satir={x.stok_hareket_id} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                    <td><input type="checkbox" data-stk2="fat-sec" disabled={kapali} checked={sec}
                      onChange={(e) => { const y = { ...secim }; if (e.target.checked) y[x.stok_hareket_id] = String(x.faturalanabilir); else delete y[x.stok_hareket_id]; setSecim(y); }} /></td>
                    <td>{alis ? `${x.kabul_no || ""} / ${x.fis_no}` : x.fis_no}</td><td>{x.tarih ? new Date(x.tarih).toLocaleDateString("tr-TR") : ""}</td>
                    <td>{x.siparis_no || x.siparis_id}</td><td>{x.urun_ad}{alis ? "" : ` / ${x.renk_ad || "—"} / ${x.olcu_ad || "—"}`}</td>
                    <td>{stk2Sayi(String(Math.abs(Number(x.miktar))))}</td><td data-stk2-fat-kalan={String(x.faturalanabilir)}>{stk2Sayi(String(x.faturalanabilir))}</td>
                    <td>{sec && <input data-stk2="fat-miktar" style={{ ...stk2Girdi, width: 80 }} disabled={kapali} value={secim[x.stok_hareket_id]} inputMode="decimal"
                      onChange={(e) => setSecim({ ...secim, [x.stok_hareket_id]: e.target.value })} />}</td>
                  </tr>);
              })}</tbody>
            </table>
          </div>
          <div style={{ marginTop: 8 }}><Stk2FaturaBaslik bas={bas} setBas={setBas} pasif={kapali} alis={alis} onek={`${tur}f`} /></div>
          <div style={{ marginTop: 8 }}>
            <button type="button" data-stk2={`${tur}f-onizle`} disabled={kapali || !gonderilecek.length || !bas.defter} style={stk2Dugme(false, kapali || !gonderilecek.length || !bas.defter)} onClick={onizle}>Önizle ({gonderilecek.length} satır)</button>{" "}
            <button type="button" data-stk2={`${tur}f-yaz`} disabled={kapali || !onzGecerli || (alis && !String(bas.tedarikci_belge_no || "").trim())} style={stk2Dugme(true, kapali || !onzGecerli)} onClick={yaz}>
              {alis ? "Faturayı kaydet (onaya gönder)" : "Faturayı kes (kesin)"}</button>
            {onz && !onzGecerli && <span data-stk2-onz-bayat="1" style={{ marginLeft: 8, color: "var(--erp-wait)" }}>Satır ya da başlık değişti — yeniden önizleyin.</span>}
          </div>
        </div>
      )}
      {onzGecerli && <Stk2FaturaOnizleme o={onz.o} birimAd={birimAd} onek={`${tur}f`} />}
    </div>
  );
}

// Fatura listesi + ayrıntı + yazdırma; bekleyen alış faturasında onay / iptal.
function Stk2FaturaListesi({ yalnizBekleyen, onayYetkili, iptalYetkili, yazilabilir, gonder, setIleti, yenile, setYenile, birimAd, firma, yetki, depolar, m9 }) {
  const [liste, setListe] = useState(null);
  const [duzelt, setDuzelt] = useState(null);           // düzeltme paneli açık fatura id
  const [tur, setTur] = useState("");
  const [acik, setAcik] = useState(null);               // { f, satirlar }
  const [iptalNeden, setIptalNeden] = useState({});     // fatura_id → metin
  const [calisiyor, setCalisiyor] = useState(false);
  const sutun = "id,no,tur,durum,cari_id,cari_ad,fatura_tarihi,para_birimi,kur,kur_tarihi,defter,tedarikci_belge_no,aciklama,cari_hareketi,sevk_fis_no,olusturan_eposta,olusturma,onaylayan_eposta,onay_zamani,iptal_eden_eposta,iptal_zamani,iptal_nedeni,satir_sayisi,tutar_gizli,matrah,kdv_tutari,toplam,toplam_try";
  useEffect(() => {
    let iptal = false;
    const sz = yalnizBekleyen ? "&tur=eq.alis&durum=eq.bekleyen" : tur ? `&tur=eq.${stk2Q(tur)}` : "";
    stk2Oku(`stk2_fatura_v?select=${sutun}${sz}&order=olusturma.desc&limit=200`).then((l) => { if (!iptal) setListe(l); },
      (e) => { if (!iptal) { setListe([]); setIleti({ tur: "ret", metin: `Faturalar okunamadı: ${String(e.message || e).slice(0, 160)}` }); } });
    return () => { iptal = true; };
  }, [tur, yenile, yalnizBekleyen]); // eslint-disable-line
  const ac = async (f) => {
    if (acik && acik.f.id === f.id) { setAcik(null); return; }
    try {
      const s = await stk2Oku(`stk2_fatura_satir_v?fatura_id=eq.${stk2Q(f.id)}&select=satir_no,kaynak_fis_no,siparis_no,urun_ad,urun_id,miktar,kalem_miktar,kalem_birim_id,kdv_orani,kdv_kaynak,tutar_gizli,birim_fiyat,matrah,kdv_tutari,toplam&order=satir_no`);
      setAcik({ f, satirlar: s });
    } catch (e) { setIleti({ tur: "ret", metin: `Fatura satırları okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  };
  const kapali = calisiyor || !yazilabilir;
  const onayla = async (f) => {
    if (kapali || !window.confirm(`Alış faturası ${f.no} onaylansın mı? Kesinleşir ve cariye alacak yazılır; sonra bu ekrandan değiştirilemez / iptal edilemez.`)) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2ao");
      const s = await gonder({ tur: "alis_fatura_onay", istek, govde: JSON.stringify({ p: { istek, fatura_id: f.id } }), etiket: `Alış faturası ${f.no}`, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `Alış faturası ${f.no} onaylandı: kesin${(s.r || {}).cari_hareketi ? " — cariye alacak yazıldı" : " — sıfır toplamlı belge: cari hareketi yazılmadı"}.` }); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };
  const iptalEt = async (f) => {
    const neden = String(iptalNeden[f.id] || "").trim();
    if (kapali || !neden) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2ai");
      const s = await gonder({ tur: "alis_fatura_iptal", istek, govde: JSON.stringify({ p: { istek, fatura_id: f.id, neden } }), etiket: `Alış faturası ${f.no}`, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `Bekleyen alış faturası ${f.no} iptal edildi; mal kabul satırları yeniden faturalanabilir.` }); setIptalNeden((x) => ({ ...x, [f.id]: "" })); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };
  const yazdir = async (f) => {
    try {
      const s = acik && acik.f.id === f.id ? acik.satirlar : await stk2Oku(`stk2_fatura_satir_v?fatura_id=eq.${stk2Q(f.id)}&select=satir_no,kaynak_fis_no,siparis_no,urun_ad,urun_id,kalem_miktar,kalem_birim_id,kdv_orani,tutar_gizli,birim_fiyat,matrah,kdv_tutari,toplam&order=satir_no`);
      if (!belgeyiYazdir(stk2FaturaHtml(f, s, firma, birimAd), `Fatura ${f.no}`)) setIleti({ tur: "ret", metin: "Yazdırma penceresi açılamadı." });
    } catch (e) { setIleti({ tur: "ret", metin: `Fatura satırları okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  };
  const durumAd = { kesin: "kesin", bekleyen: "ONAY BEKLİYOR", iptal: "iptal" };
  return (
    <div data-stk2-fatura-liste={yalnizBekleyen ? "bekleyen" : "hepsi"}>
      {!yalnizBekleyen && (
        <div style={stk2Kutu}><label>Tür <select data-stk2="fl-tur" style={stk2Girdi} value={tur} onChange={(e) => setTur(e.target.value)}>
          <option value="">hepsi</option><option value="satis">satış</option><option value="alis">alış</option></select></label></div>
      )}
      {liste && !liste.length && <div style={{ ...stk2Kutu, color: "var(--erp-idle)" }} data-stk2-fl-bos="1">{yalnizBekleyen ? "Onay bekleyen alış faturası yok." : "Fatura yok."}</div>}
      {(liste || []).map((f) => (
        <div key={f.id} data-stk2-fatura={f.no} data-stk2-fatura-durum={f.durum} style={{ ...stk2Kutu, padding: 8 }}>
          <div><b>{f.no}</b> · {f.tur === "satis" ? "satış" : "alış"} · <span data-stk2-fl-durum={f.durum}>{durumAd[f.durum] || f.durum}</span> · {f.cari_ad || f.cari_id} · belge tarihi {f.fatura_tarihi} · defter {f.defter}
            {" "}· {f.para_birimi}{f.para_birimi !== "TRY" ? ` (kur ${stk2Sayi(String(f.kur))}, ${f.kur_tarihi})` : ""}{f.tedarikci_belge_no ? ` · tedarikçi no ${f.tedarikci_belge_no}` : ""}
            {f.sevk_fis_no ? ` · faturalı sevk ${f.sevk_fis_no}` : ""} · {f.satir_sayisi} satır · toplam <Stk2Para x={f.toplam} pb={f.para_birimi} gizli={f.tutar_gizli} ad={`fl-${f.no}`} />
            {f.durum === "kesin" && !f.cari_hareketi && <span data-stk2-fl-carisiz="1"> · cari hareketi yok (sıfır toplam)</span>}</div>
          {/* Dilim 6 dar kapanış (M7b4 §8e): `*_eposta` sütunları artık e-posta değil, yalnız "işlemi yapan kişiyi görme" iznine göre ADI taşır;
              izin yoksa boş gelir → "gizli" (işlemin olduğu onay / iptal zamanından bilinir; kişi açılmaz). */}
          <div style={{ fontSize: 12, color: "var(--erp-text-2)" }} data-stk2-fl-iz="1">hazırlayan {f.olusturan_eposta || "gizli"}{f.onay_zamani || f.onaylayan_eposta ? ` · onaylayan ${f.onaylayan_eposta || "gizli"}` : ""}
            {f.iptal_zamani || f.iptal_eden_eposta ? ` · iptal eden ${f.iptal_eden_eposta || "gizli"} (${f.iptal_nedeni || ""})` : ""}</div>
          <div style={{ marginTop: 4, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" data-stk2="fl-ayrinti" style={stk2Dugme(false, false)} onClick={() => ac(f)}>{acik && acik.f.id === f.id ? "Ayrıntıyı kapat" : "Ayrıntı"}</button>
            <button type="button" data-stk2="fl-yazdir" style={stk2Dugme(false, false)} onClick={() => yazdir(f)}>Yazdır</button>
            {f.tur === "alis" && f.durum === "bekleyen" && onayYetkili && <button type="button" data-stk2="fl-onayla" disabled={kapali} style={stk2Dugme(true, kapali)} onClick={() => onayla(f)}>Onayla</button>}
            {f.tur === "alis" && f.durum === "bekleyen" && iptalYetkili && (
              <span><input data-stk2="fl-iptal-neden" placeholder="iptal nedeni (zorunlu)" style={{ ...stk2Girdi, width: 200 }} disabled={kapali} value={iptalNeden[f.id] || ""}
                onChange={(e) => setIptalNeden({ ...iptalNeden, [f.id]: e.target.value })} />{" "}
                <button type="button" data-stk2="fl-iptal" disabled={kapali || !String(iptalNeden[f.id] || "").trim()} style={stk2Dugme(false, kapali || !String(iptalNeden[f.id] || "").trim())} onClick={() => iptalEt(f)}>Bekleyeni iptal et</button></span>)}
            {f.durum === "kesin" && m9 && yetki && (yetki("fatura", f.tur === "satis" ? "satis" : "alis") || yetki("fatura", f.tur === "satis" ? "satis" : "alis_onay") || yetki("stok", f.tur === "satis" ? "sevk" : "mal_kabul")) && (
              <button type="button" data-stk2="fl-duzelt" style={stk2Dugme(duzelt === f.id, false)} onClick={() => setDuzelt(duzelt === f.id ? null : f.id)}>{duzelt === f.id ? "Düzeltmeyi kapat" : "Düzelt / iade"}</button>)}
            {f.durum === "kesin" && <span style={{ fontSize: 11, color: "var(--erp-text-2)" }} data-stk2-fl-kesin-not="1">{m9 ? "Kesin: değiştirilemez / iptal edilemez — düzeltme ve iade ayrı belgeyle." : "Kesin: değiştirilemez / iptal edilemez (mali düzeltme / iade faturası bu kurulumda yok)."}</span>}
          </div>
          {duzelt === f.id && m9 && <Stk2FaturaDuzeltme f={f} yetki={yetki} depolar={depolar} yazilabilir={yazilabilir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />}
          {acik && acik.f.id === f.id && (
            <div style={{ overflowX: "auto", marginTop: 6 }} data-stk2-fl-satirlar={f.no}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead><tr style={{ textAlign: "left" }}><th>#</th><th>Kaynak</th><th>Sipariş</th><th>Ürün</th><th>Miktar</th><th>Birim fiyat</th><th>KDV</th><th>Kaynağı</th><th>Matrah</th><th>KDV tutarı</th><th>Toplam</th></tr></thead>
                <tbody>{acik.satirlar.map((s) => (
                  <tr key={s.satir_no} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                    <td>{s.satir_no}</td><td>{s.kaynak_fis_no}</td><td>{s.siparis_no}</td><td>{s.urun_ad}</td><td>{stk2Sayi(String(s.kalem_miktar))} {birimAd(s.kalem_birim_id)}</td>
                    <td>{s.tutar_gizli || s.birim_fiyat == null ? <span style={{ color: "var(--erp-idle)" }}>gizli</span> : `${stk2Sayi(String(s.birim_fiyat))} ${f.para_birimi}`}</td>
                    <td>%{stk2Sayi(String(s.kdv_orani))}</td><td>{s.kdv_kaynak === "kalem" ? "sipariş kalemi" : "ürün kartı"}</td>
                    <td><Stk2Para x={s.matrah} pb={f.para_birimi} gizli={s.tutar_gizli} /></td><td><Stk2Para x={s.kdv_tutari} pb={f.para_birimi} gizli={s.tutar_gizli} /></td><td><Stk2Para x={s.toplam} pb={f.para_birimi} gizli={s.tutar_gizli} /></td>
                  </tr>))}</tbody>
              </table>
              <div style={{ marginTop: 4 }}>Matrah <Stk2Para x={f.matrah} pb={f.para_birimi} gizli={f.tutar_gizli} /> · KDV <Stk2Para x={f.kdv_tutari} pb={f.para_birimi} gizli={f.tutar_gizli} />
                {" "}· toplam <Stk2Para x={f.toplam} pb={f.para_birimi} gizli={f.tutar_gizli} />{f.para_birimi !== "TRY" && <span> · TRY karşılığı <Stk2Para x={f.toplam_try} pb="TRY" gizli={f.tutar_gizli} /></span>}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// Stk2Modulu'nün "Faturalar" sekmesi: alt sekmeler yetkiye göre.
function Stk2Faturalar({ yetki, yazilabilir, gonder, setIleti, yenile, setYenile, birimler, firma, depolar }) {
  const m9 = stk2M9Kurulu();
  const satis = yetki("fatura", "satis"), alis = yetki("fatura", "alis"), onay = yetki("fatura", "alis_onay");
  const altlar = [...(satis ? [["satis", "Satış faturası"]] : []), ...(alis ? [["alis", "Alış faturası hazırla"]] : []),
    ...(alis || onay ? [["bekleyen", "Onay bekleyen alış faturaları"]] : []), ["liste", "Faturalar"]];
  const [alt, setAlt] = useState(altlar[0][0]);
  const birimAd = (id) => ((birimler || []).find((b) => b.id === id) || {}).ad || "";
  const ortak = { yazilabilir, gonder, setIleti, yenile, setYenile, birimAd };
  return (
    <div data-stk2-faturalar="1">
      <div data-stk2-fatura-sinir="1" style={{ ...stk2Kutu, borderColor: "var(--erp-info)", fontSize: 12 }}>{stk2FaturaSinirNotu(m9)}</div>
      <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
        {altlar.map(([k, ad]) => <button key={k} type="button" data-stk2-fatura-alt={k} onClick={() => setAlt(k)} style={stk2Dugme(alt === k, false)}>{ad}</button>)}
      </div>
      {alt === "satis" && <Stk2FaturaHazirla tur="satis" yetkili={satis} {...ortak} />}
      {alt === "alis" && <Stk2FaturaHazirla tur="alis" yetkili={alis} {...ortak} />}
      {alt === "bekleyen" && <Stk2FaturaListesi yalnizBekleyen onayYetkili={onay} iptalYetkili={alis || onay} {...ortak} firma={firma} />}
      {alt === "liste" && <Stk2FaturaListesi onayYetkili={onay} iptalYetkili={alis || onay} {...ortak} firma={firma} yetki={yetki} depolar={depolar} m9={m9} />}
    </div>
  );
}

// Faturalı sevk paneli (Stk2SatisSevk içinde): kullanıcı seçerse sevk + satış faturası TEK sunucu işleminde (stk2_sevk_faturali_yaz).
// Önizleme sevk satırlarıyla (henüz yazılmamış) yapılır; yazım sevk satırları / başlık önizlemeyle aynıysa açılır. Biri reddedilirse
// hiçbiri kalmaz (sunucu); ekran yalnız bunu bildirir.
function Stk2FaturaliSevk({ siparisId, sevkSatirlari, bas, setBas, onz, setOnz, pasif, setIleti, birimAd }) {
  const anahtar = JSON.stringify({ siparisId, s: sevkSatirlari, b: stk2BaslikYuk(bas, false) });
  const gecerli = onz && onz.anahtar === anahtar;
  const [calisiyor, setCalisiyor] = useState(false);
  const onizle = async () => {
    if (pasif || calisiyor || !sevkSatirlari.length || !bas.defter) return;
    setCalisiyor(true);
    try {
      const o = await stk2Rpc("stk2_fatura_onizle", { p: { tur: "satis_sevk", siparis_id: siparisId, satirlar: sevkSatirlari, ...stk2BaslikYuk(bas, false) } });
      setOnz({ anahtar, o });
    } catch (e) { setOnz(null); setIleti({ tur: "ret", metin: `Fatura önizlemesi yapılamadı — hiçbir şey yazılmadı.\n${String(e.message || e)}` }); }
    finally { setCalisiyor(false); }
  };
  return (
    <div data-stk2-faturali-sevk="1" style={{ marginTop: 8, padding: 8, border: "1px dashed var(--erp-accent)", borderRadius: "var(--erp-r-md)" }}>
      <div style={{ fontSize: 12, marginBottom: 6 }}>Sevk ve satış faturası TEK işlemde yazılır: biri reddedilirse hiçbiri kalmaz. Fiyat ve KDV sipariş kaleminden (sunucu). {STK2_FATURA_SINIR_NOTU}</div>
      <Stk2FaturaBaslik bas={bas} setBas={setBas} pasif={pasif || calisiyor} onek="sevkf" />
      <div style={{ marginTop: 6 }}>
        <button type="button" data-stk2="sevkf-onizle" disabled={pasif || calisiyor || !sevkSatirlari.length || !bas.defter} style={stk2Dugme(false, pasif || calisiyor || !sevkSatirlari.length || !bas.defter)} onClick={onizle}>Faturayı önizle</button>
        {onz && !gecerli && <span data-stk2-onz-bayat="1" style={{ marginLeft: 8, color: "var(--erp-wait)" }}>Sevk satırı ya da başlık değişti — yeniden önizleyin.</span>}
      </div>
      {gecerli && <Stk2FaturaOnizleme o={onz.o} birimAd={birimAd} onek="sevkf" />}
    </div>
  );
}
