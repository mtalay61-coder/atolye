#!/usr/bin/env node
// A4-1E / E1 EKRAN SINAMASI (13 Aralık, 1-E turu) — "Ücret önerileri" sekmesi. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// Kullanıcı: "Ardından yalnız E1 güvenli öneri doğrulama ekranını yerelde uygula. Yetkisiz erişim, değişmiş öneri, yanıt kaybı ve iki kullanıcının
// aynı öneriyi onaylamasını sına. Sonuç kesinleşmeden yeniden onay çift tanım oluşturmasın." ve "Üç doğrulama kutusu tek başına güvence değil;
// esas güvence görülen kaydın sunucuda aynı içerikle doğrulanması olsun."
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1 + M4. Eski ücret verisi sınama değerleriyle (Tanımlar ara prosesleri, ürün kartı alanları)
// yönetim bağlantısıyla yazılır. Kullanıcılar yalnız gereken anahtarlarla (ucret.gor / ucret.tanimla / ikisi). Kopya sonda silinir (A4E_TUT=1 tutar).
// Sırayla koşar; aynı anda ikinci tarayıcı koşusu yok (İ bölümü tek koşu içinde iki sayfa açar).
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a4e1-ekran.js [Y,G,D,B,I]
const path = require("path");
const { ekranAc, yenile, girisYap, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m4e1_${process.pid}`;
const SECIM = (process.argv[2] || "Y,G,D,B,I,P,C,Z,K").split(",");
const SURUM = "1.744.917";
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 400) : ""}`); };
const sirala = (x) => Array.isArray(x) ? x.map(sirala) : (x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sirala(x[k])])) : x);
const esitJ = (a, b) => JSON.stringify(sirala(a)) === JSON.stringify(sirala(b));

