#!/usr/bin/env node
// İNCELEME · 198e CANLI KABUL TESTİ TASLAĞININ YEREL DOĞRULAMASI (8 Aralık 2026). Kullanıcının "seçenek 2" taslağı: YENİ TEST mamul + YENİ TEST
// hammadde, tek proses, iki beden (40/41), 6 çift; reçete 1 metre/çift; açılış 10 metre; işler 4 + 2. Amaç: canlıda yapılacak her adımı
// ÖNCE yerelde aynı istemciyle (1.744.293) + güncel 196 (KR157) + kapı 1.744.293 + R18 ile EKRANDAN yürütmek ve her aşamada 197 kabul sorgusunu
// BİREBİR (yalnız emir no / proses yerine konur) çalıştırıp ELLE yazılmış beklentilerle karşılaştırmak. Ölçer; src/ ve SQL paketlerine dokunmaz.
//
// NEDEN YENİ SENARYO: 197 provası (claude-i3-atama-kaybi.js KP) hazır S4 görüntüsüyle (fikstür kartları, emir doğrudan SQL) koşuyordu. Canlıda
// kartlar, açılış stoğu, müşteri, sipariş, planlama ve iş verme EKRANDAN yapılacak; bu dosya o adımları ekrandan yapar (fikstürden yalnız
// personel cari "ZC Usta" ve proses tanımı "Üretim" gelir — canlıda bunlar kullanıcının mevcut tanımlarıdır, yeni kayıt açılmaz).
//
// BEKLENTİLER ELLE (reçeteden; istemci kodundan bağımsız): 1 m/çift · 6 çift (40:3, 41:3) · açılış 10 m. Teslim 4 = 40:2 + 41:2 → 4 m tüketim;
// teslim 2 = 40:1 + 41:1 → 2 m. Teslimi geri al (2'lik iş) → 2 m depoya, tüketim 4'e iner, 2 çift mamul çıkar. İş vermeyi iptal et → hammadde,
// rezervasyon, mamul, işçilik, ÜRT fişleri DEĞİŞMEZ; yalnız 2'lik atama kalkar (dağıtılacak kalan 2, açık iş 0). Fark çıkarsa beklenti
// DEĞİŞTİRİLMEZ, fark olduğu gibi yazılır.
//
// Koşu: NODE_PATH=… PW_CHROMIUM=… KOPRU_PG=… ISTEMCI_DIZIN=<depo> node test/inceleme/claude-198e-kabul-taslak.js [U5,U0]
//   U5 = reçetede Üretim işçiliği 5 ₺/çift (ücretli) · U0 = işçilik boş (ücretsiz). Şablon: ZINCIR_SABLON (varsayılan pk247c180) +
//   zincir-fikstur.sql + 196-is-verme-iptal-uygula.sql + kapı 1.744.293. Veritabanları `k198e_` önekli.
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "../..");
process.env.ISTEMCI_DIZIN = ISTEMCI; process.env.TESLIM_KAPISI = "1";
const { ekranAc, yenile, girisYap, O } = require(path.join(ISTEMCI, "test/ekran/ortak-ekran.js"));
const SABLON = process.env.ZINCIR_SABLON || "pk247c180";
const SECIM = (process.argv[2] || "U5,U0").split(",");
const FIKSTUR = path.join(__dirname, "zincir-fikstur.sql");
const P196 = path.join(ISTEMCI, "stok-v2/guvenlik/196-is-verme-iptal-uygula.sql");
const K197 = path.join(ISTEMCI, "stok-v2/guvenlik/197-kabul-testi-salt-okur.sql");
const KAPI = "1.744.293";
const HAM = "TEST Kabul 293 Hammadde", MAM = "TEST Kabul 293", MUS = "TEST Kabul 293 Müşteri", PROSES = "Üretim", PERSONEL = "zc-usta";
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const psql = (db, args) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-d", db, ...args], { stdio: "pipe" }).toString();
const tek = (db, sql) => psql(db, ["-Atc", sql]).trim();
const yaz = (...x) => console.log(...x);
let gecen = 0, kalan = 0; const SONUC = []; const ADIM = [];   // ADIM: ekrandan yapılan her adım (menü yolu + düğme) — belgenin (a) bölümü

// ── VERİTABANI ──
function dbKur(ad) {
  const db = `k198e_${ad}`.toLowerCase();
  psql("postgres", ["-qc", `drop database if exists ${db}`]); psql("postgres", ["-qc", `create database ${db} template ${SABLON}`]);
  psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", FIKSTUR]);
  psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", P196]);
  psql(db, ["-v", "ON_ERROR_STOP=1", "-qc", `update public.stk_ayar set min_istemci_surum = '${KAPI}' where id = 'tekil'`]);
  return db;
}

