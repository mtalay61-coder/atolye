// AÇILIŞ GİRİŞ KAPISI — ÖNCE / SONRA ÖLÇÜMÜ (10 Aralık, kullanıcı: "uygulama ilk açılışta menüler gözüküyor sonra giriş ekranı
// çıkıyor … ilk giriş ekranı olsun, şifre istemeyecekse direk açılsın"; "giriş gerekliliği ve oturum doğrulanana kadar yalnız
// Yükleniyor göster; menüler, korumalı veriler ve otomatik yazmalar başlamasın; giriş gerekmeyen ve demo firma korunsun; yavaş
// bağlantı, bağlantı hatası ve kayıtlı oturum önce/sonra ölçülsün").
//
// Sahte sunucu (Playwright rotası): GET rest/v1/tanimlar → tohum tanımları (girisAktifMi senaryoya göre), öbür GET'ler → [] ,
// yazmalar → 201. `gecikme` bütün GET'leri geciktirir (yavaş bağlantı); `hata` bütün GET'leri düşürür (bağlantı hatası — çevrimdışı
// kilit AÇIK ölçülür); `ret401` tanım okumasını 401 ile reddeder (2. aşama RLS, oturumsuz → bulut giriş ekranı).
//
// Sayfa içinde (init script) iki kayıt tutulur:
//   · EKRAN ÇİZELGESİ: her DOM değişiminde ekranın imzası — menü ([data-nav]), giriş ekranı, bulut giriş ekranı, "Yükleniyor",
//     çevrimdışı kilit, demo şeridi, "Test Kullanıcısı" (girişsiz çalışmanın sahte oturumu), firma kodu ekranı. İmza değişince
//     zamanıyla yazılır.
//   · İSTEKLER: fetch sarmalanır; her REST/Auth isteğinin yöntemi, tablosu ve O ANKİ ekran imzası.
// Rapor: imza dizisi (ms), giriş kararı verilmeden (giriş ekranı / uygulama / kilit çizilmeden) menü görünmüş mü, giriş ekranından
// ÖNCE ya da giriş ekranındayken sunucuya yazma gitmiş mi.
//
// Koşum: TEST_HTML=<paket> node olcum-acilis.js  (NODE_PATH ve PW_CHROMIUM test ortamındaki gibi).
const path = require("path");
const { uygulamaAc } = require(path.join(__dirname, "../../ortak.js"));
const { TOHUM } = require(path.join(__dirname, "../../tohum.js"));
const { girisYap } = require(path.join(__dirname, "../../giris-yardimci.js"));

const KULLANICI = { id: "k1", ad: "Mahmut", kullaniciAdi: "mahmut", rol: "Yönetici", yetkiler: {}, eposta: "mahmut@atolye.local", bulutHesabi: true };

function tohumKur(girisAktif) {
  const t = { ...TOHUM };
  const tan = JSON.parse(TOHUM["tanimlar:data"]);
  tan.girisAktifMi = girisAktif;
  tan.kullanicilar = [KULLANICI];
  t["tanimlar:data"] = JSON.stringify(tan);
  return { t, tan };
}

const KAYITCI = () => {
  const bas = performance.now();
  const imza = () => {
    const b = document.body;
    if (!b) return "bos";
    const m = [];
    const metin = b.innerText || "";
    if (document.querySelector("[data-cevrimdisi-kilit]")) m.push("KILIT");
    if (document.querySelector("[data-acilis-kapisi]")) m.push("KAPI");
    if (document.querySelector("[data-giris-ekrani]")) m.push("GIRIS");
    if (document.querySelector("[data-bulut-giris-ekrani]")) m.push("BULUT-GIRIS");
    if (document.querySelector("[data-nav]")) m.push("MENU");
    if (/Yükleniyor/.test(metin)) m.push("YUKLENIYOR");
    if (/Test Kullanıcısı/.test(metin)) m.push("TEST-KULLANICI");
    if (document.querySelector("[data-demo-seridi]")) m.push("DEMO");
    if (document.querySelector("[data-demo-dene]")) m.push("FIRMA-KODU");
    if (/Oturum kapalı|giriş yapınca gönderilir/i.test(metin)) m.push("UYARI-OTURUM");
    if (!m.length) m.push(metin.trim() ? "DIGER" : "bos");
    return m.join("+");
  };
  window.__imza = imza;
  const cizelge = [];
  window.__cizelge = cizelge;
  let son = null;
  const yaz = () => { const s = imza(); if (s !== son) { son = s; cizelge.push({ t: Math.round(performance.now() - bas), s }); } };
  window.__imzaYaz = yaz;
  const izle = () => {
    if (!document.documentElement) return setTimeout(izle, 0);
    new MutationObserver(yaz).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
    yaz();
  };
  izle();
  const istekler = [];
  window.__istekler = istekler;
  const asil = window.fetch;
  window.fetch = function (girdi, secenek) {
    try {
      const u = String(typeof girdi === "string" ? girdi : (girdi && girdi.url) || "");
      const m = String((secenek && secenek.method) || (girdi && girdi.method) || "GET").toUpperCase();
      const r = u.match(/\/(rest|auth)\/v1\/([^?]*)/);
      if (r) { yaz(); istekler.push({ t: Math.round(performance.now() - bas), m, yol: r[1] + ":" + r[2], ekran: son }); }
    } catch (e) { /* */ }
    return asil.apply(this, arguments);
  };
};

