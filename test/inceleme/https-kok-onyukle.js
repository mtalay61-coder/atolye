// SENARYOLARI HTTPS KÖKENİNDE, YEREL DEPO GERİ KONMADAN KOŞTURAN ÖNYÜKLEYİCİ (30 Kasım).
// Kullanım: NODE_OPTIONS="--require <bu dosya>" node senaryo-X.js   (istemci dalının test/ dizininde; dallardaki dosyalara dokunmaz)
// Kullanıcı: "mamul-renk-kodlu ve tanim-is-sirasi senaryolarını HTTPS kökeninde, yerel depoyu geri koymadan doğrula. Fark çıkarsa ilk
// farklı çıktıyı ve o andaki depo durumunu koru; file:// kaynaklı olduğunu kanıtsız varsayma."
//
// Ne yapar (ortak.js'in uygulamaAc'ını sarar):
//  1. Her açılış TEST_KOK (https://atolye-test.invalid/test.html) adresinden — file:// hiç kullanılmaz.
//  2. Uygulamanın bellek içi veri kutusu (`window.__depo` / `window.storage`; ortak.js her belge yüklemesinde onu TOHUMDAN yeniden kurar)
//     KALICI yapılır: kutu bu kökenin sessionStorage'ında tutulur, yenilemede oradan okunur — gerçek cihazdaki gibi depo yenilemeyi
//     kendisi atlatır. (localStorage değil: uygulamanın bekleyen defteri ve taban orada; kutunun büyüklüğü onların kotasını yemesin.)
//  3. Senaryonun "veri kutusunu geri koyan" init betiği (`window.__depo[...] = ...`) ATLANIR ve sayılır — yerel depo sınama tarafından
//     geri konmaz.
//  4. Her tarayıcı kapanırken o anki depo durumu (köken, localStorage, kalıcı kutunun anahtarları, Tanımlar kopyasının renkleri)
//     DEPO_DOKUM dosyasına eklenir (JSON satırları).
const Module = require("module");
const fs = require("fs");
const DOKUM = process.env.DEPO_DOKUM || null;
const sayac = { acilis: 0, geriKoymaAtlandi: 0 };
const KALICI_ANAHTAR = "__sinama_depo_kalici";

// Tanı için (varsayılan: bütün kutu kalıcı): DEPO_KALICI_YALNIZ="a,b" yalnız bu anahtarlar yenilemeyi atlatır (öteki anahtarlar tohumdan);
// DEPO_KALICI_HARIC="a,b" (önek: "yedek:" gibi) bu anahtarlar yenilemede tohumdaki hâline döner.
const YALNIZ = (process.env.DEPO_KALICI_YALNIZ || "").split(",").filter(Boolean);
const HARIC = (process.env.DEPO_KALICI_HARIC || "").split(",").filter(Boolean);
function kaliciDepo({ anahtar, yalniz, haric }) {
  let kayitli = null;
  try { kayitli = sessionStorage.getItem(anahtar); } catch (e) { /* */ }
  const tohumKutu = { ...(window.__depo || {}) };
  let kutu = kayitli ? JSON.parse(kayitli) : tohumKutu;
  if (kayitli && (yalniz.length || haric.length)) {
    const sec = (k) => (yalniz.length ? yalniz.some((y) => k === y || k.startsWith(y)) : true) && !haric.some((h) => k === h || k.startsWith(h));
    const yeni = {}; Object.keys(tohumKutu).forEach((k) => { if (!sec(k)) yeni[k] = tohumKutu[k]; });
    Object.keys(kutu).forEach((k) => { if (sec(k)) yeni[k] = kutu[k]; });
    kutu = yeni;
  }
  const yazHemen = () => { try { sessionStorage.setItem(anahtar, JSON.stringify(kutu)); } catch (e) { window.__sinamaDepoYazmaHatasi = String(e); } };
  // DEPO_KALICI_ANINDA=1: her yazmada bütün kutu serileştirilir (ilk sürüm; uygulamayı yavaşlatıyor — tanı için kalır). Varsayılan: kutu
  // yalnız sayfa kapanırken / gizlenirken yazılır (gerçek cihazdaki IndexedDB yazması uygulamayı böyle bekletmez).
  const aninda = !!window.__sinamaDepoAninda;
  let kirli = false;
  const yaz = aninda ? yazHemen : () => { kirli = true; };
  const bosalt = () => { if (kirli) { kirli = false; yazHemen(); } };
  addEventListener("pagehide", bosalt); addEventListener("beforeunload", bosalt);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") bosalt(); });
  window.__sinamaDepoBosalt = bosalt;
  if (!kayitli) yazHemen();
  const p = new Proxy(kutu, {
    set(t, k, v) { t[k] = v; yaz(); return true; },
    deleteProperty(t, k) { delete t[k]; yaz(); return true; },
  });
  window.__depo = p;
  window.__sinamaDepoYenidenOkundu = !!kayitli;
  window.storage = {
    async get(a) { if (!(a in p)) throw new Error("bulunamadı: " + a); return { key: a, value: p[a], shared: true }; },
    async set(a, d) { p[a] = String(d); return { key: a, value: String(d), shared: true }; },
    async delete(a) { delete p[a]; return { key: a, deleted: true, shared: true }; },
    async list(on = "") { return { keys: Object.keys(p).filter((k) => k.startsWith(on)), prefix: on, shared: true }; },
  };
}