// ── EKRAN YARDIMCILARI ──
async function ac(db) {
  const a = await ekranAc(db, { mudahale: async (s) => { await s.addInitScript(() => { window.__iletiler = []; window.__gorulen = new Set();   // görülen ileti bir kez alınır (ekranda duran iletiler sonraki adıma karışmasın)
    const gor = () => document.querySelectorAll("[data-toast]").forEach((x) => { const t = x.innerText.replace(/\s+/g, " ").trim(); if (t && !window.__gorulen.has(t)) { window.__gorulen.add(t); window.__iletiler.push(t); } });
    document.addEventListener("DOMContentLoaded", () => new MutationObserver(gor).observe(document.body, { childList: true, subtree: true, characterData: true })); }); } });
  await a.sayfa.setViewportSize({ width: 1300, height: 1100 });
  a.sayfa.on("dialog", (x) => { yaz(`    [onay penceresi] ${kisa(x.message(), 200)} → Tamam`); x.accept().catch(() => {}); });
  return a;
}
const iletiAl = async (s) => { const t = await s.evaluate(() => { const x = window.__iletiler || []; window.__iletiler = []; return x.join(" ‖ "); }).catch(() => ""); return kisa(t, 400); };
const tikla = async (s, re) => { const b = s.locator("button:visible", { hasText: re }); if (!(await b.count())) throw new Error(`düğme yok: ${re}`); await b.first().click(); await s.waitForTimeout(700); };
const menu = async (s, grup, oge) => { await s.keyboard.press("Escape").catch(() => {}); await s.locator(`[data-nav-grup="${grup}"]`).first().click(); await s.waitForTimeout(400);
  await s.locator(`[data-nav="${oge}"]:visible`).first().click(); await s.waitForTimeout(1200); };
const uid = (db, ad) => tek(db, `select id from public.urunler where lower(ad) = lower('${ad}')`);
async function adim(s, metin, fn) { await fn(); const i = await iletiAl(s); ADIM.push(`${metin}${i ? `  → ileti: "${i}"` : ""}`); yaz(`  ✓ ${metin}${i ? `  → "${i}"` : ""}`); }

