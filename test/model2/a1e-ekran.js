#!/usr/bin/env node
// A1-E EKRAN SINAMASI (12 Aralık) — yeni stok modeli ekranları, GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium. Yalnız yerel.
// Kullanıcı (12 Aralık): "Kimlik değişmeden ad değişikliği, yetkisiz erişim, bağlantı kesilmesi / yenileme ve iki cihazın aynı stoğu
// kullanması durumlarını sınayıp raporla."
// Taban: den210 (canlıya hizalı 485 şeması, canlı veri YOK) kopyası + M1-temel.sql + dönem D1 (yalnız sınamada, sahip rolüyle). Kopya
// sonda silinir. Sırayla koşar; iki cihaz bölümü aynı süreçte iki sayfa açar (başka koşu yokken).
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a1e-ekran.js [E1,E2,E3,E4]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m2e_${process.pid}`;
const SECIM = (process.argv[2] || "E1,E2,E3,E4,E5").split(",");
let gec = 0, kal = 0; const kalanlar = [];
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const V = { S40: "vry-ekr-Siyah-40", S41: "vry-ekr-Siyah-41", T40: "vry-ekr-Taba-40", I40: "vry-inc-40" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
async function kur() {
  M.dbAc(DB, SABLON);
  M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2/M1-temel.sql")]);
  // Regresyon: M2_EK (ör. A2 paketi) verilirse M1'in üstüne kurulur; ekran A2 nesnelerini kullanmaz, sonuç aynı kalmalı.
  if (process.env.M2_EK) M.psql(DB, ["-f", process.env.M2_EK]);
  if (process.env.M2_EK && process.env.M3_EK) M.psql(DB, ["-f", process.env.M3_EK]); // A3 regresyonu: ekran A3 nesnelerini kullanmaz
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.ana = (await q("select stk2_depo_ekle('Ana depo') id"))[0].id;
  F.mag = (await q("select stk2_depo_ekle('Mağaza') id"))[0].id;
  F.adet = (await q("select stk2_birim_ekle('Adet', 'ad') id"))[0].id;
  F.koli = (await q("select stk2_birim_ekle('Koli', 'kl') id"))[0].id;
  F.kg = (await q("select stk2_birim_ekle('Kilogram', 'kg') id"))[0].id;
  F.gr = (await q("select stk2_birim_ekle('Gram', 'g') id"))[0].id;
  F.fire = (await q("select stk2_neden_ekle('Fire', '{CIK}') id"))[0].id;
  F.hata = (await q("select stk2_neden_ekle('Hatalı kayıt', '{GERI}') id"))[0].id;
  await q("select stk2_urun_stok_ayar('ekr-bot', $1, $2, 0, null)", [F.adet, F.ana]);
  await q("select stk2_urun_birim_tanimla('ekr-bot', $1, 12, '{giris,cikis,transfer}')", [F.koli]);
  await q("select stk2_urun_stok_ayar('inc-bot', $1, $2, 2, 0.05)", [F.kg, F.ana]);
  await q("select stk2_urun_birim_tanimla('inc-bot', $1, 0.001, '{giris,cikis,transfer}')", [F.gr]);
  // Sınama kullanıcısı "Okur": yalnız stok görüntüleme (fiş yazamaz, geri alamaz, tanım değiştiremez).
  await q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'`,
    [JSON.stringify([{ id: "u-okur", rol: "Personel", kullaniciAdi: "Okur", eposta: "okur@atolye.local", yetkiler: { stok: { goruntuleme: true } } }])]);
}
const bakiye = async (v, d) => { const r = await q("select trim_scale(miktar)::text m from stk2_bakiye_v where varyant_id = $1 and depo_id = $2", [v, d]); return r[0] ? r[0].m : "0"; };
const fisSay = async () => Number((await q("select count(*)::int n from stk2_fis"))[0].n);
const istekFis = async (istek) => q("select id, no, iptal from stk2_fis where istek = $1 or iptal_istek = $1", [istek]);
const denetim = async () => (await q("select kod, sayi from stk2_denetim_v where sayi <> 0")).map((r) => `${r.kod}:${r.sayi}`);

