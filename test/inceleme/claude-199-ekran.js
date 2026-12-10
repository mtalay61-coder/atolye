#!/usr/bin/env node
// EKRAN · 199 ÜRETİM SİLME — GERÇEK EKRAN AKIŞI, GERÇEK POSTGRESQL (9 Aralık; kullanıcı kararı: "geçerli teslim varsa üretim silinmesin;
// teslimler önceden geri alınmış ve açık işler iptal edilmişse silinebilsin").
// Şablon zincir_<ön>_g_s3: emir 10001 (6 adet), ZC Usta'ya iki atama — 4 adet TESLİM ALINMIŞ (fiş ÜRT-261207001: tüketim + mamul girişi +
// işçilik) ve 2 adet verilmiş, teslimsiz. Kopyaya 196 (is_verme_iptal) ve 199 (silme koruması, işaretli sürüm) kurulur. Oturum: Ali (Yönetici).
// Adımlar — her adımdan sonra SUNUCU ölçülür (üretim, atamalar, fiş geçerli/iptal, geçerli stok / cari hareketi) ve ekran okunur:
//   0  Üretimi sil (geçerli teslim var)  → ekran panelde nedeni yazar ("Evet, Sil" yok); sunucuya doğrudan REST DELETE (Yönetici JWT'si,
//      ekranı atlatan yol) → KR158; hiçbir şey değişmez.
//   1  "Teslimi geri al" (4 adetlik atama; onay paneli → Evet) → fiş iptal, stok / cari hareketi geçersiz; atamalar açık iş olarak kalır.
//   1b Üretimi sil → ekran "verilmiş iş" nedenini yazar; doğrudan REST DELETE → KR159.
//   2  Her açık atamada "İş vermeyi iptal et" (onay paneli → Evet) → atama kalmaz.
//   3  Üretimi sil (sayfa YENİLENMEDEN, kullanıcının sırasıyla) → "Evet, Sil" görünür, basılır → sunucuda üretim yok; iptal fiş iz olarak kalır.
// Kullanım (test paketi önce: cd test && node derle.js && node paket-test.js):
//   NODE_PATH=… PW_CHROMIUM=/opt/pw-browsers/chromium KOPRU_PG=<pg modülü> node test/inceleme/claude-199-ekran.js
"use strict";
const path = require("path"), { execFileSync } = require("child_process");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "../..");
process.env.ISTEMCI_DIZIN = ISTEMCI; process.env.TESLIM_KAPISI = "1";
const { ekranAc, yenile, girisYap, O } = require(path.join(ISTEMCI, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const KOK = path.resolve(__dirname, "../..");
const SABLON = `${process.env.ZINCIR_ONCEKI || "zincir_3369"}_g_s3`;
const DB = "e199_ekran";
const EMIR = "uretim-mxdozfcf-pxzk", NO = "10001", FIS = "ÜRT-261207001", TESLIMLI = "atama-mxdp06px-b1r2";
const psql = (db, args) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", db, ...args], { stdio: "pipe" }).toString();
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const yaz = (...x) => console.log(...x);
const SONUC = [];
// EKRAN METİNLERİ (10 Aralık, kullanıcı: onay metni aynen bu olsun; eski "bundan sonra da silinemez" / "yalnız hiç iş verilmemiş
// üretim silinir" metinleri kararla çelişiyordu, kaldırıldı).
const ONAY_METNI = "Teslim geri alınır. Üretimi silmek için kalan tüm teslimlerin geri alınması ve açık işlerin iptal edilmesi gerekir.";
const ENGEL_YOLU = "Silmek için önce kalan tüm teslimleri \"Teslimi geri al\" ile geri alın, sonra açık işleri \"İş vermeyi iptal et\" ile kaldırın.";
const ESKI_METIN = /bundan sonra da silinemez|yalnız hiç iş verilmemiş üretim silinir|fiş geçmişi olan üretim silinemez|Yapılmış üretim kaydı geri alınamaz/;
const denetle = (ad, kosul, metin) => { SONUC.push([ad, kosul]); yaz(`  ${kosul ? "✓" : "✗"} ${ad}: ${metin}`); };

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
// Ekranı atlatan yol: Yönetici JWT'siyle doğrudan DELETE (eski istemci / elle istek). Ret → geri alınır; başarı da geri alınır (yalnız ölçüm).
async function restSilDene() {
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ email: "ali@atolye.local", role: "authenticated" }), JSON.stringify({ "x-atolye-surum": "9.999.999" })]);
  let s; try { const r = await c.query("delete from public.uretim where id = $1", [EMIR]); s = { ok: true, n: r.rowCount }; }
  catch (e) { s = { ok: false, kod: e.code, ileti: kisa(e.message, 200) }; }
  await c.query("rollback"); await c.end(); return s;
}

