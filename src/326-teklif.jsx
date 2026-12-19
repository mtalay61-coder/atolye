// =============================================================================================
// TEKLİF MODÜLÜ (v1.715.0 — kullanıcı, 23 Ekim: "Teklif diye alan ekleyelim, siparişin aynısı ama onaylanınca
// siparişe dönüşecek şekilde")
//
// Teklif, müşteriye verilen fiyat teklifidir: sipariş gibi cari + kalemler (ürün · renk · beden · miktar · fiyat) taşır
// ama SİPARİŞ DEĞİLDİR — stok rezervasyonu yazmaz, planlamaya girmez, cariye borç yazmaz, sevkiyat/depo onu görmez.
// Bu yüzden `siparisler` listesine "Teklif" tipiyle KONMADI: uygulamada 20'den fazla yer `tip !== "Alış"`i "satış
// siparişi" sayıyor (sevkiyat merkezi, teslim, fiş bağı…); teklif oraya sızsaydı bekleyen sevkiyat gibi görünürdü. Teklifler
// kendi tekil tablosunda (`teklifler`, görevler/faturalar kalıbı — bütün liste jsonb) durur; hiçbir eski kod onu okumaz.
//
// Akış: Hazırlanıyor → Gönderildi → (müşteri onayladı) SİPARİŞE DÖNÜŞTÜ ya da Reddedildi. Dönüştürme (100-app
// `teklifiSipariseDonustur`) kalemleri birebir kopyalayıp normal satış siparişi açar (SAT- numarası, "Bekliyor"); o andan
// sonra planlama/rezervasyon/sevkiyat her zamanki yolundan işler. Teklifte `siparisNo` ve siparişte `teklifNo` bağı kalır.
// Geçerlilik tarihi geçmiş açık teklif "Süresi doldu" görünür (türetilir, saklanmaz).
//
// Form sipariş formunun sadeleştirilmiş hâli: ürün (mamul) + renk seçilir, o rengin bedenleri satır satır miktar alır,
// fiyat fiyat kuralından (075 `fiyatBul`: cariye özel → grup → genel) önerilir ve değiştirilebilir. Sipariş formundaki
// asorti, barkod, ambalaj ve kilitli kalem mantığı teklife gerekmiyor; o form 2 600 satır ve siparişe sıkı bağlı,
// teklif kipi eklemek iki ekranı birbirine karıştırırdı.
// =============================================================================================

const TEKLIF_DURUMLARI = ["Hazırlanıyor", "Gönderildi", "Siparişe dönüştü", "Reddedildi"];
const TEKLIF_DURUM_RENK = {
  "Hazırlanıyor": "var(--erp-text-3)", "Gönderildi": "var(--erp-info)", "Siparişe dönüştü": "var(--erp-primary)",
  "Reddedildi": "var(--erp-warn)", "Süresi doldu": "#B8860B",
};
const TEKLIF_VARSAYILAN_GECERLILIK_GUN = 15;

// Sıradaki teklif numarası: kullanılmış en büyük + 1, çöp dahil (060 `sonrakiSiparisNo` ile aynı gerekçe — silinen numara
// geri dönmez). Saf.
function sonrakiTeklifNo(teklifler, cop) {
  const onEk = "TKL-";
  const hepsi = [...(teklifler || []), ...((cop || []).filter((k) => k && k.tur === "teklif" && k.veri).map((k) => k.veri))];
  const enBuyuk = hepsi.reduce((enb, t) => {
    if (!t || typeof t.teklifNo !== "string" || !t.teklifNo.startsWith(onEk)) return enb;
    const n = parseInt(t.teklifNo.slice(onEk.length), 10);
    return Number.isFinite(n) && n > enb ? n : enb;
  }, 1000);
  return onEk + (enBuyuk + 1);
}

// Görünen durum: saklanan durum + geçerlilik. Açık (Hazırlanıyor/Gönderildi) teklifin tarihi geçtiyse "Süresi doldu". Saf.
function teklifDurumu(teklif, bugun) {
  if (!teklif) return "Hazırlanıyor";
  const d = teklif.durum || "Hazırlanıyor";
  if ((d === "Hazırlanıyor" || d === "Gönderildi") && teklif.gecerlilikTarihi && bugun && teklif.gecerlilikTarihi < bugun) return "Süresi doldu";
  return d;
}

