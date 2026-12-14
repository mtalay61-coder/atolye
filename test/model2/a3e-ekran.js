#!/usr/bin/env node
// A3-E1 EKRAN SINAMASI (12 Aralık) — İhtiyaçlar (ayırma) sekmesi: depo depo ayırma / çözme, devir, ayrılmış mal transferi, yolda bağı
// çözme / alışa bağlama, bağlı fişler + geri alma, M2113 → aynı formda bağ çözme. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// Kullanıcı (12 Aralık): "yalnız A3-E1 ekranlarını yerelde uygula ve sına; diğer üretim ekranlarına geçme. Canlı, main ve yayın kapsam dışında."
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1 (yalnız sınamada, sahip rolüyle). Üretimler sahip rolüyle başlatılır (A3-E2 ekranı yok).
// Kopya sonda silinir (A3E_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı koşusu açılmaz.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3e-ekran.js [E,M,Y,B,K]
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const { basCoz } = require("./recete-yardim");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3e_${process.pid}`;
const SECIM = (process.argv[2] || "E,M,Y,B,K").split(",");
let gec = 0, kal = 0; const kalanlar = [];
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 400) : ""}`); };
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const V = { S40: "vry-ekr-Siyah-40" };
const UE = "ekr-bot";
const PR = { kesim: "prs-e1-kesim" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const rpc = async (fn, yuk) => d1(`select ${fn}($1::jsonb)`, [JSON.stringify({ istek: `e1k-${process.pid}-${++istekNo}`, ...yuk })]);

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.B = await d1("select stk2_depo_ekle('Depo B')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);   // varsayılan depo A
  F.ndev = await d1("select stk2_neden_ekle('Öncelik değişti', '{DEV}')");
  // Sınama kullanıcıları (Yönetici DEĞİL) + proses tanımı. Ali = Yönetici (ortak-ekran).
  const kul = (id, ad, stok) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`, yetkiler: { stok } });
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb), '{prosesler}',
    coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [JSON.stringify([
    kul("u-ayir", "Ayirici", { goruntuleme: true, ayirma: true, silme: true }),
    kul("u-devir", "Devirci", { goruntuleme: true, devir: true }),
    kul("u-okur", "Okur", { goruntuleme: true }),
  ]), JSON.stringify([{ id: PR.kesim, ad: "E1 kesim", sira: 1 }])]);
  // Stok: A 100, B 50 (Siyah-40).
  for (const [d, m] of [[F.A, 100], [F.B, 50]]) await rpc("stk2_fis_yaz", { tur: "GIR", satirlar: [{ varyant_id: V.S40, depo_id: d, girilen_miktar: m }] });
  // İki üretim, her biri Siyah-40 × 40 ihtiyaç (ayırmasız başlatma — miktarı ekranda kullanıcı girecek).
  await q(`insert into uretim (id, siparis_no, urun_id, adet) values ('ur-e1', 'SNM-E1A', '${UE}', 20), ('ur-e2', 'SNM-E1B', '${UE}', 20)`);
  for (const u of ["ur-e1", "ur-e2"])
    // A3-R: başlatma doğrulanmış reçeteden (yardımcı reçeteyi yazar + doğrular; katsayı 40 / 20 = 2).
    await rpc("stk2_uretim_baslat", await basCoz(c, { uretim_id: u, adimlar: [{ sira: 1, proses_id: PR.kesim }], ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 40 }] }));
  F.I1 = await d1("select id from stk2_ihtiyac where sahip_id = 'ur-e1'");
  F.I2 = await d1("select id from stk2_ihtiyac where sahip_id = 'ur-e2'");
  // Alış siparişi: kimlikli kalem (ekrandan alışa bağlanacak) + eski kalem (sahip rolüyle eşlenip bağlanır, sonra bayatlatılır → M bölümü).
  await q(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-e1', 'Alış', 'AS-E1-1', 'ekr-musteri', 'Onaylandı')`);
  await q(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, birim, ek) values
    ('sk-kim', 'as-e1', '${UE}', 'Ekran Bot', 'Siyah', '40', 24, 0, 'Çift', $1::jsonb),
    ('sk-eski', 'as-e1', '${UE}', 'Ekran Bot', 'Siyah', '40', 10, 0, 'Çift', '{}'::jsonb)`, [JSON.stringify({ stk2: { varyant_id: V.S40, birim_id: F.cf } })]);
  await rpc("stk2_kalem_esle", { kalem_id: "sk-eski", varyant_id: V.S40, birim_id: F.cf, kalem_miktar: 10, dogrulama: true });
  await rpc("stk2_yolda_yaz", { satirlar: [{ alis_kalem_id: "sk-eski", ihtiyac_id: F.I2, yon: "bagla", girilen_miktar: 4 }] });
  F.yolEski = await d1("select no from stk2_fis where tur = 'YOL' order by olusturma desc limit 1");
}
const ihSay = async (i) => { const r = (await q("select trim_scale(ayrilan)::text a, trim_scale(yolda)::text y, trim_scale(eksik)::text e from stk2_ihtiyac_v where id = $1", [i]))[0]; return `ay ${r.a} yol ${r.y} ek ${r.e}`; };
const tahsis = async (i) => (await q("select d.ad, trim_scale(t.ayrilan)::text m from stk2_tahsis_v t join stk_depo d on d.id = t.depo_id where ihtiyac_id = $1 order by d.ad", [i])).map((x) => `${x.ad}:${x.m}`).join(",");
const depo = async (d) => { const r = (await q("select trim_scale(depoda)::text d, trim_scale(ayrilan)::text a from stk2_depo_durum_v where varyant_id = $1 and depo_id = $2", [V.S40, d]))[0]; return r ? `${r.d}/${r.a}` : "0/0"; };
const say = async (t, w = "true") => Number(await d1(`select count(*)::int from ${t} where ${w}`));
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
const sekme = async (s, k) => { await s.locator(`[data-stk2-sekme="${k}"]`).click(); await bekle(s, 1200); };
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 400) : ""; };
const iletiTur = async (s) => { const l = s.locator("[data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:belirsiz")) || "null"); } catch (e) { return "OKUNAMADI"; } });
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": "1.744.902" },
    body: typeof govde === "string" ? govde : JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde });
const ihtiyacSec = async (s, id) => {
  const p = s.locator(`[data-stk2-ihtiyaclar="1"] [data-stk2-ihtiyac-panel="${id}"]`);
  if (!(await p.count())) await s.locator(`[data-stk2-ihtiyaclar="1"] [data-stk2-ihtiyac-satir="${id}"]`).click();
  await s.waitForSelector(`[data-stk2-ihtiyac-panel="${id}"]`, { timeout: 8000 }); await bekle(s, 600);
};
const panelSayilar = (s, id) => s.locator(`[data-stk2-ihtiyac-panel="${id}"] [data-stk2-sayi]`).evaluateAll((l) => Object.fromEntries(l.map((x) => [x.getAttribute("data-stk2-sayi"), x.textContent.trim()])));
const depoSatir = (s, id, d) => s.locator(`[data-stk2-ihtiyac-panel="${id}"] [data-stk2-ayir-depo="${d}"]`);
const tikla = async (s, sec, ms = 2200) => { await s.locator(sec).first().click(); await bekle(s, ms); };
const govdeler = []; const izle = (s) => s.on("request", (r) => { if (/\/rpc\/stk2_(tahsis_yaz|tahsis_transfer|yolda_yaz|geri_al|kalem_esle)/.test(r.url())) govdeler.push({ url: r.url().split("/rpc/")[1], govde: r.postData() }); });

// ════════ E — AKIŞ (Yönetici): ayır (iki depo, elle) → çöz → ayrılmış transfer → devir → alışa bağla → bağ çöz → bağlı fişler + geri al ════════
async function e() {
  console.log("\n── E — A3-E1 akışı (Yönetici)");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s); await sekme(s, "ihtiyac");
    const satirlar = await s.locator("[data-stk2-ihtiyac-satir]").evaluateAll((l) => l.map((y) => y.getAttribute("data-stk2-ihtiyac-satir")).sort().join(","));
    await ihtiyacSec(s, F.I1);
    const sy = await panelSayilar(s, F.I1);
    const girdiler = await s.locator(`[data-stk2-ihtiyac-panel="${F.I1}"] [data-stk2="ayir-miktar"]`).evaluateAll((l) => l.map((y) => y.value));
    const vars = await depoSatir(s, F.I1, F.A).locator("[data-stk2-varsayilan]").count();
    ok("E1 sekme 'İhtiyaçlar (ayırma)': iki üretim ihtiyacı listede; ihtiyaç kimliğiyle açılan panel sayıları görünümden (ihtiyaç 40, ayrılan 0, yolda 0, ustada 0, eksik 40); "
      + "depo A 'varsayılan' işaretli ama HİÇBİR ayır kutusu dolu değil (K-A3-1)",
      satirlar === [F.I1, F.I2].sort().join(",") && sy.ihtiyac === "40" && sy.ayrilan === "0" && sy.yolda === "0" && sy.ustada === "0" && sy.eksik === "40"
      && vars === 1 && girdiler.length === 2 && girdiler.every((v) => v === ""), `${satirlar} · ${JSON.stringify(sy)} · ${JSON.stringify(girdiler)}`);
    // E2: iki depodan elle ayır (A 10, B 5). İstek gövdesi yalnız bu iki satırı taşır.
    await depoSatir(s, F.I1, F.A).locator('[data-stk2="ayir-miktar"]').fill("10");
    await depoSatir(s, F.I1, F.B).locator('[data-stk2="ayir-miktar"]').fill("5");
    govdeler.length = 0;
    await tikla(s, '[data-stk2="ayir-kaydet"]');
    const g = govdeler.find((y) => y.url === "stk2_tahsis_yaz"); const p = g ? JSON.parse(g.govde).p : {};
    ok("E2 Ayır: tek RPC, tür AYR, yalnız girilen iki satır (A 10, B 5); fiş yazıldı; tahsis A 10 / B 5, depo fiziksel değişmedi (100 / 50)",
      p.tur === "AYR" && p.satirlar.length === 2 && p.satirlar.every((r) => r.ihtiyac_id === F.I1) && JSON.stringify(p.satirlar.map((r) => [r.depo_id, r.girilen_miktar]).sort()) === JSON.stringify([[F.A, "10"], [F.B, "5"]].sort())
      && /Ayrıldı: fiş AYR-/.test(await ileti(s)) && (await tahsis(F.I1)) === "Depo A:10,Depo B:5" && (await depo(F.A)) === "100/10" && (await depo(F.B)) === "50/5",
      `${JSON.stringify(p.satirlar)} · ${await ileti(s)} · ${await tahsis(F.I1)}`);
    const sy2 = await panelSayilar(s, F.I1);
    ok("E2b panel sayıları sunucuyla aynı (ayrılan 15, eksik 25); girdiler temizlendi", sy2.ayrilan === "15" && sy2.eksik === "25" && (await ihSay(F.I1)) === "ay 15 yol 0 ek 25"
      && (await depoSatir(s, F.I1, F.A).locator('[data-stk2="ayir-miktar"]').inputValue()) === "", JSON.stringify(sy2));
    // E3: çöz B 5.
    await depoSatir(s, F.I1, F.B).locator('[data-stk2="coz-miktar"]').fill("5");
    await tikla(s, '[data-stk2="coz-kaydet"]');
    ok("E3 Ayırmayı çöz (B 5): COZ fişi; tahsis yalnız A 10", /Ayırma çözüldü: fiş COZ-/.test(await ileti(s)) && (await tahsis(F.I1)) === "Depo A:10" && (await depo(F.B)) === "50/0", `${await ileti(s)} · ${await tahsis(F.I1)}`);
    // E4: ayrılmış mal transferi A → B 4 (ayrı başlık, ayrı düğme).
    const baslik = await s.locator('[data-stk2-baslik="ayrilmis-transfer"]').innerText();
    await s.locator('[data-stk2="trf-kaynak"]').selectOption(F.A);
    await s.locator('[data-stk2="trf-hedef"]').selectOption(F.B);
    await s.locator('[data-stk2="trf-miktar"]').fill("4");
    await tikla(s, '[data-stk2="trf-kaydet"]');
    ok("E4 Ayrılmış mal transferi (ayrı başlık 'depo değiştirir, ayırma korunur'): TRF; A 96 (ayrılan 6), B 54 (ayrılan 4); ihtiyacın ayrılanı 10 aynı",
      /ayırma korunur/.test(baslik) && /Ayrılmış mal taşındı: fiş TRF-/.test(await ileti(s)) && (await depo(F.A)) === "96/6" && (await depo(F.B)) === "54/4"
      && (await tahsis(F.I1)) === "Depo A:6,Depo B:4", `${await ileti(s)} · ${await depo(F.A)} · ${await depo(F.B)}`);
    // E5: devir I1 → I2, depo A, 3, neden zorunlu (neden seçilmeden düğme kapalı).
    await s.locator('[data-stk2="dev-hedef"]').selectOption(F.I2);
    await s.locator('[data-stk2="dev-depo"]').selectOption(F.A);
    await s.locator('[data-stk2="dev-miktar"]').fill("3");
    const nedensizKapali = await s.locator('[data-stk2="dev-kaydet"]').isDisabled();
    await s.locator('[data-stk2="dev-neden"]').selectOption(F.ndev);
    await tikla(s, '[data-stk2="dev-kaydet"]');
    ok("E5 Devir: neden seçilmeden düğme kapalı; seçilince DEV; I1 tahsis A 3 / B 4, I2 tahsis A 3; fiziksel değişmedi",
      nedensizKapali && /Devredildi: fiş DEV-/.test(await ileti(s)) && (await tahsis(F.I1)) === "Depo A:3,Depo B:4" && (await tahsis(F.I2)) === "Depo A:3" && (await depo(F.A)) === "96/6",
      `${await ileti(s)} · ${await tahsis(F.I1)} · ${await tahsis(F.I2)}`);
    // E6: alışa bağla (kimlikli kalem sk-kim, 8).
    await ihtiyacSec(s, F.I1);
    await s.locator('[data-stk2="bag-kalem"]').selectOption("sk-kim");
    await s.locator('[data-stk2="bag-miktar"]').fill("8");
    await tikla(s, '[data-stk2="bag-kaydet"]');
    ok("E6 Alışa bağla (kalem kimlikle seçildi, 8): YOL; I1 yolda 8, eksik 40 − 7 − 8 = 25", /Alışa bağlandı: fiş YOL-/.test(await ileti(s)) && (await ihSay(F.I1)) === "ay 7 yol 8 ek 25", `${await ileti(s)} · ${await ihSay(F.I1)}`);
    // E7: yolda bağını çöz 3.
    await s.locator(`[data-stk2-ihtiyac-panel="${F.I1}"] [data-stk2-yolda="sk-kim"] [data-stk2="yol-coz-miktar"]`).fill("3");
    await tikla(s, '[data-stk2="yol-coz-kaydet"]');
    const yolSatir = await s.locator(`[data-stk2-ihtiyac-panel="${F.I1}"] [data-stk2-yolda="sk-kim"]`).innerText();
    ok("E7 Yolda bağını çöz (3): YOL çözme fişi; yolda 5; tabloda alış siparişi no ile görünür", /Yolda bağı çözüldü: fiş YOL-/.test(await ileti(s)) && (await ihSay(F.I1)) === "ay 7 yol 5 ek 28"
      && /AS-E1-1/.test(yolSatir) && /5/.test(yolSatir), `${await ileti(s)} · ${await ihSay(F.I1)} · ${kisa(yolSatir, 80)}`);
    // E8: bağlı fişler paneli = sunucu görünümü (no + geçerli).
    const ekran = await s.locator(`[data-stk2-ihtiyac-panel="${F.I1}"] [data-stk2-bagli-fis]`).evaluateAll((l) => l.map((y) => `${y.getAttribute("data-stk2-bagli-fis")}:${y.getAttribute("data-stk2-bagli-durum")}`).sort().join(","));
    const sunucu = (await q("select distinct fis_no, fis_iptal from stk2_ihtiyac_fis_v where ihtiyac_id = $1", [F.I1])).map((y) => `${y.fis_no}:${y.fis_iptal ? "geri" : "gecerli"}`).sort().join(",");
    const turler = (await q("select string_agg(distinct fis_tur, ',' order by fis_tur) t from stk2_ihtiyac_fis_v where ihtiyac_id = $1", [F.I1]))[0].t;
    ok("E8 Bağlı fişler paneli sunucu görünümüyle birebir (AYR, COZ, TRF, DEV, YOL ×2; hepsi geçerli)", ekran === sunucu && turler === "AYR,COZ,DEV,TRF,YOL", `${ekran} || ${sunucu} · ${turler}`);
    // E9: devri geri al (bağlı fişler panelinden) → I1 A 6, I2 boş.
    const devNo = await d1("select no from stk2_fis where tur = 'DEV' and not iptal");
    await s.locator(`[data-stk2-ihtiyac-panel="${F.I1}"] [data-stk2-bagli-fis="${devNo}"] [data-stk2="bagli-geri"]`).click(); await bekle(s, 2200);
    ok("E9 Bağlı fişler panelinden devri geri al: fiş geri alındı; I1 tahsis A 6 / B 4, I2 tahsis yok; panelde 'Geri alındı'",
      new RegExp(`Fiş ${devNo} geri alındı`).test(await ileti(s)) && (await tahsis(F.I1)) === "Depo A:6,Depo B:4" && (await tahsis(F.I2)) === ""
      && (await s.locator(`[data-stk2-bagli-fis="${devNo}"]`).first().getAttribute("data-stk2-bagli-durum")) === "geri", `${await ileti(s)} · ${await tahsis(F.I1)} / ${await tahsis(F.I2)}`);
    // E10: kesin ret → girdi korunur, sayılar yeniden okunur (A serbesti 90 → 1000 ayırma reddi).
    await depoSatir(s, F.I1, F.A).locator('[data-stk2="ayir-miktar"]').fill("1000");
    const f0 = await say("stk2_fis");
    await tikla(s, '[data-stk2="ayir-kaydet"]');
    ok("E10 sunucu reddi (serbest yetmez) ekranda kodlu ve kalıcı; girilen 1000 korunur, fiş yazılmadı, belirsiz kaydı yok",
      (await iletiTur(s)) === "ret" && /\[M2\d{3}\]|M2\d{3}/.test(await ileti(s)) && (await depoSatir(s, F.I1, F.A).locator('[data-stk2="ayir-miktar"]').inputValue()) === "1000"
      && (await say("stk2_fis")) === f0 && !(await belirsizKayit(s)), await ileti(s));
    await depoSatir(s, F.I1, F.A).locator('[data-stk2="ayir-miktar"]').fill("");
    const dom = await s.locator("[data-stk2-ihtiyaclar]").innerText();
    ok("E11 ekranda mali alan ve oturum e-postası yok (fiyat / tutar / maliyet / ₺ / @)", !/fiyat|tutar|maliyet|₺|@/i.test(dom), dom.match(/fiyat|tutar|maliyet|₺|@[^\s]*/i));
    ok("E12 denetim görünümleri (A1 / A2 / A3) temiz", (await denetim()).length === 0, (await denetim()).join(","));
    ok("E13 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ M — K-A3-5: eşleme değişikliği M2113 → bağ çözme aynı formun altında → kaldığı yere dönüş ════════
async function m() {
  console.log("\n── M — M2113: eşleme reddi → aynı formda yolda bağı (bayat kalem)");
  await q("update siparis_kalemleri set miktar = 12 where id = 'sk-eski'");   // eşlemeden sonra değişti → bayat
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s);
  try {
    await modulAc(s); await sekme(s, "kabul");
    await s.locator('[data-stk2-kabul-tur="siparisli"]').click(); await bekle(s, 300);
    await s.locator('[data-stk2="kabul-siparis"]').selectOption({ label: "AS-E1-1 · Onaylandı" }); await bekle(s, 1800);
    const dur = await s.locator('[data-stk2-kalem="sk-eski"]').getAttribute("data-stk2-kalem-durum");
    await s.locator('[data-stk2-kalem="sk-eski"] [data-stk2="kalem-esle"]').click(); await bekle(s, 600);
    await s.locator('[data-stk2="esle-varyant"]').selectOption(V.S40);
    await s.locator('[data-stk2="esle-birim"]').selectOption(F.cf); await bekle(s, 200);
    await s.locator('[data-stk2="esle-onay"]').check();
    await tikla(s, '[data-stk2="esle-kaydet"]', 2500);
    const m1 = await ileti(s);
    const gomulu = s.locator('[data-stk2-ihtiyaclar="gomulu"]');
    const gSatir = await gomulu.locator("[data-stk2-ihtiyac-satir]").evaluateAll((l) => l.map((y) => y.getAttribute("data-stk2-ihtiyac-satir")).join(","));
    ok("M1 bayat kalemde eşleme kaydı M2113 ile reddedildi (bağ fişi adıyla); bağ çözme bileşeni AYNI formun altında açıldı, yalnız bu kaleme bağlı ihtiyaç (I2) listede; eşleme formu seçimleriyle duruyor",
      dur === "bayat" && /M2113/.test(m1) && m1.includes(F.yolEski) && (await gomulu.count()) === 1 && gSatir === F.I2
      && (await s.locator('[data-stk2="esle-varyant"]').inputValue()) === V.S40 && (await s.locator('[data-stk2="esle-onay"]').isChecked()), `${dur} · ${m1} · ${gSatir}`);
    await gomulu.locator(`[data-stk2-ihtiyac-satir="${F.I2}"]`).click(); await bekle(s, 1200);
    // Bayat kalem (kullanıcı, 12 Aralık): olağan "Çözülecek" kutusu YOK (M2114'e gidecek yol kapalı); yerine bağın TAMAMINI çözen ayrı
    // işlem, gerekçe zorunlu. Bütün YOL fişini geri almak gerekmez.
    const satir = gomulu.locator('[data-stk2-yolda="sk-eski"]');
    const kutu = await satir.locator('[data-stk2="yol-coz-miktar"]').count();
    const dugme = satir.locator('[data-stk2="yol-bayat-coz"]');
    const kapaliIlk = await dugme.isDisabled();
    ok("M2 bayat kalem satırında olağan 'Çözülecek' kutusu yok, bayatlık açıkça yazılı; 'Bu bağın tamamını çöz (4)' gerekçe girilmeden kapalı",
      kutu === 0 && /bayat/.test(await satir.innerText()) && kapaliIlk && /tamamını çöz \(4\)/.test(await dugme.innerText()), `kutu ${kutu} · kapalı ${kapaliIlk} · ${kisa(await satir.innerText())}`);
    await satir.locator('[data-stk2="yol-bayat-gerekce"]').fill("tedarikçi miktarı değiştirdi");
    govdeler.length = 0;
    const yczIstek = []; s.on("request", (r) => { if (/\/rpc\/stk2_yolda_bayat_coz/.test(r.url())) yczIstek.push(r.postData()); });
    await dugme.click(); await bekle(s, 2500);
    const m2 = await ileti(s);
    const p = yczIstek.length ? JSON.parse(yczIstek[0]).p : {};
    const yolGecerli = await d1("select not iptal from stk2_fis where no = $1", [F.yolEski]);
    ok("M3 tek RPC (stk2_yolda_bayat_coz): kalem + ihtiyaç kimliği, beklenen = ekrandaki 4, gerekçe; YCZ belgesi yazıldı; I2 yolda 0; YOL fişi GERİ ALINMADI (geçerli)",
      yczIstek.length === 1 && p.alis_kalem_id === "sk-eski" && p.ihtiyac_id === F.I2 && p.beklenen_miktar === "4" && /tedarikçi/.test(p.gerekce)
      && /belge YCZ-/.test(m2) && (await ihSay(F.I2)) === "ay 0 yol 0 ek 40" && yolGecerli === true, `${JSON.stringify(p)} · ${m2} · ${await ihSay(F.I2)} · YOL geçerli ${yolGecerli}`);
    await tikla(s, '[data-stk2="esle-kaydet"]', 2500);
    const es = await q("select trim_scale(ana_miktar)::text a, kaynak from stk2_kalem_esleme where kalem_id = 'sk-eski' and gecerli");
    ok("M4 aynı formda 'Eşlemeyi kaydet' yeniden: eşleme yenilendi (ana 12, doğrulama); kalem artık 'eşlenmiş' — çıkmaz YOL fişini geri almadan kapandı",
      /Kalem eşlendi/.test(await ileti(s)) && es.length === 1 && es[0].a === "12" && (await s.locator('[data-stk2-kalem="sk-eski"]').getAttribute("data-stk2-kalem-durum")) === "eslenmis",
      `${await ileti(s)} · ${JSON.stringify(es)}`);
    // Yeniden eşlemeden sonra YCZ geri alınırsa bağ ESKİ eşlemeye açılırdı: sunucu M2274 ile durdurur; ekran kodlu reddi aynen gösterir.
    await sekme(s, "ihtiyac"); await ihtiyacSec(s, F.I2);
    const ycz = await d1("select no from stk2_fis where tur = 'YCZ' order by olusturma desc limit 1");
    const fisSatir = s.locator(`[data-stk2-ihtiyaclar="1"] [data-stk2-bagli-fis="${ycz}"]`);
    const tur = await fisSatir.innerText();
    await fisSatir.locator('[data-stk2="bagli-geri"]').click(); await bekle(s, 2200);
    const m5 = await ileti(s);
    ok("M4b bağlı fişlerde 'Bayat kalem bağ çözme' belgesi görünür; yeniden eşlemeden sonra geri alma M2274 ile reddedildi (bağ eski eşlemeye açılmadı)",
      /Bayat kalem bağ çözme/.test(tur) && /M2274/.test(m5) && (await ihSay(F.I2)) === "ay 0 yol 0 ek 40", `${kisa(tur)} · ${m5}`);
    ok("M5 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ Y — YETKİ: Okur (yalnız görüntüleme), Devirci (yalnız devir), Ayirici (ayırma + silme; devir yok) ════════
async function y() {
  console.log("\n── Y — yetki (Yönetici olmayan kullanıcılar)");
  let x = await ekranAc(DB, { kullanici: "Okur", adres: O.TEST_KOK + "test.html" }); let s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "ihtiyac"); await ihtiyacSec(s, F.I1);
    const pn = s.locator(`[data-stk2-ihtiyac-panel="${F.I1}"]`);
    const ui = (await pn.locator('[data-stk2-yetki-yok="ayirma"]').count()) === 1 && (await pn.locator('[data-stk2-yetki-yok="devir"]').count()) === 1
      && (await pn.locator('[data-stk2-yetki-yok="mal_kabul"]').count()) === 1 && (await pn.locator('[data-stk2="ayir-kaydet"], [data-stk2="dev-kaydet"], [data-stk2="trf-kaydet"], [data-stk2="yol-coz-kaydet"], [data-stk2="bagli-geri"]').count()) === 0
      && (await pn.locator('[data-stk2="ayir-miktar"]').first().isDisabled());
    const once = `${await say("stk2_fis")}/${await say("stk2_istek")}/${await tahsis(F.I1)}`;
    const ist = (k) => `y-${k}-${Date.now()}`;
    const cagrilar = [
      ["stk2_tahsis_yaz", { p: { istek: ist(1), tur: "AYR", satirlar: [{ ihtiyac_id: F.I1, depo_id: F.A, girilen_miktar: 1 }] } }],
      ["stk2_tahsis_yaz", { p: { istek: ist(2), tur: "DEV", neden_id: F.ndev, satirlar: [{ ihtiyac_id: F.I1, hedef_ihtiyac_id: F.I2, depo_id: F.A, girilen_miktar: 1 }] } }],
      ["stk2_tahsis_transfer", { p: { istek: ist(3), kaynak_depo_id: F.A, hedef_depo_id: F.B, satirlar: [{ ihtiyac_id: F.I1, girilen_miktar: 1 }] } }],
      ["stk2_yolda_yaz", { p: { istek: ist(4), satirlar: [{ alis_kalem_id: "sk-kim", ihtiyac_id: F.I1, yon: "coz", girilen_miktar: 1 }] } }],
    ];
    const sonuc = []; for (const [ad, g] of cagrilar) sonuc.push(await cagir(s, ad, g));
    ok("Y1 Okur: panel salt okunur (üç bölümde yetki notu, yazma ve geri al düğmesi yok, kutular kapalı); doğrudan AYR / DEV / ayrılmış TRF / YOL çağrısı sunucuda 42501, hiçbir şey değişmedi",
      ui && sonuc.every((r) => r.durum >= 400 && /42501/.test(r.govde)) && once === `${await say("stk2_fis")}/${await say("stk2_istek")}/${await tahsis(F.I1)}`,
      sonuc.map((r) => `${r.durum}:${kisa(r.govde, 50)}`).join(" | "));
    ok("Y1b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { kullanici: "Devirci", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "ihtiyac"); await ihtiyacSec(s, F.I1);
    const pn = s.locator(`[data-stk2-ihtiyac-panel="${F.I1}"]`);
    const yalniz = (await pn.locator('[data-stk2-yetki-yok="ayirma"]').count()) === 1 && (await pn.locator('[data-stk2="dev-kaydet"]').count()) === 1;
    await s.locator('[data-stk2="dev-hedef"]').selectOption(F.I2);
    await s.locator('[data-stk2="dev-depo"]').selectOption(F.B);
    await s.locator('[data-stk2="dev-miktar"]').fill("2");
    await s.locator('[data-stk2="dev-neden"]').selectOption(F.ndev);
    await tikla(s, '[data-stk2="dev-kaydet"]');
    const r = await cagir(s, "stk2_tahsis_yaz", { p: { istek: `y5-${Date.now()}`, tur: "AYR", satirlar: [{ ihtiyac_id: F.I1, depo_id: F.A, girilen_miktar: 1 }] } });
    ok("Y2 Devirci (yalnız stok·devir, Yönetici değil): ayırma bölümü yetki notu; devir ekrandan yapıldı (B 2 → I2); doğrudan AYR çağrısı 42501",
      yalniz && /Devredildi/.test(await ileti(s)) && (await tahsis(F.I2)) === "Depo B:2" && r.durum >= 400 && /42501/.test(r.govde), `${await ileti(s)} · ${await tahsis(F.I2)} · ${kisa(r.govde, 60)}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
  x = await ekranAc(DB, { kullanici: "Ayirici", adres: O.TEST_KOK + "test.html" }); s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "ihtiyac"); await ihtiyacSec(s, F.I2);
    const pn = s.locator(`[data-stk2-ihtiyac-panel="${F.I2}"]`);
    const notlar = (await pn.locator('[data-stk2-yetki-yok="devir"]').count()) === 1 && (await pn.locator('[data-stk2-yetki-yok="mal_kabul"]').count()) === 1;
    await depoSatir(s, F.I2, F.A).locator('[data-stk2="ayir-miktar"]').fill("2");
    await tikla(s, '[data-stk2="ayir-kaydet"]');
    // Devirci'nin DEV fişini geri alma: Ayirici'de stok·silme var ama devir yok → düğme görünmez; doğrudan çağrı 42501.
    const devNo = await d1("select no from stk2_fis where tur = 'DEV' and not iptal");
    const devId = await d1("select id from stk2_fis where no = $1", [devNo]);
    const dugme = await pn.locator(`[data-stk2-bagli-fis="${devNo}"] [data-stk2="bagli-geri"]`).count();
    const r = await cagir(s, "stk2_geri_al", { p: { istek: `y6-${Date.now()}`, fis_id: devId } });
    ok("Y3 Ayirici (ayırma + silme; devir yok): ayırma ekrandan yapıldı (I2 A 2); devir / yolda bölümü yetki notu; DEV fişinin 'Geri al' düğmesi yok, doğrudan geri alma 42501",
      notlar && /Ayrıldı/.test(await ileti(s)) && (await tahsis(F.I2)) === "Depo A:2,Depo B:2" && dugme === 0 && r.durum >= 400 && /42501/.test(r.govde),
      `${await ileti(s)} · ${await tahsis(F.I2)} · düğme ${dugme} · ${kisa(r.govde, 60)}`);
    ok("Y4 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ B — BELİRSİZ SONUÇ: yanıt kaybı / ulaşmayan istek → tek fiş ════════
async function b() {
  console.log("\n── B — bağlantı kaybında çift ayırma oluşmuyor (Yönetici)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_(tahsis_yaz|tahsis_transfer|yolda_yaz)/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { mudahale, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "ihtiyac"); await ihtiyacSec(s, F.I1);
    const a0 = await say("stk2_fis", "tur = 'AYR'"), t0 = await tahsis(F.I1);
    await depoSatir(s, F.I1, F.A).locator('[data-stk2="ayir-miktar"]').fill("2");
    kip = "kayip"; giden.length = 0;
    await tikla(s, '[data-stk2="ayir-kaydet"]', 4000);
    const b1 = await belirsizKayit(s);
    ok("B1 yanıt kaybı: ekran 'sonuç belirsiz' (tür tahsis), istek + gövde saklı; sunucuda TEK AYR (yeniden denemeler aynı gövde); ayır düğmesi kapalı",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.tur === "tahsis" && (await say("stk2_fis", "tur = 'AYR'")) === a0 + 1 && new Set(giden).size === 1
      && (await s.locator('[data-stk2="ayir-kaydet"]').isDisabled()), `${await ileti(s)} · deneme ${giden.length}`);
    kip = null;
    await yenile(s); await modulAc(s); await bekle(s, 1500);
    const m2 = await ileti(s);
    ok("B2 yenileme sonrası kendiliğinden doğrulandı: 'İŞLENMİŞ' + fiş no; belirsiz kaydı temiz; ayırma bir kez (A +2)",
      /İŞLENMİŞ/.test(m2) && /fiş AYR-/.test(m2) && !(await belirsizKayit(s)) && (await say("stk2_fis", "tur = 'AYR'")) === a0 + 1, `${m2} · ${t0} → ${await tahsis(F.I1)}`);
    await sekme(s, "ihtiyac"); await ihtiyacSec(s, F.I1);
    await depoSatir(s, F.I1, F.A).locator('[data-stk2="ayir-miktar"]').fill("1");
    kip = "kes"; giden.length = 0;
    await tikla(s, '[data-stk2="ayir-kaydet"]', 4000);
    const b3 = await belirsizKayit(s);
    ok("B3 istek ulaşmadı: 'sonuç belirsiz', sunucuda fiş yok", (await iletiTur(s)) === "belirsiz" && b3 && (await say("stk2_fis", `istek = '${b3.istek}'`)) === 0);
    kip = null; giden.length = 0;
    await tikla(s, '[data-stk2="yeniden-gonder"]', 2500);
    ok("B4 'Aynı işlemi yeniden gönder' aynı kimlik + gövdeyle: TEK AYR, belirsiz temizlendi; ileti fiş no'lu",
      (await say("stk2_fis", `istek = '${b3.istek}'`)) === 1 && giden.length >= 1 && giden.every((g) => g === b3.govde) && !(await belirsizKayit(s)) && /fiş AYR-/.test(await ileti(s)), await ileti(s));
    const n = await say("stk2_fis"); const tekrar = await cagir(s, "stk2_tahsis_yaz", b3.govde);
    ok("B5 aynı gövde yeniden gelirse saklı sonuç döner, fiş sayısı değişmez", tekrar.durum === 200 && (await say("stk2_fis")) === n, kisa(tekrar.govde, 80));
    ok("B6 denetim temiz; sayfa hatası yok", (await denetim()).length === 0 && x.hatalar.length === 0, `${(await denetim()).join(",")} ${x.hatalar.join(" | ")}`);
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ K — İKİ CİHAZ: aynı ihtiyaç / depo serbesti üzerinde iki ekran; ikincisi adlı ret + yeniden okuma, girdi korunur ════════
async function k() {
  console.log("\n── K — iki cihaz aynı serbest stoğu ayırmaya çalışır");
  // Yarış gerçekten serbest stok üzerinde olsun: iki ihtiyacın kalan eksiği B'nin serbestinden küçükse ikinci istek ihtiyaç
  // aşımıyla (M2102) reddedilir ve yarış ölçülmez. B'nin serbestini normal TRF ile (yalnız serbest taşır) A'ya aktarıp
  // m = min(eksik I1, eksik I2) düzeyine indir; iki ekran m ister, toplam 2m > serbest m.
  const eksik = async (i) => Number(await d1("select eksik from stk2_ihtiyac_v where id = $1", [i]));
  const mK = Math.min(await eksik(F.I1), await eksik(F.I2));
  const serbestB = Number(await d1("select serbest from stk2_depo_durum_v where varyant_id = $1 and depo_id = $2", [V.S40, F.B]));
  if (serbestB > mK) await rpc("stk2_fis_yaz", { tur: "TRF", kaynak_depo_id: F.B, hedef_depo_id: F.A, satirlar: [{ varyant_id: V.S40, girilen_miktar: serbestB - mK }] });
  const x1 = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" });
  try {
    const x2 = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" });
    try {
      const [s1, s2] = [x1.sayfa, x2.sayfa];
      for (const s of [s1, s2]) { await modulAc(s); await sekme(s, "ihtiyac"); }
      await ihtiyacSec(s1, F.I1); await ihtiyacSec(s2, F.I2);
      const serbest = await d1("select trim_scale(serbest)::text from stk2_depo_durum_v where varyant_id = $1 and depo_id = $2", [V.S40, F.B]);
      await depoSatir(s1, F.I1, F.B).locator('[data-stk2="ayir-miktar"]').fill(serbest);
      await depoSatir(s2, F.I2, F.B).locator('[data-stk2="ayir-miktar"]').fill(serbest);
      await tikla(s1, '[data-stk2="ayir-kaydet"]');
      const ekran2Once = await depoSatir(s2, F.I2, F.B).innerText();
      await tikla(s2, '[data-stk2="ayir-kaydet"]');
      const m2 = await ileti(s2);
      const ekran2Sonra = await depoSatir(s2, F.I2, F.B).innerText();
      ok(`K1 iki ekran aynı anda B'nin bütün serbestini (${serbest}) ayırmak ister: birincisi kabul; ikincisi (bayat ekran) kodlu ret, girdisi korunur, depo satırı yeniden okunur (serbest 0); depo B fazla ayrılmadı`,
        /Ayrıldı/.test(await ileti(s1)) && (await iletiTur(s2)) === "ret" && /M2\d{3}/.test(m2) && (await depoSatir(s2, F.I2, F.B).locator('[data-stk2="ayir-miktar"]').inputValue()) === serbest
        && ekran2Once !== ekran2Sonra && Number(await d1("select serbest from stk2_depo_durum_v where varyant_id = $1 and depo_id = $2", [V.S40, F.B])) === 0,
        `${m2} · ${kisa(ekran2Once, 60)} → ${kisa(ekran2Sonra, 60)}`);
      ok("K2 denetim temiz; iki sayfada hata yok", (await denetim()).length === 0 && x1.hatalar.length === 0 && x2.hatalar.length === 0, `${(await denetim()).join(",")} ${[...x1.hatalar, ...x2.hatalar].join(" | ")}`);
    } finally { await x2.tarayici.close(); await x2.k.kapat(); }
  } finally { await x1.tarayici.close(); await x1.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("E")) await e();
    if (SECIM.includes("M")) await m();
    if (SECIM.includes("Y")) await y();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("K")) await k();
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
