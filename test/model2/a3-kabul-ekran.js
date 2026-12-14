#!/usr/bin/env node
// A3 UÇTAN UCA KABUL KOŞUSU (15. tur) — TEK üretim, TEK tarayıcı oturumu zinciri, her adım EKRANDAN (Yönetici). GERÇEK yerel PostgreSQL + Chromium.
// Kullanıcı (15. tur): "Sonra tek bir uçtan uca kabul koşusu yap: reçete doğrulama → başlat/ayır → ustaya ver → kısmi teslim → iade/aktarım →
// son teslim ve mamul girişi → malzeme hesabını kapat → bağımlılık sırasıyla geri alma."
// Fikstür YÖNETİM bağlantısıyla yalnız ana veriyi kurar (depo, birim, neden, stok girişi, üretim emri, reçete). Reçetenin 2. satırının proses
// KİMLİĞİ bilerek boş bırakılır: doğrulama ekranda seçilerek yapılır (öneri kendiliğinden seçilmez). Bundan sonra hiçbir yazma doğrudan yapılmaz.
// Sayılar (emir 10 adet, beden 40): kesim Siyah-40 3/adet = 30, saya Taba-41 0,4/adet = 4.
//   K1 doğrulama → K2 başlat + ayır (A: 30 / 4) → K3 İşi Ver: kesim Bir 6 adet 20, kesim İki 4 adet 10, saya Bir 10 adet 4 →
//   K4 kısmi teslim: kesim Bir 6 (öneri 18 = fiilî) → Bir'de 2 kalır → K5 iade Bir 1 (serbest, geldi) + aktar Bir 1 → İki (İki 11) →
//   K6 son teslim: kesim İki 4 (öneri 12, fiilî 11 gerekçeli — aktarılan dahil eldeki), saya 10 + MAM 10 (Siyah-40, Depo A) →
//   K7 üretim düzeyinde malzeme hesabını kapat → K8 geri alma: en üstteki satırdan başlayarak bağımlılık sırasıyla HEPSİ (kapat → … → başlatma);
//   sonda stok, ayırma, usta bakiyesi ve işlemler başlangıca döner, denetimler temiz.
// Kopya sonda silinir (A3E_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı koşusu yok.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3-kabul-ekran.js
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const { receteYap, receteYaz } = require("./recete-yardim");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3kb_${process.pid}`;
const SURUM = (require("fs").readFileSync(path.join(__dirname, "../../src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 600) : ""}`); };
const V = { S40: "vry-ekr-Siyah-40", T41: "vry-ekr-Taba-41" };
const B40 = "b-40";
const UE = "ekr-bot";
const U = "ur-k";
const PR = { kesim: "prs-kb-kesim", saya: "prs-kb-saya" };
const PER = { bir: "per-kb-1", iki: "per-kb-2" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const rpc = async (fn, yuk) => d1(`select ${fn}($1::jsonb)`, [JSON.stringify({ istek: `kbk-${process.pid}-${++istekNo}`, ...yuk })]);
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
  F.ff = await d1("select stk2_neden_ekle('Kesim firesi', '{FIRE}')");
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);
  await q(`update tanimlar set veri = jsonb_set(veri, '{prosesler}', coalesce(veri -> 'prosesler', '[]'::jsonb) || $1::jsonb) where id = 'tekil'`,
    [JSON.stringify([{ id: PR.kesim, ad: "KB kesim", sira: 1 }, { id: PR.saya, ad: "KB saya", sira: 2 }])]);
  await q(`insert into cariler (id, unvan, tip, ek) values ('${PER.bir}', 'KB usta Bir', 'Personel', null), ('${PER.iki}', 'KB usta İki', 'Personel', null)`);
  for (const [v, m] of [[V.S40, 100], [V.T41, 50]]) await rpc("stk2_fis_yaz", { tur: "GIR", satirlar: [{ varyant_id: v, depo_id: F.A, girilen_miktar: m }] });
  await q(`insert into uretim (id, siparis_no, urun_id, adet, renk, ek, beden_miktarlari, asama) values ('${U}', 'SNM-KB-1', '${UE}', 10, 'Siyah',
    '{"renkId": "r-siyah", "olcuIdleri": {"40": "${B40}"}}'::jsonb, '[{"beden": "40", "miktar": 10}]'::jsonb, 'Planlandı')`);
  const yap = await receteYap(c, { urun: UE, adet: 10, adimlar: ADIMLAR, ihtiyaclar: IHT });
  // 2. satırın proses KİMLİĞİ boş: doğrulama ekranında seçilecek.
  yap.recete = yap.recete.map((r, i) => { const z = { ...r, mamulRenk: "Siyah", mamulRenkId: "r-siyah" }; if (i === 1) delete z.prosesId; return z; });
  F.rs2 = yap.recete[1].id;
  await receteYaz(c, UE, yap);
}
const say = async (t, w = "true") => Number(await d1(`select count(*)::int from ${t} where ${w}`));
const yazilanlar = async () => `${await say("stk2_fis")}/${await say("stk2_usta_hareket")}/${await say("stk2_uretim_islem")}/${await say("stk2_istek")}/${await say("stk2_uretim_islem", "iptal")}`;
const ustaKalan = async (a, ih) => (await q("select coalesce(trim_scale(sum(kalan))::text, '0') k from stk2_usta_v where atama_id = $1 and ihtiyac_id = $2", [a, ih]))[0].k;
const ayrilan = async (ih) => (await q("select coalesce(trim_scale(sum(miktar))::text, '0') a from stk2_tahsis_bakiye where ihtiyac_id = $1", [ih]))[0].a;
const depoda = async (v, d) => (await q("select coalesce(trim_scale(sum(miktar))::text, '0') m from stk_bakiye where varyant_id = $1 and depo_id = $2", [v, d]))[0].m;
const denetim = async () => [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
  ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);