async function durum(ad, { girisAktif = true, oturum = null, gecikme = 0, hata = false, ret401 = false, demo = false, bekle = 4500, giris = false } = {}) {
  const { t, tan } = tohumKur(girisAktif);
  const onceRota = async (s) => {
    await s.addInitScript(KAYITCI);
    if (demo) await s.addInitScript(() => { localStorage.setItem("firma:secim", JSON.stringify({ kod: "demo", demo: true })); });
    if (oturum) {
      await s.addInitScript((o) => {
        const simdi = Date.now();
        localStorage.setItem("oturum:aktif", JSON.stringify({ kullaniciId: "k1", zaman: simdi - o.yas, bulut: true }));
        if (o.jeton) localStorage.setItem("atolye:oturum", JSON.stringify({ erisim: "jeton", yenileme: "yenileme", sonaErme: simdi + 3600 * 1000, email: "mahmut@atolye.local" }));
      }, oturum);
    }
    await s.route("**/auth/v1/**", (r) => r.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ access_token: "jeton", refresh_token: "yenileme", expires_in: 3600, user: { email: "mahmut@atolye.local" } }) }));
    await s.route("**/rest/v1/**", async (r) => {
      const q = r.request();
      if (q.method() !== "GET" && q.method() !== "HEAD") return r.fulfill({ status: 201, contentType: "application/json", body: "[]" });
      if (gecikme) await new Promise((res) => setTimeout(res, gecikme));
      if (hata) return r.abort("internetdisconnected").catch(() => {});
      const u = q.url();
      if (/\/rest\/v1\/tanimlar/.test(u)) {
        if (ret401) return r.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ code: "42501", message: "permission denied for table tanimlar" }) }).catch(() => {});
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ id: "tekil", veri: tan }]) }).catch(() => {});
      }
      return r.fulfill({ status: 200, contentType: "application/json", body: "[]" }).catch(() => {});
    });
  };
  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false, onceRota, yuklemeyiBekle: false, cevrimdisiKilidi: true, firmaSecili: !demo });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(bekle);
  let girisAni = null;
  if (giris) {
    girisAni = await sayfa.evaluate(() => { window.__imzaYaz(); return window.__cizelge[window.__cizelge.length - 1].t; });
    await girisYap(sayfa, "mahmut", "gizli");
    await sayfa.waitForTimeout(2500);
  }
  const v = await sayfa.evaluate(() => { window.__imzaYaz(); return { cizelge: window.__cizelge, istekler: window.__istekler, son: window.__imza() }; });
  await tarayici.close();
  // Karar ekranı: giriş / bulut giriş / kilit / firma kodu ya da uygulama (menü, yükleniyorsuz). Kararın İLK çizildiği an.
  // Giriş düğmesine basıldıktan sonraki yazmalar (bekleyen kayıtların giriş doğrulanınca gönderilmesi) ayrı sayılır.
  const girisSonrasiYazma = girisAni == null ? null : v.istekler.filter((i) => i.t > girisAni && i.yol.startsWith("rest:") && !/^(GET|HEAD)$/.test(i.m) && i.yol !== "rest:gunluk")
    .map((i) => `${i.m} ${i.yol} [${i.ekran}]`);
  if (girisAni != null) v.istekler = v.istekler.filter((i) => i.t <= girisAni);
  const kararMi = (s) => /GIRIS|KILIT|FIRMA-KODU/.test(s) || (/MENU/.test(s) && !/YUKLENIYOR/.test(s));
  const ilkKarar = v.cizelge.find((c) => kararMi(c.s));
  const kararOncesiMenu = v.cizelge.filter((c) => (!ilkKarar || c.t < ilkKarar.t) && /MENU/.test(c.s)).map((c) => `${c.t}ms ${c.s}`);
  // Giriş ekranı sonradan geldiyse (giriş gerekli): giriş ekranından önce menülü ya da "Test Kullanıcısı"lı bir an var mı?
  const ilkGiris = v.cizelge.find((c) => /(^|\+)(GIRIS|BULUT-GIRIS)/.test(c.s));
  const girisOncesiUygulama = ilkGiris ? v.cizelge.filter((c) => c.t < ilkGiris.t && /MENU|TEST-KULLANICI/.test(c.s)).map((c) => `${c.t}ms ${c.s}`) : [];
  // Kayıtlı oturumla açılışta giriş ekranı bir an görünüp kayboluyor mu?
  const girisGelipGitti = !!ilkGiris && !/GIRIS/.test(v.son);
  const yazmalar = v.istekler.filter((i) => i.yol.startsWith("rest:") && !/^(GET|HEAD)$/.test(i.m));
  const gunlukDisi = yazmalar.filter((i) => !/^rest:gunluk$/.test(i.yol));
  const kararOncesiYazma = gunlukDisi.filter((i) => !ilkKarar || i.t < ilkKarar.t).map((i) => `${i.t}ms ${i.m} ${i.yol} [${i.ekran}]`);
  const giristeYazma = gunlukDisi.filter((i) => /GIRIS/.test(i.ekran || "")).map((i) => `${i.t}ms ${i.m} ${i.yol} [${i.ekran}]`);
  const oku = v.istekler.filter((i) => i.m === "GET").map((i) => i.yol.replace(/^rest:/, ""));
  return {
    ad, son: v.son, cizelge: v.cizelge.map((c) => `${c.t}ms ${c.s}`),
    ilkKarar: ilkKarar ? `${ilkKarar.t}ms ${ilkKarar.s}` : null,
    kararOncesiMenu, girisOncesiUygulama, girisGelipGitti,
    okumaSayisi: oku.length, okunanTablolar: [...new Set(oku)].sort(),
    yazmaSayisi: gunlukDisi.length, kararOncesiYazma, giristeYazma,
    gunlukYazmasi: yazmalar.length - gunlukDisi.length,
    ...(girisSonrasiYazma ? { girisSonrasiYazma } : {}),
    // Kapı açıldıktan sonra (uygulama çizilince) giden yazmalar: kayıtlı oturum doğrulandıktan sonra gönderilenler.
    kararSonrasiYazma: gunlukDisi.filter((i) => ilkKarar && i.t >= ilkKarar.t).map((i) => `${i.m} ${i.yol} [${i.ekran}]`),
    // 10 Aralık (birleşik son aday 467): açı fotoğrafı tablosuna (urun_renk_gorselleri) giden HER istek, giriş kararından önce /
    // sonra ayrı. Beklenen: karardan önce 0 (açı listesi yalnız stok kartı ya da katalog açılınca okunur).
    aciKararOncesi: v.istekler.filter((i) => /urun_renk_gorselleri/.test(i.yol) && (!ilkKarar || i.t < ilkKarar.t)).map((i) => `${i.t}ms ${i.m} ${i.yol} [${i.ekran}]`),
    aciToplam: v.istekler.filter((i) => /urun_renk_gorselleri/.test(i.yol)).length,
    hatalar,
  };
}

