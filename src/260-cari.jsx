// PERSONEL BARKOD KODU (v1.731.2'de ortak yardımcıya çıktı; kural v1.4xx'teki barkodOtomatikAta ile aynı): kod, seçilen
// prosesin SAYI BANDINDAN (başlangıç no + 999, örn. Kesim 1000-1999) gelir — bantta kullanılan en büyük kodun bir fazlası,
// bant boşsa başlangıç no. Kimin hangi prosese etiketli olduğuna bakılmaz: etiketler eksik/karışık olsa da numara her zaman
// doğru prosesin aralığından çıkar. `haricId`: kendi eski kodu hesaba katılmasın (yeni caride yok).
function sonrakiPersonelBarkodu(cariler, prosesler, prosesAdi, haricId) {
  const prosesTanim = (prosesler || []).find((p) => p.ad === prosesAdi);
  const baslangic = prosesTanim ? (prosesTanim.baslangicNo ?? 1000) : 1000;
  const bandSonu = baslangic + 999;
  const kodlar = (cariler || [])
    .filter((c) => c.id !== haricId && c.barkodKodu && /^\d+$/.test(c.barkodKodu))
    .map((c) => parseInt(c.barkodKodu, 10))
    .filter((kod) => kod >= baslangic && kod <= bandSonu);
  return kodlar.length > 0 ? Math.max(...kodlar) + 1 : baslangic;
}

