#!/usr/bin/env node
// TEST DERLEYİCİSİ — güncel src/ (veya açıkça verilen eski kaynak) -> test/erp.cjs
//
// Neden var: değişikliği göndermeden önce mantığı İZOLE ÇALIŞTIRIP test etmek gerekiyor.
// Denetleyiciler + derleme kontrolü bu oturumlarda bulunan gizli hataların hiçbirini yakalayamazdı.
//
// Nasıl: import satırları sahte modüllere çevrilir (React yerel kurulumdan, lucide/xlsx sahte),
// JSX TypeScript ile derlenir, dosyanın sonuna `module.exports` eklenir. Böylece saf fonksiyonlar
// (fisYaz gibi) tarayıcı açmadan doğrudan Node'dan çağrılabiliyor.
const fs = require("fs");
const path = require("path");
const KOK = path.join(__dirname, "..");
const ts = require("typescript");

const girdi = process.argv[2] || path.join(KOK, "atolye-erp.jsx");
const cikti = process.argv[3] || path.join(__dirname, "erp.cjs");

// Dışa aktarılacak üst düzey adlar. Test neye bakacaksa buraya eklenir.
const DISA_AKTAR = [
  // U1 (v1.744.979, 045b): D1 okuma deposu, ekran görünüm kopyası ve kayıt kapısı (birim-stk2-okuma.js).
  "STK2_OKUMA", "stk2UrunGorunumu", "stk2GorunumuSoy", "stk2VaryantAsilMiktar", "stk2StokDurumu", "stk2SatisKalemOzeti", "stk2AlisKalemYolda",
  // k10 T-YENI (v1.744.932): yeni cihazda gerçek giriş işlevi — dikilen `atolye:oturum` firma kapısında temizlendiği için sınama
  // oturumu uygulamanın kendi giriş yolundan kurar (yalnız test paketi; uygulama davranışı değişmez).
  // 1.744.960: yetki reddi kalıcı + yanlış başarı (birim-yetki-reddi-kalici.js).
  "yazimSonucIletisi", "kayitSunucuDurumu",
  // 1.744.960 devamı: kalan erken başarı iletileri (birim-erken-basari.js).
  "tekilYazimSonucu", "sonrakiSiparisNo",
  // 1.744.963: park farkı (birim-park-fark.js).
  "bekleyenTabanOku", "bekleyenTabanKaydet", "kayitAlanFarki", "kayitAlanFarkiniUygula", "parkFarkiKur", "parkFarkiUygula", "parkFarkiVarMi", "PARK_FARK_ICERIK",
  "tabloBaslangicTam", "incelemeOku",
  // 1.744.961: M13 okuma yetkisi — gizli sütun / ek yük dışı, cari / sipariş işlev yolu (birim-m13-okuma.js).
  // 1.744.976: üretim adımı geri alma denetimi (k1-ekran-m20.js — sayfa içinde gerçek PostgREST'e karşı; 975 metni aynı bağımlılıklarla).
  "uretimAdimiSunucudaGecerliMi", "maskeliTumSatirlar",
  "gizliSutunlariSuz", "gizliEkVarMi", "gizliEkDuzYazma", "supabaseTumSatirlar", "MASKELI_OKUMA_TABLOLARI", "yazimSonucunuSor", "stk2SevkCarisiOku",
  "supabaseGiris", "korunanImzayaGorePaketle", "gizliBakiye", "bakiyeGizliMi", "cariTutarGizliMi", "alanGizliMi", "cariMaliAlanGizliMi", "cariTutarMetni", "tutarDurumu", "durumBirlestir", "gizliToplamEkle", "gizliToplamMetni", "hesaplanamazMetni", "kapsamTutarDurumu", "BOZUK_HUCRE", "RAPOR_GIZLI_SAYI", "raporKolonAra", "tumFisleriTopla", "bakiyeEksi", "bakiyeMetni", "bakiyeAyir", "bakiyeleriTopla", "bakiyeYonu", "cariHareketSirasi", "YAZMA_KORUNAN_ALANLAR",
  "PLAN_YER", "planYerTutucuDoldur", "planKalemFarki", "planKalemleriUygula", "planKaydiHataMetni", "uretimPlaniKur", "alisKaynakFiyati", "satinAlmaPlaniKur", "alisFiyatiGirdisiCoz", "urunResimsizSutunlari", "uretimPlanlaGonder", "uretimPlanGeriAlGonder",
  // v1.744.165 yazım kimliği / işlem kimlikleri (birim-yazim-kimligi)
  "satirIcerikAyni", "yazimOzu", "bekleyenDefterTablosu", "yazimKayitlariniTemizle", "teslimAnaSatiriniUygula", "fisKesYoklamaSonucu", "farktanCikar", "ucustakiTablolar", "farkDoluMu", "islemKimlikleri", "islemDurumu", "yazimKayitlariOku", "yazimKaydiYaz", "bekleyenSurumleriUygula", "surumHaritasi", "defterBekletmeBaslat", "defterBekletmeBitir", "defterBekletilenMi", "defterBekletmeDinleyicisiAyarla", "islemHareketKimlikleri", "anaSatirOnarimlariOku", "anaSatirOnarimEkle", "anaSatirOnarimSil", "anaSatirOnarimDenemeArtir", "araProsesAnaSatiriniUygula", "_yazmaDustu",
  "receteTuketimi", "stokOndalik", "stokOndalikTamsayi", "STOK_ONDALIK",   // tüketim hassasiyeti ortak kuralı (v1.744.128)
  "hammaddeYapisi", "hyEtiket", "hyRenkliVaryantOlabilirMi", "hyRenksizVaryantOlabilirMi", "hyOlcuTuruUygunMu", "hyOlcusuzVaryantOlabilirMi", "hyVaryantUygunsuzlugu", "hyFormAlanlari", "hyFormDenetle", "hySunucuIletisi",   // hammadde renk / ölçü kullanımı (v1.744.116)
  "renkAdVaryantReceteUygula", "kullaniciKaydi", "sistemKaydi", "gunSonuVerisi", "fisDetaySatirlari", "kimliksizAlislar", "hareketUrunKimligi",
  "renkKimligiBul", "renkKimlikleriniDamgala", "adDuzenle", "yeniKayitAdlari", "yeniTanimAdlari", "varyantRenksizMi", "renkKimligiTanimli", "renkKimligiDogrulanamaz", "barkodSatiriCokVaryantMi", "KIMLIK_DEPOSU", "stokV2AktifAyarla",   // renksiz ("Standart") kimlik almaz (v1.744.73)
  "fiyatAlanYetkileri", "fiyatDegisiklikleriniSuz", "cariFiyatGrubuSuz",
  "uretimSilmeEngeli",   // üretim silme kuralı (v1.744.433)
  "fisIptalYetkisi", "fisIptalDugmesiGizli",   // fiş iptali / Geri Al düğmeleri (v1.744.44)
  "tanimCakismalari", "tabansizTaban", "tanimKayipTaban", "tanimBekleyenTabanSakla", "tanimBekleyenTabanSil", "tanimTabanKayipMi", "tanimOtomatikBirlestir", "tanimCakismaMetni", "tanimYeniKodlariAyir",   // Tanımlar sürüm koşullu yazma (B2)
  "tanimBekleyenTabanOku", "tanimlarUzlastir", "tanimSilinenleriOku", "tamTabloYoluEngeli", "gizlilikEtkinMi", "gizlilikSifirla", "gizlilikGorulduIsaretle", "veriGizliIsaretliMi",   // 7-0a tamamlama: tam tablo kapısı (036)
    // 7-0a veri kaybı ölçümü: açılıştaki Tanımlar bekleyen dalı (090)
  "receteKimlikleriniYaz", "receteKimlikDamgasi", "receteGrupProsesKimligi", "receteKimlikEkleriCikar", "receteKimlikEksikleri", "receteBirimAdaylari", "receteProsesKayitlari", "ambalajRenkKimlikSecenekleri", "ambalajSecimdenTercih", "hammaddeRenkKimlikSecenekleri",   // A3-R2 (v1.744.904)
  "araProsesSatiriVar", "araProsesMalzemeTanimsizlari", "receteKimlikEkiAnlamKorur",   // A3-E3 (v1.744.905)
   "receteSatirKimlikTemizle", "recetePaketiDenetle", "receteSatiriMamulRenginde", "receteSatiriBedenAdi", "uretimEmriKimliksizMi", "receteSatirKimlikleriniKoru", "receteKimlikSecimiYaz", "receteTuketimBagi", "stokV2HareketSatiri", "stokV2ReceteBagi", "fisKesStokSatiri", "fisKesVaryantKimligi", "kimlikDeposuKur", "kimlikYeniVaryantDenetimi", "kimlikReddiYaz", "kimlikReddiOku", "kimlikReddiSil", "kimlikReddiUrunde", "kalemKimligiYenile", "kimlikSecimCoz", "kimlikSecimHatasi", "kimlikSecimiYaz", "kimlikSatirKimligi", "kimlikVaryantBul", "stokV2SatirKimligi", "stokV2Cozucu", "fisKesCariSatiri", "fisKesKasaHareketi", "fisKesGonder", "fisKayitHataMetni", "belirsizFisleriDenetle", "fisDogrulamalariOku", "fisParmakIzi", "fisIstegiYenidenKullan", "FIS_DOGRULAMA_ANAHTAR", "fisIptalGonder", "fisKesTabaniKur", "fisKesKasaTabaniKur", "fisYerTutucuDoldur",
  "FIS_YER", "ANA_FIS_YER", "fisDefteriKuruluAyarla", "fisKesYolu", "defterSunucuFisleriyleBirlestir", "stokFisiSunucuYuku", "stokFisiSunucuSonucu",
  "fisKesEtkilenen", "fisKesDegisenIdler", "kasadanBaglariCikar", "fisSiparisleriGuncelle", "sunucuFisleriniOku", "stokMiktarlariniHesapla", "fisDefterKaydiKur", "siparisTeslimSunucuYuku", "fisKesSiparisKalemleri", "fisKesKalemArtisi", "fisKesKalemleriUygula",   // tek fiş defteri (v1.732.0)
  "uretimTeslimSunucuYuku", "fisKesAltFarki", "uretimSunucuFisSatirlari", "fisKesTabandanCikar",   // üretim teslimi tek fiş (v1.733.0)
  "paraFisiYuku", "paraFisOneki", "kasaCariHareketiKur", "stokFisiYuku", "sunucuFisKaydi", "fisKesStokUygula", "fisYerTutucuAileyeDoldur",   // ara proses + numune (v1.733.1)
  "v2AyarDurumuAyarla", "v2AyarBilinmiyorMu", "arsivV2Yolu", "listeV2Yuku", "listeV2TablolariAyarla", "listeV2Hazirla", "listeIncelemeUygula", "tekilAcilisBirlestir", "listeV2IncelemeliTaban", "listeV2Aktif", "sayimKimlikFarki", "kasaV2Yuku", "kasaV2Parcala", "kasaV2YukBosMu", "kasaV2AktifAyarla", "kasaV2Aktif", "kasaZarfiAc", "v2KopruGonder", "bekleyenYazmalariOku",   // kasa v2 köprüsü (v1.729.0)
  "altV2Yuku", "altV2AktifAyarla", "yazmaZarfi", "birlikteYaz", "cariV2Yuku", "cariV2AktifAyarla", "cariV2Aktif", "v2KopruYuku", "stokV2Yuku", "stokV2Parcala", "stokV2Cozucu", "stokV2Nrm", "stokV2AktifAyarla", "stokV2TanimlarAyarla", "stokV2Aktif",   // stok v2 köprüsü (v1.726.0)
  "sonrakiTeklifNo", "teklifDurumu", "teklifToplami", "teklifiSipariseCevir", "teklifKalemHatasi", "teklifKalemGruplari", "teklifYazdirHtml", "teklifMetinOzeti", "teklifSiparisGorunumu", "teklifMaskeliMi", "teklifParaYaz", "teklifImzasi", "teklifImzalariniBirlestir",   // teklif (v1.715.0, v1.722.0)
  "mamulRenkKodlamaPlani", "kodsuzMamulRenkleri", "mamulRenkleriniYenidenAdlandir",   // mamul renk kodlama (v1.717.0)
  "gecerliRezervasyonlar", "rezervasyonFarkiniUygula", "rezTuketimFarki", "rezTuketimFarkiniUygula", "rezSunucuSatirlariniBirlestir", "sunucuIslevYokMu", "fisIptalTopluGonder", "rezKorumaKuruluMu", "rezIadesiniDogrula", "rezYazmasiEtkiliMi", "eskiSurumKapisiReddiMi", "yazmaDogrulamaEksikleri", "topluSilmeEngeliMi", "topluSilmeEngeliBul", "TOPLU_SILME_ESIGI", "yedekSilinecekleri", "cihazSayimlari", "sayimKarsilastir", "contentRangeSayisi", "arsivSatirlariniHazirla", "arsivGeriYuklemeSirasi", "arsivCakismaSutunlari",   // toplu silme kilidi (v1.712.0)
  "adimSirasiIhlalleri", "oncekiAdimdanMevcutBedenler", "uretimRaporDonemi", "uretimRaporuHesapla", "prosesGunlukHedef", "amortismanAraligi", "donemAmortismani", "urunDemirbasPayi", "prosesKuyrugu", "uretimEksikleKapandiMi", "uretimKapaliMi", "prosesAdimKalani", "prosesAdimDurumu", "uretimAdimDurumlari", "prosesPlanTakvimi", "prosesPlaniniDegistir", "isGunuEkle", "prosesKapasitesi", "isYukuHesapla", "elemanGunlukSaat", "iscilikFisProsesi", "mesaiHesapla", "iscilikBolumu", "maasHareketiMi", "bolumKarZarar", "bolumAylikDokum", "bolumMaasHareketleri", "bolumSezonDokumu", "kzDonemAraligi", "personelKaydiniYaz", "satisAlisKartHareketleri", "stokKartHareketleri", "prosesGiderKartlariniTamamla", "iscilikGiderKarti", "kartUretimHareketleri", "karsiliksizUretimFisleri", "karZararHesapla",   // üretim → gider kartı (v1.692)
  "firmaKoduNormal", "firmaAnahtariSorunu", "firmaAdresiGecerli", "firmaBaglantisiGecerli", "firmaRefi", "firmaDegisimEngeli", "firmaSeciminiDegistir",   // çoklu firma (v1.642.0)
  "kurulumTanimlariniUygula", "kurulumSihirbaziGerekli", "kurulumListesi",   // kurulum sihirbazı (v1.644.0)
  "demoVerisi",   // demo firma (v1.645.0)
  "fiyatListesiTablosu",   // fiyat listesi Excel/yazdır (v1.554.0)
  "ozelKodSecenekleri", "ozelKodSuzgeceUyar", "ozelKodAdAnahtari", "iscilikSiraliSatirlar",   // fiyat listesi özel kod süzgeci (v1.553.0)
  "sablonuUruneUygula", "recetedenSablonSatirlari", "urundenSablonIsciligi", "sablonPozisyonu", "receteGrupla", "yeniRenkReceteSatirlari", "hammaddeOtomatikRengi", "receteKullanilmazUygula", "RECETE_KULLANILMAZ", "receteKartAnahtari", "receteKapsamEksikleri", "recetePozisyonRengeUygulanirMi", "receteKartEtiketi", "ambalajTercihi", "ambalajKutusuzSatirMi", "uretimKutuSecimiGerekli", "isVermedeKutuAtlanirMi", "teslimKutuSecimiEksik", "teslimKutuEksikIletisi", "AMBALAJ_KUTUSUZ", "receteBedenDegistir", "stoktanReceteKopyala", "receteEslesmeBekleyenleri", "receteBekleyenCozulduMu", "receteBekleyenKimligi", "receteBekleyenKartSatiriMi", "receteBekleyenYeri", "receteBekleyenKaynakSirasi", "receteBekleyenPozisyonlari", "receteBekleyenRenkSatirlari", "receteOrnekSatirlari", "receteBirebirEslestirici", "receteEkProsesBirlestir", "receteProsesYerineTasi", "receteProsesGrupla", "receteGrupEksikBedenleri", "enYakinBeden", "gecmisBedenEslesmeleri", "hammaddeBedenSecenekleri", "eksikRenkEslesmeleri", "stokDegisimSatirlari", "hammaddeRenkSecenekleri", "degisenKayitlariBirlestir", "adimBedenDurumu", "uretimFisAdlari", "receteMaliyetGrupla",   // reçete şablonu (v1.558.0)
  "ucYonluBirlestir", "tekilTabanAyarla", "tekilTabanOku", "tekilYaz", "bilesikNetKayip", "tekilGoruntuOzeti", "tekilGoruntuBirlestir",   // tek parça tablo birleştirme (v1.725.0)
  "supabaseIstek", "supabaseSilBilesik", "supabasePostParcali", "postParcalari", "supabaseTabloEsitle", "tabloBaslangicTam", "tabloBaslangicBekleyen", "tabloFarki", "bekleyenKayitEkle", "bekleyenKayitlariOku", "bekleyenKayitlariTabanaUygula", "yereliBulutlaBirlestir", "surumleriYukle", "kayipHammaddeler", "kayipHammaddeKarti", "derinBirlestir", "tanimKodlariniOnar",   // bekleyen kayıt defteri (v1.556.0)
  "tanimlariBirlestir", "kayipModelRenkleri", "renkTanimiBul",   // tanım birleştirme (v1.552.0)
  "urunMaliyetHesabi", "maliyetOnayDurumu", "maliyetOnayKaydi",   // maliyet OK (v1.551.0)
  "fiyatListesiKaynaklari", "fiyatListesiGorseli", "fiyatSonDegisiklik", "urunKaynakFiyati", "fiyatDonustur", "fiyatListesiYaz", "fiyatlariHedefBirime",   // fiyat listesi (v1.550.0)
  "copuBuda", "copKaliciSilinebilirMi", "topluSilmeDurumu", "listedenDusenler", "tanimdanDusenler", "gizliAlanlariAt", "tanimKaydiAdi", "arsivSatiriOzeti",   // çöp güvenliği (v1.549.0)
  "fiyatBul",   // fiyat çözümleme: cari/renk/beden kırılımı (18 Eylül)
  "useFisDefteriYazma",   // fiş defteri yazma kancası — bayat okuma senaryosu (22 Eylül)
  "karZararHesapla", "iscilikDefteri", "fisinDefteri", "hammaddeBirimFiyati", "mamulDeposuDurumu", "faturaKur", "faturaDogrula", "faturaEngelVarMi", "ublTrXml", "efaturaBirimKodu", "faturaNoBicimi", "sonrakiFaturaSirasi", "faturaSeriGecerliMi", "ettnUret", "efaturaVarsayilanSenaryo", "faturaTutarYaziyla", "faturaSatirlari", "tumFisleriTopla", "sonAlisMaliyeti", "aylarOnce", "gunKuru",      // işçilik yönü senaryosu: rapor işçiliği saymaya devam ediyor mu (22 Eylül)
  "useUretimSil", "useCopKutusu", "yazimiIzle", "tabloYaz", "copNiyetIsaretle", "copNiyetleriBekle", "copNiyetTazele", "copKayitDurumu", "copKaynakSilmeKapisi", "copIslevDurumu", "listeV2Gonder", "uretimSilGonder", "kuralReddiOku", "incelemeOku", "incelemeEkle", "incelemeSil", "incelemedekiSatirlar", "incelemeKarsilastirmasi", "bekleyenKalemleriBirlestir", "bulutHatasiAciklamasi", "fazlaTeslimKalemleri", "fazlaTeslimOnayiAl", "gunSonuBolumleri", "gunSonuMatris", "gunSonuHTML", "gunSonuExcel", "fisKalemlerininKalani",   // F2 kalıcı ret (v1.744.0)   // yazma hatası senaryosu (22 Eylül, v1.410.0)
  "code128Cubuklar", "code128SatirdanCoz", "kameraKaresiCoz",   // kamera çözücüsü (22 Eylül)
  "fisYaz", "fisGeriAl",
  "stokYuvarla", "teslimRezervasyonHesapla", "oncekiRezervasyonsuzHesapla", "geriAlRezervasyonHesapla", "stokRezervasyonTuket", "rezervasyonTuket", "bedenMiktariSayi", "bedenMiktarlariSayi", "bedenMiktarlariToplami", "paraCevirGenel", "fisNoUret", "fiseAitCariHareketiMi",
  "HAREKET_GECMIS_SINIRI", "hesapBakiyesi", "defterKapsar", "kurSorusu", "kurUygula", "kurTersHesapla", "CEK_ISLEMLERI", "cekIzinliIslemler", "cekSilinebilirMi", "cekIslemUygula", "cekHareketKilidi", "cekEtkinGecmis", "cekIslemGeriAl", "cekSonIslemi", "cekOzeti", "cekIslemHareketiBul", "finansRaporSatirlari", "finansOzet", "cariYaslandirma", "finansUretimDegerleri", "finansDonemKarsilastir", "finansNakitAkisi", "finansMaliyetFarki", "finansCekDurumu", "uretimProsesAdimlari", "araProsesIdleri", "araProsesCiftleri", "gecmisRenkEslesmeleri", "gecmisRenkOnerisi", "receteSatirPozisyonRengi", "kdvOzeti", "kdvHesapla", "kalemKdvOrani", "urunKdvOrani", "varsayilanKdvOrani", "kdvAktifMi", "kuruslaYuvarla", "vergiNoNormal", "vknGecerliMi", "tcknGecerliMi", "vergiNoKontrol", "tcknKontrol", "ayniVergiNoluCariler", "vergiNoUyarilari", "vergiNoKaydedilecek", "urunRenksizMi", "urunBedensizMi", "rezervasyonKarsilama", "cekDurumGeriAl", "faturaTutarYaziyla", "sayiYaziyla", "tutarYaziyla", "cekIadeHareketi", "cekTahsilHesapHareketi", "hesabaHareketEkle", "mrpHesapla", "paraKoduna", "sonAlisFiyatlari", "surumDahaYeniMi", "whatsappNumarasi", "siparisMetinOzeti", "siparisWhatsappBaglantisi", "siparisCiktisiHTML", "raporHesapla", "raporSuz", "raporGrupla", "siparisRaporSatirlari", "SIPARIS_RAPOR_ALANLARI", "uretimAsamaDagilimi", "raporAra", "raporKolonAra", "raporSayiKosulu", "raporMatris", "eksiStokSebebi", "receteGerceklesmeEkle", "receteGerceklesmeDurumu", "receteGerceklesmeAnahtari", "esIkizleriBirlestir", "acilisFarklari", "acilisFisleriUret", "acilisAcigi", "copIcerikOzeti", "copHamMetin", "gorselleriAyir", "gorselleriBirlestir", "gorselFarki", "urunGorselleri", "veriBoyutu", "TABLO_SEMA", "satirlariEsitle", "degisiklikFarki", "degisiklikGoruldu", "degisiklikIcerikAyni", "kararliJson", "tabloIcerikAyni", "tabloIcerikFarki", "yazmaOturumuAyarla", "yazmaOturumuDurumu", "VERI_KILIDI", "tanimBekleyenTabanOku", "korunanAlanlariSuz", "korumaliYazOgesi", "korunanAltSutun", "siparisSezonSecenekleri", "siparisSezonlari", "urunDisSutunlariniKaydet", "degisimOzeti", "degisimMetni", "kayitDegisiklikleri", "yazmaGirisIpucu", "bulutYazmaEngeli", "tanimlarUzlastir", "tanimlariSunucudanTazele", "tanimlarTazeMi", "tanimlarBayatla", "tanimlarOkundu", "tanimBayatlikSebebi", "cihazKimligi", "yeniHareketleriDamgala", "yeniSiparisleriDamgala", "siparisKalemTedarikDurumu", "koliEtiketiIcerigi", "alaninTablolari", "DEGISIKLIK_TABLO_ALANI", "siparisOdemeOzeti", "hammaddeDurumu", "hammaddeDurumuToplu", "siparisHammaddeIhtiyaci", "uretimKalanIhtiyaci", "uretimGerceklesen", "ortakIhtiyacHesapla", "IHTIYAC_KAPSAM", "ihtiyacAnahtari", "ihtiyacNedenAyir", "ihtiyacNedenMetni", "koliStokDurumu", "pdfCiktiBelgesi", "depoKullanimi", "receteImzasi", "receteEksikleri", "receteOnayDurumu", "uretimReceteKapisi", "uretimReceteRenkEksigi", "satinAlinanMi", "cariRaporu", "cariRaporuHTML", "ekiKokeAc", "kayitaCevir", "veriTutarliligiDenetle", "siparisBaglariniCoz", "kasaAciklamaSade", "cariBakiyeleri", "cariVirmanDogrula", "cariVirmanHareketleri", "pesinOdemeYonuDuzelt", "defterdenEksikAlanlariTamamla", "ekranDuzeniCoz", "duzenTasi", "duzenSutunu", "duzenGenislikDegeri", "boyutAyariNormalle", "siparisIptalOzeti", "siparisIslemGormusMu", "isVermeIptalOzeti", "isVermeIptalBelirsizMi", "isVermeIptalPaketYokMu", "isVermeIptalHataMetni", "yetimSiparisBaglariniCoz",
  "stk2SahipliAnahtar", "stk2OturumKullanicisi", "stk2JetonSub", "oturumYaz", "firmaDepoKimligi",
  "ambalajUrunuMu", "ambalajDegiskenSatirMi", "ambalajRengiUygula", "receteRenkKapsamEksikleri",
  "ambalajRenkSecenekleri", "hareketYonu", "fisNoSiradaki", "fisOnEki", "tumFisNumaralari", "ibandanBanka", "bilinenSubeler", "BANKALAR", "code128Cubuklar", "barkodSvg", "parcaBarkoduUret", "barkodCoz",
  "KOD_HANE", "BARKOD_UZUNLUK", "kodMetni", "kodlariAta", "stokNoCakismalariniOnar", "cariKodlariAta", "cariKodMetni", "urunBarkoduKur", "hariciBarkodCoz", "hariciBarkodCakismasi", "hariciBarkodAyarla", "barkodTaninmamaSebebi", "urunBarkoduCoz", "varyantinBarkodu", "renkKoduBul", "bedenKoduBul", "barkodEksikleri", "imzaHesapla", "imzaBenzerligi", "gorselEslestir", "ozelKodGoc", "urunOzelKodAlanlari", "ozelKodCiftleri", "ozelKodMetni", "eslesenOzelKodlar", "ozelKodAlaniUyar", "ozelKodAlaniAdla", "ozelKodAlanlariniBirlestir", "ozelKodKapsamlari", "ozelKodKapsamYaz", "siradakiAdim", "dagitilmamis", "enBuyukUretimNo", "uretimAtamaEki", "uretimBolunmusMu", "uretimParcaKodlari", "stokDurumu", "rezervasyonKarsilama", "hammaddeRezervasyonDagit", "uretimKaynakEtiketi", "kaynakEtiketi",
  "bekleyenSahiplikKarari", "bekleyenDemetDoluAnahtarlar", "bekleyenDemetIcerikAnahtarlari", "bekleyenSahiplikUygula", "bekleyenGonderimKapaliMi", "bekleyenParkBildirimi", "bekleyenSahipOku", "yerelSahipSimdiki", "yerelUrunMaskele", "yerelCopMaskele",   // K1 bekleyen yazma sahipliği (1.744.926)
  "gunlukYedekKarari", "gunlukYedekSahibiHesapla", "gunlukYedekSahipligiUygula", "gunlukYedekleriCikistaTemizle", "gunlukYedekleriTemizle",   // günlük yedek sahibi (1.744.927)
  "kurtarmaKarari", "kurtarmaKopyasiGorunurMu", "kurtarmaKopyasiniKapat", "kurtarmaKopyasiniIndirVeDogrulat", "kurtarmaAcilisDuzelt", "kurtarmaDurumYaz", "kurtarmaDurumOku", "kurtarmaSahipKimligi", "gunlukYedekGorunurMu", "KURTARMA_ANAHTARI", "firmaDegistirVeYenile", "DEMO_FIRMA", "bekleyenDemetiDoluMu", "kurtarmaDurumunuOnar", "kurtarmaSiniflandir", "kurtarmaDurumunuDenetle", "kurtarmaKopyasiniYaz", "kurtarmaDurumGuncelle", "sahipsizKurtarmaDogrula", "kurtarmaDenetimSonucu", "_yerelFirma",   // kurtarma kopyası (1.744.928; 929)
  "siparisFiyatGizliMi", "siparisTipFiyatGorur", "siparisKalemToplami", "siparisOzetToplami", "siparisFiyatMetni", "kullaniciMaliGormeOzeti", "maskeliOkumaSifirla", "maskeliOkumaKullaniliyorMu", "_maskeliOkuma",   // 7b-2 sipariş fiyatı (v1.744.939)
  "eskiYolDonemAyarla", "eskiYolD1Kapali", "eskiYolFisiD1Engeli",   // E-8 eski yol D1 kapısı (v1.744.943)
  "maasDurumundanSerit", "maasYetkisizMi", "tanimGizliYolKumesi", "maasGizliMi", "araUcretGizliMi", "sablonIscilikGizliMi", "urunUcretGizliMi", "ucretYazabilirMi", "ucretGirdisi", "tanimYerelUcretMaskele", "tanimOgeUcretAt", "urunMaliyetHesabi", "finansMamulBirimDegeri", "sablonuUruneUygula", "stoktanReceteKopyala", "tanimUcretDegerleriniAt", "marjlaSatisFiyati", "maliyetOnayDurumu",   // 7a ücret / maaş (v1.744.955; 956: son üçü)
  "yerelMaliKarar", "maliParkSahibi", "_urunUcretDegeriVar", "_parkIcerikUcretTasiyorMu", "maliParkGeriKonurMu", "maliParkBirlestir", "maliParkBildirimi", "parkSurumleriniUygula", "rolSablonuIzinBirlestir", "rolYetkileriKur", "maliGormeOzeti", "maliAlanGizliMi", "maliTipGizliMi", "GIZLI_HUCRE", "urunKaynakFiyati", "fiyatListesiTablosu", "fiyatListesiKaynaklari", "MALI_YEREL_ANAHTARLAR",   // 7-0b-1 mali gizlilik (birim-mali-gizlilik)
];

