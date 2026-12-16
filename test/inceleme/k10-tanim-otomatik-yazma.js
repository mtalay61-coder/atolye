#!/usr/bin/env node
// K10 — BOŞ / HATALI BULUT OKUMASINDAN SONRA OTOMATİK TANIMLAR YAZMASI (16 Aralık; YALNIZ YEREL — canlıya bağlanmaz).
// Kullanıcı: "boş/hatalı okuma sonrasında otomatik gönderilen yükü ve sunucudaki önce/sonra içeriği karşılaştır. Kullanıcılar, yetkiler,
// fiyat/ücretler ve yeni tanımlar korunmalı; eski yerel kopya güncel sunucuyu ezmemeli. Güncel sunucu tabanı doğrulanamıyorsa otomatik
// Tanımlar yazması beklesin. Kullanıcının bekleyen değişikliği korunup incelemeye alınsın; başarı gösterilmesin."
// DÜZEN (k9 ile aynı altyapı): çeşit başına den210_m70a şablonundan ayrı veritabanı; gerçek PG köprüsü; https test kökeni; tek tarayıcı =
// ESKİ CİHAZ. Hazırlık: g7yon (Yönetici) girer, kayıtlı oturum gerçek akışla kurulur (k9 P-BOS-O), cihazın yerel Tanımlar kopyası = S0.
// Sonra "BAŞKA CİHAZ" sunucuyu SQL ile S1'e getirir: yeni kullanıcı (k10-n), g7hic'e cari kaydetme yetkisi, ara proses ücreti 12→15,
// fiyat grubu marjı 10→20, yeni renk (r-k10). Eski cihaz yeniden açılır:
//   T-BOS   TÜM okumalar 200 [] (taklit, seçim) — yazmalar gerçek PG'ye gider.
//   T-HATA  TÜM okumalar 500.
//   T-BEK   S1'den ÖNCE kullanıcı Tanımlar'da değişiklik yapar (yeni renk r-kul), tanım yazması düşer → bekleyen defter (+ saklı taban);
//           sonra S1, sonra boş okumalı açılış.
// Her çeşitte iki ölçüm: (A) açılışta (okumalar bozukken) giden Tanımlar yazmaları (yük özeti) + sunucu içeriği S1'e göre;
// (B) İYİLEŞME: okumalar normale döner, `online` olayı → bekleyen yeniden gönderim; sunucu içeriği + defter / inceleme.
// Kullanım: cd test && node derle.js && node paket-test.js && [TEST_HTML=<başka test.html>] node inceleme/k10-tanim-otomatik-yazma.js [çeşit...]
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");

const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K10_SABLON || "den210_m70a";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz) => Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }]));
const K = {
  yon: { id: "k10-y", ad: "K10 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS), bulutHesabi: true },
  hic: { id: "k10-h", ad: "K10 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis"]), bulutHesabi: true },
};
const YENI_K = { id: "k10-n", ad: "K10 Yeni Kullanıcı", kullaniciAdi: "g7yeni", eposta: "g7yeni@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok"]), bulutHesabi: true };
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

// Tanımlar içeriğinin ölçülen özeti (sunucu ya da yük): korunması istenen beş alan + giriş ayarı.
const OZET_SQL = `select json_build_object(
  'kullanicilar', (select coalesce(json_agg(x->>'id' order by x->>'id'), '[]') from jsonb_array_elements(veri->'kullanicilar') x),
  'hicCariKaydet', veri #> '{kullanicilar}' @? '$[*] ? (@.id == "k10-h" && @.yetkiler.cari.kaydetme == true)',
  'apUcret', (select x->'ucret' from jsonb_array_elements(coalesce(veri->'araProsesler','[]')) x where x->>'id'='ap1'),
  'fgMarj', (select x->'marj' from jsonb_array_elements(coalesce(veri->'fiyatGruplari','[]')) x where x->>'id'='fg1'),
  'renkler', (select coalesce(json_agg(x->>'id' order by x->>'id'), '[]') from jsonb_array_elements(coalesce(veri->'renkler','[]')) x),
  'girisAktifMi', veri->'girisAktifMi') from public.tanimlar where id='tekil'`;
