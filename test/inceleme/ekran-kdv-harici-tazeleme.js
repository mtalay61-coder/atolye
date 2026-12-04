#!/usr/bin/env node
// EKRAN SINAMASI — KDV ORANI / HARİCİ BARKOD, BAŞKA CİHAZ KAYNAKLI STOK TAZELEMESİNDEN SONRA (4 Aralık, ayrı iş).
// Şüphe (1.744.120 incelemesinde kod okumasıyla): `kdv_orani` ve `harici_barkodlar` şemada "alan varsa yazılır" sınıfında (035), bu yüzden
// değişiklik yoklamasının görselsiz ürün okuması (045 `urunResimsizSutunlari`, örnek satırdan) bu iki sütunu SEÇMİYOR olabilir; açılışta
// (`select=*`) gelen değer de `URUN_DIS_SUTUNLAR`a düşüp karşılaştırmada atlanıyor. Kullanıcı: "doğrulanmadan 'yazmayı etkilemez' deme" → "sına".
// Düzenek: gerçek yerel PostgreSQL (şablon b17_156), iki cihaz (A, B), sahte yanıt yok. KART-K: KDV %10, iki varyant (Siyah/40, Vizon
// Yılan/40), her birinin harici barkodu (EXT111, EXT222). KART-Z: B'nin düzenleyeceği başka kart (A'da yoklamayı tetikler).
//   0  A açılış (select=*)        → bellekte kdvOrani / hariciBarkodlar, kartın KDV'si, EXT111 okutma çözümü
//   1  B KART-Z stok kodu yazar   → A'da yoklama tazelemesi; aynı ölçümler + A'nın KDV kutusu
//   2  A KART-K stok kodu "K-01"  → giden PATCH gövdesi (kdv_orani / harici_barkodlar var mı) + sunucudaki değerler
//   3  A KART-K › Barkodlar › Vizon Yılan/40 harici barkodu EXT333 → giden gövde + sunucuda EXT111 duruyor mu
//   4  A sayfayı yeniler           → açılış okuması değerleri geri getiriyor mu (yalnız ekran mı, sunucu mu)
// Koşu: ISTEMCI_DIZIN=<test/test.html derlenmiş ağaç> KOPRU_PG=<pg modülü> node test/inceleme/ekran-kdv-harici-tazeleme.js
const fs = require("fs"), path = require("path");
const { ekranAc, yenile, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b17_156", DB = "kdv_harici_ekran";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim, stok_no, surum, kdv_orani, harici_barkodlar) values
     ('k-k', 'KART-K', 'Hammadde', 'Beden', 'adet', 981, 5, 10, '[{"kod":"EXT111","renk":"Siyah","beden":"40"},{"kod":"EXT222","renk":"Vizon Yılan","beden":"40"}]'::jsonb),
     ('k-z', 'KART-Z', 'Hammadde', 'Beden', 'adet', 982, 5, null, '[]'::jsonb)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-k-1', 'k-k', 'r-siyah', 'b-40'), ('v-k-2', 'k-k', 'r-vizon', 'b-40'),
     ('v-z-1', 'k-z', 'r-siyah', 'b-40')`);
  await c.query("commit");
  const sunucu = async () => (await c.query(`select surum, kdv_orani::text kdv, harici_barkodlar hb, coalesce(ek ->> 'stokKodu', '') kod from public.urunler where id = 'k-k'`)).rows[0];
  const hbKisa = (hb) => (Array.isArray(hb) ? hb.map((x) => `${x.kod}:${x.renk}/${x.beden}`).sort() : hb === undefined ? "YOK(alan yok)" : hb);

  const kartAc = async (sf, ad) => { await O.modulAc(sf, "Stok"); await sf.waitForTimeout(900);
    const tikla = () => sf.evaluate((urunAd) => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === urunAd && e.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return true; } } return false; }, ad);
    if (!(await tikla())) { await sf.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^Hammadde/.test(x.textContent.trim())); if (b) b.click(); }); await sf.waitForTimeout(700); await tikla(); }
    await sf.waitForTimeout(1000); };
  const kapsam = (sf, id) => sf.locator(`[data-urun-karti="${id}"]`);
  // Bellekteki ürün (100 __TANI, yalnız okuma) ve uygulamanın kendi işlevleriyle: kartın KDV'si (077 urunKdvOrani — fişe giden oran),
  // harici barkod okutma çözümü (077 hariciBarkodCoz — barkod ekranı bunu kullanır).
  const bellek = (sf) => sf.evaluate(() => {
    const g = window.__TANI && window.__TANI.current; if (!g) return { yok: "__TANI" };
    const u = (g.stok || []).find((p) => p.id === "k-k"); const fb = (g.tanimlar || {}).firmaBilgileri;
    // Uygulamanın işlevleri modül kapsamında (sayfadan çağrılamıyor) → kuralları burada aynen: 077 hariciBarkodCoz (ürünün hariciBarkodlar'ında
    // boşluksuz kod eşleşmesi) ve 077 urunKdvOrani (kart oranı geçerliyse o, yoksa firma varsayılanı kdvMamul / kdvDiger, o da yoksa 20).
    const norm = (k) => String(k || "").replace(/\s+/g, "").toUpperCase();
    const coz = (kod) => { for (const p of g.stok || []) { const h = (p.hariciBarkodlar || []).find((x) => norm(x.kod) === norm(kod)); if (h) return `${h.renk || ""}/${h.beden || ""}`; } return null; };
    const urunKdvOrani = (urun, f) => { const o = urun ? urun.kdvOrani : null; if (o !== "" && o != null && Number.isFinite(Number(o))) return Number(o);
      const d = urun && urun.kategori === "Mamul" ? (f || {}).kdvMamul : (f || {}).kdvDiger; const n = Number(d); return d === "" || d == null || !Number.isFinite(n) ? 20 : n; };
    return { kdvAlani: u && "kdvOrani" in u ? u.kdvOrani : "YOK(alan yok)", hb: u && "hariciBarkodlar" in u ? u.hariciBarkodlar : undefined,
      kartKdv: (() => { try { return urunKdvOrani(u, fb); } catch (e) { return "HATA " + e.message; } })(), ext111: coz("EXT111"), ext222: coz("EXT222") };
  });
  const yazBellek = async (sf, et) => { const b = await bellek(sf); yaz(`  ${et} · bellek kdvOrani ${JSON.stringify(b.kdvAlani)} · hariciBarkodlar ${JSON.stringify(hbKisa(b.hb))} · kart KDV (fişe giden) %${b.kartKdv} · okutma EXT111→${b.ext111} EXT222→${b.ext222}`); return b; };
  const izle = (a) => { a.istek = []; a.sayfa.on("requestfinished", async (r) => { const u = r.url();
    if (!/\/rest\/v1\/urunler\?/.test(u)) return;
    let durum = 0, govde = ""; try { const yy = await r.response(); durum = yy ? yy.status() : 0; govde = yy ? await yy.text() : ""; } catch (_) { /* */ }
    a.istek.push({ m: r.method(), u: decodeURIComponent(u), durum, istekGovde: r.postData() || "", govde }); }); };
  const dilim = (a) => { const d = a.istek.slice(a.okunan || 0); a.okunan = a.istek.length; return d; };
  const patchlar = (d) => d.filter((x) => x.m === "PATCH" || x.m === "POST").map((x) => { let g = {}; try { g = JSON.parse(x.istekGovde); } catch (_) { /* */ } if (Array.isArray(g)) g = g[0] || {};
    return { kart: (x.u.match(/id=eq\.([^&]+)/) || [])[1] || g.id, durum: x.durum, kdvGitti: "kdv_orani" in g ? g.kdv_orani : "GÖNDERİLMEDİ", hbGitti: "harici_barkodlar" in g ? hbKisa(g.harici_barkodlar) : "GÖNDERİLMEDİ" }; });
  const yoklamaSecimi = (d) => { const g = d.find((x) => x.m === "GET" && /select=/.test(x.u) && !/select=\*/.test(x.u)); if (!g) return null; const s = (g.u.match(/select=([^&]+)/) || [])[1] || "";
    return { kdv_orani: s.split(",").includes("kdv_orani"), harici_barkodlar: s.split(",").includes("harici_barkodlar") }; };

  yaz(`ekran-kdv-harici-tazeleme · istemci ${surum()} · şablon ${SABLON} · gerçek yerel PostgreSQL (sahte yanıt yok)`);
  const ac = async () => { const x = await ekranAc(DB, { mudahale: async (s) => { await s.addInitScript(() => { window.__TANI_AC = true; }); } }); izle(x); x.sayfa.on("dialog", (d) => d.accept().catch(() => {})); return x; };
  const A = await ac(), sa = A.sayfa;

  // ─── 0 ───
  yaz(`\n■ 0 · A açılış (select=*) · SUNUCU ${JSON.stringify({ ...(await sunucu()), hb: hbKisa((await sunucu()).hb) })}`);
  const b0 = await yazBellek(sa, "A");
  k_("0a · açılışta bellekte KDV %10 ve iki harici barkod; okutma ikisini de çözüyor", [b0.kdvAlani, hbKisa(b0.hb), b0.kartKdv, b0.ext111, b0.ext222],
    [10, ["EXT111:Siyah/40", "EXT222:Vizon Yılan/40"], 10, "Siyah/40", "Vizon Yılan/40"]);

  // ─── 1 ───
  yaz(`\n■ 1 · B KART-Z stok kodu "Z-01" yazar; A dokunmadan bekler (değişiklik yoklaması, 8 sn)`);
  const B = await ac(), sb = B.sayfa;
  dilim(A); await kartAc(sb, "KART-Z");
  await kapsam(sb, "k-z").locator('[data-kart-eylem="duzenle"]').first().click(); await sb.waitForTimeout(400);
  await kapsam(sb, "k-z").locator("[data-stok-kodu]").first().fill("Z-01"); await kapsam(sb, "k-z").locator('[data-kart-eylem="kaydet"]').first().click();
  let tazelendi = false; for (let i = 0; i < 30 && !tazelendi; i += 1) { await sa.waitForTimeout(1000);
    tazelendi = await sa.evaluate(() => { const g = window.__TANI && window.__TANI.current; const z = g && (g.stok || []).find((p) => p.id === "k-z"); return !!(z && z.ek ? z.ek.stokKodu === "Z-01" : z && z.stokKodu === "Z-01"); }); }
  const d1 = dilim(A); const sec = yoklamaSecimi(d1);
  yaz(`  A tazelendi ${tazelendi} · yoklama okuması seçiyor mu ${JSON.stringify(sec)} · A'dan ürün yazması ${JSON.stringify(patchlar(d1))}`);
  const b1 = await yazBellek(sa, "A");
  await kartAc(sa, "KART-K"); await kapsam(sa, "k-k").locator('[data-kart-eylem="duzenle"]').first().click(); await sa.waitForTimeout(400);
  const kutu = await kapsam(sa, "k-k").locator("[data-urun-kdv-orani]").first().evaluate((e) => `${e.value} (${e.options[e.selectedIndex].text})`).catch((e) => "kutu yok: " + e.message);
  const s1 = await sunucu();
  yaz(`  A KDV kutusu: ${kutu} · SUNUCU ${JSON.stringify({ ...s1, hb: hbKisa(s1.hb) })}`);
  k_("1a · A yoklamayla tazelendi (B'nin değişikliği geldi), A yazmadı", [tazelendi, patchlar(d1)], [true, []]);
  k_("1b · tazeleme sonrası bellekte KDV %10 ve iki harici barkod DURUYOR", [b1.kdvAlani, hbKisa(b1.hb)], [10, ["EXT111:Siyah/40", "EXT222:Vizon Yılan/40"]]);
  k_("1c · tazeleme sonrası kartın KDV'si (fişe giden) %10, okutma iki barkodu çözüyor", [b1.kartKdv, b1.ext111, b1.ext222], [10, "Siyah/40", "Vizon Yılan/40"]);
  k_("1d · A'nın KDV kutusu %10 gösteriyor", kutu.split(" ")[0], "10");

  // ─── 2 ───
  yaz(`\n■ 2 · A KART-K stok kodu "K-01" › Kaydet (KDV kutusuna dokunulmadan)`);
  dilim(A);
  await kapsam(sa, "k-k").locator("[data-stok-kodu]").first().fill("K-01"); await kapsam(sa, "k-k").locator('[data-kart-eylem="kaydet"]').first().click(); await sa.waitForTimeout(4000);
  const p2 = patchlar(dilim(A)), s2 = await sunucu();
  yaz(`  A ürün yazması ${JSON.stringify(p2)} · bildirim: ${kisa(await toastlar(sa))}`);
  yaz(`  SUNUCU ${JSON.stringify({ ...s2, hb: hbKisa(s2.hb) })}`);
  k_("2a · stok kodu sunucuya gitti", s2.kod, "K-01");
  k_("2b · sunucuda KDV %10 ve iki harici barkod KORUNDU", [s2.kdv, hbKisa(s2.hb)], ["10", ["EXT111:Siyah/40", "EXT222:Vizon Yılan/40"]]);

  // ─── 3 ───
  yaz(`\n■ 3 · A KART-K › Barkodlar › Vizon Yılan / 40 harici barkodu EXT333 (Siyah/40'a dokunulmadan)`);
  await sa.evaluate(() => { const b = [...document.querySelectorAll('[data-urun-karti="k-k"] button')].find((x) => /^Barkodlar/.test(x.textContent.trim())); if (b) b.click(); }); await sa.waitForTimeout(800);
  dilim(A);
  const kutuHb = kapsam(sa, "k-k").locator('[data-harici-barkod="Vizon Yılan|40"]').first();
  const onceki = await kutuHb.inputValue().catch((e) => "kutu yok: " + e.message);
  const siyahKutu = await kapsam(sa, "k-k").locator('[data-harici-barkod="Siyah|40"]').first().inputValue().catch(() => "kutu yok");
  await kutuHb.fill("EXT333"); await kutuHb.press("Enter"); await sa.waitForTimeout(4000);
  const p3 = patchlar(dilim(A)), s3 = await sunucu();
  yaz(`  A ekranında önce: Siyah/40 kutusu "${siyahKutu}", Vizon Yılan/40 kutusu "${onceki}"`);
  yaz(`  A ürün yazması ${JSON.stringify(p3)} · bildirim: ${kisa(await toastlar(sa))}`);
  yaz(`  SUNUCU ${JSON.stringify({ ...s3, hb: hbKisa(s3.hb) })}`);
  k_("3a · A ekranı Siyah/40'ın barkodunu (EXT111) gösteriyordu", siyahKutu, "EXT111");
  k_("3b · sunucuda Vizon Yılan/40 → EXT333, Siyah/40'ın EXT111'i KORUNDU, KDV %10", [hbKisa(s3.hb), s3.kdv], [["EXT111:Siyah/40", "EXT333:Vizon Yılan/40"], "10"]);

  // ─── 4 ───
  yaz(`\n■ 4 · A sayfayı yeniler (açılış okuması select=*)`);
  await yenile(sa); await sa.waitForTimeout(1500);
  const b4 = await yazBellek(sa, "A"); const s4 = await sunucu();
  yaz(`  SUNUCU ${JSON.stringify({ ...s4, hb: hbKisa(s4.hb) })}`);
  k_("4a · yenileme sonrası bellek = sunucu", [b4.kdvAlani == null ? null : String(b4.kdvAlani), hbKisa(b4.hb)], [s4.kdv, hbKisa(s4.hb)]);
  k_("sayfa hatası yok", [...A.hatalar, ...B.hatalar], []);

  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  const cikti = process.env.CIKTI; if (cikti) fs.writeFileSync(cikti, satirlar.join("\n") + "\n");
  await A.tarayici.close().catch(() => {}); await B.tarayici.close().catch(() => {}); await c.end(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