// ── KURULUM (EKRANDAN) ──
async function kurulum(s, db, ucret) {
  await adim(s, `Depo › Stok › "Ürün Ekle" · Ad "${HAM}" · Birim metre · Renk kullanımı "Renksiz" · "Bu üründe beden/ölçü yok" işaretli · "Matris Oluştur" · "Kaydet"`, async () => {
    await menu(s, "Depo", "Stok"); await tikla(s, /Ürün Ekle/);
    await s.locator("[data-ad-alani]:visible").fill(HAM);
    await s.locator("label", { hasText: /^Birim/ }).locator("select").selectOption("metre");
    await s.locator('[data-renk-kullanimi-secenek="renksiz"]:visible').click(); await s.waitForTimeout(300);
    await s.locator("label", { hasText: "Bu üründe beden/ölçü yok" }).locator("input").check(); await s.waitForTimeout(300);
    await tikla(s, /Matris Oluştur/); await tikla(s, /Kaydet/); await s.waitForTimeout(3000); });
  await adim(s, `Depo › Stok › "Stok Girişi" · Ürün "${HAM}" · Renk "Standart" (renksiz kartta tek seçenek) · Miktar 10 · "Kaydet"`, async () => {
    await menu(s, "Depo", "Stok"); await tikla(s, /Stok Girişi/); await s.waitForTimeout(600);
    await s.locator("[data-stok-giris-urun]").selectOption(uid(db, HAM)); await s.waitForTimeout(600);
    await s.locator("[data-stok-giris-renk]").selectOption({ index: 1 }); await s.waitForTimeout(500);
    await s.locator("[data-stok-giris-miktar]:visible").first().fill("10"); await s.waitForTimeout(300);
    await tikla(s, /Kaydet/); await s.waitForTimeout(3500); });
  await adim(s, `Depo › Ürün Stok › "Ürün Ekle" · Ad "${MAM}" · Birim çift · Renk ara "Siyah" → "1055 - Siyah" (yerel; canlıda mevcut bir renk) · Bedenler 40, 41 · "Matris Oluştur" · "Kaydet"`, async () => {
    await menu(s, "Depo", "Ürün Stok"); await tikla(s, /Ürün Ekle/);
    await s.locator("[data-ad-alani]:visible").fill(MAM);
    await s.locator("label", { hasText: /^Birim/ }).locator("select").selectOption("çift");
    await s.locator("[data-renk-ekle-arama]:visible").fill("Siyah"); await s.waitForTimeout(700);
    await s.locator('[data-aramali-secenek="Siyah"]:visible').first().click(); await s.waitForTimeout(500);
    for (const b of ["40", "41"]) await s.locator("button:visible", { hasText: new RegExp("^" + b + "$") }).first().click();
    await s.waitForTimeout(300); await tikla(s, /Matris Oluştur/); await tikla(s, /Kaydet/); await s.waitForTimeout(3500); });
  await adim(s, `Depo › Ürün Stok › "${MAM.replace("TEST", "Test")}" kartı › "Reçete" sekmesi · Proses "${PROSES}" · "Hammadde ara…" → "${HAM.replace("TEST", "Test")}" · Miktar 1 (Tüm Bedenler) · "Reçeteye Ekle"` +
    (ucret ? ` · "İşçilik (₺/adet):" ${ucret}` : ` · "İşçilik (₺/adet):" BOŞ`) + ` · "Reçeteyi onayla"`, async () => {
    await menu(s, "Depo", "Ürün Stok");
    await s.getByText(MAM.replace("TEST", "Test"), { exact: true }).first().click(); await s.waitForTimeout(1500);
    await s.locator('[data-kart-sekme="recete"]:visible').click(); await s.waitForTimeout(800);
    await s.locator("label", { hasText: /^Proses/ }).locator("select").first().selectOption(PROSES); await s.waitForTimeout(300);
    await s.locator('input[placeholder="Hammadde ara…"]:visible').fill("Test Kabul"); await s.waitForTimeout(800);
    await s.locator(`[data-urun-oneri="${HAM.replace("TEST", "Test")}"]:visible`).first().click(); await s.waitForTimeout(800);
    await s.locator("label", { hasText: /^Miktar/ }).locator("input").fill("1"); await s.waitForTimeout(300);
    await tikla(s, /Reçeteye Ekle/); await s.waitForTimeout(1500);
    if (ucret) { const i = s.locator("label", { hasText: "İşçilik (₺/adet):" }).locator("input").first(); await i.fill(String(ucret)); await i.blur(); await s.waitForTimeout(1500); }
    await s.locator("[data-recete-onayla]:visible").click(); await s.waitForTimeout(1500); await s.keyboard.press("Escape"); });
  await adim(s, `Finans › Cari › "Cari Ekle" · Unvan "${MUS}" · Tip Müşteri · "Kaydet"`, async () => {
    await menu(s, "Finans", "Cari"); await tikla(s, /Cari Ekle/);
    await s.locator('input[placeholder="Örn. Deniz Ayakkabıcılık"]:visible').fill(MUS);
    await s.locator("[data-cari-tip-secici]:visible").selectOption("Müşteri"); await s.waitForTimeout(300);
    await s.locator("[data-cari-form-seridi] button", { hasText: /Kaydet/ }).first().click(); await s.waitForTimeout(3000); });
  await adim(s, `Siparişler › Sipariş › "Yeni Sipariş" · Müşteri ara "Kabul 293" → seç · Ürün ara "Kabul 293" → "${MAM.replace("TEST", "Test")}" · Renk "1055 - Siyah" · Miktar 40: 3, 41: 3 · Birim Fiyat 0 · "Ekle" · "Siparişi Kaydet"`, async () => {
    await menu(s, "Siparişler", "Sipariş"); await tikla(s, /Yeni Sipariş/); await s.waitForTimeout(800);
    await s.locator("[data-siparis-cari]:visible").fill("Kabul 293"); await s.waitForTimeout(900);
    await s.locator("[data-cari-secenek]:visible").first().click(); await s.waitForTimeout(600);
    await s.locator("[data-siparis-urun]:visible").fill("Kabul 293"); await s.waitForTimeout(900);
    await s.locator(`[data-urun-oneri="${MAM.replace("TEST", "Test")}"]:visible`).first().click(); await s.waitForTimeout(800);
    const renk = s.locator("[data-siparis-renk-arama]:visible");
    if ((await renk.inputValue()) !== "1055 - Siyah") { await renk.click(); await s.waitForTimeout(500); await tikla(s, /1055 - Siyah/); }
    await s.locator('[data-olcu-miktar="40"]:visible').fill("3"); await s.locator('[data-olcu-miktar="41"]:visible').fill("3");
    await s.locator("[data-siparis-birim-fiyat]:visible").fill("0"); await s.waitForTimeout(300);
    await s.locator("[data-kalemlere-ekle]:visible").click(); await s.waitForTimeout(800);
    await s.locator("[data-siparis-kaydet]:visible").click(); await s.waitForTimeout(3500); });
  const sno = tek(db, `select p.siparis_no from public.siparisler p join public.cariler c on c.id = p.cari_id where c.unvan ilike '%kabul 293%'`);
  await adim(s, `Siparişler › Sipariş › ${sno} satırı (tam ekran) › "Tedarik Planlama" · satır Tip "Üretilecek" · beden kutuları 40: 3, 41: 3 · "Onayla"`, async () => {
    await menu(s, "Siparişler", "Sipariş");
    const cip = s.locator('[data-durum-cip="Tümü"]:visible'); if (await cip.count()) { await cip.first().click(); await s.waitForTimeout(400); }
    await s.locator(`[data-siparis-tam-ekran="${sno}"]`).first().click(); await s.waitForTimeout(1500);
    const sel = () => s.locator("select:visible", { has: s.locator('option[value="Uretim"]') });
    if (!(await sel().count())) { await s.locator('[data-kart-bolum="planlama"]:visible').first().click().catch(() => {}); await s.waitForTimeout(800); }
    await sel().first().selectOption("Uretim"); await s.waitForTimeout(500);
    const k = sel().first().locator("xpath=ancestor::tr[1]").locator('input[type="number"]'); const n = await k.count();
    for (let i = 0; i < n; i++) await k.nth(i).fill("3");
    await s.locator("button:visible", { hasText: /^Onayla$/ }).first().click(); await s.waitForTimeout(4000); });
  return { sno, no: tek(db, `select siparis_no from public.uretim where urun_id = '${uid(db, MAM)}'`) };
}

