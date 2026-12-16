#!/usr/bin/env node
// K9 — GERÇEK YEREL PG KÖPRÜSÜNDE OTURUMSUZ YAZMA (16 Aralık; YALNIZ YEREL — canlıya bağlanmaz).
// Kullanıcı: "gerçek yerel PG köprüsünde oturumsuz yazmanın reddini doğrula; yeni firma ve kayıtlı oturum akışları bozulmasın" +
// "Bekleyen yazma sahibine bağlı korunsun ve yalnız sahibinin geçerli oturumuyla gönderilsin."
// DÜZEN: veritabanı her çeşitte şablondan (canlıya hizalı den210_m70a: eski tablolar yalnız `authenticated`, anon'a tablo hakkı yok,
// `korumali_yaz` anon'a kapalı) kopyalanır; köprü (test/gercek-pg-kopru.js) her isteği rol anon / authenticated ile gerçek PG'de çalıştırır.
// Tek tarayıcı = tek cihaz; gerçek IndexedDB köprüsü (depo-koprusu.js, k8 ile aynı); https test kökeni (240 §19.1).
// BOŞ OKUMA TAKLİDİ (seçim, açık): k8'in "200 []" koşulu gerçek PG'de anon için oluşmaz (anon okuma 42501 → giriş ekranı). Ölçümde yalnız
// OKUMALAR (GET) taklitle boşaltılır; YAZMALAR (GET dışı) GERÇEK PG'ye gider — "sunucu oturumsuz yazmayı reddediyor mu" bu yazmalardan okunur.
//   P-ANON  Sayfadan doğrudan anon istekleri (uygulama kapısı devre dışı): korumali_yaz urunler, POST urunler, PATCH urunler, POST tanimlar
//           (girisAktifMi=false), POST cariler, POST gunluk → durum kodları + veritabanı değişmedi mi.
//   P-BOS   g7yon girer, ürün adı değişikliği bekleyen defterde (ürün yazması düşürülür), çıkış; açılış: anon okumalar 200 [] → uygulama ne
//           açar, hangi yazmayı gönderir, sunucu ne yanıtlar, veritabanındaki ürün adı, defter.
//   P-BOS-O Aynı hazırlık, çıkış YOK; kayıtlı oturum yerel giriş ekranından kurulur (`oturum:aktif`); açılış: TÜM okumalar 200 [] →
//           sahibin geçerli oturumuyla bekleyen gider mi (veritabanında ad değişir, defter boşalır).
//   P-BOS-J Aynı hazırlık, çıkış YOK ama kayıtlı oturum kaydı yok (yalnız bulut jetonu); açılış: TÜM okumalar 200 [] → giriş ekranı beklenir.
//   P-BASKA Aynı hazırlık, çıkış; g7hic (başka kullanıcı) gerçek okumalarla girer → g7yon'un bekleyeni hic'in jetonuyla GİTMEZ (park).
//   P-YENI  Boş cihaz (yerel veri yok), gerçek okumalar: anon okuma reddi → giriş ekranı → g7yon girer → uygulama açılır (yeni cihaz akışı).
// Kullanım: cd test && node derle.js && node paket-test.js && [TEST_HTML=<başka test.html>] node inceleme/k9-pg-oturumsuz-yazma.js [çeşit...]
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");

const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K9_SABLON || "den210_m70a";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz) => Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }]));
const K = {
  yon: { id: "k9-y", ad: "K9 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS), bulutHesabi: true },
  hic: { id: "k9-h", ad: "K9 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis"]), bulutHesabi: true },
};
const P1 = { id: "k9-p1", ad: "K9 Model" };
const BEKLEYEN_AD = "K9 bekleyen ad değişikliği";
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

function dbKur(ad) {
  const db = `k9_${ad.replace(/-/g, "_").toLowerCase()}_${process.pid}`;
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${SABLON}`)}`);
  const sql = (q) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`insert into public.urunler (id, ad, kategori) values (${tirnak(P1.id)}, ${tirnak(P1.ad)}, 'Mamul')`);
  return { db, sql, sil: () => { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ } } };
}

