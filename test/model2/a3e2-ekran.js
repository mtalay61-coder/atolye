#!/usr/bin/env node
// A3-E2 EKRAN SINAMASI (12 Aralık) — "Üretime başlat" sekmesi: başlatılabilirlik ön bilgisi, kimlikli proses / varyant seçimi, reçete
// yalnız başvuru, depo depo ayırma (K-A3-1), yolda ve eksik önizlemesi, onay özeti, TEK işlem, sunucu sayıları, yanıt kaybında aynı
// isteğin doğrulanması, yetki. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// Kullanıcı (12 Aralık): "yalnız A3-E2 'Üretime başlat' ekranını yerelde uygula ... A3-E3 ve sonrasına geçme. Canlı, main ve yayın kapsam dışında."
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1. Kopya sonda silinir (A3E_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı açılmaz.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3e2-ekran.js [E,B,Y]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3e2_${process.pid}`;
const SECIM = (process.argv[2] || "E,B,Y").split(",");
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
const URETIMLER = ["ur-a", "ur-b", "ur-c", "ur-d", "ur-e", "ur-f", "ur-g", "ur-h"];

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.B = await d1("select stk2_depo_ekle('Depo B')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);   // varsayılan depo A
  const kul = (id, ad, yetkiler) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`, yetkiler });
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb), '{prosesler}',
    coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [JSON.stringify([
    kul("u-okur2", "Okur", { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
    kul("u-bas", "Baslatici", { stok: { goruntuleme: true }, uretim: { goruntuleme: true, uretim_baslat: true } }),
  ]), JSON.stringify([{ id: PR.kesim, ad: "E2 kesim", sira: 1 }, { id: PR.saya, ad: "E2 saya", sira: 2 }])]);
  // Reçete (bugünkü kart, AD tabanlı): yalnız başvuru olarak görünecek. Bir satır "E2 kesim" (Siyah), bir satır Tanımlar'da olmayan proses adı.
  await q(`update urunler set recete = $1::jsonb where id = $2`, [JSON.stringify([
    { id: "rc-1", proses: "E2 kesim", hammaddeUrunId: UE, hammaddeAd: "Ekran Bot", renk: "Siyah", beden: "40", miktar: 2, birim: "Çift", mamulRenk: "Siyah" },
    { id: "rc-2", proses: "Eski proses adı", hammaddeUrunId: UE, hammaddeAd: "Ekran Bot", renk: "Taba", beden: "41", miktar: 1, birim: "Çift", mamulRenk: "Siyah" },
    { id: "rc-3", proses: "E2 kesim", hammaddeUrunId: UE, hammaddeAd: "Ekran Bot", renk: "Taba", miktar: 1, birim: "Çift", mamulRenk: "Kırmızı" },
  ]), UE]);
  // Stok: Siyah-40 A 100 / B 50; Taba-41 A 3.
  for (const [v, d, m] of [[V.S40, F.A, 100], [V.S40, F.B, 50], [V.T41, F.A, 3]]) await rpc("stk2_fis_yaz", { tur: "GIR", satirlar: [{ varyant_id: v, depo_id: d, girilen_miktar: m }] });
  // Üretimler: ur-eski aşaması ilerlemiş (başlatılamaz); diğerleri yeni. Sıra: en yeni üstte.
  await q(`insert into uretim (id, siparis_no, urun_id, adet, asama, renk) values
    ('ur-eski', 'SNM-E2-ESKI', '${UE}', 10, 'Kesimde', 'Siyah'),
    ${URETIMLER.map((u, i) => `('${u}', 'SNM-E2-${String.fromCharCode(65 + i)}', '${UE}', 10, 'Planlandı', 'Siyah')`).join(",\n    ")}`);
}
const uv = async (u) => (await q("select adim_sira::int s, varyant_id v, trim_scale(ihtiyac)::text i, trim_scale(ayrilan)::text a, trim_scale(yolda)::text y, trim_scale(eksik)::text e from stk2_uretim_ihtiyac_v where uretim_id = $1 order by adim_sira, varyant_id", [u]))
  .map((r) => `${r.s}:${r.v.replace("vry-ekr-", "")}:${r.i}/${r.a}/${r.y}/${r.e}`).join(" ");
