// HAMMADDE RENK / ÖLÇÜ KULLANIMI (v1.744.116 — tasarım 155, sunucu paketi 156).
// Kullanıcı (4 Aralık): "Hammadde baştan belirlensin, renk beden kullanımını onaylıyorum" · kilit: "kullanılmadıysa düzeltilebilir" ·
// ölçü: "her kart tek tür" · "'Standart' adına göre yasak koyma. Gerçek renk/ölçü kaydı ile renksiz/ölçüsüz durumunu kimlik ve kart
// yapısıyla ayır. Ad değişikliği davranışı değiştirmesin."
//
// Kart iki alan taşır (sunucuda `urunler` sütunu): `renkKullanimi` (renkli / renksiz) ve `olcuKullanimi` (olcusuz / beden / boyut).
// Boş = BELİRLENMEMİŞ eski kart: bugünkü davranış aynen sürer; hiçbir eski karta değer otomatik yazılmaz.
// Kural KİMLİK + KART YAPISIYLA: renkli kartın her varyantı bir renk KAYDINA bağlıdır (kaydın adı ne olursa olsun — adı "Standart" olan
// gerçek kayıt da renktir); renksiz kartta varyantın renk kaydı yoktur. Bu dosyadaki yardımcılar kaydın ADINA bakmaz.
// Sunucu son sözü söyler (KR120–125); istemci yalnız kullanıcıyı uygunsuz seçime hiç götürmemek için aynı kuralı uygular.
//
// ALAN YALNIZ TEK YOLDAN DEĞİŞİR: `hy_kart_kullanim_degistir` (sunucu işlevi). İstemci kartta GÖRDÜĞÜ değerleri de gönderir; sunucudaki
// değer başkaysa (başka cihaz değiştirmiş) KR124 döner. Olağan ürün yazması (toplu eşitleme) var olan kartta bu alanları değiştiremez —
// eski değeri tutan bayat cihaz yeni yapıyı geri çeviremez. Yeni kart açılırken alanlar ürünle birlikte yazılır.

const HY_RENK_SECENEKLERI = [
  { deger: "renkli", etiket: "Renkli", aciklama: "her stok kalemi bir renk kaydına bağlı (renk seçmeden giriş olmaz)" },
  { deger: "renksiz", etiket: "Renksiz", aciklama: "renk yok — tek renk tutulur, renk eklenemez" },
];
const HY_OLCU_SECENEKLERI = [
  { deger: "olcusuz", etiket: "Ölçüsüz", aciklama: "beden / boyut yok" },
  { deger: "beden", etiket: "Beden", aciklama: "yalnız Beden kayıtları" },
  { deger: "boyut", etiket: "Boyut", aciklama: "yalnız Boyut kayıtları" },
];

// Kartın belirlenmiş yapısı; mamul ya da belirlenmemiş kartta null (bugünkü davranış).
function hammaddeYapisi(urun) {
  if (!urun || urun.kategori === "Mamul") return null;
  const rk = urun.renkKullanimi || null, ok = urun.olcuKullanimi || null;
  return rk || ok ? { rk, ok } : null;
}
function hyEtiket(urun) {
  const y = hammaddeYapisi(urun);
  if (!y) return "Belirlenmemiş";
  const r = (HY_RENK_SECENEKLERI.find((s) => s.deger === y.rk) || {}).etiket || "renk belirlenmemiş";
  const o = (HY_OLCU_SECENEKLERI.find((s) => s.deger === y.ok) || {}).etiket || "ölçü belirlenmemiş";
  return `${r} · ${o}`;
}
// Kartta renk KAYDINA bağlı varyant açılabilir mi (renksiz kartta hayır).
function hyRenkliVaryantOlabilirMi(urun) { const y = hammaddeYapisi(urun); return !(y && y.rk === "renksiz"); }
// Kartta renk kaydı OLMAYAN varyant açılabilir mi (renkli kartta hayır).
function hyRenksizVaryantOlabilirMi(urun) { const y = hammaddeYapisi(urun); return !(y && y.rk === "renkli"); }
// Bu TÜRDEKİ (Beden / Boyut) ölçü kaydı kartta kullanılabilir mi. Belirlenmemiş kartta bugünkü gibi serbest.
function hyOlcuTuruUygunMu(urun, tur) {
  const y = hammaddeYapisi(urun);
  if (!y || !y.ok) return true;
  if (y.ok === "olcusuz") return false;
  return String(tur || "").toLocaleLowerCase("tr-TR") === y.ok;
}
// Ölçü kaydı OLMAYAN varyant açılabilir mi (beden / boyut kartında hayır).
function hyOlcusuzVaryantOlabilirMi(urun) { const y = hammaddeYapisi(urun); return !(y && (y.ok === "beden" || y.ok === "boyut")); }

