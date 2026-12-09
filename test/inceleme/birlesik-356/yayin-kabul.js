// 357 GERİ DÖNÜŞ (= 329 kodu) — YAYIN PAKETİNİN KENDİSİYLE KABUL (9 Aralık; 318 betiğinin aynısı, yalnız bu başlık değişti). YAYIN_HTML (+ YAYIN_SHA) yayin-ekran.js ile açılır (esm.sh'tan
// React 18.3.1; /rest /auth yerel PG'ye). DB: zincir_3369_g_s4 kopyası (S4: iki teslimli atama) + 196 + KAPI. Adımlar: teslimi geri al
// (KISMI) → iş vermeyi iptal et (KISMI). Her yazma isteğinin x-atolye-surum başlığı, toast'lar, sunucu durumu yazılır.
const path = require("path"); const { execFileSync } = require("child_process");
const T = process.env.ISTEMCI_DIZIN;
const Y = require(path.join(T, "test/inceleme/yayin-ekran.js"));
const O = require(path.join(T, "test/ortak.js"));
const KISMI = "atama-mxdp0rdz-n60z";
const DB = process.env.DB, KAPI = process.env.KAPI;
const psql = (a) => execFileSync("psql", ["-X", "-U", "postgres", "-h", "localhost", ...a], { stdio: "pipe" }).toString().trim();
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const durum = () => psql(["-d", DB, "-Atc", `select (select string_agg(id||':m'||miktar||':v'||verildi_mi||':t'||tamamlandi_mi, ' ' order by id) from uretim_atamalari)
  || ' | adım ' || (select string_agg((e->>'verildiMi')||'/'||(e->>'tamamlandiMi'), ',') from uretim u, jsonb_array_elements(u.proses_ilerleme) e)
  || ' | aşama ' || (select asama from uretim limit 1) || ' | ÜRT ' || (select count(*) filter (where not coalesce(iptal,false)) || ' geçerli/' || count(*) filter (where iptal) || ' iptal' from stk_fis where tur='Üretim')
  || ' | stok Σ ' || (select coalesce(sum(miktar),0) from stk_hareket where not iptal) || ' | işçilik Σ ' || (select coalesce(sum(tutar),0) from car_hareket where not iptal and cari_id='zc-usta')`]);
(async () => {
  psql(["-d", "postgres", "-qc", `drop database if exists ${DB}`]); psql(["-d", "postgres", "-qc", `create database ${DB} template zincir_3369_g_s4`]);
  psql(["-d", DB, "-v", "ON_ERROR_STOP=1", "-q", "-f", path.join(T, "stok-v2/guvenlik/196-is-verme-iptal-uygula.sql")]);
  psql(["-d", DB, "-v", "ON_ERROR_STOP=1", "-qc", `update public.stk_ayar set min_istemci_surum = '${KAPI}' where id = 'tekil'`]);
  console.log(`yayın paketi ${path.basename(process.env.YAYIN_HTML)} · sha ${process.env.YAYIN_SHA} · 196 kurulu · kapı ${psql(["-d", DB, "-Atc", "select min_istemci_surum from stk_ayar"])}`);
  console.log(`  başlangıç: ${durum()}`);
  const c = await Y.ekranAc(DB); const s = c.sayfa;
  const yazmalar = [];
  s.on("request", (r) => { const u = r.url(); if (!/\/rest\/v1\//.test(u) || r.method() === "GET" || r.method() === "HEAD") return;
    const yol = decodeURIComponent(u.replace(/^.*\/rest\/v1\//, "")).replace(/\?.*$/, ""); if (/^(gunluk|degisiklik|site_kayit)/.test(yol)) return;
    yazmalar.push(`${r.method()} ${yol} · x-atolye-surum=${r.headers()["x-atolye-surum"] || "-"}`); });
  const toast = () => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" ‖ ")).catch(() => "");
  const gorulen = new Set(); const izle = setInterval(async () => { const t = await toast(); if (t) gorulen.add(t); }, 300);
  const surumYazisi = await s.evaluate(() => (document.body.innerText.match(/1\.744\.\d+/g) || []).filter((v, i, a) => a.indexOf(v) === i));
  console.log(`  ekranda görülen sürüm metinleri: ${JSON.stringify(surumYazisi)} · sayfa hatası: ${JSON.stringify(c.hatalar)}`);
  const kartAc = async () => { await O.modulAc(s, "Sipariş"); await s.waitForTimeout(600); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(/^\s*10001(\s|$)/).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  // 1 teslimi geri al
  await kartAc();
  const t = s.locator(`[data-teslim-geri-al="${KISMI}"]:visible`);
  if (!(await t.count())) { const det = s.getByText("detay / geri al"); if (await det.count()) { await det.last().click(); await s.waitForTimeout(900); } }
  const tVar = await t.count(); if (tVar) await t.first().click(); await s.waitForTimeout(7000);
  console.log(`  1 teslimi geri al: düğme ${tVar ? "var, basıldı" : "YOK"}`);
  console.log(`    ileti: ${kisa([...gorulen].join(" ‖ "), 400)}`); gorulen.clear();
  yazmalar.splice(0).forEach((x) => console.log(`    yazma: ${x}`));
  console.log(`    sunucu: ${durum()}`);
  // 2 iş vermeyi iptal et
  await kartAc();
  const d = s.locator(`[data-is-verme-iptal="${KISMI}"]:visible`); const dVar = await d.count();
  if (dVar) { await d.first().click(); await s.waitForTimeout(900); }
  const onay = await s.locator(`[data-is-verme-iptal-onay="${KISMI}"]`).count();
  const evet = onay ? await s.locator(`[data-is-verme-iptal-evet="${KISMI}"]`).click({ timeout: 4000 }).then(() => "Evet basıldı", (e) => "Evet basılamadı " + kisa(e.message, 100)) : "-";
  await s.waitForTimeout(6000);
  console.log(`  2 iş vermeyi iptal et: düğme ${dVar ? "var" : "YOK"} · onay paneli ${onay ? "açıldı" : "YOK"} · ${evet}`);
  console.log(`    ileti: ${kisa([...gorulen].join(" ‖ "), 400)}`); gorulen.clear();
  yazmalar.splice(0).forEach((x) => console.log(`    yazma: ${x}`));
  console.log(`    sunucu: ${durum()}`);
  console.log(`    günlük: ${psql(["-d", DB, "-Atc", "select coalesce(string_agg(eylem || ' · ' || left(coalesce(ayrinti::text,''), 120), ' ‖ ' order by zaman), '-') from (select * from public.gunluk order by zaman desc limit 3) g"]).slice(0, 300)}`);
  console.log(`  sayfa hataları: ${JSON.stringify(c.hatalar)} · canlı/deneme projesine istek: ${JSON.stringify(Y.disIstekler)}`);
  clearInterval(izle); await c.tarayici.close(); await c.k.kapat();
})().catch((e) => { console.log("HATA " + e.message); process.exit(1); });
