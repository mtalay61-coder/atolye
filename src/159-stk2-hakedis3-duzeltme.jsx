// ─────────────── A4-4E — Hakediş DÜZELTMESİ ve İPTAL TALEBİ ekranları (YALNIZ YEREL DAL; 236) ───────────────
// Kullanıcı (14 Aralık, 14. tur): "Ardından 236 kapsamındaki düzeltme/talep ekranlarını yalnız yerelde uygula ve sına. Yeni kapsam açma.
// Canlı, main, yayın ve ücret taşıma kapsam dışında." Sunucu: stok-v2/model2/M4-4-hakedis-duzeltme.sql (yerelde kabul edildi, 14 Aralık).
//
// SUNUCU TEK KAYNAK (236 §1.1): ekran net miktar / net tutar / geçerli birim ücret / tutar farkı / yön / defter / bakiye HESAPLAMAZ. Hazırla
// yükünde tutar alanı yoktur (gönderilse sunucu M2420 verir); yalnız kaynak satır + düşülecek miktar ya da yeni birim ücret gider. "Tahmini
// fark" gösterilmez (seçim 236 §10-1): fark kaydedilen taslağın önizlemesinden okunur. Kesinleştirme yükünün `surum` ve `gorulen` alanları
// YALNIZ ekranda o anda görünen önizlemeden alınır (onay ekranıyla aynı kalıp, 159-stk2-hakedis2-onay).
//
// KAYNAK BELGE DEĞİŞMEZ (S-3): kesin hakediş, İŞ fişi ve cari satırı için hiçbir düzenle / sil düğmesi yoktur; önizleme "Kesin hakediş
// (değişmez)" ve "Yeni düzeltme belgesi" kutularını ayrı çizer. Taslak düzenlenmez (seçim 236 §10-2): değişiklik = iptal + yeni taslak.
//
// CARİ BAKİYESİ BİLGİDİR (235 §10.5, 236 §1.3): düzeltmenin yönü ve tutarı ("… Borç / Alacak yazılacak") bakiye metninden AYRI satırdadır.
// Bakiye metni sunucunun `bakiye_metni` alanı AYNEN gösterilir; "hesaplanamıyor" gri bilgi satırıdır (rakam yok, uyarı rengi yok) ve
// Kesinleştir düğmesini KAPATMAZ (seçim 236 §10-5). Ekran başka para birimini çevirmez, TRY'ye eklemez, cari kartından sayı almaz.
// "Ödendi" / "fazla ödeme" yazılmaz; ödeme / kasa / banka seçimi yoktur; KDV "hesaplanmıyor".
//
// TESLİM GERİ ALMA (S-6): tür yalnız iki yerden başlatılır (seçim 236 §10-3): talep satırındaki "Düzeltme hazırla" ve A3 Teslim geri al
// ekranında kesin paylı teslimin M2437 reddi (Stk2HkzGeriAlBaglanti, 159-stk2-malzeme'den çizilir). Bu ekran teslim aramaz. Teslimin kesin
// hakedişlerdeki bütün net payları tek belgede ters yazılır; kısmi seçim yoktur. Teslim geri alma ≠ malzeme iadesi (§1.8).
//
// BELİRSİZ İŞLEM (236 §3 B): AYRI anahtar `stk2:hakedis-duzeltme-belirsiz` (158-stk2-sahip listesinde; firma + kullanıcı sahipliği).
// Gönderimden ÖNCE istek + gövde saklanır; yanıt gelmezse bu ekranın (ve talep kutusunun) bütün yazma düğmeleri kilitlenir, tek çıkış
// "Sonucu doğrula": önce stk2_hakedis_duzeltme_sonuc (yazmaz); işlendiyse ilk sonuç, işlenmemişse AYNI istek + AYNI gövde (yeni kimlik yok).
// TALEP AÇMA İSTİSNASI (seçim): sonuç ucu, kayıt yokken okur yetkisi ister; yalnız talep yetkisi olan kullanıcı (tutar görmez) o ucu
// çağıramaz. Bu yüzden talep açma kaydında sonuç ucu atlanır ve doğrudan AYNI istek + AYNI gövde gönderilir — sunucunun istek defteri
// işlenmişse ilk sonucu döndürür (ikinci talep yok), yetkiyi de istek defterinden önce denetler.
//
// ÇEVRİMDIŞI (v1.557 kilidi gevşetilmez): hazırla / kesinleştir / reddet / iptal / talep aç / talep reddet / "Sonucu doğrula" gönderilmez.
// KİMLİK GÖSTERİLMEZ: hazırlayan / talep eden yalnız `hazirlayan_ben` / `talep_eden_ben` bayraklarıyla.
// YETKİ (sekme kapısı yalnız gösterim; sunucu esas, 236 §2): okuma duzelt YA DA onayla + ucret.gor + Üretim / Cari görüntüleme; hazırla /
// iptal duzelt; kesinleştir / reddet / talep reddet onayla; talep aç stok.silme + uretim.teslim_al.