// ── ÜRETİM KARTI ──
async function uretimKartiAc(s, no) {
  await yenile(s); await s.waitForTimeout(1200);
  for (let i = 0; i < 10 && !(await s.locator('[data-nav="Üretim"]').count()); i++) { await girisYap(s).catch(() => {}); await s.waitForTimeout(1500); }
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
  await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }); await s.waitForTimeout(1300);
}
async function isiVer(s, no) {
  await uretimKartiAc(s, no);
  const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) });
  const kutular = await s.locator("label:visible", { hasText: /kalan/ }).allInnerTexts();
  await sec.last().selectOption(PERSONEL); await s.waitForTimeout(300);
  await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3000);
  return kutular.map((x) => kisa(x, 30)).join(" · ");
}
// TESLİM: kartta "Teslim Al · N adet verilmişti" formu; SAĞLAM satırında beden başına kutu (40, 41) — 293 kutuları VERİLEN ile önceden doldurur.
async function teslim(s, no, b40, b41) {
  await uretimKartiAc(s, no);
  const dug = s.locator("[data-teslim-al]:visible").first();
  const f = dug.locator("xpath=ancestor::div[.//table][1]");
  const baslik = kisa((await f.innerText()).split("\n")[0], 60);
  const k = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
  const once = [await k.nth(0).inputValue(), await k.nth(1).inputValue()];
  await k.nth(0).fill(String(b40)); await k.nth(1).fill(String(b41)); await k.nth(1).blur().catch(() => {}); await s.waitForTimeout(300);
  await dug.click(); await s.waitForTimeout(5500);
  return `form "${baslik}" · SAĞLAM kutuları önceden ${once.join("/")} → ${b40}/${b41} · "Teslim Al"`;
}
async function teslimGeriAl(s, no, atama) {
  await uretimKartiAc(s, no);
  const t = s.locator(`[data-teslim-geri-al="${atama}"]:visible`);
  if (!(await t.count())) { const det = s.getByText("detay / geri al"); if (await det.count()) { await det.last().click(); await s.waitForTimeout(900); } }
  const metin = kisa(await t.first().innerText().catch(() => "?"), 40);
  await t.first().click(); await s.waitForTimeout(7000);
  return `teslim satırındaki "${metin}" düğmesi [data-teslim-geri-al]`;
}
async function iptalPanel(s, no, atama) {
  await uretimKartiAc(s, no);
  const d = s.locator(`[data-is-verme-iptal="${atama}"]:visible`); if (!(await d.count())) return { durum: "düğme yok" };
  const dm = kisa(await d.first().innerText(), 40);
  await d.first().click(); await s.waitForTimeout(900);
  const p = s.locator(`[data-is-verme-iptal-onay="${atama}"]`);
  return { durum: (await p.count()) ? "onay açık" : "onay açılmadı", dugme: dm, panel: (await p.count()) ? kisa(await p.innerText(), 400) : "-" };
}
// Proses Planlama (Planlama › Proses › Üretim sekmesi): emrin satırındaki kalan / açık iş — 197 provasıyla aynı okuma.
async function planlamaKalan(s, no) {
  await s.getByRole("button", { name: "Planlama", exact: true }).first().click().catch(() => {}); await s.waitForTimeout(700);
  await s.locator('[data-planlama-alt="proses"]:visible').first().click().catch(() => {}); await s.waitForTimeout(500);
  await s.locator(`[data-proses-sekme="${PROSES}"]:visible`).first().click().catch(() => {}); await s.waitForTimeout(700);
  return s.evaluate((no) => { const gor = (e) => e.getBoundingClientRect().width > 0;
    const satir = [...document.querySelectorAll(`[data-bekleyen-is="${no}"], [data-planlanan-is="${no}"]`)].filter(gor)[0];
    if (!satir) return { kalan: 0, metin: `emir ${no} listede YOK (kalan 0)` };
    const k = satir.querySelector("[data-proses-kalan]"), a = satir.querySelector("[data-proses-acik-is]");
    return { kalan: k ? Number(k.getAttribute("data-proses-kalan")) : "?", metin: `emir ${no} kalan ${k ? k.getAttribute("data-proses-kalan") : "?"} · açık iş ${a ? a.getAttribute("data-proses-acik-is") : 0}` }; }, String(no));
}

