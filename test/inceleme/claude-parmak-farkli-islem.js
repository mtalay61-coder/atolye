// PARMAK İZİ — BELİRSİZ İŞLEM VARKEN AYNI TUTARLI BAŞKA İŞLEM (7 Aralık 2026, 274 incelemesi). Kullanıcı: "İşlem tanımada kalıcı iş
// kimliklerini koru: cari, ürün, varyant, kasa/banka hesabı, sipariş, kalem ve atama. Yalnız bu gönderimde üretilen geçici hareket
// kimliklerini dışarıda bırak. Belirsiz işlem varken farklı müşteri, ürün veya hesapla aynı tutarlı ikinci işlemi sına. Aynı işlemin gerçek
// yeniden denemesi yine tek kayıt oluşturmalı." Kullanıcının ölçümü: A'ya 100 ₺ belirsizken B'ye 100 ₺ tahsilatın kimliği A'nınkiyle
// değiştiriliyor (son veritabanı sonucu ölçülmemişti — bu sınama ölçer).
//
// GERÇEK PostgreSQL + gerçek ekran (Muhasebe kullanıcısı, cari kartı › Tahsilat). Şablon `codex_four_template` (Codex dört kullanıcı). Müşteri
// ve hesap kimlikleri uygulamanın `uid()` biçiminde eklenir (şablondaki `inc-musteri`, `K1` biçimi 274'ün desenine takılmaz; canlıda cari
// `uid("cari")` ile açılır). Ürünlü fişte (5–8) ürünler şablonun ürünleri; ürün ADI fiş kaleminde gittiği için başka ürün 274'te de ayrılır —
// varyant / sipariş / kalem / atama kimlikleri birim testinde (`test/birim-fis-parmak.js`) gerçek kurucularla sınanır.
//
// ADIMLAR (tek veritabanı, sırayla):
//   1. A → Parmak Kasa 100 ₺: fiş isteği sunucuda İŞLENİR, yanıt düşer; doğrulama okuması da düşer → "Sonuç doğrulanamadı", ertelenmiş
//      listede. A'nın kimliğiyle okumalar sınama boyunca düşmeye devam eder (girdi kendiliğinden çözülmesin — belirsiz kalsın).
//   2. B → Parmak Kasa 100 ₺ (ağ olağan): beklenen B'nin KENDİ kimliği, sunucuda B'nin carisine ayrı Tahsilat, B bakiyesi 100.
//   3. A → Parmak Banka 100 ₺ (A kasada belirsizken): beklenen kendi kimliği, bankaya ayrı Tahsilat.
//   4. A → Parmak Kasa 100 ₺ YENİDEN (kullanıcı gerçek yeniden deneme yapar; form baştan): beklenen A'nın İLK kimliği, sunucu zatenVar,
//      A-kasa Tahsilatı hâlâ TEK; ertelenmiş liste boşalır.
// Beklentiler iş kuralından (kullanıcının cümlesi + "fişsiz hareket yok, çift kayıt yok"), istemci kodundan okunmadı.
//   5–8. Aynı dört adım ÜRÜNLÜ fişle (cari kartı › Alış fişi, 1 çift × 100): A belirsiz; B aynı ürün / renk / beden / miktar / fiyat;
//      A başka ürün; A'nın gerçek yeniden denemesi. Stok ve fiş sayısı ölçülür.
// Koşu: şablon codex_four_template → node test/inceleme/claude-parmak-farkli-islem.js ("önce": aynı betik 274 çalışma ağacının test.html'iyle).
const H = require("./codex-dort-yardimci");
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); return ok; };
const olc = (ad, v) => console.log(`ÖLÇÜLDÜ ${ad}: ${JSON.stringify(v)}`);
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const muhasebe = { id: "codex-u3", ad: "Muhasebe", kullaniciAdi: "Muhasebe", eposta: "muhasebe@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: ["cari", "muhasebe", "fisler", "siparis"].includes(m), kaydetme: ["cari", "muhasebe", "fisler", "siparis"].includes(m), silme: false }])) };
const yonetici = { id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" };
const CARI = { A: ["cari-mj3k2p1a-7xq2", "Parmak Müşteri A"], B: ["cari-mj3k2p9z-c41m", "Parmak Müşteri B"] };
const HESAP = { kasa: "kasa-mj1a0b2c-00aa", banka: "banka-mj1a0b9d-11bb" };
const FIKSTUR = `insert into public.cariler (id, unvan, tip, para_birimi) values ('${CARI.A[0]}','${CARI.A[1]}','Müşteri','TRY'), ('${CARI.B[0]}','${CARI.B[1]}','Müşteri','TRY');
insert into public.kas_hesap (id, tur, sira, veri) values ('${HESAP.kasa}','kasa',7,'{"ad":"Parmak Kasa","paraBirimi":"TRY"}'), ('${HESAP.banka}','banka',8,'{"ad":"Parmak Banka","paraBirimi":"TRY"}');`;

// Sunucu kayıtları: geçerli Tahsilat fişleri (cari / hesap / tutar / kimlik), cari bakiyeleri, hesap toplamları.
const tahsilatlar = async (db) => H.q(db, `select f.id, f.istek, f.cari_id as cari, f.kasa_hesap_id as hesap, f.tutar::float as tutar from public.stk_fis f
  where f.tur = 'Tahsilat' and not coalesce(f.iptal, false) and f.cari_id in ($1, $2) order by f.olusturma`, [CARI.A[0], CARI.B[0]]);
const bakiye = async (db) => Object.fromEntries((await H.q(db, `select c.id, coalesce((select sum(case when h.yon = 'Borç' then h.tutar else -h.tutar end) from public.car_hareket h
  where h.cari_id = c.id and not coalesce(h.iptal, false)), 0)::float as b from public.cariler c where c.id in ($1, $2) order by c.id`, [CARI.A[0], CARI.B[0]])).map((r) => [r.id === CARI.A[0] ? "A" : "B", r.b]));
const hesaplar = async (db) => Object.fromEntries((await H.q(db, `select k.id, coalesce((select sum((h.veri ->> 'tutar')::numeric) from public.kas_hareket h
  where h.hesap_id = k.id and not coalesce(h.iptal, false)), 0)::float as t from public.kas_hesap k where k.id in ($1, $2)`, [HESAP.kasa, HESAP.banka])).map((r) => [r.id === HESAP.kasa ? "kasa" : "banka", r.t]));
const dogrulanacak = (s) => s.evaluate(() => { try { return JSON.parse(localStorage.getItem("fis:dogrulanacak") || "[]").map((g) => ({ istek: g.istek, ret: !!g.ret })); } catch (e) { return ["?"]; } });
const butunluk = async (db, etiket) => { const st = (await H.q(db, H.OLCUM_SQL))[0];
  check(`${etiket} · bütünlük (fişsiz stok/cari/kasa, çift istek/stok/cari/kasa, eksi)`,
    [st.fissiz_stok, st.fissiz_cari, st.fissiz_kasa, st.cift_istek, st.cift_stok, st.cift_cari, st.cift_kasa, st.eksi].map(Number), [0, 0, 0, 0, 0, 0, 0, 0]); };

// Cari kartı › Tahsilat (265 hareket formu → 100-app paraFisiKes). Kart her adımda baştan açılır (form baştan kurulur — yeni hareket kimlikleri).
async function tahsilatGir(s, kim, hesap, tutar) {
  const [id, unvan] = CARI[kim];
  const O = require("../ekran/ortak-ekran");
  await H.yenileHazir(s);
  await O.O.modulAc(s, "Cari"); await s.waitForTimeout(800);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Müşteri\s*\(/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(500);
  const kart = s.locator(`[data-cari-kart-id="${id}"]`).first();
  if (!(await kart.count())) return `kart yok (${unvan})`;
  if (!(await kart.locator("[data-cari-serit-alt]").count())) { await kart.locator(`text=${unvan}`).first().click(); await s.waitForTimeout(700); }
  await kart.locator("button", { hasText: /^\s*Tahsilat\s*$/ }).first().click(); await s.waitForTimeout(500);
  const form = kart.locator("[data-cari-hareket-formu]").first();
  await form.locator("[data-cari-hareket-hesap]").selectOption(`${hesap}:${HESAP[hesap]}`); await s.waitForTimeout(250);
  await form.locator("[data-cari-hareket-tutar]").fill(String(tutar));
  await form.locator("button.btn-save").first().click();
  return `${unvan} › Tahsilat ${tutar} ₺ → ${hesap === "kasa" ? "Parmak Kasa" : "Parmak Banka"}, Kaydet`;
}

// Cari kartı › Alış fişi (089, siparişsiz; ürünlü — stok + cari satırı): 1 çift (40) × 100 TRY. Yardımcı claude-yanit-kaybi-dort-yol `iadeAlisFisi`
// ile aynı adımlar, kart kimliğiyle.
async function alisFisiGir(s, kim, urun, renk) {
  const [id, unvan] = CARI[kim];
  const O = require("../ekran/ortak-ekran");
  await H.yenileHazir(s);
  await O.O.modulAc(s, "Cari"); await s.waitForTimeout(800);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Müşteri\s*\(/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(500);
  const kart = s.locator(`[data-cari-kart-id="${id}"]`).first();
  if (!(await kart.locator('[data-cari-fis-ac="Alış"]').count())) { await kart.locator(`text=${unvan}`).first().click(); await s.waitForTimeout(800); }
  const ac_ = kart.locator('[data-cari-fis-ac="Alış"]'); if (!(await ac_.count())) return "Alış fişi düğmesi yok";
  await ac_.first().click(); await s.waitForTimeout(1200);
  const u = s.locator("[data-urun-arama]:visible").first(); await u.click(); await u.fill(urun); await s.waitForTimeout(600);
  const oneri = s.locator("[data-urun-secenek], [data-aramali-oneri]").filter({ hasText: urun });
  if (await oneri.count()) await oneri.first().dispatchEvent("mousedown"); else await u.press("Enter");
  await s.waitForTimeout(800);
  const r = s.locator("[data-renk-arama]:visible").first(); if (await r.count()) { await r.fill(renk); await s.waitForTimeout(500); }
  const m40 = s.locator('[data-kalem-miktar="40"]:visible'); if (await m40.count()) await m40.first().fill("1");
  const f = s.locator("[data-kalem-fiyat]:visible"); if (await f.count()) await f.first().fill("100");
  const ekle = s.locator("[data-kalem-grup] button:visible", { hasText: "Ekle" }); if (await ekle.count()) { await ekle.first().click(); await s.waitForTimeout(600); }
  const satir = await s.locator("[data-fis-miktar]:visible").count(); if (!satir) return "fiş satırı oluşmadı";
  await s.locator("[data-fis-kaydet]:visible").first().click(); await s.waitForTimeout(900);
  const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click();
  return `${unvan} › Alış fişi ${urun} / ${renk} 40 × 1 @ 100 (${satir} satır), Kaydet`;
}
const alislar = async (db) => H.q(db, `select f.istek, f.cari_id as cari, (select string_agg(h.urun_id, ',') from public.stk_hareket h where h.fis_id = f.id) as urun
  from public.stk_fis f where f.tur = 'Alış' and not coalesce(f.iptal, false) and f.cari_id in ($1, $2) order by f.olusturma`, [CARI.A[0], CARI.B[0]]);
const stokAdet = async (db) => Object.fromEntries((await H.q(db, `select u.id, coalesce((select sum(h.miktar) from public.stk_hareket h where h.urun_id = u.id
  and not coalesce(h.iptal, false)), 0)::float as m from public.urunler u where u.id in ('inc-bot', 'ekr-bot')`)).map((r) => [r.id, r.m]));

(async () => {
  const db = "claude_parmak";
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]); H.psql("postgres", ["-qc", `create database ${db} template codex_four_template`]);
  H.psql(db, ["-v", "ON_ERROR_STOP=1", "-qc", FIKSTUR]);
  await H.q(db, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici, muhasebe])]);
  { const y = await H.ac(db, { ...H.yeniDurum(), kullanici: "Ali" }); await y.sayfa.waitForTimeout(6000); await y.tarayici.close().catch(() => {}); await y.k.kapat().catch(() => {}); H.ACIK.delete(y); }
  const a = await H.ac(db, { ...H.yeniDurum(), kullanici: "Muhasebe" }); const s = a.sayfa;
  console.log(`istemci sürümü: ${await s.evaluate(() => (typeof SURUM !== "undefined" ? SURUM : (document.title.match(/\d+\.\d+\.\d+/) || [""])[0])).catch(() => "?")}`);

  // Ağ müdahalesi: `kip` "belirsiz" iken fiş isteği sunucuda işlenir, yanıt düşer. `belirsizKimlik` kümesindeki kimliklerin doğrulama okuması
  // sınama boyunca düşer (A'nın girdisi belirsiz kalsın).
  let kip = "olagan"; const belirsizKimlik = new Set(); const gonderilen = []; const govdeler = [];
  const POST_YOL = /\/rest\/v1\/rpc\/fis_kes(_rez)?$/, OKU_YOL = /\/rest\/v1\/stk_fis\?[^#]*istek=eq\./;
  await s.route(POST_YOL, async (r) => {
    const istek = r.request(); if (istek.method() !== "POST") return r.fallback();
    let g = {}; try { g = JSON.parse(istek.postData() || "{}").p || {}; } catch (e) { /* gövdesiz */ }
    if (!g.fis) return r.fallback();
    gonderilen.push({ adim: kip === "belirsiz" ? "belirsiz" : "olagan", istek: g.istek, cari: g.fis.cariId, hesap: g.fis.kasaHesapId, tutar: g.fis.tutar });
    govdeler.push(g);
    if (kip === "belirsiz") { belirsizKimlik.add(g.istek); await a.k.__yanitla(istek).catch(() => {}); return r.abort("connectionreset"); }
    return r.fallback();
  });
  await s.route(OKU_YOL, async (r) => {
    const ist = decodeURIComponent((r.request().url().match(/istek=eq\.([^&]+)/) || [])[1] || "");
    if (kip === "belirsiz" || belirsizKimlik.has(ist)) return r.abort("connectionreset");
    return r.fallback();
  });
  const adim = async (ad, kim, hesap, k, ekran) => {
    kip = k; const n0 = gonderilen.length;
    await s.evaluate(() => { window.__iletiler = []; });
    console.log(`\n■ ${ad}: ${ekran ? await ekran() : await tahsilatGir(s, kim, hesap, 100)}`);
    for (let i = 0; i < 40; i++) { const m = await H.iletiler(s); if (/doğrulanamadı|kaydedilemedi|KAYDEDİLDİ|Tahsilat|kaydedildi|fiş/i.test(m) && gonderilen.length > n0) break; await s.waitForTimeout(1000); }
    await s.waitForTimeout(k === "belirsiz" ? 9000 : 3500);   // istemci yazma denemeleri 0,7 + 1,5 + 3 sn; doğrulama 1,5 + 3 sn
    const ileti = await s.evaluate(() => (window.__iletiler || []).join(" ‖ ")).catch(() => "");
    console.log(`  ileti: ${ileti.slice(0, 600)}`);
    const giden = gonderilen.slice(n0); olc(`${ad} · gönderilen fiş istekleri`, giden.map((x) => ({ ...x, cari: x.cari === CARI.A[0] ? "A" : x.cari === CARI.B[0] ? "B" : x.cari, hesap: x.hesap === HESAP.kasa ? "kasa" : x.hesap === HESAP.banka ? "banka" : x.hesap })));
    const th = await tahsilatlar(db);
    olc(`${ad} · sunucu Tahsilat fişleri (cari / hesap / tutar / kimlik)`, th.map((f) => [f.cari === CARI.A[0] ? "A" : "B", f.hesap === HESAP.kasa ? "kasa" : "banka", f.tutar, f.istek]));
    olc(`${ad} · cari bakiyeleri (Borç +)`, await bakiye(db)); olc(`${ad} · hesap toplamları`, await hesaplar(db));
    olc(`${ad} · ertelenmiş doğrulama listesi`, await dogrulanacak(s));
    return { giden, th, ileti };
  };

  const stokOnce = await stokAdet(db);
  // 1. A belirsiz
  let aIlkGovde = 0;
  const r1 = await adim("1. A → kasa 100 ₺, yanıt + doğrulama düşer", "A", "kasa", "belirsiz");
  const aKimlik = r1.giden[0] && r1.giden[0].istek;
  check("1 · ileti \"Sonuç doğrulanamadı; yeniden kayıt girmeyin\"", /Sonuç doğrulanamadı; yeniden kayıt girmeyin/.test(r1.ileti), true);
  check("1 · bütün gönderimler A'nın tek kimliği", [r1.giden.length > 0, new Set(r1.giden.map((x) => x.istek)).size], [true, 1]);
  check("1 · sunucuda A'nın kasaya TEK Tahsilatı (istek işlendi)", r1.th.map((f) => [f.cari, f.hesap, f.istek]), [[CARI.A[0], HESAP.kasa, aKimlik]]);
  check("1 · ertelenmiş listede A (belirsiz)", await dogrulanacak(s), [{ istek: aKimlik, ret: false }]);

  // 2. B, aynı tutar, aynı kasa
  const r2 = await adim("2. B → kasa 100 ₺ (A belirsizken)", "B", "kasa", "olagan");
  { // TANI: A'nın ilk yükü ile B'nin yükü arasındaki farklar (geçici kimlik / zaman dışında) — iz neyle ayrışıyor
    const fark = []; const gez = (x, y, yol) => { if (JSON.stringify(x) === JSON.stringify(y)) return;
      if (x && y && typeof x === "object" && typeof y === "object") { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) gez(x[k], y[k], `${yol}.${k}`); return; }
      fark.push(`${yol}: ${JSON.stringify(x)} → ${JSON.stringify(y)}`.slice(0, 160)); };
    gez(govdeler[aIlkGovde], govdeler[govdeler.length - 1], "yuk");
    console.log(`  TANI A → B yük farkı:\n    ${fark.join("\n    ")}`);
  }
  check("2 · B'nin isteği KENDİ kimliğiyle gitti (A'nın kimliği alınmadı)", [r2.giden.length > 0, r2.giden.every((x) => x.istek !== aKimlik), r2.giden.every((x) => x.cari === CARI.B[0])], [true, true, true]);
  check("2 · sunucuda B'nin carisine AYRI Tahsilat (B'nin kimliği)", r2.th.filter((f) => f.cari === CARI.B[0]).map((f) => [f.hesap, f.tutar, f.istek]), [[HESAP.kasa, 100, r2.giden[0] && r2.giden[0].istek]]);
  check("2 · bakiyeler: A −100, B −100 (iki tahsilat da kayıtlı)", await bakiye(db), { A: -100, B: -100 });
  check("2 · Parmak Kasa toplamı 200", (await hesaplar(db)).kasa, 200);
  check("2 · ekranda \"kaydedildi\" sanılıp kaybolan işlem yok (ileti 'sunucuda KAYDEDİLDİ — yeniden girmeyin' değil)", /sunucuda KAYDEDİLDİ/.test(r2.ileti), false);
  check("2 · A hâlâ ertelenmiş listede (B onu çözmedi)", (await dogrulanacak(s)).map((x) => x.istek), [aKimlik]);

  // 3. A, aynı tutar, BAŞKA hesap
  const r3 = await adim("3. A → banka 100 ₺ (A kasada belirsizken)", "A", "banka", "olagan");
  check("3 · A'nın banka tahsilatı kendi kimliğiyle", [r3.giden.length > 0, r3.giden.every((x) => x.istek !== aKimlik)], [true, true]);
  check("3 · sunucuda A'nın bankaya AYRI Tahsilatı", r3.th.filter((f) => f.cari === CARI.A[0] && f.hesap === HESAP.banka).length, 1);
  check("3 · hesaplar: kasa 200, banka 100", await hesaplar(db), { kasa: 200, banka: 100 });

  // 4. A'nın GERÇEK yeniden denemesi (aynı müşteri, aynı hesap, aynı tutar, form baştan)
  const r4 = await adim("4. A → kasa 100 ₺ YENİDEN (gerçek yeniden deneme)", "A", "kasa", "olagan");
  check("4 · yeniden deneme A'nın İLK kimliğiyle gitti", [r4.giden.length > 0, r4.giden.every((x) => x.istek === aKimlik)], [true, true]);
  check("4 · A'nın kasaya Tahsilatı hâlâ TEK (ikinci kayıt yok)", r4.th.filter((f) => f.cari === CARI.A[0] && f.hesap === HESAP.kasa).map((f) => f.istek), [aKimlik]);
  check("4 · son durum: üç Tahsilat (A-kasa, B-kasa, A-banka)", r4.th.map((f) => [f.cari === CARI.A[0] ? "A" : "B", f.hesap === HESAP.kasa ? "kasa" : "banka"]), [["A", "kasa"], ["B", "kasa"], ["A", "banka"]]);
  check("4 · bakiyeler A −200, B −100; hesaplar kasa 200, banka 100", [await bakiye(db), await hesaplar(db)], [{ A: -200, B: -100 }, { kasa: 200, banka: 100 }]);
  check("4 · ertelenmiş liste boşaldı", await dogrulanacak(s), []);
  await butunluk(db, "tahsilat adımları sonu");

  // ÜRÜNLÜ FİŞ (089 cari kartı › Alış fişi): fiş kaleminde ürün / renk adı gider; cari satırında müşteri ADI yok (tanı satırı gösterir)
  aIlkGovde = govdeler.length;
  const r5 = await adim("5. A ← Alış fişi İnceleme Bot 40×1 @100, yanıt + doğrulama düşer", "A", null, "belirsiz", () => alisFisiGir(s, "A", "İnceleme Bot", "1054 - Siyah/Vizon Yılan"));
  const aAlis = r5.giden[0] && r5.giden[0].istek;
  check("5 · ileti \"Sonuç doğrulanamadı\", sunucuda A'nın TEK Alış fişi, ertelenmiş listede", [/Sonuç doğrulanamadı/.test(r5.ileti), (await alislar(db)).map((f) => [f.cari, f.istek]), (await dogrulanacak(s)).map((x) => x.istek)],
    [true, [[CARI.A[0], aAlis]], [aAlis]]);
  const r6 = await adim("6. B ← aynı ürün / renk / beden / miktar / fiyat (A belirsizken)", "B", null, "olagan", () => alisFisiGir(s, "B", "İnceleme Bot", "1054 - Siyah/Vizon Yılan"));
  { const fark = []; const gez = (x, y, yol) => { if (JSON.stringify(x) === JSON.stringify(y)) return;
      if (x && y && typeof x === "object" && typeof y === "object") { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) gez(x[k], y[k], `${yol}.${k}`); return; }
      fark.push(`${yol}: ${JSON.stringify(x)} → ${JSON.stringify(y)}`.slice(0, 160)); };
    gez(govdeler[aIlkGovde], govdeler[govdeler.length - 1], "yuk"); console.log(`  TANI A → B Alış yük farkı:\n    ${fark.join("\n    ")}`); }
  check("6 · B'nin Alış fişi KENDİ kimliğiyle gitti", [r6.giden.length > 0, r6.giden.every((x) => x.istek !== aAlis && x.cari === CARI.B[0])], [true, true]);
  check("6 · sunucuda iki ayrı Alış fişi (A, B)", (await alislar(db)).map((f) => f.cari), [CARI.A[0], CARI.B[0]]);
  check("6 · İnceleme Bot stoğu iki alışla arttı (ölçülen fark +2)", (await stokAdet(db))["inc-bot"] - stokOnce["inc-bot"], 2);
  check("6 · A hâlâ ertelenmiş listede", (await dogrulanacak(s)).map((x) => x.istek), [aAlis]);
  const r7 = await adim("7. A ← BAŞKA ürün (Ekran Bot / Siyah) aynı miktar / fiyat (A belirsizken)", "A", null, "olagan", () => alisFisiGir(s, "A", "Ekran Bot", "Siyah"));
  check("7 · başka ürünün fişi kendi kimliğiyle; sunucuda A'ya ikinci Alış (Ekran Bot)", [r7.giden.length > 0 && r7.giden.every((x) => x.istek !== aAlis), (await alislar(db)).map((f) => [f.cari === CARI.A[0] ? "A" : "B", f.urun])],
    [true, [["A", "inc-bot"], ["B", "inc-bot"], ["A", "ekr-bot"]]]);
  const r8 = await adim("8. A ← İnceleme Bot 40×1 @100 YENİDEN (gerçek yeniden deneme)", "A", null, "olagan", () => alisFisiGir(s, "A", "İnceleme Bot", "1054 - Siyah/Vizon Yılan"));
  check("8 · yeniden deneme A'nın İLK Alış kimliğiyle", [r8.giden.length > 0, r8.giden.every((x) => x.istek === aAlis)], [true, true]);
  check("8 · son: üç Alış fişi (A İnceleme Bot TEK, B İnceleme Bot, A Ekran Bot); stok farkı İnceleme +2, Ekran +1",
    [(await alislar(db)).map((f) => [f.cari === CARI.A[0] ? "A" : "B", f.urun, f.istek === aAlis]), (await stokAdet(db))["inc-bot"] - stokOnce["inc-bot"], (await stokAdet(db))["ekr-bot"] - stokOnce["ekr-bot"]],
    [[["A", "inc-bot", true], ["B", "inc-bot", false], ["A", "ekr-bot", false]], 2, 1]);
  check("8 · ertelenmiş liste boşaldı", await dogrulanacak(s), []);
  await butunluk(db, "son");

  await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); H.ACIK.delete(a);
  H.psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
})().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const x of [...H.ACIK]) { await x.tarayici.close().catch(() => {}); await x.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
