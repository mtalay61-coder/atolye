// =============================================================================================================
// 7-0a YAZMA KORUMASI (v1.744.923 — YALNIZ YEREL; sunucu paketi stok-v2/model2/M7-0a-yazma-korumasi.sql, tasarım 239)
// =============================================================================================================
// NEDEN: mali görünürlük daraltılınca (7-0b) yetkisiz kullanıcının okuduğu satırda fiyat / ücret alanları OLMAYACAK. Bugünkü yazma
// katmanı eksik alanı varsayılanla doldurup (`u.alisFiyati || 0`, `k.birimFiyat || 0`, `a.tamirUcret || 0`) ya da `ek`i bütün olarak
// değiştirip gönderiyor: stokçunun mali olmayan her düzenlemesi buluttaki fiyatı 0'a / boşa çekerdi. 7-0a veri kaybı ölçümü
// (test/inceleme/g70a-veri-kaybi-sonuc.txt) bunu 54 senaryoda 7 kayıpla gösterdi.
//
// KARARLAR (kullanıcı, 238/239 — K-10, K-13, "ek teknik sınır"):
//   · Gönderilmeyen ya da açıkça "gizli" işaretli alan KORUNUR; boş / null otomatik gizli sayılmaz (yetkili kullanıcı gerçekten temizleyebilir).
//   · Gizli alan listesi (`gizliAlanlar`, sunucunun okuma yanıtında satır başına) istemcide AYRI tutulur; yazma yüküne GİRMEZ
//     (035 `semaDisiAlanlar` onu `ek`e koymaz). Sunucu bu beyanı yetki yerine KULLANMAZ: alan yüke hiç girmez, liste de gitmez.
//   · Sunucu "gönderilmedi" ile "açık null"ı ayırabilmeli. Normal PATCH / upsert bunu `ek` içinde ayıramaz (`ek` bütün yazılır), bu yüzden
//     korunan alanı olan ana tablolar alan bilgisini taşıyan kontrollü yazma işleviyle (`korumali_yaz`) gider: yalnız gönderilen sütunlar
//     ve `ek`te yalnız gönderilen anahtarlar (ek_yama) yazılır; silinecek `ek` anahtarı (ek_sil) AÇIKÇA listelenir. Tetikleyicinin bunu
//     kendiliğinden ayırt ettiği VARSAYILMAZ.
//   · Yeni yetki kuralı YOK (K-14): mevcut düzenleme korumaları (b3a2 — KR040) aynen çalışır; yetkisiz değişiklik reddedilir.
//
// NE YAPILMAZ: okuma hakları kapatılmaz, sunucu maskelemesi kurulmaz (7-0b, tablo bazında, ayrı onay); eski istemcilerin yazması
// engellenmez (K-12 — maskeleme eski istemciler kapandıktan sonra açılabilir: eski istemci maskeli satırı yazarsa yine kayıp olur).
//
// KORUNAN ALANLAR: DB sütun adı → uygulama alanı; `ek` anahtarları uygulamada kök alan olarak yaşar (045 `ekiKokeAc`). Alt tablolar
// `<ana>::<alt>` adıyla (040 fark belleği adlarıyla aynı). Liste 238 §2 envanterinden; yeni mali alan eklenirse BURAYA da eklenir.
const YAZMA_KORUNAN_ALANLAR = {
  urunler: {
    kolon: { alis_fiyati: "alisFiyati", satis_fiyati: "satisFiyati", fiyat_kurallari: "fiyatKurallari", proses_ucretleri: "prosesUcretleri" },
    ek: ["araProsesUcretleri"],
  },
  cariler: { kolon: { fiyat_grubu: "fiyatGrubu" }, ek: ["fiyatGrubuId"] },
  uretim: { kolon: {}, ek: ["bolumTahakkuklari", "prosesUcretleri"] },
  // Alt tablolar: süzgeç 035 `cikar` içinde (`korunanAltSutun`); buradaki liste 040'ın REST paketlemesi (null'la tamamlanmasın) içindir.
  "siparisler::siparis_kalemleri": { kolon: { fiyat: "birimFiyat" }, ek: [] },
  "uretim::uretim_atamalari": { kolon: { tamir_ucret: "tamirUcret" }, ek: [] },
  // Cari hareketi (934, k11): tutar yok / gizliyse 035 sütunu çıkarır; REST toplu yazımı (040 `supabasePostParcali`) onu null'la
  // TAMAMLAMASIN (null = "açıkça boş" olurdu). Mali `ek` anahtarları 035 `CARI_HAREKET_MALI_EK`.
  "cariler::cari_hareketleri": { kolon: { tutar: "tutar" }, ek: ["birimFiyat", "hamBirimFiyat", "matrah", "kdvOrani", "kdvTutari", "hesapTutar"] },
};
// Okumada sunucunun satır başına verdiği gizli alan listesi (sütun `gizli_alanlar` → 045 `alanAdi` → `gizliAlanlar`). Öğeler DB sütun
// adı ("alis_fiyati"), uygulama alanı ("alisFiyati") ya da "ek.<anahtar>" olabilir — üçü de aynı alanı gösterir.
const GIZLI_ALAN_ADI = "gizliAlanlar";
// Korumalı yazma işlevi bulunan ana tablolar (sunucudaki izin listesiyle AYNI — M7-0a `korumali_yaz`).
const KORUMALI_YAZ_TABLOLARI = new Set(["urunler", "cariler", "uretim"]);

