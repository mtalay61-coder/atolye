// ═══════════════ 158 — YENİ STOK MODELİ EKRANLARI (A1-E, 12 Aralık; YALNIZ YEREL DAL) ═══════════════
// Kapsam (222 + kullanıcı, 12 Aralık): stok giriş / çıkış / transfer fişi, fiş takibi (liste, ayrıntı, geri alma), depo bakiyesi ve bunlar
// için gereken tanımlar (depo, birim, genel dönüşüm, neden, ürün stok ayarı). Sayım / açılış YOK (açılışla birlikte ayrı akış). Dönem açma
// hiçbir ekranda YOK (sunucuda uygulama rollerine kapalı; istemci kodu o işlevin adını bile anmaz — statik denetim).
//
// KURALLAR (kullanıcı, 12 Aralık):
//  * Kimlik esas: ürün, renk, ölçü seçimleri KİMLİK taşır; varyant kimliği sunucunun `stk2_varyant_v` görünümünden gelir (ekran ad
//    eşlemesi YAPMAZ, varyant YARATMAZ). Ad yalnız gösterim. Eşleşme yoksa hücre girilemez; aynı ad + kodlu iki renk / ölçü ayırt
//    edilemiyorsa o satır / sütun girilemez (yanlış stoğa bağlanmasın). Kaydetmeden önce seçilen varyantlar sunucudan yeniden okunur:
//    yoksa, pasifse ya da başka ürüne aitse kayıt DURUR. Ayrıca her satır `urun_id` taşır, sunucu uyuşmazlıkta M2040 ile reddeder.
//  * Ret iletisi sunucunun metni + kodu ("… [M2060]"), aynen ve kalıcı kutuda (toast değil). Ad değişikliği işlem mantığını etkilemez:
//    ekran hiçbir kararı adla vermez.
//  * "Şimdi → sonra" bakiye yalnız ÖNİZLEME; kesin sonucu sunucu belirler (çıkışta eksi görünse de gönderim engellenmez).
//  * Yanıtı belirsiz kalan işlem (ağ hatası / ağ geçidi yanıtı): istek kimliği ve gövde, GÖNDERİMDEN ÖNCE tarayıcıya yazılır
//    (`STK2_BELIRSIZ_ANAHTAR`); sayfa yenilense de geri gelir. Belirsiz işlem çözülmeden yeni işlem yapılamaz; çözüm yalnız iki yoldan:
//    "Durumu doğrula" (salt okur: bu istek kimliğiyle fiş var mı) ya da "Aynı işlemi yeniden gönder" (AYNI kimlik + AYNI gövde; sunucu
//    istek kimliğiyle tekildir, ilk istek işlendiyse saklı sonucu döner — ikinci fiş açılmaz). Doğrulanmadan yeni kimlikle tekrar YOK.
//  * Çevrimdışı kilit ve yazma kapısı değişmedi: yazmalar `supabaseIstek` üzerinden (bulutYazmaEngeli), bekleyen kayıt defterine düşmez.

const STK2_BELIRSIZ_ANAHTAR = "stk2:belirsiz";
const STK2_TUR_AD = { GIR: "Giriş", CIK: "Çıkış", TRF: "Transfer", SAY: "Sayım", ACL: "Açılış", ACD: "Açılış düzeltme",
  ALG: "Alış kabulü", AYR: "Ayırma", COZ: "Ayırma çözme", DEV: "Devir", YOL: "Yolda bağı", YCZ: "Bayat kalem bağ çözme", SEV: "Satış sevki (irsaliye)" };
// A2-E YAZMALARI (12 Aralık, yalnız yerel dal): hepsi istek kimlikli TEK RPC (sunucu kimlikle tekil: aynı istek ikinci kez gelirse saklı
// sonucu döner). Belirsiz sonuç kalıbı fiş yazmasıyla AYNI kayıttan (`STK2_BELIRSIZ_ANAHTAR`) geçer; doğrulama `stk2_istek_sonuc` ile
// (salt okur: bu istek kimliği sunucuda işlendi mi). Ayırma / devir / yolda bağı ekranları A3-E'de (kullanıcı, 12 Aralık).
const STK2_A2_ISLEM = {
  kabul: { ad: "Mal kabul", rpc: "stk2_kabul_yaz" },
  kabul_tartim: { ad: "Yeniden tartım", rpc: "stk2_kabul_tartim" },
  kabul_sayim: { ad: "Sayımla doğrulama", rpc: "stk2_kabul_sayim" },
  kabul_onay: { ad: "Sapma kararı", rpc: "stk2_kabul_onay" },
  esleme: { ad: "Alış kalemi eşlemesi", rpc: "stk2_kalem_esle" },
  // A3-E1 (159 ihtiyaç): ayırma / çözme / devir tek işlev (tür gövdede), ayrılmış transfer ve yolda bağı ayrı işlev. Sonuç no = fiş no.
  tahsis: { ad: "Ayırma / çözme / devir", rpc: "stk2_tahsis_yaz", noAd: "fiş" },
  tahsis_transfer: { ad: "Ayrılmış mal transferi", rpc: "stk2_tahsis_transfer", noAd: "fiş" },
  yolda: { ad: "Yolda bağı", rpc: "stk2_yolda_yaz", noAd: "fiş" },
  // Bayat kalemde YALNIZ seçilen bağın tamamı (12 Aralık): ayrı işlev, ayrı belge (YCZ). Yük: alis_kalem_id, ihtiyac_id, beklenen_miktar, gerekce.
  yolda_bayat_coz: { ad: "Bayat kalemde bağ çözme", rpc: "stk2_yolda_bayat_coz", noAd: "belge" },
  // A3-E2 (159 üretim): adımlar + ihtiyaçlar + isteğe bağlı depo depo ayırma TEK işlem. Sonuç no = AYR fiş no (ayırma yoksa fiş yok).
  uretim_baslat: { ad: "Üretime başlat", rpc: "stk2_uretim_baslat", noAd: "AYR fişi" },
  // A3-R (159 reçete): boş kimlik alanlarına atama + sürüm doğrulaması TEK işlem. Fiş yazmaz (sonuç no yok; doğrulama kimliği döner).
  recete_dogrula: { ad: "Reçete doğrulama", rpc: "stk2_recete_dogrula" },
  // A3-E3 (159 işi ver): iş (adım + usta + adet) ve/veya ustaya malzeme TEK işlem. Sonuç no = UST fiş no (malzeme satırı yoksa fiş yok).
  is_ver: { ad: "İşi Ver", rpc: "stk2_is_ver", noAd: "UST fişi" },
  // A3 12. tur (159 işi ver): açık işin KALANININ iptali. Yük: atama_id + ekranın gördüğü kalan (kalan_adet, sunucu kilit altında
  // karşılaştırır; bayatsa M2266) + zorunlu gerekçe. Fiş yazmaz; ustadaki malzeme ustada kalır (dönüş ayrı İade işlemiyle).
  is_iptal: { ad: "İş verme iptali (kalan)", rpc: "stk2_is_iptal" },
  // A3-E4 (159 teslim): sağlam / hurda + tüketim / fire + açık onaylı iade + son adımda mamul TEK işlem; bağlı fişler (TÜK / İAD / MAM)
  // sonuçta `fisler` dizisinde (no = ilk fiş). Yük: bkz. 159-stk2-teslim.jsx.
  teslim_al: { ad: "Teslim Al", rpc: "stk2_teslim_al", noAd: "fiş" },
  // K-3 (1.744.952, M10): Teslim Al + kaynak siparişe ayırma TEK işlem. İç istekler '<istek>/teslim' ve '<istek>/ayir' — aynı işlemde yazıldıkları
  // için doğrulama teslim iç isteğine bakar (`dogrulaIstekEk`): o varsa ayırma da yazılmıştır (biri reddedilseydi ikisi de olmazdı).
  teslim_al_ayir: { ad: "Teslim Al + kaynak siparişe ayırma", rpc: "stk2_teslim_al_ayir", noAd: "fiş", dogrulaIstekEk: "/teslim" },
  // A3-E5 (159 malzeme): bağımsız iade (İAD), aktarım (AKT), malzeme hesabı kapanışı (KAP; fiş yalnız fire / iade / çöz satırı varsa),
  // eksikle kapatma (fiş yok) ve üretim işlemi geri alma (bütün bağlı fişler birlikte). Yükler: bkz. 159-stk2-malzeme.jsx.
  iade_al: { ad: "İade al", rpc: "stk2_iade_al", noAd: "İAD fişi" },
  aktar: { ad: "Aktar", rpc: "stk2_aktar", noAd: "AKT fişi" },
  malzeme_kapat: { ad: "Malzeme hesabını kapat", rpc: "stk2_malzeme_kapat", noAd: "KAP fişi" },
  eksikle_kapat: { ad: "Eksikle kapat", rpc: "stk2_uretim_eksikle_kapat" },
  uretim_geri_al: { ad: "Üretim işlemi geri alma", rpc: "stk2_uretim_geri_al" },
  // A3 15. tur (159 malzeme › Hurda / telafi): telafi açma (fiş yok; kapasite kararı) ve hurda akıbet hareketi (fiş yok; ekranın gördüğü
  // son hareketin kimliği gider, bayatsa M2229).
  uretim_telafi: { ad: "Hurda telafisi aç", rpc: "stk2_uretim_telafi" },
  hurda_akibet: { ad: "Hurda akıbet hareketi", rpc: "stk2_hurda_akibet" },
  // A3 12. tur (159 üretim tanımları): hurda durum tanımı (tanımlar düzenleme; 13. tur) ve fason usta kaydı (cari düzenleme). Fiş yazmaz.
  hurda_durum: { ad: "Hurda durumu tanımı", rpc: "stk2_hurda_durum_kaydet" },
  fason_esleme: { ad: "Fason ilk eşleme", rpc: "stk2_usta_fason_ilk_esleme" },
  fason_kaydet: { ad: "Fason usta kaydı", rpc: "stk2_usta_fason_kaydet" },
  // A5 (159 sevk, 17 Aralık): satış kalemi eşlemesi, sevk (SEV fişi = irsaliye; sonuç no = irsaliye no), irsaliye bilgisi düzeltme.
  satis_esleme: { ad: "Satış kalemi eşlemesi", rpc: "stk2_satis_kalem_esle" },
  sevk: { ad: "Satış sevki", rpc: "stk2_sevk_yaz", noAd: "irsaliye" },
  sevk_bilgi: { ad: "İrsaliye bilgisi düzeltme", rpc: "stk2_sevk_bilgi" },
  // Dilim 8 (159 fatura, 17 Aralık): doğrulama ayrı uçtan (stk2_fatura_istek_sonuc) — stk2_istek_sonuc stok / üretim izni ister, yalnız fatura
  // izni olan kullanıcı orada 42501 alırdı. Sonuçta tutar yok (no / durum / cari hareketi var mı).
  satis_faturasi: { ad: "Satış faturası", rpc: "stk2_satis_faturasi_yaz", noAd: "fatura", dogrulaRpc: "stk2_fatura_istek_sonuc" },
  alis_faturasi: { ad: "Alış faturası", rpc: "stk2_alis_faturasi_yaz", noAd: "fatura", dogrulaRpc: "stk2_fatura_istek_sonuc" },
  alis_fatura_onay: { ad: "Alış faturası onayı", rpc: "stk2_alis_faturasi_onayla", noAd: "fatura", dogrulaRpc: "stk2_fatura_istek_sonuc" },
  alis_fatura_iptal: { ad: "Bekleyen alış faturası iptali", rpc: "stk2_alis_faturasi_iptal", noAd: "fatura", dogrulaRpc: "stk2_fatura_istek_sonuc" },
  sevk_fatura: { ad: "Faturalı sevk (sevk + satış faturası)", rpc: "stk2_sevk_faturali_yaz", noAd: "fatura", dogrulaRpc: "stk2_fatura_istek_sonuc" },
  // E-1 (159 fatura2, 1.744.942): kesin faturanın düzeltmesi (hazırla → onay / bekleyen iptali) ve ayrı fiziksel iadesi. Doğrulama M9'un
  // kendi ucundan (yalnız kendi isteği; tutarsız dar sonuç). Sonuç no: düzeltme no (SD- / AD-) ya da iade fiş no.
  fatura_duzeltme: { ad: "Fatura düzeltmesi (hazırlama)", rpc: "stk2_fatura_duzeltme_hazirla", noAd: "düzeltme", dogrulaRpc: "stk2_fatura_duzeltme_istek_sonuc" },
  fatura_duzeltme_onay: { ad: "Fatura düzeltmesi onayı", rpc: "stk2_fatura_duzeltme_onayla", noAd: "düzeltme", dogrulaRpc: "stk2_fatura_duzeltme_istek_sonuc" },
  fatura_duzeltme_iptal: { ad: "Bekleyen fatura düzeltmesi iptali", rpc: "stk2_fatura_duzeltme_iptal", noAd: "düzeltme", dogrulaRpc: "stk2_fatura_duzeltme_istek_sonuc" },
  fatura_iade: { ad: "Fatura satırından fiziksel iade", rpc: "stk2_fatura_iade_yaz", noAd: "iade fişi", dogrulaRpc: "stk2_fatura_duzeltme_istek_sonuc" },
};
// Fiş geri alma anahtarları (sunucu `stk2_geri_al` ile aynı): her türde stok·silme + türe özgü anahtar. Ayrılmış TRF'nin ek anahtarını
// (ayirma) ekran fişten bilemez; sunucu reddi aynen gösterilir. Gizlemek güvenlik değildir — sunucu yine 42501 verir.
const STK2_GERI_EK_YETKI = { ALG: "mal_kabul", YOL: "mal_kabul", YCZ: "mal_kabul", AYR: "ayirma", COZ: "ayirma", DEV: "devir", SEV: "sevk" };
const STK2_TUR_ALAN = { GIR: "giris", CIK: "cikis", TRF: "transfer", ACL: "acilis" };   // ACL: sunucu (M1) birim kullanımı "acilis"

function stk2BelirsizOku() {
  try { const x = JSON.parse(window.localStorage.getItem(stk2SahipliAnahtar(STK2_BELIRSIZ_ANAHTAR)) || "null"); return x && x.istek && x.govde ? x : null; }
  catch (e) { return null; }
}
function stk2BelirsizYaz(x) {
  try { if (x) window.localStorage.setItem(stk2SahipliAnahtar(STK2_BELIRSIZ_ANAHTAR), JSON.stringify(x)); else window.localStorage.removeItem(stk2SahipliAnahtar(STK2_BELIRSIZ_ANAHTAR)); }
  catch (e) { /* depo yoksa yalnız bellek: sayfa yenilenince kaybolur — o durumda doğrulama istek kimliği ekranda yazılı kalır */ }
}
// Yanıt geldi mi? Ağ hatası (fetch düştü, yeniden denemeler tükendi) ya da kodsuz 5xx (ağ geçidi) = işlem sunucuda olmuş OLABİLİR.
// Kod taşıyan her yanıt (M20xx, 42501, …) işlemin geri alındığını kesin söyler.
function stk2SonucBelirsizMi(e) { return !!(e && (e.agHatasi || e.agGecidi)); }