async function kartAc(s, yenidenYukle = true) {
  if (yenidenYukle) {
    await yenile(s); await s.waitForTimeout(1200);
    for (let i = 0; i < 10 && !(await s.locator('[data-nav="Üretim"]').count()); i++) { await girisYap(s).catch(() => {}); await s.waitForTimeout(1500); }
  }
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
  // Kart açık mı: açık kartta "Hammadde İhtiyacı" sekmesi görünür (şerit kapalı kartta da vardır, ölçüt olamaz). Kapalıysa tıklanır.
  const acik = await s.getByText("Hammadde İhtiyacı", { exact: true }).first().isVisible().catch(() => false);
  if (!acik) { await s.getByText(new RegExp("^\\s*" + NO + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); }
}
// Kartın sağ tık menüsünden "sil" → panel: engel türü + metin, ya da "Evet, Sil" düğmesi. `bas`: Evet, Sil'e basılır.
async function silDene(s, bas) {
  const m = await O.sagTikSec(s, "[data-uretim-kart-serit]", "sil"); await s.waitForTimeout(600);
  const p = await s.evaluate(() => { const e = document.querySelector("[data-uretim-sil-engel]");
    const ev = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent);
    return { engel: e ? e.getAttribute("data-uretim-sil-engel") : null, metin: e ? e.innerText : "", evet: !!ev }; });
  const tam = p.metin;
  if (p.engel) await s.locator("[data-uretim-sil-engel-kapat]").click().catch(() => {});
  if (bas && p.evet) { await s.evaluate(() => [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent).click()); await s.waitForTimeout(6000); }
  return { menu: m, ...p, tam, metin: kisa(p.metin, 400) };
}

