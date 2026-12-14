#!/usr/bin/env node
// A4-4E EKRAN SINAMASI (14 Aralık, 14. tur) — «Hakediş düzeltme» sekmesi (src/159-stk2-hakedis3-duzeltme.jsx) + A3 «İşlem geri al» M2437
// bağlantısı (İptal talebi aç / Düzeltme hazırla). GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium. Canlıya bağlanmaz.
// Kullanıcı (14. tur): "Ardından 236 kapsamındaki düzeltme/talep ekranlarını yalnız yerelde uygula ve sına." Ölçütler: 236 §9 H4E-1 … H4E-15.
// Taban: A3 fikstürü (A3_M4=1) + M4-2 + M4-3 + M4-4 (a4d-sinama.js'in fikstürü ve yardımcıları: kopyaH). İşçilik kayıtları GERÇEK teslimden;
// kesin hakedişler uç işlevlerden. Kişi adı yok: ustalar fikstürün "Sınama …" kayıtları, kullanıcılar uydurma (m44…@atolye.local).
// Gruplar: Y yetki · H hazırla + önizleme · K kesinleştir + bayat + kayıtlı bakiye · M defter kapsamı (Muhasebe / Resmi) · E aynı satıra iki
//          taslak · T talep + teslim türü · B belirsiz (yanıt kaybı / ulaşmadı / yenileme) · I iki cihaz · C çevrimdışı · S kullanıcı değişimi ·
//          U hesaplanamıyor (TRY dışı bakiye; carinin bakiyesini kalıcı değiştirdiği için en sonda).
// Kullanım: cd test && node derle.js && node paket-test.js && node model2/a4d-ekran.js [Y,H,K,M,E,T,B,I,C,S,U]
process.env.A3_M4 = "1";
const { ekranAc, yenile, girisYap, O } = require("../ekran/ortak-ekran.js");
const MO = require("./ortak");
const A3 = require("./a3-sinama");
const D = require("./a4d-sinama");
const { kopyaH, K, ID, M42, M43, M44, kd } = D;
const { GERI, PER, kodu, ist, tek, deger } = A3;
const SECIM = (process.argv[2] || "Y,H,K,M,E,T,B,I,C,S,U").split(",");
const SURUM = "1.744.921";
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 700) : ""}`); };
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let X, c, DB; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = (sql, p) => deger(c, sql, p);
// Ekran kullanıcıları: a4d-sinama'nın kullanıcıları + modüle girebilmek için Stok görüntüleme (düzeltme yetkilerini değiştirmez).
const ekranAdi = (a) => K[a].split("@")[0];
const yetkiOku = (a) => d1("select e -> 'yetkiler' from tanimlar t, jsonb_array_elements(t.veri -> 'kullanicilar') e where t.id = 'tekil' and e ->> 'id' = $1", [ID[a]]);
const yetkiAyarla = (a, y) => q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1
  then jsonb_set(e, '{yetkiler}', $2::jsonb) else e end) from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [ID[a], JSON.stringify(y)]);
const duzSay = () => d1("select (select count(*) from stk2_hakedis_duzeltme)::text || '/' || (select count(*) from stk2_mali_duzeltme_fis)::text || '/' || (select count(*) from car_hareket)::text || '/' || (select count(*) from stk2_hakedis_duzeltme_talep)::text");
const mdfSay = (id) => d1("select count(*)::int from stk2_mali_duzeltme_fis where duzeltme_id = $1", [id]);
const durumu = (id) => d1("select durum from stk2_hakedis_duzeltme where id = $1", [id]);
const istekSay = (istek) => d1("select count(*)::int from stk2_hakedis_istek where istek = $1", [istek]);
const sunucuOniz = async (id, e = K.on) => { const r = await X.onizle(id, e); if (!r.ok) throw new Error("önizleme: " + kd(r)); return r.s; };

async function kur() {
  await A3.hazirla();
  MO.psql(A3.FIKS, ["-f", M42]); MO.psql(A3.FIKS, ["-f", M43]); MO.psql(A3.FIKS, ["-f", M44]);
  X = await kopyaH("hze"); c = X.c; DB = X.db;
  for (const a of Object.keys(K)) { const y = (await yetkiOku(a)) || {}; await yetkiAyarla(a, { ...y, stok: { ...(y.stok || {}), goruntuleme: true } }); }
  // H: iki satırlı kesin hakediş; 1. satırın net payı önceki kesin düzeltmeyle sıfırlandı (net 0 satır ekranda seçilemez olmalı).
  { const t1 = await X.tes(2), t2 = await X.tes(2);
    const h = await X.ac(); const s1 = await X.ekle(h, t1.kayit, 2), s2 = await X.ekle(h, t2.kayit, 2); await X.gozden(h);
    const o = await X.hOnayla(h); if (!o.ok) throw new Error("H onay: " + kd(o));
    const p = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: s1.s.satir_id, miktar: 2 }] });
    const k = await X.kesinlestir(p); if (!k.ok) throw new Error("H ön düzeltme: " + kd(k));
    F.H = { h, s1: s1.s.satir_id, s2: s2.s.satir_id }; }
  // M: Muhasebe ve Resmi defterli kesin hakedişlere birer taslak düzeltme (sunucudan; ekran yalnız gösterir).
  for (const [a, defter] of [["MU", "Muhasebe"], ["RE", "Resmi"]]) {
    const T = await X.kesinTeslim(2, [2], { defter });
    F[a] = { ...T, id: await X.hzOk({ tur: "fiyat_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, yeni_birim_ucret: 10 }] }) };
  }
  // E: aynı satıra iki taslak; biri kesinleşir → öteki bayat.
  { const T = await X.kesinTeslim(2);
    const a = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] });
    const b = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }, K.dz2);
    const k = await X.kesinlestir(a); if (!k.ok) throw new Error("E kesin: " + kd(k));
    F.E = { a, b }; }
  // T: iki kesin hakedişe bölünmüş teslim (talep + teslim türü); T2: reddedilecek talep.
  F.T = await X.kesinTeslim(2, [1, 1]);
  F.T2 = await X.kesinTeslim(2);
  // B / I / C / S: birer taslak düzeltme (kesinleştirme yolları) + hazırlama için kesin hakedişler.
  for (const a of ["B2", "B3", "I", "C", "S"]) { const T = await X.kesinTeslim(2); F[a] = { ...T, id: await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T.H[0].satir, miktar: 1 }] }) }; }
  F.B1 = await X.kesinTeslim(2);
  // Y: düzelt + onay yetkilisinin KENDİ taslağı (S-1: aynı kişi kesinleştirebilir; ekran «siz hazırladınız» / «Kendi hazırladığınız» der).
  // Taslak EKRANDAN hazırlanır: sınamanın SQL oturumu (subOf) ile ekran köprüsü (epostaUuid) aynı e-postadan farklı auth.uid türetir;
  // fikstürle açılan taslak ekran oturumunun «kendi» taslağı sayılmaz (13. koşuda böyle ölçüldü).
  F.YKT = await X.kesinTeslim(2);
  F.U = await X.kesinTeslim(2);
}

// ── ekran yardımcıları (a4o-ekran.js kalıbı) ──
const bekle = (s, ms) => s.waitForTimeout(ms);
const ac = (a, ek = {}) => ekranAc(DB, { kullanici: ekranAdi(a), adres: O.TEST_KOK + "test.html", ...ek });
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1200);
}
const sekmeVar = async (s, k) => (await s.locator(`[data-stk2-sekme="${k}"]`).count()) > 0;
const okunuyor = async (s) => (await s.locator("text=okunuyor…").count()) > 0;
async function yuklenmeBekle(s) { await bekle(s, 300); for (let i = 0; i < 80 && (await okunuyor(s)); i++) await bekle(s, 250); await bekle(s, 300); }
async function duzSekme(s) {
  await s.waitForSelector('[data-stk2-sekme="hduzelt"]', { timeout: 15000 }); await s.locator('[data-stk2-sekme="hduzelt"]').click();
  await s.waitForSelector('[data-stk2-hk="duzeltme"]', { timeout: 15000 }); await yuklenmeBekle(s);
}
const ileti = async (s, g = "duzeltme") => { const l = s.locator(`[data-stk2-hk-ileti="${g}"] [data-stk2-ileti-metin]`); return (await l.count()) ? kisa(await l.first().innerText(), 900) : ""; };
const iletiTur = async (s, g = "duzeltme") => { const l = s.locator(`[data-stk2-hk-ileti="${g}"] [data-stk2-ileti]`); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const depoOku = (s, a) => s.evaluate((a) => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })(a)) || "null"); } catch (e) { return "OKUNAMADI"; } }, a);
const DK = "stk2:hakedis-duzeltme-belirsiz";
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde, SURUM }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": SURUM },
    body: JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde, SURUM });
const kodOf = (r) => (r.durum === 200 ? "200" : ((r.govde.match(/"code"\s*:\s*"([^"]+)"/) || [])[1] || String(r.durum)));
async function sonucBekle(s, onceki, g = "duzeltme", enCok = 20000) {
  const t = Date.now();
  while (Date.now() - t < enCok) { await bekle(s, 250); const m = await ileti(s, g); if (m && m !== onceki && !(await okunuyor(s))) break; }
  await bekle(s, 900);
}
const tikla = async (s, sec, g = "duzeltme") => { const o = await ileti(s, g); await s.locator(sec).first().click(); await sonucBekle(s, o, g); };
const icTikla = (s, sec) => s.evaluate((qs) => { const b = document.querySelector(qs); if (!b) return "yok"; b.click(); return b.disabled ? "kapali" : "acik"; }, sec);
const YAZ = /\/rest\/v1\/rpc\/stk2_hakedis_duzeltme_(hazirla|kesinlestir|reddet|iptal|talep_ac|talep_reddet)\b/;
const SONUC = /\/rest\/v1\/rpc\/stk2_hakedis_duzeltme_sonuc\b/;
function izci() {
  const z = { kip: null, giden: [], sonuc: [], yanit: [] };
  z.mudahale = async (s, k) => {
    await s.route(YAZ, async (r) => {
      z.giden.push({ rpc: r.request().url().replace(/^.*\/rpc\//, "").split("?")[0], govde: r.request().postData() });
      if (z.kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (z.kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
    await s.route(SONUC, async (r) => { z.sonuc.push(r.request().postData()); return r.fallback(); });
    s.on("response", async (y) => { if (YAZ.test(y.url())) { let g = ""; try { g = await y.text(); } catch (e) { /* */ } z.yanit.push({ durum: y.status(), kod: y.status() === 200 ? "200" : ((g.match(/"code"\s*:\s*"([^"]+)"/) || [])[1] || String(y.status())) }); } });
  };
  return z;
}
const p = (g) => (JSON.parse(g || "{}").p || {});
async function dzAc(s, id) {
  for (let i = 0; i < 40 && !(await s.locator(`[data-stk2-hkz-satir="${id}"]`).count()); i++) await bekle(s, 250);
  await s.locator(`[data-stk2-hkz-satir="${id}"] [data-stk2="hkz-ac"]`).click();
  for (let i = 0; i < 60 && !(await s.locator(`[data-stk2-hkz-onizle="${id}"], [data-stk2-hkz-onizle-hata]`).count()); i++) await bekle(s, 250);
  await yuklenmeBekle(s);
}
async function oniz(s) {
  return s.evaluate(() => {
    const e = document.querySelector("[data-stk2-hkz-onizle]"); if (!e) return null;
    const g = (a) => e.getAttribute(a);
    return { id: g("data-stk2-hkz-onizle"), durum: g("data-stk2-hkz-durum"), surum: g("data-stk2-hkz-surum"), kes: g("data-stk2-hkz-kesinlestirilebilir"),
      kalemler: [...e.querySelectorAll("[data-stk2-hkz-kalem]")].map((r) => [r.getAttribute("data-stk2-hkz-kalem"), r.getAttribute("data-stk2-hkz-kalem-fark")]),
      defterler: [...e.querySelectorAll("[data-stk2-hkz-defter]")].map((r) => ({ d: r.getAttribute("data-stk2-hkz-defter"), f: r.getAttribute("data-stk2-hkz-defter-fark"), y: r.getAttribute("data-stk2-hkz-defter-yon"),
        yon: (r.querySelector("[data-stk2-hkz-yon-metni]") || {}).innerText || "",
        bakis: [...r.querySelectorAll("[data-stk2-hkz-bakis]")].map((b) => ({ b: b.getAttribute("data-stk2-hkz-bakis"), d: b.getAttribute("data-stk2-hkz-bakis-durum"), m: (b.querySelector("[data-stk2-hkz-bakiye-metni]") || {}).innerText || "" })) })),
      fisler: [...e.querySelectorAll("[data-stk2-hkz-fis]")].map((r) => ({ no: r.getAttribute("data-stk2-hkz-fis"),
        bakis: [...r.querySelectorAll("[data-stk2-hkz-bakis]")].map((b) => ({ b: b.getAttribute("data-stk2-hkz-bakis"), m: (b.querySelector("[data-stk2-hkz-bakiye-metni]") || {}).innerText || "" })) })),
      engeller: [...e.querySelectorAll("[data-stk2-hkz-engel]")].map((x) => x.getAttribute("data-stk2-hkz-engel")),
      yenidenHazirla: !!e.querySelector("[data-stk2-hkz-yeniden-hazirla]"), kaynakKutu: (e.querySelector("[data-stk2-hkz-kaynak-kutu]") || {}).innerText || "",
      kdv: (e.querySelector("[data-stk2-hkz-kdv]") || {}).innerText || "", a3Yok: !!e.querySelector("[data-stk2-hkz-a3-yok]"),
      kesinlestir: !!e.querySelector('[data-stk2="hkz-kesinlestir"]'), reddet: !!e.querySelector('[data-stk2="hkz-reddet"]'), iptal: !!e.querySelector('[data-stk2="hkz-iptal"]'),
      pencere: (e.querySelector("[data-stk2-hkz-pencere]") || { getAttribute: () => null }).getAttribute("data-stk2-hkz-pencere"),
      selectSayisi: e.querySelectorAll("select").length, metin: e.innerText };
  });
}
async function onizYenile(s, id) { await s.locator('[data-stk2="hkz-yenile"]').click(); await bekle(s, 400); for (let i = 0; i < 60 && !(await s.locator(`[data-stk2-hkz-onizle="${id}"]`).count()); i++) await bekle(s, 250); await yuklenmeBekle(s); }
async function kesinPencere(s) { await s.locator('[data-stk2="hkz-kesinlestir"]').click(); await s.waitForSelector('[data-stk2-hkz-pencere="kesin"]', { timeout: 5000 }); await bekle(s, 200); }
const kesinGonder = (s) => tikla(s, '[data-stk2="hkz-kesin-gonder"]');
async function kapatGonder(s, tur, gerekce) {
  if (!(await s.locator(`[data-stk2-hkz-pencere="${tur}"]`).count())) { await s.locator(`[data-stk2="hkz-${tur}"]`).click(); await s.waitForSelector(`[data-stk2-hkz-pencere="${tur}"]`, { timeout: 5000 }); }
  await s.locator("[data-stk2-hkz-kapat-gerekce]").fill(gerekce);
  await tikla(s, '[data-stk2="hkz-kapat-gonder"]');
}
// D2: kesin hakediş seç → satır(lar) seç → değer → gerekçe. Gönderme ayrı.
async function hazirlaDoldur(s, { tur = "miktar_eksi", h, satirlar = {}, gerekce = "" }) {
  await s.locator('[data-stk2="hkz-yeni"]').click(); await s.waitForSelector("[data-stk2-hkz-hazirla]", { timeout: 5000 });
  await s.locator(`[data-stk2-hkz-tur="${tur}"]`).click(); await bekle(s, 200);
  for (let i = 0; i < 40 && !(await s.locator("[data-stk2-hkz-kaynak]").count()); i++) await bekle(s, 250);
  await s.locator("[data-stk2-hkz-kaynak]").selectOption(h);
  for (let i = 0; i < 60 && !(await s.locator(`[data-stk2-hkz-kaynak-tablo="${h}"]`).count()); i++) await bekle(s, 250);
  for (const [sat, deg] of Object.entries(satirlar)) { await s.locator(`[data-stk2-hkz-ks-sec="${sat}"]`).check(); await s.locator(`[data-stk2-hkz-ks-deger="${sat}"]`).fill(String(deg)); }
  if (gerekce) await s.locator("[data-stk2-hkz-gerekce]").fill(gerekce);
}
const kapat = async (x) => { try { await x.tarayici.close(); } catch (e) { /* */ } try { await x.k.kapat(); } catch (e) { /* */ } };
const sayfaMetni = (s) => s.evaluate(() => document.body.innerText);

// ════════ Y — YETKİ (H4E-1) ════════
async function yGrup() {
  console.log("\n── Y — sekme görünürlüğü (gösterim) + düğmeler + doğrudan çağrılar (sunucu esas)");
  let m0 = await duzSay(); let araTemiz = true;
  const BEK = { dz: true, on: true, dzon: true, dzG: false, dzB: false, tl: false, hz: false };
  for (const a of Object.keys(BEK)) {
    const x = await ac(a); const s = x.sayfa;
    try {
      await modulAc(s);
      const sv = await sekmeVar(s, "hduzelt");
      const r = {
        hz: kodOf(await cagir(s, "stk2_hakedis_duzeltme_hazirla", { p: { istek: ist("y"), tur: "miktar_eksi", gerekce: "yetki", kalemler: [{ kaynak_satir_id: "yok", miktar: 1 }] } })),
        ks: kodOf(await cagir(s, "stk2_hakedis_duzeltme_kesinlestir", { p: { istek: ist("y"), duzeltme_id: F.MU.id, surum: -1, gorulen: {} } })),
        rd: kodOf(await cagir(s, "stk2_hakedis_duzeltme_reddet", { p: { istek: ist("y"), duzeltme_id: F.MU.id, surum: -1, gerekce: "yetki" } })),
        ls: kodOf(await cagir(s, "stk2_hakedis_duzeltme_listesi", { p_kapali: false })),
      };
      if (a === "dz") {
        await duzSekme(s); const yeni = await s.locator('[data-stk2="hkz-yeni"]').count(); await dzAc(s, F.MU.id); const o = await oniz(s);
        ok("H4E-1a yalnız düzelt (+ ücret + belge): sekme VAR, «Yeni düzeltme…» VAR; önizlemede Kesinleştir / Reddet YOK, İptal VAR; doğrudan kesinleştir / red 42501; hazırla yetkiden geçti (kaynak yok → M2450)",
          sv && yeni === 1 && o && !o.kesinlestir && !o.reddet && o.iptal && r.ks === "42501" && r.rd === "42501" && r.hz === "M2450" && r.ls === "200", `${JSON.stringify(r)} ${JSON.stringify(o && { k: o.kesinlestir, r: o.reddet, i: o.iptal })}`);
      } else if (a === "on") {
        await duzSekme(s); const yeni = await s.locator('[data-stk2="hkz-yeni"]').count(); await dzAc(s, F.MU.id); const o = await oniz(s);
        ok("H4E-1b yalnız onay (+ ücret + belge): sekme VAR, «Yeni düzeltme…» YOK; önizlemede Kesinleştir + Reddet VAR, İptal YOK; doğrudan hazırla 42501; kesinleştir / red yetkiden geçti (sürüm → M2451 / M2420 ailesi, 42501 değil)",
          sv && yeni === 0 && o && o.kesinlestir && o.reddet && !o.iptal && r.hz === "42501" && r.ks !== "42501" && r.rd !== "42501", `${JSON.stringify(r)} ${JSON.stringify(o && { k: o.kesinlestir, r: o.reddet, i: o.iptal })}`);
      } else if (a === "dzon") {
        ok("H4E-1c düzelt + onay: sekme VAR; hazırla / kesinleştir / red yetkiden geçti (hiçbiri 42501)", sv && ![r.hz, r.ks, r.rd].includes("42501"), JSON.stringify(r));
        araTemiz = (await duzSay()) === m0;   // buraya kadarki doğrudan çağrılar hiçbir şey yazmadı
        await duzSekme(s);
        await hazirlaDoldur(s, { tur: "miktar_eksi", h: F.YKT.H[0].h, satirlar: { [F.YKT.H[0].satir]: "1" }, gerekce: "Y kendi taslağı" });
        await tikla(s, '[data-stk2="hkz-hazirla-gonder"]');
        F.YK = await d1("select id from stk2_hakedis_duzeltme where gerekce = 'Y kendi taslağı'");
        await yuklenmeBekle(s); const o = await oniz(s);
        await kesinPencere(s); await kesinGonder(s);
        ok("H4E-1g düzelt + onay: KENDİ hazırladığı taslağın önizlemesinde «siz hazırladınız»; Kesinleştir VAR; ekrandan kesinleşti → TEK fiş; sonuçta «Kendi hazırladığınız düzeltmeyi kesinleştirdiniz»",
          o && /siz hazırladınız/.test(o.metin) && o.kesinlestir && (await iletiTur(s)) === "ok" && (await mdfSay(F.YK)) === 1 && (await s.locator('[data-stk2-hkz-kendi="1"]').count()) === 1, await ileti(s));
        m0 = await duzSay();   // bilinçli kesinleştirmeden sonra taban yenilenir; sonraki kullanıcıların doğrudan çağrıları buna göre ölçülür
      } else {
        ok(`H4E-1d ${a} (${{ dzG: "ücret görmeyen düzelt", dzB: "Üretim görüntülemesi olmayan düzelt", tl: "yalnız talep yetkilisi", hz: "hakediş hazırlayıcı" }[a]}): sekme YOK; liste / hazırla / kesinleştir / red 42501`,
          sv === false && Object.values(r).every((k) => k === "42501"), `${sv} ${JSON.stringify(r)}`);
      }
      ok(`H4E-1e sayfa hatası yok (${a})`, x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await kapat(x); }
  }
  ok("H4E-1f doğrudan çağrıların hiçbiri düzeltme / fiş / cari / talep yazmadı (H4E-1g'nin bilinçli kesinleştirmesi öncesi ve sonrası ayrı ölçüldü)", araTemiz && (await duzSay()) === m0, `${m0} → ${await duzSay()}`);
}

// ════════ H — HAZIRLA + ÖNİZLEME (H4E-2, H4E-3, H4E-4) ════════
async function hGrup() {
  console.log("\n── H — düzelt yetkilisi ekrandan hazırlar (m44duzelt): net 0 satır, yük, sunucu ret metni, önizleme");
  const z = izci();
  const x = await ac("dz", { mudahale: z.mudahale }); const s = x.sayfa;
  try {
    await modulAc(s); await duzSekme(s);
    await hazirlaDoldur(s, { tur: "fiyat_eksi", h: F.H.h, satirlar: { [F.H.s2]: "20" } });
    const net0 = await s.locator(`[data-stk2-hkz-ks="${F.H.s1}"]`).getAttribute("data-stk2-hkz-ks-net0");
    const net0Kapali = await s.locator(`[data-stk2-hkz-ks-sec="${F.H.s1}"]`).isDisabled();
    const gKapali = await s.locator('[data-stk2="hkz-hazirla-gonder"]').isDisabled();
    ok("H4E-2a net payı önceki kesin düzeltmeyle sıfırlanan satır gri ve seçilemez («net payı kalmadı»); gerekçesizken «Taslağı kaydet» kapalı; istek gitmedi",
      net0 === "1" && net0Kapali && gKapali && z.giden.length === 0, `${net0} ${net0Kapali} ${gKapali}`);
    await s.locator("[data-stk2-hkz-gerekce]").fill("birim ücret yanlış");
    await tikla(s, '[data-stk2="hkz-hazirla-gonder"]');
    ok("H4E-2b yanlış yönlü fiyat (fiyat eksi, yeni ücret 20 > 12,5): sunucu M2453 reddi ekranda («tür / miktar adımı / fiyat yönü»); yazma yok",
      (await iletiTur(s)) === "ret" && /fiyat yönü/.test(await ileti(s)) && z.yanit.slice(-1)[0].kod === "M2453" && (await d1("select count(*)::int from stk2_hakedis_duzeltme where gerekce = 'birim ücret yanlış'")) === 0, await ileti(s));
    await s.locator('[data-stk2="hkz-vazgec"]').first().click(); await bekle(s, 300);
    const g0 = z.giden.length;
    await hazirlaDoldur(s, { tur: "miktar_eksi", h: F.H.h, satirlar: { [F.H.s2]: "1" }, gerekce: "bir adet fazla yazılmış" });
    await tikla(s, '[data-stk2="hkz-hazirla-gonder"]');
    const gov = p(z.giden[g0] && z.giden[g0].govde);
    const yeniId = await d1("select id from stk2_hakedis_duzeltme where gerekce = 'bir adet fazla yazılmış'");
    ok("H4E-2c yükte TUTAR YOK: yalnız istek, tür, gerekçe, kalemler [{kaynak_satir_id, miktar}] (ağ kaydı); sunucu taslağı yazdı; ekran önizlemeye geçti",
      Object.keys(gov).sort().join(",") === "gerekce,istek,kalemler,tur" && esit(gov.kalemler, [{ kaynak_satir_id: F.H.s2, miktar: 1 }]) && !/tutar|fark|ucret/i.test(JSON.stringify(gov))
      && yeniId && (await s.locator(`[data-stk2-hkz-onizle="${yeniId}"]`).count()) === 1, JSON.stringify(gov));
    F.HD = yeniId;
    await yuklenmeBekle(s);
    const o = await oniz(s); const so = await sunucuOniz(yeniId, K.dz);
    const metin = await sayfaMetni(s);
    ok("H4E-3a önizleme kalemleri sunucunun net / fark değerleriyle birebir (fark −12,5); «Kesin hakediş (değişmez)» kutusu; «KDV hesaplanmıyor»; ödeme / kasa seçimi yok (önizlemede seçici yok); «ödendi» / «fazla ödeme» sayfada yok",
      o && esit(o.kalemler, so.kalemler.map((k) => [k.kaynak_satir_id, String(k.tutar_fark)])) && Number(so.kalemler[0].tutar_fark) === -12.5 && /Kesin hakediş \(değişmez\)/.test(o.kaynakKutu)
      && /KDV hesaplanmıyor/.test(o.kdv) && o.selectSayisi === 0 && !/ödendi|fazla ödeme/i.test(metin), JSON.stringify(o && { k: o.kalemler, kk: o.kaynakKutu.slice(0, 60) }));
    const def = (o.defterler || [])[0] || {};
    const sb = so.cari[0].bakiye[0];
    ok("H4E-4a cari etkisi: defter Genel, yön metni «12,50 ₺ Borç yazılacak (eksi düzeltme)» bakiye satırından AYRI; bakiye metni sunucunun bakiye_metni'yle AYNI; Genel kaynakta yalnız Genel bakışı",
      def.d === "Genel" && def.y === "Borç" && /Borç yazılacak \(eksi düzeltme\)/.test(def.yon) && def.bakis.length === 1 && def.bakis[0].b === "Genel" && def.bakis[0].m === sb.bakiye_metni,
      `${def.yon} | ${JSON.stringify(def.bakis)} | sunucu ${sb.bakiye_metni}`);
    // Sayısal: önizleme anındaki bakiye (sunucu, istemci kuralıyla aynı) − (−12,5) = sonra.
    const once = Number(await X.bakiye("Genel")); const ist0 = await X.istemci("Genel");
    const sonra = once + 12.5;
    const bek = sonra > 0 ? `Cari bakiyeye göre çalışandan alacak: ${sonra} TRY` : sonra < 0 ? `Cari bakiyeye göre çalışana borç: ${-sonra} TRY` : "Cari bakiye sıfır";
    ok("H4E-4b yön sayısal: istemci kuralı (cariBakiyeleri) bakiyesi = sunucu «once»; eksi düzeltme Borç → bakiye 12,5 ARTAR; ekran metni bu hesaba eşit",
      Math.abs(Number(ist0.TRY || 0) - once) < 1e-9 && def.bakis[0].m === bek.replace(/(\d)\.(\d)/, "$1.$2"), `istemci ${JSON.stringify(ist0)} sunucu ${once} → beklenen «${bek}» ekran «${def.bakis[0].m}»`);
    ok("H4E-3b sayfa hatası yok (dz)", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

// ════════ K — KESİNLEŞTİR + BAYAT + KAYITLI BAKİYE (H4E-7, H4E-15, H4E-4 sonrası) ════════
async function kGrup() {
  console.log("\n── K — onaylayıcı (m44onay) H'nin taslağını kesinleştirir; araya ödeme girer (bayat); kesin belgede kayıtlı bakiye");
  if (!F.HD) { ok("K-ön H grubu koşmadı — K atlandı", false); return; }
  const z = izci();
  const x = await ac("on", { mudahale: z.mudahale }); const s = x.sayfa;
  try {
    await modulAc(s); await duzSekme(s); await dzAc(s, F.HD); await kesinPencere(s);
    const pm = kisa(await s.locator('[data-stk2-hkz-pencere="kesin"]').innerText(), 600);
    ok("H4E-D4 son onay penceresi: defter Genel «Borç yazılacak», bakiye metni, «Kaynak hakediş değişmez», «KDV hesaplanmıyor», «Ödeme, kasa ya da fatura oluşturulmaz»; pencere açılınca istek gitmedi",
      /Defter Genel/.test(pm) && /Borç yazılacak/.test(pm) && /Kaynak hakediş değişmez/.test(pm) && /KDV hesaplanmıyor/.test(pm) && /Ödeme, kasa ya da fatura oluşturulmaz/.test(pm) && z.giden.length === 0, pm);
    const odeme = 5; await X.odeme(odeme);   // araya ödeme: bakiye değişir → görülen içerik bayat
    const m0 = await duzSay();
    await kesinGonder(s);
    const r1 = z.yanit.slice(-1)[0] || {};
    await yuklenmeBekle(s);
    const o1 = await oniz(s);
    ok("H4E-7a önizlemeden sonra araya ödeme girdi: Kesinleştir → M2451 («önizleme eskidi»); pencere kapandı; önizleme yeniden okundu (yeni bakiye metni); HİÇBİR ŞEY yazılmadı (düzeltme / fiş / cari / talep sayıları aynı); kendiliğinden yeniden gönderim yok",
      r1.kod === "M2451" && /önizleme eskidi/.test(await ileti(s)) && o1 && o1.pencere === null && o1.durum === "taslak" && (await duzSay()) === m0 && (await mdfSay(F.HD)) === 0 && z.giden.length === 1, `${r1.kod} ${await ileti(s)}`);
    await kesinPencere(s); await kesinGonder(s);
    const o2 = await (async () => { await yuklenmeBekle(s); return oniz(s); })();
    const mdf = await X.mdf(F.HD);
    const gov = p(z.giden[1] && z.giden[1].govde);
    ok("H4E-7b kullanıcı yeni önizlemeyi görüp yeniden onaylayınca geçti: TEK fiş, Borç 12,5, defter Genel; yük yalnız {istek, duzeltme_id, surum, gorulen}; ekranda fiş no ve «kesin»",
      (await iletiTur(s)) === "ok" && mdf.length === 1 && mdf[0].yon === "Borç" && Number(mdf[0].tutar) === 12.5 && mdf[0].defter === "Genel" && Object.keys(gov).sort().join(",") === "duzeltme_id,gorulen,istek,surum"
      && o2 && o2.durum === "kesin" && o2.fisler.length === 1 && o2.fisler[0].no === mdf[0].stk_fis_id && (await s.locator(`[data-stk2-hkz-sonuc="${mdf[0].stk_fis_id}"]`).count()) === 1, JSON.stringify({ mdf: mdf.map((m) => [m.yon, m.tutar, m.defter]), gov: Object.keys(gov) }));
    const once = Number(await X.bakiye("Genel")); const ist0 = await X.istemci("Genel");
    ok("H4E-4c kesinleşme sonrası: istemcinin cari bakiye kuralı (cariBakiyeleri, kaynak koddan) = sunucu bakiyesi; kayıtlı bakış metni o anki bakiyeye eşit",
      Math.abs(Number(ist0.TRY || 0) - once) < 1e-9 && (o2.fisler[0].bakis[0] || {}).m === (once > 0 ? `Cari bakiyeye göre çalışandan alacak: ${once} TRY` : once < 0 ? `Cari bakiyeye göre çalışana borç: ${-once} TRY` : "Cari bakiye sıfır"),
      `istemci ${JSON.stringify(ist0)} sunucu ${once} ekran ${JSON.stringify(o2.fisler[0].bakis)}`);
    const kayitli = JSON.stringify(o2.fisler[0].bakis);
    await X.odeme(7); await onizYenile(s, F.HD);
    const o3 = await oniz(s);
    ok("H4E-15 kesin belge: sonradan cari hareketi (7 TRY ödeme) girince önizleme yeniden okunsa da kayıtlı bakış metni DEĞİŞMEDİ; Kesinleştir / Reddet yok",
      o3 && JSON.stringify(o3.fisler[0].bakis) === kayitli && !o3.kesinlestir && !o3.reddet && !o3.iptal, `${kayitli} → ${JSON.stringify(o3 && o3.fisler[0].bakis)}`);
    ok("H4E-K sayfa hatası yok (on)", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

// ════════ M — DEFTER KAPSAMI (H4E-5) ════════
async function mGrup() {
  console.log("\n── M — Muhasebe kaynaklı düzeltmede iki bakış; Resmi kaynaklıda yalnız Resmi");
  const x = await ac("on"); const s = x.sayfa;
  try {
    await modulAc(s); await duzSekme(s);
    await dzAc(s, F.MU.id); const mu = await oniz(s); const smu = await sunucuOniz(F.MU.id);
    await dzAc(s, F.RE.id); const re = await oniz(s); const sre = await sunucuOniz(F.RE.id);
    const bakislar = (o) => o.defterler.map((d) => [d.d, d.y, d.bakis.map((b) => [b.b, b.m])]);
    const sunucu = (so) => so.cari.map((c) => [c.defter, c.yon, c.bakiye.map((b) => [b.bakis, b.bakiye_metni])]);
    ok("H4E-5a Muhasebe kaynaklı: defter Muhasebe, iki bakış (Genel, Resmi) AYRI satır; metinler sunucuyla aynı", mu && esit(bakislar(mu), sunucu(smu)) && esit(mu.defterler[0].bakis.map((b) => b.b), ["Genel", "Resmi"]),
      JSON.stringify(bakislar(mu)));
    ok("H4E-5b Resmi kaynaklı: yalnız Resmi bakışı; metin sunucuyla aynı", re && esit(bakislar(re), sunucu(sre)) && esit(re.defterler[0].bakis.map((b) => b.b), ["Resmi"]), JSON.stringify(bakislar(re)));
    ok("H4E-5c sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

// ════════ E — AYNI SATIRA İKİ TASLAK (H4E-8) ════════
async function eGrup() {
  console.log("\n── E — aynı satıra iki taslak: biri kesinleşti, öteki bayat");
  const x = await ac("on"); const s = x.sayfa;
  try {
    await modulAc(s); await duzSekme(s); await dzAc(s, F.E.b);
    const o = await oniz(s);
    ok("H4E-8 öteki taslak: engelde M2451, «Kesinleştir…» düğmesi YOK (çizilmedi), «iptal edip yeniden hazırlayın» bilgisi; Reddet var",
      o && o.engeller.includes("M2451") && !o.kesinlestir && o.yenidenHazirla && o.reddet && o.kes === "0", JSON.stringify(o && { e: o.engeller, k: o.kesinlestir }));
    ok("H4E-8b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

// ════════ T — TALEP + TESLİM TÜRÜ (H4E-9, H4E-10) ════════
async function tGrup() {
  console.log("\n── T — A3 İşlem geri al → M2437 → İptal talebi aç (m44talep); düzelt yetkilisi talepten hazırlar; A3 yetkisiz / yetkili onaylayıcı");
  const ur = await d1("select uretim_id from stk2_uretim_islem where id = $1", [F.T.islem]);
  const tabOz = async () => d1(`select md5(string_agg(t || ':' || n, ',' order by t)) from (select 'stk_hareket' t, count(*)::text n from stk_hareket union all select 'stk_fis', count(*)::text from stk_fis
    union all select 'car_hareket', count(*)::text from car_hareket union all select 'stk2_uretim_islem_iptal', count(*) filter (where iptal)::text from stk2_uretim_islem
    union all select 'stk2_mali_duzeltme_fis', count(*)::text from stk2_mali_duzeltme_fis union all select 'stk2_hakedis_duzeltme', count(*)::text from stk2_hakedis_duzeltme) x`);
  const z = izci();
  const x = await ac("tl", { mudahale: z.mudahale }); const s = x.sayfa;
  try {
    await modulAc(s);
    await s.locator('[data-stk2-sekme="malzeme"]').click(); await bekle(s, 800);
    await s.locator("[data-stk2-mh-uretim]").selectOption(ur); await yuklenmeBekle(s); await bekle(s, 800);
    await s.locator('[data-stk2-mh-bolum="geri"]').click(); await bekle(s, 600);
    const t0 = await tabOz();
    const oT = kisa(await s.locator("[data-stk2-ileti-metin]").first().innerText().catch(() => ""));
    await s.locator(`[data-stk2-mh-geri-al="${F.T.islem}"]`).click();
    for (let i = 0; i < 60 && !(await s.locator(`[data-stk2-hkz-geri-baglanti="${F.T.islem}"]`).count()); i++) await bekle(s, 250);
    const kutu = kisa(await s.locator(`[data-stk2-hkz-geri-baglanti="${F.T.islem}"]`).innerText().catch(() => ""), 500);
    ok("H4E-10a A3 Teslim geri al: kesin paylı teslim sunucuda M2437 ile reddedildi; ekranda «Bu teslim kesin hakedişe bağlı — düzeltme belgesi gerekir» + «İptal talebi aç»; tutar yok; hiçbir kayıt değişmedi",
      /kesin hakedişe bağlı/.test(kutu) && (await s.locator('[data-stk2="hkz-talep-ac"]').count()) === 1 && !/₺|TRY/.test(kutu) && (await tabOz()) === t0 && (await X.islemIptal(F.T.islem)) === false, kutu + " · " + oT);
    await s.locator("[data-stk2-hkz-talep-gerekce]").fill("teslim yanlış usta adına girildi");
    await tikla(s, '[data-stk2="hkz-talep-ac"]', "duzeltme-talep");
    const tl = await q("select id, durum, kaynak_hakedisler from stk2_hakedis_duzeltme_talep where islem_id = $1", [F.T.islem]);
    ok("H4E-10b «İptal talebi aç»: tek açık talep (iki kaynak hakediş); stok / fiş / cari / üretim / düzeltme tabloları DEĞİŞMEDİ; ekranda talep kimliği",
      tl.length === 1 && tl[0].durum === "acik" && tl[0].kaynak_hakedisler.length === 2 && (await tabOz()) === t0 && (await s.locator(`[data-stk2-hkz-talep-acildi="${tl[0].id}"]`).count()) === 1, await ileti(s, "duzeltme-talep"));
    F.TL = tl[0] && tl[0].id;
    const r2 = await cagir(s, "stk2_hakedis_duzeltme_talep_ac", { p: { istek: ist("t2"), islem_id: F.T.islem, gerekce: "ikinci" } });
    ok("H4E-10c aynı teslime ikinci talep → M2458 («zaten açık»)", kodOf(r2) === "M2458" && /zaten açık/.test(r2.govde), kodOf(r2));
    ok("H4E-10d sayfa hatası yok (tl)", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
  // T2 talebi (sunucudan açılır) onaylayıcı tarafından ekrandan gerekçeyle reddedilir.
  const t2 = await X.talepAc(F.T2.islem); if (!t2.ok) throw new Error("T2 talep: " + kd(t2));
  // Düzelt yetkilisi: talep satırından teslim türü taslak.
  const zd = izci();
  const xd = await ac("dz", { mudahale: zd.mudahale }); const sd = xd.sayfa;
  try {
    await modulAc(sd); await duzSekme(sd);
    const satir = sd.locator(`[data-stk2-hkz-talep="${F.TL}"]`);
    ok("H4E-10e talep düzeltme listesinde: açık, iki kaynak hakediş, tutar yok, «Düzeltme hazırla…» var", (await satir.count()) === 1 && !/₺/.test(await satir.innerText())
      && (await satir.locator('[data-stk2="hkz-talep-hazirla"]').count()) === 1, kisa(await satir.innerText().catch(() => "")));
    await satir.locator('[data-stk2="hkz-talep-hazirla"]').click(); await sd.waitForSelector(`[data-stk2-hkz-teslim="${F.T.islem}"]`, { timeout: 5000 });
    await sd.locator("[data-stk2-hkz-gerekce]").fill("teslim geri alınacak");
    await tikla(sd, '[data-stk2="hkz-hazirla-gonder"]');
    const gov = p(zd.giden[0] && zd.giden[0].govde);
    F.TD = await d1("select id from stk2_hakedis_duzeltme where islem_id = $1 and durum = 'taslak'", [F.T.islem]);
    await yuklenmeBekle(sd);
    const o = await oniz(sd);
    ok("H4E-9a talep satırından teslim türü: yük {istek, tur, islem_id, gerekce} (satır / tutar yok); taslak iki kalem (iki kesin hakediş); önizlemede teslim notu + açık talep",
      Object.keys(gov).sort().join(",") === "gerekce,islem_id,istek,tur" && gov.tur === "teslim_geri_alma" && F.TD && o && o.kalemler.length === 2
      && (await sd.locator("[data-stk2-hkz-teslim-not]").count()) === 1 && (await sd.locator('[data-stk2-hkz-acik-talep="1"]').count()) === 1, JSON.stringify(gov));
    ok("H4E-9b sayfa hatası yok (dz)", xd.hatalar.length === 0, xd.hatalar.join(" | "));
  } finally { await kapat(xd); }
  // A3 yetkisi olmayan onaylayıcı: bilgi + sunucu 42501, hiçbir şey yazılmadı. Ardından T2 talebini ekrandan reddeder.
  const zo = izci();
  const xo = await ac("on", { mudahale: zo.mudahale }); const so = xo.sayfa;
  try {
    await modulAc(so); await duzSekme(so); await dzAc(so, F.TD);
    const o = await oniz(so); const m0 = await duzSay();
    await kesinPencere(so); await kesinGonder(so);
    ok("H4E-9c A3 geri alma yetkisi OLMAYAN onaylayıcı: önizlemede bilgi («Stok silme + Teslim Al yetkiniz yok»); Kesinleştir → 42501; hiçbir şey yazılmadı; teslim geri alınmadı; talep açık",
      o && o.a3Yok && zo.yanit.slice(-1)[0].kod === "42501" && (await duzSay()) === m0 && (await X.islemIptal(F.T.islem)) === false && (await X.talep(F.TL)).durum === "acik", `${zo.yanit.map((r) => r.kod)} ${await ileti(so)}`);
    const t2id = t2.s.talep_id;
    await so.locator(`[data-stk2-hkz-talep="${t2id}"] [data-stk2="hkz-talep-reddet"]`).click();
    await so.waitForSelector('[data-stk2-hkz-pencere="talep-reddet"]', { timeout: 5000 });
    const kapali = await so.locator('[data-stk2="hkz-talep-red-gonder"]').isDisabled();
    await so.locator("[data-stk2-hkz-talep-red-gerekce]").fill("teslim doğru");
    await tikla(so, '[data-stk2="hkz-talep-red-gonder"]');
    const t2s = await X.talep(t2id);
    ok("H4E-10f talep reddi: gerekçesizken düğme kapalı; ekrandan gerekçeyle reddedildi (durum reddedildi, gerekçe kayıtlı); teslim geri alınmadı",
      kapali && t2s.durum === "reddedildi" && t2s.red_gerekce === "teslim doğru" && (await X.islemIptal(F.T2.islem)) === false && (await iletiTur(so)) === "ok", await ileti(so));
    ok("H4E-9d sayfa hatası yok (on)", xo.hatalar.length === 0, xo.hatalar.join(" | "));
  } finally { await kapat(xo); }
  // A3 yetkili onaylayıcı ekrandan kesinleştirir.
  const xt = await ac("onT"); const st = xt.sayfa;
  try {
    await modulAc(st); await duzSekme(st); await dzAc(st, F.TD); await kesinPencere(st);
    const pm = kisa(await st.locator('[data-stk2-hkz-pencere="kesin"]').innerText(), 500);
    await kesinGonder(st);
    const mdf = await X.mdf(F.TD); const tl = await X.talep(F.TL);
    ok("H4E-9e A3 yetkili onaylayıcı: pencere «Teslim de geri alınacak; karşılanacak iptal talebi: 1»; kesinleşti → İKİ fiş (iki kaynak hakediş), teslim geri alındı, talep karşılandı (karşılayan bu belge)",
      /Teslim de geri alınacak/.test(pm) && /karşılanacak iptal talebi: 1/.test(pm) && (await iletiTur(st)) === "ok" && mdf.length === 2 && new Set(mdf.map((m) => m.kaynak_hakedis_id)).size === 2
      && (await X.islemIptal(F.T.islem)) === true && tl.durum === "karsilandi" && tl.karsilayan_duzeltme_id === F.TD, `${pm.slice(0, 200)} · ${mdf.length} · ${tl.durum}`);
    ok("H4E-9f sayfa hatası yok (onT)", xt.hatalar.length === 0, xt.hatalar.join(" | "));
  } finally { await kapat(xt); }
}

// ════════ B — BELİRSİZ: yanıt kaybı / ulaşmadı / yenileme (H4E-11) ════════
async function bGrup() {
  console.log("\n── B — hazırla / kesinleştir / red / iptal: yanıt kaybı, ulaşmadı, yenileme, «Sonucu doğrula» (m44dzon: düzelt + onay + A3)");
  const z = izci();
  const x = await ac("dzon", { mudahale: z.mudahale }); const s = x.sayfa;
  const coz = () => tikla(s, '[data-stk2="hk-duzeltme-coz"]');
  try {
    await modulAc(s); await duzSekme(s);
    // B1 — HAZIRLA yanıt kaybı + yenileme + doğrula.
    await hazirlaDoldur(s, { tur: "miktar_eksi", h: F.B1.H[0].h, satirlar: { [F.B1.H[0].satir]: "1" }, gerekce: "B1 yanıt kaybı" });
    z.kip = "kayip"; await tikla(s, '[data-stk2="hkz-hazirla-gonder"]'); z.kip = null;
    const b1 = await depoOku(s, DK); const g1 = z.giden.length;
    const kilit = await s.locator('[data-stk2="hkz-yeni"]').isDisabled();
    ok("H4E-11a HAZIRLA yanıt kaybı: ileti «belirsiz»; istek + gövde saklı; şerit; «Yeni düzeltme…» kilitli; sunucu işledi: TEK taslak (aynı istek kimliği)",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.istek && (await s.locator(`[data-stk2-hk-belirsiz="duzeltme"][data-stk2-hk-belirsiz-istek="${b1.istek}"]`).count()) === 1 && kilit
      && (await d1("select count(*)::int from stk2_hakedis_duzeltme where gerekce = 'B1 yanıt kaybı'")) === 1 && (await istekSay(b1.istek)) === 1, `${g1} ${await ileti(s)}`);
    await yenile(s); await modulAc(s); await duzSekme(s);
    const bY = await depoOku(s, DK);
    ok("H4E-11b yenileme: kayıt aynen, şerit görünür, kendiliğinden gönderim YOK", bY && bY.istek === b1.istek && bY.govde === b1.govde && z.giden.length === g1 && z.sonuc.length === 0
      && (await s.locator('[data-stk2-hk-belirsiz="duzeltme"]').count()) === 1, `${z.giden.length} ${z.sonuc.length}`);
    await coz();
    ok("H4E-11c «Sonucu doğrula»: sonuç ucu okundu (işlenmiş) → ok; yeniden gönderilmedi; TEK taslak; kayıt temizlendi",
      (await iletiTur(s)) === "ok" && z.giden.length === g1 && z.sonuc.length === 1 && (await d1("select count(*)::int from stk2_hakedis_duzeltme where gerekce = 'B1 yanıt kaybı'")) === 1 && !(await depoOku(s, DK)), await ileti(s));
    // B2 — KESİNLEŞTİR ulaşmadı + doğrula (aynı istek + gövde bir kez yazar).
    await dzAc(s, F.B2.id); await kesinPencere(s);
    const gk0 = z.giden.length;
    z.kip = "kes"; await kesinGonder(s); z.kip = null;
    const b2 = await depoOku(s, DK); const gk1 = z.giden.length;
    ok("H4E-11d KESİNLEŞTİR ulaşmadı: belirsiz; kayıt saklı; sunucuda fiş YOK; istek defterinde yok", (await iletiTur(s)) === "belirsiz" && b2 && (await mdfSay(F.B2.id)) === 0 && (await istekSay(b2.istek)) === 0, await ileti(s));
    await coz();
    ok("H4E-11e «Sonucu doğrula»: istek defterinde yok → AYNI istek + AYNI gövde bir kez yazıldı; ok; TEK fiş; bütün gönderimler aynı gövde; kayıt temizlendi",
      (await iletiTur(s)) === "ok" && z.giden.length === gk1 + 1 && z.giden.slice(gk0).every((r) => r.govde === b2.govde) && (await mdfSay(F.B2.id)) === 1 && (await istekSay(b2.istek)) === 1 && !(await depoOku(s, DK)), await ileti(s));
    // B3 — RED yanıt kaybı + doğrula; B3b — İPTAL yanıt kaybı (ayrı taslak: B1'in taslağı).
    await dzAc(s, F.B3.id);
    z.kip = "kayip"; await kapatGonder(s, "reddet", "B3 yanlış"); z.kip = null;
    const b3 = await depoOku(s, DK); const g3 = z.giden.length;
    await coz();
    ok("H4E-11f RED yanıt kaybı: belirsiz → doğrula → ok, yeniden gönderilmedi; belge reddedildi (TEK istek kaydı); fiş yok",
      b3 && z.giden.length === g3 && (await iletiTur(s)) === "ok" && (await durumu(F.B3.id)) === "reddedildi" && (await istekSay(b3.istek)) === 1 && (await mdfSay(F.B3.id)) === 0 && !(await depoOku(s, DK)), await ileti(s));
    const b1id = await d1("select id from stk2_hakedis_duzeltme where gerekce = 'B1 yanıt kaybı'");
    await dzAc(s, b1id);
    z.kip = "kayip"; await kapatGonder(s, "iptal", "yeniden hazırlanacak"); z.kip = null;
    const b4 = await depoOku(s, DK); const g4 = z.giden.length;
    await coz();
    ok("H4E-11g İPTAL yanıt kaybı: belirsiz → doğrula → ok, yeniden gönderilmedi; belge iptal (TEK istek kaydı)",
      b4 && z.giden.length === g4 && (await iletiTur(s)) === "ok" && (await durumu(b1id)) === "iptal" && (await istekSay(b4.istek)) === 1 && !(await depoOku(s, DK)), await ileti(s));
    ok("H4E-11h sayfa hatası yok (dzon)", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { z.kip = null; await kapat(x); }
  // B5 — TALEP AÇ yanıt kaybı (yalnız talep yetkilisi; sonuç ucu atlanır, aynı istek + gövde yeniden gönderilir → istek defteri ilk sonucu döner).
  const T = await X.kesinTeslim(2);
  const ur = await d1("select uretim_id from stk2_uretim_islem where id = $1", [T.islem]);
  const zt = izci();
  const xt = await ac("tl", { mudahale: zt.mudahale }); const st = xt.sayfa;
  try {
    await modulAc(st); await st.locator('[data-stk2-sekme="malzeme"]').click(); await bekle(st, 800);
    await st.locator("[data-stk2-mh-uretim]").selectOption(ur); await yuklenmeBekle(st); await bekle(st, 800);
    await st.locator('[data-stk2-mh-bolum="geri"]').click(); await bekle(st, 600);
    await st.locator(`[data-stk2-mh-geri-al="${T.islem}"]`).click();
    for (let i = 0; i < 60 && !(await st.locator(`[data-stk2-hkz-geri-baglanti="${T.islem}"]`).count()); i++) await bekle(st, 250);
    await st.locator("[data-stk2-hkz-talep-gerekce]").fill("B5 talep");
    zt.kip = "kayip"; await tikla(st, '[data-stk2="hkz-talep-ac"]', "duzeltme-talep"); zt.kip = null;
    const k5 = await depoOku(st, DK); const g5 = zt.giden.length;
    ok("H4E-11i TALEP AÇ yanıt kaybı: belirsiz; kayıt saklı; sunucuda TEK talep", (await iletiTur(st, "duzeltme-talep")) === "belirsiz" && k5 && (await d1("select count(*)::int from stk2_hakedis_duzeltme_talep where islem_id = $1", [T.islem])) === 1,
      await ileti(st, "duzeltme-talep"));
    await tikla(st, '[data-stk2="hk-duzeltme-talep-coz"]', "duzeltme-talep");
    ok("H4E-11j talep «Sonucu doğrula» (talep yetkilisi sonuç ucunu çağıramaz — seçim): sonuç ucu ÇAĞRILMADI; AYNI istek + gövde yeniden gönderildi, sunucu ilk sonucu döndürdü → ok; hâlâ TEK talep; kayıt temizlendi",
      (await iletiTur(st, "duzeltme-talep")) === "ok" && zt.sonuc.length === 0 && zt.giden.length === g5 + 1 && zt.giden.every((r) => r.govde === k5.govde)
      && (await d1("select count(*)::int from stk2_hakedis_duzeltme_talep where islem_id = $1", [T.islem])) === 1 && (await istekSay(k5.istek)) === 1 && !(await depoOku(st, DK)), await ileti(st, "duzeltme-talep"));
    ok("H4E-11k sayfa hatası yok (tl)", xt.hatalar.length === 0, xt.hatalar.join(" | "));
  } finally { zt.kip = null; await kapat(xt); }
}

// ════════ I — İKİ CİHAZ (H4E-12) ════════
async function iGrup() {
  console.log("\n── I — iki onaylayıcı (m44onay, m44onay2) aynı taslağı aynı anda kesinleştirir");
  const za = izci(), zb = izci();
  const xa = await ac("on", { mudahale: za.mudahale }); const xb = await ac("on2", { mudahale: zb.mudahale });
  const A = xa.sayfa, B = xb.sayfa;
  try {
    for (const s of [A, B]) { await modulAc(s); await duzSekme(s); await dzAc(s, F.I.id); await kesinPencere(s); }
    const oa = await ileti(A), ob = await ileti(B);
    await Promise.all([A.locator('[data-stk2="hkz-kesin-gonder"]').click(), B.locator('[data-stk2="hkz-kesin-gonder"]').click()]);
    await Promise.all([sonucBekle(A, oa), sonucBekle(B, ob)]);
    const ta = await iletiTur(A), tb = await iletiTur(B);
    const kodlar = [...za.yanit, ...zb.yanit].map((r) => r.kod).sort();
    ok("H4E-12 iki cihaz aynı anda: biri ok, öteki ret (M2450 taslak değil / M2451 — sunucu kilidi); TEK fiş; ikisi de birer kez gönderdi",
      [ta, tb].sort().join(",") === "ok,ret" && kodlar.includes("200") && (kodlar.includes("M2450") || kodlar.includes("M2451")) && (await mdfSay(F.I.id)) === 1 && za.giden.length === 1 && zb.giden.length === 1,
      `${ta}/${tb} ${kodlar} · A: ${await ileti(A)} · B: ${await ileti(B)}`);
    const kaybeden = ta === "ret" ? A : B; await yuklenmeBekle(kaybeden); const o = await oniz(kaybeden);
    ok("H4E-12b kaybeden ekran önizlemeyi yeniden okudu: «kesin», pencere kapandı, Kesinleştir yok; belirsiz kayıt yok", o && o.durum === "kesin" && o.pencere === null && !o.kesinlestir && !(await depoOku(kaybeden, DK)),
      JSON.stringify(o && { d: o.durum, p: o.pencere }));
    ok("H4E-12c sayfa hatası yok", xa.hatalar.length === 0 && xb.hatalar.length === 0, [...xa.hatalar, ...xb.hatalar].join(" | "));
  } finally { await kapat(xa); await kapat(xb); }
}

// ════════ C — ÇEVRİMDIŞI (H4E-13) ════════
async function cGrup() {
  console.log("\n── C — çevrimdışı: hiçbir yazma ve «Sonucu doğrula» gönderilmez (m44dzon, uygulama kilidi açık)");
  const z = izci();
  const x = await ac("dzon", { mudahale: z.mudahale, kilit: true }); const s = x.sayfa; const ctx = s.context();
  const kilitVar = async () => (await s.locator("[data-cevrimdisi-kilit]").count()) > 0;
  const kilitBekle = async (v) => { for (let n = 0; n < 60 && (await kilitVar()) !== v; n++) await bekle(s, 250); return (await kilitVar()) === v; };
  try {
    await modulAc(s); await duzSekme(s); await dzAc(s, F.C.id); await kesinPencere(s);
    await ctx.setOffline(true); const k1 = await kilitBekle(true); await bekle(s, 500);
    const dk = await icTikla(s, '[data-stk2="hkz-kesin-gonder"]'); await bekle(s, 1000);
    ok("H4E-13a çevrimdışı: uygulama kilidi indi; şerit «bağlantı yok»; Kesinleştir kapalı, tetiklense de İSTEK GİTMEDİ; belirsiz kayıt yok; fiş yok",
      k1 && (await s.locator('[data-stk2-hk-cevrimdisi="duzeltme"]').count()) === 1 && dk === "kapali" && z.giden.length === 0 && !(await depoOku(s, DK)) && (await mdfSay(F.C.id)) === 0, `${k1} ${dk}`);
    await ctx.setOffline(false); await kilitBekle(false); await bekle(s, 800);
    if (!(await s.locator('[data-stk2-hkz-pencere="kesin"]').count())) await kesinPencere(s);
    z.kip = "kes"; await kesinGonder(s); z.kip = null;
    const kb = await depoOku(s, DK); const g1 = z.giden.length;
    await ctx.setOffline(true); await kilitBekle(true); await bekle(s, 500);
    const dc = await icTikla(s, '[data-stk2="hk-duzeltme-coz"]'); await bekle(s, 1000);
    ok("H4E-13b belirsiz kayıt varken çevrimdışı: «Sonucu doğrula» kapalı; tetiklense de yazma ya da sonuç okuması yok; kayıt aynen",
      kb && dc === "kapali" && z.giden.length === g1 && z.sonuc.length === 0 && (await depoOku(s, DK)).istek === kb.istek, `${dc}`);
    await ctx.setOffline(false); await kilitBekle(false); await bekle(s, 800);
    await tikla(s, '[data-stk2="hk-duzeltme-coz"]');
    ok("H4E-13c bağlantı dönünce «Sonucu doğrula»: aynı kimlikle bir kez yazdı → ok; TEK fiş", (await iletiTur(s)) === "ok" && (await mdfSay(F.C.id)) === 1 && z.giden.every((r) => r.govde === kb.govde) && !(await depoOku(s, DK)), await ileti(s));
    ok("H4E-13d sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { z.kip = null; try { await ctx.setOffline(false); } catch (e) { /* */ } await kapat(x); }
}

// ════════ S — KULLANICI DEĞİŞİMİ (H4E-14) ════════
async function sGrup() {
  console.log("\n── S — ortak cihaz: m44onay'ın belirsiz kesinleştirmesi m44onay2'ye gösterilmez / gönderilmez");
  const z = izci();
  const x = await ac("on", { mudahale: z.mudahale }); const s = x.sayfa;
  const cikisGiris = async (a) => {
    await s.evaluate(() => { const b = document.querySelector('[title="Çıkış Yap"]'); if (b) b.click(); });
    await bekle(s, 2500);
    const formVar = (await s.locator('input[type="password"]:visible').count()) > 0;
    await girisYap(s, ekranAdi(a)); await bekle(s, 1500);
    return formVar;
  };
  try {
    await modulAc(s); await duzSekme(s); await dzAc(s, F.S.id); await kesinPencere(s);
    z.kip = "kes"; await kesinGonder(s); z.kip = null;
    const ka = await depoOku(s, DK); const g0 = z.giden.length, sn0 = z.sonuc.length;
    ok("H4E-14a m44onay: ulaşmayan kesinleştirme → belirsiz kayıt onun kovasında; fiş yok", ka && (await iletiTur(s)) === "belirsiz" && (await mdfSay(F.S.id)) === 0, await ileti(s));
    const form = await cikisGiris("on2");
    await modulAc(s); await duzSekme(s);
    const govde = await sayfaMetni(s); const kb = await depoOku(s, DK);
    const yeniKilit = await s.locator('[data-stk2="hkz-yeni"]').count();
    await dzAc(s, F.S.id); const o = await oniz(s);
    ok("H4E-14b aynı cihazda m44onay2: öteki kullanıcının kaydı (istek kimliği) GÖSTERİLMEDİ, şerit yok, kendi kovası boş; açılışta yazma / sonuç isteği gitmedi; kendi ekranı kilitsiz (Kesinleştir açık)",
      form && !govde.includes(ka.istek) && (await s.locator('[data-stk2-hk-belirsiz="duzeltme"]').count()) === 0 && !kb && z.giden.length === g0 && z.sonuc.length === sn0 && yeniKilit === 0
      && o && o.kesinlestir && !(await s.locator('[data-stk2="hkz-kesinlestir"]').isDisabled()), `form ${form} kb ${JSON.stringify(kb)}`);
    await cikisGiris("on"); await modulAc(s); await duzSekme(s);
    const ka2 = await depoOku(s, DK);
    await tikla(s, '[data-stk2="hk-duzeltme-coz"]');
    ok("H4E-14c m44onay'a dönüş: kayıt aynen; «Sonucu doğrula» AYNI istek + gövdeyle bir kez yazdı → ok; TEK fiş",
      ka2 && ka2.istek === ka.istek && (await iletiTur(s)) === "ok" && z.giden.length === g0 + 1 && z.giden.every((r) => r.govde === ka.govde) && (await mdfSay(F.S.id)) === 1 && !(await depoOku(s, DK)), await ileti(s));
    ok("H4E-14d sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

// ════════ U — HESAPLANAMIYOR (H4E-6) — en sonda: carinin bakiyesine kalıcı USD satırı ekler ════════
async function uGrup() {
  console.log("\n── U — TRY dışı bakiye: bakış «hesaplanamıyor», rakam yok; düzeltme yine kesinleşir");
  const id = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: F.U.H[0].satir, miktar: 1 }] });
  await X.cariSatir({ yon: "Borç", tutar: 40, pb: "USD" });
  const x = await ac("onT"); const s = x.sayfa;
  try {
    await modulAc(s); await duzSekme(s); await dzAc(s, id);
    const o = await oniz(s); const b = ((o && o.defterler[0]) || { bakis: [] }).bakis[0] || {};
    ok("H4E-6a bakış «hesaplanamiyor»: metin «Bu kapsamda bakiye hesaplanamıyor: …», RAKAM YOK; yön satırı (Borç yazılacak) ayrı ve tutarlı; Kesinleştir düğmesi VAR",
      b.d === "hesaplanamiyor" && /^Bu kapsamda bakiye hesaplanamıyor: /.test(b.m) && !/\d/.test(b.m) && /Borç yazılacak/.test(o.defterler[0].yon) && o.kesinlestir && o.kes === "1", JSON.stringify(b));
    await kesinPencere(s); await kesinGonder(s);
    const mdf = await X.mdf(id);
    ok("H4E-6b kesinleşti: TEK fiş, Borç 12,5 TRY, defter Genel (bakiyenin hesaplanamaması fişi değiştirmedi); kayıtlı bakış da «hesaplanamıyor»",
      (await iletiTur(s)) === "ok" && mdf.length === 1 && mdf[0].yon === "Borç" && Number(mdf[0].tutar) === 12.5 && mdf[0].defter === "Genel" && (mdf[0].bakiye || [])[0] && mdf[0].bakiye[0].durum === "hesaplanamiyor",
      JSON.stringify(mdf.map((m) => [m.yon, m.tutar, m.defter, m.bakiye])));
    ok("H4E-6c sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

(async () => {
  const bas = Date.now();
  console.log(`A4-4E ekran sınaması (Hakediş düzeltme + talep) — gruplar ${SECIM.join(",")}; şablon ${process.env.M2_SABLON || "den210"}`);
  try {
    await kur();
    const G = { Y: yGrup, H: hGrup, K: kGrup, M: mGrup, E: eGrup, T: tGrup, B: bGrup, I: iGrup, C: cGrup, S: sGrup, U: uGrup };
    for (const g of SECIM) if (G[g]) await G[g]();
    const dv = await q("select * from stk2_a4d_denetim_v"), d2 = await q("select * from stk2_mali_denetim_v"), d3 = await q("select * from stk2_a4h_denetim_v");
    const tz = await A3.temizMi(c);
    ok("H4E-SON düzeltme + mali + hakediş denetim görünümleri 0 satır; A1–A3 denetimleri temiz", !dv.length && !d2.length && !d3.length && tz.temiz,
      `${JSON.stringify(dv).slice(0, 200)} ${JSON.stringify(d2).slice(0, 150)} ${JSON.stringify(d3).slice(0, 150)} ${tz.temiz ? "" : tz.d.slice(0, 200)}`);
  } catch (e) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", e && e.stack ? e.stack.split("\n").slice(0, 6).join(" | ") : e); }
  finally { if (c) await c.end().catch(() => {}); if (!process.env.A4E_TUT) A3.temizle(); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗ (${Math.round((Date.now() - bas) / 1000)} sn)${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
