#!/usr/bin/env node
// K18 — SİPARİŞ PARKI: YETKİ DARALINCA ESKİ BEKLEYEN PARK, YENİ FİZİKSEL İŞLEM KİLİTLENMEZ (E-4 / görev 13; YALNIZ YEREL — canlıya bağlanmaz).
// Kullanıcı (17 Aralık 7b-2 düzeltmesi): "Yetki daralınca eski bekleyen kayıt park edilsin, yeni fiziksel işlemler topluca kilitlenmesin."
// 240 §29.7 seçimi: `siparis:data` cari ailesiyle TEK demet olarak park edilir (049 `yerelMaliKarar`); bu betik o seçimin kullanıcıya
// etkisini ölçer. Düzenek K17 ile aynı (gerçek PG köprüsü, den210y_m7g + 'siparis' bayrağı yalnız kopyada); rol s (yalnız satış fiyatı).
// ADIMLAR:
//   P1 s, K17-SAT kalemini 10 → 12 düzenler; yazma ağda kesilir → bekleyen defterde, sunucu 10.
//   P2 Yönetici s'nin satisGor'unu kaldırır (sunucu tanimlar); sayfa yenilenir (ağ hâlâ kesik — park gönderimden önce mi ölçülür).
//      Beklenen: demet s~<eski görme> adına park; canlı defterde sipariş bekleyeni yok; sunucu 10; ekranda gizli tohum yok.
//   P3 ağ açılır, "online": park GÖNDERİLMEZ (sunucu 10 kalır).
//   P4 YENİ fiziksel işlem: aynı kalem 10 → 14 (fiyat gizli formda) → sunucu 14, fiyat aynen, KR168 yok — kilit yok.
//   P5 satisGor geri verilir, sayfa yenilenir: park geri konur mu, gönderilir mi, sunucudaki son değer ne (eski park yeni yazmanın üstüne
//      yazıyor mu — GÖZLEM, karar konusu), fiyat aynen, kayıp yok.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k18-siparis-park.js
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");
const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K18_SABLON || "den210y_m7g";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const yetki = (fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }])), ...(fiyat ? { fiyat } : {}) });
const S_TAM = { id: "k18-s", ad: "K18 Satış", kullaniciAdi: "k18s", eposta: "k18s@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true }), bulutHesabi: true };
const S_DAR = { ...S_TAM, yetkiler: yetki({}) };
const YON = { id: "k18-y", ad: "K18 Yönetici", kullaniciAdi: "k18yon", eposta: "k18yon@atolye.local", rol: "Yönetici", yetkiler: yetki(), bulutHesabi: true };
const F1 = 71717.17, F2 = 72727.27;
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const trSayi = (x) => Number(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TOHUM = [trSayi(F1), trSayi(F2), String(F1), String(F2)];
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gozlem = (ad, g) => console.log(`  · [${ad}] ${JSON.stringify(g)}`);

const db = `k18_${process.pid}`;
execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${SABLON}`)}`);
const sql = (q) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const kullanicilar = (s) => sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify([s, YON]))}::jsonb) where id='tekil'`);
sql(`create table if not exists public.tanim_ad_gecmisi (id bigserial primary key, renk_id text not null, eski_ad text not null,
  eski_nrm text not null, yeni_ad text not null, zaman timestamptz not null default now(), eposta text)`);
sql(`update public.tanimlar set veri = jsonb_set(veri, '{girisAktifMi}', 'true') where id='tekil'`);
kullanicilar(S_TAM);
sql(`set session_replication_role = replica;
  insert into public.siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ('k17-sat', 'K17-SAT', 'Satış', 'inc-musteri', 'Bekliyor', '2026-12-17');
  insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, birim, fiyat, para_birimi, sira, ek) values
    ('k17-ks1', 'k17-sat', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '40', 10, 0, 'çift', ${F1}, 'TRY', 0, '{}'),
    ('k17-ks2', 'k17-sat', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '41', 10, 0, 'çift', ${F2}, 'TRY', 1, '{}');
  set session_replication_role = origin;`);
sql("select public.mali_gizlilik_ayarla('siparis', true)");
const kalemDb = (id) => sql(`select (miktar::float8)::text || '|' || coalesce(fiyat::text,'null') from public.siparis_kalemleri where id = ${tirnak(id)}`) || "yok";

(async () => {
  console.log(`# K18 — sipariş parkı (yetki daralması), gerçek istemci; şablon ${SABLON}; 'siparis' bayrağı açık (yalnız k18_<pid> kopyası)`);
  const k = kopruKur({ veritabani: db });
  const ag = { kesildi: 0, kr168: [] };
  let kes = false;
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      await s.route(/\/rest\/v1\/(rpc\/alt_yaz|siparis_kalemleri|siparisler)/, (r) => {
        if (kes && r.request().method() !== "GET") { ag.kesildi += 1; return r.abort("internetdisconnected"); }
        return r.fallback();
      });
      s.on("response", (y) => { if (y.status() >= 400) y.text().then((t) => { if (/KR168/.test(t)) ag.kr168.push(y.request().url().replace(/^.*\/rest\/v1\//, "")); }).catch(() => {}); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return true; await sayfa.waitForTimeout(150); } return false; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const acVeGir = async () => {
    await basla();
    for (let i = 0; i < 4 && !(await menuVar()); i++) {
      if (await bekle(async () => (await sifreGorunur()) || (await menuVar()), 15000) && await sifreGorunur()) {
        await sayfa.locator('input:not([type="password"]):visible').first().fill(S_TAM.kullaniciAdi);
        await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
        await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
      }
      if (!(await bekle(menuVar, 15000))) await basla();
    }
    await sayfa.waitForTimeout(3000);
    return menuVar();
  };
  const metin = () => sayfa.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  const kartAc = async () => {
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(900);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    await sayfa.evaluate(() => { const d = [...document.querySelectorAll("div")].filter((x) => x.textContent.includes("K17-SAT") && x.getBoundingClientRect().width > 0).pop(); if (d) d.click(); });
    await sayfa.waitForTimeout(800);
    await sayfa.locator('button[title^="Tam ekran aç"]:visible').first().click().catch(() => {});
    await sayfa.waitForTimeout(900);
  };
  const duzenleKaydet = async (yeniMiktar) => {
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Düzenle/.test(x.title || "") && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    if (!(await sayfa.locator('[data-siparis-duzenleme="k17-sat"]').count())) return { form: false };
    const kutu = sayfa.locator('tr[data-form-kalem-satiri="serbest"]').first().locator('input[type="number"]').first();
    await kutu.fill(String(yeniMiktar)); await kutu.blur(); await sayfa.waitForTimeout(300);
    const formMetni = await sayfa.evaluate(() => (document.querySelector("[data-siparis-duzenleme]") || {}).innerText || "");
    await sayfa.locator("[data-siparis-duzenle-kaydet]").click();
    await sayfa.waitForTimeout(2500);
    return { form: true, formMetni, kapandi: !(await sayfa.locator("[data-siparis-duzenleme]").count()) };
  };
  const durum = () => sayfa.evaluate(() => {
    const ls = Object.keys(localStorage);
    let defter = []; try { defter = Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")); } catch (e) { defter = ["?"]; }
    return { defter, park: ls.filter((x) => x.startsWith("bekleyen:park@")).map((x) => x.replace(/@[^/]*\//, "@<firma>/").replace(/#\d+$/, "#<damga>")) };
  });
  try {
    k_("açılış (s, satisGor)", await acVeGir(), true);
    // P1
    await kartAc();
    kes = true;
    const p1 = await duzenleKaydet(12);
    await sayfa.waitForTimeout(1500);
    k_("P1 düzenleme formu kaydedildi", !!(p1.form && p1.kapandi), true);
    k_("P1 yazma ağda kesildi", ag.kesildi > 0, true);
    const d1 = await durum();
    k_("P1 bekleyen defterde sipariş yazması var", d1.defter.includes("siparis:data"), true);
    k_("P1 sunucu değişmedi", kalemDb("k17-ks1"), `10|${F1}`);
    // P2
    kullanicilar(S_DAR);
    await sayfa.reload().catch(() => {});
    k_("P2 yeniden açılış (satisGor kaldırıldı)", await acVeGir(), true);
    const d2 = await durum();
    gozlem("P2 park kayıtları", d2.park);
    k_("P2 eski bekleyen s'nin eski görmesi adına park edildi", d2.park.some((x) => x.startsWith("bekleyen:park@<firma>/k18-s~") || x.includes("~S")), true);
    k_("P2 canlı defterde sipariş bekleyeni yok", d2.defter.includes("siparis:data"), false);
    k_("P2 sunucu değişmedi", kalemDb("k17-ks1"), `10|${F1}`);
    // P3
    kes = false;
    await sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
    await sayfa.waitForTimeout(4000);
    k_("P3 ağ açılınca park GÖNDERİLMEDİ (sunucu 10)", kalemDb("k17-ks1"), `10|${F1}`);
    // P4
    await kartAc();
    const ekran = await metin();
    k_("P4 kartta gizli fiyat tohumu yok", TOHUM.filter((t) => ekran.includes(t)), []);
    const p4 = await duzenleKaydet(14);
    k_("P4 yeni düzenleme formu açıldı ve kaydedildi", !!(p4.form && p4.kapandi), true);
    if (p4.form) k_("P4 formda fiyat gizli (tohum yok)", TOHUM.filter((t) => p4.formMetni.includes(t)), []);
    let s4 = ""; for (let i = 0; i < 20; i++) { await sayfa.waitForTimeout(500); s4 = kalemDb("k17-ks1"); if (s4.startsWith("14")) break; }
    k_("P4 YENİ fiziksel işlem sunucuya gitti: miktar 14, fiyat aynen (kilit yok)", s4, `14|${F1}`);
    k_("P4 öteki kalem aynen", kalemDb("k17-ks2"), `10|${F2}`);
    const d4 = await durum();
    k_("P4 park duruyor (eski kayıt kaybolmadı)", d4.park.length > 0, true);
    // P5
    kullanicilar(S_TAM);
    await sayfa.reload().catch(() => {});
    k_("P5 yeniden açılış (satisGor geri)", await acVeGir(), true);
    await sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
    let s5 = ""; for (let i = 0; i < 20; i++) { await sayfa.waitForTimeout(500); s5 = kalemDb("k17-ks1"); if (!s5.startsWith("14")) break; }
    const d5 = await durum();
    gozlem("P5 park kayıtları", d5.park);
    gozlem("P5 canlı defter", d5.defter);
    gozlem("P5 sunucudaki son değer (12 = eski park yeni yazmanın üstüne yazdı; 14 = park gönderilmedi / birleşmedi)", s5);
    k_("P5 fiyat aynen", s5.split("|")[1], String(F1));
    k_("P5 kayıp yok: eski yazma ya sunucuda (12) ya parkta ya canlı defterde", s5.startsWith("12") || d5.park.length > 0 || d5.defter.includes("siparis:data"), true);
    k_("KR168 reddi yok", ag.kr168, []);
    k_("sayfa hatası yok", hatalar, []);
  } catch (e) { k_("beklenmeyen hata", String(e && e.message || e).split("\n")[0], null); } finally {
    await tarayici.close().catch(() => {});
    if (k.kapat) await k.kapat().catch(() => {});
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ }
  }
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