// DIŞA AKTARIM / GÖSTERİM (7-0b-1, 240 §9.1 "gizli ≠ 0 ≠ boş"): bu kayıtta fiyat alanı bu kullanıcıya GİZLİ mi? Sunucu (urunler_oku /
// cop_oku) gizli değeri kaldırır ve `gizliAlanlar` listesine yazar. Liste kısmi işaret de taşır: "fiyat_kurallari[Alış]" = alış kuralları
// gizli, satışlar görünür. `tip`: "Alış" / "Satış" (kural ya da kaynak tipi). Gizliyse hücreye `GIZLI_HUCRE` yazılır, 0 ya da boş YAZILMAZ.
const GIZLI_HUCRE = "gizli";
const MALI_DB_ADI = { alisFiyati: "alis_fiyati", satisFiyati: "satis_fiyati", fiyatKurallari: "fiyat_kurallari" };
function maliAlanGizliMi(kayit, uygAlan, tip) {
  if (!kayit) return false;
  const g = gizliAlanKumesi(kayit);
  if (!g.size) return false;
  const db = MALI_DB_ADI[uygAlan] || uygAlan;
  if (g.has(db) || g.has(uygAlan) || g.has(`ek.${uygAlan}`)) return true;
  return !!tip && (g.has(`${db}[${tip}]`) || g.has(`ek.${uygAlan}[${tip}]`) || g.has(`${uygAlan}[${tip}]`));
}
function maliTipGizliMi(kayit, tip) {
  return maliAlanGizliMi(kayit, tip === "Alış" ? "alisFiyati" : "satisFiyati") || maliAlanGizliMi(kayit, "fiyatKurallari", tip);
}

function gizliAlanKumesi(kayit) {
  const l = kayit && kayit[GIZLI_ALAN_ADI];
  return new Set(Array.isArray(l) ? l.map(String) : []);
}
// Bu kayıtta korunan alan "gönderilmez" mi? Uygulama alanı YOKSA (undefined — okunmadı / maskelendi) ya da sunucu gizli dediyse evet.
// null / 0 / "" GÖNDERİLİR: yetkili kullanıcının açık temizlemesidir (karar: boş otomatik gizli sayılmaz).
function korunanGonderilmezMi(kayit, uygAlan, dbAd, gizli) {
  if (!kayit || kayit[uygAlan] === undefined) return true;
  const g = gizli || gizliAlanKumesi(kayit);
  return g.has(dbAd) || g.has(uygAlan) || g.has(`ek.${uygAlan}`);
}