// ── ÖLÇÜM ──
// 197 sorgusu BİREBİR: dosya okunur, yalnız iki parametre yerine konur. Atamalar miktara göre sıralı "6v-", "4vt" … biçimine indirgenir
// (kimlik canlıda farklı olacağından beklenti kimliksiz yazılır).
function k197(db, no) {
  const sql = fs.readFileSync(K197, "utf8").replace("'<YENİ-TEST-EMİR>'::text", `'${no}'::text`).replace("'Üretim'::text as proses", `'${PROSES}'::text as proses`);
  const satir = psql(db, ["-v", "ON_ERROR_STOP=1", "-At", "-F", "\t", "-c", sql]).split("\n").filter(Boolean).map((x) => x.split("\t"));
  const b = (ad) => satir.filter((x) => x[1] === ad).map((x) => x[2]); const sayi = (m) => (m ? Number(m[1]) : null);
  const kon = b("kontrol")[0] || "", emir = b("emir")[0] || "", ad = b("adım")[0] || "", kal = b("kalan (sunucu)")[0] || "";
  const atama = b("atama").map((x) => { const m = x.match(/miktar (\S+) · verildi (\S+) · teslim (\S+) · tamir (\S+)/);
    return m ? `${Number(m[1])}${m[2] === "true" ? "v" : "-"}${m[3] === "true" ? "t" : "-"}${m[4] === "true" ? "T" : ""}` : "?"; }).sort();
  const fis = b("fiş"); const rez = b("rezervasyon");
  return { satir,
    emirSay: sayi(kon.match(/emir bulundu: (\d+)/)), kapi: (kon.match(/min_istemci_surum: (\S+)/) || [])[1], islev: (kon.match(/is_verme_iptal işlevi: (\S+)/) || [])[1],
    kr156: (kon.match(/KR156 tetikleyicisi: (\S+)/) || [])[1], asama: (emir.match(/aşama (\S+)/) || [])[1], stoga: (emir.match(/stoğa (\S+)/) || [])[1],
    adimVerildi: (ad.match(/verildiMi (\S+)/) || [])[1], adimTamam: (ad.match(/tamamlandiMi (\S+)/) || [])[1], atamalar: JSON.stringify(atama),
    basitKalan: sayi(kal.match(/basit kalan (\S+)/)), acikIs: sayi(kal.match(/açık iş \(verildi, teslimsiz\) (\S+)/)), teslimAlinan: sayi(kal.match(/teslim alınan (\S+)/)),
    defter: b("istek defteri (196)").length, arsivAtama: b("silinen arşivi").filter((x) => / uretim_atamalari DELETE · /.test(x)).length,
    fis: `${fis.filter((x) => /iptal false/.test(x)).length} geçerli / ${fis.filter((x) => /iptal true/.test(x)).length} iptal`,
    rezSatir: rez.length, rezMiktar: rez.reduce((t, x) => t + Number((x.match(/miktar (\S+)/) || [])[1] || 0), 0),
    rezTuketilen: rez.reduce((t, x) => t + Number((x.match(/tüketilen (\S+)/) || [])[1] || 0), 0),
    acikRez: rez.reduce((t, x) => t + Number((x.match(/açık (\S+)$/) || [])[1] || 0), 0) };
}
// EK ÖLÇÜM (197 dışı; canlıda ekrandan okunacak değerlerin sunucu karşılığı): hammadde/mamul stok (stk_stok), hareket toplamı (kırpma yok),
// MNL fişi, ÜRT fişleri, işçilik (personel cari), müşteri cari, ayrılmış (rezervasyon açığı), atamaların beden dağılımı.
function ek(db, no) {
  const ham = uid(db, HAM), mam = uid(db, MAM);
  const r = JSON.parse(tek(db, `select json_build_object(
    'hamStok', (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = '${ham}'),
    'hamHareket', (select coalesce(sum(miktar), 0) from public.stk_hareket where urun_id = '${ham}' and not iptal),
    'hamAyrilmis', (select coalesce(sum(miktar - coalesce(tuketilen, 0)), 0) from public.stok_rezervasyonlari where urun_id = '${ham}'),
    'm40', (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = '${mam}' and olcu_ad = '40'),
    'm41', (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = '${mam}' and olcu_ad = '41'),
    'mamHareket', (select coalesce(sum(miktar), 0) from public.stk_hareket where urun_id = '${mam}' and not iptal),
    'mnl', (select count(*) from public.stk_fis f where not coalesce(f.iptal, false) and exists (select 1 from public.stk_hareket h where h.fis_id = f.id and h.urun_id = '${ham}') and f.uretim_id is null),
    'iscilik', (select coalesce(sum(tutar), 0) from public.car_hareket where cari_id = '${PERSONEL}' and not coalesce(iptal, false)),
    'iscilikSatir', (select count(*) from public.car_hareket where cari_id = '${PERSONEL}'),
    'musteri', (select count(*) from public.car_hareket h join public.cariler c on c.id = h.cari_id where c.unvan ilike '%kabul 293%'),
    'bedenler', (select coalesce(string_agg(a.miktar || '=' || coalesce(a.beden_miktarlari::text, '-'), ' ; ' order by a.miktar desc), '-') from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id where u.siparis_no = '${no}'))`));
  for (const k of Object.keys(r)) if (typeof r[k] === "string" && k !== "bedenler" && !isNaN(Number(r[k]))) r[k] = Number(r[k]);
  return r;
}
async function olc(db, s, no, ad, etiket, bek) {
  const r = k197(db, no), e = ek(db, no), pl = await planlamaKalan(s, no);
  const gercek = { ...r, ...e, planlamaKalan: pl.kalan };
  const sonuc = Object.entries(bek).map(([k, b]) => [k, gercek[k], b]);
  const kotu = sonuc.filter(([, x, b]) => String(x) !== String(b)); gecen += sonuc.length - kotu.length; kalan += kotu.length;
  yaz(`  ── ${etiket}: ${sonuc.length - kotu.length}/${sonuc.length}${kotu.length ? " ✗ " + kotu.map(([k, x, b]) => `${k}: ${x} (beklenen ${b})`).join(" · ") : " ✓"}`);
  yaz(`    ek: hammadde stk_stok ${e.hamStok} (hareket Σ ${e.hamHareket}) · ayrılmış ${e.hamAyrilmis} · mamul 40=${e.m40} 41=${e.m41} (hareket Σ ${e.mamHareket}) · MNL ${e.mnl} · işçilik Σ ${e.iscilik} (${e.iscilikSatir} satır) · müşteri cari satırı ${e.musteri} · atama bedenleri ${e.bedenler}`);
  yaz(`    Proses Planlama: ${pl.metin}`);
  for (const x of r.satir) yaz(`      | ${x[0]} ${x[1]} | ${kisa(x[2].replace(/zaman \(UTC\): .*$/, "zaman …").replace(/^\d\d:\d\d:\d\d UTC · /, "… UTC · "), 220)}`);
  SONUC.push([ad, etiket, kotu.length ? `✗ ${kotu.map((x) => x[0]).join("; ")}` : `✓ ${sonuc.length}/${sonuc.length}`]);
  return gercek;
}