// Varsayılan test her zaman güncel kaynak parçalarını alır; unutulmuş birleşik dosya sessiz eski-kod testi üretemez.
let kaynak = process.argv[2] ? fs.readFileSync(girdi, "utf8") : fs.readdirSync(path.join(KOK,"src"))
  .filter((f) => f.endsWith(".jsx")).sort().map((f) => fs.readFileSync(path.join(KOK,"src",f),"utf8")).join("");

// ---- import satırlarını sahtele ---------------------------------------------------------------
// lucide-react ve xlsx testte hiç çizilmiyor; her ikon adı için boş bir bileşen yeterli.
kaynak = kaynak.replace(/^import React[\s\S]*?from "react";/m,
  'const React = require("react");\n' +
  'const { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } = React;');
kaynak = kaynak.replace(/^import \{ createPortal \} from "react-dom";/m, 'const { createPortal } = require("react-dom");');
// XLSX sahte: dosya yazmıyor, ama `raporExcelAktar` çağrılabilsin (çıktı `window.__sonRaporExcel`e düşüyor).
kaynak = kaynak.replace(/^import \* as XLSX from "xlsx";/m, "const XLSX = { utils: { book_new: () => ({}), aoa_to_sheet: (a) => a, json_to_sheet: (a) => a, book_append_sheet: (wb, sh, ad) => { (wb.__sayfalar = wb.__sayfalar || {})[ad] = sh; } }, writeFile: (wb, ad) => { globalThis.__sonExcel = { ad, sayfalar: wb.__sayfalar || {} }; } };");
kaynak = kaynak.replace(/^import \{[\s\S]*?\} from "lucide-react";/m, (blok) => {
  // İçeride yorum satırları var; ayıklanmazsa yorum metni "ikon adı" sanılıp bozuk kod üretiliyor.
  const adlar = blok.match(/\{([\s\S]*?)\}/)[1]
    .replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "")
    .split(",").map((a) => a.trim().split(" as ").pop().trim())
    .filter((a) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(a));
  // İkonlar testte GÖRÜNÜR bir öğe olarak çiziliyor: yalnızca ikon taşıyan düğmelerin metni boş
  // kalıyor ve Playwright'ta bulunamıyorlardı. `data-ikon` ile her düğme adıyla seçilebilir.
  return adlar.map((a) => `const ${a} = (p) => React.createElement("i", { "data-ikon": "${a}" });`).join(" ");
});
kaynak = kaynak.replace(/export default function AtolyeERP/, "function AtolyeERP");