// Varyant (renk kaydı kimliği, ölçü kaydının türü) kartın yapısına uyuyor mu — sunucu `hy_varyant_uygun`un eşi. Ad okunmaz.
// Döner: null (uyar) | kısa neden.
function hyVaryantUygunsuzlugu(urun, renkId, olcuTur, olcuId) {
  const y = hammaddeYapisi(urun);
  if (!y) return null;
  if (y.rk === "renksiz" && renkId) return "kart RENKSİZ, varyant bir renk kaydına bağlı";
  if (y.rk === "renkli" && !renkId) return "kart RENKLİ, varyantın renk kaydı yok";
  if (y.ok === "olcusuz" && olcuId) return "kart ÖLÇÜSÜZ, varyant bir ölçü kaydına bağlı";
  if ((y.ok === "beden" || y.ok === "boyut") && !olcuId) return `kart ${y.ok.toLocaleUpperCase("tr-TR")} kullanıyor, varyantın ölçü kaydı yok`;
  if ((y.ok === "beden" || y.ok === "boyut") && String(olcuTur || "").toLocaleLowerCase("tr-TR") !== y.ok) return `kart ${y.ok.toLocaleUpperCase("tr-TR")} kullanıyor, ölçünün türü ${olcuTur || "belirsiz"}`;
  return null;
}

// YENİ HAMMADDE FORMU: alanlar formdan çıkar. Ölçü kullanımı mevcut seçimden okunur ("beden/ölçü yok" işareti → ölçüsüz; değilse
// Ölçü Tipi Beden / Boyut). Renk kullanımı AYRI ve ZORUNLU seçimdir (varsayılanı yok: "Standart" ile açılan kartın renkli mi renksiz mi
// olduğu tahmin edilmez).
function hyFormAlanlari(form, bedensiz) {
  if (!form || form.kategori === "Mamul") return {};
  return {
    renkKullanimi: form.renkKullanimi || null,
    olcuKullanimi: bedensiz ? "olcusuz" : (form.olcuTipi === "Boyut" ? "boyut" : "beden"),
  };
}
// Form kaydedilebilir mi? Döner: null | kullanıcıya gösterilecek ileti.
function hyFormDenetle(form, bedensiz, selRenkler, selBedenler) {
  if (!form || form.kategori === "Mamul") return null;
  if (!form.renkKullanimi) return "Renk kullanımını seçin: Renkli ya da Renksiz (kart açıldıktan ve kullanıldıktan sonra değiştirilemez)";
  if (form.renkKullanimi === "renkli" && !(selRenkler || []).length) return "Renkli hammadde: en az bir renk seçin (renk seçilmeden renksiz kalem açılmaz)";
  if (form.renkKullanimi === "renksiz" && (selRenkler || []).length) return "Renksiz hammaddede renk seçilemez — seçilen renkleri çıkarın ya da Renkli'yi seçin";
  if (!bedensiz && !(selBedenler || []).length) {
    return `${form.olcuTipi === "Boyut" ? "Boyut" : "Beden"} kullanan hammadde: en az bir ${form.olcuTipi === "Boyut" ? "boyut" : "beden"} seçin ya da "beden/ölçü yok"u işaretleyin`;
  }
  return null;
}

