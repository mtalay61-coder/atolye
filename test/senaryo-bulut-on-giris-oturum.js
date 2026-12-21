// SENARYO — İLK BULUT GİRİŞİNDEN SONRA OTURUM KAYDI (B-1, 1.744.978; 249 §16.33).
// Pilot (21 Aralık, iki kez): veri anahtarla okunamadığında açılan bulut giriş ekranından girilince `oturum:aktif` yazılmıyordu; sayfa
// yenilenince giriş yeniden soruluyordu. Normal giriş ekranı yazıyordu. Ölçülen (her aşamada ekrandaki kişi = depodaki oturum sahibi =
// REST isteklerinin jeton sahibi):
//   BİRİNCİ YOL (bulut giriş ekranı, veri okunamadı): A1 ilk bulut girişi (Mahmut) → A2 yenile → A3 sekmeyi kapat / yeni sekme →
//   A4 çıkış → İKİNCİ YOL (normal giriş ekranı): A5 başka kullanıcıyla (adı tanımsız: «?» yerine kullanıcı adı) → A6 yenile →
//   A7 sekmeyi kapat / yeni sekme.
//   R1 ad eşleşmesi e-postası farklı kayda düşerse (jeton veli@atolye.local, kayıt veli@firma.test) içeri ALINMAZ, jeton düşer.
//   R2 süresi dolmuş `oturum:aktif` (13 sa) geri YÜKLENMEZ; R3 başka kişiye ait `oturum:aktif` (jeton Ayşe, kayıt Mahmut) geri YÜKLENMEZ.
const path = require("path");
const { uygulamaAc } = require("./ortak.js");
// HTTPS kökü (ortak.js: file:// kökeninde yeniden yükleme oynak — ilk belge yazmaları düşebiliyor; gerçek uygulama https'ten açılır).
const ADRES = "https://atolye-test.invalid/test.html";
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

const KULLANICILAR = [
  { id: "k1", ad: "Mahmut Yönetici", kullaniciAdi: "Mahmut", rol: "Yönetici", yetkiler: {}, eposta: "mahmut@atolye.local", bulutHesabi: true },
  // Pilot yöneticisi gibi: `ad` alanı YOK.
  { id: "k2", kullaniciAdi: "ayse", rol: "Yönetici", yetkiler: {}, eposta: "ayse@atolye.local", bulutHesabi: true },
  // Kullanıcı adı "veli" ama kayıtlı e-posta başka: ad yazılınca türetilen adresle (veli@atolye.local) girilir → kayıtla aynı kişi DEĞİL.
  { id: "k3", ad: "Veli Usta", kullaniciAdi: "veli", rol: "Usta", yetkiler: {}, eposta: "veli@firma.test", bulutHesabi: true },
];

async function rotalar(sayfa, kayit, tanimlar) {
  await sayfa.route("**/rest/v1/**", (route) => {
    const q = route.request();
    const m = (q.headers()["authorization"] || "").match(/^Bearer jt:(\S+)$/);
    const yol = q.url().split("/rest/v1/")[1].split("?")[0];
    kayit.push({ tur: "rest", yol, yontem: q.method(), jeton: m ? m[1] : "anahtar" });
    if (!m) return route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ code: "42501", message: "permission denied for table urunler" }) });
    if (q.method() !== "GET") return route.fulfill({ status: 204, body: "" });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(yol === "tanimlar" ? [{ id: "tekil", veri: tanimlar }] : []) });
  });
  await sayfa.route("**/auth/v1/token**", (route) => {
    let g = {}; try { g = JSON.parse(route.request().postData() || "{}"); } catch (e) { /* */ }
    if (/grant_type=refresh_token/.test(route.request().url())) {
      const e = String(g.refresh_token || "").replace(/^yn:/, "");
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: `jt:${e}`, refresh_token: `yn:${e}`, expires_in: 3600, user: { email: e } }) });
    }
    kayit.push({ tur: "giris", eposta: g.email || null });
    if (g.password !== "dogru") return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "invalid_grant", error_description: "Invalid login credentials" }) });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: `jt:${g.email}`, refresh_token: `yn:${g.email}`, expires_in: 3600, user: { email: g.email } }) });
  });
  await sayfa.route("**/auth/v1/logout**", (route) => route.fulfill({ status: 204, body: "" }));
}