kaynak += `\nmodule.exports = { AtolyeERP, ${DISA_AKTAR
  .filter((ad) => new RegExp(`(function|const|let)\\s+${ad}\\b`).test(kaynak))
  .join(", ")} };\n`;

const cevrildi = ts.transpileModule(kaynak, {
  compilerOptions: {
    jsx: ts.JsxEmit.React,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
    removeComments: false,
  },
  fileName: "erp.jsx",
});

// Tarayıcı nesneleri Node'da yok; saf fonksiyonları çağırmak için asgari kalıplar yeterli.
const KALIP = `
globalThis.window = globalThis.window || globalThis;
globalThis.document = globalThis.document || { getElementById: () => null, createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), head: { appendChild() {} }, body: { appendChild() {} } };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
globalThis.fetch = globalThis.fetch || (() => Promise.reject(new Error("ağ kapalı")));
globalThis.window.storage = globalThis.window.storage || {
  get: async () => { throw new Error("bulunamadı"); }, set: async () => ({}), delete: async () => ({}), list: async () => ({ keys: [] }),
};
`;

fs.writeFileSync(cikti, KALIP + cevrildi.outputText, "utf8");
console.log(`Derlendi: ${path.relative(KOK, cikti)}  (${(fs.statSync(cikti).size / 1024).toFixed(0)} KB)`);
