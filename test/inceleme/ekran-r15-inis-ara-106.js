#!/usr/bin/env node
// EKRAN · R15 İNİŞİ ARA DÖNEMİ: istemci 1.744.106 × R15, R16 döneminde "Kutusuz" kaydedilmiş açık Paket işi (130 §6.3 R-3).
// Veritabanı: 131 sınamasındaki b12_131 (R15 kurulu, YK kutusuz Paket açık iş). Eski başlık:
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
const SABLON = process.env.EKRAN_SABLON || "b12_131", DB = "b12_r3";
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
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  const RS = async () => Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-r15-inis-ara-106 · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${await RS()}`);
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

  yaz(`\n■ R-3 · istemci ${surum()} × Paket R ${await RS()} · YK ("Kutusuz", R16 döneminde kaydedilmiş) Paket 40 × 2`);
  const o = await durum("YK"); const t = await teslim("YK"); const n = await durum("YK"); yaz(`  teslim: ${kisa(t, 260)}`);
  k_("R-3 · teslim GÖNDERİLMEDİ, açık ileti; stok (kutu dahil), cari, atama, fiş AYNI", [/Kutusuz.*sunucu bu seçimi henüz tanımıyor/.test(t), JSON.stringify(n.stok) === JSON.stringify(o.stok), n.cari === o.cari, n.atama === o.atama, n.fis === o.fis], [true, true, true, true, true]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-r15-inis-ara-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
