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
};
// Okumada sunucunun satır başına verdiği gizli alan listesi (sütun `gizli_alanlar` → 045 `alanAdi` → `gizliAlanlar`). Öğeler DB sütun
// adı ("alis_fiyati"), uygulama alanı ("alisFiyati") ya da "ek.<anahtar>" olabilir — üçü de aynı alanı gösterir.
const GIZLI_ALAN_ADI = "gizliAlanlar";
// Korumalı yazma işlevi bulunan ana tablolar (sunucudaki izin listesiyle AYNI — M7-0a `korumali_yaz`).
const KORUMALI_YAZ_TABLOLARI = new Set(["urunler", "cariler", "uretim"]);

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
function korunanAlanlariSuz(ad, kayit, satir) {
  const tanim = YAZMA_KORUNAN_ALANLAR[ad];
  if (!tanim || !satir) return { satir, dusenKolon: [], dusenEk: [] };
  const gizli = gizliAlanKumesi(kayit);
  const s = { ...satir };
  const dusenKolon = [];
  const dusenEk = [];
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
  const ekSil = Object.keys(eskiEk).filter((a) => !(a in yeniEk) && !korunanEk.has(a) && a !== GIZLI_ALAN_ADI);
  const ekYama = { ...yeniEk };
  if (yazimKimligi && typeof YAZIM_KIMLIK_ALANI !== "undefined") ekYama[YAZIM_KIMLIK_ALANI] = yazimKimligi;
  const o = { alanlar };
  if (kosulSurum != null) o.kosul_surum = kosulSurum;
  if (Object.keys(ekYama).length) o.ek_yama = ekYama;
  if (ekSil.length) o.ek_sil = ekSil;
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
