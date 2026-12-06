#!/usr/bin/env node
// İNCELEME · PLAN KAYDI TEK SUNUCU İŞLEMİ — GERÇEK POSTGRESQL + EKRAN (1.744.195 + 174).
// Kullanıcı (Planlama, 4–5. madde): "Emir, sipariş kalem bağı ve rezervasyon birlikte yazılsın; biri reddedilirse hiçbiri yazılmasın.
// Yanıt kaybında aynı istek çift emir oluşturmasın. İki cihaz aynı miktarı eşzamanlı planlayamasın. … Gerekli sunucu paketi yoksa işlem
// açık nedenle dursun; sessizce eski parçalı yola dönmesin." + "Gerçek PostgreSQL + ekranla kesinti, yanıt kaybı, iki cihaz ve yeniden
// açılışı sına."
// Uygulama test.html ile açılır, bütün bulut istekleri gerçek-pg-kopru üzerinden YEREL PostgreSQL'e gider (174 kurulu kopya).
// Planlama ekrandan yapılır: Sipariş → SAT-9001 tam ekran → Tedarik Planlama → satır seç → "Üretime gönder".
// Senaryolar (virgülle seçilir; boşsa hepsi):
//   E1 normal: tek emir; iki kalem bu emre bağlı; pln_istek 1; yeniden açılışta aynı görünüm.
//   E2 yanıt kaybı: uretim_planla sunucuda işlenir, yanıt bağlantı sıfırlamasıyla kaybolur (bir kez) → istemci aynı istek kimliğiyle
//      yeniden dener → zatenVar → tek emir; ekranda emir görünür.
//   E3 kesinti (istek sunucuya hiç ulaşmaz, ağ yok): emir yok, kalem bağı yok, yerelde emir yok; açık ileti. Ağ gelince yeniden planlama → tek emir.
//   E4 kesinti + kapanış: istek sunucuda işlenir, yanıt asılı kalır, tarayıcı KAPATILIR; yeniden açılışta emir ve bağ sunucudan gelir,
//      satır yeniden planlanamaz (çift emir yok).
//   E5 iki cihaz: A ve B aynı kartı açar, ikisi de aynı satırı aynı anda planlar → bir emir; öteki açık ret (KR131) ve yerelde emir yok.
//   E6 paket yok (174 kurulmamış): açık ileti "174 kurulu değil"; hiçbir yazma isteği gitmez (eski parçalı yola dönülmez); emir yok.
//   E7 plan geri alma (üretimi sil): uretim_plan_geri_al; emir silinir, kalem bağı boşalır; yanıt kaybıyla da tek kez işlenir.
// Koşu: ISTEMCI_DIZIN=<ağaç> KOPRU_PG=<pg> NODE_PATH=... PW_CHROMIUM=... node plan-kaydi-ekran.js [E1,E2,…]
const path = require("path"), { execFileSync } = require("child_process");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "../..");
process.env.ISTEMCI_DIZIN = ISTEMCI;
const { ekranAc, toastlar, O } = require(path.join(ISTEMCI, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABAN = process.env.PLAN_TABAN || "pk174";
const SECIM = (process.argv[2] || "E1,E2,E3,E4,E5,E6,E7").split(",");
const kisa = (s, n = 260) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const psql = (sql) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", "postgres", "-Atc", sql], { stdio: "pipe" }).toString();
let sayac = 0;
const dbKur = (paketYok = false) => {
  const ad = `pke_${process.pid}_${++sayac}`;
  psql(`drop database if exists ${ad}`); psql(`create database ${ad} template ${TABAN}`);
  if (paketYok) execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", ad, "-v", "ON_ERROR_STOP=1", "-q", "-f",
    path.join(ISTEMCI, "stok-v2/guvenlik/174-plan-kaydi-geri-al.sql")], { stdio: "pipe" });
  // Sunucu sınamasının fikstüründe tip 'satis' (SQL için önemsiz); uygulama satış siparişini tip = "Satış" ile tanır.
  execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", ad, "-Atc", "update public.siparisler set tip = 'Satış' where id = 'sp-inc-1'"], { stdio: "pipe" });
  return ad;
};
const durumOku = async (db) => {
  const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect();
  try {
    const u = (await c.query("select siparis_no, adet, takip_kodu from public.uretim order by siparis_no")).rows;
    const k = (await c.query("select id, planlama->>'tip' tip, planlama->>'referansNo' ref, miktar, karsilanan from public.siparis_kalemleri where siparis_id = 'sp-inc-1' order by id")).rows;
    const r = (await c.query("select count(*)::int n from public.stok_rezervasyonlari")).rows[0].n;
    const p = (await c.query("select count(*)::int n from public.pln_istek")).rows[0].n;
    return { emir: u.map((x) => `${x.siparis_no}:${x.adet}`).join(",") || "yok", kalem: k.map((x) => `${x.id}→${x.ref || "-"}`).join(" "), rez: r, istek: p };
  } catch (e) {
    // paket yok: pln_istek de yok
    const u = (await c.query("select siparis_no, adet from public.uretim order by siparis_no")).rows;
    const k = (await c.query("select id, planlama->>'referansNo' ref from public.siparis_kalemleri where siparis_id = 'sp-inc-1' order by id")).rows;
    return { emir: u.map((x) => `${x.siparis_no}:${x.adet}`).join(",") || "yok", kalem: k.map((x) => `${x.id}→${x.ref || "-"}`).join(" "), istek: "tablo yok" };
  } finally { await c.end(); }
};
const ozet = (d) => `emir=${d.emir} · kalem ${d.kalem} · rezervasyon=${d.rez ?? "-"} · pln_istek=${d.istek}`;

