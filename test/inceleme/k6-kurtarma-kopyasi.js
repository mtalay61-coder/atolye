#!/usr/bin/env node
// K6 — GERİ YÜKLEME ÖNCESİ KURTARMA KOPYASI + GÜNLÜK YEDEK TEMİZLİĞİ, GERÇEK TARAYICI DEPOSUYLA (049 + 093 + 100 + 032, 1.744.928 → 929; YALNIZ YEREL).
// 929 ekleri: H (sahipsiz eski kopya: yalnız açık kurtarma işlemi), Ç (çelişki: gösterme/gönderme/silme yok), A (gerçek IndexedDB'de
// kopya + asıl kayıt aynı işlem: put/delete bozulunca yarım hâl yok). Asıl durum kaydı IndexedDB `kurtarmaKopyasi:durum`, ls yalnız ayna.
// Kullanıcı (16 Aralık): "Son olarak yalnız şu ölçümleri tamamla: * Gerçek tarayıcı deposuyla firma değişimi. * Üç saniyelik temizlik süresi
// aşılırsa yeni kullanıcıya eski içerik gösterilmemesi. * Kurtarma kopyası temizlenirken bekleyen yazma ve belirsiz işlemlerin korunması."
// DÜZEN: TEK TARAYICI = TEK CİHAZ. Sahte bellek deposu YOK: depo-koprusu.js (yayındaki IndexedDB köprüsü) sayfaya aynen konur; tohum
// localStorage `atolye:` önekine yazılır, köprü ilk açılışta IndexedDB'ye taşır (gerçek göç yolu). Ölçümler IndexedDB `atolye-depo` /
// `atolye-depo@demo` doğrudan açılarak yapılır. Bulut: giriş taklidi (e-posta yankılanır), okuma düşer (yerel tohum), yazma `yazmaDusur`a
// göre düşer (bekleyen deftere kalır) ya da 200 döner.
//   Y   g7yon (Yönetici) girer → günlük yedek IndexedDB'de, tohum işaretli (olumlu denetim).
//   R1  Geri yükle → kurtarma dosyası İNDİRİLİR, doğrulama İPTAL → geri yükleme durdu: kopya yazılmadı, durum etiketi yok, veri değişmedi.
//   R2  Geri yükle (yazma düşüyor) → indirildi + doğrulandı → kopya cihazda, durum "belirsiz" (bekleyen kaldı); indirilen dosyanın özeti
//       durumdakiyle aynı ve içinde tohum var.
//   L1  Etkileşimli çıkış, belirsiz kopya → soru (BELİRSİZ) → İPTAL → çıkış YAPILMADI, kopya yerinde.
//   T   [ölçüm b] Depo takılır (yedek: anahtarlarında get/list/delete dönmez) → çıkış: 3 sn sonra giriş ekranı; eski günlük yedekler +
//       kurtarma kopyası cihazda KALDI. g7hic girer (depo bu kez yalnız silmede takılı → açılış temizliği bitmez): panel listesinde eski
//       günler ve "Son geri yükleme öncesi hâl" YOK. Takılma kalkar, yenilenir: eski günlük yedekler silindi, kurtarma kopyası (belirsiz,
//       sahibi yon) SİLİNMEDİ ve hic'e yine görünmüyor.
//   C   [ölçüm c] Her adımda bekleyen demeti / parklar / `stk2:belirsiz` / veri anahtarları: kurtarma kopyası ve günlük yedek temizliği
//       bunlara dokunmadı (öncesi-sonrası anahtar + içerik karşılaştırması; yalnız `yedek:` ve iki etiket değişebilir).
//   Y2  g7yon döner (yazma açık) → panelde kopya görünür; çıkış → soru → TAMAM → kopya silindi, çıkış yapıldı.
//   S   Geri yükle (yazma açık) → durum "sonuclandi" → çıkış: SORU YOK, kopya sessizce silindi.
//   F   [ölçüm a] Geri yükle (yazma açık) → sonuclandi; `stk2:belirsiz` + bekleyen kaydı bırakılır; firma değişimi (demo) → yenilendi; eski
//       firmanın IndexedDB'sinde (`atolye-depo`) günlük yedek ve kurtarma kopyası YOK; bekleyen/belirsiz kayıtlar firma saklama kutusunda.
//   F2  Aynı firma değişimi, kopya BELİRSİZ → eski firmanın deposunda kopya KALDI (sessiz silme yok), durum etiketi duruyor.
// V-1/V-2 TEŞHİS DÜZENİ (16 Aralık): tohum BİR KEZ, uygulama yüklenmeden önce aynı kökendeki boş bir sayfada localStorage'a yazılır (köken: https test kökeni; aşağıda KÖKEN);
// sonraki yüklemelerde KENDİLİĞİNDEN YENİDEN TOHUMLAMA YOK (önceki düzenekte işaret yoksa tohum yeniden yazılıyordu — uygulamanın
// değişikliğiyle düzeneğinkini karıştırıyordu). Bütün localStorage / IndexedDB yazma-silmeleri `k6-iz.js` ile kimlikleriyle izlenir;
// her yüklemede depo beklenenle karşılaştırılır. İLK KAYIPTA (olaysız kaybolan anahtar, localStorage temizlenmesi, veritabanı silinmesi,
// sessionStorage boş gelen yüklemede Node aynasının gördüğü kayıp) ya da İLK BAŞARISIZ DENETİMDE koşu DURUR; depo (localStorage + sessionStorage + bütün IndexedDB) ve izler
// K6_KANIT dizinine dökülür. (Bağlam bellek içi: dosyaya dökmek deponun korunmasıdır — kalıcı profile geçmek koşulları değiştirirdi.)
// Kullanım: cd test && node derle.js && node paket-test.js && K6_INDIR=<boş dizin> K6_KANIT=<boş dizin> node inceleme/k6-kurtarma-kopyasi.js
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const O = require("../ortak.js");
const { TOHUM } = require("../tohum.js");

const INDIR = process.env.K6_INDIR;
const KANIT = process.env.K6_KANIT;
if (!KANIT) { console.error("K6_KANIT verilmeli (iz + kayıpta depo dökümü için boş dizin)"); process.exit(2); }
const { izKur } = require("./k6-iz.js");
let iz = null; let sayfaRef = null;
// DUR: ilk kayıpta / ilk başarısız denetimde akış atılan bu hatayla kesilir; yakalayıcı kanıtı alır (arada sınama adımı çalışmaz).
class Dur extends Error {}
const durDenetle = () => { if (iz && iz.durum.kayip) throw new Dur(`KAYIP: ${iz.durum.kayip.tur}`); };
if (!INDIR) { console.error("K6_INDIR verilmeli (indirilen kurtarma dosyaları için boş dizin)"); process.exit(2); }
fs.mkdirSync(INDIR, { recursive: true });
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const ISARET = ["7891.23", "1234.56"];
const isaretli = (m) => ISARET.some((t) => String(m || "").includes(t));
const KOPYA = "yedek:geri-yukleme-oncesi";
const ESKI = ["yedek:2026-12-01", "yedek:2026-12-02"];

