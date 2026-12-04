#!/usr/bin/env node
// EKRAN SINAMASI — KDV ORANI / HARİCİ BARKOD, STOK TAZELEMESİNDEN SONRA (4 Aralık; 1. tur şüpheyi doğruladı, 2. tur düzeltmeyi sınar).
// Kullanıcı: "Yoklama ve 'Belirle' sonrası tazelemede KDV ile harici barkodlar korunsun. Açılış ve tazeleme okumalarında başka eksik ürün
// alanı olup olmadığını da karşılaştır. İki barkoddan biri değiştirilince diğerinin sunucuda korunduğunu; eşzamanlı iki cihaz düzenlemesinde
// kayıp olmadığını test et. KDV %10 olan kartla tazeleme öncesi/sonrası gerçek yerel fiş kesip oranı ve tutarları karşılaştır. 'Belirle'
// yolunu ayrıca sına."
// Düzenek: gerçek yerel PostgreSQL (şablon b17_156), iki cihaz (A, B), sahte yanıt yok. Tanımlar › Firma: KDV AÇIK, varsayılan mamul / diğer
// %20. KART-K (Hammadde): KDV %10, Siyah/40 → EXT111, Vizon Yılan/40 → EXT222. KART-Z: B'nin düzenleyeceği başka kart (A'da yoklamayı
// tetikler). KART-H: renk / ölçü kullanımı belirlenmemiş hammadde (Belirle yolu).
//   0  A açılış · açılış (select=*) ve yoklama okumasının sütunları + veritabanı sütunları karşılaştırılır · A fiş kesir (tazeleme ÖNCESİ)
//   1  B KART-Z'yi düzenler → A'da yoklama tazelemesi: bellek, KDV kutusu, okutma · A fiş kesir (tazeleme SONRASI) · iki fiş karşılaştırılır
//   2  A KART-K stok kodu → giden gövde, sunucu
//   3  A Vizon Yılan/40 → EXT333 (tek cihaz): Siyah/40'ın EXT111'i sunucuda kalır mı
//   4  İKİ CİHAZ ARDIŞIK: B Siyah/40 → EXT444; A yoklamayla görür, Vizon Yılan/40 → EXT555 → ikisi de sunucuda
//   5  İKİ CİHAZ EŞZAMANLI: A Vizon Yılan/40 → EXT666, B Siyah/40 → EXT777 aynı anda → biri geçer, öteki GERÇEK çakışma (sessiz kayıp yok);
//      kaybeden sayfayı yenileyip yeniden girer → ikisi de sunucuda
//   6  BELİRLE YOLU: A KART-H'de Belirle → tazelemeden sonra KART-K'nın KDV'si ve barkodları bellekte; KART-K'ya yazma yok
//   7  A sayfayı yeniler → bellek = sunucu · hiçbir ürün yazmasında site sütunu / olusturma gönderilmedi
// Koşu: ISTEMCI_DIZIN=<test/test.html derlenmiş ağaç> KOPRU_PG=<pg modülü> [CIKTI=dosya] node test/inceleme/ekran-kdv-harici-tazeleme.js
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
const CAKISMA = /Bu kaydı başka bir bilgisayar değiştirdi/;
const IKI = ["EXT111:Siyah/40", "EXT222:Vizon Yılan/40"];

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim, stok_no, surum, kdv_orani, harici_barkodlar) values
     ('k-k', 'KART-K', 'Hammadde', 'Beden', 'adet', 981, 5, 10, '[{"kod":"EXT111","renk":"Siyah","beden":"40"},{"kod":"EXT222","renk":"Vizon Yılan","beden":"40"}]'::jsonb),
     ('k-z', 'KART-Z', 'Hammadde', 'Beden', 'adet', 982, 5, null, '[]'::jsonb),
     ('k-h', 'KART-H', 'Hammadde', 'Boyut', 'adet', 983, 5, null, '[]'::jsonb)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-k-1', 'k-k', 'r-siyah', 'b-40'), ('v-k-2', 'k-k', 'r-vizon', 'b-40'),
     ('v-z-1', 'k-z', 'r-siyah', 'b-40'), ('v-h-0', 'k-h', null, null)`);
  // Tanımlar › Firma: KDV açık, varsayılanlar %20 (kartın %10'u ile ayırt edilsin).
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{firmaBilgileri}', coalesce(veri -> 'firmaBilgileri', '{}'::jsonb) || '{"kdvAktif": true, "kdvMamul": 20, "kdvDiger": 20}'::jsonb) where id = 'tekil'`);
  await c.query("commit");
  const DB_SUTUN = (await c.query(`select column_name from information_schema.columns where table_schema = 'public' and table_name = 'urunler' order by ordinal_position`)).rows.map((r) => r.column_name);
  const SITE = new Set(DB_SUTUN.filter((s) => /^(ad_(ar|en|ru)|barkod_no|kapak_gorsel_yol|vitrin_sira|vitrinde_mi|web_)/.test(s)));
  const sunucu = async () => (await c.query(`select surum, kdv_orani::text kdv, harici_barkodlar hb, coalesce(ek ->> 'stokKodu', '') kod from public.urunler where id = 'k-k'`)).rows[0];
  const hbKisa = (hb) => (Array.isArray(hb) ? hb.map((x) => `${x.kod}:${x.renk}/${x.beden}`).sort() : hb === undefined ? "YOK(alan yok)" : hb);
  const sYaz = async () => { const s = await sunucu(); yaz(`  SUNUCU · ${JSON.stringify({ ...s, hb: hbKisa(s.hb) })}`); return s; };

  const kartAc = async (sf, ad) => { await O.modulAc(sf, "Stok"); await sf.waitForTimeout(900);
    const tikla = () => sf.evaluate((urunAd) => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === urunAd && e.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return true; } } return false; }, ad);
    if (!(await tikla())) { await sf.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^Hammadde/.test(x.textContent.trim())); if (b) b.click(); }); await sf.waitForTimeout(700); await tikla(); }
    await sf.waitForTimeout(1000); };
  const kapsam = (sf, id) => sf.locator(`[data-urun-karti="${id}"]`);
  // Bellekteki ürün (100 __TANI, yalnız okuma). Uygulamanın işlevleri modül kapsamında (sayfadan çağrılamıyor) → kuralları aynen:
  // 077 hariciBarkodCoz (boşluksuz, büyük harf kod eşleşmesi) ve 077 urunKdvOrani (kart oranı geçerliyse o, yoksa firma varsayılanı).
  const bellek = (sf) => sf.evaluate(() => {
    const g = window.__TANI && window.__TANI.current; if (!g) return { yok: "__TANI" };
    const u = (g.stok || []).find((p) => p.id === "k-k"); const fb = (g.tanimlar || {}).firmaBilgileri || {};
    const norm = (k) => String(k || "").replace(/\s+/g, "").toLocaleUpperCase("tr-TR");
    const coz = (kod) => { for (const p of g.stok || []) { const h = (p.hariciBarkodlar || []).find((x) => norm(x.kod) === norm(kod)); if (h) return `${h.renk || ""}/${h.beden || ""}`; } return null; };
    const o = u ? u.kdvOrani : null; const d = u && u.kategori === "Mamul" ? fb.kdvMamul : fb.kdvDiger;
    const kartKdv = o !== "" && o != null && Number.isFinite(Number(o)) ? Number(o) : (d === "" || d == null || !Number.isFinite(Number(d)) ? 20 : Number(d));
    return { kdvAlani: u && "kdvOrani" in u ? u.kdvOrani : "YOK(alan yok)", hb: u && "hariciBarkodlar" in u ? u.hariciBarkodlar : undefined, kartKdv, ext111: coz("EXT111"), ext222: coz("EXT222") };
  });
  const yazBellek = async (sf, et) => { const b = await bellek(sf); yaz(`  ${et} BELLEK · kdvOrani ${JSON.stringify(b.kdvAlani)} · hariciBarkodlar ${JSON.stringify(hbKisa(b.hb))} · kartın KDV'si %${b.kartKdv} · okutma EXT111→${b.ext111} EXT222→${b.ext222}`); return b; };
  const izle = (a) => { a.istek = []; a.sayfa.on("requestfinished", async (r) => { const u = r.url();
    if (!/\/rest\/v1\/urunler\?/.test(u)) return;
    let durum = 0, govde = ""; try { const yy = await r.response(); durum = yy ? yy.status() : 0; govde = yy ? await yy.text() : ""; } catch (_) { /* */ }
    a.istek.push({ m: r.method(), u: decodeURIComponent(u), durum, istekGovde: r.postData() || "", govde }); }); };
  const dilim = (a) => { const d = a.istek.slice(a.okunan || 0); a.okunan = a.istek.length; return d; };
  const satirSayisi = (g) => { try { const j = JSON.parse(g); return Array.isArray(j) ? j.length : "?"; } catch (_) { return "?"; } };
  const tumYazmalar = []; // site sütunu denetimi için
  const yazmalar = (d) => d.filter((x) => x.m === "PATCH" || x.m === "POST").map((x) => { let g = {}; try { g = JSON.parse(x.istekGovde); } catch (_) { /* */ } if (Array.isArray(g)) g = g[0] || {};
    tumYazmalar.push(Object.keys(g));
    return { kart: (x.u.match(/id=eq\.([^&]+)/) || [])[1] || g.id, surum: (x.u.match(/surum=eq\.(\d+)/) || [])[1], sonuc: x.durum === 200 ? `${satirSayisi(x.govde)} satır` : x.durum,
      kdv: "kdv_orani" in g ? g.kdv_orani : "GÖNDERİLMEDİ", hb: "harici_barkodlar" in g ? hbKisa(g.harici_barkodlar) : "GÖNDERİLMEDİ" }; });
  const yoklamaSecimi = (d) => { const g = d.find((x) => x.m === "GET" && /select=/.test(x.u) && !/select=\*/.test(x.u)); return g ? ((g.u.match(/select=([^&]+)/) || [])[1] || "").split(",") : null; };
  const cakismaVar = async (sf) => CAKISMA.test(await sf.evaluate(() => document.body.innerText));
  // Barkodlar sekmesi › renk|beden kutusu › yaz › Enter (kutudan çıkınca kaydeder).
  const barkodKutusu = async (sf, renkBeden) => { await kartAc(sf, "KART-K");
    await sf.evaluate(() => { const b = [...document.querySelectorAll('[data-urun-karti="k-k"] button')].find((x) => /^Barkodlar/.test(x.textContent.trim())); if (b) b.click(); }); await sf.waitForTimeout(800);
    return kapsam(sf, "k-k").locator(`[data-harici-barkod="${renkBeden}"]`).first(); };
  const kutuDegerleri = async (sf) => ({ siyah: await kapsam(sf, "k-k").locator('[data-harici-barkod="Siyah|40"]').first().inputValue().catch(() => "kutu yok"),
    vizon: await kapsam(sf, "k-k").locator('[data-harici-barkod="Vizon Yılan|40"]').first().inputValue().catch(() => "kutu yok") });
  // GERÇEK YEREL FİŞ: Cari › Ekran Müşteri › Satış fişi · KART-K Siyah/40 × 2 @ 100 · giriş satırındaki KDV kutusu ürünün oranıyla gelir
  // (değiştirilmez) · Kaydet. Sunucu fişi `car_hareket`e yazar; oran / matrah / KDV / tutar oradan okunur.
  const fisKes = async (sf, aciklama) => {
    await O.modulAc(sf, "Stok"); await sf.waitForTimeout(500); await O.modulAc(sf, "Cari"); await sf.waitForTimeout(700);
    await sf.evaluate(() => { const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "Ekran Müşteri" && e.getBoundingClientRect().width > 0);
      let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON" || p.getAttribute("role") === "button") { p.click(); return; } } });
    await sf.waitForTimeout(700);
    // Cari kartı önceki fişten açık kalmışsa ad tıklaması kartı kapatır → fiş düğmesi görünmüyorsa bir kez daha.
    if (!(await sf.locator('[data-cari-fis-ac="Satış"]:visible').count())) { await sf.evaluate(() => { const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "Ekran Müşteri" && e.getBoundingClientRect().width > 0);
      let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON" || p.getAttribute("role") === "button") { p.click(); return; } } }); await sf.waitForTimeout(700); }
    await sf.locator('[data-cari-fis-ac="Satış"]:visible').first().click(); await sf.waitForTimeout(800);
    const et = await sf.evaluate(() => { const dl = document.getElementById("fis-urun-listesi"); const o = dl ? [...dl.options].find((x) => x.value.startsWith("KART-K")) : null; return o ? o.value : "KART-K"; });
    await sf.locator("[data-urun-arama]").first().fill(et); await sf.waitForTimeout(500);
    const r = sf.locator("[data-renk-arama]:visible"); if (await r.count()) { await r.first().fill("Siyah"); await sf.waitForTimeout(300); }
    await sf.locator('[data-kalem-miktar="40"]:visible').first().fill("2");
    await sf.locator("[data-kalem-fiyat]:visible").first().fill("100");
    const kutu = sf.locator("[data-kalem-kdv]:visible"); const kutuOran = (await kutu.count()) ? await kutu.first().inputValue() : "kutu yok";
    await sf.locator("[data-kalemlere-ekle]:visible").first().click(); await sf.waitForTimeout(500);
    const aciklamaKutu = sf.locator('textarea:visible, input[placeholder*="çıklama"]:visible'); if (await aciklamaKutu.count()) await aciklamaKutu.first().fill(aciklama).catch(() => {});
    const dokum = await sf.evaluate(() => { const m = document.querySelector("[data-fis-kdv-dokumu]"); return m ? m.innerText.replace(/\s+/g, " ").trim() : null; });
    await sf.locator("[data-fis-kaydet]").first().click(); await sf.waitForTimeout(500);
    const onay = sf.locator("[data-fis-onay-evet]"); if (await onay.count()) await onay.first().click();
    await sf.waitForTimeout(3500);
    const satir = (await c.query(`select fis_no, tutar::text, ek ->> 'matrah' matrah, ek ->> 'kdvOrani' oran, ek ->> 'kdvTutari' kdv, ek ->> 'birimFiyat' birim
       from public.car_hareket where cari_id = 'ekr-musteri' and urun_ad like 'KART-K%' order by olusturma desc, fis_no desc limit 1`)).rows[0] || null;
    return { kutuOran, dokum, satir, bildirim: kisa(await toastlar(sf), 200) };
  };

  yaz(`ekran-kdv-harici-tazeleme · istemci ${surum()} · şablon ${SABLON} · gerçek yerel PostgreSQL (sahte yanıt yok) · Firma KDV açık, varsayılan %20`);
  const ac = async () => { const x = await ekranAc(DB, { mudahale: async (s) => { await s.addInitScript(() => { window.__TANI_AC = true; }); } }); izle(x); x.sayfa.on("dialog", (d) => d.accept().catch(() => {})); return x; };
  const A = await ac(), sa = A.sayfa;

  // ─── 0 ───
  yaz(`\n■ 0 · A açılış (select=*)`); await sYaz();
  await yenile(sa); await sa.waitForTimeout(1000);   // açılış okuması dinleyici kurulduktan sonra (izle) bir kez daha — sütunları ölçülsün
  const acilis = A.istek.find((x) => x.m === "GET" && /select=\*/.test(x.u));
  const acilisSutun = (() => { try { const j = JSON.parse(acilis.govde); return Object.keys(j[0] || {}); } catch (_) { return []; } })();
  const b0 = await yazBellek(sa, "A");
  k_("0a · açılışta bellekte KDV %10 ve iki harici barkod; okutma ikisini de çözüyor", [b0.kdvAlani, hbKisa(b0.hb), b0.kartKdv, b0.ext111, b0.ext222], [10, IKI, 10, "Siyah/40", "Vizon Yılan/40"]);
  const f0 = await fisKes(sa, "tazeleme öncesi");
  yaz(`  FİŞ (tazeleme ÖNCESİ) · giriş satırı KDV kutusu %${f0.kutuOran} · döküm: ${f0.dokum} · car_hareket ${JSON.stringify(f0.satir)} · bildirim: ${f0.bildirim}`);
  k_("0b · tazeleme öncesi fiş: oran %10, matrah 200, KDV 20, cariye tutar 220", f0.satir && [f0.kutuOran, f0.satir.oran, Number(f0.satir.matrah), Number(f0.satir.kdv), Number(f0.satir.tutar)], ["10", "10", 200, 20, 220]);

  // ─── 1 ───
  yaz(`\n■ 1 · B KART-Z stok kodu "Z-01" yazar; A dokunmadan bekler (değişiklik yoklaması, 8 sn)`);
  const B = await ac(), sb = B.sayfa;
  dilim(A); await kartAc(sb, "KART-Z");
  await kapsam(sb, "k-z").locator('[data-kart-eylem="duzenle"]').first().click(); await sb.waitForTimeout(400);
  await kapsam(sb, "k-z").locator("[data-stok-kodu]").first().fill("Z-01"); await kapsam(sb, "k-z").locator('[data-kart-eylem="kaydet"]').first().click();
  await sb.waitForTimeout(2500);
  yaz(`  B kaydetti · sunucuda KART-Z kodu "${(await c.query("select coalesce(ek ->> 'stokKodu', '') k from public.urunler where id = 'k-z'")).rows[0].k}" · B bildirimi: ${kisa(await toastlar(sb), 150)}`);
  let tazelendi = false; for (let i = 0; i < 45 && !tazelendi; i += 1) { await sa.waitForTimeout(1000);
    tazelendi = await sa.evaluate(() => { const g = window.__TANI && window.__TANI.current; const z = g && (g.stok || []).find((p) => p.id === "k-z"); return !!(z && (z.stokKodu === "Z-01" || (z.ek && z.ek.stokKodu === "Z-01"))); }); }
  yaz(`  TANI · A bekleyen yazma ${await sa.evaluate(() => localStorage.getItem("bekleyen:yazma"))} · A bekleyen kayıt ${await sa.evaluate(() => (localStorage.getItem("bekleyen:kayitlar") || "").slice(0, 200))} · A'nın ürün okumaları ${A.istek.slice(A.okunan || 0).filter((x) => x.m === "GET").map((x) => { let z = null; try { z = JSON.parse(x.govde).find((r) => r.id === "k-z"); } catch (_) { /* */ } return `${/select=\*/.test(x.u) ? "tam" : "yoklama"}(k-z ek=${z ? JSON.stringify(z.ek) : "satır yok"}; ${x.u.slice(0, 160)})`; }).join(" | ")}`);
  yaz(`  A bellekte KART-Z: ${await sa.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(((window.__TANI.current.stok || []).find((p) => p.id === "k-z")) || {}).filter(([k]) => /kod|ek/i.test(k)))).slice(0, 200))}`);
  const d1 = dilim(A); const sec = yoklamaSecimi(d1) || [];
  // SÜTUN KARŞILAŞTIRMASI: veritabanı · açılış okuması (select=*) · yoklama okuması (seçilen liste).
  const acilistaYoklamadaYok = acilisSutun.filter((s) => !sec.includes(s));
  yaz(`  SÜTUNLAR · veritabanı ${DB_SUTUN.length} · açılış okuması ${acilisSutun.length} · yoklama okuması ${sec.length}`);
  yaz(`  açılışta olup yoklamada OKUNMAYAN: ${JSON.stringify(acilistaYoklamadaYok)}`);
  const beklenenDisarida = ["kapak_resmi", "renk_resimleri", "olusturma", ...SITE];
  const siniflanmamis = acilistaYoklamadaYok.filter((s) => !beklenenDisarida.includes(s));
  yaz(`    sınıf: görsel (tazelemede ekrandakinden korunur) ${JSON.stringify(acilistaYoklamadaYok.filter((s) => /resim|resmi/.test(s)))} · sunucu damgası ${JSON.stringify(acilistaYoklamadaYok.filter((s) => s === "olusturma"))} · site sütunu (uygulama yazmaz) ${JSON.stringify(acilistaYoklamadaYok.filter((s) => SITE.has(s)))} · SINIFLANMAMIŞ ${JSON.stringify(siniflanmamis)}`);
  k_("1a · yoklama kdv_orani ve harici_barkodlar'ı okuyor; açılışta olup yoklamada okunmayan sınıflanmamış sütun yok", [sec.includes("kdv_orani"), sec.includes("harici_barkodlar"), siniflanmamis], [true, true, []]);
  yaz(`  A tazelendi ${tazelendi} · A'dan ürün yazması ${JSON.stringify(yazmalar(d1))}`);
  const b1 = await yazBellek(sa, "A");
  await kartAc(sa, "KART-K"); await kapsam(sa, "k-k").locator('[data-kart-eylem="duzenle"]').first().click(); await sa.waitForTimeout(400);
  const kutu = await kapsam(sa, "k-k").locator("[data-urun-kdv-orani]").first().evaluate((e) => `${e.value} (${e.options[e.selectedIndex].text})`).catch((e) => "kutu yok: " + e.message);
  yaz(`  A KDV kutusu: ${kutu}`);
  await kapsam(sa, "k-k").locator('[data-kart-eylem="iptal"], [data-kart-eylem="vazgec"]').first().click({ timeout: 2000 }).catch(() => {});
  k_("1b · A yoklamayla tazelendi, A yazmadı", [tazelendi, yazmalar(d1)], [true, []]);
  k_("1c · tazeleme sonrası bellekte KDV %10 ve iki harici barkod; okutma ikisini de çözüyor; KDV kutusu %10", [b1.kdvAlani, hbKisa(b1.hb), b1.kartKdv, b1.ext111, b1.ext222, kutu.split(" ")[0]], [10, IKI, 10, "Siyah/40", "Vizon Yılan/40", "10"]);
  const f1 = await fisKes(sa, "tazeleme sonrası");
  yaz(`  FİŞ (tazeleme SONRASI) · giriş satırı KDV kutusu %${f1.kutuOran} · döküm: ${f1.dokum} · car_hareket ${JSON.stringify(f1.satir)} · bildirim: ${f1.bildirim}`);
  k_("1d · tazeleme sonrası fiş ÖNCEKİYLE AYNI: oran %10, matrah 200, KDV 20, tutar 220", f1.satir && [f1.kutuOran, f1.satir.oran, Number(f1.satir.matrah), Number(f1.satir.kdv), Number(f1.satir.tutar)], ["10", "10", 200, 20, 220]);
  k_("1e · iki fiş ayrı numaralı (ikisi de sunucuda)", !!(f0.satir && f1.satir && f0.satir.fis_no !== f1.satir.fis_no), true);

  // ─── 2 ───
  yaz(`\n■ 2 · A KART-K stok kodu "K-01" › Kaydet (KDV kutusuna dokunulmadan)`);
  await kartAc(sa, "KART-K"); dilim(A);
  await kapsam(sa, "k-k").locator('[data-kart-eylem="duzenle"]').first().click(); await sa.waitForTimeout(400);
  await kapsam(sa, "k-k").locator("[data-stok-kodu]").first().fill("K-01"); await kapsam(sa, "k-k").locator('[data-kart-eylem="kaydet"]').first().click(); await sa.waitForTimeout(4000);
  const p2 = yazmalar(dilim(A)); yaz(`  A ürün yazması ${JSON.stringify(p2)} · bildirim: ${kisa(await toastlar(sa))}`); const s2 = await sYaz();
  k_("2a · stok kodu gitti; sunucuda KDV %10 ve iki harici barkod korundu; şerit yok", [s2.kod, s2.kdv, hbKisa(s2.hb), await cakismaVar(sa)], ["K-01", "10", IKI, false]);

  // ─── 3 ───
  yaz(`\n■ 3 · TEK CİHAZ · A Vizon Yılan/40 → EXT333 (Siyah/40'a dokunulmadan)`);
  const k3 = await barkodKutusu(sa, "Vizon Yılan|40"); const once3 = await kutuDegerleri(sa); dilim(A);
  await k3.fill("EXT333"); await k3.press("Enter"); await sa.waitForTimeout(4000);
  const p3 = yazmalar(dilim(A)); yaz(`  A ekranında önce ${JSON.stringify(once3)} · A ürün yazması ${JSON.stringify(p3)} · bildirim: ${kisa(await toastlar(sa))}`); const s3 = await sYaz();
  k_("3a · A ekranı iki barkodu gösteriyordu", once3, { siyah: "EXT111", vizon: "EXT222" });
  k_("3b · sunucuda Vizon Yılan/40 → EXT333, Siyah/40'ın EXT111'i KORUNDU, KDV %10", [hbKisa(s3.hb), s3.kdv], [["EXT111:Siyah/40", "EXT333:Vizon Yılan/40"], "10"]);

  // ─── 4 ───
  yaz(`\n■ 4 · İKİ CİHAZ ARDIŞIK · B (sayfayı yeniledi) Siyah/40 → EXT444; A yoklamayla görür, sonra Vizon Yılan/40 → EXT555`);
  await yenile(sb); await sb.waitForTimeout(1000); dilim(B);
  const kb4 = await barkodKutusu(sb, "Siyah|40"); await kb4.fill("EXT444"); await kb4.press("Enter"); await sb.waitForTimeout(3000);
  const pb4 = yazmalar(dilim(B)); yaz(`  B ürün yazması ${JSON.stringify(pb4)}`);
  let gordu = false; for (let i = 0; i < 30 && !gordu; i += 1) { await sa.waitForTimeout(1000); gordu = hbKisa((await bellek(sa)).hb).includes("EXT444:Siyah/40"); }
  yaz(`  A yoklamayla EXT444'ü gördü: ${gordu}`);
  const ka4 = await barkodKutusu(sa, "Vizon Yılan|40"); const once4 = await kutuDegerleri(sa); dilim(A);
  await ka4.fill("EXT555"); await ka4.press("Enter"); await sa.waitForTimeout(4000);
  const pa4 = yazmalar(dilim(A)); yaz(`  A ekranında önce ${JSON.stringify(once4)} · A ürün yazması ${JSON.stringify(pa4)}`); const s4 = await sYaz();
  k_("4a · A, B'nin değişikliğini ekranda gördü; A'nın yazması B'ninkini ezmedi — sunucuda EXT444 + EXT555; şerit yok", [gordu, once4.siyah, hbKisa(s4.hb), await cakismaVar(sa), await cakismaVar(sb)],
    [true, "EXT444", ["EXT444:Siyah/40", "EXT555:Vizon Yılan/40"], false, false]);

  // ─── 5 ───
  yaz(`\n■ 5 · İKİ CİHAZ EŞZAMANLI · ikisi de yeniledi (güncel); A Vizon Yılan/40 → EXT666, B Siyah/40 → EXT777 aynı anda`);
  for (const s of [sa, sb]) { await yenile(s); await s.waitForTimeout(1000); }
  const ka5 = await barkodKutusu(sa, "Vizon Yılan|40"), kb5 = await barkodKutusu(sb, "Siyah|40"); dilim(A); dilim(B);
  await ka5.fill("EXT666"); await kb5.fill("EXT777");
  await Promise.all([ka5.press("Enter"), kb5.press("Enter")]); await sa.waitForTimeout(4500);
  const pa5 = yazmalar(dilim(A)), pb5 = yazmalar(dilim(B)); const cA = await cakismaVar(sa), cB = await cakismaVar(sb);
  yaz(`  A yazması ${JSON.stringify(pa5)} · şerit ${cA} · B yazması ${JSON.stringify(pb5)} · şerit ${cB}`); const s5 = await sYaz();
  const kazanan = [...pa5, ...pb5].filter((x) => x.sonuc === "1 satır").length, kaybeden = [...pa5, ...pb5].filter((x) => x.sonuc === "0 satır").length;
  const beklenen5 = cA ? ["EXT444:Siyah/40", "EXT777:Siyah/40"].slice(1).concat(["EXT555:Vizon Yılan/40"]).sort() : ["EXT444:Siyah/40", "EXT666:Vizon Yılan/40"];
  k_("5a · biri geçti, öteki sürüm koşulunda reddedildi ve O CİHAZDA gerçek çakışma şeridi var (sessiz kayıp yok)", [kazanan, kaybeden, cA !== cB], [1, 1, true]);
  k_("5b · sunucuda kazananın değişikliği + öteki bedenin ÖNCEKİ değeri (hiçbir bedenin kodu kaybolmadı)", hbKisa(s5.hb), beklenen5);
  const kaybedenSf = cA ? sa : sb, kaybedenAd = cA ? "A" : "B", kaybedenRb = cA ? "Vizon Yılan|40" : "Siyah|40", kaybedenKod = cA ? "EXT666" : "EXT777";
  await yenile(kaybedenSf); await kaybedenSf.waitForTimeout(1000);
  const kk5 = await barkodKutusu(kaybedenSf, kaybedenRb); await kk5.fill(kaybedenKod); await kk5.press("Enter"); await kaybedenSf.waitForTimeout(4000);
  yaz(`  kaybeden ${kaybedenAd} sayfayı yeniledi ve ${kaybedenRb} → ${kaybedenKod} yeniden girdi · şerit ${await cakismaVar(kaybedenSf)}`); const s5b = await sYaz();
  k_("5c · yeniden girişten sonra iki cihazın değeri de sunucuda (EXT666 + EXT777)", [hbKisa(s5b.hb), await cakismaVar(kaybedenSf)], [["EXT666:Vizon Yılan/40", "EXT777:Siyah/40"], false]);

  // ─── 6 ───
  yaz(`\n■ 6 · BELİRLE YOLU · A KART-H › Belirle (Renksiz / Ölçüsüz) → tazeleme; KART-K bellekte korunuyor mu`);
  await yenile(sa); await sa.waitForTimeout(1000); await kartAc(sa, "KART-H"); dilim(A);
  const kh = kapsam(sa, "k-h"); await kh.locator("[data-hy-ac]").first().click(); await sa.waitForTimeout(300);
  await kh.locator('[data-hy-secim="renk"]').first().selectOption("renksiz"); await kh.locator('[data-hy-secim="olcu"]').first().selectOption("olcusuz");
  await kh.locator("[data-hy-kaydet]").first().click(); await sa.waitForTimeout(5000);
  const d6 = dilim(A); const p6 = yazmalar(d6); const tazeleme6 = d6.filter((x) => x.m === "GET" && /select=/.test(x.u) && !/select=\*/.test(x.u)).length;
  yaz(`  Belirle bildirimi: ${kisa(await toastlar(sa), 200)} · Belirle sonrası tazeleme okuması ${tazeleme6} · ürün yazması ${JSON.stringify(p6)}`);
  const b6 = await yazBellek(sa, "A"); const h6 = (await c.query(`select coalesce(renk_kullanimi, '∅') || '/' || coalesce(olcu_kullanimi, '∅') a from public.urunler where id = 'k-h'`)).rows[0].a; const s6 = await sYaz();
  k_("6a · Belirle sunucuda geçti ve ekran sunucudan tazelendi; hiçbir ürün yazması yok", [h6, tazeleme6 > 0, p6], ["renksiz/olcusuz", true, []]);
  k_("6b · Belirle tazelemesinden sonra KART-K bellekte = sunucu (KDV %10, iki barkod), okutma çözüyor", [b6.kdvAlani, hbKisa(b6.hb), b6.kartKdv, b6.ext111 === null && b6.ext222 === null],
    [Number(s6.kdv), hbKisa(s6.hb), 10, true]);
  const okutma6 = await sa.evaluate(() => { const g = window.__TANI.current; const u = g.stok.find((p) => p.id === "k-k"); return (u.hariciBarkodlar || []).map((h) => h.kod).sort(); });
  k_("6c · bellekteki kodlar sunucudakiyle aynı (EXT666, EXT777)", okutma6, ["EXT666", "EXT777"]);

  // ─── 7 ───
  yaz(`\n■ 7 · A sayfayı yeniler (açılış okuması select=*) + site sütunu denetimi`);
  await yenile(sa); await sa.waitForTimeout(1500);
  const b7 = await yazBellek(sa, "A"); const s7 = await sYaz();
  k_("7a · yenileme sonrası bellek = sunucu", [b7.kdvAlani == null ? null : String(b7.kdvAlani), hbKisa(b7.hb)], [s7.kdv, hbKisa(s7.hb)]);
  const yasakli = [...new Set(tumYazmalar.flat().filter((s) => SITE.has(s) || s === "olusturma"))];
  yaz(`  bütün sınamada ${tumYazmalar.length} ürün yazması; gövdede site sütunu / olusturma: ${JSON.stringify(yasakli)}`);
  k_("7b · hiçbir ürün yazması site sütununu ya da olusturma'yı göndermedi", yasakli, []);
  k_("sayfa hatası yok", [...A.hatalar, ...B.hatalar], []);

  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  const cikti = process.env.CIKTI; if (cikti) fs.writeFileSync(cikti, satirlar.join("\n") + "\n");
  await A.tarayici.close().catch(() => {}); await B.tarayici.close().catch(() => {}); await c.end(); process.exit(0);
})().catch((e) => { console.error(e); const cikti = process.env.CIKTI; if (cikti) fs.writeFileSync(cikti, satirlar.join("\n") + "\nHATA: " + e.message + "\n"); process.exit(1); });
