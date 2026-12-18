#!/usr/bin/env node
// 7a EKRAN SINAMASI (17 Aralık; plan wplan 247, paket M11) — ücret / maaş gizliliği ekranda, TEMİZ KURULUM (kur.sh, M11 dahil) + gerçek-pg-köprü
// + Chromium. Yalnız yerel; kendi tabanını (tk_7ae) siler ve kurar. Fikstür (kullanıcılar, personel carileri, bölüm + maaş, ara proses ücreti,
// reçete şablonu işçiliği, ürün kartı proses ücreti) Yönetici oturumuyla, uygulamanın yazma yoluyla (7a.js ile aynı).
// Ölçülen (pilot kullanıcıları yalnız Yönetici değil — depo / sevk kullanıcıları maaş ve işçilik ücretini GÖRMEMELİ, DEĞİŞTİREMEMELİ):
//   D  Depo / Sevk oturumu: cihaz kopyasında (IndexedDB) maaş / ücret / işçilik YOK; ürün kartında ücret "gizli" (0 değil); maaş şeridi çıkmaz.
//   T  Mali olmayan Tanımlar kullanıcısı: Bölümler'de maaş "gizli" (tanımsız olan ayrı: "tanımsız"), ara proses ücreti "gizli", giriş kutusu yok;
//      mali olmayan düzenleme (bölüme proses bağlama) gizli değeri SİLMEZ (sunucuda ayrı tablo aynı).
//   G  Ücret gören (tanımlamasız): değerler salt okunur görünür. U  Ücret tanımlayan: ekrandan maaş değişir, sunucuda ayrı tabloya yazılır.
//   M  Maaş tahakkuku (cari kaydetme, ücret görmeyen Muhasebe): şeritte tutar "gizli", maaşı tanımsız personel adıyla "yazılmaz"; Onayla →
//      sunucu tutarı koyar (istemci tutar göndermez); ilk yanıt KAYBOLUR (sunucu yazdı) → yeniden gönderim ikinci fiş yazmaz.
//   D-1e/f/g (956) Depo kart başlığı fiyatı "gizli" (DB 100 aynı), maliyet onayı tutarı yok, maliyet yazdırmada işçilik / tam maliyet / kâr / toplam
//      "gizli" (0 değil). S (956) AYNI SEKMEDE ücret tanımlayan → Depo → Sevk → ücret tanımlayan: ekran, uygulama deposu, günlük yedek, canlı
//      bekleyen demet ücretsiz; öteki kullanıcının bekleyen yazması gönderilmez, silinmez, sahibine park; sahibi dönünce gönderilir.
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/7a-ekran.js
//   (TK_7AE_SABLON=<taban>: kur.sh yerine hazır taze kurulum kopyası — geliştirme koşusu; çıktıda yazılır)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, girisYap, O } = require("../ekran/ortak-ekran.js");
const { depoOku } = require("../ortak.js");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = process.env.TK_7AE_DB || "tk_7ae";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/7a-ekran.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ep = (ad) => `${ad.toLowerCase()}@atolye.local`;
const KUL = { yon: "tk-yonetici@atolye.local", depo: ep("Depo"), sevk: ep("Sevk"), tanim: ep("Tanim"), ugor: ep("UcretGor"), ucret: ep("UcretTanim"), muh: ep("Muhasebe") };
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
const bekle = (s, ms) => s.waitForTimeout(ms);
const gizliTablo = async () => Object.fromEntries((await c.query("select yol || ':' || oge || ':' || alt k, deger #>> '{}' d from tnm_ucret_gizli")).rows.map((r) => [r.k, r.d]));
// Cihaz kopyasında ücret / maaş / işçilik değeri var mı (anahtar adı + sayısal / nesne değer). Yalnız ad geçmesi (ör. "__gizliAlanlar" yolu) sayılmaz.
const UCRET_DEGER = /"(maas|ucret)":\s*"?[0-9]|"iscilik":\s*\{|"prosesUcretleri":\s*\{\s*"|"araProsesUcretleri":\s*\{\s*"/;
// Bütün yerel anahtarlar taranır (tanimlar:data, stok:items, günlük cihaz yedeği `yedek:<gün>`, bekleyen defter …): ücret değeri taşıyan anahtar
// `degerli` listesine girer. Ürün kartı hangi anahtardaysa (yedek dahil) onun `gizliAlanlar` işareti okunur.
async function cihazKopyasi(s) {
  const t = await depoOku(s, "tanimlar:data").catch(() => null);
  const tum = await s.evaluate(() => Object.fromEntries(Object.keys(window.__depo || {}).map((k) => [k, String(window.__depo[k])])));
  const degerli = Object.keys(tum).filter((k) => UCRET_DEGER.test(tum[k]));
  let urunGizli = null, urunAnahtar = null;
  const bul = (x) => { if (!x || typeof x !== "object") return null; if (x.id === "u-1" && x.ad === "Sınama Ayakkabı") return x;
    for (const v of Object.values(x)) { const r = bul(v); if (r) return r; } return null; };
  for (const k of Object.keys(tum)) {
    let j = null; try { j = JSON.parse(tum[k]); } catch (_) { continue; }
    const u = bul(j);
    if (u) { urunGizli = u.gizliAlanlar || []; urunAnahtar = k; break; }
  }
  return { tanimVar: !!t, anahtarlar: Object.keys(tum), degerli, tanimDeger: degerli.length > 0, urunVar: !!urunAnahtar, urunAnahtar, urunGizli: urunGizli || [],
    tanimGizli: ((t && t.__gizliAlanlar) || []).filter((y) => /\.(maas|ucret|iscilik)$/.test(y)).length };
}
// Tarayıcının BÜTÜN yerel depoları: uygulama deposu (IndexedDB benzetimi `__depo`) + localStorage. Değer taşıyan anahtarlar ve hangi kullanıcıya
// park edildikleri (049: `bekleyen:park@<firma>/<kullanıcı>` …) ayrı listelenir.
// KALICI YEREL DEPO (o4-yerel-kopya ile aynı kalıp): sınama düzeneğinin `window.storage` taklidi (ortak.js) her sayfa yüklemesinde tohumdan
// YENİDEN kurulur; gerçek cihazdaki IndexedDB ise yeniden yüklemede korunur. Çıkış / giriş sayfayı yeniden yüklediği için kullanıcı değişimi
// ölçümünde depo localStorage'a yansıtılır (tohum betiğinden SONRA kurulur → onu geçersiz kılar). Ürün davranışı değişmez.
const KALICI = () => {
  const A = "__7a_depo";
  let kutu = {}; try { kutu = JSON.parse(localStorage.getItem(A) || "{}") || {}; } catch (e) { kutu = {}; }
  const yaz = () => localStorage.setItem(A, JSON.stringify(kutu));
  window.__depo = kutu;
  window.storage = {
    async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
    async set(a, d) { kutu[a] = String(d); yaz(); return { key: a, value: String(d), shared: true }; },
    async delete(a) { delete kutu[a]; yaz(); return { key: a, deleted: true, shared: true }; },
    async list(on = "") { return { keys: Object.keys(kutu).filter((k) => k.startsWith(on)), prefix: on, shared: true }; },
  };
};
async function tumYerel(s) {
  const t = await s.evaluate(() => ({ depo: Object.fromEntries(Object.keys(window.__depo || {}).map((k) => [k, String(window.__depo[k])])),
      ls: Object.fromEntries(Object.keys(localStorage).filter((k) => k !== "__7a_depo").map((k) => [k, localStorage.getItem(k)])) }));
  const deg = (o) => Object.keys(o).filter((k) => UCRET_DEGER.test(o[k]));
  return { ...t, depoDegerli: deg(t.depo), lsDegerli: deg(t.ls) };
}
// AYNI SEKMEDE çıkış + başka kullanıcıyla giriş (a4d-ekran S grubu kalıbı: çıkış ve giriş sayfayı yeniden yükleyebilir — 049 park / geri koyma;
// sınama düzeneği uygulamayı elle bağladığı için kök boş kalırsa yeniden bağlanır; ürün davranışı değişmez).
async function cikisGiris(s, ad) {
  await s.evaluate(() => { const b = document.querySelector('[title="Çıkış Yap"]'); if (b) b.click(); });
  await bekle(s, 2500);
  for (let i = 0; i < 2; i++) {
    const bos = await s.evaluate(() => !!window.__App && !!document.getElementById("kok") && !document.getElementById("kok").childElementCount).catch(() => false);
    if (!bos) break;
    await s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); }).catch(() => {});
    await bekle(s, 2500);
  }
  for (let i = 0; i < 40; i++) {
    if ((await s.locator('input[type="password"]:visible').count()) || (await s.locator("[data-nav]").count())) break;
    await bekle(s, 500);
  }
  const formVar = (await s.locator('input[type="password"]:visible').count()) > 0;
  await girisYap(s, ad); await bekle(s, 1500);
  for (let i = 0, bos = 0; i < 30; i++) {
    const d = await s.evaluate(() => ({ menu: !!document.querySelector("[data-nav]"), yuk: document.body.innerText.includes("Yükleniyor"),
      sifre: [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null),
      bosKok: !!window.__App && !!document.getElementById("kok") && !document.getElementById("kok").childElementCount })).catch(() => ({}));
    if (d.menu && !d.yuk) break;
    if (d.sifre) { await girisYap(s, ad); continue; }
    bos = d.bosKok ? bos + 1 : 0;
    if (bos >= 2) { bos = 0; await s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); }).catch(() => {}); }
    await bekle(s, 1000);
  }
  await bekle(s, 2000);
  const oturum = await s.evaluate(() => (JSON.parse(localStorage.getItem("atolye:oturum") || "{}").email || "-"));
  return { formVar, oturum };
}
async function tanimUretim(s) {
  await s.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click(); await bekle(s, 900);
  await s.locator('[data-tanim-sekme="uretim"]').first().click(); await bekle(s, 1200);
}
const bolumDurum = (s) => s.evaluate(() => {
  const q = (sec) => [...document.querySelectorAll(sec)].map((e) => `${Object.values(e.dataset)[0] || "?"}=${e.innerText.trim()}`);
  return { gizli: q("[data-bolum-maas-gizli]"), salt: q("[data-bolum-maas-salt]"), girdi: [...document.querySelectorAll("[data-bolum-maas]")].map((e) => `${e.getAttribute("data-bolum-maas")}=${e.value}`),
    araGizli: q("[data-ara-ucret-gizli]"), araSalt: q("[data-ara-ucret-salt]"), araGirdi: [...document.querySelectorAll("[data-ara-ucret]")].map((e) => `${e.getAttribute("data-ara-ucret")}=${e.value}`) };
});
const metin = (s) => s.evaluate(() => document.body.innerText);
const serit = (s) => s.evaluate(() => { const e = document.querySelector("[data-maas-bekliyor]"); const x = document.querySelector("[data-maas-eksik]");
  return { bekliyor: e ? e.innerText.replace(/\s+/g, " ").trim() : null, eksik: x ? x.innerText.replace(/\s+/g, " ").trim() : null,
    tutarGizli: !!document.querySelector("[data-maas-tutar-gizli]") }; });
