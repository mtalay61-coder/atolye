#!/usr/bin/env node
// K20 — TEKLİF OKUMA VE SİPARİŞE DÖNÜŞÜM, GERÇEK İSTEMCİ (7b-3, 945; YALNIZ YEREL — canlıya bağlanmaz). Sunucu ölçümü K19'un istemci tarafı.
// Kullanıcı (17 Aralık): "teklif/fatura okuma ve kopyalarını koru; tekliften siparişe dönüşümde fiyatı sunucudaki kaynak belgeden al. Gizli fiyat
// istemcide sıfıra dönüşmesin; fiyat gerçekten eksikse dönüşüm açık retle dursun. Kaynak belge değişmişse bayat önizlemeyi reddet. Yetkili ve
// yetkisiz kullanıcı, arşiv/çöp, çıktı ve yeniden gönderim yollarını hedefli ölç."
// Uygulamanın kendisi gerçek PG köprüsüyle (test/gercek-pg-kopru.js) açılır. Taban: M7b3 kurulu temiz kurulum kopyası (K20_SABLON, varsayılan
// tk_m7b3f; 'teklif' bayrağı AÇIK). ROLLER: cg (satış fiyatı izni yok), s (satış fiyatı izni), yon (Yönetici).
// ÖLÇÜLEN (rol başına):
//   A liste: teklifler maskeli yoldan (rpc/teklif_oku) okundu; görmeyende fiyat / not tohumu yok ve "gizli" yazıyor, görende fiyat var.
//   B yerel kopya (`teklif:data`): görmemesi gereken tohum yok; görmesi gereken var.
//   C PDF içeriği (html2canvas'a verilen gövde): görmeyende tohum yok / «gizli» yazıyor, NaN yok; görende fiyat var.
//   D dönüşüm: sunucuda sipariş + kalemler KAYNAK fiyatla (açık sıfır kalem 0), teklif durumu dönüşmüş; ekranda görmeyen için fiyat yok.
//   E bayat: sunucuda teklif okunduktan sonra değişti → dönüşüm reddedilir, sipariş yok, ileti.
//   F fiyatı eksik teklif → açık ret, sipariş yok.
//   G yeniden gönderim: istek sunucuda işlendi ama yanıt kayboldu (ağ kesildi) → istemcinin kendi yeniden denemesi AYNI kimliklerle gider →
//     sunucuda TEK sipariş; ileti "daha önce açılmıştı".
//   H görmeyende maskeli teklif düzenle / kopyala / sil düğmeleri yazmaz (sunucu satırı değişmez).
// Ölçülmedi: fatura penceresi ekranı (yalnız sunucu K19 R2/Y4; faturada fiyat alanı yok, yalnız kur / not maskelenir), çöp kutusu ekranı (sunucu K19 A1/A2).
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k20-teklif-fatura-istemci.js [rol…]
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");
const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K20_SABLON || "tk_m7b3f";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const yetki = (fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }])), ...(fiyat ? { fiyat } : {}) });
const K = {
  cg: { id: "k20-cg", ad: "K20 Depo", kullaniciAdi: "k20cg", eposta: "k20cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki(), bulutHesabi: true },
  s: { id: "k20-s", ad: "K20 Satış", kullaniciAdi: "k20s", eposta: "k20s@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true }), bulutHesabi: true },
  yon: { id: "k20-y", ad: "K20 Yönetici", kullaniciAdi: "k20yon", eposta: "k20yon@atolye.local", rol: "Yönetici", yetkiler: yetki(), bulutHesabi: true },
};
const GORUR = { cg: false, s: true, yon: true };
const FIYAT = 7654321.12;
const NOT = "GIZLI-NOT-K20";
const trSayi = (x) => Number(x).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bicimler = (x) => [...new Set([trSayi(x), Number(x).toLocaleString("tr-TR", { maximumFractionDigits: 2 }), String(x)])];
const YASAK = [...bicimler(FIYAT), ...bicimler(FIYAT * 4), NOT];
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const kalem = (id, beden, miktar, fiyat) => ({ id, urunId: "k20-u", urunAd: "K20 Bot", renk: "Siyah", beden, miktar, birim: "çift", paraBirimi: "TRY", ...(fiyat === undefined ? {} : { birimFiyat: fiyat }), kdvOrani: 10, not: "KALEM-NOT-K20" });
const teklif = (id, no, kalemler) => ({ id, teklifNo: no, cariId: "k20-cari", tarih: "2026-12-17", gecerlilikTarihi: "2027-01-31", durum: "Hazırlanıyor", not: NOT,
  defterTercihi: "Genel", kayitParaBirimi: null, kayitKurlari: { USD: 33.3 }, olusturuldu: "2026-12-17T08:00:00.000Z", kalemler });
const TEKLIFLER = [
  teklif("k20-ta", "TKL-9001", [kalem("k20-ta1", "40", 4, FIYAT), kalem("k20-ta2", "41", 2, 0)]),
  teklif("k20-tb", "TKL-9002", [kalem("k20-tb1", "40", 3, 111.11)]),
  teklif("k20-tc", "TKL-9003", [kalem("k20-tc1", "40", 3, undefined)]),
  teklif("k20-td", "TKL-9004", [kalem("k20-td1", "40", 5, 222.22)]),
  teklif("k20-te", "TKL-9005", [kalem("k20-te1", "40", 6, 333.33)]),
];
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gozlem = (ad, g) => console.log(`  · [${ad}] ${JSON.stringify(g)}`);

function dbKur(kim) {
  const db = `k20_${kim}_${process.pid}`;
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${SABLON}`)}`);
  const sql = (q) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k20-cari', 'K20 Müşteri', 'Müşteri', '{}') on conflict do nothing;
    insert into public.lst_kayit (tablo, id, veri) values ${TEKLIFLER.map((t) => `('teklifler', ${tirnak(t.id)}, ${tirnak(JSON.stringify(t))}::jsonb)`).join(", ")};
    set session_replication_role = origin;`);
  return { db, sql, sil: () => { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ } } };
}
const sipOlc = (D, tid) => D.sql(`select coalesce(string_agg(s.id || ':' || (select coalesce(string_agg(coalesce(k.fiyat::text,'null') || 'x' || k.miktar::text, ',' order by k.sira), '') from public.siparis_kalemleri k where k.siparis_id = s.id), ' ; '), 'yok')
  from public.siparisler s where s.ek->>'teklifId' = ${tirnak(tid)}`);
const sipSayi = (D, tid) => Number(D.sql(`select count(*) from public.siparisler where ek->>'teklifId' = ${tirnak(tid)}`));
const tekDurum = (D, tid) => D.sql(`select veri->>'durum' from public.lst_kayit where tablo='teklifler' and id=${tirnak(tid)}`);

async function rolOlc(kim) {
  console.log(`\n── ${kim} (${GORUR[kim] ? "teklif tutarını görür" : "teklif tutarını görmez"}) ──`);
  const D = dbKur(kim);
  const k = kopruKur({ veritabani: D.db });
  const ag = { maskeli: 0, kr168: [], kesildi: 0, cevirIstegi: 0, sunucudaIslendi: 0 };
  let kesBir = false;
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      await s.addInitScript(() => { window.__supabaseYenidenDenemeMs = [200, 200, 200]; });
      // G: dönüşüm isteği SUNUCUDA işlenir, yanıt kaybolur (ağ kesilmesi gibi); istemcinin kendi yeniden denemesi geçer.
      await s.route(/\/rest\/v1\/rpc\/teklif_siparise_cevir/, async (r) => {
        ag.cevirIstegi += 1;
        if (kesBir) { kesBir = false; try { await k.__yanitla(r.request()); ag.sunucudaIslendi += 1; } catch (e) { /* */ } ag.kesildi += 1; return r.abort("connectionreset"); }
        return r.fallback();
      });
      const modul = (govde) => (r) => r.fulfill({ status: 200, contentType: "application/javascript", headers: { "access-control-allow-origin": "*" }, body: govde });
      await s.route(/^https:\/\/esm\.sh\/jspdf@/, modul(`export class jsPDF { constructor() { this.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } }; }
        addPage() {} addImage() {} output() { return new Blob(["%PDF-k20"], { type: "application/pdf" }); } }`));
      await s.route(/^https:\/\/esm\.sh\/html2canvas@/, modul(`export default async function (el) {
        (window.top.__k20pdf = window.top.__k20pdf || []).push(String(el.innerText || el.textContent || "") + "\\n" + String(el.innerHTML || ""));
        const c = document.createElement("canvas"); c.width = 794; c.height = 1123; return c; }`));
      s.on("response", (y) => { const u = y.request().url();
        if (/rpc\/teklif_oku/.test(u)) ag.maskeli += 1;
        if (process.env.K20_TANI && /teklif|faturalar/.test(u)) y.text().then((t) => console.log(`     iz ${y.status()} ${y.request().method()} ${u.replace(/^.*\/rest\/v1\//, "").slice(0, 70)} ${t.slice(0, 120)}`)).catch(() => {});
        if (y.status() >= 400) y.text().then((t) => { if (/KR168/.test(t)) ag.kr168.push(u.replace(/^.*\/rest\/v1\//, "")); }).catch(() => {}); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return true; await sayfa.waitForTimeout(150); } return false; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const metin = () => sayfa.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  const toast = () => sayfa.evaluate(() => { const t = [...document.querySelectorAll("div")].filter((d) => /dönüş|okuduktan|eksik|yetkiniz|açıldı/.test(d.textContent) && d.children.length === 0).map((d) => d.textContent); return t.join(" | "); });
  const tara = (ad, m, gizliBekle) => {
    const sizan = GORUR[kim] ? [] : YASAK.filter((t) => String(m).includes(t));
    k_(`${kim} ${ad}: görmemesi gereken tohum yok`, sizan, []);
    k_(`${kim} ${ad}: NaN / undefined yok`, /\bNaN\b|undefined/.test(String(m)), false);
    if (gizliBekle !== undefined) k_(`${kim} ${ad}: "gizli" yazıyor`, /(?<![A-Za-z-])gizli(?![A-Za-z-])/.test(String(m)), gizliBekle);
  };
  const satirAc = async (no) => {
    const ac = await sayfa.locator(`[data-teklif-satir="${no}"] [data-teklif-donustur]`).count();
    if (!ac) { await sayfa.locator(`[data-teklif-satir="${no}"] > button`).first().click(); await sayfa.waitForTimeout(500); }
  };
  try {
    await basla();
    if (!(await bekle(sifreGorunur))) { k_(`${kim} giriş ekranı`, "yok", "var"); return; }
    await sayfa.locator('input:not([type="password"]):visible').first().fill(K[kim].kullaniciAdi);
    await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
    await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
    for (let i = 0; i < 4 && !(await bekle(menuVar, 15000)); i++) await basla();
    await sayfa.waitForTimeout(3000);
    k_(`${kim} açıldı`, await menuVar(), true);
    // A liste
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(500);
    if (process.env.K20_TANI) console.log("     sekmeler", await sayfa.evaluate(() => [...document.querySelectorAll("[data-ust-sekme]")].map((b) => b.getAttribute("data-ust-sekme") + ":" + (b.offsetParent !== null))), "menü", await sayfa.evaluate(() => [...document.querySelectorAll("[data-nav]")].map((b) => b.getAttribute("data-nav"))));
    await sayfa.locator('[data-ust-sekme="teklif"]').first().click({ timeout: 8000 }); await sayfa.waitForTimeout(900);
    k_(`${kim} A teklifler maskeli yoldan okundu (teklif_oku)`, ag.maskeli > 0, true);
    k_(`${kim} A teklif ekranı açıldı, 5 teklif`, await sayfa.locator("[data-teklif-satir]").count(), 5);
    await satirAc("TKL-9001");
    const liste = await metin();
    tara("A liste + açık kart", liste, !GORUR[kim]);
    if (GORUR[kim]) k_(`${kim} A fiyat görünür (maske fazla kapatmıyor)`, bicimler(FIYAT).some((t) => liste.includes(t)), true);
    // C PDF
    await sayfa.evaluate(() => { window.__k20pdf = []; });
    await sayfa.locator('[data-teklif-satir="TKL-9001"] [data-teklif-pdf]').first().click().catch(() => {}); await sayfa.waitForTimeout(4000);
    const pdf = ((await sayfa.evaluate(() => (window.__k20pdf || []).join("\n"))) || "").replace(/<[^>]+>/g, " ");
    if (process.env.K20_TANI) console.log("     PDF:", pdf.replace(/\s+/g, " ").slice(0, 900), "\n     LISTE:", liste.slice(liste.indexOf("TKL-9001"), liste.indexOf("TKL-9001") + 700));
    k_(`${kim} C PDF içeriği yakalandı`, /TKL-9001/.test(pdf), true);
    if (pdf) { tara("C PDF içeriği", pdf, !GORUR[kim]); if (GORUR[kim]) k_(`${kim} C PDF'te tutar var`, bicimler(FIYAT * 4).some((t) => pdf.includes(t)), true); }
    // H görmeyende değiştirme yolları
    if (!GORUR[kim]) {
      const once = D.sql("select md5(veri::text) from public.lst_kayit where tablo='teklifler' and id='k20-tb'");
      await satirAc("TKL-9002");
      await sayfa.locator('[data-teklif-satir="TKL-9002"] [data-teklif-duzenle]').first().click(); await sayfa.waitForTimeout(500);
      k_(`${kim} H düzenle: form açılmadı`, await sayfa.locator("[data-siparis-form-eylemler]").count(), 0);
      const sayiOnce = await sayfa.locator("[data-teklif-satir]").count();
      await sayfa.locator('[data-teklif-satir="TKL-9002"] [data-teklif-kopyala]').first().click(); await sayfa.waitForTimeout(600);
      k_(`${kim} H kopyala: yeni teklif oluşmadı`, await sayfa.locator("[data-teklif-satir]").count(), sayiOnce);
      await sayfa.locator('[data-teklif-satir="TKL-9002"] [data-teklif-sil]').first().click(); await sayfa.waitForTimeout(600);
      k_(`${kim} H sil: teklif yerinde`, await sayfa.locator('[data-teklif-satir="TKL-9002"]').count(), 1);
      await sayfa.locator('[data-teklif-satir="TKL-9002"] [data-teklif-gonderildi]').first().click().catch(() => {}); await sayfa.waitForTimeout(600);
      await sayfa.waitForTimeout(1500);
      k_(`${kim} H sunucuda teklif aynen`, D.sql("select md5(veri::text) from public.lst_kayit where tablo='teklifler' and id='k20-tb'"), once);
      k_(`${kim} H sunucu kopya satırı yok`, D.sql("select count(*) from public.lst_kayit where tablo='teklifler'"), String(TEKLIFLER.length));
    }
    // D dönüşüm (TKL-9001)
    await satirAc("TKL-9001");
    await sayfa.locator('[data-teklif-satir="TKL-9001"] [data-teklif-donustur]').first().click();
    await bekle(async () => sipSayi(D, "k20-ta") > 0, 8000); await sayfa.waitForTimeout(2500);
    k_(`${kim} D sunucuda TEK sipariş, kalemler kaynak fiyatla`, sipOlc(D, "k20-ta").replace(/^[^:]*:/, ""), `${FIYAT}x4,0.00x2`.replace("0.00x2", "0x2"));
    k_(`${kim} D teklif durumu sunucuda dönüşmüş`, tekDurum(D, "k20-ta"), "Siparişe dönüştü");
    const sonMetin = await metin();
    gozlem(`${kim} D dönüşüm sonrası ekran başlığı`, await sayfa.evaluate(() => (document.querySelector("h1") || {}).textContent || ""));
    if (!GORUR[kim]) { const sizan = YASAK.filter((t) => sonMetin.includes(t)); k_(`${kim} D dönüşüm sonrası ekranda fiyat tohumu yok`, sizan, []); }
    const yerelS = await sayfa.evaluate(async () => { try { const o = await window.storage.get("siparis:data"); return o && o.value ? o.value : ""; } catch (e) { return ""; } });
    if (!GORUR[kim]) k_(`${kim} D yerel sipariş kopyasında fiyat yok`, yerelS.includes(String(FIYAT)), false);
    // E bayat
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(400);
    await sayfa.locator('[data-ust-sekme="teklif"]').first().click(); await sayfa.waitForTimeout(700);
    await sayfa.locator('[data-teklif-durum-filtre="Tümü"]').first().click().catch(() => {}); await sayfa.waitForTimeout(300);
    await satirAc("TKL-9004");
    D.sql("set session_replication_role = replica; update public.lst_kayit set veri = jsonb_set(veri, '{tarih}', '\"2026-12-30\"'), guncelleme = now() where tablo='teklifler' and id='k20-td'; set session_replication_role = origin;");
    await sayfa.locator('[data-teklif-satir="TKL-9004"] [data-teklif-donustur]').first().click(); await sayfa.waitForTimeout(2500);
    k_(`${kim} E bayat: sipariş kurulmadı`, sipSayi(D, "k20-td"), 0);
    k_(`${kim} E bayat: teklif durumu aynı`, tekDurum(D, "k20-td"), "Hazırlanıyor");
    k_(`${kim} E bayat: ileti "siz okuduktan sonra"`, /okuduktan sonra/.test(await metin()), true);
    // E2: liste yenilendi → aynı teklif şimdi dönüşür (yeni imza)
    await sayfa.waitForTimeout(800);
    await satirAc("TKL-9004");
    await sayfa.locator('[data-teklif-satir="TKL-9004"] [data-teklif-donustur]').first().click(); await bekle(async () => sipSayi(D, "k20-td") > 0, 8000); await sayfa.waitForTimeout(1500);
    k_(`${kim} E2 yenilemeden sonra dönüşüm geçti, fiyat kaynaktan`, sipOlc(D, "k20-td").replace(/^[^:]*:/, ""), "222.22x5");
    // F fiyatı eksik
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(400);
    await sayfa.locator('[data-ust-sekme="teklif"]').first().click(); await sayfa.waitForTimeout(700);
    await sayfa.locator('[data-teklif-durum-filtre="Tümü"]').first().click().catch(() => {}); await sayfa.waitForTimeout(300);
    await satirAc("TKL-9003");
    await sayfa.locator('[data-teklif-satir="TKL-9003"] [data-teklif-donustur]').first().click(); await sayfa.waitForTimeout(2500);
    k_(`${kim} F fiyatsız teklif: sipariş kurulmadı`, sipSayi(D, "k20-tc"), 0);
    k_(`${kim} F fiyatsız teklif: durum aynı`, tekDurum(D, "k20-tc"), "Hazırlanıyor");
    gozlem(`${kim} F ekrandaki ret iletisi`, ((await metin()).match(/.{0,60}(fiyat[ıi]? eksik|fiyatı eksik|fiyat).{0,80}/i) || [""])[0]);
    // G yeniden gönderim (yanıt kaybı)
    await O.modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(400);
    await sayfa.locator('[data-ust-sekme="teklif"]').first().click(); await sayfa.waitForTimeout(700);
    await sayfa.locator('[data-teklif-durum-filtre="Tümü"]').first().click().catch(() => {}); await sayfa.waitForTimeout(300);
    await satirAc("TKL-9005");
    kesBir = true;
    await sayfa.locator('[data-teklif-satir="TKL-9005"] [data-teklif-donustur]').first().click();
    await bekle(async () => ag.kesildi > 0 && ag.cevirIstegi >= 2, 12000); await sayfa.waitForTimeout(300);
    k_(`${kim} G yanıt kaybı yaşandı (istek sunucuda işlendi, istemci kesinti gördü)`, ag.kesildi, 1);
    k_(`${kim} G ilk istek sunucuda işlendi (yanıt iletilmedi)`, ag.sunucudaIslendi, 1);
    k_(`${kim} G istemci aynı isteği yeniden gönderdi`, ag.cevirIstegi >= 2, true);
    k_(`${kim} G sunucuda TEK sipariş`, sipSayi(D, "k20-te"), 1);
    k_(`${kim} G kalem fiyatı kaynaktan`, sipOlc(D, "k20-te").replace(/^[^:]*:/, ""), "333.33x6");
    if (process.env.K20_TANI) console.log("     G metin:", ((await metin()).match(/.{0,100}(açıldı|Dönüştürülemedi|dönüş).{0,120}/g) || []).slice(0, 4));
    k_(`${kim} G ileti "daha önce açılmıştı"`, await bekle(async () => /daha önce açılmıştı/.test(await metin()), 6000), true);
    k_(`${kim} KR168 reddi yok (dönüşüm yolları)`, ag.kr168, []);
    k_(`${kim} sayfa hatası yok`, hatalar, []);
  } catch (e) { k_(`${kim} beklenmeyen hata`, String(e && e.message || e).split("\n")[0], null); } finally {
    await tarayici.close().catch(() => {});
    if (k.kapat) await k.kapat().catch(() => {});
    D.sil();
  }
}

(async () => {
  console.log(`# K20 — teklif okuma + siparişe dönüşüm, gerçek istemci; şablon ${SABLON}; 'teklif' bayrağı açık (yalnız k20_<rol>_<pid> kopyaları)`);
  try {
    const roller = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(K);
    for (const kim of roller) await rolOlc(kim);
  } catch (e) { console.error(e); kalan += 1; }
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