// ── ELLE BEKLENTİLER ── (u = işçilik ₺/çift; 0 = ücretsiz)
const B = (u) => {
  const ortak = { emirSay: 1, kapi: KAPI, islev: "var", kr156: "var", rezSatir: 1, rezMiktar: 6, mnl: 1, musteri: 0, stoga: "false" };
  const T0 = { ...ortak, asama: "Planlandı", adimVerildi: "false", adimTamam: "false", atamalar: "[]", basitKalan: 6, acikIs: 0, teslimAlinan: 0, defter: 0, arsivAtama: 0,
    fis: "0 geçerli / 0 iptal", rezTuketilen: 0, acikRez: 6, hamStok: 10, hamHareket: 10, hamAyrilmis: 6, m40: 0, m41: 0, mamHareket: 0, iscilik: 0, planlamaKalan: 6 };
  const T1 = { ...T0, asama: "Üretim", adimVerildi: "true", atamalar: JSON.stringify(["6v-"]), basitKalan: 0, acikIs: 6, planlamaKalan: 0 };
  const T2 = { ...T1, atamalar: JSON.stringify(["2v-", "4vt"]), acikIs: 2, teslimAlinan: 4, fis: "1 geçerli / 0 iptal", rezTuketilen: 4, acikRez: 2,
    hamStok: 6, hamHareket: 6, hamAyrilmis: 2, m40: 2, m41: 2, mamHareket: 4, iscilik: 4 * u };
  const A0 = { ...T2, asama: "Tamamlandı", stoga: "true", adimTamam: "true", atamalar: JSON.stringify(["2vt", "4vt"]), acikIs: 0, teslimAlinan: 6, fis: "2 geçerli / 0 iptal",
    rezTuketilen: 6, acikRez: 0, hamStok: 4, hamHareket: 4, hamAyrilmis: 0, m40: 3, m41: 3, mamHareket: 6, iscilik: 6 * u };
  const A1 = { ...T2, fis: "1 geçerli / 1 iptal" };
  const A3 = { ...A1, adimVerildi: "false", atamalar: JSON.stringify(["4vt"]), basitKalan: 2, acikIs: 0, defter: 1, arsivAtama: 1, planlamaKalan: 2 };
  return { T0, T1, T2, A0, A1, A2: A1, A3 };
};

