#!/usr/bin/env node
// A3-E4 EKRAN SINAMASI (13 Aralık, A3 13. tur) — "Teslim Al" sekmesi. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// Kullanıcı: "Yalnız A3-E4 Teslim Al ekranını uygula ve sına: sağlam/hurda adetleri, tüketim/fire, açık onaylı fiziksel iade ve son adımda
// mamul girişi bağlı belgelerle tek işlem olsun. Kısmi teslim ustada kalan malzemeyi korusun. Dar yetki, yanıt kaybı, yenileme ve iki cihaz
// durumlarını ölç."
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1. Üretimler ve işler YÖNETİM bağlantısıyla kurulur (başlatma + İşi Ver); Teslim Al akışı
// yalnız stok/üretim görüntüleme + uretim.teslim_al taşıyan "Teslimci" ile koşar (anahtarı Yönetici ekrandaki yetki düzenleyicisinden
// verir, Y). Kopya sonda silinir (A3E_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı koşusu yok.
// A3 14. tur (T): tüketim ÖNERİSİ ↔ FİİLÎ tüketim ↔ fire ayrı; öneriden farkta gerekçe zorunlu (220 §1588).
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3e4-ekran.js [Y,E,T,B,I]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const { receteYap, receteYaz, dogrula } = require("./recete-yardim");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3e4_${process.pid}`;
const SECIM = (process.argv[2] || "Y,E,T,B,I").split(",");
const SURUM = "1.744.909";
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 400) : ""}`); };
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Mamul ürün ekr-bot: Siyah-40 / Siyah-41 (renk r-siyah) + Taba-40 / Taba-41. Hammadde olarak da aynı ürünün iki varyantı kullanılır (sınama).
const V = { S40: "vry-ekr-Siyah-40", S41: "vry-ekr-Siyah-41", T41: "vry-ekr-Taba-41" };
const B40 = "b-40", B41 = "b-41";
const UE = "ekr-bot";
const PR = { kesim: "prs-e4-kesim", saya: "prs-e4-saya" };
const PER = { bir: "per-e4-1" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const rpc = async (fn, yuk) => d1(`select ${fn}($1::jsonb)`, [JSON.stringify({ istek: `e4k-${process.pid}-${++istekNo}`, ...yuk })]);
const ADIMLAR = [{ sira: 1, proses_id: PR.kesim }, { sira: 2, proses_id: PR.saya }];
// 10 adet: kesim Siyah-40 3/adet (30), saya Taba-41 0,4/adet (4).
const IHT = [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 30 }, { adim_sira: 2, varyant_id: V.T41, girilen_miktar: 4 }];

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.B = await d1("select stk2_depo_ekle('Depo B')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  // 15. tur: fire satırı Tanımlar'daki FIRE türlü nedenle (kimlikle) seçilir — M2285.
  F.ff = await d1("select stk2_neden_ekle('Kesim firesi', '{FIRE}')");
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);
  const kul = (id, ad, yetkiler) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`, yetkiler });
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb), '{prosesler}',
    coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [JSON.stringify([
    kul("u-okur4", "Okur", { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
    // Verici: İşi Ver (malzeme_ver) VAR, Teslim Al YOK — teslim alamamalı.
    kul("u-verici4", "Verici", { stok: { goruntuleme: true }, uretim: { goruntuleme: true, malzeme_ver: true } }),
    // Teslimci: yalnız görüntüleme; teslim_al'ı Y bölümünde Yönetici ekrandan verir.
    kul("u-teslimci", "Teslimci", { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
  ]), JSON.stringify([{ id: PR.kesim, ad: "E4 kesim", sira: 1 }, { id: PR.saya, ad: "E4 saya", sira: 2 }])]);
  await q(`insert into cariler (id, unvan, tip, ek) values ('${PER.bir}', 'E4 usta Bir', 'Personel', null)`);
  // Hurda durumları (Tanımlar): biri konum ister, biri istemez.
  F.hdKonum = (await rpc("stk2_hurda_durum_kaydet", { ad: "Depoda bekliyor", konum_gerekli: true })).id;
  F.hdImha = (await rpc("stk2_hurda_durum_kaydet", { ad: "İmha edildi", konum_gerekli: false })).id;
  // Stok: Siyah-40 A 200; Taba-41 A 50.
  for (const [v, d, m] of [[V.S40, F.A, 200], [V.T41, F.A, 50]]) await rpc("stk2_fis_yaz", { tur: "GIR", satirlar: [{ varyant_id: v, depo_id: d, girilen_miktar: m }] });
  // Üretimler: 10 adet, Siyah (renk KİMLİKLİ), 40 × 6 + 41 × 4. ur-1 akış (E), ur-3 yanıt kaybı (B), ur-4 iki cihaz (İ), ur-5 yetki (Y).
  await q(`insert into uretim (id, siparis_no, urun_id, adet, renk, ek, beden_miktarlari, asama) values ${[1, 3, 4, 5, 6].map((i) => `('ur-${i}', 'SNM-E4-${i}', '${UE}', 10, 'Siyah',
    '{"renkId": "r-siyah", "olcuIdleri": {"40": "${B40}", "41": "${B41}"}}'::jsonb, '[{"beden": "40", "miktar": 6}, {"beden": "41", "miktar": 4}]'::jsonb, 'Planlandı')`).join(", ")}`);
  // Reçete: satırlar emrin renk KİMLİĞİNE (mamulRenkId r-siyah) bağlı — bedenli + kimlikli emir (uygun satır kuralı kimlikle).
  const yap = await receteYap(c, { urun: UE, adet: 10, adimlar: ADIMLAR, ihtiyaclar: IHT });
  yap.recete = yap.recete.map((r) => ({ ...r, mamulRenk: "Siyah", mamulRenkId: "r-siyah" }));
  await receteYaz(c, UE, yap);
  const dg = await dogrula(c, UE); if (!dg.ok) throw new Error("reçete doğrulanamadı: " + JSON.stringify(dg).slice(0, 300));
  for (const u of ["ur-1", "ur-3", "ur-4", "ur-5", "ur-6"]) {
    const hesap_iz = (await q("select stk2_recete_ihtiyac($1) h", [u]))[0].h.hesap_iz;
    await rpc("stk2_uretim_baslat", { uretim_id: u, hesap_iz, ayirma: [{ proses_id: PR.kesim, varyant_id: V.S40, depo_id: F.A, girilen_miktar: 30 },
      { proses_id: PR.saya, varyant_id: V.T41, depo_id: F.A, girilen_miktar: 4 }] });
    F[u] = { a1: await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 1", [u]), a2: await d1("select id from stk2_uretim_adim where uretim_id = $1 and sira = 2", [u]),
      i1: await d1("select v.ihtiyac_id from stk2_uretim_ihtiyac_v v where v.uretim_id = $1 and v.adim_sira = 1", [u]),
      i2: await d1("select v.ihtiyac_id from stk2_uretim_ihtiyac_v v where v.uretim_id = $1 and v.adim_sira = 2", [u]) };
    // İşler (yönetim bağlantısı): adım 1 → 10 adet + Siyah-40 30; adım 2 → 10 adet + Taba-41 4.
    F[u].k1 = (await rpc("stk2_is_ver", { adim_id: F[u].a1, personel_id: PER.bir, adet: 10, satirlar: [{ ihtiyac_id: F[u].i1, depo_id: F.A, girilen_miktar: 30 }] })).atama_id;
    F[u].k2 = (await rpc("stk2_is_ver", { adim_id: F[u].a2, personel_id: PER.bir, adet: 10, satirlar: [{ ihtiyac_id: F[u].i2, depo_id: F.A, girilen_miktar: 4 }] })).atama_id;
  }
}
const say = async (t, w = "true") => Number(await d1(`select count(*)::int from ${t} where ${w}`));
// iş satırı / fiş / usta hareketi / üretim işlemi / istek / hurda kaydı
const yazilanlar = async () => `${await say("stk2_atama")}/${await say("stk2_fis")}/${await say("stk2_usta_hareket")}/${await say("stk2_uretim_islem")}/${await say("stk2_istek")}/${await say("stk2_uretim_hurda")}`;
const fark = (a, b) => b.split("/").map((n, i) => Number(n) - Number(a.split("/")[i])).join("/");
const atamaDurum = async (a) => { const r = (await q("select teslim_adet t, hurda_adet h, iptal_adet i, durum d from stk2_atama where id = $1", [a]))[0]; return `${Number(r.t)}/${Number(r.h)}/${Number(r.i)}/${r.d}`; };
const ustaKalan = async (a, ih) => (await q("select coalesce(trim_scale(sum(kalan))::text, '0') k from stk2_usta_v where atama_id = $1 and ihtiyac_id = $2", [a, ih]))[0].k;
const depoda = async (v, d) => (await q("select coalesce(trim_scale(sum(miktar))::text, '0') m from stk_bakiye where varyant_id = $1 and depo_id = $2", [v, d]))[0].m;
const ayrilan = async (ih) => (await q("select coalesce(trim_scale(sum(ayrilan))::text, '0') a from stk2_tahsis_v where ihtiyac_id = $1", [ih]))[0].a;
const denetim = async () => [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
  ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);
const yetkiOku = async (id) => (await q(`select k -> 'yetkiler' -> 'uretim' y from tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k where id = 'tekil' and k ->> 'id' = $1`, [id]))[0];
const islemFisleri = async (islem) => (await q("select f.tur, f.no from stk2_uretim_islem_fis x join stk2_fis f on f.id = x.fis_id where x.islem_id = $1 order by x.sira", [islem])).map((r) => `${r.tur}:${r.no}`);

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
const tikla = async (s, sec, ms = 2500) => { await s.locator(sec).first().click(); await bekle(s, ms); };
const uretimAc = async (s, u) => { await s.locator(`[data-stk2-teslim-uretim="${u}"] [data-stk2="teslim-uretim-sec"]`).click(); await bekle(s, 1800); };
// İş seçme düğmesi aç / kapat düğmesidir: form zaten bu işteyse tıklanmaz (gönderimden sonra iş seçili kalır, form sıfırlanır).
const isSec = async (s, a) => {
  if (await s.locator(`[data-stk2-teslim-form="${a}"]`).count()) return;
  await s.locator(`[data-stk2-teslim-is="${a}"] [data-stk2="teslim-is-sec"]`).click(); await bekle(s, 1800);
};
const doldur = async (s, sec, v) => { await s.locator(sec).fill(String(v)); await bekle(s, 250); };
const sec = async (s, sel, v) => { await s.locator(sel).selectOption(v); await bekle(s, 250); };
const gonderKapali = (s) => s.locator('[data-stk2="teslim-gonder"]').isDisabled();
const sorunlar = async (s) => { const l = s.locator("[data-stk2-teslim-sorun]"); return (await l.count()) ? kisa(await l.innerText(), 800) : ""; };
const tuketimHucre = async (s, v) => s.locator(`[data-stk2-teslim-ihtiyac="${v}"] [data-stk2-teslim-tuketim]`).getAttribute("data-stk2-teslim-tuketim");
const kalacakHucre = async (s, v) => s.locator(`[data-stk2-teslim-ihtiyac="${v}"] [data-stk2-teslim-kalacak]`).getAttribute("data-stk2-teslim-kalacak");
const ustadaHucre = async (s, v) => kisa(await s.locator(`[data-stk2-teslim-ihtiyac="${v}"] [data-stk2-teslim-ustada]`).innerText(), 40);
const govdeler = []; const izle = (s) => s.on("request", (r) => { if (/\/rpc\/stk2_/.test(r.url())) govdeler.push({ url: r.url().split("/rpc/")[1], govde: r.postData() }); });
const sonTeslimGovde = () => { const g = [...govdeler].reverse().find((x) => x.url === "stk2_teslim_al"); return g ? JSON.parse(g.govde).p : null; };
const MALI = /ücret|tutar|maliyet|fiyat/i;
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
// Doğrudan çağrı gövdesi (ekransız): adım 1'in 1 adet sağlamı + beklenen tüketim (3 Siyah-40) — 40 bedeninde.
const TES_YUK = (u, ek = {}) => ({ p: { istek: `dog-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, atama_id: F[u].k1, adet: 1,
  satirlar: [{ ihtiyac_id: F[u].i1, tur: "tuketim", girilen_miktar: "3" }], bedenler: [{ olcu_id: B40, adet: 1 }], ...ek } });

