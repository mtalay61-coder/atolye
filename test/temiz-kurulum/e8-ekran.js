#!/usr/bin/env node
// E-8 EKRAN SINAMASI (17 Aralık; 241 §10.7 sıra 2, Z-5) — D1'de eski stok fişi yolunun İSTEMCİDE erken ve açık iletiyle durması
// (078 `eskiYolFisiD1Engeli`, 1.744.943) ve "Veritabanını Sıfırla" düğmesinin D1'de sunulmaması (135). BİRLEŞİK TEMİZ KURULUM (kur.sh;
// açık dönem D1) + gerçek-pg-köprü + Chromium. Yalnız yerel; kendi tabanını (tk_e8e) siler ve kurar.
// ÖLÇÜLEN: (1) App açılışındaki dönem okuması kapıya ulaştı mı; (2) eski STOK fişi (ve bağlı stok fişi taşıyan yük) gönderilmeden
// reddedilir: rpc/fis_kes isteği 0, stk_fis sayısı aynı, bekleyen defter / belirsiz fiş kaydı yok; (3) PARA fişi kapıdan GEÇER (istek
// sunucuya gider — sunucunun kararı ayrı); (4) Tanımlar › Bakım'da sıfırlama düğmesi yok, yerine açıklama; (5) sayfa hatası yok.
// ÖLÇÜLMEYEN: 31 eski giriş noktasının (241 E-8 envanteri) her biri tek tek ekrandan sürülmedi — hepsi aynı gönderim işlevinden
// (`fisKesGonder`) geçer; kapı orada. `fis_iptal` ve `tabloYaz` (stok_rezervasyonlari) yollarına kapı konmadı: sunucu reddi (M2003) aynen.
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/e8-ekran.js   (TK_E8_SABLON=<taban>: hazır kopya)
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = "tk_e8e";
const CIKTI = path.join(__dirname, "cikti/e8-ekran.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# E-8 ekran sınaması — uygulama sürümü ${SURUM}; kapı src/078-fis-kes.jsx (eskiYolFisiD1Engeli), düğme src/135-tanim-bolumler.jsx; taban: birleşik temiz kurulum`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_E8_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_E8_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: "yonetici@atolye.local" }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  const donem = psql(DB, "select acik_donem from stk2_ayar where id = 'tekil'");
  ok("H-0 taban açık dönemi D1", donem === "D1", donem);
  const fisSay = () => psql(DB, "select count(*) from stk_fis");
  const f0 = fisSay();
  const istekler = [];
  const e = await ekranAc(DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html",
    mudahale: async (s) => { s.on("request", (r) => { if (/\/rest\/v1\/rpc\/fis_kes/.test(r.url())) istekler.push(r.url().replace(/^.*\/rpc\//, "")); }); } });
  const s = e.sayfa;
  try {
    for (let i = 0; i < 30 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await s.waitForTimeout(300);
    ok("E8-1 açılış: yeni model menüsü var ve dönem kapıya ulaştı (eskiYolD1Kapali)",
      (await s.locator('[data-nav="Stok (yeni model)"]').count()) > 0 && (await s.evaluate(() => window.__erp.eskiYolD1Kapali())) === true);
    const gonder = (yuk) => s.evaluate(async (y) => { try { const r = await window.__erp.fisKesGonder(y); return { ok: true, r: JSON.stringify(r).slice(0, 120) }; }
      catch (x) { return { ok: false, ileti: String((x && x.message) || x), ag: !!(x && (x.agHatasi || x.agGecidi)) }; } }, yuk);
    const yerel = () => s.evaluate(() => ({ defter: localStorage.getItem("bekleyen:yazma") || "", belirsiz: localStorage.getItem("fis:dogrulanacak") || "" }));
    const y0 = await yerel();
    const stokYuk = { istek: `e8-stok-${process.pid}`, fis: { aile: "stok", tur: "MNL", onek: "MNL", kaynak: "e8", aciklama: "E-8 eski stok fişi", defter: "Genel", kalemler: [] },
      stok: { satirlar: [{ urunId: "yok", renk: "Siyah", beden: "40", miktar: 1, yon: "giris" }] } };
    const r1 = await gonder(stokYuk);
    ok("E8-2 eski STOK fişi istemcide reddedildi, ileti yeni model ekranını söylüyor", !r1.ok && /yeni stok modeli/i.test(r1.ileti || "") && /Hiçbir şey kaydedilmedi/.test(r1.ileti || ""), kisa(r1.ileti));
    ok("E8-3 ret ağ hatası değil (bekleyen deftere / belirsize düşmez)", !r1.ok && r1.ag === false);
    const r2 = await gonder({ istek: `e8-bagli-${process.pid}`, fis: { aile: "para", tur: "TAH", kalemler: [] }, bagli: { fis: { aile: "stok", tur: "SAT" }, stok: { satirlar: [] } } });
    ok("E8-4 bağlı STOK fişi taşıyan yük de reddedildi", !r2.ok && /yeni stok modeli/i.test(r2.ileti || ""), kisa(r2.ileti));
    await s.waitForTimeout(800);
    ok("E8-5 sunucuya fis_kes isteği GİTMEDİ; stk_fis sayısı aynı", istekler.length === 0 && fisSay() === f0, `istek ${istekler.length} · fiş ${f0} → ${fisSay()}`);
    const y1 = await yerel();
    ok("E8-6 bekleyen defter ve belirsiz fiş kaydı değişmedi", y1.defter === y0.defter && y1.belirsiz === y0.belirsiz);
    const r3 = await gonder({ istek: `e8-para-${process.pid}`, fis: { aile: "para", tur: "TAH", onek: "TAH", kaynak: "e8", aciklama: "E-8 para fişi", defter: "Genel", kalemler: [] },
      cari: { hareketler: [] } });
    await s.waitForTimeout(800);
    ok("E8-7 PARA fişi kapıdan geçti (istek sunucuya gitti; sunucunun kararı ayrı)", istekler.length >= 1 && !/yeni stok modeli/i.test(r3.ileti || ""),
      `istek ${istekler.length} · ${r3.ok ? "kabul" : "sunucu: " + kisa(r3.ileti, 140)}`);
    // Tanımlar menüde değil, üst çubukta "Tanımlar / Ayarlar" düğmesi (senaryo-cop-guvenlik ile aynı yol).
    await s.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click(); await s.waitForTimeout(1200);
    await s.locator('[data-tanim-sekme="bakim"]').first().click(); await s.waitForTimeout(1200);
    const sifirla = await s.evaluate(() => [...document.querySelectorAll("button")].filter((b) => /Veritabanını Sıfırla/.test(b.textContent) && b.getBoundingClientRect().width > 0).length);
    const aciklama = await s.locator("[data-sifirla-d1-kapali]").count();
    ok("E8-8 Tanımlar › Bakım: «Veritabanını Sıfırla» düğmesi yok, yerine D1 açıklaması", sifirla === 0 && aciklama === 1, `düğme ${sifirla} · açıklama ${aciklama}`);
    ok("E8-9 sayfa hatası yok", !e.hatalar.length, e.hatalar.join(" | "));
  } catch (x) { ok("beklenmeyen hata", false, kisa(x && x.message)); } finally {
    await e.tarayici.close().catch(() => {});
    if (e.k && e.k.kapat) await e.k.kapat().catch(() => {});
  }
  yaz(`SONUÇ: ${gecen} ✓ / ${kalan} ✗`);
  fs.writeFileSync(CIKTI, satirlar.join("\n").split(KOK).join("<kök>") + "\n");
  process.exit(kalan ? 1 : 0);
})();