const STK2_HK_DUZ = stk2HkDepo("stk2:hakedis-duzeltme-belirsiz", "stk2-hakedis-duzeltme-belirsiz");
const STK2_HKZ_TUR = { teslim_geri_alma: "Teslim geri alma", miktar_eksi: "Miktar eksi", fiyat_eksi: "Fiyat eksi", fiyat_arti: "Fiyat artı" };
const STK2_HKZ_DURUM = { taslak: "Taslak", kesin: "Kesin", reddedildi: "Reddedildi", iptal: "İptal" };
const STK2_HKZ_TALEP_DURUM = { acik: "Açık", karsilandi: "Karşılandı", reddedildi: "Reddedildi" };
// Bu kodlarla gelen ret "siz bakarken değişti / belge artık bu durumda değil" demektir: önizleme yeniden okunur, pencere kapanır,
// hiçbir şey kendiliğinden yeniden gönderilmez (seçim 236 §10-6).
const STK2_HKZ_TAZELE = new Set(["M2450", "M2451", "M2452", "M2454", "M2456", "M2458"]);
// İşaretli fark: eksi = Borç (çalışandan alacak artar), artı = Alacak.
const stk2HkzFark = (x) => (x == null ? "—" : `${Number(x) > 0 ? "+" : ""}${stk2HkTl(x)}`);
// Sayı girdisi: virgül de kabul; boş / sayı olmayan → null (sunucuya gönderilmez, düğme kapalı kalır).
const stk2HkzSayi = (s) => {
  const t = String(s == null ? "" : s).trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const stk2HkzSonucOku = (istek) => {
  const k = STK2_HK_DUZ.oku();
  if (k && k.istek === istek && k.rpc === "stk2_hakedis_duzeltme_talep_ac") return Promise.resolve(null);   // yukarıdaki istisna
  return stk2Rpc("stk2_hakedis_duzeltme_sonuc", { p_istek: istek });
};

function Stk2HakedisDuzeltme({ duzeltYetkili, onayYetkili, a3GeriYetkili, baslangicIslem, baslangicTemizle }) {
  const [kapali, setKapali] = useState(false);
  const [liste, setListe] = useState(null);
  const [talepler, setTalepler] = useState(null);
  const [kaynaklar, setKaynaklar] = useState(null);
  const [adlar, setAdlar] = useState({});
  const [aktif, setAktif] = useState(null);
  const [o, setO] = useState(null);
  const [pencere, setPencere] = useState(null);   // { tur: "kesin", o } | { tur: "reddet" | "iptal", gerekce }
  const [hazirla, setHazirla] = useState(null);   // { tur, islem_id?, kaynak_id?, secili: {satir: değer}, gerekce }
  const [talepRed, setTalepRed] = useState(null); // { talep_id, gerekce }
  const [sonuc, setSonuc] = useState(null);
  const [yenile, setYenile] = useState(0);
  const y = useStk2HkYazma(STK2_HK_DUZ, async (r, kayit) => {
    const rpc = kayit && kayit.rpc;
    if (r.durum === "ok" && r.sonuc) {
      if (rpc === "stk2_hakedis_duzeltme_hazirla" && r.sonuc.duzeltme_id) { setHazirla(null); setAktif(r.sonuc.duzeltme_id); }
      if (rpc === "stk2_hakedis_duzeltme_kesinlestir") setSonuc(r.sonuc);
      if (rpc === "stk2_hakedis_duzeltme_talep_reddet") setTalepRed(null);
    }
    if (r.durum === "ok" || (r.durum === "ret" && STK2_HKZ_TAZELE.has(r.kod))) setPencere(null);
    setYenile((n) => n + 1);
  }, stk2HkzSonucOku);

  // Teslim türü giriş noktası (A3 Teslim geri al → M2437 → "Düzeltme hazırla"): form işlem kimliğiyle açılır, kimlik bir kez tüketilir.
  useEffect(() => {
    if (baslangicIslem && duzeltYetkili) { setHazirla({ tur: "teslim_geri_alma", islem_id: baslangicIslem, secili: {}, gerekce: "" }); setAktif(null); }
    if (baslangicIslem && baslangicTemizle) baslangicTemizle();
  }, [baslangicIslem]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let i = false; setListe(null); setTalepler(null);
    stk2HkListe("stk2_hakedis_duzeltme_listesi", { p_kapali: kapali }).then((r) => { if (!i) setListe(r); });
    stk2HkListe("stk2_hakedis_duzeltme_talepleri", { p_kapali: kapali }).then((r) => { if (!i) setTalepler(r); });
    return () => { i = true; };
  }, [kapali, yenile]);
  // Çalışan adları: düzelt yetkilisinde kesin hakediş listesinden, yalnız onaylayıcıda onay listesinden (ikisi de sunucuda ücret + belge
  // görme ister). Ad bulunamazsa yalnız kimlik gösterilir (seçim 236 §8.3; listeye ad eklenmedi).
  useEffect(() => {
    let i = false;
    if (duzeltYetkili) {
      stk2HkListe("stk2_hakedis_duzeltme_kaynaklari", { p_personel: null }).then((r) => {
        if (i) return;
        setKaynaklar(r);
        if (Array.isArray(r)) setAdlar((a) => { const b = { ...a }; r.forEach((x) => { if (x.personel_ad) b[x.personel_id] = x.personel_ad; }); return b; });
      });
    } else if (onayYetkili) {
      stk2HkListe("stk2_hakedis_onay_listesi", { p_kapali: true }).then((r) => {
        if (!i && Array.isArray(r)) setAdlar((a) => { const b = { ...a }; r.forEach((x) => { if (x.personel_ad) b[x.personel_id] = x.personel_ad; }); return b; });
      });
    }
    return () => { i = true; };
  }, [duzeltYetkili, onayYetkili, yenile]);
  useEffect(() => {
    if (!aktif) { setO(null); return undefined; }
    let i = false; setO(null);
    stk2Rpc("stk2_hakedis_duzeltme_onizle", { p_id: aktif }).then((r) => { if (!i) setO(r); }, (e) => { if (!i) setO({ hata: String((e && e.message) || e), kod: e && e.kod }); });
    return () => { i = true; };
  }, [aktif, yenile]);
  // Önizleme yeniden okununca açık kesinleştirme penceresi ESKİ önizlemenin yükünü taşıyorsa kapanır.
  useEffect(() => {
    if (pencere && pencere.tur === "kesin" && (!o || o.hata || pencere.o.surum !== o.surum || JSON.stringify(pencere.o.gorulen) !== JSON.stringify(o.gorulen)
      || !o.kesinlestirilebilir)) setPencere(null);
  }, [o]);   // eslint-disable-line react-hooks/exhaustive-deps
  const dizi = Array.isArray(liste) ? liste : [];
  const tDizi = Array.isArray(talepler) ? talepler : [];
  const ad = (id) => stk2UyAd(adlar[id], id);
  const ac = (id) => { const ayni = id === aktif; setAktif(id); setPencere(null); setSonuc(null); setHazirla(null); if (ayni) setYenile((n) => n + 1); };
  const talepReddet = async () => {
    const g = String((talepRed && talepRed.gerekce) || "").trim();
    if (!g) return;
    await y.gonder("stk2_hakedis_duzeltme_talep_reddet", { istek: uid("hzr"), talep_id: talepRed.talep_id, gerekce: g },
      `İptal talebi reddi · ${talepRed.talep_id}`, `İptal talebi reddedildi (${talepRed.talep_id}); hiçbir stok / üretim / mali kayıt değişmedi`);
  };
  return (
    <div data-stk2-hk="duzeltme">
      <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)", background: "var(--erp-info-tint)", fontSize: 13 }} data-stk2-hkz-bilgi="1">
        Kesinleşmiş hakediş <b>değiştirilmez</b>; yanlışlık ayrı bir <b>düzeltme belgesiyle</b> giderilir. Düzeltme kesinleşince kaynak hakedişin
        defterine, kesinleştirme günüyle yeni bir İŞ fişi ve tek cari satırı yazılır: eksi düzeltme çalışanın carisine <b>Borç</b>, artı fiyat farkı
        <b> Alacak</b>. Ödeme, kasa, banka ya da fatura oluşturulmaz; KDV hesaplanmaz. Tutarlar sunucuda hesaplanır; ekran yalnız gösterir.
      </div>
      <Stk2HkSeritler grup="duzeltme" y={y} ad="hakediş düzeltme" />
      <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, marginBottom: 6, flexWrap: "wrap" }}>
        <b>Düzeltme belgeleri</b>
        <label><input type="checkbox" data-stk2-hkz-kapali="1" checked={kapali} onChange={(e) => setKapali(e.target.checked)} /> Kapalıları göster (kesin / reddedilen / iptal; karşılanan / reddedilen talepler)</label>
        <button type="button" data-stk2="hkz-liste-yenile" style={stk2Dugme(false, false)} onClick={() => setYenile((n) => n + 1)}>Listeyi yenile</button>
        {duzeltYetkili && (
          <button type="button" data-stk2="hkz-yeni" disabled={y.kilitli} style={stk2Dugme(true, y.kilitli)}
            onClick={() => { setAktif(null); setPencere(null); setSonuc(null); setHazirla({ tur: "miktar_eksi", kaynak_id: "", secili: {}, gerekce: "" }); }}>Yeni düzeltme…</button>
        )}
      </div>
      <Stk2HkListeDurum liste={liste} ad="Düzeltme listesi" bos={kapali ? "Düzeltme belgesi yok." : "Açık (taslak) düzeltme belgesi yok."} />
      {dizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, marginBottom: 10 }}>
          <thead><tr>{["Tür", "Çalışan", "Kalem", "Toplam fark", "Durum", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{dizi.map((d) => (
            <tr key={d.id} data-stk2-hkz-satir={d.id} data-stk2-hkz-satir-durum={d.durum} data-stk2-hkz-satir-tur={d.tur} data-stk2-hkz-satir-fark={String(d.toplam_fark)}>
              <td style={stk2Hucre}>{STK2_HKZ_TUR[d.tur] || d.tur}{d.islem_id ? ` · teslim ${d.islem_id}` : ""}</td>
              <td style={stk2Hucre}>{ad(d.personel_id)}</td>
              <td style={stk2Hucre}>{d.kalem_sayisi}</td>
              <td style={stk2Hucre}>{stk2HkzFark(d.toplam_fark)}{Number(d.toplam_fark) < 0 ? " (Borç)" : Number(d.toplam_fark) > 0 ? " (Alacak)" : ""}</td>
              <td style={stk2Hucre}>{STK2_HKZ_DURUM[d.durum] || d.durum}{d.hazirlayan_ben ? " · siz hazırladınız" : ""}</td>
              <td style={stk2Hucre}><button type="button" data-stk2="hkz-ac" style={stk2Dugme(aktif === d.id, false)} onClick={() => ac(d.id)}>{aktif === d.id ? "Açık" : "Aç"}</button></td>
            </tr>))}</tbody>
        </table>
      )}
      <div style={{ fontWeight: 700, margin: "10px 0 4px" }}>Teslim iptal talepleri</div>
      <Stk2HkListeDurum liste={talepler} ad="Talep listesi" bos={kapali ? "İptal talebi yok." : "Açık iptal talebi yok."} />
      {tDizi.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, marginBottom: 10 }} data-stk2-hkz-talepler="1">
          <thead><tr>{["Teslim işlemi", "Kaynak hakedişler", "Gerekçe", "Durum", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
          <tbody>{tDizi.map((t) => (
            <tr key={t.id} data-stk2-hkz-talep={t.id} data-stk2-hkz-talep-durum={t.durum} data-stk2-hkz-talep-islem={t.islem_id}>
              <td style={stk2Hucre}>{t.islem_id}</td>
              <td style={stk2Hucre}>{(t.kaynak_hakedisler || []).join(", ") || "—"}</td>
              <td style={stk2Hucre}>{t.gerekce}</td>
              <td style={stk2Hucre}>{STK2_HKZ_TALEP_DURUM[t.durum] || t.durum}{t.talep_eden_ben ? " · siz açtınız" : ""}
                {t.karsilayan_duzeltme_id ? ` · karşılayan düzeltme ${t.karsilayan_duzeltme_id}` : ""}{t.red_gerekce ? ` · red gerekçesi: ${t.red_gerekce}` : ""}</td>
              <td style={stk2Hucre}>
                {t.durum === "acik" && duzeltYetkili && (
                  <button type="button" data-stk2="hkz-talep-hazirla" disabled={y.kilitli} style={stk2Dugme(true, y.kilitli)}
                    onClick={() => { setAktif(null); setPencere(null); setSonuc(null); setHazirla({ tur: "teslim_geri_alma", islem_id: t.islem_id, secili: {}, gerekce: "" }); }}>Düzeltme hazırla…</button>
                )}{" "}
                {t.durum === "acik" && onayYetkili && (
                  <button type="button" data-stk2="hkz-talep-reddet" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setTalepRed({ talep_id: t.id, gerekce: "" })}>Talebi reddet…</button>
                )}
              </td>
            </tr>))}</tbody>
        </table>
      )}
      {talepRed && (
        <div data-stk2-hkz-pencere="talep-reddet" style={{ ...stk2Kutu, border: "2px solid var(--erp-void)" }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>İptal talebini reddet ({talepRed.talep_id})</div>
          <div style={{ fontSize: 13 }}>Red hiçbir stok, üretim ya da mali kaydı değiştirmez; teslim olduğu gibi kalır.</div>
          <input data-stk2-hkz-talep-red-gerekce="1" placeholder="Red gerekçesi (zorunlu)" value={talepRed.gerekce} disabled={y.kilitli}
            style={{ ...stk2Girdi, minWidth: 320, marginTop: 6 }} onChange={(e) => setTalepRed({ ...talepRed, gerekce: e.target.value })} />{" "}
          <button type="button" data-stk2="hkz-talep-red-gonder" disabled={y.kilitli || !String(talepRed.gerekce || "").trim()}
            style={stk2Dugme(true, y.kilitli || !String(talepRed.gerekce || "").trim())} onClick={talepReddet}>Reddet</button>{" "}
          <button type="button" data-stk2="hkz-vazgec" style={stk2Dugme(false, false)} onClick={() => setTalepRed(null)}>Vazgeç</button>
        </div>
      )}
      {sonuc && sonuc.durum === "kesin" && (
        <div data-stk2-hkz-sonuc={(sonuc.fisler || []).map((f) => f.fis_no).join(",")} style={{ ...stk2Kutu, borderColor: "var(--erp-ok, var(--erp-accent))" }}>
          Kesinleşti: düzeltme {sonuc.duzeltme_id} · İŞ fişi {(sonuc.fisler || []).map((f) => `${f.fis_no} (${f.defter}, ${f.yon})`).join(", ") || "—"}.
          {sonuc.teslim_geri_alindi ? " Teslim de geri alındı." : ""}{Number(sonuc.karsilanan_talep) > 0 ? ` Karşılanan iptal talebi: ${sonuc.karsilanan_talep}.` : ""}
          {sonuc.hazirlayan_ayni ? <span data-stk2-hkz-kendi="1"> Kendi hazırladığınız düzeltmeyi kesinleştirdiniz.</span> : ""} Kaynak hakediş değişmedi; ödeme / kasa / fatura yok.
        </div>
      )}
      {hazirla && duzeltYetkili && <Stk2HkzHazirla h={hazirla} setH={setHazirla} y={y} kaynaklar={kaynaklar} ad={ad} />}
      {aktif && <Stk2HkzOnizleme o={o} y={y} pencere={pencere} setPencere={setPencere} duzeltYetkili={duzeltYetkili} onayYetkili={onayYetkili}
        a3GeriYetkili={a3GeriYetkili} ad={ad} yenidenOku={() => setYenile((n) => n + 1)} />}
    </div>
  );
}

