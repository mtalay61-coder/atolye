#!/usr/bin/env node
// İNCELEME · PAKET 174 + ESKİ İSTEMCİ (1.744.219, parçalı yazma yolu) — GERÇEK POSTGRESQL + İKİ EKRAN.
// Kullanıcı (kapanış, 4. madde): "Paket 174'ün eski istemciyle eşzamanlı planlamada da fazla veya çift üretimi önleyip önlemediğini
// ölç. Eski yazma yolu korumayı aşabiliyorsa 'eski istemciyi etkilemez' ifadesini düzelt ve güvenli geçiş planını yaz."
// Düzenek: aynı yerel PostgreSQL kopyası (174 kurulu); YENİ = bu ağacın test.html'i (uretim_planla, tek işlem), ESKİ = ESKI_DIZIN ağacının
// test.html'i (1.744.219: emir REST ile, kalem bağı alt_yaz ile, rezervasyon ayrı istekle; kilit ve önceki hâl denetimi YOK).
// İkisi de aynı sürecte açılır (her ortak-ekran modülü kendi ağacının test.html'ini yükler).
// Senaryolar:
//   O1 eşzamanlı: yeni ve eski aynı kalemi aynı anda planlar (yeninin RPC'si ve eskinin ilk yazması bekletilip birlikte bırakılır).
//   O2 sıralı, eski bayat: yeni planlar; açık duran eski ekran (yenilenmemiş) aynı kalemi planlar.
//   O3 sıralı, yeni bayat: eski planlar; açık duran yeni ekran aynı kalemi planlar (beklenen: KR131 açık ret).
//   O4 numaralar ayrışır: iki ekran açılırken başka bir siparişin 10001 emri var; ekranlar açıldıktan sonra o emir başka cihazda silinir
//      (burada doğrudan veritabanında). Yeni planlar (sunucu numarası), sonra bayat eski ekran (silinen 10001'i hâlâ görür, 10002 hesaplar)
//      aynı kalemi planlar.
//   O5 bayat eski ekranın görmediği emir: ekranlar açıldıktan sonra başka bir siparişin 10001 emri açılır (burada doğrudan veritabanında).
//      Yeni planlar (sunucu 10002 verir), sonra bayat eski ekran 10001 hesaplar: emri tekil indekse takılır AMA kalem bağı ayrı istekte
//      yazıldığı için kalem başka siparişin 10001 emrine bağlanabilir, yeninin 10002'si bağsız kalır.
//   O6 (kapanış 3, koruma) eski istemcinin KISMİ planlaması: 41 numaradan 3 yerine 1 → eski yol kalemi böler (asıl satır bağlı 1 + yeni
//      bağsız 2). Koruma bütün kalem yazmasını reddetmeli; bölünen kalan parça tek başına yazılıp sipariş miktarını şişirmemeli.
//   O7 (kapanış 3, koruma) eski istemcinin PLAN GERİ ALMASI: yeni planlar; eski ekran yenilenip emri Üretim'den siler (rpc/uretim_sil →
//      bağ boşaltma + birleştirme → rezervasyon). Meşru yol: çalışmaya devam etmeli.
// Ölçülen: sunucuda emir sayısı / adetleri, kalem bağları, bağsız (yetim) emir, rezervasyon, iki ekranın iletisi ve yerel görünümü.
// Koşu: ESKI_DIZIN=<1.744.219 ağacı> KOPRU_PG=<pg> NODE_PATH=... PW_CHROMIUM=... node plan-kaydi-eski-istemci.js [O1,O2,O3]
const path = require("path"), { execFileSync } = require("child_process");
const YENI_DIZIN = path.join(__dirname, "../..");
const ESKI_DIZIN = process.env.ESKI_DIZIN;
if (!ESKI_DIZIN) { console.error("ESKI_DIZIN gerekli (1.744.219 çalışma ağacı)"); process.exit(2); }
process.env.ISTEMCI_DIZIN = YENI_DIZIN; const YENI = require(path.join(YENI_DIZIN, "test/ekran/ortak-ekran.js"));
process.env.ISTEMCI_DIZIN = ESKI_DIZIN; const ESKI = require(path.join(ESKI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABAN = process.env.PLAN_TABAN || "pk174";
const SECIM = (process.argv[2] || "O1,O2,O3,O4,O5,O6,O7").split(",");
const kisa = (s, n = 260) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const psql = (db, sql) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", db, "-Atc", sql], { stdio: "pipe" }).toString();
let sayac = 0;
const dbKur = () => {
  const ad = `pko_${process.pid}_${++sayac}`;
  psql("postgres", `drop database if exists ${ad}`); psql("postgres", `create database ${ad} template ${TABAN}`);
  psql(ad, "update public.siparisler set tip = 'Satış' where id = 'sp-inc-1'");
  return ad;
};
const durumOku = async (db) => {
  const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect();
  try {
    const u = (await c.query("select id, siparis_no, adet::float from public.uretim order by siparis_no")).rows;
    const k = (await c.query("select id, planlama->>'referansNo' ref, miktar::float from public.siparis_kalemleri where siparis_id = 'sp-inc-1' order by id")).rows;
    const r = (await c.query("select uretim_no, miktar::float from public.stok_rezervasyonlari order by uretim_no")).rows;
    // DÜZENEK EMRİ (O4 / O5 'urt-baska'): başka siparişin emri, bu siparişin hesabına girmez — ayrı gösterilir.
    const baska = u.filter((x) => x.id === "urt-baska"); u.splice(0, u.length, ...u.filter((x) => x.id !== "urt-baska"));
    const bagli = new Set(k.map((x) => x.ref).filter(Boolean));
    const kalemToplam = k.reduce((t, x) => t + x.miktar, 0);
    const emirToplam = u.reduce((t, x) => t + x.adet, 0);
    return { emir: u.map((x) => `${x.siparis_no}:${x.adet}`).join(",") || "yok", kalem: k.map((x) => `${x.id}(${x.miktar})→${x.ref || "-"}`).join(" "),
      yetim: u.filter((x) => !bagli.has(x.siparis_no)).map((x) => x.siparis_no).join(",") || "yok",
      rez: r.map((x) => `${x.uretim_no}:${x.miktar}`).join(",") || "yok", kalemToplam, emirToplam,
      baska: baska.map((x) => `${x.siparis_no}:${x.adet}`).join(",") };
  } finally { await c.end(); }
};
const ozet = (d) => `emir=${d.emir} (toplam ${d.emirToplam}) · kalem ${d.kalem} (sipariş toplamı ${d.kalemToplam}) · bağsız emir=${d.yetim} · rezervasyon=${d.rez}`
  + (d.baska ? ` · [düzenek: başka siparişin emri ${d.baska}]` : "");
const hukum = (d) => d.emirToplam > d.kalemToplam || d.yetim !== "yok"
  ? `FAZLA/ÇİFT ÜRETİM: emir toplamı ${d.emirToplam} > sipariş ${d.kalemToplam} ya da bağsız emir (${d.yetim})` : "fazla/çift üretim yok";

// Uygulamayı aç (yeni ya da eski modülüyle). durum.bekle: yeninin uretim_planla isteği / eskinin ilk plan yazması bu söz bitene dek bekletilir.
async function ac(M, db, durum) {
  const a = await M.ekranAc(db, { mudahale: async (s, k) => {
    await s.addInitScript(() => { window.__receteOnaySerbest = true; window.__iletiler = [];
      const gor = () => document.querySelectorAll("[data-toast]").forEach((x) => { const t = x.innerText.replace(/\s+/g, " ").trim();
        if (t && !window.__iletiler.includes(t)) window.__iletiler.push(t); });
      document.addEventListener("DOMContentLoaded", () => new MutationObserver(gor).observe(document.body, { childList: true, subtree: true, characterData: true })); });
    await s.route(/\/rest\/v1\//, async (r) => {
      const q = r.request(); const yol = q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "");
      const yazma = q.method() !== "GET" && q.method() !== "HEAD";
      if (yazma && /^(uretim|rpc\/uretim_planla|rpc\/uretim_plan_geri_al|rpc\/uretim_sil|rpc\/alt_yaz|siparis_kalemleri|stok_rezervasyonlari|rpc\/stk_yaz)$/.test(yol)) {
        if (durum.bekle) await durum.bekle;
        const y = await k.__yanitla(q); durum.iz.push(`${q.method()} ${yol} → ${y.status} ${kisa(y.body, 120)}`);
        return r.fulfill({ status: y.status, headers: y.headers, body: y.body });
      }
      return r.fallback();
    });
  } });
  await a.sayfa.setViewportSize({ width: 1300, height: 1000 });
  return a;
}
const yeniDurum = () => ({ iz: [], bekle: null });
async function kartAc(M, sayfa) {
  await M.O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(600);
  const cip = sayfa.locator('[data-durum-cip="Tümü"]:visible'); if (await cip.count()) { await cip.first().click(); await sayfa.waitForTimeout(400); }
  await sayfa.locator('[data-siparis-tam-ekran="SAT-9001"]').first().click(); await sayfa.waitForTimeout(900);
  if (!(await sayfa.locator("[data-planlama-satir-sec]:visible").count())) { await sayfa.locator('[data-kart-bolum="planlama"]:visible').first().click(); await sayfa.waitForTimeout(500); }
}
const satirlar = (sayfa) => sayfa.evaluate(() => [...document.querySelectorAll("[data-planlama-satir-sec]")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.getAttribute("data-planlama-satir-sec")));
async function planla(sayfa, bekleMs = 4000) {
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
  const bek = Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"));
  return `yerel emir=${u.map((x) => `${x.siparisNo}:${x.adet}`).join(",") || "yok"} · yerel kalem ${(s ? s.kalemler : []).map((k) => `${k.id}→${(k.planlama && k.planlama.referansNo) || "-"}`).join(" ")} · bekleyen yazma=${bek.join(",") || "yok"}`;
});
// EKRANDAKİ HATA (kapanış 3): eski istemci başarı iletisini yazmadan ÖNCE gösterir (eski parçalı yol davranışı); sunucu reddi ayrıca hata şeridine ve
// "inceleme gerekiyor" defterine düşer. Görünen metin (KR kodlu ya da yazılamadı / inceleme satırları) ve defter anahtarları kaydedilir.
const ekranHatasi = (sayfa) => sayfa.evaluate(() => {
  const satir = (document.body.innerText || "").split("\n").map((x) => x.replace(/\s+/g, " ").trim())
    .filter((x) => /KR\d{3}|inceleme|yazılamadı|gönderilemedi|kaydedilemedi|Supabase/i.test(x));
  const inc = JSON.parse(localStorage.getItem("bekleyen:inceleme") || "{}");
  const bek = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}");
  return `şerit: ${[...new Set(satir)].slice(0, 4).map((x) => x.slice(0, 260)).join(" ‖ ") || "yok"} · inceleme defteri: ${Object.keys(inc).join(",") || "yok"}`
    + ` · bekleyen sebebi: ${Object.entries(bek).map(([k, v]) => `${k}: ${String((v && (v.hata || v.sebep || v.mesaj)) || "").slice(0, 160)}`).join(" | ") || "yok"}`;
});
const iletiler = (sayfa) => sayfa.evaluate(() => (window.__iletiler || []).map((t) => t.slice(0, 220)).join(" ‖ "));
const yaz = (...x) => console.log(...x);

