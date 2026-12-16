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
// (7) sayfa hataları. Kapsam dışı (raporda AÇIK): fiş defteri (fis_listesi bayrak açıkken 42501), Excel / PDF dosya içeriği, gün sonu,
// finans / kâr-zarar raporları, kasa.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k12e-cari-gizli-ekran.js
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");
const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const SABLON = process.env.K12E_SABLON || "den210y_m7c";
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
const izinler = (kim) => { const k = K[kim]; if (k.rol === "Yönetici") return new Set(["c", "a", "s"]);
  const f = k.yetkiler.fiyat || {}; return new Set([...(f.cariGor ? ["c"] : []), ...(f.alisGor ? ["a"] : []), ...(f.satisGor ? ["s"] : [])]); };
const gorur = (kim, s) => SATIR[s].izin.every((i) => izinler(kim).has(i));
const trSayi = (x) => Number(x).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const bicimler = (x) => [...new Set([trSayi(x), trSayi(Math.abs(x)), String(x)])];
function yasak(kim) {
  const y = [];
  Object.keys(SATIR).forEach((k) => { if (!gorur(kim, k)) y.push(...bicimler(SATIR[k].tutar), SATIR[k].ac); });
  Object.entries(BAKIYE).forEach(([cid, b]) => { if (!Object.keys(SATIR).filter((k) => SATIR[k].cari === cid).every((k) => gorur(kim, k))) y.push(...bicimler(b)); });
  // Görünen tutarlarla çakışan biçim (ör. c3 bakiyesi = h6 tutarı) yasak sayılmaz.
  const izinli = new Set(Object.keys(SATIR).filter((k) => gorur(kim, k)).flatMap((k) => bicimler(SATIR[k].tutar)));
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
    set session_replication_role = origin;
    select public.mali_gizlilik_ayarla('cari', true);`);
  return { db, sql, sil: () => { try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* */ } } };
}

async function rolOlc(D, kim) {
  console.log(`\n── ${kim} (${[...izinler(kim)].join("+") || "mali izin yok"}) ──`);
  const k = kopruKur({ veritabani: D.db });
  const ag = { maskeli: 0, dogrudan: [] };
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await k.bagla(s);
      s.on("response", (y) => { const u = y.request().url();
        if (/rpc\/cari_hareketleri_oku/.test(u)) ag.maskeli += 1;
        if (/\/rest\/v1\/cari_hareketleri\?/.test(u)) ag.dogrudan.push(y.status()); });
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
    const yerel = await sayfa.evaluate(async () => { try { const o = await window.storage.get("cari:data"); return o && o.value ? o.value : ""; } catch (e) { return "okunamadı"; } });
    k_(`${kim} maskeli okuma isteği`, ag.maskeli > 0, true);
    k_(`${kim} doğrudan cari_hareketleri okuması reddedildi (42501 → geçiş)`, ag.dogrudan.length > 0 && ag.dogrudan.every((d) => d === 403 || d === 401), true);
    const Y = yasak(kim);
    for (const [ad, m] of Object.entries(ekranlar)) {
      const sizan = Y.filter((t) => m.includes(t));
      k_(`${kim} ${ad}: gizli tohum yok`, sizan, []);
      k_(`${kim} ${ad}: NaN / undefined yok`, /\bNaN\b|undefined/.test(m), false);
    }
    k_(`${kim} yerel cari:data: gizli tohum yok`, Y.filter((t) => yerel.includes(t)), []);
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
