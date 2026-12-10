#!/usr/bin/env node
// EKRAN · 435 → 436 GERİ DÖNÜŞÜNDE SONUCU BELİRSİZ AÇI İSTEKLERİ (10 Aralık). Kullanıcı: "Bekleyen yazma defterine kaydedilmemesi, açı
// işleminin sunucuda hâlâ sürmediğini kanıtlamaz. Geri dönüşte sonucu belirsiz isteklerin durumunu da ölç."
// Gerçek yerel PostgreSQL (gercek-pg-kopru), urun-renk-gorselleri.sql + 199 kurulu. Sıra:
//   E1  435'te açı EKLEME: ilk POST sunucuya ulaşır, satır kuralının danışma kilidinde BEKLER (ayrı oturum kilidi tutar), yanıtı cihaza
//       düşer → ekran "sonuç belirsiz". E2 aynı anda açı SİLME: ilk DELETE satır kilidinde bekler → "sonuç belirsiz".
//       Ölçülür: bekleyen yazma defterinde bu tablo YOK, ama sunucuda iki istek HÂLÂ bekliyor (pg_locks).
//   G   435 sayfası kapanır (cihazın güncellemede sayfayı bırakması; köprüdeki istekler sunucuda SÜRER) ve 436 paketi açılır. Not: yeni
//       tarayıcı bağlamı — yerel depo taşınmaz; açı durumu zaten yalnız 435'in BELLEĞİNDE (defterde değil), ölçümü etkilemez.
//       Ölçülür: 436 açılırken iki istek sunucuda hâlâ bekliyor; 436 ekranında açı arayüzü yok.
//   B   Kilitler bırakılır → geciken istekler sunucuda TAMAMLANIR (cihaz artık 436'da). Ölçülür: sunucu satırları + silinen arşivi;
//       436 bunları göstermez, hiçbir bildirim yapmaz (açı kodunu içermez).
//   Y   YALNIZ YEREL PAKET KARŞILAŞTIRMASI: 435 paketi yeniden açılır. GERÇEK YAYINDA 436'dan 435'e OTOMATİK DÖNÜLMEZ
//       (435 < 436); bu adım yalnız sunucudaki son durumun 435 koduyla nasıl göründüğünü ölçer.
// Kullanım (önce iki test paketi: brl ve 436 ağacında cd test && node derle.js && node paket-test.js):
//   HTML_436=<436 ağacı>/test/test.html NODE_PATH=… PW_CHROMIUM=… KOPRU_PG=… node test/inceleme/birlesik-435/ekran-geri-donus-belirsiz.js
"use strict";
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const KOK = path.resolve(__dirname, "../../..");
const { ekranAc, girisYap, O } = require(path.join(KOK, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
// 10 Aralık (birleşik son aday 467 / 468): betik genelleştirildi. HTML_ADAY (vars. bu ağacın test/test.html'i) ve HTML_GERI (eski adı
// HTML_436) test paketleri; sürüm numaraları paketin içindeki SURUM'dan okunur, iletilerde ve denetimlerde onlar kullanılır.
const HTML_435 = process.env.HTML_ADAY || path.join(KOK, "test/test.html");
const HTML_436 = process.env.HTML_GERI || process.env.HTML_436;
if (!HTML_436 || !fs.existsSync(HTML_436)) { console.error("HTML_GERI (geri dönüş ağacının test/test.html'i; eski adı HTML_436) gerekli"); process.exit(2); }
const paketSurumu = (f) => (fs.readFileSync(f, "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const ADAY = paketSurumu(HTML_435), GERI = paketSurumu(HTML_436);
const A = ADAY.split(".").pop(), G = GERI.split(".").pop();   // iletilerde kısa numara (ör. 467 / 468)
const KAYNAK = process.env.EKRAN_DB || "atolye_ekran", DB = "e435_geri_donus";
const URUN = "ekr-aci", AD = "Ekran Açı Model";
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const pg = (args, girdi) => execFileSync("sudo", ["-u", "postgres", ...args], girdi === undefined ? { stdio: ["ignore", "pipe", "pipe"] } : { input: girdi }).toString();
const PNG = path.join(require("os").tmpdir(), "ekran-geri-donus-aci.png");
fs.writeFileSync(PNG, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64"));

async function q(sql, prm) { const c = new Client({ host: "localhost", user: "postgres", database: DB }); await c.connect();
  try { return (await c.query(sql, prm)).rows; } finally { await c.end(); } }
const kilitTut = async (sql, prm) => {
  const h = new Client({ host: "localhost", user: "postgres", database: DB }); await h.connect(); await h.query("begin"); await h.query(sql, prm);
  return { birak: async (son = "rollback") => { await h.query(son); await h.end(); } };
};
const sunucu = async () => (await q(`select aci from public.urun_renk_gorselleri where urun_id = $1 order by sira, olusturuldu`, [URUN])).map((x) => x.aci);
const arsiv = async (aci) => (await q(`select count(*)::int n from public.silinen_arsiv where tablo = 'urun_renk_gorselleri' and veri->>'aci' = $1`, [aci]).catch(() => [{ n: "ölçülemedi" }]))[0].n;
const bekleyenler = async () => (await q(`select
  (select count(*)::int from pg_locks where locktype = 'advisory' and not granted) ekleme,
  (select count(*)::int from pg_locks where locktype in ('transactionid', 'tuple') and not granted) silme`))[0];

(async () => {
  pg(["dropdb", "--if-exists", DB]); pg(["createdb", "-T", KAYNAK, DB]);
  // 196 bu şablonda kurulamaz (atolye_ekran eski şema: 196 önkoşulu yok); 199 tek başına kurulur ve açı akışıyla ortak nesnesi yoktur.
  // EK_SQL (":" ile ayrılmış, depo köküne göre; 10 Aralık): 196'nın kurulabildiği şablonda (EKRAN_DB=zincir_3369_g_s3) renk + 196 + 199
  // BİRLİKTE kuruluyken aynı ölçüm. Renk tablosundan sonra, 199'dan önce kurulur (canlı sıra: 196 canlıda, 199 sonra). Boşsa eskisi gibi.
  const ekSql = (process.env.EK_SQL || "").split(":").filter(Boolean);
  for (const f of ["urun-renk-gorselleri.sql", ...ekSql, "stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql"])
    pg(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB], fs.readFileSync(path.join(KOK, f), "utf8"));
  console.log(`veritabanı ${DB} (şablon ${KAYNAK}) + urun-renk-gorselleri${ekSql.map((f) => ` + ${path.basename(f)}`).join("")} + 199`);
  { const { kopruKur } = require(path.join(KOK, "test/gercek-pg-kopru.js")); const f = kopruKur({ veritabani: DB });
    await f.sorgu(`insert into public.urunler (id, ad, kategori, birim, olcu_tipi, pasif, surum) values ($1, $2, 'Mamul', 'çift', 'Beden', false, 1) on conflict (id) do nothing`, [URUN, AD]);
    await f.sorgu(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, min_stok, aktif) values ('vry-ekr-aci', $1, public.stk_renk_coz(null, 'Siyah'), public.stk_olcu_coz(null, '40'), 0, true) on conflict (id) do nothing`, [URUN]);
    await f.kapat(); }

  // Her yöntemin (POST / DELETE) İLK isteği köprüye ulaşır ve sunucuda kilitte bekler; yanıtı cihaza düşer. Sonraki denemeler düşer.
  const mod = {}; const yol = [];
  let e = await ekranAc(DB, { mudahale: async (s, k) => {
    await s.route("**/rest/v1/urun_renk_gorselleri*", async (r) => {
      const istek = r.request(); const m = mod[istek.method()];
      if (!m) return r.fallback();
      if (!m.arka) {
        const sahte = { url: () => istek.url(), method: () => istek.method(), headers: () => istek.headers(), postData: () => istek.postData() };
        m.arka = k.__yanitla(sahte).then((b) => { yol.push(`${istek.method()} (ilk) sunucuda tamamlandı ${b.status}`); return b; });
        yol.push(`${istek.method()} (ilk) sunucuya ulaştı, kilitte bekliyor; yanıt cihaza düştü`);
        return r.abort("connectionreset");
      }
      yol.push(`${istek.method()} yeniden deneme düştü`); return r.abort("failed");
    });
  } });
  let S = e.sayfa; const acilanlar = [e];
  const bekle = async (kosul, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return true; await S.waitForTimeout(150); } return false; };
  const kartAc = async () => {
    // Açık kart ayrı sekmede: önce kapatılır (yoksa menü görünmez)
    for (let i = 0; i < 3 && !(await S.locator('[data-nav="Ürün Stok"]').count()); i++) { await S.locator('button:has-text("Kapat"):visible').first().click().catch(() => {}); await S.waitForTimeout(500); }
    await O.modulAc(S, "Ürün Stok"); await S.waitForTimeout(800);
    const ara = S.locator('input[placeholder^="Ara: ürün"]:visible').first();
    if (await ara.count()) { await ara.fill("Ekran Açı"); await S.waitForTimeout(500); }
    await S.evaluate((ad) => {
      const el = [...document.querySelectorAll("*")].find((x) => x.getBoundingClientRect().width > 0 && (x.textContent || "").trim() === ad && x.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
    }, AD);
    await S.waitForTimeout(1500);
    // "Renkler ve Bedenler" başlığı aç / kapa düğmesidir: yalnız bölüm KAPALIYKEN (renk satırı görünmüyorken) dokunulur — 436'da açı
    // düğmesi hiç olmadığından ölçüt renk satırının görünmesidir.
    // Açık mı ölçütü kartBilgi'deki renk satırı ölçütüyle AYNI (kodlu şablonda "Siyah0011"); tam eşit metin araması orada açık bölümü
    // kapalı sanıp başlığa dokunuyor ve bölümü KAPATIYORDU (ikinci kart açılışı, bölüm durumu hatırlanıyor).
    const acik = async () => (await S.locator("[data-renk-aci-dugme]").count()) > 0
      || (await S.evaluate(() => document.body.innerText.split("\n").some((x) => /^Siyah\s*\d*$/.test(x.trim()))));
    if (!(await acik())) await S.locator('text="Renkler ve Bedenler"').first().click().catch(() => {});
    await S.waitForSelector('[data-renk-aci-dugme="Siyah"]', { timeout: 6000 }).catch(() => {});
    await S.waitForTimeout(800);
  };
  // Renk satırı ölçütü: "Siyah", ardından isteğe bağlı renk kodu. Kodlu renk tanımı olan şablonda (zincir_3369_g_s3) satır "Siyah0011" okunur (ad ve kod yan yana iki öğe, arada metin boşluğu yok); eski "tam
  // eşit" ölçütü orada kartı açık görmüyordu (10 Aralık, 196 + 199 + renk koşusu; ekran görüntüsüyle doğrulandı). Beklenti değişmedi.
  const kartBilgi = async () => S.evaluate(() => ({ aciDugmesi: document.querySelectorAll("[data-renk-aci-dugme]").length,
    renkSatiri: document.body.innerText.split("\n").some((x) => /^Siyah\s*\d*$/.test(x.trim())), aciMetni: /açı fotoğraf/i.test(document.body.innerText) }));
  const pencereAc = async () => { await S.locator('[data-renk-aci-dugme="Siyah"]').first().click(); await S.waitForSelector("[data-renk-aci-pencere]", { timeout: 5000 }); await S.waitForTimeout(400); };
  const pencere = async () => S.evaluate(() => { const p = document.querySelector("[data-renk-aci-pencere]"); if (!p) return null;
    const t = (s) => (p.querySelector(s) ? p.querySelector(s).textContent.trim() : "");
    return { kareler: [...p.querySelectorAll("[data-renk-aci-kare]")].map((x) => x.getAttribute("data-renk-aci-kare")), hata: t("[data-renk-aci-hata]"), bilgi: t("[data-renk-aci-bilgi]"),
      bekleyen: [...p.querySelectorAll("[data-renk-aci-bekleyen]")].map((x) => `${x.getAttribute("data-renk-aci-bekleyen")}:${x.getAttribute("data-renk-aci-bekleyen-durum")}`),
      belirsizSil: [...p.querySelectorAll("[data-renk-aci-belirsiz-sil]")].map((x) => x.getAttribute("data-renk-aci-belirsiz-sil")) }; });
  const mesgulBitti = () => bekle(async () => !(await S.locator("[data-renk-aci-mesgul]").count()), 15000);
  const ekle = async (secim) => { await S.locator("[data-renk-aci-secim]").selectOption(secim);
    await S.locator('[data-renk-aci-dosya="galeri"]').setInputFiles(PNG, { timeout: 10000 }); await mesgulBitti(); await S.waitForTimeout(400); };
  const sil = async (aci) => { await S.locator(`[data-renk-aci-sil="${aci}"]`).click(); await S.waitForTimeout(200);
    await S.locator('[data-renk-aci-sil="onay"]').click(); await mesgulBitti(); await S.waitForTimeout(300); };
  const defterde = async () => S.evaluate(() => { try { return JSON.stringify(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")).includes("urun_renk_gorselleri"); } catch (h) { return "okunamadı"; } });
  // Paket geçişi: aynı sekme (aynı kaynak, aynı yerel depo) başka test.html'i yükler; test paketi kendiliğinden çizmez (ortak-ekran
  // yenile() ile aynı: kök elle çizilir). Sürüm başlıktan değil, paketin SURUM sabitinden okunur.
  const paketeGec = async (html) => {
    await e.tarayici.close();   // 435 sayfası kapanır; köprüdeki bekleyen istekler (node tarafı) sunucuda sürer
    process.env.TEST_HTML_ZORLA = html; e = await ekranAc(DB, {}); acilanlar.push(e); delete process.env.TEST_HTML_ZORLA;
    S = e.sayfa;
    for (let i = 0; i < 10 && !(await S.locator('[data-nav="Ürün Stok"]').count()); i++) { await girisYap(S).catch(() => {}); await S.waitForTimeout(1500); }
    return surumOku(); };
  const surumOku = () => S.evaluate(() => { const m = document.documentElement.outerHTML.match(/const SURUM = "([0-9.]+)"/); return m ? m[1] : "okunamadı"; });

  console.log(`\n── ${A} (aday) · ${await surumOku()}`);
  await S.evaluate(() => { window.__supabaseYenidenDenemeMs = [30, 30, 30]; window.__renkAciDogrulamaMs = [300, 600, 1000]; });
  await kartAc(); await pencereAc(); await ekle("Önden"); await ekle("Yandan");
  const anahtar = (await q(`select renk_anahtar from public.urun_renk_gorselleri where urun_id = $1 and aci = 'Önden'`, [URUN]))[0].renk_anahtar;
  k_("hazırlık: sunucuda iki açı", await sunucu(), ["Önden", "Yandan"]);

  // E1 + E2 — iki istek sunucuda kilitte
  const kEkle = await kilitTut(`select pg_advisory_xact_lock(hashtext('urg|' || $1 || '|' || $2))`, [URUN, anahtar]);
  const kSil = await kilitTut(`select 1 from public.urun_renk_gorselleri where urun_id = $1 and aci = 'Yandan' for update`, [URUN]);
  mod.POST = {}; await ekle("Arkadan");
  mod.DELETE = {}; await sil("Yandan");
  await bekle(async () => { const p = await pencere(); return p && p.bekleyen.length >= 2 && !p.bekleyen.some((x) => /denetleniyor/.test(x)); }, 8000);
  const p1 = await pencere(); const b1 = await bekleyenler();
  console.log(`  ${A} pencere: ${JSON.stringify(p1)}`);
  k_(`E1/E2 ${A}: ekleme ve silme 'sonuç belirsiz' (kaydedilmedi / ulaşmadı / silinmedi DENMEZ)`,
    { eklemeBelirsiz: p1.bekleyen.some((x) => x.startsWith("Arkadan:")), silmeBelirsiz: p1.belirsizSil.includes("Yandan") || p1.bekleyen.some((x) => x.startsWith("Yandan")), kesin: /kaydedilmedi|ulaşmadı|silinmedi/.test(p1.hata + p1.bilgi) },
    { eklemeBelirsiz: true, silmeBelirsiz: true, kesin: false });
  k_("E1/E2 bekleyen yazma defterinde bu tablo YOK", await defterde(), false);
  k_("E1/E2 ama sunucuda iki istek HÂLÂ bekliyor (defterde olmaması işlemin bittiğini kanıtlamaz)", { ...b1, sunucu: await sunucu() }, { ekleme: 1, silme: 1, sunucu: ["Önden", "Yandan"] });

  // G — aynı sayfa 436 paketine geçer
  const t436 = await paketeGec(HTML_436);
  console.log(`\n── ${G} (geri dönüş) · ${t436}`);
  const b2 = await bekleyenler();
  k_(`G ${G} açıldı; iki istek sunucuda hâlâ bekliyor`, { surum: t436.includes(GERI), ...b2 }, { surum: true, ekleme: 1, silme: 1 });
  await kartAc(); const kb436 = await kartBilgi();
  if (process.env.GORUNTU_DIZIN) await S.screenshot({ path: path.join(process.env.GORUNTU_DIZIN, `geri-donus-${G}-kart.png`), fullPage: true });
  k_(`G ${G} stok kartı: renk satırı var, açı düğmesi / açı metni yok`, kb436, { aciDugmesi: 0, renkSatiri: true, aciMetni: false });
  k_(`G ${G} defterinde bu tablo yok`, await defterde(), false);

  // B — kilitler bırakılır, geciken istekler tamamlanır (cihaz 436'da)
  await kEkle.birak(); await kSil.birak();
  const yPost = await mod.POST.arka, yDel = await mod.DELETE.arka;
  await S.waitForTimeout(800);
  const son = await sunucu();
  k_(`B kilit bırakıldı → geciken ekleme ve silme sunucuda TAMAMLANDI (cihaz ${G}'deyken)`,
    { post: yPost.status, delete: yDel.status >= 200 && yDel.status < 300 ? "2xx" : yDel.status, sunucu: son, yandanArsivde: await arsiv("Yandan"), bekleyen: await bekleyenler() },
    { post: 201, delete: "2xx", sunucu: ["Önden", "Arkadan"], yandanArsivde: 1, bekleyen: { ekleme: 0, silme: 0 } });
  await kartAc(); const kb436b = await kartBilgi();
  k_(`B ${G} ekranı değişmedi: açı arayüzü yok, sonuç bildirilmedi (açı kodu yok)`, kb436b, { aciDugmesi: 0, renkSatiri: true, aciMetni: false });

  // Y — YALNIZ YEREL PAKET KARŞILAŞTIRMASI: aynı sayfa 435 paketiyle (gerçek yayında 436 → 435 otomatik geçiş YOK)
  const t435 = await paketeGec(HTML_435);
  console.log(`\n── ${A} (yalnız yerel karşılaştırma) · ${t435}`);
  k_(`Y aynı sekme ${A} paketiyle açıldı (YALNIZ YEREL; yayında ${G} → ${A} otomatik geçiş yok)`, t435.includes(ADAY), true);
  await kartAc(); await pencereAc(); await S.waitForTimeout(800);
  const p3 = await pencere();
  k_(`Y ${A} koduyla sunucunun son hâli: Arkadan görünür, Yandan yok, eski belirsiz kart kalmadı (bellekteydi)`,
    { kareler: p3.kareler.filter((x) => x !== "ana"), bekleyen: p3.bekleyen, belirsizSil: p3.belirsizSil, hata: p3.hata },
    { kareler: ["Önden", "Arkadan"], bekleyen: [], belirsizSil: [], hata: "" });

  console.log(`\n  yol: ${yol.join(" · ")}`);
  const hatalar = acilanlar.flatMap((x) => x.hatalar);
  if (hatalar.length) { console.log("  sayfa hataları:", hatalar); kalan += 1; }
  await e.tarayici.close(); for (const x of acilanlar) await x.k.kapat().catch(() => {});
  pg(["dropdb", "--if-exists", DB]);
  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((h) => { console.error(h); process.exit(2); });
