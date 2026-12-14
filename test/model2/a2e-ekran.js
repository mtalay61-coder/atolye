#!/usr/bin/env node
// A2-E EKRAN SINAMASI (12 Aralık) — mal kabul / bekleyenler / tartım kartı / depo durumu / yetki anahtarları; GERÇEK yerel PostgreSQL
// (gercek-pg-kopru) + Chromium. Yalnız yerel.
// Kullanıcı (12 Aralık): "Yeni yetkilerin Yönetici olmayan kullanıcıya verilebildiğini, yetkisiz çağrıların sunucuda reddedildiğini ve
// bağlantı kaybında çift kabul oluşmadığını sına."
// Taban: den210 kopyası + M1-temel.sql + M2-ayirma.sql + dönem D1 (yalnız sınamada, sahip rolüyle). Kopya sonda silinir. Sırayla koşar.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a2e-ekran.js [Y,R,A,B]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m2k_${process.pid}`;
const SECIM = (process.argv[2] || "Y,R,A,B,K").split(",");
let gec = 0, kal = 0; const kalanlar = [];
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const V = { S40: "vry-ekr-Siyah-40", S41: "vry-ekr-Siyah-41", T40: "vry-ekr-Taba-40", T41: "vry-ekr-Taba-41" };
const CARI = "ekr-musteri";

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const kullaniciEkle = (k) => q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'`, [JSON.stringify([k])]);
const yetkiOku = async (id) => (await q(`select k -> 'yetkiler' -> 'stok' y from tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k where id = 'tekil' and k ->> 'id' = $1`, [id]))[0];
async function kur() {
  M.dbAc(DB, SABLON);
  M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2/M1-temel.sql")]);
  M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2/M2-ayirma.sql")]);
  if (process.env.M3_EK) M.psql(DB, ["-f", process.env.M3_EK]); // A3 regresyonu: A2-E ekranları A3 kuruluyken aynı sonucu vermeli
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.ana = (await q("select stk2_depo_ekle('Ana depo') id"))[0].id;
  F.mag = (await q("select stk2_depo_ekle('Mağaza') id"))[0].id;
  F.adet = (await q("select stk2_birim_ekle('Adet', 'ad') id"))[0].id;
  F.koli = (await q("select stk2_birim_ekle('Koli', 'kl') id"))[0].id;
  await q("select stk2_urun_stok_ayar('ekr-bot', $1, $2, 0, null)", [F.adet, F.ana]);
  await q("select stk2_urun_birim_tanimla('ekr-bot', $1, 12, '{giris,cikis,transfer,alis}')", [F.koli]);
  // Tartım kartı (sahip bağlantısı, oturumsuz → geçmişte rol "yerel"): net 200 g / birim, sınır %1, koli darası 500 g.
  await q("select stk2_tartim_ayar_yaz('ekr-bot', null, 200, 1)");
  await q("select stk2_ambalaj_dara_yaz('ekr-bot', $1, 500)", [F.koli]);
  // Alış siparişi: eski kalem (kimliksiz, 2 Koli) + kimlikli kalem (ek.stk2, 24 Adet). Fiyat sınamada boş.
  await q(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-e', 'Alış', 'AS-EKR-1', $1, 'Onaylandı')`, [CARI]);
  await q(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, birim, ek) values
    ('sk-eski', 'as-e', 'ekr-bot', 'Ekran Bot', 'Siyah', '40', 2, 0, 'Koli', '{}'::jsonb),
    ('sk-kim', 'as-e', 'ekr-bot', 'Ekran Bot', 'Siyah', '41', 24, 0, 'Adet', $1::jsonb)`, [JSON.stringify({ stk2: { varyant_id: V.S41, birim_id: F.adet } })]);
  // K bölümü: alış formu yalnız tedarikçi carileri listeler.
  await q("insert into cariler (id, unvan, tip) values ('ekr-ted', 'Ekran Tedarikçi', 'Tedarikçi') on conflict (id) do nothing");
  await q("insert into uretim (id, siparis_no, urun_id) values ('ur-ekr', 'SNM-EKR', 'ekr-bot') on conflict (id) do nothing");
  // Sınama kullanıcıları (Yönetici DEĞİL): Kabulcu ve Okur yalnız stok görüntüleme ile başlar.
  await kullaniciEkle({ id: "u-kabul", ad: "Kabulcu", rol: "Kullanıcı", kullaniciAdi: "Kabulcu", eposta: "kabulcu@atolye.local", yetkiler: { stok: { goruntuleme: true } } });
  await kullaniciEkle({ id: "u-okur", ad: "Okur", rol: "Kullanıcı", kullaniciAdi: "Okur", eposta: "okur@atolye.local", yetkiler: { stok: { goruntuleme: true } } });
}
const durum = async (v, d) => { const r = await q("select trim_scale(depoda)::text d, trim_scale(ayrilan)::text a, trim_scale(serbest)::text s from stk2_depo_durum_v where varyant_id = $1 and depo_id = $2", [v, d]); return r[0] ? `${r[0].d}/${r[0].a}/${r[0].s}` : "0/0/0"; };
const say = async (t, w = "true") => Number((await q(`select count(*)::int n from ${t} where ${w}`))[0].n);
const denetim = async () => [...(await q("select kod, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select kod, sayi from stk2_a2_denetim_v where sayi <> 0"))].map((r) => `${r.kod}:${r.sayi}`);

// ── ekran yardımcıları ──
const bekle = (s, ms) => s.waitForTimeout(ms);
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1200);
}
const sekme = async (s, k) => { await s.locator(`[data-stk2-sekme="${k}"]`).click(); await bekle(s, 1000); };
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 400) : ""; };
const iletiTur = async (s) => { const l = s.locator("[data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:belirsiz")) || "null"); } catch (e) { return "OKUNAMADI"; } });
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}` },
    body: typeof govde === "string" ? govde : JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde });
