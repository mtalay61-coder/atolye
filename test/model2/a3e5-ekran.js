#!/usr/bin/env node
// A3-E5 EKRAN SINAMASI (A3 14. tur) — "Malzeme hesabı" sekmesi: bağımsız iade, aktarım, malzeme hesabını kapatma, yetkili eksikle kapatma
// ve İşi Ver'i (ve bu işlemleri) geri alma. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// Kullanıcı: "yalnız A3-E5'i tamamla: bağımsız iade, aktarım, malzeme hesabını kapatma ve yetkili eksikle kapatma. İşi Ver'i geri alma
// ekranını da zorunlu kapsamda tamamla. Üretim kapanışıyla malzeme hesabı kapanışı ayrı görünsün. Bu ekranların okuyacağı görünümleri
// gerçek uygulama rolüyle sına."
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1. Üretimler ve işler YÖNETİM bağlantısıyla kurulur (başlatma + İşi Ver). Kullanıcılar:
//   Okur       — yalnız görüntüleme;
//   Malzemeci  — görüntüleme + uretim.malzeme_ver (iade / aktar / kapat); stok.ayirma, stok.silme, eksikle_kapat YOK;
//   Kapatici   — görüntüleme; uretim.eksikle_kapat'ı Y bölümünde Yönetici ekrandaki yetki düzenleyicisinden verir;
//   Gerici     — görüntüleme + uretim.malzeme_ver + stok.silme (İşi Ver / iade / aktar / kapat geri alma; eksikle_kapat YOK).
// Kopya sonda silinir (A3E_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı koşusu yok.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3e5-ekran.js [Y,E,K,G,B,I]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const { receteYap, receteYaz, dogrula } = require("./recete-yardim");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3e5_${process.pid}`;
const SECIM = (process.argv[2] || "Y,E,K,G,B,I").split(",");
const SURUM = "1.744.909";
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 400) : ""}`); };
const V = { S40: "vry-ekr-Siyah-40", T41: "vry-ekr-Taba-41" };
const B40 = "b-40";
const UE = "ekr-bot";
const PR = { kesim: "prs-e5-kesim", saya: "prs-e5-saya" };
const PER = { bir: "per-e5-1" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const rpc = async (fn, yuk) => d1(`select ${fn}($1::jsonb)`, [JSON.stringify({ istek: `e5k-${process.pid}-${++istekNo}`, ...yuk })]);
const ADIMLAR = [{ sira: 1, proses_id: PR.kesim }, { sira: 2, proses_id: PR.saya }];
const IHT = [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 30 }, { adim_sira: 2, varyant_id: V.T41, girilen_miktar: 4 }];
const URETIMLER = ["ur-1", "ur-2", "ur-3", "ur-4", "ur-5"];

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  // 15. tur: fire satırı Tanımlar'daki FIRE türlü nedenle (kimlikle) seçilir — M2285.
  F.ff = await d1("select stk2_neden_ekle('Kesim firesi', '{FIRE}')");
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);
  const kul = (id, ad, yetkiler) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`, yetkiler });
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb), '{prosesler}',
    coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [JSON.stringify([
    kul("u-okur5", "Okur", { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
    kul("u-malz5", "Malzemeci", { stok: { goruntuleme: true }, uretim: { goruntuleme: true, malzeme_ver: true } }),
    kul("u-kapat5", "Kapatici", { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
    kul("u-geri5", "Gerici", { stok: { goruntuleme: true, silme: true }, uretim: { goruntuleme: true, malzeme_ver: true } }),
  ]), JSON.stringify([{ id: PR.kesim, ad: "E5 kesim", sira: 1 }, { id: PR.saya, ad: "E5 saya", sira: 2 }])]);
  await q(`insert into cariler (id, unvan, tip, ek) values ('${PER.bir}', 'E5 usta Bir', 'Personel', null)`);
  for (const [v, m] of [[V.S40, 400], [V.T41, 50]]) await rpc("stk2_fis_yaz", { tur: "GIR", satirlar: [{ varyant_id: v, depo_id: F.A, girilen_miktar: m }] });
  await q(`insert into uretim (id, siparis_no, urun_id, adet, renk, ek, beden_miktarlari, asama) values ${URETIMLER.map((u, i) => `('${u}', 'SNM-E5-${i + 1}', '${UE}', 10, 'Siyah',
    '{"renkId": "r-siyah", "olcuIdleri": {"40": "${B40}"}}'::jsonb, '[{"beden": "40", "miktar": 10}]'::jsonb, 'Planlandı')`).join(", ")}`);
  const yap = await receteYap(c, { urun: UE, adet: 10, adimlar: ADIMLAR, ihtiyaclar: IHT });
  yap.recete = yap.recete.map((r) => ({ ...r, mamulRenk: "Siyah", mamulRenkId: "r-siyah" }));
  await receteYaz(c, UE, yap);
  const dg = await dogrula(c, UE); if (!dg.ok) throw new Error("reçete doğrulanamadı: " + JSON.stringify(dg).slice(0, 300));
  for (const u of URETIMLER) {
    const hesap_iz = (await q("select stk2_recete_ihtiyac($1) h", [u]))[0].h.hesap_iz;
    await rpc("stk2_uretim_baslat", { uretim_id: u, hesap_iz, ayirma: [{ proses_id: PR.kesim, varyant_id: V.S40, depo_id: F.A, girilen_miktar: 30 },
      { proses_id: PR.saya, varyant_id: V.T41, depo_id: F.A, girilen_miktar: 4 }] });
    F[u] = { a1: await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 1", [u]), a2: await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 2", [u]),
      i1: await d1("select v.ihtiyac_id from stk2_uretim_ihtiyac_v v where v.uretim_id = $1 and v.adim_sira = 1", [u]),
      i2: await d1("select v.ihtiyac_id from stk2_uretim_ihtiyac_v v where v.uretim_id = $1 and v.adim_sira = 2", [u]) };
    F[u].k1 = (await rpc("stk2_is_ver", { adim_id: F[u].a1, personel_id: PER.bir, adet: 10, satirlar: [{ ihtiyac_id: F[u].i1, depo_id: F.A, girilen_miktar: 30 }] })).atama_id;
    F[u].k2 = (await rpc("stk2_is_ver", { adim_id: F[u].a2, personel_id: PER.bir, adet: 10, satirlar: [{ ihtiyac_id: F[u].i2, depo_id: F.A, girilen_miktar: 4 }] })).atama_id;
  }
  // ur-1: 1 sağlam teslim, fiilî tüketim 2 (öneri 3) gerekçeli — durum bölümündeki öneri / fiilî / fark geçmişi için. Usta Siyah-40 28.
  await rpc("stk2_teslim_al", { atama_id: F["ur-1"].k1, adet: 1, bedenler: [{ olcu_id: B40, adet: 1 }], satirlar: [{ ihtiyac_id: F["ur-1"].i1, tur: "tuketim", girilen_miktar: "2" }],
    tuketim_farklari: [{ ihtiyac_id: F["ur-1"].i1, gerekce: "kalıp sıkı yerleşti" }] });
}
const say = async (t, w = "true") => Number(await d1(`select count(*)::int from ${t} where ${w}`));
// fiş / usta hareketi / üretim işlemi / istek / iptal edilmiş işlem
const yazilanlar = async () => `${await say("stk2_fis")}/${await say("stk2_usta_hareket")}/${await say("stk2_uretim_islem")}/${await say("stk2_istek")}/${await say("stk2_uretim_islem", "iptal")}`;
const fark = (a, b) => b.split("/").map((n, i) => Number(n) - Number(a.split("/")[i])).join("/");
const ustaKalan = async (a, ih) => (await q("select coalesce(trim_scale(sum(kalan))::text, '0') k from stk2_usta_v where atama_id = $1 and ihtiyac_id = $2", [a, ih]))[0].k;
const depoda = async (v) => (await q("select coalesce(trim_scale(sum(miktar))::text, '0') m from stk_bakiye where varyant_id = $1 and depo_id = $2", [v, F.A]))[0].m;
const ayrilan = async (ih) => (await q("select coalesce(trim_scale(sum(miktar))::text, '0') a from stk2_tahsis_bakiye where ihtiyac_id = $1", [ih]))[0].a;
const hesap = async (a) => d1("select malzeme_hesabi from stk2_atama where id = $1", [a]);
const uretimDurum = async (u) => { const r = (await q("select uretim_durumu d, malzeme_hesabi m from stk2_uretim_v where uretim_id = $1", [u]))[0]; return `${r.d}/${r.m}`; };
const denetim = async () => [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
  ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);
const yetkiOku = async (id) => (await q(`select k -> 'yetkiler' -> 'uretim' y from tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k where id = 'tekil' and k ->> 'id' = $1`, [id]))[0];
const sonIslem = async (tur) => d1("select id from stk2_uretim_islem where tur = $1 order by olusturma desc, id desc limit 1", [tur]);
const islemFisleri = async (islem) => (await q("select f.tur, f.iptal from stk2_uretim_islem_fis x join stk2_fis f on f.id = x.fis_id where x.islem_id = $1 order by x.sira", [islem])).map((r) => `${r.tur}${r.iptal ? "(iptal)" : ""}`);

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
const IADE_YUK = (u, m = 1) => ({ p: { istek: `dog5-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, atama_id: F[u].k1,
  satirlar: [{ ihtiyac_id: F[u].i1, girilen_miktar: String(m), depo_id: F.A, hedef: "serbest", geldi: true }] } });
// Ekranların okuduğu görünümler (uygulama rolüyle, BÜTÜN sütunlar — select=* her sütunu hesaplatır; budanmış sayım izni gizlemez).
const GORUNUMLER = ["stk2_uretim_v", "stk2_uretim_adim_v", "stk2_atama_v", "stk2_usta_v", "stk2_uretim_ihtiyac_v", "stk2_uretim_islem_v", "stk2_uretim_geri_v",
  "stk2_uretim_tuketim_v", "stk2_uretim_kapanis", "stk2_uretim_islem_fis_v", "stk2_ihtiyac_fis_v"];

// ════════ Y — DAR YETKİ + GÖRÜNÜMLERİN UYGULAMA ROLÜYLE OKUNMASI ════════
async function y() {
  console.log("\n── Y — dar yetki ve görünüm okuma (uygulama rolü)");
  let x = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" }); let s = x.sayfa;
  try {
    await modulAc(s);
    const sekmeler = await s.locator("[data-stk2-sekme]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-sekme")));
    await sekme(s, "malzeme"); await uretimSec(s, "ur-5", "iade");
    await sec(s, "[data-stk2-mh-iade-is]", F["ur-5"].k1);
    const iS = await sorun(s, "iade");
    await bolumAc(s, "eksikle"); const eS = await sorun(s, "eksikle");
    await bolumAc(s, "geri"); const gY = await s.locator(`[data-stk2-mh-geri-islem] >> text=yetki yok`).count();
    const o = await yazilanlar();
    const r = [];
    for (const [fn, g] of [["stk2_iade_al", IADE_YUK("ur-5")], ["stk2_aktar", { p: { istek: `dog5a-${process.pid}`, kaynak_atama_id: F["ur-5"].k1, hedef_atama_id: F["ur-4"].k1, satirlar: [{ ihtiyac_id: F["ur-5"].i1, hedef_ihtiyac_id: F["ur-4"].i1, girilen_miktar: "1" }] } }],
      ["stk2_malzeme_kapat", { p: { istek: `dog5k-${process.pid}`, duzey: "atama", id: F["ur-5"].k2 } }],
      ["stk2_uretim_eksikle_kapat", { p: { istek: `dog5e-${process.pid}`, uretim_id: "ur-5", gerekce: "x", saglam_adet: 0, hurda_adet: 0, eksik_adet: 10 } }],
      ["stk2_uretim_geri_al", { p: { istek: `dog5g-${process.pid}`, islem_id: await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'is_ver'", [F["ur-5"].k2]) } }]]) {
      const z = await cagir(s, fn, g); r.push(`${fn}:${z.durum}:${/42501/.test(z.govde) ? "42501" : kisa(z.govde, 60)}`);
    }
    ok("Y1 Okur: «Malzeme hesabı» sekmesi görünür; iade / eksikle kapat düğmeleri yetki nedeniyle kapalı (neden yazılı); geri alma satırları «yetki yok»; beş işlevin doğrudan çağrısı sunucuda 42501, hiçbir şey yazılmadı",
      sekmeler.includes("malzeme") && /malzeme_ver/.test(iS) && /eksikle_kapat/.test(eS) && gY >= 2 && r.every((z) => /:42501$/.test(z)) && (await yazilanlar()) === o, `${r.join(" | ")} · ${iS} · ${eS}`);
    // Görünümler uygulama rolüyle, bütün sütunlarla: hepsi 200; mali / kişi (olusturan, e-posta) sütunu yok.
    const gr = [];
    for (const g of GORUNUMLER) {
      const z = await restOku(s, `${g}?select=*&limit=50`);
      let anahtar = []; try { const j = JSON.parse(z.govde); anahtar = j.length ? Object.keys(j[0]) : []; } catch (e) { /* */ }
      gr.push({ g, d: z.durum, n: (() => { try { return JSON.parse(z.govde).length; } catch (e) { return -1; } })(), kotu: anahtar.filter((k) => MALI.test(k) || GIZLI.test(k) || /^(kullanici|olusturan)$/.test(k)), h: z.durum !== 200 ? kisa(z.govde, 120) : "" });
    }
    ok(`Y2 ekranların okuduğu ${GORUNUMLER.length} görünüm / tablo Okur (uygulama rolü) ile select=* okunuyor (200, satırlar dolu): stk2_ad kaynaklı izin hatası yok; mali / kişi sütunu yok (stk2_uretim_kapanis: olusturan sütunu tabloda VAR, ekran seçmez — aşağıda ayrı)`,
      gr.every((z) => z.d === 200 && (z.g === "stk2_uretim_kapanis" || z.kotu.length === 0)) && gr.filter((z) => z.n > 0).length >= 8,
      gr.map((z) => `${z.g}:${z.d}:${z.n}${z.kotu.length ? ":" + z.kotu.join("+") : ""}${z.h ? ":" + z.h : ""}`).join(" "));
    const dom = await s.locator("[data-stk2-malzeme]").innerText();
    ok("Y3 ekranda mali alan ve oturum e-postası yok; usta adıyla görünür", !MALI.test(dom) && !GIZLI.test(dom), kisa(dom, 200));
    ok("Y3b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { kullanici: "Malzemeci", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, "ur-5", "eksikle");
    const eS = await sorun(s, "eksikle");
    await bolumAc(s, "geri");
    const silmeYok = await s.locator(`[data-stk2-mh-geri-tur="is_ver"] >> text=stok · silme`).count();
    const geriKapali = await s.locator(`[data-stk2-mh-geri-tur="is_ver"] [data-stk2-mh-geri-al]`).first().isDisabled();
    const o = await yazilanlar();
    const z = await cagir(s, "stk2_uretim_eksikle_kapat", { p: { istek: `dog5e2-${process.pid}`, uretim_id: "ur-5", gerekce: "x", saglam_adet: 0, hurda_adet: 0, eksik_adet: 10 } });
    ok("Y4 Malzemeci (malzeme_ver): eksikle kapat «eksikle_kapat yetkisi yok» (kapalı) ve doğrudan çağrı 42501; İşi Ver geri alma satırı «yetki yok: stok · silme», düğme kapalı",
      /eksikle_kapat/.test(eS) && silmeYok >= 1 && geriKapali && /42501/.test(z.govde) && (await yazilanlar()) === o, `${eS} · ${kisa(z.govde, 80)}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await tanimlarKullanici(s, "Kapatici");
    const kutu = s.locator('[data-stk2-yetki="uretim.eksikle_kapat"][data-stk2-yetki-kullanici="Kapatici"]');
    const var_ = await kutu.count();
    if (var_) await kutu.check();
    let y5 = null; for (let i = 0; i < 30; i++) { y5 = await yetkiOku("u-kapat5"); if (y5 && y5.y && y5.y.eksikle_kapat === true) break; await bekle(s, 300); }
    ok("Y5 Yönetici yetki düzenleyicisinde «Eksikle kapat (yeni model)» kutusu var; Kapatici'ye verdi (eksikle_kapat = true; malzeme_ver / teslim_al / uretim_baslat YOK)",
      var_ === 1 && y5 && y5.y && y5.y.eksikle_kapat === true && !y5.y.malzeme_ver && !y5.y.teslim_al && !y5.y.uretim_baslat, JSON.stringify(y5));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ E — AKIŞ (Malzemeci): iade al, aktar, iş düzeyinde kapat; durum ayrımı ════════
async function e() {
  console.log("\n── E — iade / aktar / iş düzeyinde kapat (Malzemeci)");
  const x = await ekranAc(DB, { kullanici: "Malzemeci", adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  const u = "ur-1", k1 = F[u].k1, i1 = F[u].i1;
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u);
    // E0 — durum: üretim durumu ile malzeme hesabı ayrı; öneri ↔ fiilî geçmişi (teslimde 3 → 2, gerekçeli).
    const ud = await s.locator("[data-stk2-mh-uretim-durumu]").getAttribute("data-stk2-mh-uretim-durumu");
    const mh = await s.locator("[data-stk2-mh-malzeme-hesabi]").getAttribute("data-stk2-mh-malzeme-hesabi");
    const tk = s.locator("[data-stk2-mh-tuketim]"); const tkMetin = (await tk.count()) ? await tk.first().innerText() : "";
    const tkFark = (await tk.count()) ? await tk.first().locator("[data-stk2-mh-tuketim-fark]").getAttribute("data-stk2-mh-tuketim-fark") : "";
    const kalan0 = await s.locator(`[data-stk2-mh-ustada="${k1}|${i1}"]`).getAttribute("data-stk2-mh-kalan");
    ok("E0 durum: «Üretim durumu: Sürüyor» ve «Malzeme hesabı: Açık» AYRI satırlar; tüketim geçmişi öneri 3 / fiilî 2 / fark −1 / gerekçe; ustada 28",
      ud === "suruyor" && mh === "acik" && Number(tkFark) === -1 && /kalıp sıkı yerleşti/.test(tkMetin) && Number(kalan0) === 28, `${ud}/${mh} · ${kisa(tkMetin, 120)} · ${kalan0}`);
    // E1 — bağımsız iade: «geldi» işaretlenmeden gönderilmez; işaretlenince TEK İAD; serbest.
    await bolumAc(s, "iade"); await sec(s, "[data-stk2-mh-iade-is]", k1);
    await doldur(s, `[data-stk2-mh-iade-m="${i1}"]`, 5); await sec(s, `[data-stk2-mh-iade-depo="${i1}"]`, F.A); await sec(s, `[data-stk2-mh-iade-hedef="${i1}"]`, "serbest");
    const s1 = await sorun(s, "iade"); const k1Kapali = await kapali(s, "iade-gonder");
    await isaret(s, `[data-stk2-mh-iade-geldi="${i1}"]`);
    const o1 = await yazilanlar(); const dp1 = await depoda(V.S40);
    await tikla(s, '[data-stk2-mh="iade-gonder"]', 3500);
    const isl1 = await sonIslem("iade_al"); const p1 = sonGovde("stk2_iade_al");
    ok("E1 iade: «fiziksel olarak geri geldi» işaretlenmeden düğme kapalı (neden yazılı); işaretlenince TEK İAD fişi (geldi: true, hedef serbest; 1 usta satırı), usta 28 → 23, Depo A Siyah-40 +5",
      k1Kapali && /fiziksel olarak geri geldi/.test(s1) && (await iletiTur(s)) === "ok" && fark(o1, await yazilanlar()) === "1/1/1/1/0" && (await ustaKalan(k1, i1)) === "23"
      && Number(await depoda(V.S40)) - Number(dp1) === 5 && p1 && p1.satirlar[0].geldi === true && p1.satirlar[0].hedef === "serbest"
      && JSON.stringify(await islemFisleri(isl1)) === '["IAD"]', `${s1} · ${await ileti(s)} · ${fark(o1, await yazilanlar())}`);
    // E2 — iade hedef «aynı ihtiyaca» → ayrılan +2.
    await sec(s, "[data-stk2-mh-iade-is]", k1);
    await doldur(s, `[data-stk2-mh-iade-m="${i1}"]`, 2); await sec(s, `[data-stk2-mh-iade-depo="${i1}"]`, F.A); await sec(s, `[data-stk2-mh-iade-hedef="${i1}"]`, "ihtiyac");
    await isaret(s, `[data-stk2-mh-iade-geldi="${i1}"]`);
    const ay0 = await ayrilan(i1);
    await tikla(s, '[data-stk2-mh="iade-gonder"]', 3500);
    ok("E2 iade hedefi «aynı ihtiyaca yeniden ayrılır»: usta 23 → 21, ihtiyacın ayrılanı +2", (await iletiTur(s)) === "ok" && (await ustaKalan(k1, i1)) === "21"
      && Number(await ayrilan(i1)) - Number(ay0) === 2, `${await ileti(s)} · ayrılan ${ay0}→${await ayrilan(i1)}`);
    // E3 — aktar: aynı üretimin adım 2 işi (Taba-41) aynı varyantta ihtiyaç taşımaz → engellenir; başka üretimin adım 1 işi → tek aday kendiliğinden.
    await bolumAc(s, "aktar"); await sec(s, "[data-stk2-mh-akt-kaynak]", k1); await bekle(s, 1200);
    await sec(s, "[data-stk2-mh-akt-hedef]", F[u].k2); await bekle(s, 600);
    await doldur(s, `[data-stk2-mh-akt-m="${i1}"]`, 3);
    const s3a = await sorun(s, "aktar"); const kapali3a = await kapali(s, "aktar-gonder");
    await sec(s, "[data-stk2-mh-akt-hedef-uretim]", "ur-2"); await bekle(s, 1500);
    await sec(s, "[data-stk2-mh-akt-hedef]", F["ur-2"].k1); await bekle(s, 800);
    await doldur(s, `[data-stk2-mh-akt-m="${i1}"]`, 3);
    const hedefIh = await s.locator(`[data-stk2-mh-akt-satir="${i1}"] [data-stk2-mh-akt-hedef-ih]`).getAttribute("data-stk2-mh-akt-hedef-ih");
    const o3 = await yazilanlar(); const h0 = await ustaKalan(F["ur-2"].k1, F["ur-2"].i1);
    await tikla(s, '[data-stk2-mh="aktar-gonder"]', 3500);
    const p3 = sonGovde("stk2_aktar");
    ok("E3 aktar: aynı varyantta ihtiyacı olmayan hedef iş (adım 2, Taba-41) engellenir; başka üretimin kesim işinde tek aday KİMLİKLE kendiliğinden seçilir; TEK AKT fişi, kaynak 21 → 18, hedef 30 → 33, depo değişmez",
      kapali3a && /aynı varyantta ihtiyaç yok/.test(s3a) && hedefIh === F["ur-2"].i1 && (await iletiTur(s)) === "ok" && fark(o3, await yazilanlar()) === "1/2/1/1/0"
      && (await ustaKalan(k1, i1)) === "18" && Number(await ustaKalan(F["ur-2"].k1, F["ur-2"].i1)) - Number(h0) === 3 && p3 && p3.satirlar[0].hedef_ihtiyac_id === F["ur-2"].i1,
      `${s3a} · ${await ileti(s)}`);
    // E4 — iş düzeyinde kapat: fire + iade kalana eşit olmalı; sonra KAP fişi, iş hesabı kapalı, üretim durumu / hesabı DEĞİŞMEZ.
    await bolumAc(s, "kapat"); await sec(s, "[data-stk2-mh-kapat-duzey]", "atama"); await sec(s, "[data-stk2-mh-kapat-id]", k1);
    const kk = `${k1}|${i1}`;
    await doldur(s, `[data-stk2-mh-kapat-fire="${kk}"]`, 3); await sec(s, `[data-stk2-fire-neden="${kk}"]`, F.ff);
    const s4a = await sorun(s, "kapat"); const kapali4a = await kapali(s, "kapat-gonder");
    await doldur(s, `[data-stk2-mh-kapat-iade="${kk}"]`, 15); await sec(s, `[data-stk2-mh-kapat-depo="${kk}"]`, F.A);
    const s4b = await sorun(s, "kapat");
    await isaret(s, `[data-stk2-mh-kapat-geldi="${kk}"]`);
    const o4 = await yazilanlar();
    await tikla(s, '[data-stk2-mh="kapat-gonder"]', 3500);
    const isl4 = await sonIslem("kapat");
    ok("E4 iş düzeyinde kapat: fire 3 kalan 18'e eşit değil → kapalı; iade için «geldi» istenir; fire 3 + iade 15 (geldi) → TEK KAP fişi, usta 0, işin malzeme hesabı kapalı",
      kapali4a && /kalana eşit olmalı/.test(s4a) && /fiziksel olarak geri geldi/.test(s4b) && (await iletiTur(s)) === "ok" && (await ustaKalan(k1, i1)) === "0" && (await hesap(k1)) === "kapali"
      && JSON.stringify(await islemFisleri(isl4)) === '["KAP"]' && fark(o4, await yazilanlar()) === "1/2/1/1/0", `${s4a} · ${s4b} · ${await ileti(s)}`);
    await bolumAc(s, "durum");
    const isH = await s.locator(`[data-stk2-mh-is="${k1}"] [data-stk2-mh-is-hesap]`).getAttribute("data-stk2-mh-is-hesap");
    ok("E5 durum: iş hesabı «kapalı» görünür; üretim durumu «Sürüyor» ve üretim malzeme hesabı «Açık» — üretim kapanışı ile malzeme hesabı ayrı",
      isH === "kapali" && (await s.locator("[data-stk2-mh-uretim-durumu]").getAttribute("data-stk2-mh-uretim-durumu")) === "suruyor"
      && (await s.locator("[data-stk2-mh-malzeme-hesabi]").getAttribute("data-stk2-mh-malzeme-hesabi")) === "acik" && (await uretimDurum(u)) === "suruyor/acik");
    // E6 — kapalı işe iade: ekran listede göstermez; doğrudan çağrı M2240.
    const o6 = await yazilanlar();
    const r6 = await cagir(s, "stk2_iade_al", IADE_YUK(u));
    ok("E6 kapalı malzeme hesabına iade: sunucu M2240 (ad + kod), hiçbir şey yazılmadı", /M2240/.test(r6.govde) && (await yazilanlar()) === o6, kisa(r6.govde, 200));
    ok("E7 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ K — EKSİKLE KAPAT (Kapatici) + ÜRETİM DÜZEYİNDE MALZEME KAPANIŞI (ayrı) ════════
async function k() {
  console.log("\n── K — eksikle kapat (Kapatici) ve üretim düzeyinde malzeme kapanışı");
  const u = "ur-1";
  let x = await ekranAc(DB, { kullanici: "Kapatici", adres: O.TEST_KOK + "test.html" }); let s = x.sayfa; izle(s);
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u, "eksikle");
    await doldur(s, "[data-stk2-mh-eksikle-gerekce]", "müşteri kalanı istemedi");
    const s1 = await sorun(s, "eksikle"); const kap1 = await kapali(s, "eksikle-gonder");
    ok("K1 açık iş varken eksikle kapat kapalı: «ustada açık iş var» işler adlarıyla", kap1 && /ustada açık iş var/.test(s1) && /E5 usta Bir/.test(s1), s1);
    // Yönetim: iki işin kalanı iptal edilir (iş verme iptali; malzeme ustada kalır).
    for (const [a, kalan] of [[F[u].k1, 9], [F[u].k2, 10]]) await rpc("stk2_is_iptal", { atama_id: a, kalan_adet: kalan, gerekce: "kalan yapılmayacak" });
    await tikla(s, '[data-stk2-mh="yenile"]', 2000); await bolumAc(s, "eksikle");
    await doldur(s, "[data-stk2-mh-eksikle-gerekce]", "müşteri kalanı istemedi");
    const sayilar = await s.locator("[data-stk2-mh-eksikle-sayilar]").getAttribute("data-stk2-mh-eksikle-sayilar");
    // Bayat ekran: ekranın göstermediği sayı doğrudan çağrıyla → M2263.
    const o2 = await yazilanlar();
    const r2 = await cagir(s, "stk2_uretim_eksikle_kapat", { p: { istek: `dog5e3-${process.pid}`, uretim_id: u, gerekce: "x", saglam_adet: 1, hurda_adet: 0, eksik_adet: 9 } });
    ok("K2 sunucunun sayısından farklı (bayat) sağlam / hurda / üretilmeyen: M2263, kayıt yok", /M2263/.test(r2.govde) && (await yazilanlar()) === o2, kisa(r2.govde, 200));
    await tikla(s, '[data-stk2-mh="eksikle-gonder"]', 3500);
    const p3 = sonGovde("stk2_uretim_eksikle_kapat");
    const m3 = await ileti(s);
    ok("K3 eksikle kapat: ekranın gördüğü sayılar (sağlam 0 — 1. adım teslimi son adım sağlamı sayılmaz —, hurda 0, üretilmeyen 10) gönderildi; durum «Eksikle kapandı», malzeme hesabı AÇIK kaldı; ileti bunu söyler",
      (await iletiTur(s)) === "ok" && p3 && `${p3.saglam_adet}|${p3.hurda_adet}|${p3.eksik_adet}` === sayilar.split("|").map(Number).join("|") && (await uretimDurum(u)) === "eksikle_kapandi/acik"
      && /Malzeme hesabı AÇIK kalır/.test(m3), `${sayilar} · ${JSON.stringify(p3)} · ${m3}`);
    await bolumAc(s, "durum");
    const ud = await s.locator("[data-stk2-mh-uretim-durumu]").getAttribute("data-stk2-mh-uretim-durumu");
    const mhMetin = await s.locator("[data-stk2-mh-malzeme-hesabi]").innerText();
    ok("K4 durum ekranı: «Üretim durumu: Eksikle kapandı» ile «Malzeme hesabı: Açık — üretim eksikle kapandı ama malzeme hesabı AÇIK…» ayrı; kapanış kaydı gerekçesiyle görünür",
      ud === "eksikle_kapandi" && /Açık/.test(mhMetin) && /AÇIK/.test(mhMetin) && /müşteri kalanı istemedi/.test(await s.locator("[data-stk2-mh-kapanis]").innerText()), mhMetin);
    ok("K4b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  // Üretim düzeyinde malzeme kapanışı: Malzemeci'nin stok.ayirma'sı yok → çöz seçemez; Yönetici kapatır (fire açıklamasız ret).
  x = await ekranAc(DB, { kullanici: "Malzemeci", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u, "kapat"); await sec(s, "[data-stk2-mh-kapat-duzey]", "uretim"); await bekle(s, 600);
    const kk = `${F[u].k2}|${F[u].i2}`;
    await doldur(s, `[data-stk2-mh-kapat-fire="${kk}"]`, 4); await sec(s, `[data-stk2-fire-neden="${kk}"]`, F.ff);
    await isaret(s, "[data-stk2-mh-kapat-coz]");
    const s5 = await sorun(s, "kapat");
    ok("K5 Malzemeci üretim düzeyi: ayrılmış (2) için «ayırmayı çöz» stok · ayirma ister; eksikle kapanmış üretimde fire açıklama ister; düğme kapalı",
      /stok · ayirma/.test(s5) && /açıklama/.test(s5) && (await kapali(s, "kapat-gonder")), s5);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u, "kapat"); await sec(s, "[data-stk2-mh-kapat-duzey]", "uretim"); await bekle(s, 600);
    const kk = `${F[u].k2}|${F[u].i2}`;
    await doldur(s, `[data-stk2-mh-kapat-fire="${kk}"]`, 4); await sec(s, `[data-stk2-fire-neden="${kk}"]`, F.ff); await isaret(s, "[data-stk2-mh-kapat-coz]");
    await doldur(s, '[data-stk2-mh-aciklama="kapat"]', "eksikle kapanış: saya malzemesi kullanılamaz");
    const o6 = await yazilanlar(); const ay0 = await ayrilan(F[u].i1);
    await tikla(s, '[data-stk2-mh="kapat-gonder"]', 3500);
    ok("K6 Yönetici üretim düzeyinde kapat (fire 4 + çöz 2 + açıklama): TEK KAP fişi; üretim, adımlar ve işler hesabı kapalı; ayrılan 0; üretim durumu yine «Eksikle kapandı»",
      (await iletiTur(s)) === "ok" && (await uretimDurum(u)) === "eksikle_kapandi/kapali" && Number(ay0) === 2 && (await ayrilan(F[u].i1)) === "0"
      && (await hesap(F[u].k2)) === "kapali" && fark(o6, await yazilanlar()).startsWith("1/"), `${await ileti(s)} · ${fark(o6, await yazilanlar())}`);
    await bolumAc(s, "durum");
    ok("K7 durum: «Eksikle kapandı» + «Malzeme hesabı: Kapalı» ayrı; adımların hesabı kapalı",
      (await s.locator("[data-stk2-mh-malzeme-hesabi]").getAttribute("data-stk2-mh-malzeme-hesabi")) === "kapali"
      && (await s.locator('[data-stk2-mh-adim-hesap="acik"]').count()) === 0);
    ok("K8 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ G — İŞİ VER'İ GERİ AL (Gerici: malzeme_ver + stok.silme) ════════
async function g() {
  console.log("\n── G — İşi Ver'i (ve iadeyi) geri al: engeller önceden, kod + belge");
  const u = "ur-5";
  // Yönetim: ur-5'in kesim işinden 5 iade (İşi Ver'den sonraki işlem → İşi Ver geri alınamaz, M2252).
  await rpc("stk2_iade_al", { atama_id: F[u].k1, satirlar: [{ ihtiyac_id: F[u].i1, girilen_miktar: 5, depo_id: F.A, hedef: "serbest", geldi: true }] });
  const isVer1 = await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'is_ver'", [F[u].k1]);
  const iade1 = await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'iade_al'", [F[u].k1]);
  const x = await ekranAc(DB, { kullanici: "Gerici", adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u, "geri");
    const satir = s.locator(`[data-stk2-mh-geri-islem="${isVer1}"]`);
    const al = await satir.getAttribute("data-stk2-mh-geri-alinabilir");
    const engel = await satir.locator("[data-stk2-mh-geri-engel]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-mh-geri-engel") + " " + z.textContent));
    const dugme = await satir.locator("[data-stk2-mh-geri-al]").isDisabled();
    const o1 = await yazilanlar();
    const r1 = await cagir(s, "stk2_uretim_geri_al", { p: { istek: `dog5g2-${process.pid}`, islem_id: isVer1 } });
    // Engel sırası = önem (stk2_uretim_geri_engel): ilk engel M2252 (aynı iş üzerinde sonraki işlem), ardından aynı iadenin kaynak bağı
    // engelleri (M2250). Sunucu ilk engelin koduyla reddeder ve bütün engelleyen belgeleri sayar.
    ok("G1 İşi Ver (kesim) satırı: engeller ÖNCEDEN kod + belgeyle listelenir (ilk M2252 «sonraki işlem iade_al», ardından M2250 kaynak bağı — hepsi IAD belgesi), düğme kapalı; doğrudan çağrı ilk engelin koduyla (M2252) reddedilir ve aynı belgeyi sayar, hiçbir şey değişmez",
      al === "false" && engel.length >= 1 && /^M2252 /.test(engel[0]) && engel.every((z) => /^M22\d\d .*IAD-/.test(z)) && /iade_al/.test(engel[0]) && dugme
      && /M2252/.test(r1.govde) && /IAD-/.test(r1.govde) && (await yazilanlar()) === o1,
      `${engel.join(" | ")} · ${kisa(r1.govde, 160)}`);
    // G2 — önce iade geri alınır, sonra İşi Ver.
    await tikla(s, `[data-stk2-mh-geri-al="${iade1}"]`, 3500);
    ok("G2 iade geri alındı (bütün bağlı fişleriyle): İAD fişi iptal, usta 25 → 30", (await iletiTur(s)) === "ok" && (await ustaKalan(F[u].k1, F[u].i1)) === "30"
      && JSON.stringify(await islemFisleri(iade1)) === '["IAD(iptal)"]', await ileti(s));
    const satir2 = s.locator(`[data-stk2-mh-geri-islem="${isVer1}"]`);
    const al2 = await satir2.getAttribute("data-stk2-mh-geri-alinabilir");
    const ay0 = await ayrilan(F[u].i1);
    await tikla(s, `[data-stk2-mh-geri-al="${isVer1}"]`, 3500);
    ok("G3 İşi Ver artık engelsiz (ekran yenilendi); geri alındı: UST fişi iptal, iş iptal, usta 0, malzeme ayrılmışa döndü (0 → 30)",
      al2 === "true" && (await iletiTur(s)) === "ok" && JSON.stringify(await islemFisleri(isVer1)) === '["UST(iptal)"]'
      && (await d1("select durum from stk2_atama where id = $1", [F[u].k1])) === "iptal" && (await ustaKalan(F[u].k1, F[u].i1)) === "0"
      && Number(await ayrilan(F[u].i1)) - Number(ay0) === 30, `${al2} · ${await ileti(s)}`);
    // G4 — eksikle kapanmış üretimde (ur-1, K koştuysa) eksikle kapatma satırı Gerici için «yetki yok: üretim · eksikle_kapat».
    if (await say("stk2_uretim_islem", "uretim_id = 'ur-1' and tur = 'eksikle_kapat' and not iptal")) {
      await uretimSec(s, "ur-1", "geri");
      const t = await s.locator('[data-stk2-mh-geri-tur="eksikle_kapat"]').innerText();
      ok("G4 eksikle kapatmanın geri alınması ayrı anahtar ister: Gerici'de «yetki yok: üretim · eksikle_kapat», düğme kapalı",
        /eksikle_kapat/.test(t) && (await s.locator('[data-stk2-mh-geri-tur="eksikle_kapat"] [data-stk2-mh-geri-al]').isDisabled()), kisa(t, 200));
    }
    ok("G5 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ B — YANIT KAYBI (Malzemeci, iade al): aynı istek doğrulanır / yeniden gönderilir; ikinci İAD yok ════════
async function b() {
  console.log("\n── B — yanıt kaybı ve yenileme (Malzemeci, İade al)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_iade_al/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { kullanici: "Malzemeci", mudahale, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  const u = "ur-3", k1 = F[u].k1, i1 = F[u].i1;
  const iadeForm = async (m) => {
    await bolumAc(s, "iade"); await sec(s, "[data-stk2-mh-iade-is]", k1);
    await doldur(s, `[data-stk2-mh-iade-m="${i1}"]`, m); await sec(s, `[data-stk2-mh-iade-depo="${i1}"]`, F.A); await sec(s, `[data-stk2-mh-iade-hedef="${i1}"]`, "serbest");
    await isaret(s, `[data-stk2-mh-iade-geldi="${i1}"]`);
  };
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u); await iadeForm(4);
    kip = "kayip"; giden.length = 0; const o1 = await yazilanlar();
    await tikla(s, '[data-stk2-mh="iade-gonder"]', 4500);
    const b1 = await belirsizKayit(s);
    ok("B1 yanıt kaybı (sunucu işledi, yanıt gelmedi): «sonuç belirsiz», kayıt tür iade_al + gövde saklı; sunucuda TEK İAD; düğme kapalı",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.tur === "iade_al" && fark(o1, await yazilanlar()) === "1/1/1/1/0" && new Set(giden).size === 1 && (await kapali(s, "iade-gonder"))
      && (await ustaKalan(k1, i1)) === "26", `${await ileti(s)} · ${fark(o1, await yazilanlar())}`);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m2 = await ileti(s);
    ok("B2 yenileme sonrası kendiliğinden doğrulandı: «İade al sunucuda İŞLENMİŞ» + İAD fiş no; belirsiz temiz; iade bir kez (usta 26)",
      /İade al sunucuda İŞLENMİŞ/.test(m2) && /IAD-/.test(m2) && !(await belirsizKayit(s)) && (await ustaKalan(k1, i1)) === "26", m2);
    await sekme(s, "malzeme"); await uretimSec(s, u); await iadeForm(1);
    kip = "kes"; giden.length = 0; const o3 = await yazilanlar();
    await tikla(s, '[data-stk2-mh="iade-gonder"]', 4500);
    const b3 = await belirsizKayit(s);
    ok("B3 istek ulaşmadı: «sonuç belirsiz», bu istekle kayıt yok, hiçbir şey yazılmadı", (await iletiTur(s)) === "belirsiz" && b3 && (await say("stk2_istek", `istek = '${b3.istek}'`)) === 0
      && (await yazilanlar()) === o3);
    kip = null; giden.length = 0;
    await tikla(s, '[data-stk2="dogrula"]', 1800);
    const m4a = await ileti(s);
    await tikla(s, '[data-stk2="yeniden-gonder"]', 3500);
    ok("B4 «Durumu doğrula» göremez; «Aynı işlemi yeniden gönder» aynı kimlik + gövdeyle TEK İAD (usta 25), belirsiz temizlendi",
      /görünmüyor/.test(m4a) && giden.length >= 1 && giden.every((z) => z === b3.govde) && !(await belirsizKayit(s)) && fark(o3, await yazilanlar()) === "1/1/1/1/0"
      && (await ustaKalan(k1, i1)) === "25" && /İade al kesinleşti/.test(await ileti(s)), `${m4a} → ${await ileti(s)}`);
    const n = await yazilanlar(); const tekrar = await cagir(s, "stk2_iade_al", b3.govde);
    ok("B5 aynı gövde yeniden gelirse saklı sonuç döner (200); hiçbir sayı değişmez", tekrar.durum === 200 && (await yazilanlar()) === n && (await ustaKalan(k1, i1)) === "25", kisa(tekrar.govde, 120));
    ok("B6 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ İ — İKİ CİHAZ (Malzemeci × 2): bayat aktarım sunucuda reddedilir; kapanış yarışı ════════
async function i() {
  console.log("\n── İ — iki cihaz (Malzemeci + Malzemeci)");
  const x1 = await ekranAc(DB, { kullanici: "Malzemeci", adres: O.TEST_KOK + "test.html" }); const s1 = x1.sayfa;
  const x2 = await ekranAc(DB, { kullanici: "Malzemeci", adres: O.TEST_KOK + "test.html" }); const s2 = x2.sayfa;
  const u = "ur-4", k1 = F[u].k1, i1 = F[u].i1;
  try {
    for (const s of [s1, s2]) { await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u); }
    // Cihaz 1: iade 20 formu; cihaz 2: ur-2 kesim işine aktarım 15 formu — ikisi de ustada 30 gördü.
    await bolumAc(s1, "iade"); await sec(s1, "[data-stk2-mh-iade-is]", k1);
    await doldur(s1, `[data-stk2-mh-iade-m="${i1}"]`, 20); await sec(s1, `[data-stk2-mh-iade-depo="${i1}"]`, F.A); await sec(s1, `[data-stk2-mh-iade-hedef="${i1}"]`, "serbest");
    await isaret(s1, `[data-stk2-mh-iade-geldi="${i1}"]`);
    await bolumAc(s2, "aktar"); await sec(s2, "[data-stk2-mh-akt-kaynak]", k1); await bekle(s2, 1000);
    await sec(s2, "[data-stk2-mh-akt-hedef-uretim]", "ur-2"); await bekle(s2, 1500); await sec(s2, "[data-stk2-mh-akt-hedef]", F["ur-2"].k1); await bekle(s2, 800);
    await doldur(s2, `[data-stk2-mh-akt-m="${i1}"]`, 15);
    const hazir = !(await kapali(s1, "iade-gonder")) && !(await kapali(s2, "aktar-gonder"));
    await tikla(s1, '[data-stk2-mh="iade-gonder"]', 3500);
    const ok1 = (await iletiTur(s1)) === "ok" && (await ustaKalan(k1, i1)) === "10";
    const o2 = await yazilanlar(); const h0 = await ustaKalan(F["ur-2"].k1, F["ur-2"].i1);
    await tikla(s2, '[data-stk2-mh="aktar-gonder"]', 3500);
    const m2 = await ileti(s2);
    ok("İ1 iki cihaz ustada 30 gördü; cihaz 1 20 iade etti (usta 10). Cihaz 2'nin bayat 15'lik aktarımı sunucuda RET (ustada yetmez, ad + kod) — hiçbir şey yazılmadı (kaynak 10, hedef değişmedi), belirsiz değil",
      hazir && ok1 && (await iletiTur(s2)) === "ret" && /M22\d\d/.test(m2) && (await yazilanlar()) === o2 && (await ustaKalan(k1, i1)) === "10"
      && (await ustaKalan(F["ur-2"].k1, F["ur-2"].i1)) === h0 && !(await belirsizKayit(s2)), kisa(m2, 300));
    await bekle(s2, 1000);
    const s2s = await sorun(s2, "aktar");
    ok("İ2 ret sonrası cihaz 2 yenilendi: girilen 15 korunur, ekran «ustada 10 var … fazla» der, düğme kapalı", /ustada 10 var/.test(s2s) && (await kapali(s2, "aktar-gonder")), s2s);
    // İ3 — kapanış yarışı: cihaz 2 iş düzeyinde kapat (fire 10) formu; cihaz 1 önce 4 iade eder → cihaz 2'nin bayat kapanışı M2242/M2220 ret.
    await bolumAc(s2, "kapat"); await sec(s2, "[data-stk2-mh-kapat-duzey]", "atama"); await sec(s2, "[data-stk2-mh-kapat-id]", k1);
    await doldur(s2, `[data-stk2-mh-kapat-fire="${k1}|${i1}"]`, 10); await sec(s2, `[data-stk2-fire-neden="${k1}|${i1}"]`, F.ff);
    await sec(s1, "[data-stk2-mh-iade-is]", k1);
    await doldur(s1, `[data-stk2-mh-iade-m="${i1}"]`, 4); await sec(s1, `[data-stk2-mh-iade-depo="${i1}"]`, F.A); await sec(s1, `[data-stk2-mh-iade-hedef="${i1}"]`, "serbest");
    await isaret(s1, `[data-stk2-mh-iade-geldi="${i1}"]`);
    await tikla(s1, '[data-stk2-mh="iade-gonder"]', 3500);
    const o3 = await yazilanlar();
    await tikla(s2, '[data-stk2-mh="kapat-gonder"]', 3500);
    ok("İ3 kapanış yarışı: cihaz 1 4 iade ettikten sonra cihaz 2'nin bayat kapanışı (fire 10 > ustada 6) sunucuda RET — iş hesabı açık, hiçbir şey yazılmadı",
      (await iletiTur(s2)) === "ret" && (await yazilanlar()) === o3 && (await hesap(k1)) === "acik" && (await ustaKalan(k1, i1)) === "6", await ileti(s2));
    ok("İ4 denetim temiz; iki sayfada da hata yok", (await denetim()).length === 0 && x1.hatalar.length === 0 && x2.hatalar.length === 0,
      `${(await denetim()).join(",")} ${x1.hatalar.join(" | ")} ${x2.hatalar.join(" | ")}`);
  } finally { await x1.tarayici.close(); await x1.k.kapat(); await x2.tarayici.close(); await x2.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("Y")) await y();
    else await q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when k ->> 'id' = 'u-kapat5'
      then jsonb_set(k, '{yetkiler,uretim,eksikle_kapat}', 'true'::jsonb) else k end) from jsonb_array_elements(veri -> 'kullanicilar') k)) where id = 'tekil'`);
    if (SECIM.includes("E")) await e();
    if (SECIM.includes("K")) await k();
    if (SECIM.includes("G")) await g();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("I")) await i();
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