async function depoDok(tarayici, etiket) {
  if (!DOKUM) return;
  for (const bag of tarayici.contexts()) for (const s of bag.pages()) {
    const d = await s.evaluate((anahtar) => {
      if (window.__sinamaDepoBosalt) window.__sinamaDepoBosalt();
      const ls = {}; for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); const v = localStorage.getItem(k); ls[k] = v.length > 4000 ? `(${v.length} karakter) ` + v.slice(0, 4000) : v; }
      let tan = null; try { tan = JSON.parse((window.__depo || {})["tanimlar:data"] || "null"); } catch (e) { /* */ }
      return { koken: location.origin, adres: location.href, yenilemedeOkundu: !!window.__sinamaDepoYenidenOkundu, kutuYazmaHatasi: window.__sinamaDepoYazmaHatasi || null,
        localStorage: ls, kutuAnahtarlari: Object.keys(window.__depo || {}).sort(),
        tanimRenkleri: tan && tan.renkler ? tan.renkler.map((r) => r.ad + (r.kod ? ` [kod ${r.kod}]` : "")).sort() : null,
        kaliciKutuBoyu: (sessionStorage.getItem(anahtar) || "").length };
    }, KALICI_ANAHTAR).catch((e) => ({ hata: String(e).slice(0, 300) }));
    fs.appendFileSync(DOKUM, JSON.stringify({ etiket, zaman: new Date().toISOString(), ...sayac, ...d, istekler: s.__sinamaIstekGunlugu || null }) + "\n");
  }
}

const asilYukle = Module._load;
Module._load = function (istek, ust, anaMi) {
  const m = asilYukle.apply(this, arguments);
  if (/(^|[\\/])ortak\.js$/.test(istek) && m && typeof m.uygulamaAc === "function" && !m.__httpsSarildi) {
    m.__httpsSarildi = true;
    const asil = m.uygulamaAc; const KOK = m.TEST_KOK;
    if (!KOK) throw new Error("ortak.js TEST_KOK yok — bu istemci HTTPS kökenini desteklemiyor");
    m.uygulamaAc = async (tohum, ops = {}) => {
      const o = { ...ops }; const once = o.onceRota; const n = (sayac.acilis += 1);
      // YALNIZ_KAYIT=1: köken ve depo DEĞİŞMEZ (senaryonun kendi kökeni, geri koyması dahil) — yalnız istek günlüğü ve depo dökümü
      // (K1'in file:// kökenindeki farkını kanıtıyla yakalamak için).
      const yalnizKayit = process.env.YALNIZ_KAYIT === "1";
      if (!yalnizKayit) o.adres = KOK + "test.html";
      o.onceRota = async (s) => {
        const ekle = s.addInitScript.bind(s);
        if (!yalnizKayit) s.addInitScript = async (fn, arg) => {
          if (typeof fn === "function" && /window\.__depo\s*\[[^\]]+\]\s*=/.test(String(fn))) { sayac.geriKoymaAtlandi += 1; return undefined; }
          return ekle(fn, arg);
        };
        // İstek günlüğü (dökümde): okuma dışı istekler ve belge yüklemeleri — yenilemeden sonra NE yazıldığını görmek için.
        const gunluk = []; s.__sinamaIstekGunlugu = gunluk; const t0 = Date.now();
        // Tanımlar OKUMALARI da (sorgusuyla): `tekilYaz` sürüm koşullu yazmadan önce "tanimlar?...select=veri,surum" okur — yazma
        // denemesinin izi, yazma reddedilse de görünür. Senaryonun bağlantı olayı ve iş bırakma anları işaret olarak eklenir.
        s.on("request", (r) => { if (r.method() === "GET" && /\/rest\/v1\/tanimlar\?/.test(r.url())) gunluk.push(`${Date.now() - t0}ms GET ${r.url().replace(/^https?:\/\/[^/]+/, "")}`); });
        const asilDegerlendir = s.evaluate.bind(s);
        s.evaluate = (fn, ...a) => { const k = String(fn); if (/__tanimIsBirak\[/.test(k)) gunluk.push(`${Date.now() - t0}ms ── İŞ BIRAKILDI: ${a[0]}`); else if (/new Event\("online"\)/.test(k)) gunluk.push(`${Date.now() - t0}ms ── BAĞLANTI OLAYI`); return asilDegerlendir(fn, ...a); };
        s.on("request", (r) => { if (r.method() !== "GET" && r.method() !== "HEAD" && r.method() !== "OPTIONS") { const yol = r.url().replace(/^https?:\/\/[^/]+/, "").split("?")[0]; const govde = /\/(tanimlar|gunluk)$/.test(yol) ? " " + String(r.postData() || "").replace(/\s+/g, " ").slice(0, Number(process.env.DEPO_GOVDE || 0)) : ""; gunluk.push(`${Date.now() - t0}ms ${r.method()} ${yol}${govde}`); } });
        s.on("load", () => gunluk.push(`${Date.now() - t0}ms YÜKLENDİ ${s.url()}`));
        if (once) await once(s);
        if (process.env.DEPO_KALICI_ANINDA === "1") await ekle(() => { window.__sinamaDepoAninda = true; });
        if (!yalnizKayit) await ekle(kaliciDepo, { anahtar: KALICI_ANAHTAR, yalniz: YALNIZ, haric: HARIC });   // ortak.js'in tohum kutusundan SONRA: yenilemede kalıcı kopya geçerli
      };
      const r = await asil(tohum, o);
      const kapat = r.tarayici.close.bind(r.tarayici);
      r.tarayici.close = async () => { await depoDok(r.tarayici, `açılış ${n}`); return kapat(); };
      return r;
    };
  }
  return m;
};
process.on("exit", () => { if (DOKUM) fs.appendFileSync(DOKUM, JSON.stringify({ etiket: "süreç sonu", ...sayac }) + "\n"); });