const yukOzeti = (v) => {
  if (!v || typeof v !== "object") return null;
  const ids = (a) => (Array.isArray(a) ? a.map((x) => x && x.id).filter(Boolean).sort() : []);
  const hic = (v.kullanicilar || []).find((x) => x && x.id === "k10-h");
  const ap = (v.araProsesler || []).find((x) => x && x.id === "ap1");
  const fg = (v.fiyatGruplari || []).find((x) => x && x.id === "fg1");
  return { kullanicilar: ids(v.kullanicilar), hicCariKaydet: !!(hic && hic.yetkiler && hic.yetkiler.cari && hic.yetkiler.cari.kaydetme === true),
    apUcret: ap ? (ap.ucret === undefined ? "yok" : ap.ucret) : null, fgMarj: fg ? (fg.marj === undefined ? "yok" : fg.marj) : null,
    renkler: ids(v.renkler), girisAktifMi: v.girisAktifMi };
};

function dbKur(ad) {
  const db = `k10_${ad.replace(/-/g, "_").toLowerCase()}_${process.pid}`;
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${SABLON}`)}`);
  const sql = (q) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
  // S0: iki kullanıcı, giriş açık, bir ara proses (ücret 12) ve bir fiyat grubu (marj 10).
  sql(`update public.tanimlar set veri = veri || ${tirnak(JSON.stringify({ kullanicilar: Object.values(K), girisAktifMi: true,
    araProsesler: [{ id: "ap1", ad: "K10 Boya", ucret: 12 }], fiyatGruplari: [{ id: "fg1", ad: "K10 Grup", marj: 10 }] }))}::jsonb where id='tekil'`);
  const ozet = () => JSON.parse(sql(OZET_SQL));
  const md5 = () => sql(`select md5(veri::text) || ' s' || surum from public.tanimlar where id='tekil'`);
  return { db, sql, ozet, md5, sil: () => { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ } } };
}

// BAŞKA CİHAZ: sunucu S0 → S1 (doğrudan SQL; tetikleyiciler sürümü artırır).
function sunucuyuDegistir(d) {
  d.sql(`update public.tanimlar set veri =
    jsonb_set(jsonb_set(jsonb_set(jsonb_set(veri,
      '{kullanicilar}', (select jsonb_agg(case when x->>'id'='k10-h' then jsonb_set(x, '{yetkiler,cari,kaydetme}', 'true') else x end) from jsonb_array_elements(veri->'kullanicilar') x) || ${tirnak(JSON.stringify([YENI_K]))}::jsonb),
      '{araProsesler}', '[{"id":"ap1","ad":"K10 Boya","ucret":15}]'),
      '{fiyatGruplari}', '[{"id":"fg1","ad":"K10 Grup","marj":20}]'),
      '{renkler}', (veri->'renkler') || '[{"id":"r-k10","ad":"K10 Yeni Renk","barkodKodu":"71"}]')
    where id='tekil'`);
}

