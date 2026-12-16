#!/usr/bin/env node
// K13 — CARİ / KASA / FİŞ DEFTERİ YEREL KOPYASI: KULLANICI VE GÖRME YETKİSİ DEĞİŞİMİ (7b-1, 17 Aralık; YALNIZ YEREL PG — canlıya bağlanmaz).
// Kullanıcı (17 Aralık): "Önce cihazdaki eski mali kopyaları kapat. cari:data, muhasebe:data, fisdefter:data için kullanıcı, firma ve görme
// yetkisi değişimini mevcut sahiplik mekanizmasına bağla. Yeniden okunabilir kopyaları temizle; bekleyen yazmaları ve belirsiz işlemleri
// sahibine bağlı koru. Yetkisi kaldırılan kullanıcıyla yeniden gönderimi ölç."
// Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban (şablon den210y_m7d = m7c + M7b1-fk); canlıya hizalı sayılmaz. 'cari' bayrağı
// YALNIZ bu sınama kopyasında açılır. Tohum K12E ile aynı (cari h1/h2/h4/h6, kasa k1–k3, çek q1, fiş SF1 başlığı, eski defter d1).
// TEK TARAYICI = TEK CİHAZ (o4 düzeni): window.storage localStorage'da kalıcı (yeniden yüklemede korunur, dökümü kolay).
//   A  tam (Yönetici değil; cariGor + alisGor + satisGor) girer → cihazdaki cari:data / muhasebe:data / fisdefter:data tohumları (önkoşul).
//   A' tam'ın GÖNDERİLEMEYEN cari yazması: h1 açıklaması değişir (eski yol, car_yaz ağda düşer) → bekleyen defter (cari:data).
//   B  Yönetici tam'ın cariGor'unu KALDIRIR (sunucu tanimlar). Aynı oturum, sayfa yenilenir. Ölçülen: cihaz deposu / localStorage (park hariç)
//      ve ekranda cari tohumu; bekleyen yazma: tam'ın DARALMIŞ oturumuyla gönderildi mi, gönderildiyse sunucu ne dedi (KR168 bekleniyor),
//      sunucudaki h1 değişti mi, bekleyen kayıp mı (defter / inceleme / park).
//   C  tam çıkar → hic (mali izin yok) girer. Ölçülen: cihaz / ekran tohumu, tam'ın bekleyeni hic oturumuyla GÖNDERİLMEDİ.
//   D  hic çıkar; Yönetici tam'a cariGor'u GERİ verir; tam girer. Ölçülen: bekleyen kaybolmadı (sunucuda / defterde / inceleme kaydında).
// Kullanım: cd test && node derle.js && node paket-test.js && [K13_HTML=<başka test.html>] node inceleme/k13-cari-yerel-kopya.js
"use strict";
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const O = require("../ortak.js");
const { girisYap } = require("../ekran/ortak-ekran.js");

