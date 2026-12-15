// SENARYO — TANIM İŞLERİNİN SIRASI (v1.744.66; tanı: stok-v2/guvenlik/81-YAZMA-KAPISI-SIRA-TANISI.md).
//
// Bağlantı gelince iki tanım işi aynı sıraya girer: (B) "bekleyen kayıt yeniden gönderme" ve (İ) "işçilik gider kartı tamamlama"
// (otomatik tanım yazması). Hangisinin önce girdiği zamanlamaya bağlıydı; yük altında B öne geçince başka cihazın AD değişikliği bu
// cihazın eski kopyasıyla sessizce geri alınıyordu (`yazma-kapisi` senaryosu yük altında FARKLI çıkıyordu). Burada sıra ZAMANLAMAYA
// BIRAKILMAZ: `window.__tanimIsBeklet` (100 `tanimIsiSirala`) ile iki iş de belge başından kilitlidir; önce biri, o bitince öbürü bırakılır. Her durum iki sırayla
// koşulur; sonuç sıradan BAĞIMSIZ olmalıdır.
//
// Her durumda cihaz, Tanımlar sunucudan OKUNAMAZKEN açılır (bellekte taban yok), defterde bekleyen tanım kaydı vardır.
//   K1 TABANSIZ (saklı taban yok): başka cihaz r1'in ADINI ("Siyah Süet") ve r2'nin KODUNU (777) değiştirdi, "Lacivert" ekledi,
//      "Eski Gri"yi SİLDİ (sunucunun silinenler defterinde). Bu cihazda yalnız kendisinde olan "Yerel Mor" var.
//      → 1.744.924'e kadar: sunucuya giden Siyah Süet, kod 777, Lacivert, Yerel Mor; çakışma yok, defter boşalır.
//      → 1.744.924 (7-0a tamamlama T0, kullanıcı 15 Aralık: "Tanımlar tabanı yoksa 'yazıldı' denmesin. Kayıt korunsun"): taban yokken
//        ortak öğedeki fark (Siyah adı, Taba kodu) kimin değişikliği bilinemez → ÇAKIŞMA; tanım yazması GİTMEZ, kayıt defterde
//        "inceleme"de kalır (Yerel Mor kaybolmaz), kullanıcı karar verir. Eski kural bu cihazın ortak öğedeki GERÇEK düzenlemesini
//        sessizce düşürüyordu (test/inceleme/g70c T0). Bedel: sistemin tabansız düşen kaydı da artık sorulur (altın bilerek güncellendi).
//   K2 GERÇEK ÇAKIŞMA (saklı taban var): bu cihaz r1'i "Siyah Mat" yaptı (bekleyen), başka cihaz "Siyah Süet" yaptı.
//      → tanım yazması GİTMEZ (iki iş de); sunucu "Siyah Süet"te kalır; bu cihazın "Siyah Mat"ı ekranda / yerelde durur;
//        kayıt "inceleme"ye düşer (CAKISMA), defterde kalır.
//   K3 GERÇEK SİLME, gerçek tabanla (silinenler defteri olmadan): tabanda olan "Eski Gri"yi başka cihaz sildi, bu cihaz ona
//      dokunmadı; bu cihaz "Yerel Mor" ekledi (bekleyen). → Eski Gri yeniden oluşmaz, Yerel Mor ve Siyah Süet gider.
//   K4 SUNUCU OKUNAMIYOR: bağlantı olayı gelir ama Tanımlar okunamaz → hiçbir tanım yazması yok (tabansız yazma yapılmaz),
//      kayıt defterde kalır.
const { uygulamaAc, TEST_KOK, bekleyenSahipEtiketi } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");

function sahteSunucu(ilk) {
  const D = { mod: "hata", bulut: ilk, postlar: [], gunluk: [], istek: 0 };
  const kur = async (sayfa) => {
    await sayfa.route("**/rest/v1/tanimlar*", async (r) => {
      const q = r.request(); D.istek += 1;
      if (q.method() === "GET") {
        if (D.mod === "hata") return r.abort();
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(D.bulut ? [{ veri: D.bulut }] : []) });
      }
      try { const v = JSON.parse(q.postData())[0].veri; D.postlar.push(v); D.bulut = v; } catch (e) { /* */ }
      return r.fulfill({ status: 201, body: "" });
    });
    await sayfa.route("**/rest/v1/gunluk*", (r) => {
      D.istek += 1;
      try { (JSON.parse(r.request().postData() || "[]") || []).forEach((g) => D.gunluk.push(g)); } catch (e) { /* */ }
      return r.fulfill({ status: 201, body: "" });
    });
  };
  return { D, kur };
}
const renkler = (t) => ((t && t.renkler) || []).map((r) => r.ad + (r.kod ? ` [kod ${r.kod}]` : "")).sort();