// Uygulamayı aç; ağ müdahalesi `durum` üzerinden senaryo içinde açılıp kapanır.
async function ac(db, durum) {
  const a = await ekranAc(db, { mudahale: async (s, k) => {
    await s.addInitScript(() => { window.__receteOnaySerbest = true;
      // İLETİ GEÇMİŞİ: sonraki ileti öncekini ekrandan kaldırabilir (E5: ret iletisinin ardından "başka cihazdan güncellendi");
      // görünen her ileti bir kez kaydedilir ki kullanıcının ret nedenini gördüğü kanıtlansın.
      window.__iletiler = []; const gor = () => document.querySelectorAll("[data-toast]").forEach((x) => { const t = x.innerText.replace(/\s+/g, " ").trim();
        if (t && window.__iletiler[window.__iletiler.length - 1] !== t && !window.__iletiler.includes(t)) window.__iletiler.push(t); });
      document.addEventListener("DOMContentLoaded", () => new MutationObserver(gor).observe(document.body, { childList: true, subtree: true, characterData: true })); });
    await s.route(/\/rest\/v1\//, async (r) => {
      const q = r.request(); const yol = q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "");
      if (q.method() !== "GET" && q.method() !== "HEAD" && !/gunluk|site_kayit|degisiklik/.test(yol)) durum.yazmalar.push(`${q.method()} ${yol}`);
      if (/^rpc\/uretim_pl/.test(yol)) {
        if (durum.agYok) { durum.iz.push(`[AĞ YOK] ${yol}`); return r.abort("failed"); }
        if (durum.kayip > 0) { durum.kayip -= 1; const y = await k.__yanitla(q); durum.iz.push(`[YANIT KAYBI] ${yol} sunucuda ${y.status} ${kisa(y.body, 90)}`); return r.abort("connectionreset"); }
        if (durum.asili) { const y = await k.__yanitla(q); durum.iz.push(`[ASILI] ${yol} sunucuda ${y.status}; yanıt hiç dönmüyor`); return new Promise(() => {}); }
        if (durum.bekle) await durum.bekle;
        const y = await k.__yanitla(q); durum.iz.push(`${yol} → ${y.status} ${kisa(y.body, 140)}`);
        return r.fulfill({ status: y.status, headers: y.headers, body: y.body });
      }
      return r.fallback();
    });
  } });
  await a.sayfa.setViewportSize({ width: 1300, height: 1000 });
  return a;
}
const yeniDurum = () => ({ yazmalar: [], iz: [], agYok: false, kayip: 0, asili: false, bekle: null });

