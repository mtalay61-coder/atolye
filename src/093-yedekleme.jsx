// YEDEĞİN SİLECEKLERİ (v1.712.0, saf; birim testi `birim-toplu-silme-kilidi`). Bugünkü hâlde olup yedekte olmayan
// ana kayıtlar (kimlikle) ve alt kayıt toplamları (hareket, varyant, kalem, atama) tablo tablo sayılır. Toplu silme
// kilidini (040 `topluSilmeEngeliMi`) aşacak satırlar `kilitliSatirlar`a düşer — geri yükleme onlar için açık onay ister.
function yedekSilinecekleri(mevcut, yedek) {
  const satirlar = [];
  const kilitliSatirlar = [];
  const say = (ad, eski, yeni) => {
    const yeniIdler = new Set((yeni || []).map((k) => k && k.id));
    const silinen = (eski || []).filter((k) => k && !yeniIdler.has(k.id)).length;
    if (silinen > 0) {
      const satir = `${ad}: ${silinen} kayıt silinecek (bugün ${(eski || []).length}, yedekte ${(yeni || []).length})`;
      satirlar.push(satir);
      if (topluSilmeEngeliMi(silinen, (eski || []).length)) kilitliSatirlar.push(satir);
    }
  };
  const altSay = (ad, eski, yeni, cikar) => {
    const eskiN = (eski || []).reduce((t, k) => t + cikar(k).length, 0);
    const yeniN = (yeni || []).reduce((t, k) => t + cikar(k).length, 0);
    if (eskiN > yeniN) {
      const satir = `${ad}: bugün ${eskiN}, yedekte ${yeniN} (${eskiN - yeniN} eksik)`;
      satirlar.push(satir);
      if (topluSilmeEngeliMi(eskiN - yeniN, eskiN)) kilitliSatirlar.push(satir);
    }
  };
  say("Ürün", mevcut.stok, yedek.stok);
  altSay("Stok hareketi", mevcut.stok, yedek.stok, (u) => (u && u.hareketler) || []);
  altSay("Ürün varyantı", mevcut.stok, yedek.stok, (u) => (u && u.variants) || []);
  say("Sipariş", mevcut.siparisler, yedek.siparisler);
  altSay("Sipariş kalemi", mevcut.siparisler, yedek.siparisler, (s) => (s && s.kalemler) || []);
  say("Üretim", mevcut.uretim, yedek.uretim);
  altSay("İş ataması", mevcut.uretim, yedek.uretim, (u) => ((u && u.prosesIlerleme) || []).flatMap((p) => (p && p.atamalar) || []));
  say("Cari", mevcut.cariler, yedek.cariler);
  altSay("Cari hareketi", mevcut.cariler, yedek.cariler, (c) => (c && c.hareketler) || []);
  if (Array.isArray(yedek.stokRezervasyonlari)) say("Rezervasyon", mevcut.stokRezervasyonlari, yedek.stokRezervasyonlari);
  if (Array.isArray(yedek.onaylar)) say("Onay", mevcut.onaylar, yedek.onaylar);
  return { satirlar, kilitliSatirlar };
}

// ================= YEDEKLEME VE GERİ YÜKLEME =================
//
// 19 Eylül (2. madde, 2. tur): `100-app.jsx`ten çıkarılan ikinci büyük parça (~258 satır).
// Otomatik yedek, yedeği uygulama, JSON dosyasından ve tarihten geri yükleme, JSON/Excel dışa
// aktarma.
//
// NEDEN KANCA (hook), saf fonksiyon değil: bu işler BÜTÜN veriyi okuyup BÜTÜN state'i yeniden
// yazıyor — yedek geri yüklemek uygulamanın her tablosuna dokunmak demek. Saf fonksiyona
// çevirmek için on bir state'i ve on bir setter'ı parametre olarak taşımak gerekirdi; kanca
// onları tek nesnede topluyor ve App'te tek satır bırakıyor.
//
// KURAL KORUNDU: geri yükleme her tabloyu tek tek yazıyor ve her birinin sonucunu bekliyor —
// yarım kalan bir geri yükleme, yedeği olmayan bir veriden kötüdür.
// Kaç günde bir otomatik yedek alınacağı. Sabit: kullanıcıya sorulacak bir ayar değil, güvenlik
// ağının sıklığı — çok sık yedek depoyu şişirir, çok seyrek yedeği işe yaramaz hale getirir.
const YEDEK_GUN_SAYISI = 3;

