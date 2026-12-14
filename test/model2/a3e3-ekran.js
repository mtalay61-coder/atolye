#!/usr/bin/env node
// A3-E3 EKRAN SINAMASI (13 Aralık) — "İşi Ver" sekmesi. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// Kullanıcı (13 Aralık): "Usta, proses ve iş miktarı kimlikle seçilsin; dağıtılabilir adet açık gösterilsin. Reçete ihtiyacı, işe ayrılan,
// ustaya verilen ve ustada kalan ayrı görünsün. Fazla malzeme aynı deponun serbest stoğundan, gerekçeyle verilsin; başka işin ayırması
// sessizce kullanılmasın. UST belgesi ve bağlı hareketler görülsün. Yanıt kaybı, yenileme, iki cihaz ve yalnız gerekli yetkiyi taşıyan
// kullanıcıyla sınansın. A3-E4'e, canlıya, main'e ve yayına geçme."
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1. Üretimler YÖNETİM bağlantısıyla başlatılır (recete-yardim: reçete yazılır + doğrulanır).
// Akış (E, B, İ) Yönetici ile DEĞİL, yalnız stok/üretim görüntüleme + uretim.malzeme_ver taşıyan "Verici" ile koşar; anahtarı Yönetici
// ekrandaki yetki düzenleyicisinden verir (Y). Kopya sonda silinir (A3E_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı koşusu yok.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3e3-ekran.js [Y,E,B,I]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const { basCoz } = require("./recete-yardim");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3e3_${process.pid}`;
const SECIM = (process.argv[2] || "Y,E,B,I,P,U").split(",");
const SURUM = "1.744.908";
let gec = 0, kal = 0; const kalanlar = [];
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 400) : ""}`); };
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const V = { S40: "vry-ekr-Siyah-40", T41: "vry-ekr-Taba-41" };
const UE = "ekr-bot";
const PR = { kesim: "prs-e3-kesim", saya: "prs-e3-saya" };
const PER = { bir: "per-e3-1", iki: "per-e3-2", ikiB: "per-e3-3", pasif: "per-e3-p", ted: "per-e3-t", hi: "per-e3-h", mu: "per-e3-m", fy: "per-e3-fy" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const rpc = async (fn, yuk) => d1(`select ${fn}($1::jsonb)`, [JSON.stringify({ istek: `e3k-${process.pid}-${++istekNo}`, ...yuk })]);
const ADIMLAR = [{ sira: 1, proses_id: PR.kesim }, { sira: 2, proses_id: PR.saya }];
const IHT = [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 30 }, { adim_sira: 2, varyant_id: V.T41, girilen_miktar: 4 }];

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.B = await d1("select stk2_depo_ekle('Depo B')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);
  const kul = (id, ad, yetkiler) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`, yetkiler });
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb), '{prosesler}',
    coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [JSON.stringify([
    kul("u-okur3", "Okur", { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
    // Verici: yalnız görüntüleme; malzeme_ver'i Y bölümünde Yönetici ekrandan verir.
    kul("u-verici", "Verici", { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
    // Stokçu: stok DÜZENLEME var, tanımlar düzenleme YOK — A3 13. tur: hurda durumlarını yönetemez.
    kul("u-stokcu3", "Stokcu", { stok: { goruntuleme: true, duzenleme: true }, uretim: { goruntuleme: true } }),
  ]), JSON.stringify([{ id: PR.kesim, ad: "E3 kesim", sira: 1 }, { id: PR.saya, ad: "E3 saya", sira: 2 }])]);
  // Ustalar: iki usta AYNI adla (kimlikle ayrılmalı) — biri Personel, öbürü Tedarikçi-temelli FASON (A3 11. tur: fason iş alır); pasif usta,
  // fason etiketsiz tedarikçi, Her İkisi ve Müşteri listede olmamalı.
  await q(`insert into cariler (id, unvan, tip, ek) values ('${PER.bir}', 'E3 usta Bir', 'Personel', null), ('${PER.iki}', 'E3 usta İki', 'Personel', null),
    ('${PER.ikiB}', 'E3 usta İki', 'Tedarikçi', '{"altTip": "Fasoncu"}'), ('${PER.pasif}', 'E3 usta Pasif', 'Personel', null), ('${PER.ted}', 'E3 tedarikçi', 'Tedarikçi', null),
    ('${PER.hi}', 'E3 her ikisi', 'Her İkisi', null), ('${PER.mu}', 'E3 müşteri', 'Müşteri', null)`);
  await q(`update cariler set pasif = true where id = '${PER.pasif}'`);
  // A3 12. tur: fason rolü KİMLİKLE — etiketli fason (per-e3-3) kontrollü ilk eşlemeyle kayda alınır; per-e3-fy etiketli ama EŞLENMEMİŞ
  // (U bölümünde ekrandan eşlenir).
  await q(`insert into cariler (id, unvan, tip, ek) values ('${PER.fy}', 'E3 fason yeni', 'Tedarikçi', '{"altTip": "Fasoncu"}')`);
  await rpc("stk2_usta_fason_ilk_esleme", { cari_ids: [PER.ikiB] });
  // Stok: Siyah-40 A 100 / B 50; Taba-41 A 3.
  for (const [v, d, m] of [[V.S40, F.A, 100], [V.S40, F.B, 50], [V.T41, F.A, 3]]) await rpc("stk2_fis_yaz", { tur: "GIR", satirlar: [{ varyant_id: v, depo_id: d, girilen_miktar: m }] });
  // Üretimler (10 adet; kesim Siyah-40 3/adet = 30, saya Taba-41 0.4/adet = 4). ur-1: A 20 ayrılmış; ur-2: A 30 ayrılmış (BAŞKA İŞ);
  // ur-3 (yanıt kaybı) A 5; ur-4 (iki cihaz) A 10; ur-5 (yetki) ayırmasız.
  await q(`insert into uretim (id, siparis_no, urun_id, adet, asama) values ${[1, 2, 3, 4, 5].map((i) => `('ur-${i}', 'SNM-E3-${i}', '${UE}', 10, 'Planlandı')`).join(", ")}`);
  for (const [u, m] of [["ur-1", 20], ["ur-2", 30], ["ur-3", 5], ["ur-4", 10], ["ur-5", 0]])
    await rpc("stk2_uretim_baslat", await basCoz(c, { uretim_id: u, adimlar: ADIMLAR, ihtiyaclar: IHT, ...(m ? { ayirma: [{ ihtiyac_sira: 1, depo_id: F.A, girilen_miktar: m }] } : {}) }));
  for (const u of ["ur-1", "ur-2", "ur-3", "ur-4", "ur-5"]) {
    F[u] = { a1: await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 1", [u]), a2: await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 2", [u]),
      i1: await d1("select i.id from stk2_ihtiyac i join stk2_uretim_ihtiyac_v v on v.ihtiyac_id = i.id where v.uretim_id = $1 and v.adim_sira = 1", [u]),
      i2: await d1("select i.id from stk2_ihtiyac i join stk2_uretim_ihtiyac_v v on v.ihtiyac_id = i.id where v.uretim_id = $1 and v.adim_sira = 2", [u]) };
  }
}
const say = async (t, w = "true") => Number(await d1(`select count(*)::int from ${t} where ${w}`));
const yazilanlar = async () => `${await say("stk2_atama")}/${await say("stk2_fis")}/${await say("stk2_usta_hareket")}/${await say("stk2_uretim_islem")}/${await say("stk2_istek")}`;
const depo = async (v, d) => { const r = (await q("select trim_scale(depoda)::text d, trim_scale(ayrilan)::text a, trim_scale(serbest)::text s from stk2_ayirma_oneri_v where varyant_id = $1 and depo_id = $2", [v, d]))[0]; return r ? `${r.d}/${r.a}/${r.s}` : "0/0/0"; };
const tahsisU = async (u) => (await q("select d.ad, trim_scale(sum(t.ayrilan))::text m from stk2_tahsis_v t join stk_depo d on d.id = t.depo_id where t.sahip_id = $1 group by d.ad having sum(t.ayrilan) <> 0 order by d.ad", [u])).map((x) => `${x.ad}:${x.m}`).join(",");
const ustaKalan = async (atama) => (await q("select trim_scale(sum(kalan))::text k from stk2_usta_v where atama_id = $1", [atama]))[0].k;
const denetim = async () => [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
  ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);
const yetkiOku = async (id) => (await q(`select k -> 'yetkiler' -> 'uretim' y from tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k where id = 'tekil' and k ->> 'id' = $1`, [id]))[0];

// ── ekran yardımcıları ──
const bekle = (s, ms) => s.waitForTimeout(ms);
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1200);
}
// A2 / A3 kurulu mu denetimi zaman uyumsuz: sekme listesi tamamlanmadan tıklanmasın (ilk açılışta 1,2 sn yetmeyebilir).
const sekme = async (s, k) => { await s.waitForSelector(`[data-stk2-sekme="${k}"]`, { timeout: 15000 }); await s.locator(`[data-stk2-sekme="${k}"]`).click(); await bekle(s, 1500); };
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 500) : ""; };
const iletiTur = async (s) => { const l = s.locator("[data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:belirsiz")) || "null"); } catch (e) { return "OKUNAMADI"; } });
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde, SURUM }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": SURUM },
    body: typeof govde === "string" ? govde : JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde, SURUM });