async function kartAc(sayfa) {
  await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(600);
  const cip = sayfa.locator('[data-durum-cip="Tümü"]:visible'); if (await cip.count()) { await cip.first().click(); await sayfa.waitForTimeout(400); }
  await sayfa.locator('[data-siparis-tam-ekran="SAT-9001"]').first().click(); await sayfa.waitForTimeout(900);
  if (!(await sayfa.locator("[data-planlama-satir-sec]:visible").count())) { await sayfa.locator('[data-kart-bolum="planlama"]:visible').first().click(); await sayfa.waitForTimeout(500); }
}
const satirlar = (sayfa) => sayfa.evaluate(() => [...document.querySelectorAll("[data-planlama-satir-sec]")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.getAttribute("data-planlama-satir-sec")));
async function planla(sayfa, bekleMs = 2500) {
  const kutu = sayfa.locator('[data-planlama-satir-sec^="İnceleme Bot|"]:visible');
  if (!(await kutu.count())) return "satır yok (planlanacak kalan yok)";
  await kutu.first().check(); await sayfa.waitForTimeout(150);
  const d = sayfa.locator("[data-planlama-toplu-uretim]:visible");
  if (!(await d.count()) || (await d.first().isDisabled())) return "üretime gönder düğmesi yok";
  await d.first().click(); await sayfa.waitForTimeout(bekleMs);
  return "tıklandı";
}
const yerel = (sayfa) => sayfa.evaluate(async () => {
  const oku = async (an) => { try { const v = await window.storage.get(an); return JSON.parse(v.value); } catch (e) { return null; } };
  const u = (await oku("uretim:siparisler")) || []; const s = ((await oku("siparis:data")) || []).find((x) => x.id === "sp-inc-1");
  return `yerel emir=${u.map((x) => `${x.siparisNo}:${x.adet}`).join(",") || "yok"} · yerel kalem ${(s ? s.kalemler : []).map((k) => `${k.id}→${(k.planlama && k.planlama.referansNo) || "-"}`).join(" ")}`;
});
const yaz = (...x) => console.log(...x);
const iletiGecmisi = (sayfa) => sayfa.evaluate(() => (window.__iletiler || []).map((t) => t.slice(0, 200)).join(" ‖ "));
// Yeniden açılışta yerel depo tazedir (yeni tarayıcı); görünüm buluttan yüklenen ekran durumundan ölçülür: Üretim listesinde emir numaraları.
async function ekrandakiEmirler(sayfa) {
  await O.modulAc(sayfa, "Üretim"); await sayfa.waitForTimeout(900);
  const m = (await sayfa.evaluate(() => document.body.innerText)).match(/\b100\d\d\b/g) || [];
  return `ekranda emir: ${[...new Set(m)].join(",") || "yok"}`;
}

