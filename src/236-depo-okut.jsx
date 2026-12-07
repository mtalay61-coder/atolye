// JSX'e geri çevrildi (v1.744.188, Belirsiz koli sütunu eklenirken). 24 Eylül'den beri bu parça yayındaki
// v1.444.0 HTML'inden çıkarılmış derlenmiş (React.createElement) hâldeydi; davranış korunarak elle JSX yapıldı.
// ================= DEPO OKUT — SORGULA (22 Eylül, v1.411.0) =================
//
// Kullanıcı: "Depoda barkod okutma nasıl olacak?" → karar: önce SORGULA, sonra SAY (sayım);
// cihaz TELEFON KAMERASI.
//
// SORGULA SALT OKUMADIR: hiçbir veriye yazmaz. Yanlış okutmanın bedeli yalnız yanlış bir ekrandır.
// Okutulan barkodun seviyesine göre (ürün / renk / beden / asorti) o malın depodaki hâli:
//   mamul    → beden matrisi: stok, kolide, (varsa) belirsiz koli, serbest, üretimde, talep, açık + bekleyen siparişler
//   hammadde → renk/beden satırları: stok, rezerve, serbest, yolda
//   ikisi    → son hareketler, ürün kartına git
//
// KAMERA: önce tarayıcının `BarcodeDetector`ı (Android Chrome — hızlı); yoksa (iPhone Safari)
// kendi Code128 çözücümüz (`kameraKaresiCoz`, 077-barkod). İkisinde de sonuç `urunBarkoduCoz`dan
// geçer; tanınmayan kod ürün göstermez. Aynı kod 2 sn içinde tekrar gelirse yok sayılır (kamera
// aynı etiketi her karede görür). Elle yazma kutusu da var: USB/Bluetooth okuyucu klavye gibi yazar.
// ORTAK BARKOD GİRDİSİ (23 Eylül, v1.422.0 — kullanıcı: "koli barkodu yazınca tepki vermiyor").
// `onKeyDown` Enter'ı Android klavyesinde çoğu zaman GÖRMÜYOR: Gboard yazımı "composition" olarak
// gönderiyor, keydown `key` değeri "Unidentified"/"Process" geliyor. Form gönderimi ise hem
// klavyenin "Git/Bitti" tuşuyla hem USB/Bluetooth okuyucunun Enter'ıyla tetikleniyor. Ayrıca açık
// bir "Ekle" düğmesi var: hiçbir klavye davranışına bağımlı kalmasın. Üç yerde aynı bileşen
// (Depo Okut, Depo Sevkiyat, satış fişi) — biri düzelince hepsi düzelsin.
function BarkodGirdisi({ onKod, placeholder, ikon: Ikon, veriAdi, dugme = "Ekle", style }) {
  const [deger, setDeger] = useState("");
  const gonder = (e) => {
    if (e) e.preventDefault();
    const kod = deger.trim();
    if (!kod) return;
    onKod(kod);
    setDeger("");
  };
  return (
    <form onSubmit={gonder} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", ...style }}>
      {Ikon && <Ikon size={16} style={{ color: "var(--erp-text-3)" }} />}
      <input {...(veriAdi ? { [veriAdi]: "1" } : {})} value={deger} onChange={(e) => setDeger(e.target.value)} placeholder={placeholder}
        inputMode="text" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go"
        style={{ flex: "1 1 220px", maxWidth: 380, padding: "7px 10px" }} />
      <button type="submit" className="btn-ghost" data-barkod-ekle="1" style={{ padding: "6px 12px", fontSize: 12 }}>{dugme}</button>
    </form>
  );
}
// KameraOkuyucu v1.614.0'de JSX olarak 234-kamera-okuyucu.jsx'e taşındı (teyitli okuma, bekleme, ses).
// Okutulan barkodun depodaki hâli (salt okuma). Döner: null (tanınmadı) ya da görüntülenecek özet.
function depoOkutSonucu(kod, { stok, siparisler, uretim, koliler, cariler, stokRezervasyonlari, tanimlar }) {
    const cozum = urunBarkoduCoz(kod, stok, tanimlar);
    if (!cozum)
        return null;
    const { urun, seviye } = cozum;
    const renkler = seviye === "stok"
        ? [...new Set((urun.variants || []).map((v) => v.renk))]
        : [cozum.renk];
    const vurguBedenler = seviye === "beden" ? [cozum.beden]
        : seviye === "asorti" ? (cozum.dagilim || []).map((d) => d.beden)
            : [];
    const mamulMu = urun.kategori === "Mamul";
    // ORTAK ÇEKİRDEK (6 Aralık, inceleme 401-B4): hammadde hücresinin rezerve / serbest değeri Rezervasyon deposu ve MRP ile AYNI
    // hesaptan (defter talebi sahibinin kalan ihtiyacıyla sınırlı). Eskiden `ihtiyac` verilmiyordu: talep = defter kalanı.
    const ortakIhtiyac = mamulMu ? null : ortakIhtiyacHesapla(siparisler || [], stok || [], uretim || [], stokRezervasyonlari || [], koliler || []);
    const bolumler = renkler.map((renk) => {
        const varyantlar = (urun.variants || []).filter((v) => v.renk === renk);
        const bedenler = bedenSirala(varyantlar.map((v) => v.beden));
        if (mamulMu) {
            const satir = mamulDeposuDurumu([urun], siparisler, uretim, koliler).find((s) => s.renk === renk);
            const hucreler = bedenler.map((b) => ({ beden: b, ...((satir && satir.hucreler[b]) || { stok: 0, kolide: 0, belirsiz: 0, serbest: 0, uretimde: 0, talep: 0, acik: 0 }) }));
            // BELİRSİZ KOLİ (v1.744.188): 233 Mamul Deposu ile AYNI hücre (`mamulDeposuDurumu` → 056 `koliStokDurumu`).
            // Hiçbir aktif siparişe kesin bağlanamayan Hazır koli yalnız kullanılabilirden (serbest) dışlanır; stok kaydı
            // değişmez. Eskiden bu ekranda sütun yoktu: serbest düşük görünüyor ama farkın nereye gittiği okunmuyordu.
            // Sütun yalnız bu renkte belirsiz koli varsa görünür — yoksa tablo eskisi gibi (233 ile aynı kural).
            const belirsizVar = hucreler.some((h) => (h.belirsiz || 0) > 0);
            return { renk, hucreler, belirsizVar, toplam: satir ? satir.toplam : null };
        }
        const hucreler = bedenler.map((b) => {
            const d = stokDurumu(urun.id, renk, b, siparisler, stokRezervasyonlari, stok, ortakIhtiyac);
            return { beden: b, stok: d.stok, rezerve: d.rezerve, serbest: d.serbest, yolda: d.yoldaToplamAlim };
        });
        return { renk, hucreler };
    });
    // Bekleyen satış siparişleri — bu ürün/renk (beden okutulduysa o beden) için karşılanmamış kalan.
    const bekleyenSiparisler = [];
    if (mamulMu) {
        (siparisler || []).forEach((sp) => {
            if (sp.tip !== "Satış" || sp.durum === "İptal")
                return;
            (sp.kalemler || []).forEach((k) => {
                if (k.urunId !== urun.id || !renkler.includes(k.renk))
                    return;
                if (vurguBedenler.length && !vurguBedenler.includes(k.beden))
                    return;
                const kalan = stokYuvarla((k.miktar || 0) - (k.karsilanan || 0));
                if (kalan <= 0)
                    return;
                const cari = (cariler || []).find((c) => c.id === sp.cariId);
                bekleyenSiparisler.push({ siparisNo: sp.siparisNo, siparisId: sp.id, cari: cari ? cari.unvan : "—",
                    renk: k.renk, beden: k.beden, kalan, termin: sp.termin || sp.teslimTarihi || "" });
            });
        });
    }
    const sonHareketler = (urun.hareketler || [])
        .filter((h) => renkler.includes(h.renk) && (!vurguBedenler.length || vurguBedenler.includes(h.beden)))
        .slice()
        .sort((a, b) => String(b.zaman || b.tarih || "").localeCompare(String(a.zaman || a.tarih || "")))
        .slice(0, 6);
    return { kod, cozum, urun, seviye, mamulMu, bolumler, vurguBedenler, bekleyenSiparisler, sonHareketler };
}
const DEPO_OKUT_SEVIYE = { stok: "Ürün", renk: "Renk", beden: "Beden", asorti: "Asorti" };
// Mamul tablosunun sütunları: Belirsiz koli yalnız `belirsizVar` iken eklenir. "Açık" kırmızısı sütun SIRASINA değil
// alanına bağlı — sütun eklenince yanlış sütun boyanmasın.
const DEPO_OKUT_BELIRSIZ_IPUCU = "Hiçbir aktif siparişe kesin bağlanamayan hazır koli: yalnız kullanılabilir stoktan dışlandı, stok kaydı değişmedi";
function depoOkutMamulSutunlari(belirsizVar) {
  return [
    { ad: "Stok", alan: "stok" },
    { ad: "Kolide", alan: "kolide" },
    ...(belirsizVar ? [{ ad: "Belirsiz koli", alan: "belirsiz", renk: "var(--erp-warn)", ipucu: DEPO_OKUT_BELIRSIZ_IPUCU }] : []),
    { ad: "Serbest", alan: "serbest" },
    { ad: "Üretimde", alan: "uretimde" },
    { ad: "Talep", alan: "talep" },
    { ad: "Açık", alan: "acik", renk: "var(--erp-danger)" },
  ];
}
const DEPO_OKUT_HAMMADDE_SUTUNLARI = [
  { ad: "Stok", alan: "stok" }, { ad: "Rezerve", alan: "rezerve" }, { ad: "Serbest", alan: "serbest" }, { ad: "Yolda", alan: "yolda" },
];
function DepoOkut({ stok, siparisler, uretim, koliler, cariler, stokRezervasyonlari, tanimlar, onGoToUrun, showToast }) {
  const [kod, setKod] = useState("");
  const [gecmis, setGecmis] = useState([]);
  // FOTOĞRAFTAN ÜRÜN BULMA (24 Eylül, v1.439.0 — kullanıcı: "bunu depoda da kullanabiliriz").
  // Barkodu olmayan / etiketi düşmüş malın durumunu sorgulamak için: fotoğraf kayıtlı ürün
  // görselleriyle cihaz içinde eşleştiriliyor (118-gorsel-eslestirme), seçilen ürünün RENK
  // BARKODU kurulup (`urunBarkoduKur`) normal sorgulama yolundan geçiriliyor — ikinci bir
  // sorgulama mantığı yok, okutmuşuz gibi davranıyor.
  const [fotoAcik, setFotoAcik] = useState(false);
  const okut = useCallback((ham) => {
    const temiz = String(ham || "").trim();
    if (!temiz) return;
    setKod(temiz);
    setGecmis((g) => [temiz, ...g.filter((x) => x !== temiz)].slice(0, 8));
  }, []);
  const sonuc = kod ? depoOkutSonucu(kod, { stok, siparisler, uretim, koliler, cariler, stokRezervasyonlari, tanimlar }) : null;
  const birim = sonuc ? (sonuc.urun.birim || (sonuc.mamulMu ? "çift" : "")) : "";
  const tanimsizSebep = (k) => {
    if (/^K-/.test(k)) return "Bu bir KOLİ barkodu. Koliyi Paketleme ekranında okutun; depoda ürün etiketini okutun.";
    if (/^\d+-\d+$/.test(k)) return "Bu bir ÜRETİM PARÇASI barkodu. Atölye ekranında okutun; depoda ürün etiketini okutun.";
    if (!/^90\d+$/.test(k)) return "Bu barkod bizim ürün etiketimiz değil (ürün barkodları 90 ile başlar).";
    return "Barkod ürün şemasına uyuyor ama bu kodda bir ürün/renk/beden yok — ürün silinmiş ya da etiket eski olabilir.";
  };
  const sayi = (n) => (n ? stokYuvarla(n).toLocaleString("tr-TR") : "·");
  const hucreStil = (vurgulu) => ({ padding: "4px 6px", textAlign: "right", fontFamily: "var(--erp-mono, monospace)", fontSize: 12,
    background: vurgulu ? "#F2E0B8" : undefined, fontWeight: vurgulu ? 700 : 400 });
  // Havuz: depoda aranabilecek her ürün+renk (mamul ve hammadde birlikte — depoda ikisi de var).
  const fotoHavuzu = (stok || []).flatMap((u) => Array.from(new Set((u.variants || []).map((v) => v.renk))).map((renk) => ({
    urunId: u.id, renk, urunAd: u.ad, etiket: "",
    gorsel: (u.renkResimleri || {})[renk] || u.kapakResmi || null,
  })));
  function fotoSecimi(secim) {
    setFotoAcik(false);
    const urun = (stok || []).find((u) => u.id === secim.urunId);
    // Model rengi (kombinasyon) de çözülsün (v1.639.0, denetim): yalnız `renkler`de tam ad arayınca mamulün
    // "1001 - Kahve/Bej" rengi hiç bulunmuyor, her mamulde "kod atanmamış" deniyordu. `renkKoduBul` ikisine bakar.
    const renkKodu = renkKoduBul(tanimlar, null, secim.renk);
    const kodu = urun && renkKodu != null && renkKodu !== "" ? urunBarkoduKur("renk", { stokNo: urun.stokNo, renkKod: renkKodu }) : "";
    // Kod kurulamıyorsa (ürüne/renge kod atanmamış) SESSİZ KALMIYORUZ: sebebi söyleniyor,
    // yoksa kullanıcı fotoğrafın tanınmadığını sanır.
    if (!kodu) {
      showToast(`${secim.urunAd} · ${secim.renk} bulundu ama barkod kodu atanmamış — Paketleme'de "Eksik kodları ata"`);
      return;
    }
    okut(kodu);
  }
  const ilkRenk = sonuc && sonuc.bolumler[0] && sonuc.bolumler[0].renk;
  const kapak = sonuc ? ((sonuc.urun.renkResimleri || {})[ilkRenk] || sonuc.urun.kapakResmi) : null;
  return (
    <div data-depo-okut="1" style={{ display: "grid", gap: 12, maxWidth: 900 }}>
      <GorselIleBul havuz={fotoHavuzu} acikMi={fotoAcik} onKapat={() => setFotoAcik(false)} onSec={fotoSecimi} showToast={showToast}
        altBilgi={<div style={{ fontSize: 12, color: "#2E5670", marginBottom: 8 }}>Depodaki tüm ürünler aranıyor — kayıtlı ürün görselleriyle karşılaştırılıyor, dışarıya hiçbir şey gönderilmiyor.</div>} />
      <KameraOkuyucu onKod={okut} />
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <BarkodGirdisi onKod={okut} placeholder="Barkod okuyucu ya da elle yazın" ikon={ScanLine} veriAdi="data-depo-okut-girdi" dugme="Sorgula" />
        <button type="button" className="btn-ghost" data-foto-ac="1" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => setFotoAcik(true)}
          title="Ürünün fotoğrafını çekip kayıtlı görsellerle eşleştir">
          <Camera size={13} />{" Fotoğraftan bul"}
        </button>
        {gecmis.length > 1 && (
          <span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {gecmis.slice(1).map((g) => (
              <button key={g} type="button" className="btn-ghost" style={{ padding: "2px 8px", fontSize: 11 }} onClick={() => okut(g)}>{g}</button>
            ))}
          </span>
        )}
      </div>
      {kod && !sonuc && (
        <div data-depo-okut-tanimsiz="1" style={{ padding: 10, border: "1px solid #E4B8A8", background: "#FBEFEA", borderRadius: "var(--erp-r-md)", fontSize: 13 }}>
          <b className="mono">{kod}</b>{" — "}{tanimsizSebep(kod)}
        </div>
      )}
      {sonuc && (
        <div data-depo-okut-sonuc={sonuc.urun.id} style={{ border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", background: "#fff", padding: 12, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            {kapak
              ? <img alt="" src={kapak} style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 6 }} />
              : <Package size={28} style={{ color: "var(--erp-text-3)" }} />}
            <div style={{ flex: 1, minWidth: 160 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }} data-depo-okut-urun="1">{sonuc.urun.ad}</div>
              <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>
                <span className="mono">{sonuc.kod}</span>
                {" · "}{DEPO_OKUT_SEVIYE[sonuc.seviye]}{" barkodu"}
                {sonuc.seviye !== "stok" && ` · ${sonuc.cozum.renk}`}
                {sonuc.seviye === "beden" && ` · ${sonuc.cozum.beden}`}
                {sonuc.seviye === "asorti" && sonuc.cozum.asorti && ` · ${sonuc.cozum.asorti.ad}`}
                {" · "}{sonuc.mamulMu ? "Mamul" : (sonuc.urun.kategori || "Hammadde")}
              </div>
            </div>
            {onGoToUrun && <button type="button" className="btn-ghost" data-depo-okut-karta-git="1" onClick={() => onGoToUrun(sonuc.urun.id)}>Ürün kartı</button>}
          </div>
          {sonuc.bolumler.map((b) => {
            const sutunlar = sonuc.mamulMu ? depoOkutMamulSutunlari(b.belirsizVar) : DEPO_OKUT_HAMMADDE_SUTUNLARI;
            return (
              <div key={b.renk} style={{ overflowX: "auto" }}>
                {sonuc.bolumler.length > 1 && <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 4 }}>{b.renk}</div>}
                <table data-depo-okut-tablo={b.renk} style={{ borderCollapse: "collapse", minWidth: "100%" }}>
                  <thead>
                    <tr style={{ fontSize: 10, color: "var(--erp-text-3)", textAlign: "right" }}>
                      <th style={{ textAlign: "left", padding: "2px 6px" }}>{sonuc.urun.olcuTipi === "Boyut" ? "Boyut" : "Beden"}</th>
                      {sutunlar.map((x) => (
                        <th key={x.alan} style={{ padding: "2px 6px" }} title={x.ipucu}
                          {...(x.alan === "belirsiz" ? { "data-depo-okut-belirsiz-baslik": "1" } : {})}>{x.ad}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.hucreler.map((h) => {
                      const v = sonuc.vurguBedenler.includes(h.beden);
                      return (
                        <tr key={h.beden} data-depo-okut-satir={h.beden} style={{ borderTop: "1px solid #F0E8D8" }}>
                          <td style={{ ...hucreStil(v), textAlign: "left" }}>{h.beden || "—"}</td>
                          {sutunlar.map((x) => {
                            const n = h[x.alan];
                            return (
                              <td key={x.alan} style={{ ...hucreStil(v), color: x.renk && n > 0 ? x.renk : undefined }}
                                {...(x.alan === "belirsiz" ? { "data-depo-okut-belirsiz": String(n || 0), title: x.ipucu } : {})}>{sayi(n)}</td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {birim && <div style={{ fontSize: 10, color: "var(--erp-text-3)", marginTop: 2 }}>{"Birim: "}{birim}</div>}
              </div>
            );
          })}
          {sonuc.mamulMu && (
            <div>
              <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 4 }}>Bekleyen siparişler</div>
              {sonuc.bekleyenSiparisler.length === 0
                ? <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Bu mal için bekleyen satış siparişi yok.</div>
                : sonuc.bekleyenSiparisler.map((s, i) => (
                  <div key={i} data-depo-okut-siparis={s.siparisNo} style={{ fontSize: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span className="mono">{s.siparisNo}</span>
                    <span>{s.cari}</span>
                    <span style={{ color: "var(--erp-text-3)" }}>{s.renk}{s.beden ? ` · ${s.beden}` : ""}</span>
                    <b>{sayi(s.kalan)}{" "}{birim}</b>
                    {s.termin && <span style={{ color: "var(--erp-text-3)" }}>{"termin "}{s.termin}</span>}
                  </div>
                ))}
            </div>
          )}
          <div>
            <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 4 }}>Son hareketler</div>
            {sonuc.sonHareketler.length === 0
              ? <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Hareket yok.</div>
              : sonuc.sonHareketler.map((h, i) => (
                <div key={h.id || i} style={{ fontSize: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ color: "var(--erp-text-3)" }}>{String(h.tarih || "").slice(0, 10)}</span>
                  <span className="mono">{h.fisNo || "—"}</span>
                  <span>{h.beden || ""}</span>
                  <b style={{ color: h.miktar < 0 ? "var(--erp-danger)" : undefined }}>{h.miktar > 0 ? "+" : ""}{sayi(h.miktar)}</b>
                  <span style={{ color: "var(--erp-text-3)" }}>{h.aciklama || ""}</span>
                </div>
              ))}
          </div>
        </div>
      )}
      {!kod && <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Ürün, renk, beden ya da asorti etiketini okutun: depodaki durumu, bekleyen siparişler ve son hareketler burada görünür. Bu ekran hiçbir kaydı değiştirmez.</div>}
    </div>
  );
}