async function kos(ad) {
  const u = ad === "U5" ? 5 : 0; const db = dbKur(ad); const bek = B(u); ADIM.length = 0;
  yaz(`\n══ ${ad}: reçete işçiliği ${u ? u + " ₺/çift (ücretli)" : "boş (ücretsiz)"} · veritabanı ${db} (şablon ${SABLON} + fikstür + 196 + kapı ${KAPI})`);
  const a = await ac(db); const s = a.sayfa;
  const surum = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
  yaz(`  istemci ${surum} (test/test.html) · Paket R rct_surum() ${tek(db, "select public.rct_surum()")} · kapı ${tek(db, "select min_istemci_surum from public.stk_ayar where id = 'tekil'")} · 196 is_verme_iptal ${tek(db, "select to_regprocedure('public.is_verme_iptal(jsonb)') is not null")}`);
  const { sno, no } = await kurulum(s, db, u);
  yaz(`  sipariş ${sno} · planlamanın açtığı emir ${no}`);
  yaz(`  reçete (sunucu): ${tek(db, `select coalesce(recete::text, '-') || ' · onay ' || coalesce((ek -> 'receteOnay')::text, '-') || ' · proses ücretleri ' || coalesce(proses_ucretleri::text, '-') from public.urunler where id = '${uid(db, MAM)}'`).slice(0, 400)}`);
  await olc(db, s, no, ad, "T0 planlama sonrası (İşi Ver öncesi)", bek.T0);
  let x = await isiVer(s, no); const i1 = await iletiAl(s);
  ADIM.push(`Üretim › Üretim › "Tümü" › emir ${no} kartı · Personel seçici "⚠ Personel seçin" → <personel> · "İşi Ver" (kutular: ${x})  → ileti: "${i1}"`);
  yaz(`  İşi Ver: ${x} → "${i1}"`); await olc(db, s, no, ad, "T1 İşi Ver 6 sonrası", bek.T1);
  x = await teslim(s, no, 2, 2); const i2 = await iletiAl(s); ADIM.push(`Emir kartı › ${x}  → ileti: "${i2}"`);
  yaz(`  teslim 4: ${x} → "${i2}"`); await olc(db, s, no, ad, "T2 teslim 4 (40:2 + 41:2) sonrası", bek.T2);
  x = await teslim(s, no, 1, 1); const i3 = await iletiAl(s); ADIM.push(`Emir kartı › ${x}  → ileti: "${i3}"`);
  yaz(`  teslim 2: ${x} → "${i3}"`); await olc(db, s, no, ad, "A0 iki iş teslimli", bek.A0);
  const kucuk = tek(db, `select a.id from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id where u.siparis_no = '${no}' and a.miktar = 2`);
  yaz(`  küçük iş (2 çift) atama kimliği (yerel): ${kucuk}`);
  x = await teslimGeriAl(s, no, kucuk); const i4 = await iletiAl(s); ADIM.push(`A1 · Emir kartı › 2 çiftlik işin teslim satırı › ${x}  → ileti: "${i4}"`);
  yaz(`  A1 teslimi geri al: ${x} → "${i4}"`); await olc(db, s, no, ad, "A1 küçük işin teslimi geri alındı", bek.A1);
  let p = await iptalPanel(s, no, kucuk);
  yaz(`  A2 "${p.dugme}" → ${p.durum} · panel: "${p.panel}"`);
  await s.locator(`[data-is-verme-iptal-vazgec="${kucuk}"]`).click({ timeout: 4000 }); await s.waitForTimeout(2500); const i5 = await iletiAl(s);
  ADIM.push(`A2 · Emir kartı › 2 çiftlik işte "${p.dugme}" › onay paneli ("${p.panel}") › "Vazgeç"  → ileti: "${i5 || "-"}"`);
  yaz(`  A2 Vazgeç → ileti: "${i5 || "-"}"`); await olc(db, s, no, ad, "A2 Vazgeç (hiçbir şey değişmemeli)", bek.A2);
  p = await iptalPanel(s, no, kucuk);
  await s.locator(`[data-is-verme-iptal-evet="${kucuk}"]`).click({ timeout: 4000 }); await s.waitForTimeout(6000); const i6 = await iletiAl(s);
  ADIM.push(`A2 · aynı düğme › onay paneli › "Evet"  → ileti: "${i6}"`);
  yaz(`  A2 Evet → ileti: "${i6}"`); await olc(db, s, no, ad, "A3 iş verme iptal edildi", bek.A3);
  yaz(`  ekranda iş kaldı mı: iptal düğmesi ${await s.locator(`[data-is-verme-iptal="${kucuk}"]`).count()} (planlama ekranındayız; kart yeniden açılıyor)`);
  await uretimKartiAc(s, no); yaz(`    kart yeniden açıldı: iptal düğmesi ${await s.locator(`[data-is-verme-iptal="${kucuk}"]`).count()} · teslim formu ${await s.locator("[data-teslim-al]:visible").count()}`);
  // TESTTEN SONRA KALAN KAYITLAR (canlıda da kalacak olanlar): kart, varyant, fiş, hareket, rezervasyon, cari, sipariş, emir, atama, defter, arşiv, günlük.
  yaz(`  KALAN KAYITLAR (sunucu):`);
  const ham = uid(db, HAM), mam = uid(db, MAM);
  yaz(tek(db, `select string_agg(x, E'\\n') from (
    select '    ürün kartı: ' || ad || ' (' || coalesce(birim, '-') || ')' x from public.urunler where id in ('${ham}', '${mam}')
    union all select '    varyant: ' || count(*) || ' (' || string_agg(distinct u.ad, ', ') || ')' from public.stk_varyant v join public.urunler u on u.id = v.urun_id where v.urun_id in ('${ham}', '${mam}')
    union all select '    stok fişi: ' || coalesce(f.tur, '-') || ' · ' || coalesce(f.kaynak, '-') || ' · iptal ' || coalesce(f.iptal::text, 'false') || ' · defter ' || coalesce(f.defter, '-') from public.stk_fis f where exists (select 1 from public.stk_hareket h where h.fis_id = f.id and h.urun_id in ('${ham}', '${mam}'))
    union all select '    stok hareketi: ' || count(*) || ' satır (' || count(*) filter (where iptal) || ' iptal)' from public.stk_hareket where urun_id in ('${ham}', '${mam}')
    union all select '    rezervasyon: ' || urun_ad || ' miktar ' || miktar || ' tüketilen ' || coalesce(tuketilen, 0) from public.stok_rezervasyonlari where urun_id = '${ham}'
    union all select '    cari: ' || unvan || ' (' || tip || ')' from public.cariler where unvan ilike '%kabul 293%'
    union all select '    sipariş: ' || p.siparis_no || ' · durum ' || coalesce(p.durum, '-') || ' · kalem ' || (select count(*) from public.siparis_kalemleri k where k.siparis_id = p.id) from public.siparisler p join public.cariler c on c.id = p.cari_id where c.unvan ilike '%kabul 293%'
    union all select '    üretim emri: ' || siparis_no || ' · adet ' || adet || ' · aşama ' || coalesce(asama, '-') from public.uretim where urun_id = '${mam}'
    union all select '    atama: ' || a.miktar || ' · verildi ' || a.verildi_mi || ' · teslim ' || a.tamamlandi_mi from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id where u.urun_id = '${mam}'
    union all select '    işçilik cari hareketi (personel): ' || count(*) || ' satır, Σ ' || coalesce(sum(tutar) filter (where not coalesce(iptal, false)), 0) || ' (' || count(*) filter (where iptal) || ' iptal)' from public.car_hareket where cari_id = '${PERSONEL}'
    union all select '    istek defteri (uis_istek): ' || count(*) from public.uis_istek i join public.uretim u on u.id = i.uretim_id where u.urun_id = '${mam}'
    union all select '    silinen arşivi: ' || tablo || ' ' || islem || ' ' || count(*) from public.silinen_arsiv where (tablo = 'uretim_atamalari' and veri ->> 'uretim_id' in (select id from public.uretim where urun_id = '${mam}')) group by tablo, islem
    union all select '    günlük (bu emir): ' || count(*) from public.gunluk g where g.eylem like '%' || (select siparis_no from public.uretim where urun_id = '${mam}') || '%'
  ) t`));
  yaz(`  EKRAN ADIMLARI (${ad}):`); ADIM.forEach((x, i) => yaz(`    ${i + 1}. ${x}`));
  await a.tarayici.close(); await a.k.kapat();
}