// SUNUCU İLETİSİ: KR120–125 metni sunucudan Türkçe gelir; hatadan yalnız o cümle ayıklanır.
const HY_KODLARI = ["KR120", "KR121", "KR122", "KR123", "KR124", "KR125", "KR126"];
function hySunucuIletisi(hata) {
  const m = String((hata && hata.message) || hata || "");
  // Olağan yol: supabaseIstek KR kodlu yanıtı kuralReddiOku ile JSON'dan ÇÖZÜLMÜŞ iletiye çevirir ("<ileti> [KR121]", `kod` alanı).
  // Çözülmüş ileti kaçışsız tırnak içerir ("Sünger" hammaddesi …): aşağıdaki ham JSON taraması onu ilk tırnakta keserdi — senaryoda
  // ekranda yalnız "KR121:" kalıyordu (4 Aralık). Bu yüzden önce `kod` alanı; ham tarama yalnız JSON gövdesi metne gömülü gelirse.
  if (hata && HY_KODLARI.includes(hata.kod)) return { kod: hata.kod, metin: m.replace(/\s*\[KR\d{3}\]\s*$/, "").trim() };
  const kod = HY_KODLARI.find((k) => m.includes(`${k}: `));
  if (!kod) return null;
  // Yanıt gövdesi JSON (`"message":"KR124: \"BAYAT\" kartının …"`): metin kaçışsız ilk tırnağa kadar okunur. JSON dışında gelirse sonuna kadar.
  let i = m.indexOf(`${kod}: `), metin = "";
  for (; i < m.length; i++) {
    if (m[i] === "\\" && i + 1 < m.length) { metin += m[i + 1]; i++; continue; }
    if (m[i] === "\"") break;
    metin += m[i];
  }
  return { kod, metin: metin.trim() };
}
// Kartın renk / ölçü kullanımını belirle ya da düzelt — TEK yol. `urun`: ekranda görünen kart (eski değerler buradan).
// Döner: { renkKullanimi, olcuKullanimi } (sunucunun yazdığı). Hata: sunucu iletisiyle fırlatır (hySunucuIletisi ile okunur).
async function hyKartKullanimDegistir(urun, yeniRk, yeniOk) {
  const govde = {
    p_urun: urun.id, p_eski_renk: urun.renkKullanimi || "", p_eski_olcu: urun.olcuKullanimi || "",
    p_yeni_renk: yeniRk || "", p_yeni_olcu: yeniOk || "",
  };
  const r = await supabaseIstek("rpc/hy_kart_kullanim_degistir", { method: "POST", body: JSON.stringify(govde) });
  return { renkKullanimi: (r && r.renk_kullanimi) || null, olcuKullanimi: (r && r.olcu_kullanimi) || null };
}

// SUNUCU PAKETİ KURULU MU (156, `hy_surum`). Kurulu değilse `urunler`de sütun yok: alanı taşıyan ürün toplu yazmada BÜTÜN parçayı
// düşürürdü (PostgREST bilinmeyen sütun). Bu yüzden yeni kart alanlarla açılmadan HER SEFERİNDE sorulur (yanıt saklanmaz — paket sonradan
// kurulur ya da geri alınırsa sayfa yenilemeden doğru davranır; recetePaketiDenetle ile aynı ilke). Döner: true | false.
const HY_PAKET_YOK_ILETISI = "Renk / ölçü kullanımı BELİRLENEMEDİ: sunucuda hammadde renk / ölçü paketi (156) kurulu değil. Hiçbir şey kaydedilmedi; kart belirlenmemiş kalır ve bugünkü gibi çalışır.";
async function hyPaketKurulu() {
  try { return Number(await supabaseIstek("rpc/hy_surum")) >= 2; } catch (_) { return false; }
}

