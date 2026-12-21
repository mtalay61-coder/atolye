// SENARYO — GİRİŞ EŞLEŞMESİ VE AYNI TARAYICIDA KULLANICI DEĞİŞİMİ (21 Aralık 2026; 249 §16.28).
// Kullanıcı (pilot olayı): "İlk girişte de aynı bilgiler bazen 'kullanıcı adı veya şifre hatalı' veriyor." / "Kullanıcı değişiminin açık
// sekmelere etkisini ve Yönetici/`yonetici` eşleşmesini ayrı hedefli testlerle incele."
// Supabase auth sahte yanıtla (şifre "dogru" → jeton `jt:<e-posta>`), REST okuması düşer (uygulama tohuma düşer). Ölçülen:
//   G1–G4  giriş ekranı: yazılan kullanıcı adı için sunucuya istek GİDİYOR mu, hangi e-postayla, sonuç ne.
//   S1     iki sekme (aynı tarayıcı profili): B sekmesinde başka kullanıcı girince A sekmesi ne yapar, A'nın sonraki isteği hangi
//          jetonla gider.
//   S2     açılış: `oturum:aktif` (kim) ile `atolye:oturum` (jeton) farklı kişilere aitse uygulama kimi gösterir, hangi jetonla yazar.
const { uygulamaAc } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");

const KULLANICILAR = [
  { id: "k-yon", ad: "Yönetici", kullaniciAdi: "Yönetici", rol: "Yönetici", yetkiler: {}, bulutHesabi: true },
  { id: "k-depo", ad: "Depo", kullaniciAdi: "depo", rol: "Personel", yetkiler: { stok: { goruntuleme: true } }, bulutHesabi: true },
];
const tohumKur = (liste) => {
  const t = { ...TOHUM }; const tn = JSON.parse(TOHUM["tanimlar:data"]);
  t["tanimlar:data"] = JSON.stringify({ ...tn, girisAktifMi: true, kullanicilar: liste || KULLANICILAR });
  return t;
};
// Auth taklidi + bu sayfanın REST isteklerinin jeton kaydı.
async function authRotasi(sayfa, kayit, sec = {}) {
  await sayfa.route("**/auth/v1/token**", async (r) => {
    let g = {}; try { g = JSON.parse(r.request().postData() || "{}"); } catch (e) { /* */ }
    const url = r.request().url();
    if (/grant_type=refresh_token/.test(url)) {
      const e = String(g.refresh_token || "").replace(/^yn:/, "");
      kayit.push({ tur: "yenileme", eposta: e });
      if (sec.yenilemeRet) return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "invalid_grant", error_description: "Invalid Refresh Token" }) });
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: `jt:${e}:2`, refresh_token: `yn:${e}`, expires_in: 3600, user: { email: e } }) });
    }
    kayit.push({ tur: "giris", eposta: g.email || null });
    if (g.password !== "dogru") return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "invalid_grant", error_description: "Invalid login credentials" }) });
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: `jt:${g.email}`, refresh_token: `yn:${g.email}`, expires_in: sec.kisaJeton ? 61 : 3600, user: { email: g.email } }) });
  });
  sayfa.on("request", (q) => {
    if (!/\/rest\/v1\//.test(q.url())) return;
    const a = q.headers().authorization || ""; const m = a.match(/^Bearer (jt:[^\s]+)$/);
    kayit.push({ tur: "rest", yontem: q.method(), yol: q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), jeton: m ? m[1] : "anahtar" });
  });
  await sayfa.route("**/rest/v1/**", (r) => (r.request().method() === "GET" ? r.abort() : r.fulfill({ status: 200, contentType: "application/json", body: "[]" })));
}
const durum = (sayfa) => sayfa.evaluate(() => {
  const hata = document.querySelector("[data-giris-hatasi]");
  let ak = null; try { ak = JSON.parse(localStorage.getItem("oturum:aktif") || "null"); } catch (e) { /* */ }
  let jt = null; try { jt = JSON.parse(localStorage.getItem("atolye:oturum") || "null"); } catch (e) { /* */ }
  const kim = document.querySelector("[data-aktif-kullanici]");
  return {
    girisEkrani: !!document.querySelector("[data-giris-ekrani]"),
    hata: hata ? hata.innerText.replace(/\s+/g, " ").trim().slice(0, 120) : null,
    kilit: (document.querySelector("[data-oturum-baska-kullanici]") || {}).innerText ? document.querySelector("[data-oturum-baska-kullanici]").innerText.replace(/\s+/g, " ").trim().slice(0, 140) : null,
    ekrandakiKullanici: kim ? kim.getAttribute("data-aktif-kullanici") : null,
    depoAktifKullanici: ak && ak.kullaniciId, depoJetonEposta: jt && jt.email,
    ekranMetni: document.body.innerText.replace(/\s+/g, " ").trim().slice(0, 160),
  };
});
async function girisYap(sayfa, ad, sifre = "dogru") {
  if (!(await sayfa.waitForSelector("[data-giris-ekrani]", { timeout: 8000 }).catch(() => null))) return "giris-ekrani-yok";
  await sayfa.locator("[data-giris-ekrani] input").first().fill(ad);
  await sayfa.locator('[data-giris-ekrani] input[type="password"]').first().fill(sifre);
  await sayfa.locator("[data-giris-ekrani] button", { hasText: "Giriş Yap" }).first().click();
  await sayfa.waitForTimeout(1500);
}

