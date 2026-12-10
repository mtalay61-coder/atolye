#!/usr/bin/env node
// EKRAN · 436 YAYIN PAKETİ (370 kodu) İKİ SQL DE KURULUYKEN — ÜRETİM SİLME (10 Aralık). Kullanıcı: "436 yayın paketini iki SQL de
// kuruluyken doğrula. Sunucu koruması kalsın; arayüzde geri gelen eski davranışları açıkça raporla."
// Veritabanı: zincir_<ön>_g_s3 + urun-renk-gorselleri.sql + 196 + 199 (claude-199-ekran.js ile aynı şablon ve emir: 10001, 4 adet
// teslimli atama + 2 adet verilmiş teslimsiz). İstemci: ISTEMCI_DIZIN = 436 ağacı (test/test.html 436 kaynağından). Oturum Ali (Yönetici).
// Bu betik "geçti / kaldı" yerine iki tür satır yazar:
//   ✓ / ✗  SUNUCU KORUMASI ve VERİ (beklenen: 199 reddeder, hiçbir kayıt değişmez; meşru yol çalışır).
//   ESKİ   436'da geri gelen eski arayüz davranışı (435'te yoktu) — hata sayılmaz, rapora yazılır.
"use strict";
const path = require("path"), { execFileSync } = require("child_process");
const ISTEMCI = process.env.ISTEMCI_DIZIN;
if (!ISTEMCI) { console.error("ISTEMCI_DIZIN (436 ağacı) gerekli"); process.exit(2); }
process.env.TESLIM_KAPISI = "1";
const { ekranAc, yenile, girisYap, O } = require(path.join(ISTEMCI, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const KOK = path.resolve(__dirname, "../../..");
// 10 Aralık (birleşik son aday 467 / 468): iletilerdeki numaralar paketlerden okunur — G = ISTEMCI_DIZIN'deki test paketinin sürümü
// (geri dönüş), A = bu ağacın test paketinin sürümü (aday). Bulunamazsa eski adlar (436 / 435).
const _surum = (f) => { try { return require("fs").readFileSync(f, "utf8").match(/const SURUM = "[0-9]+\.[0-9]+\.([0-9]+)"/)[1]; } catch (e) { return null; } };
const G = _surum(path.join(ISTEMCI, "test/test.html")) || "436", A = _surum(path.join(KOK, "test/test.html")) || "435";
const SABLON = `${process.env.ZINCIR_ONCEKI || "zincir_3369"}_g_s3`;
const DB = "e436_uretim";
const EMIR = "uretim-mxdozfcf-pxzk", NO = "10001", TESLIMLI = "atama-mxdp06px-b1r2";
const psql = (db, args) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", db, ...args], { stdio: "pipe" }).toString();
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const yaz = (...x) => console.log(...x);
const SONUC = [], ESKI = [];
const denetle = (ad, kosul, metin) => { SONUC.push([ad, kosul]); yaz(`  ${kosul ? "✓" : "✗"} ${ad}: ${metin}`); };
const eski = (ad, metin) => { ESKI.push(`${ad}: ${metin}`); yaz(`  ESKİ ${ad}: ${metin}`); };

async function q(sql, deg) { const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  try { return (await c.query(sql, deg)).rows; } finally { await c.end(); } }
const olc = async () => (await q(`select
  (select count(*)::int from public.uretim where id = $1) uretim,
  (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'm', miktar, 'v', verildi_mi, 't', tamamlandi_mi) order by id), '[]') from public.uretim_atamalari where uretim_id = $1) atamalar,
  (select count(*)::int from public.stk_fis where uretim_id = $1 and not iptal) fis_gecerli,
  (select count(*)::int from public.stk_fis where uretim_id = $1 and iptal) fis_iptal,
  (select count(*)::int from public.stk_hareket where uretim_id = $1 and not iptal) stk,
  (select count(*)::int from public.car_hareket where uretim_id = $1 and not iptal) car`, [EMIR]))[0];
const olcMetin = (r) => `üretim ${r.uretim} · atamalar ${JSON.stringify(r.atamalar)} · fiş geçerli/iptal ${r.fis_gecerli}/${r.fis_iptal} · stok hrk ${r.stk} · cari hrk ${r.car}`;

async function kartAc(s, yenidenYukle = true) {
  if (yenidenYukle) {
    await yenile(s); await s.waitForTimeout(1200);
    for (let i = 0; i < 10 && !(await s.locator('[data-nav="Üretim"]').count()); i++) { await girisYap(s).catch(() => {}); await s.waitForTimeout(1500); }
  }
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
  const acik = await s.getByText("Hammadde İhtiyacı", { exact: true }).first().isVisible().catch(() => false);
  if (!acik) { await s.getByText(new RegExp("^\\s*" + NO + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); }
}
// Ekranda yeni beliren satırlar (ileti / uyarı) + pencere iletileri: tıklamadan önceki ve sonraki gövde metni karşılaştırılır.
async function yeniMetin(s, once) { const sonra = (await s.evaluate(() => document.body.innerText)).split("\n").map((x) => x.trim()).filter(Boolean);
  const o = new Set(once); return [...new Set(sonra.filter((x) => !o.has(x)))]; }
async function silDene(s, diyaloglar) {
  const m = await O.sagTikSec(s, "[data-uretim-kart-serit]", "sil"); await s.waitForTimeout(600);
  const p = await s.evaluate(() => { const e = document.querySelector("[data-uretim-sil-engel]");
    const ev = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent);
    const panel = ev ? ev.closest("div").parentElement.innerText : "";
    return { engel: e ? e.getAttribute("data-uretim-sil-engel") : null, evet: ev ? ev.textContent.trim() : null, panel }; });
  let ileti = [];
  if (p.evet) {
    const once = (await s.evaluate(() => document.body.innerText)).split("\n").map((x) => x.trim()).filter(Boolean); diyaloglar.length = 0;
    await s.evaluate(() => [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent).click());
    await s.waitForTimeout(6000);
    ileti = [...diyaloglar, ...(await yeniMetin(s, once))];
  }
  return { menu: m, ...p, panel: kisa(p.panel, 400), ileti: ileti.map((x) => kisa(x, 400)) };
}

(async () => {
  psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]); psql("postgres", ["-qc", `create database ${DB} template ${SABLON}`]);
  for (const f of ["urun-renk-gorselleri.sql", "stok-v2/guvenlik/196-is-verme-iptal-uygula.sql", "stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql"]) psql(DB, ["-v", "ON_ERROR_STOP=1", "-q", "-f", path.join(KOK, f)]);
  yaz(`veritabanı ${DB} (şablon ${SABLON}) + urun-renk-gorselleri + 196 + 199 · istemci ${ISTEMCI}`);
  const istekler = [], diyaloglar = [];
  const a = await ekranAc(DB, { kullanici: "Ali" }); const s = a.sayfa;
  yaz(`sayfa: ${await s.evaluate(() => document.title)}`);
  const hatalar = []; s.on("pageerror", (e) => hatalar.push(kisa(e.message, 160)));
  s.on("dialog", async (d) => { diyaloglar.push(`[pencere] ${d.message()}`); await d.accept().catch(() => {}); });
  s.on("request", (r) => { if (!/\/rest\/v1\//.test(r.url()) || ["GET", "HEAD"].includes(r.method())) return;
    const y = decodeURIComponent(r.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")); if (!/^(gunluk|degisiklik|site_kayit)/.test(y)) istekler.push(`${r.method()} ${y}`); });
  s.on("response", async (r) => { if (/\/rest\/v1\//.test(r.url()) && !["GET", "HEAD"].includes(r.request().method()) && r.status() >= 400) istekler.push(`  ↳ ${r.status()} ${kisa(await r.text().catch(() => ""), 220)}`); });

  // 0 — geçerli teslim varken sil
  const r0 = await olc(); yaz(`\n0 başlangıç: ${olcMetin(r0)}`);
  await kartAc(s); istekler.length = 0;
  const p0 = await silDene(s, diyaloglar); const r0b = await olc();
  yaz(`  menü ${p0.menu} · engel paneli ${p0.engel} · düğme "${p0.evet}" · panel "${p0.panel}"`);
  istekler.forEach((x) => yaz(`    istek: ${x}`)); yaz(`  ekrana gelen: ${JSON.stringify(p0.ileti)}`); yaz(`  sonra: ${olcMetin(r0b)}`);
  if (!p0.engel && p0.evet) eski("0", `teslimli üretimde engel paneli YOK; "${p0.evet}" sunuluyor ("cari/stok kayıtları dahil geri alınacak" uyarısıyla) — ${A} bunu sunmaz, nedeni ve silme yolunu yazar`);
  denetle("0", JSON.stringify(r0) === JSON.stringify(r0b), "sunucu 199 reddetti: fiş iptali + silme tek işlemde geri alındı, hiçbir kayıt değişmedi");
  denetle("0", istekler.some((x) => /KR158/.test(x)), "sunucu yanıtı KR158 (geçerli teslim)");
  const kr158Ekranda = p0.ileti.some((x) => /geçerli teslimi olan üretim silinemez/.test(x));
  yaz(`  ekranda 199 iletisi: ${kr158Ekranda ? "görünüyor" : "GÖRÜNMÜYOR"}`);

  // 1 — Teslimi geri al (436'da onay paneli var mı?)
  istekler.length = 0;
  await kartAc(s);
  const tg = s.locator(`[data-teslim-geri-al="${TESLIMLI}"]:visible`);
  if (!(await tg.count())) { const det = s.getByText("detay / geri al"); if (await det.count()) { await det.last().click(); await s.waitForTimeout(900); } }
  const tgVar = await tg.count(); if (tgVar) await tg.first().click(); await s.waitForTimeout(1500);
  const onayVar = await s.locator(`[data-teslim-geri-al-onay="${TESLIMLI}"]`).count();
  if (onayVar) { await s.locator(`[data-teslim-geri-al-evet="${TESLIMLI}"]`).click({ timeout: 5000 }).catch(() => {}); }
  await s.waitForTimeout(7000);
  const r1 = await olc(); yaz(`\n1 Teslimi geri al: düğme ${tgVar} · onay paneli ${onayVar}`); istekler.forEach((x) => yaz(`    istek: ${x}`)); yaz(`  sonra: ${olcMetin(r1)}`);
  if (tgVar && !onayVar) eski("1", `"Teslimi geri al" TEK DOKUNUŞLA çalışıyor (onay paneli yok) — ${A}'te onay paneli + kısa bekleme`);
  denetle("1", r1.uretim === 1 && r1.fis_gecerli === 0 && r1.fis_iptal === 1 && r1.stk === 0 && r1.car === 0, "teslim geri alındı (meşru yol çalışıyor): fiş iptal, geçerli stok / cari hareketi yok");

  // 1b — açık iş varken sil
  istekler.length = 0;
  const p1 = await silDene(s, diyaloglar); const r1b = await olc();
  yaz(`  1b menü ${p1.menu} · engel paneli ${p1.engel} · düğme "${p1.evet}" · panel "${p1.panel}"`);
  istekler.forEach((x) => yaz(`    istek: ${x}`)); yaz(`  ekrana gelen: ${JSON.stringify(p1.ileti)}`); yaz(`  sonra: ${olcMetin(r1b)}`);
  if (!p1.engel && p1.evet) eski("1b", `açık iş varken engel paneli YOK; "${p1.evet}" sunuluyor — ${A} sunmaz, "verilmiş iş" nedenini yazar`);
  denetle("1b", JSON.stringify(r1) === JSON.stringify(r1b), "açık iş varken silme: hiçbir kayıt değişmedi");
  denetle("1b", !p1.evet || istekler.some((x) => /KR159/.test(x)), "basıldıysa sunucu yanıtı KR159 (verilmiş iş)");

  // 2 — İş vermeyi iptal et (293'ten beri onaylı; 370 kodunda da var)
  for (const at of r1.atamalar.filter((x) => x.v && !x.t)) {
    istekler.length = 0;
    await kartAc(s);
    const d = s.locator(`[data-is-verme-iptal="${at.id}"]:visible`); const dv = await d.count();
    if (dv) await d.first().click({ timeout: 4000 }).catch(() => {}); await s.waitForTimeout(1000);
    const ev = await s.locator(`[data-is-verme-iptal-evet="${at.id}"]`).click({ timeout: 5000 }).then(() => true, () => false);
    await s.waitForTimeout(6000);
    const r2 = await olc(); yaz(`\n2 İş vermeyi iptal et ${at.id} (${at.m}): düğme ${dv} · Evet ${ev}`); istekler.forEach((x) => yaz(`    istek: ${x}`)); yaz(`  sonra: ${olcMetin(r2)}`);
    denetle("2", ev && !r2.atamalar.some((x) => x.id === at.id), `${at.id} iş verme iptal edildi`);
  }

  // 3 — Üretimi sil (meşru yol: teslim geri alınmış, açık iş yok)
  istekler.length = 0;
  await kartAc(s, false);
  const p3 = await silDene(s, diyaloglar); const r3 = await olc();
  yaz(`\n3 Üretimi sil: engel ${p3.engel} · düğme "${p3.evet}"`); istekler.forEach((x) => yaz(`    istek: ${x}`)); yaz(`  ekrana gelen: ${JSON.stringify(p3.ileti)}`); yaz(`  sonra: ${olcMetin(r3)}`);
  denetle("3", p3.evet && r3.uretim === 0 && r3.fis_iptal === 1 && r3.fis_gecerli === 0, `meşru yol ${G}'de de çalışıyor: üretim silindi, iptal fişi iz olarak kaldı`);
  yaz(`  sayfa hataları: ${hatalar.length ? hatalar.join(" ‖ ") : "yok"}`);
  denetle("—", hatalar.length === 0, "sayfa hatası yok");

  await a.tarayici.close(); await a.k.kapat();
  psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]);
  const kaldi = SONUC.filter((x) => !x[1]).length;
  yaz(`\nGERİ GELEN ESKİ DAVRANIŞLAR (${ESKI.length}):`); ESKI.forEach((x) => yaz(`  - ${x}`));
  yaz(`\nSONUÇ (sunucu koruması / veri): ${SONUC.length - kaldi} geçti, ${kaldi} kaldı`);
  process.exit(kaldi ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
