#!/usr/bin/env node
// U1 EKRAN SINAMASI (1.744.979; wplan 251 §3 U1 çıkış ölçütü) — "aynı ürün için eski ekran = yeni model bakiyesi".
// Kullanıcı (21 Aralık): "İki paralel uygulama istemiyorum. Mevcut Stok, Üretim, Sipariş ve Muhasebe menülerini esas al."
// TABAN: taze kur.sh (D1) + gerçek-pg-köprü + Chromium, Yönetici. Tohum U0 ile aynı (yeni model işlevleriyle, oturumlu):
//   mamul "U0 Ayakkabı" Siyah/40 → Mamul Depo GİR 50; satış siparişi SS-U0 (20 çift, kalem eşli) → ihtiyaç + AYR 20.
// ÖLÇÜT (KALDI sayılır):
//   U1-1 Ürün Stok satırı: miktar 50, "20 rezerve"; şerit "acik".   U1-2 Depo › rezervasyon satırı: stok 50, ayrılan 20, serbest 30, talep 20.
//   U1-3 Sipariş listesi rozeti: "ayrılan 20 · sevk 0 · eksik 0".
//   U1-4 Sunucuda GİR +5 (ekran dışında) → Ürün Stok'ta "Yenile" → 55; Depo'ya geçiş (yeniden okuma) → serbest 35.
//   U1-5 Eski kayıt sızması yok: ekran gezilerinde `varyantlar.miktar` değişmedi, urunler / varyantlar'a yazma isteği gitmedi.
//   U1-6 Ürün kartı Kaydet (görünüm kopyasıyla) → `varyantlar.miktar` yine eski değer (0); yeni model sayısı (55) yazılmadı.
// ÖLÇÜLMEYEN: D0 davranışı (tam regresyon ölçer); hammadde / reçete ihtiyaçlı MRP satırları; alış "yolda" rozeti (bağlı alış tohumu yok).
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/u1-okuma.js   (TK_U1_SABLON=<taban>)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = "tk_u1";
const CIKTI = path.join(__dirname, "cikti/u1-okuma.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const YON = "yonetici@atolye.local";
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const gozlem = (ad, metin) => yaz(`GÖZLEM ${ad} — ${metin}`);
const kisa = (s, n = 240) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);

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
let no = 0;
const ist = (on) => `u1-${on}-${process.pid}-${++no}`;

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# U1 okuma sınaması — uygulama sürümü ${SURUM}; taban: birleşik temiz kurulum (kur.sh)`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_U1_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_U1_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: YON }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  ok("H-0 açık dönem D1", psql(DB, "select acik_donem from stk2_ayar where id = 'tekil'") === "D1");
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ── TOHUM ──
  const hz = [];
  const adim = async (ad, sql, p) => { const y = await oturum(YON, sql, p); hz.push(`${ad}:${y.ok ? "ok" : `ret ${y.kod} ${kisa(y.ileti, 120)}`}`); return y; };
  await adim("renk/beden", "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'",
    [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }],
      hammaddeRenkleri: [{ id: "hr-siyah", ad: "Siyah" }] })]);
  await adim("mamul", `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'U0 Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("mamul varyant", "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }] })]);
  const VM = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul'");
  const DEPO = (await adim("depo", "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim çift", "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("mamul stok ayarı", "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, DEPO]);
  await adim("mamul GİR 50", "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VM, depo_id: DEPO, girilen_miktar: 50 }] })]);
  await adim("cari", "insert into cariler (id, unvan, tip, ek) values ('c-mus', 'U0 Müşteri', 'Müşteri', '{}'::jsonb)");
  await adim("sipariş", "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-u0', 'SS-U0', 'Satış', 'c-mus', 'Onaylandı') returning id");
  await adim("kalem", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ id: "sk-u0", siparis_id: "ss-u0", urun_id: "u-mamul",
    urun_ad: "U0 Ayakkabı", renk: "Siyah", beden: "40", miktar: 20, birim: "Çift", fiyat: 250, para_birimi: "TRY", ek: { stk2: { varyant_id: VM, birim_id: BCF } } }] } })]);
  const ih = await adim("ihtiyaç", "select stk2_satis_ihtiyac_ac($1::jsonb) r", [JSON.stringify({ kalem_id: "sk-u0" })]);
  if (ih.ok) await adim("AYR 20", "select stk2_tahsis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: ih.d.ihtiyac_id, depo_id: DEPO, girilen_miktar: 20 }] })]);
  const kotu = hz.filter((y) => !/:ok$/.test(y));
  ok("H-1 tohum (mamul GİR 50 + AYR 20)", !kotu.length, kotu.join(" · ") || "hepsi ok");
  const varyantMiktar = async () => (await c.query("select coalesce(string_agg(renk || '/' || beden || '=' || trim_scale(miktar)::text, ',' order by renk, beden), 'satır yok') m from varyantlar where urun_id = 'u-mamul'")).rows[0].m;
  const vm0 = await varyantMiktar();
  yaz(`# sunucu: depoda ${await deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk_bakiye where varyant_id = $1", [VM])}, ayrılmış ${await deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk2_tahsis_bakiye where varyant_id = $1", [VM])}; eski varyantlar.miktar: ${vm0}`);

  // ── EKRAN ──
  const istekler = [];
  const e = await ekranAc(DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html",
    mudahale: async (s) => { s.on("request", (r) => { const m = r.url().match(/\/rest\/v1\/(rpc\/[a-z0-9_]+|[a-z0-9_]+)/); if (m && r.method() !== "GET") istekler.push(m[1]); }); } });
  const s = e.sayfa;
  try {
    for (let i = 0; i < 40 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await s.waitForTimeout(300);
    ok("E-0 açılış: model kurulu, D1", (await s.locator('[data-nav="Stok (yeni model)"]').count()) > 0 && (await s.evaluate(() => window.__erp.eskiYolD1Kapali())) === true);
    const git = async (etiket) => {
      const n = await s.evaluate((l) => { const b = [...document.querySelectorAll(`[data-nav="${l}"]`)]; if (!b.length) return 0; b[b.length - 1].click(); return b.length; }, etiket);
      await s.waitForTimeout(2200);
      return n;
    };
    // Bir metni içeren EN KÜÇÜK görünür satır (u0 ile aynı yöntem) — kullanıcının gördüğü metin.
    const satirBul = (aranan) => s.evaluate((a) => {
      const gor = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const adaylar = [...document.querySelectorAll("tr, li, [role=row], div, button")].filter((el) => gor(el) && (el.innerText || "").includes(a) && (el.innerText || "").length < 600);
      const enKucuk = adaylar.filter((el) => !adaylar.some((o) => o !== el && el.contains(o)));
      const ust = enKucuk.map((el) => { let x = el; for (let i = 0; i < 4 && x.parentElement && (x.parentElement.innerText || "").length < 400; i++) x = x.parentElement; return x; });
      return [...new Set(ust.map((x) => (x.innerText || "").replace(/\s+/g, " ").trim()))].join(" | ");
    }, aranan);
    const serit = () => s.evaluate(() => { const l = [...document.querySelectorAll("[data-stk2-okuma-serit]")].filter((x) => x.getBoundingClientRect().height > 0); return l.map((x) => x.getAttribute("data-stk2-okuma-serit")).join(","); });
    const i0 = istekler.length;

    await git("Ürün Stok");
    const r1 = await satirBul("U0 Ayakkabı");
    gozlem("U1-1 Ürün Stok satırı", kisa(r1, 300));
    ok("U1-1 Ürün Stok: miktar 50, 20 rezerve, şerit açık", /20 rezerve/.test(r1) && /\b50\b/.test(r1) && (await serit()) === "acik", `şerit ${await serit()}`);

    await git("Depo");
    const r2 = await satirBul("U0 Ayakkabı");
    gozlem("U1-2 Depo › rezervasyon satırı", kisa(r2, 300));
    ok("U1-2 Depo: stok 50 · ayrılan 20 · serbest 30 · talep 20", /50 Çift 20 30 20/.test(r2));

    await git("Sipariş");
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümünü göster/.test((x.innerText || "").trim())); if (b) b.click(); });
    await s.waitForTimeout(1500);
    const r3 = await s.evaluate(() => [...document.querySelectorAll('[data-stk2-siparis-rozet]')].filter((x) => x.getBoundingClientRect().height > 0).map((x) => x.getAttribute("data-stk2-siparis-rozet") + ":" + x.innerText.trim()).join(" | "));
    gozlem("U1-3 Sipariş listesi rozeti", r3 || "rozet yok");
    ok("U1-3 Sipariş rozeti: ayrılan 20 · sevk 0 · eksik 0", /satis:ayrılan 20 · sevk 0 · eksik 0/.test(r3));

    // POST olan okuma işlevleri (rpc/*_oku) yazma değildir; yalnız tablo yazması ve okuma dışı ürün / varyant işlevleri sayılır.
    const urunYazmasi = (x) => x === "urunler" || x === "varyantlar" || (/^rpc\//.test(x) && /urun|varyant/.test(x) && !/_oku$/.test(x));
    ok("U1-5a gezilerde urunler / varyantlar yazma isteği yok", !istekler.slice(i0).some(urunYazmasi), `POST istekleri: ${istekler.slice(i0).join(",") || "yok"}`);
    const vm1 = await varyantMiktar();
    ok("U1-5b gezilerde eski varyantlar.miktar değişmedi", vm1 === vm0, `${vm0} → ${vm1}`);

    // U1-4: ekran dışında sunucuda GİR +5; Ürün Stok'ta Yenile → 55. Depo'ya geçiş yeniden okur → serbest 35.
    const g5 = await oturum(YON, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir5"), tur: "GIR", satirlar: [{ varyant_id: VM, depo_id: DEPO, girilen_miktar: 5 }] })]);
    ok("U1-4a sunucu GİR +5", g5.ok, g5.ok ? "" : `${g5.kod} ${kisa(g5.ileti, 120)}`);
    await git("Ürün Stok");
    await s.evaluate(() => { const b = [...document.querySelectorAll("[data-stk2-okuma-yenile]")].filter((x) => x.getBoundingClientRect().height > 0); if (b[0]) b[0].click(); });
    await s.waitForTimeout(2000);
    const r4 = await satirBul("U0 Ayakkabı");
    gozlem("U1-4 Yenile sonrası Ürün Stok", kisa(r4, 300));
    ok("U1-4b Yenile → 55", /\b55\b/.test(r4));
    await git("Depo");
    const r5 = await satirBul("U0 Ayakkabı");
    ok("U1-4c Depo'ya geçiş → 55 · 20 · 35", /55 Çift 20 35/.test(r5), kisa(r5, 200));

    // U1-6: Stok modülünün KENDİ kayıt işlevi (`onSave`), kendi `items`ıyla (görünüm kopyası) — ürün kartı "güncelle"nin yaptığı
    // ({ ...ürün, ...alanlar }) aynen. Ekran düğmesi değil: bileşenin prop'larına React ağacından erişilir (ölçüm yöntemi; uygulama
    // kodu değişmez). Beklenen: ad sunucuya yazılır, varyantlar.miktar eski değerinde kalır (görünüm 55 yazılmaz).
    await git("Ürün Stok");
    const kay = await s.evaluate(async () => {
      const el = document.querySelector("[data-stk2-okuma-serit]");
      if (!el) return "şerit yok";
      const k = Object.keys(el).find((x) => x.startsWith("__reactFiber$"));
      let f = k && el[k];
      while (f && !(f.memoizedProps && typeof f.memoizedProps.onSave === "function" && Array.isArray(f.memoizedProps.items))) f = f.return;
      if (!f) return "StokModule bulunamadı";
      const { items, onSave } = f.memoizedProps;
      const u = items.find((p) => p.id === "u-mamul");
      if (!u) return "ürün yok";
      const isaretli = (u.variants || []).filter((v) => v.stk2Gorunum).length;
      const r = await onSave(items.map((p) => (p.id === "u-mamul" ? { ...p, ad: "U0 Ayakkabı K" } : p)));
      return `görünüm miktarları ${u.variants.map((v) => v.miktar).join(",")} (işaretli ${isaretli}) · kayıt ${JSON.stringify(r && { ok: r.ok, hata: r.hata }).slice(0, 120)}`;
    });
    await s.waitForTimeout(3000);
    gozlem("U1-6 Stok modülü kaydı (görünüm kopyasıyla)", kay);
    const ad = await deger("select ad from urunler where id = 'u-mamul'");
    const vm2 = await varyantMiktar();
    ok("U1-6a ad sunucuya yazıldı (kayıt gerçekten gitti)", ad === "U0 Ayakkabı K", `ad=${ad}`);
    ok("U1-6b varyantlar.miktar eski değerinde (görünüm sayısı yazılmadı)", vm2 === vm0 || (vm0 === "satır yok" && !/=55\b/.test(vm2)), `${vm0} → ${vm2}`);
    ok("E-9 sayfa hatası yok", !e.hatalar.length, e.hatalar.join(" | "));
  } catch (x) { ok("beklenmeyen hata", false, kisa(x && x.stack, 400)); } finally {
    await e.tarayici.close().catch(() => {});
    if (e.k && e.k.kapat) await e.k.kapat().catch(() => {});
    await c.end().catch(() => {});
  }
  yaz(`SONUÇ: ${gecen} ✓ / ${kalan} ✗`);
  fs.writeFileSync(CIKTI, satirlar.join("\n").split(KOK).join("<kök>") + "\n");
  process.exit(kalan ? 1 : 0);
})();
