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
// F (dar kapanış): fatura / teklif bekleyen yazma ve sonucu belirsiz yazma — kullanıcı ve yetki değişiminde silinmez, sahibine bağlı park.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k22-iz-istemci.js [rol…|E|F|F:<fatura|teklif>:<kes|kayip|daralma>]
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
async function ac(D, ag, ekRota) {
  const k = kopruKur({ veritabani: D.db });
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU); await k.bagla(s);
      await s.addInitScript(() => { window.__supabaseYenidenDenemeMs = [200, 200, 200]; });
      s.on("request", (q) => { const u = q.url(); const b = q.postData() || "";
        if (/rpc\/teklif_siparise_cevir/.test(u)) ag.cevir.push(b);
        if (/\/rest\/v1\/gunluk(\?|$)/.test(u) && q.method() === "POST") ag.gunlukPost.push(b);
        if (/rpc\/lst_yaz/.test(u) && !ekRota) ag.lstYaz.push(b); });
      if (ekRota) await ekRota(s);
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

// F: BEKLEYEN YAZMA / BELİRSİZ İŞLEM — fatura ve teklif (dar kapanış, 17 Aralık). Kullanıcı: "Faturanın yerel kopyasını kullanıcı ve yetki
// değişiminde hedefli ölç. Yeniden okunabilir önbellek silinebilir; bekleyen yazma ve belirsiz işlem silinemez, sahibine bağlı korunmalı. Teklif
// temizliğinde de bu ayrımı doğrula." KİPLER: kes = yazma ağda kesilir (bekleyen); kayip = İLK yazma sunucuya ULAŞIR, yanıtı tarayıcıya
// ulaşmaz (sonucu belirsiz); daralma = bekleyen varken sahibinin görme yetkisi sunucuda daraltılır. Sıra: tg yazar (bekleyen oluşur) →
// [kes/kayip: çıkar, g girer] / [daralma: yetki daralır, sayfa yenilenir] → ölç (silinmedi, park edildi, başkası adına / daralmış yetkiyle
// gönderilmedi, içerik görünmez) → sahibi / yetki geri → ağ açılır → ölç (geri kondu; gönderildi ya da incelemede — KAYBOLMADI).
async function bekleyenOlc(tur, kip) {
  const etiket = `F ${tur}/${kip}`;
  console.log(`\n── ${etiket} ──`);
  const D = dbKur(`f${tur[0]}${kip[0]}`); const ag = { cevir: [], gunlukPost: [], lstYaz: [], kesildi: 0, kayip: false };
  const hedef = tur === "fatura" ? "faturalar" : "teklifler";
  let kes = false; let oturumdaki = "tg";
  const { k, tarayici, sayfa, hatalar } = await ac(D, ag, async (s) => {
    await s.route(/\/rest\/v1\/rpc\/lst_yaz/, async (r) => {
      const b = r.request().postData() || "";
      if (r.request().method() === "POST" && b.includes(`"${hedef}"`)) ag.lstYaz.push({ kim: oturumdaki, kes });
      if (kes && r.request().method() === "POST" && b.includes(`"${hedef}"`)) {
        ag.kesildi += 1;
        if (kip === "kayip" && !ag.kayip) { ag.kayip = true; try { await k.__yanitla(r.request()); } catch (e) { /* */ } }
        return r.abort("internetdisconnected");
      }
      return r.fallback();
    });
  });
  const sunucu = () => tur === "fatura" ? D.sql("select md5(veri::text) from public.lst_kayit where tablo='faturalar' and id='k22-f1'")
    : D.sql("select veri->>'durum' from public.lst_kayit where tablo='teklifler' and id='k22-ta'");
  const durum = async () => {
    const ls = await sayfa.evaluate(() => { const o = {}; for (const a of Object.keys(localStorage)) o[a] = localStorage.getItem(a); return o; });
    const js = (a) => { try { return JSON.parse(ls[a] || "null") || {}; } catch (e) { return { "?": 1 }; } };
    const yazma = Object.keys(js("bekleyen:yazma")); const kayit = Object.keys(js("bekleyen:kayitlar")); const inc = js("bekleyen:inceleme");
    const park = Object.keys(ls).filter((x) => x.startsWith("bekleyen:park@"));
    const parkMetni = park.map((a) => ls[a]).join("");
    const canli = await depo(sayfa, `${tur}:data`);
    return { bekleyen: yazma.includes(`${tur}:data`) || kayit.includes(hedef), inceleme: Object.keys(inc), park: park.map((x) => x.replace(/@[^/]*\//, "@<firma>/").replace(/#\d+$/, "#<damga>")),
      parkTasiyor: parkMetni.includes(`${tur}:data`) || parkMetni.includes(hedef), canliTohum: sizan(canli), canliBayt: canli.length };
  };
  const yaz = async () => {
    if (tur === "fatura") {
      await O.modulAc(sayfa, "Fişler"); await sayfa.waitForTimeout(1200); await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(150);
      await sayfa.getByText("SF-K22", { exact: true }).filter({ visible: true }).first().click({ timeout: 8000 }); await sayfa.waitForTimeout(700);
      await O.sagTikSec(sayfa, '[data-fis-kart="SF-K22"]', "fatura"); await sayfa.waitForTimeout(1200);
      await sayfa.locator("[data-fatura-kaydet]").click(); await sayfa.waitForTimeout(3000);
      await sayfa.keyboard.press("Escape").catch(() => {});
    } else {
      await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(500); await sayfa.locator('[data-ust-sekme="teklif"]').first().click({ timeout: 8000 }); await sayfa.waitForTimeout(1500);
      await sayfa.locator('[data-teklif-satir="TKL-9201"] > button').first().click().catch(() => {}); await sayfa.waitForTimeout(500);
      await sayfa.locator('[data-teklif-satir="TKL-9201"] [data-teklif-gonderildi]').first().click(); await sayfa.waitForTimeout(3000);
    }
  };
  const yetki = (fiyat) => D.sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when x->>'id'='k22-tg' then jsonb_set(x, '{yetkiler,fiyat}', ${tirnak(JSON.stringify(fiyat))}::jsonb) else x end) from jsonb_array_elements(veri->'kullanicilar') x)) where id='tekil'`);
  const yenile = async (kim) => { await sayfa.reload(); await basla(sayfa); let ds = await bekleHazir(sayfa); if (ds === "giris") ds = await gir(sayfa, kim); await sayfa.waitForTimeout(3500); return ds; };
  try {
    k_(`${etiket} tg girdi`, await gir(sayfa, "tg"), "hazir");
    const s0 = sunucu();
    kes = true;
    await yaz();
    const d1 = await durum(); gozlem(`${etiket} 1 yazmadan sonra`, d1);
    k_(`${etiket} 1 yazma ağda kesildi`, ag.kesildi > 0, true);
    k_(`${etiket} 1 bekleyen defterde ${tur} yazması var`, d1.bekleyen, true);
    k_(`${etiket} 1 sunucu ${kip === "kayip" ? "DEĞİŞTİ (yanıt kayboldu → sonuç istemci için belirsiz)" : "değişmedi"}`, sunucu() !== s0, kip === "kayip");
    const s1 = sunucu();
    if (kip === "daralma") {
      yetki({ gecmisGor: true });
      ag.lstYaz.forEach((x) => { x.once = true; });
      oturumdaki = "tg-daralmis";
      k_(`${etiket} 2 yetki daraldı, sayfa açıldı`, await yenile("tg"), "hazir");
    } else {
      await cikis(sayfa); oturumdaki = "g";
      k_(`${etiket} 2 g girdi`, await gir(sayfa, "g"), "hazir");
    }
    await O.modulAc(sayfa, tur === "fatura" ? "Fişler" : "Sipariş"); await sayfa.waitForTimeout(1500);
    const d2 = await durum(); gozlem(`${etiket} 2 ${kip === "daralma" ? "daralmadan" : "kullanıcı değişiminden"} sonra`, d2);
    k_(`${etiket} 2 bekleyen SİLİNMEDİ: sahibine bağlı park edildi`, [d2.park.length > 0, d2.parkTasiyor], [true, true]);
    k_(`${etiket} 2 canlı defterde ${tur} bekleyeni yok (başkası / daralmış yetki gönderemez)`, d2.bekleyen, false);
    k_(`${etiket} 2 ${kip === "daralma" ? "daralmış oturumla" : "g oturumuyla"} ${tur} yazması GİTMEDİ`, ag.lstYaz.filter((x) => x.kim !== "tg").length, 0);
    k_(`${etiket} 2 sunucu aynı (park gönderilmedi)`, sunucu(), s1);
    k_(`${etiket} 2 canlı yerel kopyada tohum yok`, d2.canliTohum, []);
    k_(`${etiket} 2 ekranda tohum yok`, sizan(await metin(sayfa)), []);
    // sahibi / yetki geri, ağ açık
    kes = false;
    if (kip === "daralma") { yetki({ ...TAM, gecmisGor: true }); oturumdaki = "tg"; k_(`${etiket} 3 yetki geri, sayfa açıldı`, await yenile("tg"), "hazir"); }
    else { await cikis(sayfa); oturumdaki = "tg"; k_(`${etiket} 3 tg yeniden girdi`, await gir(sayfa, "tg"), "hazir"); }
    const sahipParki = (d) => d.park.filter((x) => x.includes("k22tg"));
    const bekle3 = async () => { for (let i = 0; i < 30; i++) { const d = await durum(); if (!d.bekleyen && !sahipParki(d).length) break; await sayfa.waitForTimeout(500); } await sayfa.waitForTimeout(1500); };
    await bekle3();
    let d3 = await durum(); let acilis = 1;
    gozlem(`${etiket} 3a sahibi geri geldiği ilk açılış`, { ...d3, sunucu: sunucu() === s0 ? "ilk hâl" : "değişti", tgGonderim: ag.lstYaz.filter((x) => x.kim === "tg" && !x.kes).length });
    // BULGU (947 ölçümü): kullanıcı değişiminden dönüşte genel sahiplik parkı geri konduktan hemen sonra mali önbellek kararı (049
    // yerelMaliSahiplikUygula) mali etiketi önceki kullanıcıda gördüğü için demeti sahibinin adına «~CAS» ile yeniden park ediyor; geri koyma
    // bir sonraki açılışa kalıyor. Kayıp yok, başkası adına gönderim yok — ikinci açılış ölçülür ve açılış sayısı raporlanır.
    // «kayip» kipinde yazma 1. adımda sunucuya ulaşmıştır; koşul sunucunun ilk hâline değil, SAHİBİN PARKININ hâlâ durmasına bakar
    // (belirsiz işlem sahibine bağlı bekliyor mu — 947 ilk koşusunda sunucu koşulu yüzünden ikinci açılış atlanıyordu).
    if (sahipParki(d3).length) {
      acilis = 2; await yenile("tg"); await bekle3(); d3 = await durum();
      gozlem(`${etiket} 3b sahibin ikinci açılışı`, { ...d3, sunucu: sunucu() === s0 ? "ilk hâl" : "değişti", tgGonderim: ag.lstYaz.filter((x) => x.kim === "tg" && !x.kes).length });
    }
    gozlem(`${etiket} 3 gönderim kaçıncı açılışta`, sunucu() !== s0 || kip === "kayip" ? acilis : "gönderilmedi");
    const gitti = sunucu() !== s0;
    k_(`${etiket} 3 KAYBOLMADI: sunucuya ulaştı ya da incelemede / parkta duruyor`, gitti || d3.inceleme.length > 0 || d3.park.length > 0, true);
    k_(`${etiket} 3 sahibinin kendi oturumuyla gönderildi (ya da incelemede)`, (gitti && ag.lstYaz.some((x) => x.kim === "tg" && !x.kes)) || d3.inceleme.length > 0, true);
    if (tur === "teklif") k_(`${etiket} 3 sunucuda teklif durumu`, sunucu(), "Gönderildi");
    k_(`${etiket} 3 sahibinin parkı çözüldü (bekleyen belirsiz iş kalmadı ya da incelemede)`, sahipParki(d3).length === 0 || d3.inceleme.length > 0, true);
    k_(`${etiket} sayfa hatası yok`, hatalar, []);
  } catch (e) { k_(`${etiket} beklenmeyen hata`, String(e && e.message || e).split("\n")[0], null); } finally {
    await tarayici.close().catch(() => {}); if (k.kapat) await k.kapat().catch(() => {}); D.sil();
  }
}

// L: KULLANICI LİSTESİ + ORTAK CİHAZDA GİRİŞ (948, M7b4 §10). Kullanıcı (17 Aralık): "Yönetici tam kullanıcı listesini görsün; diğer kullanıcıya
// uygulamanın çalışması için gereken en az bilgi dönsün. E-posta gerekmeyen yanıtlarda bulunmasın. Giriş ve yetki çözümlemesini bozmayacak dar
// çözüm." Ölçülen: Yönetici olmayanın cihazındaki liste (başkasının e-postası yok), maskeli listeyle Tanımlar kaydı (sunucudaki e-postalar
// korunur), aynı cihazda başka kullanıcının adla girişi (türetilmiş e-posta) ve türetilmemiş e-postalı kişinin e-postayla girişi.
async function girisOlc() {
  console.log(`\n── L kullanıcı listesi + ortak cihazda giriş (948) ──`);
  const OZ = { id: "k22-oz", ad: "Özel Kişi", kullaniciAdi: "k22oz", eposta: "k22oz@ornek.local", rol: "Kullanıcı", yetkiler: yetki(), bulutHesabi: true };
  // Listede bir Yönetici olmalı (gerçek kurulum gibi): yoksa uygulama "Yönetici kalmadı" korumasıyla oturumdaki kişiyi Yönetici yapıp
  // listeyi yazmaya çalışır (ölçüldü: sunucu kullanıcı korumasıyla reddeder) — o, maskeli liste değil fikstür eksikliğidir.
  const YN = { id: "k22-y", ad: "Yönetici Kişi", kullaniciAdi: "k22y", eposta: "k22y@atolye.local", rol: "Yönetici", yetkiler: {}, bulutHesabi: true };
  const TN = { id: "k22-tn", ad: "Tanım Kişi", kullaniciAdi: "k22tn", eposta: "k22tn@atolye.local", rol: "Kullanıcı",
    yetkiler: { ...yetki(), tanimlar: { goruntuleme: true, duzenleme: true } }, bulutHesabi: true };
  K.oz = OZ; K.tn = TN; K.y = YN;
  const D = dbKur("l");   // (küçük harf: veritabanı adı) dbKur listeyi Object.values(K) ile kurar → oz ve tn dahil
  const liste = () => D.sql("select string_agg((k ->> 'id') || ':' || coalesce(k ->> 'rol', '') || ':' || coalesce(k ->> 'eposta', '-'), ',' order by k ->> 'id') from public.tanimlar t, jsonb_array_elements(t.veri -> 'kullanicilar') k where t.id = 'tekil'");
  const l0 = liste();
  const ag = { cevir: [], gunlukPost: [], lstYaz: [] };
  const { k, tarayici, sayfa, hatalar } = await ac(D, ag);
  const tanYanit = [];
  sayfa.on("response", async (y) => { const u = y.url(); if (/\/rest\/v1\/(tanimlar|rpc\/tanimlar_oku)/.test(u) && y.request().method() !== "GET" || /rpc\/tanimlar_oku/.test(u)) {
    let g = ""; try { g = (await y.text()).slice(0, 160); } catch (e) { /* */ } tanYanit.push(`${y.request().method()} ${u.replace(/^.*\/rest\/v1\//, "")} ${y.status()} ${y.status() >= 400 ? g : ""}`); } });
  const govde = []; sayfa.on("request", (q) => { if (q.method() === "PATCH" && /\/rest\/v1\/tanimlar/.test(q.url())) { try { govde.push(JSON.parse(q.postData()).veri.kullanicilar); } catch (e) { /* */ } } });
  const konsol = []; sayfa.on("console", (m) => { const x = m.text(); if (/Tanımlar|tanimlar|42501|yetki/i.test(x)) konsol.push(x.slice(0, 200)); });
  try {
    k_("L1 tn (Yönetici değil, Tanımlar düzenler) adla giriş", await gir(sayfa, "tn"), "hazir");
    const yerel = JSON.parse((await depo(sayfa, "tanimlar:data")) || "{}");
    const yk = yerel.kullanicilar || [];
    k_("L2 cihazdaki listede başkasının e-postası / yetkisi yok, kendi kaydı tam", {
      sayi: yk.length, otekiEposta: yk.filter((u) => u.id !== "k22-tn" && (u.eposta || u.yetkiler)).length, ben: (yk.find((u) => u.id === "k22-tn") || {}).eposta || null,
      ozGizli: !!(yk.find((u) => u.id === "k22-oz") || {}).epostaGizli },
      { sayi: Object.keys(K).length, otekiEposta: 0, ben: TN.eposta, ozGizli: true });
    // Maskeli listeyle Tanımlar kaydı EKRANDAN (Tanımlar / Ayarlar › Ürün › Renk; ekran-tanim-tazele ile aynı adımlar): uygulama kendi yolundan
    // yazar (tekilYaz → tanimSurumlu: tanimlar_oku → birleştir → sürümlü PATCH, dönüş yalnız id / surum).
    let r = "sekme yok";
    const dugme = sayfa.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first();
    if (await dugme.count()) {
      await dugme.click(); await sayfa.waitForTimeout(600);
      await sayfa.locator('[data-tanim-sekme="urun"]').first().click(); await sayfa.waitForTimeout(300);
      await sayfa.evaluate(() => { const b = document.querySelector('[data-urun-alt="renk"]'); if (b) b.click(); }); await sayfa.waitForTimeout(600);
      const kutu = sayfa.locator('input[placeholder="Örn. Ham Bej"]').first();
      if (await kutu.count()) { await kutu.fill("K22 Lacivert"); await kutu.press("Enter"); r = "tamam"; } else r = "renk kutusu yok";
    }
    for (let i = 0; i < 30 && D.sql("select (veri -> 'renkler') @> '[{\"ad\":\"K22 Lacivert\"}]' from public.tanimlar where id='tekil'") !== "t"; i++) await sayfa.waitForTimeout(500);
    k_("L3 maskeli listeyle Tanımlar kaydı (ekrandan renk) sunucuya yazıldı", { r, renk: D.sql("select (veri -> 'renkler') @> '[{\"ad\":\"K22 Lacivert\"}]' from public.tanimlar where id='tekil'") }, { r: "tamam", renk: "t" });
    if (process.env.K22_TANI) gozlem("L3 PATCH gövdesi kullanicilar (ilk)", govde[0]);
    gozlem("L3 Tanımlar istekleri (yazma + tanimlar_oku)", tanYanit.slice(-12)); gozlem("L3 konsol", konsol.slice(-8));
    k_("L3 sunucudaki kullanıcı listesi (id / rol / e-posta) aynen korundu", liste(), l0);
    k_("L3 sunucuda islem_izi satırı tn adına", D.sql("select count(*) from public.islem_izi where kullanici_id = 'k22-tn' and tablolar ? 'tanimlar'") !== "0", true);
    await cikis(sayfa);
    k_("L4 aynı cihazda t adla giriş (türetilmiş e-posta, maskeli liste)", await gir(sayfa, "t"), "hazir");
    await cikis(sayfa); await bekleHazir(sayfa, 8);
    // Bildirim (toast) giriş ekranında kısa görünür: metin değişiklikleri yakalanır.
    await sayfa.evaluate(() => { window.__k22Metin = []; const g = new MutationObserver(() => { const x = document.body.innerText;
      if (/e-posta adresinizle|Tanımlar'da bu kullanıcı yok|hatalı/.test(x)) window.__k22Metin.push(x.replace(/\s+/g, " ").slice(0, 400)); });
      g.observe(document.body, { childList: true, subtree: true, characterData: true }); });
    await girisYap(sayfa, OZ.kullaniciAdi); await sayfa.waitForTimeout(1500);
    const m = (await metin(sayfa)) + " " + (await sayfa.evaluate(() => (window.__k22Metin || []).join(" | ")));
    gozlem("L5 ekran / bildirim metni (kısa)", m.slice(0, 400));
    // Çıkıştan sonra veri okunamaz → bulut ön giriş ekranı (BulutGirisEkrani) ya da giriş ekranı. Adla giriş türetilmiş adresi dener: gerçek
    // Supabase'te o hesap yoksa reddedilir; sınama köprüsü her adresi kabul eder → oturum o hesapla açılır, liste maskeli gelir. Beklenen: ad
    // eşleşmesi maskeli kayda BAĞLANMAZ (100 bulut ön giriş eşleşmesi, 948), kullanıcı içeri alınmaz ve uyarılır.
    // Uyarı ölçütü DEĞİL (gözlem): köprüde türetilmiş adres de "var" sayıldığından ret iletisi gelmez; bulut ön giriş eşleşmesinin
    // "Tanımlar'da bu kullanıcı yok" bildirimi giriş ekranında çizilmez (bildirim alanı ana düzende — 948 öncesinden, ayrı UX sınırı).
    k_("L5 türetilmemiş e-postalı kişi adla: başka hesabın oturumu maskeli kayda BAĞLANMADI (içeri alınmadı)", { menu: await sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length),
      oturumKisi: await sayfa.evaluate(() => { try { return (JSON.parse(localStorage.getItem("oturum:aktif") || "null") || {}).kullaniciId || null; } catch (e) { return null; } }) }, { menu: 0, oturumKisi: null });
    await girisYap(sayfa, OZ.eposta); 
    k_("L5 aynı kişi e-postasıyla giriş", await bekleHazir(sayfa), "hazir");
    const ben = await sayfa.evaluate(() => { try { return JSON.parse(localStorage.getItem("atolye:oturum") || "{}").email || null; } catch (e) { return null; } });
    k_("L5 oturum kendi e-postasıyla", ben, OZ.eposta);
    k_("L sayfa hatası yok", hatalar, []);
  } catch (e) { k_("L beklenmeyen hata", String(e && e.message || e).split("\n")[0], null); } finally {
    await tarayici.close().catch(() => {}); if (k.kapat) await k.kapat().catch(() => {}); D.sil(); delete K.oz; delete K.tn; delete K.y;
  }
}

(async () => {
  console.log(`# K22 — işlem izi + 7b-3 kalan ölçümler, gerçek istemci; şablon ${SABLON}; 'teklif' bayrağı açık (yalnız k22_<rol>_<pid> kopyaları)`);
  try {
    const arg = process.argv.slice(2);
    for (const kim of (arg.length ? arg.filter((a) => K[a]) : ["g", "t", "tg"])) await rolOlc(kim);
    if (!arg.length || arg.includes("E")) await yerelKopyaOlc();
    // F: fatura / teklif bekleyen yazma + belirsiz işlem (arg "F" ya da "F:fatura:kes" biçiminde tek tek)
    const F_TUM = [["fatura", "kes"], ["fatura", "kayip"], ["fatura", "daralma"], ["teklif", "kes"], ["teklif", "daralma"]];
    const fSec = arg.filter((a) => a.startsWith("F:")).map((a) => a.split(":").slice(1));
    for (const [tur, kip] of (fSec.length ? fSec : (!arg.length || arg.includes("F") ? F_TUM : []))) await bekleyenOlc(tur, kip);
    if (!arg.length || arg.includes("L")) await girisOlc();
  } catch (e) { console.error(e); kalan += 1; }
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
