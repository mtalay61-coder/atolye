#!/usr/bin/env node
// K3 — ÇIKTILAR VE ÇEVRİMDIŞI AÇILIŞ, YETKİSİZ KULLANICI (7-0b-1, 1.744.926; YALNIZ YEREL PG — bayrak YALNIZ bu sınama kopyasında açılır).
// Kullanıcı (16 Aralık): "Çıktılar ve çevrimdışı açılış: Yetkisiz kullanıcıda Excel/fiyat listesi/yazdırma ile çevrimdışı önbellek akışını
// uçtan uca doğrula." Kapsam: KART FİYATI (ürün alış/satış, fiyat kuralları, ek fiyatlar, fiyat geçmişi) ve bunun kopyaları. Sipariş/fiş
// fiyatları, maaş ve maliyet bu sınamanın kapsamı DIŞINDA (açık — ölçülmez, "gizli" denmez).
//
// TEK TARAYICI = TEK CİHAZ (o4 düzeneği: kalıcı yerel depo). Tohum = kart fiyatlarında kullanılan ayırt edici sayılar; her çıktıda aranır.
//   Y  Yönetici (g7yon) — OLUMLU DENETİM: aynı çıktılarda tohum GÖRÜNÜR (görünmüyorsa ölçüm anlamsızdır; sınama bunu ayrıca yakalar).
//      Fiyat Listesi: her kaynak için Excel (XLSX taklidi → __sonFiyatListesiExcel) + Yazdır (__sonFiyatListesiYazdir);
//      Tanımlar › Yedek & Bulut: JSON Yedek İndir (gerçek indirme olayı, dosya okunur), Excel Özeti (__sonExcel), Şimdi yedekle (cihaz yedeği).
//   H  Çıkış → g7hic (stok/sipariş yazar, fiyat izni YOK, Fiyat Listesi ve Tanımlar görüntüleme VAR) — aynı çıktılar: tohum YOK.
//      Ayrıca cihaz dökümü (yerel depo + localStorage, park anahtarları ayrı) ve ekran metni.
//   D  Çevrimdışı açılış (oturum hic, ağ yok): ekranda tohum yok; cihaz kopyası yazılmadı.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k3-ciktilar.js   (PGHOST/PGUSER; K3_SABLON vars. den210_m70a)
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const O = require("../ortak.js");
const { girisYap } = require("../ekran/ortak-ekran.js");

