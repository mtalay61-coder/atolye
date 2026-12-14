// ─────────────── A4-3E — Hakediş ONAY / RED ekranları (YALNIZ YEREL DAL; 234) ───────────────
// Kullanıcı (14 Aralık, 10. tur): "M4-3 sunucu kapsamını yerelde kabul edilmiş olarak kaydet. Ardından yalnız 234 kapsamındaki onay/red
// ekranlarını uygula." Aynı mesajda:
//   "Önizlemede çalışan, çalışma dönemi, miktarlar, toplam tutar ve defter açık görünsün. Tahakkukun ödeme veya fatura olmadığı belirtilsin."
//   "Taslak veya defter değişirse yeniden önizleme/gözden geçirme gereksin. Geçersiz ayar düzeltildikten sonra da eski önizlemeyle onay
//    verilmesin."
//   "Belirsiz sonuçta kayıt korunsun; çift fiş veya cari satırı oluşmasın."
//
// SUNUCU TEK KAYNAK (234 §1): ekran tutar, defter, tarih, KDV, ödeme şekli, cari HESAPLAMAZ ve GÖNDERMEZ. Onay yükünün `surum`, `defter`,
// `gorulen` alanları YALNIZ ekranda o anda görünen önizlemeden (stk2_hakedis_onay_onizle) alınır. Defter istemcinin iscilikDefteri()
// kuralından (077 — tanınmayanı "Genel" sayar) DEĞİL, önizlemeden gösterilir; sunucu tanınmayanı null döndürür (M2448).
//
// ESKİ ÖNİZLEMEYLE ONAY YOK: Onayla düğmesi yalnız önizlemenin `onaylanabilir = true` olduğu hâlde çizilir. Defteri null olan önizleme
// (ayar eksik / geçersiz) onaylanamaz; ayar sonradan düzeltilse de ekran kendiliğinden yeniden okumaz (seçim, 234 §10-1) → kullanıcı
// "Önizlemeyi yenile" ile yeni önizlemeyi görür. Eski önizlemenin yükü bir yolla gönderilse de sunucu null ≠ güncel defter için M2441 verir.
// Önizlemeden sonra taslak (M2434 sürüm / M2441 görülen içerik) ya da defter (M2441) değişirse sunucu reddeder; ekran önizlemeyi yeniden
// okur, onay penceresini KAPATIR ve hiçbir şeyi kendiliğinden yeniden göndermez (seçim, 234 §10-2): kullanıcı yeni önizlemeyi görüp yeniden onaylar.
//
// "DEĞİŞTİ" TASLAK (kullanıcı 9. tur): reddedilebilir; onay için hazırlayanın yeniden gözden geçirmesi zorunlu — bu grupta Onayla düğmesi
// YOKTUR (gizli değil, çizilmez). Tek düğmeyle "gözden geçir + onayla" yok (234 §10-3).
//
// BELİRSİZ İŞLEM (234 §3 B; 159-stk2-hakedis'in deposu ve kalıbı, AYRI anahtar `stk2:hakedis-onay-belirsiz`, firma + kullanıcı kimliğiyle):
// gönderimden ÖNCE istek + gövde saklanır; yanıt gelmezse onay sekmesindeki bütün yazma düğmeleri kilitlenir, tek çıkış "Sonucu doğrula":
// önce stk2_hakedis_onay_sonuc (yazmaz); işlendiyse ilk sonuç, işlenmemişse AYNI istek + AYNI gövde. Yeni kimlikle yeniden deneme YOK →
// sunucunun istek defteri tek fiş / tek cari satırı garanti eder. 42501 / sahiplik reddi doğrulamada kaydı SİLMEZ.
//
// ÇEVRİMDIŞI (v1.557 kilidi gevşetilmez): Onayla / Reddet / Sonucu doğrula gönderilmez; kimlik üretilmez.
// YETKİ (sekme kapısı yalnız gösterim; sunucu stk2_a4o_yetki esas): hakedis.onayla + ucret.gor + Üretim / Cari görüntüleme. Hiçbir modülde
// kaydetme şart değil (9. tur).
// KAPSAM DIŞI: fason faturası, düzeltme belgesi (4. dilim), ödeme, ücret taşıma.