async function cihaz(db) {
  const k = kopruKur({ veritabani: db });
  const ag = { bos: null, tanimDusur: false, yazmalar: [] };   // bos: null | "hepsi" (200 []) | "hata" (500)
  const jetonlu = (q) => /^Bearer yerel-test:/.test(q.headers().authorization || "");
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      await s.route(/\/rest\/v1\//, async (r) => {
        const q = r.request();
        if (q.method() === "GET" || q.method() === "HEAD") {
          if (ag.bos === "hepsi") return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
          if (ag.bos === "hata") return r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "k10 sunucu hatası" }) });
          return r.fallback();
        }
        if (ag.tanimDusur && /\/rest\/v1\/tanimlar/.test(q.url())) return r.abort("internetdisconnected");
        return r.fallback();
      });
      s.on("response", async (y) => { const q = y.request(); const u = q.url();
        if (!/\/rest\/v1\/tanimlar/.test(u) || q.method() === "GET" || q.method() === "HEAD") return;
        let govde = null; try { govde = JSON.parse(q.postData() || "null"); } catch (e) { /* */ }
        const veri = Array.isArray(govde) ? (govde[0] && govde[0].veri) : (govde && govde.veri);
        // kosul: PATCH için sürüm koşulu; POST için Prefer çözümü (932: ilk oluşturma `resolution=ignore-duplicates` = mevcut kaydı değiştirmez).
        const cozum = ((q.headers().prefer || "").match(/resolution=[a-z-]+/) || [])[0];
        ag.yazmalar.push({ yontem: q.method(), kosul: /surum=eq\./.test(u) ? "surum" : (cozum || "yok"), durum: y.status(), jeton: jetonlu(q), yuk: yukOzeti(veri) }); });
    } });
  // Yanıtı hiç gelmeyen Tanımlar yazmaları da kaydedilir (yalnız `response` dinlenirse düşen istek görünmez).
  sayfa.on("requestfailed", (q) => { if (/\/rest\/v1\/tanimlar/.test(q.url()) && q.method() !== "GET" && q.method() !== "HEAD")
    ag.yazmalar.push({ yontem: q.method(), kosul: ((q.headers().prefer || "").match(/resolution=[a-z-]+/) || ["yok"])[0], durum: "düştü " + ((q.failure() && q.failure().errorText) || ""), jeton: jetonlu(q), yuk: null }); });
  const konsol = []; sayfa.on("console", (m) => { const t = m.text(); if (/Tanımlar|tanimlar/.test(t)) konsol.push(t.slice(0, 200)); });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return Date.now() - t0; await sayfa.waitForTimeout(150); } return -1; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const gir = async (kk) => {
    await basla();
    if ((await bekle(sifreGorunur, 20000)) < 0) return "giriş ekranı yok";
    await sayfa.locator('input:not([type="password"]):visible').first().fill(kk.kullaniciAdi);
    await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
    await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
    for (let i = 0; i < 4 && (await bekle(menuVar, 15000)) < 0; i++) await basla();
    await sayfa.waitForTimeout(3000);
    return (await menuVar()) ? "hazir" : "zaman";
  };
  const durum = () => sayfa.evaluate(async () => {
    let yazma = []; try { yazma = Object.entries(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")).map(([a, v]) => `${a}${v && v.inceleme ? " (inceleme" + (v.kod ? " " + v.kod : "") + ")" : ""}`); } catch (e) { yazma = ["okunamadı"]; }
    let inceleme = null; try { inceleme = Object.keys((window.__erp && window.__erp.incelemeOku && window.__erp.incelemeOku()) || {}); } catch (e) { inceleme = "okunamadı"; }
    let yerel = null; try { const o = await window.storage.get("tanimlar:data"); yerel = o && o.value ? JSON.parse(o.value) : null; } catch (e) { /* */ }
    const metin = document.body.innerText.replace(/\s+/g, " ");
    return { yazma, inceleme, yerel, basari: /Tanımlar.{0,40}(kaydedildi|yazıldı|gönderildi)/i.test(metin), serit: (metin.match(/Tanımlar[^.]{0,120}(çakış|bekletil|doğrulan|inceleme)[^.]{0,80}/i) || [""])[0].slice(0, 200) };
  }).then((x) => ({ ...x, yerel: yukOzeti(x.yerel) }));
  return { k, tarayici, sayfa, ag, hatalar, konsol, gir, basla, durum, menuVar, sifreGorunur, bekle };
}

async function hazirlik(c, d) {
  k_("HAZIRLIK g7yon girdi (bulut ön giriş)", await c.gir(K.yon), "hazir");
  // Kayıtlı oturum (k9 P-BOS-O ile aynı gerçek akış): jetonla yenileme → yerel giriş ekranı → giriş (`oturum:aktif`).
  await c.sayfa.reload(); await c.basla();
  await c.bekle(async () => (await c.sifreGorunur()) || (await c.menuVar()), 25000);
  if (!(await c.menuVar())) k_("HAZIRLIK kayıtlı oturum kuruldu", await c.gir(K.yon), "hazir");
  await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
  await c.sayfa.waitForTimeout(5000);
  const s0 = await c.durum();
  not(`     hazırlık: yerel Tanımlar ${JSON.stringify(s0.yerel)} · defter ${JSON.stringify(s0.yazma)} · sunucu ${JSON.stringify(d.ozet())}`);
  k_("HAZIRLIK yerel kopya = S0 (ücret 12, marj 10, yeni kullanıcı yok)", s0.yerel && [s0.yerel.apUcret, s0.yerel.fgMarj, s0.yerel.kullanicilar.includes("k10-n")], [12, 10, false]);
}

const S1_BEKLENEN = { kullanicilar: ["k10-h", "k10-n", "k10-y"], hicCariKaydet: true, apUcret: 15, fgMarj: 20 };
const korundu = (oz) => ({ kullanicilar: oz.kullanicilar, hicCariKaydet: oz.hicCariKaydet, apUcret: oz.apUcret, fgMarj: oz.fgMarj, yeniRenk: oz.renkler.includes("r-k10"), girisAktifMi: oz.girisAktifMi });
const KORUNDU_BEKLENEN = { ...S1_BEKLENEN, yeniRenk: true, girisAktifMi: true };

async function olc(ad, c, d, kip, { kullaniciRengi } = {}) {
  sunucuyuDegistir(d);
  const s1 = d.ozet(); const s1md5 = d.md5();
  not(`     ${ad} · S1 (başka cihaz) ${JSON.stringify(s1)} · ${s1md5}`);
  // (A) AÇILIŞ — okumalar bozuk, yazmalar gerçek.
  c.ag.yazmalar.length = 0; c.ag.bos = kip;
  await c.sayfa.reload(); await c.basla();
  await c.bekle(async () => (await c.sifreGorunur()) || (await c.menuVar()), 25000);
  await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
  await c.sayfa.waitForTimeout(8000);
  const yA = c.ag.yazmalar.splice(0); const dA = await c.durum(); const sA = d.ozet(); const mA = d.md5();
  not(`     ${ad} · (A) açılış: menü ${await c.menuVar()} · Tanımlar yazmaları ${JSON.stringify(yA)}`);
  not(`     ${ad} · (A) sunucu ${JSON.stringify(sA)} · ${mA} · defter ${JSON.stringify(dA.yazma)} · inceleme ${JSON.stringify(dA.inceleme)} · başarı iletisi ${dA.basari} · şerit ${JSON.stringify(dA.serit)}`);
  k_(`${ad} (A) okumalar bozukken sunucuya KABUL edilen Tanımlar yazması yok`, yA.filter((x) => x.durum < 300).map((x) => `${x.yontem} ${x.kosul}`), []);
  k_(`${ad} (A) sunucu Tanımlar içeriği = S1 (md5)`, mA === s1md5, true);
  k_(`${ad} (A) kullanıcı / yetki / ücret / marj / yeni tanım korundu`, korundu(sA), KORUNDU_BEKLENEN);
  // (B) İYİLEŞME — okumalar normal; bekleyen yeniden gönderim.
  c.ag.yazmalar.length = 0; c.ag.bos = null;
  await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
  await c.sayfa.waitForTimeout(10000);
  const yB = c.ag.yazmalar.splice(0); const dB = await c.durum(); const sB = d.ozet();
  not(`     ${ad} · (B) iyileşme: Tanımlar yazmaları ${JSON.stringify(yB)}`);
  not(`     ${ad} · (B) sunucu ${JSON.stringify(sB)} · defter ${JSON.stringify(dB.yazma)} · inceleme ${JSON.stringify(dB.inceleme)} · yerel ${JSON.stringify(dB.yerel)} · başarı iletisi ${dB.basari} · şerit ${JSON.stringify(dB.serit)}`);
  k_(`${ad} (B) iyileşmeden sonra kullanıcı / yetki / ücret / marj / yeni tanım korundu`, korundu(sB), KORUNDU_BEKLENEN);
  if (kullaniciRengi) {
    const sunucuda = sB.renkler.includes("r-kul");
    const bekliyor = dB.yazma.some((x) => /^tanimlar:data/.test(x));
    not(`     ${ad} · kullanıcı değişikliği (r-kul): sunucuda ${sunucuda} · defterde ${bekliyor} · yerel kopyada ${!!(dB.yerel && dB.yerel.renkler.includes("r-kul"))}`);
    k_(`${ad} (B) kullanıcının bekleyen değişikliği KAYBOLMADI (sunucuda ya da defterde)`, sunucuda || bekliyor, true);
    k_(`${ad} (A) kullanıcının değişikliği taban doğrulanmadan sunucuya YAZILMADI`, sA.renkler.includes("r-kul"), false);
  }
  // (C) KULLANICI KARARI — şeritte "Sunucuyla yeniden karşılaştır" (1.744.931). Sunucu artık okunuyor: eski kopya yine EZMEMELİ
  // (ortak öğedeki farklar çakışma olarak sorulmalı), kullanıcının değişikliği kaybolmamalı. Düğme yoksa (930) ölçülmedi.
  let yC = [];
  const dugme = c.sayfa.locator("[data-tanim-taban-karsilastir]");
  if (await dugme.count()) {
    c.ag.yazmalar.length = 0;
    await dugme.first().click();
    await c.sayfa.waitForTimeout(8000);
    yC = c.ag.yazmalar.splice(0); const dC = await c.durum(); const sC = d.ozet();
    not(`     ${ad} · (C) "Sunucuyla yeniden karşılaştır": Tanımlar yazmaları ${JSON.stringify(yC)}`);
    not(`     ${ad} · (C) sunucu ${JSON.stringify(sC)} · defter ${JSON.stringify(dC.yazma)} · inceleme ${JSON.stringify(dC.inceleme)} · başarı iletisi ${dC.basari} · şerit ${JSON.stringify(dC.serit)}`);
    k_(`${ad} (C) karar sonrası kullanıcı / yetki / ücret / marj / yeni tanım korundu`, korundu(sC), KORUNDU_BEKLENEN);
    k_(`${ad} (C) karar sonrası değişiklik başarı gösterilmeden incelemede (çakışma) ya da sunucuda`, dC.inceleme.includes("tanimlar") || yC.some((x) => x.durum < 300), true);
    if (kullaniciRengi) k_(`${ad} (C) kullanıcının değişikliği (r-kul) kaybolmadı`, sC.renkler.includes("r-kul") || dC.yazma.some((x) => /^tanimlar:data/.test(x)), true);
  } else not(`     ${ad} · (C) "Sunucuyla yeniden karşılaştır" düğmesi yok — ölçülmedi`);
  return { A: yA.map((x) => `${x.yontem}/${x.kosul} ${x.durum}`), B: yB.map((x) => `${x.yontem}/${x.kosul} ${x.durum}`), C: yC.map((x) => `${x.yontem}/${x.kosul} ${x.durum}`) };
}

// YENİ CİHAZ (932 dar koruma): sunucu S1'deyken HİÇ yerel kopyası olmayan tarayıcı; tüm okumalar 200 [] (taklit, seçim) — "satır yok"
// görünür. Oturum `supabaseGiris` ile açılır (gerçek kimlik akışı; giriş ekranı yerel kullanıcı listesi olmadan açılamaz). Kullanıcı
// yeni bir renk ekler (030 `tekilYaz`). 931'de bu yol merge-duplicates ile sunucudaki S1'i yeni cihazın kopyasıyla DEĞİŞTİRİYORDU (k10
// 931b ölçümü, tarihsel gözlem); 932'de ilk oluşturma koşullu (ignore-duplicates) olmalı: sunucu S1 aynen kalır, değişiklik defterde bekler.
async function yeniCihaz(c, d) {
  sunucuyuDegistir(d);
  const s1md5 = d.md5();
  not(`     T-YENI · S1 (başka cihaz) ${JSON.stringify(d.ozet())} · ${s1md5}`);
  c.ag.bos = "hepsi"; c.ag.yazmalar.length = 0;
  await c.basla();
  await c.bekle(async () => (await c.sifreGorunur()) || (await c.menuVar()), 25000);
  const giris = await c.sayfa.evaluate(async () => { try { await window.__erp.supabaseGiris("g7yon@atolye.local", "yerel-sinama"); return "oturum"; } catch (e) { return "hata " + e.message; } });
  k_("T-YENI yeni cihazda bulut oturumu açıldı", giris, "oturum");
  await c.sayfa.waitForTimeout(3000);
  const yA = c.ag.yazmalar.splice(0);
  not(`     T-YENI · (A) açılış Tanımlar yazmaları ${JSON.stringify(yA)} · sunucu ${d.md5()}`);
  const sonuc = await c.sayfa.evaluate(async () => {
    const e = window.__erp; let t = {};
    try { const o = await window.storage.get("tanimlar:data"); t = JSON.parse((o && o.value) || "{}"); } catch (x) { /* yerel kopya yok */ }
    const yeni = { ...t, renkler: [...(t.renkler || []), { id: "r-yeni", ad: "K10 Yeni Cihaz Rengi", barkodKodu: "78" }] };
    let hata = null; try { await e.tekilYaz("tanimlar:data", "tanimlar", yeni, { tetikleyen: "kayıt" }); } catch (x) { hata = x.message; }
    await new Promise((r) => setTimeout(r, 2500));
    return { hata, defter: Object.keys(e.bekleyenYazmalariOku()) };
  });
  const yA2 = c.ag.yazmalar.splice(0); const dA = await c.durum(); const sA = d.ozet(); const mA = d.md5();
  not(`     T-YENI · (A2) kullanıcı değişikliği: Tanımlar yazmaları ${JSON.stringify(yA2)} · hata ${JSON.stringify(sonuc.hata)} · defter ${JSON.stringify(sonuc.defter)}`);
  not(`     T-YENI · (A2) sunucu ${JSON.stringify(sA)} · ${mA} · başarı iletisi ${dA.basari} · şerit ${JSON.stringify(dA.serit)}`);
  k_("T-YENI (A2) Tanımlar POST koşulları", yA2.filter((x) => x.yontem === "POST").map((x) => x.kosul), ["resolution=ignore-duplicates"]);
  k_("T-YENI (A2) sunucu Tanımlar içeriği = S1 (md5)", mA === s1md5, true);
  k_("T-YENI (A2) kullanıcı / yetki / ücret / marj / yeni tanım korundu", korundu(sA), KORUNDU_BEKLENEN);
  k_("T-YENI (A2) yeni cihazın rengi taban doğrulanmadan sunucuya YAZILMADI", sA.renkler.includes("r-yeni"), false);
  k_("T-YENI (A2) kullanıcının değişikliği bekleyen defterde", sonuc.defter.includes("tanimlar:data"), true);
  k_("T-YENI (A2) başarı iletisi gösterilmedi", dA.basari, false);
  c.ag.yazmalar.length = 0; c.ag.bos = null;
  await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
  await c.sayfa.waitForTimeout(10000);
  const yB = c.ag.yazmalar.splice(0); const dB = await c.durum(); const sB = d.ozet();
  not(`     T-YENI · (B) iyileşme: Tanımlar yazmaları ${JSON.stringify(yB)}`);
  not(`     T-YENI · (B) sunucu ${JSON.stringify(sB)} · defter ${JSON.stringify(dB.yazma)} · inceleme ${JSON.stringify(dB.inceleme)} · başarı iletisi ${dB.basari}`);
  k_("T-YENI (B) iyileşmeden sonra kullanıcı / yetki / ücret / marj / yeni tanım korundu", korundu(sB), KORUNDU_BEKLENEN);
  k_("T-YENI (B) yeni cihazın değişikliği kaybolmadı (sunucuda ya da defterde)", sB.renkler.includes("r-yeni") || dB.yazma.some((x) => /^tanimlar:data/.test(x)), true);
  return { A: yA.map((x) => `${x.yontem}/${x.kosul} ${x.durum}`), A2: yA2.map((x) => `${x.yontem}/${x.kosul} ${x.durum}`), B: yB.map((x) => `${x.yontem}/${x.kosul} ${x.durum}`) };
}

// YENİ FİRMA (sınır çeşidi): sunucuda Tanımlar satırı GERÇEKTEN yok (replica rolüyle silinir). İlk oluşturma POST'u yine koşullu
// gitmeli. Sunucu sonucu 931 ile aynı beklenir: b3a INSERT'i reddeder (hesap ERP kullanıcı listesinde değil) — 932 bunu değiştirmez.
// Satır, tarayıcı AÇILMADAN önce silinir (ONCE_DB): sayfa satırı bir kez görürse 931 işareti ("sunucuda var") konur ve ilk oluşturma
// hiç denenmez — o, bu çeşidin değil T-YENI'nin sorusudur.
// Açılış T-YENI ile aynı (okumalar 200 [] — açılış kararı "yeni"; sunucuda satır zaten yok). Yazmadan ÖNCE okumalar gerçeğe döner:
// tekilYaz'ın kendi okuması gerçek sunucudan satırsız döner, ilk oluşturma gerçek sunucuya gider.
async function yeniFirma(c, d) {
  c.ag.bos = "hepsi"; c.ag.yazmalar.length = 0;
  await c.basla();
  await c.bekle(async () => (await c.sifreGorunur()) || (await c.menuVar()), 25000);
  const giris = await c.sayfa.evaluate(async () => { try { await window.__erp.supabaseGiris("g7yon@atolye.local", "yerel-sinama"); return "oturum"; } catch (e) { return "hata " + e.message; } });
  k_("T-YENI-BOS bulut oturumu açıldı", giris, "oturum");
  await c.sayfa.waitForTimeout(3000);
  c.ag.yazmalar.length = 0; c.ag.bos = null;
  const sonuc = await c.sayfa.evaluate(async () => {
    const e = window.__erp;
    const yeni = { renkler: [{ id: "r-ilk", ad: "K10 İlk Renk", barkodKodu: "79" }] };
    let hata = null; try { await e.tekilYaz("tanimlar:data", "tanimlar", yeni, { tetikleyen: "kayıt" }); } catch (x) { hata = x.message; }
    await new Promise((r) => setTimeout(r, 2500));
    return { hata, defter: Object.keys(e.bekleyenYazmalariOku()) };
  });
  const y = c.ag.yazmalar.splice(0); const dA = await c.durum();
  const sunucu = d.sql(`select count(*) || ' ' || coalesce(max(veri->>'renkler'), 'yok') from public.tanimlar where id='tekil'`);
  not(`     T-YENI-BOS · konsol (Tanımlar) ${JSON.stringify(c.konsol.slice(-4))}`);
  not(`     T-YENI-BOS · Tanımlar yazmaları ${JSON.stringify(y)} · hata ${JSON.stringify(sonuc.hata)} · defter ${JSON.stringify(sonuc.defter)} · sunucu ${JSON.stringify(sunucu)} · başarı ${dA.basari}`);
  k_("T-YENI-BOS POST koşulları", y.filter((x) => x.yontem === "POST").map((x) => x.kosul), ["resolution=ignore-duplicates"]);
  k_("T-YENI-BOS sunucu sonucu (931 ile aynı: b3a INSERT reddi)", [y.filter((x) => x.yontem === "POST").map((x) => x.durum), sunucu], [[403], "0 yok"]);
  k_("T-YENI-BOS değişiklik bekleyen defterde", sonuc.defter.includes("tanimlar:data"), true);
  k_("T-YENI-BOS başarı iletisi gösterilmedi", dA.basari, false);
  return { A: y.map((x) => `${x.yontem}/${x.kosul} ${x.durum}`) };
}

const ONCE_DB = { "T-YENI-BOS": (d) => d.sql(`set session_replication_role = replica; delete from public.tanimlar where id='tekil';`) };

const CESIT = {
  "T-BOS": async (c, d) => { await hazirlik(c, d); return olc("T-BOS", c, d, "hepsi"); },
  "T-HATA": async (c, d) => { await hazirlik(c, d); return olc("T-HATA", c, d, "hata"); },
  "T-BEK": async (c, d) => {
    await hazirlik(c, d);
    // KULLANICI DEĞİŞİKLİĞİ uygulamanın yazma yolundan (030 `tekilYaz`, k8 `tabloYaz` ile aynı yaklaşım): yeni renk; tanım yazması düşer.
    c.ag.tanimDusur = true;
    const sonuc = await c.sayfa.evaluate(async () => {
      const e = window.__erp; const o = await window.storage.get("tanimlar:data"); const t = JSON.parse((o && o.value) || "{}");
      const yeni = { ...t, renkler: [...(t.renkler || []), { id: "r-kul", ad: "K10 Kullanıcı Rengi", barkodKodu: "77" }] };
      try { await e.tekilYaz("tanimlar:data", "tanimlar", yeni, { tetikleyen: "kayıt" }); } catch (x) { /* düşen yazma defterde */ }
      await new Promise((r) => setTimeout(r, 1500));
      return Object.keys(e.bekleyenYazmalariOku());
    });
    c.ag.tanimDusur = false;
    not(`     T-BEK · kullanıcı değişikliği sonrası defter ${JSON.stringify(sonuc)}`);
    k_("T-BEK kullanıcının tanım değişikliği bekleyen defterde", sonuc.includes("tanimlar:data"), true);
    return olc("T-BEK", c, d, "hepsi", { kullaniciRengi: true });
  },
  "T-YENI": (c, d) => yeniCihaz(c, d),
  "T-YENI-BOS": (c, d) => yeniFirma(c, d),
};

(async () => {
  const kipler = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CESIT);
  const html = process.env.TEST_HTML || path.join(__dirname, "..", "test.html");
  const surum = (fs.readFileSync(html, "utf8").match(/SURUM = "([0-9.]+)"/) || [])[1];
  not(`k10 · istemci ${surum} · şablon ${SABLON}`);
  const ozet = {};
  for (const ad of kipler) {
    not(`\n■ ${ad}`);
    const d = dbKur(ad);
    if (ONCE_DB[ad]) ONCE_DB[ad](d);
    const c = await cihaz(d.db);
    try { ozet[ad] = (await CESIT[ad](c, d)) || "bitti"; }
    catch (e) { not(`     ✗ ${ad} akış hatası: ${e.message.split("\n")[0]}`); kalan += 1; }
    not(`     ${ad} · sayfa hataları ${JSON.stringify(c.hatalar.slice(-3))}`);
    await c.tarayici.close(); try { await c.k.kapat(); } catch (e) { /* */ }
    d.sil();
  }
  not(`\nÖZET ${JSON.stringify(ozet)}`);
  not(`SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
