#!/usr/bin/env node
// K5 — GÜNLÜK CİHAZ YEDEĞİ SAHİPLİĞİ (049 + 093 + 100, 1.744.927; YALNIZ YEREL PG — bayrak YALNIZ bu sınama kopyasında açılır).
// Kullanıcı (16 Aralık): "Yönetici → yetkisiz kullanıcı geçişinde ve uygulama yeniden açıldığında bilinen fiyatların günlük yedeklerde
// kalmadığını ölç. Bekleyen kayıtların korunduğunu da doğrula."
// TEK TARAYICI = TEK CİHAZ (k3 düzeneği: kalıcı yerel depo `__k5_depo`). Tohum = k3 ile aynı kart fiyatları.
//   Y  g7yon (Yönetici) girer → açılışta günlük yedek alınır: tohum VAR (olumlu denetim). Cihaza ESKİ GÜNLERİN yedekleri de konur
//      (`yedek:2026-12-01`, `yedek:2026-12-02`, aynı tohumla) ve Yönetici'nin gönderilemeyen bir sipariş düzeltmesi bırakılır.
//   C  Çıkış → günlük yedeklerin HEPSİ silindi (eski günler dahil); bekleyen demeti ve sahip etiketi yerinde.
//   H  g7hic (fiyat izni yok) girer → Yönetici'nin bekleyeni g7yon adına park (gönderilmedi, ekranda yok); yeni günlük yedek ALINDI ve
//      tohum YOK; cihazda hiçbir `yedek:<gün>`de tohum yok.
//   R  Yeniden açılış (sayfa yenilenir, hic yeniden girer) → günlük yedeklerde tohum yok; park duruyor.
//   E  Çıkış yolu ATLANMIŞ kullanıcı değişimi (ör. sekme kapandı, oturum düştü): yedek etiketi önceki bir Yönetici'ye çevrilir + eski günün tohumlu yedeği konur,
//      sayfa yenilenir, hic girer → etiket uyuşmadığı için temizlendi.
//   G  Aynı kullanıcıda görme daralması: g7fiy (fiyat görme VAR) girer → yedekte tohum VAR (olumlu); yönetim (sınama SQL'i) g7fiy'in fiyat
//      görmesini kaldırır, yenilenir, g7fiy yeniden girer → eski yedekler silindi, yenisinde tohum yok.
//   S  g7yon döner → kendi parkı geri kondu ve kendi oturumuyla gönderildi (sahibine bağlı korunma sürüyor).
// DIŞI: firma değişimi uçtan uca ölçülmedi (birim-gunluk-yedek "başka firma → temizle"); `yedek:geri-yukleme-oncesi` (seçim: korunur) ayrıca
// yazılır, başarısız sayılmaz. Dışarı indirilmiş yedek dosyaları bu temizliğin kapsamında değildir (ulaşılamaz).
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k5-gunluk-yedek.js   (K5_HTML: başka test.html — önce/sonra)
"use strict";
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const O = require("../ortak.js");
const { girisYap } = require("../ekran/ortak-ekran.js");

const SABLON = process.env.K5_SABLON || "den210_m70a";
const DB = `k5_${process.pid}`;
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
const yetki = (gor, yaz, fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: gor.includes(m), kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }])),
  ...(fiyat ? { fiyat } : {}) });
