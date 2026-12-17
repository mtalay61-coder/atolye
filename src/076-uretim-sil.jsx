// ================= ÜRETİM SİLME =================
//
// 19 Eylül (2. madde, 13. tur): bir üretim siparişinin silinmesi ve ona bağlı her şeyin geri
// alınması (190 satır).
//
// NEDEN BU KADAR İŞ: üretim açıldığı andan itibaren dört yere dokunmuş oluyor — hammadde
// stoktan çıkmış, işçilik cariye yazılmış, mamul (tamamlandıysa) stoğa girmiş, satış siparişinin
// planlaması dolmuş. Silmek, bunların HEPSİNİ geri sarmak demek. Biri atlanırsa sistemde
// açıklanamayan bir fark kalır ve o fark haftalar sonra "stok neden tutmuyor" diye geri gelir.
//
// FİŞ AİLESİ BİRLİKTE SİLİNİR: `10015-Kesim`, `10015-Kesim-İşçilik`, `10015-Giriş`, `10015-İade`
// aynı işin parçaları; birini bırakmak, yarım bir belge zinciri bırakmaktı.
// ================= ÜRETİM SİLME KURALI (v1.744.433, 9 Aralık — kullanıcı kararı) =================
//
// Kullanıcı: "hareketi olan üretimin kolay silinmemesi lazım; yapılan üretim geri alınamaz, sadece deneme verisinde silmek doğru;
// yanlışlıkla tıklama ya da yanlış personele verme durumunda başlamamış üretim adımı geri alınabilir." Kararlar (DEVAM-NOTU "ÜRETİM
// SİLME KORUMASI — KARARLAR", 9 Aralık kararı dahil): gerçek firmada GEÇERLİ teslimi olan üretim silinmez — Yönetici dahil; teslimler
// "Teslimi geri al" (onaylı) ile geri alınıp açık işler "İş vermeyi iptal et" ile kaldırılınca silinebilir. Önceden iptal edilmiş fiş
// tek başına engellemez (iz olarak kalır); silme işlemi fişleri kendisi iptal ederek korumayı aşamaz (sunucu 199). Demo firma
// (deneme verisi, sunucusuz) serbest. Sunucu aynı kuralı 199 tetikleyicisiyle (KR158 / KR159)
// uygular — bu işlev ekranın aynı cevabı ÖNCEDEN vermesi içindir: düğmeyi gösterip sunucunun reddini beklemek yerine nedeni yazar.
//
// SAF: üretim + stok + cariler → engel yok (null) ya da { tur: "teslim" | "isVerildi", metin, ayrinti }.
// Geçerli teslim: tamamlanmış adım / atama, stoğa eklenmiş mamul, ekran durumunda bu üretimin kimliğini taşıyan stok / cari hareketi.
// Ekran durumu yalnız GEÇERLİ hareketleri tutar: buluttan iptal edilmemişler okunur (stk_eski_hareketler_g / car_eski_hareketler_g) ve
// "Teslimi geri al" (079) geri aldığı hareketleri yerelden siler — yani önceden geri alınmış teslim burada engel olmaz (sunucu 199 ile
// aynı). Ekranın bilmediği geçerli iz (ör. başka cihazın yeni teslimi) sunucuda yakalanır (KR158).
function uretimSilmeEngeli(o, { stok, cariler, demo } = {}) {
  if (!o || demo === true) return null;
  const adimlar = Array.isArray(o.prosesIlerleme) ? o.prosesIlerleme : [];
  const ayrinti = [];
  const tamamAdim = adimlar.filter((p) => p && (p.tamamlandiMi || (p.atamalar || []).some((a) => a && a.tamamlandiMi))).map((p) => p.proses);
  if (tamamAdim.length) ayrinti.push(`tamamlanmış adım: ${tamamAdim.join(", ")}`);
  if (o.stogaEklendiMi) ayrinti.push("mamul stoğa eklendi");
  const stokHrk = (stok || []).reduce((n, pr) => n + ((pr && pr.hareketler) || []).filter((h) => h && h.uretimId === o.id).length, 0);
  const cariHrk = (cariler || []).reduce((n, c) => n + ((c && c.hareketler) || []).filter((h) => h && h.uretimId === o.id).length, 0);
  if (stokHrk) ayrinti.push(`${stokHrk} stok hareketi`);
  if (cariHrk) ayrinti.push(`${cariHrk} cari hareketi`);
  if (ayrinti.length) {
    return { tur: "teslim", ayrinti,
      metin: `Bu üretimin geçerli teslimi var (${ayrinti.join(" · ")}) — geçerli teslimi olan üretim silinemez. `
        + "Silmek için önce kalan tüm teslimleri \"Teslimi geri al\" ile geri alın, sonra açık işleri \"İş vermeyi iptal et\" ile kaldırın." };
  }
  const verilen = adimlar.filter((p) => p && (p.verildiMi || ((p.atamalar || []).length > 0))).map((p) => p.proses);
  if (verilen.length) {
    return { tur: "isVerildi", ayrinti: verilen,
      metin: `Bu üretimde personele verilmiş iş var (${verilen.join(", ")}). Önce o adımda "İş vermeyi iptal et" ile işi geri alın, sonra silin.` };
  }
  return null;
}
const uretimDemoFirmaMi = () => typeof AKTIF_FIRMA !== "undefined" && !!AKTIF_FIRMA && AKTIF_FIRMA.demo === true;