const tahsisU = async (u) => (await q("select d.ad, trim_scale(sum(t.ayrilan))::text m from stk2_tahsis_v t join stk_depo d on d.id = t.depo_id join stk2_ihtiyac i on i.id = t.ihtiyac_id where i.sahip_id = $1 group by d.ad order by d.ad", [u])).map((x) => `${x.ad}:${x.m}`).join(",");
const say = async (t, w = "true") => Number(await d1(`select count(*)::int from ${t} where ${w}`));
const yazilanlar = async () => `${await say("stk2_uretim")}/${await say("stk2_uretim_adim")}/${await say("stk2_ihtiyac")}/${await say("stk2_fis")}/${await say("stk2_uretim_islem")}/${await say("stk2_istek")}`;
const fark = (a, b) => b.split("/").map((n, i) => Number(n) - Number(a.split("/")[i])).join("/");   // üretim/adım/ihtiyaç/fiş/işlem/istek artışı
const denetim = async () => [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
  ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);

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
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem("stk2:belirsiz") || "null"); } catch (e) { return "OKUNAMADI"; } });
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": "1.744.902" },
    body: typeof govde === "string" ? govde : JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde });
const tikla = async (s, sec, ms = 2500) => { await s.locator(sec).first().click(); await bekle(s, ms); };
const uretimAc = async (s, u) => { await s.locator(`[data-stk2-uretim="${u}"] [data-stk2="uretim-sec"]`).click(); await bekle(s, 900); };
const adimEkle = async (s, proses) => {
  await s.locator('[data-stk2="adim-ekle"]').click(); await bekle(s, 200);
  await s.locator('[data-stk2="adim-proses"]').last().selectOption(proses); await bekle(s, 300);
};
// n. adıma (1'den) ihtiyaç ekle: ürün + varyant + miktar; dönüş satır yerleştirici.
const ihtiyacEkle = async (s, n, varyant, miktar, receteden = false) => {
  const ad = s.locator(`[data-stk2-adim="${n}"]`);
  if (receteden) await ad.locator('[data-stk2="recete-ekle"]').first().click();
  else { await ad.locator('[data-stk2="ihtiyac-ekle"]').click(); await bekle(s, 200); await ad.locator('[data-stk2="ihtiyac-urun"]').last().selectOption(UE); }
  await bekle(s, 900);
  await ad.locator('[data-stk2="ihtiyac-varyant"]').last().selectOption(varyant); await bekle(s, 900);
  await ad.locator('[data-stk2="ihtiyac-miktar"]').last().fill(miktar); await bekle(s, 150);
  return ad.locator(`[data-stk2-ihtiyac-satir="${varyant}"]`);
};
const ayir = async (satir, depo, m) => { await satir.locator(`[data-stk2-ayir-depo="${depo}"] [data-stk2="ayir-miktar"]`).fill(m); };
const baslatTikla = async (s, ms = 3000) => { await s.locator('[data-stk2="baslat-onaya"]').click(); await bekle(s, 200); await tikla(s, '[data-stk2="baslat-onayla"]', ms); };
const govdeler = []; const izle = (s) => s.on("request", (r) => { if (/\/rpc\/stk2_/.test(r.url())) govdeler.push({ url: r.url().split("/rpc/")[1], govde: r.postData() }); });

