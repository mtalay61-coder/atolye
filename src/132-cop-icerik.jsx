// ÇÖP KUTUSU — OKUNUR İÇERİK (v1.744.114). Kullanıcı (çöp ekranı görüntüsüyle): "burada silinenleri kullanıcının anlayacağı şekilde
// gösterelim". "İçerik" düğmesi kaydın ham JSON'unu basıyordu ("cariId": "cari-mwc2…", "kayitKurlari": {} …): kimlik dizileri, iç alan
// adları ve boş alanlar — kullanıcı hangi müşterinin, hangi tarihli, kaç kalemlik siparişi sildiğini okuyamıyordu.
// Şimdi kayıt TÜRÜNE göre özet: anlamlı alanlar Türkçe etiketle (müşteri ADI, tarih gün.ay.yıl, tutar para birimiyle), kalemler /
// varyantlar / beden dağılımı / proses adımları tablo olarak. Kimlikler ada çevrilir (cari, ürün); bulunamazsa "(silinmiş kayıt)"
// yazılır, kimlik dizisi gösterilmez. Ham içerik KALDIRILMADI: geri yüklenemeyen türlerde (hareketler) değerleri elle girebilmek için
// "Teknik ayrıntı" altında, kapalı.
// SAF: `copIcerikOzeti(k, { stok, cariler })` → { alanlar: [[etiket, değer]], tablolar: [{ baslik, sutunlar, satirlar }] } —
// birim sınaması (test/birim-cop-icerik.js) doğrudan çağırır. Gizli alanlar (şifre, jeton) hiçbir türde gösterilmez.

// GİZLİ ALAN: 077 `GIZLI_ALAN` (çöpe yazarken atılan alanlar: şifre, parola, hash, token, apiKey, smtp…) TEMEL alınır, üstüne
// jeton / …anahtar eklenir. Tanımlardan düşen kayıtlar zaten temizlenmiş gelir; ama kayıt sahibi alanı başka yoldan (eski sürüm,
// sunucu arşivi, ileride eklenen tür) taşıyabilir — gösterimde İKİNCİ kez maskelenir: hem özette hem "Teknik ayrıntı"da.
const COP_GIZLI_ALAN = new RegExp(`${GIZLI_ALAN.source}|jeton|anahtar$`, "i");
// SAF: "Teknik ayrıntı" metni. Gizli alanın DEĞERİ "•••" olur (alan adı kalır: kullanıcı orada bir değer olduğunu görür ama okuyamaz),
// her derinlikte (dizi içindeki nesneler dahil). birim-cop-icerik.js doğrudan sınar.
function copHamMetin(veri) {
  return JSON.stringify(veri == null ? null : veri, (key, val) => (key && COP_GIZLI_ALAN.test(key) ? "•••" : val), 2);
}

function copSayi(x, hane = 2) {
  const n = Number(x);
  if (!isFinite(n)) return "";
  return n.toLocaleString("tr-TR", { maximumFractionDigits: hane });
}
function copPara(tutar, pb) {
  if (tutar == null || tutar === "") return "";
  const n = Number(tutar);
  if (!isFinite(n)) return String(tutar);
  const simge = { TRY: "₺", TL: "₺", "₺": "₺", USD: "$", "$": "$", EUR: "€", "€": "€" }[String(pb || "TRY").trim()] || String(pb || "");
  return `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${simge}`.trim();
}
function copTarih(x, saatli) { return x ? tarihYaz(x, saatli) : ""; }
function copEvetHayir(x) { return x ? "Evet" : "Hayır"; }

// Kimlikten ad. Sıra: (1) cari bugün duruyorsa GÜNCEL ünvan (sonradan ad değiştiyse yeni adı); (2) duruyor değilse kaydın kendi
// içinde sakladığı ad (`cariAd` — cari hareketi / çek hareketi yazıyor; `ustKayit.ad` — hareketin sahibi cari) KORUNUR;
// (3) ikisi de yoksa "(silinmiş cari)". Kimlik dizisi ("cari-mwc2…") hiçbir durumda gösterilmez.
function copCariAdi(id, cariler, yedekAd) {
  const c = id ? (cariler || []).find((x) => x && x.id === id) : null;
  if (c) return c.unvan || c.ad || yedekAd || "(adsız cari)";
  if (yedekAd) return String(yedekAd);
  return id ? "(silinmiş cari)" : "";
}
// Kaydın sahibi cari (çöp kaydının `ustKayit`'i) bu kimlikse adı yedek olarak verilir.
function copUstCariAdi(k, id) {
  const u = k && k.ustKayit;
  return u && u.tur === "cari" && (!id || u.id === id) ? u.ad : "";
}
function copUrunAdi(id, ad, stok) {
  if (ad) return ad;
  if (!id) return "";
  const u = (stok || []).find((x) => x && x.id === id);
  return u ? u.ad : "(silinmiş ürün)";
}