const SABLON = process.env.K13_SABLON || "den210y_m7e";
const DB = `k13_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const YAZ = ["stok", "siparis", "cari", "muhasebe", "fisler"];
const yetki = (yaz, fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }])), ...(fiyat ? { fiyat } : {}) });
const TAM_FIYAT = { cariGor: true, alisGor: true, satisGor: true };
const K = {
  yon: { id: "k13-y", ad: "K13 Yönetici", kullaniciAdi: "k13yon", eposta: "k13yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS), bulutHesabi: true },
  tam: { id: "k13-t", ad: "K13 Tam", kullaniciAdi: "k13tam", eposta: "k13tam@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, TAM_FIYAT), bulutHesabi: true },
  hic: { id: "k13-h", ad: "K13 Hiç", kullaniciAdi: "k13hic", eposta: "k13hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ), bulutHesabi: true },
};
// Mali tohumlar: cari görmeyen (cariGor yok) kullanıcı bunların HİÇBİRİNİ görmemeli (S-3: her satır en az cari ister).
const SAYI = ["1111.17", "2222.27", "4444.47", "9191.19", "3434.34", "4545.45", "370.37", "1851.93", "5151.15", "5252.52"];
const METIN = ["K12NOT-ALFA", "K12NOT-BETA", "K12NOT-DELTA", "K12NOT-ETA", "K12KASA-1", "K12KASA-2", "K12KASA-3", "K12CEK-NOT", "K12FIS-SF", "K12DEF-1"];
const BEKLEYEN_AC = "K13-BEKLEYEN-DUZELTME";
const trSayi = (x) => Number(x).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const bul = (m) => [...SAYI.filter((t) => m.includes(t) || m.includes(trSayi(t))), ...METIN.filter((t) => m.includes(t))];
const anahtarTohum = (depo) => Object.fromEntries(["cari:data", "muhasebe:data", "fisdefter:data"].map((a) => [a, depo[a] == null ? "yok" : bul(depo[a]).length]));

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

function kur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  const fis = (id, aile, onek, tur, cari, tutar) => `(${tirnak(id)}, ${tirnak(tur)}, 'Cari', now(), ${tirnak(cari)}, ${tirnak(aile)}, ${tirnak(onek)}, ${tutar}, 'TRY')`;
  const SAT = [["h1", "k12-c1", null, "Borç", "1111.17", "K12NOT-ALFA"], ["h2", "k12-c1", "k12-SF1", "Borç", "2222.27", "K12NOT-BETA"],
    ["h4", "k12-c1", "k12-TH1", "Alacak", "4444.47", "K12NOT-DELTA"], ["h6", "k12-c3", null, "Borç", "9191.19", "K12NOT-ETA"]];
  const KASA = [["k1", "k12-TH1", 4444.47, "K12KASA-1"], ["k2", "k12-SF1", 2222.27, "K12KASA-2"], ["k3", null, 3434.34, "K12KASA-3"]];
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k12-c1', 'K12 Müşteri', 'Müşteri', '{}'), ('k12-c3', 'K12 Fişsiz', 'Müşteri', '{}');
    insert into public.stk_fis (id, tur, kaynak, tarih, cari_id, aile, onek, tutar, para_birimi) values
      ${fis("k12-SF1", "stok", "SF", "Satış", "k12-c1", 2222.27)}, ${fis("k12-TH1", "para", "TH", "Tahsilat", "k12-c1", 4444.47)};
    insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek, fis_no, fis_id) values
      ${SAT.map(([k, c, f, y, t, a], i) => `(${tirnak("k12-" + k)}, ${tirnak(c)}, '2026-12-1${i}', '2026-12-1${i}T10:00:00Z', ${tirnak(y)}, ${t}, 'TRY', 'Genel',
        ${tirnak(a)}, '{"kdvTutari": 1.23}'::jsonb, ${f ? tirnak(f) : "null"}, ${f ? tirnak(f) : "null"})`).join(", ")};
    update public.stk_fis set kdv = 370.37, aciklama = 'K12FIS-SF', kalemler = ${tirnak(JSON.stringify([{ urunAd: "K12 Ürün", miktar: 1, birimFiyat: 1851.93 }]))}::jsonb where id = 'k12-SF1';
    insert into public.kas_hesap (id, tur, veri) values ('k12-kasa', 'kasa', '{"ad": "K12 Kasa", "paraBirimi": "TRY"}');
    insert into public.kas_hareket (id, hesap_id, veri, fis_id) values ${KASA.map(([k, f, t, a]) => `(${tirnak("k12-" + k)}, 'k12-kasa',
      ${tirnak(JSON.stringify({ id: "k12-" + k, tarih: "2026-12-16", yon: "Giriş", tutar: t, aciklama: a, paraBirimi: "TRY", fisNo: f, cariId: "k12-c1" }))}::jsonb, ${f ? tirnak(f) : "null"})`).join(", ")};
    insert into public.kas_cek (id, veri) values ('k12-q1', ${tirnak(JSON.stringify({ id: "k12-q1", tip: "Alınan", cekNo: "K12Q", durum: "Portföyde", cariId: "k12-c1", paraBirimi: "TRY",
      tutar: 4545.45, not: "K12CEK-NOT", vadeTarihi: "2027-01-15", defter: "Genel" }))}::jsonb);
    insert into public.lst_kayit (tablo, id, sira, veri) values ('fis_defteri', 'k12-d1', 1, ${tirnak(JSON.stringify({ id: "k12-d1", fisNo: "k12-d1", tip: "Satış",
      kaynak: "Satış", cariId: "k12-c1", zaman: "2026-12-15T10:00:00Z", kalemler: [{ urunId: "u1", urunAd: "K12 Ürün", miktar: 2, birimFiyat: 5151.15, paraBirimi: "TRY" }],
      stokHareketleri: [], cariHareketleri: [{ id: "k12-d1-c", cariId: "k12-c1", yon: "Borç", tutar: 5252.52, aciklama: "K12DEF-1" }], iptal: false }))}::jsonb);
    set session_replication_role = origin;
    select public.mali_gizlilik_ayarla('cari', true);`);
}
const yetkiAyarla = (kim, fiyat) => sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when k->>'kullaniciAdi' = ${tirnak(K[kim].kullaniciAdi)}
  then jsonb_set(k, '{yetkiler,fiyat}', ${tirnak(JSON.stringify(fiyat))}::jsonb) else k end) from jsonb_array_elements(veri->'kullanicilar') k)) where id='tekil';
  select public.gorebilir('cari') is not null`);
const h1 = () => sql(`select aciklama || '|' || tutar from public.car_hareket where id = 'k12-h1'`);
const carMd5 = () => sql(`select md5(string_agg(t::text, '|' order by id)) from public.car_hareket t where id like 'k12-%'`).slice(0, 8);

// Kalıcı yerel depo (o4 ile aynı).
const KALICI = () => {
  const A = "__k13_depo";
  let kutu = {}; try { kutu = JSON.parse(localStorage.getItem(A) || "{}") || {}; } catch (e) { kutu = {}; }
  const yaz = () => localStorage.setItem(A, JSON.stringify(kutu));
  window.storage = {
    async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
    async set(a, d) { kutu[a] = String(d); yaz(); return { key: a, value: String(d), shared: true }; },
    async delete(a) { delete kutu[a]; yaz(); return { key: a, deleted: true, shared: true }; },
    async list(on = "") { return { keys: Object.keys(kutu).filter((k) => k.startsWith(on)), prefix: on, shared: true }; },
  };
};
// Park ve maskeli koruma anahtarları "sahibine bağlı" kayıttır (içerik gösterilmez, gönderilmez) — açık döküme katılmaz, ayrı sayılır.
const PARK = (k) => k.includes("@park:") || k.startsWith("bekleyen:park@") || k.startsWith("yerel:maliPark@");
const dokum = (s) => s.evaluate(() => {
  const PARK = (k) => k.includes("@park:") || k.startsWith("bekleyen:park@") || k.startsWith("yerel:maliPark@");
  const depo = JSON.parse(localStorage.getItem("__k13_depo") || "{}");
  const acik = Object.fromEntries(Object.entries(depo).filter(([k]) => !PARK(k)));
  const ls = {}; for (const k of Object.keys(localStorage)) if (k !== "__k13_depo" && !PARK(k)) ls[k] = localStorage.getItem(k);
  const park = [...Object.keys(depo).filter(PARK).map((k) => depo[k]), ...Object.keys(localStorage).filter(PARK).map((k) => localStorage.getItem(k))].join("\n");
  const etiket = Object.keys(localStorage).filter((k) => k.startsWith("yerel:sahip@")).map((k) => JSON.parse(localStorage.getItem(k)));
  let inceleme = {}; try { inceleme = JSON.parse(localStorage.getItem("bekleyen:inceleme") || "{}"); } catch (e) { /* */ }
  return { acik, acikMetin: JSON.stringify(acik), ls: JSON.stringify(ls), ekran: document.body.innerText, park,
    bekleyen: JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"), inceleme, etiket };
});
PARK.toString();
const yuklenmeyiBekle = async (s, n = 30) => {
  let bos = 0;
  for (let i = 0; i < n; i++) {
    const d = await s.evaluate(() => ({ menu: document.querySelectorAll("[data-nav]").length, yuk: document.body.innerText.includes("Yükleniyor"),
      sifre: [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null),
      bosKok: !!window.__App && !!document.getElementById("kok") && !document.getElementById("kok").childElementCount })).catch(() => ({}));
    if (d.sifre) return "giris";
    if (d.menu && !d.yuk) return "hazir";
    bos = d.bosKok ? bos + 1 : 0;
    if (bos >= 2) { bos = 0; await basla(s); }
    await s.waitForTimeout(1000);
  }
  return "zaman";
};
const basla = async (s) => {
  await s.waitForTimeout(800);
  await s.evaluate(() => { if (!document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {});
};
const cikis = async (s) => {
  await s.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); });
  await s.waitForTimeout(500);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^(Evet|Çıkış Yap|Çık)$/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(2500); await basla(s);
};
const gir = async (s, kim) => { let d = await yuklenmeyiBekle(s); if (d === "giris") { await girisYap(s, K[kim].kullaniciAdi); d = await yuklenmeyiBekle(s); } await s.waitForTimeout(3500); return d; };
// Ekran turu: cari kartı hareketleri + kasa hesabı + çekler + fişler (metin birleşimi).
const ekranTuru = async (s) => {
  const parca = [];
  const al = async () => parca.push(await s.evaluate(() => document.body.innerText));
  await O.modulAc(s, "Cari").catch(() => {}); await s.waitForTimeout(900); await al();
  await s.locator('button:has-text("K12 Müşteri"):visible').last().click().catch(() => {}); await s.waitForTimeout(800);
  await s.locator('[data-cari-sekme="hareketler"]:visible').last().click().catch(() => {}); await s.waitForTimeout(700); await al();
  await O.modulAc(s, "Kasa & Banka").catch(() => {}); await s.waitForTimeout(1000);
  await s.locator('[data-hesap-satir="k12-kasa"]:visible').first().click().catch(() => {}); await s.waitForTimeout(800); await al();
  for (const m of ["Çek & Senet", "Fişler"]) { await O.modulAc(s, m).catch(() => {}); await s.waitForTimeout(1000); await al(); }
  return parca.join("\n");
};

(async () => {
  kur();
  not(`# K13 — cari / kasa / fiş defteri yerel kopyası; veritabanı ${DB} (şablon ${SABLON}, 'cari' bayrağı AÇIK yalnız bu kopyada)`);
  const k = kopruKur({ veritabani: DB });
  const istekler = [];
  let cariYazmaDusur = false;
  process.env.TEST_HTML = process.env.K13_HTML || path.join(__dirname, "..", "test.html");
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, adres: O.TEST_KOK + "test.html", yuklemeyiBekle: false,
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KALICI);
      await k.bagla(s);
      await s.route(/\/rest\/v1\/(rpc\/car_yaz|rpc\/fis_yaz|cari_hareketleri|car_hareket)/, async (r) => {
        if (r.request().method() !== "GET" && cariYazmaDusur) return r.abort("internetdisconnected");
        return r.fallback();
      });
      s.on("response", async (y) => { const q = y.request(); const u = q.url(); if (!/\/rest\/v1\//.test(u) || q.method() === "GET") return;
        let g = ""; try { g = q.postData() || ""; } catch (e) { /* */ }
        let t = ""; try { t = y.status() >= 400 ? await y.text() : ""; } catch (e) { /* */ }
        istekler.push({ yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), yetki: (q.headers().authorization || "").replace(/^Bearer yerel-test:/, ""),
          bekleyenVar: g.includes(BEKLEYEN_AC), durum: y.status(), kod: (t.match(/"code":"([^"]+)"/) || [])[1] || null }); });
      s.on("requestfailed", (q) => { const u = q.url(); if (!/\/rest\/v1\//.test(u) || q.method() === "GET") return;
        let g = ""; try { g = q.postData() || ""; } catch (e) { /* */ }
        istekler.push({ yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), yetki: (q.headers().authorization || "").replace(/^Bearer yerel-test:/, ""), bekleyenVar: g.includes(BEKLEYEN_AC), durum: "düştü" }); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  if (process.env.K13_AYIKLA) sayfa.on("console", (m) => { const t = m.text(); if (/[Bb]ekleyen|park|sahip|[Yy]erel|Mali|mali/.test(t)) console.log("     [konsol]", m.type(), t.slice(0, 260)); });
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  await basla(sayfa);
  try {
    // ---------- A · tam ----------
    not("\n■ A · tam (cariGor + alisGor + satisGor; Yönetici değil) girer");
    k_("A yüklendi", await gir(sayfa, "tam"), "hazir");
    const ekA = await ekranTuru(sayfa);
    let d = await dokum(sayfa);
    not(`     A tohum taşıyan cihaz anahtarları: ${JSON.stringify(Object.fromEntries(Object.entries(d.acik).map(([a, v]) => [a, bul(v).length]).filter(([, n]) => n)))}`);
    not(`     A cihaz anahtarlarında tohum sayısı: ${JSON.stringify(anahtarTohum(d.acik))} · ekranda ${bul(ekA).length}`);
    k_("A önkoşul: tam ekranda tohumları görüyor (tam yetki)", bul(ekA).length > 0, true);
    k_("A önkoşul: cihazdaki cari:data tohum taşıyor", (anahtarTohum(d.acik)["cari:data"] || 0) > 0, true);

    // ---------- A' · gönderilemeyen cari yazması ----------
    not("\n■ A' · tam'ın gönderilemeyen cari yazması (h1 açıklaması; eski yol, ağ düşer)");
    cariYazmaDusur = true;
    const a2 = await sayfa.evaluate(async (AC) => {
      const e = window.__erp; e.fisDefteriKuruluAyarla(false);
      const o = await window.storage.get("cari:data"); const l = JSON.parse(o.value);
      const yeni = l.map((c) => c.id !== "k12-c1" ? c : { ...c, hareketler: (c.hareketler || []).map((h) => (h.id === "k12-h1" ? { ...h, aciklama: AC } : h)) });
      let hata = null; try { await e.tabloYaz("cari:data", "cariler", yeni); } catch (x) { hata = String(x && x.message || x).slice(0, 120); }
      await new Promise((r) => setTimeout(r, 2500));
      return { hata, defter: Object.keys(e.bekleyenYazmalariOku()) };
    }, BEKLEYEN_AC);
    cariYazmaDusur = false;
    d = await dokum(sayfa);
    not(`     A' tabloYaz → ${JSON.stringify(a2)} · istekler ${JSON.stringify(istekler.splice(0).map((i) => [i.yol, i.durum, i.bekleyenVar]))}`);
    k_("A' bekleyen defterde cari:data var; cihaz kopyasında bekleyen açıklama", [!!d.bekleyen["cari:data"], d.acikMetin.includes(BEKLEYEN_AC)], [true, true]);
    k_("A' sunucuda h1 değişmedi", h1(), "K12NOT-ALFA|1111.17");
    const md0 = carMd5();

    // ---------- B · yetki kaldırıldı, aynı kullanıcı ----------
    not("\n■ B · Yönetici tam'ın cariGor'unu kaldırır (sunucu tanimlar); tam'ın sayfası yenilenir (aynı oturum)");
    yetkiAyarla("tam", { alisGor: true, satisGor: true });
    k_("B sunucu: tam artık cari görmüyor", sql(`select veri->'kullanicilar' @> '[{"kullaniciAdi":"k13tam","yetkiler":{"fiyat":{"cariGor":true}}}]' from public.tanimlar where id='tekil'`), "f");
    await sayfa.reload(); await basla(sayfa);
    k_("B yüklendi", await gir(sayfa, "tam"), "hazir");
    await sayfa.waitForTimeout(4000);
    const ekB = await ekranTuru(sayfa);
    d = await dokum(sayfa);
    const yB = istekler.splice(0);
    not(`     B tohum taşıyan cihaz anahtarları: ${JSON.stringify(Object.fromEntries(Object.entries(d.acik).map(([a, v]) => [a, bul(v).length]).filter(([, n]) => n)))} · localStorage: ${JSON.stringify(Object.entries(JSON.parse(d.ls)).filter(([, v]) => bul(String(v)).length).map(([a]) => a))}`);
    not(`     B cihaz anahtarlarında tohum: ${JSON.stringify(anahtarTohum(d.acik))} · etiket ${JSON.stringify(d.etiket.map((e) => [e.gor, e.maskeli]))}`);
    not(`     B yazma istekleri: ${JSON.stringify(yB.map((i) => [i.yol, i.durum, i.kod, i.bekleyenVar]))}`);
    not(`     B defter ${JSON.stringify(Object.keys(d.bekleyen))} · inceleme ${JSON.stringify(Object.fromEntries(Object.entries(d.inceleme).map(([t, v]) => [t, Object.keys(v)])))} · park içinde bekleyen ${d.park.includes(BEKLEYEN_AC)}`);
    k_("B cihaz deposu (park / sahibine bağlı koruma hariç): cari tohumu yok", bul(d.acikMetin), []);
    k_("B localStorage (park hariç): cari tohumu yok", bul(d.ls), []);
    k_("B ekran: cari tohumu yok", bul(ekB), []);
    k_("B bekleyen açıklama ekranda yok (yetkisiz kalan mali satır içeriği)", ekB.includes(BEKLEYEN_AC), false);
    k_("B sunucuda car_hareket değişmedi (değer kaybı yok)", carMd5(), md0);
    const kayipYokB = d.acikMetin.includes(BEKLEYEN_AC) || d.park.includes(BEKLEYEN_AC) || JSON.stringify(d.inceleme).includes(BEKLEYEN_AC);
    k_("B bekleyen kaybolmadı (defter içeriği / sahibine bağlı koruma / inceleme)", kayipYokB, true);
    k_("B daralmış oturumla gizli satır değişikliği sunucuya GİTMEDİ (ya da KR168 ile reddedildi)", yB.filter((i) => i.bekleyenVar && i.durum !== "düştü" && i.kod !== "KR168").length, 0);

    // ---------- C · başka kullanıcı ----------
    not("\n■ C · tam çıkar → hic (mali izin yok) girer");
    await cikis(sayfa);
    k_("C yüklendi", await gir(sayfa, "hic"), "hazir");
    const ekC = await ekranTuru(sayfa);
    d = await dokum(sayfa);
    const yC = istekler.splice(0);
    not(`     C cihaz anahtarlarında tohum: ${JSON.stringify(anahtarTohum(d.acik))} · yazma istekleri ${JSON.stringify(yC.map((i) => [i.yol, i.yetki.replace(/@.*/, "@…"), i.durum, i.bekleyenVar]))}`);
    k_("C cihaz deposu (park hariç): cari tohumu yok", bul(d.acikMetin), []);
    k_("C localStorage (park hariç): cari tohumu yok", bul(d.ls), []);
    k_("C ekran: cari tohumu yok", bul(ekC), []);
    k_("C tam'ın bekleyeni hic oturumuyla GÖNDERİLMEDİ", yC.filter((i) => i.bekleyenVar && i.yetki === K.hic.eposta).length, 0);
    k_("C sunucuda car_hareket değişmedi", carMd5(), md0);

    // ---------- D · yetki geri, tam döner ----------
    not("\n■ D · hic çıkar; tam'a cariGor geri verilir; tam girer");
    yetkiAyarla("tam", TAM_FIYAT);
    await cikis(sayfa);
    k_("D yüklendi", await gir(sayfa, "tam"), "hazir");
    await sayfa.waitForTimeout(6000);
    d = await dokum(sayfa);
    const yD = istekler.splice(0);
    const sunucu = h1();
    not(`     D sunucu h1 ${JSON.stringify(sunucu)} · istekler ${JSON.stringify(yD.map((i) => [i.yol, i.durum, i.kod, i.bekleyenVar]))} · defter ${JSON.stringify(Object.keys(d.bekleyen))} · inceleme ${JSON.stringify(Object.keys(d.inceleme))}`);
    not(`     D park kayıtları: ${JSON.stringify(await sayfa.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bekleyen:park@")).map((k) => k.replace(/@[^/]*\//, "@<firma>/").replace(/#\d+$/, "#<damga>"))))}`);
    const maliParkD = await sayfa.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bekleyen:park@") && k.includes("k13tam~")).length);
    k_("D görme geri gelince tam'ın mali parkı geri kondu (park kalmadı)", maliParkD, 0);
    k_("D geri konan bekleyen tam oturumunda işlendi (sunucu ya da inceleme; yetkisiz oturuma gitmedi)", yD.some((i) => i.bekleyenVar && i.yetki === K.tam.eposta) || JSON.stringify(d.inceleme).includes(BEKLEYEN_AC) || h1().startsWith(BEKLEYEN_AC), true);
    const kayipYokD = sunucu.startsWith(BEKLEYEN_AC) || d.acikMetin.includes(BEKLEYEN_AC) || d.park.includes(BEKLEYEN_AC) || JSON.stringify(d.inceleme).includes(BEKLEYEN_AC);
    k_("D bekleyen kaybolmadı (sunucuda / defterde / koruma kaydında / incelemede)", kayipYokD, true);
    k_("D sunucuda h1 tutarı değişmedi", sunucu.endsWith("|1111.17"), true);
    k_("D bekleyen yalnız tam oturumuyla gönderildi (gönderildiyse)", yD.filter((i) => i.bekleyenVar).every((i) => i.yetki === K.tam.eposta), true);
    k_("sayfa hatası yok", hatalar, []);
  } catch (e) { console.error(e); kalan += 1; } finally {
    await tarayici.close().catch(() => {}); await k.kapat?.().catch?.(() => {});
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (e) { /* */ }
  }
  not(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  process.exit(kalan ? 2 : 0);
})();
