#!/usr/bin/env node
// Ö-4 — CİHAZDA NE KALIR (7-0b-1 istemci, 1.744.925; YALNIZ YEREL PG — bayrak YALNIZ bu sınama kopyasında açılır).
// Kullanıcı (15 Aralık): "Önbellek temizliğinde önemli ayrım: yeniden okunabilir mali önbellek silinebilir; bekleyen yazmalar ve sonucu belirsiz
// işlemler silinmesin. Sahiplerine bağlı korunsun, başka kullanıcıya içerikleri gösterilmesin." + "kim yetki verebilir, kim hangi veriyi
// okuyabilir ve cihazda ne kalır zincirini güvenceye alıyoruz."
//
// TEK TARAYICI = TEK CİHAZ. Yerel depo (window.storage = uygulamanın IndexedDB köprüsü) yeniden yüklemede KORUNUR: ortak.js'in tohum deposu her
// yüklemede baştan kurulduğu için burada localStorage'a yazan kalıcı bir depo kurulur (davranış aynı: get/set/delete/list).
//   A  Yönetici (g7yon) girer: bayrak açık → doğrudan ürün okuması 42501 → maskeli RPC (Yönetici TAM görür). Cihazdaki stok:items fiyatlıdır
//      (önkoşul — "temizlik" ölçümünün anlamı olsun). Sahip etiketi yon/AS/maskeli.
//   A' Yönetici'nin GÖNDERİLEMEYEN ürün yazması: ürün yazma uçları bu aşamada düşürülür; ürün kartı EKRANDAN düzenlenip kaydedilir (uygulama
//      yerel kopyayı yazar, yazma düşer → bekleyen defter). Açılış okuması yerele ürün yazmaz (ölçüldü) — cihaz kopyası bu yazmayla oluşur.
//   B  Çıkış → aynı sekmede g7hic (fiyat izni yok) girer. Ölçülen: depoda ve localStorage'da (park anahtarları HARİÇ) fiyat tohumu 0; ekranda 0;
//      Yönetici'nin bekleyen yazması hic oturumuyla GÖNDERİLMEDİ; park anahtarlarında korunuyor; canlı defterde yok.
//   C  hic çıkar → g7yon yeniden girer: park geri konur; bekleyen yazma Yönetici oturumuyla gönderilir (sunucuda ad değişti) ya da defterde
//      durur — kayıp yok.
//   D  Çevrimdışı açılış: oturum hic, ağ yok, cihazdaki kopya Yönetici'nin → içerik GÖSTERİLMEZ (veri kilidi "başka kullanıcının yerel
//      kopyası" ya da giriş ekranı — ölçülen yazılır), ekranda fiyat yok, kopya üstüne yazılmaz.
//   O4_BAYRAK=0: bayrak kapalı karşılaştırma kipi (yukarıda). O4_HTML: başka bir test.html (ör. 1.744.924 — önce/sonra).
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/o4-yerel-kopya.js   (PGHOST/PGUSER; varsayılan taze kur.sh tabanı; O4_SABLON=<taban> eski yol)
"use strict";
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const O = require("../ortak.js");
const { girisYap } = require("../ekran/ortak-ekran.js");