(async () => {
  for (const S of SECIM) {
    yaz(`\n══ ${S} ══`);
    const db = dbKur(S === "E6");
    const d = yeniDurum();
    let a;
    try {
      a = await ac(db, d);
      await kartAc(a.sayfa);
      yaz("  açılış satırları:", JSON.stringify(await satirlar(a.sayfa)));
      if (S === "E1") {
        yaz("  planla:", await planla(a.sayfa));
        yaz("  ileti:", kisa(await toastlar(a.sayfa)));
        yaz("  istekler:", d.iz.join(" | "));
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        yaz("  ", await yerel(a.sayfa));
        yaz("  planlamadan sonra satırlar:", JSON.stringify(await satirlar(a.sayfa)));
        await a.tarayici.close(); a = null;
        const b = await ac(db, yeniDurum()); await kartAc(b.sayfa);
        yaz("  YENİDEN AÇILIŞ: satırlar", JSON.stringify(await satirlar(b.sayfa)), "·", await ekrandakiEmirler(b.sayfa)); await kartAc(b.sayfa);
        yaz("  ikinci planlama denemesi:", await planla(b.sayfa)); yaz("  SUNUCU:", ozet(await durumOku(db)));
        await b.tarayici.close();
      }
      if (S === "E2") {
        d.kayip = 1;
        yaz("  planla:", await planla(a.sayfa, 5000));
        yaz("  ileti:", kisa(await toastlar(a.sayfa)));
        yaz("  istekler:", d.iz.join(" | "));
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        yaz("  ", await yerel(a.sayfa));
      }
      if (S === "E3") {
        d.agYok = true;
        yaz("  planla:", await planla(a.sayfa, 8000));
        yaz("  ileti:", kisa(await toastlar(a.sayfa)));
        yaz("  istekler:", d.iz.join(" | "));
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        yaz("  ", await yerel(a.sayfa));
        yaz("  satırlar:", JSON.stringify(await satirlar(a.sayfa)));
        d.agYok = false; d.iz.length = 0;
        yaz("  ağ geldi, yeniden planla:", await planla(a.sayfa));
        yaz("  ileti:", kisa(await toastlar(a.sayfa)));
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        yaz("  ", await yerel(a.sayfa));
      }
      if (S === "E4") {
        d.asili = true;
        yaz("  planla:", await planla(a.sayfa, 3000));
        yaz("  istekler:", d.iz.join(" | "));
        yaz("  kapanış öncesi", await yerel(a.sayfa));
        await a.tarayici.close(); a = null;
        yaz("  SUNUCU (kapanış sonrası):", ozet(await durumOku(db)));
        const b = await ac(db, yeniDurum()); await kartAc(b.sayfa);
        yaz("  YENİDEN AÇILIŞ: satırlar", JSON.stringify(await satirlar(b.sayfa)), "·", await ekrandakiEmirler(b.sayfa)); await kartAc(b.sayfa);
        yaz("  yeniden planlama denemesi:", await planla(b.sayfa)); yaz("  ileti:", kisa(await toastlar(b.sayfa)));
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        await b.tarayici.close();
      }
      if (S === "E5") {
        const d2 = yeniDurum(); const b = await ac(db, d2); await kartAc(b.sayfa);
        // İki cihazın isteği sunucuya aynı anda gitsin: ikisi de bekletilir, sonra aynı anda bırakılır.
        let birak; const kapi = new Promise((r) => { birak = r; }); d.bekle = kapi; d2.bekle = kapi;
        const pA = planla(a.sayfa, 4000), pB = planla(b.sayfa, 4000);
        await new Promise((r) => setTimeout(r, 1500)); birak();
        yaz("  A:", await pA, "· B:", await pB);
        yaz("  A iletileri:", await iletiGecmisi(a.sayfa)); yaz("  B iletileri:", await iletiGecmisi(b.sayfa));
        yaz("  istekler A:", d.iz.join(" | ")); yaz("  istekler B:", d2.iz.join(" | "));
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        yaz("  A", await yerel(a.sayfa)); yaz("  B", await yerel(b.sayfa));
        await b.tarayici.close();
      }
      if (S === "E6") {
        yaz("  planla:", await planla(a.sayfa, 3000));
        yaz("  ileti:", kisa(await toastlar(a.sayfa)));
        yaz("  istekler:", d.iz.join(" | "));
        yaz("  bütün yazma istekleri:", d.yazmalar.join(" | ") || "yok");
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        yaz("  ", await yerel(a.sayfa));
      }
      if (S === "E7") {
        yaz("  planla:", await planla(a.sayfa)); yaz("  SUNUCU:", ozet(await durumOku(db)));
        const no = (await durumOku(db)).emir.split(":")[0];
        d.iz.length = 0; d.kayip = 1;
        await O.modulAc(a.sayfa, "Üretim"); await a.sayfa.waitForTimeout(800);
        await a.sayfa.locator(`text="${no}" >> visible=true`).first().click(); await a.sayfa.waitForTimeout(800);
        yaz("  sil menüsü:", await O.sagTikSec(a.sayfa, "[data-uretim-kart-serit]", "sil"));
        await a.sayfa.waitForTimeout(400);
        await a.sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
        await a.sayfa.waitForTimeout(5000);
        yaz("  ileti:", kisa(await toastlar(a.sayfa)));
        yaz("  istekler:", d.iz.join(" | "));
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        yaz("  ", await yerel(a.sayfa));
        await a.tarayici.close(); a = null;
        const b = await ac(db, yeniDurum()); await kartAc(b.sayfa);
        yaz("  YENİDEN AÇILIŞ: satırlar", JSON.stringify(await satirlar(b.sayfa)), "·", await ekrandakiEmirler(b.sayfa)); await kartAc(b.sayfa);
        // Geri alınan emrin numarası yeniden verilmez (silinen arşivindeki en büyük numara da taban).
        yaz("  yeniden planla:", await planla(b.sayfa)); yaz("  ileti:", kisa(await toastlar(b.sayfa)));
        yaz("  SUNUCU:", ozet(await durumOku(db)));
        await b.tarayici.close();
      }
      if (a && a.hatalar.length) yaz("  sayfa hataları:", a.hatalar.slice(0, 3).join(" | "));
    } catch (e) { yaz("  HATA:", e.message.split("\n")[0]); }
    finally { if (a) await a.tarayici.close().catch(() => {}); }
  }
  process.exit(0);
})();
