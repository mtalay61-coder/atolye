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
// 1.744.944 (K-E4-1 kararı — kullanıcı, 17 Aralık: "Park dönüşünde mevcut sürüm/alan karşılaştırmalı yazma korumasını kullan … Aynı alan
// sunucuda değişmişse yazmayı durdur; sunucudaki güncel değeri koru, park kaydını incelemede tut … Yetki geri gelmesi, eski kaydı koşulsuz
// yazma izni sayılmasın"). 943'te P5 12 çıkıyordu (inceleme/k18-once-943-tani.txt: PATCH `surum=eq.2` — park, sürüm haritası buluttan
// yüklendikten SONRA geri konuyordu). 944: 049 `parkSurumleriniUygula`. KİPLER (K18_KIP):
//   ayni   (varsayılan) P4 aynı kalemi 14 yapar → P5: sunucu 14 korunur, kayıt incelemede (SURUM), yerel 12 incelemede yedekli, şerit
//          "bu cihazda 12 · sunucuda 14"; P6 yetki yeniden daralır → inceleme demetle park edilir, şerit / fiyat görünmez.
//   farkli P4 AYNI siparişin ÖTEKİ kalemini 15 yapar → mevcut kural (siparişte sürüm kayıt düzeyinde): yine inceleme, ezme yok, iki
//          değişiklik de durur (sunucuda 15, incelemede 12). Ayrıca BAŞKA sipariş (K18-B) değişir → park olağan yoldan gider (12).
//   kapali P5'te yetki hâlâ kapalı → park geri konmaz, sunucu 14, inceleme yok.
//   kayip  P1 yazması sunucuya ulaşır, YANITI kaybolur; P4 yok → P5: kendi yazmamız yazım kimliğinden tanınır, kalemler tamamlanır (12),
//          inceleme yok, çift kayıt yok.
// Kullanım: cd test && node derle.js && node paket-test.js && K18_KIP=ayni node inceleme/k18-siparis-park.js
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