function CariModule({ onParaFisi, onFisIptal, tanimlar, onTanimlarKaydet, onMuhasebeKaydet, kullaniciYetkisiVar, siteYonetici = false, onCarilerTazele, onayIste, onayAcik, giderKartlari, kapsam = "cari", onOdemeAlaniGit, onOdemeKaydet, onFiseGitNo, muhasebe, kurlar, onMuhasebeHareketi, cariler, onSave, showToast, onFisSil, siparisler, onGoToSiparis, stok, firmaBilgileri, tanimlarProsesler, tanimlarAraProsesler, onCopaAt, onStokFisiAc, tanimlarFiyatGruplari, onPencereAc, onCekEkle, odemeHedefi, onOdemeHedefiTuketildi, hedefCariId, onHedefCariTuketildi }) {
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState("");
  const [cariTipSekme, setCariTipSekme] = useState("Tümü");
  // AYNI ANDA TEK KART AÇIK. Her kart kendi açıklık durumunu tutunca birkaç kart üst üste
  // açılıyor ve liste okunamaz hale geliyordu — cari kartı uzun (hareketler, prosesler, formlar).
  // Açık kartın kimliği burada tutulur; yeni bir kart açılınca öncekinin durumu kendiliğinden
  // kapanır. Aynı karta tekrar tıklamak onu kapatır.
  const [acikCariId, setAcikCariId] = useState(null);
  const [pasifSekme, setPasifSekme] = useState(false);
  const [personelProsesSekme, setPersonelProsesSekme] = useState("Tümü");
  // ÜST SEKME (v1.619.0 — kullanıcı: "cari bölümüne rapor yapalım"): Liste (kartlar) · Raporlar (262 CariRaporlari).
  const [cariUstSekme, setCariUstSekme] = useState("liste");
  // ÖDEME & TAHSİLAT GÖRÜNÜMÜ (v1.645.8 — kullanıcı: "Ödeme & Tahsilat sekme olsun; kasa, banka, çek, senet hepsi
  // içerisinde olsun, ödemeler ve tahsilatların girileceği yer"). Finans menüsünde ayrı öğe ama AYNI CariModule örneği
  // (`kapsam="odeme"`, 100'de Mamul Stok / Çek & Senet deseni): form cari kartındaki formun KENDİSİ (265 — kasa/banka,
  // kur çevrimi, çek/senet bilgileri ve Çek & Senet'e kaydı) — ikinci bir ödeme formu yazılmadı, kurallar tek yerde.
  // Akış: Tahsilat/Ödeme → ödeme şekli → cari; seçilen carinin kartı açık gelir, form dolu (`odemeHedefi` yolu).
  const [odemeTip, setOdemeTip] = useState("Tahsilat");
  const [odemeSekliSecim, setOdemeSekliSecim] = useState("Nakit");
  const [odemeCariId, setOdemeCariId] = useState("");
  const [odemeYerelHedef, setOdemeYerelHedef] = useState(null);
  const [odemeListeSuzgec, setOdemeListeSuzgec] = useState("Tümü");
  // BAŞLIK SÜZGEÇLERİ (v1.688.3 — kullanıcı: "girilen kayıtlar rapor gibi filtre olsun başlıklara"): raporlardaki başlık
  // altı kutularla aynı kural (245 `raporKolonAra`): metin içerir, tarih "16.10" ya da "16.10.2026", tutar ">1000",
  // "<500", "100-200".
  const [odemeKolonArama, setOdemeKolonArama] = useState({});
  // DEFTER SÜZGECİ (v1.665.2 — kullanıcı: "son tahsilatları genel ve muhasebe olarak defterlere ayır"). Kural ERP'nin
  // geri kalanıyla aynı: "Muhasebe" defterindeki kayıt hem Genel'de hem Resmi'de sayılır (defterKapsar).
  const [odemeDefterSuzgec, setOdemeDefterSuzgec] = useState("Tümü");
  const [odemeKartGoster, setOdemeKartGoster] = useState(false);
  const [odemeHesapSecim, setOdemeHesapSecim] = useState({});   // { Nakit: "kasa:id", "Havale/EFT": "banka:id", … } — şekil başına hatırlanır   // kısa form yerine carinin kartı (hareketlerine bakmak için)
  // GELİR / GİDER KARTI (v1.674.0 — kullanıcı: "kasa banka ekranında hareket girmesin, ödeme ve tahsilatta giriliyor";
  // "cari boş seçilmesin, gelir veya gider kartlarımız listelensin, boş ödeme olmaz"). Karşı taraf cari YA DA kart.
  const [odemeKartId, setOdemeKartId] = useState("");
  // KASA / BANKA AÇMA (v1.744.35 — kullanıcı: "kasa banka açma işlerimizi kasanın yanına ekleme tuşu ekleyerek yapabiliriz"):
  // Kasa & Banka ekranındaki "Yeni Kasa / Banka" düğmesi kalktı; hesap, ödeme şeklinin hesap satırındaki + ile açılır.
  // { tur: "kasa" | "banka", ad, banka, iban, paraBirimi } | null
  const [hesapEkleForm, setHesapEkleForm] = useState(null);
  const odemeFormunuAc = (cariId, tip, sekil) => {
    setOdemeKartGoster(false);
    if (cariId) setOdemeKartId("");
    setOdemeCariId(cariId || "");
    setOdemeYerelHedef(cariId ? { cariId, tip, odemeSekli: sekil } : null);
  };
  // CARİ VİRMANI KAYDI (v1.744.35, 337): yalnız sunucu fiş defteri yolunda — iki carinin satırı TEK para fişinde (CVR-…, App
  // `paraFisiKes` kapısı, `ekCariler`). Eski yolda iki ayrı yazma yarım kalabilirdi: virman hiç yazılmaz, kullanıcıya söylenir.
  // Döner: true (kesildi; kapı numarayla bildirdi) | false (yazılamadı — form dolu kalır).
  async function cariVirmaniKaydet(ilkCariId, { karsiCariId, ilk, karsi }) {
    if (!onParaFisi || !fisKesYolu()) { showToast("Cari virmanı fiş defteri kurulu değilken yapılamaz"); return false; }
    // Kapıda da aynı kural (337 `cariVirmanDogrula`) + satırlar kuralla uyumlu mu: iki satır aynı tutar, ikisi de ilk carinin
    // para biriminde, karşılıklı yön.
    const ilkCari = (cariler || []).find((c) => c.id === ilkCariId), karsiCari = (cariler || []).find((c) => c.id === karsiCariId);
    const hata = cariVirmanDogrula({ ilkCari, karsiCari, tutar: ilk && ilk.tutar })
      || (!ilk || !karsi || ilk.tutar !== karsi.tutar || ilk.yon === karsi.yon
        || ilk.paraBirimi !== ((ilkCari && ilkCari.paraBirimi) || "TRY") || karsi.paraBirimi !== ilk.paraBirimi ? "Virman satırları tutarsız — kaydedilmedi" : null);
    if (hata) { showToast(hata); return false; }
    const r = await onParaFisi({ fis: { tur: CARI_VIRMAN_TURU, onek: paraFisOneki(CARI_VIRMAN_TURU), kaynak: "Ödeme & Tahsilat", ek: { karsiCariId } },
      cariId: ilkCariId, hareketler: [ilk], ekCariler: [{ cariId: karsiCariId, hareketler: [karsi] }],
      anahtar: `cari-virman|${ilkCariId}|${karsiCariId}|${ilk.tutar}`, hataEtiketi: "Cari virmanı" });
    return !!r;
  }
  // SİPARİŞTEN GELEN TAHSİLAT/ÖDEME HEDEFİ (v1.612.0): süzgeçleri sıfırla (kart listede görünsün) ve o kartı aç.
  // Formu doldurma işi kartın kendisinde (CariCard, `odemeHedefi` etkisi); hedefi de o tüketir.
  useEffect(() => {
    if (!odemeHedefi) return;
    setQuery("");
    setCariTipSekme("Tümü");
    setPasifSekme(false);
    setAcikCariId(odemeHedefi.cariId);
  }, [odemeHedefi]);
  // CARİ KARTINA GİT (v1.638.0, 100 `cariyeGit`): aynı süzgeç sıfırlama, kart açılır ve görünür yere kaydırılır.
  useEffect(() => {
    if (!hedefCariId) return;
    setQuery("");
    setCariTipSekme("Tümü");
    setPasifSekme(false);
    setCariUstSekme("liste");
    setAcikCariId(hedefCariId);
    if (onHedefCariTuketildi) onHedefCariTuketildi();
    const id = hedefCariId;
    setTimeout(() => {
      const k = document.querySelector(`[data-cari-kart-id="${id}"]`);
      if (k && k.scrollIntoView) k.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 350);
  }, [hedefCariId]);
  // LİSTE DEFTERİ (v1.543.0 — kullanıcı: "Resmi defter olmayan yer kaldı mı?" → "Diğerlerini yap"). Satır
  // bakiyesi, üstteki Alacak/Borç/Net özeti ve dip toplam seçilen deftere göre (Muhasebe ikisine de girer).
  // Açık kartın içindeki Genel/Resmi ayrımı ve ekstre süzgeci ayrı — kartta zaten var.
  const [listeDefter, setListeDefter] = useState("Tümü");
  const [form, setForm] = useState(emptyForm());

  function emptyForm() {
    // PARA BİRİMİ FORMDA SORULUYOR (kullanıcı, 9 Eylül: "cari açılışta varsayılan para birimi
    // seçmiyoruz ki, bilgiyi neden alıyor?").
    //
    // Haklıydı: alan formda HİÇ YOKTU. Cari sessizce "TRY" olarak kaydediliyor, kullanıcı ancak
    // kartını açıp düzenlerse fark ediyordu. v1.210.0'da hareket ve fiş formları bu alanı
    // varsayılan olarak kullanmaya başladı — yani sorulmayan bir bilgi karar veriyordu.
    //
    // Varsayılan yine TRY: çoğu cari TL, her seferinde seçtirmek gereksiz. Ama artık GÖRÜNÜR ve
    // değiştirilebilir; sessiz bir varsayım değil.
    // TÜM BİLGİLER AÇILIŞTA (v1.731.2 — kullanıcı: "Cari açarken tüm bilgileri girebilelim, cari kaydedip sonra
    // düzenleme ekranı açmak gerekiyor şuanda"). Kartın Bilgiler sekmesindeki ve mor şeritteki alanlar burada da var.
    return { unvan: "", tip: "Müşteri", telefon: "", vergiNo: "", adres: "", ulke: "", notlar: "", paraBirimi: "TRY",
      whatsapp: "", eposta: "", resmiUnvan: "", vergiDairesi: "", tckn: "", il: "", ilce: "", efaturaMukellef: "", efaturaEtiket: "",
      fiyatGrubuId: "", resim: "", renk: "", barkodKodu: "", bagliProsesler: [] };
  }

  function yeniCariEkBilgileri(f) {
    const personel = f.tip === "Personel";
    const ek = {};
    const metin = (alan) => { const v = String(f[alan] || "").trim(); if (v) ek[alan] = v; };
    ["whatsapp", "eposta"].forEach(metin);
    if (!personel) {
      ["resmiUnvan", "vergiDairesi", "tckn", "il", "ilce"].forEach(metin);
      if (f.efaturaMukellef) ek.efaturaMukellef = f.efaturaMukellef;
      if (f.efaturaMukellef === "evet") metin("efaturaEtiket");
      if (f.fiyatGrubuId && yeniCariFiyatGruplari(f.tip).some((g) => g.id === f.fiyatGrubuId)) ek.fiyatGrubuId = f.fiyatGrubuId;
    }
    if (f.resim) ek.resim = f.resim;
    if (/^#[0-9a-f]{6}$/i.test(f.renk || "")) ek.renk = f.renk;
    if (personel) {
      metin("barkodKodu");
      if ((f.bagliProsesler || []).length) ek.bagliProsesler = f.bagliProsesler;
    }
    return ek;
  }
  // Kartın Bilgiler sekmesindeki kural: tedarikçiye alış, müşteriye satış grupları; "Her İkisi" ikisini de görür.
  function yeniCariFiyatGruplari(tip) {
    if (tip === "Personel") return [];
    return (tanimlarFiyatGruplari || []).filter((g) => tip === "Her İkisi" || g.tip === (tip === "Tedarikçi" ? "Alış" : "Satış"));
  }

  function addCari() {
    if (!form.unvan.trim()) return showToast("Cari unvanı gerekli");
    // Hatalı ya da başka caride kayıtlı vergi no: engellenmez, sorulur (077-vergino — yurt dışı cari,
    // aynı firmanın hem müşteri hem tedarikçi kaydı gibi bilinçli durumlar olabilir).
    const vergiUyarilari = vergiNoUyarilari(cariler, form.vergiNo);
    if (vergiUyarilari.length && !window.confirm(`${vergiUyarilari.join("\n")}\n\nYine de kaydedilsin mi?`)) return;
    // Kullanıcı kaydı (v1.744.87, 013): unvan oluşturma anında düzelir — hangi yoldan kaydedilirse kaydedilsin.
    const cari = kullaniciKaydi({
      id: uid("cari"),
      unvan: form.unvan.trim(),
      tip: form.tip,
      telefon: form.telefon.trim(),
      vergiNo: vergiNoKaydedilecek(form.vergiNo),
      adres: form.adres.trim(),
      // ÜLKE (v1.612.0 — kullanıcı: "caride ülke de girebilelim"): yurt dışı müşteri (Tiran, Arnavutluk gibi) için.
      // Sütun değil `ek` (semaDisiHam); e-faturada alıcı ülkesi buradan, boşsa Türkiye.
      ...(form.ulke && form.ulke.trim() ? { ulke: form.ulke.trim() } : {}),
      ...(form.altTip ? { altTip: form.altTip } : {}),
      notlar: form.notlar.trim(),
      paraBirimi: form.paraBirimi || "TRY",
      // Açılışta girilen öteki bilgiler (v1.731.2): yalnız doldurulanlar yazılır — kartta sonradan girilenle aynı biçim.
      ...yeniCariEkBilgileri(form),
      // SİTEDE ÖDEME ŞEKLİ SORULSUN (v1.652.0 — kullanıcı: "herkes bu şekilde devam etmesin; yeni müşteri ve seçtiğimiz
      // müşteri için bu şekilde olsun"): yeni müşteride açık başlar; eski müşterilerde kapalı (cari kartından açılır).
      ...(form.tip === "Müşteri" || form.tip === "Her İkisi" ? { siteOdemeSor: true } : {}),
      hareketler: [],
    }, ["unvan"]);
    onSave([cari, ...cariler]);
    setForm(emptyForm());
    setShowForm(false);
    showToast("Cari eklendi");
  }

  // Ürün silmedeki politikanın CARİ karşılığı: geçmişi olan cari silinmez, onayla da silinmez.
  // Eskiden "Hareketleri de Sil ve Cariyi Sil" seçeneği vardı; bu, carinin tüm borç/alacak geçmişini
  // ve o hareketlere bağlı stok/sipariş etkilerini birlikte götürüyordu. Cari hareketi bir muhasebe
  // kaydıdır — silinmesi bakiyeyi değiştirir, mutabakatı bozar ve karşı taraftaki kasa/banka
  // kayıtlarını yetim bırakır. Bir tıkla geri alınamaz bir zincir başlıyordu.
  function removeCari(id) {
    const cari = cariler.find((c) => c.id === id);
    if (!cari) return;

    // Bu cariye ait bir sipariş varsa (Alış/Satış) — silme kesinlikle engellenir. Cariyi silmek,
    // bu siparişleri "sahipsiz" (var olmayan bir cariye bağlı) bırakır, bu asla izin verilmemeli.
    const bagliSiparis = (siparisler || []).find((s) => s.cariId === id);
    if (bagliSiparis) {
      showToast(`"${cari.unvan}" silinemiyor — bu cariye ait "${bagliSiparis.siparisNo}" siparişi var. Önce o siparişi silin/başka cariye taşıyın.`);
      return;
    }

    // Bu cariye ait bir stok giriş/çıkış hareketi varsa (örn. bu cariden alınan/bu cariye satılan
    // ürün hareketleri) — silme engellenir, aksi halde stok geçmişinde "sahipsiz" bir kayıt kalır.
    const bagliStokHareketi = (stok || []).some((p) => (p.hareketler || []).some((h) => h.cariId === id));
    if (bagliStokHareketi) {
      showToast(`"${cari.unvan}" silinemiyor — bu cariye ait stok giriş/çıkış hareketi var.`);
      return;
    }

    const hareketSayisi = (cari.hareketler || []).length;
    if (hareketSayisi > 0) {
      const borcSayisi = (cari.hareketler || []).filter((h) => h.yon === "Borç").length;
      const alacakSayisi = hareketSayisi - borcSayisi;
      showToast(
        `"${cari.unvan}" silinemez — ${hareketSayisi} hareket kayıtlı (${borcSayisi} borç, ${alacakSayisi} alacak). ` +
        "Geçmişi olan cari silinmez; kullanımdan kaldırmak için yeni işlem girmeyin."
      );
      return;
    }
    // Hareketsiz cari doğrudan siliniyor — çöp kaydı burada alınır (cascade yolunda zaten alınıyor).
    if (onCopaAt) {
      onCopaAt("cari", cari.unvan, cari, {
        ozet: `${cari.tip || "Cari"} — hareketsiz`,
        yanEtkiliMi: false,
      });
    }
    onSave(cariler.filter((c) => c.id !== id));
    showToast("Cari silindi — Tanımlar > Çöp Kutusu'ndan geri alınabilir");
  }

  // hareket tekil bir obje ya da (Muhasebe defterinde olduğu gibi) bir dizi olabilir — hepsi TEK seferde eklenir.
  function addHareket(cariId, hareketVeyaDizi) {
    const gelenler = Array.isArray(hareketVeyaDizi) ? hareketVeyaDizi : [hareketVeyaDizi];
    if (donemKilidiEngel(gelenler.map((h) => h && h.tarih), showToast, "Cari hareketi")) return false;
    // TEK ÇAĞRI = TEK FİŞ. Muhasebe defterinde aynı işlem Genel+Resmi olarak iki kayıt üretiyor;
    // numarayı kayıt başına üretmek onlara AYRI numaralar verir ve tek işlem iki fiş gibi görünürdü.
    const yeniNo = fisNoSiradaki(fisOnEki((gelenler[0] || {}).islemTipi), tumFisNumaralari(cariler));
    const eklenecekler = gelenler
      // SON SAVUNMA HATTI — bkz. addCariHareketFromStok. Fişsiz hareket buradan da geçemez.
      // SON SAVUNMA HATTI — bkz. addCariHareketFromStok.
      .map((h) => ({
        ...h, id: h.id || uid("hrk"),
        // Sıra numarası mevcut numaralardan hesaplanıyor; aynı çağrıda birden çok hareket varsa
        // (Muhasebe defterinin Genel+Resmi çifti) hepsi AYNI numarayı alır — onlar tek fiştir.
        fisNo: h.fisNo || yeniNo,
        zaman: h.zaman || new Date().toISOString(),
        // `islemTipi` yalnızca numarayı seçmek için taşındı; kayda yazılmıyor.
        islemTipi: undefined,
      }));
    const next = cariler.map((c) =>
      c.id === cariId ? { ...c, hareketler: [...eklenecekler, ...(c.hareketler || [])] } : c
    );
    onSave(next);
    showToast("Hareket eklendi");
  }



  function updateCariField(cariId, field, value) {
    const next = cariler.map((c) => (c.id === cariId ? { ...c, [field]: value } : c));
    onSave(next);
  }

  // Birden fazla alanı TEK seferde (atomik) günceller — iki ayrı updateCariField çağrısı aynı anda
  // yapılırsa ikincisi birincinin değişikliğini görmeyip üzerine yazabilir, bu yüzden ayrı bir fonksiyon.
  function updateCariFields(cariId, fields) {
    const next = cariler.map((c) => (c.id === cariId ? { ...c, ...fields } : c));
    onSave(next);
  }

  // Bir personelin "Bağlı Prosesler" seçimini değiştirir — SADECE ekler/çıkarır, barkod koduna dokunmaz.
  function bagliProsesToggle(cariId, prosesAdi) {
    const cari = cariler.find((c) => c.id === cariId);
    if (!cari) return;
    const mevcutBagli = cari.bagliProsesler || [];
    const seciliMi = mevcutBagli.includes(prosesAdi);
    const yeniBagli = seciliMi ? mevcutBagli.filter((x) => x !== prosesAdi) : [...mevcutBagli, prosesAdi];
    updateCariField(cariId, "bagliProsesler", yeniBagli);
  }

  // Açıkça seçilen BİR proses için, o prosesin sırasında kalan bir sonraki barkod kodunu hesaplayıp
  // atar (Kesim: 1000, 1001, 1002... gibi) — proses tanımındaki "Başlangıç No"dan başlar, o prosese
  // zaten bağlı personellerin kodlarının en büyüğünün bir fazlasını kullanır. Personel bu prosese
  // henüz bağlı değilse otomatik olarak bağlı prosesler listesine de eklenir.
  function barkodOtomatikAta(cariId, prosesAdi) {
    if (!prosesAdi) {
      showToast("Önce bir proses seçin");
      return;
    }
    const cari = cariler.find((c) => c.id === cariId);
    if (!cari) return;

    const yeniKod = sonrakiPersonelBarkodu(cariler, tanimlarProsesler, prosesAdi, cariId);

    const mevcutBagli = cari.bagliProsesler || [];
    const yeniBagli = mevcutBagli.includes(prosesAdi) ? mevcutBagli : [...mevcutBagli, prosesAdi];

    updateCariFields(cariId, { bagliProsesler: yeniBagli, barkodKodu: String(yeniKod) });
    showToast(`"${prosesAdi}" için barkod kodu atandı: ${yeniKod}`);
  }

  // Sekme sayıları ile listenin AYNI temele oturması şart. Önceden sayılar ham `cariler`
  // listesinden hesaplanıyordu; liste ise pasif ve arama süzgeçlerinden geçiyordu.
  // Sonuç: "Tümü (9)" yazarken liste boş çıkabiliyordu — kullanıcı için "tutarsız çalışıyor".
  //
  // Ortak taban: aktif/pasif ayrımı ve arama uygulanmış hâl. Tip sekmeleri bunun ÜZERİNE biner,
  // sayılar da bu tabandan sayılır.
  const cariTaban = cariler
    .filter((c) => (pasifSekme ? !!c.pasif : !c.pasif))
    .filter((c) =>
      // KOD DA ARANIYOR: kodun görünür olmasının tek anlamı onunla bulunabilmesi.
      // RESMİ ÜNVAN DA ARANIYOR (v1.666.0 — "aramalarda ikisi de görünsün").
      `${c.unvan} ${c.resmiUnvan || ""} ${c.telefon} ${c.vergiNo} ${cariKodMetni(c)}`.toLocaleLowerCase("tr-TR").includes(query.toLocaleLowerCase("tr-TR"))
    );

  const filtered = cariTaban
    .filter((c) => cariTipSekme === "Tümü" || cariTipEtiketi(c) === cariTipSekme)
    .filter((c) =>
      cariTipSekme !== "Personel" || personelProsesSekme === "Tümü" || (c.bagliProsesler || []).includes(personelProsesSekme)
    );

  // defter verilmezse tüm hareketleri (Genel + Resmi) toplar; "Genel" ya da "Resmi" verilirse sadece o deftere aittir.
  const pasifCariSayisi = cariler.filter((c) => c.pasif).length;

  // ÖZET DE PARA BİRİMİ BAZINDA: farklı para birimlerindeki alacakları toplayıp tek sembolle
  // yazmak, yapılmamış bir kur çevrimini yapılmış gibi gösteriyordu.
  // 7b-1: bir carinin bakiyesi gizliyse (200 `bakiyeGizliMi`) özet toplamları da gizli — kısmi toplam gizli bakiyeyi farkla verirdi.
  const ozetGizli = cariler.some((c) => bakiyeGizliMi(cariBakiyeleri(c, listeDefter)));
  const toplamAlacak = ozetGizli ? gizliBakiye() : {};
  const toplamBorc = ozetGizli ? gizliBakiye() : {};
  if (!ozetGizli) cariler.forEach((c) => {
    Object.entries(cariBakiyeleri(c, listeDefter)).forEach(([pb, t]) => {
      if (t > 0) toplamAlacak[pb] = (toplamAlacak[pb] || 0) + t;
      else if (t < 0) toplamBorc[pb] = (toplamBorc[pb] || 0) - t;
    });
  });

  if (kapsam === "odemerapor") {
    return <OdemeRaporu cariler={cariler} muhasebe={muhasebe}
      onCariAc={(id) => { setOdemeCariId(id); setOdemeYerelHedef(null); setOdemeKartGoster(true); if (onOdemeAlaniGit) onOdemeAlaniGit("odemetahsilat"); }} />;
  }
  if (kapsam === "odeme") {
    const odemeCari = cariler.find((c) => c.id === odemeCariId) || null;
    // SON TAHSİLAT VE ÖDEMELER: bütün carilerin para hareketleri (THS-/ODM- fişleri, 200 `paraHareketiMi`), yeniden eskiye.
    const sonHareketler = [];
    // İŞLEM YAPILAN HESAP (v1.688.2 — kullanıcı: "işlem yapılan hesap da çıksın"): cari hareketinde `hesapAd` (yoksa
    // kasa/banka tarafındaki bağlı hareketten, `muhasebeBagId`), kart hareketinde hareketin bulunduğu hesap.
    const bagHesap = {};
    [...((muhasebe && muhasebe.kasalar) || []), ...((muhasebe && muhasebe.bankalar) || [])]
      .forEach((hs) => (hs.hareketler || []).forEach((x) => { if (x.muhasebeBagId) bagHesap[x.muhasebeBagId] = hs.ad; }));
    cariler.forEach((c) => (c.hareketler || []).forEach((h) => {
      if (!paraHareketiMi(h)) return;
      const tip = paraHareketTipi(h) === "Ödeme" ? "Ödeme" : "Tahsilat";   // v1.744.11: ÖD- (sunucu fişi) de ödeme
      if (odemeListeSuzgec !== "Tümü" && tip !== odemeListeSuzgec) return;
      if (odemeDefterSuzgec !== "Tümü" && !defterKapsar(h.defter || "Genel", odemeDefterSuzgec)) return;
      // Defter süzgeci Resmi ise satır Resmi tutar/açıklamasıyla (200 hareketDefterde).
      sonHareketler.push({ c, h: hareketDefterde(h, odemeDefterSuzgec), tip });
    }));
    // GELİR / GİDER KARTI HAREKETLERİ DE LİSTEDE (v1.687.0 — kullanıcı: "gelir gider altta görünmüyor"). Kart girişleri
    // cariye değil yalnız kasaya/bankaya yazılıyor (`giderKartId`); liste yalnız cari hareketlerini dolaştığı için
    // görünmüyorlardı. Giriş = gelir (Tahsilat), çıkış = gider (Ödeme); tutar kasanın biriminde; Resmi süzgecinde
    // kartın Resmi tutarı (resmiPB/resmiTutar, 260 KartOdemeSatiri).
    [...((muhasebe && muhasebe.kasalar) || []).map((hs) => ({ hs, sekil: "Nakit" })), ...((muhasebe && muhasebe.bankalar) || []).map((hs) => ({ hs, sekil: "Havale" }))]
      .forEach(({ hs, sekil }) => (hs.hareketler || []).forEach((x) => {
        if (!x.giderKartId) return;
        const tip = x.yon === "Giriş" ? "Tahsilat" : "Ödeme";
        if (odemeListeSuzgec !== "Tümü" && tip !== odemeListeSuzgec) return;
        if (odemeDefterSuzgec !== "Tümü" && !defterKapsar(x.defter || "Genel", odemeDefterSuzgec)) return;
        const resmi = odemeDefterSuzgec === "Resmi" && x.resmiPB && x.resmiTutar != null;
        sonHareketler.push({ c: { id: null, unvan: x.giderKartAd || "Gelir/gider kartı", kartMi: true }, tip,
          ham: { ...x, hesapTur: sekil === "Nakit" ? "kasa" : "banka", hesapId: hs.id },
          h: { ...x, hesapAd: hs.ad, odemeSekli: x.odemeSekli || sekil, paraBirimi: resmi ? x.resmiPB : (hs.paraBirimi || "TRY"), tutar: resmi ? x.resmiTutar : x.tutar,
            aciklama: (resmi && x.resmiAciklama) || x.aciklama || `${tip === "Tahsilat" ? "Gelir" : "Gider"} (${hs.ad})` } });
      }));
    // SIRA: tarih (yeni üstte), aynı gün içinde FİŞ NO'ya göre (v1.688.0 — kullanıcı: "fiş no olsun, ona göre sıralansın").
    // Numara gün kodunu ve sırayı taşıdığından (THS-1016001…) büyük numara sonra girilen kayıttır; numarasız eski kayıtlar
    // günün sonunda (altta). THS ile ODM aynı gün aynı sırayı paylaşmıyor: karşılaştırma ön ekten sonraki sayıyla.
    const fisSira = (no) => { const m = String(no || "").match(/(\d+)$/); return m ? m[1].padStart(12, "0") : ""; };
    const ODEME_SON_ALANLAR = [
      { anahtar: "tarih", ad: "Tarih", tip: "tarih" }, { anahtar: "cari", ad: "Cari", tip: "metin" }, { anahtar: "islem", ad: "İşlem", tip: "metin" },
      { anahtar: "sekil", ad: "Şekli", tip: "metin" }, { anahtar: "hesap", ad: "Hesap", tip: "metin" }, { anahtar: "defter", ad: "Defter", tip: "metin" },
      { anahtar: "tutar", ad: "Tutar", tip: "sayi" }, { anahtar: "fisNo", ad: "Fiş No", tip: "metin" }, { anahtar: "aciklama", ad: "Açıklama", tip: "metin" },
    ];
    sonHareketler.sort((a, b) => String(b.h.tarih || "").slice(0, 10).localeCompare(String(a.h.tarih || "").slice(0, 10))
      || fisSira(b.h.fisNo).localeCompare(fisSira(a.h.fisNo))
      || String(b.h.zaman || "").localeCompare(String(a.h.zaman || "")));
    // Süzgeç satırları ekranda görünen değerlerle kurulur (hesap adı, Gelir/Gider etiketi) — kullanıcı gördüğünü arar.
    const sonSatirDegeri = ({ c, h, tip }) => ({
      tarih: String(h.tarih || "").slice(0, 10), cari: c.unvan, islem: c.kartMi ? (tip === "Tahsilat" ? "Gelir" : "Gider") : tip,
      sekil: h.odemeSekli || "", hesap: h.hesapAd || (h.muhasebeBagId && bagHesap[h.muhasebeBagId]) || "", defter: h.defter || "Genel",
      tutar: h.hesapPB && h.hesapTutar != null && h.hesapPB !== (h.paraBirimi || "TRY") ? h.hesapTutar : (h.tutar || 0),
      fisNo: h.fisNo || "", aciklama: h.aciklama || "",
    });
    const suzulenSon = Object.values(odemeKolonArama).some((v) => String(v || "").trim())
      ? (() => { const gecen = new Set(raporKolonAra(sonHareketler.map((x, i) => ({ ...sonSatirDegeri(x), __i: i })), ODEME_SON_ALANLAR, odemeKolonArama).map((r) => r.__i));
          return sonHareketler.filter((_, i) => gecen.has(i)); })()
      : sonHareketler;
    const tipDugmesi = (tip) => {
      const renk = HAREKET_TIPI_RENK[tip];
      const aktif = odemeTip === tip;
      return (
        <button key={tip} type="button" data-odeme-tip={tip}
          onClick={() => { setOdemeTip(tip); if (odemeCariId) odemeFormunuAc(odemeCariId, tip, odemeSekliSecim); }}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 16px", fontSize: 14, fontWeight: 700, cursor: "pointer",
            borderRadius: "var(--erp-r-md)", border: `2px solid ${renk}`, background: aktif ? renk : "#fff", color: aktif ? "#fff" : renk }}>
          <HareketIkonu tip={tip} size={16} /> {tip}
        </button>
      );
    };
    // KASA / BANKA SEÇİMİ (v1.645.13 — kullanıcı: "cari seçilen yere kasa banka seçilsin, hepsi kendi bölümünde"): nakitte
    // yalnız kasalar, havale/EFT ve kredi kartında yalnız bankalar. Seçim şekil başına hatırlanır; yoksa carinin para
    // birimindeki ilk hesap, o da yoksa ilk hesap. (Üstteki kasa/banka/çek özet kartları kullanıcı isteğiyle kalktı.)
    const kisaSekil = KISA_FORM_SEKILLERI.includes(odemeSekliSecim);
    const hesapListesi = !kisaSekil ? [] : (odemeSekliSecim === "Nakit"
      ? ((muhasebe && muhasebe.kasalar) || []).filter((h) => !h.pasif).map((h) => ({ deger: `kasa:${h.id}`, kisaAd: h.ad, pb: h.paraBirimi || "TRY", h }))
      : ((muhasebe && muhasebe.bankalar) || []).filter((h) => !h.pasif).map((h) => ({ deger: `banka:${h.id}`, kisaAd: h.ad, pb: h.paraBirimi || "TRY", h })));
    const seciliHesap = hesapListesi.find((x) => x.deger === odemeHesapSecim[odemeSekliSecim])
      || hesapListesi.find((x) => odemeCari && x.pb === (odemeCari.paraBirimi || "TRY")) || hesapListesi[0] || null;
    // Kutular tahsilatta yeşil, ödemede turuncu (v1.665.1 — 100 .renkli-form).
    return (
      <div data-odeme-tahsilat="1" style={{ "--hrk-renk": odemeTip === "Tahsilat" ? "#2E7D4F" : "#B7791F" }}>
        <div style={{ ...MOR_SERIT_STIL, padding: "10px 12px", marginBottom: 12, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {tipDugmesi("Tahsilat")}{tipDugmesi("Ödeme")}
            <span style={{ fontSize: 12, color: "var(--erp-text-2)", marginLeft: 6 }}>
              {odemeSekliSecim === "Virman"
                ? (odemeTip === "Tahsilat" ? "Cari virmanı: seçilen cariden tahsilat, karşı cariye ödeme (para el değiştirmez; kasa / banka aktarımı Kasa & Banka › Hesaplar arası aktarım)" : "Cari virmanı: seçilen cariye ödeme, karşı cariden tahsilat (para el değiştirmez; kasa / banka aktarımı Kasa & Banka › Hesaplar arası aktarım)")
                : odemeTip === "Tahsilat" ? "Müşteriden / cariden para, çek ya da senet alındı" : "Tedarikçiye / cariye para, çek ya da senet verildi"}
            </span>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)", minWidth: 90 }}>Ödeme şekli</span>
            {/* VİRMAN (v1.744.35, 337): cariden cariye aktarım — kasa / banka yok; gelir / gider kartı seçilemez. */}
            {[...ODEME_SEKILLERI, "Virman"].map((o) => {
              const aktif = odemeSekliSecim === o;
              return (
                <button key={o} type="button" data-odeme-sekli={o}
                  onClick={() => { setOdemeSekliSecim(o); setHesapEkleForm(null); if (o === "Virman") setOdemeKartId(""); if (odemeCariId) odemeFormunuAc(odemeCariId, odemeTip, o); }}
                  style={{ padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", borderRadius: "var(--erp-r-pill)",
                    border: `1.5px solid ${aktif ? "var(--erp-purple)" : "var(--erp-line)"}`, background: aktif ? "var(--erp-purple)" : "#fff",
                    color: aktif ? "#fff" : "var(--erp-text-2)" }}>
                  {o === "Nakit" ? "Nakit (kasa)" : o === "Havale/EFT" ? "Havale / EFT (banka)" : o === "Virman" ? "Cari virmanı (cariden cariye)" : o}
                </button>
              );
            })}
          </div>
          {kisaSekil && (
            <div data-odeme-hesaplar={odemeSekliSecim} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)", minWidth: 90 }}>{odemeSekliSecim === "Nakit" ? "Kasa" : "Banka"}</span>
              {hesapListesi.length === 0 ? (
                <span style={{ fontSize: 12, color: "var(--erp-warn)" }}>{odemeSekliSecim === "Nakit" ? "Kasa" : "Banka"} tanımlı değil — yandaki + ile açın.</span>
              ) : hesapListesi.map((x) => {
                const aktif = seciliHesap && seciliHesap.deger === x.deger;
                return (
                  <button key={x.deger} type="button" data-odeme-hesap={x.kisaAd}
                    onClick={() => setOdemeHesapSecim((o) => ({ ...o, [odemeSekliSecim]: x.deger }))}
                    style={{ padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", borderRadius: "var(--erp-r-pill)",
                      border: `1.5px solid ${aktif ? "#2F6B4F" : "var(--erp-line)"}`, background: aktif ? "#2F6B4F" : "#fff",
                      color: aktif ? "#fff" : "var(--erp-text-2)" }}>
                    {x.kisaAd} <span className="mono" style={{ fontWeight: 400, opacity: 0.85 }}>· {Math.round(hesapBakiyesi(x.h)).toLocaleString("tr-TR")} {PARA_SEMBOLU[x.pb] || x.pb}</span>
                  </button>
                );
              })}
              {onMuhasebeKaydet && (
                <button type="button" data-odeme-hesap-ekle={odemeSekliSecim === "Nakit" ? "kasa" : "banka"}
                  title={odemeSekliSecim === "Nakit" ? "Yeni kasa aç" : "Yeni banka hesabı aç"}
                  onClick={() => setHesapEkleForm((f) => (f ? null : { tur: odemeSekliSecim === "Nakit" ? "kasa" : "banka", ad: "", banka: "", iban: "", paraBirimi: "TRY" }))}
                  style={{ width: 30, height: 30, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                    borderRadius: "var(--erp-r-pill)", border: "1.5px dashed #2F6B4F", background: hesapEkleForm ? alfaEkle("#2F6B4F", "1A") : "#fff", color: "#2F6B4F" }}>
                  <Plus size={15} />
                </button>
              )}
            </div>
          )}
          {kisaSekil && hesapEkleForm && (() => {
            const f = hesapEkleForm;
            const kasaMi = f.tur === "kasa";
            const tumHesaplar = [...((muhasebe && muhasebe.kasalar) || []), ...((muhasebe && muhasebe.bankalar) || [])];
            const kaydet = () => {
              const ad = String(f.ad || "").trim();
              if (!ad) { showToast(kasaMi ? "Kasa adını yazın" : "Hesap adını yazın"); return; }
              const anahtar = kasaMi ? "kasalar" : "bankalar";
              // Kasa & Banka ekranının eski "Yeni Kasa / Banka" formuyla AYNI kayıt (205 `hesapEkle`): kimlik, boş hareketler, alanlar.
              const yeni = { id: uid(f.tur), hareketler: [], ad, paraBirimi: f.paraBirimi || "TRY",
                ...(kasaMi ? {} : { banka: String(f.banka || "").trim(), iban: String(f.iban || "").trim() }) };
              onMuhasebeKaydet({ ...muhasebe, [anahtar]: [...((muhasebe && muhasebe[anahtar]) || []), yeni] });
              setOdemeHesapSecim((o) => ({ ...o, [odemeSekliSecim]: `${f.tur}:${yeni.id}` }));
              setHesapEkleForm(null);
              showToast(`"${ad}" eklendi`);
            };
            const alan = (k, etiket, ph) => (
              <label key={k} style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)" }}>
                {etiket}
                <input value={f[k] || ""} data-hesap-ekle-alan={k} placeholder={ph} list={`odeme-hesap-oneri-${k}`}
                  onChange={(e) => setHesapEkleForm({ ...f, [k]: e.target.value })}
                  onKeyDown={(e) => { if (e.key === "Enter") kaydet(); if (e.key === "Escape") setHesapEkleForm(null); }}
                  style={{ ...inputStyle, width: k === "iban" ? 220 : 160 }} />
                <datalist id={`odeme-hesap-oneri-${k}`}>
                  {[...new Set(tumHesaplar.map((h) => String(h[k] || "").trim()).filter(Boolean))].map((v) => <option key={v} value={v} />)}
                </datalist>
              </label>
            );
            return (
              <div data-odeme-hesap-ekle-formu={f.tur} style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap", padding: "8px 10px", marginLeft: 96,
                background: "#fff", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)" }}>
                {alan("ad", kasaMi ? "Kasa adı" : "Hesap adı", kasaMi ? "örn. Ana Kasa" : "örn. Ziraat Vadesiz")}
                {!kasaMi && alan("banka", "Banka", "örn. Ziraat Bankası")}
                {!kasaMi && alan("iban", "IBAN", "TR..")}
                <label style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11, fontWeight: 700, color: "var(--erp-text-2)" }}>
                  Para birimi
                  <select value={f.paraBirimi} data-hesap-ekle-pb="1" onChange={(e) => setHesapEkleForm({ ...f, paraBirimi: e.target.value })} style={{ ...inputStyle, width: 80 }}>
                    {MUHASEBE_PARA_BIRIMLERI.map((pb) => <option key={pb} value={pb}>{pb}</option>)}
                  </select>
                </label>
                <button type="button" className="btn-primary btn-save" data-hesap-ekle-kaydet="1" onClick={kaydet}><Save size={14} /> {kasaMi ? "Kasayı aç" : "Hesabı aç"}</button>
                <button type="button" className="btn-ghost" onClick={() => setHesapEkleForm(null)}>Vazgeç</button>
              </div>
            );
          })()}
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)", minWidth: 90 }}>{odemeSekliSecim === "Virman" ? "Cari" : "Cari / kart"}</span>
            <div style={{ minWidth: 280, flex: "0 1 420px" }}>
              <CariSecici cariler={karsiTarafListesi(cariler, odemeSekliSecim === "Virman" ? [] : giderKartlari)} deger={odemeKartId ? `kart:${odemeKartId}` : odemeCariId} veriAdi="data-odeme-cari"
                placeholder={odemeSekliSecim === "Virman" ? "İlk cariyi ara…" : "Cari ya da gelir/gider kartı ara…"}
                onDegis={(id) => { const k = karsiTarafCoz(id); setOdemeKartId(k.kartId); odemeFormunuAc(k.cariId, odemeTip, odemeSekliSecim); }} />
            </div>
          </div>
        </div>

        {odemeSekliSecim === "Virman" ? (
          odemeCari ? (
            <CariVirmanSatiri key={`${odemeCari.id}|${odemeTip}`} tip={odemeTip} cari={odemeCari} cariler={cariler} showToast={showToast}
              onKaydet={(k) => cariVirmaniKaydet(odemeCari.id, k)} />
          ) : (
            <EmptyState text={`Virman için önce ilk cariyi seçin; ardından karşı cariyi ve tutarı girin.`} />
          )
        ) : odemeKartId && !odemeCari ? (
          !KISA_FORM_SEKILLERI.includes(odemeSekliSecim)
            ? <div style={{ fontSize: 12, color: "var(--erp-warn)" }}>Gelir/gider kartına çek/senet girilmez — nakit, havale ya da kredi kartı seçin.</div>
            : <KartOdemeSatiri key={`${odemeKartId}|${odemeTip}|${odemeSekliSecim}`} tip={odemeTip} kart={giderKartlari.find((k) => k.id === odemeKartId)}
                fisNumaralari={() => [...tumFisNumaralari(cariler), ...[...((muhasebe && muhasebe.kasalar) || []), ...((muhasebe && muhasebe.bankalar) || [])].flatMap((hs) => (hs.hareketler || []).map((x) => x.fisNo).filter(Boolean))]}
                hesap={seciliHesap} showToast={showToast} kurlar={kurlar}
                onKaydet={async (p) => {
                  // TEK FİŞ DEFTERİ (v1.736.0): sunucu yolunda gider / gelir fişi (GD / GL) — kasa satırı tek fişte; yazılamazsa satır dolu kalır.
                  const tur = odemeTip === "Tahsilat" ? "Gelir" : "Gider";
                  if (onParaFisi && fisKesYolu()) {
                    const r = await onParaFisi({ fis: { tur, onek: paraFisOneki(tur), kaynak: "Gelir/Gider kartı", ek: { giderKartId: p.hareket.giderKartId || null } },
                      cariId: null, hareketler: [], kasa: p, anahtar: `kart-odeme|${p.hareket.giderKartId || ""}`, hataEtiketi: tur });
                    return !!r;
                  }
                  onMuhasebeHareketi(p);
                  showToast(`${tur} kaydedildi — ${p.hareket.giderKartAd}${seciliHesap ? ` · ${seciliHesap.kisaAd}` : ""}`);
                  return true;
                }} />
        ) : odemeCari && !odemeKartGoster && KISA_FORM_SEKILLERI.includes(odemeSekliSecim) && onOdemeKaydet ? (
          // KASA & BANKA İŞLEMİ GİBİ (v1.645.10 — kullanıcı: "ödeme için kasa banka işlemleri gibi açabilir"): nakit /
          // havale / kredi kartında cari kartının tamamı açılmaz; tek satırlık kısa form (tarih, tutar, kasa/banka,
          // açıklama — 338, sipariş kartındakiyle aynı çekirdek `kasaCariHareketiKur`). Çek / senette çek bilgileri
          // gerektiği için cari kartının formu açılır (aşağıda).
          <div data-odeme-kisa-form="1">
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 6, flexWrap: "wrap" }}>
              <b style={{ fontSize: 14 }}>{odemeCari.unvan}</b>
              <span className="mono" style={{ fontSize: 12, color: "var(--erp-text-2)" }}>
                Bakiye: {bakiyeGizliMi(cariBakiyeleri(odemeCari)) ? GIZLI_HUCRE : Object.entries(cariBakiyeleri(odemeCari)).filter(([, t]) => Math.abs(t) > 0.004)
                  .map(([pb, t]) => `${t > 0 ? "+" : ""}${t.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb}`).join(" · ") || "0"}
              </span>
              <button type="button" className="btn-ghost" style={{ marginLeft: "auto", padding: "3px 10px", fontSize: 12 }}
                onClick={() => { setOdemeYerelHedef(null); setOdemeKartGoster(true); }}
                title="Cari kartını aç (hareketler, çek/senet)">Cari kartı</button>
            </div>
            <OdemeSatiri key={`${odemeCari.id}|${odemeTip}|${odemeSekliSecim}`}
              tip={odemeTip} odemeSekli={odemeSekliSecim} hesap={seciliHesap} cari={odemeCari} kurlar={kurlar} showToast={showToast}
              onKaydet={async (k) => {
                // Sonuç beklenir (v1.735.0): sunucu fişi kesemezse false — satır dolu kalır; kesince kapı numarayla bildirdi.
                // Bildirim metni bekleme ÖNCESİ (kayıt anının tipi, carisi, hesabı).
                const eskiYolMesaji = `${odemeTip} kaydedildi — ${odemeCari.unvan}${seciliHesap ? ` · ${seciliHesap.kisaAd}` : ""}`;
                const r = await onOdemeKaydet(k);
                if (r === false) return false;
                if (!r) showToast(eskiYolMesaji);
                return true;
              }} />
          </div>
        ) : odemeCari ? (
          <CariCard tanimlar={tanimlar} onTanimlarKaydet={onTanimlarKaydet} siteYonetici={siteYonetici}
            onFiseGitNo={onFiseGitNo} muhasebe={muhasebe} kurlar={kurlar} onMuhasebeHareketi={onMuhasebeHareketi} onParaFisi={onParaFisi} showToast={showToast}
            key={odemeCari.id} cari={odemeCari} acik onAcKapa={() => odemeFormunuAc("", odemeTip, odemeSekliSecim)}
            onCekEkle={onCekEkle} bakiye={cariBakiyeleri(odemeCari)} listeBakiye={cariBakiyeleri(odemeCari, listeDefter)}
            genelBakiye={cariBakiyeleri(odemeCari, "Genel")} resmiBakiye={cariBakiyeleri(odemeCari, "Resmi")}
            onAddHareket={addHareket} onFisSil={onFisSil} onRemove={removeCari} onFieldChange={updateCariField} onFieldsChange={updateCariFields}
            siparisler={siparisler} onGoToSiparis={onGoToSiparis} stok={stok} firmaBilgileri={firmaBilgileri}
            tanimlarProsesler={tanimlarProsesler} tanimlarAraProsesler={tanimlarAraProsesler} onBagliProsesToggle={bagliProsesToggle}
            onBarkodOtomatikAta={barkodOtomatikAta} tumCariler={cariler} onStokFisiAc={onStokFisiAc} tanimlarFiyatGruplari={tanimlarFiyatGruplari}
            onPencereAc={onPencereAc} odemeHedefi={odemeYerelHedef} onOdemeHedefiTuketildi={() => setOdemeYerelHedef(null)}
          />
        ) : (
          <EmptyState text={`${odemeTip} girmek için yukarıdan cariyi seçin — kasa, banka, çek ve senet aynı formda.`} />
        )}

        {/* SON KAYITLAR: satıra dokununca o carinin kartı açılır (form açılmaz — kayda bakmak için). */}
        <div style={{ marginTop: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
            <b style={{ fontSize: 13 }}>Son tahsilat ve ödemeler</b>
            {["Tümü", "Tahsilat", "Ödeme"].map((t) => (
              <button key={t} type="button" data-odeme-liste-suzgec={t} onClick={() => setOdemeListeSuzgec(t)}
                style={{ padding: "2px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer", borderRadius: "var(--erp-r-pill)",
                  border: "1px solid var(--erp-line)", background: odemeListeSuzgec === t ? "var(--erp-text)" : "#fff",
                  color: odemeListeSuzgec === t ? "#fff" : "var(--erp-text-2)" }}>{t}</button>
            ))}
            <span style={{ width: 1, height: 18, background: "var(--erp-line)", margin: "0 4px" }} />
            {[["Tümü", "Tüm defterler"], ["Genel", "Genel"], ["Resmi", "Resmi"], ["Muhasebe", "Muhasebe"]].map(([d, ad]) => (
              <button key={d} type="button" data-odeme-defter-suzgec={d} onClick={() => setOdemeDefterSuzgec(d)}
                style={{ padding: "2px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer", borderRadius: "var(--erp-r-pill)",
                  border: "1px solid #5B3F75", background: odemeDefterSuzgec === d ? "#5B3F75" : "#fff",
                  color: odemeDefterSuzgec === d ? "#fff" : "#5B3F75" }}>{ad}</button>
            ))}
          </div>
          {sonHareketler.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--erp-text-3)", padding: 10 }}>Henüz kayıt yok.</div>
          ) : (
            // KUTU + KAYDIRICI (v1.688.3 — kullanıcı: "ekran kaydırıcı olsun, kutu içine alınsın"): liste sabit yükseklikte
            // kendi kutusunda kayar (yatay da — dar ekranda sütunlar sıkışmasın), başlık ve süzgeç satırı üstte sabit.
            <div data-odeme-son-liste="1" style={{ height: "min(60vh, 520px)", overflow: "auto", border: "1.5px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", background: "#fff", boxShadow: "inset 0 -8px 8px -8px rgba(0,0,0,.08)" }}>
              <table style={{ width: "100%", minWidth: 900, borderCollapse: "collapse" }}>
                <thead style={{ position: "sticky", top: 0, background: "var(--erp-panel)", zIndex: 1 }}>
                  <tr>{["Tarih", "Cari", "İşlem", "Şekli", "Hesap", "Defter", "Tutar", "Fiş No", "Açıklama", ""].map((b) => (
                    <th key={b} style={{ fontSize: 10, textAlign: b === "Tutar" ? "right" : "left", padding: "6px 8px", color: "var(--erp-text-2)" }}>{b}</th>
                  ))}</tr>
                  <tr>{ODEME_SON_ALANLAR.map((a) => (
                    <th key={a.anahtar} style={{ padding: "0 4px 5px" }}>
                      <input data-odeme-kolon-ara={a.anahtar} value={odemeKolonArama[a.anahtar] || ""}
                        onChange={(e) => setOdemeKolonArama((o) => ({ ...o, [a.anahtar]: e.target.value }))}
                        placeholder={a.tip === "sayi" ? ">0" : a.tip === "tarih" ? "gg.aa" : "ara…"}
                        style={{ width: "100%", minWidth: 50, boxSizing: "border-box", fontSize: 11, padding: "3px 5px", border: "1px solid var(--erp-line)", borderRadius: 4, fontWeight: 400, textAlign: a.tip === "sayi" ? "right" : "left" }} />
                    </th>
                  ))}<th style={{ padding: "0 4px 5px" }}>
                    {Object.values(odemeKolonArama).some((v) => String(v || "").trim()) && (
                      <button type="button" className="btn-ghost" data-odeme-kolon-temizle="1" title="Süzgeçleri temizle" onClick={() => setOdemeKolonArama({})}
                        style={{ padding: "1px 6px", fontSize: 11 }}>×</button>
                    )}
                  </th></tr>
                </thead>
                <tbody>
                  {suzulenSon.length === 0 && <tr><td colSpan={10} style={{ fontSize: 12, color: "var(--erp-text-3)", padding: 10 }}>Süzgece uyan kayıt yok.</td></tr>}
                  {suzulenSon.slice(0, 300).map(({ c, h, tip, ham }, i) => {
                    const renk = HAREKET_TIPI_RENK[tip];
                    return (
                      <tr key={`${c.id || "kart"}-${h.id || i}`} data-odeme-son-satir={h.fisNo || i} data-odeme-son-kart={c.kartMi ? "1" : undefined}
                        onClick={() => { if (c.kartMi) return; setOdemeCariId(c.id); setOdemeYerelHedef(null); setOdemeKartGoster(true); }}
                        style={{ cursor: "pointer", borderTop: "1px solid var(--erp-line-soft)" }}>
                        <td className="mono" style={{ fontSize: 11, padding: "5px 8px", whiteSpace: "nowrap" }}>{tarihTr(String(h.tarih || "").slice(0, 10))}</td>
                        <td style={{ fontSize: 12, padding: "5px 8px", fontWeight: 600 }}>{c.kartMi ? <i title="Gelir/gider kartı">{c.unvan}</i> : c.unvan}</td>
                        <td style={{ padding: "5px 8px" }}>
                          <span className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--erp-r-pill)", background: alfaEkle(renk, "22"), color: renk }}>
                            <HareketIkonu tip={tip} size={11} />{c.kartMi ? (tip === "Tahsilat" ? "Gelir" : "Gider") : tip}
                          </span>
                        </td>
                        <td style={{ fontSize: 11, padding: "5px 8px" }}>{h.odemeSekli || "—"}</td>
                        <td data-odeme-son-hesap="1" style={{ fontSize: 11, padding: "5px 8px", fontWeight: 600 }}>{h.hesapAd || (h.muhasebeBagId && bagHesap[h.muhasebeBagId]) || "—"}</td>
                        <td style={{ fontSize: 11, padding: "5px 8px", color: "#5B3F75", fontWeight: 600 }}>{h.defter || "Genel"}</td>
                        <td className="mono" style={{ fontSize: 12, padding: "5px 8px", textAlign: "right", fontWeight: 700, whiteSpace: "nowrap" }}>
                          {/* KASA TUTARI (v1.681.0 — kullanıcı: "p. birimi çevrildiğinde tutar kasa p. birimiyle olan tutar olacak").
                              Kasaya giren/çıkan para birimi farklıysa kasa tutarı; cariye işlenen karşılık açıklamada. */}
                          {h.hesapPB && h.hesapTutar != null && h.hesapPB !== (h.paraBirimi || "TRY")
                            ? <>{Number(h.hesapTutar).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[h.hesapPB] || h.hesapPB}</>
                            : <>{Number(h.tutar || 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {PARA_SEMBOLU[h.paraBirimi || c.paraBirimi || "TRY"] || h.paraBirimi}</>}
                        </td>
                        <td className="mono" style={{ fontSize: 11, padding: "5px 8px" }}>{h.fisNo || ""}</td>
                        <td style={{ fontSize: 11, padding: "5px 8px", color: "var(--erp-text-2)" }}>{h.aciklama || ""}</td>
                        {/* GELİR/GİDER KAYDI BURADAN DA SİLİNİR (v1.688.1 — kullanıcı: "önceki eklenenleri silemiyorum"): kart
                            hareketinin cari kartı yok; silme Gelir/Gider ekranındakiyle aynı işlem (396 kartHareketiSilIslem).
                            Cari satırları cari kartından silinir (satıra dokununca açılır). */}
                        <td style={{ padding: "2px 6px" }} onClick={(e) => e.stopPropagation()}>
                          {c.kartMi && ham && onMuhasebeKaydet && !kartSilGizliMi(kullaniciYetkisiVar, onayAcik) && (
                            <span data-odeme-son-sil={h.fisNo || h.id || "eski"}>
                              <SilOnayButonu boyut={11} onConfirm={() => kartHareketiSilIslem(ham, { muhasebe, onMuhasebeKaydet, kullaniciYetkisiVar, onayIste, onCopaAt, showToast, onFisIptal })} />
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  const ustSekmeSeridi = (
    <div style={{ display: "flex", gap: 4, marginBottom: 10, borderBottom: "1px solid var(--erp-line)" }}>
      {[{ key: "liste", ad: "Liste" }, { key: "raporlar", ad: "Raporlar" }].map((t) => (
        <button key={t.key} type="button" data-cari-ust-sekme={t.key} onClick={() => setCariUstSekme(t.key)}
          style={{ padding: "5px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer", background: "none", border: "none",
            borderBottom: `3px solid ${cariUstSekme === t.key ? "var(--erp-text)" : "transparent"}`,
            color: cariUstSekme === t.key ? "var(--erp-text)" : "var(--erp-text-3)" }}>
          {t.ad}
        </button>
      ))}
    </div>
  );
  if (cariUstSekme === "raporlar") {
    return (
      <div>
        {ustSekmeSeridi}
        <CariRaporlari cariler={cariler} siparisler={siparisler} firmaBilgileri={firmaBilgileri} showToast={showToast} onGoToSiparis={onGoToSiparis} />
      </div>
    );
  }

  return (
    <div>
      {ustSekmeSeridi}
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
        {/* PASİF SEKMESİ — pasife alınan kartlar buradan görülür ve geri alınabilir.
            Sayı sıfırsa sekme hiç gösterilmez: hiç pasif kaydı olmayan bir kullanıcıya boş bir
            sekme sunmak, arayüzü sebepsiz kalabalıklaştırırdı. */}
        {pasifCariSayisi > 0 && (
          <button
            type="button"
            onClick={() => setPasifSekme((v) => !v)}
            style={{
              padding: "8px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer",
              border: "none", background: "transparent", marginLeft: "auto",
              color: pasifSekme ? "var(--erp-purple)" : "var(--erp-text-3)",
              borderBottom: pasifSekme ? "2px solid #6B4E8A" : "2px solid transparent",
            }}
          >
            Pasifler ({pasifCariSayisi})
          </button>
        )}
        {["Tümü", ...CARI_TIPLERI.filter((t) => t !== "Her İkisi"), ...ozelCariTipleri(cariTaban, tanimlar).filter((o) => cariTaban.some((c) => c.altTip === o.ad)).map((o) => o.ad)].map((t) => {
          const aktif = cariTipSekme === t;
          const renkT = t === "Tümü" ? "var(--erp-text)" : (CARI_TIP_RENK[t] || "var(--erp-text-2)");
          const sayi = t === "Tümü" ? cariTaban.length : cariTaban.filter((c) => cariTipEtiketi(c) === t).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setCariTipSekme(t)}
              // HER SEKME KENDİ RENGİNDE (kullanıcı, 6 Eylül). Önceden renk YALNIZ seçiliyken
              // görünüyordu; seçili olmayanların hepsi aynı griydi, yani renk "hangi tip" değil
              // "hangisi seçili" bilgisini taşıyordu — zaten dolgudan anlaşılan bir şey.
              //
              // Şimdi renk TİPİ söylüyor, DOLGU seçimi: seçili olan koyu zemin + açık yazı,
              // diğerleri kendi renginde ama soluk. İkisi farklı iki soruya cevap veriyor.
              style={{
                padding: "5px 12px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700, cursor: "pointer",
                border: `1.5px solid ${aktif ? renkT : alfaEkle(renkT, "66")}`,
                background: aktif ? renkT : alfaEkle(renkT, "14"),
                color: aktif ? "var(--erp-panel)" : renkT,
              }}
            >
              {t} <span className="mono" style={{ fontWeight: 400 }}>({sayi})</span>
            </button>
          );
        })}
      </div>

      {cariTipSekme === "Personel" && (tanimlarProsesler || []).length > 0 && (
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 12, paddingLeft: 8 }}>
          {/* Ara prosesler de sekme olarak listelenir: yalnızca ara prosese bağlı bir personel,
              aksi halde hiçbir proses sekmesinde görünmez ve "Tümü" dışında bulunamazdı. */}
          {["Tümü", ...tanimlarProsesler.map((p) => p.ad), ...(tanimlarAraProsesler || []).map((p) => p.ad)].map((t) => {
            const aktif = personelProsesSekme === t;
            // Sayılar da ortak tabandan: aktif/pasif ve arama uygulanmış hâl.
            const sayi = t === "Tümü"
              ? cariTaban.filter((c) => c.tip === "Personel").length
              : cariTaban.filter((c) => c.tip === "Personel" && (c.bagliProsesler || []).includes(t)).length;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setPersonelProsesSekme(t)}
                style={{
                  padding: "4px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 11, fontWeight: 700, cursor: "pointer",
                  border: `1.5px solid ${aktif ? "var(--erp-purple)" : "var(--erp-border)"}`,
                  background: aktif ? "#6B4E8A1A" : "#fff",
                  color: aktif ? "var(--erp-purple)" : "var(--erp-text-3)",
                }}
              >
                {t} <span className="mono" style={{ fontWeight: 400 }}>({sayi})</span>
              </button>
            );
          })}
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ position: "relative", flex: "1 1 220px" }}>
          <Search size={15} style={{ position: "absolute", left: 10, top: 10, color: "var(--erp-text-3)" }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari, telefon veya vergi no ara…"
            style={{
              width: "100%", padding: "8px 10px 8px 32px", borderRadius: "var(--erp-r-md)",
              border: "1px solid var(--erp-line)", background: "var(--erp-panel)", fontSize: 14,
            }}
          />
          <AramaTemizle deger={query} onTemizle={() => setQuery("")} veri="cari" />
        </div>
        <div data-cari-liste-defter={listeDefter} style={{ display: "flex", gap: 4 }}>
          {["Tümü", "Genel", "Resmi"].map((d) => (
            <button key={d} type="button" data-cari-defter-sec={d} onClick={() => setListeDefter(d)}
              style={{ padding: "5px 11px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700, cursor: "pointer",
                border: `1.5px solid ${listeDefter === d ? "var(--erp-primary)" : "var(--erp-border)"}`,
                background: listeDefter === d ? "#4E6B4E1A" : "#fff", color: listeDefter === d ? "var(--erp-primary)" : "var(--erp-text-2)" }}>
              {d}
            </button>
          ))}
        </div>
        {cariler.length > 0 && (
          <>
            <span className="mono" style={{ fontSize: 13, color: "var(--erp-primary)", fontWeight: 600 }}>
              Alacak: {bakiyeMetni(toplamAlacak, false)}
            </span>
            <span className="mono" style={{ fontSize: 13, color: "var(--erp-warn)", fontWeight: 600 }}>
              Borç: {bakiyeMetni(bakiyeEksi(toplamBorc))}
            </span>
            {/* NET (v1.518.0): alacak − borç, para birimi başına. */}
            <span className="mono" data-cari-ozet-net="1" style={{ fontSize: 13, fontWeight: 700, color: bakiyeRengi(bakiyeYonu(bakiyeleriTopla([toplamAlacak, bakiyeEksi(toplamBorc)]))) }}>
              Net: {bakiyeMetni(bakiyeleriTopla([toplamAlacak, bakiyeEksi(toplamBorc)]))}
            </span>
          </>
        )}
        <button className="btn-primary" style={{ marginLeft: "auto" }} onClick={() => setShowForm((s) => !s)}>
          <Plus size={15} /> Cari Ekle
        </button>
      </div>

      {/* Siteden gelen müşteri kayıtları (v1.657.0, 266): onay cariyi ve site hesabını SUNUCUDA tek işlemde açar (güvenlik 22). */}
      {kapsam === "cari" && <SiteKayitTalepleriPaneli cariler={cariler} showToast={showToast} yonetici={siteYonetici} onCarilerTazele={onCarilerTazele} />}
      {showForm && (
        <div style={{ background: "var(--erp-panel)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: 16, marginBottom: 20 }}>
          {/* MOR KAYIT ŞERİDİ (v1.625.0): Kaydet · Vazgeç formun üstünde (önce dipteydi). */}
          <KayitSeridi baslik="Yeni Cari" ikon={<Users size={15} color="#5B3F75" />} veri="data-cari-form-seridi">
            <button className="btn-primary btn-save" onClick={addCari}><Save size={14} /> Kaydet</button>
            <button className="btn-ghost" onClick={() => setShowForm(false)}><X size={14} /> Vazgeç</button>
          </KayitSeridi>
          <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr 1fr 1fr", gap: 10 }}>
            <Field label="Unvan / Ad Soyad">
              <input data-ad-alani="1" value={form.unvan} onChange={(e) => setForm({ ...form, unvan: e.target.value })} placeholder="Örn. Deniz Ayakkabıcılık" style={inputStyle} />
            </Field>
            <Field label="Tip">
              <CariTipSecici tip={form.tip} altTip={form.altTip} cariler={cariler} tanimlar={tanimlar} style={inputStyle}
                onDegis={({ tip, altTip }) => setForm({ ...form, tip, altTip })} />
            </Field>
            <Field label="Telefon">
              <input value={form.telefon} onChange={(e) => setForm({ ...form, telefon: e.target.value })} placeholder="05xx xxx xx xx" style={inputStyle} />
            </Field>
            <Field label="Vergi No / TCKN">
              <input value={form.vergiNo} onChange={(e) => setForm({ ...form, vergiNo: e.target.value })} placeholder="Opsiyonel" inputMode="numeric" data-yeni-cari-vergi-no="1" style={inputStyle} />
              <VergiNoUyarisi cariler={cariler} no={form.vergiNo} />
            </Field>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 0.8fr 1fr", gap: 10, marginTop: 10 }}>
            <Field label="Adres">
              <input value={form.adres} onChange={(e) => setForm({ ...form, adres: e.target.value })} placeholder="Opsiyonel" style={inputStyle} />
            </Field>
            <Field label="Ülke">
              <input value={form.ulke} onChange={(e) => setForm({ ...form, ulke: e.target.value })} placeholder="Boşsa Türkiye" data-yeni-cari-ulke="1" style={inputStyle} />
            </Field>
            <Field label="Not">
              <input value={form.notlar} onChange={(e) => setForm({ ...form, notlar: e.target.value })} placeholder="Opsiyonel" style={inputStyle} />
            </Field>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
            {/* Bu carinin alış/satış ve tahsilat formları bu para birimiyle açılacak (v1.210.0).
                Kullanıcı her işlemde yine değiştirebilir. */}
            <Field label="Para Birimi">
              <select
                value={form.paraBirimi}
                onChange={(e) => setForm({ ...form, paraBirimi: e.target.value })}
                title="Bu cariyle yapılan işlemlerde varsayılan para birimi"
                style={inputStyle}
              >
                {MUHASEBE_PARA_BIRIMLERI.map((pb) => (
                  <option key={pb} value={pb}>{pb} {PARA_SEMBOLU[pb] || ""}</option>
                ))}
              </select>
            </Field>
            {yeniCariFiyatGruplari(form.tip).length > 0 && (
              <Field label="Fiyat Grubu">
                <select value={form.fiyatGrubuId} disabled={!((typeof window !== "undefined" && window.__fiyatYetki) || { cariFiyatGrubu: true }).cariFiyatGrubu} title={((typeof window !== "undefined" && window.__fiyatYetki) || { cariFiyatGrubu: true }).cariFiyatGrubu ? undefined : "Müşterinin fiyat grubunu değiştirmek için sipariş düzenleme ve cari düzenleme yetkisi gerekir"} data-yeni-cari-fiyat-grubu="1" onChange={(e) => setForm({ ...form, fiyatGrubuId: e.target.value })} style={inputStyle}
                  title="Bu gruba özel fiyat tanımlanmış ürünlerde, bu cariye otomatik o fiyat uygulanır">
                  <option value="">Grupsuz (standart fiyat)</option>
                  {yeniCariFiyatGruplari(form.tip).map((g) => <option key={g.id} value={g.id}>{g.ad} ({g.tip})</option>)}
                </select>
              </Field>
            )}
          </div>
          {/* AÇILIŞTA TÜM BİLGİLER (v1.731.2): kartın mor şeridindeki iletişim ve Bilgiler sekmesindeki alanlar. Kural ve
              koşullar kartla aynı (265): e-fatura alanları personelde yok, posta kutusu yalnız mükellefte, barkod ve bağlı
              prosesler yalnız personelde (Fasoncu dahil). Personel maaş/bölüm paneli ve site erişimi kayıtlı cari ister
              (hesap/tahakkuk açıyor) — onlar kartta kaldı. */}
          <div data-yeni-cari-ek="1" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
            <Field label="WhatsApp" genislik={150}>
              <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="Boşsa telefon" data-yeni-cari-whatsapp="1"
                title="Sipariş çıktısı bu numaraya gönderilir. Boşsa telefon kullanılır." style={inputStyle} />
            </Field>
            <Field label="E-posta" genislik={210}>
              <input value={form.eposta} onChange={(e) => setForm({ ...form, eposta: e.target.value })} placeholder="ad@firma.com" inputMode="email" data-yeni-cari-eposta="1" style={inputStyle} />
            </Field>
            {form.tip !== "Personel" && [
              ["resmiUnvan", "Resmi ünvan", 220, "Faturadaki tam ünvan"],
              ["vergiDairesi", "Vergi Dairesi", 140, ""],
              ["tckn", "TC Kimlik No", 130, "şahıs ise"],
              ["il", "İl", 110, ""],
              ["ilce", "İlçe", 110, ""],
            ].map(([alan, etiket, gen, ipucu]) => (
              <Field key={alan} label={etiket} genislik={gen}>
                <input value={form[alan]} onChange={(e) => setForm({ ...form, [alan]: e.target.value })} placeholder={ipucu}
                  inputMode={alan === "tckn" ? "numeric" : undefined} data-yeni-cari-alan={alan} style={inputStyle} />
                {alan === "tckn" && form.tckn.trim() && !tcknKontrol(form.tckn.trim()).gecerli && (
                  <span style={{ color: "var(--erp-danger)", fontSize: 11, fontWeight: 400 }}>{tcknKontrol(form.tckn.trim()).mesaj}</span>
                )}
              </Field>
            ))}
            {form.tip !== "Personel" && (
              <Field label="e-Fatura" genislik={170}>
                <select value={form.efaturaMukellef} data-yeni-cari-efatura="1" onChange={(e) => setForm({ ...form, efaturaMukellef: e.target.value })} style={inputStyle}>
                  <option value="">Bilinmiyor</option>
                  <option value="evet">Mükellef (e-Fatura)</option>
                  <option value="hayir">Değil (e-Arşiv)</option>
                </select>
              </Field>
            )}
            {form.tip !== "Personel" && form.efaturaMukellef === "evet" && (
              <Field label="Posta kutusu" genislik={220}>
                <input value={form.efaturaEtiket} onChange={(e) => setForm({ ...form, efaturaEtiket: e.target.value })} placeholder="urn:mail:defaultpk@…" style={inputStyle} />
              </Field>
            )}
            <Field label={form.tip === "Personel" ? "Fotoğraf" : "Logo"}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 34 }}>
                <ColorSwatch src={form.resim} size={34}
                  onUrlSave={(url) => setForm((f) => ({ ...f, resim: url }))}
                  onRemove={() => setForm((f) => ({ ...f, resim: "" }))} />
                <span style={{ fontSize: 10, color: "var(--erp-text-3)", fontWeight: 400 }}>{form.tip === "Personel" ? "atölye ekranında görünür" : "sipariş listesinde adın yanında"}</span>
              </div>
            </Field>
            <Field label="Renk">
              <div style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 34 }}>
                <input type="color" data-yeni-cari-renk="1" value={/^#[0-9a-f]{6}$/i.test(form.renk || "") ? form.renk : "#8A8A8A"}
                  onChange={(e) => setForm({ ...form, renk: e.target.value })}
                  style={{ width: 34, height: 26, padding: 0, border: "1px solid var(--erp-border)", borderRadius: 4, cursor: "pointer" }} />
                {form.renk ? (
                  <button type="button" className="btn-ghost" style={{ padding: "2px 8px", fontSize: 11 }} onClick={() => setForm({ ...form, renk: "" })}>Otomatik</button>
                ) : <span style={{ fontSize: 10, color: "var(--erp-text-3)", fontWeight: 400 }}>seçilmezse otomatik</span>}
              </div>
            </Field>
          </div>
          {form.tip === "Personel" && (
            <div data-yeni-cari-personel="1" style={{ display: "grid", gap: 8, marginTop: 10, padding: "8px 10px", background: "#F2E7F5", borderRadius: "var(--erp-r-md)" }}>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
                <Field label="Barkod Kodu" genislik={110}>
                  <input value={form.barkodKodu} onChange={(e) => setForm({ ...form, barkodKodu: e.target.value })} placeholder="örn. 1000" className="mono" data-yeni-cari-barkod="1" style={inputStyle} />
                </Field>
                {/* Kod Ata: kartın düğmesiyle aynı kural (sonrakiPersonelBarkodu) — seçilen prosesin bandındaki sıradaki kod;
                    proses bağlı proseslere de eklenir. Hiç proses seçilmeden kod verilmez. */}
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "var(--erp-text-2)", fontWeight: 600 }}>
                  Kod ata
                  <select value="" data-yeni-cari-kod-ata="1" style={{ ...inputStyle, width: 180 }}
                    onChange={(e) => {
                      const p = e.target.value;
                      if (!p) return;
                      const kod = sonrakiPersonelBarkodu(cariler, tanimlarProsesler, p, null);
                      setForm((f) => ({ ...f, barkodKodu: String(kod), bagliProsesler: f.bagliProsesler.includes(p) ? f.bagliProsesler : [...f.bagliProsesler, p] }));
                    }}>
                    <option value="">Proses seçin…</option>
                    {(tanimlarProsesler || []).map((p) => <option key={p.id} value={p.ad}>{p.ad}</option>)}
                  </select>
                </label>
              </div>
              <span style={{ fontSize: 12, color: "var(--erp-purple)", fontWeight: 600 }}>Bağlı Olduğu Prosesler (barkod okutmada ve atölye ekranında bunlar listelenir)</span>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {[...(tanimlarProsesler || []).map((p) => ({ ...p, ara: false })), ...(tanimlarAraProsesler || []).map((p) => ({ ...p, ara: true }))].map((p) => {
                  const secili = form.bagliProsesler.includes(p.ad);
                  const renk = p.ara ? "#B8860B" : "var(--erp-purple)";
                  return (
                    <button key={(p.ara ? "a-" : "p-") + p.id} type="button" data-yeni-cari-proses={p.ad}
                      onClick={() => setForm((f) => ({ ...f, bagliProsesler: secili ? f.bagliProsesler.filter((x) => x !== p.ad) : [...f.bagliProsesler, p.ad] }))}
                      title={p.ara ? "Ara proses" : undefined}
                      style={{
                        padding: "3px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 11, fontWeight: 700, cursor: "pointer",
                        border: `1.5px solid ${secili ? renk : "var(--erp-border)"}`,
                        background: secili ? (p.ara ? "#B8860B1A" : "#6B4E8A1A") : "#fff",
                        color: secili ? renk : "var(--erp-text-2)",
                      }}>
                      {p.ad}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState text={cariler.length === 0 ? "Henüz cari kaydı yok. İlk cariyi ekleyerek başlayın." : "Aramanızla eşleşen cari yok."} />
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {filtered.map((c) => (
            <CariCard tanimlar={tanimlar} onTanimlarKaydet={onTanimlarKaydet} siteYonetici={siteYonetici}
              onFiseGitNo={onFiseGitNo}
              muhasebe={muhasebe}
              kurlar={kurlar}
              onMuhasebeHareketi={onMuhasebeHareketi}
              onParaFisi={onParaFisi}
              showToast={showToast}
              key={c.id}
              cari={c}
              acik={acikCariId === c.id}
              onAcKapa={() => setAcikCariId((onceki) => (onceki === c.id ? null : c.id))}
              onCekEkle={onCekEkle}
              bakiye={cariBakiyeleri(c)}
              listeBakiye={cariBakiyeleri(c, listeDefter)}
              genelBakiye={cariBakiyeleri(c, "Genel")}
              resmiBakiye={cariBakiyeleri(c, "Resmi")}
              onAddHareket={addHareket}
              onFisSil={onFisSil}
              onRemove={removeCari}
              onFieldChange={updateCariField}
              onFieldsChange={updateCariFields}
              siparisler={siparisler}
              onGoToSiparis={onGoToSiparis}
              stok={stok}
              firmaBilgileri={firmaBilgileri}
              tanimlarProsesler={tanimlarProsesler}
              tanimlarAraProsesler={tanimlarAraProsesler}
              onBagliProsesToggle={bagliProsesToggle}
              onBarkodOtomatikAta={barkodOtomatikAta}
              tumCariler={cariler}
              onStokFisiAc={onStokFisiAc}
              tanimlarFiyatGruplari={tanimlarFiyatGruplari}
              onPencereAc={onPencereAc}
              odemeHedefi={odemeHedefi && odemeHedefi.cariId === c.id ? odemeHedefi : null}
              onOdemeHedefiTuketildi={onOdemeHedefiTuketildi}
            />
          ))}
          {/* DİP TOPLAM (v1.518.0 — kullanıcı: alacak ve borç ayrı, altta net). LİSTELENEN carilerin (sekme + arama
              süzgeci uygulanmış) toplamı: Alacak (+), Borç (−), Net = ikisinin toplamı. Para birimleri ayrı satırda
              — farklı birimleri toplamak yapılmamış bir kur çevrimi olurdu. */}
          {(() => {
            const ayrik = filtered.map((c) => bakiyeAyir(cariBakiyeleri(c, listeDefter)));
            const alacakT = bakiyeleriTopla(ayrik.map((x) => x.alacak));
            const borcT = bakiyeleriTopla(ayrik.map((x) => x.borc));
            const netT = bakiyeleriTopla([alacakT, borcT]);
            // 7b-1: listedeki bir bakiye gizliyse dip toplam gizli (sayı yerine "gizli"; satır kaybolmaz ki boş liste sanılmasın).
            if (bakiyeGizliMi(netT)) return (
              <div data-cari-liste-toplam="1" data-cari-liste-toplam-gizli="1" style={{ background: "var(--erp-panel)", border: "1.5px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: "10px 16px", fontSize: 12, color: "var(--erp-text-2)", textAlign: "right" }}>
                Toplam · {filtered.length} cari · <b>{GIZLI_HUCRE}</b>
              </div>);
            const pbler = Array.from(new Set([...Object.keys(alacakT), ...Object.keys(borcT)]));
            if (!pbler.length) return null;
            return (
              <div data-cari-liste-toplam="1" style={{ background: "var(--erp-panel)", border: "1.5px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", padding: "10px 16px", display: "grid", gap: 6 }}>
                {pbler.map((pb) => {
                  const a = alacakT[pb] || 0; const b = borcT[pb] || 0; const n = netT[pb] || 0;
                  const para = (x) => `${x > 0 ? "+" : ""}${x.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb}`;
                  return (
                    <div key={pb} data-cari-liste-toplam-pb={pb} style={{ display: "flex", gap: 16, alignItems: "baseline", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "var(--erp-text-2)", marginRight: "auto" }}>
                        Toplam · {filtered.length} cari{pbler.length > 1 ? ` · ${pb}` : ""}
                      </span>
                      <span className="mono" style={{ fontSize: 13 }}>Alacak <b style={{ color: "var(--erp-primary)" }}>{para(a)}</b></span>
                      <span className="mono" style={{ fontSize: 13 }}>Borç <b style={{ color: "var(--erp-warn)" }}>{para(b)}</b></span>
                      <span className="mono" data-cari-liste-net={pb} style={{ fontSize: 14 }}>
                        Net {n > 0 ? "alacak" : n < 0 ? "borç" : ""} <b style={{ color: bakiyeRengi(n) }}>{para(n)}</b>
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

// Cari hareketlerini fiş no'ya göre gruplar (fiş no yoksa her hareket kendi tekil grubu olur).
function cariHareketleriGrupla(hareketler) {
  const gruplar = [];
  const index = {};
  hareketler.forEach((h) => {
    // PEŞİN KAYIT AYRI GRUP (v1.537.0 — son denetim): fişten peşin tahsilat/ödeme fişle aynı `fisNo`yu taşıyor.
    // Aynı gruba girince grup tutarı fiş + peşin toplanıyor, yön ilk kaydınkiyle sayılıyordu: 1000 ₺ satış + 1000 ₺
    // peşin tahsil ekstrede "Borç 2000" ve koşan bakiye +2000 görünüyordu (başlık doğru olarak 0). Kasaya bağlı
    // (`muhasebeBagId`) kayıt kendi satırında, kendi yönüyle durur — e-fatura da onu fatura satırından ayırıyor.
    const key = h.fisNo ? (h.muhasebeBagId ? `pesin__${h.fisNo}__${h.id}` : `fis__${h.fisNo}`) : `tek__${h.id}`;
    if (!(key in index)) {
      index[key] = gruplar.length;
      // `zaman` DA TAŞINIYOR: ekstre sıralaması gün içinde saate bakıyor (bkz. 265-carikart).
      // Yalnız `tarih` taşınırken aynı günün kayıtları rastgele sırada görünüyordu.
      gruplar.push({ key, fisNo: h.fisNo, tarih: h.tarih, zaman: h.zaman || null, yon: h.yon, odemeSekli: h.odemeSekli, vade: h.vade, hareketler: [] });
    }
    gruplar[index[key]].hareketler.push(h);
  });
  return gruplar;
}


// FİŞ KALEM MATRİSİ — malzeme SATIR, beden SÜTUN (MATRİS KURALI).
//
// Fiş kalemleri iki ekranda gösteriliyor: Fişler modülü ve cari ekstresi. İkisi ayrı ayrı
// yazılmıştı ve zamanla ayrıştılar — biri beden rozetleri, diğeri başka bir düzen. Aynı fiş
// iki ekranda iki farklı şekilde görününce "hangisi doğru" sorusu doğuyordu. Artık TEK bileşen.
//
// Düz liste yerine matris: beş bedenli bir alışta düz liste tek malzemeyi beş satıra yayardı.
//
// BR. FİYAT sütunu kayıt para biriminde; kalem başka parada girildiyse KUR sütunu ham fiyatı ve
// kullanılan kuru gösterir. Yalnızca çevrilmiş fiyatı yazmak "bu 2.000 ₺ nereden çıktı"
// sorusunu cevapsız bırakıyordu.
// SADE GÖRÜNÜMÜN MATRİSİ (v1.744.6 — kullanıcı, 3 Kasım: "listeler matris olsun"). Cari ekstrenin sade kipi ürünlü fişi tek
// satırlık metne sıkıştırıyordu ("102 Bayan Bot · 2 renk · 152 çift"); bedenler görünmüyordu. Burada yalnız MİKTAR matrisi: satır
// ürün + renk, sütun beden (FisKalemMatrisi ile aynı sıra), sonda toplam ve tek fiyatlı satırda birim fiyat. Fiyat / kur / KDV
// sütunları Detaylı görünümde. Bedensiz fişte çağrılmaz (özet metni kalır — tek sütunlu matris bilgi eklemez).
// YAZDIRILAN EKSTREDE DE (v1.744.21 — kullanıcı, 14 Kasım, ekstre çıktısı görüntüsüyle: "Ekstreyi de sipariş hareketi gibi matris
// düzeninde yap"): 275 `CariEkstre` aynı bileşeni `yaziBoyu` 11 ile çağırır. Çıktı sayfasında tema değişkenleri yok (075
// `indirYazdirilabilirHTML` yalnız içeriği kopyalar) — renkler yedek değerli `var(--x, #…)`.
function SadeBedenMatrisi({ urunGruplari, yaziBoyu = 10 }) {
  if (!urunGruplari || urunGruplari.length === 0) return null;
  const bedenler = bedenSirala(Array.from(new Set(urunGruplari.flatMap((ug) => (ug.items || []).map((h) => h.beden)).filter((b) => b != null && b !== ""))));
  const say = (n) => Number(n || 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
  const hucre = { fontSize: yaziBoyu, padding: "1px 6px", whiteSpace: "nowrap" };
  return (
    <div data-ekstre-sade-matris="1" style={{ overflowX: "auto", maxWidth: "100%" }}>
      <table className="matris-tablo" style={{ width: "auto", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...hucre, textAlign: "left", color: "var(--erp-text-3)", fontWeight: 600 }}></th>
            {bedenler.map((b) => <th key={b} className="mono" style={{ ...hucre, textAlign: "center", color: "var(--erp-text-3)", fontWeight: 600 }}>{olcuGoster(b, "Miktar")}</th>)}
            <th className="mono" style={{ ...hucre, textAlign: "right", color: "var(--erp-text-3)", fontWeight: 600, borderLeft: "1px dashed var(--erp-line, #D9CFC0)" }}>Toplam</th>
          </tr>
        </thead>
        <tbody>
          {urunGruplari.map((ug) => {
            const items = ug.items || [];
            const toplam = items.reduce((t, h) => t + (Number(h.miktar) || 0), 0);
            const fiyatlar = [...new Set(items.map((h) => h.birimFiyat).filter((x) => x != null))];
            return (
              <tr key={ug.key}>
                <td style={{ ...hucre, fontWeight: 600, color: "var(--erp-text-2)" }}>{[ug.urunAd, olcuGoster(ug.renk)].filter(Boolean).join(" · ")}</td>
                {bedenler.map((b) => {
                  const m = items.filter((h) => h.beden === b).reduce((t, h) => t + (Number(h.miktar) || 0), 0);
                  return <td key={b} className="mono" style={{ ...hucre, textAlign: "center", color: m ? "var(--erp-text, #33281C)" : "var(--erp-border, #C8BBA8)" }}>{m ? say(m) : "—"}</td>;
                })}
                <td className="mono" style={{ ...hucre, textAlign: "right", fontWeight: 700, borderLeft: "1px dashed var(--erp-line, #D9CFC0)" }}>
                  {say(toplam)} {ug.birim || (items[0] || {}).birim || ""}{fiyatlar.length === 1 && fiyatlar[0] ? ` × ${say(fiyatlar[0])}` : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function FisKalemMatrisi({ urunGruplari, stok, kompakt }) {
  if (!urunGruplari || urunGruplari.length === 0) return null;

  // Sütunlar tüm satırların bedenlerinin birleşimi; bir satırda olmayan beden "—" ile geçilir.
  const tumBedenler = bedenSirala(Array.from(new Set(
    urunGruplari.flatMap((ug) => (ug.items || []).map((h) => h.beden)).filter((b) => b != null && b !== "")
  )));
  // Ölçüsüz malzemede (kilo, desi) beden sütunu hiç açılmaz — boş bir sütun başlığı gürültüdür.
  const bedenliMi = tumBedenler.length > 0;
  const kurVarMi = urunGruplari.some((ug) => (ug.items || []).some((h) => h.kalemParaBirimi));

  // RENK SÜTUNUNUN BAŞLIĞI (v1.494.0 — kullanıcı: "stok hareketlerinde ortak isim olduğunda üst başlık
  // ortak olsun, değişince ayrı satır eklesin"). Ürünün `renkBasligi` (Baskı, Kalınlık…): hepsi aynıysa
  // sütun başlığı o; karışıksa başlıklar birlikte yazar ve başlık değiştiği her yerde ara satır açılır.
  // Ürün KİMLİKLE (v1.744.83); kimliksiz eski grupta adla (yalnız görsel / renk başlığı için — hesap değil).
  const ugUrunu = (ug) => (stok || []).find((p) => (ug.urunId ? p.id === ug.urunId : p.ad === ug.urunAd));
  const ugBaslik = (ug) => renkBasligi(ugUrunu(ug));
  const ortakBaslik = ortakRenkBasligi(urunGruplari.map((ug) => ugUrunu(ug) || {}));
  const renkSutunBasligi = ortakBaslik || Array.from(new Set(urunGruplari.map(ugBaslik))).join(" / ");
  // KDV'Lİ FİŞ (v1.496.0): `tutar` KDV dahil yazılıyor; KDV ayrı sütunda görünür, TUTAR başlığı bunu söyler.
  const kdvVarMi = urunGruplari.some((ug) => (ug.items || []).some((h) => h.kdvTutari != null));
  const sutunSayisi = 2 + tumBedenler.length + 3 + (kurVarMi ? 1 : 0) + (kdvVarMi ? 1 : 0);

  const yazi = kompakt ? 10 : 11;
  const bh = { fontSize: yazi - 1, fontWeight: 700, color: "var(--erp-text-2)", padding: "3px 6px", whiteSpace: "nowrap" };
  const td = { fontSize: yazi, padding: "4px 6px", whiteSpace: "nowrap" };

  return (
    <div style={{ overflowX: "auto" }}>
      <table className="matris-tablo" style={{ width: "auto", minWidth: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...bh, textAlign: "left" }}>ÜRÜN</th>
            <th data-fis-kalem-renk-sutunu="1" style={{ ...bh, textAlign: "left" }}>{renkSutunBasligi.toLocaleUpperCase("tr-TR")}</th>
            {bedenliMi && tumBedenler.map((b) => (
              <th key={b} className="mono" style={{ ...bh, textAlign: "center" }}>{olcuGoster(b, "Miktar")}</th>
            ))}
            <th style={{ ...bh, textAlign: "right", borderLeft: "1px dashed var(--erp-line)" }}>TOPLAM</th>
            <th style={{ ...bh, textAlign: "right" }}>BR. FİYAT</th>
            {kurVarMi && <th style={{ ...bh, textAlign: "right" }}>KUR</th>}
            {kdvVarMi && <th data-fis-kalem-kdv-sutunu="1" style={{ ...bh, textAlign: "right" }}>KDV</th>}
            <th style={{ ...bh, textAlign: "right" }}>{kdvVarMi ? "TUTAR (KDV DAHİL)" : "TUTAR"}</th>
          </tr>
        </thead>
        <tbody>
          {urunGruplari.map((ug, ugi) => {
            const araBaslikVar = !ortakBaslik && (ugi === 0 || ugBaslik(urunGruplari[ugi - 1]) !== ugBaslik(ug));
            const items = ug.items || [];
            const miktarVar = items.some((h) => h.miktar != null);
            const toplamAdet = stokYuvarla(items.reduce((t, h) => t + (h.miktar || 0), 0));
            // TUTAR önce kaydın KENDİ tutarından okunur; miktar × fiyat yalnızca tutarı olmayan
            // satırlarda (stok hareketleri) hesaplanır. Her zaman yeniden çarpsaydık, eski
            // kayıtlarda miktar/fiyat eksik olduğu için tutar 0 görünürdü — cariye gerçekten
            // yazılmış rakam varken ekranda sıfır göstermek en yanıltıcı hata olurdu.
            const tutarBilinen = items.some((h) => h.tutar != null);
            // 7b-1 (17 Aralık, 937): gizli tutar / birim fiyat (sunucu maskesi; stok satırına 200 `fisDetaySatirlari` taşır). Eskiden gizli
            // birim fiyat "—" (kayıtlı değil), gizli tutarlı satır miktar × 0 ile toplama girerdi. Kalemlerden birinin tutarı ya da
            // (tutarı olmayan satırda) fiyatı gizliyse satır tutarı "gizli"; fiyatı gizliyse BR. FİYAT "gizli". Gizli yoksa aynen.
            const fiyatGizli = items.some((h) => hareketEkAlanGizliMi(h, "birimFiyat") || hareketEkAlanGizliMi(h, "hamBirimFiyat"));
            const tutarGizli = items.some((h) => alanGizliMi(h, "tutar") || (h.tutar == null && hareketEkAlanGizliMi(h, "birimFiyat")));
            const kdvGizli = items.some((h) => hareketEkAlanGizliMi(h, "kdvTutari"));
            const toplamTutar = stokYuvarla(items.reduce(
              (t, h) => t + (h.tutar != null ? h.tutar : (h.miktar || 0) * (h.birimFiyat || 0)), 0));
            const pb = (items[0] || {}).paraBirimi || "TRY";
            const sembol = PARA_SEMBOLU[pb] || pb;
            const cevrimli = items.find((h) => h.kalemParaBirimi);

            // BR. FİYAT sütununda KULLANICININ GİRDİĞİ fiyat, girdiği para biriminde durur.
            // Önce çevrilmiş fiyat yazılıyordu: kullanıcı 0,25 $ girip ekranda 12,03 ₺ görüyor,
            // kendi girdiği rakamı hiçbir yerde bulamıyordu. Çevrim KUR sütununda anlatılıyor.
            //
            // ESKİ KAYITLAR: `hamBirimFiyat`/`kur` alanları sonradan eklendi. O alanları taşımayan
            // kayıtlarda ham fiyat uydurulmaz — kayıtta ne varsa o gösterilir, kur "?" kalır.
            const girilenler = Array.from(new Set(items.map((h) =>
              (h.kalemParaBirimi && h.hamBirimFiyat != null) ? h.hamBirimFiyat : h.birimFiyat
            ).filter((f) => f != null)));
            const tekGirilen = girilenler.length === 1 ? girilenler[0] : null;
            const hamVarMi = !!(cevrimli && cevrimli.hamBirimFiyat != null);
            const girilenPB = hamVarMi ? cevrimli.kalemParaBirimi : pb;
            const girilenSembol = PARA_SEMBOLU[girilenPB] || girilenPB;
            // Çevrilmiş birim fiyat: kur sütununda "= X ₺" olarak gösterilir.
            const cevrilmisBirim = Array.from(new Set(items.map((h) => h.birimFiyat).filter((f) => f != null)));
            const tekCevrilmis = cevrilmisBirim.length === 1 ? cevrilmisBirim[0] : null;
            const urun = ugUrunu(ug);
            const gorsel = urun ? ((urun.renkResimleri || {})[ug.renk] || urun.kapakResmi) : null;
            // Miktarı OLMAYAN kayıt hücreye 0 yazdırmaz: eski kayıtlarda miktar hiç saklanmamış,
            // "0 aldım" ile "kaç aldığım kayıtlı değil" apayrı şeyler.
            const bedenIndex = {};
            items.forEach((h) => {
              if (h.miktar == null) return;
              bedenIndex[h.beden] = (bedenIndex[h.beden] || 0) + h.miktar;
            });
            return (
              <React.Fragment key={ug.key}>
              {araBaslikVar && (
                <tr data-fis-kalem-ara-baslik={ugBaslik(ug)}>
                  <td colSpan={sutunSayisi} style={{ ...td, fontSize: yazi - 1, fontWeight: 800, letterSpacing: ".04em", color: "var(--erp-text-2)", background: "var(--erp-head)" }}>
                    {ugBaslik(ug).toLocaleUpperCase("tr-TR")}
                  </td>
                </tr>
              )}
              <tr key={ug.key} style={{ borderTop: "1px solid var(--erp-line-soft)" }}>
                <td style={{ ...td, fontWeight: 600 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <ColorSwatch src={gorsel} editable={false} size={kompakt ? 16 : 20} />
                    {ug.urunAd}
                    {/* İŞLEM ANINDAKİ AD (v1.744.83): kart adı sonradan değiştiyse fişteki eski ad ayrıca görünür; kayıt değişmez. */}
                    {ug.islemAdi && ug.islemAdi !== ug.urunAd && (
                      <span data-fis-islem-adi={ug.islemAdi} title="Fiş kesildiğindeki ürün adı" style={{ fontWeight: 400, fontSize: yazi - 1, color: "var(--erp-text-3)" }}>({ug.islemAdi})</span>
                    )}
                  </span>
                </td>
                <td className="mono" style={{ ...td, color: "var(--erp-text-2)" }}>{olcuGoster(ug.renk)}</td>
                {bedenliMi && tumBedenler.map((b) => {
                  const m = bedenIndex[b];
                  if (m == null) return <td key={b} style={{ ...td, textAlign: "center", color: "var(--erp-line-soft)" }}>—</td>;
                  return (
                    <td key={b} className="mono" style={{ ...td, textAlign: "center", fontWeight: 700, color: m < 0 ? "var(--erp-warn)" : "var(--erp-primary)" }}>
                      {stokYuvarla(m)}
                    </td>
                  );
                })}
                <td className="mono" style={{ ...td, textAlign: "right", fontWeight: 700, borderLeft: "1px dashed var(--erp-line)" }}>
                  {miktarVar
                    ? <>{toplamAdet} <span style={{ fontWeight: 400, color: "var(--erp-text-3)" }}>{ug.birim || ""}</span></>
                    : <span style={{ fontWeight: 400, color: "var(--erp-line-soft)" }} title="Bu eski kayıtta miktar bilgisi saklanmamış">—</span>}
                </td>
                {/* GİRİLEN fiyat, girildiği para biriminde. */}
                <td className="mono" style={{ ...td, textAlign: "right" }}>
                  {fiyatGizli
                    ? <span data-fis-kalem-fiyat-gizli="1" style={{ color: "var(--erp-text-3)" }} title="Birim fiyat bu kullanıcıya gizli">{GIZLI_HUCRE}</span>
                    : tekGirilen != null
                    ? `${tekGirilen.toLocaleString("tr-TR", { maximumFractionDigits: 4 })} ${girilenSembol}`
                    : girilenler.length > 1
                      ? <span style={{ color: "var(--erp-warn)" }} title="Bedenler farklı birim fiyatta">farklı</span>
                      : items.some((h) => h.fiyatEslesmedi)
                        // ORTAK KİMLİK YOK (v1.744.83, 200 `fisDetaySatirlari`): stok satırının fiyat satırı kimlikle bulunamadı; adla tahmin edilmez.
                        ? <span data-fis-fiyat-eslesmedi="1" style={{ color: "var(--erp-warn)" }} title="Bu stok satırının fiyat (cari) satırı ortak kimlikle bulunamadı — adla tahmin edilmedi">—</span>
                        : <span style={{ color: "var(--erp-line-soft)" }} title="Bu eski kayıtta birim fiyat saklanmamış">—</span>}
                </td>
                {/* İŞLEM AÇIKÇA YAZILIR: "× 48,1 = 12,03 ₺". Kur sözleşmesi "1 yabancı = X TRY"
                    olduğu için yabancıdan TL'ye ÇARPILIR, TL'den yabancıya BÖLÜNÜR; iki yabancı
                    arasında ikisi birden yapılır. Hep "×" yazmak, bölme yapılan durumda yanlış
                    bir işlem göstermek olurdu. */}
                {kurVarMi && (
                  <td className="mono" style={{ ...td, textAlign: "right", color: "var(--erp-text-2)" }}>
                    {cevrimli ? (
                      <span title={`Kalem ${cevrimli.kalemParaBirimi} olarak girildi, ${pb} karşılığına çevrildi`}>
                        {(cevrimli.kur || cevrimli.kurHedef) ? (
                          <>
                            {cevrimli.kur ? `× ${cevrimli.kur.toLocaleString("tr-TR", { maximumFractionDigits: 4 })}` : ""}
                            {cevrimli.kurHedef ? `${cevrimli.kur ? " " : ""}÷ ${cevrimli.kurHedef.toLocaleString("tr-TR", { maximumFractionDigits: 4 })}` : ""}
                          </>
                        ) : (
                          <span style={{ color: "var(--erp-warn)" }} title="Bu eski kayıtta kullanılan kur saklanmamış">kur yok</span>
                        )}
                        {tekCevrilmis != null && (
                          <span style={{ color: "var(--erp-text-3)" }}>
                            {" = "}{tekCevrilmis.toLocaleString("tr-TR", { maximumFractionDigits: 4 })} {sembol}
                          </span>
                        )}
                      </span>
                    ) : "—"}
                  </td>
                )}
                {kdvVarMi && (() => {
                  const kdvToplam = stokYuvarla(items.reduce((t, h) => t + (h.kdvTutari || 0), 0));
                  const oranlar = Array.from(new Set(items.filter((h) => h.kdvOrani != null).map((h) => h.kdvOrani)));
                  return (
                    <td className="mono" data-fis-kalem-kdv={ug.key} style={{ ...td, textAlign: "right" }}>
                      {kdvGizli ? GIZLI_HUCRE : items.some((h) => h.kdvTutari != null)
                        ? <>{oranlar.length === 1 ? <span style={{ color: "var(--erp-text-3)" }}>%{oranlar[0]} </span> : null}{kdvToplam.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {sembol}</>
                        : <span style={{ color: "var(--erp-line-soft)" }}>—</span>}
                    </td>
                  );
                })()}
                <td className="mono" style={{ ...td, textAlign: "right", fontWeight: 700 }}>
                  {tutarGizli
                    ? <span data-fis-kalem-tutar-gizli="1" style={{ color: "var(--erp-text-3)" }}>{GIZLI_HUCRE}</span>
                    : (tutarBilinen || toplamTutar > 0)
                    ? <>{toplamTutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {sembol}</>
                    : <span style={{ fontWeight: 400, color: "var(--erp-line-soft)" }}>—</span>}
                </td>
              </tr>
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// Bir fiş grubu içindeki hareketleri ürün+renk bazında toplar (yapılandırılmış ürün bilgisi olanlar için).
// `stok` verilirse (v1.744.83) cari satırının ürünü kimlikten çözülür (074 `hareketUrunAdi`): grup GÜNCEL adı taşır, işlem anındaki ad
// `islemAdi`nda. Stok satırları kimliği zaten taşır (200 `tumFisleriTopla`).
// `fiyatAyri` (v1.744.83): girilen birim fiyat + para birimi de grup anahtarına girer — aynı ürün + renkte farklı fiyatlı satırlar ayrı
// satır olur; bir satırın fiyatı diğerine karışmaz.
function urunRenkGrupla(hareketler, stok, secenek) {
  const g = [];
  const idx = {};
  hareketler.forEach((h0) => {
    let h = h0;
    if (stok && h0 && h0.urunAd && h0.kaynakTip !== "stok") {
      const ua = hareketUrunAdi(h0, stok);
      if (ua.urunId) h = { ...h0, urunId: ua.urunId, urunAd: ua.ad, islemAdi: ua.islemAdi };
    }
    if (!h.urunAd) return;
    // KİMLİKLE GRUPLA (v1.744.83, 074): ad anahtarı aynı adlı iki ayrı kartı tek satıra topluyor, kart adı değişince de aynı ürünü
    // "eski ad" + "yeni ad" diye ikiye bölüyordu. Kimlik bilinmiyorsa (çok eski kayıt) adla — o satır zaten başka karta bağlanamaz.
    const fiyatAnahtari = secenek && secenek.fiyatAyri
      ? `__${(h.kalemParaBirimi && h.hamBirimFiyat != null) ? h.hamBirimFiyat : (h.birimFiyat != null ? h.birimFiyat : "")}|${h.kalemParaBirimi || h.paraBirimi || ""}` : "";
    const key = `${h.urunId ? `#${h.urunId}` : h.urunAd}__${h.renk}${fiyatAnahtari}`;
    if (!(key in idx)) {
      idx[key] = g.length;
      g.push({ key, urunId: h.urunId || null, urunAd: h.urunAd, islemAdi: h.islemAdi || null, renk: h.renk, birim: h.birim, items: [] });
    }
    g[idx[key]].items.push(h);
  });
  return g;
}


// Vergi no kutusunun altındaki anlık uyarı (yazarken): hatalı numara kırmızı, aynı numaralı cari turuncu,
// geçerliyse türü (VKN / TCKN) yeşil. Kayıt sırasında aynı kontrol bir kez daha sorulur (addCari).
function VergiNoUyarisi({ cariler, no, haricId }) {
  const n = vergiNoNormal(no);
  if (!n) return null;
  const k = vergiNoKontrol(n);
  // Yazma sürerken (10 haneden az) kırmızı göstermek gürültü olur; eksik hane mesajı ancak 10+ hanede.
  const yaziliyor = /^\d{1,9}$/.test(n);
  const ayni = ayniVergiNoluCariler(cariler, n, haricId);
  const satir = { fontSize: 11, marginTop: 3, lineHeight: 1.3 };
  return (
    <div data-vergi-no-uyarisi="1">
      {!k.gecerli && !yaziliyor && <div style={{ ...satir, color: "var(--erp-danger)", fontWeight: 600 }} data-vergi-no-hatali="1">{k.mesaj}</div>}
      {k.gecerli && <div style={{ ...satir, color: "var(--erp-primary)" }} data-vergi-no-gecerli={k.tur}>✓ {k.tur === "tckn" ? "TC kimlik no" : "Vergi no"} geçerli</div>}
      {ayni.length > 0 && (
        <div style={{ ...satir, color: "var(--erp-orange)", fontWeight: 600 }} data-vergi-no-mukerrer="1">
          Bu numarayla kayıtlı: {ayni.map((c) => `${c.unvan} (${c.tip})`).join(", ")}
        </div>
      )}
    </div>
  );
}

// ÖDEME & TAHSİLAT ALANI (v1.645.10 — kullanıcı: "Ödeme ve tahsilat içerisinde kasa, banka, çek, senet hepsi dahil
// olacak; onları toparlayacak alan diye yaptık"). v1.645.8'de yalnız giriş ekranıydı; Kasa & Banka ve Çek & Senet
// menüde ayrı duruyordu. Şimdi üçü TEK ALANIN sekmeleri: bu şerit üç ekranın da üstünde. Ekranlar yerinde kaldı
// (Cari/MuhasebeModule tek örnekleri, sekme anahtarları odemetahsilat / muhasebe / cekler) — bağlantılar, sağ tık
// "kasaya git" gibi yollar ve senaryolar bozulmasın; şerit yalnız aralarında geçiş ve ortak başlık.
const ODEME_ALANI_SEKMELERI = [
  { tab: "odemetahsilat", ad: "Tahsilat / Ödeme gir", Ikon: ArrowDownCircle },
  { tab: "muhasebe", ad: "Kasa & Banka", Ikon: Wallet },
  { tab: "cekler", ad: "Çek & Senet", Ikon: Receipt },
  { tab: "odemerapor", ad: "Rapor", Ikon: TrendingUp },
  // v1.671.0: bankanın Excel ekstresinden toplu giriş (339).
  { tab: "bankaexcel", ad: "Banka Excel'i", Ikon: Upload },
];
function OdemeAlaniSeridi({ tab, onGit, gizli = [] }) {
  if (!ODEME_ALANI_SEKMELERI.some((s) => s.tab === tab)) return null;
  return (
    <div data-odeme-alani-seridi="1" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 12,
      padding: "6px 8px", background: "var(--erp-panel)", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)" }}>
      {ODEME_ALANI_SEKMELERI.filter((x) => !gizli.includes(x.tab)).map(({ tab: t, ad, Ikon }) => {
        const aktif = t === tab;
        return (
          <button key={t} type="button" data-odeme-alani-sekme={t} onClick={() => onGit(t)}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer",
              borderRadius: "var(--erp-r-md)", border: `1.5px solid ${aktif ? "#2F6B4F" : "var(--erp-line)"}`,
              background: aktif ? "#2F6B4F" : "#fff", color: aktif ? "#fff" : "var(--erp-text-2)" }}>
            <Ikon size={15} /> {ad}
          </button>
        );
      })}
    </div>
  );
}

// ÖDEME & TAHSİLAT RAPORU (v1.645.10 — kullanıcı: "Bu alana rapor da ekleriz"). Alanın dördüncü sekmesi. Seçilen
// tarih aralığında: (1) ödeme şekli × Tahsilat / Ödeme / Net — para birimi başına ayrı (farklı birimleri toplamak
// yapılmamış bir kur çevrimi olurdu); (2) kasa/banka başına giriş / çıkış ve güncel bakiye; (3) vadesi 30 gün içinde
// dolan portföy çek/senetleri; (4) kayıt listesi. Kaynak YALNIZ mevcut kayıtlar: cari para hareketleri (THS-/ODM-,
// `paraHareketiMi`), hesap hareketleri, çek defteri — ayrı bir rapor tablosu tutulmaz.
function odemeHareketTipi(h) {
  return paraHareketTipi(h) === "Ödeme" ? "Ödeme" : "Tahsilat";   // v1.744.11: ÖD- (sunucu fişi) de ödeme
}
function OdemeRaporu({ cariler, muhasebe, onCariAc }) {
  const bugun = bugunYerel();
  const ayBasi = `${bugun.slice(0, 8)}01`;
  const [aralik, setAralik] = useState({ bas: ayBasi, bit: bugun });
  const [tipSuzgec, setTipSuzgec] = useState("Tümü");
  const icinde = (t) => { const g = String(t || "").slice(0, 10); return g >= aralik.bas && g <= aralik.bit; };
  const kisayol = (ad) => {
    const d = new Date(`${bugun}T12:00:00`); const iso = (x) => x.toISOString().slice(0, 10);
    if (ad === "Bugün") return { bas: bugun, bit: bugun };
    if (ad === "Bu hafta") { const g = (d.getDay() + 6) % 7; const b = new Date(d); b.setDate(d.getDate() - g); return { bas: iso(b), bit: bugun }; }
    if (ad === "Bu ay") return { bas: ayBasi, bit: bugun };
    if (ad === "Geçen ay") { const b = new Date(d.getFullYear(), d.getMonth() - 1, 1, 12); const s = new Date(d.getFullYear(), d.getMonth(), 0, 12); return { bas: iso(b), bit: iso(s) }; }
    return { bas: `${bugun.slice(0, 4)}-01-01`, bit: bugun };
  };
  const kayitlar = [];
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!paraHareketiMi(h) || !icinde(h.tarih)) return;
    const tip = odemeHareketTipi(h);
    if (tipSuzgec !== "Tümü" && tip !== tipSuzgec) return;
    kayitlar.push({ c, h, tip, pb: h.paraBirimi || c.paraBirimi || "TRY", sekil: h.odemeSekli || "Diğer" });
  }));
  kayitlar.sort((a, b) => String(b.h.tarih || "").localeCompare(String(a.h.tarih || "")) || String(b.h.zaman || "").localeCompare(String(a.h.zaman || "")));
  const para = (x, pb) => `${Number(x || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb}`;
  // (1) Şekil × tip, para birimi başına.
  const ozet = {};
  kayitlar.forEach(({ tip, pb, sekil, h }) => {
    const o = (ozet[pb] = ozet[pb] || {}); const s = (o[sekil] = o[sekil] || { Tahsilat: 0, "Ödeme": 0, adet: 0 });
    s[tip] += Number(h.tutar) || 0; s.adet += 1;
  });
  const sekilSirasi = [...ODEME_SEKILLERI, "Diğer"];
  // (2) Hesaplar: aralıktaki giriş/çıkış + güncel bakiye.
  const hesaplar = [
    ...(((muhasebe && muhasebe.kasalar) || []).map((h) => ({ tur: "Kasa", h }))),
    ...(((muhasebe && muhasebe.bankalar) || []).map((h) => ({ tur: "Banka", h }))),
  ].map(({ tur, h }) => {
    let giris = 0, cikis = 0;
    (h.hareketler || []).forEach((x) => { if (!icinde(x.tarih)) return; if (x.yon === "Giriş") giris += Number(x.tutar) || 0; else cikis += Number(x.tutar) || 0; });
    return { tur, h, giris, cikis, bakiye: hesapBakiyesi(h) };
  });
  // (3) Vadesi yaklaşan portföy çek/senetleri.
  const otuzGun = (() => { const d = new Date(`${bugun}T12:00:00`); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10); })();
  const yaklasan = ((muhasebe && muhasebe.cekler) || [])
    .filter((c) => (c.durum || "Portföyde") === "Portföyde" && c.vadeTarihi && String(c.vadeTarihi).slice(0, 10) <= otuzGun)
    .sort((a, b) => String(a.vadeTarihi).localeCompare(String(b.vadeTarihi)));
  const th = { fontSize: 10, textAlign: "left", padding: "6px 8px", color: "var(--erp-text-2)", background: "var(--erp-panel)" };
  const td = { fontSize: 12, padding: "5px 8px", borderTop: "1px solid var(--erp-line-soft)" };
  const kutu = { background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 10, marginBottom: 12 };
  return (
    <div data-odeme-raporu="1">
      <div style={{ ...MOR_SERIT_STIL, padding: "8px 12px", marginBottom: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <input type="date" data-odeme-rapor-bas="1" value={aralik.bas} onChange={(e) => setAralik({ ...aralik, bas: e.target.value })} style={{ ...inputStyle, width: 150 }} />
        <span>–</span>
        <input type="date" data-odeme-rapor-bit="1" value={aralik.bit} onChange={(e) => setAralik({ ...aralik, bit: e.target.value })} style={{ ...inputStyle, width: 150 }} />
        {["Bugün", "Bu hafta", "Bu ay", "Geçen ay", "Bu yıl"].map((k) => (
          <button key={k} type="button" className="btn-ghost" data-odeme-rapor-kisayol={k} style={{ padding: "3px 10px", fontSize: 12 }} onClick={() => setAralik(kisayol(k))}>{k}</button>
        ))}
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 4 }}>
          {["Tümü", "Tahsilat", "Ödeme"].map((t) => (
            <button key={t} type="button" data-odeme-rapor-tip={t} onClick={() => setTipSuzgec(t)}
              style={{ padding: "3px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer", borderRadius: "var(--erp-r-pill)", border: "1px solid var(--erp-line)",
                background: tipSuzgec === t ? "var(--erp-text)" : "#fff", color: tipSuzgec === t ? "#fff" : "var(--erp-text-2)" }}>{t}</button>
          ))}
        </span>
      </div>

      <div style={kutu}>
        <b style={{ fontSize: 13 }}>Ödeme şekline göre</b>
        {Object.keys(ozet).length === 0 ? <div style={{ fontSize: 12, color: "var(--erp-text-3)", padding: 8 }}>Bu aralıkta tahsilat / ödeme yok.</div> :
          Object.entries(ozet).map(([pb, o]) => {
            const top = { Tahsilat: 0, "Ödeme": 0, adet: 0 };
            Object.values(o).forEach((s) => { top.Tahsilat += s.Tahsilat; top["Ödeme"] += s["Ödeme"]; top.adet += s.adet; });
            const satirlar = sekilSirasi.filter((k) => o[k]);
            return (
              <table key={pb} data-odeme-rapor-ozet={pb} style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
                <thead><tr>{[`Şekil (${pb})`, "Tahsilat", "Ödeme", "Net", "Adet"].map((b, i) => <th key={b} style={{ ...th, textAlign: i ? "right" : "left" }}>{b}</th>)}</tr></thead>
                <tbody>
                  {[...satirlar.map((k) => [k, o[k]]), ["Toplam", top]].map(([k, s]) => (
                    <tr key={k} style={k === "Toplam" ? { fontWeight: 700 } : undefined}>
                      <td style={td}>{k}</td>
                      <td className="mono" style={{ ...td, textAlign: "right", color: HAREKET_TIPI_RENK["Tahsilat"] }}>{para(s.Tahsilat, pb)}</td>
                      <td className="mono" style={{ ...td, textAlign: "right", color: HAREKET_TIPI_RENK["Ödeme"] }}>{para(s["Ödeme"], pb)}</td>
                      <td className="mono" style={{ ...td, textAlign: "right" }}>{para(s.Tahsilat - s["Ödeme"], pb)}</td>
                      <td className="mono" style={{ ...td, textAlign: "right" }}>{s.adet}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          })}
      </div>

      <div style={kutu}>
        <b style={{ fontSize: 13 }}>Kasa ve bankalar</b>
        <table data-odeme-rapor-hesaplar="1" style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
          <thead><tr>{["Hesap", "Giriş (aralık)", "Çıkış (aralık)", "Net (aralık)", "Güncel bakiye"].map((b, i) => <th key={b} style={{ ...th, textAlign: i ? "right" : "left" }}>{b}</th>)}</tr></thead>
          <tbody>
            {hesaplar.map(({ tur, h, giris, cikis, bakiye }) => (
              <tr key={h.id}>
                <td style={td}>{tur} · {h.ad}</td>
                <td className="mono" style={{ ...td, textAlign: "right" }}>{para(giris, h.paraBirimi || "TRY")}</td>
                <td className="mono" style={{ ...td, textAlign: "right" }}>{para(cikis, h.paraBirimi || "TRY")}</td>
                <td className="mono" style={{ ...td, textAlign: "right" }}>{para(giris - cikis, h.paraBirimi || "TRY")}</td>
                <td className="mono" style={{ ...td, textAlign: "right", fontWeight: 700, color: bakiye < 0 ? "var(--erp-danger, #B3261E)" : "#2F6B4F" }}>{para(bakiye, h.paraBirimi || "TRY")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={kutu}>
        <b style={{ fontSize: 13 }}>Vadesi 30 gün içinde dolan çek / senet (portföyde) · {yaklasan.length}</b>
        {yaklasan.length === 0 ? <div style={{ fontSize: 12, color: "var(--erp-text-3)", padding: 8 }}>Yok.</div> : (
          <table data-odeme-rapor-vade="1" style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
            <thead><tr>{["Vade", "No", "Cari / keşideci", "Tutar"].map((b, i) => <th key={b} style={{ ...th, textAlign: i === 3 ? "right" : "left" }}>{b}</th>)}</tr></thead>
            <tbody>{yaklasan.map((c) => (
              <tr key={c.id} style={String(c.vadeTarihi).slice(0, 10) < bugun ? { color: "var(--erp-danger, #B3261E)" } : undefined}>
                <td className="mono" style={td}>{tarihTr(String(c.vadeTarihi).slice(0, 10))}</td>
                <td className="mono" style={td}>{c.cekNo || "—"}</td>
                <td style={td}>{c.cariUnvan || c.kesideci || ((cariler || []).find((x) => x.id === c.cariId) || {}).unvan || "—"}</td>
                <td className="mono" style={{ ...td, textAlign: "right" }}>{para(c.tutar, c.paraBirimi || "TRY")}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <div style={kutu}>
        <b style={{ fontSize: 13 }}>Kayıtlar · {kayitlar.length}</b>
        <div style={{ maxHeight: 420, overflowY: "auto", marginTop: 8 }}>
          <table data-odeme-rapor-liste="1" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead style={{ position: "sticky", top: 0, zIndex: 1 }}><tr>{["Tarih", "Cari", "İşlem", "Şekli", "Tutar", "Fiş No", "Kullanıcı"].map((b) => <th key={b} style={{ ...th, textAlign: b === "Tutar" ? "right" : "left" }}>{b}</th>)}</tr></thead>
            <tbody>{kayitlar.map(({ c, h, tip, pb }, i) => (
              <tr key={`${c.id}-${h.id || i}`} style={{ cursor: "pointer" }} onClick={() => onCariAc && onCariAc(c.id)}>
                <td className="mono" style={td}>{tarihTr(String(h.tarih || "").slice(0, 10))}</td>
                <td style={{ ...td, fontWeight: 600 }}>{c.unvan}</td>
                <td style={{ ...td, color: HAREKET_TIPI_RENK[tip], fontWeight: 700 }}>{tip}</td>
                <td style={td}>{h.odemeSekli || "—"}</td>
                <td className="mono" style={{ ...td, textAlign: "right", fontWeight: 700 }}>{para(h.tutar, pb)}</td>
                <td className="mono" style={td}>{h.fisNo || ""}</td>
                <td style={{ ...td, color: "var(--erp-text-2)" }}>{h.kullanici || "—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Gelir/gider kartına kasa/banka hareketi — cari yok, karşı taraf kart (210'daki eski elle girişle aynı alanlar:
// giderKartId/Ad/Grup; Gelir/Gider raporu (247) bunları okur). Tahsilat = kasaya giriş (gelir), Ödeme = çıkış (gider).
function KartOdemeSatiri({ tip, kart, hesap, onKaydet, showToast, kurlar, fisNumaralari }) {
  // P. BİRİMİ ÇEVİRİCİ (v1.677.0 — kullanıcı: "burada p. birimi çevirici ekleyelim, Genel ve Muhasebe olarak"). Kasa
  // kendi biriminde değişir (tutar); gider Genel'de başka birimde tutulabilir (`karsiPB`/`karsiTutar`), defter Muhasebe
  // iken Resmi için ayrıca (`resmiPB`/`resmiTutar`, 207 ResmiTutarAlani). Gelir/Gider raporu (247) bunları okur.
  const [f, setF] = useState({ tarih: bugunYerel(), tutar: "", defter: "Genel", aciklama: "", karsi: null, resmi: null });
  // Sonuç beklenir (v1.736.0): false → satır dolu kalır; beklerken ikinci basış yok sayılır. (Hook, erken dönüşten ÖNCE.)
  const kaydediliyorRef = useRef(false);
  if (!kart) return null;
  const kaydet = async () => {
    if (kaydediliyorRef.current) return;
    if (!hesap) { showToast("Kasa / banka seçin"); return; }
    const t = parseFloat(String(f.tutar).replace(",", "."));
    if (!(t > 0)) { showToast("Tutar girin"); return; }
    const [hesapTur, hesapId] = hesap.deger.split(":");
    const genelEk = (() => { const o = resmiAlanlari("Muhasebe", hesap.pb, t, f.karsi, kurlar); return o.resmiPB ? { karsiPB: o.resmiPB, karsiTutar: o.resmiTutar } : {}; })();
    const resmiEk = resmiAlanlari(f.defter, hesap.pb, t, f.resmi, kurlar);
    kaydediliyorRef.current = true;
    let ok;
    try { ok = await onKaydet({ hesapTur, hesapId, hareket: { ...genelEk, ...resmiEk,
      id: uid("mhrk"), tarih: f.tarih, yon: tip === "Tahsilat" ? "Giriş" : "Çıkış", tutar: stokYuvarla(t), defter: f.defter,
      zaman: new Date().toISOString(),   // Son İşlemler sırası ve saati (v1.688.10)
      // FİŞ NO (v1.688.0 — kullanıcı: "fiş no olsun, ona göre sıralansın"): cari tahsilat/ödemeyle AYNI sıra (THS-/ODM-
      // + gün + sıra); `fisNumaralari` cari ve kasa/banka numaralarının hepsi → iki yol aynı numarayı veremez.
      fisNo: fisNoSiradaki(fisOnEki(tip), typeof fisNumaralari === "function" ? fisNumaralari() : (fisNumaralari || [])),
      giderKartId: kart.id, giderKartAd: kart.ad, giderGrubu: kart.grup || null,
      aciklama: `${kart.ad}${f.aciklama.trim() ? ` · ${f.aciklama.trim()}` : ""}`, kullanici: islemKullanicisiAd(),
    } }); } finally { kaydediliyorRef.current = false; }
    if (ok === false) return;
    setF((o) => ({ ...o, tutar: "", aciklama: "" }));
  };
  const kutu = { ...inputStyle, padding: "7px 9px" };
  return (
    <div data-kart-odeme-satiri="1" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
      <b style={{ width: "100%", fontSize: 14 }}>{kart.ad} <span style={{ fontWeight: 400, fontSize: 12, color: "var(--erp-text-2)" }}>· {tip === "Tahsilat" ? "gelir (kasaya giriş)" : "gider (kasadan çıkış)"}{hesap ? ` · ${hesap.kisaAd}` : ""}</span></b>
      <label style={{ display: "grid", gap: 2 }}><span style={{ fontSize: 10, fontWeight: 700 }}>Tarih</span><input type="date" value={f.tarih} onChange={(e) => setF({ ...f, tarih: e.target.value })} style={kutu} /></label>
      <label style={{ display: "grid", gap: 2 }}><span style={{ fontSize: 10, fontWeight: 700 }}>Tutar{hesap ? ` (${hesap.pb})` : ""}</span><input data-kart-odeme-tutar="1" inputMode="decimal" value={f.tutar} onChange={(e) => setF({ ...f, tutar: e.target.value })} style={{ ...kutu, width: 140 }} /></label>
      <label style={{ display: "grid", gap: 2 }}><span style={{ fontSize: 10, fontWeight: 700 }}>Defter</span>
        <select value={f.defter} onChange={(e) => setF({ ...f, defter: e.target.value })} style={kutu}>{["Genel", "Resmi", "Muhasebe"].map((d) => <option key={d}>{d}</option>)}</select></label>
      {hesap && (
        <label style={{ display: "grid", gap: 2 }}><span style={{ fontSize: 10, fontWeight: 700 }}>{f.defter === "Muhasebe" ? "Genel P. birimi" : "P. birimi"}</span>
          <ResmiTutarAlani defter="Muhasebe" anaPB={hesap.pb} anaTutar={parseFloat(String(f.tutar).replace(",", ".")) || 0} kurlar={kurlar}
            deger={f.karsi} onDegis={(v) => setF({ ...f, karsi: v })} etiket={f.defter === "Muhasebe" ? "Genel" : "Çevir"} veri="karsi" /></label>
      )}
      {hesap && f.defter === "Muhasebe" && (
        <label style={{ display: "grid", gap: 2 }}><span style={{ fontSize: 10, fontWeight: 700 }}>Resmi P. birimi</span>
          <ResmiTutarAlani defter="Muhasebe" anaPB={hesap.pb} anaTutar={parseFloat(String(f.tutar).replace(",", ".")) || 0} kurlar={kurlar}
            deger={f.resmi} onDegis={(v) => setF({ ...f, resmi: v })} /></label>
      )}
      <label style={{ display: "grid", gap: 2, flex: "1 1 200px" }}><span style={{ fontSize: 10, fontWeight: 700 }}>Açıklama</span><input value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} style={kutu} /></label>
      <button className="btn-primary" data-kart-odeme-kaydet="1" onClick={kaydet}>Kaydet</button>
    </div>
  );
}