// Saf: şema satırından (035 `satir` / `cikar` çıktısı) gönderilmeyecek korunan sütunları ve `ek` anahtarlarını çıkarır. Döner
// { satir, dusenKolon[], dusenEk[] }. Girdi satırı DEĞİŞTİRİLMEZ. Korunan alanı olmayan tablo / kayıtta satır aynen döner.
// 961 (M13, 19 Aralık — okuma yetkisi): sunucu satırı modül görüntüleme yetkisine göre DARALTIR (cariler: telefon / vergi_no / adres / resim,
// siparisler: musteri_kodu / not_metni; ikisinde `ek`in bir kısmı) ve kaldırdığı alanı `gizli_alanlar`a yazar. Şema satırı (035) bu alanları
// `|| null` ile doldurduğundan yük onları NULL diye gönderip sunucudaki değeri silerdi. Kural tablo listesinden bağımsızdır: satırın
// `gizliAlanlar`ında DB adıyla geçen sütun yüke GİRMEZ. "ek" geçiyorsa elimizdeki `ek` eksiktir: korumalı yazmada (`korumali_yaz`, ek_yama)
// yalnız görünen anahtarlar yazılır ve hiçbir anahtar silinmez (`korumaliYazOgesi`); düz PATCH / POST `ek`i bütün yazdığından `ek` yükten
// tümüyle çıkar (040 yazım kimliğini de eklemez). Sunucu ayrıca görmediği alanı değiştiren yazmayı reddeder (M1301 / M1302) — ikinci kat.
function gizliEkVarMi(kayit) { return gizliAlanKumesi(kayit).has("ek"); }
function korunanAlanlariSuz(ad, kayit, satir) {
  const genel = gizliSutunlariSuz(ad, kayit, satir);
  const tanim = YAZMA_KORUNAN_ALANLAR[ad];
  if (!tanim || !genel.satir) return genel;
  const gizli = gizliAlanKumesi(kayit);
  const s = { ...genel.satir };
  const dusenKolon = [...genel.dusenKolon];
  const dusenEk = [...genel.dusenEk];
  Object.entries(tanim.kolon || {}).forEach(([db, uyg]) => {
    if (db in s && korunanGonderilmezMi(kayit, uyg, db, gizli)) { delete s[db]; dusenKolon.push(db); }
  });
  if (s.ek && typeof s.ek === "object" && !Array.isArray(s.ek)) {
    let ek = null;
    (tanim.ek || []).forEach((a) => {
      if (korunanGonderilmezMi(kayit, a, `ek.${a}`, gizli)) {
        if (a in s.ek) { if (!ek) ek = { ...s.ek }; delete ek[a]; }
        dusenEk.push(a);
      }
    });
    if (ek) s.ek = ek;
  } else (tanim.ek || []).forEach((a) => { if (korunanGonderilmezMi(kayit, a, `ek.${a}`, gizli)) dusenEk.push(a); });
  return { satir: s, dusenKolon, dusenEk };
}

// Saf: yukarıdaki genel kural (yalnız ana tablolar — alt tablo adı "<ana>::<alt>"). Gizli işaretli sütun düşer; "ek" işaretliyse korumalı
// yazma tablosunda `ek` kalır (ek_yama yalnız gönderilen anahtarı yazar), öteki tabloda `ek` düşer.
// 961: kayıt `ek`i gizli VE tablo düz PATCH / POST ile yazılıyor (korumalı yazma dışı: siparisler) mı? O zaman yazım kimliği `ek`e
// eklenmez — `ek` bütün olarak yazılır, {__yz} gizli anahtarları silerdi. Korumalı yazma tablolarında kimlik `ek_yama` ile birleşir, zararsız.
function gizliEkDuzYazma(tablo, kayit) { return gizliEkVarMi(kayit) && !KORUMALI_YAZ_TABLOLARI.has(tablo); }

function gizliSutunlariSuz(ad, kayit, satir) {
  const g = gizliAlanKumesi(kayit);
  if (!satir || !g.size || String(ad).includes("::")) return { satir, dusenKolon: [], dusenEk: [] };
  const s = { ...satir };
  const dusenKolon = [];
  const dusenEk = [];
  Object.keys(s).forEach((k) => {
    if (k === "id" || k === "surum" || k === "ek" || !g.has(k)) return;
    delete s[k]; dusenKolon.push(k);
  });
  if (g.has("ek") && "ek" in s && !KORUMALI_YAZ_TABLOLARI.has(ad)) { delete s.ek; dusenEk.push("*"); }
  return { satir: s, dusenKolon, dusenEk };
}

