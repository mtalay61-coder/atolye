#!/usr/bin/env node
// K1 — BAŞKASININ MALİ OLMAYAN BEKLEYEN YAZMASI (sipariş), 1.744.926 istemci, YALNIZ YEREL PG.
// Kullanıcı (16 Aralık): "Başkasının mali olmayan yazması da yeni oturumla otomatik gönderilmesin. Sahibine bağlı korunsun; sahibi geri
// geldiğinde kendi güncel yetkisiyle uzlaştırılsın. Sahipsiz eski kayıtlar otomatik sahiplenilmesin."
//
// TEK TARAYICI = TEK CİHAZ (Ö-4 ile aynı kalıcı yerel depo). Bekleyen sipariş yazması uygulamanın KENDİ yükleme yolundan kurulur: yerel kopya
// (`siparis:data`, uygulamanın okuma dönüşümüyle — 045 `kayitaCevir` + `ekiKokeAc` — sunucu satırından üretilir, yalnız `not` değişir) + tablo
// defteri (`bekleyen:yazma`) + kayıt defteri (`bekleyen:kayitlar`), ardından sayfa yenilenir: 090 `yerelKazansin` yerel kopyayı esas alır,
// gönderim denenir ve (bu aşamada) sipariş yazma ucu düşürülür → "gönderilemeyen yazma" hâli. Ekrandan düzenleme YAPILMADI (seçim: sipariş
// düzenleme ekranı bu sınamanın konusu değil; defter biçimi senaryo-bekleyen-birak ile aynı).
//   A  g7sip (Kullanıcı, sipariş yazma) girer; not düzeltmesi bekliyor (gönderilemedi). Etiket g7sip.
//   B  Çıkış → g7hic (Kullanıcı; sipariş YAZMA yetkisi VAR — yanlış jetonla gitse sunucu KABUL EDERDİ) girer: hic oturumuyla sipariş yazması
//      GİTMEDİ; sunucu değişmedi; demet g7sip adına park; ekranda / açık depoda not yok.
//   C  hic çıkar → g7sip döner: park geri konur, yazma g7sip jetonuyla gider, sunucuda not = düzeltme.
//   R  GÜNCEL YETKİ: g7sip yeni bir düzeltme bırakır (gönderilemedi), çıkar; YÖNETİM g7sip'in TÜM yazma yetkilerini kaldırır (sınama SQL'i,
//      tanimlar.kullanicilar); hic girer (park), çıkar; g7sip döner → yazma g7sip jetonuyla denenir, sunucu (b3a_yazma_koru) REDDEDER: sunucu
//      değişmedi, kayıt kaybolmadı (defterde / incelemede durur), hic jetonuyla gitmedi.
//   S  SAHİPSİZ ESKİ KAYIT: etiketsiz demet (eski istemciden kalmış gibi) bırakılır, sayfa yenilenir: "sahipsiz" adına park. hic girer →
//      gönderilmez; g7sip girer → sahiplenilmez, geri konmaz, gönderilmez; park cihazda durur.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k1-siparis-bekleyen.js   (K1_HTML: başka test.html — önce/sonra)
"use strict";
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const O = require("../ortak.js");
const { girisYap } = require("../ekran/ortak-ekran.js");

