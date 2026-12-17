// ÜRETİM (ANA) ETİKETİ — 6 cm × 4 cm.
//
// İşin BAŞINDA basılan etiket bu: bölünme olmadığı sürece bütün prosesler boyunca aynı kod
// kullanılıyor, yani bu tek etiket işin sonuna kadar yetiyor. Bölünme olursa parçalar kendi
// etiketlerini alıyor (aşağıdaki `parcaEtiketiYazdir`).
function uretimEtiketiYazdir(uretim, stok) {
  const urun = (stok || []).find((x) => x.id === uretim.urunId);
  const bedenler = ((uretim.bedenMiktarlari || []).length
    ? uretim.bedenMiktarlari
    : [{ beden: uretim.beden || "", miktar: uretim.adet || 0 }])
    .filter((b) => (b.miktar || 0) > 0)
    .map((b) => `${olcuMiktarMetni(b.beden, b.miktar, ": ")}`).join("   ");
  const adet = ((uretim.bedenMiktarlari || []).length
    ? uretim.bedenMiktarlari.reduce((t, b) => t + (b.miktar || 0), 0)
    : uretim.adet || 0);
  const kod = uretim.takipKodu || uretim.siparisNo;
  etiketYazdir([`
    <div style="font-size:12px;font-weight:700;line-height:1.2">${(urun && urun.ad) || uretim.model || ""}</div>
    <div style="font-size:11px">${uretim.renk || ""}</div>
    ${barkodSvg(kod, { birim: 2, yukseklik: 28 })}
    <div style="font-size:10px;line-height:1.3">${bedenler}</div>
    <div style="font-size:11px;font-weight:700">${adet} çift</div>
  `], { genislikMM: 60, yukseklikMM: 40 });
}

// PARÇA ETİKETİ — 6 cm × 4 cm, kutu etiketiyle aynı boy.
//
// Bölünmüş bir iş kendi koduyla ("1000-2") yoluna devam ediyor; kalfanın elindeki bohçaya
// yapıştırılan etiket bu. Barkod yalnızca kodu taşır — hangi üretim, hangi proses ve hangi
// bedenler olduğu gözle okunacak şekilde ayrıca basılıyor, çünkü okuyucu bozulduğunda ya da
// etiket başka bohçaya karıştığında tek dayanak yazı oluyor.
function parcaEtiketiYazdir(uretim, adim, atama, stok) {
  const urun = (stok || []).find((x) => x.id === uretim.urunId);
  const bedenler = Object.entries(atama.bedenMiktarlari || {})
    .map(([b, m]) => `${b}: ${m}`).join("   ");
  const adet = bedenMiktarlariToplami(atama.bedenMiktarlari);
  etiketYazdir([`
    <div style="font-size:12px;font-weight:700;line-height:1.2">${(urun && urun.ad) || uretim.model || ""}</div>
    <div style="font-size:11px">${uretim.renk || ""} · ${adim.proses}</div>
    ${barkodSvg(atama.barkod, { birim: 2, yukseklik: 26 })}
    <div style="font-size:10px;line-height:1.3">${bedenler}</div>
    <div style="font-size:11px;font-weight:700">${adet} çift</div>
  `], { genislikMM: 60, yukseklikMM: 40 });
}

// İŞ EMRİ HTML'İ — SAF (v1.532.0). Önce kartın içindeki `isEmriYazdir` idi; toplu planlamada (20 renk → 20 üretim)
// hepsinin iş emrini TEK belgede basmak / PDF / WhatsApp için karttan bağımsız gerekiyordu. Kart da bunu çağırıyor —
// tek iş emri ile toplu iş emri aynı koddan çıkıyor.
function isEmriHTML(o, { stok, siparisler, cariler }) {
  const urun = uretimUrunu(o, stok);
  const urunGorseli = urun ? ((urun.renkResimleri || {})[o.renk] || urun.kapakResmi) : null;
  const bagliSatisSiparisi = (siparisler || []).find((s) =>
    s.tip === "Satış" && s.kalemler.some((k) => k.planlama && k.planlama.tip === "Üretim" && k.planlama.referansNo === o.siparisNo)
  );
  const siparisNotlari = uretimSiparisNotlari(o, siparisler);
  const prosesNotu = (proses) => siparisNotlari.filter((n) => n.proses === proses);
  const bilinenProsesler = new Set((o.prosesIlerleme || []).map((p) => p.proses));
  const genelNotlar = siparisNotlari.filter((n) => !n.proses || !bilinenProsesler.has(n.proses));
  const isEmriHammaddeMatrisi = (prosesAdi, mamulBedenleri) => isEmriHammaddeMatrisiHesapla(o, stok, prosesAdi, mamulBedenleri);
  const kod = o.takipKodu || o.siparisNo;
  const bedenler = ((o.bedenMiktarlari || []).length
    ? o.bedenMiktarlari
    : [{ beden: o.beden || "", miktar: o.adet || 0 }]).filter((b) => (b.miktar || 0) > 0);
  const toplamAdet = bedenler.reduce((t, b) => t + (b.miktar || 0), 0);
  const musteri = bagliSatisSiparisi
    ? (cariler || []).find((c) => c.id === bagliSatisSiparisi.cariId)
    : null;

  const bedenSatiri = bedenler.map((b) => `${olcuGoster(b.beden) ? `<b>${olcuGoster(b.beden)}</b>: ` : ""}${b.miktar}`).join(" &nbsp; ");

  // PROSES BAZLI HAMMADDE — MATRİS.
  //
  // Önce her hammadde × beden ayrı satırdı; 5 bedenli bir modelde tek hammadde 5 satır
  // kaplıyordu ve tablo A4'e sığmıyordu. Artık uygulamanın her yerindeki düzen: satır =
  // hammadde, sütun = beden. Aynı bilgi, beşte bir yer.
  const isEmriBedenleri = bedenler.map((b) => b.beden);
  const prosesBloklari = (o.prosesIlerleme || []).map((p, i) => {
    const satirlar = isEmriHammaddeMatrisi(p.proses, isEmriBedenleri);
    // RENK BAŞLIĞI (v1.495.0 — "üretim ve planlamada da başlık görünsün"): malzemenin başlığı
    // (Kalınlık, Baskı…). Ortaksa sütunda o; karışıksa sütunda hepsi, başlık değiştiği yerde ara satır.
    const kBaslik = (k) => renkBasligi((stok || []).find((x) => x.ad === k.ad));
    const ortakB = ortakRenkBasligi(satirlar.map((k) => (stok || []).find((x) => x.ad === k.ad) || {}));
    const sutunB = ortakB || Array.from(new Set(satirlar.map(kBaslik))).join(" / ");
    const govde = satirlar.length === 0
      ? `<tr><td colspan="${isEmriBedenleri.length + 3}" style="color:#555">Bu proseste hammadde çıkışı yok</td></tr>`
      : satirlar.map((k, ki) => `${!ortakB && (ki === 0 || kBaslik(satirlar[ki - 1]) !== kBaslik(k))
          ? `<tr><td colspan="${isEmriBedenleri.length + 3}" style="font-size:9px;font-weight:700;letter-spacing:.04em;padding-top:1mm">${htmlKacis(kBaslik(k).toLocaleUpperCase("tr-TR"))}</td></tr>` : ""}<tr>
          <td style="text-align:left">${k.ad}${k.tekBeden ? ` <span style="color:#555">(${k.tekBeden})</span>` : ""}</td>
          <td style="text-align:left">${k.renk || "—"}</td>
          ${isEmriBedenleri.map((bd) => {
            if (!k.adetler[bd]) return `<td style="text-align:center">·</td>`;
            // Beden-beden eşleşmesinde hammaddenin bedeni miktarın YANINDA: aynı satırda ikisi de görünür.
            // PARANTEZ ŞART. Parantezsiz "20 41" iki ayrı sayı gibi okunuyordu; "20 (41)" ise
            // "20 adet, 41 numara" diye tek bakışta anlaşılıyor.
            const hb = k.bedenDegisken && k.hbedenler[bd] ? ` <span style="color:#555;font-size:9px">(${k.hbedenler[bd]})</span>` : "";
            return `<td style="text-align:center">${k.adetler[bd]}${hb}</td>`;
          }).join("")}
          <td style="text-align:right;border-left:0.2mm solid #999"><b>${k.toplam}</b> ${k.birim || ""}</td>
        </tr>`).join("");
    return `
      <div style="margin-top:3mm;page-break-inside:avoid">
        <div style="font-size:12px;font-weight:700;border-bottom:0.4mm solid #000;padding-bottom:1mm">
          ${i + 1}. ${p.proses}${p.tamamlandiMi ? " · tamamlandı" : ""}
        </div>
        ${prosesNotu(p.proses).map((n) => `<div style="margin-top:1mm;padding:1mm 2mm;border:0.3mm solid #000;font-size:12px;font-weight:700">NOT: ${htmlKacis(n.metin)}</div>`).join("")}
        <table style="width:100%;border-collapse:collapse;font-size:11px;margin-top:1mm">
          <thead><tr style="border-bottom:0.2mm solid #999">
            <th style="text-align:left">Hammadde</th><th style="text-align:left">${htmlKacis(sutunB || "Renk")}</th>
            ${isEmriBedenleri.map((bd) => `<th style="text-align:center">${bd}</th>`).join("")}
            <th style="text-align:right;border-left:0.2mm solid #999">Toplam</th>
          </tr></thead>
          <tbody>${govde}</tbody>
        </table>
      </div>`;
  }).join("");

  return `
    <div style="display:flex;gap:4mm;align-items:flex-start;border-bottom:0.6mm solid #000;padding-bottom:3mm">
      ${urunGorseli ? `<img src="${urunGorseli}" style="width:28mm;height:28mm;object-fit:cover;border:0.3mm solid #000" />` : ""}
      <div style="flex:1">
        <div style="font-size:20px;font-weight:700;line-height:1.1">${o.model || (urun && urun.ad) || ""}</div>
        <div style="font-size:15px;font-weight:700">${o.renk || ""}</div>
        <div style="font-size:12px;margin-top:1mm">${bedenSatiri} &nbsp;·&nbsp; <b>${toplamAdet} çift</b></div>
        <div style="font-size:11px;margin-top:1mm">
          ${musteri ? `Müşteri: <b>${musteri.unvan}</b><br/>` : ""}
          ${bagliSatisSiparisi ? `Sipariş: ${bagliSatisSiparisi.siparisNo}` : ""}
          ${o.teslimTarihi ? ` · Teslim: ${o.teslimTarihi}` : ""}
        </div>
      </div>
      <div style="text-align:center">
        ${barkodSvg(kod, { birim: 2, yukseklik: 40 })}
      </div>
    </div>
    ${genelNotlar.length ? `<div style="margin-top:2mm;padding:1.5mm 2mm;border:0.4mm solid #000;font-size:12px"><b>SİPARİŞ NOTU:</b> ${genelNotlar.map((n) => htmlKacis(notEtiketi(n))).join(" · ")}</div>` : ""}
    ${prosesBloklari}`;
}

function isEmriHammaddeMatrisiHesapla(o, stok, prosesAdi, mamulBedenleri) {
  const urunKaydi = uretimUrunu(o, stok);
  if (!urunKaydi || !Array.isArray(urunKaydi.recete)) return [];
  const satirlar = [];
  const yuvarla = (n) => Math.round(n * 1000) / 1000;
  urunKaydi.recete
    .filter((r) => /* "bu renkte kullanılmaz" (v1.744.102, AÇIK-8): tüketim / ihtiyaç yok */ !r.kullanilmaz && !ambalajKutusuzSatirMi(r, o, stok) && r.proses === prosesAdi && receteSatiriMamulRenginde(r, o.urunId, o.renk, o.renkId))
    .forEach((r) => {
      const etkinRenk = ambalajRengiUygula(r, o, stok);
      // ANAHTARDA HAMMADDE BEDENİ YOK.
      //
      // Beden-beden eşleşmesinde (mamul 40 → taban 40, mamul 41 → taban 41) hammaddenin bedeni
      // her satırda değişiyor; anahtara katılınca her beden AYRI SATIR oluyordu ve matris yine
      // aşağı doğru uzuyordu — kullanıcının bildirdiği durum buydu. Artık hammadde tek satır,
      // hammaddenin bedeni HÜCRENİN İÇİNDE yazılıyor: "1 (40)".
      const anahtar = `${r.hammaddeUrunId}|${etkinRenk}`;
      let satir = satirlar.find((x) => x.anahtar === anahtar);
      if (!satir) {
        satir = { anahtar, ad: r.hammaddeAd, renk: etkinRenk, birim: r.birim, adetler: {}, hbedenler: {}, toplam: 0 };
        satirlar.push(satir);
      }
      (mamulBedenleri || []).forEach((bd) => {
        // "Tüm Bedenler" satırı HER bedene uygulanır; beden adı yazılı satır yalnızca kendine.
        if (r.mamulBeden !== "Tüm Bedenler" && r.mamulBeden !== bd) return;
        const bm = (o.bedenMiktarlari || []).find((x) => x.beden === bd);
        const adet = bm ? bm.miktar || 0 : 0;
        if (!adet) return;
        const m = receteTuketimi(r.miktar || 0, adet);   // ortak kural (050, v1.744.128)
        satir.adetler[bd] = yuvarla((satir.adetler[bd] || 0) + m);
        if (r.beden) satir.hbedenler[bd] = r.beden;
        satir.toplam = yuvarla(satir.toplam + m);
      });
    });
  // Hammadde bedeni BÜTÜN hücrelerde aynıysa satır adının yanında bir kez yazılır; değişiyorsa
  // (beden-beden eşleşmesi) her hücrede kendi bedeni görünür. Aynı bilgiyi her hücrede tekrar
  // etmek tabloyu gereksiz kalabalıklaştırırdı.
  satirlar.forEach((satir) => {
    const farkli = Array.from(new Set(Object.values(satir.hbedenler)));
    satir.tekBeden = farkli.length === 1 ? farkli[0] : "";
    satir.bedenDegisken = farkli.length > 1;
  });
  return satirlar;
}