// Alt kayıt satırının korunan sütunu (035 `cikar` içinde): alan kayıtta varsa ve gizli değilse { [dbAd]: değer }, yoksa {} — sütun satıra
// HİÇ girmez. Merkezde olması bilinçli: aynı satır REST'e, köprüye (alt_yaz yalnız gelen sütunu yazar), fis_kes / plan / teslim yüklerine
// ve fark belleğinin tabanına (025 `tabloBaslangicTam`, 078 `fisKesTabaniKur`) gider — hepsi aynı kuralı görür, taban ile yük ayrışmaz.
function korunanAltSutun(kaynak, uygAlan, dbAd, deger) {
  return korunanGonderilmezMi(kaynak, uygAlan, dbAd) ? {} : { [dbAd]: deger };
}

// Korumalı yazma işlevine gidecek öğe (M7-0a `korumali_yaz` biçimi): { alanlar, kosul_surum?, ek_yama?, ek_sil? }.
//   · alanlar: süzülmüş satır, `ek`siz (sunucu `ek`i bütün olarak kabul etmez — KR164).
//   · ek_yama: süzülmüş `ek` (+ yazım kimliği). Yalnız buradaki anahtarlar yazılır; değeri null olan anahtar silinir (açık temizleme).
//   · ek_sil: ÖNCEKİ hâlin `ek`inde olup yenisinde olmayan anahtarlar (kullanıcı alanı kaldırdı) — KORUNAN anahtarlar HARİÇ: korunan
//     anahtarın yokluğu "gönderilmedi"dir, silme değil. Önceki hâl bilinmiyorsa (fark belleği yok) hiçbir anahtar silinmez.
// Saf; `oncekiSatir` 035 `satir(önceki kayıt)` çıktısı (ya da null).
function korumaliYazOgesi(tablo, kayit, satir, oncekiSatir, kosulSurum, yazimKimligi) {
  const { satir: suzulmus } = korunanAlanlariSuz(tablo, kayit, satir);
  const { ek, ...alanlar } = suzulmus;
  const korunanEk = new Set(((YAZMA_KORUNAN_ALANLAR[tablo] || {}).ek) || []);
  const yeniEk = ek && typeof ek === "object" && !Array.isArray(ek) ? ek : {};
  const eskiEk = oncekiSatir && oncekiSatir.ek && typeof oncekiSatir.ek === "object" ? oncekiSatir.ek : {};
  // 961 (M13): `ek` sunucuda daraltılmış okunduysa eksik anahtar "gizli"dir, silme DEĞİL — hiçbir anahtar silinmez.
  const ekSil = gizliEkVarMi(kayit) ? [] : Object.keys(eskiEk).filter((a) => !(a in yeniEk) && !korunanEk.has(a) && a !== GIZLI_ALAN_ADI);
  const ekYama = { ...yeniEk };
  if (yazimKimligi && typeof YAZIM_KIMLIK_ALANI !== "undefined") ekYama[YAZIM_KIMLIK_ALANI] = yazimKimligi;
  const o = { alanlar };
  if (kosulSurum != null) o.kosul_surum = kosulSurum;
  if (Object.keys(ekYama).length) o.ek_yama = ekYama;
  if (ekSil.length) o.ek_sil = ekSil;
  // SÜRÜMSÜZ ÖĞE + BİLİNEN ÖNCEKİ HÂL → ALAN DÜZEYİNDE YAZMA (7-0a tamamlama, kullanıcı 15 Aralık: "bayat mali yazma güncel fiyatı
  // ezmemeli"). Sürümü bilinmeyen kayıt (040 `yeniler`: fark belleği sürümü tutmuyor) sunucuda koşulsuz yazılıyordu; iki istemci yarışında
  // (test/inceleme/g70c) bayat istemcinin TAM satırı başkasının yeni adını / güncel fiyatını eziyordu. Artık sunucuya hangi sütunun /
  // `ek` anahtarının DEĞİŞTİĞİ (`degisen`, `ek_degisen`) ve bu cihazın dayandığı ESKİ değeri (`beklenen`, `ek_beklenen`) gider; sunucu
  // (M7-0a) güncel değer eskiyle aynıysa yazar, yeniyle aynıysa dokunmaz (yanıt kaybı / ikinci gönderim yan etkisiz), ikisi de değilse
  // satırı yazmaz ve kimlik döndürmez → 040 çakışma yolu. `alanlar` yine TAMDIR: satır sunucuda yoksa ekleme onunla yapılır.
  // Önceki hâl bilinmiyorsa (gerçekten yeni kayıt ya da fark belleği sıfırlanmış) aday listesi gönderilmez — sunucu gönderilen sütunu
  // yazar (eski kural; sınır, 239 §6.8: fark belleğinin sıfırlandığı yollar tam tablo yollarıdır ve gizlilik geçişinde kapalı — 036 aşağıda).
  if (kosulSurum == null && oncekiSatir) {
    const ayni = (a, b) => satirIcerikAyni({ d: a }, { d: b });
    const degisen = Object.keys(alanlar).filter((k) => k !== "id" && !ayni(alanlar[k], oncekiSatir[k]));
    o.degisen = degisen;
    o.beklenen = Object.fromEntries(degisen.map((k) => [k, oncekiSatir[k] === undefined ? null : oncekiSatir[k]]));
    const ekDegisen = Object.keys(yeniEk).filter((a) => a !== YAZIM_KIMLIK_ALANI && !ayni(yeniEk[a], eskiEk[a]));
    o.ek_degisen = ekDegisen;
    o.ek_beklenen = Object.fromEntries([...ekDegisen, ...ekSil].map((a) => [a, eskiEk[a] === undefined ? null : eskiEk[a]]));
  }
  return o;
}

