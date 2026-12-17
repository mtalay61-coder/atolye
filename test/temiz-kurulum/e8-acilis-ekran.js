#!/usr/bin/env node
// K-E8-1 AÇILIŞ STOĞU EKRANI (17 Aralık; 1.744.944) — kullanıcı: "Açılış stoğu: mevcut yöneticiye özel ACL açılış fişi için sade ekran kullan;
// normal girişle karıştırma." BİRLEŞİK TEMİZ KURULUM (kur.sh; D1) + gerçek-pg-köprü + Chromium. Yalnız yerel; kendi tabanını (tk_e8a) siler ve
// kurar. Hazırlık oturumlu (PostgREST benzetimi, e8-zincir düzeneği): ürün + varyant, depo, birim, stok ayarı; dar kullanıcı "Depo"
// (stok görüntüleme + kaydetme, rol Personel).
// ÖLÇÜLEN: (1) Yönetici'de «Açılış stoğu» sekmesi var; «Yeni fiş» tür düğmeleri yalnız Giriş / Çıkış / Transfer (Açılış YOK — karışmaz);
// (2) açılış sekmesinde tür düğmesi yok, açıklama var; (3) ekrandan açılış fişi: sunucuda tür ACL, depo bakiyesi girilen kadar; (4) Depo
// kullanıcısında sekme yok ve sunucu ACL'yi 42501 ile reddeder (ekranı atlayan doğrudan istek); (5) sayfa hatası yok.
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/e8-acilis-ekran.js   (TK_E8A_SABLON=<taban>)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = "tk_e8a";
const CIKTI = path.join(__dirname, "cikti/e8-acilis-ekran.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);

const YON = "yonetici@atolye.local";
const DEPO = "depo@atolye.local";
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
let c;
async function oturum(eposta, sql, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };

async function stokAc(s) {
  for (let i = 0; i < 30 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await s.waitForTimeout(300);
  await O.modulAc(s, "Stok (yeni model)");
  for (let i = 0; i < 30 && !(await s.locator("[data-stk2-sekme]").count()); i++) await s.waitForTimeout(300);
  await s.waitForTimeout(800);
  return s.evaluate(() => [...document.querySelectorAll("[data-stk2-sekme]")].map((b) => b.getAttribute("data-stk2-sekme")));
}
const turDugmeleri = (s) => s.evaluate(() => [...document.querySelectorAll("[data-stk2-tur]")].map((b) => b.getAttribute("data-stk2-tur")));

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# K-E8-1 açılış stoğu ekranı — uygulama sürümü ${SURUM}; ekran src/158-stk2-ekran.jsx (sekme "acilis", Stk2FisFormu sabitTur ACL); taban: birleşik temiz kurulum`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_E8A_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_E8A_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: YON }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : `${y.kod} ${kisa(y.ileti, 120)}`}`); return y; };
  await adim("kullanıcı", YON, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-depo", ad: "Depo", kullaniciAdi: "Depo", eposta: DEPO, rol: "Personel", bulutHesabi: true, yetkiler: { stok: { goruntuleme: true, kaydetme: true } } }])]);
  await adim("renk/beden", YON, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }] })]);
  await adim("ürün", YON, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-acl', 'Açılış Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", YON, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-acl", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }] })]);
  const V = await deger("select id from stk_varyant where aktif and urun_id = 'u-acl' and olcu_id = 'b-40'");
  const D = (await adim("depo", YON, "select stk2_depo_ekle('Açılış Depo') id")).d;
  const B = (await adim("birim", YON, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("stok ayarı", YON, "select stk2_urun_stok_ayar('u-acl', $1, $2, 0, null)", [B, D]);
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  ok("H-0 hazırlık: Depo kullanıcısı, ürün + varyant, depo, birim, stok ayarı; açık dönem D1",
    !hzKotu.length && psql(DB, "select acik_donem from stk2_ayar where id = 'tekil'") === "D1", hzKotu.join(" · "));
  const aclSay = () => psql(DB, "select count(*) from stk2_fis where tur = 'ACL'");
  const bakiye = () => psql(DB, `select trim_scale(coalesce(sum(miktar), 0))::text from stk_bakiye where varyant_id = '${V}' and depo_id = '${D}'`);

  // ── Yönetici ──
  let e = await ekranAc(DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html" });
  let s = e.sayfa;
  try {
    const sekmeler = await stokAc(s);
    ok("A-1 Yönetici: «Açılış stoğu» sekmesi var (Yeni fiş'ten ayrı)", sekmeler.includes("acilis") && sekmeler.includes("fis"), sekmeler.join(","));
    await s.locator('[data-stk2-sekme="fis"]').first().click(); await s.waitForTimeout(600);
    const t1 = await turDugmeleri(s);
    ok("A-2 «Yeni fiş» tür düğmeleri yalnız GİR / ÇIK / TRF (açılış karışmaz)", JSON.stringify(t1) === JSON.stringify(["GIR", "CIK", "TRF"]), t1.join(","));
    await s.locator('[data-stk2-sekme="acilis"]').first().click(); await s.waitForTimeout(800);
    const t2 = await turDugmeleri(s);
    const aciklama = await s.locator("[data-stk2-acilis-aciklama]").count();
    const sabit = await s.locator('[data-stk2-fis-formu][data-stk2-sabit-tur="ACL"]').count();
    ok("A-3 açılış sekmesi: tür düğmesi yok, açıklama var, form türü sabit ACL", t2.length === 0 && aciklama === 1 && sabit === 1, `düğme ${t2.length} · açıklama ${aciklama} · sabit ${sabit}`);
    const f0 = aclSay(); const b0 = bakiye();
    await s.locator('[data-stk2="depo"]').selectOption(D);
    await s.locator('[data-stk2="urun"]').selectOption("u-acl"); await s.waitForTimeout(1500);
    await s.locator(`[data-stk2-hucre="${V}"]`).fill("7");
    await s.locator('[data-stk2="satir-ekle"]').click(); await s.waitForTimeout(400);
    const ana = await s.locator('[data-stk2-satir="1"] [data-stk2-ana]').textContent().catch(() => "");
    await s.locator('[data-stk2="kaydet"]').click();
    for (let i = 0; i < 30 && aclSay() === f0; i++) await s.waitForTimeout(300);
    await s.waitForTimeout(600);
    const ileti = await s.locator("[data-stk2-ileti-metin]").first().textContent().catch(() => "");
    ok("A-4 ekrandan açılış fişi yazıldı: sunucuda tür ACL +1, depo bakiyesi 0 → 7", aclSay() === String(Number(f0) + 1) && b0 === "0" && bakiye() === "7",
      `ACL ${f0} → ${aclSay()} · bakiye ${b0} → ${bakiye()} · satır ${kisa(ana, 40)} · ileti ${kisa(ileti, 100)}`);
    ok("A-5 ileti fiş türünü «Açılış» diye söylüyor", /Açılış/.test(ileti || ""), kisa(ileti, 120));
    ok("A-6 Yönetici sayfa hatası yok", !e.hatalar.length, e.hatalar.join(" | "));
  } catch (x) { ok("beklenmeyen hata (Yönetici)", false, kisa(x && x.message)); } finally {
    await e.tarayici.close().catch(() => {});
    if (e.k && e.k.kapat) await e.k.kapat().catch(() => {});
  }

  // ── Depo (stok kaydetme var, Yönetici değil) ──
  e = await ekranAc(DB, { kullanici: "Depo", adres: O.TEST_KOK + "test.html" });
  s = e.sayfa;
  try {
    const sekmeler = await stokAc(s);
    ok("D-1 Depo kullanıcısı: «Yeni fiş» var, «Açılış stoğu» YOK", sekmeler.includes("fis") && !sekmeler.includes("acilis"), sekmeler.join(","));
    const t = await turDugmeleri(s);
    ok("D-2 Depo kullanıcısı: tür düğmelerinde açılış yok", JSON.stringify(t) === JSON.stringify(["GIR", "CIK", "TRF"]), t.join(","));
    ok("D-3 Depo sayfa hatası yok", !e.hatalar.length, e.hatalar.join(" | "));
  } catch (x) { ok("beklenmeyen hata (Depo)", false, kisa(x && x.message)); } finally {
    await e.tarayici.close().catch(() => {});
    if (e.k && e.k.kapat) await e.k.kapat().catch(() => {});
  }
  const f1 = aclSay();
  const r = await oturum(DEPO, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: `e8a-depo-${process.pid}`, tur: "ACL", satirlar: [{ varyant_id: V, depo_id: D, girilen_miktar: 3 }] })]);
  ok("D-4 ekranı atlayan doğrudan istek: Depo kullanıcısının ACL fişi sunucuda 42501, fiş ve bakiye aynı",
    !r.ok && r.kod === "42501" && aclSay() === f1 && bakiye() === "7", r.ok ? "kabul" : `${r.kod} ${kisa(r.ileti, 100)}`);
  const g = await oturum(DEPO, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: `e8a-depo-gir-${process.pid}`, tur: "GIR", satirlar: [{ varyant_id: V, depo_id: D, girilen_miktar: 2 }] })]);
  ok("D-5 aynı kullanıcı normal GİRİŞ yapabiliyor (dar yetki kırılmadı)", g.ok && bakiye() === "9", g.ok ? `bakiye ${bakiye()}` : `${g.kod} ${kisa(g.ileti, 100)}`);
  await c.end().catch(() => {});
  yaz(`SONUÇ: ${gecen} ✓ / ${kalan} ✗`);
  fs.writeFileSync(CIKTI, satirlar.join("\n").split(KOK).join("<kök>") + "\n");
  process.exit(kalan ? 1 : 0);
})();