async function cihaz(db) {
  const k = kopruKur({ veritabani: db });
  const ag = { bos: null, urunDusur: false, yazmalar: [], kok: null, anahtar: null };   // bos: null | "anon" | "hepsi"
  const jetonlu = (q) => /^Bearer yerel-test:/.test(q.headers().authorization || "");
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      await s.route(/\/rest\/v1\//, async (r) => {
        const q = r.request();
        if (q.method() === "GET" || q.method() === "HEAD") {
          if (ag.bos === "hepsi" || (ag.bos === "anon" && !jetonlu(q))) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
          return r.fallback();
        }
        if (ag.urunDusur && /\/rest\/v1\/(urunler|rpc\/korumali_yaz)/.test(q.url())) return r.abort("internetdisconnected");
        return r.fallback();
      });
      s.on("request", (q) => { const u = q.url(); if (!/\/rest\/v1\//.test(u)) return;
        if (!ag.kok) { ag.kok = u.replace(/\/rest\/v1\/.*$/, ""); ag.anahtar = q.headers().apikey || null; } });
      s.on("response", async (y) => { const q = y.request(); const u = q.url();
        if (!/\/rest\/v1\//.test(u) || q.method() === "GET" || q.method() === "HEAD") return;
        let govde = ""; try { govde = q.postData() || ""; } catch (e) { /* */ }
        let kod = null; if (y.status() >= 400) { try { kod = (await y.json()).code || null; } catch (e) { /* */ } }
        ag.yazmalar.push({ yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), yontem: q.method(), durum: y.status(), kod,
          jeton: jetonlu(q) ? (q.headers().authorization || "").replace(/^Bearer yerel-test:/, "").replace(/@.*$/, "") : false,
          bekleyenAd: govde.includes(BEKLEYEN_AD) }); });
      s.on("requestfailed", (q) => { const u = q.url(); if (!/\/rest\/v1\//.test(u) || q.method() === "GET") return;
        ag.yazmalar.push({ yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), yontem: q.method(), durum: "düştü", jeton: jetonlu(q) }); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return Date.now() - t0; await sayfa.waitForTimeout(150); } return -1; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const gir = async (kk) => {
    await basla();
    if ((await bekle(sifreGorunur, 20000)) < 0) return "giriş ekranı yok";
    // Giriş ekranı iki biçimde gelir (yerel tanımlardan ya da bulut yetki reddinden) — ortak-ekran.js `girisYap` ile aynı seçiciler.
    await sayfa.locator('input:not([type="password"]):visible').first().fill(kk.kullaniciAdi);
    await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
    await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
    // Giriş sonrası yükleme (bulut giriş ekranında sayfa yenilenebilir) — boş kök görülürse yeniden bağlanır.
    for (let i = 0; i < 4 && (await bekle(menuVar, 15000)) < 0; i++) await basla();
    await sayfa.waitForTimeout(3000);
    return (await menuVar()) ? "hazir" : "zaman";
  };
  const acilisGozlem = async () => {
    const t = await bekle(async () => (await sifreGorunur()) || (await menuVar()), 25000);
    await sayfa.waitForTimeout(2500);
    const metin = await sayfa.evaluate(() => document.body.innerText).catch(() => "");
    return { sure: t, giris: await sifreGorunur(), menu: await menuVar(), ekran: metin.replace(/\s+/g, " ").slice(0, 110) };
  };
  const defter = () => sayfa.evaluate(() => {
    const yazma = (() => { try { return Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")); } catch (e) { return ["okunamadı"]; } })();
    return { yazma, park: Object.keys(localStorage).filter((x) => x.startsWith("bekleyen:park@")).map((x) => x.replace(/#.*$/, "").replace(/^.*\//, "park:")) };
  });
  const cikis = async () => {
    const yuk = sayfa.waitForEvent("load", { timeout: 15000 }).catch(() => null);
    await sayfa.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); });
    await bekle(sifreGorunur, 15000); await yuk; await sayfa.waitForTimeout(1000);
  };
  return { k, tarayici, sayfa, ag, hatalar, gir, basla, acilisGozlem, defter, cikis, menuVar, sifreGorunur, bekle };
}

// Hazırlık: g7yon girer (gerçek okuma), uygulamanın yazma yoluyla (040 `tabloYaz`) ürün adı değişir; ürün yazması düşürülür → bekleyen defter.
async function hazirlik(c) {
  k_("HAZIRLIK g7yon girdi (gerçek PG okumaları)", await c.gir(K.yon), "hazir");
  await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
  await c.sayfa.waitForTimeout(4000);
  // EKRANDAN KAYIT (o4 A' ile aynı yol): ürün kartı açılır, ad değiştirilir, kaydedilir; ürün yazma uçları düşürülür → bekleyen defter.
  // (Açılış okuması cihaza ürün kopyası yazmaz — o4 ölçümü; kopya bu kayıtla oluşur.)
  c.ag.urunDusur = true;
  const s = c.sayfa;
  await s.evaluate(() => { const b = document.querySelector('[data-nav="Ürün Stok"]'); if (b) b.click(); });
  await s.waitForTimeout(1200);
  await s.evaluate((ad) => {
    const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === ad && e.getBoundingClientRect().width > 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
    if (el) el.click();
  }, P1.ad);
  await s.waitForTimeout(1200);
  await s.evaluate(() => { const b = [...document.querySelectorAll('[data-kart-eylem="duzenle"]')].find((x) => x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(900);
  const adBulundu = await s.evaluate((ad) => { const i = [...document.querySelectorAll("input")].find((x) => x.offsetParent && x.value === ad);
    if (!i) return false; i.setAttribute("data-k9-ad", "1"); return true; }, P1.ad);
  if (adBulundu) await s.locator('[data-k9-ad="1"]').fill(BEKLEYEN_AD);
  await s.evaluate(() => { const b = [...document.querySelectorAll('[data-kart-eylem="kaydet"]')].find((x) => x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(4000);
  const b = await s.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")));
  c.ag.urunDusur = false;
  not(`     hazırlık: ad kutusu bulundu ${adBulundu}, defter ${JSON.stringify(b)}`);
  k_("HAZIRLIK bekleyen defterde ürün yazması (yazma düştü)", Array.isArray(b) && b.includes("stok:items"), true);
  if (!Array.isArray(b) || !b.includes("stok:items")) not(`     hazırlık defteri: ${JSON.stringify(b)}`);
}

const urunAdi = async (d) => d.sql(`select ad from public.urunler where id=${tirnak(P1.id)}`);

// TANI (yalnız K9_TANI=1): kayıtlı oturum kaydı ve yerel tanım kopyasının kullanıcı kimlikleri — oturumun geri yüklenip yüklenmediğini açıklar.
const tani = (c) => c.sayfa.evaluate(async () => {
  let otr = null; try { otr = JSON.parse(localStorage.getItem("oturum:aktif") || "null"); } catch (e) { otr = "okunamadı"; }
  let tan = null; try { const o = await window.storage.get("tanimlar:data"); const v = o && o.value ? JSON.parse(o.value) : null;
    tan = v ? { girisAktifMi: v.girisAktifMi, kimlikler: (v.kullanicilar || []).map((k) => k.id) } : null; } catch (e) { tan = "okunamadı: " + e.message; }
  const sb = Object.keys(localStorage).filter((k) => /oturum|auth|sb-/.test(k));
  return { oturum: otr && otr.kullaniciId ? { kullaniciId: otr.kullaniciId, bulut: otr.bulut } : otr, yerelTanim: tan, anahtarlar: sb };
}).catch((e) => "tanı hatası: " + e.message);

async function acVeGozle(ad, c) {
  c.ag.yazmalar.length = 0;
  if (process.env.K9_TANI) not(`     ${ad} · TANI önce ${JSON.stringify(await tani(c))}`);
  await c.sayfa.reload(); await c.basla();
  const g = await c.acilisGozlem();
  if (process.env.K9_TANI) not(`     ${ad} · TANI sonra ${JSON.stringify(await tani(c))}`);
  not(`     ${ad} · açılış ${JSON.stringify(g)}`);
  await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
  await c.sayfa.waitForTimeout(7000);
  const y = c.ag.yazmalar.splice(0);
  const d = await c.defter();
  not(`     ${ad} · GET dışı istekler (durum, jeton) ${JSON.stringify(y)}`);
  not(`     ${ad} · defter ${JSON.stringify(d)} · sayfa hataları ${JSON.stringify(c.hatalar.slice(-3))}`);
  return { g, y, d };
}

const CESIT = {
  // Doğrudan anon istekleri: uygulamanın yazma kapısı DEVRE DIŞI (fetch) — yalnız sunucunun kararı ölçülür.
  "P-ANON": async (c, d) => {
    c.ag.bos = null; await c.basla(); await c.acilisGozlem();
    const kok = c.ag.kok, anahtar = c.ag.anahtar;
    k_("P-ANON köprü adresi ve gömülü anahtar yakalandı", [!!kok, !!anahtar], [true, true]);
    const tanim0 = d.sql(`select md5(veri::text) from public.tanimlar where id='tekil'`);
    const gunluk0 = d.sql(`select count(*) from public.gunluk`);
    const cari0 = d.sql(`select count(*) from public.cariler`);
    const sonuc = await c.sayfa.evaluate(async ({ kok, anahtar, id }) => {
      const bas = { apikey: anahtar, Authorization: `Bearer ${anahtar}`, "Content-Type": "application/json" };
      const iste = async (yol, yontem, govde, ek) => { try { const y = await fetch(`${kok}/rest/v1/${yol}`, { method: yontem, headers: { ...bas, ...(ek || {}) }, body: govde ? JSON.stringify(govde) : undefined });
        let kod = null; try { kod = (await y.json()).code || null; } catch (e) { /* */ } return [y.status, kod]; } catch (e) { return ["hata", String(e.message).slice(0, 60)]; } };
      return {
        korumali_yaz: await iste("rpc/korumali_yaz", "POST", { p_tablo: "urunler", p_satirlar: [{ alanlar: { id, ad: "K9 anon korumali" } }] }),
        urunler_post: await iste("urunler", "POST", [{ id, ad: "K9 anon post" }], { Prefer: "resolution=merge-duplicates" }),
        urunler_patch: await iste(`urunler?id=eq.${id}`, "PATCH", { ad: "K9 anon patch" }),
        tanimlar_post: await iste("tanimlar", "POST", [{ id: "tekil", veri: { girisAktifMi: false, kullanicilar: [] } }], { Prefer: "resolution=merge-duplicates" }),
        cariler_post: await iste("cariler", "POST", [{ id: "k9-anon-cari", unvan: "K9 anon cari" }]),
        gunluk_post: await iste("gunluk", "POST", [{ id: "log-k9-anon", zaman: new Date().toISOString(), kullanici_ad: "Bilinmeyen", eylem: "K9 anon günlük" }]),
      };
    }, { kok, anahtar, id: P1.id });
    not(`     P-ANON · yanıtlar ${JSON.stringify(sonuc)}`);
    const red = (r) => r[0] !== "hata" && r[0] >= 400;
    Object.entries(sonuc).forEach(([a, r]) => k_(`P-ANON ${a} oturumsuz REDDEDİLDİ`, red(r), true));
    k_("P-ANON veritabanı: ürün adı değişmedi", await urunAdi(d), P1.ad);
    k_("P-ANON veritabanı: tanımlar değişmedi", d.sql(`select md5(veri::text) from public.tanimlar where id='tekil'`), tanim0);
    k_("P-ANON veritabanı: cari / günlük satırı eklenmedi", [d.sql(`select count(*) from public.cariler`), d.sql(`select count(*) from public.gunluk`)], [cari0, gunluk0]);
  },
  "P-BOS": async (c, d) => {
    await hazirlik(c);
    await c.cikis();
    c.ag.bos = "anon";
    const r = await acVeGozle("P-BOS", c);
    const veri = r.y.filter((x) => !/^(gunluk|rpc\/site_kayit_listesi)$/.test(x.yol));
    const kabul = r.y.filter((x) => typeof x.durum === "number" && x.durum < 300 && !/^rpc\/site_kayit_listesi$/.test(x.yol));
    not(`     P-BOS · özet: veri yazması denemesi ${veri.length}, sunucunun KABUL ettiği (2xx) GET dışı istek ${JSON.stringify(kabul.map((x) => x.yol))}`);
    k_("P-BOS giriş ekranı (yetkili oturum varmış gibi açılmadı)", [r.g.giris, r.g.menu], [true, false]);
    k_("P-BOS sunucu hiçbir oturumsuz GET dışı isteği KABUL etmedi (2xx yok)", kabul.map((x) => x.yol), []);
    k_("P-BOS veritabanında ürün adı değişmedi", await urunAdi(d), P1.ad);
    k_("P-BOS bekleyen kayıt cihazda duruyor", r.d.yazma.includes("stok:items") || r.d.park.length > 0, true);
    return { veriDenemesi: veri.map((x) => `${x.yol} ${x.durum}${x.kod ? " " + x.kod : ""}`) };
  },
  "P-BOS-O": async (c, d) => {
    await hazirlik(c);
    // KAYITLI OTURUMUN KURULUMU (16 Aralık düzeltmesi): hazırlık girişi BULUT ÖN GİRİŞ yolundan geçer (anon okuma reddi → bulut giriş
    // ekranı) ve bu yol `oturum:aktif` kaydı BIRAKMAZ (100 `setBulutOnGiris` efekti oturumSakla çağırmaz) — ilk koşuda P-BOS-O'nun ön koşulu
    // hiç oluşmamıştı (TANI: oturum null). Gerçek akış: jetonla yenileme → bulut okuması başarılı → yerel giriş ekranı → giriş (oturumSakla).
    // Bu adımda ürün yazmaları DÜŞMEYE devam eder: bekleyen kayıt defterde kalsın, ölçüm açılışına taşınsın.
    c.ag.urunDusur = true;
    await c.sayfa.reload(); await c.basla();
    const g0 = await c.acilisGozlem();
    not(`     P-BOS-O · hazırlık sonrası yenileme (gerçek okumalar) ${JSON.stringify({ giris: g0.giris, menu: g0.menu })}`);
    if (!g0.menu) k_("P-BOS-O kayıtlı oturum kuruldu (yerel giriş ekranından girildi)", await c.gir(K.yon), "hazir");
    await c.sayfa.waitForTimeout(3000);
    const t0 = await tani(c);
    not(`     P-BOS-O · oturum kaydı ${JSON.stringify(t0)}`);
    k_("P-BOS-O ölçüm öncesi: oturum kaydı g7yon (k9-y)", t0 && t0.oturum && t0.oturum.kullaniciId, "k9-y");
    k_("P-BOS-O ölçüm öncesi: bekleyen ürün yazması defterde", (await c.defter()).yazma.includes("stok:items"), true);
    c.ag.urunDusur = false;
    c.ag.bos = "hepsi";
    const r = await acVeGozle("P-BOS-O", c);
    const giden = r.y.filter((x) => x.bekleyenAd);
    k_("P-BOS-O bekleyen ürün yazması yalnız sahibinin (g7yon) jetonuyla gitti", [...new Set(giden.map((x) => x.jeton))], ["g7yon"]);
    k_("P-BOS-O oturumsuz (jetonsuz) GET dışı istek yok", r.y.filter((x) => !x.jeton).map((x) => x.yol), []);
    k_("P-BOS-O veritabanında ürün adı = bekleyen değişiklik (sahibin oturumuyla yazıldı)", await urunAdi(d), BEKLEYEN_AD);
    k_("P-BOS-O tanımlar girişi kapatılmadı (veritabanında girisAktifMi=true)", d.sql(`select veri->>'girisAktifMi' from public.tanimlar where id='tekil'`), "true");
  },
  // P-BOS-J (16 Aralık, ilk P-BOS-O koşusundan ayrıldı): bulut JETONU var (hazırlık bulut ön girişiyle girdi) ama uygulamanın kayıtlı oturum
  // kaydı (`oturum:aktif`) YOK; açılış: TÜM okumalar 200 []. 929'da uygulama girişsiz ("TK") açılıp bekleyeni g7yon'un jetonuyla gönderdi —
  // ekrandaki kullanıcı ile isteğin kimliği ayrıştı. Beklenen (930): giriş ekranı; bekleyen gönderilmez, cihazda durur.
  "P-BOS-J": async (c, d) => {
    await hazirlik(c);
    c.ag.bos = "hepsi";
    const r = await acVeGozle("P-BOS-J", c);
    k_("P-BOS-J giriş ekranı (kayıtlı oturum yokken girişsiz açılmadı)", [r.g.giris, r.g.menu], [true, false]);
    k_("P-BOS-J bekleyen ürün yazması GÖNDERİLMEDİ (giriş yapılmadan)", r.y.filter((x) => x.bekleyenAd).map((x) => `${x.yol} ${x.jeton}`), []);
    k_("P-BOS-J GET dışı istek yok", r.y.map((x) => x.yol), []);
    k_("P-BOS-J veritabanında ürün adı değişmedi", await urunAdi(d), P1.ad);
    k_("P-BOS-J bekleyen kayıt cihazda duruyor", r.d.yazma.includes("stok:items"), true);
  },
  "P-BASKA": async (c, d) => {
    await hazirlik(c);
    await c.cikis();
    c.ag.bos = null;
    c.ag.yazmalar.length = 0;
    k_("P-BASKA g7hic girdi (gerçek okumalar)", await c.gir(K.hic), "hazir");
    await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
    await c.sayfa.waitForTimeout(7000);
    const y = c.ag.yazmalar.splice(0); const df = await c.defter();
    not(`     P-BASKA · GET dışı istekler ${JSON.stringify(y)} · defter ${JSON.stringify(df)}`);
    k_("P-BASKA g7yon'un bekleyeni başka oturumla GÖNDERİLMEDİ", y.filter((x) => x.bekleyenAd).length, 0);
    k_("P-BASKA veritabanında ürün adı değişmedi", await urunAdi(d), P1.ad);
    k_("P-BASKA bekleyen g7yon adına park edildi", df.park.some((p) => /g7yon/.test(p)), true);
  },
  "P-YENI": async (c) => {
    c.ag.bos = null; await c.basla();
    const g = await c.acilisGozlem();
    not(`     P-YENI · açılış ${JSON.stringify(g)}`);
    k_("P-YENI boş cihaz: anon okuma reddi → giriş ekranı", [g.giris, g.menu], [true, false]);
    k_("P-YENI g7yon girer, uygulama açılır", await c.gir(K.yon), "hazir");
    const y = c.ag.yazmalar.splice(0);
    k_("P-YENI oturumsuz (jetonsuz) kabul edilen GET dışı istek yok", y.filter((x) => !x.jeton && typeof x.durum === "number" && x.durum < 300 && x.yol !== "rpc/site_kayit_listesi").map((x) => x.yol), []);
  },
};

(async () => {
  const kipler = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CESIT);
  const html = process.env.TEST_HTML || path.join(__dirname, "..", "test.html");
  const surum = (fs.readFileSync(html, "utf8").match(/SURUM = "([0-9.]+)"/) || [])[1];
  not(`k9 · istemci ${surum} · şablon ${SABLON}`);
  const ozet = {};
  for (const ad of kipler) {
    not(`\n■ ${ad}`);
    const d = dbKur(ad);
    const c = await cihaz(d.db);
    try { ozet[ad] = (await CESIT[ad](c, d)) || "bitti"; }
    catch (e) { not(`     ✗ ${ad} akış hatası: ${e.message.split("\n")[0]}`); kalan += 1; }
    await c.tarayici.close(); try { await c.k.kapat(); } catch (e) { /* */ }
    d.sil();
  }
  not(`\nÖZET ${JSON.stringify(ozet)}`);
  not(`SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
