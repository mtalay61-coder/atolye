#!/usr/bin/env node
// EKRAN SINAMASI — RENK AÇI FOTOĞRAFLARI (9 Aralık, 1.744.385). Gerçek yerel PostgreSQL (gercek-pg-kopru), uygulama ekrandan.
// Kullanıcı: "1 rengin 5 açısını yandan, üstten, önden v.s. şekilde fotolarını ekleyebilelim" — ayrı tablo, sabit + serbest açı adı,
// kart + katalog. İki veritabanı (ikisi de EKRAN_DB'nin kopyası, sırayla — iki tarayıcı aynı anda açılmaz):
//   A (tablo YOK — urun-renk-gorselleri.sql çalıştırılmamış): kartta düğme "—" + sebep, pencerede "kapalı" kutusu, katalogda not;
//     ana fotoğraf ve kart çalışır; tabloya hiçbir YAZMA isteği gitmez.
//   B (tablo VAR): ekle (sabit sırayla + serbest), aynı ad istemcide durur, 5 sınırı, onaylı sil (+ sunucu arşivi), başka cihaz 5'i
//     doldurmuşken eklemede sunucu reddi (liste yenilenir), ağ hatasında hiçbir şey eklenmez ve bekleyen deftere düşmez, katalogda
//     açı şeridi ve seçilen açının büyük kutuda gösterilmesi; liste isteği görselsiz, görseller yalnız id ile.
//   C (tablo var, 1.744.401 — inceleme #421): YANIT KAYBI. Sunucu işler, yanıt cihaza ulaşmaz; (a) otomatik yeniden deneme ulaşır,
//     (b) bağlantı tamamen gider (doğrulama okuması da düşer), (c) istek sunucuya hiç ulaşmaz. Ekleme ve silme için: ekran iletisi
//     sunucudaki gerçek durumla çelişmez ("kaydedilmedi" yalnız sunucuda kayıt YOKKEN), belirsizde "Sonuç belirsiz"; çift kayıt yok.
// Kullanım: node test/ekran/ekran-renk-aci.js   (EKRAN_DB vars. atolye_ekran; kopyalar ekran_aci_yok / ekran_aci yeniden kurulur)
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { ekranAc, O } = require("./ortak-ekran.js");
const KAYNAK = process.env.EKRAN_DB || "atolye_ekran";
const URUN = "ekr-aci", AD = "Ekran Açı Model";
const KOK = path.join(__dirname, "../..");
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
// SQL dosyası stdin'den verilir: postgres kullanıcısı çalışma ağacındaki dosyayı okuyamayabilir.
const pg = (args, girdi) => execFileSync("sudo", ["-u", "postgres", ...args], girdi === undefined ? { stdio: ["ignore", "pipe", "pipe"] } : { input: girdi }).toString();