// Genel alan dökümü: bilinmeyen türlerde ve tanım kayıtlarında. Kimlik / iç alanlar ve boşlar atlanır; iç içe nesne yazılmaz (tabloya
// çevrilemiyorsa "N öğe" olarak sayılır).
const COP_GENEL_ETIKET = {
  ad: "Ad", kod: "Kod", unvan: "Ünvan", tip: "Tip", tur: "Tür", rol: "Rol", kullaniciAdi: "Kullanıcı adı", aciklama: "Açıklama",
  not: "Not", baslik: "Başlık", metin: "Metin", durum: "Durum", tarih: "Tarih", termin: "Termin", sira: "Sıra", renk: "Renk",
  beden: "Beden", miktar: "Miktar", birim: "Birim", tutar: "Tutar", paraBirimi: "Para birimi", telefon: "Telefon", adres: "Adres",
  barkodKodu: "Barkod kodu", oran: "Oran", fiyat: "Fiyat", aktif: "Aktif", pasif: "Pasif", proses: "Proses", cariAd: "Cari",
};
const COP_IC_ALAN = /^(id|.*Id|.*Idleri|olusturma|olusturuldu|guncelleme|surum|ek|sira|varyantId|renkKimlik|kimlik|.*Kimligi)$/;
function copGenelAlanlar(o) {
  if (o == null) return [];
  if (typeof o !== "object") return [["Değer", String(o)]];
  const satirlar = [];
  Object.keys(o).forEach((k) => {
    if (COP_GIZLI_ALAN.test(k) || COP_IC_ALAN.test(k)) return;
    const v = o[k];
    if (v == null || v === "" || (Array.isArray(v) && v.length === 0)) return;
    if (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0) return;
    const etiket = COP_GENEL_ETIKET[k] || k.replace(/([a-zçğıöşü])([A-ZÇĞİÖŞÜ])/g, "$1 $2").replace(/^./, (h) => h.toLocaleUpperCase("tr-TR"));
    let deger;
    if (typeof v === "boolean") deger = copEvetHayir(v);
    else if (Array.isArray(v)) deger = `${v.length} öğe`;
    else if (typeof v === "object") deger = `${Object.keys(v).length} alan`;
    else if (/tarih|termin|zaman/i.test(k)) deger = copTarih(v, /zaman/i.test(k));
    else deger = String(v);
    satirlar.push([etiket, deger]);
  });
  return satirlar;
}