// TABAN (17 Aralık, K-E6-1 — kullanıcı: "şablonun kaybolması kapanış kanıtı değildir. Mevcut temiz kurulum ve HTTPS düzeneğiyle ilgili dar
// ölçümü yeniden kur."): varsayılan TAZE KURULUM (stok-v2/temiz-kurulum/kur.sh; M7-0b1 dahil güncel zincir). Eski yol yalnız O4_SABLON
// verilirse: şablon kopyası + M7-0b1 paketi (kur.sh tabanına paket YENİDEN uygulanmaz — daha yeni işlevleri eski sürümle ezerdi).
const SABLON = process.env.O4_SABLON || "";
const KUR = path.join(__dirname, "..", "..", "stok-v2", "temiz-kurulum", "kur.sh");
// O4_BAYRAK=0: bayrak KAPALI karşılaştırma kipi — beklenen, 1.744.924 davranışının AYNEN sürmesi (049 hiç çalışmaz: etiket/park yok; fiyat
// gizliliği yok). Önceden var olan "başka kullanıcının bekleyen yazması yeni oturumla gider" davranışı bu kipte ölçülüp AÇIK olarak yazılır.
const BAYRAK = process.env.O4_BAYRAK !== "0";
const DB = `o4_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const PAKET = path.join(__dirname, "..", "..", "stok-v2", "model2", "M7-0b1-fiyat-gizliligi.sql");
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));

const ALIS = ["1234.56", "3456.78", "6789.12", "2468.13"];
const SATIS = ["2345.67", "4567.89", "7891.23", "3579.24"];
const TOHUM = [...ALIS, ...SATIS];
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz) => Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }]));
const K = {
  yon: { id: "o4-y", ad: "O4 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS) },
  hic: { id: "o4-h", ad: "O4 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis"]) },
};
const P1 = { id: "o4-p1", ad: "O4 Model", kategori: "Mamul", alis_fiyati: 1234.56, satis_fiyati: 2345.67,
  fiyat_kurallari: [{ tip: "Alış", kapsam: "cari", deger: "x", fiyat: 3456.78 }, { tip: "Satış", kapsam: "fiyatGrubu", deger: "G1", fiyat: 4567.89 }],
  ek: { ekFiyatlar: [{ id: "f1", tip: "Alış", paraBirimi: "TRY", tutar: 6789.12 }, { id: "f2", tip: "Satış", paraBirimi: "TRY", tutar: 7891.23 }],
    fiyatGecmisi: [{ id: "fl1", tip: "Alış", etiket: "Genel alış", eskiFiyat: 2468.13, yeniFiyat: 1234.56 },
      { id: "fl2", tip: "Satış", etiket: "Grup G1", eskiFiyat: 3579.24, yeniFiyat: 4567.89 }] } };
const BEKLEYEN_AD = "O4 Model — Yönetici bekleyen düzeltme";

let gecen = 0, kalan = 0;
const satirlar = [];
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  const s = `  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`; satirlar.push(s); console.log(s); return ok; };
const not = (s) => { satirlar.push(s); console.log(s); };
const bul = (metin) => TOHUM.filter((t) => new RegExp(`(^|[^0-9])${t.replace(".", "\\.")}(0*)([^0-9]|$)`).test(metin));

function kur() {
  if (SABLON) {
    execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
    execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${PAKET}`);
  } else {
    execSync(`${KUR} ${DB}`, { env: { ...process.env, YONETICI_EPOSTA: K.yon.eposta }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
    // kur.sh üç bayrağı da açar; o4 yalnız ÜRÜN gizliliğinin cihaz kopyasını ölçer (ilk tasarım) → cari/sipariş kapalı, ürün BAYRAK'a göre.
    sql(`select public.mali_gizlilik_ayarla('cari', false); select public.mali_gizlilik_ayarla('siparis', false); select public.mali_gizlilik_ayarla('urunler', ${BAYRAK})`);
  }
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`insert into public.urunler (id, ad, kategori, alis_fiyati, satis_fiyati, fiyat_kurallari, ek) values
    (${tirnak(P1.id)}, ${tirnak(P1.ad)}, ${tirnak(P1.kategori)}, ${P1.alis_fiyati}, ${P1.satis_fiyati}, ${j(P1.fiyat_kurallari)}::jsonb, ${j(P1.ek)}::jsonb)`);
  // Çöp kaydı istemcinin GERÇEK biçiminde (16 Aralık, g7b3-cop-bicimi): `veri` = uygulama kaydı, ürünün tam kopyası `veri.veri` altında
  // (077 `copaAt`). İlk sürüm ürünü köke koyuyordu — o biçimde maske çalışıyor, gerçek biçimde fiyat açık dönüyordu.
  sql(`insert into public.cop (id, tur, baslik, veri) values ('o4-cop1', 'urun', 'O4 Çöpteki', ${j({ id: "o4-cop1", tur: "urun", baslik: "O4 Çöpteki", ozet: "Ürün", veri: { id: "o4-p9", ad: "O4 Çöpteki", alisFiyati: 1234.56, satisFiyati: 2345.67, fiyatKurallari: [{ tip: "Alış", kapsam: "cari", deger: "x", fiyat: 6789.12 }] } })}::jsonb)`);
  if (process.env.O4_BAYRAK !== "0") sql(`select public.mali_gizlilik_ayarla('urunler', true)`);
}

