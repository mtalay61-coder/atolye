#!/usr/bin/env node
// K6 — GERİ YÜKLEME ÖNCESİ KURTARMA KOPYASI + GÜNLÜK YEDEK TEMİZLİĞİ, GERÇEK TARAYICI DEPOSUYLA (049 + 093 + 100 + 032, 1.744.928; YALNIZ YEREL).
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
// Kullanım: cd test && node derle.js && node paket-test.js && K6_INDIR=<boş dizin> node inceleme/k6-kurtarma-kopyasi.js
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const O = require("../ortak.js");
const { TOHUM } = require("../tohum.js");

const INDIR = process.env.K6_INDIR;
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

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

(async () => {
  let yazmaDusur = true;
  // getAc (yalnız S/F): bulut OKUMALARI boş liste döner. Okumalar kesikken bekleyen defter hiç boşalamaz; o durumda ürün geri yüklemeyi
  // doğru olarak "belirsiz" sayar (S/F'nin ölçtüğü "sonuçlandı" yolu oluşamaz). Bu düzenek kurgusudur, ürün kuralı değil.
  let getAc = false;
  const tohum = tohumKur();
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false,
    onceRota: async (s) => {
      // Tohum bir kez, köprünün göç kaynağına (localStorage `atolye:`). Sonra köprü + takılma kancası.
      await s.addInitScript((t) => {
        if (localStorage.getItem("__k6_tohumlandi")) return;
        Object.entries(t).forEach(([a, v]) => localStorage.setItem("atolye:" + a, v));
        localStorage.setItem("__k6_tohumlandi", "1");
      }, tohum);
      await s.addInitScript(KOPRU);
      if (process.env.K6_IZ) await s.addInitScript(() => {
        // İZ (yalnız K6_IZ): bekleyen:/kurtarmaKopyasi: anahtarlarındaki her değişiklik sessionStorage'a (yenilemede kalır).
        const P = Storage.prototype; const set0 = P.setItem, rem0 = P.removeItem, clr0 = P.clear;
        const yaz = (t) => { try { const l = JSON.parse(sessionStorage.getItem("__k6_iz") || "[]"); l.push(`${Date.now() % 1e6} ${t}`); set0.call(sessionStorage, "__k6_iz", JSON.stringify(l.slice(-80))); } catch (e) { /* */ } };
        const yigin = () => new Error("iz").stack.split("\n").slice(2, 5).map((x) => x.trim().replace(/\(.*\//, "(")).join(" < ");
        const ilgili = (a) => /^(bekleyen:|kurtarmaKopyasi:)/.test(String(a));
        P.setItem = function (a, v) { if (this === localStorage && ilgili(a)) yaz(`SET ${a} ${String(v).length}`); return set0.call(this, a, v); };
        P.removeItem = function (a) { if (this === localStorage && ilgili(a)) yaz(`DEL ${a} ← ${yigin()}`); return rem0.call(this, a); };
        P.clear = function () { if (this === localStorage) yaz(`CLEAR ← ${yigin()}`); return clr0.call(this); };
        yaz(`YUKLEME ${location.href.slice(-30)} ls=${Object.keys(localStorage).filter(ilgili).join(",")}`);
      });
      await s.addInitScript(() => {
        // TAKILMA (ölçüm b): `__k6_asili` = "hepsi" → `yedek:` anahtarlarında get / list("yedek:") / delete hiç dönmez; "sil" → yalnız delete.
        const o = window.storage; const g = o.get.bind(o), l = o.list.bind(o), d = o.delete.bind(o);
        const kip = () => localStorage.getItem("__k6_asili") || "";
        const asili = () => new Promise(() => {});
        o.get = (a, ...r) => (kip() === "hepsi" && String(a).startsWith("yedek:") ? asili() : g(a, ...r));
        o.list = (on, ...r) => (kip() === "hepsi" && String(on || "").startsWith("yedek:") ? asili() : l(on, ...r));
        o.delete = (a, ...r) => ((kip() === "hepsi" || kip() === "sil") && String(a).startsWith("yedek:") ? asili() : d(a, ...r));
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
  // Diyaloglar: kurtarma soruları `politika` ile yanıtlanır; diğerleri kabul.
  const sorular = []; let politika = () => true;
  sayfa.on("dialog", async (d) => { const m = d.message(); const kurtarma = /kurtarma kopyas/i.test(m); sorular.push({ kurtarma, m: m.slice(0, 90) });
    try { if (!kurtarma || politika(m)) await d.accept(); else await d.dismiss(); } catch (e) { /* */ } });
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
  const durum = async () => { const l = await ls(); const a = Object.keys(l).find((k) => k.startsWith("kurtarmaKopyasi:durum@")); return a ? JSON.parse(l[a]) : null; };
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
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return Date.now() - t0; await sayfa.waitForTimeout(150); } return -1; };
  // test.html yenilemeden sonra uygulamayı kendiliğinden başlatmaz (k5 `basla` ile aynı).
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const gir = async (k) => {
    await basla();
    if ((await bekle(sifreGorunur, 20000)) < 0) { await basla(); if ((await bekle(sifreGorunur, 10000)) < 0) return "giriş ekranı yok"; }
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
  const yenile = async () => { await sayfa.reload(); await sayfa.waitForTimeout(1500); await basla(); };
  // Çıkış: giriş ekranı + (bekleyen/gizlilik varsa) temizlik bitince ya da 3 sn sonra yenileme. Yenileme beklenir, uygulama başlatılır.
  const cikisVeYenileme = async () => { const t0 = Date.now(); const yuk = sayfa.waitForEvent("load", { timeout: 15000 }).then(() => Date.now() - t0, () => -1);
    await cikisTikla(); const g = await bekle(sifreGorunur, 15000); const y = await yuk; await basla();
    // `cikti`: giriş ekranı göründü mü (yenilemeden önce ya da — yenileme hızlıysa — yeniden başlatmadan sonra).
    const cikti = g >= 0 || (await bekle(sifreGorunur, 15000)) >= 0;
    return { giris: g, yenileme: y, cikti }; };
  const tabanAd = (k) => k.replace(/@park:.*$/, "");



  // ---------- Y ----------
  not("■ Y · g7yon (Yönetici) — günlük yedek gerçek IndexedDB'de");
  k_("Y yüklendi", await gir(K.yon), "hazir");
  let d = await idb("atolye-depo");
  const BUGUN = await bugun();
  not(`     localStorage'da kalan atolye: anahtarları: ${JSON.stringify(Object.keys(await ls()).filter((k) => k.startsWith("atolye:")))}`);
  k_("Y köprü gerçek: tohum IndexedDB'ye taşındı (göç işareti + stok + tanımlar), localStorage'da atolye:stok:items kalmadı",
    [!!d.__goc_tamam, !!d["stok:items"], !!d["tanimlar:data"], "atolye:stok:items" in (await ls())], [true, true, true, false]);
  k_("Y olumlu denetim: bugünün günlük yedeği IndexedDB'de ve işaretli fiyat taşıyor", [!!d[`yedek:${BUGUN}`], isaretli(d[`yedek:${BUGUN}`])], [true, true]);

  // ---------- R1 ----------
  not("\n■ R1 · Geri yükle — kurtarma dosyası indirildi, doğrulama İPTAL");
  politika = () => false; sorular.length = 0;
  let sec = await panelAc();
  k_("R1 panel bugünün yedeğini listeliyor", (sec || []).includes(BUGUN), true);
  const c0 = await korunanOzeti();
  await geriYukle(BUGUN);
  d = await idb("atolye-depo");
  k_("R1 indirme oldu, doğrulama sorusu soruldu (sorumluluk metni dahil)",
    [indirmeler.length, sorular.filter((s) => s.kurtarma).length], [1, 1]);
  k_("R1 geri yükleme DURDU: kopya yazılmadı, durum etiketi yok, ekranda durdu iletisi",
    [KOPYA in d, await durum(), await sayfa.evaluate(() => document.body.innerText.includes("Geri yükleme durduruldu"))], [false, null, true]);
  k_("R1 [c] korunanlar aynı", await korunanOzeti(), c0);

  // ---------- R2 ----------
  not("\n■ R2 · Geri yükle (yazma düşüyor) — indirildi + doğrulandı");
  politika = () => true; sorular.length = 0;
  await geriYukle(BUGUN);
  d = await idb("atolye-depo");
  let du = await durum();
  const dosya = indirmeler[indirmeler.length - 1];
  const icerik = dosya && fs.existsSync(dosya.yol) ? fs.readFileSync(dosya.yol, "utf8") : "";
  const ozet = crypto.createHash("sha256").update(icerik, "utf8").digest("hex").slice(0, 12);
  k_("R2 kopya cihazda (IndexedDB), durum belirsiz + indirildi + sahibi yon (oturum e-postası)",
    [KOPYA in d, du && du.asama, du && du.indirildi, du && du.kullanici], [true, "belirsiz", true, K.yon.eposta]);
  k_("R2 indirilen dosya: ad durumdakiyle aynı, özet durumdakiyle aynı, içinde işaretli fiyat, cihazdaki kopyayla birebir",
    [dosya && dosya.ad === (du && du.dosya), ozet === (du && du.ozet), isaretli(icerik), icerik === d[KOPYA]], [true, true, true, true]);
  const c1 = await korunanOzeti();
  k_("R2 gönderilemeyen geri yükleme yazmaları bekleyen defterde (ölçüm c'nin konusu var)", Object.keys(c1.ls["bekleyen:yazma"] || {}).length > 0, true);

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
  k_("T [c] korunanlar aynı", await korunanOzeti(), c1);
  // Yeni kullanıcı girerken depo SİLMEDE takılı kalır: açılış temizliği listeyi alır ama silemez (etiket de yazılmaz).
  await sayfa.evaluate(() => localStorage.setItem("__k6_asili", "sil"));
  k_("T g7hic yüklendi", await gir(K.hic), "hazir");
  sec = await panelAc();
  d = await idb("atolye-depo");
  if (process.env.K6_IZ) not(`     IZ: ${await sayfa.evaluate(() => sessionStorage.getItem("__k6_iz"))}`);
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
    [sorular.filter((s) => s.kurtarma).length, KOPYA in d, await durum(), y2g >= 0], [1, false, null, true]);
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
  k_("S soru YOK, kopya + durum silindi, çıkış yapıldı", [sorular.filter((s) => s.kurtarma).length, KOPYA in d, await durum(), sg >= 0], [0, false, null, true]);
  const cSs = await korunanOzeti();
  k_("S [c] stk2:belirsiz ve veri anahtarları aynı", { b: cSs.ls["stk2:belirsiz"], v: [...new Set(cSs.idbVeri.map(tabanAd))].sort() }, { b: cS.ls["stk2:belirsiz"], v: [...new Set(cS.idbVeri.map(tabanAd))].sort() });

  // ---------- F ----------
  not("\n■ F · [ölçüm a] Gerçek depoyla firma değişimi (sonuclandi kopya)");
  k_("F g7yon yüklendi", await gir(K.yon), "hazir");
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
    [Object.keys(eski).filter((k) => k.startsWith("yedek:")), Object.keys(lsSonra).filter((k) => k.startsWith("kurtarmaKopyasi:durum@"))], [[], []]);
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
  await sayfa.evaluate(async (k) => {
    await window.storage.set(k, '{"stok":[{"satisFiyati":7891.23}]}', true);
    const a = Object.keys(localStorage).find((x) => x.startsWith("gunlukYedek:sahip@")) || "";
    const firma = a ? a.slice("gunlukYedek:sahip@".length) : "";
    localStorage.setItem("kurtarmaKopyasi:durum@" + firma, JSON.stringify({ firma, kullanici: "g7yon@atolye.local", asama: "belirsiz", indirildi: true, dosya: "x.json", ozet: "x", zaman: new Date().toISOString() }));
    return firma;
  }, KOPYA);
  let l2 = await ls();
  const durumAnah = Object.keys(l2).filter((k) => k.startsWith("kurtarmaKopyasi:durum@"));
  not(`     durum etiketi: ${JSON.stringify(durumAnah)} · gunlukYedek etiketi ${JSON.stringify(Object.keys(l2).filter((k) => k.startsWith("gunlukYedek:sahip@")))}`);
  await sayfa.evaluate(() => { window.__erp.firmaDegistirVeYenile(window.__erp.DEMO_FIRMA); });
  await sayfa.waitForEvent("load", { timeout: 15000 }).catch(() => {}); await basla(); await sayfa.waitForTimeout(2500);
  const eski2 = await idb("atolye-depo"); l2 = await ls();
  k_("F2 belirsiz kopya eski firmanın deposunda KALDI, durum etiketi duruyor (gizli: yalnız sahibine)",
    [KOPYA in eski2, durumAnah.every((k) => k in l2)], [true, true]);

  k_("sayfa hatası yok", hatalar, []);
  await tarayici.close();
  not(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