function copIcerikOzeti(k, baglam = {}) {
  const { stok, cariler } = baglam;
  const v = (k && k.veri) || {};
  const alanlar = [];
  const tablolar = [];
  const ekle = (etiket, deger) => { if (deger !== "" && deger != null) alanlar.push([etiket, String(deger)]); };

  switch (k && k.tur) {
    case "siparis": {
      ekle("Sipariş no", v.siparisNo);
      ekle("Tip", v.tip);
      ekle(v.tip === "Alış" ? "Tedarikçi" : "Müşteri", copCariAdi(v.cariId, cariler, v.cariAd || v.cariUnvan || copUstCariAdi(k, v.cariId)));
      ekle("Sipariş tarihi", copTarih(v.tarih));
      ekle("Teslim tarihi", copTarih(v.teslimTarihi));
      ekle("Durum", v.durum);
      ekle("Para birimi", v.paraBirimi);
      ekle("Müşteri kodu", v.musteriKodu);
      ekle("Not", v.not);
      const kalemler = v.kalemler || [];
      let toplamAdet = 0; let toplamTutar = 0; const pbler = new Set();
      const satirlar = kalemler.map((x) => {
        const m = Number(x.miktar) || 0; const f = Number(x.birimFiyat) || 0;
        toplamAdet += m; toplamTutar += m * f; pbler.add(x.paraBirimi || v.paraBirimi || "TRY");
        return [copUrunAdi(x.urunId, x.urunAd, stok), olcuGoster(x.renk), olcuGoster(x.beden), copSayi(m),
          copSayi(x.karsilanan || 0), f ? copPara(f, x.paraBirimi || v.paraBirimi) : "", f ? copPara(m * f, x.paraBirimi || v.paraBirimi) : ""];
      });
      ekle("Kalem", `${kalemler.length} kalem · ${copSayi(toplamAdet)} adet`);
      if (toplamTutar > 0 && pbler.size === 1) ekle("Toplam tutar", copPara(toplamTutar, [...pbler][0]));
      if (satirlar.length) tablolar.push({ baslik: "Kalemler", sutunlar: ["Ürün", "Renk", "Beden", "Miktar", "Teslim", "Birim fiyat", "Tutar"], satirlar });
      break;
    }
    case "teklif": {
      ekle("Teklif no", v.teklifNo);
      ekle("Müşteri", copCariAdi(v.cariId, cariler, v.cariAd || v.cariUnvan || copUstCariAdi(k, v.cariId)));
      ekle("Tarih", copTarih(v.tarih));
      ekle("Geçerlilik", copTarih(v.gecerlilikTarihi || v.gecerlilik));
      ekle("Durum", v.durum);
      ekle("Not", v.not);
      const satirlar = (v.kalemler || []).map((x) => [copUrunAdi(x.urunId, x.urunAd, stok), olcuGoster(x.renk), olcuGoster(x.beden),
        copSayi(x.miktar), x.birimFiyat ? copPara(x.birimFiyat, x.paraBirimi || v.paraBirimi) : ""]);
      if (satirlar.length) tablolar.push({ baslik: "Kalemler", sutunlar: ["Ürün", "Renk", "Beden", "Miktar", "Birim fiyat"], satirlar });
      break;
    }
    case "urun": {
      ekle("Ürün adı", v.ad);
      ekle("Kategori", v.kategori);
      ekle("Malzeme tipi", v.malzemeTipi);
      ekle("Birim", v.birim);
      ekle("Stok no", v.stokNo);
      if (v.alisFiyati) ekle("Alış fiyatı", copPara(v.alisFiyati, v.alisParaBirimi));
      if (v.satisFiyati) ekle("Satış fiyatı", copPara(v.satisFiyati, v.satisParaBirimi));
      if ((v.recete || []).length) ekle("Reçete", `${v.recete.length} satır`);
      if ((v.hareketler || []).length) ekle("Stok hareketi", `${v.hareketler.length} hareket`);
      ekle("Pasif", v.pasif ? "Evet" : "");
      const satirlar = (v.variants || []).map((x) => [olcuGoster(x.renk) || "—", olcuGoster(x.beden) || "—", copSayi(x.miktar || 0)]);
      if (satirlar.length) tablolar.push({ baslik: "Varyantlar (silindiği andaki stok)", sutunlar: ["Renk", "Beden", "Miktar"], satirlar });
      break;
    }
    case "cari": {
      ekle("Ünvan", v.unvan);
      ekle("Tip", v.tip);
      ekle("Kod", v.kod);
      ekle("Telefon", v.telefon);
      ekle("Vergi no", v.vergiNo);
      ekle("Adres", v.adres);
      ekle("Para birimi", v.paraBirimi);
      if ((v.hareketler || []).length) ekle("Hareket", `${v.hareketler.length} hareket`);
      break;
    }
    case "uretim": {
      ekle("Üretim no", v.siparisNo);
      ekle("Model", v.model || copUrunAdi(v.urunId, v.urunAd, stok));
      ekle("Renk", olcuGoster(v.renk));
      ekle("Adet", copSayi(v.adet || (v.bedenMiktarlari || []).reduce((t, b) => t + (Number(b.miktar) || 0), 0)));
      ekle("Aşama", v.asama);
      ekle("Termin", copTarih(v.termin));
      ekle("Açılış", copTarih(v.olusturuldu, true));
      ekle("Not", v.not);
      const bm = (v.bedenMiktarlari || []).filter((b) => b && Number(b.miktar) > 0);
      if (bm.length) tablolar.push({ baslik: "Beden dağılımı", sutunlar: ["Beden", "Adet"], satirlar: bm.map((b) => [olcuGoster(b.beden) || "—", copSayi(b.miktar)]) });
      const adimlar = (v.prosesIlerleme || []).map((p) => {
        const at = p.atamalar || [];
        const teslim = at.filter((a) => a.tamamlandiMi).reduce((t, a) => t + (Number(a.miktar) || 0), 0);
        const personel = [...new Set(at.map((a) => copCariAdi(a.personelId, cariler, a.personelAd)).filter(Boolean))].join(", ");
        return [p.proses, p.tamamlandiMi ? "Tamamlandı" : at.some((a) => a.verildiMi) ? "Devam ediyor" : "Bekliyor", copSayi(teslim), personel];
      });
      if (adimlar.length) tablolar.push({ baslik: "Proses adımları", sutunlar: ["Proses", "Durum", "Teslim alınan", "Personel"], satirlar: adimlar });
      break;
    }
    case "stokHareketi": {
      const u = (stok || []).find((x) => x && x.id === v.urunId);
      // Ürün silinmişse: hareketin kendi `urunAd`'ı, yoksa çöp kaydının sahibi (`ustKayit.ad`), en son başlığın ürün kısmı.
      const ustUrun = k.ustKayit && k.ustKayit.tur === "urun" ? k.ustKayit.ad : "";
      ekle("Ürün", u ? u.ad : (v.urunAd || ustUrun || (k.baslik || "").split(" · ")[0] || (v.urunId ? "(silinmiş ürün)" : "")));
      ekle("Renk", olcuGoster(v.renk));
      ekle("Beden", olcuGoster(v.beden));
      ekle("Miktar", v.miktar != null ? `${Number(v.miktar) > 0 ? "+" : ""}${copSayi(v.miktar)} (${Number(v.miktar) > 0 ? "giriş" : "çıkış"})` : "");
      ekle("Kaynak", v.kaynak);
      ekle("Tarih", copTarih(v.tarih, true));
      ekle("Fiş no", v.fisNo);
      ekle("Sipariş no", v.siparisNo);
      ekle("Cari", copCariAdi(v.cariId, cariler, v.cariAd || copUstCariAdi(k, v.cariId)));
      ekle("Açıklama", v.aciklama);
      break;
    }
    case "cariHareketi": {
      // Başlık = silindiği andaki ünvan (100: `copaAt("cariHareketi", c.unvan, …)`); sahibi cari hâlâ duruyorsa güncel adı.
      ekle("Cari", copCariAdi(k.ustKayit && k.ustKayit.tur === "cari" ? k.ustKayit.id : v.cariId, cariler, copUstCariAdi(k) || v.cariAd || k.baslik));
      ekle("Tarih", copTarih(v.tarih));
      ekle("Tutar", copPara(v.tutar, v.paraBirimi));
      ekle("Yön", v.yon === "borc" ? "Borç" : v.yon === "alacak" ? "Alacak" : v.yon);
      ekle("Ödeme şekli", v.odemeSekli);
      ekle("Vade", copTarih(v.vade));
      ekle("Fiş no", v.fisNo);
      ekle("Sipariş no", v.siparisNo);
      ekle("Ürün", v.urunAd);
      ekle("Renk", olcuGoster(v.renk));
      ekle("Defter", v.defter && v.defter !== "Genel" ? v.defter : "");
      ekle("Açıklama", v.aciklama);
      break;
    }
    case "cek": {
      ekle("Çek no", v.cekNo);
      ekle("Banka", v.banka);
      ekle("Tutar", copPara(v.tutar, v.paraBirimi));
      ekle("Vade", copTarih(v.vade));
      ekle("Durum", v.durum);
      ekle("Keşideci", v.kesideci);
      ekle("Cari", copCariAdi(v.cariId, cariler, v.cariAd || copUstCariAdi(k, v.cariId)));
      ekle("Açıklama", v.aciklama || v.not);
      break;
    }
    case "koli": {
      ekle("Koli kodu", v.kod);
      ekle("Durum", v.durum);
      ekle("Sipariş no", v.siparisNo);
      ekle("Oluşturulma", copTarih(v.olusturuldu || v.tarih, true));
      const satirlar = (v.kalemler || v.icerik || []).map((x) => [copUrunAdi(x.urunId, x.urunAd, stok), olcuGoster(x.renk), olcuGoster(x.beden), copSayi(x.miktar || x.adet)]);
      if (satirlar.length) tablolar.push({ baslik: "Koli içeriği", sutunlar: ["Ürün", "Renk", "Beden", "Adet"], satirlar });
      break;
    }
    case "gorev": {
      ekle("Görev", v.baslik || v.metin);
      if (v.baslik && v.metin) ekle("Ayrıntı", v.metin);
      ekle("Atanan", v.atananAd);
      ekle("Durum", v.durum);
      ekle("Termin", copTarih(v.termin));
      ekle("Oluşturan", v.olusturanAd);
      break;
    }
    case "model": {
      ekle("Model kodu", v.kod);
      ekle("Model adı", v.ad);
      ekle("Aşama", v.asama);
      ekle("Sezon", v.sezon);
      ekle("Modelci", v.modelci);
      ekle("Beden serisi", v.bedenSerisi);
      if ((v.recete || []).length) ekle("Reçete", `${v.recete.length} satır`);
      if ((v.numuneler || []).length) ekle("Numune turu", `${v.numuneler.length} tur`);
      break;
    }
    case "tanim": {
      ekle("Bölüm", TANIM_ALAN_ADLARI[v.alan] || v.alan);
      copGenelAlanlar(v.kayit).forEach(([e, d]) => ekle(e, d));
      break;
    }
    default:
      copGenelAlanlar(v).forEach(([e, d]) => ekle(e, d));
  }
  return { alanlar, tablolar };
}

