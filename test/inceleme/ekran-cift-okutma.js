#!/usr/bin/env node
// EKRAN · ÇİFT OKUTMA / ÇİFT BASIŞ — kural sorgusu GECİKİRKEN (5 Aralık, #400 bağımsız inceleme bulgu 1).
// İnceleme: 1.744.130'da İşi Ver ve Teslim Al önce sunucunun tüketim kuralını soruyor (`await receteTuketimKuraliniTazele()`), işi sonra
// veriyor. Barkod ekranı sonucu beklemeden "alındı" yazıyor; sıradan İşi Ver'de çift basış kilidi yok. Bu sınama gerçek PostgreSQL'de
// (yerel şablon, gerçek-pg-kopru) `rpc/rct_surum` yanıtını RCT_GECIKME ms geciktirip aynı işi iki kez hızlıca okutur / basar ve
// atama · fiş · stok hareketi sayılarını ÖNCE / SONRA ölçer. Ret, bağlantı hatası ve yeniden deneme de aynı ölçümle sınanır.
// Koşu: ISTEMCI_DIZIN=<derlenmiş ağaç> KOPRU_PG=<pg> [EKRAN_SABLON=b17_156_r18] [RCT_GECIKME=2500] node test/inceleme/ekran-cift-okutma.js
const path = require("path"), { execFileSync } = require("child_process");
const { ekranAc, toastlar, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const fs = require("fs");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b17_156_r18", DB = process.env.EKRAN_DB || `co_${SABLON}`;
const GECIKME = Number(process.env.RCT_GECIKME || 2500);
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const BEKLENEN = process.env.CIFT_BEKLE || "duzeltilmis";   // "duzeltilmis" | "olcum" (yalnız ölç, beklenti yazma — hata yeniden üretimi)

(async () => {
  // Veritabanı + fikstür: tüketim hassasiyeti ekran sınamasının hazırlık aşaması (aynı şablon, aynı üretimler; th-usta personel).
  execFileSync("node", [path.join(__dirname, "ekran-tuketim-hassasiyet.js")], { env: { ...process.env, EKRAN_ASAMA: "hazirla", EKRAN_SABLON: SABLON, EKRAN_DB: DB }, stdio: "pipe" });
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("update public.cariler set barkod_kodu = 'PRS-T' where id = 'th-usta'");
  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  console.log(`ekran-cift-okutma · istemci ${SURUM} · Paket R ${RS} · şablon ${SABLON} · rct_surum gecikmesi ${GECIKME} ms · beklenti: ${BEKLENEN}`);

  // Sayılar: atama (toplam / tamamlanan), fiş (iptalsiz / toplam), stok hareketi (iptalsiz, fişe bağlı), üretim satırının sürümü.
  const say = async (no) => { const id = `th-${no.toLowerCase()}`;
    const r = (await c.query(`select
      (select count(*) from public.uretim_atamalari where uretim_id = $1)::int atama,
      (select count(*) from public.uretim_atamalari where uretim_id = $1 and coalesce(tamamlandi_mi, false))::int tamam,
      (select count(*) from public.stk_fis where uretim_id = $1 and not coalesce(iptal, false))::int fis,
      (select count(*) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = $1 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false))::int hareket,
      (select coalesce(sum(miktar), 0) from public.uretim_atamalari where uretim_id = $1)::numeric verilen`, [id])).rows[0];
    return { atama: r.atama, tamam: r.tamam, fis: r.fis, hareket: r.hareket, verilen: Number(r.verilen) }; };
  const genel = async () => (await c.query(`select (select count(*) from public.uretim_atamalari)::int a, (select count(*) from public.stk_fis)::int f, (select count(*) from public.stk_hareket)::int h`)).rows[0];

  // Her aşama ayrı tarayıcı oturumu: ağ müdahalesi aşamaya göre (gecikme / düşürme / fis_kes reddi).
  const oturum = async (ad, ag) => {
    const durum = { rctSay: 0, fisSay: 0, yazma: [], ...ag };
    const a = await ekranAc(DB, { mudahale: async (s) => {
      await s.route("**/rpc/rct_surum**", async (r) => { durum.rctSay += 1;
        if (durum.rctDus && durum.rctSay <= durum.rctDus) { await new Promise((x) => setTimeout(x, 300)); return r.abort("failed"); }
        await new Promise((x) => setTimeout(x, durum.gecikme == null ? GECIKME : durum.gecikme)); return r.fallback(); });
      await s.route("**/rpc/fis_kes**", async (r) => { durum.fisSay += 1; if (durum.fisDus && durum.fisSay <= durum.fisDus) return r.abort("failed");
        if (durum.fisRed) return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "P0001", message: "KR093 sınama reddi: tüketim satırı beklenenle aynı değil" }) });
        return r.fallback(); });
      await s.route(/\/rest\/v1\/(uretim|uretim_atamalari|rpc\/[a-z_]*yaz[a-z_]*)(\?|$)/, async (r) => { if (durum.uretimRed && r.request().method() !== "GET")
        return r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "sınama: yazma reddi" }) }); return r.fallback(); });
    } });
    a.sayfa.on("dialog", (d) => d.accept().catch(() => {}));
    // Bütün yazma istekleri (GET dışı) yolu ve yanıt durumuyla; bildirimler gözlemciyle (kısa süreli bildirim de kaçmasın).
    a.sayfa.on("response", (y) => { const q = y.request(); if (q.method() !== "GET" && /\/rest\/v1\//.test(q.url())) durum.yazma.push(`${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} ${y.status()}`); });
    await a.sayfa.evaluate(() => { window.__bildirimler = []; new MutationObserver(() => { document.querySelectorAll("[data-toast], .toast, [role=status]").forEach((t) => { const x = t.textContent.replace(/\s+/g, " ").trim(); if (x && !window.__bildirimler.includes(x)) window.__bildirimler.push(x); }); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
    return { ...a, durum };
  };
  const uretimeGit = async (s) => { await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); };
  const barkodAc = async (s) => { await uretimeGit(s); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500);
    const kutu = s.locator('input[title="Barkod"]'); await kutu.fill("PRS-T"); await kutu.press("Enter"); await s.waitForTimeout(500); return kutu; };
  // Barkod günlüğü (ekranın "son işlemler" satırları) — en yenisi başta.
  // Ekran en çok 4 satır gösterir; satırlar TEK TEK okunur (aynı metinli iki satır ayrı sayılır). `data-barkod-gunluk` varsa o, yoksa
  // "… girdi" satırının kapsayıcısı (eski sürüm).
  const gunluk = (s) => s.evaluate(() => {
    let kap = document.querySelector("[data-barkod-gunluk]");
    if (!kap) { const giris = [...document.querySelectorAll("div")].find((d) => d.children.length === 0 && / girdi$/.test(d.textContent.trim())); kap = giris && giris.parentElement; }
    return kap ? [...kap.children].map((d) => d.textContent.replace(/\s+/g, " ").trim()) : []; });
  const iletiler = []; const izle = async (s, n = 14) => { iletiler.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(500); const x = kisa(await toastlar(s), 300); if (x && !iletiler.includes(x)) iletiler.push(x); } };
  const kartAc = async (s, no) => { await uretimeGit(s); await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(500);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };

  const sonuclar = {};
  const asama = async (ad, no, ag, eylem) => {
    console.log(`\n■ ${ad}`);
    const once = await say(no), g0 = await genel();
    const o = await oturum(ad, ag); const s = o.sayfa;
    let ekran = null;
    try { ekran = await eylem(s, o); } catch (e) { console.log(`  (eylem hatası: ${kisa(e.message, 200)})`); }
    await izle(s, 12);
    const gunlukSon = await gunluk(s).catch(() => []);
    const tumBildirim = await s.evaluate(() => window.__bildirimler || []).catch(() => []);
    const yazmaOzet = Object.entries(o.durum.yazma.filter((x) => !/rct_surum/.test(x)).reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {})).map(([x, n]) => `${x}×${n}`);
    const sonra = await say(no), g1 = await genel();
    console.log(`  ${no} önce  ${JSON.stringify(once)}`);
    console.log(`  ${no} sonra ${JSON.stringify(sonra)}`);
    console.log(`  genel fark: atama ${g1.a - g0.a} · fiş ${g1.f - g0.f} · hareket ${g1.h - g0.h} · rct_surum isteği ${o.durum.rctSay} · fis_kes isteği ${o.durum.fisSay}`);
    if (gunlukSon.length) console.log(`  barkod günlüğü: ${gunlukSon.join(" ‖ ")}`);
    if (iletiler.length || tumBildirim.length) console.log(`  bildirim: ${[...new Set([...tumBildirim, ...iletiler])].join(" ‖ ")}`);
    console.log(`  yazma istekleri: ${yazmaOzet.join(" · ") || "yok"}`);
    if (ekran) console.log(`  ekran: ${JSON.stringify(ekran)}`);
    await o.tarayici.close();
    sonuclar[ad] = { once, sonra, gunluk: gunlukSon, iletiler: [...iletiler], ekran, durum: o.durum };
    return sonuclar[ad];
  };
  const fark = (r) => ({ atama: r.sonra.atama - r.once.atama, tamam: r.sonra.tamam - r.once.tamam, fis: r.sonra.fis - r.once.fis, hareket: r.sonra.hareket - r.once.hareket });
  const iki = async (s, kutu, kod) => { await kutu.fill(kod); await kutu.press("Enter"); await s.waitForTimeout(120); await kutu.fill(kod); await kutu.press("Enter"); };

  // 1) BARKOD · İŞ ALMA: K4 (verilmemiş) ana kodu iki kez hızlıca okutulur — kural yanıtı gecikirken.
  const r1 = await asama("1 · Barkod iş alma, aynı kod 120 ms arayla iki kez (kural yanıtı gecikmeli)", "K4", {}, async (s) => { const kutu = await barkodAc(s); await iki(s, kutu, "K4"); });
  // 2) BARKOD · TESLİM: K1 (verilmiş, açık parça) iki kez hızlıca okutulur.
  const r2 = await asama("2 · Barkod teslim, aynı parça 120 ms arayla iki kez (kural yanıtı gecikmeli)", "K1", {}, async (s) => { const kutu = await barkodAc(s); await iki(s, kutu, "K1"); });
  // 3) KART · İŞİ VER çift basış: C1 (verilmemiş).
  const r3 = await asama("3 · Kart İşi Ver, düğmeye 120 ms arayla iki kez (kural yanıtı gecikmeli)", "C1", {}, async (s) => { await kartAc(s, "C1");
    await s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }).last().selectOption("th-usta"); await s.waitForTimeout(300);
    const d = s.locator('button:has-text("İşi Ver"):visible').last(); await d.click(); await s.waitForTimeout(120); await d.click({ timeout: 1500 }).catch(() => {}); });
  // 4) KART · TESLİM AL çift basış: K2 (verilmiş).
  const r4 = await asama("4 · Kart Teslim Al, düğmeye 120 ms arayla iki kez (kural yanıtı gecikmeli)", "K2", {}, async (s) => { await kartAc(s, "K2");
    const d = s.locator("[data-teslim-al]:visible").first(); const f = d.locator("xpath=ancestor::div[.//table][1]");
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input"); const bed = ["1", "2", "2", "2", "1"];
    for (let i = 0; i < (await kutular.count()); i += 1) await kutular.nth(i).fill(bed[i] || "0");
    await d.click(); await s.waitForTimeout(120); await d.click({ timeout: 1500 }).catch(() => {}); });
  // 5) RET: kural sorgusu düşer (bağlantı hatası) → iş verilmez, barkod "alındı" YAZMAZ; aynı kod yeniden okutulunca (ağ düzelmiş) iş verilir.
  const r5 = await asama("5 · Barkod iş alma: kural sorgusu düşer (1. okutma) → yeniden okutma (ağ düzelmiş)", "C2", { rctDus: 1, gecikme: 200 }, async (s) => { const kutu = await barkodAc(s);
    await kutu.fill("C2"); await kutu.press("Enter"); await s.waitForTimeout(2500);
    const ilk = { gunluk: await gunluk(s), atama: (await say("C2")).atama };
    await kutu.fill("C2"); await kutu.press("Enter"); await s.waitForTimeout(3000); return { ilk }; });
  // 6) TESLİM RETİ + YENİDEN DENEME: fis_kes bağlantı hatası (1. okutma) → "KAYDEDİLMEDİ", iş elde; yeniden okutma → teslim.
  const r6 = await asama("6 · Barkod teslim: fis_kes bağlantı hatası (1. okutma, istemcinin kendi denemeleri dahil) → ağ düzelir → yeniden okutma", "K3", { fisDus: 99, gecikme: 200 }, async (s, o) => { const kutu = await barkodAc(s);
    await kutu.fill("K3"); await kutu.press("Enter"); await s.waitForTimeout(9000);
    const ilk = { gunluk: await gunluk(s), sayi: await say("K3"), fisDenemesi: o.durum.fisSay };
    o.durum.fisDus = 0;   // ağ düzeldi
    await kutu.fill("K3"); await kutu.press("Enter"); await s.waitForTimeout(4000); return { ilk }; });

  // 7) SUNUCU REDDİ (teslim): fis_kes KR093 benzeri bir ret döner (HTTP 400) → teslim yok, "KAYDEDİLMEDİ"; ret kalkınca yeniden okutma.
  const r7 = await asama("7 · Barkod teslim: sunucu reddi (fis_kes 400) → ret kalkar → yeniden okutma", "S6", { gecikme: 200, fisRed: true }, async (s, o) => { const kutu = await barkodAc(s);
    await kutu.fill("S6"); await kutu.press("Enter"); await s.waitForTimeout(4000);
    const ilk = { gunluk: await gunluk(s), sayi: await say("S6") };
    o.durum.fisRed = false; await kutu.fill("S6"); await kutu.press("Enter"); await s.waitForTimeout(4000); return { ilk }; });
  // 8) İŞ VERME YAZMASI REDDİ (eski yazma katmanı — İşi Ver fiş kesmez, `birlikteYaz` → bekleyen defter): üretim yazması 500 döner →
  // "alındı" YAZILMAZ. Ekran atamayı tutar, yazma bekleyen deftere girer (değişmeyen davranış); ret kalkınca defter dakikalık denemede gönderir.
  // Ölçülür: ret anında ekran / defter / sunucu; ret kalktıktan sonra yeniden OKUTMADAN defterin gönderip göndermediği (en çok 80 sn).
  const r8 = await asama("8 · Barkod iş alma: üretim yazması reddi (500) → ret kalkar → bekleyen defter gönderir", "S4", { gecikme: 200, uretimRed: true }, async (s, o) => { const kutu = await barkodAc(s);
    await kutu.fill("S4"); await kutu.press("Enter"); await s.waitForTimeout(5000);
    const ilk = { gunluk: await gunluk(s), atama: (await say("S4")).atama };
    const bekleyen = () => s.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")));
    ilk.bekleyen = await bekleyen();
    // Ret kalkar; yeniden OKUTMADAN bekle: bekleyen defter dakikalık denemede gönderir mi?
    o.durum.uretimRed = false; const t0 = Date.now(); let sn = null;
    for (let i = 0; i < 40; i += 1) { await s.waitForTimeout(2000); if ((await say("S4")).atama > 0) { sn = Math.round((Date.now() - t0) / 1000); break; } }
    return { ilk, defterGonderdi: sn == null ? "80 sn içinde göndermedi" : `${sn} sn sonra`, son: { atama: (await say("S4")).atama, bekleyen: await bekleyen() } }; });

  console.log("\n■ DEĞERLENDİRME");
  const f1 = fark(r1), f2 = fark(r2), f3 = fark(r3), f4 = fark(r4);
  console.log(`  fark (atama / tamamlanan / fiş / hareket): 1 ${JSON.stringify(f1)} · 2 ${JSON.stringify(f2)} · 3 ${JSON.stringify(f3)} · 4 ${JSON.stringify(f4)}`);
  if (BEKLENEN === "duzeltilmis") {
    k_("1 barkod iş alma çift okutma: TEK atama yazıldı", f1.atama, 1);
    k_("1 barkod günlüğü: tek \"alındı\" + ikinci okutma \"sürüyor\" bildirimi", [r1.gunluk.filter((x) => /çift alındı/.test(x)).length, r1.gunluk.some((x) => /sürüyor|bekleniyor/.test(x))], [1, true]);
    k_("2 barkod teslim çift okutma: tek teslim (1 tamamlanan, 1 iptalsiz fiş grubu)", [f2.tamam, f2.fis > 0, r2.gunluk.filter((x) => /teslim edildi/.test(x)).length], [1, true, 1]);
    k_("2 ikinci okutma \"KAYDEDİLMEDİ\" YAZMADI, \"bekleniyor\" yazdı", [r2.gunluk.some((x) => /KAYDEDİLMEDİ/.test(x)), r2.gunluk.some((x) => /bekleniyor/.test(x))], [false, true]);
    k_("1 ikinci okutma tek üretim yazması (PATCH uretim ×1)", r1.durum.yazma.filter((x) => /^PATCH uretim /.test(x)).length, 1);
    k_("3 kart İşi Ver çift basış: TEK atama", f3.atama, 1);
    k_("4 kart Teslim Al çift basış: tek teslim", f4.tamam, 1);
    k_("5 kural düşünce: 1. okutmada atama YOK ve \"alındı\" YAZILMADI", [r5.ekran && r5.ekran.ilk.atama - r5.once.atama, (r5.ekran && r5.ekran.ilk.gunluk || []).some((x) => /çift alındı/.test(x))], [0, false]);
    k_("5 yeniden okutma (ağ düzelmiş): iş verildi, tek atama", fark(r5).atama, 1);
    k_("6 fis_kes düşünce: 1. okutmada teslim YOK, \"KAYDEDİLMEDİ\" yazıldı", [r6.ekran && r6.ekran.ilk.sayi.tamam - r6.once.tamam, (r6.ekran && r6.ekran.ilk.gunluk || []).some((x) => /KAYDEDİLMEDİ/.test(x))], [0, true]);
    k_("6 yeniden okutma: teslim edildi (1 tamamlanan)", fark(r6).tamam, 1);
    k_("7 sunucu reddi: 1. okutmada teslim YOK, \"KAYDEDİLMEDİ\" yazıldı, \"teslim edildi\" yazılmadı", [r7.ekran && r7.ekran.ilk.sayi.tamam - r7.once.tamam, (r7.ekran && r7.ekran.ilk.gunluk || []).some((x) => /KAYDEDİLMEDİ/.test(x)), (r7.ekran && r7.ekran.ilk.gunluk || []).some((x) => /teslim edildi/.test(x))], [0, true, false]);
    k_("7 ret kalkınca yeniden okutma: teslim edildi", fark(r7).tamam, 1);
    // v1.744.155: geçici yazma reddi (500) kayıt bekleyen defterde, kendiliğinden gönderilecek → "KAYDEDİLMEDİ" DEĞİL, "Cihazda bekliyor —
    // yeniden okutmayın" (kullanıcı: "Sonradan otomatik gönderilecek kayda 'KAYDEDİLMEDİ' deme"). 148'de beklenen KAYDEDİLMEDİ'ydi.
    k_("8 yazma reddi: 1. okutmada \"alındı\" ve \"KAYDEDİLMEDİ\" YAZILMADI, \"Cihazda bekliyor — yeniden okutmayın\" yazıldı", [(r8.ekran && r8.ekran.ilk.gunluk || []).some((x) => /çift alındı/.test(x)), (r8.ekran && r8.ekran.ilk.gunluk || []).some((x) => /KAYDEDİLMEDİ/.test(x)), (r8.ekran && r8.ekran.ilk.gunluk || []).some((x) => /Cihazda bekliyor — yeniden okutmayın/.test(x))], [false, false, true]);
    k_("8 ret anında sunucuda atama yok, yazma bekleyen defterde", [r8.ekran && r8.ekran.ilk.atama - r8.once.atama, (r8.ekran && r8.ekran.ilk.bekleyen || []).includes("uretim:siparisler")], [0, true]);
    k_("8 ret kalkınca defter gönderdi: tek atama, defter boş", [fark(r8).atama, (r8.ekran && r8.ekran.son.bekleyen || []).length], [1, 0]);
  }
  console.log(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(9); });