const STK2_HK_ONAY = stk2HkDepo("stk2:hakedis-onay-belirsiz", "stk2-hakedis-onay-belirsiz");
const STK2_HK_ONAY_GRUP = {
  onay_bekleyen: "Onay bekleyen",
  gozden_gecirme_bekliyor: "Gözden geçirme bekliyor",
  engelli: "Engelli",
  kesin: "Kesin (onaylandı)",
  reddedildi: "Reddedildi",
};
const STK2_HK_ONAY_GRUP_SIRA = ["onay_bekleyen", "gozden_gecirme_bekliyor", "engelli", "kesin", "reddedildi"];
const STK2_HK_DEFTERLER = new Set(["Genel", "Resmi", "Muhasebe"]);
// MİKTAR + BİRİM (10. tur sonu; kullanıcı: "mali onayda '10 adet mi, çift mi?' belirsiz kalmamalı … Farklı birimleri tek miktar toplamında
// birleştirme."). Birim sunucudan: işçilik kaydının TESLİMDE sabitlenen birim kimliği + o kimliğin adı. Birim yoksa "birim yok" yazılır —
// tahmin edilmez, ürün kartındaki güncel birimden doldurulmaz.
const stk2HkBirimAd = (b) => (b && (b.birim_ad || b.birim_kisa)) || "birim yok";
const stk2HkMiktarBirim = (miktar, b) => `${stk2Sayi(String(miktar))} ${stk2HkBirimAd(b)}`;
// Birim başına toplamlar (sunucunun miktar_birimleri dizisi); hiçbir zaman tek sayıda birleştirilmez.
const stk2HkMiktarlar = (o) => (Array.isArray(o && o.miktar_birimleri) ? o.miktar_birimleri : []).map((g) => stk2HkMiktarBirim(g.miktar, g)).join(" · ") || "—";
// Bu kodlarla gelen ret "siz bakarken değişti / önizleme eskidi" demektir: önizleme yeniden okunur, onay penceresi kapanır (yeniden gönderme yok).
const STK2_HK_ONAY_TAZELE = new Set(["M2434", "M2441", "M2448", "M2440", "M2442", "M2443", "M2444", "M2433"]);

