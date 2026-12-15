// g70c ÇOCUK SÜREÇ: bir "cihaz". Kendi tarayıcı deposu, kendi fetch'i, kendi köprü havuzu ve kendi uygulama kopyası (require ile ayrı
// süreçte yüklenir — iki istemci aynı modül belleğini PAYLAŞMAZ; gerçek iki cihazın en yakın yerel karşılığı). Ana süreç (g70c-iki-istemci.js)
// IPC ile komut verir; çocuk her komutu gerçek istemci koduyla (G70_ERP, varsayılan test/erp.cjs) yürütür ve sonucu döndürür.
// Yalnız yerel PostgreSQL (gercek-pg-kopru.js); canlıya bağlanılmaz. Okuma maskesi yalnız bu sınamanın köprüsünde (okuma hakkı kapatılmaz).
const path = require("path");
const { kopruKur } = require("../gercek-pg-kopru.js");
const ERP = process.env.G70_ERP || path.join(__dirname, "..", "erp.cjs");
const DB = process.env.G70C_DB;

const bellek = {};
const depo = { getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; } };
global.window = global.window || {};
global.window.localStorage = depo; global.localStorage = depo;
// Uygulamanın kalıcı yerel deposu (060 guvenliYaz/guvenliOku: window.storage.set/get/delete/list). Taklit olmazsa yerel yazma hiç
// tutulmaz ve "yerel düzenleme korundu mu" ölçülemez (ilk koşudaki T0 'yerelKorundu false' bu eksiklikten — sınama kusuru).
const yerelDepo = {};
global.window.storage = {
  set: async (k, v) => { yerelDepo[k] = v; return { key: k, value: v }; },
  get: async (k) => (k in yerelDepo ? { key: k, value: yerelDepo[k] } : null),
  delete: async (k) => { delete yerelDepo[k]; return { key: k, deleted: true }; },
  list: async (p) => ({ keys: Object.keys(yerelDepo).filter((k) => !p || k.startsWith(p)) }),
};
const yerelOku = (k) => { const v = yerelDepo[k]; if (v == null) return null; return typeof v === "string" ? JSON.parse(v) : v; };
global.window.__supabaseYenidenDenemeMs = [];
let ag = "var", yanitKopar = 0, bekleKilit = null;
const kopru = kopruKur({ veritabani: DB });
const istekler = [];
global.fetch = async (url, sec = {}) => {
  if (ag === "yok") throw new TypeError("Failed to fetch");
  const m = sec.method || "GET";
  const bas = {}; Object.entries(sec.headers || {}).forEach(([k, v]) => { bas[k.toLowerCase()] = v; });
  const anaYazma = /\/rpc\/korumali_yaz/.test(String(url)) || (/\/(urunler|cariler|uretim)(\?|$)/.test(String(url)) && m !== "GET");
  if (m !== "GET") istekler.push({ m, yol: String(url).replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), govde: sec.body == null ? "" : String(sec.body) });
  // EŞZAMANLI PENCERE: `bekleKilit` kuruluysa ana yazma isteği sunucuya gitmeden önce ana sürecin "bırak" komutunu bekler — iki cihazın
  // isteği aynı anda yolda olsun diye (ikisi de okumasını yapmış, ikisi de yazmaya çıkmış).
  if (anaYazma && bekleKilit) { process.send({ olay: "yazmaKapisinda" }); await bekleKilit; bekleKilit = null; }
  const y = await kopru.__yanitla({ url: () => String(url), method: () => m, headers: () => bas, postData: () => (sec.body == null ? null : String(sec.body)) });
  if (yanitKopar > 0 && y.status < 400 && anaYazma) { yanitKopar--; throw new TypeError("Failed to fetch"); }
  const govde = y.body == null ? "" : String(y.body);
  const hb = Object.fromEntries(Object.entries(y.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  return { ok: y.status < 400, status: y.status, headers: { get: (k) => hb[String(k).toLowerCase()] ?? null }, json: async () => (govde ? JSON.parse(govde) : null), text: async () => govde };
};

// ---- okuma maskesi taklidi (g70b ile aynı biçimler; 7-0a kapanışında cariler / uretim / uretim_atamalari eklendi — 036 YAZMA_KORUNAN_ALANLAR ile aynı alanlar) ----
const MASKE = { bicim: "tam" };
const MASKE_TANIM = {
  urunler: { kolon: ["alis_fiyati", "satis_fiyati", "fiyat_kurallari", "proses_ucretleri"], ek: ["araProsesUcretleri"] },
  cariler: { kolon: ["fiyat_grubu"], ek: ["fiyatGrubuId"] },
  uretim: { kolon: [], ek: ["bolumTahakkuklari", "prosesUcretleri"] },
  uretim_atamalari: { kolon: ["tamir_ucret"], ek: [] },
};
kopru.ayar.okumaSuzgeci = (eposta, tablo, satirlar) => {
  if (MASKE.bicim === "tam" || !Array.isArray(satirlar)) return satirlar;
  if (tablo === "tanimlar") return satirlar.map((r) => (r && r.veri ? { ...r, veri: tanimMaskele(r.veri, MASKE.bicim !== "eksik") } : r));
  const T = MASKE_TANIM[tablo]; if (!T) return satirlar;
  const liste = MASKE.bicim !== "eksik";
  return satirlar.map((r) => {
    const k = { ...r }; const gizli = [];
    T.kolon.forEach((c) => { if (c in k) { delete k[c]; gizli.push(c); } });
    if (k.ek && typeof k.ek === "object") { const ek = { ...k.ek }; T.ek.forEach((a) => { delete ek[a]; gizli.push(`ek.${a}`); }); k.ek = ek; }
    if (liste) k.gizli_alanlar = gizli;
    return k;
  });
};
// Maskeleme sözleşmesi (036): Tanımlar'da gizlenen anahtar kaldırılır ve (listeli biçimde) `__gizliAlanlar` yol listesi eklenir.
function tanimMaskele(v, liste) { const k = JSON.parse(JSON.stringify(v)); const yollar = [];
  (k.bolumler || []).forEach((b) => (b.personel || []).forEach((p) => { if ("maas" in p) yollar.push(`bolumler[${b.id}].personel[${p.cariId}].maas`); delete p.maas; }));
  (k.araProsesler || []).forEach((a) => { if ("ucret" in a) yollar.push(`araProsesler[${a.id}].ucret`); delete a.ucret; });
  (k.fiyatGruplari || []).forEach((g) => { if ("marj" in g) yollar.push(`fiyatGruplari[${g.id}].marj`); delete g.marj; });
  if (liste && yollar.length) k.__gizliAlanlar = yollar;
  return k; }

let E, eposta, urun = null, aktif = "urunler";
const kayitlar = {};
const TABLO = {
  urunler: { id: "g70-urun", anahtar: "stok:items", ekle: { variants: [], hareketler: [] } },
  cariler: { id: "g70-cari", anahtar: "cari:data", ekle: { hareketler: [] } },
  uretim: { id: "g70-uretim", anahtar: "uretim:siparisler", ekle: {} },
};
const ac = () => {
  depo.setItem("atolye:oturum", JSON.stringify({ erisim: `yerel-test:${eposta}`, yenileme: `yerel-test:${eposta}`, sonaErme: Date.now() + 864e5, eposta }));
  delete require.cache[ERP]; E = require(ERP); E.yazmaOturumuAyarla("acik");
};
async function kopruOku(sorgu) {
  const y = await kopru.__yanitla({ url: () => `http://yerel/rest/v1/${sorgu}`, method: () => "GET", headers: () => ({ authorization: `Bearer yerel-test:${eposta}` }), postData: () => null });
  return JSON.parse(y.body);
}
const sonucOzet = (r) => (r ? { ok: !!r.ok, cakisma: !!r.cakisma, kaliciRet: !!r.kaliciRet, kod: r.kod || null, hata: r.hata ? String(r.hata).slice(0, 140) : null } : null);

const KOMUT = {
  // Yeni oturum: depo boşaltılır, uygulama yeniden yüklenir (ayrı süreç, ayrı bellek).
  async basla({ kullanici, bicim }) { Object.keys(bellek).forEach((k) => delete bellek[k]); Object.keys(yerelDepo).forEach((k) => delete yerelDepo[k]); eposta = kullanici; MASKE.bicim = bicim || "tam"; ac(); return { tamam: true }; },
  async maske({ bicim }) { MASKE.bicim = bicim; return { tamam: true }; },
  // Kaydı sunucudan (maskeli olabilir) okur, uygulamanın okuma dönüşümüyle nesneye çevirir, fark belleğine taban yapar. `surumlu`: sürümü
  // bilinir (normal açılış); değilse kayıt "sürümü bilinmeyen" yola gider (040 `yeniler` — fark belleği sıfırlanmış / sürüm okunamamış hâl).
  // `tablo`: urunler (varsayılan) / cariler / uretim — 7-0a kapanışı (cari ve üretim kayıtlarında iki istemci yarışı). Üretimde atamalar
  // da okunur ve nesneye konur (uygulamanın üretim nesnesi gibi; atamasız yazma çocuk satırları silmeye kalkmasın).
  async oku({ tablo = "urunler", id, surumlu = true }) {
    const T = TABLO[tablo]; id = id || T.id; aktif = tablo;
    const r = (await kopruOku(`${tablo}?id=eq.${id}&select=*`))[0];
    let o = { ...E.ekiKokeAc(E.kayitaCevir(r)), ...T.ekle };
    if (tablo === "uretim") { const at = await kopruOku(`uretim_atamalari?uretim_id=eq.${id}&select=*`);
      o.prosesIlerleme = (o.prosesIlerleme || []).map((p) => ({ ...p, atamalar: at.filter((a) => a.proses === p.proses).map((a) => E.ekiKokeAc(E.kayitaCevir(a))) })); }
    kayitlar[tablo] = o; if (tablo === "urunler") urun = o;
    E.tabloBaslangicTam(tablo, [o]);
    if (surumlu) E.surumleriYukle(tablo, [{ id, surum: r.surum }]);
    return { surum: r.surum, gizli: o.gizliAlanlar || null, alis: tablo === "urunler" ? (o.alisFiyati ?? "(yok)") : undefined,
      mali: tablo === "cariler" ? (o.fiyatGrubu ?? "(yok)") : tablo === "uretim" ? (o.prosesUcretleri === undefined ? "(yok)" : o.prosesUcretleri) : undefined, ad: o.ad };
  },
  // Kullanıcının düzenlemesi: ekrandaki nesneye `degisim` uygulanır ve tabloYaz çağrılır (uygulamanın tek ürün kaydetme yolu).
  // `bekle`: istek sunucuya gitmeden ana sürecin "birak" komutunu bekler (eşzamanlı pencere). Başarıda ekrandaki nesne yeni hâli olur.
  async yaz({ degisim, bekle = false, kopar = 0 }) {
    let birak; if (bekle) bekleKilit = new Promise((r) => { birak = r; KOMUT.__birak = r; });
    yanitKopar = kopar;
    const tablo = aktif, T = TABLO[tablo];
    const yeni = { ...kayitlar[tablo], ...degisim };
    const bas = istekler.length;
    let r, hata = null;
    try { r = await E.tabloYaz(T.anahtar, tablo, [yeni]); } catch (e) { hata = String(e.message || e).slice(0, 140); }
    const kaldi = yanitKopar; yanitKopar = 0;
    if (r && r.ok) { kayitlar[tablo] = yeni; if (tablo === "urunler") urun = yeni; }
    return { sonuc: sonucOzet(r), hata, kopmaGerceklesti: kopar > 0 ? kaldi === 0 : undefined, bekleyen: !!E.bekleyenYazmalariOku()["stok:items"],
      istek: [...new Set(istekler.slice(bas).map((i) => `${i.m} ${i.yol}`))].join(","), govde: istekler.slice(bas).filter((i) => /korumali_yaz|urunler|cariler|uretim$/.test(i.yol)).map((i) => i.govde).slice(-1)[0] || null };
  },
  async birak() { if (KOMUT.__birak) { KOMUT.__birak(); KOMUT.__birak = null; } return { tamam: true }; },

  // ---- T0: Tanımlar tabansız yazma (saklı taban yok, tekilTabanAyarla çağrılmadı) ----
  async tanimTabansiz({ degistir }) {
    const v = (await kopruOku("tanimlar?id=eq.tekil&select=*"))[0].veri;
    const yeni = JSON.parse(JSON.stringify(v));
    const b = yeni.bolumler.find((x) => x.id === "g70-bolum"); b.ad = degistir;
    let hata = null; try { await E.tekilYaz("tanimlar:data", "tanimlar", yeni); } catch (e) { hata = String(e.message || e).slice(0, 160); }
    const bek = E.bekleyenYazmalariOku()["tanimlar:data"];
    const yerel = yerelOku("tanimlar:data");
    return { hata, bekleyen: bek ? { hata: String(bek.hata || "").slice(0, 160), kaliciRet: !!bek.kaliciRet, inceleme: bek.inceleme || bek.durum || null } : null,
      yerelAd: yerel ? (yerel.bolumler.find((x) => x.id === "g70-bolum") || {}).ad : null };
  },
  // Açılıştaki "bekleyen var, saklı taban yok" dalı (090/091): bekleyen kaydın tabanı ne seçilir, çakışma var mı.
  async tanimBekleyenTaban() {
    const bulut = (await kopruOku("tanimlar?id=eq.tekil&select=*"))[0].veri;
    const yerel = yerelOku("tanimlar:data");
    const sakli = E.tanimBekleyenTabanOku();
    const tb = sakli !== undefined ? sakli : (E.tanimTabanKayipMi() ? E.tanimKayipTaban(yerel, bulut) : E.tabansizTaban(yerel, bulut));
    return { sakliTaban: sakli !== undefined, tabanKayip: E.tanimTabanKayipMi(), cakisma: yerel ? E.tanimCakismalari(yerel, bulut, tb).length : null };
  },

  // ---- tam tablo yolları: çağrının sonucu (ret / yazıldı) ----
  async tamTablo({ yol }) {
    // Yedek / sıfırlama ekran yolları (093 / 100) React bileşeni içinde: buradan kapı işlevinin kendisi, ekranın ona verdiği veriyle
    // (oturumdaki ürün listesi) çağrılır. İşlev yoksa (eski istemci) "(işlev yok)" = kapı yok.
    const kapi = (yol) => (typeof E.tamTabloYoluEngeli !== "function" ? "(işlev yok — kapı yok)" : (E.tamTabloYoluEngeli(yol, [urun]) ? "kapalı (KR165)" : "açık"));
    const f = { yedek: () => kapi("yedek"), sifirla: () => kapi("sifirlama") };
    let hata = null, kod = null, r;
    try {
      if (yol === "tekilBirlestirmesiz") { const v = (await kopruOku("tanimlar?id=eq.tekil&select=*"))[0].veri; E.tekilTabanAyarla("tanimlar", v); await E.tekilYaz("tanimlar:data", "tanimlar", v, { birlestirme: false });
        const bek = E.bekleyenYazmalariOku()["tanimlar:data"]; r = bek ? `bekliyor: ${String(bek.hata || "").slice(0, 120)}` : "yazıldı"; }
      else if (yol === "topluSilme") { r = await E.tabloYaz("stok:items", "urunler", [urun], undefined, { topluSilmeIzni: true }); }
      else r = f[yol] ? f[yol]() : "(işlev yok)";
    } catch (e) { hata = String(e.message || e).slice(0, 200); kod = e.kod || null; }
    return { sonuc: r && typeof r === "object" ? sonucOzet(r) : r ?? null, hata, kod };
  },
};

process.on("message", async (m) => {
  try { const s = await KOMUT[m.komut](m); process.send({ no: m.no, s }); }
  catch (e) { process.send({ no: m.no, hata: String((e && e.stack) || e).slice(0, 600) }); }
});
process.on("disconnect", async () => { try { await kopru.kapat(); } catch (e) { /* */ } process.exit(0); });
process.send({ olay: "hazir" });