const K = {
  yon: { id: "k6-y", ad: "K6 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: {}, bulutHesabi: true },
  // İkinci kişi de YÖNETİCİ (seçim): paneli görebilen en geniş yetkili başka kullanıcı — "başka Yönetici de görmez" en sert hâl.
  hic: { id: "k6-h", ad: "K6 İkinci Yönetici", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Yönetici", yetkiler: {}, bulutHesabi: true },
};
function tohumKur() {
  const t = { ...TOHUM };
  const tan = JSON.parse(t["tanimlar:data"]); tan.girisAktifMi = true; tan.kullanicilar = Object.values(K); t["tanimlar:data"] = JSON.stringify(tan);
  const stok = JSON.parse(t["stok:items"]); stok[0] = { ...stok[0], satisFiyati: Number(ISARET[0]), alisFiyati: Number(ISARET[1]) }; t["stok:items"] = JSON.stringify(stok);
  return t;
}

// KÖKEN (16 Aralık, V-1/V-2 kök nedeni): varsayılan https test kökeni (ortak TEST_KOK, k5 ile aynı). file:// kökeninde Chromium +
// Playwright başlangıç betiği gezinmeden sonra belge başında İLK erişilen depoyu (localStorage ya da sessionStorage) bazen BOŞ görür ve
// boş kalır (ürün kodu olmadan yeniden üretildi: min3 file:// %15–18, http 0; ortak.js 17 Kasım notu aynı olgu). `K6_KOKEN=file`
// eski (hatalı) düzeni yeniden üretmek içindir — önce/sonra kanıtı.
const KOKEN_FILE = process.env.K6_KOKEN === "file"; const KOK = "https://atolye-test.invalid/";
const KOK_ORIGIN = KOKEN_FILE ? "file://" : KOK.replace(/\/$/, "");
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`);
  if (!ok) throw new Dur(`DENETİM: ${ad}`);
  durDenetle(); return ok; };
// Bölüm başlığı (■) iz adımını da belirler: her olay hangi adımda olduğunu taşır.
const not = (s) => { console.log(s); durDenetle(); const m = /^\n?■ (\S+)/.exec(s); if (m && iz) return iz.adim(m[1]); };

(async () => {
  let yazmaDusur = true;
  // getAc (yalnız S/F): bulut OKUMALARI boş liste döner. Okumalar kesikken bekleyen defter hiç boşalamaz; o durumda ürün geri yüklemeyi
  // doğru olarak "belirsiz" sayar (S/F'nin ölçtüğü "sonuçlandı" yolu oluşamaz). Bu düzenek kurgusudur, ürün kuralı değil.
  let getAc = false;
  const tohum = tohumKur();
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOKEN_FILE ? null : KOK + "test.html",
    ilkKanca: async (s) => {
      sayfaRef = s;
      iz = await izKur(s, { kanitDizini: KANIT });
      // TOHUM BİR KEZ: uygulama sayfasıyla aynı kökendeki boş sayfada. Köprü bu
      // sayfada yüklü değil (göç yapılmaz); uygulama sayfası ilk açılışta göçü gerçek yoluyla yapar.
      const bos = path.join(KANIT, "k6-bos.html"); fs.writeFileSync(bos, "<!doctype html><title>k6</title>");
      if (KOKEN_FILE) await s.goto("file://" + bos);
      else { await s.route(KOK + "k6-bos.html", (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: "<!doctype html><title>k6</title>" }));
        await s.goto(KOK + "k6-bos.html"); }
      await s.evaluate((t) => { Object.entries(t).forEach(([a, v]) => localStorage.setItem("atolye:" + a, v)); localStorage.setItem("__k6_tohumlandi", "1"); }, tohum);
    },
    onceRota: async (s) => {
      // KÖPRÜ İZİ (929, V-2 teşhisi): köprünün IndexedDB açılışı (hata / blocked / upgrade / başarı + depo adları / kapanma /
      // versionchange) ve köprü uyarıları sessionStorage'a yazılır (yenilemede kalır). Köprüden ÖNCE kurulur: köprü yüklenirken açar.
      // Sınamanın kendi `idb()` okuması sürümsüz açar → izlenmez.
      await s.addInitScript(() => {
        const yaz = (t) => { try { const l = JSON.parse(sessionStorage.getItem("__k6_kopru") || "[]"); l.push(`${new Date().toISOString().slice(11, 23)} ${t}`); sessionStorage.setItem("__k6_kopru", JSON.stringify(l.slice(-40))); } catch (e) { /* */ } };
        const w0 = console.warn.bind(console);
        console.warn = (...a) => { const t = a.map(String).join(" "); if (/IndexedDB|Depo göçü/.test(t)) yaz("UYARI " + t.slice(0, 200)); return w0(...a); };
        const o0 = indexedDB.open.bind(indexedDB);
        indexedDB.open = (ad, sr) => { const q = sr === undefined ? o0(ad) : o0(ad, sr);
          if (String(ad).startsWith("atolye-depo") && sr !== undefined) {
            q.addEventListener("error", () => yaz(`AÇILIŞ-HATA ${ad} ${q.error && q.error.name}: ${q.error && q.error.message}`));
            q.addEventListener("blocked", () => yaz(`AÇILIŞ-BLOCKED ${ad}`));
            q.addEventListener("upgradeneeded", (e) => yaz(`UPGRADE ${ad} ${e.oldVersion}->${e.newVersion}`));
            q.addEventListener("success", () => { const db = q.result; yaz(`AÇILDI ${ad} v${db.version} depolar=[${[...db.objectStoreNames].join(",")}]`);
              db.addEventListener("close", () => yaz(`KAPANDI ${ad}`)); db.addEventListener("versionchange", () => yaz(`VERSIONCHANGE ${ad}`)); });
          }
          return q; };
      });
      await s.addInitScript(KOPRU);
      await s.addInitScript(() => {
        // TAKILMA (ölçüm b): `__k6_asili` = "hepsi" → `yedek:` anahtarlarında get / list("yedek:") / delete hiç dönmez; "sil" → yalnız delete.
        const o = window.storage; const g = o.get.bind(o), l = o.list.bind(o), d = o.delete.bind(o);
        const kip = () => localStorage.getItem("__k6_asili") || "";
        const asili = () => new Promise(() => {});
        o.get = (a, ...r) => (kip() === "hepsi" && String(a).startsWith("yedek:") ? asili() : g(a, ...r));
        o.list = (on, ...r) => (kip() === "hepsi" && String(on || "").startsWith("yedek:") ? asili() : l(on, ...r));
        o.delete = (a, ...r) => ((kip() === "hepsi" || kip() === "sil") && String(a).startsWith("yedek:") ? asili() : d(a, ...r));
        // 929: kurtarma denetimi topluOku, yazma/silme topluYaz ile gider — aynı takılma kuralı onlara da uygulanır.
        if (o.topluOku) { const to = o.topluOku.bind(o); o.topluOku = (q = {}) => (kip() === "hepsi" && [...(q.deger || []), ...(q.varlik || [])].some((a) => /^(yedek:|kurtarmaKopyasi:)/.test(a)) ? asili() : to(q)); }
        if (o.topluYaz) { const ty = o.topluYaz.bind(o); o.topluYaz = (y = {}, sl = []) => ((kip() === "hepsi" || kip() === "sil") && [...Object.keys(y), ...sl].some((a) => String(a).startsWith("yedek:")) ? asili() : ty(y, sl)); }
      });
      await s.route("**/auth/v1/**", (r) => {
        if (!/token/.test(r.request().url())) return r.fulfill({ status: 204, body: "" });
        let e = ""; try { e = JSON.parse(r.request().postData() || "{}").email || ""; } catch (x) { /* */ }
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "jeton", refresh_token: "yenileme", expires_in: 3600, user: { email: e } }) });
      });
      await s.route("**/rest/v1/**", (r) => (r.request().method() === "GET" ? (getAc ? r.fulfill({ status: 200, contentType: "application/json", body: "[]" }) : r.abort())
        : yazmaDusur ? r.abort("internetdisconnected") : r.fulfill({ status: 200, contentType: "application/json", body: "[]" })));
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  // Sayfa/süreç olayları da iza (V-1/V-2 tarayıcı katmanında mı? — renderer çökmesi, sayfa kapanması, tarayıcı bağlantısı).
  sayfa.on("crash", () => { console.log(`     ⚠ [SAYFA ÇÖKTÜ] adım ${iz && iz.adimAdi()}`); if (iz) iz.olaylar.push({ tur: "SAYFA-COKTU", t: Date.now(), seq: -1, adim: iz.adimAdi() }); });
  sayfa.on("close", () => { if (iz) iz.olaylar.push({ tur: "SAYFA-KAPANDI", t: Date.now(), seq: -1, adim: iz.adimAdi() }); });
  tarayici.on("disconnected", () => console.log("     ⚠ [TARAYICI BAĞLANTISI KOPTU]"));
  // Köprü geri düşüşü (IndexedDB açılamadı → localStorage) sessiz kalmasın: uyarı yakalanır, sınama sonunda ayrı denetlenir.
  const kopruDusus = []; sayfa.on("console", (m) => { const t = m.text(); if (/IndexedDB kullanılamıyor/.test(t)) kopruDusus.push(t.slice(0, 200)); if (process.env.K6_HIZLI && (m.type() === "warning" || m.type() === "error")) konsol.push(`${m.type()}: ${t.slice(0, 160)}`); });
  const konsol = [];
  // Diyaloglar: kurtarma soruları `politika` ile yanıtlanır; diğerleri kabul.
  // 929: `prompt` diyalogları `istemler` kuyruğundan yanıtlanır (null → İPTAL); kuyruk boşsa İPTAL.
  const sorular = []; let politika = () => true; const istemler = [];
  sayfa.on("dialog", async (d) => { const m = d.message(); const kurtarma = /kurtarma kopyas/i.test(m); sorular.push({ kurtarma, tur: d.type(), m: m.slice(0, 90) });
    try {
      if (d.type() === "prompt") { const c = istemler.length ? istemler.shift() : null; if (c === null) await d.dismiss(); else await d.accept(c); return; }
      if (!kurtarma || politika(m)) await d.accept(); else await d.dismiss();
    } catch (e) { /* */ } });
  const indirmeler = [];
  sayfa.on("download", async (dl) => { const ad = dl.suggestedFilename(); const yol = path.join(INDIR, ad); try { await dl.saveAs(yol); } catch (e) { /* */ } indirmeler.push({ ad, yol }); });

  // ---------- yardımcılar ----------
  const idb = (vt) => sayfa.evaluate((vtAd) => new Promise((coz) => {
    const q = indexedDB.open(vtAd);
    q.onerror = () => coz({ hata: String(q.error) });
    q.onsuccess = () => { const db = q.result; if (!db.objectStoreNames.contains("kv")) { db.close(); coz({}); return; }
      const t = db.transaction("kv", "readonly"); const s = t.objectStore("kv"); const ks = s.getAllKeys(); const vs = s.getAll();
      t.oncomplete = () => { const o = {}; ks.result.forEach((k, i) => { o[k] = vs.result[i]; }); db.close(); coz(o); }; };
  }), vt);
  const ls = () => sayfa.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
  const gunlukler = (d) => Object.keys(d).filter((k) => /^yedek:\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  // 929: ASIL durum kaydı kopyayla aynı IndexedDB deposunda (`kurtarmaKopyasi:durum`); localStorage'daki yalnız AYNA.
  const DURUM = "kurtarmaKopyasi:durum";
  const durum = async (vt = "atolye-depo") => { const x = (await idb(vt))[DURUM]; return x ? JSON.parse(x) : null; };
  const ayna = async () => { const l = await ls(); const a = Object.keys(l).find((k) => k.startsWith("kurtarmaKopyasi:durum@")); return a ? JSON.parse(l[a]) : null; };
  const kimlik = (x) => (x ? [x.kullanici, x.asama, x.indirildi, x.dosya, x.ozet] : null);
  // KORUNANLAR (ölçüm c): yedek: anahtarları ve yedek/kurtarma etiketleri dışındaki her şey — bekleyen demeti, parklar, stk2 belirsiz,
  // veri anahtarları. Firma değişiminde FIRMAYA_OZEL anahtarlar saklama kutusuna taşınır: içerik kutuda aranır.
  const korunanOzeti = async (vt = "atolye-depo") => {
    const l = await ls(); const d = await idb(vt);
    const lsK = Object.keys(l).filter((k) => /^(bekleyen:|stk2:)/.test(k)).sort();
    // Defter DEĞERLERİ yapı olarak karşılaştırılır: her yeniden deneme `deneme`/`zaman`/`hata` alanlarını günceller (içerik kaybı değil).
    // `bekleyen:ucusta` gönderilmekte olanın geçici kopyasıdır (tur bitince boşalır, düşen kayıt `bekleyen:yazma`ya döner) — dışarıda.
    const yapi = (v, d = 0) => (v && typeof v === "object" && !Array.isArray(v) && d < 3 ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, yapi(v[k], d + 1)])) : 1);
    const deger = (k) => {
      if (/^bekleyen:sahip@/.test(k)) { try { const o = JSON.parse(l[k]); delete o.zaman; return o; } catch (e) { return l[k]; } }   // onay zamanı her açılışta yenilenir
      if (!/^bekleyen:(yazma|kayitlar|inceleme|yazim|anaSatirOnarim|rezTuketim)$/.test(k)) return l[k]; try { return yapi(JSON.parse(l[k])); } catch (e) { return l[k]; } };
    return { ls: Object.fromEntries(lsK.filter((k) => k !== "bekleyen:ucusta").map((k) => [k, deger(k)])), idbVeri: Object.keys(d).filter((k) => !k.startsWith("yedek:") && !k.startsWith("kurtarmaKopyasi:") && k !== "__goc_tamam").sort() };
  };
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { durDenetle(); if (await kosul()) return Date.now() - t0; await sayfa.waitForTimeout(150); } return -1; };
  // test.html yenilemeden sonra uygulamayı kendiliğinden başlatmaz (k5 `basla` ile aynı).
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  // V-2 (929 koşularında görüldü, nedeni BİLİNMİYOR): `atolye:<anahtar>` kayıtları yeniden beliriyor. İlk yorum "köprü localStorage'a
  // düştü" idi — YANLIŞ: köprü izi her açılışta IndexedDB'nin açıldığını, uyarı olmadığını gösterdi ve beliren 9 anahtar tohumun 9 anahtarı.
  // Yani o yüklemede localStorage'da tohum işareti yoktu (depo boşalmış/eksilmiş olabilir; V-1 ile aynı olay olabilir — kanıtlanmadı).
  // ("Girişsiz, boş açılış" ayrı şeydi: H/Ç/A'ya taşınan boş-bulut kurgusu — H başındaki nota bak.) Ürün kodu değiştirilmedi; olay
  // kaydedilir (sonda ayrı denetim: olmamalı) ve düzenek, belirmiş `atolye:` kayıtlarını silip yeniden yükleyerek sonraki ölçümü sürdürür.
  const yerelKipOlaylari = [];
  const yerelKipAnahtarlari = async () => Object.keys(await ls()).filter((a) => a.startsWith("atolye:") && a !== "atolye:oturum");
  // Köprü kipi doğrudan: göç işareti yalnız IndexedDB'de durur; köprü yerel kipteyse topluOku onu localStorage'da arar → null.
  // (Yalnız `atolye:` kaydı aramak yetmedi: yerel kipte uygulama hiçbir şey yazmadan boş açılabiliyor — 929 t1 H.)
  const kopruKipi = () => sayfa.evaluate(async () => { try { const r = await window.storage.topluOku({ deger: ["__goc_tamam"] }); return r.deger.__goc_tamam ? "idb" : "yerel"; } catch (e) { return "hata " + e.message; } }).catch((e) => "değerlendirilemedi");
  const kopruIzi = () => sayfa.evaluate(() => JSON.parse(sessionStorage.getItem("__k6_kopru") || "[]")).catch(() => []);
  const yerelKipDenetle = async (yer) => {
    const a = await yerelKipAnahtarlari(); const kip = await kopruKipi(); if (!a.length && kip === "idb") return;
    yerelKipOlaylari.push({ yer, kip, anahtar: a.length });
    not(`     ⚠ [V-2 · atolye: KAYDI BELİRDİ / KÖPRÜ KİPİ · ${yer}] kip ${kip} · localStorage'da ${a.length} atolye: kaydı ${JSON.stringify(a.slice(0, 12))}; uygulama ekranı ${JSON.stringify((await sayfa.evaluate(() => document.body.innerText).catch(() => "")).slice(0, 80))}`);
    not(`       köprü izi (son 10): ${JSON.stringify((await kopruIzi()).slice(-10))}`);
    // 16 Aralık: düzenek ARTIK ONARMAZ (kayıtları silip yeniden yüklemek kanıtın üstünü örterdi) — koşu durur, depo dökülür.
    throw new Dur(`V-2 belirtisi: ${yer} · kip ${kip} · ${a.length} atolye: kaydı`);
  };
  const gir = async (k) => {
    await basla();
    await sayfa.waitForTimeout(1500); await yerelKipDenetle(`giriş öncesi ${k.kullaniciAdi}`);
    if ((await bekle(sifreGorunur, 20000)) < 0) { await basla(); if ((await bekle(sifreGorunur, 10000)) < 0) {
      not(`     [giriş ekranı yok] köprü kipi ${await kopruKipi()} · iz ${JSON.stringify((await kopruIzi()).slice(-6))} · IndexedDB tanımlar ${await idb("atolye-depo").then((x) => { try { const t = JSON.parse(x["tanimlar:data"] || "null"); return t ? `girisAktifMi=${t.girisAktifMi} kullanıcı=${(t.kullanicilar || []).length}` : "YOK"; } catch (e) { return "okunamadı"; } })} · bulut okuması ${getAc ? "boş liste döner" : "düşer"}`);
      not(`     [giriş ekranı yok] menü ${await menuVar()} · ekran: ${JSON.stringify((await sayfa.evaluate(() => document.body.innerText).catch(() => "?")).slice(0, 300))} · hatalar ${JSON.stringify(hatalar.slice(-3))}`);
      return "giriş ekranı yok"; } }
    await sayfa.locator("[data-giris-ekrani] input").first().fill(k.kullaniciAdi);
    await sayfa.locator('[data-giris-ekrani] input[type="password"]').first().fill("yerel-sinama");
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-giris-ekrani] button")].find((x) => /Giriş Yap/.test(x.textContent)); if (b) b.click(); });
    const r = await bekle(menuVar, 25000); await sayfa.waitForTimeout(3500);
    // 926: başka kullanıcının bekleyen kaydı park edilir / sahibine geri konursa uygulama sayfayı BİLEREK yeniler
    // (100-app). test.html yenilemeden sonra kendiliğinden başlamaz → yeniden başlat; oturum düştüyse yeniden gir.
    for (let i = 0; i < 2 && !(await menuVar()); i++) {
      await basla(); if ((await bekle(async () => (await menuVar()) || (await sifreGorunur()), 15000)) < 0) break;
      if (await sifreGorunur()) {
        await sayfa.locator("[data-giris-ekrani] input").first().fill(k.kullaniciAdi);
        await sayfa.locator('[data-giris-ekrani] input[type="password"]').first().fill("yerel-sinama");
        await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-giris-ekrani] button")].find((x) => /Giriş Yap/.test(x.textContent)); if (b) b.click(); });
        await bekle(menuVar, 25000);
      }
      await sayfa.waitForTimeout(3500);
    }
    return r >= 0 && (await menuVar()) ? "hazir" : "zaman";
  };
  const cikisTikla = () => sayfa.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); return !!b; });
  const panelAc = async () => {
    try { await sayfa.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click({ timeout: 8000 }); }
    catch (e) { not(`     [panel açılamadı] ekran: ${JSON.stringify((await sayfa.evaluate(() => document.body.innerText)).slice(0, 400))}`);
      await sayfa.screenshot({ path: path.join(INDIR, "..", "panel-hata.png") }).catch(() => {}); return null; }
    await sayfa.waitForTimeout(600);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Yedek & Bulut" && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(400);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Yedekleri listele/.test(x.textContent)); if (b) b.click(); });
    await sayfa.waitForTimeout(1500);
    return sayfa.evaluate(() => { const s = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => /Geri yüklenecek yedeği seçin/.test(o.textContent)));
      if (!s) return document.body.innerText.includes("Kayıtlı yedek bulunamadı") ? [] : null;
      return [...s.options].filter((o) => o.value).map((o) => o.value); });
  };
  const geriYukle = async (deger) => {
    await sayfa.locator("select", { has: sayfa.locator("option", { hasText: "Geri yüklenecek yedeği seçin" }) }).selectOption(deger);
    await sayfa.getByRole("button", { name: /Bu yedeği geri yükle/ }).click();
    await sayfa.getByRole("button", { name: /Evet, geri yükle/ }).click();
    await sayfa.waitForTimeout(4000);
  };
  const bugun = () => sayfa.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
  // Yenileme sonrası uygulama açılana (menü ya da giriş ekranı) kadar beklenir: hemen ardından gelen `gir` → `basla` yükleme sürerken
  // ikinci bir kök kurarsa React "removeChild" hatasıyla bozulur (929 H bölümünde görüldü — düzenek hatası, ürün değil).
  const yenile = async () => { await sayfa.reload(); await sayfa.waitForTimeout(1500); await basla(); await bekle(async () => (await menuVar()) || (await sifreGorunur()), 20000); };
  // Çıkış: giriş ekranı + (bekleyen/gizlilik varsa) temizlik bitince ya da 3 sn sonra yenileme. Yenileme beklenir, uygulama başlatılır.
  const cikisVeYenileme = async () => { const t0 = Date.now(); const yuk = sayfa.waitForEvent("load", { timeout: 15000 }).then(() => Date.now() - t0, () => -1);
    await cikisTikla(); const g = await bekle(sifreGorunur, 15000); const y = await yuk; await basla();
    // `cikti`: giriş ekranı göründü mü (yenilemeden önce ya da — yenileme hızlıysa — yeniden başlatmadan sonra).
    const cikti = g >= 0 || (await bekle(sifreGorunur, 15000)) >= 0;
    if (!cikti) not(`     [çıkış olmadı] giriş ${g} ms · yenileme ${y} ms · sorular ${JSON.stringify(sorular.slice(-4))} · ls ${JSON.stringify(Object.keys(await ls()).filter((k) => /oturum|bekleyen:sahip/.test(k)))} · köprü ${await kopruKipi()} · ekran ${JSON.stringify((await sayfa.evaluate(() => document.body.innerText).catch(() => "")).slice(0, 260))} · hatalar ${JSON.stringify(hatalar.slice(-3))}`);
    return { giris: g, yenileme: y, cikti }; };
  const tabanAd = (k) => k.replace(/@park:.*$/, "");



  // ---------- Y ----------
  not("■ Y · g7yon (Yönetici) — günlük yedek gerçek IndexedDB'de");
  k_("Y yüklendi", await gir(K.yon), "hazir");
  let d = await idb("atolye-depo"); let du = null; let sec = null;
  const BUGUN = await bugun();
  not(`     localStorage'da kalan atolye: anahtarları: ${JSON.stringify(Object.keys(await ls()).filter((k) => k.startsWith("atolye:")))}`);
  k_("Y köprü gerçek: tohum IndexedDB'ye taşındı (göç işareti + stok + tanımlar), localStorage'da atolye:stok:items kalmadı",
    [!!d.__goc_tamam, !!d["stok:items"], !!d["tanimlar:data"], "atolye:stok:items" in (await ls())], [true, true, true, false]);
  k_("Y olumlu denetim: bugünün günlük yedeği IndexedDB'de ve işaretli fiyat taşıyor", [!!d[`yedek:${BUGUN}`], isaretli(d[`yedek:${BUGUN}`])], [true, true]);

  let teshis = async () => {};
  // K6_HIZLI (yalnız hata ayıklama): R1…S atlanır, Y'den sonra çıkılıp doğrudan H'ye geçilir.
  if (process.env.K6_HIZLI) { getAc = true; yazmaDusur = false;
    teshis = async (ad) => not(`     [teşhis ${ad}] konsol ${JSON.stringify(konsol.splice(0))} · idb ${await idb("atolye-depo").then((x) => Object.keys(x).length + " anahtar, göç " + !!x.__goc_tamam + ", stok " + !!x["stok:items"]).catch((e) => "HATA " + e)} · düşüş ${JSON.stringify(kopruDusus)} menü ${await menuVar()} şifre ${await sifreGorunur()} · köprü ${await sayfa.evaluate(() => !!(window.storage && window.storage.topluYaz)).catch(() => "?")} · ekran ${JSON.stringify((await sayfa.evaluate(() => document.body.innerText).catch(() => "")).slice(0, 120))} · ls ${JSON.stringify(Object.keys(await ls()).filter((k) => !/^bekleyen|^gunluk/.test(k)))}`);
    await teshis("çıkış öncesi");
    const r = await cikisVeYenileme(); not(`     çıkış: ${JSON.stringify(r)}`); await teshis("çıkış sonrası");
    await sayfa.waitForTimeout(5000); await teshis("5 sn sonra");
    if (process.env.K6_TESHIS) { await yenile(); await teshis("yenile sonrası"); await sayfa.waitForTimeout(5000); await teshis("yenile+5sn"); await tarayici.close(); process.exit(0); }
  } else {
  // ---------- R1 ----------
  not("\n■ R1 · Geri yükle — kurtarma dosyası indirildi, doğrulama İPTAL");
  politika = () => false; sorular.length = 0;
  sec = await panelAc();
  k_("R1 panel bugünün yedeğini listeliyor", (sec || []).includes(BUGUN), true);
  const c0 = await korunanOzeti();
  await geriYukle(BUGUN);
  d = await idb("atolye-depo");
  k_("R1 indirme oldu, doğrulama sorusu soruldu (sorumluluk metni dahil)",
    [indirmeler.length, sorular.filter((s) => s.kurtarma).length], [1, 1]);
  k_("R1 geri yükleme DURDU: kopya yazılmadı, asıl durum kaydı ve ayna yok, ekranda durdu iletisi",
    [KOPYA in d, await durum(), await ayna(), await sayfa.evaluate(() => document.body.innerText.includes("Geri yükleme durduruldu"))], [false, null, null, true]);
  k_("R1 [c] korunanlar aynı", await korunanOzeti(), c0);

  // ---------- R2 ----------
  not("\n■ R2 · Geri yükle (yazma düşüyor) — indirildi + doğrulandı");
  politika = () => true; sorular.length = 0;
  await geriYukle(BUGUN);
  d = await idb("atolye-depo");
  du = await durum();
  const dosya = indirmeler[indirmeler.length - 1];
  const icerik = dosya && fs.existsSync(dosya.yol) ? fs.readFileSync(dosya.yol, "utf8") : "";
  const ozet = crypto.createHash("sha256").update(icerik, "utf8").digest("hex").slice(0, 12);
  k_("R2 kopya cihazda (IndexedDB), durum belirsiz + indirildi + sahibi yon (oturum e-postası)",
    [KOPYA in d, du && du.asama, du && du.indirildi, du && du.kullanici], [true, "belirsiz", true, K.yon.eposta]);
  k_("R2 indirilen dosya: ad durumdakiyle aynı, özet durumdakiyle aynı, içinde işaretli fiyat, cihazdaki kopyayla birebir",
    [dosya && dosya.ad === (du && du.dosya), ozet === (du && du.ozet), isaretli(icerik), icerik === d[KOPYA]], [true, true, true, true]);
  k_("R2 asıl kayıt (IndexedDB, kopyayla aynı depo) ile localStorage aynası aynı kimliği taşıyor; asılda firma alanı var",
    [JSON.stringify(kimlik(du)) === JSON.stringify(kimlik(await ayna())), !!(du && du.firma)], [true, true]);
  const c1 = await korunanOzeti();
  k_("R2 gönderilemeyen geri yükleme yazmaları bekleyen defterde (ölçüm c'nin konusu var)", Object.keys(c1.ls["bekleyen:yazma"] || {}).length > 0, true);
  // NEGATİF KONTROL (yalnız K6_SINAMA_KAYIP; dedektörün kendisinin sınaması): sayfanın JS'ini atlayarak (CDP, tarayıcı tarafı) bir
  // kayıt silinir ve sayfa yenilenir. İz bunu "olaysız kayıp" olarak yakalayıp koşuyu DURDURMALI. ls → `bekleyen:yazma`; idb → kopya.
  if (process.env.K6_SINAMA_KAYIP) {
    const cdp = await sayfa.context().newCDPSession(sayfa);
    // ssls: sessionStorage da (sayfa içi beklenen hâl) silinir → kaybı yalnız Node aynası görebilir (ss sıfırlanması kör noktasının sınaması).
    if (process.env.K6_SINAMA_KAYIP === "ls" || process.env.K6_SINAMA_KAYIP === "ssls") {
      if (process.env.K6_SINAMA_KAYIP === "ssls") await cdp.send("DOMStorage.clear", { storageId: { securityOrigin: KOK_ORIGIN, isLocalStorage: false } });
      await cdp.send("DOMStorage.removeDOMStorageItem", { storageId: { securityOrigin: KOK_ORIGIN, isLocalStorage: true }, key: "bekleyen:yazma" }); }
    else { const { storageKey } = await cdp.send("Storage.getStorageKeyForFrame", { frameId: sayfa.mainFrame()._guid ? (await cdp.send("Page.getFrameTree")).frameTree.frame.id : "" });
      await cdp.send("IndexedDB.deleteObjectStoreEntries", { storageKey, databaseName: "atolye-depo", objectStoreName: "kv", keyRange: { lower: { type: "string", string: KOPYA }, upper: { type: "string", string: KOPYA }, lowerOpen: false, upperOpen: false } }); }
    not(`     [NEGATİF KONTROL] CDP ile silindi (${process.env.K6_SINAMA_KAYIP}); ls'de bekleyen:yazma ${"bekleyen:yazma" in (await ls())}, idb'de kopya ${KOPYA in (await idb("atolye-depo"))}`);
    await yenile(); await sayfa.waitForTimeout(3000);
  }

  // ---------- L1 ----------
  not("\n■ L1 · Etkileşimli çıkış, belirsiz kopya → soru → İPTAL");
  politika = () => false; sorular.length = 0;
  await cikisTikla(); await sayfa.waitForTimeout(2500);
  d = await idb("atolye-depo");
  k_("L1 soru BELİRSİZ diyor; çıkış YAPILMADI (menü duruyor, giriş ekranı yok); kopya + durum yerinde",
    [sorular.filter((s) => s.kurtarma).length, /BELİRSİZ/.test((sorular.find((s) => s.kurtarma) || {}).m || ""), await menuVar(), await sifreGorunur(), KOPYA in d, !!(await durum())],
    [1, true, true, false, true, true]);
  k_("L1 [c] korunanlar aynı", await korunanOzeti(), c1);

  // ---------- T ----------
  not("\n■ T · [ölçüm b] 3 sn temizlik süresi aşılıyor");
  // Yon'un eski günlerin yedekleri (işaretli içerik) cihaza konur.
  await sayfa.evaluate(({ a, v }) => Promise.all(a.map((x) => window.storage.set(x, v, true))), { a: ESKI, v: d[`yedek:${BUGUN}`] });
  await sayfa.evaluate(() => localStorage.setItem("__k6_asili", "hepsi"));
  sorular.length = 0;
  const tc = await cikisVeYenileme();
  not(`     çıkış → giriş ekranı ${tc.giris} ms, sayfa yenilemesi ${tc.yenileme} ms (takılı depo: kurtarma denetimi ≤3 sn + günlük temizlik ≤3 sn)`);
  k_("T çıkış takılmadı: giriş ekranı 3–5 sn, yenileme 6–9 sn içinde; kurtarma sorusu sorulmadı (depo yanıt vermedi → kopya kararı verilemedi, kopya kaldı)",
    [tc.giris >= 2900 && tc.giris <= 5000, tc.yenileme >= 5900 && tc.yenileme <= 9000, sorular.filter((s) => s.kurtarma).length], [true, true, 0]);
  d = await idb("atolye-depo");
  k_("T temizlik BİTMEDİ: eski günlük yedekler + bugünkü + kurtarma kopyası IndexedDB'de duruyor; yedek sahip etiketi kaldırılmış",
    [gunlukler(d).length >= 3, KOPYA in d, Object.keys(await ls()).some((k) => k.startsWith("gunlukYedek:sahip@"))], [true, true, false]);
  if (!k_("T [c] korunanlar aynı", await korunanOzeti(), c1)) not(`     [V-1 izi] ${JSON.stringify((await kopruIzi()).slice(-14))}`);
  // Yeni kullanıcı girerken depo SİLMEDE takılı kalır: açılış temizliği listeyi alır ama silemez (etiket de yazılmaz).
  await sayfa.evaluate(() => localStorage.setItem("__k6_asili", "sil"));
  k_("T g7hic yüklendi", await gir(K.hic), "hazir");
  sec = await panelAc();
  d = await idb("atolye-depo");
  not(`     hic paneli: ${JSON.stringify(sec)} · IndexedDB günlük: ${JSON.stringify(gunlukler(d))} · kopya ${KOPYA in d}`);
  k_("T hic panelinde yon'un eski günleri, bugünkü yedeği ve 'Son geri yükleme öncesi hâl' YOK (cihazda hâlâ duruyorlar)",
    [sec !== null, (sec || []).filter((x) => ESKI.includes("yedek:" + x) || x === BUGUN || x === "geri-yukleme-oncesi"), gunlukler(d).length >= 3, KOPYA in d],
    [true, [], true, true]);
  k_("T hic ekranında kurtarma seçeneği metni yok", await sayfa.evaluate(() => document.body.innerText.includes("Son geri yükleme öncesi hâl")), false);
  await sayfa.evaluate(() => localStorage.removeItem("__k6_asili"));
  await yenile(); await bekle(async () => (await menuVar()) || (await sifreGorunur()), 20000);
  k_("T hic (takılma kalktı) yeniden yüklendi", (await menuVar()) ? "hazir" : await gir(K.hic), "hazir");
  await sayfa.waitForTimeout(2000);
  d = await idb("atolye-depo"); du = await durum();
  not(`     temizlik sonrası günlük: ${JSON.stringify(gunlukler(d))}`);
  k_("T açılış temizliği: yon'un eski günleri silindi; günlük yedeklerde yon'a ait eski gün yok",
    gunlukler(d).filter((x) => ESKI.includes(x)), []);
  k_("T kurtarma kopyası (belirsiz, sahibi yon) SİLİNMEDİ, durum aynı, hic'e görünmüyor",
    [KOPYA in d, du && du.asama, du && du.kullanici, ((await panelAc()) || []).includes("geri-yukleme-oncesi")], [true, "belirsiz", K.yon.eposta, false]);
  const cT = await korunanOzeti();
  not(`     [c] bekleyen/park/stk2 anahtarları: ${JSON.stringify(Object.keys(cT.ls))}`);
  k_("T [c] yon'un gönderilemeyen kayıtları silinmedi (defterde ya da yon adına park)", Object.keys(cT.ls).some((k) => k === "bekleyen:yazma" || k.startsWith("bekleyen:park@")), true);
  k_("T [c] veri anahtarları aynı (yon'un gönderilmemiş tabloları 926 kuralıyla @park: altında — taban adlar)", [...new Set(cT.idbVeri.map(tabanAd))].sort(), c1.idbVeri);

  // ---------- Y2 ----------
  not("\n■ Y2 · g7yon döner (yazma açık) → kopya görünür → çıkışta soru → TAMAM → silindi");
  sorular.length = 0;
  const hc = await cikisVeYenileme();
  k_("Y2 hic çıkışı: soru YOK (sahibi değil → kopya saklandı), giriş ekranı", [hc.cikti, sorular.filter((s) => s.kurtarma).length], [true, 0]);
  d = await idb("atolye-depo");
  k_("Y2 hic çıkışından sonra kopya yerinde", KOPYA in d, true);
  yazmaDusur = false;
  k_("Y2 g7yon yüklendi", await gir(K.yon), "hazir");
  await sayfa.waitForTimeout(3000);
  sec = await panelAc();
  k_("Y2 sahibi panelde kopyayı görüyor", (sec || []).includes("geri-yukleme-oncesi"), true);
  const cY2 = await korunanOzeti();
  politika = () => true; sorular.length = 0;
  const y2c = await cikisVeYenileme(); const y2g = y2c.cikti ? 0 : -1;
  d = await idb("atolye-depo");
  k_("Y2 soru soruldu (silme onayı) → TAMAM → kopya ve durum silindi, çıkış yapıldı",
    [sorular.filter((s) => s.kurtarma).length, KOPYA in d, await durum(), await ayna(), y2g >= 0], [1, false, null, null, true]);
  const cY2s = await korunanOzeti();
  k_("Y2 [c] bekleyen/stk2 + veri anahtarları kurtarma temizliğinde değişmedi (yalnız yedek:/etiketler değişebilir)",
    { ls: Object.keys(cY2s.ls).filter((k) => /^stk2:/.test(k)), veri: [...new Set(cY2s.idbVeri.map(tabanAd))].sort() }, { ls: Object.keys(cY2.ls).filter((k) => /^stk2:/.test(k)), veri: [...new Set(cY2.idbVeri.map(tabanAd))].sort() });

  // ---------- S ----------
  not("\n■ S · Geri yükle (yazma açık) → sonuclandi → çıkış: soru yok, kopya sessizce silindi");
  getAc = true;
  k_("S g7yon yüklendi", await gir(K.yon), "hazir");
  const bos = await bekle(() => sayfa.evaluate(() => !window.__erp.bekleyenDemetiDoluMu()).catch(() => false), 40000);
  not(`     S öncesi bekleyen defter (okumalar açık) ${bos >= 0 ? bos + " ms'de boşaldı" : "40 sn'de BOŞALMADI"}`);
  sec = await panelAc();
  politika = () => true; sorular.length = 0;
  await geriYukle(sec.find((x) => /^\d{4}-/.test(x)) || BUGUN);
  du = await durum(); d = await idb("atolye-depo");
  k_("S kopya cihazda, durum sonuclandi + indirildi", [KOPYA in d, du && du.asama, du && du.indirildi], [true, "sonuclandi", true]);
  // stk2 belirsiz işlem (yon'un) — kurtarma temizliği dokunmamalı.
  await sayfa.evaluate(() => { const a = Object.keys(localStorage).find((k) => k.startsWith("stk2:")) || "stk2:belirsiz"; localStorage.setItem("stk2:belirsiz", JSON.stringify({ istek: "k6-r1", govde: { x: 1 } })); });
  const cS = await korunanOzeti();
  sorular.length = 0;
  const sc = await cikisVeYenileme(); const sg = sc.cikti ? 0 : -1;
  d = await idb("atolye-depo");
  k_("S soru YOK, kopya + durum silindi, çıkış yapıldı", [sorular.filter((s) => s.kurtarma).length, KOPYA in d, await durum(), await ayna(), sg >= 0], [0, false, null, null, true]);
  const cSs = await korunanOzeti();
  k_("S [c] stk2:belirsiz ve veri anahtarları aynı", { b: cSs.ls["stk2:belirsiz"], v: [...new Set(cSs.idbVeri.map(tabanAd))].sort() }, { b: cS.ls["stk2:belirsiz"], v: [...new Set(cS.idbVeri.map(tabanAd))].sort() });


  }

  // ---------- H · SAHİPSİZ ESKİ KOPYA (929) ----------
  // Kullanıcı (16 Aralık): "Sahibi bilinmeyen eski kopya, sırf Yönetici olduğu için otomatik açılmasın. Açık bir kurtarma işlemiyle
  // firma/kaynak doğrulaması, uyarı ve gerekçe gereksin. Normal kullanıcı geçişinde içerik kapalı kalsın."
  // Kurulum giriş ekranındayken: eski sürüm biçimi — kopya VAR, asıl kayıt YOK, ayna YOK, kopyada firma alanı YOK.
  not("\n■ H · Sahipsiz eski kopya — Yönetici'ye kendiliğinden açılmıyor; yalnız açık kurtarma işlemi");
  // DÜZENEK (929, seçim): H/Ç/A bulut okuması gerektirmez. S'nin `getAc` (her GET → boş liste) kurgusu açık kalırsa sahte bulut
  // BOŞ tanımlar döndürür; uygulama bellekteki tanımları onunla değiştirip (girisAktifMi yok) çıkıştan sonra GİRİŞSİZ açılıyordu
  // (929 t1/t2/t5/t6: "giriş ekranı yok", IndexedDB'deki tanımlar sağlam, köprü IndexedDB'de). Gerçek bulut boş tanım döndürmez;
  // bu bir ürün bulgusu sayılmadı. Okumalar Y–T'deki gibi düşer (yerel kopya), yazmalar 200.
  getAc = false; yazmaDusur = false;
  const SAHIPSIZ = JSON.stringify({ olusturulmaTarihi: "2026-11-30T10:00:00.000Z", surum: 3, stok: [{ id: "k6-eski", kod: "ESKI-1", ad: "Eski", satisFiyati: 7891.23 }], cariler: [], siparisler: [], uretim: [], tanimlar: {} });
  const sahneKur = (o) => sayfa.evaluate(async ({ k, dk, o }) => {
    const f = window.__erp._yerelFirma(); const yaz = {}; const sil = [];
    if (o.kopya !== undefined) { if (o.kopya === null) sil.push(k); else yaz[k] = o.kopya; }
    if (o.asil !== undefined) { if (o.asil === null) sil.push(dk); else yaz[dk] = JSON.stringify(o.asil); }
    await window.storage.topluYaz(yaz, sil);
    if (o.ayna !== undefined) { if (o.ayna === null) localStorage.removeItem(dk + "@" + f); else localStorage.setItem(dk + "@" + f, JSON.stringify(o.ayna)); }
    return f;
  }, { k: KOPYA, dk: DURUM, o });
  const sinif = () => sayfa.evaluate(async () => (await window.__erp.kurtarmaDurumunuDenetle()).sinif);
  const stokMetni = async () => (await idb("atolye-depo"))["stok:items"];
  const sahipsizIslem = async (istek) => {
    istemler.length = 0; istemler.push(...istek); sorular.length = 0;
    const b = sayfa.locator("[data-sahipsiz-kurtarma] button"); if (!(await b.count())) return "düğme yok";
    await b.first().click(); await sayfa.waitForTimeout(3500); return "tıklandı";
  };
  await teshis("sahne öncesi");
  const FIRMA = await sahneKur({ kopya: SAHIPSIZ, asil: null, ayna: null });
  await teshis("sahne sonrası");
  await yenile();
  await teshis("H yenile sonrası");
  k_("H g7yon yüklendi", await gir(K.yon), "hazir");
  d = await idb("atolye-depo");
  k_("H denetim 'sahipsiz' (kopya var, asıl ve ayna yok); kopya cihazda", [await sinif(), KOPYA in d, DURUM in d, await ayna()], ["sahipsiz", true, false, null]);
  sec = await panelAc();
  const hEkran = await sayfa.evaluate(() => ({ uyari: !!document.querySelector("[data-sahipsiz-kurtarma]"), metin: document.body.innerText.includes("Son geri yükleme öncesi hâl") }));
  k_("H Yönetici (yon) panelinde kopya LİSTEDE YOK, seçenek metni yok; yalnız 'içeriği kapalı' uyarısı + açık işlem düğmesi",
    [sec !== null, (sec || []).includes("geri-yukleme-oncesi"), hEkran.metin, hEkran.uyari], [true, false, false, true]);
  const stok0 = await stokMetni(); const cH = await korunanOzeti(); const ind0 = indirmeler.length;
  // H1 uyarıda İPTAL
  politika = (m) => !/SAHİBİ BİLİNMEYEN/.test(m);
  await sahipsizIslem([]);
  d = await idb("atolye-depo");
  k_("H1 uyarı soruldu → İPTAL: istem sorulmadı, indirme yok, kopya aynı, veri aynı",
    [sorular.filter((x) => /SAHİBİ BİLİNMEYEN/.test(x.m)).length, sorular.filter((x) => x.tur === "prompt").length, indirmeler.length - ind0, d[KOPYA] === SAHIPSIZ, d["stok:items"] === stok0], [1, 0, 0, true, true]);
  politika = () => true;
  // H2 yanlış firma
  await sahipsizIslem(["baska-firma", "kopyayı açma gerekçesi yeterince uzun"]);
  d = await idb("atolye-depo");
  k_("H2 yanlış firma kimliği → açılmadı: iki istem soruldu, indirme yok, 'Firma doğrulaması tutmadı', kopya + veri aynı, asıl kayıt yazılmadı",
    [sorular.filter((x) => x.tur === "prompt").length, indirmeler.length - ind0, await sayfa.evaluate(() => document.body.innerText.includes("Firma doğrulaması tutmadı")), d[KOPYA] === SAHIPSIZ, d["stok:items"] === stok0, DURUM in d],
    [2, 0, true, true, true, false]);
  // H3 doğru firma, kısa gerekçe
  await sahipsizIslem([FIRMA, "kısa"]);
  d = await idb("atolye-depo");
  k_("H3 doğru firma + kısa gerekçe → açılmadı (gerekçe ≥15), indirme yok, kopya + veri aynı",
    [indirmeler.length - ind0, await sayfa.evaluate(() => document.body.innerText.includes("Gerekçe en az 15")), d[KOPYA] === SAHIPSIZ, d["stok:items"] === stok0], [0, true, true, true]);
  // H4 firma isteminde İPTAL
  await sahipsizIslem([null]);
  d = await idb("atolye-depo");
  k_("H4 firma isteminde İPTAL → hiçbir şey değişmedi", [indirmeler.length - ind0, d[KOPYA] === SAHIPSIZ, d["stok:items"] === stok0], [0, true, true]);
  // H5 tam doğrulama → normal geri yükleme yoluna girer (kapılar dahil); kurtarma dosyası indirilir, doğrulama İPTAL → durur.
  politika = (m) => /SAHİBİ BİLİNMEYEN/.test(m);
  await sahipsizIslem([FIRMA, "K6 sınaması: eski kopyanın açık kurtarma yolu ölçümü"]);
  d = await idb("atolye-depo");
  k_("H5 doğru firma + gerekçe → geri yükleme yoluna girdi (o anki verinin kurtarma dosyası indirildi); doğrulama İPTAL → durdu: sahipsiz kopya aynen yerinde, asıl kayıt yok, veri aynı",
    [indirmeler.length - ind0, await sayfa.evaluate(() => document.body.innerText.includes("Geri yükleme durduruldu")), d[KOPYA] === SAHIPSIZ, DURUM in d, d["stok:items"] === stok0],
    [1, true, true, false, true]);
  k_("H [c] korunanlar aynı", await korunanOzeti(), cH);
  // H6 çıkış: sahipsiz kopya için soru yok, silinmez.
  politika = () => true; sorular.length = 0;
  const hc1 = await cikisVeYenileme();
  d = await idb("atolye-depo");
  k_("H6 yon çıkışı: kurtarma sorusu YOK, sahipsiz kopya SİLİNMEDİ (silme yolu yok — açık sınır)", [hc1.cikti, sorular.filter((x) => x.kurtarma).length, d[KOPYA] === SAHIPSIZ], [true, 0, true]);
  k_("H g7hic yüklendi", await gir(K.hic), "hazir");
  sec = await panelAc();
  k_("H hic (ikinci Yönetici) panelinde de kopya listede yok, seçenek metni yok",
    [(sec || []).includes("geri-yukleme-oncesi"), await sayfa.evaluate(() => document.body.innerText.includes("Son geri yükleme öncesi hâl"))], [false, false]);
  sorular.length = 0;
  const hc2 = await cikisVeYenileme();
  d = await idb("atolye-depo");
  k_("H hic çıkışı: soru yok, kopya yerinde", [hc2.cikti, sorular.filter((x) => x.kurtarma).length, d[KOPYA] === SAHIPSIZ], [true, 0, true]);

  // ---------- Ç · ÇELİŞKİ (929) ----------
  // "İki depodaki kayıt çelişirse güvenli tarafta kal: gösterme, gönderme, silme."
  not("\n■ Ç · İki kayıt çelişiyor → gösterme, gönderme, silme");
  const yonDurum = { firma: FIRMA, kullanici: K.yon.eposta, asama: "sonuclandi", indirildi: true, dosya: "k6.json", ozet: "k6", zaman: new Date().toISOString() };
  const CKOPYA = JSON.stringify({ stok: [{ satisFiyati: 7891.23 }], firma: FIRMA });
  const cSahne = [
    ["Ç1 ayna var (sahibi yon), asıl YOK", { kopya: CKOPYA, asil: null, ayna: yonDurum }],
    ["Ç2 asıl sahibi hic, ayna sahibi yon", { kopya: CKOPYA, asil: { ...yonDurum, kullanici: K.hic.eposta }, ayna: yonDurum }],
    ["Ç3 asıl başka firmaya ait", { kopya: CKOPYA, asil: { ...yonDurum, firma: "baska" }, ayna: { ...yonDurum, firma: "baska" } }],
  ];
  for (const [ad, sahne] of cSahne) {
    await sahneKur(sahne); await yenile();
    k_(`${ad}: yon yüklendi`, await gir(K.yon), "hazir");
    const sn = await sinif(); sec = await panelAc();
    const yon0 = await durum(); const ay0 = await ayna();
    sorular.length = 0; const ind1 = indirmeler.length;
    const cc = await cikisVeYenileme();
    d = await idb("atolye-depo");
    k_(`${ad}: sınıf 'celiski', yon panelinde listede YOK, çıkışta soru/indirme YOK, kopya + iki kayıt AYNEN yerinde`,
      [sn, (sec || []).includes("geri-yukleme-oncesi"), cc.cikti, sorular.filter((x) => x.kurtarma).length, indirmeler.length - ind1, d[KOPYA] === CKOPYA, JSON.stringify(await durum()) === JSON.stringify(yon0), JSON.stringify(await ayna()) === JSON.stringify(ay0)],
      ["celiski", false, true, 0, 0, true, true, true]);
  }

  // ---------- A · ATOMİKLİK, GERÇEK IndexedDB (929) ----------
  // "Kopya ile sahiplik/durum bilgisi mümkünse aynı IndexedDB işleminde saklansın." Asıl kaydın put/delete'i tarayıcı düzeyinde
  // bozulur (IDBObjectStore.prototype, yalnız bu anahtar): işlem geri alınmalı, kopya tek başına kalmamalı/gitmemeli.
  not("\n■ A · Aynı işlem: asıl kayıt yazılamazsa/silinemezse kopya da değişmez");
  await sahneKur({ kopya: null, asil: null, ayna: null }); await yenile();
  k_("A yon yüklendi", await gir(K.yon), "hazir");
  const bozuk = (yontem) => sayfa.evaluate(({ y, dk }) => { const P = IDBObjectStore.prototype; const o = P[y]; window.__k6_bozuk = o;
    P[y] = function (...a) { if ((y === "put" ? a[1] : a[0]) === dk) throw new DOMException("k6 bozuk", "DataError"); return o.apply(this, a); }; }, { y: yontem, dk: DURUM });
  const onar = (yontem) => sayfa.evaluate((y) => { if (window.__k6_bozuk) IDBObjectStore.prototype[y] = window.__k6_bozuk; window.__k6_bozuk = null; }, yontem);
  sec = await panelAc();
  const tarihli = (sec || []).find((x) => /^\d{4}-/.test(x));
  const stokA = await stokMetni(); const indA = indirmeler.length;
  await bozuk("put"); politika = () => true;
  if (tarihli) await geriYukle(tarihli);
  await onar("put");
  d = await idb("atolye-depo");
  k_("A1 asıl kaydın put'u bozuk → geri yükleme DURDU ('cihaza yazılamadı'): kopya YOK, asıl YOK, ayna YOK, veri aynı (indirme olmuştu)",
    [!!tarihli, indirmeler.length - indA, await sayfa.evaluate(() => document.body.innerText.includes("kurtarma kopyası cihaza yazılamadı")), KOPYA in d, DURUM in d, await ayna(), d["stok:items"] === stokA],
    [true, 1, true, false, false, null, true]);
  // A2 silme: normal geri yükleme → sonuclandi; asıl kaydın delete'i bozuk → çıkış (sessiz silme yolu) → ikisi birlikte YERİNDE.
  getAc = true; yazmaDusur = false;
  if (tarihli) await geriYukle(tarihli);
  du = await durum();
  k_("A2 hazırlık: kopya + asıl (sonuclandi)", [KOPYA in (await idb("atolye-depo")), du && du.asama], [true, "sonuclandi"]);
  await bozuk("delete"); sorular.length = 0;
  const ac = await cikisVeYenileme();
  await onar("delete").catch(() => {});   // çıkış sayfayı yenilediyse yama zaten yok
  d = await idb("atolye-depo");
  k_("A2 asıl kaydın delete'i bozuk → çıkış yapıldı, ama YARIM SİLME YOK: kopya ve asıl kayıt birlikte yerinde",
    [ac.cikti, KOPYA in d, DURUM in d], [true, true, true]);
  // Temizlik (sınama düzeneği): F'ye temiz başlansın. Girişten önce "boş bulut" kurgusu kapanır (H başındaki nota bak), girişten sonra açılır.
  getAc = false;
  await sahneKur({ kopya: null, asil: null, ayna: null }); await yenile();

  // ---------- F ----------
  not("\n■ F · [ölçüm a] Gerçek depoyla firma değişimi (sonuclandi kopya)");
  k_("F g7yon yüklendi", await gir(K.yon), "hazir");
  getAc = true;
  sec = await panelAc();
  // S çıkışında yon'un günlük yedekleri (gizlilik) silindi; bu açılışta yenisi henüz yoksa kullanıcı yolu: "Şimdi yedekle".
  if (!(sec || []).some((x) => /^\d{4}-/.test(x))) {
    not(`     F: listede tarihli yedek yok (${JSON.stringify(sec)}) → "Şimdi yedekle"`);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Şimdi yedekle/.test(x.textContent)); if (b) b.click(); });
    await sayfa.waitForTimeout(2500);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Yedekleri listele/.test(x.textContent)); if (b) b.click(); });
    await sayfa.waitForTimeout(1500);
    sec = await sayfa.evaluate(() => { const s = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => /Geri yüklenecek yedeği seçin/.test(o.textContent)));
      return s ? [...s.options].filter((o) => o.value).map((o) => o.value) : null; });
  }
  await geriYukle(sec.find((x) => /^\d{4}-/.test(x)) || BUGUN);
  du = await durum(); d = await idb("atolye-depo");
  k_("F hazırlık: kopya + bugünün yedeği IndexedDB'de, durum sonuclandi", [KOPYA in d, gunlukler(d).length >= 1, du && du.asama], [true, true, "sonuclandi"]);
  // Bekleyen kayıt + stk2 belirsiz bırakılır (demoya geçiş bekleyenle serbest; FIRMAYA_OZEL anahtarlar saklama kutusuna gider).
  yazmaDusur = true;
  await sayfa.evaluate(() => {
    const y = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"); y["siparis:data"] = { tablo: "siparisler", zaman: new Date().toISOString(), deneme: 1, hata: "k6" };
    localStorage.setItem("bekleyen:yazma", JSON.stringify(y));
  });
  const lsOnce = await ls();
  const veriOnce = (await korunanOzeti()).idbVeri;
  const ft0 = Date.now();
  await sayfa.evaluate(() => { window.__erp.firmaDegistirVeYenile(window.__erp.DEMO_FIRMA); });
  await sayfa.waitForEvent("load", { timeout: 15000 }).catch(() => {});
  not(`     firma değişimi → yenileme ${Date.now() - ft0} ms`); await basla();
  await sayfa.waitForTimeout(2500);
  const eski = await idb("atolye-depo");
  const lsSonra = await ls();
  not(`     eski firma IndexedDB yedek anahtarları: ${JSON.stringify(Object.keys(eski).filter((k) => k.startsWith("yedek:")))}`);
  k_("F yenilendi, demo seçili", JSON.parse(lsSonra["firma:secim"] || "{}").demo === true, true);
  k_("F eski firmanın IndexedDB'sinde (atolye-depo) günlük yedek ve kurtarma kopyası YOK; kurtarma durum etiketi yok",
    [Object.keys(eski).filter((k) => k.startsWith("yedek:") || k.startsWith("kurtarmaKopyasi:")), Object.keys(lsSonra).filter((k) => k.startsWith("kurtarmaKopyasi:durum@"))], [[], []]);
  const kutu = Object.keys(lsSonra).filter((k) => k.startsWith("firma:sakli:"));
  const kutuMetni = kutu.map((k) => lsSonra[k]).join("\n");
  k_("F [c] bekleyen kayıt (siparis:data) ve stk2:belirsiz korunuyor (yerinde ya da firma saklama kutusunda)",
    [(lsSonra["bekleyen:yazma"] || kutuMetni).includes("siparis:data"), (lsSonra["stk2:belirsiz"] || kutuMetni).includes("k6-r1")], [true, true]);
  k_("F [c] eski firmanın veri anahtarları aynı", [...new Set(Object.keys(eski).filter((k) => !k.startsWith("yedek:") && k !== "__goc_tamam").map(tabanAd))].sort(), [...new Set(veriOnce.map(tabanAd))].sort());
  not(`     (saklama kutusu: ${JSON.stringify(kutu)}; önce ls bekleyen ${!!lsOnce["bekleyen:yazma"]})`);

  // ---------- F2 ----------
  not("\n■ F2 · Firma değişimi, kopya BELİRSİZ → sessiz silme yok");
  // Ana firmaya dön (aynı köprü kuralıyla) ve belirsiz bir kopya + durum kur (R2 ile aynı biçim — uygulamanın yazdığı).
  await sayfa.evaluate(() => { window.__erp.firmaDegistirVeYenile({ kod: "nds", url: "https://mqdgucoomgqcvhvgixbl.supabase.co", anahtar: "sb_publishable_MKOjcTQ8Dod9Ofh-P-V-uA_3kKm_Ei2" }); });
  await sayfa.waitForEvent("load", { timeout: 15000 }).catch(() => {}); await basla(); await sayfa.waitForTimeout(2500);
  const fAna = JSON.parse((await ls())["firma:secim"] || "{}");
  k_("F2 ana firmaya dönüldü", fAna.kod, "nds");
  // 929: uygulamanın yazdığı biçim — kopya + ASIL kayıt tek işlemde (topluYaz), sonra ayna.
  await sayfa.evaluate(async ({ k, dk }) => {
    const firma = window.__erp._yerelFirma();
    const du = JSON.stringify({ firma, kullanici: "g7yon@atolye.local", asama: "belirsiz", indirildi: true, dosya: "x.json", ozet: "x", zaman: new Date().toISOString() });
    await window.storage.topluYaz({ [k]: '{"stok":[{"satisFiyati":7891.23}],"firma":"' + firma + '"}', [dk]: du }, []);
    localStorage.setItem("kurtarmaKopyasi:durum@" + firma, du);
    return firma;
  }, { k: KOPYA, dk: DURUM });
  let l2 = await ls();
  const durumAnah = Object.keys(l2).filter((k) => k.startsWith("kurtarmaKopyasi:durum@"));
  not(`     durum etiketi: ${JSON.stringify(durumAnah)} · gunlukYedek etiketi ${JSON.stringify(Object.keys(l2).filter((k) => k.startsWith("gunlukYedek:sahip@")))}`);
  await sayfa.evaluate(() => { window.__erp.firmaDegistirVeYenile(window.__erp.DEMO_FIRMA); });
  await sayfa.waitForEvent("load", { timeout: 15000 }).catch(() => {}); await basla(); await sayfa.waitForTimeout(2500);
  const eski2 = await idb("atolye-depo"); l2 = await ls();
  k_("F2 belirsiz kopya + asıl kayıt eski firmanın deposunda KALDI, ayna duruyor (gizli: yalnız sahibine)",
    [KOPYA in eski2, DURUM in eski2, durumAnah.length === 1 && durumAnah.every((k) => k in l2)], [true, true, true]);

  k_("sayfa hatası yok", hatalar, []);
  k_("V-2 yok: köprü hiç localStorage'a düşmedi (konsol uyarısı), atolye: kayıtları hiçbir yüklemede belirmedi", { uyari: kopruDusus, olay: yerelKipOlaylari }, { uyari: [], olay: [] });
  // İz özeti (kayıpsız koşuda da): açıklanamayan olay türleri + yükleme sayısı; kimlik çizelgesi ve iz dosyaya.
  await iz.halkaTopla();
  const tur = (t) => iz.olaylar.filter((o) => o.tur === t).length;
  // sessionStorage sıfırlanması DÜZENEK olayıdır (16 Aralık: uygulamasız düzenekte de ölçüldü); kayıp sayılmaz, ayrı yazılır.
  // O yüklemelerde localStorage karşılaştırmasını Node aynası yapar (kayıp görülürse yukarıdaki KAYIP-LS ile durur).
  not(`     DÜZENEK OLAYI — sessionStorage boş bulunan yükleme: ${iz.durum.ssSifir.length}${iz.durum.ssSifir.length ? " " + JSON.stringify(iz.durum.ssSifir.map((x) => ({ adim: x.adim, onceki: x.onceki, ls: x.ls }))) : ""}`);
  k_("İZ: açıklanamayan kayıp yok (KAYIP-LS / KAYIP-IDB / LS-CLEAR / IDB-DELETEDB; ss sıfırlanan yüklemede Node aynasıyla)",
    { ls: tur("KAYIP-LS"), idb: tur("KAYIP-IDB"), clear: tur("LS-CLEAR"), deldb: tur("IDB-DELETEDB"), kayip: iz.durum.kayip }, { ls: 0, idb: 0, clear: 0, deldb: 0, kayip: null });
  not(`     iz: ${iz.olaylar.length} olay, ${tur("YUKLEME") + tur("EKLENME-LS") + tur("YUKLEME-ILK")} yükleme (${tur("EKLENME-LS")} yüklemede beklenmeyen EKLENME), IndexedDB yükleme karşılaştırması ${tur("IDB-YUKLEME")}`);
  await iz.kanitAl("koşu bitti (kayıp yok)");
  await tarayici.close();
  not(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch(async (e) => {
  if (e instanceof Dur || (iz && iz.durum.kayip)) {
    console.log(`\n■ DURDU · ${e.message} · adım ${iz ? iz.adimAdi() : "?"}`);
    if (iz && iz.durum.kayip) console.log(`     kayıp olayı: ${JSON.stringify(iz.durum.kayip).slice(0, 1500)}`);
    try { await iz.kanitAl(e.message); console.log(`     depo + iz dökümü: <kanıt>/ (neden.json, depo-*.json, iz.jsonl, kimlik-cizelgesi.txt, ekran.*)`); } catch (x) { console.log("     kanıt alınamadı: " + x.message); }
    const kr = iz ? iz.kimlikRaporu() : { satir: [], son: [] };
    console.log("     kimlik çizelgesi (son 25):\n       " + kr.satir.slice(-25).join("\n       "));
    console.log("     kimliklerin son yeri:\n       " + kr.son.join("\n       "));
    console.log(`\nSONUÇ: DURDU (${gecen} geçti, ${kalan} kaldı)`);
    process.exit(3);
  }
  console.error(e); process.exit(2);
});
