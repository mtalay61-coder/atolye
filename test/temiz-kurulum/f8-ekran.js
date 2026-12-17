#!/usr/bin/env node
// DİLİM 8 EKRAN SINAMASI (17 Aralık; 243 §7 F8-9) — Stok (yeni model) › Satış sevki / Mal kabul / Faturalar ve Cari kartı, BİRLEŞİK TEMİZ
// KURULUM (kur.sh, M8 dahil) + gerçek-pg-köprü + Chromium. Yalnız yerel.
// Kullanıcı (17 Aralık): "Gerçek ekranda sipariş → sevk → kısmi fatura → kalan fatura → cari ekstre/bakiye zincirini ölç. Alışta da mal kabul →
// bekleyen fatura → onay zinciri çalışsın. Cari kayıt bir kez oluşsun." Seçim (kullanıcı): "Cari satırının belge para biriminde olması uygun;
// mevcut çok para birimli ekstre ve bakiye hesabına doğru yansıdığını ölçmeden kabul verme." → E-14 / E-15 / A-6 ekstre ve bakiyeyi EKRANDAN okur,
// sunucunun cari_bakiye_oku sonucuyla karşılaştırır.
// Kullanıcılar (adı = giriş adı; e-posta <ad>@atolye.local): Sevkci (stok görüntüleme + sevk; fatura / fiyat / cari izni YOK), Faturaci
// (fatura.satis + satış fiyatı + cari görme/kaydetme + stok görüntüleme), SevkFatura (sevk + fatura.satis + satış fiyatı + cari), Kabulcu (mal kabul),
// Kabulcu ayrıca sipariş görüntüleme (alış siparişi listesi siparisler okumasıdır), AlisFat (fatura.alis + fatura.alis_onay + alış fiyatı + cari; kendi faturasını onaylar — iz ayrı), Gozcu (stok + cari görüntüleme, FİYAT YOK),
// Ali (Yönetici; yalnız cari kartı okuması).
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/f8-ekran.js
//   (TK_F8E_SABLON=<taban>: kur.sh yerine hazır taze kurulum kopyası — geliştirme koşusu; çıktıda yazılır)
// Not: iç mali belge — resmî e-fatura entegrasyonu değildir; mali düzeltme / iade faturası yok (kesin fatura değişmez).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = "tk_f8e";
const CIKTI = path.join(__dirname, "cikti/f8-ekran.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ep = (ad) => `${ad.toLowerCase()}@atolye.local`;
const KUL = { yon: "tk-yonetici@atolye.local", ali: "ali@atolye.local" };
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
let c;
async function oturum(eposta, sql, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
const bekle = (s, ms) => s.waitForTimeout(ms);
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 400) : ""; };
const n = (x) => (x == null ? null : String(Number(x)));
// Faturalanacak sevk satırının stok hareketi (kalem başına tek irsaliye satırı bu sınamada)
const sevkHareketi = (kalem) => deger("select stok_hareket_id from stk2_sevk_faturalanacak_v where kalem_id = $1 and faturalanabilir > 0 order by stok_hareket_id desc limit 1", [kalem]);
const sayilar = async () => satir(`select (select count(*)::int from stk2_fatura) fat, (select count(*)::int from car_hareket) car, (select count(*)::int from stk_fis where kaynak = 'fatura') pf,
  (select count(*)::int from stk2_fis) fis, (select count(*)::int from stk2_hareket) har`);