// ════════ E — AKIŞ (Yönetici) ════════
async function e() {
  console.log("\n── E — A3-E2 Üretime başlat (Yönetici)");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s);
    const sekmeVar = await s.locator('[data-stk2-sekme="uretim"]').count();
    await sekme(s, "uretim");
    const dur = await s.locator("[data-stk2-uretim]").evaluateAll((l) => Object.fromEntries(l.map((y) => [y.getAttribute("data-stk2-uretim"), y.getAttribute("data-stk2-baslatilabilir")])));
    const eskiNeden = await s.locator('[data-stk2-uretim="ur-eski"] [data-stk2-uretim-neden]').innerText();
    ok("E1 'Üretime başlat' sekmesi var; yeni üretimler 'Başlatılabilir', aşaması ilerlemiş üretim nedeniyle 'Başlatılamaz: aşama «Kesimde»'",
      sekmeVar === 1 && dur["ur-a"] === "evet" && dur["ur-b"] === "evet" && dur["ur-eski"] === "hayir" && /aşama «Kesimde»/.test(eskiNeden), `${JSON.stringify(dur)} · ${eskiNeden}`);
    await uretimAc(s, "ur-eski");
    ok("E2 başlatılamaz üretim açılınca form YOK, neden yazılı", (await s.locator('[data-stk2-baslatilamaz="ur-eski"]').count()) === 1 && (await s.locator("[data-stk2-baslat-form]").count()) === 0);
    await uretimAc(s, "ur-eski");   // kapat

    // E3: ur-a — iki proses (kimlikle), adım 1'de reçeteden S40 × 30, iki depodan elle ayırma (A 10, B 5); adım 2'de T41 × 4 ayırmasız.
    await uretimAc(s, "ur-a");
    const receteProses = await s.locator("[data-stk2-recete-proses]").innerText();
    await adimEkle(s, PR.kesim); await adimEkle(s, PR.saya);
    const ref = await s.locator('[data-stk2-adim="1"] [data-stk2-recete-satir]').count();
    const eslesmeyen = await s.locator("[data-stk2-recete-eslesmeyen]").getAttribute("data-stk2-recete-eslesmeyen");
    const s1 = await ihtiyacEkle(s, 1, V.S40, "30", true);
    const dp = await s1.locator("[data-stk2-ayir-depo]").evaluateAll((l) => l.map((y) => `${y.getAttribute("data-stk2-ayir-depo")}:${y.querySelector("input").value}:${/varsayılan/.test(y.textContent) ? "★" : ""}`));
    const urunSecili = await s1.locator('[data-stk2="ihtiyac-urun"]').inputValue();
    ok("E3 reçete yalnız başvuru: proses adları listede; adım 1 altında yalnız «E2 kesim» + üretim rengi (Siyah) satırı (1), eşleşmeyen satır ayrı listede (1), başka renk sayıyla belirtildi; "
      + "'İhtiyaç olarak ekle' yalnız ürünü (kimlik) doldurdu; depo tablosu A ★ varsayılan + B, HİÇBİR kutu dolu değil (K-A3-1)",
      /E2 kesim → Eski proses adı/.test(receteProses) && /başka renge ait 1/.test(receteProses) && ref === 1 && eslesmeyen === "1" && urunSecili === UE
      && dp.length === 2 && dp.every((y) => y.split(":")[1] === "") && dp.find((y) => y.startsWith(F.A)).endsWith("★"), `${receteProses} · ${dp.join(",")}`);
    await ayir(s1, F.A, "10"); await ayir(s1, F.B, "5"); await bekle(s, 200);
    const on1 = await s1.locator("[data-stk2-ihtiyac-ozet]").innerText();
    const s2 = await ihtiyacEkle(s, 2, V.T41, "4");
    const on2 = await s2.locator("[data-stk2-ihtiyac-ozet]").innerText();
    const ozet = await s.locator("[data-stk2-ozet-metin]").innerText();
    ok("E4 önizleme: ihtiyaç 1 ayrılacak 15, yolda 0, eksik 15; ihtiyaç 2 ayrılacak 0, yolda 0, eksik 4 (kırmızı, engellemez); onay özeti '2 adım, 2 ihtiyaç, 2 ayırma satırı (Depo A: 1, Depo B: 1)' + eksikler",
      /Ayrılacak: 15/.test(on1) && /Yolda: 0/.test(on1) && /Eksik: 15/.test(on1) && /Eksik: 4/.test(on2) && /2 adım, 2 ihtiyaç, 2 ayırma satırı \(Depo A: 1, Depo B: 1\)/.test(ozet)
      && /Siyah \/ 40: 15/.test(ozet) && /Taba \/ 41: 4/.test(ozet) && (await s.locator('[data-stk2="baslat-onaya"]').isEnabled()), `${kisa(on1)} | ${kisa(on2)} | ${ozet}`);
    govdeler.length = 0; const once = await yazilanlar();
    await baslatTikla(s);
    const g = govdeler.filter((y) => y.url === "stk2_uretim_baslat"); const p = g[0] ? JSON.parse(g[0].govde).p : {};
    const yukDogru = g.length === 1 && p.uretim_id === "ur-a" && JSON.stringify(p.adimlar) === JSON.stringify([{ sira: 1, proses_id: PR.kesim }, { sira: 2, proses_id: PR.saya }])
      && JSON.stringify(p.ihtiyaclar) === JSON.stringify([{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: "30" }, { adim_sira: 2, varyant_id: V.T41, girilen_miktar: "4" }])
      && JSON.stringify((p.ayirma || []).map((r) => [r.ihtiyac_sira, r.depo_id, r.girilen_miktar]).sort()) === JSON.stringify([[1, F.A, "10"], [1, F.B, "5"]].sort());
    ok("E5 TEK RPC (stk2_uretim_baslat): adımlar proses KİMLİĞİYLE sıra 1-2, ihtiyaçlar varyant kimliğiyle, ayırma yalnız girilen iki (depo, miktar) satırı; başka stk2 yazması yok",
      yukDogru && govdeler.filter((y) => !/^stk2_(istek_sonuc)$/.test(y.url) && y.url !== "stk2_uretim_baslat").length === 0, JSON.stringify(p));
    const m5 = await ileti(s);
    ok("E6 sunucu: 1 üretim, 2 adım, 2 ihtiyaç, 1 AYR fişi, 1 işlem; tahsis A 10 / B 5; görünüm sayıları ihtiyaç/ayrılan/yolda/eksik = 30/15/0/15 ve 4/0/0/4; ileti işlem + AYR no",
      (await uv("ur-a")) === "1:Siyah-40:30/15/0/15 2:Taba-41:4/0/0/4" && (await tahsisU("ur-a")) === "Depo A:10,Depo B:5"
      && (await say("stk2_fis", "tur = 'AYR'")) === 1 && /yeni modelde başlatıldı: işlem .+ · AYR fişi AYR-/.test(m5)
      && fark(once, await yazilanlar()) === "1/2/2/1/1/1", `${fark(once, await yazilanlar())} · ${await uv("ur-a")} · ${await tahsisU("ur-a")} · ${m5}`);
    const pn = s.locator('[data-stk2-baslamis="ur-a"]');
    const pnTxt = (await pn.count()) ? await pn.innerText() : "";
    const ayrilan = await pn.locator("[data-stk2-baslamis-ayrilan]").evaluateAll((l) => l.map((y) => y.textContent));
    const ek = await pn.locator("[data-stk2-baslamis-eksik]").evaluateAll((l) => l.map((y) => y.textContent));
    ok("E7 başlatılmış panel sunucu görünümünden: ayrılan '15 (Depo A: 10, Depo B: 5)' ve '0', eksik 15 / 4, başlatma işlemi + AYR no, bağlı fişler AYR; form yok",
      /Başlatma işlemi .+ · AYR fişi AYR-/.test(pnTxt) && ayrilan.join("|") === "15 (Depo A: 10, Depo B: 5)|0" && ek.join("|") === "15|4" && /Bağlı fişler: AYR-.+\(Ayırma\)/.test(pnTxt)
      && (await s.locator('[data-stk2-baslat-form="ur-a"]').count()) === 0 && (await s.locator('[data-stk2-uretim="ur-a"]').getAttribute("data-stk2-baslatilabilir")) === "baslatildi",
      `${kisa(pnTxt, 300)}`);

    // E8: ur-b — ayırmasız başlatma: fiş yazılmaz.
    await uretimAc(s, "ur-b");
    await adimEkle(s, PR.kesim); await ihtiyacEkle(s, 1, V.S40, "8");
    const fissiz = await s.locator("[data-stk2-ozet-fissiz]").count();
    const f0 = await say("stk2_fis");
    await baslatTikla(s);
    ok("E8 ayırmasız başlatma: özet 'AYR fişi yazılmaz'; fiş sayısı aynı; işlem kaydı fişsiz; ihtiyaç 8 / ayrılan 0 / eksik 8; ileti 'fiş yazılmadı'",
      fissiz === 1 && (await say("stk2_fis")) === f0 && (await say("stk2_uretim_islem", "uretim_id = 'ur-b' and fis_id is null")) === 1 && (await uv("ur-b")) === "1:Siyah-40:8/0/0/8"
      && /fiş yazılmadı/.test(await ileti(s)), `${await uv("ur-b")} · ${await ileti(s)}`);

    // E9: ur-c — form açıkken üretim başka yerden ilerledi (ekran bayat): sunucu M2204; hiçbir şey yazılmaz; girilenler korunur.
    await uretimAc(s, "ur-c");
    await adimEkle(s, PR.kesim); const s9 = await ihtiyacEkle(s, 1, V.S40, "5"); await ayir(s9, F.A, "5");
    await q("update uretim set asama = 'Kesimde' where id = 'ur-c'");
    const o9 = await yazilanlar();
    await baslatTikla(s);
    const m9 = await ileti(s);
    const kutu9 = (await s.locator('[data-stk2-baslatilamaz="ur-c"]').count()) ? await s.locator('[data-stk2-baslatilamaz="ur-c"]').innerText() : "";
    ok("E9 bayat ön bilgi: sunucu M2204 (adla: üretim no + 'aşama «Kesimde»'); hiçbir şey yazılmadı; belirsiz kaydı yok; liste yeniden okundu → form yerine nedeni yazan kutu",
      (await iletiTur(s)) === "ret" && /M2204/.test(m9) && /SNM-E2-C/.test(m9) && /Kesimde/.test(m9) && (await yazilanlar()) === o9 && !(await belirsizKayit(s))
      && /Kesimde/.test(kutu9) && (await s.locator('[data-stk2-baslat-form="ur-c"]').count()) === 0, `${m9} · ${kisa(kutu9, 120)}`);
    await q("update uretim set asama = 'Planlandı' where id = 'ur-c'");
    await uretimAc(s, "ur-c");   // kapat

    // E10: ur-d — seçilen depoda serbest yetmez: M2101 (diğer depolar iletide), hiçbir şey yazılmaz, girilen korunur.
    await uretimAc(s, "ur-d");
    await adimEkle(s, PR.kesim); const s10 = await ihtiyacEkle(s, 1, V.T41, "10"); await ayir(s10, F.A, "5");
    const o10 = await yazilanlar();
    await baslatTikla(s);
    const m10 = await ileti(s);
    ok("E10 serbest yetmez (Taba-41 A'da 3, istenen 5): M2101 adlı ileti; başka depodan kendiliğinden ayrılmadı; hiçbir şey yazılmadı; girilen 5 korunur",
      (await iletiTur(s)) === "ret" && /M2101/.test(m10) && /Depo A/.test(m10) && (await yazilanlar()) === o10
      && (await s.locator(`[data-stk2-ayir-depo="${F.A}"] [data-stk2="ayir-miktar"]`).last().inputValue()) === "5", m10);
    // E11: istemci ön denetimi — ayrılacak > ihtiyaç ve aynı adımda aynı varyant iki kez: düğme kapalı, gerekçe yazılı.
    await ayir(s10, F.A, "11"); await bekle(s, 200);
    const asim = (await s.locator('[data-stk2="baslat-onaya"]').isDisabled()) && /ihtiyacı aşmamalı/.test(await s.locator("[data-stk2-baslat-eksik-bilgi]").innerText());
    await ayir(s10, F.A, ""); await ihtiyacEkle(s, 1, V.T41, "1"); await bekle(s, 200);
    const cift = (await s.locator('[data-stk2="baslat-onaya"]').isDisabled()) && /tek satırda/.test(await s.locator("[data-stk2-baslat-eksik-bilgi]").innerText());
    ok("E11 ön denetim: ayrılacak > ihtiyaç ya da aynı adımda aynı varyant iki kez → 'Üretime başlat' kapalı, gereken yazılı (sunucu da reddeder)", asim && cift);
    await uretimAc(s, "ur-d");   // kapat
    const dom = await s.locator("[data-stk2-uretim-baslat]").innerText();
    ok("E12 ekranda mali alan ve oturum e-postası yok (fiyat / tutar / maliyet / ücret / ₺ / @)", !/fiyat|tutar|maliyet|ücret|₺|@/i.test(dom), dom.match(/fiyat|tutar|maliyet|ücret|₺|@[^\s]*/i));
    ok("E13 denetim görünümleri (A1 / A2 / A3) temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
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
    await uretimAc(s, "ur-e");
    await adimEkle(s, PR.kesim); const s1 = await ihtiyacEkle(s, 1, V.S40, "6"); await ayir(s1, F.A, "2");
    const a0 = await say("stk2_fis", "tur = 'AYR'");
    kip = "kayip"; giden.length = 0;
    await baslatTikla(s, 4500);
    const b1 = await belirsizKayit(s);
    ok("B1 yanıt kaybı (sunucu işledi, yanıt gelmedi): ekran 'sonuç belirsiz', kayıt tür uretim_baslat + istek + gövde saklı; sunucuda TEK başlatma + TEK AYR (yeniden denemeler aynı gövde); başlat düğmesi kapalı",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.tur === "uretim_baslat" && (await say("stk2_uretim", "uretim_id = 'ur-e'")) === 1 && (await say("stk2_fis", "tur = 'AYR'")) === a0 + 1
      && new Set(giden).size === 1 && (await s.locator('[data-stk2="baslat-onaya"], [data-stk2="baslat-onayla"]').first().isDisabled()), `${await ileti(s)} · deneme ${giden.length}`);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m2 = await ileti(s);
    ok("B2 yenileme sonrası kendiliğinden doğrulandı (stk2_istek_sonuc): 'İŞLENMİŞ' + AYR fişi no; belirsiz kaydı temiz; başlatma bir kez",
      /Üretime başlat sunucuda İŞLENMİŞ/.test(m2) && /AYR fişi AYR-/.test(m2) && !(await belirsizKayit(s)) && (await say("stk2_uretim_islem", "uretim_id = 'ur-e'")) === 1, m2);
    await sekme(s, "uretim"); await uretimAc(s, "ur-e");
    ok("B3 doğrulamadan sonra ekran üretimi başlatılmış gösterir (sunucu sayıları 6/2/0/4); form yok",
      (await s.locator('[data-stk2-baslamis="ur-e"]').count()) === 1 && (await s.locator('[data-stk2-baslat-form="ur-e"]').count()) === 0 && (await uv("ur-e")) === "1:Siyah-40:6/2/0/4", await uv("ur-e"));
    // B4: istek ulaşmadı → yeniden gönder (aynı kimlik + gövde) → tek başlatma.
    await uretimAc(s, "ur-e"); await uretimAc(s, "ur-f");
    await adimEkle(s, PR.kesim); await ihtiyacEkle(s, 1, V.S40, "3");
    kip = "kes"; giden.length = 0;
    await baslatTikla(s, 4500);
    const b4 = await belirsizKayit(s);
    ok("B4 istek ulaşmadı: 'sonuç belirsiz', sunucuda bu istekle kayıt yok", (await iletiTur(s)) === "belirsiz" && b4 && (await say("stk2_istek", `istek = '${b4.istek}'`)) === 0
      && (await say("stk2_uretim", "uretim_id = 'ur-f'")) === 0);
    kip = null; giden.length = 0;
    await tikla(s, '[data-stk2="dogrula"]', 1800);
    const m5a = await ileti(s);
    await tikla(s, '[data-stk2="yeniden-gonder"]', 3000);
    ok("B5 'Durumu doğrula' işlenmiş istek göremez ve yeniden göndermenin güvenli olduğunu söyler; 'Aynı işlemi yeniden gönder' aynı kimlik + gövdeyle TEK başlatma, belirsiz temizlendi",
      /görünmüyor/.test(m5a) && (await say("stk2_uretim", "uretim_id = 'ur-f'")) === 1 && giden.length >= 1 && giden.every((g) => g === b4.govde) && !(await belirsizKayit(s))
      && /Üretime başlat kesinleşti/.test(await ileti(s)), `${m5a} → ${await ileti(s)}`);
    const n = await yazilanlar(); const tekrar = await cagir(s, "stk2_uretim_baslat", b4.govde);
    ok("B6 aynı gövde yeniden gelirse saklı sonuç döner (200, aynı işlem); hiçbir sayı değişmez", tekrar.durum === 200 && (await yazilanlar()) === n
      && JSON.parse(tekrar.govde).uretim_id === "ur-f", kisa(tekrar.govde, 120));
    const bas = JSON.parse(b4.govde); bas.p.istek = `b7-${Date.now()}`;
    const yeni = await cagir(s, "stk2_uretim_baslat", bas);
    ok("B7 aynı üretim YENİ istek kimliğiyle ikinci kez: M2204 'zaten yeni malzeme modelinde başlatılmış'; hiçbir şey yazılmadı", yeni.durum >= 400 && /M2204/.test(yeni.govde) && /zaten/.test(yeni.govde)
      && (await yazilanlar()) === n, kisa(yeni.govde, 160));
    ok("B8 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ Y — YETKİ: Okur (yalnız görüntüleme), Baslatici (uretim_baslat; stok·ayırma yok) ════════
async function y() {
  console.log("\n── Y — yetki (Yönetici olmayan kullanıcılar)");
  let x = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" }); let s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "uretim"); await uretimAc(s, "ur-g");
    await adimEkle(s, PR.kesim); await ihtiyacEkle(s, 1, V.S40, "2");
    const not = await s.locator('[data-stk2-uretim-yetki="yok"]').count();
    const kapali = await s.locator('[data-stk2="baslat-onaya"]').isDisabled();
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_uretim_baslat", { p: { istek: `y1-${Date.now()}`, uretim_id: "ur-g", adimlar: [{ sira: 1, proses_id: PR.kesim }], ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 2 }] } });
    ok("Y1 Okur: yetki notu, 'Üretime başlat' kapalı; doğrudan çağrı sunucuda 42501, hiçbir şey yazılmadı", not === 1 && kapali && r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o, kisa(r.govde, 100));
    ok("Y1b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { kullanici: "Baslatici", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "uretim"); await uretimAc(s, "ur-g");
    await adimEkle(s, PR.kesim); const s1 = await ihtiyacEkle(s, 1, V.S40, "2");
    const ayKapali = await s1.locator('[data-stk2="ayir-miktar"]').first().isDisabled();
    const not = await s.locator('[data-stk2-ayirma-yetki="yok"]').count();
    const o = await yazilanlar();
    const r = await cagir(s, "stk2_uretim_baslat", { p: { istek: `y2-${Date.now()}`, uretim_id: "ur-h", adimlar: [{ sira: 1, proses_id: PR.kesim }],
      ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 2 }], ayirma: [{ ihtiyac_sira: 1, depo_id: F.A, girilen_miktar: 1 }] } });
    const ret = r.durum >= 400 && /42501/.test(r.govde) && (await yazilanlar()) === o;
    await baslatTikla(s);
    ok("Y2 Baslatici (uretim_baslat; stok·ayırma YOK): ayırma kutuları kapalı + not; ayırmalı doğrudan çağrı 42501 (hiçbir şey yazılmadı); ekrandan ayırmasız başlatma başarılı (fiş yok)",
      ayKapali && not === 1 && ret && /yeni modelde başlatıldı/.test(await ileti(s)) && (await uv("ur-g")) === "1:Siyah-40:2/0/0/2" && (await say("stk2_uretim_islem", "uretim_id = 'ur-g' and fis_id is null")) === 1,
      `${kisa(r.govde, 80)} · ${await ileti(s)}`);
    ok("Y3 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("E")) await e();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("Y")) await y();
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