// 7b-3 (17 Aralık, M7b3): sunucu 'teklif' bayrağı açıkken tutarı görmeyen kullanıcıya teklifi maskeli verir (kalem fiyatı / KDV / not / kur yok,
// belgede ve kalemde `gizliAlanlar`). Maskeli teklif DEĞİŞTİRİLEMEZ / silinemez / kopyalanamaz (kopya fiyatsız doğardı; sunucu var olan kaydın
// yazımını KR168 ile reddeder) — ama siparişe dönüştürülebilir: dönüşümü sunucu kaynak belgeden kurar (100 `teklifiSipariseDonustur`). Saf.
function teklifMaskeliMi(t) { return !!t && Array.isArray(t.gizliAlanlar) && (t.gizliAlanlar.includes("fiyat") || t.gizliAlanlar.includes("birimFiyat")); }
const TEKLIF_MASKELI_ISLEM_YOK = "Bu teklifin tutarını görme yetkiniz yok; teklif bu yoldan değiştirilemez, silinemez ya da kopyalanamaz. Siparişe dönüştürebilirsiniz.";

// Para birimi başına matrah / KDV / toplam. Saf. Fiyatı gizli kalem NaN taşır (toplam "gizli" yazılır; 0 sayılmaz — kısmi toplam da gösterilmez).
function teklifToplami(teklif) {
  const toplam = {};
  ((teklif && teklif.kalemler) || []).forEach((k) => {
    const pb = k.paraBirimi || "TRY";
    const gizliKalem = (Number(k.miktar) || 0) > 0 && siparisFiyatGizliMi(k);
    const matrah = gizliKalem ? NaN : (Number(k.miktar) || 0) * (Number(k.birimFiyat) || 0);
    const kdv = matrah * ((Number(k.kdvOrani) || 0) / 100);
    const t = toplam[pb] || (toplam[pb] = { matrah: 0, kdv: 0, toplam: 0, adet: 0 });
    t.matrah += matrah; t.kdv += kdv; t.toplam += matrah + kdv; t.adet += Number(k.miktar) || 0;
  });
  Object.values(toplam).forEach((t) => { t.matrah = Math.round(t.matrah * 100) / 100; t.kdv = Math.round(t.kdv * 100) / 100; t.toplam = Math.round(t.toplam * 100) / 100; });
  return toplam;
}

