#!/usr/bin/env node
// EKRAN · ESKİ YAZMA YOLU (fiş defteri kapalı) — RET SONRASI EKRAN VE BEKLEYEN KAYITLAR (5 Aralık, #400 bağımsız inceleme bulgu 3).
// İnceleme: fiş defteri kurulu değilken (`fisKesYolu()` yanlış) teslim ekranı önce yerelde uygular, yazmayı sonra gönderir; düşen yazma
// bekleyen deftere girer ve yeniden gönderilir. Tüketim R17 kuralıyla hesaplandıktan SONRA 163 kurulursa (R18) yeniden gönderimdeki yük eski
// kuralladır → R18 KR093 ile reddeder: ekranda tüketim var, sunucuda yok. Bu sınama bunu gerçek PostgreSQL'de ÖLÇER (beklenti yazmaz):
//   A) R17, fiş defteri kapalı (ayar satırında `fis_aktif` yok); K1 barkodla teslim edilir, yazma istekleri DÜŞER (ağ).
//   B) 163 kurulur (gerçek uygula dosyası, aynı veritabanı).
//   C) Ağ düzelir; 70 sn beklenir (bekleyen defter dakikada bir kendiliğinden gönderir). Sonra "Yeniden dene" (varsa) bir kez basılır.
// Her adımda: barkod günlüğü, bildirimler, yazma istekleri (durum + ret gövdesi), bekleyen defter, inceleme şeridi, sunucudaki K1 sayıları.
// Koşu: ISTEMCI_DIZIN=<derlenmiş ağaç> KOPRU_PG=<pg> [EKRAN_SABLON=b17_156] [EY_163=0] node test/inceleme/ekran-eski-yol-ret.js
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const { ekranAc, toastlar, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b17_156", DB = process.env.EKRAN_DB || `ey_${SABLON}`;
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const SQL163 = fs.readFileSync(path.join(__dirname, "../../stok-v2/guvenlik/163-tuketim-hassasiyet-r18-uygula.sql"), "utf8");
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);

