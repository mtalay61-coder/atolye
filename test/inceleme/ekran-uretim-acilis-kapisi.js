#!/usr/bin/env node
// EKRAN · ÜRETİM AÇILIŞI REÇETE ↔ RENK KAPISI VE KİMLİKLE ADIMLAR (1 Aralık; AÇIK-4, istemci 1.744.94).
// Kullanıcı: "(c) Adım oluşturma, tüketimle aynı kimlik esaslı renk eşleştirme fonksiyonunu kullansın. (a) Üründe reçete varsa fakat
// seçilen renge uygun satır yoksa üretim açılışı engellensin; eksik bağlantı açıkça gösterilsin. Gerçekten reçetesiz ürünlerin mevcut
// akışı korunsun."
// Yerel PostgreSQL (EKRAN_SABLON, vars. b12_vosyr13). Gerçek "Yeni Üretim Siparişi" formu; reçete ONAY kapısı bu sınamada kapalı
// (`window.__receteOnaySerbest`, test kancası) — ölçülen yalnız renk bağı. Kurulum:
//   r-siyah renk kaydının ADI "Kömür" yapılır (renk adı değişikliği). Ekran Bot reçetesi: Kesim + Dikim satırları, mamul rengi ADI hâlâ
//   "Siyah", kimliği r-siyah. İnceleme Bot reçetesiz.
//   S1 Ekran Bot · Kömür → açılır; adımlar reçeteden KİMLİKLE: Kesim, Dikim (adla eşleşme "Siyah" ≠ "Kömür" → tek "Üretim" adımıydı)
//   S2 Ekran Bot · Taba → açılmaz; uyarı seçilen rengi ve reçetedeki mamul renklerini gösterir; "Oluştur" pasif; kayıt yok
//   S3 İnceleme Bot (reçetesiz) → bugünkü gibi açılır, tek "Üretim" adımı
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr13", DB = "b12_uacilis";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-dikim","ad":"Dikim","sira":2}]}'::jsonb where id = 'tekil'`);
  // Renk adı değişikliği: kayıt aynı (r-siyah), adı Kömür — Tanımlar listesi ve stk_renk birlikte (canlıdaki B1 adlandırması gibi).
  await c.query(`update public.stk_renk set ad = 'Kömür' where id = 'r-siyah'`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (select jsonb_agg(case when x ->> 'id' = 'r-siyah' then x || '{"ad":"Kömür"}'::jsonb else x end) from jsonb_array_elements(veri -> 'renkler') x)) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Standart', 'ad', 920)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-deri', 'h-deri', 'r-siyah', null)`);
  const sat = (id, proses) => ({ id, hammaddeUrunId: "h-deri", hammaddeAd: "DERİ", renk: "Kömür", renkId: "r-siyah", beden: "Standart", mamulRenk: "Siyah", mamulRenkId: "r-siyah", mamulBeden: "Tüm Bedenler", proses, miktar: 1, birim: "ad" });
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([sat("k1", "Kesim"), sat("d1", "Dikim")])]);
  await c.query(`update public.urunler set recete = '[]'::jsonb where id = 'inc-bot'`);
  await c.query("commit");
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-uretim-acilis-kapisi · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${(await c.query("select public.rct_surum() s")).rows[0].s}`);
  const uretimler = async () => (await c.query(`select siparis_no, urun_id, renk, ek ->> 'renkId' rid, (select string_agg(y ->> 'proses', ',' order by (y ->> 'sira')::numeric) from jsonb_array_elements(proses_ilerleme) y) adimlar from public.uretim order by olusturuldu, siparis_no`)).rows
    .map((x) => `${x.urun_id}|${x.renk}|${x.rid || "-"}|${x.adimlar}`);
  const formAc = async () => { await yenile(s); await s.waitForTimeout(1500); await s.evaluate(() => { window.__receteOnaySerbest = true; });
    await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.getByText("Yeni Üretim Siparişi").first().click(); await s.waitForTimeout(500); };
  const dene = async (urunId, renk, harita) => {
    await formAc();
    await s.locator("select:visible").first().selectOption(urunId); await s.waitForTimeout(400);
    const renkler = await s.locator("button:visible").evaluateAll((l) => l.map((b) => (b.textContent || "").trim()));
    await (renk instanceof RegExp ? s.getByRole("button", { name: renk }) : s.getByRole("button", { name: renk, exact: true })).first().click({ timeout: 8000 }); await s.waitForTimeout(400);
    for (const [b, m] of Object.entries(harita)) { const l = s.locator("label:visible", { has: s.locator(`span:text-is("${b}")`) }).locator("input[type=number]"); if (await l.count()) await l.first().fill(String(m)); }
    await s.waitForTimeout(300);
    const kapi = await s.evaluate(() => { const k = document.querySelector("[data-uretim-recete-kapisi]"); return k ? { metin: k.textContent.trim(), renkEksigi: k.getAttribute("data-uretim-recete-renk-eksigi") === "1" } : null; });
    const dug = s.locator("[data-uretim-olustur]:visible").first(); const pasif = await dug.isDisabled();
    const once = (await uretimler()).length;
    await dug.click({ force: true, timeout: 3000 }).catch(() => {}); await s.waitForTimeout(3500);
    const bildirim = kisa(await toastlar(s), 400);
    const son = await uretimler();
    return { renkler: renkler.filter((x) => /Kömür|Taba|Siyah|1054/.test(x) && x.length < 40), kapi, pasif, yeni: son.slice(once), bildirim };
  };
  yaz(`\n■ S1 · Ekran Bot · "Kömür" (renk kaydının yeni adı; reçete satırlarında eski ad "Siyah", kimlik aynı r-siyah) — 40 × 2`);
  const r1 = await dene("ekr-bot", "Kömür", { 40: 2 });
  yaz(`  renk düğmeleri: ${JSON.stringify(r1.renkler)} · kapı: ${JSON.stringify(r1.kapi)} · Oluştur pasif: ${r1.pasif} · yeni üretim: ${JSON.stringify(r1.yeni)}${r1.bildirim ? " · bildirim: " + r1.bildirim : ""}`);
  k_("S1 · renk adı değişmiş: kapı YOK, üretim açıldı; adımlar reçeteden KİMLİKLE (Kesim, Dikim — eski adla kural tek 'Üretim' adımı verirdi)", [r1.kapi, r1.yeni.map((x) => x.split("|").pop())], [null, ["Kesim,Dikim"]]);
  yaz(`\n■ S2 · Ekran Bot · "Taba" (reçetede Taba satırı yok) — 40 × 2`);
  const r2 = await dene("ekr-bot", "Taba", { 40: 2 });
  yaz(`  kapı: ${JSON.stringify(r2.kapi)} · Oluştur pasif: ${r2.pasif} · yeni üretim: ${JSON.stringify(r2.yeni)}${r2.bildirim ? " · bildirim: " + r2.bildirim : ""}`);
  k_("S2 · eşleşmeyen renk: açılış ENGELLİ (uyarı renk eksiği olarak işaretli, 'Oluştur' pasif, kayıt yok)", [!!(r2.kapi && r2.kapi.renkEksigi), r2.pasif, r2.yeni], [true, true, []]);
  k_("S2b · uyarı eksik bağlantıyı açıkça söyler: seçilen renk + reçetedeki mamul renkleri + yapılacak iş",
    /reçetede "Taba" rengine bağlı satır yok — üretim açılamaz\. Reçetedeki mamul renkleri: Siyah\..*Reçete'de bu rengin satırlarını ekleyin/.test((r2.kapi && r2.kapi.metin) || ""), true);
  yaz(`\n■ S3 · İnceleme Bot (reçetesiz) · model rengi 1054 — 40 × 1`);
  const r3 = await dene("inc-bot", /1054/, { 40: 1 });
  yaz(`  renk düğmeleri: ${JSON.stringify(r3.renkler)}`);
  yaz(`  kapı: ${JSON.stringify(r3.kapi)} · Oluştur pasif: ${r3.pasif} · yeni üretim: ${JSON.stringify(r3.yeni)}${r3.bildirim ? " · bildirim: " + r3.bildirim : ""}`);
  k_("S3 · gerçekten reçetesiz ürün: bugünkü akış — kapı YOK, açıldı, tek 'Üretim' adımı", [r3.kapi, r3.yeni.map((x) => x.split("|").pop())], [null, ["Üretim"]]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-uretim-acilis-kapisi-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