const DURUMLAR = [
  ["A  giriş gerekli · kayıtlı oturum yok (sonra giriş yapılır)", { girisAktif: true, giris: true }],
  ["B1 giriş gerekli · kayıtlı oturum geçerli (jetonlu)", { girisAktif: true, oturum: { yas: 60 * 1000, jeton: true } }],
  ["B2 giriş gerekli · kayıtlı oturum süresi dolmuş (13 sa)", { girisAktif: true, oturum: { yas: 13 * 3600 * 1000, jeton: true } }],
  ["C  giriş gerekmez", { girisAktif: false }],
  ["D  demo firma", { girisAktif: false, demo: true }],
  ["E1 yavaş bağlantı (her GET +1,5 sn) · giriş gerekli · oturum yok", { girisAktif: true, gecikme: 1500, bekle: 22000 }],
  ["E2 yavaş bağlantı (her GET +1,5 sn) · giriş gerekli · kayıtlı oturum", { girisAktif: true, gecikme: 1500, bekle: 22000, oturum: { yas: 60 * 1000, jeton: true } }],
  ["E3 yavaş bağlantı (her GET +1,5 sn) · giriş gerekmez", { girisAktif: false, gecikme: 1500, bekle: 22000 }],
  ["F1 bağlantı hatası · giriş gerekli · oturum yok", { girisAktif: true, hata: true }],
  ["F2 bağlantı hatası · giriş gerekli · kayıtlı oturum", { girisAktif: true, hata: true, oturum: { yas: 60 * 1000, jeton: true } }],
  ["F3 bağlantı hatası · giriş gerekmez", { girisAktif: false, hata: true }],
  ["G  yetki reddi (401) · oturum yok → bulut girişi", { girisAktif: true, ret401: true }],
];

(async () => {
  const sec = process.argv[2] ? new RegExp(process.argv[2]) : null;
  const sonuc = [];
  for (const [ad, s] of DURUMLAR) {
    if (sec && !sec.test(ad)) continue;
    sonuc.push(await durum(ad, s));
  }
  console.log(JSON.stringify({ paket: path.basename(process.env.TEST_HTML || "test.html"), sonuc }, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
