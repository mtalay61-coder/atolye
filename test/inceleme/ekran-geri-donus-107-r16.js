#!/usr/bin/env node
// EKRAN · GERİ DÖNÜŞ UYUMU: istemci 1.744.107 (= 1.744.98 kodu) × Paket R sürüm 16, ardından R15'e iniş (2 Aralık).
// Kullanıcı: "1.744.107 × R16 birleşimini yerelde ekran testiyle ölç; kodu değiştirme. Normal teslim, kutu seçilmemiş teslim, 'kullanılmaz'
// satırlı üretim ve eski teslimi geri alma durumlarını kapsa. Retlerde stok, cari ve atamanın değişmediğini doğrula. … R16 döneminde kaydedilmiş
// 'Kutusuz' ve 'kullanılmaz' seçimlerinin R15'e inişten sonra nasıl davranacağını da doğrula."
// Çalıştırma: ISTEMCI_DIZIN = 1.744.107 çalışma ağacı (test/test.html o sürümden), EKRAN_SABLON = R16 şablonu. Kurgu (R16 döneminde
// 1.744.106 ile oluşmuş gibi, doğrudan kayıt): Ekran Bot reçetesi Kesim → DERİ; Dikim → DENEME HAMMADDE (Siyah: Bej; Taba: "bu renkte
// kullanılmaz"); Paket → KUTU (değişken ambalaj, reçete varsayılanı Kraft). İşçilik: Kesim 10, Dikim 5, Paket 3 / adet → fasoncu cari.
//   R16 · A1 normal teslim (Kesim)                 A2 kutu seçilmemiş Paket teslimi      A3 R16'da kaydedilmiş "Kutusuz" Paket teslimi
//         A4 kutu rengi seçilmiş Paket teslimi       A5 "kullanılmaz" satırlı Dikim teslimi A6 eski teslimi (A1) geri alma
//         A7 "kullanılmaz" satırlı ürünle yeni üretim açma
//   R15'e iniş (R15 78-r-uygula.sql) · B1 kutu seçilmemiş Paket · B2 "Kutusuz" kaydı · B3 "kullanılmaz" satırlı Dikim
const fs = require("fs"), path = require("path"), cp = require("child_process");
const { ekranAc, toastlar, yenile, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN;
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr16", DB = "b12_gd107";
const R15_DOSYA = process.env.R15_DOSYA;   // R15 78-r-uygula.sql (5834330)
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const TABA = "srenk-b0f70f1be079";
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-dikim","ad":"Dikim","sira":2},{"id":"p-paket","ad":"Paket","sira":3}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-bej', 'Bej', 'renk', true), ('r-kraft', 'Kraft', 'renk', true), ('r-nd', 'New Diamond', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"Bej","id":"r-bej","barkodKodu":"13"},{"ad":"Kraft","id":"r-kraft","barkodKodu":"61"},{"ad":"New Diamond","id":"r-nd","barkodKodu":"62"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.cariler (id, unvan, tip, ek) values ('ekr-fason', 'Ekran Fason', 'Tedarikçi', '{}'::jsonb)`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Standart', 'ad', 950),
    ('h-dh', 'DENEME HAMMADDE', 'Hammadde', 'Deri', 'Standart', 'ad', 951), ('h-kutu', 'KUTU', 'Hammadde', 'Ambalaj', 'Standart', 'ad', 952)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-deri', 'h-deri', 'r-siyah', null), ('v-dh-bej', 'h-dh', 'r-bej', null), ('v-dh-rs', 'h-dh', null, null),
    ('v-kraft', 'h-kutu', 'r-kraft', null), ('v-nd', 'h-kutu', 'r-nd', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('a1', 'f-acilis', 'v-deri', 'h-deri', 100, 'Sayım', now()),
    ('a2', 'f-acilis', 'v-dh-bej', 'h-dh', 100, 'Sayım', now()), ('a3', 'f-acilis', 'v-dh-rs', 'h-dh', 100, 'Sayım', now()), ('a4', 'f-acilis', 'v-kraft', 'h-kutu', 100, 'Sayım', now()), ('a5', 'f-acilis', 'v-nd', 'h-kutu', 100, 'Sayım', now())`);
  const sat = (id, eklemeId, h, had, proses, mr, mrid, renk, rid, ek) => ({ id, eklemeId, hammaddeUrunId: h, hammaddeAd: had, renk, ...(rid ? { renkId: rid } : {}), beden: "Standart", mamulRenk: mr, mamulRenkId: mrid,
    mamulBeden: "Tüm Bedenler", proses, miktar: 1, birim: "ad", ...(ek || {}) });
  await c.query(`update public.urunler set proses_ucretleri = '{"Kesim":10,"Dikim":5,"Paket":3}'::jsonb, recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([
    sat("d-s", "e-d", "h-deri", "DERİ", "Kesim", "Siyah", "r-siyah", "Siyah", "r-siyah"), sat("d-t", "e-d", "h-deri", "DERİ", "Kesim", "Taba", TABA, "Siyah", "r-siyah"),
    sat("h-s", "e-h", "h-dh", "DENEME HAMMADDE", "Dikim", "Siyah", "r-siyah", "Bej", "r-bej"), sat("h-t", "e-h", "h-dh", "DENEME HAMMADDE", "Dikim", "Taba", TABA, "", null, { miktar: 0, kullanilmaz: true }),
    sat("k-s", "e-k", "h-kutu", "KUTU", "Paket", "Siyah", "r-siyah", "Kraft", "r-kraft", { ambalajDegisken: true }), sat("k-t", "e-k", "h-kutu", "KUTU", "Paket", "Taba", TABA, "Kraft", "r-kraft", { ambalajDegisken: true })])]);
  // Üretimler: her birinde TEK açık iş (teslim formu belirsiz olmasın). Adımlar Kesim, Dikim, Paket; açık iş verilmiş, öncekiler tamamlanmış.
  const URETIM = [["GA", "Siyah", "r-siyah", "Kesim", null], ["GN", "Siyah", "r-siyah", "Paket", null], ["GK", "Siyah", "r-siyah", "Paket", { kutusuz: true }],
    ["GR", "Siyah", "r-siyah", "Paket", { renk: "New Diamond" }], ["GT", "Taba", TABA, "Dikim", null], ["GT2", "Taba", TABA, "Dikim", null]];
  const SIRA = { Kesim: 1, Dikim: 2, Paket: 3 };
  for (const [no, renk, rid, adim, amb] of URETIM) { const id = `gd-${no.toLowerCase()}`;
    const pi = ["Kesim", "Dikim", "Paket"].map((p) => ({ proses: p, sira: SIRA[p], verildiMi: SIRA[p] <= SIRA[adim], tamamlandiMi: SIRA[p] < SIRA[adim], personelId: "ekr-fason" }));
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu, ambalaj)
      values ($1, $2, $2, 'ekr-bot', $3, $4::jsonb, $5, 2, 'Ekran Bot', '[{"beden":"40","miktar":2}]'::jsonb, $6::jsonb, '2026-12-02T08:00:00.000Z', $7::jsonb)`,
      [id, no, adim, JSON.stringify({ renkId: rid, olcuIdleri: { 40: "b-40" } }), renk, JSON.stringify(pi), amb ? JSON.stringify(amb) : null]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, $3, 'ekr-fason', '{"40": 2}'::jsonb, 2, true, now(), false, false, 0, '{}'::jsonb)`, [`${id}-a`, id, adim]); }
  await c.query("commit");

  const RS = async () => Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-geri-donus-107-r16 · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${await RS()}`);
  const gorulen = []; const izle = async (n = 14) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const teslim = async (no) => { await kartAc(no);
    const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
    if (!(await f.count())) return "(teslim formu yok)";
    const basliklar = (await f.locator("tr").first().locator("th, td").allInnerTexts()).map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { await kutular.nth(i).fill(basliklar[i] === "40" ? "2" : "0"); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await izle(14); return gorulen.join(" ‖ "); };
  const geriAl = async (no) => { await kartAc(no);
    const dug = () => s.locator('button[title^="Yanlış personele verilip teslim"]:visible, button[title^="Bu atamayı geri alır"]:visible');
    const detay = () => s.locator(':text-is("detay / geri al"):visible');
    if (!(await dug().count()) && (await detay().count())) { await detay().first().click().catch(() => {}); await s.waitForTimeout(1200); }
    if (!(await dug().count())) return "Geri Al düğmesi bulunamadı";
    await dug().last().click(); await s.waitForTimeout(800);
    const ev = s.locator("[data-evet-temizle]:visible, [data-onay-evet]:visible").first(); if (await ev.count()) await ev.click().catch(() => {});
    await izle(12); return gorulen.join(" ‖ "); };
  // DURUM: stok (geçerli hareket toplamı, varyant başına), cari (fasoncu: geçerli satır sayısı + tutar), atama, fiş sayısı.
  const durum = async (no) => {
    const st = Object.fromEntries((await c.query(`select h.varyant_id v, sum(h.miktar)::float m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
        where not coalesce(h.iptal, false) and not coalesce(f.iptal, false) and (h.urun_id in ('h-deri','h-dh','h-kutu') or h.urun_id = 'ekr-bot') group by 1 order by 1`)).rows.map((x) => [x.v, x.m]));
    const ca = (await c.query(`select count(*)::int n, coalesce(sum(tutar), 0)::float t from public.car_hareket where cari_id = 'ekr-fason' and not coalesce(iptal, false)`)).rows[0];
    const at = no ? (await c.query(`select tamamlandi_mi t, md5(to_jsonb(a)::text) h from public.uretim_atamalari a where id = $1`, [`gd-${no.toLowerCase()}-a`])).rows[0] : null;
    const fs_ = Number((await c.query(`select count(*) n from public.stk_fis`)).rows[0].n);
    return { stok: st, cari: `${ca.n} satır · ${ca.t}`, atama: at ? `${at.t}|${at.h}` : null, fis: fs_ }; };
  const fark = (o, s2, v) => (s2.stok[v] || 0) - (o.stok[v] || 0);
  const mamul = (o, s2) => Object.keys(s2.stok).filter((v) => v.startsWith("vry-")).reduce((t, v) => t + fark(o, s2, v), 0);

  yaz(`\n══ R16 (${await RS()}) × istemci ${surum()} ══`);
  yaz(`\n■ A1 · normal teslim: GA Kesim 40 × 2 (DERİ 1/adet, işçilik 10/adet)`);
  let o = await durum("GA"); let t = await teslim("GA"); let n = await durum("GA"); yaz(`  teslim: ${kisa(t, 200)}`);
  k_("A1 · kabul: DERİ −2, mamul 0 (son adım değil), fasoncu cari +20, iş teslim alındı", [fark(o, n, "v-deri"), n.cari, n.atama.split("|")[0]], [-2, "1 satır · 20", "true"]);
  const a1Cari = n.cari;

  yaz(`\n■ A2 · kutu SEÇİLMEMİŞ: GN Paket 40 × 2 (1.744.107 kutu seçici göstermez; reçete varsayılanı Kraft'ı gönderir)`);
  o = await durum("GN"); t = await teslim("GN"); n = await durum("GN"); yaz(`  teslim: ${kisa(t, 260)}`);
  k_("A2 · REDDEDİLDİ (KR099): stok, cari, atama, fiş AYNI; ekranda neden", [/KR099/.test(t), JSON.stringify(n.stok) === JSON.stringify(o.stok), n.cari === o.cari, n.atama === o.atama, n.fis === o.fis], [true, true, true, true, true]);

  yaz(`\n■ A3 · R16 döneminde kaydedilmiş "Kutusuz": GK Paket 40 × 2 (1.744.107 kutusuzu tanımaz, Kraft tüketimi gönderir)`);
  o = await durum("GK"); t = await teslim("GK"); n = await durum("GK"); yaz(`  teslim: ${kisa(t, 260)}`);
  k_("A3 · REDDEDİLDİ (KR093: kutusuz emre kutu tüketimi): stok, cari, atama, fiş AYNI", [/KR093/.test(t), JSON.stringify(n.stok) === JSON.stringify(o.stok), n.cari === o.cari, n.atama === o.atama, n.fis === o.fis], [true, true, true, true, true]);

  yaz(`\n■ A4 · kutu rengi SEÇİLMİŞ: GR Paket 40 × 2 (ambalaj New Diamond)`);
  o = await durum("GR"); t = await teslim("GR"); n = await durum("GR"); yaz(`  teslim: ${kisa(t, 200)}`);
  k_("A4 · kabul: New Diamond −2, Kraft 0, mamul +2, cari +6", [fark(o, n, "v-nd"), fark(o, n, "v-kraft"), mamul(o, n), Number(n.cari.split("· ")[1]) - Number(o.cari.split("· ")[1]), n.atama.split("|")[0]], [-2, 0, 2, 6, "true"]);

  yaz(`\n■ A5 · "kullanılmaz" satırlı üretim: GT (Taba) Dikim 40 × 2 — DENEME HAMMADDE Taba'da kullanılmaz`);
  o = await durum("GT"); t = await teslim("GT"); n = await durum("GT"); yaz(`  teslim: ${kisa(t, 200)}`);
  k_("A5 · kabul: DENEME HAMMADDE hiç düşmez (Bej 0, renksiz 0), iş teslim alındı", [fark(o, n, "v-dh-bej"), fark(o, n, "v-dh-rs"), n.atama.split("|")[0]], [0, 0, "true"]);

  yaz(`\n■ A6 · eski teslimi geri alma: GA Kesim (A1)`);
  o = await durum("GA"); t = await geriAl("GA"); n = await durum("GA"); yaz(`  geri al: ${kisa(t, 200)}`);
  k_("A6 · geri alındı: DERİ +2 (başa döndü), fasoncu carinin A1 işçiliği iptal (−20), iş yeniden açık", [fark(o, n, "v-deri"), Number(n.cari.split("· ")[1]) - Number(o.cari.split("· ")[1]), n.atama.split("|")[0]], [2, -20, "false"]);

  yaz(`\n■ A7 · "kullanılmaz" satırlı ürünle yeni üretim (Üretim › Yeni Üretim Siparişi · Taba · onay kapısı açık)`);
  await yenile(s); await s.waitForTimeout(1500); await s.evaluate(() => { window.__receteOnaySerbest = false; });
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.getByText("Yeni Üretim Siparişi").first().click(); await s.waitForTimeout(500);
  await s.locator("select:visible").first().selectOption("ekr-bot"); await s.waitForTimeout(400);
  await s.getByRole("button", { name: "Taba", exact: true }).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(400);
  const kapi = await s.evaluate(() => { const k = document.querySelector("[data-uretim-recete-kapisi]"); return k ? k.textContent.trim() : null; });
  yaz(`  kapı: ${JSON.stringify(kapi)}`);
  k_("A7 · 1.744.107 kullanılmaz satırı (miktar 0) \"miktarı girilmemiş\" sayar: yeni üretim AÇILMAZ (güvenli yön)", /Miktarı girilmemiş satır/.test(kapi || ""), true);

  // ═══ R15'e İNİŞ ═══
  yaz(`\n══ R15'e iniş: ${path.basename(R15_DOSYA)} (SHA-256 ${cp.execSync(`sha256sum ${R15_DOSYA}`).toString().slice(0, 64)}) ══`);
  const cik = cp.execSync(`psql -X -q -At -h localhost -U postgres -d ${DB} -v ON_ERROR_STOP=1 -f ${R15_DOSYA} 2>&1 | tail -1`).toString().trim();
  yaz(`  kurulum: ${cik} · rct_surum ${await RS()}`);
  k_("İNİŞ · sürüm 15, KR098/KR099 gövdede yok", [await RS(), (await c.query(`select position('KR098' in prosrc) > 0 or position('KR099' in prosrc) > 0 v from pg_proc where oid = to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)')`)).rows[0].v], [15, false]);

  yaz(`\n■ B1 · kutu seçilmemiş GN Paket (R15)`);
  o = await durum("GN"); t = await teslim("GN"); n = await durum("GN"); yaz(`  teslim: ${kisa(t, 200)}`);
  k_("B1 · R15 kabul eder: reçete varsayılanı Kraft −2 (R16 öncesi davranış geri gelir)", [fark(o, n, "v-kraft"), n.atama.split("|")[0]], [-2, "true"]);

  yaz(`\n■ B2 · R16 döneminde kaydedilmiş "Kutusuz" GK Paket (R15)`);
  const ambGK = (await c.query(`select ambalaj from public.uretim where id = 'gd-gk'`)).rows[0].ambalaj; yaz(`  emirde ambalaj: ${JSON.stringify(ambGK)}`);
  o = await durum("GK"); t = await teslim("GK"); n = await durum("GK"); yaz(`  teslim: ${kisa(t, 200)}`);
  k_("B2 · \"Kutusuz\" kaydı R15'te YOK SAYILIR: kabul ve reçete varsayılanı Kraft −2 düşer (kayıt silinmez, emirde kalır)", [fark(o, n, "v-kraft"), n.atama.split("|")[0], JSON.stringify(ambGK)], [-2, "true", JSON.stringify({ kutusuz: true })]);

  yaz(`\n■ B3 · "kullanılmaz" satırlı GT2 (Taba) Dikim (R15)`);
  o = await durum("GT2"); t = await teslim("GT2"); n = await durum("GT2"); yaz(`  teslim: ${kisa(t, 200)}`);
  k_("B3 · kabul: DENEME HAMMADDE yine düşmez (satırın miktarı 0 — R15 tüketim beklemez)", [fark(o, n, "v-dh-bej"), fark(o, n, "v-dh-rs"), n.atama.split("|")[0]], [0, 0, "true"]);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-geri-donus-${surum()}-r16-r15.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