// Siparişsiz kabul formu (kaydetmez): satırlar [{varyant, kaynak, miktar?, ambAdet?, brut?}]
async function siparissizHazirla(s, satirlar, depo = "Ana depo") {
  await sekme(s, "kabul");
  await s.locator('[data-stk2-kabul-tur="siparissiz"]').click(); await bekle(s, 300);
  await s.locator('[data-stk2="kabul-cari"]').selectOption(CARI);
  await s.locator('[data-stk2="kabul-depo"]').selectOption({ label: depo });
  await s.locator('[data-stk2="ss-urun"]').selectOption("ekr-bot"); await bekle(s, 1200);
  for (const x of satirlar) {
    await s.locator('[data-stk2="ss-varyant"]').selectOption(x.varyant);
    await s.locator('[data-stk2="ss-satir-ekle"]').click(); await bekle(s, 300);
  }
  for (let i = 0; i < satirlar.length; i++) await satirDoldur(s, i + 1, satirlar[i]);
}
async function satirDoldur(s, n, x) {
  const r = s.locator(`[data-stk2-kabul-satir="${n}"]`);
  if (x.kaynak && x.kaynak !== "sayim") await r.locator(`[data-stk2-kaynak="${x.kaynak}"]`).check();
  if (x.kaynak === "ambalaj" || x.kaynak === "tartim") {
    await r.locator("select").first().selectOption({ label: "Koli (= 12 Adet)" });
    await r.locator('[data-stk2="amb-adet"]').fill(String(x.ambAdet));
  }
  if (x.kaynak === "tartim") await r.locator('[data-stk2="brut"]').fill(String(x.brut));
  if (x.miktar != null) await r.locator('[data-stk2="kabul-miktar"]').fill(String(x.miktar));
  await bekle(s, 200);
}
const kabulKaydet = async (s, ms = 2500) => { await s.locator('[data-stk2="kabul-kaydet"]').click(); await bekle(s, ms); };
async function tanimlarKullanici(s, kullaniciAdi) {
  // Tanımlar üst çubuktaki simge düğmesinden açılır (menüde data-nav yok); menü hazır olana dek bekle.
  await s.locator('button[aria-label="Tanımlar / Ayarlar"]').first().waitFor({ state: "visible", timeout: 15000 });
  await s.locator('button[aria-label="Tanımlar / Ayarlar"]').first().click(); await bekle(s, 1000);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Kullanıcılar" && x.offsetParent); if (b) b.click(); });
  await bekle(s, 800);
  const baslik = s.locator('[data-tanim-baslik="Kullanıcılar ve Yetkiler"]');
  if (await baslik.count() && !(await s.locator(`text=@${kullaniciAdi}`).count())) { await baslik.first().click(); await bekle(s, 600); }
  await s.evaluate((ka) => {
    const sp = [...document.querySelectorAll("span")].find((x) => x.textContent.trim() === `@${ka}`);
    const b = sp && [...sp.parentElement.querySelectorAll("button")].find((x) => /Yetkiler/.test(x.textContent));
    if (b) b.click();
  }, kullaniciAdi);
  await bekle(s, 800);
  if (process.env.A2E_FOTO) await s.screenshot({ path: process.env.A2E_FOTO, fullPage: true });
}
async function yetkiVer(s, kullaniciAdi, id, anahtar) {
  await s.locator(`[data-stk2-yetki="${anahtar}"][data-stk2-yetki-kullanici="${kullaniciAdi}"]`).check();
  for (let i = 0; i < 30; i++) { const y = await yetkiOku(id); if (y && y.y && y.y[anahtar] === true) return true; await bekle(s, 300); }
  return false;
}