// Kesin ondalık çarpım (girilen × katsayı). Kayan nokta 0.1 × 3 = 0.30000000000000004 verir; sunucu ana miktarı birebir karşılaştırır
// (M2055 bayat katsayı koruması), yaklaşık değer göndermek yanlış ret üretirdi. Biçim dışı girdi → null (satır eklenmez).
function stk2Carp(a, b) {
  const coz = (x) => { const s = String(x).trim(); if (!/^\d+(\.\d+)?$/.test(s)) return null; const [i, f = ""] = s.split("."); return { n: BigInt(i + f), k: f.length }; };
  const x = coz(a), y = coz(b);
  if (!x || !y) return null;
  const k = x.k + y.k;
  const s = (x.n * y.n).toString().padStart(k + 1, "0");
  let r = k ? `${s.slice(0, s.length - k)}.${s.slice(s.length - k)}` : s;
  if (r.includes(".")) r = r.replace(/0+$/, "").replace(/\.$/, "");
  return r;
}
function stk2Topla(a, b) {   // önizleme için yeterli kesinlik: iki ondalık dizeyi aynı ölçeğe getirip toplar (işaretli)
  const coz = (x) => { const s = String(x).trim(); const m = s.match(/^(-?)(\d+)(?:\.(\d+))?$/); if (!m) return null; return { e: m[1] === "-", i: m[2], f: m[3] || "" }; };
  const x = coz(a), y = coz(b);
  if (!x || !y) return null;
  const k = Math.max(x.f.length, y.f.length);
  const n = (z) => (z.e ? -1n : 1n) * BigInt(z.i + z.f.padEnd(k, "0"));
  const t = n(x) + n(y);
  const neg = t < 0n; const s = (neg ? -t : t).toString().padStart(k + 1, "0");
  let r = k ? `${s.slice(0, s.length - k)}.${s.slice(s.length - k)}` : s;
  if (r.includes(".")) r = r.replace(/0+$/, "").replace(/\.$/, "");
  return (neg && r !== "0" ? "-" : "") + r;
}
const stk2Sayi = (x) => { const s = String(x == null ? "" : x); if (!/^-?\d+(\.\d+)?$/.test(s)) return s; const [i, f] = s.split("."); return Number(i).toLocaleString("tr-TR") + (f ? `,${f}` : ""); };
const stk2Q = (x) => encodeURIComponent(String(x));
async function stk2Oku(yol) { const r = await supabaseIstek(yol); return Array.isArray(r) ? r : []; }
// REÇETE BİRİM KAYITLARI (A3-R2, v1.744.904). Reçete satırının `birimId`'si sunucunun BİRİM TABLOSUNDAKİ (`public.birim`) kaydı gösterir —
// doğrulama ve ihtiyaç hesabı (M3 `stk2_recete_on_denetim` / `stk2_recete_dogrula`) orada arar. Ürün kartı ve Modelhane'nin birim seçicisi bu
// yüzden Tanımlar'daki ayrı birim listesinden DEĞİL buradan beslenir (aynı ad iki listede ayrı kimlik taşır). Bir kez okunur, bileşenler
// paylaşır. `null` = okunuyor; `{ okundu: false }` = okunamadı (stok modeli kurulu değil / bağlantı yok) — seçici boş kalır, satır taslak olur.
let stk2BirimOnbellek = null; let stk2BirimSoz = null; const stk2BirimDinleyiciler = new Set();
function stk2BirimleriYukle(zorla) {
  if (stk2BirimSoz && !zorla) return stk2BirimSoz;
  const bildir = () => stk2BirimDinleyiciler.forEach((f) => { try { f(stk2BirimOnbellek); } catch (e) { /* bileşen kapanmış */ } });
  stk2BirimSoz = supabaseIstek("birim?select=id,ad,kisa,aktif&order=ad")
    .then((r) => { stk2BirimOnbellek = { okundu: Array.isArray(r), liste: (Array.isArray(r) ? r : []).filter((b) => b && b.id && b.aktif !== false) }; bildir(); return stk2BirimOnbellek; })
    .catch(() => { stk2BirimOnbellek = { okundu: false, liste: [] }; stk2BirimSoz = null; bildir(); return stk2BirimOnbellek; });
  return stk2BirimSoz;
}
function useStk2Birimler() {
  const [d, setD] = useState(stk2BirimOnbellek);
  useEffect(() => {
    stk2BirimDinleyiciler.add(setD);
    if (!stk2BirimOnbellek) stk2BirimleriYukle(); else setD(stk2BirimOnbellek);
    return () => { stk2BirimDinleyiciler.delete(setD); };
  }, []);
  return d;
}
const stk2Rpc = (ad, govde) => supabaseIstek(`rpc/${ad}`, { method: "POST", body: typeof govde === "string" ? govde : JSON.stringify(govde) });
// Kurulu değil: tablo / görünüm / işlev yok (404, PGRST205 / PGRST202, 42P01).
const stk2KuruluDegilMi = (e) => /Supabase 404|PGRST20[25]|42P01|does not exist|Could not find/i.test(String((e && e.message) || e));

// ── TANIM YAZMALARINDA BELİRSİZ SONUÇ (A1-E kapanışı, 12 Aralık — kullanıcı: "Listeyi yenileyip bakın yeterli değil. Sonucu
// belirsizken tekrar kaydetme engellensin; depo / birim / neden eklemenin çift kayıt üretmediği doğrulansın.")
// Tanım işlevleri istek kimliği taşımaz. Güvence üç katmandır:
//  1. Sunucu: aktif depo / birim / neden adı tekildir (kısmi tekil dizin) → aynı ekleme ikinci kez satır açamaz (M2035 / M2048 / M2018).
//  2. Ekran: gönderimden ÖNCE işlem + gövde tarayıcıya yazılır (`STK2_TANIM_BELIRSIZ_ANAHTAR`); yanıt gelmezse bütün tanım düğmeleri
//     kilitlenir, kayıt yenilemede geri gelir ve kendiliğinden doğrulanır. Çözüm yalnız "Durumu doğrula" (sunucudaki durumu işlemin
//     beklenen sonucuyla karşılaştırır) ya da "Aynı işlemi yeniden gönder" (aynı gövde).
//  3. Yazmanın kendi otomatik yeniden denemesi: ilk deneme işlenip yanıtı kaybolur, ikinci deneme "aynı adla kayıt var" / "depo yok"
//     reddini alırsa bu ret "hiçbir değişiklik yapılmadı" DEĞİLDİR — ekran sunucudan doğrular (ön denetimde o ad yoktu / depo vardı).
// SINIR (kullanıcı, 12 Aralık): "aynı ad açılamıyor" yalnız eklemede çifti önler. Eklemede bulunan kaydın İÇERİĞİ de karşılaştırılır
// (farklıysa bu işlemin sonucu sayılmaz). Düzenleme / silme / aktiflikte sunucudaki değerin kimden geldiği bilinemez: ekran "istenen
// durum var, kimin yaptığı ayırt edilemez" der, "tamamlandı" demez (`stk2TanimDurumu`).
const STK2_TANIM_BELIRSIZ_ANAHTAR = "stk2:tanim-belirsiz";
const STK2_TANIM_ISLEM = {
  // `icerik`: eklenen kaydın adın dışındaki alanları — aynı adlı yeni kayıt bulunduğunda bu işlemin sonucu mu, başka cihazın FARKLI
  // içerikli kaydı mı diye bakılır (kullanıcı, 12 Aralık: "Eklemede mevcut kaydın içeriği doğrulanmalı").
  stk2_depo_ekle: { ad: "Depo ekleme", tablo: "stk_depo", adAlani: "p_ad", yeni: true, sonrakiKod: "M2035", secim: "id,ad,aciklama",
    icerik: (x, g) => (x.aciklama || null) === (String(g.p_aciklama || "").trim() || null) },
  stk2_birim_ekle: { ad: "Birim ekleme", tablo: "birim", adAlani: "p_ad", yeni: true, sonrakiKod: "M2048", secim: "id,ad,kisa",
    icerik: (x, g) => (x.kisa || null) === (String(g.p_kisa || "").trim() || null) },
  stk2_neden_ekle: { ad: "Neden ekleme", tablo: "stk2_neden", adAlani: "p_ad", yeni: true, sonrakiKod: "M2018", secim: "id,ad,turler",
    icerik: (x, g) => [...(x.turler || [])].sort().join(",") === [...(g.p_turler || [])].sort().join(",") },
  stk2_depo_sil: { ad: "Depo silme", sonrakiKod: "M2031" },
  stk2_depo_guncelle: { ad: "Depo adı değiştirme" },
  stk2_depo_aktif: { ad: "Depo aktiflik" },
  stk2_birim_aktif: { ad: "Birim aktiflik" },
  stk2_birim_donusum_tanimla: { ad: "Genel dönüşüm" },
  stk2_urun_stok_ayar: { ad: "Ürün stok ayarı" },
  stk2_urun_birim_tanimla: { ad: "İzinli birim" },
  // A2-E7 tartım kartı: istek kimliği yok; aynı değerle yeniden yazma sunucuda değişiklik sayılmaz (ne tanım ne geçmiş yazılır).
  stk2_tartim_ayar_yaz: { ad: "Tartım kartı (net ağırlık / sapma sınırı)" },
  stk2_ambalaj_dara_yaz: { ad: "Ambalaj darası" },
};
function stk2TanimBelirsizOku() {
  try { const x = JSON.parse(window.localStorage.getItem(stk2SahipliAnahtar(STK2_TANIM_BELIRSIZ_ANAHTAR)) || "null"); return x && x.islem && x.govde ? x : null; }
  catch (e) { return null; }
}
function stk2TanimBelirsizYaz(x) {
  try { if (x) window.localStorage.setItem(stk2SahipliAnahtar(STK2_TANIM_BELIRSIZ_ANAHTAR), JSON.stringify(x)); else window.localStorage.removeItem(stk2SahipliAnahtar(STK2_TANIM_BELIRSIZ_ANAHTAR)); }
  catch (e) { /* depo yoksa yalnız bellek */ }
}
const stk2AyniAd = (a, b) => kimlikAdAnahtari(a) === kimlikAdAnahtari(b);
const stk2EsitSayi = (a, b) => (a == null || a === "" ? null : Number(a)) === (b == null || b === "" ? null : Number(b));
// Sunucudaki durum ne diyor? Okuma düşerse fırlatır (çağıran "hâlâ belirsiz" der). Dönüş:
//  "oldu"    — YALNIZ ekleme: ön denetimde olmayan, aynı adlı VE aynı içerikli yeni kayıt var (aynı içeriği aynı anda başka cihaz
//              eklediyse ayırt edilemez; sonuç yine tek kayıt);
//  "farkli"  — YALNIZ ekleme: aynı adlı yeni kayıt var ama içeriği bu işleminkinden FARKLI → bu işlemin sonucu DEĞİL (sunucu tekilliği
//              yüzünden bu işlem kayıt açmış olamaz); "kaydedilmedi" sayılır;
//  "istenen" — düzenleme / silme / aktiflik / ayarlar: sunucudaki değer istenen değere eşit. Bunun BU işlemle mi, başka bir cihazın
//              değişikliğiyle mi olduğu ayırt EDİLEMEZ — ekran "tamamlandı" demez, bunu açıkça söyler (kullanıcı, 12 Aralık:
//              "başka cihazın değişikliği kendi işleminin sonucu sanılmamalı");
//  "olmadi"  — istenen durum yok.
// Karar kimlikle verilir; adla karar yalnız eklemede ve yalnız "ön denetimde bu adla aktif kayıt YOKTU" bilgisiyle (önceki kimlikler dışlanır).
async function stk2TanimDurumu(k) {
  const g = k.govde, t = STK2_TANIM_ISLEM[k.islem] || {};
  const bir = async (yol) => (await stk2Oku(yol))[0] || null;
  if (t.yeni) {
    const l = (await stk2Oku(`${t.tablo}?aktif=is.true&select=${t.secim}`)).filter((x) => stk2AyniAd(x.ad, g[t.adAlani]) && !(k.onceki || []).includes(x.id));
    if (!l.length) return "olmadi";
    return l.some((x) => t.icerik(x, g)) ? "oldu" : "farkli";
  }
  switch (k.islem) {
    case "stk2_depo_sil": return (await bir(`stk_depo?id=eq.${stk2Q(g.p_id)}&select=id`)) ? "olmadi" : "istenen";
    case "stk2_depo_guncelle": { const x = await bir(`stk_depo?id=eq.${stk2Q(g.p_id)}&select=ad`); return x && String(x.ad) === String(g.p_ad).trim() ? "istenen" : "olmadi"; }
    case "stk2_depo_aktif": { const x = await bir(`stk_depo?id=eq.${stk2Q(g.p_id)}&select=aktif`); return x && x.aktif === g.p_aktif ? "istenen" : "olmadi"; }
    case "stk2_birim_aktif": { const x = await bir(`birim?id=eq.${stk2Q(g.p_id)}&select=aktif`); return x && x.aktif === g.p_aktif ? "istenen" : "olmadi"; }
    case "stk2_birim_donusum_tanimla": { const x = await bir(`birim_donusum?kaynak_birim_id=eq.${stk2Q(g.p_kaynak)}&hedef_birim_id=eq.${stk2Q(g.p_hedef)}&select=katsayi`); return x && stk2EsitSayi(x.katsayi, g.p_katsayi) ? "istenen" : "olmadi"; }
    case "stk2_urun_stok_ayar": {
      const x = await bir(`urun_stok_ayar?urun_id=eq.${stk2Q(g.p_urun_id)}&select=ana_birim_id,varsayilan_depo_id,ondalik,adim`);
      return x && x.ana_birim_id === g.p_ana_birim_id && (x.varsayilan_depo_id || null) === (g.p_varsayilan_depo_id || null)
        && stk2EsitSayi(x.ondalik, g.p_ondalik) && stk2EsitSayi(x.adim, g.p_adim) ? "istenen" : "olmadi";
    }
    case "stk2_urun_birim_tanimla": {
      const x = await bir(`urun_birim?urun_id=eq.${stk2Q(g.p_urun_id)}&birim_id=eq.${stk2Q(g.p_birim_id)}&select=katsayi,kullanim,aktif`);
      const ayni = (a, b) => [...(a || [])].sort().join(",") === [...(b || [])].sort().join(",");
      return x && x.aktif === (g.p_aktif !== false) && ayni(x.kullanim, g.p_kullanim) && (g.p_katsayi == null || stk2EsitSayi(x.katsayi, g.p_katsayi)) ? "istenen" : "olmadi";
    }
    case "stk2_tartim_ayar_yaz": {
      const x = await bir(`stk2_tartim_ayar?urun_id=eq.${stk2Q(g.p_urun_id)}&varyant_id=${g.p_varyant_id ? `eq.${stk2Q(g.p_varyant_id)}` : "is.null"}&select=net_agirlik_g,sapma_yuzde`);
      return x && stk2EsitSayi(x.net_agirlik_g, g.p_net_agirlik_g) && stk2EsitSayi(x.sapma_yuzde, g.p_sapma_yuzde) ? "istenen" : "olmadi";
    }
    case "stk2_ambalaj_dara_yaz": {
      const x = await bir(`stk2_ambalaj_dara?urun_id=eq.${stk2Q(g.p_urun_id)}&birim_id=eq.${stk2Q(g.p_birim_id)}&select=dara_g`);
      return x && stk2EsitSayi(x.dara_g, g.p_dara_g) ? "istenen" : "olmadi";
    }
    default: return "olmadi";
  }
}

// MENÜ KAPISI — App açılışta bir kez sorar. Yeni model bu veritabanında kurulu değilse (canlı, deneme projesi, eski yerel kopyalar) menü
// öğesi HİÇ görünmez; mevcut menü ve ekranlar değişmez. Okuma `supabaseIstek` değil düz fetch: başarısız yoklama bağlantı durumunu
// ("çevrimdışı") değiştirmemeli, yazma kapısına da girmez (salt okur).
async function stk2KuruluMu() {
  try {
    if (typeof supabaseAcikMi === "function" && !supabaseAcikMi()) return false;
    const y = await fetch(`${SUPABASE_URL}/rest/v1/stk2_acik_donem_v?select=acik_donem`, { headers: { ...(await yetkiBasliklari()), "x-atolye-surum": SURUM } });
    if (!y.ok) return false;
    const j = await y.json();
    // E-8 (943): dönem eski yol kapısına da bildirilir (078 `eskiYolDonemAyarla`) — ayrı okuma yok.
    eskiYolDonemAyarla(Array.isArray(j) && j.length === 1 ? j[0].acik_donem : null);
    return Array.isArray(j) && j.length === 1 && !!j[0].acik_donem;
  } catch (e) { return false; }
}