const SABLON = process.env.K3_SABLON || "den210_m70a";
const DB = `k3_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const PAKET = path.join(__dirname, "..", "..", "stok-v2", "model2", "M7-0b1-fiyat-gizliligi.sql");
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));

const ALIS = ["1234.56", "3456.78", "6789.12", "2468.13"];
const SATIS = ["2345.67", "4567.89", "7891.23", "3579.24"];
const TOHUM = [...ALIS, ...SATIS];
// Tohum biçimleri: düz (1234.56), Türkçe (1234,56 / 1.234,56). Yazdırma ve Excel Türkçe biçim kullanabilir.
const bicimler = (t) => { const [a, b] = t.split("."); const binli = a.replace(/\B(?=(\d{3})+(?!\d))/g, "."); return [t, `${a},${b}`, `${binli},${b}`]; };
// Önünde rakam olmamalı (JSON'da `,1234.56` / `[1234.56` biçimleri de yakalanır — ilk sürüm `,` ve `.` öncülünü dışlıyordu, Yönetici'nin
// Excel çıktısında tohum "yok" görünüyordu: olumlu denetim bu yüzden çıktı başına ayrıca istenir).
const bul = (metin) => TOHUM.filter((t) => bicimler(t).some((b) => new RegExp(`(^|[^0-9])${b.replace(/[.,]/g, (c) => `\\${c}`)}(0*)([^0-9]|$)`).test(metin)));
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar", "fiyatlistesi"];
const yetki = (gor, yaz) => Object.fromEntries(MODS.map((m) => [m, { goruntuleme: gor.includes(m), kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }]));
const K = {
  yon: { id: "k3-y", ad: "K3 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS, MODS) },
  hic: { id: "k3-h", ad: "K3 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(MODS, ["stok", "siparis"]) },
};
const P1 = { id: "k3-p1", ad: "K3 Model", kategori: "Mamul", alis_fiyati: 1234.56, satis_fiyati: 2345.67,
  fiyat_kurallari: [{ tip: "Alış", kapsam: "cari", deger: "x", fiyat: 3456.78 }, { tip: "Satış", kapsam: "fiyatGrubu", deger: "G1", fiyat: 4567.89 }],
  ek: { ekFiyatlar: [{ id: "f1", tip: "Alış", paraBirimi: "TRY", tutar: 6789.12 }, { id: "f2", tip: "Satış", paraBirimi: "TRY", tutar: 7891.23 }],
    fiyatGecmisi: [{ id: "fl1", tip: "Alış", etiket: "Genel alış", eskiFiyat: 2468.13, yeniFiyat: 1234.56 },
      { id: "fl2", tip: "Satış", etiket: "Grup G1", eskiFiyat: 3579.24, yeniFiyat: 4567.89 }] },
  variants: [{ renk: "Siyah", beden: "40", miktar: 3 }] };

let gecen = 0, kalan = 0, acikBulgu = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

function kur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${PAKET}`);
  // Fiyat grubu tanımı (157 kaynak listesi `tanimlar.fiyatGruplari`'ndan): G1 satış grubu kaynağı Fiyat Listesi'nde ayrıca sınanır (kural 4567.89).
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true'),
    '{fiyatGruplari}', ${j([{ id: "G1", ad: "K3 Grup Satış", tip: "Satış", paraBirimi: "TRY" }])}::jsonb) where id='tekil'`);
  // varyant sütunu varsa doldurulur (Excel özeti varyant başına satır yazar); yoksa ürün yine listelenir.
  sql(`insert into public.urunler (id, ad, kategori, alis_fiyati, satis_fiyati, fiyat_kurallari, ek) values
    (${tirnak(P1.id)}, ${tirnak(P1.ad)}, ${tirnak(P1.kategori)}, ${P1.alis_fiyati}, ${P1.satis_fiyati}, ${j(P1.fiyat_kurallari)}::jsonb, ${j(P1.ek)}::jsonb)`);
  // Model 2 varyantı (varyantlar görünümü stk_varyant / stk_renk / stk_olcu'dan gelir): Excel özeti varyant başına satır yazar — varyantsız
  // ürün o çıktıda hiç görünmez ve ölçüm boş kalırdı.
  sql(`insert into public.stk_renk (id, ad, tur) values ('k3-r1', 'Siyah', 'renk');
    insert into public.stk_olcu (id, ad) values ('k3-o1', '40');
    insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('k3-v1', 'k3-p1', 'k3-r1', 'k3-o1', true)`);
  sql(`select public.mali_gizlilik_ayarla('urunler', true)`);
}

const KALICI = () => {
  const A = "__k3_depo";
  let kutu = {}; try { kutu = JSON.parse(localStorage.getItem(A) || "{}") || {}; } catch (e) { kutu = {}; }
  const yaz = () => localStorage.setItem(A, JSON.stringify(kutu));
  window.__depo = kutu;
  window.storage = {
    async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
    async set(a, d) { kutu[a] = String(d); yaz(); return { key: a, value: String(d), shared: true }; },
    async delete(a) { delete kutu[a]; yaz(); return { key: a, deleted: true, shared: true }; },
    async list(on = "") { return { keys: Object.keys(kutu).filter((k) => k.startsWith(on)), prefix: on, shared: true }; },
  };
};
const dokum = (s) => s.evaluate(() => {
  const depo = JSON.parse(localStorage.getItem("__k3_depo") || "{}");
  const park = (k) => k.includes("@park:") || k.startsWith("bekleyen:park@");
  const yedek = (k) => k.startsWith("yedek:");
  const acik = Object.fromEntries(Object.entries(depo).filter(([k]) => !park(k) && !yedek(k)));
  const yedekler = Object.fromEntries(Object.entries(depo).filter(([k]) => yedek(k)));
  const ls = {}; for (const k of Object.keys(localStorage)) if (k !== "__k3_depo" && !park(k)) ls[k] = localStorage.getItem(k);
  return { acik: JSON.stringify(acik), yedekAnahtar: Object.keys(yedekler), yedek: JSON.stringify(yedekler), ls: JSON.stringify(ls),
    ekran: document.body.innerText, stok: depo["stok:items"] || null };
});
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
const cikis = async (s) => {
  await s.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); });
  await s.waitForTimeout(500);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^(Evet|Çıkış Yap|Çık)$/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
};
const basla = async (s) => {
  await s.waitForTimeout(800);
  await s.evaluate(() => { if (!document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {});
};

// Bir kullanıcının bütün çıktıları: { ad → metin }. Ulaşılamayan çıktı "ULAŞILAMADI: <neden>" yazar (ölçülmedi sayılır, temiz sayılmaz).
async function ciktilar(s, etiket) {
  const c = {};
  // Fiyat Listesi — her kaynak
  const navVar = await s.evaluate(() => { const b = document.querySelector('[data-nav="Fiyat Listesi"]'); if (b) b.click(); return !!b; });
  await s.waitForTimeout(1500);
  if (!navVar) c["Fiyat Listesi"] = "ULAŞILAMADI: menüde yok";
  else {
    const kaynaklar = await s.evaluate(() => { const k = document.querySelector("[data-fiyat-listesi] [data-fl-kaynak]");
      return k ? [...k.options].map((o) => ({ v: o.value, ad: o.textContent.trim() })) : []; });
    not(`     ${etiket} Fiyat Listesi kaynakları: ${JSON.stringify(kaynaklar.map((k) => k.ad))}`);
    if (!kaynaklar.length) c["Fiyat Listesi"] = "ULAŞILAMADI: kaynak seçici yok";
    for (const k of kaynaklar) {
      await s.locator("[data-fiyat-listesi] [data-fl-kaynak]").first().selectOption(k.v);
      await s.waitForTimeout(500);
      const ekran = await s.evaluate(() => (document.querySelector("[data-fiyat-listesi]") || document.body).innerText
        + " " + [...document.querySelectorAll("[data-fiyat-listesi] input")].map((i) => i.value).join(" "));
      await s.evaluate(() => { window.__sonFiyatListesiExcel = null; window.__sonFiyatListesiYazdir = null; });
      const ex = await s.evaluate(() => { const b = document.querySelector("[data-fiyat-listesi] [data-fl-excel]"); if (!b || b.disabled) return "devre dışı"; b.click(); return "tık"; });
      await s.waitForTimeout(300);
      const yz = await s.evaluate(() => { const b = document.querySelector("[data-fiyat-listesi] [data-fl-yazdir]"); if (!b || b.disabled) return "devre dışı"; b.click(); return "tık"; });
      await s.waitForTimeout(600);
      const r = await s.evaluate(() => ({ excel: JSON.stringify(window.__sonFiyatListesiExcel), yazdir: String(window.__sonFiyatListesiYazdir || "") }));
      c[`Fiyat Listesi ekranı [${k.ad}]`] = ekran;
      c[`Fiyat Listesi Excel [${k.ad}]`] = ex === "tık" && r.excel !== "null" ? r.excel : `ULAŞILAMADI: ${ex}`;
      c[`Fiyat Listesi Yazdır [${k.ad}]`] = yz === "tık" && r.yazdir ? r.yazdir : `ULAŞILAMADI: ${yz}`;
    }
  }
  // Tanımlar › Yedek & Bulut
  await s.evaluate(() => { const b = document.querySelector('[data-nav="Tanımlar / Ayarlar"]') || [...document.querySelectorAll("[data-nav]")].find((x) => /Tanımlar/.test(x.getAttribute("data-nav"))); if (b) b.click(); });
  await s.waitForTimeout(1200);
  const sekme = await s.evaluate(() => { const b = document.querySelector('[data-tanim-sekme="yedek"]'); if (b) b.click(); return !!b; });
  await s.waitForTimeout(800);
  if (!sekme) { c["JSON yedek"] = c["Excel özeti"] = "ULAŞILAMADI: Yedek & Bulut sekmesi yok"; }
  else {
    try {
      const [indirme] = await Promise.all([
        s.waitForEvent("download", { timeout: 10000 }),
        s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /JSON Yedek İndir/.test(x.textContent)); if (b) b.click(); }),
      ]);
      const yol = path.join(process.env.K3_GECICI || path.join(__dirname, ".."), `.k3-yedek-${process.pid}.json`);
      await indirme.saveAs(yol);
      c["JSON yedek"] = fs.readFileSync(yol, "utf8");
      fs.unlinkSync(yol);
    } catch (e) { c["JSON yedek"] = `ULAŞILAMADI: ${e.message.split("\n")[0]}`; }
    await s.evaluate(() => { globalThis.__sonExcel = null; const b = [...document.querySelectorAll("button")].find((x) => /Excel Özeti İndir/.test(x.textContent)); if (b) b.click(); });
    await s.waitForTimeout(600);
    const ex = await s.evaluate(() => JSON.stringify(globalThis.__sonExcel));
    c["Excel özeti"] = ex !== "null" ? ex : "ULAŞILAMADI: Excel üretilmedi";
    const yd = await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Şimdi yedekle/.test(x.textContent)); if (b) b.click(); return !!b; });
    await s.waitForTimeout(1500);
    c["Günlük cihaz yedeği"] = yd ? await s.evaluate(() => { const d = JSON.parse(localStorage.getItem("__k3_depo") || "{}");
      const a = Object.keys(d).filter((k) => k.startsWith("yedek:")); return a.length ? a.map((k) => d[k]).join("") : "ULAŞILAMADI: düğmeye basıldı, yedek: anahtarı oluşmadı"; })
      : "ULAŞILAMADI: Şimdi yedekle düğmesi yok";
  }
  return c;
}

(async () => {
  kur();
  not(`k3-ciktilar · veritabanı ${DB} (şablon ${SABLON} + M7-0b1, bayrak AÇIK yalnız bu kopyada)`);
  const k = kopruKur({ veritabani: DB });
  process.env.TEST_HTML = process.env.K3_HTML || path.join(__dirname, "..", "test.html");
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, adres: O.TEST_KOK ? O.TEST_KOK + "test.html" : "https://atolye-test.invalid/test.html",
    yuklemeyiBekle: false,
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => { await s.addInitScript(KALICI); await k.bagla(s); } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept());
  await basla(sayfa);

  // ---------- Y · Yönetici (olumlu denetim) ----------
  not("\n■ Y · Yönetici (g7yon) — olumlu denetim: tohum çıktılarda GÖRÜNMELİ");
  let d0 = await yuklenmeyiBekle(sayfa);
  if (d0 === "giris") { await girisYap(sayfa, "g7yon"); d0 = await yuklenmeyiBekle(sayfa); }
  await sayfa.waitForTimeout(2500);
  k_("Y yüklendi", d0, "hazir");
  const cy = await ciktilar(sayfa, "Y");
  for (const [ad, metin] of Object.entries(cy)) not(`     Y ${ad}: ${metin.startsWith("ULAŞILAMADI") ? metin : `tohum ${JSON.stringify(bul(metin))}`}`);
  const yAlis = Object.values(cy).some((m) => bul(m).some((t) => ALIS.includes(t)));
  const ySatis = Object.values(cy).some((m) => bul(m).some((t) => SATIS.includes(t)));
  k_("Y olumlu denetim: Yönetici çıktılarında alış VE satış tohumu var (ölçüm düzeneği fiyatı yakalayabiliyor)", [yAlis, ySatis], [true, true]);
  k_("Y JSON yedek Yönetici'de alış tohumu taşıyor", bul(cy["JSON yedek"] || "").some((t) => ALIS.includes(t)), true);
  const yYedek = (await dokum(sayfa)).yedekAnahtar;
  not(`     Y cihaz yedek anahtarları: ${JSON.stringify(yYedek)}`);

  // ---------- H · g7hic ----------
  not("\n■ H · Çıkış → g7hic (fiyat izni yok; Fiyat Listesi ve Tanımlar görüntüleme var)");
  await cikis(sayfa); await sayfa.waitForTimeout(2500); await basla(sayfa);
  let dH = await yuklenmeyiBekle(sayfa);
  if (dH === "giris") { await girisYap(sayfa, "g7hic"); dH = await yuklenmeyiBekle(sayfa); }
  await sayfa.waitForTimeout(3000);
  k_("H yüklendi", dH, "hazir");
  // Çıktılara dokunmadan ÖNCE cihazdaki günlük yedek (Yönetici oturumunda alınmıştı): H girişinde ne kaldı?
  const dh0 = await dokum(sayfa);
  not(`     H giriş sonrası (çıktılardan önce) günlük yedek anahtarları ${JSON.stringify(dh0.yedekAnahtar)} · kart fiyatı tohumu ${JSON.stringify(bul(dh0.yedek))}`);
  // AÇIK BULGU (16 Aralık ölçümü, düzeltilmedi — karar gerekir): 093 `otomatikYedekAl` günlük cihaz yedeği kullanıcıdan BAĞIMSIZ tam
  // anlık görüntü; Yönetici oturumunda alınan `yedek:<gün>` fiyatsız kullanıcı girişinden sonra da kart fiyatlarıyla cihaz deposunda durur
  // (aynı gün yeni yedek alınınca üstüne yazılır; önceki günlerinki saklama süresince kalır). Uygulama içeriği GÖSTERMEZ (panel yalnız tarih),
  // geri yükleme bu kullanıcıda 036 `tamTabloYoluEngeli` (KR165) ile kapalı OLMALI — koddan çıkarım, bu sınamada ÖLÇÜLMEDİ. Yedek kurtarma kopyasıdır (yeniden okunabilir önbellek değil): silmek / maskelemek /
  // sahibine bağlamak veri koruma kararıdır — kullanıcıya soruldu. Bu satır başarısız sayılmaz, AYRI sayılır (sonuçta görünür).
  if (bul(dh0.yedek).length) { acikBulgu += 1; not(`  ⚠ [AÇIK BULGU: Yönetici oturumundan kalan günlük cihaz yedeği kart fiyatı taşıyor] ${JSON.stringify(bul(dh0.yedek))}`); }
  else k_("H girişinde cihazdaki (Yönetici oturumundan kalan) günlük yedekte kart fiyatı tohumu yok", bul(dh0.yedek), []);
  const ch = await ciktilar(sayfa, "H");
  // Her çıktı için OLUMLU DENETİM şartı: aynı çıktı Yönetici'de tohum taşımıyorsa H'deki "tohum yok" bir şey kanıtlamaz → "ölçülmedi".
  const olcumsuz = [];
  for (const [ad, metin] of Object.entries(ch)) {
    if (metin.startsWith("ULAŞILAMADI")) { olcumsuz.push(ad); not(`     H ${ad}: ${metin} (ölçülmedi — temiz sayılmaz)`); continue; }
    const yMetin = cy[ad] || "";
    if (yMetin.startsWith("ULAŞILAMADI") || !bul(yMetin).length) {
      olcumsuz.push(ad);
      not(`     H ${ad}: tohum ${JSON.stringify(bul(metin))} — Yönetici'de aynı çıktıda tohum yok (olumlu denetim yok → ölçülmedi)`);
      if (bul(metin).length) k_(`H ${ad}: tohum yok`, bul(metin), []);
      continue;
    }
    k_(`H ${ad}: tohum yok (Yönetici'de ${JSON.stringify(bul(yMetin))})`, bul(metin), []);
  }
  not(`     H ölçülemeyen çıktılar: ${JSON.stringify(olcumsuz)}`);
  k_("H Fiyat Listesi Excel ve Yazdır en az bir kaynakta ÜRETİLDİ (boş ölçüm değil)", Object.entries(ch).some(([a, m]) => /Excel \[/.test(a) && !m.startsWith("ULAŞILAMADI"))
    && Object.entries(ch).some(([a, m]) => /Yazdır \[/.test(a) && !m.startsWith("ULAŞILAMADI")), true);
  k_("H JSON yedek ve Excel özeti ÜRETİLDİ", [!String(ch["JSON yedek"]).startsWith("ULAŞILAMADI"), !String(ch["Excel özeti"]).startsWith("ULAŞILAMADI")], [true, true]);
  const dh = await dokum(sayfa);
  k_("H cihaz: açık depo (park ve günlük yedek hariç) tohum yok", bul(dh.acik), []);
  k_("H cihaz: localStorage (park hariç) tohum yok", bul(dh.ls), []);
  k_("H ekran metni tohum yok", bul(dh.ekran), []);
  // Günlük cihaz yedeği (093 `otomatikYedekAl`, `yedek:<gün>`) kullanıcıdan BAĞIMSIZ tam anlık görüntü — açık madde (K1 ölçümü). Ölçülür, yazılır.
  not(`     H cihaz günlük yedek anahtarları: ${JSON.stringify(dh.yedekAnahtar)} · yedeklerde kart fiyatı tohumu: ${JSON.stringify(bul(dh.yedek))}`);
  k_("H cihaz günlük yedeklerinde kart fiyatı tohumu yok", bul(dh.yedek), []);

  // ---------- D · çevrimdışı açılış ----------
  not("\n■ D · Çevrimdışı açılış — oturum g7hic, ağ yok");
  const stokOnce = dh.stok;
  await sayfa.route(/\/(rest|auth|functions)\/v1\//, (r) => r.abort("internetdisconnected"));
  await sayfa.reload(); await basla(sayfa);
  await sayfa.waitForTimeout(6000);
  const dd = await dokum(sayfa);
  not(`     D ekran (ilk 300): ${dd.ekran.replace(/\s+/g, " ").slice(0, 300)}`);
  k_("D ekran metni tohum yok", bul(dd.ekran), []);
  k_("D cihaz açık depo tohum yok", bul(dd.acik), []);
  k_("D cihaz kopyası üstüne yazılmadı", dd.stok === stokOnce, true);
  const dCikti = await sayfa.evaluate(() => { const b = document.querySelector('[data-nav="Fiyat Listesi"]'); if (b) b.click(); return !!b; });
  await sayfa.waitForTimeout(800);
  if (dCikti) {
    await sayfa.evaluate(() => { window.__sonFiyatListesiExcel = null; const b = document.querySelector("[data-fiyat-listesi] [data-fl-excel]"); if (b && !b.disabled) b.click(); });
    await sayfa.waitForTimeout(300);
    const ex = await sayfa.evaluate(() => JSON.stringify(window.__sonFiyatListesiExcel));
    not(`     D Fiyat Listesi Excel (çevrimdışı): ${ex === "null" ? "üretilmedi" : `üretildi, tohum ${JSON.stringify(bul(ex))}`}`);
    if (ex !== "null") k_("D çevrimdışı Fiyat Listesi Excel tohum yok", bul(ex), []);
  } else not("     D Fiyat Listesi menüsü yok (çevrimdışı kilit) — çıktı üretilemez");

  k_("sayfa hatası yok", hatalar, []);
  await tarayici.close(); await k.kapat?.();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`);
  not(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı, ${acikBulgu} açık bulgu (ayrı sayılır)`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (x) { /* */ } process.exit(2); });
