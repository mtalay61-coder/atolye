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
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr", DB = "b12_rzincir";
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
  for (const no of ["RZ1", "RZ2", "RZ3"]) { const id = `rz-${no.toLowerCase()}`;
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, $2, $2, 'ekr-bot', 'Dikim', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'::jsonb, 'Siyah', 10, 'Ekran Bot', '[{"beden": "40", "miktar": 10}]'::jsonb, $3::jsonb, '2026-11-28T08:00:00.000Z')`,
      [id, no, JSON.stringify([{ proses: "Dikim", sira: 1, verildiMi: true, tamamlandiMi: false, personelId: "ekr-usta" }])]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, 'Dikim', null, '{"40": 10}'::jsonb, 10, true, '2026-11-28T08:10:00.000Z', false, false, 0, '{}'::jsonb)`, [`${id}-a`, id]); }
  await c.query("commit");
  const mik = async () => Object.fromEntries((await c.query(`select v.id, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id = 'h-astar' group by 1 order by 1`)).rows.map((x) => [x.id.replace("v-astar-", ""), x.m]));
  const iz = async () => JSON.stringify((await c.query(`select (select count(*) from public.stk_fis)::int fis, (select count(*) from public.stk_hareket)::int hareket, (select count(*) from public.car_hareket)::int cari, (select count(*) from public.stk_varyant)::int varyant,
     (select count(*) from public.stk_renk)::int renk, (select tamamlandi_mi from public.uretim_atamalari where id = 'rz-rz2-a') atama, (select md5(proses_ilerleme::text || ek::text) from public.uretim where id = 'rz-rz2') uretim`)).rows[0]);
  const recete = async () => (await c.query(`select x ->> 'id' id, x ->> 'renk' renk, x ->> 'renkId' renk_id, x ->> 'beden' beden, x ->> 'miktar' miktar from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'ekr-bot'`)).rows;
  const istekler = [];
  const a = await ekranAc(DB, { mudahale: async (s) => { s.on("request", (r) => { if (!["GET", "HEAD", "OPTIONS"].includes(r.method()) && /rest\/v1/.test(r.url())) { let g = null; try { g = JSON.parse(r.postData() || "null"); } catch (e) { /* gövde yok */ } istekler.push({ m: r.method(), yol: r.url().split("/rest/v1/")[1].split("?")[0], g }); } }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-recete-zincir · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · ${kisa((await c.query(`select string_agg(proname, ', ' order by proname) p from pg_proc where proname in ('rct_varyant_coz', 'stk_varyant_coz_k')`)).rows[0].p)}`);
  const m0 = await mik(); yaz(`  başlangıç: ${JSON.stringify(m0)} · reçete: ${JSON.stringify(await recete())}`);
  yaz(`\n■ 1 · EKRAN → REÇETE SATIRI: Ürün Stok › Ekran Bot › Reçete › ASTAR satırının rengi`);
  await O.modulAc(s, process.env.MODUL || "Ürün Stok"); await s.waitForTimeout(1200);
  if (process.env.KESIF) { yaz(kisa(await s.evaluate(() => document.body.innerText), 1500)); }
  await s.getByText("Ekran Bot", { exact: false }).first().click(); await s.waitForTimeout(1200);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); }); await s.waitForTimeout(1500);
  if (process.env.KESIF) { yaz(kisa(await s.evaluate(() => [...document.querySelectorAll("[data-recete-renk-kutu]")].map((e) => e.getAttribute("data-recete-renk-kutu") + ":" + (e.offsetParent ? "görünür" : "gizli")).join(" | ") + " §§ " + document.body.innerText.slice(0, 2500)), 3200)); await a.tarayici.close(); await a.k.kapat(); await c.end(); return; }
  const kutu = s.locator('[data-recete-renk-kutu="Siyah"]:visible').first(); await kutu.click(); await s.waitForTimeout(700);
  const secenekler = await s.locator("[data-recete-renk-secenek]").evaluateAll((es) => es.map((e) => ({ ad: e.getAttribute("data-recete-renk-secenek"), kimlik: e.getAttribute("data-recete-renk-kimlik"), etiket: e.textContent.replace(/\s+/g, " ").trim() })));
  yaz(`  EKRAN · seçenekler: ${JSON.stringify(secenekler)}`);
  const YENI = secenekler.some((x) => x.kimlik);
  let b = istekler.length;
  if (YENI) await s.locator('[data-recete-renk-kimlik="r-kahve-b"]').first().click(); else await s.locator('[data-recete-renk-secenek="Kahve"]').first().click();
  await s.waitForTimeout(6000);
  const r1 = await recete(); const yama = istekler.slice(b).filter((x) => x.yol === "urunler").map((x) => { const l = Array.isArray(x.g) ? x.g : [x.g]; return l.filter((u) => u && u.recete).map((u) => u.recete.map((q) => `${q.renk}/${q.renkId || "-"}`)); }).flat();
  yaz(`  GİDEN · urunler yazması, reçete satırları (renk / renk kimliği): ${JSON.stringify(yama)}`); yaz(`  SUNUCU · reçete: ${JSON.stringify(r1)} · bildirim: ${kisa(await toastlar(s), 200)}`);
  const satirId = (r1[0] || {}).id;
  if (YENI) {
    k_("1a · aynı adlı iki kayıt seçicide AYRI seçenek: değer kayıt kimliği, etiket kodla ayırt edici", secenekler.filter((x) => x.ad === "Kahve").map((x) => `${x.kimlik}=${x.etiket}`), ["r-kahve-a=Kahve — Renk · kod K1", "r-kahve-b=Kahve — Renk · kod K2"]);
    k_("1b · kaydedilen reçete satırı SEÇİLEN kaydın (K2) kimliğini taşıyor; soru penceresi çıkmadı", [r1.map((x) => `${x.renk}/${x.renk_id}`), await s.locator("[data-kimlik-sor]").count()], [["Kahve/r-kahve-b"], 0]);
  } else yaz("  (eski istemci: seçenek adla; kimlik ölçümü yapılmaz)");
  const gorulen = [];
  const V58 = (() => { const [x, y, z] = surum().split(".").map(Number); return x > 1 || y > 744 || (y === 744 && z >= 58); })();
  if (YENI && V58) {
    k_("1c · renk düzenlemesi satır KİMLİĞİNİ korudu (rc-0) — yeni satır sayılmadı", satirId, "rc-0");
    b = istekler.length; const mg = s.locator('input[inputmode="decimal"]:visible'); let bulundu = false;
    for (let i = 0; i < await mg.count(); i += 1) { if ((await mg.nth(i).inputValue()) === "2") { await mg.nth(i).fill("3"); await mg.nth(i).evaluate((e) => e.blur()); bulundu = true; break; } }
    let r1d = await recete(); const t0 = Date.now(); while ((r1d[0] || {}).miktar !== "3" && Date.now() - t0 < 20000) { await s.waitForTimeout(500); r1d = await recete(); }
    if (process.env.KESIF4) { yaz("KEŞİF4 istekler: " + JSON.stringify(istekler.slice(b).map((x) => [x.m, x.yol, JSON.stringify(x.g).slice(0, 300)]))); yaz("KEŞİF4 köprü: " + JSON.stringify((a.k.gunluk || []).slice(-6))); yaz("KEŞİF4 ekran: " + kisa(await s.evaluate(() => 'soru:' + document.querySelectorAll('[data-kimlik-sor]').length + ' odak:' + (document.activeElement ? document.activeElement.tagName + '=' + (document.activeElement.value || '') : '-') + ' · ' + [...document.querySelectorAll('input[inputmode="decimal"]')].filter((e) => e.offsetParent).map((e) => e.value).join(',') + ' · bekleyen: ' + ((document.querySelector('[data-bekleyen-yazma]') || {}).innerText || 'yok') + ' · ' + [...document.querySelectorAll('[data-toast]')].map((e) => e.innerText).join('|')), 500)); process.exit(0); }
    yaz(`  (miktar yazması sunucuya ${Math.round((Date.now() - t0) / 100) / 10} sn'de ulaştı)`);
    yaz(`  EKRAN · miktar kutusu ${bulundu ? "2 → 3" : "BULUNAMADI"} · SUNUCU · reçete: ${JSON.stringify(r1d)}`);
    k_("1d · MİKTAR düzenlemesi (2 → 3): satır kimliği AYNI, renk kimliği yerinde, sunucuda miktar 3", r1d.map((x) => [x.id, x.renk_id, x.miktar]), [["rc-0", "r-kahve-b", "3"]]);
  }
  const BIRIM = YENI && V58 ? 3 : 2;
  const teslim = async (no, once) => { await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(500); await s.getByText(no, { exact: true }).last().click(); await s.waitForTimeout(1200);
    const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
    await f.locator("tr", { hasText: "SAĞLAM" }).locator("input").first().fill("10"); await s.waitForTimeout(300); if (once) await once();
    await s.locator("[data-teslim-al]:visible").first().click(); gorulen.length = 0; for (let i = 0; i < 14; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 500); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const tuketim = (bas) => istekler.slice(bas).filter((x) => x.yol === "rpc/fis_kes").flatMap((x) => (((x.g || {}).p || {}).stok || {}).satirlar || []).filter((q) => q.urunId === "h-astar")
    .map((q) => ({ varyantId: q.varyantId || null, renkId: q.renkId || null, renk: q.renk || null, miktar: q.miktar, receteUrunId: q.receteUrunId || null, receteSatirId: q.receteSatirId || null, uretimId: q.uretimId || null, receteMiktar: q.receteMiktar == null ? null : q.receteMiktar, receteProses: q.receteProses == null ? null : q.receteProses }));
  yaz(`\n■ 2 · REÇETE SATIRI → TÜKETİLEN VARYANT: Üretim › RZ1 › Dikim teslimi (10 çift × ${BIRIM} desi = ${10 * BIRIM})`);
  b = istekler.length; await teslim("RZ1"); const m1 = await mik(); const g2 = tuketim(b);
  const hv = (await c.query(`select h.varyant_id v, h.miktar::float m, h.ek ->> 'receteSatirId' rs, h.ek ->> 'receteUrunId' ru, h.fis_id f from public.stk_hareket h where h.uretim_id = 'rz-rz1' and h.urun_id = 'h-astar' and not coalesce(h.iptal, false)`)).rows;
  yaz(`  GİDEN · tüketim satırı: ${JSON.stringify(g2)}`); yaz(`  SUNUCU · bildirim: ${kisa(await toastlar(s), 200)}`); yaz(`  HAREKET · ${JSON.stringify(hv)} · miktarlar: ${JSON.stringify(m1)}`);
  if (YENI) {
    k_("2a · giden tüketim satırı reçete bağını taşıyor (reçetenin ürünü + satır + üretim emri" + (V58 ? " + görülen birim miktar ve proses)" : ")"), g2.map((x) => [x.receteUrunId, x.receteSatirId, x.uretimId].concat(V58 ? [x.receteMiktar, x.receteProses] : [])), [["ekr-bot", satirId, "rz-rz1"].concat(V58 ? [3, "Dikim"] : [])]);
    k_("2b · hareket reçete satırının gösterdiği varyanta (Kahve K2) yazıldı; yalnız o varyant değişti; harekette bağ saklı", [hv.map((x) => [x.v, x.m, x.rs, x.ru]), m1], [[["v-astar-k2", -10 * BIRIM, satirId, "ekr-bot"]], { k1: 100, k2: 100 - 10 * BIRIM, siyah: 100 }]);
  }
  yaz(`\n■ 3 · İPTAL: teslim ekrandan geri alınır`);
  const fisNo = (hv[0] || {}).f; let geri = "yapılamadı";
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(1000);
  await s.locator("button:visible", { hasText: /^Tamamlandı \(/ }).first().click().catch(() => {}); await s.waitForTimeout(900);
  if (!(await s.getByText("detay / geri al").count())) { await s.getByText("RZ1", { exact: true }).last().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(900); }
  await s.getByText("detay / geri al").first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(900);
  const gb = s.locator("button:visible", { hasText: /^\s*Geri Al\s*$/ }).first();
  if (await gb.count()) { await gb.click(); await s.waitForTimeout(800); const ev = s.locator("[data-evet-temizle]:visible, [data-onay-evet]:visible").first(); if (await ev.count()) await ev.click().catch(() => {}); await s.waitForTimeout(5500); geri = "Üretim kartı › detay / geri al › Geri Al"; }
  else yaz(`  (Geri Al düğmesi bulunamadı; ekranda: ${kisa(await s.evaluate(() => [...document.querySelectorAll("button")].filter((x) => x.offsetParent).map((x) => x.textContent.trim()).filter(Boolean).join(" | ")), 700)})`);
  await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(700);
  const m3 = await mik(); const fi = fisNo ? (await c.query(`select iptal from public.stk_fis where id = $1`, [fisNo])).rows[0] : null;
  yaz(`  EKRAN · ${geri} · fiş ${fisNo} iptal: ${fi ? fi.iptal : "—"} · bildirim: ${kisa(await toastlar(s), 200)} · miktarlar: ${JSON.stringify(m3)}`);
  k_("3 · iptalden sonra bütün varyantlar başlangıç miktarında; fiş iptal", [fi && fi.iptal, m3], [true, m0]);
  const izT = async (id) => JSON.stringify((await c.query(`select (select count(*) from public.stk_fis)::int fis, (select count(*) from public.stk_hareket)::int hareket, (select count(*) from public.car_hareket)::int cari, (select count(*) from public.stk_varyant)::int varyant,
     (select count(*) from public.stk_renk)::int renk, (select tamamlandi_mi from public.uretim_atamalari where id = $1) atama, (select md5(proses_ilerleme::text || ek::text) from public.uretim where id = $2) uretim`, [`${id}-a`, id])).rows[0]);
  const receteYama = (ek) => c.query(`update public.urunler set recete = (select jsonb_agg(x || $1::jsonb) from jsonb_array_elements(recete) x) where id = 'ekr-bot'`, [JSON.stringify(ek)]);
  const fisIstegi = (bas) => istekler.slice(bas).filter((x) => x.yol === "rpc/fis_kes").length;
  if (YENI && V58) {
    yaz(`\n■ 4 · BAYAT MİKTAR: RZ2 teslim formu açıkken reçetenin birim miktarı BAŞKA CİHAZDAN değişir (3 → 5), ekran yenilenmeden teslim alınır`);
    let i0 = await izT("rz-rz2"); b = istekler.length; await teslim("RZ2", () => receteYama({ miktar: 5 }));
    let t4 = gorulen.join(" ‖ "), g4 = tuketim(b), m4 = await mik(), i1 = await izT("rz-rz2");
    yaz(`  GİDEN · tüketim satırı: ${JSON.stringify(g4)}`); yaz(`  SUNUCU · bildirim: ${kisa(t4, 420)}`); yaz(`  miktarlar: ${JSON.stringify(m4)} · kayıt izi ${i0 === i1 ? "AYNI" : `DEĞİŞTİ ${i0} → ${i1}`}`);
    k_("4 · eski birim miktarla (3 → toplam 30) tüketim SESSİZCE KABUL EDİLMEDİ: teslim reddedildi (KR087); fiş, hareket, cari, varyant, atama, üretim kaydı ve miktarlar AYNI", [g4.map((x) => [x.miktar, x.receteMiktar]), /KR087/.test(t4), i0 === i1, m4], [[[-30, 3]], true, true, m0]);
    yaz(`\n■ 5 · BAYAT RENK: sayfa yenilenir (güncel reçete: Kahve K2 · 5); RZ2 formu açıkken satırın rengi başka cihazdan Siyah yapılır`);
    await yenile(s); i0 = await izT("rz-rz2"); b = istekler.length; await teslim("RZ2", () => receteYama({ renk: "Siyah", renkId: "r-siyah" }));
    t4 = gorulen.join(" ‖ "); g4 = tuketim(b); m4 = await mik(); i1 = await izT("rz-rz2");
    yaz(`  GİDEN · tüketim satırı: ${JSON.stringify(g4)}`); yaz(`  SUNUCU · bildirim: ${kisa(t4, 420)}`); yaz(`  miktarlar: ${JSON.stringify(m4)} · kayıt izi ${i0 === i1 ? "AYNI" : "DEĞİŞTİ"}`);
    k_("5 · yenilenen ekran güncel birim miktarı (5) gönderdi; rengi bayat olduğu için teslim reddedildi (KR083); hiçbir kayıt ve miktar değişmedi", [g4.map((x) => [x.miktar, x.receteMiktar, x.renk]), /KR083/.test(t4), i0 === i1, m4], [[[-50, 5, "Kahve"]], true, true, m0]);
    yaz(`\n■ 6 · BAYAT PROSES: sayfa yenilenir; RZ2 formu açıkken satır başka cihazdan "Saya" prosesine alınır`);
    await yenile(s); i0 = await izT("rz-rz2"); b = istekler.length; await teslim("RZ2", () => receteYama({ proses: "Saya" }));
    t4 = gorulen.join(" ‖ "); g4 = tuketim(b); m4 = await mik(); i1 = await izT("rz-rz2");
    yaz(`  GİDEN · tüketim satırı: ${JSON.stringify(g4)}`); yaz(`  SUNUCU · bildirim: ${kisa(t4, 420)}`); yaz(`  miktarlar: ${JSON.stringify(m4)} · kayıt izi ${i0 === i1 ? "AYNI" : "DEĞİŞTİ"}`);
    k_("6 · satır artık Dikim'in değil; ekran eski prosesle gönderdi → teslim reddedildi (KR087); hiçbir kayıt ve miktar değişmedi", [g4.map((x) => x.receteProses), /KR087/.test(t4), i0 === i1, m4], [["Dikim"], true, true, m0]);
    await receteYama({ proses: "Dikim" });
    yaz(`\n■ 7 · ÜRETİM EMRİ SUNUCUDA YOK: RZ3 teslim formu açıkken emir sunucudan silinir (ekranda duruyor)`);
    await yenile(s); const i7 = JSON.stringify((await c.query(`select (select count(*) from public.stk_fis)::int f, (select count(*) from public.stk_hareket)::int h, (select count(*) from public.car_hareket)::int c, (select count(*) from public.stk_varyant)::int v`)).rows[0]);
    b = istekler.length; await teslim("RZ3", async () => { await c.query(`delete from public.uretim_atamalari where uretim_id = 'rz-rz3'`); await c.query(`delete from public.uretim where id = 'rz-rz3'`); });
    await s.waitForTimeout(4500); t4 = [...gorulen, kisa(await toastlar(s), 400)].join(" ‖ "); m4 = await mik();
    const i7b = JSON.stringify((await c.query(`select (select count(*) from public.stk_fis)::int f, (select count(*) from public.stk_hareket)::int h, (select count(*) from public.car_hareket)::int c, (select count(*) from public.stk_varyant)::int v`)).rows[0]);
    yaz(`  giden fis_kes isteği: ${fisIstegi(b)} · bildirim: ${kisa(t4, 420)} · miktarlar: ${JSON.stringify(m4)} · kayıt sayıları ${i7 === i7b ? "AYNI" : "DEĞİŞTİ"}`);
    k_("7 · emir sunucuda yokken tüketim GÖNDERİLMEDİ (istemci emri sordu, bulamadı); açıklama gösterildi; hiçbir kayıt ve miktar değişmedi", [fisIstegi(b), /Üretim emri sunucuya henüz kaydedilmemiş/.test(t4), i7 === i7b, m4], [0, true, true, m0]);
    yaz(`\n■ 8 · GÜNCEL REÇETEYLE: sayfa yenilenir, RZ2 teslim alınır (reçete şimdi Siyah · 5 · Dikim)`);
    await yenile(s); b = istekler.length; await teslim("RZ2"); g4 = tuketim(b); m4 = await mik();
    yaz(`  GİDEN · tüketim satırı: ${JSON.stringify(g4)}`); yaz(`  SUNUCU · bildirim: ${kisa(gorulen.join(" ‖ "), 300)} · miktarlar: ${JSON.stringify(m4)}`);
    k_("8 · yenilenen ekran güncel reçeteyle teslim aldı: 10 çift × 5 = 50, Siyah varyantından; satır kimliği hâlâ rc-0", [g4.map((x) => [x.miktar, x.receteMiktar, x.receteSatirId]), m4], [[[-50, 5, "rc-0"]], { k1: 100, k2: 100, siyah: 50 }]);
  } else {
  yaz(`\n■ 4 · BAYAT REÇETE: RZ2 teslim formu açıkken reçete satırı BAŞKA CİHAZDAN değişir (Kahve K2 → Siyah), ekran yenilenmeden teslim alınır`);
  const i0 = await iz(); b = istekler.length;
  await teslim("RZ2", async () => { await receteYama({ renk: "Siyah", renkId: "r-siyah" }); });
  const t4 = gorulen.join(" ‖ "); const g4 = tuketim(b); const m4 = await mik(); const i1 = await iz();
  yaz(`  GİDEN · tüketim satırı: ${JSON.stringify(g4)}`); yaz(`  SUNUCU · bildirim: ${t4}`); yaz(`  miktarlar: ${JSON.stringify(m4)} · kayıt izi ${i0 === i1 ? "AYNI" : `DEĞİŞTİ ${i0} → ${i1}`}`);
  }
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`);
  yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-recete-zincir-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
