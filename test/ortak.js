// ORTAK TEST YARDIMCILARI
// Uygulamayı gerçek Chromium'da çalıştırır. `window.storage` bellek içi sahte bir depoyla
// değiştirilir; uygulama Supabase'e ulaşamayınca yerel kopyaya düşer, böylece veri tohumlanabilir.
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

// `onceRota(sayfa)`: sayfa yüklenmeden ÖNCE ağ rotaları kurmak için (açılıştaki Supabase
// okumasını taklit etmek gerekiyorsa). Uygulama ilk render'da buluta gider; sonradan kurulan rota
// o istekleri yakalayamaz.
// `tarayiciArgs`: Chromium bayrakları — örn. sahte kamera (`--use-file-for-fake-video-capture`).
// `adres`: uygulamayı file:// yerine bu http(s) adresinden aç — çağıran `onceRota` ile o adresi
// test.html'e yönlendirir (sürüm dosyası gibi göreli okumalar yalnız http'de çalışıyor).
const TEST_KOK = "https://atolye-test.invalid/";

// DIŞ İSTEK KAPISI (18 Aralık, 957). Kullanıcı: "Testlerin gömülü Supabase adresine çıkmasını ortak düzenekte engelle; beklenmeyen dış
// istek koşuyu açıkça düşürsün." ÖLÇÜLEN SIZINTI (956 hedefli koşu, ağ vekilinin reddi): bağlam rotası bütün http(s) isteklerini kesiyor, ama
// SAYFA rotasındaki `route.continue()` / `route.fetch()` isteği bağlam rotasını ATLAYARAK gerçek ağa gönderir (Playwright: sayfa rotası
// önce çalışır; continue = ağ). `senaryo-tanim-birlestir` sahte sunucunun karşılamadığı Tanımlar isteklerini böyle gömülü proje adresine
// gönderiyordu. Kapı: (1) bütün rota işleyicileri sarılır — `continue` / `fetch` yalnız yerel adreslere (127.0.0.1 / localhost / file /
// data / blob / sınama kökü) gider; dış adreste istek KESİLİR ve kaydedilir; (2) bağlamın gerçek ağ yanıtı (sunucu adresi olan — rotanın
// `fulfill` yanıtında adres yoktur) dış adresten gelirse kaydedilir; (3) kayıt varsa süreç çıkış kodu 3 olur ve çıkışta adres listesi
// basılır (senaryo kendi `process.exit(0)`'ını çağırsa da). Rotanın bilerek kestiği bulut istekleri (uygulamanın "bulut yok" yolu)
// sızıntı DEĞİLDİR, kaydedilmez — onlar zaten makineden çıkmaz.
const disIstekler = [];
// Bütün senaryo tarayıcılarının ortak açılış koruması (kendi `chromium.launch`'unu yapan senaryolar da bunu yayar).
const TARAYICI_KORUMA = {
  // Vekil bayrakla verilir: Playwright'ın `proxy` seçeneği `<-loopback>` ekleyip localhost'u da vekile yolluyor (yerel sunuculu
  // senaryo ERR_PROXY_CONNECTION_FAILED aldı); Chromium bayrakta yerel adresleri kendiliğinden vekilsiz bırakır.
  args: ["--disable-background-networking", "--disable-component-update", "--proxy-server=http://127.0.0.1:9", "--proxy-bypass-list=localhost;127.0.0.1"],
};
// Sınama kökü (atolye-test.invalid) YEREL SAYILMAZ: yalnız rota `fulfill`'iyle sunulur; ağa giden her istek dış istektir.
const yerelAdres = (u) => /^(https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)|file:|data:|blob:|about:)/.test(String(u));
function disIstekKaydet(u, yol) {
  let host = String(u); try { host = new URL(u).host; } catch (e) { /* */ }
  disIstekler.push(`${yol} ${host}`);
  console.log(`  [DIŞ İSTEK ENGELLENDİ] ${yol} ${host}`);
  process.exitCode = 3;
}
process.on("exit", () => {
  if (!disIstekler.length) return;
  console.log(`DIŞ İSTEK: ${disIstekler.length} beklenmeyen dış istek — koşu DÜŞTÜ (çıkış 3): ${[...new Set(disIstekler)].join(", ")}`);
  process.exitCode = 3;
});
function rotaSar(r) {
  return new Proxy(r, { get(h, ad) {
    if (ad === "continue" || ad === "fetch") {
      return async (o = {}) => {
        const hedef = (o && o.url) || h.request().url();
        if (yerelAdres(hedef)) return h[ad](o);
        disIstekKaydet(hedef, `route.${ad}`);
        return ad === "fetch" ? Promise.reject(new Error(`dış istek engellendi: ${hedef}`)) : h.abort("blockedbyclient");
      };
    }
    const v = h[ad]; return typeof v === "function" ? v.bind(h) : v;
  } });
}
const rotaKapisi = (hedef) => {
  if (hedef.__disKapisi) return; hedef.__disKapisi = true;
  const asil = hedef.route.bind(hedef);
  hedef.route = (url, isleyici, sec) => asil(url, (r, istek) => isleyici(rotaSar(r), istek), sec);
};
// Bir bağlamı (ve içindeki her sayfayı) kapıya alır. uygulamaAc kendisi çağırır; kendi tarayıcısını açan senaryo da çağırmalı.
function disIstekKapisi(baglam) {
  rotaKapisi(baglam);
  baglam.pages().forEach(rotaKapisi);
  baglam.on("page", rotaKapisi);
  baglam.on("response", async (y) => {
    if (yerelAdres(y.url())) return;
    const adr = await y.serverAddr().catch(() => null);
    if (adr) disIstekKaydet(y.url(), "ağ yanıtı");
  });
  baglam.on("websocket", (w) => { if (!yerelAdres(w.url())) disIstekKaydet(w.url(), "websocket"); });
  // Tarayıcı ölü yerel vekille açılır (TARAYICI_KORUMA): rotayı atlayıp ağa çıkmaya çalışan HER istek ERR_PROXY_CONNECTION_FAILED /
  // ERR_TUNNEL_CONNECTION_FAILED ile düşer → dış istek. Öteki hatalar ağa çıkmayı göstermez: rotanın bilerek kestiği istek (abort:
  // ERR_FAILED / ERR_CONNECTION_RESET — yanıt kaybı benzetimi), çevrimdışı benzetimi (ERR_INTERNET_DISCONNECTED). 958 son aday denemesinde
  // K20 / K22 bunları yanlışlıkla dış istek saymıştı (geniş kalıp) — daraltıldı.
  baglam.on("requestfailed", (q) => {
    const h = (q.failure() || {}).errorText || "";
    if (!yerelAdres(q.url()) && /ERR_(PROXY_CONNECTION_FAILED|TUNNEL_CONNECTION_FAILED)/.test(h)) disIstekKaydet(q.url(), `ağ hatası ${h}`);
  });
}
async function uygulamaAc(tohum = {}, { hataYaz = true, onceRota = null, tarayiciArgs = [], adres = null, cevrimdisiKilidi = false, yuklemeyiBekle = true, tanimBasliklariKapali = false, receteOnayKapisi = false, firmaSecili = true, kurulumSihirbazi = false, stkAyar = null, stkAyarHata = false, tanimTazelemeKapisi = false, teslimKapisi = false, ilkKanca = null } = {}) {
  // UTF-8 YEREL AYAR (7 Kasım): bu konteynerde LANG boş; Chromium o zaman Türkçe harfli indirme adını ("SAT-1 - Müşteri B.html")
  // reddedip dosyayı "download" adıyla indiriyor — uygulama doğru adı veriyor, ortam bozuyordu (tedarik-girisleri farkı).
  // TARAYICI YOLU (17 Kasım): Playwright sürümüyle eşleşen tarayıcı kurulu değilse (konteyner imajı güncellenince) PW_CHROMIUM ile
  // hazır Chromium verilir (ör. /opt/pw-browsers/chromium/chrome-linux/chrome). Verilmezse Playwright'ın kendi tarayıcısı — eski davranış.
  // Chromium'un kendi arka plan ağı (bileşen güncelleyici vb. — 957 koşusunda vekil reddi: redirector.gvt1.com) sayfa rotasına görünmez;
  // bayrakla kapatılır. Sayfa trafiği dış istek kapısında.
  // ÖLÜ VEKİL (957): rotanın göremediği bağlantılar da var — Chromium'un bağlantı tahmini (preconnect: bağlantıya fare gelince ya da
  // gezinme öncesi TCP/TLS açar, istek yok) ve rota dışı yollar. 957 koşusunda sürüm şeridinin "ornek.test" ve sınama kökü
  // "atolye-test.invalid" bağlantıları böyle ağa çıktı. Tarayıcının bütün dış ağı kapalı bir yerel kapıya (127.0.0.1:9) yollanır:
  // rota `fulfill`'i ağa hiç çıkmaz, yerel adresler (localhost/127.0.0.1) muaf; geri kalan her şey makineden ÇIKAMADAN düşer ve
  // `requestfailed` (ERR_PROXY_CONNECTION_FAILED) dış istek kapısında kaydedilir.
  const tarayici = await chromium.launch({ ...TARAYICI_KORUMA, args: [...TARAYICI_KORUMA.args, ...tarayiciArgs], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
    env: { ...process.env, LANG: process.env.LANG || "C.UTF-8", LC_ALL: process.env.LC_ALL || "C.UTF-8" } });
  // Geniş pencere: dar ekranda kenar çubuğu daralıyor ve sekme düğmeleri gizleniyor.
  // Açık bağlam (14 Aralık, A4-2E iki sekme sınaması): browser.newPage() de kendi bağlamını açar, ama o bağlamda ikinci sayfaya izin
  // vermez. Burada aynı tek bağlam açıkça açılır — davranış aynı; aynı tarayıcıda (aynı yerel depo, aynı Web Locks) ikinci sekme açılabilir.
  const baglam = await tarayici.newContext({ viewport: { width: 1400, height: 950 } });
  disIstekKapisi(baglam);
  const sayfa = await baglam.newPage();
  // Senaryolar yalnız açıkça taklit ettikleri HTTP uçlarına erişir. Pop-up dahil gerçek Supabase/e-posta/ağ yazması yok.
  // Sayfa rotaları bağlam rotasından önce çalışır; onceRota'nın mock yanıtları korunur.
  await sayfa.context().route(/^https?:\/\//,(r)=>r.abort("blockedbyclient"));
  // İLK KANCA (16 Aralık, k6 V-1/V-2 teşhisi): öteki bütün başlangıç betiklerinden ÖNCE çalışır — depo izi ilk yazmayı da görsün,
  // tohum boş bir sayfada bir kez kurulabilsin. Verilmezse davranış aynı.
  if (ilkKanca) await ilkKanca(sayfa);

  if (hataYaz) {
    sayfa.on("pageerror", (e) => console.log("  [sayfa hatası]", e.message.split("\n")[0]));
    sayfa.on("console", (m) => { if (m.type() === "error") console.log("  [konsol]", m.text().slice(0, 200)); });
  }
  // Depo, sayfa yüklenmeden ÖNCE kurulmalı: uygulama ilk render'da okumaya başlıyor.
  // ÇEVRİMDIŞI KİLİT (v1.556.1) testlerde kapalı: senaryolar ağsız koşuyor (bulut istekleri hep düşüyor).
  // Kilidin kendisini ölçen senaryo `cevrimdisiKilidi: true` verir.
  if (!cevrimdisiKilidi) await sayfa.addInitScript(() => { window.__cevrimdisiSerbest = true; });
  // TANIM TAZELEME KAPISI (v1.744.16, 091): otomatik tanım yazmasından önce sunucu okunur, okunamazsa yazılmaz. Senaryolarda
  // sunucu hiç okunamadığından otomatik tamamlamaları (işçilik kartı, logo küçültme…) ölçen senaryolar için kapı açık; kapıyı
  // ölçen senaryo `tanimTazelemeKapisi: true` verir.
  if (!tanimTazelemeKapisi) await sayfa.addInitScript(() => { window.__tanimTazelemeSerbest = true; });
  // Ağ hatasında yeniden deneme (v1.724.1) senaryolarda beklemesiz: davranış aynı (3 deneme), aralar 20 ms — kopuk ağ
  // senaryoları (bekleyen yazma, çevrimdışı kilit) saniyeler beklemesin. Gerçek aralar birim testinde (birim-yazma-dayaniklilik).
  await sayfa.addInitScript(() => { window.__supabaseYenidenDenemeMs = [20, 20, 20]; });
  // TANIMLAR BAŞLIKLARI (v1.588.0) kapalı başlıyor; senaryolar bölüm içine doğrudan dokunduğu için testte hepsi açık.
  // Açılır davranışı ölçen senaryo `tanimBasliklariKapali: true` verir.
  if (!tanimBasliklariKapali) await sayfa.addInitScript(() => { window.__tanimBasliklariAcik = true; });
  // REÇETE ONAY KAPISI (v1.634.0) testlerde açık: tohum reçeteleri bilerek eksik (kapsam uyarılarını ölçüyorlar) ve
  // eski senaryolar üretimi onaysız açıyor. Kapının kendisini ölçen senaryo `receteOnayKapisi: true` verir.
  if (!receteOnayKapisi) await sayfa.addInitScript(() => { window.__receteOnaySerbest = true; });
  // TESLİM YALNIZ FİŞ DEFTERİNDEN (v1.744.172, 078 `fisDefteriTeslimEngeli`): senaryolarda sunucu yok, ayar satırı 404 (fiş defteri kurulu
  // değil) → teslim durdurulurdu. Eski senaryolar teslimin HESABINI ölçüyor; kapı açık. Kapının kendisini ölçen senaryo `teslimKapisi: true`
  // verir (ya da ortam TESLIM_KAPISI=1 — gerçek PG sınaması `test/inceleme/ekran-yanit-kaybi.js`).
  if (!teslimKapisi && process.env.TESLIM_KAPISI !== "1") await sayfa.addInitScript(() => { window.__eskiYolTeslimSerbest = true; });
  // KURULUM SİHİRBAZI (v1.644.0) testlerde kapalı: tohumların çoğu boş tanımla açılıyor. Sihirbazı ölçen senaryo `kurulumSihirbazi: true`.
  if (!kurulumSihirbazi) await sayfa.addInitScript(() => { window.__kurulumSihirbaziKapali = true; });
  // FİRMA KAPISI (v1.643.0): seçimsiz cihazda uygulama firma kodu ekranında durur. Senaryolar ana projeyle seçili açılır
  // (yalnız yoksa yazılır: firma değiştiren senaryonun yeniden yüklemeden sonraki seçimi ezilmesin). Kapının kendisini
  // ölçen senaryo `firmaSecili: false` verir.
  if (firmaSecili) await sayfa.addInitScript(() => {
    if (!localStorage.getItem("firma:secim")) localStorage.setItem("firma:secim", JSON.stringify({ kod: "nds", url: "https://mqdgucoomgqcvhvgixbl.supabase.co", anahtar: "sb_publishable_MKOjcTQ8Dod9Ofh-P-V-uA_3kKm_Ei2" }));
  });
  await sayfa.addInitScript((veri) => {
    const kutu = { ...veri };
    window.__depo = kutu;
    window.storage = {
      async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
      async set(a, d) { kutu[a] = String(d); return { key: a, value: String(d), shared: true }; },
      async delete(a) { delete kutu[a]; return { key: a, deleted: true, shared: true }; },
      async list(on = "") { return { keys: Object.keys(kutu).filter((k) => k.startsWith(on)), prefix: on, shared: true }; },
    };
  }, tohum);
  // KURAL PROVASI (v1.742.0, test/kural-provasi.js — `KURAL_PROVASI=1`): senaryo, fiş defteri kurulu ve bütün modülleri v2'de bir
  // sunucuya karşı koşar (ayar satırı verilmemişse); fis_kes / fis_iptal / fis_bilgi numara verir; Kasa & Banka'nın bulut hâli
  // tohumdan döner (taban kurulsun — yoksa kasa farkı hiç hesaplanmaz). Köprüden hareket satırıyla giden her yazma
  // `window.__eskiYolKaydi`na düşer (038 eskiYolKaydinaYaz), tarayıcı kapanırken PROVA_DIZIN'e yazılır. Senaryonun kendi rotaları
  // ÖNCE gelir (Playwright son kaydedileni önce dener: bunlar onceRota'dan önce kaydedilir).
  const prova = process.env.KURAL_PROVASI === "1";
  if (prova) {
    if (!stkAyar) stkAyar = { id: "tekil", aktif: true, cari_aktif: true, alt_aktif: true, kasa_aktif: true, liste_aktif: true, liste_tablolari: ["fis_defteri"], fis_aktif: false };
    // Kancanın kendi sınaması: PROVA_FISSIZ=1 → fiş defteri KURULMAMIŞ v2 sunucu (eski yol çalışmalı ve kayda düşmeli).
    if (process.env.PROVA_FISSIZ === "1") { stkAyar = { ...stkAyar }; delete stkAyar.fis_aktif; }
    await sayfa.addInitScript(() => { window.__eskiYolKaydi = []; });
    // AĞ DENETİMİ (4 Kasım, iki koruma öncesi): uygulamanın kendi kaydına (eskiYolKaydi) ek olarak AĞA ÇIKAN her yazma isteği
    // kaydedilir — sürüm kapısı her yazmada `x-atolye-surum` ister (yoksa / eskiyse AT001), fiş kuralları hareket tablolarına
    // doğrudan yazmayı ve köprüden satır taşıyan yazmayı reddeder. Kahin kural-provasi.js'de: başlıksız / yanlış sürümlü yazma 0,
    // doğrudan hareket tablosu yazması 0, satır taşıyan köprü isteği 0. Edge Function çağrıları ayrı sayılır (servis rolüyle
    // yazar, kapı onları denetlemez).
    const agKaydi = [];
    sayfa.on("request", (q) => {
      const m = q.method(); const u = q.url();
      if (!/\/(rest|functions)\/v1\//.test(u) || /^(GET|HEAD|OPTIONS)$/.test(m)) return;
      const yol = u.replace(/^.*?\/(rest|functions)\/v1\//, "$1/").replace(/\?.*$/, "");
      let govde = ""; try { govde = q.postData() || ""; } catch (e) { /* gövdesiz */ }
      agKaydi.push({ ag: true, m, yol, surum: q.headers()["x-atolye-surum"] || null,
        satirli: /rpc\/(stk_yaz|car_yaz|kas_yaz|fis_yaz)$/.test(yol) && /"(satirlar|hareketler|iptal|hareketIptal)":\[(\{|")/.test(govde) });
    });
    let sira = 0;
    await sayfa.route("**/rest/v1/rpc/fis_kes**", (r) => {
      const p = (JSON.parse(r.request().postData() || "{}").p) || {};
      sira += 1;
      const no = `${(p.fis && p.fis.onek) || "PRV"}-261031${String(sira).padStart(3, "0")}`;
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ fisNo: no, bagliFisNo: p.bagli ? `${(p.bagli.fis && p.bagli.fis.onek) || "PRV"}-261031${String(sira).padStart(3, "0")}B` : null, zatenVar: false }) });
    });
    await sayfa.route("**/rest/v1/rpc/fis_iptal**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ fisNo: ((JSON.parse(r.request().postData() || "{}").p) || {}).no, zatenIptal: false }) }));
    for (const ad of ["fis_bag_coz", "stk_renk_tasi", "fis_iptal_toplu"]) await sayfa.route(`**/rest/v1/rpc/${ad}**`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await sayfa.route("**/rest/v1/rpc/fis_bilgi**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ fisNo: ((JSON.parse(r.request().postData() || "{}").p) || {}).no }) }));
    const mh = tohum["muhasebe:data"];
    if (mh) await sayfa.route("**/rest/v1/muhasebe?**", (r) => (r.request().method() === "GET"
      ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ id: "tekil", veri: JSON.parse(mh) }]) }) : r.fallback()));
    const kapat = tarayici.close.bind(tarayici);
    tarayici.close = async () => {
      try {
        const kayit = await sayfa.evaluate(() => window.__eskiYolKaydi || []);
        const dizin = process.env.PROVA_DIZIN || "/tmp/kural-provasi";
        fs.mkdirSync(dizin, { recursive: true });
        const ad = path.basename(process.argv[1] || "senaryo", ".js");
        const hepsi = [...kayit, ...agKaydi];
        fs.appendFileSync(path.join(dizin, `${ad}.jsonl`), hepsi.map((k) => JSON.stringify(k)).join("\n") + (hepsi.length ? "\n" : ""));
      } catch (e) { /* sayfa kapanmış */ }
      return kapat();
    };
  }
  // REÇETE PAKETİ SÜRÜMÜ (v1.744.60, 030 `recetePaketiDenetle`): sahte sunucu paketin kurulu olduğu sunucuyu taklit eder (gerçek köprü kullanan
  // sınamalarda bu rota köprüden ÖNCE kaydedildiği için istek gerçek veritabanına gider).
  await sayfa.route("**/rest/v1/rpc/rct_surum**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "9" }));
  // PLAN KAYDI PAKETİ (v1.744.221, 174 uretim_planla / uretim_plan_geri_al): bulut açıkken planlama ve plan geri alma YALNIZ bu tek işlemli
  // yoldan kaydedilir (paket yoksa iş durur). Ağsız senaryolar planlama akışını ölçer — sunucu kurallarını değil (onlar gerçek PostgreSQL'de:
  // inceleme/plan-kaydi-sina.js, ekran: inceleme/plan-kaydi-ekran.js) — bu yüzden sahte sunucu paketin KABUL yanıtını verir: numara, yerel
  // kuralla aynı biçimde noTaban + 1, + 2 … (yer tutucu sırasıyla). Gerçek köprü kullanan sınamalarda köprü bu rotadan SONRA kaydedilir, önce o denenir.
  await sayfa.route("**/rest/v1/rpc/uretim_planla**", (r) => {
    const p = (JSON.parse(r.request().postData() || "{}").p) || {};
    const yerler = [...new Set((JSON.stringify(p.uretim || []).match(/«URT\d+»/g) || []))].sort((a, b) => Number(a.slice(4, -1)) - Number(b.slice(4, -1)));
    const taban = Number(p.noTaban) || 0;
    const numaralar = Object.fromEntries(yerler.map((y, i) => [y, String(taban + i + 1)]));
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ zatenVar: false, numaralar, uretimIdler: (p.uretim || []).map((u) => u.id),
      kalemler: (p.kalemSatirlari || []).map((k) => ({ id: k.id, karsilanan: Number(k.karsilanan) || 0 })) }) });
  });
  // SATIN ALMA PLAN KAYDI (v1.744.949, M7b2b satinalma_planla): 949'dan beri bulut açıkken satın alma planlaması da YALNIZ tek sunucu işleminden
  // kaydedilir. Bu sahte yanıt eksikti — ağsız senaryoda alış isteği bağlantısız kalıyor, "sonuç BİLİNMİYOR" iletisiyle hiç alış oluşmuyordu
  // (toplu-planlama 949'dan beri FARKLI; 17 Aralık tam regresyonunda bulundu, 948 AYNI / 949 FARKLI ile ayrıldı). Sunucu kuralları burada
  // ölçülmez (gerçek PostgreSQL: temiz-kurulum/satinalma-planla.js, ekran: inceleme/k21 …) — yalnız KABUL yanıtı: "«ALSn»" → "ALS-<noTaban + n>".
  await sayfa.route("**/rest/v1/rpc/satinalma_planla**", (r) => {
    const p = (JSON.parse(r.request().postData() || "{}").p) || {};
    const taban = Number(p.noTaban) || 0;
    const numaralar = Object.fromEntries((p.alislar || []).map((a, i) => [a.yer, `ALS-${taban + i + 1}`]));
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ zatenVar: false, numaralar, alisIdler: (p.alislar || []).map((a) => a.id),
      kalemler: (p.kalemler || []).map((k) => ({ id: k.id, miktar: k.miktar })) }) });
  });
  await sayfa.route("**/rest/v1/rpc/uretim_plan_geri_al**", (r) => {
    const p = (JSON.parse(r.request().postData() || "{}").p) || {};
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ silindi: true, zatenVar: false, uretimNo: p.uretimNo || null, rezSilinen: [], fisler: [],
      kalemler: (p.kalemSatirlari || []).map((k) => ({ id: k.id, karsilanan: Number(k.karsilanan) || 0 })) }) });
  });
  // YENİ STOK MODELİ (stk2_*, Aralık — A5 satış sevki): sahte sunucu Model 2'yi bilmez; gerçek sunucuda kurulmamış model 404 döner.
  // İstek düşerse istemci "okunamadı → DUR" kuralını uygular (sipariş kapatma durur, satış kalemi kip okuması "hata" olur) —
  // bu doğru üretim davranışı, sahte ortamın yan etkisi değil; bu yüzden sahte ortam "kurulu değil" yanıtını verir.
  // onceRota'dan ÖNCE kaydedilir: gerçek PG köprüsü (ekran/ortak-ekran.js) onceRota'da bağlanır ve Model 2'yi gerçekten yanıtlar.
  await sayfa.route("**/rest/v1/stk2_**", (r) => r.fulfill({ status: 404, contentType: "application/json",
    body: JSON.stringify({ code: "PGRST205", message: "Could not find the table in the schema cache" }) }));
  if (onceRota) await onceRota(sayfa);
  // v2 AYAR SATIRI (v1.730.1, 045 `v2AyarlariniOku`): gerçek Supabase'de `stk_ayar` ya vardır ya 404 döner (v2 kurulmamış). Sahte
  // sunucu bilmiyorsa "kurulmamış" yanıtı verilir — istek düşerse uygulama ayarı "bilinmiyor" sayıp bütün yazmaları bekletirdi.
  // onceRota'dan SONRA kaydedilir: Playwright son kaydedilen rotayı önce dener.
  // `stkAyar` (v1.732.0): v2 / fiş defteri kurulu bir sunucuyu taklit eden senaryo ayar satırını verir.
  // `stkAyarHata` (v1.742.3): sunucu ayarı OKUNAMIYOR (ağ hatası) — uygulama "ayar bilinmiyor" durumunda kalır.
  // `stkAyar` İŞLEV olabilir (6 Aralık, yayın öncesi madde 1): gerçek PG köprüsüyle açılan ekran (ekran/ortak-ekran.js) satırı HER
  // istekte veritabanından okur. Önce açılıştaki anlık görüntü dönüyordu — oturum açıkken 178 kurulup geri alınınca uygulamanın
  // `rezKorumaKuruluMu` okuması bayat değeri görüyordu (G5 / G7 yanlış sonuç; gerçek sunucuda bu okuma canlıdır).
  await sayfa.route("**/rest/v1/stk_ayar**", async (r) => (stkAyarHata ? r.abort() : stkAyar
    ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([typeof stkAyar === "function" ? await stkAyar() : stkAyar]) })
    : r.fulfill({ status: 404, contentType: "application/json",
      body: JSON.stringify({ code: "PGRST205", message: "Could not find the table 'public.stk_ayar' in the schema cache" }) })));
  // HTTPS KÖKENİ (17 Kasım, v1.744.24): `adres` TEST_KOK altındaysa test.html bu adresten sunulur. file:// kökeninde
  // Chromium, taze tarayıcının İLK belgesinin yerel depo yazmalarını (belge başında init script yazmışsa) gezinmede bazen
  // tümüyle düşürüyor — uygulamasız yeniden üretim: file:// + init yazması 55 koşuda 9 kayıp, https'te 110'da 0. Yeniden
  // yükleme içeren senaryolar (firma değiştirme) bu yüzden file://'da oynaktı; gerçek uygulama https'ten açılıyor.
  if (adres && adres.startsWith(TEST_KOK)) {
    const html = process.env.TEST_HTML || path.join(__dirname, "test.html");
    await sayfa.route((u) => u.href.startsWith(TEST_KOK + "test.html"), (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", path: html }));
  }
  // HTML yolu değiştirilebilir: refaktör ÖNCESİ ve SONRASI paketleri aynı senaryoyla karşılaştırmak için.
  await sayfa.goto(adres || ("file://" + (process.env.TEST_HTML || path.join(__dirname, "test.html"))));
  await sayfa.evaluate(() => {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok"));
    kok.render(window.__React.createElement(window.__App));
  });
  // AÇILIŞIN BİTMESİNİ BEKLE (v1.560.0): senaryolar açılıştan sonra SABİT süre (2–2,5 sn) bekliyordu. Bulut
  // denemelerinin düşme süresi ortama göre oynayınca (aynı paket bir koşuda 2 sn, öbüründe 3 sn) "Yükleniyor…"
  // hâlâ ekrandayken menüye tıklanıp senaryo yanlış yere gidiyordu. Yükleme ekranını ölçen senaryo `yuklemeyiBekle: false`.
  if (yuklemeyiBekle) {
    // BOŞ SAYFA "YÜKLENDİ" SAYILMAZ (5 Aralık, v1.744.179): tek sekme kapısı (099) kilidi sorarken birkaç ms hiçbir şey çizmez; "Yükleniyor"
    // yazmayan boş gövde bu koşulu hemen sağlıyor, senaryo uygulama çizilmeden menüye tıklıyordu (cari-ozel-tip 179'da ~4'te 1 düşüyordu,
    // 124'te 10'da 0; düşen koşularda tıklama anında "Cari Ekle" düğmesi henüz yoktu). Gövdede metin olması da beklenir.
    await sayfa.waitForFunction(() => document.body && document.body.innerText.trim().length > 0 && !document.body.innerText.includes("Yükleniyor"), null, { timeout: 20000 }).catch(() => {});
  }
  return { tarayici, sayfa };
}

// Depodaki bir anahtarı JSON olarak okur — testin "sonuç" tarafı budur.
const depoOku = (sayfa, anahtar) => sayfa.evaluate((a) => {
  const d = window.__depo[a];
  return d === undefined ? null : JSON.parse(d);
}, anahtar);

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

// MODÜL AÇ (v1.449.0): yan menü kalktı, modüller üst menünün AÇILIR listelerinde. Liste kapalıyken
// düğme görünmez ama DOM'da (`data-nav`); testler modüle adıyla doğrudan gidiyor, menüyü açıp
// kapatmak senaryonun konusu değil.
const modulAc = async (sayfa, ad) => {
  const bulundu = await sayfa.evaluate((a) => {
    const b = document.querySelector(`[data-nav="${a}"]`);
    if (b) b.click();
    return !!b;
  }, ad);
  if (bulundu) return;
  // ÖDEME & TAHSİLAT ALANI (v1.645.11): Kasa & Banka ve Çek & Senet menüden kalktı, alanın sekme şeridinden açılır.
  const alanSekmesi = { "Kasa & Banka": "muhasebe", "Çek & Senet": "cekler" }[ad];
  if (alanSekmesi) {
    await sayfa.evaluate(() => { const b = document.querySelector('[data-nav="Ödeme & Tahsilat"]'); if (b) b.click(); });
    await sayfa.waitForSelector(`[data-odeme-alani-sekme="${alanSekmesi}"]`, { state: "visible", timeout: 5000 }).catch(() => {});
    const tamam = await sayfa.evaluate((t) => {
      const b = [...document.querySelectorAll(`[data-odeme-alani-sekme="${t}"]`)].find((x) => x.getBoundingClientRect().width > 0);
      if (b) b.click();
      return !!b;
    }, alanSekmesi);
    if (tamam) return;
  }
  throw new Error(`Menüde "${ad}" yok`);
};

// CARİ SEÇ (v1.620.0): sipariş formundaki müşteri/tedarikçi kutusu artık aramalı (CariSecici). Kutuya yazıp öneriye
// dokunur. `kok`: birden çok form açıksa daraltmak için seçici (varsayılan: görünen ilk kutu).
// `alan` (v1.622.0): fiş / kasa / çek formlarındaki kutuların veri adı (data-fis-cari, data-kasa-cari, data-cek-cari).
const cariSec = async (sayfa, unvan, kok = "", alan = "data-siparis-cari") => {
  const kutu = sayfa.locator(`${kok} input[${alan}]:visible`).first();
  await kutu.click();
  await kutu.fill(unvan);
  await sayfa.waitForTimeout(150);
  await sayfa.locator(`[data-cari-secenek="${unvan}"]`).first().dispatchEvent("mousedown");
  await sayfa.waitForTimeout(200);
};

// BEKLEYEN DEMETİN SAHİBİ (1.744.926, 049): tohumlanan bekleyen defter, sahip etiketi olmadan "sahipsiz" sayılır ve gönderilmez (eski
// kayıt otomatik sahiplenilmez). Bekleyeni "bu cihazın bu kullanıcısı yazdı" diye kuran senaryo etiketi de tohumlar. Senaryo firması
// (yukarıdaki firma:secim) ve oturum kullanıcısı: jeton yoksa "oturumsuz", sınama jetonu JWT değilse e-posta (158 stk2OturumKullanicisi).
const SENARYO_FIRMA = "mqdgucoomgqcvhvgixbl";
function bekleyenSahipEtiketi(kullanici = "oturumsuz") {
  return { anahtar: `bekleyen:sahip@${SENARYO_FIRMA}`, deger: JSON.stringify({ firma: SENARYO_FIRMA, kullanici, zaman: "2026-12-16T00:00:00.000Z" }) };
}
module.exports = { bekleyenSahipEtiketi, SENARYO_FIRMA, uygulamaAc, depoOku, bekle, modulAc, cariSec, TEST_KOK, disIstekKapisi, disIstekler, TARAYICI_KORUMA };

// SAĞ TIK MENÜSÜ (v1.636.0): `secici`ye sağ tık olayı gönderir (öğe başka bir katmanın altında kalsa da React işleyicisi
// çalışır), ardından menüden `oge`yi (data-sag-tik) seçer. Menü açılmazsa ya da öğe yoksa false döner.
async function sagTikAc(sayfa, secici) {
  if (await sayfa.locator("[data-sag-tik-menusu]").count()) { await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(150); }
  return sayfa.evaluate((sec) => {
    const el = [...document.querySelectorAll(sec)].find((x) => x.getBoundingClientRect().width > 0) || document.querySelector(sec);
    if (!el) return false;
    const b = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: b.left + Math.min(20, b.width / 2), clientY: b.top + Math.min(10, b.height / 2) }));
    return true;
  }, secici);
}
async function sagTikSec(sayfa, secici, oge) {
  // Açık kalmış eski menü varsa önce kapanır (yoksa onun öğesi seçilirdi).
  if (await sayfa.locator("[data-sag-tik-menusu]").count()) { await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(150); }
  if (!(await sagTikAc(sayfa, secici))) return false;
  await sayfa.waitForTimeout(250);
  const o = sayfa.locator(`[data-sag-tik-menusu] [data-sag-tik="${oge}"]`).last();
  if (!(await o.count()) || (await o.isDisabled())) { await sayfa.keyboard.press("Escape"); return false; }
  await o.click();
  await sayfa.waitForTimeout(300);
  return true;
}
module.exports.sagTikAc = sagTikAc;
module.exports.sagTikSec = sagTikSec;
// YENİ HAMMADDE FORMU (v1.744.116): renk kullanımı zorunlu seçim; ölçüsüz için "beden/ölçü yok" işareti. Form mamulse (seçim yok) hiçbir
// şey yapmaz. Matris Oluştur'dan ÖNCE çağrılır (Renksiz seçimi seçili renkleri ve matrisi sıfırlar).
async function hammaddeYapiSec(sayfa, renk, olcusuz) {
  await sayfa.evaluate(({ renk, olcusuz }) => {
    const b = [...document.querySelectorAll(`[data-renk-kullanimi-secenek="${renk}"]`)].find((x) => x.getBoundingClientRect().width > 0);
    if (b) b.click();
    if (olcusuz) {
      const c = [...document.querySelectorAll('input[type="checkbox"]')].find((x) => /beden\/ölçü yok/.test((x.parentElement || {}).textContent || ""));
      if (c && !c.checked) c.click();
    }
  }, { renk, olcusuz });
  await sayfa.waitForTimeout(250);
}
module.exports.hammaddeYapiSec = hammaddeYapiSec;

