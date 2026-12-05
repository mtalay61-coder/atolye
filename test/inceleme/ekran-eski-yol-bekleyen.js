#!/usr/bin/env node
// EKRAN · ESKİ YAZMA YOLU — YARIM KAYIT VE BEKLEYEN KAYDIN SESSİZ BOŞALMASI (5 Aralık, #400 açık bulgu, 169 §8.3).
// Kullanıcı: "Atama ve cari yazılıp stok yazılmaması, özellikle bekleyen kaydın stok gönderilmeden boşalması sorununu yerelde çöz. Sunucuda
// tamamlanmayan işlem başarılı görünmesin; gönderilmemiş tüketim kaybolmasın. Sonradan otomatik gönderilecek kayda 'KAYDEDİLMEDİ' deme;
// 'Cihazda bekliyor — yeniden okutmayın' göster. Kesin ret ile bekleyen işlemi ayır; tekrar okutma ve sayfa yenilemede çift kayıt oluşmadığını
// doğrula." Bu sınama gerçek PostgreSQL + gerçek istemci (fiş defteri KAPALI → eski yol) ile üç durumu ölçer; denetimler isteğin kendisidir
// (düzeltme öncesi istemcide KALDI satırları önce kanıtıdır):
//   A · KR091 (K2, ağ açık, reçete Kesim'de): Paket R ≥ 17 reçeteye bağlı tüketimi yalnız fiş defteri işleminde kabul eder (`rct_varyant_coz`,
//       `rct.fis_kes`). Eski yol bu tüketimi asla yazamaz. Beklenen: teslim BAŞLAMAZ, "TESLİM KAYDEDİLMEDİ", sunucuda atama / stok / cari 0,
//       bekleyen defter boş, iş ustada açık.
//   B · YARIŞ (K1, reçete başka adımda — tüketim yok; mamul girişi + işçilik): değişiklik yoklaması buluttan stok okurken (okuma TUTULUR)
//       K1 teslim edilir, yazmalar ağda düşer, sonra okuma bırakılır. Önceki kod okumanın başında bekleyeni denetliyor, okuma bitince ekranı ve
//       fark tabanını bulut hâline çeviriyordu → bekleyen stok değişikliği ezilir, sonraki "başarılı" gönderim boş gider, defter boşalır.
//       Beklenen: "Cihazda bekliyor — yeniden okutmayın"; yoklama bekleyeni ezmez; ağ düzelince stok + cari + atama BİR KEZ yazılır.
//   C · TEKRAR OKUTMA + SAYFA YENİLEME (K3, B ile aynı kurgu): ağ yokken teslim → bekliyor; aynı kod yeniden okutulur; sayfa (ağ yokken)
//       yenilenir; ağ gelir; yine okutulur ve yine yenilenir. Beklenen: her kayıt sunucuda TEK (atama 1, mamul hareketi 5, işçilik 1).
// Koşu: ISTEMCI_DIZIN=<derlenmiş ağaç> KOPRU_PG=<pg> [EKRAN_SABLON=b17_156] node test/inceleme/ekran-eski-yol-bekleyen.js
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const { ekranAc, yenile, toastlar, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b17_156", DB = process.env.EKRAN_DB || `eyb_${SABLON}`;
// Sürüm DERLENMİŞ paketten okunur (önce / sonra kanıtında kaynak ile derleme ayrışabilir).
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "test/test.html"), "utf8").match(/SURUM = "([^"]+)"/) || [])[1];
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
// Fiş defteri kapalı: ortak.js stk_ayar satırından `fis_aktif`i KURAL_PROVASI=1 + PROVA_FISSIZ=1 ile çıkarır (ekran-eski-yol-ret ile aynı).
process.env.KURAL_PROVASI = "1"; process.env.PROVA_FISSIZ = "1"; process.env.PROVA_DIZIN = process.env.PROVA_DIZIN || require("os").tmpdir() + "/eski-yol-bekleyen-prova";
const BEKLIYOR = /Cihazda bekliyor — yeniden okutmayın/;