const islemFisleri = async (islem) => (await q("select f.tur, f.iptal from stk2_uretim_islem_fis x join stk2_fis f on f.id = x.fis_id where x.islem_id = $1 order by x.sira", [islem])).map((r) => `${r.tur}${r.iptal ? "(iptal)" : ""}`);
const islemIptal = async (id) => d1("select iptal from stk2_uretim_islem where id = $1", [id]);
const sonIslem = (tur, atama) => d1(`select id from stk2_uretim_islem where uretim_id = $1 and tur = $2 and not iptal ${atama ? "and atama_id = $3" : ""} order by olusturma desc limit 1`, atama ? [U, tur, atama] : [U, tur]);
const uretimSatir = async () => (await q("select asama, stoga_eklendi_mi s from uretim where id = $1", [U]))[0];

// ── ekran yardımcıları ──
const bekle = (s, ms) => s.waitForTimeout(ms);
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1200);
}
const sekme = async (s, k) => { await s.waitForSelector(`[data-stk2-sekme="${k}"]`, { timeout: 15000 }); await s.locator(`[data-stk2-sekme="${k}"]`).click(); await bekle(s, 1500); };
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 600) : ""; };
const iletiTur = async (s) => { const l = s.locator("[data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:belirsiz")) || "null"); } catch (e) { return "OKUNAMADI"; } });
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde, SURUM }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": SURUM },
    body: typeof govde === "string" ? govde : JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde, SURUM });
