#!/usr/bin/env node
// K24 — B-1c EKRAN ÖLÇÜMÜ (1.744.951; YALNIZ YEREL — canlıya bağlanmaz). Kullanıcı (17 Aralık):
//   "Önce yeni satın alma isteğinin belirsiz sonucunu mevcut kalıcı, kullanıcı/firma sahipli kayıt mekanizmasına bağla. Sayfa yenilendiğinde
//    kimlik ve gövde korunsun; kendiliğinden gönderilmesin. Aynı istekle doğrulama/yeniden denemede tek alış oluştuğunu ve başka kullanıcının
//    gönderemediğini ölç. … Bozuk, eksi veya sonsuz fiyatı sessizce NULL sayma; anlamlı veri hatası ver. … Ürün kartının hâlâ boş alış
//    fiyatını sıfıra çevirmesini … dar biçimde düzelt ve hedefli ölç."
// TABAN: taze kur.sh + gerçek PG köprüsü (K21 düzeneği). Kullanıcılar: yon (Yönetici), iki (Kullanıcı; tam modül yetkisi + alış/satış görme).
// ADIMLAR
//   R1 SS-R istek kaybı (hiç yazılmadı) → kayıt yerel depoda yon'un kovasında; YENİLE → kendiliğinden gönderim YOK, şerit aynı istekle;
//      kayıt varken başka siparişte satın alma planlaması ENGELLİ; "Aynı isteği gönder" → aynı istek kimliği → 2 alış (tek takım), kayıt silinir.
//   R2 SS-W bütün yanıtlar kayıp (ilk deneme YAZILDI) → YENİLE → gönderim yok; "Aynı isteği gönder" → zatenVar, alış sayısı değişmez.
//   O  SS-O bütün yanıtlar kayıp (yazıldı) → ÇIKIŞ → iki girer: yalnız "başka kullanıcıya ait 1" (içerik / düğme yok), yon'un kaydı silinmez,
//      gönderim yok; iki'nin oturumuyla yon'un yükü sunucuya → M2426, satır değişmez. iki çıkar, yon girer → kendi şeridi aynı istekle →
//      gönder → zatenVar, tek alış.
//   B  SS-B ürün alış fiyatı -3 (bozuk) → "Veri hatası" iletisi ürün ve değerle; istek GİTMEZ; hiçbir şey yazılmaz; seçim korunur.
//   U  Ürün kartı (düzenleme formu): eksik alış fiyatlı kart "fiyat eksik" gösterir; yalnız ad değişince alış NULL kalır (0'a dönmez);
//      0 → 0; boş → NULL; -5 → hata, kayıt yok; 12.5 → 12.5.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k24-satinalma-belirsiz-kalici.js   (K24_TUT=1 tabanı bırakır)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execSync, execFileSync } = require("child_process");
const { Client } = require("pg");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");