async function girisDene(ad, liste) {
  const { tarayici, sayfa } = await uygulamaAc(tohumKur(liste), { hataYaz: false });
  const kayit = []; await authRotasi(sayfa, kayit); await sayfa.waitForTimeout(1500);
  await girisYap(sayfa, ad);
  const d = await durum(sayfa);
  await tarayici.close();
  return { yazilan: ad, sunucuyaGiden: kayit.filter((k) => k.tur === "giris").map((k) => k.eposta), girisEkrani: d.girisEkrani, hata: d.hata, depoAktifKullanici: d.depoAktifKullanici };
}

// SEKME ETKİSİ (S1) BU DOSYADAN KALDIRILDI (1.744.978, 249 §16.33): `sekmeler()` hiç çağrılmıyordu (ölü), file:// kökeninde yenileme /
// gezinme yapıyordu (köken denetimini 977'den beri düşürüyordu) ve yenilemeden sonra kökü BAĞLAMADIĞI için boş sayfada ölçecekti (sınama
// paketi kendini bağlamaz; ortak.js `goto`'dan sonra elle çizer). Yenile / sekmeyi kapat-aç / çıkış / başka kullanıcı ölçümü artık
// `senaryo-bulut-on-giris-oturum.js`'te (https kökü, her yüklemeden sonra kök bağlanır, ekran = depo = jeton her aşamada).

async function karisikAcilis() {
  // `oturum:aktif` = depo, `atolye:oturum` = Yönetici jetonu (ör. açık kalan Yönetici sekmesi jetonunu yeniledi, depo sekmesi sonra açıldı).
  const tohum = tohumKur();
  const { tarayici, sayfa } = await uygulamaAc(tohum, { hataYaz: false, onceRota: async (s) => {
    await s.addInitScript(() => {
      if (sessionStorage.getItem("__k6kuruldu")) return; sessionStorage.setItem("__k6kuruldu", "1");
      localStorage.setItem("oturum:aktif", JSON.stringify({ kullaniciId: "k-depo", zaman: Date.now(), bulut: true }));
      localStorage.setItem("atolye:oturum", JSON.stringify({ erisim: "jt:yonetici@atolye.local", yenileme: "yn:yonetici@atolye.local", sonaErme: Date.now() + 3e6, email: "yonetici@atolye.local" }));
    });
  } });
  const kayit = []; await authRotasi(sayfa, kayit); await sayfa.waitForTimeout(1500);
  const d = await durum(sayfa);
  await sayfa.waitForTimeout(2500);
  await tarayici.close();
  return { ...d, restJetonlari: [...new Set(kayit.filter((k) => k.tur === "rest").map((k) => `${k.yontem} ${k.yol.slice(0, 30)} ${k.jeton}`))].slice(0, 12) };
}