const stk2Kutu = { border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", background: "var(--erp-panel)", padding: 12, marginBottom: 12 };
const stk2Dugme = (vurgu, pasif) => ({ padding: "6px 12px", borderRadius: "var(--erp-r-md)", border: `1px solid ${vurgu ? "var(--erp-accent)" : "var(--erp-line)"}`,
  background: vurgu ? "var(--erp-accent)" : "var(--erp-panel)", color: vurgu ? "#fff" : "var(--erp-text)", cursor: pasif ? "not-allowed" : "pointer", opacity: pasif ? 0.5 : 1, fontWeight: 600 });
const stk2Girdi = { padding: "5px 8px", border: "1px solid var(--erp-line)", borderRadius: "var(--erp-r-md)", background: "var(--erp-panel)", color: "var(--erp-text)" };
const stk2Hucre = { padding: "4px 8px", borderBottom: "1px solid var(--erp-line-soft)", textAlign: "left", verticalAlign: "top" };

function Stk2Ileti({ ileti, onKapat }) {
  if (!ileti) return null;
  const renk = ileti.tur === "ret" ? "var(--erp-void)" : ileti.tur === "belirsiz" ? "var(--erp-wait)" : ileti.tur === "ok" ? "var(--erp-ok)" : "var(--erp-info)";
  const zemin = ileti.tur === "ret" ? "var(--erp-void-tint)" : ileti.tur === "belirsiz" ? "var(--erp-wait-tint)" : ileti.tur === "ok" ? "var(--erp-ok-tint)" : "var(--erp-info-tint)";
  return (
    <div data-stk2-ileti={ileti.tur} style={{ border: `1px solid ${renk}`, background: zemin, color: "var(--erp-text)", borderRadius: "var(--erp-r-md)", padding: "8px 12px", marginBottom: 12, whiteSpace: "pre-wrap" }}>
      <span data-stk2-ileti-metin="1">{ileti.metin}</span>
      {onKapat && <button type="button" onClick={onKapat} style={{ marginLeft: 12, border: "none", background: "none", cursor: "pointer", color: "var(--erp-text)" }}>✕</button>}
    </div>
  );
}

function Stk2Modulu({ urunler, tanimlar, kullaniciYetkisiVar, showToast, yonetici }) {
  const yetki = (modul, islem) => (typeof kullaniciYetkisiVar === "function" ? kullaniciYetkisiVar(modul, islem) : true);
  const tanimYetki = yetki("tanimlar", "duzenleme") || yetki("stok", "duzenleme");
  const tanimSilYetki = yetki("tanimlar", "silme") || yetki("stok", "silme");
  const [sekme, setSekme] = useState("fis");
  // A3 15. tur (M2243): malzeme kapanışını durduran yolda bağından İhtiyaçlar sekmesine o üretim + ihtiyaçla süzülmüş geçiş. Sekme düğmesiyle
  // geçişte süzgeç kalkar.
  const [ihtiyacOdak, setIhtiyacOdak] = useState(null);
  // "Üretime başlat" önizlemesinde doğrulama gerektiren sorun çıkınca o ürün seçili olarak Reçete doğrulama sekmesine geçilir.
  const [receteUrun, setReceteUrun] = useState("");
  // A4-4E: A3 Teslim geri al → M2437 → "Düzeltme hazırla": düzeltme sekmesi bu teslim işlemiyle (teslim türü) açılır; kimlik bir kez tüketilir.
  const [hkzIslem, setHkzIslem] = useState(null);
  const [durum, setDurum] = useState(null);          // { acik_donem, stok_yazma_durduruldu, durdurma_nedeni } | { kurulu: false } | { hata }
  const [depolar, setDepolar] = useState([]);
  const [birimler, setBirimler] = useState([]);
  const [nedenler, setNedenler] = useState([]);
  const [belirsiz, setBelirsizHam] = useState(() => stk2BelirsizOku());
  const [tanimBelirsiz, setTanimBelirsizHam] = useState(() => stk2TanimBelirsizOku());
  const setTanimBelirsiz = (x) => { stk2TanimBelirsizYaz(x); setTanimBelirsizHam(x); };
  const [ileti, setIleti] = useState(null);
  const setBelirsiz = (x) => { stk2BelirsizYaz(x); setBelirsizHam(x); };
  // A2 (ayırma / mal kabul) kurulu mu? Kurulu değilse A2 sekmeleri, sütunları ve anahtarları HİÇ görünmez (A1-E ekranı aynen kalır).
  const [a2, setA2] = useState(false);
  // A3 (üretim malzeme modeli) kurulu mu? Kurulu değilse "Üretime başlat" sekmesi görünmez.
  const [a3, setA3] = useState(false);
  // A4 (M4 mali ayrım) kurulu mu? Kurulu değilse "Ücret önerileri" sekmesi görünmez. Algılama: oturumlara açık geçmiş işlevi GEÇERSİZ türle
  // çağrılır — kuruluysa tür denetimi (M2420) yetkiden ve veriden önce gelir, hiçbir kayıt okunmaz / dönmez; işlev yoksa 404. Kodlu her ret
  // "kurulu" sayılır. Sekme ayrıca ucret.gor ister; sunucu da aynısını ister (42501).
  const [m4, setM4] = useState(false);
  const m4Bilinen = useRef(false);
  // A5 (M5 satış sevki) kurulu mu? Görünüm okunabiliyorsa (okuma izni yoksa boş döner — yine "kurulu"). Kurulu değilse sekme görünmez.
  const [a5, setA5] = useState(false);
  // Dilim 8 (M8 fatura) kurulu mu? Oturumda bir kez yoklanır (159-stk2-fatura stk2M8Kurulu; yalnız "kurulu" sonucu saklanır).
  const m8 = stk2M8Kurulu();

  const tanimlariOku = useCallback(async () => {
    try {
      const d = await stk2Oku("stk2_acik_donem_v?select=acik_donem,stok_yazma_durduruldu,durdurma_nedeni");
      setDurum(d[0] || { hata: "Model durumu okunamadı" });
      const [dp, br, nd] = await Promise.all([
        stk2Oku("stk_depo?select=id,ad,aciklama,aktif,sira&order=sira,ad"),
        stk2Oku("birim?select=id,ad,kisa,aktif&order=ad"),
        stk2Oku("stk2_neden?select=id,ad,turler,aktif&order=ad"),
      ]);
      setDepolar(dp); setBirimler(br); setNedenler(nd);
      try { await stk2Oku("stk2_kabul_v?select=satir_id&limit=1"); setA2(true); }
      catch (e) { if (stk2KuruluDegilMi(e)) setA2(false); /* başka hata: önceki bilgi korunur */ }
      try { await stk2Oku("stk2_uretim_v?select=uretim_id&limit=1"); setA3(true); }
      catch (e) { if (stk2KuruluDegilMi(e)) setA3(false); }
      try { await stk2Oku("stk2_sevk_v?select=fis_id&limit=1"); setA5(true); }
      catch (e) { if (stk2KuruluDegilMi(e)) setA5(false); }
      // M4 yoklaması oturumda BİR KEZ: kesin yanıt (kurulu / kurulu değil) alınınca bir daha sorulmaz. Her sekme değişiminde / kesin işlemden
      // sonra yinelenen bir RPC, başka ekranların "tek işlem = tek stk2 çağrısı" ölçümünü bozuyordu (A3-E2 E8; M4'süz veritabanında "kurulu
      // değil" yanıtı da her seferinde yeniden soruluyordu). Oturum içinde M4 kurulursa sekme yeniden açılışta (sayfa yenileme) görünür.
      // Yalnız belirsiz hata (ağ vb., kod yok) yoklamayı açık bırakır; önceki bilgi korunur.
      if (!m4Bilinen.current) {
        try { await stk2Rpc("stk2_ucret_gecmisi", { p_tur: "-", p_kimlik: "" }); m4Bilinen.current = true; setM4(true); }
        catch (e) {
          if (stk2KuruluDegilMi(e)) { m4Bilinen.current = true; setM4(false); }
          else if (e && e.kod) { m4Bilinen.current = true; setM4(true); }
        }
      }
    } catch (e) {
      setDurum(stk2KuruluDegilMi(e) ? { kurulu: false } : { hata: `Model durumu okunamadı: ${String(e.message || e).slice(0, 160)}` });
    }
  }, []);
  // Tanımlar (depo / birim / neden adları ve aktiflik) her sekme değişiminde ve her kesin işlemden sonra yeniden okunur: başka cihazda
  // adı değişen ya da pasife alınan depo bu ekranda eski hâliyle kalmasın (sınama E1: ad değişikliğinden sonra seçim listesi bayattı).
  const [yenile, setYenile] = useState(0);
  useEffect(() => { tanimlariOku(); }, [tanimlariOku, sekme, yenile]);

  // Yazma açık mı? (ekran kolaylığı; kararı sunucu verir — M2001 / M2002 yine aynen gösterilir)
  const yeniYolAcik = !!(durum && durum.acik_donem && durum.acik_donem !== "D0");
  const durduruldu = !!(durum && durum.stok_yazma_durduruldu);
  const fisYazilabilir = yeniYolAcik && !durduruldu && !belirsiz;

  // ── Belirsiz işlemin çözümü (fiş yazma ve geri alma ortak) ──
  const [cozuluyor, setCozuluyor] = useState(false);
  // Belirsiz FİŞ kesinleşince (doğrulandı ya da aynı kimlikle yeniden gönderildi) geri yüklenmiş form TEMİZLENİR. Temizlenmezse satırlar
  // ekranda kalır, Kaydet açılır ve aynı fiş YENİ kimlikle ikinci kez yazılabilirdi (sınama E3-a4'te görüldü, düzeltildi).
  const [formSifir, setFormSifir] = useState(0);
  const belirsizDogrula = useCallback(async (b) => {
    const x = b || stk2BelirsizOku();
    if (!x) return;
    setCozuluyor(true);
    try {
      const a2i = STK2_A2_ISLEM[x.tur];
      if (a2i) {
        // A2: istek kimliğiyle saklı sonuç (salt okur). Null = bu kimlikle işlenmiş istek YOK (ulaşmadı ya da hâlâ işleniyor).
        const r = await stk2Rpc(a2i.dogrulaRpc || "stk2_istek_sonuc", { p_istek: x.istek + (a2i.dogrulaIstekEk || "") });
        if (r && r.islem) {
          setBelirsiz(null);
          setFormSifir((n) => n + 1);
          const so = r.sonuc || {};
          setIleti({ tur: "ok", metin: `Doğrulandı: ${a2i.ad} sunucuda İŞLENMİŞ (işlem kimliği ${x.istek})${so.no ? ` · ${a2i.noAd || "kabul"} ${so.no}` : ""}${Array.isArray(so.fisler) && so.fisler.length > 1 ? ` · bağlı fişler ${so.fisler.map((f) => f.no).join(", ")}` : ""}${so.alg_no ? ` · ALG fişi ${so.alg_no}` : ""}${so.sevk_no ? ` · irsaliye ${so.sevk_no}` : ""}${so.durum ? ` · durum ${so.durum}` : ""}. Yeniden girmeyin.` });
          setYenile((n) => n + 1);
        } else {
          setIleti({ tur: "belirsiz", metin: `Sunucuda bu işlem kimliğiyle (${x.istek}) işlenmiş istek şu an görünmüyor: istek ulaşmamış ya da hâlâ işleniyor olabilir. `
            + `"Aynı işlemi yeniden gönder" güvenlidir — aynı kimlikle gider, ikinci kayıt açılmaz.` });
        }
        return;
      }
      const alan = x.tur === "geri" ? "iptal_istek" : "istek";
      const r = await stk2Oku(`stk2_fis_v?${alan}=eq.${stk2Q(x.istek)}&select=id,no`);
      if (r[0]) {
        setBelirsiz(null);
        if (x.tur === "fis") setFormSifir((n) => n + 1);
        setIleti({ tur: "ok", metin: x.tur === "geri" ? `Doğrulandı: fiş ${r[0].no} sunucuda GERİ ALINMIŞ (işlem kimliği ${x.istek}). Yeniden girmeyin.`
          : `Doğrulandı: fiş ${r[0].no} sunucuda YAZILMIŞ (işlem kimliği ${x.istek}). Yeniden girmeyin.` });
        setYenile((n) => n + 1);
      } else {
        setIleti({ tur: "belirsiz", metin: `Sunucuda bu işlem kimliğiyle (${x.istek}) kayıt şu an görünmüyor: istek ulaşmamış ya da hâlâ işleniyor olabilir. `
          + `"Aynı işlemi yeniden gönder" güvenlidir — aynı kimlikle gider, ikinci fiş açılmaz.` });
      }
    } catch (e) {
      setIleti({ tur: "belirsiz", metin: `Sonuç hâlâ belirsiz: sunucu okunamadı (${String(e.message || e).slice(0, 120)}). Bağlantı gelince yeniden doğrulayın.` });
    } finally { setCozuluyor(false); }
  }, []);
  // Sayfa yenilendiyse ya da modüle geri dönüldüyse: belirsiz işlem varsa bir kez salt okur doğrulama.
  useEffect(() => { if (belirsiz && durum && durum.acik_donem) belirsizDogrula(belirsiz); }, [durum && durum.acik_donem]); // eslint-disable-line

  // Tek gönderim yolu: gövde ÖNCE belirsiz kaydına yazılır (yanıt gelmeden sayfa kapanırsa da iz kalır), sonra gönderilir.
  const gonder = useCallback(async (kayit) => {
    setBelirsiz(kayit);
    try {
      const r = await stk2Rpc(STK2_A2_ISLEM[kayit.tur] ? STK2_A2_ISLEM[kayit.tur].rpc : kayit.tur === "geri" ? "stk2_geri_al" : "stk2_fis_yaz", kayit.govde);
      setBelirsiz(null);
      return { ok: true, r };
    } catch (e) {
      if (stk2SonucBelirsizMi(e)) {
        setIleti({ tur: "belirsiz", metin: `Sonuç belirsiz: sunucu yanıtı gelmedi, işlem kaydedilmiş OLABİLİR. Yeniden girmeyin — "Durumu doğrula" ya da `
          + `"Aynı işlemi yeniden gönder" (aynı kimlik ${kayit.istek}, ikinci kayıt açılmaz).` });
        return { ok: false, belirsiz: true };
      }
      setBelirsiz(null);   // kodlu yanıt: işlem kesin geri alındı
      setIleti({ tur: "ret", metin: `Kaydedilmedi — hiçbir değişiklik yapılmadı.\n${String(e.message || e)}` });
      return { ok: false, hata: String(e.message || e), kod: e && e.kod };   // çağıran koda göre yönlendirebilir (M2113 → yolda bağı çözme, K-A3-5)
    }
  }, []);
  const yenidenGonder = async () => {
    const x = stk2BelirsizOku();
    if (!x) return;
    setCozuluyor(true);
    const s = await gonder(x);
    setCozuluyor(false);
    if (s.ok) {
      if (x.tur === "fis" || STK2_A2_ISLEM[x.tur]) setFormSifir((n) => n + 1);
      const r = s.r || {};
      setIleti({ tur: "ok", metin: STK2_A2_ISLEM[x.tur]
        ? `${STK2_A2_ISLEM[x.tur].ad} kesinleşti${r.no ? `: ${STK2_A2_ISLEM[x.tur].noAd || "kabul"} ${r.no}` : ""}${Array.isArray(r.fisler) && r.fisler.length > 1 ? ` · bağlı fişler ${r.fisler.map((f) => f.no).join(", ")}` : ""}${r.alg_no ? ` · ALG fişi ${r.alg_no}` : ""}${r.fatura ? ` · fatura ${r.fatura.no} · irsaliye ${(r.sevk || {}).no}` : ""}${r.durum ? ` · durum ${r.durum}` : ""} (aynı işlem kimliği ${x.istek}).`
        : `${x.tur === "geri" ? "Geri alma" : "Fiş"} kesinleşti: ${r.no || ""} (aynı işlem kimliği ${x.istek}).` });
      setYenile((n) => n + 1);
    }
  };

  // ── Tanım yazmaları (bkz. STK2_TANIM_BELIRSIZ_ANAHTAR) ──
  const [tanimCozuluyor, setTanimCozuluyor] = useState(false);
  const tanimBelirsizIleti = (k) => ({ tur: "belirsiz", metin: `Sonuç belirsiz: ${(STK2_TANIM_ISLEM[k.islem] || {}).ad || k.islem} için sunucu yanıtı gelmedi, `
    + `işlem yapılmış OLABİLİR. Tanım düğmeleri kilitli — "Durumu doğrula" ya da "Aynı işlemi yeniden gönder" (aynı ad ikinci kez eklenemez).` });
  // Doğrulama sonucunun iletisi. "istenen" bilerek "tamamlandı" DEMEZ: değeri başka cihaz da getirmiş olabilir.
  const tanimDurumIletisi = (d, k, sunucu) => {
    const t = STK2_TANIM_ISLEM[k.islem] || {}, ad = t.ad || k.islem, adi = k.govde && k.govde.p_ad ? ` «${String(k.govde.p_ad).trim()}»` : "";
    const ek = sunucu ? `\nSunucu: ${sunucu}` : "";
    if (d === "oldu") return { tur: "ok", metin: `${ad}${adi} sunucuda TAMAMLANMIŞ: aynı ad ve aynı içerikle, işlemden önce olmayan bir kayıt var — ikinci kez eklenmedi. `
      + `(Aynı içeriği aynı anda başka bir cihaz eklediyse bu ayırt edilemez; sonuç yine tek kayıt.)${ek}` };
    if (d === "farkli") return { tur: "ret", metin: `Kaydedilmedi:${adi} adıyla sunucuda FARKLI içerikte bir kayıt var — bu işlemin sonucu DEĞİL (başka bir cihaz eklemiş olmalı). `
      + `Tanımı kontrol edin; gerekiyorsa başka adla ekleyin.${ek}` };
    if (d === "istenen") return { tur: "bilgi", metin: `${ad}${adi}: sunucudaki durum istenen değerle aynı. Bunun bu işlemle mi, başka bir cihazın değişikliğiyle mi `
      + `olduğu AYIRT EDİLEMEZ — işlem yeniden gönderilmedi. Güncel değeri kontrol edin.${ek}` };
    return null;
  };
  // Tek gönderim: kayıt ÖNCE tarayıcıya yazılır. Döner: "ok" | "belirsiz" | "ret".
  const tanimGonder = async (k, basari) => {
    stk2TanimBelirsizYaz(k);
    try {
      await stk2Rpc(k.islem, k.govde);
      setTanimBelirsiz(null);
      setIleti({ tur: "ok", metin: basari || `${(STK2_TANIM_ISLEM[k.islem] || {}).ad || "İşlem"} kaydedildi.` });
      return "ok";
    } catch (e) {
      if (stk2SonucBelirsizMi(e)) { setTanimBelirsiz(k); setIleti(tanimBelirsizIleti(k)); return "belirsiz"; }
      const t = STK2_TANIM_ISLEM[k.islem] || {};
      if (t.sonrakiKod && e.kod === t.sonrakiKod) {
        // Ön denetimde ad yoktu (ekleme) / depo vardı (silme): bu ret, yanıtı kaybolan önceki denemenin ya da başka cihazın sonucudur.
        let d = null;
        try { d = await stk2TanimDurumu(k); } catch (x) { d = null; }
        if (d === "oldu" || d === "istenen" || d === "farkli") {
          setTanimBelirsiz(null);
          setIleti(tanimDurumIletisi(d, k, String(e.message || e)));
          return d === "farkli" ? "ret" : "ok";
        }
        if (d === null) { setTanimBelirsiz(k); setIleti(tanimBelirsizIleti(k)); return "belirsiz"; }
      }
      setTanimBelirsiz(null);
      setIleti({ tur: "ret", metin: `Kaydedilmedi — hiçbir değişiklik yapılmadı.\n${String(e.message || e)}` });
      return "ret";
    } finally { setYenile((n) => n + 1); }
  };
  const tanimCalistir = async (islem, govde, basari) => {
    if (stk2TanimBelirsizOku()) { setIleti(tanimBelirsizIleti(stk2TanimBelirsizOku())); return false; }
    const t = STK2_TANIM_ISLEM[islem] || {};
    let onceki = [];
    if (t.yeni) {
      // Ön denetim: bu adla aktif kayıt zaten varsa hiç gönderilmez (sunucu da reddederdi; ama o ret yukarıda "tamamlanmış" sayılmasın).
      try { onceki = (await stk2Oku(`${t.tablo}?aktif=is.true&select=id,ad`)).filter((x) => stk2AyniAd(x.ad, govde[t.adAlani])).map((x) => x.id); }
      catch (e) { setIleti({ tur: "ret", metin: `Liste okunamadı — kayıt yapılmadı (${String(e.message || e).slice(0, 120)}).` }); return false; }
      if (onceki.length) { setIleti({ tur: "ret", metin: `Bu adla aktif kayıt zaten var: «${String(govde[t.adAlani]).trim()}» — kayıt yapılmadı.` }); return false; }
    }
    return (await tanimGonder({ islem, govde, onceki, zaman: new Date().toISOString() }, basari)) === "ok";
  };
  const tanimDogrula = async (k0) => {
    const k = k0 || stk2TanimBelirsizOku();
    if (!k) return;
    setTanimCozuluyor(true);
    try {
      const d = await stk2TanimDurumu(k);
      const ad = (STK2_TANIM_ISLEM[k.islem] || {}).ad || k.islem;
      if (d !== "olmadi") { setTanimBelirsiz(null); setIleti(tanimDurumIletisi(d, k)); setYenile((n) => n + 1); }
      else setIleti({ tur: "belirsiz", metin: `${ad}: istenen sonuç sunucuda şu an görünmüyor — istek ulaşmamış, hâlâ işleniyor ya da başka bir cihaz sonradan değiştirmiş `
        + `olabilir. Yeniden göndermeden önce güncel değeri kontrol edin. "Aynı işlemi yeniden gönder" eklemede çift kayıt üretmez; düzenleme, silme ve `
        + `aktiflikte ise o anki değerin üstüne yazar.` });
    } catch (e) {
      setIleti({ tur: "belirsiz", metin: `Sonuç hâlâ belirsiz: sunucu okunamadı (${String(e.message || e).slice(0, 120)}). Bağlantı gelince yeniden doğrulayın.` });
    } finally { setTanimCozuluyor(false); }
  };
  const tanimYenidenGonder = async () => {
    const k = stk2TanimBelirsizOku();
    if (!k) return;
    setTanimCozuluyor(true);
    try { await tanimGonder(k); } finally { setTanimCozuluyor(false); }
  };
  useEffect(() => { if (tanimBelirsiz && durum && durum.acik_donem) tanimDogrula(tanimBelirsiz); }, [durum && durum.acik_donem]); // eslint-disable-line

  if (durum && durum.kurulu === false) {
    return <div style={{ padding: 16 }} data-stk2-durum="kurulu-degil"><div style={stk2Kutu}>Yeni stok modeli bu veritabanında kurulu değil.</div></div>;
  }
  // E2–E4: işçilik kaydı bir üretim belgesine ve bir kişiye bağlı — sekme Üretim + Cari görüntülemesini de ister (sunucu stk2_a4_iscilik_belge).
  const iscBelge = yetki("uretim", "goruntuleme") && yetki("cari", "goruntuleme");
  // A4-4E (236 §2): düzeltme sekmesi hakedis.duzelt YA DA hakedis.onayla + ucret.gor + belge (sunucu stk2_a4d_okur_yetki). Talep açma ayrıca
  // A3 geri alma ekranında (stok.silme + uretim.teslim_al; tutar görmez) — bu sekmeyi gerektirmez.
  // A5: sevk sekmesi sevk listesini okuyabilen kullanıcıya (sunucu stk2_a5_okur ile aynı: stok / sipariş görüntüleme ya da stok sevk).
  const sevkSekme = a5 && (yetki("stok", "goruntuleme") || yetki("siparis", "goruntuleme") || yetki("stok", "sevk"));
  const hkzSekme = !!(a3 && m4 && iscBelge && yetki("ucret", "gor") && (yetki("hakedis", "duzelt") || yetki("hakedis", "onayla")));
  // Dilim 8: Faturalar sekmesi M8 kuruluysa ve kullanıcı bir fatura iznine ya da belge görmeye (cari / muhasebe görüntüleme; sunucu stk2_m8_okur
  // ile aynı) sahipse. Tutarı görmek ayrıca fiyat izni ister (görünüm maskeler).
  const faturaSekme = !!(a2 && m8 && (yetki("fatura", "satis") || yetki("fatura", "alis") || yetki("fatura", "alis_onay") || yetki("cari", "goruntuleme") || yetki("muhasebe", "goruntuleme")));
  const sekmeler = a2
    ? [["fis", "Yeni fiş"], ["kabul", "Mal kabul"], ["bekleyen", "Bekleyenler"], ["ihtiyac", "İhtiyaçlar (ayırma)"], ...(sevkSekme ? [["sevk", "Satış sevki"]] : []), ...(faturaSekme ? [["fatura", "Faturalar"]] : []), ...(a3 ? [["recete", "Reçete doğrulama"], ["uretim", "Üretime başlat"], ["isver", "İşi Ver"], ["teslim", "Teslim Al"], ["malzeme", "Malzeme hesabı"], ["utanim", "Üretim tanımları"]] : []), ...(a3 && m4 && yetki("ucret", "gor") ? [["ucret", "Ücret önerileri"], ["utanimu", "Ücret tanımları"]] : []), ...(a3 && m4 && iscBelge && (yetki("ucret", "tamamla") || yetki("ucret", "ucretsiz_dogrula")) ? [["uacik", "Ücreti açık teslimler"]] : []), ...(a3 && m4 && iscBelge && (yetki("ucret", "gor") || yetki("ucret", "tamamla") || yetki("ucret", "ucretsiz_dogrula")) ? [["iscilik", "İşçilik kayıtları"]] : []), ...(a3 && m4 && iscBelge && yetki("hakedis", "hazirla") && yetki("ucret", "gor") ? [["hhazirla", "Hakediş taslağı"]] : []), ...(a3 && m4 && iscBelge && yetki("hakedis", "sinif_yonet") ? [["hsinif", "Ücretlendirme sınıfları"]] : []), ...(a3 && m4 && iscBelge && yetki("hakedis", "onayla") && yetki("ucret", "gor") ? [["honay", "Hakediş onayı"]] : []), ...(hkzSekme ? [["hduzelt", "Hakediş düzeltme"]] : []), ["fisler", "Fişler"], ["bakiye", "Depo durumu"], ["tanim", "Tanımlar"]]
    : [["fis", "Yeni fiş"], ["fisler", "Fişler"], ["bakiye", "Depo bakiyesi"], ["tanim", "Tanımlar"]];
  // AÇILIŞ STOĞU (1.744.944, K-E8-1 — kullanıcı, 17 Aralık: "mevcut yöneticiye özel ACL açılış fişi için sade ekran kullan; normal girişle
  // karıştırma"). Sunucu ACL'yi zaten yalnız Yönetici'ye açıyor (M1 `stk2_fis_yaz`: `stk2_yonetici()` + stok.kaydetme). Sekme yalnız Yönetici
  // rolüne görünür; "Yeni fiş" (GİR / ÇIK / TRF) düğmeleri arasına KONMAZ — ayrı sekme, sabit tür. Sunucu yine her istekte denetler.
  const acilisSekme = !!yonetici && yetki("stok", "kaydetme");
  if (acilisSekme) sekmeler.splice(1, 0, ["acilis", "Açılış stoğu"]);
  const geriYetkili = (tur) => yetki("stok", "silme") && (!STK2_GERI_EK_YETKI[tur] || yetki("stok", STK2_GERI_EK_YETKI[tur]));
  // A3-E1 ihtiyaç bileşeninin ortak girdileri: sekmede ve eşleme adımının içinde (M2113 sonrası, aynı formun altında) aynı nesne.
  const ihtiyacEki = { depolar, nedenler, ayirmaYetkili: yetki("stok", "ayirma"), devirYetkili: yetki("stok", "devir"), yoldaYetkili: yetki("stok", "mal_kabul"),
    geriYetkili, yazilabilir: fisYazilabilir, gonder, setIleti, yenile, setYenile };
  return (
    <div style={{ padding: 16, color: "var(--erp-text)" }} data-stk2-modul="1">
      <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Stok (yeni model)</h2>
      {/* Başka kullanıcının / firmanın ya da sahipsiz eski belirsiz kayıtlar: yalnız sayı (158-stk2-sahip). */}
      <Stk2BelirsizDigerUyari />
      {durum && durum.hata && <Stk2Ileti ileti={{ tur: "ret", metin: durum.hata }} />}
      {durum && durum.acik_donem === "D0" && (
        <div data-stk2-serit="d0" style={{ ...stk2Kutu, borderColor: "var(--erp-info)" }}>Yeni stok yolu kapalı (D0). Stok işlemleri bugünkü Stok ekranından yapılır; burada yalnız tanımlar hazırlanabilir.</div>
      )}
      {durduruldu && (
        <div data-stk2-serit="durdurma" style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)" }}>Stok yazmaları durduruldu: {durum.durdurma_nedeni || "neden yazılmadı"}</div>
      )}
      {belirsiz && (
        <div data-stk2-belirsiz={belirsiz.istek} style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)" }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Sonucu belirsiz işlem: {STK2_A2_ISLEM[belirsiz.tur] ? `${STK2_A2_ISLEM[belirsiz.tur].ad}${belirsiz.etiket ? ` (${belirsiz.etiket})` : ""}` : belirsiz.tur === "geri" ? `fiş geri alma (${belirsiz.fisNo || belirsiz.fisId})` : `${STK2_TUR_AD[belirsiz.form && belirsiz.form.tur] || ""} fişi`} · işlem kimliği {belirsiz.istek}</div>
          <div style={{ marginBottom: 8 }}>Bu işlem çözülene kadar yeni stok işlemi yapılamaz. Form ve işlem kimliği korunuyor.</div>
          <button type="button" data-stk2="dogrula" disabled={cozuluyor} style={stk2Dugme(false, cozuluyor)} onClick={() => belirsizDogrula()}>Durumu doğrula</button>{" "}
          <button type="button" data-stk2="yeniden-gonder" disabled={cozuluyor} style={stk2Dugme(true, cozuluyor)} onClick={yenidenGonder}>Aynı işlemi yeniden gönder</button>
        </div>
      )}
      {tanimBelirsiz && (
        <div data-stk2-tanim-belirsiz={tanimBelirsiz.islem} style={{ ...stk2Kutu, borderColor: "var(--erp-wait)", background: "var(--erp-wait-tint)" }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Sonucu belirsiz tanım işlemi: {(STK2_TANIM_ISLEM[tanimBelirsiz.islem] || {}).ad || tanimBelirsiz.islem}
            {tanimBelirsiz.govde && tanimBelirsiz.govde.p_ad ? ` «${tanimBelirsiz.govde.p_ad}»` : ""}</div>
          <div style={{ marginBottom: 8 }}>Bu işlem çözülene kadar tanım değiştirilemez.</div>
          <button type="button" data-stk2="tanim-dogrula" disabled={tanimCozuluyor} style={stk2Dugme(false, tanimCozuluyor)} onClick={() => tanimDogrula()}>Durumu doğrula</button>{" "}
          <button type="button" data-stk2="tanim-yeniden-gonder" disabled={tanimCozuluyor} style={stk2Dugme(true, tanimCozuluyor)} onClick={tanimYenidenGonder}>Aynı işlemi yeniden gönder</button>
        </div>
      )}
      <Stk2Ileti ileti={ileti} onKapat={() => setIleti(null)} />
      <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
        {sekmeler.map(([k, ad]) => (
          <button key={k} type="button" data-stk2-sekme={k} onClick={() => { setSekme(k); setIhtiyacOdak(null); }} style={stk2Dugme(sekme === k, false)}>{ad}</button>
        ))}
      </div>
      {sekme === "fis" && (
        <Stk2FisFormu urunler={urunler} depolar={depolar} birimler={birimler} nedenler={nedenler} yetkili={yetki("stok", "kaydetme")}
          yazilabilir={fisYazilabilir} belirsiz={belirsiz} formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {sekme === "acilis" && acilisSekme && (
        <Stk2FisFormu sabitTur="ACL" urunler={urunler} depolar={depolar} birimler={birimler} nedenler={nedenler} yetkili={yetki("stok", "kaydetme")}
          yazilabilir={fisYazilabilir} belirsiz={belirsiz} formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {sekme === "kabul" && a2 && (
        <Stk2MalKabul urunler={urunler} depolar={depolar} birimler={birimler} yetkili={yetki("stok", "mal_kabul")} yazilabilir={fisYazilabilir} ihtiyacEki={ihtiyacEki}
          belirsiz={belirsiz} formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {sekme === "bekleyen" && a2 && (
        <Stk2Bekleyenler birimler={birimler} kabulYetkili={yetki("stok", "mal_kabul")} onayYetkili={yetki("stok", "tartim_sapma_onay")}
          yazilabilir={fisYazilabilir} formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {sekme === "ihtiyac" && a2 && <Stk2Ihtiyaclar {...ihtiyacEki} odak={ihtiyacOdak || undefined} />}
      {sekme === "sevk" && a2 && sevkSekme && (
        <Stk2SatisSevk depolar={depolar} birimler={birimler} sevkYetkili={yetki("stok", "sevk")} ayirmaYetkili={yetki("stok", "ayirma")} geriYetkili={geriYetkili}
          yazilabilir={fisYazilabilir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} ihtiyacEki={ihtiyacEki}
          firma={(tanimlar && tanimlar.firmaBilgileri) || null} faturaliSevk={!!m8 && yetki("fatura", "satis")} />
      )}
      {sekme === "fatura" && faturaSekme && (
        <Stk2Faturalar yetki={yetki} yazilabilir={fisYazilabilir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} birimler={birimler}
          firma={(tanimlar && tanimlar.firmaBilgileri) || null} depolar={depolar} />
      )}
      {sekme === "uretim" && a2 && a3 && (
        <Stk2UretimBaslat urunler={urunler} tanimlar={tanimlar} depolar={depolar} birimler={birimler} acikDonem={durum && durum.acik_donem}
          baslatYetkili={yetki("uretim", "uretim_baslat")} ayirmaYetkili={yetki("stok", "ayirma")} yazilabilir={fisYazilabilir}
          formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile}
          receteDogrulamaAc={(id) => { setReceteUrun(id); setSekme("recete"); }} />
      )}
      {sekme === "isver" && a2 && a3 && (
        <Stk2IsVer urunler={urunler} tanimlar={tanimlar} depolar={depolar} birimler={birimler} yetkili={yetki("uretim", "malzeme_ver")} yazilabilir={fisYazilabilir}
          formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {/* A3-E4: Teslim Al yalnız uretim.teslim_al ile (İşi Ver yetkisi yetmez, gerekmez — sunucu da aynı). */}
      {sekme === "teslim" && a2 && a3 && (
        <Stk2TeslimAl urunler={urunler} tanimlar={tanimlar} depolar={depolar} birimler={birimler} yetkili={yetki("uretim", "teslim_al")} ayirmaYetkili={yetki("stok", "ayirma")} yazilabilir={fisYazilabilir}
          formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {/* A3-E5: iade / aktar / kapat malzeme_ver; çöz ayrıca stok.ayirma; eksikle kapat ayrı anahtar; geri alma stok.silme + işlemin anahtarı. */}
      {sekme === "malzeme" && a2 && a3 && (
        <Stk2MalzemeHesabi depolar={depolar} tanimlar={tanimlar} nedenler={nedenler} yetkiMalzeme={yetki("uretim", "malzeme_ver")} yetkiAyirma={yetki("stok", "ayirma")}
          yetkiEksikle={yetki("uretim", "eksikle_kapat")} yetkiSilme={yetki("stok", "silme")} yazilabilir={fisYazilabilir}
          yetkiBaslat={yetki("uretim", "uretim_baslat")} yetkiTeslim={yetki("uretim", "teslim_al")} yetkiTelafi={yetki("uretim", "hurda_telafi")}
          ihtiyacAc={(uretimId, ihtiyacId) => { setIhtiyacOdak({ uretim_id: uretimId, ihtiyac_id: ihtiyacId }); setSekme("ihtiyac"); }}
          hkzDuzeltmeAc={hkzSekme && yetki("hakedis", "duzelt") ? (islemId) => { setHkzIslem(islemId); setSekme("hduzelt"); } : null}
          formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {/* A3 13. tur: hurda durumları yalnız Tanımlar düzenleme yetkisiyle (stok düzenleme yetmez — sunucu da aynı). */}
      {sekme === "utanim" && a2 && a3 && (
        <Stk2UretimTanimlari durumYetkili={yetki("tanimlar", "duzenleme")} fasonYetkili={yetki("cari", "duzenleme")} yazilabilir={fisYazilabilir}
          gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {sekme === "recete" && a2 && a3 && (
        <Stk2ReceteDogrulama urunler={urunler} yetkili={yetki("uretim", "recete_dogrula")} yazilabilir={fisYazilabilir} baslangicUrun={receteUrun}
          formSifir={formSifir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {/* A4-1E / E1: öneri listesi ucret.gor; onay ucret.tanimla + ucret.gor (sunucu ikisini de ister — Q1). Ücret yazmaları belirsiz sonucu
          kendi anahtarında tutar (159 STK2_UCRET_BELIRSIZ_ANAHTAR); modülün stok belirsizliğinden bağımsızdır. */}
      {sekme === "ucret" && a3 && m4 && yetki("ucret", "gor") && (
        <Stk2UcretOnerileri gorYetkili={yetki("ucret", "gor")} tanimlaYetkili={yetki("ucret", "tanimla") && yetki("ucret", "gor")} />
      )}
      {/* A4-1E / E2–E4 (159-stk2-ucret-yonetim): her kural sunucuda ayrıca; buradaki kapılar yalnız gösterim. */}
      {sekme === "utanimu" && a3 && m4 && yetki("ucret", "gor") && (
        <Stk2UcretTanimlari urunler={urunler} tanimlar={tanimlar} tanimlaYetkili={yetki("ucret", "tanimla")} ucretsizYetkili={yetki("ucret", "ucretsiz_dogrula")}
          cariGor={yetki("cari", "goruntuleme")} />
      )}
      {sekme === "uacik" && a3 && m4 && iscBelge && (yetki("ucret", "tamamla") || yetki("ucret", "ucretsiz_dogrula")) && (
        <Stk2UcretAcikTeslimler gorYetkili={yetki("ucret", "gor")} tamamlaYetkili={yetki("ucret", "tamamla")} ucretsizYetkili={yetki("ucret", "ucretsiz_dogrula")} />
      )}
      {sekme === "iscilik" && a3 && m4 && iscBelge && (yetki("ucret", "gor") || yetki("ucret", "tamamla") || yetki("ucret", "ucretsiz_dogrula")) && (
        <Stk2IscilikKayitlari gorYetkili={yetki("ucret", "gor")} />
      )}
      {/* A4-2E (159-stk2-hakedis): iki AYRI sekme, iki ayrı yetki. Taslak: hakedis.hazirla + ucret.gor + belge; sınıf: hakedis.sinif_yonet + belge.
          Biri diğerini açmaz; ücret görme hiçbirini kendiliğinden vermez (sunucu da aynı — H-P1 / H-K*). */}
      {sekme === "hhazirla" && a3 && m4 && iscBelge && yetki("hakedis", "hazirla") && yetki("ucret", "gor") && <Stk2HakedisTaslak />}
      {sekme === "hsinif" && a3 && m4 && iscBelge && yetki("hakedis", "sinif_yonet") && <Stk2HakedisSiniflar tanimlar={tanimlar} />}
      {/* A4-3E (159-stk2-hakedis2-onay): onay / red. hakedis.onayla + ucret.gor + belge; hiçbir modülde kaydetme gerekmez (sunucu stk2_a4o_yetki).
          Onay yetkisi taslak hazırlamayı vermez; hazırlama onayı vermez. M4-3 kurulu değilse liste "kurulu değil" yazar. */}
      {sekme === "honay" && a3 && m4 && iscBelge && yetki("hakedis", "onayla") && yetki("ucret", "gor") && <Stk2HakedisOnay hazirlaYetkili={yetki("hakedis", "hazirla")} />}
      {/* A4-4E (159-stk2-hakedis3-duzeltme): hazırla / iptal duzelt; kesinleştir / red / talep reddi onayla; teslim türünde kesinleştirenin A3
          geri alma yetkisi ayrıca (yalnız bilgi). Sunucu her uçta ayrıca denetler. */}
      {sekme === "hduzelt" && hkzSekme && (
        <Stk2HakedisDuzeltme duzeltYetkili={yetki("hakedis", "duzelt")} onayYetkili={yetki("hakedis", "onayla")}
          a3GeriYetkili={yetki("stok", "silme") && yetki("uretim", "teslim_al")} baslangicIslem={hkzIslem} baslangicTemizle={() => setHkzIslem(null)} />
      )}
      {sekme === "fisler" && (
        <Stk2Fisler nedenler={nedenler} a2={a2} geriYetkili={geriYetkili} yazilabilir={fisYazilabilir} gonder={gonder} setIleti={setIleti} yenile={yenile} setYenile={setYenile} />
      )}
      {sekme === "bakiye" && <Stk2Bakiye depolar={depolar} a2={a2} yenile={yenile} />}
      {sekme === "tanim" && (
        <Stk2Tanimlar urunler={urunler} depolar={depolar} birimler={birimler} nedenler={nedenler} yetkili={tanimYetki} silYetkili={tanimSilYetki}
          urunYetkili={yetki("stok", "duzenleme")} tanimCalistir={tanimCalistir} tanimKilitli={!!tanimBelirsiz} yenile={yenile} setIleti={setIleti}
          a2={a2} a3={a3} tartimYetkili={yetki("stok", "duzenleme") && yetki("stok", "tartim_sapma_onay")} gecmisYetkili={yetki("stok", "tartim_sapma_onay")} />
      )}
    </div>
  );
}

// ─────────────── Yeni fiş: GİR / ÇIK / TRF ───────────────
// `sabitTur` (1.744.944): "ACL" → açılış stoğu sekmesi (yalnız Yönetici; tür düğmesi yok, tür değişmez). Belirsiz fiş kopyası yalnız kendi
// türünün formuna geri yüklenir (açılış fişi "Yeni fiş" formunda, giriş fişi açılış formunda görünmez); kilit ise her iki formda da geçerli.
function Stk2FisFormu({ urunler, depolar, birimler, nedenler, yetkili, yazilabilir, belirsiz, formSifir, gonder, setIleti, yenile, setYenile, sabitTur }) {
  const bos = { tur: sabitTur || "GIR", depoId: "", kaynakId: "", hedefId: "", nedenId: "", aciklama: "", satirlar: [] };
  const kendiTuru = (f) => !!f && ((f.tur === "ACL") === (sabitTur === "ACL"));
  // Belirsiz FİŞ işlemi varsa form onun kopyasından gelir (sayfa yenilense de) ve kilitlidir.
  const [form, setForm] = useState(() => (belirsiz && belirsiz.tur === "fis" && kendiTuru(belirsiz.form) ? belirsiz.form : bos));
  useEffect(() => { if (belirsiz && belirsiz.tur === "fis" && kendiTuru(belirsiz.form)) setForm(belirsiz.form); }, [belirsiz && belirsiz.istek]); // eslint-disable-line
  const kilitli = !!belirsiz;
  useEffect(() => { if (formSifir) setForm((f) => ({ ...bos, tur: f.tur, depoId: f.depoId, kaynakId: f.kaynakId, hedefId: f.hedefId })); }, [formSifir]); // eslint-disable-line
  const [urunId, setUrunId] = useState("");
  const [secim, setSecim] = useState(null);        // { ayar, urunBirimleri, varyantlar }
  const [miktarlar, setMiktarlar] = useState({});  // varyant_id → girilen (metin)
  const [birimId, setBirimId] = useState("");
  const [bakiye, setBakiye] = useState({});        // "varyant|depo" → miktar (metin)
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const aktifDepolar = depolar.filter((d) => d.aktif);
  const depoAd = (id) => (depolar.find((d) => d.id === id) || {}).ad || "?";
  const birimAd = (id) => (birimler.find((b) => b.id === id) || {}).ad || "?";
  const alan = STK2_TUR_ALAN[form.tur];
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const bakiyeOku = useCallback(async (varyantlar) => {
    if (!varyantlar.length) return;
    const r = await stk2Oku(`stk2_bakiye_v?select=varyant_id,depo_id,miktar&varyant_id=in.(${varyantlar.map(stk2Q).join(",")})`);
    setBakiye((b) => { const y = { ...b }; r.forEach((x) => { y[`${x.varyant_id}|${x.depo_id}`] = String(x.miktar); }); return y; });
  }, []);
  // Satırlardaki varyantların bakiyesi (form geri yüklendiğinde / kayıttan sonra) yeniden okunur.
  useEffect(() => { bakiyeOku(Array.from(new Set(form.satirlar.map((s) => s.varyant_id)))).catch(() => {}); }, [yenile]); // eslint-disable-line

  const urunSec = async (id) => {
    setUrunId(id); setSecim(null); setMiktarlar({}); setBirimId("");
    if (!id) return;
    try {
      const [ayar, ub, vr] = await Promise.all([
        stk2Oku(`urun_stok_ayar?urun_id=eq.${stk2Q(id)}&select=urun_id,ana_birim_id,varsayilan_depo_id,ondalik,adim`),
        stk2Oku(`urun_birim?urun_id=eq.${stk2Q(id)}&aktif=is.true&select=birim_id,katsayi,kullanim`),
        stk2Oku(`stk2_varyant_v?urun_id=eq.${stk2Q(id)}&aktif=is.true&select=varyant_id,urun_id,renk_id,renk_ad,renk_kod,olcu_id,olcu_ad`),
      ]);
      setSecim({ ayar: ayar[0] || null, urunBirimleri: ub, varyantlar: vr });
      if (ayar[0]) {
        setBirimId(ayar[0].ana_birim_id);
        const vd = ayar[0].varsayilan_depo_id;
        if (vd && !kilitli) setForm((f) => (!f.depoId && f.tur !== "TRF" ? { ...f, depoId: vd } : f));
      }
      await bakiyeOku(vr.map((v) => v.varyant_id));
    } catch (e) { setIleti({ tur: "ret", metin: `Ürün bilgisi okunamadı: ${String(e.message || e).slice(0, 200)}` }); }
  };

  // İzinli birimler: ana birim (katsayı 1) + bu işlem için izinli, aktif ürün birimleri. Liste bayatsa sunucu M2052 / M2053 der.
  const izinli = (() => {
    if (!secim || !secim.ayar) return [];
    const l = [{ birim_id: secim.ayar.ana_birim_id, katsayi: "1" }];
    secim.urunBirimleri.forEach((u) => { if ((u.kullanim || []).includes(alan) && (birimler.find((b) => b.id === u.birim_id) || {}).aktif) l.push({ birim_id: u.birim_id, katsayi: String(u.katsayi) }); });
    return l;
  })();

  // Renk × ölçü matrisi KİMLİKLE. Etiket = ad (+ kod); aynı etiketli iki ayrı kimlik "ayırt edilemiyor" → girilemez.
  const matris = (() => {
    if (!secim) return null;
    const v = secim.varyantlar;
    const renkler = []; const olculer = [];
    v.forEach((x) => {
      if (!renkler.some((r) => r.id === x.renk_id)) renkler.push({ id: x.renk_id, ad: x.renk_id ? x.renk_ad : "Renksiz", kod: x.renk_kod });
      if (!olculer.some((o) => o.id === x.olcu_id)) olculer.push({ id: x.olcu_id, ad: x.olcu_id ? x.olcu_ad : "—" });
    });
    const adSay = (l, ad) => l.filter((x) => kimlikAdAnahtari(x.ad) === kimlikAdAnahtari(ad)).length;
    renkler.forEach((r) => { r.etiket = adSay(renkler, r.ad) > 1 ? `${r.ad} (${r.kod || "kodsuz"})` : r.ad; });
    renkler.forEach((r) => { r.ayirtEdilemez = renkler.filter((x) => kimlikAdAnahtari(x.etiket) === kimlikAdAnahtari(r.etiket)).length > 1; });
    olculer.forEach((o) => { o.ayirtEdilemez = adSay(olculer, o.ad) > 1; o.etiket = o.ad; });
    const sira = bedenSirala(olculer.map((o) => o.ad));
    olculer.sort((a, b) => sira.indexOf(a.ad) - sira.indexOf(b.ad));
    renkler.sort((a, b) => String(a.etiket).localeCompare(String(b.etiket), "tr"));
    const hucre = (r, o) => v.find((x) => x.renk_id === r.id && x.olcu_id === o.id) || null;
    return { renkler, olculer, hucre };
  })();

  const satirlaraEkle = () => {
    if (!secim || !secim.ayar) { setIleti({ tur: "ret", metin: "Bu ürünün stok ayarı (ana birim) yok — Tanımlar › Ürün stok ayarı." }); return; }
    const b = izinli.find((x) => x.birim_id === birimId);
    if (!b) { setIleti({ tur: "ret", metin: "Birim seçin (yalnız bu işlem için izinli birimler)." }); return; }
    const yeni = [];
    for (const [vid, m] of Object.entries(miktarlar)) {
      const g = String(m || "").trim().replace(",", ".");
      if (!g) continue;
      if (!/^\d+(\.\d+)?$/.test(g) || Number(g) <= 0) { setIleti({ tur: "ret", metin: `Miktar sıfırdan büyük bir sayı olmalı: "${m}"` }); return; }
      const vv = secim.varyantlar.find((x) => x.varyant_id === vid);
      const ana = stk2Carp(g, b.katsayi);
      if (!vv || ana == null) { setIleti({ tur: "ret", metin: "Seçilen hücre için varyant ya da katsayı okunamadı — kayıt eklenmedi." }); return; }
      yeni.push({ anahtar: uid("st"), urun_id: urunId, urun_ad: vv.urun_ad || ((urunler || []).find((u) => u.id === urunId) || {}).ad,
        varyant_id: vid, renk_ad: vv.renk_id ? vv.renk_ad : "Renksiz", renk_kod: vv.renk_kod, olcu_ad: vv.olcu_id ? vv.olcu_ad : "—",
        girilen: g, birim_id: b.birim_id, birim_ad: birimAd(b.birim_id), katsayi: b.katsayi, ana, ana_birim_ad: birimAd(secim.ayar.ana_birim_id) });
    }
    if (!yeni.length) { setIleti({ tur: "ret", metin: "Miktar girilmedi." }); return; }
    setForm((f) => ({ ...f, satirlar: [...f.satirlar, ...yeni] }));
    setMiktarlar({});
    setIleti(null);
  };

  // Önizleme: satırlar sırayla uygulanır (aynı varyant / depo birden çok satırda birikir).
  const onizleme = (() => {
    const y = { ...bakiye }; const sonuc = {};
    form.satirlar.forEach((s) => {
      const uy = (depo, isaret) => { const k = `${s.varyant_id}|${depo}`; const once = y[k] || "0"; const sonra = stk2Topla(once, isaret < 0 ? `-${s.ana}` : s.ana); y[k] = sonra; return { once, sonra }; };
      if (form.tur === "TRF") sonuc[s.anahtar] = { kaynak: form.kaynakId ? uy(form.kaynakId, -1) : null, hedef: form.hedefId ? uy(form.hedefId, 1) : null };
      else sonuc[s.anahtar] = { depo: form.depoId ? uy(form.depoId, form.tur === "CIK" ? -1 : 1) : null };
    });
    return sonuc;
  })();
  const eksi = (x) => x && /^-/.test(String(x.sonra));

  const eksikler = [];
  if (!form.satirlar.length) eksikler.push("satır yok");
  if (form.tur === "TRF") { if (!form.kaynakId || !form.hedefId) eksikler.push("kaynak ve hedef depo seçilmeli"); else if (form.kaynakId === form.hedefId) eksikler.push("kaynak ve hedef aynı"); }
  else if (!form.depoId) eksikler.push("depo seçilmeli");
  if (form.tur === "CIK" && !form.nedenId) eksikler.push("çıkış nedeni seçilmeli");

  const kaydet = async () => {
    if (!yetkili || !yazilabilir || eksikler.length || gonderiliyor) return;
    // GÖNDERİLEN FORM = BASILDIĞI ANIN FOTOĞRAFI (bilinçli): gönderim süresince form kilitlidir (gonderiliyor), gövde ve belirsiz kaydı
    // bu fotoğraftan kurulur; bekleme sırasında ekranda değişen bir şey gönderilmiş içeriği değiştiremez.
    const fs = form;
    setGonderiliyor(true);
    try {
      // KİMLİK KAPISI: seçilen varyantlar sunucudan yeniden okunur; yok / pasif / başka ürüne ait → kayıt DURUR (tahmin yok).
      const ids = Array.from(new Set(fs.satirlar.map((s) => s.varyant_id)));
      let gercek;
      try { gercek = await stk2Oku(`stk2_varyant_v?varyant_id=in.(${ids.map(stk2Q).join(",")})&select=varyant_id,urun_id,aktif`); }
      catch (e) { setIleti({ tur: "ret", metin: `Varyantlar doğrulanamadı — kayıt yapılmadı (${String(e.message || e).slice(0, 120)}).` }); return; }
      const sorun = fs.satirlar.map((s, i) => {
        const g = gercek.find((x) => x.varyant_id === s.varyant_id);
        if (!g) return `Satır ${i + 1}: varyant sunucuda bulunamadı`;
        if (!g.aktif) return `Satır ${i + 1}: varyant pasif`;
        if (g.urun_id !== s.urun_id) return `Satır ${i + 1}: varyant seçilen ürüne ait değil`;
        return null;
      }).filter(Boolean);
      if (sorun.length) { setIleti({ tur: "ret", metin: `Eşleşme doğrulanamadı — kayıt yapılmadı:\n${sorun.join("\n")}\nÜrünü yeniden seçin.` }); return; }
      const istek = uid("stk2");
      const p = { istek, tur: fs.tur, satirlar: fs.satirlar.map((s) => ({
        varyant_id: s.varyant_id, urun_id: s.urun_id, ...(fs.tur === "TRF" ? {} : { depo_id: fs.depoId }),
        girilen_miktar: Number(s.girilen), birim_id: s.birim_id, katsayi: Number(s.katsayi), ana_miktar: Number(s.ana) })) };
      if (fs.tur === "TRF") { p.kaynak_depo_id = fs.kaynakId; p.hedef_depo_id = fs.hedefId; }
      if (fs.tur === "CIK") p.neden_id = fs.nedenId;
      if (fs.aciklama.trim()) p.aciklama = fs.aciklama.trim();
      const s = await gonder({ tur: "fis", istek, govde: JSON.stringify({ p }), form: fs, zaman: new Date().toISOString() });
      if (s.ok) {
        setIleti({ tur: "ok", metin: `Fiş ${(s.r && s.r.no) || ""} yazıldı (${STK2_TUR_AD[fs.tur]}, ${fs.satirlar.length} satır).` });
        setForm({ ...bos, tur: fs.tur, depoId: fs.depoId, kaynakId: fs.kaynakId, hedefId: fs.hedefId });
        setYenile((n) => n + 1);
        await bakiyeOku(ids).catch(() => {});
      } else if (!s.belirsiz) {
        // Kesin ret (ör. M2060 başka cihaz stoğu kullandı): form korunur, önizleme sunucunun güncel bakiyesine çekilir.
        await bakiyeOku(ids).catch(() => {});
      }
    } finally { setGonderiliyor(false); }
  };

  const pasifYaz = kilitli;
  return (
    <div data-stk2-fis-formu="1" data-stk2-sabit-tur={sabitTur || ""}>
      <div style={stk2Kutu}>
        {sabitTur === "ACL" ? (
          <div data-stk2-acilis-aciklama="1" style={{ marginBottom: 10, fontSize: 13, lineHeight: 1.5 }}>
            <b>Açılış stoğu</b> — yalnız Yönetici. Kurulumda depodaki ilk stok bu fişle girilir (fiş türü «Açılış»). Günlük mal girişi
            buradan yapılmaz: «Yeni fiş › Giriş» ya da «Mal kabul» kullanılır. Yanlış açılış «Fişler»den geri alınır; sunucu Yönetici değilse reddeder.
          </div>
        ) : (
        <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
          {["GIR", "CIK", "TRF"].map((t) => (
            <button key={t} type="button" data-stk2-tur={t} disabled={pasifYaz || form.satirlar.length > 0} onClick={() => setF("tur", t)}
              style={stk2Dugme(form.tur === t, pasifYaz || form.satirlar.length > 0)}>{STK2_TUR_AD[t]}</button>
          ))}
          {form.satirlar.length > 0 && <span style={{ alignSelf: "center", fontSize: 12, color: "var(--erp-idle)" }}>Tür satır varken değişmez.</span>}
        </div>
        )}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          {form.tur === "TRF" ? (
            <>
              <label>Kaynak depo <select data-stk2="kaynak" style={stk2Girdi} disabled={pasifYaz} value={form.kaynakId} onChange={(e) => setF("kaynakId", e.target.value)}>
                <option value="">— seçin —</option>{aktifDepolar.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select></label>
              <span style={{ fontWeight: 700 }}>→</span>
              <label>Hedef depo <select data-stk2="hedef" style={stk2Girdi} disabled={pasifYaz} value={form.hedefId} onChange={(e) => setF("hedefId", e.target.value)}>
                <option value="">— seçin —</option>{aktifDepolar.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select></label>
            </>
          ) : (
            <label>Depo <select data-stk2="depo" style={stk2Girdi} disabled={pasifYaz} value={form.depoId} onChange={(e) => setF("depoId", e.target.value)}>
              <option value="">— seçin —</option>{aktifDepolar.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select></label>
          )}
          {form.tur === "CIK" && (
            <label>Neden <select data-stk2="neden" style={stk2Girdi} disabled={pasifYaz} value={form.nedenId} onChange={(e) => setF("nedenId", e.target.value)}>
              <option value="">— seçin —</option>{nedenler.filter((n) => n.aktif && (n.turler || []).includes("CIK")).map((n) => <option key={n.id} value={n.id}>{n.ad}</option>)}</select></label>
          )}
          <label>Açıklama <input data-stk2="aciklama" style={{ ...stk2Girdi, width: 220 }} disabled={pasifYaz} value={form.aciklama} onChange={(e) => setF("aciklama", e.target.value)} /></label>
        </div>
      </div>

      {!pasifYaz && (
        <div style={stk2Kutu} data-stk2-urun-secimi="1">
          <label>Ürün <select data-stk2="urun" style={stk2Girdi} value={urunId} onChange={(e) => urunSec(e.target.value)}>
            <option value="">— seçin —</option>
            {(urunler || []).filter((u) => !u.pasif).slice().sort((a, b) => String(a.ad).localeCompare(String(b.ad), "tr")).map((u) => <option key={u.id} value={u.id}>{u.ad}</option>)}
          </select></label>
          {secim && !secim.ayar && <div data-stk2="ayar-yok" style={{ marginTop: 8, color: "var(--erp-void)" }}>Bu ürünün stok ayarı (ana birim) yok — Tanımlar › Ürün stok ayarı.</div>}
          {secim && secim.ayar && (
            <>
              <div style={{ margin: "8px 0" }}>
                <label>Birim <select data-stk2="birim" style={stk2Girdi} value={birimId} onChange={(e) => setBirimId(e.target.value)}>
                  {izinli.map((b) => <option key={b.birim_id} value={b.birim_id}>{birimAd(b.birim_id)}{b.birim_id === secim.ayar.ana_birim_id ? " (ana birim)" : ` — 1 = ${stk2Sayi(b.katsayi)} ${birimAd(secim.ayar.ana_birim_id)}`}</option>)}
                </select></label>
              </div>
              {matris && matris.renkler.length === 0 && <div data-stk2="varyant-yok">Bu ürünün sunucuda aktif varyantı yok — satır eklenemez.</div>}
              {matris && matris.renkler.length > 0 && (
                <table style={{ borderCollapse: "collapse" }} data-stk2-matris="1">
                  <thead><tr><th style={stk2Hucre}>Renk \ Ölçü</th>{matris.olculer.map((o) => <th key={o.id || "-"} style={stk2Hucre}>{o.etiket}{o.ayirtEdilemez ? " ⚠" : ""}</th>)}</tr></thead>
                  <tbody>{matris.renkler.map((r) => (
                    <tr key={r.id || "-"} data-stk2-renk={r.id || ""}>
                      <td style={stk2Hucre}>{r.etiket}{r.ayirtEdilemez && <div style={{ fontSize: 11, color: "var(--erp-void)" }}>Aynı ad ve kodlu başka renk var — ayırt edilemiyor, girilemez</div>}</td>
                      {matris.olculer.map((o) => {
                        const h = matris.hucre(r, o);
                        const kapali = !h || r.ayirtEdilemez || o.ayirtEdilemez;
                        return (
                          <td key={o.id || "-"} style={stk2Hucre}>
                            {kapali ? <span title={!h ? "Bu renk / ölçü için varyant yok" : "Ayırt edilemiyor"} style={{ color: "var(--erp-idle)" }}>—</span> : (
                              <input data-stk2-hucre={h.varyant_id} style={{ ...stk2Girdi, width: 60 }} value={miktarlar[h.varyant_id] || ""}
                                onChange={(e) => setMiktarlar((m) => ({ ...m, [h.varyant_id]: e.target.value }))} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}</tbody>
                </table>
              )}
              <button type="button" data-stk2="satir-ekle" style={{ ...stk2Dugme(false, false), marginTop: 8 }} onClick={satirlaraEkle}>Satırlara ekle</button>
            </>
          )}
        </div>
      )}

      <div style={stk2Kutu}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Satırlar <span style={{ fontWeight: 400, fontSize: 12, color: "var(--erp-idle)" }}>· bakiye sütunu ÖNİZLEMEDİR; kesin sonucu sunucu belirler</span></div>
        <table style={{ borderCollapse: "collapse", width: "100%" }} data-stk2-satirlar="1">
          <thead><tr>
            <th style={stk2Hucre}>Ürün / renk / ölçü</th><th style={stk2Hucre}>{form.tur === "TRF" ? "Kaynak → Hedef" : "Depo"}</th><th style={stk2Hucre}>Girilen</th>
            <th style={stk2Hucre}>Birim</th><th style={stk2Hucre}>Katsayı</th><th style={stk2Hucre}>Ana miktar</th><th style={stk2Hucre}>Bakiye önizleme (şimdi → sonra)</th><th style={stk2Hucre} />
          </tr></thead>
          <tbody>{form.satirlar.map((s, i) => {
            const o = onizleme[s.anahtar] || {};
            const bk = (x) => (x ? `${stk2Sayi(x.once)} → ${stk2Sayi(x.sonra)}` : "—");
            return (
              <tr key={s.anahtar} data-stk2-satir={i + 1}>
                <td style={stk2Hucre}>{s.urun_ad} / {s.renk_ad}{s.renk_kod ? ` (${s.renk_kod})` : ""} / {s.olcu_ad}</td>
                <td style={stk2Hucre}>{form.tur === "TRF" ? `${form.kaynakId ? depoAd(form.kaynakId) : "?"} → ${form.hedefId ? depoAd(form.hedefId) : "?"}` : (form.depoId ? depoAd(form.depoId) : "?")}</td>
                <td style={stk2Hucre} data-stk2-girilen="1">{stk2Sayi(s.girilen)}</td>
                <td style={stk2Hucre}>{s.birim_ad}</td>
                <td style={stk2Hucre}>{stk2Sayi(s.katsayi)}</td>
                <td style={stk2Hucre} data-stk2-ana="1">{form.tur === "CIK" || form.tur === "TRF" ? "−" : "+"}{stk2Sayi(s.ana)} {s.ana_birim_ad}</td>
                <td style={{ ...stk2Hucre, color: eksi(o.depo) || eksi(o.kaynak) ? "var(--erp-void)" : undefined }} data-stk2-onizleme="1">
                  {form.tur === "TRF" ? `kaynak ${bk(o.kaynak)} · hedef ${bk(o.hedef)}` : bk(o.depo)}
                  {(eksi(o.depo) || eksi(o.kaynak)) && <div style={{ fontSize: 11 }}>Bu depoda yeterli stok görünmüyor (önizleme) — sunucu karar verir</div>}
                </td>
                <td style={stk2Hucre}>{!pasifYaz && <button type="button" style={stk2Dugme(false, false)} onClick={() => setForm((f) => ({ ...f, satirlar: f.satirlar.filter((x) => x.anahtar !== s.anahtar) }))}>Sil</button>}</td>
              </tr>
            );
          })}</tbody>
        </table>
        {!form.satirlar.length && <div style={{ color: "var(--erp-idle)", padding: 6 }}>Henüz satır yok.</div>}
        <div style={{ marginTop: 10, display: "flex", gap: 10, alignItems: "center" }}>
          {yetkili ? (
            <button type="button" data-stk2="kaydet" disabled={!yazilabilir || eksikler.length > 0 || gonderiliyor} onClick={kaydet}
              style={stk2Dugme(true, !yazilabilir || eksikler.length > 0 || gonderiliyor)}>{gonderiliyor ? "Gönderiliyor…" : "Fişi kaydet"}</button>
          ) : <span data-stk2="yetki-yok">Stok fişi kaydetme yetkiniz yok.</span>}
          {eksikler.length > 0 && form.satirlar.length > 0 && <span style={{ fontSize: 12, color: "var(--erp-idle)" }}>{eksikler.join(" · ")}</span>}
        </div>
      </div>
    </div>
  );
}

// ─────────────── Fişler: liste, ayrıntı, geri alma ───────────────
function Stk2Fisler({ nedenler, a2, geriYetkili, yazilabilir, gonder, setIleti, yenile, setYenile }) {
  const [liste, setListe] = useState(null);
  const [turSuz, setTurSuz] = useState("");
  const [acik, setAcik] = useState(null);       // fiş id
  const [ayrinti, setAyrinti] = useState(null); // { satirlar, kullanim }
  const [geriForm, setGeriForm] = useState(null); // { nedenId, aciklama }
  const [calisiyor, setCalisiyor] = useState(false);
  const oku = useCallback(async () => {
    try { setListe(await stk2Oku(`stk2_fis_v?select=*&order=olusturma.desc&limit=200${turSuz ? `&tur=eq.${turSuz}` : ""}`)); }
    catch (e) { setListe([]); setIleti({ tur: "ret", metin: `Fişler okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  }, [turSuz]);
  useEffect(() => { oku(); }, [oku, yenile]);
  const ac = async (id) => {
    if (acik === id) { setAcik(null); setAyrinti(null); return; }
    setAcik(id); setAyrinti(null); setGeriForm(null);
    try {
      const [s, k] = await Promise.all([
        stk2Oku(`stk2_hareket_v?fis_id=eq.${stk2Q(id)}&order=satir_no,miktar&select=*`),
        stk2Oku(`stk2_fis_kullanim_v?giris_fis_id=eq.${stk2Q(id)}&select=kullanan_fis_id,kullanan_fis_no,miktar`),
      ]);
      setAyrinti({ satirlar: s, kullanim: k });
    } catch (e) { setIleti({ tur: "ret", metin: `Fiş ayrıntısı okunamadı: ${String(e.message || e).slice(0, 160)}` }); }
  };
  useEffect(() => { if (acik) { const id = acik; setAcik(null); ac(id); } }, [yenile]); // eslint-disable-line
  const fis = liste && acik ? liste.find((f) => f.id === acik) : null;
  const geriAl = async () => {
    if (!fis || !geriForm || calisiyor) return;
    setCalisiyor(true);
    try {
      const istek = uid("stk2g");
      const p = { istek, fis_id: fis.id };
      if (geriForm.nedenId) p.neden_id = geriForm.nedenId;
      if (geriForm.aciklama.trim()) p.aciklama = geriForm.aciklama.trim();
      const s = await gonder({ tur: "geri", istek, govde: JSON.stringify({ p }), fisId: fis.id, fisNo: fis.no, zaman: new Date().toISOString() });
      if (s.ok) { setIleti({ tur: "ok", metin: `Fiş ${fis.no} geri alındı.` }); setGeriForm(null); setYenile((n) => n + 1); }
    } finally { setCalisiyor(false); }
  };
  return (
    <div data-stk2-fisler="1">
      <div style={{ marginBottom: 10 }}>
        <label>Tür <select data-stk2="tur-suz" style={stk2Girdi} value={turSuz} onChange={(e) => setTurSuz(e.target.value)}>
          <option value="">Hepsi</option>{(a2 ? ["GIR", "CIK", "TRF", "ALG", "AYR", "COZ", "DEV", "YOL", "YCZ"] : ["GIR", "CIK", "TRF"]).map((t) => <option key={t} value={t}>{STK2_TUR_AD[t]}</option>)}</select></label>{" "}
        <button type="button" style={stk2Dugme(false, false)} onClick={oku}>Yenile</button>
      </div>
      {liste && !liste.length && <div style={{ color: "var(--erp-idle)" }}>Fiş yok.</div>}
      {liste && liste.map((f) => (
        <div key={f.id} style={stk2Kutu} data-stk2-fis={f.no}>
          <div style={{ display: "flex", gap: 12, cursor: "pointer", flexWrap: "wrap" }} onClick={() => ac(f.id)}>
            <b>{f.no}</b><span>{STK2_TUR_AD[f.tur] || f.tur}</span>
            <span>{f.tur === "TRF" ? `${f.kaynak_depo_ad} → ${f.hedef_depo_ad}` : f.depolar}</span>
            {f.neden_ad && <span>Neden: {f.neden_ad}</span>}<span>{f.satir_sayisi} satır</span>
            <span>{new Date(f.olusturma).toLocaleString("tr-TR")}</span>
            <span data-stk2-fis-durum={f.iptal ? "geri" : "gecerli"} style={{ color: f.iptal ? "var(--erp-void)" : "var(--erp-ok)" }}>{f.iptal ? "Geri alındı" : "Geçerli"}</span>
          </div>
          {acik === f.id && (
            <div style={{ marginTop: 10 }} data-stk2-ayrinti={f.no}>
              {f.aciklama && <div>Açıklama: {f.aciklama}</div>}
              {f.iptal && <div style={{ color: "var(--erp-void)" }}>Geri alındı: {new Date(f.iptal_zamani).toLocaleString("tr-TR")}{f.iptal_neden_ad ? ` · neden: ${f.iptal_neden_ad}` : ""}{f.iptal_aciklama ? ` · ${f.iptal_aciklama}` : ""}</div>}
              {!ayrinti ? <div>Okunuyor…</div> : (
                <>
                  <table style={{ borderCollapse: "collapse", width: "100%", opacity: f.iptal ? 0.6 : 1, marginTop: 6 }}>
                    <thead><tr><th style={stk2Hucre}>#</th><th style={stk2Hucre}>Ürün / renk / ölçü</th><th style={stk2Hucre}>Depo</th><th style={stk2Hucre}>Yön</th>
                      <th style={stk2Hucre}>Girilen</th><th style={stk2Hucre}>Katsayı</th><th style={stk2Hucre}>Ana miktar</th></tr></thead>
                    <tbody>{ayrinti.satirlar.map((s) => (
                      <tr key={s.id} data-stk2-ayrinti-satir={s.satir_no}>
                        <td style={stk2Hucre}>{s.satir_no}</td>
                        <td style={stk2Hucre}>{s.urun_ad} / {s.renk_id ? s.renk_ad : "Renksiz"}{s.renk_kod ? ` (${s.renk_kod})` : ""} / {s.olcu_id ? s.olcu_ad : "—"}</td>
                        <td style={stk2Hucre}>{s.depo_ad}</td>
                        <td style={stk2Hucre}>{Number(s.miktar) < 0 ? "−" : "+"}</td>
                        <td style={stk2Hucre}>{stk2Sayi(s.girilen_miktar)} {s.girilen_birim_ad}</td>
                        <td style={stk2Hucre}>{stk2Sayi(s.katsayi)}</td>
                        <td style={stk2Hucre}>{stk2Sayi(s.miktar)} {s.ana_birim_ad}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                  {ayrinti.kullanim.length > 0 && !f.iptal && (
                    <div data-stk2-kullanim="1" style={{ marginTop: 8, color: "var(--erp-wait)" }}>
                      Bu fişin girişi şu fişlerde kullanıldı: {ayrinti.kullanim.map((k) => `${k.kullanan_fis_no} (${stk2Sayi(k.miktar)})`).join(", ")} — geri almak için önce onlar geri alınmalı.
                    </div>
                  )}
                  {!f.iptal && geriYetkili(f.tur) && !geriForm && (
                    <button type="button" data-stk2="geri-al" disabled={!yazilabilir} style={{ ...stk2Dugme(false, !yazilabilir), marginTop: 8 }}
                      onClick={() => setGeriForm({ nedenId: "", aciklama: "" })}>Geri al</button>
                  )}
                  {!f.iptal && !geriYetkili(f.tur) && <div data-stk2="geri-yetki-yok" style={{ marginTop: 8, color: "var(--erp-idle)" }}>Geri alma yetkiniz yok.</div>}
                  {geriForm && (
                    <div data-stk2-geri-onay="1" style={{ ...stk2Kutu, marginTop: 8, borderColor: "var(--erp-wait)" }}>
                      <div style={{ marginBottom: 6 }}>Fiş {f.no} bütünüyle geri alınsın mı? Geri dönecek: {ayrinti.satirlar.map((s) => `${s.depo_ad} ${Number(s.miktar) < 0 ? "+" : "−"}${stk2Sayi(String(s.miktar).replace("-", ""))} ${s.ana_birim_ad}`).join(" · ")}.
                        Kısmi geri alma ve satır düzeltme yok: yanlış fiş geri alınır, doğrusu yeniden yazılır.</div>
                      <label>Neden <select data-stk2="geri-neden" style={stk2Girdi} value={geriForm.nedenId} onChange={(e) => setGeriForm((g) => ({ ...g, nedenId: e.target.value }))}>
                        <option value="">(isteğe bağlı)</option>{nedenler.filter((n) => n.aktif && (n.turler || []).includes("GERI")).map((n) => <option key={n.id} value={n.id}>{n.ad}</option>)}</select></label>{" "}
                      <input style={stk2Girdi} placeholder="Açıklama" value={geriForm.aciklama} onChange={(e) => setGeriForm((g) => ({ ...g, aciklama: e.target.value }))} />{" "}
                      <button type="button" data-stk2="geri-evet" disabled={calisiyor || !yazilabilir} style={stk2Dugme(true, calisiyor || !yazilabilir)} onClick={geriAl}>Evet, geri al</button>{" "}
                      <button type="button" style={stk2Dugme(false, false)} onClick={() => setGeriForm(null)}>Vazgeç</button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─────────────── Depo bakiyesi (yalnız sunucu görünümü; ekran toplamaz) ───────────────
// A2-E4 (a2): depoda / ayrılmış / serbest — `stk2_depo_durum_v` (açık dönem). Ayrılmış hücresi hangi ihtiyaca ayrıldığını açar
// (`stk2_tahsis_v`: sahip türü + sahip kimliği + miktar). Ekran toplamaz, çıkarmaz: üç sayı da görünümden gelir.
function Stk2Bakiye({ depolar, a2, yenile }) {
  const [depoId, setDepoId] = useState("");
  const [satirlar, setSatirlar] = useState(null);
  const [adlar, setAdlar] = useState({});
  const [hata, setHata] = useState("");
  const [tahsis, setTahsis] = useState(null);   // { anahtar, satirlar }
  useEffect(() => {
    let iptal = false;
    (async () => {
      try {
        // or=(…) süzgeci kullanılmaz (uygulamanın hiçbir okuması kullanmıyor; sınama köprüsü de bilerek reddeder). Sıfır satırlar
        // istemcide ayıklanır ve ayıklama İKİ sütuna bakar: "depoda 0 ise ayrılmış da 0" değişmezine güvenilmez — bozulmuşsa ekranda görünsün.
        const r = a2
          ? (await stk2Oku(`stk2_depo_durum_v?select=varyant_id,urun_id,depo_id,depo_ad,depoda,ayrilan,serbest&order=depo_ad,varyant_id${depoId ? `&depo_id=eq.${stk2Q(depoId)}` : ""}`))
            .filter((x) => Number(x.depoda) !== 0 || Number(x.ayrilan) !== 0)
          : await stk2Oku(`stk2_bakiye_v?select=varyant_id,urun_id,depo_id,depo_ad,miktar&miktar=neq.0&order=depo_ad,varyant_id${depoId ? `&depo_id=eq.${stk2Q(depoId)}` : ""}`);
        const ids = Array.from(new Set(r.map((x) => x.varyant_id)));
        const ad = {};
        for (let i = 0; i < ids.length; i += 100) {
          (await stk2Oku(`stk2_varyant_v?varyant_id=in.(${ids.slice(i, i + 100).map(stk2Q).join(",")})&select=varyant_id,urun_ad,renk_id,renk_ad,renk_kod,olcu_id,olcu_ad`))
            .forEach((v) => { ad[v.varyant_id] = `${v.urun_ad} / ${v.renk_id ? v.renk_ad : "Renksiz"}${v.renk_kod ? ` (${v.renk_kod})` : ""} / ${v.olcu_id ? v.olcu_ad : "—"}`; });
        }
        if (!iptal) { setSatirlar(r); setAdlar(ad); setHata(""); }
      } catch (e) { if (!iptal) setHata(String(e.message || e).slice(0, 160)); }
    })();
    return () => { iptal = true; };
  }, [depoId, yenile, a2]);
  const tahsisAc = async (s) => {
    const anahtar = `${s.varyant_id}|${s.depo_id}`;
    if (tahsis && tahsis.anahtar === anahtar) { setTahsis(null); return; }
    try { setTahsis({ anahtar, satirlar: await stk2Oku(`stk2_tahsis_v?varyant_id=eq.${stk2Q(s.varyant_id)}&depo_id=eq.${stk2Q(s.depo_id)}&select=ihtiyac_id,sahip_tur,sahip_id,ayrilan`) }); }
    catch (e) { setHata(String(e.message || e).slice(0, 160)); }
  };
  if (a2) return (
    <div data-stk2-bakiye="1" data-stk2-depo-durum="1">
      <label>Depo <select data-stk2="bakiye-depo" style={stk2Girdi} value={depoId} onChange={(e) => setDepoId(e.target.value)}>
        <option value="">Hepsi</option>{depolar.map((d) => <option key={d.id} value={d.id}>{d.ad}{d.aktif ? "" : " (pasif)"}</option>)}</select></label>
      {hata && <Stk2Ileti ileti={{ tur: "ret", metin: `Depo durumu okunamadı: ${hata}` }} />}
      <div style={{ fontSize: 12, color: "var(--erp-idle)", margin: "6px 0" }}>Serbest = depoda − ayrılmış. Çıkış ve normal transfer yalnız serbestten yapılır; kararı sunucu verir.</div>
      <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 4 }}>
        <thead><tr><th style={stk2Hucre}>Depo</th><th style={stk2Hucre}>Ürün / renk / ölçü</th><th style={stk2Hucre}>Depoda</th><th style={stk2Hucre}>Ayrılmış</th><th style={stk2Hucre}>Serbest</th></tr></thead>
        <tbody>{(satirlar || []).map((s) => (
          <React.Fragment key={`${s.varyant_id}|${s.depo_id}`}>
            <tr data-stk2-bakiye-satir={`${s.varyant_id}|${s.depo_id}`}>
              <td style={stk2Hucre}>{s.depo_ad}</td><td style={stk2Hucre}>{adlar[s.varyant_id] || s.varyant_id}</td>
              <td style={stk2Hucre} data-stk2-miktar="1">{stk2Sayi(s.depoda)}</td>
              <td style={stk2Hucre} data-stk2-ayrilan="1">{Number(s.ayrilan) ? <button type="button" style={{ ...stk2Dugme(false, false), padding: "1px 6px" }} onClick={() => tahsisAc(s)}>{stk2Sayi(s.ayrilan)}</button> : "0"}</td>
              <td style={stk2Hucre} data-stk2-serbest="1">{stk2Sayi(s.serbest)}</td>
            </tr>
            {tahsis && tahsis.anahtar === `${s.varyant_id}|${s.depo_id}` && (
              <tr><td colSpan={5} style={stk2Hucre} data-stk2-tahsis="1">
                {tahsis.satirlar.length ? tahsis.satirlar.map((t) => <div key={t.ihtiyac_id}>{t.sahip_tur === "uretim" ? "Üretim" : t.sahip_tur === "satis" ? "Satış kalemi" : t.sahip_tur} {t.sahip_id} · {stk2Sayi(t.ayrilan)}</div>) : "Ayrılmış satırı yok."}
              </td></tr>
            )}
          </React.Fragment>
        ))}</tbody>
      </table>
    </div>
  );
  return (
    <div data-stk2-bakiye="1">
      <label>Depo <select data-stk2="bakiye-depo" style={stk2Girdi} value={depoId} onChange={(e) => setDepoId(e.target.value)}>
        <option value="">Hepsi</option>{depolar.map((d) => <option key={d.id} value={d.id}>{d.ad}{d.aktif ? "" : " (pasif)"}</option>)}</select></label>
      {hata && <Stk2Ileti ileti={{ tur: "ret", metin: `Bakiye okunamadı: ${hata}` }} />}
      <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 10 }}>
        <thead><tr><th style={stk2Hucre}>Depo</th><th style={stk2Hucre}>Ürün / renk / ölçü</th><th style={stk2Hucre}>Miktar (ana birim)</th></tr></thead>
        <tbody>{(satirlar || []).map((s) => (
          <tr key={`${s.varyant_id}|${s.depo_id}`} data-stk2-bakiye-satir={`${s.varyant_id}|${s.depo_id}`}>
            <td style={stk2Hucre}>{s.depo_ad}</td><td style={stk2Hucre}>{adlar[s.varyant_id] || s.varyant_id}</td><td style={stk2Hucre} data-stk2-miktar="1">{stk2Sayi(s.miktar)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

// ─────────────── Tanımlar (depo, birim, dönüşüm, neden, ürün stok ayarı) ───────────────
// Yazmalar modülün `tanimCalistir`ından geçer (belirsiz sonuç kaydı + doğrulama + kilit, bkz. STK2_TANIM_BELIRSIZ_ANAHTAR).
function Stk2Tanimlar({ urunler, depolar, birimler, nedenler, yetkili, silYetkili, urunYetkili, tanimCalistir, tanimKilitli, yenile, setIleti, a2, a3, tartimYetkili, gecmisYetkili }) {
  const [yeniDepo, setYeniDepo] = useState("");
  const [yeniBirim, setYeniBirim] = useState({ ad: "", kisa: "" });
  const [donusum, setDonusum] = useState({ kaynak: "", hedef: "", katsayi: "" });
  const [donusumler, setDonusumler] = useState([]);
  // A3 15. tur: neden türleri — CIK / GERI (A1), DEV (A2 devir; eskiden ekranda yoktu, yalnız elle eklenebiliyordu), FIRE (A3: Teslim Al /
  // Kapat'taki fire satırı nedeni KİMLİKLE buradan seçer — kullanıcı: "Fire nedenlerini Tanımlar'dan kimlikle seçtir"). Sunucu kısıtı
  // stk2_neden_turler_check kurulu modele göre türü zaten reddeder; ekran yalnız kurulu modelin türünü gösterir.
  const NEDEN_BOS = { ad: "", CIK: true, GERI: false, DEV: false, FIRE: false };
  const [yeniNeden, setYeniNeden] = useState(NEDEN_BOS);
  const [duzenle, setDuzenle] = useState(null);   // { id, ad }
  const [calisiyor, setCalisiyor] = useState(false);
  const birimAd = (id) => (birimler.find((b) => b.id === id) || {}).ad || "?";
  const donusumOku = useCallback(async () => { try { setDonusumler(await stk2Oku("birim_donusum?select=kaynak_birim_id,hedef_birim_id,katsayi")); } catch (e) { /* liste boş kalır */ } }, []);
  useEffect(() => { donusumOku(); }, [donusumOku, yenile]);
  const calistir = async (ad, govde, basari) => {
    if (calisiyor || tanimKilitli) return false;
    setCalisiyor(true);
    try { return await tanimCalistir(ad, govde, basari); } finally { setCalisiyor(false); }
  };
  const mesgul = calisiyor || tanimKilitli;
  const pasif = !yetkili || mesgul;
  return (
    <div data-stk2-tanimlar="1">
      <div style={stk2Kutu} data-stk2-depolar="1">
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Depolar</div>
        {depolar.map((d) => (
          <div key={d.id} data-stk2-depo={d.ad} style={{ display: "flex", gap: 8, alignItems: "center", padding: "3px 0" }}>
            {duzenle && duzenle.id === d.id ? (
              <>
                <input style={stk2Girdi} value={duzenle.ad} onChange={(e) => setDuzenle({ ...duzenle, ad: e.target.value })} />
                <button type="button" style={stk2Dugme(true, pasif)} disabled={pasif} onClick={async () => { if (await calistir("stk2_depo_guncelle", { p_id: d.id, p_ad: duzenle.ad, p_aciklama: d.aciklama, p_sira: d.sira }, "Depo adı değişti.")) setDuzenle(null); }}>Kaydet</button>
                <button type="button" style={stk2Dugme(false, false)} onClick={() => setDuzenle(null)}>Vazgeç</button>
              </>
            ) : <span style={{ minWidth: 160 }}>{d.ad}</span>}
            <span style={{ color: d.aktif ? "var(--erp-ok)" : "var(--erp-idle)" }}>{d.aktif ? "aktif" : "pasif"}</span>
            {yetkili && !duzenle && <button type="button" style={stk2Dugme(false, pasif)} disabled={pasif} onClick={() => setDuzenle({ id: d.id, ad: d.ad })}>Adı değiştir</button>}
            {yetkili && <button type="button" data-stk2="depo-aktif" style={stk2Dugme(false, pasif)} disabled={pasif} onClick={() => calistir("stk2_depo_aktif", { p_id: d.id, p_aktif: !d.aktif }, d.aktif ? `${d.ad} pasife alındı.` : `${d.ad} aktif edildi.`)}>{d.aktif ? "Pasife al" : "Aktif et"}</button>}
            {silYetkili && <button type="button" data-stk2="depo-sil" style={stk2Dugme(false, mesgul)} disabled={mesgul} onClick={() => { if (window.confirm(`${d.ad} silinsin mi? Silme geri alınamaz; hareket görmüş depo silinemez, pasife alın.`)) calistir("stk2_depo_sil", { p_id: d.id }, `${d.ad} silindi.`); }}>Sil</button>}
          </div>
        ))}
        {yetkili && (
          <div style={{ marginTop: 6 }}>
            <input data-stk2="yeni-depo" style={stk2Girdi} placeholder="Yeni depo adı" value={yeniDepo} onChange={(e) => setYeniDepo(e.target.value)} />{" "}
            <button type="button" data-stk2="depo-ekle" style={stk2Dugme(true, pasif || !yeniDepo.trim())} disabled={pasif || !yeniDepo.trim()} onClick={async () => { if (await calistir("stk2_depo_ekle", { p_ad: yeniDepo.trim() }, "Depo eklendi.")) setYeniDepo(""); }}>Ekle</button>
          </div>
        )}
      </div>

      <div style={stk2Kutu} data-stk2-birimler="1">
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Stok birimleri</div>
        {birimler.map((b) => (
          <div key={b.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "3px 0" }} data-stk2-birim={b.ad}>
            <span style={{ minWidth: 160 }}>{b.ad}{b.kisa ? ` (${b.kisa})` : ""}</span>
            <span style={{ color: b.aktif ? "var(--erp-ok)" : "var(--erp-idle)" }}>{b.aktif ? "aktif" : "pasif"}</span>
            {yetkili && <button type="button" style={stk2Dugme(false, pasif)} disabled={pasif} onClick={() => calistir("stk2_birim_aktif", { p_id: b.id, p_aktif: !b.aktif }, b.aktif ? `${b.ad} pasife alındı (geçmiş fişler değişmez).` : `${b.ad} aktif edildi.`)}>{b.aktif ? "Pasife al" : "Aktif et"}</button>}
          </div>
        ))}
        {yetkili && (
          <div style={{ marginTop: 6 }}>
            <input data-stk2="yeni-birim" style={stk2Girdi} placeholder="Birim adı" value={yeniBirim.ad} onChange={(e) => setYeniBirim({ ...yeniBirim, ad: e.target.value })} />{" "}
            <input data-stk2="yeni-birim-kisa" style={{ ...stk2Girdi, width: 70 }} placeholder="Kısa" value={yeniBirim.kisa} onChange={(e) => setYeniBirim({ ...yeniBirim, kisa: e.target.value })} />{" "}
            <button type="button" data-stk2="birim-ekle" style={stk2Dugme(true, pasif || !yeniBirim.ad.trim())} disabled={pasif || !yeniBirim.ad.trim()} onClick={async () => { if (await calistir("stk2_birim_ekle", { p_ad: yeniBirim.ad.trim(), p_kisa: yeniBirim.kisa.trim() || null }, "Birim eklendi.")) setYeniBirim({ ad: "", kisa: "" }); }}>Ekle</button>
          </div>
        )}
        <div style={{ fontWeight: 700, margin: "10px 0 6px" }}>Genel dönüşümler <span style={{ fontWeight: 400, fontSize: 12, color: "var(--erp-idle)" }}>· zincirleme hesaplanmaz</span></div>
        {donusumler.map((d) => <div key={`${d.kaynak_birim_id}|${d.hedef_birim_id}`}>1 {birimAd(d.kaynak_birim_id)} = {stk2Sayi(d.katsayi)} {birimAd(d.hedef_birim_id)}</div>)}
        {yetkili && (
          <div style={{ marginTop: 6 }}>
            1 <select style={stk2Girdi} value={donusum.kaynak} onChange={(e) => setDonusum({ ...donusum, kaynak: e.target.value })}><option value="">birim</option>{birimler.filter((b) => b.aktif).map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}</select>{" = "}
            <input style={{ ...stk2Girdi, width: 80 }} placeholder="katsayı" value={donusum.katsayi} onChange={(e) => setDonusum({ ...donusum, katsayi: e.target.value })} />{" "}
            <select style={stk2Girdi} value={donusum.hedef} onChange={(e) => setDonusum({ ...donusum, hedef: e.target.value })}><option value="">birim</option>{birimler.filter((b) => b.aktif).map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}</select>{" "}
            <button type="button" style={stk2Dugme(true, pasif)} disabled={pasif || !donusum.kaynak || !donusum.hedef || !donusum.katsayi}
              onClick={async () => { if (await calistir("stk2_birim_donusum_tanimla", { p_kaynak: donusum.kaynak, p_hedef: donusum.hedef, p_katsayi: Number(String(donusum.katsayi).replace(",", ".")) }, "Dönüşüm kaydedildi.")) setDonusum({ kaynak: "", hedef: "", katsayi: "" }); }}>Kaydet</button>
          </div>
        )}
      </div>

      <div style={stk2Kutu} data-stk2-nedenler="1">
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Stok fişi nedenleri</div>
        {nedenler.map((n) => <div key={n.id} data-stk2-neden={n.id}>{n.ad} · {(n.turler || []).map((t) => (t === "GERI" ? "Geri alma" : t === "FIRE" ? "Üretim firesi" : STK2_TUR_AD[t] || t)).join(", ")}{n.aktif ? "" : " (pasif)"}</div>)}
        {yetkili && (
          <div style={{ marginTop: 6 }}>
            <input data-stk2="yeni-neden" style={stk2Girdi} placeholder="Neden adı" value={yeniNeden.ad} onChange={(e) => setYeniNeden({ ...yeniNeden, ad: e.target.value })} />{" "}
            <label><input type="checkbox" checked={yeniNeden.CIK} onChange={(e) => setYeniNeden({ ...yeniNeden, CIK: e.target.checked })} /> Çıkış</label>{" "}
            <label><input type="checkbox" checked={yeniNeden.GERI} onChange={(e) => setYeniNeden({ ...yeniNeden, GERI: e.target.checked })} /> Geri alma</label>{" "}
            {a2 && <><label><input type="checkbox" data-stk2="yeni-neden-dev" checked={yeniNeden.DEV} onChange={(e) => setYeniNeden({ ...yeniNeden, DEV: e.target.checked })} /> Devir</label>{" "}</>}
            {a3 && <><label><input type="checkbox" data-stk2="yeni-neden-fire" checked={yeniNeden.FIRE} onChange={(e) => setYeniNeden({ ...yeniNeden, FIRE: e.target.checked })} /> Üretim firesi</label>{" "}</>}
            <button type="button" data-stk2="neden-ekle" style={stk2Dugme(true, pasif)} disabled={pasif || !yeniNeden.ad.trim() || !["CIK", "GERI", "DEV", "FIRE"].some((t) => yeniNeden[t])}
              onClick={async () => { if (await calistir("stk2_neden_ekle", { p_ad: yeniNeden.ad.trim(), p_turler: ["CIK", "GERI", ...(a2 ? ["DEV"] : []), ...(a3 ? ["FIRE"] : [])].filter((t) => yeniNeden[t]) }, "Neden eklendi.")) setYeniNeden(NEDEN_BOS); }}>Ekle</button>
          </div>
        )}
      </div>

      <Stk2UrunAyari urunler={urunler} depolar={depolar} birimler={birimler} yetkili={urunYetkili} calistir={calistir} calisiyor={mesgul}
        a2={a2} tartimYetkili={tartimYetkili} gecmisYetkili={gecmisYetkili} yenile={yenile} setIleti={setIleti} />
    </div>
  );
}

const STK2_KULLANIM_AD = { giris: "Giriş", cikis: "Çıkış", transfer: "Transfer", alis: "Alış (mal kabul)", sayim: "Sayım", acilis: "Açılış", satis: "Satış", uretim: "Üretim" };
function Stk2UrunAyari({ urunler, depolar, birimler, yetkili, calistir, calisiyor, a2, tartimYetkili, gecmisYetkili, yenile, setIleti }) {
  const [urunId, setUrunId] = useState("");
  const [ayar, setAyar] = useState(null);
  const [ub, setUb] = useState([]);
  const [form, setForm] = useState({ ana: "", depo: "", ondalik: "0", adim: "" });
  const ubBos = { birim: "", katsayi: "", giris: true, cikis: true, transfer: true, alis: false };
  const [yeniUb, setYeniUb] = useState(ubBos);
  const ubAlanlar = a2 ? ["giris", "cikis", "transfer", "alis"] : ["giris", "cikis", "transfer"];
  const birimAd = (id) => (birimler.find((b) => b.id === id) || {}).ad || "?";
  const oku = useCallback(async (id) => {
    if (!id) { setAyar(null); setUb([]); return; }
    const [a, u] = await Promise.all([
      stk2Oku(`urun_stok_ayar?urun_id=eq.${stk2Q(id)}&select=urun_id,ana_birim_id,varsayilan_depo_id,ondalik,adim`),
      stk2Oku(`urun_birim?urun_id=eq.${stk2Q(id)}&select=birim_id,katsayi,kaynak,kullanim,aktif`),
    ]);
    setAyar(a[0] || null); setUb(u);
    setForm(a[0] ? { ana: a[0].ana_birim_id, depo: a[0].varsayilan_depo_id || "", ondalik: String(a[0].ondalik), adim: a[0].adim == null ? "" : String(a[0].adim) } : { ana: "", depo: "", ondalik: "0", adim: "" });
  }, []);
  const pasif = !yetkili || calisiyor;
  return (
    <div style={stk2Kutu} data-stk2-urun-ayari="1">
      <div style={{ fontWeight: 700, marginBottom: 6 }}>Ürün stok ayarı</div>
      <select data-stk2="ayar-urun" style={stk2Girdi} value={urunId} onChange={(e) => { setUrunId(e.target.value); oku(e.target.value).catch(() => {}); }}>
        <option value="">— ürün seçin —</option>
        {(urunler || []).filter((u) => !u.pasif).slice().sort((a, b) => String(a.ad).localeCompare(String(b.ad), "tr")).map((u) => <option key={u.id} value={u.id}>{u.ad}</option>)}
      </select>
      {urunId && (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <label>Ana birim <select data-stk2="ayar-ana" style={stk2Girdi} disabled={pasif} value={form.ana} onChange={(e) => setForm({ ...form, ana: e.target.value })}>
              <option value="">—</option>{birimler.filter((b) => b.aktif || b.id === form.ana).map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}</select></label>
            <label>Varsayılan depo <select style={stk2Girdi} disabled={pasif} value={form.depo} onChange={(e) => setForm({ ...form, depo: e.target.value })}>
              <option value="">—</option>{depolar.filter((d) => d.aktif || d.id === form.depo).map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select></label>
            <label>Ondalık <input style={{ ...stk2Girdi, width: 50 }} disabled={pasif} value={form.ondalik} onChange={(e) => setForm({ ...form, ondalik: e.target.value })} /></label>
            <label>Adım <input style={{ ...stk2Girdi, width: 70 }} disabled={pasif} value={form.adim} onChange={(e) => setForm({ ...form, adim: e.target.value })} /></label>
            {yetkili && <button type="button" data-stk2="ayar-kaydet" style={stk2Dugme(true, pasif || !form.ana)} disabled={pasif || !form.ana}
              onClick={async () => { const u = urunId; if (await calistir("stk2_urun_stok_ayar", { p_urun_id: u, p_ana_birim_id: form.ana, p_varsayilan_depo_id: form.depo || null, p_ondalik: Number(form.ondalik) || 0, p_adim: form.adim ? Number(String(form.adim).replace(",", ".")) : null }, "Ürün stok ayarı kaydedildi.")) await oku(u); }}>Kaydet</button>}
          </div>
          <div style={{ fontSize: 12, color: "var(--erp-idle)", marginTop: 4 }}>Ana birim, ürün hareket gördükten sonra değiştirilemez.</div>
          {ayar && (
            <div style={{ marginTop: 8 }}>
              <div style={{ fontWeight: 600 }}>İzinli birimler</div>
              <div>{birimAd(ayar.ana_birim_id)} — ana birim (katsayı 1)</div>
              {ub.map((u) => <div key={u.birim_id}>1 {birimAd(u.birim_id)} = {stk2Sayi(u.katsayi)} {birimAd(ayar.ana_birim_id)} · {u.kaynak === "genel" ? "genel dönüşümden" : "ürüne özgü"} · {(u.kullanim || []).map((k) => STK2_KULLANIM_AD[k] || k).join(", ")}{u.aktif ? "" : " (pasif)"}</div>)}
              {yetkili && (
                <div style={{ marginTop: 6 }}>
                  <select style={stk2Girdi} value={yeniUb.birim} onChange={(e) => setYeniUb({ ...yeniUb, birim: e.target.value })}><option value="">birim</option>{birimler.filter((b) => b.aktif && b.id !== ayar.ana_birim_id).map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}</select>{" "}
                  <input style={{ ...stk2Girdi, width: 90 }} placeholder="katsayı (boş = genel)" value={yeniUb.katsayi} onChange={(e) => setYeniUb({ ...yeniUb, katsayi: e.target.value })} />{" "}
                  {ubAlanlar.map((k) => <label key={k}><input type="checkbox" data-stk2-kullanim-sec={k} checked={!!yeniUb[k]} onChange={(e) => setYeniUb({ ...yeniUb, [k]: e.target.checked })} /> {k === "alis" ? "Alış" : STK2_KULLANIM_AD[k]} </label>)}
                  <button type="button" data-stk2="ub-ekle" style={stk2Dugme(true, pasif || !yeniUb.birim)} disabled={pasif || !yeniUb.birim || !ubAlanlar.some((k) => yeniUb[k])}
                    onClick={async () => { const u = urunId; if (await calistir("stk2_urun_birim_tanimla", { p_urun_id: u, p_birim_id: yeniUb.birim, p_katsayi: yeniUb.katsayi ? Number(String(yeniUb.katsayi).replace(",", ".")) : null, p_kullanim: ubAlanlar.filter((k) => yeniUb[k]), p_aktif: true }, "İzinli birim kaydedildi.")) { setYeniUb(ubBos); await oku(u); } }}>Ekle</button>
                </div>
              )}
            </div>
          )}
          {a2 && ayar && (
            <Stk2TartimKarti urunId={urunId} ayar={ayar} ub={ub} birimler={birimler} yetkili={tartimYetkili} gecmisYetkili={gecmisYetkili}
              calistir={calistir} calisiyor={calisiyor} yenile={yenile} setIleti={setIleti} />
          )}
        </div>
      )}
    </div>
  );
}