// ── ekran yardımcıları ──
const bekle = (s, ms) => s.waitForTimeout(ms);
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1200);
}
const sekme = async (s, k) => { await s.locator(`[data-stk2-sekme="${k}"]`).click(); await bekle(s, 900); };
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 400) : ""; };
const iletiTur = async (s) => { const l = s.locator("[data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
async function urunSec(s, urun) { await s.locator('[data-stk2="urun"]').selectOption(urun); await bekle(s, 1200); }
// Satır hazırlar (kaydetmez): tur GIR/CIK/TRF, depo adı (ya da kaynak/hedef), hücreler {varyant: miktar}, birim adı (vars. ana birim)
async function satirHazirla(s, { tur, depo, kaynak, hedef, neden, urun = "ekr-bot", hucre, birim }) {
  await sekme(s, "fis");
  await s.locator(`[data-stk2-tur="${tur}"]`).click(); await bekle(s, 200);
  if (tur === "TRF") { await s.locator('[data-stk2="kaynak"]').selectOption({ label: kaynak }); await s.locator('[data-stk2="hedef"]').selectOption({ label: hedef }); }
  else await s.locator('[data-stk2="depo"]').selectOption({ label: depo });
  if (neden) await s.locator('[data-stk2="neden"]').selectOption({ label: neden });
  await urunSec(s, urun);
  if (birim) await s.locator('[data-stk2="birim"]').selectOption({ label: birim });
  for (const [v, m] of Object.entries(hucre)) await s.locator(`[data-stk2-hucre="${v}"]`).fill(String(m));
  await s.locator('[data-stk2="satir-ekle"]').click(); await bekle(s, 300);
}
const kaydet = async (s, ms = 2500) => { await s.locator('[data-stk2="kaydet"]').click(); await bekle(s, ms); };
const onizleme = async (s, n = 1) => kisa(await s.locator(`[data-stk2-satir="${n}"] [data-stk2-onizleme]`).innerText());
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:belirsiz")) || "null"); } catch (e) { return "OKUNAMADI"; } });

// ════════ E1 — AD DEĞİŞİKLİĞİ (kimlik aynı), ikiz ad, eşleşme kapısı, ondalık ════════
async function e1() {
  console.log("\n── E1 — kimlik değişmeden ad değişikliği");
  const e = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  try {
    await modulAc(s);
    ok("E1-0 menü öğesi ve modül açık (model kurulu, Yönetici)", (await s.locator("[data-stk2-modul]").count()) === 1);
    await satirHazirla(s, { tur: "GIR", depo: "Ana depo", hucre: { [V.S40]: 5 } });
    const satirAd = kisa(await s.locator('[data-stk2-satir="1"]').innerText());
    // Form açıkken sunucuda renk ve depo adı değişir — kimlikler aynı.
    await q("update stk_renk set ad = 'Kara (yeni ad)' where id = 'r-siyah'");
    await q("select stk2_depo_guncelle($1, 'Merkez depo')", [F.ana]);
    await kaydet(s);
    const h = await q("select varyant_id, depo_id, trim_scale(miktar)::text m from stk2_hareket order by satir_no");
    ok("E1-1 adlar form açıkken değişti; kayıt AYNI kimliklere yazıldı (varyant + depo)", h.length === 1 && h[0].varyant_id === V.S40 && h[0].depo_id === F.ana && h[0].m === "5",
      `${JSON.stringify(h)} · formdaki satır: ${satirAd.slice(0, 60)} · ileti: ${await ileti(s)}`);
    await sekme(s, "bakiye");
    const bk = kisa(await s.locator("[data-stk2-bakiye]").innerText(), 400);
    ok("E1-2 bakiye ekranı yeni adları gösterir (sunucu görünümünden)", bk.includes("Merkez depo") && bk.includes("Kara (yeni ad)") && !/Siyah/.test(bk), bk.slice(0, 160));
    await sekme(s, "fisler");
    await s.locator("[data-stk2-fis]").first().locator("div").first().click(); await bekle(s, 900);
    const ay = kisa(await s.locator("[data-stk2-ayrinti]").first().innerText(), 300);
    ok("E1-3 fiş ayrıntısı yeni adı gösterir (geçmiş kayıt kimlikle bağlı)", ay.includes("Kara (yeni ad)") && ay.includes("Merkez depo"), ay.slice(0, 140));

    // İkiz renk: AYNI ad + AYNI kod (boş) — ayırt edilemez → iki satır da girilemez.
    await q("insert into stk_renk (id, ad, tur, kod, aktif) select 'r-ikiz', ad, tur, kod, true from stk_renk where id = 'r-siyah'");
    await q("insert into stk_varyant (id, urun_id, renk_id, olcu_id, min_stok, aktif) values ('vry-ekr-ikiz-40', 'ekr-bot', 'r-ikiz', 'b-40', 0, true)");
    await sekme(s, "fis"); await urunSec(s, "inc-bot"); await urunSec(s, "ekr-bot");
    const hucreS = await s.locator(`[data-stk2-hucre="${V.S40}"]`).count(), hucreI = await s.locator('[data-stk2-hucre="vry-ekr-ikiz-40"]').count();
    const uyari = await s.locator("text=ayırt edilemiyor").count();
    ok("E1-4 aynı ad + aynı kodlu iki renk: ikisine de giriş KAPALI ('ayırt edilemiyor'), Taba açık", hucreS === 0 && hucreI === 0 && uyari === 2
      && (await s.locator(`[data-stk2-hucre="${V.T40}"]`).count()) === 1, `siyah ${hucreS} ikiz ${hucreI} uyarı ${uyari}`);
    // Kod farklılaşınca ikisi de ayrı etiketle girilebilir; girilen ikiz satırı ikize yazılır.
    await q("update stk_renk set kod = 'IKZ' where id = 'r-ikiz'");
    await urunSec(s, "inc-bot"); await urunSec(s, "ekr-bot");
    const etiketler = kisa(await s.locator("[data-stk2-matris]").innerText(), 300);
    await s.locator('[data-stk2="depo"]').selectOption({ label: "Merkez depo" });
    await s.locator('[data-stk2-hucre="vry-ekr-ikiz-40"]').fill("2");
    await s.locator('[data-stk2="satir-ekle"]').click(); await bekle(s, 300);
    await kaydet(s);
    ok("E1-5 kod ayrışınca iki satır ayrı etiketle açılır; ikize giriş ikiz varyantına yazılır (Siyah değişmez)",
      etiketler.includes("(IKZ)") && (await bakiye("vry-ekr-ikiz-40", F.ana)) === "2" && (await bakiye(V.S40, F.ana)) === "5", etiketler.slice(0, 120));

    // Eşleşme kapısı: satır hazırken varyant pasifleşir → kayıt durur, hiçbir şey yazılmaz.
    const n0 = await fisSay();
    await satirHazirla(s, { tur: "GIR", depo: "Merkez depo", hucre: { [V.S41]: 1 } });
    await q("update stk_varyant set aktif = false where id = $1", [V.S41]);
    await kaydet(s);
    const m1 = await ileti(s);
    ok("E1-6 seçilen varyant kayıttan önce pasifleşti → kayıt DURDU, fiş yok", (await fisSay()) === n0 && /varyant pasif/.test(m1) && (await iletiTur(s)) === "ret", m1.slice(0, 120));
    await q("update stk_varyant set aktif = true where id = $1", [V.S41]);
    // Sunucu kapısı (istemci kapısı atlanırsa): ürün uyuşmazlığı → M2040 (sayfadan doğrudan istek).
    const r = await s.evaluate(async ({ v }) => {
      const o = JSON.parse(localStorage.getItem("atolye:oturum")); const y = await fetch("https://yerel.supabase.co/rest/v1/rpc/stk2_fis_yaz", { method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}` },
        body: JSON.stringify({ p: { istek: `e1-${Date.now()}`, tur: "GIR", satirlar: [{ varyant_id: v, urun_id: "inc-bot", depo_id: "x", girilen_miktar: 1, birim_id: "x" }] } }) });
      return { durum: y.status, govde: await y.text() };
    }, { v: V.S40 });
    ok("E1-7 sunucu: varyant başka ürüne aitse M2040 (adlı ileti)", r.durum >= 400 && /M2040/.test(r.govde) && /seçilen ürüne ait değil/.test(r.govde), kisa(r.govde, 160));
    // Ondalık: 350 Gram × 0,001 = 0,35 kg (kayan noktada 0.35000000000000003 → sunucu M2055 verirdi).
    await sekme(s, "fis"); await s.locator('[data-stk2-satir="1"] button', { hasText: "Sil" }).click().catch(() => {});
    await satirHazirla(s, { tur: "GIR", depo: "Merkez depo", urun: "inc-bot", birim: "Gram — 1 = 0,001 Kilogram", hucre: { [V.I40]: 350 } });
    const ana = kisa(await s.locator('[data-stk2-satir="1"] [data-stk2-ana]').innerText());
    await kaydet(s);
    ok("E1-8 ondalık çarpım kesin: 350 g → 0,35 kg yazıldı (M2055 yok)", (await bakiye(V.I40, F.ana)) === "0.35", `ekran ana: ${ana} · ileti: ${await ileti(s)}`);
    ok("E1-9 sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
}

// ════════ E2 — YETKİSİZ ERİŞİM ════════
async function e2() {
  console.log("\n── E2 — yetkisiz erişim");
  const n0 = await fisSay();
  const e = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  try {
    await modulAc(s);
    ok("E2-1 Okur (yalnız stok görüntüleme): modül açılır, 'Fişi kaydet' YOK, yetki iletisi var",
      (await s.locator('[data-stk2="kaydet"]').count()) === 0 && (await s.locator('[data-stk2="yetki-yok"]').count()) === 1);
    await sekme(s, "fisler");
    await s.locator("[data-stk2-fis]").first().locator("div").first().click(); await bekle(s, 900);
    ok("E2-2 Okur: 'Geri al' YOK", (await s.locator('[data-stk2="geri-al"]').count()) === 0 && (await s.locator('[data-stk2="geri-yetki-yok"]').count()) === 1);
    await sekme(s, "tanim");
    ok("E2-3 Okur: tanım ekleme / değiştirme düğmeleri YOK", (await s.locator('[data-stk2="depo-ekle"], [data-stk2="neden-ekle"], [data-stk2="ayar-kaydet"], [data-stk2="depo-aktif"]').count()) === 0);
    // Sunucu: arayüz atlanıp doğrudan çağrılırsa 42501, hiçbir şey yazılmaz.
    const cagir = (ad, govde) => s.evaluate(async ({ ad, govde }) => {
      const o = JSON.parse(localStorage.getItem("atolye:oturum"));
      const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}` }, body: JSON.stringify(govde) });
      return { durum: y.status, govde: await y.text() };
    }, { ad, govde });
    const r1 = await cagir("stk2_fis_yaz", { p: { istek: `e2-${Date.now()}`, tur: "GIR", satirlar: [{ varyant_id: V.S40, depo_id: F.ana, girilen_miktar: 1, birim_id: F.adet }] } });
    const r2 = await cagir("stk2_depo_ekle", { p_ad: "Okur deposu" });
    const r3 = await cagir("stk2_geri_al", { p: { istek: `e2g-${Date.now()}`, fis_id: (await q("select id from stk2_fis order by no limit 1"))[0].id } });
    const yaz = await s.evaluate(async () => { const o = JSON.parse(localStorage.getItem("atolye:oturum"));
      const y = await fetch("https://yerel.supabase.co/rest/v1/stk2_fis_v", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}` }, body: JSON.stringify({ no: 1 }) });
      return y.status; });
    ok("E2-4 sunucu: fiş / depo / geri alma doğrudan çağrıda 42501; görünüme yazma reddedilir; fiş sayısı aynı",
      [r1, r2, r3].every((r) => r.durum >= 400 && /42501/.test(r.govde)) && yaz >= 400 && (await fisSay()) === n0, [r1, r2, r3].map((r) => kisa(r.govde, 90)).join(" || ") + ` · görünüm POST ${yaz}`);
    ok("E2-5 sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
  // Bayat yetki: düğme görünürken sunucuda yetki kalkar → sunucu iletisi + kod ekranda aynen.
  const e2b = await ekranAc(DB, { kullanici: "Ayşe", adres: O.TEST_KOK + "test.html" }); const t = e2b.sayfa;
  try {
    await modulAc(t);
    await satirHazirla(t, { tur: "GIR", depo: "Merkez depo", hucre: { [V.T40]: 1 } });
    const n1 = await fisSay();
    await q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when k ->> 'id' = 'u-ayse' then jsonb_set(k, '{yetkiler,stok,kaydetme}', 'false') else k end) from jsonb_array_elements(veri -> 'kullanicilar') k)) where id = 'tekil'`);
    await kaydet(t);
    const m = await ileti(t);
    ok("E2-6 yetki sunucuda kalktı (ekran bayat): ret iletisi sunucu metni + [42501], fiş yok, form korunur",
      /Bu işlem için yetkiniz yok/.test(m) && /\[42501\]/.test(m) && (await fisSay()) === n1 && (await t.locator('[data-stk2-satir="1"]').count()) === 1, m.slice(0, 160));
    await q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when k ->> 'id' = 'u-ayse' then jsonb_set(k, '{yetkiler,stok,kaydetme}', 'true') else k end) from jsonb_array_elements(veri -> 'kullanicilar') k)) where id = 'tekil'`);
    await sekme(t, "fisler");
    await t.locator("[data-stk2-fis]").first().locator("div").first().click(); await bekle(t, 900);
    ok("E2-7 Ayşe (stok kaydetme var, silme yok): fiş yazabilir ama 'Geri al' YOK", (await t.locator('[data-stk2="geri-al"]').count()) === 0);
  } finally { await e2b.tarayici.close(); await e2b.k.kapat(); }
}

// ════════ E3 — BAĞLANTI KESİLMESİ / YENİLEME ════════
async function e3() {
  console.log("\n── E3 — bağlantı kesilmesi ve sayfa yenileme");
  let kip = null; const giden = [];   // kip: "kayip" (sunucu işler, yanıt düşer) | "kes" (istek hiç ulaşmaz) | "okuma" (okumalar da düşer)
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_(fis_yaz|geri_al)/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip" || kip === "okuma") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
    await s.route(/\/rest\/v1\/stk2_fis_v/, async (r) => (kip === "okuma" ? r.abort("connectionreset") : r.fallback()));
  };
  const e = await ekranAc(DB, { mudahale, adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  try {
    await modulAc(s);
    // (a) Sunucu işledi, yanıt kayboldu (+ uygulamanın kendi yeniden denemeleri de yanıtsız).
    const n0 = await fisSay();
    await satirHazirla(s, { tur: "GIR", depo: "Merkez depo", hucre: { [V.T40]: 3 } });
    kip = "kayip"; giden.length = 0;
    await kaydet(s, 3500);
    const b1 = await belirsizKayit(s);
    const f1 = b1 ? await istekFis(b1.istek) : [];
    ok("E3-a1 yanıt kaybı: ekran 'sonuç belirsiz', istek kimliği + gövde saklı, form kilitli",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.istek && b1.govde && (await s.locator('[data-stk2="urun"]').count()) === 0 && (await s.locator(`[data-stk2-belirsiz="${b1.istek}"]`).count()) === 1,
      `${await ileti(s)}`.slice(0, 140));
    ok("E3-a2 sunucuda TEK fiş (gönderim denemeleri aynı kimlik + aynı gövde)", f1.length === 1 && (await fisSay()) === n0 + 1 && new Set(giden).size === 1, `deneme ${giden.length}, farklı gövde ${new Set(giden).size}`);
    // Doğrulama okuması da düşerse: hâlâ belirsiz, kayıt korunur.
    kip = "okuma";
    await s.locator('[data-stk2="dogrula"]').click(); await bekle(s, 1500);
    ok("E3-a3 doğrulama okuması da düşerse 'hâlâ belirsiz', kayıt silinmez", /hâlâ belirsiz/.test(await ileti(s)) && !!(await belirsizKayit(s)), (await ileti(s)).slice(0, 100));
    // Sayfa yenilenir (bağlantı geri geldi): belirsiz kayıt geri gelir, kendiliğinden doğrulanır.
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m2 = await ileti(s);
    ok("E3-a4 yenileme sonrası kendiliğinden doğrulandı: 'YAZILMIŞ', belirsiz kayıt temizlendi, fiş sayısı aynı",
      /YAZILMIŞ/.test(m2) && m2.includes(f1[0].no) && !(await belirsizKayit(s)) && (await fisSay()) === n0 + 1, m2.slice(0, 140));
    ok("E3-a5 doğrulanan fişin satırları formdan temizlendi (aynı fiş yeni kimlikle yeniden yazılamaz)", (await s.locator("[data-stk2-satir]").count()) === 0
      && (await s.locator('[data-stk2="kaydet"]').isDisabled()));

    // (b) İstek hiç ulaşmadı → yenile → "görünmüyor" → aynı işlemi yeniden gönder → tek fiş.
    await satirHazirla(s, { tur: "GIR", depo: "Mağaza", hucre: { [V.T40]: 4 } });
    kip = "kes"; giden.length = 0;
    await kaydet(s, 3500);
    const b2 = await belirsizKayit(s);
    ok("E3-b1 istek ulaşmadı: ekran 'sonuç belirsiz' (ulaşmadı DEMEZ), sunucuda fiş yok", (await iletiTur(s)) === "belirsiz" && b2 && (await istekFis(b2.istek)).length === 0);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m3 = await ileti(s);
    const formGeri = (await s.locator('[data-stk2-satir="1"]').count()) === 1 && (await s.locator('[data-stk2-satir="1"] [data-stk2-girilen]').innerText()).trim() === "4";
    ok("E3-b2 yenileme sonrası: aynı kimlik ekranda, form geri geldi, 'şu an görünmüyor' + yeni kimlikle kaydet yolu kapalı",
      /görünmüyor/.test(m3) && (await s.locator(`[data-stk2-belirsiz="${b2.istek}"]`).count()) === 1 && formGeri && (await s.locator('[data-stk2="kaydet"]').isDisabled()), m3.slice(0, 120));
    giden.length = 0;
    await s.locator('[data-stk2="yeniden-gonder"]').click(); await bekle(s, 2500);
    const f2 = await istekFis(b2.istek);
    ok("E3-b3 'Aynı işlemi yeniden gönder' aynı kimlik + aynı gövdeyle gitti, TEK fiş; belirsiz temizlendi",
      f2.length === 1 && giden.length >= 1 && giden.every((g) => g === b2.govde) && !(await belirsizKayit(s)) && (await bakiye(V.T40, F.mag)) === "4"
      && (await s.locator("[data-stk2-satir]").count()) === 0, `${await ileti(s)}`.slice(0, 100));
    // Aynı kimlik ikinci kez gönderilse de (çift basış / eski sekme) ikinci fiş açılmaz.
    const n2 = await fisSay();
    const tekrar = await s.evaluate(async (govde) => { const o = JSON.parse(localStorage.getItem("atolye:oturum"));
      const y = await fetch("https://yerel.supabase.co/rest/v1/rpc/stk2_fis_yaz", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}` }, body: govde });
      return { durum: y.status, govde: await y.text() }; }, b2.govde);
    ok("E3-b4 aynı gövde tekrar gönderilirse saklı sonuç döner, fiş sayısı değişmez", tekrar.durum === 200 && JSON.parse(tekrar.govde).fis_id === f2[0].id && (await fisSay()) === n2);

    // (c) Geri alma yanıt kaybı → yenile → "GERİ ALINMIŞ".
    await sekme(s, "fisler");
    await s.locator(`[data-stk2-fis="${f2[0].no}"] > div`).first().click(); await bekle(s, 900);
    await s.locator('[data-stk2="geri-al"]').click(); await bekle(s, 300);
    await s.locator('[data-stk2="geri-neden"]').selectOption({ label: "Hatalı kayıt" });
    kip = "kayip";
    await s.locator('[data-stk2="geri-evet"]').click(); await bekle(s, 3500);
    const b3 = await belirsizKayit(s);
    ok("E3-c1 geri alma yanıtı kayboldu: belirsiz (tür geri), sunucuda fiş geri alınmış", b3 && b3.tur === "geri" && (await istekFis(b3.istek)).some((x) => x.iptal));
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    ok("E3-c2 yenileme sonrası 'GERİ ALINMIŞ' doğrulandı; bakiye geri döndü", /GERİ ALINMIŞ/.test(await ileti(s)) && !(await belirsizKayit(s)) && (await bakiye(V.T40, F.mag)) === "0", (await ileti(s)).slice(0, 100));
    ok("E3-d denetim temiz", (await denetim()).length === 0, (await denetim()).join(","));
    ok("E3-e sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { kip = null; await e.tarayici.close(); await e.k.kapat(); }
}

