#!/usr/bin/env node
// EKRAN · ÜRETİM KARTI "ÇIKAN" SÜTUNU + EŞLEŞMEYEN REÇETEDE YALNIZ MAMUL YAZILAN TESLİM (1 Aralık; istemci 1.744.90 → 1.744.92, Paket R sürüm 11 / 12).
// Paket R sürüm 12 kuruluysa (rct_surum ≥ 12) UE'nin beklentisi değişir: teslim KR094 ile durur, hiçbir şey yazılmaz.
// Canlı bulgu (99 sorgusu): Üretim 10001 Kesim teslimi ÜRT-261201005 hammaddeyi DOĞRU düşmüş (DENEME HAMMADDE Bej −2, reçete satırı bağlı),
// ama üretim kartı "ÇIKAN 0 · 2 eksik" gösteriyor. Neden (koddan): kart hareketi `${siparisNo}-${proses}` FİŞ NUMARASIYLA arıyor; tek fiş
// defterinden (v1.733) beri numara "ÜRT-…", eski ad yalnız `uretimFisAdi`nda → hiçbir sunucu fişi eşleşmiyor.
// Aynı ürünün SİLİNEN önceki üretiminde 1.744.90 ile kesilen dört teslim yalnız mamul +2 yazmıştı (hammadde yok). Soru: reçete o anda bu
// üretimin rengine uymuyorsa istemci ne yazar, sunucu (R11) kabul eder mi; meşru "tüketimsiz proses" ile ayrılabiliyor mu?
// Kurulum (yerel PostgreSQL, şablon b12_vosyr11 = S+Y+R11): prosesler Kesim, Dikim; DERİ (Siyah) 100. Ekran Bot reçetesi: yalnız Kesim'de
// "rk1: DERİ Siyah × 1, mamul rengi Siyah, Tüm Bedenler". Dikim'de reçete satırı YOK.
//   UT  Siyah 40×1 41×1 Kesim — tam teslim → geri al → yeniden teslim
//   UK  Siyah 40×2 41×2 Kesim — kısmi (41×2) → kalan (40×2) → son teslimi geri al → kalanı yeniden teslim
//   UE  Taba  40×2      Kesim — reçetenin Kesim satırı yalnız SİYAH mamul için → eşleşme yok
//   UD  Siyah 40×2      Dikim — Dikim'de reçete satırı hiç yok → meşru tüketimsiz proses
//   UB  Siyah 40×2      Ütü   — Ütü satırı rengi uyan ama yalnız 41 bedeni için (R12/R13 kapsamı dışı, kabul; R14: KR096 ile durur)
//   UV  Taba  40×2      Üretim — CANLI OLAY: varsayılan tek adım; R13'te KR095, öncekilerde yalnız mamul kabul
//   UO  Siyah 40×2      Kesim — ESKİ USUL kayıt (v1.733 öncesi): fiş no = satır adı, harekette üretim kimliği yok; −3 çıkış, +1 iade, +2 mamul
// Her adımda: sunucudaki stok hareketleri (DERİ, mamul), kesilen fişin satırları ve kartın hammadde matrisi (Çıkan / Beklenen / eksik).
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr11", DB = "b12_ucikan";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const TABA = "srenk-b0f70f1be079";
const URETIMLER = [
  { no: "UT", renk: "Siyah", renkId: "r-siyah", proses: "Kesim", bm: { 40: 1, 41: 1 } },
  { no: "UK", renk: "Siyah", renkId: "r-siyah", proses: "Kesim", bm: { 40: 2, 41: 2 } },
  { no: "UE", renk: "Taba", renkId: TABA, proses: "Kesim", bm: { 40: 2 } },
  { no: "UD", renk: "Siyah", renkId: "r-siyah", proses: "Dikim", bm: { 40: 2 } },
  { no: "UB", renk: "Siyah", renkId: "r-siyah", proses: "Ütü", bm: { 40: 2 } },
  // UV · CANLI OLAYIN KOPYASI (AÇIK-4): yayındaki adım kuralıyla açılmış üretim — reçetede Taba satırı yok → tek varsayılan "Üretim" adımı.
  { no: "UV", renk: "Taba", renkId: TABA, proses: "Üretim", bm: { 40: 2 } },
];
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-dikim","ad":"Dikim","sira":2},{"id":"p-utu","ad":"Ütü","sira":3}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Standart', 'ad', 920)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-deri', 'h-deri', 'r-siyah', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-ac-deri', 'f-acilis', 'v-deri', 'h-deri', 100, 'Sayım', now())`);
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([{ id: "rk1", hammaddeUrunId: "h-deri", hammaddeAd: "DERİ", renk: "Siyah", renkId: "r-siyah",
    beden: "Standart", mamulRenk: "Siyah", mamulRenkId: "r-siyah", mamulBeden: "Tüm Bedenler", proses: "Kesim", miktar: 1, birim: "ad" },
    // Ütü: rengi uyan ama yalnız 41 bedeninin satırı (UB yalnız 40) — sürüm 12'nin KAPSAMI DIŞI (renk uyuyor, beden bu teslimde yok).
    { id: "rk2", hammaddeUrunId: "h-deri", hammaddeAd: "DERİ", renk: "Siyah", renkId: "r-siyah", beden: "Standart", mamulRenk: "Siyah", mamulRenkId: "r-siyah",
      mamulBeden: "41", mamulOlcuId: "b-41", proses: "Ütü", miktar: 1, birim: "ad" }])]);
  for (const u of URETIMLER) { const id = `uc-${u.no.toLowerCase()}`; const bm = Object.entries(u.bm).map(([b, m]) => ({ beden: b, miktar: m }));
    const adet = bm.reduce((t, x) => t + x.miktar, 0);
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, $2, $2, 'ekr-bot', $3, $4::jsonb, $5, $6, 'Ekran Bot', $7::jsonb, $8::jsonb, '2026-12-01T08:00:00.000Z')`,
      [id, u.no, u.proses, JSON.stringify({ renkId: u.renkId, olcuIdleri: { 40: "b-40", 41: "b-41" } }), u.renk, adet, JSON.stringify(bm),
       JSON.stringify([{ proses: u.proses, sira: 1, verildiMi: true, tamamlandiMi: false, personelId: "ekr-usta" }])]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
      values ($1, $2, $3, null, $4::jsonb, $5, true, '2026-12-01T08:10:00.000Z', false, false, 0, '{}'::jsonb)`, [`${id}-a`, id, u.proses, JSON.stringify(u.bm), adet]); }
  // UO · ESKİ USUL KAYIT (tek fiş defterinden önce, v1.733 öncesi): fiş numarası = satırın adı ("UO-Kesim", "UO-Kesim-İade",
  // "UO-Kesim-Giriş"), harekette üretim kimliği YOK. Kesim tamamlanmış: DERİ −3 çıkmış, 1 artan iade edilmiş (net 2), mamul +2 girmiş.
  await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
    values ('uc-uo', 'UO', 'UO', 'ekr-bot', 'Tamamlandı', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'::jsonb, 'Siyah', 2, 'Ekran Bot', '[{"beden":"40","miktar":2}]'::jsonb,
    '[{"proses":"Kesim","sira":1,"verildiMi":true,"tamamlandiMi":true,"personelId":"ekr-usta","tamamlanmaTarihi":"2026-09-01T09:00:00.000Z"}]'::jsonb, '2026-09-01T08:00:00.000Z')`);
  await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
    values ('uc-uo-a', 'uc-uo', 'Kesim', null, '{"40": 2}'::jsonb, 2, true, '2026-09-01T08:10:00.000Z', true, false, 0, '{"fisNo":"UO-Kesim"}'::jsonb)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('UO-Kesim', 'Üretim', '2026-09-01T09:00:00Z'), ('UO-Kesim-İade', 'Üretim', '2026-09-01T09:00:00Z'), ('UO-Kesim-Giriş', 'Üretim', '2026-09-01T09:00:00Z')`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('uo-1', 'UO-Kesim', 'v-deri', 'h-deri', -3, 'Üretim', '2026-09-01T09:00:00Z'),
    ('uo-2', 'UO-Kesim-İade', 'v-deri', 'h-deri', 1, 'Üretim', '2026-09-01T09:00:00Z'), ('uo-3', 'UO-Kesim-Giriş', 'vry-ekr-Siyah-40', 'ekr-bot', 2, 'Üretim', '2026-09-01T09:00:00Z')`);
  await c.query("commit");
  // Sunucu gerçeği: bu üretimin geçerli (iptal edilmemiş) hareketleri — hammadde ve mamul ayrı.
  const sunucu = async (no) => { const r = (await c.query(`select h.urun_id u, sum(h.miktar)::float m, count(*) filter (where h.ek ->> 'receteSatirId' is not null)::int bagli
      from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where h.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by 1 order by 1`, [`uc-${no.toLowerCase()}`])).rows;
    const o = { deri: 0, mamul: 0, bagli: 0 }; r.forEach((x) => { if (x.u === "h-deri") { o.deri = x.m; o.bagli = x.bagli; } else if (x.u === "ekr-bot") o.mamul = x.m; }); return o; };
  const fisler = async (no) => (await c.query(`select f.id, f.iptal, f.ek ->> 'receteTuketimi' isaret, f.ek ->> 'proses' proses,
      (select string_agg(coalesce(h.urun_id, '?') || ' ' || h.miktar::float || coalesce(' [' || (h.ek ->> 'receteSatirId') || ']', ''), ', ' order by h.urun_id) from public.stk_hareket h where h.fis_id = f.id) satir
      from public.stk_fis f where f.uretim_id = $1 order by f.olusturma, f.id`, [`uc-${no.toLowerCase()}`])).rows
    .map((x) => `${x.iptal ? "İPTAL " : ""}${x.proses} işaret=${x.isaret} · ${x.satir}`);
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  yaz(`ekran-uretim-cikan · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${RS}`);
  const gorulen = []; const izle = async (n = 14) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const teslim = async (no, harita) => { await kartAc(no);
    const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
    if (!(await f.count())) { yaz(`  (${no}: teslim formu yok — ekranda: ${kisa(await s.evaluate(() => document.body.innerText), 300)})`); return ""; }
    const basliklar = (await f.locator("tr").first().locator("th, td").allInnerTexts()).map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { const b = basliklar[i]; await kutular.nth(i).fill(String(harita[b] == null ? 0 : harita[b])); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await izle(14); return gorulen.join(" ‖ "); };
  // KARTIN MATRİSİ: adım tamamlandıysa detay açılır; tablo satırları ya da tablo yerine çıkan ileti okunur.
  const matris = async (no) => { await kartAc(no);
    const detay = s.locator(':text-is("detay / geri al"):visible, :text-is("detay"):visible');
    if (!(await detay.count())) return { durum: "adım tamamlanmadı (detay yok)" };
    await detay.first().click().catch(() => {}); await s.waitForTimeout(900);
    return s.evaluate(() => {
      const m = document.querySelector("[data-uretim-hammadde-matris]");
      const ileti = [...document.querySelectorAll("div")].filter((d) => d.children.length === 0 && /reçete/i.test(d.textContent || "") && /proses/i.test(d.textContent || "") && d.getBoundingClientRect().width > 0)
        .map((d) => d.textContent.trim()).filter((t) => t.length < 400);
      if (!m) return { durum: "tablo yok", ileti };
      const satir = [...m.querySelectorAll("tbody tr")].map((tr) => { const td = [...tr.querySelectorAll("td")].map((x) => x.textContent.replace(/\s+/g, " ").trim());
        // Beklenen hücresi: sayı + (varsa) ayrı "N eksik" etiketi — birleşik metin ("22 eksik") yanıltır, ayrı okunur.
        const son = tr.querySelectorAll("td")[td.length - 1]; const etiket = son.querySelector("span");
        const bek = [...son.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
        return { ad: td[0], cikan: td[td.length - 2], beklenen: bek + (etiket ? ` (${etiket.textContent.trim()})` : "") }; });
      return { durum: "tablo", satir, ileti };
    }); };
  const geriAl = async (no) => { await kartAc(no);
    const dug = () => s.locator('button[title^="Yanlış personele verilip teslim"]:visible, button[title^="Bu atamayı geri alır"]:visible');
    const detay = () => s.locator(':text-is("detay / geri al"):visible');
    if (!(await dug().count()) && (await detay().count())) { await detay().first().click().catch(() => {}); await s.waitForTimeout(1200); }
    const n = await dug().count(); if (!n) return `Geri Al düğmesi bulunamadı`;
    await dug().last().click(); await s.waitForTimeout(800);
    const ev = s.locator("[data-evet-temizle]:visible, [data-onay-evet]:visible").first(); if (await ev.count()) await ev.click().catch(() => {});
    await izle(12); return `${n} teslimden sonuncusu geri alındı${gorulen.length ? " · bildirim: " + kisa(gorulen.join(" ‖ "), 160) : ""}`; };
  const ozet = (m) => m.durum === "tablo" ? m.satir.map((x) => `${x.ad} | çıkan ${x.cikan} | beklenen ${x.beklenen}`) : [m.durum, ...(m.ileti || [])];
  const adim = async (no, baslik) => { const sv = await sunucu(no); const m = await matris(no);
    yaz(`  ${baslik}: sunucu ${JSON.stringify(sv)} · fişler ${JSON.stringify(await fisler(no))}`); yaz(`    kart: ${JSON.stringify(ozet(m))}`); return { sv, m }; };
  const cikanBeklenen = (m) => m.durum === "tablo" ? m.satir.map((x) => [x.ad, x.cikan, x.beklenen]) : m.durum;

  yaz(`\n■ UT · Siyah 40×1 41×1 · Kesim tam teslim → geri al → yeniden teslim (reçete: DERİ 1 × 2 = 2)`);
  yaz(`  teslim: ${kisa(await teslim("UT", { 40: 1, 41: 1 }), 200)}`);
  let r = await adim("UT", "tam teslimden sonra");
  k_("UT-1 · sunucu: DERİ −2 reçete satırına bağlı, mamul +2", r.sv, { deri: -2, mamul: 2, bagli: 1 });
  k_("UT-2 · kart: Çıkan = Beklenen = 2, eksik yok", cikanBeklenen(r.m), [["DERİ · Siyah", "2 ad", "2"]]);
  yaz(`  geri al: ${await geriAl("UT")}`);
  r = await adim("UT", "geri almadan sonra");
  k_("UT-3 · geri alma: sunucuda geçerli hareket kalmadı, adım açık (kartta matris yok)", [r.sv, r.m.durum], [{ deri: 0, mamul: 0, bagli: 0 }, "adım tamamlanmadı (detay yok)"]);
  yaz(`  yeniden teslim: ${kisa(await teslim("UT", { 40: 1, 41: 1 }), 200)}`);
  r = await adim("UT", "yeniden teslimden sonra");
  k_("UT-4 · yeniden teslim: iptal edilen fiş Çıkan'a SAYILMAZ (2, 4 değil)", [r.sv, cikanBeklenen(r.m)], [{ deri: -2, mamul: 2, bagli: 1 }, [["DERİ · Siyah", "2 ad", "2"]]]);

  yaz(`\n■ UK · Siyah 40×2 41×2 · Kesim kısmi (41×2) → kalan (40×2) → son teslimi geri al → kalanı yeniden teslim (beklenen 4)`);
  yaz(`  1. kısmi: ${kisa(await teslim("UK", { 40: 0, 41: 2 }), 200)}`);
  r = await adim("UK", "1. kısmiden sonra");
  k_("UK-1 · kısmi: sunucu DERİ −2 / mamul +2; adım tamamlanmadı", [r.sv, r.m.durum], [{ deri: -2, mamul: 2, bagli: 1 }, "adım tamamlanmadı (detay yok)"]);
  yaz(`  2. kısmi (kalan): ${kisa(await teslim("UK", { 40: 2 }), 200)}`);
  r = await adim("UK", "2. kısmiden sonra");
  k_("UK-2 · iki kısmi teslim TOPLANIR: sunucu DERİ −4, kart Çıkan 4 = Beklenen 4", [r.sv, cikanBeklenen(r.m)], [{ deri: -4, mamul: 4, bagli: 2 }, [["DERİ · Siyah", "4 ad", "4"]]]);
  yaz(`  geri al (son teslim): ${await geriAl("UK")}`);
  r = await adim("UK", "son teslim geri alındıktan sonra");
  k_("UK-3 · son teslim geri alındı: sunucu DERİ −2, adım yeniden açık", [r.sv, r.m.durum], [{ deri: -2, mamul: 2, bagli: 1 }, "adım tamamlanmadı (detay yok)"]);
  yaz(`  kalan yeniden teslim: ${kisa(await teslim("UK", { 40: 2 }), 200)}`);
  r = await adim("UK", "kalan yeniden teslim edildikten sonra");
  k_("UK-4 · yeniden tamamlandı: Çıkan 4 (iptal edilen 2. teslim sayılmadı) = Beklenen 4", [r.sv, cikanBeklenen(r.m)], [{ deri: -4, mamul: 4, bagli: 2 }, [["DERİ · Siyah", "4 ad", "4"]]]);

  yaz(`\n■ UE · Taba 40×2 · Kesim — reçetenin Kesim satırı yalnız Siyah mamul için (EŞLEŞME YOK)`);
  const sonTeslim = await teslim("UE", { 40: 2 }); yaz(`  teslim: ${kisa(sonTeslim, 400)}`);
  const ue = await adim("UE", "teslimden sonra");
  const ueAtama = (await c.query(`select tamamlandi_mi t from public.uretim_atamalari where uretim_id = 'uc-ue'`)).rows.map((x) => x.t);
  // Sürüm 12 (KR094): proses satırı var, hiçbiri Taba'ya uymuyor → teslim durur, HİÇBİR şey yazılmaz (fiş yok, atama açık).
  if (RS >= 13) { k_("UE-1 · R13: teslim DURDU — ürünün reçetesinde Taba'ya bağlı HİÇ satır yok (KR095); fiş yok, stok yok, atama açık, ekranda neden ve yapılacak iş görünür",
    [ue.sv, await fisler("UE"), ueAtama, ue.m.durum, /Reçetede bu üretimin "Taba" rengine bağlı hiçbir satır yok — teslim kaydedilmedi\. Reçeteye bu rengin satırlarını ekleyin/.test(sonTeslim)],
    [{ deri: 0, mamul: 0, bagli: 0 }, [], [false], "adım tamamlanmadı (detay yok)", true]); }
  else if (RS >= 12) { k_("UE-1 · R12: teslim DURDU — fiş yok, stok yok, atama açık, ekranda KR094 nedeni ve yapılacak iş görünür", [ue.sv, await fisler("UE"), ueAtama, ue.m.durum, /Reçetede "Kesim" adımının "Taba" rengine uyan satırı yok — teslim kaydedilmedi\. Reçeteye bu rengin satırını ekleyin/.test(sonTeslim)],
    [{ deri: 0, mamul: 0, bagli: 0 }, [], [false], "adım tamamlanmadı (detay yok)", true]); }
  else k_("UE-1 · istemci yalnız mamul yazdı, sunucu (R11) KABUL ETTİ: DERİ 0, mamul +2, fiş işaretli (receteTuketimi)", [ue.sv, (await fisler("UE")).map((x) => x.split(" · ")[0])], [{ deri: 0, mamul: 2, bagli: 0 }, ["Kesim işaret=true"]]);

  yaz(`\n■ UD · Siyah 40×2 · Dikim — reçetede Dikim satırı HİÇ yok (meşru tüketimsiz proses)`);
  yaz(`  teslim: ${kisa(await teslim("UD", { 40: 2 }), 200)}`);
  const ud = await adim("UD", "teslimden sonra");
  k_("UD-1 · sunucu: DERİ 0, mamul +2 (meşru)", ud.sv, { deri: 0, mamul: 2, bagli: 0 });
  // Ayrım: sunucu yükü ikisinde AYNI (yalnız mamul, işaretli). Ayrım ancak reçeteden: prosesin satırı var ama bu üretime uymuyor ↔ hiç yok.
  if (RS < 12) k_("AYRIM · kart eşleşmeyen reçeteyi (UE) meşru tüketimsiz prosesten (UD) ayrı gösterir", [ue.m.ileti && ue.m.ileti.some((t) => /uymuyor/.test(t)), ud.m.ileti && ud.m.ileti.some((t) => /tanımlı değil/.test(t)) && !ud.m.ileti.some((t) => /uymuyor/.test(t))], [true, true]);
  else k_("UD-2 · R12: reçetesiz proses (Dikim) DURMADI; kart \"tanımlı değil\" der", [ud.m.ileti && ud.m.ileti.some((t) => /tanımlı değil/.test(t))], [true]);

  yaz(`\n■ UB · Siyah 40×2 · Ütü — rengi uyan satır var ama yalnız 41 bedeni için (sürüm 12 kapsamı DIŞI: renk uyuyor)`);
  const ubTeslim = await teslim("UB", { 40: 2 }); yaz(`  teslim: ${kisa(ubTeslim, 300)}`);
  const ub = await adim("UB", "teslimden sonra");
  // Sürüm 14 (KR096, AÇIK-1): rengi uyan Ütü satırı yalnız 41 için, teslim 40 → 40'ın kapsamı yok, mamul girişi ve tüketim birlikte reddedilir.
  if (RS >= 14) k_("UB-1 · R14: beden kapsamı yok (Ütü satırı yalnız 41, teslim 40) — teslim DURDU (KR096); fiş / stok yok, ekranda neden ve yapılacak iş",
    [ub.sv, await fisler("UB"), /Reçetede "Ütü" adımında "DERİ" için "40" bedeninin satırı yok — teslim kaydedilmedi\. Reçeteye bu bedenin satırını ekleyin/.test(ubTeslim)], [{ deri: 0, mamul: 0, bagli: 0 }, [], true]);
  else k_("UB-1 · beden uyumsuzluğu durdurulmaz (kural yalnız renk): DERİ 0, mamul +2; kart \"uymuyor\" uyarısı gösterir", [ub.sv, ub.m.ileti && ub.m.ileti.some((t) => /uymuyor/.test(t))], [{ deri: 0, mamul: 2, bagli: 0 }, true]);

  yaz(`\n■ UV · CANLI OLAY: Taba 40×2, tek varsayılan "Üretim" adımı (reçetede Taba satırı yok)`);
  const uvTeslim = await teslim("UV", { 40: 2 }); yaz(`  teslim: ${kisa(uvTeslim, 400)}`);
  const uv = await adim("UV", "teslimden sonra");
  const uvAtama = (await c.query(`select tamamlandi_mi t from public.uretim_atamalari where uretim_id = 'uc-uv'`)).rows.map((x) => x.t);
  if (RS >= 13) k_("UV-1 · R13: 'Üretim' adımlı mevcut üretimin teslimi DURDU (KR095) — fiş / stok yok, atama açık", [uv.sv, await fisler("UV"), uvAtama, /KR095/.test(uvTeslim)], [{ deri: 0, mamul: 0, bagli: 0 }, [], [false], true]);
  else k_(`UV-1 · R${RS}: canlıdaki gibi KABUL — yalnız mamul +2, hammadde 0 (açık)`, [uv.sv, uvAtama], [{ deri: 0, mamul: 2, bagli: 0 }, [true]]);

  yaz(`\n■ UO · eski usul kayıt (fiş no = satır adı, üretim kimliği yok): DERİ −3, iade +1, mamul girişi +2 · beklenen 2`);
  const uo = await matris("UO"); yaz(`    kart: ${JSON.stringify(ozet(uo))}`);
  k_("UO · eski kayıt hâlâ bulunur; Çıkan NET (3 − 1 iade = 2), mamul girişi hammadde tablosuna girmez", cikanBeklenen(uo), [["DERİ · Siyah", "2 ad", "2"]]);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-uretim-cikan-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