// Sınama paketi kendini BAĞLAMAZ: ortak.js `goto`'dan sonra kökü elle çizer (ortak.js uygulamaAc). Yenileme ve yeni sekmeden sonra da
// aynısı yapılmazsa sayfa BOŞ kalır — giriş ekranı da yoktur; "giriş istenmedi" sanılmasın diye her yüklemeden sonra çağrılır.
async function bagla(sayfa) {
  await sayfa.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
  await sayfa.waitForFunction(() => document.body && document.body.innerText.trim().length > 0 && !document.body.innerText.includes("Yükleniyor"), null, { timeout: 20000 }).catch(() => {});
  await sayfa.waitForTimeout(1500);
}
async function yenile(sayfa) { await sayfa.reload(); await bagla(sayfa); }

// Yeni sekme: ortak.js'nin sayfa başı kurulumunun aynısı (senaryo-giris-oturum `ikinciSekme` kalıbı). Yerel depo bağlamda ORTAK.
async function yeniSekme(baglam, tohum, kayit, tanimlar, adres) {
  const b = await baglam.newPage();
  await b.addInitScript(() => { window.__cevrimdisiSerbest = true; window.__tanimTazelemeSerbest = true; window.__supabaseYenidenDenemeMs = [20, 20, 20]; window.__kurulumSihirbaziKapali = true; window.__receteOnaySerbest = true; window.__eskiYolTeslimSerbest = true; });
  await b.addInitScript((veri) => {
    const kutu = { ...veri }; window.__depo = kutu;
    window.storage = { async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
      async set(a, d) { kutu[a] = String(d); return { key: a, value: String(d), shared: true }; }, async delete(a) { delete kutu[a]; return { key: a, deleted: true, shared: true }; },
      async list(on = "") { return { keys: Object.keys(kutu).filter((k) => k.startsWith(on)), prefix: on, shared: true }; } };
  }, tohum);
  await rotalar(b, kayit, tanimlar);
  const html = process.env.TEST_HTML || path.join(__dirname, "test.html");
  await b.route((u) => u.href.startsWith(ADRES), (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", path: html }));
  await b.goto(adres); await bagla(b);
  return b;
}

// Aşama özeti. `sunucuJetonu`: bu aşamada giden jetonlu REST isteklerinin sahip(ler)i (anahtarlı istekler ayrı sayılır).
async function durum(sayfa, kayit, bas) {
  const d = await sayfa.evaluate(() => {
    let ak = null; try { ak = JSON.parse(localStorage.getItem("oturum:aktif") || "null"); } catch (e) { /* */ }
    let jt = null; try { jt = JSON.parse(localStorage.getItem("atolye:oturum") || "null"); } catch (e) { /* */ }
    const kim = document.querySelector("[data-aktif-kullanici]");
    const menu = document.querySelector('button[aria-label="Kullanıcı menüsü"]');
    return {
      bulutGirisEkrani: !!document.querySelector("[data-bulut-giris-ekrani]"), girisEkrani: !!document.querySelector("[data-giris-ekrani]"),
      ekrandakiKullanici: kim ? kim.getAttribute("data-aktif-kullanici") : null,
      menuBaslik: menu ? menu.getAttribute("title") : null, menuHarf: menu ? menu.textContent.trim() : null,
      bosSayfa: document.body.innerText.trim().length === 0,
      depoOturumKullanici: ak && ak.kullaniciId, depoOturumBulut: ak ? !!ak.bulut : null, jetonEposta: jt && jt.email,
    };
  });
  const yeni = kayit.slice(bas).filter((k) => k.tur === "rest" && k.jeton !== "anahtar").map((k) => k.jeton);
  d.sunucuJetonu = [...new Set(yeni)].sort();
  // Yazmalar ayrı: kimin jetonuyla YAZMA gitti (okuma, girişten sonra verinin jetonla yeniden çekilmesidir). Uç listesi zamanlamaya bağlı
  // (tanım eşitlemesi aşamanın içine düşer ya da düşmez), kimlik değil — altın yalnız jeton sahiplerini tutar.
  d.yazmaJetonlari = [...new Set(kayit.slice(bas).filter((k) => k.tur === "rest" && k.yontem !== "GET").map((k) => k.jeton))].sort();
  return d;
}
async function bulutGiris(sayfa, ad, sifre = "dogru") {
  if (!(await sayfa.waitForSelector("[data-bulut-giris-ekrani]", { timeout: 8000 }).catch(() => null))) return "bulut-giris-ekrani-yok";
  await sayfa.locator("[data-bulut-giris-ekrani] input").first().fill(ad);
  await sayfa.locator('[data-bulut-giris-ekrani] input[type="password"]').fill(sifre);
  await sayfa.locator("[data-bulut-giris-ekrani] button").first().click();
  // Ret iletisi (toast) birkaç saniye görünür: belirirse yakalanır.
  const ileti = await sayfa.waitForFunction(() => (document.body.innerText.match(/Doğrulanan bulut hesabı[^\n]*/) || [null])[0], null, { timeout: 3500 }).then((h) => h.jsonValue()).catch(() => null);
  if (ileti) return `ileti: ${ileti}`;
  return "tamam";
}
async function normalGiris(sayfa, ad, sifre = "dogru") {
  if (!(await sayfa.waitForSelector("[data-giris-ekrani]", { timeout: 8000 }).catch(() => null))) return "giris-ekrani-yok";
  await sayfa.locator("[data-giris-ekrani] input").first().fill(ad);
  await sayfa.locator('[data-giris-ekrani] input[type="password"]').first().fill(sifre);
  await sayfa.locator("[data-giris-ekrani] button", { hasText: "Giriş Yap" }).first().click();
  await sayfa.waitForTimeout(3000);
  return "tamam";
}
// Hangi giriş ekranı açıksa onunla (yol adı döner).
async function hangiEkrandaysaGiris(sayfa, ad) {
  const bulut = await sayfa.evaluate(() => !!document.querySelector("[data-bulut-giris-ekrani]"));
  return bulut ? `bulut ekranı: ${await bulutGiris(sayfa, ad)}` : `normal ekran: ${await normalGiris(sayfa, ad)}`;
}
async function cikis(sayfa) {
  if (!(await sayfa.waitForSelector('button[aria-label="Kullanıcı menüsü"]', { timeout: 8000 }).catch(() => null))) return "menu-yok";
  await sayfa.locator('button[aria-label="Kullanıcı menüsü"]').click();
  await sayfa.locator("button", { hasText: "Çıkış yap" }).first().click();
  await sayfa.waitForTimeout(3500);
  // Çıkış bazı durumlarda sayfayı yeniden yükler (100-app kullaniciCikisYap: bekleyen demet / mali gizlilik) — o zaman kök yeniden bağlanır.
  if (!(await sayfa.evaluate(() => document.body.innerText.trim().length > 0))) { await bagla(sayfa); return "tamam (yeniden yüklendi)"; }
  return "tamam";
}

async function calistir() {
  const tanimlar = { ...JSON.parse(TOHUM["tanimlar:data"]), girisAktifMi: true, kullanicilar: KULLANICILAR };
  const tohum = { ...TOHUM };
  const kayit = [];
  const { tarayici, sayfa: s1 } = await uygulamaAc(tohum, { hataYaz: false, adres: ADRES, onceRota: (s) => rotalar(s, kayit, tanimlar) });
  const hatalar = []; const hataDinle = (s) => s.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  hataDinle(s1);
  await s1.waitForTimeout(3000);
  const adres = s1.url(); const baglam = s1.context();
  const sonuc = {};
  let bas = kayit.length;
  sonuc.A0_acilis = await durum(s1, kayit, bas);

  bas = kayit.length; await bulutGiris(s1, "Mahmut");
  sonuc.A1_ilkBulutGirisi = await durum(s1, kayit, bas);

  bas = kayit.length; await yenile(s1);
  sonuc.A2_yenile = await durum(s1, kayit, bas);

  await s1.close();
  bas = kayit.length; const s2 = await yeniSekme(baglam, tohum, kayit, tanimlar, adres); hataDinle(s2);
  sonuc.A3_sekmeKapatAc = await durum(s2, kayit, bas);

  // İKİNCİ GİRİŞ YOLU: çıkıştan sonra veri bellekte — normal giriş ekranı (065 GirisEkrani) açılır.
  bas = kayit.length; const c = await cikis(s2);
  sonuc.A4_cikis = { adim: c, ...(await durum(s2, kayit, bas)) };

  bas = kayit.length; sonuc.A5_adim = await normalGiris(s2, "ayse");
  sonuc.A5_baskaKullaniciNormalGiris = await durum(s2, kayit, bas);

  bas = kayit.length; await yenile(s2);
  sonuc.A6_yenile = await durum(s2, kayit, bas);

  await s2.close();
  bas = kayit.length; const s3 = await yeniSekme(baglam, tohum, kayit, tanimlar, adres); hataDinle(s3);
  sonuc.A7_sekmeKapatAc = await durum(s3, kayit, bas);

  // R3: depodaki oturum kaydı başka kişiye (Mahmut), jeton Ayşe'nin → geri yüklenmez, iki anahtar da silinir.
  await s3.evaluate(() => localStorage.setItem("oturum:aktif", JSON.stringify({ kullaniciId: "k1", zaman: Date.now(), bulut: true })));
  bas = kayit.length; await yenile(s3);
  sonuc.R3_baskaKisininOturumu = await durum(s3, kayit, bas);

  // R2: süresi dolmuş kayıt (13 sa önce) — jeton geçerli olsa da geri yüklenmez.
  sonuc.R2_adim = await hangiEkrandaysaGiris(s3, "ayse");
  sonuc.R2_once = await durum(s3, kayit, kayit.length);
  await s3.evaluate(() => { const k = JSON.parse(localStorage.getItem("oturum:aktif")) || { kullaniciId: "k2", bulut: true }; k.zaman = Date.now() - 13 * 3600 * 1000; localStorage.setItem("oturum:aktif", JSON.stringify(k)); });
  bas = kayit.length; await yenile(s3);
  sonuc.R2_suresiDolmus = await durum(s3, kayit, bas);
  sonuc.R2_once = sonuc.R2_once || null;

  // R1: jetonsuz açılış → bulut giriş ekranı → e-postası farklı kayda ad eşleşmesi → giriş yok, jeton düşer.
  await s3.evaluate(() => { localStorage.removeItem("atolye:oturum"); localStorage.removeItem("oturum:aktif"); });
  await yenile(s3);
  bas = kayit.length; sonuc.R1_adim = await hangiEkrandaysaGiris(s3, "veli");
  sonuc.R1_farkliKisiyeEslesme = await durum(s3, kayit, bas);

  sonuc.sunucuyaGidenGirisler = kayit.filter((k) => k.tur === "giris").map((k) => k.eposta);
  sonuc.hatalar = hatalar;
  await tarayici.close();
  return sonuc;
}

if (require.main === module) {
  calistir().then((s) => console.log(normalles(s)));
}

module.exports = { calistir };