// NETLEŞTİRME (198e §e–g, claude-198e-netlestirme.js) bu dosyanın kurulum / ekran / ölçüm yardımcılarını AYNEN kullanır: doğrudan
// çalıştırılınca ilk koşu (U5,U0) değişmeden koşar; require edilince yalnız yardımcılar döner.
module.exports = { dbKur, ac, iletiAl, menu, uid, tek, psql, kisa, yaz, kurulum, uretimKartiAc, isiVer, teslim, teslimGeriAl, iptalPanel, planlamaKalan, k197, ek,
  HAM, MAM, MUS, PROSES, PERSONEL, KAPI, ISTEMCI, O };
if (require.main === module) (async () => {
  yaz(`198e kabul taslağı yerel doğrulama · ${new Date().toISOString().slice(0, 16)} UTC · istemci dizini ${path.basename(ISTEMCI)} · senaryolar ${SECIM.join(",")}`);
  for (const ad of SECIM) { try { await kos(ad); } catch (e) { kalan++; SONUC.push([ad, "HATA", kisa(e.message, 200)]); yaz(`  HATA: ${e.stack}`); } }
  yaz(`\n══ ÖZET`); SONUC.forEach((x) => yaz(`  ${x[0]} · ${x[1]} · ${x[2]}`));
  yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})();
