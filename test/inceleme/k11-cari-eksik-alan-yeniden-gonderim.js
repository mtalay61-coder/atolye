#!/usr/bin/env node
// K11 — CARİ HAREKETİNDE EKSİK / GİZLİ TUTARLA YENİDEN GÖNDERİM (16 Aralık; YALNIZ YEREL — canlıya bağlanmaz).
// Kullanıcı: "Gerçek istemci ve bekleyen defter üzerinden eksik/gizli alanla yeniden gönderimi ölç. Eksik/gizli tutar sıfıra
// dönüşüyorsa kaynağında düzelt; açık sıfır ile gönderilmeyen alan ayrımını koru."
// DÜZEN (k9 / k10 ile aynı altyapı): çeşit başına şablondan (varsayılan den210y_m70a — test/model2/den210y-kur.sh) ayrı veritabanı;
// gerçek PG köprüsü (test/gercek-pg-kopru.js), gerçek IndexedDB köprüsü, https test kökeni. Tohum (replica rolüyle): cari k11-c1, fiş
// f-k11, cari hareketi h-k11 (tutar 100, ek resmiTutar 100 / kdvTutari 18). g7yon (Yönetici) gerçek akışla girer.
// Kullanıcının yerel kaydı uygulamanın kendi yazma yolundan (040 `tabloYaz("cari:data", "cariler", …)`) değişir:
//   EKSIK  hareketten `tutar`, `resmiTutar`, `kdvTutari` anahtarları SİLİNİR (alan okunmamış / maskelenmiş — gönderilmemeli).
//   GIZLI  `tutar: null` + `gizliAlanlar: ["tutar"]` (7-0a sözleşmesi: listeli null = gizli, gönderilmemeli).
//   ACIK0  `tutar: 0` (açık sıfır — kullanıcının değeri; gönderilmeli, 0 olarak).
// Sonek: -Y fiş defteri kurulu (bugünkü canlı ayarı: 038 `v2KopruGonder` hareket yükünü yerelde KR009 ile durdurur, istek gitmez);
//        -E fiş defteri kapalı sayılır (`fisDefteriKuruluAyarla(false)` — eski yol: istek `rpc/car_yaz` / `rpc/fis_yaz`'a gider, sunucu
//        kendi korumalarıyla karar verir).
//        -K fiş defteri kapalı + (A)'da hareket yazma istekleri AĞDA DÜŞÜRÜLÜR (route.abort — gerçek bağlantı kopması), (B)'de ağ açılır:
//        sayfa yenilenir (durum yerel kopyadan kurulur), açılıştaki yeniden gönderim 045 fiş defterini yeniden "kurulu" yaptığından
//        yerel KR009 ile incelemeye geçer; eski yol yeniden açılıp şeritteki "Yeniden dene" (bekleyen deftere ekler + gönderir) tıklanır.
//        (Sayfa yenilenmeden `online` denemesi ölçüm hatasıydı: yeniden gönderim React durumunu gönderir, düzen yalnız yerel depoyu
//        değiştirmişti.) yeniden gönderilen yükteki tutar ölçülür. Her çeşitte iki ölçüm: (A) ilk gönderim, (B) sayfa yenilenip `online` ile bekleyen yeniden gönderim.
// Ölçülen: (1) paketteki şema (`TABLO_SEMA.cariler` → `cari_hareketleri.cikar`) h-k11 için hangi tutarı üretir; (2) ağdan giden her
// yazma isteğinde h-k11 satırının tutarı (yok / değer); (3) sunucu yanıtı; (4) h-k11 satırı ve car_hareket tablosunun md5'i (değişmemeli);
// (5) bekleyen defter (`cari:data` kalmalı); (6) başarı iletisi.
// Kullanım: cd test && node derle.js && node paket-test.js && [TEST_HTML=<başka test.html>] node inceleme/k11-cari-eksik-alan-yeniden-gonderim.js [çeşit...]
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");

const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K11_SABLON || "den210y_m70a";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz) => Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }]));
const K = {
  yon: { id: "k11-y", ad: "K11 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS), bulutHesabi: true },
  hic: { id: "k11-h", ad: "K11 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis"]), bulutHesabi: true },
};
const HID = "h-k11";
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

