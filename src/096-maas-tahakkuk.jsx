// =============================================================================================================
// MAAŞ TAHAKKUKU — SUNUCU YOLU (7a, 1.744.955; plan wplan 247, sunucu paketi M11)
// =============================================================================================================
// NEDEN: tahakkuk tutarı eskiden istemcide, Tanımlar'daki maaştan hesaplanıyordu (100 `maasTahakkukEt`). 7a ile maaş ücret görme yetkisi
// (`ucret.gor`) olmayan oturuma HİÇ inmiyor (Tanımlar okumasında anahtar yok + `__gizliAlanlar`) — istemci tutarı bilemez; bilse de
// istemcinin hesapladığı tutara güvenilmez (B6). Artık:
//   · Bekleyenler sunucudan: `maas_tahakkuk_durumu(ay)` → personel başına durum (bekliyor / yazildi / eksik / bozuk / sifir), tutar YALNIZ
//     ücret görene. Liste yalnız cari kaydetme ya da ücret görme yetkisiyle döner (öteki oturumda 42501 → şerit hiç çıkmaz).
//   · Onay: `maas_tahakkuk_kes` — MAŞ fişi yükü TUTARSIZ gider, tutarı sunucu ayrı (kapalı) tablodan koyar. Eksik / bozuk / sıfır maaşta
//     sunucu DURUR (sıfır yazılmaz — kullanıcı kararı "eksik/gizli maaş sıfıra dönüşmesin"). Aynı ay / kişi anahtarı (MAAS-YYYY-MM-<kod>)
//     ikinci kez yazılmaz: aynı istekle yeniden gönderim, yeni istekle ikinci onay ve iki cihazın eşzamanlı onayı ilk fişi döndürür. Bu yüzden
//     yanıtı kaybolan onay için ayrı bir "belirsiz kayıt" defteri GEREKMEZ: "Onayla"ya yeniden basmak güvenlidir (sunucu sonucu getirir).
//   · Eski yol (istemcide hesaplanmış tutarla `fis_kes`) sunucuda reddedilir (M7A04) — eski sürüm cihaz maaş yazamaz.

async function maasDurumuOku(ay) {
  return await supabaseIstek("rpc/maas_tahakkuk_durumu", { method: "POST", body: JSON.stringify({ p_ay: ay }) });
}
async function maasTahakkukGonder(yuk) {
  return await supabaseIstek("rpc/maas_tahakkuk_kes", { method: "POST", body: JSON.stringify({ p: yuk }) });
}
// Yetkisizlik (42501) — şerit sessizce kapanır; başka hatalar (ağ) bir sonraki tazelemede yeniden denenir.
function maasYetkisizMi(e) {
  const m = String((e && e.message) || e || "");
  return (e && (e.kod === "42501" || e.code === "42501")) || /yetkiniz yok/i.test(m);
}
// Saf: sunucunun durum listesi → şeridin iki listesi. `bekleyen`: onaylanacaklar (istemci yükü TUTARSIZ — `h.tutar` YOK; ücret görene
// gösterim için `tutar` ayrı alanda). `eksik`: maaşı tanımsız / bozuk / sıfır olanlar (yazılmaz; şeritte açıkça adlarıyla gösterilir).
// `istekler`: aynı ay / kişi için bu oturumda üretilmiş istek kimliği (yeniden basışta aynı kimlik — sunucu zaten anahtarla tekil).
function maasDurumundanSerit(liste, { ay, ayAdi, cariler, tanimlar, istekler }) {
  const bekleyen = [], eksik = [];
  (Array.isArray(liste) ? liste : []).forEach((s) => {
    if (!s || !s.cariId) return;
    const c = (cariler || []).find((x) => x.id === s.cariId);
    const b = ((tanimlar && tanimlar.bolumler) || []).find((x) => x.id === s.bolumId) || { id: s.bolumId, ad: s.bolumId };
    const ad = c ? c.unvan : s.cariId;
    if (s.durum === "eksik" || s.durum === "bozuk" || s.durum === "sifir") { eksik.push({ cariId: s.cariId, bolumId: s.bolumId, ad, durum: s.durum }); return; }
    // 956 (7a Mİ): yazılmış tahakkukun istek kimliği TÜKENDİ. Fiş sonradan iptal edilirse durum yeniden "bekliyor" olur; eski kimlik
    // yeniden gönderilirse sunucu açık ret verir (M7A06 — iptal fişi "yazıldı" sayılmasın). Kimlik burada bırakılır, yeni onay yenisini alır.
    if (s.durum === "yazildi") { delete istekler[s.maasAnahtari]; return; }
    if (s.durum !== "bekliyor") return;
    if (!istekler[s.maasAnahtari]) istekler[s.maasAnahtari] = uid("fis");
    bekleyen.push({ cariId: s.cariId, bolumId: s.bolumId, ay, ayAdi, ad, istek: istekler[s.maasAnahtari], maasAnahtari: s.maasAnahtari,
      ...(typeof s.tutar === "number" ? { tutar: s.tutar } : {}),
      // Cari satırı: TUTAR YOK (035 cari satırı tutarsız hareketi yüke koymaz; sunucu koyar).
      // fisNo = ay / kişi anahtarı (eski yolun kuralı; sunucu bunu da eşler). Yükte gitmez (035 cari satırı); sunucu MAŞ numarasını verir.
      h: { id: uid("hrk"), fisNo: s.maasAnahtari, maasAnahtari: s.maasAnahtari, tarih: `${ay}-01`, zaman: new Date().toISOString(), yon: hareketYonu("Maaş"), odemeSekli: "Nakit", vade: "",
        defter: iscilikDefteri(tanimlar && tanimlar.firmaBilgileri), bolumId: b.id, giderKartId: (bolumGiderKarti(tanimlar, b) || {}).id,
        aciklama: `${b.ad} — ${ayAdi} maaşı`, kullanici: "sistem" } });
  });
  return { bekleyen, eksik };
}
const MAAS_EKSIK_ADI = { eksik: "maaşı tanımlı değil", bozuk: "maaş değeri bozuk", sifir: "maaşı sıfır" };

