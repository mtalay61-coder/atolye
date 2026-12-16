#!/usr/bin/env node
// K12E — CARİ TUTAR GİZLİLİĞİ, GERÇEK İSTEMCİ (7b-1, 16 Aralık; YALNIZ YEREL — canlıya bağlanmaz). Sunucu ölçümü: k12-cari-tutar-gizliligi.js.
// Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban (varsayılan şablon den210y_m7c = den210y_m7b + taban-cop-olusturma.sql
// + M7b1-cari); canlıya hizalı sayılmaz. 'cari' bayrağı YALNIZ bu sınama kopyasında açılır.
// DÜZEN (k11 ile aynı altyapı): gerçek PG köprüsü, gerçek IndexedDB köprüsü, https test kökeni, gerçek giriş akışı.
// Tohum (S-3 satır kuralı): k12-c1 → h1 fişsiz Borç 1111.17 (gor.cari), h2 SF fişi Borç 2222.27 (cari∧satış), h4 Tahsilat Alacak 4444.47
// (gor.cari); k12-c3 → h6 fişsiz Borç 9191.19 (gor.cari). Açıklamalar ayrı tohum (S-1).
// Roller: yon (Yönetici), cg (yalnız cari görüntüleme), c (+cariGor), cs (+cariGor+satisGor). Her rol ayrı tarayıcıyla girer.
// Ölçülen (rol başına): (1) maskeli okuma isteği (rpc/cari_hareketleri_oku) gitti mi, doğrudan okuma 42501 mi; (2) ana sayfa, cari
// listesi ve c1 cari kartı Hareketler sekmesi metninde rolün görmemesi gereken tohum; (3) "NaN" / "undefined"; (4) görmemesi gereken
// satır / bakiye varken "gizli" yazısı; (5) görmesi gereken tutarlar görünüyor mu; (6) yerel IndexedDB `cari:data` kopyasında tohum;
// (7) sayfa hataları. Kapsam dışı (raporda AÇIK): Excel / PDF dosya içeriği, gün sonu, kâr-zarar raporu.
// 17 Aralık (M7b1-fk; şablon den210y_m7d = m7c + M7b1-fk): kasa hareketi (k1 TH1 → c, k2 SF1 → c∧s, k3 fişsiz → c), çek q1 (c), fiş başlığı
// (SF1 KDV / açıklama / kalem fiyatı → c∧s), eski fiş defteri (d1 'Satış' → c∧s). Ek ekranlar: Kasa & Banka, Çek & Senet, Fişler, Finans
// Raporu. Ek ölçüm: KISMİ TOPLAM yasak (görünen satırlardan hesaplanmış ama gizli satırı dışarıda bırakan rakam: c1 için h1+h4, kasa için
// k1+k3) — kullanıcı: "hesaplanamayan toplam gizli olsun; eksik veriden rakam gösterilmesin"; maskeli okuma istekleri (fis_listesi_oku,
// muhasebe_oku, fis_defteri_oku); gizli kayda yazma denemesi (KR168 yanıtı) ve bekleyen yazma kalmaması; yerel muhasebe:data / fisdefter:data;
// Tanımlar'da cariGor kutusu (Yönetici ekranı, Yönetici olmayan kullanıcı satırı; varsayılan kapalı).
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k12e-cari-gizli-ekran.js
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");
const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K12E_SABLON || "den210y_m7e";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz, fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }])), ...(fiyat ? { fiyat } : {}) });
const YAZ = ["stok", "siparis", "cari", "muhasebe", "fisler"];
const K = {
  yon: { id: "k12-y", ad: "K12 Yönetici", kullaniciAdi: "k12yon", eposta: "k12yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS), bulutHesabi: true },
  cg: { id: "k12-cg", ad: "K12 Görüntüleyen", kullaniciAdi: "k12cg", eposta: "k12cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ), bulutHesabi: true },
  c: { id: "k12-c", ad: "K12 Cari", kullaniciAdi: "k12c", eposta: "k12c@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, { cariGor: true }), bulutHesabi: true },
  cs: { id: "k12-cs", ad: "K12 Cari Satış", kullaniciAdi: "k12cs", eposta: "k12cs@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, { cariGor: true, satisGor: true }), bulutHesabi: true },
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
  const db = `k12e_${process.pid}`;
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
      s.on("response", (y) => { const u = y.request().url();
        if (/rpc\/cari_hareketleri_oku/.test(u)) ag.maskeli += 1;
        if (/\/rest\/v1\/cari_hareketleri\?/.test(u)) ag.dogrudan.push(y.status());
        const m = u.match(/rpc\/(fis_listesi_oku|muhasebe_oku|fis_defteri_oku)/); if (m) ag.fk[m[1]] += 1;
        if (/\/rest\/v1\/(fis_listesi|muhasebe|fis_defteri)\?/.test(u)) ag.dogrudanFk.push(y.status());
        if (y.status() >= 400) y.text().then((t) => { if (/KR168/.test(t)) ag.kr168.push(u.replace(/^.*\/rest\/v1\//, "")); }).catch(() => {}); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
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
    const ekranlar = {};
    ekranlar.anasayfa = await metin();
    await O.modulAc(sayfa, "Cari"); await sayfa.waitForTimeout(900);
    ekranlar.cariListesi = await metin();
    await sayfa.locator('button:has-text("K12 Müşteri"):visible').last().click().catch(() => {});
    await sayfa.waitForTimeout(800);
    await sayfa.locator('[data-cari-sekme="hareketler"]:visible').last().click().catch(() => {});
    await sayfa.waitForTimeout(700);
    ekranlar.cariKarti = await metin();
    for (const [ad, modul] of [["kasaBanka", "Kasa & Banka"], ["cekler", "Çek & Senet"], ["fisler", "Fişler"], ["finansRaporu", "Finans Raporu"]]) {
      await O.modulAc(sayfa, modul).catch(() => {}); await sayfa.waitForTimeout(1200);
      // Kasa hareketleri hesap açılınca görünür (liste yalnız bakiyeleri gösterir): K12 Kasa'yı aç.
      if (ad === "kasaBanka") { await sayfa.locator('[data-hesap-satir="k12-kasa"]:visible').first().click().catch(() => {}); await sayfa.waitForTimeout(900); }
      ekranlar[ad] = await metin();
    }
    if (kim === "yon") {
      // cariGor düzenleyicisi (Tanımlar › Kullanıcılar): Yönetici olmayan satırda (cg) kutu var, varsayılan KAPALI; işaretleyince sunucuda
      // yetkiler.fiyat.cariGor = true ve gorebilir('cari') açılır; geri kaldırınca ikisi de kapanır (sonraki rollerin ölçümü bozulmasın).
      const sunucuCariGor = () => D.sql(`select coalesce((select (k->'yetkiler'->'fiyat'->>'cariGor') from public.tanimlar t, jsonb_array_elements(t.veri->'kullanicilar') k
        where t.id='tekil' and k->>'kullaniciAdi'='k12cg'), 'yok')`);
      await sayfa.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click().catch(() => {}); await sayfa.waitForTimeout(800);
      await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Kullanıcılar" && x.offsetParent); if (b) b.click(); });
      await sayfa.waitForTimeout(700);
      await sayfa.evaluate(() => { const satir = [...document.querySelectorAll("button")].filter((x) => /^Yetkiler/.test(x.textContent.trim()) && x.offsetParent)
        .find((x) => { let e = x; for (let i = 0; i < 8 && e; i++, e = e.parentElement) if ((e.innerText || "").includes("K12 Görüntüleyen")) return !(e.innerText || "").includes("K12 Cari"); return false; });
        if (satir) satir.click(); });
      await sayfa.waitForTimeout(600);
      if (process.env.K12E_AYIKLA) console.log(await sayfa.evaluate(() => [...document.querySelectorAll("button")].filter((x) => x.offsetParent).map((x) => x.textContent.trim().slice(0, 25)).join(" | ")));
      const kutu = sayfa.locator('[data-cari-gor="k12cg"]');
      const kutuSay = await kutu.count();
      k_("yon Tanımlar: cg satırında cariGor kutusu var", kutuSay, 1);
      k_("yon Tanımlar: Yönetici satırında cariGor kutusu yok", await sayfa.locator('[data-cari-gor="k12yon"]').count(), 0);
      if (kutuSay === 1) {
        k_("yon Tanımlar: cg kutusu varsayılan kapalı", await kutu.isChecked(), false);
        k_("yon Tanımlar: sunucuda cg cariGor önce", sunucuCariGor(), "yok");
        await kutu.check(); await sayfa.waitForTimeout(2500);
        k_("yon Tanımlar: işaretleyince sunucuda cariGor", sunucuCariGor(), "true");
        await kutu.uncheck(); await sayfa.waitForTimeout(2500);
        k_("yon Tanımlar: kaldırınca sunucuda cariGor", sunucuCariGor(), "false");
      }
      // 937 — ALIŞ / SATIŞ GÖRME KUTULARI ve ŞABLON İZİN KORUMASI: cg'nin kaydı SQL ile saklanır, ölçümden sonra birebir geri
      // konur (sonraki rollerin ölçümü değişmesin). Şablon ("Muhasebe") uygulanınca açıkça atanmış fiyat izinleri sunucuda KALMALI
      // ve bildirim bunu söylemeli; modül kutuları şablondan gelir.
      const cgKayit = () => D.sql(`select (k->'yetkiler')::text from public.tanimlar t, jsonb_array_elements(t.veri->'kullanicilar') k
        where t.id='tekil' and k->>'kullaniciAdi'='k12cg'`);
      const cgIzin = (a) => D.sql(`select coalesce((select (k->'yetkiler'->'fiyat'->>'${a}') from public.tanimlar t, jsonb_array_elements(t.veri->'kullanicilar') k
        where t.id='tekil' and k->>'kullaniciAdi'='k12cg'), 'yok')`);
      const cgOnce = D.sql(`select k::text from public.tanimlar t, jsonb_array_elements(t.veri->'kullanicilar') k where t.id='tekil' and k->>'kullaniciAdi'='k12cg'`);
      for (const a of ["alisGor", "satisGor"]) {
        const fk = sayfa.locator(`[data-fiyat-gor="${a}"][data-fiyat-gor-kullanici="k12cg"]`);
        k_(`yon Tanımlar: cg satırında ${a} kutusu var`, await fk.count(), 1);
        if (await fk.count() === 1) {
          k_(`yon Tanımlar: ${a} kutusu sunucuyla aynı (kapalı)`, await fk.isChecked(), cgIzin(a) === "true");
          await fk.check(); await sayfa.waitForTimeout(2500);
          k_(`yon Tanımlar: ${a} işaretleyince sunucuda`, cgIzin(a), "true");
        }
      }
      if (kutuSay === 1) { await kutu.check(); await sayfa.waitForTimeout(2500); }
      const sec = sayfa.locator('[data-rol-sablonu="k12cg"]');
      if (await sec.count() === 1) {
        await sec.selectOption("Muhasebe"); await sayfa.waitForTimeout(2500);
        const tost = await sayfa.evaluate(() => [...document.querySelectorAll('[data-toast="1"]')].map((x) => x.innerText).join(" | "));
        k_("yon Tanımlar: şablon sonrası sunucuda cariGor korundu", cgIzin("cariGor"), "true");
        k_("yon Tanımlar: şablon sonrası sunucuda alisGor korundu", cgIzin("alisGor"), "true");
        k_("yon Tanımlar: şablon sonrası sunucuda satisGor korundu", cgIzin("satisGor"), "true");
        k_("yon Tanımlar: şablon bildirimi korunan izinleri söylüyor", /3 izin korundu/.test(tost) && /cari tutarı görme/.test(tost), true);
        k_("yon Tanımlar: şablonun modül kutuları uygulandı (muhasebe.goruntuleme)", /"muhasebe":\s*\{[^}]*"goruntuleme":\s*true/.test(cgKayit() || ""), true);
      } else k_("yon Tanımlar: rol şablonu seçicisi var", 0, 1);
      // Geri koy (SQL, birebir): ölçüm dışı yan etki bırakma.
      D.sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when k->>'kullaniciAdi'='k12cg' then '${cgOnce.replace(/'/g, "''")}'::jsonb else k end order by o)
        from jsonb_array_elements(veri->'kullanicilar') with ordinality x(k, o))) where id='tekil'`);
      k_("yon Tanımlar: cg kaydı ölçüm öncesine döndü", D.sql(`select k::text from public.tanimlar t, jsonb_array_elements(t.veri->'kullanicilar') k where t.id='tekil' and k->>'kullaniciAdi'='k12cg'`), cgOnce);
    }
    const yerel = await sayfa.evaluate(async () => { const al = async (a) => { try { const o = await window.storage.get(a); return o && o.value ? o.value : ""; } catch (e) { return "okunamadı"; } };
      return [await al("cari:data"), await al("muhasebe:data"), await al("fisdefter:data")].join("\n"); });
    const bekleyen = await sayfa.evaluate(() => { try { return window.localStorage.getItem("bekleyen:yazma") || ""; } catch (e) { return "okunamadı"; } });
    k_(`${kim} maskeli okuma isteği`, ag.maskeli > 0, true);
    k_(`${kim} doğrudan cari_hareketleri okuması reddedildi (42501 → geçiş)`, ag.dogrudan.length > 0 && ag.dogrudan.every((d) => d === 403 || d === 401), true);
    const Y = yasak(kim);
    for (const [ad, m] of Object.entries(ekranlar)) {
      const sizan = Y.filter((t) => m.includes(t));
      k_(`${kim} ${ad}: gizli tohum yok`, sizan, []);
      k_(`${kim} ${ad}: NaN / undefined yok`, /\bNaN\b|undefined/.test(m), false);
    }
    k_(`${kim} yerel cari:data / muhasebe:data / fisdefter:data: gizli tohum yok`, Y.filter((t) => yerel.includes(t)), []);
    // Fiş defteri: c∧a∧s (Yönetici) doğrudan okur (RLS tam; 200) — fis_defteri_oku'ya geçmesi gerekmez. Diğerleri üçünü de işlevle okur.
    console.log(`  · maskeli işlev istekleri: ${JSON.stringify(ag.fk)} · doğrudan: ${JSON.stringify(ag.dogrudanFk)}`);
    const tamDefter = ["c", "a", "s"].every((i) => izinler(kim).has(i));
    k_(`${kim} maskeli okuma istekleri (fis_listesi_oku, muhasebe_oku${tamDefter ? "" : ", fis_defteri_oku"})`,
      ag.fk.fis_listesi_oku > 0 && ag.fk.muhasebe_oku > 0 && (tamDefter || ag.fk.fis_defteri_oku > 0), true);
    k_(`${kim} doğrudan fis_listesi / muhasebe / fis_defteri okuması reddedildi (geçiş)`, ag.dogrudanFk.length > 0 && ag.dogrudanFk.every((d) => d === 403 || d === 401)
      || (kim === "yon" && ag.dogrudanFk.every((d) => d === 403 || d === 401 || d === 200)), true);
    k_(`${kim} gizli kayda yazma denemesi yok (KR168 yanıtı)`, ag.kr168, []);
    k_(`${kim} bekleyen yazma kalmadı`, /muhasebe|fisdefter|cari:data/.test(bekleyen), false);
    const kasaGizliBeklenir = Object.values(KASA).some((x) => !izinVar(kim, x.izin));
    k_(`${kim} Kasa & Banka'da "gizli" yazısı ${kasaGizliBeklenir ? "var" : "yok"}`, /\bgizli\b/.test(ekranlar.kasaBanka), kasaGizliBeklenir);
    const kasaGorunmeli = Object.values(KASA).filter((x) => izinVar(kim, x.izin)).map((x) => trSayi(x.tutar));
    k_(`${kim} Kasa & Banka'da görünmesi gereken tutarlar`, kasaGorunmeli.filter((t) => !ekranlar.kasaBanka.includes(t)), []);
    const gizliBeklenir = Object.keys(SATIR).some((s) => !gorur(kim, s));
    k_(`${kim} cari kartında "gizli" yazısı ${gizliBeklenir ? "var" : "yok"}`, /\bgizli\b/.test(ekranlar.cariKarti), gizliBeklenir);
    k_(`${kim} cari listesinde "gizli" yazısı ${gizliBeklenir ? "var" : "yok"}`, /\bgizli\b/.test(ekranlar.cariListesi), gizliBeklenir);
    // Görmesi gereken tutar kartta görünüyor mu (maske fazla kapatmasın): c1'in görünen satırları.
    const gorunmeli = ["h1", "h2", "h4"].filter((s) => gorur(kim, s)).map((s) => trSayi(SATIR[s].tutar));
    k_(`${kim} cari kartında görünmesi gereken tutarlar`, gorunmeli.filter((t) => !ekranlar.cariKarti.includes(t)), []);
    k_(`${kim} sayfa hatası yok`, hatalar, []);
  } finally {
    await tarayici.close().catch(() => {});
    if (k.kapat) await k.kapat().catch(() => {});
  }
}

(async () => {
  const D = dbKur();
  console.log(`# K12E — gerçek istemci; şablon ${SABLON}; cari bayrağı açık (yalnız k12e_<pid> kopyası)`);
  try {
    for (const kim of (process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(K))) await rolOlc(D, kim);
    const md5 = D.sql("select md5(string_agg(t::text, '|' order by id)) from public.car_hareket t where id like 'k12-%'");
    console.log(`\n  car_hareket k12 satırları md5 (ölçüm sırasında yazma yok): ${md5.slice(0, 8)}`);
  } catch (e) { console.error(e); kalan += 1; } finally { D.sil(); }
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