function dbKur(ad) {
  const db = `k11_${ad.replace(/-/g, "_").toLowerCase()}_${process.pid}`;
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${SABLON}`)}`);
  const sql = (q) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip) values ('k11-c1', 'K11 Müşteri', 'Müşteri');
    insert into public.stk_fis (id, tur, cari_id, aile) values ('f-k11', 'SAT', 'k11-c1', 'cari');
    insert into public.car_hareket (id, cari_id, tarih, yon, tutar, para_birimi, defter, fis_no, aciklama, ek, fis_id)
      values (${tirnak(HID)}, 'k11-c1', '2026-12-16', 'Borç', 100, 'TRY', 'Genel', 'SF-K11', 'K11 satış', '{"resmiTutar":100,"kdvTutari":18}', 'f-k11');`);
  const satirMd5 = () => sql(`select md5(t::text) from public.car_hareket t where id = ${tirnak(HID)}`);
  const tabloMd5 = () => sql("select md5(coalesce(string_agg(t::text, '|' order by id), '')) from public.car_hareket t");
  const tutar = () => sql(`select tutar || ' · ek ' || ek::text from public.car_hareket where id = ${tirnak(HID)}`);
  return { db, sql, satirMd5, tabloMd5, tutar, sil: () => { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ } } };
}

// Bir yazma isteğinin gövdesinde h-k11 satırını bulur (car_yaz `p.satirlar`, fis_yaz `p.cari.satirlar`, REST dizi — hepsi derin aranır).
function satirBul(govde) {
  let bulunan = null;
  const gez = (x) => { if (bulunan || !x || typeof x !== "object") return;
    if (!Array.isArray(x) && x.id === HID) { bulunan = x; return; }
    (Array.isArray(x) ? x : Object.values(x)).forEach(gez); };
  gez(govde);
  if (!bulunan) return null;
  const ek = bulunan.ek && typeof bulunan.ek === "object" ? bulunan.ek : {};
  return { tutar: "tutar" in bulunan ? bulunan.tutar : "GÖNDERİLMEDİ", resmiTutar: "resmiTutar" in ek ? ek.resmiTutar : "GÖNDERİLMEDİ",
    kdvTutari: "kdvTutari" in ek ? ek.kdvTutari : "GÖNDERİLMEDİ", gizliAlanlarYukte: JSON.stringify(bulunan).includes("gizliAlanlar") };
}

async function cihaz(db) {
  const k = kopruKur({ veritabani: db });
  const ag = { yazmalar: [], kes: false };
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    // Ayar satırı sunucudakinin AYNISI. (Denendi, bırakıldı: eski yol için `fis_aktif` anahtarını ayar satırından silmek istemciyi
    // bozuyor — sayfa hatası "(f.stokHareketleri || []).map is not a function", hiç istek yok. Eski yol çalışırken
    // `fisDefteriKuruluAyarla(false)` ile açılır; sayfa yenilenince 045 bunu yeniden "kurulu" yapar.)
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      await s.route(/\/rest\/v1\/(rpc\/(car_yaz|fis_yaz|fis_kes|fis_tek_kes)|cari_hareketleri)/, (r) => (ag.kes ? r.abort("internetdisconnected") : r.fallback()));
      s.on("response", async (y) => { const q = y.request(); const u = q.url();
        if (!/\/rest\/v1\//.test(u) || q.method() === "GET" || q.method() === "HEAD") return;
        let govde = null; try { govde = JSON.parse(q.postData() || "null"); } catch (e) { /* */ }
        const satir = satirBul(govde);
        if (!satir && !/car_yaz|fis_yaz|cari_hareketleri|car_hareket/.test(u)) return;
        let kod = null, ileti = null; if (y.status() >= 400) { try { const j = await y.json(); kod = j.code || null; ileti = String(j.message || "").slice(0, 90); } catch (e) { /* */ } }
        ag.yazmalar.push({ yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), durum: y.status(), kod, ileti, satir }); });
      s.on("requestfailed", (q) => { const u = q.url(); if (!/\/rest\/v1\//.test(u) || q.method() === "GET") return;
        let govde = null; try { govde = JSON.parse(q.postData() || "null"); } catch (e) { /* */ }
        const satir = satirBul(govde); if (satir) ag.yazmalar.push({ yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), durum: "düştü", satir }); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  const konsol = []; sayfa.on("console", (m) => { if (process.env.K11_IZ && /cari|bekleyen|KR0|yaz/i.test(m.text())) konsol.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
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
  const durum = () => sayfa.evaluate(async (hid) => {
    let yazma = []; try { yazma = Object.entries(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")).map(([a, v]) => `${a}${v && v.inceleme ? " (inceleme" + (v.kod ? " " + v.kod : "") + ")" : ""}`); } catch (e) { yazma = ["okunamadı"]; }
    let yerel = null; try { const o = await window.storage.get("cari:data"); const l = o && o.value ? JSON.parse(o.value) : [];
      const c = l.find((x) => x.id === "k11-c1"); const h = c && (c.hareketler || []).find((x) => x.id === hid);
      yerel = h ? { tutar: "tutar" in h ? h.tutar : "YOK", resmiTutar: "resmiTutar" in h ? h.resmiTutar : "YOK", gizliAlanlar: h.gizliAlanlar || null } : "hareket yok"; } catch (e) { yerel = "okunamadı"; }
    const metin = document.body.innerText.replace(/\s+/g, " ");
    let inceleme = null; try { const d = JSON.parse(localStorage.getItem("bekleyen:inceleme") || "{}"); inceleme = Object.entries(d).flatMap(([t, v]) => Object.entries(v || {}).map(([sid, x]) => `${t}/${sid}${x && x.kod ? " " + x.kod : ""}`)); } catch (e) { inceleme = ["okunamadı"]; }
    let kayitlar = null; try { kayitlar = JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}").cariler || null; } catch (e) { kayitlar = "okunamadı"; }
    return { yazma, inceleme, kayitlar, yerel, basari: /Cari.{0,40}(kaydedildi|gönderildi)|Kaydedildi/i.test(metin) };
  }, HID);
  return { k, tarayici, sayfa, ag, hatalar, konsol, gir, basla, durum, menuVar, sifreGorunur, bekle };
}

const DEGISIKLIK = {
  EKSIK: "eksik", GIZLI: "gizli", ACIK0: "acik0",
};
const BEKLENEN_TUTAR = { EKSIK: "GÖNDERİLMEDİ", GIZLI: "GÖNDERİLMEDİ", ACIK0: 0 };
const ESKI_YOL = (yol) => yol === "E" || yol === "K";

async function calistir(ad, c, d) {
  const [tur, yol] = ad.split("-");
  k_(`${ad} HAZIRLIK g7yon girdi`, await c.gir(K.yon), "hazir");
  const kur = await c.sayfa.evaluate(async (eskiYol) => { if (eskiYol) window.__erp.fisDefteriKuruluAyarla(false);
    const o = await window.storage.get("cari:data"); const l = o && o.value ? JSON.parse(o.value) : [];
    const cc = l.find((x) => x.id === "k11-c1"); const h = cc && (cc.hareketler || []).find((x) => x.id === "h-k11");
    return h ? { tutar: h.tutar, resmiTutar: h.resmiTutar, kdvTutari: h.kdvTutari } : null; }, ESKI_YOL(yol));
  k_(`${ad} HAZIRLIK yerel kopyada h-k11 (sunucudan okundu)`, kur, { tutar: 100, resmiTutar: 100, kdvTutari: 18 });
  const md0 = d.satirMd5(); const tb0 = d.tabloMd5();
  // (0) PAKETTEKİ ŞEMA — gönderilecek satır (035 cikar) bu değişiklikte tutar için ne üretir.
  // (A) İLK GÖNDERİM — uygulamanın yazma yolu.
  c.ag.yazmalar.length = 0; c.ag.kes = yol === "K";
  const a = await c.sayfa.evaluate(async ({ tur, hid }) => {
    const e = window.__erp; const o = await window.storage.get("cari:data"); const l = JSON.parse(o.value);
    const yeni = l.map((cc) => cc.id !== "k11-c1" ? cc : { ...cc, hareketler: cc.hareketler.map((h) => {
      if (h.id !== hid) return h;
      if (tur === "eksik") { const { tutar, resmiTutar, kdvTutari, ...geri } = h; return geri; }   // eslint-disable-line no-unused-vars
      if (tur === "gizli") return { ...h, tutar: null, gizliAlanlar: ["tutar"] };
      return { ...h, tutar: 0 };
    }) });
    const cc = yeni.find((x) => x.id === "k11-c1");
    const sema = e.TABLO_SEMA.cariler.cocuklar.find((x) => x.tablo === "cari_hareketleri").cikar(cc).find((x) => x.id === hid);
    const semaOzet = { tutar: "tutar" in sema ? sema.tutar : "GÖNDERİLMEDİ", gizliAlanlarEkte: !!(sema.ek && "gizliAlanlar" in sema.ek) };
    let hata = null; try { await e.tabloYaz("cari:data", "cariler", yeni); } catch (x) { hata = String(x && x.message || x).slice(0, 120); }
    await new Promise((r) => setTimeout(r, 3000));
    return { semaOzet, hata, defter: Object.keys(e.bekleyenYazmalariOku()) };
  }, { tur: DEGISIKLIK[tur], hid: HID });
  const yA = c.ag.yazmalar.splice(0); const dA = await c.durum();
  not(`     ${ad} · (0) paketteki şema (035 cikar) h-k11 → ${JSON.stringify(a.semaOzet)}`);
  not(`     ${ad} · (A) ilk gönderim: istekler ${JSON.stringify(yA)} · tabloYaz hatası ${JSON.stringify(a.hata)} · defter ${JSON.stringify(dA.yazma)} · inceleme ${JSON.stringify(dA.inceleme)} · yerel ${JSON.stringify(dA.yerel)} · başarı ${dA.basari}`);
  not(`     ${ad} · (A) sunucu h-k11: ${d.tutar()}`);
  k_(`${ad} (0) şemada tutar`, a.semaOzet.tutar, BEKLENEN_TUTAR[tur]);
  k_(`${ad} (0) gizli alan listesi yükün ek'ine girmedi`, a.semaOzet.gizliAlanlarEkte, false);
  const giden = yA.filter((x) => x.satir).map((x) => x.satir.tutar);
  if (yol === "Y") k_(`${ad} (A) fiş defteri kurulu: h-k11 içeren istek GİTMEDİ (yerel KR009)`, giden, []);
  else if (yol === "K") k_(`${ad} (A) kesinti: istek ağda düştü, sunucuya ulaşmadı`, yA.filter((x) => x.satir).every((x) => x.durum === "düştü") && yA.some((x) => x.satir), true);
  else k_(`${ad} (A) eski yol: giden h-k11 tutar(lar)ı`, [...new Set(giden)], [BEKLENEN_TUTAR[tur]]);
  k_(`${ad} (A) sunucu KABUL etmedi (2xx yok)`, yA.filter((x) => x.satir && x.durum < 300).length, 0);
  k_(`${ad} (A) h-k11 satırı ve car_hareket tablosu değişmedi (md5)`, [d.satirMd5() === md0, d.tabloMd5() === tb0], [true, true]);
  k_(`${ad} (A) değişiklik bu cihazda korundu (bekleyen defter cari:data ya da inceleme h-k11)`, dA.yazma.some((x) => /^cari:data/.test(x)) || dA.inceleme.some((x) => x.includes(HID)), true);
  k_(`${ad} (A) başarı iletisi yok`, dA.basari, false);
  // (B) YENİDEN GÖNDERİM — sayfa yenilenir (bekleyen defter yerel depodan), `online`.
  c.ag.yazmalar.length = 0; c.ag.kes = false; c.konsol.length = 0;
  await c.sayfa.reload(); await c.basla();
  await c.bekle(async () => (await c.sifreGorunur()) || (await c.menuVar()), 25000);
  if (await c.sifreGorunur()) await c.gir(K.yon);
  if (yol === "K") {
    await c.sayfa.waitForTimeout(3000);
    const ara = await c.durum(); const acilisIstek = c.ag.yazmalar.splice(0);
    not(`     ${ad} · (B0) yenileme sonrası: istekler ${JSON.stringify(acilisIstek)} · defter ${JSON.stringify(ara.yazma)} · inceleme ${JSON.stringify(ara.inceleme)} · yerel ${JSON.stringify(ara.yerel)}`);
    await c.sayfa.evaluate(() => window.__erp.fisDefteriKuruluAyarla(false));
    const tik = await c.sayfa.evaluate((hid) => { const d = [...document.querySelectorAll("[data-inceleme-yeniden]")];
      const b = d.find((x) => x.getAttribute("data-inceleme-yeniden") === hid) || d[0]; if (!b) return "düğme yok"; b.click(); return b.getAttribute("data-inceleme-yeniden"); }, HID);
    not(`     ${ad} · (B0) "Yeniden dene" → ${JSON.stringify(tik)}`);
  }
  if (yol === "E") await c.sayfa.evaluate(() => window.__erp.fisDefteriKuruluAyarla(false)).catch(() => {});
  await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
  await c.sayfa.waitForTimeout(8000);
  const yB = c.ag.yazmalar.splice(0); const dB = await c.durum();
  if (process.env.K11_IZ) not(`     ${ad} · İZ konsol ${JSON.stringify(c.konsol.splice(0).slice(-25), null, 1)}`);
  not(`     ${ad} · (B) yeniden gönderim: istekler ${JSON.stringify(yB)} · defter ${JSON.stringify(dB.yazma)} · inceleme ${JSON.stringify(dB.inceleme)} · yerel ${JSON.stringify(dB.yerel)} · başarı ${dB.basari}`);
  not(`     ${ad} · (B) sunucu h-k11: ${d.tutar()}`);
  const gidenB = yB.filter((x) => x.satir).map((x) => x.satir.tutar);
  k_(`${ad} (B) yeniden gönderimde h-k11 tutarı 0'a DÖNÜŞMEDİ (eksik / gizli) ya da açık 0 kaldı`, gidenB.every((t) => t === BEKLENEN_TUTAR[tur]), true);
  if (yol === "K") k_(`${ad} (B) kesintiden sonra bekleyen kayıt YENİDEN GÖNDERİLDİ (h-k11 içeren istek var)`, gidenB.length > 0, true);
  k_(`${ad} (B) sunucu KABUL etmedi (2xx yok)`, yB.filter((x) => x.satir && x.durum < 300).length, 0);
  k_(`${ad} (B) h-k11 satırı ve car_hareket tablosu değişmedi (md5)`, [d.satirMd5() === md0, d.tabloMd5() === tb0], [true, true]);
  k_(`${ad} (B) başarı iletisi yok`, dB.basari, false);
  k_(`${ad} (B) değişiklik bu cihazda korundu (bekleyen defter cari:data ya da inceleme h-k11)`, dB.yazma.some((x) => /^cari:data/.test(x)) || dB.inceleme.some((x) => x.includes(HID)), true);
  return { A: yA.map((x) => `${x.yol} ${x.durum}${x.kod ? " " + x.kod : ""} tutar=${x.satir ? JSON.stringify(x.satir.tutar) : "-"}`),
    B: yB.map((x) => `${x.yol} ${x.durum}${x.kod ? " " + x.kod : ""} tutar=${x.satir ? JSON.stringify(x.satir.tutar) : "-"}`) };
}