// ════════ E4 — İKİ CİHAZ AYNI STOK ════════
async function e4() {
  console.log("\n── E4 — iki cihaz aynı stoğu kullanıyor");
  // Siyah-40 / Merkez depo (F.ana) bakiyesi E1'den 5; 3'e indir (sahip rolüyle ÇIK değil — doğrudan yeni yoldan GİR/ÇIK yerine fiş).
  const simdi = Number(await bakiye(V.S40, F.ana));
  const A = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const B = await ekranAc(DB, { kullanici: "Ayşe", adres: O.TEST_KOK + "test.html" });
  try {
    await modulAc(A.sayfa); await modulAc(B.sayfa);
    // Sıralı: ikisi de tüm stoğu çıkarmak ister; önizleme ikisinde de "simdi → 0".
    await satirHazirla(A.sayfa, { tur: "CIK", depo: "Merkez depo", neden: "Fire", hucre: { [V.S40]: simdi } });
    await satirHazirla(B.sayfa, { tur: "CIK", depo: "Merkez depo", neden: "Fire", hucre: { [V.S40]: simdi } });
    const oA = await onizleme(A.sayfa), oB = await onizleme(B.sayfa);
    await kaydet(A.sayfa); await kaydet(B.sayfa);
    const mA = await ileti(A.sayfa), mB = await ileti(B.sayfa);
    const oB2 = await onizleme(B.sayfa);
    ok("E4-1 iki cihaz aynı stoğu sırayla çıkarır: biri yazar, öteki sunucudan M2060 (iletide [M2060]); bakiye 0, eksi yok",
      /yazıldı/.test(mA) && /\[M2060\]/.test(mB) && (await bakiye(V.S40, F.ana)) === "0", `A: ${mA.slice(0, 50)} · B: ${mB.slice(0, 150)}`);
    ok("E4-2 önizleme yalnız önizleme: ikisi de gönderim öncesi aynı görünüyordu; B'nin önizlemesi retten sonra sunucunun güncel bakiyesine döndü (eksi, kırmızı uyarı)",
      oA === oB && /→ 0/.test(oA) && new RegExp(`^0 → -${simdi}`).test(oB2) && (await B.sayfa.locator("text=sunucu karar verir").count()) >= 1, `önce A "${oA}" B "${oB}" · B retten sonra "${oB2}"`);
    // Eşzamanlı: stok 3, iki cihaz aynı anda 2'şer çıkarır.
    await sekme(A.sayfa, "fis"); await sekme(B.sayfa, "fis");
    await B.sayfa.locator('[data-stk2-satir="1"] button', { hasText: "Sil" }).click();
    await satirHazirla(A.sayfa, { tur: "GIR", depo: "Merkez depo", hucre: { [V.S40]: 3 } }); await kaydet(A.sayfa);
    await satirHazirla(A.sayfa, { tur: "CIK", depo: "Merkez depo", neden: "Fire", hucre: { [V.S40]: 2 } });
    await satirHazirla(B.sayfa, { tur: "CIK", depo: "Merkez depo", neden: "Fire", hucre: { [V.S40]: 2 } });
    const n0 = await fisSay();
    await Promise.all([A.sayfa.locator('[data-stk2="kaydet"]').click(), B.sayfa.locator('[data-stk2="kaydet"]').click()]);
    await bekle(A.sayfa, 3000);
    const mA2 = await ileti(A.sayfa), mB2 = await ileti(B.sayfa);
    const yazilan = [mA2, mB2].filter((m) => /yazıldı/.test(m)).length, ret = [mA2, mB2].filter((m) => /\[M2060\]/.test(m)).length;
    ok("E4-3 aynı anda: tam biri yazar, öteki M2060; fiş +1, bakiye 1 (sunucu sıraladı)", yazilan === 1 && ret === 1 && (await fisSay()) === n0 + 1 && (await bakiye(V.S40, F.ana)) === "1",
      `A: ${mA2.slice(0, 40)} · B: ${mB2.slice(0, 60)}`);
    // Transfer: koli (12) — bakiye yetmez → M2060 iletisi öteki depoları da söyler; sonra 1 adet transfer.
    await sekme(A.sayfa, "fis"); if (await A.sayfa.locator('[data-stk2-satir="1"]').count()) await A.sayfa.locator('[data-stk2-satir="1"] button', { hasText: "Sil" }).click();
    await satirHazirla(A.sayfa, { tur: "TRF", kaynak: "Merkez depo", hedef: "Mağaza", hucre: { [V.S40]: 1 }, birim: "Koli — 1 = 12 Adet" });
    const anaTrf = kisa(await A.sayfa.locator('[data-stk2-satir="1"] [data-stk2-ana]').innerText());
    await kaydet(A.sayfa);
    const mT = await ileti(A.sayfa);
    ok("E4-4 transfer 1 koli = 12 adet; kaynakta 1 var → M2060, hiçbir şey yazılmaz", /\[M2060\]/.test(mT) && anaTrf.includes("12") && (await bakiye(V.S40, F.mag)) === "0", `${anaTrf} · ${mT.slice(0, 140)}`);
    await A.sayfa.locator('[data-stk2-satir="1"] button', { hasText: "Sil" }).click();
    await satirHazirla(A.sayfa, { tur: "TRF", kaynak: "Merkez depo", hedef: "Mağaza", hucre: { [V.S40]: 1 } });
    await kaydet(A.sayfa);
    ok("E4-5 transfer 1 adet: kaynak 0, hedef 1", (await bakiye(V.S40, F.ana)) === "0" && (await bakiye(V.S40, F.mag)) === "1", await ileti(A.sayfa));
    const eksi = await q("select count(*)::int n from stk_bakiye where miktar < 0");
    ok("E4-6 hiçbir bakiye eksi değil; denetim temiz", eksi[0].n === 0 && (await denetim()).length === 0, (await denetim()).join(","));
    ok("E4-7 sayfa hatası yok (iki cihaz)", A.hatalar.length === 0 && B.hatalar.length === 0, [...A.hatalar, ...B.hatalar].join(" | "));
  } finally { await A.tarayici.close(); await B.tarayici.close(); await A.k.kapat(); await B.k.kapat(); }
}