const KOK = path.resolve(__dirname, "..", "..");
const KUR = path.join(KOK, "stok-v2", "temiz-kurulum", "kur.sh");
const DB = `k24_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const tam = Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }]));
const K = {
  yon: { id: "k24-y", ad: "K24 Yönetici", kullaniciAdi: "k24yon", eposta: "k24yon@atolye.local", rol: "Yönetici", yetkiler: tam, bulutHesabi: true },
  iki: { id: "k24-i", ad: "K24 İkinci", kullaniciAdi: "k24iki", eposta: "k24iki@atolye.local", rol: "Kullanıcı",
    yetkiler: { ...tam, fiyat: { alisGor: true, satisGor: true } }, bulutHesabi: true },
};

let gecen = 0, kalan = 0;
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  yaz(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gozlem = (ad, g) => yaz(`  · [${ad}] ${JSON.stringify(g)}`);

// Köprünün sub kuralıyla aynı (gercek-pg-kopru `epostaUuid`): doğrudan SQL oturumu tarayıcıdakiyle aynı auth.uid() taşır.
const sub = (e) => { const h = crypto.createHash("md5").update(String(e)).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
let c;
async function oturum(eposta, q, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(q, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const URUNLER = [
  { id: "u-poz", ad: "K24 Fiyatlı", alis: 25.5 }, { id: "u-yok", ad: "K24 Fiyatsız", alis: null },
  { id: "u-boz", ad: "K24 Bozuk", alis: -3 }, { id: "u-kart", ad: "K24 Kart", alis: null },
];
async function hazirla() {
  execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: K.yon.eposta }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const hz = [];
  const adim = async (ad, q, p) => { const y = await oturum(K.yon.eposta, q, p); hz.push(`${ad}:${y.ok ? "ok" : `ret ${y.kod} ${String(y.ileti).slice(0, 140)}`}`); return y; };
  await adim("renk/beden", "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: ["40", "41"].map((b) => ({ id: `b-${b}`, ad: b, tip: "Beden" })) })]);
  const DM = (await adim("depo", "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim", "select stk2_birim_ekle('Çift', 'çf') id")).d;
  const V = {};
  for (const u of URUNLER) {
    // u-boz: eksi alış fiyatı (bozuk veri) — sunucu sütunu (numeric) kabul eder; uygulamanın planlamada bunu nasıl ele aldığı ölçülür.
    await adim(`ürün ${u.id}`, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
      values ($1, $2, 'Mamul', 'Çift', 'Beden', $3, 'TRY', 100, 'TRY', 20)`, [u.id, u.ad, u.alis]);
    await adim(`varyant ${u.id}`, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: ["40", "41"].map((b) => ({ urunId: u.id, renkId: "r-siyah", renk: "Siyah", olcuId: `b-${b}`, olcu: b })) })]);
    for (const r of (await c.query("select v.id, o.ad o from stk_varyant v join stk_olcu o on o.id = v.olcu_id where v.urun_id = $1 and v.aktif", [u.id])).rows) V[`${u.id}|${r.o}`] = r.id;
    await adim(`stok ayarı ${u.id}`, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [u.id, BCF, DM]);
  }
  await adim("cariler", `insert into cariler (id, unvan, tip, ek) values ('c-ted', 'K24 Tedarikçi', 'Tedarikçi', '{}'::jsonb), ('c-mus', 'K24 Müşteri', 'Müşteri', '{}'::jsonb)`);
  const SIP = { "ss-r": "SS-R", "ss-w": "SS-W", "ss-o": "SS-O", "ss-b": "SS-B", "ss-x": "SS-X" };
  await adim("siparişler", `insert into siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ${Object.entries(SIP).map(([id, no]) => `('${id}', '${no}', 'Satış', 'c-mus', 'Bekliyor', '2026-12-17')`).join(", ")}`);
  const kal = (id, sid, u, beden, miktar, sira) => ({ id, siparis_id: sid, urun_id: u, urun_ad: URUNLER.find((x) => x.id === u).ad, renk: "Siyah", beden, miktar, birim: "Çift",
    fiyat: 100, para_birimi: "TRY", sira, ek: { stk2: { varyant_id: V[`${u}|${beden}`], birim_id: BCF } } });
  await adim("kalemler", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("r-poz", "ss-r", "u-poz", "40", 6, 0), kal("r-yok", "ss-r", "u-yok", "41", 3, 1), kal("w-poz", "ss-w", "u-poz", "41", 4, 0),
    kal("o-yok", "ss-o", "u-yok", "40", 2, 0), kal("b-boz", "ss-b", "u-boz", "40", 2, 0), kal("x-poz", "ss-x", "u-poz", "40", 1, 0)] } })]);
  return { hz };
}
const alislari = (sid) => sql(`select coalesce(string_agg(x, ' ; ' order by x), '') from (select 'ALS-n|' || string_agg(k.urun_id || ':' || k.beden || '×' || (k.miktar::float8)::text
  || '@' || coalesce(k.fiyat::text, 'null'), ',' order by k.urun_id, k.beden) x from siparisler s join siparis_kalemleri k on k.siparis_id = s.id
  where s.tip = 'Alış' and s.ek ->> 'rezervasyonSiparisId' = ${tirnak(sid)} group by s.id) q`);