let c;
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const ARA = [
  { id: "ara-e1", ad: "E1 baskı", ucret: 3 },     // G — tam eşleşme, genel
  { id: "ara-e2", ad: "E1 nakış", ucret: 4 },     // D — değişmiş öneri (değer, ad)
  { id: "ara-e3", ad: "E1 boya", ucret: 5 },      // B — yanıt kaybı (sunucu işledi)
  { id: "ara-e4", ad: "E1 cila", ucret: 6 },      // B — istek ulaşmadı → aynı istekle yazar
  { id: "ara-e5", ad: "E1 ütü", ucret: 7 },       // İ — iki kullanıcı sırayla
  { id: "ara-e6", ad: "E1 paket", ucret: 8 },     // İ — iki kullanıcı aynı anda
  { id: "ara-e7", ad: "E1 etiket", ucret: 9 },    // Y — yetkisiz denemeler
  { id: "ara-e8", ad: "E1 dolgu", ucret: 10 },    // B — istek ulaşmadı, arada başkası onayladı → doğrulama M2422, çift yok
  { id: "ara-e9", ad: "E1 kesim", ucret: 11 },    // C — çevrimdışı: gönderim yok; belirsiz kayıt korunur; dönüşte aynı istek
  { id: "ara-e10", ad: "E1 yıkama", ucret: 12 },  // Z — ilk onay yazıldı, yanıt kayboldu, yetki sonradan kaldırıldı → «Doğrulanamadı», kayıt korunur
  { id: "ara-e11", ad: "E1 katlama", ucret: 13 }, // K — Sahipa: yanıt kaybı → belirsiz kayıt; kullanıcı / firma değişimi
  { id: "ara-e12", ad: "E1 dikiş", ucret: 14 },   // K — Sahipb: aynı cihazda kendi onayı (başkasının kaydı engel değil)
];
const UE = "ekr-bot", UI = "inc-bot", PRS = "prs-e1-dikim";
const kul = (id, ad, ucret) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: `${ad.toLowerCase()}@atolye.local`,
  yetkiler: { stok: { goruntuleme: true }, uretim: { goruntuleme: true }, ...(ucret ? { ucret } : {}) } });

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2/M4-mali.sql")]);
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb),
    '{araProsesler}', coalesce(veri -> 'araProsesler', '[]'::jsonb) || $2::jsonb), '{prosesler}', coalesce(veri -> 'prosesler', '[]'::jsonb) || $3::jsonb) where id = 'tekil'`, [
    JSON.stringify([
      kul("u-e1-okur", "Okur", null),
      kul("u-e1-gor", "Gorucu", { gor: true }),
      kul("u-e1-tan", "Tanimci", { tanimla: true }),
      kul("u-e1-uc1", "Ucretci", { tanimla: true, gor: true }),
      kul("u-e1-uc2", "Ucretcik", { tanimla: true, gor: true }),
      kul("u-e1-yeni", "Yeniucret", null),   // P — ücret anahtarları yalnız yetki düzenleyicisinden verilir
      kul("u-e1-cev", "Cevrimdisi", { tanimla: true, gor: true }),   // C — çevrimdışı davranışı
      kul("u-e1-sa", "Sahipa", { tanimla: true, gor: true }),   // K — ortak cihaz: ilk kullanıcı
      kul("u-e1-sb", "Sahipb", { tanimla: true, gor: true }),   // K — ortak cihaz: ikinci kullanıcı
      kul("u-e1-dg", "Dogrucu", { tanimla: true, gor: true }),     // Z — yetkisi sınama içinde kaldırılıp geri verilir
    ]), JSON.stringify(ARA), JSON.stringify([{ id: PRS, ad: "E1 dikim", sira: 1 }])]);
  // Ürün kartı alanları: ekr-bot'ta ara-e2 için ürüne özel ücret (birim değişikliği bayatlığı); inc-bot'ta yalnız biçim farkıyla eşleşen proses adı (Q3).
  await q(`update urunler set ek = coalesce(ek, '{}'::jsonb) || '{"araProsesUcretleri": {"ara-e2": 2.5}}'::jsonb where id = $1`, [UE]);
  await q(`update urunler set proses_ucretleri = '{" E1  Dikim ": 7}'::jsonb where id = $1`, [UI]);
}
// Sunucunun güncel önerisi (yönetim bağlantısı; iç işlev — yalnız beklenen değeri okumak için).
const oneri = async (pred) => (await q("select oneri_anahtari, sinif, onaylanabilir, eslesme, icerik from stk2_a4_ucret_onerileri()")).find(pred);
const araOneri = (id) => oneri((o) => o.icerik.kaynak === "tanimlar.araProsesler.ucret" && o.icerik.kaynak_anahtar === id);
const tanimSay = async (w = "true") => Number(await d1(`select count(*)::int from stk2_ucret_tanim where ${w}`));
const istekVar = async (istek) => Number(await d1("select count(*)::int from stk2_ucret_istek where istek = $1", [istek]));

// ── ekran yardımcıları ──
const bekle = (s, ms) => s.waitForTimeout(ms);
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1500);
}
const sekmeVar = async (s, k) => { await bekle(s, 500); return (await s.locator(`[data-stk2-sekme="${k}"]`).count()) > 0; };
async function ucretSekme(s) {
  await s.waitForSelector('[data-stk2-sekme="ucret"]', { timeout: 15000 }); await s.locator('[data-stk2-sekme="ucret"]').click();
  await s.waitForSelector("[data-stk2-ucret-toplam]", { timeout: 15000 });
  for (let i = 0; i < 60 && ((await s.locator("text=Öneriler okunuyor").count()) || (await s.locator("[data-stk2-ucret-toplam]").getAttribute("data-stk2-ucret-toplam")) === "0"); i++) await bekle(s, 250);
  await bekle(s, 300);
}
const ileti = async (s) => { const l = s.locator("[data-stk2-ucret-ileti] [data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 700) : ""; };
const iletiTur = async (s) => { const l = s.locator("[data-stk2-ucret-ileti] [data-stk2-ileti]"); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const belirsizKayit = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })("stk2:ucret-belirsiz")) || "null"); } catch (e) { return "OKUNAMADI"; } });
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde, SURUM }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": SURUM },
    body: typeof govde === "string" ? govde : JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde, SURUM });
const satir = (s, a) => s.locator(`[data-stk2-ucret-oneri="${a}"]`);
const alan = async (s, k) => kisa(await s.locator(`[data-stk2-ucret-alan="${k}"]`).innerText(), 300);
const onayKapali = (s) => s.locator('[data-stk2="ucret-onayla"]').isDisabled();
async function panelAc(s, a) {
  await satir(s, a).locator('[data-stk2="ucret-oneri-ac"]').click(); await bekle(s, 600);
  await s.waitForSelector(`[data-stk2-ucret-panel="${a}"]`, { timeout: 5000 });
}
async function doldur(s, { bicim = false, gerekce = "eski kayıttaki ücret ustayla teyit edildi" } = {}) {
  for (const k of ["tutar", "hedef", "kisi", ...(bicim ? ["bicim"] : [])]) { await s.locator(`[data-stk2-ucret-isaret="${k}"]`).check(); await bekle(s, 120); }
  await s.locator("[data-stk2-ucret-gerekce]").fill(gerekce); await bekle(s, 300);
}
// Sonucu bekle: ileti değişene (yeni ileti) ve liste yeniden okunana kadar (sabit bekleme yerine; liste okuması birkaç saniye sürebilir).
async function sonucBekle(s, onceki, enCok = 20000) {
  const t = Date.now();
  while (Date.now() - t < enCok) {
    await bekle(s, 250);
    const m = await ileti(s);
    if (m && m !== onceki && !(await s.locator("text=Öneriler okunuyor").count())) break;
  }
  await bekle(s, 300);
}
const onayla = async (s) => { const o = await ileti(s); await s.locator('[data-stk2="ucret-onayla"]').click(); await sonucBekle(s, o); };
const coz = async (s) => { const o = await ileti(s); await s.locator('[data-stk2="ucret-belirsiz-coz"]').click(); await sonucBekle(s, o); };
// Kapalı grupların satırları çizilmez: sınıfı okumadan önce bütün grupları aç.
async function satirSinif(s, a) {
  for (const g of await s.locator("[data-stk2-ucret-grup]").all()) {
    if (Number(await g.getAttribute("data-stk2-ucret-grup-sayi")) > 0 && !(await g.locator("table").count())) { await g.locator('[data-stk2="ucret-grup-ac"]').click(); await bekle(s, 150); }
  }
  return (await satir(s, a).count()) ? satir(s, a).getAttribute("data-stk2-ucret-sinif") : null;
}
const govdeler = []; const izle = (s, ad) => s.on("request", (r) => { if (/\/rpc\/stk2_ucret_oneri_onayla/.test(r.url())) govdeler.push({ ad, govde: r.postData() }); });

// ════════ Y — YETKİSİZ ERİŞİM: sekme yetkiye göre; doğrudan çağrı sunucuda 42501; hiçbir şey yazılmaz ════════
async function y() {
  console.log("\n── Y — yetkisiz erişim (Okur, Tanimci, Gorucu)");
  const o = await araOneri("ara-e7");
  const govde = (ek = {}) => ({ p: { istek: `y-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, oneri_anahtari: o.oneri_anahtari, gorulen: o.icerik, gerekce: "yetki sınaması", ...ek } });
  const t0 = await tanimSay();
  for (const [ad, sekmeBek, listeBek] of [["Okur", false, "42501"], ["Tanimci", false, "42501"], ["Gorucu", true, "200"]]) {
    const x = await ekranAc(DB, { kullanici: ad, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
    try {
      await modulAc(s);
      const sv = await sekmeVar(s, "ucret");
      const l = await cagir(s, "stk2_ucret_tasima_onerileri", {});
      const lk = l.durum === 200 ? "200" : (/42501/.test(l.govde) ? "42501" : String(l.durum));
      const r = await cagir(s, "stk2_ucret_oneri_onayla", govde());
      let ekran = "";
      if (sv) {
        await ucretSekme(s);
        ekran = `satır ${await satir(s, o.oneri_anahtari).count()} · doğrula düğmesi ${await s.locator('[data-stk2="ucret-oneri-ac"]').count()} · panel ${await s.locator("[data-stk2-ucret-panel]").count()}`;
      }
      const yuk = l.durum === 200 ? JSON.parse(l.govde) : [];
      ok(`Y-${ad} sekme ${sekmeBek ? "görünür" : "görünmez"}; liste ${listeBek === "200" ? "okunur (ücret görme yetkisi)" : "42501"}; doğrudan onay çağrısı 42501 (onay ucret.tanimla + ucret.gor ister); tanım yazılmadı${ad === "Gorucu" ? "; ekranda satır var ama «Doğrula» düğmesi ve panel YOK" : ""}`,
        sv === sekmeBek && lk === listeBek && r.durum !== 200 && /42501/.test(r.govde) && (await tanimSay()) === t0
        && (ad !== "Gorucu" || (/satır 1/.test(ekran) && /düğmesi 0/.test(ekran) && /panel 0/.test(ekran) && Array.isArray(yuk) && yuk.length > 0)),
        `sekme ${sv} · liste ${lk} · onay ${r.durum} ${kisa(r.govde, 120)} · ${ekran}`);
      ok(`Y-${ad}-h sayfa hatası yok`, x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
}

// ════════ G — GÜVENLİ AKIŞ: içerik sunucudan; düğme işaretler + gerekçe olmadan kapalı; tek onay = tek çağrı; görülen içerik aynen gider ════════
async function g() {
  console.log("\n── G — tek öneri doğrulama (Ucretci)");
  const x = await ekranAc(DB, { kullanici: "Ucretci", adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s, "uc1");
  try {
    await modulAc(s); await ucretSekme(s);
    const o = await araOneri("ara-e1");
    const onceki = govdeler.length;
    const grupTek = await s.locator('[data-stk2-ucret-grup="tek_aday"]').getAttribute("data-stk2-ucret-grup-sayi");
    const sunucuTek = (await q("select count(*)::int n from stk2_a4_ucret_onerileri() where sinif = 'tek_aday'"))[0].n;
    ok("G1 sekme açıldı; öneriler sınıfa göre gruplu ve sayılı (tek aday sayısı sunucuyla aynı); kalıcı uyarı var; açılışta HİÇBİR onay çağrısı yok; toplu / çoklu seçim öğesi yok",
      Number(grupTek) === sunucuTek && (await s.locator("[data-stk2-ucret-uyari]").count()) === 1 && govdeler.length === onceki
      && (await s.locator('[data-stk2-ucret] input[type="checkbox"]').count()) === 0 && !/tümünü|hepsini/i.test(await s.locator("[data-stk2-ucret]").innerText()),
      `tek ${grupTek}/${sunucuTek}`);
    await panelAc(s, o.oneri_anahtari);
    const ic = o.icerik;
    const alanlar = { kaynak: await alan(s, "kaynak"), eski: await alan(s, "eski_deger"), hedef: await alan(s, "hedef"), ucret: await alan(s, "birim_ucret"), para: await alan(s, "para_birimi"),
      kapsam: await alan(s, "kapsam"), gec: await alan(s, "gecerlilik"), urun: await alan(s, "urun") };
    ok("G2 panel içeriği sunucunun öneri nesnesinden: eski kaynak (Tanımlar · ara proses ücreti), eski değer 3, hedef «Ara proses: E1 baskı · ara-e1», birim ücret 3 TRY, para birimi TRY, kapsam genel + kişiden bağımsız, geçerlilik sonraki teslimler",
      /Tanımlar · ara proses ücreti/.test(alanlar.kaynak) && alanlar.eski === "3" && alanlar.hedef === `Ara proses: ${ic.proses_ad} · ara-e1` && /^3 TRY$/.test(alanlar.ucret)
      && /^TRY/.test(alanlar.para) && /Genel/.test(alanlar.kapsam) && /kişiden bağımsız/.test(alanlar.kapsam) && /SONRAKİ teslimler/.test(alanlar.gec) && /genel tanım/.test(alanlar.urun),
      JSON.stringify(alanlar));
    const kapali = [await onayKapali(s)];
    for (const k of ["tutar", "hedef", "kisi"]) { await s.locator(`[data-stk2-ucret-isaret="${k}"]`).check(); await bekle(s, 120); kapali.push(await onayKapali(s)); }
    await s.locator("[data-stk2-ucret-gerekce]").fill("   "); await bekle(s, 200); kapali.push(await onayKapali(s));
    await s.locator("[data-stk2-ucret-gerekce]").fill("ara proses ücreti tanımlarda doğrulandı"); await bekle(s, 200); kapali.push(await onayKapali(s));
    ok("G3 onay düğmesi üç işaret ve gerekçe tamamlanana kadar kapalı (yalnız boşluk gerekçe sayılmaz); sonra açık", esit(kapali, [true, true, true, true, true, false]), JSON.stringify(kapali));
    const t0 = await tanimSay(); const n0 = govdeler.length;
    await onayla(s);
    const gidenler = govdeler.slice(n0);
    const p = gidenler.length ? JSON.parse(gidenler[0].govde).p : null;
    const tn = p ? (await q("select kapsam, urun_id, adim_turu, proses_id, trim_scale(birim_ucret)::text b, para_birimi, gerekce, oneri_kaynak from stk2_ucret_tanim where istek = $1", [p.istek]))[0] : null;
    ok("G4 tek tıklama = TEK onay çağrısı; gövde yalnız {istek, oneri_anahtari, gorulen, gerekce}; gorulen sunucunun içerik nesnesiyle BİREBİR aynı; tanım bir kez yazıldı (genel, ara-e1, 3, TRY, gerekçe aynen, kaynak izli); başarı iletisi; belirsiz kayıt temiz",
      gidenler.length === 1 && p && esitJ(Object.keys(p).sort(), ["gerekce", "gorulen", "istek", "oneri_anahtari"]) && esitJ(p.gorulen, ic) && (await tanimSay()) === t0 + 1
      && tn && tn.kapsam === "genel" && tn.urun_id === null && tn.adim_turu === "ara_proses" && tn.proses_id === "ara-e1" && tn.b === "3" && tn.para_birimi === "TRY"
      && tn.gerekce === "ara proses ücreti tanımlarda doğrulandı" && /araProsesler\.ucret:ara-e1$/.test(tn.oneri_kaynak) && (await iletiTur(s)) === "ok" && !(await belirsizKayit(s)),
      `${gidenler.length} çağrı · ${JSON.stringify(tn)} · ${await ileti(s)}`);
    ok("G5 liste sunucudan yeniden okundu: öneri artık «tanım zaten var (aynı)» grubunda, «Doğrula» düğmesi yok; panel kapandı; sıradaki öneri kendiliğinden açılmadı / onaylanmadı",
      (await satirSinif(s, o.oneri_anahtari)) === "tanim_var_ayni" && (await satir(s, o.oneri_anahtari).locator('[data-stk2="ucret-oneri-ac"]').count()) === 0
      && (await s.locator("[data-stk2-ucret-panel]").count()) === 0 && govdeler.length === n0 + 1);
    // Q3 — biçim farkı: ayrı ve açık doğrulama ister; gövdeye bicim_farki_onay: true eklenir; kaynak izine yazılır.
    const ob = await oneri((z) => z.icerik.kaynak === "urun.proses_ucretleri" && z.icerik.urun_id === UI && z.icerik.kaynak_anahtar === " E1  Dikim ");
    await panelAc(s, ob.oneri_anahtari);
    const esl = await alan(s, "eslesme");
    await doldur(s);
    const kapaliB = await onayKapali(s);
    await s.locator('[data-stk2-ucret-isaret="bicim"]').check(); await bekle(s, 200);
    const acikB = !(await onayKapali(s));
    const n1 = govdeler.length;
    await onayla(s);
    const pb = govdeler.length > n1 ? JSON.parse(govdeler[n1].govde).p : null;
    const tb = pb ? (await q("select kapsam, urun_id, proses_id, trim_scale(birim_ucret)::text b, oneri_kaynak from stk2_ucret_tanim where istek = $1", [pb.istek]))[0] : null;
    ok("G6 biçim farkıyla tek aday (Q3): sınıf tek_aday_bicim; panel eşlemeyi «biçim farkı» diye gösterir; üç işaret + gerekçe YETMEZ, biçim doğrulama işareti ayrıca gerekir; gövdede bicim_farki_onay: true + gorulen birebir; tanım ürüne özel (inc-bot, E1 dikim, 7) ve kaynak izi «[biçim farkı kullanıcıca doğrulandı]»",
      ob.sinif === "tek_aday_bicim" && /biçim farkı/.test(esl) && kapaliB && acikB && pb && pb.bicim_farki_onay === true && esitJ(pb.gorulen, ob.icerik)
      && tb && tb.kapsam === "urun" && tb.urun_id === UI && tb.proses_id === PRS && tb.b === "7" && /\[biçim farkı kullanıcıca doğrulandı\]$/.test(tb.oneri_kaynak) && (await iletiTur(s)) === "ok",
      `${ob.sinif} · ${esl} · ${kapaliB}/${acikB} · ${JSON.stringify(tb)}`);
    ok("G7 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ════════ D — DEĞİŞMİŞ ÖNERİ: panel açıkken sunucuda değer / birim / ad değişir → M2422, yazılmaz, liste yenilenir, yeniden görmeden gönderilemez ════════
async function d() {
  console.log("\n── D — değişmiş öneri (Ucretci; değişiklik başka yerden)");
  const x = await ekranAc(DB, { kullanici: "Ucretci", adres: O.TEST_KOK + "test.html" }); const s = x.sayfa; izle(s, "uc1-d");
  try {
    await modulAc(s); await ucretSekme(s);
    // D1 değer: ara-e2 (genel) 4 → 4.5
    let o = await araOneri("ara-e2");
    await panelAc(s, o.oneri_anahtari); await doldur(s);
    await q(`update tanimlar set veri = jsonb_set(veri, '{araProsesler}', (select jsonb_agg(case when a ->> 'id' = 'ara-e2' then jsonb_set(a, '{ucret}', '4.5') else a end)
      from jsonb_array_elements(veri -> 'araProsesler') a)) where id = 'tekil'`);
    let t0 = await tanimSay(); let n0 = govdeler.length;
    await onayla(s);
    let m = await ileti(s);
    const yeni = await araOneri("ara-e2");
    const hucre = kisa(await satir(s, yeni.oneri_anahtari).innerText(), 300);
    ok("D1 panel açıkken eski değer 4 → 4,5 oldu: onay TEK çağrı, sunucu M2422 «ekrandaki öneri … aynı değil»; tanım YAZILMADI; liste yeniden okundu (satırda 4,5), panel kapandı, otomatik yeniden gönderim yok; belirsiz değil",
      govdeler.length === n0 + 1 && (await iletiTur(s)) === "ret" && /M2422/.test(m) && (await tanimSay()) === t0 && /4,5/.test(hucre)
      && (await s.locator("[data-stk2-ucret-panel]").count()) === 0 && !(await belirsizKayit(s)), `${m} · ${hucre}`);
    // D2 ad: yeniden aç (4,5 görünür), işaretle; bu kez ara prosesin ADI değişir → M2422.
    await panelAc(s, yeni.oneri_anahtari);
    const g2 = await alan(s, "birim_ucret");
    await doldur(s);
    await q(`update tanimlar set veri = jsonb_set(veri, '{araProsesler}', (select jsonb_agg(case when a ->> 'id' = 'ara-e2' then jsonb_set(a, '{ad}', '"E1 nakış (yeni ad)"') else a end)
      from jsonb_array_elements(veri -> 'araProsesler') a)) where id = 'tekil'`);
    n0 = govdeler.length;
    await onayla(s);
    m = await ileti(s);
    ok("D2 yeniden açılan panel güncel değeri gösterdi (4,5 TRY); bu kez hedef ara prosesin adı değişti → M2422, yazılmadı, liste yenilendi",
      /^4,5 TRY$/.test(g2) && govdeler.length === n0 + 1 && /M2422/.test(m) && (await tanimSay()) === t0 && (await s.locator("[data-stk2-ucret-panel]").count()) === 0, `${g2} · ${m}`);
    // D3 birim: ekr-bot'un ürüne özel ara-e2 önerisi (2,5) — ürünün birimi değişir → M2422.
    o = await oneri((z) => z.icerik.kaynak === "urun.ek.araProsesUcretleri" && z.icerik.urun_id === UE && z.icerik.kaynak_anahtar === "ara-e2");
    await panelAc(s, o.oneri_anahtari);
    const urunAlan = await alan(s, "urun");
    await doldur(s);
    const birim0 = await d1("select birim from urunler where id = $1", [UE]);
    await q("update urunler set birim = $2 where id = $1", [UE, birim0 === "paket" ? "çift" : "paket"]);
    n0 = govdeler.length;
    await onayla(s);
    m = await ileti(s);
    ok("D3 ürüne özel öneri: panel ürünü ad + kimlik + birimle gösterdi; panel açıkken ürünün birimi değişti → M2422, yazılmadı",
      new RegExp(`· ${UE} · birim: ${birim0}$`).test(urunAlan) && govdeler.length === n0 + 1 && /M2422/.test(m) && (await tanimSay()) === t0, `${urunAlan} · ${m}`);
    // D4 yeni içeriği görerek onay geçer (tek tanım).
    const o4 = await araOneri("ara-e2");
    await panelAc(s, o4.oneri_anahtari);
    const h4 = await alan(s, "hedef");
    await doldur(s);
    n0 = govdeler.length;
    await onayla(s);
    const p4 = JSON.parse(govdeler[n0].govde).p;
    ok("D4 güncel içerik (E1 nakış (yeni ad), 4,5) yeniden görülüp onaylandı: tek çağrı, gorulen güncel nesneyle aynı, tek tanım",
      /E1 nakış \(yeni ad\)/.test(h4) && govdeler.length === n0 + 1 && esitJ(p4.gorulen, o4.icerik) && (await iletiTur(s)) === "ok" && (await tanimSay()) === t0 + 1
      && (await tanimSay("proses_id = 'ara-e2' and kapsam = 'genel'")) === 1, h4);
    ok("D5 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ B — YANIT KAYBI: istek ve yük önce saklanır; onaylar kilitlenir; «Sonucu doğrula» aynı istek + aynı yük; çift tanım yok ════════
async function b() {
  console.log("\n── B — yanıt kaybı ve yenileme (Ucretci)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_ucret_oneri_onayla/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { kullanici: "Ucretci", mudahale, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await modulAc(s); await ucretSekme(s);
    // B1 — sunucu işledi, yanıt kayboldu.
    const o3 = await araOneri("ara-e3");
    await panelAc(s, o3.oneri_anahtari); await doldur(s);
    kip = "kayip"; giden.length = 0; const t0 = await tanimSay();
    await onayla(s);
    const b1 = await belirsizKayit(s);
    const dugmeler = await s.locator('[data-stk2="ucret-oneri-ac"]').all();
    const hepsiKapali = (await Promise.all(dugmeler.map((z) => z.isDisabled()))).every(Boolean);
    ok("B1 yanıt kaybı (sunucu işledi): ileti «sonuç belirsiz»; istek + yük tarayıcıda saklı; sunucuda TEK tanım; bütün «Doğrula» düğmeleri ve onay düğmesi kilitli; belirsiz şeridi görünür",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.istek && giden.length >= 1 && giden.every((z) => z === b1.govde) && (await tanimSay()) === t0 + 1 && hepsiKapali && dugmeler.length > 0
      && (await onayKapali(s)) && (await s.locator(`[data-stk2-ucret-belirsiz="${b1.istek}"]`).count()) === 1, `${await ileti(s)} · düğme ${dugmeler.length}`);
    kip = null; const g1 = giden.length;
    await yenile(s); await modulAc(s); await ucretSekme(s);
    const b2 = await belirsizKayit(s);
    const kilit2 = (await Promise.all((await s.locator('[data-stk2="ucret-oneri-ac"]').all()).map((z) => z.isDisabled()))).every(Boolean);
    ok("B2 sayfa yenilendi: belirsiz kayıt ve şerit duruyor (aynı istek), onaylar hâlâ kilitli; açılışta kendiliğinden gönderim yok", b2 && b2.istek === b1.istek && kilit2
      && (await s.locator(`[data-stk2-ucret-belirsiz="${b1.istek}"]`).count()) === 1 && giden.length === g1, `gönderim ${g1} → ${giden.length}`);
    await coz(s);
    const id1 = await d1("select id from stk2_ucret_tanim where istek = $1", [b1.istek]);
    const m3 = await ileti(s);
    ok("B3 «Sonucu doğrula» AYNI istek + AYNI gövdeyi gönderdi; sunucu ilk sonucu döndürdü (aynı tanım kimliği iletide); tanım sayısı değişmedi (tek tanım); belirsiz temizlendi; öneri «tanım var» grubunda",
      giden.length > g1 && giden.every((z) => z === b1.govde) && (await iletiTur(s)) === "ok" && m3.includes(id1) && (await tanimSay()) === t0 + 1 && !(await belirsizKayit(s))
      && (await satirSinif(s, o3.oneri_anahtari)) === "tanim_var_ayni", m3);
    // B4 — istek ulaşmadı: hiçbir şey yazılmadı; doğrulama aynı istekle BİR KEZ yazar.
    const o4 = await araOneri("ara-e4");
    await panelAc(s, o4.oneri_anahtari); await doldur(s);
    kip = "kes"; giden.length = 0; const t4 = await tanimSay();
    await onayla(s);
    const b4 = await belirsizKayit(s);
    ok("B4 istek ulaşmadı: «sonuç belirsiz»; sunucuda bu istek kimliğiyle kayıt yok, tanım yazılmadı; onaylar kilitli",
      (await iletiTur(s)) === "belirsiz" && b4 && (await istekVar(b4.istek)) === 0 && (await tanimSay()) === t4 && (await onayKapali(s)));
    kip = null; const g4 = giden.length;
    await coz(s);
    ok("B5 «Sonucu doğrula» aynı istek + aynı gövdeyle BİR tanım yazdı; belirsiz temizlendi; ikinci doğrulama / yeni kimlikle gönderim olmadı",
      giden.length > g4 && giden.every((z) => z === b4.govde) && (await iletiTur(s)) === "ok" && (await tanimSay()) === t4 + 1 && (await tanimSay(`istek = '${b4.istek}'`)) === 1 && !(await belirsizKayit(s)),
      await ileti(s));
    // B6 — istek ulaşmadı; sonuç kesinleşmeden BAŞKA bir kullanıcı aynı öneriyi onayladı → doğrulama M2422, çift tanım yok.
    const o8 = await araOneri("ara-e8");
    await panelAc(s, o8.oneri_anahtari); await doldur(s);
    kip = "kes"; giden.length = 0;
    await onayla(s);
    const b6 = await belirsizKayit(s);
    kip = null; const g6 = giden.length;
    await q("select stk2_ucret_oneri_onayla($1::jsonb)", [JSON.stringify({ istek: `baska-${process.pid}`, oneri_anahtari: o8.oneri_anahtari, gorulen: o8.icerik, gerekce: "başka kullanıcı" })]);
    const t6 = await tanimSay();
    await coz(s);
    const m6 = await ileti(s);
    ok("B6 belirsiz onay çözülmeden başka kullanıcı aynı öneriyi onayladı: «Sonucu doğrula» (aynı istek + gövde) M2422 aldı, belirsiz KESİN sonuçla temizlendi; bu öneriden yalnız BİR tanım (diğerininki)",
      b6 && giden.length > g6 && giden.every((z) => z === b6.govde) && (await iletiTur(s)) === "ret" && /M2422/.test(m6) && (await tanimSay()) === t6 && !(await belirsizKayit(s))
      && (await tanimSay("proses_id = 'ara-e8'")) === 1 && (await tanimSay(`istek = '${b6.istek}'`)) === 0, m6);
    // B7 — aynı gövde sonradan yeniden gelirse (ör. ikinci sekme) saklı sonuç; sayı değişmez.
    const n7 = await tanimSay(); const r7 = await cagir(s, "stk2_ucret_oneri_onayla", b1.govde);
    ok("B7 B1'in gövdesi yeniden gelirse (200) saklı sonuç döner; tanım sayısı değişmez", r7.durum === 200 && JSON.parse(r7.govde).id === id1 && (await tanimSay()) === n7, kisa(r7.govde, 120));
    ok("B8 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ İ — İKİ KULLANICI aynı öneriyi onaylar: biri yazar, diğeri açık ret (M2422) ve güncel durum; tek tanım ════════
async function i() {
  console.log("\n── İ — iki kullanıcı (Ucretci + Ucretcik)");
  const x1 = await ekranAc(DB, { kullanici: "Ucretci", adres: O.TEST_KOK + "test.html" }); const s1 = x1.sayfa; izle(s1, "i1");
  const x2 = await ekranAc(DB, { kullanici: "Ucretcik", adres: O.TEST_KOK + "test.html" }); const s2 = x2.sayfa; izle(s2, "i2");
  try {
    for (const s of [s1, s2]) { await modulAc(s); await ucretSekme(s); }
    // İ1 sırayla.
    const o5 = await araOneri("ara-e5");
    for (const s of [s1, s2]) { await panelAc(s, o5.oneri_anahtari); await doldur(s); }
    const t0 = await tanimSay();
    await onayla(s1);
    const ok1 = (await iletiTur(s1)) === "ok";
    await onayla(s2);
    const m2 = await ileti(s2);
    ok("İ1 iki kullanıcı aynı öneriyi açtı; ilki onayladı (tanım yazıldı), ikincinin onayı M2422 açık ret (başka kullanıcı onaylamış olabilir); ikincinin listesi yenilendi (öneri «tanım var»); bu öneriden TEK tanım",
      ok1 && (await iletiTur(s2)) === "ret" && /M2422/.test(m2) && (await tanimSay()) === t0 + 1 && (await tanimSay("proses_id = 'ara-e5'")) === 1
      && (await satirSinif(s2, o5.oneri_anahtari)) === "tanim_var_ayni" && !(await belirsizKayit(s2)), m2);
    // İ2 aynı anda (iki tıklama birlikte).
    const o6 = await araOneri("ara-e6");
    for (const s of [s1, s2]) { await panelAc(s, o6.oneri_anahtari); await doldur(s); }
    const t2 = await tanimSay(); const n0 = govdeler.length;
    await Promise.all([s1.locator('[data-stk2="ucret-onayla"]').click(), s2.locator('[data-stk2="ucret-onayla"]').click()]);
    await sonucBekle(s1, ""); await sonucBekle(s2, "");
    const turler = [await iletiTur(s1), await iletiTur(s2)].sort();
    const retMetni = (await iletiTur(s1)) === "ret" ? await ileti(s1) : await ileti(s2);
    ok("İ2 iki kullanıcı AYNI ANDA onayladı (iki çağrı): biri «ok», diğeri M2422; bu öneriden TEK tanım; iki ekranda da öneri «tanım var»",
      govdeler.length === n0 + 2 && esit(turler, ["ok", "ret"]) && /M2422/.test(retMetni) && (await tanimSay()) === t2 + 1 && (await tanimSay("proses_id = 'ara-e6'")) === 1
      && (await satirSinif(s1, o6.oneri_anahtari)) === "tanim_var_ayni" && (await satirSinif(s2, o6.oneri_anahtari)) === "tanim_var_ayni",
      `${turler} · ${retMetni}`);
    ok("İ3 iki sayfada hata yok", x1.hatalar.length === 0 && x2.hatalar.length === 0, `${x1.hatalar.join(" | ")} ${x2.hatalar.join(" | ")}`);
  } finally { await x1.tarayici.close(); await x1.k.kapat(); await x2.tarayici.close(); await x2.k.kapat(); }
}

// ════════ P — YETKİ DÜZENLEYİCİSİ: dört ayrı ücret anahtarı Yönetici olmayan kullanıcıya verilir / alınır; sunucu denetimi esas ════════
// Kullanıcı (1-E kapanış turu): "Ücret yetkilerini mevcut düzenleyiciye ekle. Görme, tanımlama, ücretsiz doğrulama ve tamamlama ayrı kalsın;
// sunucu denetimleri esas olsun." + "Yönetici dışındaki kullanıcıların bu izinleri yönetebilmesi kapsamın parçası."
const ucretYetki = async (id) => (await q(`select coalesce(k -> 'yetkiler' -> 'ucret', '{}'::jsonb) y from tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k
  where id = 'tekil' and k ->> 'id' = $1`, [id]))[0].y;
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
  for (let i = 0; i < 30 && !(await s.locator(`[data-stk2-yetki-kullanici="${kullaniciAdi}"][data-stk2-yetki^="ucret."]`).count()); i++) await bekle(s, 300);
}
// Kutuyu istenen duruma getir; Tanımlar kaydı sunucuda görünene dek bekle (kutu yalnız tanimlar.kullanicilar[].yetkiler.ucret'i yazar).
async function yetkiKoy(s, ka, id, anahtar, deger) {
  const k = s.locator(`[data-stk2-yetki="ucret.${anahtar}"][data-stk2-yetki-kullanici="${ka}"]`);
  if (deger) await k.check(); else await k.uncheck();
  for (let i = 0; i < 40; i++) { const y = await ucretYetki(id); if (!!y[anahtar] === deger) return true; await bekle(s, 300); }
  return false;
}
async function p() {
  console.log("\n── P — yetki düzenleyicisi: ücret anahtarları (Yönetici olmayan kullanıcı «Yeniucret»)");
  const o7 = await araOneri("ara-e7");
  const onayGovde = () => ({ p: { istek: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, oneri_anahtari: o7.oneri_anahtari, gorulen: o7.icerik, gerekce: "yetki sınaması" } });
  const yon = async (f) => { const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); try { await tanimlarKullanici(x.sayfa, "Yeniucret"); return await f(x.sayfa, x); } finally { await x.tarayici.close(); await x.k.kapat(); } };
  const kendi = async (f) => { const x = await ekranAc(DB, { kullanici: "Yeniucret", adres: O.TEST_KOK + "test.html" }); try { await modulAc(x.sayfa); return await f(x.sayfa, x); } finally { await x.tarayici.close(); await x.k.kapat(); } };
  // P1: düzenleyicide dört ayrı ücret kutusu, başta hepsi boş; yalnız «Ücret görme» işaretlenir → yalnız ucret.gor yazılır.
  const p1 = await yon(async (s, x) => {
    const kutular = await s.locator('[data-stk2-yetki-kullanici="Yeniucret"][data-stk2-yetki^="ucret."]').evaluateAll((l) => l.map((e) => `${e.getAttribute("data-stk2-yetki")}:${e.checked ? 1 : 0}`));
    const bolum = await s.locator("[data-stk2-yetki-ucret-bolum]").count();
    const v = await yetkiKoy(s, "Yeniucret", "u-e1-yeni", "gor", true);
    return { kutular, bolum, v, y: await ucretYetki("u-e1-yeni"), h: x.hatalar.slice() };
  });
  ok("P1 Yönetici düzenleyicide «Ücret (yeni model)» bölümünü ve DÖRT ayrı kutuyu görür (gor, tanimla, ucretsiz_dogrula, tamamla), başta hepsi boş; yalnız «Ücret görme» işaretlendi → kayıtta yalnız ucret.gor = true",
    p1.bolum > 0 && p1.kutular.join(",") === "ucret.gor:0,ucret.tanimla:0,ucret.ucretsiz_dogrula:0,ucret.tamamla:0" && p1.v && esitJ(p1.y, { gor: true }) && p1.h.length === 0,
    `${p1.kutular.join(",")} · ${JSON.stringify(p1.y)} · ${p1.h.join(" | ")}`);
  // P2: yalnız görme → sekme ve liste var, «Doğrula» yok; doğrudan onay çağrısı sunucuda 42501 (kutu değil sunucu karar verir).
  const t0 = await tanimSay();
  const p2 = await kendi(async (s, x) => {
    const sv = await sekmeVar(s, "ucret"); if (sv) await ucretSekme(s);
    const r = await cagir(s, "stk2_ucret_oneri_onayla", onayGovde());
    return { sv, satir: await satir(s, o7.oneri_anahtari).count(), dug: await s.locator('[data-stk2="ucret-oneri-ac"]').count(), r, h: x.hatalar.slice() };
  });
  ok("P2 yalnız «Ücret görme» verilen kullanıcı: sekme ve öneri satırı görünür, «Doğrula» düğmesi yok; doğrudan onay çağrısı 42501 (tanımlama yetkisi yok); tanım yazılmadı",
    p2.sv && p2.satir === 1 && p2.dug === 0 && p2.r.durum !== 200 && /42501/.test(p2.r.govde) && (await tanimSay()) === t0 && p2.h.length === 0,
    `sekme ${p2.sv} satır ${p2.satir} düğme ${p2.dug} · ${p2.r.durum} ${kisa(p2.r.govde, 120)}`);
  // P3: «Ücret tanımlama» da işaretlenir → kullanıcı E1'den ara-e7'yi onaylar (sunucu yetkiyi kabul eder).
  const p3v = await yon(async (s) => ({ v: await yetkiKoy(s, "Yeniucret", "u-e1-yeni", "tanimla", true), y: await ucretYetki("u-e1-yeni") }));
  const p3 = await kendi(async (s, x) => {
    await ucretSekme(s); await panelAc(s, o7.oneri_anahtari); await doldur(s); await onayla(s);
    return { m: await ileti(s), tur: await iletiTur(s), h: x.hatalar.slice() };
  });
  ok("P3 «Ücret tanımlama» eklendi (kayıt: gor + tanimla) → aynı kullanıcı öneriyi ekrandan doğruladı: tek tanım yazıldı, başarı iletisi",
    p3v.v && esitJ(p3v.y, { gor: true, tanimla: true }) && p3.tur === "ok" && (await tanimSay()) === t0 + 1 && p3.h.length === 0,
    `${JSON.stringify(p3v.y)} · ${p3.tur} ${kisa(p3.m, 160)}`);
  // P4: «Ücret görme» kaldırılır, «Ücret tamamlama» eklenir → sekme kaybolur; liste ve onay sunucuda 42501 (tanımlama tek başına yetmez; tamamlama görme sağlamaz).
  const p4v = await yon(async (s) => ({ a: await yetkiKoy(s, "Yeniucret", "u-e1-yeni", "gor", false), b: await yetkiKoy(s, "Yeniucret", "u-e1-yeni", "tamamla", true), y: await ucretYetki("u-e1-yeni") }));
  const t4 = await tanimSay();
  const p4 = await kendi(async (s, x) => {
    const sv = await sekmeVar(s, "ucret");
    const l = await cagir(s, "stk2_ucret_tasima_onerileri", {});
    const r = await cagir(s, "stk2_ucret_oneri_onayla", onayGovde());
    return { sv, l, r, h: x.hatalar.slice() };
  });
  ok("P4 «Ücret görme» kaldırıldı, «Ücret tamamlama» eklendi (kayıt: gor false, tanimla, tamamla): sekme görünmez; öneri listesi 42501, onay 42501 (tanımlama görmesiz yetmez, tamamlama görme sağlamaz); tanım yazılmadı",
    p4v.a && p4v.b && esitJ(p4v.y, { gor: false, tanimla: true, tamamla: true }) && !p4.sv && /42501/.test(p4.l.govde) && /42501/.test(p4.r.govde)
    && (await tanimSay()) === t4 && p4.h.length === 0,
    `${JSON.stringify(p4v.y)} · sekme ${p4.sv} · liste ${p4.l.durum} · onay ${p4.r.durum}`);
  // P5 (E2–E4 son tamamlama): düzenleyici, ücret kutularının Üretim + Cari görüntülemeyi SAĞLAMADIĞINI yazar; Yeniucret'te Üretim var,
  // Cari yok → yalnız «Cari · Görüntüleme» eksik uyarısı. Yalnız bilgi; kayıt değişmez.
  const p5 = await yon(async (s, x) => {
    const not = kisa(await s.locator("[data-stk2-yetki-ucret-not]").first().innerText(), 600);
    const eks = (await s.locator("[data-stk2-yetki-ucret-eksik]").count()) ? kisa(await s.locator("[data-stk2-yetki-ucret-eksik]").first().innerText(), 300) : "";
    return { not, eks, y: await ucretYetki("u-e1-yeni"), h: x.hatalar.slice() };
  });
  ok("P5 düzenleyici açıklaması: ücret kutularına EK olarak Üretim · Görüntüleme ve Cari · Görüntüleme gerekir (yoksa satır / ad / tutar dönmez); Yeniucret'te (Üretim var, Cari yok) yalnız «Cari · Görüntüleme» eksik uyarısı; kayıt değişmedi",
    /Üretim · Görüntüleme ve Cari · Görüntüleme/.test(p5.not) && /hiçbir teslim satırı, kişi adı ya da tutar/.test(p5.not) && /Cari · Görüntüleme/.test(p5.eks) && !/Üretim · Görüntüleme/.test(p5.eks)
    && esitJ(p5.y, { gor: false, tanimla: true, tamamla: true }) && p5.h.length === 0, `${p5.eks} · ${p5.not}`);
}

// ════════ C — ÇEVRİMDIŞI: uygulama kilidi AÇIK (kilit: true). Çevrimdışıyken onay / doğrulama isteği gitmez, yeni kimlik üretilmez;
// önceden belirsiz kalan işlem ve kimliği (localStorage) korunur; bağlantı dönünce «Sonucu doğrula» AYNI istek + AYNI gövde; tek tanım ════════
async function cev() {
  console.log("\n── C — çevrimdışı (Cevrimdisi; uygulamanın çevrimdışı kilidi açık)");
  let kip = null; const giden = [];
  const mudahale = async (s) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_ucret_oneri_onayla/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { kullanici: "Cevrimdisi", mudahale, adres: O.TEST_KOK + "test.html", kilit: true }); const s = x.sayfa;
  const ctx = s.context();
  const kilitVar = async () => (await s.locator("[data-cevrimdisi-kilit]").count()) > 0;
  const kilitBekle = async (var_) => { for (let i = 0; i < 60 && (await kilitVar()) !== var_; i++) await bekle(s, 250); return (await kilitVar()) === var_; };
  // Kilit katmanı fareyi keser; uygulama içinden (katman dışından gelen) bir tıklamayı taklit etmek için düğmenin click()'i doğrudan çağrılır.
  const icTikla = (sec) => s.evaluate((q) => { const b = document.querySelector(q); if (!b) return "yok"; b.click(); return b.disabled ? "kapali" : "acik"; }, sec);
  try {
    await modulAc(s); await ucretSekme(s);
    const o9 = await araOneri("ara-e9");
    const t0 = await tanimSay();
    // C1 — belirsiz kayıt yokken çevrimdışı: panel açık ve dolu, onay denemesi istek göndermez, iz bırakmaz.
    await panelAc(s, o9.oneri_anahtari); await doldur(s);
    const acikOnce = !(await onayKapali(s));
    await ctx.setOffline(true);
    const k1 = await kilitBekle(true);
    await bekle(s, 400);
    const d1x = await icTikla('[data-stk2="ucret-onayla"]');
    await bekle(s, 1500);
    ok("C1 çevrimdışı (belirsiz kayıt yokken): uygulama kilidi indi; E1 «bağlantı yok» şeridi görünür, onay düğmesi kapalı; düğme tetiklense de İSTEK GİTMEDİ, belirsiz kaydı / yeni kimlik oluşmadı, tanım yazılmadı",
      acikOnce && k1 && (await s.locator("[data-stk2-ucret-cevrimdisi]").count()) === 1 && d1x === "kapali" && (await onayKapali(s)) && giden.length === 0
      && !(await belirsizKayit(s)) && (await tanimSay()) === t0, `kilit ${k1} · düğme ${d1x} · istek ${giden.length}`);
    await ctx.setOffline(false);
    const k1b = await kilitBekle(false);
    await bekle(s, 800);
    // C2 — çevrimiçi: aynı panel; bu kez istek sunucuya ulaşmaz (bağlantı kesilir) → belirsiz kayıt (istek + gövde) saklanır, tanım yok.
    const panelVar = (await s.locator(`[data-stk2-ucret-panel="${o9.oneri_anahtari}"]`).count()) === 1;
    if (!panelVar) { await panelAc(s, o9.oneri_anahtari); await doldur(s); }
    kip = "kes"; giden.length = 0;
    await onayla(s);
    kip = null;
    const b2 = await belirsizKayit(s);
    ok("C2 bağlantı döndü (kilit kalktı); onay gönderildi, istek ulaşmadı: «sonuç belirsiz», istek + gövde saklı, sunucuda bu kimlikle kayıt / tanım yok",
      k1b && (await iletiTur(s)) === "belirsiz" && b2 && b2.istek && giden.length >= 1 && giden.every((z) => z === b2.govde) && (await istekVar(b2.istek)) === 0 && (await tanimSay()) === t0,
      `panel korunmuş ${panelVar} · ${await ileti(s)}`);
    // C3 — belirsiz varken çevrimdışı: «Sonucu doğrula» ve «Doğrula» kapalı; tetiklense de istek yok; kayıt ve kimlik aynen duruyor.
    const g3 = giden.length;
    await ctx.setOffline(true);
    const k3 = await kilitBekle(true); await bekle(s, 400);
    const d3 = await icTikla('[data-stk2="ucret-belirsiz-coz"]');
    const d3b = await s.locator('[data-stk2="ucret-oneri-ac"]').evaluateAll((l) => l.map((e) => { e.click(); return e.disabled; }));
    await bekle(s, 1500);
    const b3 = await belirsizKayit(s);
    const serit = (await s.locator("[data-stk2-ucret-cevrimdisi]").count()) ? kisa(await s.locator("[data-stk2-ucret-cevrimdisi]").innerText(), 300) : "";
    ok("C3 belirsiz kayıt varken çevrimdışı: kilit indi; «Sonucu doğrula» ve bütün «Doğrula» düğmeleri kapalı, tetiklense de İSTEK GİTMEDİ; belirsiz kayıt (aynı istek + aynı gövde) korunuyor; şerit saklı kimliği söylüyor",
      k3 && d3 === "kapali" && d3b.length > 0 && d3b.every(Boolean) && giden.length === g3 && b3 && b3.istek === b2.istek && b3.govde === b2.govde && serit.includes(b2.istek)
      && (await tanimSay()) === t0, `çöz ${d3} · doğrula ${d3b.length} · istek ${g3} → ${giden.length} · ${serit}`);
    // C4 — bağlantı döner, sayfa yenilenir: kayıt aynen; açılışta kendiliğinden gönderim yok.
    await ctx.setOffline(false);
    const k4 = await kilitBekle(false);
    await yenile(s); await modulAc(s); await ucretSekme(s);
    const b4 = await belirsizKayit(s);
    ok("C4 bağlantı döndü + sayfa yenilendi: belirsiz kayıt aynen (aynı istek + gövde), şerit görünür; kendiliğinden gönderim YOK; tanım yazılmadı",
      k4 && b4 && b4.istek === b2.istek && b4.govde === b2.govde && (await s.locator(`[data-stk2-ucret-belirsiz="${b2.istek}"]`).count()) === 1 && giden.length === g3 && (await tanimSay()) === t0,
      `istek ${g3} → ${giden.length}`);
    // C5 — «Sonucu doğrula»: aynı istek + aynı gövde; tek tanım (bu kimlikle); yeni kimlikle istek yok.
    await coz(s);
    const istekler = (await q("select istek from stk2_ucret_tanim where proses_id = 'ara-e9'")).map((z) => z.istek);
    ok("C5 «Sonucu doğrula» AYNI istek + AYNI gövdeyi gönderdi; ara-e9 için TEK tanım, istek kimliği saklı kimlik; başka kimlikle tanım / istek yok; belirsiz temizlendi",
      giden.length > g3 && giden.every((z) => z === b2.govde) && (await iletiTur(s)) === "ok" && istekler.length === 1 && istekler[0] === b2.istek
      && (await tanimSay()) === t0 + 1 && !(await belirsizKayit(s)), `${istekler.join(",")} · ${await ileti(s)}`);
    ok("C6 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { kip = null; try { await ctx.setOffline(false); } catch (e) { /* */ } await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ Z — «DOĞRULANAMADI» (1.744.916): ilk onay sunucuda yazıldı, yanıt kayboldu; yetki SONRADAN kaldırıldı ════════
// Kullanıcı (5. tur kabulü sonrası): "ilk işlem yazılmışken yetki kaldırıldığında saklı kayıt korunsun, «kaydedilmedi» denmesin ve yeni kimlikle
// tekrar oluşturulmasın." Yetki Tanımlar kaydından (tanimlar.kullanicilar[].yetkiler.ucret) yönetim bağlantısıyla değiştirilir; sunucu her
// çağrıda güncel kaydı okur. Ekran yenilenmeden önce istemci hâlâ eski yetkiyle düğmeyi gösterir — sınanan tam da bu durumdur.
const ucretAyarla = (id, u) => q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1
  then jsonb_set(e, '{yetkiler,ucret}', $2::jsonb) else e end) from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [id, JSON.stringify(u)]);
async function z() {
  console.log("\n── Z — «Doğrulanamadı»: ilk onay yazıldı, yanıt kayboldu, yetki sonradan kaldırıldı (Dogrucu)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_ucret_oneri_onayla/, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { kullanici: "Dogrucu", mudahale, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  const istekTop = async () => Number(await d1("select count(*)::int from stk2_ucret_istek"));
  try {
    await modulAc(s); await ucretSekme(s);
    const o = await araOneri("ara-e10");
    await panelAc(s, o.oneri_anahtari); await doldur(s);
    const t0 = await tanimSay(), i0 = await istekTop();
    kip = "kayip"; giden.length = 0;
    await onayla(s);
    kip = null;
    const b1 = await belirsizKayit(s);
    const id1 = b1 && b1.istek ? await d1("select id from stk2_ucret_tanim where istek = $1", [b1.istek]) : null;
    ok("Z1 ilk onay sunucuda YAZILDI, yanıt kayboldu: «belirsiz», istek + gövde saklı; bu istek kimliğiyle TEK tanım, istek defterinde TEK kayıt",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.istek && !!id1 && (await tanimSay()) === t0 + 1 && (await istekVar(b1.istek)) === 1 && (await istekTop()) === i0 + 1, `${await ileti(s)} · ${id1}`);
    // Z2 — tanımlama yetkisi kaldırıldı (görme kaldı: sekme açık kalır). Ekran yenilenmedi.
    await ucretAyarla("u-e1-dg", { gor: true });
    const g1 = giden.length;
    await coz(s);
    const m2 = await ileti(s), b2 = await belirsizKayit(s);
    ok("Z2 yetki kaldırıldıktan sonra «Sonucu doğrula»: AYNI istek + AYNI gövde gitti; ileti «Doğrulanamadı … KORUNUYOR», «kaydedilmedi» YOK; saklı kayıt aynen; şerit duruyor; onay / «Doğrula» düğmeleri kilitli; tanım ve istek sayısı değişmedi",
      giden.length > g1 && giden.every((v) => v === b1.govde) && /^Doğrulanamadı/.test(m2) && /KORUNUYOR/.test(m2) && !/kaydedilmedi/i.test(m2) && m2.includes(b1.istek)
      && b2 && b2.istek === b1.istek && b2.govde === b1.govde && (await s.locator(`[data-stk2-ucret-belirsiz="${b1.istek}"]`).count()) === 1
      && (await Promise.all((await s.locator('[data-stk2="ucret-oneri-ac"]').all()).map((v) => v.isDisabled()))).every(Boolean)
      && (await tanimSay()) === t0 + 1 && (await istekTop()) === i0 + 1, m2);
    // Z3 — yenileme: kayıt aynen, kendiliğinden gönderim yok.
    const g3 = giden.length;
    await yenile(s); await modulAc(s); await ucretSekme(s);
    const b3 = await belirsizKayit(s);
    ok("Z3 sayfa yenilendi (tanımlama yetkisi hâlâ yok): saklı kayıt aynen, şerit duruyor; kendiliğinden gönderim YOK",
      b3 && b3.istek === b1.istek && b3.govde === b1.govde && giden.length === g3 && (await s.locator(`[data-stk2-ucret-belirsiz="${b1.istek}"]`).count()) === 1, `gönderim ${g3} → ${giden.length}`);
    // Z4 — bütün ücret yetkileri kaldırıldı + yenileme: sekme görünmez; kayıt SESSİZCE SİLİNMEDİ.
    await ucretAyarla("u-e1-dg", {});
    await yenile(s); await modulAc(s);
    const sekme4 = await sekmeVar(s, "ucret"), b4 = await belirsizKayit(s);
    ok("Z4 bütün ücret yetkileri kaldırıldı, yenilendi: «Ücret önerileri» sekmesi yok; saklı kayıt tarayıcıda AYNEN (sessizce silinmedi); gönderim yok; tanım / istek sayısı aynı",
      !sekme4 && b4 && b4.istek === b1.istek && b4.govde === b1.govde && giden.length === g3 && (await tanimSay()) === t0 + 1 && (await istekTop()) === i0 + 1, `sekme ${sekme4}`);
    // Z5 — yetki geri: aynı kimlikle doğrulanır; tek tanım; yeni kimlik yok.
    await ucretAyarla("u-e1-dg", { tanimla: true, gor: true });
    await yenile(s); await modulAc(s); await ucretSekme(s);
    const g5 = giden.length;
    await coz(s);
    const m5 = await ileti(s);
    const istekler = (await q("select istek from stk2_ucret_tanim where proses_id = 'ara-e10'")).map((v) => v.istek);
    ok("Z5 yetki geri verildi: «Sonucu doğrula» AYNI istek + gövde → ilk sonuç (aynı tanım kimliği); ara-e10 için TEK tanım, istek kimliği saklı kimlik; istek defterinde yeni kayıt yok; belirsiz temizlendi",
      giden.length > g5 && giden.every((v) => v === b1.govde) && (await iletiTur(s)) === "ok" && m5.includes(id1) && istekler.length === 1 && istekler[0] === b1.istek
      && (await tanimSay()) === t0 + 1 && (await istekTop()) === i0 + 1 && !(await belirsizKayit(s)), `${istekler.join(",")} · ${m5}`);
    ok("Z6 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}


// ════════ K — ORTAK CİHAZ: kullanıcı ve firma değişimi (1.744.917; 158-stk2-sahip) ════════
// Kullanıcı: "Belirsiz kayıtları firma ve kullanıcı kimliğiyle ayır. Başkasının kaydının içeriğini gösterme veya onun oturumuyla yeniden
// gönderme; kayıt sahibine dönüldüğünde kayıt korunmuş olsun. Eski sahipsiz kayıtlar otomatik sahiplenilmesin veya silinmesin.
// Firma/kullanıcı değişimini hedefli ekran sınamasıyla ölç." Tek sayfa = tek cihaz: Sahipa → çıkış → Sahipb → çıkış → Sahipa; sonra firma
// seçimi değişir (aynı köprü; başka proje kimliği) ve geri döner. Çıkış / giriş ekrandan (Çıkış yap + giriş formu), sayfa yenilenmeden.
async function kDegisim() {
  console.log("\n── K — ortak cihaz: kullanıcı / firma değişimi (Sahipa, Sahipb; sahipsiz eski kayıt)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/stk2_ucret_oneri_onayla/, async (r) => {
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      return r.fallback();
    });
  };
  const x = await ekranAc(DB, { kullanici: "Sahipa", mudahale, adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  // Bu sayfadan çıkan BÜTÜN yazma / doğrulama istekleri (kimin oturumuyla gittiği yetki başlığından).
  // `tum`: her ücret RPC'si (okuma dahil) — başkasının / eski kaydın kimliği HİÇBİRİNDE geçmemeli. `giden`: yalnız yazma (onay / doğrulama).
  const tum = [];
  s.on("request", (r) => {
    if (!/\/rpc\/stk2_ucret_/.test(r.url())) return;
    const v = { url: r.url(), govde: r.postData() || "" };
    tum.push(v); if (/\/rpc\/stk2_ucret_oneri_onayla/.test(r.url())) giden.push(v);
  });
  const istekTop = async () => Number(await d1("select count(*)::int from stk2_ucret_istek"));
  const REF = "mqdgucoomgqcvhvgixbl", REF2 = "ikincifirmaxyz12";
  const anahtarA = `stk2:ucret-belirsiz@${REF}/sahipa@atolye.local`;
  const ham = (a) => s.evaluate((a) => localStorage.getItem(a), a);
  const uyari = async () => {
    const l = s.locator("[data-stk2-diger-belirsiz]");
    if (!(await l.count())) return { var: false };
    const al = async (n) => Number(await l.getAttribute(n));
    return { var: true, baska: await al("data-stk2-diger-baska"), kul: await al("data-stk2-diger-baska-kullanici"), firma: await al("data-stk2-diger-baska-firma"),
      sahipsiz: await al("data-stk2-diger-sahipsiz"), metin: kisa(await l.innerText(), 400) };
  };
  const govdeIcerir = (v) => s.evaluate((v) => document.body.innerText.includes(v), v);
  const cikisGiris = async (ad) => {
    await s.evaluate(() => { const b = document.querySelector('[title="Çıkış Yap"]'); if (b) b.click(); });
    await bekle(s, 2500);
    const formVar = (await s.locator('input[type="password"]:visible').count()) > 0;
    await girisYap(s, ad); await bekle(s, 1500);
    return formVar;
  };
  // Eski (1.744.916 ve öncesi) biçimde, kimseye bağlanmamış kayıt: çıplak anahtar. İçerik ayırt edici (ekranda görünürse yakalanır).
  const ESKI = { istek: "stk2u-eski-sahipsiz-k0", govde: JSON.stringify({ istek: "stk2u-eski-sahipsiz-k0", oneri_anahtari: "yok", gerekce: "eski" }), etiket: "GİZLİ ESKİ KAYIT ETİKETİ", zaman: 1 };
  try {
    await s.evaluate((v) => localStorage.setItem("stk2:ucret-belirsiz", JSON.stringify(v)), ESKI);
    const eskiHam = await ham("stk2:ucret-belirsiz");
    await modulAc(s); await ucretSekme(s);
    const u1 = await uyari();
    const acikA = !(await s.locator('[data-stk2="ucret-oneri-ac"]').first().isDisabled());
    ok("K1 sahipsiz ESKİ kayıt (çıplak anahtar): ekranda yalnız sayı (sahipsiz 1); içeriği (istek kimliği, etiket) GÖSTERİLMEDİ; şeridi yok; Sahipa'nın onay düğmeleri açık; kayıt yerinde",
      u1.var && u1.sahipsiz === 1 && u1.baska === 0 && !(await govdeIcerir(ESKI.istek)) && !(await govdeIcerir(ESKI.etiket))
      && (await s.locator("[data-stk2-ucret-belirsiz]").count()) === 0 && acikA && (await ham("stk2:ucret-belirsiz")) === eskiHam, u1.metin);
    // K2 — Sahipa'nın onayı sunucuda yazıldı, yanıt kayboldu → KENDİ kovasında belirsiz kayıt.
    const o = await araOneri("ara-e11");
    await panelAc(s, o.oneri_anahtari); await doldur(s);
    const t0 = await tanimSay(), i0 = await istekTop();
    kip = "kayip"; await onayla(s); kip = null;
    const kA = JSON.parse((await ham(anahtarA)) || "null");
    const idA = kA && kA.istek ? await d1("select id from stk2_ucret_tanim where istek = $1", [kA.istek]) : null;
    ok("K2 Sahipa: yanıt kaybı → «belirsiz»; kayıt firma + kullanıcı anahtarında (stk2:ucret-belirsiz@<firma>/sahipa@…); çıplak anahtara YAZILMADI (eski kayıt aynen); sunucuda tek tanım",
      (await iletiTur(s)) === "belirsiz" && kA && kA.istek && !!idA && (await ham("stk2:ucret-belirsiz")) === eskiHam && (await tanimSay()) === t0 + 1 && (await istekTop()) === i0 + 1,
      `${kA && kA.istek} · ${idA}`);
    const hamA = await ham(anahtarA);
    // K3 — aynı cihazda Sahipb: içerik yok, şerit yok, düğmeler açık; Sahipa'nın kaydı ve eski kayıt aynen.
    const g3 = giden.length, t3 = tum.length;
    const form3 = await cikisGiris("Sahipb");
    await modulAc(s); await ucretSekme(s);
    const u3 = await uyari();
    ok("K3 çıkış → Sahipb aynı cihazda: Sahipa'nın kaydının içeriği (istek kimliği) GÖSTERİLMEDİ, şerit yok; bildirim yalnız sayı (başka kullanıcı 1, sahipsiz 1); onay düğmeleri açık; Sahipa'nın kaydı ve eski kayıt aynen; açılışta istek gitmedi",
      form3 && u3.var && u3.kul === 1 && u3.firma === 0 && u3.sahipsiz === 1 && !(await govdeIcerir(kA.istek)) && !(await govdeIcerir(ESKI.istek))
      && (await s.locator("[data-stk2-ucret-belirsiz]").count()) === 0 && !(await s.locator('[data-stk2="ucret-oneri-ac"]').first().isDisabled())
      && (await ham(anahtarA)) === hamA && (await ham("stk2:ucret-belirsiz")) === eskiHam && giden.length === g3, `${JSON.stringify({ form3, u3: { ...u3, metin: 0 }, ist: await govdeIcerir(kA.istek), serit: await s.locator("[data-stk2-ucret-belirsiz]").count(), dugme: await s.locator('[data-stk2="ucret-oneri-ac"]').first().isDisabled(), a: (await ham(anahtarA)) === hamA, e: (await ham("stk2:ucret-belirsiz")) === eskiHam, g: giden.length - g3 })}`);
    // K4 — Sahipb kendi onayını yapar (başkasının kaydı engel değil); hiçbir istek Sahipa'nın / eski kaydın kimliğini taşımaz.
    const o12 = await araOneri("ara-e12");
    await panelAc(s, o12.oneri_anahtari); await doldur(s);
    await onayla(s);
    const bTan = await q("select istek from stk2_ucret_tanim where proses_id = 'ara-e12'");
    const yabanci = tum.slice(t3).filter((v) => v.govde.includes(kA.istek) || v.govde.includes(ESKI.istek));
    ok("K4 Sahipb kendi onayı: «ok», ara-e12 için tek tanım; bu oturumdan giden HİÇBİR istek Sahipa'nın ya da eski kaydın kimliğini taşımadı; Sahipa'nın kaydı ve eski kayıt aynen; ara-e11 hâlâ tek tanım",
      (await iletiTur(s)) === "ok" && bTan.length === 1 && yabanci.length === 0 && (await ham(anahtarA)) === hamA && (await ham("stk2:ucret-belirsiz")) === eskiHam
      && Number(await d1("select count(*)::int from stk2_ucret_tanim where proses_id = 'ara-e11'")) === 1, `${await ileti(s)} · yabancı ${yabanci.length}`);
    // K5 — Sahipa geri döner: kendi kaydı aynen ve şeridi görünür (otomatik gönderim yok).
    const g5 = giden.length;
    const form5 = await cikisGiris("Sahipa");
    await modulAc(s); await ucretSekme(s);
    const u5 = await uyari();
    ok("K5 çıkış → Sahipa geri: kendi kaydı AYNEN (aynı istek + gövde), şeridi görünür; bildirim yalnız sahipsiz 1 (başka 0); kendiliğinden gönderim yok",
      form5 && (await ham(anahtarA)) === hamA && (await s.locator(`[data-stk2-ucret-belirsiz="${kA.istek}"]`).count()) === 1 && u5.var && u5.baska === 0 && u5.sahipsiz === 1
      && giden.length === g5, `${JSON.stringify({ form5, a: (await ham(anahtarA)) === hamA, serit: await s.locator(`[data-stk2-ucret-belirsiz="${kA.istek}"]`).count(), u5: { ...u5, metin: 0 }, g: giden.length - g5, hamA, simdi: await ham(anahtarA) })}`);
    // K6 — firma değişimi (aynı cihaz, aynı kullanıcı; başka proje kimliği): Sahipa'nın kaydı o firmada görünmez / gönderilmez.
    await s.evaluate((r) => { const f = JSON.parse(localStorage.getItem("firma:secim")); localStorage.setItem("firma:secim", JSON.stringify({ ...f, kod: "ikinci", url: `https://${r}.supabase.co` })); }, REF2);
    const g6 = giden.length, t6 = tum.length;
    await yenile(s); await modulAc(s); await ucretSekme(s);
    const u6 = await uyari();
    const f6 = await s.evaluate(() => JSON.parse(localStorage.getItem("firma:secim")).url);
    ok("K6 firma değişti (yeni proje kimliği, aynı kullanıcı): ilk firmanın kaydının içeriği GÖSTERİLMEDİ, şerit yok, gönderim yok; bildirim yalnız sayı (başka firma 1, sahipsiz 1); kayıt aynen",
      f6.includes(REF2) && u6.var && u6.firma === 1 && u6.kul === 0 && u6.sahipsiz === 1 && !(await govdeIcerir(kA.istek)) && (await s.locator("[data-stk2-ucret-belirsiz]").count()) === 0
      && giden.length === g6 && !tum.slice(t6).some((v) => v.govde.includes(kA.istek)) && (await ham(anahtarA)) === hamA && (await ham("stk2:ucret-belirsiz")) === eskiHam, `${f6} · ${u6.metin}`);
    // K7 — ilk firmaya dönüş: kayıt yerinde; «Sonucu doğrula» aynı istek + gövde → ilk sonuç; tek tanım; kayıt temizlenir; eski kayıt yine aynen.
    await s.evaluate((r) => { const f = JSON.parse(localStorage.getItem("firma:secim")); localStorage.setItem("firma:secim", JSON.stringify({ ...f, kod: "nds", url: `https://${r}.supabase.co` })); }, REF);
    await yenile(s); await modulAc(s); await ucretSekme(s);
    const g7 = giden.length;
    const serit7 = await s.locator(`[data-stk2-ucret-belirsiz="${kA.istek}"]`).count();
    await coz(s);
    const m7 = await ileti(s);
    const yeni = giden.slice(g7);
    const istekler = (await q("select istek from stk2_ucret_tanim where proses_id = 'ara-e11'")).map((v) => v.istek);
    ok("K7 ilk firmaya dönüş: şerit yine görünür; «Sonucu doğrula» AYNI istek + gövde → ilk sonuç (aynı tanım); ara-e11 için TEK tanım (saklı kimlik); istek defterinde yeni kayıt yok; Sahipa'nın kaydı temizlendi; eski sahipsiz kayıt AYNEN (silinmedi, sahiplenilmedi)",
      serit7 === 1 && yeni.length > 0 && yeni.every((v) => v.govde === kA.govde) && (await iletiTur(s)) === "ok" && m7.includes(idA)
      && istekler.length === 1 && istekler[0] === kA.istek && (await istekTop()) === i0 + 2 && !(await ham(anahtarA)) && (await ham("stk2:ucret-belirsiz")) === eskiHam, m7);
    ok("K8 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { kip = null; await x.tarayici.close(); await x.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("Y")) await y();
    if (SECIM.includes("G")) await g();
    if (SECIM.includes("D")) await d();
    if (SECIM.includes("B")) await b();
    if (SECIM.includes("I")) await i();
    if (SECIM.includes("P")) await p();
    if (SECIM.includes("C")) await cev();
    if (SECIM.includes("Z")) await z();
    if (SECIM.includes("K")) await kDegisim();
    // Kapanış: öneri onayı eski kaynak alanları değiştirmedi; işçilik / cari / stok tablolarına yazmadı.
    const ara = (await q("select veri -> 'araProsesler' a from tanimlar where id = 'tekil'"))[0].a.filter((z) => /^ara-e/.test(z.id)).map((z) => `${z.id}:${z.ucret}`).join(",");
    const ui = (await q("select proses_ucretleri p from urunler where id = $1", [UI]))[0].p;
    ok("SON eski kaynak alanlar yerinde (yalnız sınamanın kendi değişiklikleri: ara-e2 4,5); işçilik kaydı yazılmadı", (SECIM.includes("D") ? /ara-e1:3,ara-e2:4.5,ara-e3:5/ : /ara-e1:3,ara-e2:4,ara-e3:5/).test(ara)   /* ara-e2 değişikliğini yalnız D grubu yapar */ && esitJ(ui, { " E1  Dikim ": 7 })
      && Number(await d1("select count(*)::int from stk2_iscilik_kayit")) === 0, `${ara} · ${JSON.stringify(ui)}`);
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A4E_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