// TEKLİFİ SİPARİŞE ÇEVİR — saf. Sipariş formunun (325 `siparisKaydet`) ürettiği kaydın aynısı: SAT- numarası, "Bekliyor",
// kalemler yeni kimlikle ve `karsilanan: 0`. Teklifin notu ve müşteri kodu geçer; teklif numarası siparişte `teklifNo`.
// Teslim tarihi teklifte yazıldıysa o, yoksa boş (sipariş kartından girilir).
function teklifiSipariseCevir(teklif, { siparisler, cop, simdi, bugun }) {
  // GİZLİ FİYAT SIFIRA DÖNMEZ (E-4 / 7b-2 düzeltmesi, 17 Aralık; 1.744.943). Aşağıdaki `Number(k.birimFiyat) || 0` fiyatı GÖRMEYEN
  // kullanıcının belleğindeki maskeli kalemi (birimFiyat yok + `gizliAlanlar` fiyat) 0 fiyatlı sipariş kalemine çevirirdi: sunucu yeni
  // kalemde fiyatı yazandan alır, gizli fiyat sessizce sıfır olurdu (239 K-11, 238 K-6: sessiz sıfır yok). Bugün teklif kalemi maskelenmiyor
  // (7b-3 açık — 240 §29.1), yani yol tetiklenmiyor; ama 7b-3 maskeyi açtığı gün kendiliğinden yanlış sipariş üretmesin diye kural ŞİMDİ
  // konur: miktarlı kalemlerden birinin fiyatı gizliyse dönüşüm YAPILMAZ, `hata` döner (çağıran bildirir). Fiyatı görmeyen kullanıcı için
  // dönüşümü sunucuya yaptırmak (fiyatı kaynak teklif kaleminden) 7b-3'ün işidir. Fiyatı gerçekten BOŞ kalem bugünkü gibi 0 olur — sipariş
  // formunun fiyatsız kalem kuralı (325) ile aynı; fiyatsız belgenin kesinleşmemesi fatura yazıcısında (Z-8).
  const gizli = ((teklif && teklif.kalemler) || []).filter((k) => (Number(k.miktar) || 0) > 0 && siparisFiyatGizliMi(k));
  if (gizli.length) {
    return { hata: `${gizli.length} kalemin fiyatı sizden gizli — teklif fiyatı görmeyen kullanıcı tarafından siparişe dönüştürülemez (fiyat sıfıra dönerdi); fiyat görme yetkisi olan biri dönüştürmeli`, kalemler: [] };
  }
  // Kalem sipariş formunun ürettiği kalemin TAM kopyası (notlar, ambalaj, KDV, para birimi… — v1.716.0, form birebir aynı):
  // yalnız kimlik yenilenir, karşılanan sıfırlanır, planlama bağı taşınmaz.
  const kalemler = ((teklif && teklif.kalemler) || []).map((k) => ({
    ...k, id: uid("kalem"), miktar: Number(k.miktar) || 0, karsilanan: 0, planlama: undefined,
    birim: k.birim || "çift", birimFiyat: Number(k.birimFiyat) || 0, paraBirimi: k.paraBirimi || "TRY", ambalaj: k.ambalaj || null,
  })).filter((k) => k.miktar > 0);
  return {
    id: uid("sip"),
    siparisNo: sonrakiSiparisNo(siparisler, "SAT-", cop),
    tip: "Satış", cariId: teklif.cariId, tarih: bugun, teslimTarihi: teklif.teslimTarihi || "",
    not: teklif.not || "", musteriKodu: teklif.musteriKodu || "",
    ...(teklif.belgeNo ? { belgeNo: teklif.belgeNo } : {}), ...(teklif.sezon ? { sezon: teklif.sezon } : {}),
    kayitParaBirimi: teklif.kayitParaBirimi || null, kayitKurlari: teklif.kayitKurlari || {},
    durum: "Bekliyor", kalemler,
    defterTercihi: teklif.defterTercihi || "Genel",
    olusturuldu: simdi,
    teklifId: teklif.id, teklifNo: teklif.teklifNo,
  };
}

// Kalem doğrulama — saf. Döner: hata metni ya da null.
function teklifKalemHatasi(kalemler) {
  if (!kalemler || kalemler.length === 0) return "En az 1 kalem ekleyin";
  const bozuk = kalemler.find((k) => !k.urunId || !(Number(k.miktar) > 0));
  if (bozuk) return `${bozuk.urunAd || "Kalem"}: miktar girin`;
  return null;
}

// Ürün+renk grupları (ekran ve çıktı için). Saf.
function teklifKalemGruplari(kalemler) {
  const m = new Map();
  (kalemler || []).forEach((k) => {
    const a = `${k.urunId}|${k.renk || ""}`;
    if (!m.has(a)) m.set(a, { urunId: k.urunId, urunAd: k.urunAd, renk: k.renk || "", birim: k.birim, paraBirimi: k.paraBirimi || "TRY", kalemler: [] });
    m.get(a).kalemler.push(k);
  });
  return [...m.values()].map((g) => ({ ...g, kalemler: g.kalemler.slice().sort((a, b) => bedenSirala([a.beden || "", b.beden || ""])[0] === (a.beden || "") ? -1 : 1) }));
}

const teklifParaYaz = (x, pb) => Number.isNaN(x) ? GIZLI_HUCRE : `${(Number(x) || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${PARA_SEMBOLU[pb] || pb || ""}`;
function teklifGecerlilikVarsayilani(tarih) {
  const d = new Date(`${tarih || bugunYerel()}T12:00:00`);
  d.setDate(d.getDate() + TEKLIF_VARSAYILAN_GECERLILIK_GUN);
  return bugunYerel(d);
}

// Teklifi sipariş çıktısının biçimine çevirir (yalnız görünüm — kayıt yazılmaz): sipariş no = teklif no, tip Satış.
function teklifSiparisGorunumu(teklif) {
  return { ...teklif, siparisNo: teklif.teklifNo, tip: "Satış", durum: "Bekliyor", kalemler: (teklif.kalemler || []).map((k) => ({ ...k, karsilanan: 0, planlama: undefined })) };
}