const alisSayisi = (sid) => sql(`select count(*) from siparisler where tip = 'Alış' ${sid ? `and ek ->> 'rezervasyonSiparisId' = ${tirnak(sid)}` : ""}`);
const baglar = (sid) => sql(`select string_agg(id || ':' || (miktar::float8)::text || '|' || coalesce(planlama->>'tip', '-'), ',' order by sira, id) from siparis_kalemleri where siparis_id = ${tirnak(sid)}`);
const kartAlis = () => sql("select ad || '|' || coalesce(alis_fiyati::text, 'NULL') from urunler where id = 'u-kart'");

(async () => {
  yaz(`# K24 — B-1c ekran ölçümü (belirsiz satın alma isteği kalıcı + sahipli, bozuk alış fiyatı, ürün kartı eksik alış fiyatı); uygulama ${SURUM}; taban taze kur.sh`);
  const { hz } = await hazirla();
  k_("H hazırlık (uygulama yolları, Yönetici oturumu)", hz.filter((x) => !x.endsWith(":ok")), []);
  k_("H ürün alış fiyatları: boz=-3, kart=NULL, poz=25.5, yok=NULL", sql("select string_agg(id || '=' || coalesce(alis_fiyati::text, 'null'), ',' order by id) from urunler where id like 'u-%'"),
    "u-boz=-3,u-kart=null,u-poz=25.5,u-yok=null");

  const k = kopruKur({ veritabani: DB });
  const ag = { hata: [], olay: [], cagri: [] };
  let kayip = null;
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false,
    adres: O.TEST_KOK ? O.TEST_KOK + "test.html" : "https://atolye-test.invalid/test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await k.bagla(s);
      await s.route(/\/rest\/v1\/rpc\/satinalma_planla/, async (r) => {
        let istek = "?"; try { istek = JSON.parse(r.request().postData() || "{}").p.istek; } catch (e) { try { istek = JSON.parse(r.request().postData() || "{}").istek; } catch (_) { /* */ } }
        ag.cagri.push(istek);
        if (!kayip || kayip.sayi <= 0) return r.fallback();
        kayip.sayi -= 1;
        if (kayip.tur === "yanit" && !kayip.yurutuldu) {
          kayip.yurutuldu = true;
          const y = await k.__yanitla(r.request());
          ag.olay.push(`yanıt kaybı: sunucu ${y && y.status} döndü, tarayıcıya ulaşmadı`);
        } else ag.olay.push("istek sunucuya ulaşmadan düştü");
        return r.abort("failed");
      });
      s.on("response", (y) => { if (y.status() >= 400 && /\/rest\/v1\//.test(y.url()) && y.request().method() !== "GET") y.text().then((t) => {
        ag.hata.push(`${y.status()} ${y.request().method()} ${y.request().url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} ${t.slice(0, 120)}`); }).catch(() => {}); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return true; await sayfa.waitForTimeout(150); } return false; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const gir = async (kim) => {
    await basla();
    for (let i = 0; i < 4 && !(await menuVar()); i++) {
      if (await bekle(async () => (await sifreGorunur()) || (await menuVar()), 15000) && await sifreGorunur()) {
        await sayfa.locator('input:not([type="password"]):visible').first().fill(K[kim].kullaniciAdi);
        await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
        await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
      }
      if (!(await bekle(menuVar, 15000))) await basla();
    }
    await sayfa.waitForTimeout(3000);
    return menuVar();
  };
  // Açık tam ekran sipariş pencerelerini kapatır (üstte kalıp sonraki tıklamaları yutuyordu — ilk koşu).
  const pencereleriKapat = async () => {
    for (let i = 0; i < 6; i++) {
      const v = await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-siparis-karti] button")].find((x) => x.textContent.trim() === "Kapat" && x.getBoundingClientRect().width > 0);
        if (b) b.click(); return !!b; });
      if (!v) break; await sayfa.waitForTimeout(400);
    }
  };
  const listeAc = async (modul = "Sipariş") => {
    await sayfa.keyboard.press("Escape").catch(() => {}); await sayfa.waitForTimeout(300);
    await pencereleriKapat();
    await O.modulAc(sayfa, modul); await sayfa.waitForTimeout(900);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
  };
  const kartAc = async (no) => {
    await listeAc();
    // Satırın KENDİ tam ekran düğmesi (ilk koşuda "ilk görünür tam ekran düğmesi" önceki açık siparişin kartını açıyordu).
    await sayfa.locator(`[data-siparis-satir="${no}"] button[title^="Tam ekran aç"]`).first().click({ timeout: 5000 }).catch(() => {});
    await sayfa.waitForTimeout(900);
  };
  const planlamaAc = async (sid) => { await sayfa.locator(`[data-siparis-karti="${sid}"] [data-kart-bolum="planlama"]`).first().click({ timeout: 5000 }); await sayfa.waitForTimeout(700); };
  // İletiler: data-toast (en yenisi sonda). Her adımdan önce sayılır, yalnız yeni gelenler alınır.
  const toastlar = () => sayfa.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  const toastIz = { once: [] };
  const toastBasla = async () => { toastIz.once = await toastlar(); };
  const yeniToast = async (bekleMs = 6000) => { const t0 = Date.now(); let y = [];
    while (Date.now() - t0 < bekleMs) { const s = await toastlar(); y = s.filter((x) => !toastIz.once.includes(x)); if (y.length) break; await sayfa.waitForTimeout(150); }
    return y.join(" ‖ "); };
  const bekleSql = async (f, kosul, n = 24) => { let v = f(); for (let i = 0; i < n && !kosul(v); i++) { await sayfa.waitForTimeout(500); v = f(); } return v; };
  // Toplu: kartın planlama bölümünde "Tümünü seç" (yoksa satır kutuları) + tedarikçi + ayrı ayrı + "Alış siparişine gönder".
  const topluSec = async (sid) => sayfa.evaluate((sid) => {
    const kart = document.querySelector(`[data-siparis-karti="${sid}"]`);
    const t = kart.querySelector("[data-planlama-tumunu-sec] input[type=checkbox]");
    if (t) { if (!t.checked) t.click(); } else kart.querySelectorAll("[data-planlama-satir-sec]").forEach((x) => { if (!x.checked) x.click(); });
    return kart.querySelectorAll("[data-planlama-satir-sec]").length;
  }, sid);
  const topluCubuk = (sid) => sayfa.evaluate((sid) => { const x = document.querySelector(`[data-siparis-karti="${sid}"] [data-planlama-toplu-cubuk]`); return x ? Number(x.getAttribute("data-planlama-toplu-cubuk")) : 0; }, sid);
  const topluHazir = async (sid) => {
    await sayfa.locator(`[data-siparis-karti="${sid}"] [data-planlama-toplu-tedarikci]`).first().selectOption("c-ted");
    const tek = sayfa.locator(`[data-siparis-karti="${sid}"] [data-planlama-tek-alis]`).first();
    if (await tek.isChecked()) await tek.uncheck();
    await sayfa.waitForTimeout(200);
  };
  const topluGonder = async (sid) => { await toastBasla(); await sayfa.locator(`[data-siparis-karti="${sid}"] [data-planlama-toplu-alis]`).first().click(); return yeniToast(); };

  // Yerel depodaki satın alma belirsiz kayıtları: anahtar (firma kısmı maskeli) → istek kimliği.
  const kayitlar = () => sayfa.evaluate(() => Object.keys(localStorage).filter((a) => a.startsWith("stk2:satinalma-plan-belirsiz")).sort()
    .map((a) => { let x = null; try { x = JSON.parse(localStorage.getItem(a)); } catch (e) { /* */ } return { a: a.replace(/@[^/]*\//, "@<firma>/"), istek: x && x.yuk && x.yuk.istek, yuk: x && x.yuk }; }));
  const serit = () => sayfa.evaluate(() => { const s = document.querySelector("[data-satinalma-belirsiz]"); if (!s || !s.getBoundingClientRect().width) return null;
    const ken = s.querySelector("[data-satinalma-belirsiz-kendi]"), dg = s.querySelector("[data-satinalma-belirsiz-diger]");
    return { kendi: ken ? ken.getAttribute("data-istek") : null, dugme: !!s.querySelector("[data-satinalma-belirsiz-gonder]"), diger: dg ? Number(dg.getAttribute("data-satinalma-belirsiz-diger")) : 0,
      metin: s.innerText.replace(/\s+/g, " ").slice(0, 300) }; });
  const yenile = async (kim) => { await sayfa.reload().catch(() => {}); await sayfa.waitForTimeout(1200); return gir(kim); };
  const gonderimYokMu = async (ms = 6000) => { const n = ag.cagri.length; await sayfa.waitForTimeout(ms); return ag.cagri.length - n; };
  const seritGonder = async () => { await toastBasla(); await sayfa.locator("[data-satinalma-belirsiz-gonder]").first().click(); return yeniToast(9000); };
  const cikisGiris = async (kim) => {
    await sayfa.evaluate(() => { const b = document.querySelector('[title="Çıkış Yap"]'); if (b) b.click(); });
    await sayfa.waitForTimeout(2500);
    return gir(kim);
  };
  const sipPlanla = async (no, sid) => { await kartAc(no); await planlamaAc(sid); await topluSec(sid); await topluHazir(sid); return topluGonder(sid); };

  try {
    k_("yon açıldı", await gir("yon"), true);

    // ── R1 ──
    yaz("\n■ R1 · SS-R istek kaybı (hiç yazılmadı) → yenile → kendiliğinden gönderim yok → başka planlama engelli → 'Aynı isteği gönder'");
    kayip = { tur: "istek", sayi: 4 }; ag.olay.length = 0; ag.cagri.length = 0;
    const tR = await sipPlanla("SS-R", "ss-r");
    gozlem("R1 ileti", tR); gozlem("R1 ağ olayları", ag.olay);
    kayip = null;
    const istekR = ag.cagri[0];
    k_("R1 bütün denemeler AYNI istek kimliğiyle", [ag.cagri.length >= 1, new Set(ag.cagri).size], [true, 1]);
    k_("R1 ileti: BİLİNMİYOR + saklandı + kendiliğinden gönderilmez", [/BİLİNMİYOR/.test(tR), /bu cihazda sizin adınıza saklandı/.test(tR), /kendiliğinden gönderilmez/.test(tR)], [true, true, true]);
    const kR = await kayitlar();
    k_("R1 kayıt yerel depoda yon'un kovasında (firma/kullanıcı anahtarı), istek aynı", kR.map((x) => [x.a, x.istek === istekR]),
      [["stk2:satinalma-plan-belirsiz@<firma>/k24yon@atolye.local", true]]);
    k_("R1 sunucu: alış yok", alisSayisi("ss-r"), "0");
    const sR = await serit();
    k_("R1 şerit (planlama bölümü): kendi kaydı, aynı istek, düğme var", sR && [sR.kendi === istekR, sR.dugme], [true, true]);
    k_("R1 YENİLE + giriş", await yenile("yon"), true);
    k_("R1 yenilemeden sonra 6 sn: satinalma_planla çağrısı YOK (kendiliğinden gönderilmez)", await gonderimYokMu(), 0);
    k_("R1 yenilemeden sonra kayıt duruyor (kimlik + gövde aynı)", (await kayitlar()).map((x) => [x.istek === istekR, x.yuk && x.yuk.siparisId, x.yuk && x.yuk.kalemler.length]), [[true, "ss-r", 2]]);
    await listeAc();
    const sR2 = await serit();
    gozlem("R1 sipariş listesindeki şerit", sR2 && sR2.metin);
    k_("R1 sipariş listesinde şerit: aynı istek + düğme", sR2 && [sR2.kendi === istekR, sR2.dugme], [true, true]);
    const nX = ag.cagri.length;
    const tX = await sipPlanla("SS-X", "ss-x");
    gozlem("R1 engel iletisi (SS-X)", tX);
    k_("R1 kayıt varken başka sipariş planlanamaz: ileti + istek gitmedi + SS-X'te alış yok",
      [/Sonucu belirsiz bir satın alma isteği var \(SS-R/.test(tX), /Yeni planlama yapılmadı/.test(tX), ag.cagri.length - nX, alisSayisi("ss-x")], [true, true, 0, "0"]);
    await listeAc();
    const nR = ag.cagri.length;
    const tRg = await seritGonder();
    gozlem("R1 'Aynı isteği gönder' iletisi", tRg);
    const aR = await bekleSql(() => alisSayisi("ss-r"), (v) => v === "2");
    k_("R1 gönder: TEK çağrı, AYNI istek kimliği", [ag.cagri.length - nR, ag.cagri[nR] === istekR], [1, true]);
    k_("R1 gönder: 2 alış (tek takım), fiyatlar 25.5 / NULL, satış bağlı", [aR, alislari("ss-r"), baglar("ss-r")],
      ["2", "ALS-n|u-poz:40×6@25.5 ; ALS-n|u-yok:41×3@null", "r-poz:6|Satınalma,r-yok:3|Satınalma"]);
    await sayfa.waitForTimeout(800);
    k_("R1 gönderimden sonra kayıt silindi, şerit kalktı", [(await kayitlar()).length, await serit()], [0, null]);

    // ── R2 ──
    yaz("\n■ R2 · SS-W bütün yanıtlar kayıp (ilk deneme yazıldı) → yenile → gönderim yok → 'Aynı isteği gönder' → zatenVar");
    kayip = { tur: "yanit", sayi: 4 }; ag.olay.length = 0; ag.cagri.length = 0;
    const tW = await sipPlanla("SS-W", "ss-w");
    gozlem("R2 ileti", tW); gozlem("R2 ağ olayları", ag.olay);
    kayip = null;
    const istekW = ag.cagri[0];
    k_("R2 ileti BİLİNMİYOR; sunucuda alış YAZILMIŞ (1)", [/BİLİNMİYOR/.test(tW), alisSayisi("ss-w")], [true, "1"]);
    k_("R2 YENİLE + giriş", await yenile("yon"), true);
    k_("R2 yenilemeden sonra 6 sn: çağrı YOK", await gonderimYokMu(), 0);
    await listeAc();
    const sW = await serit();
    k_("R2 şerit: aynı istek", sW && sW.kendi === istekW, true);
    const toplamW = alisSayisi();
    const nW = ag.cagri.length;
    const tWg = await seritGonder();
    gozlem("R2 gönder iletisi", tWg);
    await sayfa.waitForTimeout(1200);
    k_("R2 gönder: tek çağrı, aynı istek; 'önceki gönderim sunucuda yazılmıştı'", [ag.cagri.length - nW, ag.cagri[nW] === istekW, /önceki gönderim sunucuda yazılmıştı/.test(tWg)], [1, true, true]);
    k_("R2 çift alış YOK (SS-W 1, toplam değişmedi), satış bağlı", [alisSayisi("ss-w"), alisSayisi(), baglar("ss-w")], ["1", toplamW, "w-poz:4|Satınalma"]);
    k_("R2 kayıt silindi", (await kayitlar()).length, 0);

    // ── O ──
    yaz("\n■ O · SS-O yon'un belirsiz kaydı (yazıldı) → çıkış → iki: içerik / düğme yok, gönderim yok, sunucuda yon'un isteği M2426 → yon döner → gönder");
    kayip = { tur: "yanit", sayi: 4 }; ag.cagri.length = 0;
    const tO = await sipPlanla("SS-O", "ss-o");
    kayip = null;
    const istekO = ag.cagri[0];
    k_("O ileti BİLİNMİYOR; sunucuda alış 1", [/BİLİNMİYOR/.test(tO), alisSayisi("ss-o")], [true, "1"]);
    const yukO = ((await kayitlar())[0] || {}).yuk;
    k_("O iki girer (aynı cihaz, yon çıkış yaptı)", await cikisGiris("iki"), true);
    k_("O iki'nin oturumunda 6 sn: çağrı YOK", await gonderimYokMu(), 0);
    await listeAc();
    const sO = await serit();
    gozlem("O iki'nin şeridi", sO && sO.metin);
    k_("O iki: kendi kaydı YOK, düğme YOK, yalnız 'başka kullanıcıya ait 1'; içerik (sipariş / kalem) gösterilmez",
      sO && [sO.kendi, sO.dugme, sO.diger, /SS-O|Siyah/.test(sO.metin)], [null, false, 1, false]);
    k_("O yon'un kaydı silinmedi (iki'nin oturumunda depoda duruyor)", (await kayitlar()).map((x) => [x.a, x.istek === istekO]),
      [["stk2:satinalma-plan-belirsiz@<firma>/k24yon@atolye.local", true]]);
    const oncO = alisSayisi();
    const rO = await oturum(K.iki.eposta, "select public.satinalma_planla($1::jsonb) r", [JSON.stringify(yukO)]);
    k_("O sunucu: iki'nin oturumuyla yon'un AYNI istek + gövdesi → M2426, alış sayısı değişmedi", [rO.ok ? "ok" : rO.kod, alisSayisi()], ["M2426", oncO]);
    k_("O yon döner", await cikisGiris("yon"), true);
    await listeAc();
    const sO2 = await serit();
    k_("O yon: kendi şeridi aynı istekle geri", sO2 && [sO2.kendi === istekO, sO2.dugme], [true, true]);
    const tOg = await seritGonder();
    gozlem("O yon gönder iletisi", tOg);
    await sayfa.waitForTimeout(1200);
    k_("O yon gönder: zatenVar, SS-O'da TEK alış, toplam değişmedi, kayıt silindi",
      [/önceki gönderim sunucuda yazılmıştı/.test(tOg), alisSayisi("ss-o"), alisSayisi(), (await kayitlar()).length], [true, "1", oncO, 0]);

    // ── B ──
    yaz("\n■ B · SS-B: ürün alış fiyatı -3 (bozuk) → veri hatası, istek gitmez");
    const nB = ag.cagri.length;
    const tB = await sipPlanla("SS-B", "ss-b");
    gozlem("B ileti", tB);
    k_("B ileti: 'Veri hatası', ürün adı ve değer, planlama yapılmadı", [/Veri hatası: "K24 Bozuk"/.test(tB), /\("-3"\)/.test(tB), /Planlama yapılmadı/.test(tB)], [true, true, true]);
    k_("B istek GİTMEDİ, sunucu değişmedi, kayıt açılmadı", [ag.cagri.length - nB, alisSayisi("ss-b"), baglar("ss-b"), (await kayitlar()).length], [0, "0", "b-boz:2|-", 0]);
    k_("B seçim korundu", await topluCubuk("ss-b"), 1);

    // ── U ──
    yaz("\n■ U · Ürün kartı düzenleme: eksik alış fiyatı NULL kalır; 0 → 0; boş → NULL; -5 → hata; 12.5 → 12.5");
    await sayfa.keyboard.press("Escape").catch(() => {}); await pencereleriKapat();
    await O.modulAc(sayfa, "Ürün Stok"); await sayfa.waitForTimeout(1200);
    const kart = () => sayfa.locator('[data-urun-kart-serit^="K24 Kart"]').first();
    // Ürün Stok listesi satırları (155 hücre) kart başlığını içermez; kart, ad satırına dokununca açılır ve o zaman
    // data-urun-kart-serit çizilir. Ad metni ilk sıradaki görünür yaprak öğeden tıklanır (ad "K24 Kart B" olsa da başlar).
    const listeAdTikla = () => sayfa.evaluate(() => { const y = [...document.querySelectorAll("div,span")].find((x) => x.children.length === 0 && /^K24 Kart( B)?$/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0 && !x.closest("[data-urun-kart-serit]")); if (y) y.click(); return !!y; });
    const kartAcik = async () => { const v = await kart().getAttribute("data-urun-ust-serit", { timeout: 1500 }).catch(() => null); if (v !== "1") { await listeAdTikla(); await sayfa.waitForTimeout(900); } };
    await kartAcik();
    if (process.env.K24_DUMP) gozlem("U döküm", await sayfa.evaluate(() => ({ seritler: [...document.querySelectorAll("[data-urun-kart-serit]")].map((x) => x.getAttribute("data-urun-kart-serit")).slice(0, 20), metin: document.body.innerText.slice(0, 1500) })));
    k_("U kart bulundu", await kart().count() > 0, true);
    const alisGoster = () => sayfa.evaluate(() => { const x = [...document.querySelectorAll("[data-urun-alis-goster]")].find((y) => y.getBoundingClientRect().width > 0); return x ? x.innerText.trim() : null; });
    k_("U kartta alış 'fiyat eksik' (0,00 değil)", await alisGoster(), "fiyat eksik");
    const duzenle = async () => { await sayfa.locator('[data-urun-kart-serit^="K24 Kart"] [data-kart-eylem="duzenle"]').first().click().catch(async () => {
      await sayfa.evaluate(() => { const s = document.querySelector('[data-urun-kart-serit^="K24 Kart"]'); const b = s && s.querySelector('[data-kart-eylem="duzenle"]'); if (b) b.click(); }); });
      await sayfa.waitForTimeout(700); };
    const alisKutu = () => sayfa.locator("[data-urun-alis-girdi]:visible").first();
    const kaydet = async () => { await toastBasla(); await sayfa.locator('[data-kart-eylem="kaydet"]:visible').first().click(); const t = await yeniToast(4000); await sayfa.waitForTimeout(2500); return t; };
    await duzenle();
    k_("U1 düzenleme formunda alış kutusu BOŞ başlar (önce '0')", await alisKutu().inputValue().catch(() => "YOK"), "");
    const adDegis = await sayfa.evaluate(() => { const i = [...document.querySelectorAll("input")].find((x) => x.value === "K24 Kart" && x.getBoundingClientRect().width > 0); if (!i) return false; i.setAttribute("data-k24-ad", "1"); return true; });
    if (adDegis) await sayfa.locator('[data-k24-ad="1"]').fill("K24 Kart B");
    k_("U1 ad kutusu bulundu", adDegis, true);
    await kaydet();
    k_("U1 yalnız ad değişti: alış fiyatı NULL kaldı (0'a dönmedi)", await bekleSql(kartAlis, (v) => v.startsWith("K24 Kart B")), "K24 Kart B|NULL");
    await kartAcik(); await duzenle(); await alisKutu().fill("0");
    await kaydet();
    k_("U2 açık 0 → 0", await bekleSql(kartAlis, (v) => v.endsWith("|0")), "K24 Kart B|0");
    await kartAcik(); await duzenle();
    k_("U2 0'lık kartın kutusu '0' gösterir", await alisKutu().inputValue().catch(() => "YOK"), "0");
    await alisKutu().fill("");
    await kaydet();
    k_("U3 boşaltıldı → NULL (0 değil)", await bekleSql(kartAlis, (v) => v.endsWith("|NULL")), "K24 Kart B|NULL");
    await kartAcik(); await duzenle(); await alisKutu().fill("-5");
    const tU4 = await kaydet();
    gozlem("U4 ileti", tU4);
    k_("U4 -5 → 'Alış fiyatı geçersiz' iletisi, kayıt yok (NULL kaldı)", [/Alış fiyatı geçersiz/.test(tU4), /Kayıt yapılmadı/.test(tU4), kartAlis()], [true, true, "K24 Kart B|NULL"]);
    await alisKutu().fill("12.5");
    await kaydet();
    k_("U5 12.5 → 12.5", await bekleSql(kartAlis, (v) => v.endsWith("|12.5")), "K24 Kart B|12.5");

    gozlem("ağ yazma hataları (4xx/5xx)", ag.hata);
    k_("sayfa hatası yok", hatalar, []);
  } catch (e) { k_("beklenmeyen hata", String(e && e.message || e).split("\n")[0].slice(0, 200), null); } finally {
    await tarayici.close().catch(() => {});
    if (k.kapat) await k.kapat().catch(() => {});
    await c.end().catch(() => {});
    if (!process.env.K24_TUT) execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`);   // yalnız bu sınamanın kendi kopyası
  }
  yaz(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  fs.writeFileSync(path.join(__dirname, "k24-satinalma-belirsiz-kalici-sonuc.txt"), satirlar.join("\n").split(KOK).join("<kök>").replace(/k24_[0-9]+/g, "k24_<pid>") + "\n");
  process.exit(kalan ? 2 : 0);
})();