function useUretimSil(d) {
  const {
    uretim, siparisler, stok, cariler, showToast, adimlariYurut,
    setUretim, setSiparisler, setStok, setCariler, copaAt,
    stokRezervasyonlari, setStokRezervasyonlari, aktifKullanici, fisDefteriniDonustur,
  } = d;

const uretimSil = useCallback(async (uretimId, cascade) => {
  const siparis = uretim.find((o) => o.id === uretimId);
  if (!siparis) return;
  // SİLME KURALI KAPISI (v1.744.433): kart, onay yolu (075 onayUygula) ve ileride eklenecek her çağıran buradan geçer. Ekran kararı
  // ("cascade") ne derse desin, teslimi / verilmiş işi olan üretim gerçek firmada silinmez; hiçbir şey yazılmaz.
  const silmeEngeli = uretimSilmeEngeli(siparis, { stok, cariler, demo: uretimDemoFirmaMi() });
  if (silmeEngeli) {
    showToast(`⚠ Üretim SİLİNMEDİ — ${silmeEngeli.metin}`);
    gunlukYaz(`Üretim silme engellendi (${silmeEngeli.tur}): ${siparis.siparisNo}`, "uretim", { uretimId, tur: silmeEngeli.tur });
    return;
  }

  let etkilendiMi = false;
  const nextSiparisler = siparisler.map((s) => {
    if (s.tip !== "Satış") return s;
    const etkilenen = s.kalemler.some((k) => k.planlama && k.planlama.referansNo === siparis.siparisNo);
    if (!etkilenen) return s;
    etkilendiMi = true;
    return {
      ...s,
      kalemler: bekleyenKalemleriBirlestir(s.kalemler.map((k) =>
        k.planlama && k.planlama.referansNo === siparis.siparisNo ? { ...k, planlama: null } : k
      )),
    };
  });

  // PLAN GERİ ALMA — TEK SUNUCU İŞLEMİ (v1.744.221, 174 `uretim_plan_geri_al`; 078-fis-kes "PLAN KAYDI"). Bulut açıkken üretimin silinmesi
  // (fiş iptali + üretim) ile satış kaleminin bağ temizliği / bölünmüş kalemlerin birleşmesi ve üretimin BÜTÜN rezervasyonları TEK işlemde
  // yazılır; önce sunucu, sonra ekran. Eskiden uretim_sil'den sonra kalem ve rezervasyon ayrı isteklerle gidiyordu (arada kesilirse bağı duran
  // silinmiş üretim / öksüz rezervasyon) ve hareketsiz üretimin silinmesi rezervasyonu hiç temizlemiyordu. Paket yoksa ya da sunucu
  // reddederse (bayat ekran KR131, görünmeyen hareket KR010…) HİÇBİR şey değişmez; eski parçalı yola dönülmez.
  const planGeriAlSunucuda = supabaseAcikMi();
  // D1 (1.744.952, M10): sipariş kaleminden planlanmış (köken bağlı) emrin planı `siparis_uretim_plan_geri_al` ile geri alınır — köken iptal +
  // emir silme + kalem bağı temizliği TEK işlem. Yalnız başlamamış emir (yeni modelde başlatılmış / iş verilmiş → M2605, önce üretim geri
  // alınır). Bölünmüş kalemler BİRLEŞTİRİLMEZ (seçim: sunucu birleştirmez, ekran da birleştirmez — kalan parça ayrı kalem olarak durur).
  // Paket yoksa açık iletiyle durur; eski yol (174) D1'de zaten reddedilirdi.
  const d1KokenPlani = eskiYolD1Kapali() && (siparisler || []).some((s) => (s.kalemler || []).some((k) => k.planlama && k.planlama.tip === "Üretim" && k.planlama.referansNo === siparis.siparisNo));
  // D1 plan geri alma reddinin ANLAŞILIR metni (1.744.953 — kullanıcı: "mevcut sunucu retleri anlaşılır gösterilsin"). Sunucu kodu korunur.
  const planGeriAlHataMetni = (e) => {
    const m = String((e && e.message) || e || "");
    const kod = (e && e.kod) || ((m.match(/\b(M26\d\d|42501)\b/) || [])[1]) || null;
    const no = siparis.siparisNo;
    if (kod === "M2605") return `Plan geri alınmadı — ${no} yeni modelde başlatılmış (üretim kaydı ya da verilmiş iş var). Önce Stok (yeni model) › Üretim'de `
      + "teslimleri ve verilen işleri geri alıp üretimi geri alın, sonra planı geri alın. Hiçbir kayıt değişmedi. [M2605]";
    if (kod === "M2604") return `Plan geri alınmadı — ${no} için aktif sipariş kökeni yok: plan zaten geri alınmış olabilir (başka cihaz ya da önceki deneme). `
      + "Sayfayı yenileyip siparişin ve üretimin güncel durumuna bakın. Hiçbir kayıt değişmedi. [M2604]";
    if (kod === "M2606") return `Plan geri alınmadı — ${no} ile sipariş kalemi arasındaki kayıtlar tutarsız; elle düzeltme yapılmadı. Yöneticinize bildirin. `
      + "Hiçbir kayıt değişmedi. [M2606]";
    // Yetki reddi: sunucu (stk_yetki) 42501 + "Bu işlem için yetkiniz yok: … (gereken: …)" döndürür; 030 bu yoldaki (rpc/stk2_ dışı)
    // yetki iletisini KODSUZ düz hata olarak geçirir — bu yüzden ileti metninden de tanınır. Sunucunun "gereken" kısmı aynen gösterilir.
    if (kod === "42501" || /^Bu işlem için yetkiniz yok/.test(m)) {
      const gereken = (m.match(/\(gereken:\s*([^)]*)\)/) || [])[1];
      return `Plan geri alınmadı — bu işlem için yetkiniz yok${gereken ? ` (eksik: ${gereken})` : ""}. Planı geri almak için üretim silme ve sipariş `
        + "kaydetme yetkisi birlikte gerekir. Hiçbir kayıt değişmedi. [42501]";
    }
    return planKaydiHataMetni(e, "Plan geri alma", "M10: siparis_uretim_plan_geri_al");
  };
  const planGeriAlGonder = async (sonrakiSiparisler, stokIdler, cariIdler) => {
    if (d1KokenPlani) {
      const onceSiparisler = siparisler;   // fark bekleme ÖNCESİ fotoğraftan (eski yolla aynı: planKalemFarki tek fotoğraf), uygulama güncel listeye
      const r = await siparisUretimPlanGeriAlGonder({ istek: uid("pgal"), uretimId });
      const temiz = new Set(r.kalemler || []);
      const sonraki = (onceSiparisler || []).map((s) => ((s.kalemler || []).some((k) => temiz.has(k.id))
        ? { ...s, kalemler: s.kalemler.map((k) => (temiz.has(k.id) ? { ...k, planlama: null } : k)) } : s));
      return { r: { ...r, rezSilinen: [], fisler: [] }, fark: planKalemFarki(onceSiparisler, sonraki) };
    }
    const fark = planKalemFarki(siparisler, sonrakiSiparisler);
    const r = await uretimPlanGeriAlGonder({ istek: uid("pgal"), id: uretimId, uretimNo: siparis.siparisNo, sebep: `Üretim ${siparis.siparisNo} silindi`,
      stokIdler, cariIdler, kalemOnce: fark.kalemOnce, kalemSatirlari: fark.kalemSatirlari, kalemSil: fark.kalemSil });
    return { r, fark };
  };
  // Sunucunun yazdığını ekrana, yerel kopyaya ve fark tabanına işler (yazma katmanı bunları bir daha göndermez). Kalemler GÜNCEL listeye,
  // yalnız dokunulanlar; sipariş başlığı da değiştiyse (alış rezervasyonu iadesi başlığa dokunmaz; güvenlik için) olağan yoldan gider.
  const planGeriAlUygula = ({ r, fark }) => {
    const rezSil = new Set(r.rezSilinen || []);
    const rezMi = (x) => x.uretimNo === siparis.siparisNo || rezSil.has(x.id);
    fisKesKalemTabaniKur(fark.eskiSiparisler, fark.yeniSiparisler, fark.idler);
    fisKesTabandanSil("uretim", [siparis]);
    fisKesTabandanSil("stok_rezervasyonlari", (stokRezervasyonlari || []).filter(rezMi));
    const baslikDegisen = fark.yeniSiparisler.filter((y) => {
      const e = fark.eskiSiparisler.find((x) => x.id === y.id);
      return e && JSON.stringify(TABLO_SEMA.siparisler.satir(e)) !== JSON.stringify(TABLO_SEMA.siparisler.satir(y));
    });
    setSiparisler((onceki) => {
      const n = (onceki || []).map((s) => {
        const y = fark.yeniSiparisler.find((x) => x.id === s.id);
        if (!y) return s;
        const kalemler = planKalemleriUygula(s.kalemler || [], y.kalemler || [], fark.idler);
        return baslikDegisen.some((b) => b.id === s.id) ? { ...y, kalemler } : { ...s, kalemler };
      });
      fisKesYerelYaz("siparis:data", n);
      if (baslikDegisen.length) yazimiIzle(tabloYaz("siparis:data", "siparisler", n), "Siparişler", n);
      return n;
    });
    setStokRezervasyonlari((onceki) => { const n = (onceki || []).filter((x) => !rezMi(x)); fisKesYerelYaz("stokrez:data", n); return n; });
    setUretim((onceki) => { const n = (onceki || []).filter((o) => o.id !== uretimId); fisKesYerelYaz("uretim:siparisler", n); return n; });
    gunlukYaz(`Üretim planı sunucuda tek işlemde geri alındı: ${siparis.siparisNo}${r.fisler && r.fisler.length ? ` — iptal edilen fiş: ${r.fisler.join(", ")}` : ""}`
      + `${(r.rezSilinen || []).length ? ` · ${(r.rezSilinen || []).length} rezervasyon` : ""}${r.zatenVar ? " (yeniden gönderim)" : ""}`,
      "uretim", { uretimId, fisler: r.fisler || [], rezSilinen: r.rezSilinen || [] });
  };

  // TEMİZLİK KARARI TAHMİNLE VERİLMEZ.
  //
  // Çağıran taraf `cascade`i `prosesIlerleme` bayraklarına bakarak belirliyordu: "hiçbir adım
  // tamamlanmamış görünüyorsa yan etkisi de yoktur" varsayımı. Bu bir ÇIKARIM ve yanılabiliyor —
  // adım geri alınmış, atama bölünmüş ya da bayrağı kurmayan bir yoldan hareket yazılmışsa
  // bayraklar temiz görünür, hareketler ise yerinde durur. Sonuç: üretim silinir, hammadde
  // çıkış hareketleri öksüz kalır ve Fişler sekmesinde "kaynak bağlantısı bulunamadı" der.
  //
  // Doğru kaynak bayrak değil, HAREKETİN KENDİSİDİR. Bu üretimin kimliğini taşıyan tek bir
  // hareket bile varsa temizlik çalışır — çağıran ne derse desin. Öksüz hareket bırakmak
  // hiçbir koşulda doğru sonuç değil.
  const gercekEtkiVar =
    stok.some((p) => (p.hareketler || []).some((h) => h.kaynak === "Üretim" && h.uretimId === uretimId)) ||
    cariler.some((c) => (c.hareketler || []).some((h) => h.uretimId === uretimId));

  if (cascade || gercekEtkiVar) {
    // Bu üretime ait fiş numaraları: gerçek proseslerde HER TAMAMLANMIŞ ATAMA için
    // "{siparisNo}-{prosesAdi}" (o prosestte tek atama varsa) ya da "{siparisNo}-{prosesAdi}-{sıraNo}"
    // (birden fazla atama varsa — sıraNo, atamanın o prosesteki kaçıncı atama olduğu, 1'den başlar),
    // ara proseslerde (tek parça tamamlanır) "{siparisNo}-{prosesAdi}". BU FORMÜL,
    // uretimProsesAtamaTeslimAl'daki gerçek fisNo üretimiyle BİREBİR AYNI olmalıdır. Ancak fişNo
    // formülü tek başına KIRILGAN olabileceği için (ileride bir yerde değişirse eşleşme bozulabilir),
    // BİRİNCİL eşleşme kriteri olarak stok hareketlerinde zaten var olan SAĞLAM `uretimId` alanı da
    // kullanılır — fişNo eşleşmesi SADECE uretimId taşımayan (ya da cari tarafındaki) eski/farklı
    // kayıtlar için ek bir ağ görevi görür.
    const fisNolar = new Set();
    (siparis.prosesIlerleme || []).forEach((p) => {
      if (p.araProsesMi) {
        if (p.tamamlandiMi) fisNolar.add(`${siparis.siparisNo}-${p.proses}`);
      } else {
        const tumAtamalar = p.atamalar || [];
        tumAtamalar.filter((a) => a.tamamlandiMi).forEach((a) => {
          fisNolar.add(a.fisNo || `${siparis.siparisNo}-${p.proses}${uretimAtamaEki(siparis, tumAtamalar, a)}`);
        });
      }
    });
    const mamulFisNo = siparis.stogaEklendiMi ? siparis.siparisNo : null;

    function buUretimeAitStokHareketiMi(h) {
      if (h.kaynak !== "Üretim") return false;
      if (h.uretimId === uretimId) return true;
      if (h.uretimId) return false; // BAŞKA bir üretime ait olduğu KESİN biliniyor, karıştırma.
      // uretimId taşımayan eski kayıtlar için fişNo'ya düş.
      return fisNolar.has(h.fisNo) || h.fisNo === mamulFisNo;
    }
    function buUretimeAitCariHareketiMi(h) {
      if (h.uretimId === uretimId) return true;
      if (h.uretimId) return false;
      // İşçilik fişleri "-İşçilik" ekiyle ayrıldı. Birincil eşleşme `uretimId` olduğu için
      // bağ kopmuyor; ama uretimId taşımayan ESKİ kayıtlar için fişNo yedeği duruyor ve
      // onun da yeni biçimi tanıması gerekiyor — yoksa silinen üretimin işçilik hareketi
      // öksüz kalırdı.
      if (h.siparisNo !== siparis.siparisNo) return false;
      if (fisNolar.has(h.fisNo)) return true;
      const ek = "-İşçilik";
      return typeof h.fisNo === "string" && h.fisNo.endsWith(ek)
        && fisNolar.has(h.fisNo.slice(0, -ek.length));
    }
    let silinenStokSayisi = 0;
    let silinenCariSayisi = 0;
    const silinenStokKayitlari = [];   // { urun, hareket } — alış rezervasyonu iadesi için (aşağıda)

    const nextStok = stok.map((p) => {
      let variants = p.variants;
      let degisti = false;
      const kalanHareketler = (p.hareketler || []).filter((h) => {
        if (!buUretimeAitStokHareketiMi(h)) return true;
        variants = variants.map((v) => (stokAnahtarNrm(v.renk) === stokAnahtarNrm(h.renk) && stokAnahtarNrm(v.beden) === stokAnahtarNrm(h.beden) ? { ...v, miktar: stokYuvarla(v.miktar - h.miktar) } : v));
        degisti = true;
        silinenStokSayisi++;
        silinenStokKayitlari.push({ urun: p, hareket: h });
        return false;
      });
      // REÇETE ÖLÇÜMLERİ DE DÜŞER (v1.592.0): bu üretimin teslimlerinde mamule yazılan "gerçek tüketim" ölçümleri silinir;
      // Maliyet sekmesindeki sapma tablosu silinen üretimi göstermez.
      const gerceklesme = p.id === siparis.urunId ? receteGerceklesmeUretimSil(p.receteGerceklesme, siparis.siparisNo) : p.receteGerceklesme;
      if (gerceklesme !== p.receteGerceklesme) degisti = true;
      if (!degisti) return p;
      return { ...p, variants, hareketler: kalanHareketler, ...(gerceklesme !== p.receteGerceklesme ? { receteGerceklesme: gerceklesme } : {}) };
    });

    const nextCariler = cariler.map((c) => {
      const kalanHareketler = (c.hareketler || []).filter((h) => {
        const aitMi = buUretimeAitCariHareketiMi(h);
        if (aitMi) silinenCariSayisi++;
        return !aitMi;
      });
      if (kalanHareketler.length === (c.hareketler || []).length) return c;
      return { ...c, hareketler: kalanHareketler };
    });

    // ALIŞ REZERVASYONU İADESİ (v1.639.0, denetim): teslimde `rezervasyonTuket(-1)` ile artırılan alış kaleminin `tuketilen`
    // payı silmede geri alınmıyordu — satış için ayrılmış alış "kullanıldı" kalıyor, yeniden planlanan üretim o alıştan
    // pay alamıyordu. Üretim kartındaki "teslimi geri al" (100-app) ile aynı denge: çıkış → iade (+1), "-İade" girişi → yeniden
    // tut (−1), "-EkMalzeme" rezervasyondan düşülmediği için atlanır. Stok rezervasyon defterinin satırları aşağıda zaten siliniyor.
    let nextSiparislerRez = nextSiparisler;
    let rezEtkilendi = false;
    if (siparis.rezervasyonSiparisId) {
      silinenStokKayitlari.forEach(({ urun, hareket: h }) => {
        const fisNoH = String(h.uretimFisAdi || h.fisNo || "");   // sunucu fişinde tür eski adda (v1.733.0)
        if (fisNoH.endsWith("-EkMalzeme")) return;
        if (h.miktar > 0) {
          if (!fisNoH.endsWith("-İade")) return;
          const r = rezervasyonTuket(nextSiparislerRez, siparis.rezervasyonSiparisId, urun.id, h.renk, h.beden, h.miktar, -1);
          nextSiparislerRez = r.yeniSiparisler; if (r.dusulen > 0) rezEtkilendi = true;
          return;
        }
        if (h.miktar >= 0) return;
        const r = rezervasyonTuket(nextSiparislerRez, siparis.rezervasyonSiparisId, urun.id, h.renk, h.beden, Math.abs(h.miktar), +1);
        nextSiparislerRez = r.yeniSiparisler; if (r.dusulen > 0) rezEtkilendi = true;
      });
    }

    // DÜRÜSTLÜK NOTU: burada "silme sonrası tekrar kontrol et" tarzı bir doğrulama YAPMIYORUZ —
    // çünkü aynı eşleştirme fonksiyonunu (buUretimeAitStokHareketiMi/CariHareketiMi) filtrelemede
    // KULLANDIK, aynısını tekrar sonuç üzerinde çalıştırmak totolojik olur (filter zaten "ait"
    // sayılan HER ŞEYİ çıkardığı için bu kontrol HİÇBİR ZAMAN bir sorun YAKALAYAMAZ, yanlış bir
    // güven duygusu verir). Bunun yerine, gerçek/anlamlı tek sağlam kontrol şu: bu üretim GERÇEKTEN
    // ilerlemiş (bir proses/atama tamamlanmış ya da mamul stoğa eklenmiş) olmasına rağmen HİÇBİR
    // hareket bulunup silinmediyse, bu tutarsızlığa işaret eder — sadece BU durumda işlemi durdurup
    // kullanıcıyı uyarırız.
    const uretimIlerlemisMi = siparis.stogaEklendiMi || (siparis.prosesIlerleme || []).some(
      (p) => p.tamamlandiMi || (p.atamalar || []).some((a) => a.tamamlandiMi)
    );
    if (uretimIlerlemisMi && silinenStokSayisi === 0 && silinenCariSayisi === 0) {
      showToast("⚠ Bu üretim ilerlemiş görünüyor (tamamlanmış proses/atama var) ama hiçbir stok/cari hareketi eşleştirilip bulunamadı — güvenlik amacıyla üretim SİLİNMEDİ. Lütfen bildirin.");
      return;
    }

    // Sonraki adımların listeleri bekleme ÖNCESİ (aşağıdaki sunucu iptali `await` ediyor; bayat okuma olmasın).
    const nextUretimListesi = uretim.filter((o) => o.id !== uretimId);
    const kalanRezervasyonlar = (stokRezervasyonlari || []).filter((r) => r.uretimNo !== siparis.siparisNo);
    const rezervasyonAzaldi = kalanRezervasyonlar.length !== (stokRezervasyonlari || []).length;

    // TEK FİŞ DEFTERİ (v1.733.0, 078): teslimleri sunucu fişiyle (ÜRT-…) kesilmiş üretimin fişleri sunucuda İPTAL edilir — satırlar
    // silinmez. İptal edilemezse hiçbir şey değişmez (üretim yerinde kalır). İptal edilen satırlar fark tabanından çıkar; eski usul
    // satırlar, ana kayıtlar ve üretim kaydı aşağıdaki adımlarla bugünkü yoldan.
    const silinenCariKayitlari = cariler.flatMap((c) => (c.hareketler || []).filter(buUretimeAitCariHareketiMi).map((h) => ({ cari: c, hareket: h })));
    // HEPSİ YA DA HİÇBİRİ (v1.744.8 — kural provası bulgusu, 4 Kasım). Fiş defteri kuruluyken fis_kes ile KESİLMEMİŞ (eski) bir
    // hareketin iptali köprüde ağa çıkmadan durdurulur (038, KR009); 040 o satırı "inceleme"ye ayırıp kalanı gönderdiği için adım
    // başarılı sayılıyor, üretim kaydı siliniyordu → sunucuda üretim YOK, hareketleri GEÇERLİ; ekranda ise hareketler silinmiş.
    // Şimdi EKRANA DOKUNMADAN önce sunucu tek işlemde karar verir (078 uretimSilGonder): fişleri iptal edip üretimi siler ya da
    // reddeder — reddedilirse hiçbir kayıt (sunucu, ekran, çöp) değişmez. Sunucuda işlem kurulu değilse (canlıda SQL ayrı onayla
    // kurulur) eski hareket varken silme hiç denenmez; yalnız sunucu fişli (ÜRT) hareketi olan üretim bugünkü yoldan silinir.
    let planSonucu = null;
    if (planGeriAlSunucuda) {
      const stokIdler = silinenStokKayitlari.map(({ hareket: h }) => h && h.id).filter(Boolean);
      const cariIdler = silinenCariKayitlari.map(({ hareket: h }) => h && h.id).filter(Boolean);
      try {
        planSonucu = await planGeriAlGonder(nextSiparislerRez, stokIdler, cariIdler);
      } catch (e) {
        // Ağ düşüşünde sonuç BİLİNMİYOR (sunucu silmiş olabilir): "SİLİNMEDİ" denmez — metin durumu kendisi söyler (bağımsız inceleme 11).
        showToast(`⚠ ${d1KokenPlani ? planGeriAlHataMetni(e) : planKaydiHataMetni(e, "Üretim silme")}`);
        gunlukYaz(`Üretim silme (plan geri alma) reddedildi (${siparis.siparisNo})`, "uretim", { uretimId, hata: String((e && e.message) || e).slice(0, 220) });
        return { ok: false };
      }
      // İptal edilen satırlar fark tabanından çıkar (yeniden gönderilmesin); tek işlemde bütün eşleşen satırlar iptal edildi.
      fisKesTabandanCikar("urunler", "stok_hareketleri", stokIdler);
      fisKesTabandanCikar("cariler", "cari_hareketleri", cariIdler);
    } else if (fisKesYolu()) {
      const sunucuSatirlari = uretimSunucuFisSatirlari(silinenStokKayitlari, silinenCariKayitlari);
      const eskiSatirSayisi = [...silinenStokKayitlari, ...silinenCariKayitlari].filter(({ hareket: h }) => !(h && h.uretimFisAdi && h.fisNo)).length;
      const stokIdler = silinenStokKayitlari.map(({ hareket: h }) => h && h.id).filter(Boolean);
      const cariIdler = silinenCariKayitlari.map(({ hareket: h }) => h && h.id).filter(Boolean);
      const hataMetni = (e) => String((e && e.message) || e).slice(0, 220);
      let sunucuSildi = false;
      try {
        const r = await uretimSilGonder({ id: uretimId, sebep: `Üretim ${siparis.siparisNo} silindi`, stokIdler, cariIdler });
        sunucuSildi = true;
        gunlukYaz(`Üretim sunucuda tek işlemde silindi: ${siparis.siparisNo}${r.fisler && r.fisler.length ? ` — iptal edilen fiş: ${r.fisler.join(", ")}` : ""}`,
          "uretim", { uretimId, fisler: r.fisler || [] });
      } catch (e) {
        if (!uretimSilSunucuYok(e)) {
          showToast(`⚠ Üretim SİLİNMEDİ — ${hataMetni(e)}. Hiçbir kayıt değişmedi.`);
          gunlukYaz(`Üretim silme reddedildi (${siparis.siparisNo})`, "uretim", { uretimId, hata: hataMetni(e) });
          return { ok: false };
        }
        if (eskiSatirSayisi > 0) {
          showToast(`⚠ Üretim SİLİNMEDİ — ${eskiSatirSayisi} hareketi fiş kesilmeden (eski yoldan) yazılmış; sunucuda tek işlemli üretim silme `
            + "(uretim_sil) kurulu olmadığı için bu silme yarım kalırdı. Hiçbir kayıt değişmedi.");
          gunlukYaz(`Üretim silme durduruldu: eski hareket, sunucu işlemi yok (${siparis.siparisNo})`, "uretim", { uretimId, eskiSatirSayisi });
          return { ok: false };
        }
        // Eski sunucu, yalnız sunucu fişli satırlar: bugünkü yol — fişler sırayla iptal, üretim kaydı aşağıdaki adımlarda.
        const iptalEdilen = [];
        try {
          for (const no of sunucuSatirlari.fisler) {
            await fisIptalGonder(no, `Üretim ${siparis.siparisNo} silindi`);
            iptalEdilen.push(no);
          }
        } catch (e2) {
          showToast(`⚠ Üretim SİLİNMEDİ — fiş iptal edilemedi (${hataMetni(e2)}).`
            + (iptalEdilen.length ? ` İptal edilen: ${iptalEdilen.join(", ")}; sayfayı yenileyip yeniden deneyin.` : ""));
          gunlukYaz(`Üretim silme: fiş iptal edilemedi (${siparis.siparisNo})`, "uretim", { iptalEdilen, hata: hataMetni(e2) });
          return { ok: false };
        }
        if (sunucuSatirlari.fisler.length) gunlukYaz(`Üretim fişleri iptal edildi: ${sunucuSatirlari.fisler.join(", ")} (${siparis.siparisNo} silindi)`, "uretim", { uretimId });
      }
      // İptal edilen satırlar fark tabanından çıkar (yeniden gönderilmesin); tek işlemde bütün eşleşen satırlar iptal edildi.
      fisKesTabandanCikar("urunler", "stok_hareketleri", sunucuSildi ? stokIdler : sunucuSatirlari.stokIdler);
      fisKesTabandanCikar("cariler", "cari_hareketleri", sunucuSildi ? cariIdler : sunucuSatirlari.cariIdler);
    }

    // SIRA BİLİNÇLİ: hammadde ve cari etkileri önce geri alınır, üretim kaydı EN SON silinir.
    // Yarıda kalırsa geriye "etkileri geri alınmış ama hâlâ duran" bir üretim kalır — bu
    // görünür, anlaşılır ve yeniden denenebilir. Ters sırada kalan şey ise öksüz hareket
    // olurdu: görünmez, izlenemez, aylar sonra "bu miktar nereden çıktı" sorusu.
    // Kaydın kopyası çöpe, YAZMADAN HEMEN ÖNCE (v1.639.0, denetim: önce en başta alınıyordu; "ilerlemiş ama hareket yok" ya da
    // yarım kalan silmede üretim yerinde kalırken çöpte de kopyası duruyordu — geri yükleme aynı kimlikle ikinci kayıt
    // açabilirdi). Buraya kadar hiçbir state değişmedi; `siparis` hâlâ dokunulmamış hâl.
    copaAt("uretim", `Üretim ${siparis.siparisNo}`, siparis, {
      ozet: `${siparis.urunAd || ""}${siparis.renk ? " · " + siparis.renk : ""} — ${(siparis.bedenMiktarlari || []).reduce((s, bm) => s + (bm.miktar || 0), 0)} adet`,
      yanEtkiliMi: true,
    });
    // Stok ve cari hareketleri TEK ADIM, tek zarf (v1.727.0): v2'de tek sunucu işlemi — biri silinip öteki kalamaz.
    const adimlar = [
      { ad: "hammadde ve cari hareketleri", yerelUygula: () => { setStok(nextStok); setCariler(nextCariler); },
        yaz: () => birlikteYaz([
          { anahtar: "stok:items", tablo: "urunler", kayitlar: nextStok },
          { anahtar: "cari:data", tablo: "cariler", kayitlar: nextCariler },
        ]) },
    ];
    // Sunucu planı geri aldıysa sipariş, rezervasyon ve üretim ZATEN yazıldı: yalnız ekrana / tabana işlenir (adım değil).
    if (planSonucu) planGeriAlUygula(planSonucu);
    if (!planSonucu && (etkilendiMi || rezEtkilendi)) {
      adimlar.push({ ad: "bağlı satış siparişi", yerelUygula: () => setSiparisler(nextSiparislerRez),
        yaz: () => tabloYaz("siparis:data", "siparisler", nextSiparislerRez) });
    }
    // REZERVASYON DEFTERİ DE TEMİZLENİYOR (kullanıcı, 20 Eylül: "üretim ihtiyacı her renk için
    // 0.30 adet gerçekte doğru; talep 1.96 diyor, ihtiyaç 2.56 diyor — eski kayıtlardan mı
    // çekiyor?").
    //
    // KÖK NEDEN BUYDU: üretim planlandığında hammadde için stok rezervasyonu yazılıyor
    // (`stokrez:data`, `uretimNo` alanıyla). Üretim SİLİNDİĞİNDE bu defterden hiçbir şey
    // silinmiyordu. Rezervasyon "açık talep" sayıldığı için Depo ekranında talep ve ihtiyaç
    // olduğundan yüksek çıkıyordu — silinmiş üretimlerin talebi defterde birikiyordu.
    // (Aynı sınıf hata `karsilanan` sayacında da vardı, v1.367.0'da türetmeye geçilerek kapandı.)
    if (!planSonucu && rezervasyonAzaldi) {
      adimlar.push({ ad: "stok rezervasyonları", yerelUygula: () => setStokRezervasyonlari(kalanRezervasyonlar),
        yaz: () => tabloYaz("stokrez:data", "stok_rezervasyonlari", kalanRezervasyonlar) });
    }
    if (!planSonucu) {
      adimlar.push({ ad: "üretim kaydı", yerelUygula: () => setUretim(nextUretimListesi),
        yaz: () => tabloYaz("uretim:siparisler", "uretim", nextUretimListesi) });
    }

    const sonuc = await adimlariYurut(adimlar);
    // FİŞ DEFTERİNDE İPTAL (v1.711.1 — kullanıcı: silinen 10032 üretiminin fişi denetimde "Fiş defterinde var, stokta
    // yok" diye 29 satır çıkardı). Teslim geri alma (`fisDefterindeIptal`) defteri işaretliyordu, üretim SİLME hiç
    // işaretlemiyordu: hareketler gidiyor, defterdeki fiş "geçerli" kalıyordu. Üretim kimliği taşıyan her defter kaydı
    // + eski kayıtlar için fiş ailesi (taban, -İşçilik, -Giriş, -İade, -EkMalzeme) iptal edilir.
    if (sonuc.ok && fisDefteriniDonustur) {
      const aile = new Set();
      fisNolar.forEach((f) => ["", "-İşçilik", "-Giriş", "-İade", "-EkMalzeme"].forEach((e) => aile.add(f + e)));
      if (mamulFisNo) aile.add(mamulFisNo);
      const iptalZamani = new Date().toISOString();
      fisDefteriniDonustur((defter) => {
        let degisti = false;
        const sonra = (defter || []).map((f) => {
          if (!f || f.iptal) return f;
          const ait = f.uretimId ? f.uretimId === uretimId
            : (typeof f.fisNo === "string" && (aile.has(f.fisNo) || f.fisNo.startsWith(`${siparis.siparisNo}-`)));
          if (!ait) return f;
          degisti = true;
          return { ...f, iptal: true, iptalZamani };
        });
        return degisti ? sonra : defter;
      });
    }
    // Başarı da başarısızlık da yazılır. Yarım kalan işlem, tamamlanandan DAHA çok iz gerektirir.
    // SUNUCU PLANI GERİ ALDIYSA (planSonucu) üretim, kalem bağı ve rezervasyonlar ZATEN silindi; yarım kalan yalnız hammadde / cari adımıdır.
    // "Üretim SİLİNMEDİ" demek yanlış olurdu (bağımsız inceleme 8): kullanıcı silinmiş üretimi aramaya ya da yeniden silmeye kalkardı.
    gunlukYaz(
      sonuc.ok ? `Üretim silindi: ${siparis.siparisNo}`
        : planSonucu ? `Üretim sunucuda silindi, hammadde/cari adımı YARIM KALDI: ${siparis.siparisNo}` : `Üretim silme YARIM KALDI: ${siparis.siparisNo}`,
      "uretim",
      { siparisNo: siparis.siparisNo, urun: siparis.urunAd || "", stokHareketi: silinenStokSayisi,
        cariHareketi: silinenCariSayisi, kalanAdim: sonuc.ok ? null : sonuc.kalan, hata: sonuc.ok ? null : sonuc.hata }
    );
    if (!sonuc.ok) {
      // YARIM KALDI. Kullanıcıya ne olduğunu ve ne yapması gerektiğini SÖYLÜYORUZ.
      // Üretim kaydı hâlâ duruyor (en sona bırakıldığı için); silme yeniden denenebilir.
      if (planSonucu) {
        showToast(
          `⚠ Üretim ${siparis.siparisNo} sunucuda SİLİNDİ (emir, kalem bağı, rezervasyon); "${sonuc.kalan}" adımı kaydedilemedi (${sonuc.hata}). `
          + "Bekleyen kayıt olarak duruyor, bağlantı gelince gönderilir; Kayıt Durumu'ndan izleyin."
        );
        return { ok: false };
      }
      showToast(
        `⚠ Silme YARIM KALDI — "${sonuc.kalan}" adımı kaydedilemedi (${sonuc.hata}). ` +
        `Tamamlanan: ${sonuc.yapilan.length ? sonuc.yapilan.join(", ") : "hiçbiri"}. ` +
        `Üretim kaydı SİLİNMEDİ, duruyor. Sayfayı yenileyip tekrar deneyin.`
      );
      return { ok: false };
    }
    // Sayılar açıkça yazılıyor: kullanıcı beklediğiyle uyuşup uyuşmadığını kendisi görsün.
    showToast(
      `Üretim siparişi silindi — ${silinenStokSayisi} stok hareketi, ${silinenCariSayisi} cari hareketi de birlikte temizlendi`
      + (etkilendiMi ? " · bağlı satış kalemi yeniden planlanabilir" : "")
    );
    return { ok: true };
  }

  // Etkisiz üretim: temizlenecek hareket yok, yine de sonuç DOĞRULANIR.
  // bayat-muaf: ayrı dal — tek bekleme aşağıdaki sunucu kararı (v1.744.8); listeler (kalanUretim, nextSiparisler) ondan ÖNCE kurulur.
  const kalanUretim = uretim.filter((o) => o.id !== uretimId);
  // Bu ekranda hareketi yok — ama başka bir cihaz az önce teslim yazmış olabilir. Fiş defteri kuruluyken sunucu tek işlemde
  // karar verir (boş satır listesiyle: görünmeyen geçerli hareket varsa KR010, hiçbir şey değişmez). İşlem kurulu değilse bugünkü yol.
  if (planGeriAlSunucuda) {
    let planSonucuSade;
    try {
      planSonucuSade = await planGeriAlGonder(nextSiparisler, [], []);
    } catch (e) {
      showToast(`⚠ ${d1KokenPlani ? planGeriAlHataMetni(e) : planKaydiHataMetni(e, "Üretim silme")}`);
      gunlukYaz(`Üretim silme (plan geri alma) reddedildi (${siparis.siparisNo})`, "uretim", { uretimId, hata: String((e && e.message) || e).slice(0, 220) });
      return { ok: false };
    }
    planGeriAlUygula(planSonucuSade);
    showToast(d1KokenPlani ? `Plan geri alındı — ${siparis.siparisNo} silindi; sipariş kalemi yeniden planlanabilir (bölünmüş kalemler ayrı kalır).`
      : "Üretim siparişi silindi" + (etkilendiMi ? " — bağlı satış kalemi yeniden planlanabilir" : ""));
    return { ok: true };
  }
  if (fisKesYolu()) {
    try {
      await uretimSilGonder({ id: uretimId, sebep: `Üretim ${siparis.siparisNo} silindi`, stokIdler: [], cariIdler: [] });
    } catch (e) {
      if (!uretimSilSunucuYok(e)) {
        showToast(`⚠ Üretim SİLİNMEDİ — ${String((e && e.message) || e).slice(0, 220)}. Hiçbir kayıt değişmedi.`);
        gunlukYaz(`Üretim silme reddedildi (${siparis.siparisNo})`, "uretim", { uretimId, hata: String((e && e.message) || e).slice(0, 220) });
        return { ok: false };
      }
    }
  }
  const sadeAdimlar = [];
  if (etkilendiMi) {
    sadeAdimlar.push({ ad: "bağlı satış siparişi", yerelUygula: () => setSiparisler(nextSiparisler),
      yaz: () => tabloYaz("siparis:data", "siparisler", nextSiparisler) });
  }
  sadeAdimlar.push({ ad: "üretim kaydı", yerelUygula: () => setUretim(kalanUretim),
    yaz: () => tabloYaz("uretim:siparisler", "uretim", kalanUretim) });

  const sadeSonuc = await adimlariYurut(sadeAdimlar);
  if (!sadeSonuc.ok) {
    showToast(
      `⚠ Silme YARIM KALDI — "${sadeSonuc.kalan}" adımı kaydedilemedi (${sadeSonuc.hata}). ` +
      `Sayfayı yenileyip tekrar deneyin.`
    );
    return { ok: false };
  }
  showToast("Üretim siparişi silindi" + (etkilendiMi ? " — bağlı satış kalemi yeniden planlanabilir" : ""));
  return { ok: true };
}, [uretim, siparisler, stok, cariler, showToast, adimlariYurut, stokRezervasyonlari, copaAt, fisDefteriniDonustur]);

  return uretimSil;
}