// Korumalı yazma işlevi bu sunucuda var mı? null = bilinmiyor (ilk çağrıda öğrenilir), false = yok (oturum boyunca eski yol).
let _korumaliYazVar = null;
function korumaliYazIslevYokMu(e) {
  return /Supabase 404|PGRST202|Could not find the function|42883/i.test(String((e && e.message) || ""));
}
// Eski yola düşüş (işlev kurulmamış sunucu): süzülmüş satır PATCH / POST ile gider. PATCH gönderilmeyen SÜTUNA dokunmaz, ama `ek`i
// bütün olarak değiştirir. Sunucu satırı gizli dediyse (`gizliAlanlar` dolu — maskeleme kurulmuş demektir) ve `ek`ten korunan anahtar
// düştüyse eski yol o anahtarı SİLERDİ: yazma durur (bekleyen deftere girer), kayıp yerine görünür hata. Maskelenmemiş sunucuda
// (bugün) korunan `ek` anahtarının yokluğu gerçekten yokluktur; eski yol bugünkü davranıştır.
function eskiYolKorunanEkKaybiVarMi(tablo, kayit) {
  if (!kayit || !gizliAlanKumesi(kayit).size) return false;
  const tanim = YAZMA_KORUNAN_ALANLAR[tablo];
  if (!tanim) return false;
  const g = gizliAlanKumesi(kayit);
  return (tanim.ek || []).some((a) => g.has(a) || g.has(`ek.${a}`));
}

