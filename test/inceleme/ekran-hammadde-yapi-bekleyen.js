#!/usr/bin/env node
// EKRAN SINAMASI — "BELİRLE" + BEKLEYEN YAZMA / OKUMA HATASI / TOPARLANMA (4 Aralık, 1.744.120 adayı).
// Kullanıcı: "Gerçek PG ile şu durumları da test et: aynı kartta ve başka kartta bekleyen stok yazması varken 'Belirle', RPC başarılı
// olduktan sonra okuma hatası ve bağlantı düzelince toparlanma. Yerel değişiklikler kaybolmasın, çift yazma oluşmasın, ekran sonunda
// sunucuyla eşleşsin."
// Düzenek: gerçek yerel PostgreSQL (şablon b17_156; `urunler_surum` her UPDATE'te sürümü +1), uygulama gerçek-pg-kopru ile yazar. Hata
// sayfa rotasıyla üretilir (köprüden ÖNCE denenir): 503 = sunucu hatası (bağlantı kilidi açılmaz, yazma bekleyen deftere düşer).
// "Bağlantı düzeldi" = rota kaldırılır + tarayıcıya "online" olayı (uygulama bekleyenleri bu olayla, ayrıca dakikada bir yeniden gönderir).
//   7  AYNI KART · KART-P: stok kodu "P-01" yazılamaz (503 → bekleyen) → aynı kartta Belirle → bağlantı düzelir
//   8  BAŞKA KART · KART-Q'da "Q-01" bekliyor → KART-R'de Belirle → bağlantı düzelir
//   9  OKUMA HATASI · KART-S: Belirle (RPC kabul), hemen ardından ürün okuması 503 → bağlantı düzelir → (sonra) stok kodu "S-01"
// Her adımda: ürün PATCH'leri (kart@koşul sürümü→dönen satır) · RPC · bekleyen defter · çakışma şeridi · sunucu ↔ ekran ↔ yerel kopya.
// Koşu: ISTEMCI_DIZIN=<test/test.html derlenmiş ağaç> KOPRU_PG=<pg modülü> PW_CHROMIUM=… node test/inceleme/ekran-hammadde-yapi-bekleyen.js
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b17_156", DB = "hy_bekleyen_ekran";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 260) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const CAKISMA = /Bu kaydı başka bir bilgisayar değiştirdi/;

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  const hy = (await c.query("select public.hy_surum() s")).rows[0].s;
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  const kartlar = [["h-p", "KART-P", 995], ["h-q", "KART-Q", 996], ["h-r", "KART-R", 997], ["h-s", "KART-S", 998]];
  for (const [id, ad, no] of kartlar) {
    await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no, surum) values ($1, $2, 'Hammadde', null, 'Boyut', 'adet', $3, 11)`, [id, ad, no]);
    await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ($1, $2, null, null)`, [`v-${id}`, id]);
  }
  await c.query("commit");
  const durum = async (u) => (await c.query(`select surum, coalesce(renk_kullanimi, '∅') || '/' || coalesce(olcu_kullanimi, '∅') alan, coalesce(ek ->> 'stokKodu', '') kod
     from public.urunler where id = $1`, [u])).rows[0];

  const A = await ekranAc(DB, { mudahale: async (s) => {
    await s.addInitScript(() => { window.__TANI_AC = true; });   // ekrandaki bellek (100 __TANI, yalnız okuma)
    // Hata rotaları (köprüden sonra kaydedilir → önce bunlar denenir). Bayraklar sayfa dışından değiştirilir.
    await s.route("**/rest/v1/urunler**", (r) => {
      const m = r.request().method(), u = r.request().url();
      if (A_bayrak.yazmaDus && ["PATCH", "POST"].includes(m)) return r.fulfill({ status: 503, contentType: "application/json", body: '{"message":"sınama: yazma düştü"}' });
      if (A_bayrak.okumaDus && m === "GET" && !/select=\*/.test(decodeURIComponent(u))) return r.fulfill({ status: 503, contentType: "application/json", body: '{"message":"sınama: okuma düştü"}' });
      return r.fallback();
    });
  } });
  const sa = A.sayfa; sa.on("dialog", (d) => d.accept().catch(() => {}));
  // Ağ gözlemi: ürün PATCH'leri + RPC (durum, KR kodu) + düşen okumalar.
  A.istek = []; sa.on("requestfinished", async (r) => { const u = decodeURIComponent(r.url());
    if (!/\/rest\/v1\/(urunler\?|rpc\/hy_kart_kullanim_degistir)/.test(u)) return;
    let durum_ = 0, govde = ""; try { const yy = await r.response(); durum_ = yy ? yy.status() : 0; govde = yy ? await yy.text() : ""; } catch (_) { /* yok */ }
    A.istek.push({ m: r.method(), u, durum: durum_, govde }); });
  const dilim = () => { const d = A.istek.slice(A.okunan || 0); A.okunan = A.istek.length; return d; };
  const satirSay = (g) => { try { const j = JSON.parse(g); return Array.isArray(j) ? j.length : "?"; } catch (_) { return "?"; } };
  const ozet = (d) => ({
    patch: d.filter((x) => x.m === "PATCH").map((x) => `${(x.u.match(/id=eq\.([^&]+)/) || [])[1]}@${(x.u.match(/surum=eq\.(\d+)/) || [])[1]}→${x.durum === 200 ? satirSay(x.govde) + " satır" : x.durum}`),
    rpc: d.filter((x) => /rpc\/hy_kart/.test(x.u)).map((x) => `${x.durum}${(x.govde.match(/KR\d{3}/) || [""])[0] ? " " + x.govde.match(/KR\d{3}/)[0] : ""}`),
    okumaDus: d.filter((x) => x.m === "GET" && x.durum === 503).length,
  });
  const kartAc = async (ad) => { await O.modulAc(sa, "Stok"); await sa.waitForTimeout(700);
    const tikla = () => sa.evaluate((urunAd) => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === urunAd && e.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return true; } } return false; }, ad);
    if (!(await tikla())) { await sa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^Hammadde/.test(x.textContent.trim())); if (b) b.click(); }); await sa.waitForTimeout(700); await tikla(); }
    await sa.waitForTimeout(900); };
  const K = (id) => sa.locator(`[data-urun-karti="${id}"]`);
  // Seçim paneli açıksa (ör. ret sonrası açık kalır) doğrudan kullanılır; değilse "Belirle" ile açılır.
  const belirle = async (id) => { if (!(await K(id).locator("[data-hy-kaydet]").count())) { await K(id).locator("[data-hy-ac]").first().click(); await sa.waitForTimeout(300); }
    await K(id).locator('[data-hy-secim="renk"]').first().selectOption("renksiz"); await K(id).locator('[data-hy-secim="olcu"]').first().selectOption("olcusuz");
    await K(id).locator("[data-hy-kaydet]").first().click(); };
  const kodYaz = async (id, kod) => { await K(id).locator('[data-kart-eylem="duzenle"]').first().click(); await sa.waitForTimeout(400);
    await K(id).locator("[data-stok-kodu]").first().fill(kod); await K(id).locator('[data-kart-eylem="kaydet"]').first().click(); };
  const ekranYapi = (id) => sa.evaluate((i) => { const d = document.querySelector(`[data-urun-karti="${i}"] [data-hammadde-yapi]`); return d ? d.getAttribute("data-hammadde-yapi") : "(kart kapalı)"; }, id);
  // Ekrandaki (bellek) kart: sınama gözlemi __TANI (100, yalnız okuma) — yoksa yerel kopya.
  const ekranKart = async (id) => sa.evaluate((i) => { const g = window.__TANI && window.__TANI.current; const u = g && (g.stok || []).find((p) => p.id === i);
    return u ? `${u.renkKullanimi || "∅"}/${u.olcuKullanimi || "∅"} · kod ${u.stokKodu || ""}` : null; }, id);
  const yerelKart = async (id) => { const u = ((await O.depoOku(sa, "stok:items")) || []).find((p) => p.id === id); return u ? `${u.renkKullanimi || "∅"}/${u.olcuKullanimi || "∅"} · kod ${u.stokKodu || ""}` : null; };
  const bekleyen = () => sa.evaluate(() => ({ tablo: Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")),
    kart: Object.keys(((JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}")).urunler || {}).ana || {}) }));
  const serit = async () => CAKISMA.test(await sa.evaluate(() => document.body.innerText));
  const sunucuEkran = async (id) => { const d = await durum(id); return `${d.alan} · kod ${d.kod}`; };
  const baglantiDuzeldi = async () => { A_bayrak.yazmaDus = false; A_bayrak.okumaDus = false; await sa.evaluate(() => window.dispatchEvent(new Event("online"))); };
  const bekleUntil = async (kosul, sn = 40) => { for (let i = 0; i < sn; i += 1) { if (await kosul()) return i; await sa.waitForTimeout(1000); } return -1; };

  yaz(`ekran-hammadde-yapi-bekleyen · istemci ${surum()} · şablon ${SABLON} · hy_surum() = ${hy} · gerçek yerel PostgreSQL (sahte yanıt yok)`);
  const { yenile } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
  // Adımlar birbirinden bağımsız: her adım temiz sayfayla başlar (önceki adımın şeridi / bildirimi taşınmaz). Yenilemeden önce bekleyen
  // defter boş olmalı (yoksa yerel kopya esas alınır — o da ayrı bir sınama konusu, burada istenmiyor).
  const temizSayfa = async () => { yaz(`  (sayfa yenileniyor · bekleyen ${JSON.stringify(await bekleyen())})`); await yenile(sa); await sa.waitForTimeout(1500); dilim(); };

  // ─── 7 · AYNI KART ───
  yaz(`\n■ 7 · AYNI KART · KART-P: stok kodu "P-01" yazılamıyor (503 → bekleyen), sonra aynı kartta Belirle, sonra bağlantı düzeliyor`);
  await kartAc("KART-P"); dilim();
  A_bayrak.yazmaDus = true; await kodYaz("h-p", "P-01"); await sa.waitForTimeout(3000);
  yaz(`  bekleyen · ${JSON.stringify(await bekleyen())} · ekran ${await ekranKart("h-p")} · sunucu ${await sunucuEkran("h-p")}`);
  await belirle("h-p"); await sa.waitForTimeout(4000);
  const o7a = ozet(dilim()); const t7 = await toastlar(sa);
  yaz(`  Belirle · RPC ${JSON.stringify(o7a.rpc)} · PATCH ${JSON.stringify(o7a.patch)} · bildirim: ${kisa(t7)}`);
  k_("7a1 · kartın kendi değişikliği gitmemişken Belirle HİÇBİR ŞEY göndermedi (RPC yok) ve nedeni söyledi", [o7a.rpc, /henüz buluta gitmemiş/.test(t7), /BELİRLENMEDİ/.test(t7)], [[], true, true]);
  yaz(`  ekran ${await ekranKart("h-p")} (yapı ${await ekranYapi("h-p")}) · yerel ${await yerelKart("h-p")} · sunucu ${await sunucuEkran("h-p")} · şerit ${await serit()}`);
  k_("7a · bekleyen yazma varken yerel değişiklik ekranda ve yerel kopyada duruyor", [(await ekranKart("h-p") || "").includes("kod P-01"), (await yerelKart("h-p") || "").includes("kod P-01")], [true, true]);
  await baglantiDuzeldi();
  await bekleUntil(async () => (await bekleyen()).tablo.length === 0, 20); await sa.waitForTimeout(3000);
  const o7b = ozet(dilim());
  yaz(`  bağlantı düzeldi · PATCH ${JSON.stringify(o7b.patch)} · RPC ${JSON.stringify(o7b.rpc)} · bekleyen ${JSON.stringify(await bekleyen())} · şerit ${await serit()}`);
  yaz(`  ekran ${await ekranKart("h-p")} · sunucu ${await sunucuEkran("h-p")}`);
  // Belirle reddedildiyse (beklenen davranış: önce bekleyen gitsin), bağlantı düzelince yeniden Belirle.
  let d7 = await durum("h-p");
  if (d7.alan === "∅/∅") { await belirle("h-p"); await sa.waitForTimeout(4000); const o7c = ozet(dilim());
    yaz(`  ikinci Belirle · RPC ${JSON.stringify(o7c.rpc)} · PATCH ${JSON.stringify(o7c.patch)} · bildirim: ${kisa(await toastlar(sa), 120)}`); d7 = await durum("h-p"); }
  const p7 = A.istek.filter((x) => x.m === "PATCH" && /id=eq\.h-p/.test(x.u) && x.durum === 200 && satirSay(x.govde) === 1).length;
  k_("7b · sonunda sunucu: kod P-01 + renksiz/olcusuz; P-01 bir kez yazıldı (çift yazma yok)", [d7.kod, d7.alan, p7], ["P-01", "renksiz/olcusuz", 1]);
  k_("7c · çakışma şeridi yok; ekran = sunucu; bekleyen defter boş", [await serit(), await ekranKart("h-p"), (await bekleyen()).tablo], [false, "renksiz/olcusuz · kod P-01", []]);
  await temizSayfa();

  // ─── 8 · BAŞKA KART ───
  yaz(`\n■ 8 · BAŞKA KART · KART-Q'da "Q-01" bekliyor (503), KART-R'de Belirle, sonra bağlantı düzeliyor`);
  await kartAc("KART-Q"); dilim();
  A_bayrak.yazmaDus = true; await kodYaz("h-q", "Q-01"); await sa.waitForTimeout(3000);
  yaz(`  bekleyen · ${JSON.stringify(await bekleyen())}`);
  await kartAc("KART-R"); await belirle("h-r"); await sa.waitForTimeout(4000);
  const o8a = ozet(dilim());
  yaz(`  KART-R Belirle · RPC ${JSON.stringify(o8a.rpc)} · PATCH ${JSON.stringify(o8a.patch)} · bildirim: ${kisa(await toastlar(sa))}`);
  yaz(`  KART-Q ekran ${await ekranKart("h-q")} · KART-R ekran ${await ekranKart("h-r")} · sunucu Q ${await sunucuEkran("h-q")} · R ${await sunucuEkran("h-r")}`);
  k_("8a · R'de işlev kabul etti; Q'nun bekleyen yerel değişikliği ekranda ezilmedi", [o8a.rpc, (await ekranKart("h-q") || "").includes("kod Q-01")], [["200"], true]);
  await baglantiDuzeldi();
  const sure8 = await bekleUntil(async () => (await bekleyen()).tablo.length === 0 && (await ekranKart("h-r") || "").startsWith("renksiz/olcusuz"), 45);
  await sa.waitForTimeout(2000);
  const o8b = ozet(dilim()); const dq = await durum("h-q"), dr = await durum("h-r");
  yaz(`  bağlantı düzeldi (${sure8} sn) · PATCH ${JSON.stringify(o8b.patch)} · bekleyen ${JSON.stringify(await bekleyen())} · şerit ${await serit()} · bildirim: ${kisa(await toastlar(sa), 100)}`);
  yaz(`  ekran Q ${await ekranKart("h-q")} · R ${await ekranKart("h-r")} · sunucu Q ${await sunucuEkran("h-q")} · R ${await sunucuEkran("h-r")}`);
  const pq = A.istek.filter((x) => x.m === "PATCH" && /id=eq\.h-q/.test(x.u) && x.durum === 200 && satirSay(x.govde) === 1).length;
  const pr = A.istek.filter((x) => x.m === "PATCH" && /id=eq\.h-r/.test(x.u)).length;
  k_("8b · sunucu: Q kod Q-01 (bir kez), R renksiz/olcusuz; R'ye hiç ürün PATCH'i yok", [dq.kod, pq, dr.alan, pr], ["Q-01", 1, "renksiz/olcusuz", 0]);
  k_("8c · ekran = sunucu (Q ve R); şerit yok; bekleyen boş", [await ekranKart("h-q"), await ekranKart("h-r"), await serit(), (await bekleyen()).tablo],
    [`${dq.alan} · kod Q-01`, "renksiz/olcusuz · kod ", false, []]);
  k_("8d · bu cihazın değişikliği için 'Başka cihazdan güncellendi' denmedi", /Başka cihazdan/.test(await toastlar(sa)), false);
  await temizSayfa();

  // ─── 9 · OKUMA HATASI ───
  yaz(`\n■ 9 · OKUMA HATASI · KART-S: Belirle kabul, ardından ürün okuması 503; sonra bağlantı düzeliyor; sonra stok kodu "S-01"`);
  await kartAc("KART-S"); dilim();
  A_bayrak.okumaDus = true; await belirle("h-s"); await sa.waitForTimeout(4000);
  const o9a = ozet(dilim()); const t9 = await toastlar(sa);
  yaz(`  Belirle · RPC ${JSON.stringify(o9a.rpc)} · PATCH ${JSON.stringify(o9a.patch)} · düşen okuma ${o9a.okumaDus} · bildirim: ${kisa(t9)}`);
  yaz(`  ekran ${await ekranKart("h-s")} · sunucu ${await sunucuEkran("h-s")} · şerit ${await serit()}`);
  k_("9a · işlev kabul etti, okuma düştü; ileti 'sunucuda kaydedildi … okunamadı' diyor; PATCH yok", [o9a.rpc, o9a.okumaDus > 0, /sunucuda kaydedildi/.test(t9) && /okunamadı/.test(t9), o9a.patch], [["200"], true, true, []]);
  await baglantiDuzeldi();
  const sure9 = await bekleUntil(async () => (await ekranKart("h-s") || "").startsWith("renksiz/olcusuz"), 45);
  const o9b = ozet(dilim());
  yaz(`  bağlantı düzeldi · ekran ${sure9 >= 0 ? sure9 + " sn içinde" : "45 sn'de"} ${await ekranKart("h-s")} · PATCH ${JSON.stringify(o9b.patch)} · şerit ${await serit()}`);
  k_("9b · bağlantı düzelince ekran kendiliğinden sunucu değerine geldi; arada PATCH yok; şerit yok", [sure9 >= 0, o9b.patch, await serit()], [true, [], false]);
  await kartAc("KART-S"); await kodYaz("h-s", "S-01"); await sa.waitForTimeout(4000);
  const o9c = ozet(dilim()); const d9 = await durum("h-s");
  yaz(`  stok kodu "S-01" · PATCH ${JSON.stringify(o9c.patch)} · şerit ${await serit()} · sunucu ${await sunucuEkran("h-s")} · ekran ${await ekranKart("h-s")}`);
  k_("9c · sonraki düzenleme güncel sürümle (12) tek PATCH; şerit yok; ekran = sunucu", [o9c.patch, await serit(), await ekranKart("h-s"), d9.surum],
    [["h-s@12→1 satır"], false, "renksiz/olcusuz · kod S-01", 13]);

  k_("sayfa hatası yok", A.hatalar, []);
  await A.tarayici.close().catch(() => {}); await A.k.kapat().catch(() => {}); await c.end();
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  const cikti = process.env.CIKTI; if (cikti) fs.writeFileSync(cikti, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
// Rota bayrakları (ekranAc'ın müdahale işlevi A tanımlanmadan çağrılır — bu yüzden modül düzeyinde).
var A_bayrak = { yazmaDus: false, okumaDus: false };