const tikla = async (s, sec, ms = 2500) => { await s.locator(sec).first().click(); await bekle(s, ms); };
const uretimAc = async (s, u) => { await s.locator(`[data-stk2-isver-uretim="${u}"] [data-stk2="isver-uretim-sec"]`).click(); await bekle(s, 1500); };
const adimSec = async (s, id) => { await s.locator("[data-stk2-isver-adim]").selectOption(id); await bekle(s, 1500); };
const miktar = async (s, ih, d, m) => { await s.locator(`[data-stk2-isver-miktar="${ih}|${d}"]`).fill(m); await bekle(s, 150); };
const gonderKapali = (s) => s.locator('[data-stk2="isver-gonder"]').isDisabled();
const sorunlar = async (s) => { const l = s.locator("[data-stk2-isver-sorun]"); return (await l.count()) ? kisa(await l.innerText(), 600) : ""; };
const depoHucre = async (s, v, d) => {
  const r = s.locator(`[data-stk2-isver-depo="${v}|${d}"]`);
  return (await r.count()) ? (await r.locator("td").evaluateAll((l) => l.slice(0, 5).map((x) => x.textContent.trim()))).join("|") : "";
};
const ihHucre = async (s, v) => {
  const r = s.locator(`[data-stk2-isver-ihtiyac="${v}"]`);
  const al = async (k) => (await r.locator(`[data-stk2-isver-${k}]`).innerText()).trim();
  return (await r.count()) ? { recete: await al("recete"), ayrilan: await al("ayrilan"), verilen: await al("verilen"), ustada: await al("ustada") } : null;
};
const govdeler = []; const izle = (s) => s.on("request", (r) => { if (/\/rpc\/stk2_/.test(r.url())) govdeler.push({ url: r.url().split("/rpc/")[1], govde: r.postData() }); });
async function tanimlarKullanici(s, kullaniciAdi) {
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
}
const VER_YUK = (u, adet, satirlar, ek = {}) => ({ p: { istek: `dog-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, adim_id: F[u].a1, personel_id: PER.bir, adet, ...(satirlar ? { satirlar } : {}), ...ek } });

// ════════ Y — YETKİ: Okur ve henüz anahtarı olmayan Verici yazamaz; Yönetici anahtarı ekrandan verir ════════
async function y() {
  console.log("\n── Y — yetki: salt okur + anahtarın ekrandan verilmesi");
  let x = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" }); let s = x.sayfa;
  try {
    await modulAc(s);
    await s.waitForSelector('[data-stk2-sekme="isver"]', { timeout: 15000 }).catch(() => null);
    const sekmeler = await s.locator("[data-stk2-sekme]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-sekme")));
    await sekme(s, "isver"); await uretimAc(s, "ur-5"); await adimSec(s, F["ur-5"].a1);
    const not = await s.locator('[data-stk2-isver-yetki="yok"]').count();
    const kapali = await gonderKapali(s);
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_is_ver", VER_YUK("ur-5", 1));
    ok("Y1 Okur: 'İşi Ver' sekmesi görünür (salt okunur); yetki notu; gönder kapalı; doğrudan çağrı sunucuda 42501, hiçbir şey yazılmadı",
      sekmeler.includes("isver") && not === 1 && kapali && r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o, `${sekmeler.join(",")} · ${kisa(r.govde, 100)}`);
    ok("Y1b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { kullanici: "Verici", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s);
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_is_ver", VER_YUK("ur-5", 1));
    ok("Y2 Verici anahtar verilmeden önce: sunucu 42501, yazma yok", r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o, kisa(r.govde, 100));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await tanimlarKullanici(s, "Verici");
    const kutu = s.locator('[data-stk2-yetki="uretim.malzeme_ver"][data-stk2-yetki-kullanici="Verici"]');
    const var_ = await kutu.count();
    if (var_) await kutu.check();
    let y3 = null; for (let i = 0; i < 30; i++) { y3 = await yetkiOku("u-verici"); if (y3 && y3.y && y3.y.malzeme_ver === true) break; await bekle(s, 300); }
    ok("Y3 Yönetici yetki düzenleyicisinde 'İşi Ver (yeni model)' kutusu var; Verici'ye verdi (yetkiler.uretim.malzeme_ver = true; görüntüleme dışında başka üretim / stok yazma anahtarı yok)",
      var_ === 1 && y3 && y3.y && y3.y.malzeme_ver === true && !y3.y.uretim_baslat && !y3.y.teslim_al, JSON.stringify(y3));
    ok("Y3b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ E — AKIŞ (Verici: yalnız görüntüleme + malzeme_ver) ════════
async function e() {
  console.log("\n── E — İşi Ver akışı (yalnız gerekli yetkili kullanıcı)");
  const x = await ekranAc(DB, { kullanici: "Verici", adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s); await sekme(s, "isver");
    await uretimAc(s, "ur-1");
    const dag = await s.locator("[data-stk2-isver-adim-satir]").evaluateAll((l) => l.map((z) => `${z.getAttribute("data-stk2-isver-adim-satir")}:${z.querySelector("[data-stk2-isver-adim-dagitilabilir]").textContent.trim()}`));
    const adimSec_ = await s.locator("[data-stk2-isver-adim] option").evaluateAll((l) => l.map((o) => [o.value, o.textContent.trim()]));
    const ustaSec = await s.locator("[data-stk2-isver-usta] option").evaluateAll((l) => l.map((o) => [o.value, o.textContent.trim()]));
    const ustaDeger = ustaSec.map(([v]) => v).filter(Boolean).sort();
    ok("E1 üretim açıldı: adımlar ve DAĞITILABİLİR adet açık (kesim 10, saya 10); proses seçenekleri adım KİMLİĞİ değerli; usta seçenekleri cari KİMLİĞİ değerli, yalnız etkin Personel + Fason (Tedarikçi-temelli fason «fason» etiketiyle; pasif, etiketsiz tedarikçi, Her İkisi, Müşteri yok); aynı adlı iki usta kimlikle ayrılır",
      dag.join(",") === `${PR.kesim}:10,${PR.saya}:10` && adimSec_.some(([v, t]) => v === F["ur-1"].a1 && /1\. E3 kesim — dağıtılabilir 10/.test(t))
      && JSON.stringify(ustaDeger) === JSON.stringify([PER.bir, PER.iki, PER.ikiB].sort())
      && ustaSec.some(([v, t]) => v === PER.iki && t === `E3 usta İki (kayıt ${PER.iki})`) && ustaSec.some(([v, t]) => v === PER.bir && t === "E3 usta Bir")
      && ustaSec.some(([v, t]) => v === PER.ikiB && t === `E3 usta İki (kayıt ${PER.ikiB}) — fason`),
      `${dag.join(",")} · ${JSON.stringify(ustaSec)}`);
    await adimSec(s, F["ur-1"].a1);
    const h2 = await ihHucre(s, V.S40);
    const dA = await depoHucre(s, V.S40, F.A), dB = await depoHucre(s, V.S40, F.B);
    ok("E2 adım kesim: reçete ihtiyacı 30, işe ayrılan '20 (Depo A: 20)', ustaya verilen 0, ustada kalan 0 AYRI sütunlarda; depo A: bu işe 20 / depoda 100 / başka işlere (ur-2/3/4) 45 / serbest 35; depo B: 0 / 50 / 0 / 50",
      h2 && h2.recete === "30 Çift" && h2.ayrilan === "20 (Depo A: 20)" && h2.verilen === "0" && h2.ustada === "0"
      && dA === "Depo A|20|100|45|35" && dB === "Depo B|0|50|0|50", `${JSON.stringify(h2)} · ${dA} · ${dB}`);
    await s.locator("[data-stk2-isver-usta]").selectOption(PER.bir);
    await s.locator("[data-stk2-isver-adet]").fill("11"); await bekle(s, 200);
    const s3 = await sorunlar(s);
    ok("E3 iş adedi dağıtılabiliri aşarsa (11 > 10) gönder kapalı, neden yazılı", (await gonderKapali(s)) && /dağıtılabilir adedi \(10\) aşıyor/.test(s3), s3);
    await s.locator("[data-stk2-isver-adet]").fill("6");
    await miktar(s, F["ur-1"].i1, F.A, "25");
    const bol = await s.locator(`[data-stk2-isver-depo="${V.S40}|${F.A}"] [data-stk2-isver-bolum]`).getAttribute("data-stk2-isver-bolum");
    const s4 = await sorunlar(s); const k4 = await gonderKapali(s);
    ok("E4 A'dan 25: ekran 'ayrılandan 20 + FAZLA 5 (serbestten)' ayırır; gerekçe alanı çıkar, gerekçesiz gönder kapalı",
      bol === "20+5" && (await s.locator("[data-stk2-isver-gerekce]").count()) === 1 && k4 && /gerekçe yazılmalı/.test(s4), `${bol} · ${s4}`);
    await s.locator("[data-stk2-isver-gerekce]").fill("kesim payı"); await bekle(s, 200);
    govdeler.length = 0; const o5 = await yazilanlar(); const st0 = await depo(V.S40, F.A);
    await tikla(s, '[data-stk2="isver-gonder"]', 3500);
    const g = govdeler.filter((z) => z.url === "stk2_is_ver"); const p = g[0] ? JSON.parse(g[0].govde).p : {};
    F.at1 = await d1("select id from stk2_atama where uretim_id = 'ur-1' and personel_id = $1", [PER.bir]);
    const uh = await q("select satir_turu, trim_scale(miktar)::text m, kaynak_depo_id d, fazla_gerekce g from stk2_usta_hareket where atama_id = $1 order by satir_no", [F.at1]);
    const m5 = await ileti(s);
    ok("E5 TEK RPC stk2_is_ver; yük yalnız kimlikler {istek, adim_id, personel_id, adet '6', satirlar [(ihtiyaç, A, '25')], gerekce} — usta / proses ADI gönderilmez",
      g.length === 1 && JSON.stringify(Object.keys(p).sort()) === JSON.stringify(["adet", "adim_id", "gerekce", "istek", "personel_id", "satirlar"]) && p.adim_id === F["ur-1"].a1 && p.personel_id === PER.bir
      && p.adet === "6" && JSON.stringify(p.satirlar) === JSON.stringify([{ ihtiyac_id: F["ur-1"].i1, depo_id: F.A, girilen_miktar: "25" }]) && p.gerekce === "kesim payı", JSON.stringify(p));
    ok("E6 sunucu: 1 iş, 1 UST fişi, usta defteri 'ust' 20 + 'ust_fazla' 5 (kaynak A, gerekçe yazılı); depo A 100→75, bu işin ayrılmışı 20→0, başka işlerin 45'i AYNEN; ileti usta adı + UST no",
      fark(o5, await yazilanlar()) === "1/1/2/1/1" && JSON.stringify(uh) === JSON.stringify([{ satir_turu: "ust", m: "20", d: F.A, g: null }, { satir_turu: "ust_fazla", m: "5", d: F.A, g: "kesim payı" }])
      && st0 === "100/65/35" && (await depo(V.S40, F.A)) === "75/45/30" && (await tahsisU("ur-1")) === "" && (await tahsisU("ur-2")) === "Depo A:30"
      && /İş verildi: E3 usta Bir · 1\. E3 kesim · 6 adet · işlem .+ · UST fişi UST-/.test(m5), `${fark(o5, await yazilanlar())} · ${JSON.stringify(uh)} · ${await depo(V.S40, F.A)} · ${m5}`);
    const bd = s.locator("[data-stk2-isver-belge-detay]");
    const dh = await bd.locator('[data-stk2-isver-hareket="depo"]').count();
    const dm = await bd.locator("[data-stk2-isver-hareket-miktar]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-isver-hareket-miktar")));
    const ger = await bd.locator('[data-stk2-isver-hareket="ust_fazla"] [data-stk2-isver-hareket-gerekce]').getAttribute("data-stk2-isver-hareket-gerekce").catch(() => null);
    const bdTxt = (await bd.count()) ? await bd.innerText() : "";
    ok("E7 UST belgesi ve bağlı hareketler ekranda: depo çıkışı iki satır (Depo A: ayrılandan −20, fazla −5; toplam 25) + usta defteri 'ayrılandan verildi' 20 ve 'FAZLA (serbestten)' 5 (gerekçe 'kesim payı'), usta adıyla",
      dh === 2 && dm.join() === "-20,-5" && (await bd.locator('[data-stk2-isver-hareket="ust"]').count()) === 1 && ger === "kesim payı"
      && /Depo A/.test(bdTxt) && /E3 usta Bir/.test(bdTxt), `${dh} · ${dm} · ${ger} · ${kisa(bdTxt, 300)}`);
    await adimSec(s, F["ur-1"].a1);
    const h8 = await ihHucre(s, V.S40);
    const dag8 = await s.locator(`[data-stk2-isver-adim-satir="${PR.kesim}"] [data-stk2-isver-adim-dagitilabilir]`).innerText();
    const isSat = s.locator(`[data-stk2-isver-is="${F.at1}"]`);
    ok("E8 ekran sunucuyla: ayrılan 0, ustaya verilen '25 (ayrılandan 20 + fazla 5)', ustada kalan 25; kesim dağıtılabilir 4; işler tablosunda usta ADIYLA, UST belge düğmesiyle",
      h8 && h8.ayrilan === "0" && h8.verilen === "25 (ayrılandan 20 + fazla 5)" && h8.ustada === "25" && dag8 === "4"
      && (await isSat.locator("[data-stk2-isver-is-usta]").innerText()) === "E3 usta Bir" && (await isSat.locator("[data-stk2-isver-belge]").count()) === 1
      && /25/.test(await isSat.locator("[data-stk2-isver-is-ustada]").innerText()), `${JSON.stringify(h8)} · ${dag8}`);

    // E9: başka işin ayrılmışı sessizce kullanılmaz — A: depoda 75, başka işlere ayrılmış 45, serbest 30. 31 isteniyor.
    await s.locator("[data-stk2-isver-usta]").selectOption(PER.iki);
    await s.locator("[data-stk2-isver-adet]").fill("2");
    await miktar(s, F["ur-1"].i1, F.A, "31");
    await s.locator("[data-stk2-isver-gerekce]").fill("deneme");
    const s9 = await sorunlar(s); const d9 = await depoHucre(s, V.S40, F.A);
    const o9 = await yazilanlar();
    const r9 = await cagir(s, "stk2_is_ver", VER_YUK("ur-1", 2, [{ ihtiyac_id: F["ur-1"].i1, depo_id: F.A, girilen_miktar: 31 }], { personel_id: PER.iki, gerekce: "deneme" }));
    ok("E9 fazla 31 > A'nın serbesti 30 (başka işlere ayrılmış 45 görünür): ekran 'serbest yetmiyor — başka işin ayrılmışı kullanılmaz' der, gönder kapalı; doğrudan çağrıda sunucu M2211 (DEV yolu + B'nin serbesti adlı), hiçbir şey yazılmadı, ur-2'nin 30'u aynen",
      (await gonderKapali(s)) && /serbestini \(30\) aşıyor — başka işin ayrılmışı kullanılmaz/.test(s9) && d9 === "Depo A|0|75|45|30"
      && r9.durum >= 400 && /M2211/.test(r9.govde) && /DEV/.test(r9.govde) && /Depo B/.test(r9.govde) && (await yazilanlar()) === o9 && (await tahsisU("ur-2")) === "Depo A:30",
      `${s9} · ${kisa(r9.govde, 260)}`);
    // E10: fazla başka depodan kendiliğinden düşülmez — B'den açıkça girilirse (gerekçeyle) B'nin serbestinden verilir.
    await miktar(s, F["ur-1"].i1, F.A, "");
    await miktar(s, F["ur-1"].i1, F.B, "4");
    await s.locator("[data-stk2-isver-gerekce]").fill("yedek parça payı"); await bekle(s, 200);
    const o10 = await yazilanlar();
    await tikla(s, '[data-stk2="isver-gonder"]', 3500);
    F.at2 = await d1("select id from stk2_atama where uretim_id = 'ur-1' and personel_id = $1", [PER.iki]);
    ok("E10 aynı adlı ikinci usta KİMLİKLE (per-e3-2) seçildi; B'den 4 fazla (gerekçeli): yeni iş + UST; usta defteri ust_fazla kaynak B; ileti adı kimlikle ayırır",
      fark(o10, await yazilanlar()) === "1/1/1/1/1" && (await q("select satir_turu, kaynak_depo_id d, fazla_gerekce g from stk2_usta_hareket where atama_id = $1", [F.at2]))
        .map((z) => `${z.satir_turu}:${z.d === F.B}:${z.g}`).join() === "ust_fazla:true:yedek parça payı" && (await depo(V.S40, F.B)) === "46/0/46"
      && new RegExp(`E3 usta İki \\(kayıt ${PER.iki}\\)`).test(await ileti(s)), `${fark(o10, await yazilanlar())} · ${await ileti(s)}`);
    // E11: gerekçe fazlasız yazılamaz (sunucu M2012); ekran da uyarır.
    await adimSec(s, F["ur-1"].a1);
    await s.locator("[data-stk2-isver-usta]").selectOption(PER.bir); await s.locator("[data-stk2-isver-adet]").fill("1");
    const r11 = await cagir(s, "stk2_is_ver", VER_YUK("ur-3", 1, [{ ihtiyac_id: F["ur-3"].i1, depo_id: F.A, girilen_miktar: 2 }], { gerekce: "gereksiz" }));
    ok("E11 fazla yokken gerekçe: sunucu M2012 (gerekçe yalnız fazla için)", r11.durum >= 400 && /M2012/.test(r11.govde), kisa(r11.govde, 160));
    // E12: açık işe ek malzeme (atama_id kipi) — usta / adet sorulmaz, ikinci iş açılmaz.
    await s.locator(`[data-stk2-isver-is="${F.at1}"] [data-stk2="isver-ek-malzeme"]`).click(); await bekle(s, 1500);
    const ekForm = await s.locator('[data-stk2-isver-form="ek"]').count();
    await miktar(s, F["ur-1"].i1, F.B, "2");
    await s.locator("[data-stk2-isver-gerekce]").fill("ek ihtiyaç"); await bekle(s, 200);
    govdeler.length = 0; const o12 = await yazilanlar();
    await tikla(s, '[data-stk2="isver-gonder"]', 3500);
    const p12 = (govdeler.find((z) => z.url === "stk2_is_ver") || {}).govde; const pp = p12 ? JSON.parse(p12).p : {};
    ok("E12 açık işe ek malzeme: form 'ek', yük atama_id (adım / usta / adet YOK); iş sayısı aynı, yeni UST; usta kalanı 25 → 27",
      ekForm === 1 && pp.atama_id === F.at1 && !("adim_id" in pp) && !("personel_id" in pp) && !("adet" in pp) && fark(o12, await yazilanlar()) === "0/1/1/1/1"
      && (await ustaKalan(F.at1)) === "27" && /Ek malzeme verildi/.test(await ileti(s)), `${JSON.stringify(pp)} · ${fark(o12, await yazilanlar())} · ${await ileti(s)}`);
    // E13: yenileme — belgeler sunucudan geri gelir; mali alan / ücret yok.
    await yenile(s); await modulAc(s); await sekme(s, "isver"); await uretimAc(s, "ur-1");
    const belgeler = await s.locator("[data-stk2-isver-belge]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-isver-belge")));
    await s.locator(`[data-stk2-isver-is="${F.at1}"] [data-stk2-isver-belge]`).first().click(); await bekle(s, 1500);
    const det = await s.locator("[data-stk2-isver-belge-detay]").count();
    const tum = await s.locator("[data-stk2-isver]").innerText();
    ok("E13 yenileme sonrası: üç UST belgesi işlerin yanında (iş 1: 2, iş 2: 1), tıklayınca hareketler açılır; ekranda ücret / tutar / maliyet / fiyat yok",
      belgeler.length === 3 && belgeler.every((b) => /^UST-/.test(b)) && det === 1 && !/ücret|tutar|maliyet|fiyat/i.test(tum), `${belgeler.join(",")}`);
    ok("E14 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}
const fark = (a, b) => b.split("/").map((n, i) => Number(n) - Number(a.split("/")[i])).join("/");   // iş/fiş/usta hareketi/işlem/istek artışı

// ════════ B — YANIT KAYBI (Verici): aynı istek doğrulanır / yeniden gönderilir; ikinci iş yok ════════
async function b() {
  console.log("\n── B — yanıt kaybı ve yenileme (Verici)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_is_ver/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { kullanici: "Verici", mudahale, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "isver"); await uretimAc(s, "ur-3"); await adimSec(s, F["ur-3"].a1);
    await s.locator("[data-stk2-isver-usta]").selectOption(PER.bir); await s.locator("[data-stk2-isver-adet]").fill("3");
    await miktar(s, F["ur-3"].i1, F.A, "5");
    kip = "kayip"; giden.length = 0; const o1 = await yazilanlar();
    await tikla(s, '[data-stk2="isver-gonder"]', 4500);
    const b1 = await belirsizKayit(s);
    ok("B1 yanıt kaybı (sunucu işledi, yanıt gelmedi): 'sonuç belirsiz', kayıt tür is_ver + istek + gövde saklı; sunucuda TEK iş + TEK UST; gönder kapalı",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.tur === "is_ver" && fark(o1, await yazilanlar()) === "1/1/1/1/1" && new Set(giden).size === 1 && (await gonderKapali(s)),
      `${await ileti(s)} · ${fark(o1, await yazilanlar())}`);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m2 = await ileti(s);
    ok("B2 yenileme sonrası kendiliğinden doğrulandı: 'İşi Ver sunucuda İŞLENMİŞ' + UST fişi no; belirsiz temiz; iş bir kez",
      /İşi Ver sunucuda İŞLENMİŞ/.test(m2) && /UST fişi UST-/.test(m2) && !(await belirsizKayit(s)) && (await say("stk2_atama", "uretim_id = 'ur-3'")) === 1, m2);
    await sekme(s, "isver"); await uretimAc(s, "ur-3"); await adimSec(s, F["ur-3"].a1);
    ok("B3 ekran işi gösterir: dağıtılabilir 7, ustada kalan 5", (await s.locator(`[data-stk2-isver-adim-satir="${PR.kesim}"] [data-stk2-isver-adim-dagitilabilir]`).innerText()) === "7"
      && (await ihHucre(s, V.S40)).ustada === "5");
    await s.locator("[data-stk2-isver-usta]").selectOption(PER.ikiB); await s.locator("[data-stk2-isver-adet]").fill("2");
    kip = "kes"; giden.length = 0; const o4 = await yazilanlar();
    await tikla(s, '[data-stk2="isver-gonder"]', 4500);
    const b4 = await belirsizKayit(s);
    ok("B4 istek ulaşmadı: 'sonuç belirsiz', sunucuda bu istekle kayıt yok", (await iletiTur(s)) === "belirsiz" && b4 && (await say("stk2_istek", `istek = '${b4.istek}'`)) === 0
      && (await yazilanlar()) === o4);
    kip = null; giden.length = 0;
    await tikla(s, '[data-stk2="dogrula"]', 1800);
    const m5a = await ileti(s);
    await tikla(s, '[data-stk2="yeniden-gonder"]', 3000);
    ok("B5 'Durumu doğrula' göremez; 'Aynı işlemi yeniden gönder' aynı kimlik + gövdeyle TEK iş (FASON usta per-e3-3, dar yetkili Verici; malzemesiz → fiş yok), belirsiz temizlendi",
      /görünmüyor/.test(m5a) && giden.length >= 1 && giden.every((z) => z === b4.govde) && !(await belirsizKayit(s)) && fark(o4, await yazilanlar()) === "1/0/0/1/1"
      && (await say("stk2_atama", `uretim_id = 'ur-3' and personel_id = '${PER.ikiB}'`)) === 1 && /İşi Ver kesinleşti/.test(await ileti(s)), `${m5a} → ${await ileti(s)}`);
    await bekle(s, 800);
    const roller = (await q("select personel_id p, usta_rol r from stk2_atama where uretim_id = 'ur-3' order by olusturma")).map((z) => `${z.p}:${z.r}`);
    const fasonSat = await s.locator("[data-stk2-isver-is-fason]").count();
    ok("B5b dar yetkili Verici aynı üretimde personel (per-e3-1) ve fason (per-e3-3) ustaya iş verdi: rol işe yazıldı (personel / fason); işler tablosunda fason işi «fason» etiketli (1 satır)",
      JSON.stringify(roller) === JSON.stringify([`${PER.bir}:personel`, `${PER.ikiB}:fason`]) && fasonSat === 1, `${roller.join(",")} · etiket ${fasonSat}`);
    const n = await yazilanlar(); const tekrar = await cagir(s, "stk2_is_ver", b4.govde);
    ok("B6 aynı gövde yeniden gelirse saklı sonuç döner (200); hiçbir sayı değişmez", tekrar.durum === 200 && (await yazilanlar()) === n, kisa(tekrar.govde, 120));
    ok("B7 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ İ — İKİ CİHAZ: bayat ön bilgiyle gelen ikinci işlem sunucuda reddedilir, hiçbir şey yazılmaz, ekran yenilenir ════════
async function i() {
  console.log("\n── İ — iki cihaz (Verici + Yönetici)");
  const x1 = await ekranAc(DB, { kullanici: "Verici", adres: O.TEST_KOK + "test.html" }); const s1 = x1.sayfa;
  const x2 = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s2 = x2.sayfa;
  try {
    for (const s of [s1, s2]) { await modulAc(s); await sekme(s, "isver"); await uretimAc(s, "ur-4"); await adimSec(s, F["ur-4"].a1); }
    // Kapasite: iki cihaz da 'dağıtılabilir 10' görüyor. Cihaz 1 10'un tamamını verir; cihaz 2 bayat bilgiyle 3 ister.
    await s1.locator("[data-stk2-isver-usta]").selectOption(PER.bir); await s1.locator("[data-stk2-isver-adet]").fill("10");
    await miktar(s1, F["ur-4"].i1, F.A, "10");
    await s2.locator("[data-stk2-isver-usta]").selectOption(PER.iki); await s2.locator("[data-stk2-isver-adet]").fill("3");
    await miktar(s2, F["ur-4"].i1, F.A, "5");
    const k2 = await gonderKapali(s2);
    await tikla(s1, '[data-stk2="isver-gonder"]', 3500);
    const o = await yazilanlar();
    await tikla(s2, '[data-stk2="isver-gonder"]', 3500);
    const m2 = await ileti(s2);
    const dag2 = await s2.locator(`[data-stk2-isver-adim-satir="${PR.kesim}"] [data-stk2-isver-adim-dagitilabilir]`).innerText();
    ok("İ1 iki cihaz aynı anda 'dağıtılabilir 10' gördü; cihaz 1 10 adedi verdi (A 10 ayrılandan). Cihaz 2'nin bayat isteği (3 adet) sunucuda M2217 ret — hiçbir şey yazılmadı, belirsiz değil; cihaz 2 ekranı yenilendi (dağıtılabilir 0)",
      !k2 && /İş verildi/.test(await ileti(s1)) && (await iletiTur(s2)) === "ret" && /M2217/.test(m2) && (await yazilanlar()) === o && !(await belirsizKayit(s2)) && dag2 === "0",
      `${m2} · dağıtılabilir ${dag2}`);
    // Serbest yarışı: saya adımı (Taba-41; A'da 3, ayırma yok → serbest 3). İki cihaz da 'serbest 3' görür.
    for (const s of [s1, s2]) await adimSec(s, F["ur-4"].a2);
    await s1.locator("[data-stk2-isver-usta]").selectOption(PER.bir); await s1.locator("[data-stk2-isver-adet]").fill("1");
    await miktar(s1, F["ur-4"].i2, F.A, "3"); await s1.locator("[data-stk2-isver-gerekce]").fill("tüm parti");
    await s2.locator("[data-stk2-isver-usta]").selectOption(PER.iki); await s2.locator("[data-stk2-isver-adet]").fill("1");
    await miktar(s2, F["ur-4"].i2, F.A, "2"); await s2.locator("[data-stk2-isver-gerekce]").fill("parça");
    const ser2 = await s2.locator(`[data-stk2-isver-depo="${V.T41}|${F.A}"] [data-stk2-isver-serbest]`).innerText();
    await tikla(s1, '[data-stk2="isver-gonder"]', 3500);
    const o3 = await yazilanlar();
    await tikla(s2, '[data-stk2="isver-gonder"]', 3500);
    const m3 = await ileti(s2);
    ok("İ2 serbest yarışı: iki cihaz 'serbest 3' gördü; cihaz 1 3'ü fazla olarak verdi; cihaz 2'nin bayat 2'si sunucuda M2211 ret (serbest yetmiyor), yazma yok; Taba A depoda 0",
      ser2 === "3" && /İş verildi/.test(await ileti(s1)) && (await iletiTur(s2)) === "ret" && /M2211/.test(m3) && (await yazilanlar()) === o3 && (await depo(V.T41, F.A)) === "0/0/0", m3);
    ok("İ3 denetim temiz; iki sayfada da hata yok", (await denetim()).length === 0 && x1.hatalar.length === 0 && x2.hatalar.length === 0,
      `${(await denetim()).join(",")} ${x1.hatalar.join(" | ")} ${x2.hatalar.join(" | ")}`);
  } finally { await x1.tarayici.close(); await x1.k.kapat(); await x2.tarayici.close(); await x2.k.kapat(); }
}

// ════════ P — KALANI İPTAL ET (A3 12. tur): ekranın gördüğü kalan sunucuda doğrulanır, gerekçe zorunlu, malzeme ustada kalır ════════
async function p() {
  console.log("\n── P — iş verme iptali (kalan) ekranı");
  // ur-5 (ayırmasız): kesimde 4 adetlik iş, A'nın serbestinden 12 malzeme (fazla, gerekçeli) — ekran dışı hazırlık.
  const v = await rpc("stk2_is_ver", { adim_id: F["ur-5"].a1, personel_id: PER.bir, adet: 4, satirlar: [{ ihtiyac_id: F["ur-5"].i1, depo_id: F.A, girilen_miktar: 12 }], gerekce: "ekran sınaması" });
  const at = await d1("select atama_id from stk2_uretim_islem where id = $1", [v.islem_id]);
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  const xo = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" });
  try {
    await modulAc(xo.sayfa); await sekme(xo.sayfa, "isver"); await uretimAc(xo.sayfa, "ur-5");
    const okurDugme = await xo.sayfa.locator(`[data-stk2-isver-is="${at}"] [data-stk2="isver-iptal-ac"]`).count();
    await modulAc(s); await sekme(s, "isver"); await uretimAc(s, "ur-5");
    await tikla(s, `[data-stk2-isver-is="${at}"] [data-stk2="isver-iptal-ac"]`, 800);
    const kalan0 = await s.locator(`[data-stk2-isver-iptal="${at}"] [data-stk2-isver-iptal-kalan]`).getAttribute("data-stk2-isver-iptal-kalan");
    const not = await s.locator("[data-stk2-isver-iptal-malzeme]").innerText();
    const kapali0 = await s.locator('[data-stk2="isver-iptal-gonder"]').isDisabled();
    const sorun0 = await s.locator("[data-stk2-isver-iptal-sorun]").innerText();
    const acMetin = await s.locator(`[data-stk2-isver-is="${at}"] [data-stk2="isver-iptal-ac"]`).innerText();
    const formMetin = await s.locator(`[data-stk2-isver-iptal="${at}"]`).innerText();
    const gonderMetin = await s.locator('[data-stk2="isver-iptal-gonder"]').innerText();
    ok("P1 açık işte «Kalanın tamamını iptal et»: düğme, başlık ve gönder metni AÇIK KALANIN TAMAMINI söyler (kısmi iptal yok); form ekranın gördüğü kalanı (4) gösterir, «malzeme ustada kalır» notu var; gerekçe yazılmadan gönder kapalı (neden yazılı); okur kullanıcıda düğme YOK",
      kalan0 === "4" && /ustada KALIR/.test(not) && kapali0 && /gerekçesi yazılmalı/.test(sorun0) && okurDugme === 0
      && /tamamını/.test(acMetin) && /TAMAMINI/.test(formMetin) && /kısmi iptal yok/.test(formMetin) && /tamamını \(4 adet\)/.test(gonderMetin),
      `kalan ${kalan0} · ${sorun0} · okur ${okurDugme} · ${acMetin} · ${gonderMetin}`);
    // Bayat: form açıkken başka cihazda 1 teslim (tüketimle) — ekran hâlâ 4 görüyor.
    const tk = await d1("select public.stk2_teslim_tuketim($1, 1, null) j", [at]);
    await rpc("stk2_teslim_al", { atama_id: at, adet: 1, satirlar: tk.satirlar.filter((y) => Number(y.beklenen) > 0).map((y) => ({ ihtiyac_id: y.ihtiyac_id, tur: "tuketim", girilen_miktar: Number(y.beklenen) })) });
    const uk0 = await ustaKalan(at);
    await s.locator("[data-stk2-isver-iptal-gerekce]").fill("müşteri adedi düşürdü");
    const o = await yazilanlar(); govdeler.length = 0;
    await tikla(s, '[data-stk2="isver-iptal-gonder"]', 3000);
    const m1 = await ileti(s), g1 = govdeler.find((g) => g.url === "stk2_is_iptal");
    const ip1 = await d1("select trim_scale(iptal_adet)::text from stk2_atama where id = $1", [at]);
    ok("P2 bayat: ekran 4 gördü, arada 1 teslim alındı → sunucu M2266 (ekranın gördüğü 4, güncel 3), hiçbir şey yazılmadı, belirsiz değil; form kapandı",
      (await iletiTur(s)) === "ret" && /M2266/.test(m1) && ip1 === "0" && (await yazilanlar()) === o && !(await belirsizKayit(s)) && !(await s.locator("[data-stk2-isver-iptal]").count())
      && g1 && JSON.parse(g1.govde).p.kalan_adet === 4, kisa(m1, 220));
    await tikla(s, `[data-stk2-isver-is="${at}"] [data-stk2="isver-iptal-ac"]`, 800);
    const kalan1 = await s.locator("[data-stk2-isver-iptal-kalan]").getAttribute("data-stk2-isver-iptal-kalan");
    await s.locator("[data-stk2-isver-iptal-gerekce]").fill("müşteri adedi düşürdü");
    govdeler.length = 0;
    await tikla(s, '[data-stk2="isver-iptal-gonder"]', 3000);
    const m2 = await ileti(s), g2 = govdeler.find((g) => g.url === "stk2_is_iptal");
    const yk = g2 ? JSON.parse(g2.govde).p : {};
    const isl = (await q("select gerekce, fis_id from stk2_uretim_islem where atama_id = $1 and tur = 'is_iptal' and not iptal", [at]))[0] || {};
    const ip2 = await d1("select trim_scale(iptal_adet)::text from stk2_atama where id = $1", [at]);
    ok("P3 güncel kalanla (3) yeniden: TEK RPC stk2_is_iptal {istek, atama_id, kalan_adet 3 (sayı), gerekce}; sunucu iptal 3, işlem gerekçeyi taşır, fiş YOK; ustadaki malzeme değişmedi; ileti «ustada kaldı»",
      kalan1 === "3" && (await iletiTur(s)) === "ok" && /kalanı iptal edildi/.test(m2) && /ustada kaldı/.test(m2) && esit(Object.keys(yk).sort(), ["atama_id", "gerekce", "istek", "kalan_adet"])
      && yk.kalan_adet === 3 && ip2 === "3" && isl.gerekce === "müşteri adedi düşürdü" && !isl.fis_id && (await ustaKalan(at)) === uk0 && Number(uk0) > 0,
      `${kisa(m2, 200)} · yük ${JSON.stringify(yk)} · usta ${uk0}→${await ustaKalan(at)}`);
    ok("P4 kalan kalmayınca düğme yok; denetim temiz; sayfa hatası yok", !(await s.locator(`[data-stk2-isver-is="${at}"] [data-stk2="isver-iptal-ac"]`).count())
      && (await denetim()).length === 0 && x.hatalar.length === 0 && xo.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")} ${xo.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); await xo.tarayici.close(); await xo.k.kapat(); }
}

// ════════ U — ÜRETİM TANIMLARI (A3 12. tur): hurda durumları + fason ustalar (kimlikle), yetkiye göre ════════
async function u() {
  console.log("\n── U — üretim tanımları: hurda durumları ve fason ustalar");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  const xo = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" });
  try {
    await modulAc(xo.sayfa); await sekme(xo.sayfa, "utanim");
    const okur = { durumYetki: await xo.sayfa.locator('[data-stk2-hurda-durum-yetki="yok"]').count(), fasonYetki: await xo.sayfa.locator('[data-stk2-fason-yetki="yok"]').count(),
      yeni: await xo.sayfa.locator('[data-stk2="hurda-durum-yeni"]').count(), esle: await xo.sayfa.locator('[data-stk2="fason-esle"], [data-stk2="fason-elle-ekle"]').count() };
    ok("U1 okur: «Üretim tanımları» sekmesi görünür; iki bölümde de yetki notu, yazma düğmesi yok", okur.durumYetki === 1 && okur.fasonYetki === 1 && okur.yeni === 0 && okur.esle === 0, JSON.stringify(okur));
    await modulAc(s); await sekme(s, "utanim");
    const bos = await s.locator("[data-stk2-hurda-durum-bos]").count();
    await tikla(s, '[data-stk2="hurda-durum-yeni"]', 500);
    await s.locator("[data-stk2-hurda-durum-ad]").fill("Depoda bekliyor");
    const k0 = await s.locator('[data-stk2="hurda-durum-kaydet"]').isDisabled();
    const sr0 = await s.locator("[data-stk2-hurda-durum-sorun]").innerText();
    await s.locator("[data-stk2-hurda-durum-konum]").selectOption("evet");
    govdeler.length = 0;
    await tikla(s, '[data-stk2="hurda-durum-kaydet"]', 2500);
    const hd = (await q("select id, konum_gerekli k, aktif a from stk2_hurda_durum where ad = 'Depoda bekliyor'"))[0] || {};
    const gh = govdeler.find((g) => g.url === "stk2_hurda_durum_kaydet");
    ok("U2 etkin durum yokken uyarı (Teslim Al hurdası M2227 verir); «konum gerekir mi» seçilmeden kaydet kapalı; seçilince TEK RPC stk2_hurda_durum_kaydet {ad, konum_gerekli true}; sunucuda etkin durum, uyarı kalktı",
      bos === 1 && k0 && /konum gerekir mi/.test(sr0) && gh && JSON.parse(gh.govde).p.konum_gerekli === true && hd.k === true && hd.a === true && (await iletiTur(s)) === "ok"
      && !(await s.locator("[data-stk2-hurda-durum-bos]").count()), `${sr0} · ${JSON.stringify(hd)} · ${await ileti(s)}`);
    await tikla(s, `[data-stk2-hurda-durum="${hd.id}"] [data-stk2="hurda-durum-aktif"]`, 2500);
    const a1 = await d1("select aktif from stk2_hurda_durum where id = $1", [hd.id]);
    await tikla(s, `[data-stk2-hurda-durum="${hd.id}"] [data-stk2="hurda-durum-gecmis"]`, 1200);
    const gc = await s.locator(`[data-stk2-hurda-durum-gecmisi="${hd.id}"]`).innerText();
    await tikla(s, `[data-stk2-hurda-durum="${hd.id}"] [data-stk2="hurda-durum-aktif"]`, 2500);
    ok("U3 pasif yap (silme yok) → aktif false; geçmiş ekranda (oluşturma + aktif true → false); yeniden etkinleştirilir; geçmişte kişi / oturum kimliği yok",
      a1 === false && /olusturma/.test(gc) && /aktif: true → false/.test(gc) && (await d1("select aktif from stk2_hurda_durum where id = $1", [hd.id])) === true && !/[0-9a-f]{8}-[0-9a-f]{4}-/.test(gc), kisa(gc, 200));
    // Fason: eşlenmemiş etiketli cari bekleyenlerde; İşi Ver ona iş vermez (sunucu M2206, eşleme yolunu söyler).
    const bekl = await s.locator(`[data-stk2-fason-aday="${PER.fy}"]`).count();
    const r0 = await cagir(s, "stk2_is_ver", VER_YUK("ur-5", 1, null, { personel_id: PER.fy }));
    await s.locator(`[data-stk2-fason-sec="${PER.fy}"]`).check(); await bekle(s, 200);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="fason-esle"]', 2500);
    const ge = govdeler.find((g) => g.url === "stk2_usta_fason_ilk_esleme");
    const f1 = (await q("select aktif, kaynak from stk2_usta_fason where cari_id = $1", [PER.fy]))[0] || {};
    ok("U4 eşlenmemiş «Fasoncu» cari bekleyenlerde; o hâliyle İşi Ver M2206 («Üretim tanımları › Fason ustalar» yolu); ekrandan seçilip eşlenir: TEK RPC {cari_ids:[kimlik]}, kayıt aktif / ilk_esleme, kayıtlı listede",
      bekl === 1 && r0.durum >= 400 && /M2206/.test(r0.govde) && /Fason ustalar/.test(r0.govde) && ge && esit(JSON.parse(ge.govde).p.cari_ids, [PER.fy]) && f1.aktif === true && f1.kaynak === "ilk_esleme"
      && (await s.locator(`[data-stk2-fason-kayit="${PER.fy}"]`).count()) === 1, `${kisa(r0.govde, 160)} · ${JSON.stringify(f1)}`);
    // Bayat: ekran «fason» görüyor; başka cihaz fason kaydını kaldırdı. Ekrandan kaldırma sunucuda M2267 → yazma yok, liste yenilenir.
    await rpc("stk2_usta_fason_kaydet", { cari_id: PER.fy, fason: false, onceki: true });
    const gs0 = await say("stk2_usta_fason_gecmis", `cari_id = '${PER.fy}'`);
    await tikla(s, `[data-stk2-fason-kayit="${PER.fy}"] [data-stk2="fason-kaldir"]`, 2500);
    const m5 = await ileti(s);
    ok("U5 bayat ekran (gördüğü fason, güncel kaldırılmış): «Fason kaydını kaldır» sunucuda M2267 — geçmişe yazılmadı; liste yenilendi (kayıtlılarda yok)",
      (await iletiTur(s)) === "ret" && /M2267/.test(m5) && (await say("stk2_usta_fason_gecmis", `cari_id = '${PER.fy}'`)) === gs0 && !(await s.locator(`[data-stk2-fason-kayit="${PER.fy}"]`).count()), kisa(m5, 200));
    await s.locator("[data-stk2-fason-elle-cari]").selectOption(PER.fy); await bekle(s, 200);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="fason-elle-ekle"]', 2500);
    const gk = govdeler.find((g) => g.url === "stk2_usta_fason_kaydet");
    const f2 = (await q("select aktif, kaynak from stk2_usta_fason where cari_id = $1", [PER.fy]))[0] || {};
    // Kart etiketinin ADI değişir: kimlikli fason kaydı iş almaya devam eder.
    await q(`update cariler set ek = jsonb_set(ek, '{altTip}', '"Dış atölye"') where id = $1`, [PER.fy]);
    const r6 = await cagir(s, "stk2_is_ver", VER_YUK("ur-5", 1, null, { personel_id: PER.fy }));
    ok("U6 elle yeniden ekleme: yük {cari_id, fason true, onceki false} (ekranın gördüğü); kayıt aktif / elle; kart etiketinin adı «Dış atölye» olunca da İşi Ver kabul (rol kimlikle)",
      gk && JSON.parse(gk.govde).p.onceki === false && JSON.parse(gk.govde).p.fason === true && f2.aktif === true && f2.kaynak === "elle" && r6.durum === 200, `${JSON.stringify(f2)} · ${kisa(r6.govde, 120)}`);
    // A3 13. tur: Müşteri temel tipli cari açıkça fason yapılabilir; cari kartı (tip / etiket) DEĞİŞMEZ, müşteri rolü korunur.
    const muListede = await s.locator(`[data-stk2-fason-elle-cari] option[value="${PER.mu}"]`).count();
    const muAday0 = await say("stk2_usta_aday_v", `id = '${PER.mu}'`);
    const kart0 = (await q("select tip, ek from cariler where id = $1", [PER.mu]))[0];
    await s.locator("[data-stk2-fason-elle-cari]").selectOption(PER.mu); await bekle(s, 200);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="fason-elle-ekle"]', 2500);
    const fm = (await q("select aktif, kaynak from stk2_usta_fason where cari_id = $1", [PER.mu]))[0] || {};
    const kart = (await q("select tip, ek from cariler where id = $1", [PER.mu]))[0];
    const muRol = await d1("select rol from stk2_usta_aday_v where id = $1", [PER.mu]);
    const r8 = await cagir(s, "stk2_is_ver", VER_YUK("ur-5", 1, null, { personel_id: PER.mu }));
    const r8rol = await d1("select usta_rol from stk2_atama where personel_id = $1 order by olusturma desc limit 1", [PER.mu]);
    ok("U8 Müşteri temel tipli cari elle ekleme listesinde; ekrandan açıkça fason yapılır (önce iş alamıyordu) — kayıt aktif / elle; cari kartı aynen (tip «Müşteri», etiket yok: müşteri rolü korunur); İşi Ver kabul, işe rol «fason» yazılır",
      muListede === 1 && muAday0 === 0 && fm.aktif === true && fm.kaynak === "elle" && kart.tip === "Müşteri" && JSON.stringify(kart) === JSON.stringify(kart0) && !((kart.ek || {}).altTip) && muRol === "fason" && r8.durum === 200 && r8rol === "fason",
      `${muListede}/${muAday0} · ${JSON.stringify(fm)} · ${JSON.stringify(kart)} · ${muRol} · ${r8.durum} ${r8rol} ${kisa(r8.govde, 100)}`);
    ok("U7 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0 && xo.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")} ${xo.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); await xo.tarayici.close(); await xo.k.kapat(); }
  // A3 13. tur: stok düzenleme yetkisi hurda durumu yönetmeye YETMEZ (yalnız Tanımlar düzenleme).
  const xs = await ekranAc(DB, { kullanici: "Stokcu", adres: O.TEST_KOK + "test.html" });
  try {
    await modulAc(xs.sayfa); await sekme(xs.sayfa, "utanim");
    const not = await xs.sayfa.locator('[data-stk2-hurda-durum-yetki="yok"]').count();
    const dug = await xs.sayfa.locator('[data-stk2="hurda-durum-yeni"], [data-stk2="hurda-durum-duzenle"], [data-stk2="hurda-durum-aktif"]').count();
    const n0 = await say("stk2_hurda_durum");
    const r9 = await cagir(xs.sayfa, "stk2_hurda_durum_kaydet", { p: { istek: `e3k-stokcu-${process.pid}`, ad: "Stokçu durumu", konum_gerekli: false } });
    ok("U9 stok DÜZENLEME yetkili ama Tanımlar düzenlemesi olmayan kullanıcı: hurda durumlarında yetki notu, yazma düğmesi yok; doğrudan çağrı sunucuda 42501, hiçbir şey yazılmadı",
      not === 1 && dug === 0 && r9.durum >= 400 && /42501/.test(r9.govde) && (await say("stk2_hurda_durum")) === n0 && xs.hatalar.length === 0, `${not}/${dug} · ${r9.durum} ${kisa(r9.govde, 140)}`);
  } finally { await xs.tarayici.close(); await xs.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("Y")) await y();
    if (SECIM.includes("E")) await e();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("I")) await i();
    if (SECIM.includes("P")) await p();
    if (SECIM.includes("U")) await u();
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