function UretimSiparisKarti({ order: o, onTamEkran, baslangicAcik, acikDisaridan, onAcKapa, tumUretimler, stok, cariler, personelListesi, tanimlarFireSebepleri, tanimlarProsesler, onHurdaTelafi, onGoToCari, onProsesTamamla, onProsesVer, onAtamaPersonelVer, onProsesVerGeriAl, onProsesTeslimGeriAl, onRemove, siparisler, onGoToSiparis, hedefli, onHedefGoruldu, asortiler, onKutuSec }) {
  const [seciliPersonel, setSeciliPersonel] = useState({}); // { [proses]: personelId }
  // GERÇEKTE VERİLEN HAMMADDE — "urunId|renk|beden" -> girilen dize.
  //
  // Kullanıcı (6 Eylül): "Deri bölünmez; ihtiyaç 300 desi ama bir kanat 390 desi var. Kesiciye
  // bunu verip artanı almamız gerekiyor." Reçete beklentisi ile GERÇEKTE VERİLEN farklı olabilir
  // ve artan ancak bu fark bilinirse hesaplanabilir. Boş bırakılan hücre "reçete kadar verdim"
  // demek — en sık durum bu.
  const [verilenGirisleri, setVerilenGirisleri] = useState({});
  // Kart içi sekme: prosesler | hammadde | fire
  const [kartSekme, setKartSekme] = useState("prosesler");
  const [silOnayGoster, setSilOnayGoster] = useState(false);
  const [uretimSagMenu, setUretimSagMenu] = useState(null); // sağ tık menüsü (v1.636.0)
  const [acikDetay, setAcikDetay] = useState(null); // açık olan tamamlanmış prosesin adı
  // GERİ ALMA KİLİDİ VE İŞ VERME İPTAL ONAYI (v1.744.292, I3 atama kaybı — 193/194). Teslim geri alınınca ekran yenileniyor ve aynı
  // satırda, aynı adla ("Geri Al"), çoğu yerleşimde AYNI noktada iş verme geri alma düğmesi beliriyordu; ikinci dokunuş onaysız atamayı
  // siliyordu. Şimdi: (1) iki düğmenin adı ayrı; (2) bir geri alma sürerken ve bittikten sonra kısa bir süre (GERI_AL_SAKIN_MS) kartın
  // bütün geri alma düğmeleri kapalı — değişen ekrana düşen ikinci dokunuş hiçbir şey çalıştırmaz; (3) iş vermeyi iptal etmek önce
  // personel / miktar / malzeme kaydını gösteren onay ister, "Evet" düğmesi de açıldıktan sonra kısa süre kapalı kalır. Kilit App'te de var
  // (100 `geriAlIslemdeRef`: başka pencere / kart aynı emirde ikinci işlemi başlatamaz).
  const GERI_AL_SAKIN_MS = 1200;
  const ONAY_HAZIR_MS = 700;
  const [geriAlIslemde, setGeriAlIslemde] = useState(false);
  const [geriAlSakin, setGeriAlSakin] = useState(false);
  const [isVermeOnay, setIsVermeOnay] = useState(null);   // { proses, atamaId }
  // TESLİMİ GERİ AL ONAYI (v1.744.433, kullanıcı kararı "Kalsın, onaylı olsun"): teslimi geri almak üretim fişinin İPTALİDİR — hammadde
  // stoğa döner, işçilik cariden düşer. Tek dokunuşla olmasın: iş verme iptali gibi satırın altında onay paneli, "Evet" kısa bir
  // beklemeden sonra açılır (yanlış ikinci dokunuş yalnız paneli açar). Yetki aynı kalır (fiş iptal yetkisi yoksa düğme hiç çizilmez).
  const [teslimOnay, setTeslimOnay] = useState(null);     // { proses, atamaId (ara proseste null) }
  const [onayHazir, setOnayHazir] = useState(false);
  const geriAlKilitRef = React.useRef(false);
  const onayAcik = isVermeOnay || teslimOnay;
  useEffect(() => {
    if (!onayAcik) { setOnayHazir(false); return undefined; }
    setOnayHazir(false);
    const z = setTimeout(() => setOnayHazir(true), ONAY_HAZIR_MS);
    return () => clearTimeout(z);
  }, [onayAcik]);
  const geriAlKapali = geriAlIslemde || geriAlSakin;
  // Kilit ref'te de tutulur: aynı olay döngüsündeki iki tık (durum henüz çizilmeden) ikinci işlemi başlatamasın.
  const geriAlCalistir = (is) => {
    if (geriAlKilitRef.current) return;
    geriAlKilitRef.current = true;
    setGeriAlIslemde(true);
    Promise.resolve().then(is).catch(() => {}).finally(() => {
      setGeriAlIslemde(false);
      setGeriAlSakin(true);
      setTimeout(() => { geriAlKilitRef.current = false; setGeriAlSakin(false); }, GERI_AL_SAKIN_MS);
    });
  };
  const teslimOnayAc = (proses, atamaId) => {
    if (geriAlKilitRef.current || geriAlKapali) return;
    setIsVermeOnay(null);
    setTeslimOnay({ proses, atamaId: atamaId || null });
  };
  const teslimOnayPaneli = (proses, atamaId, ozet) => {
    if (!teslimOnay || teslimOnay.proses !== proses || teslimOnay.atamaId !== (atamaId || null)) return null;
    return (
      <div data-teslim-geri-al-onay={atamaId || proses} onClick={(e) => e.stopPropagation()}
        style={{ flexBasis: "100%", marginTop: 6, padding: 10, background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", display: "grid", gap: 4, fontSize: 12, fontWeight: 400, color: "var(--erp-text)" }}>
        <div style={{ fontWeight: 700, color: "var(--erp-warn)" }}>Teslimi geri almak istediğinize emin misiniz?</div>
        <div><b>Proses:</b> {proses}{ozet ? ` · ${ozet}` : ""}</div>
        <div>Bu teslimin üretim fişi iptal edilir: düşülen hammadde stoğa döner, işçilik cariden düşer. İptal edilen fiş kayıtta kalır.</div>
        <div style={{ color: "var(--erp-text-2)" }}>Teslim geri alınır. Üretimi silmek için kalan tüm teslimlerin geri alınması ve açık işlerin iptal edilmesi gerekir.</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
          <button type="button" className="btn-ghost" data-teslim-geri-al-vazgec={atamaId || proses} style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => setTeslimOnay(null)}>
            Vazgeç
          </button>
          <button type="button" className="btn-primary" data-teslim-geri-al-evet={atamaId || proses} style={{ padding: "6px 12px", fontSize: 12 }}
            disabled={!onayHazir || geriAlKapali}
            onClick={() => { const h = teslimOnay; setTeslimOnay(null); geriAlCalistir(() => onProsesTeslimGeriAl(o.id, h.proses, h.atamaId)); }}>
            Evet, teslimi geri al
          </button>
        </div>
      </div>
    );
  };
  const [vurgulu, setVurgulu] = useState(false);
  // Tam ekran pencerede kart HER ZAMAN açık başlar: pencereyi açıp bir de kartı açmak
  // gereksiz bir tıklama olurdu.
  // AÇIK/KAPALI DURUM DIŞARIDAN YÖNETİLEBİLİR.
  //
  // Kullanıcı: "Üretimde fiş açtığımızda, diğer fişe tıklayınca bir önceki detay kapansın."
  // Her kart kendi durumunu tutarken hepsi birden açık kalabiliyordu; uzun kartlarda listede
  // gezinmek imkânsız hale geliyordu. Liste artık tek bir "açık kart" tutuyor (akordeon) ve
  // kart o durumu dışarıdan alıyor.
  //
  // İç state KORUNUYOR: kart tam ekran pencerede ya da tek başına da kullanılıyor; orada
  // dışarıdan yöneten bir liste yok.
  const [icAcik, setIcAcik] = useState(!!hedefli || !!baslangicAcik);
  const disKontrolVar = typeof onAcKapa === "function";
  const acik = disKontrolVar ? !!acikDisaridan : icAcik;
  const setAcik = (yeni) => {
    const deger = typeof yeni === "function" ? yeni(acik) : yeni;
    if (disKontrolVar) onAcKapa(deger);
    else setIcAcik(deger);
  };
  const kartRef = React.useRef(null);
  const prosesIlerleme = o.prosesIlerleme || [];
  const tamamlandi = prosesIlerleme.length > 0 && prosesIlerleme.every((p) => p.tamamlandiMi);
  // GÜNCEL AŞAMA prosesIlerleme'den TÜRETİLİR (v1.709.4 — kullanıcı: "iş kesime verilmedi ama Kampre'de görünüyor").
  // Saklı `o.asama` teslimde "son teslim edilen", geri almada "geri alınan adım" oluyordu — ikisi de "şu an nerede"
  // değil. Liste süzgeci (300 mevcutAsama) zaten türetiyordu; etiket de aynı kural: ilk tamamlanmamış adım.
  const guncelAsama = ((o.prosesIlerleme || []).find((p) => !p.tamamlandiMi) || {}).proses || o.asama;
  const renkKartCizgi = tamamlandi ? "var(--erp-primary)" : ASAMA_RENK[guncelAsama] || ASAMA_RENK[o.asama] || "var(--erp-text-3)";
  const urun = uretimUrunu(o, stok);
  const urunGorseli = urun ? ((urun.renkResimleri || {})[o.renk] || urun.kapakResmi) : null;

  useEffect(() => {
    if (hedefli && kartRef.current) {
      setAcik(true);
      kartRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      setVurgulu(true);
      const t = setTimeout(() => setVurgulu(false), 2200);
      if (onHedefGoruldu) onHedefGoruldu();
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hedefli]);

  // Bir prosesin fişine (siparisNo-prosesAdi) bağlı hammadde tüketimlerini tüm stok ürünlerinden toplar.
  // ÖNEMLİ: fişNo, o proseste birden fazla atama varsa "-1", "-2" gibi bir SIRA EKİ taşıyabilir (bkz.
  // uretimProsesAtamaTeslimAl) — bu ekin TAM olarak neyi olduğunu burada yeniden hesaplamaya kalkışmak
  // KIRILGANDIR (atama sayısı zamanla değişebilir, o anki hesaplamayla şimdiki hesaplama uyuşmayabilir).
  // Bunun yerine SAĞLAM iki kriterle eşleştirilir: (1) hareketin `uretimId` alanı bu üretimin id'sine
  // eşit olmalı (kesin, formülden bağımsız bir bağ), (2) fişNo bu prosesin ÖN EKİYLE (eşit ya da "-N"
  // ile devam eden) başlamalı — böylece tek atamalı ("Kesim") ve çok atamalı ("Kesim-1", "Kesim-2")
  // durumların HEPSİ doğru yakalanır.
  // Hangi atama için teslim alma formu açık.

  // Tamirde yeniden çıkabilecek hammaddeler: bu mamulün reçetesindeki hammaddeler.
  // Tümünü değil, gerçekten kullanılanları listelemek seçimi anlamlı kılar.
  const hammaddeSecenekleri = (() => {
    const urun = uretimUrunu(o, stok);
    if (!urun || !Array.isArray(urun.recete)) return [];
    const gorulen = new Map();
    urun.recete
      .filter((r) => receteSatiriMamulRenginde(r, o.urunId, o.renk, o.renkId))
      .forEach((r) => { if (!gorulen.has(r.hammaddeUrunId)) gorulen.set(r.hammaddeUrunId, { id: r.hammaddeUrunId, ad: r.hammaddeAd }); });
    return Array.from(gorulen.values());
  })();

  // Bir ATAMANIN belirli bir proseste tüketeceği hammaddeler ve beklenen miktarları.
  // Teslim alırken "ne kadar artı" sorulabilmesi için önce "ne kadar verildi" bilinmeli;
  // beklenen miktar gösterilmezse kullanıcı artanı neye göre değerlendireceğini bilemez.
  //
  // Hesap, üretim tüketimindeki mantığın AYNISI: reçete satırları × atamanın gerçek beden
  // dağılımı, kutu tercihi uygulanmış renkle. Farklı hesaplamak, "beklenen" ile "çıkan"ın
  // birbirini tutmamasına yol açardı.
  function atamaHammaddeleri(atama, prosesAdi) {
    const urun = uretimUrunu(o, stok);
    if (!urun || !Array.isArray(urun.recete)) return [];
    // Beden miktarları hesaba girmeden SAYIYA çevrilir (050 `bedenMiktarlariSayi`, H1): ekrandan metin gelebilir.
    const bedenSayilari = bedenMiktarlariSayi(atama.bedenMiktarlari);
    const toplamAdet = bedenMiktarlariToplami(bedenSayilari);
    const index = {};
    const liste = [];
    urun.recete
      .filter((r) => /* "bu renkte kullanılmaz" (v1.744.102, AÇIK-8): tüketim / ihtiyaç yok */ !r.kullanilmaz && !ambalajKutusuzSatirMi(r, o, stok) && receteSatiriMamulRenginde(r, o.urunId, o.renk, o.renkId) && (r.proses || "") === prosesAdi)
      // Kutu emirde seçilmemişse iş verme listesine girmez (v1.744.108): varsayılan renk "verilen" olarak yazılıp seçim sanılmasın.
      .filter((r) => !isVermedeKutuAtlanirMi(r, o, stok))
      .forEach((r) => {
        const adet = r.mamulBeden === "Tüm Bedenler"
          ? toplamAdet
          : (bedenSayilari[receteSatiriBedenAdi(r, o.urunId, Object.keys(bedenSayilari), o.olcuIdleri)] || 0);
        if (!adet) return;
        const etkinRenk = ambalajRengiUygula(r, o, stok);
        const anahtar = `${r.hammaddeUrunId}|${etkinRenk}|${r.beden}`;
        if (!(anahtar in index)) {
          index[anahtar] = liste.length;
          liste.push({
            urunId: r.hammaddeUrunId, ad: r.hammaddeAd, renk: etkinRenk, beden: r.beden,
            birim: hammaddeBirimi(r.hammaddeUrunId, stok, r.birim), beklenen: 0,
          });
        }
        liste[index[anahtar]].beklenen = stokYuvarla(liste[index[anahtar]].beklenen + receteTuketimi(r.miktar, adet));   // ortak kural (050, v1.744.128)
      });
    return liste;
  }

  // Fire sebepleri Tanımlar'dan gelir; tanımlanmamışsa makul bir varsayılan liste kullanılır —
  // sebep seçememek, fire raporunu "neden" boyutundan yoksun bırakırdı.
  const fireSebepleri = (tanimlarFireSebepleri && tanimlarFireSebepleri.length > 0)
    ? tanimlarFireSebepleri.map((x) => (typeof x === "string" ? x : x.ad))
    : ["Malzeme hatası", "İşçilik hatası", "Kalıp / ölçü", "Makine arızası", "İkinci kalite"];

  // BU PROSESİN HAMMADDE HAREKETİ Mİ? (v1.744.92 — canlı bulgu: Üretim 10001 Kesim teslimi hammaddeyi DOĞRU düşmüştü, kart "ÇIKAN 0 ·
  // 2 eksik" gösteriyordu.) Eski kural hareketi FİŞ NUMARASIYLA arıyordu (`${siparisNo}-${proses}` ve `…-` ile başlayanlar). Tek fiş
  // defterinden (v1.733) beri sunucu fişinin numarası "ÜRT-…"; satırın eski adı yalnız `uretimFisAdi`nda kalır (079) → hiçbir sunucu
  // fişi eşleşmiyordu. Şimdi:
  //   1. ÜRETİM KİMLİĞİ: hareket `uretimId` taşıyorsa bu kartın kimliği olmalı (sipariş numarası başka üretimde yeniden kullanılabilir).
  //   2. PROSES BAĞI: satırın adı (`uretimFisAdi`, yoksa eski usul `fisNo`) bu prosesin fiş ailesinden olmalı — taban
  //      `${siparisNo}-${proses}[atama eki]`, `-İade`, `-EkMalzeme`. Adı bu prosesin adıyla BAŞLAYAN başka bir proses varsa
  //      ("Kesim" / "Kesim-Ön") onun satırları ayrılır.
  //   3. Mamul girişi (`-Giriş`, ya da kartın kendi ürünü) ve işçilik (`-İşçilik`) hammadde DEĞİLDİR; eski kural `-Giriş`i de alıyordu.
  //   4. İPTAL edilen satır (geri alınan teslim / iptal edilen fiş) sayılmaz — yoksa geri al + yeniden teslim çıkışı ikiye katlardı.
  // `uretimId` taşımayan ESKİ kayıtlarda yalnız ad yeterli sayılır (bu alan eklenmeden önceki üretimlerin detayı kaybolmasın).
  const prosesAdlari = (o.prosesIlerleme || []).map((x) => x.proses);
  function buProseseAitMi(h, prosesAdi, urunId) {
    if (!h || h.iptal) return false;
    if (urunId && urunId === o.urunId) return false;
    if (h.uretimId && h.uretimId !== o.id) return false;
    const ad = String(h.uretimFisAdi || h.fisNo || "");
    const on = `${o.siparisNo}-${prosesAdi}`;
    if (!(ad === on || ad.startsWith(on + "-"))) return false;
    if (prosesAdlari.some((pa) => pa !== prosesAdi && pa.startsWith(prosesAdi + "-") && (ad === `${o.siparisNo}-${pa}` || ad.startsWith(`${o.siparisNo}-${pa}-`)))) return false;
    if (/-(Giriş|İşçilik)$/.test(ad)) return false;
    return true;
  }
  function hammaddeDetayiGetir(prosesAdi) {
    const gruplar = [];
    const index = {};
    (stok || []).forEach((p) => {
      (p.hareketler || []).filter((h) => buProseseAitMi(h, prosesAdi, p.id)).forEach((h) => {
        if (!(p.id in index)) {
          index[p.id] = gruplar.length;
          gruplar.push({ urunId: p.id, urunAd: p.ad, renkResimleri: p.renkResimleri || {}, hareketler: [] });
        }
        gruplar[index[p.id]].hareketler.push(h);
      });
    });
    return gruplar;
  }
  // Güncel reçetede bu prosesin satır sayısı — "hiç satır yok" (meşru tüketimsiz proses) ile "satır var ama bu üretimin rengine /
  // bedenine uymuyor" (eşleşme hatası adayı) ayrı gösterilir. İkisinde de teslim yalnız mamul yazar ve sunucu kabul eder (R11 beklenen
  // tüketimi aynı reçete kuralıyla hesaplar); ayrım ancak reçeteye bakarak yapılabilir. GÜNCEL reçete: teslim anındaki reçete farklı
  // olabilir, ileti bunu söyler.
  function prosesReceteSatirSayisi(prosesAdi) {
    const urun = uretimUrunu(o, stok);
    return urun && Array.isArray(urun.recete) ? urun.recete.filter((r) => r.proses === prosesAdi).length : 0;
  }

  // Bu üretim için reçeteye göre BEKLENEN toplam tüketim. Gerçekleşenle karşılaştırmak, eksik
  // düşen hammaddeyi (reçete kapsamı eksikse ya da bir atama teslim alınmadıysa) görünür kılar.
  // Sadece sonucu değil hesabı da taşır: hangi bedenden kaç adet, hangi oranla çarpıldı.
  // İŞ EMRİ — A4, personele verilen kâğıt.
  //
  // Kullanıcı: "Üretim barkodunun içerisinde reçetedeki gibi proses bazlı hammadde ihtiyacı
  // yazması gerekiyor, en üstte model resim, müşteri, stok bilgileri… personele detay vermemiz
  // gerekiyor."
  //
  // BU, BARKOD ETİKETİ DEĞİL. 6×4 cm'lik etikete reçete tablosu sığmaz; sığdırılmaya çalışılsa
  // hem barkod hem yazı okunmaz olurdu. İki ayrı belge var ve ikisi de gerekli:
  //   - barkod etiketi (6×4)  → bohçaya yapışır, okutulur
  //   - iş emri (A4)          → personele verilir, ne yapacağını anlatır
  // Barkod iş emrinin de üstünde: kâğıdı eline alan kişi doğrudan okutabilsin.
  function isEmriYazdir() {
    etiketYazdir([isEmriHTML(o, { stok, siparisler, cariler })], { genislikMM: 210, yukseklikMM: 297, ustHizali: true });
  }

  // İŞ EMRİ HAMMADDE MATRİSİ: satır = hammadde (+renk), sütun = mamul bedeni.
  //
  // `beklenenTuketim` beden kırılımını TOPLAYIP tek sayı veriyor; iş emrinde ise personelin hangi
  // bedene ne kadar malzeme alacağını görmesi gerekiyor. İki hesap da aynı reçeteden ve aynı
  // ambalaj renk kuralından besleniyor — ayrı bir "gerçek" üretmiyor, yalnızca kırılımı koruyor.
  function isEmriHammaddeMatrisi(prosesAdi, mamulBedenleri) { return isEmriHammaddeMatrisiHesapla(o, stok, prosesAdi, mamulBedenleri); }

  function beklenenTuketim(prosesAdi) {
    const urun = uretimUrunu(o, stok);
    if (!urun || !Array.isArray(urun.recete)) return [];
    const index = {};
    const liste = [];
    urun.recete
      .filter((r) => /* "bu renkte kullanılmaz" (v1.744.102, AÇIK-8): tüketim / ihtiyaç yok */ !r.kullanilmaz && !ambalajKutusuzSatirMi(r, o, stok) && r.proses === prosesAdi && receteSatiriMamulRenginde(r, o.urunId, o.renk, o.renkId))
      .forEach((r) => {
        const toplamAdet = (o.bedenMiktarlari || []).reduce((s, bm) => s + (bm.miktar || 0), 0);
        const bm = (o.bedenMiktarlari || []).find((x) => x.beden === receteSatiriBedenAdi(r, o.urunId, (o.bedenMiktarlari || []).map((y) => y.beden), o.olcuIdleri));
        const adet = r.mamulBeden === "Tüm Bedenler" ? toplamAdet : (bm ? bm.miktar : 0);
        if (!adet) return;
        // Beklenen tüketim de GERÇEK çıkış rengi üzerinden gösterilir (kutu tercihi uygulanmış).
        // Aksi halde "beklenen"de Standart, "çıkan"da Tergan görünür ve ikisi hiç eşleşmezdi.
        const etkinRenk = ambalajRengiUygula(r, o, stok);
        const anahtar = `${r.hammaddeUrunId}|${etkinRenk}|${r.beden}`;
        if (!(anahtar in index)) {
          index[anahtar] = liste.length;
          liste.push({ ad: r.hammaddeAd, renk: etkinRenk, beden: r.beden, birim: r.birim, toplam: 0, parcalar: [] });
        }
        const k = liste[index[anahtar]];
        k.toplam = stokYuvarla(k.toplam + receteTuketimi(r.miktar, adet));   // ortak kural (050, v1.744.128); 3 hane gösterimi yuvarlıyordu
        k.parcalar.push(`${r.miktar}×${adet}${r.mamulBeden === "Tüm Bedenler" ? "" : ` (${r.mamulBeden})`}`);
      });
    return liste;
  }


  // Tedarik Planlama üzerinden bu üretim siparişine bağlı bir Satış siparişi (ve dolayısıyla müşteri) var mı?
  const bagliSatisSiparisi = (siparisler || []).find((s) =>
    s.tip === "Satış" && s.kalemler.some((k) => k.planlama && k.planlama.tip === "Üretim" && k.planlama.referansNo === o.siparisNo)
  );
  const bagliMusteri = bagliSatisSiparisi ? (cariler || []).find((c) => c.id === bagliSatisSiparisi.cariId) : null;
  // D1 (1.744.953): sipariş kaleminden planlanmış emirde silme = PLANI GERİ ALMA (M10 `siparis_uretim_plan_geri_al`, 076): köken iptal + emir silme +
  // kalem bağı temizliği tek işlem. Etiket ve onay metni bunu söyler; yalnız başlamamış emir geri alınır (sunucu M2605 ile açıkça reddeder).
  const d1PlanGeriAl = !!bagliSatisSiparisi && supabaseAcikMi() && eskiYolD1Kapali();
  // SİPARİŞ NOTLARI (v1.476.0): bağlı satış kalemlerinden CANLI (planlamadan sonra eklenen de gelir).
  // Genel notlar kartın başında, proses notları kendi prosesinin satırında ve iş emrinde.
  const siparisNotlari = uretimSiparisNotlari(o, siparisler);
  const prosesNotu = (proses) => siparisNotlari.filter((n) => n.proses === proses);
  const bilinenProsesler = new Set((o.prosesIlerleme || []).map((p) => p.proses));
  // Üretimde olmayan bir prosese yazılmış not (reçete sonradan değişmiş) kaybolmasın: genelde görünür.
  const genelNotlar = siparisNotlari.filter((n) => !n.proses || !bilinenProsesler.has(n.proses));

  return (
    // Sağ tık kartın HER YERİNDE (v1.636.1; önce yalnız başlık satırındaydı).
    <div
      ref={kartRef}
      {...sagTikIsleyicileri((x, y) => setUretimSagMenu({ x, y }))}
      style={{
        background: "var(--erp-panel)", border: `1px solid ${vurgulu ? "var(--erp-orange)" : "var(--erp-border-2)"}`, borderRadius: "var(--erp-r-md)", padding: 14,
        borderLeft: `4px solid ${renkKartCizgi}`,
        boxShadow: vurgulu ? "0 0 0 3px #FCE7DA" : "none",
        transition: "box-shadow .3s, border-color .3s",
      }}
    >
      <SagTikMenusu konum={uretimSagMenu} onKapat={() => setUretimSagMenu(null)} veri="uretim" baslik={`ÜRETİM · ${o.siparisNo} · ${o.model}`} ogeler={[
        { k: "ac", etiket: acik ? "Kartı kapat" : "Kartı aç", ikon: acik ? ChevronUp : ChevronDown, onClick: () => setAcik((v) => !v) },
        { k: "tam-ekran", etiket: "Tam ekranda aç", ikon: Maximize2, gizli: !onTamEkran, onClick: () => onTamEkran() },
        { k: "siparis", etiket: `Bağlı sipariş: ${bagliSatisSiparisi ? bagliSatisSiparisi.siparisNo : ""}`, ikon: Truck, gizli: !bagliSatisSiparisi || !onGoToSiparis,
          onClick: () => onGoToSiparis(bagliSatisSiparisi.id) },
        { ayrac: true },
        { k: "barkod", etiket: "Barkod etiketi (6×4)", ikon: Printer, baslik: "Bu üretimin barkod etiketi — bohçaya yapıştırılır", onClick: () => uretimEtiketiYazdir(o, stok) },
        { k: "is-emri", etiket: "İş emri yazdır (A4)", ikon: FileText, baslik: "Model görseli, müşteri, beden dağılımı ve proses bazlı hammadde ihtiyacı", onClick: () => isEmriYazdir() },
        { ayrac: true },
        { k: "sil", etiket: d1PlanGeriAl ? "Planı geri al (emri sil)" : "Üretimi sil", ikon: Trash2, renk: "var(--erp-warn)", gizli: !onRemove, onClick: () => { setAcik(true); setSilOnayGoster(true); } },
      ]} />
      <div
        onClick={() => setAcik((v) => !v)}
        data-uretim-kart-serit={o.siparisNo}
        style={{ display: "flex", justifyContent: "space-between", alignItems: acik ? "flex-start" : "center", flexWrap: acik ? "wrap" : "nowrap", gap: 10, marginBottom: acik ? 10 : 0, cursor: "pointer" }}
      >
        {/* TEK SATIR (v1.645.13 — kullanıcı, üretim listesi görüntüsüyle: "Tek satıra düşsün, bedenler görünmesin; sipariş no,
            müşteri, stok, renk, adet yeterli"). Kart KAPALIYKEN yalnız bu satır; açınca eski ayrıntılı başlık. */}
        {!acik && (
          <div data-uretim-tek-satir={o.siparisNo} style={{ display: "flex", gap: 10, alignItems: "center", flex: 1, minWidth: 0, flexWrap: "wrap", fontSize: 13 }}>
            <ColorSwatch src={urunGorseli} editable={false} size={28} />
            {bagliSatisSiparisi ? (
              <button type="button" className="mono" title="Bağlı satış siparişini aç"
                onClick={(e) => { e.stopPropagation(); onGoToSiparis && onGoToSiparis(bagliSatisSiparisi.id); }}
                style={{ fontWeight: 700, color: "var(--erp-info)", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline" }}>
                {bagliSatisSiparisi.siparisNo}
              </button>
            ) : null}
            {/* Üretim no da satırda (küçük): atölyede bohça etiketinde bu numara yazıyor, aramada da bununla bulunuyor. */}
            <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{o.siparisNo}</span>
            <span style={{ color: "var(--erp-text-2)" }}>{bagliMusteri ? bagliMusteri.unvan : "—"}</span>
            <b>{o.model}</b>
            <span>{olcuGoster(o.renk) || ""}</span>
            <b className="mono">{o.adet} çift</b>
            <span style={{ fontSize: 11, fontWeight: 700, color: renkKartCizgi }}>{uretimEksikleKapandiMi(o) ? URETIM_EKSIKLE_KAPANDI : tamamlandi ? (o.stogaEklendiMi ? "Tamamlandı · stokta" : "Tamamlandı") : (guncelAsama || "—")}</span>
          </div>
        )}
        {acik && <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <ColorSwatch src={urunGorseli} editable={false} size={40} />
          <div>
            <div style={{ fontWeight: 600, fontSize: 15, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              {o.model} <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)", fontWeight: 500 }}>{o.siparisNo}</span>
              {/* BARKOD + İŞ EMRİ DÜĞMELERİ KALKTI (v1.636.0 — kullanıcı: "sağ mantığını her yer için yapalım"): kartın
                  başlığına sağ tık / uzun basma menüsünde. Barkod etiketi bohçaya, iş emri (A4) personele — ikisi ayrı belge. */}
            </div>
            {bagliSatisSiparisi && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onGoToSiparis && onGoToSiparis(bagliSatisSiparisi.id); }}
                className="mono"
                style={{
                  display: "flex", alignItems: "center", gap: 4, marginTop: 2, fontSize: 12, fontWeight: 600,
                  color: "var(--erp-info)", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline",
                }}
                title="Bağlı satış siparişini aç"
              >
                <Truck size={11} /> {bagliMusteri ? bagliMusteri.unvan : "—"} · {bagliSatisSiparisi.siparisNo}
              </button>
            )}
            <div style={{ fontSize: 13, color: "var(--erp-text-2)", marginTop: 2 }}>
              {o.adet} çift{olcuGoster(o.beden) ? ` · ${olcuGoster(o.beden)}` : ""}{o.termin ? ` · Termin: ${o.termin}` : ""}
            </div>
            {o.not && <div style={{ fontSize: 12, color: "var(--erp-text-3)", marginTop: 2 }}>{o.not}</div>}
            {siparisNotlari.length > 0 && (
              <div data-uretim-siparis-notlari="1" style={{ marginTop: 4, display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#8A6A2E" }}>Sipariş notu:</span>
                <KalemNotDuzenleyici notlar={genelNotlar} salt kucuk veriAdi="data-uretim-genel-notlar" />
                {siparisNotlari.length > genelNotlar.length && (
                  <span style={{ fontSize: 11, color: "var(--erp-text-3)" }}>+ {siparisNotlari.length - genelNotlar.length} proses notu (proses satırlarında)</span>
                )}
              </div>
            )}
            {o.stogaEklendiMi && (
              <div style={{ fontSize: 11, color: "var(--erp-primary)", fontWeight: 600, marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
                <PackageCheck size={12} /> Stoğa eklendi
              </div>
            )}
          </div>
        </div>}
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          {/* TAM EKRAN — üretim üzerinde uzun süre çalışılıyor (iş ver, teslim al, fire gir).
              Bu sırada stok bakmak ya da sipariş açmak gerektiğinde kartı kaybetmemek için
              pencereye alınabiliyor; küçültünce üst sekme çubuğunda kalıyor. */}
          {onTamEkran && (
            <button
              className="btn-ghost"
              onClick={(e) => { e.stopPropagation(); onTamEkran(); }}
              title="Tam ekran aç — başka modüle geçerken açık kalır"
            >
              <Maximize2 size={13} />
            </button>
          )}
          {/* SİL sağ tık menüsünde (v1.636.0). */}
          {acik ? <ChevronUp size={16} color="var(--erp-text-3)" /> : <ChevronDown size={16} color="var(--erp-text-3)" />}
        </div>
      </div>

      {silOnayGoster && (() => {
        // SİLME KURALI (v1.744.433, 076 uretimSilmeEngeli): gerçek firmada teslimi / verilmiş işi olan üretim silinmez — panel "Evet, Sil"
        // yerine NEDENİ ve yapılacak işi yazar (düğmeyi gösterip reddetmek, nedenini ancak deneyince öğretirdi). Demo firmada engel yok.
        const silmeEngeli = uretimSilmeEngeli(o, { stok, cariler, demo: uretimDemoFirmaMi() });
        if (silmeEngeli) {
          return (
            <div data-uretim-sil-engel={silmeEngeli.tur} style={{ background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 10, display: "grid", gap: 6, fontSize: 12 }}>
              <div style={{ fontWeight: 700, color: "var(--erp-warn)" }}>Bu üretim silinemez</div>
              <div>{silmeEngeli.metin}</div>
              <div style={{ color: "var(--erp-text-2)" }}>
                {silmeEngeli.tur === "teslim"
                  ? "Geri alınan teslimin iptal fişi kayıtta kalır; silmeyi engellemez."
                  : "İş geri alındıktan sonra, başka adımda iş ya da teslim yoksa üretim silinebilir."}
              </div>
              <div>
                <button type="button" className="btn-ghost" data-uretim-sil-engel-kapat="1" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => setSilOnayGoster(false)}>
                  Tamam
                </button>
              </div>
            </div>
          );
        }
        // Bir adımın kendisi tam tamamlanmamış olsa bile (örn. 100 adetlik işin sadece 30'u teslim
        // alınmış, 70'i hâlâ bekliyor), o KISMİ atama zaten hammadde düşüp cari hareketi oluşturmuş
        // olabilir — bu yüzden sadece "adım tamamlandiMi" değil, İÇİNDEKİ herhangi bir atamanın
        // tamamlanmış olup olmadığına da bakılır. Aksi halde silme "işlem görmemiş" sanılıp bu
        // hareketler geride (fişlerde "boşa düşen" kayıtlar olarak) kalırdı.
        // Bayraklar tek başına yetmiyor (bkz. uretimSil içindeki `gercekEtkiVar` yorumu):
        // bayrak temiz görünürken hareket yerinde durabiliyor. Uyarı metni de gerçeğe baksın,
        // yoksa kullanıcı "yan etkisi yok" diye onaylayıp arkada kayıt siliniyor olur.
        const bayrakIlerlemis = (o.prosesIlerleme || []).some(
          (p) => p.tamamlandiMi || (p.atamalar || []).some((a) => a.tamamlandiMi)
        );
        const hareketVar = (stok || []).some((pr) =>
          (pr.hareketler || []).some((h) => h.kaynak === "Üretim" && h.uretimId === o.id)
        );
        const ilerlemisMi = bayrakIlerlemis || hareketVar;
        return (
          <div style={{ background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 10 }}>
            {ilerlemisMi ? (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)", marginBottom: 8 }}>
                  ⚠ Bu üretim siparişi ilerlemiş — bazı prosesler tamamlanmış, hammadde stoktan düşülmüş
                  ve/veya personele işçilik cari hesabına işlenmiş. Silindiğinde bu etkiler de (cari ve stok kaydı dahil) geri alınacak.
                  {/* Bu dal yalnız demo firmada açılır (gerçek firmada uretimSilmeEngeli yukarıda durdurur). */}
                  {uretimDemoFirmaMi() ? " (Deneme verisi — gerçek firmada teslimi olan üretim silinemez.)" : null}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="btn-primary" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => { onRemove(o.id, true); setSilOnayGoster(false); }}>
                    Evet, Sil (cari/stok kayıtları dahil)
                  </button>
                  <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => setSilOnayGoster(false)}>
                    Vazgeç
                  </button>
                </div>
              </>
            ) : (
              <>
                <div data-uretim-sil-soru={d1PlanGeriAl ? "plan-geri-al" : "sil"} style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)", marginBottom: 8 }}>
                  {d1PlanGeriAl
                    ? `Bu emir ${bagliSatisSiparisi.siparisNo} siparişinin planından açıldı. Plan geri alınsın mı? Emir silinir, sipariş kalemi yeniden planlanabilir; `
                      + "bölünmüş kalemler birleştirilmez (ayrı kalem olarak kalır). Yeni modelde başlatılmış emrin planı geri alınamaz — önce üretim geri alınır."
                    : "Bu üretim siparişini silmek istediğinize emin misiniz?"}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="btn-primary" data-uretim-sil-onay="1" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => { onRemove(o.id, false); setSilOnayGoster(false); }}>
                    {d1PlanGeriAl ? "Evet, planı geri al" : "Evet, Sil"}
                  </button>
                  <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => setSilOnayGoster(false)}>
                    Vazgeç
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })()}

      {/* HURDA ÖZETİ — bu üretimde hurdaya çıkan çiftler ve telafi. Kart açılmadan da görünür,
          çünkü hurda siparişin eksik kalması demektir ve gözden kaçmamalı. */}
      {(() => {
        const hurdaHarita = {};
        let toplamHurda = 0;
        (o.prosesIlerleme || []).forEach((p) => {
          (p.atamalar || []).filter((a) => a.tamamlandiMi).forEach((a) => {
            atamaSonucu(a).hurda.forEach((h) => {
              hurdaHarita[h.beden] = (hurdaHarita[h.beden] || 0) + (h.miktar || 0);
              toplamHurda += h.miktar || 0;
            });
          });
        });
        if (toplamHurda === 0) return null;
        // Telafi zaten açılmışsa tekrar önerme — aynı hurda için iki üretim açmak siparişi şişirir.
        const telafiVar = (tumUretimler || []).some((x) => x.hurdaTelafisiMi && x.hurdaKaynakUretimNo === o.siparisNo);
        return (
          <div style={{ background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 10, marginTop: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <AlertTriangle size={14} color="var(--erp-warn)" />
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-warn)" }}>
                {toplamHurda} çift hurda
              </span>
              <span className="mono" style={{ fontSize: 11, color: "#7A3B22" }}>
                {Object.entries(hurdaHarita).map(([b, m]) => `${b}: ${m}`).join(" · ")}
              </span>
              {telafiVar ? (
                <span className="mono" style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color: "var(--erp-primary)" }}>
                  ✓ telafi üretimi açıldı
                </span>
              ) : onHurdaTelafi ? (
                <button
                  className="btn-primary"
                  style={{ marginLeft: "auto", padding: "5px 12px", fontSize: 11 }}
                  title="Hurda adedi kadar, ilk prosesten başlayan yeni bir üretim emri açar"
                  onClick={() => onHurdaTelafi(o.id, hurdaHarita)}
                >
                  <Plus size={12} /> Telafi üretimi aç
                </button>
              ) : null}
            </div>
            <div style={{ fontSize: 10, color: "#7A3B22", marginTop: 5, lineHeight: 1.6 }}>
              Harcanan hammadde kayıp sayıldı ve bu adetler için işçilik ödenmedi. Sipariş eksik
              kalmasın diye aynı miktarda üretim yeniden başlatılmalı.
            </div>
          </div>
        );
      })()}


      {/* KART SEKMELERİ — sipariş kartındaki ile aynı düzen.
          Üretim kartı uzun: prosesler, her prosesin atamaları, teslim formları alt alta.
          Hammadde ihtiyacını görmek için sonuna kadar kaydırmak, fire özetini görmek için
          yukarı dönmek gerekiyordu. Sekmeler her bölümü tek tıkla erişilebilir yapıyor. */}
      {acik && (() => {
        const sekmeler = [
          { key: "prosesler", ad: "Prosesler", renk: "var(--erp-orange)", ikon: <Hammer size={12} /> },
          { key: "hammadde", ad: "Hammadde İhtiyacı", renk: "var(--erp-brown)", ikon: <Layers size={12} /> },
        ];
        // Fire sekmesi yalnızca fire VARSA çıkar; boş bir sekme, "acaba bir şey mi kaçırdım"
        // sorusu doğurur.
        const fireVar = (o.prosesIlerleme || []).some((p2) =>
          (p2.atamalar || []).some((a) => {
            const s2 = atamaSonucu(a);
            return s2.hurda.length > 0 || s2.tamir.length > 0;
          })
        );
        if (fireVar) sekmeler.push({ key: "fire", ad: "Fire ve Tamir", renk: "var(--erp-warn)", ikon: <AlertTriangle size={12} /> });

        return (
          <>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 10 }}>
              {sekmeler.map((x) => {
                const aktif = kartSekme === x.key;
                return (
                  <button
                    key={x.key}
                    type="button"
                    onClick={() => setKartSekme(x.key)}
                    style={{
                      display: "flex", alignItems: "center", gap: 5,
                      padding: "5px 12px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 600, cursor: "pointer",
                      border: `1.5px solid ${aktif ? x.renk : "var(--erp-border-2)"}`,
                      background: aktif ? x.renk : "#fff",
                      color: aktif ? "#fff" : "var(--erp-text-2)",
                    }}
                  >
                    {x.ikon} {x.ad}
                  </button>
                );
              })}
            </div>
            {kartSekme === "prosesler" && (
      <div style={{ display: "grid", gap: 6 }}>
        {prosesIlerleme.map((p, i) => {
          // Artık bir sonraki proses, öncekinin TAMAMEN bitmesini beklemek zorunda değil — önceki
          // adımdan kısmen teslim alınmış (biten) miktar kadar iş dağıtılabilir.
          const mevcutBedenlerBu = oncekiAdimdanMevcutBedenler(prosesIlerleme, i, o.bedenMiktarlari);
          const bedenDurumu = adimBedenDurumu(p, o.bedenMiktarlari, mevcutBedenlerBu, o.prosesIlerleme);
          const atamalar = p.atamalar || [];
          // "akisVarMi": bu adıma YENİ iş verilebilecek kapasite var mı (dağıtım formunu göstermek için).
          // "siradaki": bu adımın aktif/güncel adım olarak VURGULANIP vurgulanmayacağı — adımın kendisi
          // TAMAMEN dağıtılmış olsa bile (artık yeni iş verilemez), üzerinde zaten çalışılan (atama
          // yapılmış) bir adımın "kapalı" gibi soluk görünmesi yanlış olur; bu yüzden atamalar varsa da
          // (henüz teslim alınmamış olsa bile) siradaki=true kalır.
          const akisVarMi = bedenDurumu.some((bd) => bd.kalan > 0);
          const siradaki = !p.araProsesMi && !p.tamamlandiMi && (akisVarMi || atamalar.length > 0);
          const toplamAdet = o.bedenMiktarlari.reduce((s, bm) => s + bm.miktar, 0);
          const dagitilanToplam = atamalar.reduce((s, a) => s + a.miktar, 0);
          const kalanMiktar = toplamAdet - dagitilanToplam;
          const detayAcik = acikDetay === p.proses;
          return (
            <div key={p.proses}>
              <div
                onClick={p.tamamlandiMi ? () => setAcikDetay(detayAcik ? null : p.proses) : undefined}
                style={{
                  display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
                  padding: "8px 10px", borderRadius: "var(--erp-r-md)",
                  background: p.tamamlandiMi ? "#F0F5EE" : p.araProsesMi ? "#F2E7F5" : siradaki ? "#fff" : "var(--erp-panel-2)",
                  border: `1px solid ${p.tamamlandiMi ? "#8FA888" : p.araProsesMi ? "#B79ACB" : siradaki ? "var(--erp-orange)" : "var(--erp-border-2)"}`,
                  opacity: !p.tamamlandiMi && !siradaki && !p.araProsesMi ? 0.6 : 1,
                  cursor: p.tamamlandiMi ? "pointer" : "default",
                }}
              >
                <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-text-3)", width: 16 }}>{i + 1}.</span>
                {/* Proses ikonu, adın solunda ve prosesin kendi renginde. Atölyede ekrana uzaktan
                    bakıldığında adı okumadan hangi adımda olunduğu anlaşılsın diye. */}
                <span style={{ display: "flex", alignItems: "center", color: prosesRengi(p.proses, i), flexShrink: 0 }}>
                  <ProsesIkonu proses={p.proses} tanimlarProsesler={tanimlarProsesler} size={16} />
                </span>
                <span style={{ fontSize: 13, fontWeight: 600, minWidth: 90 }}>{p.proses}</span>

                {p.tamamlandiMi ? (
                  <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--erp-primary)", fontWeight: 600 }}>
                    <Check size={13} /> Tamamlandı
                    {p.araProsesMi && <span style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-purple)", background: "#F2E7F5", padding: "1px 6px", borderRadius: "var(--erp-r-pill)" }}>Ara Proses · Otomatik</span>}
                    {p.araProsesMi && p.personelId && ` · ${((cariler || []).find((c) => c.id === p.personelId) || {}).unvan || ""}`}
                    {!p.araProsesMi && atamalar.length > 0 && ` · ${atamalar.length} personel arasında paylaştırıldı`}
                    {p.tamamlanmaTarihi && (
                      <span className="mono" style={{ color: "var(--erp-text-3)", fontWeight: 400 }}>
                        {new Date(p.tamamlanmaTarihi).toLocaleDateString("tr-TR")}
                      </span>
                    )}
                  </span>
                ) : p.araProsesMi ? (
                  <span style={{ fontSize: 12, color: "var(--erp-purple)", fontWeight: 600 }}>
                    Otomatik — sıradaki asıl proses verilince tamamlanacak
                  </span>
                ) : (
                  <span style={{ fontSize: 12, color: siradaki ? "var(--erp-text-2)" : "var(--erp-text-3)", marginLeft: "auto" }}>
                    {dagitilanToplam} / {toplamAdet} adet dağıtıldı
                  </span>
                )}
                {p.tamamlandiMi && (
                  <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                    {/* Detayın içinde hammadde çıkışı ve geri alma düğmesi var; kapalıyken orada bir
                        şey olduğu belli değildi ve kullanıcı "geri alma yok" sanıyordu. */}
                    {!detayAcik && (
                      <span style={{ fontSize: 10, color: "var(--erp-text-3)" }}>{fisIptalGizliMi() ? "detay" : "detay / geri al"}</span>
                    )}
                    {detayAcik ? <ChevronDown size={14} color="var(--erp-text-3)" /> : <ChevronRight size={14} color="var(--erp-text-3)" />}
                  </span>
                )}
              </div>
              {/* PROSES NOTU (v1.476.0) — siparişte bu prosese yazılan not, satırın hemen altında. */}
              {prosesNotu(p.proses).length > 0 && (
                <div data-uretim-proses-notu={p.proses} style={{ margin: "3px 0 2px 34px", padding: "5px 9px", fontSize: 12, fontWeight: 600,
                  background: "#FFF4DC", border: "1px solid #E3C77A", borderRadius: "var(--erp-r-sm)", color: "#5C4A1E", display: "grid", gap: 2 }}>
                  {prosesNotu(p.proses).map((n) => <span key={n.metin}>📝 {n.metin}</span>)}
                </div>
              )}

              {/* Gerçek (ara olmayan) prosesin atama listesi + yeni atama ekleme formu — sadece
                  tamamlanmamışken ve sıradaki adımken gösterilir. */}
              {!p.araProsesMi && !p.tamamlandiMi && siradaki && (
                <div style={{ padding: "6px 10px 6px 34px", display: "grid", gap: 6 }}>
                  {atamalar.map((a) => {
                    const personelAdi = ((cariler || []).find((c) => c.id === a.personelId) || {}).unvan || "—";
                    return (
                      <div
                        key={a.id}
                        // Tamir atamaları görsel olarak ayrılır: normal iş akışının parçası değil,
                        // bir hatanın düzeltilmesi. Karıştırılırsa "bu iş neden iki kez verilmiş?"
                        // sorusu doğar.
                        style={{
                          display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
                          padding: "6px 10px", borderRadius: "var(--erp-r-md)",
                          background: a.tamirMi ? "#FDF6E3" : a.tamamlandiMi ? "#F0F5EE" : "#FCF3E3",
                          border: `1px solid ${a.tamirMi ? "#B8860B" : a.tamamlandiMi ? "#8FA888" : "#D9A441"}`,
                          borderLeft: a.tamirMi ? "4px solid #B8860B" : undefined,
                        }}
                      >
                        {a.tamirMi && (
                          <span
                            className="mono"
                            title={
                              `${a.tamirKaynakProses || "?"} prosesinden tamire gönderildi` +
                              (a.tamirSebep ? ` · ${a.tamirSebep}` : "") +
                              (a.tamirUcret > 0 ? ` · ${a.tamirUcret} ₺/adet` : " · ücretsiz")
                            }
                            style={{ fontSize: 9, fontWeight: 700, padding: "1px 7px", borderRadius: "var(--erp-r-pill)", background: "#B8860B", color: "var(--erp-panel-2)" }}
                          >
                            TAMİR
                          </span>
                        )}
                        {/* PARÇA BARKODU VE ETİKET BASMA.
                            Bölünmüş bir işin parçası kendi koduyla yoluna devam ediyor; kalfanın
                            elindeki bohçaya yapıştırılacak etiket buradan basılıyor. Etiket
                            hangi üretim, hangi proses, hangi bedenler olduğunu da taşıyor —
                            barkodun kendisi yalnızca kodu taşır, geri kalanı gözle okunur. */}
                        {a.barkod && (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-brown)", background: "var(--erp-hover)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", padding: "1px 6px" }}>
                              {a.barkod}
                            </span>
                            <button
                              className="btn-ikon"
                              title="Bu parçanın barkod etiketini bas"
                              onClick={() => parcaEtiketiYazdir(o, p, a, stok)}
                            >
                              <Printer size={12} />
                            </button>
                          </span>
                        )}
                        <span style={{ fontSize: 12, fontWeight: 600 }}>{personelAdi}</span>
                        {a.tamirMi && a.tamirSebep && (
                          <span style={{ fontSize: 10, color: "#8A6A2E" }}>{a.tamirSebep}</span>
                        )}
                        <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                          {a.miktar} adet
                          {a.bedenMiktarlari && (
                            <span style={{ color: "var(--erp-text-3)", fontWeight: 400 }}>
                              {" "}({Object.entries(a.bedenMiktarlari).map(([b, m]) => `${b}:${m}`).join(", ")})
                            </span>
                          )}
                        </span>
                        {a.tamamlandiMi ? (
                          <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--erp-primary)", fontWeight: 600, marginLeft: "auto" }}>
                            <Check size={12} /> Teslim Alındı
                            {/* Teslimi geri almak üretim fişlerinin İPTALİDİR (fis_iptal_toplu): silme yetkisi olmayana çizilmez
                                (v1.744.44, 094 `fisIptalYetkisi`) — yalnız üretim kaydetme yetkili hesap 403 alıyordu. */}
                            {!fisIptalGizliMi() && <button
                              className="btn-ghost"
                              style={{ padding: "3px 8px", fontSize: 10, marginLeft: 6 }}
                              title="Yanlış personele verilip teslim alınmışsa — hammadde ve işçilik etkisini geri alır"
                              data-teslim-geri-al={a.id}
                              disabled={geriAlKapali || !!teslimOnay}
                              onClick={() => teslimOnayAc(p.proses, a.id)}
                            >
                              {geriAlIslemde ? "İşleniyor…" : "Teslimi geri al"}
                            </button>}
                          </span>
                        ) : (
                          <span style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" }}>
                            {/* PERSONELSİZ ATAMA (v1.639.0, denetim): atölyeden/"sonra atanacak" ile doğan tamir işi — burada personel
                                seçilip verilir; yoksa iş kimsede değil, teslim de alınamıyordu. */}
                            {!a.verildiMi && onAtamaPersonelVer ? (
                              <>
                                <select data-tamir-personel={a.id} defaultValue="" style={{ ...inputStyle, width: 170, padding: "4px 8px", fontSize: 12, border: "2px solid var(--erp-orange)" }}>
                                  <option value="">⚠ Personel seçin</option>
                                  {personelListesi.map((per) => <option key={per.id} value={per.id}>{per.unvan}</option>)}
                                </select>
                                <button type="button" className="btn-primary" data-tamir-ver={a.id} style={{ padding: "4px 10px", fontSize: 11 }}
                                  onClick={(e) => { const sec = e.currentTarget.previousSibling; onAtamaPersonelVer(o.id, p.proses, a.id, sec ? sec.value : ""); }}>
                                  Ver
                                </button>
                              </>
                            ) : (
                            <span
                              title="Bu atama için gereken hammadde ve işçilik rezerve edildi"
                              style={{ fontSize: 10, fontWeight: 700, color: "#8A6A2E", background: "#F2E0B8", padding: "1px 6px", borderRadius: "var(--erp-r-pill)" }}
                            >
                              Rezerve
                            </span>
                            )}
                            <button
                              className="btn-ghost"
                              style={{ padding: "4px 8px", fontSize: 11, color: "var(--erp-warn)" }}
                              title="Yanlış personele/miktarla verildiyse — onay sorar; stok/cari etkisi olmadan atamayı kaldırır"
                              data-is-verme-iptal={a.id}
                              disabled={geriAlKapali || !!isVermeOnay || !!teslimOnay}
                              onClick={() => { if (geriAlKilitRef.current || geriAlKapali) return; setTeslimOnay(null); setIsVermeOnay({ proses: p.proses, atamaId: a.id }); }}
                            >
                              İş vermeyi iptal et
                            </button>
                          </span>
                        )}
                        {a.tamamlandiMi && teslimOnayPaneli(p.proses, a.id, `${personelAdi} · ${a.miktar} adet`)}
                        {/* İŞ VERME İPTAL ONAYI (v1.744.292): satırın ALTINDA, tam genişlikte — düğmenin üstüne gelmez; yanlış ikinci dokunuş
                            yalnız bu paneli açar. Neyin kalkacağı açıkça yazılır. */}
                        {!a.tamamlandiMi && isVermeOnay && isVermeOnay.atamaId === a.id && isVermeOnay.proses === p.proses && (() => {
                          const oz = isVermeIptalOzeti(a, (id) => ((stok || []).find((s) => s.id === id) || {}).ad || null);
                          return (
                            <div data-is-verme-iptal-onay={a.id} style={{ flexBasis: "100%", marginTop: 6, padding: 10, background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", display: "grid", gap: 4, fontSize: 12 }}>
                              <div style={{ fontWeight: 700, color: "var(--erp-warn)" }}>{oz.tamirMi ? "Tamir işini" : "İş vermeyi"} iptal etmek istediğinize emin misiniz?</div>
                              <div><b>Personel:</b> {personelAdi} · <b>Proses:</b> {p.proses}</div>
                              <div><b>Miktar:</b> {oz.miktar} adet{oz.bedenler ? ` (${oz.bedenler})` : ""}</div>
                              <div><b>Kaldırılacak malzeme kaydı:</b> {oz.verilen.length ? oz.verilen.map((v) => v.metin).join(" · ") : "bu işe kayıtlı malzeme yok"}</div>
                              {oz.verilen.length > 0 && <div style={{ color: "var(--erp-text-2)" }}>Stoktan düşülmemişti; malzeme personeldeyse geri alın.</div>}
                              {oz.dusulmus.length > 0 && <div style={{ color: "var(--erp-text-2)" }}>Önceki kısmi teslimde stoktan düşülmüş malzeme ({oz.dusulmus.map((v) => v.metin).join(" · ")}) bu iptalle stoğa geri DÖNMEZ.</div>}
                              <div style={{ color: "var(--erp-text-2)" }}>Stok ve cari değişmez. Atama silinir; {oz.miktar} adet yeniden dağıtılabilir.</div>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                                <button type="button" className="btn-ghost" data-is-verme-iptal-vazgec={a.id} style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => setIsVermeOnay(null)}>
                                  Vazgeç
                                </button>
                                <button type="button" className="btn-primary" data-is-verme-iptal-evet={a.id} style={{ padding: "6px 12px", fontSize: 12 }}
                                  disabled={!onayHazir || geriAlKapali}
                                  onClick={() => { const h = isVermeOnay; setIsVermeOnay(null); geriAlCalistir(() => onProsesVerGeriAl(o.id, h.proses, h.atamaId)); }}>
                                  Evet, iş vermeyi iptal et
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                        {/* Teslim alma formu — bekleyen atamalarda DOĞRUDAN açık.
                            Önceden bir "Teslim Al" düğmesine basmak gerekiyordu; ama iş verilmiş bir
                            atamada zaten yapılacak tek şey teslim almaktır. Araya düğme koymak
                            fazladan bir tıklama ve "nerede bu ekran" sorusu doğuruyordu.
                            Tam genişlikte, personel satırının altında durur. */}
                        {a.verildiMi && !a.tamamlandiMi && (() => {
                          // KUTU SEÇİMİ BU ADIMDA (v1.744.104 — kullanıcı: "kutu seçimi ambalajlama aşamasında yapılıyorsa kontrol o aşamada
                          // çalışsın … bilinçli 'kutusuz' seçim ile eksik kutu seçimi ayrı olsun"). Bu adımda emrin rengine değişken ambalaj
                          // (kutu) düşüyor ve emirde seçim yoksa: renk ya da "Kutusuz" seçilmeden teslim alınmaz (sunucu R16 da KR099 ile durdurur).
                          // Önceki adımlar etkilenmez — gerekli olup olmadığı yalnız BU adımın satırlarından.
                          const kutuGerek = uretimKutuSecimiGerekli(o, uretimUrunu(o, stok), p.proses, stok);
                          if (!kutuGerek) return null;
                          return (
                            <div data-uretim-kutu-secimi="1" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: "6px 0", padding: "6px 10px",
                              border: "1px dashed var(--erp-warn)", borderRadius: "var(--erp-r-sm)", background: "var(--erp-orange-bg)", fontSize: 12 }}>
                              <b style={{ color: "var(--erp-warn)" }}>Kutu seçilmedi</b>
                              <span>— {kutuGerek.hammaddeler.map((h) => h.ad).join(", ")} bu adımda düşer; teslimden önce seçin:</span>
                              <select data-uretim-kutu-sec="1" defaultValue="" disabled={!onKutuSec}
                                onChange={(e) => { const t = ambalajSecimdenTercih(e.target.value, kutuGerek.secenekler); if (!t || !onKutuSec) return; onKutuSec(o.id, t); }}
                                style={{ fontSize: 12, padding: "2px 4px" }}>
                                <option value="">seçin…</option>
                                <option value={AMBALAJ_KUTUSUZ}>Kutusuz</option>
                                {kutuGerek.secenekler.map((r) => <option key={r.deger} value={r.deger} data-kutu-renk-kimlik={r.renkId || ""}>{r.etiket}</option>)}
                              </select>
                            </div>
                          );
                        })()}
                        {a.verildiMi && !a.tamamlandiMi && (
                          <TeslimAlmaFormu
                            kilit={uretimKutuSecimiGerekli(o, uretimUrunu(o, stok), p.proses, stok) ? "Kutu seçilmeden teslim alınamaz" : null}
                            atama={a}
                            prosesler={(o.prosesIlerleme || []).map((x) => x.proses)}
                            buProses={p.proses}
                            hammaddeler={hammaddeSecenekleri}
                            iadeAdaylari={atamaHammaddeleri(a, p.proses)}
                            fireSebepleri={fireSebepleri}
                            personeller={personelListesi}
                            onKaydet={(sonuc) => onProsesTamamla(o.id, p.proses, a.id, sonuc)}
                          />
                        )}
                      </div>
                    );
                  })}

                  {kalanMiktar > 0 && (() => {
                    // PLANLANAN CARİ (v1.709.0 — kullanıcı: "planlama işi vermek değil, o işi yapacak cariyi seçmek; üretim
                    // kartında o proses geldiğinde bu cariye planlandığı belli olacak"). Planlama › Proses Planlama'da seçilen
                    // kişi Kime'ye önceden dolu gelir; kullanıcı değiştirebilir (değiştirdiği an kendi seçimi geçerli).
                    const planliId = (((o.prosesPlani || {})[p.proses]) || {}).personelId || "";
                    const secimHam = seciliPersonel[p.proses] || {};
                    const secim = { ...secimHam, personelId: secimHam.personelId !== undefined ? secimHam.personelId : planliId };
                    const bedenGirisleri = secim.bedenMiktarlar || {};
                    const kalanBedenler = bedenDurumu.filter((bd) => bd.kalan > 0);
                    const bedenSecenekleri = kalanBedenler.map((bd) => bd.beden);
                    // VERİLECEK HAMMADDE: teslim alma ekranındaki `iadeAdaylari` ile AYNI hesap
                    // (`atamaHammaddeleri`), yalnız girdisi henüz oluşmamış atama yerine ekranda
                    // dağıtılmakta olan miktarlar. İki ekran aynı listeyi görsün diye aynı
                    // fonksiyondan geçiyor.
                    // Kutu değeri METİN gelir (`e.target.value`); hesaba girmeden sayıya çevrilir (H1, 050 `bedenMiktariSayi`).
                    // Boş kutu ("") 0 sayılır — kullanıcı kutuyu silmişse o beden verilmez (080 de "" bedeni atar); dokunulmamış
                    // kutu `undefined` → kalan.
                    const dagitilanMiktarlar = {};
                    kalanBedenler.forEach((bd) => {
                      const m = bedenMiktariSayi(bedenGirisleri[bd.beden] ?? bd.kalan);
                      if (m > 0) dagitilanMiktarlar[bd.beden] = m;
                    });
                    const verilecekHammaddeler = atamaHammaddeleri({ bedenMiktarlari: dagitilanMiktarlar }, p.proses);
                    // Bu prosese "Bağlı Prosesler" olarak tanımlı personel öncelikli listelenir; hiç
                    // kimse bu prosese bağlı değilse (henüz tanımlanmamışsa) tüm personel gösterilir —
                    // böylece sistem hiçbir zaman kilitlenip iş dağıtımını engellemez.
                    const bagliPersonel = personelListesi.filter((per) => (per.bagliProsesler || []).includes(p.proses));
                    const secilebilirPersonel0 = bagliPersonel.length > 0 ? bagliPersonel : personelListesi;
                    const planliKisi = planliId ? personelListesi.find((per) => per.id === planliId) : null;
                    const secilebilirPersonel = planliKisi && !secilebilirPersonel0.includes(planliKisi) ? [planliKisi, ...secilebilirPersonel0] : secilebilirPersonel0;
                    // Bu proseste, ÖNCEKİ adımdan henüz akmış (kısmen dahi olsa teslim alınmış) ama bu
                    // adıma henüz dağıtılmamış bir miktar yoksa, kalanBedenler boş çıkar — bu, bedenlerin
                    // "kaldırıldığı" anlamına gelmez, sadece şu an dağıtılacak yeni birim olmadığı
                    // anlamına gelir (önceki proses daha fazla teslim aldıkça burada tekrar görünürler).
                    if (kalanBedenler.length === 0) {
                      return (
                        <div style={{ fontSize: 11, color: "var(--erp-text-3)", padding: "6px 0", fontStyle: "italic" }}>
                          Şu an bu prosese dağıtılabilecek yeni birim yok — önceki proses daha fazla teslim aldıkça burada görünecek.
                        </div>
                      );
                    }
                    return (
                      <div style={{ display: "grid", gap: 6, padding: "6px 0" }}>
                        {/* Asorti ile hızlı doldurma (varsa) */}
                        {(asortiler || []).length > 0 && (
                          <AsortiUygulaKontrolu
                            asortiler={asortiler}
                            bedenSecenekleri={bedenSecenekleri}
                            olcuTipi={urunOlcuTipi(stok, o.urunId)}
                            onUygula={(sonuc) => setSeciliPersonel({ ...seciliPersonel, [p.proses]: { ...secim, bedenMiktarlar: sonuc } })}
                          />
                        )}

                        {/* Beden bazlı miktar girişi */}
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {kalanBedenler.map((bd) => (
                            <label key={bd.beden} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                              <span className="mono" style={{ fontSize: 10, color: "var(--erp-text-2)", fontWeight: 700 }}>{bd.beden}</span>
                              <input
                                type="number" min="0" max={bd.kalan}
                                value={bedenGirisleri[bd.beden] ?? bd.kalan}
                                onChange={(e) => setSeciliPersonel({
                                  ...seciliPersonel,
                                  [p.proses]: { ...secim, bedenMiktarlar: { ...bedenGirisleri, [bd.beden]: e.target.value } },
                                })}
                                className="mono"
                                style={{ width: 52, padding: "4px 5px", fontSize: 11, textAlign: "center", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)" }}
                              />
                              <span className="mono" style={{ fontSize: 9, color: "var(--erp-text-3)" }}>kalan {bd.kalan}</span>
                            </label>
                          ))}
                        </div>

                        {/* KİME VERİLECEK — miktarların ALTINDA ve belirgin.
                            Üstte, küçük bir açılır liste olarak durduğunda gözden kaçıyordu ve iş
                            yanlışlıkla personelsiz veriliyordu. Sıra da mantıksızdı: önce "kaç tane",
                            sonra "kime" — kullanıcı zaten miktarları girdikten sonra karar veriyor. */}
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 4, paddingTop: 10, borderTop: "1px solid var(--erp-line-soft)" }}>
                          {/* KİME, İŞİ VER'İN SOLUNDA (v1.691.2, kullanıcı: "personel seçimini işi ver butonunun soluna alın"):
                              DOM sırası aynı (hammadde tablosu arada), görsel sıra `order` ile — seçim ve onay yan yana. */}
                          {personelListesi.length > 0 ? (
                            <span style={{ order: 2, marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 10 }}>
                              {planliKisi && (
                                <span data-planli-cari={planliKisi.unvan} style={{ fontSize: 12, fontWeight: 700, color: "#B8860B", background: "#B8860B1A", padding: "3px 10px", borderRadius: "var(--erp-r-pill)" }}>
                                  Planlandı: {planliKisi.unvan}
                                </span>
                              )}
                              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>Kime:</span>
                              <select
                                value={secim.personelId || ""}
                                onChange={(e) => setSeciliPersonel({ ...seciliPersonel, [p.proses]: { ...secim, personelId: e.target.value } })}
                                style={{
                                  ...inputStyle, width: 210, padding: "8px 10px", fontSize: 14, fontWeight: 700,
                                  border: `2px solid ${secim.personelId ? "var(--erp-primary)" : "var(--erp-orange)"}`,
                                  color: secim.personelId ? "var(--erp-text)" : "var(--erp-warn)",
                                }}
                              >
                                <option value="">⚠ Personel seçin</option>
                                {secilebilirPersonel.map((per) => <option key={per.id} value={per.id}>{per.unvan}</option>)}
                              </select>
                            </span>
                          ) : (
                            <button type="button" className="btn-ghost" onClick={onGoToCari} style={{ fontSize: 11, order: 2, marginLeft: "auto" }}>
                              Personel ekle
                            </button>
                          )}
                          {/* VERİLEN HAMMADDE — teslim alma ekranındaki "artan" tablosunun eşi.
                              Aynı hammaddeler, aynı düzen: kullanıcı verirken ne verdiğini yazıyor,
                              teslim alırken fark kendiliğinden geliyor. */}
                          {verilecekHammaddeler.length > 0 && (
                            <div style={{ order: 1, flexBasis: "100%", background: "var(--erp-panel)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 8 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 6, flexWrap: "wrap" }}>
                                <Layers size={13} color="var(--erp-brown)" />
                                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-brown)" }}>Verilen hammadde</span>
                                <span style={{ fontSize: 10, color: "var(--erp-text-2)" }}>
                                  boş bırakırsanız reçete kadar verilmiş sayılır — artan teslim alırken hesaplanır
                                </span>
                              </div>
                              {(() => {
                                // AYNI DÜZEN — teslim alma ekranıyla (305 "Artan ve eksik malzeme") ortak gruplama (070
                                // malzemeMatrisiGrupla, v1.645.5 — kullanıcı: "verirken ki alırkenki dizayn farklı, aynı dizayn
                                // yap"): çok ölçülü malzeme (taban, fusbet) beden sütunlu matriste, tek ölçülü olan (bağcık 120 cm,
                                // kutu) tam etiketle tekil satırda. "Standart" yer tutucusu yazılmaz.
                                const { matris, tekil, bedenler: vBedenler } = malzemeMatrisiGrupla(verilecekHammaddeler);
                                const verilenKutusu = (h2, dar) => {
                                  if (!h2) return <span style={{ color: "var(--erp-border)" }}>–</span>;
                                  const anahtar = `${h2.urunId}|${h2.renk}|${h2.beden}`;
                                  const deger = verilenGirisleri[anahtar];
                                  return (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                      <input
                                        type="number" min="0" step="any"
                                        data-verilen-kutusu={anahtar}
                                        value={deger === undefined ? "" : deger}
                                        onChange={(e) => setVerilenGirisleri({ ...verilenGirisleri, [anahtar]: e.target.value })}
                                        placeholder={String(h2.beklenen)}
                                        title={`Reçeteye göre ${h2.beklenen} ${h2.birim} gerekiyor`}
                                        className="mono"
                                        style={{ width: dar ? 66 : 82, padding: "4px 6px", fontSize: 12, fontWeight: 700, textAlign: "right", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", background: "#fff" }}
                                      />
                                      <span className="mono" style={{ fontSize: 9, color: "var(--erp-text-2)", whiteSpace: "nowrap" }}>/{h2.beklenen}</span>
                                    </span>
                                  );
                                };
                                return (
                                  <div style={{ display: "grid", gap: 8 }}>
                                    {matris.length > 0 && (
                                      <div style={{ overflowX: "auto" }}>
                                        <table style={{ width: "100%", borderCollapse: "collapse" }}>
                                          <thead>
                                            <tr>
                                              <th style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-brown)", textAlign: "left", padding: "2px 6px" }}>MALZEME</th>
                                              {vBedenler.map((b) => (
                                                <th key={b} className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--erp-brown)", textAlign: "center", padding: "2px 4px" }}>{olcuGoster(b, "Miktar")}</th>
                                              ))}
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {matris.map((r, ri) => (
                                              <tr key={ri} data-verilen-matris-satiri={r.ad}>
                                                <td style={{ fontSize: 12, fontWeight: 600, padding: "3px 6px", whiteSpace: "nowrap" }}>
                                                  {r.ad}
                                                  <span className="mono" style={{ fontSize: 10, color: "var(--erp-text-2)", fontWeight: 400 }}> · {olcuMetni([r.renk, r.birim])}</span>
                                                </td>
                                                {vBedenler.map((b) => (
                                                  <td key={b} style={{ padding: "2px 3px", textAlign: "center" }}>{verilenKutusu(r.hucreler[b], true)}</td>
                                                ))}
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                    {tekil.length > 0 && (
                                      <div style={{ display: "grid", gap: 5 }}>
                                        {tekil.map((r, ri) => {
                                          const h2 = Object.values(r.hucreler)[0];
                                          const ek = olcuMetni([h2 && h2.renk, h2 && h2.beden]);
                                          return (
                                            <div key={ri} data-verilen-tekil-satir={malzemeEtiketi(h2)} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                              <span style={{ flex: "1 1 160px", minWidth: 130, fontSize: 12, fontWeight: 600 }}>
                                                {r.ad}
                                                {ek ? <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)", fontWeight: 400 }}> · {ek}</span> : null}
                                              </span>
                                              {verilenKutusu(h2, false)}
                                              <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)", minWidth: 34 }}>{r.birim}</span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                          <button
                            className="btn-primary"
                            style={{ order: 3, padding: "8px 20px", fontSize: 14, fontWeight: 700 }}
                            onClick={() => {
                              // Kullanıcı hiç dokunmamış (state'te değeri olmayan) bedenler için, ekranda
                              // zaten varsayılan olarak GÖSTERİLEN "kalan" miktarı gönderilir — böylece
                              // "tümünü dağıt" için tek tek her kutuyu doldurmaya gerek kalmaz.
                              // Hammadde listesi (`verilecekHammaddeler`) ile AYNI sayılar gider: ikisi de `dagitilanMiktarlar`'dan
                              // (H1 — önce burada ham metin, listede ayrı hesap vardı).
                              const tamamlanmisMiktarlar = { ...dagitilanMiktarlar };
                              // GERÇEKTE VERİLEN HAMMADDE. Dokunulmayan hücrede reçete beklentisi
                              // gönderiliyor: en sık durum "reçete kadar verdim".
                              const verilen = {};
                              verilecekHammaddeler.forEach((h2) => {
                                const anahtar = `${h2.urunId}|${h2.renk}|${h2.beden}`;
                                const girilen = verilenGirisleri[anahtar];
                                verilen[anahtar] = {
                                  urunId: h2.urunId, ad: h2.ad, renk: h2.renk, beden: h2.beden, birim: h2.birim,
                                  beklenen: h2.beklenen,
                                  verilen: girilen === undefined || girilen === "" ? h2.beklenen : stokOndalik(parseFloat(girilen) || 0),   // kayıt hassasiyeti (050, v1.744.128)
                                };
                              });
                              onProsesVer(o.id, p.proses, secim.personelId || null, tamamlanmisMiktarlar, undefined, verilen);
                              setVerilenGirisleri({});
                              setSeciliPersonel({ ...seciliPersonel, [p.proses]: { personelId: "", bedenMiktarlar: {} } });
                            }}
                          >
                            <Check size={15} /> İşi Ver
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {p.tamamlandiMi && detayAcik && (() => {
                const hammaddeGruplari = hammaddeDetayiGetir(p.proses);
                const beklenenler = beklenenTuketim(p.proses);
                return (
                  <div style={{ padding: "8px 10px 8px 34px", fontSize: 12 }}>
                    {/* BEKLENEN vs GERÇEKLEŞEN — reçeteye göre bu proseste ne kadar hammadde
                        çıkması gerektiğini ve gerçekte ne kadar çıktığını yan yana gösterir.
                        Bu karşılaştırma olmadan eksik tüketim (reçete kapsamı eksikse ya da bir
                        atama henüz teslim alınmadıysa) hiçbir yerde görünmüyordu. */}
                    {/* TEK MATRİS (v1.708.0 — kullanıcı: "üretimde burası çok yer kaplıyor, alttaki satırlar çok yüksek, üstte ve
                        altta aynı hammaddeleri listeliyor, matris düzeninde toparlansın"). Önce "reçeteye göre beklenen" listesi,
                        altında her hammadde için ayrı kart+tablo vardı — aynı bilgi iki kez. Şimdi tek tablo: satır = hammadde ·
                        renk, sütun = beden, hücre = çıkan (beklenenden azsa "çıkan/beklenen" turuncu), sonda toplam ve beklenen.
                        Aynı hücreye düşen birden çok hareket TOPLANIR (eski düzeltme korunuyor). */}
                    {(() => {
                      const satirlar = {}; const sira = [];
                      const satir = (ad, renk, birim) => {
                        const k = `${ad}|${renk || ""}`;
                        if (!satirlar[k]) { satirlar[k] = { ad, renk: renk || "", birim: birim || "", cikan: {}, beklenen: {} }; sira.push(k); }
                        if (birim && !satirlar[k].birim) satirlar[k].birim = birim;
                        return satirlar[k];
                      };
                      beklenenler.forEach((b) => { const x = satir(b.ad, b.renk, b.birim); x.beklenen[b.beden || ""] = (x.beklenen[b.beden || ""] || 0) + b.toplam; });
                      // ÇIKAN = NET çıkış (v1.744.92): çıkış eksi, artan iadesi (`-İade`) artı yazılır. Eskiden mutlak değer toplanıyordu →
                      // iade çıkışa EKLENİYORDU (10 çıkıp 2 iade edilen 12 görünüyordu).
                      hammaddeGruplari.forEach((g) => g.hareketler.forEach((h) => {
                        const x = satir(g.urunAd, h.renk); x.cikan[h.beden || ""] = (x.cikan[h.beden || ""] || 0) - (Number(h.miktar) || 0);
                      }));
                      if (!sira.length) {
                        const n = prosesReceteSatirSayisi(p.proses);
                        return n > 0
                          ? <div data-uretim-recete-eslesmedi style={{ color: "var(--erp-warn)", fontSize: 11, marginBottom: 8 }}>Güncel reçetede bu proses için {n} satır var ama hiçbiri bu üretimin rengine / bedenine uymuyor — teslimde hammadde düşülmedi. Reçeteyi kontrol edin (Ürün kartı › Reçete); teslim anındaki reçete farklı olabilir.</div>
                          : <div style={{ color: "var(--erp-text-3)", fontSize: 11, marginBottom: 8 }}>Güncel reçetede bu proses için hammadde tanımlı değil; teslimde hammadde düşülmedi.</div>;
                      }
                      const yuv = (v) => Math.round((v || 0) * 1000) / 1000;
                      const bedenler = Array.from(new Set(sira.flatMap((k) => [...Object.keys(satirlar[k].cikan), ...Object.keys(satirlar[k].beklenen)])))
                        .sort((x, y) => (parseFloat(x) || 0) - (parseFloat(y) || 0) || String(x).localeCompare(String(y)));
                      const tekSutun = bedenler.length === 1 && !bedenler[0];
                      const th = { fontSize: 10, color: "var(--erp-text-3)", fontWeight: 700, padding: "3px 6px", textAlign: "center", whiteSpace: "nowrap" };
                      const td = { fontSize: 11, padding: "3px 6px", textAlign: "center", borderTop: "1px solid var(--erp-line-soft)", whiteSpace: "nowrap" };
                      let eksikVar = false;
                      return (
                        <div data-uretim-hammadde-matris style={{ marginBottom: 8, background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 6, overflowX: "auto" }}>
                          <table style={{ borderCollapse: "collapse", minWidth: "100%" }}>
                            <thead><tr>
                              <th style={{ ...th, textAlign: "left" }}>Hammadde · renk</th>
                              {!tekSutun && bedenler.map((bd) => <th key={bd} style={th} className="mono">{bd ? olcuGoster(bd, "Miktar") : "—"}</th>)}
                              <th style={th}>Çıkan</th><th style={th}>Beklenen</th>
                            </tr></thead>
                            <tbody>
                              {sira.map((k) => {
                                const x = satirlar[k];
                                const topC = yuv(Object.values(x.cikan).reduce((t, v) => t + v, 0));
                                const topB = yuv(Object.values(x.beklenen).reduce((t, v) => t + v, 0));
                                const eksik = topB > 0 && topC + 0.0001 < topB;
                                if (eksik) eksikVar = true;
                                return (
                                  <tr key={k} style={kaynakRenkStili("Üretim")}>
                                    <td style={{ ...td, textAlign: "left", fontWeight: 600 }}>{x.ad}{x.renk ? <span style={{ fontWeight: 400, color: "var(--erp-text-2)" }}> · {olcuGoster(x.renk)}</span> : null}</td>
                                    {!tekSutun && bedenler.map((bd) => {
                                      const c = yuv(x.cikan[bd]); const be = yuv(x.beklenen[bd]);
                                      const az = be > 0 && c + 0.0001 < be;
                                      return (
                                        <td key={bd} className="mono" style={{ ...td, fontWeight: 700, color: az ? "var(--erp-warn)" : c ? "var(--erp-text)" : "var(--erp-border)" }}
                                          title={be ? `beklenen ${be}` : undefined}>
                                          {c || be ? (az ? `${c}/${be}` : c) : "—"}
                                        </td>
                                      );
                                    })}
                                    <td className="mono" style={{ ...td, fontWeight: 700, color: eksik ? "var(--erp-warn)" : "var(--erp-primary)" }}>{topC} {x.birim}</td>
                                    <td className="mono" style={{ ...td, color: "var(--erp-text-2)" }}>{topB || "—"}{eksik ? <span style={{ marginLeft: 4, fontSize: 9, fontWeight: 700, color: "var(--erp-warn)" }}>{yuv(topB - topC)} eksik</span> : null}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          {eksikVar && (
                            <div style={{ fontSize: 10, color: "var(--erp-text-3)", marginTop: 4 }}>
                              Eksik: prosesin bir kısmı henüz teslim alınmadı ya da reçete bazı bedenleri kapsamıyor (Ürün kartı › Reçete).
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    {!p.araProsesMi && atamalar.length > 0 && (() => {
                      // TAMAMLANMIŞ bir prosesin atamaları burada, açılan detayda listelenir.
                      // Geri alma düğmesi eskiden YALNIZCA "tamamlanmamış ve sıradaki" adımda
                      // çiziliyordu; bir proses bittiği anda liste kapanıyor ve geri alma yolu
                      // kalmıyordu. Oysa geri alma mantığı (uretimProsesAtamaTeslimGeriAl)
                      // tamamlanmış adımları da destekliyor — eksik olan yalnızca düğmeydi.
                      //
                      // Kural: sonraki adımların hiçbiri başlamamış olmalı. Başlamışsa düğme yerine
                      // SEBEBİ yazılır; düğmeyi gösterip tıklandığında reddetmek, nedenini ancak
                      // deneyince öğreten bir tasarım olurdu.
                      const sonrakilerBaslamamis = prosesIlerleme
                        .slice(i + 1)
                        .every((x) => !x.verildiMi && !x.tamamlandiMi && (!x.atamalar || x.atamalar.length === 0));
                      return (
                        <div style={{ display: "grid", gap: 4 }}>
                          <span style={{ color: "var(--erp-text-2)", fontWeight: 600, fontSize: 11 }}>Atamalar:</span>
                          {atamalar.map((a) => {
                            const personelAdi = ((cariler || []).find((c) => c.id === a.personelId) || {}).unvan || "—";
                            const urun2 = (stok || []).find((s) => s.id === o.urunId);
                            const ucret2 = urun2 && urun2.prosesUcretleri ? (urun2.prosesUcretleri[p.proses] || 0) : 0;
                            return (
                              <div key={a.id} style={{ color: "var(--erp-purple)", fontWeight: 600, fontSize: 11, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                {/* 7a (955): ürün ücreti bu oturuma gizliyse "× 0 ₺ = 0 ₺" basılmaz — gizli ≠ 0 (tamir ücreti atamada; ayrı). */}
                                <span>{personelAdi} · {a.miktar} adet × {!a.tamirMi && urunUcretGizliMi(urun2) ? GIZLI_HUCRE : `${ucret2} ₺ = ${(a.miktar * ucret2).toLocaleString("tr-TR")} ₺`}</span>
                                {a.tamamlandiMi && !fisIptalGizliMi() && (
                                  sonrakilerBaslamamis ? (
                                    <button
                                      className="btn-ghost"
                                      style={{ padding: "2px 8px", fontSize: 10, marginLeft: "auto" }}
                                      title="Bu atamanın teslimini geri alır — düşülen hammadde stoğa döner, işçilik cariden silinir"
                                      data-teslim-geri-al={a.id}
                                      disabled={geriAlKapali || !!teslimOnay}
                                      onClick={(e) => { e.stopPropagation(); teslimOnayAc(p.proses, a.id); }}
                                    >
                                      {geriAlIslemde ? "İşleniyor…" : "Teslimi geri al"}
                                    </button>
                                  ) : (
                                    <span
                                      style={{ marginLeft: "auto", fontSize: 10, fontWeight: 400, color: "var(--erp-text-3)" }}
                                      title="Geri almak için önce sonraki proseslerdeki atamaları geri almalısınız"
                                    >
                                      sonraki proses başladı
                                    </span>
                                  )
                                )}
                                {a.tamamlandiMi && teslimOnayPaneli(p.proses, a.id, `${personelAdi} · ${a.miktar} adet`)}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                    {p.araProsesMi && !fisIptalGizliMi() && prosesIlerleme.slice(i + 1).every((x) => !x.verildiMi && !x.tamamlandiMi && (!x.atamalar || x.atamalar.length === 0)) && (
                      <button
                        className="btn-ghost"
                        style={{ padding: "4px 10px", fontSize: 11, marginTop: 8 }}
                        title="Bu ara prosesin otomatik tamamlanmasını geri alır"
                        data-ara-proses-geri-al={p.proses}
                        disabled={geriAlKapali || !!teslimOnay}
                        onClick={(e) => { e.stopPropagation(); teslimOnayAc(p.proses, null); }}
                      >
                        Bu Ara Prosesi Geri Al
                      </button>
                    )}
                    {p.araProsesMi && teslimOnayPaneli(p.proses, null, "ara proses")}
                  </div>
                );
              })()}
            </div>
          );
        })}
      </div>
            )}

            {/* HAMMADDE İHTİYACI — bu üretimin reçeteye göre tüketeceği malzemeler.
                Prosesler sekmesinde her atamanın altında parça parça görünüyordu; bütünü
                görmek için hepsini açmak gerekiyordu. */}
            {kartSekme === "hammadde" && (() => {
              const urun = (stok || []).find((p2) => p2.id === o.urunId);
              if (!urun || !(urun.recete || []).length) {
                return <div style={{ fontSize: 12, color: "var(--erp-text-3)", padding: "10px 2px" }}>Bu ürünün reçetesi yok.</div>;
              }
              // Reçete × üretim adedi. Beden bazlı satırlar ilgili bedenin adediyle,
              // "Tüm Bedenler" satırları toplam adetle çarpılır.
              const toplamAdet = (o.bedenMiktarlari || []).reduce((t, bm) => t + bm.miktar, 0);
              const index = {};
              const liste = [];
              (urun.recete || [])
                .filter((r) => /* "bu renkte kullanılmaz" (v1.744.102, AÇIK-8): tüketim / ihtiyaç yok */ !r.kullanilmaz && !ambalajKutusuzSatirMi(r, o, stok) && receteSatiriMamulRenginde(r, o.urunId, o.renk, o.renkId))
                .forEach((r) => {
                  const adet = r.mamulBeden === "Tüm Bedenler"
                    ? toplamAdet
                    : ((o.bedenMiktarlari || []).find((bm) => bm.beden === receteSatiriBedenAdi(r, o.urunId, (o.bedenMiktarlari || []).map((y) => y.beden), o.olcuIdleri)) || {}).miktar || 0;
                  if (!adet) return;
                  const etkinRenk = ambalajRengiUygula(r, o, stok);
                  const anahtar = `${r.hammaddeUrunId}|${etkinRenk}|${r.beden}|${r.proses || ""}`;
                  if (!(anahtar in index)) {
                    index[anahtar] = liste.length;
                    liste.push({
                      ad: r.hammaddeAd, renk: etkinRenk, beden: r.beden, proses: r.proses || "",
                      birim: hammaddeBirimi(r.hammaddeUrunId, stok, r.birim), miktar: 0,
                      // HESABIN PARÇALARI: sonuç tek başına doğrulanamıyor. "88 Desi" doğru mu
                      // yanlış mı anlamak için reçetedeki birim miktarı ve üretilen adedi
                      // bilmek gerekiyor; ikisini de taşıyoruz ki ekranda "8 × 11 = 88" yazsın.
                      // `birimMiktar` yalnızca TEK bir reçete satırından geliyorsa anlamlı:
                      // aynı hammadde farklı bedenlerde farklı miktarda kullanılabiliyor, o
                      // durumda tek bir çarpan yoktur ve gösterilmez.
                      birimMiktar: null, adet: 0, satirSayisi: 0,
                    });
                  }
                  const kayit = liste[index[anahtar]];
                  kayit.miktar = stokYuvarla(kayit.miktar + receteTuketimi(r.miktar, adet));
                  kayit.adet += adet;
                  kayit.satirSayisi += 1;
                  // İlk satırda çarpanı al; sonraki satırlar farklı çarpan getirirse iptal et.
                  if (kayit.satirSayisi === 1) kayit.birimMiktar = r.miktar;
                  else if (kayit.birimMiktar !== r.miktar) kayit.birimMiktar = null;
                });
              if (liste.length === 0) {
                return <div style={{ fontSize: 12, color: "var(--erp-text-3)", padding: "10px 2px" }}>Bu renk için reçete satırı yok.</div>;
              }
              // Matris görünümü ayrı bir bileşende: aynı düzen sipariş kartında ve ihtiyaç
              // planlamada da kullanılıyor, üç yerde kopyalanan bir tablo üçe ayrışır.
              return <IhtiyacMatrisi kalemler={liste} tanimlarProsesler={tanimlarProsesler} stok={stok} />;
            })()}

            {/* FİRE VE TAMİR — hangi proseste, kim, kaç çift, hangi sebeple. */}
            {kartSekme === "fire" && (() => {
              const satirlar = [];
              (o.prosesIlerleme || []).forEach((p2) => {
                (p2.atamalar || []).forEach((a) => {
                  const s2 = atamaSonucu(a);
                  const kisi = (cariler || []).find((c) => c.id === a.personelId);
                  s2.hurda.forEach((h) => satirlar.push({ tur: "Hurda", proses: p2.proses, kisi: kisi ? kisi.unvan : "—", beden: h.beden, miktar: h.miktar, sebep: h.sebep || "—" }));
                  s2.tamir.forEach((t) => satirlar.push({ tur: "Tamir", proses: p2.proses, kisi: kisi ? kisi.unvan : "—", beden: t.beden, miktar: t.miktar, sebep: t.sebep || "—" }));
                });
              });
              if (satirlar.length === 0) {
                return <div style={{ fontSize: 12, color: "var(--erp-text-3)", padding: "10px 2px" }}>Bu üretimde fire yok.</div>;
              }
              return (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={{ fontSize: 11, textAlign: "left", padding: "5px 8px", color: "var(--erp-text-2)" }}>TÜR</th>
                        <th style={{ fontSize: 11, textAlign: "left", padding: "5px 8px", color: "var(--erp-text-2)" }}>PROSES</th>
                        <th style={{ fontSize: 11, textAlign: "left", padding: "5px 8px", color: "var(--erp-text-2)" }}>PERSONEL</th>
                        <th style={{ fontSize: 11, textAlign: "center", padding: "5px 8px", color: "var(--erp-text-2)" }}>BEDEN</th>
                        <th style={{ fontSize: 11, textAlign: "right", padding: "5px 8px", color: "var(--erp-text-2)" }}>ADET</th>
                        <th style={{ fontSize: 11, textAlign: "left", padding: "5px 8px", color: "var(--erp-text-2)" }}>SEBEP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {satirlar.map((x, xi) => (
                        <tr key={xi} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                          <td style={{ padding: "6px 8px" }}>
                            <span className="mono" style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: x.tur === "Hurda" ? "#B85C2E22" : "#B8860B22", color: x.tur === "Hurda" ? "var(--erp-warn)" : "#B8860B" }}>
                              {x.tur}
                            </span>
                          </td>
                          <td style={{ fontSize: 12, padding: "6px 8px" }}>{x.proses}</td>
                          <td style={{ fontSize: 12, padding: "6px 8px" }}>{x.kisi}</td>
                          <td className="mono" style={{ fontSize: 12, textAlign: "center", padding: "6px 8px" }}>{x.beden}</td>
                          <td className="mono" style={{ fontSize: 13, fontWeight: 700, textAlign: "right", padding: "6px 8px" }}>{x.miktar}</td>
                          <td style={{ fontSize: 12, color: "var(--erp-text-2)", padding: "6px 8px" }}>{x.sebep}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </>
        );
      })()}
    </div>
  );
}