// ════════ E5 — TANIM YAZMALARINDA BAĞLANTI KAYBI (A1-E kapanışı) ════════
// Kullanıcı: "Sonucu belirsizken tekrar kaydetme engellensin; depo / birim / neden eklemenin çift kayıt üretmediği doğrulansın."
// Kipler: "kayip" = her deneme sunucuda işlenir, yanıt düşer; "ilkKayip" = ilk deneme işlenir + yanıt düşer, uygulamanın otomatik
// yeniden denemesi ulaşır (sunucudan "aynı adla kayıt var" / "depo yok" alır); "kes" = istek hiç ulaşmaz.
async function e5() {
  console.log("\n── E5 — tanım yazmalarında bağlantı kaybı");
  let kip = null; const giden = []; let ilk = true;
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_(depo_ekle|birim_ekle|neden_ekle|depo_sil|depo_aktif)/, async (r) => {
      giden.push(r.request().url().replace(/.*rpc\//, ""));
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "ilkKayip" && ilk) { ilk = false; await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const say = async (tablo, ad) => Number((await q(`select count(*)::int n from ${tablo} where lower(btrim(ad)) = lower($1)`, [ad]))[0].n);
  const e = await ekranAc(DB, { mudahale, adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  const tanimAc = async () => { await modulAc(s); await sekme(s, "tanim"); };
  const panel = () => s.locator("[data-stk2-tanim-belirsiz]").count();
  const tanimKaydi = () => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:tanim-belirsiz")) || "null"); } catch (x) { return "OKUNAMADI"; } });
  try {
    await tanimAc();
    // (1) depo ekleme: bütün denemelerin yanıtı kayıp → belirsiz, kilit; yenileme → doğrulandı, TEK depo.
    kip = "kayip"; giden.length = 0;
    await s.locator('[data-stk2="yeni-depo"]').fill("Depo Kayıp"); await s.locator('[data-stk2="depo-ekle"]').click(); await bekle(s, 3000);
    const kilit = await s.locator('[data-stk2="depo-ekle"]').isDisabled() && await s.locator('[data-stk2="neden-ekle"]').isDisabled() && await s.locator('[data-stk2="birim-ekle"]').isDisabled()
      // Ekle düğmeleri boş alanda da pasif; kilidin asıl kanıtı ad alanından bağımsız 'Sil' düğmesi.
      && await s.locator('[data-stk2="depo-sil"]').first().isDisabled();
    ok("E5-1a depo ekleme yanıtı kayıp: 'sonuç belirsiz', kayıt saklı, bütün tanım düğmeleri kilitli",
      (await iletiTur(s)) === "belirsiz" && (await panel()) === 1 && !!(await tanimKaydi()) && kilit, `deneme ${giden.length} · ${(await ileti(s)).slice(0, 90)}`);
    ok("E5-1b sunucuda TEK 'Depo Kayıp' (otomatik denemeler aynı adı ikinci kez ekleyemedi)", (await say("stk_depo", "Depo Kayıp")) === 1, `deneme ${giden.length}`);
    kip = null;
    await yenile(s); await tanimAc(); await bekle(s, 1200);
    ok("E5-1c yenileme sonrası kendiliğinden doğrulandı: TAMAMLANMIŞ, kilit kalktı, sayı 1", /TAMAMLANMIŞ/.test(await ileti(s)) && (await panel()) === 0 && !(await tanimKaydi())
      && !(await s.locator('[data-stk2="depo-sil"]').first().isDisabled()) && (await say("stk_depo", "Depo Kayıp")) === 1, (await ileti(s)).slice(0, 90));

    // (2) birim ekleme: istek hiç ulaşmadı → belirsiz; yenileme → "görünmüyor"; aynı işlemi yeniden gönder → TEK birim.
    kip = "kes";
    await s.locator('[data-stk2="yeni-birim"]').fill("Birim Kesik"); await s.locator('[data-stk2="birim-ekle"]').click(); await bekle(s, 3000);
    ok("E5-2a birim ekleme ulaşmadı: belirsiz, sunucuda yok", (await panel()) === 1 && (await say("birim", "Birim Kesik")) === 0);
    kip = null;
    await yenile(s); await tanimAc(); await bekle(s, 1200);
    const m2 = await ileti(s);
    // Ad alanı DOLU iken de Ekle pasif olmalı (boş alan pasifliği kilidi kanıtlamaz).
    await s.locator('[data-stk2="yeni-depo"]').fill("Kilit Denemesi");
    const kilit2 = (await s.locator('[data-stk2="depo-ekle"]').isDisabled()) && (await s.locator('[data-stk2="depo-sil"]').first().isDisabled());
    await s.locator('[data-stk2="yeni-depo"]').fill("");
    ok("E5-2b yenileme sonrası 'şu an görünmüyor', kilit sürüyor (yeni kayıt girilemez)", /görünmüyor/.test(m2) && (await panel()) === 1 && kilit2, m2.slice(0, 90));
    await s.locator('[data-stk2="tanim-yeniden-gonder"]').click(); await bekle(s, 2000);
    ok("E5-2c 'Aynı işlemi yeniden gönder' → TEK 'Birim Kesik', kilit kalktı", (await say("birim", "Birim Kesik")) === 1 && (await panel()) === 0, (await ileti(s)).slice(0, 80));

    // (3) neden ekleme: ilk deneme işlendi + yanıt kayıp, otomatik yeniden deneme M2018 aldı → "kaydedilmedi" DEĞİL, "tamamlanmış".
    kip = "ilkKayip"; ilk = true;
    await s.locator('[data-stk2="yeni-neden"]').fill("Neden İlk"); await s.locator('[data-stk2="neden-ekle"]').click(); await bekle(s, 3000);
    const m3 = await ileti(s);
    ok("E5-3 neden: yeniden deneme M2018 aldı → ekran 'TAMAMLANMIŞ' (yanlış 'kaydedilmedi' yok), sunucuda TEK kayıt",
      /TAMAMLANMIŞ/.test(m3) && /\[M2018\]/.test(m3) && !/hiçbir değişiklik/.test(m3) && (await say("stk2_neden", "Neden İlk")) === 1 && (await panel()) === 0, m3.slice(0, 140));
    // (4) depo ekleme aynı yol (M2035).
    ilk = true;
    await s.locator('[data-stk2="yeni-depo"]').fill("Depo İlk"); await s.locator('[data-stk2="depo-ekle"]').click(); await bekle(s, 3000);
    const m4 = await ileti(s);
    ok("E5-4 depo: yeniden deneme M2035 aldı → 'TAMAMLANMIŞ', TEK kayıt", /TAMAMLANMIŞ/.test(m4) && /\[M2035\]/.test(m4) && (await say("stk_depo", "Depo İlk")) === 1, m4.slice(0, 120));
    // (5) depo silme: ilk deneme sildi, yeniden deneme M2031 "depo yok" → 'TAMAMLANMIŞ'.
    ilk = true;
    await s.locator('[data-stk2-depo="Depo İlk"] [data-stk2="depo-sil"]').click(); await bekle(s, 3000);
    const m5 = await ileti(s);
    // Silmede sunucudaki "depo yok" durumunu başka cihaz da getirmiş olabilir: ekran "tamamlandı" DEMEZ, "ayırt edilemez" der.
    ok("E5-5 depo silme: yeniden deneme M2031 aldı → 'istenen durum, ayırt edilemez' (TAMAMLANMIŞ değil), depo gerçekten silinmiş",
      /AYIRT EDİLEMEZ/.test(m5) && !/TAMAMLANMIŞ/.test(m5) && /\[M2031\]/.test(m5) && (await iletiTur(s)) === "bilgi" && (await say("stk_depo", "Depo İlk")) === 0, m5.slice(0, 120));
    // (6) ön denetim: var olan adı eklemek hiç gönderilmez.
    kip = null; giden.length = 0;
    await s.locator('[data-stk2="yeni-depo"]').fill("  mağaza "); await s.locator('[data-stk2="depo-ekle"]').click(); await bekle(s, 1500);
    ok("E5-6 var olan ad ('  mağaza ') ön denetimde durdu: istek gitmedi, sayı 1", giden.length === 0 && /zaten var/.test(await ileti(s)) && (await say("stk_depo", "Mağaza")) === 1, (await ileti(s)).slice(0, 80));
    // (7) idempotent işlem (pasife alma) yanıt kaybı → belirsiz; yenileme → doğrulandı.
    kip = "kayip";
    await s.locator('[data-stk2-depo="Depo Kayıp"] [data-stk2="depo-aktif"]').click(); await bekle(s, 3000);
    const b7 = (await panel()) === 1;
    kip = null;
    await yenile(s); await tanimAc(); await bekle(s, 1200);
    ok("E5-7 pasife alma yanıtı kayıp → belirsiz; yenileme → 'istenen durum, ayırt edilemez', kilit kalktı, depo pasif", b7 && /AYIRT EDİLEMEZ/.test(await ileti(s))
      && !/TAMAMLANMIŞ/.test(await ileti(s)) && (await panel()) === 0
      && (await q("select aktif from stk_depo where ad = 'Depo Kayıp'"))[0].aktif === false, (await ileti(s)).slice(0, 80));
    // (10) eklemede İÇERİK: istek ulaşmadı; bu arada başka cihaz AYNI adla FARKLI kısa adlı birim ekledi → yenileme "bu işlemin sonucu
    //      değil" der (TAMAMLANMIŞ demez), kilit kalkar; sunucuda tek kayıt, o da öbür cihazınki.
    kip = "kes";
    await s.locator('[data-stk2="yeni-birim"]').fill("Birim Çakışma"); await s.locator('[data-stk2="yeni-birim-kisa"]').fill("bc");
    await s.locator('[data-stk2="birim-ekle"]').click(); await bekle(s, 3000);
    const b10 = (await panel()) === 1;
    await q("insert into birim (ad, kisa) values ('Birim Çakışma', 'BAŞKA')");
    kip = null;
    await yenile(s); await tanimAc(); await bekle(s, 1200);
    const m10 = await ileti(s);
    ok("E5-10 ekleme: aynı ad + FARKLI içerik (başka cihaz) → 'bu işlemin sonucu DEĞİL', TAMAMLANMIŞ yok; tek kayıt, kısa = BAŞKA",
      b10 && /FARKLI içerikte/.test(m10) && !/TAMAMLANMIŞ/.test(m10) && (await iletiTur(s)) === "ret" && (await panel()) === 0
      && (await say("birim", "Birim Çakışma")) === 1 && (await q("select kisa from birim where ad = 'Birim Çakışma'"))[0].kisa === "BAŞKA", m10.slice(0, 120));
    // (11) aynı ad + AYNI içerik (birim kısa adı aynı): içerik doğrulandı → TAMAMLANMIŞ, ama ileti başka cihaz ihtimalini söyler.
    kip = "kes";
    await s.locator('[data-stk2="yeni-birim"]').fill("Birim Eş"); await s.locator('[data-stk2="yeni-birim-kisa"]').fill("be");
    await s.locator('[data-stk2="birim-ekle"]').click(); await bekle(s, 3000);
    await q("insert into birim (ad, kisa) values ('Birim Eş', 'be')");
    kip = null;
    await yenile(s); await tanimAc(); await bekle(s, 1200);
    const m11 = await ileti(s);
    ok("E5-11 ekleme: aynı ad + aynı içerik → TAMAMLANMIŞ (içerik doğrulandı) + 'başka cihaz ayırt edilemez' notu; tek kayıt",
      /TAMAMLANMIŞ/.test(m11) && /ayırt edilemez/.test(m11) && (await panel()) === 0 && (await say("birim", "Birim Eş")) === 1, m11.slice(0, 120));
    // (12) pasife alma ULAŞMADI; bu arada başka cihaz aynı depoyu pasife aldı → yenileme "istenen durum, ayırt edilemez" (kendi sonucu sanılmaz).
    await q("insert into stk_depo (ad) values ('Depo Öteki')");
    await yenile(s); await tanimAc(); await bekle(s, 800);
    kip = "kes";
    await s.locator('[data-stk2-depo="Depo Öteki"] [data-stk2="depo-aktif"]').click(); await bekle(s, 3000);
    const b12 = (await panel()) === 1;
    await q("update stk_depo set aktif = false where ad = 'Depo Öteki'");
    kip = null;
    await yenile(s); await tanimAc(); await bekle(s, 1200);
    const m12 = await ileti(s);
    ok("E5-12 pasife alma ulaşmadı + başka cihaz pasife aldı → 'AYIRT EDİLEMEZ' (TAMAMLANMIŞ değil), kilit kalktı",
      b12 && /AYIRT EDİLEMEZ/.test(m12) && !/TAMAMLANMIŞ/.test(m12) && (await panel()) === 0, m12.slice(0, 120));

    // (8) sunucu: aynı adla ikinci neden doğrudan çağrıda M2018 (ham 23505 değil).
    const r8 = await s.evaluate(async () => { const o = JSON.parse(localStorage.getItem("atolye:oturum"));
      const y = await fetch("https://yerel.supabase.co/rest/v1/rpc/stk2_neden_ekle", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}` },
        body: JSON.stringify({ p_ad: "neden ilk", p_turler: ["CIK"] }) });
      return y.text(); });
    ok("E5-8 sunucu: aynı adla ikinci neden → M2018, adlı ileti; sayı 1", /M2018/.test(r8) && /Aynı adla aktif neden var/.test(r8) && (await say("stk2_neden", "Neden İlk")) === 1, kisa(r8, 120));
    ok("E5-9 sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { kip = null; await e.tarayici.close(); await e.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("E1")) await e1();
    if (SECIM.includes("E2")) await e2();
    if (SECIM.includes("E3")) await e3();
    if (SECIM.includes("E4")) await e4();
    if (SECIM.includes("E5")) await e5();
  } catch (x) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", x && x.stack ? x.stack.split("\n").slice(0, 4).join(" | ") : x); }
  finally { if (c) await c.end(); if (!process.env.A1E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