// KARTTA GÖSTERİM VE DÜZELTME (Stok kartı, varyant bölümünün başı). Belirlenmemiş kartta "Belirle", belirlenmişte "Düzelt" (sunucu kart
// kullanıldıysa KR121, varyantlar uymuyorsa KR122, başka cihaz değiştirdiyse KR124 ile reddeder; ileti olduğu gibi gösterilir).
// BAŞARIDA EKRAN SUNUCUDAN (v1.744.120). 1.744.118 başarıda `onUrunGuncelle` çağırıyordu: o OLAĞAN ürün yazmasıdır — işlevin UPDATE'i
// sürümü artırmışken (urunler_surum, 11→12) eski sürümle (11) ikinci PATCH gider, koşul tutmaz, "beklenen 11 · sunucuda 12 (muhtemelen
// bu bilgisayar)" çakışma şeridi çıkardı (canlı, 4 Aralık; yerelde gerçek PG ile yeniden üretildi). Artık ikinci yazma YOK: sunucunun
// yazdığı satır 100 `stokuSunucudanUygula` (= değişiklik yoklamasının `bulutDegisikligiUygula` yolu: state + fark tabanı + sürüm) ile
// ekrana gelir. Çakışma koruması (040 sürüm koşullu PATCH) olduğu gibi durur — yalnız bu cihazın kendisiyle çakışması kalktı.
//   • İşlev çağrısı bu cihazın urunler YAZMASI sayılır (030 `bulutYazmaBasladi/Bitti`): yoklama, sayaç artışını "Başka cihazdan
//     güncellendi" diye ayrıca tazelemez (12 sn erteler; ekran o arada zaten sunucu hâlinde).
//   • KR124 (kartı başka cihaz değiştirmiş): ileti aynen; ekran da sunucudaki hâle getirilir (bayat seçimle tekrar denenmesin).
//   • Ekran tazelenemezse değer yine SUNUCUDA kayıtlıdır; ileti nedenini söyler, yerel değişiklik ezilmez:
//       "bekleyen"   bu cihazın stok yazması yolda / gönderilmeyi bekliyor → ekran o yazma bitince yoklamayla gelir;
//       "okunamadi"  sunucu okuması düştü → okuma düzelince gelir (aşağıda `hyEkraniSonraAl`; yoklama da getirir).
const HY_EKRAN_ILETISI = {
  bekleyen: "sunucuda kaydedildi; ekranda, bu cihazın bekleyen stok yazması bitince güncellenecek",
  okunamadi: "sunucuda kaydedildi; ekran şu an güncellenemedi (sunucu okunamadı) — bağlantı düzelince kendiliğinden güncellenecek",
};
// Döner: "tamam" | "bekleyen" | "okunamadi".
async function hyEkraniSunucudanAl() {
  const f = typeof window !== "undefined" && window.__stokuSunucudanUygula;
  if (!f) return "okunamadi";
  try { return (await f()) ? "tamam" : "bekleyen"; }
  catch (e) { console.warn("Hammadde yapısı sonrası stok buluttan okunamadı:", e && e.message); return "okunamadi"; }
}
// TAZELENEMEDİYSE KENDİLİĞİNDEN YENİDEN DENENİR (v1.744.120, gerçek PG sınaması 8–9): bekleyen yazma gidince ya da okuma düzelince ekran
// sunucu hâline gelir — 3 sn'de bir, en çok 3 dk. Her deneme aynı korumadan geçer (yazma yolda / bekliyorsa dokunmaz). Değişiklik
// yoklaması da aynı yolla getirir; burada beklenmesinin nedeni: yoklama bu cihazın işlevle yaptığı değişikliği "Başka cihazdan
// güncellendi" diye bildiriyordu (sınama 8, ilk koşu). Sayfa başına tek döngü.
let _hyTazeleDongusu = null;
function hyEkraniSonraAl() {
  if (_hyTazeleDongusu) return;
  let n = 0;
  _hyTazeleDongusu = setInterval(async () => {
    n += 1;
    const r = await hyEkraniSunucudanAl();
    if (r === "tamam" || n >= 60) { clearInterval(_hyTazeleDongusu); _hyTazeleDongusu = null; }
  }, 3000);
}
// BU KARTTA GİTMEMİŞ YAZMA VAR MI (v1.744.120, gerçek PG sınaması 7). Kartın kendi değişikliği bekleyen defterdeyken (ya da yoldayken) işlev
// çağrılırsa sürüm sunucuda ilerler, bekleyen yazma ardından ESKİ sürümle gider → sahte çakışma şeridi, değişiklik o turda yazılmaz.
// Bu yüzden Belirle önce bekler (yoldaki yazma, en çok ~10 sn), kartın kaydı hâlâ gitmemişse HİÇBİR ŞEY göndermeden durur.
// Kapsam: ürün satırı (`bekleyen:kayitlar` urunler.ana[id]) ve kartın varyantları (anahtar `id|renk|beden` — işlev varyantları sunucudaki
// hâliyle denetler; gitmemiş varyant yapıyla çelişebilir). Başka kartın bekleyen yazması Belirle'yi durdurmaz (sürümü ayrı).
async function hyKartYazmasiGitmediMi(urunId) {
  const tablolar = typeof alaninTablolari === "function" ? alaninTablolari("stok") : ["urunler"];
  const yolda = () => tablolar.some((t) => (_bulutYoldakiYazma[t] || 0) > 0);
  for (let i = 0; i < 40 && yolda(); i += 1) await new Promise((r) => setTimeout(r, 250));
  if (yolda()) return true;
  const d = (bekleyenKayitlariOku().urunler) || {};
  if (d.ana && d.ana[urunId]) return true;
  return Object.values(d.cocuk || {}).some((alt) => Object.keys(alt || {}).some((k) => String(k).startsWith(`${urunId}|`)));
}
const hyBekleyenIletisi = (ad) => `"${ad}" kartında bu cihazın henüz buluta gitmemiş değişikliği var — renk / ölçü kullanımı BELİRLENMEDİ, hiçbir şey kaydedilmedi. Önce o değişiklik gitsin (bağlantıyı kontrol edin; üstteki şeritte "Yeniden dene"), sonra tekrar deneyin.`;
// PASİF VARYANTLAR (v1.744.124, sunucu paketi 162). Kullanıcı (4 Aralık, Sünger: renksiz / boyut, 4 MM ve 8 MM PASİF, stok 0, yalnız iptal
// edilmiş hareket; "Ölçüsüz" KR122 ile reddediliyordu, kartta "0 varyant" görünüyordu): "Kartta pasif varyantlar ve neden yapı değişikliğini
// engelledikleri görünür olsun." Pasif varyant kartın varyant listesinde YOK (yalnız etkinler); kimlik deposu (045, açılış / stok okuması)
// pasifleri de taşır. 162 kuruluysa sunucu her pasif için ENGELİ söyler (`hy_pasif_varyantlar`; NULL = serbest: stok 0, iptal edilmemiş
// hareket yok, açık rezervasyon yok, kartın verilmiş iş bağı yok → yapı denetiminde SAYILMAZ). 156'da (sürüm 2) her pasif sayılır.
// Uyum kuralı sunucunun `hy_varyant_uygun`unun eşi (ad okunmaz; ölçünün TÜRÜ okunur). Sunucu son sözü söyler.
function hyVaryantYapiyaUyumu(rk, ok, renkId, olcuId, olcuTur) {
  if (rk === "renksiz" && renkId) return "kart RENKSİZ, varyant bir renk kaydına bağlı";
  if (rk === "renkli" && !renkId) return "kart RENKLİ, varyantın renk kaydı yok";
  if (ok === "olcusuz" && olcuId) return "kart ÖLÇÜSÜZ, varyant bir ölçü kaydına bağlı";
  if ((ok === "beden" || ok === "boyut") && !olcuId) return `kart ${ok.toLocaleUpperCase("tr-TR")} kullanıyor, varyantın ölçü kaydı yok`;
  if ((ok === "beden" || ok === "boyut") && String(olcuTur || "").toLocaleLowerCase("tr-TR") !== ok) {
    return `kart ${ok.toLocaleUpperCase("tr-TR")} kullanıyor, varyantın ölçüsü ${olcuTur || "türsüz"}`;
  }
  return null;
}
const hyVaryantAdi = (v) => [v.renk, v.olcu].filter((x) => x && x !== "Standart").join(" / ") || "renksiz / ölçüsüz";
// Kimlik deposundan (sunucu bilgisi yokken): engel BİLİNMEZ (undefined).
function hyPasifVaryantlariYerel(urunId) {
  const l = (typeof KIMLIK_DEPOSU !== "undefined" && KIMLIK_DEPOSU.hazir && KIMLIK_DEPOSU.urun.get(urunId)) || [];
  return l.filter((k) => !k.aktif).map((k) => ({
    varyantId: k.varyantId, renkId: k.renkId, olcuId: k.olcuId, renk: k.renkId ? k.renkAd : null, olcu: k.olcuId ? k.olcuAd : null,
    olcuTur: k.olcuId ? k.olcuTur : null, iptalHareket: null, engel: undefined,
  }));
}
// Sunucudan (162): null = paket yok / okunamadı (yerel listeye dönülür).
async function hyPasifVaryantlariSunucu(urunId) {
  try {
    if (Number(await supabaseIstek("rpc/hy_surum")) < 3) return null;
    const r = await supabaseIstek("rpc/hy_pasif_varyantlar", { method: "POST", body: JSON.stringify({ p_urun: urunId }) });
    return Array.isArray(r) ? r : null;
  } catch (_) { return null; }
}
// Seçilen yapıya göre her pasifin durumu: "uyar" | "engel" (sayılır, değişikliği durdurur) | "serbest" (sayılmaz; ayrımı artık kullanılamaz).
function hyPasifDurumu(v, rk, ok, sunucuVar) {
  const uyum = rk && ok ? hyVaryantYapiyaUyumu(rk, ok, v.renkId, v.olcuId, v.olcuTur) : null;
  if (!uyum) return { durum: "uyar", uyum: null };
  if (!sunucuVar) return { durum: "engel", uyum, neden: "sunucu (156) pasif varyantları da sayar — pasif varyant istisnası (162) kurulu değil" };
  return v.engel ? { durum: "engel", uyum, neden: v.engel } : { durum: "serbest", uyum };
}
function HammaddePasifVaryantlar({ liste, sunucuVar, rk, ok, acik, onay, setOnay }) {
  if (!liste.length) return null;
  const durumlar = liste.map((v) => ({ v, ...hyPasifDurumu(v, rk, ok, sunucuVar) }));
  const serbestUymayan = durumlar.filter((d) => d.durum === "serbest");
  const renk = { uyar: "var(--erp-text-2)", engel: "var(--erp-danger, #b42318)", serbest: "var(--erp-warn)" };
  return (
    <div data-hy-pasif={liste.length} style={{ flexBasis: "100%", fontSize: 12, color: "var(--erp-text-2)", borderLeft: "3px solid var(--erp-border, #ddd)", paddingLeft: 8 }}>
      <div>
        <b>Pasif varyantlar ({liste.length}):</b> {liste.map(hyVaryantAdi).join(", ")} — kartın listesinde görünmez; kayıt ve iptal edilmiş
        geçmiş onlarda durur, silinmez.
      </div>
      {acik && rk && ok && durumlar.map((d) => (
        <div key={d.v.varyantId} data-hy-pasif-durum={d.durum} style={{ color: renk[d.durum] }}>
          • {hyVaryantAdi(d.v)}{d.v.iptalHareket != null ? ` · ${d.v.iptalHareket} iptal edilmiş hareket` : ""} —{" "}
          {d.durum === "uyar" && "seçilen yapıya uyuyor"}
          {d.durum === "engel" && <>seçilen yapıya uymuyor ({d.uyum}) ve <b>değişikliği ENGELLİYOR</b>: {d.neden}</>}
          {d.durum === "serbest" && <>seçilen yapıya uymuyor ({d.uyum}); stok 0, geçerli hareket / açık rezervasyon / verilmiş iş bağı yok —
            yapı denetiminde <b>sayılmaz</b>. Değişiklikten sonra yeniden açılamaz, eski fişi geri alınamaz.</>}
        </div>
      ))}
      {acik && serbestUymayan.length > 0 && (
        <label data-hy-pasif-uyari="1" style={{ display: "block", marginTop: 4, color: "var(--erp-warn)" }}>
          <input type="checkbox" data-hy-pasif-onay="1" checked={onay} onChange={(e) => setOnay(e.target.checked)} />{" "}
          Anladım: bu seçimle {serbestUymayan.map((d) => hyVaryantAdi(d.v)).join(", ")} ayrımı bu kartta artık KULLANILAMAZ. Bu yalnız teknik
          engeli kaldırır; işletme açısından doğru seçim olduğunu göstermez.
        </label>
      )}
    </div>
  );
}