const restOku = (s, yol) => s.evaluate(async ({ yol, SURUM }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/${yol}`, { headers: { authorization: `Bearer ${o.erisim}`, "x-atolye-surum": SURUM } });
  return { durum: y.status, govde: await y.text() };
}, { yol, SURUM });
const tikla = async (s, sec, ms = 2500) => { await s.locator(sec).first().click(); await bekle(s, ms); };
const doldur = async (s, sec, v) => { await s.locator(sec).first().fill(String(v)); await bekle(s, 250); };
const sec = async (s, sel, v) => { await s.locator(sel).first().selectOption(v); await bekle(s, 400); };
const tUretimAc = async (s, u) => { await s.locator(`[data-stk2-teslim-uretim="${u}"] [data-stk2="teslim-uretim-sec"]`).click(); await bekle(s, 1800); };
const tIsSec = async (s, a) => { if (await s.locator(`[data-stk2-teslim-form="${a}"]`).count()) return; await s.locator(`[data-stk2-teslim-is="${a}"] [data-stk2="teslim-is-sec"]`).click(); await bekle(s, 1800); };
const tSorun = async (s) => { const l = s.locator("[data-stk2-teslim-sorun]"); return (await l.count()) ? kisa(await l.innerText(), 900) : ""; };
const vUretimAc = async (s, u) => { await s.locator(`[data-stk2-isver-uretim="${u}"] [data-stk2="isver-uretim-sec"]`).click(); await bekle(s, 1500); };
const vSorun = async (s) => { const l = s.locator("[data-stk2-isver-sorun]"); return (await l.count()) ? kisa(await l.innerText(), 900) : ""; };
const metin = async (s, sel) => { const l = s.locator(sel); return (await l.count()) ? kisa(await l.first().innerText(), 600) : ""; };
const oznitelik = async (s, sel, a) => { const l = s.locator(sel); return (await l.count()) ? l.first().getAttribute(a) : null; };

const isaret = async (s, sel, v = true) => { if (v) await s.locator(sel).first().check(); else await s.locator(sel).first().uncheck(); await bekle(s, 250); };
const kapali = (s, ad) => s.locator(`[data-stk2-mh="${ad}"]`).isDisabled();
const sorun = async (s, ad) => { const l = s.locator(`[data-stk2-mh-sorun="${ad}"]`); return (await l.count()) ? kisa(await l.innerText(), 900) : ""; };
const uretimSec = async (s, u, bolum) => {
  await sec(s, "[data-stk2-mh-uretim]", u); await bekle(s, 1500);
  if (bolum) { await s.locator(`[data-stk2-mh-bolum="${bolum}"]`).click(); await bekle(s, 800); }
};
const bolumAc = async (s, bolum) => { await s.locator(`[data-stk2-mh-bolum="${bolum}"]`).click(); await bekle(s, 800); };
const govdeler = []; const izle = (s) => s.on("request", (r) => { if (/\/rpc\/stk2_/.test(r.url())) govdeler.push({ url: r.url().split("/rpc/")[1], govde: r.postData() }); });
const sonGovde = (ad) => { const g = [...govdeler].reverse().find((x) => x.url === ad); return g ? JSON.parse(g.govde).p : null; };
const MALI = /ücret|tutar|maliyet|fiyat/i;
const GIZLI = /@atolye\.local|olusturan|kullanici_id/i;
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
const geriSatir = (s, id) => s.locator(`[data-stk2-mh-geri-islem="${id}"]`);
const geriBilgi = async (s, id) => {
  const r = geriSatir(s, id);
  if (!(await r.count())) return { yok: true };
  return { tur: await r.getAttribute("data-stk2-mh-geri-tur"), al: await r.getAttribute("data-stk2-mh-geri-alinabilir"),
    belge: await r.locator("[data-stk2-mh-geri-belgeler]").getAttribute("data-stk2-mh-geri-belgeler"), metin: kisa(await r.innerText(), 2000),
    kapali: await r.locator("[data-stk2-mh-geri-al]").isDisabled() };
};
const yetkiParca = (b) => (/yetki yok: [^·]*/.exec(b.metin || "") || [""])[0];
const geriSira = (s) => s.locator("[data-stk2-mh-geri-islem]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-mh-geri-tur")));

const uAc = async (s) => { await s.locator(`[data-stk2-uretim="${U}"] [data-stk2="uretim-sec"]`).click(); await bekle(s, 1500); };
const onizleme = (s) => s.locator("[data-stk2-onizleme]").getAttribute("data-stk2-onizleme");
const ihSatir = (s, v) => s.locator(`[data-stk2-ihtiyac-satir="${v}"]`);
const ayir = async (satir, depo, m) => { await satir.locator(`[data-stk2-ayir-depo="${depo}"] [data-stk2="ayir-miktar"]`).fill(m); await bekle(s_, 200); };
let s_;
const tuk = (ih) => `[data-stk2-teslim-tuketim-gir="${ih}"]`;

async function kabul() {
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; s_ = s; izle(s);
  const bas0 = { S40: await depoda(V.S40, F.A), T41: await depoda(V.T41, F.A) };
  try {
    await modulAc(s);
    // ═ K1 — reçete doğrulama (ekrandan; 2. satırın proses kimliği seçilir) ═
    console.log("\n── K1 — reçete doğrulama");
    await sekme(s, "uretim"); await uAc(s);
    const on0 = await onizleme(s); const basKapali0 = await s.locator('[data-stk2="baslat-onaya"]').isDisabled();
    await tikla(s, '[data-stk2="recete-dogrulamaya-git"]', 2000);
    const atama = s.locator(`[data-stk2-atama="${F.rs2}|prosesId"]`);
    const bos = (await atama.locator('[data-stk2="recete-aday"]').inputValue()) === "";
    await atama.locator('[data-stk2="recete-aday"]').selectOption(PR.saya); await bekle(s, 300);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="recete-dogrula"]', 2500);
    const durum = await s.locator("[data-stk2-recete-durum]").getAttribute("data-stk2-recete-durum");
    ok("K1 reçete doğrulama: emir önizlemesi önce «sorunlu», Üretime başlat kapalı; doğrulama ekranında 2. satırın prosesi BOŞ gelir, kimlikle seçilir; TEK stk2_recete_dogrula; durum «dogrulandi», 1 doğrulama kaydı",
      on0 === "sorunlu" && basKapali0 && bos && govdeler.filter((z) => z.url === "stk2_recete_dogrula").length === 1 && durum === "dogrulandi" && (await say("stk2_recete_dogrulama")) === 1,
      `${on0} · ${durum} · ${await ileti(s)}`);
    // ═ K2 — başlat + ayır ═
    console.log("\n── K2 — Üretime başlat + ayır");
    await sekme(s, "uretim"); await uAc(s);
    const on1 = await onizleme(s);
    await ayir(ihSatir(s, V.S40), F.A, "30"); await ayir(ihSatir(s, V.T41), F.A, "4");
    await s.locator('[data-stk2="baslat-onaya"]').click(); await bekle(s, 200); await tikla(s, '[data-stk2="baslat-onayla"]', 3500);
    F.baslat = await sonIslem("baslat");
    F.a1 = await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 1", [U]); F.a2 = await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 2", [U]);
    F.i1 = await d1("select ihtiyac_id from stk2_uretim_ihtiyac_v where uretim_id = $1 and adim_sira = 1", [U]); F.i2 = await d1("select ihtiyac_id from stk2_uretim_ihtiyac_v where uretim_id = $1 and adim_sira = 2", [U]);
    ok("K2 önizleme «hazir» (doğrulanmış sürüm); başlatma: AYR fişi, ayrılan kesim 30 / saya 4, stok değişmez (ayırma yalnız tahsis)",
      on1 === "hazir" && (await iletiTur(s)) === "ok" && JSON.stringify(await islemFisleri(F.baslat)) === '["AYR"]' && (await ayrilan(F.i1)) === "30" && (await ayrilan(F.i2)) === "4"
      && (await depoda(V.S40, F.A)) === bas0.S40, `${on1} · ${await ileti(s)} · ${await ayrilan(F.i1)}/${await ayrilan(F.i2)}`);
    // ═ K3 — ustaya ver (üç iş) ═
    console.log("\n── K3 — İşi Ver: kesim Bir 6 / İki 4, saya Bir 10");
    const isVer = async (adim, usta, adet, ih, m) => {
      await yenile(s); await modulAc(s); await sekme(s, "isver"); await vUretimAc(s, U);
      await sec(s, "[data-stk2-isver-adim]", adim); await bekle(s, 1200);
      await sec(s, "[data-stk2-isver-usta]", usta); await doldur(s, "[data-stk2-isver-adet]", adet);
      await doldur(s, `[data-stk2-isver-miktar="${ih}|${F.A}"]`, m);
      const srn = await vSorun(s);
      await tikla(s, '[data-stk2="isver-gonder"]', 3500);
      const a = await d1("select id from stk2_atama where uretim_id = $1 and adim_id = $2 and personel_id = $3 order by olusturma desc limit 1", [U, adim, usta]);
      return { a, t: await iletiTur(s), srn, m: await ileti(s) };
    };
    const v1 = await isVer(F.a1, PER.bir, 6, F.i1, 20); F.kBir = v1.a;
    const v2 = await isVer(F.a1, PER.iki, 4, F.i1, 10); F.kIki = v2.a;
    const v3 = await isVer(F.a2, PER.bir, 10, F.i2, 4); F.kSaya = v3.a;
    ok("K3 üç İşi Ver (UST): kesim Bir 6 adet / 20, kesim İki 4 adet / 10, saya Bir 10 adet / 4; ayrılan 0'a iner, ustalarda 20 / 10 / 4; fazla yok (gerekçe istenmedi)",
      [v1, v2, v3].every((z) => z.t === "ok" && z.a) && (await ayrilan(F.i1)) === "0" && (await ayrilan(F.i2)) === "0"
      && (await ustaKalan(F.kBir, F.i1)) === "20" && (await ustaKalan(F.kIki, F.i1)) === "10" && (await ustaKalan(F.kSaya, F.i2)) === "4",
      [v1, v2, v3].map((z) => `${z.t} ${z.srn} ${z.m}`).join(" | "));
    // ═ K4 — kısmi teslim ═
    console.log("\n── K4 — kısmi teslim: kesim Bir 6");
    await yenile(s); await modulAc(s); await sekme(s, "teslim"); await tUretimAc(s, U); await tIsSec(s, F.kBir);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 6); await bekle(s, 1500);
    const on4 = await s.locator(tuk(F.i1)).inputValue();
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    F.tBir = await sonIslem("teslim_al", F.kBir);
    const us4 = await uretimSatir();
    ok("K4 kısmi teslim kesim Bir 6: tüketim önerisi 18 (6 × 3) alanı doldurur; TÜK fişi; Bir'de 20 − 18 = 2 kalır; üretim kapanmadı (aşama Tamamlandı / Eksikle kapandı değil)",
      on4 === "18" && (await iletiTur(s)) === "ok" && JSON.stringify(await islemFisleri(F.tBir)) === '["TUK"]' && (await ustaKalan(F.kBir, F.i1)) === "2"
      && !["Tamamlandı", "Eksikle kapandı"].includes(us4.asama), `${on4} · ${await ileti(s)} · ${JSON.stringify(us4)}`);
    // ═ K5 — iade + aktarım ═
    console.log("\n── K5 — iade (Bir 1, serbest, geldi) + aktar (Bir 1 → İki)");
    await yenile(s); await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, U, "iade");
    await sec(s, "[data-stk2-mh-iade-is]", F.kBir);
    await doldur(s, `[data-stk2-mh-iade-m="${F.i1}"]`, 1); await sec(s, `[data-stk2-mh-iade-depo="${F.i1}"]`, F.A); await sec(s, `[data-stk2-mh-iade-hedef="${F.i1}"]`, "serbest");
    await isaret(s, `[data-stk2-mh-iade-geldi="${F.i1}"]`);
    const d5 = await depoda(V.S40, F.A);
    await tikla(s, '[data-stk2-mh="iade-gonder"]', 3500);
    F.iade = await sonIslem("iade_al");
    const t5a = await iletiTur(s);
    await bolumAc(s, "aktar"); await sec(s, "[data-stk2-mh-akt-kaynak]", F.kBir); await bekle(s, 1200);
    await sec(s, "[data-stk2-mh-akt-hedef]", F.kIki); await bekle(s, 800);
    await doldur(s, `[data-stk2-mh-akt-m="${F.i1}"]`, 1);
    await tikla(s, '[data-stk2-mh="aktar-gonder"]', 3500);
    F.aktar = await sonIslem("aktar");
    ok("K5 iade: İAD fişi, Depo A Siyah-40 +1, Bir 2 → 1; aktar: AKT fişi, Bir 1 → 0, İki 10 → 11 (depo değişmez)",
      t5a === "ok" && (await iletiTur(s)) === "ok" && JSON.stringify(await islemFisleri(F.iade)) === '["IAD"]' && JSON.stringify(await islemFisleri(F.aktar)) === '["AKT"]'
      && Number(await depoda(V.S40, F.A)) - Number(d5) === 1 && (await ustaKalan(F.kBir, F.i1)) === "0" && (await ustaKalan(F.kIki, F.i1)) === "11", `${t5a} · ${await ileti(s)}`);
    // ═ K6 — son teslim + mamul ═
    console.log("\n── K6 — son teslim: kesim İki 4 (fiilî 11, gerekçeli), saya 10 + MAM 10");
    await yenile(s); await modulAc(s); await sekme(s, "teslim"); await tUretimAc(s, U); await tIsSec(s, F.kIki);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 4); await bekle(s, 1500);
    const on6 = await s.locator(tuk(F.i1)).inputValue();
    await doldur(s, tuk(F.i1), 11); await doldur(s, `[data-stk2-teslim-fark-gerekce="${F.i1}"]`, "aktarılan dahil eldeki malzeme yetti");
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    F.tIki = await sonIslem("teslim_al", F.kIki);
    const t6a = await iletiTur(s);
    const tk6 = (await q("select trim_scale(oneri)::text o, trim_scale(tuketim)::text t, gerekce g from stk2_uretim_tuketim where islem_id = $1", [F.tIki]))[0];
    await yenile(s); await modulAc(s); await sekme(s, "teslim"); await tUretimAc(s, U); await tIsSec(s, F.kSaya);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 10); await bekle(s, 1500);
    const on6b = await s.locator(tuk(F.i2)).inputValue();
    const mv = await s.locator(`[data-stk2-teslim-mamul-varyant="${B40}"]`).count() ? await s.locator(`[data-stk2-teslim-mamul-varyant="${B40}"]`).inputValue() : "";
    await sec(s, `[data-stk2-teslim-mamul-depo="${B40}"]`, F.A);
    const mam0 = await depoda(V.S40, F.A);
    await tikla(s, '[data-stk2="teslim-gonder"]', 4000);
    F.tSaya = await sonIslem("teslim_al", F.kSaya);
    const us6 = await uretimSatir();
    ok("K6a kesim İki 4: öneri 12, fiilî 11 gerekçeyle (öneri / fiilî / gerekçe ayrı kayıt); İki'de 0 kalır",
      t6a === "ok" && on6 === "12" && tk6 && tk6.o === "12" && tk6.t === "11" && /aktarılan/.test(tk6.g || "") && (await ustaKalan(F.kIki, F.i1)) === "0", `${on6} · ${JSON.stringify(tk6)}`);
    ok("K6b son adım saya 10: tüketim önerisi 4; mamul varyantı kimlikle (Siyah-40), depo açıkça A; TÜK + MAM tek işlemde; Depo A Siyah-40 +10; saya ustada 0; üretim «Tamamlandı», stoğa eklendi",
      (await iletiTur(s)) === "ok" && on6b === "4" && JSON.stringify(await islemFisleri(F.tSaya)) === '["TUK","MAM"]' && Number(await depoda(V.S40, F.A)) - Number(mam0) === 10
      && (await ustaKalan(F.kSaya, F.i2)) === "0" && us6.asama === "Tamamlandı", `${on6b} · ${mv} · ${JSON.stringify(await islemFisleri(F.tSaya))} · ${JSON.stringify(us6)} · ${await ileti(s)}`);
    // ═ K7 — malzeme hesabını kapat (üretim düzeyi) ═
    console.log("\n── K7 — malzeme hesabını kapat (üretim)");
    await yenile(s); await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, U, "kapat");
    await sec(s, "[data-stk2-mh-kapat-duzey]", "uretim"); await bekle(s, 800);
    const sr7 = await sorun(s, "kapat"); const kap7 = await kapali(s, "kapat-gonder");
    await tikla(s, '[data-stk2-mh="kapat-gonder"]', 3500);
    F.kapat = await sonIslem("kapat");
    await bolumAc(s, "durum");
    const ud = await s.locator("[data-stk2-mh-uretim-durumu]").getAttribute("data-stk2-mh-uretim-durumu");
    const mh = await s.locator("[data-stk2-mh-malzeme-hesabi]").getAttribute("data-stk2-mh-malzeme-hesabi");
    ok("K7 üretim düzeyinde kapat (ustalarda kalan 0, ayrılan 0 → sorun yok): kapanış işlemi yazıldı; durum ekranında üretim «tamamlandı», malzeme hesabı «kapali» ayrı",
      !kap7 && (await iletiTur(s)) === "ok" && !!F.kapat && mh === "kapali" && /tamam/i.test(ud || ""), `${sr7} · ${ud}/${mh} · ${await ileti(s)} · fişler ${JSON.stringify(F.kapat ? await islemFisleri(F.kapat) : [])}`);
    ok("K7b denetim temiz (A1/A2/A3)", (await denetim()).length === 0, (await denetim()).join(","));
    // ═ K8 — bağımlılık sırasıyla geri alma ═
    console.log("\n── K8 — geri alma: en üstteki engelsiz satırdan başlayarak tamamı");
    await uretimSec(s, U, "geri");
    const sira = await geriSira(s);
    const bk = await geriBilgi(s, F.baslat);
    const sonuc = [];
    for (let i = 0; i < 14; i++) {
      const ilk = s.locator("[data-stk2-mh-geri-islem]").first();
      if (!(await ilk.count())) break;
      const id = await ilk.getAttribute("data-stk2-mh-geri-islem"); const tur = await ilk.getAttribute("data-stk2-mh-geri-tur");
      if ((await ilk.getAttribute("data-stk2-mh-geri-alinabilir")) !== "true") { sonuc.push(`${tur}:ENGELLİ:${kisa(await ilk.innerText(), 300)}`); break; }
      await tikla(s, `[data-stk2-mh-geri-al="${id}"]`, 3500);
      sonuc.push(`${tur}:${await iletiTur(s)}:${await islemIptal(id)}:${(await islemFisleri(id)).join("+")}`);
      await uretimSec(s, U, "geri");
    }
    const beklenen = ["kapat", "teslim_al", "teslim_al", "aktar", "iade_al", "teslim_al", "is_ver", "is_ver", "is_ver", "baslat"];
    ok("K8a geri alma listesi en yeni üstte, bağımlılık sırasında: kapat → saya teslim → kesim İki teslim → aktar → iade → kesim Bir teslim → 3 İşi Ver → başlatma; başlatma önce ENGELLİ",
      JSON.stringify(sira) === JSON.stringify(beklenen) && bk.al === "false" && bk.kapali, `${JSON.stringify(sira)} · başlat ${bk.al}`);
    ok("K8b hepsi sırayla geri alındı (her biri ok, işlem iptal, bütün bağlı fişleri iptal)",
      sonuc.length === 10 && sonuc.every((z) => /^[a-z_]+:ok:true:/.test(z))
      && sonuc.every((z) => { const f = z.split(":").slice(3).join(":"); return !f || f.split("+").every((y) => /\(iptal\)$/.test(y)); }),
      sonuc.join(" | "));
    const us8 = await uretimSatir();
    ok("K8c başlangıca dönüş: geçerli işlem 0; Depo A Siyah-40 ve Taba-41 başlangıçtaki gibi; ayrılan 0, ustalar 0; üretim yeniden «Planlandı» ve stoğa eklenmedi; denetim temiz",
      (await say("stk2_uretim_islem", `uretim_id = '${U}' and not iptal`)) === 0 && (await depoda(V.S40, F.A)) === bas0.S40 && (await depoda(V.T41, F.A)) === bas0.T41
      && (await ayrilan(F.i1)) === "0" && (await ustaKalan(F.kIki, F.i1)) === "0" && us8.asama === "Planlandı" && us8.s === false && (await denetim()).length === 0,
      `${JSON.stringify(us8)} · S40 ${await depoda(V.S40, F.A)}/${bas0.S40} · T41 ${await depoda(V.T41, F.A)}/${bas0.T41} · ${(await denetim()).join(",")}`);
    ok("K9 zincir boyunca sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

(async () => {
  try { await kur(); await kabul(); }
  catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
