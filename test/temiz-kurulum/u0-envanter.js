#!/usr/bin/env node
// U0 ENVANTER ÖLÇÜMÜ (21 Aralık; wplan 251 §3 U0) — "tek arayüz" geçişinden ÖNCE bugünkü durum: yeni model açıkken (D1) mevcut menü
// ekranları ne GÖSTERİYOR ve eski yazma yolları ne YAPIYOR. Kod değiştirmez; yalnız gözlem kaydeder.
// TABAN: birleşik temiz kurulum (kur.sh, açık dönem D1) + gerçek-pg-köprü + Chromium. Kendi tabanını (tk_u0) siler ve kurar.
// TOHUM (yeni model sunucu işlevleriyle, oturumlu): mamul "U0 Ayakkabı" Siyah/40 → Mamul Depo GİR 50; satış siparişi SS-U0 (20 çift,
//   kalem yeni modele eşlenmiş) → ihtiyaç + AYR 20. Hammadde "U0 Deri" Siyah → GİR 30 (kurulamazsa kayda geçer).
// OKUMA (ekran, Yönetici): Depo › Stok, Ürün Stok, Depo; Siparişler › Sipariş; Üretim › Üretim Raporu; Depo › Stok (yeni model) › Depo
//   bakiyesi — ürün / sipariş satırında görünen metin. Beklenen gerçek: depo 50 (mamul), 30 (hammadde), ayrılmış 20.
// YAZMA (sayfa içinden, uygulamanın KENDİ gönderim işlevleriyle — ekran düğmeleri bunlara iner, bkz. 251 §5):
//   Y-A `fisKesGonder` stok ailesi (Stok / ürün açılışı, Teslim Al, İşi Ver, sipariş teslimi, ürünlü alış / satış fişi, numune, açılış);
//   Y-B `v2KopruGonder` hareket taşıyan köprü yükü (ürün listesi eşitlemesinden gelen eski stok hareketi);
//   Y-C `tabloYaz` stok_rezervasyonlari (planlama eski dalı, teslim / iş verme rezervasyon güncellemesi, ad değiştirme, üretim silme).
//   Her biri için: sunucuya istek gitti mi, ileti, stk_fis / stk_rezervasyon sayısı, bekleyen / reddedilen yerel kayıtlar.
// ÖLÇÜLMEYEN: düğmelerin tek tek ekrandan sürülmesi (ileti kullanıcıya hangi biçimde — bildirim / form içi — çıkıyor); fiş iptali
//   (temiz kurulumda iptal edilecek eski fiş yok); sunucu M2080 / M2402 (A1 / A4 takımlarında ölçülü).
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/u0-envanter.js   (TK_U0_SABLON=<taban>)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = "tk_u0";
const CIKTI = path.join(__dirname, "cikti/u0-envanter.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const YON = "yonetici@atolye.local";
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const gozlem = (ad, metin) => yaz(`GÖZLEM ${ad} — ${metin}`);
const kisa = (s, n = 240) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);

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
let no = 0;
const ist = (on) => `u0-${on}-${process.pid}-${++no}`;

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# U0 envanter ölçümü — uygulama sürümü ${SURUM}; taban: birleşik temiz kurulum (kur.sh)`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_U0_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_U0_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: YON }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  ok("H-0 açık dönem D1", psql(DB, "select acik_donem from stk2_ayar where id = 'tekil'") === "D1");
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ── TOHUM ──
  const hz = [];
  const adim = async (ad, sql, p) => { const y = await oturum(YON, sql, p); hz.push(`${ad}:${y.ok ? "ok" : `ret ${y.kod} ${kisa(y.ileti, 120)}`}`); return y; };
  await adim("renk/beden", "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'",
    [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }],
      hammaddeRenkleri: [{ id: "hr-siyah", ad: "Siyah" }] })]);
  await adim("mamul", `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'U0 Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("mamul varyant", "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }] })]);
  const VM = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul'");
  const DEPO = (await adim("depo", "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim çift", "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("mamul stok ayarı", "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, DEPO]);
  await adim("mamul GİR 50", "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VM, depo_id: DEPO, girilen_miktar: 50 }] })]);
  // hammadde (ölçü yok): kurulamazsa yalnız kayda geçer, ölçüm mamulle sürer
  await adim("hammadde", `insert into urunler (id, ad, kategori, birim, alis_fiyati, alis_para_birimi) values ('u-ham', 'U0 Deri', 'Hammadde', 'Metre', 10, 'TRY')`);
  await adim("hammadde varyant", "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-ham", renkId: "hr-siyah", renk: "Siyah" }] })]);
  const VH = await deger("select id from stk_varyant where aktif and urun_id = 'u-ham'");
  const BMT = (await adim("birim metre", "select stk2_birim_ekle('Metre', 'm') id")).d;
  if (VH && BMT) {
    await adim("hammadde stok ayarı", "select stk2_urun_stok_ayar('u-ham', $1, $2, 2, null)", [BMT, DEPO]);
    await adim("hammadde GİR 30", "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("girh"), tur: "GIR", satirlar: [{ varyant_id: VH, depo_id: DEPO, girilen_miktar: 30 }] })]);
  }
  await adim("cari", "insert into cariler (id, unvan, tip, ek) values ('c-mus', 'U0 Müşteri', 'Müşteri', '{}'::jsonb)");
  await adim("sipariş", "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-u0', 'SS-U0', 'Satış', 'c-mus', 'Onaylandı') returning id");
  await adim("kalem", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ id: "sk-u0", siparis_id: "ss-u0", urun_id: "u-mamul",
    urun_ad: "U0 Ayakkabı", renk: "Siyah", beden: "40", miktar: 20, birim: "Çift", fiyat: 250, para_birimi: "TRY", ek: { stk2: { varyant_id: VM, birim_id: BCF } } }] } })]);
  const ih = await adim("ihtiyaç", "select stk2_satis_ihtiyac_ac($1::jsonb) r", [JSON.stringify({ kalem_id: "sk-u0" })]);
  if (ih.ok) await adim("AYR 20", "select stk2_tahsis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: ih.d.ihtiyac_id, depo_id: DEPO, girilen_miktar: 20 }] })]);
  const kotu = hz.filter((y) => !/:ok$/.test(y));
  ok("H-1 tohum (mamul GİR 50 + AYR 20 zorunlu)", !kotu.some((y) => /^(mamul|depo|birim çift|mamul|sipariş|kalem|ihtiyaç|AYR)/.test(y)), kotu.join(" · ") || "hepsi ok");
  if (kotu.length) gozlem("H-1 tohumda kabul edilmeyen adımlar", kotu.join(" · "));
  const gercek = async (v) => v ? await deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk_bakiye where varyant_id = $1", [v]) : null;
  const ayrilan = async (v) => v ? await deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk2_tahsis_bakiye where varyant_id = $1", [v]) : null;
  const eski = async (v) => v ? await deger("select count(*)::text from stk_hareket where varyant_id = $1", [v]).catch(() => "okunamadı") : null;
  yaz(`# sunucudaki gerçek (yeni model): mamul depo ${await gercek(VM)}, ayrılmış ${await ayrilan(VM)}; hammadde depo ${await gercek(VH)}; eski stk_hareket satırı mamul ${await eski(VM)}`);

  // ── EKRAN ──
  const istekler = [];
  const e = await ekranAc(DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html",
    mudahale: async (s) => { s.on("request", (r) => { const m = r.url().match(/\/rest\/v1\/(rpc\/[a-z0-9_]+|[a-z0-9_]+)/); if (m && r.method() !== "GET") istekler.push(m[1]); }); } });
  const s = e.sayfa;
  try {
    for (let i = 0; i < 40 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await s.waitForTimeout(300);
    ok("E-0 açılış: yeni model menüsü var, D1 kapısı açık", (await s.locator('[data-nav="Stok (yeni model)"]').count()) > 0 && (await s.evaluate(() => window.__erp.eskiYolD1Kapali())) === true);
    const git = async (etiket) => {
      const n = await s.evaluate((l) => { const b = [...document.querySelectorAll(`[data-nav="${l}"]`)]; if (!b.length) return 0; b[b.length - 1].click(); return b.length; }, etiket);
      await s.waitForTimeout(1800);
      return n;
    };
    // Bir metni içeren EN KÜÇÜK görünür satır (tr / li / satır benzeri div) — ekranda kullanıcının gördüğü metin.
    const satirBul = (aranan) => s.evaluate((a) => {
      const gor = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const adaylar = [...document.querySelectorAll("tr, li, [role=row], div")].filter((el) => gor(el) && (el.innerText || "").includes(a) && (el.innerText || "").length < 600);
      const enKucuk = adaylar.filter((el) => !adaylar.some((o) => o !== el && el.contains(o)));
      const ust = enKucuk.map((el) => { let x = el; for (let i = 0; i < 4 && x.parentElement && (x.parentElement.innerText || "").length < 400; i++) x = x.parentElement; return x; });
      return [...new Set(ust.map((x) => (x.innerText || "").replace(/\s+/g, " ").trim()))].slice(0, 3);
    }, aranan);
    const okuma = async (ad, etiket, aranan, sonra) => {
      const n = await git(etiket);
      if (sonra) await sonra();
      const r = n ? await satirBul(aranan) : [];
      gozlem(ad, n ? (r.length ? r.map((x) => `«${kisa(x, 500)}»`).join(" | ") : `«${aranan}» ekranda YOK`) : `menü öğesi «${etiket}» bulunamadı`);
      return r;
    };
    await okuma("O-1 Depo › Stok (hammadde)", "Stok", "U0 Deri");
    await okuma("O-1b Depo › Stok (mamul)", "Stok", "U0 Ayakkabı");
    await okuma("O-2 Depo › Ürün Stok", "Ürün Stok", "U0 Ayakkabı");
    await okuma("O-3 Depo › Depo (rezervasyon)", "Depo", "U0 Ayakkabı");
    // Sipariş listesi açılışta bir süzgeçle geliyor ("Bu filtre/aramayla eşleşen satış siparişi yok. Tümünü göster (1)") —
    // tohum siparişinin tarihi boş; ekranın kendi "Tümünü göster" düğmesiyle süzgeç kaldırılıp okunur.
    await okuma("O-4 Siparişler › Sipariş (Tümünü göster)", "Sipariş", "SS-U0", async () => {
      await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümünü göster/.test((x.innerText || "").trim())); if (b) b.click(); });
      await s.waitForTimeout(1500);
    });
    gozlem("O-4b sipariş satırının çevresi (SS-U0 ±300 karakter)", await s.evaluate(() => { const m = (document.querySelector("main") || document.body).innerText.replace(/\s+/g, " "); const i = m.indexOf("SS-U0"); return i < 0 ? "SS-U0 metinde yok" : m.slice(Math.max(0, i - 300), i + 300); }));
    await okuma("O-5 Üretim › Üretim Raporu", "Üretim Raporu", "U0 Ayakkabı");
    await okuma("O-6 Stok (yeni model) › Depo bakiyesi", "Stok (yeni model)", "U0 Ayakkabı", async () => {
      await s.evaluate(() => { const b = document.querySelector('[data-stk2-sekme="bakiye"]'); if (b) b.click(); }); await s.waitForTimeout(2000); });

    // ── YAZMA MEKANİZMALARI ──
    const yerel = () => s.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(bekleyen|reddedilen|inceleme|fis:dogrulanacak|kural)/.test(k)) o[k] = (localStorage.getItem(k) || "").length; } return o; });
    const sayim = () => ({ fis: psql(DB, "select count(*) from stk_fis"), rez: psql(DB, "select count(*) from stok_rezervasyonlari"), fis2: psql(DB, "select count(*) from stk2_fis") });
    const dene = async (ad, fn, arg) => {
      const i0 = istekler.length, y0 = await yerel(), d0 = sayim();
      const r = await s.evaluate(async ([f, a]) => {
        try { const v = await window.__erp[f](...a); return { ok: true, v: JSON.stringify(v == null ? null : v).slice(0, 160) }; }
        catch (x) { return { ok: false, ileti: String((x && x.message) || x), kod: x && (x.kod || x.code) || null, kalici: !!(x && x.kaliciRet), ag: !!(x && (x.agHatasi || x.agGecidi)) }; }
      }, [fn, arg]);
      await s.waitForTimeout(2500);
      const y1 = await yerel(), d1 = sayim();
      const yerelFark = Object.keys({ ...y0, ...y1 }).filter((k) => y0[k] !== y1[k]).map((k) => `${k}:${y0[k] || 0}→${y1[k] || 0}`);
      gozlem(ad, `${r.ok ? (/"ok":false/.test(r.v || "") ? "DÖNDÜ ama ok:false (atmadan ret) " : "KABUL ") + r.v : `RET${r.kod ? " " + r.kod : ""}${r.kalici ? " (kalıcı ret)" : ""}${r.ag ? " (ağ)" : ""}: ${kisa(r.ileti, 200)}`}`
        + ` · istek ${istekler.slice(i0).join(",") || "yok"} · stk_fis ${d0.fis}→${d1.fis} · stok_rezervasyonlari ${d0.rez}→${d1.rez} · stk2_fis ${d0.fis2}→${d1.fis2}`
        + ` · yerel ${yerelFark.join(" ") || "değişmedi"}`);
      return r;
    };
    await dene("Y-A fisKesGonder (stok ailesi — Stok/ürün açılışı, Teslim Al, İşi Ver, sipariş teslimi, ürünlü fiş, numune, açılış)", "fisKesGonder",
      [{ istek: `u0-a-${process.pid}`, fis: { aile: "stok", tur: "MNL", onek: "MNL", kaynak: "u0", aciklama: "U0 eski stok fişi", defter: "Genel", kalemler: [] },
        stok: { satirlar: [{ urunId: "u-mamul", renk: "Siyah", beden: "40", miktar: 1, yon: "giris" }] } }]);
    await dene("Y-B v2KopruGonder (ürün listesi eşitlemesinden eski stok hareketi)", "v2KopruGonder",
      [[{ tur: "stok", yuk: { satirlar: [{ id: `u0-h-${process.pid}`, urunId: "u-mamul", renk: "Siyah", beden: "40", miktar: 1, islemTipi: "Giriş" }] } }]]);
    await dene("Y-C tabloYaz stok_rezervasyonlari (planlama eski dalı, teslim / iş verme rezervasyonu, ad değiştirme, üretim silme)", "tabloYaz",
      ["stokrez:data", "stok_rezervasyonlari", [{ id: `u0-rez-${process.pid}`, siparisId: "ss-u0", urunId: "u-mamul", renk: "Siyah", beden: "40", miktar: 5, tuketilen: 0 }]]);
    ok("E-9 sayfa hatası yok", !e.hatalar.length, e.hatalar.join(" | "));
  } catch (x) { ok("beklenmeyen hata", false, kisa(x && x.stack, 400)); } finally {
    await e.tarayici.close().catch(() => {});
    if (e.k && e.k.kapat) await e.k.kapat().catch(() => {});
    await c.end().catch(() => {});
  }
  yaz(`SONUÇ: ${gecen} ✓ / ${kalan} ✗ (GÖZLEM satırları ölçüm kaydıdır, geçti / kaldı değildir)`);
  fs.writeFileSync(CIKTI, satirlar.join("\n").split(KOK).join("<kök>") + "\n");
  process.exit(kalan ? 1 : 0);
})();