function CopIcerikGorunumu({ kayit, stok, cariler, teknikGoster }) {
  const [teknikAcik, setTeknikAcik] = useState(false);
  const { alanlar, tablolar } = copIcerikOzeti(kayit, { stok, cariler });
  const hucre = { padding: "4px 8px", borderBottom: "1px solid var(--erp-line-soft)", textAlign: "left", fontSize: 12, verticalAlign: "top" };
  return (
    <div data-cop-icerik="1" style={{ display: "grid", gap: 10 }}>
      {alanlar.length === 0 && tablolar.length === 0 && (
        <div style={{ fontSize: 12, color: "var(--erp-text-3)" }}>Bu kayıtta gösterilecek bilgi yok.</div>
      )}
      {alanlar.length > 0 && (
        <div data-cop-alanlar="1" style={{ display: "grid", gridTemplateColumns: "minmax(110px, max-content) 1fr", gap: "4px 14px", fontSize: 12 }}>
          {alanlar.map(([e, d], i) => (
            <React.Fragment key={i}>
              <div style={{ color: "var(--erp-text-3)" }}>{e}</div>
              <div style={{ color: "var(--erp-text)", fontWeight: 600, overflowWrap: "anywhere" }}>{d}</div>
            </React.Fragment>
          ))}
        </div>
      )}
      {tablolar.map((t, ti) => (
        <div key={ti} data-cop-tablo={t.baslik}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)", marginBottom: 4 }}>{t.baslik}</div>
          <div style={{ overflowX: "auto", maxHeight: 280, overflowY: "auto", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-sm, 6px)", background: "#fff" }}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr>{t.sutunlar.map((s) => <th key={s} style={{ ...hucre, fontWeight: 700, color: "var(--erp-text-2)", background: "var(--erp-panel)", position: "sticky", top: 0 }}>{s}</th>)}</tr></thead>
              <tbody>{t.satirlar.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci} style={hucre}>{c || ""}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </div>
      ))}
      {teknikGoster && (
        <div>
          <button type="button" className="btn-ghost" data-cop-teknik="1" style={{ padding: "3px 8px", fontSize: 10 }} onClick={() => setTeknikAcik(!teknikAcik)}>
            {teknikAcik ? <ChevronUp size={11} /> : <ChevronDown size={11} />} Teknik ayrıntı (ham kayıt)
          </button>
          {teknikAcik && (
            <pre className="mono" style={{ margin: "6px 0 0", fontSize: 10, color: "var(--erp-text)", whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 260, overflowY: "auto" }}>
              {copHamMetin(kayit.veri)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