// D2 — Hazırla. Kaynak: kesin hakediş listesi (stk2_hakedis_duzeltme_kaynaklari) → satırlar (stk2_hakedis_duzeltme_kaynak). Ekran tutar
// hesaplamaz, tahmini fark göstermez; net 0 satır seçilemez. Teslim türünde satır seçimi yoktur (bütün net paylar, S-6).
function Stk2HkzHazirla({ h, setH, y, kaynaklar, ad }) {
  const [k, setK] = useState(null);   // seçili kaynak hakedişin satırları (sunucu) | { hata }
  const teslim = h.tur === "teslim_geri_alma";
  useEffect(() => {
    if (teslim || !h.kaynak_id) { setK(null); return undefined; }
    let i = false; setK(null);
    stk2Rpc("stk2_hakedis_duzeltme_kaynak", { p_hakedis: h.kaynak_id }).then((r) => { if (!i) setK(r); }, (e) => { if (!i) setK({ hata: String((e && e.message) || e), kod: e && e.kod }); });
    return () => { i = true; };
  }, [h.kaynak_id, teslim]);
  const kDizi = Array.isArray(kaynaklar) ? kaynaklar : [];
  const satirlar = k && Array.isArray(k.satirlar) ? k.satirlar : [];
  const miktarTur = h.tur === "miktar_eksi";
  const secilenler = Object.keys(h.secili || {});
  const degerler = secilenler.map((s) => stk2HkzSayi(h.secili[s]));
  const gerekce = String(h.gerekce || "").trim();
  const sorun = [];
  if (!gerekce) sorun.push("gerekçe zorunlu");
  if (!teslim) {
    if (!h.kaynak_id) sorun.push("kesin hakediş seçilmeli");
    if (!secilenler.length) sorun.push("en az bir satır seçilmeli");
    if (degerler.some((v) => v == null)) sorun.push(miktarTur ? "seçili her satıra düşülecek miktar (sayı) girilmeli" : "seçili her satıra yeni birim ücret (sayı) girilmeli");
  }
  const kapali = y.kilitli || sorun.length > 0;
  const kaydet = async () => {
    if (kapali) return;
    const p = teslim
      ? { istek: uid("hzh"), tur: "teslim_geri_alma", islem_id: h.islem_id, gerekce }
      : { istek: uid("hzh"), tur: h.tur, gerekce, kalemler: secilenler.map((s) => (miktarTur ? { kaynak_satir_id: s, miktar: stk2HkzSayi(h.secili[s]) } : { kaynak_satir_id: s, yeni_birim_ucret: stk2HkzSayi(h.secili[s]) })) };
    await y.gonder("stk2_hakedis_duzeltme_hazirla", p, `Düzeltme hazırla · ${STK2_HKZ_TUR[h.tur]}${teslim ? ` · teslim ${h.islem_id}` : ` · ${h.kaynak_id}`}`,
      `Düzeltme taslağı kaydedildi (${STK2_HKZ_TUR[h.tur]}); fark ve cari etkisi önizlemede`);
  };
  const turSec = (tur) => setH({ ...h, tur, secili: {} });
  return (
    <div data-stk2-hkz-hazirla={h.tur} style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Yeni düzeltme belgesi (taslak)</div>
      {teslim ? (
        <div data-stk2-hkz-teslim={h.islem_id} style={{ fontSize: 13, marginBottom: 6 }}>
          Tür: <b>Teslim geri alma</b> · teslim işlemi <b>{h.islem_id}</b>. Teslimin kesin hakedişlerdeki BÜTÜN net payları tek belgede ters yazılır;
          kesinleşince teslim de geri alınır; adımlardan biri düşerse hiçbir şey yazılmaz. Kısmi seçim yoktur. Teslim geri alma malzeme iadesi
          değildir: depoya dönüş ayrı iade belgesiyle izlenir.
        </div>
      ) : (
        <>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
            {["miktar_eksi", "fiyat_eksi", "fiyat_arti"].map((t) => (
              <button key={t} type="button" data-stk2-hkz-tur={t} style={stk2Dugme(h.tur === t, false)} onClick={() => turSec(t)}>{STK2_HKZ_TUR[t]}</button>
            ))}
          </div>
          {h.tur === "fiyat_arti" && (
            <div data-stk2-hkz-arti-not="1" style={{ fontSize: 12, marginBottom: 6 }}>Artı fiyat farkı, kesinleşmiş payın yanlış birim ücretle EKSİK hesaplandığı durum
              içindir; yeni iş miktarı ya da hakediş hakkı yaratmaz. Eksik iş miktarı yeni hakedişle girilir.</div>
          )}
          {h.tur === "miktar_eksi" && <div style={{ fontSize: 12, marginBottom: 6 }}>Düşülecek miktar seçili satırın birimiyle girilir; teslimde sabitlenen adıma uymayan miktarı sunucu reddeder.</div>}
          {h.tur === "fiyat_eksi" && <div style={{ fontSize: 12, marginBottom: 6 }}>Yeni birim ücret geçerli birim ücretten düşük olmalı (yön sunucuda denetlenir).</div>}
          <Stk2HkListeDurum liste={kaynaklar} ad="Kesin hakediş listesi" bos="Kesin hakediş yok." />
          {kDizi.length > 0 && (
            <label style={{ fontSize: 13 }}>Kesin hakediş:{" "}
              <select data-stk2-hkz-kaynak="1" value={h.kaynak_id || ""} disabled={y.kilitli} style={stk2Girdi} onChange={(e) => setH({ ...h, kaynak_id: e.target.value, secili: {} })}>
                <option value="">seçin</option>
                {kDizi.map((x) => (
                  <option key={x.hakedis_id} value={x.hakedis_id} disabled={!(x.net_satir_sayisi > 0)}>
                    {ad(x.personel_id)} · {stk2HkGun(x.donem_bas)}–{stk2HkGun(x.donem_bit)} · fiş {x.fis_no || "—"} · {x.defter} · net {stk2HkTl(x.net_tutar)}
                    {x.taslak_duzeltme_sayisi ? ` · açık düzeltme ${x.taslak_duzeltme_sayisi}` : ""}{!(x.net_satir_sayisi > 0) ? " · net payı kalmadı" : ""}
                  </option>))}
              </select>
            </label>
          )}
          {h.kaynak_id && !k && <div style={{ fontSize: 13 }}>Kaynak satırlar okunuyor…</div>}
          {k && k.hata && <Stk2Ileti ileti={{ tur: "ret", metin: k.kod === "42501" ? "Yetkiniz yok — bu hakedişin satırlarını göremezsiniz (42501)." : `Kaynak okunamadı: ${k.hata}` }} />}
          {k && !k.hata && (
            <div data-stk2-hkz-kaynak-tablo={k.hakedis_id} style={{ marginTop: 6 }}>
              <div style={{ fontSize: 12, marginBottom: 4 }}>Kesin hakediş <b>{k.hakedis_id}</b> (değişmez) · defter <b>{k.defter || "—"}</b>
                {(k.duzeltmeler || []).length ? ` · önceki düzeltmeler: ${(k.duzeltmeler || []).map((d) => `${d.duzeltme_id} (${STK2_HKZ_TUR[d.tur] || d.tur}, ${STK2_HKZ_DURUM[d.durum] || d.durum})`).join("; ")}` : ""}</div>
              <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
                <thead><tr>{["", "Satır", "Kesin miktar / tutar", "Net miktar", "Net tutar", "Geçerli birim ücret", miktarTur ? "Düşülecek miktar" : "Yeni birim ücret"].map((x) => <th key={x} style={stk2Hucre}>{x}</th>)}</tr></thead>
                <tbody>{satirlar.map((s) => {
                  const net0 = !(Number(s.net_miktar) > 0);
                  const sec = Object.prototype.hasOwnProperty.call(h.secili || {}, s.satir_id);
                  return (
                    <tr key={s.satir_id} data-stk2-hkz-ks={s.satir_id} data-stk2-hkz-ks-net0={net0 ? "1" : "0"} style={net0 ? { color: "var(--erp-text-2)" } : undefined}>
                      <td style={stk2Hucre}><input type="checkbox" data-stk2-hkz-ks-sec={s.satir_id} checked={sec} disabled={net0 || y.kilitli}
                        onChange={(e) => { const b = { ...(h.secili || {}) }; if (e.target.checked) b[s.satir_id] = ""; else delete b[s.satir_id]; setH({ ...h, secili: b }); }} /></td>
                      <td style={stk2Hucre}>{s.satir_id}{s.kayit_iptal ? " · kayıt iptal" : ""}{net0 ? <div style={{ fontSize: 11 }}>bu satırın net payı kalmadı</div> : null}</td>
                      <td style={stk2Hucre}>{stk2HkMiktarBirim(s.miktar, s)} · {stk2HkTl(s.tutar)}</td>
                      <td style={stk2Hucre}>{stk2HkMiktarBirim(s.net_miktar, s)}</td>
                      <td style={stk2Hucre}>{stk2HkTl(s.net_tutar)}</td>
                      <td style={stk2Hucre}>{stk2HkTl(s.gecerli_birim_ucret)} / {stk2HkBirimAd(s)}</td>
                      <td style={stk2Hucre}>{sec && (
                        <input data-stk2-hkz-ks-deger={s.satir_id} value={h.secili[s.satir_id]} disabled={y.kilitli} style={{ ...stk2Girdi, width: 110 }}
                          placeholder={miktarTur ? stk2HkBirimAd(s) : "₺ / birim"} onChange={(e) => setH({ ...h, secili: { ...h.secili, [s.satir_id]: e.target.value } })} />)}</td>
                    </tr>);
                })}</tbody>
              </table>
            </div>
          )}
        </>
      )}
      <div style={{ marginTop: 8 }}>
        <input data-stk2-hkz-gerekce="1" placeholder="Düzeltme gerekçesi (zorunlu)" value={h.gerekce} disabled={y.kilitli} style={{ ...stk2Girdi, minWidth: 360 }}
          onChange={(e) => setH({ ...h, gerekce: e.target.value })} />
      </div>
      {sorun.length > 0 && <div data-stk2-hkz-sorun="1" style={{ fontSize: 12, color: "var(--erp-text-2)", marginTop: 4 }}>{sorun.join(" · ")}</div>}
      <div style={{ marginTop: 8, fontSize: 12 }}>Kaydedilen taslak düzenlenmez; değişiklik için taslak iptal edilip yeniden hazırlanır. Fark ve cari etkisi kaydetmeden sonra önizlemede görünür.</div>
      <div style={{ marginTop: 8 }}>
        <button type="button" data-stk2="hkz-hazirla-gonder" disabled={kapali} style={stk2Dugme(true, kapali)} onClick={kaydet}>Taslağı kaydet</button>{" "}
        <button type="button" data-stk2="hkz-vazgec" style={stk2Dugme(false, false)} onClick={() => setH(null)}>Vazgeç</button>
      </div>
    </div>
  );
}

