#!/usr/bin/env node
// EKRAN SINAMASI — PASİF VARYANT ve KART YAPISI (4 Aralık; istemci 1.744.124 + sunucu 162).
// Kullanıcı (canlı Sünger: renksiz / boyut, 4 MM ve 8 MM PASİF, stok 0, yalnız 10'ar İPTAL edilmiş hareket; "Ölçüsüz" KR122, kartta
// "0 varyant"): "Kartta pasif varyantlar ve neden yapı değişikliğini engelledikleri görünür olsun." · "Sünger ölçüsüz yapılınca 4 MM / 8 MM
// ayrımı artık kullanılamaz. Bu teknik engeli kaldırır; işletme açısından doğru seçim olduğunu göstermez."
// Düzenek: gerçek yerel PostgreSQL (EKRAN_SABLON: b17_162 = 156 + 162; karşılaştırma b17_156), gerçek-pg-kopru, sahte yanıt yok.
//   1  KART-SG (Sünger benzeri): pasifler Düzelt açılmadan görünür
//   2  Düzelt › Renksiz / Ölçüsüz: her pasifin durumu; "Anladım" kutusu
//   3  Kutu işaretlenmeden Kaydet: hiçbir şey gönderilmez
//   4  Kutu işaretli Kaydet: sunucu kabul eder; pasifler ve iptal edilmiş geçmiş DURUR; kart ölçüsüz; şerit yok
//   5  KART-SK (belirlenmemiş, stoklu pasif): pasif ENGELLİYOR ve nedeni; Kaydet → KR122 nedeniyle; kart değişmez
//   6  Sonra Sünger'in eski fişi geri alınamaz / pasif açılamaz (sunucu, bu cihazın oturumuyla değil — sunucu sınaması ayrıca)
// 156 şablonunda (162 yok) beklenen: 2'de durum "engel" (sunucu 156 pasifleri sayar), 4'te KR122.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b17_162", DB = "pv_ekran";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const CAKISMA = /Bu kaydı başka bir bilgisayar değiştirdi/;

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  const hy = (await c.query("select public.hy_surum() s")).rows[0].s; const p162 = hy >= 3;
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_olcu (id, ad, tur) values ('o-4', '4 MM', 'Boyut'), ('o-8', '8 MM', 'Boyut') on conflict do nothing`);
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim, stok_no, surum, renk_kullanimi, olcu_kullanimi) values
     ('h-sg', 'KART-SG', 'Hammadde', 'Boyut', 'adet', 981, 11, 'renksiz', 'boyut'), ('h-sk', 'KART-SK', 'Hammadde', 'Boyut', 'adet', 982, 11, null, null)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values
     ('v-sg-4', 'h-sg', null, 'o-4', false), ('v-sg-8', 'h-sg', null, 'o-8', false), ('v-sk-4', 'h-sk', null, 'o-4', false)`);
  await c.query(`insert into public.stk_fis (id, tur, iptal) values ('f-sg', 'Giriş', true), ('f-sk', 'Giriş', false)`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, iptal) values
     ('h-sg-1', 'f-sg', 'v-sg-4', 'h-sg', 5, 'Giriş', true), ('h-sg-2', 'f-sg', 'v-sg-8', 'h-sg', 3, 'Giriş', true),
     ('h-sk-1', 'f-sk', 'v-sk-4', 'h-sk', 7, 'Giriş', false)`);
  await c.query("commit");
  const durum = async (u) => (await c.query(`select surum, coalesce(renk_kullanimi, '∅') || '/' || coalesce(olcu_kullanimi, '∅') alan from public.urunler where id = $1`, [u])).rows[0];
  const sgVeri = async () => [
    (await c.query(`select string_agg(id || '=' || aktif, ',' order by id) s from public.stk_varyant where urun_id = 'h-sg'`)).rows[0].s,
    (await c.query(`select string_agg(id || '=' || iptal, ',' order by id) s from public.stk_hareket where urun_id = 'h-sg'`)).rows[0].s,
  ];
  const kartAc = async (sf, ad) => { await O.modulAc(sf, "Stok"); await sf.waitForTimeout(900);
    const tikla = () => sf.evaluate((urunAd) => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === urunAd && e.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return true; } } return false; }, ad);
    if (!(await tikla())) { await sf.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^Hammadde/.test(x.textContent.trim())); if (b) b.click(); }); await sf.waitForTimeout(700); await tikla(); }
    await sf.waitForTimeout(1000); };
  const kapsam = (sf, id) => sf.locator(`[data-urun-karti="${id}"]`);
  const ac = async (sf, id, rk, ok) => { const k = kapsam(sf, id); await k.locator("[data-hy-ac]").first().click(); await sf.waitForTimeout(300);
    await k.locator('[data-hy-secim="renk"]').first().selectOption(rk); await k.locator('[data-hy-secim="olcu"]').first().selectOption(ok); await sf.waitForTimeout(1500); };
  const kaydet = async (sf, id) => { const d = kapsam(sf, id).locator("[data-hy-kaydet]"); if (!(await d.count())) return; await d.first().click(); await sf.waitForTimeout(4000); };   // satır kapanmışsa (eski istemci 3. adımda kaydetti) atla
  const pasifBilgi = (sf, id) => sf.evaluate((i) => { const kok = document.querySelector(`[data-urun-karti="${i}"]`); if (!kok) return null;
    const p = kok.querySelector("[data-hy-pasif]");
    return { sayi: p ? Number(p.getAttribute("data-hy-pasif")) : 0, metin: p ? p.innerText.replace(/\s+/g, " ").trim() : "",
      durumlar: [...kok.querySelectorAll("[data-hy-pasif-durum]")].map((d) => d.getAttribute("data-hy-pasif-durum")),
      onayVar: !!kok.querySelector("[data-hy-pasif-onay]") }; }, id);
  const ekranYapi = (sf, id) => sf.evaluate((i) => { const d = document.querySelector(`[data-urun-karti="${i}"] [data-hammadde-yapi]`); return d ? d.getAttribute("data-hammadde-yapi") : null; }, id);
  const rpcSay = (a) => a.istek.filter((x) => /rpc\/hy_kart_kullanim_degistir/.test(x)).length;

  yaz(`ekran-pasif-varyant · istemci ${surum()} · şablon ${SABLON} · hy_surum() = ${hy} · gerçek yerel PostgreSQL (sahte yanıt yok)`);
  const A = await ekranAc(DB); const sa = A.sayfa; sa.on("dialog", (d) => d.accept().catch(() => {}));
  A.istek = []; sa.on("request", (r) => { if (/\/rest\/v1\/rpc\//.test(r.url())) A.istek.push(r.url()); });

  yaz("\n■ 1 · KART-SG (renksiz / boyut; 4 MM ve 8 MM pasif, yalnız iptal edilmiş hareket) — Düzelt açılmadan");
  await kartAc(sa, "KART-SG");
  const p1 = await pasifBilgi(sa, "h-sg"); yaz(`  EKRAN · ${kisa(p1 && p1.metin, 220)}`);
  k_("1 · kartta 2 pasif varyant adıyla görünüyor (4 MM, 8 MM)", [p1.sayi, /4 MM, 8 MM/.test(p1.metin)], [2, true]);

  yaz("\n■ 2 · Düzelt › Renksiz / Ölçüsüz");
  await ac(sa, "h-sg", "renksiz", "olcusuz");
  const p2 = await pasifBilgi(sa, "h-sg"); yaz(`  EKRAN · durumlar ${JSON.stringify(p2.durumlar)} · onay kutusu ${p2.onayVar} · ${kisa(p2.metin, 600)}`);
  if (p162) {
    k_("2a · iki pasif de 'serbest' (uymuyor, sayılmaz); 'Anladım' kutusu var; iptal edilmiş hareket sayısı yazıyor",
      [p2.durumlar, p2.onayVar, /1 iptal edilmiş hareket/.test(p2.metin)], [["serbest", "serbest"], true, true]);
    k_("2b · işletme uyarısı: ayrım artık KULLANILAMAZ, yalnız teknik engel kalkar", [/ayrımı bu kartta artık KULLANILAMAZ/.test(p2.metin), /işletme açısından doğru seçim olduğunu göstermez/.test(p2.metin)], [true, true]);
  } else {
    k_("2a · (156) iki pasif de 'engel': sunucu pasifleri sayar; onay kutusu yok", [p2.durumlar, p2.onayVar, /162\) kurulu değil/.test(p2.metin)], [["engel", "engel"], false, true]);
  }

  if (p162) {
    yaz("\n■ 3 · Kutu işaretlenmeden Kaydet");
    const r3 = rpcSay(A); await kaydet(sa, "h-sg");
    const t3 = await toastlar(sa); yaz(`  bildirim: ${kisa(t3, 200)}`);
    k_("3 · hiçbir şey gönderilmedi; kart boyut kaldı; ileti kutuyu istiyor", [rpcSay(A) - r3, (await durum("h-sg")).alan, /Anladım/.test(t3)], [0, "renksiz/boyut", true]);
    yaz("\n■ 4 · Kutu işaretli Kaydet");
    // Geri dönüş istemcisinde (1.744.125 = 120 kodu) kutu yok: Kaydet doğrudan gider (sınama düşmesin, sonuç kayda geçsin).
    if (p2.onayVar) await kapsam(sa, "h-sg").locator("[data-hy-pasif-onay]").first().check();
    await kaydet(sa, "h-sg");
  } else {
    yaz("\n■ 4 · Kaydet (156)"); await kaydet(sa, "h-sg");
  }
  const t4 = await toastlar(sa), d4 = await durum("h-sg"), p4 = await pasifBilgi(sa, "h-sg"), v4 = await sgVeri();
  yaz(`  bildirim: ${kisa(t4, 300)}`); yaz(`  SUNUCU · ${JSON.stringify(d4)} · varyant ${v4[0]} · hareket ${v4[1]} · EKRAN yapı ${await ekranYapi(sa, "h-sg")} · pasif ${p4.sayi}`);
  if (p162) {
    k_("4a · sunucu kabul etti: kart renksiz/olcusuz, sürüm 12; ekran aynı; çakışma şeridi yok",
      [d4.alan, d4.surum, await ekranYapi(sa, "h-sg"), CAKISMA.test(await sa.evaluate(() => document.body.innerText))], ["renksiz/olcusuz", 12, "renksiz/olcusuz", false]);
    k_("4b · pasif varyantlar SİLİNMEDİ (pasif), iptal edilmiş geçmiş DURUYOR; kartta hâlâ görünür", [v4[0], v4[1], p4.sayi],
      ["v-sg-4=false,v-sg-8=false", "h-sg-1=true,h-sg-2=true", 2]);
  } else {
    k_("4 · (156) KR122: kart boyut kaldı", [/KR122|uymuyor/.test(t4), d4.alan], [true, "renksiz/boyut"]);
  }

  yaz("\n■ 5 · KART-SK (belirlenmemiş; pasif 4 MM'de GEÇERLİ +7 hareket = stok 7) › Belirle › Renksiz / Ölçüsüz");
  await kartAc(sa, "KART-SK"); await ac(sa, "h-sk", "renksiz", "olcusuz");
  const p5 = await pasifBilgi(sa, "h-sk"); yaz(`  EKRAN · durumlar ${JSON.stringify(p5.durumlar)} · ${kisa(p5.metin, 400)}`);
  k_("5a · pasif ENGELLİYOR ve nedeni yazıyor; onay kutusu yok", [p5.durumlar, p5.onayVar, p162 ? /stoğu var \(7\)/.test(p5.metin) : /162\) kurulu değil/.test(p5.metin)], [["engel"], false, true]);
  await kaydet(sa, "h-sk"); const t5 = await toastlar(sa); yaz(`  bildirim: ${kisa(t5, 300)}`);
  k_("5b · Kaydet → KR122 iletisi (pasif sayıldığı ve nedeni); kart değişmedi",
    [/varyantı \(1 pasif\)|varyantı seçilen/.test(t5), p162 ? /pasif varyant sayılıyor çünkü: stoğu var/.test(t5) : true, (await durum("h-sk")).alan], [true, true, "∅/∅"]);

  k_("sayfa hatası yok", A.hatalar, []);
  await A.tarayici.close().catch(() => {}); await A.k.kapat().catch(() => {}); await c.end();
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  const cikti = process.env.CIKTI; if (cikti) fs.writeFileSync(cikti, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
