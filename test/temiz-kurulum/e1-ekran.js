#!/usr/bin/env node
// E-1 EKRAN SINAMASI (17 Aralık; kapsam wplan 244) — Stok (yeni model) › Faturalar › "Düzelt / iade" paneli (src/159-stk2-fatura2-duzeltme.jsx),
// BİRLEŞİK TEMİZ KURULUM (kur.sh, M9 dahil) + gerçek-pg-köprü + Chromium. Yalnız yerel; kendi tabanını (tk_e1e) siler ve kurar.
// Fikstür (ürün, giriş, sevk, KESİN satış faturası) sunucu uçlarıyla oturumlu yazılır (e1.js ile aynı yol); ölçülen ekran zinciri:
//   kısmi düzeltme önizle (cari bakiye etkisi) → hazırla (bekleyen; cari / stok yazılmaz) → onay (tek ters cari) → ayrı fiziksel iade (GIR; cari değişmez)
//   → tam düzeltme hazırla → iptal → yeniden tam hazırla → onay (net 0; panel "net kalmadı") · fiyat görme izni olmayan faturacıda tutarlar "gizli".
// Kapanış ölçümü 3 (17 Aralık, kullanıcı): döviz satış düzeltmesi (USD, kaynak kuru, USD bakış) ve alış düzeltmesi (hazırlayan fatura.alis,
//   onaylayan fatura.alis_onay; iz ayrı) EKRANDAN — E-15 … E-21.
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/e1-ekran.js
//   (TK_E1E_SABLON=<taban>: kur.sh yerine hazır taze kurulum kopyası — geliştirme koşusu; çıktıda yazılır)
// Uygulama içi mali belge — resmî e-fatura / e-arşiv iade ya da iptal entegrasyonu DEĞİLDİR ve burada sınanmaz.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = "tk_e1e";
const CIKTI = path.join(__dirname, "cikti/e1-ekran.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ep = (ad) => `${ad.toLowerCase()}@atolye.local`;
const KUL = { yon: "tk-yonetici@atolye.local", fs: ep("SatisIade"), fsf: ep("FatFiyatsiz"), sevk: ep("Sevkci"), ah: ep("AlisHaz"), ao: ep("AlisOnay") };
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
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti, 160)}`);
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
const bekle = (s, ms) => s.waitForTimeout(ms);
const n = (x) => (x == null ? null : String(Number(x)));
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 400) : ""; };
let no = 0;
const ist = (on) => `e1e-${on}-${process.pid}-${++no}`;

async function modul(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 }); await bekle(s, 1500);
}
const sekme = async (s, k) => { await s.locator(`[data-stk2-sekme="${k}"]`).click(); await bekle(s, 1200); };
const alt = async (s, k) => { await s.locator(`[data-stk2-fatura-alt="${k}"]`).click(); await bekle(s, 1200); };
const tikla = async (s, sec, ms = 2500) => { await s.locator(sec).click(); await bekle(s, ms); };
// Panel durumu: net satırları, düzeltme listesi, iade listesi, önizleme (bakiye etkisi), "net kalmadı" işareti.
const panel = (s, fno) => s.evaluate((f) => {
  const p = document.querySelector(`[data-stk2-fd-panel="${f}"]`);
  if (!p) return null;
  const a = (e, at) => (e ? e.getAttribute(at) : null);
  const onz = p.querySelector("[data-stk2-fd-onizleme]");
  const tutar = (k, ad) => { const e = k && k.querySelector(`[data-stk2-tutar="${ad}"]`); return e ? e.getAttribute("data-deger") : (k && k.querySelector(`[data-stk2-tutar-gizli="${ad}"]`) ? "gizli" : null); };
  return {
    net: [...p.querySelectorAll("[data-stk2-fd-net]")].map((r) => `${r.getAttribute("data-stk2-fd-net")}:${r.getAttribute("data-net-miktar")}:${tutar(r, "fd-net-" + r.getAttribute("data-stk2-fd-net"))}`),
    netMetin: [...p.querySelectorAll("[data-stk2-fd-net]")].map((r) => r.innerText.replace(/\s+/g, " ").trim()).join(" ‖ "),
    duz: [...p.querySelectorAll("[data-stk2-fd]")].map((d) => `${d.getAttribute("data-stk2-fd")}:${d.getAttribute("data-stk2-fd-durum")}`),
    iade: [...p.querySelectorAll("[data-stk2-fd-iade]")].map((d) => d.innerText.replace(/\s+/g, " ").trim()),
    onz: onz ? { yon: a(onz.querySelector("[data-stk2-fd-onz-yon]"), "data-stk2-fd-onz-yon"), tarih: a(onz.querySelector("[data-stk2-fd-onz-tarih]"), "data-stk2-fd-onz-tarih"),
      once: a(onz.querySelector("[data-stk2-fd-bakiye-once]"), "data-stk2-fd-bakiye-once"), sonra: a(onz.querySelector("[data-stk2-fd-bakiye-sonra]"), "data-stk2-fd-bakiye-sonra"),
      gizli: !!onz.querySelector("[data-stk2-fd-bakiye-gizli]"), tamTers: !!onz.querySelector("[data-stk2-fd-tam-ters]"),
      metin: onz.innerText.replace(/\s+/g, " ").slice(0, 400) } : null,
    netYok: !!p.querySelector("[data-stk2-fd-net-yok]"), not: !!p.querySelector("[data-stk2-fd-not]"),
  };
}, fno);

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# E-1 ekran sınaması — uygulama sürümü ${SURUM}; ekran src/159-stk2-fatura2-duzeltme.jsx (+ 159-stk2-fatura.jsx listesi); sunucu M9; taban: birleşik temiz kurulum (kur.sh)`);
  yaz(`# Not: uygulama içi mali belge — resmî e-fatura / e-arşiv iade-iptal entegrasyonu değildir.`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_E1E_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_E1E_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ── HAZIRLIK (sunucu uçları, oturumlu; her adım doğrulanır) ──
  const hz = [];
  const adim = async (ad, e, sql, p) => { const x = await oturum(e, sql, p); hz.push(`${ad}:${x.ok ? "ok" : sonuc(x)}`); return x; };
  const cari = { goruntuleme: true, kaydetme: true };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-sevkci", kullaniciAdi: "Sevkci", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, sevk: true, mal_kabul: true } } },
    // Alış: hazırlayan (fatura.alis) ile onaylayan (fatura.alis_onay) AYRI kişi — ekranda iz ayrı ölçülür (kapanış ölçümü 3).
    { id: "u-alishaz", kullaniciAdi: "AlisHaz", eposta: KUL.ah, rol: "Personel",
      yetkiler: { stok: { goruntuleme: true }, fatura: { alis: true }, fiyat: { alisGor: true, cariGor: true }, cari: { goruntuleme: true } } },
    { id: "u-alisonay", kullaniciAdi: "AlisOnay", eposta: KUL.ao, rol: "Personel",
      yetkiler: { stok: { goruntuleme: true }, fatura: { alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari } },
    // Satış faturacısı + fiziksel iade (stok.sevk): hazırlar, onaylar (fatura.satis), iade yazar.
    { id: "u-satisiade", kullaniciAdi: "SatisIade", eposta: KUL.fs, rol: "Personel",
      yetkiler: { stok: { goruntuleme: true, sevk: true }, fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari } },
    // Satış faturacısı, FİYAT GÖRME YOK: panel açılır, tutarlar gizli (0 değil).
    { id: "u-fatfiyatsiz", kullaniciAdi: "FatFiyatsiz", eposta: KUL.fsf, rol: "Personel",
      yetkiler: { stok: { goruntuleme: true }, fatura: { satis: true }, fiyat: { cariGor: true }, cari } }])]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }] })]);
  const V40 = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul' and olcu_id = 'b-40'");
  const DB_ = (await adim("depo", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  const DI = (await adim("iade depo", KUL.yon, "select stk2_depo_ekle('İade Depo') id")).d;
  const BCF = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("stok ayarı", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, DB_]);
  await adim("giriş", KUL.sevk, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: V40, depo_id: DB_, girilen_miktar: 100 }] })]);
  await adim("cari", KUL.yon, "insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb)");
  await adim("sipariş", KUL.yon, "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı')");
  await adim("kalem", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ id: "sk-1", siparis_id: "ss-1", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı",
    renk: "Siyah", beden: "40", miktar: 40, birim: "Çift", fiyat: 250, para_birimi: "TRY", ek: { kdvOrani: 10, stk2: { varyant_id: V40, birim_id: BCF } } }] } })]);
  const S1 = await adim("sevk", KUL.sevk, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: DB_, girilen_miktar: 20 }] })]);
  const h1 = (((S1.d || {}).satirlar || [])[0] || {}).hareket_id;
  const sat = [{ stok_hareket_id: h1, miktar: 20 }];
  const on = await oturum(KUL.fs, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "satis", satirlar: sat, defter: "Genel", tarih: "2026-12-10" })]);
  const F1r = on.ok ? await oturum(KUL.fs, "select stk2_satis_faturasi_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("f"), satirlar: sat, onizleme_iz: on.d.iz, defter: "Genel", tarih: "2026-12-10" })]) : on;
  const F1 = F1r.d || {};
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  const fx = await satir("select no, durum, trim_scale(toplam)::text t from stk2_fatura where id = $1", [F1.fatura_id || ""]);
  ok("H-0 hazırlık: 3 kullanıcı, ürün + varyant, 2 depo, giriş 100, cari, sipariş, kalem 40×250 (%10), sevk 20, KESİN satış faturası 20 çift = 5.500 ₺",
    !hzKotu.length && h1 && F1r.ok && fx.durum === "kesin" && fx.t === "5500", hzKotu.length ? hzKotu.join(" · ") : `${fx.no} ${fx.durum} ${fx.t} ${F1r.ok ? "" : sonuc(F1r)}`);
  const kaynakIz = () => deger(`select md5(row(f.*)::text || (select string_agg(row(s.*)::text, '|' order by s.satir_no) from stk2_fatura_satir s where s.fatura_id = f.id)
      || (select row(h.*)::text from car_hareket h where h.id = f.car_hareket_id)) from stk2_fatura f where f.id = $1`, [F1.fatura_id]);
  const iz0 = await kaynakIz();
  const bakiye = async () => { const r = await oturum(KUL.yon, "select cari_bakiye_oku(array['c-mus']) r"); const b = ((r.d || [])[0] || {}).bakiye || {}; return b.TRY == null ? null : String(Number(b.TRY)); };
  const stok = (dp) => deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk_bakiye where varyant_id = $1 and depo_id = $2", [V40, dp]);
  const duzCari = () => deger("select count(*)::int from car_hareket where ek ? 'faturaDuzeltmeId'");
  const say = () => satir(`select (select count(*)::int from stk2_fatura_duzeltme) d, (select count(*)::int from stk2_fatura_duzeltme where durum = 'bekleyen') db,
    (select count(*)::int from car_hareket) car, (select count(*)::int from stk2_hareket) har, (select count(*)::int from stk2_fatura_iade) ia`);
  ok("H-1 başlangıç: cari bakiye 5.500 ₺ (sunucu cari_bakiye_oku), mamul depo 80, iade depo 0", (await bakiye()) === "5500" && (await stok(DB_)) === "80" && (await stok(DI)) === "0",
    `${await bakiye()} · ${await stok(DB_)} / ${await stok(DI)}`);

  // ══ SatisIade: kısmi → hazırla → onay → ayrı iade → tam (iptal + yeniden) → onay ══
  let e = await ekranAc(DB, { kullanici: "SatisIade", adres: O.TEST_KOK + "test.html" }); let s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "fatura"); await alt(s, "liste");
  const notKesin = await s.locator(`[data-stk2-fatura="${F1.no}"] [data-stk2-fl-kesin-not]`).innerText().catch(() => "");
  await tikla(s, `[data-stk2-fatura="${F1.no}"] [data-stk2="fl-duzelt"]`, 2500);
  let p = await panel(s, F1.no);
  ok("E-1 liste: kesin faturada «Düzelt / iade» düğmesi; kesin notu «ayrı belgeyle»; panel açılır, net satırı 1: 20 çift, net matrah 5.000 ₺; sınır notu (resmî e-fatura değil) görünür",
    p && p.not && p.net.join() === "1:20:5000" && /ayrı belgeyle/.test(notKesin), `${notKesin} · ${p ? p.net.join() + " · " + p.netMetin : "panel yok"}`);

  // Kısmi: satır 1 miktar 5; tarih bugünden ayrı (belge tarihi saklanır); gerekçe.
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-kip-kismi"]`).check();
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-satir-deger"][data-satir="1"]`).fill("5");
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-tarih"]`).fill("2026-12-15");
  const s0 = await say();
  await tikla(s, `[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-onizle"]`, 2500);
  p = await panel(s, F1.no);
  const hazirlaKapaliGerekcesiz = await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-hazirla"]`).isDisabled();
  ok("E-2 kısmi önizleme: cari kaydı Alacak, belge tarihi 2026-12-15, cari bakiye etkisi 5.500 → 4.125 ₺ (5 × 250 × 1,10 = 1.375); önizleme hiçbir şey yazmaz; gerekçesiz «hazırla» kapalı",
    p && p.onz && p.onz.yon === "Alacak" && p.onz.tarih === "2026-12-15" && Number(p.onz.once) === 5500 && Number(p.onz.sonra) === 4125 && hazirlaKapaliGerekcesiz
      && JSON.stringify(await say()) === JSON.stringify(s0), p && p.onz ? `${p.onz.yon} ${p.onz.tarih} ${p.onz.once}→${p.onz.sonra}` : `önizleme yok · ${await ileti(s)}`);
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-gerekce"]`).fill("5 çift hatalı faturalandı");
  await tikla(s, `[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-hazirla"]`, 3000);
  const i3 = await ileti(s);
  p = await panel(s, F1.no);
  const D1 = await satir("select id, no, durum, belge_tarihi::text bt, gerekce, olusturan_eposta oe from stk2_fatura_duzeltme order by no limit 1");
  ok("E-3 hazırla: SD- düzeltme BEKLEYEN (belge tarihi 2026-12-15, gerekçe, hazırlayan izi); cari / stok yazılmadı; listede «bekleyen»",
    D1.durum === "bekleyen" && /^SD-2026-\d{6}$/.test(D1.no) && D1.bt === "2026-12-15" && D1.oe === KUL.fs && (await duzCari()) === 0 && (await say()).har === s0.har
      && p.duz.join() === `${D1.no}:bekleyen` && /ONAY BEKLİYOR/.test(i3), `${D1.no} ${D1.durum} ${D1.bt} · ${p.duz.join()} · ${i3}`);
  await tikla(s, `[data-stk2-fd="${D1.no}"] [data-stk2="fd-onayla"]`, 3500);
  const i4 = await ileti(s);
  p = await panel(s, F1.no);
  const D1b = await satir("select durum, onaylayan_eposta oe, (select row_to_json(h) from car_hareket h where h.id = d.car_hareket_id) ch from stk2_fatura_duzeltme d where id = $1", [D1.id]);
  const ch = D1b.ch || {};
  ok("E-4 onay: düzeltme onaylandı (onaylayan izi); TEK ters cari satırı Alacak 1.375 ₺, tarihi belge tarihi; ekranda net 15 çift / 3.750 ₺; bakiye 4.125 ₺ (sunucu)",
    D1b.durum === "kesin" && D1b.oe === KUL.fs && (await duzCari()) === 1 && ch.yon === "Alacak" && Number(ch.tutar) === 1375 && String(ch.tarih).slice(0, 10) === "2026-12-15"
      && p.net.join() === "1:15:3750" && (await bakiye()) === "4125" && /kesinleşti/.test(i4), `${D1b.durum} · ${ch.yon} ${ch.tutar} ${String(ch.tarih).slice(0, 10)} · ${p.net.join()} · ${await bakiye()} · ${i4}`);
  ok("E-5 kaynak fatura, satırları ve ilk cari kaydı DEĞİŞMEDİ (md5)", (await kaynakIz()) === iz0);

  // Ayrı fiziksel iade: 3 çift iade deposuna; cari değişmez.
  const carSay0 = (await say()).car;
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-iade-miktar"][data-satir="1"]`).fill("3");
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2-fd-iade-satir="1"] [data-stk2="fd-iade-depo-satir"]`).selectOption(DI);
  await tikla(s, `[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-iade-yaz"]`, 3500);
  const i6 = await ileti(s);
  p = await panel(s, F1.no);
  const ia = await satir("select x.no, x.tur from stk2_fatura_iade i join stk2_fis x on x.id = i.iade_fis_id order by i.id limit 1");
  ok("E-6 ayrı fiziksel iade: 3 çift GİRİŞ fişi iade deposuna (iade depo 0 → 3); cari satırı eklenmedi, bakiye 4.125 kaldı; ekranda iade satırı ve fiş no",
    ia.tur === "GIR" && (await stok(DI)) === "3" && (await say()).car === carSay0 && (await bakiye()) === "4125" && p.iade.length === 1 && p.iade[0].includes(ia.no) && i6.includes(ia.no),
    `${ia.no} ${ia.tur} · iade depo ${await stok(DI)} · ${p.iade.join(" | ")} · ${i6}`);

  // Tam: önizle (kalan 15 → 4.125), hazırla, iptal (neden), yeniden tam hazırla, onay.
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-kip-tam"]`).check();
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-tarih"]`).fill("");
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-gerekce"]`).fill("Fatura tamamen hatalı");
  await tikla(s, `[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-onizle"]`, 2500);
  p = await panel(s, F1.no);
  ok("E-7 tam önizleme: kalan net sıfırlanır işareti; bakiye 4.125 → 0 (önceki kesin düzeltme hesaba katıldı, aynı 5 çift iki kez ters yazılmadı)",
    p.onz && p.onz.tamTers && Number(p.onz.once) === 4125 && Number(p.onz.sonra) === 0, p.onz ? `${p.onz.once}→${p.onz.sonra} ${p.onz.tamTers}` : "önizleme yok");
  await tikla(s, `[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-hazirla"]`, 3000);
  const D2 = await satir("select id, no, durum from stk2_fatura_duzeltme where id <> $1 order by no desc limit 1", [D1.id]);
  await s.locator(`[data-stk2-fd="${D2.no}"] [data-stk2="fd-iptal-neden"]`).fill("tarih yanlış seçildi");
  await tikla(s, `[data-stk2-fd="${D2.no}"] [data-stk2="fd-iptal"]`, 3000);
  const i8 = await ileti(s);
  p = await panel(s, F1.no);
  const D2b = await satir("select durum, iptal_nedeni n, iptal_eden_eposta ie from stk2_fatura_duzeltme where id = $1", [D2.id]);
  ok("E-8 bekleyen tam düzeltmenin iptali: durum iptal (neden + iptal eden izi), cari yazılmadı; net 15 aynı",
    D2.durum === "bekleyen" && D2b.durum === "iptal" && D2b.n === "tarih yanlış seçildi" && D2b.ie === KUL.fs && (await duzCari()) === 1 && p.net.join() === "1:15:3750" && /iptal edildi/.test(i8),
    `${D2.no} ${D2.durum}→${D2b.durum} · ${p.net.join()} · ${i8}`);
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-kip-tam"]`).check();
  await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-gerekce"]`).fill("Fatura tamamen hatalı");
  await tikla(s, `[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-onizle"]`, 2500);
  await tikla(s, `[data-stk2-fd-panel="${F1.no}"] [data-stk2="fd-hazirla"]`, 3000);
  const D3 = await satir("select id, no, durum from stk2_fatura_duzeltme order by no desc limit 1");
  await tikla(s, `[data-stk2-fd="${D3.no}"] [data-stk2="fd-onayla"]`, 3500);
  p = await panel(s, F1.no);
  const D3b = await satir("select durum, kip, trim_scale(toplam)::text t from stk2_fatura_duzeltme where id = $1", [D3.id]);
  ok("E-9 tam düzeltme onayı: 4.125 ₺ Alacak (kalan net); net 0, panel «düzeltilecek net kalmadı»; cari bakiye 0; iki onaylı düzeltmenin toplamı = kaynak 5.500",
    D3b.durum === "kesin" && D3b.kip === "tam" && D3b.t === "4125" && p.net.join() === "1:0:0" && p.netYok && (await bakiye()) === "0"
      && (await deger("select trim_scale(sum(toplam))::text from stk2_fatura_duzeltme where durum = 'kesin'")) === "5500",
    `${D3.no} ${D3b.durum} ${D3b.kip} ${D3b.t} · ${p.net.join()} netYok=${p.netYok} · bakiye ${await bakiye()}`);
  ok("E-10 iade sınırı ekranda: düzeltme miktarı yeniden faturalanabilir yapmadı (faturalanabilir 0); iade edilebilir 17 (20 − 3) — mali düzeltme iade hakkını tüketmez",
    (await deger("select coalesce(sum(faturalanabilir), 0)::int from stk2_sevk_faturalanacak_v where kalem_id = 'sk-1'")) === 0
      && (await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2-fd-iade-edilebilir]`).first().getAttribute("data-stk2-fd-iade-edilebilir")) === "17",
    `faturalanabilir ${await deger("select coalesce(sum(faturalanabilir), 0)::int from stk2_sevk_faturalanacak_v where kalem_id = 'sk-1'")} · iade edilebilir ${await s.locator(`[data-stk2-fd-panel="${F1.no}"] [data-stk2-fd-iade-edilebilir]`).first().getAttribute("data-stk2-fd-iade-edilebilir")}`);
  ok("E-11 sayfa hatası yok (SatisIade)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  // ══ KAPANIŞ ÖLÇÜMÜ 3 (17 Aralık): döviz satış düzeltmesi ve alış düzeltmesi EKRANDAN ══
  // Ek fikstür bu noktada (yukarıdaki stok / bakiye ölçümlerini bozmasın): USD satış faturası (4 çift × 10 $, %20, kur 32,5) ve kesin alış faturası
  // (20 çift × 100 ₺, ürün KDV %20; hazırlayan AlisHaz, onaylayan AlisOnay — fatura onayı da iki kişi).
  const hz2 = [];
  const adim2 = async (ad, e2, sql, pr) => { const x = await oturum(e2, sql, pr); hz2.push(`${ad}:${x.ok ? "ok" : sonuc(x)}`); return x; };
  await adim2("cari ted", KUL.yon, "insert into cariler (id, unvan, tip, ek) values ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', '{}'::jsonb)");
  await adim2("siparişler", KUL.yon, "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-u', 'SS-U', 'Satış', 'c-mus', 'Onaylandı'), ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı')");
  await adim2("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    { id: "sk-u", siparis_id: "ss-u", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar: 10, birim: "Çift", fiyat: 10, para_birimi: "$",
      ek: { kdvOrani: 20, stk2: { varyant_id: V40, birim_id: BCF } } },
    { id: "ak-1", siparis_id: "as-1", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar: 30, birim: "Çift", fiyat: 100, para_birimi: "TRY",
      ek: { stk2: { varyant_id: V40, birim_id: BCF } } }] } })]);
  const SU = await adim2("sevk usd", KUL.sevk, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("s"), siparis_id: "ss-u", satirlar: [{ kalem_id: "sk-u", depo_id: DB_, girilen_miktar: 4 }] })]);
  const hU = (((SU.d || {}).satirlar || [])[0] || {}).hareket_id;
  const bU = { defter: "Genel", tarih: "2026-12-12", kur: 32.5, kur_tarihi: "2026-12-12" };
  const onU = await oturum(KUL.fs, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "satis", satirlar: [{ stok_hareket_id: hU, miktar: 4 }], ...bU })]);
  const F6r = onU.ok ? await oturum(KUL.fs, "select stk2_satis_faturasi_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("f"), satirlar: [{ stok_hareket_id: hU, miktar: 4 }], onizleme_iz: onU.d.iz, ...bU })]) : onU;
  const F6 = F6r.d || {};
  await adim2("eşle", KUL.yon, "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist("esle"), kalem_id: "ak-1", varyant_id: V40, birim_id: BCF, kalem_miktar: 30 })]);
  await adim2("kabul", KUL.sevk, "select stk2_kabul_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("kbl"), tur: "siparisli", siparis_id: "as-1", cari_id: "c-ted", depo_id: DB_,
    satirlar: [{ alis_kalem_id: "ak-1", varyant_id: V40, kaynak: "sayim", kabul: { girilen_miktar: 20, birim_id: BCF } }] })]);
  const hA = await deger("select alg_hareket_id from stk2_kabul_satir where alis_kalem_id = 'ak-1' order by id desc limit 1");
  const bA = { defter: "Genel", tarih: "2026-12-11" };
  const onA = await oturum(KUL.ah, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "alis", satirlar: [{ stok_hareket_id: hA, miktar: 20 }], ...bA })]);
  const FAr = onA.ok ? await oturum(KUL.ah, "select stk2_alis_faturasi_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("f"), satirlar: [{ stok_hareket_id: hA, miktar: 20 }], onizleme_iz: onA.d.iz, ...bA, tedarikci_belge_no: "T-1" })]) : onA;
  const FA = FAr.d || {};
  const FAon = FA.fatura_id ? await oturum(KUL.ao, "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("on"), fatura_id: FA.fatura_id })]) : FAr;
  const fx2 = await deger("select string_agg(no || ':' || durum || ':' || para_birimi || ':' || trim_scale(toplam)::text || ':' || coalesce(trim_scale(kur)::text, '-'), ' ' order by no) from stk2_fatura where id in ($1, $2)", [F6.fatura_id || "", FA.fatura_id || ""]);
  ok("X-0 ek fikstür: USD satış faturası 4 × 10 $ + %20 = 48 $ (kur 32,5) KESİN; alış faturası 20 × 100 + %20 = 2.400 ₺ hazırlayan AlisHaz, onaylayan AlisOnay → KESİN",
    !hz2.filter((y) => !y.endsWith(":ok")).length && F6r.ok && FAr.ok && FAon.ok && /:kesin:USD:48:32\.5/.test(fx2 || "") && /:kesin:TRY:2400:/.test(fx2 || ""),
    `${hz2.filter((y) => !y.endsWith(":ok")).join(" · ")} ${fx2} ${F6r.ok ? "" : sonuc(F6r)} ${FAr.ok ? "" : sonuc(FAr)} ${FAon.ok ? "" : sonuc(FAon)}`);

  // Döviz: SatisIade, F6'da 1 çift kısmi düzeltme.
  e = await ekranAc(DB, { kullanici: "SatisIade", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "fatura"); await alt(s, "liste");
  await tikla(s, `[data-stk2-fatura="${F6.no}"] [data-stk2="fl-duzelt"]`, 2500);
  await s.locator(`[data-stk2-fd-panel="${F6.no}"] [data-stk2="fd-satir-deger"][data-satir="1"]`).fill("1");
  await tikla(s, `[data-stk2-fd-panel="${F6.no}"] [data-stk2="fd-onizle"]`, 2500);
  p = await panel(s, F6.no);
  ok("E-15 döviz önizlemesi ekranda: para birimi USD, kaynak kuru 32,5 gösterilir; bakiye etkisi USD bakışında 48 → 36 (1 × 10 + %20 = 12 $; TRY'ye çevrilmez)",
    p && p.onz && /USD/.test(p.onz.metin) && /kur 32,5/.test(p.onz.metin) && Number(p.onz.once) === 48 && Number(p.onz.sonra) === 36,
    p && p.onz ? `${p.onz.once}→${p.onz.sonra} · ${p.onz.metin.slice(0, 220)}` : `önizleme yok · ${await ileti(s)}`);
  await s.locator(`[data-stk2-fd-panel="${F6.no}"] [data-stk2="fd-gerekce"]`).fill("1 çift fiyat hatası — iade");
  await tikla(s, `[data-stk2-fd-panel="${F6.no}"] [data-stk2="fd-hazirla"]`, 3000);
  const DU = await satir("select id, no from stk2_fatura_duzeltme where kaynak_fatura_id = $1 order by no desc limit 1", [F6.fatura_id]);
  await tikla(s, `[data-stk2-fd="${DU.no}"] [data-stk2="fd-onayla"]`, 3500);
  p = await panel(s, F6.no);
  const DUb = await satir(`select d.durum, d.para_birimi pb, trim_scale(d.kur)::text kur, trim_scale(d.toplam)::text t, trim_scale(d.toplam_try)::text ttry,
    (select row_to_json(h) from car_hareket h where h.id = d.car_hareket_id) ch from stk2_fatura_duzeltme d where id = $1`, [DU.id]);
  ok("E-16 döviz düzeltmesi ekrandan kesinleşti: USD, kur 32,5 (kaynak), 12 $ (TRY karşılığı 390); TEK cari satırı Alacak 12 USD; ekranda net 3 çift / 30 $",
    DUb.durum === "kesin" && DUb.pb === "USD" && DUb.kur === "32.5" && DUb.t === "12" && DUb.ttry === "390" && DUb.ch && DUb.ch.yon === "Alacak"
      && n(DUb.ch.tutar) === "12" && DUb.ch.para_birimi === "USD" && p.net.join() === "1:3:30",
    `${DU.no} ${DUb.durum} ${DUb.pb} ${DUb.kur} ${DUb.t} / TRY ${DUb.ttry} · cari ${DUb.ch && DUb.ch.yon} ${DUb.ch && n(DUb.ch.tutar)} ${DUb.ch && DUb.ch.para_birimi} · ${p.net.join()}`);
  ok("E-17 sayfa hatası yok (SatisIade, döviz)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  // Alış: AlisHaz hazırlar (onay düğmesi yok), AlisOnay onaylar.
  e = await ekranAc(DB, { kullanici: "AlisHaz", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "fatura"); await alt(s, "liste");
  await tikla(s, `[data-stk2-fatura="${FA.no}"] [data-stk2="fl-duzelt"]`, 2500);
  await s.locator(`[data-stk2-fd-panel="${FA.no}"] [data-stk2="fd-satir-deger"][data-satir="1"]`).fill("4");
  await s.locator(`[data-stk2-fd-panel="${FA.no}"] [data-stk2="fd-gerekce"]`).fill("4 çift kusurlu — tedarikçi bedeli düşecek");
  await tikla(s, `[data-stk2-fd-panel="${FA.no}"] [data-stk2="fd-onizle"]`, 2500);
  p = await panel(s, FA.no);
  const onzA = p && p.onz;
  await tikla(s, `[data-stk2-fd-panel="${FA.no}"] [data-stk2="fd-hazirla"]`, 3000);
  const DAl = await satir("select id, no, durum, olusturan_eposta oe from stk2_fatura_duzeltme where kaynak_fatura_id = $1 order by no desc limit 1", [FA.fatura_id]);
  const onayDugmesi = await s.locator(`[data-stk2-fd="${DAl.no}"] [data-stk2="fd-onayla"]`).count();
  ok("E-18 alış düzeltmesi ekrandan hazırlandı (AlisHaz, yalnız fatura.alis): cari kaydı Borç, bakiye −2.400 → −1.920 (4 × 100 + %20 = 480); AD- BEKLEYEN; onay düğmesi YOK; cari yazılmadı",
    onzA && onzA.yon === "Borç" && Number(onzA.once) === -2400 && Number(onzA.sonra) === -1920 && /^AD-2026-\d{6}$/.test(DAl.no || "") && DAl.durum === "bekleyen" && DAl.oe === KUL.ah
      && onayDugmesi === 0 && (await deger("select count(*)::int from car_hareket where ek ->> 'faturaDuzeltmeId' = $1", [DAl.id])) === 0,
    `${onzA ? `${onzA.yon} ${onzA.once}→${onzA.sonra}` : "önizleme yok"} · ${DAl.no} ${DAl.durum} · onay düğmesi ${onayDugmesi}`);
  ok("E-19 sayfa hatası yok (AlisHaz)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();
  e = await ekranAc(DB, { kullanici: "AlisOnay", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "fatura"); await alt(s, "liste");
  await tikla(s, `[data-stk2-fatura="${FA.no}"] [data-stk2="fl-duzelt"]`, 2500);
  const hazirlaGorunur = await s.locator(`[data-stk2-fd-panel="${FA.no}"] [data-stk2="fd-hazirla"]`).count();
  await tikla(s, `[data-stk2-fd="${DAl.no}"] [data-stk2="fd-onayla"]`, 3500);
  p = await panel(s, FA.no);
  const DAb = await satir(`select d.durum, d.olusturan_eposta oe, d.onaylayan_eposta oy, (select row_to_json(h) from car_hareket h where h.id = d.car_hareket_id) ch
    from stk2_fatura_duzeltme d where id = $1`, [DAl.id]);
  const izSatiri = await s.locator(`[data-stk2-fd="${DAl.no}"]`).innerText().catch(() => "");
  ok("E-20 alış düzeltmesi ekrandan onaylandı (AlisOnay, yalnız fatura.alis_onay; hazırlama formu yok): KESİN, hazırlayan ≠ onaylayan izi; TEK cari satırı Borç 480 ₺; ekranda net 16 çift / 1.600 ₺",
    hazirlaGorunur === 0 && DAb.durum === "kesin" && DAb.oe === KUL.ah && DAb.oy === KUL.ao && DAb.ch && DAb.ch.yon === "Borç" && n(DAb.ch.tutar) === "480" && p.net.join() === "1:16:1600",
    `hazırla ${hazirlaGorunur} · ${DAb.durum} · ${DAb.oe} → ${DAb.oy} · cari ${DAb.ch && DAb.ch.yon} ${DAb.ch && n(DAb.ch.tutar)} · ${p.net.join()} · ${kisa(izSatiri, 160)}`);
  ok("E-21 sayfa hatası yok (AlisOnay)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  // ══ FatFiyatsiz: panel açılır, tutar gizli (0 değil) ══
  e = await ekranAc(DB, { kullanici: "FatFiyatsiz", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  await modul(s); await sekme(s, "fatura"); await alt(s, "liste");
  await tikla(s, `[data-stk2-fatura="${F1.no}"] [data-stk2="fl-duzelt"]`, 2500);
  p = await panel(s, F1.no);
  ok("E-12 fiyat görme izni olmayan faturacı: panel açılır, net miktar görünür, net matrah «gizli» (0 değil)", p && p.net.join() === "1:0:gizli", p ? p.net.join() + " · " + p.netMetin : "panel yok");
  ok("E-13 sayfa hatası yok (FatFiyatsiz)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  const den = (await c.query("select kod, sayi from stk2_m9_denetim_v order by kod")).rows;
  ok("E-14 M9 denetimleri D1–D8 = 0 ve kaynak fatura hâlâ değişmemiş", den.length === 8 && den.every((y) => Number(y.sayi) === 0) && (await kaynakIz()) === iz0, den.map((y) => `${y.kod}=${y.sayi}`).join(" "));
  yaz("# Ödeme: fikstürde ödeme / tahsilat satırı YOK; düzeltme ödeme kaydına dokunmaz (sunucu sınaması e1.js'te ölçülür), ödeme eşleştirmesi yok.");
  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  const maske = process.env.TK_MASKE;
  fs.writeFileSync(CIKTI, satirlar.map((x) => (maske ? x.split(maske).join("$S") : x)).join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((h) => { console.error(h); process.exit(2); });