// ARAMALI AÇILIR LİSTE (v1.744.342, 005 `AramaliAcilirListe`): reçetedeki renk eşleştirme, "Hepsi →", şablon ve "Başka stoktan
// reçete çek" listeleri artık <select> değil — kutuya dokunulur, (verilmişse) listenin içindeki arama kutusuna yazılır ve seçeneğe
// dokunulur; gerçek kullanıcı yolu. `secici` kutunun CSS seçicisi (ör. `[data-recete-kopya-kaynak]`), `deger` seçeneğin değeri.
// Seçenek yoksa (yazı süzdüyse ya da liste yanlışsa) 4 sn içinde hata verir: sessizce seçilmemiş geçmesin.
async function aramaliListeSec(sayfa, secici, deger, yazi) {
  await sayfa.locator(secici).first().click();
  await sayfa.waitForTimeout(150);
  if (yazi != null) { await sayfa.locator("[data-aramali-liste-ara]").fill(yazi); await sayfa.waitForTimeout(150); }
  await sayfa.locator(`[data-aramali-liste] [data-aramali-liste-secenek="${String(deger).replace(/"/g, '\\"')}"]`).first().click({ timeout: 4000 });
  await sayfa.waitForTimeout(150);
}
module.exports.aramaliListeSec = aramaliListeSec;
// Bağımsız Stok Girişi / Çıkışı ürünü (v1.744.370): açılır liste yerine aramalı ürün seçici (005). Kimlikle seçer: kutuya
// tıklanınca liste açılır (aramasız ilk 40 ürün), `ad` verilirse önce yazılır (40'tan fazla üründe).
async function stokGirisUrunSec(sayfa, urunId, ad) {
  const kutu = sayfa.locator("[data-stok-giris-urun]").first();
  await kutu.click();
  if (ad) await kutu.fill(ad);
  await sayfa.waitForTimeout(150);
  await sayfa.locator(`[data-urun-oneri-id="${String(urunId).replace(/"/g, '\\"')}"]`).first().click({ timeout: 4000 });
  await sayfa.waitForTimeout(150);
}
module.exports.stokGirisUrunSec = stokGirisUrunSec;
