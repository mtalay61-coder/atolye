#!/usr/bin/env node
// A3 15. TUR EKRAN SINAMASI — açık listedeki zorunlu kullanıcı yolları. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// Kullanıcı (15. tur): "Üretime başlatma yetkisini yetki düzenleyicisine ekle. Başlatma, Teslim Al ve iş verme iptali için bağlı belgeleri
// birlikte ele alan geri alma ekranlarını tamamla. Telafi açma/verme ve hurda akıbet hareketi ekranlarını, ilgili geri alma yollarıyla
// tamamla. Fire nedenlerini Tanımlar'dan kimlikle seçtir; ek açıklama serbest kalsın. M2243 kapanış reddinden ilgili yolda bağlarına
// ulaşılabilsin. Ara proses tamiri ile stoktaki mamul tamirini ayrı tut. Desteklenmeyen yollar açıkça reddedilsin."
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1. Fikstür YÖNETİM bağlantısıyla; ekran adımları Yönetici ya da dar yetkili «Gerici6» ile.
//   Gerici6 — stok: goruntuleme + silme; uretim: goruntuleme + malzeme_ver (uretim_baslat / teslim_al / stok.ayirma YOK).
// Bölümler: D dar yetki (önce) · T Tanımlar (FIRE nedeni) + yetki düzenleyici (uretim_baslat) · F Teslim Al fire nedeni + hurda ·
//   H hurda akıbeti + telafi aç · V İşi Ver telafi işi / ara proses tamiri / stoktaki mamul tamiri reddi · R tamir teslimi ·
//   G bağımlılık sırasıyla geri alma (telafi işi → telafi → akıbet → Teslim Al → İşi Ver'ler → başlatma) + iş verme iptali geri alma ·
//   M M2243 → İhtiyaçlar'da yolda bağı.
// Kopya sonda silinir (A3E_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı koşusu yok.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3e6-ekran.js [D,T,F,H,V,R,G,M]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const { receteYap, receteYaz, dogrula } = require("./recete-yardim");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3e6_${process.pid}`;
const SECIM = (process.argv[2] || "D,T,F,H,V,R,G,M").split(",");
const SURUM = (require("fs").readFileSync(path.join(__dirname, "../../src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 500) : ""}`); };
const V = { S40: "vry-ekr-Siyah-40", T41: "vry-ekr-Taba-41" };
const B40 = "b-40";
const UE = "ekr-bot";
const PR = { kesim: "prs-e6-kesim", saya: "prs-e6-saya" };
const PER = { bir: "per-e6-1" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const rpc = async (fn, yuk) => d1(`select ${fn}($1::jsonb)`, [JSON.stringify({ istek: `e6k-${process.pid}-${++istekNo}`, ...yuk })]);
const ADIMLAR = [{ sira: 1, proses_id: PR.kesim }, { sira: 2, proses_id: PR.saya }];
const IHT = [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 30 }, { adim_sira: 2, varyant_id: V.T41, girilen_miktar: 4 }];
const URETIMLER = ["ur-1", "ur-2", "ur-3", "ur-4"];

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.B = await d1("select stk2_depo_ekle('Depo B')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  F.ff = await d1("select stk2_neden_ekle('Kesim firesi', '{FIRE}')");
  F.cik = await d1("select stk2_neden_ekle('Sayım farkı', '{CIK}')");
  F.hdKonum = (await rpc("stk2_hurda_durum_kaydet", { ad: "Depoda bekliyor", konum_gerekli: true })).id;
  F.hdImha = (await rpc("stk2_hurda_durum_kaydet", { ad: "İmha edildi", konum_gerekli: false })).id;
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);
  const kul = (id, ad, yetkiler) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`, yetkiler });
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb), '{prosesler}',
    coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [JSON.stringify([
    kul("u-geri6", "Gerici6", { stok: { goruntuleme: true, silme: true }, uretim: { goruntuleme: true, malzeme_ver: true } }),
  ]), JSON.stringify([{ id: PR.kesim, ad: "E6 kesim", sira: 1 }, { id: PR.saya, ad: "E6 saya", sira: 2 }])]);
  await q(`insert into cariler (id, unvan, tip, ek) values ('${PER.bir}', 'E6 usta Bir', 'Personel', null)`);
  for (const [v, m] of [[V.S40, 400], [V.T41, 50]]) await rpc("stk2_fis_yaz", { tur: "GIR", satirlar: [{ varyant_id: v, depo_id: F.A, girilen_miktar: m }] });
  await q(`insert into uretim (id, siparis_no, urun_id, adet, renk, ek, beden_miktarlari, asama) values ${URETIMLER.map((u, i) => `('${u}', 'SNM-E6-${i + 1}', '${UE}', 10, 'Siyah',
    '{"renkId": "r-siyah", "olcuIdleri": {"40": "${B40}"}}'::jsonb, '[{"beden": "40", "miktar": 10}]'::jsonb, 'Planlandı')`).join(", ")}`);
  const yap = await receteYap(c, { urun: UE, adet: 10, adimlar: ADIMLAR, ihtiyaclar: IHT });
  yap.recete = yap.recete.map((r) => ({ ...r, mamulRenk: "Siyah", mamulRenkId: "r-siyah" }));
  await receteYaz(c, UE, yap);
  const dg = await dogrula(c, UE); if (!dg.ok) throw new Error("reçete doğrulanamadı: " + JSON.stringify(dg).slice(0, 300));
  for (const u of URETIMLER) {
    const hesap_iz = (await q("select stk2_recete_ihtiyac($1) h", [u]))[0].h.hesap_iz;
    // ur-4: kesim malzemesinin 20'si ayrılır — kalan 10 alış siparişine YOLDA bağlanır (M2243 kapanış reddi için).
    await rpc("stk2_uretim_baslat", { uretim_id: u, hesap_iz, ayirma: [{ proses_id: PR.kesim, varyant_id: V.S40, depo_id: F.A, girilen_miktar: u === "ur-4" ? 20 : 30 },
      { proses_id: PR.saya, varyant_id: V.T41, depo_id: F.A, girilen_miktar: 4 }] });
    F[u] = { a1: await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 1", [u]), a2: await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 2", [u]),
      i1: await d1("select v.ihtiyac_id from stk2_uretim_ihtiyac_v v where v.uretim_id = $1 and v.adim_sira = 1", [u]),
      i2: await d1("select v.ihtiyac_id from stk2_uretim_ihtiyac_v v where v.uretim_id = $1 and v.adim_sira = 2", [u]) };
    F[u].baslat = await d1("select id from stk2_uretim_islem where uretim_id = $1 and tur = 'baslat'", [u]);
    if (u === "ur-4") continue;
    F[u].k1 = (await rpc("stk2_is_ver", { adim_id: F[u].a1, personel_id: PER.bir, adet: 10, satirlar: [{ ihtiyac_id: F[u].i1, depo_id: F.A, girilen_miktar: 30 }] })).atama_id;
    F[u].k2 = (await rpc("stk2_is_ver", { adim_id: F[u].a2, personel_id: PER.bir, adet: 10, satirlar: [{ ihtiyac_id: F[u].i2, depo_id: F.A, girilen_miktar: 4 }] })).atama_id;
  }
  // ur-2: kesim 10 sağlam teslim; saya (SON adım) 5 sağlam + 5 mamul stoğa → kesimin 5'i stoğa girmemiş (ara proses tamiri yapılabilir).
  await rpc("stk2_teslim_al", { atama_id: F["ur-2"].k1, adet: 10, bedenler: [{ olcu_id: B40, adet: 10 }], satirlar: [{ ihtiyac_id: F["ur-2"].i1, tur: "tuketim", girilen_miktar: "30" }] });
  await rpc("stk2_teslim_al", { atama_id: F["ur-2"].k2, adet: 5, bedenler: [{ olcu_id: B40, adet: 5 }], satirlar: [{ ihtiyac_id: F["ur-2"].i2, tur: "tuketim", girilen_miktar: "2" }],
    mamul: [{ varyant_id: V.S40, depo_id: F.A, girilen_miktar: 5 }] });
  // ur-3: saya işinin tamamı iş verme iptaliyle kapanır (malzeme ustada kalır).
  F["ur-3"].iptal = (await rpc("stk2_is_iptal", { atama_id: F["ur-3"].k2, kalan_adet: 10, gerekce: "sınama: saya başka atölyeye" }));
  F["ur-3"].iptalIslem = await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'is_iptal'", [F["ur-3"].k2]);
  // ur-4: alış siparişi kalemi + 10 yolda bağı (kesim ihtiyacı).
  await q(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-e6', 'Alış', 'AS-E6-1', 'inc-musteri', 'Onaylandı') on conflict (id) do nothing`);
  await q(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, birim, ek) values ('kk-e6', 'as-e6', '${UE}', 'Ekran Bot', 'Siyah', '40', 10, 'Çift', $1::jsonb)`,
    [JSON.stringify({ stk2: { varyant_id: V.S40, birim_id: F.cf } })]);
  const y = await rpc("stk2_yolda_yaz", { satirlar: [{ alis_kalem_id: "kk-e6", ihtiyac_id: F["ur-4"].i1, yon: "bagla", girilen_miktar: 10 }] });
  if (!y) throw new Error("yolda bağı yazılamadı");
}
const say = async (t, w = "true") => Number(await d1(`select count(*)::int from ${t} where ${w}`));
const yazilanlar = async () => `${await say("stk2_fis")}/${await say("stk2_usta_hareket")}/${await say("stk2_uretim_islem")}/${await say("stk2_istek")}/${await say("stk2_uretim_islem", "iptal")}`;
const fark = (a, b) => b.split("/").map((n, i) => Number(n) - Number(a.split("/")[i])).join("/");
const ustaKalan = async (a, ih) => (await q("select coalesce(trim_scale(sum(kalan))::text, '0') k from stk2_usta_v where atama_id = $1 and ihtiyac_id = $2", [a, ih]))[0].k;
const ayrilan = async (ih) => (await q("select coalesce(trim_scale(sum(miktar))::text, '0') a from stk2_tahsis_bakiye where ihtiyac_id = $1", [ih]))[0].a;
const denetim = async () => [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
  ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);
const yetkiOku = async (id) => (await q(`select k -> 'yetkiler' -> 'uretim' y from tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k where id = 'tekil' and k ->> 'id' = $1`, [id]))[0];
const islemFisleri = async (islem) => (await q("select f.tur, f.iptal from stk2_uretim_islem_fis x join stk2_fis f on f.id = x.fis_id where x.islem_id = $1 order by x.sira", [islem])).map((r) => `${r.tur}${r.iptal ? "(iptal)" : ""}`);
const islemIptal = async (id) => d1("select iptal from stk2_uretim_islem where id = $1", [id]);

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

// ════════ D — DAR YETKİ (Gerici6, önce): geri alma satırları eksik anahtarı adıyla söyler ════════
async function dOnce(asama) {
  console.log(`\n── D${asama} — Gerici6 geri alma satırlarında eksik yetki (${asama === 1 ? "yetki düzenleyiciden ÖNCE" : "uretim_baslat verildikten SONRA"})`);
  const x = await ekranAc(DB, { kullanici: "Gerici6", adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, "ur-2", "geri");
    const b = await geriBilgi(s, F["ur-2"].baslat);
    const tIslem = await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'teslim_al'", [F["ur-2"].k2]);
    const t = await geriBilgi(s, tIslem);
    const o = await yazilanlar();
    const z = await cagir(s, "stk2_uretim_geri_al", { p: { istek: `dog6b-${process.pid}-${asama}`, islem_id: F["ur-2"].baslat } });
    if (asama === 1) {
      ok("D1 Gerici6 (stok·silme + malzeme_ver): başlatma satırı belgeleriyle (AYR) listelenir, «üretim · uretim_baslat» ve «stok · ayirma (başlatmanın ayırma fişi)» eksik yazılı, düğme kapalı; Teslim Al satırı «üretim · teslim_al» eksik, kapalı; doğrudan çağrı 42501, hiçbir şey yazılmadı",
        b.tur === "baslat" && /AYR/.test(b.belge || "") && /uretim_baslat/.test(b.metin) && /stok · ayirma/.test(b.metin) && b.kapali
        && t.tur === "teslim_al" && /teslim_al/.test(t.metin) && t.kapali && /42501/.test(z.govde) && (await yazilanlar()) === o, `başlat [${b.tur} ${b.belge} ${b.kapali}] ${yetkiParca(b)} · teslim [${t.tur} ${t.kapali}] ${yetkiParca(t)} · ${kisa(z.govde, 100)}`);
    } else {
      ok("D3 yetki düzenleyiciden uretim_baslat verildikten sonra (yeni oturum): başlatma satırında yalnız «stok · ayirma» eksik kalır (ayırma fişi çözülecek), düğme yine kapalı; sunucu da reddeder",
        b.tur === "baslat" && !/uretim_baslat/.test(b.metin) && /stok · ayirma/.test(b.metin) && b.kapali && /42501/.test(z.govde) && (await yazilanlar()) === o, `başlat [${b.tur} ${b.kapali}] ${yetkiParca(b)} · ${kisa(z.govde, 100)}`);
    }
    ok(`D${asama}b sayfa hatası yok`, x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ T — TANIMLAR: FIRE nedeni + yetki düzenleyici uretim_baslat ════════
async function t() {
  console.log("\n── T — Tanımlar: «Üretim firesi» nedeni; yetki düzenleyicide «Üretime başlat (yeni model)»");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "tanim");
    const fireKutu = await s.locator('[data-stk2="yeni-neden-fire"]').count();
    await doldur(s, '[data-stk2="yeni-neden"]', "Dikiş firesi");
    await s.locator('[data-stk2-nedenler] label:has-text("Çıkış") input').uncheck(); await bekle(s, 200);
    await isaret(s, '[data-stk2="yeni-neden-fire"]');
    await tikla(s, '[data-stk2="neden-ekle"]', 2500);
    const r = (await q("select id, turler from stk2_neden where ad = 'Dikiş firesi'"))[0];
    F.ff2 = r && r.id;
    const liste = r ? await metin(s, `[data-stk2-neden="${r.id}"]`) : "";
    ok("T1 Tanımlar › Stok fişi nedenleri: «Üretim firesi» kutusu var; yalnız FIRE işaretli neden eklendi (turler {FIRE}), listede «Üretim firesi» yazar",
      fireKutu === 1 && r && JSON.stringify(r.turler) === '["FIRE"]' && /Üretim firesi/.test(liste), `${JSON.stringify(r)} · ${liste} · ${await ileti(s)}`);
    await tanimlarKullanici(s, "Gerici6");
    const kutu = s.locator('[data-stk2-yetki="uretim.uretim_baslat"][data-stk2-yetki-kullanici="Gerici6"]');
    const var_ = await kutu.count();
    const etiket = var_ ? kisa(await kutu.locator("xpath=..").innerText(), 200) : "";
    if (var_) await kutu.check();
    let y = null; for (let i = 0; i < 30; i++) { y = await yetkiOku("u-geri6"); if (y && y.y && y.y.uretim_baslat === true) break; await bekle(s, 300); }
    ok("T2 Yönetici yetki düzenleyicisinde «Üretime başlat (yeni model)» kutusu var; Gerici6'ya verdi (uretim_baslat = true; teslim_al / eksikle_kapat VERİLMEDİ)",
      var_ === 1 && /Üretime başlat/.test(etiket) && y && y.y && y.y.uretim_baslat === true && !y.y.teslim_al && !y.y.eksikle_kapat, `${etiket} · ${JSON.stringify(y)}`);
    ok("T3 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ F — TESLİM AL: hurda + fire (neden kimlikle, açıklama serbest) ════════
async function f() {
  console.log("\n── F — Teslim Al: sağlam 7 + hurda 2 + fire 1 (neden Tanımlar'dan, ek açıklama serbest)");
  const u = "ur-1";
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s); await sekme(s, "teslim"); await tUretimAc(s, u); await tIsSec(s, F[u].k1);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 7); await doldur(s, `[data-stk2-teslim-hurda="${B40}"]`, 2); await bekle(s, 1500);
    await doldur(s, "[data-stk2-teslim-hurda-gerekce]", "dikiş kaydı");
    await sec(s, "[data-stk2-teslim-hurda-durum]", F.hdKonum); await sec(s, "[data-stk2-teslim-hurda-konum]", F.B);
    await doldur(s, `[data-stk2-teslim-fire="${F[u].i1}"]`, 1);
    const sr1 = await tSorun(s); const kapali1 = await s.locator('[data-stk2="teslim-gonder"]').isDisabled();
    const secenek = await s.locator(`[data-stk2-fire-neden="${F[u].i1}"] option`).evaluateAll((l) => l.map((o) => o.value).filter(Boolean));
    await sec(s, `[data-stk2-fire-neden="${F[u].i1}"]`, F.ff);
    await doldur(s, `[data-stk2-fire-aciklama="${F[u].i1}"]`, "  pastal kayması ");
    const sr2 = await tSorun(s);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    const p = sonGovde("stk2_teslim_al");
    const isl = await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'teslim_al' order by olusturma desc limit 1", [F[u].k1]);
    const fr = (await q("select neden_id, aciklama, trim_scale(miktar)::text m, islem_tur tur, gecerli from stk2_uretim_fire_v where islem_id = $1", [isl]));
    F[u].teslim = isl; F[u].hurda = isl;
    ok("F1 fire > 0 ve neden yok → «fire nedeni seçilmeli» sorunu, düğme kapalı; seçenekler YALNIZ etkin FIRE türlü nedenler (Kesim firesi + Tanımlar'da eklenen Dikiş firesi; ÇIK nedeni «Sayım farkı» yok)",
      /fire nedeni seçilmeli/.test(sr1) && kapali1 && secenek.includes(F.ff) && !secenek.includes(F.cik) && (!F.ff2 || secenek.includes(F.ff2)) && !/fire nedeni/.test(sr2), `${sr1} · ${JSON.stringify(secenek)} · ${sr2}`);
    const fs_ = p && (p.satirlar || []).find((z) => z.tur === "fire");
    ok("F2 gönderim: yükte fire satırı neden_id (kimlik) + açıklama; sunucu kaydı stk2_uretim_fire_v: neden kimliği, açıklama kırpılmış «pastal kayması», miktar 1, tür teslim_al, geçerli; hurda 2 ayrı kayıt",
      (await iletiTur(s)) === "ok" && fs_ && fs_.neden_id === F.ff && /pastal kayması/.test(fs_.aciklama || "") && fr.length === 1 && fr[0].neden_id === F.ff && fr[0].aciklama === "pastal kayması"
      && fr[0].m === "1" && fr[0].gecerli === true && (await say("stk2_uretim_hurda", `islem_id = '${isl}'`)) === 1, `${JSON.stringify(fs_)} · ${JSON.stringify(fr)} · ${await ileti(s)}`);
    ok("F3 denetim temiz (U22 fire kaydı fişle tutarlı); sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ H — HURDA AKIBETİ + TELAFİ AÇ (Malzeme hesabı › Hurda / telafi) ════════
async function h() {
  console.log("\n── H — hurda akıbet hareketi + telafi aç");
  const u = "ur-1";
  const hId = F[u].hurda || await d1("select hurda_islem_id from stk2_hurda_v where uretim_id = $1 limit 1", [u]);
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u, "hurda");
    const d0 = await oznitelik(s, `[data-stk2-mh-hurda-satir="${hId}"] [data-stk2-mh-hurda-durum]`, "data-stk2-mh-hurda-durum");
    await tikla(s, `[data-stk2-mh-hurda-sec="${hId}"]`, 800);
    const gecmis0 = await s.locator("[data-stk2-mh-hareket]").count();
    const srA = await sorun(s, "akibet");
    await sec(s, "[data-stk2-mh-akibet-durum]", F.hdImha); await doldur(s, "[data-stk2-mh-akibet-aciklama]", "yakıldı");
    govdeler.length = 0;
    await tikla(s, "[data-stk2-mh-akibet-gonder]", 3000);
    const pa = sonGovde("stk2_hurda_akibet");
    const hv = (await q("select durum_ad, hareket_sayisi::int n, son_aciklama from stk2_hurda_v where hurda_islem_id = $1", [hId]))[0];
    const ilkHareket = await d1("select hareket_id from stk2_hurda_hareket_v where hurda_islem_id = $1 and islem_tur = 'teslim_al'", [hId]);
    ok("H1 hurda satırı güncel akıbetle («Depoda bekliyor · Depo B»); seçince geçmiş (1 hareket); durum seçilmeden sorun yazılı; «İmha edildi» (konum istemez) + açıklama → yükte onceki_hareket_id = son hareket; hurda 2 hareket, durum İmha edildi",
      d0 === "Depoda bekliyor" && gecmis0 === 1 && /durum/.test(srA) && (await iletiTur(s)) === "ok" && pa && pa.onceki_hareket_id === ilkHareket && pa.durum_id === F.hdImha
      && hv && hv.durum_ad === "İmha edildi" && hv.n === 2 && hv.son_aciklama === "yakıldı", `${d0} · ${srA} · ${JSON.stringify(pa)} · ${JSON.stringify(hv)} · ${await ileti(s)}`);
    // H2 — bayat cihaz: eski önceki_hareket_id ile aynı akıbet → sunucu M2229 (ekran ret iletisi).
    const o2 = await yazilanlar();
    const z = await cagir(s, "stk2_hurda_akibet", { p: { istek: `dog6a-${process.pid}`, hurda_islem_id: hId, onceki_hareket_id: ilkHareket, durum_id: F.hdKonum, konum_depo_id: F.A } });
    ok("H2 bayat önceki hareketle akıbet → M2229 ret; hiçbir şey yazılmadı", /M2229/.test(z.govde) && (await yazilanlar()) === o2, kisa(z.govde, 160));
    // H3 — telafi aç: beden / başlangıç adımı / adet (≤ hurda) / gerekçe.
    await uretimSec(s, u, "hurda"); await tikla(s, `[data-stk2-mh-hurda-sec="${hId}"]`, 800);
    await sec(s, "[data-stk2-mh-telafi-beden]", B40); await sec(s, "[data-stk2-mh-telafi-adim]", F[u].a1);
    await doldur(s, "[data-stk2-mh-telafi-adet]", 3);
    const srT1 = await sorun(s, "telafi");
    await doldur(s, "[data-stk2-mh-telafi-adet]", 2);
    const srT2 = await sorun(s, "telafi");
    await doldur(s, "[data-stk2-mh-telafi-gerekce]", "hurdanın yerine yeniden kesim");
    govdeler.length = 0;
    await tikla(s, "[data-stk2-mh-telafi-gonder]", 3000);
    const pt = sonGovde("stk2_uretim_telafi");
    const tv = (await q("select telafi_islem_id, trim_scale(adet)::text a, baslangic_adim_id b, olcu_id o, varyant_id v, gecerli g from stk2_uretim_telafi_v where hurda_islem_id = $1", [hId]));
    F[u].telafi = tv[0] && tv[0].telafi_islem_id;
    ok("H3 telafi aç: adet 3 > hurda 2 → sorun; 2 + gerekçe → yük {hurda_islem_id, baslangic_adim_id (kesim), olcu_id 40, adet 2, gerekçe}; telafi kaydı adet 2, varyant Siyah-40, geçerli; listede görünür",
      /2/.test(srT1) && srT1 !== "" && /gerekçe/i.test(srT2) && (await iletiTur(s)) === "ok" && pt && pt.hurda_islem_id === hId && pt.baslangic_adim_id === F[u].a1 && pt.olcu_id === B40 && Number(pt.adet) === 2
      && tv.length === 1 && tv[0].a === "2" && tv[0].v === V.S40 && tv[0].g === true && (await s.locator(`[data-stk2-mh-telafi="${F[u].telafi}"]`).count()) === 1,
      `${srT1} · ${srT2} · ${JSON.stringify(pt)} · ${JSON.stringify(tv)} · ${await ileti(s)}`);
    ok("H4 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ V — İŞİ VER: telafi işi; ara proses tamiri; stoktaki mamul tamiri AÇIK RET ════════
async function v() {
  console.log("\n── V — İşi Ver: telafi işi / ara proses tamiri / stoktaki mamul tamiri reddi");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s); await sekme(s, "isver");
    // V1 — telafi işi (ur-1): kapasite adım adım.
    let u = "ur-1";
    const tlf = F[u].telafi || await d1("select telafi_islem_id from stk2_uretim_telafi_v where uretim_id = $1 and gecerli", [u]);
    await vUretimAc(s, u);
    const turler = await s.locator("[data-stk2-isver-tur] option").evaluateAll((l) => l.map((o) => o.value));
    await sec(s, "[data-stk2-isver-tur]", "telafi"); await sec(s, "[data-stk2-isver-telafi]", tlf);
    await sec(s, "[data-stk2-isver-adim]", F[u].a2); await bekle(s, 800);
    const k2 = await oznitelik(s, "[data-stk2-isver-telafi-kalan]", "data-stk2-isver-telafi-kalan");
    await sec(s, "[data-stk2-isver-adim]", F[u].a1); await bekle(s, 1200);
    const k1 = await oznitelik(s, "[data-stk2-isver-telafi-kalan]", "data-stk2-isver-telafi-kalan");
    const dag = await s.locator("[data-stk2-isver-dagitilabilir]").count();
    await sec(s, "[data-stk2-isver-usta]", PER.bir); await doldur(s, "[data-stk2-isver-adet]", 3);
    const sr3 = await vSorun(s);
    await doldur(s, "[data-stk2-isver-adet]", 2);
    const sr2 = await vSorun(s);
    govdeler.length = 0;
    const kap = await s.locator('[data-stk2="isver-gonder"]').isDisabled();
    await tikla(s, '[data-stk2="isver-gonder"]', 3500);
    const pv = sonGovde("stk2_is_ver");
    const ta = (await q("select id, tur, telafi_islem_id t, trim_scale(adet)::text a from stk2_atama where telafi_islem_id = $1", [tlf]));
    F[u].kT = ta[0] && ta[0].id;
    ok("V1 İş türü seçimi (normal / telafi / tamir); telafi işi: saya adımı telafi aralığının (kesim → hurdanın adımı kesim) DIŞINDA — «bu adım telafiden iş alamaz»; kesimde kalan 2 (= telafi adedi); «Dağıtılabilir» normal işe özgü, gösterilmez; 3 > 2 sorun; 2 → yükte telafi_islem_id, sunucuda telafi işi",
      ["normal", "telafi", "tamir"].every((z) => turler.includes(z)) && k2 === "yok" && k1 === "2" && dag === 0 && sr3 !== "" && !kap && (await iletiTur(s)) === "ok"
      && pv && pv.telafi_islem_id === tlf && !pv.tamir_kaynak_atama_id && ta.length === 1 && ta[0].a === "2" && ta[0].tur === "normal",
      `${JSON.stringify(turler)} · ${k2}/${k1} · ${sr3} · ${sr2} · ${JSON.stringify(pv)} · ${JSON.stringify(ta)} · ${await ileti(s)}`);
    // V2 — tamir (ur-2): son adım kaynağı (stoktaki mamul) AÇIK RET; ara proses kaynağı (kesim) tamir edilir.
    u = "ur-2";
    await yenile(s); await modulAc(s); await sekme(s, "isver");
    await vUretimAc(s, u);
    await sec(s, "[data-stk2-isver-tur]", "tamir");
    const kaynak = await s.locator("[data-stk2-isver-kaynak] option").evaluateAll((l) => l.filter((o) => o.value).map((o) => `${o.value}:${o.getAttribute("data-stk2-isver-kaynak-son")}`));
    await sec(s, "[data-stk2-isver-kaynak]", F[u].k2); await sec(s, "[data-stk2-isver-adim]", F[u].a2); await sec(s, "[data-stk2-isver-usta]", PER.bir); await doldur(s, "[data-stk2-isver-adet]", 1);
    const ret = await oznitelik(s, "[data-stk2-isver-tamir-ret]", "data-stk2-isver-tamir-ret");
    const srS = await vSorun(s); const kapS = await s.locator('[data-stk2="isver-gonder"]').isDisabled();
    ok("V2 stoktaki mamul tamiri (kaynak saya = son adım, teslim stoğa girdi): seçenek «son adım» işaretli; M2221 açık ret satırı; sorun «DESTEKLENMİYOR … stoktaki mamul tamiri», düğme kapalı — tamamlandı sayılmaz",
      kaynak.includes(`${F[u].k1}:false`) && kaynak.includes(`${F[u].k2}:true`) && ret === "M2221" && /DESTEKLENMİYOR/.test(srS) && /stoktaki mamul/.test(srS) && kapS, `${JSON.stringify(kaynak)} · ${ret} · ${srS}`);
    await sec(s, "[data-stk2-isver-adim]", F[u].a1); await sec(s, "[data-stk2-isver-kaynak]", F[u].k1); await doldur(s, "[data-stk2-isver-adet]", 6);
    const kalanT = await oznitelik(s, "[data-stk2-isver-tamir-kalan]", "data-stk2-isver-tamir-kalan");
    const o3 = await yazilanlar();
    await tikla(s, '[data-stk2="isver-gonder"]', 3500);
    const m3 = await ileti(s); const t3 = await iletiTur(s);
    ok("V3 ara proses tamiri, kesim kaynağı: 6 adet — kesimin 10'unun 5'i saya üzerinden stoğa girdi, stoğa girmemiş 5 → sunucu M2221 ile AÇIKÇA reddeder; hiçbir şey yazılmaz",
      t3 === "ret" && /M2221/.test(m3) && (await yazilanlar()) === o3, `${kalanT} · ${m3}`);
    await doldur(s, "[data-stk2-isver-adet]", 2);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="isver-gonder"]', 3500);
    const pt = sonGovde("stk2_is_ver");
    const tm = (await q("select id, tur, kaynak_atama_id k, trim_scale(adet)::text a from stk2_atama where uretim_id = $1 and tur = 'tamir'", [u]));
    F[u].kTamir = tm[0] && tm[0].id;
    ok("V4 ara proses tamiri 2 adet: yükte tamir_kaynak_atama_id = kesim işi (telafi yok); sunucuda tür «tamir», kaynak kesim; tamir işi üretim adedine sayılmaz",
      (await iletiTur(s)) === "ok" && pt && pt.tamir_kaynak_atama_id === F[u].k1 && !pt.telafi_islem_id && tm.length === 1 && tm[0].k === F[u].k1 && tm[0].a === "2", `${JSON.stringify(pt)} · ${JSON.stringify(tm)} · ${await ileti(s)}`);
    ok("V5 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ R — TAMİR TESLİMİ: yalnız sağlam adet; hurda / beden yok; mamul girişi yok ════════
async function r() {
  console.log("\n── R — tamir teslimi (ara proses)");
  const u = "ur-2"; const kT = F[u].kTamir || await d1("select id from stk2_atama where uretim_id = $1 and tur = 'tamir'", [u]);
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s); await sekme(s, "teslim"); await tUretimAc(s, u); await tIsSec(s, kT);
    const tamirMetin = await metin(s, "[data-stk2-teslim-tamir]");
    const hurdaKapali = await s.locator('[data-stk2-teslim-hurda="-"]').isDisabled();
    await doldur(s, '[data-stk2-teslim-saglam="-"]', 2); await bekle(s, 1200);
    const sr = await tSorun(s);
    const mam0 = await say("stk2_fis", "tur = 'MAM'");
    govdeler.length = 0;
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    const p = sonGovde("stk2_teslim_al");
    const a = (await q("select trim_scale(teslim_adet)::text t, trim_scale(hurda_adet)::text h from stk2_atama where id = $1", [kT]))[0];
    ok("R1 tamir işi: «tamir — mamul girişi / varyant yok», hurda girişi kapalı; sağlam 2 → yükte bedenler / hurda / mamul YOK; sunucuda teslim 2, MAM fişi yazılmadı",
      /tamir/.test(tamirMetin) && hurdaKapali && (await iletiTur(s)) === "ok" && p && !p.bedenler && !p.hurda_adet && !p.mamul && a && a.t === "2" && a.h === "0"
      && (await say("stk2_fis", "tur = 'MAM'")) === mam0, `${tamirMetin} · ${sr} · ${JSON.stringify(p)} · ${JSON.stringify(a)} · ${await ileti(s)}`);
    ok("R2 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ G — GERİ ALMA: bağımlılık sırasıyla, bütün bağlı belgeleriyle ════════
async function g() {
  console.log("\n── G — geri alma: telafi işi → telafi → akıbet → Teslim Al → İşi Ver'ler → başlatma; iş verme iptali");
  const u = "ur-1";
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u, "geri");
    const sira = await geriSira(s);
    const isl = async (tur, ek = "") => d1(`select id from stk2_uretim_islem where uretim_id = $1 and tur = $2 and not iptal ${ek} order by olusturma desc limit 1`, [u, tur]);
    const tes = await isl("teslim_al"); const tb = await geriBilgi(s, tes);
    const bs = await geriBilgi(s, F[u].baslat);
    ok("G1 liste en yeni işlem üstte (İşi Ver[telafi] → telafi → hurda_akibet → teslim_al → İşi Ver → İşi Ver → başlat); Teslim Al satırı bağlı belgelerini (TUK…) gösterir ve sonraki telafi / akıbet yüzünden ENGELLİ; başlatma satırı AYR + UST bağlı belgeleri gösterir",
      JSON.stringify(sira) === JSON.stringify(["is_ver", "telafi", "hurda_akibet", "teslim_al", "is_ver", "is_ver", "baslat"]),
      `${JSON.stringify(sira)} · teslim ${JSON.stringify(tb)} · başlat ${JSON.stringify(bs)}`);
    ok("G1b Teslim Al geri alınamaz (engel kod + belge), düğme kapalı; başlatma da engelli",
      tb.al === "false" && tb.kapali && /TUK/.test(tb.belge || "") && bs.al === "false" && /AYR/.test(bs.belge || ""), `${JSON.stringify(tb)} · ${JSON.stringify(bs)}`);
    const sonuc = [];
    for (let i = 0; i < 8; i++) {
      const ilk = s.locator("[data-stk2-mh-geri-islem]").first();
      if (!(await ilk.count())) break;
      const id = await ilk.getAttribute("data-stk2-mh-geri-islem"); const tur = await ilk.getAttribute("data-stk2-mh-geri-tur");
      const al = await ilk.getAttribute("data-stk2-mh-geri-alinabilir");
      if (al !== "true") { sonuc.push(`${tur}:ENGELLİ`); break; }
      await tikla(s, `[data-stk2-mh-geri-al="${id}"]`, 3500);
      sonuc.push(`${tur}:${await iletiTur(s)}:${await islemIptal(id)}:${(await islemFisleri(id)).join("+")}`);
      if (tur === "teslim_al") {
        const fr = await d1("select gecerli from stk2_uretim_fire_v where islem_id = $1", [id]);
        const hv = await d1("select gecerli from stk2_hurda_v where hurda_islem_id = $1", [id]);
        sonuc.push(`fire:${fr} hurda:${hv} usta:${await ustaKalan(F[u].k1, F[u].i1)}`);
      }
      if (tur === "telafi") sonuc.push(`telafi:${await d1("select gecerli from stk2_uretim_telafi_v where telafi_islem_id = $1", [id])}`);
      if (tur === "hurda_akibet") sonuc.push(`durum:${await d1("select durum_ad from stk2_hurda_v where uretim_id = $1", [u])}`);
      await uretimSec(s, u, "geri");
    }
    const hepsi = sonuc.filter((z) => /^[a-z_]+:(ok|ret|belirsiz|):/.test(z));
    ok("G2 sırayla (her adımda ekran yenilenir, en üstteki engelsiz): telafi işi, telafi, akıbet, Teslim Al (fire + hurda geçersiz, usta 30'a döner), iki İşi Ver ve başlatma geri alındı; her biri bütün bağlı fişleriyle iptal",
      hepsi.length === 7 && hepsi.every((z) => /:ok:true:/.test(z) || /:ok:true$/.test(z)) && sonuc.includes("telafi:false") && sonuc.includes("durum:Depoda bekliyor")
      && sonuc.some((z) => z === "fire:false hurda:false usta:30") && /AYR\(iptal\)/.test(sonuc.find((z) => z.startsWith("baslat:")) || "")
      && (await say("stk2_uretim_islem", `uretim_id = '${u}' and not iptal`)) === 0, sonuc.join(" | "));
    // G3 — iş verme iptalinin geri alınması (ur-3): iş yeniden açılır.
    await uretimSec(s, "ur-3", "geri");
    const ib = await geriBilgi(s, F["ur-3"].iptalIslem);
    await tikla(s, `[data-stk2-mh-geri-al="${F["ur-3"].iptalIslem}"]`, 3500);
    const at = (await q("select trim_scale(iptal_adet)::text i, durum from stk2_atama where id = $1", [F["ur-3"].k2]))[0];
    ok("G3 iş verme iptali satırı (en üstte, engelsiz) geri alındı: iş yeniden açık (iptal adedi 0), işlem iptal",
      ib.tur === "is_iptal" && ib.al === "true" && (await iletiTur(s)) === "ok" && at.i === "0" && at.durum !== "iptal" && (await islemIptal(F["ur-3"].iptalIslem)) === true,
      `${JSON.stringify(ib)} · ${JSON.stringify(at)} · ${await ileti(s)}`);
    ok("G4 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ M — M2243: kapanışı durduran yolda bağından İhtiyaçlar'a ════════
async function m() {
  console.log("\n── M — malzeme kapanışında yolda bağı (M2243) → İhtiyaçlar'da o ihtiyaç");
  const u = "ur-4";
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "malzeme"); await uretimSec(s, u, "kapat");
    await sec(s, "[data-stk2-mh-kapat-duzey]", "uretim"); await bekle(s, 800);
    const sr = await sorun(s, "kapat");
    const blok = await metin(s, "[data-stk2-mh-yolda]");
    const dugme = await s.locator(`[data-stk2-mh-yolda-ac="${F[u].i1}"]`).count();
    const kap = await kapali(s, "kapat-gonder");
    await tikla(s, `[data-stk2-mh-yolda-ac="${F[u].i1}"]`, 2500);
    const aktif = await s.locator('[data-stk2-sekme="ihtiyac"]').evaluate((b) => b.getAttribute("style") || "");
    let panel = 0; for (let i = 0; i < 20 && !panel; i++) { panel = await s.locator(`[data-stk2-ihtiyac-panel="${F[u].i1}"]`).count(); if (!panel) await bekle(s, 300); }
    const satirlar = await s.locator("[data-stk2-ihtiyac-satir]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-ihtiyac-satir")));
    const sayilar = panel ? await metin(s, "[data-stk2-ihtiyac-sayilar]") : "";
    ok("M1 üretim düzeyinde kapat: yolda 10 bağ kapanışı durdurur (sorun + M2243 kutusu, düğme kapalı); «İhtiyaçlar'da aç» → İhtiyaçlar sekmesi YALNIZ bu üretimin ihtiyaçlarıyla, o ihtiyaç kimlikle seçili (panel: Yolda 10)",
      /yolda/i.test(sr) && /M2243/.test(blok) && dugme === 1 && kap && panel === 1 && satirlar.every((z) => [F[u].i1, F[u].i2].includes(z)) && /10/.test(sayilar),
      `${sr} · ${blok} · ${JSON.stringify(satirlar)} · ${sayilar}`);
    ok("M2 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("D")) await dOnce(1);
    if (SECIM.includes("T")) await t();
    if (SECIM.includes("D") && SECIM.includes("T")) await dOnce(3);
    if (SECIM.includes("F")) await f();
    if (SECIM.includes("H")) await h();
    if (SECIM.includes("V")) await v();
    if (SECIM.includes("R")) await r();
    if (SECIM.includes("G")) await g();
    if (SECIM.includes("M")) await m();
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
