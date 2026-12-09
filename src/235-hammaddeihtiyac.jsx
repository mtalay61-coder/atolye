function HammaddeIhtiyacSekmesi({ koliler, kurlar, siparisler, stok, uretim, stokRezervasyonlari, onGoToSiparis, onGoToUrun, onGoToUretim, cariler, onPlanlaHammaddeSatinAlma, sadeceUretimPlanli, aciklamaMetni, bosDurumMetni, hedefHammadde, onHedefTuketildi, showToast }) {
  const [acikHammadde, setAcikHammadde] = useState(null);
  const [sadeceEksik, setSadeceEksik] = useState(true);
  const [arama, setArama] = useState("");
  // Satın alma paneli: aynı anda TEK bir hammadde+renk satırı için açık olur. Panel açıkken girilen
  // miktarlar burada tutulur ("renk::beden" -> string) — böylece kullanıcı ihtiyaçtan farklı (örn.
  // tedarikçinin minimum sipariş adedine yuvarlanmış) bir miktar girebilir.
  // ÇOKLU SEÇİM — aynı tedarikçiden birden fazla hammaddeyi TEK alış siparişinde toplamak için.
  // Anahtar: "urunId|renk|beden". Değer, o hücrenin sipariş edilecek miktarı ve rezervasyon payları.
  // Seçim hücre bazında tutulur (renk satırı bazında değil): kullanıcı bir rengin yalnızca bazı
  // bedenlerini almak isteyebilir ve miktarlar beden başına farklıdır.
  const [topluSecim, setTopluSecim] = useState({});
  const [topluCariId, setTopluCariId] = useState("");

  // Panel BİRDEN ÇOK RENGİ kapsayabiliyor: Depo'dan gelen bir üründe birkaç rengin açığı olabilir
  // ve kullanıcı hepsini tek alış siparişinde istiyor (12 Eylül). Miktar anahtarı zaten
  // "renk::beden" olduğu için tablo yapısı değişmedi, yalnız satırlar renk renk çoğaldı.
  const [satinAlmaPanel, setSatinAlmaPanel] = useState(null); // { hammaddeUrunId, renkler: [...] } | null
  const [satinAlmaMiktarlari, setSatinAlmaMiktarlari] = useState({});
  // REZERVASYONSUZ ALIM ONAYI (4 Aralık, 1.744.132 — kullanıcı: "'hesap kesin değil' durumunda elle rezervasyonsuz alım yapılacaksa
  // bunun sipariş ihtiyacını kapatmadığı kullanıcıya açıkça gösterilsin"; 5 Aralık: "Rezervasyonsuz alım siparişe tahsis oluşturmaz;
  // ancak mal teslim alınıp serbest stoğa girince ihtiyacı karşılayabilir. 'İhtiyacı kapatmaz' ifadesi bu ayrımı anlatsın").
  // Ayrım: SİPARİŞ VERİLİNCE hiçbir siparişe tahsis yok, "yolda" o siparişe sayılmaz → ihtiyaç açık. TESLİM ALININCA mal serbest stoğa
  // girer; çekirdek (056) serbest stoğu tarih sırasıyla paylaştırır → ihtiyacı KARŞILAYABİLİR (hesaplanan pay, ayırma değil). Kesin olmayan satıra elle miktar yazılınca alış ancak bu kutu
  // işaretlenince oluşur; panel her açılışta / kapanışta sıfırlanır (bir önceki onay başka satıra taşınmaz).
  const [rezervasyonsuzOnay, setRezervasyonsuzOnay] = useState(false);
  const [satinAlmaCariId, setSatinAlmaCariId] = useState("");

  const tedarikciler = (cariler || []).filter((c) => c.tip === "Tedarikçi" || c.tip === "Her İkisi");

  // Ham MRP sonucu, her hücre için "bu ihtiyaç için ZATEN sipariş verilmiş mi" bilgisiyle zenginleştirilir.
  // netEksik = gerçek eksik − yoldaki (sipariş verilmiş ama henüz teslim alınmamış) miktar. Bu olmadan
  // ekran, zaten sipariş edilmiş bir hammaddeyi hâlâ "eksik" gösterir ve kullanıcı ikinci kez sipariş verirdi.
  // SERBEST ALIM SATIRLARI.
  //
  // Depo'daki "Satın Al" bir malzeme için bu ekranı açıyor. Ama MRP yalnızca bekleyen satış
  // siparişlerinden doğan ve HENÜZ PLANLANMAMIŞ ihtiyacı listeliyor; Depo ise stok/rezervasyon
  // defterinden "açık" hesaplıyor. Malzemenin Depo'da açığı olup burada karşılığı olmayabilir.
  //
  // Eskiden bu durumda pencere kapanıyordu ("bastım, hiçbir şey açılmadı"). Sonra doğrudan ALIŞ
  // FİŞİ açıldı — o da yanlıştı: kullanıcının ayrımına göre **alış fişi** siparişsiz, doğrudan
  // cariden alımdır; **satın al** ise ALIŞ SİPARİŞİ girer. İkisi aynı ekrana çıkmamalı.
  //
  // Doğrusu: malzemeyi bu ekrana MİKTARSIZ bir satır olarak eklemek. Kullanıcı miktarı kendisi
  // yazıp alış siparişini buradan oluşturuyor — ekranın işi zaten bu.
  //
  // DEPO SATIRI RENK+BEDEN OLARAK GELİYOR (kullanıcı, 12 Eylül: "satın al ile alışta yaptığımızın
  // aynısı olması gerekli, stok zaten belli renk beden vs."). Alış fişindeki kalıbın aynısı
  // (`taslak.kalemler`, 7z-49): Depo satırı bir ürünün BÜTÜN renklerini tek grupta topluyor, o
  // yüzden tek bir `renk` alanı yok. Eskiden düğme `g.renk` gönderiyordu — hep boştu; pencere
  // başlığı "Satın Al: Deri · undefined" çıkıyor, hiçbir varyant eşleşmediği için "bulunamadı"
  // deyip kapanıyordu.
  const serbestSatirlar = [];
  if (hedefHammadde && hedefHammadde.urunId) {
    const hm = (stok || []).find((p) => p.id === hedefHammadde.urunId);
    if (hm) {
      (hedefHammadde.kalemler || [])
        .filter((k) => (Number(k.miktar) || 0) > 0)
        .forEach((k) => {
          // DEPO'DAN GELEN AÇIK MİKTAR (kullanıcı, 7 Eylül: "satın al tuşu da aynı mantıkta").
          // Önce hepsi 0 geliyordu ve kullanıcı Depo'da gördüğü sayıyı buraya elle yazıyordu.
          const acik = Number(k.miktar) || 0;
          const v = (hm.variants || []).find((x) => x.renk === k.renk && x.beden === k.beden) || {};
          serbestSatirlar.push({
            hammaddeUrunId: hm.id, hammaddeAd: hm.ad, renk: k.renk, beden: k.beden,
            birim: hm.birim || "", gereken: acik, kaynaklar: [],
            mevcutStok: v.miktar || 0, minStok: v.minStok || 0,
            alisFiyati: hm.alisFiyati || 0,
            alisFiyatiTL: hammaddeBirimFiyati(hm, k.renk, k.beden, kurlar || {}).tl || 0,
            // `fark` ve `eksikMi` açık miktardan türüyor: satır ancak "eksik" ise satın alma
            // listesine giriyor. Sıfır miktarlı satırı eksik saymak, alınacak bir şey yokken
            // sipariş formu açtırırdı.
            fark: acik > 0 ? -acik : (v.miktar || 0),
            eksikMi: acik > 0,
            eksikMiktar: acik, eksikMaliyet: Math.round(acik * (hammaddeBirimFiyati(hm, k.renk, k.beden, kurlar || {}).tl || 0) * 100) / 100,
            serbestMi: true,   // planlamadan değil, kullanıcının isteğiyle eklendi
          });
        });
    }
  }

  // ORTAK ÇEKİRDEK (Planlama bütünlüğü): ihtiyaç, ayrılan, yoldaki ve net eksik sipariş kartıyla AYNI dağıtımdan (056). Net eksik
  // artık "eksik − bu siparişlere ait bütün yoldaki" (2 hane) değil, çekirdeğin sipariş başına dağıttığı yoldaki düşülmüş net;
  // `satinAlma` yalnız gösterim için (hangi alış fişleri yolda) kalır.
  const mrpSonuclari = mrpHesapla(siparisler || [], stok || [], uretim || [], sadeceUretimPlanli, kurlar || {}, stokRezervasyonlari || [], koliler || []).map((r) => {
    const kaynakIdler = new Set(r.kaynaklar.map((k) => k.siparisId).filter(Boolean));
    const satinAlma = hammaddeSatinAlmaDurumu(r.hammaddeUrunId, r.renk, r.beden, kaynakIdler, siparisler || []);
    const netEksik = r.net != null ? r.net : stokYuvarla(Math.max(0, r.eksikMiktar - satinAlma.yolda));
    return {
      ...r, satinAlma, netEksik,
      netEksikMaliyet: Math.round(netEksik * (r.alisFiyatiTL != null ? r.alisFiyatiTL : (r.alisFiyati || 0)) * 100) / 100,
      // Eksik ama net eksiği kalmamış = tamamı sipariş edilmiş, yolda.
      siparisteMi: r.eksikMi && netEksik === 0 && satinAlma.yolda > 0,
    };
  });
  // Serbest satırlar yalnızca MRP'de KARŞILIĞI OLMAYAN renk/bedenler için eklenir; aynı hücre
  // iki kez listelenirse kullanıcı hangisine miktar yazacağını bilemez.
  serbestSatirlar.forEach((sr) => {
    const varMi = mrpSonuclari.some((r) =>
      r.hammaddeUrunId === sr.hammaddeUrunId && r.renk === sr.renk && r.beden === sr.beden);
    // `satinAlma` nesnesi GERÇEK hesaplayıcıdan alınıyor: alanlarını elle uydurmak, ekranın
    // beklediği bir alanı (ör. `acikFisler`) unutup çalışma anında hata vermeye yol açıyordu.
    if (!varMi) {
      const satinAlma = hammaddeSatinAlmaDurumu(sr.hammaddeUrunId, sr.renk, sr.beden, new Set(), siparisler || []);
      mrpSonuclari.push({ ...sr, satinAlma, netEksik: 0, netEksikMaliyet: 0, siparisteMi: false });
    }
  });

  const q = arama.trim().toLocaleLowerCase("tr-TR");
  const eksikSayisi = mrpSonuclari.filter((r) => r.netEksik > 0).length;
  const yoldaSayisi = mrpSonuclari.filter((r) => r.satinAlma.yolda > 0).length;
  const toplamEksikMaliyet = mrpSonuclari.reduce((s, r) => s + (r.netEksikMaliyet || 0), 0);

  // HESABI KESİN OLMAYAN SATIR OTOMATİK SATIN ALMA / REZERVASYONA GİRMEZ (kullanıcı, 4 Aralık: "hesabı kesin olmayan satırlardan otomatik
  // satın alma/rezervasyon oluşturma"). Eksik bağ (bağlı emir yok, kutu seçilmemiş, proses akışta yok …) varken sayı bir VARSAYIMA dayanır:
  // toplu seçim, panelin ön doldurması ve rezervasyon dağıtımı o satırı atlar. Kullanıcı miktarı panelde elle yazabilir — o zaman alış
  // kalemi REZERVASYONSUZ açılır (hangi siparişe ait olduğu kesin değil) ve satırda nedeni görünür.
  const otomatikPlanlanabilir = (r) => !!r && r.kesin !== false;

  // Bir renk satırının eksik hücrelerini toplu listeye ekler ya da çıkarır.
  function satirSecimDegistir(g, rg, tumBedenler, ekle) {
    const yeni = { ...topluSecim };
    tumBedenler.forEach((b) => {
      const r = rg.bedenIndex[b];
      if (!r || r.netEksik <= 0 || !otomatikPlanlanabilir(r)) return;
      const anahtar = `${g.hammaddeUrunId}|${rg.renk}|${b}`;
      if (!ekle) { delete yeni[anahtar]; return; }
      yeni[anahtar] = {
        hammaddeUrunId: g.hammaddeUrunId,
        hammaddeAd: g.hammaddeAd,
        renk: rg.renk,
        beden: b,
        birim: hammaddeBirimi(r.hammaddeUrunId, stok, r.birim || g.birim),
        miktar: r.netEksik,
        alisFiyati: r.alisFiyati || 0,
        alisFiyatiTL: r.alisFiyatiTL != null ? r.alisFiyatiTL : (r.alisFiyati || 0),
        // Rezervasyon payları seçim anında hesaplanır; kaynak siparişler sonradan değişse bile
        // kullanıcının onayladığı dağıtım korunur.
        rezervasyonlar: hammaddeRezervasyonDagit(r.kaynaklar, r.netEksik),
      };
    });
    setTopluSecim(yeni);
  }

  function topluSecimTemizle() {
    setTopluSecim({});
    setTopluCariId("");
  }

  // Panel iki yerden açılıyor: matristeki "Satın Al" butonu ve Depo'dan gelen hedef. İkinci
  // çağıranın elinde render sırasında kurulan renk grubu yok; bu yüzden başlangıç miktarları
  // renk grubundan DEĞİL, doğrudan MRP sonuçlarından okunuyor. Tek yol olması, iki açılışın
  // zamanla farklı davranmasını engelliyor.
  // Dönüş: hammadde+renk MRP'de bulunduysa true.
  function satinAlmaAc(hammaddeUrunId, renkGirdisi) {
    const renkler = [...new Set((Array.isArray(renkGirdisi) ? renkGirdisi : [renkGirdisi]).filter((x) => x != null))];
    const eslesenler = mrpSonuclari.filter((r) => r.hammaddeUrunId === hammaddeUrunId && renkler.includes(r.renk));
    if (eslesenler.length === 0) return false;
    const baslangic = {};
    eslesenler.forEach((r) => {
      // Depo'dan gelen serbest satırda `netEksik` 0; oradaki açık miktar `eksikMiktar`ta duruyor.
      // İkisinden hangisi doluysa o yazılıyor — kullanıcı Depo'da gördüğü sayıyı yeniden yazmasın.
      const on = r.netEksik > 0 ? r.netEksik : (r.serbestMi ? r.eksikMiktar : 0);
      if (on > 0 && otomatikPlanlanabilir(r)) baslangic[`${r.renk}::${r.beden}`] = String(on);
    });
    setSatinAlmaMiktarlari(baslangic);
    setRezervasyonsuzOnay(false);
    // Hammaddenin kartında varsayılan tedarikçi tanımlıysa hazır gelir — planlama ekranında
    // tedarikçiyi her seferinde listeden bulmak, aynı hammadde hep aynı yerden alınırken
    // gereksiz bir adımdı. Kullanıcı yine değiştirebilir.
    const hm = (stok || []).find((p) => p.id === hammaddeUrunId);
    const varsayilanTed = hm && hm.tedarikciId
      ? (cariler || []).find((c) => c.id === hm.tedarikciId && !c.pasif)
      : null;
    setSatinAlmaCariId(varsayilanTed ? varsayilanTed.id : "");
    setSatinAlmaPanel({ hammaddeUrunId, renkler });
    return true;
  }
  function satinAlmaKapat() {
    setSatinAlmaPanel(null);
    setSatinAlmaMiktarlari({});
    setSatinAlmaCariId("");
    setRezervasyonsuzOnay(false);
  }

  // DEPO'DAN GELEN HEDEF — Depo matrisindeki "Satın Al" butonu buraya düşer. Yeni bir ekran
  // tasarlanmadı; var olan panel açılıyor, böylece satın alma akışı tek yerde kalıyor.
  useEffect(() => {
    if (!hedefHammadde) return;
    const bitir = () => { if (onHedefTuketildi) onHedefTuketildi(); };
    // Süzgeçler hedefi gizleyebilir: arama kutusu doluysa kart hiç çizilmez, panel de görünmez.
    // "Sadece eksikler" yalnızca gerektiğinde kapatılıyor — kullanıcının süzgeç tercihini
    // gereksiz yere bozmamak için.
    // Depo'da açığı olan RENKLER; hiç kalem gelmediyse (eski çağrı biçimi) ürünün tüm renkleri.
    const hedefRenkler = (hedefHammadde.kalemler || []).length > 0
      ? [...new Set(hedefHammadde.kalemler.map((k) => k.renk))]
      : [...new Set(mrpSonuclari.filter((r) => r.hammaddeUrunId === hedefHammadde.urunId).map((r) => r.renk))];
    const eslesenler = mrpSonuclari.filter(
      (r) => r.hammaddeUrunId === hedefHammadde.urunId && hedefRenkler.includes(r.renk)
    );
    if (eslesenler.length === 0) {
      // MRP yalnızca bekleyen satış siparişlerinin ihtiyacını hesaplar. Depo'da açık görünen bir
      // malzemenin burada karşılığı olmayabilir (talep başka yoldan doğmuşsa). Boş ekran
      // göstermek "buton çalışmadı" izlenimi verirdi; sebep söyleniyor.
      // Buraya artık normal şartlarda düşülmüyor: serbest satırlar eklendiği için hedef malzeme
      // her zaman listede oluyor. Yine de malzeme silinmişse bilgi verip kapatıyoruz.
      if (showToast) showToast(`${hedefHammadde.urunAd || "Bu malzeme"} bulunamadı`);
      bitir();
      return;
    }
    // Pencere tek bir malzeme için açıldıysa liste ona daraltılır (arama kutusu hedefin adıyla
    // doldurulur). Kutu görünür kalıyor: kullanıcı temizleyip tüm listeye dönebilir.
    setArama(hedefHammadde.odakla ? (hedefHammadde.urunAd || "") : "");
    if (!eslesenler.some((r) => r.eksikMi)) setSadeceEksik(false);
    satinAlmaAc(hedefHammadde.urunId, hedefRenkler);
    // Uzun listede kart ekranın dışında kalabilir; panel açılıp görünmezse buton çalışmamış sanılır.
    const kartId = `hm-kart-${hedefHammadde.urunId}`;
    setTimeout(() => {
      const el = typeof document !== "undefined" ? document.getElementById(kartId) : null;
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    bitir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hedefHammadde]);

  if (mrpSonuclari.length === 0) {
    return <EmptyState text={bosDurumMetni || "Bekleyen satış siparişi kalemi yok — hesaplanacak bir hammadde ihtiyacı bulunamadı."} />;
  }

  return (
    <div>
      {/* STOK DURUMU MATRİSİ (v1.665.0 — kullanıcı: "şu an görünen stokları matris düzeninde yapalım, sekmeler halinde:
          stoğu olan, stok olmayan, eksik stok vs."). Önce yalnız eksi kayıtlar uzun bir liste hâlinde duruyordu; artık
          bütün ihtiyaç kalemleri sekmelere ayrılıyor ve her sekme hammadde+renk satırı × beden sütunu matrisi. Eksi kaydın
          sebep tahmini (alış girişi yok / reçete fazla düşüyor) "Eksi kayıt" sekmesinde satır altında. */}
      <StokDurumMatrisi satirlar={mrpSonuclari} stok={stok} />

      <div style={{ display: "flex", alignItems: "flex-start", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: "var(--erp-text-2)", maxWidth: 480 }}>
          {aciklamaMetni || (
            <>
              Bekleyen (henüz tam karşılanmamış) satış siparişlerine göre gereken hammadde, mevcut stokla karşılaştırılıyor.
              Satınalmaya planlanmış kalemler hariç tutulur (dışarıdan hazır gelecekleri için); üretime planlanmış kalemlerde
              yalnız KALAN iş sayılır (teslim alınmış beden / proses, açık iş, elle verilen ayrı).
            </>
          )}
          {/* KAPSAM AÇIK (Planlama bütünlüğü): bu ekran sipariş kartı ve rezervasyon deposuyla aynı hesaptan okur (056). */}
          <div data-ihtiyac-kapsam style={{ marginTop: 4 }}>Kapsam: {sadeceUretimPlanli ? IHTIYAC_KAPSAM.mrpUretimPlanli : IHTIYAC_KAPSAM.mrp}</div>
          {mrpSonuclari.some((r) => (r.kapsamNotlari || []).length) && (
            <div data-ihtiyac-siparissiz-emir style={{ marginTop: 4 }}>
              Siparişe bağlı olmayan açık üretim emirleri de sayıldı: {[...new Set(mrpSonuclari.flatMap((r) => r.kapsamNotlari || []))].slice(0, 4).join(" · ")}
            </div>
          )}
          {mrpSonuclari.some((r) => r.kesin === false) && (
            <div data-ihtiyac-kesin-degil style={{ marginTop: 4, color: "var(--erp-warn)", fontWeight: 600 }}>
              Hesap kesin değil ({mrpSonuclari.filter((r) => r.kesin === false).length} hammadde) — bu satırlar toplu seçime ve otomatik rezervasyona girmez:
              {[...new Set(mrpSonuclari.filter((r) => r.kesin === false).flatMap((r) => (r.notlar || []).map((n) => `${r.hammaddeAd}: ${n}`)))].slice(0, 4).map((n, i) => (
                <div key={i} data-ihtiyac-neden style={{ fontWeight: 400 }}>{ihtiyacNedenMetni(n)}</div>
              ))}
            </div>
          )}
        </div>
        <div style={{ marginLeft: "auto", display: "grid", gap: 6, justifyItems: "end" }}>
          <HammaddeDurumLejanti />
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {eksikSayisi > 0 && (
              <span className="mono" style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: "var(--erp-r-pill)", background: "#B85C2E22", color: "var(--erp-warn)" }}>
                {eksikSayisi} hammaddede eksik var
              </span>
            )}
            {yoldaSayisi > 0 && (
              <span className="mono" style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: "var(--erp-r-pill)", background: "#3D6B8A22", color: "var(--erp-info)" }} title="Alış siparişi verilmiş, henüz teslim alınmamış">
                {yoldaSayisi} hammadde siparişte
              </span>
            )}
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: 11, padding: "5px 10px" }}
              onClick={() => setSadeceEksik((v) => !v)}
            >
              {sadeceEksik ? "Tümünü Göster" : "Sadece Eksikleri Göster"}
            </button>
          </div>
          {toplamEksikMaliyet > 0 && (
            <div className="mono" style={{ fontSize: 12, color: "var(--erp-warn)", fontWeight: 700 }}>
              Tahmini satın alma maliyeti (sipariş edilmemiş eksikler): {toplamEksikMaliyet.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺
            </div>
          )}
        </div>
      </div>

      <div style={{ position: "relative", marginBottom: 10, maxWidth: 320 }}>
        <Search size={14} style={{ position: "absolute", left: 9, top: 9, color: "var(--erp-text-3)" }} />
        <input
          value={arama}
          onChange={(e) => setArama(e.target.value)}
          placeholder="Hammadde veya renk ara…"
          style={{ width: "100%", padding: "7px 10px 7px 28px", borderRadius: "var(--erp-r-md)", border: "1px solid var(--erp-line)", background: "var(--erp-panel)", fontSize: 13 }}
        />
        <AramaTemizle deger={arama} onTemizle={() => setArama("")} veri="hammadde-ihtiyac" />
      </div>

      {(() => {
        // ARTIK AYNI HAMMADDE (isim), farklı renklerde bile olsa, AYRI AYRI KARTLARDA tekrar etmiyor —
        // önceki sürüm "Astar · Siyah" ve "Astar · Beyaz" için İKİ AYRI kart gösteriyordu. Şimdi HER
        // HAMMADDE İÇİN TEK BİR KART var; kartın içindeki matriste satırlar = RENK, sütunlar = TÜM
        // bedenlerin (o hammaddenin tüm renklerindeki) birleşimi — sipariş girişi ve diğer matrislerle
        // birebir aynı düzen.
        const grupIndex = {};
        const gruplar = [];
        mrpSonuclari.forEach((r) => {
          const anahtar = r.hammaddeUrunId;
          if (!(anahtar in grupIndex)) {
            grupIndex[anahtar] = gruplar.length;
            gruplar.push({ anahtar, hammaddeUrunId: r.hammaddeUrunId, hammaddeAd: r.hammaddeAd, birim: r.birim, sonuclar: [] });
          }
          gruplar[grupIndex[anahtar]].sonuclar.push(r);
        });

        // Arama ve "sadece eksik" filtreleri hücre (renk+beden) seviyesinde uygulanır — bir grup, EN AZ
        // BİR hücresi filtreyle eşleşiyorsa gösterilir (o zaman içinde SADECE eşleşen hücreler görünür).
        const filtreliGruplar = gruplar
          .map((g) => {
            const eslesenler = g.sonuclar.filter((r) => {
              // "Sadece eksikleri göster" filtresi, HÂLÂ sipariş edilmemiş eksikleri VE sipariş
              // edilip yolda olanları birlikte gösterir — yoldakini gizlemek, kullanıcının "eksikti,
              // nereye gitti?" diye tekrar sipariş vermesine yol açardı.
              if (sadeceEksik && !r.eksikMi) return false;
              if (q && !(g.hammaddeAd.toLocaleLowerCase("tr-TR").includes(q) || r.renk.toLocaleLowerCase("tr-TR").includes(q))) return false;
              return true;
            });
            return { ...g, sonuclar: eslesenler };
          })
          .filter((g) => g.sonuclar.length > 0);

        if (filtreliGruplar.length === 0) return <EmptyState text="Bu filtreyle eşleşen bir hammadde bulunamadı." />;

        return (
          <div style={{ display: "grid", gap: 8 }}>
            {/* TOPLU SATIN ALMA ÇUBUĞU — yalnızca seçim varken görünür ve ekranın üstüne yapışır.
                Seçim yaparken sayfada aşağı inildiğinde çubuğun kaybolması, kaç kalem seçildiğini
                ve nereden sipariş açılacağını görünmez kılardı. */}
            {Object.keys(topluSecim).length > 0 && onPlanlaHammaddeSatinAlma && (() => {
              const secilenler = Object.values(topluSecim);
              const hammaddeSayisi = new Set(secilenler.map((s) => s.hammaddeUrunId)).size;
              const tahminiTutar = Math.round(secilenler.reduce((t, s) => t + s.miktar * (s.alisFiyatiTL != null ? s.alisFiyatiTL : (s.alisFiyati || 0)), 0) * 100) / 100;
              // Aynı hammadde+renk+beden zaten tek anahtar olduğu için kalem birleştirmeye gerek yok.
              return (
                <div
                  style={{
                    position: "sticky", top: 0, zIndex: 30,
                    display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
                    background: "var(--erp-brown)", color: "var(--erp-panel-2)", borderRadius: "var(--erp-r-md)", padding: "10px 14px",
                    boxShadow: "none",
                  }}
                >
                  <Truck size={16} />
                  <span className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
                    {secilenler.length} satır · {hammaddeSayisi} hammadde
                  </span>
                  {tahminiTutar > 0 && (
                    <span className="mono" style={{ fontSize: 12, opacity: 0.85 }}>
                      ~{tahminiTutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺
                    </span>
                  )}

                  <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    {tedarikciler.length > 0 ? (
                      <select
                        value={topluCariId}
                        onChange={(e) => setTopluCariId(e.target.value)}
                        style={{ padding: "6px 8px", fontSize: 12, border: "none", borderRadius: "var(--erp-r-sm)", background: "#fff", color: "var(--erp-text)", minWidth: 170 }}
                      >
                        <option value="">Tedarikçi seçin…</option>
                        {tedarikciler.map((c) => <option key={c.id} value={c.id}>{c.unvan}</option>)}
                      </select>
                    ) : (
                      <span style={{ fontSize: 11 }}>Kayıtlı tedarikçi yok</span>
                    )}
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={!topluCariId}
                      style={{ padding: "6px 12px", fontSize: 12, background: topluCariId ? "var(--erp-primary)" : "#8C6445" }}
                      onClick={() => {
                        const talepler = secilenler.map((s) => ({
                          hammaddeUrunId: s.hammaddeUrunId,
                          hammaddeAd: s.hammaddeAd,
                          renk: s.renk,
                          beden: s.beden,
                          birim: s.birim,
                          miktar: s.miktar,
                          rezervasyonlar: s.rezervasyonlar,
                        }));
                        onPlanlaHammaddeSatinAlma(talepler, topluCariId);
                        topluSecimTemizle();
                      }}
                    >
                      <Check size={13} /> Tek Siparişte Topla
                    </button>
                    <button
                      type="button"
                      onClick={topluSecimTemizle}
                      title="Seçimi temizle"
                      style={{ border: "none", background: "rgba(255,255,255,.15)", color: "var(--erp-panel-2)", borderRadius: "var(--erp-r-sm)", padding: 6, cursor: "pointer", display: "flex" }}
                    >
                      <X size={13} />
                    </button>
                  </span>
                </div>
              );
            })()}
            {filtreliGruplar.map((g) => {
              // Renk bazında satırlara ayır — her renk kendi satırında, bedenler sütun.
              const renkGruplari = [];
              const renkIndex = {};
              g.sonuclar.forEach((r) => {
                if (!(r.renk in renkIndex)) {
                  renkIndex[r.renk] = renkGruplari.length;
                  renkGruplari.push({ renk: r.renk, bedenIndex: {} });
                }
                renkGruplari[renkIndex[r.renk]].bedenIndex[r.beden] = r;
              });
              const tumBedenler = Array.from(new Set(g.sonuclar.map((r) => r.beden)));
              const grupEksikMi = g.sonuclar.some((r) => r.netEksik > 0);
              const grupYoldaVar = g.sonuclar.some((r) => r.satinAlma.yolda > 0);
              const grupToplamEksikMaliyet = g.sonuclar.reduce((s, r) => s + (r.netEksikMaliyet || 0), 0);
              // KART (MALZEME) DURUMU (v1.632.1 — kullanıcı: "Bu renkleri planlamadaki satırlara da uygula"): hücrelerin
              // toplamından, standart yardımcıyla (015 hammaddeDurumuToplu) — kenar ve başlık rozeti bu renkte.
              const grupDurum = hammaddeDurumuToplu(g.sonuclar);
              const grupRenk = HAMMADDE_DURUMLARI[grupDurum].renk;

              return (
                <div key={g.anahtar} id={`hm-kart-${g.hammaddeUrunId}`} data-hm-kart-durum={grupDurum} style={{ background: "#fff", border: `1px solid ${grupRenk}`, borderLeft: `4px solid ${grupRenk}`, borderRadius: "var(--erp-r-md)", padding: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                    {/* Grup başlığındaki kutu: bu hammaddenin TÜM eksik renk/bedenlerini tek
                        hamlede seçer. Çok renkli bir hammaddede satır satır işaretlemek,
                        toplu seçimin kazandırdığı zamanı geri alırdı. */}
                    {onPlanlaHammaddeSatinAlma && grupEksikMi && g.sonuclar.some((r) => r.netEksik > 0 && otomatikPlanlanabilir(r)) && (() => {
                      const eksikHucreler = g.sonuclar.filter((r) => r.netEksik > 0 && otomatikPlanlanabilir(r));
                      const hepsiSecili = eksikHucreler.length > 0 &&
                        eksikHucreler.every((r) => topluSecim[`${g.hammaddeUrunId}|${r.renk}|${r.beden}`]);
                      return (
                        <input
                          type="checkbox"
                          checked={hepsiSecili}
                          onChange={() => {
                            const yeni = { ...topluSecim };
                            eksikHucreler.forEach((r) => {
                              const anahtar = `${g.hammaddeUrunId}|${r.renk}|${r.beden}`;
                              if (hepsiSecili) { delete yeni[anahtar]; return; }
                              yeni[anahtar] = {
                                hammaddeUrunId: g.hammaddeUrunId, hammaddeAd: g.hammaddeAd,
                                renk: r.renk, beden: r.beden, birim: r.birim || g.birim,
                                miktar: r.netEksik, alisFiyati: r.alisFiyati || 0,
                                rezervasyonlar: hammaddeRezervasyonDagit(r.kaynaklar, r.netEksik),
                              };
                            });
                            setTopluSecim(yeni);
                          }}
                          title={hepsiSecili ? "Bu hammaddenin tümünü seçimden çıkar" : "Bu hammaddenin tüm eksiklerini seç"}
                          style={{ cursor: "pointer", accentColor: "var(--erp-brown)" }}
                        />
                      );
                    })()}
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{g.hammaddeAd}</span>
                    <span className="mono" data-hm-kart-durum-rozet={grupDurum} title={HAMMADDE_DURUMLARI[grupDurum].aciklama}
                      style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", border: `1px solid ${grupRenk}`, background: alfaEkle(grupRenk, "1F"), color: grupRenk }}>
                      {HAMMADDE_DURUMLARI[grupDurum].ad}
                    </span>
                    {grupYoldaVar && (
                      <span className="mono" style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: "#3D6B8A22", color: "var(--erp-info)" }}>
                        <Truck size={10} style={{ verticalAlign: -1, marginRight: 3 }} />siparişte
                      </span>
                    )}
                    {grupToplamEksikMaliyet > 0 && (
                      <span className="mono" style={{ fontSize: 11, fontWeight: 700, padding: "2px 9px", borderRadius: "var(--erp-r-pill)", background: "#B85C2E22", color: "var(--erp-warn)", marginLeft: "auto" }}>
                        Toplam eksik: ~{grupToplamEksikMaliyet.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺
                      </span>
                    )}
                    {onGoToUrun && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ fontSize: 11, padding: "3px 8px", marginLeft: grupToplamEksikMaliyet > 0 ? 0 : "auto" }}
                        onClick={() => onGoToUrun(g.hammaddeUrunId)}
                      >
                        Stok kartına git
                      </button>
                    )}
                  </div>
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                      {/* ---- İKİ KATMANLI (GRUPLU) SÜTUN BAŞLIĞI ----
                          Üst katman sütunları anlam gruplarına ayırır: beden kolonları "STOK FARKI"
                          altında, sağdaki iki kolon ise "ÖZET" altında toplanır. Tek katmanlı başlıkta
                          "36 · 37 · 38 · Toplam · Satın Alma" yan yana durunca hangi sayının neyi
                          ölçtüğü ancak tooltip açılarak anlaşılıyordu. */}
                      <thead>
                        <tr>
                          <th style={{ position: "sticky", left: 0, background: "#fff", zIndex: 2 }}></th>
                          <th
                            colSpan={tumBedenler.length}
                            style={{ fontSize: 9, letterSpacing: 0.6, textAlign: "center", padding: "2px 8px 3px", color: "var(--erp-text-2)", fontWeight: 700, borderBottom: "1px solid var(--erp-line-soft)" }}
                          >
                            STOK FARKI (mevcut − gereken)
                          </th>
                          <th
                            colSpan={onPlanlaHammaddeSatinAlma ? 2 : 1}
                            style={{ fontSize: 9, letterSpacing: 0.6, textAlign: "center", padding: "2px 8px 3px", color: "var(--erp-text-2)", fontWeight: 700, borderLeft: "1px dashed var(--erp-line)", borderBottom: "1px solid var(--erp-line-soft)" }}
                          >
                            ÖZET
                          </th>
                        </tr>
                        <tr>
                          <th style={{ fontSize: 10, textAlign: "left", padding: "3px 8px", color: "var(--erp-text-2)", position: "sticky", left: 0, background: "#fff", zIndex: 1 }}>{renkBasligi((stok || []).find((p) => p.id === g.hammaddeUrunId))}</th>
                          {tumBedenler.map((b) => (
                            <th key={b} style={{ fontSize: 11, textAlign: "center", padding: "3px 8px", whiteSpace: "nowrap", fontWeight: 700 }}>{olcuGoster(b, "Miktar")}</th>
                          ))}
                          <th style={{ fontSize: 11, textAlign: "center", padding: "3px 8px", whiteSpace: "nowrap", fontWeight: 700, borderLeft: "1px dashed var(--erp-line)" }}>Toplam</th>
                          {onPlanlaHammaddeSatinAlma && (
                            <th style={{ fontSize: 10, textAlign: "center", padding: "3px 8px", whiteSpace: "nowrap", color: "var(--erp-text-2)" }}>Satın Alma</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {renkGruplari.map((rg) => {
                          const satirToplamFark = Math.round(
                            tumBedenler.reduce((s, b) => s + (rg.bedenIndex[b] ? rg.bedenIndex[b].fark : 0), 0) * 100
                          ) / 100;
                          // Satır (renk) seviyesinde satın alma durumu: bu renkteki TÜM bedenlerin net
                          // eksiği ve yoldaki miktarı toplanır; ilgili açık alış fişleri tekilleştirilir.
                          const satirNetEksik = Math.round(
                            tumBedenler.reduce((s, b) => s + (rg.bedenIndex[b] ? rg.bedenIndex[b].netEksik : 0), 0) * 100
                          ) / 100;
                          const satirYolda = Math.round(
                            tumBedenler.reduce((s, b) => s + (rg.bedenIndex[b] ? rg.bedenIndex[b].satinAlma.yolda : 0), 0) * 100
                          ) / 100;
                          const satirFisIndex = {};
                          tumBedenler.forEach((b) => {
                            const r = rg.bedenIndex[b];
                            if (!r) return;
                            r.satinAlma.acikFisler.forEach((f) => {
                              if (!satirFisIndex[f.alisSiparisId]) satirFisIndex[f.alisSiparisId] = { ...f, payYolda: 0 };
                              satirFisIndex[f.alisSiparisId].payYolda = stokYuvarla(satirFisIndex[f.alisSiparisId].payYolda + f.payYolda);
                            });
                          });
                          const satirAcikFisler = Object.values(satirFisIndex);
                          const panelAcikMi = !!(satinAlmaPanel && satinAlmaPanel.hammaddeUrunId === g.hammaddeUrunId && satinAlmaPanel.renkler.includes(rg.renk));
                          // Bu renk satırının eksik hücrelerinin TAMAMI toplu listede mi?
                          const satirEksikHucreler = tumBedenler
                            .map((b) => rg.bedenIndex[b])
                            .filter((r) => r && r.netEksik > 0 && otomatikPlanlanabilir(r));
                          // Satırın eksiğinin bir kısmı KESİN DEĞİLSE düğme sayıyı öneri gibi göstermez ("~N varsayım", elle alım).
                          const satirVarsayimli = tumBedenler.map((b) => rg.bedenIndex[b]).some((r) => r && r.netEksik > 0 && !otomatikPlanlanabilir(r));
                          const satirTamSecili = satirEksikHucreler.length > 0 &&
                            satirEksikHucreler.every((r) => topluSecim[`${g.hammaddeUrunId}|${rg.renk}|${r.beden}`]);
                          // SATIR DURUMU (v1.632.1): renk satırı da standart renkte — hafif zemin, solda renk şeridi, renk adı
                          // durum renginde. Yapışkan ilk hücrenin zemini opak olmalı (kayan hücreler arkasından görünmesin).
                          const satirDurum = hammaddeDurumuToplu(tumBedenler.map((b) => rg.bedenIndex[b]).filter(Boolean));
                          const satirRenk = HAMMADDE_DURUMLARI[satirDurum].renk;
                          const satirZemin = `color-mix(in srgb, ${satirRenk} 8%, #fff)`;
                          return (
                            <tr key={rg.renk} data-hm-satir-durum={satirDurum} style={{ borderTop: "1px solid var(--erp-line-soft)", background: satirZemin }}>
                              <td title={HAMMADDE_DURUMLARI[satirDurum].ad} style={{ fontSize: 11, fontWeight: 700, padding: "5px 8px", whiteSpace: "nowrap", position: "sticky", left: 0, background: satirZemin, zIndex: 1,
                                color: satirRenk, boxShadow: `inset 3px 0 0 ${satirRenk}` }}>{rg.renk}</td>
                              {tumBedenler.map((b) => {
                                const r = rg.bedenIndex[b];
                                if (!r) return <td key={b}></td>;
                                const anahtar = `${g.anahtar}::${rg.renk}::${b}`;
                                const acikMi = acikHammadde === anahtar;
                                // Üç durum: yeterli (yeşil) / eksik ve sipariş edilmemiş (turuncu) /
                                // eksik ama tamamı sipariş edilmiş, yolda (mavi).
                                // Ortak standart (015 HAMMADDE_DURUMLARI, v1.632.0) — sipariş kartıyla aynı.
                                const durumRenk = HAMMADDE_DURUMLARI[hammaddeDurumu(r.eksikMi ? r.eksikMiktar : 0, r.satinAlma.yolda)].renk;
                                return (
                                  <td key={b} style={{ padding: "3px 6px", textAlign: "center" }}>
                                    <button
                                      type="button"
                                      onClick={() => setAcikHammadde(acikMi ? null : anahtar)}
                                      className="mono"
                                      style={{
                                        fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: "var(--erp-r-pill)", border: acikMi ? "1.5px solid" : "1px solid",
                                        borderColor: durumRenk,
                                        background: alfaEkle(durumRenk, "22"), color: durumRenk,
                                        cursor: "pointer", whiteSpace: "nowrap",
                                      }}
                                      title={
                                        `Gereken: ${r.gereken} · Stok: ${r.mevcutStok}` +
                                        // STOK BİLİNMİYOR: kayıt eksiye düşmüş. Sayı SIFIR
                                        // sayılarak hesaplandı; gerçek miktar sayımla bulunmalı.
                                        (r.stokBilinmiyor
                                          ? ` · ⚠ STOK KAYDI EKSİ (${r.hamStok}) — gerçek miktar BİLİNMİYOR. Hesapta 0 kabul edildi; önce sayım yapıp giriş fişini kesin.`
                                          : "") +
                                        (r.eksiStoktan ? " · Bu satır siparişten değil, stok kaydının eksiye düşmesinden geliyor" : "") +
                                        (r.satinAlma.yolda > 0 ? ` · Yolda (sipariş edilmiş): ${r.satinAlma.yolda}` : "") +
                                        (r.satinAlma.teslimAlinan > 0 ? ` · Teslim alınmış: ${r.satinAlma.teslimAlinan}` : "") +
                                        // Kesin olmayan satırda sayı VARSAYIMA dayanır: "sipariş edilmemiş eksik" diye kesin öneri gibi yazılmaz.
                                        (r.netEksik > 0 ? (otomatikPlanlanabilir(r)
                                          ? ` · Hâlâ sipariş edilmemiş eksik: ${r.netEksik}`
                                          : ` · Varsayımsal eksik ~${r.netEksik} — hesap kesin değil, satın alma önerisi DEĞİLDİR`) : "")
                                      }
                                    >
                                      {r.eksikMi ? `−${Math.abs(r.fark)}` : `+${r.fark}`}
                                      {/* SAYIM İŞARETİ — rakamın güvenilmez olduğu ekranda
                                          görünmeli, yalnız ipucunda değil. Sayı veriliyor ki iş
                                          tıkanmasın; bu işaret onun neye dayandığını söylüyor. */}
                                      {r.stokBilinmiyor && <span title="Stok kaydı eksi — sayım gerekli" style={{ marginLeft: 3 }}>⚠</span>}
                                      {r.satinAlma.yolda > 0 && <Truck size={9} style={{ verticalAlign: -1, marginLeft: 3 }} />}
                                    </button>
                                  </td>
                                );
                              })}
                              <td className="mono" style={{ padding: "3px 8px", textAlign: "center", fontSize: 11, fontWeight: 700, borderLeft: "1px dashed var(--erp-line)", color: satirToplamFark < 0 ? "var(--erp-warn)" : "var(--erp-primary)" }}>
                                {satirToplamFark < 0 ? `−${Math.abs(satirToplamFark)}` : `+${satirToplamFark}`}
                              </td>
                              {onPlanlaHammaddeSatinAlma && (
                                <td style={{ padding: "3px 8px", borderLeft: "1px dashed var(--erp-line)", whiteSpace: "nowrap" }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: 4, justifyContent: "flex-end" }}>
                                    {satirAcikFisler.map((f) => (
                                      <button
                                        key={f.alisSiparisId}
                                        type="button"
                                        onClick={() => onGoToSiparis && onGoToSiparis(f.alisSiparisId)}
                                        className="mono"
                                        title={`${f.alisSiparisNo} · ${f.durum} — bu renk için yolda: ${f.payYolda}. Alış siparişine gitmek için tıklayın.`}
                                        style={{
                                          fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: "var(--erp-r-pill)",
                                          border: `1px solid ${f.durum === "Kısmi Teslim" ? "#C9A063" : "#7FA3BE"}`,
                                          background: f.durum === "Kısmi Teslim" ? "#C97B3D1A" : "#3D6B8A1A",
                                          color: f.durum === "Kısmi Teslim" ? "var(--erp-warn)" : "var(--erp-info)",
                                          cursor: "pointer",
                                        }}
                                      >
                                        <Truck size={9} style={{ verticalAlign: -1, marginRight: 2 }} />
                                        {f.alisSiparisNo} · {f.payYolda}
                                        {f.durum === "Kısmi Teslim" ? " (kısmi)" : ""}
                                      </button>
                                    ))}
                                    {/* Çoklu seçim kutusu: bu renk satırındaki eksik bedenleri toplu
                                        listeye ekler/çıkarır. Aynı tedarikçiden birden fazla hammadde
                                        alınacağında her satır için ayrı sipariş açmak yerine hepsi tek
                                        siparişte toplanır. */}
                                    {/* Kesin olmayan hücre toplu seçime girmez: satırda seçilebilir (kesin) eksik yoksa kutu da yok. */}
                                    {satirNetEksik > 0 && satirEksikHucreler.length > 0 && (
                                      <input
                                        type="checkbox"
                                        checked={satirTamSecili}
                                        onChange={() => satirSecimDegistir(g, rg, tumBedenler, !satirTamSecili)}
                                        title={satirTamSecili ? "Toplu listeden çıkar" : "Toplu satın alma listesine ekle"}
                                        style={{ cursor: "pointer", accentColor: "var(--erp-brown)" }}
                                      />
                                    )}
                                    {satirNetEksik > 0 ? (
                                      <button
                                        type="button"
                                        onClick={() => (panelAcikMi ? satinAlmaKapat() : satinAlmaAc(g.hammaddeUrunId, [rg.renk]))}
                                        className="mono"
                                        data-satinal-satir={satirVarsayimli ? "varsayim" : "kesin"}
                                        title={satirVarsayimli
                                          ? `${rg.renk}: eksiğin bir kısmı varsayımla hesaplandı (hesap kesin değil) — ~${satirNetEksik} ${g.birim || ""} satın alma önerisi DEĞİLDİR; pencere kesin olmayan satırın miktarını yazmaz`
                                          : `${rg.renk} için sipariş edilmemiş eksik: ${satirNetEksik} ${g.birim || ""}`}
                                        style={{
                                          fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: "var(--erp-r-md)",
                                          border: `1px solid ${panelAcikMi ? "var(--erp-brown)" : "#C9A063"}`,
                                          background: panelAcikMi ? "var(--erp-brown)" : "#E1611F1A",
                                          color: panelAcikMi ? "#fff" : "var(--erp-brown)", cursor: "pointer",
                                        }}
                                      >
                                        {panelAcikMi ? "Kapat" : satirVarsayimli ? `Satın Al (elle) · ~${satirNetEksik} varsayım` : `Satın Al · ${satirNetEksik}`}
                                      </button>
                                    ) : satirYolda > 0 ? null : (
                                      <span style={{ fontSize: 10, color: "var(--erp-text-3)" }}>—</span>
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                      {/* ---- DİPNOT TOPLAM SATIRI ----
                          Bir hammaddenin birden çok rengi varsa, beden bazlı toplam farkı görmek için
                          satırları gözle toplamak gerekiyordu. Sütun toplamları burada, sabit olarak
                          durur; yanındaki iki hücre de tüm renkler için net eksik ve yolda miktarını
                          verir — yani "bu hammaddeden ne kadar almam gerekiyor" tek bakışta okunur. */}
                      {renkGruplari.length > 1 && (() => {
                        const sutunToplam = (b) =>
                          stokYuvarla(renkGruplari.reduce((s, rgx) => s + (rgx.bedenIndex[b] ? rgx.bedenIndex[b].fark : 0), 0));
                        const genelFark = stokYuvarla(tumBedenler.reduce((s, b) => s + sutunToplam(b), 0));
                        const genelNetEksik = stokYuvarla(g.sonuclar.reduce((s, r) => s + r.netEksik, 0));
                        const genelYolda = stokYuvarla(g.sonuclar.reduce((s, r) => s + r.satinAlma.yolda, 0));
                        return (
                          <tfoot>
                            <tr style={{ borderTop: "2px solid var(--erp-line)", background: "var(--erp-panel)" }}>
                              <td style={{ fontSize: 10, fontWeight: 700, padding: "5px 8px", color: "var(--erp-text-2)", whiteSpace: "nowrap", position: "sticky", left: 0, background: "var(--erp-panel)", zIndex: 1 }}>
                                TÜM RENKLER
                              </td>
                              {tumBedenler.map((b) => {
                                const t = sutunToplam(b);
                                return (
                                  <td key={b} className="mono" style={{ fontSize: 11, fontWeight: 700, textAlign: "center", padding: "5px 8px", color: t < 0 ? "var(--erp-warn)" : "var(--erp-primary)" }}>
                                    {t < 0 ? `−${Math.abs(t)}` : `+${t}`}
                                  </td>
                                );
                              })}
                              <td className="mono" style={{ fontSize: 11, fontWeight: 700, textAlign: "center", padding: "5px 8px", borderLeft: "1px dashed var(--erp-line)", color: genelFark < 0 ? "var(--erp-warn)" : "var(--erp-primary)" }}>
                                {genelFark < 0 ? `−${Math.abs(genelFark)}` : `+${genelFark}`}
                              </td>
                              {onPlanlaHammaddeSatinAlma && (
                                <td className="mono" style={{ fontSize: 10, textAlign: "right", padding: "5px 8px", whiteSpace: "nowrap" }}>
                                  {genelNetEksik > 0 && <span style={{ color: "var(--erp-warn)", fontWeight: 700 }}>al: {genelNetEksik}</span>}
                                  {genelNetEksik > 0 && genelYolda > 0 && <span style={{ color: "var(--erp-border)" }}> · </span>}
                                  {genelYolda > 0 && <span style={{ color: "var(--erp-info)", fontWeight: 700 }}>yolda: {genelYolda}</span>}
                                  {genelNetEksik === 0 && genelYolda === 0 && <span style={{ color: "var(--erp-border)" }}>—</span>}
                                </td>
                              )}
                            </tr>
                          </tfoot>
                        );
                      })()}
                    </table>
                  </div>

                  {/* ---- HAMMADDE SATIN ALMA PANELİ ----
                      Matristeki "Satın Al" butonuna basıldığında, o hammadde+renk için açılır. Her beden
                      ayrı bir satırdır; varsayılan miktar NET eksiktir (yoldakiler düşülmüş). Kullanıcı
                      miktarı değiştirebilir — girilen miktar, o hücreyi talep eden satış siparişlerine
                      TÜKETİM ORANINDA otomatik dağıtılır ve rezervasyon olarak alış kalemine yazılır. */}
                  {onPlanlaHammaddeSatinAlma && satinAlmaPanel && satinAlmaPanel.hammaddeUrunId === g.hammaddeUrunId && (() => {
                    // Panel birden çok rengi kapsayabiliyor (12 Eylül). Satırlar renk × beden.
                    const seciliRenkler = renkGruplari.filter((x) => satinAlmaPanel.renkler.includes(x.renk));
                    if (seciliRenkler.length === 0) return null;
                    const cokRenk = seciliRenkler.length > 1;
                    const satirlar = seciliRenkler.flatMap((rg) => tumBedenler
                      .map((b) => rg.bedenIndex[b])
                      .filter(Boolean)
                      .map((r) => {
                        const anahtar = `${rg.renk}::${r.beden}`;
                        const miktar = stokYuvarla(parseFloat(satinAlmaMiktarlari[anahtar]) || 0);
                        return { r, renk: rg.renk, anahtar, miktar, rezervasyonlar: otomatikPlanlanabilir(r) ? hammaddeRezervasyonDagit(r.kaynaklar, miktar) : [] };
                      }));
                    const secilenler = satirlar.filter((x) => x.miktar > 0);
                    // Elle miktar yazılmış KESİN OLMAYAN satırlar: rezervasyonsuz alınır, hiçbir siparişin ihtiyacını kapatmaz.
                    const rezervasyonsuzlar = secilenler.filter((x) => !otomatikPlanlanabilir(x.r));
                    const toplamMiktar = stokYuvarla(secilenler.reduce((s, x) => s + x.miktar, 0));
                    const tahminiTutar = Math.round(secilenler.reduce((s, x) => s + x.miktar * (x.r.alisFiyati || 0), 0) * 100) / 100;

                    // Rezervasyon özeti: seçilen TÜM bedenlerin payları, satış siparişi bazında birleştirilir.
                    const rezOzetIndex = {};
                    secilenler.forEach((x) =>
                      x.rezervasyonlar.forEach((rz) => {
                        if (!rezOzetIndex[rz.siparisId]) rezOzetIndex[rz.siparisId] = { siparisId: rz.siparisId, siparisNo: rz.siparisNo, miktar: 0 };
                        rezOzetIndex[rz.siparisId].miktar = stokYuvarla(rezOzetIndex[rz.siparisId].miktar + rz.miktar);
                      })
                    );
                    const rezOzeti = Object.values(rezOzetIndex).sort((a, b) => b.miktar - a.miktar);

                    return (
                      <div style={{ marginTop: 10, borderTop: "2px solid #E1611F", paddingTop: 10, background: "var(--erp-panel)", margin: "10px -10px -10px", padding: "10px 10px 12px", borderRadius: "0 0 8px 8px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                          <Truck size={14} color="var(--erp-brown)" />
                          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text)" }}>
                            Hammadde Satın Alma — {g.hammaddeAd} · {cokRenk ? `${seciliRenkler.length} ${renkBasligi((stok || []).find((p) => p.id === g.hammaddeUrunId)).toLocaleLowerCase("tr-TR")}` : seciliRenkler[0].renk}
                          </span>
                          <button type="button" className="btn-ghost" style={{ fontSize: 10, padding: "3px 8px", marginLeft: "auto" }} onClick={satinAlmaKapat}>
                            <X size={11} /> Kapat
                          </button>
                        </div>

                        <div style={{ overflowX: "auto", marginBottom: 8 }}>
                          <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                            <thead>
                              <tr>
                                {cokRenk && <th style={{ fontSize: 10, textAlign: "left", padding: "3px 8px", color: "var(--erp-text-2)" }}>{renkBasligi((stok || []).find((p) => p.id === g.hammaddeUrunId))}</th>}
                                <th style={{ fontSize: 10, textAlign: "left", padding: "3px 8px", color: "var(--erp-text-2)" }}>Beden</th>
                                <th style={{ fontSize: 10, textAlign: "center", padding: "3px 8px", color: "var(--erp-text-2)" }}>Gereken</th>
                                <th style={{ fontSize: 10, textAlign: "center", padding: "3px 8px", color: "var(--erp-text-2)" }}>Stok</th>
                                <th style={{ fontSize: 10, textAlign: "center", padding: "3px 8px", color: "var(--erp-text-2)" }}>Yolda</th>
                                <th style={{ fontSize: 10, textAlign: "center", padding: "3px 8px", color: "var(--erp-warn)", fontWeight: 700 }}>Net Eksik</th>
                                <th style={{ fontSize: 10, textAlign: "center", padding: "3px 8px", color: "var(--erp-text)", fontWeight: 700 }}>Sipariş Edilecek</th>
                                <th style={{ fontSize: 10, textAlign: "left", padding: "3px 8px", color: "var(--erp-text-2)" }}>Rezervasyon (satış siparişi payları)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {satirlar.map((x) => (
                                <tr key={x.anahtar} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                                  {cokRenk && <td style={{ fontSize: 11, fontWeight: 700, padding: "4px 8px", whiteSpace: "nowrap" }}>{x.renk}</td>}
                                  <td style={{ fontSize: 11, fontWeight: 700, padding: "4px 8px", whiteSpace: "nowrap" }}>{x.r.beden}</td>
                                  <td className="mono" style={{ fontSize: 11, textAlign: "center", padding: "4px 8px" }}>{x.r.gereken}</td>
                                  <td className="mono" style={{ fontSize: 11, textAlign: "center", padding: "4px 8px" }}>{x.r.mevcutStok}</td>
                                  <td className="mono" style={{ fontSize: 11, textAlign: "center", padding: "4px 8px", color: x.r.satinAlma.yolda > 0 ? "var(--erp-info)" : "var(--erp-border)" }}>
                                    {x.r.satinAlma.yolda > 0 ? x.r.satinAlma.yolda : "—"}
                                  </td>
                                  {/* VARSAYIMSAL MİKTAR (kesin olmayan satır): soluk, "~" ve "varsayım" yazılı — kesin satın alma önerisi gibi
                                      turuncu kalın sayı gösterilmez. */}
                                  {!otomatikPlanlanabilir(x.r) && x.r.netEksik > 0 ? (
                                    <td className="mono" data-satinalma-varsayim style={{ fontSize: 10, textAlign: "center", padding: "4px 8px", color: "var(--erp-text-3)", fontStyle: "italic", whiteSpace: "nowrap" }}
                                      title="Hesap kesin değil — bu sayı eksik bağ yerine konan varsayımla hesaplandı; satın alma önerisi DEĞİLDİR">
                                      ~{x.r.netEksik} varsayım
                                    </td>
                                  ) : (
                                  <td className="mono" style={{ fontSize: 11, textAlign: "center", padding: "4px 8px", fontWeight: 700, color: x.r.netEksik > 0 ? "var(--erp-warn)" : "var(--erp-primary)" }}>
                                    {x.r.netEksik > 0 ? x.r.netEksik : "—"}
                                  </td>
                                  )}
                                  <td style={{ padding: "3px 8px", textAlign: "center" }}>
                                    <input
                                      type="number" min="0" step="0.01"
                                      value={satinAlmaMiktarlari[x.anahtar] ?? ""}
                                      onChange={(e) => setSatinAlmaMiktarlari({ ...satinAlmaMiktarlari, [x.anahtar]: e.target.value })}
                                      className="mono"
                                      placeholder="0"
                                      style={{ width: 72, padding: "4px 5px", textAlign: "center", fontSize: 12, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", background: "#fff" }}
                                    />
                                  </td>
                                  <td style={{ padding: "4px 8px" }}>
                                    {!otomatikPlanlanabilir(x.r) ? (
                                      <div data-satinalma-kesin-degil style={{ fontSize: 10, color: "var(--erp-warn)", lineHeight: 1.5, maxWidth: 360 }}>
                                        <b style={{ display: "block" }}>Hesap kesin değil — önerilmedi, rezervasyon yapılmaz.</b>
                                        {(x.r.notlar || []).slice(0, 3).map((n, i) => <div key={i}>{ihtiyacNedenMetni(n)}</div>)}
                                        {x.miktar > 0 && (
                                          <div data-satinalma-rezervasyonsuz-satir style={{ fontWeight: 700, marginTop: 2 }}>
                                            Elle {x.miktar} yazıldı → rezervasyonsuz alım: siparişe tahsis edilmez; mal gelene dek ihtiyaç açık kalır.
                                          </div>
                                        )}
                                      </div>
                                    ) : x.rezervasyonlar.length === 0 ? (
                                      <span style={{ fontSize: 10, color: "var(--erp-border)" }}>—</span>
                                    ) : (
                                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                                        {x.rezervasyonlar.map((rz) => (
                                          <span key={rz.siparisId} className="mono" style={{ fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: "var(--erp-r-pill)", background: "#9C3D3D1A", color: "#9C3D3D", border: "1px solid #C99A9A" }}>
                                            {rz.siparisNo}: {rz.miktar}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {rezOzeti.length > 0 && (
                          <div style={{ fontSize: 10, color: "var(--erp-text-2)", marginBottom: 8, lineHeight: 1.6 }}>
                            <b>Bu alış şu satış siparişlerine rezerve edilecek:</b>{" "}
                            {rezOzeti.map((rz, i) => (
                              <span key={rz.siparisId}>
                                <button
                                  type="button"
                                  onClick={() => onGoToSiparis && onGoToSiparis(rz.siparisId)}
                                  className="mono"
                                  style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--erp-info)", fontWeight: 700, fontSize: 10 }}
                                >
                                  {rz.siparisNo}
                                </button>
                                <span className="mono"> ({rz.miktar} {g.birim})</span>
                                {i < rezOzeti.length - 1 ? " · " : ""}
                              </span>
                            ))}
                            {rezOzeti.length > 1 && (
                              <div style={{ marginTop: 3, color: "var(--erp-text-3)" }}>
                                Paylar, her siparişin bu hammaddeyi tüketim oranına göre dağıtıldı. Teslim alındığında
                                hammadde ortak stoğa girer; rezervasyon kaydı "bu alış hangi siparişler için yapıldı"
                                sorusunu izlenebilir tutar.
                              </div>
                            )}
                          </div>
                        )}

                        {rezervasyonsuzlar.length > 0 && (
                          <div data-satinalma-rezervasyonsuz style={{ fontSize: 11, lineHeight: 1.55, color: "var(--erp-text)", background: "#C2410C14", border: "1px solid var(--erp-warn)", borderRadius: "var(--erp-r-sm)", padding: "8px 10px", marginBottom: 8 }}>
                            <b style={{ display: "block", color: "var(--erp-warn)" }}>
                              Rezervasyonsuz alım — siparişe TAHSİS OLUŞTURMAZ ({rezervasyonsuzlar.map((x) => `${[x.renk, x.r.beden].filter(Boolean).join(" ")}: ${x.miktar} ${g.birim}`).join(", ")})
                            </b>
                            <div><b>Sipariş verilince:</b> bu satırların hesabı kesin değil; alış hiçbir siparişe ayrılmaz ve siparişin "yolda"sına sayılmaz — sipariş ekranında ve Planlama'da ihtiyaç AÇIK kalır.</div>
                            <div><b>Teslim alınınca:</b> mal serbest stoğa girer ve ihtiyacı serbest stoktan KARŞILAYABİLİR (siparişler arasında tarih sırasıyla paylaşılan hesap; ayırma değildir, stok başka siparişe de gidebilir).</div>
                            <div>Kesin tahsis için önce eksik bağı tamamlayın; gerçek ayırma rezervasyon işlemiyle yapılır.</div>
                            <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, fontWeight: 700, cursor: "pointer" }}>
                              <input type="checkbox" data-satinalma-rezervasyonsuz-onay checked={rezervasyonsuzOnay} onChange={(e) => setRezervasyonsuzOnay(e.target.checked)} />
                              Anladım: tahsissiz alınsın; mal teslim alınana dek sipariş ihtiyacı açık kalsın
                            </label>
                          </div>
                        )}

                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          {tedarikciler.length > 0 ? (
                            <>
                              <span style={{ fontSize: 11, color: "var(--erp-text-2)" }}>Tedarikçi:</span>
                              <select
                                value={satinAlmaCariId}
                                onChange={(e) => setSatinAlmaCariId(e.target.value)}
                                style={{ padding: "5px 7px", fontSize: 12, border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-sm)", background: "#fff", minWidth: 170 }}
                              >
                                <option value="">Tedarikçi seçin…</option>
                                {tedarikciler.filter((c) => !c.pasif).map((c) => <option key={c.id} value={c.id}>{c.unvan}</option>)}
                              </select>
                              {/* Tedarikçi kodu (v1.744.370): seçilen tedarikçi hammaddenin kartındaki tedarikçiyse. */}
                              <TedarikciKoduRozeti kod={tedarikciKoduAlis((stok || []).find((p) => p.id === g.hammaddeUrunId), satinAlmaCariId)} />
                            </>
                          ) : (
                            <span style={{ fontSize: 11, color: "var(--erp-warn)" }}>Kayıtlı tedarikçi yok — önce Cari ekranından ekleyin.</span>
                          )}

                          {toplamMiktar > 0 && (
                            <span className="mono" style={{ fontSize: 11, color: "var(--erp-text)", fontWeight: 700 }}>
                              Toplam: {toplamMiktar} {g.birim}
                              {tahminiTutar > 0 && ` · ~${tahminiTutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺`}
                            </span>
                          )}

                          <button
                            className="btn-primary"
                            style={{ padding: "6px 12px", fontSize: 11, marginLeft: "auto" }}
                            disabled={toplamMiktar <= 0 || !satinAlmaCariId || (rezervasyonsuzlar.length > 0 && !rezervasyonsuzOnay)}
                            title={rezervasyonsuzlar.length > 0 && !rezervasyonsuzOnay ? "Kesin olmayan satıra miktar yazıldı — önce rezervasyonsuz alım uyarısını onaylayın" : undefined}
                            onClick={() => {
                              if (rezervasyonsuzlar.length > 0 && !rezervasyonsuzOnay) return;   // düğme kapalı olsa da çift güvence
                              const talepler = secilenler.map((x) => ({
                                hammaddeUrunId: g.hammaddeUrunId,
                                hammaddeAd: g.hammaddeAd,
                                renk: x.renk,
                                beden: x.r.beden,
                                birim: x.r.birim || g.birim,
                                miktar: x.miktar,
                                rezervasyonlar: x.rezervasyonlar,
                              }));
                              if (talepler.length === 0) return;
                              onPlanlaHammaddeSatinAlma(talepler, satinAlmaCariId);
                              satinAlmaKapat();
                            }}
                          >
                            <Truck size={12} /> Alış Siparişi Oluştur
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {renkGruplari.map((rg) =>
                    Object.keys(rg.bedenIndex).map((b) => {
                      const anahtar = `${g.anahtar}::${rg.renk}::${b}`;
                      if (acikHammadde !== anahtar) return null;
                      const r = rg.bedenIndex[b];
                      return (
                        <div key={anahtar} style={{ marginTop: 10, borderTop: "1px dashed var(--erp-line-soft)", paddingTop: 8 }}>
                          <div style={{ fontSize: 11, color: "var(--erp-text-2)", fontWeight: 600, marginBottom: 6 }}>
                            {rg.renk} · Beden {b} — Gereken: {r.gereken} {r.birim} · Stok: {r.mevcutStok} {r.birim} — bu ihtiyaca katkı sağlayan sipariş kalemleri:
                          </div>
                          {(() => {
                            // Aynı hammadde renk+bedeni, FARKLI mamul renk/bedenlerinden (örn. Kırmızı 36,
                            // Kırmızı 37, Siyah 36...) talep alabilir — matris formatında (satır = sipariş+
                            // ürün+renk, sütun = mamul bedeni) gösterilir.
                            const satirGruplari = [];
                            const satirIndex = {};
                            r.kaynaklar.forEach((k) => {
                              const sanahtar = `${k.siparisId}__${k.urunAd}__${k.kalemRenk}`;
                              if (!(sanahtar in satirIndex)) {
                                satirIndex[sanahtar] = satirGruplari.length;
                                satirGruplari.push({ anahtar: sanahtar, siparisId: k.siparisId, siparisNo: k.siparisNo, urunAd: k.urunAd, renk: k.kalemRenk, bedenler: {}, uretimSiparisNo: k.uretimSiparisNo });
                              }
                              satirGruplari[satirIndex[sanahtar]].bedenler[k.kalemBeden] = k.adet;
                            });
                            const tumMamulBedenler = Array.from(new Set(r.kaynaklar.map((k) => k.kalemBeden)));
                            return (
                              <div style={{ overflowX: "auto" }}>
                                <table style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
                                  <thead>
                                    <tr>
                                      <th style={{ fontSize: 10, textAlign: "left", padding: "3px 8px", color: "var(--erp-text-2)", position: "sticky", left: 0, background: "#fff", zIndex: 1 }}>Sipariş / Ürün / Renk</th>
                                      {tumMamulBedenler.map((mb) => (
                                        <th key={mb} style={{ fontSize: 10, textAlign: "center", padding: "3px 8px", color: "var(--erp-text-2)", whiteSpace: "nowrap" }}>{mb}</th>
                                      ))}
                                      <th style={{ fontSize: 10, textAlign: "center", padding: "3px 8px", color: "var(--erp-text-2)", whiteSpace: "nowrap", fontWeight: 700, borderLeft: "1px dashed var(--erp-line)" }}>Toplam</th>
                                      {onGoToUretim && <th style={{ fontSize: 10, padding: "3px 8px" }}></th>}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {satirGruplari.map((sg) => {
                                      const satirToplami = stokYuvarla(tumMamulBedenler.reduce((s, mb) => s + (sg.bedenler[mb] || 0), 0));
                                      return (
                                        <tr key={sg.anahtar} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                                          <td style={{ padding: "5px 8px", position: "sticky", left: 0, background: "#fff", zIndex: 1 }}>
                                            <button
                                              type="button"
                                              onClick={() => onGoToSiparis && onGoToSiparis(sg.siparisId)}
                                              className="mono"
                                              style={{
                                                display: "flex", alignItems: "center", gap: 6, fontSize: 11, textAlign: "left",
                                                background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--erp-info)", whiteSpace: "nowrap",
                                              }}
                                            >
                                              <ArrowRight size={11} />
                                              <span style={{ fontWeight: 700 }}>{sg.siparisNo}</span>
                                              <span style={{ color: "var(--erp-text)" }}>{sg.urunAd} · {sg.renk}</span>
                                            </button>
                                          </td>
                                          {tumMamulBedenler.map((mb) => (
                                            <td key={mb} className="mono" style={{ padding: "5px 8px", textAlign: "center", fontSize: 11, color: sg.bedenler[mb] != null ? "var(--erp-text)" : "var(--erp-border)" }}>
                                              {sg.bedenler[mb] != null ? sg.bedenler[mb] : "—"}
                                            </td>
                                          ))}
                                          <td className="mono" style={{ padding: "5px 8px", textAlign: "center", fontSize: 11, fontWeight: 700, borderLeft: "1px dashed var(--erp-line)" }}>
                                            {satirToplami}
                                          </td>
                                          {onGoToUretim && (
                                            <td style={{ padding: "5px 8px" }}>
                                              {sg.uretimSiparisNo && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const bagliUretim = (uretim || []).find((o) => o.siparisNo === sg.uretimSiparisNo);
                                                    if (bagliUretim) onGoToUretim(bagliUretim.id);
                                                  }}
                                                  className="mono"
                                                  title="İlgili üretim siparişine git"
                                                  style={{
                                                    fontSize: 10, fontWeight: 700, padding: "3px 7px", borderRadius: "var(--erp-r-md)",
                                                    background: "#4E6B4E22", border: "1px solid #8FA888", color: "var(--erp-primary)", cursor: "pointer", whiteSpace: "nowrap",
                                                  }}
                                                >
                                                  Üretim: {sg.uretimSiparisNo}
                                                </button>
                                              )}
                                            </td>
                                          )}
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}



// Planlama › hammadde ihtiyacı: bütün kalemler 4 sekmede, hammadde+renk × beden matrisi.
//   Eksik       — ihtiyaç stoktan fazla (hücrede eksik miktar, kırmızı)
//   Stoğu yetiyor — stok ihtiyacı karşılıyor (hücrede stok, yeşil)
//   Stok yok    — kayıtlı stok 0 (hücrede ihtiyaç, gri)
//   Eksi kayıt  — kayıt eksiye düşmüş, gerçek miktar bilinmiyor (hücrede kayıt, turuncu) + sebep tahmini
function StokDurumMatrisi({ satirlar, stok }) {
  const SEKMELER = [
    { k: "eksik", ad: "Eksik", renk: "#C0392B", f: (r) => r.eksikMi && !r.stokBilinmiyor, deger: (r) => r.eksikMiktar },
    { k: "yeterli", ad: "Stoğu yetiyor", renk: "#2E7D4F", f: (r) => !r.eksikMi && !r.stokBilinmiyor && (r.mevcutStok || 0) > 0, deger: (r) => r.mevcutStok },
    { k: "yok", ad: "Stok yok", renk: "#6B7280", f: (r) => !r.stokBilinmiyor && (r.hamStok || 0) === 0, deger: (r) => r.gereken },
    { k: "eksi", ad: "Eksi kayıt", renk: "#B7791F", f: (r) => r.stokBilinmiyor, deger: (r) => r.hamStok },
  ];
  const tekil = (() => { const m = new Map(); (satirlar || []).forEach((r) => { const a = `${r.hammaddeUrunId}|${r.renk}|${r.beden}`; if (!m.has(a)) m.set(a, r); }); return [...m.values()]; })();
  const sayilar = Object.fromEntries(SEKMELER.map((x) => [x.k, tekil.filter(x.f).length]));
  const [sekme, setSekme] = useState(() => SEKMELER.find((x) => sayilar[x.k] > 0)?.k || "eksik");
  const [acik, setAcik] = useState(true);
  const aktif = SEKMELER.find((x) => x.k === sekme) || SEKMELER[0];
  const liste = tekil.filter(aktif.f);
  // Satır = hammadde + renk; sütun = beden (sayısal sıralı; bedensiz "—").
  const gruplar = new Map();
  liste.forEach((r) => {
    const a = `${r.hammaddeUrunId}|${r.renk || ""}`;
    if (!gruplar.has(a)) gruplar.set(a, { ad: r.hammaddeAd, renk: r.renk, birim: r.birim, urunId: r.hammaddeUrunId, hucre: {} });
    gruplar.get(a).hucre[r.beden || ""] = r;
  });
  const bedenler = [...new Set(liste.map((r) => r.beden || ""))].sort((x, y) => (parseFloat(x) - parseFloat(y)) || String(x).localeCompare(String(y), "tr"));
  const fmt = (n) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("tr-TR");
  const th = { padding: "5px 8px", fontSize: 11, fontWeight: 800, color: "var(--erp-text-2)", background: "var(--erp-panel)", borderBottom: `2px solid ${aktif.renk}`, whiteSpace: "nowrap", position: "sticky", top: 0 };
  return (
    <div data-stok-durum-matrisi="1" style={{ border: `2px solid ${aktif.renk}`, borderRadius: "var(--erp-r-md)", marginBottom: 12, background: "#fff" }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", padding: "8px 10px", borderBottom: acik ? "1px solid var(--erp-line)" : "none" }}>
        <button type="button" onClick={() => setAcik(!acik)} style={{ all: "unset", cursor: "pointer", fontWeight: 800, fontSize: 13, marginRight: 6 }}>{acik ? "▾" : "▸"} Stok durumu</button>
        {SEKMELER.map((x) => {
          const sec = x.k === sekme;
          return (
            <button key={x.k} type="button" data-stok-durum-sekme={x.k} onClick={() => { setSekme(x.k); setAcik(true); }}
              style={{ padding: "5px 12px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700, cursor: "pointer",
                border: `2px solid ${x.renk}`, background: sec ? x.renk : "#fff", color: sec ? "#fff" : x.renk }}>
              {x.ad} ({sayilar[x.k]})
            </button>
          );
        })}
      </div>
      {sayilar.eksi > 0 && (
        <div style={{ fontSize: 12, fontWeight: 700, color: "#B7791F", padding: "6px 10px", background: "#FFF8EC", borderBottom: "1px solid var(--erp-line)" }}>
          ⚠ {sayilar.eksi} kalemin stok kaydı eksiye düşmüş — gerçek miktar bilinmiyor (Eksi kayıt sekmesi)
        </div>
      )}
      {acik && (
        <div style={{ padding: 10 }}>
          {aktif.k === "eksi" && liste.length > 0 && (
            <div style={{ fontSize: 11, color: "var(--erp-text-2)", marginBottom: 8, lineHeight: 1.6 }}>
              Eksi stok "şu kadar eksiğim" değil, kaydın bozulduğu anlamına gelir: <b>alış girişi yapılmadan</b> kullanılmış ya da
              <b> reçete fazla düşüyor</b>. Hesapta bu kalemlerin stoğu <b>0 kabul edildi</b>; gerçek miktar <b>sayımla</b> bulunur.
            </div>
          )}
          {liste.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--erp-text-3)", padding: 12, textAlign: "center" }}>Bu sekmede kalem yok.</div>
          ) : (
            <div style={{ overflow: "auto", maxHeight: 460 }}>
              <table data-stok-durum-tablo={aktif.k} style={{ borderCollapse: "collapse", width: "100%" }}>
                <thead><tr>
                  <th style={{ ...th, textAlign: "left" }}>Hammadde · renk</th>
                  {bedenler.map((b) => <th key={b} style={{ ...th, textAlign: "center" }}>{b || "—"}</th>)}
                  <th style={{ ...th, textAlign: "right" }}>Toplam</th>
                </tr></thead>
                <tbody>
                  {[...gruplar.values()].map((g) => {
                    const top = Object.values(g.hucre).reduce((t, r) => t + (Number(aktif.deger(r)) || 0), 0);
                    const sebep = aktif.k === "eksi" ? eksiStokSebebi(stok || [], g.urunId, g.renk, Object.values(g.hucre)[0].beden) : null;
                    return (
                      <React.Fragment key={g.urunId + "|" + g.renk}>
                        <tr>
                          <td style={{ padding: "5px 8px", fontSize: 12, borderBottom: "1px solid var(--erp-line)", whiteSpace: "nowrap" }}>
                            <b>{g.ad}</b> {g.renk ? <span style={{ color: "var(--erp-text-2)" }}>· {g.renk}</span> : null}
                            <span style={{ color: "var(--erp-text-3)", fontSize: 10 }}> {g.birim}</span>
                          </td>
                          {bedenler.map((b) => {
                            const r = g.hucre[b];
                            return (
                              <td key={b} className="mono" style={{ padding: "5px 8px", fontSize: 12, textAlign: "center", borderBottom: "1px solid var(--erp-line)",
                                fontWeight: r ? 700 : 400, color: r ? aktif.renk : "var(--erp-text-3)", background: r ? alfaEkle(aktif.renk, "12") : "transparent" }}
                                title={r ? `İhtiyaç ${fmt(r.gereken)} · stok ${fmt(r.hamStok)}${r.eksikMiktar ? ` · eksik ${fmt(r.eksikMiktar)}` : ""}` : ""}>
                                {r ? fmt(aktif.deger(r)) : "·"}
                              </td>
                            );
                          })}
                          <td className="mono" style={{ padding: "5px 8px", fontSize: 12, textAlign: "right", fontWeight: 800, borderBottom: "1px solid var(--erp-line)", color: aktif.renk }}>{fmt(top)}</td>
                        </tr>
                        {sebep && sebep.tur === "recete" && (
                          <tr><td colSpan={bedenler.length + 2} style={{ fontSize: 11, color: "var(--erp-brown)", padding: "0 8px 6px" }}>
                            ↳ <b>Reçete fazla düşüyor olabilir.</b> {sebep.supheliler.map((x) => `${x.urunAd}: reçete ${x.planlanan} → ölçülen ${x.olculen} (${x.olcum} ölçüm)`).join(" · ")}
                            {" "}— reçeteyi düzeltmek eksinin BİRİKMESİNİ durdurur, ama biriken kısım yine sayımla kapanır.
                          </td></tr>
                        )}
                        {sebep && sebep.tur === "bilinmiyor" && (
                          <tr><td colSpan={bedenler.length + 2} style={{ fontSize: 11, color: "var(--erp-text-3)", padding: "0 8px 6px" }}>
                            ↳ Bu hammadde için henüz üretim ölçümü yok; sebep söylenemez.
                          </td></tr>
                        )}
                        {sebep && sebep.tur === "giris" && (
                          <tr><td colSpan={bedenler.length + 2} style={{ fontSize: 11, color: "var(--erp-text-2)", padding: "0 8px 6px" }}>
                            ↳ Tüketim reçeteyle uyumlu — büyük ihtimalle <b>alış girişi yapılmamış</b>.
                          </td></tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div style={{ fontSize: 10, color: "var(--erp-text-3)", marginTop: 6 }}>
            Hücrede: {aktif.k === "eksik" ? "eksik miktar" : aktif.k === "yeterli" ? "mevcut stok" : aktif.k === "yok" ? "gereken miktar" : "kayıttaki (eksi) miktar"} · üzerine gelince ihtiyaç ve stok.
          </div>
        </div>
      )}
    </div>
  );
}