function Stk2HakedisOnay({ hazirlaYetkili }) {
  const [kapali, setKapali] = useState(false);
  const [liste, setListe] = useState(null);
  const [aktif, setAktif] = useState(null);
  const [o, setO] = useState(null);            // önizleme (sunucu); { hata, kod } okunamadıysa
  const [pencere, setPencere] = useState(null); // { tur: "onay", o } | { tur: "red", gerekce }
  const [yenile, setYenile] = useState(0);
  const [sonFis, setSonFis] = useState(null);
  const y = useStk2HkYazma(STK2_HK_ONAY, async (r) => {
    if (r.durum === "ok" && r.sonuc) setSonFis(r.sonuc);
    if (r.durum === "ok" || (r.durum === "ret" && STK2_HK_ONAY_TAZELE.has(r.kod))) setPencere(null);
    setYenile((n) => n + 1);
  }, (istek) => stk2Rpc("stk2_hakedis_onay_sonuc", { p_istek: istek }));
  useEffect(() => {
    let i = false; setListe(null);
    stk2HkListe("stk2_hakedis_onay_listesi", { p_kapali: kapali }).then((r) => { if (!i) setListe(r); });
    return () => { i = true; };
  }, [kapali, yenile]);
  useEffect(() => {
    if (!aktif) { setO(null); return undefined; }
    let i = false; setO(null);
    stk2Rpc("stk2_hakedis_onay_onizle", { p_id: aktif }).then((r) => { if (!i) setO(r); }, (e) => { if (!i) setO({ hata: String((e && e.message) || e), kod: e && e.kod }); });
    return () => { i = true; };
  }, [aktif, yenile]);
  // Önizleme yeniden okununca, açık onay penceresi ESKİ önizlemenin yükünü taşıyorsa kapatılır (pencere hep ekranda görünen önizlemeyi kullanır).
  useEffect(() => {
    if (pencere && pencere.tur === "onay" && (!o || o.hata || pencere.o.surum !== o.surum || pencere.o.defter !== o.defter
      || JSON.stringify(pencere.o.gorulen) !== JSON.stringify(o.gorulen) || !o.onaylanabilir)) setPencere(null);
  }, [o]);   // eslint-disable-line react-hooks/exhaustive-deps
  const dizi = Array.isArray(liste) ? liste : [];
  // Aynı hakediş yeniden açılırsa önizleme yeniden okunur (yeniAyni, setAktif'ten ÖNCE hesaplanır).
  const ac = (id, sonraki = null) => { const yeniAyni = id === aktif; setAktif(id); setPencere(sonraki); setSonFis(null); if (yeniAyni) setYenile((n) => n + 1); };
  return (
    <div data-stk2-hk="onay">
      <div style={{ ...stk2Kutu, borderColor: "var(--erp-info)", background: "var(--erp-info-tint)", fontSize: 13 }} data-stk2-hk-onay-bilgi="1">
        Hakediş ONAYI bir <b>işçilik tahakkukudur</b>: onaylanınca çalışanın carisine tek <b>alacak</b> satırı yazılır (İŞ fişi). Bu bir
        <b> ödeme değildir, fatura değildir</b>; kasa / banka hareketi, ödeme ya da fatura oluşturmaz, KDV hesaplanmaz. Kesinleşen hakediş
        değiştirilemez. Tutar, defter ve cari tarihi sunucuda belirlenir; ekran yalnız gösterir.
      </div>
      <Stk2HkSeritler grup="onay" y={y} ad="hakediş onayı" />
      <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, marginBottom: 6 }}>
        <b>Hakedişler</b>
        <label><input type="checkbox" data-stk2-hk-o-kapali="1" checked={kapali} onChange={(e) => setKapali(e.target.checked)} /> Kesin / reddedilenleri de göster</label>
        <button type="button" data-stk2="hk-o-liste-yenile" style={stk2Dugme(false, false)} onClick={() => setYenile((n) => n + 1)}>Listeyi yenile</button>
      </div>
      <Stk2HkListeDurum liste={liste} ad="Onay listesi" bos="Onay bekleyen hakediş yok." />
      {STK2_HK_ONAY_GRUP_SIRA.filter((g) => dizi.some((h) => h.grup === g)).map((g) => (
        <div key={g} data-stk2-hk-o-grup={g} style={{ marginBottom: 10 }}>
          <div style={{ fontWeight: 700, margin: "6px 0" }}>{STK2_HK_ONAY_GRUP[g] || g} ({dizi.filter((h) => h.grup === g).length})</div>
          {g === "gozden_gecirme_bekliyor" && <div style={{ fontSize: 12, marginBottom: 4 }}>Taslak değişti ya da henüz gözden geçirilmedi — onay için hazırlayan yeniden gözden geçirmeli. Reddedilebilir.</div>}
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
            <thead><tr>{["Çalışan", "Dönem", "Satır", "Net tutar", "Durum", ""].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
            <tbody>{dizi.filter((h) => h.grup === g).map((h) => (
              <tr key={h.id} data-stk2-hk-o-satir={h.id} data-stk2-hk-o-satir-grup={h.grup} data-stk2-hk-o-satir-durum={h.durum} data-stk2-hk-o-satir-surum={String(h.surum)}>
                <td style={stk2Hucre}>{stk2UyAd(h.personel_ad, h.personel_id)}</td>
                <td style={stk2Hucre}>{stk2HkGun(h.donem_bas)}–{stk2HkGun(h.donem_bit)}</td>
                <td style={stk2Hucre}>{h.satir_sayisi}</td>
                <td style={stk2Hucre}>{stk2HkTl(h.toplam_tutar)}</td>
                <td style={stk2Hucre}>{STK2_HK_ONAY_GRUP[h.grup] || h.grup}{h.degisti ? " · değişti" : ""}{h.fis_no ? ` · fiş ${h.fis_no}` : ""}
                  {h.hazirlayan_ben ? " · siz hazırladınız" : ""}{h.onaylayan_ben ? " · siz onayladınız" : ""}</td>
                <td style={stk2Hucre}>
                  <button type="button" data-stk2="hk-o-ac" style={stk2Dugme(aktif === h.id, false)} onClick={() => ac(h.id)}>{aktif === h.id ? "Açık" : "Aç"}</button>{" "}
                  {h.durum === "taslak" && (
                    <button type="button" data-stk2="hk-o-satir-reddet" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => ac(h.id, { tur: "red", gerekce: "" })}>Reddet…</button>
                  )}
                </td>
              </tr>))}</tbody>
          </table>
        </div>
      ))}
      {sonFis && sonFis.durum === "kesin" && (
        <div data-stk2-hk-o-son-fis={sonFis.fis_no || ""} style={{ ...stk2Kutu, borderColor: "var(--erp-ok, var(--erp-accent))" }}>
          Kesinleşti: hakediş {sonFis.hakedis_id} · İŞ fişi <b>{sonFis.fis_no}</b>. Çalışanın carisine tek alacak satırı yazıldı; ödeme / kasa / fatura yok.
        </div>
      )}
      {aktif && <Stk2HkOnayOnizleme o={o} y={y} pencere={pencere} setPencere={setPencere} hazirlaYetkili={hazirlaYetkili}
        yenidenOku={() => setYenile((n) => n + 1)} />}
    </div>
  );
}