// Bir bakışın bakiye metni (sunucunun `bakiye_metni` AYNEN). Hesaplanamıyor gri bilgi satırıdır; rakam yazılmaz.
// `an`: "kesinlestirme" → kayıtlı anlık değer (kesin belge); "kesinlesince" → taslağın tahmini sonucu. Etiket her satırın KENDİ başında
// durur (kullanıcı, 4-E kabul turu): başlık tek başına yetmez — satır kopyalanınca / göz gezdirilince güncel bakiye sanılmasın.
function Stk2HkzBakis({ b, onEk, an }) {
  const hesap = b.durum === "hesaplandi";
  return (
    <div data-stk2-hkz-bakis={b.bakis} data-stk2-hkz-bakis-durum={b.durum} data-stk2-hkz-bakis-an={an || ""} style={hesap ? undefined : { color: "var(--erp-text-2)" }}>
      {onEk}{b.bakis} bakışı: <span data-stk2-hkz-bakiye-metni="1">{b.bakiye_metni}</span>
    </div>
  );
}

// D3 — Önizleme (taslak / kesin / kapalı), D4 kesinleştirme penceresi, D5 red / iptal.
function Stk2HkzOnizleme({ o, y, pencere, setPencere, duzeltYetkili, onayYetkili, a3GeriYetkili, ad, yenidenOku }) {
  if (!o) return <div style={stk2Kutu}>Önizleme okunuyor…</div>;
  if (o.hata) {
    return <div data-stk2-hkz-onizle-hata={o.kod || "1"}><Stk2Ileti ileti={{ tur: "ret", metin: o.kod === "42501" ? "Yetkiniz yok — bu düzeltme belgesini göremezsiniz (42501)." : `Önizleme okunamadı: ${o.hata}` }} /></div>;
  }
  const taslak = o.durum === "taslak";
  const kesin = o.durum === "kesin";
  const teslim = o.tur === "teslim_geri_alma";
  const kalemler = Array.isArray(o.kalemler) ? o.kalemler : [];
  const cari = Array.isArray(o.cari) ? o.cari : [];
  const engeller = Array.isArray(o.engeller) ? o.engeller : [];
  const fisler = Array.isArray(o.fisler) ? o.fisler : [];
  const kaynaklar = [...new Set(kalemler.map((k) => k.kaynak_hakedis_id))];
  const kalemBayat = engeller.some((e) => e.kod === "M2451");
  const kesinP = pencere && pencere.tur === "kesin" ? pencere : null;
  const kapatP = pencere && (pencere.tur === "reddet" || pencere.tur === "iptal") ? pencere : null;
  const kesinAcik = taslak && o.kesinlestirilebilir === true && onayYetkili && !y.kilitli;
  const kesinlestir = async () => {
    const g = kesinP.o;   // pencereyi açan (ekranda görünen) önizleme — yük YALNIZ buradan, başka alan yok
    await y.gonder("stk2_hakedis_duzeltme_kesinlestir", { istek: uid("hzk"), duzeltme_id: g.duzeltme_id, surum: g.surum, gorulen: g.gorulen },
      `Düzeltme kesinleştir · ${STK2_HKZ_TUR[g.tur] || g.tur} · ${ad(g.personel_id)}`, `Düzeltme kesinleşti (${STK2_HKZ_TUR[g.tur] || g.tur})`);
  };
  const kapat = async () => {
    const gerekce = String(kapatP.gerekce || "").trim();
    if (!gerekce) return;
    const red = kapatP.tur === "reddet";
    await y.gonder(red ? "stk2_hakedis_duzeltme_reddet" : "stk2_hakedis_duzeltme_iptal", { istek: uid(red ? "hzd" : "hzi"), duzeltme_id: o.duzeltme_id, surum: o.surum, gerekce },
      `Düzeltme ${red ? "reddi" : "iptali"} · ${o.duzeltme_id}`, `Düzeltme ${red ? "reddedildi" : "iptal edildi"}; hiçbir mali / stok / talep kaydı değişmedi`);
  };
  const yonMetni = (c) => (Number(c.tutar_fark) < 0
    ? <>Çalışan carisine <b>{stk2HkTl(Math.abs(Number(c.tutar_fark)))}</b> <b>Borç</b> {kesin ? "yazıldı" : "yazılacak"} (eksi düzeltme)</>
    : Number(c.tutar_fark) > 0 ? <>Çalışan carisine <b>{stk2HkTl(c.tutar_fark)}</b> <b>Alacak</b> {kesin ? "yazıldı" : "yazılacak"} (artı fiyat farkı)</> : <>Cari satırı yazılmaz (fark sıfır)</>);
  return (
    <div data-stk2-hkz-onizle={o.duzeltme_id} data-stk2-hkz-durum={o.durum} data-stk2-hkz-surum={String(o.surum)} data-stk2-hkz-tur-o={o.tur}
      data-stk2-hkz-kesinlestirilebilir={o.kesinlestirilebilir ? "1" : "0"} style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ fontWeight: 700 }}>
          Düzeltme {o.duzeltme_id} — {STK2_HKZ_TUR[o.tur] || o.tur} · <span data-stk2-hkz-calisan="1">{stk2UyAd(o.personel_ad, o.personel_id)}</span> · sürüm {o.surum} ·{" "}
          {taslak ? "taslak" : kesin ? "KESİN (salt okunur)" : `${(STK2_HKZ_DURUM[o.durum] || o.durum).toLocaleUpperCase("tr-TR")} (salt okunur)`}
          {o.hazirlayan_ben ? " · siz hazırladınız" : ""}
        </div>
        <button type="button" data-stk2="hkz-yenile" style={stk2Dugme(false, false)} onClick={yenidenOku}>Önizlemeyi yenile</button>
      </div>
      <div style={{ fontSize: 13, margin: "4px 0" }}>Gerekçe: {o.gerekce}</div>
      <div data-stk2-hkz-kaynak-kutu="1" style={{ padding: 8, border: "1px dashed var(--erp-line)", borderRadius: 4, fontSize: 13, margin: "6px 0" }}>
        <b>Kesin hakediş (değişmez):</b> {kaynaklar.join(", ") || "—"}. Kaynak hakediş, İŞ fişi ve cari satırı değiştirilmez; düzeltme ayrı belgedir.
      </div>
      <div style={{ fontWeight: 700, fontSize: 13, marginTop: 6 }}>Yeni düzeltme belgesi</div>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, margin: "4px 0 8px" }}>
        <thead><tr>{["Kaynak hakediş · satır", "Net miktar (önce)", "Net tutar (önce)", "Birim ücret (önce)", o.tur === "miktar_eksi" || teslim ? "Düşülen miktar" : "Yeni birim ücret", "Tutar farkı"].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
        <tbody>{kalemler.map((k) => (
          <tr key={k.kalem_id} data-stk2-hkz-kalem={k.kaynak_satir_id} data-stk2-hkz-kalem-fark={String(k.tutar_fark)} data-stk2-hkz-kalem-birim={k.birim_id || ""}>
            <td style={stk2Hucre}>{k.kaynak_hakedis_id} · {k.kaynak_satir_id}</td>
            <td style={stk2Hucre}>{stk2HkMiktarBirim(k.net_miktar_once, k)}</td>
            <td style={stk2Hucre}>{stk2HkTl(k.net_tutar_once)}</td>
            <td style={stk2Hucre}>{stk2HkTl(k.birim_ucret_once)} / {stk2HkBirimAd(k)}</td>
            <td style={stk2Hucre}>{o.tur === "miktar_eksi" || teslim ? stk2HkMiktarBirim(k.miktar, k) : `${stk2HkTl(k.yeni_birim_ucret)} / ${stk2HkBirimAd(k)}`}</td>
            <td style={stk2Hucre} data-stk2-hkz-kalem-fark-metin="1">{stk2HkzFark(k.tutar_fark)}</td>
          </tr>))}</tbody>
      </table>
      <div style={{ fontSize: 12, marginBottom: 6 }}>Farklı birimlerin miktarları toplanmaz; toplam yalnız tutar farkıdır (aşağıda defter başına).</div>
      <div data-stk2-hkz-cari="1" style={{ padding: 8, border: "1px solid var(--erp-line)", borderRadius: 4, fontSize: 13, display: "grid", gap: 3 }}>
        <div style={{ fontWeight: 700 }}>Cari etkisi</div>
        {o.durum === "reddedildi" || o.durum === "iptal"
          ? <div data-stk2-hkz-cari-yok="1">Belge {o.durum === "iptal" ? "iptal edildi" : "reddedildi"}: hiçbir cari satırı ya da fiş yazılmadı.</div>
          : cari.map((c) => (
            <div key={c.defter} data-stk2-hkz-defter={c.defter} data-stk2-hkz-defter-fark={String(c.tutar_fark)} data-stk2-hkz-defter-yon={c.yon || ""}>
              <div>Defter <b>{c.defter}</b>: <span data-stk2-hkz-yon-metni="1">{yonMetni(c)}</span></div>
              {/* Kesin belgede bakiye, kesinleştirme anında kaydedilen değerdir (fişler bölümü); güncel bakiyeden yeniden hesaplanmaz. */}
              {!kesin && (Array.isArray(c.bakiye) ? c.bakiye : []).map((b) => <Stk2HkzBakis key={b.bakis} b={b} an="kesinlesince" onEk="Kesinleşince " />)}
            </div>))}
        {o.durum !== "reddedildi" && o.durum !== "iptal" && (
          <>
            <div data-stk2-hkz-bakiye-notu="1" style={{ color: "var(--erp-text-2)" }}>{o.bakiye_notu}</div>
            <div data-stk2-hkz-odeme-notu="1">{o.odeme_notu}</div>
            <div data-stk2-hkz-kdv="1">KDV hesaplanmıyor</div>
            <div>Cari tarihi: <b>{stk2HkGun(o.cari_tarih)}</b>{taslak ? " (kesinleştirme günü)" : ""}</div>
          </>
        )}
      </div>
      {teslim && o.teslim_geri_alma && (
        <div data-stk2-hkz-teslim-not="1" style={{ ...stk2Kutu, marginTop: 8, fontSize: 13 }}>
          Teslim işlemi <b>{o.teslim_geri_alma.islem_id}</b> — {kesin ? "teslim geri alındı." : "kesinleşince teslim de geri alınır."} {o.teslim_geri_alma.not}
          {(o.acik_talepler || []).length > 0 && <div data-stk2-hkz-acik-talep={String((o.acik_talepler || []).length)}>Açık iptal talebi: {(o.acik_talepler || []).join(", ")} — bu düzeltme kesinleşince karşılanır.</div>}
          {taslak && onayYetkili && !a3GeriYetkili && (
            <div data-stk2-hkz-a3-yok="1" style={{ marginTop: 4 }}>Bu düzeltme teslimi de geri alır; Stok silme + Teslim Al yetkiniz yok — sunucu reddeder.</div>
          )}
        </div>
      )}
      {taslak && engeller.length > 0 && (
        <div data-stk2-hkz-engeller="1" style={{ ...stk2Kutu, borderColor: "var(--erp-void)", background: "var(--erp-void-tint)", marginTop: 8, fontSize: 13 }}>
          <b>Kesinleştirilemez:</b>
          {engeller.map((e, n) => <div key={n} data-stk2-hkz-engel={e.kod}>[{e.kod}] {e.neden}</div>)}
          {kalemBayat && <div data-stk2-hkz-yeniden-hazirla="1" style={{ marginTop: 4 }}>Kalemler artık güncel değil — bu taslağı iptal edip yeniden hazırlayın.</div>}
        </div>
      )}
      {kesin && fisler.length > 0 && (
        <div data-stk2-hkz-fisler="1" style={{ padding: 8, border: "1px solid var(--erp-line)", borderRadius: 4, fontSize: 13, marginTop: 8 }}>
          <div style={{ fontWeight: 700 }}>Yazılan fişler{o.onay_zamani ? ` · ${stk2UyZaman(o.onay_zamani)}` : ""}</div>
          {fisler.map((f) => (
            <div key={f.fis_no} data-stk2-hkz-fis={f.fis_no} style={{ marginTop: 4 }}>
              İŞ fişi <b>{f.fis_no}</b> · kaynak hakediş {f.kaynak_hakedis_id} · defter {f.defter} · {f.yon} {stk2HkTl(f.tutar)}
              <div style={{ fontSize: 12 }} data-stk2-hkz-an-notu="1">Kesinleştirme anındaki bakiye kayıtlıdır ve sonradan değişmez; güncel bakiye değildir (güncel bakiye cari kartındadır).</div>
              {(Array.isArray(f.bakiye) ? f.bakiye : []).map((b) => <Stk2HkzBakis key={b.bakis} b={b} an="kesinlestirme" onEk="Kesinleştirme anındaki bakiye · " />)}
            </div>))}
        </div>
      )}
      {(o.durum === "reddedildi" || o.durum === "iptal") && o.kapanis_gerekce && (
        <div data-stk2-hkz-kapanis="1" style={{ fontSize: 13, marginTop: 6 }}>{o.durum === "iptal" ? "İptal" : "Red"} gerekçesi: {o.kapanis_gerekce}{o.kapanis_zamani ? ` · ${stk2UyZaman(o.kapanis_zamani)}` : ""}</div>
      )}
      {taslak && (
        <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onayYetkili && o.kesinlestirilebilir === true && (
            <button type="button" data-stk2="hkz-kesinlestir" disabled={!kesinAcik} style={stk2Dugme(true, !kesinAcik)} onClick={() => setPencere({ tur: "kesin", o })}>Kesinleştir…</button>
          )}
          {onayYetkili && <button type="button" data-stk2="hkz-reddet" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setPencere({ tur: "reddet", gerekce: "" })}>Reddet…</button>}
          {duzeltYetkili && <button type="button" data-stk2="hkz-iptal" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setPencere({ tur: "iptal", gerekce: "" })}>Taslağı iptal et…</button>}
          {!onayYetkili && <span style={{ fontSize: 12 }}>Kesinleştirme ve red Hakediş onayı yetkisi ister.</span>}
        </div>
      )}
      {taslak && kesinP && (
        <div data-stk2-hkz-pencere="kesin" style={{ marginTop: 8, padding: 10, border: "2px solid var(--erp-accent)", borderRadius: 6, fontSize: 13 }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Son onay — düzeltmeyi kesinleştir</div>
          <div>{STK2_HKZ_TUR[kesinP.o.tur] || kesinP.o.tur} · {stk2UyAd(kesinP.o.personel_ad, kesinP.o.personel_id)} · kaynak hakediş sayısı {kaynaklar.length}</div>
          {(kesinP.o.cari || []).map((c) => (
            <div key={c.defter} data-stk2-hkz-pencere-defter={c.defter}>Defter <b>{c.defter}</b>: {yonMetni(c)}
              {(c.bakiye || []).map((b) => <Stk2HkzBakis key={b.bakis} b={b} an="kesinlesince" onEk="Kesinleşince " />)}</div>))}
          <div>Kaynak hakediş değişmez. Cari tarihi bugün. KDV hesaplanmıyor. Ödeme, kasa ya da fatura oluşturulmaz.</div>
          {kesinP.o.tur === "teslim_geri_alma" && <div>Teslim de geri alınacak{(kesinP.o.acik_talepler || []).length ? `; karşılanacak iptal talebi: ${(kesinP.o.acik_talepler || []).length}` : ""}.</div>}
          <div style={{ marginTop: 8 }}>
            <button type="button" data-stk2="hkz-kesin-gonder" disabled={!kesinAcik} style={stk2Dugme(true, !kesinAcik)} onClick={kesinlestir}>Kesinleştir</button>{" "}
            <button type="button" data-stk2="hkz-vazgec" style={stk2Dugme(false, false)} onClick={() => setPencere(null)}>Vazgeç</button>
          </div>
        </div>
      )}
      {taslak && kapatP && (
        <div data-stk2-hkz-pencere={kapatP.tur} style={{ marginTop: 8, padding: 10, border: "2px solid var(--erp-void)", borderRadius: 6, fontSize: 13 }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>{kapatP.tur === "reddet" ? "Düzeltmeyi reddet" : "Düzeltme taslağını iptal et"}</div>
          <div>Hiçbir mali, stok ya da talep kaydı değişmez.{teslim ? " Teslimin açık iptal talebi açık kalır." : ""}</div>
          <input data-stk2-hkz-kapat-gerekce="1" placeholder="Gerekçe (zorunlu)" value={kapatP.gerekce} disabled={y.kilitli}
            style={{ ...stk2Girdi, minWidth: 320, marginTop: 6 }} onChange={(e) => setPencere({ ...kapatP, gerekce: e.target.value })} />{" "}
          <button type="button" data-stk2="hkz-kapat-gonder" disabled={y.kilitli || !String(kapatP.gerekce || "").trim()}
            style={stk2Dugme(true, y.kilitli || !String(kapatP.gerekce || "").trim())} onClick={kapat}>{kapatP.tur === "reddet" ? "Reddet" : "İptal et"}</button>{" "}
          <button type="button" data-stk2="hkz-vazgec" style={stk2Dugme(false, false)} onClick={() => setPencere(null)}>Vazgeç</button>
        </div>
      )}
    </div>
  );
}