const CESITLER = ["EKSIK-Y", "GIZLI-Y", "ACIK0-Y", "EKSIK-E", "GIZLI-E", "ACIK0-E", "EKSIK-K", "GIZLI-K", "ACIK0-K"];

(async () => {
  const kipler = process.argv.slice(2).length ? process.argv.slice(2) : CESITLER;
  const html = process.env.TEST_HTML || path.join(__dirname, "..", "test.html");
  const surum = (fs.readFileSync(html, "utf8").match(/SURUM = "([0-9.]+)"/) || [])[1];
  not(`k11 · istemci ${surum} · şablon ${SABLON}`);
  const ozet = {};
  for (const ad of kipler) {
    not(`\n■ ${ad}`);
    const d = dbKur(ad);
    const c = await cihaz(d.db);
    try { ozet[ad] = (await calistir(ad, c, d)) || "bitti"; }
    catch (e) { not(`     ✗ ${ad} akış hatası: ${e.message.split("\n")[0]}`); kalan += 1; }
    not(`     ${ad} · sayfa hataları ${JSON.stringify(c.hatalar.slice(-3))}`);
    await c.tarayici.close(); try { await c.k.kapat(); } catch (e) { /* */ }
    d.sil();
  }
  not(`\nÖZET ${JSON.stringify(ozet)}`);
  not(`SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
