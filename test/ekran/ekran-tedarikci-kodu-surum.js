#!/usr/bin/env node
// EKRAN SINAMASI — TEDARİKÇİ KODU 370 ↔ 371 (9 Aralık). Gerçek yerel PostgreSQL (gercek-pg-kopru), uygulama ekrandan.
// Soru (kullanıcı): 370'te kaydedilmiş `tedarikciKodu`, 371 geri dönüşünde (= 356 kodu, alanı tanımaz) ürün düzenlenip kaydedilince
// korunuyor mu? Tedarikçi değişince kod yalnız formda mı temizleniyor, Vazgeç'te eski kod korunuyor mu?
// Alanın sütunu yok: istemci `ek` jsonb'ye yazar (035 `semaDisiAlanlar`), okurken köke açar (045 `ekiKokeAc`).
// Aşamalar (her biri AYRI tarayıcı, sırayla — iki tarayıcı aynı anda açılmaz):
//   A (370): tedarikçi Satıcı + kod TK-9 kaydet → form içinde tedarikçi Satıcı 2'ye geç (kayda bakılır) → Vazgeç (kayda + karta bakılır)
//   B (371, TEST_HTML_ZORLA = 371 test.html): alış fiyatını değiştir + kaydet → kod korunuyor mu; sonra tedarikçiyi Satıcı 2 yap + kaydet
//   C (370): B'deki tedarikçi değişikliğinden sonra 370 kartta / formda ne görünüyor
// Ölçülen her adımda: SUNUCU (urunler.tedarikci_id, ek.tedarikciKodu, alis_fiyati, surum), YEREL DEPO (stok:items) ve ürüne giden
// yazma isteklerinin gövdesinde tedarikciKodu geçip geçmediği.
// Kullanım: TEDKOD_371_HTML=<371 test.html> node ekran-tedarikci-kodu-surum.js   (ISTEMCI_DIZIN vars. bu ağaç = 370)
const path = require("path");
const { ekranAc, O } = require("./ortak-ekran.js");
const { depoOku } = require("../ortak.js");
const DB = process.env.EKRAN_DB || "atolye_ekran";
const HTML_371 = process.env.TEDKOD_371_HTML;
if (!HTML_371) { console.error("TEDKOD_371_HTML gerekli"); process.exit(2); }
const URUN = "ekr-tk", AD = "Ekran Tedarikli Deri";
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };

async function asama(etiket, html, govde) {
  if (html) process.env.TEST_HTML_ZORLA = html; else delete process.env.TEST_HTML_ZORLA;
  const istekler = [];
  const e = await ekranAc(DB, { mudahale: async (s) => {
    s.on("request", (r) => { if (/\/rest\/v1\/urunler/.test(r.url()) && r.method() !== "GET") istekler.push({ y: r.method(), g: r.postData() || "" }); });
  } });
  const { sayfa, k } = e;
  console.log(`\n── ${etiket} · istemci ${await sayfa.evaluate(() => document.title)}`);
  const sunucu = async () => (await k.sorgu(`select tedarikci_id as "tedarikciId", ek ->> 'tedarikciKodu' as "ekKod", coalesce(ek ? 'tedarikciKodu', false) as "ekteAnahtar",
      alis_fiyati::float as "alis", surum from public.urunler where id = $1`, [URUN]))[0];
  const yerel = async () => { const u = ((await depoOku(sayfa, "stok:items")) || []).find((x) => x.id === URUN) || {};
    return { tedarikciId: u.tedarikciId || "", tedarikciKodu: "tedarikciKodu" in u ? u.tedarikciKodu : "(anahtar yok)", alis: u.alisFiyati }; };
  const surumBekle = async (once) => { for (let i = 0; i < 30; i++) { const s = await sunucu(); if (s.surum !== once) return s; await sayfa.waitForTimeout(500); } return sunucu(); };
  const gorunen = async () => sayfa.evaluate((kod) => ({ rozet: [...document.querySelectorAll("[data-urun-tedarikci-kodu-goster]")].filter((x) => x.getBoundingClientRect().height > 0).map((x) => x.textContent.trim()),
    sayfadaKod: document.body.innerText.includes(kod) }), "TK-9");
  const kartAc = async () => {
    await O.modulAc(sayfa, "Stok"); await sayfa.waitForTimeout(700);
    const ara = sayfa.locator('input[placeholder^="Ara: ürün"]:visible').first();
    if (await ara.count()) { await ara.fill("Ekran Tedarikli"); await sayfa.waitForTimeout(500); }
    await sayfa.evaluate((ad) => {
      const el = [...document.querySelectorAll("*")].find((x) => x.getBoundingClientRect().width > 0 && (x.textContent || "").trim() === ad && x.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
    }, AD);
    await sayfa.waitForTimeout(1000);
  };
  const duzenle = async () => { await sayfa.locator('[data-kart-eylem="duzenle"]:visible').first().click(); await sayfa.waitForTimeout(500); };
  const kaydet = async () => { await sayfa.locator('[data-kart-eylem="kaydet"]:visible').first().click(); await sayfa.waitForTimeout(800); };
  // 356 kodunda hammadde kartının tedarikçi kutusunda data-urun-tedarikci yok → seçenekten bulunur (iki sürümde de aynı yol)
  const tedKutusu = () => sayfa.locator('select:has(option[value="ekr-satici-2"]):visible').first();
  const ctx = { sayfa, k, sunucu, yerel, surumBekle, gorunen, kartAc, duzenle, kaydet, tedKutusu, istekler,
    kodKutusu: () => sayfa.locator("[data-urun-tedarikci-kodu]:visible") };
  try { await govde(ctx); } finally { await e.tarayici.close(); await k.kapat(); }
  if (e.hatalar.length) console.log("  sayfa hataları:", e.hatalar);
}

(async () => {
  // FİKSTÜR (yalnız yerel test veritabanı): ürün + iki tedarikçi; her koşuda kod / tedarikçi / fiyat sıfırlanır
  const { kopruKur } = require("../gercek-pg-kopru.js");
  const f = kopruKur({ veritabani: DB });
  await f.sorgu(`insert into public.urunler (id, ad, kategori, birim, olcu_tipi, pasif, surum) values ($1, $2, 'Hammadde', 'm', 'Beden', false, 1) on conflict (id) do nothing`, [URUN, AD]);
  await f.sorgu(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, min_stok, aktif) values ('vry-ekr-tk', $1, public.stk_renk_coz(null, 'Siyah'), public.stk_olcu_coz(null, '40'), 0, true) on conflict (id) do nothing`, [URUN]);
  await f.sorgu(`insert into public.cariler (id, unvan, tip, para_birimi) values ('ekr-satici-2', 'Ekran Satıcı 2', 'Tedarikçi', 'TRY') on conflict (id) do nothing`);
  await f.sorgu(`update public.urunler set tedarikci_id = null, alis_fiyati = 10, ek = coalesce(ek, '{}'::jsonb) - 'tedarikciKodu', surum = surum + 1 where id = $1`, [URUN]);
  await f.kapat();

  // ── A: 370 ──
  await asama("A · 370", null, async (c) => {
    await c.kartAc();
    console.log("    A0 gözlem: açılışta yerel aynada ürün", JSON.stringify(await c.yerel()));
    await c.duzenle();
    await c.tedKutusu().selectOption("ekr-satici"); await c.sayfa.waitForTimeout(200);
    await c.kodKutusu().first().fill("TK-9");
    const once = (await c.sunucu()).surum; await c.kaydet();
    k_("A1 370 kaydı → sunucu", await c.surumBekle(once), { tedarikciId: "ekr-satici", ekKod: "TK-9", ekteAnahtar: true, alis: 10, surum: once + 1 });
    k_("A1 370 kaydı → yerel", await c.yerel(), { tedarikciId: "ekr-satici", tedarikciKodu: "TK-9", alis: 10 });
    k_("A1 kartta görünen kod", (await c.gorunen()).rozet, ["TK-9"]);
    k_("A1 yazma isteğinde tedarikciKodu", c.istekler.some((x) => x.g.includes('"tedarikciKodu":"TK-9"')), true);
    // form içinde tedarikçi değişimi — kaydedilmeden
    await c.duzenle();
    k_("A2 düzenleme açılınca formdaki kod", await c.kodKutusu().first().inputValue(), "TK-9");
    await c.tedKutusu().selectOption("ekr-satici-2"); await c.sayfa.waitForTimeout(300);
    const s2 = await c.sunucu();
    k_("A2 tedarikçi formda değişince formdaki kod", await c.kodKutusu().first().inputValue(), "");
    k_("A2 aynı anda sunucu (kaydedilmedi)", { t: s2.tedarikciId, kod: s2.ekKod }, { t: "ekr-satici", kod: "TK-9" });
    k_("A2 aynı anda yerel (kaydedilmedi)", await c.yerel(), { tedarikciId: "ekr-satici", tedarikciKodu: "TK-9", alis: 10 });
    await c.sayfa.locator('[data-kart-eylem="vazgec"]:visible').first().click(); await c.sayfa.waitForTimeout(1500);
    const s3 = await c.sunucu();
    k_("A3 Vazgeç sonrası sunucu", { t: s3.tedarikciId, kod: s3.ekKod, surum: s3.surum }, { t: "ekr-satici", kod: "TK-9", surum: s2.surum });
    k_("A3 Vazgeç sonrası yerel", await c.yerel(), { tedarikciId: "ekr-satici", tedarikciKodu: "TK-9", alis: 10 });
    k_("A3 Vazgeç sonrası kartta kod", (await c.gorunen()).rozet, ["TK-9"]);
    await c.duzenle();
    k_("A3 Vazgeç sonrası yeniden düzenlemede form", { t: await c.tedKutusu().inputValue(), kod: await c.kodKutusu().first().inputValue() }, { t: "ekr-satici", kod: "TK-9" });
    await c.sayfa.locator('[data-kart-eylem="vazgec"]:visible').first().click(); await c.sayfa.waitForTimeout(500);
  });

  // ── B: 371 (= 356 kodu) ──
  await asama("B · 371", HTML_371, async (c) => {
    // (ilk koşuda bu okuma kart açılmadan yapılmıştı: yerel depo henüz yüklenmemişti, ürün hiç yoktu → ölçüm hatası, kart açıldıktan sonraya alındı)
    await c.kartAc();
    // B0 GÖZLEM (beklentisiz): ölçüm aracı `__depo` uygulamanın yerel depoya YAZDIKLARININ aynası; buluttan açılışta ürün buraya
    // yazılmıyor (1.–3. koşu: 15 sn beklemede de yok; A'nın başında 370'te de aynı — A0). Bu yüzden "371 bellekte alanı taşıyor mu"
    // sorusunun kanıtı B1'de giden PATCH'in `ek`i (alan istemcide yoksa ek'e giremezdi), yerel ayna değil.
    console.log("    B0 gözlem: açılışta yerel aynada ürün", JSON.stringify(await c.yerel()));
    const g0 = await c.gorunen();
    k_("B0 371 kartında kod görünmez", g0, { rozet: [], sayfadaKod: false });
    await c.duzenle();
    k_("B0 371 formunda kod kutusu yok", await c.kodKutusu().count(), 0);
    await c.sayfa.locator('label:has-text("Alış") input[type="number"]:visible').first().fill("12.5");
    const once = (await c.sunucu()).surum; c.istekler.length = 0; await c.kaydet();
    k_("B1 371 alış fiyatı kaydı → sunucu (kod korunur mu)", await c.surumBekle(once), { tedarikciId: "ekr-satici", ekKod: "TK-9", ekteAnahtar: true, alis: 12.5, surum: once + 1 });
    k_("B1 371 kaydı → yerel", await c.yerel(), { tedarikciId: "ekr-satici", tedarikciKodu: "TK-9", alis: 12.5 });
    k_("B1 371'in gönderdiği ek'te tedarikciKodu", c.istekler.some((x) => /"ek":\{[^}]*"tedarikciKodu":"TK-9"/.test(x.g)), true);
    console.log("    B1 giden yazma istekleri:", c.istekler.filter((x) => x.g).map((x) => { let ek = "(ek yok)"; try { const j = JSON.parse(x.g); ek = JSON.stringify((Array.isArray(j) ? j[0] : j).ek); } catch (_) {} return `${x.y} ek=${ek}`; }));
    // 371'de tedarikçi değişimi: 356 kodu kodu tanımaz, temizlemez
    await c.duzenle();
    await c.tedKutusu().selectOption("ekr-satici-2"); await c.sayfa.waitForTimeout(200);
    const once2 = (await c.sunucu()).surum; c.istekler.length = 0; await c.kaydet();
    k_("B2 371'de tedarikçi değişince → sunucu", await c.surumBekle(once2), { tedarikciId: "ekr-satici-2", ekKod: "TK-9", ekteAnahtar: true, alis: 12.5, surum: once2 + 1 });
    k_("B2 371'de tedarikçi değişince → yerel", await c.yerel(), { tedarikciId: "ekr-satici-2", tedarikciKodu: "TK-9", alis: 12.5 });
  });

  // ── C: yeniden 370 ──
  await asama("C · 370 (371'de tedarikçi değiştikten sonra)", null, async (c) => {
    await c.kartAc();
    k_("C1 370 kartında görünen kod (eski Satıcı'nın kodu, yeni tedarikçiyle)", (await c.gorunen()).rozet, ["TK-9"]);
    await c.duzenle();
    k_("C1 370 formu", { t: await c.tedKutusu().inputValue(), kod: await c.kodKutusu().first().inputValue() }, { t: "ekr-satici-2", kod: "TK-9" });
    await c.sayfa.locator('[data-kart-eylem="vazgec"]:visible').first().click(); await c.sayfa.waitForTimeout(400);
  });

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((h) => { console.error("HATA", h); process.exit(3); });