// S3: oturum düştü → "Yeniden giriş yap" ekranında BAŞKA kullanıcı adı.
async function yenidenGirisBaskasi() {
  const { tarayici, sayfa } = await uygulamaAc(tohumKur(), { hataYaz: false });
  const kayit = []; await authRotasi(sayfa, kayit, { kisaJeton: true, yenilemeRet: true }); await sayfa.waitForTimeout(1500);
  await girisYap(sayfa, "Yönetici");
  const giris = await durum(sayfa);
  // Jeton ~1 sn sonra dolar; sonraki istek yenilemeyi dener, reddedilir → "Bulut oturumunuz kapandı" şeridi.
  await sayfa.waitForTimeout(2000);
  await sayfa.locator(".ust-menu button, .ust-menu a").filter({ hasText: /Depo|Finans|Siparişler/ }).first().click().catch(() => {});
  const serit = await sayfa.waitForSelector("[data-oturum-dustu] [data-yeniden-giris]", { timeout: 15000 }).catch(() => null);
  if (!serit) { const d = await durum(sayfa); await tarayici.close(); return { giris, serit: false, durum: d, yenilemeler: kayit.filter((k) => k.tur === "yenileme").length }; }
  await sayfa.keyboard.press("Escape").catch(() => {}); await serit.evaluate((el) => el.click()); await sayfa.waitForTimeout(800);
  const once = kayit.filter((k) => k.tur === "giris").length;
  await sayfa.locator("[data-bulut-giris-ekrani] input").first().fill("depo");
  await sayfa.locator('[data-bulut-giris-ekrani] input[type="password"]').first().fill("dogru");
  await sayfa.locator("[data-bulut-giris-ekrani] button", { hasText: "Giriş Yap" }).first().evaluate((el) => el.click());
  await sayfa.waitForTimeout(3000);
  const hata = await sayfa.evaluate(() => { const h = document.querySelector("[data-bulut-giris-hata]"); return h ? h.innerText.replace(/\s+/g, " ").slice(0, 140) : null; });
  const d = await durum(sayfa);
  const restSonra = [...new Set(kayit.filter((k) => k.tur === "rest" && k.yontem !== "GET").map((k) => k.jeton))];
  await tarayici.close();
  return { giris: { ekrandakiKullanici: giris.ekrandakiKullanici, depoJetonEposta: giris.depoJetonEposta }, serit: true,
    depoIcinSunucuyaGiden: kayit.filter((k) => k.tur === "giris").slice(once).map((k) => k.eposta), hata,
    sonra: { ekrandakiKullanici: d.ekrandakiKullanici, depoAktifKullanici: d.depoAktifKullanici, depoJetonEposta: d.depoJetonEposta, ekranMetni: d.ekranMetni.slice(0, 80) },
    yazmaJetonlari: restSonra };
}

async function calistir() {
  const maskeli = KULLANICILAR.map((k) => (k.id === "k-yon" ? { id: k.id, kullaniciAdi: k.kullaniciAdi, ad: k.ad, rol: k.rol, epostaGizli: true, epostaTuretilmis: true } : k));
  return {
    G1_kucukAsciiYonetici: await girisDene("yonetici"),
    G2_tamYazim: await girisDene("Yönetici"),
    G3_buyukHarf: await girisDene("YÖNETİCİ"),
    G4_listedeYok: await girisDene("kimse"),
    G5_maskeliListe_yonetici: await girisDene("yonetici", maskeli),
    G6_bosListe_eposta: await girisDene("yonetici@atolye.local", [KULLANICILAR[1]]),
    S3_yenidenGirisBaskasi: await yenidenGirisBaskasi(),
    S2_karisikAcilis: await karisikAcilis(),
  };
}
if (require.main === module) calistir().then((s) => console.log(JSON.stringify(s, null, 1))).catch((e) => { console.error(e); process.exit(1); });
module.exports = { calistir };