// ════════ Y — YETKİ: Okur ve Verici (yalnız İşi Ver) teslim alamaz; Yönetici Teslimci'ye anahtarı ekrandan verir ════════
async function y() {
  console.log("\n── Y — dar yetki: salt okur, yalnız İşi Ver yetkili, anahtarın ekrandan verilmesi");
  let x = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" }); let s = x.sayfa;
  try {
    await modulAc(s);
    await s.waitForSelector('[data-stk2-sekme="teslim"]', { timeout: 15000 }).catch(() => null);
    const sekmeler = await s.locator("[data-stk2-sekme]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-sekme")));
    await sekme(s, "teslim"); await uretimAc(s, "ur-5");
    await isSec(s, F["ur-5"].k1);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 1); await bekle(s, 1200);
    const not = await s.locator('[data-stk2-teslim-yetki="yok"]').count();
    const kapali = await gonderKapali(s);
    const srn = await sorunlar(s);
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_teslim_al", TES_YUK("ur-5"));
    ok("Y1 Okur: «Teslim Al» sekmesi görünür (salt okunur); yetki notu; gönder kapalı (neden yazılı); doğrudan çağrı sunucuda 42501, hiçbir şey yazılmadı",
      sekmeler.includes("teslim") && not === 1 && kapali && /teslim_al/.test(srn) && r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o,
      `${sekmeler.join(",")} · ${srn} · ${kisa(r.govde, 100)}`);
    ok("Y1b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { kullanici: "Verici", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "teslim"); await uretimAc(s, "ur-5"); await isSec(s, F["ur-5"].k1);
    const not = await s.locator('[data-stk2-teslim-yetki="yok"]').count();
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_teslim_al", TES_YUK("ur-5"));
    ok("Y2 Verici (yalnız İşi Ver / malzeme_ver): Teslim Al'da yetki notu, gönder kapalı; doğrudan çağrı 42501 — İşi Ver yetkisi teslim almaya yetmez",
      not === 1 && (await gonderKapali(s)) && r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o, kisa(r.govde, 120));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { kullanici: "Teslimci", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s);
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_teslim_al", TES_YUK("ur-5"));
    ok("Y3 Teslimci anahtar verilmeden önce: sunucu 42501, yazma yok", r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o, kisa(r.govde, 100));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await tanimlarKullanici(s, "Teslimci");
    const kutu = s.locator('[data-stk2-yetki="uretim.teslim_al"][data-stk2-yetki-kullanici="Teslimci"]');
    const var_ = await kutu.count();
    if (var_) await kutu.check();
    let y4 = null; for (let i = 0; i < 30; i++) { y4 = await yetkiOku("u-teslimci"); if (y4 && y4.y && y4.y.teslim_al === true) break; await bekle(s, 300); }
    ok("Y4 Yönetici yetki düzenleyicisinde «Teslim Al (yeni model)» kutusu var; Teslimci'ye verdi (uretim.teslim_al = true; görüntüleme dışında başka üretim / stok yazma anahtarı YOK — malzeme_ver dahil)",
      var_ === 1 && y4 && y4.y && y4.y.teslim_al === true && !y4.y.malzeme_ver && !y4.y.uretim_baslat && !y4.y.duzenleme, JSON.stringify(y4));
    ok("Y4b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ E — AKIŞ (Teslimci: yalnız görüntüleme + teslim_al) ════════
async function e() {
  console.log("\n── E — Teslim Al akışı (yalnız gerekli yetkili kullanıcı)");
  const x = await ekranAc(DB, { kullanici: "Teslimci", adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  const u = "ur-1";
  try {
    await modulAc(s); await sekme(s, "teslim"); await uretimAc(s, u);
    const isSatiri = await s.locator(`[data-stk2-teslim-is="${F[u].k1}"]`).count();
    await isSec(s, F[u].k1);
    // E1 — KISMİ TESLİM: 40 × 3 + 41 × 1 = 4 sağlam. Tüketim sunucu önizlemesinden 12 (4 × 3); ustada 30 → 18 kalır. İade yok.
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 3); await doldur(s, `[data-stk2-teslim-saglam="${B41}"]`, 1); await bekle(s, 1500);
    const tk1 = await tuketimHucre(s, V.S40), kl1 = await kalacakHucre(s, V.S40), us1 = await ustadaHucre(s, V.S40);
    const iadeAlani = await s.locator("[data-stk2-teslim-iade-miktar]").count();
    const o1 = await yazilanlar(); const dep0 = await depoda(V.S40, F.A); const ayr0 = await ayrilan(F[u].i1);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    const p1 = sonTeslimGovde();
    const m1 = await ileti(s);
    const isl1 = await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'teslim_al' order by olusturma desc limit 1", [F[u].k1]);
    ok("E1 kısmi teslim: iş seçilir, beden beden sağlam (3 + 1); tüketim elle girilmez — sunucu önizlemesi 12 (4 × 3); iade alanı kutu işaretlenmeden YOK; TEK RPC {atama_id, adet 4, satirlar [tüketim «12»], bedenler}, iade / mamul / hurda YOK",
      isSatiri === 1 && tk1 === "12" && kl1 === "18" && /^30/.test(us1) && iadeAlani === 0 && p1 && p1.adet === 4 && esit(p1.satirlar, [{ ihtiyac_id: F[u].i1, tur: "tuketim", girilen_miktar: "12" }])
      && esit(p1.bedenler, [{ olcu_id: B40, adet: 3 }, { olcu_id: B41, adet: 1 }]) && !("iade_geldi" in p1) && !("iade_satirlar" in p1) && !("mamul" in p1) && !("hurda_adet" in p1)
      && govdeler.filter((g) => g.url === "stk2_teslim_al").length === 1,
      `${tk1}/${kl1}/${us1} · ${JSON.stringify(p1).slice(0, 260)}`);
    ok("E2 kısmi teslim ustada kalan malzemeyi KORUR: iş 4 / 0 / 0 / verildi; usta Siyah-40 kalanı 18 (30 − 12); depo ve ayrılan DEĞİŞMEDİ (iade yazılmadı); TEK işlem + TEK TÜK fişi; ileti «Kalan malzeme ustada kaldı» + belge no",
      (await atamaDurum(F[u].k1)) === "4/0/0/verildi" && (await ustaKalan(F[u].k1, F[u].i1)) === "18" && (await depoda(V.S40, F.A)) === dep0 && (await ayrilan(F[u].i1)) === ayr0
      && fark(o1, await yazilanlar()) === "0/1/1/1/1/0" && esit((await islemFisleri(isl1)).map((z) => z.split(":")[0]), ["TUK"]) && /ustada kaldı/.test(m1) && /TUK-/.test(m1),
      `${await atamaDurum(F[u].k1)} · ${fark(o1, await yazilanlar())} · ${m1}`);

    // E3 — HURDA + FİRE + AÇIK ONAYLI İADE tek işlem: 40 × 2 sağlam + 40 × 1 hurda; fire 1; iade 5 → Depo A, aynı işe yeniden ayrılır.
    await bekle(s, 800);
    await isSec(s, F[u].k1);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 2); await doldur(s, `[data-stk2-teslim-hurda="${B40}"]`, 1); await bekle(s, 1500);
    const tk3 = await tuketimHucre(s, V.S40);
    const vOto = await s.locator(`[data-stk2-teslim-varyant="${B40}"]`).inputValue();
    const vNot = await s.locator(`[data-stk2-teslim-beden="${B40}"] [data-stk2-teslim-varyant-not]`).getAttribute("data-stk2-teslim-varyant-not");
    const srnHurda = await sorunlar(s);
    await doldur(s, "[data-stk2-teslim-hurda-gerekce]", "dikiş kaydı");
    await sec(s, "[data-stk2-teslim-hurda-durum]", F.hdKonum);
    const srnKonum = await sorunlar(s);
    await sec(s, "[data-stk2-teslim-hurda-konum]", F.B);
    await doldur(s, `[data-stk2-teslim-fire="${F[u].i1}"]`, 1);
    const srnNeden = await sorunlar(s);
    await sec(s, `[data-stk2-fire-neden="${F[u].i1}"]`, F.ff);
    await s.locator("[data-stk2-teslim-iade-geldi]").check(); await bekle(s, 400);
    const srnIade = await sorunlar(s);
    await doldur(s, `[data-stk2-teslim-iade-miktar="${F[u].i1}"]`, 5);
    const srnIade2 = await sorunlar(s);
    await sec(s, `[data-stk2-teslim-iade-depo="${F[u].i1}"]`, F.A); await sec(s, `[data-stk2-teslim-iade-hedef="${F[u].i1}"]`, "ihtiyac");
    const kl3 = await kalacakHucre(s, V.S40);
    const o3 = await yazilanlar(); const dep3 = await depoda(V.S40, F.A); const ayr3 = await ayrilan(F[u].i1);
    govdeler.length = 0;
    const acik3 = await gonderKapali(s);
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    const p3 = sonTeslimGovde(); const m3 = await ileti(s);
    const isl3 = await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'teslim_al' order by olusturma desc limit 1", [F[u].k1]);
    const hk = (await q("select h.adet, h.gerekce, x.durum_id, x.konum_depo_id from stk2_uretim_hurda h join stk2_hurda_hareket x on x.hurda_islem_id = h.islem_id where h.islem_id = $1", [isl3]))[0] || {};
    const hb = (await q("select olcu_id o, varyant_id v, adet::int a from stk2_uretim_hurda_beden where islem_id = $1", [isl3])).map((r) => `${r.o}:${r.v}:${r.a}`);
    ok("E3 hurda formu: kimlikli tek aday (Siyah-40) KENDİLİĞİNDEN seçili; gerekçe / durum zorunlu (sorun yazılı); konum isteyen durumda konum zorunlu; «fiziksel olarak geri geldi» işaretlenince iade miktarı + depo + hedef açıkça istenir; tüketim 9 (sağlam 2 + hurda 1 = 3 × 3)",
      tk3 === "9" && vOto === V.S40 && vNot === "kendiliginden" && /gerekçe/.test(srnHurda) && /akıbet durumu/.test(srnHurda) && /konum deposu/.test(srnKonum)
      && /fire nedeni seçilmeli/.test(srnNeden) && !/fire nedeni/.test(srnIade) && /en az bir iade/.test(srnIade) && /iade deposu/.test(srnIade2) && /hedefi/.test(srnIade2) && kl3 === "3" && !acik3,
      `${tk3} ${vOto} ${vNot} · ${srnHurda} · ${srnKonum} · ${srnIade2} · kalacak ${kl3}`);
    ok("E4 TEK işlem, BAĞLI belgeler: yük {adet 2, hurda 1 + gerekçe + durum + konum + hurda_bedenler [40 Siyah-40], tüketim «9» + fire «1», iade_geldi true + iade_satirlar [5, Depo A, ihtiyac]}; sunucuda TÜK + İAD fişi aynı işleme bağlı; hurda kaydı (durum / konum kimlikle); iş 6 / 1 / 0; usta 18 − 9 − 1 − 5 = 3; Depo A +5 ve aynı işe yeniden ayrıldı (+5); ileti iki belge no",
      p3 && p3.adet === 2 && p3.hurda_adet === 1 && p3.hurda_durum_id === F.hdKonum && p3.hurda_konum_depo_id === F.B && esit(p3.hurda_bedenler, [{ olcu_id: B40, varyant_id: V.S40, adet: 1 }])
      && esit(p3.satirlar, [{ ihtiyac_id: F[u].i1, tur: "tuketim", girilen_miktar: "9" }, { ihtiyac_id: F[u].i1, tur: "fire", girilen_miktar: "1", neden_id: F.ff }])
      && p3.iade_geldi === true && esit(p3.iade_satirlar, [{ ihtiyac_id: F[u].i1, girilen_miktar: "5", depo_id: F.A, hedef: "ihtiyac" }])
      && esit((await islemFisleri(isl3)).map((z) => z.split(":")[0]), ["TUK", "IAD"]) && Number(hk.adet) === 1 && hk.durum_id === F.hdKonum && hk.konum_depo_id === F.B && esit(hb, [`${B40}:${V.S40}:1`])
      && (await atamaDurum(F[u].k1)) === "6/1/0/verildi" && (await ustaKalan(F[u].k1, F[u].i1)) === "3"
      && Number(await depoda(V.S40, F.A)) === Number(dep3) + 5 && Number(await ayrilan(F[u].i1)) === Number(ayr3) + 5
      && fark(o3, await yazilanlar()) === "0/2/3/1/1/1" && (m3.match(/(TUK|IAD)-\d+/g) || []).length === 2,
      `${JSON.stringify(p3).slice(0, 300)} · ${(await islemFisleri(isl3)).join(",")} · ${fark(o3, await yazilanlar())} · ${m3}`);

    // E5 — açık onay olmadan iade yok: sunucuya doğrudan iade satırı (iade_geldi yok) → M2212, yazma yok.
    const o5 = await yazilanlar();
    const r5 = await cagir(s, "stk2_teslim_al", { p: { istek: `dog-iade-${process.pid}`, atama_id: F[u].k1, iade_satirlar: [{ ihtiyac_id: F[u].i1, girilen_miktar: "1", depo_id: F.A, hedef: "serbest" }] } });
    ok("E5 «fiziksel olarak geri geldi» onayı olmadan iade satırı (doğrudan çağrı, aynı kullanıcı): sunucu M2212, hiçbir şey yazılmadı — ekranda kutu işaretlenmeden iade alanı zaten yok",
      r5.durum >= 400 && /M2212/.test(r5.govde) && (await yazilanlar()) === o5, kisa(r5.govde, 140));

    // E6 — SON ADIM: mamul. 40 × 3 + 41 × 2 = 5 sağlam; varyantlar kimlikle kendiliğinden (Siyah-40 / Siyah-41); depo AÇIKÇA seçilir.
    await bekle(s, 600);
    await isSec(s, F[u].k2);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 3); await doldur(s, `[data-stk2-teslim-saglam="${B41}"]`, 2); await bekle(s, 1500);
    const tk6 = await tuketimHucre(s, V.T41);
    const v40 = await s.locator(`[data-stk2-teslim-varyant="${B40}"]`).inputValue(), v41 = await s.locator(`[data-stk2-teslim-varyant="${B41}"]`).inputValue();
    const dep6 = await s.locator(`[data-stk2-teslim-mamul-depo="${B40}"]`).inputValue();
    const srn6 = await sorunlar(s);
    const depoEtiket = await s.locator(`[data-stk2-teslim-mamul-depo="${B40}"] option[value="${F.A}"]`).innerText();
    await sec(s, `[data-stk2-teslim-mamul-depo="${B40}"]`, F.A); await sec(s, `[data-stk2-teslim-mamul-depo="${B41}"]`, F.B);
    const o6 = await yazilanlar(); const m40 = await depoda(V.S40, F.A), m41 = await depoda(V.S41, F.B);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    const p6 = sonTeslimGovde(); const msg6 = await ileti(s);
    const isl6 = await d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'teslim_al' order by olusturma desc limit 1", [F[u].k2]);
    const uv = (await q("select saglam::int s, hurda::int h from stk2_uretim_v where uretim_id = $1", [u]))[0];
    ok("E6 son adım: varyant kimlikli tek aday olduğundan kendiliğinden (40 → Siyah-40, 41 → Siyah-41); depo ÖNERİLMEZ (boş, «mamulün gireceği depo seçilmeli»), varsayılan yalnız etikette; tüketim Taba-41 2 (5 × 0,4)",
      tk6 === "2" && v40 === V.S40 && v41 === V.S41 && dep6 === "" && /mamulün gireceği depo/.test(srn6) && /varsayılan/.test(depoEtiket), `${tk6} ${v40} ${v41} «${dep6}» · ${srn6}`);
    ok("E7 son adım TEK işlem: yük mamul [{Siyah-40, Depo A, 3}, {Siyah-41, Depo B, 2}] + tüketim «2»; sunucuda TÜK + MAM bağlı; Siyah-40 A +3, Siyah-41 B +2; üretim sağlamı 5; ileti iki belge",
      p6 && p6.adet === 5 && esit(p6.mamul, [{ varyant_id: V.S40, depo_id: F.A, girilen_miktar: "3" }, { varyant_id: V.S41, depo_id: F.B, girilen_miktar: "2" }])
      && esit(p6.satirlar, [{ ihtiyac_id: F[u].i2, tur: "tuketim", girilen_miktar: "2" }]) && esit((await islemFisleri(isl6)).map((z) => z.split(":")[0]), ["TUK", "MAM"])
      && Number(await depoda(V.S40, F.A)) === Number(m40) + 3 && Number(await depoda(V.S41, F.B)) === Number(m41) + 2 && uv.s === 5
      && fark(o6, await yazilanlar()) === "0/2/1/1/1/0" && (msg6.match(/(TUK|MAM)-\d+/g) || []).length === 2,
      `${JSON.stringify(p6).slice(0, 260)} · ${(await islemFisleri(isl6)).join(",")} · ${fark(o6, await yazilanlar())}`);

    // E8 — yenileme: belgeler iş satırında kalır; MAM belgesinin hareketleri açılır; ekranda mali alan yok.
    await yenile(s); await modulAc(s); await sekme(s, "teslim"); await uretimAc(s, u);
    const belgeler = await s.locator("[data-stk2-teslim-belge]").evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-teslim-belge")));
    const mamNo = belgeler.find((b) => /^MAM-/.test(b));
    if (mamNo) await tikla(s, `[data-stk2-teslim-belge="${mamNo}"]`, 1800);
    const har = await s.locator('[data-stk2-teslim-hareket="depo"] [data-stk2-teslim-hareket-miktar]').evaluateAll((l) => l.map((z) => z.getAttribute("data-stk2-teslim-hareket-miktar")));
    const metin = await s.locator("[data-stk2-teslim]").innerText();
    ok("E8 yenileme sonrası: üç teslimin beş belgesi (TÜK, TÜK + İAD, TÜK + MAM) iş satırlarında; MAM belgesi tıklanınca depo hareketleri (3, 2) açılır; ekranda ücret / tutar / maliyet / fiyat yok",
      belgeler.length === 5 && belgeler.filter((b) => /^TUK-/.test(b)).length === 3 && belgeler.filter((b) => /^IAD-/.test(b)).length === 1 && !!mamNo
      && esit([...har].sort(), ["2", "3"]) && !MALI.test(metin), `${belgeler.join(",")} · ${har.join(",")}`);

    // E9 — kimliksiz renk: emrin rengi yalnız adla yazılıysa kendiliğinden varyant seçilmez (A3 13. tur kuralı).
    await q(`update uretim set renk = 'Kayıtsız renk', ek = ek - 'renkId' where id = $1`, [u]);
    await yenile(s); await modulAc(s); await sekme(s, "teslim"); await uretimAc(s, u); await isSec(s, F[u].k2);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 1); await bekle(s, 1500);
    const v9 = await s.locator(`[data-stk2-teslim-varyant="${B40}"]`).inputValue();
    const n9 = await s.locator(`[data-stk2-teslim-beden="${B40}"] [data-stk2-teslim-varyant-not]`).getAttribute("data-stk2-teslim-varyant-not");
    const nt9 = await s.locator(`[data-stk2-teslim-beden="${B40}"] [data-stk2-teslim-varyant-not]`).innerText();
    const secenek9 = await s.locator(`[data-stk2-teslim-varyant="${B40}"] option`).count();
    const srn9 = await sorunlar(s);
    await q(`update uretim set renk = 'Siyah', ek = ek || '{"renkId": "r-siyah"}'::jsonb where id = $1`, [u]);
    ok("E9 emrin rengi kimliksiz (yalnız ad): beden 40 varyantı kendiliğinden SEÇİLMEZ (aday listesi ürün + beden; «emrin rengi kimliksiz — kimlikle seçin»); gönder kapalı, sorun yazılı",
      v9 === "" && n9 === "secilmeli" && /kimliksiz/.test(nt9) && secenek9 >= 3 && /varyantı kimlikle seçilmeli/.test(srn9) && (await gonderKapali(s)), `${n9} · ${nt9} · ${secenek9} · ${srn9}`);
    ok("E10 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ T — A3 14. tur: öneri ≠ fiilî tüketim (gerekçeli), fire ayrı ════════
async function t() {
  console.log("\n── T — tüketim önerisi / fiilî tüketim / fire ayrı (Teslimci)");
  const x = await ekranAc(DB, { kullanici: "Teslimci", adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  const u = "ur-6";
  const giris = (ih) => `[data-stk2-teslim-tuketim-gir="${ih}"]`;
  const kayit = async (isl) => (await q("select trim_scale(oneri)::text o, trim_scale(tuketim)::text t, trim_scale(fire)::text f, gerekce g from stk2_uretim_tuketim where islem_id = $1", [isl]));
  const sonIslem = () => d1("select id from stk2_uretim_islem where atama_id = $1 and tur = 'teslim_al' order by olusturma desc limit 1", [F[u].k1]);
  try {
    await modulAc(s); await sekme(s, "teslim"); await uretimAc(s, u); await isSec(s, F[u].k1);
    // T1 — AZ tüketim: 40 × 2 sağlam → öneri 6 (2 × 3); fiilî 5 yazılır → fark −1, gerekçe zorunlu, gönder kapalı.
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 2); await bekle(s, 1500);
    const on1 = await s.locator(`[data-stk2-teslim-ihtiyac="${V.S40}"] [data-stk2-teslim-oneri]`).getAttribute("data-stk2-teslim-oneri");
    const dolu1 = await s.locator(giris(F[u].i1)).inputValue();
    const farkYok = await s.locator(`[data-stk2-teslim-fark="${F[u].i1}"]`).count();
    await doldur(s, giris(F[u].i1), 5);
    const fk1 = kisa(await s.locator(`[data-stk2-teslim-fark="${F[u].i1}"]`).innerText(), 120);
    const srn1 = await sorunlar(s); const kapali1 = await gonderKapali(s); const kl1 = await kalacakHucre(s, V.S40);
    ok("T1 öneri (sabit reçete) 6 ayrı sütunda; fiilî tüketim alanı öneriyle DOLU ve düzenlenebilir; 5 yazılınca fark −1 «az kalan ustada kalır», gerekçe alanı açılır, gerekçesiz gönder kapalı; ustada kalacak 25",
      on1 === "6" && dolu1 === "6" && farkYok === 0 && /-1/.test(fk1) && /ustada kalır/.test(fk1) && /gerekçesi yazılmalı/.test(srn1) && kapali1 && kl1 === "25",
      `${on1} ${dolu1} ${farkYok} · ${fk1} · ${srn1} · ${kl1}`);
    await doldur(s, `[data-stk2-teslim-fark-gerekce="${F[u].i1}"]`, "pastal sıkı serildi");
    const o1 = await yazilanlar();
    govdeler.length = 0;
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    const p1 = sonTeslimGovde(); const isl1 = await sonIslem();
    ok("T2 gönder: yük satirlar [tüketim «5»] + tuketim_farklari [{ihtiyac, gerekçe}]; sunucuda öneri 6 / fiilî 5 / fire 0 / gerekçe ayrı kayıt; usta 30 − 5 = 25 (fark ustada KALDI), fire yazılmadı",
      p1 && esit(p1.satirlar, [{ ihtiyac_id: F[u].i1, tur: "tuketim", girilen_miktar: "5" }]) && esit(p1.tuketim_farklari, [{ ihtiyac_id: F[u].i1, gerekce: "pastal sıkı serildi" }])
      && esit(await kayit(isl1), [{ o: "6", t: "5", f: "0", g: "pastal sıkı serildi" }]) && (await ustaKalan(F[u].k1, F[u].i1)) === "25" && fark(o1, await yazilanlar()) === "0/1/1/1/1/0",
      `${JSON.stringify(p1).slice(0, 260)} · ${JSON.stringify(await kayit(isl1))} · ${fark(o1, await yazilanlar())}`);
    // T3 — öneri değişince elle yazılan sıfırlanır.
    await bekle(s, 800); await isSec(s, F[u].k1);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 1); await bekle(s, 1500);
    await doldur(s, giris(F[u].i1), 7);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 2); await bekle(s, 1800);
    const dolu3 = await s.locator(giris(F[u].i1)).inputValue(); const fk3 = await s.locator(`[data-stk2-teslim-fark="${F[u].i1}"]`).count();
    ok("T3 sağlam adedi değişince (öneri 3 → 6) elle yazılmış fiilî (7) ve gerekçe SIFIRLANIR, alan yeni öneriyle dolar (eski adede göre yazılmış sayı sessizce gitmez)",
      dolu3 === "6" && fk3 === 0, `${dolu3} ${fk3}`);
    // T4 — FAZLA tüketim + ayrı fire: 40 × 1 → öneri 3; fiilî 4 (gerekçeli) + fire 1 → fazla fire SAYILMAZ, fire yalnız girilen 1.
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 1); await bekle(s, 1500);
    await doldur(s, giris(F[u].i1), 4);
    const fk4 = kisa(await s.locator(`[data-stk2-teslim-fark="${F[u].i1}"]`).innerText(), 120);
    await doldur(s, `[data-stk2-teslim-fark-gerekce="${F[u].i1}"]`, "desen eşleştirme");
    await doldur(s, `[data-stk2-teslim-fire="${F[u].i1}"]`, 1);
    await sec(s, `[data-stk2-fire-neden="${F[u].i1}"]`, F.ff); await doldur(s, `[data-stk2-fire-aciklama="${F[u].i1}"]`, "pastal kayması");
    const kl4 = await kalacakHucre(s, V.S40);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    const p4 = sonTeslimGovde(); const isl4 = await sonIslem();
    ok("T4 öneriden FAZLA (3 → 4, «fazla tüketim — fire sayılmaz») gerekçeli + AYRI fire 1: yük tüketim «4» + fire «1» + gerekçe; kayıt öneri 3 / fiilî 4 / fire 1; usta 25 − 5 = 20",
      /\+1/.test(fk4) && /fire sayılmaz/.test(fk4) && kl4 === "20" && p4 && esit(p4.satirlar, [{ ihtiyac_id: F[u].i1, tur: "tuketim", girilen_miktar: "4" }, { ihtiyac_id: F[u].i1, tur: "fire", girilen_miktar: "1", neden_id: F.ff, aciklama: "pastal kayması" }])
      && esit(await kayit(isl4), [{ o: "3", t: "4", f: "1", g: "desen eşleştirme" }]) && (await ustaKalan(F[u].k1, F[u].i1)) === "20",
      `${fk4} · ${kl4} · ${JSON.stringify(p4).slice(0, 260)} · ${JSON.stringify(await kayit(isl4))}`);
    // T5 — fiilî = öneri: tuketim_farklari GÖNDERİLMEZ.
    await bekle(s, 800); await isSec(s, F[u].k1);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 1); await bekle(s, 1500);
    await doldur(s, giris(F[u].i1), 2); await doldur(s, giris(F[u].i1), 3);
    govdeler.length = 0;
    await tikla(s, '[data-stk2="teslim-gonder"]', 3500);
    const p5 = sonTeslimGovde(); const isl5 = await sonIslem();
    ok("T5 fiilî öneriye geri yazılınca (2 → 3) fark kalmaz: yükte tuketim_farklari YOK; kayıt öneri 3 / fiilî 3 / gerekçe yok",
      p5 && !("tuketim_farklari" in p5) && esit(await kayit(isl5), [{ o: "3", t: "3", f: "0", g: null }]), `${JSON.stringify(p5).slice(0, 200)} · ${JSON.stringify(await kayit(isl5))}`);
    // T6 — ekranı atlayan gerekçesiz fark (doğrudan çağrı, aynı kullanıcı) → M2278, yazma yok.
    const o6 = await yazilanlar();
    const r6 = await cagir(s, "stk2_teslim_al", { p: { istek: `dog-tk-${process.pid}`, atama_id: F[u].k1, adet: 1, bedenler: [{ olcu_id: B40, adet: 1 }],
      satirlar: [{ ihtiyac_id: F[u].i1, tur: "tuketim", girilen_miktar: "1" }] } });
    ok("T6 ekranı atlayan gerekçesiz fark (öneri 3, fiilî 1): sunucu M2278 «gerekçe yok», hiçbir şey yazılmadı", r6.durum >= 400 && /M2278/.test(r6.govde) && /gerekçe yok/.test(r6.govde) && (await yazilanlar()) === o6, kisa(r6.govde, 200));
    ok("T7 denetim temiz (U21 öneri / fiilî / fire kaydı fişle tutarlı); sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ B — YANIT KAYBI (Teslimci): aynı istek doğrulanır / yeniden gönderilir; ikinci teslim yok ════════
async function b() {
  console.log("\n── B — yanıt kaybı ve yenileme (Teslimci)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_teslim_al/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { kullanici: "Teslimci", mudahale, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  const u = "ur-3";
  try {
    await modulAc(s); await sekme(s, "teslim"); await uretimAc(s, u); await isSec(s, F[u].k1);
    await doldur(s, `[data-stk2-teslim-saglam="${B40}"]`, 2); await bekle(s, 1500);
    kip = "kayip"; giden.length = 0; const o1 = await yazilanlar();
    await tikla(s, '[data-stk2="teslim-gonder"]', 4500);
    const b1 = await belirsizKayit(s);
    ok("B1 yanıt kaybı (sunucu işledi, yanıt gelmedi): «sonuç belirsiz», kayıt tür teslim_al + istek + gövde saklı; sunucuda TEK teslim + TEK TÜK; gönder kapalı",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.tur === "teslim_al" && fark(o1, await yazilanlar()) === "0/1/1/1/1/0" && new Set(giden).size === 1 && (await gonderKapali(s))
      && (await atamaDurum(F[u].k1)) === "2/0/0/verildi", `${await ileti(s)} · ${fark(o1, await yazilanlar())}`);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m2 = await ileti(s);
    ok("B2 yenileme sonrası kendiliğinden doğrulandı: «Teslim Al sunucuda İŞLENMİŞ» + fiş no; belirsiz temiz; teslim bir kez (iş 2 / 0 / 0, usta 30 − 6 = 24)",
      /Teslim Al sunucuda İŞLENMİŞ/.test(m2) && /TUK-/.test(m2) && !(await belirsizKayit(s)) && (await atamaDurum(F[u].k1)) === "2/0/0/verildi"
      && (await ustaKalan(F[u].k1, F[u].i1)) === "24", m2);
    await sekme(s, "teslim"); await uretimAc(s, u); await isSec(s, F[u].k1);
    ok("B3 ekran güncel: açık kalan 8, ustada 24", (await s.locator("[data-stk2-teslim-acik]").getAttribute("data-stk2-teslim-acik")) === "8" && /^24/.test(await ustadaHucre(s, V.S40)));
    await doldur(s, `[data-stk2-teslim-saglam="${B41}"]`, 1); await bekle(s, 1500);
    kip = "kes"; giden.length = 0; const o4 = await yazilanlar();
    await tikla(s, '[data-stk2="teslim-gonder"]', 4500);
    const b4 = await belirsizKayit(s);
    ok("B4 istek ulaşmadı: «sonuç belirsiz», sunucuda bu istekle kayıt yok, hiçbir şey yazılmadı", (await iletiTur(s)) === "belirsiz" && b4 && (await say("stk2_istek", `istek = '${b4.istek}'`)) === 0
      && (await yazilanlar()) === o4);
    kip = null; giden.length = 0;
    await tikla(s, '[data-stk2="dogrula"]', 1800);
    const m5a = await ileti(s);
    await tikla(s, '[data-stk2="yeniden-gonder"]', 3500);
    ok("B5 «Durumu doğrula» göremez; «Aynı işlemi yeniden gönder» aynı kimlik + gövdeyle TEK teslim (iş 3 / 0 / 0), belirsiz temizlendi",
      /görünmüyor/.test(m5a) && giden.length >= 1 && giden.every((z) => z === b4.govde) && !(await belirsizKayit(s)) && fark(o4, await yazilanlar()) === "0/1/1/1/1/0"
      && (await atamaDurum(F[u].k1)) === "3/0/0/verildi" && /Teslim Al kesinleşti/.test(await ileti(s)), `${m5a} → ${await ileti(s)}`);
    const n = await yazilanlar(); const tekrar = await cagir(s, "stk2_teslim_al", b4.govde);
    ok("B6 aynı gövde yeniden gelirse saklı sonuç döner (200); hiçbir sayı değişmez", tekrar.durum === 200 && (await yazilanlar()) === n && (await atamaDurum(F[u].k1)) === "3/0/0/verildi", kisa(tekrar.govde, 120));
    ok("B7 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ İ — İKİ CİHAZ: bayat ön bilgiyle gelen ikinci teslim sunucuda reddedilir, hiçbir şey yazılmaz, ekran yenilenir ════════
async function i() {
  console.log("\n── İ — iki cihaz (Teslimci + Yönetici)");
  const x1 = await ekranAc(DB, { kullanici: "Teslimci", adres: O.TEST_KOK + "test.html" }); const s1 = x1.sayfa;
  const x2 = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s2 = x2.sayfa;
  const u = "ur-4";
  try {
    for (const s of [s1, s2]) { await modulAc(s); await sekme(s, "teslim"); await uretimAc(s, u); await isSec(s, F[u].k1); }
    // İ1 — açık kalan yarışı: iki cihaz açık kalanı 10 gördü; cihaz 1 8'ini (40 × 6 + 41 × 2) teslim aldı; cihaz 2'nin bayat 4'ü aşar.
    await doldur(s1, `[data-stk2-teslim-saglam="${B40}"]`, 6); await doldur(s1, `[data-stk2-teslim-saglam="${B41}"]`, 2); await bekle(s1, 1500);
    await doldur(s2, `[data-stk2-teslim-saglam="${B41}"]`, 2); await doldur(s2, `[data-stk2-teslim-hurda="${B40}"]`, 0); await doldur(s2, `[data-stk2-teslim-saglam="${B40}"]`, 2); await bekle(s2, 1500);
    const gor = [await s1.locator("[data-stk2-teslim-acik]").getAttribute("data-stk2-teslim-acik"), await s2.locator("[data-stk2-teslim-acik]").getAttribute("data-stk2-teslim-acik")];
    await tikla(s1, '[data-stk2="teslim-gonder"]', 3500);
    const ok1 = (await iletiTur(s1)) === "ok" && (await atamaDurum(F[u].k1)) === "8/0/0/verildi";
    const o2 = await yazilanlar(); const us2 = await ustaKalan(F[u].k1, F[u].i1);
    await tikla(s2, '[data-stk2="teslim-gonder"]', 3500);
    const m2 = await ileti(s2);
    ok("İ1 iki cihaz aynı işte açık kalanı 10 gördü; cihaz 1 8 sağlam teslim aldı (tüketim 24). Cihaz 2'nin bayat 4'ü (açık kalan artık 2) sunucuda M2213 ret — hiçbir şey yazılmadı (iş 8 / 0 / 0, usta 6), belirsiz değil; cihaz 2 ekranı yenilendi (açık kalan 2)",
      esit(gor, ["10", "10"]) && ok1 && (await iletiTur(s2)) === "ret" && /M2213/.test(m2) && (await yazilanlar()) === o2 && us2 === "6" && (await ustaKalan(F[u].k1, F[u].i1)) === "6"
      && !(await belirsizKayit(s2)) && (await s2.locator("[data-stk2-teslim-acik]").getAttribute("data-stk2-teslim-acik")) === "2", kisa(m2, 300));
    // İ2 — malzeme yarışı + TEK İŞLEM: cihaz 1 son adımda (mamul + tüketim) formu hazırlar; cihaz 2 (yönetim) aynı ustanın Taba-41'inin 3'ünü
    // iade eder. Cihaz 1'in bayat formu (tüketim 2 + iade 2 > ustada 1) sunucuda reddedilir: TÜK / İAD / MAM hiçbiri yazılmaz.
    await isSec(s1, F[u].k2);
    await doldur(s1, `[data-stk2-teslim-saglam="${B40}"]`, 5); await bekle(s1, 1500);
    await sec(s1, `[data-stk2-teslim-mamul-depo="${B40}"]`, F.A);
    await s1.locator("[data-stk2-teslim-iade-geldi]").check(); await bekle(s1, 300);
    await doldur(s1, `[data-stk2-teslim-iade-miktar="${F[u].i2}"]`, 2);
    await sec(s1, `[data-stk2-teslim-iade-depo="${F[u].i2}"]`, F.A); await sec(s1, `[data-stk2-teslim-iade-hedef="${F[u].i2}"]`, "serbest");
    const kapali0 = await gonderKapali(s1);
    await rpc("stk2_iade_al", { atama_id: F[u].k2, satirlar: [{ ihtiyac_id: F[u].i2, girilen_miktar: 3, depo_id: F.A, hedef: "serbest", geldi: true }] });
    const o3 = await yazilanlar(); const mam0 = await depoda(V.S40, F.A); const tab0 = await depoda(V.T41, F.A); const ad0 = await atamaDurum(F[u].k2);
    await tikla(s1, '[data-stk2="teslim-gonder"]', 3500);
    const m3 = await ileti(s1);
    ok("İ2 malzeme yarışı + TEK İŞLEM: cihaz 1'in son adım formu (5 sağlam → mamul 5 Depo A, tüketim 2, iade 2) hazırken başka cihaz ustanın Taba-41'inin 3'ünü iade etti; bayat gönderim sunucuda RET — TÜK / İAD / MAM hiçbiri yazılmadı, mamul stoğu, Taba-41 deposu ve iş aynen; belirsiz değil",
      !kapali0 && (await iletiTur(s1)) === "ret" && (await yazilanlar()) === o3 && (await depoda(V.S40, F.A)) === mam0 && (await depoda(V.T41, F.A)) === tab0
      && (await atamaDurum(F[u].k2)) === ad0 && !(await belirsizKayit(s1)), kisa(m3, 300));
    await bekle(s1, 1000);
    const us3 = await ustadaHucre(s1, V.T41); const srn3 = await sorunlar(s1);
    ok("İ3 ret sonrası cihaz 1 yenilendi: ustada 1 görünür; girilenler korunur ve ekran «ustada yeterli malzeme yok» der (gönder kapalı)",
      /^1/.test(us3) && /ustada 1 var/.test(srn3) && (await gonderKapali(s1)), `${us3} · ${srn3}`);
    ok("İ4 denetim temiz; iki sayfada da hata yok", (await denetim()).length === 0 && x1.hatalar.length === 0 && x2.hatalar.length === 0,
      `${(await denetim()).join(",")} ${x1.hatalar.join(" | ")} ${x2.hatalar.join(" | ")}`);
  } finally { await x1.tarayici.close(); await x1.k.kapat(); await x2.tarayici.close(); await x2.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("Y")) await y();
    // Y koşmadıysa (tek bölüm koşusu) Teslimci'nin anahtarı doğrudan verilir; tam koşuda Y ekrandan verir.
    else await q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when k ->> 'id' = 'u-teslimci'
      then jsonb_set(k, '{yetkiler,uretim,teslim_al}', 'true'::jsonb) else k end) from jsonb_array_elements(veri -> 'kullanicilar') k)) where id = 'tekil'`);
    if (SECIM.includes("E")) await e();
    if (SECIM.includes("T")) await t();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("I")) await i();
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
