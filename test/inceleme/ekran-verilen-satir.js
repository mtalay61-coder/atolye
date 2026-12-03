#!/usr/bin/env node
// EKRAN · ELLE VERİLEN HAMMADDE HANGİ REÇETE SATIRINA BAĞLANIR (3 Aralık) — önce (1.744.110) / sonra (1.744.112), sunucu kayıtlarıyla.
// Canlı bulgu: Deneme Ürün 10006 — kutu kartı bedenli (36–40 aynı boy "AYAKKABI"), emir yalnız 40, iş verilirken kutu "verilen"e yazıldı;
// teslimde verilen toplam kartın İLK satırına (36) bağlandı → sunucu KR089 ("o beden emirde yok"). Kullanıcı: "Tek satır istemci düzeltmesini
// hazırla; R17 ve KR093 koruması değişmesin. Seçilen reçete satırı bu teslimde adedi olan, aynı hammadde/renk/boy anahtarına ait geçerli bir
// satır olsun … Kısmi teslimde verilen toplamın tamamı her teslimde yeniden düşmesin … iki teslimin toplam tüketimini, yeniden denemeyi ve geri
// almayı sunucu kayıtlarıyla ölç. Tek beden, birden fazla beden, farklı hammadde boyları ve elle artırılmış miktarı test et."
// Kurgu: Ekran Bot (Siyah), tek adım Kesim (son adım: mamul girer). Reçete Kesim:
//   KUTU  bedenli, 41 ve 40 satırı AYNI boy (AYAKKABI) → tek anahtar; reçete sırası 41, 40 (ilk satır 41 — canlı 36'nın eşi)
//   ASTAR bedenli, FARKLI boylar: 40 → B40, 41 → B41 → iki ayrı anahtar
//   BEZ   "Tüm Bedenler"
// Emirde kutu rengi seçili (New Diamond) → iş verilirken kutu da "verilen"e girer. İşler EKRANDAN verilir (İşi Ver; dokunulmayan hücre reçete
// kadar yazılır); elle artırılmış miktar ve "uygun satır yok" durumu doğrudan kayıtla kurulur (iş verme ekranının yazacağı biçimde).
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b12_vosyr17", DB = "b12_vsat";
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
// Beklenti KODDAN: satır seçimi düzeltilmiş mi
const YENI = fs.readFileSync(path.join(ISTEMCI, "src/079-uretim-teslim.jsx"), "utf8").includes("ELLE VERİLEN SATIR SEÇİMİ");
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
let agKes = false, kirpB41 = false;   // kirpB41: fis_kes isteğinden ASTAR/B41 (a41) satırı çıkarılır — "toplam ilk teslimde" kuralını sunucuda sınamak için
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-nd', 'New Diamond', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"New Diamond","id":"r-nd","barkodKodu":"62"}]'::jsonb) where id = 'tekil'`);
  // Ölçü kayıtları Tanımlar'daki ölçü listesinden eşitlenir (uygulama açılışta listede olmayanı PASİF yapar) — ikisine de yazılır.
  await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ('o-ayk', 'AYAKKABI', 'Boyut', true), ('o-b40', 'B40', 'Boyut', true), ('o-b41', 'B41', 'Boyut', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{bedenler}', (veri -> 'bedenler') || '[{"ad":"AYAKKABI","id":"o-ayk","tip":"Boyut","barkodKodu":"71"},{"ad":"B40","id":"o-b40","tip":"Boyut","barkodKodu":"72"},{"ad":"B41","id":"o-b41","tip":"Boyut","barkodKodu":"73"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.cariler (id, unvan, tip, ek) values ('vs-usta', 'Satir Usta', 'Personel', '{}'::jsonb)`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-kutu', 'KUTU', 'Hammadde', 'Ambalaj', 'Boyut', 'ad', 952),
    ('h-astar', 'ASTAR', 'Hammadde', 'Deri', 'Boyut', 'ad', 953), ('h-bez', 'BEZ', 'Hammadde', 'Kumaş', 'Standart', 'mt', 954)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-kutu', 'h-kutu', 'r-nd', 'o-ayk'), ('v-a40', 'h-astar', 'r-siyah', 'o-b40'),
    ('v-a41', 'h-astar', 'r-siyah', 'o-b41'), ('v-bez', 'h-bez', 'r-siyah', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('a1', 'f-acilis', 'v-kutu', 'h-kutu', 100, 'Sayım', now()),
    ('a2', 'f-acilis', 'v-a40', 'h-astar', 100, 'Sayım', now()), ('a3', 'f-acilis', 'v-a41', 'h-astar', 100, 'Sayım', now()), ('a4', 'f-acilis', 'v-bez', 'h-bez', 100, 'Sayım', now())`);
  const sat = (id, ek, h, had, renk, rid, beden, oid, mb, mbid, x) => ({ id, eklemeId: ek, hammaddeUrunId: h, hammaddeAd: had, renk, renkId: rid, beden, ...(oid ? { olcuId: oid } : {}),
    mamulRenk: "Siyah", mamulRenkId: "r-siyah", mamulBeden: mb, ...(mbid ? { mamulBedenId: mbid } : {}), proses: "Kesim", miktar: 1, birim: "ad", ...(x || {}) });
  const RECETE = [
    sat("k41", "e-k", "h-kutu", "KUTU", "New Diamond", "r-nd", "AYAKKABI", "o-ayk", "41", "b-41", { ambalajDegisken: true }),
    sat("k40", "e-k", "h-kutu", "KUTU", "New Diamond", "r-nd", "AYAKKABI", "o-ayk", "40", "b-40", { ambalajDegisken: true }),
    sat("a40", "e-a", "h-astar", "ASTAR", "Siyah", "r-siyah", "B40", "o-b40", "40", "b-40"),
    sat("a41", "e-a", "h-astar", "ASTAR", "Siyah", "r-siyah", "B41", "o-b41", "41", "b-41"),
    sat("bz", "e-b", "h-bez", "BEZ", "Siyah", "r-siyah", "Standart", null, "Tüm Bedenler", null, { birim: "mt" })];
  await c.query(`update public.urunler set proses_ucretleri = '{"Kesim":5}'::jsonb, recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify(RECETE)]);
  const V = (h, renk, boy, n, bek) => ({ [`${h}|${renk}|${boy}`]: { urunId: h, ad: h, renk, beden: boy, birim: "ad", beklenen: bek == null ? n : bek, verilen: n } });
  // [no, bedenler, doğrudan atama verileni (null = ekrandan verilecek)]
  const URETIM = [["T1", { 40: 2 }, null], ["T2", { 40: 1, 41: 1 }, null], ["T3", { 40: 1, 41: 1 }, null],
    ["T4", { 40: 2 }, { ...V("h-kutu", "New Diamond", "AYAKKABI", 3, 2), ...V("h-astar", "Siyah", "B40", 2), ...V("h-bez", "Siyah", "Standart", 2) }],
    ["T5", { 40: 2 }, null], ["T8", { 40: 1, 41: 1 }, null], ["T9", { 40: 1, 41: 1 }, null], ["T6", { 40: 2 }, { ...V("h-kutu", "New Diamond", "AYAKKABI", 2), ...V("h-astar", "Siyah", "B41", 2), ...V("h-bez", "Siyah", "Standart", 2) }]];
  for (const [no, bd, ver] of URETIM) { const id = `vs-${no.toLowerCase()}`;
    const bm = Object.entries(bd).map(([b, m]) => ({ beden: b, miktar: m })); const top = Object.values(bd).reduce((t, m) => t + m, 0);
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu, ambalaj)
      values ($1, $2, $2, 'ekr-bot', 'Kesim', $6::jsonb, 'Siyah', $3, 'Ekran Bot', $4::jsonb, $5::jsonb, '2026-12-03T08:00:00.000Z', '{"renk":"New Diamond"}'::jsonb)`,
      // olcuIdleri YALNIZ emrin bedenleri (uygulama emri böyle kurar; sunucunun "o beden emirde yok" — KR089 — denetimi bu listeye bakar)
      [id, no, top, JSON.stringify(bm), JSON.stringify([{ proses: "Kesim", sira: 1, verildiMi: !!ver, tamamlandiMi: false }]),
       JSON.stringify({ renkId: "r-siyah", olcuIdleri: Object.fromEntries(Object.keys(bd).map((b) => [b, `b-${b}`])) })]);
    if (ver) await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, barkod, ek)
      values ($1, $2, 'Kesim', 'vs-usta', $3::jsonb, $4, true, now(), false, false, 0, $5, $6::jsonb)`, [`${id}-a`, id, JSON.stringify(bd), top, no, JSON.stringify({ verilenHammaddeler: ver })]); }
  await c.query("commit");

  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const a = await ekranAc(DB, { mudahale: async (s) => { await s.route("**/rpc/fis_kes**", (r) => {
    if (agKes) return r.abort("failed");
    if (!kirpB41) return r.fallback();
    const g = JSON.parse(r.request().postData() || "{}"); const y_ = g.p || g;   // rpc gövdesi { p: yük } ya da yük
    const st = y_.stok || {}; st.satirlar = (st.satirlar || []).filter((x) => x.receteSatirId !== "a41");
    return r.fallback({ postData: JSON.stringify(g) }); }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-verilen-satir · istemci ${SURUM} (satır seçimi ${YENI ? "DÜZELTİLMİŞ" : "eski — anahtarın ilk satırı"}) · Paket R sürüm ${RS} · şablon ${SABLON}`);
  const gorulen = []; const izle = async (n = 12) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const isiVer = async (no) => { await kartAc(no);
    await s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }).last().selectOption("vs-usta");
    await s.waitForTimeout(300); await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3000); };
  const teslim = async (no, adetler) => { await kartAc(no);
    const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "(teslim formu yok)";
    const f = dug.locator("xpath=ancestor::div[.//table][1]");
    const basliklar = (await f.locator("tr").first().locator("th, td").allInnerTexts()).map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { await kutular.nth(i).fill(String(adetler[basliklar[i]] || 0)); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await dug.click(); await izle(12); return gorulen.join(" ‖ ") || "(ileti yok)"; };
  const geriAl = async (no) => { await kartAc(no);
    const dug = () => s.locator('button[title^="Yanlış personele verilip teslim"]:visible, button[title^="Bu atamayı geri alır"]:visible');
    const detay = () => s.locator(':text-is("detay / geri al"):visible');
    if (!(await dug().count()) && (await detay().count())) { await detay().last().click().catch(() => {}); await s.waitForTimeout(1200); }
    if (!(await dug().count())) return "Geri Al düğmesi bulunamadı";
    await dug().last().click(); await s.waitForTimeout(800);
    const ev = s.locator("[data-evet-temizle]:visible, [data-onay-evet]:visible").first(); if (await ev.count()) await ev.click().catch(() => {});
    await izle(10); return gorulen.join(" ‖ "); };
  // SUNUCU KAYDI: bu üretimin geçerli fiş satırları (hammadde · boy · miktar · bağlı reçete satırı), fiş sayısı (iptal dahil), atama durumu, verilen anahtarları
  const kayit = async (no) => { const id = `vs-${no.toLowerCase()}`;
    const st = (await c.query(`select coalesce(string_agg(x, ' + ' order by x), '-') s from (select p.ad || '/' || coalesce(o.ad, '-') || ' ' || sum(h.miktar)::float || '@' || coalesce(h.ek ->> 'receteSatirId', 'bağsız') x
        from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id join public.urunler p on p.id = h.urun_id left join public.stk_varyant v on v.id = h.varyant_id left join public.stk_olcu o on o.id = v.olcu_id
       where f.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by p.ad, o.ad, h.ek ->> 'receteSatirId') t`, [id])).rows[0].s;
    const n = (await c.query(`select (select count(*) from public.stk_fis where uretim_id = $1 and not coalesce(iptal, false))::int g, (select count(*) from public.stk_fis where uretim_id = $1)::int t,
        (select count(*) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false))::int sat,
        (select count(*) filter (where tamamlandi_mi) || '/' || count(*) from public.uretim_atamalari where uretim_id = $1) at,
        (select coalesce(string_agg(k, ',' order by k), '') from public.uretim_atamalari a, jsonb_object_keys(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) k where a.uretim_id = $1) ver,
        (select coalesce(sum(tutar), 0) from public.car_hareket where uretim_id = $1 and not coalesce(iptal, false))::float cari`, [id])).rows[0];
    return { st, fis: `${n.g}/${n.t}`, sat: n.sat, at: n.at, ver: n.ver, cari: n.cari }; };
  const hepsi = async () => JSON.stringify((await c.query(`select h.varyant_id, sum(h.miktar)::float m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by 1 order by 1`)).rows);

  yaz(`\n■ T1 · TEK BEDEN (40 × 2), iş ekrandan verilir; KUTU satırları 41, 40 (aynı boy) — ilk satır 41, emirde 41 YOK`);
  await isiVer("T1"); let o = await kayit("T1"); yaz(`  verilen anahtarları: ${o.ver}`);
  let t = await teslim("T1", { 40: 2 }); let n = await kayit("T1"); yaz(`  teslim: ${kisa(t, 220)}`); yaz(`  sunucuda: ${n.st} · fiş ${n.fis} · satır ${n.sat} · iş ${n.at} · cari ${n.cari}`);
  if (YENI) k_("T1 · SONRA: kabul — KUTU −2 TEK satır, 40'ın satırına (k40) bağlı; ASTAR/B40 −2 (a40); BEZ −2; mamul +2; tek fiş", [n.st, n.fis, n.sat], ["ASTAR/B40 -2@a40 + BEZ/- -2@bz + Ekran Bot/40 2@bağsız + KUTU/AYAKKABI -2@k40", "1/1", 4]);
  else k_("T1 · ÖNCE: KR089 (verilen kutu ilk satıra — 41 — bağlandı, emirde 41 yok); hiçbir şey yazılmadı", [/KR089/.test(t), n.st, n.fis], [true, "-", "0/0"]);

  yaz(`\n■ T2 · ÇOK BEDEN (40 × 1 + 41 × 1), iş ekrandan; ASTAR farklı boylar (B40, B41)`);
  await isiVer("T2"); o = await kayit("T2"); yaz(`  verilen anahtarları: ${o.ver}`);
  t = await teslim("T2", { 40: 1, 41: 1 }); n = await kayit("T2"); yaz(`  teslim: ${kisa(t, 200)}`); yaz(`  sunucuda: ${n.st} · fiş ${n.fis} · satır ${n.sat} · iş ${n.at}`);
  k_("T2 · kabul: KUTU −2 TEK satır (anahtarın bu teslimde adedi olan ilk satırı k41); ASTAR/B40 −1 (a40) + ASTAR/B41 −1 (a41) ayrı anahtar; BEZ −2; tek fiş",
    [n.st, n.fis, n.sat], ["ASTAR/B40 -1@a40 + ASTAR/B41 -1@a41 + BEZ/- -2@bz + Ekran Bot/40 1@bağsız + Ekran Bot/41 1@bağsız + KUTU/AYAKKABI -2@k41", "1/1", 6]);

  yaz(`\n■ T3 · KISMİ teslim: önce yalnız 40 × 1, sonra kalan 41 × 1 (iş ekrandan)`);
  await isiVer("T3"); t = await teslim("T3", { 40: 1, 41: 0 }); let n1 = await kayit("T3"); yaz(`  1. teslim: ${kisa(t, 200)}`); yaz(`  sunucuda: ${n1.st} · fiş ${n1.fis} · iş ${n1.at}`);
  k_(`T3a · 1. teslim: elle verilen toplamların TAMAMI bu teslimde, birer satır: KUTU −2 ${YENI ? "(k40 — bu teslimde adedi olan)" : "(k41 — ilk satır; 41 emirde olduğu için sunucu kabul eder)"}; ASTAR/B40 −1; ASTAR/B41 −1 (41 bu teslimde yok — ${YENI ? "işin bedeni olduğu için ikinci basamakla a41" : "ilk satır a41"}); BEZ −2; mamul +1`,
    [n1.st, n1.fis], [`ASTAR/B40 -1@a40 + ASTAR/B41 -1@a41 + BEZ/- -2@bz + Ekran Bot/40 1@bağsız + KUTU/AYAKKABI -2@${YENI ? "k40" : "k41"}`, "1/1"]);
  t = await teslim("T3", { 41: 1 }); n = await kayit("T3"); yaz(`  2. teslim: ${kisa(t, 200)}`); yaz(`  sunucuda: ${n.st} · fiş ${n.fis} · iş ${n.at}`);
  k_("T3b · 2. teslim: hammadde YENİDEN düşmez (anahtarlar düşüldü), yalnız mamul +1; iki teslimin toplamı = tam teslim (KUTU −2, ASTAR −1/−1, BEZ −2, mamul +2); 2 fiş",
    [n.st, n.fis, n.at], [n1.st.replace("Ekran Bot/40 1@bağsız", "Ekran Bot/40 1@bağsız + Ekran Bot/41 1@bağsız"), "2/2", "2/2"]);

  yaz(`\n■ T4 · ELLE ARTIRILMIŞ: iş verilirken KUTU 3 verildi (reçete 2), 40 × 2`);
  t = await teslim("T4", { 40: 2 }); n = await kayit("T4"); yaz(`  teslim: ${kisa(t, 220)}`); yaz(`  sunucuda: ${n.st} · fiş ${n.fis}`);
  if (YENI) k_("T4 · SONRA: kabul — KUTU −3 TEK satır (k40), fazlalık bölünmez; kullanılmayan 1 \"artan\" olarak bağsız +1 satırla stoğa döner (net −2; mevcut artan hesabı); ASTAR/B40 −2; BEZ −2", [n.st, n.fis], ["ASTAR/B40 -2@a40 + BEZ/- -2@bz + Ekran Bot/40 2@bağsız + KUTU/AYAKKABI -3@k40 + KUTU/AYAKKABI 1@bağsız", "1/1"]);
  else k_("T4 · ÖNCE: KR089 (−3 ilk satıra, 41)", [/KR089/.test(t), n.fis], [true, "0/0"]);

  yaz(`\n■ T5 · BAĞLANTI HATASI → yeniden deneme (40 × 2, iş ekrandan)`);
  await isiVer("T5"); agKes = true; const h0 = await hepsi(); t = await teslim("T5", { 40: 2 }); agKes = false; n = await kayit("T5"); yaz(`  1. deneme: ${kisa(t, 200)}`);
  k_("T5a · bağlantı hatasında hiçbir şey yazılmadı (fiş 0, stok aynı)", [n.fis, (await hepsi()) === h0], ["0/0", true]);
  t = await teslim("T5", { 40: 2 }); n = await kayit("T5"); yaz(`  2. deneme: ${kisa(t, 200)}`); yaz(`  sunucuda: ${n.st} · fiş ${n.fis}`);
  if (YENI) k_("T5b · yeniden deneme: TEK teslim — KUTU −2 (k40), tek fiş", [n.st, n.fis, n.sat], ["ASTAR/B40 -2@a40 + BEZ/- -2@bz + Ekran Bot/40 2@bağsız + KUTU/AYAKKABI -2@k40", "1/1", 4]);
  else k_("T5b · ÖNCE: yeniden denemede de KR089", [/KR089/.test(t), n.fis], [true, "0/0"]);

  // VARYANT DÖKÜMÜ: bu üretimin geçerli hareketleri varyant başına toplam + bağlı reçete satırları
  const varyant = async (no) => (await c.query(`select coalesce(string_agg(x, ' · ' order by x), '(hareket yok)') s from (
      select coalesce(p.ad, h.urun_id) || '/' || coalesce(o.ad, '-') || ' ' || sum(h.miktar)::float || ' [' || string_agg(distinct coalesce(h.ek ->> 'receteSatirId', 'bağsız'), ',') || ']' x
        from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id left join public.urunler p on p.id = h.urun_id left join public.stk_varyant v on v.id = h.varyant_id left join public.stk_olcu o on o.id = v.olcu_id
       where f.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by p.ad, h.urun_id, o.ad) t`, [`vs-${no.toLowerCase()}`])).rows[0].s;
  const fisSay = async (no) => (await c.query(`select count(*) filter (where not coalesce(iptal, false)) || '/' || count(*) n from public.stk_fis where uretim_id = $1`, [`vs-${no.toLowerCase()}`])).rows[0].n;

  yaz(`\n■ T9 · SUNUCU KURALI: elle verilen toplam işin İLK tesliminde (bu teslimde o bedeni olmasa da) — B41 satırı istekten çıkarılırsa`);
  await isiVer("T9"); kirpB41 = true; const h9 = await hepsi(); t = await teslim("T9", { 40: 1, 41: 0 }); kirpB41 = false;
  yaz(`  1. teslim (40 × 1, ASTAR/B41 satırı istekten ÇIKARILDI): ${kisa(t, 260)}`);
  k_("T9a · sunucu REDDETTİ (KR093 — elle verilen B41 toplamı bu teslimde tek satırda bekleniyordu); hiçbir şey yazılmadı", [/KR093/.test(t), await fisSay("T9"), (await hepsi()) === h9], [true, "0/0", true]);
  t = await teslim("T9", { 40: 1, 41: 0 }); yaz(`  aynı teslim, satır çıkarılmadan: ${kisa(t, 200)}`); yaz(`  varyantlar: ${await varyant("T9")}`);
  k_("T9b · kabul; B41 toplamı (−1) a41'e bağlı, 41 bu teslimde yok", /ASTAR\/B41 -1 \[a41\]/.test(await varyant("T9")), true);

  yaz(`\n■ T8 · FARKLI BOYLU İKİ BEDEN AYRI AYRI: 40 sonra 41; ikinci teslimde bağlantı hatası + yeniden deneme; iki geri alma`);
  await isiVer("T8");
  t = await teslim("T8", { 40: 1, 41: 0 }); const v8a = await varyant("T8"); yaz(`  1. teslim (40): ${kisa(t, 160)}`); yaz(`    varyantlar: ${v8a} · fiş ${await fisSay("T8")}`);
  k_(`T8a · 1. teslim: KUTU −2 [${YENI ? "k40" : "k41"}], ASTAR/B40 −1 [a40], ASTAR/B41 −1 [a41] (41 teslim edilmedi — sunucu kuralı), BEZ −2 [bz], mamul 40 +1`, v8a,
    `ASTAR/B40 -1 [a40] · ASTAR/B41 -1 [a41] · BEZ/- -2 [bz] · Ekran Bot/40 1 [bağsız] · KUTU/AYAKKABI -2 [${YENI ? "k40" : "k41"}]`);
  agKes = true; t = await teslim("T8", { 41: 1 }); agKes = false; yaz(`  2. teslim (41) bağlantı hatası: ${kisa(t, 140)}`);
  k_("T8b · bağlantı hatası: varyantlar ve fiş 1. teslimdeki gibi", [await varyant("T8"), await fisSay("T8")], [v8a, "1/1"]);
  t = await teslim("T8", { 41: 1 }); const v8c = await varyant("T8"); yaz(`  2. teslim yeniden: ${kisa(t, 140)}`); yaz(`    varyantlar: ${v8c} · fiş ${await fisSay("T8")}`);
  k_("T8c · yeniden deneme: hammadde YENİDEN düşmedi (toplamlar aynı), yalnız mamul 41 +1; 2 geçerli fiş", [v8c, await fisSay("T8")], [v8a.replace("Ekran Bot/40 1 [bağsız]", "Ekran Bot/40 1 [bağsız] · Ekran Bot/41 1 [bağsız]"), "2/2"]);
  t = await geriAl("T8"); const v8d = await varyant("T8"); yaz(`  geri al (son teslim): ${kisa(t, 140)}`); yaz(`    varyantlar: ${v8d} · fiş ${await fisSay("T8")}`);
  k_("T8d · 2. teslim geri alındı: 1. teslimin durumuna döndü (mamul 41 0), fiş 1 geçerli / 2", [v8d, await fisSay("T8")], [v8a, "1/2"]);
  t = await geriAl("T8"); const v8e = await varyant("T8"); yaz(`  geri al (ilk teslim): ${kisa(t, 140)}`); yaz(`    varyantlar: ${v8e} · fiş ${await fisSay("T8")}`);
  k_("T8e · 1. teslim de geri alındı: geçerli hareket yok, iki fiş İPTAL olarak duruyor", [v8e, await fisSay("T8")], ["(hareket yok)", "0/2"]);

  yaz(`\n■ T6 · UYGUN SATIR YOK: iş 40 × 2, verilende ASTAR/B41 (41'in boyu) — reçete iş verildikten sonra değişmiş gibi`);
  const h6 = await hepsi(); t = await teslim("T6", { 40: 2 }); n = await kayit("T6"); yaz(`  teslim: ${kisa(t, 300)}`);
  if (YENI) k_("T6 · SONRA: istemci açıklayıcı iletiyle durdu ('… bu işin bedenlerinden hiçbirinin reçete satırına bağlanamıyor …'); hiçbir şey yazılmadı", [/işin bedenlerinden hiçbirinin reçete satırına bağlanamıyor/.test(t), n.fis, (await hepsi()) === h6], [true, "0/0", true]);
  else k_("T6 · ÖNCE: sunucu KR089 (B41 toplamı a41'e bağlandı); hiçbir şey yazılmadı", [/KR089/.test(t), n.fis, (await hepsi()) === h6], [true, "0/0", true]);

  yaz(`\n■ T7 · GERİ ALMA (T2'nin teslimi)`);
  const h7 = await kayit("T2"); t = await geriAl("T2"); n = await kayit("T2"); yaz(`  geri al: ${kisa(t, 200)}`); yaz(`  sunucuda: ${n.st} · fiş ${n.fis} · iş ${n.at}`);
  k_("T7 · fiş duruyor ama İPTAL (geçerli 0 / toplam 1), geçerli satır yok, iş yeniden açık", [n.fis, n.st, n.at, h7.fis], ["0/1", "-", "0/1", "1/1"]);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-verilen-satir-${SURUM}-r${RS}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