// Yazdırılabilir teklif belgesi — SİPARİŞ ÇIKTISININ AYNISI (v1.722.0 — kullanıcı: "yazdır formu resimli olsun ve WhatsApp
// vs. vardı, o şekilde"): 075 `siparisCiktisiHTML` teklif seçeneğiyle (model model resimli bloklar, renk × ölçü matrisi,
// adet / birim / tutar, satır notları, genel toplam; KDV açıksa KDV dipnotu; geçerlilik cümlesi). Saf.
function teklifYazdirHtml(teklif, cari, firmaBilgileri, stok) {
  return siparisCiktisiHTML(teklifSiparisGorunumu(teklif), cari, firmaBilgileri, stok, { teklif });
}

// WhatsApp / e-posta metin özeti: sipariş özetinin başlığı TEKLİF, geçerlilik eklenir.
function teklifMetinOzeti(teklif, cari) {
  const satirlar = siparisMetinOzeti(teklifSiparisGorunumu(teklif), cari).split("\n");
  satirlar[0] = `*TEKLİF ${teklif.teklifNo || ""}*`;
  if (teklif.gecerlilikTarihi) satirlar.splice(satirlar[1] && !satirlar[1].startsWith("Tarih:") ? 3 : 2, 0, `Geçerlilik: ${teklif.gecerlilikTarihi}`);
  return satirlar.join("\n");
}