// A3 Teslim geri al → M2437 (kesin hakedişe bağlı teslim). 159-stk2-malzeme'nin "İşlem geri al" bölümü çizer. İki yol (236 §3 T1):
// "İptal talebi aç" (stok.silme + uretim.teslim_al; tutar görmez, talep hiçbir stok / üretim / mali kaydı değiştirmez — S-7) ve
// "Düzeltme hazırla" (düzeltme sekmesini teslim türüyle açar; yalnız düzeltme sekmesini görebilen). Yazma bu ekranın belirsiz kaydıyla.
function Stk2HkzGeriAlBaglanti({ islemId, talepYetkili, duzeltmeAc }) {
  const [gerekce, setGerekce] = useState("");
  const [acildi, setAcildi] = useState(null);
  const y = useStk2HkYazma(STK2_HK_DUZ, async (r) => { if (r.durum === "ok" && r.sonuc) setAcildi(r.sonuc); }, stk2HkzSonucOku);
  const g = gerekce.trim();
  const ac = async () => {
    if (!g || y.kilitli) return;
    await y.gonder("stk2_hakedis_duzeltme_talep_ac", { istek: uid("hzt"), islem_id: islemId, gerekce: g }, `İptal talebi aç · teslim ${islemId}`,
      "İptal talebi açıldı; hiçbir stok, üretim ya da mali kayıt değişmedi — düzeltme kesinleşince karşılanır");
  };
  return (
    <div data-stk2-hkz-geri-baglanti={islemId} style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)", fontSize: 13 }}>
      <div style={{ fontWeight: 700 }}>Bu teslim kesin hakedişe bağlı — düzeltme belgesi gerekir</div>
      <div>Teslim olağan yolla geri alınamaz. Hakedişteki payı düzeltme belgesiyle ters yazılır; düzeltme kesinleşince teslim de geri alınır.</div>
      <Stk2HkSeritler grup="duzeltme-talep" y={y} ad="hakediş düzeltme" />
      {acildi && <div data-stk2-hkz-talep-acildi={acildi.talep_id || ""}>Talep açıldı: {acildi.talep_id}. Hakediş düzeltme sekmesinde görünür.</div>}
      {talepYetkili && !acildi && (
        <div style={{ marginTop: 6 }}>
          <div>İptal talebi hiçbir stok, üretim ya da mali kaydı değiştirmez; düzeltme kesinleşince karşılanır.</div>
          <input data-stk2-hkz-talep-gerekce="1" placeholder="Talep gerekçesi (zorunlu)" value={gerekce} disabled={y.kilitli} style={{ ...stk2Girdi, minWidth: 300, marginTop: 4 }}
            onChange={(e) => setGerekce(e.target.value)} />{" "}
          <button type="button" data-stk2="hkz-talep-ac" disabled={y.kilitli || !g} style={stk2Dugme(true, y.kilitli || !g)} onClick={ac}>İptal talebi aç</button>
        </div>
      )}
      {duzeltmeAc && (
        <div style={{ marginTop: 6 }}><button type="button" data-stk2="hkz-geri-duzeltme" style={stk2Dugme(false, false)} onClick={() => duzeltmeAc(islemId)}>Düzeltme hazırla…</button></div>
      )}
      {!talepYetkili && !duzeltmeAc && <div style={{ marginTop: 6 }}>Talep açmak için Stok silme + Teslim Al, düzeltme hazırlamak için Hakediş düzeltme yetkisi gerekir.</div>}
    </div>
  );
}
