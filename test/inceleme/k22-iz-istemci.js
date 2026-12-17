#!/usr/bin/env node
// K22 — İŞLEM İZİ + 7b-3 KALAN ÜÇ ÖLÇÜM, GERÇEK İSTEMCİ (dilim 6, 946; YALNIZ YEREL — canlıya bağlanmaz). K21'in istemci tarafı.
// Kullanıcı (17 Aralık): "7b-3'te kalan üç ölçümü bitiş listesinde tut: fatura ekranı, çöp ekranı ve kullanıcı/yetki değişiminde yerel kopyalar.
// Bunları ilgili kapanış koşusunda tamamla; bütün eski takımları tekrar çalıştırma." + dilim 6: sunucu kimliği, iz işlemle birlikte,
// geçmiş görme tutar / açıklama açmaz.
// Uygulama gerçek PG köprüsüyle (test/gercek-pg-kopru.js) açılır. Taban: M7b4 kurulu temiz kurulum kopyası (K22_SABLON, varsayılan tk_m7b4;
// 'teklif' bayrağı AÇIK). ROLLER: g (yalnız geçmiş görme; teklif / fatura tutarını görmez), t (cari+alış+satış, geçmiş görme YOK),
// tg (hepsi + geçmiş görme).
// ÖLÇÜLEN (rol başına, ayrı tarayıcı):
//   A dönüşüm: istemci isteği `olusturan` TAŞIMAZ; istemci ayrıca günlük POST'u yapmaz; sunucuda TEK iz, sunucu kimliğiyle.
//   B Günlük ekranı: başka kullanıcının satırında ad yalnız geçmiş görme izni olana görünür; öteki «Gizli»; kendi kaydı «Siz»/ad; e-posta yok.
//   C çöp ekranı (7b-3 kalan): çöpteki teklif görmeyende maskeli (tutar / not tohumu yok); görende tutar yolu açık.
//   D fatura ekranı (7b-3 kalan): görmeyen maskeli taslağı KAYDEDEMEZ (sunucu satırı aynen); gören kaydeder, hazırlayan adı sunucudan.
// Ayrıca E (tek tarayıcı): kullanıcı / yetki değişiminde yerel kopya (`teklif:data`, `fatura:data`) — t girer, çıkar, g girer; sonra t'nin yetkisi
//   sunucuda daraltılıp yeniden açılır.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k22-iz-istemci.js [rol…|E]
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");
const { girisYap } = require("../ekran/ortak-ekran.js");
const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K22_SABLON || "tk_m7b4";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const yetki = (fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }])), ...(fiyat ? { fiyat } : {}) });
const TAM = { cariGor: true, alisGor: true, satisGor: true };
const K = {
  g: { id: "k22-g", ad: "Yalnız Geçmiş", kullaniciAdi: "k22g", eposta: "k22g@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ gecmisGor: true }), bulutHesabi: true },
  t: { id: "k22-t", ad: "Tam Kişi", kullaniciAdi: "k22t", eposta: "k22t@atolye.local", rol: "Kullanıcı", yetkiler: yetki(TAM), bulutHesabi: true },
  tg: { id: "k22-tg", ad: "Tam Geçmiş", kullaniciAdi: "k22tg", eposta: "k22tg@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ ...TAM, gecmisGor: true }), bulutHesabi: true },
  e: { id: "k22-e", ad: "Eski Satış Kişisi", kullaniciAdi: "k22e", eposta: "k22e@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true }), bulutHesabi: true },
};
const GEC = { g: true, t: false, tg: true };
const GORUR = { g: false, t: true, tg: true };      // teklif + fatura tutarını / notunu görür
const FIYAT = 7654321.12;
const NOT = "GIZLI-NOT-K22";
const FNOT = "FATURA-GIZLI-NOT-K22";
const trSayi = (x) => Number(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bicimler = (x) => [...new Set([trSayi(x), Number(x).toLocaleString("tr-TR", { maximumFractionDigits: 2 }), String(x)])];
const YASAK = [...bicimler(FIYAT), ...bicimler(FIYAT * 4), NOT, FNOT];
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const kalem = (id, beden, miktar, fiyat) => ({ id, urunId: "k22-u", urunAd: "K22 Bot", renk: "Siyah", beden, miktar, birim: "çift", paraBirimi: "TRY", birimFiyat: fiyat, kdvOrani: 10, not: "KALEM-NOT-K22" });
const teklif = (id, no, kalemler, o = {}) => ({ id, teklifNo: no, cariId: "k22-cari", tarih: "2026-12-17", gecerlilikTarihi: "2027-01-31", durum: "Hazırlanıyor", not: NOT,
  defterTercihi: "Genel", kayitParaBirimi: null, olusturuldu: "2026-12-17T08:00:00.000Z", olusturan: "Eski Ad", kalemler, ...o });
const FATURA = { id: "k22-f1", fisNo: "SF-K22", cariId: "k22-cari", durum: "Taslak", ettn: "e-k22", senaryo: "EARSIVFATURA", tarih: "2026-12-17", not: FNOT, kullanici: "Eski Fatura Kişisi", olusturma: "2026-12-17T08:00:00.000Z" };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gozlem = (ad, g) => console.log(`  · [${ad}] ${JSON.stringify(g)}`);

function dbKur(kim) {
  const db = `k22_${kim}_${process.pid}`;
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${SABLON}`)}`);
  const sql = (q) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  const zaman = new Date(Date.now() - 3600e3).toISOString();
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k22-cari', 'K22 Müşteri', 'Müşteri', '{}') on conflict do nothing;
    insert into public.lst_kayit (tablo, id, veri) values
      ('teklifler', 'k22-ta', ${tirnak(JSON.stringify(teklif("k22-ta", "TKL-9201", [kalem("k22-ta1", "40", 4, FIYAT)])))}::jsonb),
      ('faturalar', ${tirnak(FATURA.id)}, ${tirnak(JSON.stringify(FATURA))}::jsonb);
    insert into public.cop (id, tur, baslik, veri, silen) values ('k22-cop1', 'teklif', 'Teklif TKL-9300',
      ${tirnak(JSON.stringify({ id: "k22-cop1", tur: "teklif", baslik: "Teklif TKL-9300", zaman: new Date(Date.now() - 7200e3).toISOString(), silen: "x", ozet: "K22 Müşteri · 1 kalem", veri: teklif("k22-tc", "TKL-9300", [kalem("k22-tc1", "40", 2, FIYAT)]) }))}::jsonb, 'x');
    insert into public.gunluk (id, zaman, kullanici_id, kullanici_ad, eylem, kapsam, ayrinti) values
      ('g-k22-eski', ${tirnak(zaman)}, 'k22-e', 'Eski Satış Kişisi', 'Giriş yaptı', 'oturum', '{}');
    insert into public.stk_fis (id, tur, kaynak, tarih, cari_id, aile, onek, tutar, para_birimi, kdv, kalemler) values
      ('SF-K22', 'Satış', 'Cari', now(), 'k22-cari', 'stok', 'SF', 100, 'TRY', 10, ${tirnak(JSON.stringify([{ urunAd: "K22 Bot", miktar: 1, birimFiyat: 100 }]))}::jsonb);
    insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek, fis_no, fis_id, urun_ad, renk) values
      ('k22-h1', 'k22-cari', '2026-12-17', '2026-12-17T10:00:00Z', 'Borç', 110, 'TRY', 'Genel', 'K22 satış', ${tirnak(JSON.stringify({ miktar: 1, birimFiyat: 100, kdvOrani: 10, birim: "çift", kdvTutari: 10 }))}::jsonb, 'SF-K22', 'SF-K22', 'K22 Bot', 'Siyah');
    set session_replication_role = origin;`);
  return { db, sql, sil: () => { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ } } };
}
async function ac(D, ag) {
  const k = kopruKur({ veritabani: D.db });
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU); await k.bagla(s);
      await s.addInitScript(() => { window.__supabaseYenidenDenemeMs = [200, 200, 200]; });
      s.on("request", (q) => { const u = q.url(); const b = q.postData() || "";
        if (/rpc\/teklif_siparise_cevir/.test(u)) ag.cevir.push(b);
        if (/\/rest\/v1\/gunluk(\?|$)/.test(u) && q.method() === "POST") ag.gunlukPost.push(b);
        if (/rpc\/lst_yaz/.test(u)) ag.lstYaz.push(b); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  return { k, tarayici, sayfa, hatalar };
}
const basla = async (s) => { await s.waitForTimeout(800); await s.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
  const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
const bekleHazir = async (s, n = 30) => { let bos = 0; for (let i = 0; i < n; i++) {
  const d = await s.evaluate(() => ({ menu: document.querySelectorAll("[data-nav]").length, yuk: document.body.innerText.includes("Yükleniyor"),
    sifre: [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null), bosKok: !!window.__App && !!document.getElementById("kok") && !document.getElementById("kok").childElementCount })).catch(() => ({}));
  if (d.sifre) return "giris"; if (d.menu && !d.yuk) return "hazir";
  bos = d.bosKok ? bos + 1 : 0; if (bos >= 2) { bos = 0; await basla(s); } await s.waitForTimeout(1000); } return "zaman"; };
const gir = async (s, kim) => { await basla(s); let d = await bekleHazir(s); if (d === "giris") { await girisYap(s, K[kim].kullaniciAdi); d = await bekleHazir(s); } await s.waitForTimeout(3000); return d; };
const cikis = async (s) => {
  await s.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); }); await s.waitForTimeout(500);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^(Evet|Çıkış Yap|Çık)$/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(2500); await basla(s); };
const metin = (s) => s.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
const depo = (s, anahtar) => s.evaluate(async (a) => { try { const o = await window.storage.get(a); return o && o.value ? String(o.value) : ""; } catch (e) { return ""; } }, anahtar);
const sizan = (m) => YASAK.filter((t) => String(m).includes(t));

async function rolOlc(kim) {
  console.log(`\n── ${kim} (geçmiş görme ${GEC[kim] ? "VAR" : "yok"}; teklif / fatura tutarını ${GORUR[kim] ? "görür" : "görmez"}) ──`);
  const D = dbKur(kim); const ag = { cevir: [], gunlukPost: [], lstYaz: [] };
  const { k, tarayici, sayfa, hatalar } = await ac(D, ag);
  try {
    k_(`${kim} giriş`, await gir(sayfa, kim), "hazir");
    // A dönüşüm
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(500);
    await sayfa.locator('[data-ust-sekme="teklif"]').first().click({ timeout: 8000 }); await sayfa.waitForTimeout(900);
    const satir = '[data-teklif-satir="TKL-9201"]';
    if (!(await sayfa.locator(`${satir} [data-teklif-donustur]`).count())) { await sayfa.locator(`${satir} > button`).first().click(); await sayfa.waitForTimeout(500); }
    await sayfa.locator(`${satir} [data-teklif-donustur]`).first().click();
    for (let i = 0; i < 40 && Number(D.sql("select count(*) from public.siparisler where ek->>'teklifId'='k22-ta'")) === 0; i++) await sayfa.waitForTimeout(250);
    await sayfa.waitForTimeout(2000);
    k_(`${kim} A sunucuda TEK sipariş`, Number(D.sql("select count(*) from public.siparisler where ek->>'teklifId'='k22-ta'")), 1);
    k_(`${kim} A istek 'olusturan' taşımıyor`, ag.cevir.length >= 1 && ag.cevir.every((b) => !/olusturan/.test(b)), true);
    k_(`${kim} A istemci günlüğe 'dönüştü' POST'u atmadı`, ag.gunlukPost.filter((b) => /Teklif siparişe dönüştü/.test(b)).length, 0);
    const iz = D.sql("select kullanici_id || '|' || kullanici_ad || '|' || kapsam || '|' || (ayrinti->>'sunucu') from public.gunluk where eylem like 'Teklif siparişe dönüştü%'").split("\n");
    k_(`${kim} A sunucuda TEK iz, sunucu kimliğiyle`, iz, [`${K[kim].id}|${K[kim].kullaniciAdi}|siparis|true`]);
    // B Günlük ekranı
    await O.modulAc(sayfa, "Günlük"); await sayfa.waitForTimeout(2500);
    const gm = await metin(sayfa);
    gozlem(`${kim} B Günlük metni (kısa)`, gm.slice(gm.indexOf("Günlük"), gm.indexOf("Günlük") + 260));
    k_(`${kim} B başka kullanıcının adı ${GEC[kim] ? "görünür" : "görünmez"}`, gm.includes("Eski Satış Kişisi"), GEC[kim]);
    k_(`${kim} B gizli kişi «Gizli» yazıyor`, /(?<![A-Za-z-])Gizli(?![A-Za-z-])/.test(gm), !GEC[kim]);
    k_(`${kim} B kendi kaydı ${GEC[kim] ? "adıyla" : "«Siz»"}`, GEC[kim] ? gm.includes(K[kim].kullaniciAdi) : /(?<![A-Za-z-])Siz(?![A-Za-z-])/.test(gm), true);
    k_(`${kim} B e-posta yok`, /@atolye\.local/.test(gm), false);
    // C çöp ekranı
    await sayfa.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click(); await sayfa.waitForTimeout(500);
    await sayfa.locator('[data-tanim-sekme="cop"]').first().click(); await sayfa.waitForTimeout(1800);
    const cm = await metin(sayfa);
    if (process.env.K22_TANI) console.log("     ÇÖP:", cm.slice(cm.indexOf("Çöp"), cm.indexOf("Çöp") + 1700), "\n     KARTLAR:", await sayfa.evaluate(() => [...document.querySelectorAll("[data-cop-kart]")].map((d) => d.getAttribute("data-cop-kart"))));
    k_(`${kim} C çöpte teklif kartı görünüyor`, /TKL-9300/.test(cm), true);
    await sayfa.locator('[data-cop-kart="Teklif TKL-9300"]').first().click().catch(() => {}); await sayfa.waitForTimeout(800);
    const cm2 = await metin(sayfa);
    k_(`${kim} C çöp ekranında ${GORUR[kim] ? "—" : "görmeyende"} tutar / not tohumu`, GORUR[kim] ? [] : sizan(cm2), []);
    k_(`${kim} C NaN / undefined yok`, /\bNaN\b|undefined/.test(cm2), false);
    gozlem(`${kim} C çöp ekranı tutar görünür mü`, bicimler(FIYAT).some((t) => cm2.includes(t)));
    // D fatura ekranı
    await O.modulAc(sayfa, "Fişler"); await sayfa.waitForTimeout(1200);
    await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(150);
    await sayfa.getByText("SF-K22", { exact: true }).filter({ visible: true }).first().click({ timeout: 8000 }); await sayfa.waitForTimeout(700);
    await O.sagTikSec(sayfa, '[data-fis-kart="SF-K22"]', "fatura"); await sayfa.waitForTimeout(1200);
    const pencere = await sayfa.locator("[data-fatura-penceresi]").count();
    k_(`${kim} D fatura penceresi açıldı`, pencere, 1);
    if (pencere) {
      const fm = await metin(sayfa);
      k_(`${kim} D pencerede ${GORUR[kim] ? "—" : "görmeyende"} not tohumu`, GORUR[kim] ? [] : sizan(fm), []);
      k_(`${kim} D NaN / undefined yok`, /\bNaN\b|undefined/.test(fm), false);
      const once = D.sql("select md5(veri::text) from public.lst_kayit where tablo='faturalar' and id='k22-f1'");
      ag.lstYaz.length = 0;
      await sayfa.locator("[data-fatura-kaydet]").click(); await sayfa.waitForTimeout(2500);
      const sonra = D.sql("select md5(veri::text) from public.lst_kayit where tablo='faturalar' and id='k22-f1'");
      const fk = D.sql("select veri->>'kullanici' from public.lst_kayit where tablo='faturalar' and id='k22-f1'");
      if (GORUR[kim]) {
        k_(`${kim} D gören kaydedebildi (kayıt değişti)`, once !== sonra, true);
        k_(`${kim} D hazırlayan adı sunucudan değil istemciden DEĞİL: saklı değer korundu`, fk, "Eski Fatura Kişisi");
      } else {
        k_(`${kim} D görmeyen maskeli taslağı kaydedemez: sunucu satırı aynen`, once === sonra, true);
        k_(`${kim} D görmeyen için kayıt isteği hiç gitmedi`, ag.lstYaz.filter((b) => /faturalar/.test(b)).length, 0);
        k_(`${kim} D ret iletisi`, /bu yoldan değiştirilemez/.test(await metin(sayfa)), true);
      }
    }
    k_(`${kim} sayfa hatası yok`, hatalar, []);
  } catch (e) { k_(`${kim} beklenmeyen hata`, String(e && e.message || e).split("\n")[0], null); } finally {
    await tarayici.close().catch(() => {}); if (k.kapat) await k.kapat().catch(() => {}); D.sil();
  }
}

// E: kullanıcı / yetki değişiminde yerel kopyalar.
async function yerelKopyaOlc() {
  console.log("\n── E yerel kopyalar: kullanıcı değişimi + yetki daralması ──");
  const D = dbKur("e"); const ag = { cevir: [], gunlukPost: [], lstYaz: [] };
  const { k, tarayici, sayfa, hatalar } = await ac(D, ag);
  const durum = async (ad) => { const t = await depo(sayfa, "teklif:data"); const f = await depo(sayfa, "fatura:data");
    const anah = await sayfa.evaluate(async () => { try { const r = await window.storage.list(""); return (r && r.keys) || []; } catch (e) { return []; } });
    gozlem(`${ad} yerel`, { teklifBayt: t.length, faturaBayt: f.length, tutarVar: sizan(t + f).length > 0, anahtarlar: anah.filter((x) => /teklif|fatura|bekleyen|park/.test(x)).slice(0, 8) });
    return { t, f, tohum: sizan(t + f) }; };
  try {
    k_("E tg girdi", await gir(sayfa, "tg"), "hazir");
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(500); await sayfa.locator('[data-ust-sekme="teklif"]').first().click({ timeout: 8000 }); await sayfa.waitForTimeout(1500);
    // Yerel kopya yalnız YAZMADA oluşur (okuma yerel kopya yazmaz): gören kullanıcı bir teklif durumunu değiştirir → saveTeklifler → teklif:data.
    await sayfa.locator('[data-teklif-satir="TKL-9201"] > button').first().click().catch(() => {}); await sayfa.waitForTimeout(500);
    await sayfa.locator('[data-teklif-satir="TKL-9201"] [data-teklif-gonderildi]').first().click().catch(() => {}); await sayfa.waitForTimeout(3000);
    let d = await durum("E1 görende (tg)");
    gozlem("E1 teklif sunucuda durumu", D.sql("select veri->>'durum' from public.lst_kayit where tablo='teklifler' and id='k22-ta'"));
    k_("E1 gören kullanıcının yerel kopyasında teklif var (kopya kullanılıyor)", d.t.includes("TKL-9201"), true);
    await cikis(sayfa);
    k_("E2 g girdi", await gir(sayfa, "g"), "hazir");
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(500); await sayfa.locator('[data-ust-sekme="teklif"]').first().click({ timeout: 8000 }); await sayfa.waitForTimeout(1500);
    d = await durum("E2 görmeyene geçişten sonra (g)");
    k_("E2 kullanıcı değişince önceki kullanıcının tutar / not tohumu yerel kopyada KALMADI", d.tohum, []);
    const ekran = await metin(sayfa);
    k_("E2 görmeyen ekranında tohum yok", sizan(ekran), []);
    await cikis(sayfa);
    // yetki daralması: tg → sunucuda satisGor/cariGor/alisGor kaldırılır
    k_("E3 tg yeniden girdi", await gir(sayfa, "tg"), "hazir");
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(500); await sayfa.locator('[data-ust-sekme="teklif"]').first().click({ timeout: 8000 }); await sayfa.waitForTimeout(1500);
    // yerel kopyayı yeniden oluştur (yazma): kopya VAR iken yetki daraltılsın (aksi hâlde E4 boş kopyayı ölçerdi)
    await sayfa.locator('[data-teklif-durum-filtre="Tümü"]').first().click().catch(() => {}); await sayfa.waitForTimeout(300);
    await sayfa.locator('[data-teklif-satir="TKL-9201"] > button').first().click().catch(() => {}); await sayfa.waitForTimeout(500);
    await sayfa.locator('[data-teklif-satir="TKL-9201"] [data-teklif-kopyala]').first().click().catch(() => {}); await sayfa.waitForTimeout(3000);
    d = await durum("E3 tg yeniden, yazmadan sonra (kopya sahipli)");
    k_("E3 daraltmadan ÖNCE yerel kopya var (ölçüm anlamlı)", d.t.includes("TKL-9201"), true);
    D.sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when x->>'id'='k22-tg' then jsonb_set(x, '{yetkiler,fiyat}', '{"gecmisGor": true}') else x end) from jsonb_array_elements(veri->'kullanicilar') x)) where id='tekil'`);
    await sayfa.reload(); await basla(sayfa);
    let ds = await bekleHazir(sayfa); if (ds === "giris") ds = (await gir(sayfa, "tg"));
    await sayfa.waitForTimeout(3500);
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(500); await sayfa.locator('[data-ust-sekme="teklif"]').first().click({ timeout: 8000 }).catch(() => {}); await sayfa.waitForTimeout(1500);
    d = await durum("E4 yetki daraldıktan sonra (tg)");
    k_("E4 yetki daralınca yerel kopyada tutar / not tohumu KALMADI", d.tohum, []);
    k_("E4 ekranda tohum yok", sizan(await metin(sayfa)), []);
    k_("E sayfa hatası yok", hatalar, []);
  } catch (e) { k_("E beklenmeyen hata", String(e && e.message || e).split("\n")[0], null); } finally {
    await tarayici.close().catch(() => {}); if (k.kapat) await k.kapat().catch(() => {}); D.sil();
  }
}

(async () => {
  console.log(`# K22 — işlem izi + 7b-3 kalan ölçümler, gerçek istemci; şablon ${SABLON}; 'teklif' bayrağı açık (yalnız k22_<rol>_<pid> kopyaları)`);
  try {
    const arg = process.argv.slice(2);
    for (const kim of (arg.length ? arg.filter((a) => a !== "E") : ["g", "t", "tg"])) await rolOlc(kim);
    if (!arg.length || arg.includes("E")) await yerelKopyaOlc();
  } catch (e) { console.error(e); kalan += 1; }
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