// ---------------------------------------------------------------------------------------------
// TEKLİF EKRANI. Giriş formu SİPARİŞ FORMUNUN KENDİSİDİR (v1.716.0 — kullanıcı: "Teklifte ürün girişi siparişin aynısı
// olacak, bire bir"): 325 SiparisModule `teklifKipi`nde yalnız form olarak çizilir — aramalı ürün/renk seçimi, ölçü
// matrisi, asorti, barkod, satır notları, ambalaj, para birimi, defter… ne varsa aynısı. Kayıt `onTeklifKaydet` ile buraya
// gelir; teklif numarası, durum ve geçerlilik burada eklenir. Liste, durum akışı, dönüştürme, yazdırma bu dosyada.
function teklifiFormaCevir(t) {
  // Sipariş formu `siparisler` listesinde `siparisNo`/`tip` bekler; teklif kaydı aynı alanlarla verilir.
  return { ...t, tip: "Satış", siparisNo: t.teklifNo, durum: "Bekliyor" };
}
function TeklifModule({ teklifler, onSave, siparisler, cariler, stok, firmaBilgileri, tanimlar, showToast, onSipariseDonustur, onSil, onGoToSiparis, onGoToCari, aktifKullanici, cop, hedefTeklifId, onHedefTuketildi, siparisFormuProps }) {
  const bugun = bugunYerel();
  const [durumFiltre, setDurumFiltre] = useState("Açık");
  const [arama, setArama] = useState("");
  const [formAcik, setFormAcik] = useState(false);
  const [duzenlenen, setDuzenlenen] = useState(null);   // düzenlenen teklif kaydı (form o kayıtla açılır)
  const [acikId, setAcikId] = useState(null);

  // Hedefe gidiş (anasayfa / cari kartından).
  useEffect(() => {
    if (!hedefTeklifId) return;
    setDurumFiltre("Tümü"); setAcikId(hedefTeklifId);
    if (onHedefTuketildi) onHedefTuketildi();
  }, [hedefTeklifId, onHedefTuketildi]);

  function formuKapat() { setFormAcik(false); setDuzenlenen(null); }
  function yeniTeklif() { setDuzenlenen(null); setFormAcik(true); }
  function duzenle(t) {
    if (teklifMaskeliMi(t)) return showToast(TEKLIF_MASKELI_ISLEM_YOK);
    if (t.durum === "Siparişe dönüştü") return showToast("Siparişe dönüşmüş teklif düzenlenemez");
    setDuzenlenen(t); setFormAcik(true);
  }
  // Sipariş formundan gelen kayıt: yeni teklif ya da düzenleme.
  function formdanKaydet(nesne, duzenlenenId) {
    const hata = teklifKalemHatasi(nesne.kalemler);
    if (hata) return showToast(hata);
    const alanlar = {
      cariId: nesne.cariId, tarih: nesne.tarih, gecerlilikTarihi: nesne.gecerlilikTarihi || "", teslimTarihi: nesne.teslimTarihi || "",
      not: nesne.not || "", musteriKodu: nesne.musteriKodu || "", belgeNo: nesne.belgeNo, sezon: nesne.sezon,
      defterTercihi: nesne.defterTercihi || "Genel", kayitParaBirimi: nesne.kayitParaBirimi || null, kayitKurlari: nesne.kayitKurlari || {},
      kalemler: nesne.kalemler,
    };
    if (duzenlenenId) {
      const mevcut = (teklifler || []).find((t) => t.id === duzenlenenId);
      if (!mevcut) { formuKapat(); return showToast("Teklif bulunamadı"); }
      // İLETİ SUNUCU SONUCUNA GÖRE (1.744.960 devamı): 100 saveTeklifler sonucu döndürür (040 `tekilYazimSonucu`); reddedilen / henüz
      // gönderilemeyen teklif "güncellendi / oluşturuldu" diye gösterilmez. Değişiklik ekranda kalır.
      Promise.resolve(onSave((teklifler || []).map((t) => (t.id !== duzenlenenId ? t : { ...t, ...alanlar, guncellendi: new Date().toISOString() }))))
        .then((r) => showToast(yazimSonucIletisi(r, `${mevcut.teklifNo} güncellendi`, `Teklif ${mevcut.teklifNo} değişikliği`)),
          () => showToast(`Teklif ${mevcut.teklifNo} değişikliği SUNUCUYA KAYDEDİLMEDİ`));
    } else {
      const teklif = {
        id: uid("tkl"), teklifNo: sonrakiTeklifNo(teklifler, cop), ...alanlar,
        durum: "Hazırlanıyor", olusturuldu: new Date().toISOString(), olusturan: (aktifKullanici && aktifKullanici.ad) || undefined,
      };
      Promise.resolve(onSave([teklif, ...(teklifler || [])]))
        .then((r) => showToast(yazimSonucIletisi(r, `${teklif.teklifNo} oluşturuldu`, `Teklif ${teklif.teklifNo}`)),
          () => showToast(`Teklif ${teklif.teklifNo} SUNUCUYA KAYDEDİLMEDİ`));
    }
    formuKapat();
  }
  function kopyala(t) {
    if (teklifMaskeliMi(t)) return showToast(TEKLIF_MASKELI_ISLEM_YOK);
    const yeni = {
      ...t, id: uid("tkl"), teklifNo: sonrakiTeklifNo(teklifler, cop), tarih: bugun, gecerlilikTarihi: teklifGecerlilikVarsayilani(bugun),
      teslimTarihi: "", durum: "Hazırlanıyor", siparisId: undefined, siparisNo: undefined, redSebebi: undefined, durumZamani: undefined,
      kalemler: (t.kalemler || []).map((k) => ({ ...k, id: uid("kalem"), karsilanan: 0, planlama: undefined })),
      olusturuldu: new Date().toISOString(), olusturan: (aktifKullanici && aktifKullanici.ad) || undefined,
    };
    // İLETİ SUNUCU SONUCUNA GÖRE (1.744.962): formdanKaydet ile aynı kural; kopya ekranda açılır ama "kopyalandı" sunucu kabul edince.
    Promise.resolve(onSave([yeni, ...(teklifler || [])]))
      .then((r) => showToast(yazimSonucIletisi(r, `${t.teklifNo} → ${yeni.teklifNo} olarak kopyalandı`, `Teklif kopyası ${yeni.teklifNo}`)),
        () => showToast(`Teklif kopyası ${yeni.teklifNo} SUNUCUYA KAYDEDİLMEDİ`));
    setDurumFiltre("Açık"); setAcikId(yeni.id);
  }
  function durumDegistir(t, durum, ek = {}) {
    if (teklifMaskeliMi(t)) return showToast(TEKLIF_MASKELI_ISLEM_YOK);
    onSave((teklifler || []).map((x) => (x.id === t.id ? { ...x, durum, ...ek, durumZamani: new Date().toISOString() } : x)));
  }
  // YAZDIR · PDF · WHATSAPP · E-POSTA (v1.722.0): sipariş kartındaki paylaşım yollarının aynısı (075 `belgeyiPaylas`).
  function paylas(t, yol) {
    const cari = (cariler || []).find((c) => c.id === t.cariId);
    belgeyiPaylas(yol, {
      govdeHTML: teklifYazdirHtml(t, cari, firmaBilgileri, stok),
      dosyaAdi: `${t.teklifNo || "teklif"} - ${(cari && cari.unvan) || "cari"}`,
      cari,
      konu: `Teklif ${t.teklifNo || ""} — ${(firmaBilgileri && firmaBilgileri.unvan) || ""}`.trim(),
      ozet: teklifMetinOzeti(t, cari), showToast, firmaBilgileri,
    });
  }
  function donustur(t) {
    const d = teklifDurumu(t, bugun);
    if (d === "Siparişe dönüştü") return showToast(`${t.teklifNo} zaten siparişe dönüştü (${t.siparisNo || ""})`);
    const hata = teklifKalemHatasi(t.kalemler);
    if (hata) return showToast(hata);
    const toplam = teklifToplami(t);
    const ozet = Object.entries(toplam).map(([pb, x]) => teklifParaYaz(x.toplam, pb)).join(" + ");
    if (!window.confirm(`${t.teklifNo} siparişe dönüştürülecek: ${(t.kalemler || []).length} kalem, ${ozet}.\n\nSatış siparişi açılır (SAT- numarası alır), planlama ve rezervasyon o siparişten yürür. Devam?`)) return;
    onSipariseDonustur(t.id);
  }

  const cariAdi = (id) => { const c = (cariler || []).find((x) => x.id === id); return c ? c.unvan : "—"; };
  const q = arama.trim().toLocaleLowerCase("tr-TR");
  const liste = (teklifler || []).filter((t) => {
    const d = teklifDurumu(t, bugun);
    if (durumFiltre === "Açık" && !(d === "Hazırlanıyor" || d === "Gönderildi" || d === "Süresi doldu")) return false;
    if (durumFiltre !== "Açık" && durumFiltre !== "Tümü" && d !== durumFiltre) return false;
    if (!q) return true;
    const metin = [t.teklifNo, cariAdi(t.cariId), t.musteriKodu, t.not, ...(t.kalemler || []).map((k) => `${k.urunAd} ${k.renk}`)].join(" ").toLocaleLowerCase("tr-TR");
    return metin.includes(q);
  });
  const sayilar = TEKLIF_DURUMLARI.concat(["Süresi doldu"]).reduce((m, d) => { m[d] = (teklifler || []).filter((t) => teklifDurumu(t, bugun) === d).length; return m; }, {});
  const acikSayi = sayilar["Hazırlanıyor"] + sayilar["Gönderildi"] + sayilar["Süresi doldu"];
  const formKaydi = duzenlenen ? teklifiFormaCevir(duzenlenen) : null;

  return (
    <div data-teklif-modulu="1">
      {/* GİRİŞ FORMU = SİPARİŞ FORMU (teklif kipi, tam ekran katman). Kapanınca kaldırılır; yeniden açılış temiz başlar. */}
      {formAcik && (
        <SiparisModule
          {...(siparisFormuProps || {})}
          sabitTip="Satış"
          teklifKipi
          teklifDuzenle={formKaydi}
          siparisler={formKaydi ? [formKaydi] : []}
          onSave={() => {}}
          onTeklifKaydet={formdanKaydet}
          onTeklifVazgec={formuKapat}
          showToast={showToast}
          cariler={cariler}
          stok={stok}
          cop={cop}
          firmaBilgileri={firmaBilgileri}
          aktifKullanici={aktifKullanici}
        />
      )}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
        <button type="button" data-teklif-yeni="1" style={EKLE_DUGMESI} onClick={yeniTeklif}>
          <Plus size={15} /> Yeni Teklif
        </button>
        <input value={arama} onChange={(e) => setArama(e.target.value)} placeholder="Teklif no, müşteri, ürün ara…" data-teklif-arama="1"
          style={{ ...inputStyle, maxWidth: 320, padding: "7px 10px", fontSize: 13 }} />
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {["Açık", "Tümü", ...TEKLIF_DURUMLARI, "Süresi doldu"].map((d) => {
            const n = d === "Açık" ? acikSayi : d === "Tümü" ? (teklifler || []).length : sayilar[d];
            const aktif = durumFiltre === d;
            return (
              <button key={d} type="button" data-teklif-durum-filtre={d} onClick={() => setDurumFiltre(d)}
                style={{ padding: "4px 10px", fontSize: 11, fontWeight: 700, borderRadius: "var(--erp-r-pill)", cursor: "pointer",
                  border: `1px solid ${aktif ? "var(--erp-text)" : "var(--erp-line)"}`, background: aktif ? "var(--erp-text)" : "#fff", color: aktif ? "#fff" : (TEKLIF_DURUM_RENK[d] || "var(--erp-text-2)") }}>
                {d} {n ? `(${n})` : ""}
              </button>
            );
          })}
        </div>
      </div>

      {liste.length === 0 ? (
        <EmptyState text={(teklifler || []).length === 0 ? "Henüz teklif yok. \"Yeni Teklif\" ile başlayın." : "Bu süzgeçte teklif yok."} />
      ) : (
        <div style={{ display: "grid", gap: 6 }}>
          {liste.map((t) => {
            const d = teklifDurumu(t, bugun);
            const acik = acikId === t.id;
            const toplam = teklifToplami(t);
            const adet = (t.kalemler || []).reduce((x, k) => x + (Number(k.miktar) || 0), 0);
            const donusebilir = d === "Hazırlanıyor" || d === "Gönderildi" || d === "Süresi doldu";
            return (
              <div key={t.id} data-teklif-satir={t.teklifNo} style={{ background: "#fff", border: "1px solid var(--erp-line-soft)", borderLeft: `4px solid ${TEKLIF_DURUM_RENK[d] || "var(--erp-line)"}`, borderRadius: "var(--erp-r-md)" }}>
                <button type="button" onClick={() => setAcikId(acik ? null : t.id)}
                  style={{ display: "flex", gap: 12, alignItems: "center", width: "100%", background: "none", border: "none", padding: "8px 12px", cursor: "pointer", textAlign: "left", flexWrap: "wrap" }}>
                  <b className="mono" style={{ fontSize: 13, minWidth: 84 }}>{t.teklifNo}</b>
                  <span style={{ fontSize: 13, fontWeight: 600, flex: "1 1 160px" }}>{cariAdi(t.cariId)}</span>
                  <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-3)" }}>{t.tarih}{t.gecerlilikTarihi ? ` → ${t.gecerlilikTarihi}` : ""}</span>
                  <span className="mono" style={{ fontSize: 12 }}>{(t.kalemler || []).length} kalem · {adet} {(t.kalemler || [])[0] ? (t.kalemler[0].birim || "") : ""}</span>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 700 }}>{Object.entries(toplam).map(([pb, x]) => teklifParaYaz(x.toplam, pb)).join(" + ") || "—"}</span>
                  <span data-teklif-durum={d} style={{ fontSize: 11, fontWeight: 700, color: TEKLIF_DURUM_RENK[d], border: `1px solid ${TEKLIF_DURUM_RENK[d]}`, borderRadius: "var(--erp-r-pill)", padding: "2px 8px" }}>{d}{t.siparisNo ? ` · ${t.siparisNo}` : ""}</span>
                  {acik ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {acik && (
                  <div style={{ padding: "0 12px 10px" }}>
                    {/* SİPARİŞ KARTIYLA BİREBİR (v1.720.0 — kullanıcı: "kaydedilen teklif de sipariş gibi resimli olsun, siparişin
                        aynısını buraya kopyalamak daha zahmetsiz değil mi?"): 340 SiparisCard, teklif kipinde (resimli ürün kutusu, ölçü
                        matrisi, adet/birim/tutar, satır notları; Durum sütunu ve sipariş eylemleri yok). Teklif, sipariş biçimine
                        çevrilip verilir — `teklifiSipariseCevir`in kayıt yazmayan, yalnız görünüm için hâli. */}
                    <div data-teklif-kart={t.teklifNo} style={{ marginBottom: 8 }}>
                      <SiparisCard
                        key={t.id}
                        siparis={{ ...t, siparisNo: t.teklifNo, tip: "Satış", durum: "Bekliyor", kalemler: (t.kalemler || []).map((k) => ({ ...k, karsilanan: 0, planlama: undefined })) }}
                        cariler={cariler} stok={stok} tumSiparisler={siparisler || []} uretimSiparisleri={[]} stokRezervasyonlari={[]} koliler={[]}
                        kurlar={(siparisFormuProps && siparisFormuProps.kurlar) || {}} muhasebe={siparisFormuProps && siparisFormuProps.muhasebe}
                        firmaBilgileri={firmaBilgileri} showToast={showToast} onUruneGit={siparisFormuProps && siparisFormuProps.onUruneGit}
                        baslangicAcik saltOkunur listeIcinde teklifKipi
                      />
                    </div>
                    {t.redSebebi && <div style={{ fontSize: 12, color: "var(--erp-warn)", marginBottom: 8 }}><b>Red sebebi:</b> {t.redSebebi}</div>}
                    <div style={{ fontSize: 11, color: "var(--erp-text-3)", marginBottom: 8 }}>
                      {t.olusturan ? `Hazırlayan: ${t.olusturan} · ` : ""}{t.teslimTarihi ? `Teslim: ${t.teslimTarihi} · ` : ""}{t.musteriKodu ? `Müşteri ref: ${t.musteriKodu}` : ""}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {donusebilir && <button type="button" className="btn-primary" data-teklif-donustur="1" style={{ fontSize: 12, padding: "5px 12px" }} onClick={() => donustur(t)}><PackageCheck size={13} /> Onaylandı — siparişe dönüştür</button>}
                      {d === "Hazırlanıyor" && <button type="button" className="btn-ghost" data-teklif-gonderildi="1" style={{ fontSize: 12 }} onClick={() => durumDegistir(t, "Gönderildi")}>Gönderildi işaretle</button>}
                      {donusebilir && <button type="button" className="btn-ghost" data-teklif-duzenle="1" style={{ fontSize: 12 }} onClick={() => duzenle(t)}><Pencil size={12} /> Düzenle</button>}
                      {donusebilir && <button type="button" className="btn-ghost" data-teklif-reddet="1" style={{ fontSize: 12, color: "var(--erp-warn)" }} onClick={() => { if (teklifMaskeliMi(t)) return showToast(TEKLIF_MASKELI_ISLEM_YOK); const s = window.prompt(`${t.teklifNo} reddedildi olarak işaretlenecek. Sebep (isteğe bağlı):`, ""); if (s === null) return; durumDegistir(t, "Reddedildi", { redSebebi: s.trim() }); }}>Reddedildi</button>}
                      {d === "Reddedildi" && <button type="button" className="btn-ghost" data-teklif-yeniden-ac="1" style={{ fontSize: 12 }} onClick={() => durumDegistir(t, "Hazırlanıyor", { redSebebi: undefined })}>Yeniden aç</button>}
                      {t.siparisId && onGoToSiparis && <button type="button" className="btn-ghost" data-teklif-siparise-git="1" style={{ fontSize: 12 }} onClick={() => onGoToSiparis(t.siparisId)}><ArrowRight size={12} /> Siparişe git ({t.siparisNo})</button>}
                      <button type="button" className="btn-ghost" data-teklif-yazdir="1" style={{ fontSize: 12 }} onClick={() => paylas(t, "yazdir")}><Printer size={12} /> Yazdır</button>
                      <button type="button" className="btn-ghost" data-teklif-pdf="1" style={{ fontSize: 12 }} onClick={() => paylas(t, "pdf")}><FileText size={12} /> PDF</button>
                      <button type="button" className="btn-ghost" data-teklif-whatsapp="1" style={{ fontSize: 12, color: "#25763D" }} title="WhatsApp'tan PDF gönder (cari kartındaki numaraya)" onClick={() => paylas(t, "whatsapp")}><MessageCircle size={12} /> WhatsApp</button>
                      <button type="button" className="btn-ghost" data-teklif-eposta="1" style={{ fontSize: 12 }} title="E-posta ile PDF gönder (cari kartındaki adrese)" onClick={() => paylas(t, "eposta")}><Mail size={12} /> E-posta</button>
                      <button type="button" className="btn-ghost" data-teklif-kopyala="1" style={{ fontSize: 12 }} onClick={() => kopyala(t)}>Kopyala</button>
                      {onGoToCari && <button type="button" className="btn-ghost" style={{ fontSize: 12 }} onClick={() => onGoToCari(t.cariId)}>Cari kartı</button>}
                      {d !== "Siparişe dönüştü" && onSil && <button type="button" className="btn-ghost" data-teklif-sil="1" style={{ fontSize: 12, color: "var(--erp-warn)", marginLeft: "auto" }} onClick={() => { if (teklifMaskeliMi(t)) return showToast(TEKLIF_MASKELI_ISLEM_YOK); if (window.confirm(`${t.teklifNo} silinecek (çöp kutusuna gider). Devam?`)) onSil(t); }}><Trash2 size={12} /> Sil</button>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
