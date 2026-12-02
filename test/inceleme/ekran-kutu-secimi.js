#!/usr/bin/env node
// EKRAN · KUTU SEÇİMİ KUTU ADIMINDA (2 Aralık; istemci 1.744.104 + Paket R sürüm 16 KR099).
// Kullanıcı: "Kutu seçimi ambalajlama aşamasında yapılıyorsa kontrol o aşamada çalışsın; önceki üretim teslimlerini kutu henüz seçilmedi diye
// durdurmasın. Bilinçli 'kutusuz' seçim ile eksik kutu seçimi ayrı olsun."
// Yerel PostgreSQL (EKRAN_SABLON, vars. b12_vosyr16). Ekran Bot reçetesi: Kesim → DERİ (Siyah); Paket → KUTU (değişken ambalaj; reçete
// varsayılanı Kraft). KUTU kartında Kraft ve New Diamond renkleri. İki emir: KS (Siyah) ve KT (Taba), ikisinde de kutu SEÇİLMEMİŞ.
//   S1 KS Kesim teslimi: kutu seçici YOK, teslim kabul (önceki adım kutu yüzünden durmaz)
//   S2 KS Paket işi: "Kutu seçilmedi" seçici görünür, "Teslim Al" kapalı
//   S3 KS'de "Kutusuz" seçilir → emirde ambalaj {kutusuz}; seçici kalkar; teslim kabul, KUTU hiç düşmez, mamul girer
//   S4 KT Paket'te "New Diamond" seçilir → teslim kabul, New Diamond −2 (reçete varsayılanı Kraft düşmez)
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr16", DB = "b12_kutusec";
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
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-paket","ad":"Paket","sira":2}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-kraft', 'Kraft', 'renk', true), ('r-nd', 'New Diamond', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"Kraft","id":"r-kraft","barkodKodu":"61"},{"ad":"New Diamond","id":"r-nd","barkodKodu":"62"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Standart', 'ad', 940), ('h-kutu', 'KUTU', 'Hammadde', 'Ambalaj', 'Standart', 'ad', 941)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-deri', 'h-deri', 'r-siyah', null), ('v-kraft', 'h-kutu', 'r-kraft', null), ('v-nd', 'h-kutu', 'r-nd', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('a1', 'f-acilis', 'v-deri', 'h-deri', 100, 'Sayım', now()), ('a2', 'f-acilis', 'v-kraft', 'h-kutu', 100, 'Sayım', now()), ('a3', 'f-acilis', 'v-nd', 'h-kutu', 100, 'Sayım', now())`);
  const sat = (id, eklemeId, h, had, proses, mr, mrid, renk, rid, ek) => ({ id, eklemeId, hammaddeUrunId: h, hammaddeAd: had, renk, renkId: rid, beden: "Standart", mamulRenk: mr, mamulRenkId: mrid, mamulBeden: "Tüm Bedenler", proses, miktar: 1, birim: "ad", ...(ek || {}) });
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([
    sat("d-s", "e-d", "h-deri", "DERİ", "Kesim", "Siyah", "r-siyah", "Siyah", "r-siyah"), sat("d-t", "e-d", "h-deri", "DERİ", "Kesim", "Taba", TABA, "Siyah", "r-siyah"),
    sat("k-s", "e-k", "h-kutu", "KUTU", "Paket", "Siyah", "r-siyah", "Kraft", "r-kraft", { ambalajDegisken: true }), sat("k-t", "e-k", "h-kutu", "KUTU", "Paket", "Taba", TABA, "Kraft", "r-kraft", { ambalajDegisken: true })])]);
  for (const [no, renk, rid] of [["KS", "Siyah", "r-siyah"], ["KT", "Taba", TABA]]) { const id = `uk-${no.toLowerCase()}`;
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, $2, $2, 'ekr-bot', 'Kesim', $3::jsonb, $4, 2, 'Ekran Bot', '[{"beden":"40","miktar":2}]'::jsonb, $5::jsonb, '2026-12-02T08:00:00.000Z')`,
      [id, no, JSON.stringify({ renkId: rid, olcuIdleri: { 40: "b-40" } }), renk,
       JSON.stringify([{ proses: "Kesim", sira: 1, verildiMi: true, tamamlandiMi: no === "KT", personelId: "ekr-usta" }, { proses: "Paket", sira: 2, verildiMi: no === "KT", tamamlandiMi: false, personelId: null }])]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, $3, null, '{"40": 2}'::jsonb, 2, true, '2026-12-02T08:10:00.000Z', $4, false, 0, '{}'::jsonb)`, [`${id}-${no === "KT" ? "paket" : "kesim"}`, id, no === "KT" ? "Paket" : "Kesim", false]); }
  await c.query("commit");
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-kutu-secimi · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${(await c.query("select public.rct_surum() s")).rows[0].s}`);
  const gorulen = []; const izle = async (n = 14) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const durum = async () => s.evaluate(() => { const b = document.querySelector("[data-teslim-al]"); const k = document.querySelector("[data-uretim-kutu-secimi]");
    return { secici: !!(k && k.offsetParent), teslimKapali: b ? b.disabled : null }; });
  const teslim = async (no, harita) => { await kartAc(no);
    const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
    if (!(await f.count())) return "(teslim formu yok)";
    const basliklar = (await f.locator("tr").first().locator("th, td").allInnerTexts()).map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { const b = basliklar[i]; await kutular.nth(i).fill(String(harita[b] == null ? 0 : harita[b])); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await izle(14); return gorulen.join(" ‖ "); };
  const hareket = async (no) => (await c.query(`select h.urun_id || ':' || coalesce(h.varyant_id, '?') || ' ' || sum(h.miktar)::float s from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where h.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by h.urun_id, h.varyant_id order by 1`, [`uk-${no.toLowerCase()}`])).rows.map((x) => x.s.replace(/^ekr-bot:\S+ /, "ekr-bot:mamul "));
  const ambalaj = async (no) => (await c.query(`select ambalaj from public.uretim where id = $1`, [`uk-${no.toLowerCase()}`])).rows[0].ambalaj;
  const kutuSec = async (deger) => { await s.locator("[data-uretim-kutu-sec]:visible").first().selectOption(deger); await s.waitForTimeout(2500); };

  yaz(`\n■ S1 · KS Kesim teslimi (kutu seçilmemiş)`);
  await kartAc("KS"); const d1 = await durum(); yaz(`  form: ${JSON.stringify(d1)}`);
  const t1 = await teslim("KS", { 40: 2 }); yaz(`  teslim: ${kisa(t1, 200)}`);
  k_("S1 · Kesim'de kutu seçici YOK, teslim KABUL (önceki adım kutu yüzünden durmaz): DERİ −2", [d1.secici, (await hareket("KS")).filter((x) => x.startsWith("h-"))], [false, ["h-deri:v-deri -2"]]);

  yaz(`\n■ S2 · KS Paket işi verilir (doğrudan kayıt); kart açılır`);
  const sw = new Client({ host: "localhost", database: DB, user: "postgres" }); await sw.connect();
  await sw.query("begin"); await sw.query("set local session_replication_role = replica");
  await sw.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
    values ('uk-ks-paket', 'uk-ks', 'Paket', null, '{"40": 2}'::jsonb, 2, true, now(), false, false, 0, '{}'::jsonb)`);
  await sw.query(`update public.uretim set proses_ilerleme = jsonb_set(proses_ilerleme, '{1,verildiMi}', 'true'::jsonb) where id = 'uk-ks'`);
  await sw.query("commit"); await sw.end();
  await kartAc("KS"); const d2 = await durum(); yaz(`  form: ${JSON.stringify(d2)}`);
  k_("S2 · Paket'te \"Kutu seçilmedi\" seçici görünür, \"Teslim Al\" kapalı", [d2.secici, d2.teslimKapali], [true, true]);

  yaz(`\n■ S3 · KS'de "Kutusuz" seçilir, teslim`);
  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  await kutuSec("__kutusuz__"); yaz(`  emirde ambalaj: ${JSON.stringify(await ambalaj("KS"))}`);
  if (RS < 16) {
    // Sunucu "kutusuz"u tanımıyorsa (R15) seçim KAYDEDİLMEZ, açık ileti (teslim kutu bekleyip KR093 ile reddedilirdi).
    const ileti = kisa(await toastlar(s), 300); yaz(`  bildirim: ${ileti}`);
    k_("S3 · R15: \"Kutusuz\" KAYDEDİLMEDİ (sunucu tanımıyor), açık ileti; seçici duruyor", [await ambalaj("KS"), /Kutusuz.*seçilemedi.*Paket R sürüm 16/.test(ileti), (await durum()).secici], [null, true, true]);
    yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
    fs.writeFileSync(path.join(__dirname, `sonuc-ekran-kutu-secimi-${surum()}-r${RS}.txt`), satirlar.join("\n") + "\n");
    await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
  }
  await kartAc("KS"); const d3 = await durum(); yaz(`  form: ${JSON.stringify(d3)}`);
  const t3 = await teslim("KS", { 40: 2 }); yaz(`  teslim: ${kisa(t3, 200)}`);
  const h3 = await hareket("KS"); yaz(`  hareketler: ${JSON.stringify(h3)}`);
  k_("S3 · ambalaj {kutusuz}; seçici kalktı; teslim kabul; KUTU HİÇ düşmedi, mamul +2", [await ambalaj("KS"), d3.secici, h3.filter((x) => x.startsWith("h-kutu")), h3.filter((x) => x.startsWith("ekr-bot"))],
    [{ kutusuz: true }, false, [], ["ekr-bot:mamul 2"]]);

  yaz(`\n■ S4 · KT Paket'te "New Diamond" seçilir, teslim`);
  await kartAc("KT"); const d4 = await durum(); yaz(`  form: ${JSON.stringify(d4)}`);
  await kutuSec("New Diamond"); yaz(`  emirde ambalaj: ${JSON.stringify(await ambalaj("KT"))}`);
  const t4 = await teslim("KT", { 40: 2 }); yaz(`  teslim: ${kisa(t4, 200)}`);
  const h4 = await hareket("KT"); yaz(`  hareketler: ${JSON.stringify(h4)}`);
  k_("S4 · seçici görünüyordu; seçim sonrası teslim kabul: New Diamond −2, reçete varsayılanı Kraft düşmedi", [d4.secici, h4.filter((x) => x.startsWith("h-kutu"))], [true, ["h-kutu:v-nd -2"]]);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-kutu-secimi-${surum()}-r16.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