// Sunucuya istek gelmesi durana kadar bekler (sabit süre değil): sıra zaten zorlandığı için yalnız "iş bitti mi" ölçülür.
async function durulsun(sayfa, D, sessiz = 900, enCok = 15000) {
  let son = D.istek; let durgun = 0; const bas = Date.now();
  while (durgun < sessiz && Date.now() - bas < enCok) { await sayfa.waitForTimeout(150); if (D.istek === son) durgun += 150; else { son = D.istek; durgun = 0; } }
}

async function kos(durum, sira) {
  // Renk kayıtları TAM biçimde (açılış normalleştirmesinin eklediği alanlarla): çıplak tohum kaydına açılışta alan eklenince her öğe
  // "bu cihazda değişmiş" görünür ve silme durumu (K3) çakışmaya dönerdi — gerçek veride kayıtlar zaten bu biçimdedir.
  const tam = (id, ad, n) => ({ id, ad, tip: "Hammadde", renkKodu: "#C9B99A", kod: "", malzemeTipleri: [], barkodKodu: n });
  const tohumTan = JSON.parse(TOHUM["tanimlar:data"]);
  const tan0 = { ...tohumTan, renkler: tohumTan.renkler.map((r, i) => tam(r.id, r.ad, i + 1)) };
  const r2 = tan0.renkler.find((r) => r.id !== "r1");
  const gri = tam("r-gri", "Eski Gri", 3); const mor = tam("r-mor", "Yerel Mor", 4); const lac = tam("r-lac", "Lacivert", 5);
  const suet = (t) => t.renkler.map((r) => (r.id === "r1" ? { ...r, ad: "Siyah Süet" } : r));
  let yerel; let sunucu; let sakliTaban = null; let sunucuOkunur = true;
  if (durum === "K1") {
    yerel = { ...tan0, renkler: [...tan0.renkler, gri, mor] };
    sunucu = { ...tan0, renkler: [...suet(tan0).map((r) => (r.id === r2.id ? { ...r, kod: "777" } : r)), lac], __silinenler: { "r-gri": Date.now() } };
  } else if (durum === "K2") {
    sakliTaban = tan0;
    yerel = { ...tan0, renkler: tan0.renkler.map((r) => (r.id === "r1" ? { ...r, ad: "Siyah Mat" } : r)) };
    sunucu = { ...tan0, renkler: [...suet(tan0), lac] };
  } else if (durum === "K3") {
    sakliTaban = { ...tan0, renkler: [...tan0.renkler, gri] };
    yerel = { ...tan0, renkler: [...tan0.renkler, gri, mor] };
    sunucu = { ...tan0, renkler: suet(tan0) };
  } else {
    yerel = { ...tan0, renkler: [...tan0.renkler, mor] };
    sunucu = { ...tan0, renkler: [...suet(tan0), lac] }; sunucuOkunur = false;
  }
  const S = sahteSunucu(sunucu); const sunucuOnce = JSON.stringify(renkler(sunucu));
  const tohum = { ...TOHUM, "tanimlar:data": JSON.stringify(yerel) };
  const hatalar = [];
  const rota = async (s) => {
    await S.kur(s);
    await s.addInitScript(([taban, sahip]) => {
      localStorage.setItem("bekleyen:yazma", JSON.stringify({ "tanimlar:data": { tablo: "tanimlar", zaman: "2026-11-29T08:00:00.000Z", deneme: 1, hata: "ağ" } }));
      localStorage.setItem(sahip.anahtar, sahip.deger);   // 1.744.926: bekleyen bu cihazın (oturumsuz) kullanıcısınındır
      if (taban) localStorage.setItem("tanimlar:bekleyen-taban", JSON.stringify(taban));
      // SIRA KİLİDİ BELGE BAŞINDA: iki iş de söz çözülene kadar sıraya GİREMEZ — açılışta başlayıp yolda kalan bir iş de olamaz
      // (yük altında kilit sonradan kurulunca açılıştaki otomatik iş araya girebiliyordu).
      window.__tanimIsBirak = {};
      window.__tanimIsBeklet = { bekleyen: new Promise((b) => { window.__tanimIsBirak.bekleyen = b; }), otomatik: new Promise((b) => { window.__tanimIsBirak.otomatik = b; }) };
    }, [sakliTaban, bekleyenSahipEtiketi()]);
  };
  const { tarayici, sayfa } = await uygulamaAc(tohum, { hataYaz: false, onceRota: rota, tanimTazelemeKapisi: true });
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await durulsun(sayfa, S.D, 1500);
  const acilistaYazma = S.D.postlar.length;
  // SIRA ZORLANIR: iki iş de kilitli; bağlantı olayından sonra önce biri, o bitince öbürü bırakılır.
  const [ilk, ikinci] = sira === "bekleyen-once" ? ["bekleyen", "otomatik"] : ["otomatik", "bekleyen"];
  if (sunucuOkunur) S.D.mod = "ok";
  S.D.gunluk.length = 0;
  await sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
  await durulsun(sayfa, S.D);
  const kilitliykenYazma = S.D.postlar.length - acilistaYazma;
  await sayfa.evaluate((e) => { window.__tanimIsBirak[e](); }, ilk);
  await durulsun(sayfa, S.D);
  // Yazma SAYISI ölçülmez (aynı iş birden çok tetikleyiciyle sıraya girebilir; sayı zamanlamaya bağlı) — yalnız "yazdı mı" ve sonuç.
  const ilkIstenSonra = { yazdi: S.D.postlar.length - acilistaYazma > 0, sunucu: renkler(S.D.bulut) };
  await sayfa.evaluate((e) => { window.__tanimIsBirak[e](); }, ikinci);
  await durulsun(sayfa, S.D);
  // Açılıştaki (sunucu okunamazken) "yapılmadı" kayıtları geç yazılabilir; sıra kanıtına karışmasın.
  const tetik = S.D.gunluk.filter((g) => /Tanım|tanım/.test(g.eylem || "") && !(sunucuOkunur && /sunucudan okunamadı/.test(g.eylem || ""))).map((g) => `${(g.ayrinti || {}).tetikleyen || "?"}: ${String(g.eylem).replace(/\(.*?\)/g, "").replace(/\s+/g, " ").replace(/: (başka|fark|\d).*$/, "").trim()}`);
  const son = S.D.postlar[S.D.postlar.length - 1] || null;
  const sonuc = {
    ilkBirakilan: ilk,
    kilitliykenYazma,
    ilkIstenSonra,
    tanimYazildi: S.D.postlar.length - acilistaYazma > 0,
    sonGidenRenkler: son ? renkler(son) : null,
    sunucudakiRenkler: renkler(S.D.bulut),
    sunucuDegisti: JSON.stringify(renkler(S.D.bulut)) !== sunucuOnce,
    yereldekiRenkler: await sayfa.evaluate(() => (JSON.parse(window.__depo["tanimlar:data"] || "{}").renkler || []).map((r) => r.ad + (r.kod ? ` [kod ${r.kod}]` : "")).sort()),
    defterdeTanim: await sayfa.evaluate(() => !!JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")["tanimlar:data"]),
    inceleme: await sayfa.evaluate(() => { const d = JSON.parse(localStorage.getItem("bekleyen:inceleme") || "{}"); const t = d.tanimlar && (d.tanimlar.tekil || Object.values(d.tanimlar)[0]); return t ? { kod: t.kod || null, cakisan: (t.cakismalar || []).map((c) => c.yol) } : null; }),
    gunluk: [...new Set(tetik)],
    hatalar,
  };
  await tarayici.close();
  return sonuc;
}

// ───────── ZİNCİR: taban VARDI → bekleyen yazma düştü → (taban saklanamadı) → sayfa yenilendi → yeniden gönderim ─────────
// Cihaz Tanımlar'ı sunucudan OKUYARAK açılır (taban bellekte). Kullanıcı bir değişiklik yapar, yazma düşer (sunucu okunamıyor) →
// kayıt bekleyen deftere iner; tabanın saklanması durumdan duruma değişir. Başka cihaz bu arada sunucuyu değiştirir. Sayfa YENİLENİR
// (bellekteki taban gider), sunucu okunur, bağlantı olayı gelir; iki iş zorlanmış sırayla bırakılır.
//   K5 BÜYÜK TABAN (1,5 MB sınırını aşar → saklanmaz, "taban kayboldu" işareti): bu cihaz r1 → "Siyah Mat", başka cihaz → "Siyah Süet".
//   K6 DEPOLAMA HATASI (tabanı yazarken kota hatası → işaret): aynı değişiklikler.
//   K7 TABAN SAKLANDI (karşılaştırma — gerçek tabanla aynı çakışma).
//   K8 TABAN KAYIP, bu cihaz yalnız "Yerel Mor" EKLEDİ, başka cihaz r1'in adını değiştirdi: hangi tarafın değiştirdiği bilinemez →
//      sunucudaki ad SESSİZCE alınmaz, sorulur.
//   K9 TABAN KAYIP, ortak kayıtlarda fark YOK (iki taraf da yalnız ekledi): çakışma yok, ikisi de gider, defter ve işaret temizlenir.
// K5–K8: tanım yazması GİTMEZ, sunucu değişmez, bu cihazın değeri yerelde durur, kayıt defterde KALIR (başarılı sayılıp silinmez),
// inceleme şeridi çakışmayı listeler. K5'te ayrıca karar: "Benimkini uygula" → bu cihazın değeri gider, başka cihazın EKLEDİĞİ korunur.
async function kosZincir(durum, sira) {
  const tam = (id, ad, n) => ({ id, ad, tip: "Hammadde", renkKodu: "#C9B99A", kod: "", malzemeTipleri: [], barkodKodu: n });
  const tohumTan = JSON.parse(TOHUM["tanimlar:data"]);
  const tan0 = { ...tohumTan, renkler: tohumTan.renkler.map((r, i) => tam(r.id, r.ad, i + 1)), ...(durum === "K5" ? { buyukNot: "x".repeat(1600 * 1024) } : {}) };
  const mor = tam("r-mor", "Yerel Mor", 4); const lac = tam("r-lac", "Lacivert", 5);
  const yerelDegisiklik = (t) => (durum === "K8" || durum === "K9") ? { ...t, renkler: [...t.renkler, mor] } : { ...t, renkler: t.renkler.map((r) => (r.id === "r1" ? { ...r, ad: "Siyah Mat" } : r)) };
  const baskaCihaz = (t) => ({ ...t, renkler: [...t.renkler.map((r) => (r.id === "r1" && durum !== "K9" ? { ...r, ad: "Siyah Süet" } : r)), lac] });
  const S = sahteSunucu(tan0); S.D.mod = "ok";
  const hatalar = [];
  const rota = async (s) => {
    await S.kur(s);
    await s.addInitScript((kotaHatasi) => {
      window.__tanimIsBirak = {};
      window.__tanimIsBeklet = { bekleyen: new Promise((b) => { window.__tanimIsBirak.bekleyen = b; }), otomatik: new Promise((b) => { window.__tanimIsBirak.otomatik = b; }) };
      if (kotaHatasi) { const yaz = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === "tanimlar:bekleyen-taban") throw new DOMException("kota doldu (sınama)", "QuotaExceededError"); return yaz.apply(this, arguments); }; }
    }, durum === "K6" || durum === "K8" || durum === "K9");   // K8 / K9: taban depolama hatasıyla kaybolur
  };
  // HTTPS KÖKENİ (ortak.js TEST_KOK — gerçek sitedeki gibi): zincirde sayfa YENİLENİYOR. Dosya adresli sayfada Chromium yeniden yüklenen
  // belgeye yerel depoyu ara sıra boş veriyor (ortak.js notu: file:// 55 koşuda 9 kayıp, https 110'da 0); bekleyen defter ve işaret
  // de o depoda durduğu için dosya adresinde bu zincir kendiliğinden bozuluyordu (ölçüldü: bekleyen kayıt yenilemeyle kayboldu).
  // Yerel depo sınama tarafından GERİ KONMAZ; yalnız uygulamanın bellek içi veri kutusundaki Tanımlar kopyası taşınır.
  const { tarayici, sayfa } = await uygulamaAc({ ...TOHUM, "tanimlar:data": JSON.stringify(tan0) }, { hataYaz: false, onceRota: rota, tanimTazelemeKapisi: true, adres: TEST_KOK + "test.html" });
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0])); sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  await durulsun(sayfa, S.D, 1500);
  // 1) kullanıcı değişikliği, yazma DÜŞER (sunucu okunamıyor)
  S.D.mod = "hata";
  const yerelYeni = yerelDegisiklik(JSON.parse(await sayfa.evaluate(() => window.__depo["tanimlar:data"])));
  await sayfa.evaluate((v) => window.__erp.tekilYaz("tanimlar:data", "tanimlar", v, { tetikleyen: "sınama" }).catch(() => {}), yerelYeni);
  await durulsun(sayfa, S.D);
  const depoDurumu = () => sayfa.evaluate(() => ({ defterdeTanim: !!JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")["tanimlar:data"], sakliTaban: localStorage.getItem("tanimlar:bekleyen-taban") !== null, tabanKayipIsareti: localStorage.getItem("tanimlar:bekleyen-taban-kayip") === "1" }));
  const dusustenSonra = await depoDurumu();
  // 2) başka cihaz sunucuyu değiştirir; 3) sayfa yenilenir (bellekteki taban gider; yerel kopya yerinde)
  S.D.bulut = baskaCihaz(S.D.bulut); S.D.mod = "ok"; const sunucuOnce = JSON.stringify(renkler(S.D.bulut)); const yazmaOnce = S.D.postlar.length;
  const yerelKopya = await sayfa.evaluate(() => window.__depo["tanimlar:data"]);
  await sayfa.addInitScript((v) => { window.__depo["tanimlar:data"] = v; }, yerelKopya);
  await sayfa.reload(); await sayfa.waitForTimeout(300);
  await sayfa.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
  await durulsun(sayfa, S.D, 1500);
  const yenilemedenSonra = { tanimYazildi: S.D.postlar.length > yazmaOnce, ...(await depoDurumu()) };
  // 4) bağlantı olayı; işler zorlanmış sırayla
  const [ilk, ikinci] = sira === "bekleyen-once" ? ["bekleyen", "otomatik"] : ["otomatik", "bekleyen"];
  await sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
  await durulsun(sayfa, S.D);
  await sayfa.evaluate((e) => { window.__tanimIsBirak[e](); }, ilk); await durulsun(sayfa, S.D);
  await sayfa.evaluate((e) => { window.__tanimIsBirak[e](); }, ikinci); await durulsun(sayfa, S.D);
  const yerelRenk = () => sayfa.evaluate(() => (JSON.parse(window.__depo["tanimlar:data"] || "{}").renkler || []).map((r) => r.ad).sort());
  const inceleme = () => sayfa.evaluate(() => { const d = JSON.parse(localStorage.getItem("bekleyen:inceleme") || "{}"); const t = d.tanimlar && (d.tanimlar.tekil || Object.values(d.tanimlar)[0]); return t ? { kod: t.kod || null, cakisan: (t.cakismalar || []).map((c) => c.yol) } : null; });
  const sonuc = {
    ilkBirakilan: ilk, dusustenSonra, yenilemedenSonra,
    tanimYazildi: S.D.postlar.length > yazmaOnce,
    sunucudakiRenkler: renkler(S.D.bulut), sunucuDegisti: JSON.stringify(renkler(S.D.bulut)) !== sunucuOnce,
    yereldekiRenkler: await yerelRenk(), ...(await depoDurumu()), inceleme: await inceleme(),
    seritteCakisma: await sayfa.locator("[data-tanim-cakisma-satir]").count(),
    hatalar,
  };
  // 5) KARAR (yalnız K5): şeritten "Benimkini uygula"
  if (durum === "K5") {
    const dugme = sayfa.locator("[data-tanim-cakisma-benim]").first();
    if (await dugme.count()) { await dugme.click(); await durulsun(sayfa, S.D, 1500); }
    sonuc.kararBenimkiniUygula = { dugmeVar: (await dugme.count()) > 0 || sonuc.seritteCakisma > 0, sunucudakiRenkler: renkler(S.D.bulut), ...(await depoDurumu()), inceleme: await inceleme() };
  }
  await tarayici.close();
  return sonuc;
}

async function calistir() {
  const cikti = {};
  for (const durum of ["K1", "K2", "K3", "K4"]) {
    const b = await kos(durum, "bekleyen-once"); const o = await kos(durum, "otomatik-once");
    const ozet = (x) => JSON.stringify({ ...x, ilkBirakilan: null, ilkIstenSonra: null, gunluk: null });
    cikti[durum] = { "bekleyen-once": b, "otomatik-once": o, sonucSiradanBagimsiz: ozet(b) === ozet(o) };
  }
  for (const durum of ["K5", "K6", "K7", "K8", "K9"]) {
    const b = await kosZincir(durum, "bekleyen-once"); const o = await kosZincir(durum, "otomatik-once");
    const ozet = (x) => JSON.stringify({ ...x, ilkBirakilan: null });
    cikti[durum] = { "bekleyen-once": b, "otomatik-once": o, sonucSiradanBagimsiz: ozet(b) === ozet(o) };
  }
  return cikti;
}

if (require.main === module) {
  calistir().then((s) => console.log(JSON.stringify(s, null, 2))).catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { calistir };
