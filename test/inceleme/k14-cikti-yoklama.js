#!/usr/bin/env node
// K14 — ÇIKTI ve YOKLAMA İÇERİĞİ, GERÇEK İSTEMCİ (7b-1, 937; YALNIZ YEREL — canlıya bağlanmaz). Kullanıcı (17 Aralık): "Realtime,
// Excel/PDF ve paylaşım içeriklerini hedefli ölç." Tohum, roller ve giriş düzeneği K12E ile AYNI (k12e-cari-gizli-ekran.js'ten alındı;
// cs rolü süre için çıkarıldı). Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban (den210y_m7d); canlıya hizalı sayılmaz.
// Ölçülen (rol başına; yasak tohum listesi K12E `yasak` ile aynı):
//   (1) Gün Sonu (Finans Raporu › Gün Sonu, 16.12.2026): ekran; "Excel indir" çalışma kitabı içeriği (XLSX.writeFile yakalanır);
//       "PDF indir" belgesi (iframe'e yazılan HTML yakalanır — PDF kütüphanesi bu ortamda yüklenemezse "ölçülmedi" yazılır).
//   (2) Tanımlar › "Excel Özeti İndir" çalışma kitabı içeriği.
//   (3) Cari Mutabakat › K12 Müşteri "WhatsApp" paylaşımı: açılan adresin metni (window.open yakalanır) ya da gizli bakiye uyarısı.
//   (4) "Anında görme": uygulama Supabase Realtime KULLANMAZ (047 değişiklik sayacı yoklaması). Sayfa açıkken SQL ile yeni bir fişsiz cari
//       satırı (K12NOT-YOKLAMA, 7373.37) yazılır; yoklama tabloyu yeniden okuyunca ekran ve yerel kopya taranır. c / yon için görünmesi
//       (yoklamanın gerçekten çalıştığının kanıtı), cg için görünmemesi beklenir. Yoklama yerel kopyayı yazmaz (yalnız ekran hâli); kanıt konsol satırı.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k14-cikti-yoklama.js [rol…]
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");
const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K14_SABLON || "den210y_m7e";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz, fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }])), ...(fiyat ? { fiyat } : {}) });
const YAZ = ["stok", "siparis", "cari", "muhasebe", "fisler"];
const K = {
  yon: { id: "k12-y", ad: "K12 Yönetici", kullaniciAdi: "k12yon", eposta: "k12yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS), bulutHesabi: true },
  // gorunurluk.finansRaporlari (938 turu): Finans Raporu / Gün Sonu menüsü yalnız muhasebe modülü + bu görünürlükle açılır; cari tutarı
  // görme izniyle ilgisi yok. 937 ölçümünde cg / c'de menü yoktu ve gün sonu bu rollerde ölçülemedi — menünün görünmemesi gizlilik
  // kanıtı sayılmaz (kullanıcı, 17 Aralık). Artık menüyü GÖREN ama cari tutarını görmeyen rol ölçülür.
  cg: { id: "k12-cg", ad: "K12 Görüntüleyen", kullaniciAdi: "k12cg", eposta: "k12cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ), gorunurluk: { finansRaporlari: true }, bulutHesabi: true },
  c: { id: "k12-c", ad: "K12 Cari", kullaniciAdi: "k12c", eposta: "k12c@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, { cariGor: true }), gorunurluk: { finansRaporlari: true }, bulutHesabi: true },
};
const SATIR = {
  h1: { cari: "k12-c1", fis: null, onek: null, yon: "Borç", tutar: "1111.17", ac: "K12NOT-ALFA", izin: ["c"] },
  h2: { cari: "k12-c1", fis: "k12-SF1", onek: "SF", yon: "Borç", tutar: "2222.27", ac: "K12NOT-BETA", izin: ["c", "s"] },
  h4: { cari: "k12-c1", fis: "k12-TH1", onek: "TH", yon: "Alacak", tutar: "4444.47", ac: "K12NOT-DELTA", izin: ["c"] },
  h6: { cari: "k12-c3", fis: null, onek: null, yon: "Borç", tutar: "9191.19", ac: "K12NOT-ETA", izin: ["c"] },
};
// c1 bakiyesi +1111.17 +2222.27 −4444.47 = −1111.03 ; c3 = 9191.19 (h6 ile aynı sayı). Ekranda tr-TR biçimiyle aranır.
const BAKIYE = { "k12-c1": -1111.03, "k12-c3": 9191.19 };
// M7b1-fk tohumları. izin: görmek için gereken. Tutarlar ekranda tr-TR biçimiyle aranır; metin tohumları olduğu gibi.
const KASA = { k1: { fis: "k12-TH1", tutar: 4444.47, ac: "K12KASA-1", izin: ["c"] }, k2: { fis: "k12-SF1", tutar: 2222.27, ac: "K12KASA-2", izin: ["c", "s"] },
  k3: { fis: null, tutar: 3434.34, ac: "K12KASA-3", izin: ["c"] } };
const CEK = { tutar: 4545.45, not: "K12CEK-NOT", izin: ["c"] };
const FISB = { kdv: 370.37, fiyat: 1851.93, ac: "K12FIS-SF", izin: ["c", "s"] };
const DEFTER = { d1: { tip: "Satış", fiyat: 5151.15, tutar: 5252.52, ac: "K12DEF-1", izin: ["c", "s"] } };
// Kasa tohumları ayrı bir hesapta (k12-kasa): bakiyesi yalnız bu üç hareketten oluşur, kısmi toplam sınaması belirli olur.
// Kısmi toplamlar (görünen satırlardan hesaplanan ama tam olmayan rakam): rol bütün kapsamı görmüyorsa ekranda OLMAMALI.
const KISMI = [
  { ad: "c1 bakiyesi h1+h4", deger: 1111.17 - 4444.47, kapsam: ["h1", "h2", "h4"].map((k) => SATIR[k].izin) },
  { ad: "kasa bakiyesi k1+k3", deger: 4444.47 + 3434.34, kapsam: [KASA.k1.izin, KASA.k2.izin, KASA.k3.izin] },
  { ad: "kasa bakiyesi tam", deger: 4444.47 + 2222.27 + 3434.34, kapsam: [KASA.k1.izin, KASA.k2.izin, KASA.k3.izin], tam: true },
];
const izinVar = (kim, izin) => izin.every((i) => izinler(kim).has(i));
const izinler = (kim) => { const k = K[kim]; if (k.rol === "Yönetici") return new Set(["c", "a", "s"]);
  const f = k.yetkiler.fiyat || {}; return new Set([...(f.cariGor ? ["c"] : []), ...(f.alisGor ? ["a"] : []), ...(f.satisGor ? ["s"] : [])]); };
const gorur = (kim, s) => SATIR[s].izin.every((i) => izinler(kim).has(i));
const trSayi = (x) => Number(x).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const bicimler = (x) => [...new Set([trSayi(x), trSayi(Math.abs(x)), String(x)])];
function yasak(kim) {
  const y = [];
  Object.keys(SATIR).forEach((k) => { if (!gorur(kim, k)) y.push(...bicimler(SATIR[k].tutar), SATIR[k].ac); });
  Object.entries(BAKIYE).forEach(([cid, b]) => { if (!Object.keys(SATIR).filter((k) => SATIR[k].cari === cid).every((k) => gorur(kim, k))) y.push(...bicimler(b)); });
  Object.values(KASA).forEach((x) => { if (!izinVar(kim, x.izin)) y.push(...bicimler(x.tutar), x.ac); });
  if (!izinVar(kim, CEK.izin)) y.push(...bicimler(CEK.tutar), CEK.not);
  if (!izinVar(kim, FISB.izin)) y.push(...bicimler(FISB.kdv), ...bicimler(FISB.fiyat), FISB.ac);
  Object.values(DEFTER).forEach((x) => { if (!izinVar(kim, x.izin)) y.push(...bicimler(x.fiyat), ...bicimler(x.tutar), x.ac); });
  KISMI.forEach((x) => { if (!x.kapsam.every((iz) => izinVar(kim, iz))) y.push(...bicimler(Math.round(x.deger * 100) / 100)); });
  // Görünen tutarlarla çakışan biçim (ör. c3 bakiyesi = h6 tutarı) yasak sayılmaz.
  const izinli = new Set([...Object.keys(SATIR).filter((k) => gorur(kim, k)).flatMap((k) => bicimler(SATIR[k].tutar)),
    ...Object.values(KASA).filter((x) => izinVar(kim, x.izin)).flatMap((x) => bicimler(x.tutar))]);
  return [...new Set(y)].filter((t) => !izinli.has(t));
}
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };

function dbKur() {
  const db = `k14_${process.pid}`;
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${SABLON}`)}`);
  const sql = (q) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  const fis = (id, aile, onek, tur, cari, tutar) => `(${tirnak(id)}, ${tirnak(tur)}, 'Cari', now(), ${tirnak(cari)}, ${tirnak(aile)}, ${tirnak(onek)}, ${tutar}, 'TRY')`;
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k12-c1', 'K12 Müşteri', 'Müşteri', '{}'), ('k12-c3', 'K12 Fişsiz', 'Müşteri', '{}');
    insert into public.stk_fis (id, tur, kaynak, tarih, cari_id, aile, onek, tutar, para_birimi) values
      ${fis("k12-SF1", "stok", "SF", "Satış", "k12-c1", 2222.27)}, ${fis("k12-TH1", "para", "TH", "Tahsilat", "k12-c1", 4444.47)};
    insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek, fis_no, fis_id) values
      ${Object.entries(SATIR).map(([k, h], i) => `(${tirnak("k12-" + k)}, ${tirnak(h.cari)}, '2026-12-1${i}', '2026-12-1${i}T10:00:00Z', ${tirnak(h.yon)}, ${h.tutar}, 'TRY', 'Genel',
        ${tirnak(h.ac)}, '{"kdvTutari": 1.23}'::jsonb, ${h.fis ? tirnak(h.fis) : "null"}, ${h.fis ? tirnak(h.fis) : "null"})`).join(", ")};
    update public.stk_fis set kdv = ${FISB.kdv}, aciklama = ${tirnak(FISB.ac)}, kalemler = ${tirnak(JSON.stringify([{ urunAd: "K12 Ürün", miktar: 1, birimFiyat: FISB.fiyat }]))}::jsonb where id = 'k12-SF1';
    insert into public.kas_hesap (id, tur, veri) values ('k12-kasa', 'kasa', '{"ad": "K12 Kasa", "paraBirimi": "TRY"}');
    insert into public.kas_hareket (id, hesap_id, veri, fis_id) values ${Object.entries(KASA).map(([k, x]) => `(${tirnak("k12-" + k)}, 'k12-kasa',
      ${tirnak(JSON.stringify({ id: "k12-" + k, tarih: "2026-12-16", yon: "Giriş", tutar: x.tutar, aciklama: x.ac, paraBirimi: "TRY", fisNo: x.fis, cariId: "k12-c1" }))}::jsonb, ${x.fis ? tirnak(x.fis) : "null"})`).join(", ")};
    insert into public.kas_cek (id, veri) values ('k12-q1', ${tirnak(JSON.stringify({ id: "k12-q1", tip: "Alınan", cekNo: "K12Q", durum: "Portföyde", cariId: "k12-c1", paraBirimi: "TRY",
      tutar: CEK.tutar, not: CEK.not, vadeTarihi: "2027-01-15", defter: "Genel" }))}::jsonb);
    insert into public.lst_kayit (tablo, id, sira, veri) values ${Object.entries(DEFTER).map(([k, d]) => `('fis_defteri', ${tirnak("k12-" + k)}, 1, ${tirnak(JSON.stringify({ id: "k12-" + k, fisNo: "k12-" + k, tip: d.tip,
      kaynak: "Satış", cariId: "k12-c1", zaman: "2026-12-15T10:00:00Z", kalemler: [{ urunId: "u1", urunAd: "K12 Ürün", miktar: 2, birimFiyat: d.fiyat, paraBirimi: "TRY" }],
      stokHareketleri: [], cariHareketleri: [{ id: "k12-" + k + "-c", cariId: "k12-c1", yon: "Borç", tutar: d.tutar, aciklama: d.ac }], iptal: false }))}::jsonb)`).join(", ")};
    set session_replication_role = origin;
    select public.mali_gizlilik_ayarla('cari', true);`);
  return { db, sql, sil: () => { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ } } };
}

async function rolOlc(D, kim) {
  console.log(`\n── ${kim} (${[...izinler(kim)].join("+") || "mali izin yok"}) ──`);
  const k = kopruKur({ veritabani: D.db });
  const ag = { maskeli: 0, dogrudan: [], fk: { fis_listesi_oku: 0, muhasebe_oku: 0, fis_defteri_oku: 0 }, kr168: [], dogrudanFk: [] };
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      // PDF KÜTÜPHANELERİ (938 turu): uygulama jsPDF / html2canvas'ı esm.sh'tan dinamik içe aktarır; test bağlamı dışarıyı keser → 937'de
      // PDF içeriği ölçülemedi. Burada iki adres KAYDEDİCİ taklit modüle yönlendirilir: html2canvas'a verilen belge gövdesi (resme
      // çevrilecek PDF içeriğinin TAMAMI) metin + HTML olarak window.__k14pdf'e yazılır; jsPDF boş bir PDF blob'u döndürür. Uygulama kodu
      // değişmez; ölçülen, gerçek PDF'e giren içerik.
      const modul = (govde) => (r) => r.fulfill({ status: 200, contentType: "application/javascript", headers: { "access-control-allow-origin": "*" }, body: govde });
      await s.route(/^https:\/\/esm\.sh\/jspdf@/, modul(`export class jsPDF { constructor() { this.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } }; }
        addPage() {} addImage() {} output() { return new Blob(["%PDF-k14"], { type: "application/pdf" }); } }`));
      await s.route(/^https:\/\/esm\.sh\/html2canvas@/, modul(`export default async function (el) {
        (window.top.__k14pdf = window.top.__k14pdf || []).push(String(el.innerText || el.textContent || "") + "\\n" + String(el.innerHTML || ""));
        const c = document.createElement("canvas"); c.width = 794; c.height = 1123; return c; }`));
      s.on("response", (y) => { const u = y.request().url();
        if (/rpc\/cari_hareketleri_oku/.test(u)) ag.maskeli += 1;
        if (/\/rest\/v1\/cari_hareketleri\?/.test(u)) ag.dogrudan.push(y.status());
        const m = u.match(/rpc\/(fis_listesi_oku|muhasebe_oku|fis_defteri_oku)/); if (m) ag.fk[m[1]] += 1;
        if (/\/rest\/v1\/(fis_listesi|muhasebe|fis_defteri)\?/.test(u)) ag.dogrudanFk.push(y.status());
        if (y.status() >= 400) y.text().then((t) => { if (/KR168/.test(t)) ag.kr168.push(u.replace(/^.*\/rest\/v1\//, "")); }).catch(() => {}); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  const degisiklikKonsol = []; sayfa.on("console", (m) => { const t = m.text(); if (/değişiklik|Değişiklik sayacı/.test(t)) degisiklikKonsol.push(t.slice(0, 200)); });
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return true; await sayfa.waitForTimeout(150); } return false; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  try {
    await basla();
    if (!(await bekle(sifreGorunur))) { k_(`${kim} giriş ekranı`, "yok", "var"); return; }
    await sayfa.locator('input:not([type="password"]):visible').first().fill(K[kim].kullaniciAdi);
    await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
    await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
    for (let i = 0; i < 4 && !(await bekle(menuVar, 15000)); i++) await basla();
    await sayfa.waitForTimeout(3000);
    k_(`${kim} açıldı`, await menuVar(), true);
    const metin = () => sayfa.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
    const Y = yasak(kim);
    const tara = (ad, m) => { const sizan = Y.filter((t) => String(m).includes(t)); k_(`${kim} ${ad}: gizli tohum yok`, sizan, []);
      k_(`${kim} ${ad}: NaN / undefined yok`, /\bNaN\b|undefined/.test(String(m)), false); return sizan; };
    // Yakalayıcılar: Excel (XLSX.writeFile), PDF (iframe belgesine yazılan HTML), paylaşım (window.open / navigator.share).
    await sayfa.evaluate(() => {
      window.__k14 = { excel: [], pdf: [], ac: [], paylas: [] };
      const yaz = Document.prototype.write; Document.prototype.write = function (...a) { try { window.__k14.pdf.push(a.join("")); } catch (e) { /* */ } return yaz.apply(this, a); };
      window.open = (u) => { window.__k14.ac.push(String(u || "")); return null; };
      try { navigator.share = async (v) => { window.__k14.paylas.push(JSON.stringify(v)); }; } catch (e) { /* */ }
    });
    // Excel: test paketinde xlsx sahte modül (test/derle.js) — writeFile çalışma kitabını globalThis.__sonExcel'e yazar (sayfalar: satır dizileri).
    const yakalanan = () => sayfa.evaluate(() => ({ ...window.__k14, excel: window.__sonExcel ? [window.__sonExcel] : [] }));
    const excelSifirla = () => sayfa.evaluate(() => { window.__sonExcel = null; });
    const xlsxVar = true;
    // (1) Gün sonu
    let y = null; const finansVar = await O.modulAc(sayfa, "Finans Raporu").then(() => true, () => false); await sayfa.waitForTimeout(900);
    if (!finansVar) console.log(`     ${kim}: menüde "Finans Raporu" yok (rol izni) — gün sonu ekranı bu rolde açılamaz`);
    if (finansVar) {
    await sayfa.locator('button:has-text("Gün Sonu"):visible').first().click().catch(() => {});
    await sayfa.waitForTimeout(800);
    await sayfa.locator('[data-gun-sonu-tarih]').first().fill("2026-12-16").catch(() => {});
    await sayfa.waitForTimeout(1200);
    const gsEkran = await metin();
    k_(`${kim} gün sonu ekranı açıldı`, /Gün sonu|GÜN SONU|Gün Sonu/.test(gsEkran) && (await sayfa.locator("[data-gun-sonu]").count()) > 0, true);
    tara("gün sonu ekranı", gsEkran);
    await excelSifirla();
    await sayfa.locator("[data-gun-sonu-excel]").first().click().catch(() => {}); await sayfa.waitForTimeout(800);
    await sayfa.evaluate(() => { window.__k14pdf = []; });
    await sayfa.locator("[data-gun-sonu-pdf]").first().click().catch(() => {}); await sayfa.waitForTimeout(4000);
    y = await yakalanan();
    const gsExcel = y.excel.find((x) => /^gun-sonu-/.test(x.ad));
    if (!xlsxVar) console.log(`     ${kim}: XLSX bu ortamda yok — Excel içeriği ölçülmedi`);
    else { k_(`${kim} gün sonu Excel yakalandı`, !!gsExcel, true); if (gsExcel) tara("gün sonu Excel", JSON.stringify(gsExcel.sayfalar)); }
    const gsPdf = (await sayfa.evaluate(() => (window.__k14pdf || []).join("\n"))) || "";
    k_(`${kim} gün sonu PDF içeriği yakalandı (html2canvas'a verilen gövde)`, gsPdf.length > 0 && /Gün Sonu|GÜN SONU|Gün sonu/i.test(gsPdf), true);
    if (gsPdf) tara("gün sonu PDF içeriği", gsPdf.replace(/<[^>]+>/g, " "));
    if (gsPdf) k_(`${kim} gün sonu PDF'inde görünmesi gereken kasa tutarları`, Object.values(KASA).filter((x) => izinVar(kim, x.izin)).map((x) => trSayi(x.tutar)).filter((t) => !gsPdf.includes(t)), []);
    // Görmesi gereken kasa tutarları (yalnız görebilen rolde): ekran ve Excel'de görünmeli (maske fazla kapatmasın).
    const gorunmeli = Object.values(KASA).filter((x) => izinVar(kim, x.izin)).map((x) => trSayi(x.tutar));
    k_(`${kim} gün sonu ekranında görünmesi gereken kasa tutarları`, gorunmeli.filter((t) => !gsEkran.includes(t)), []);
    }
    // (2) Excel özeti
    await sayfa.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click().catch(() => {}); await sayfa.waitForTimeout(900);
    await sayfa.locator('[data-tanim-sekme="yedek"]:visible').first().click().catch(() => {}); await sayfa.waitForTimeout(700);
    await excelSifirla();
    const ozetDugme = sayfa.locator('button:has-text("Excel Özeti İndir")');
    if (await ozetDugme.count()) {
      await ozetDugme.first().scrollIntoViewIfNeeded().catch(() => {}); await ozetDugme.first().click().catch(() => {}); await sayfa.waitForTimeout(800);
      y = await yakalanan();
      const oz = y.excel.find((x) => /^atolye-ozet-/.test(x.ad));
      if (xlsxVar) { k_(`${kim} Excel özeti yakalandı`, !!oz, true); if (oz) tara("Excel özeti", JSON.stringify(oz.sayfalar)); }
    } else console.log(`     ${kim}: "Excel Özeti İndir" düğmesi bu rolde görünmüyor — ölçülmedi`);
    // (3) Mutabakat WhatsApp
    await O.modulAc(sayfa, "Cari Mutabakat"); await sayfa.waitForTimeout(1000);
    await sayfa.locator("[data-mutabakat-donem]").first().fill("2026-12-31").catch(() => {}); await sayfa.waitForTimeout(500);
    await sayfa.locator('[data-mutabakat="1"] select').first().selectOption("Tümü").catch(() => {}); await sayfa.waitForTimeout(800);
    const satir = sayfa.locator('[data-mutabakat-satir="K12 Müşteri"]');
    if (await satir.count()) {
      await satir.first().locator('button:has-text("WhatsApp")').first().click().catch(() => {}); await sayfa.waitForTimeout(1200);
      y = await yakalanan();
      const tost = await sayfa.evaluate(() => [...document.querySelectorAll('[data-toast="1"]')].map((x) => x.innerText).join(" | "));
      const pay = [...y.ac, ...y.paylas].map((u) => { try { return decodeURIComponent(u); } catch (e) { return u; } }).join("\n");
      console.log(`     ${kim} mutabakat WhatsApp: açılan ${y.ac.length} · paylaşım ${y.paylas.length} · uyarı ${tost ? "var" : "yok"}`);
      tara("mutabakat ekranı", await metin());
      tara("mutabakat WhatsApp paylaşımı", pay + "\n" + tost);
      const c1Gorur = ["h1", "h2", "h4"].every((s) => gorur(kim, s));
      k_(`${kim} mutabakat WhatsApp: ${c1Gorur ? "paylaşım açıldı" : "gizli bakiye paylaşılmadı"}`, c1Gorur ? pay.length > 0 : pay.length === 0, true);
    } else k_(`${kim} mutabakat satırı (K12 Müşteri) var`, 0, 1);
    // (4) Yoklama
    await O.modulAc(sayfa, "Cari"); await sayfa.waitForTimeout(900);
    await sayfa.locator('button:has-text("K12 Müşteri"):visible').last().click().catch(() => {}); await sayfa.waitForTimeout(800);
    // (3b) Cari ekstre PDF'i (938 turu): kart şeridi sağ tık › "Ekstre yazdır (PDF)" → ekstre penceresi › paylaş şeridi "PDF indir".
    await sayfa.evaluate(() => { window.__k14pdf = []; });
    const ekstreAcildi = await O.sagTikSec(sayfa, '[data-cari-kart-serit="K12 Müşteri"]', "ekstre");
    await sayfa.waitForTimeout(1200);
    const ekstreEkran = await sayfa.evaluate(() => { const e = document.getElementById("ekstre-yazdir-alani"); return e ? e.innerText : ""; });
    k_(`${kim} cari ekstre penceresi açıldı`, ekstreAcildi && ekstreEkran.length > 0, true);
    if (ekstreEkran) tara("cari ekstre ekranı", ekstreEkran);
    await sayfa.locator('[data-paylas-seridi^="Ekstre"] [data-paylas-pdf]').first().click().catch(() => {}); await sayfa.waitForTimeout(4000);
    const ekPdf = (await sayfa.evaluate(() => (window.__k14pdf || []).join("\n"))) || "";
    k_(`${kim} cari ekstre PDF içeriği yakalandı (html2canvas'a verilen gövde)`, ekPdf.includes("K12 Müşteri"), true);
    if (ekPdf) tara("cari ekstre PDF içeriği", ekPdf.replace(/<[^>]+>/g, " "));
    // Görmesi gereken tutarlar PDF'te görünmeli (maske fazla kapatmasın): rolün gördüğü K12 Müşteri satırları.
    const ekGorunmeli = Object.keys(SATIR).filter((x) => SATIR[x].cari === "k12-c1" && gorur(kim, x)).map((x) => trSayi(SATIR[x].tutar));
    if (ekPdf) k_(`${kim} cari ekstre PDF'inde görünmesi gereken tutarlar`, ekGorunmeli.filter((t) => !ekPdf.includes(t)), []);
    await sayfa.keyboard.press("Escape").catch(() => {});
    await sayfa.locator('button:has-text("Kapat"):visible').last().click().catch(() => {}); await sayfa.waitForTimeout(600);
    await sayfa.locator('[data-cari-sekme="hareketler"]:visible').last().click().catch(() => {}); await sayfa.waitForTimeout(500);
    const hid = `k12-y${kim}`;
    // Başka cihazın yazması yerine: satır tetikleyicisiz yazılır (fişsiz eski yol sunucuda kapalı — fixtür gibi), değişiklik sayacı elle artırılır
    // (degisiklik_bump'ın yaptığının aynısı).
    D.sql(`set session_replication_role = replica;
      insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek) values
      (${tirnak(hid)}, 'k12-c1', '2026-12-16', '2026-12-16T12:00:00Z', 'Borç', 7373.37, 'TRY', 'Genel', 'K12NOT-YOKLAMA', '{}'::jsonb);
      set session_replication_role = origin;
      update public.degisiklik set sayaclar = jsonb_set(coalesce(sayaclar, '{}'::jsonb), '{car_hareket}', to_jsonb(coalesce((sayaclar ->> 'car_hareket')::bigint, 0) + 1), true), zaman = now() where id = 'tekil';`);
    let goruldu = false; let yerelde = false;
    // Yoklama yalnız EKRAN hâlini tazeler (100-app bulutDegisikligiUygula → setCariler); yerel kopyayı (cari:data) yazmaz — kalıcı yazma
    // yalnız kirli alanda. Çalıştığının kanıtı: konsolda "[değişiklik] tazelendi: Cariler … <yeni kimlik>".
    for (let i = 0; i < 12 && !yerelde; i++) {
      await sayfa.waitForTimeout(2500);
      const yr = await sayfa.evaluate(async (h) => { try { const o = await window.storage.get("cari:data"); return o && o.value ? o.value : ""; } catch (e) { return ""; } }, hid);
      yerelde = degisiklikKonsol.some((t) => t.includes("tazelendi") && t.includes(hid)); void yr;
      goruldu = (await metin()).includes("7.373,37");
    }
    if (!yerelde) {
      console.log(`     ${kim} yoklama tanısı: sunucu sayacı ${D.sql("select sayaclar->>'car_hareket' from public.degisiklik where id='tekil'").trim()} · konsol ${JSON.stringify(degisiklikKonsol.slice(-4))}`);
      console.log(`     ${kim} bekleyen yazma anahtarları: ${await sayfa.evaluate(() => { try { return Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")).join(","); } catch (e) { return "?"; } })}`);
    }
    const yerel = await sayfa.evaluate(async () => { try { const o = await window.storage.get("cari:data"); return o && o.value ? o.value : ""; } catch (e) { return ""; } });
    const ekranY = await metin();
    const yGor = izinler(kim).has("c");
    k_(`${kim} yoklama çalıştı: yeni satır kimliğiyle tazelendi (konsol)`, yerelde, true);
    await sayfa.waitForTimeout(1500); goruldu = (await metin()).includes("7.373,37");
    k_(`${kim} yoklama: yeni satırın tutarı ekranda ${yGor ? "görünür" : "görünmez"}`, goruldu, yGor);
    if (!yGor) {
      k_(`${kim} yoklama: yeni satırın tutarı / açıklaması yerel kopyada yok`, ["7373.37", "K12NOT-YOKLAMA"].filter((t) => yerel.includes(t)), []);
      k_(`${kim} yoklama: açıklama ekranda yok`, ekranY.includes("K12NOT-YOKLAMA"), false);
    }
    tara("yoklama sonrası ekran", ekranY);
    D.sql(`set session_replication_role = replica; delete from public.car_hareket where id = ${tirnak(hid)}; set session_replication_role = origin;`);
    k_(`${kim} sayfa hatası yok`, hatalar, []);
  } finally {
    await tarayici.close().catch(() => {});
    if (k.kapat) await k.kapat().catch(() => {});
  }
}

(async () => {
  const D = dbKur();
  console.log(`# K14 — çıktı ve yoklama içeriği, gerçek istemci; şablon ${SABLON}; cari bayrağı açık (yalnız k14_<pid> kopyası)`);
  try {
    for (const kim of (process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(K))) await rolOlc(D, kim);
  } catch (e) { console.error(e); kalan += 1; } finally { D.sil(); }
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