async function modul(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 }); await bekle(s, 1500);
}
const sekme = async (s, k) => { await s.locator(`[data-stk2-sekme="${k}"]`).click(); await bekle(s, 1200); };
const alt = async (s, k) => { await s.locator(`[data-stk2-fatura-alt="${k}"]`).click(); await bekle(s, 1200); };
const onzOku = (s, onek) => s.evaluate((o) => {
  const k = document.querySelector(`[data-stk2-fatura-onizleme="${o}"]`);
  if (!k) return null;
  const a = (sec, at) => { const e = k.querySelector(sec); return e ? e.getAttribute(at) : null; };
  const t = (ad) => { const e = k.querySelector(`[data-stk2-tutar="${ad}"]`); return e ? e.getAttribute("data-deger") : (k.querySelector(`[data-stk2-tutar-gizli="${ad}"]`) ? "gizli" : null); };
  return { tarih: a("[data-stk2-onz-tarih]", "data-stk2-onz-tarih"), defter: a("[data-stk2-onz-defter]", "data-stk2-onz-defter"), pb: a("[data-stk2-onz-pb]", "data-stk2-onz-pb"),
    kur: a("[data-stk2-onz-kur]", "data-stk2-onz-kur"), kurTarihi: a("[data-stk2-onz-kur-tarihi]", "data-stk2-onz-kur-tarihi"),
    satirlar: [...k.querySelectorAll("[data-stk2-onz-satir]")].map((r) => `${r.querySelector("[data-stk2-onz-fiyat]").getAttribute("data-stk2-onz-fiyat")}|%${r.querySelector("[data-stk2-onz-oran]").getAttribute("data-stk2-onz-oran")}|${r.querySelector("[data-stk2-onz-kaynak]").getAttribute("data-stk2-onz-kaynak")}`),
    matrah: t("matrah"), kdv: t("kdv"), toplam: t("toplam"), toplamTry: t("toplam-try"), sifir: !!k.querySelector("[data-stk2-onz-sifir]"),
    metin: k.innerText.replace(/\s+/g, " ").slice(0, 400) };
}, onek);
// Satış / alış faturası hazırlama: cari seç, satırları seç (miktar), başlık doldur. Önizlemez.
async function hazirla(s, tur, cari, secim, bas = {}) {
  await s.locator(`[data-stk2="${tur}f-cari"]`).selectOption(cari); await bekle(s, 600);
  for (const [hid, m] of secim) {
    await s.locator(`[data-stk2-fat-satir="${hid}"] [data-stk2="fat-sec"]`).check(); await bekle(s, 150);
    if (m != null) await s.locator(`[data-stk2-fat-satir="${hid}"] [data-stk2="fat-miktar"]`).fill(String(m));
  }
  for (const [k, v] of Object.entries(bas)) {
    const l = s.locator(`[data-stk2="${tur}f-${k}"]`);
    if (k === "defter") await l.selectOption(v); else await l.fill(v);
  }
  await bekle(s, 200);
}
const tikla = async (s, sec, ms = 2500) => { await s.locator(sec).click(); await bekle(s, ms); };
const yazdirilan = (s) => s.evaluate(() => [...document.querySelectorAll('iframe[aria-hidden="true"]')].map((f) => (f.contentDocument && f.contentDocument.body ? f.contentDocument.body.innerText : "")).join("\n"));

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# Dilim 8 ekran sınaması — uygulama sürümü ${SURUM}; ekranlar src/159-stk2-fatura.jsx, 159-stk2-sevk.jsx (faturalı sevk), 159-stk2-kabul.jsx, 265-carikart.jsx; taban: birleşik temiz kurulum (kur.sh)`);
  yaz(`# Not: iç mali belge — resmî e-fatura entegrasyonu değildir; mali düzeltme / iade faturası yok.`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_F8E_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_F8E_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const BUGUN = await deger("select ((now() at time zone 'Europe/Istanbul')::date)::text");

  // ── HAZIRLIK (Yönetici oturumuyla; her adım doğrulanır) ──
  const hz = [];
  const adim = async (ad, e, sql, p) => { const x = await oturum(e, sql, p); hz.push(`${ad}:${x.ok ? "ok" : `${x.kod} ${kisa(x.ileti, 120)}`}`); return x; };
  const cari = { goruntuleme: true, kaydetme: true };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-ali", kullaniciAdi: "Ali", eposta: KUL.ali, rol: "Yönetici" },
    { id: "u-sevkci", kullaniciAdi: "Sevkci", eposta: ep("Sevkci"), rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-faturaci", kullaniciAdi: "Faturaci", eposta: ep("Faturaci"), rol: "Personel",
      yetkiler: { stok: { goruntuleme: true }, fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari } },
    { id: "u-sevkfatura", kullaniciAdi: "SevkFatura", eposta: ep("SevkFatura"), rol: "Personel",
      yetkiler: { stok: { goruntuleme: true, sevk: true }, fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari } },
    { id: "u-kabulcu", kullaniciAdi: "Kabulcu", eposta: ep("Kabulcu"), rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, mal_kabul: true }, siparis: { goruntuleme: true } } },
    { id: "u-alisfat", kullaniciAdi: "AlisFat", eposta: ep("AlisFat"), rol: "Personel",
      yetkiler: { stok: { goruntuleme: true }, fatura: { alis: true, alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari } },
    { id: "u-gozcu", kullaniciAdi: "Gozcu", eposta: ep("Gozcu"), rol: "Personel", yetkiler: { stok: { goruntuleme: true }, cari: { goruntuleme: true } } }])]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }] })]);
  const V40 = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul' and olcu_id = 'b-40'");
  const D = (await adim("depo", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("stok ayarı", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, D]);
  await adim("giriş", KUL.yon, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: `f8e-gir-${process.pid}`, tur: "GIR", satirlar: [{ varyant_id: V40, depo_id: D, girilen_miktar: 200 }] })]);
  await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb), ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', '{}'::jsonb)`);
  await adim("siparişler", KUL.yon, `insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı'),
    ('ss-2', 'SS-2', 'Satış', 'c-mus', 'Onaylandı'), ('ss-3', 'SS-3', 'Satış', 'c-mus', 'Onaylandı'), ('ss-4', 'SS-4', 'Satış', 'c-mus', 'Onaylandı'),
    ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı')`);
  const kal = (id, sp, miktar, fiyat, ek = {}, pb = "TRY") => ({ id, siparis_id: sp, urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar,
    birim: "Çift", fiyat, para_birimi: pb, ek: { ...ek, stk2: { varyant_id: V40, birim_id: BCF } } });
  await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-1", "ss-1", 20, 250, { kdvOrani: 10 }),     // KDV kalemden %10
    kal("sk-2", "ss-1", 10, 100),                        // KDV üründen %20
    kal("sk-u", "ss-2", 10, 10, { kdvOrani: 20 }, "$"),   // USD
    kal("sk-f", "ss-3", 6, 50, { kdvOrani: 20 }),        // faturalı sevk
    kal("sk-z", "ss-4", 2, 0, { kdvOrani: 0 }),          // açık 0 fiyat, %0 → sıfır toplamlı belge
    kal("ak-1", "as-1", 30, 100)] } })]);                // alış; KDV üründen %20
  const kotu = hz.filter((x) => !x.endsWith(":ok"));
  ok("H-0 hazırlık (7 kullanıcı, ürün + varyant, depo, giriş 200, müşteri + tedarikçi, 4 satış + 1 alış siparişi, 6 kalem)", !kotu.length && !!V40, kotu.join(" · ") || `${hz.length} adım`);

  // ══ SATIŞ ══
  // E-1 Sevkci: faturasız sevk (fatura izni yok → «Faturalı sevk» seçeneği görünmez). SS-1: sk-1 12 + sk-2 10 tek irsaliye.
  let e = await ekranAc(DB, { kullanici: "Sevkci", adres: O.TEST_KOK + "test.html" }); let s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s);
  const fatSekmeSevkci = await s.locator('[data-stk2-sekme="fatura"]').count();
  await sekme(s, "sevk");
  const sevkEt = async (sp, satirlar_) => {
    await s.locator('[data-stk2="sevk-siparis"]').selectOption(sp); await bekle(s, 1800);
    for (const [k, m] of satirlar_) {
      await s.locator(`[data-stk2-sevk-kalem="${k}"] [data-stk2="sevk-depo"]`).selectOption(D);
      await s.locator(`[data-stk2-sevk-kalem="${k}"] [data-stk2="sevk-miktar"]`).fill(String(m));
    }
    await tikla(s, '[data-stk2="sevk-kaydet"]');
    return ileti(s);
  };
  await s.locator('[data-stk2="sevk-siparis"]').selectOption("ss-1"); await bekle(s, 1500);
  const secenekSevkci = await s.locator('[data-stk2="sevk-faturali"]').count();
  const il1 = await sevkEt("ss-1", [["sk-1", 12], ["sk-2", 10]]);
  const il2 = await sevkEt("ss-2", [["sk-u", 4]]);
  const il3 = await sevkEt("ss-4", [["sk-z", 2]]);
  ok("E-1 Sevkci (fatura izni yok): Faturalar sekmesi ve «Faturalı sevk» seçeneği yok; üç faturasız irsaliye (SS-1 12+10, SS-2 4 USD kalemi, SS-4 2 açık sıfır)",
    fatSekmeSevkci === 0 && secenekSevkci === 0 && [il1, il2, il3].every((x) => /Sevk kesinleşti: irsaliye SEV-/.test(x) && /fatura bekliyor/.test(x))
      && (await deger("select count(*)::int from stk2_fatura")) === 0, `${kisa(il1, 90)} · ${kisa(il2, 60)} · ${kisa(il3, 60)}`);
  ok("E-2 sayfa hatası yok (Sevkci)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  const h1 = await sevkHareketi("sk-1"), h2 = await sevkHareketi("sk-2"), hu = await sevkHareketi("sk-u"), hz0 = await sevkHareketi("sk-z");

  // E-3 … Faturaci: kısmi satış faturası (sk-1 12'nin 5'i).
  e = await ekranAc(DB, { kullanici: "Faturaci", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "fatura"); await alt(s, "satis");
  const sinir = await s.locator("[data-stk2-fatura-sinir]").innerText().catch(() => "");
  await hazirla(s, "satis", "c-mus", [[h1, 5]]);
  const satirSay = await s.locator("[data-stk2-fat-satir]").count();
  const onizleKapali = await s.locator('[data-stk2="satisf-onizle"]').isDisabled();
  ok("E-3 Faturalar › Satış faturası: sınır notu (iç belge, e-fatura değil, iade / mali düzeltme yok) görünür; müşterinin 4 irsaliye satırı listelenir; defter seçilmeden önizleme kapalı",
    /resmî e-fatura/.test(sinir) && /DEĞİLDİR/.test(sinir) && /iade/i.test(sinir) && satirSay === 4 && onizleKapali, `${kisa(sinir, 140)} · satır ${satirSay}`);
  await s.locator('[data-stk2="satisf-defter"]').selectOption("Genel");
  await tikla(s, '[data-stk2="satisf-onizle"]', 2000);
  let o = await onzOku(s, "satisf");
  const sayOnce = await sayilar();
  ok("E-4 önizleme: belge tarihi bugün (boş = bugün), defter Genel, TRY kur 1, kur tarihi = belge tarihi; satır 250 %10 (sipariş kalemi); matrah 1250 KDV 125 toplam 1375; HİÇBİR ŞEY YAZILMADI",
    o && o.tarih === BUGUN && o.defter === "Genel" && o.pb === "TRY" && o.kur === "1" && o.kurTarihi === BUGUN && o.satirlar.join(",") === "250|%10|kalem"
      && o.matrah === "1250" && o.kdv === "125" && o.toplam === "1375" && sayOnce.fat === 0 && sayOnce.car === 0, JSON.stringify(o && { ...o, metin: undefined }));
  await s.locator('[data-stk2="satisf-aciklama"]').fill("kısmi"); await bekle(s, 300);
  const bayat = await s.locator('[data-stk2-fatura-hazirla="satis"] [data-stk2-onz-bayat]').count();
  const yazKapali = await s.locator('[data-stk2="satisf-yaz"]').isDisabled();
  await tikla(s, '[data-stk2="satisf-onizle"]', 2000);
  await tikla(s, '[data-stk2="satisf-yaz"]');
  const ilF1 = await ileti(s);
  const F1 = await satir(`select f.no, f.durum, trim_scale(f.toplam)::text t, f.para_birimi pb, f.fatura_tarihi::text ft, f.kur_tarihi::text kt, f.aciklama,
      (select count(*)::int from car_hareket h where h.id = f.car_hareket_id) cs, (select trim_scale(tutar)::text || '/' || yon || '/' || para_birimi || '/' || defter from car_hareket where id = f.car_hareket_id) ch
    from stk2_fatura f order by olusturma limit 1`);
  ok("E-5 başlık değişince önizleme bayat (yaz kapalı); yeniden önizleme + «Faturayı kes» → kesin; tek cari satırı 1375 Borç TRY Genel; iletide fatura no",
    bayat === 1 && yazKapali && F1.durum === "kesin" && F1.t === "1375" && F1.cs === 1 && F1.ch === "1375/Borç/TRY/Genel" && F1.aciklama === "kısmi" && ilF1.includes(F1.no || "?") && /cariye borç/.test(ilF1),
    `${kisa(ilF1, 120)} · ${JSON.stringify(F1)}`);
  // E-6 kalan fatura: sk-1 kalan 7 + sk-2 10 (KDV üründen %20).
  const kalan1 = await s.locator(`[data-stk2-fat-satir="${h1}"] [data-stk2-fat-kalan]`).getAttribute("data-stk2-fat-kalan").catch(() => null);
  await hazirla(s, "satis", "c-mus", [[h1, null], [h2, null]], { defter: "Genel" });
  await tikla(s, '[data-stk2="satisf-onizle"]', 2000);
  o = await onzOku(s, "satisf");
  await tikla(s, '[data-stk2="satisf-yaz"]');
  const ilF2 = await ileti(s);
  const F2 = await satir(`select f.no, f.durum, trim_scale(f.toplam)::text t, (select trim_scale(tutar)::text || '/' || yon || '/' || para_birimi from car_hareket where id = f.car_hareket_id) ch
    from stk2_fatura f order by olusturma desc limit 1`);
  const k1 = await satir("select trim_scale(faturalanabilir)::text b from stk2_sevk_faturalanacak_v where stok_hareket_id = $1", [h1]);
  ok("E-6 kalan fatura: ekranda sk-1 faturalanabilir 7; önizleme 250 %10 kalem + 100 %20 ürün → 1750+175 + 1000+200 = 3125; kesin, cari 3125 Borç TRY; sk-1 faturalanabilir 0",
    kalan1 === "7" && o && o.satirlar.join(",") === "250|%10|kalem,100|%20|urun" && o.toplam === "3125" && F2.durum === "kesin" && F2.ch === "3125/Borç/TRY" && k1.b === "0",
    `${kalan1} · ${o && o.satirlar.join(",")} · ${o && o.toplam} · ${kisa(ilF2, 80)}`);
  // E-7 USD: kur boş → sunucu reddi, hiçbir şey yazılmaz; kur + kur tarihi ile → TRY karşılığı; belge tarihi ve kur tarihi ayrı.
  const say7 = await sayilar();
  await hazirla(s, "satis", "c-mus", [[hu, null]], { defter: "Genel" });
  await tikla(s, '[data-stk2="satisf-onizle"]', 2000);
  const ilKursuz = await ileti(s);
  const onzYok = await s.locator('[data-stk2-fatura-onizleme="satisf"]').count();
  const say7b = await sayilar();
  await s.locator('[data-stk2="satisf-kur"]').fill("35,5");
  await s.locator('[data-stk2="satisf-kur-tarihi"]').fill("2026-12-15"); await bekle(s, 200);
  await tikla(s, '[data-stk2="satisf-onizle"]', 2000);
  o = await onzOku(s, "satisf");
  await tikla(s, '[data-stk2="satisf-yaz"]');
  const ilF3 = await ileti(s);
  const F3 = await satir(`select f.no, f.durum, f.para_birimi pb, trim_scale(f.kur)::text kur, f.kur_tarihi::text kt, f.fatura_tarihi::text ft, trim_scale(f.toplam)::text t, trim_scale(f.toplam_try)::text tt,
      (select trim_scale(tutar)::text || '/' || yon || '/' || para_birimi from car_hareket where id = f.car_hareket_id) ch from stk2_fatura f order by olusturma desc limit 1`);
  ok("E-7 USD faturası: kur boşken önizleme reddedilir (ileti, önizleme yok, sayılar aynı); kur 35,5 + kur tarihi 15.12 → önizleme USD, 10 × 4 = 40 + %20 = 48 USD, TRY 1704; kesin; cari 48 Borç USD; kur tarihi ≠ belge tarihi (bugün)",
    /yapılamadı/.test(ilKursuz) && onzYok === 0 && JSON.stringify(say7) === JSON.stringify(say7b)
      && o && o.pb === "USD" && o.kur === "35.5" && o.kurTarihi === "2026-12-15" && o.tarih === BUGUN && o.toplam === "48" && o.toplamTry === "1704"
      && F3.durum === "kesin" && F3.pb === "USD" && F3.kt === "2026-12-15" && F3.ft === BUGUN && F3.tt === "1704" && F3.ch === "48/Borç/USD",
    `${kisa(ilKursuz, 120)} · ${JSON.stringify(F3)}`);
  // E-8 sıfır toplamlı belge: açık 0 fiyat %0 — fatura kesin, cari hareketi YOK.
  const say8 = await sayilar();
  await hazirla(s, "satis", "c-mus", [[hz0, null]], { defter: "Genel" });
  await tikla(s, '[data-stk2="satisf-onizle"]', 2000);
  o = await onzOku(s, "satisf");
  await tikla(s, '[data-stk2="satisf-yaz"]');
  const ilF4 = await ileti(s);
  const say8b = await sayilar();
  const F4 = await satir("select f.no, f.durum, trim_scale(f.toplam)::text t, f.car_hareket_id, f.stk_fis_id, (select count(*)::int from stk2_s3_bag b where b.mali_belge_id = f.id and b.durum = 'kesin') bag from stk2_fatura f order by olusturma desc limit 1");
  ok("E-8 sıfır toplamlı belge (açık 0 fiyat, %0): önizlemede «açık sıfır» + «cari hareketi yazılmaz» notu; fatura kesin + stok bağı yazıldı; cari satırı ve para fişi YOK",
    o && o.sifir && /açık sıfır/.test(o.metin) && o.toplam === "0" && F4.durum === "kesin" && F4.t === "0" && F4.car_hareket_id === null && F4.stk_fis_id === null && F4.bag === 1
      && say8b.fat === say8.fat + 1 && say8b.car === say8.car && say8b.pf === say8.pf && /cari hareketi yazılmadı/.test(ilF4), `${kisa(ilF4, 120)} · ${JSON.stringify(F4)}`);
  // E-9 liste + yazdırma.
  await alt(s, "liste");
  const listeSay = await s.locator("[data-stk2-fatura]").count();
  const carisiz = await s.locator(`[data-stk2-fatura="${F4.no}"] [data-stk2-fl-carisiz]`).count();
  const kesinNot = await s.locator(`[data-stk2-fatura="${F1.no}"] [data-stk2-fl-kesin-not]`).count();
  await s.locator(`[data-stk2-fatura="${F3.no}"] [data-stk2="fl-yazdir"]`).click(); await bekle(s, 1500);
  const cikti = await yazdirilan(s);
  ok("E-9 liste 4 fatura; sıfır toplamlı «cari hareketi yok»; kesin faturada «değiştirilemez / iade yok» notu; USD faturası çıktısı: başlık, no, alıcı, kur ve kur tarihi, 48,00 USD, TRY karşılığı, sınır notu",
    listeSay === 4 && carisiz === 1 && kesinNot === 1 && /SATIŞ FATURASI/.test(cikti) && cikti.includes(F3.no) && cikti.includes("Sınama Müşteri") && /kur 35,5 \(kur tarihi 2026-12-15\)/.test(cikti)
      && /48,00 USD/.test(cikti) && /1\.704,00/.test(cikti) && /resmî e-fatura/.test(cikti) && /DEĞİLDİR/.test(cikti), kisa(cikti, 700));
  ok("E-10 sayfa hatası yok (Faturaci)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  // E-11 SevkFatura: faturalı sevk (sevk + fatura tek işlem).
  e = await ekranAc(DB, { kullanici: "SevkFatura", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "sevk");
  await s.locator('[data-stk2="sevk-siparis"]').selectOption("ss-3"); await bekle(s, 1800);
  await s.locator('[data-stk2-sevk-kalem="sk-f"] [data-stk2="sevk-depo"]').selectOption(D);
  await s.locator('[data-stk2-sevk-kalem="sk-f"] [data-stk2="sevk-miktar"]').fill("6");
  await s.locator('[data-stk2="sevk-faturali"]').check(); await bekle(s, 400);
  const kapaliOnzsuz = await s.locator('[data-stk2="sevk-kaydet"]').isDisabled();
  await s.locator('[data-stk2="sevkf-defter"]').selectOption("Genel");
  const say11a = await sayilar();
  await tikla(s, '[data-stk2="sevkf-onizle"]', 2000);
  o = await onzOku(s, "sevkf");
  const say11 = await sayilar();
  await s.locator('[data-stk2-sevk-kalem="sk-f"] [data-stk2="sevk-miktar"]').fill("5"); await bekle(s, 300);
  const bayat11 = (await s.locator("[data-stk2-faturali-sevk] [data-stk2-onz-bayat]").count()) === 1 && (await s.locator('[data-stk2="sevk-kaydet"]').isDisabled());
  await s.locator('[data-stk2-sevk-kalem="sk-f"] [data-stk2="sevk-miktar"]').fill("6"); await bekle(s, 300);
  const geriGecerli = !(await s.locator('[data-stk2="sevk-kaydet"]').isDisabled());
  await tikla(s, '[data-stk2="sevk-kaydet"]', 3000);
  const ilFS = await ileti(s);
  const say11b = await sayilar();
  const F5 = await satir(`select f.no, f.durum, trim_scale(f.toplam)::text t, f.islem_grubu is not null grup, sf.no sevk_no, sf.islem_grubu = f.islem_grubu ayni,
      (select string_agg(bag_turu || ':' || durum, ',') from stk2_s3_bag b where b.mali_belge_id = f.id) bag,
      (select count(*)::int from car_hareket h where h.id = f.car_hareket_id) cs from stk2_fatura f join stk2_fis sf on sf.id = f.sevk_fis_id order by f.olusturma desc limit 1`);
  ok("E-11 faturalı sevk: seçenek görünür; önizlemesiz «Sevk et» kapalı; önizleme «birlikte», 50 %20 → 300 + 60 = 360; miktar değişince önizleme bayat + düğme kapalı, eski miktara dönünce açık; HİÇBİR ŞEY YAZILMADI (önizleme)",
    kapaliOnzsuz && o && /birlikte/.test(o.metin) && o.satirlar.join(",") === "50|%20|kalem" && o.toplam === "360" && bayat11 && geriGecerli
      && JSON.stringify(say11a) === JSON.stringify(say11) && say11.fat === 4, JSON.stringify(o && { ...o, metin: undefined }));
  ok("E-12 «Sevk et + faturayı kes» → tek işlemde irsaliye + kesin satış faturası (aynı işlem grubu, bağ birlikte/kesin), tek cari satırı; iletide iki numara",
    F5.durum === "kesin" && F5.t === "360" && F5.grup && F5.ayni && F5.bag === "birlikte:kesin" && F5.cs === 1 && say11b.fat === say11.fat + 1 && say11b.car === say11.car + 1
      && say11b.fis === say11.fis + 1 && ilFS.includes(F5.no || "?") && ilFS.includes(F5.sevk_no || "?"), `${kisa(ilFS, 160)} · ${JSON.stringify(F5)}`);
  ok("E-13 sayfa hatası yok (SevkFatura)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  // Cari kayıt bir kez: her sıfırdan büyük faturada tam bir cari satırı, sıfır toplamlıda hiç; fatura dışı cari satırı yok.
  const birKez = await satir(`select count(*) filter (where f.toplam > 0 and (select count(*) from car_hareket h where h.ek ->> 'faturaId' = f.id) = 1)::int bir,
      count(*) filter (where f.toplam = 0 and not exists (select 1 from car_hareket h where h.ek ->> 'faturaId' = f.id))::int sifir, count(*)::int hepsi,
      (select count(*)::int from car_hareket where cari_id = 'c-mus') car from stk2_fatura f where f.tur = 'satis'`);
  ok("E-14 cari kayıt bir kez: 5 satış faturası (4 tutarlı → her birinde TEK cari satırı; 1 sıfır toplamlı → hiç); müşterinin cari satırı 4",
    birKez.hepsi === 5 && birKez.bir === 4 && birKez.sifir === 1 && birKez.car === 4, JSON.stringify(birKez));

  // E-15 Gozcu (stok + cari görüntüleme, FİYAT YOK): liste açılır, tutarlar «gizli» — 0 yazılmaz; hazırlama sekmeleri yok.
  e = await ekranAc(DB, { kullanici: "Gozcu", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  await modul(s); await sekme(s, "fatura");
  const altlarG = await s.locator("[data-stk2-fatura-alt]").evaluateAll((l) => l.map((x) => x.getAttribute("data-stk2-fatura-alt")).join(","));
  await bekle(s, 800);
  const gizli = await s.locator("[data-stk2-fatura-liste] [data-stk2-tutar-gizli]").count();
  const acikTutar = await s.locator("[data-stk2-fatura-liste] [data-stk2-tutar]").count();
  await s.locator(`[data-stk2-fatura="${F1.no}"] [data-stk2="fl-ayrinti"]`).click(); await bekle(s, 1500);
  const ayr = await s.locator(`[data-stk2-fl-satirlar="${F1.no}"]`).innerText().catch(() => "");
  const listeMetni = await s.locator("[data-stk2-fatura-liste]").innerText();
  ok("E-15 fiyat görmeyen kullanıcı (Gozcu): yalnız «Faturalar» listesi; 5 faturanın toplamı «gizli» (0 değil), açık tutar hücresi yok; ayrıntıda fiyat / matrah / toplam «gizli», oran görünür",
    altlarG === "liste" && gizli >= 5 && acikTutar === 0 && /gizli/.test(ayr) && /%10/.test(ayr) && !/1\.375|1375|250,00|0,00/.test(listeMetni), `${altlarG} · gizli ${gizli} · açık ${acikTutar} · ${kisa(ayr, 160)}`);
  await e.tarayici.close();

  // E-16 / E-17 Cari kartı (Ali): ekstre ve bakiye para birimi başına; sunucunun cari_bakiye_oku sonucuyla karşılaştırılır.
  e = await ekranAc(DB, { kullanici: "Ali", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  await O.modulAc(s, "Cari"); await bekle(s, 1500);
  const cariOku = async (unvan, id) => {
    const bak = await s.evaluate((u) => { const k = document.querySelector(`[data-cari-liste-bakiye="${u}"]`); if (!k) return null;
      const h = (v) => { const e2 = k.querySelector(`[data-cari-liste-hucre="${v}"]`); return e2 ? e2.innerText.replace(/\s+/g, " ").trim() : null; };
      return { alacak: h("alacak"), borc: h("borc") }; }, unvan);
    await s.locator(`[data-cari-kart-id="${id}"] [data-cari-kart-serit] > button`).first().click(); await bekle(s, 2000);
    const fisler = (await c.query("select h.fis_no, trim_scale(h.tutar)::text t, h.para_birimi pb from car_hareket h where h.cari_id = $1 and not h.iptal order by h.zaman", [id])).rows;
    const satirlar_ = await s.evaluate(({ i, fnler }) => { const k = document.querySelector(`[data-cari-kart-id="${i}"]`); if (!k) return [];
      return fnler.map((fn) => { const tr = [...k.querySelectorAll("tr")].find((t) => t.innerText.includes(fn)); return tr ? [...tr.children].slice(-4, -1).map((td) => td.innerText.replace(/\s+/g, " ").trim()).join(" | ") : null; }); },
    { i: id, fnler: fisler.map((x) => x.fis_no) });
    return { bak, fisler, satirlar: satirlar_ };
  };
  const mus = await cariOku("Sınama Müşteri", "c-mus");
  const sb = await oturum(KUL.ali, "select cari_bakiye_oku(array['c-mus','c-ted']) r");
  const sunucu = Object.fromEntries((sb.d || []).map((x) => [x.cari_id, x.bakiye]));
  const musSatir = mus.satirlar.join(" ‖ ");
  ok("E-16 müşteri ekstresi: 4 fatura satırı belge para biriminde (1.375 ₺, 3.125 ₺, 48 $, 360 ₺ borç); koşan bakiye para birimi başına ayrı (TRY 1.375 → 4.500 → 4.860; USD 48)",
    mus.satirlar.length === 4 && mus.satirlar.every(Boolean) && /^1\.375 ₺ \| {2}\| 1\.375 ₺$|^1\.375 ₺ \| \| 1\.375 ₺$/.test(mus.satirlar[0]) && /^3\.125 ₺ \| *\| 4\.500 ₺$/.test(mus.satirlar[1])
      && /^48 \$ \| *\| 48 \$$/.test(mus.satirlar[2]) && /^360 ₺ \| *\| 4\.860 ₺$/.test(mus.satirlar[3]), musSatir);
  ok("E-17 müşteri bakiyesi kart başlığında ALACAK «+48 $ · +4.860 ₺» (para birimleri toplanmadı, TRY'ye çevrilmedi) = sunucu cari_bakiye_oku {TRY 4860, USD 48}",
    mus.bak && /4\.860 ₺/.test(mus.bak.alacak) && /48 \$/.test(mus.bak.alacak) && !/4\.908|6\.564/.test(mus.bak.alacak || "") && sunucu["c-mus"] && Number(sunucu["c-mus"].TRY) === 4860 && Number(sunucu["c-mus"].USD) === 48,
    `${JSON.stringify(mus.bak)} · sunucu ${JSON.stringify(sunucu["c-mus"])}`);
  await e.tarayici.close();

  // ══ ALIŞ ══
  // A-1 Kabulcu: siparişli mal kabul AS-1 (30 çift, sayım) → kesin ALG.
  e = await ekranAc(DB, { kullanici: "Kabulcu", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "kabul");
  await s.locator('[data-stk2-kabul-tur="siparisli"]').click(); await bekle(s, 300);
  await s.locator('[data-stk2="kabul-siparis"]').selectOption({ label: "AS-1 · Onaylandı" }); await bekle(s, 1800);
  await s.locator('[data-stk2-kalem="ak-1"] [data-stk2="kalem-satir-ekle"]').click(); await bekle(s, 600);
  await s.locator('[data-stk2="kabul-depo"]').selectOption(D);
  await s.locator('[data-stk2-kabul-satir="1"] [data-stk2="kabul-miktar"]').fill("30"); await bekle(s, 200);
  await tikla(s, '[data-stk2="kabul-kaydet"]', 3000);
  const ilK = await ileti(s);
  const hA = await deger("select stok_hareket_id from stk2_kabul_faturalanacak_v where kalem_id = 'ak-1'");
  const kb = await satir("select trim_scale(faturalanabilir)::text b from stk2_kabul_faturalanacak_v where kalem_id = 'ak-1'");
  ok("A-1 Kabulcu ekrandan siparişli mal kabul: AS-1 30 çift kesin; faturalanacak kabul satırı 30", !!hA && kb.b === "30", `${kisa(ilK, 140)} · ${JSON.stringify(kb)}`);
  ok("A-2 sayfa hatası yok (Kabulcu)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  // A-3 … AlisFat: alış faturası hazırla (kısmi 20) → bekleyen; ikinci (10) → iptal; ilk → onay (kendi faturası; iz ayrı).
  e = await ekranAc(DB, { kullanici: "AlisFat", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "fatura"); await alt(s, "alis");
  await hazirla(s, "alis", "c-ted", [[hA, 20]], { defter: "Genel" });
  await tikla(s, '[data-stk2="alisf-onizle"]', 2000);
  o = await onzOku(s, "alisf");
  const tbnKapali = await s.locator('[data-stk2="alisf-yaz"]').isDisabled();
  await s.locator('[data-stk2="alisf-tedarikci-no"]').fill("TED-778"); await bekle(s, 300);
  const tbnSonra = !(await s.locator('[data-stk2="alisf-yaz"]').isDisabled());
  const sayA = await sayilar();
  await tikla(s, '[data-stk2="alisf-yaz"]');
  const ilA1 = await ileti(s);
  const A1 = await satir("select f.id, f.no, f.durum, trim_scale(f.toplam)::text t, f.tedarikci_belge_no tbn, f.car_hareket_id, f.stk_fis_id from stk2_fatura f where f.tur = 'alis' order by olusturma desc limit 1");
  const sayA2 = await sayilar();
  ok("A-3 alış faturası önizleme 100 %20 (ürün kartı) → 2000 + 400 = 2400; tedarikçi belge no boşken kaydet kapalı, yazınca açık (önizlemeyi düşürmez); kayıt BEKLEYEN; cari satırı ve para fişi YOK",
    o && o.satirlar.join(",") === "100|%20|urun" && o.toplam === "2400" && tbnKapali && tbnSonra && A1.durum === "bekleyen" && A1.t === "2400" && A1.tbn === "TED-778"
      && A1.car_hareket_id === null && A1.stk_fis_id === null && sayA2.car === sayA.car && sayA2.fat === sayA.fat + 1 && /ONAY BEKLİYOR/.test(ilA1), `${kisa(ilA1, 100)} · ${JSON.stringify(o && { ...o, metin: undefined })}`);
  await hazirla(s, "alis", "c-ted", [[hA, null]], { defter: "Genel", "tedarikci-no": "TED-779" });
  await tikla(s, '[data-stk2="alisf-onizle"]', 2000);
  await tikla(s, '[data-stk2="alisf-yaz"]');
  const A2no = await deger("select no from stk2_fatura where tur = 'alis' order by olusturma desc limit 1");
  await alt(s, "bekleyen");
  const bekleyenler = await s.locator("[data-stk2-fatura]").evaluateAll((l) => l.map((x) => x.getAttribute("data-stk2-fatura")).sort().join(","));
  await s.locator(`[data-stk2-fatura="${A2no}"] [data-stk2="fl-iptal-neden"]`).fill("tedarikçi belgesi hatalı");
  await tikla(s, `[data-stk2-fatura="${A2no}"] [data-stk2="fl-iptal"]`);
  const ilIptal = await ileti(s);
  const A2 = await satir("select durum, iptal_nedeni, iptal_eden_eposta = $2 iz, car_hareket_id from stk2_fatura where no = $1", [A2no, ep("AlisFat")]);
  const kb2 = await satir("select trim_scale(faturalanabilir)::text b from stk2_kabul_faturalanacak_v where kalem_id = 'ak-1'");
  ok("A-4 bekleyen listesinde iki alış faturası; ikincisi nedenle iptal → iptal (iptal eden izi), cari yok; kabul satırı yeniden faturalanabilir 10",
    bekleyenler === [A1.no, A2no].sort().join(",") && A2.durum === "iptal" && A2.iptal_nedeni === "tedarikçi belgesi hatalı" && A2.iz && A2.car_hareket_id === null && kb2.b === "10",
    `${kisa(ilIptal, 100)} · ${JSON.stringify(A2)} · ${JSON.stringify(kb2)}`);
  const sayO = await sayilar();
  await tikla(s, `[data-stk2-fatura="${A1.no}"] [data-stk2="fl-onayla"]`);
  const ilOnay = await ileti(s);
  const A1b = await satir(`select f.durum, f.olusturan_eposta = $2 hz, f.onaylayan_eposta = $2 on_, f.onay_zamani is not null oz, f.olusturma < f.onay_zamani sira,
      (select trim_scale(tutar)::text || '/' || yon || '/' || para_birimi || '/' || defter from car_hareket where id = f.car_hareket_id) ch from stk2_fatura f where f.no = $1`, [A1.no, ep("AlisFat")]);
  const sayO2 = await sayilar();
  await alt(s, "liste");
  const izMetni = await s.locator(`[data-stk2-fatura="${A1.no}"] [data-stk2-fl-iz]`).innerText().catch(() => "");
  ok("A-5 hazırlayan kendi faturasını onayladı (iki izin): kesin; tek cari satırı 2400 Alacak TRY Genel; hazırlayan ve onaylayan ayrı alanlarda (aynı kişi, onay zamanı hazırlamadan sonra); listede iki iz görünür",
    A1b.durum === "kesin" && A1b.hz && A1b.on_ && A1b.oz && A1b.sira && A1b.ch === "2400/Alacak/TRY/Genel" && sayO2.car === sayO.car + 1 && /onaylandı/.test(ilOnay)
      && /hazırlayan/.test(izMetni) && /onaylayan/.test(izMetni), `${kisa(ilOnay, 100)} · ${JSON.stringify(A1b)} · iz: ${kisa(izMetni.replace(/[a-z0-9._-]+@atolye\.local/g, "<e-posta>"), 120)}`);
  ok("A-6 sayfa hatası yok (AlisFat)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  e = await ekranAc(DB, { kullanici: "Ali", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  await O.modulAc(s, "Cari"); await bekle(s, 1500);
  const ted = await cariOku("Sınama Tedarikçi", "c-ted");
  const sb2 = await oturum(KUL.ali, "select cari_bakiye_oku(array['c-ted']) r");
  ok("A-7 tedarikçi ekstresi: tek satır 2.400 ₺ alacak, koşan bakiye −2.400 ₺; kart başlığında BORÇ «-2.400 ₺» = sunucu {TRY −2400}; iptal edilen bekleyen fatura ekstrede yok",
    ted.satirlar.length === 1 && /^ *\| 2\.400 ₺ \| -2\.400 ₺$/.test(ted.satirlar[0] || "") && ted.bak && /-2\.400 ₺/.test(ted.bak.borc || "") && sb2.ok && Number(sb2.d[0].bakiye.TRY) === -2400,
    `${ted.satirlar.join(" ‖ ")} · ${JSON.stringify(ted.bak)} · sunucu ${JSON.stringify(sb2.d)}`);
  ok("A-8 sayfa hatası yok (Ali)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  const den = (await c.query("select kod, sayi from stk2_m8_denetim_v where sayi <> 0 union all select kod, sayi from stk2_a5_denetim_v where sayi <> 0")).rows.map((r) => `${r.kod}:${r.sayi}`);
  ok("Z-1 M8 ve A5 denetim görünümleri temiz", !den.length, den.join(" "));

  yaz(`# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  await c.end();
  const maske = process.env.TK_MASKE;
  fs.writeFileSync(CIKTI, satirlar.map((x) => (maske ? x.split(maske).join("<calisma>") : x)).join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