// Kalıcı yerel depo: uygulamanın window.storage köprüsü (IndexedDB) yerine localStorage'da tutulan aynı arayüz. Tohum deposundan SONRA kurulur
// (init script sırası) → onu geçersiz kılar. Yeniden yüklemede içerik korunur (gerçek cihazdaki IndexedDB gibi).
const KALICI = () => {
  const A = "__o4_depo";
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

// Cihaz dökümü: depo (park hariç / park), localStorage (park ve depo yansısı hariç), ekran metni.
const dokum = (s) => s.evaluate(() => {
  const depo = JSON.parse(localStorage.getItem("__o4_depo") || "{}");
  const parkDepo = Object.keys(depo).filter((k) => k.includes("@park:"));
  const acikDepo = Object.fromEntries(Object.entries(depo).filter(([k]) => !k.includes("@park:")));
  const ls = {}; for (const k of Object.keys(localStorage)) if (k !== "__o4_depo" && !k.startsWith("bekleyen:park@")) ls[k] = localStorage.getItem(k);
  const parkLs = Object.keys(localStorage).filter((k) => k.startsWith("bekleyen:park@"));
  const etiket = Object.keys(localStorage).filter((k) => k.startsWith("yerel:sahip@")).map((k) => JSON.parse(localStorage.getItem(k)));
  return { acikDepo: JSON.stringify(acikDepo), ls: JSON.stringify(ls), ekran: document.body.innerText, parkDepo, parkLs,
    parkIcerik: parkLs.map((k) => localStorage.getItem(k)).join(""), parkDepoIcerik: parkDepo.map((k) => depo[k]).join(""),
    bekleyen: JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"), etiket, stokVar: "stok:items" in depo,
    stok: depo["stok:items"] || null };
});

// 1.744.926 (049): sahiplik park ettiğinde / kendi parkını geri koyduğunda uygulama sayfayı BİLEREK yeniden yükler (100 giriş etkisi,
// çıkış). Sınama düzeneği uygulamayı goto'dan sonra ELLE bağladığı için yeni belge boş kalır — boş belge iki tur görülürse (uygulama
// paketi yüklenmiş, kök boş) yeniden bağlanır. Kaç kez yeniden bağlandığı `yuklenmeyiBekle.yeniden`de sayılır (ölçüm notu).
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
  not(`o4-yerel-kopya · veritabanı ${DB} (${SABLON ? `şablon ${SABLON} + M7-0b1` : "taze kurulum kur.sh"}; ürün bayrağı ${BAYRAK ? "AÇIK" : "KAPALI"}, cari/sipariş kapalı; adres ${O.TEST_KOK ? "HTTPS TEST_KOK" : "atolye-test.invalid"})`);
  const k = kopruKur({ veritabani: DB });
  const istekler = [];
  let urunYazmaDusur = false;
  process.env.TEST_HTML = process.env.O4_HTML || path.join(__dirname, "..", "test.html");
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, adres: O.TEST_KOK ? O.TEST_KOK + "test.html" : "https://atolye-test.invalid/test.html",
    yuklemeyiBekle: false,
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await s.addInitScript(KALICI);
      if (process.env.O4_IZ) await s.addInitScript(() => {
        const asil = Storage.prototype.setItem, sil = Storage.prototype.removeItem;
        Storage.prototype.setItem = function (a, d) { if (a === "bekleyen:yazma" && !/stok:items/.test(d) && /stok:items/.test(this.getItem(a) || "")) console.log("IZ-DEFTER setItem " + String(d).slice(0, 120) + " :: " + new Error().stack.split("\n").slice(2, 14).join(" | ")); return asil.call(this, a, d); };
        const ds = window.storage.set; window.storage.set = async function (a, d) { if (a === "stok:items") console.log("IZ-DEFTER depo stok:items boy=" + String(d).length + " ad=" + /Yönetici bekleyen/.test(d) + " :: " + new Error().stack.split("\n").slice(2, 14).join(" | ")); return ds.call(this, a, d); };
        Storage.prototype.removeItem = function (a) { if (a === "bekleyen:yazma") console.log("IZ-DEFTER remove :: " + new Error().stack.split("\n").slice(2, 9).join(" | ")); return sil.call(this, a); };
      });
      await k.bagla(s);
      // Ürün yazmaları (Yönetici aşaması A'): sunucuya gitmeden düşer — "gönderilemeyen yazma" hâli.
      await s.route(/\/rest\/v1\/(urunler|rpc\/korumali_yaz)/, async (r) => {
        const m = r.request().method();
        if (m !== "GET" && urunYazmaDusur) return r.abort("internetdisconnected");
        return r.fallback();
      });
      s.on("request", (q) => { const u = q.url(); if (!/\/rest\/v1\//.test(u) || q.method() === "GET") return;
        let g = ""; try { g = q.postData() || ""; } catch (e) { /* */ }
        istekler.push({ m: q.method(), yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), yetki: (q.headers().authorization || "").replace(/^Bearer yerel-test:/, ""), g }); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  if (process.env.O4_AYIKLA) sayfa.on("console", (m) => { const t = m.text(); if (process.env.O4_HEPSI || /[Bb]ekleyen|park|sahip|yerel|Mali|IZ-DEFTER/.test(t)) console.log("     [konsol]", m.type(), t.slice(0, 260)); });
  sayfa.on("dialog", (d) => d.accept());
  await basla(sayfa);

  // ---------- A · Yönetici ----------
  not("\n■ A · Yönetici (g7yon) girer — bayrak açık, Yönetici tam görür");
  let d0 = await yuklenmeyiBekle(sayfa);
  if (d0 === "giris") { await girisYap(sayfa, "g7yon"); d0 = await yuklenmeyiBekle(sayfa); }
  await sayfa.waitForTimeout(2500);
  // Yerel ürün kopyası uygulamada YAZMA ya da sunucu değişikliği uygulanırken oluşur (açılış okuması yerele yazmaz — ölçüldü). Uygulamanın kendi
  // "stoku sunucudan uygula" yolu (100 `stokuSunucudanUygula`, değişiklik yoklamasının kullandığı) çağrılır: Yönetici'nin cihaz kopyası bu yoldan oluşur.
  const uygulandi = await sayfa.evaluate(async () => (window.__stokuSunucudanUygula ? window.__stokuSunucudanUygula() : "kanca yok"));
  await sayfa.waitForTimeout(1500);
  let d = await dokum(sayfa);
  not(`     A stokuSunucudanUygula → ${JSON.stringify(uygulandi)}`);
  k_("A yüklendi", d0, "hazir");
  // 937: görme özeti cari harfini de taşır (Yönetici → "CAS"; 049 maliGormeOzeti). Önceki beklenti "AS" idi.
  k_(BAYRAK ? "A sahip etiketi: g7yon · CAS · maskeli" : "A (bayrak kapalı) sahip etiketi YOK — 049 çalışmadı", d.etiket.map((e) => [e.kullanici, e.gor, e.maskeli]),
    BAYRAK ? [["g7yon@atolye.local", "CAS", true]] : []);
  if (process.env.O4_AYIKLA) console.log(JSON.stringify(await sayfa.evaluate(() => ({ kalici: Object.keys(JSON.parse(localStorage.getItem("__o4_depo") || "{}")),
    depo: window.__depo ? Object.keys(window.__depo) : null, ls: Object.keys(localStorage), stokBoy: (window.__depo && window.__depo["stok:items"] || "").length,
    stokOrnek: (window.__depo && window.__depo["stok:items"] || "").slice(0, 400) }))));
  const okumaYolu = istekler.length; // yazma isteği sayacı başlangıcı (yalnız yazmalar kaydediliyor)

  // ---------- A' · Yönetici'nin gönderilemeyen yazması: ürün kartı ekrandan düzenlenir, yazma ucu düşer ----------
  urunYazmaDusur = true;
  await sayfa.evaluate(() => { const b = document.querySelector('[data-nav="Ürün Stok"]'); if (b) b.click(); });
  await sayfa.waitForTimeout(1200);
  await sayfa.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "O4 Model" && e.getBoundingClientRect().width > 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
    if (el) el.click();
  });
  await sayfa.waitForTimeout(1200);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll('[data-kart-eylem="duzenle"]')].find((x) => x.offsetParent); if (b) b.click(); });
  await sayfa.waitForTimeout(900);
  const adBulundu = await sayfa.evaluate((ad) => { const i = [...document.querySelectorAll("input")].find((x) => x.offsetParent && x.value === "O4 Model");
    if (!i) return false; i.setAttribute("data-o4-ad", "1"); return true; }, BEKLEYEN_AD);
  if (adBulundu) await sayfa.locator('[data-o4-ad="1"]').fill(BEKLEYEN_AD);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll('[data-kart-eylem="kaydet"]')].find((x) => x.offsetParent); if (b) b.click(); });
  await sayfa.waitForTimeout(4000);
  not(`     A' ürün kartı: ad kutusu bulundu ${adBulundu}`);
  d = await dokum(sayfa);
  k_("A' önkoşul: cihazdaki stok:items Yönetici fiyatlarını taşıyor (alış tohumu var)", bul(d.acikDepo).some((t) => ALIS.includes(t)), true);
  k_("A' ekrandan kayıt: defterde stok:items bekliyor, cihaz kopyasında düzeltilmiş ad", [!!d.bekleyen["stok:items"], (d.stok || "").includes(BEKLEYEN_AD)], [true, true]);

  // ---------- B · çıkış → hic ----------
  not("\n■ B · Çıkış → aynı sekmede g7hic (fiyat izni yok)");
  const bOnce = istekler.length;
  if (process.env.O4_AYIKLA) { const x = await dokum(sayfa); console.log(`     [iz çıkış öncesi] defter=${JSON.stringify(x.bekleyen)} stokAd=${(x.stok || "").includes(BEKLEYEN_AD)}`); }
  await cikis(sayfa);
  await sayfa.waitForTimeout(2500);
  if (process.env.O4_YENILE === "1") await sayfa.reload();   // ayıklama: eski istemcide çıkış sonrası elle yenileme
  await basla(sayfa);
  urunYazmaDusur = false;   // hic oturumunda yazma uçları AÇIK: bekleyen gönderilirse ölçülür
  let dB = await yuklenmeyiBekle(sayfa);
  const iz = async (ad) => { if (!process.env.O4_AYIKLA) return; const x = await dokum(sayfa);
    console.log(`     [iz ${ad}] defter=${JSON.stringify(Object.keys(x.bekleyen))} depo=${JSON.stringify(Object.keys(JSON.parse(await sayfa.evaluate(() => localStorage.getItem("__o4_depo") || "{}"))))} park=${JSON.stringify(x.parkLs)} stokAd=${(x.stok || "").includes(BEKLEYEN_AD)} etiket=${JSON.stringify(x.etiket)}`);
    console.log(`     [iz ${ad}] yazmalar=${JSON.stringify(istekler.slice(bOnce).map((i) => [i.m, i.yol, i.yetki, i.g.includes(BEKLEYEN_AD)]))}`); };
  await iz("çıkış sonrası giriş ekranı");
  k_("B çıkıştan sonra giriş ekranı", dB, "giris");
  await girisYap(sayfa, "g7hic");
  dB = await yuklenmeyiBekle(sayfa);
  await sayfa.waitForTimeout(4000);
  await iz("hic yüklendi");
  d = await dokum(sayfa);
  k_("B yüklendi", dB, "hazir");
  const hicYazma = istekler.slice(bOnce).filter((i) => i.yetki === K.hic.eposta && /urunler|korumali_yaz/.test(i.yol));
  if (BAYRAK) {
    k_("B depo (park hariç): fiyat tohumu yok", bul(d.acikDepo), []);
    k_("B localStorage (park hariç): fiyat tohumu yok", bul(d.ls), []);
    k_("B ekran metni: fiyat tohumu yok", bul(d.ekran), []);
    k_("B Yönetici'nin bekleyen adı ekranda / açık depoda yok", [d.ekran.includes(BEKLEYEN_AD), d.acikDepo.includes(BEKLEYEN_AD)], [false, false]);
    k_("B Yönetici'nin bekleyen yazması hic oturumuyla GÖNDERİLMEDİ", hicYazma.filter((i) => i.g.includes(BEKLEYEN_AD)).length, 0);
    k_("B canlı defterde stok:items yok (park edildi)", !!d.bekleyen["stok:items"], false);
    // Park biçimi 1.744.926 (K1): KOPYA + zaman damgası — içerik anahtarı `<anahtar>@park:<sahip>#<damga>`, defter girdisi
    // `bekleyen:park@<firma>/<sahip>#<damga>` = { surum: 2, defter: { <defter anahtarı>: <JSON metni> }, icerik: [...] }.
    const parkKayit = (() => { try { return JSON.parse(d.parkIcerik); } catch (e) { return null; } })();
    const parkDefterYazmali = !!(parkKayit && parkKayit.defter && /stok:items/.test(String(parkKayit.defter["bekleyen:yazma"] || "")));
    k_("B park: depoda stok:items@park:g7yon#<damga> + localStorage defter girdisi (bekleyen:yazma içinde stok:items)",
      [d.parkDepo.map((k) => k.replace(/#\d+$/, "#<damga>")), d.parkLs.length, parkKayit && parkKayit.surum, parkDefterYazmali],
      [["stok:items@park:g7yon@atolye.local#<damga>"], 1, 2, true]);
    k_("B park içeriği korunuyor (Yönetici'nin düzeltmesi kayıp değil)", d.parkDepoIcerik.includes(BEKLEYEN_AD), true);
    k_("B sahip etiketi: g7hic · '' · maskeli", d.etiket.map((e) => [e.kullanici, e.gor, e.maskeli]), [["g7hic@atolye.local", "", true]]);
    k_("B sunucuda ürün adı değişmedi", sql(`select ad from public.urunler where id='o4-p1'`), P1.ad);
    not(`     park sınırı (kullanıcı kararı gereği): park içeriği CİHAZDA durur — fiyat tohumu sayısı ${bul(d.parkDepoIcerik).length}; uygulama hic oturumunda ayrıştırmaz/göstermez`);
  } else {
    // 1.744.926 (K1, kullanıcı 16 Aralık: "başkasının mali olmayan yazması da yeni oturumla otomatik gönderilmesin"): bekleyen yazma
    // SAHİPLİĞİ bayraktan BAĞIMSIZ — bayrak kapalıyken de Yönetici'nin demeti park edilir. Mali yerel kopya etiketi (yerelSahip) ise
    // bayrağa bağlı kalır (maskeli yol görülmedi → etiket yok).
    k_("B (bayrak kapalı) bekleyen sahipliği çalıştı: park var (depo 1, defter girdisi 1); mali kopya etiketi yok", [d.parkDepo.length, d.parkLs.length, d.etiket.length], [1, 1, 0]);
    k_("B (bayrak kapalı) bekleyen kayıp değil: parkta, defterde ya da sunucuda",
      d.parkDepoIcerik.includes(BEKLEYEN_AD) || !!d.bekleyen["stok:items"] || sql(`select ad from public.urunler where id='o4-p1'`) === BEKLEYEN_AD, true);
    k_("B (bayrak kapalı) Yönetici'nin bekleyen yazması hic oturumuyla GÖNDERİLMEDİ (1.744.924'te gidebiliyordu)", hicYazma.filter((i) => i.g.includes(BEKLEYEN_AD)).length, 0);
    not(`     B (bayrak kapalı): hic ekranında fiyat tohumu ${bul(d.ekran).length} (bayrak kapalıyken fiyat gizliliği yok — tasarım gereği)`);
  }

  // ---------- C · hic çıkar → Yönetici döner ----------
  not("\n■ C · hic çıkar → g7yon yeniden girer: park geri konur, bekleyen Yönetici oturumuyla gider");
  const cOnce = istekler.length;
  await cikis(sayfa);
  await sayfa.waitForTimeout(2500);
  await basla(sayfa);
  let dC = await yuklenmeyiBekle(sayfa);
  if (dC === "giris") { await girisYap(sayfa, "g7yon"); dC = await yuklenmeyiBekle(sayfa); }
  await sayfa.waitForTimeout(6000);
  d = await dokum(sayfa);
  if (dC !== "hazir") not(`     [C ekran] ${d.ekran.replace(/\s+/g, " ").slice(0, 600)}`);
  not(`     C: uygulamanın bilerek yaptığı yeniden yüklemeden sonra düzeneğin yeniden bağlama sayısı (toplam): ${yuklenmeyiBekle.yeniden}`);
  k_("C yüklendi", dC, "hazir");
  k_("C park kalmadı (geri konuldu)", [d.parkDepo.length, d.parkLs.length], [0, 0]);
  const sunucuAd = sql(`select ad from public.urunler where id='o4-p1'`);
  const yonYazma = istekler.slice(cOnce).filter((i) => /urunler|korumali_yaz/.test(i.yol) && i.g.includes(BEKLEYEN_AD));
  const kayipYok = sunucuAd === BEKLEYEN_AD || !!d.bekleyen["stok:items"];
  k_("C kayıp yok: sunucuda düzeltilmiş ad YA DA defterde bekliyor", kayipYok, true);
  not(`     C ölçülen: sunucu adı ${JSON.stringify(sunucuAd)} · defterde stok:items ${!!d.bekleyen["stok:items"]} · gönderen oturum(lar) ${JSON.stringify([...new Set(yonYazma.map((i) => i.yetki))])}`);
  k_("C bekleyen yalnız Yönetici oturumuyla gönderildi (gönderildiyse)", yonYazma.every((i) => i.yetki === K.yon.eposta), true);

  // ---------- D · çevrimdışı açılış: oturum hic, kopya Yönetici'nin ----------
  not("\n■ D · Çevrimdışı açılış — oturum g7hic, cihazdaki kopya g7yon'un");
  const stokOnce = (await dokum(sayfa)).stok;
  await sayfa.evaluate((e) => { localStorage.setItem("atolye:oturum", JSON.stringify({ erisim: `yerel-test:${e}`, yenileme: `yerel-test:${e}`, sonaErme: Date.now() + 864e5, email: e })); }, K.hic.eposta);
  await sayfa.route(/\/(rest|auth|functions)\/v1\//, (r) => r.abort("internetdisconnected"));
  await sayfa.reload(); await basla(sayfa);
  await sayfa.waitForTimeout(6000);
  d = await dokum(sayfa);
  if (process.env.O4_AYIKLA) console.log("     [D ekran] " + d.ekran.replace(/\s+/g, " ").slice(0, 900));
  // İçerik gösterilmez: ya veri kilidi ("başka kullanıcının yerel kopyası") ya da giriş ekranında durur (çevrimdışı oturum doğrulanamaz). Hangisi olduğu yazılır.
  const dKilit = /başka kullanıcının yerel kopyası/.test(d.ekran), dGiris = /Kullanıcı Adı[\s\S]*Şifre/.test(d.ekran) && !/Ürün Stok/.test(d.ekran);
  not(`     D ölçülen: veri kilidi ${dKilit} · giriş ekranında durdu ${dGiris}`);
  if (BAYRAK) {
    k_("D içerik gösterilmedi: veri kilidi YA DA giriş ekranı", dKilit || dGiris, true);
    k_("D ekran metni: fiyat tohumu yok", bul(d.ekran), []);
  } else not(`     D (bayrak kapalı, 1.744.924 davranışı): ekranda fiyat tohumu ${bul(d.ekran).length} — bayrak kapalıyken yerel kopya sahiplik denetimi YOK`);
  k_("D Yönetici kopyası üstüne yazılmadı", d.stok === stokOnce, true);

  k_("sayfa hatası yok", hatalar, []);
  await tarayici.close(); await k.kapat?.();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`);
  not(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (x) { /* */ } process.exit(2); });