(async () => {
  for (const S of SECIM) {
    yaz(`\n══ ${S} ══`);
    const db = dbKur();
    // O4: başka siparişin emri (aynı ürün) — ekranlar açılırken var, sonra silinecek.
    if (S === "O4") psql(db, "insert into public.uretim (id, siparis_no, urun_id, renk, adet, asama) select 'urt-baska', '10001', urun_id, renk, 1, 'Planlandı' from public.siparis_kalemleri where id = 'kl-inc-40'");
    const dY = yeniDurum(), dE = yeniDurum();
    let y, e;
    try {
      y = await ac(YENI, db, dY); await kartAc(YENI, y.sayfa);
      e = await ac(ESKI, db, dE); await kartAc(ESKI, e.sayfa);
      yaz("  açılış satırları YENİ:", JSON.stringify(await satirlar(y.sayfa)), "· ESKİ:", JSON.stringify(await satirlar(e.sayfa)));
      if (S === "O1") {
        let birak; const kapi = new Promise((r) => { birak = r; }); dY.bekle = kapi; dE.bekle = kapi;
        const pY = planla(y.sayfa, 5000), pE = planla(e.sayfa, 5000);
        await new Promise((r) => setTimeout(r, 1500)); birak();
        yaz("  YENİ:", await pY, "· ESKİ:", await pE);
      } else if (S === "O2") {
        yaz("  YENİ planla:", await planla(y.sayfa)); yaz("  ara SUNUCU:", ozet(await durumOku(db)));
        yaz("  ESKİ (bayat) satırlar:", JSON.stringify(await satirlar(e.sayfa)));
        yaz("  ESKİ planla:", await planla(e.sayfa, 6000));
      } else if (S === "O3") {
        yaz("  ESKİ planla:", await planla(e.sayfa, 6000)); yaz("  ara SUNUCU:", ozet(await durumOku(db)));
        yaz("  YENİ (bayat) satırlar:", JSON.stringify(await satirlar(y.sayfa)));
        yaz("  YENİ planla:", await planla(y.sayfa));
      } else if (S === "O5") {
        psql(db, "insert into public.uretim (id, siparis_no, urun_id, renk, adet, asama) select 'urt-baska', '10001', urun_id, renk, 1, 'Planlandı' from public.siparis_kalemleri where id = 'kl-inc-40'");
        yaz("  başka cihaz 10001'i açtı (doğrudan veritabanı)");
        yaz("  YENİ planla:", await planla(y.sayfa)); yaz("  ara SUNUCU:", ozet(await durumOku(db)));
        yaz("  ESKİ (bayat) satırlar:", JSON.stringify(await satirlar(e.sayfa)));
        yaz("  ESKİ planla:", await planla(e.sayfa, 6000));
      } else if (S === "O6") {
        // Kısmi: satırın tip seçicisinde "Üretilecek" (her kalemin kutusu kalan miktarla dolar), 41 numaranın kutusuna 1, "Onayla".
        const tip = e.sayfa.locator('select:visible:has(option[value="Uretim"])'); await tip.first().selectOption("Uretim"); await e.sayfa.waitForTimeout(300);
        const m41 = e.sayfa.locator('input[type="number"][max="3"]:visible'); const n41 = await m41.count();
        if (n41) { await m41.first().fill("1"); await e.sayfa.waitForTimeout(200); }
        yaz("  ESKİ kısmi miktar kutusu:", n41 ? "41 → 1 (40 → 2 tam)" : "BULUNAMADI");
        await e.sayfa.locator('button.btn-primary:visible', { hasText: "Onayla" }).first().click(); await e.sayfa.waitForTimeout(6000);
        yaz("  ESKİ planla (kısmi): tıklandı");
      } else if (S === "O7") {
        yaz("  YENİ planla:", await planla(y.sayfa)); const ara = await durumOku(db); yaz("  ara SUNUCU:", ozet(ara));
        const no = ara.emir.split(":")[0];
        await e.sayfa.waitForTimeout(4000); dE.iz.length = 0;   // eski ekran gerçek zamanlı tazelemeyle emri görür (yeniden yükleme yok)
        await ESKI.O.modulAc(e.sayfa, "Üretim"); await e.sayfa.waitForTimeout(800);
        await e.sayfa.locator(`text="${no}" >> visible=true`).first().click(); await e.sayfa.waitForTimeout(800);
        yaz("  ESKİ sil menüsü:", await ESKI.O.sagTikSec(e.sayfa, "[data-uretim-kart-serit]", "sil"));
        await e.sayfa.waitForTimeout(400);
        await e.sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
        await e.sayfa.waitForTimeout(6000);
      } else if (S === "O4") {
        psql(db, "delete from public.uretim where id = 'urt-baska'"); yaz("  başka cihaz 10001'i sildi (doğrudan veritabanı)");
        yaz("  YENİ planla:", await planla(y.sayfa)); yaz("  ara SUNUCU:", ozet(await durumOku(db)));
        yaz("  ESKİ (bayat) satırlar:", JSON.stringify(await satirlar(e.sayfa)));
        yaz("  ESKİ planla:", await planla(e.sayfa, 6000));
      }
      yaz("  YENİ iletileri:", await iletiler(y.sayfa)); yaz("  ESKİ iletileri:", await iletiler(e.sayfa));
      yaz("  YENİ istekleri:", dY.iz.join(" | ") || "yok"); yaz("  ESKİ istekleri:", dE.iz.join(" | ") || "yok");
      const son = await durumOku(db);
      yaz("  SUNUCU:", ozet(son)); yaz("  HÜKÜM:", hukum(son));
      yaz("  YENİ", await yerel(y.sayfa)); yaz("  ESKİ", await yerel(e.sayfa));
      yaz("  ESKİ ekranda hata:", await ekranHatasi(e.sayfa));
      if (y.hatalar.length || e.hatalar.length) yaz("  SAYFA HATASI:", [...y.hatalar, ...e.hatalar].join(" | "));
    } catch (h) { yaz("  HATA:", h.message.split("\n")[0]); }
    finally { if (y) await y.tarayici.close().catch(() => {}); if (e) await e.tarayici.close().catch(() => {}); }
  }
  process.exit(0);
})();