function Stk2HkOnayOnizleme({ o, y, pencere, setPencere, hazirlaYetkili, yenidenOku }) {
  if (!o) return <div style={stk2Kutu}>Önizleme okunuyor…</div>;
  if (o.hata) {
    return (
      <div data-stk2-hk-o-onizle-hata={o.kod || "1"}>
        <Stk2Ileti ileti={{ tur: "ret", metin: o.kod === "42501" ? "Yetkiniz yok — bu hakedişi göremezsiniz (42501)." : `Önizleme okunamadı: ${o.hata}` }} />
      </div>
    );
  }
  const taslak = o.durum === "taslak";
  const defterGecerli = STK2_HK_DEFTERLER.has(o.defter);
  const engeller = Array.isArray(o.engeller) ? o.engeller : [];
  const gozden = engeller.filter((e) => e.tur === "gozden");
  const diger = engeller.filter((e) => e.tur !== "gozden");
  const satirlar = Array.isArray(o.satirlar) ? o.satirlar : [];
  const onayAcik = taslak && o.onaylanabilir === true && defterGecerli && !y.kilitli;
  const red = pencere && pencere.tur === "red" ? pencere : null;
  const onayP = pencere && pencere.tur === "onay" ? pencere : null;
  const onayla = async () => {
    const g = onayP.o;   // pencereyi açan (ekranda görünen) önizleme — yük YALNIZ buradan
    await y.gonder("stk2_hakedis_onayla", { istek: uid("hon"), hakedis_id: g.hakedis_id, surum: g.surum, defter: g.defter, gorulen: g.gorulen },
      `Hakediş onayı · ${stk2UyAd(g.personel_ad, g.personel_id)} · ${stk2HkGun(g.donem_bas)}–${stk2HkGun(g.donem_bit)} · ${stk2HkTl(g.toplam)}`,
      `Hakediş onaylandı (kesin): ${stk2UyAd(g.personel_ad, g.personel_id)} · ${stk2HkTl(g.toplam)} · defter ${g.defter}`);
  };
  const reddet = async () => {
    const gerekce = String(red.gerekce || "").trim();
    if (!gerekce) return;
    await y.gonder("stk2_hakedis_reddet", { istek: uid("hrd"), hakedis_id: o.hakedis_id, surum: o.surum, gerekce },
      `Hakediş reddi · ${stk2UyAd(o.personel_ad, o.personel_id)} · ${stk2HkGun(o.donem_bas)}–${stk2HkGun(o.donem_bit)}`,
      `Hakediş reddedildi: ${stk2UyAd(o.personel_ad, o.personel_id)}; satırlardaki miktarlar serbest kaldı`);
  };
  return (
    <div data-stk2-hk-o-onizle={o.hakedis_id} data-stk2-hk-o-durum={o.durum} data-stk2-hk-o-surum={String(o.surum)} data-stk2-hk-o-defter={o.defter == null ? "" : o.defter}
      data-stk2-hk-o-onaylanabilir={o.onaylanabilir ? "1" : "0"} data-stk2-hk-o-toplam={String(o.toplam)} style={{ ...stk2Kutu, borderColor: "var(--erp-accent)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ fontWeight: 700 }}>
          Hakediş {o.hakedis_id} — <span data-stk2-hk-o-calisan="1">{stk2UyAd(o.personel_ad, o.personel_id)}</span> · çalışma dönemi{" "}
          <span data-stk2-hk-o-donem="1">{stk2HkGun(o.donem_bas)}–{stk2HkGun(o.donem_bit)}</span> · sürüm {o.surum} ·{" "}
          {taslak ? "taslak" : o.durum === "kesin" ? "KESİN (salt okunur)" : o.durum === "reddedildi" ? "REDDEDİLDİ (salt okunur)" : o.durum}
          {o.hazirlayan_ben ? " · bu taslağı siz hazırladınız" : ""}{o.onaylayan_ben ? " · siz onayladınız" : ""}
        </div>
        <button type="button" data-stk2="hk-o-yenile" style={stk2Dugme(false, false)} onClick={yenidenOku}>Önizlemeyi yenile</button>
      </div>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13, margin: "8px 0" }}>
        <thead><tr>{["Proses", "Teslim", "Üretim", "Miktar", "Birim ücret", "Tutar"].map((h) => <th key={h} style={stk2Hucre}>{h}</th>)}</tr></thead>
        <tbody>{satirlar.map((s) => (
          <tr key={s.satir_id} data-stk2-hk-o-satir-kayit={s.kayit_id} data-stk2-hk-o-miktar={String(s.miktar)} data-stk2-hk-o-tutar={String(s.tutar)}
            data-stk2-hk-o-birim-id={s.birim_id || ""} data-stk2-hk-o-birim-ad={s.birim_ad || ""}>
            <td style={stk2Hucre}>{s.proses_ad || "—"}</td>
            <td style={stk2Hucre}>{stk2UyZaman(s.teslim_zamani)}</td>
            <td style={stk2Hucre}>{s.uretim_id}</td>
            <td style={stk2Hucre} data-stk2-hk-o-miktar-metin="1">{stk2HkMiktarBirim(s.miktar, s)}</td>
            <td style={stk2Hucre}>{stk2HkTl(s.birim_ucret)} / {stk2HkBirimAd(s)}</td>
            <td style={stk2Hucre}>{stk2HkTl(s.tutar)}</td>
          </tr>))}
          <tr><td colSpan={3} style={{ ...stk2Hucre, fontWeight: 700, textAlign: "right" }}>Toplam ({satirlar.length} satır)</td>
            <td colSpan={2} style={{ ...stk2Hucre, fontWeight: 700 }} data-stk2-hk-o-miktar-toplam={JSON.stringify((o.miktar_birimleri || []).map((g) => [g.birim_id, String(g.miktar)]))}
              title="Farklı birimler ayrı toplanır">{stk2HkMiktarlar(o)}</td>
            <td style={{ ...stk2Hucre, fontWeight: 700 }} data-stk2-hk-o-toplam-metin="1">{stk2HkTl(o.toplam)}</td></tr>
        </tbody>
      </table>
      <div data-stk2-hk-o-mali="1" style={{ padding: 8, border: "1px solid var(--erp-line)", borderRadius: 4, fontSize: 13, display: "grid", gap: 2 }}>
        <div>Defter:{" "}
          {defterGecerli
            ? <b data-stk2-hk-o-defter-metin={o.defter}>{o.defter}</b>
            : <b data-stk2-hk-o-defter-metin="secilmemis" style={{ color: "var(--erp-void)" }}>seçilmemiş — Tanımlar › Firma › «İşçilik defteri»nde Genel / Resmi / Muhasebe seçilmeli</b>}
          {!taslak && defterGecerli ? " (fişe yazılan değer; ayar sonradan değişse de değişmez)" : ""}</div>
        <div>Cari tarihi: <b>{stk2HkGun(o.cari_tarih)}</b>{taslak ? " (onay günü)" : ""}</div>
        <div data-stk2-hk-o-kdv="1">KDV hesaplanmıyor (fatura ayrı dilimde)</div>
        <div>Ödeme şekli: — (ödeme oluşturulmaz)</div>
        <div>Cari satır: 1 (Alacak) — çalışanın carisine; kasa / banka / fatura yok</div>
        {o.fis_no && <div data-stk2-hk-o-fis={o.fis_no}>İŞ fişi: <b>{o.fis_no}</b>{o.onay_zamani ? ` · onay ${stk2UyZaman(o.onay_zamani)}` : ""}</div>}
        {o.durum === "reddedildi" && <div data-stk2-hk-o-red-gerekce="1">Red gerekçesi: {o.red_gerekce}{o.red_zamani ? ` · ${stk2UyZaman(o.red_zamani)}` : ""}</div>}
      </div>
      {taslak && gozden.length > 0 && (
        <div data-stk2-hk-o-gozden="1" style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)", marginTop: 8 }}>
          <b>Gözden geçirme gerekli</b> — {gozden.map((e) => e.neden).join(" · ")}.{" "}
          {hazirlaYetkili
            ? "«Hakediş taslağı» sekmesinde taslağı açıp «Gözden geçirdim» deyin (ayrı adım); ardından bu önizlemeyi yenileyin."
            : "Hazırlayanın yeniden gözden geçirmesi gerekir."} Reddetmek için gözden geçirme gerekmez.
        </div>
      )}
      {taslak && diger.length > 0 && (
        <div data-stk2-hk-o-engeller="1" style={{ ...stk2Kutu, borderColor: "var(--erp-void)", background: "var(--erp-void-tint)", marginTop: 8 }}>
          <b>Onaylanamaz:</b>
          {diger.map((e, n) => <div key={n} data-stk2-hk-o-engel={e.kod}>[{e.kod}] {e.neden}</div>)}
        </div>
      )}
      {taslak && (
        <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
          {o.onaylanabilir === true && defterGecerli && (
            <button type="button" data-stk2="hk-o-onayla" disabled={!onayAcik} style={stk2Dugme(true, !onayAcik)} onClick={() => setPencere({ tur: "onay", o })}>Onayla…</button>
          )}
          <button type="button" data-stk2="hk-o-reddet" disabled={y.kilitli} style={stk2Dugme(false, y.kilitli)} onClick={() => setPencere({ tur: "red", gerekce: "" })}>Reddet…</button>
        </div>
      )}
      {taslak && onayP && (
        <div data-stk2-hk-o-pencere="onay" style={{ marginTop: 8, padding: 10, border: "2px solid var(--erp-accent)", borderRadius: 6, fontSize: 13 }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Son onay</div>
          <div>{stk2UyAd(onayP.o.personel_ad, onayP.o.personel_id)} · çalışma dönemi {stk2HkGun(onayP.o.donem_bas)}–{stk2HkGun(onayP.o.donem_bit)} · net tutar <b>{stk2HkTl(onayP.o.toplam)}</b></div>
          <div data-stk2-hk-o-pencere-miktar="1">Miktar: <b>{stk2HkMiktarlar(onayP.o)}</b>{(onayP.o.miktar_birimleri || []).length > 1 ? " (farklı birimler ayrı toplandı)" : ""}</div>
          <div>Defter <b>{onayP.o.defter}</b> · cari tarihi {stk2HkGun(onayP.o.cari_tarih)} · KDV hesaplanmıyor</div>
          <div style={{ marginTop: 4 }}>Çalışanın carisine tek <b>alacak</b> satırı yazılır; <b>ödeme, kasa ya da fatura oluşturulmaz</b>. Bu bir işçilik tahakkukudur.
            Kesinleşince değiştirilemez; düzeltme ayrı belgeyle yapılır (sonraki dilim).</div>
          <div style={{ marginTop: 8 }}>
            <button type="button" data-stk2="hk-o-onay-gonder" disabled={!onayAcik} style={stk2Dugme(true, !onayAcik)} onClick={onayla}>Onayla ve kesinleştir</button>{" "}
            <button type="button" data-stk2="hk-o-vazgec" style={stk2Dugme(false, false)} onClick={() => setPencere(null)}>Vazgeç</button>
          </div>
        </div>
      )}
      {taslak && red && (
        <div data-stk2-hk-o-pencere="red" style={{ marginTop: 8, padding: 10, border: "2px solid var(--erp-void)", borderRadius: 6, fontSize: 13 }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Hakedişi reddet</div>
          <div>Reddedilen hakediş yeniden açılmaz; satırlardaki miktarlar serbest kalır, aynı kayıtlar için yeni taslak açılabilir. Cari / fiş yazılmaz.</div>
          <input data-stk2-hk-o-red-gerekce-girdi="1" placeholder="Red gerekçesi (zorunlu)" value={red.gerekce} disabled={y.kilitli}
            style={{ ...stk2Girdi, minWidth: 320, marginTop: 6 }} onChange={(e) => setPencere({ tur: "red", gerekce: e.target.value })} />{" "}
          <button type="button" data-stk2="hk-o-red-gonder" disabled={y.kilitli || !String(red.gerekce || "").trim()} style={stk2Dugme(true, y.kilitli || !String(red.gerekce || "").trim())} onClick={reddet}>Reddet</button>{" "}
          <button type="button" data-stk2="hk-o-vazgec" style={stk2Dugme(false, false)} onClick={() => setPencere(null)}>Vazgeç</button>
        </div>
      )}
    </div>
  );
}
