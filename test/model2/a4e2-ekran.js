#!/usr/bin/env node
// A4-1E / E2–E4 EKRAN SINAMASI (14 Aralık) — «Ücret tanımları», «Ücreti açık teslimler», «İşçilik kayıtları». GERÇEK yerel PostgreSQL
// (gercek-pg-kopru) + Chromium. Kullanıcı: "Sınırlı ad okuma yollarıyla E2–E4'ü uygula. Yetki, geçmişin korunması, çevrimdışı/belirsiz
// işlem, yanıt kaybı ve eşzamanlılık sınamalarını yapıp 230 kapsamıyla karşılaştırmalı raporla."
// Taban: A3 fikstürü (a3-sinama.js hazirla; A3_M4=1 → M4 kurulu, D1 açık). İşçilik kayıtları GERÇEK teslimden doğar (yönetim bağlantısıyla
// İşi Ver + Teslim Al): 6 tanımsız (ücret tanımı yokken), 2 çakışmalı (aynı basamakta iki geçerli tanım — tekil dizin bilerek kaldırılıp
// sonra geri kurulur; a4-sinama S grubu ile aynı bozuk veri kalıbı). Kişi adı yok: ustalar fikstürün "Sınama usta" kayıtları.
// Sırayla koşar; aynı anda tek tarayıcı koşusu (İ bölümü tek koşu içinde iki sayfa açar).
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a4e2-ekran.js [Y,E,T,B,I,C]
process.env.A3_M4 = "1";
const path = require("path");
const { ekranAc, yenile, O } = require("../ekran/ortak-ekran.js");
const A3 = require("./a3-sinama");
const { F_, BAS, VER, TES, GERI, HURDA, TLF, malzemeVer, adimlar, PER, UE } = A3;
const SECIM = (process.argv[2] || "Y,E,T,B,I,C,S,Z").split(",");
const SURUM = "1.744.917";
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 400) : ""}`); };

let c, DB; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const yon = async (fn, yuk) => d1(`select ${fn}($1::jsonb)`, [JSON.stringify({ istek: `e2k-${process.pid}-${++istekNo}`, ...yuk })]);
const G = { goruntuleme: true };
const HEPSI = { stok: G, uretim: G, cari: G, tanimlar: G, ucret: { gor: true, tanimla: true, ucretsiz_dogrula: true, tamamla: true } };
const KUL = [
  ["u-e2-tamyal", "Tamyal", { stok: G, uretim: G, ucret: { tamamla: true } }],          // tamamlama + Üretim, CARİ YOK → işçilik hiçbir şey
  ["u-e2-gorsuz", "Gorsuz", { stok: G, ucret: { gor: true } }],                          // yalnız ücret görme: tanım listesi (adsız), işçilik yok
  ["u-e2-tamci", "Tamci", { stok: G, uretim: G, cari: G, ucret: { tamamla: true } }],    // tamamlayıcı: tanımsız teslim; ücret görmez
  ["u-e2-ucsiz", "Ucsiz", { stok: G, uretim: G, cari: G, ucret: { ucretsiz_dogrula: true } }],
  ["u-e2-tangor", "Tangor", { stok: G, tanimlar: G, ucret: { tanimla: true, gor: true } }], // ücretli tanımlayıcı; ücretsiz tanıma dokunamaz
  ["u-e2-tamgor", "Tamgor", { stok: G, uretim: G, cari: G, ucret: { gor: true, tamamla: true } }],   // S: ücretsiz adayı seçemez
  ["u-e2-tam1", "Tamyetki", HEPSI],
  ["u-e2-dg", "Dogyon", { stok: G, uretim: G, cari: G, tanimlar: G, ucret: { gor: true, tanimla: true, tamamla: true } }],   // Z — yetkisi sınama içinde kaldırılıp geri verilir
  ["u-e2-tam2", "Tamyetkik", HEPSI], ["u-e2-cev", "Cevrim", HEPSI],
];

async function kur() {
  await A3.hazirla();
  const k = await A3.kopya("e2"); DB = k.db; c = k.c;
  await q("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify(KUL.map(([id, ad, yetkiler]) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`, yetkiler })))]);
  const b = await F_.bas(c, BAS("ur-1")); if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
  const [A1] = await adimlar(c, "ur-1");
  const v = await F_.ver(c, VER(A1, PER.u1, 12)); if (!v.ok) throw new Error("İşi Ver: " + v.ileti);
  F.at = await d1("select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]);
  await malzemeVer(c, F.at, 12);
  const tes = async () => { const r = await F_.tes(c, TES(F.at, 1)); if (!r.ok) throw new Error("Teslim: " + r.ileti); return d1("select id from stk2_iscilik_kayit where islem_id = $1", [r.s.islem_id]); };
  // 6 tanımsız teslim (hiç ücret tanımı yokken).
  F.kT = []; for (let i = 0; i < 6; i++) F.kT.push(await tes());
  // Çakışma: genel kesim ücretli 10 + (dizin kaldırılarak) aynı basamakta ücretsiz → 2 çakışmalı teslim; sonra ücretsiz aday kaldırılır, dizin geri.
  F.g1 = (await yon("stk2_ucret_tanimla", { kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-kesim", durum: "ucretli", birim_ucret: 10 })).id;
  await q("drop index stk2_ucret_tanim_tek");
  await q("begin"); await q("select set_config('stk2.a4', '1', true)");
  F.z = (await q("insert into stk2_ucret_tanim (istek, kapsam, adim_turu, proses_id, durum, gerekce) values ('e2-cift', 'genel', 'proses', 'prs-a3-kesim', 'ucretsiz', 'bozuk veri sınaması') returning id"))[0].id;
  await q("commit");
  F.kC = [await tes(), await tes()];
  await yon("stk2_ucret_tanim_kaldir", { tanim_id: F.z, gerekce: "bozuk veri giderildi" });
  await q(`create unique index stk2_ucret_tanim_tek on public.stk2_ucret_tanim (kapsam, coalesce(urun_id, ''), adim_turu, proses_id, coalesce(cari_id, '')) where gecersiz_zamani is null`);
  F.tes = tes;
  // E2 için: genel dikim ÜCRETSİZ (Tangor dokunamaz) ve kişiye özel (usta 2) kesim ücretli 13.
  F.tUz = (await yon("stk2_ucret_tanimla", { kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-dikim", durum: "ucretsiz", gerekce: "dikim ücretsiz" })).id;
  F.tKis = (await yon("stk2_ucret_tanimla", { kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-kesim", cari_id: PER.u2, durum: "ucretli", birim_ucret: 13 })).id;
  const durumlar = (await q("select durum, count(*)::int n from stk2_iscilik_kayit group by 1 order by 1")).map((r) => `${r.durum}:${r.n}`).join(",");
  F.car0 = Number(await d1("select count(*)::int from car_hareket"));
  if (durumlar !== "cakismali:2,tanimsiz:6") throw new Error("fikstür beklenen kayıtları üretmedi: " + durumlar);
}
const kay = async (id) => (await q(`select durum, kaynak, trim_scale(birim_ucret)::text b, trim_scale(tutar)::text t, cakisma_degerler cd, tanim_id from stk2_iscilik_kayit where id = $1`, [id]))[0];
const izSay = async (id) => Number(await d1("select count(*)::int from stk2_iscilik_iz where kayit_id = $1", [id]));
const kayitIz = async () => d1("select md5(string_agg(concat_ws('|', id, durum, kaynak, tanim_id, birim_ucret, tutar, cakisma_degerler::text, cakisma_tanimlar::text), ',' order by id)) from stk2_iscilik_kayit");
const istekVar = async (istek) => Number(await d1("select count(*)::int from stk2_ucret_istek where istek = $1", [istek]));

// ── ekran yardımcıları ──
const bekle = (s, ms) => s.waitForTimeout(ms);
const ac = (ad, ek = {}) => ekranAc(DB, { kullanici: ad, adres: O.TEST_KOK + "test.html", ...ek });
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1500);
}
const sekmeVar = async (s, k) => (await s.locator(`[data-stk2-sekme="${k}"]`).count()) > 0;
const okunuyor = async (s) => (await s.locator("text=okunuyor…").count()) > 0;
async function yuklenmeBekle(s) { await bekle(s, 300); for (let i = 0; i < 80 && (await okunuyor(s)); i++) await bekle(s, 250); await bekle(s, 300); }
async function sekme(s, k) {
  await s.waitForSelector(`[data-stk2-sekme="${k}"]`, { timeout: 15000 }); await s.locator(`[data-stk2-sekme="${k}"]`).click();
  await s.waitForSelector(`[data-stk2-uy="${{ utanimu: "tanimlar", uacik: "acik", iscilik: "iscilik" }[k]}"]`, { timeout: 15000 });
  await yuklenmeBekle(s);
}
const ileti = async (s) => { const l = s.locator("[data-stk2-uy-ileti] [data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 700) : ""; };
const iletiTur = async (s) => { const l = s.locator("[data-stk2-uy-ileti] [data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:ucret-yonetim-belirsiz")) || "null"); } catch (e) { return "OKUNAMADI"; } });
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde, SURUM }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": SURUM },
    body: JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde, SURUM });
const kodOf = (r) => (r.durum === 200 ? "200" : ((r.govde.match(/"code"\s*:\s*"([^"]+)"/) || [])[1] || String(r.durum)));
const pIst = () => `e2d-${process.pid}-${++istekNo}`;
async function sonucBekle(s, onceki, enCok = 20000) {
  const t = Date.now();
  while (Date.now() - t < enCok) { await bekle(s, 250); const m = await ileti(s); if (m && m !== onceki && !(await okunuyor(s))) break; }
  await bekle(s, 400);
}
const tikla = async (s, sec) => { const o = await ileti(s); await s.locator(sec).first().click(); await sonucBekle(s, o); };
const kayitSatir = (s, id) => s.locator(`[data-stk2-uy-kayit="${id}"]`);
const tanimSatir = (s, id) => s.locator(`[data-stk2-uy-tanim="${id}"]`);
const ROTA = /\/rest\/v1\/rpc\/stk2_(iscilik_tamamla|iscilik_ucretsiz_dogrula|iscilik_cakisma_coz|ucret_tanimla|ucret_tanim_kaldir)\b/;

// ════════ Y — YETKİ: sekmeler, düğmeler ve DOĞRUDAN çağrılar (sunucu esas) ════════
async function y() {
  console.log("\n── Y — yetki (Tamyal, Gorsuz, Tamci, Ucsiz, Tangor)");
  const iz0 = await kayitIz();
  {
    const x = await ac("Tamyal"); const s = x.sayfa;
    try {
      await modulAc(s);
      const sv = [await sekmeVar(s, "utanimu"), await sekmeVar(s, "uacik"), await sekmeVar(s, "iscilik")];
      const l = await cagir(s, "stk2_iscilik_kayitlari", {});
      const w = await cagir(s, "stk2_iscilik_tamamla", { p: { istek: pIst(), kayit_id: F.kT[5], birim_ucret: 5, gerekce: "yetkisiz" } });
      const g = await cagir(s, "stk2_ucret_gecmisi", { p_tur: "iscilik", p_kimlik: F.kT[5] });
      ok("Y1 tamamlama + Üretim ama Cari görüntülemesi YOK: üç ücret sekmesi de yok; işçilik listesi, tamamlama ve geçmiş doğrudan çağrıda 42501 (satır / ad / tutar dönmez); hiçbir kayıt değişmedi",
        sv.every((z) => !z) && kodOf(l) === "42501" && kodOf(w) === "42501" && kodOf(g) === "42501" && !/per-a3|Sınama usta/.test(l.govde) && (await kayitIz()) === iz0,
        `sekmeler ${sv} · ${kodOf(l)} ${kodOf(w)} ${kodOf(g)}`);
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  {
    const x = await ac("Gorsuz"); const s = x.sayfa;
    try {
      await modulAc(s);
      const sv = [await sekmeVar(s, "utanimu"), await sekmeVar(s, "uacik"), await sekmeVar(s, "iscilik")];
      const l = await cagir(s, "stk2_iscilik_kayitlari", {});
      await sekme(s, "utanimu");
      const satirMetni = kisa(await tanimSatir(s, F.g1).innerText(), 400);
      const kisiMetni = kisa(await tanimSatir(s, F.tKis).innerText(), 400);
      const yazmaDugme = (await s.locator('[data-stk2="uy-yeni"], [data-stk2="uy-degistir"], [data-stk2="uy-kaldir"]').count());
      ok("Y2 yalnız ücret görme (belge yetkisi yok): «Ücret tanımları» var, açık teslim / işçilik sekmesi yok; işçilik listesi doğrudan 42501; tanım satırlarında proses ve kişi ADI yok (yalnız kimlik); yazma düğmesi yok",
        sv[0] && !sv[1] && !sv[2] && kodOf(l) === "42501" && /\(adı gösterilmiyor\) · prs-a3-kesim/.test(satirMetni) && /\(adı gösterilmiyor\) · per-a3-2/.test(kisiMetni) && yazmaDugme === 0,
        `${sv} · ${kodOf(l)} · ${satirMetni} | ${kisiMetni}`);
      ok("Y2b sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  {
    const x = await ac("Tamci"); const s = x.sayfa;
    try {
      await modulAc(s);
      const sv = [await sekmeVar(s, "utanimu"), await sekmeVar(s, "uacik"), await sekmeVar(s, "iscilik")];
      await sekme(s, "uacik");
      const bol = await s.locator("[data-stk2-uy-bolum]").evaluateAll((l) => l.map((e) => e.getAttribute("data-stk2-uy-bolum")));
      const sat = await s.locator("[data-stk2-uy-kayit]").count();
      const dgm = [await s.locator('[data-stk2="uy-tamamla-ac"]').count(), await s.locator('[data-stk2="uy-ucretsiz-ac"]').count()];
      const ad = kisa(await kayitSatir(s, F.kT[5]).innerText(), 400);
      const cz = await cagir(s, "stk2_iscilik_cakisma_coz", { p: { istek: pIst(), kayit_id: F.kC[0], tanim_id: F.g1, birim_ucret: 10, gerekce: "görmeden çöz" } });
      await sekme(s, "iscilik");
      const tutarHucre = await s.locator("[data-stk2-uy-isc-tutar]").count(), iscSat = await s.locator("[data-stk2-uy-isc]").count();
      const ham = await cagir(s, "stk2_iscilik_kayitlari", {});
      const hamJ = JSON.parse(ham.govde);
      ok("Y3 tamamlayıcı (+Üretim +Cari, ücret görmez): «Ücret tanımları» yok; açık teslimlerde YALNIZ «Ücreti tanımsız» bölümü, 6 satır, yalnız «Ücretle tamamla»; ad (sipariş / ürün / proses / usta) görünür; çakışma çözümü doğrudan 42501",
        !sv[0] && sv[1] && sv[2] && bol.join(",") === "tanimsiz" && sat === 6 && dgm[0] === 6 && dgm[1] === 0 && /Sınama/.test(ad) && !/adı gösterilmiyor/.test(ad) && kodOf(cz) === "42501",
        `${sv} · ${bol} · ${sat} · ${dgm} · ${ad} · ${kodOf(cz)}`);
      ok("Y4 tamamlayıcının işçilik listesi: satırlar var, ücret / tutar sütunu YOK; sunucu yanıtında da birim ücret, tutar, tanım, adaylar BOŞ",
        iscSat === 8 && tutarHucre === 0 && Array.isArray(hamJ) && hamJ.length === 8 && hamJ.every((r) => r.birim_ucret === null && r.tutar === null && r.tanim_id === null && r.cakisma_adaylar === null),
        `satır ${iscSat} · tutar hücresi ${tutarHucre}`);
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  {
    const x = await ac("Ucsiz"); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "uacik");
      const dgm = [await s.locator('[data-stk2="uy-tamamla-ac"]').count(), await s.locator('[data-stk2="uy-ucretsiz-ac"]').count(), await s.locator("[data-stk2-uy-bolum]").count()];
      const w = await cagir(s, "stk2_iscilik_tamamla", { p: { istek: pIst(), kayit_id: F.kT[5], birim_ucret: 5, gerekce: "yetkisiz" } });
      ok("Y5 ücretsiz doğrulayıcı: yalnız «Ücretsiz doğrula» düğmesi (6), «Ücretle tamamla» yok, çakışmalı bölüm yok; ücretle tamamlama doğrudan 42501",
        dgm[0] === 0 && dgm[1] === 6 && dgm[2] === 1 && kodOf(w) === "42501", `${dgm} · ${kodOf(w)}`);
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  {
    const x = await ac("Tangor"); const s = x.sayfa;
    try {
      await modulAc(s);
      const sv = [await sekmeVar(s, "utanimu"), await sekmeVar(s, "uacik"), await sekmeVar(s, "iscilik")];
      await sekme(s, "utanimu");
      const uz = [await tanimSatir(s, F.tUz).locator('[data-stk2="uy-kaldir"]').count(), await tanimSatir(s, F.tUz).locator('[data-stk2="uy-degistir"]').count()];
      const uc = [await tanimSatir(s, F.g1).locator('[data-stk2="uy-kaldir"]').count(), await tanimSatir(s, F.g1).locator('[data-stk2="uy-degistir"]').count()];
      const k1 = await cagir(s, "stk2_ucret_tanim_kaldir", { p: { istek: pIst(), tanim_id: F.tUz, gerekce: "yetkisiz kaldırma" } });
      const k2 = await cagir(s, "stk2_ucret_tanimla", { p: { istek: pIst(), kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-dikim", durum: "ucretli", birim_ucret: 3, onceki_id: F.tUz, gerekce: "değiştirerek kaldırma" } });
      const gecerli = await d1("select gecersiz_zamani is null from stk2_ucret_tanim where id = $1", [F.tUz]);
      const adMetni = kisa(await tanimSatir(s, F.g1).innerText(), 300);
      ok("Y6 ücretli tanımlayıcı (+gor): ücretsiz tanımda Kaldır / Değiştir YOK, ücretlide var; ücretsizi kaldırma ve ücretliyle DEĞİŞTİRME doğrudan 42501, tanım geçerli kaldı; işçilik sekmeleri yok (belge yok); Tanımlar görüntülemesiyle proses adı görünür",
        sv[0] && !sv[1] && !sv[2] && uz.join() === "0,0" && uc.join() === "1,1" && kodOf(k1) === "42501" && kodOf(k2) === "42501" && gecerli === true && !/adı gösterilmiyor\) · prs-a3-kesim/.test(adMetni),
        `${sv} · ücretsiz ${uz} · ücretli ${uc} · ${kodOf(k1)} ${kodOf(k2)} · ${adMetni}`);
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
}

// ════════ E — E2 AKIŞI + GEÇMİŞİN KORUNMASI (Tamyetki) ════════
async function e() {
  console.log("\n── E — ücret tanımları: yeni, değiştir, kaldır; sabit teslimler ve çakışma adaylarının teslim anı değerleri değişmez");
  const x = await ac("Tamyetki"); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "utanimu");
    // E1 yeni: ürüne özel (ekr-bot) dikim ücretli 7.
    await s.locator('[data-stk2="uy-yeni"]').click(); await bekle(s, 600);
    await s.locator('[data-stk2-uy-alan="kapsam"]').selectOption("urun"); await bekle(s, 200);
    await s.locator('[data-stk2-uy-alan="urun"]').selectOption(UE);
    await s.locator('[data-stk2-uy-alan="proses"]').selectOption("prs-a3-dikim");
    await bekle(s, 800);
    const kisiSecici = await s.locator('[data-stk2-uy-alan="kisi"] option').count();
    await s.locator('[data-stk2-uy-alan="birim_ucret"]').fill("7");
    await s.locator('[data-stk2-uy-alan="gerekce"]').fill("ekr-bot dikimi özel ücretli");
    const onizleme = kisa(await s.locator("[data-stk2-uy-onizleme]").innerText(), 300);
    await tikla(s, '[data-stk2="uy-kaydet"]');
    const yeni = (await q("select id, trim_scale(birim_ucret)::text b from stk2_ucret_tanim where kapsam = 'urun' and urun_id = $1 and proses_id = 'prs-a3-dikim' and gecersiz_zamani is null", [UE]));
    ok("E1 yeni ürüne özel tanım (kimlikle seçilen ürün + proses): kayıt yazıldı (7), ileti «kaydedildi», önizleme basamak 2 ve «geçerli tanım yok»; kişi seçici usta adaylarından (dar görünüm) dolu",
      (await iletiTur(s)) === "ok" && yeni.length === 1 && yeni[0].b === "7" && /2 · ürüne özel/.test(onizleme) && /geçerli tanım yok/.test(onizleme) && kisiSecici >= 2
      && (await tanimSatir(s, yeni[0].id).count()) === 1, `${await ileti(s)} · ${onizleme} · kişi seçenek ${kisiSecici}`);
    F.tUrnDik = yeni[0] && yeni[0].id;
    // E2 değiştir: genel kesim 10 → 12. Önce bütün işçilik kayıtlarının izi.
    const iz0 = await kayitIz(); const cd0 = (await kay(F.kC[1])).cd;
    await tanimSatir(s, F.g1).locator('[data-stk2="uy-degistir"]').click(); await bekle(s, 500);
    const onceki = await s.locator("[data-stk2-uy-onceki]").getAttribute("data-stk2-uy-onceki");
    await s.locator('[data-stk2-uy-alan="birim_ucret"]').fill("12");
    const kapaliGerekcesiz = await s.locator('[data-stk2="uy-kaydet"]').isDisabled();
    await s.locator('[data-stk2-uy-alan="gerekce"]').fill("kesim ücreti zamlandı");
    await tikla(s, '[data-stk2="uy-kaydet"]');
    const g1 = (await q("select gecersiz_zamani is not null p, gecersiz_gerekce g from stk2_ucret_tanim where id = $1", [F.g1]))[0];
    const yeniK = (await q("select id, trim_scale(birim_ucret)::text b, onceki_id from stk2_ucret_tanim where onceki_id = $1", [F.g1]))[0];
    F.g2 = yeniK && yeniK.id;
    ok("E2 değiştir: ekran gördüğü tanımı (onceki_id) gönderir, gerekçesiz düğme kapalı; eski tanım gerekçeyle geçersiz (satırı durur), yeni tanım 12 + önceki bağı",
      onceki === F.g1 && kapaliGerekcesiz && (await iletiTur(s)) === "ok" && g1.p && /zamlandı/.test(g1.g) && yeniK && yeniK.b === "12", `${await ileti(s)} · ${JSON.stringify(g1)}`);
    ok("E3 GEÇMİŞ KORUNDU: tanım değişikliğinden sonra BÜTÜN işçilik kayıtları (durum, kaynak, tanım, birim, tutar, aday değerleri) aynı; çakışmalı kaydın teslim anındaki aday değerleri (10 / ücretsiz) aynen",
      (await kayitIz()) === iz0 && JSON.stringify((await kay(F.kC[1])).cd) === JSON.stringify(cd0)
      && cd0.some((z) => z.durum === "ucretli" && Number(z.birim_ucret) === 10) && cd0.some((z) => z.durum === "ucretsiz"),
      JSON.stringify(cd0));
    const kSon = await F.tes();
    const ks = await kay(kSon);
    ok("E4 yalnız SONRAKİ teslim: değişiklikten sonraki teslim yeni ücretle (12) sabitlendi", ks.durum === "sabit" && ks.b === "12" && ks.tanim_id === F.g2, JSON.stringify(ks));
    // E5 geçmiş göster: g1 satırı yalnız geçmişle, geçersiz.
    const gizli = (await tanimSatir(s, F.g1).count()) === 0;
    await s.locator('[data-stk2-uy-suz="gecerlilik"]').selectOption("hepsi"); await yuklenmeBekle(s);
    const gor = await tanimSatir(s, F.g1).getAttribute("data-stk2-uy-gecerli");
    await tanimSatir(s, F.g2).locator('[data-stk2="uy-tanim-gecmis"]').click(); await bekle(s, 1500);
    const olaylar = await s.locator(`[data-stk2-uy-gecmis="${F.g2}"] [data-stk2-uy-gecmis-olay]`).evaluateAll((l) => l.map((e) => `${e.getAttribute("data-stk2-uy-gecmis-olay")}:${e.children[3].innerText}`));
    // Aynı anahtarın zinciri: g1 tanımlandı, (bozuk veri) z tanımlandı + kaldırıldı, g1 geçersiz kılındı, g2 tanımlandı — eşit zamanlı olaylarda «geçersiz kılındı» önce LİSTELENİR (yalnız gösterim kuralı; gerçek işlem sırası değildir, ikisi aynı işlemdedir).
    const bek = [`tanimlandi:${F.g1}`, `tanimlandi:${F.z}`, `gecersiz_kilindi:${F.z}`, `gecersiz_kilindi:${F.g1}`, `tanimlandi:${F.g2}`];
    ok("E5 geçersiz tanım varsayılan listede yok, «geçersiz kılınmışları göster» ile görünür (geçersiz); tanım geçmişi anahtarın bütün zinciri, sırayla: g1 tanımlandı → z tanımlandı / kaldırıldı → g1 geçersiz kılındı → g2 tanımlandı",
      gizli && gor === "0" && olaylar.join(",") === bek.join(","), `${gizli} ${gor} · ${olaylar.join(",")}`);
    // E6 kaldır (gerekçeli pasifleştirme): ürüne özel dikim 7.
    await tanimSatir(s, F.tUrnDik).locator('[data-stk2="uy-kaldir"]').click(); await bekle(s, 400);
    const bos = await s.locator('[data-stk2="uy-kaldir-onayla"]').isDisabled();
    await s.locator("[data-stk2-uy-kaldir-gerekce]").fill("ekr-bot dikimi artık genel ücrette");
    await tikla(s, '[data-stk2="uy-kaldir-onayla"]');
    const pas = (await q("select gecersiz_zamani is not null p, gecersiz_gerekce g from stk2_ucret_tanim where id = $1", [F.tUrnDik]))[0];
    ok("E6 kaldır = gerekçeli pasifleştirme: gerekçesiz düğme kapalı; satır SİLİNMEDİ, geçersiz + gerekçe; geçmiş açıkken satır geçersiz olarak görünür; işçilik kayıtları değişmedi",
      bos && (await iletiTur(s)) === "ok" && pas && pas.p && /genel ücrette/.test(pas.g) && (await tanimSatir(s, F.tUrnDik).getAttribute("data-stk2-uy-gecerli")) === "0",
      `${await ileti(s)} · ${JSON.stringify(pas)}`);
    ok("E7 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ T — E3 / E4 AKIŞI: tamamla, ücretsiz doğrula, çakışma (teslim anı değeri), işçilik listesi + geçmiş ════════
async function t() {
  console.log("\n── T — ücreti açık teslimler ve işçilik kayıtları");
  {
    const x = await ac("Tamci"); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "uacik");
      await kayitSatir(s, F.kT[0]).locator('[data-stk2="uy-tamamla-ac"]').click(); await bekle(s, 400);
      await s.locator("[data-stk2-uy-birim]").fill("15,5");
      const gerekcesiz = await s.locator('[data-stk2="uy-acik-kaydet"]').isDisabled();
      await s.locator("[data-stk2-uy-gerekce]").fill("usta ile anlaşılan ücret");
      await tikla(s, '[data-stk2="uy-acik-kaydet"]');
      const k = await kay(F.kT[0]);
      ok("T1 tamamlayıcı tanımsız teslimi ücretle tamamladı: gerekçesiz düğme kapalı; kayıt sabit 15,5, tutar sunucuda (1 × 15,5), kaynak tamamlama, tek iz; satır listeden çıktı",
        gerekcesiz && (await iletiTur(s)) === "ok" && k.durum === "sabit" && k.b === "15.5" && k.t === "15.5" && k.kaynak === "tamamlama" && (await izSay(F.kT[0])) === 1
        && (await kayitSatir(s, F.kT[0]).count()) === 0, `${await ileti(s)} · ${JSON.stringify(k)}`);
      await sekme(s, "iscilik");
      const sat = kisa(await s.locator(`[data-stk2-uy-isc="${F.kT[0]}"]`).innerText(), 300);
      ok("T2 tamamlayıcının işçilik listesinde kendi tamamladığı kayıt «ücret sabit», hakedişe uygun «evet» — ama ücret / tutar hücresi ve geçmiş düğmesi YOK (ücret görmez)",
        /ücret sabit/.test(sat) && /evet/.test(sat) && !/15,5|15\.5/.test(sat) && (await s.locator('[data-stk2="uy-isc-gecmis"]').count()) === 0, sat);
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  {
    const x = await ac("Ucsiz"); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "uacik");
      await kayitSatir(s, F.kT[1]).locator('[data-stk2="uy-ucretsiz-ac"]').click(); await bekle(s, 400);
      await s.locator("[data-stk2-uy-gerekce]").fill("garanti kapsamında ücretsiz");
      await tikla(s, '[data-stk2="uy-acik-kaydet"]');
      const k = await kay(F.kT[1]);
      ok("T3 ücretsiz doğrulayıcı tanımsız teslimi ücretsiz kapattı: durum ücretsiz, birim / tutar boş, tek iz", (await iletiTur(s)) === "ok" && k.durum === "ucretsiz" && k.b === null && k.t === null
        && (await izSay(F.kT[1])) === 1, `${await ileti(s)} · ${JSON.stringify(k)}`);
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  {
    const x = await ac("Tamyetki"); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "uacik");
      await s.locator('[data-stk2-uy-bolum="cakismali"]').click(); await yuklenmeBekle(s);
      await kayitSatir(s, F.kC[1]).locator('[data-stk2="uy-coz-ac"]').click(); await bekle(s, 400);
      const adaylar = await s.locator("[data-stk2-uy-aday]").evaluateAll((l) => l.map((e) => e.getAttribute("data-stk2-uy-aday")).sort());
      // Son tamamlama turu: adaylar tabloda; değer "teslim anındaki değer" hücresinden okunur (açıklama metni uzadı, kesmeye takılmasın).
      const adayMetni = (await s.locator("[data-stk2-uy-aday-teslim]").evaluateAll((l) => l.map((e) => e.innerText))).join(" | ");
      const yeniUcretAlani = await s.locator("[data-stk2-uy-birim]").count();
      await s.locator(`[data-stk2-uy-aday="${F.g1}"]`).check();
      await s.locator("[data-stk2-uy-gerekce]").fill("teslim anında geçerli genel kesim ücreti");
      await tikla(s, '[data-stk2="uy-acik-kaydet"]');
      const k = await kay(F.kC[1]);
      ok("T4 çakışma çözümü: yalnız teslim anındaki iki aday (geçersiz kılınmış ücretli 10 ve kaldırılmış ücretsiz) teslim anındaki değerleriyle; yeni ücret alanı YOK; ücretli aday seçildi → sabit 10 (güncel 12 DEĞİL), kaynak cakisma_cozum, aday değerleri korunuyor",
        JSON.stringify(adaylar) === JSON.stringify([F.g1, F.z].sort()) && /ücretli 10/.test(adayMetni) && yeniUcretAlani === 0 && (await iletiTur(s)) === "ok"
        && k.durum === "sabit" && k.b === "10" && k.t === "10" && k.kaynak === "cakisma_cozum" && k.tanim_id === F.g1 && Array.isArray(k.cd) && k.cd.length === 2,
        `${adaylar} · ${adayMetni} · ${await ileti(s)} · ${JSON.stringify(k)}`);
      await sekme(s, "iscilik");
      const tut = await s.locator(`[data-stk2-uy-isc="${F.kT[0]}"] [data-stk2-uy-isc-tutar]`).getAttribute("data-stk2-uy-isc-tutar");
      await s.locator(`[data-stk2-uy-isc="${F.kT[0]}"] [data-stk2="uy-isc-gecmis"]`).click(); await bekle(s, 1500);
      const ol = await s.locator(`[data-stk2-uy-gecmis="${F.kT[0]}"] [data-stk2-uy-gecmis-olay]`).evaluateAll((l) => l.map((e) => e.getAttribute("data-stk2-uy-gecmis-olay")));
      await s.locator('[data-stk2-uy-suz="durum"]').selectOption("tanimsiz"); await yuklenmeBekle(s);
      const sTan = await s.locator("[data-stk2-uy-isc]").count();
      ok("T5 E4 (ücret görür + belgeler): tamamlanan kaydın tutarı görünür (15,5); kayıt geçmişi «tamamla» olayı; durum süzgeci «tanımsız» → kalan tanımsız sayısı (4)",
        tut === "15.5" && ol.join(",") === "tamamla" && sTan === 4, `${tut} · ${ol} · tanımsız ${sTan}`);
      ok("T6 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
}

// ════════ B — YANIT KAYBI: istek + gövde önce saklanır; yazmalar kilitli; «Sonucu doğrula» aynı istek + aynı gövde; çift yok ════════
async function b() {
  console.log("\n── B — yanıt kaybı (Tamci: tamamlama; Tamyetki: tanım değişikliği)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(ROTA, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  {
    const x = await ac("Tamci", { mudahale }); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "uacik");
      await kayitSatir(s, F.kT[2]).locator('[data-stk2="uy-tamamla-ac"]').click(); await bekle(s, 300);
      await s.locator("[data-stk2-uy-birim]").fill("9"); await s.locator("[data-stk2-uy-gerekce]").fill("yanıt kaybı sınaması");
      kip = "kayip"; giden.length = 0;
      await tikla(s, '[data-stk2="uy-acik-kaydet"]');
      kip = null;
      const b1 = await belirsizKayit(s);
      const kilitli = (await s.locator('[data-stk2="uy-tamamla-ac"]').evaluateAll((l) => l.map((e) => e.disabled))).every(Boolean);
      const k1 = await kay(F.kT[2]);
      ok("B1 yanıt kayboldu (sunucu işledi): ileti «belirsiz»; istek + gövde tarayıcıda; sunucuda kayıt BİR KEZ sabit (iz 1); bütün tamamlama düğmeleri kilitli; şerit görünür",
        (await iletiTur(s)) === "belirsiz" && b1 && b1.rpc === "stk2_iscilik_tamamla" && giden.length >= 1 && giden.every((z) => z === b1.govde) && k1.durum === "sabit" && (await izSay(F.kT[2])) === 1
        && kilitli && (await s.locator(`[data-stk2-uy-belirsiz="${b1.istek}"]`).count()) === 1, `${await ileti(s)} · ${JSON.stringify(k1)}`);
      const g1n = giden.length;   // ağ katmanının kendi yeniden denemeleri de AYNI gövdeyi taşır (yukarıda denetlendi)
      await yenile(s); await modulAc(s); await sekme(s, "uacik");
      const b2 = await belirsizKayit(s);
      ok("B2 sayfa yenilendi: belirsiz kayıt aynen, şerit duruyor, yazma düğmeleri kilitli; kendiliğinden gönderim YOK",
        b2 && b2.istek === b1.istek && b2.govde === b1.govde && giden.length === g1n && (await s.locator('[data-stk2="uy-tamamla-ac"]').first().isDisabled()), `${giden.length}`);
      await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
      ok("B3 «Sonucu doğrula» aynı istek + aynı gövde: ilk sonuç döndü (ok); kayıt sabit 9, iz hâlâ 1, belirsiz temizlendi",
        giden.length > g1n && giden.every((z) => z === b1.govde) && (await iletiTur(s)) === "ok" && (await kay(F.kT[2])).b === "9" && (await izSay(F.kT[2])) === 1 && !(await belirsizKayit(s)), await ileti(s));
      // B4 istek ulaşmadı, arada başka kullanıcı ücretsiz doğruladı → doğrulama M2423 açık ret; çift yok.
      await kayitSatir(s, F.kT[3]).locator('[data-stk2="uy-tamamla-ac"]').click(); await bekle(s, 300);
      await s.locator("[data-stk2-uy-birim]").fill("8"); await s.locator("[data-stk2-uy-gerekce]").fill("ulaşmayan istek");
      kip = "kes"; giden.length = 0;
      await tikla(s, '[data-stk2="uy-acik-kaydet"]');
      kip = null;
      const b4 = await belirsizKayit(s);
      const ulasmadi = b4 && (await istekVar(b4.istek)) === 0 && (await kay(F.kT[3])).durum === "tanimsiz";
      await yon("stk2_iscilik_ucretsiz_dogrula", { kayit_id: F.kT[3], gerekce: "başka cihazdan ücretsiz" });
      await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
      const m4 = await ileti(s);
      ok("B4 istek ulaşmadı (kayıt yok); arada başka cihaz ücretsiz doğruladı; «Sonucu doğrula» aynı istekle → M2423 açık ret, belirsiz temizlendi; kayıt ücretsiz kaldı (tamamlama yazılmadı), iz 1",
        ulasmadi && (await iletiTur(s)) === "ret" && /M2423/.test(m4) && !(await belirsizKayit(s)) && (await kay(F.kT[3])).durum === "ucretsiz" && (await izSay(F.kT[3])) === 1, m4);
      ok("B5 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
  }
  {
    const x = await ac("Tamyetki", { mudahale }); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "utanimu");
      await tanimSatir(s, F.tKis).locator('[data-stk2="uy-degistir"]').click(); await bekle(s, 400);
      await s.locator('[data-stk2-uy-alan="birim_ucret"]').fill("14"); await s.locator('[data-stk2-uy-alan="gerekce"]').fill("usta 2 zammı");
      kip = "kayip"; giden.length = 0;
      await tikla(s, '[data-stk2="uy-kaydet"]');
      kip = null;
      const b6 = await belirsizKayit(s);
      const kilit = (await s.locator('[data-stk2="uy-degistir"], [data-stk2="uy-kaldir"], [data-stk2="uy-yeni"]').evaluateAll((l) => l.map((e) => e.disabled))).every(Boolean);
      // Aynı belirsiz kayıt açık teslim ekranını da kilitler (paylaşılan anahtar).
      await sekme(s, "uacik");
      const acikKilit = (await s.locator('[data-stk2="uy-tamamla-ac"]').evaluateAll((l) => l.map((e) => e.disabled))).every(Boolean) && (await s.locator("[data-stk2-uy-belirsiz]").count()) === 1;
      await sekme(s, "utanimu");
      await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
      const say = Number(await d1("select count(*)::int from stk2_ucret_tanim where kapsam = 'genel' and proses_id = 'prs-a3-kesim' and cari_id = $1 and gecersiz_zamani is null", [PER.u2]));
      const yeni = (await q("select trim_scale(birim_ucret)::text b, istek from stk2_ucret_tanim where onceki_id = $1", [F.tKis]));
      ok("B6 tanım değişikliğinde yanıt kaybı: «belirsiz», tanım ve açık teslim ekranlarının bütün yazma düğmeleri kilitli; «Sonucu doğrula» → ok; bu anahtarda TEK geçerli tanım (14), istek kimliği saklı kimlik",
        b6 && b6.rpc === "stk2_ucret_tanimla" && kilit && acikKilit && (await iletiTur(s)) === "ok" && say === 1 && yeni.length === 1 && yeni[0].b === "14" && yeni[0].istek === b6.istek
        && giden.length >= 2 && giden.every((z) => z === giden[0]) && JSON.parse(giden[0]).p.istek === b6.istek, `${await ileti(s)} · ${say} · ${JSON.stringify(yeni)}`);
    } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
  }
}

// ════════ İ — EŞZAMANLILIK: iki kullanıcı aynı çakışmayı çözer (M2423) / aynı tanımı değiştirir (M2422) ════════
async function i() {
  console.log("\n── İ — iki kullanıcı (Tamyetki + Tamyetkik)");
  const x1 = await ac("Tamyetki"); const s1 = x1.sayfa;
  const x2 = await ac("Tamyetkik"); const s2 = x2.sayfa;
  try {
    for (const s of [s1, s2]) {
      await modulAc(s); await sekme(s, "uacik"); await s.locator('[data-stk2-uy-bolum="cakismali"]').click(); await yuklenmeBekle(s);
      await kayitSatir(s, F.kC[0]).locator('[data-stk2="uy-coz-ac"]').click(); await bekle(s, 400);
      await s.locator(`[data-stk2-uy-aday="${F.z}"]`).check(); await s.locator("[data-stk2-uy-gerekce]").fill("iki cihaz sınaması");
    }
    await Promise.all([s1.locator('[data-stk2="uy-acik-kaydet"]').click(), s2.locator('[data-stk2="uy-acik-kaydet"]').click()]);
    await sonucBekle(s1, ""); await sonucBekle(s2, "");
    const tur = [await iletiTur(s1), await iletiTur(s2)].sort();
    const ret = (await iletiTur(s1)) === "ret" ? await ileti(s1) : await ileti(s2);
    const k = await kay(F.kC[0]);
    ok("İ1 iki kullanıcı AYNI ANDA aynı çakışmayı çözdü: biri ok, diğeri M2423 açık ret (zaten çözüldü); kayıt bir kez çözüldü (ücretsiz, tek iz); iki ekranda da satır kalktı",
      JSON.stringify(tur) === '["ok","ret"]' && /M2423/.test(ret) && k.durum === "ucretsiz" && k.kaynak === "cakisma_cozum" && (await izSay(F.kC[0])) === 1
      && (await kayitSatir(s1, F.kC[0]).count()) === 0 && (await kayitSatir(s2, F.kC[0]).count()) === 0, `${tur} · ${ret}`);
    for (const s of [s1, s2]) {
      await sekme(s, "utanimu");
      await tanimSatir(s, F.g2).locator('[data-stk2="uy-degistir"]').click(); await bekle(s, 400);
    }
    await s1.locator('[data-stk2-uy-alan="birim_ucret"]').fill("13"); await s1.locator('[data-stk2-uy-alan="gerekce"]').fill("cihaz 1");
    await s2.locator('[data-stk2-uy-alan="birim_ucret"]').fill("14"); await s2.locator('[data-stk2-uy-alan="gerekce"]').fill("cihaz 2");
    await Promise.all([s1.locator('[data-stk2="uy-kaydet"]').click(), s2.locator('[data-stk2="uy-kaydet"]').click()]);
    await sonucBekle(s1, ""); await sonucBekle(s2, "");
    const tur2 = [await iletiTur(s1), await iletiTur(s2)].sort();
    const ret2 = (await iletiTur(s1)) === "ret" ? await ileti(s1) : await ileti(s2);
    const gecerli = await q("select trim_scale(birim_ucret)::text b, onceki_id from stk2_ucret_tanim where kapsam = 'genel' and proses_id = 'prs-a3-kesim' and cari_id is null and gecersiz_zamani is null");
    const g2Yeni = Number(await d1("select count(*)::int from stk2_ucret_tanim where onceki_id = $1", [F.g2]));
    ok("İ2 iki kullanıcı AYNI ANDA aynı tanımı değiştirdi: biri ok, diğeri M2422 (ekranın gördüğü tanım artık güncel değil); bu anahtarda TEK geçerli tanım; g2'den TEK yeni tanım; ret alan ekranın listesi yenilendi",
      JSON.stringify(tur2) === '["ok","ret"]' && /M2422/.test(ret2) && gecerli.length === 1 && gecerli[0].onceki_id === F.g2 && g2Yeni === 1
      && (await tanimSatir(s1, F.g2).count()) === 0 && (await tanimSatir(s2, F.g2).count()) === 0, `${tur2} · ${ret2} · ${JSON.stringify(gecerli)}`);
    ok("İ3 iki sayfada hata yok", x1.hatalar.length === 0 && x2.hatalar.length === 0, `${x1.hatalar.join(" | ")} ${x2.hatalar.join(" | ")}`);
  } finally { await x1.tarayici.close(); await x1.k.kapat(); await x2.tarayici.close(); await x2.k.kapat(); }
}

// ════════ C — ÇEVRİMDIŞI (uygulama kilidi açık): gönderim yok, kimlik üretilmez; belirsiz kayıt korunur; dönüşte aynı istek ════════
async function cev() {
  console.log("\n── C — çevrimdışı (Cevrim; uygulamanın çevrimdışı kilidi açık)");
  let kip = null; const giden = [];
  const mudahale = async (s) => {
    await s.route(ROTA, async (r) => { giden.push(r.request().postData()); if (kip === "kes") return r.abort("connectionreset"); return r.fallback(); });
  };
  const x = await ac("Cevrim", { mudahale, kilit: true }); const s = x.sayfa;
  const ctx = s.context();
  const kilitVar = async () => (await s.locator("[data-cevrimdisi-kilit]").count()) > 0;
  const kilitBekle = async (v) => { for (let n = 0; n < 60 && (await kilitVar()) !== v; n++) await bekle(s, 250); return (await kilitVar()) === v; };
  const icTikla = (sec) => s.evaluate((qs) => { const b = document.querySelector(qs); if (!b) return "yok"; b.click(); return b.disabled ? "kapali" : "acik"; }, sec);
  try {
    await modulAc(s); await sekme(s, "uacik");
    await kayitSatir(s, F.kT[4]).locator('[data-stk2="uy-tamamla-ac"]').click(); await bekle(s, 300);
    await s.locator("[data-stk2-uy-birim]").fill("6"); await s.locator("[data-stk2-uy-gerekce]").fill("çevrimdışı sınaması");
    const acik = !(await s.locator('[data-stk2="uy-acik-kaydet"]').isDisabled());
    await ctx.setOffline(true);
    const k1 = await kilitBekle(true); await bekle(s, 400);
    const d1x = await icTikla('[data-stk2="uy-acik-kaydet"]'); await bekle(s, 1200);
    ok("C1 çevrimdışı: kilit indi; «bağlantı yok» şeridi; kaydet düğmesi kapalı, tetiklense de İSTEK GİTMEDİ, belirsiz kaydı oluşmadı, kayıt tanımsız",
      acik && k1 && (await s.locator("[data-stk2-uy-cevrimdisi]").count()) === 1 && d1x === "kapali" && giden.length === 0 && !(await belirsizKayit(s)) && (await kay(F.kT[4])).durum === "tanimsiz",
      `kilit ${k1} · ${d1x} · ${giden.length}`);
    await ctx.setOffline(false); await kilitBekle(false); await bekle(s, 600);
    kip = "kes";
    await tikla(s, '[data-stk2="uy-acik-kaydet"]');
    kip = null;
    const b2 = await belirsizKayit(s);
    ok("C2 bağlantı döndü; gönderim ulaşmadı → «belirsiz», istek + gövde saklı; sunucuda bu kimlikle istek / değişiklik yok",
      (await iletiTur(s)) === "belirsiz" && b2 && giden.length >= 1 && giden.every((z) => z === b2.govde) && (await istekVar(b2.istek)) === 0 && (await kay(F.kT[4])).durum === "tanimsiz", await ileti(s));
    const g3 = giden.length;
    await ctx.setOffline(true); await kilitBekle(true); await bekle(s, 400);
    const d3 = await icTikla('[data-stk2="uy-belirsiz-coz"]'); await bekle(s, 1200);
    const b3 = await belirsizKayit(s);
    const serit = (await s.locator("[data-stk2-uy-cevrimdisi]").count()) ? kisa(await s.locator("[data-stk2-uy-cevrimdisi]").innerText(), 300) : "";
    ok("C3 belirsiz varken çevrimdışı: «Sonucu doğrula» kapalı, tetiklense de istek yok; belirsiz kayıt (aynı istek + gövde) korunuyor; şerit saklı kimliği söylüyor",
      d3 === "kapali" && giden.length === g3 && b3 && b3.istek === b2.istek && b3.govde === b2.govde && serit.includes(b2.istek), `${d3} · ${serit}`);
    await ctx.setOffline(false); await kilitBekle(false);
    await yenile(s); await modulAc(s); await sekme(s, "uacik");
    const b4 = await belirsizKayit(s);
    ok("C4 bağlantı döndü + yenilendi: kayıt aynen, kendiliğinden gönderim YOK", b4 && b4.istek === b2.istek && giden.length === g3 && (await kay(F.kT[4])).durum === "tanimsiz", `${giden.length}`);
    await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
    const k = await kay(F.kT[4]);
    const istekler = (await q("select istek from stk2_iscilik_iz where kayit_id = $1", [F.kT[4]])).map((r) => r.istek);
    ok("C5 «Sonucu doğrula» aynı istek + aynı gövde: kayıt sabit 6, TEK iz, iz kimliği saklı kimlik; belirsiz temizlendi",
      giden.length > g3 && giden.every((z) => z === b2.govde) && (await iletiTur(s)) === "ok" && k.durum === "sabit" && k.b === "6" && istekler.length === 1 && istekler[0] === b2.istek && !(await belirsizKayit(s)),
      `${istekler} · ${await ileti(s)}`);
    ok("C6 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { kip = null; try { await ctx.setOffline(false); } catch (z) { /* */ } await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ S — SON TAMAMLAMA: E2 süzgeçleri, adayın bugünkü durumu, tamir / telafi işareti, E4 üretim / iptal süzgeci, yetkisiz aday,
// ortak belirsiz kaydın ezilmemesi. Ek fikstür ur-2 üzerinde (ur-1'deki önceki grupların kayıtlarına dokunmaz). ════════
async function son() {
  console.log("\n── S — son tamamlama (E2 süzgeç, aday bugünkü durumu, işaretler, E4 süzgeç, yetkisiz aday, belirsiz kayıt ezilmez)");
  const b2 = await F_.bas(c, BAS("ur-2")); if (!b2.ok) throw new Error("ur-2 başlatılamadı: " + b2.ileti);
  const [B1] = await adimlar(c, "ur-2");
  const atOf = async (r) => { if (!r.ok) throw new Error("İşi Ver: " + r.ileti); return d1("select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]); };
  const tesK = async (r) => { if (!r.ok) throw new Error("Teslim: " + r.ileti); return { islem: r.s.islem_id, id: await d1("select id from stk2_iscilik_kayit where islem_id = $1", [r.s.islem_id]) }; };
  const at2 = await atOf(await F_.ver(c, VER(B1, PER.u1, 8))); await malzemeVer(c, at2, 8);
  const n0 = await tesK(await F_.tes(c, TES(at2, 1)));
  const k0 = (await q("select urun_id, adim_turu, proses_id from stk2_iscilik_kayit where id = $1", [n0.id]))[0];
  // Telafi: 1 sağlam + 1 hurda → hurdanın telafisi usta 2'ye → telafi teslimi.
  const h = await F_.tes(c, TES(at2, 1, null, HURDA(1))); if (!h.ok) throw new Error("hurdalı teslim: " + h.ileti);
  const tl = await A3.cagir(c, "stk2_uretim_telafi", TLF(h.s.islem_id, 1, { baslangic_adim_id: B1 })); if (!tl.ok) throw new Error("telafi: " + tl.ileti);
  const atT = await atOf(await F_.ver(c, VER(B1, PER.u2, 1, null, { telafi_islem_id: tl.s.telafi_islem_id }))); await malzemeVer(c, atT, 1);
  const kTlf = await tesK(await F_.tes(c, TES(atT, 1)));
  // Çakışma (1. basamak: ürün + usta 1): ücretli 20 + bozuk veriyle ücretsiz → teslim; sonra ücretsiz kaldırılır, ücretli 25'e değiştirilir.
  const anahtar = { kapsam: "urun", urun_id: k0.urun_id, adim_turu: k0.adim_turu, proses_id: k0.proses_id, cari_id: PER.u1 };
  F.cU = (await yon("stk2_ucret_tanimla", { ...anahtar, durum: "ucretli", birim_ucret: 20 })).id;
  await q("drop index stk2_ucret_tanim_tek");
  await q("begin"); await q("select set_config('stk2.a4', '1', true)");
  F.cZ = (await q("insert into stk2_ucret_tanim (istek, kapsam, urun_id, adim_turu, proses_id, cari_id, durum, gerekce) values ('e2s-cift', 'urun', $1, $2, $3, $4, 'ucretsiz', 'bozuk veri sınaması') returning id",
    [k0.urun_id, k0.adim_turu, k0.proses_id, PER.u1]))[0].id;
  await q("commit");
  F.kC3 = (await tesK(await F_.tes(c, TES(at2, 1)))).id;
  await yon("stk2_ucret_tanim_kaldir", { tanim_id: F.cZ, gerekce: "bozuk veri giderildi (S)" });
  await q(`create unique index stk2_ucret_tanim_tek on public.stk2_ucret_tanim (kapsam, coalesce(urun_id, ''), adim_turu, proses_id, coalesce(cari_id, '')) where gecersiz_zamani is null`);
  F.cU2 = (await yon("stk2_ucret_tanimla", { ...anahtar, durum: "ucretli", birim_ucret: 25, onceki_id: F.cU, gerekce: "zam (S)" })).id;
  // İptal: teslim + geri al. Tamir: iki tanımsız tamir teslimi (biri belirsiz kayıt sınaması için).
  const kI = await tesK(await F_.tes(c, TES(at2, 1)));
  const g = await F_.geri(c, GERI(kI.islem)); if (!g.ok) throw new Error("geri al: " + g.ileti);
  const tamirTes = async () => { const a = await atOf(await F_.ver(c, VER(B1, PER.u2, 1, null, { tamir_kaynak_atama_id: at2 }))); return tesK(await F_.tes(c, TES(a, 1))); };
  const kTmr = await tamirTes(), kTmr2 = await tamirTes();
  const dur = async (id) => (await q("select durum, iptal, atama_tur, telafi from stk2_iscilik_kayit where id = $1", [id]))[0];
  const fx = { c3: await dur(F.kC3), tl: await dur(kTlf.id), i: await dur(kI.id), r: await dur(kTmr.id), r2: await dur(kTmr2.id) };
  if (fx.c3.durum !== "cakismali" || !fx.tl.telafi || !fx.i.iptal || fx.r.durum !== "tanimsiz" || fx.r.atama_tur !== "tamir" || fx.r2.durum !== "tanimsiz") throw new Error("S fikstürü: " + JSON.stringify(fx));

  const idler = (s, sec, att) => s.locator(sec).evaluateAll((l, a) => l.map((e) => e.getAttribute(a)).sort(), att);
  const dbIdler = async (sql, p) => (await q(sql, p)).map((r) => r.id).sort();
  const esitDizi = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  {
    const x = await ac("Tamyetki"); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "utanimu");
      const satir = () => idler(s, "[data-stk2-uy-tanim]", "data-stk2-uy-tanim");
      const suz = async (k, v) => { await s.locator(`[data-stk2-uy-suz="${k}"]`).selectOption(v); await yuklenmeBekle(s); };
      const gecerli0 = await satir(), dbGec = await dbIdler("select id from stk2_ucret_tanim where gecersiz_zamani is null");
      await suz("gecerlilik", "hepsi"); const hepsi = await satir(); const dbHep = await dbIdler("select id from stk2_ucret_tanim");
      await suz("urun", k0.urun_id); const urn = await satir(); const dbUrn = await dbIdler("select id from stk2_ucret_tanim where kapsam = 'urun' and urun_id = $1", [k0.urun_id]);
      await suz("proses", `${k0.adim_turu}:${k0.proses_id}`); const prs = await satir();
      const dbPrs = await dbIdler("select id from stk2_ucret_tanim where kapsam = 'urun' and urun_id = $1 and adim_turu = $2 and proses_id = $3", [k0.urun_id, k0.adim_turu, k0.proses_id]);
      await suz("kisi", PER.u1); const kis = await satir();
      await suz("gecerlilik", "gecersiz"); const gecersiz = await satir();
      await suz("gecerlilik", "gecerli"); const yalnizGec = await satir();
      const sayi = await s.locator("[data-stk2-uy-sayi]").innerText();
      await s.locator('[data-stk2="uy-suz-temizle"]').click(); await yuklenmeBekle(s);
      const temiz = await satir();
      ok("S1 E2 süzgeçleri: varsayılan yalnız geçerli (= veritabanındaki geçerli tanımlar); «geçerli + geçersiz» bütün tanımlar; ürün → yalnız o ürüne özel tanımlar; + proses → o ürün + proses; + kişi → çakışma anahtarının üç tanımı; «yalnız geçersiz» → kaldırılan ücretsiz ve değiştirilen ücretli 20; «yalnız geçerli» → ücretli 25; sayaç süzgeçli; temizle → başa döner",
        esitDizi(gecerli0, dbGec) && esitDizi(hepsi, dbHep) && esitDizi(urn, dbUrn) && urn.length < hepsi.length && esitDizi(prs, dbPrs)
        && esitDizi(kis, [F.cU, F.cZ, F.cU2].sort()) && esitDizi(gecersiz, [F.cU, F.cZ].sort()) && esitDizi(yalnizGec, [F.cU2]) && /süzgeçli/.test(sayi) && esitDizi(temiz, dbGec),
        `geçerli ${gecerli0.length}/${dbGec.length} hepsi ${hepsi.length}/${dbHep.length} ürün ${urn.length}/${dbUrn.length} proses ${prs.length}/${dbPrs.length} kişi ${kis.length} geçersiz ${gecersiz.length} geçerli ${yalnizGec.length} · ${sayi}`);
      // S2 — aday paneli: teslim anı değeri (çözümde kullanılır) ile bugünkü durum (yalnız bilgi) ayrı sütunlarda.
      await sekme(s, "uacik"); await s.locator('[data-stk2-uy-bolum="cakismali"]').click(); await yuklenmeBekle(s);
      await kayitSatir(s, F.kC3).locator('[data-stk2="uy-coz-ac"]').click(); await bekle(s, 400);
      const hucre = async (id, a) => { const l = s.locator(`[data-stk2-uy-aday-satir="${id}"] [${a}]`); return { v: await l.getAttribute(a), m: kisa(await l.innerText(), 300) }; };
      const uT = await hucre(F.cU, "data-stk2-uy-aday-teslim"), uB = await hucre(F.cU, "data-stk2-uy-aday-bugun");
      const zT = await hucre(F.cZ, "data-stk2-uy-aday-teslim"), zB = await hucre(F.cZ, "data-stk2-uy-aday-bugun");
      const baslik = kisa(await s.locator("[data-stk2-uy-adaylar] thead").textContent(), 300);   // innerText CSS büyük harfini döndürür
      ok("S2 çakışma paneli iki ayrı sütun: «Teslim anındaki değer (çözümde kullanılır)» ücretli 20 / ücretsiz; «Bugünkü durum (yalnız bilgi)» ücretli aday sonradan değiştirildi → yerine 25, bu teslime UYGULANMAZ; ücretsiz aday sonradan kaldırıldı (gerekçesiyle); 25 teslim sütununda YOK",
        /Teslim anındaki değer \(çözümde kullanılır\)/.test(baslik) && /Bugünkü durum \(yalnız bilgi\)/.test(baslik) && uT.v === "20" && /20/.test(uT.m) && !/25/.test(uT.m)
        && uB.v === "degistirildi" && /25/.test(uB.m) && /UYGULANMAZ/.test(uB.m) && zT.v === "ucretsiz" && zB.v === "kaldirildi" && /bozuk veri giderildi/.test(zB.m),
        `${baslik} · ${JSON.stringify([uT, uB, zT, zB])}`);
      // S4 — tamir / telafi işaretleri (E3 tanımsız bölümü + E4).
      await s.locator('[data-stk2-uy-bolum="tanimsiz"]').click(); await yuklenmeBekle(s);
      const e3Tamir = await idler(s, '[data-stk2-uy-kayit]:has([data-stk2-uy-isaret="tamir"])', "data-stk2-uy-kayit");
      const dbE3Tamir = await dbIdler("select id from stk2_iscilik_kayit where durum = 'tanimsiz' and not iptal and atama_tur = 'tamir'");
      const normId = await d1("select id from stk2_iscilik_kayit where durum = 'tanimsiz' and not iptal and atama_tur = 'normal' and not telafi order by id limit 1");
      const e3Isaretsiz = normId && (await kayitSatir(s, normId).count()) ? await kayitSatir(s, normId).locator("[data-stk2-uy-isaret]").count() : -1;
      await sekme(s, "iscilik");
      const e4Tamir = await idler(s, '[data-stk2-uy-isc]:has([data-stk2-uy-isaret="tamir"])', "data-stk2-uy-isc");
      const e4Telafi = await idler(s, '[data-stk2-uy-isc]:has([data-stk2-uy-isaret="telafi"])', "data-stk2-uy-isc");
      const dbTamir = await dbIdler("select id from stk2_iscilik_kayit where not iptal and atama_tur = 'tamir'");
      const dbTelafi = await dbIdler("select id from stk2_iscilik_kayit where not iptal and telafi");
      const n0Isaret = await s.locator(`[data-stk2-uy-isc="${n0.id}"] [data-stk2-uy-isaret]`).count();
      ok("S4 işaretler: E3 tanımsız bölümünde «tamir» yalnız tamir kayıtlarında (= veritabanı); tamir olmayan tanımsız kayıtta işaret yok; E4'te «tamir» ve «telafi» işaretli satırlar veritabanındaki tamir / telafi kayıtlarıyla aynı; normal teslimde işaret yok",
        esitDizi(e3Tamir, dbE3Tamir) && e3Tamir.includes(kTmr.id) && e3Isaretsiz === 0 && esitDizi(e4Tamir, dbTamir) && esitDizi(e4Telafi, dbTelafi) && e4Telafi.includes(kTlf.id) && n0Isaret === 0,
        `E3 tamir ${e3Tamir.length}/${dbE3Tamir.length} işaretsiz ${e3Isaretsiz} · E4 tamir ${e4Tamir.length}/${dbTamir.length} telafi ${e4Telafi.length}/${dbTelafi.length} · normal ${n0Isaret}`);
      // S5 — E4 üretim / iptal süzgeçleri.
      const isc = () => idler(s, "[data-stk2-uy-isc]", "data-stk2-uy-isc");
      await s.locator('[data-stk2-uy-suz="uretim"]').fill("ur-2"); await s.locator('[data-stk2="uy-isc-uygula"]').click(); await yuklenmeBekle(s);
      const u2 = await isc(); const dbU2 = await dbIdler("select id from stk2_iscilik_kayit where uretim_id = 'ur-2' and not iptal");
      await s.locator('[data-stk2-uy-suz="iptal"]').check(); await yuklenmeBekle(s);
      const u2i = await isc(); const dbU2i = await dbIdler("select id from stk2_iscilik_kayit where uretim_id = 'ur-2'");
      const iSat = kisa(await s.locator(`[data-stk2-uy-isc="${kI.id}"]`).innerText(), 300);
      await s.locator('[data-stk2-uy-suz="uretim"]').fill(""); await s.locator('[data-stk2="uy-isc-uygula"]').click(); await yuklenmeBekle(s);
      const hepI = await isc(); const dbHepI = await dbIdler("select id from stk2_iscilik_kayit");
      await s.locator('[data-stk2-uy-suz="iptal"]').uncheck(); await yuklenmeBekle(s);
      const hep = await isc(); const dbHepA = await dbIdler("select id from stk2_iscilik_kayit where not iptal");
      ok("S5 E4 süzgeçleri: üretim «ur-2» → yalnız ur-2'nin iptalsiz kayıtları (iptal kayıt yok); «iptal edilenler dahil» → ur-2'nin bütün kayıtları, iptal kayıt «(iptal)» + hakedişe uygun «hayır»; üretim boş → bütün kayıtlar (iptalli / iptalsiz) veritabanıyla aynı",
        esitDizi(u2, dbU2) && !u2.includes(kI.id) && u2.length > 0 && esitDizi(u2i, dbU2i) && u2i.includes(kI.id) && /\(iptal\)/.test(iSat) && /hayır/.test(iSat)
        && esitDizi(hepI, dbHepI) && esitDizi(hep, dbHepA) && hep.some((id) => F.kT.includes(id)),
        `ur-2 ${u2.length}/${dbU2.length} iptalli ${u2i.length}/${dbU2i.length} · ${iSat} · hepsi ${hepI.length}/${dbHepI.length} iptalsiz ${hep.length}/${dbHepA.length}`);
      ok("S6a sayfa hatası yok (Tamyetki)", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  // S3 — yetkisiz aday seçilemez (Tamgor: ücret görme + tamamlama; ücretsiz doğrulama YOK).
  {
    const giden = [];
    const mudahale = async (s) => { await s.route(ROTA, async (r) => { giden.push(r.request().postData()); return r.fallback(); }); };
    const x = await ac("Tamgor", { mudahale }); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "uacik"); await s.locator('[data-stk2-uy-bolum="cakismali"]').click(); await yuklenmeBekle(s);
      await kayitSatir(s, F.kC3).locator('[data-stk2="uy-coz-ac"]').click(); await bekle(s, 400);
      const radyoZ = s.locator(`[data-stk2-uy-aday="${F.cZ}"]`);
      const kapali = await radyoZ.isDisabled();
      const not = kisa(await s.locator(`[data-stk2-uy-aday-satir="${F.cZ}"]`).innerText(), 300);
      await s.locator("[data-stk2-uy-gerekce]").fill("yetkisiz aday denemesi");
      try { await radyoZ.check({ force: true, timeout: 1500 }); } catch (e) { /* kapalı radyo: beklenen */ }
      await radyoZ.evaluate((e) => e.click());   // kapalı öğeye program tıklaması da durumu değiştirmemeli
      await bekle(s, 300);
      const secili = await radyoZ.isChecked(), kaydetKapali = await s.locator('[data-stk2="uy-acik-kaydet"]').isDisabled();
      const g0 = giden.length;
      await s.locator(`[data-stk2-uy-aday="${F.cU}"]`).check();
      await s.locator("[data-stk2-uy-gerekce]").fill("teslim anında geçerli ücretli aday (S)");
      await tikla(s, '[data-stk2="uy-acik-kaydet"]');
      const k = await kay(F.kC3);
      ok("S3 yetkisiz aday seçilemez (ücretsiz doğrulama yetkisi yok): ücretsiz adayın radyosu kapalı + «seçilemez — … ücretsiz doğrulama yetkisi gerekir»; zorla tıklamada da seçilmedi, kaydet kapalı kaldı, İSTEK GİTMEDİ; yetkili (ücretli) aday seçilince teslim anındaki değerle sabit 20 (bugünkü 25 DEĞİL)",
        kapali && /seçilemez/.test(not) && /ücretsiz doğrulama yetkisi gerekir/.test(not) && !secili && kaydetKapali && g0 === 0 && (await iletiTur(s)) === "ok"
        && k.durum === "sabit" && k.b === "20" && k.tanim_id === F.cU && k.kaynak === "cakisma_cozum",
        `kapalı ${kapali} seçili ${secili} kaydet ${kaydetKapali} istek ${g0} · ${not} · ${JSON.stringify(k)}`);
      ok("S3b sayfa hatası yok (Tamgor)", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  // S6 — ortak belirsiz kayıt ezilmez: ekranın durumu bayatken (kayıt bu sekmeye haber verilmeden yazıldı) başka bir yazma denenir.
  {
    const giden = [];
    const mudahale = async (s) => { await s.route(ROTA, async (r) => { giden.push(r.request().postData()); return r.fallback(); }); };
    const x = await ac("Tamyetki", { mudahale }); const s = x.sayfa;
    try {
      await modulAc(s); await sekme(s, "uacik");
      const ist = `e2s-bekleyen-${process.pid}`;
      const kayit0 = { rpc: "stk2_iscilik_ucretsiz_dogrula", istek: ist, govde: JSON.stringify({ p: { istek: ist, kayit_id: kTmr2.id, gerekce: "başka sekmede kalan işlem (S6)" } }),
        etiket: "Ücretsiz doğrulama · S6", zaman: new Date().toISOString(), ok: "Teslim ücretsiz doğrulandı" };
      await kayitSatir(s, kTmr.id).locator('[data-stk2="uy-tamamla-ac"]').click(); await bekle(s, 300);
      await s.locator("[data-stk2-uy-birim]").fill("7"); await s.locator("[data-stk2-uy-gerekce]").fill("tamir ücreti (S6)");
      // Aynı sayfada setItem olay üretmez → bileşen kaydı duymaz (bayat durum). Düğme hâlâ açık olmalı ki koruma gerçekten sınansın.
      await s.evaluate((v) => localStorage.setItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:ucret-yonetim-belirsiz"), JSON.stringify(v)), kayit0);
      const acikti = !(await s.locator('[data-stk2="uy-acik-kaydet"]').isDisabled()) && (await s.locator("[data-stk2-uy-belirsiz]").count()) === 0;
      await tikla(s, '[data-stk2="uy-acik-kaydet"]');
      const m = await ileti(s), b1 = await belirsizKayit(s);
      const serit = await s.locator(`[data-stk2-uy-belirsiz="${ist}"]`).count();
      const kT1 = await kay(kTmr.id), iz1 = await izSay(kTmr.id);
      ok("S6 belirsiz kayıt ezilmez: ekran kaydı duymamışken (düğme açık) yapılan tamamlama GÖNDERİLMEDİ (istek yok); saklı kayıt aynen (aynı işlem kimliği ve gövde); ileti saklı kimliği söyler; ekran kayda kilitlendi (şerit); hedef kayıt tanımsız, iz yok",
        acikti && giden.length === 0 && b1 && b1.istek === ist && b1.govde === kayit0.govde && /Gönderilmedi/.test(m) && m.includes(ist) && serit === 1 && kT1.durum === "tanimsiz" && iz1 === 0,
        `açıktı ${acikti} istek ${giden.length} · ${m} · şerit ${serit} · ${JSON.stringify(kT1)}`);
      await sekme(s, "utanimu");
      const yeniKapali = await s.locator('[data-stk2="uy-yeni"]').isDisabled(), seritE2 = await s.locator(`[data-stk2-uy-belirsiz="${ist}"]`).count();
      await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
      const k2 = await kay(kTmr2.id), istekler = (await q("select istek from stk2_iscilik_iz where kayit_id = $1", [kTmr2.id])).map((r) => r.istek);
      ok("S6b ortak kayıt E2'de de görünür ve yazmaları kilitler (Yeni tanım kapalı); «Sonucu doğrula» SAKLI gövdeyi gönderir → hedefi ücretsiz, tek iz saklı kimlikle; kayıt temizlendi",
        yeniKapali && seritE2 === 1 && giden.length >= 1 && giden.every((z) => z === kayit0.govde) && k2.durum === "ucretsiz" && istekler.length === 1 && istekler[0] === ist && !(await belirsizKayit(s)),
        `yeni kapalı ${yeniKapali} şerit ${seritE2} · istek ${giden.length} · ${JSON.stringify(k2)} · ${istekler}`);
      await sekme(s, "uacik");
      const g1n = giden.length;
      await kayitSatir(s, kTmr.id).locator('[data-stk2="uy-tamamla-ac"]').click(); await bekle(s, 300);
      await s.locator("[data-stk2-uy-birim]").fill("7"); await s.locator("[data-stk2-uy-gerekce]").fill("tamir ücreti (S6)");
      await tikla(s, '[data-stk2="uy-acik-kaydet"]');
      const kT2 = await kay(kTmr.id);
      ok("S6c kayıt çözüldükten sonra aynı tamamlama gönderilir: sabit 7, tek iz; belirsiz kayıt yok",
        giden.length > g1n && (await iletiTur(s)) === "ok" && kT2.durum === "sabit" && kT2.b === "7" && (await izSay(kTmr.id)) === 1 && !(await belirsizKayit(s)), `${await ileti(s)} · ${JSON.stringify(kT2)}`);
      ok("S6d sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
}

// ════════ Z — «DOĞRULANAMADI» (1.744.916): ilk işlem sunucuda yazıldı, yanıt kayboldu; yetki SONRADAN kaldırıldı ════════
// İki ayrı çağrı yeri sınanır (159-stk2-ucret-yonetim.jsx): «Ücret tanımları» (tanım değiştir) ve «Ücreti açık teslimler» (tamamla).
// Saklı kayıt korunmalı, «kaydedilmedi» denmemeli, yeni kimlikle yeniden gönderilmemeli; yetki geri verilince aynı kimlikle tek işlem.
// Yetki Tanımlar kaydından yönetim bağlantısıyla değiştirilir (sunucu her çağrıda güncel kaydı okur). Bu grup en sonda koşar: kesim tanımlarını
// kaldırıp yeni bir TANIMSIZ teslim üretir (önceki grupların fikstürüne dokunmaz).
const ucretAyarla = (id, u) => q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1
  then jsonb_set(e, '{yetkiler,ucret}', $2::jsonb) else e end) from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [id, JSON.stringify(u)]);
async function z() {
  console.log("\n── Z — «Doğrulanamadı»: ilk işlem yazıldı, yanıt kayboldu, yetki sonradan kaldırıldı (Dogyon)");
  const TAM = { gor: true, tanimla: true, tamamla: true };
  // Fikstür: kişiye özel dikim tanımı (değiştirilecek) + tanımsız bir kesim teslimi (tamamlanacak).
  const tZ = (await yon("stk2_ucret_tanimla", { kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-dikim", cari_id: PER.u1, durum: "ucretli", birim_ucret: 5 })).id;
  for (const r of await q("select id from stk2_ucret_tanim where proses_id = 'prs-a3-kesim' and gecersiz_zamani is null")) await yon("stk2_ucret_tanim_kaldir", { tanim_id: r.id, gerekce: "Z fikstürü: tanımsız teslim için" });
  const kZ = await F.tes();
  const kz0 = await kay(kZ);
  if (!kz0 || kz0.durum !== "tanimsiz") throw new Error("Z fikstürü: tanımsız teslim üretilemedi: " + JSON.stringify(kz0));
  const istekTop = async () => Number(await d1("select count(*)::int from stk2_ucret_istek"));
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(ROTA, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      return r.fallback();
    });
  };
  const x = await ac("Dogyon", { mudahale }); const s = x.sayfa;
  try {
    // ── Za: tanım değiştir ──
    await modulAc(s); await sekme(s, "utanimu");
    await tanimSatir(s, tZ).locator('[data-stk2="uy-degistir"]').click(); await bekle(s, 400);
    await s.locator('[data-stk2-uy-alan="birim_ucret"]').fill("6"); await s.locator('[data-stk2-uy-alan="gerekce"]').fill("Z zammı");
    const i0 = await istekTop();
    kip = "kayip"; giden.length = 0;
    await tikla(s, '[data-stk2="uy-kaydet"]');
    kip = null;
    const a1 = await belirsizKayit(s);
    const yeniA = async () => q("select id, trim_scale(birim_ucret)::text b, istek from stk2_ucret_tanim where onceki_id = $1", [tZ]);
    const ya1 = await yeniA();
    ok("Z1 tanım değişikliği sunucuda YAZILDI, yanıt kayboldu: «belirsiz», istek + gövde saklı; bu istekle TEK yeni tanım (6), istek defterinde TEK kayıt",
      (await iletiTur(s)) === "belirsiz" && a1 && a1.rpc === "stk2_ucret_tanimla" && ya1.length === 1 && ya1[0].b === "6" && ya1[0].istek === a1.istek && (await istekTop()) === i0 + 1,
      `${await ileti(s)} · ${JSON.stringify(ya1)}`);
    await ucretAyarla("u-e2-dg", { gor: true, tamamla: true });   // tanımlama kaldırıldı; ekran yenilenmedi
    const g1 = giden.length;
    await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
    const m2 = await ileti(s), a2 = await belirsizKayit(s);
    ok("Z2 tanımlama yetkisi kaldırıldıktan sonra «Sonucu doğrula»: AYNI istek + gövde gitti; ileti «Doğrulanamadı … KORUNUYOR», «kaydedilmedi» YOK; saklı kayıt aynen, şerit duruyor, yazma düğmeleri kilitli; yeni tanım / istek yok",
      giden.length > g1 && giden.every((v) => v === a1.govde) && /^Doğrulanamadı/.test(m2) && /KORUNUYOR/.test(m2) && !/kaydedilmedi/i.test(m2) && m2.includes(a1.istek)
      && a2 && a2.istek === a1.istek && a2.govde === a1.govde && (await s.locator(`[data-stk2-uy-belirsiz="${a1.istek}"]`).count()) === 1
      && (await s.locator('[data-stk2="uy-degistir"], [data-stk2="uy-yeni"]').evaluateAll((l) => l.map((e) => e.disabled))).every(Boolean)
      && (await yeniA()).length === 1 && (await istekTop()) === i0 + 1, m2);
    const g3 = giden.length;
    await yenile(s); await modulAc(s); await sekme(s, "utanimu");
    const a3 = await belirsizKayit(s);
    ok("Z3 sayfa yenilendi (yetki hâlâ yok): saklı kayıt aynen, şerit duruyor; kendiliğinden gönderim YOK",
      a3 && a3.istek === a1.istek && a3.govde === a1.govde && giden.length === g3 && (await s.locator(`[data-stk2-uy-belirsiz="${a1.istek}"]`).count()) === 1, `gönderim ${g3} → ${giden.length}`);
    await ucretAyarla("u-e2-dg", TAM);
    await yenile(s); await modulAc(s); await sekme(s, "utanimu");
    const g4 = giden.length;
    await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
    const ya4 = await yeniA();
    const gecerli = Number(await d1("select count(*)::int from stk2_ucret_tanim where proses_id = 'prs-a3-dikim' and cari_id = $1 and gecersiz_zamani is null", [PER.u1]));
    ok("Z4 yetki geri: «Sonucu doğrula» AYNI istek + gövde → ok; anahtarda TEK geçerli tanım (6), yeni tanımın istek kimliği saklı kimlik; istek defterinde yeni kayıt yok; belirsiz temizlendi",
      giden.length > g4 && giden.every((v) => v === a1.govde) && (await iletiTur(s)) === "ok" && ya4.length === 1 && ya4[0].istek === a1.istek && gecerli === 1
      && (await istekTop()) === i0 + 1 && !(await belirsizKayit(s)), `${await ileti(s)} · ${gecerli}`);
    // ── Zb: açık teslimi tamamla ──
    await sekme(s, "uacik");
    await kayitSatir(s, kZ).locator('[data-stk2="uy-tamamla-ac"]').click(); await bekle(s, 300);
    await s.locator("[data-stk2-uy-birim]").fill("9"); await s.locator("[data-stk2-uy-gerekce]").fill("Z tamamlama");
    const i5 = await istekTop();
    kip = "kayip"; giden.length = 0;
    await tikla(s, '[data-stk2="uy-acik-kaydet"]');
    kip = null;
    const b5 = await belirsizKayit(s), k5 = await kay(kZ);
    ok("Z5 tamamlama sunucuda YAZILDI, yanıt kayboldu: «belirsiz», kayıt sabit 9, iz 1; istek defterinde TEK kayıt",
      (await iletiTur(s)) === "belirsiz" && b5 && b5.rpc === "stk2_iscilik_tamamla" && k5.durum === "sabit" && k5.b === "9" && (await izSay(kZ)) === 1 && (await istekTop()) === i5 + 1,
      `${await ileti(s)} · ${JSON.stringify(k5)}`);
    await ucretAyarla("u-e2-dg", { gor: true, tanimla: true });   // tamamlama kaldırıldı
    const g6 = giden.length;
    await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
    const m6 = await ileti(s), b6 = await belirsizKayit(s);
    ok("Z6 tamamlama yetkisi kaldırıldıktan sonra «Sonucu doğrula»: AYNI istek + gövde; «Doğrulanamadı … KORUNUYOR», «kaydedilmedi» YOK; saklı kayıt aynen; tamamlama düğmeleri kilitli; iz hâlâ 1, yeni istek yok",
      giden.length > g6 && giden.every((v) => v === b5.govde) && /^Doğrulanamadı/.test(m6) && /KORUNUYOR/.test(m6) && !/kaydedilmedi/i.test(m6) && m6.includes(b5.istek)
      && b6 && b6.istek === b5.istek && b6.govde === b5.govde
      && (await s.locator('[data-stk2="uy-tamamla-ac"]').evaluateAll((l) => l.map((e) => e.disabled))).every(Boolean)
      && (await izSay(kZ)) === 1 && (await istekTop()) === i5 + 1, m6);
    await ucretAyarla("u-e2-dg", TAM);
    await yenile(s); await modulAc(s); await sekme(s, "uacik");
    const g7 = giden.length;
    await tikla(s, '[data-stk2="uy-belirsiz-coz"]');
    const izIstek = (await q("select istek from stk2_iscilik_iz where kayit_id = $1", [kZ])).map((r) => r.istek);
    ok("Z7 yetki geri: «Sonucu doğrula» AYNI istek + gövde → ok; kayıt sabit 9, TEK iz ve onun istek kimliği saklı kimlik; istek defterinde yeni kayıt yok; belirsiz temizlendi",
      giden.length > g7 && giden.every((v) => v === b5.govde) && (await iletiTur(s)) === "ok" && (await kay(kZ)).b === "9" && izIstek.length === 1 && izIstek[0] === b5.istek
      && (await istekTop()) === i5 + 1 && !(await belirsizKayit(s)), `${await ileti(s)} · ${izIstek}`);
    ok("Z8 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("Y")) await y();
    if (SECIM.includes("E")) await e();
    if (SECIM.includes("T")) await t();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("I")) await i();
    if (SECIM.includes("C")) await cev();
    if (SECIM.includes("S")) await son();
    if (SECIM.includes("Z")) await z();
    // Kapanış: ücret işlemleri cari / eski üretim kayıtlarına yazmadı; A1–A3 denetimleri temiz.
    const den = [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
      ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);
    ok("SON A1–A3 denetimleri temiz; cari hareketi yazılmadı", den.length === 0 && Number(await d1("select count(*)::int from car_hareket")) === F.car0, den.join(","));
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A4E_TUT) A3.temizle(); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