// 1×1 PNG (kırmızı): uygulama canvas'ta JPEG'e çevirir. Her eklemede aynı dosya; sunucu görseli karşılaştırmaz.
const PNG = path.join(require("os").tmpdir(), "ekran-renk-aci.png");
fs.writeFileSync(PNG, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64"));

function dbKur(ad, tabloKur) {
  pg(["dropdb", "--if-exists", ad]);
  pg(["createdb", "-T", KAYNAK, ad]);
  if (tabloKur) pg(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", ad], fs.readFileSync(path.join(KOK, "urun-renk-gorselleri.sql"), "utf8"));
}

async function fikstur(db) {
  const { kopruKur } = require("../gercek-pg-kopru.js");
  const f = kopruKur({ veritabani: db });
  await f.sorgu(`insert into public.urunler (id, ad, kategori, birim, olcu_tipi, pasif, surum) values ($1, $2, 'Mamul', 'çift', 'Beden', false, 1) on conflict (id) do nothing`, [URUN, AD]);
  await f.sorgu(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, min_stok, aktif) values ('vry-ekr-aci', $1, public.stk_renk_coz(null, 'Siyah'), public.stk_olcu_coz(null, '40'), 0, true) on conflict (id) do nothing`, [URUN]);
  const renkId = (await f.sorgu(`select renk_id from public.stk_varyant where id = 'vry-ekr-aci'`))[0].renk_id;
  await f.kapat();
  return String(renkId);
}

// RENK_ACI_ASAMA=C gibi: yalnız o aşama(lar) koşar (hata ayıklama); boşsa hepsi.
const ASAMALAR = process.env.RENK_ACI_ASAMA || "ABC";
async function asama(etiket, db, govde, ekMudahale = null) {
  if (!ASAMALAR.includes(etiket[0])) return;
  const istekler = [];
  const e = await ekranAc(db, { mudahale: async (s, k) => {
    s.on("request", (r) => { if (/\/rest\/v1\/urun_renk_gorselleri/.test(r.url())) istekler.push({ y: r.method(), u: decodeURIComponent(r.url().split("/rest/v1/")[1]) }); });
    if (ekMudahale) await ekMudahale(s, k);
  } });
  const { sayfa, k } = e;
  console.log(`\n── ${etiket} · ${await sayfa.evaluate(() => document.title)}`);
  await sayfa.evaluate(() => { window.__supabaseYenidenDenemeMs = []; });
  const kartAc = async () => {
    await O.modulAc(sayfa, "Ürün Stok"); await sayfa.waitForTimeout(800);
    const ara = sayfa.locator('input[placeholder^="Ara: ürün"]:visible').first();
    if (await ara.count()) { await ara.fill("Ekran Açı"); await sayfa.waitForTimeout(500); }
    await sayfa.evaluate((ad) => {
      const el = [...document.querySelectorAll("*")].find((x) => x.getBoundingClientRect().width > 0 && (x.textContent || "").trim() === ad && x.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
    }, AD);
    await sayfa.waitForTimeout(800);
    // "Renkler ve Bedenler" bölümü kapalı gelir: başlığa dokununca stok matrisi (renk satırları) açılır
    if (!(await sayfa.locator("[data-renk-aci-dugme]").count())) await sayfa.locator('text="Renkler ve Bedenler"').first().click().catch(() => {});
    await sayfa.waitForSelector('[data-renk-aci-dugme="Siyah"]', { timeout: 8000 }).catch(() => {});
    await sayfa.waitForTimeout(800);
  };
  const dugme = async () => sayfa.evaluate(() => { const b = document.querySelector('[data-renk-aci-dugme="Siyah"]');
    return b ? { metin: b.textContent.trim(), adet: b.getAttribute("data-renk-aci-adet"), baslik: b.title } : null; });
  const pencereAc = async () => { await sayfa.locator('[data-renk-aci-dugme="Siyah"]').first().click(); await sayfa.waitForSelector("[data-renk-aci-pencere]", { timeout: 5000 }); await sayfa.waitForTimeout(400); };
  const pencere = async () => sayfa.evaluate(() => {
    const p = document.querySelector("[data-renk-aci-pencere]"); if (!p) return null;
    const q = (s) => p.querySelector(s);
    return { kareler: [...p.querySelectorAll("[data-renk-aci-kare]")].map((x) => x.getAttribute("data-renk-aci-kare")),
      kapali: q("[data-renk-aci-kapali]") ? q("[data-renk-aci-kapali]").textContent.trim() : "",
      ekle: !!q("[data-renk-aci-ekle]"), dolu: !!q("[data-renk-aci-dolu]"),
      secim: q("[data-renk-aci-secim]") ? q("[data-renk-aci-secim]").value : "",
      secenekler: q("[data-renk-aci-secim]") ? [...q("[data-renk-aci-secim]").options].map((o) => o.value) : [],
      hata: q("[data-renk-aci-hata]") ? q("[data-renk-aci-hata]").textContent.trim() : "",
      bilgi: q("[data-renk-aci-bilgi]") ? q("[data-renk-aci-bilgi]").textContent.trim() : "" };
  });
  const ekle = async (secim, serbest) => {
    if (secim) await sayfa.locator("[data-renk-aci-secim]").selectOption(secim);
    if (serbest !== undefined) await sayfa.locator("[data-renk-aci-serbest]").fill(serbest);
    await sayfa.locator('[data-renk-aci-dosya="galeri"]').setInputFiles(PNG);
    for (let i = 0; i < 30; i++) { if (!(await sayfa.locator("[data-renk-aci-mesgul]").count())) break; await sayfa.waitForTimeout(200); }
    await sayfa.waitForTimeout(400);
  };
  // Kart ayrı sekmede açık: önce kartı kapatıp listeye dön, sonra Katalog görünümü ve ürün kartı (detay)
  const katalogAc = async () => {
    await sayfa.locator('button:has-text("Kapat"):visible').first().click().catch(() => {}); await sayfa.waitForTimeout(500);
    await O.modulAc(sayfa, "Ürün Stok"); await sayfa.waitForTimeout(600);
    await sayfa.locator('button:has-text("Katalog"):visible').first().click(); await sayfa.waitForTimeout(600);
    await sayfa.locator(`button:has-text("${AD}"):visible`).first().click();
  };
  const sunucu = async () => (await k.sorgu(`select aci, renk_id, renk, sira from public.urun_renk_gorselleri where urun_id = $1 order by sira, olusturuldu`, [URUN]));
  const ctx = { sayfa, k, kartAc, katalogAc, dugme, pencereAc, pencere, ekle, sunucu, istekler };
  try { await govde(ctx); }
  catch (h) { await sayfa.screenshot({ path: path.join(require("os").tmpdir(), `ekran-renk-aci-${etiket[0]}-hata.png`) }).catch(() => {}); throw h; }
  finally { await e.tarayici.close(); await k.kapat(); }
  if (e.hatalar.length) { console.log("  sayfa hataları:", e.hatalar); kalan += 1; }
}

(async () => {
  // ── A: tablo yok ──
  dbKur("ekran_aci_yok", false);
  await fikstur("ekran_aci_yok");
  await asama("A · tablo yok", "ekran_aci_yok", async (c) => {
    await c.kartAc();
    const d = await c.dugme();
    k_("A1 kart düğmesi", d && { metin: d.metin, sebepte: /tablosu yok/.test(d.baslik) }, { metin: "—", sebepte: true });
    await c.pencereAc();
    const p = await c.pencere();
    k_("A2 pencere: kapalı kutusu + yalnız ana kare, ekleme yok", { kapali: /urun-renk-gorselleri\.sql/.test(p.kapali), kareler: p.kareler, ekle: p.ekle }, { kapali: true, kareler: ["ana"], ekle: false });
    await c.sayfa.locator("[data-renk-aci-kapat]").click(); await c.sayfa.waitForTimeout(300);
    await c.katalogAc(); await c.sayfa.waitForTimeout(900);
    k_("A3 katalog: büyük kutu var + 'kapalı' notu, şerit yok", await c.sayfa.evaluate(() => ({
      kutu: !!document.querySelector("[data-katalog-buyuk-gorsel]"), not: !!document.querySelector('[data-katalog-aci-kapali="kapali"]'),
      serit: !!document.querySelector("[data-katalog-aci-serit]") })), { kutu: true, not: true, serit: false });
    k_("A4 tabloya yazma isteği", c.istekler.filter((x) => x.y !== "GET").length, 0);
  });

  // ── B: tablo var ──
  dbKur("ekran_aci", true);
  const renkId = await fikstur("ekran_aci");
  await asama("B · tablo var", "ekran_aci", async (c) => {
    await c.kartAc();
    k_("B0 kart düğmesi", (await c.dugme()).metin, "0/5");
    await c.pencereAc();
    const p0 = await c.pencere();
    k_("B0 seçenekler (sabit 5 + Diğer), önerilen ilk boş", { s: p0.secenekler, secim: p0.secim }, { s: ["Önden", "Yandan", "Arkadan", "Üstten", "Alttan", "__diger"], secim: "Önden" });
    await c.ekle();
    const s1 = await c.sunucu();
    k_("B1 Önden → sunucu (renk_id ile)", s1, [{ aci: "Önden", renk_id: renkId, renk: "Siyah", sira: 0 }]);
    const p1 = await c.pencere();
    k_("B1 ekran: kare + bilgi", { kareler: p1.kareler, bilgi: /sunucuya kaydedildi/.test(p1.bilgi), secim: p1.secim }, { kareler: ["ana", "Önden"], bilgi: true, secim: "Yandan" });
    // aynı ad, büyük harfle serbest — istemci durdurur, istek gitmez
    const postOnce = c.istekler.filter((x) => x.y === "POST").length;
    await c.ekle("__diger", "ÖNDEN");
    k_("B2 aynı ad (ÖNDEN) → istemci hatası, POST yok", { hata: (await c.pencere()).hata, post: c.istekler.filter((x) => x.y === "POST").length - postOnce },
      { hata: "Bu renkte aynı adlı bir açı zaten var — başka bir ad seçin.", post: 0 });
    await c.ekle("Yandan"); await c.ekle("Arkadan"); await c.ekle("Üstten");
    await c.ekle("__diger", "Taban");
    const p3 = await c.pencere();
    k_("B3 5 açı → sunucu", (await c.sunucu()).map((x) => x.aci), ["Önden", "Yandan", "Arkadan", "Üstten", "Taban"]);
    k_("B3 5 açı → ekran (ekleme kapalı, 'dolu' notu)", { kareler: p3.kareler, ekle: p3.ekle, dolu: p3.dolu }, { kareler: ["ana", "Önden", "Yandan", "Arkadan", "Üstten", "Taban"], ekle: false, dolu: true });
    k_("B3 düğme", (await c.dugme()).metin, "5/5");
    // onaylı sil
    await c.sayfa.locator('[data-renk-aci-sil="Arkadan"]').click(); await c.sayfa.waitForTimeout(200);
    k_("B4 ilk dokunuş yalnız sorar (sunucu 5)", (await c.sunucu()).length, 5);
    await c.sayfa.locator('[data-renk-aci-sil="onay"]').click(); await c.sayfa.waitForTimeout(900);
    { const ph = await c.pencere(); if (ph.hata) console.log("    B4 ekrandaki hata:", ph.hata); }
    k_("B4 ikinci dokunuş → sunucu", (await c.sunucu()).map((x) => x.aci), ["Önden", "Yandan", "Üstten", "Taban"]);
    k_("B4 ekran", (await c.pencere()).kareler, ["ana", "Önden", "Yandan", "Üstten", "Taban"]);
    k_("B4 sunucu silme arşivi", (await c.k.sorgu(`select count(*)::int as n from public.silinen_arsiv where tablo = 'urun_renk_gorselleri' and veri ->> 'aci' = 'Arkadan'`))[0].n, 1);
    // başka cihaz bu arada 5'i doldurur
    await c.k.sorgu(`insert into public.urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, sira, gorsel) values ('urg-baska', $1, $2, 'Siyah', 'Baska Cihaz', 9, 'data:image/jpeg;base64,AA')`, [URUN, renkId]);
    await c.ekle("__diger", "Detay");
    const p5 = await c.pencere();
    k_("B5 sunucu reddi (5 dolu) → hata metni", /en fazla 5 açı/.test(p5.hata), true);
    k_("B5 'Detay' eklenmedi, liste yenilendi (başka cihazın açısı göründü)", { sunucu: (await c.sunucu()).map((x) => x.aci), ekran: p5.kareler },
      { sunucu: ["Önden", "Yandan", "Üstten", "Taban", "Baska Cihaz"], ekran: ["ana", "Önden", "Yandan", "Üstten", "Taban", "Baska Cihaz"] });
    await c.sayfa.locator('[data-renk-aci-sil="Baska Cihaz"]').click(); await c.sayfa.waitForTimeout(200);
    await c.sayfa.locator('[data-renk-aci-sil="onay"]').click(); await c.sayfa.waitForTimeout(900);
    // ağ hatası: POST düşer
    await c.sayfa.route("**/rest/v1/urun_renk_gorselleri*", (r) => (r.request().method() === "POST" ? r.abort("failed") : r.fallback()));
    await c.ekle("__diger", "Detay");
    const p6 = await c.pencere();
    // 401: istek sunucuya ULAŞMADI, doğrulama okuması ulaştı → "kaydedilmedi" artık sunucudan doğrulanmış bir sonuç
    k_("B6 ağ hatası → doğrulanmış 'kaydedilmedi', ekranda yok, sunucuda yok", { hata: p6.hata, ekranda: p6.kareler.includes("Detay"), sunucu: (await c.sunucu()).map((x) => x.aci) },
      { hata: '"Detay" sunucuya ulaşmadı — sunucuda bu kayıt yok (doğrulandı), kaydedilmedi. Bağlantıyı kontrol edip yeniden deneyin.', ekranda: false, sunucu: ["Önden", "Yandan", "Üstten", "Taban"] });
    k_("B6 bekleyen yazma defterinde bu tablo yok", await c.sayfa.evaluate(() => { try { return JSON.stringify(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")).includes("urun_renk_gorselleri"); } catch (e) { return "okunamadı"; } }), false);
    await c.sayfa.unroute("**/rest/v1/urun_renk_gorselleri*");
    await c.sayfa.locator("[data-renk-aci-kapat]").click(); await c.sayfa.waitForTimeout(300);
    // katalog
    await c.katalogAc(); await c.sayfa.waitForTimeout(1200);
    k_("B7 katalog şeridi", await c.sayfa.evaluate(() => [...document.querySelectorAll("[data-katalog-aci]")].map((x) => x.getAttribute("data-katalog-aci"))),
      ["Ana", "Önden", "Yandan", "Üstten", "Taban"]);
    await c.sayfa.locator('[data-katalog-aci="Yandan"]').click(); await c.sayfa.waitForTimeout(500);
    const yandan = (await c.k.sorgu(`select gorsel from public.urun_renk_gorselleri where urun_id = $1 and aci = 'Yandan'`, [URUN]))[0].gorsel;
    k_("B7 Yandan seçilince büyük kutu o görsel", await c.sayfa.evaluate((g) => { const k = document.querySelector("[data-katalog-buyuk-gorsel]");
      return { aci: k.getAttribute("data-katalog-buyuk-gorsel"), ayni: !!k.querySelector("img") && k.querySelector("img").src === g }; }, yandan), { aci: "Yandan", ayni: true });
    // istek biçimi: liste görselsiz, görsel yalnız id ile
    const get = c.istekler.filter((x) => x.y === "GET");
    k_("B8 liste istekleri görsel sütunu içermez", get.filter((x) => /urun_id=eq\./.test(x.u)).every((x) => !/select=[^&]*\bgorsel\b/.test(x.u.split("?")[1] || "")), true);
    k_("B8 görsel istekleri yalnız id=in", get.filter((x) => /select=id,gorsel/.test(x.u)).every((x) => /&id=in\.\(/.test(x.u)), true);
    console.log("    istek özeti:", JSON.stringify(c.istekler.reduce((m, x) => { const t = `${x.y} ${/select=id,gorsel/.test(x.u) ? "görsel" : /urun_id=eq/.test(x.u) ? "liste" : x.y === "GET" ? "doğrulama" : "yazma"}`; m[t] = (m[t] || 0) + 1; return m; }, {})));
  });

  // ── C: yanıt kaybı (401) ──
  dbKur("ekran_aci_kayip", true);
  await fikstur("ekran_aci_kayip");
  // mod: { y: "POST" | "DELETE", tur: "kayip" (sunucu işler, yanıt düşer, sonrası serbest) | "kesinti" (sunucu işler, sonra bu tabloya
  // giden HER istek düşer — doğrulama okuması dahil) | "ulasmadi" (yalnız bu yazma düşer, sunucu işlemez) }
  let mod = null; const yol = [];
  await asama("C · yanıt kaybı", "ekran_aci_kayip", async (c) => {
    const yanitSure = async () => { for (let i = 0; i < 60; i++) { if (!(await c.sayfa.locator("[data-renk-aci-mesgul]").count())) break; await c.sayfa.waitForTimeout(200); } await c.sayfa.waitForTimeout(400); };
    const sil = async (aci) => { await c.sayfa.locator(`[data-renk-aci-sil="${aci}"]`).click(); await c.sayfa.waitForTimeout(200);
      await c.sayfa.locator('[data-renk-aci-sil="onay"]').click(); await yanitSure(); };
    const yeniden = async () => { await c.sayfa.locator("[data-renk-aci-kapat]").click(); await c.sayfa.waitForTimeout(300); await c.pencereAc(); await c.sayfa.waitForTimeout(800); };
    const sayisi = async (aci) => (await c.k.sorgu(`select count(*)::int n from public.urun_renk_gorselleri where urun_id = $1 and aci = $2`, [URUN, aci]))[0].n;
    // gerçek uygulamadaki gibi otomatik yeniden deneme AÇIK (aralıklar kısa); "kesinti"de denemelerin hepsi düşer
    await c.sayfa.evaluate(() => { window.__supabaseYenidenDenemeMs = [30, 30, 30]; });
    await c.kartAc(); await c.pencereAc();
    await c.ekle("Önden");
    mod = { y: "POST", tur: "kayip" }; await c.ekle("Yandan"); mod = null;
    let p = await c.pencere();
    k_("C1 ekleme, yanıt kaybı + yeniden deneme ulaşır → kaydedildi (doğrulandı), tek satır", { bilgi: /doğrulandı/.test(p.bilgi), hata: p.hata, ekranda: p.kareler.includes("Yandan"), sunucu: await sayisi("Yandan") },
      { bilgi: true, hata: "", ekranda: true, sunucu: 1 });
    mod = { y: "POST", tur: "kesinti" }; await c.ekle("Arkadan"); p = await c.pencere(); mod = null;
    if (process.env.GORUNTU_DIZIN) await c.sayfa.screenshot({ path: path.join(process.env.GORUNTU_DIZIN, "ekran-C2-sonuc-belirsiz.png") });
    k_("C2 ekleme, yanıt kaybı + bağlantı yok → 'Sonuç belirsiz' (sunucuda kayıtlı), 'kaydedilmedi' DENMEZ", { belirsiz: /^Sonuç belirsiz/.test(p.hata), kaydedilmedi: /kaydedilmedi/.test(p.hata), sunucu: await sayisi("Arkadan") },
      { belirsiz: true, kaydedilmedi: false, sunucu: 1 });
    await yeniden();
    k_("C2 pencere yeniden açılınca liste sunucudan: Arkadan görünür", (await c.pencere()).kareler.includes("Arkadan"), true);
    // kullanıcı belirsizden sonra aynı açıyı yeniden eklerse çift kayıt olmaz (urg_tek_aci); burada ekran zaten gösteriyor → istemci durdurur
    await c.ekle("__diger", "Arkadan");
    k_("C3 aynı açı yeniden → ikinci satır yok", await sayisi("Arkadan"), 1);
    mod = { y: "POST", tur: "ulasmadi" }; await c.ekle("Üstten"); p = await c.pencere(); mod = null;
    k_("C4 ekleme sunucuya ulaşmadı, doğrulama ulaştı → 'kaydedilmedi (doğrulandı)'", { metin: /sunucuda bu kayıt yok \(doğrulandı\), kaydedilmedi/.test(p.hata), sunucu: await sayisi("Üstten"), ekranda: p.kareler.includes("Üstten") },
      { metin: true, sunucu: 0, ekranda: false });
    mod = { y: "DELETE", tur: "kayip" }; await sil("Yandan"); p = await c.pencere(); mod = null;
    k_("C5 silme, yanıt kaybı + yeniden deneme ulaşır → bilgi (hata değil), ekrandan kalktı, sunucuda yok", { hata: p.hata, bilgi: /sunucuda artık yok|doğrulandı/.test(p.bilgi), ekranda: p.kareler.includes("Yandan"), sunucu: await sayisi("Yandan") },
      { hata: "", bilgi: true, ekranda: false, sunucu: 0 });
    mod = { y: "DELETE", tur: "kesinti" }; await sil("Arkadan"); p = await c.pencere(); mod = null;
    k_("C6 silme, yanıt kaybı + bağlantı yok → 'Sonuç belirsiz' (sunucuda silinmiş), 'silinmedi / kaydedilmedi' DENMEZ", { belirsiz: /^Sonuç belirsiz/.test(p.hata), kesin: /kaydedilmedi|silinmedi|duruyor/.test(p.hata), sunucu: await sayisi("Arkadan") },
      { belirsiz: true, kesin: false, sunucu: 0 });
    await yeniden();
    k_("C6 pencere yeniden açılınca: Arkadan yok", (await c.pencere()).kareler.includes("Arkadan"), false);
    mod = { y: "DELETE", tur: "ulasmadi" }; await sil("Önden"); p = await c.pencere(); mod = null;
    k_("C7 silme sunucuya ulaşmadı, doğrulama ulaştı → 'sunucuda duruyor (doğrulandı)', kare yerinde", { metin: /sunucuda duruyor \(doğrulandı\)/.test(p.hata), ekranda: p.kareler.includes("Önden"), sunucu: await sayisi("Önden") },
      { metin: true, ekranda: true, sunucu: 1 });
    k_("C8 bekleyen yazma defterinde bu tablo yok", await c.sayfa.evaluate(() => { try { return String(localStorage.getItem("bekleyen:yazma") || "").includes("urun_renk_gorselleri"); } catch (e) { return "okunamadı"; } }), false);
    console.log("    yanıt kaybı yolu:", JSON.stringify(yol));
  }, async (s, k) => {
    await s.route("**/rest/v1/urun_renk_gorselleri*", async (r) => {
      const q = r.request();
      if (!mod) return r.fallback();
      if (mod.islendi) { yol.push(`${q.method()} düştü`); return r.abort("failed"); }   // kesinti: sonraki her istek (okuma dahil) düşer
      if (q.method() !== mod.y) return r.fallback();
      // ulaşmadı: bu türdeki HER yazma (otomatik yeniden denemeler dahil) düşer, sunucu hiç işlemez; doğrulama okuması (GET) geçer
      if (mod.tur === "ulasmadi") { yol.push(`${q.method()} ulaşmadı`); return r.abort("failed"); }
      const sahte = { url: () => q.url(), method: () => q.method(), headers: () => q.headers(), postData: () => q.postData() };
      const bir = await k.__yanitla(sahte);
      yol.push(`${q.method()} sunucu ${bir.status}, yanıt düştü`);
      if (mod.tur === "kesinti") mod.islendi = true; else mod = null;
      return r.abort("connectionreset");
    });
  });

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((h) => { console.error("HATA", h); process.exit(3); });
