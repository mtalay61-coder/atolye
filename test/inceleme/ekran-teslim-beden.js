#!/usr/bin/env node
// EKRAN · TÜKETİM × TESLİMİN BEDEN DAĞILIMI (29 Kasım, istemci 1.744.69 + Paket R sürüm 8; son inceleme bulgusu).
// Kullanıcı: "40 ve 41 içeren emirde yalnız 41 teslim edilirken 40'a ait reçete satırıyla tüketim denenmesini sına. Açık teslim formu
// sırasında reçetenin mamul bedeni veya 'Tüm Bedenler' kapsamının değiştirilmesini de sına … Hatalı işlemde hiçbir kayıt veya miktar
// değişmemeli."
// Kurulum: ASTAR (Siyah) ve TABAN (Siyah), her biri 100. Mamul reçetesi (Dikim): rb40 ASTAR 2 / çift (40), rb41 ASTAR 3 / çift (41),
// rball TABAN 1 / çift (Tüm Bedenler). İki emir: TB1 ve TB2, her biri 40 × 5 + 41 × 5, iş ustaya verilmiş (40 × 5 + 41 × 5).
//   1 · TB1: teslim formunda YALNIZ 41 × 5 → kabul; tüketim yalnız 41'in satırı (3 × 5) + Tüm Bedenler (1 × 5); 40'ın satırı düşmez.
//   2 · TB2: form açık, BAŞKA CİHAZ rb40'ın mamul bedenini 40 → 41 yapar (satır kimliği aynı); ekran yenilenmeden yalnız 41 teslim →
//       istemci eski reçeteyle rb40'ı atlar → sunucu reddeder (satır artık bu teslimde tüketilmeli); hiçbir kayıt / miktar değişmez.
//   3 · TB2: form açık, başka cihaz rball'ı "Tüm Bedenler" → 40 yapar; yalnız 41 teslim → istemci rball'ı 1 × 5 gönderir, satır artık
//       40'ın → sunucu reddeder; hiçbir şey değişmez.
//   3b · TB2: istemci rb40'ı 41 bilirken başka cihaz onu 40 yapar → istemci yalnız 41 teslimde rb40'ı (artık 40'ın satırı) gönderir →
//       sunucu reddeder (bulgunun ekrandan hâli).
//   4 · Sayfa yenilenir (güncel reçete) → aynı teslim kabul; tüketim güncel reçeteye göre.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr", DB = "b12_tbeden";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-dikim","ad":"Dikim","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-astar', 'ASTAR', 'Hammadde', 'Deri', 'Beden', 'desi', 910), ('h-taban', 'TABAN', 'Hammadde', 'Taban', 'Beden', 'çift', 911)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-astar', 'h-astar', 'r-siyah', null), ('v-taban', 'h-taban', 'r-siyah', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  for (const v of [["v-astar", "h-astar"], ["v-taban", "h-taban"]]) await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ($1, 'f-acilis', $2, $3, 100, 'Sayım', now())`, [`h-ac-${v[0]}`, v[0], v[1]]);
  const rs = (id, hid, had, mb, mik, birim) => ({ id, hammaddeUrunId: hid, hammaddeAd: had, renk: "Siyah", renkId: "r-siyah", beden: "Standart", mamulRenk: "Siyah", mamulBeden: mb, proses: "Dikim", miktar: mik, birim });
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([rs("rb40", "h-astar", "ASTAR", "40", 2, "desi"), rs("rb41", "h-astar", "ASTAR", "41", 3, "desi"), rs("rball", "h-taban", "TABAN", "Tüm Bedenler", 1, "çift")])]);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-ekr-Siyah-41', 'ekr-bot', 'r-siyah', 'b-41') on conflict do nothing`);
  for (const no of ["TB1", "TB2"]) { const id = `tb-${no.toLowerCase()}`;
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, $2, $2, 'ekr-bot', 'Dikim', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40","41":"b-41"}}'::jsonb, 'Siyah', 10, 'Ekran Bot', '[{"beden": "40", "miktar": 5}, {"beden": "41", "miktar": 5}]'::jsonb, $3::jsonb, '2026-11-28T08:00:00.000Z')`,
      [id, no, JSON.stringify([{ proses: "Dikim", sira: 1, verildiMi: true, tamamlandiMi: false, personelId: "ekr-usta" }])]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, 'Dikim', null, '{"40": 5, "41": 5}'::jsonb, 10, true, '2026-11-28T08:10:00.000Z', false, false, 0, '{}'::jsonb)`, [`${id}-a`, id]); }
  await c.query("commit");
  const mik = async () => Object.fromEntries((await c.query(`select v.id, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id in ('h-astar', 'h-taban') group by 1 order by 1`)).rows.map((x) => [x.id, x.m]));
  const sayim = async () => JSON.stringify((await c.query(`select (select count(*) from public.stk_fis)::int fis, (select count(*) from public.stk_hareket)::int hareket, (select count(*) from public.car_hareket)::int cari, (select count(*) from public.stk_varyant)::int varyant,
     (select md5(string_agg(to_jsonb(a)::text, '' order by id)) from public.uretim_atamalari a) atama, (select md5(string_agg(to_jsonb(u)::text, '' order by id)) from public.uretim u) uretim`)).rows[0]);
  const recete = async () => (await c.query(`select x ->> 'id' id, x ->> 'mamulBeden' mb from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'ekr-bot' order by 1`)).rows.map((r) => `${r.id}:${r.mb}`);
  const baskaCihaz = async (id, mb) => { await c.query(`update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = $1 then x || jsonb_build_object('mamulBeden', $2::text) else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'ekr-bot'`, [id, mb]); };
  const istekler = [];
  const a = await ekranAc(DB, { mudahale: async (s) => { s.on("request", (r) => { if (!["GET", "HEAD", "OPTIONS"].includes(r.method()) && /rest\/v1/.test(r.url())) { let g = null; try { g = JSON.parse(r.postData() || "null"); } catch (e) { /* */ } istekler.push({ m: r.method(), yol: r.url().split("/rest/v1/")[1].split("?")[0], g }); } }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-teslim-beden · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · reçete: ${JSON.stringify(await recete())}`);
  const gorulen = []; const izle = async (n = 14) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 500); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no, hedef) => { await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    for (let d = 0; d < 3 && !(await hedef().count()); d += 1) { await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); }
    if (!(await hedef().count())) yaz("  (kart açılamadı; ekranda: " + kisa(await s.evaluate(() => document.body.innerText), 600) + ")"); };
  const tuketim = (bas) => istekler.slice(bas).filter((x) => x.yol === "rpc/fis_kes").flatMap((x) => (((x.g || {}).p || {}).stok || {}).satirlar || []).filter((q) => q.receteSatirId)
    .map((q) => `${q.receteSatirId} ${q.miktar}`).sort();
  // Teslim formu: SAĞLAM satırında beden başına kutu (sütun başlığından beden adı)
  const formAc = async (no) => { await kartAc(no, () => s.locator("[data-teslim-al]:visible")); return s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]"); };
  const formDoldur = async (f, harita) => {
    const basliklar = await f.locator("tr").first().locator("th, td").allInnerTexts();
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    const n = await kutular.count(); const bedenler = basliklar.map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    for (let i = 0; i < n; i += 1) { const b = bedenler[i]; await kutular.nth(i).fill(String(harita[b] == null ? 0 : harita[b])); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); return `${n} kutu · bedenler ${JSON.stringify(bedenler)}`;
  };
  const teslimEt = async (f) => { await f.locator("[data-teslim-al]").first().click().catch(async () => { await s.locator("[data-teslim-al]:visible").first().click(); }); await izle(16); return gorulen.join(" ‖ "); };
  const m0 = await mik(); yaz(`  başlangıç: ${JSON.stringify(m0)}`);

  yaz(`\n■ 1 · TB1: teslim formunda YALNIZ 41 × 5 (iş 40 × 5 + 41 × 5)`);
  let b = istekler.length; let f = await formAc("TB1"); yaz(`  form: ${await formDoldur(f, { 40: 0, 41: 5 })}`);
  let t1 = await teslimEt(f); const m1 = await mik();
  const at1 = (await c.query(`select id, tamamlandi_mi t, beden_miktarlari b from public.uretim_atamalari where uretim_id = 'tb-tb1' order by id`)).rows.map((x) => `${x.t ? "teslim" : "açık"} ${JSON.stringify(x.b)}`).sort();
  yaz(`  giden reçete bağlı tüketim: ${JSON.stringify(tuketim(b))} · bildirim: ${kisa(t1, 240)}`); yaz(`  sunucu: atamalar ${JSON.stringify(at1)} · miktarlar ${JSON.stringify(m1)}`);
  k_("1 · yalnız 41 teslimi kabul; tüketim yalnız 41'in satırı (rb41 3 × 5) + Tüm Bedenler (rball 1 × 5); 40'ın satırı (rb40) DÜŞMEDİ; kalan 40 × 5 açık iş", [tuketim(b), m1, at1],
     [["rb41 -15", "rball -5"], { "v-astar": 85, "v-taban": 95 }, ["açık {\"40\":5}", "teslim {\"41\":5}"]]);

  yaz(`\n■ 2 · TB2: form AÇIK; başka cihaz rb40'ın mamul bedenini 40 → 41 yapar (satır kimliği aynı); ekran yenilenmeden yalnız 41 teslim`);
  // Önceki kartın açık kalan formu karışmasın: sayfa ÖNCE yenilenir (reçete henüz değişmedi), form açılır, SONRA başka cihaz değiştirir.
  await yenile(s); await s.waitForTimeout(1500);
  f = await formAc("TB2"); yaz(`  form: ${await formDoldur(f, { 40: 0, 41: 5 })}`);
  await baskaCihaz("rb40", "41"); yaz(`  sunucudaki reçete (başka cihazdan sonra): ${JSON.stringify(await recete())}`);
  let s2 = await sayim(); let mm2 = await mik(); b = istekler.length;
  let t2 = await teslimEt(f);
  yaz(`  giden reçete bağlı tüketim: ${JSON.stringify(tuketim(b))} · bildirim: ${kisa(t2, 520)}`);
  k_("2 · istemci eski reçeteyle rb40'ı atladı; sunucu REDDETTİ (KR093 — satır artık bu teslimde tüketilmeli); fiş, hareket, cari, varyant, atama, üretim ve miktarlar AYNI",
     [tuketim(b), /KR093/.test(t2), s2 === (await sayim()), await mik()], [["rb41 -15", "rball -5"], true, true, mm2]);

  yaz(`\n■ 3 · TB2: ekran yenilenir (istemci artık rb40 = 41 biliyor), form AÇIK; başka cihaz rball'ı "Tüm Bedenler" → 40 yapar; yalnız 41 teslim`);
  await yenile(s); await s.waitForTimeout(1500); f = await formAc("TB2"); await formDoldur(f, { 40: 0, 41: 5 });
  await baskaCihaz("rball", "40"); yaz(`  sunucudaki reçete: ${JSON.stringify(await recete())}`);
  s2 = await sayim(); mm2 = await mik(); b = istekler.length;
  const t3 = await teslimEt(f);
  yaz(`  giden reçete bağlı tüketim: ${JSON.stringify(tuketim(b))} · bildirim: ${kisa(t3, 520)}`);
  // Sürüm 14 (KR096): rball 40'a çevrilince 41'in TABAN kapsamı kalmaz; kapsam denetimi miktar karşılaştırmasından (KR093) ÖNCE çalışır →
  // teslim yine REDDEDİLİR, kod KR096 ("TABAN" için "41" bedeninin satırı yok). Sürüm 13 ve öncesinde KR093.
  const rs3 = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  k_(`3 · istemci rball'ı 'Tüm Bedenler' sanıp 1 × 5 gönderdi; satır artık 40'ın — sunucu REDDETTİ (${rs3 >= 14 ? "KR096 — 41'in TABAN kapsamı yok" : "KR093"}); hiçbir kayıt ve miktar değişmedi`,
     [tuketim(b).includes("rball -5"), (rs3 >= 14 ? /KR096/.test(t3) && /"TABAN" için "41" bedeninin satırı yok/.test(t3) : /KR093/.test(t3) && /TABAN/.test(t3)), s2 === (await sayim()), await mik()], [true, true, true, mm2]);

  yaz(`\n■ 3b · TB2: ekran yenilenir (istemci: rb40 = 41, rball = Tüm Bedenler), form AÇIK; başka cihaz rb40'ı 41 → 40 yapar; yalnız 41 teslim`);
  await baskaCihaz("rball", "Tüm Bedenler"); await yenile(s); await s.waitForTimeout(1500); f = await formAc("TB2"); await formDoldur(f, { 40: 0, 41: 5 });
  await baskaCihaz("rb40", "40"); yaz(`  sunucudaki reçete: ${JSON.stringify(await recete())}`);
  s2 = await sayim(); mm2 = await mik(); b = istekler.length;
  const t3b = await teslimEt(f);
  yaz(`  giden reçete bağlı tüketim: ${JSON.stringify(tuketim(b))} · bildirim: ${kisa(t3b, 520)}`);
  k_("3b · BULGUNUN EKRANDAN HÂLİ: yalnız 41 teslim edilirken 40'a ait reçete satırıyla (rb40 2 × 5) tüketim gönderildi — sunucu REDDETTİ (KR093); hiçbir kayıt ve miktar değişmedi",
     [tuketim(b), /KR093/.test(t3b) && /bu teslimde tüketilemez/.test(t3b), s2 === (await sayim()), await mik()], [["rb40 -10", "rb41 -15", "rball -5"], true, true, mm2]);

  yaz(`\n■ 4 · sayfa yenilenir (güncel reçete: rb40 = 40, rb41 = 41, rball = Tüm Bedenler) → TB2 yalnız 41 × 5`);
  await yenile(s); await s.waitForTimeout(1500); f = await formAc("TB2"); await formDoldur(f, { 40: 0, 41: 5 }); b = istekler.length; const mm4 = await mik();
  const t4 = await teslimEt(f);
  yaz(`  giden reçete bağlı tüketim: ${JSON.stringify(tuketim(b))} · bildirim: ${kisa(t4, 240)} · miktarlar ${JSON.stringify(await mik())}`);
  k_("4 · güncel reçeteyle kabul: rb41 3 × 5 + rball 1 × 5; rb40 düşmedi", [tuketim(b), await mik()], [["rb41 -15", "rball -5"], { "v-astar": mm4["v-astar"] - 15, "v-taban": mm4["v-taban"] - 5 }]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-teslim-beden-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