// ════════ Y — YENİ YETKİLER YÖNETİCİ OLMAYAN KULLANICIYA VERİLEBİLİR ════════
async function y() {
  console.log("\n── Y — yeni yetkiler Yönetici olmayan kullanıcıya verilebiliyor");
  // Y1: yetki verilmeden önce Kabulcu kabul yazamaz (ekran + sunucu).
  let e = await ekranAc(DB, { kullanici: "Kabulcu", adres: O.TEST_KOK + "test.html" }); let s = e.sayfa;
  try {
    await modulAc(s); await sekme(s, "kabul");
    const r = await cagir(s, "stk2_kabul_yaz", { p: { istek: `y1-${Date.now()}`, tur: "siparissiz", cari_id: CARI, depo_id: F.ana,
      satirlar: [{ varyant_id: V.T40, kaynak: "sayim", kabul: { girilen_miktar: 1 } }] } });
    ok("Y1 yetki öncesi: Kabulcu'da 'Mal kabul yetkiniz yok', sunucu doğrudan çağrıda 42501, kabul yok",
      (await s.locator('[data-stk2="kabul-yetki-yok"]').count()) === 1 && r.durum >= 400 && /42501/.test(r.govde) && (await say("stk2_kabul")) === 0, kisa(r.govde, 120));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
  // Y2: Yönetici, Tanımlar › Kullanıcılar › Yetkiler'deki yeni kutuyla Kabulcu'ya mal_kabul verir.
  e = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  try {
    await tanimlarKullanici(s, "Kabulcu");
    // A3 kuruluyken aynı düzenleyicide ayrıca "Üretim (yeni model)" kutuları (uretim.*) çıkar; bu sınama yalnız dört STOK anahtarını sayar.
    // (Eski sayım tüm kutuları sayıyordu; A3 kurulu regresyonda 4 + 6 = 10 görüp düşüyordu — ürün hatası değil, 15. tur.)
    const kutular = await s.locator('input[data-stk2-yetki-kullanici="Kabulcu"]:not([data-stk2-yetki^="uretim."])').count();
    const verildi = await yetkiVer(s, "Kabulcu", "u-kabul", "mal_kabul");
    ok("Y2 yetki düzenleyicisinde dört yeni stok anahtarı görünür; Yönetici 'Mal kabul'ü Kabulcu'ya verdi (tanimlar.kullanicilar[].yetkiler.stok.mal_kabul = true)",
      kutular === 4 && verildi, `kutu ${kutular} · ${JSON.stringify(await yetkiOku("u-kabul"))}`);
    ok("Y2b sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
  // Y3: Kabulcu ekrandan siparişsiz kabul yazar.
  e = await ekranAc(DB, { kullanici: "Kabulcu", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  try {
    await modulAc(s);
    await siparissizHazirla(s, [{ varyant: V.T40, kaynak: "sayim", miktar: 10 }]);
    await kabulKaydet(s);
    const m = await ileti(s);
    const k = await q("select k.no, k.olusturan::text o from stk2_kabul k");
    ok("Y3 Kabulcu (Yönetici değil, mal_kabul verildi) ekrandan kabul yazdı: KBL + ALG, depoda 10; kayıtta Kabulcu'nun oturum kimliği",
      /Kabul KBL-.* yazıldı; ALG fişi/.test(m) && k.length === 1 && !!k[0].o && (await durum(V.T40, F.ana)) === "10/0/10", `${m.slice(0, 90)} · ${JSON.stringify(k)}`);
    // Y4: sapma onayı yok → onay/red düğmesi yok; sunucu: onay, tartım kartı ve geçmiş 42501.
    await sekme(s, "tanim");
    await s.locator('[data-stk2="ayar-urun"]').selectOption("ekr-bot"); await bekle(s, 1500);
    const kartYok = (await s.locator('[data-stk2="tartim-yetki-yok"]').count()) === 1 && (await s.locator('[data-stk2="tk-kaydet"], [data-stk2="tk-gecmis"]').count()) === 0;
    const r1 = await cagir(s, "stk2_tartim_ayar_yaz", { p_urun_id: "ekr-bot", p_varyant_id: null, p_net_agirlik_g: 300, p_sapma_yuzde: 50 });
    const r2 = await cagir(s, "stk2_tartim_gecmis_oku", { p_urun_id: "ekr-bot" });
    const r3 = await cagir(s, "stk2_kabul_onay", { p: { istek: `y4-${Date.now()}`, satir_id: 1, karar: "onay", gerekce: "x" } });
    ok("Y4 sapma onayı yetkisi yok: tartım kartı salt okunur, geçmiş düğmesi yok; sunucu kart yazma / geçmiş okuma / onay → 42501, kart değişmedi",
      kartYok && [r1, r2, r3].every((r) => r.durum >= 400 && /42501/.test(r.govde)) && (await q("select trim_scale(net_agirlik_g)::text n from stk2_tartim_ayar where varyant_id is null"))[0].n === "200",
      [r1, r2, r3].map((r) => kisa(r.govde, 70)).join(" || "));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
  // Y5: Yönetici sapma onayını da verir → Kabulcu geçmişi okur ama (stok·düzenleme olmadığı için) kartı değiştiremez (kesişim kuralı).
  e = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  try { await tanimlarKullanici(s, "Kabulcu"); ok("Y5a Yönetici 'Tartım sapması onayı'nı Kabulcu'ya verdi", await yetkiVer(s, "Kabulcu", "u-kabul", "tartim_sapma_onay")); }
  finally { await e.tarayici.close(); await e.k.kapat(); }
  e = await ekranAc(DB, { kullanici: "Kabulcu", adres: O.TEST_KOK + "test.html" }); s = e.sayfa;
  try {
    await modulAc(s); await sekme(s, "tanim");
    await s.locator('[data-stk2="ayar-urun"]').selectOption("ekr-bot"); await bekle(s, 1500);
    await s.locator('[data-stk2="tk-gecmis"]').click(); await bekle(s, 1200);
    const n = await s.locator("[data-stk2-tk-gecmis-satir]").count();
    const r = await cagir(s, "stk2_tartim_ayar_yaz", { p_urun_id: "ekr-bot", p_varyant_id: null, p_net_agirlik_g: 300, p_sapma_yuzde: 50 });
    ok("Y5b Kabulcu geçmişi okur (2 satır: kurulum), kart düğmesi yok; düzenleme yetkisi olmadan kart yazma yine 42501",
      n === 2 && (await s.locator('[data-stk2="tk-kaydet"]').count()) === 0 && r.durum >= 400 && /42501/.test(r.govde), `geçmiş ${n} · ${kisa(r.govde, 80)}`);
    ok("Y5c sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
}

// ════════ R — YETKİSİZ ÇAĞRILAR SUNUCUDA REDDEDİLİR ════════
async function r() {
  console.log("\n── R — yetkisiz çağrılar sunucuda reddediliyor (Okur: yalnız stok görüntüleme)");
  const e = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  try {
    await modulAc(s);
    const sekmeler = await s.locator("[data-stk2-sekme]").evaluateAll((l) => l.map((x) => x.getAttribute("data-stk2-sekme")).join(","));
    await sekme(s, "kabul");
    const ui = (await s.locator('[data-stk2="kabul-yetki-yok"]').count()) === 1;
    await s.locator('[data-stk2-kabul-tur="siparissiz"]').click(); await bekle(s, 300);
    const ekleKapali = await s.locator('[data-stk2="ss-satir-ekle"]').isDisabled();
    ok("R1 Okur: A2 sekmeleri görünür, mal kabul salt okunur (yetki iletisi, satır ekleme kapalı)", /kabul,bekleyen/.test(sekmeler) && ui && ekleKapali, sekmeler);
    const once = [await say("stk2_kabul"), await say("stk2_kalem_esleme"), await say("stk_tartim"), await say("stk2_tartim_gecmis"), await say("stk2_istek")].join("/");
    const cagrilar = [
      ["stk2_kabul_yaz", { p: { istek: `r-${Date.now()}`, tur: "siparissiz", cari_id: CARI, depo_id: F.ana, satirlar: [{ varyant_id: V.T40, kaynak: "sayim", kabul: { girilen_miktar: 1 } }] } }],
      ["stk2_kalem_esle", { p: { istek: `r2-${Date.now()}`, kalem_id: "sk-eski", varyant_id: V.S40, birim_id: F.koli, kalem_miktar: "2", dogrulama: true } }],
      ["stk2_kabul_tartim", { p: { istek: `r3-${Date.now()}`, satir_id: 1, tartim: { brut_g: 100 } } }],
      ["stk2_kabul_sayim", { p: { istek: `r4-${Date.now()}`, satir_id: 1, sayilan: 1 } }],
      ["stk2_kabul_onay", { p: { istek: `r5-${Date.now()}`, satir_id: 1, karar: "red", gerekce: "x" } }],
      ["stk2_tartim_ayar_yaz", { p_urun_id: "ekr-bot", p_varyant_id: null, p_net_agirlik_g: 1, p_sapma_yuzde: 99 }],
      ["stk2_ambalaj_dara_yaz", { p_urun_id: "ekr-bot", p_birim_id: F.koli, p_dara_g: 0 }],
      ["stk2_tartim_gecmis_oku", { p_urun_id: "ekr-bot" }],
      ["stk2_tahsis_yaz", { p: { istek: `r6-${Date.now()}`, tur: "AYR", satirlar: [] } }],
    ];
    const sonuc = [];
    for (const [ad, g] of cagrilar) sonuc.push([ad, await cagir(s, ad, g)]);
    const tablo = await s.evaluate(async () => { const o = JSON.parse(localStorage.getItem("atolye:oturum"));
      const y = await fetch("https://yerel.supabase.co/rest/v1/stk2_tartim_gecmis?select=id", { headers: { authorization: `Bearer ${o.erisim}` } });
      return y.status; });
    const sonra = [await say("stk2_kabul"), await say("stk2_kalem_esleme"), await say("stk_tartim"), await say("stk2_tartim_gecmis"), await say("stk2_istek")].join("/");
    const hepsi = sonuc.every(([, x]) => x.durum >= 400 && /42501/.test(x.govde));
    ok(`R2 sunucu: ${cagrilar.length} A2 yazma / okuma işlevi doğrudan çağrıda 42501; geçmiş tablosu doğrudan okunamaz; hiçbir tabloda değişiklik yok`,
      hepsi && tablo >= 400 && once === sonra, `${sonuc.filter(([, x]) => !(x.durum >= 400 && /42501/.test(x.govde))).map(([a, x]) => `${a}:${x.durum}:${kisa(x.govde, 60)}`).join(" | ") || "hepsi 42501"} · tablo GET ${tablo} · ${once} → ${sonra}`);
    ok("R3 sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
}

// ════════ A — AKIŞ: eşleme adımı, siparişli kabul (tartım sapması), bekleyen, onay, depo durumu, tartım kartı + geçmiş, fiş türü ════════
async function a() {
  console.log("\n── A — mal kabul akışı (Yönetici)");
  const e = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  try {
    await modulAc(s); await sekme(s, "kabul");
    await s.locator('[data-stk2-kabul-tur="siparisli"]').click(); await bekle(s, 300);
    await s.locator('[data-stk2="kabul-siparis"]').selectOption({ label: "AS-EKR-1 · Onaylandı" }); await bekle(s, 1800);
    const d1 = await s.locator('[data-stk2-kalem="sk-eski"]').getAttribute("data-stk2-kalem-durum");
    const d2 = await s.locator('[data-stk2-kalem="sk-kim"]').getAttribute("data-stk2-kalem-durum");
    const cariOneri = await s.locator('[data-stk2="kabul-cari"]').inputValue();
    ok("A1 kalem durumları: eski kalem 'eşlenmemiş' (Satır ekle yok), kimlikli kalem 'kimlikli'; tedarikçi siparişten önerildi",
      d1 === "eslenmemis" && d2 === "kimlikli" && (await s.locator('[data-stk2-kalem="sk-eski"] [data-stk2="kalem-satir-ekle"]').count()) === 0 && cariOneri === CARI, `${d1} / ${d2} / ${cariOneri}`);
    // Eşleme adımı: liste BOŞ başlar (öneri / ön seçim yok), seçim + doğrulama → eşleme (kaynak doğrulama).
    await s.locator('[data-stk2-kalem="sk-eski"] [data-stk2="kalem-esle"]').click(); await bekle(s, 600);
    const bos = (await s.locator('[data-stk2="esle-varyant"]').inputValue()) === "" && (await s.locator('[data-stk2="esle-birim"]').inputValue()) === "";
    const kaydetKapali = await s.locator('[data-stk2="esle-kaydet"]').isDisabled();
    await s.locator('[data-stk2="esle-varyant"]').selectOption(V.S40);
    await s.locator('[data-stk2="esle-birim"]').selectOption(F.koli); await bekle(s, 200);
    const ana = await s.locator("[data-stk2-esle-ana]").getAttribute("data-stk2-esle-ana");
    await s.locator('[data-stk2="esle-onay"]').check();
    await s.locator('[data-stk2="esle-kaydet"]').click(); await bekle(s, 2000);
    const es = await q("select varyant_id, birim_id, trim_scale(ana_miktar)::text a, kaynak from stk2_kalem_esleme where kalem_id = 'sk-eski' and gecerli");
    ok("A2 eşleme adımı boş başlar (ön seçim yok), doğrulamasız kaydet kapalı; seçim + onay → eşleme (Siyah-40 × Koli, ana 24, kaynak doğrulama)",
      bos && kaydetKapali && ana === "24" && es.length === 1 && es[0].varyant_id === V.S40 && es[0].a === "24" && es[0].kaynak === "dogrulama"
      && (await s.locator('[data-stk2-kalem="sk-eski"]').getAttribute("data-stk2-kalem-durum")) === "eslenmis", `${ana} · ${JSON.stringify(es)} · ${await ileti(s)}`.slice(0, 200));
    // Satır 1: eski kalem, tartım (2 koli, brüt 5300 g → tahmini 21,5; beklenen 24; sapma −%10,4 > %1 → bekler). Satır 2: kimlikli kalem, sayım 24.
    await s.locator('[data-stk2-kalem="sk-eski"] [data-stk2="kalem-satir-ekle"]').click(); await bekle(s, 300);
    await s.locator('[data-stk2-kalem="sk-kim"] [data-stk2="kalem-satir-ekle"]').click(); await bekle(s, 600);
    await s.locator('[data-stk2="kabul-depo"]').selectOption({ label: "Ana depo" });
    await satirDoldur(s, 1, { kaynak: "tartim", ambAdet: 2, brut: 5300 });
    const otomatik = await s.locator('[data-stk2-kabul-satir="1"] [data-stk2="kabul-miktar"]').inputValue();
    const tah = await s.locator('[data-stk2-kabul-satir="1"] [data-stk2-tahmini]').getAttribute("data-stk2-tahmini");
    const bilgi = kisa(await s.locator('[data-stk2-kabul-satir="1"] [data-stk2-satir-bilgi]').innerText(), 300);
    await satirDoldur(s, 1, { miktar: 24 });
    await satirDoldur(s, 2, { kaynak: "sayim", miktar: 24 });
    ok("A3 tartım önizlemesi: tahmini 21.5 (kesin ondalık), 'SINIR AŞILDI' uyarısı; tahmini kabul alanına KENDİLİĞİNDEN yazılmadı",
      tah === "21.5" && /SINIR AŞILDI/.test(bilgi) && otomatik === "", `${tah} · ${bilgi.slice(0, 160)}`);
    await kabulKaydet(s, 3000);
    const m = await ileti(s);
    const sat = await q("select s.satir_no, s.durum, trim_scale(s.kesin)::text k from stk2_kabul_satir s join stk2_kabul k on k.id = s.kabul_id where k.siparis_id = 'as-e' order by satir_no");
    ok("A4 siparişli kabul: satır 1 BEKLİYOR (stok girmedi), satır 2 kesin (ALG); ileti bekleyeni söyler",
      /1 satır BEKLİYOR/.test(m) && sat.length === 2 && sat[0].durum === "bekliyor" && sat[1].durum === "kesin" && sat[1].k === "24"
      && (await durum(V.S40, F.ana)) === "0/0/0" && (await durum(V.S41, F.ana)) === "24/0/24", `${m.slice(0, 120)} · ${JSON.stringify(sat)}`);
    // Bekleyenler: yeniden tartım (brüt 5790 → 23,95; sapma −%0,21 ≤ %1) + kabul 24 → kesin.
    await sekme(s, "bekleyen");
    const sayac = await s.locator("[data-stk2-bekleyen-sayi]").getAttribute("data-stk2-bekleyen-sayi");
    await s.locator("[data-stk2-bekleyen] > div").first().click(); await bekle(s, 900);
    const tartim1 = await s.locator("[data-stk2-tartim]").count();
    await s.locator('[data-stk2="b-tartim"]').click(); await bekle(s, 200);
    await s.locator('[data-stk2="b-brut"]').fill("5790"); await bekle(s, 200);
    const tah2 = await s.locator("[data-stk2-b-eylem] [data-stk2-tahmini]").getAttribute("data-stk2-tahmini");
    await s.locator('[data-stk2="b-kabul"]').fill("24");
    await s.locator('[data-stk2="b-gonder"]').click(); await bekle(s, 2500);
    const m2 = await ileti(s);
    const s1 = await q("select s.durum, trim_scale(s.kesin)::text k, s.isaret, (select count(*)::int from stk_tartim t where t.kabul_satir_id = s.id) n from stk2_kabul_satir s join stk2_kabul k on k.id = s.kabul_id where k.siparis_id = 'as-e' and s.satir_no = 1");
    ok("A5 bekleyenler: sayaç 1, önceki tartım listede; yeniden tartım 23.95 (sınır içi) + kabul 24 → kesin, iki tartım belgede, 'yeniden_tartildi' işareti",
      sayac === "1" && tartim1 === 1 && tah2 === "23.95" && s1[0].durum === "kesin" && s1[0].k === "24" && s1[0].n === 2 && s1[0].isaret.includes("yeniden_tartildi")
      && (await durum(V.S40, F.ana)) === "24/0/24", `${tah2} · ${m2.slice(0, 100)} · ${JSON.stringify(s1)}`);
    // Siparişsiz tartım kabulü sınır dışında → bekler → sapma onayı (gerekçeli).
    await siparissizHazirla(s, [{ varyant: V.T41, kaynak: "tartim", ambAdet: 1, brut: 2800, miktar: 12 }]);
    await kabulKaydet(s, 3000);
    await sekme(s, "bekleyen");
    await s.locator("[data-stk2-bekleyen] > div").first().click(); await bekle(s, 900);
    await s.locator('[data-stk2="b-onay"]').click(); await bekle(s, 200);
    await s.locator('[data-stk2="b-gonder"]').click(); await bekle(s, 800);
    const gerekceYok = await ileti(s);
    await s.locator('[data-stk2="b-gerekce"]').fill("Kantar ayarı bozuk; koli sayımla teyit edildi");
    await s.locator('[data-stk2="b-gonder"]').click(); await bekle(s, 2500);
    const on = await q("select s.durum, s.onay_karar, s.onay_gerekce, trim_scale(s.onerilen)::text o, trim_scale(s.kesin)::text k from stk2_kabul_satir s where s.varyant_id = $1", [V.T41]);
    ok("A6 sapma onayı: gerekçesiz gönderim ekranda durdu; gerekçeyle onay → kesin (önerilen 12 = kesin 12, ayrı saklı), depoda 12",
      /Gerekçe zorunlu/.test(gerekceYok) && on.length === 1 && on[0].durum === "kesin" && on[0].onay_karar === "onay" && /Kantar/.test(on[0].onay_gerekce)
      && on[0].o === "12" && on[0].k === "12" && (await durum(V.T41, F.ana)) === "12/0/12", JSON.stringify(on));
    // Depo durumu: ayrılmış (sahip bağlantısıyla ihtiyaç + ayırma), ekranda üç sütun ve ayrıntı.
    const ih = (await q("select stk2_ihtiyac_ac($1::jsonb) id", [JSON.stringify({ sahip_tur: "uretim", sahip_id: "ur-ekr", varyant_id: V.S40, miktar: 10 })]))[0].id;
    await q("select stk2_tahsis_yaz($1::jsonb)", [JSON.stringify({ istek: `a7-${Date.now()}`, tur: "AYR", satirlar: [{ ihtiyac_id: ih, depo_id: F.ana, girilen_miktar: 5 }] })]);
    await sekme(s, "bakiye");
    if (process.env.A2E_HATA) console.log("BAKIYE:", kisa(await s.locator("[data-stk2-bakiye]").innerText(), 900), await s.locator("[data-stk2-bakiye-satir]").evaluateAll((l) => l.map((x) => x.getAttribute("data-stk2-bakiye-satir")).join(",")), F.ana, V.S40);
    const sat7 = s.locator(`[data-stk2-bakiye-satir="${V.S40}|${F.ana}"]`);
    const uc = [await sat7.locator("[data-stk2-miktar]").innerText(), await sat7.locator("[data-stk2-ayrilan]").innerText(), await sat7.locator("[data-stk2-serbest]").innerText()].map((x) => x.trim()).join("/");
    await sat7.locator("[data-stk2-ayrilan] button").click(); await bekle(s, 800);
    const tah7 = kisa(await s.locator("[data-stk2-tahsis]").innerText());
    ok("A7 depo durumu: depoda / ayrılmış / serbest = 24/5/19 (görünümden); ayrılmışa tıklayınca ihtiyaç sahibi görünür",
      uc === "24/5/19" && /Üretim ur-ekr · 5/.test(tah7) && (await durum(V.S40, F.ana)) === "24/5/19", `${uc} · ${tah7}`);
    // Fişler: ALG süzgeci.
    await sekme(s, "fisler");
    await s.locator('[data-stk2="tur-suz"]').selectOption("ALG"); await bekle(s, 1000);
    const alg = await s.locator("[data-stk2-fis]").count();
    ok("A8 fişler: 'Alış kabulü' süzgeci 3 ALG fişi listeler (siparişli kesin satır, yeniden tartım, onay) + Y koşulduysa Y3'ün 1 fişi", alg === (SECIM.includes("Y") ? 4 : 3) && alg === await say("stk2_fis", "tur = 'ALG'"), `${alg}`);
    // Tartım kartı: Yönetici sınırı %1 → %2 yapar; geçmiş 3 satır, en yenisi bu oturumun e-postası.
    await sekme(s, "tanim");
    await s.locator('[data-stk2="ayar-urun"]').selectOption("ekr-bot"); await bekle(s, 1500);
    await s.locator('[data-stk2="tk-sinir"]').fill("2");
    await s.locator('[data-stk2="tk-kaydet"]').click(); await bekle(s, 1800);
    await s.locator('[data-stk2="tk-gecmis"]').click(); await bekle(s, 1200);
    const gs = await s.locator("[data-stk2-tk-gecmis-satir]").count();
    const ilk = kisa(await s.locator("[data-stk2-tk-gecmis-satir]").first().innerText(), 200);
    const db = await q("select rol, degistiren is not null u, eski, yeni from stk2_tartim_gecmis order by id desc limit 1");
    ok("A9 tartım kartı değişikliği ekrandan: geçmiş 3 satır; en yeni satır eski %1 → yeni %2, oturum e-postası ve sunucu zamanı ile; sunucuda rol authenticated + kimlik",
      gs === 3 && /sınır %1/.test(ilk) && /sınır %2/.test(ilk) && /@/.test(ilk) && db[0].rol === "authenticated" && db[0].u && Number(db[0].yeni.sapma_yuzde) === 2, `${ilk} · ${JSON.stringify(db)}`);
    ok("A10 denetim görünümleri temiz", (await denetim()).length === 0, (await denetim()).join(","));
    ok("A11 sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
}

// ════════ K — ALIŞ SİPARİŞİ FORMUNDA YENİ KALEM KİMLİKLE YAZILIR (S-A2-1) ════════
// Model kurulu: formda "Stok birimi" seçimi çıkar; Ekle → her ölçü kalemine ek.stk2 {varyant_id, birim_id} yazılır; mal kabulde kalem
// 'kimlikli' görünür, eşleme adımı istenmeden kabul edilir (eşleme kaynağı 'kimlik'). Eski kalem (sk-eski) açık doğrulama ister.
// Model kapalı görünüyorsa alan çıkmaz, kalem eskisi gibi yazılır; model durumu okunamıyorsa kalem EKLENMEZ. Barkodla alış kalemi eklenmez.
const toastlar = (s) => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | "));
async function alisFormuAc(s) {
  await O.modulAc(s, "Alış Siparişi"); await bekle(s, 1200);
  await s.locator("[data-yeni-siparis]:visible").first().click(); await bekle(s, 1200);
  const kutu = s.locator("input[data-siparis-cari]:visible").first();
  await kutu.click(); await kutu.fill("Ekran Ted"); await bekle(s, 400); await kutu.press("Enter"); await bekle(s, 500);
  const u = s.locator("input[data-siparis-urun]:visible").first();
  await u.click(); await u.fill("Ekran"); await bekle(s, 600); await u.press("Enter"); await bekle(s, 1500);
  const rk = s.locator("input[data-siparis-renk-arama]:visible").first();
  await rk.click(); await rk.fill("Siy"); await bekle(s, 500);
  await s.locator('[data-aramali-oneri="Siyah"]:visible').first().dispatchEvent("mousedown"); await bekle(s, 900);
}
const kipAlani = async (s) => { const l = s.locator("[data-stk2-alis-kip]"); return (await l.count()) ? l.first().getAttribute("data-stk2-alis-kip") : "yok"; };
async function kAlis() {
  console.log("\n── K — alış siparişi formunda yeni kalem kimlikle (Yönetici)");
  await q(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-k', 'Alış', 'AS-EKR-K', 'ekr-ted', 'Onaylandı')`);
  await q(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, birim, ek) values
    ('sk-eski-k', 'as-k', 'ekr-bot', 'Ekran Bot', 'Siyah', '40', 1, 0, 'Koli', '{}'::jsonb)`);
  const e = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  let kesinti = null;
  await s.route(/\/rest\/v1\/stk2_(acik_donem_v|kabul_v)/, async (rq) => {
    if (kesinti === "kapali" && /stk2_acik_donem_v/.test(rq.request().url())) return rq.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    if (kesinti === "hata" && /stk2_kabul_v/.test(rq.request().url())) return rq.abort("connectionreset");
    return rq.fallback();
  });
  try {
    const n0 = (await q("select (select coalesce(array_agg(id), '{}') from siparisler) idler"))[0].idler;
    await alisFormuAc(s);
    const kip = await kipAlani(s);
    const secenek = await s.locator("[data-stk2-alis-birim] option").evaluateAll((o) => o.map((x) => x.value).filter(Boolean));
    // Birim seçilmeden Ekle → eklenmez (adla / varsayılanla tahmin yok).
    await s.locator('[data-olcu-miktar="40"]:visible').first().fill("3");
    await s.locator('[data-olcu-miktar="41"]:visible').first().fill("2");
    await s.locator("[data-siparis-birim-fiyat]:visible").first().fill("10");
    const birimBos = (await s.locator("[data-stk2-alis-birim]").inputValue()) === "";
    await s.locator("[data-kalemlere-ekle]:visible").first().click(); await bekle(s, 700);
    const t0 = await toastlar(s);
    const kalemYok = (await s.locator("[data-siparis-kaydet]:visible").count()) && !(await s.evaluate(() => /Ekran Bot/.test([...document.querySelectorAll("table")].map((x) => x.innerText).join(" "))));
    ok("K1 model kurulu: Alış formunda 'Stok birimi' seçimi çıkar (yalnız alış izinli birimler: Adet + Koli); birim seçilmeden Ekle kalemi EKLEMEZ",
      kip === "acik" && secenek.length === 2 && secenek.includes(F.adet) && secenek.includes(F.koli) && birimBos && /birim/i.test(t0), `${kip} · ${secenek.length} · ${kisa(t0, 160)}`);
    await s.locator("[data-stk2-alis-birim]").selectOption(F.koli); await bekle(s, 200);
    await s.locator("[data-kalemlere-ekle]:visible").first().click(); await bekle(s, 900);
    // Barkodla ekleme alış formunda kapalı (asorti barkodu kimlik taşımaz).
    if (await s.locator("[data-barkod-paneli-ac]:visible").count()) { await s.locator("[data-barkod-paneli-ac]:visible").first().click(); await bekle(s, 300); }
    const bk = s.locator('input[title="Barkod"]:visible');
    let barkod = "panel yok";
    if (await bk.count()) { await bk.first().fill("0000000000000"); await bk.first().press("Enter"); await bekle(s, 700); barkod = await toastlar(s); }
    await s.locator("[data-siparis-kaydet]:visible").first().click();
    for (let i = 0; i < 40; i++) { if ((await q("select count(*)::int n from siparisler where not (id = any($1::text[]))", [n0]))[0].n) break; await bekle(s, 300); }
    await bekle(s, 1500);
    const sip = (await q("select id, siparis_no, tip from siparisler where not (id = any($1::text[]))", [n0]))[0];
    const kal = sip ? await q("select id, beden, miktar::float m, birim, ek -> 'stk2' s from siparis_kalemleri where siparis_id = $1 order by beden", [sip.id]) : [];
    F.kSip = sip; F.kKal = kal;
    ok("K2 kaydedilen alış siparişinin her kalemi kimlikli: ek.stk2 = {varyant_id: seçilen renk+ölçünün varyantı, birim_id: Koli}, kalem birimi 'Koli'",
      sip && sip.tip === "Alış" && kal.length === 2 && kal[0].s && kal[0].s.varyant_id === V.S40 && kal[1].s && kal[1].s.varyant_id === V.S41
      && kal.every((k) => k.s.birim_id === F.koli && k.birim === "Koli") && kal[0].m === 3 && kal[1].m === 2, kisa(JSON.stringify({ sip, kal }), 300));
    ok("K3 barkodla alış kalemi eklenmez (model açıkken): açık ileti, kalem sayısı değişmez",
      barkod !== "panel yok" && /barkodla eklenmez/.test(barkod) && kal.length === 2, kisa(barkod, 200));
    // Mal kabul: yeni kalemler 'kimlikli', eski kalem 'eşlenmemiş' (açık doğrulama korunur). Eski kalem = ek.stk2 taşımayan kalem
    // (model öncesi / eski istemciyle yazılmış); sayfa açılmadan ayrı bir alış siparişine (AS-EKR-K) yazıldı.
    await modulAc(s); await sekme(s, "kabul");
    await s.locator('[data-stk2-kabul-tur="siparisli"]').click(); await bekle(s, 300);
    const etiket = await s.locator('[data-stk2="kabul-siparis"] option').evaluateAll((o, no) => (o.find((x) => x.textContent.startsWith(no)) || {}).textContent, sip ? sip.siparis_no : "-");
    await s.locator('[data-stk2="kabul-siparis"]').selectOption({ label: etiket }); await bekle(s, 1800);
    const dYeni = await Promise.all(kal.map((k) => s.locator(`[data-stk2-kalem="${k.id}"]`).getAttribute("data-stk2-kalem-durum")));
    await s.locator('[data-stk2="kabul-siparis"]').selectOption({ label: "AS-EKR-K · Onaylandı" }); await bekle(s, 1800);
    const dEski = await s.locator('[data-stk2-kalem="sk-eski-k"]').getAttribute("data-stk2-kalem-durum");
    const esleDugme = await s.locator('[data-stk2-kalem="sk-eski-k"] [data-stk2="kalem-esle"]').count();
    const eskiSatirEkle = await s.locator('[data-stk2-kalem="sk-eski-k"] [data-stk2="kalem-satir-ekle"]').count();
    ok("K4 mal kabulde yeni kalemler 'kimlikli' (eşleme adımı yok); model öncesi (kimliksiz) eski kalem 'eşlenmemiş' — doğrulama düğmesi var, Satır ekle yok",
      dYeni.every((d) => d === "kimlikli") && dEski === "eslenmemis" && esleDugme === 1
      && eskiSatirEkle === 0, `${dYeni.join(",")} / ${dEski}`);
    // Yeni kalem (Siyah-40, 3 Koli) eşleme adımı olmadan kabul edilir → eşleme kaynağı 'kimlik', ALG fişi.
    const alg0 = await say("stk2_fis", "tur = 'ALG'");
    await s.locator('[data-stk2="kabul-siparis"]').selectOption({ label: etiket }); await bekle(s, 1800);
    await s.locator(`[data-stk2-kalem="${kal[0].id}"] [data-stk2="kalem-satir-ekle"]`).click(); await bekle(s, 500);
    await s.locator('[data-stk2="kabul-depo"]').selectOption({ label: "Mağaza" });
    await satirDoldur(s, 1, { miktar: 36 });
    await kabulKaydet(s);
    const es = await q("select kaynak, varyant_id, birim_id, trim_scale(ana_miktar)::text a from stk2_kalem_esleme where kalem_id = $1 and gecerli", [kal[0].id]);
    const ks = await q("select durum, trim_scale(kesin)::text k from stk2_kabul_satir where alis_kalem_id = $1", [kal[0].id]);
    ok("K5 kimlikli yeni kalem eşleme adımı istenmeden kabul edilir: eşleme kaynağı 'kimlik' (Siyah-40 × Koli, ana 36), satır kesin, ALG +1",
      es.length === 1 && es[0].kaynak === "kimlik" && es[0].varyant_id === V.S40 && es[0].birim_id === F.koli && es[0].a === "36"
      && ks.length === 1 && ks[0].durum === "kesin" && (await say("stk2_fis", "tur = 'ALG'")) === alg0 + 1, `${JSON.stringify(es)} · ${JSON.stringify(ks)} · ${await ileti(s)}`.slice(0, 260));
    // Model kapalı görünürse (açık dönem yok): alan çıkmaz, kalem eskisi gibi (ek.stk2 YOK) eklenir.
    kesinti = "kapali";
    await alisFormuAc(s);
    const kipK = await kipAlani(s);
    await s.locator('[data-olcu-miktar="40"]:visible').first().fill("1");
    await s.locator("[data-kalemlere-ekle]:visible").first().click(); await bekle(s, 700);
    const tK = await toastlar(s);
    const kalK = /kalem eklendi/.test(tK);
    // Model durumu okunamıyorsa: Ekle kalem EKLEMEZ (sessizce eski yola düşmez).
    await s.locator('button:has-text("Vazgeç"):visible').first().click().catch(() => {}); await bekle(s, 500);
    kesinti = "hata";
    await alisFormuAc(s);
    const kipH = await kipAlani(s);
    await s.locator('[data-olcu-miktar="40"]:visible').first().fill("1");
    await s.locator("[data-kalemlere-ekle]:visible").first().click(); await bekle(s, 700);
    const tH = await toastlar(s);
    ok("K6 model kapalı görünürse 'Stok birimi' alanı yok, kalem eskisi gibi eklenir; model durumu okunamazsa uyarı + Ekle kalem eklemez",
      kipK === "yok" && kalK && kipH === "hata" && /okunamadı/.test(tH), `${kipK} / ${kisa(tK, 60)} / ${kipH} · ${kisa(tH, 160)}`);
    await s.locator('button:has-text("Vazgeç"):visible').first().click().catch(() => {});
    kesinti = null;
    ok("K7 denetim görünümleri temiz", (await denetim()).length === 0, (await denetim()).join(","));
    ok("K8 sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { await e.tarayici.close(); await e.k.kapat(); }
}

// ════════ B — BAĞLANTI KAYBI: ÇİFT KABUL YOK ════════
async function b() {
  console.log("\n── B — bağlantı kaybında çift kabul oluşmuyor (Kabulcu)");
  let kip = null; const giden = [];   // "kayip": sunucu işler, yanıt düşer · "kes": istek ulaşmaz · "okuma": doğrulama okuması da düşer
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_kabul_(yaz|tartim|sayim|onay)/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip" || kip === "okuma") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
    await s.route(/\/rest\/v1\/rpc\/stk2_istek_sonuc/, async (r) => (kip === "okuma" ? r.abort("connectionreset") : r.fallback()));
  };
  const e = await ekranAc(DB, { kullanici: "Kabulcu", mudahale, adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  try {
    await modulAc(s);
    // (a) Sunucu işledi, yanıt kayboldu.
    const n0 = await say("stk2_kabul"), a0 = await say("stk2_fis", "tur = 'ALG'");
    await siparissizHazirla(s, [{ varyant: V.T40, kaynak: "sayim", miktar: 3 }], "Mağaza");
    kip = "kayip"; giden.length = 0;
    await kabulKaydet(s, 4000);
    const b1 = await belirsizKayit(s);
    const k1 = b1 ? await q("select id, no from stk2_kabul where istek = $1", [b1.istek]) : [];
    ok("B1 yanıt kaybı: ekran 'sonuç belirsiz' (tür kabul), istek + gövde + form saklı; kaydet kapalı",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.tur === "kabul" && b1.govde && b1.form && (await s.locator(`[data-stk2-belirsiz="${b1.istek}"]`).count()) === 1
      && (await s.locator('[data-stk2="kabul-kaydet"]').isDisabled()), (await ileti(s)).slice(0, 120));
    ok("B2 sunucuda TEK kabul + TEK ALG (yeniden denemeler aynı kimlik + aynı gövde)", k1.length === 1 && (await say("stk2_kabul")) === n0 + 1
      && (await say("stk2_fis", "tur = 'ALG'")) === a0 + 1 && new Set(giden).size === 1, `deneme ${giden.length}, farklı gövde ${new Set(giden).size}`);
    kip = "okuma";
    await s.locator('[data-stk2="dogrula"]').click(); await bekle(s, 1500);
    ok("B3 doğrulama okuması da düşerse 'hâlâ belirsiz', kayıt silinmez", /hâlâ belirsiz/.test(await ileti(s)) && !!(await belirsizKayit(s)), (await ileti(s)).slice(0, 100));
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m2 = await ileti(s);
    await sekme(s, "kabul");
    ok("B4 yenileme sonrası kendiliğinden doğrulandı: 'İŞLENMİŞ' + kabul no; belirsiz kayıt temizlendi, form boşaldı; kabul sayısı aynı (+1)",
      /İŞLENMİŞ/.test(m2) && m2.includes(k1[0].no) && !(await belirsizKayit(s)) && (await s.locator("[data-stk2-kabul-satir]").count()) === 0
      && (await say("stk2_kabul")) === n0 + 1 && (await durum(V.T40, F.mag)) === "3/0/3", m2.slice(0, 140));
    // (b) İstek hiç ulaşmadı → yenile → "görünmüyor" → aynı işlemi yeniden gönder → tek kabul.
    await siparissizHazirla(s, [{ varyant: V.T40, kaynak: "sayim", miktar: 4 }], "Mağaza");
    kip = "kes"; giden.length = 0;
    await kabulKaydet(s, 4000);
    const b2 = await belirsizKayit(s);
    ok("B5 istek ulaşmadı: 'sonuç belirsiz' (ulaşmadı DEMEZ), sunucuda kabul yok", (await iletiTur(s)) === "belirsiz" && b2 && (await say("stk2_kabul", `istek = '${b2.istek}'`)) === 0);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m3 = await ileti(s);
    await sekme(s, "kabul");
    const formGeri = (await s.locator("[data-stk2-kabul-satir]").count()) === 1 && (await s.locator('[data-stk2-kabul-satir="1"] [data-stk2="kabul-miktar"]').inputValue()) === "4";
    ok("B6 yenileme sonrası: 'şu an görünmüyor'; aynı kimlik ekranda, form geri geldi ve kilitli (yeni kimlikle kayıt yok)",
      /görünmüyor/.test(m3) && (await s.locator(`[data-stk2-belirsiz="${b2.istek}"]`).count()) === 1 && formGeri && (await s.locator('[data-stk2="kabul-kaydet"]').isDisabled()), m3.slice(0, 120));
    giden.length = 0;
    await s.locator('[data-stk2="yeniden-gonder"]').click(); await bekle(s, 2500);
    ok("B7 'Aynı işlemi yeniden gönder' aynı kimlik + gövdeyle: TEK kabul, belirsiz temizlendi, form boşaldı, Mağaza 7",
      (await say("stk2_kabul", `istek = '${b2.istek}'`)) === 1 && giden.length >= 1 && giden.every((g) => g === b2.govde) && !(await belirsizKayit(s))
      && (await s.locator("[data-stk2-kabul-satir]").count()) === 0 && (await durum(V.T40, F.mag)) === "7/0/7", (await ileti(s)).slice(0, 100));
    const n2 = await say("stk2_kabul"), f2 = await say("stk2_fis");
    const tekrar = await cagir(s, "stk2_kabul_yaz", b2.govde);
    ok("B8 aynı gövde yeniden gönderilirse saklı sonuç (aynı kabul) döner; kabul ve fiş sayısı değişmez",
      tekrar.durum === 200 && JSON.parse(tekrar.govde).istek === b2.istek && (await say("stk2_kabul")) === n2 && (await say("stk2_fis")) === f2, kisa(tekrar.govde, 80));
    // (c) Bekleyen satırda sayımla doğrulama yanıt kaybı → tek ALG.
    const bek = await q("select stk2_kabul_yaz($1::jsonb) r", [JSON.stringify({ istek: `b9-${Date.now()}`, tur: "siparissiz", cari_id: CARI, depo_id: F.mag,
      satirlar: [{ varyant_id: V.S41, kaynak: "tartim", ambalaj: { birim_id: F.koli, adet: 1 }, tartim: { brut_g: 2000 }, kabul: { girilen_miktar: 12 } }] })]);
    const satirId = bek[0].r.satirlar[0].satir_id;
    await sekme(s, "bekleyen");
    await s.locator(`[data-stk2-bekleyen="${satirId}"] > div`).first().click(); await bekle(s, 900);
    await s.locator('[data-stk2="b-sayim"]').click(); await bekle(s, 200);
    await s.locator('[data-stk2="b-sayilan"]').fill("12");
    const a1 = await say("stk2_fis", "tur = 'ALG'");
    kip = "kayip";
    await s.locator('[data-stk2="b-gonder"]').click(); await bekle(s, 4000);
    const b3 = await belirsizKayit(s);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m9 = await ileti(s);
    const st = await q("select durum, trim_scale(kesin)::text k from stk2_kabul_satir where id = $1", [satirId]);
    ok("B9 bekleyen satırda sayım yanıtı kayboldu → belirsiz (tür kabul_sayim); yenilemede 'İŞLENMİŞ'; satır kesin 12, TEK ALG",
      b3 && b3.tur === "kabul_sayim" && /İŞLENMİŞ/.test(m9) && st[0].durum === "kesin" && st[0].k === "12" && (await say("stk2_fis", "tur = 'ALG'")) === a1 + 1, `${m9.slice(0, 100)} · ${JSON.stringify(st)}`);
    ok("B10 denetim görünümleri temiz", (await denetim()).length === 0, (await denetim()).join(","));
    ok("B11 sayfa hatası yok", e.hatalar.length === 0, e.hatalar.join(" | "));
  } finally { kip = null; await e.tarayici.close(); await e.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("Y")) await y();
    if (SECIM.includes("R")) await r();
    if (SECIM.includes("A")) await a();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("K")) await kAlis();   // son: diğer bölümlerin sayımlarını değiştirmesin (kabul Mağaza'ya, Siyah-40)
  } catch (x) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", x && x.stack ? x.stack.split("\n").slice(0, 4).join(" | ") : x); }
  finally { if (c) await c.end(); if (!process.env.A2E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