// =============================================================================================================
// ÜCRET / MAAŞ GİZLİLİĞİ — İSTEMCİ YARDIMCILARI (7a, 1.744.955)
// =============================================================================================================
// Sunucu (M11) ücret görme yetkisi olmayan oturuma Tanımlar'daki maaş / ara proses ücreti / reçete şablonu işçiliğini ve ürün kartının
// eski ücret alanlarını (proses_ucretleri, ek.araProsesUcretleri) HİÇ indirmez: anahtar kalkar, yolu `__gizliAlanlar` (Tanımlar) ya da
// `gizliAlanlar` (ürün) listesine yazılır. Kural (K-6/7-2, 7-3): gizli ≠ boş ≠ 0. Ekran gizli alanı "gizli" diye gösterir, DÜZENLETMEZ ve
// hesaba 0 diye KATMAZ (hesap "hesaplanamaz" olur). Yazma kuralı (230 Q2): ücret · görme + ücret · tanımlama; ikisinden biri yoksa alan salt
// okunur — sunucu da reddeder (42501), ekran o reddi baştan doğurmaz (başka değişikliklerle birlikte gönderilen Tanımlar yazması düşmesin).
function tanimGizliYolKumesi(tanimlar) {
  const l = tanimlar && tanimlar.__gizliAlanlar;
  return new Set(Array.isArray(l) ? l.map(String) : []);
}
function maasGizliMi(tanimlar, bolumId, cariId) { return tanimGizliYolKumesi(tanimlar).has(`bolumler[${bolumId}].personel[${cariId}].maas`); }
function araUcretGizliMi(tanimlar, apId) { return tanimGizliYolKumesi(tanimlar).has(`araProsesler[${apId}].ucret`); }
function sablonIscilikGizliMi(tanimlar, sablonId) { return tanimGizliYolKumesi(tanimlar).has(`receteSablonlari[${sablonId}].iscilik`); }
// Ürün kartı eski ücret alanları bu oturuma gizli mi (sunucu `gizliAlanlar` işareti; değer okunmadı — 0 DEĞİL).
const URUN_UCRET_GIZLI_ADLARI = ["proses_ucretleri", "prosesUcretleri", "ek.araProsesUcretleri", "araProsesUcretleri"];
function urunUcretGizliMi(urun) {
  if (!urun) return false;
  const g = gizliAlanKumesi(urun);
  return URUN_UCRET_GIZLI_ADLARI.some((a) => g.has(a));
}
// Ücret alanlarını DEĞİŞTİREBİLİR mi (giriş kapalı yerel kurulumda herkes; Yönetici her zaman).
function ucretYazabilirMi(tanimlar, aktifKullanici) {
  return yetkiVarMi(tanimlar, aktifKullanici, "ucret", "gor") && yetkiVarMi(tanimlar, aktifKullanici, "ucret", "tanimla");
}
// Ücret / maaş giriş kutusunun değeri: boş → null (yetkilinin açık temizlemesi — sunucuda gerçek silme), sayı değilse undefined (yazma YOK),
// sayı → sayı. Eskiden `parseFloat(...) || 0`: boşaltılan maaş 0 olurdu, tahakkukta "sıfır maaş" diye yazılırdı.
function ucretGirdisi(metin) {
  const s = String(metin == null ? "" : metin).trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
// Bekleyen Tanımlar yazmasının YEREL kopyası (090 açılış, "yerel kazanır") belleğe girmeden: sunucu bu oturuma ücreti gizliyorsa (okumada
// ücret yolu işaretli) yerel kopyadaki maaş / ara proses ücreti / şablon işçiliği de ATILIR, işaret listesi sunucununki olur. Neden: kopya,
// ücret görmesi sonradan kaldırılan aynı kullanıcının (ya da sahiplik kaydı bozuk cihazın) eski, değerli hâli olabilir; ekranda görünür ve
// yeniden gönderimde taşınırdı. Atılan anahtar sunucuda korunur (M11 ayırma tetikleyicisi: anahtar yok = değişmedi). Saf; girdi değişmez.
const UCRET_GIZLI_YOL = /\.(maas|ucret|iscilik)$/;
// Saf (956): Tanımlar kopyasından maaş / ara proses ücreti / şablon işçiliği DEĞERLERİNİ atar (işaret listesine dokunmaz). Atılacak bir şey
// yoksa AYNI nesne döner (çağıran "değişti mi"yi referansla anlar). 049 `yerelMaliSahiplikUygula`: ücret görmeyen oturumda cihazdaki canlı
// Tanımlar kopyası (park ilkesi gereği canlıda kalan, önceki kullanıcının ücretli kopyası) bununla temizlenir.
function tanimUcretDegerleriniAt(t) {
  if (!t || typeof t !== "object") return t;
  let degisti = false;
  const at = (dizi, anahtar) => (Array.isArray(dizi) ? dizi.map((x) => {
    if (!x || typeof x !== "object" || !(anahtar in x)) return x;
    degisti = true; const k = { ...x }; delete k[anahtar]; return k;
  }) : dizi);
  const r = { ...t };
  if (Array.isArray(r.bolumler)) r.bolumler = r.bolumler.map((b) => (b && Array.isArray(b.personel) ? { ...b, personel: at(b.personel, "maas") } : b));
  if (Array.isArray(r.araProsesler)) r.araProsesler = at(r.araProsesler, "ucret");
  if (Array.isArray(r.receteSablonlari)) r.receteSablonlari = at(r.receteSablonlari, "iscilik");
  return degisti ? r : t;
}
function tanimYerelUcretMaskele(yerelT, bulutT) {
  const liste = bulutT && Array.isArray(bulutT.__gizliAlanlar) ? bulutT.__gizliAlanlar : [];
  if (!yerelT || typeof yerelT !== "object" || !liste.some((x) => UCRET_GIZLI_YOL.test(String(x)))) return yerelT;
  const at = (dizi, anahtar) => (Array.isArray(dizi) ? dizi.map((x) => { if (!x || typeof x !== "object" || !(anahtar in x)) return x; const k = { ...x }; delete k[anahtar]; return k; }) : dizi);
  const r = { ...yerelT, __gizliAlanlar: [...liste] };
  if (Array.isArray(r.bolumler)) r.bolumler = r.bolumler.map((b) => (b && Array.isArray(b.personel) ? { ...b, personel: at(b.personel, "maas") } : b));
  if (Array.isArray(r.araProsesler)) r.araProsesler = at(r.araProsesler, "ucret");
  if (Array.isArray(r.receteSablonlari)) r.receteSablonlari = at(r.receteSablonlari, "iscilik");
  return r;
}
// Saf hesaplardan (055 şablon / reçete kopyalama) çağrılabilen oturum sorusu: bu oturum ürün ücretini yazabilir mi. Tanımlar'ın sunucu tabanı
// (030 `tekilTabanOku`) ve sunucunun okuduğu kullanıcı kaydı (049) — tanımlar yoksa (yerel, girişsiz) evet.
function oturumUcretYazabilirMi() {
  let t = null;
  try { t = tekilTabanOku("tanimlar"); } catch (e) { t = null; }
  if (!t) return true;
  return ucretYazabilirMi(t, _oturumTanimKullanicisi(t));
}