(async () => {
  psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]); psql("postgres", ["-qc", `create database ${DB} template ${SABLON}`]);
  // EK_SQL (":" ile ayrılmış, depo köküne göre; 10 Aralık, birleşik aday 435): ör. urun-renk-gorselleri.sql de kuruluyken aynı akış.
  for (const f of (process.env.EK_SQL || "").split(":").filter(Boolean)) { psql(DB, ["-v", "ON_ERROR_STOP=1", "-q", "-f", path.join(KOK, f)]); yaz(`ek SQL: ${f}`); }
  for (const f of ["196-is-verme-iptal-uygula.sql", "199-uretim-silme-koruma-uygula.sql"]) psql(DB, ["-v", "ON_ERROR_STOP=1", "-q", "-f", path.join(KOK, "stok-v2/guvenlik", f)]);
  yaz(`veritabanı ${DB} (şablon ${SABLON}) + 196 + 199 · 199 sha256 ${execFileSync("sha256sum", [path.join(KOK, "stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql")]).toString().slice(0, 16)}…`);
  const istekler = [];
  const a = await ekranAc(DB, { kullanici: "Ali" }); const s = a.sayfa;
  const hatalar = []; s.on("pageerror", (e) => hatalar.push(kisa(e.message, 160)));
  s.on("request", (r) => { if (!/\/rest\/v1\//.test(r.url()) || ["GET", "HEAD"].includes(r.method())) return;
    const y = decodeURIComponent(r.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")); if (!/^(gunluk|degisiklik|site_kayit)/.test(y)) istekler.push(`${r.method()} ${y}`); });
  s.on("response", async (r) => { if (/rpc\/(uretim_plan_geri_al|uretim_sil|is_verme_iptal|fis_iptal)/.test(r.url()) && r.status() >= 400) istekler.push(`  ↳ ${r.status()} ${kisa(await r.text().catch(() => ""), 200)}`); });

  // 0 — geçerli teslim var
  let r0 = await olc(); yaz(`\n0 başlangıç: ${olcMetin(r0)}`);
  await kartAc(s);
  const p0 = await silDene(s, true); const rest0 = await restSilDene(); const r0b = await olc();
  yaz(`  ekran sil: menü ${p0.menu} · engel ${p0.engel} · "Evet, Sil" ${p0.evet} · "${p0.metin}"`);
  yaz(`  doğrudan REST DELETE: ${rest0.ok ? `TAMAM ${rest0.n} satır (geri alındı)` : `RET ${rest0.kod}: ${rest0.ileti}`}`);
  yaz(`  sonra: ${olcMetin(r0b)}`);
  denetle("0", p0.engel === "teslim" && !p0.evet, "geçerli teslim → ekran silmeyi sunmuyor, nedeni yazıyor");
  denetle("0", p0.tam.includes("geçerli teslimi olan üretim silinemez") && p0.tam.includes(ENGEL_YOLU) && !ESKI_METIN.test(p0.tam),
    "engel paneli silme yolunu yazıyor (Teslimi geri al → İş vermeyi iptal et); eski çelişen metin yok");
  denetle("0", !rest0.ok && rest0.kod === "KR158" && JSON.stringify(r0) === JSON.stringify(r0b), "ekranı atlatan REST DELETE → KR158, hiçbir kayıt değişmedi");

  // 1 — Teslimi geri al
  istekler.length = 0;
  await kartAc(s);
  const tg = s.locator(`[data-teslim-geri-al="${TESLIMLI}"]:visible`);
  if (!(await tg.count())) { const det = s.getByText("detay / geri al"); if (await det.count()) { await det.last().click(); await s.waitForTimeout(900); } }
  const tgVar = await tg.count(); if (tgVar) await tg.first().click(); await s.waitForTimeout(1000);
  const onay1Tam = await s.locator(`[data-teslim-geri-al-onay="${TESLIMLI}"]`).innerText().catch(() => "");
  const onay1 = kisa(onay1Tam, 400);
  const ev1 = await s.locator(`[data-teslim-geri-al-evet="${TESLIMLI}"]`).click({ timeout: 5000 }).then(() => true, () => false);
  await s.waitForTimeout(7000);
  const r1 = await olc(); yaz(`\n1 Teslimi geri al: düğme ${tgVar} · onay "${onay1}" · Evet ${ev1}`); istekler.forEach((x) => yaz(`    istek: ${x}`)); yaz(`  sonra: ${olcMetin(r1)}`);
  denetle("1", onay1Tam.split("\n").map((x) => x.trim()).includes(ONAY_METNI) && !ESKI_METIN.test(onay1Tam), `onay paneli metni aynen: "${ONAY_METNI}"`);
  denetle("1", ev1 && r1.uretim === 1 && r1.fis_gecerli === 0 && r1.fis_iptal === 1 && r1.stk === 0 && r1.car === 0, "teslim geri alındı: fiş iptal, geçerli stok / cari hareketi yok, üretim yerinde");

  // 1b — açık iş varken sil
  const p1 = await silDene(s, true); const rest1 = await restSilDene(); const r1b = await olc();
  yaz(`  1b ekran sil: engel ${p1.engel} · "Evet, Sil" ${p1.evet} · "${p1.metin}"`);
  yaz(`  1b doğrudan REST DELETE: ${rest1.ok ? `TAMAM ${rest1.n} satır (geri alındı)` : `RET ${rest1.kod}: ${rest1.ileti}`}`);
  denetle("1b", p1.engel === "isVerildi" && !p1.evet && JSON.stringify(r1) === JSON.stringify(r1b), "açık iş varken ekran silmeyi sunmuyor (verilmiş iş)");
  denetle("1b", !rest1.ok && rest1.kod === "KR159", "açık iş varken REST DELETE → KR159 (önceden iptal edilmiş fiş KR158 vermiyor)");

  // 2 — her açık atamada İş vermeyi iptal et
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
  const r2 = await olc();
  denetle("2", r2.atamalar.length === 0 && r2.uretim === 1, "açık iş kalmadı, üretim yerinde");

  // 3 — Üretimi sil, sayfa yenilenmeden (kullanıcının sırası)
  istekler.length = 0;
  await kartAc(s, false);
  const p3 = await silDene(s, true); const r3 = await olc();
  yaz(`\n3 Üretimi sil (yenilemeden): engel ${p3.engel} · "Evet, Sil" ${p3.evet}`); istekler.forEach((x) => yaz(`    istek: ${x}`)); yaz(`  sonra: ${olcMetin(r3)}`);
  denetle("3", !p3.engel && p3.evet && r3.uretim === 0 && r3.fis_iptal === 1 && r3.fis_gecerli === 0, "üretim silindi; iptal edilmiş teslim fişi iz olarak kaldı");
  const iz = await q("select id, iptal from public.stk_fis where id = $1", [FIS]); const silinen = await q("select count(*)::int n from public.uretim_silinen where id = $1", [EMIR]).catch(() => [{ n: "tablo yok" }]);
  yaz(`  fiş ${FIS}: ${JSON.stringify(iz)} · uretim_silinen izi: ${silinen[0].n}`);
  // Yeniden yüklenince de geri gelmiyor (yerel kopya sunucuyla aynı)
  await kartAc(s); const gorunur = await s.getByText(new RegExp("^\\s*" + NO + "(\\s|$)")).count();
  yaz(`  yenilemeden sonra listede ${NO}: ${gorunur}`);
  denetle("3", gorunur === 0, "yeniden yüklemede üretim geri gelmedi");
  yaz(`  sayfa hataları: ${hatalar.length ? hatalar.join(" ‖ ") : "yok"}`);
  denetle("—", hatalar.length === 0, "sayfa hatası yok");

  await a.tarayici.close(); await a.k.kapat();
  psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]);
  const kaldi = SONUC.filter((x) => !x[1]).length;
  yaz(`\nSONUÇ: ${SONUC.length - kaldi} geçti, ${kaldi} kaldı`);
  process.exit(kaldi ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