const KIP = process.env.K18_KIP || "ayni";
if (!["ayni", "farkli", "kapali", "kayip"].includes(KIP)) { console.error(`K18_KIP bilinmiyor: ${KIP}`); process.exit(2); }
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
  insert into public.siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ('k18-b', 'K18-B', 'Satış', 'inc-musteri', 'Bekliyor', '2026-12-17');
  insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, birim, fiyat, para_birimi, sira, ek) values
    ('k18-kb1', 'k18-b', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '42', 10, 0, 'çift', ${F2}, 'TRY', 0, '{}');
  set session_replication_role = origin;`);
sql("select public.mali_gizlilik_ayarla('siparis', true)");
const surumDb = (id) => sql(`select surum from public.siparisler where id = ${tirnak(id)}`);
const kalemSayisi = () => sql("select count(*) from public.siparis_kalemleri where siparis_id in ('k17-sat','k18-b')");
const kalemDb = (id) => sql(`select (miktar::float8)::text || '|' || coalesce(fiyat::text,'null') from public.siparis_kalemleri where id = ${tirnak(id)}`) || "yok";

(async () => {
  console.log(`# K18 — sipariş parkı (yetki daralması), gerçek istemci; KİP ${KIP}; şablon ${SABLON}; 'siparis' bayrağı açık (yalnız k18_<pid> kopyası)`);
  const k = kopruKur({ veritabani: db });
  const ag = { kesildi: 0, kr168: [] };
  let kes = false;
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      await s.route(/\/rest\/v1\/(rpc\/alt_yaz|siparis_kalemleri|siparisler)/, async (r) => {
        if (kes && r.request().method() !== "GET" && r.request().method() !== "HEAD") {
          ag.kesildi += 1;
          // YANIT KAYBI (kayip kipi): İLK ana satır PATCH'i sunucuya GİDER (köprü işler), yanıtı tarayıcıya ulaşmaz.
          if (KIP === "kayip" && !ag.kayipGonderildi && r.request().method() === "PATCH" && /\/siparisler\?/.test(r.request().url())) {
            ag.kayipGonderildi = true;
            // r.fetch() GERÇEK ağa gider (köprüye değil) — ilk koşuda yazma hiç ulaşmadı; köprünün işleyicisi doğrudan çağrılır.
            try { await k.__yanitla(r.request()); } catch (e) { /* */ }
          }
          return r.abort("internetdisconnected");
        }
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
  const kartAc = async (no = "K17-SAT") => {
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(900);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    await sayfa.evaluate((no) => { const d = [...document.querySelectorAll("div")].filter((x) => x.textContent.includes(no) && x.getBoundingClientRect().width > 0).pop(); if (d) d.click(); }, no);
    await sayfa.waitForTimeout(800);
    await sayfa.locator('button[title^="Tam ekran aç"]:visible').first().click().catch(() => {});
    await sayfa.waitForTimeout(900);
  };
  // `kutuSira`: ilk serbest satırdaki MEVCUT kalem kutularının sırası (beden sütunları aynı satırda: 40 → 0, 41 → 1).
  // Boş "+" (beden geri ekle) kutuları sayılmaz.
  const duzenleKaydet = async (yeniMiktar, sid = "k17-sat", kutuSira = 0) => {
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Düzenle/.test(x.title || "") && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    if (!(await sayfa.locator(`[data-siparis-duzenleme="${sid}"]`).count())) return { form: false };
    const kutu = sayfa.locator('tr[data-form-kalem-satiri="serbest"]').first().locator('input[type="number"]:not([data-form-kalem-beden-ekle])').nth(kutuSira);
    await kutu.fill(String(yeniMiktar)); await kutu.blur(); await sayfa.waitForTimeout(300);
    const formMetni = await sayfa.evaluate(() => (document.querySelector("[data-siparis-duzenleme]") || {}).innerText || "");
    await sayfa.locator("[data-siparis-duzenle-kaydet]").click();
    await sayfa.waitForTimeout(2500);
    return { form: true, formMetni, kapandi: !(await sayfa.locator("[data-siparis-duzenleme]").count()) };
  };
  const durum = () => sayfa.evaluate(() => {
    const ls = Object.keys(localStorage);
    let defter = []; try { defter = Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")); } catch (e) { defter = ["?"]; }
    let inceleme = {}; try { inceleme = JSON.parse(localStorage.getItem("bekleyen:inceleme") || "{}") || {}; } catch (e) { inceleme = { "?": 1 }; }
    return { inceleme, defter, park: ls.filter((x) => x.startsWith("bekleyen:park@")).map((x) => x.replace(/@[^/]*\//, "@<firma>/").replace(/#\d+$/, "#<damga>")) };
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
    // P4 — kipine göre aradaki sunucu değişikliği
    let s4 = "";
    if (KIP === "ayni" || KIP === "kapali") {
      await kartAc();
      const ekran = await metin();
      k_("P4 kartta gizli fiyat tohumu yok", TOHUM.filter((t) => ekran.includes(t)), []);
      const p4 = await duzenleKaydet(14);
      k_("P4 yeni düzenleme formu açıldı ve kaydedildi", !!(p4.form && p4.kapandi), true);
      if (p4.form) k_("P4 formda fiyat gizli (tohum yok)", TOHUM.filter((t) => p4.formMetni.includes(t)), []);
      for (let i = 0; i < 20; i++) { await sayfa.waitForTimeout(500); s4 = kalemDb("k17-ks1"); if (s4.startsWith("14")) break; }
      k_("P4 YENİ fiziksel işlem sunucuya gitti: miktar 14, fiyat aynen (kilit yok)", s4, `14|${F1}`);
      k_("P4 öteki kalem aynen", kalemDb("k17-ks2"), `10|${F2}`);
    } else if (KIP === "farkli") {
      await kartAc();
      const p4 = await duzenleKaydet(15, "k17-sat", 1);
      k_("P4 aynı siparişin ÖTEKİ kalemi düzenlendi", !!(p4.form && p4.kapandi), true);
      let s4b = ""; for (let i = 0; i < 20; i++) { await sayfa.waitForTimeout(500); s4b = kalemDb("k17-ks2"); if (s4b.startsWith("15")) break; }
      k_("P4 ks2 sunucuda 15, ks1 10", [s4b, kalemDb("k17-ks1")], [`15|${F2}`, `10|${F1}`]);
      // Başka kayıt (K18-B) BAŞKA CİHAZDAN değişir: doğrudan sunucuda (kalem 16, ana satır sürümü +1). İlk deneme ekrandandı; tam ekran sipariş
      // penceresi modül değişince açık kaldığı için ikinci kart açılamadı (sınama düzeneği) — ölçülen park dönüşü bundan etkilenmez.
      sql("update public.siparis_kalemleri set miktar = 16 where id = 'k18-kb1'; update public.siparisler set surum = surum + 1 where id = 'k18-b'");
      k_("P4 K18-B sunucuda 16 (başka cihaz)", kalemDb("k18-kb1"), `16|${F2}`);
    } else {
      gozlem("P4 kayip kipi: aradaki değişiklik yok; P1'in ana satırı sunucuda mı (sürüm)", surumDb("k17-sat"));
      k_("P4 kayip: P1 PATCH'i sunucuya ulaştı (sürüm 2), kalem henüz 10", [surumDb("k17-sat"), kalemDb("k17-ks1")], ["2", `10|${F1}`]);
    }
    const d4 = await durum();
    k_("P4 park duruyor (eski kayıt kaybolmadı)", d4.park.length > 0, true);
    // P5
    kullanicilar(KIP === "kapali" ? S_DAR : S_TAM);
    await sayfa.reload().catch(() => {});
    k_(`P5 yeniden açılış (satisGor ${KIP === "kapali" ? "hâlâ kapalı" : "geri"})`, await acVeGir(), true);
    await sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
    await sayfa.waitForTimeout(8000);
    const d5 = await durum();
    const s5 = kalemDb("k17-ks1");
    gozlem("P5 park kayıtları", d5.park);
    gozlem("P5 canlı defter", d5.defter);
    gozlem("P5 inceleme", Object.fromEntries(Object.entries(d5.inceleme).map(([t, x]) => [t, Object.fromEntries(Object.entries(x || {}).map(([id, v]) => [id, v.kod]))])));
    const inc = (d5.inceleme.siparisler || {})["k17-sat"];
    const yerelMiktar = (inc && inc.kayit && (inc.kayit.kalemler || []).find((x) => x.id === "k17-ks1") || {}).miktar;
    if (KIP === "ayni") {
      k_("P5 sunucudaki güncel değer KORUNDU (14), fiyat aynen", s5, `14|${F1}`);
      k_("P5 park kaydı incelemede: SURUM", inc && inc.kod, "SURUM");
      k_("P5 kullanıcının 12 değişikliği kaybolmadı (inceleme yedeği)", yerelMiktar, 12);
      k_("P5 park artık yok (inceleme tutuyor)", d5.park, []);
      // Şerit ekranın sunucu hâliyle karşılaştırır: ekran değişiklik yoklamasıyla sunucu hâline döner (birkaç saniye) — en çok 15 sn beklenir.
      let serit = [];
      for (let i = 0; i < 30; i++) {
        serit = await sayfa.evaluate(() => [...document.querySelectorAll("[data-inceleme-karsilastirma-satir]")].map((x) => ({
          alan: x.getAttribute("data-inceleme-karsilastirma-satir"), yerel: (x.querySelector("[data-yerel]") || {}).textContent, sunucu: (x.querySelector("[data-sunucu]") || {}).textContent })));
        if (serit.length) break;
        await sayfa.waitForTimeout(500);
      }
      gozlem("P5 inceleme satırı metni", await sayfa.evaluate(() => { const e = document.querySelector("[data-inceleme-satir]"); return e ? e.innerText.replace(/\s+/g, " ").slice(0, 600) : null; }));
      k_("P5 şerit: kendi değişikliği ile sunucu değeri", serit, [{ alan: "kalem İnceleme Bot · 1054 - Siyah/Vizon Yılan · 40: miktar", yerel: "12", sunucu: "14" }]);
      k_("P5 sürüm 3 değil (eski park ikinci kez yazmadı)", surumDb("k17-sat"), "2");
      // P6 — yetki yeniden daralır: inceleme (gönderilmemiş yerel hâl) demetle park edilir; şerit ve fiyat açılmaz.
      kullanicilar(S_DAR);
      await sayfa.reload().catch(() => {});
      k_("P6 yeniden açılış (satisGor yine kaldırıldı)", await acVeGir(), true);
      const d6 = await durum();
      const m6 = await metin();
      k_("P6 inceleme şeridi görünmüyor", await sayfa.locator("[data-inceleme-gerekiyor]").count(), 0);
      k_("P6 incelemedeki kayıt demetle park edildi (silinmedi)", [Object.keys(d6.inceleme).length, d6.park.length > 0], [0, true]);
      k_("P6 ekranda fiyat tohumu yok", TOHUM.filter((t) => m6.includes(t)), []);
      k_("P6 sunucu 14", kalemDb("k17-ks1"), `14|${F1}`);
    } else if (KIP === "farkli") {
      k_("P5 aynı siparişte farklı alan: sunucu değerleri korundu (ks1 10, ks2 15)", [s5, kalemDb("k17-ks2")], [`10|${F1}`, `15|${F2}`]);
      k_("P5 aynı sipariş incelemede (mevcut kural: sipariş sürümü kayıt düzeyinde)", inc && inc.kod, "SURUM");
      k_("P5 kullanıcının 12 değişikliği incelemede", yerelMiktar, 12);
      // Ekran değişiklik yoklamasıyla sunucu hâline döner (birkaç saniye) — en çok 15 sn beklenir (ayni kipiyle aynı).
      let serit = [];
      for (let i = 0; i < 30; i++) {
        serit = await sayfa.evaluate(() => [...document.querySelectorAll("[data-inceleme-karsilastirma-satir]")].map((x) => ({
          alan: x.getAttribute("data-inceleme-karsilastirma-satir"), yerel: (x.querySelector("[data-yerel]") || {}).textContent, sunucu: (x.querySelector("[data-sunucu]") || {}).textContent }))
          .sort((a, b) => a.alan.localeCompare(b.alan)));
        if (serit.length) break;
        await sayfa.waitForTimeout(500);
      }
      k_("P5 şerit: iki kalemde kendi değeri ile sunucu değeri (40: 12 / 10 · 41: 10 / 15), fiyat yok", serit, [
        { alan: "kalem İnceleme Bot · 1054 - Siyah/Vizon Yılan · 40: miktar", yerel: "12", sunucu: "10" },
        { alan: "kalem İnceleme Bot · 1054 - Siyah/Vizon Yılan · 41: miktar", yerel: "10", sunucu: "15" }]);
      k_("P5 K18-B (başka kayıt) parkta değildi, sunucuda 16 aynen", kalemDb("k18-kb1"), `16|${F2}`);
    } else if (KIP === "kapali") {
      k_("P5 yetki kapalı: park geri KONMADI", d5.park.length > 0, true);
      k_("P5 yetki kapalı: sunucu 14", s5, `14|${F1}`);
      k_("P5 yetki kapalı: inceleme yok, canlı defterde sipariş yok", [Object.keys(d5.inceleme).length, d5.defter.includes("siparis:data")], [0, false]);
      const m5 = await metin();
      k_("P5 ekranda fiyat tohumu yok", TOHUM.filter((t) => m5.includes(t)), []);
    } else {
      k_("P5 yanıt kaybı: kendi yazmamız tanındı, kalem tamamlandı (12)", s5, `12|${F1}`);
      k_("P5 yanıt kaybı: sürüm 2 (ikinci kez yazılmadı)", surumDb("k17-sat"), "2");
      k_("P5 yanıt kaybı: inceleme yok, park yok", [Object.keys(d5.inceleme).length, d5.park.length], [0, 0]);
      k_("P5 yanıt kaybı: çift kalem yok", kalemSayisi(), "3");
    }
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