// =============================================================================================================
// MASKELEME SÖZLEŞMESİ + TAM TABLO YOLLARI (7-0a tamamlama — kullanıcı 15 Aralık)
// =============================================================================================================
// SÖZLEŞME (7-0b sunucu maskelemesinin uyması gereken biçim; bugün hiçbir okuma maskelenmiyor):
//   · Gizli değer ÇIPLAK `null` olarak DÖNMEZ. Alan yanıttan KALDIRILIR ve satır `gizli_alanlar` listesini taşır (045 `kayitaCevir` →
//     `gizliAlanlar`). Tanımlar'da (tek satır jsonb) gizlenen anahtar kaldırılır ve `veri.__gizliAlanlar` (yol listesi, ör.
//     "bolumler[<id>].personel[<cariId>].maas") eklenir.
//   · Gerçek `null` YALNIZ açık temizleme anlamına gelir (yetkili kullanıcının boşaltması) ve yazılır. Listesiz null'u istemci gizli
//     SAYMAZ (g70a/g70b "gizliNull" biçimi: listeli null korunur, listesiz null açık temizlemedir) — bu yüzden sunucu gizli alanı null
//     diye döndürürse veri kaybı sözleşme ihlalidir, istemci ayırt edemez. g70a'daki üç "null'lı maske" satırı bu sözleşmeye bağlı
//     İSTİSNADIR ("korundu" değil).
//   · Listesiz eksik alan ("eksik" biçimi) yazma yolunda korunur (gönderilmez) ama aşağıdaki tam tablo kapısı onu GÖREMEZ: sözleşme
//     listeyi zorunlu tutar.
// TAM TABLO YOLLARI normal kayıttan AYRIDIR: yedekten geri yükleme (093), veritabanı sıfırlama (100), arşiv görüntüsüne dönüş (130),
// birleştirmesiz tekil yazma (030 `birlestirme: false`) ve toplu silme izniyle tablo yazma (040 `topluSilmeIzni`). Bunlar bir tablonun
// tamamını elindeki kopyayla değiştirir; maskeli bir oturumun kopyası gizli alanları TAŞIMAZ (ya da eski yedekteki değeri taşır), satır
// silme / anahtarsız `ek` yazımı gizli değeri yok edebilir. Bu yollar için yazma koruması (korumali_yaz alan düzeyi) yeterli DEĞİL ve
// sunucu tarafı kapanış henüz yok (239 §7-0b önkoşulu). Karar (kullanıcı): "Koruma hazır değilse gizlilik geçişinde bu yollar açıkça
// kapalı kalsın." Kapı: bu oturumda sunucu herhangi bir kayıtta gizli alan bildirdiyse ya da işlenecek veri gizli işaret taşıyorsa yol
// REDDEDİLİR (KR165, hiçbir şey yazılmaz). Bugün (maskeleme yok) hiçbir işaret gelmez: davranış değişmez.
let _gizlilikGoruldu = false;
function gizlilikGorulduIsaretle() { _gizlilikGoruldu = true; }
function gizlilikEtkinMi() { return _gizlilikGoruldu; }
function gizlilikSifirla() { _gizlilikGoruldu = false; }   // sınama ve oturum değişimi içindir
// Verinin herhangi bir yerinde gizlilik işareti var mı (kayıt `gizliAlanlar` / `gizli_alanlar` dolu, Tanımlar `__gizliAlanlar` dolu).
// Derinlik sınırlı (yedek dosyası: tablo → kayıt → alt kayıt); büyük yedekte de doğrusal.
function veriGizliIsaretliMi(v, derinlik = 0) {
  if (!v || typeof v !== "object" || derinlik > 4) return false;
  if (Array.isArray(v)) return v.some((x) => veriGizliIsaretliMi(x, derinlik + 1));
  const dolu = (l) => Array.isArray(l) && l.length > 0;
  if (dolu(v[GIZLI_ALAN_ADI]) || dolu(v.gizli_alanlar) || dolu(v.__gizliAlanlar)) return true;
  return Object.keys(v).some((k) => v[k] && typeof v[k] === "object" && veriGizliIsaretliMi(v[k], derinlik + 1));
}
const TAM_TABLO_YOL_ADI = { yedek: "Yedekten geri yükleme", sifirlama: "Veritabanı sıfırlama", arsivDonusu: "Arşiv görüntüsüne dönüş",
  birlestirmesiz: "Birleştirmesiz tablo yazması", topluSilme: "Toplu silme izinli tablo yazması" };
// Döner null (yol açık) ya da Error (KR165). Çağıran hatayı kullanıcıya gösterir ve HİÇBİR ŞEY yazmaz.
function tamTabloYoluEngeli(yol, ...veriler) {
  if (!gizlilikEtkinMi() && !veriler.some((v) => veriGizliIsaretliMi(v))) return null;
  const e = new Error(`${TAM_TABLO_YOL_ADI[yol] || yol} mali gizlilik geçişinde kapalı: bu veride gizli (bu kullanıcıya gösterilmeyen) mali alanlar var `
    + `ve tam tablo yazması onları silebilir. Hiçbir şey değiştirilmedi. Bu işlem için yöneticinize başvurun. [KR165]`);
  e.kod = "KR165"; e.kaliciRet = true;
  return e;
}
