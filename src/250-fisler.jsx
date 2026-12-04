// `hedefFisNo`: başka bir ekrandan "şu fişe git" denildiğinde gelen fiş numarası (kullanıcı,
// 10 Eylül: "kesilmiş fişin içine girsin; fiş ekranına tıklayınca fişe gitsin").
// FİŞLER İKİYE AYRILDI (kullanıcı, 17 Eylül: "fişler stok hareket fişleri ve muhasebe fişleri
// olarak ayrılsın, biri muhasebeye diğeri depoya — para fişi stok değil").
//
// Tek listede alış/satış (stok + para), üretim (yalnız stok) ve tahsilat/ödeme (yalnız para) yan
// yana duruyordu; depocu para fişlerini, muhasebeci üretim fişlerini geçmek zorunda kalıyordu.
// Aynı modül iki menü girişinden `kapsam` ile açılıyor: "stok" (Depo altında) ve "para" (Finans
// altında). Alış/satış İKİSİNDE de var — çünkü hem mal hem para hareketi doğuruyor; fişin iki
// tarafı olduğu gerçeğini gizlemek yerine iki listede de gösteriyoruz.
// FİŞLER TEK YERDE (kullanıcı, 19 Eylül: "fişler tek yerde olması daha doğru; sonuçta satış hem
// muhasebeyi hem stoğu etkileyen bir durum").
//
// v1.325.0'da ikiye ayrılmıştı (Stok Hareket Fişleri / Muhasebe Fişleri). Gerekçe "depocu para
// fişlerini geçmesin"di; ama kullanımda görüldü ki bir SATIŞ fişi zaten iki tarafı birden
// ilgilendiriyor — onu iki listede göstermek, aynı belgeyi iki yerde aramak demek. Ayrım kalktı,
// yerine tip süzgeçleri geldi: tek liste, isteyen çipiyle daraltıyor.

const FIS_SAYFA = 100;