(async () => {
  execFileSync("node", [path.join(__dirname, "ekran-tuketim-hassasiyet.js")], { env: { ...process.env, EKRAN_ASAMA: "hazirla", EKRAN_SABLON: SABLON, EKRAN_DB: DB }, stdio: "pipe" });
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("update public.cariler set barkod_kodu = 'PRS-T' where id = 'th-usta'");
  const sayi = async (no) => (await c.query(`select
      (select count(*) from public.uretim_atamalari where uretim_id = $1 and coalesce(tamamlandi_mi, false))::int teslim,
      (select count(*) from public.stk_hareket where uretim_id = $1 and not coalesce(iptal, false))::int stok_hareket,
      (select coalesce(sum(miktar), 0)::text from public.stk_hareket where uretim_id = $1 and urun_id = 'ekr-bot' and not coalesce(iptal, false)) mamul,
      (select count(*) from public.stk_hareket where uretim_id = $1 and urun_id <> 'ekr-bot' and not coalesce(iptal, false))::int tuketim,
      (select count(*) from public.car_hareket where uretim_id = $1 and not coalesce(iptal, false))::int iscilik`, [`th-${no.toLowerCase()}`])).rows[0];
  console.log(`ekran-eski-yol-bekleyen · istemci ${SURUM} · Paket R ${(await c.query("select public.rct_surum() s")).rows[0].s} · şablon ${SABLON} · fiş defteri: KAPALI (eski yol)`);

  // HER SENARYO AYRI SAYFADA: düzeltme öncesi A'nın yazması asılı kalıyor (eski yolun reçeteli zarfı kendi üretim yazmasını bekliyor — 030
  // `receteBagiEmriBekle` → `uretimYazimiBekle`), "yolda" yazma aynı sayfada stok yoklamasını ve sonraki yazmaları süresiz durduruyordu.
  // B / C o kilidin değil kendi kusurlarının kanıtı olsun diye her senaryo yeni sayfa (yeni bellek; veritabanı ve kurgu ortak).
  const oturum = async () => {
    const durum = { dus: false, tut: false, tutulan: [], yazma: [] };
    const a = await ekranAc(DB, { mudahale: async (s) => {
      // Ekranın durumu (uretim / stok) IndexedDB'de; sınama gözlemi için App durum referansı açılır (yalnız okuma — 100 `__TANI`).
      await s.addInitScript(() => { window.__TANI_AC = true; });
      // YEREL DEPO YENİLEMEDE KALICI: uygulamada `window.storage` IndexedDB'dir (depo-koprusu.js) ve sayfa yenilenince durur; sınama
      // düzeneğinin deposu (ortak.js) ise bellekte ve her yüklemede tohuma döner. Yenilemeden önce depo sessionStorage'a alınır, yeni
      // yüklemede tohumun üstüne geri konur — yoksa "yenilemede kayıt kayboldu" düzeneğin yan etkisi olurdu (ilk koşuda öyle ölçüldü).
      await s.addInitScript(() => { const y = sessionStorage.getItem("__depoYedek"); if (!y) return; const ek = JSON.parse(y);
        if (window.__depo) { Object.assign(window.__depo, ek); return; }
        let d; Object.defineProperty(window, "__depo", { configurable: true, get() { return d; }, set(v) { d = v; if (v) Object.assign(v, ek); } }); });
      await s.route(/\/rest\/v1\//, async (r) => { const q = r.request();
        // Ağ düşmesi: okumalar ve kural sorgusu DIŞINDAKİ bütün yazmalar düşer.
        if (durum.dus && q.method() !== "GET" && q.method() !== "HEAD" && !/rpc\/rct_surum/.test(q.url())) return r.abort("failed");
        // Yoklamanın stok okuması tutulur (yarış penceresi): bırakılınca gerçek veritabanına gider.
        if (durum.tut && q.method() === "GET" && /\/rest\/v1\/(urunler|varyantlar|stok_hareketleri|stk_)/.test(q.url())) {
          await new Promise((b) => durum.tutulan.push(b)); }
        return r.fallback(); });
    } });
    const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    s.on("response", async (y) => { const q = y.request(); if (q.method() === "GET" || q.method() === "HEAD" || !/\/rest\/v1\//.test(q.url())) return;
      let g = ""; if (y.status() >= 400) g = kisa(await y.text().catch(() => ""), 160);
      durum.yazma.push(`${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} ${y.status()}${g ? ` «${g}»` : ""}`); });
    s.on("requestfailed", (q) => { if (/\/rest\/v1\//.test(q.url()) && q.method() !== "GET" && q.method() !== "HEAD") durum.yazma.push(`${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} DÜŞTÜ`); });
    const yerel = async (no) => s.evaluate((no) => {
      const bek = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"), kay = JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}");
      const g = (window.__TANI && window.__TANI.current) || {};
      const ur = (g.uretim || []).find((u) => u.siparisNo === no || u.takipKodu === no) || {};
      const at = ((ur.prosesIlerleme || [])[0] || {}).atamalar || [];
      const bot = (g.stok || []).find((p) => p.id === "ekr-bot") || {};
      const gk = document.querySelector("[data-barkod-gunluk]") || ([...document.querySelectorAll("div")].find((d) => d.children.length === 0 && / girdi$/.test(d.textContent.trim())) || {}).parentElement;
      return { defter: Object.entries(bek).map(([k, v]) => `${k}${v.inceleme ? ` (İNCELEME ${v.kod || ""})` : ""}`).sort(),
        kayitDefteri: Object.keys(kay).sort(), atamaSayisi: at.length, teslimEdilen: at.filter((x) => x.tamamlandiMi).length,
        mamulHareket: (bot.hareketler || []).filter((h) => h.uretimId === ur.id).length,
        gunluk: gk ? [...gk.children].map((d) => d.textContent.replace(/\s+/g, " ").trim()) : [] }; }, no);
    const yaz = async (baslik, no) => { const y = await yerel(no); const t = kisa(await toastlar(s), 400);
      console.log(`\n■ ${baslik}`);
      console.log(`  sunucu ${no}: ${JSON.stringify(await sayi(no))}`);
      console.log(`  yerel ${no}: atama ${y.atamaSayisi} (teslim ${y.teslimEdilen}) · mamul hareketi ${y.mamulHareket} · bekleyen defter [${y.defter.join(", ")}] · kayıt defteri [${y.kayitDefteri.join(", ")}]`);
      console.log(`  barkod günlüğü: ${y.gunluk.slice(0, 3).join(" ‖ ") || "—"}`);
      if (t) console.log(`  bildirim: ${t}`);
      console.log(`  yazma istekleri: ${durum.yazma.splice(0).join(" · ") || "yok"}`);
      return y; };
    const barkodAc = async () => {
      await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500);
      await okut("PRS-T"); };
    const okut = async (kod, bekle = 500) => { const kutu = s.locator('input[title="Barkod"]'); await kutu.fill(kod); await kutu.press("Enter"); await s.waitForTimeout(bekle); };
    const ilkSatir = (y) => y.gunluk[0] || "";
    const yenileKalici = async () => { await s.evaluate(() => sessionStorage.setItem("__depoYedek", JSON.stringify(window.__depo || {}))); await yenile(s); };
    await barkodAc();
    return { s, durum, yaz, okut, barkodAc, ilkSatir, yenileKalici, kapat: () => a.tarayici.close().catch(() => {}) };
  };

  // ---- A · KR091: reçeteye bağlı tüketim eski yoldan (ağ açık) ----
  let { s, durum, yaz, okut, barkodAc, ilkSatir, yenileKalici, kapat } = await oturum();
  await okut("K2", 20000);
  const yA = await yaz("A · K2 eski yoldan teslim, ağ AÇIK, reçete Kesim'de (Paket R 17: reçeteye bağlı tüketim yalnız fiş defterinden)", "K2");
  const sA = await sayi("K2");
  k_("A barkod 'teslim edildi' YAZMAZ, 'TESLİM KAYDEDİLMEDİ' yazar", [/teslim edildi/.test(ilkSatir(yA)), /TESLİM KAYDEDİLMEDİ/.test(ilkSatir(yA))], [false, true]);
  k_("A sunucuda yarım kayıt yok: atama / stok / işçilik 0", [sA.teslim, sA.stok_hareket, sA.iscilik], [0, 0, 0]);
  k_("A bekleyen defter boş, iş ustada açık (yerel teslim 0)", [yA.defter, yA.teslimEdilen], [[], 0]);

  // Reçete Kesim'den alınır (B / C: tüketim yok — mamul girişi + işçilik; eski yolun sunucuda kabul edilen biçimi).
  await c.query(`update public.urunler set recete = (select jsonb_agg(jsonb_set(r, '{proses}', '"Yok"')) from jsonb_array_elements(recete) r) where id = 'ekr-bot'`);
  await kapat();

  // ---- B · YARIŞ ----
  ({ s, durum, yaz, okut, barkodAc, ilkSatir, yenileKalici, kapat } = await oturum());
  await s.waitForTimeout(14000);   // açılış yazmaları "kendi yazması" penceresinden (12 sn) çıksın; ilk yoklama sayaçları görsün
  durum.yazma.splice(0);

  durum.tut = true;
  await c.query("update public.urunler set paketleme_notu = coalesce(paketleme_notu, '') || '.' where id = 'h-ip'");   // başka cihaz: stok sayacı artar
  for (let i = 0; i < 40 && !durum.tutulan.length; i += 1) await s.waitForTimeout(500);
  console.log(`\n■ B · yoklama stok okumasına başladı (tutulan istek ${durum.tutulan.length})`);
  durum.dus = true;
  await okut("K1", 6000);
  const yB1 = await yaz("B1 · K1 teslim, yazmalar ağda düştü (yoklama okuması hâlâ tutuluyor)", "K1");
  durum.tut = false; durum.tutulan.splice(0).forEach((b) => b());
  await s.waitForTimeout(6000);
  const yB2 = await yaz("B2 · yoklama okuması bırakıldı (bulut hâli geldi)", "K1");
  k_("B barkod 'Cihazda bekliyor — yeniden okutmayın' (KAYDEDİLMEDİ değil, teslim edildi değil)", [BEKLIYOR.test(ilkSatir(yB1)), /KAYDEDİLMEDİ|teslim edildi/.test(ilkSatir(yB1))], [true, false]);
  k_("B yoklama bekleyeni EZMEDİ: yerel mamul hareketi 5, bekleyen defterde stok + cari + üretim", [yB2.mamulHareket, ["cari:data", "stok:items", "uretim:siparisler"].every((x) => yB2.defter.includes(x))], [5, true]);
  durum.dus = false; await s.waitForTimeout(75000);
  const yB3 = await yaz("B3 · ağ düzeldi, 75 sn (dakikalık kendiliğinden gönderim)", "K1");
  const sB = await sayi("K1");
  k_("B sunucu: atama 1 · mamul hareketi 5 (+8) · tüketim 0 · işçilik 1", [sB.teslim, sB.stok_hareket, Number(sB.mamul), sB.tuketim, sB.iscilik], [1, 5, 8, 0, 1]);
  k_("B defter ancak gönderilince boşaldı", yB3.defter, []);

  await kapat();

  // ---- C · TEKRAR OKUTMA + SAYFA YENİLEME ----
  ({ s, durum, yaz, okut, barkodAc, ilkSatir, yenileKalici, kapat } = await oturum());
  durum.dus = true;
  await okut("K3", 6000);
  const yC1 = await yaz("C1 · K3 teslim, ağ yok", "K3");
  k_("C1 barkod 'Cihazda bekliyor — yeniden okutmayın'", BEKLIYOR.test(ilkSatir(yC1)), true);
  await okut("K3", 4000);
  const yC2 = await yaz("C2 · K3 yeniden okutuldu (ağ yok)", "K3");
  k_("C2 yeniden okutma hiçbir şey eklemedi (yerel atama / mamul hareketi aynı) ve uyardı", [yC2.atamaSayisi, yC2.mamulHareket, BEKLIYOR.test(ilkSatir(yC2))], [yC1.atamaSayisi, yC1.mamulHareket, true]);
  await yenileKalici(); await s.waitForTimeout(3000);
  const yC3 = await yaz("C3 · sayfa yenilendi (ağ yok)", "K3");
  k_("C3 yenilemeden sonra bekleyen kayıt ve yerel teslim duruyor", [yC3.teslimEdilen, yC3.mamulHareket, yC3.defter.includes("stok:items")], [1, 5, true]);
  durum.dus = false; await s.waitForTimeout(75000);
  const yC4 = await yaz("C4 · ağ düzeldi, 75 sn", "K3");
  const sC4 = await sayi("K3");
  k_("C4 sunucu: atama 1 · mamul hareketi 5 · işçilik 1 · defter boş", [sC4.teslim, sC4.stok_hareket, sC4.iscilik, yC4.defter], [1, 5, 1, []]);
  await barkodAc(); await okut("K3", 5000);
  await yenileKalici(); await s.waitForTimeout(20000);
  const yC5 = await yaz("C5 · ağ varken K3 yeniden okutuldu + sayfa yeniden yenilendi, 20 sn", "K3");
  k_("C5 çift kayıt yok (sunucu C4 ile aynı)", await sayi("K3"), sC4);
  k_("C5 K1 de değişmedi (B ile aynı)", await sayi("K1"), sB);

  console.log(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  await kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(9); });