const SABLON = process.env.K1_SABLON || "den210_m70a";
const DB = `k1s_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz) => Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }]));
const K = {
  sip: { id: "k1-s", ad: "K1 Siparişçi", kullaniciAdi: "g7sip", eposta: "g7sip@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["siparis"]) },
  hic: { id: "k1-h", ad: "K1 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(["stok", "siparis"]) },
};
const SIP = "sp-inc-1";
const NOT1 = "K1 siparişçi bekleyen düzeltme 1", NOT2 = "K1 siparişçi bekleyen düzeltme 2 (yetki kalktı)", NOT3 = "K1 sahipsiz eski düzeltme 3";

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

function kur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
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


const dokum = (s, isaret) => s.evaluate((m) => {
  const depo = JSON.parse(localStorage.getItem("__o4_depo") || "{}");
  const parkDepo = Object.keys(depo).filter((k) => k.includes("@park:"));
  // Günlük cihaz yedeği (093 `yedek:<gün>`) AYRI sayılır: kullanıcıdan bağımsız tüm-veri anlık görüntüsüdür, bekleyen yazma yolu değildir
  // (açık madde — sonuç dosyasında ayrıca yazılır).
  const acikDepo = Object.entries(depo).filter(([k]) => !k.includes("@park:") && !k.startsWith("yedek:")).map(([, v]) => v).join("");
  const yedekte = Object.keys(depo).filter((k) => k.startsWith("yedek:") && (depo[k] || "").includes(m));
  const parkLs = Object.keys(localStorage).filter((k) => k.startsWith("bekleyen:park@"));
  const ls = Object.keys(localStorage).filter((k) => k !== "__o4_depo" && !k.startsWith("bekleyen:park@")).map((k) => localStorage.getItem(k)).join("");
  const sahip = Object.keys(localStorage).filter((k) => k.startsWith("bekleyen:sahip@")).map((k) => (JSON.parse(localStorage.getItem(k)) || {}).kullanici);
  return { parkDepo, parkLs, sahip, bekleyen: JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"),
    kayit: JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}"), acikta: acikDepo.includes(m) || ls.includes(m), ekranda: document.body.innerText.includes(m),
    parkta: parkDepo.some((k) => (depo[k] || "").includes(m)), yedekte,
    nerede: [...Object.keys(depo).filter((k) => !k.includes("@park:") && !k.startsWith("yedek:") && (depo[k] || "").includes(m)).map((k) => "depo:" + k),
      ...Object.keys(localStorage).filter((k) => k !== "__o4_depo" && !k.startsWith("bekleyen:park@") && (localStorage.getItem(k) || "").includes(m)).map((k) => "ls:" + k)] };
}, isaret);
const parkSahipleri = (d) => d.parkLs.map((k) => k.replace(/^bekleyen:park@[^/]*\//, "").replace(/#\d+$/, ""));
// hic'in KENDİ demeti (ölçüldü, 16 Aralık): hic oturumunda uygulamanın otomatik cari yazması sunucuda reddedilir (hic'te cari düzenleme yok) →
// hic adına bekleyen; g7sip girince hic adına park edilir (doğru yön). S'de sahipsiz / g7sip ölçümünden ayrı tutulur, ayrıca yazılır.
const hicHaric = (l) => l.filter((x) => x !== "g7hic@atolye.local");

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
  not(`k1-siparis-bekleyen · veritabanı ${DB} (şablon ${SABLON}; M7-0b1 KURULMADI — mali olmayan yol)`);
  const k = kopruKur({ veritabani: DB });
  const istekler = [];
  let sipDusur = false;
  process.env.TEST_HTML = process.env.K1_HTML || path.join(__dirname, "..", "test.html");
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
        istekler.push({ m: q.method(), yol: u.replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, ""), yetki: (q.headers().authorization || "").replace(/^Bearer yerel-test:/, ""), g, dustu: sipDusur }); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept());
  const gir = async (ad) => { await basla(sayfa); let r = await yuklenmeyiBekle(sayfa); if (r === "giris") { await girisYap(sayfa, ad); r = await yuklenmeyiBekle(sayfa); } await sayfa.waitForTimeout(5000); return r; };
  const cik = async () => { await cikis(sayfa); await sayfa.waitForTimeout(2500); await basla(sayfa); return yuklenmeyiBekle(sayfa); };
  const giden = (bas, isaret) => istekler.slice(bas).filter((i) => !i.dustu && i.g.includes(isaret));
  // Bekleyen düzeltme bırak: yerel kopya + iki defter (uygulamanın biçimi), sayfa yenilenir → 090 yerel kopyayı esas alır.
  const birak = async (notMetni, { etiketsiz = false, kullanici = null } = {}) => {
    const liste = yerelSiparisler(notMetni);
    await sayfa.evaluate(({ liste, sip, etiketsiz }) => {
      const depo = JSON.parse(localStorage.getItem("__o4_depo") || "{}"); depo["siparis:data"] = JSON.stringify(liste); localStorage.setItem("__o4_depo", JSON.stringify(depo));
      const y = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}");
      y["siparis:data"] = { tablo: "siparisler", zaman: new Date().toISOString(), deneme: 1, hata: "Failed to fetch — PATCH siparisler" };
      localStorage.setItem("bekleyen:yazma", JSON.stringify(y));
      const kd = JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}");
      kd.siparisler = { ana: { [sip]: "yaz" }, cocuk: {} };
      localStorage.setItem("bekleyen:kayitlar", JSON.stringify(kd));
      if (etiketsiz) Object.keys(localStorage).filter((a) => a.startsWith("bekleyen:sahip@")).forEach((a) => localStorage.removeItem(a));
    }, { liste, sip: SIP, etiketsiz });
    await sayfa.reload(); await basla(sayfa);
    // Düzenekte oturum yenilemeden sonra geri yüklenmiyor (Ö-4 D ile aynı: giriş ekranı) — sahibi yeniden girer (gerçek cihazda oturum sürerdi).
    let r = await yuklenmeyiBekle(sayfa);
    if (r === "giris" && kullanici) { await girisYap(sayfa, kullanici); r = await yuklenmeyiBekle(sayfa); }
    await sayfa.waitForTimeout(5000); return r;
  };

  // ---------- A ----------
  not("\n■ A · g7sip girer, sipariş notu düzeltmesi gönderilemiyor");
  k_("A yüklendi", await gir("g7sip"), "hazir");
  sipDusur = true;
  const aBas = istekler.length;
  k_("A düzeltme bırakıldıktan sonra yüklendi", await birak(NOT1, { kullanici: "g7sip" }), "hazir");
  let d = await dokum(sayfa, NOT1);
  const aDenendi = istekler.slice(aBas).filter((i) => i.dustu && i.g.includes(NOT1)).length;
  not(`     A ölçülen: düşürülen gönderim denemesi ${aDenendi}`);
  k_("A defterde siparis:data bekliyor, etiket g7sip, sunucu değişmedi", [!!d.bekleyen["siparis:data"], d.sahip, sunucuNot()], [true, ["g7sip@atolye.local"], "<boş>"]);

  // ---------- B ----------
  not("\n■ B · Çıkış → g7hic (sipariş yazma yetkisi VAR)");
  const bBas = istekler.length;
  k_("B çıkış → giriş ekranı", await cik(), "giris");
  sipDusur = false;
  await girisYap(sayfa, "g7hic"); k_("B yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(6000);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-nav]")].find((x) => /Sipariş/.test(x.getAttribute("data-nav"))); if (b) b.click(); });
  await sayfa.waitForTimeout(1500);
  d = await dokum(sayfa, NOT1);
  k_("B g7sip'in düzeltmesi hic jetonuyla GÖNDERİLMEDİ", giden(bBas, NOT1).length, 0);
  k_("B sunucu değişmedi", sunucuNot(), "<boş>");
  k_("B demet g7sip adına park; canlı defterde siparis:data yok", [parkSahipleri(d), !!d.bekleyen["siparis:data"], d.parkta], [["g7sip@atolye.local"], false, true]);
  if (d.acikta) not(`     B düzeltmenin bulunduğu açık anahtar(lar): ${JSON.stringify(d.nerede)}`);
  k_("B düzeltme ekranda / açık depoda / localStorage'da (park ve günlük yedek hariç) yok", [d.ekranda, d.acikta], [false, false]);
  not(`     B AÇIK MADDE (bekleyen yazma yolu değil): düzeltme günlük cihaz yedeğinde ${JSON.stringify(d.yedekte)} — yedek g7sip oturumunda alındı; Tanımlar › Yedek & Bulut'tan elle geri yükleme yolu ÖLÇÜLMEDİ`);

  // ---------- C ----------
  not("\n■ C · hic çıkar → g7sip döner");
  const cBas = istekler.length;
  k_("C çıkış → giriş ekranı", await cik(), "giris");
  await girisYap(sayfa, "g7sip"); k_("C yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(8000);
  d = await dokum(sayfa, NOT1);
  const cGiden = giden(cBas, NOT1);
  not(`     C ölçülen: gönderen oturum(lar) ${JSON.stringify([...new Set(cGiden.map((i) => i.yetki))])} · yeniden bağlama ${yuklenmeyiBekle.yeniden}`);
  const parkDefter = await sayfa.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bekleyen:park@")).map((k) => {
    const p = JSON.parse(localStorage.getItem(k) || "{}"); return { k: k.replace(/^bekleyen:park@[^/]*\//, ""), icerik: p.icerik, defter: Object.fromEntries(Object.entries(p.defter || {}).map(([a, v]) => [a, String(v).slice(0, 160)])) }; }));
  if (parkDefter.length) not(`     C park dökümü: ${JSON.stringify(parkDefter)}`);
  k_("C g7sip'in parkı geri kondu", parkSahipleri(d).filter((x) => x === K.sip.eposta).length, 0);
  k_("C yazma YALNIZ g7sip jetonuyla gitti", [cGiden.length > 0, cGiden.every((i) => i.yetki === K.sip.eposta)], [true, true]);
  k_("C sunucuda not = düzeltme 1; defter boş", [sunucuNot(), !!d.bekleyen["siparis:data"]], [NOT1, false]);

  // ---------- R ----------
  not("\n■ R · güncel yetki: g7sip yeni düzeltme bırakır, yetkisi kalkar, döner");
  sipDusur = true;
  k_("R düzeltme 2 bırakıldı", await birak(NOT2, { kullanici: "g7sip" }), "hazir");
  d = await dokum(sayfa, NOT2);
  k_("R önkoşul: defterde, etiket g7sip, sunucuda hâlâ düzeltme 1", [!!d.bekleyen["siparis:data"], d.sahip, sunucuNot()], [true, ["g7sip@atolye.local"], NOT1]);
  const rBas = istekler.length;
  k_("R çıkış", await cik(), "giris");
  sipDusur = false;
  // Yönetim kararı (sınama SQL'i): g7sip'in tüm modüllerde yazma yetkisi kalkar — görüntüleme kalır.
  const yetkisiz = { ...K.sip, yetkiler: yetki([]) };
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', ${j([yetkisiz, K.hic])}::jsonb) where id='tekil'`);
  await girisYap(sayfa, "g7hic"); k_("R hic yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(6000);
  d = await dokum(sayfa, NOT2);
  k_("R hic oturumunda gönderilmedi; g7sip adına park", [giden(rBas, NOT2).length, parkSahipleri(d)], [0, ["g7sip@atolye.local"]]);
  const r2Bas = istekler.length;
  k_("R hic çıkış", await cik(), "giris");
  await girisYap(sayfa, "g7sip"); k_("R g7sip (yetkisiz) yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(9000);
  d = await dokum(sayfa, NOT2);
  const rGiden = istekler.slice(r2Bas).filter((i) => i.g.includes(NOT2));
  not(`     R ölçülen: deneme sayısı ${rGiden.length}, gönderen ${JSON.stringify([...new Set(rGiden.map((i) => i.yetki))])} · defter ${JSON.stringify(d.bekleyen["siparis:data"] ? { inceleme: !!d.bekleyen["siparis:data"].inceleme, hata: String(d.bekleyen["siparis:data"].hata || "").slice(0, 120) } : null)}`);
  k_("R denendiyse YALNIZ g7sip jetonuyla", rGiden.every((i) => i.yetki === K.sip.eposta), true);
  k_("R sunucu REDDETTİ: not hâlâ düzeltme 1", sunucuNot(), NOT1);
  k_("R kayıp yok: düzeltme 2 defterde / parkta / yerel kopyada duruyor", !!d.bekleyen["siparis:data"] && (d.acikta || d.parkta), true);
  // Yetki geri verilir (sonraki aşama için).
  sql(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb) where id='tekil'`);

  // ---------- S ----------
  not("\n■ S · sahipsiz eski kayıt");
  k_("S çıkış", await cik(), "giris");
  // R'nin reddedilen demeti g7sip'e bağlı kalır; sahipsiz sınaması için o demet ayrı tutulur: g7sip yeniden girene dek yerinde (oturumsuz → BEKLET).
  // Sahipsiz demet ancak canlı demet boşken anlamlı: R demeti sınama içinde elle g7sip parkına alınmaz — onun yerine S demeti, R demeti
  // TEMİZLENDİKTEN sonra bırakılır (R'nin kalıcı ret kaydı sınama düzeneğiyle kaldırılır; ölçüm R'de yapıldı).
  await sayfa.evaluate(() => { ["bekleyen:yazma", "bekleyen:kayitlar", "bekleyen:inceleme", "bekleyen:ucusta"].forEach((a) => localStorage.removeItem(a));
    const depo = JSON.parse(localStorage.getItem("__o4_depo") || "{}"); delete depo["siparis:data"]; localStorage.setItem("__o4_depo", JSON.stringify(depo)); });
  const sBas = istekler.length;
  k_("S etiketsiz demet bırakıldı (giriş ekranı)", await birak(NOT3, { etiketsiz: true }), "giris");
  d = await dokum(sayfa, NOT3);
  k_("S oturumsuz açılış: 'sahipsiz' adına park, canlı defter boş", [hicHaric(parkSahipleri(d)), !!d.bekleyen["siparis:data"]], [["sahipsiz"], false]);
  await girisYap(sayfa, "g7hic"); k_("S hic yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(6000);
  d = await dokum(sayfa, NOT3);
  k_("S hic: gönderilmedi, sahiplenilmedi, ekranda yok", [giden(sBas, NOT3).length, hicHaric(parkSahipleri(d)), d.ekranda, d.acikta], [0, ["sahipsiz"], false, false]);
  k_("S hic çıkış", await cik(), "giris");
  await girisYap(sayfa, "g7sip"); k_("S g7sip yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(8000);
  d = await dokum(sayfa, NOT3);
  k_("S g7sip: gönderilmedi, geri konmadı, park duruyor", [giden(sBas, NOT3).length, hicHaric(parkSahipleri(d)), !!d.bekleyen["siparis:data"], d.parkta], [0, ["sahipsiz"], false, true]);
  not(`     S ölçülen: hic'in kendi parkı ${parkSahipleri(d).filter((x) => x === K.hic.eposta).length} (g7sip oturumundaki cari yazma isteği: ${istekler.slice(sBas).filter((i) => i.yetki === K.sip.eposta && /cariler/.test(i.yol)).length} — kaynağı ayrıştırılmadı)`);
  k_("S sunucu değişmedi (düzeltme 1)", sunucuNot(), NOT1);

  k_("sayfa hatası yok", hatalar, []);
  await tarayici.close(); await k.kapat?.();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`);
  not(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch(async (e) => { console.error(e); try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (x) { /* */ } process.exit(2); });
