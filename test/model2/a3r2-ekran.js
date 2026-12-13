#!/usr/bin/env node
// A3-R2 EKRAN SINAMASI — REÇETE GİRİŞİ KİMLİKLE: ürün kartından yeni satır, ara proses bağı, malzemesiz proses, doğrulama ekranı,
// "Üretime başlat" adımları ve Modelhane yolu. GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium.
// Kullanıcı (12 Aralık, 3. tur): "Yeni satırda proses ve birim kimlikle seçilsin. Addan proses kimliği bulma kalıcı yöntem olmasın. Ürün kartı
// ve Modelhane aynı doğrulamayı kullansın. Eksik kimlikli kayıt taslak olarak tutulabilir; fakat doğrulanmış reçete gibi gösterilmesin ve
// üretimde kullanılamasın. Malzeme kullanmayan proses tüketimsiz teslim edilebilsin ... açıkça tanımlansın. Ara prosesler, modelin proses
// sırasına kimlikle bağlanabilsin. ... Modelhane yolunu ve ürün kartından yeni reçete eklemeyi hedefli sınamalarla doğrula."
// Gruplar: U (ürün kartı: kimlikli yeni satır, kimliksiz birim → taslak, ara bağ, malzemesiz proses), D (doğrulama ekranı: taslak gösterimi,
// eksik birim ataması → doğrulandı), S (Üretime başlat önizlemesi: ara + malzemesiz adım), M (Modelhane: yeni model → reçete kimlikli satır →
// sunucu ön denetimi → koleksiyona al → ürün reçetesi kimlikli). Kişi adı yok.
// Taban: den210 kopyası + M1 + M2 + M3 + dönem D1. Kopya sonda silinir (A3R2_TUT=1 tutar). Sırayla koşar; aynı anda ikinci tarayıcı açılmaz.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a3r2-ekran.js [U,D,S,M]
const path = require("path");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");
const M = require("./ortak.js");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `m3r2_${process.pid}`;
const SECIM = (process.argv[2] || "U,D,S,M").split(",");
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 500) : ""}`); };

const U = { bot: "r2-bot", deri: "r2-deri", astar: "r2-astar" };
const PR = { kesim: "prs-r2-kesim", saya: "prs-r2-saya", paket: "prs-r2-paket" };
const ARA = { nakis: "ara-r2-nakis" };
const F = {};
let c;
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const recete = async (u) => (await d1("select recete from urunler where id = $1", [u])) || [];
const ek = async (u) => (await d1("select ek from urunler where id = $1", [u])) || {};
const durum = async (u) => d1("select stk2_recete_durum($1)", [u]);

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.m = await d1("select stk2_birim_ekle('Metre', 'm')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(veri, '{prosesler}', coalesce(veri -> 'prosesler', '[]'::jsonb) || $1::jsonb),
    '{araProsesler}', coalesce(veri -> 'araProsesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [
    JSON.stringify([{ id: PR.kesim, ad: "R2 Kesim", sira: 201 }, { id: PR.saya, ad: "R2 Saya", sira: 202 }, { id: PR.paket, ad: "R2 Paket", sira: 203 }]),
    JSON.stringify([{ id: ARA.nakis, ad: "R2 Nakış" }])]);
  await q(`insert into urunler (id, ad, kategori, malzeme_tipi, birim) values ('${U.bot}', 'R2 Bot', 'Mamul', null, 'çift'),
    ('${U.deri}', 'R2 Deri', 'Hammadde', 'Deri', 'metre'), ('${U.astar}', 'R2 Astar', 'Hammadde', 'Astar', 'metre')`);
  await q(`insert into stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-r2-bot-40', '${U.bot}', 'r-siyah', 'b-40'), ('vry-r2-bot-41', '${U.bot}', 'r-siyah', 'b-41'),
    ('vry-r2-deri', '${U.deri}', 'r-siyah', null), ('vry-r2-astar', '${U.astar}', 'r-siyah', null)`);
  for (const u of [U.deri, U.astar]) await q("select stk2_urun_stok_ayar($1, $2, $3, 2, null)", [u, F.m, F.A]);
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [U.bot, F.cf, F.A]);
  await q(`insert into uretim (id, siparis_no, urun_id, renk, adet, asama) values ('ur-r2', 'SNM-R2', '${U.bot}', 'Siyah', 10, 'Planlandı')`);
}

const bekle = (s, ms) => s.waitForTimeout(ms);
async function urunKartiReceteAc(s, ad) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Ürün Stok"]').count()); i++) await bekle(s, 300);
  await s.evaluate(() => { const b = document.querySelector('[data-nav="Ürün Stok"]'); if (b) b.click(); });
  await bekle(s, 1500);
  await s.evaluate((ad) => {
    const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === ad && e.getBoundingClientRect().width > 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  }, ad);
  await bekle(s, 1500);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await bekle(s, 1200);
}
async function hammaddeSec(s, ad) {
  const kutu = s.locator('input[placeholder="Hammadde ara…"]:visible').first();
  await kutu.click(); await kutu.fill(ad); await bekle(s, 400);
  await s.evaluate((ad) => {
    const b = [...document.querySelectorAll("button")].find((x) => x.getBoundingClientRect().width > 0 && x.textContent.trim().startsWith(ad));
    if (b) b.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  }, ad);
  await bekle(s, 600);
}
async function miktarVeEkle(s, m) {
  await s.evaluate((m) => {
    const l = [...document.querySelectorAll("label")].find((x) => /^Miktar \(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0);
    const i = l && l.querySelector("input");
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(i, m); i.dispatchEvent(new Event("input", { bubbles: true }));
  }, m);
  await bekle(s, 200);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.getBoundingClientRect().width > 0 && x.textContent.trim() === "Reçeteye Ekle"); if (b) b.click(); });
  await bekle(s, 3500);
}
async function stk2Ac(s, sekme) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1200);
  await s.locator(`[data-stk2-sekme="${sekme}"]`).click(); await bekle(s, 1500);
}

// ════════ U — ÜRÜN KARTI: yeni satır kimlikle; kimliksiz birim → taslak; ara bağ; malzemesiz proses ════════
async function u() {
  console.log("\n── U — ürün kartında yeni reçete satırı (proses + birim kimlikle), ara proses bağı, malzemesiz proses");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await urunKartiReceteAc(s, "R2 Bot");
    // U1: proses R2 Kesim (kimlik) → hammadde R2 Deri → birim seçici tek aday Metre ile gelir → 1.5 ekle
    await s.locator("[data-recete-proses-sec]:visible").first().selectOption(PR.kesim); await bekle(s, 300);
    await hammaddeSec(s, "R2 Deri");
    const bs = s.locator("[data-recete-birim-sec]:visible").first();
    const bsDeger = (await bs.count()) ? await bs.inputValue() : null;
    const bsSec = (await bs.count()) ? await bs.locator("option").evaluateAll((l) => l.map((o) => [o.value, o.textContent.trim()])) : [];
    ok("U1 hammadde seçilince 'Birim kaydı' seçicisi stok modelinin birim tablosundan (public.birim) gelir: tek aday Metre seçili; değer = birim KİMLİĞİ",
      bsDeger === F.m && bsSec.some(([v, t]) => v === F.m && /Metre/.test(t)), `${bsDeger} · ${JSON.stringify(bsSec)}`);
    await miktarVeEkle(s, "1.5");
    const r1 = (await recete(U.bot)).filter((r) => r.hammaddeUrunId === U.deri);
    ok("U2 'Reçeteye Ekle' → satır(lar) SUNUCUDA: proses adı + KİMLİĞİ (prs-r2-kesim), birim KİMLİĞİ (Metre) birlikte; addan türetme yok",
      r1.length > 0 && r1.every((r) => r.prosesId === PR.kesim && r.proses === "R2 Kesim" && r.birimId === F.m), JSON.stringify(r1));
    const d0 = await durum(U.bot);
    ok("U3 kimlikleri tam reçete taslak DEĞİL: durum 'dogrulanmadi' (doğrulama bekler; üretimde henüz kullanılamaz)", d0 && d0.durum === "dogrulanmadi", JSON.stringify(d0 && { durum: d0.durum, eksik: d0.eksik_sayisi }));

    // U4: proses R2 Saya → R2 Astar → birim BOŞ bırakılır (taslak) → ekle
    await s.locator("[data-recete-proses-sec]:visible").first().selectOption(PR.saya); await bekle(s, 300);
    await hammaddeSec(s, "R2 Astar");
    const bs2 = s.locator("[data-recete-birim-sec]:visible").first();
    if (await bs2.count()) { await bs2.selectOption(""); await bekle(s, 200); }
    await miktarVeEkle(s, "0.8");
    const r2 = (await recete(U.bot)).filter((r) => r.hammaddeUrunId === U.astar);
    const d1d = await durum(U.bot);
    ok("U4 birim kaydı seçilmeden eklenen satır KAYDEDİLİR (prosesId var, birimId YOK); reçete 'taslak' (eksik kimlik sayılı) — doğrulanmış görünmez",
      r2.length > 0 && r2.every((r) => r.prosesId === PR.saya && !r.birimId) && d1d && d1d.durum === "taslak" && d1d.eksik_sayisi >= r2.length,
      `${JSON.stringify(r2.map((r) => [r.prosesId, r.birimId || null]))} · ${d1d && d1d.durum}/${d1d && d1d.eksik_sayisi}`);
    const tk = s.locator("[data-recete-kimlik-taslak]");
    const tkN = (await tk.count()) ? await tk.first().getAttribute("data-recete-kimlik-taslak") : null;
    const tkMetin = (await tk.count()) ? await tk.first().innerText() : "";
    ok("U5 ürün kartında 'Stok modeli: reçete TASLAK' kutusu: eksik sayısı + adlı satır (R2 Astar — birim kimliği yok); doğrulanmış gibi gösterilmez",
      Number(tkN) === r2.length && /TASLAK/.test(tkMetin) && /R2 Astar.*birim kimliği yok/.test(tkMetin) && /üretimde kullanılamaz/.test(tkMetin), `${tkN} · ${kisa(tkMetin, 300)}`);

    // U6: ara proses R2 Nakış, R2 Kesim'e bağlanır → ek.araProsesAsilKimlik = { "R2 Kesim": prs-r2-kesim }
    const araSec = s.locator('[data-ara-proses-ekle="R2 Kesim"]').first();
    const araVar = await araSec.count();
    if (araVar) { await araSec.selectOption(ARA.nakis); await bekle(s, 3500); }
    const e1 = await ek(U.bot);
    ok("U6 ara proses (R2 Nakış) R2 Kesim'e bağlandı → ek.araProsesEklentileri + ek.araProsesAsilKimlik asıl prosesin KİMLİĞİYLE",
      araVar > 0 && JSON.stringify((e1.araProsesEklentileri || {})["R2 Kesim"]) === JSON.stringify([ARA.nakis]) && (e1.araProsesAsilKimlik || {})["R2 Kesim"] === PR.kesim,
      JSON.stringify({ ekl: e1.araProsesEklentileri, asil: e1.araProsesAsilKimlik }));

    // U7: hammaddesiz (malzemesiz) proses R2 Paket — seçenek değeri Tanımlar kimliği
    const bos = s.locator('[data-recete-bos-proses-sec]').first();
    const bosVar = await bos.count();
    const bosSec = bosVar ? await bos.locator("option").evaluateAll((l) => l.map((o) => o.value)) : [];
    if (bosVar) { await bos.selectOption(PR.paket); await bekle(s, 3500); }
    const e2 = await ek(U.bot);
    ok("U7 'hammaddesiz proses' seçicisi kimlik değerli (R2 Paket = prs-r2-paket); seçilince ek.receteEkProsesler + ek.receteEkProsesKimlik birlikte yazıldı",
      bosVar > 0 && bosSec.includes(PR.paket) && (e2.receteEkProsesler || []).includes("R2 Paket") && (e2.receteEkProsesKimlik || {})["R2 Paket"] === PR.paket,
      JSON.stringify({ sec: bosSec, ekp: e2.receteEkProsesler, kim: e2.receteEkProsesKimlik }));
    const rozetKimliksiz = await s.locator('[data-recete-bos-proses-kimliksiz="R2 Paket"]').count();
    ok("U8 kimlikli malzemesiz proses rozetinde 'kimliksiz (taslak)' işareti YOK", rozetKimliksiz === 0, `işaret ${rozetKimliksiz}`);
    // U8b (A3-E3 netleştirmesi, 13 Aralık): satırı olmayan ara proses kendiliğinden malzemesiz SAYILMAZ. Kart "malzeme tanımı yok" der;
    // kullanıcı açıkça "malzeme gerektirmez" işaretler → ek.araProsesMalzemesiz kimlikle yazılır.
    const tkOnce = (await s.locator("[data-recete-kimlik-taslak]").count()) ? await s.locator("[data-recete-kimlik-taslak]").first().innerText() : "";
    const kutuMz = s.locator(`[data-ara-malzemesiz="${ARA.nakis}"]`).first();
    const kutuVar = await kutuMz.count();
    const isaretOnce = kutuVar ? await kutuMz.isChecked() : null;
    const etiketOnce = kutuVar ? await s.locator("[data-ara-malzemesiz-etiket]").first().innerText() : "";
    if (kutuVar) { await kutuMz.check(); await bekle(s, 3500); }
    const e3 = await ek(U.bot);
    ok("U8b satırsız ara proses R2 Nakış: kartta 'malzeme tanımı yok (taslak)' + işaretsiz 'malzeme gerektirmez' kutusu; işaretlenince ek.araProsesMalzemesiz = [R2 Nakış kimliği]",
      kutuVar === 1 && isaretOnce === false && /işaretli değil: malzeme tanımı yok/.test(etiketOnce) && /ara proses «R2 Nakış» — malzeme tanımı yok/.test(tkOnce)
      && JSON.stringify(e3.araProsesMalzemesiz || []) === JSON.stringify([ARA.nakis]), `${kisa(etiketOnce, 120)} · ${kisa(tkOnce, 200)} · ${JSON.stringify(e3.araProsesMalzemesiz)}`);
    const d2d = await durum(U.bot);
    ok("U9 sunucu durumu: ek proses R2 Paket kimlikli; ara bağ R2 Kesim → R2 Nakış kimlikli (hatasız); reçete hâlâ taslak (Astar birimi eksik)",
      d2d && d2d.durum === "taslak" && (d2d.ek_prosesler || []).some((p) => p.ad === "R2 Paket" && p.proses_id === PR.paket)
      && (d2d.ara_baglar || []).some((b) => b.asil_proses_id === PR.kesim && (b.ara_proses_ids || []).includes(ARA.nakis) && !(b.hatalar || []).length),
      JSON.stringify({ d: d2d && d2d.durum, ek: d2d && d2d.ek_prosesler, ara: d2d && d2d.ara_baglar }));
    ok("U10 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ D — DOĞRULAMA EKRANI: taslak gösterimi + eksik birim kimliği seçimi → doğrulandı ════════
async function d() {
  console.log("\n── D — 'Reçete doğrulama': taslak gösterimi, eksik birim kimliğinin seçilmesi, doğrulama");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await stk2Ac(s, "recete");
    await s.locator('[data-stk2="recete-urun"]').selectOption(U.bot); await bekle(s, 2000);
    const tas = await s.locator("[data-stk2-recete-taslak]").getAttribute("data-stk2-recete-taslak").catch(() => null);
    const dur = await s.locator("[data-stk2-recete-durum]").getAttribute("data-stk2-recete-durum").catch(() => null);
    const adaylar = s.locator('[data-stk2="recete-aday"]');
    const n = await adaylar.count();
    ok("D1 taslak reçete ekranda 'taslak' (eksik sayısı) + 'dogrulanmadi' gösterilir — doğrulanmış gibi DEĞİL; eksik birim için aday seçicisi var",
      tas !== null && Number(tas) >= 1 && dur === "dogrulanmadi" && n >= 1, `taslak=${tas} durum=${dur} seçici=${n}`);
    const secenekler = n ? await adaylar.first().locator("option").evaluateAll((l) => l.map((o) => o.value)) : [];
    ok("D2 aday listesi hammaddenin ana birimi (Metre kimliği); seçim BOŞ başlar", secenekler.includes(F.m) && (n ? (await adaylar.first().inputValue()) === "" : false), JSON.stringify(secenekler));
    for (let i = 0; i < n; i++) { await adaylar.nth(i).selectOption(F.m); await bekle(s, 150); }
    await s.locator('[data-stk2="recete-dogrula"]').click(); await bekle(s, 3000);
    const r2 = (await recete(U.bot)).filter((r) => r.hammaddeUrunId === U.astar);
    const dd = await durum(U.bot);
    ok("D3 'kimliği yaz ve sürümü doğrula' → Astar satır(lar)ına birim KİMLİĞİ sunucuda yazıldı; reçete 'dogrulandi'; ekran 'dogrulandi'",
      r2.length > 0 && r2.every((r) => r.birimId === F.m) && dd && dd.durum === "dogrulandi"
      && (await s.locator("[data-stk2-recete-durum]").getAttribute("data-stk2-recete-durum")) === "dogrulandi", `${JSON.stringify(r2.map((r) => r.birimId))} · ${dd && dd.durum}`);
    ok("D4 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ S — ÜRETİME BAŞLAT ÖNİZLEMESİ: ara adım ve malzemesiz adım açıkça görünür ════════
async function sOnizleme() {
  console.log("\n── S — 'Üretime başlat' önizlemesi: adımlar (ara proses kimlikle sırada, malzemesiz proses açık nedenle)");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  try {
    await stk2Ac(s, "uretim");
    await s.locator('[data-stk2-uretim="ur-r2"] [data-stk2="uretim-sec"]').click(); await bekle(s, 2500);
    const adim = (await s.locator("[data-stk2-adimlar]").count()) ? await s.locator("[data-stk2-adimlar]").first().innerText() : "";
    ok("S1 adımlar: R2 Kesim → R2 Nakış (ara, AÇIK 'malzeme gerektirmez' işaretiyle malzemesiz) → R2 Saya → R2 Paket [malzemesiz: …] (sıra Tanımlar kimliklerinden; ara adım asıl prosesin ARDINDA)",
      /R2 Kesim → \d+\. R2 Nakış \(ara\) \[malzemesiz: ara proses — malzeme gerektirmez \(açık işaret\)\] → \d+\. R2 Saya → \d+\. R2 Paket \[malzemesiz: hammaddesiz proses\]/.test(adim), adim);
    ok("S2 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ M — MODELHANE: yeni model → reçete (proses + birim kimlikle) → sunucu ön denetimi → koleksiyona al ════════
async function m() {
  console.log("\n── M — Modelhane yolu: kimlikli reçete satırı, ön denetim, koleksiyona alınca ürün reçetesi kimlikli");
  const x = await ekranAc(DB, { adres: O.TEST_KOK + "test.html" }); const s = x.sayfa;
  s.on("dialog", (dl) => dl.accept());
  try {
    await O.modulAc(s, "Modelhane"); await bekle(s, 1500);
    await s.locator("[data-model-yeni]").click(); await bekle(s, 300);
    await s.locator("[data-model-kod]").fill("R2-M1");
    await s.locator("[data-model-ad]").fill("R2 Model Bot");
    await s.locator("[data-model-kaydet]").click(); await bekle(s, 2500);
    if (!(await s.locator('[data-model-sekme="recete"]').count())) { await s.locator('[data-model-ac="R2-M1"]').click(); await bekle(s, 800); }
    await s.locator('[data-model-sekme="recete"]').click(); await bekle(s, 600);
    await s.locator("[data-model-recete-hammadde]").selectOption(U.deri); await bekle(s, 1500);
    const ps = s.locator("[data-model-recete-proses]").first();
    const bs = s.locator("[data-model-recete-birim]").first();
    const psSec = (await ps.count()) ? await ps.locator("option").evaluateAll((l) => l.map((o) => o.value)) : [];
    const bsDeger = (await bs.count()) ? await bs.inputValue() : null;
    ok("M1 Modelhane satırı: proses seçicisinin değerleri Tanımlar KİMLİKLERİ (asıl + ara); birim seçici birim tablosundan, tek aday Metre seçili",
      psSec.includes(PR.kesim) && psSec.includes(ARA.nakis) && bsDeger === F.m, `${JSON.stringify(psSec)} · birim ${bsDeger}`);
    // Proses seçilmeden ön denetim → taslak
    await s.locator("[data-model-on-denetle]").click(); await bekle(s, 2500);
    const on1 = await s.locator("[data-model-on-denetim]").getAttribute("data-model-on-denetim");
    const liste1 = (await s.locator("[data-model-on-denetim-liste]").count()) ? await s.locator("[data-model-on-denetim-liste]").innerText() : "";
    ok("M2 proses seçilmemiş satırla sunucu ön denetimi 'taslak' + eksik listesi (ürün kartıyla AYNI sunucu doğrulaması)", on1 === "taslak" && liste1.length > 0, `${on1} · ${kisa(liste1)}`);
    await ps.selectOption(PR.kesim); await bekle(s, 1500);
    const rsec = s.locator("[data-model-recete-renk]").first();
    const rsecSec = (await rsec.count()) ? await rsec.locator("option").evaluateAll((l) => l.map((o) => o.value)) : [];
    if (await rsec.count()) { await rsec.selectOption("r-siyah"); await bekle(s, 1500); }
    await s.locator("[data-model-on-denetle]").click(); await bekle(s, 2500);
    const on2 = await s.locator("[data-model-on-denetim]").getAttribute("data-model-on-denetim");
    const liste2 = (await s.locator("[data-model-on-denetim-liste]").count()) ? await s.locator("[data-model-on-denetim-liste]").innerText() : "";
    ok("M3 renk seçicisi hammaddenin renk KAYITLARINI verir (r-siyah); proses + renk kimlikle seçilince ön denetim 'kimlikler_tam'",
      rsecSec.includes("r-siyah") && on2 === "kimlikler_tam", `${JSON.stringify(rsecSec)} · ${on2} · ${kisa(liste2, 300)}`);
    await s.locator('[data-koleksiyona-al="R2-M1"]').click(); await bekle(s, 4000);
    const urun = (await q("select id, recete from urunler where ad = 'R2 Model Bot'"))[0];
    const rr = (urun && urun.recete) || [];
    ok("M4 koleksiyona al → ürün kartı SUNUCUDA; reçete satırı proses + birim + renk KİMLİKLERİYLE taşındı (ad damgası yok, kimlik kayıttan)",
      !!urun && rr.length === 1 && rr[0].prosesId === PR.kesim && rr[0].proses === "R2 Kesim" && rr[0].birimId === F.m && rr[0].renkId === "r-siyah" && rr[0].hammaddeUrunId === U.deri, JSON.stringify(rr));
    const dm = urun ? await durum(urun.id) : null;
    ok("M5 yeni ürünün reçetesi doğrulanmış SAYILMAZ (durum 'dogrulanmadi' ya da eksikli 'taslak'): ürün kartı / doğrulama ekranında ayrıca doğrulanır",
      dm && dm.durum !== "dogrulandi", JSON.stringify(dm && { durum: dm.durum, eksik: dm.eksik_sayisi, hatalar: (dm.hatalar || []).map((h) => h.alan || h.sinif) }));
    ok("M6 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("U")) await u();
    if (SECIM.includes("D")) await d();
    if (SECIM.includes("S")) await sOnizleme();
    if (SECIM.includes("M")) await m();
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A3R2_TUT) M.dbSil(DB); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
