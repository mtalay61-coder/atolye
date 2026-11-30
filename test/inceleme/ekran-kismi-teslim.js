#!/usr/bin/env node
// EKRAN · İKİ KISMİ TESLİM = TAM TESLİM (30 Kasım; istemci 1.744.71 + Paket R sürüm 9; inceleme bulgusu).
// Kullanıcı: "Kısmi teslimde 'elle verilen toplam ilk teslimde tamamen düşüldü' ile 'reçeteden yalnız teslim edilen adet kadar düşüldü'
// durumlarını ayır … İki kısmi teslimin toplam tüketimini tam teslimle karşılaştır: elle miktar yok, tamamında var ve karma durumları sına.
// İptallerden sonra bütün miktarlar başlangıca dönmeli."
// Kurulum: ASTAR ve TABAN (Siyah) 200'er. Reçete (Dikim): rb40 ASTAR 2 / çift (40), rb41 ASTAR 3 / çift (41), rball TABAN 1 / çift (Tüm Bedenler).
// Her durum için iki emir (40 × 5 + 41 × 5, iş ustada): TAM (tek teslim) ve KISMİ (önce 41 × 5, sonra kalan 40 × 5).
//   M0 elle miktar yok · M1 tamamında elle (ASTAR 30, TABAN 11) · M2 karma (ASTAR elle 30, TABAN reçeteden).
// Ardından bütün teslimler ekrandaki "Geri Al" düğmesiyle sondan başa geri alınır → miktarlar başlangıca döner.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr", DB = "b12_tkismi";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const DURUMLAR = [
  { ad: "M0", baslik: "elle miktar yok", ek: {} },
  { ad: "M1", baslik: "tamamında elle (ASTAR 30, TABAN 11)", ek: { verilenHammaddeler: {
    "h-astar|Siyah|Standart": { urunId: "h-astar", renk: "Siyah", beden: "Standart", beklenen: 25, verilen: 30 },
    "h-taban|Siyah|Standart": { urunId: "h-taban", renk: "Siyah", beden: "Standart", beklenen: 10, verilen: 11 } } } },
  { ad: "M2", baslik: "karma (ASTAR elle 30, TABAN reçeteden)", ek: { verilenHammaddeler: {
    "h-astar|Siyah|Standart": { urunId: "h-astar", renk: "Siyah", beden: "Standart", beklenen: 25, verilen: 30 } } } },
];
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-dikim","ad":"Dikim","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-astar', 'ASTAR', 'Hammadde', 'Deri', 'Beden', 'desi', 910), ('h-taban', 'TABAN', 'Hammadde', 'Taban', 'Beden', 'çift', 911)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-astar', 'h-astar', 'r-siyah', null), ('v-taban', 'h-taban', 'r-siyah', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  for (const v of [["v-astar", "h-astar"], ["v-taban", "h-taban"]]) await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ($1, 'f-acilis', $2, $3, 200, 'Sayım', now())`, [`h-ac-${v[0]}`, v[0], v[1]]);
  const rs = (id, hid, had, mb, mik, birim) => ({ id, hammaddeUrunId: hid, hammaddeAd: had, renk: "Siyah", renkId: "r-siyah", beden: "Standart", mamulRenk: "Siyah", mamulBeden: mb, proses: "Dikim", miktar: mik, birim });
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([rs("rb40", "h-astar", "ASTAR", "40", 2, "desi"), rs("rb41", "h-astar", "ASTAR", "41", 3, "desi"), rs("rball", "h-taban", "TABAN", "Tüm Bedenler", 1, "çift")])]);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-ekr-Siyah-41', 'ekr-bot', 'r-siyah', 'b-41') on conflict do nothing`);
  for (const d of DURUMLAR) for (const tip of ["T", "K"]) { const no = `${d.ad}${tip}`; const id = `tk-${no.toLowerCase()}`;
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, $2, $2, 'ekr-bot', 'Dikim', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40","41":"b-41"}}'::jsonb, 'Siyah', 10, 'Ekran Bot', '[{"beden": "40", "miktar": 5}, {"beden": "41", "miktar": 5}]'::jsonb, $3::jsonb, '2026-11-30T08:00:00.000Z')`,
      [id, no, JSON.stringify([{ proses: "Dikim", sira: 1, verildiMi: true, tamamlandiMi: false, personelId: "ekr-usta" }])]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, 'Dikim', null, '{"40": 5, "41": 5}'::jsonb, 10, true, '2026-11-30T08:10:00.000Z', false, false, 0, $3::jsonb)`, [`${id}-a`, id, JSON.stringify(d.ek)]); }
  await c.query("commit");
  const mik = async () => Object.fromEntries((await c.query(`select v.id, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id in ('h-astar', 'h-taban') group by 1 order by 1`)).rows.map((x) => [x.id, x.m]));
  const fark = (a, b) => ({ astar: Math.round((b["v-astar"] - a["v-astar"]) * 100) / 100, taban: Math.round((b["v-taban"] - a["v-taban"]) * 100) / 100 });
  const istekler = [];
  const a = await ekranAc(DB, { mudahale: async (s) => { s.on("request", (r) => { if (!["GET", "HEAD", "OPTIONS"].includes(r.method()) && /rest\/v1/.test(r.url())) { let g = null; try { g = JSON.parse(r.postData() || "null"); } catch (e) { /* */ } istekler.push({ m: r.method(), yol: r.url().split("/rest/v1/")[1].split("?")[0], g }); } }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-kismi-teslim · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${(await c.query("select public.rct_surum() s")).rows[0].s}`);
  const gorulen = []; const izle = async (n = 14) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 500); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no, hedef) => { await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    for (let d = 0; d < 3 && !(await hedef().count()); d += 1) { await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); }
    if (!(await hedef().count())) yaz("  (kart açılamadı; ekranda: " + kisa(await s.evaluate(() => document.body.innerText), 600) + ")"); };
  const tuketim = (bas) => istekler.slice(bas).filter((x) => x.yol === "rpc/fis_kes").flatMap((x) => (((x.g || {}).p || {}).stok || {}).satirlar || []).filter((q) => q.receteSatirId)
    .map((q) => `${q.receteSatirId} ${q.miktar}`).sort();
  const formAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await kartAc(no, () => s.locator("[data-teslim-al]:visible")); return s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]"); };
  const formDoldur = async (f, harita) => {
    const basliklar = await f.locator("tr").first().locator("th, td").allInnerTexts();
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    const n = await kutular.count(); const bedenler = basliklar.map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    for (let i = 0; i < n; i += 1) { const b = bedenler[i]; await kutular.nth(i).fill(String(harita[b] == null ? 0 : harita[b])); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); return JSON.stringify(bedenler);
  };
  const teslimEt = async (f) => { await f.locator("[data-teslim-al]").first().click().catch(async () => { await s.locator("[data-teslim-al]:visible").first().click(); }); await izle(14); return gorulen.join(" ‖ "); };
  const teslim = async (no, harita) => { const b = istekler.length; const f = await formAc(no); const bd = await formDoldur(f, harita); const t = await teslimEt(f); return { bd, t, giden: tuketim(b) }; };
  const atamalar = async (no) => (await c.query(`select a.tamamlandi_mi t, a.beden_miktarlari b, a.ek -> 'dusulenHammaddeler' d from public.uretim_atamalari a where a.uretim_id = $1 order by a.verilme_tarihi, a.id`, [`tk-${no.toLowerCase()}`])).rows;
  const m0 = await mik(); yaz(`  başlangıç: ${JSON.stringify(m0)}`);
  const ozet = {};
  for (const d of DURUMLAR) {
    yaz(`\n■ ${d.ad} · ${d.baslik}`);
    let o = await mik(); const r1 = await teslim(`${d.ad}T`, { 40: 5, 41: 5 }); const tam = fark(o, await mik());
    yaz(`  TAM teslim (40 × 5 + 41 × 5): giden ${JSON.stringify(r1.giden)} · tüketim ${JSON.stringify(tam)}${r1.t ? " · bildirim: " + kisa(r1.t, 200) : ""}`);
    o = await mik(); const r2 = await teslim(`${d.ad}K`, { 40: 0, 41: 5 }); const k1 = fark(o, await mik());
    const ak = await atamalar(`${d.ad}K`); const kalanIs = ak.find((x) => !x.t);
    yaz(`  1. kısmi (41 × 5): giden ${JSON.stringify(r2.giden)} · tüketim ${JSON.stringify(k1)} · kalan iş ${JSON.stringify(kalanIs && kalanIs.b)} düşülen ${JSON.stringify(kalanIs && kalanIs.d)}${r2.t ? " · bildirim: " + kisa(r2.t, 200) : ""}`);
    o = await mik(); const r3 = await teslim(`${d.ad}K`, { 40: 5 }); const k2 = fark(o, await mik());
    yaz(`  2. kısmi (kalan 40 × 5): form bedenleri ${r3.bd} · giden ${JSON.stringify(r3.giden)} · tüketim ${JSON.stringify(k2)}${r3.t ? " · bildirim: " + kisa(r3.t, 200) : ""}`);
    const top = { astar: Math.round((k1.astar + k2.astar) * 100) / 100, taban: Math.round((k1.taban + k2.taban) * 100) / 100 };
    const hepsi = (await atamalar(`${d.ad}K`)).every((x) => x.t);
    // Tüketim satırları hammadde başına toplanır (elle verilen hangi reçete satırından düştüğünden bağımsız).
    const topla = (l) => { const t = {}; l.forEach((x) => { const [id, m] = x.split(" "); const h = id === "rball" ? "taban" : "astar"; t[h] = Math.round(((t[h] || 0) + Number(m)) * 100) / 100; }); return t; };
    k_(`${d.ad} · iki kısmi teslim kabul ve kalan iş teslim alındı; İKİ KISMİ TESLİMİN TOPLAMI = TAM TESLİM (fiş tüketimi ve net stok)`, [hepsi, topla([...r2.giden, ...r3.giden]), top], [true, topla(r1.giden), tam]);
    ozet[d.ad] = { tam: r1.giden, k1: r2.giden, k2: r3.giden, dus: kalanIs && kalanIs.d };
  }
  // (Elle verilende teslim formunun "Artan" kutusu verilen − reçete farkını varsayılan olarak stoğa geri alır; net stok bu yüzden fiş tüketiminden az.)
  k_("tam teslim fiş tüketimi: M0 reçete (rb40 2×5, rb41 3×5, rball 1×10) · M1 elle (ASTAR 30, TABAN 11 tek satırda) · M2 karma (ASTAR 30 elle, rball 1×10)", DURUMLAR.map((d) => ozet[d.ad].tam),
     [["rb40 -10", "rb41 -15", "rball -10"], ["rb40 -30", "rball -11"], ["rb40 -30", "rball -10"]]);
  k_("1. kısmi (41 × 5): elle verilen toplamın TAMAMI düştü (bu teslimde 40 olmasa da), reçeteden hesaplanan yalnız 41 × 5 kadar", DURUMLAR.map((d) => ozet[d.ad].k1),
     [["rb41 -15", "rball -5"], ["rb40 -30", "rball -11"], ["rb40 -30", "rball -5"]]);
  k_("kalan işin düşülen listesi: M0 yok · M1 ASTAR + TABAN · M2 yalnız ASTAR", DURUMLAR.map((d) => ozet[d.ad].dus), [[], ["h-astar|Siyah|Standart", "h-taban|Siyah|Standart"], ["h-astar|Siyah|Standart"]]);
  k_("2. kısmi (kalan 40 × 5): elle verilen yeniden düşmedi; reçeteden hesaplanan kalan 40 × 5 kadar", DURUMLAR.map((d) => ozet[d.ad].k2),
     [["rb40 -10", "rball -5"], [], ["rball -5"]]);

  yaz(`\n■ İPTALLER: her emirde teslimler ekrandaki "Geri Al" ile SONDAN BAŞA geri alınır`);
  for (const d of [...DURUMLAR].reverse()) for (const no of [`${d.ad}K`, `${d.ad}K`, `${d.ad}T`]) {
    await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(1000);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(700);
    // Adım açıksa atama satırındaki düğme; adım tamamlanmışsa "detay / geri al" açılır, düğme detaydaki atama satırında.
    const dug = () => s.locator('button[title^="Yanlış personele verilip teslim"]:visible, button[title^="Bu atamayı geri alır"]:visible');
    const detay = () => s.locator(':text-is("detay / geri al"):visible');
    for (let d2 = 0; d2 < 3 && !(await dug().count()) && !(await detay().count()); d2 += 1) { await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(1200); }
    if (!(await dug().count()) && (await detay().count())) { await detay().first().click().catch(() => {}); await s.waitForTimeout(1200); }
    const n = await dug().count();
    if (!n) { yaz(`  ${no}: Geri Al düğmesi bulunamadı (ekranda: ${kisa(await s.evaluate(() => document.body.innerText), 300)})`); continue; }
    const once = await mik(); await dug().last().click(); await s.waitForTimeout(800);
    const ev = s.locator("[data-evet-temizle]:visible, [data-onay-evet]:visible").first(); if (await ev.count()) await ev.click().catch(() => {});
    await izle(12); yaz(`  ${no}: ${n} teslimden sonuncusu geri alındı · stok ${JSON.stringify(once)} → ${JSON.stringify(await mik())}${gorulen.length ? " · bildirim: " + kisa(gorulen.join(" ‖ "), 160) : ""}`);
  }
  const mSon = await mik(); const acik = (await c.query(`select count(*) filter (where tamamlandi_mi)::int n from public.uretim_atamalari where uretim_id like 'tk-%'`)).rows[0].n;
  k_("bütün teslimler geri alındıktan sonra ASTAR ve TABAN başlangıçta; hiçbir iş teslim alınmış görünmüyor", [mSon, acik], [m0, 0]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-kismi-teslim-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