// Fiş defteri kapalı: `fis_aktif` sütunu yoksa istemci eski yazma yolunu kullanır (045 v2AyarlariniOku). Test altyapısı (ortak.js) stk_ayar
// satırından bu sütunu KURAL_PROVASI=1 + PROVA_FISSIZ=1 ile çıkarır (ayar satırını ortak.js köprüden SONRA verir; prova kipinin sahte fis_kes
// rotaları köprüden ÖNCE kayıtlı — gerçek veritabanı esas). Prova kaydı PROVA_DIZIN'e düşer.
process.env.KURAL_PROVASI = "1"; process.env.PROVA_FISSIZ = "1"; process.env.PROVA_DIZIN = process.env.PROVA_DIZIN || require("os").tmpdir() + "/eski-yol-prova";
(async () => {
  execFileSync("node", [path.join(__dirname, "ekran-tuketim-hassasiyet.js")], { env: { ...process.env, EKRAN_ASAMA: "hazirla", EKRAN_SABLON: SABLON, EKRAN_DB: DB }, stdio: "pipe" });
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("update public.cariler set barkod_kodu = 'PRS-T' where id = 'th-usta'");
  const rs = async () => Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const sayi = async () => (await c.query(`select
      (select count(*) from public.uretim_atamalari where uretim_id = 'th-k1' and coalesce(tamamlandi_mi, false))::int teslim,
      (select count(*) from public.stk_fis where uretim_id = 'th-k1' and not coalesce(iptal, false))::int fis,
      (select count(*) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = 'th-k1' and not coalesce(h.iptal, false))::int hareket,
      (select coalesce(sum(miktar), 0)::text from public.stk_hareket where urun_id = 'h-koli' and not coalesce(iptal, false)) koli_stok,
      (select coalesce(p ->> 'tamamlandiMi', '?') from public.uretim u, jsonb_array_elements(u.proses_ilerleme) p where u.id = 'th-k1' limit 1) adim_tamam`)).rows[0];
  console.log(`ekran-eski-yol-ret · istemci ${SURUM} · başlangıç Paket R ${await rs()} · şablon ${SABLON} · fiş defteri: KAPALI (sınama)`);
  console.log(`  sunucu başta: ${JSON.stringify(await sayi())}`);

  const durum = { dus: false, yazma: [] };
  const a = await ekranAc(DB, { mudahale: async (s, k) => {
    // Ağ düşmesi: kural sorgusu ve okumalar DIŞINDAKİ bütün yazmalar (rpc/*_yaz, uretim, cariler…) düşer.
    await s.route(/\/rest\/v1\//, async (r) => { const q = r.request();
      if (durum.dus && q.method() !== "GET" && q.method() !== "HEAD" && !/rpc\/rct_surum/.test(q.url())) return r.abort("failed");
      return r.fallback(); });
  } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  s.on("response", async (y) => { const q = y.request(); if (q.method() === "GET" || !/\/rest\/v1\//.test(q.url())) return;
    let g = ""; if (y.status() >= 400) g = kisa(await y.text().catch(() => ""), 220);
    durum.yazma.push(`${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} ${y.status()}${g ? ` «${g}»` : ""}`); });
  s.on("requestfailed", (q) => { if (/\/rest\/v1\//.test(q.url()) && q.method() !== "GET") durum.yazma.push(`${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} DÜŞTÜ`); });
  const bildirimIzle = async () => s.evaluate(() => { window.__bildirimler = window.__bildirimler || []; if (window.__bGozcu) return; window.__bGozcu = new MutationObserver(() => { document.querySelectorAll("[data-toast], .toast, [role=status]").forEach((t) => { const x = t.textContent.replace(/\s+/g, " ").trim(); if (x && !window.__bildirimler.includes(x)) window.__bildirimler.push(x); }); }); window.__bGozcu.observe(document.body, { childList: true, subtree: true, characterData: true }); });
  const durumOku = async (baslik) => {
    for (let i = 0; i < 10; i += 1) { await s.waitForTimeout(400); const t = kisa(await toastlar(s), 300); if (t) await s.evaluate((x) => { window.__bildirimler = window.__bildirimler || []; if (!window.__bildirimler.includes(x)) window.__bildirimler.push(x); }, t); }
    const e = await s.evaluate(() => {
      const gk = document.querySelector("[data-barkod-gunluk]") || ([...document.querySelectorAll("div")].find((d) => d.children.length === 0 && / girdi$/.test(d.textContent.trim())) || {}).parentElement;
      const bek = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}");
      const serit = document.querySelector("[data-bekleyen-yazma]"); const inc = document.querySelector("[data-inceleme-gerekiyor]");
      return { gunluk: gk ? [...gk.children].map((d) => d.textContent.replace(/\s+/g, " ").trim()).slice(0, 3) : [],
        bekleyen: Object.entries(bek).map(([k, v]) => `${k} (${v.tablo}${v.inceleme ? `, İNCELEME ${v.kod || ""}` : ""}, deneme ${v.deneme}): ${String(v.hata || "").slice(0, 160)}`),
        serit: serit ? serit.textContent.replace(/\s+/g, " ").trim().slice(0, 240) : "", inceleme: inc ? inc.textContent.replace(/\s+/g, " ").trim().slice(0, 300) : "",
        bildirim: (window.__bildirimler || []).splice(0) }; });
    console.log(`\n■ ${baslik}`);
    console.log(`  sunucu K1: ${JSON.stringify(await sayi())} · Paket R ${await rs()}`);
    if (e.gunluk.length) console.log(`  barkod günlüğü: ${e.gunluk.join(" ‖ ")}`);
    console.log(`  bildirim: ${e.bildirim.join(" ‖ ") || "yok"}`);
    console.log(`  yazma istekleri: ${durum.yazma.splice(0).join(" · ") || "yok"}`);
    console.log(`  bekleyen defter: ${e.bekleyen.join(" | ") || "boş"}`);
    console.log(`  şerit: ${e.serit || "yok"}${e.inceleme ? ` · inceleme şeridi: ${e.inceleme}` : ""}`);
    return e; };

  // A) teslim, yazmalar düşer
  await bildirimIzle();
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500);
  const kutu = s.locator('input[title="Barkod"]'); await kutu.fill("PRS-T"); await kutu.press("Enter"); await s.waitForTimeout(500);
  durum.dus = true; await kutu.fill("K1"); await kutu.press("Enter"); await s.waitForTimeout(9000);
  await durumOku("A · R17, fiş defteri kapalı: K1 barkodla teslim, yazmalar ağda düştü");
  // B) 163 kurulur
  // EY_163=0: 163 KURULMAZ (karşılaştırma — sunucunun reddi 163'ten bağımsız mı).
  if (process.env.EY_163 !== "0") { await c.query(SQL163); console.log(`\n■ B · 163 kuruldu: Paket R ${await rs()}`); }
  else console.log(`\n■ B · 163 KURULMADI (karşılaştırma): Paket R ${await rs()}`);
  // C) ağ düzelir, sayfa yenilenir (bekleyen defter açılışta gönderilir)
  // (Sayfa yenilenmez: sınama altyapısında yenileme oturumu düşürüyor. Uygulama bekleyenleri dakikada bir kendiliğinden gönderir — 100-app.)
  durum.dus = false; await s.waitForTimeout(70000);
  await durumOku("C · ağ düzeldi, 70 sn (dakikalık kendiliğinden yeniden gönderim)");
  const gonder = s.locator("[data-bekleyen-gonder]:visible");
  if (await gonder.count()) { await gonder.first().click().catch(() => {}); await s.waitForTimeout(8000); await durumOku("D · \"Yeniden dene\" bir kez basıldı"); }
  else console.log("\n■ D · \"Yeniden dene\" düğmesi yok (bekleyen kalmadı ya da yalnız inceleme)");
  await a.tarayici.close(); await c.end(); process.exit(0);
})().catch((e) => { console.error("HATA", e); process.exit(9); });