function useYedekleme(d) {
  // Açılışta bir kez denensin: yükleme bitmeden yedek almak yarım veriyi yedeklemek olurdu.
  const yedekDenendi = useRef("");
  const {
    loading,
    stok, cariler, siparisler, uretim, muhasebe, tanimlar, gorevler, mesajlar, koliler, faturalar,
    cekGorselleri, showToast,
    setStok, setCariler, setSiparisler, setUretim, setMuhasebe, setTanimlar, setGorevler,
    setMesajlar, setKoliler, setFaturalar, setCekGorselleri, setSonYedekTarihi,
    // EKSİK TABLOLAR YEDEKTE (v1.639.0, denetim): rezervasyonlar, onaylar, fiş defteri ve modeller yedekte yoktu; geri
    // yükleme stok/siparişi eski hâle çekerken bunlar olduğu gibi kalıyor, rezervasyon olmayan siparişi gösteriyordu.
    stokRezervasyonlari, onaylar, fisDefteri, modeller,
    setStokRezervasyonlari, setOnaylar, setFisDefteri, setModeller,
    teklifler, setTeklifler,   // v1.715.0
    // GÜNLÜK YEDEĞİN SAHİBİ (1.744.927, 049 `gunlukYedekSahipligiUygula`): giriş ekranındayken `null` → yedek alınmaz (sahibi olmayan
    // bellek yedeklenmez); girişsiz çalışan firmada "girissiz"; aksi hâlde oturumdaki uygulama kullanıcısının kimliği.
    yedekKullanici,
  } = d;

const otomatikYedekAl = useCallback(async (sessiz) => {
  // Kilitliyken yedek ALINMAZ: elimizdeki veri eksik olabilir (bkz. VERI_KILIDI). Eksik veriyi
  // "yedek" adıyla kaydetmek, sağlam bir yedeği eksik olanla değiştirme riski taşır.
  if (VERI_KILIDI.aktif) return false;
  if (stok.length === 0 && cariler.length === 0 && siparisler.length === 0) return false;
  // Giriş ekranında yedek yok (1.744.927): bellekte bir önceki kullanıcının ya da açılışın verisi olabilir; sahibi belli değil.
  if (!yedekKullanici) return false;
  const bugun = bugunYerel();

  // GÖRSELLER YEDEĞE ALINMAZ. Ürün görselleri base64 olarak kayıtların içinde duruyor ve verinin
  // büyük kısmını onlar oluşturuyor. Hepsini tek bir yedek anahtarına koymak 5 MB sınırını aşar;
  // yedek her gün sessizce başarısız olur ve üstelik boşuna yazma trafiği üretir.
  // Görsel kaybı kabul edilebilir bir ödünç: yedeğin işi sayısal veriyi (stok, bakiye, sipariş)
  // kurtarmaktır. Görseller yeniden yüklenebilir, bir siparişin miktarı yüklenemez.
  const gorselsizStok = stok.map((p) => {
    const { kapakResmi, renkResimleri, ...kalan } = p;
    return kalan;
  });
  const yedek = {
    olusturulmaTarihi: new Date().toISOString(),
    surum: 2,
    gorsellerHaric: true,
    stok: gorselsizStok, siparisler, uretim, cariler, tanimlar, muhasebe, koliler, gorevler, mesajlar,
    // Faturalar (v1.500.0): gönderilmiş faturanın yasal kopyası entegratörde; burada taslaklar ve durum.
    faturalar: faturalar || [],
    stokRezervasyonlari: stokRezervasyonlari || [], onaylar: onaylar || [], fisDefteri: fisDefteri || null, modeller: modeller || [],
    teklifler: teklifler || [],
  };

  const yedekMetni = JSON.stringify(yedek);
  if (veriBoyutu(yedekMetni) > DEPO_UYARI_ESIGI) {
    if (!sessiz) showToast(`Yedek alınamadı — veri ${boyutMetni(veriBoyutu(yedekMetni))}, tek kayıt sınırına çok yakın`);
    return false;
  }

  // SAHİPLİK ÖNCE (1.744.927, kullanıcı kararı 16 Aralık): etiket başka kullanıcı / firma ya da daha geniş görme gösteriyorsa ESKİ
  // günlük yedeklerin hepsi silinir, sonra bu kullanıcının bellekteki (okuyabildiği) veriden yenisi yazılır. Anlık görüntü (yukarıda)
  // beklemeden ÖNCE alındı. Temizlik başarısızsa yedek YAZILMAZ — eski kullanıcının yedekleri yeni etiketle örtülmesin.
  try { await gunlukYedekSahipligiUygula(gunlukYedekSahibiHesapla(tanimlar, yedekKullanici)); }
  catch (e) { if (!sessiz) showToast("Yedek alınamadı — eski yedekler temizlenemedi"); return false; }
  try {
    await guvenliYaz(`yedek:${bugun}`, yedekMetni, true);

    // Eski yedekleri temizle — sınırsız birikirse depolama dolar. Anahtar adı tarih içerdiği için
    // sıralama alfabetik olarak da doğru çalışır.
    try {
      const liste = await window.storage.list("yedek:", true);
      const anahtarlar = (liste && liste.keys ? liste.keys : []).filter((k) => k.startsWith("yedek:")).sort();
      const silinecekler = anahtarlar.slice(0, Math.max(0, anahtarlar.length - YEDEK_GUN_SAYISI));
      for (const k of silinecekler) {
        try { await window.storage.delete(k, true); } catch (e) { /* yoksay */ }
      }
    } catch (e) { /* liste alınamadıysa temizlik atlanır, yedek yine de alındı */ }

    setSonYedekTarihi(bugun);
    if (!sessiz) showToast(`Yedek alındı — ${bugun}`);
    return true;
  } catch (e) {
    if (!sessiz) showToast("Yedek alınamadı");
    return false;
  }
}, [stok, siparisler, uretim, cariler, tanimlar, muhasebe, koliler, gorevler, mesajlar, faturalar, showToast, stokRezervasyonlari, onaylar, fisDefteri, modeller, teklifler, yedekKullanici]);

// Günde BİR kez, veriler yüklendikten sonra. Ref ile korunuyor: her render'da tekrar denemek
// gereksiz yazma trafiği üretirdi.
// SAHİP DEĞİŞİNCE YENİDEN (1.744.927): ref artık tek bir "denendi" değil, en son denenen SAHİP anahtarı (kullanıcı | görme). Aynı
// sekmede başka kullanıcı girer ya da görme yetkisi değişirse sahiplik yeniden uygulanır: eski yedekler silinir, bugünün yedeği bu
// kullanıcının verisinden yeniden alınır (bugünkü anahtar o an silinmiş olduğundan aşağıdaki "zaten var" denetimi takılmaz).
const yedekSahipAnahtari = yedekKullanici ? `${yedekKullanici}|${tanimlar ? maliGormeOzeti(tanimlar) : "?"}` : "";
useEffect(() => {
  if (loading || !yedekSahipAnahtari || yedekDenendi.current === yedekSahipAnahtari || VERI_KILIDI.aktif) return;
  yedekDenendi.current = yedekSahipAnahtari;
  (async () => {
    const bugun = bugunYerel();
    // Önce sahiplik: bugünkü yedek başka kullanıcınınsa "zaten var" sayılmasın.
    try { await gunlukYedekSahipligiUygula(gunlukYedekSahibiHesapla(tanimlar, yedekKullanici)); } catch (e) { return; }
    try {
      const liste = await window.storage.list("yedek:", true);
      const anahtarlar = (liste && liste.keys ? liste.keys : []).filter((k) => k.startsWith("yedek:")).sort();
      if (anahtarlar.length > 0) setSonYedekTarihi(anahtarlar[anahtarlar.length - 1].slice(6));
      if (anahtarlar.includes(`yedek:${bugun}`)) return; // bugünün yedeği zaten var
    } catch (e) { /* liste alınamadı — yine de yedek almayı dene */ }
    otomatikYedekAl(true);
  })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [loading, yedekSahipAnahtari]);

// Bir yedeği geri yükler. Mevcut veriyi TAMAMEN değiştirir — bu yüzden çağıran taraf açık onay
// almalıdır (Tanımlar ekranındaki panel iki aşamalı onay uygular).
// YEDEĞİ UYGULA — bulut yedeği ve JSON dosyası AYNI yoldan (kullanıcı, 13 Eylül: "veriler
// gittiğinde JSON ile geri gelir mi?"). Eskiden JSON dosyası yalnız indiriliyordu, dosyadan geri
// yükleme YOKTU; yedekte muhasebe (kasa/banka/ÇEK) ve koliler de yoktu.
const yedegiUygula = useCallback(async (y, kaynakAd) => {
  if (!y || !Array.isArray(y.stok)) { showToast("Yedek okunamadı veya bozuk"); return false; }
  // MALİ GİZLİLİK KAPISI (7-0a tamamlama, 036 `tamTabloYoluEngeli`): yedek tabloları BÜTÜNÜYLE değiştirir. Gizlilik etkinken (bu oturumda
  // sunucu gizli alan bildirdi) ya da yedek gizli işaret taşıyorsa (maskeli oturumdan alınmış) kapalı — hiçbir şey değişmez.
  { const engel = tamTabloYoluEngeli("yedek", y, stok, cariler, uretim, tanimlar);
    if (engel) { showToast(engel.message); gunlukYaz(`Yedek geri yükleme reddedildi (KR165, mali gizlilik): ${kaynakAd}`, "guvenlik", {}); return false; } }
  // F5 ilk koruma: tablo tablo geri yükleme fiş ve hareketlerini aynı işlemde geri alamıyor.
  // Kurallar kapalı olsa veya bağlantı düşse de kurulu fiş defteri korunmalı; fisKesYolu()
  // bağlantıya/modül bayraklarına bağlı olduğundan burada güvenli bir engel ölçütü değildir.
  // Ayar okunamadığında eski sistem varsayarak yerel durumu değiştirmek de veri kaybettirir.
  if (_fisDefteriKurulu || (supabaseAcikMi() && v2AyarBilinmiyorMu())) {
    showToast(_fisDefteriKurulu
      ? "Fiş defteri kullanılan sistemde tam yedek geri yükleme kapalı. Mevcut kayıtlar değiştirilmedi; yedeği inceleme için saklayın."
      : "Sunucu ayarları doğrulanamadığı için geri yükleme durduruldu. Bağlantıyı yenileyip yeniden deneyin.");
    return false;
  }
  // SİLİNECEKLER ÖNCE GÖSTERİLİR (v1.712.0, toplu silme kilidi — 040 `topluSilmeEngeliMi`). Eski bir yedek, bugünkü
  // üretimleri / hareketleri "yedekte yok" diye buluttan siler; bu, uygulamadaki en kolay veri kaybı yolu. Kayıt
  // sayıları kullanıcıya yazılır; kilidi aşacak ölçüde silme varsa ayrıca onay istenir ve yazmalar ancak o onayla
  // kilit açık gider. Onay yoksa hiçbir şey değişmez.
  const silinecekOzeti = yedekSilinecekleri({ stok, siparisler, uretim, cariler, stokRezervasyonlari: stokRezervasyonlari || [], onaylar: onaylar || [] }, y);
  if (silinecekOzeti.kilitliSatirlar.length > 0) {
    const onay = typeof window !== "undefined" && typeof window.confirm === "function"
      ? window.confirm(`DİKKAT — bu yedek bugünkü veriden ŞUNLARI SİLECEK:\n\n${silinecekOzeti.satirlar.join("\n")}\n\nYedek eski olabilir. Devam edilsin mi?`)
      : false;
    if (!onay) { showToast("Geri yükleme iptal edildi — hiçbir şey değişmedi"); return false; }
    gunlukYaz(`Yedek geri yükleme onayı: toplu silme kabul edildi (${kaynakAd})`, "guvenlik", { satirlar: silinecekOzeti.satirlar });
  }
  const yazmaSecenegi = silinecekOzeti.kilitliSatirlar.length > 0 ? { topluSilmeIzni: true } : undefined;
  // Geri yüklemeden ÖNCE mevcut hâlin yedeği alınır: yanlış bir yedeğe dönmek, dönüşü olmayan
  // bir hata olmasın. Ayrı bir anahtara yazılır ki günlük yedeğin üzerine binmesin.
  await guvenliYaz("yedek:geri-yukleme-oncesi", JSON.stringify({
    olusturulmaTarihi: new Date().toISOString(), surum: 3,
    stok, siparisler, uretim, cariler, tanimlar, muhasebe, koliler, faturalar: faturalar || [],
  }), true);

  // Yedek görselsiz alındıysa, geri yüklerken MEVCUT görselleri koruyoruz — aksi halde yedeğe
  // dönmek, sayısal veriyi kurtarırken tüm ürün fotoğraflarını silerdi.
  const yedekStok = (y.stok || []).map((yp) => {
    if (!y.gorsellerHaric) return yp;
    const mevcut = stok.find((sp) => sp.id === yp.id);
    if (!mevcut) return yp;
    return { ...yp, kapakResmi: mevcut.kapakResmi || "", renkResimleri: mevcut.renkResimleri || {} };
  });

  setStok(yedekStok);
  setSiparisler(y.siparisler || []);
  setUretim(y.uretim || []);
  setCariler(y.cariler || []);
  if (y.tanimlar) setTanimlar(y.tanimlar);
  if (y.muhasebe) setMuhasebe(y.muhasebe);
  if (Array.isArray(y.koliler)) setKoliler(y.koliler);
  if (Array.isArray(y.gorevler)) setGorevler(y.gorevler);
  if (Array.isArray(y.mesajlar)) setMesajlar(y.mesajlar);
  if (Array.isArray(y.faturalar) && setFaturalar) setFaturalar(y.faturalar);
  if (Array.isArray(y.teklifler) && setTeklifler) setTeklifler(y.teklifler);
  if (Array.isArray(y.stokRezervasyonlari) && setStokRezervasyonlari) setStokRezervasyonlari(y.stokRezervasyonlari);
  if (Array.isArray(y.onaylar) && setOnaylar) setOnaylar(y.onaylar);
  if (y.fisDefteri && setFisDefteri) setFisDefteri(y.fisDefteri);
  if (Array.isArray(y.modeller) && setModeller) setModeller(y.modeller);

  // Geri yükleme TOPLU yazar: yedekteki hâl bütünüyle geçerli olmalı, kayıt kayıt fark almak
  // burada anlamsız. Katmanın "son bilinen hâl" belleği de yenilenir.
  await tabloYaz("stok:items", "urunler", yedekStok, undefined, yazmaSecenegi);
  await tabloYaz("siparis:data", "siparisler", y.siparisler || [], undefined, yazmaSecenegi);
  await tabloYaz("uretim:siparisler", "uretim", y.uretim || [], undefined, yazmaSecenegi);
  await tabloYaz("cari:data", "cariler", y.cariler || [], undefined, yazmaSecenegi);
  if (y.tanimlar) await tekilYaz("tanimlar:data", "tanimlar", y.tanimlar, { birlestirme: false });   // yedek bütünüyle döner
  // Kasa & Banka v2 (v1.729.0): yedeğin hâli bütünüyle döner — yedekten sonra girilen hareketler iptal olur (iz kalır);
  // toplu iptal kilidi (038) bu yazma için açık, eski sürümde belge zaten bütünüyle yazılıyordu.
  if (y.muhasebe) await tekilYaz("muhasebe:data", "muhasebe", y.muhasebe, { topluSilmeIzni: true });
  // Liste v2 (v1.730.0): yedeğin hâli bütünüyle döner — toplu iptal kilidi (038) bu yazmalar için açık (bkz. muhasebe).
  const listeIzni = { topluSilmeIzni: true };
  if (Array.isArray(y.koliler)) await tekilYaz("koli:data", "koliler", y.koliler, listeIzni);
  if (Array.isArray(y.gorevler)) await tekilYaz("gorev:data", "gorevler", y.gorevler, listeIzni);
  if (Array.isArray(y.mesajlar)) await tekilYaz("mesaj:data", "mesajlar", y.mesajlar, listeIzni);
  if (Array.isArray(y.faturalar)) await tekilYaz("fatura:data", "faturalar", y.faturalar, listeIzni);
  if (Array.isArray(y.teklifler)) await tekilYaz("teklif:data", "teklifler", y.teklifler, listeIzni);
  if (Array.isArray(y.stokRezervasyonlari)) await tabloYaz("stokrez:data", "stok_rezervasyonlari", y.stokRezervasyonlari, undefined, yazmaSecenegi);
  if (Array.isArray(y.onaylar)) await tabloYaz("onaylar:data", "onaylar", y.onaylar, undefined, yazmaSecenegi);
  if (y.fisDefteri) await tekilYaz(FIS_DEFTERI_ANAHTAR, "fis_defteri", y.fisDefteri, listeIzni);
  if (Array.isArray(y.modeller)) await tekilYaz("model:data", "modeller", y.modeller, listeIzni);
  // Çek görselleri (varsa): toplu tablo yazımı + yerel kopya (cekGorselKaydet'in yaptığı iş,
  // burada toplu — o fonksiyon daha aşağıda tanımlı, bağımlılığa alınamaz).
  if (Array.isArray(y.cekGorselleri)) {
    const temizler = y.cekGorselleri.filter((g) => g && g.id).map((g) => ({ id: g.id, on: g.on || "", arka: g.arka || "" }));
    setCekGorselleri(temizler);
    try { await tabloYaz("cekgorsel:data", "cek_gorselleri", temizler, []); } catch (e) { console.error("Çek görselleri geri yüklenemedi:", e); }
    temizler.forEach((g) => cekGorselYaz(g.id, { on: g.on, arka: g.arka }).catch(() => {}));
  }
  showToast(`${kaynakAd} geri yüklendi — geri yükleme öncesi hâl de ayrıca saklandı`);
  return true;
}, [stok, siparisler, uretim, cariler, tanimlar, muhasebe, koliler, gorevler, mesajlar, faturalar, stokRezervasyonlari, onaylar, fisDefteri, modeller, showToast, teklifler, setTeklifler]);

// JSON DOSYASINDAN geri yükleme: Tanımlar > Veri Yedekleme > "JSON Yedeğinden Geri Yükle".
const jsonDosyasindanGeriYukle = useCallback(async (dosya) => {
  let y;
  try { y = JSON.parse(await dosya.text()); } catch (e) { showToast("Dosya JSON olarak okunamadı"); return false; }
  if (!y || !Array.isArray(y.stok)) { showToast("Bu bir Atölye ERP yedeği değil (stok listesi yok)"); return false; }
  const ozet = `${(y.stok || []).length} ürün · ${(y.cariler || []).length} cari · ${(y.siparisler || []).length} sipariş · ${(y.uretim || []).length} üretim` +
    `${y.muhasebe ? " · muhasebe" : " · MUHASEBE YOK"}${Array.isArray(y.koliler) ? " · koliler" : ""}` +
    `${y.olusturulmaTarihi ? ` · ${String(y.olusturulmaTarihi).slice(0, 10)}` : ""}`;
  if (!window.confirm(`Yedek: ${ozet}\n\nMEVCUT VERİLERİN TAMAMI bu yedekle DEĞİŞTİRİLECEK (bulut dahil). Geri yükleme öncesi hâl ayrıca saklanır.\n\nDevam edilsin mi?`)) return false;
  try { return await yedegiUygula(y, `JSON yedeği (${dosya.name})`); }
  catch (e) { showToast(`Geri yükleme başarısız: ${e && e.message}`); return false; }
}, [yedegiUygula, showToast]);

const yedektenGeriYukle = useCallback(async (tarih) => {
  try {
    const r = await window.storage.get(`yedek:${tarih}`, true);
    const y = JSON.parse(r.value);
    if (!y || !Array.isArray(y.stok)) { showToast("Yedek okunamadı veya bozuk"); return; }
    await yedegiUygula(y, `${tarih} tarihli yedek`);
    return;
    // Geri yüklemeden ÖNCE mevcut hâlin yedeği alınır: yanlış bir yedeğe dönmek, dönüşü olmayan
    // bir hata olmasın. Ayrı bir anahtara yazılır ki günlük yedeğin üzerine binmesin.
    await guvenliYaz("yedek:geri-yukleme-oncesi", JSON.stringify({
      olusturulmaTarihi: new Date().toISOString(), surum: 1,
      stok, siparisler, uretim, cariler, tanimlar, muhasebe,
    }), true);

    // Yedek görselsiz alındıysa, geri yüklerken MEVCUT görselleri koruyoruz — aksi halde yedeğe
    // dönmek, sayısal veriyi kurtarırken tüm ürün fotoğraflarını silerdi.
    const yedekStok = (y.stok || []).map((yp) => {
      if (!y.gorsellerHaric) return yp;
      const mevcut = stok.find((sp) => sp.id === yp.id);
      if (!mevcut) return yp;
      return { ...yp, kapakResmi: mevcut.kapakResmi || "", renkResimleri: mevcut.renkResimleri || {} };
    });

    setStok(yedekStok);
    setSiparisler(y.siparisler || []);
    setUretim(y.uretim || []);
    setCariler(y.cariler || []);
    if (y.tanimlar) setTanimlar(y.tanimlar);
    if (y.muhasebe) setMuhasebe(y.muhasebe);

    // Geri yükleme TOPLU yazar: yedekteki hâl bütünüyle geçerli olmalı, kayıt kayıt fark almak
    // burada anlamsız. Ama katmanın "son bilinen hâl" belleği de yenilenmeli — yenilenmezse
    // sonraki kayıtta fark yanlış hesaplanır ve geri yüklenen satırlar "silinmiş" görünür.
    await tabloYaz("stok:items", "urunler", yedekStok);
    await tabloYaz("siparis:data", "siparisler", y.siparisler || []);
    await tabloYaz("uretim:siparisler", "uretim", y.uretim || []);
    await tabloYaz("cari:data", "cariler", y.cariler || []);
    if (y.tanimlar) await tekilYaz("tanimlar:data", "tanimlar", y.tanimlar, { birlestirme: false });   // yedek bütünüyle döner
    if (y.muhasebe) await tekilYaz("muhasebe:data", "muhasebe", y.muhasebe, { topluSilmeIzni: true });   // bkz. yukarı (v1.729.0)

    showToast(`${tarih} tarihli yedek geri yüklendi — geri yükleme öncesi hâl de ayrıca saklandı`);
  } catch (e) {
    showToast("Yedek geri yüklenemedi");
  }
}, [yedegiUygula, showToast]);

const verileriJsonYedekle = useCallback(() => {
  if (stok.length === 0 && cariler.length === 0 && siparisler.length === 0) {
    showToast("⚠ Veriler henüz tam yüklenmemiş olabilir — bir kaç saniye bekleyip tekrar deneyin");
    return;
  }
  // TAM YEDEK (13 Eylül): muhasebe (kasa/banka/ÇEK), koliler ve çek görselleri de içinde. Ürün
  // görselleri dahil (dosya büyük olabilir; bulut yedeğinin aksine burada sınır yok). Sürüm 3.
  const yedek = {
    olusturulmaTarihi: new Date().toISOString(),
    surum: 3, gorsellerHaric: false, uygulama: `Atölye ERP ${SURUM}`,
    stok, siparisler, uretim, cariler, tanimlar, muhasebe, koliler, cekGorselleri, gorevler, mesajlar,
    faturalar: faturalar || [], stokRezervasyonlari: stokRezervasyonlari || [], onaylar: onaylar || [], fisDefteri: fisDefteri || null, modeller: modeller || [],
    // TEKLİFLER (v1.744.10): elle indirilen JSON'da yoktu (bulut otomatik yedeğinde ve geri yüklemede vardı) — bu dosyadan
    // geri dönülünce teklifler geri gelmiyordu.
    teklifler: teklifler || [],
  };
  const blob = new Blob([JSON.stringify(yedek, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `atolye-yedek-${bugunYerel()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("JSON yedeği indirildi");
}, [stok, siparisler, uretim, cariler, tanimlar, muhasebe, koliler, cekGorselleri, gorevler, mesajlar, faturalar, stokRezervasyonlari, onaylar, fisDefteri, modeller, showToast, teklifler]);

// İnsan gözüyle hızlıca kontrol edilebilecek, okunabilir bir Excel özeti indirir (yedek amaçlı değil,
// gözden geçirme/rapor amaçlıdır — tam geri yükleme için JSON yedeğini kullanın).
const verileriExcelAktar = useCallback(() => {
  if (stok.length === 0 && cariler.length === 0 && siparisler.length === 0) {
    showToast("⚠ Veriler henüz tam yüklenmemiş olabilir — bir kaç saniye bekleyip tekrar deneyin");
    return;
  }
  const wb = XLSX.utils.book_new();

  const stokSatirlari = [];
  stok.forEach((p) => {
    (p.variants || []).forEach((v) => {
      stokSatirlari.push({
        Ürün: p.ad, Kategori: p.kategori, Renk: v.renk, Beden: v.beden, Miktar: v.miktar,
        // Gizli alan (7-0b-1, 036 `maliAlanGizliMi`) "gizli" yazar — boş ya da 0 değil.
        Birim: p.birim, "Alış Fiyatı": maliAlanGizliMi(p, "alisFiyati") ? GIZLI_HUCRE : (p.alisFiyati || ""),
        "Satış Fiyatı": maliAlanGizliMi(p, "satisFiyati") ? GIZLI_HUCRE : (p.satisFiyati || ""),
      });
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stokSatirlari), "Stok");

  const siparisSatirlari = [];
  siparisler.forEach((s) => {
    s.kalemler.forEach((k) => {
      siparisSatirlari.push({
        "Sipariş No": s.siparisNo, Tip: s.tip, Tarih: s.tarih, Durum: s.durum,
        Ürün: k.urunAd, Renk: k.renk, Beden: k.beden, Miktar: k.miktar,
        "Birim Fiyat": k.birimFiyat, Karşılanan: k.karsilanan || 0,
      });
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(siparisSatirlari), "Siparişler");

  const uretimSatirlari = uretim.map((o) => ({
    "Sipariş No": o.siparisNo, Model: o.model, Renk: o.renk, Adet: o.adet,
    Termin: o.termin || "", "Stoğa Eklendi": o.stogaEklendiMi ? "Evet" : "Hayır",
    Aşama: uretimEksikleKapandiMi(o) ? URETIM_EKSIKLE_KAPANDI : ((o.prosesIlerleme || []).find((p) => !p.tamamlandiMi)?.proses || "Tamamlandı"),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(uretimSatirlari), "Üretim");

  const cariSatirlari = cariler.map((c) => {
    // PARA BİRİMİ BAZINDA (v1.537.0 — son denetim): bütün hareketler toplanıyordu (100 ₺ + 50 € = 150) ve tutarı
    // olmayan hareket NaN yapıyordu. Uygulamanın her yerindeki bakiye kuralı (`cariBakiyeleri`) ile aynı sonuç.
    // Genel ve Resmi bakiye ayrı sütunda (v1.543.0); "Bakiye" iki defterin birlikte hâli (Muhasebe bir kez).
    return { Unvan: c.unvan, Tip: c.tip, Telefon: c.telefon || "", Bakiye: bakiyeMetni(cariBakiyeleri(c)),
      "Genel Bakiye": bakiyeMetni(cariBakiyeleri(c, "Genel")), "Resmi Bakiye": bakiyeMetni(cariBakiyeleri(c, "Resmi")) };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cariSatirlari), "Cariler");

  XLSX.writeFile(wb, `atolye-ozet-${bugunYerel()}.xlsx`);
  showToast("Excel özeti indirildi");
}, [stok, siparisler, uretim, cariler, showToast]);


  return {
    otomatikYedekAl, yedegiUygula, jsonDosyasindanGeriYukle, yedektenGeriYukle,
    verileriJsonYedekle, verileriExcelAktar,
  };
}