function FislerModule({ tanimlar, kapsam, muhasebe, cariler, stok, siparisler, uretim, onGoToCari, onGoToSiparis, onGoToUretim, onYetimFisTemizle, hedefFisNo, onHedefTuketildi, faturalar, onFaturaAc, fisDefteri }) {
  const [filtreTip, setFiltreTip] = useState("Tümü");
  const [query, setQuery] = useState("");
  const [acikFis, setAcikFis] = useState(null);

  // HEDEF ARAMAYA YAZILIP FİŞ AÇILIYOR. Liste zaten fiş numarasına göre süzülüyor; ayrı bir
  // "tek fiş" görünümü yazmaya gerek yok. Süzgeç de "Tümü"ye alınıyor — hedef fiş o an seçili
  // tipte olmayabilir ve kullanıcı boş liste görürdü.
  useEffect(() => {
    if (!hedefFisNo) return;
    setQuery(hedefFisNo);
    setFiltreTip("Tümü");
    // Hedef TÜKETİLİYOR: aksi hâlde kullanıcı aramayı temizlese bile her çizimde geri yazılırdı.
    if (onHedefTuketildi) onHedefTuketildi();
  }, [hedefFisNo]);
  const [temizlemeOnayi, setTemizlemeOnayi] = useState(null); // temizlenmek istenen fişin key'i
  // Hangi fişin "İşlemler" menüsü açık (18 Eylül).
  // Sağ tık menüsü (v1.636.0): { x, y, key } — hangi fişin menüsü, nerede.
  const [fisMenu, setFisMenu] = useState(null);
  // DEFTER SÜZGECİ (v1.543.0 — kullanıcı: "Resmi defter olmayan yer kaldı mı?" → "Diğerlerini yap").
  const [filtreDefter, setFiltreDefter] = useState("Tümü");
  // SÜTUN SÜZGEÇLERİ (v1.688.9 — kullanıcı: "Fişler ekranını da böyle yap"): raporlardaki gibi alan başına arama
  // (245 raporKolonAra: metin içerir, tarih "gg.aa", tutar ">1000" / "100-200"). Üstteki genel arama da durur.
  const [kolonAra, setKolonAra] = useState({});

  // KAPSAM (17 Eylül): liste, sayaçlar ve tip çipleri hepsi aynı kapsamdan beslenmeli; yalnız
  // listeyi süzmek, sayaçların kapsam dışı fişleri saymasına ve çiplerin boş süzgeç göstermesine
  // yol açıyordu.
  //
  // ÖNBELLEK (v1.633.0 — kullanıcı: "uygulama doldukça yavaşlama başladı"): bütün cari ve stok hareketlerini
  // dolaşıp gruplamak, arama kutusuna her harf yazışta baştan yapılıyordu. Yalnız veri değişince kuruluyor.
  // SUNUCU FİŞLERİ (v1.741.0): fiş defteri kuruluyken yalnız kasa satırlı sunucu fişleri de (virman, gider, gelir, çek tahsili)
  // listeye girer — kaynağı fiş defterinin kendisi (iptal olmamış sunucu kayıtları), satırları kasa hareketleri.
  const sunucuNolari = React.useMemo(() => new Set((fisDefteri || []).filter((f) => f && f.sunucu && !f.iptal && f.fisNo).map((f) => f.fisNo)), [fisDefteri]);
  const tumFisler = React.useMemo(() => tumFisleriTopla(cariler, stok, fisKesYolu() ? { muhasebe, sunucuNolari } : null), [cariler, stok, muhasebe, sunucuNolari]);
  const sayilar = {
    "Tümü": tumFisler.length,
    "Satış": tumFisler.filter((f) => f.tip === "Satış").length,
    "Alış": tumFisler.filter((f) => f.tip === "Alış").length,
    "Üretim Girişi": tumFisler.filter((f) => f.tip === "Üretim Girişi").length,
    "Üretim Çıkışı": tumFisler.filter((f) => f.tip === "Üretim Çıkışı").length,
    "İşçilik": tumFisler.filter((f) => f.tip === "İşçilik").length,
    // PARA FİŞLERİ DE ÇİPLERDE (19 Eylül): ödeme ve tahsilat sayaçları yoktu, o yüzden
    // muhasebe fişleri ekranında yalnız "Tümü" ve "Satış" görünüyordu.
    "Tahsilat": tumFisler.filter((f) => f.tip === "Tahsilat").length,
    "Ödeme": tumFisler.filter((f) => f.tip === "Ödeme").length,
    "Maaş": tumFisler.filter((f) => f.tip === "Maaş").length,   // v1.589.0
    // Yalnız kasa satırlı sunucu fişleri (v1.741.0) — sayı 0 ise çip görünmez.
    "Virman": tumFisler.filter((f) => f.tip === "Virman").length,
    "Gider": tumFisler.filter((f) => f.tip === "Gider").length,
    "Gelir": tumFisler.filter((f) => f.tip === "Gelir").length,
    "Çek Tahsili": tumFisler.filter((f) => f.tip === "Çek Tahsili").length,
    "Diğer": tumFisler.filter((f) => f.tip === "Diğer").length,
  };

  // PARÇA PARÇA ÇİZİM (v1.633.0): binlerce fiş kartını birden çizmek ekranı açmayı dakikalara çıkarıyordu
  // (büyük veriyle ölçüldü). Liste en yeniden eskiye sıralı; ilk FIS_SAYFA kadarı çiziliyor, altta "daha
  // fazla" düğmesi. Arama/süzgeç bütün fişlerde çalışıyor — yalnız ÇİZİLEN sayı sınırlı. Süzgeç değişince
  // sınır başa dönüyor: yeni sonuç kümesinde 900. sıradan başlamak anlamsız.
  const [gorunenSayi, setGorunenSayi] = useState(FIS_SAYFA);
  useEffect(() => { setGorunenSayi(FIS_SAYFA); }, [query, filtreTip, filtreDefter, kolonAra]);

  const q = query.trim().toLowerCase();
  const FIS_KOLONLARI = [
    { anahtar: "tip", ad: "Tür", tip: "metin" }, { anahtar: "fisNo", ad: "Fiş No", tip: "metin" }, { anahtar: "cari", ad: "Cari", tip: "metin" },
    { anahtar: "tarih", ad: "Tarih", tip: "tarih" }, { anahtar: "siparisNo", ad: "Sipariş", tip: "metin" }, { anahtar: "defter", ad: "Defter", tip: "metin" },
    { anahtar: "toplam", ad: "Tutar", tip: "sayi" },
  ];
  const kolonSuzgecVar = Object.values(kolonAra).some((v) => String(v || "").trim());
  const kolonGecen = !kolonSuzgecVar ? null : new Set(raporKolonAra(tumFisler.map((f) => ({
    key: f.key, tip: f.tip, fisNo: f.fisNo || "", cari: f.cariAd || "Dahili işlem", tarih: String(f.tarih || "").slice(0, 10),
    siparisNo: f.siparisNo || "", defter: fisinDefteri(f) || "", toplam: Number(f.toplam) || 0,
  })), FIS_KOLONLARI, kolonAra).map((x) => x.key));
  const filtreli = tumFisler.filter((f) => {
    if (kolonGecen && !kolonGecen.has(f.key)) return false;
    // KAPSAM SÜZGECİ: menüden hangi girişle geldiysek yalnız o kapsamın tipleri.
    if (filtreTip !== "Tümü" && f.tip !== filtreTip) return false;
    // Defteri olmayan (cari ayağı yok: üretim, dahili stok) fiş para kaydı değil — her süzgeçte görünür.
    const fd = fisinDefteri(f);
    if (fd && !defterKapsar(fd, filtreDefter)) return false;
    if (!q) return true;
    return (
      (f.fisNo || "").toLowerCase().includes(q) ||
      (f.cariAd || "").toLowerCase().includes(q) ||
      (f.siparisNo || "").toLowerCase().includes(q)
    );
  });

  // Her fişin, kaynağına (Satış/Alış siparişi ya da Üretim siparişi) giden bir bağlantısını hesaplar.
  // Amaç: hiçbir fişin "bağlantısız" kalmaması — fiş tipine göre en doğru hedefi bulur, id ile
  // bulamazsa (eski veri) sipariş/üretim NUMARASI üzerinden eşleştirmeye düşer.
  function fisBaglanti(f) {
    if (f.tip === "Satış" || f.tip === "Alış") {
      // BÜTÜN SİPARİŞ BAĞLARI, VARLIĞI DENETLENEREK (v1.744.126 — 249 `fisSiparisKaynaklari`). Eskiden grubun İLK satırının
      // `siparisId`si denetimsiz döndürülüyordu: sipariş yoksa da "bağlantı var" sayılıyor, ikinci siparişin kalemleri görünmüyordu.
      // Bağlantı = bu cihazda KAYDI BULUNAN ilk kaynak (iptal edilmiş olsa da gidilebilir); hiçbiri yoksa cariye düşer.
      const k = fisSiparisKaynaklari(f, siparisler).find((x) => x.kayit && x.durum !== "belirsiz");
      if (k) return { tip: "siparis", id: k.kayit.id };
    }
    if (f.tip === "Üretim Girişi" || f.tip === "Üretim Çıkışı" || f.tip === "İşçilik") {
      // ÖNCE kesin kimlik (uretimId) ile eşleştir — sipariş ve üretim AYRI sayaçlar kullandığı için
      // aynı numara (örn. "1023") hem bir siparişe hem bir üretime ait olabilir; sadece numaraya
      // (siparisNo) göre eşleştirmek, üretim silindiğinde fişi TESADÜFEN aynı numaralı BAŞKA bir
      // siparişe bağlayıp yanlış/yanıltıcı bir "bağlantı bulundu" göstergesine yol açabilirdi.
      if (f.uretimId) {
        const kesinUretim = (uretim || []).find((o) => o.id === f.uretimId);
        if (kesinUretim) return { tip: "uretim", id: kesinUretim.id };
        // uretimId var ama artık böyle bir üretim yok — bu üretim SİLİNMİŞ demektir, numaraya
        // düşmeden doğrudan "bağlantı yok" say (aksi halde tesadüfi/yanlış eşleşme riski olur).
        return null;
      }
      // Bu alandan önce oluşturulmuş eski kayıtlarda uretimId yoktur — numaraya (fallback) düşülür.
      const bulunanUretim = (uretim || []).find((o) => o.siparisNo === f.siparisNo || o.takipKodu === f.siparisNo);
      if (bulunanUretim) return { tip: "uretim", id: bulunanUretim.id };
      return null;
    }
    // "Diğer" ya da yukarıdakilerin hiçbiri bulunamadıysa: elde varsa sipariş/üretim no'suna, yoksa cariye düş.
    if (f.siparisNo) {
      const bulunanSiparis = (siparisler || []).find((s) => s.siparisNo === f.siparisNo);
      if (bulunanSiparis) return { tip: "siparis", id: bulunanSiparis.id };
      const bulunanUretim2 = (uretim || []).find((o) => o.siparisNo === f.siparisNo || o.takipKodu === f.siparisNo);
      if (bulunanUretim2) return { tip: "uretim", id: bulunanUretim2.id };
    }
    if (f.cariId) return { tip: "cari", id: f.cariId };
    return null;
  }

  // ÜRETİM FİŞİ KİLİDİ — üretim çıkışı, işçilik ve mamul girişi fişleri BURADAN silinmez.
  // Sebep: üretim prosesleri sıralı ilerler ve geri alma da SONDAN GERİYE DOĞRU yapılmalıdır
  // (bir adımın çıktısı sonraki adımın girdisi). Ortadaki bir fişi bu ekrandan silmek zinciri
  // ortasından koparır: hammadde stoğa geri döner ama sonraki proses onu çoktan tüketmiştir.
  // Sıra kontrolü üretim kartındaki geri alma düğmesinde; tek yol orası olsun diye burası kilitli.
  //
  // İSTİSNA: üretim kaydı artık yoksa (bağlantı bulunamıyorsa) fiş bir kalıntıdır, geri alınacak
  // ilerleme kalmamıştır — o zaman temizlemeye izin verilir.
  const URETIM_FIS_TIPLERI = ["Üretim Girişi", "Üretim Çıkışı", "İşçilik"];

  // ÇEK KİLİDİ — işlem görmüş (ciro edilmiş, tahsile verilmiş…) çekin GİRİŞ fişi buradan silinmez.
  // Kural `cekHareketKilidi`nde, `fisGeriAl` ile aynı yerden. Ekran yalnızca ÖNCEDEN söylüyor:
  // "Sil"e basıp reddedilmek, üretim kilidinde de kaçınılan bir deneyim. Ciro fişinin kendisi
  // kilitli DEĞİL — onu silmek ciroyu geri almanın yolu.
  function cekKilidiFis(f) {
    return cekHareketKilidi((f.hareketler || []).map((h) => h.id), { cariler, muhasebe });
  }
  function cekKilitRozeti(kilit) {
    return (
      <span
        data-cek-kilidi="1"
        title={kilit.mesaj}
        style={{
          display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700,
          color: "var(--erp-text-2)", background: "var(--erp-panel-2)", border: "1px solid var(--erp-line)",
          borderRadius: "var(--erp-r-pill)", padding: "2px 8px",
        }}
      >
        <Lock size={10} /> Çek işlemde
      </span>
    );
  }
  // FATURA KİLİDİ (v1.504.0): numara almış faturası olan fiş silinmez — asıl kilit `fisGeriAl`da, burası
  // "Sil"e basıp reddedilmeden ÖNCE söylüyor (çek kilidiyle aynı yaklaşım).
  function faturaKilidi(f) {
    const ft = fisinFaturasi(faturalar, f.fisNo);
    return ft && ft.faturaNo && ft.durum !== "İptal" ? ft : null;
  }
  function faturaKilitRozeti(ft) {
    return (
      <span data-fatura-kilidi="1" title={`Faturası kesildi (${ft.faturaNo}) — fiş silinemez; faturayı iptal edin ya da iade faturası kesin`}
        style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)",
          background: "var(--erp-panel-2)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-pill)", padding: "2px 8px" }}>
        <Lock size={10} /> Faturası kesildi
      </span>
    );
  }
  // Üretim fişinin üretim kaydı bu cihazda yok mu (kilit bu yüzden kalkar). Sipariş / cari fişleri için her zaman false.
  function uretimKaydiYok(f, baglanti) {
    return URETIM_FIS_TIPLERI.includes(f.tip) && !(baglanti && baglanti.tip === "uretim");
  }
  // Menü ipucu: fişin geçerliliği + kaynaklarının durumu tek cümlede (onay penceresindeki ayrıntının özeti).
  function fisKaynakOzeti(f, baglanti) {
    const g = fisGecerliligi(f);
    const gecerlilik = g.gecerli ? "Fiş geçerli" : "Fişte hareket yok";
    if (URETIM_FIS_TIPLERI.includes(f.tip)) return `${gecerlilik}. Üretim kaydı: ${baglanti && baglanti.tip === "uretim" ? "mevcut" : "bu cihazda bulunamadı"}`;
    const k = fisSiparisKaynaklari(f, siparisler);
    return `${gecerlilik}. ${k.length ? k.map((x) => `${x.siparisNo || x.siparisId}: ${FIS_KAYNAK_DURUM_ETIKETI[x.durum]}`).join(" · ") : "Sipariş bağı yok"}`;
  }
  function uretimKilidiVarMi(f, baglanti) {
    return URETIM_FIS_TIPLERI.includes(f.tip) && !!baglanti && baglanti.tip === "uretim";
  }

  // Fişin ASIL bağlantısı (fişBaglanti), o fişin FİZİKSEL olarak durduğu kaydı (Alış/Satış siparişi ya
  // da Üretim) gösterir. Ama bu Alış siparişi ya da Üretim, Tedarik Planlama üzerinden BAŞKA bir Satış
  // siparişi İÇİN rezerve edilmiş olabilir — bu durumda o "asıl talep eden" satışı da ayrıca gösteririz,
  // böylece zincirin tamamı (Satış → onu karşılamak için açılan Alış/Üretim → bu fiş) görünür olur.
  function fisIlgiliSatis(baglanti) {
    if (!baglanti) return null;
    let kaynakKayit = null;
    if (baglanti.tip === "siparis") kaynakKayit = (siparisler || []).find((s) => s.id === baglanti.id);
    else if (baglanti.tip === "uretim") kaynakKayit = (uretim || []).find((o) => o.id === baglanti.id);
    if (!kaynakKayit) return null;
    // Sadece bir Alış siparişi ya da Üretim kaydı "başka bir sipariş için rezerve edilmiş" olabilir —
    // bir Satış siparişinin kendisi zaten en baştaki taleptir, ayrıca bir "ilgili satış" göstermeye gerek yok.
    if (baglanti.tip === "siparis" && kaynakKayit.tip !== "Alış") return null;
    if (kaynakKayit.rezervasyonSiparisId) {
      const satis = (siparisler || []).find((s) => s.id === kaynakKayit.rezervasyonSiparisId);
      if (satis) return satis;
    }
    // Bu alandan önce oluşturulmuş eski kayıtlarda rezervasyonSiparisId yok — "Kaynak: SAT-xxxx" formatlı
    // nottan (metin eşleşmesiyle) geriye dönük olarak bulmayı dener.
    const notEslesme = (kaynakKayit.not || "").match(/^Kaynak:\s*(.+)$/);
    if (notEslesme) {
      const satisNo = notEslesme[1].trim();
      const satis = (siparisler || []).find((s) => s.siparisNo === satisNo);
      if (satis) return satis;
    }
    return null;
  }

  // FİŞ SAĞ TIK MENÜSÜ (v1.636.0): eski "İşlemler" panelinin öğeleri. Silme kilitleri (üretim / fatura / çek) pasif öğe
  // olarak görünür, nedeni ipucunda — "Sil"e basıp reddedilmeden önce söyleniyor (eski rozetlerle aynı bilgi).
  function fisMenuOgeleri(f) {
    const baglanti = fisBaglanti(f);
    const ilgiliSatis = fisIlgiliSatis(baglanti);
    // Kilit türü ve eski rozetin yazısı/işareti aynen (menüde pasif öğe; neden ipucunda).
    const kilit = baglanti && uretimKilidiVarMi(f, baglanti)
      ? { etiket: "Üretimden geri alınır", mesaj: "Üretim prosesleri sondan geriye doğru geri alınır. Bu fişi silmek için üretim kartındaki ilgili prosesin 'teslim almayı geri al' düğmesini kullanın.", veri: { "data-uretim-kilidi": "1" } }
      : faturaKilidi(f) ? { etiket: "Faturası kesildi", mesaj: `Faturası kesildi (${faturaKilidi(f).faturaNo}) — fiş silinemez; faturayı iptal edin ya da iade faturası kesin`, veri: { "data-fatura-kilidi": "1" } }
      : cekKilidiFis(f) ? { etiket: "Çek işlemde", mesaj: cekKilidiFis(f).mesaj, veri: { "data-cek-kilidi": "1" } } : null;
    const git = () => {
      if (!baglanti) return;
      if (baglanti.tip === "siparis" && onGoToSiparis) onGoToSiparis(baglanti.id);
      else if (baglanti.tip === "uretim" && onGoToUretim) onGoToUretim(baglanti.id);
      else if (baglanti.tip === "cari" && onGoToCari) onGoToCari(baglanti.id);
    };
    // Birden çok siparişin kalemini taşıyan fişte (cari kartından kesilen fiş, 089) her siparişe ayrı yol — ilki "İlgili siparişe git".
    const siparisYollari = (f.tip === "Satış" || f.tip === "Alış") && onGoToSiparis
      ? fisSiparisKaynaklari(f, siparisler).filter((x) => x.kayit && x.durum !== "belirsiz" && !(baglanti && baglanti.tip === "siparis" && x.kayit.id === baglanti.id))
      : [];
    return [
      { k: "ac", etiket: acikFis === f.key ? "Fişi kapat" : "Fişi aç", ikon: acikFis === f.key ? ChevronUp : ChevronDown, onClick: () => setAcikFis(acikFis === f.key ? null : f.key) },
      { ayrac: true },
      { k: "cari", etiket: `${f.cariAd} carisine git`, ikon: Users, gizli: !f.cariAd || !onGoToCari, onClick: () => onGoToCari(f.cariId), veri: { "data-islem-cari": "1" } },
      { k: "baglanti", ikon: ArrowRight, gizli: !baglanti, onClick: git,
        etiket: baglanti && baglanti.tip === "siparis" ? "İlgili siparişe git" : baglanti && baglanti.tip === "uretim" ? "İlgili üretime git" : "İlgili cariye git" },
      ...siparisYollari.map((x) => ({ k: `siparis-${x.anahtar}`, ikon: ArrowRight, etiket: `Siparişe git: ${x.siparisNo}`, veri: { "data-fis-siparis-git": x.siparisNo },
        onClick: () => onGoToSiparis(x.kayit.id) })),
      { k: "ilgili-satis", ikon: ArrowRight, gizli: !ilgiliSatis, etiket: `İlgili satış: ${ilgiliSatis ? ilgiliSatis.siparisNo : ""}`, renk: "#C97B3D",
        baslik: "Bu alış/üretim, bu satış siparişini karşılamak için Tedarik Planlama'dan oluşturulmuştur", onClick: () => onGoToSiparis && onGoToSiparis(ilgiliSatis.id) },
      { k: "fatura", ikon: Receipt, gizli: !(onFaturaAc && faturaKesilebilirFisMi(f)), onClick: () => onFaturaAc(f.fisNo), veri: { "data-fis-fatura": f.fisNo },
        etiket: fisinFaturasi(faturalar, f.fisNo) ? "Fatura taslağını aç" : "Fatura taslağı" },
      { ayrac: true },
      // Silme yetkisi olmayana "Sil / Bu Fişi Temizle" çizilmez (v1.744.44, 094): ikisi de sunucuda fiş iptalidir. Kilit satırı da
      // gider — kilit, zaten yapamayacağı bir işlemin neden kapalı olduğunu anlatıyor.
      // ETİKET KAYNAĞIN BULUNUP BULUNMAMASINA GÖRE DEĞİŞMEZ (v1.744.126): siparişi bulunamayan geçerli fiş "kalıntı" değildir,
      // "Bu Fişi Temizle" demek onu atılacak çöp gibi gösteriyordu. Tek istisna eski davranış: üretimi bulunamayan üretim fişinde
      // üretim kilidi kalkar ve öğe "Bu Fişi Temizle" adını korur (kilit kuralı değişmedi). Her iki öğe de sunucuda AYNI fiş iptalidir.
      { k: "sil", ikon: kilit ? Lock : Trash2, gizli: !onYetimFisTemizle || fisIptalGizliMi(), pasif: !!kilit, veri: kilit ? kilit.veri : (uretimKaydiYok(f, baglanti) ? { "data-fis-temizle": "1" } : { "data-fis-sil": "1" }),
        baslik: kilit ? kilit.mesaj : fisKaynakOzeti(f, baglanti),
        renk: "var(--erp-warn)", etiket: kilit ? kilit.etiket : uretimKaydiYok(f, baglanti) ? "Bu Fişi Temizle" : "Sil",
        onClick: () => { setAcikFis(f.key); setTemizlemeOnayi(f.key); } },
    ];
  }
  const menuFisi = fisMenu ? tumFisler.find((x) => x.key === fisMenu.key) : null;

  return (
    <div>
      <SagTikMenusu konum={menuFisi ? fisMenu : null} onKapat={() => setFisMenu(null)} veri="fis"
        baslik={menuFisi ? `FİŞ · ${menuFisi.fisNo || menuFisi.tip}` : ""} ogeler={menuFisi ? fisMenuOgeleri(menuFisi) : []} />
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ position: "relative", flex: "1 1 220px" }}>
          <Search size={15} style={{ position: "absolute", left: 10, top: 10, color: "var(--erp-text-3)" }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Fiş no, sipariş no veya cari adı ara…"
            style={{
              width: "100%", padding: "9px 12px 9px 32px", borderRadius: "var(--erp-r-md)",
              border: "1px solid var(--erp-line)", fontSize: 14, background: "#fff",
            }}
          />
          <AramaTemizle deger={query} onTemizle={() => setQuery("")} veri="fisler" />
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        {["Tümü", "Genel", "Resmi"].map((d) => (
          <button key={`d-${d}`} type="button" data-fis-defter-sec={d} onClick={() => setFiltreDefter(d)}
            style={{ padding: "7px 14px", borderRadius: "var(--erp-r-pill)", fontWeight: 700, fontSize: 13, cursor: "pointer",
              border: `1.5px solid ${filtreDefter === d ? "var(--erp-primary)" : "var(--erp-border)"}`,
              background: filtreDefter === d ? "#4E6B4E1A" : "#fff", color: filtreDefter === d ? "var(--erp-primary)" : "var(--erp-text-2)" }}>
            {d === "Tümü" ? "Tüm defterler" : d}
          </button>
        ))}
        <span style={{ width: 1, alignSelf: "stretch", background: "var(--erp-line)", margin: "0 2px" }} />
        {/* TİP ÇİPLERİ — para fişleri de dahil (19 Eylül): tek listede hepsi var, çiple daraltılıyor. */}
        {["Tümü", "Satış", "Alış", "Tahsilat", "Ödeme", "Üretim Girişi", "Üretim Çıkışı", "İşçilik", "Maaş", "Virman", "Gider", "Gelir", "Çek Tahsili", "Diğer"].map((t) => (
          sayilar[t] > 0 || t === "Tümü" ? (
            <button
              key={t}
              onClick={() => setFiltreTip(t)}
              data-fis-tip-cipi={t}
              style={{
                padding: "7px 14px", borderRadius: "var(--erp-r-pill)", fontWeight: 700, fontSize: 13, cursor: "pointer",
                display: "inline-flex", alignItems: "center", gap: 6,
                border: `1.5px solid ${filtreTip === t ? (FIS_TIP_RENK[t] || "var(--erp-orange)") : "var(--erp-border)"}`,
                background: filtreTip === t ? alfaEkle((FIS_TIP_RENK[t] || "var(--erp-orange)"), "1A") : "#fff",
                color: filtreTip === t ? (FIS_TIP_RENK[t] || "var(--erp-orange)") : "var(--erp-text)",
              }}
            >
              {/* SİMGE (v1.619.0): HAREKET_TIPI_IKON — kasa ve cari ekranıyla aynı simgeler. Seçili değilken simge tip renginde. */}
              <span style={{ display: "inline-flex", color: FIS_TIP_RENK[t] || "var(--erp-text-2)" }}><HareketIkonu tip={t} size={15} /></span>
              {t} <span className="mono" style={{ fontWeight: 400 }}>({sayilar[t]})</span>
            </button>
          ) : null
        ))}
      </div>

      {filtreli.length === 0 && !kolonSuzgecVar ? (
        <EmptyState text="Gösterilecek fiş bulunamadı." />
      ) : (
        // KUTU + KAYDIRICI (v1.688.9): liste çerçeveli kutuda sabit yükseklikte kayar; süzgeç satırı üstte sabit.
        <div data-fis-liste-kutu="1" style={{ maxHeight: "min(70vh, 760px)", overflow: "auto", border: "1.5px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", background: "#fff" }}>
        <div style={{ position: "sticky", top: 0, zIndex: 2, background: "var(--erp-panel)", borderBottom: "1px solid var(--erp-line)", padding: "6px 8px",
          display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 6, alignItems: "end" }}>
          {FIS_KOLONLARI.map((a) => (
            // <label> DEĞİL <div>: gizli duran Fişler ekranındaki "Tutar"/"Tarih" etiketleri başka formlarda etiketle alan
            // arayan kodu (ve testleri) yanıltıyordu (çek formunda "Tutar" bu kutuya düşüyordu).
            <div key={a.anahtar} style={{ display: "grid", gap: 2 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: "var(--erp-text-2)" }}>{a.ad}</span>
              <input data-fis-kolon-ara={a.anahtar} value={kolonAra[a.anahtar] || ""} onChange={(e) => setKolonAra((o) => ({ ...o, [a.anahtar]: e.target.value }))}
                placeholder={a.tip === "sayi" ? ">0" : a.tip === "tarih" ? "gg.aa" : "ara…"}
                style={{ width: "100%", boxSizing: "border-box", fontSize: 11, padding: "4px 6px", border: "1px solid var(--erp-line)", borderRadius: 4, textAlign: a.tip === "sayi" ? "right" : "left" }} />
            </div>
          ))}
          <span style={{ fontSize: 11, color: "var(--erp-text-2)", display: "flex", gap: 6, alignItems: "center" }}>
            <b className="mono">{filtreli.length}</b> fiş
            {kolonSuzgecVar && <button type="button" className="btn-ghost" data-fis-kolon-temizle="1" onClick={() => setKolonAra({})} style={{ padding: "1px 6px", fontSize: 11 }}>×</button>}
          </span>
        </div>
        <div style={{ display: "grid", gap: 10, padding: 8 }}>
          {filtreli.length === 0 && <div data-fis-suzgec-bos="1" style={{ fontSize: 12, color: "var(--erp-text-3)", padding: 10 }}>Süzgece uyan fiş yok.</div>}
          {filtreli.slice(0, gorunenSayi).map((f) => {
            const acik = acikFis === f.key;
            // ÇİFT SAYIM: bir fiş HEM stok hareketi HEM cari hareketi taşır ve ikisi de aynı
            // ürün+renk+beden'i yazar. İkisini birden gruplamak miktarı İKİ KATI gösteriyordu
            // ("10 m" yerine "20 m"). Mal hareketinin doğru kaynağı stok tarafıdır; para tarafı
            // (`f.toplam`) zaten yalnızca cari hareketlerden hesaplanıyor. (Seçim `fisDetaySatirlari`nda.)
            const cariHareketleri = f.hareketler.filter((h) => h.kaynakTip === "cari");
            // Birim fiyat yalnızca cari hareketinde duruyor; stok satırına ORTAK HAREKET KİMLİĞİYLE taşınır (v1.744.83, 200
            // `fisDetaySatirlari`). Eskiden `urunAd|renk|beden` anahtarıyla taşınıyordu: kart adı değişince fiyat "—" kalıyor, aynı fişte
            // aynı ürünün farklı fiyatlı iki satırı birbirinin fiyatını alıyordu. Stok hareketi olmayan fişlerde cari satırları.
            const detayHareketleri = fisDetaySatirlari(f, stok);
            // Gruplama fiyatı da ayırır: aynı ürün + renkte farklı fiyatlı satırlar ayrı satırda görünür (tek satırda "farklı" yazmaz).
            const urunGruplari = urunRenkGrupla(detayHareketleri, stok, { fiyatAyri: true });
            const yapisizHareketler = cariHareketleri.filter((h) => !h.urunAd);
            // Kasa satırları (v1.741.0): yalnız kasa satırlı sunucu fişinde var — hangi hesaptan / hesaba, ne kadar.
            const kasaHareketleri = f.hareketler.filter((h) => h.kaynakTip === "kasa");
            const renk = FIS_TIP_RENK[f.tip] || "var(--erp-text-2)";
            return (
              <div key={f.key} data-fis-kart={f.fisNo || f.key} data-fis-acik={acikFis === f.key ? "1" : undefined} {...sagTikIsleyicileri((x, y) => setFisMenu({ x, y, key: f.key }))} style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", overflow: "hidden" }}>
                <button
                  type="button"
                  onClick={() => setAcikFis(acik ? null : f.key)}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 10, padding: 14,
                    background: "transparent", border: "none", cursor: "pointer", textAlign: "left", flexWrap: "wrap",
                  }}
                >
                  <span
                    className="mono"
                    style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: "var(--erp-r-pill)", background: alfaEkle(renk, "22"), color: renk, display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <HareketIkonu tip={f.tip} size={13} />{f.tip}
                  </span>
                  <span className="mono" style={{ fontWeight: 700, fontSize: 14 }}>{f.fisNo || "—"}</span>
                  <span aria-hidden="true" style={{ color: "var(--erp-border)" }}>·</span>
                  {/* CARİ ADI TIKLANABİLİR (kullanıcı, 18 Eylül: "üstte cari adı yazıyor, orayı
                      tıklanabilir yap ve oradan carisine gitsin"). Dahili işlemde (cari yok)
                      düz metin kalıyor. `stopPropagation`: satırın kendisi fişi açıp kapatıyor. */}
                  {f.cariAd ? (
                    <span
                      data-fis-cari={f.cariAd}
                      onClick={(e) => { e.stopPropagation(); if (onGoToCari) onGoToCari(f.cariId); }}
                      title={`${f.cariAd} cari kartını aç`}
                      style={{ fontSize: 13, color: "var(--erp-info)", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                    >
                      {f.cariAd}
                    </span>
                  ) : (
                    <span style={{ fontSize: 13, color: "var(--erp-text-3)", fontWeight: 600, fontStyle: "italic" }}>
                      Dahili işlem
                    </span>
                  )}
                  <span aria-hidden="true" style={{ color: "var(--erp-border)" }}>·</span>
                  <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-3)" }}>{tarihYaz(f.tarih, true)}</span>
                  {/* Cari ekstresindeki rozetin AYNISI — iki ekran aynı fişi aynı bilgilerle
                      göstersin. Yalnızca Çek/Senet: fiş borç yazar, kasadan para çıkarmaz;
                      "Nakit" etiketi ödenmiş izlenimi verirdi. */}
                  {(f.odemeSekli === "Çek" || f.odemeSekli === "Senet") && (
                    <span
                      className="mono"
                      style={{
                        display: "flex", alignItems: "center", gap: 3, fontSize: 10, fontWeight: 700,
                        padding: "1px 6px", borderRadius: "var(--erp-r-pill)", background: "#8A5A3814", color: "var(--erp-brown)",
                      }}
                    >
                      <FileText size={10} /> {f.odemeSekli}{f.vade ? ` · ${f.vade}` : ""}
                    </span>
                  )}
                  {/* DEFTER ROZETİ (v1.543.0): Genel varsayılan, yazılmıyor; Resmi ve Muhasebe görünür. */}
                  {(() => {
                    const fd = fisinDefteri(f);
                    if (!fd || fd === "Genel") return null;
                    return (
                      <span data-fis-defter-rozet={fd} className="mono"
                        style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: "var(--erp-r-pill)",
                          background: "#4E6B4E14", color: "var(--erp-primary)", border: "1px solid var(--erp-line)" }}>
                        {fd === "Muhasebe" ? "Genel + Resmi" : "Resmi"}
                      </span>
                    );
                  })()}
                  {/* Faturası olan fiş listede belli olsun (v1.500.0): taslak mı, numara almış mı. */}
                  {(() => {
                    const ft = fisinFaturasi(faturalar, f.fisNo);
                    if (!ft) return null;
                    return (
                      <span data-fis-fatura-rozet={ft.faturaNo ? "kesildi" : "taslak"} className="mono"
                        style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 10, fontWeight: 700, padding: "1px 6px",
                          borderRadius: "var(--erp-r-pill)", background: "#3D6B8A14", color: "var(--erp-info)" }}>
                        <Receipt size={10} /> {ft.faturaNo ? `Fatura ${ft.faturaNo}` : "Fatura taslağı"}
                      </span>
                    );
                  })()}
                  <span className="mono" style={{ marginLeft: "auto", fontWeight: 700, fontSize: 14 }}>
                    {f.toplam.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[f.paraBirimi] || f.paraBirimi}
                  </span>
                  {acik ? <ChevronDown size={18} color="var(--erp-text-3)" /> : <ChevronRight size={18} color="var(--erp-text-3)" />}
                </button>

                {acik && (() => {
                  const baglanti = fisBaglanti(f);
                  const ilgiliSatis = fisIlgiliSatis(baglanti);
                  return (
                  <div style={{ padding: "0 14px 14px" }}>
                    {/* İŞLEMLER = SAĞ TIK (v1.636.0 — kullanıcı: "sağ mantığını her yer için yapalım"). Önceki "İşlemler"
                        düğmesi ve açılır paneli (cariye git, fatura, ilgili kayda git, sil/temizle) kalktı; aynı öğeler fiş
                        başlığına sağ tık / uzun basmayla açılan menüde (`fisSagMenusu`). Kilitler aynı kuraldan. */}
                    {temizlemeOnayi === f.key && (
                      <div style={{ background: "var(--erp-orange-bg)", border: "1.5px solid #E1611F", borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 8 }}>
                        {/* ONAY: KAYNAK DURUMU / FİŞİN GEÇERLİLİĞİ / İPTAL ETKİSİ AYRI (v1.744.126). Eskiden tek cümle vardı ve
                            kaynağı grubun ilk satırından, varlığını denetlemeden okuyordu ("HÂLÂ VAR" ya da "kalıntı bir kayıt").
                            Kaynağın durumu fişin geçerliliğini DEĞİŞTİRMEZ; iptalin stok ve cari etkisi açıkça yazılır. */}
                        {(() => {
                          const gecerlilik = fisGecerliligi(f);
                          const uretimFisi = URETIM_FIS_TIPLERI.includes(f.tip);
                          const kaynaklar = uretimFisi ? [] : fisSiparisKaynaklari(f, siparisler);
                          const etkiSatirlari = fisIptalEtkiSatirlari(fisIptalEtkisi(f, stok, siparisler));
                          const mevcutlar = kaynaklar.filter((k) => k.durum === "mevcut");
                          return (
                            <div data-fis-iptal-onay={f.fisNo || f.key} style={{ fontSize: 12, color: "var(--erp-text)", marginBottom: 8, display: "grid", gap: 6 }}>
                              <div data-fis-gecerlilik={gecerlilik.gecerli ? "gecerli" : "hareketsiz"} style={{ fontWeight: 700 }}>
                                {gecerlilik.gecerli
                                  ? `Fiş geçerli — ${[gecerlilik.stokSatir ? `${gecerlilik.stokSatir} stok` : null, gecerlilik.cariSatir ? `${gecerlilik.cariSatir} cari` : null, gecerlilik.kasaSatir ? `${gecerlilik.kasaSatir} kasa / banka` : null].filter(Boolean).join(", ")} hareketi yürürlükte. Kaynağın durumu fişin geçerliliğini değiştirmez.`
                                  : "Fişte yürürlükte hareket görünmüyor."}
                              </div>
                              <div>
                                <div style={{ fontWeight: 700, color: "var(--erp-text-2)" }}>Kaynak</div>
                                {uretimFisi ? (
                                  <div data-fis-kaynak="uretim" data-fis-kaynak-durum={baglanti && baglanti.tip === "uretim" ? "mevcut" : "bulunamadi"}>
                                    {baglanti && baglanti.tip === "uretim" ? "Üretim kaydı: mevcut" : "Üretim kaydı: bu cihazda bulunamadı — üretim kilidi uygulanmıyor; fiş yine de geçerli"}
                                  </div>
                                ) : kaynaklar.length === 0 ? (
                                  <div data-fis-kaynak="yok">Sipariş bağı yok{f.cariAd ? ` — fiş ${f.cariAd} carisine kesilmiş` : ""}</div>
                                ) : kaynaklar.map((k) => (
                                  <div key={k.anahtar} data-fis-kaynak={k.siparisNo || k.siparisId} data-fis-kaynak-durum={k.durum}
                                    style={{ color: k.durum === "mevcut" ? "var(--erp-warn)" : "var(--erp-text)" }}>
                                    • {fisKaynakSatiri(k)}
                                  </div>
                                ))}
                                {(() => {
                                  // Siparişsiz kalemler de ayrıca sayılır: karışık fişte kaynak satırlarının toplamı fişin satırlarını tutmaz.
                                  if (uretimFisi || kaynaklar.length === 0) return null;
                                  const st = gecerlilik.stokSatir - kaynaklar.reduce((t, k) => t + k.stokSatir, 0);
                                  const ca = gecerlilik.cariSatir - kaynaklar.reduce((t, k) => t + k.cariSatir, 0);
                                  if (st <= 0 && ca <= 0) return null;
                                  return <div data-fis-kaynak="siparissiz">• Sipariş bağı olmayan: {[st > 0 ? `${st} stok` : null, ca > 0 ? `${ca} cari` : null].filter(Boolean).join(", ")} satırı</div>;
                                })()}
                              </div>
                              <div>
                                <div style={{ fontWeight: 700, color: "var(--erp-text-2)" }}>Fiş iptal edilirse</div>
                                {etkiSatirlari.length === 0 && <div data-fis-iptal-etki="yok">Fişte stok ya da cari hareketi görünmüyor.</div>}
                                {etkiSatirlari.map((t, i) => {
                                  const tur = t.startsWith("Stok") ? "stok" : t.startsWith("Cari") ? "cari" : t.startsWith("Sipariş") ? "siparis" : "kasa";
                                  return <div key={i} data-fis-iptal-etki={tur} style={tur === "siparis" ? { color: "var(--erp-warn)", fontWeight: 700 } : undefined}>• {t}</div>;
                                })}
                                {/* Kalem kimliği olmayan (eski) bağda kalem başına miktar söylenemez — genel uyarı kalır. */}
                                {mevcutlar.filter((k) => !etkiSatirlari.some((t) => t.startsWith(`Sipariş ${k.siparisNo}:`))).length > 0 && (
                                  <div data-fis-iptal-etki="siparis-genel" style={{ color: "var(--erp-warn)", fontWeight: 700 }}>
                                    • {mevcutlar.filter((k) => !etkiSatirlari.some((t) => t.startsWith(`Sipariş ${k.siparisNo}:`))).map((k) => k.siparisNo).join(", ")} siparişinin teslim durumu bu fişin satırlarına göre yeniden hesaplanır.
                                  </div>
                                )}
                              </div>
                              <div style={{ fontWeight: 700, color: "var(--erp-warn)" }}>Bu fişin tüm hareketleri iptal edilsin mi? Bu işlem geri alınamaz.</div>
                            </div>
                          );
                        })()}
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            data-evet-temizle="1"
                            className="btn-primary"
                            style={{ padding: "6px 12px", fontSize: 12 }}
                            onClick={() => { onYetimFisTemizle(f); setTemizlemeOnayi(null); setAcikFis(null); }}
                          >
                            Evet, fişi iptal et
                          </button>
                          <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => setTemizlemeOnayi(null)}>
                            Vazgeç
                          </button>
                        </div>
                      </div>
                    )}
                    {/* Cari ekstresiyle AYNI bileşen — iki ekranın ayrışmaması için. */}
                    {urunGruplari.length > 0 && (
                      <div style={{ marginBottom: yapisizHareketler.length > 0 ? 8 : 0 }}>
                        <FisKalemMatrisi urunGruplari={urunGruplari} stok={stok} />
                      </div>
                    )}
                    {yapisizHareketler.map((h) => (
                      <div key={h.id} style={{ fontSize: 12, color: "var(--erp-text-2)" }}>{h.aciklama || "—"}
                        {/* MAAŞIN GİDER KARŞILIĞI (v1.697): bölüm kartı; yoksa uyarı. */}
                        {tanimlar && (maasHareketiMi(h)) && (() => {
                          const k = maasGiderKarti(tanimlar, h);
                          return <span data-maas-karti={k ? k.ad : ""} style={{ marginLeft: 8, fontWeight: 700, color: k ? "var(--erp-primary)" : "var(--erp-warn)" }}>{k ? `→ ${k.ad}` : "⚠ gider kartı yok (personel bir bölüme bağlı değil)"}</span>;
                        })()}
                      </div>
                    ))}
                    {kasaHareketleri.map((h) => (
                      <div key={h.id} data-fis-kasa-satir={h.hesapId} style={{ fontSize: 12, color: "var(--erp-text-2)", display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <b style={{ color: h.yon === "Çıkış" ? "var(--erp-warn)" : "var(--erp-primary)" }}>{h.yon === "Çıkış" ? "↑ Çıkış" : "↓ Giriş"}</b>
                        <span>{h.hesapAd || h.hesapId}</span>
                        <span className="mono">{(Number(h.tutar) || 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[h.paraBirimi] || h.paraBirimi || ""}</span>
                        {h.aciklama && <span>· {h.aciklama}</span>}
                      </div>
                    ))}
                    {/* "… carisine git" düğmesi KALDIRILDI (kullanıcı, 18 Eylül: "ikisi aynı şey").
                        Cari adı başlıkta ZATEN yazıyor ve artık tıklanabilir; ikinci bir düğme
                        aynı yere iki yol demekti. */}
                  </div>
                  );
                })()}
              </div>
            );
          })}
          {filtreli.length > gorunenSayi && (
            <button type="button" className="btn-ghost" data-fis-daha-fazla="1"
              onClick={() => setGorunenSayi((n) => n + FIS_SAYFA)}
              style={{ justifySelf: "center", padding: "8px 18px", fontSize: 13, fontWeight: 700 }}>
              Daha fazla göster ({gorunenSayi} / {filtreli.length})
            </button>
          )}
        </div>
        </div>
      )}
    </div>
  );
}

