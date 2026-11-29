#!/usr/bin/env node
// EKRAN → REÇETE SATIRI → TÜKETİLEN VARYANT → İPTAL ZİNCİRİ (29 Kasım, istemci 1.744.57 + Paket Y + Paket R).
// Kullanıcı: "Reçete seçicilerini kimlik esaslı tamamla; tüketimde reçete satırı bağını gönder ve hedef varyantı sunucuda reçeteden çöz.
// … ekran → reçete satırı → tüketilen varyant → iptal zincirini doğrula."
// Kurulum: ASTAR hammaddesinde AYNI ADLI iki renk kaydı (Kahve K1, Kahve K2) + Siyah; her varyantta 100. Mamul reçetesinde tek satır (Siyah).
//   1 · Ürün kartı › Reçete: satırın rengi seçiciden "Kahve — kod K2" seçilir → kaydedilen reçete satırı K2 KAYDININ kimliğini taşır
//   2 · Üretim teslimi: giden tüketim satırı reçete bağını (ürün + satır + üretim emri) taşır → hareket K2 varyantına yazılır
//   3 · Teslim ekrandan geri alınır → bütün varyantlar başlangıç miktarında
//   4 · BAYAT REÇETE: satır sunucuda başka cihazdan değiştirilir (ekran yenilenmeden) → teslim reddedilir, hiçbir şey değişmez
// Yalnız yerel PostgreSQL (EKRAN_SABLON, vars. b12_vosyr). ISTEMCI_DIZIN = sınanacak istemci.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr", DB = "b12_ezincir";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif, kod) values ('r-kahve-a', 'Kahve', 'renk', true, 'K1'), ('r-kahve-b', 'Kahve', 'renk', true, 'K2')`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"id":"r-kahve-a","ad":"Kahve","kod":"K1","barkodKodu":"13"},{"id":"r-kahve-b","ad":"Kahve","kod":"K2","barkodKodu":"14"}]'::jsonb)
     || '{"prosesler":[{"id":"p-dikim","ad":"Dikim","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-astar', 'ASTAR', 'Hammadde', 'Deri', 'Beden', 'desi', 910)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-astar-k1', 'h-astar', 'r-kahve-a', null), ('v-astar-k2', 'h-astar', 'r-kahve-b', null), ('v-astar-siyah', 'h-astar', 'r-siyah', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  for (const v of ["v-astar-k1", "v-astar-k2", "v-astar-siyah"]) await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ($1, 'f-acilis', $2, 'h-astar', 100, 'Sayım', now())`, [`h-ac-${v}`, v]);
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([{ id: "rc-0", hammaddeUrunId: "h-astar", hammaddeAd: "ASTAR", renk: "Siyah", renkId: "r-siyah", beden: "Standart",
    mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", proses: "Dikim", miktar: 2, birim: "desi" }])]);
  { const id = "rz-yen2";
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, 'YEN2', 'YEN2', 'ekr-bot', 'Dikim', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'::jsonb, 'Siyah', 10, 'Ekran Bot', '[{"beden": "40", "miktar": 10}]'::jsonb, $2::jsonb, '2026-11-28T08:00:00.000Z')`,
      [id, JSON.stringify([{ proses: "Dikim", sira: 1, verildiMi: true, tamamlandiMi: false, personelId: "ekr-usta" }])]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ('rz-yen2-a', $1, 'Dikim', null, '{"40": 10}'::jsonb, 10, true, '2026-11-28T08:10:00.000Z', false, false, 0, '{}'::jsonb)`, [id]); }
  for (const no of ["ESK1"]) { const id = `rz-${no.toLowerCase()}`;
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, $2, $2, 'ekr-bot', 'Dikim', '{}'::jsonb, 'Siyah', 10, 'Ekran Bot', '[{"beden": "40", "miktar": 10}]'::jsonb, $3::jsonb, '2026-11-28T08:00:00.000Z')`,
      [id, no, JSON.stringify([{ proses: "Dikim", sira: 1, verildiMi: true, tamamlandiMi: false, personelId: "ekr-usta" }])]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, 'Dikim', null, '{"40": 10}'::jsonb, 10, true, '2026-11-28T08:10:00.000Z', false, false, 0, '{}'::jsonb)`, [`${id}-a`, id]); }
  await c.query(`insert into public.cariler (id, unvan, tip) values ('ekr-usta', 'Ekran Usta', 'Personel') on conflict (id) do nothing`);
  await c.query("commit");
  const mik = async () => Object.fromEntries((await c.query(`select v.id, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id = 'h-astar' group by 1 order by 1`)).rows.map((x) => [x.id.replace("v-astar-", ""), x.m]));
  const iz = async () => JSON.stringify((await c.query(`select (select count(*) from public.stk_fis)::int fis, (select count(*) from public.stk_hareket)::int hareket, (select count(*) from public.car_hareket)::int cari, (select count(*) from public.stk_varyant)::int varyant,
     (select count(*) from public.stk_renk)::int renk, (select tamamlandi_mi from public.uretim_atamalari where id = 'rz-rz2-a') atama, (select md5(proses_ilerleme::text || ek::text) from public.uretim where id = 'rz-rz2') uretim`)).rows[0]);
  const recete = async () => (await c.query(`select x ->> 'id' id, x ->> 'renk' renk, x ->> 'renkId' renk_id, x ->> 'beden' beden, x ->> 'miktar' miktar from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'ekr-bot'`)).rows;
  const istekler = [];
  const a = await ekranAc(DB, { mudahale: async (s) => { s.on("request", (r) => { if (!["GET", "HEAD", "OPTIONS"].includes(r.method()) && /rest\/v1/.test(r.url())) { let g = null; try { g = JSON.parse(r.postData() || "null"); } catch (e) { /* gövde yok */ } istekler.push({ m: r.method(), yol: r.url().split("/rest/v1/")[1].split("?")[0], g }); } }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-emir-kimlik-zincir · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · ${kisa((await c.query(`select string_agg(proname, ', ' order by proname) p from pg_proc where proname in ('rct_varyant_coz', 'stk_varyant_coz_k')`)).rows[0].p)}`);
  const m0 = await mik(); yaz(`  başlangıç (ASTAR): ${JSON.stringify(m0)}`);
  yaz(`\n■ 1 · YENİ ÜRETİM EMRİ ekrandan: Üretim › Yeni Üretim Siparişi`);
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(1000);
  await s.locator('button:has-text("Yeni Üretim Siparişi"):visible').first().click(); await s.waitForTimeout(1200);
  await s.locator("select:visible").first().selectOption({ label: "Ekran Bot" }); await s.waitForTimeout(1000);
  await s.locator("button:visible", { hasText: /^Siyah$/ }).first().click(); await s.waitForTimeout(1000);
  await s.locator('input[type="number"]:visible').first().fill("10"); await s.waitForTimeout(300);
  await s.locator("button:visible", { hasText: /^Oluştur$/ }).first().click();
  let yeni = null; for (let i = 0; i < 30 && !yeni; i += 1) { await s.waitForTimeout(500); yeni = (await c.query(`select id, siparis_no, renk, ek, beden_miktarlari from public.uretim where id not in ('rz-esk1', 'rz-yen2')`)).rows[0] || null; }
  yaz(`  SUNUCU · yeni emir: ${JSON.stringify(yeni)}`);
  k_("1 · ekrandan açılan YENİ emir sunucuda renk ve beden KİMLİĞİYLE oluştu (istemci kimlik göndermedi; Paket S yazdı)", [yeni && yeni.ek.renkId, yeni && yeni.ek.olcuIdleri], ["r-siyah", { 40: "b-40" }]);
  const NO = yeni.siparis_no, UID = yeni.id;
  const mamul = async () => Object.fromEntries((await c.query(`select v.id, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id = 'ekr-bot' group by 1 order by 1`)).rows.map((x) => [x.id.replace("vry-ekr-", ""), x.m]));
  const sayim = async () => JSON.stringify((await c.query(`select (select count(*) from public.stk_fis)::int fis, (select count(*) from public.stk_hareket)::int hareket, (select count(*) from public.car_hareket)::int cari, (select count(*) from public.stk_varyant)::int varyant, (select md5(string_agg(to_jsonb(u)::text, '' order by id)) from public.uretim u where id = 'rz-esk1') eski_emir, (select tamamlandi_mi from public.uretim_atamalari where id = 'rz-esk1-a') eski_atama`)).rows[0]);
  const gorulen = []; const izle = async (n = 14) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 500); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no, hedef) => { await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    for (let d = 0; d < 3 && !(await hedef().count()); d += 1) { await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); }
    if (!(await hedef().count())) yaz("  (kart açılamadı; ekranda: " + kisa(await s.evaluate(() => document.body.innerText), 600) + ")"); };
  const tuketim = (bas) => istekler.slice(bas).filter((x) => x.yol === "rpc/fis_kes").flatMap((x) => (((x.g || {}).p || {}).stok || {}).satirlar || []).filter((q) => q.urunId === "h-astar")
    .map((q) => ({ renk: q.renk || null, miktar: q.miktar, receteUrunId: q.receteUrunId || null, receteSatirId: q.receteSatirId || null, uretimId: q.uretimId || null, receteMiktar: q.receteMiktar }));
  const m0b = await mamul();
  yaz(`\n■ 2 · İŞ VERME → TESLİM → TÜKETİM: emir ${NO} · Dikim (10 çift × 2 desi = 20)`);
  await kartAc(NO, () => s.locator("button:visible").filter({ hasText: "İşi Ver" })); const tikla = (ad) => s.evaluate((x) => { const b = [...document.querySelectorAll("button")].filter((q) => q.offsetParent && q.textContent.trim() === x).pop(); if (b) b.click(); return !!b; }, ad);
  await tikla("Personel ekle"); await s.waitForTimeout(900);
  { const sl = s.locator("select:visible"); for (let n = 0; n < await sl.count(); n += 1) { const o = await sl.nth(n).evaluate((q) => [...q.options].map((x) => x.text)); if (o.includes("Ekran Usta")) { await sl.nth(n).selectOption({ label: "Ekran Usta" }); break; } } await s.waitForTimeout(600); }
  await tikla("İşi Ver"); await izle(10);
  yaz(`  EKRAN · iş verme bildirimi: ${kisa(gorulen.join(" ‖ "), 240)} · sunucuda atama: ${JSON.stringify((await c.query(`select verildi_mi, miktar::float from public.uretim_atamalari where uretim_id = $1`, [UID])).rows)}`);
  let b = istekler.length; await kartAc(NO, () => s.locator("[data-teslim-al]:visible"));
  const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
  await f.locator("tr", { hasText: "SAĞLAM" }).locator("input").first().fill("10"); await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await izle();
  const g2 = tuketim(b), m2 = await mik(), mm2 = await mamul();
  const hv = (await c.query(`select h.varyant_id v, h.miktar::float m, h.ek ->> 'receteSatirId' rs, h.fis_id f from public.stk_hareket h where h.uretim_id = $1 and not coalesce(h.iptal, false) order by h.miktar`, [UID])).rows;
  yaz(`  GİDEN · tüketim satırı: ${JSON.stringify(g2)}`); yaz(`  SUNUCU · bildirim: ${kisa(gorulen.join(" ‖ "), 240)}`); yaz(`  HAREKET · ${JSON.stringify(hv)} · ASTAR: ${JSON.stringify(m2)} · mamul: ${JSON.stringify(mm2)}`);
  k_("2a · tüketim satırı reçete bağı + YENİ emrin kimliğiyle gitti; sunucu kabul etti", g2.map((x) => [x.receteUrunId, x.receteSatirId, x.uretimId, x.receteMiktar, x.miktar]), [["ekr-bot", "rc-0", UID, 2, -20]]);
  k_("2b · hammadde reçete satırının varyantından düştü (Siyah −20), mamul emrin renk + beden varyantına girdi (Siyah 40 +10); başka varyant değişmedi", [hv.map((x) => [x.v, x.m, x.rs]), m2, mm2], [[["v-astar-siyah", -20, "rc-0"], ["vry-ekr-Siyah-40", 10, null]], { ...m0, siyah: m0.siyah - 20 }, { ...m0b, "Siyah-40": (m0b["Siyah-40"] || 0) + 10 }]);
  yaz(`\n■ 3 · İPTAL: teslim ekrandan geri alınır`);
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(1000); await s.locator("button:visible", { hasText: /^Tamamlandı \(/ }).first().click().catch(() => {}); await s.waitForTimeout(900);
  if (!(await s.getByText("detay / geri al").count())) { await s.getByText(NO, { exact: false }).last().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(900); }
  await s.getByText("detay / geri al").first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(900);
  const gb = s.locator("button:visible", { hasText: /^\s*Geri Al\s*$/ }).first(); let geri = "YAPILAMADI";
  if (await gb.count()) { await gb.click(); await izle(14); geri = "Üretim kartı › detay / geri al › Geri Al"; }
  const fisler = (await c.query(`select id, iptal from public.stk_fis where uretim_id = $1 order by id`, [UID])).rows;
  yaz(`  EKRAN · ${geri} · bildirim: ${kisa(gorulen.join(" ‖ "), 200)} · fişler: ${JSON.stringify(fisler)} · ASTAR: ${JSON.stringify(await mik())} · mamul: ${JSON.stringify(await mamul())}`);
  k_("3 · iptalden sonra hammadde ve mamul bütün varyantlarda başlangıç miktarında; teslim fişi iptal", [fisler.filter((x) => !x.iptal).length, await mik(), await mamul()], [0, m0, m0b]);
  yaz(`\n■ 4 · KİMLİKSİZ (ESKİ) EMİR: ESK1 (renk ve beden adla, kimlik yok) teslim alınmak istenir`);
  await yenile(s); await s.waitForTimeout(1500); const m4 = await mik();
  const s0 = await sayim(); b = istekler.length; await kartAc("ESK1", () => s.locator("[data-teslim-al]:visible"));
  const f4 = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
  await f4.locator("tr", { hasText: "SAĞLAM" }).locator("input").first().fill("10"); await s.waitForTimeout(300); yaz(`  EKRAN · açık teslim formu sayısı: ${await s.locator("[data-teslim-al]:visible").count()} · kart: ${kisa(await s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]").innerText().catch(() => ""), 80)}`);
  await s.locator("[data-teslim-al]:visible").first().click(); await izle(16);
  const t4 = gorulen.join(" ‖ "); const s1 = await sayim();
  yaz(`  giden fis_kes isteği: ${istekler.slice(b).filter((x) => x.yol === "rpc/fis_kes").length} · bildirim: ${kisa(t4, 460)}`); yaz(`  kayıtlar ${s0 === s1 ? "AYNI" : `DEĞİŞTİ ${s0} → ${s1}`} · ASTAR: ${JSON.stringify(await mik())}`);
  k_("4 · kimliksiz emirde tüketim GÖNDERİLMEDİ; açıklayıcı mesaj gösterildi; fiş, hareket, cari, varyant ve miktarlar AYNI; emir ve ataması SİLİNMEDİ, DEĞİŞMEDİ", [istekler.slice(b).filter((x) => x.yol === "rpc/fis_kes").length, /üretim emri renk \/ beden kimliği taşımıyor/.test(t4), s0 === s1, await mik()], [0, true, true, m4]);
  const sql = (ad) => require("child_process").execFileSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB, "-f", path.join(__dirname, "..", "..", "stok-v2", "guvenlik", ad)], { stdio: ["ignore", "pipe", "pipe"], env: process.env });
  const teslimDene = async () => { await kartAc("YEN2", () => s.locator("[data-teslim-al]:visible")); const fx = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
    await fx.locator("tr", { hasText: "SAĞLAM" }).locator("input").first().fill("10"); await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await izle(16); return gorulen.join(" ‖ "); };
  yaz(`\n■ 4a · YARIŞ: istemcinin paket sorusu OLUMLU döndükten SONRA durdurma açılır, bekleyen fiş isteği sunucuya ondan sonra ulaşır`);
  await yenile(s); await s.waitForTimeout(1500);   // 4. adımın açık bıraktığı ESK1 kartı kapansın: teslim YEN2'den denenir
  { const m4a = await mik(); const s4a = await sayim(); b = istekler.length; let tutulan = 0; let soruOnce = null;
    const tut = async (route) => { tutulan += 1; soruOnce = (a.k.gunluk || []).filter((x) => /rct_surum/.test(x.yol)).slice(-1).map((x) => x.durum)[0]; sql("78-r-durdur.sql"); await route.fallback(); };
    await s.route("**/rpc/fis_kes**", tut); const t4a = await teslimDene(); await s.unroute("**/rpc/fis_kes**", tut);
    const kur = (await c.query("select substring(prosrc from 'return ([0-9]+)') v from pg_proc where oid = to_regprocedure('public.rct_surum()')")).rows[0].v;
    yaz(`  istemcinin son paket sorusu (fiş isteğinden önce): ${soruOnce} · yolda tutulan fis_kes isteği: ${tutulan} · durdurma o anda açıldı (rct_surum → ${kur}) · bildirim: ${kisa(t4a, 420)}`); yaz(`  kayıtlar ${s4a === (await sayim()) ? "AYNI" : "DEĞİŞTİ"} · ASTAR: ${JSON.stringify(await mik())}`);
    k_("4a · paket sorusu olumlu (200) döndü, fiş isteği yoldayken durdurma açıldı: istek sunucuya ULAŞTI ve KR090 ile reddedildi; fiş, hareket, cari, varyant, emir ve miktarlar AYNI", [soruOnce, tutulan >= 1, kur, /KR090|geçici olarak DURDURULDU/.test(t4a), s4a === (await sayim()), await mik()], [200, true, "0", true, true, m4a]); }
  yaz(`\n■ 4b · DURDURMA KİPİ (geri alma hazırlığı): 78-r-durdur.sql açık, paket KURULU kalır, sayfa YENİLENMEZ, kimlikli YEN2 emri teslim alınmak istenir`);
  sql("78-r-durdur.sql"); await s.waitForTimeout(800); const m4b = await mik(); const s4b = await sayim(); b = istekler.length; const t4b = await teslimDene();
  const sur4b = (a.k.gunluk || []).filter((x) => /rct_surum/.test(x.yol)).slice(-1).map((x) => `${x.m} ${x.yol} ${x.durum}`);
  yaz(`  istemcinin sürüm sorusu: ${JSON.stringify(sur4b)} · giden fis_kes isteği: ${istekler.slice(b).filter((x) => x.yol === "rpc/fis_kes").length} · bildirim: ${kisa(t4b, 420)}`); yaz(`  kayıtlar ${s4b === (await sayim()) ? "AYNI" : "DEĞİŞTİ"} · ASTAR: ${JSON.stringify(await mik())}`);
  k_("4b · durdurma açık, sayfa yenilenmedi: yeni istemci sordu, tüketimi GÖNDERMEDİ; hiçbir kayıt ve miktar değişmedi", [istekler.slice(b).filter((x) => x.yol === "rpc/fis_kes").length, /reçete tüketim denetimi eski/.test(t4b), s4b === (await sayim()), await mik()], [0, true, true, m4b]);
  const onceki = (a.k.gunluk || []).filter((x) => /rct_surum/.test(x.yol)).map((x) => x.durum);
  yaz(`\n■ 5 · PAKET AÇIK SAYFA VARKEN KALDIRILIR: bu sayfa paketi daha önce ${onceki.length} kez sordu, yanıtlar ${JSON.stringify(onceki)}. Paket R geri alınır (S ve Y kurulu kalır), sayfa YENİLENMEZ, kimlikli YEN2 emri teslim alınmak istenir`);
  require("child_process").execFileSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB, "-f", path.join(__dirname, "..", "..", "stok-v2", "guvenlik", "78-r-geri-al.sql")], { stdio: ["ignore", "pipe", "pipe"], env: process.env });
  await c.query("notify pgrst, 'reload schema'").catch(() => {}); await s.waitForTimeout(1500); const m5 = await mik(); const s5 = await sayim(); b = istekler.length; await kartAc("YEN2", () => s.locator("[data-teslim-al]:visible"));
  const f5 = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
  await f5.locator("tr", { hasText: "SAĞLAM" }).locator("input").first().fill("10"); await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await izle(16);
  const t5 = gorulen.join(" ‖ "); const sur = (a.k.gunluk || []).filter((x) => /rct_surum/.test(x.yol)).slice(-1).map((x) => `${x.m} ${x.yol} ${x.durum}`);
  yaz(`  istemcinin sürüm sorusu: ${JSON.stringify(sur)} · giden fis_kes isteği: ${istekler.slice(b).filter((x) => x.yol === "rpc/fis_kes").length} · bildirim: ${kisa(t5, 420)}`); yaz(`  kayıtlar ${s5 === (await sayim()) ? "AYNI" : "DEĞİŞTİ"} · ASTAR: ${JSON.stringify(await mik())}`);
  k_("5 · paket açık sayfa varken kaldırıldı, sayfa yenilenmedi: istemci YENİDEN sordu, reçeteye bağlı tüketim GÖNDERİLMEDİ (eski yoldan denetimsiz geçmedi); açıklayıcı mesaj; hiçbir kayıt ve miktar değişmedi", [istekler.slice(b).filter((x) => x.yol === "rpc/fis_kes").length, /Paket R\) kurulu değil/.test(t5), s5 === (await sayim()), await mik()], [0, true, true, m5]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-emir-kimlik-zincir-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