function HammaddeYapiSatiri({ product, showToast }) {
  const [acik, setAcik] = useState(false);
  const [rk, setRk] = useState(product.renkKullanimi || "");
  const [ok, setOk] = useState(product.olcuKullanimi || "");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  // Pasif varyantlar: sunucu bilgisi (162) satır açılınca ve başarısız kayıttan sonra okunur; yoksa kimlik deposu (engel bilinmez).
  const [pasifSunucu, setPasifSunucu] = useState(null);
  const [pasifOnay, setPasifOnay] = useState(false);
  const urunId = product && product.id;
  const pasifOku = () => { if (urunId) hyPasifVaryantlariSunucu(urunId).then(setPasifSunucu); };
  useEffect(() => { if (acik) pasifOku(); else { setPasifSunucu(null); setPasifOnay(false); } }, [acik, urunId]);
  useEffect(() => { setPasifOnay(false); }, [rk, ok]);
  if (!product || product.kategori === "Mamul") return null;
  const y = hammaddeYapisi(product);
  const pasifListe = pasifSunucu || hyPasifVaryantlariYerel(product.id);
  const pasifSerbestUymayan = !!pasifSunucu && rk && ok && pasifListe.some((v) => hyPasifDurumu(v, rk, ok, true).durum === "serbest");
  async function kaydet() {
    if (!rk || !ok) { if (showToast) showToast("Renk ve ölçü kullanımının ikisi de seçilmeli"); return; }
    if (pasifSerbestUymayan && !pasifOnay) { if (showToast) showToast("Pasif varyantların ayrımı bu seçimle kullanılamaz hâle gelecek — önce altındaki \"Anladım\" kutusunu işaretleyin. Hiçbir şey kaydedilmedi."); return; }
    // Seçim BEKLEMEDEN ÖNCE alınır: paket sorusu sırasında kutu değişirse gönderilen, tıklanan an'ın seçimi olsun.
    const hedefRk = rk, hedefOk = ok;
    setGonderiliyor(true);
    try {
      // PAKET YOKSA AÇIK NEDENLE DUR (4 Aralık, kullanıcı: "Belirle açık nedenle dursun; kaydedilmiş gibi görünmesin"). İşlev çağrılmadan
      // önce sorulur; ekran ve yerel kart DEĞİŞMEZ (sunucu işlevi çağrılmaz), seçim kutuları açık kalır.
      if (!(await hyPaketKurulu())) { if (showToast) showToast(HY_PAKET_YOK_ILETISI); return; }
      if (await hyKartYazmasiGitmediMi(product.id)) { if (showToast) showToast(hyBekleyenIletisi(product.ad)); return; }
      let s;
      bulutYazmaBasladi("urunler");
      try { s = await hyKartKullanimDegistir(product, hedefRk, hedefOk); } finally { bulutYazmaBitti("urunler"); }
      const ekran = await hyEkraniSunucudanAl();
      if (ekran !== "tamam") hyEkraniSonraAl();
      if (showToast) showToast(`"${product.ad}": ${hyEtiket({ kategori: product.kategori, ...s })}${ekran === "tamam" ? "" : ` — ${HY_EKRAN_ILETISI[ekran]}`}`);
      setAcik(false);
    } catch (e) {
      const i = hySunucuIletisi(e);
      if (i && i.kod === "KR124" && (await hyEkraniSunucudanAl()) !== "tamam") hyEkraniSonraAl();
      // Paket sorudan SONRA kaldırılmışsa PostgREST işlevi bulamaz (404 / PGRST202) — aynı açık neden.
      const paketYok = !i && /PGRST202|Could not find the function|hy_kart_kullanim_degistir.*(404|not found)/i.test(String((e && e.message) || e));
      if (showToast) showToast(i ? i.metin : paketYok ? HY_PAKET_YOK_ILETISI : `Renk / ölçü kullanımı kaydedilemedi — hiçbir şey değişmedi. ${String((e && e.message) || e).slice(0, 160)}`);
      if (i && i.kod === "KR122") pasifOku();   // engel o arada değişmiş olabilir: liste sunucunun son hâlini göstersin
    } finally { setGonderiliyor(false); }
  }
  const sec = (liste, deger, setDeger, veri) => (
    <select data-hy-secim={veri} value={deger} onChange={(e) => setDeger(e.target.value)} style={{ padding: "4px 6px", fontSize: 12 }}>
      <option value="">— seçin —</option>
      {liste.map((s) => <option key={s.deger} value={s.deger}>{s.etiket}</option>)}
    </select>
  );
  return (
    <div data-hammadde-yapi={y ? `${y.rk || ""}/${y.ok || ""}` : "belirlenmemis"} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12, marginBottom: 8 }}>
      <span style={{ color: "var(--erp-text-2)", fontWeight: 600 }}>Renk / ölçü kullanımı:</span>
      <span style={{ fontWeight: 700, color: y ? "var(--erp-text)" : "var(--erp-warn)" }}>{hyEtiket(product)}</span>
      {acik ? (
        <>
          {sec(HY_RENK_SECENEKLERI, rk, setRk, "renk")}
          {sec(HY_OLCU_SECENEKLERI, ok, setOk, "olcu")}
          <button className="btn-primary" data-hy-kaydet="1" disabled={gonderiliyor} onClick={kaydet} style={{ padding: "4px 10px", fontSize: 12 }}>Kaydet</button>
          <button className="btn-ghost" onClick={() => { setAcik(false); setRk(product.renkKullanimi || ""); setOk(product.olcuKullanimi || ""); }} style={{ padding: "4px 8px", fontSize: 12 }}>Vazgeç</button>
          <span style={{ color: "var(--erp-text-3)" }}>Kart kullanıldıktan sonra değiştirilemez; seçim mevcut varyantlara uymalı.</span>
        </>
      ) : (
        <button className="btn-ghost" data-hy-ac="1" onClick={() => { setRk(product.renkKullanimi || ""); setOk(product.olcuKullanimi || ""); setAcik(true); }} style={{ padding: "3px 9px", fontSize: 12 }}>
          {y ? "Düzelt" : "Belirle"}
        </button>
      )}
      <HammaddePasifVaryantlar liste={pasifListe} sunucuVar={!!pasifSunucu} rk={rk} ok={ok} acik={acik} onay={pasifOnay} setOnay={setPasifOnay} />
    </div>
  );
}