const K = {
  yon: { id: "k5-y", ad: "K5 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS, MODS) },
  hic: { id: "k5-h", ad: "K5 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(MODS, ["stok"]) },
  fiy: { id: "k5-f", ad: "K5 Fiyatçı", kullaniciAdi: "g7fiy", eposta: "g7fiy@atolye.local", rol: "Kullanıcı", yetkiler: yetki(MODS, ["stok"], { alisGor: true, satisGor: true }) },
};
const P1 = { id: "k3-p1", ad: "K3 Model", kategori: "Mamul", alis_fiyati: 1234.56, satis_fiyati: 2345.67,
  fiyat_kurallari: [{ tip: "Alış", kapsam: "cari", deger: "x", fiyat: 3456.78 }, { tip: "Satış", kapsam: "fiyatGrubu", deger: "G1", fiyat: 4567.89 }],
  ek: { ekFiyatlar: [{ id: "f1", tip: "Alış", paraBirimi: "TRY", tutar: 6789.12 }, { id: "f2", tip: "Satış", paraBirimi: "TRY", tutar: 7891.23 }],
    fiyatGecmisi: [{ id: "fl1", tip: "Alış", etiket: "Genel alış", eskiFiyat: 2468.13, yeniFiyat: 1234.56 },
      { id: "fl2", tip: "Satış", etiket: "Grup G1", eskiFiyat: 3579.24, yeniFiyat: 4567.89 }] },
  variants: [{ renk: "Siyah", beden: "40", miktar: 3 }] };

const SIP = "sp-inc-1";
const NOTY = "K5 Yönetici bekleyen sipariş düzeltmesi";
const ESKI = ["yedek:2026-12-01", "yedek:2026-12-02"];
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

function kur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${PAKET}`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`insert into public.urunler (id, ad, kategori, alis_fiyati, satis_fiyati, fiyat_kurallari, ek) values
    (${tirnak(P1.id)}, ${tirnak(P1.ad)}, ${tirnak(P1.kategori)}, ${P1.alis_fiyati}, ${P1.satis_fiyati}, ${j(P1.fiyat_kurallari)}::jsonb, ${j(P1.ek)}::jsonb)`);
  sql(`select public.mali_gizlilik_ayarla('urunler', true)`);
}
const sunucuNot = () => sql(`select coalesce(not_metni, '<boş>') from public.siparisler where id=${tirnak(SIP)}`);
// Uygulamanın okuma dönüşümü (045 `kayitaCevir` + `ekiKokeAc`, sipariş + kalemler) — sunucu satırından yerel kopya kaydı.
const ISTISNA = { not_metni: "not", fiyat: "birimFiyat", min_stok: "minStok" };
const alanAdi = (s) => ISTISNA[s] || s.replace(/_([a-z])/g, (_, h) => h.toUpperCase());
const cevir = (r) => { const k = {}; Object.entries(r).forEach(([s, v]) => { if (s !== "surum") k[alanAdi(s)] = v; });
  const { ek, ...kalan2 } = k; return ek && typeof ek === "object" && !Array.isArray(ek) ? { ...ek, ...kalan2 } : kalan2; };
function yerelSiparisler(notMetni) {
  const sip = JSON.parse(sql(`select coalesce(json_agg(row_to_json(s) order by s.id), '[]') from public.siparisler s`));
  const kal = JSON.parse(sql(`select coalesce(json_agg(row_to_json(k) order by k.siparis_id, k.sira), '[]') from public.siparis_kalemleri k`));
  return sip.map((s) => ({ ...cevir(s), ...(s.id === SIP ? { not: notMetni } : {}), kalemler: kal.filter((k) => k.siparis_id === s.id).map(cevir) }));
}

const KALICI = () => {
  const A = "__k5_depo";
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
// Cihaz dökümü: günlük yedekler (anahtar + tohum), geri yükleme öncesi kopyası ayrı, bekleyen demeti, parklar, etiketler.
const dokum = (s, isaret) => s.evaluate((m) => {
  const depo = JSON.parse(localStorage.getItem("__k5_depo") || "{}");
  const gunluk = Object.keys(depo).filter((k) => /^yedek:\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  const parkLs = Object.keys(localStorage).filter((k) => k.startsWith("bekleyen:park@"));
  const etiket = (on) => Object.keys(localStorage).filter((k) => k.startsWith(on)).map((k) => (JSON.parse(localStorage.getItem(k)) || {}).kullanici);
  return { gunluk, gunlukMetin: gunluk.map((k) => depo[k]).join("\n"), gunlukBasina: Object.fromEntries(gunluk.map((k) => [k, depo[k]])),
    geriYuklemeOncesi: depo["yedek:geri-yukleme-oncesi"] || null,
    bekleyen: JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"), parkLs: parkLs.map((k) => k.replace(/^bekleyen:park@[^/]*\//, "").replace(/#\d+$/, "")),
    parkta: Object.keys(depo).some((k) => k.includes("@park:") && (depo[k] || "").includes(m)),
    ekranda: document.body.innerText.includes(m), demetSahibi: etiket("bekleyen:sahip@"), yedekSahibi: etiket("gunlukYedek:sahip@") };
}, isaret);
const yuklenmeyiBekle = async (s, n = 30) => {
  let bos = 0;
  for (let i = 0; i < n; i++) {
    const d = await s.evaluate(() => ({ menu: document.querySelectorAll("[data-nav]").length, yuk: document.body.innerText.includes("Yükleniyor"),
      sifre: [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null),
      bosKok: !!window.__App && !!document.getElementById("kok") && !document.getElementById("kok").childElementCount })).catch(() => ({}));
    if (d.sifre) return "giris";
    if (d.menu && !d.yuk) return "hazir";
    bos = d.bosKok ? bos + 1 : 0;
    if (bos >= 2) { yuklenmeyiBekle.yeniden += 1; bos = 0; await basla(s); }
    await s.waitForTimeout(1000);
  }
  return "zaman";
};
yuklenmeyiBekle.yeniden = 0;
const cikis = async (s) => {
  await s.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); });
  await s.waitForTimeout(500);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^(Evet|Çıkış Yap|Çık)$/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
};
// Yeniden yüklemeden sonra uygulama test.html'de el ile başlatılır (ekran/ortak-ekran.js `yenile` ile aynı).
const basla = async (s) => {
  await s.waitForTimeout(800);
  await s.evaluate(() => { if (!document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {});
};

(async () => {
  kur();
  not(`k5-gunluk-yedek · veritabanı ${DB} (şablon ${SABLON} + M7-0b1, bayrak AÇIK yalnız bu kopyada)`);
  const k = kopruKur({ veritabani: DB });
  const istekler = [];
  let sipDusur = false;
  process.env.TEST_HTML = process.env.K5_HTML || path.join(__dirname, "..", "test.html");
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, adres: O.TEST_KOK ? O.TEST_KOK + "test.html" : "https://atolye-test.invalid/test.html",
    yuklemeyiBekle: false,
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KALICI);
      await k.bagla(s);
      await s.route(/\/rest\/v1\/(siparis|rpc\/)/, async (r) => {
        if (r.request().method() !== "GET" && sipDusur && /siparis/.test(r.request().url() + (r.request().postData() || ""))) return r.abort("internetdisconnected");
        return r.fallback();
      });
      s.on("request", (q) => { const u = q.url(); if (!/\/rest\/v1\//.test(u) || q.method() === "GET") return;
        let g = ""; try { g = q.postData() || ""; } catch (e) { /* */ }
        istekler.push({ yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), yetki: (q.headers().authorization || "").replace(/^Bearer yerel-test:/, ""), g, dustu: sipDusur }); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept());
  const gir = async (ad) => { await basla(sayfa); let r = await yuklenmeyiBekle(sayfa); if (r === "giris") { await girisYap(sayfa, ad); r = await yuklenmeyiBekle(sayfa); } await sayfa.waitForTimeout(5000); return r; };
  const cik = async () => { await cikis(sayfa); await sayfa.waitForTimeout(3500); await basla(sayfa); return yuklenmeyiBekle(sayfa); };
  const yenile = async (ad) => { await sayfa.reload(); return gir(ad); };
  const giden = (bas, isaret) => istekler.slice(bas).filter((i) => !i.dustu && i.g.includes(isaret));
  const depoYaz = (anahtarlar, deger) => sayfa.evaluate(({ a, v }) => { const d = JSON.parse(localStorage.getItem("__k5_depo") || "{}"); a.forEach((x) => { d[x] = v; }); localStorage.setItem("__k5_depo", JSON.stringify(d)); }, { a: anahtarlar, v: deger });

  // ---------- Y ----------
  not("\n■ Y · g7yon (Yönetici) — açılış yedeği (olumlu denetim), eski günler, bekleyen sipariş düzeltmesi");
  k_("Y yüklendi", await gir("g7yon"), "hazir");
  let d = await dokum(sayfa, NOTY);
  const bugunAnahtar = d.gunluk.filter((a) => !ESKI.includes(a));
  not(`     Y günlük yedekler ${JSON.stringify(d.gunluk)} · tohum ${JSON.stringify(bul(d.gunlukMetin))} · yedek sahibi ${JSON.stringify(d.yedekSahibi)}`);
  k_("Y olumlu denetim: açılışta bugünün yedeği alındı ve alış + satış tohumu taşıyor", [bugunAnahtar.length, bul(d.gunlukMetin).some((t) => ALIS.includes(t)), bul(d.gunlukMetin).some((t) => SATIS.includes(t))], [1, true, true]);
  // Eski günlerin yedekleri (bu sürümden önce ya da önceki günlerde Yönetici oturumunda alınmış gibi): bugünkünün içeriğiyle.
  await depoYaz(ESKI, d.gunlukBasina[bugunAnahtar[0]] || "");
  // Geri yükleme öncesi kopyası (seçim: temizliğe GİRMEZ) — ölçülür, açık madde olarak yazılır.
  await depoYaz(["yedek:geri-yukleme-oncesi"], d.gunlukBasina[bugunAnahtar[0]] || "");
  sipDusur = true;
  const liste = yerelSiparisler(NOTY);
  await sayfa.evaluate(({ liste, sip }) => {
    const depo = JSON.parse(localStorage.getItem("__k5_depo") || "{}"); depo["siparis:data"] = JSON.stringify(liste); localStorage.setItem("__k5_depo", JSON.stringify(depo));
    const y = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}");
    y["siparis:data"] = { tablo: "siparisler", zaman: new Date().toISOString(), deneme: 1, hata: "Failed to fetch — PATCH siparisler" };
    localStorage.setItem("bekleyen:yazma", JSON.stringify(y));
    const kd = JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}"); kd.siparisler = { ana: { [sip]: "yaz" }, cocuk: {} };
    localStorage.setItem("bekleyen:kayitlar", JSON.stringify(kd));
  }, { liste, sip: SIP });
  k_("Y bekleyen bırakıldıktan sonra yüklendi", await yenile("g7yon"), "hazir");
  d = await dokum(sayfa, NOTY);
  not(`     Y günlük yedekler ${JSON.stringify(d.gunluk)} · tohum içeren ${JSON.stringify(d.gunluk.filter((a) => bul(d.gunlukBasina[a]).length))}`);
  k_("Y çıkış öncesi: 3 günlük yedek tohumlu; bekleyen siparis:data defterde, etiket g7yon, sunucu değişmedi",
    [d.gunluk.filter((a) => bul(d.gunlukBasina[a]).length).length, !!d.bekleyen["siparis:data"], d.demetSahibi, sunucuNot()], [3, true, ["g7yon@atolye.local"], "<boş>"]);

  // ---------- C ----------
  not("\n■ C · Çıkış");
  const cBas = istekler.length;
  k_("C çıkış → giriş ekranı", await cik(), "giris");
  d = await dokum(sayfa, NOTY);
  k_("C günlük yedeklerin HEPSİ silindi (eski günler dahil)", d.gunluk, []);
  k_("C bekleyen demeti ve sahip etiketi korundu (siparis:data defterde, etiket g7yon)", [!!d.bekleyen["siparis:data"], d.demetSahibi], [true, ["g7yon@atolye.local"]]);
  k_("C yedek sahip etiketi kaldırıldı", d.yedekSahibi, []);

  // ---------- H ----------
  not("\n■ H · g7hic (fiyat izni yok) girer");
  sipDusur = false;
  await girisYap(sayfa, "g7hic"); k_("H yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(6000);
  d = await dokum(sayfa, NOTY);
  not(`     H günlük yedekler ${JSON.stringify(d.gunluk)} · parklar ${JSON.stringify(d.parkLs)} · yedek sahibi ${JSON.stringify(d.yedekSahibi)}`);
  k_("H yeni günlük yedek ALINDI (ölçüm boş değil) ve hiçbir günlük yedekte kart fiyatı tohumu yok", [d.gunluk.length >= 1, bul(d.gunlukMetin)], [true, []]);
  k_("H eski günlerin yedekleri geri gelmedi", d.gunluk.filter((a) => ESKI.includes(a)), []);
  k_("H Yönetici'nin bekleyeni g7yon adına park, içerik parkta, hic oturumuyla gönderilmedi, ekranda yok, sunucu değişmedi",
    [d.parkLs.includes("g7yon@atolye.local"), d.parkta, giden(cBas, NOTY).length, d.ekranda, sunucuNot()], [true, true, 0, false, "<boş>"]);

  // ---------- R ----------
  not("\n■ R · Yeniden açılış (g7hic)");
  k_("R yüklendi", await yenile("g7hic"), "hazir");
  d = await dokum(sayfa, NOTY);
  k_("R günlük yedeklerde tohum yok; park duruyor; gönderilmedi", [bul(d.gunlukMetin), d.parkLs.includes("g7yon@atolye.local"), giden(cBas, NOTY).length], [[], true, 0]);

  // ---------- E ----------
  not("\n■ E · Çıkış yolu atlanmış kullanıcı değişimi (yedek etiketi önceki Yönetici + eski günün tohumlu yedeği, hic girer)");
  await depoYaz(["yedek:2026-12-03"], JSON.stringify({ stok: [{ id: P1.id, alisFiyati: Number(ALIS[0]), satisFiyati: Number(SATIS[0]) }] }));
  await sayfa.evaluate(() => { Object.keys(localStorage).filter((a) => a.startsWith("gunlukYedek:sahip@")).forEach((a) => {
    const e = JSON.parse(localStorage.getItem(a)); localStorage.setItem(a, JSON.stringify({ ...e, kullanici: "sub:onceki-yonetici", gor: "AS" })); }); });
  d = await dokum(sayfa, NOTY);
  k_("E hazırlık: tohumlu eski yedek cihazda", bul(d.gunlukMetin).length > 0, true);
  k_("E yüklendi", await yenile("g7hic"), "hazir");
  d = await dokum(sayfa, NOTY);
  k_("E etiket uyuşmadı → eski yedek silindi, günlük yedeklerde tohum yok, park duruyor", [d.gunluk.includes("yedek:2026-12-03"), bul(d.gunlukMetin), d.parkLs.includes("g7yon@atolye.local")], [false, [], true]);

  // ---------- G ----------
  not("\n■ G · Aynı kullanıcıda görme daralması (g7fiy)");
  k_("G hic çıkış", await cik(), "giris");
  await girisYap(sayfa, "g7fiy"); k_("G g7fiy yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(6000);
  d = await dokum(sayfa, NOTY);
  not(`     G (görme AS) günlük yedekler ${JSON.stringify(d.gunluk)} · tohum ${JSON.stringify(bul(d.gunlukMetin))}`);
  k_("G olumlu denetim: fiyat gören g7fiy'in yedeğinde tohum VAR", bul(d.gunlukMetin).length > 0, true);
  await depoYaz(["yedek:2026-12-04"], d.gunlukMetin);
  const fiyYeni = { ...K.fiy, yetkiler: yetki(MODS, ["stok"], { alisGor: false, satisGor: false }) };
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', ${j([K.yon, K.hic, fiyYeni])}::jsonb) where id='tekil'`);
  k_("G yetki daraltıldıktan sonra yeniden açıldı", await yenile("g7fiy"), "hazir");
  d = await dokum(sayfa, NOTY);
  not(`     G (görme '') günlük yedekler ${JSON.stringify(d.gunluk)} · yedek sahibi ${JSON.stringify(d.yedekSahibi)}`);
  k_("G görme daraldı → eski yedekler silindi, günlük yedeklerde tohum yok", [d.gunluk.includes("yedek:2026-12-04"), bul(d.gunlukMetin)], [false, []]);

  // ---------- S ----------
  not("\n■ S · g7yon döner — kendi bekleyeni");
  const sBas = istekler.length;
  k_("S g7fiy çıkış", await cik(), "giris");
  await girisYap(sayfa, "g7yon"); k_("S yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(8000);
  d = await dokum(sayfa, NOTY);
  const sGiden = giden(sBas, NOTY);
  k_("S g7yon'un parkı geri kondu ve yazma g7yon oturumuyla gitti; sunucuda düzeltme", [d.parkLs.includes("g7yon@atolye.local"), sGiden.length > 0 && sGiden.every((i) => i.yetki === K.yon.eposta), sunucuNot()], [false, true, NOTY]);

  // ---------- açık madde: geri yükleme öncesi kopyası ----------
  not(`\n  ⚠ [AÇIK MADDE — seçim: temizliğe girmez] yedek:geri-yukleme-oncesi cihazda ${d.geriYuklemeOncesi ? "DURUYOR" : "yok"}, kart fiyatı tohumu ${JSON.stringify(bul(d.geriYuklemeOncesi || ""))}`);
  k_("sayfa hatası yok", hatalar, []);
  await tarayici.close(); await k.kapat?.();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`);
  not(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (x) { /* */ } process.exit(2); });