async function urunKarti(s) {
  await O.modulAc(s, "Ürün Stok"); await bekle(s, 900);
  await s.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === "Sınama Ayakkabı" && e.children.length === 0);
    let p = el; for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  });
  await bekle(s, 1200);
  const bul = () => s.evaluate(() => ({
    gizli: [...document.querySelectorAll("[data-proses-ucret-gizli],[data-ara-ozel-ucret-gizli],[data-ozet-iscilik-gizli]")].map((e) => e.getAttribute("data-proses-ucret-gizli") || e.getAttribute("data-ara-ozel-ucret-gizli") || "ozet"),
    girdi: document.querySelectorAll("[data-proses-ucret],[data-ara-ozel-ucret]").length, salt: document.querySelectorAll("[data-proses-ucret-salt],[data-ara-ozel-ucret-salt]").length }));
  // Kartın sekmeleri (Reçete / Maliyet …) sırayla açılır; ücret alanı hangi sekmedeyse orada ölçülür.
  const sonuclar = { kart: (await s.locator("text=Sınama Ayakkabı").count()) > 0, sekmeler: [] };
  const adlar = await s.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.offsetParent && /^(Reçete|Maliyet|İşçilik|Özet)/.test(b.textContent.trim())).map((b) => b.textContent.trim().slice(0, 20)));
  let top = await bul();
  for (const a of adlar) {
    await s.evaluate((ad) => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent.trim().startsWith(ad)); if (b) b.click(); }, a);
    await bekle(s, 700);
    const b = await bul(); sonuclar.sekmeler.push(a);
    top = { gizli: [...new Set([...top.gizli, ...b.gizli])], girdi: top.girdi + b.girdi, salt: top.salt + b.salt };
  }
  sonuclar.olcum = top;
  sonuclar.baslik = kisa(((await metin(s)).match(/Alış: [^\n]*/) || [""])[0], 60);
  sonuclar.sifirIscilik = /İşçilik[^\n]{0,40}\b0,00\s*₺/.test(await metin(s));
  return sonuclar;
}

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# 7a ekran sınaması (ücret / maaş gizliliği, M11) — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_7AE_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_7AE_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ════════ H: HAZIRLIK (Yönetici oturumu, uygulamanın yazma yolu) ════════
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  const tanimYetki = { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-tanim", kullaniciAdi: "Tanim", eposta: KUL.tanim, rol: "Personel", yetkiler: { tanimlar: tanimYetki } },
    { id: "u-ugor", kullaniciAdi: "UcretGor", eposta: KUL.ugor, rol: "Personel", yetkiler: { tanimlar: tanimYetki, ucret: { gor: true } } },
    { id: "u-ucret", kullaniciAdi: "UcretTanim", eposta: KUL.ucret, rol: "Personel", yetkiler: { tanimlar: tanimYetki, ucret: { gor: true, tanimla: true } } },
    { id: "u-muh", kullaniciAdi: "Muhasebe", eposta: KUL.muh, rol: "Personel", yetkiler: { cari: { goruntuleme: true, kaydetme: true, duzenleme: true }, muhasebe: { goruntuleme: true, kaydetme: true } } }])]);
  await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, kod, ek) values ('c-p1', 'Usta Bir', 'Personel', 7, '{}'::jsonb),
    ('c-p2', 'Usta İki', 'Personel', 8, '{}'::jsonb), ('c-p3', 'Usta Üç', 'Personel', 9, '{}'::jsonb)`);
  await adim("proses + bölüm + maaş + ara ücret + işçilik", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    prosesler: [{ id: "prs-kesim", ad: "Kesim", sira: 1 }, { id: "prs-dikim", ad: "Dikim", sira: 2 }],
    bolumler: [{ id: "bl-kesim", ad: "Kesimhane", prosesler: ["Kesim"], personel: [{ cariId: "c-p1", maas: 15000 }, { cariId: "c-p2", maas: 12500 }, { cariId: "c-p3" }] }],
    araProsesler: [{ id: "ap-1", ad: "Kenar", ucret: 3 }],
    receteSablonlari: [{ id: "rs-1", ad: "Şablon", satirlar: [], iscilik: { prosesUcretleri: { "prs-dikim": 5 } } }] })]);
  // Reçeteli mamul (Kesim prosesinde bir hammadde satırı): reçetesiz ürün "dışarıdan alınan" sayılır ve işçilik satırı hiç çizilmez.
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani, proses_ucretleri, recete, ek)
    values ('u-hm', 'Deri', 'Hammadde', 'metre', 'Tek', 10, 'TRY', null, 'TRY', 20, '{}'::jsonb, '[]'::jsonb, '{}'::jsonb),
           ('u-1', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20, '{"Kesim": 7, "Dikim": 9}'::jsonb,
            '[{"id": "rc1", "proses": "Kesim", "hammaddeUrunId": "u-hm", "hammaddeAd": "Deri", "renk": "", "beden": "", "mamulRenk": "Tüm Renkler", "mamulBeden": "Tüm Bedenler", "miktar": 2, "birim": "metre"}]'::jsonb,
            '{"araProsesUcretleri": {"ap-1": 2}, "maliyetOnay": {"tarih": "2026-12-01T10:00:00.000Z", "kim": "Yönetici", "tamTL": 321.5, "tur": "recete", "eksikSayisi": 0}}'::jsonb)`);
  yaz(`# hazırlık: ${hz.join(" · ")}`);
  const g0 = await gizliTablo();
  ok("H hazırlık (Yönetici); ayrı tabloda 4 değer", hz.every((x) => x.endsWith(":ok")) && Object.keys(g0).length === 4, `${hz.filter((x) => !x.endsWith(":ok")).join(" | ")} ${JSON.stringify(g0)}`);

  // ════════ D: DEPO / SEVK ════════
  yaz("\n## D — depo ve sevk kullanıcıları");
  for (const [ad, etiket] of [["Depo", "D-1"], ["Sevk", "D-2"]]) {
    const e = await ekranAc(DB, { kullanici: ad, adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
    await bekle(s, 2500);
    const k = await cihazKopyasi(s);
    ok(`${etiket}a ${ad}: cihaz kopyasında maaş / ara ücret / işçilik / ürün ücret değeri YOK; gizli işaretleri var`,
      k.tanimVar && !k.degerli.length && k.tanimGizli >= 4 && (!k.urunVar || k.urunGizli.includes("proses_ucretleri")),
      `yerel anahtarlar [${k.anahtarlar.join(",")}] · değer taşıyan [${k.degerli.join(",") || "yok"}] · Tanımlar gizli yol ${k.tanimGizli} · ürün ${k.urunVar ? `${k.urunAnahtar}: gizli [${k.urunGizli.join(",")}]` : "kopyada yok"}`);
    const sr = await serit(s);
    const tanimMenu = await s.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).count();
    ok(`${etiket}b ${ad}: maaş şeridi çıkmaz; Tanımlar menüsü yok`, !sr.bekliyor && !sr.eksik && tanimMenu === 0, `şerit ${sr.bekliyor || sr.eksik || "yok"} · Tanımlar düğmesi ${tanimMenu}`);
    if (ad === "Depo") {
      const uk = await urunKarti(s);
      ok("D-1c Depo: ürün kartında proses ücreti 'gizli' (giriş kutusu yok, 0 ₺ yazmaz)", uk.kart && uk.olcum.gizli.length > 0 && uk.olcum.girdi === 0 && !uk.sifirIscilik,
        `kart ${uk.kart ? "açık" : "AÇILMADI"} · sekmeler ${uk.sekmeler.join(",") || "-"} · gizli [${uk.olcum.gizli.join(",")}] · giriş ${uk.olcum.girdi} · salt ${uk.olcum.salt} · "0,00 ₺ işçilik" ${uk.sifirIscilik ? "VAR" : "yok"}`);
      // 956: kart başlığı — fiyat görme izni olmayan Depo'da alış / satış "gizli" (955'te "Alış: 0.00 TRY" idi); stok değeri ve kâr türetilmez.
      const bs = await s.evaluate(() => { const t = (q) => [...document.querySelectorAll(q)].map((e) => e.innerText.trim());
        return { alis: t("[data-urun-alis-goster]"), satis: t("[data-urun-satis-goster]"), stokDegeri: t("[data-urun-stok-degeri]"),
          kar: (document.body.innerText.match(/Kâr:[^\n]*/g) || []) }; });
      const dbFiyat = await deger("select alis_fiyati::text || '/' || satis_fiyati::text from urunler where id = 'u-1'");
      ok("D-1e Depo: kart başlığında alış / satış / stok değeri 'gizli' (0.00 değil), kâr satırı yok; DB'de alış 100 / satış 250 değişmedi",
        bs.alis.length > 0 && bs.alis.every((x) => x === "gizli") && bs.satis.every((x) => x === "gizli") && bs.satis.length > 0
        && bs.stokDegeri.every((x) => x === "gizli") && !bs.kar.length && /^100(\.0+)?\/250(\.0+)?$/.test(dbFiyat || ""),
        `${JSON.stringify(bs)} · DB ${dbFiyat}`);
      // Maliyet sekmesi: onay kutusu (türetilmiş tam maliyet — işçilik dahil) ve "Maliyet Yazdır (PDF)" içeriği.
      await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent.trim() === "Maliyet"); if (b) b.click(); });
      await bekle(s, 900);
      const mo = await s.evaluate(() => { const k = document.querySelector("[data-maliyet-onay]"); const t = document.querySelector("[data-maliyet-onay-tutar]");
        const b = document.querySelector("[data-maliyet-ok]");
        const sifir = (document.body.innerText.match(/(Tam maliyet|Kâr|Satış|Toplam|Öneri)[^\n]{0,40}\b0,00/g) || []);
        return k ? { durum: k.getAttribute("data-maliyet-onay"), metin: k.innerText.replace(/\s+/g, " ").trim(), tutar: t ? t.innerText.trim() : null, okKapali: !!(b && b.disabled), sifir } : null; });
      ok("D-1f Depo: maliyet onay kutusu 'gizli' — onay tarihi var, onay tutarı (321,50) ve 0,00 yok; şimdiki tutar 'gizli'; Maliyet OK kapalı; sekmede tam maliyet / kâr / satış önerisi 0,00 değil",
        !!mo && mo.durum === "gizli" && /tutar gizli/.test(mo.metin) && !/321|0,00/.test(mo.metin) && mo.tutar === "gizli" && mo.okKapali && !mo.sifir.length, JSON.stringify(mo));
      await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /Maliyet Yazdır/.test(x.textContent)); if (b) b.click(); });
      await bekle(s, 1500);
      const my = await s.evaluate(() => { const top = document.querySelector("[data-maliyet-yazdir-toplam]"); if (!top) return null;
        let k = top; for (let i = 0; i < 12 && k.parentElement && !/Tam maliyet/.test(k.parentElement.innerText) ; i++) k = k.parentElement;
        let kok = top; for (let i = 0; i < 25 && kok.parentElement && kok.parentElement !== document.body; i++) kok = kok.parentElement;
        const satir = (ad) => { const m = kok.innerText.match(new RegExp(`${ad}[^\\n]*\\n?[^\\n]*`)); return m ? m[0].replace(/\s+/g, " ").trim() : null; };
        return { toplam: top.innerText.trim(), iscilik: satir("İşçilik"), tam: satir("Tam maliyet"), kar: satir("Kâr %"), metin: kok.innerText }; });
      ok("D-1g Depo: maliyet yazdırma içeriğinde işçilik / tam maliyet / kâr / toplam fiyat 'gizli' (0 sayılmadı); onay tutarı ve ücret rakamı yok",
        !!my && my.toplam === "gizli" && /gizli/.test(my.iscilik || "") && /gizli/.test(my.tam || "") && /gizli/.test(my.kar || "")
        && !/321|\b7,00|\b9,00/.test(my.metin) && !/İşçilik[^\n]{0,30}\b0,00/.test(my.metin),
        my ? kisa(`toplam ${my.toplam} | ${my.iscilik} | ${my.tam} | ${my.kar}`, 300) : "yazdırma penceresi açılmadı");
    }
    const sayfaMetni = await metin(s);
    ok(`${etiket}d ${ad}: ekran metninde maaş tutarları (15.000 / 12.500) geçmiyor; sayfa hatası yok`, !/15\.000|12\.500/.test(sayfaMetni) && !e.hatalar.length, e.hatalar.slice(0, 2).join(" | ") || "temiz");
    await e.tarayici.close();
  }

  // ════════ T: MALİ OLMAYAN TANIMLAR KULLANICISI ════════
  yaz("\n## T — Tanımlar (ücret görme yok)");
  {
    const e = await ekranAc(DB, { kullanici: "Tanim", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
    await bekle(s, 2000); await tanimUretim(s);
    const b = await bolumDurum(s);
    // Sunucu kuralı (M11 §4): görmeyene her personel için yol işaretlenir — değer olsun olmasın ("maaşı var mı" bile sızmaz). Bu yüzden tanımsız
    // olan da "gizli" görünür; "tanımsız" ayrımı yalnız ücret görene (G-1).
    ok("T-1 Bölümler: üç personelin maaşı 'gizli' (tanımsız olan da — varlık sızmaz), giriş kutusu yok; ara proses ücreti 'gizli'",
      b.gizli.length === 3 && b.gizli.every((x) => /=gizli$/.test(x)) && b.salt.length === 0 && b.girdi.length === 0 && b.araGizli.length === 1 && b.araGirdi.length === 0,
      JSON.stringify(b));
    const tOnce = await deger("select veri -> 'bolumler' -> 0 -> 'prosesler' from tanimlar where id = 'tekil'");
    await s.locator('[data-bolum-proses="Kesimhane|Dikim"]').first().click().catch(() => {}); await bekle(s, 3500);
    const tSonra = await deger("select veri -> 'bolumler' -> 0 -> 'prosesler' from tanimlar where id = 'tekil'");
    const g1 = await gizliTablo();
    const iletiler = kisa((await metin(s)).match(/[^\n]*(yetki|42501|reddedildi|gönderilemedi)[^\n]*/gi) || "", 200);
    ok("T-2 mali olmayan düzenleme (bölüme Dikim prosesi bağlama) sunucuya yazıldı; gizli maaş / ücret / işçilik SİLİNMEDİ (ayrı tablo aynı)",
      JSON.stringify(tSonra) !== JSON.stringify(tOnce) && /Dikim/.test(JSON.stringify(tSonra)) && JSON.stringify(g1) === JSON.stringify(g0),
      `prosesler ${JSON.stringify(tOnce)} → ${JSON.stringify(tSonra)} · ayrı tablo ${JSON.stringify(g1) === JSON.stringify(g0) ? "aynı" : JSON.stringify(g1)} ${iletiler}`);
    const satirMaas = await deger("select (veri::text ~ '\"maas\"') from tanimlar where id = 'tekil'");
    const k = await cihazKopyasi(s);
    ok("T-3 Tanımlar satırına maaş sızmadı; cihaz kopyasında (bütün anahtarlar) değer yok; sayfa hatası yok", satirMaas === false && !k.degerli.length && !e.hatalar.length,
      `satırda maaş ${satirMaas} · değer taşıyan anahtar [${k.degerli.join(",") || "yok"}] · ${e.hatalar.slice(0, 2).join(" | ") || "hata yok"}`);
    await e.tarayici.close();
  }

  // ════════ G / U: ÜCRET GÖREN, ÜCRET TANIMLAYAN ════════
  yaz("\n## G / U — ücret gören (salt okunur) ve ücret tanımlayan");
  {
    const e = await ekranAc(DB, { kullanici: "UcretGor", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
    await bekle(s, 2000); await tanimUretim(s);
    const b = await bolumDurum(s);
    ok("G-1 ücret gören: maaşlar ve ara ücret salt okunur görünür (15000 / 12500 / tanımsız; ara 3); giriş kutusu yok",
      b.gizli.length === 0 && b.girdi.length === 0 && b.salt.some((x) => /15\.?000/.test(x)) && b.salt.some((x) => /12\.?500/.test(x)) && b.araSalt.some((x) => /=3$/.test(x)) && b.araGirdi.length === 0,
      JSON.stringify(b));
    await e.tarayici.close();
  }
  {
    const e = await ekranAc(DB, { kullanici: "UcretTanim", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
    await bekle(s, 2000); await tanimUretim(s);
    const b = await bolumDurum(s);
    const kutu = s.locator('[data-bolum-maas="Usta Bir"]').first();
    let yazildi = null;
    if (await kutu.count()) { await kutu.fill("16000"); await kutu.blur(); await bekle(s, 3500); yazildi = await deger("select deger #>> '{}' from tnm_ucret_gizli where yol = 'maas' and oge = 'bl-kesim' and alt = 'c-p1'"); }
    ok("U-1 ücret tanımlayan: giriş kutuları var; Usta Bir maaşı ekrandan 16000 → sunucuda ayrı tabloya yazıldı (Tanımlar satırına değil)",
      b.girdi.length === 3 && yazildi === "16000" && (await deger("select (veri::text ~ '\"maas\"') from tanimlar where id = 'tekil'")) === false,
      `giriş ${b.girdi.join(",")} · ayrı tablo c-p1 = ${yazildi}`);
    ok("U-2 sayfa hatası yok", !e.hatalar.length, e.hatalar.slice(0, 2).join(" | ") || "temiz");
    await e.tarayici.close();
  }

  // ════════ M: MAAŞ TAHAKKUKU (cari kaydetme, ücret görmeyen) ════════
  yaz("\n## M — maaş tahakkuku (Muhasebe: cari kaydetme var, ücret görme yok)");
  {
    const ag = []; let kayip = 1; const govdeler = [];
    const e = await ekranAc(DB, { kullanici: "Muhasebe", adres: O.TEST_KOK + "test.html", mudahale: async (s, k) => {
      await s.route(/\/rest\/v1\/rpc\/maas_tahakkuk_kes/, async (r) => {
        govdeler.push(r.request().postData() || "");
        if (kayip <= 0) return r.fallback();
        kayip -= 1;
        const y = await k.__yanitla(r.request());
        ag.push(`yanıt kaybı: sunucu ${y && y.status} döndü, tarayıcıya ulaşmadı`);
        return r.abort("failed");
      });
    } });
    const s = e.sayfa;
    await bekle(s, 2500);
    const sr = await serit(s);
    ok("M-1 şerit: 2 personel bekliyor, tutar 'gizli' (0 ₺ değil); maaşı tanımsız Usta Üç adıyla 'yazılmaz'",
      /2 personel/.test(sr.bekliyor || "") && sr.tutarGizli && !/\b0 ₺|15\.000|16\.000|12\.500/.test(sr.bekliyor || "") && /Usta Üç/.test(sr.bekliyor || "") && /yazılmaz/i.test(sr.bekliyor || ""),
      kisa(sr.bekliyor, 300));
    const fisOnce = Number(await deger("select count(*) from stk_fis where tur = 'Maaş'"));
    await s.locator("[data-maas-onayla]").first().click(); await bekle(s, 6000);
    const fisler = (await c.query(`select f.id fis_no, h.cari_id, trim_scale(h.tutar)::text tutar, f.ek ->> 'maasAnahtari' anahtar from stk_fis f join car_hareket h on h.fis_id = f.id
      where f.tur = 'Maaş' and not f.iptal order by h.cari_id`)).rows;
    const tutarGonderildi = govdeler.some((g) => { try { const p = JSON.parse(g).p || {}; const y = p.yuk || {};
      return (y.fis && y.fis.tutar != null) || (((y.cari || {}).satirlar || []).some((x) => x.tutar != null)); } catch (_) { return true; } });
    const istekKimlik = new Set(govdeler.map((g) => { try { return JSON.parse(g).p.cariId + ":" + JSON.parse(g).p.istek; } catch (_) { return g; } }));
    ok("M-2 Onayla: istemci tutar GÖNDERMEDİ; sunucu kişi başına tek MAŞ fişi yazdı, tutar Tanımlar'daki maaştan (16000 / 12500)",
      !tutarGonderildi && fisOnce === 0 && fisler.length === 2 && fisler.map((f) => `${f.cari_id}:${f.tutar}`).join(",") === "c-p1:16000,c-p2:12500",
      `fiş ${fisler.map((f) => `${f.fis_no}/${f.cari_id}/${f.tutar}`).join(", ")} · istek gövdesinde tutar ${tutarGonderildi ? "VAR" : "yok"}`);
    ok("M-3 ilk yanıt kayboldu (sunucu yazdı) → yeniden gönderim AYNI istek kimliğiyle; ikinci fiş yok",
      ag.length === 1 && govdeler.length >= 3 && istekKimlik.size === 2 && fisler.length === 2,
      `${ag.join(" | ")} · ${govdeler.length} istek, ${istekKimlik.size} kişi/kimlik`);
    await bekle(s, 1500);
    const sr2 = await serit(s);
    ok("M-4 onaydan sonra şeritte bekleyen yok; Usta Üç 'yazılamıyor' uyarısı kalır", !sr2.bekliyor && /Usta Üç/.test(sr2.eksik || ""), kisa(`${sr2.bekliyor || "-"} | ${sr2.eksik || "-"}`, 260));
    const k = await cihazKopyasi(s);
    ok("M-5 Muhasebe cihaz kopyasında (bütün anahtarlar) maaş / ücret değeri yok; sayfa hatası yok", !k.degerli.length && !e.hatalar.length, `değer taşıyan [${k.degerli.join(",") || "yok"}] · ${e.hatalar.slice(0, 2).join(" | ") || "temiz"}`);
    await e.tarayici.close();
  }

  // ════════ S: AYNI TARAYICIDA KULLANICI DEĞİŞİMİ (956) ════════
  // Ücret tanımlayan kullanıcı maaşı değiştirir, yazma sunucuya ULAŞMAZ (ağ hatası → bekleyen kayıt, Jut). Aynı sekmede çıkış; Depo, sonra Sevk girer.
  // Ölçülen: ekranda (bellek), uygulamanın okuduğu yerel kopyada (Tanımlar, günlük yedek) ve canlı bekleyen defterde ücret YOK; öteki kullanıcının
  // bekleyen yazması Depo / Sevk oturumunda GÖNDERİLMEZ, SİLİNMEZ, sahibine bağlı kalır; sahibi dönünce aynen geri gelir ve gönderilir.
  yaz("\n## S — aynı tarayıcıda kullanıcı değişimi (ücret tanımlayan → Depo → Sevk → ücret tanımlayan)");
  {
    let kes = false, kesKim = "UcretTanim"; const giden = [];
    const e = await ekranAc(DB, { kullanici: "UcretTanim", adres: O.TEST_KOK + "test.html", oturumBirKez: true, mudahale: async (s) => {
      await s.addInitScript(KALICI);
      await s.route(/\/rest\/v1\/tanimlar\?id=eq\.tekil/, (r) => {
        if (r.request().method() !== "PATCH") return r.fallback();
        giden.push({ kim: kesKim, kes });
        return kes ? r.abort("failed") : r.fallback();
      });
    } });
    const s = e.sayfa;
    await bekle(s, 2000); await tanimUretim(s);
    const dbOnce = await deger("select deger #>> '{}' from tnm_ucret_gizli where yol = 'maas' and oge = 'bl-kesim' and alt = 'c-p1'");
    kes = true;
    const kutu = s.locator('[data-bolum-maas="Usta Bir"]').first();
    if (await kutu.count()) { await kutu.fill("17500"); await kutu.blur(); }
    await bekle(s, 7000);
    const y0 = await tumYerel(s);
    const bekleyenVar = /tanimlar:data/.test(y0.ls["bekleyen:yazma"] || "");
    ok("S-1 ücret tanımlayan: maaş 17500 yazması sunucuya ulaşmadı → bekleyen kayıt (bekleyen:yazma → Tanımlar), sunucu değeri aynı",
      bekleyenVar && giden.length > 0 && dbOnce === "16000" && (await deger("select deger #>> '{}' from tnm_ucret_gizli where yol = 'maas' and oge = 'bl-kesim' and alt = 'c-p1'")) === "16000",
      `PATCH denemesi ${giden.length} · bekleyen:yazma ${kisa(y0.ls["bekleyen:yazma"], 120)} · değer taşıyan: depo [${y0.depoDegerli}] ls [${y0.lsDegerli}] · DB ${dbOnce}`);
    for (const [ad, etiket] of [["Depo", "S-2"], ["Sevk", "S-3"]]) {
      kesKim = ad; const g0 = giden.length;
      const gs = await cikisGiris(s, ad);
      await bekle(s, 4000);
      const y = await tumYerel(s);
      const sm = await metin(s);
      const parkAnahtar = Object.keys(y.ls).filter((k) => k.startsWith("bekleyen:park@"));
      const parkDepo = Object.keys(y.depo).filter((k) => k.includes("@park:"));
      const parkDegerli = [...parkAnahtar.filter((k) => /maas\\?"?:\s*1[0-9]{4}|17500/.test(y.ls[k])), ...parkDepo.filter((k) => /17500/.test(y.depo[k]))];
      // Uygulamanın bu oturumda okuduğu / göndereceği yerler: uygulama deposu (Tanımlar, günlük yedek, ürün kopyaları) + canlı bekleyen demet.
      const canliDemet = ["bekleyen:yazma", "bekleyen:kayitlar", "bekleyen:inceleme", "bekleyen:ucusta", "tanimlar:bekleyen-taban", "tanimlar:bekleyen-taban-kayip"];
      const canliDegerli = canliDemet.filter((k) => y.ls[k] && (UCRET_DEGER.test(y.ls[k]) || /17500/.test(y.ls[k])));
      // Park içerik anahtarları (`<anahtar>@park:<sahip>#<damga>`, 049) uygulamanın OKUMADIĞI, sahibine bağlı kopyalardır — ayrı ölçülür (b).
      const acikDepo = Object.keys(y.depo).filter((k) => !k.includes("@park:"));
      const acikDegerli = acikDepo.filter((k) => UCRET_DEGER.test(y.depo[k]) || /17500/.test(y.depo[k]));
      ok(`${etiket}a ${ad} (aynı sekme, oturum ${gs.oturum}): ekranda maaş yok (17.500 / 16.000 / 15.000 / 12.500); uygulamanın okuduğu depo (Tanımlar, günlük yedek, ürün) ücretsiz`,
        gs.oturum === ep(ad) && !/17[.,]?500|16[.,]000|15[.,]000|12[.,]500/.test(sm) && !acikDegerli.length,
        `form ${gs.formVar} · açık depo [${acikDepo}] · değer taşıyan [${acikDegerli}]`);
      ok(`${etiket}b ${ad}: canlı bekleyen demette (gönderilecek yazmalar, Tanımlar bekleyen tabanı) ücret YOK; öteki kullanıcının bekleyeni sahibine park edildi, SİLİNMEDİ`,
        !canliDegerli.length && parkDepo.some((k) => /tanimlar:data@park:ucrettanim/.test(k) && /17500/.test(y.depo[k])) && parkDegerli.length > 0 && parkDegerli.every((k) => /ucrettanim/.test(k)),
        `canlı değer taşıyan [${canliDegerli}] · park kaydı [${parkAnahtar.map((k) => k.replace(/@[^/]*\//, "@<f>/"))}] · park içeriği [${parkDepo.map((k) => k.replace(/#.*/, "#…"))}] · değer taşıyan park [${parkDegerli.map((k) => k.replace(/@[^/]*\//, "@<f>/").replace(/#.*/, "#…"))}]`);
      ok(`${etiket}c ${ad}: öteki kullanıcının bekleyen yazması GÖNDERİLMEDİ (Tanımlar PATCH yok), sunucu değeri 16000; sayfa hatası yok`,
        giden.length === g0 && (await deger("select deger #>> '{}' from tnm_ucret_gizli where yol = 'maas' and oge = 'bl-kesim' and alt = 'c-p1'")) === "16000" && !e.hatalar.length,
        `PATCH ${giden.length - g0} · ${e.hatalar.slice(0, 2).join(" | ") || "temiz"}`);
    }
    kesKim = "UcretTanim"; kes = false; const g1 = giden.length;
    const gs = await cikisGiris(s, "UcretTanim");
    let dbSon = null;
    for (let i = 0; i < 20; i++) { dbSon = await deger("select deger #>> '{}' from tnm_ucret_gizli where yol = 'maas' and oge = 'bl-kesim' and alt = 'c-p1'"); if (dbSon === "17500") break; await bekle(s, 1000); }
    const ys = await tumYerel(s);
    ok("S-4 sahibi (ücret tanımlayan) döndü: bekleyen yazması aynen geri geldi ve gönderildi → sunucuda 17500 (ayrı tabloda), Tanımlar satırında maaş yok",
      gs.oturum === KUL.ucret && dbSon === "17500" && giden.length > g1 && (await deger("select (veri::text ~ '\"maas\"') from tanimlar where id = 'tekil'")) === false,
      `oturum ${gs.oturum} · PATCH ${giden.length - g1} · DB ${dbSon} · bekleyen:yazma ${kisa(ys.ls["bekleyen:yazma"] || "yok", 80)}`);
    await e.tarayici.close();
  }

  yaz(`# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  await c.end();
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
