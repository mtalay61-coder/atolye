#!/usr/bin/env node
// A3-E2 / A3-R EKRAN SINAMASI — "Reçete doğrulama" + "Üretime başlat" sekmeleri. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// A3-R (kullanıcı 12 Aralık): "Reçete doğrulaması zorunlu olsun ... Her üretimde yeniden reçete onayı istenmesin; aynı doğrulanmış sürüm
// kullanılabilsin. İlgili alan değişirse yeni sürüm yeniden doğrulansın." + "Bu netliklerle R1–R6 yalnız yerelde uygulanıp sınanabilir.
// A3-E3, canlı, main ve yayın kapsam dışında kalsın." Adımlar ve ihtiyaçlar artık elle GİRİLMEZ: sunucu doğrulanmış reçeteden hesaplar,
// ekran gösterir; kullanıcı yalnız depo depo ayırma girer (K-A3-1).
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1. Kopya sonda silinir (A3E_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı açılmaz.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3e2-ekran.js [E,K,B,Y]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3e2_${process.pid}`;
const SECIM = (process.argv[2] || "E,K,B,Y").split(",");
let gec = 0, kal = 0; const kalanlar = [];
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 400) : ""}`); };
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const V = { S40: "vry-ekr-Siyah-40", T41: "vry-ekr-Taba-41" };
const UE = "ekr-bot";
const PR = { kesim: "prs-e2-kesim", saya: "prs-e2-saya" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const rpc = async (fn, yuk) => d1(`select ${fn}($1::jsonb)`, [JSON.stringify({ istek: `e2k-${process.pid}-${++istekNo}`, ...yuk })]);
const URETIMLER = ["ur-a", "ur-b", "ur-c", "ur-d", "ur-e", "ur-f", "ur-g", "ur-h", "ur-i", "ur-j"];
// Reçete (kimlikli; rc-2'nin prosesId'si YOK → doğrulama ekranında seçilecek). Mamul renksiz, Tüm Bedenler: emir adedi 10 → S40 3 × 10 = 30,
// T41 0.4 × 10 = 4 (eski A3-E2 sınamasının sayıları).
const RECETE = (F) => [
  { id: "rc-1", proses: "E2 kesim", prosesId: PR.kesim, hammaddeUrunId: UE, hammaddeAd: "Ekran Bot", renk: "Siyah", renkId: "r-siyah", beden: "40", olcuId: "b-40",
    miktar: 3, birim: "Çift", birimId: F.cf, mamulRenk: "", mamulBeden: "Tüm Bedenler", aciklama: "2. Renk" },
  { id: "rc-2", proses: "E2 saya", hammaddeUrunId: UE, hammaddeAd: "Ekran Bot", renk: "Taba", renkId: F.taba, beden: "41", olcuId: "b-41",
    miktar: 0.4, birim: "Çift", birimId: F.cf, mamulRenk: "", mamulBeden: "Tüm Bedenler" },
];

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.B = await d1("select stk2_depo_ekle('Depo B')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  F.taba = await d1("select renk_id from stk_varyant where id = $1", [V.T41]);
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);   // varsayılan depo A, ana birim Çift (0 ondalık)
  const kul = (id, ad, yetkiler) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`, yetkiler });
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb), '{prosesler}',
    coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [JSON.stringify([
    kul("u-okur2", "Okur", { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
    kul("u-bas", "Baslatici", { stok: { goruntuleme: true }, uretim: { goruntuleme: true, uretim_baslat: true } }),
  ]), JSON.stringify([{ id: PR.kesim, ad: "E2 kesim", sira: 1 }, { id: PR.saya, ad: "E2 saya", sira: 2 }])]);
  // Reçete YÖNETİM bağlantısıyla (oturumsuz) yazılır: sınama kurulumu, istemci yolu değil.
  await q("update urunler set recete = $1::jsonb where id = $2", [JSON.stringify(RECETE(F)), UE]);
  // Stok: Siyah-40 A 100 / B 50; Taba-41 A 3.
  for (const [v, d, m] of [[V.S40, F.A, 100], [V.S40, F.B, 50], [V.T41, F.A, 3]]) await rpc("stk2_fis_yaz", { tur: "GIR", satirlar: [{ varyant_id: v, depo_id: d, girilen_miktar: m }] });
  // Üretimler (renksiz, 10 adet): ur-eski aşaması ilerlemiş (başlatılamaz); diğerleri yeni.
  await q(`insert into uretim (id, siparis_no, urun_id, adet, asama) values
    ('ur-eski', 'SNM-E2-ESKI', '${UE}', 10, 'Kesimde'),
    ${URETIMLER.map((u, i) => `('${u}', 'SNM-E2-${String.fromCharCode(65 + i)}', '${UE}', 10, 'Planlandı')`).join(",\n    ")}`);
}
const uv = async (u) => (await q("select adim_sira::int s, varyant_id v, trim_scale(ihtiyac)::text i, trim_scale(ayrilan)::text a, trim_scale(yolda)::text y, trim_scale(eksik)::text e from stk2_uretim_ihtiyac_v where uretim_id = $1 order by adim_sira, varyant_id", [u]))
  .map((r) => `${r.s}:${r.v.replace("vry-ekr-", "")}:${r.i}/${r.a}/${r.y}/${r.e}`).join(" ");
const tahsisU = async (u) => (await q("select d.ad, trim_scale(sum(t.ayrilan))::text m from stk2_tahsis_v t join stk_depo d on d.id = t.depo_id join stk2_ihtiyac i on i.id = t.ihtiyac_id where i.sahip_id = $1 group by d.ad order by d.ad", [u])).map((x) => `${x.ad}:${x.m}`).join(",");
const say = async (t, w = "true") => Number(await d1(`select count(*)::int from ${t} where ${w}`));
const yazilanlar = async () => `${await say("stk2_uretim")}/${await say("stk2_uretim_adim")}/${await say("stk2_ihtiyac")}/${await say("stk2_fis")}/${await say("stk2_uretim_islem")}/${await say("stk2_istek")}`;
const fark = (a, b) => b.split("/").map((n, i) => Number(n) - Number(a.split("/")[i])).join("/");   // üretim/adım/ihtiyaç/fiş/işlem/istek artışı
const denetim = async () => [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
  ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);
const receteSatir = async (id) => (await q("select e from urunler u, jsonb_array_elements(u.recete) e where u.id = $1 and e ->> 'id' = $2", [UE, id]))[0]?.e || null;

// ── ekran yardımcıları ──
const bekle = (s, ms) => s.waitForTimeout(ms);
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1200);
}
const sekme = async (s, k) => { await s.locator(`[data-stk2-sekme="${k}"]`).click(); await bekle(s, 1500); };
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 500) : ""; };
const iletiTur = async (s) => { const l = s.locator("[data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:belirsiz")) || "null"); } catch (e) { return "OKUNAMADI"; } });
const cagir = (s, ad, govde, surum = "1.744.905") => s.evaluate(async ({ ad, govde, surum }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": surum },
    body: typeof govde === "string" ? govde : JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde, surum });
const tikla = async (s, sec, ms = 2500) => { await s.locator(sec).first().click(); await bekle(s, ms); };
const uretimAc = async (s, u) => { await s.locator(`[data-stk2-uretim="${u}"] [data-stk2="uretim-sec"]`).click(); await bekle(s, 1500); };
const onizleme = (s) => s.locator("[data-stk2-onizleme]").getAttribute("data-stk2-onizleme");
const ihSatir = (s, v) => s.locator(`[data-stk2-ihtiyac-satir="${v}"]`);
const ayir = async (satir, depo, m) => { await satir.locator(`[data-stk2-ayir-depo="${depo}"] [data-stk2="ayir-miktar"]`).fill(m); };
const baslatTikla = async (s, ms = 3000) => { await s.locator('[data-stk2="baslat-onaya"]').click(); await bekle(s, 200); await tikla(s, '[data-stk2="baslat-onayla"]', ms); };
const govdeler = []; const izle = (s) => s.on("request", (r) => { if (/\/rpc\/stk2_/.test(r.url())) govdeler.push({ url: r.url().split("/rpc/")[1], govde: r.postData() }); });
const hesapIz = async (u) => (await d1("select stk2_recete_ihtiyac($1)", [u])).hesap_iz;

// ════════ E — AKIŞ (Yönetici) ════════
async function e() {
  console.log("\n── E — Reçete doğrulama + Üretime başlat (Yönetici)");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s);
    const sekmeler = await s.locator("[data-stk2-sekme]").evaluateAll((l) => l.map((y) => y.getAttribute("data-stk2-sekme")));
    await sekme(s, "uretim");
    const dur = await s.locator("[data-stk2-uretim]").evaluateAll((l) => Object.fromEntries(l.map((y) => [y.getAttribute("data-stk2-uretim"), y.getAttribute("data-stk2-baslatilabilir")])));
    const eskiNeden = await s.locator('[data-stk2-uretim="ur-eski"] [data-stk2-uretim-neden]').innerText();
    ok("E1 'Reçete doğrulama' ve 'Üretime başlat' sekmeleri var; yeni üretimler 'Başlatılabilir', aşaması ilerlemiş üretim 'Başlatılamaz: aşama «Kesimde»'",
      sekmeler.includes("recete") && sekmeler.includes("uretim") && dur["ur-a"] === "evet" && dur["ur-eski"] === "hayir" && /aşama «Kesimde»/.test(eskiNeden), `${sekmeler.join(",")} · ${eskiNeden}`);
    await uretimAc(s, "ur-eski");
    ok("E2 başlatılamaz üretim açılınca form YOK, neden yazılı", (await s.locator('[data-stk2-baslatilamaz="ur-eski"]').count()) === 1 && (await s.locator("[data-stk2-baslat-form]").count()) === 0);
    await uretimAc(s, "ur-eski");   // kapat

    // E3: ur-a — reçete doğrulanmamış + rc-2 prosesi kimliksiz → önizleme sorunlu, başlatma kapalı, doğrulamaya geçiş düğmesi.
    await uretimAc(s, "ur-a");
    const sorunMetni = await s.locator("[data-stk2-onizleme-sorun]").innerText().catch(() => "");
    const elleGiris = await s.locator('[data-stk2="adim-ekle"], [data-stk2="ihtiyac-ekle"], [data-stk2="adim-proses"], [data-stk2="ihtiyac-miktar"]').count();
    ok("E3 kimliği eksik reçete: önizleme 'sorunlu' (prosesi kimliksiz satır; içerik sorunluyken sürüm özeti yok → sürüm 'doğrulanmamış'), 'Üretime başlat' kapalı, 'Reçete doğrulama ekranına git' var; elle adım / ihtiyaç girişi YOK",
      (await onizleme(s)) === "sorunlu" && /«E2 saya» prosesinin kimliği yok/.test(sorunMetni) && (await s.locator("[data-stk2-recete-surum]").getAttribute("data-stk2-recete-surum")) === "dogrulanmamis"
      && (await s.locator('[data-stk2="baslat-onaya"]').isDisabled()) && (await s.locator('[data-stk2="recete-dogrulamaya-git"]').count()) === 1 && elleGiris === 0, kisa(sorunMetni, 300));

    // E4: doğrulama ekranı — ürün seçili açılır; öneri YALNIZ yazı; seçim boş; doğrula kapalı.
    await tikla(s, '[data-stk2="recete-dogrulamaya-git"]', 2000);
    const urunSecili = await s.locator('[data-stk2="recete-urun"]').inputValue();
    const atama = s.locator('[data-stk2-atama="rc-2|prosesId"]');
    const secimBos = (await atama.locator('[data-stk2="recete-aday"]').inputValue()) === "";
    const oneri = await atama.locator("[data-stk2-oneri]").getAttribute("data-stk2-oneri").catch(() => null);
    const dogrulaKapali = await s.locator('[data-stk2="recete-dogrula"]').isDisabled();
    ok("E4 'Reçete doğrulama' ürün seçili açıldı; rc-2 proses ataması: aday listesi, seçim BOŞ (öneri kendiliğinden seçilmez), 'öneri: E2 saya' yalnız yazı; seçmeden doğrula kapalı; durum 'dogrulanmadi'",
      urunSecili === UE && secimBos && oneri === PR.saya && dogrulaKapali && (await s.locator("[data-stk2-recete-durum]").getAttribute("data-stk2-recete-durum")) === "dogrulanmadi",
      `${urunSecili} · öneri ${oneri}`);
    await atama.locator('[data-stk2="recete-aday"]').selectOption(PR.saya); await bekle(s, 200);
    govdeler.length = 0; const r0 = await say("stk2_recete_dogrulama");
    await tikla(s, '[data-stk2="recete-dogrula"]', 2500);
    const g5 = govdeler.filter((y) => y.url === "stk2_recete_dogrula"); const p5 = g5[0] ? JSON.parse(g5[0].govde).p : {};
    const rc2 = await receteSatir("rc-2");
    ok("E5 doğrula: TEK RPC (stk2_recete_dogrula) — atama {rc-2, prosesId, E2 saya kimliği} + recete_iz; sunucu kimliği yazdı ve sürümü doğruladı (1 kayıt); ekran 'dogrulandi', ileti sürüm no",
      g5.length === 1 && JSON.stringify(p5.atamalar) === JSON.stringify([{ satir_id: "rc-2", alan: "prosesId", deger: PR.saya }]) && !!p5.recete_iz
      && rc2 && rc2.prosesId === PR.saya && (await say("stk2_recete_dogrulama")) === r0 + 1
      && (await s.locator("[data-stk2-recete-durum]").getAttribute("data-stk2-recete-durum")) === "dogrulandi" && /reçetesi doğrulandı \(sürüm /.test(await ileti(s)),
      `${JSON.stringify(p5)} · ${await ileti(s)}`);

    // E6: önizleme — sunucu hesabı, satır kırılımı, depo tablosu boş.
    await sekme(s, "uretim"); await uretimAc(s, "ur-a");
    const s1 = ihSatir(s, V.S40), s2 = ihSatir(s, V.T41);
    const ih1 = await s1.locator("[data-stk2-onizleme-ihtiyac]").innerText(), ih2 = await s2.locator("[data-stk2-onizleme-ihtiyac]").innerText();
    const kir1 = await s1.locator("[data-stk2-kirilim]").innerText();
    const dp = await s1.locator("[data-stk2-ayir-depo]").evaluateAll((l) => l.map((y) => `${y.getAttribute("data-stk2-ayir-depo")}:${y.querySelector("input").value}:${/varsayılan/.test(y.textContent) ? "★" : ""}`));
    const surum = await s.locator("[data-stk2-recete-surum]").getAttribute("data-stk2-recete-surum");
    ok("E6 doğrulanmış sürüm: önizleme 'hazir', sürüm no görünür; ihtiyaçlar SUNUCUDAN: 1. E2 kesim Siyah-40 = 30, 2. E2 saya Taba-41 = 4; kırılım '3 Çift / adet × 10 adet = 30'; depo tablosu A ★ + B, HİÇBİR kutu dolu değil",
      (await onizleme(s)) === "hazir" && surum !== "dogrulanmamis" && ih1 === "30" && ih2 === "4" && /3 Çift \/ adet × 10 adet = 30 Çift/.test(kir1)
      && dp.length === 2 && dp.every((y) => y.split(":")[1] === "") && dp.find((y) => y.startsWith(F.A)).endsWith("★"), `${surum} · ${ih1}/${ih2} · ${kisa(kir1)} · ${dp.join(",")}`);
    await ayir(s1, F.A, "10"); await ayir(s1, F.B, "5"); await bekle(s, 200);
    const on1 = await s1.locator("[data-stk2-ihtiyac-ozet]").innerText(), on2 = await s2.locator("[data-stk2-ihtiyac-ozet]").innerText();
    const ozet = await s.locator("[data-stk2-ozet-metin]").innerText();
    ok("E7 önizleme: ihtiyaç 1 ayrılacak 15, yolda 0, eksik 15; ihtiyaç 2 eksik 4 (engellemez); özet '2 adım, 2 ihtiyaç, 2 ayırma satırı (Depo A: 1, Depo B: 1)' + eksikler",
      /Ayrılacak: 15/.test(on1) && /Yolda: 0/.test(on1) && /Eksik: 15/.test(on1) && /Eksik: 4/.test(on2) && /2 adım, 2 ihtiyaç, 2 ayırma satırı \(Depo A: 1, Depo B: 1\)/.test(ozet)
      && /Siyah \/ 40»?: 15/.test(ozet) && /Taba \/ 41»?: 4/.test(ozet) && (await s.locator('[data-stk2="baslat-onaya"]').isEnabled()), `${kisa(on1)} | ${kisa(on2)} | ${ozet}`);
    govdeler.length = 0; const once = await yazilanlar(); const iz = await hesapIz("ur-a");
    await baslatTikla(s);
    const g = govdeler.filter((y) => y.url === "stk2_uretim_baslat"); const p = g[0] ? JSON.parse(g[0].govde).p : {};
    const yukDogru = g.length === 1 && JSON.stringify(Object.keys(p).sort()) === JSON.stringify(["ayirma", "hesap_iz", "istek", "uretim_id"]) && p.uretim_id === "ur-a" && p.hesap_iz === iz
      && JSON.stringify((p.ayirma || []).map((r) => [r.proses_id, r.varyant_id, r.depo_id, r.girilen_miktar]).sort()) === JSON.stringify([[PR.kesim, V.S40, F.A, "10"], [PR.kesim, V.S40, F.B, "5"]].sort());
    ok("E8 TEK RPC (stk2_uretim_baslat): yük yalnız {istek, uretim_id, hesap_iz, ayirma} — adım / ihtiyaç GÖNDERİLMEZ; hesap_iz önizlemeninki; ayırma (proses kimliği, varyant kimliği, depo, miktar); başka stk2 yazması yok",
      yukDogru && govdeler.filter((y) => !/^stk2_(istek_sonuc|recete_ihtiyac)$/.test(y.url) && y.url !== "stk2_uretim_baslat").length === 0, JSON.stringify(p));
    const m8 = await ileti(s);
    ok("E9 sunucu: 1 üretim, 2 adım, 2 ihtiyaç, 1 AYR, 1 işlem; tahsis A 10 / B 5; 30/15/0/15 ve 4/0/0/4; sabit reçete kopyası (geçerli, doğrulama kimliğiyle); ileti işlem + AYR no + sürüm",
      (await uv("ur-a")) === "1:Siyah-40:30/15/0/15 2:Taba-41:4/0/0/4" && (await tahsisU("ur-a")) === "Depo A:10,Depo B:5"
      && (await say("stk2_uretim_recete", "uretim_id = 'ur-a' and durum = 'gecerli' and dogrulama_id is not null")) === 1
      && /yeni modelde başlatıldı: işlem .+ · AYR fişi AYR-.+sabitlendi/.test(m8) && fark(once, await yazilanlar()) === "1/2/2/1/1/1", `${fark(once, await yazilanlar())} · ${await uv("ur-a")} · ${m8}`);
    const pn = s.locator('[data-stk2-baslamis="ur-a"]');
    const pnTxt = (await pn.count()) ? await pn.innerText() : "";
    const ayrilan = await pn.locator("[data-stk2-baslamis-ayrilan]").evaluateAll((l) => l.map((y) => y.textContent));
    ok("E10 başlatılmış panel sunucu görünümünden: ayrılan '15 (Depo A: 10, Depo B: 5)' ve '0', başlatma işlemi + AYR no; form yok",
      /Başlatma işlemi .+ · AYR fişi AYR-/.test(pnTxt) && ayrilan.join("|") === "15 (Depo A: 10, Depo B: 5)|0" && (await s.locator('[data-stk2-baslat-form="ur-a"]').count()) === 0, kisa(pnTxt, 300));

    // E11: ur-b — AYNI doğrulanmış sürüm: yeniden onay istenmez; ayırmasız başlatma, fiş yok.
    await uretimAc(s, "ur-b");
    const hazir11 = await onizleme(s);
    const fissiz = await s.locator("[data-stk2-ozet-fissiz]").count();
    const f0 = await say("stk2_fis"), d0 = await say("stk2_recete_dogrulama");
    await baslatTikla(s);
    ok("E11 ikinci üretim aynı sürümle: önizleme doğrudan 'hazir' (yeniden doğrulama YOK, doğrulama kaydı artmadı); ayırmasız → fiş yazılmadı; 30/0/0/30 ve 4/0/0/4",
      hazir11 === "hazir" && fissiz === 1 && (await say("stk2_fis")) === f0 && (await say("stk2_recete_dogrulama")) === d0
      && (await uv("ur-b")) === "1:Siyah-40:30/0/0/30 2:Taba-41:4/0/0/4" && /fiş yazılmadı/.test(await ileti(s)), `${hazir11} · ${await uv("ur-b")} · ${await ileti(s)}`);

    // E12: bayat ön bilgi (M2204).
    await uretimAc(s, "ur-c");
    await ayir(ihSatir(s, V.S40), F.A, "5");
    await q("update uretim set asama = 'Kesimde' where id = 'ur-c'");
    const o12 = await yazilanlar();
    await baslatTikla(s);
    const m12 = await ileti(s);
    ok("E12 bayat ön bilgi: sunucu M2204 (üretim no + 'aşama «Kesimde»'); hiçbir şey yazılmadı; belirsiz kaydı yok; form yerine neden kutusu",
      (await iletiTur(s)) === "ret" && /M2204/.test(m12) && /SNM-E2-C/.test(m12) && (await yazilanlar()) === o12 && !(await belirsizKayit(s))
      && (await s.locator('[data-stk2-baslat-form="ur-c"]').count()) === 0, m12);
    await q("update uretim set asama = 'Planlandı' where id = 'ur-c'");
    await uretimAc(s, "ur-c");   // kapat

    // E13: BAYAT HESAP (M2277) — form açıkken emir adedi 10 → 5: sunucu reddeder, ekran yeniden okur, ayırma girdileri sıfırlanır; yeni hesapla başlar.
    await uretimAc(s, "ur-d");
    await ayir(ihSatir(s, V.S40), F.A, "7"); await bekle(s, 200);
    await q("update uretim set adet = 5 where id = 'ur-d'");
    const o13 = await yazilanlar();
    await baslatTikla(s, 3500);
    const m13 = await ileti(s);
    const yeniIh = await ihSatir(s, V.S40).locator("[data-stk2-onizleme-ihtiyac]").innerText();
    const kutu = await ihSatir(s, V.S40).locator(`[data-stk2-ayir-depo="${F.A}"] [data-stk2="ayir-miktar"]`).inputValue();
    ok("E13 bayat hesap: M2277 ('ekranda gösterilen ihtiyaç hesabı artık geçerli değil'); hiçbir şey yazılmadı; önizleme yeniden okundu (Siyah-40 = 15) ve ayırma kutusu SIFIRLANDI (eski 7 yeni satıra kaymadı)",
      (await iletiTur(s)) === "ret" && /M2277/.test(m13) && (await yazilanlar()) === o13 && yeniIh === "15" && kutu === "", `${m13} · ${yeniIh} · '${kutu}'`);
    await baslatTikla(s);
    ok("E14 kullanıcı yeni hesaba bakıp yeniden onayladı → başlatıldı (15/0/0/15 ve 2/0/0/2)", (await uv("ur-d")) === "1:Siyah-40:15/0/0/15 2:Taba-41:2/0/0/2", await uv("ur-d"));

    // E15: serbest yetmez (M2101) + ön denetim (ayrılacak > ihtiyaç).
    await uretimAc(s, "ur-e");
    await ayir(ihSatir(s, V.T41), F.A, "4"); await bekle(s, 200);
    const o15 = await yazilanlar();
    await baslatTikla(s);
    const m15 = await ileti(s);
    const kutu15 = await ihSatir(s, V.T41).locator(`[data-stk2-ayir-depo="${F.A}"] [data-stk2="ayir-miktar"]`).inputValue();
    await ayir(ihSatir(s, V.T41), F.A, "5"); await bekle(s, 200);
    const asim = (await s.locator('[data-stk2="baslat-onaya"]').isDisabled()) && /ihtiyacı aşmamalı/.test(await s.locator("[data-stk2-baslat-eksik-bilgi]").innerText());
    ok("E15 serbest yetmez (Taba-41 A'da 3, istenen 4): M2101 adlı ileti, hiçbir şey yazılmadı, girilen 4 korunur (hesap bayat değil); ayrılacak 5 > ihtiyaç 4 → düğme kapalı + gerekçe",
      (await iletiTur(s)) === "ret" && /M2101/.test(m15) && (await yazilanlar()) === o15 && kutu15 === "4" && asim, m15);
    await ayir(ihSatir(s, V.T41), F.A, ""); await uretimAc(s, "ur-e");   // kapat

    // E16: SÜRÜM DEĞİŞİR → yeniden doğrulama. rc-1 katsayısı 3 → 2 (yönetim bağlantısı): yeni sürüm doğrulanmamış.
    await q(`update urunler set recete = (select jsonb_agg(case when e ->> 'id' = 'rc-1' then jsonb_set(e, '{miktar}', '2') else e end) from jsonb_array_elements(recete) e) where id = $1`, [UE]);
    await uretimAc(s, "ur-f");
    const sorun16 = await s.locator("[data-stk2-onizleme-sorun]").innerText().catch(() => "");
    const kapali16 = await s.locator('[data-stk2="baslat-onaya"]').isDisabled();
    await tikla(s, '[data-stk2="recete-dogrulamaya-git"]', 2000);
    const atamaYok = (await s.locator("[data-stk2-recete-atama]").count()) === 0;
    const dugme = await s.locator('[data-stk2="recete-dogrula"]').innerText();
    await tikla(s, '[data-stk2="recete-dogrula"]', 2500);
    await sekme(s, "uretim"); await uretimAc(s, "ur-f");
    const ih16 = await ihSatir(s, V.S40).locator("[data-stk2-onizleme-ihtiyac]").innerText();
    ok("E16 katsayı değişti → yeni sürüm doğrulanmamış: önizleme 'bu sürümü doğrulanmamış', başlatma kapalı; doğrulama ekranında atanacak kimlik yok, 'Bu sürümü doğrula' → 2. doğrulama kaydı; yeni önizleme Siyah-40 = 20",
      /doğrulanmamış/.test(sorun16) && kapali16 && atamaYok && /Bu sürümü doğrula/.test(dugme) && (await say("stk2_recete_dogrulama")) === 2 && ih16 === "20", `${kisa(sorun16)} · ${ih16}`);
    const sabit = await q("select trim_scale(katsayi)::text k from stk2_uretim_recete_satir where uretim_id = 'ur-a' and recete_satir_id = 'rc-1'");
    ok("E17 başlamış üretim etkilenmez: ur-a'nın sabit kopyasında rc-1 katsayısı 3 (canlı reçetede 2); ur-a ihtiyacı 30 kaldı",
      sabit.length === 1 && sabit[0].k === "3" && /^1:Siyah-40:30\//.test(await uv("ur-a")), JSON.stringify(sabit));
    await uretimAc(s, "ur-f");   // kapat
    const dom = `${await s.locator("[data-stk2-modul]").innerText()}`;
    ok("E18 ekranda mali alan ve oturum e-postası yok (fiyat / tutar / maliyet / ücret / ₺ / @)", !/fiyat|tutar|maliyet|ücret|₺|@/i.test(dom), dom.match(/fiyat|tutar|maliyet|ücret|₺|@[^\s]*/i));
    ok("E19 denetim görünümleri (A1 / A2 / A3) temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ K — ÜRÜN KARTI: kimliksiz satır ADDAN damgalanmaz (taslak kalır); kimlik grup seçicisinden KAYITLA verilir; eski istemci sunucuda reddedilir ════════
// A3-R2 (1.744.904): 1.744.903 değişen satıra adı tutan tek prosesin kimliğini kayıt sınırında damgalıyordu; kullanıcı kararıyla ("addan proses
// kimliği bulma kalıcı yöntem olmasın") kaldırıldı. Artık kimliksiz satır kaydedilir ama reçete TASLAK sayılır; kimlik listeden seçilir.
async function k() {
  console.log("\n── K — ürün kartında reçete kaydı (ad damgası yok → taslak; grup seçicisi kimlik verir) + eski istemci reddi");
  // rc-1'in prosesId'si silinir (yönetim bağlantısı): eski/kimliksiz kayıt benzetimi.
  await q(`update urunler set recete = (select jsonb_agg(case when e ->> 'id' = 'rc-1' then e - 'prosesId' else e end) from jsonb_array_elements(recete) e) where id = $1`, [UE]);
  const durum = async () => d1("select stk2_recete_durum($1)", [UE]);
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    for (let i = 0; i < 20 && !(await s.locator('[data-nav="Ürün Stok"]').count()); i++) await bekle(s, 300);
    await s.evaluate(() => { const b = document.querySelector('[data-nav="Ürün Stok"]'); if (b) b.click(); });
    await bekle(s, 1500);
    await s.evaluate(() => {
      const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "Ekran Bot" && e.getBoundingClientRect().width > 0);
      let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
    });
    await bekle(s, 1500);
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
    await bekle(s, 1200);
    const pozVar = await s.locator('[data-recete-pozisyon="2. Renk"]').count();
    if (pozVar) {
      await s.locator('[data-recete-pozisyon="2. Renk"]').first().click(); await bekle(s, 200);
      await s.locator('[data-recete-pozisyon-sec="2. Renk"]').first().selectOption("1. Renk"); await bekle(s, 3500);
    }
    const rc1 = await receteSatir("rc-1"), rc2 = await receteSatir("rc-2"); const d1k = await durum();
    ok("K1 yeni istemci (1.744.905) kimliksiz satırın pozisyonunu değiştirdi → kayıt SUNUCUDA geçti (M2283 yok); satıra addan kimlik DAMGALANMADI; diğer satır aynen; reçete durumu 'taslak' (üretimde kullanılamaz)",
      pozVar > 0 && rc1 && rc1.aciklama === "1. Renk" && !rc1.prosesId && rc2 && rc2.prosesId === PR.saya && d1k && d1k.durum === "taslak",
      `poz ${pozVar} · ${JSON.stringify(rc1)} · durum ${d1k && d1k.durum}/${d1k && d1k.eksik_sayisi}`);
    const gs = s.locator('[data-recete-grup-proses="E2 kesim"]').first();
    const gsDeger = (await gs.count()) ? await gs.inputValue() : null;
    const gsSec = (await gs.count()) ? await gs.locator("option").evaluateAll((l) => l.map((o) => [o.value, o.textContent.trim()])) : [];
    ok("K2 grup seçicisi kimliksiz satırı 'E2 kesim (kimliksiz — listeden seçin)' olarak gösterir; seçenek değerleri Tanımlar kayıt KİMLİKLERİ",
      gsDeger === "__kimliksiz__" && gsSec.some(([v]) => v === PR.kesim) && gsSec.some(([v]) => v === PR.saya), `${gsDeger} · ${JSON.stringify(gsSec)}`);
    const eski = await s.evaluate(async ({ UE }) => {
      const o = JSON.parse(localStorage.getItem("atolye:oturum"));
      const y = await fetch(`https://yerel.supabase.co/rest/v1/urunler?id=eq.${UE}`, { method: "PATCH", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": "1.744.903", prefer: "return=minimal" },
        body: JSON.stringify({ recete: [] }) });
      return { durum: y.status, govde: await y.text() };
    }, { UE });
    ok("K3 eski istemci (1.744.903 — ad damgalayan sürüm; sunucu 1.744.905 altını reddeder) aynı ürünün reçetesini değiştiremez: sunucu M2283; reçete aynen kaldı",
      eski.durum >= 400 && /M2283/.test(eski.govde) && (await receteSatir("rc-1")) !== null, kisa(eski.govde, 300));
    if (await gs.count()) { await gs.selectOption(PR.kesim); await bekle(s, 3500); }
    const rc1b = await receteSatir("rc-1"); const d2k = await durum();
    ok("K4 grup seçicisinden 'E2 kesim' KAYDI seçildi → satıra ad + kimlik birlikte yazıldı; reçete taslaktan çıktı (yalnız kimlik eki: önceki doğrulama geçerli)",
      rc1b && rc1b.prosesId === PR.kesim && rc1b.proses === "E2 kesim" && d2k && d2k.durum === "dogrulandi", `${JSON.stringify(rc1b)} · durum ${d2k && d2k.durum}`);
    ok("K5 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ B — YANIT KAYBI: aynı istek güvenle doğrulanır / yeniden gönderilir; ikinci başlatma yok ════════
async function b() {
  console.log("\n── B — yanıt kaybında aynı istek (Yönetici)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_uretim_baslat/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { mudahale, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "uretim");
    await uretimAc(s, "ur-g");
    await ayir(ihSatir(s, V.S40), F.A, "2");
    const a0 = await say("stk2_fis", "tur = 'AYR'");
    kip = "kayip"; giden.length = 0;
    await baslatTikla(s, 4500);
    const b1 = await belirsizKayit(s);
    ok("B1 yanıt kaybı (sunucu işledi, yanıt gelmedi): 'sonuç belirsiz', kayıt tür uretim_baslat + istek + gövde saklı; sunucuda TEK başlatma + TEK AYR; başlat düğmesi kapalı",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.tur === "uretim_baslat" && (await say("stk2_uretim", "uretim_id = 'ur-g'")) === 1 && (await say("stk2_fis", "tur = 'AYR'")) === a0 + 1
      && new Set(giden).size === 1 && (await s.locator('[data-stk2="baslat-onaya"], [data-stk2="baslat-onayla"]').first().isDisabled()), `${await ileti(s)} · deneme ${giden.length}`);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m2 = await ileti(s);
    ok("B2 yenileme sonrası kendiliğinden doğrulandı (stk2_istek_sonuc): 'İŞLENMİŞ' + AYR fişi no; belirsiz kaydı temiz; başlatma bir kez",
      /Üretime başlat sunucuda İŞLENMİŞ/.test(m2) && /AYR fişi AYR-/.test(m2) && !(await belirsizKayit(s)) && (await say("stk2_uretim_islem", "uretim_id = 'ur-g'")) === 1, m2);
    await sekme(s, "uretim"); await uretimAc(s, "ur-g");
    ok("B3 doğrulamadan sonra ekran üretimi başlatılmış gösterir (sunucu sayıları 20/2/0/18 — sürüm 2 katsayısı); form yok",
      (await s.locator('[data-stk2-baslamis="ur-g"]').count()) === 1 && (await s.locator('[data-stk2-baslat-form="ur-g"]').count()) === 0 && /^1:Siyah-40:20\/2\/0\/18/.test(await uv("ur-g")), await uv("ur-g"));
    await uretimAc(s, "ur-g"); await uretimAc(s, "ur-h");
    kip = "kes"; giden.length = 0;
    await baslatTikla(s, 4500);
    const b4 = await belirsizKayit(s);
    ok("B4 istek ulaşmadı: 'sonuç belirsiz', sunucuda bu istekle kayıt yok", (await iletiTur(s)) === "belirsiz" && b4 && (await say("stk2_istek", `istek = '${b4.istek}'`)) === 0
      && (await say("stk2_uretim", "uretim_id = 'ur-h'")) === 0);
    kip = null; giden.length = 0;
    await tikla(s, '[data-stk2="dogrula"]', 1800);
    const m5a = await ileti(s);
    await tikla(s, '[data-stk2="yeniden-gonder"]', 3000);
    ok("B5 'Durumu doğrula' işlenmiş istek göremez; 'Aynı işlemi yeniden gönder' aynı kimlik + gövdeyle (aynı hesap_iz) TEK başlatma, belirsiz temizlendi",
      /görünmüyor/.test(m5a) && (await say("stk2_uretim", "uretim_id = 'ur-h'")) === 1 && giden.length >= 1 && giden.every((g) => g === b4.govde) && !(await belirsizKayit(s))
      && /Üretime başlat kesinleşti/.test(await ileti(s)), `${m5a} → ${await ileti(s)}`);
    const n = await yazilanlar(); const tekrar = await cagir(s, "stk2_uretim_baslat", b4.govde);
    ok("B6 aynı gövde yeniden gelirse saklı sonuç döner (200, aynı işlem); hiçbir sayı değişmez", tekrar.durum === 200 && (await yazilanlar()) === n
      && JSON.parse(tekrar.govde).uretim_id === "ur-h", kisa(tekrar.govde, 120));
    const bas = JSON.parse(b4.govde); bas.p.istek = `b7-${Date.now()}`;
    const yeni = await cagir(s, "stk2_uretim_baslat", bas);
    ok("B7 aynı üretim YENİ istek kimliğiyle ikinci kez: M2204 'zaten ... başlatılmış'; hiçbir şey yazılmadı", yeni.durum >= 400 && /M2204/.test(yeni.govde) && /zaten/.test(yeni.govde)
      && (await yazilanlar()) === n, kisa(yeni.govde, 160));
    ok("B8 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ Y — YETKİ: Okur (yalnız görüntüleme), Baslatici (uretim_baslat; stok·ayırma ve recete_dogrula yok) ════════
async function y() {
  console.log("\n── Y — yetki (Yönetici olmayan kullanıcılar)");
  let x = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" }); let s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "uretim"); await uretimAc(s, "ur-i");
    const not = await s.locator('[data-stk2-uretim-yetki="yok"]').count();
    const kapali = await s.locator('[data-stk2="baslat-onaya"]').isDisabled();
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_uretim_baslat", { p: { istek: `y1-${Date.now()}`, uretim_id: "ur-i", hesap_iz: await hesapIz("ur-i") } });
    ok("Y1 Okur: önizleme görünür, yetki notu, 'Üretime başlat' kapalı; doğrudan çağrı sunucuda 42501, hiçbir şey yazılmadı",
      (await onizleme(s)) === "hazir" && not === 1 && kapali && r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o, kisa(r.govde, 100));
    await sekme(s, "recete"); await s.locator('[data-stk2="recete-urun"]').selectOption(UE); await bekle(s, 1500);
    const rd = await say("stk2_recete_dogrulama");
    const r2 = await cagir(s, "stk2_recete_dogrula", { p: { istek: `y1b-${Date.now()}`, urun_id: UE, recete_iz: (await d1("select stk2_recete_durum($1)", [UE])).recete_iz } });
    ok("Y2 Okur reçete doğrulama: ekran salt okunur (yetki notu, doğrula kapalı); doğrudan çağrı 42501, kayıt yok",
      (await s.locator('[data-stk2-recete-yetki="yok"]').count()) === 1 && (await s.locator('[data-stk2="recete-dogrula"]').isDisabled()) && r2.durum >= 400 && /42501/.test(r2.govde)
      && (await say("stk2_recete_dogrulama")) === rd, kisa(r2.govde, 100));
    ok("Y2b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { kullanici: "Baslatici", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "uretim"); await uretimAc(s, "ur-i");
    const ayKapali = await ihSatir(s, V.S40).locator('[data-stk2="ayir-miktar"]').first().isDisabled();
    const not = await s.locator('[data-stk2-ayirma-yetki="yok"]').count();
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_uretim_baslat", { p: { istek: `y2-${Date.now()}`, uretim_id: "ur-j", hesap_iz: await hesapIz("ur-j"),
      ayirma: [{ proses_id: PR.kesim, varyant_id: V.S40, depo_id: F.A, girilen_miktar: 1 }] } });
    const ret = r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o;
    await baslatTikla(s);
    ok("Y3 Baslatici (uretim_baslat; stok·ayırma YOK): ayırma kutuları kapalı + not; ayırmalı doğrudan çağrı 42501; ekrandan ayırmasız başlatma başarılı (fiş yok)",
      ayKapali && not === 1 && ret && /yeni modelde başlatıldı/.test(await ileti(s)) && /^1:Siyah-40:20\/0\/0\/20/.test(await uv("ur-i"))
      && (await say("stk2_uretim_islem", "uretim_id = 'ur-i' and fis_id is null")) === 1, `${kisa(r.govde, 80)} · ${await ileti(s)}`);
    ok("Y4 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("E")) await e();
    if (SECIM.includes("K")) await k();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("Y")) await y();
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
