#!/usr/bin/env node
// EKRAN · KUTU SEÇİMİ BÜTÜN TESLİM YOLLARINDA (2 Aralık) — istemci × sunucu birleşimi.
// Kullanıcı: "'İşi Ver' sırasında otomatik doldurulan varsayılan kutu, kullanıcının bilinçli kutu seçimi sayılmamalı. Sunucu, istemci ekranından
// bağımsız olarak bunu ayırt etmeli; mevcut açık işlerdeki otomatik kutu kayıtları da korumayı aşmamalı. … Üretim kartı, atölye, barkod ve
// 1.744.107 geri dönüş istemcisiyle sına: seçimsiz teslim reddedilmeli ve hiçbir kayıt değişmemeli; bilinçli kutu seçimi, kutusuz teslim,
// kısmi teslim ve geri alma doğru çalışmalı."
// Çalıştırma: ISTEMCI_DIZIN (test/test.html o sürümden), EKRAN_SABLON (b12_vosyr16 = R16 · b12_vosyr17 = R17), PG ortamı.
// Kurgu: Ekran Bot (Siyah) adımları Kesim → Paket. Kesim: DERİ 1/adet. Paket: KUTU (değişken ambalaj, reçete varsayılanı Kraft) 1/adet.
// Paket işçiliği 3/adet → personelin carisine. Her üretimde Kesim bitmiş, Paket açık. Kişiler: Usta (üretim kartı), Atölye Ustası (atölye
// ekranı), Barkod Ustası (barkodlu atölye ekranı) — her ekranda tek iş görünsün diye ayrı.
//   V1 üretim kartında "İşi Ver" (ekrandan) + seçimsiz teslim        V2 "İşi Ver" + ATÖLYE ekranından seçimsiz teslim
//   V3 "İşi Ver" + BARKOD ekranından seçimsiz teslim                   E1 MEVCUT açık iş (1.744.106'nın yazdığı otomatik verilen kutu) + barkod
//   S2 bilinçli kutu (New Diamond) + teslim                            S3 "Kutusuz" + teslim
//   S4 kısmi teslim (2'nin 1'i, sonra kalan; kutu New Diamond)         S5 S2'nin teslimini geri alma
// Her durumda stok (DERİ, Kraft, New Diamond, mamul), personel carisi, atama (özet) ve fiş sayısı önce / sonra ölçülür.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b12_vosyr17", DB = "b12_kyol";
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
// Beklenti SÜRÜM NUMARASINDAN değil KODDAN çıkarılır (geri dönüş 1.744.111 = 1.744.106 kodu, numarası adaydan büyük):
//   YENI_KOD = iş verirken otomatik kutu yazmayan / teslim kapısı merkezde olan istemci (1.744.108+ kodu)
//   KART_KILIT = üretim kartında kutu seçicisi olan istemci (1.744.104+ kodu); yoksa 1.744.98 kodu (1.744.107)
const KAYNAK = (f) => fs.readFileSync(path.join(ISTEMCI, "src", f), "utf8");
const YENI_KOD = KAYNAK("055-recete.jsx").includes("function isVermedeKutuAtlanirMi");
const KART_KILIT = KAYNAK("055-recete.jsx").includes("function uretimKutuSecimiGerekli");
const C = YENI_KOD ? 108 : KART_KILIT ? 106 : 107;   // davranış sınıfı (sürüm numarası değil)
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-paket","ad":"Paket","sira":2}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-kraft', 'Kraft', 'renk', true), ('r-nd', 'New Diamond', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"Kraft","id":"r-kraft","barkodKodu":"61"},{"ad":"New Diamond","id":"r-nd","barkodKodu":"62"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.cariler (id, unvan, tip, ek, barkod_kodu) values ('ky-usta', 'Kart Usta', 'Personel', '{}'::jsonb, 'P-KART'),
    ('ky-atl', 'Atolye Usta', 'Personel', '{}'::jsonb, 'P-ATL'), ('ky-brk', 'Barkod Usta', 'Personel', '{}'::jsonb, 'P-BRK')`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Standart', 'ad', 950),
    ('h-kutu', 'KUTU', 'Hammadde', 'Ambalaj', 'Standart', 'ad', 952)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-deri', 'h-deri', 'r-siyah', null), ('v-kraft', 'h-kutu', 'r-kraft', null), ('v-nd', 'h-kutu', 'r-nd', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('a1', 'f-acilis', 'v-deri', 'h-deri', 100, 'Sayım', now()),
    ('a4', 'f-acilis', 'v-kraft', 'h-kutu', 100, 'Sayım', now()), ('a5', 'f-acilis', 'v-nd', 'h-kutu', 100, 'Sayım', now())`);
  const sat = (id, eklemeId, h, had, proses, renk, rid, ek) => ({ id, eklemeId, hammaddeUrunId: h, hammaddeAd: had, renk, renkId: rid, beden: "Standart", mamulRenk: "Siyah", mamulRenkId: "r-siyah",
    mamulBeden: "Tüm Bedenler", proses, miktar: 1, birim: "ad", ...(ek || {}) });
  await c.query(`update public.urunler set proses_ucretleri = '{"Paket":3}'::jsonb, recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([
    sat("d-s", "e-d", "h-deri", "DERİ", "Kesim", "Siyah", "r-siyah"), sat("k-s", "e-k", "h-kutu", "KUTU", "Paket", "Kraft", "r-kraft", { ambalajDegisken: true })])]);
  // ÜRETİMLER — [no, Paket ataması: null = verilmemiş (ekrandan verilecek) | { personel, verilen }, ambalaj, bedenler]
  const OTO = { "h-kutu|Kraft|Standart": { urunId: "h-kutu", ad: "KUTU", renk: "Kraft", beden: "Standart", birim: "ad", beklenen: 2, verilen: 2 } };
  const URETIM = [["V1", null, null], ["V2", null, null], ["V3", null, null], ["E1", { p: "ky-brk", v: OTO }, null],
    ["S2", { p: "ky-usta" }, null], ["S3", { p: "ky-usta" }, null], ["S4", { p: "ky-usta", v: OTO }, { renk: "New Diamond" }]];
  for (const [no, at, amb] of URETIM) { const id = `ky-${no.toLowerCase()}`;
    const pi = [{ proses: "Kesim", sira: 1, verildiMi: true, tamamlandiMi: true }, { proses: "Paket", sira: 2, verildiMi: !!at, tamamlandiMi: false }];
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu, ambalaj)
      values ($1, $2, $2, 'ekr-bot', 'Paket', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'::jsonb, 'Siyah', 2, 'Ekran Bot', '[{"beden":"40","miktar":2}]'::jsonb, $3::jsonb, '2026-12-02T08:00:00.000Z', $4::jsonb)`,
      [id, no, JSON.stringify(pi), amb ? JSON.stringify(amb) : null]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, barkod, ek)
      values ($1, $2, 'Kesim', 'ky-usta', '{"40": 2}'::jsonb, 2, true, now(), true, false, 0, $3, '{}'::jsonb)`, [`${id}-k`, id, no]);
    if (at) await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, barkod, ek)
      values ($1, $2, 'Paket', $3, '{"40": 2}'::jsonb, 2, true, now(), false, false, 0, $4, $5::jsonb)`, [`${id}-p`, id, at.p, no, JSON.stringify(at.v ? { verilenHammaddeler: at.v } : {})]); }
  await c.query("commit");

  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-kutu-yollari · istemci ${SURUM} (kod sınıfı: ${C === 108 ? "düzeltilmiş (1.744.108+)" : C === 106 ? "1.744.106" : "1.744.98"}) · Paket R sürüm ${RS} · şablon ${SABLON}`);
  const gorulen = []; const izle = async (n = 12) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const uretimAc = async () => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); };
  const kartAc = async (no) => { await uretimAc();
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const isiVer = async (no, personelId) => { await kartAc(no);
    await s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }).last().selectOption(personelId);
    await s.waitForTimeout(300); await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3000); };
  const kartTeslim = async (no, adet = 2, kutu = null) => { await kartAc(no);
    if (kutu) { const sec = s.locator("[data-uretim-kutu-sec]:visible").first();
      if (await sec.count()) { await sec.selectOption(kutu === "Kutusuz" ? "__kutusuz__" : kutu); await s.waitForTimeout(2500); await kartAc(no); } }
    const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "(teslim formu yok)";
    const f = dug.locator("xpath=ancestor::div[.//table][1]");
    const basliklar = (await f.locator("tr").first().locator("th, td").allInnerTexts()).map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { await kutular.nth(i).fill(basliklar[i] === "40" ? String(adet) : "0"); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); if (await dug.isDisabled()) return "Teslim Al KAPALI (kutu seçilmedi)";
    await dug.click(); await izle(12); return gorulen.join(" ‖ ") || "(ileti yok)"; };
  const atolyeTeslim = async (unvan) => { await uretimAc(); await s.locator('button:has-text("Atölye Ekranı"):visible').first().click(); await s.waitForTimeout(1200);
    const ov = s.locator('div[style*="position: fixed"][style*="z-index: 200"]').last();
    await ov.locator("button", { hasText: unvan }).first().click(); await s.waitForTimeout(1000);
    await ov.locator("xpath=.//span[normalize-space(text())='Teslim Et']/ancestor::div[2]//button[contains(., 'Paket')]").first().click(); await s.waitForTimeout(1000);
    await ov.locator("button", { hasText: "Bitti" }).last().click(); await izle(12);
    const acik = await ov.locator("button", { hasText: "Bitti" }).count();
    return (gorulen.join(" ‖ ") || "(ileti yok)") + (acik ? " · teslim ekranı AÇIK kaldı" : ""); };
  const barkodTeslim = async (personelKod, isKod) => { await uretimAc(); await s.locator('button:has-text("Barkod Okut"):visible').first().click(); await s.waitForTimeout(1200);
    const kutu = s.locator('input[title="Barkod"]:visible').first();
    await kutu.fill(personelKod); await kutu.press("Enter"); await s.waitForTimeout(700); await kutu.fill(isKod); await kutu.press("Enter"); await izle(10);
    const gunluk = kisa(await s.evaluate(() => document.body.innerText), 6000).match(/(Teslim kaydedilmedi[^‖]*?Kutusuz"u seçin\.|[A-Z0-9]+ · Paket · \d+ çift teslim edildi)/);
    return [gunluk ? gunluk[0] : null, gorulen.join(" ‖ ")].filter(Boolean).join(" ‖ ") || "(ileti yok)"; };
  const geriAl = async (no) => { await kartAc(no);
    const dug = () => s.locator('button[title^="Yanlış personele verilip teslim"]:visible, button[title^="Bu atamayı geri alır"]:visible');
    const detay = () => s.locator(':text-is("detay / geri al"):visible');
    if (!(await dug().count()) && (await detay().count())) { await detay().last().click().catch(() => {}); await s.waitForTimeout(1200); }
    if (!(await dug().count())) return "Geri Al düğmesi bulunamadı";
    await dug().last().click(); await s.waitForTimeout(800);
    const ev = s.locator("[data-evet-temizle]:visible, [data-onay-evet]:visible").first(); if (await ev.count()) await ev.click().catch(() => {});
    await izle(10); return gorulen.join(" ‖ "); };
  const durum = async (no) => { const id = `ky-${no.toLowerCase()}`;
    const st = Object.fromEntries((await c.query(`select h.varyant_id v, sum(h.miktar)::float m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where not coalesce(h.iptal, false) and not coalesce(f.iptal, false) and h.urun_id in ('h-deri', 'h-kutu', 'ekr-bot') group by 1`)).rows.map((x) => [x.v, x.m]));
    const ca = (await c.query(`select coalesce(sum(tutar), 0)::float t, count(*)::int n from public.car_hareket where cari_id like 'ky-%' and not coalesce(iptal, false)`)).rows[0];
    const at = (await c.query(`select count(*) filter (where tamamlandi_mi)::int t, count(*)::int n, md5(string_agg(to_jsonb(a)::text, '' order by id)) h from public.uretim_atamalari a where uretim_id = $1 and proses = 'Paket'`, [id])).rows[0];
    const ver = (await c.query(`select coalesce(string_agg(k, ','), '') k from public.uretim_atamalari a, jsonb_object_keys(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) k where a.uretim_id = $1 and a.proses = 'Paket'`, [id])).rows[0].k;
    const fis = Number((await c.query(`select count(*) n from public.stk_fis`)).rows[0].n);
    const amb = (await c.query(`select ambalaj from public.uretim where id = $1`, [id])).rows[0].ambalaj;
    return { st, cari: `${ca.n}:${ca.t}`, at, ver, fis, amb, mamul: Object.entries(st).filter(([v]) => v.startsWith("vry-")).reduce((t, [, m]) => t + m, 0) }; };
  const d = (o, n, v) => (n.st[v] || 0) - (o.st[v] || 0);
  const ayni = (o, n) => JSON.stringify(o.st) === JSON.stringify(n.st) && o.cari === n.cari && o.at.h === n.at.h && o.fis === n.fis;
  const eski = C !== 108;                         // 1.744.106 / 1.744.107: iş verilirken kutu otomatik yazılır, atölye / barkod kapısı yok
  const sunucuKapi = RS >= 17;
  const kartKilit = C !== 107;                    // üretim kartında "Teslim Al" kutu seçilmeden kapalı (1.744.104+)

  // ---- SEÇİMSİZ TESLİM: üç yol + mevcut açık iş ----
  const secimsiz = async (ad, no, yol) => {
    yaz(`\n■ ${ad}`);
    if (yol !== "e1") { await isiVer(no, yol === "kart" ? "ky-usta" : yol === "atl" ? "ky-atl" : "ky-brk"); }
    const o = await durum(no); yaz(`  verilen hammadde anahtarları: ${o.ver || "(yok)"}`);
    if (yol !== "e1") k_(`${no} · "İşi Ver" otomatik kutu ${eski ? "YAZAR (eski istemci)" : "YAZMAZ"}`, /h-kutu/.test(o.ver), eski);
    const t = yol === "kart" ? await kartTeslim(no) : yol === "atl" ? await atolyeTeslim("Atolye Usta") : await barkodTeslim("P-BRK", no);
    const n = await durum(no); yaz(`  teslim: ${kisa(t, 260)}`);
    // Beklenen: istemci durdurur (1.744.108 her yolda; 1.744.106 yalnız kartta) ya da sunucu R17 KR099 → hiçbir şey değişmez.
    // Aksi hâlde (eski istemci, R16): varsayılan Kraft TAHMİNLE düşer — AÇIK.
    const istemciDurdurur = C === 108 || (yol === "kart" && kartKilit);
    const korunur = istemciDurdurur || sunucuKapi;
    if (korunur) k_(`${no} · seçimsiz teslim REDDEDİLDİ (${istemciDurdurur ? "istemci" : "sunucu KR099"}): stok, cari, atama, fiş AYNI`, [ayni(o, n), istemciDurdurur ? true : /KR099/.test(t)], [true, true]);
    else k_(`${no} · AÇIK (önce): varsayılan Kraft TAHMİNLE düştü, teslim kabul`, [d(o, n, "v-kraft"), n.at.t], [-2, 1]);
  };
  await secimsiz("V1 · üretim kartı: İşi Ver (ekrandan) + kutu seçmeden teslim", "V1", "kart");
  await secimsiz("V2 · ATÖLYE ekranı: İşi Ver (ekrandan) + kutu seçmeden teslim", "V2", "atl");
  await secimsiz("V3 · BARKOD ekranı: İşi Ver (ekrandan) + kutu seçmeden okutup teslim", "V3", "brk");
  await secimsiz("E1 · MEVCUT açık iş (1.744.106'nın otomatik yazdığı verilen kutu) + barkodla teslim", "E1", "e1");

  // ---- BİLİNÇLİ SEÇİM / KUTUSUZ / KISMİ / GERİ ALMA ----
  if (C === 107) {   // 1.744.107'de üretim kartında seçici yok — seçim siparişte yapılmış gibi emre yazılır
    await c.query(`update public.uretim set ambalaj = '{"renk":"New Diamond"}' where id = 'ky-s2'`); await c.query(`update public.uretim set ambalaj = '{"kutusuz":true}' where id = 'ky-s3'`); }
  yaz(`\n■ S2 · bilinçli kutu: New Diamond${C === 107 ? " (siparişte seçilmiş)" : " (üretim kartında seçilir)"} + teslim`);
  let o = await durum("S2"); let t = await kartTeslim("S2", 2, C === 107 ? null : "New Diamond"); let n = await durum("S2"); yaz(`  teslim: ${kisa(t, 200)}`);
  k_("S2 · kabul: New Diamond −2, Kraft 0, mamul +2, cari +6, emirde seçim", [d(o, n, "v-nd"), d(o, n, "v-kraft"), n.mamul - o.mamul, Number(n.cari.split(":")[1]) - Number(o.cari.split(":")[1]), n.at.t, JSON.stringify(n.amb)], [-2, 0, 2, 6, 1, JSON.stringify({ renk: "New Diamond" })]);
  yaz(`\n■ S3 · "Kutusuz"${C === 107 ? " (siparişte seçilmiş; 1.744.107 kutusuzu tanımaz)" : " (üretim kartında seçilir)"} + teslim`);
  o = await durum("S3"); t = await kartTeslim("S3", 2, C === 107 ? null : "Kutusuz"); n = await durum("S3"); yaz(`  teslim: ${kisa(t, 200)}`);
  if (C === 107) k_("S3 · 1.744.107 kutusuz emre varsayılan kutuyu gönderir → REDDEDİLDİ (KR093), hiçbir şey değişmedi", [/KR093/.test(t), ayni(o, n)], [true, true]);
  else k_("S3 · kabul: kutu HİÇ düşmez (Kraft 0, ND 0), mamul +2, emirde kutusuz", [d(o, n, "v-kraft"), d(o, n, "v-nd"), n.mamul - o.mamul, n.at.t, JSON.stringify(n.amb)], [0, 0, 2, 1, JSON.stringify({ kutusuz: true })]);
  yaz(`\n■ S4 · KISMİ teslim: 2'nin 1'i, sonra kalan 1 (emirde New Diamond; atamada otomatik verilen Kraft da var)`);
  o = await durum("S4"); t = await kartTeslim("S4", 1); let n1 = await durum("S4"); yaz(`  1. teslim: ${kisa(t, 200)}`);
  k_("S4a · kabul: New Diamond −1, Kraft 0, mamul +1, kalan iş açık", [d(o, n1, "v-nd"), d(o, n1, "v-kraft"), n1.mamul - o.mamul, `${n1.at.t}/${n1.at.n}`], [-1, 0, 1, "1/2"]);
  t = await kartTeslim("S4", 1); n = await durum("S4"); yaz(`  2. teslim: ${kisa(t, 200)}`);
  k_("S4b · kalan kabul: New Diamond toplam −2 (çift tüketim yok), Kraft 0, mamul +2", [d(o, n, "v-nd"), d(o, n, "v-kraft"), n.mamul - o.mamul, `${n.at.t}/${n.at.n}`], [-2, 0, 2, "2/2"]);
  yaz(`\n■ S5 · S2'nin teslimini GERİ ALMA`);
  o = await durum("S2"); t = await geriAl("S2"); n = await durum("S2"); yaz(`  geri al: ${kisa(t, 200)}`);
  k_("S5 · New Diamond +2, mamul −2, cari −6, iş yeniden açık; emirdeki seçim kalır", [d(o, n, "v-nd"), n.mamul - o.mamul, Number(n.cari.split(":")[1]) - Number(o.cari.split(":")[1]), n.at.t, JSON.stringify(n.amb)], [2, -2, -6, 0, JSON.stringify({ renk: "New Diamond" })]);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-kutu-yollari-${SURUM}-r${RS}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
