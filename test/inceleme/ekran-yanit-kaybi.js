#!/usr/bin/env node
// İNCELEME · ESKİ YOL TESLİMİNDE YANIT KAYBI (sunucu işledi, istemci yanıtı alamadı).
//   D · K1 teslimi: ilk "PATCH urunler" sunucuda işlenir, yanıt bağlantı sıfırlamasıyla kaybolur (bir kez).
//       İstemci aynı PATCH'i yeniden dener (030 supabaseIstek) → sürüm koşulu tutmaz → "çakışma".
//       Ölçülen: barkod iletisi, sunucu durumu, yerel durum, defterler; 30 sn bekleme (yoklama) sonrası; ardından K3 normal teslim.
//   E · K3 yerine K2'yi kullanmayız (reçete); E ayrı sayfada K3 teslimi: alt kayıt RPC'lerinin (fis_yaz / stk_yaz / car_yaz / alt_yaz)
//       HER yanıtı kaybolur (sunucu işler). Beklenen: "Cihazda bekliyor"; ağ düzelince yeniden gönderim çift kayıt üretmez.
//   F · alt kayıt RPC'si düşerken sayfa yenilenir (yerel depo yenilemede korunur — gerçek uygulamada IndexedDB).
//   G · defterde İLGİSİZ eski inceleme kaydı varken teslim (sonuç yalnız bu işlemin kayıtlarına bağlı mı).
//   H · iş alma bekliyorken yenileme + aynı kodun yeniden okutulması (kendiliğinden teslim başlamamalı).
//   I · İKİ CİHAZ (B2): B cihazı K1'i teslim eder; A cihazı bayat (değişiklik sayacı dondurulmuş: yoklama B'yi görmez) K1'i okutur →
//       gerçek çakışma. A üç kez daha okutur: sunucu B'nin teslimiyle kalmalı (çift teslim / çift hareket yok). Sonra A'nın yoklaması açılır;
//       en son A başka bir işi (K3) teslim eder: A'da kalan gizli fark o yazmaya binerse K1'e ikinci hareket yazılır (I6).
//   KESİNTİ NOKTALARI (5 Aralık, kullanıcı: "son düzeltmeyi şu kesinti noktalarında doğrula"):
//   K · ana satırlar sunucuya yazıldı, alt kayıt RPC'leri yanıtsız asılı (sunucuya hiç ulaşmadı) → TARAYICI KAPATILIR (hata işleyicisi
//       çalışmaz). Aynı cihazda yeniden açılış: localStorage + yerel depo (IndexedDB yerine __depo) kapanış anındaki hâliyle geri konur.
//       Beklenen: işlem eksiksiz VE yalnız bir kez tamamlanır. KB: ilk alt kayıt RPC'si sunucuda işlenir, kalanlar asılı (kısmi).
//   J · K1 teslimi: "PATCH uretim" sunucuda işlenir, yanıt kaybolur; yanıt dönmeden B cihazı aynı satırı değiştirir (not + kendi yazım
//       kimliği, sürüm +1). Beklenen: bizim teslimimiz geri alınmaz (hareketler yazılır), B'nin notu ezilmez.
//   L · bir alt kayıt (K1'in stok hareketi) sunucu kuralıyla KALICI reddedilir (KR901, test tetikleyicisi). Beklenen: öteki parçalar
//       yazılmış olsa da "kaydedildi" denmez; eksik işlem görünür (inceleme şeridi) ve çözülebilir kalır.
//   ÇOK SEKME (5 Aralık, kullanıcı: "çok sekmede aynı bekleyen işlemin iki kez gönderilmesini ve aynı üretime iki sekmeden işlem yapılmasını
//   hedefli testle doğrula"). İkinci sekme AYNI tarayıcı bağlamında açılır: localStorage ve yerel depo (gerçekte IndexedDB; burada
//   bağlama bağlı ortak depo) iki sekmede ORTAK — gerçek uygulamadaki gibi. Seçim virgülle: Ç1,Ç2,Ç3,Ç4.
//   Ç1 · A sekmesi teslim eder, ana satır (PATCH uretim) ağ yokken düşer → bekleyen; B sekmesi açılır; ağ gelince iki sekme de aynı bekleyeni
//        görür. Beklenen: ana satır bir kez işlenir, çakışma / inceleme / çift hareket yok.
//   Ç2 · A ve B aynı işi (K1) AYNI ANDA okutur; ardından K3'ü A okutur, B hemen (ekranı bayatken) okutur. Beklenen: her iş için tek fiş,
//        tek hareket takımı; ikinci sekme "kaydedilmedi" görür.
//   Ç3 · A'nın ana satırı yoldayken (asılı) B başka bir işi teslim eder (B'nin üretim yazması başarılı) → iki sekme kapanır → yeniden açılış.
//        Beklenen: A'nın ana satırı açılışta tamamlanır (B'nin temizliği A'nın ön kaydını silmemeli).
//   Ç4 · M kesintisi (fis_kes işlendi, ana satır asılı, kapanış) + kapalıyken BAŞKA CİHAZ aynı üretim satırını değiştirir (not, sürüm +1).
//        Beklenen: açılıştaki düzeltme B'nin değişikliğini ezmez; üretim durumu yine tamamlanır ya da eksik olduğu açıkça görünür.
// Koşu: ISTEMCI_DIZIN=<ağaç> KOPRU_PG=<pg> NODE_PATH=... PW_CHROMIUM=... node yanit-kaybi.js [D|E|DE]
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const ISTEMCI = process.env.ISTEMCI_DIZIN;
const { ekranAc, toastlar, O, yenile, girisYap } = require(path.join(ISTEMCI, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const SABLON = "b17_156", DB = process.env.EKRAN_DB || "inc_yk_b17";
const SECIM = process.argv[2] || "DE";
const SECIMLER = SECIM.split(",");
const pw = require("playwright");
// Ortak yerel depo (çok sekme): bağlam ömrü boyunca — tarayıcı kapanıp açılınca da durur (gerçekte IndexedDB diskte).
const ORTAK_DEPO = {};
// İZ KİPİ (IZ=1): her yazma isteğinin hedefi (id + surum koşulu) ve gövdedeki kayıt kimlikleri yazılır — B1'in kimlikli açıklaması (170).
const IZ = process.env.IZ === "1";
const kimlikOzeti = (q) => { const u = decodeURIComponent(q.url().replace(/^.*\/rest\/v1\//, "")); let g = ""; try { g = q.postData() || ""; } catch (e) { /* gövdesiz */ }
  const hedef = (u.match(/id=eq\.([^&]+)/) || [])[1]; const sur = (u.match(/surum=eq\.(\d+)/) || [])[1];
  const ids = [...new Set([...g.matchAll(/"id":"([^"]+)"/g)].map((m) => m[1]))]; const yeniSurum = (g.match(/"surum":(\d+)/) || [])[1];
  return `${q.method()} ${u.replace(/\?.*$/, "")}${hedef ? ` hedef=${hedef}` : ""}${sur ? ` koşul surum=${sur}` : ""}${yeniSurum ? ` yeni surum=${yeniSurum}` : ""}${ids.length ? ` kayıtlar=[${ids.slice(0, 12).join(",")}${ids.length > 12 ? ",…" : ""}]` : ""}`; };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
// FISYOLU=1: fiş defteri KURULU sunucu (teslim fis_kes ile tek işlemde; ana satır sonra) — canlı fiş defteri kuruluysa bu yol çalışır.
const FISYOLU = process.env.FISYOLU === "1";
process.env.KURAL_PROVASI = "1"; if (!FISYOLU) process.env.PROVA_FISSIZ = "1"; else delete process.env.PROVA_FISSIZ; process.env.PROVA_DIZIN = require("os").tmpdir() + "/inc-yk-prova";

(async () => {
  execFileSync("node", [path.join(ISTEMCI, "test/inceleme/ekran-tuketim-hassasiyet.js")], { env: { ...process.env, EKRAN_ASAMA: "hazirla", EKRAN_SABLON: SABLON, EKRAN_DB: DB }, stdio: "pipe" });
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("update public.cariler set barkod_kodu = 'PRS-T' where id = 'th-usta'");
  // Reçete Kesim dışına: tüketim yok (eski yolun sunucuda kabul edilen biçimi; ekran-eski-yol-bekleyen B/C ile aynı).
  await c.query(`update public.urunler set recete = (select jsonb_agg(jsonb_set(r, '{proses}', '"Yok"')) from jsonb_array_elements(recete) r) where id = 'ekr-bot'`);
  const sayi = async (no) => (await c.query(`select
      (select count(*) from public.uretim_atamalari where uretim_id = $1 and coalesce(tamamlandi_mi, false))::int teslim,
      (select count(*) from public.stk_hareket where uretim_id = $1 and not coalesce(iptal, false))::int stok_hareket,
      (select count(*) from public.car_hareket where uretim_id = $1 and not coalesce(iptal, false))::int iscilik,
      (select asama || '/' || stoga_eklendi_mi::text || '/' || coalesce(proses_ilerleme->0->>'tamamlandiMi','-') from public.uretim where id = $1) ana_satir,
      (select surum from public.urunler where id = 'ekr-bot')::int bot_surum,
      (select count(*) from public.uretim_atamalari where uretim_id = $1)::int atama_toplam`, [`th-${no.toLowerCase()}`])).rows[0];

  const oturum = async (geriYukle = null, sec = {}) => {
    const durum = { kayipPatchUrun: 0, kayipRpc: false, dusRpc: false, dusHepsi: false, dondurSayac: false, sayacGovde: null, yazma: [],
      asiliRpc: false, asiliGec: 0, asiliDesen: /^POST .*\/rest\/v1\/rpc\/(fis_yaz|stk_yaz|car_yaz|alt_yaz)/, kayipPatchUretim: 0, araYazma: null, dusDesen: null };
    // İKİNCİ SEKME: uygulamaAc yeni tarayıcı yerine VERİLEN bağlamda yeni sayfa açsın (bütün ilk betikler ve rotalar aynen kurulur).
    const asilLaunch = pw.chromium.launch;
    // Birinci sekme de çok sayfalı bağlamda açılır (browser.newPage'in bağlamı ikinci sayfaya izin vermez).
    if (sec.baglam) pw.chromium.launch = async () => ({ newPage: () => sec.baglam.newPage(), close: async () => {} });
    else if (sec.ortak) pw.chromium.launch = async (...x) => { const t = await asilLaunch.apply(pw.chromium, x);
      return { newPage: async (o) => (await t.newContext(o)).newPage(), close: () => t.close() }; };
    let a;
    // sade oturumlar (ara proses Ç5–Ç8) https kökeninde açılır: "Yerel hâli bırak" yeniden yüklemesinden sonra onarım listesi
    // ölçülüyor ve file:// kökeninde Chromium o yüklemede yerel depoyu silebiliyordu (Ç7c izi: yalnız oturum + firma kaldı).
    try { a = await ekranAc(DB, { adres: sec.sade ? O.TEST_KOK + "test.html" : null, mudahale: async (s, k) => {
      await s.addInitScript(() => { window.__TANI_AC = true; });
      // IZ_ONARIM=1: onarım listesinin her yazma / silmesi yığın iziyle konsola (hangi kod yolu sildi?).
      if (process.env.IZ_ONARIM === "1") { await s.addInitScript(() => { const sY = Storage.prototype.setItem, sS = Storage.prototype.removeItem;
        Storage.prototype.setItem = function (k, v) { if (k === "bekleyen:anaSatirOnarim") console.log("[ONARIM set] " + String(v).length + " " + (new Error().stack || "").split("\n").slice(2, 7).join(" | ")); return sY.call(this, k, v); };
        Storage.prototype.removeItem = function (k) { if (k === "bekleyen:anaSatirOnarim") console.log("[ONARIM sil] " + (new Error().stack || "").split("\n").slice(2, 9).join(" | ")); return sS.call(this, k); }; });
        s.on("console", (m) => { if (/\[ONARIM/.test(m.text())) console.log("  " + m.text().slice(0, 900)); }); }
      // ORTAK YEREL DEPO: window.storage bağlama bağlı tek depoya gider (iki sekme aynı veriyi görür; kapanıp açılınca durur).
      if (sec.ortak) {
        const ctx = s.context();
        if (!ctx.__ortakBagli) { ctx.__ortakBagli = true; await ctx.exposeBinding("__ortakDepoIslem", (_k, op, an, d) => {
          if (op === "get") return an in ORTAK_DEPO ? ORTAK_DEPO[an] : null;
          if (op === "set") { ORTAK_DEPO[an] = String(d); return true; }
          if (op === "del") { delete ORTAK_DEPO[an]; return true; }
          return Object.keys(ORTAK_DEPO).filter((x) => x.startsWith(an || "")); }); }
        await s.addInitScript(() => { const f = (...x) => window.__ortakDepoIslem(...x);
          window.storage = {
            async get(an) { const v = await f("get", an); if (v === null) throw new Error("bulunamadı: " + an); return { key: an, value: v, shared: true }; },
            async set(an, d) { await f("set", an, String(d)); return { key: an, value: String(d), shared: true }; },
            async delete(an) { await f("del", an); return { key: an, deleted: true, shared: true }; },
            async list(on = "") { return { keys: await f("list", on), prefix: on, shared: true }; } }; });
      }
      // K: kapanan tarayıcının kalıcı depoları (localStorage + IndexedDB yerine __depo) yeni açılışa YALNIZ BİR KEZ geri konur.
      if (geriYukle) await s.addInitScript((g) => { if (sessionStorage.getItem("__geriYuklendi")) return; sessionStorage.setItem("__geriYuklendi", "1");
        for (const [k, v] of Object.entries(g.ls)) if (k !== "atolye:oturum") localStorage.setItem(k, v);
        sessionStorage.setItem("__depoYedek", JSON.stringify(g.depo)); }, geriYukle);
      // Yerel depo yenilemede kalıcı (gerçek uygulamada IndexedDB) — ekran-eski-yol-bekleyen ile aynı düzen.
      await s.addInitScript(() => { const y = sessionStorage.getItem("__depoYedek"); if (!y) return; const ek = JSON.parse(y);
        if (window.__depo) { Object.assign(window.__depo, ek); return; }
        let d; Object.defineProperty(window, "__depo", { configurable: true, get() { return d; }, set(v) { d = v; if (v) Object.assign(v, ek); } }); });
      await s.route(/\/rest\/v1\//, async (r) => { const q = r.request();
        if (IZ && q.method() !== "GET" && q.method() !== "HEAD" && !/gunluk|site_kayit/.test(q.url())) durum.yazma.push(`→ ${kimlikOzeti(q)}`);
        if (durum.kayipPatchUrun > 0 && q.method() === "PATCH" && /\/rest\/v1\/urunler\?/.test(q.url())) {
          durum.kayipPatchUrun -= 1;
          const y = await k.__yanitla(q);
          durum.yazma.push(`[YANIT KAYBI] PATCH urunler sunucuda ${y.status} ${kisa(y.body, 80)}`);
          return r.abort("connectionreset"); }
        // K: alt kayıt RPC'si asılı kalır (yanıt hiç dönmez; sunucuya iletilmez). asiliGec: ilk N tanesi sunucuya iletilir (KB).
        if (durum.asiliRpc && durum.asiliDesen.test(`${q.method()} ${q.url()}`)) {
          if (durum.asiliGec > 0) { durum.asiliGec -= 1; const y = await k.__yanitla(q); durum.yazma.push(`[İLETİLDİ] ${q.url().replace(/^.*\/rest\/v1\//, "")} ${y.status}`);
            return r.fulfill({ status: y.status, headers: y.headers, body: y.body }); }
          durum.yazma.push(`[ASILI] ${q.url().replace(/^.*\/rest\/v1\//, "")}`); return new Promise(() => {}); }
        // J: PATCH uretim sunucuda işlenir, yanıt dönmeden ARA YAZMA (B cihazı) çalışır, sonra bağlantı sıfırlanır.
        if (durum.kayipPatchUretim > 0 && q.method() === "PATCH" && /\/rest\/v1\/uretim\?/.test(q.url())) {
          durum.kayipPatchUretim -= 1;
          const y = await k.__yanitla(q);
          durum.yazma.push(`[YANIT KAYBI] PATCH uretim sunucuda ${y.status} ${kisa(y.body, 60)}`);
          if (durum.araYazma) { const m = await durum.araYazma(); durum.yazma.push(`[B CİHAZI] ${m}`); }
          return r.abort("connectionreset"); }
        if (durum.kayipRpc && q.method() === "POST" && /\/rest\/v1\/rpc\/(fis_yaz|stk_yaz|car_yaz|alt_yaz)/.test(q.url())) {
          const y = await k.__yanitla(q);
          durum.yazma.push(`[YANIT KAYBI] ${q.url().replace(/^.*\/rest\/v1\//, "")} sunucuda ${y.status} ${kisa(y.body, 100)}`);
          return r.abort("connectionreset"); }
        // Değişiklik sayacını dondur (I): yoklama hep aynı sayaçları görür → bu cihaz başka cihazın yazmasından habersiz (bayat) kalır.
        if (q.method() === "GET" && /\/rest\/v1\/degisiklik\?/.test(q.url())) {
          if (durum.dondurSayac && durum.sayacGovde) return r.fulfill(durum.sayacGovde);
          if (!durum.dondurSayac) { const y = await k.__yanitla(q); if (y.status === 200) durum.sayacGovde = { status: 200, headers: y.headers, body: y.body };
            return r.fulfill({ status: y.status, headers: y.headers, body: y.body }); } }
        if (durum.dusDesen && durum.dusDesen.test(`${q.method()} ${q.url()}`)) { durum.yazma.push(`[AĞ YOK] ${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")}`); return r.abort("failed"); }
        if (durum.dusHepsi && q.method() !== "GET" && q.method() !== "HEAD" && !/rpc\/rct_surum/.test(q.url())) return r.abort("failed");
        if (durum.dusRpc && q.method() === "POST" && /\/rest\/v1\/rpc\/(fis_yaz|stk_yaz|car_yaz|alt_yaz)/.test(q.url())) return r.abort("failed");
        return r.fallback(); });
    } }); } finally { pw.chromium.launch = asilLaunch; }
    const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    s.on("response", async (y) => { const q = y.request(); if (q.method() === "GET" || q.method() === "HEAD" || !/\/rest\/v1\//.test(q.url()) || /gunluk|site_kayit/.test(q.url())) return;
      let g = ""; if (y.status() >= 400) g = kisa(await y.text().catch(() => ""), 160);
      durum.yazma.push(`${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} ${y.status()}${g ? ` «${g}»` : ""}`); });
    s.on("requestfailed", (q) => { if (/\/rest\/v1\//.test(q.url()) && q.method() !== "GET" && q.method() !== "HEAD" && !/gunluk|site_kayit/.test(q.url())) durum.yazma.push(`${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} DÜŞTÜ`); });
    const yerel = async (no) => s.evaluate((no) => {
      const bek = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"), kay = JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}");
      const g = (window.__TANI && window.__TANI.current) || {};
      const ur = (g.uretim || []).find((u) => u.siparisNo === no || u.takipKodu === no) || {};
      const at = ((ur.prosesIlerleme || [])[0] || {}).atamalar || [];
      const bot = (g.stok || []).find((p) => p.id === "ekr-bot") || {};
      const usta = (g.cariler || []).find((x) => x.id === "th-usta") || {};
      const gk = ([...document.querySelectorAll("div")].find((d) => d.children.length === 0 && / girdi$/.test(d.textContent.trim())) || {}).parentElement;
      const serit = [...document.querySelectorAll("div,span")].filter((d) => d.children.length === 0 && /çakışma|başka bir cihaz|buluta bekliyor|gönderilemedi/i.test(d.textContent)).map((d) => d.textContent.trim()).slice(0, 3);
      return { defter: Object.entries(bek).map(([k, v]) => `${k}${v.inceleme ? ` (İNCELEME ${v.kod || ""})` : ""}`).sort(),
        kayitDefteri: Object.keys(kay).sort(), atamaSayisi: at.length, teslimEdilen: at.filter((x) => x.tamamlandiMi).length,
        mamulHareket: (bot.hareketler || []).filter((h) => h.uretimId === ur.id).length,
        iscilik: (usta.hareketler || []).filter((h) => h.uretimId === ur.id || (h.aciklama || "").includes(no)).length,
        gunluk: gk ? [...gk.children].map((d) => d.textContent.replace(/\s+/g, " ").trim()) : [], serit }; }, no);
    const yaz = async (baslik, nolar) => { console.log(`\n■ ${baslik}`);
      for (const no of nolar) { const y = await yerel(no);
        console.log(`  sunucu ${no}: ${JSON.stringify(await sayi(no))}`);
        console.log(`  yerel ${no}: atama ${y.atamaSayisi} (teslim ${y.teslimEdilen}) · mamul hareketi ${y.mamulHareket} · işçilik ${y.iscilik} · bekleyen defter [${y.defter.join(", ")}] · kayıt defteri [${y.kayitDefteri.join(", ")}]`);
        if (no === nolar[0]) { console.log(`  barkod günlüğü: ${y.gunluk.slice(0, 3).join(" ‖ ") || "—"}`); if (y.serit.length) console.log(`  şerit: ${y.serit.join(" ‖ ")}`); } }
      if (IZ) for (const no of nolar) { const r = await c.query(`select id from public.stk_hareket where uretim_id = $1 order by id`, [`th-${no.toLowerCase()}`]);
        const a = await c.query(`select id, coalesce(tamamlandi_mi,false) t from public.uretim_atamalari where uretim_id = $1 order by id`, [`th-${no.toLowerCase()}`]);
        const ch = await c.query(`select id from public.car_hareket where uretim_id = $1 order by id`, [`th-${no.toLowerCase()}`]);
        const yh = await s.evaluate((no) => { const g = (window.__TANI && window.__TANI.current) || {}; const ur = (g.uretim || []).find((u) => u.siparisNo === no || u.takipKodu === no) || {};
          const bot = (g.stok || []).find((p) => p.id === "ekr-bot") || {}; return (bot.hareketler || []).filter((h) => h.uretimId === ur.id).map((h) => h.id); }, no);
        // Fiş defteri (eski yol: lst_kayit, tablo fis_defteri) — bu üretimin giriş fişi hangi hareketleri gösteriyor (B9).
        const fd = await c.query(`select id, (select string_agg(h->>'hareketId', ',' order by h->>'hareketId') from jsonb_array_elements(coalesce(veri->'kalemler','[]'::jsonb)) h) hids
          from public.lst_kayit where tablo = 'fis_defteri' and not iptal and (id like $1 or veri->>'fisNo' like $1) order by id`, [`${no}-%`]).catch(() => ({ rows: [] }));
        if (fd.rows.length) console.log(`  FİŞ DEFTERİ ${no}: ${fd.rows.map((x) => `${x.id} → [${x.hids || ""}]`).join(" · ")}`);
        console.log(`  KİMLİK ${no}: sunucu stk_hareket [${r.rows.map((x) => x.id).join(",")}] · uretim_atamalari [${a.rows.map((x) => x.id + (x.t ? "✓" : "")).join(",")}] · car_hareket [${ch.rows.map((x) => x.id).join(",")}] · yerel mamul hareketleri [${yh.join(",")}]`); }
      const t = kisa(await toastlar(s), 500); if (t) console.log(`  bildirim: ${t}`);
      console.log(`  yazma istekleri: ${durum.yazma.splice(0).join(" · ") || "yok"}`); };
    const okut = async (kod, bekle = 500) => { const kutu = s.locator('input[title="Barkod"]'); await kutu.fill(kod); await kutu.press("Enter"); await s.waitForTimeout(bekle); };
    // Ortak bağlamda yalnız bu sekme kapanır (tarayıcıyı kapatmak öteki sekmeyi de kapatırdı).
    const kapat = () => (sec.baglam || sec.ortak ? s.close() : a.tarayici.close()).catch(() => {});
    // TEK SEKME KAPISI (1.744.176, 099): ikinci sekme kilit ekranında açılır — arayüz kurulmaz; kilit durumu ve yazma istekleri gözlenir.
    const kilitDurumu = async () => s.evaluate(() => ({ kilit: !!document.querySelector("[data-sekme-kilidi]"),
      metin: ((document.querySelector("[data-sekme-kilidi]") || {}).textContent || "").replace(/\s+/g, " ").slice(0, 90),
      uygulama: !!(window.__TANI && window.__TANI.current && Array.isArray(window.__TANI.current.uretim)) }));
    const barkodKur = async () => { await girisYap(s, "Ali").catch(() => {}); await s.waitForTimeout(12000); await yuklenmeBitti();
      await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500); await okut("PRS-T"); };
    // Ana sayfa "Yükleniyor…" bitmeden menü modülleri açılmaz (1.744.176 açılışı kilit sorusu kadar geç başlar; ilk ölçümde kesik).
    const yuklenmeBitti = async () => { for (let i = 0; i < 60; i++) { if (!(await s.getByText("Yükleniyor…", { exact: false }).count().catch(() => 0))) return; await s.waitForTimeout(500); } };
    if (sec.kilitBekle) return { s, durum, yaz, okut, kapat, kilitDurumu, barkodKur };
    // Ç5 / Ç6 (ara proses): barkod ekranı açılmaz — üretim kartından "İşi Ver" yapılır (giriş ve yükleme beklenir).
    if (sec.sade) { for (let i = 0; i < 4 && (await s.locator('input[type="password"]:visible').count()); i++) { await girisYap(s, "Ali").catch(() => {}); await s.waitForTimeout(5000); }
      await yuklenmeBitti(); return { s, durum, yaz, okut, kapat, kilitDurumu }; }
    // Kapı kilidi bir an geç verirse ekranAc'ın giriş adımı giriş ekranından önce koşmuş olabilir: giriş ekranı görünüyorsa yeniden.
    for (let i = 0; i < 4 && (await s.locator('input[type="password"]:visible').count()); i++) { await girisYap(s, "Ali").catch(() => {}); await s.waitForTimeout(5000); }
    await yuklenmeBitti();
    if (geriYukle || process.env.ACILIS_IZ) console.log(`  [açılış] ${JSON.stringify(await kilitDurumu())} · ${(await s.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 200)))}`);
    try { await O.modulAc(s, "Üretim"); } catch (e) {
      const yol = require("path").join(require("os").tmpdir(), `acilis-${Date.now()}.png`);
      await s.screenshot({ path: yol }).catch(() => {});
      console.log(`  [açılış hatası] ${JSON.stringify(await kilitDurumu().catch((x) => String(x)))} · ${await s.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 300)).catch((x) => String(x))} · ${yol}`);
      throw e; }
    await s.waitForTimeout(900); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500);
    await okut("PRS-T");
    const barkodAc = async () => { await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500); await okut("PRS-T"); };
    return { s, durum, yaz, okut, barkodAc, kapat, kilitDurumu };
  };
  // Sunucudaki bekleme: K1 ana satırı "tamamlandı" olana ya da süre dolana kadar (ms).
  const anaSatirBekle = async (no, enCok = 10000) => { const t0 = Date.now();
    while (Date.now() - t0 < enCok) { const x = await sayi(no); if (/\/true$/.test(x.ana_satir || "") || x.teslim > 0 || x.stok_hareket > 0) return Date.now() - t0; await new Promise((r) => setTimeout(r, 150)); }
    return -1;
  };
  const urSatir = async () => (await c.query("select surum, not_metni, ek->>'__yz' yz from public.uretim where id = 'th-k1'")).rows[0];
  const kesintiK = async (harf, gec, desen, araIslem = null) => {
    const A = await oturum();
    await A.s.waitForTimeout(14000); A.durum.yazma.splice(0);
    console.log(`\n${harf} başlangıç: ${JSON.stringify(await sayi("K1"))}`);
    A.durum.asiliRpc = true; A.durum.asiliGec = gec; if (desen) A.durum.asiliDesen = desen;
    await A.okut("K1", 200);
    const sure = await anaSatirBekle("K1"); await A.s.waitForTimeout(600);
    console.log(`  (ana satır sunucuda ${sure} ms sonra tamamlandı; alt kayıt RPC'leri asılı)`);
    await A.yaz(`${harf}1 · K1 teslim; ${desen ? `asılı istek deseni ${desen.source}` : "ana satırlar yazıldı, alt kayıtlar tamamlanmadı"} (${gec ? `ilk ${gec} eşleşen istek işlendi, kalanlar asılı` : "eşleşenlerin hiçbiri sunucuya ulaşmadı"})`, ["K1"]);
    const g = await A.s.evaluate(() => { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
      return { ls, depo: { ...(window.__depo || {}) } }; });
    console.log(`  kapanış anı localStorage anahtarları: [${Object.keys(g.ls).filter((k) => /bekleyen|yazim|inceleme|fark/i.test(k)).sort().join(", ")}]`);
    await A.kapat();
    console.log(`  TARAYICI KAPATILDI · sunucu: ${JSON.stringify(await sayi("K1"))}`);
    if (araIslem) { console.log(`  uretim satırı (kapanış): ${JSON.stringify(await urSatir())}`); console.log(`  BAŞKA CİHAZ (kapalıyken): ${await araIslem()}`); }
    const B = await oturum(g);
    await B.s.waitForTimeout(6000);
    await B.yaz(`${harf}2 · aynı cihazda yeniden açıldı (6 sn)`, ["K1"]);
    if (araIslem) console.log(`  uretim satırı: ${JSON.stringify(await urSatir())}`);
    await B.s.waitForTimeout(80000);
    await B.yaz(`${harf}3 · 80 sn sonra (dakikalık gönderim)`, ["K1"]);
    if (araIslem) console.log(`  uretim satırı: ${JSON.stringify(await urSatir())}`);
    await B.okut("K1", 6000);
    await B.yaz(`${harf}4 · kullanıcı K1'i yeniden okuttu`, ["K1"]);
    // 1.744.176: kayıt incelemedeyse onarım bekler; kullanıcı şeritte "Yerel hâli bırak, sunucudakini al" der → sayfa buluttan açılır →
    // onarım listesi teslimin kart etkisini sunucunun GÜNCEL kaydına uygular (başka cihazın notu korunmalı).
    if (araIslem) {
      const ls = await B.s.evaluate(() => ({ on: localStorage.getItem("bekleyen:anaSatirOnarim"), inc: localStorage.getItem("bekleyen:inceleme") }));
      console.log(`  onarım listesi: ${ls.on || "—"} · inceleme: ${(ls.inc || "—").slice(0, 160)}`);
      const birak = B.s.locator("[data-inceleme-birak]");
      console.log(`  "Yerel hâli bırak" düğmesi: ${await birak.count()}`);
      if (await birak.count()) { const hatalar = []; B.s.on("pageerror", (e) => hatalar.push(String(e.message).slice(0, 160))); B.s.on("console", (m) => { if (m.type() === "error") hatalar.push("konsol: " + m.text().slice(0, 160)); });
        await birak.first().evaluate((d) => d.click()); await B.s.waitForTimeout(4000);
        // Uygulama "window.location.reload()" yapar; test sayfası (test.html) uygulamayı kendiliğinden bağlamaz — `yenile` ile aynı bağlama.
        await B.s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
        await B.s.waitForTimeout(6000);
        console.log(`  sayfa hataları: ${hatalar.slice(0, 5).join(" ‖ ") || "yok"} · adres ${B.s.url().slice(-40)}`);
        console.log(`  yeniden açılış: ${JSON.stringify(await B.kilitDurumu().catch((x) => String(x)))} · ${await B.s.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 160)).catch((x) => String(x))}`);
        for (let i = 0; i < 4 && (await B.s.locator('input[type="password"]:visible').count()); i++) { await girisYap(B.s, "Ali").catch(() => {}); await B.s.waitForTimeout(4000); }
        await B.s.waitForTimeout(3000);
        console.log(`  giriş sonrası: ${JSON.stringify(await B.kilitDurumu().catch((x) => String(x)))} · ${await B.s.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 160)).catch((x) => String(x))}`);
        await B.s.waitForTimeout(30000);
        await B.yaz(`${harf}5 · kullanıcı "Yerel hâli bırak, sunucudakini al" dedi (sayfa buluttan açıldı), 34 sn`, ["K1"]);
        const ls2 = await B.s.evaluate(() => ({ on: localStorage.getItem("bekleyen:anaSatirOnarim"), inc: localStorage.getItem("bekleyen:inceleme") }));
        console.log(`  uretim satırı: ${JSON.stringify(await urSatir())} · onarım listesi: ${ls2.on || "—"} · inceleme: ${ls2.inc || "—"}`); }
    }
    if (araIslem) console.log(`  uretim satırı: ${JSON.stringify(await urSatir())}`);
    await B.kapat();
  };

  if (SECIM.includes("D")) {
    const { s, durum, yaz, okut, kapat } = await oturum();
    await s.waitForTimeout(14000); durum.yazma.splice(0);
    console.log(`\nD başlangıç: ${JSON.stringify(await sayi("K1"))}`);
    durum.kayipPatchUrun = 1;
    await okut("K1", 8000);
    await yaz("D1 · K1 teslim; ilk PATCH urunler sunucuda işlendi, yanıtı kayboldu", ["K1"]);
    await s.waitForTimeout(30000);
    await yaz("D2 · 30 sn sonra (değişiklik yoklaması)", ["K1"]);
    await okut("K1", 5000);
    await yaz("D3 · kullanıcı ('İş elinizde açık' dendiği için) K1'i yeniden okuttu", ["K1"]);
    await okut("K3", 8000);
    await yaz("D4 · başka iş (K3) normal teslim edildi", ["K1", "K3"]);
    await s.waitForTimeout(75000);
    await yaz("D5 · 75 sn sonra", ["K1", "K3"]);
    await kapat();
  }
  if (SECIM.includes("E")) {
    const { s, durum, yaz, okut, kapat } = await oturum();
    await s.waitForTimeout(14000); durum.yazma.splice(0);
    console.log(`\nE başlangıç: ${JSON.stringify(await sayi("K3"))}`);
    durum.kayipRpc = true;
    await okut("K3", 12000);
    await yaz("E1 · K3 teslim; alt kayıt RPC'lerinin bütün yanıtları kayboldu (sunucu işledi)", ["K3"]);
    durum.kayipRpc = false;
    await okut("K3", 3000);
    await yaz("E2 · aynı kod yeniden okutuldu", ["K3"]);
    await s.waitForTimeout(80000);
    await yaz("E3 · bağlantı düzeldi, 80 sn (dakikalık gönderim)", ["K3"]);
    await kapat();
  }
  if (SECIM.includes("F")) {
    const { s, durum, yaz, okut, barkodAc, kapat } = await oturum();
    await s.waitForTimeout(14000); durum.yazma.splice(0);
    console.log(`\nF başlangıç: ${JSON.stringify(await sayi("K1"))}`);
    durum.dusRpc = true;
    await okut("K1", 1800);   // ana satırlar yazıldı, alt kayıt RPC'si düşüyor; istemci kendi içinde yeniden deniyor (0,7 / 1,5 / 3 sn)
    await yaz("F1 · K1 teslim; alt kayıt RPC'si düşüyor, yeniden deneme penceresinde (1,8 sn)", ["K1"]);
    await s.evaluate(() => sessionStorage.setItem("__depoYedek", JSON.stringify(window.__depo || {})));
    // Ağ yenilemeyle birlikte düzelir (önceki düzenekte bayrak yenileme BİTTİKTEN sonra iniyordu: açılıştaki yeniden gönderim de düşüyordu).
    durum.dusRpc = false; await yenile(s); await s.waitForTimeout(3000);
    await yaz("F2 · sayfa yenilendi (yazma sonucu gelmeden), ağ düzeldi", ["K1"]);
    await barkodAc(); await okut("K1", 8000);
    await yaz("F3 · K1 yeniden okutuldu", ["K1"]);
    await s.waitForTimeout(80000);
    await yaz("F4 · 80 sn sonra (dakikalık gönderim)", ["K1"]);
    await kapat();
  }
  if (SECIM.includes("G")) {
    const { s, durum, yaz, okut, kapat } = await oturum();
    await s.waitForTimeout(14000); durum.yazma.splice(0);
    // İLGİSİZ, ÖNCEDEN KALMIŞ bir inceleme kaydı (başka tablo, sunucunun kalıcı reddi) — defterde durur, kendiliğinden denenmez.
    await s.evaluate(() => { const d = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}");
      d["koli:data"] = { tablo: "koliler", hata: "eski kalıcı ret (sınama)", zaman: new Date().toISOString(), deneme: 1, inceleme: true, kod: "KR999" };
      localStorage.setItem("bekleyen:yazma", JSON.stringify(d)); });
    durum.dusHepsi = true;
    await okut("K1", 8000);
    await yaz("G1 · K1 teslim, ağ yok (defterde ilgisiz eski inceleme kaydı: koli:data)", ["K1"]);
    durum.dusHepsi = false;
    await s.waitForTimeout(80000);
    await yaz("G2 · ağ düzeldi, 80 sn", ["K1"]);
    await kapat();
  }
  if (SECIM.includes("H")) {
    const { s, durum, yaz, okut, barkodAc, kapat } = await oturum();
    await s.waitForTimeout(14000); durum.yazma.splice(0);
    console.log(`\nH başlangıç: ${JSON.stringify(await sayi("K4"))}`);
    durum.dusHepsi = true;
    await okut("K4", 8000);
    await yaz("H1 · K4 (atamasız) okutuldu → iş alma; ağ yok", ["K4"]);
    await okut("K4", 3000);
    await yaz("H2 · K4 hemen yeniden okutuldu (koruma)", ["K4"]);
    await s.evaluate(() => sessionStorage.setItem("__depoYedek", JSON.stringify(window.__depo || {})));
    await yenile(s); await s.waitForTimeout(2000);
    await yaz("H3 · sayfa yenilendi (ağ yok)", ["K4"]);
    await barkodAc(); await okut("K4", 8000);
    await yaz("H4 · yenilemeden sonra K4 yeniden okutuldu (kullanıcı 'iş alındı mı?' diye)", ["K4"]);
    durum.dusHepsi = false; await s.waitForTimeout(80000);
    await yaz("H5 · ağ düzeldi, 80 sn", ["K4"]);
    await kapat();
  }
  if (SECIM.includes("I")) {
    const A = await oturum(); const B = await oturum();
    await A.s.waitForTimeout(14000); A.durum.yazma.splice(0); B.durum.yazma.splice(0);
    console.log(`\nI başlangıç: ${JSON.stringify(await sayi("K1"))}`);
    A.durum.dondurSayac = true;
    await B.okut("K1", 8000);
    await B.yaz("I1 · B cihazı K1'i teslim etti", ["K1"]);
    await A.okut("K1", 8000);
    await A.yaz("I2 · A cihazı (bayat, yoklama B'yi görmüyor) K1'i okuttu", ["K1"]);
    for (let i = 1; i <= 3; i++) { await A.okut("K1", 6000); await A.yaz(`I3.${i} · A K1'i yeniden okuttu (${i}. kez)`, ["K1"]); }
    A.durum.dondurSayac = false; await A.s.waitForTimeout(25000);
    await A.yaz("I4 · A'nın yoklaması açıldı, 25 sn", ["K1"]);
    await A.okut("K1", 5000);
    await A.yaz("I5 · A K1'i okuttu (tazelenmiş ekran)", ["K1"]);
    // I6: A'nın çakışan teslimden kalan yerel değişikliği (gizli fark) başka bir işin yazmasına binerse K1'e İKİNCİ stok hareketi yazılır.
    await A.okut("K3", 8000);
    await A.yaz("I6 · A başka iş (K3) teslim etti — K1'in sunucu kayıtları B'nin teslimiyle aynı kalmalı", ["K1", "K3"]);
    await A.kapat(); await B.kapat();
  }
  if (SECIM.includes("K")) await kesintiK("K", 0);
  // KB: alt kayıt zarfı (fis_yaz: hareketler + işçilik + atama tek RPC) işlenir, fiş defteri girdisi (lst_yaz) asılı kalır.
  if (SECIM.includes("Q")) await kesintiK("KB", 1, /^POST .*\/rest\/v1\/rpc\/(fis_yaz|lst_yaz)/);
  // M (FISYOLU=1): fis_kes tek işlemde işlenir, ardından giden ana satır (PATCH uretim) asılı kalır → tarayıcı kapanır.
  if (SECIM.includes("M")) await kesintiK("M", 0, /^PATCH .*\/rest\/v1\/uretim\?/);
  // ---- ÇOK SEKME + KAPALIYKEN BAŞKA CİHAZ ----
  const urunlerSay = async () => (await c.query(`select uretim_id, count(*)::int n from public.stk_hareket where uretim_id in ('th-k1','th-k3') and not coalesce(iptal,false) group by 1 order by 1`)).rows;
  if (SECIMLER.includes("Ç1")) {
    // 1.744.176: ikinci sekme KİLİT EKRANINDA açılır, hiçbir şey göndermez; A kapanınca B kilidi alır, açılır ve A'nın bekleyenini TEK kez gönderir.
    const DUS = /^PATCH .*\/rest\/v1\/uretim\?/;
    const A = await oturum(null, { ortak: true });
    await A.s.waitForTimeout(14000); A.durum.yazma.splice(0);
    console.log(`\nÇ1 başlangıç: ${JSON.stringify(await sayi("K1"))} · uretim ${JSON.stringify(await urSatir())}`);
    A.durum.dusDesen = DUS;
    await A.okut("K1", 9000);
    await A.yaz("Ç1.1 · A sekmesi K1'i teslim etti; fis_kes geçti, ana satır (PATCH uretim) ağ yokken düştü", ["K1"]);
    const B = await oturum(null, { ortak: true, baglam: A.s.context(), kilitBekle: true }); B.durum.dusDesen = DUS;
    await B.s.waitForTimeout(8000);
    console.log(`\n■ Ç1.2 · aynı tarayıcıda B sekmesi açıldı — kilit: ${JSON.stringify(await B.kilitDurumu())} · B yazma istekleri: ${B.durum.yazma.splice(0).join(" · ") || "yok"}`);
    A.durum.dusDesen = null; B.durum.dusDesen = null;
    await A.s.waitForTimeout(70000);
    await A.yaz("Ç1.3 · ağ geldi, 70 sn — A (kilidi tutan sekme)", ["K1"]);
    console.log(`  B (kilitli) bu sürede: ${JSON.stringify(await B.kilitDurumu())} · yazma istekleri: ${B.durum.yazma.splice(0).join(" · ") || "yok"}`);
    await A.kapat();
    await B.s.waitForTimeout(3000);
    console.log(`\n■ Ç1.4 · A kapandı → B: ${JSON.stringify(await B.kilitDurumu())}`);
    await B.barkodKur(); await B.s.waitForTimeout(20000);
    await B.yaz("Ç1.5 · B açıldı (kilidi aldı), 35 sn", ["K1"]);
    console.log(`  uretim satırı: ${JSON.stringify(await urSatir())} · stok hareketleri: ${JSON.stringify(await urunlerSay())}`);
    await B.kapat();
  }
  if (SECIMLER.includes("Ç2")) {
    const A = await oturum(null, { ortak: true });
    const B = await oturum(null, { ortak: true, baglam: A.s.context() });
    await A.s.waitForTimeout(14000); A.durum.yazma.splice(0); B.durum.yazma.splice(0);
    console.log(`\nÇ2 başlangıç: K1 ${JSON.stringify(await sayi("K1"))} · K3 ${JSON.stringify(await sayi("K3"))}`);
    await Promise.all([A.okut("K1", 9000), B.okut("K1", 9000)]);
    await A.yaz("Ç2.1 · A ve B sekmeleri K1'i AYNI ANDA okuttu — A", ["K1"]);
    await B.yaz("Ç2.1 · B", ["K1"]);
    await A.okut("K3", 300); await B.okut("K3", 9000);
    await A.yaz("Ç2.2 · A K3'ü okuttu, B 0,3 sn sonra (ekranı bayat) okuttu — A", ["K3"]);
    await B.yaz("Ç2.2 · B", ["K3"]);
    await A.s.waitForTimeout(80000);
    await A.yaz("Ç2.3 · 80 sn sonra — A", ["K1", "K3"]);
    await B.yaz("Ç2.3 · 80 sn sonra — B", ["K1", "K3"]);
    console.log(`  stok hareketleri: ${JSON.stringify(await urunlerSay())} · fişler: ${JSON.stringify((await c.query(`select string_agg(uretim_id || ':' || id, ', ' order by id) n from public.stk_fis where uretim_id in ('th-k1','th-k3')`).catch(() => ({ rows: [{ n: "?" }] }))).rows[0])}`);
    await A.kapat();
  }
  if (SECIMLER.includes("Ç3")) {
    // 1.744.176: A'nın ana satırı yoldayken B sekmesi işlem YAPAMAZ (kilit ekranı, barkod kutusu yok, istek yok). A kapanır (yazma hiç
    // sonuçlanmadan) → B kilidi alır, açılır: A'nın ön kaydı defterde durduğu için ana satır gönderilir.
    const A = await oturum(null, { ortak: true });
    const B = await oturum(null, { ortak: true, baglam: A.s.context(), kilitBekle: true });
    await A.s.waitForTimeout(14000); A.durum.yazma.splice(0); B.durum.yazma.splice(0);
    console.log(`\nÇ3 başlangıç: K1 ${JSON.stringify(await sayi("K1"))} · K3 ${JSON.stringify(await sayi("K3"))} · B: ${JSON.stringify(await B.kilitDurumu())}`);
    A.durum.asiliRpc = true; A.durum.asiliDesen = /^PATCH .*\/rest\/v1\/uretim\?id=eq\.th-k1/;
    await A.okut("K1", 5000);
    await A.yaz("Ç3.1 · A K1'i teslim etti; fis_kes geçti, ana satır yolda (asılı)", ["K1"]);
    const ls1 = await A.s.evaluate(() => ({ kay: Object.keys(JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}")), uc: localStorage.getItem("bekleyen:ucusta"),
      on: localStorage.getItem("bekleyen:anaSatirOnarim") }));
    console.log(`  A ön kaydı: kayıt defteri [${ls1.kay.join(",")}] · uçuş ${ls1.uc} · ana satır onarım ${ls1.on}`);
    const kutu = await B.s.locator('input[title="Barkod"]').count();
    console.log(`\n■ Ç3.2 · B sekmesinde K3 denenir — barkod kutusu sayısı ${kutu} · ${JSON.stringify(await B.kilitDurumu())} · B yazma istekleri: ${B.durum.yazma.splice(0).join(" · ") || "yok"}`);
    await A.kapat();
    console.log(`  A KAPATILDI (ana satır yolda) · sunucu K1: ${JSON.stringify(await sayi("K1"))}`);
    await B.s.waitForTimeout(3000);
    console.log(`  B: ${JSON.stringify(await B.kilitDurumu())}`);
    await B.barkodKur();
    await B.yaz("Ç3.3 · B kilidi aldı ve açıldı (~15 sn)", ["K1", "K3"]);
    await B.s.waitForTimeout(70000);
    await B.yaz("Ç3.4 · 70 sn sonra", ["K1", "K3"]);
    const ls2 = await B.s.evaluate(() => ({ on: localStorage.getItem("bekleyen:anaSatirOnarim"), kay: localStorage.getItem("bekleyen:kayitlar") }));
    console.log(`  uretim satırı: ${JSON.stringify(await urSatir())} · stok hareketleri: ${JSON.stringify(await urunlerSay())} · onarım listesi ${ls2.on || "—"} · kayıt defteri ${ls2.kay || "—"}`);
    await B.kapat();
  }
  if (SECIMLER.includes("Ç4")) await kesintiK("Ç4", 0, /^PATCH .*\/rest\/v1\/uretim\?/, async () => {
    await c.query(`update public.uretim set surum = surum + 1, not_metni = 'B cihazı notu (kapalıyken)', ek = coalesce(ek, '{}'::jsonb) || '{"__yz":"yz-cihazB"}'::jsonb where id = 'th-k1'`);
    return JSON.stringify(await urSatir()); });
  // ---- ARA PROSES KESİNTİSİ (Ç5 / Ç6, 1.744.179 — 080 `araProsesSunucuyaKes` + 025 onarım listesi + 079 onarım efekti) ----
  // AP1: Kesim (teslim alınmış) → Yıkama (ara proses, atölye içi "Yıkamahane" bölümüne bağlı, 4 ₺/çift, ATAMASI YOK) → Saya. Kullanıcı Saya'yı
  // verir: Yıkama kendiliğinden tamamlanır, ÜRT fişi + yeni Saya ataması fis_kes ile TEK işlemde sunucuya gider; Yıkama'nın "tamamlandı"
  // işareti ve bölüm tahakkuku (bölüm işçiliğinin TEK kaydı — cariye yazılmaz) yalnız üretimin ANA satırında (PATCH uretim). O yazma asılıyken
  // tarayıcı kapanır. Ç5: kapalıyken kimse dokunmaz. Ç6: kapalıyken BAŞKA CİHAZ aynı üretim satırını değiştirir (not, sürüm +1).
  // Beklenen (1.744.179): fiş tek, Saya ataması tek, cari hareketi yok; açılışta Yıkama tamamlanır, tahakkuk TEK kez yazılır; Ç6'da B'nin notu kalır.
  // fisli: KOLI reçete satırı Yıkama adımına bağlanır → ara proses hammadde düşer → ÜRT fişi (080 sunucu yolu, fis_kes). fisli değilse ara proses
  // satırsızdır (reçetesiz, işçilik bölüme) → fiş doğmaz, eski yazma yolu (D1 ön kaydı) — iki yol da ayrı sınanır.
  const araKur = async (fisli) => {
    await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1},{"id":"p-saya","ad":"Saya","sira":2}],
      "araProsesler":[{"id":"ap-yik","ad":"Yıkama","cariId":null,"ucret":4}],
      "bolumler":[{"id":"bl-yik","ad":"Yıkamahane","prosesler":["Yıkama"],"personel":[]}]}'::jsonb where id = 'tekil'`);
    await c.query(`update public.urunler set proses_ucretleri = coalesce(proses_ucretleri, '{}'::jsonb) || '{"Kesim":5,"Saya":3}'::jsonb where id = 'ekr-bot'`);
    if (fisli) await c.query(`update public.urunler set recete = (select jsonb_agg(case when r->>'hammaddeUrunId' = 'h-koli' then jsonb_set(r, '{proses}', '"Yıkama"') else r end) from jsonb_array_elements(recete) r) where id = 'ekr-bot'`);
    const bm = [{ beden: "36", miktar: 2 }, { beden: "37", miktar: 2 }, { beden: "38", miktar: 2 }, { beden: "39", miktar: 2 }];
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ('th-ap1', 'AP1', 'AP1', 'ekr-bot', 'Yıkama', $1::jsonb, 'Siyah', 8, 'Ekran Bot', $2::jsonb, $3::jsonb, '2026-12-05T08:00:00.000Z') on conflict (id) do nothing`,
      [JSON.stringify({ renkId: "r-siyah", olcuIdleri: { 36: "b-36", 37: "b-37", 38: "b-38", 39: "b-39" } }), JSON.stringify(bm), JSON.stringify([
        { proses: "Kesim", sira: 1, verildiMi: true, tamamlandiMi: true, personelId: "th-usta", tamamlanmaTarihi: "2026-12-05T09:00:00.000Z" },
        { proses: "Yıkama", sira: 1.5, tamamlandiMi: false, personelId: null, tamamlanmaTarihi: null, araProsesMi: true, araProsesId: "ap-yik", araProsesCariId: null },
        { proses: "Saya", sira: 2, verildiMi: false, tamamlandiMi: false }])]);
    await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamamlanma_tarihi, sonuc, tamir_mi, tamir_ucret, ek)
      values ('th-ap1-a', 'th-ap1', 'Kesim', 'th-usta', '{"36":2,"37":2,"38":2,"39":2}'::jsonb, 8, true, '2026-12-05T08:10:00.000Z', true, '2026-12-05T09:00:00.000Z',
        '{"saglam":{"36":2,"37":2,"38":2,"39":2},"tamir":[],"hurda":[]}'::jsonb, false, 0, '{"fisNo":"AP1-Kesim"}'::jsonb) on conflict (id) do nothing`);
  };
  const araDurum = async () => (await c.query(`select u.asama, u.surum, u.not_metni,
      (select string_agg((p->>'proses') || ':' || coalesce(p->>'tamamlandiMi','-') || '/' || coalesce(p->>'verildiMi','-'), ' ' order by (p->>'sira')::numeric) from jsonb_array_elements(u.proses_ilerleme) p) adimlar,
      (select count(*) from jsonb_array_elements(coalesce(u.ek->'bolumTahakkuklari','[]'::jsonb)))::int tahakkuk_sayisi,
      (select coalesce(sum((t->>'tutar')::numeric),0) from jsonb_array_elements(coalesce(u.ek->'bolumTahakkuklari','[]'::jsonb)) t)::float tahakkuk_tutar,
      (select string_agg(t->>'proses' || '@' || coalesce(t->>'fisNo',''), ',') from jsonb_array_elements(coalesce(u.ek->'bolumTahakkuklari','[]'::jsonb)) t) tahakkuk_fis,
      (select string_agg(a.proses || ':' || a.miktar::int || ':' || coalesce(a.personel_id,'-') || ':' || case when coalesce(a.tamamlandi_mi,false) then 'teslim' else 'bekliyor' end, ' ' order by a.proses) from public.uretim_atamalari a where a.uretim_id = u.id) atamalar,
      (select count(*) from public.stk_fis f where f.uretim_id = u.id and not coalesce(f.iptal,false))::int fis_gecerli,
      (select count(*) from public.stk_fis f where f.uretim_id = u.id and coalesce(f.iptal,false))::int fis_iptal,
      (select count(*) from public.car_hareket h where h.uretim_id = u.id and not coalesce(h.iptal,false))::int cari_hareket,
      (select count(*) from public.stk_hareket h where h.uretim_id = u.id and not coalesce(h.iptal,false))::int stok_hareket
    from public.uretim u where u.id = 'th-ap1'`)).rows[0];
  const araSatir = (x) => `adımlar [${x.adimlar}] · aşama ${x.asama} · sürüm ${x.surum} · not ${JSON.stringify(x.not_metni)} · tahakkuk ${x.tahakkuk_sayisi} adet / ${x.tahakkuk_tutar} ₺ [${x.tahakkuk_fis || ""}] · atamalar [${x.atamalar}] · fiş ${x.fis_gecerli} geçerli / ${x.fis_iptal} iptal · cari hareketi ${x.cari_hareket} · stok hareketi ${x.stok_hareket}`;
  let araGecen = 0, araKalan = 0;
  const kA = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); ok ? araGecen++ : araKalan++; console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); };
  const listeler = async (S2) => S2.evaluate(() => ({ on: localStorage.getItem("bekleyen:anaSatirOnarim"), inc: localStorage.getItem("bekleyen:inceleme"),
    kay: Object.keys(JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}")), yaz: Object.keys(JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}")) }));
  const kartAcAra = async (S2) => {
    // Açılış hazır olana dek (tek sekme kapısı + giriş ekranı geç gelebilir): giriş ekranı görünürse giriş yapılır, menü gelince devam.
    for (let i = 0; i < 40; i++) {
      if (await S2.locator('input[type="password"]:visible').count()) { await girisYap(S2, "Ali").catch(() => {}); await S2.waitForTimeout(3000); continue; }
      if ((await S2.locator('[data-nav="Üretim"]').count()) && !(await S2.getByText("Yükleniyor…", { exact: false }).count())) break;
      await S2.waitForTimeout(1000); }
    try { await O.modulAc(S2, "Üretim"); } catch (e) { const yol = require("path").join(require("os").tmpdir(), `ara-${Date.now()}.png`);
      await S2.screenshot({ path: yol }).catch(() => {}); console.log(`  [modül açılamadı] ${await S2.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 400)).catch((x) => String(x))} · ${yol}`); throw e; }
    await S2.waitForTimeout(900);
    await S2.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await S2.waitForTimeout(600);
    await S2.getByText(/^\s*AP1(\s|$)/).last().click({ timeout: 8000 }); await S2.waitForTimeout(1300); };
  // PROSES ÖZETİ (Üretim › Proses sekmesi, 300) — kullanıcının gördüğü "Verildi (rezerve)" / "Henüz verilmedi" sayıları, `verildiMi`
  // işaretinden hesaplanır (173 madde 14). Beklenen: Saya için "verildi" sayısı = Saya ataması olan üretim sayısı (sunucu).
  const ozetOku = async (S2, proses) => {
    await O.modulAc(S2, "Üretim"); await S2.waitForTimeout(900);
    await S2.locator("button:visible", { hasText: /^Proses/ }).first().click().catch(() => {}); await S2.waitForTimeout(900);
    return S2.evaluate((pr) => {
      const baslik = [...document.querySelectorAll("span")].find((x) => x.textContent.trim() === pr && x.getBoundingClientRect().width > 0);
      const kutu = baslik && baslik.parentElement && baslik.parentElement.parentElement;
      if (!kutu) return null;
      const t = kutu.innerText.replace(/\s+/g, " ");
      const v = /Verildi \(rezerve\):\s*(\d+)/.exec(t), h = /Henüz verilmedi:\s*(\d+)/.exec(t);
      return { verildi: v ? +v[1] : null, verilmedi: h ? +h[1] : null };
    }, proses);
  };
  const atamaliUretimSayisi = async (proses) => +(await c.query("select count(distinct uretim_id)::int n from public.uretim_atamalari where proses = $1", [proses])).rows[0].n;
  const kesintiAra = async (harf, baskaCihaz, fisli) => {
    await araKur(fisli);
    console.log(`\n${harf} · ara proses ${fisli ? "FİŞLİ (KOLI Yıkama'da düşer → 080 sunucu yolu, fis_kes)" : "SATIRSIZ (reçetesiz, işçilik bölüme → fiş yok, eski yazma yolu)"} · kapalıyken başka cihaz: ${baskaCihaz ? "VAR" : "yok"}`);
    const A = await oturum(null, { sade: true });
    await A.s.waitForTimeout(12000); A.durum.yazma.splice(0);
    console.log(`\n${harf} başlangıç: ${araSatir(await araDurum())}`);
    await kartAcAra(A.s);
    await A.s.locator("select:visible", { has: A.s.locator("option", { hasText: "⚠ Personel seçin" }) }).last().selectOption("th-usta");
    await A.s.waitForTimeout(300);
    A.durum.asiliRpc = true; A.durum.asiliGec = 0; A.durum.asiliDesen = /^PATCH .*\/rest\/v1\/uretim\?/;
    await A.s.locator('button:has-text("İşi Ver"):visible').last().click();
    // fis_kes işlenene kadar (ÜRT fişi + Saya ataması sunucuda) bekle; ana satır asılı.
    for (let i = 0; i < 60 && fisli && !(await araDurum()).fis_gecerli; i++) await A.s.waitForTimeout(250);
    await A.s.waitForTimeout(fisli ? 1500 : 4000);
    const k1 = await araDurum();
    console.log(`  ${harf}1 · Saya verildi; fis_kes işlendi, PATCH uretim asılı — sunucu: ${araSatir(k1)}`);
    console.log(`  ekranda: ${kisa(await toastlar(A.s), 300) || "—"} · listeler ${JSON.stringify(await listeler(A.s))}`);
    console.log(`  yazma istekleri: ${A.durum.yazma.splice(0).join(" · ") || "yok"}`);
    const g = await A.s.evaluate(() => { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
      return { ls, depo: { ...(window.__depo || {}) } }; });
    await A.kapat();
    console.log(`  TARAYICI KAPATILDI (yazma yoldayken) · sunucu: ${araSatir(await araDurum())}`);
    kA(`${harf} kapanışta: ${fisli ? "tek ÜRT fişi + tek Saya ataması (fis_kes)" : "fiş yok, Saya ataması henüz yok (ana satırdan sonra gider)"}, cari hareketi yok (bölüm), Yıkama açık, tahakkuk yok`,
      [k1.fis_gecerli, k1.atamalar, k1.cari_hareket, /Yıkama:false/.test(k1.adimlar), k1.tahakkuk_sayisi],
      fisli ? [1, "Kesim:8:th-usta:teslim Saya:8:th-usta:bekliyor", 0, true, 0] : [0, "Kesim:8:th-usta:teslim", 0, true, 0]);
    if (baskaCihaz) { await c.query(`update public.uretim set surum = surum + 1, not_metni = 'B cihazı notu (kapalıyken)', ek = coalesce(ek, '{}'::jsonb) || '{"__yz":"yz-cihazB"}'::jsonb where id = 'th-ap1'`);
      console.log(`  BAŞKA CİHAZ (kapalıyken) üretim satırını değiştirdi: ${araSatir(await araDurum())}`); }
    const B = await oturum(g, { sade: true });
    await B.s.waitForTimeout(15000);
    console.log(`\n■ ${harf}2 · aynı cihazda yeniden açıldı (15 sn) — sunucu: ${araSatir(await araDurum())}`);
    console.log(`  ekranda: ${kisa(await toastlar(B.s), 300) || "—"} · listeler ${JSON.stringify(await listeler(B.s))}`);
    console.log(`  yazma istekleri: ${B.durum.yazma.splice(0).join(" · ") || "yok"}`);
    await B.s.waitForTimeout(70000);
    console.log(`\n■ ${harf}3 · 85 sn sonra (onarım turu 8 sn + 60 sn) — sunucu: ${araSatir(await araDurum())}`);
    console.log(`  ekranda: ${kisa(await toastlar(B.s), 300) || "—"} · listeler ${JSON.stringify(await listeler(B.s))}`);
    console.log(`  yazma istekleri: ${B.durum.yazma.splice(0).join(" · ") || "yok"}`);
    const birak = B.s.locator("[data-inceleme-birak]");
    if (await birak.count()) {
      // 173 madde 15 (v1.744.186): sürüm çakışmasında şerit, aynı denemenin neden geçmeyeceğini ve bırakmanın sonucunu yazar. "Yeniden dene"
      // bu satırda YOK: 186 öncesi ölçümde basılınca istek gitmedi, şerit kalktı, değişiklik yedeksiz düştü — düğmenin olmadığı sınanır.
      const aciklama = await B.s.locator("[data-inceleme-surum-aciklama]").first().innerText().catch(() => "");
      console.log(`  şerit açıklaması: ${aciklama.replace(/\s+/g, " ") || "—"}`);
      kA(`${harf} şerit: aynı denemenin neden geçmeyeceği ve bırakmanın sonucu yazıyor`, [/geçmez/.test(aciklama), /üzerine yazılmaz/.test(aciklama), /Yerel hâli bırak/.test(aciklama), /Bıraktıktan sonra/.test(aciklama), /yeniden verin/.test(aciklama)], [true, true, true, true, true]);
      kA(`${harf} sürüm çakışması satırında "Yeniden dene" düğmesi yok`, await B.s.locator("[data-inceleme-yeniden]").count(), 0);
      let onayMetni = ""; B.s.on("dialog", (d) => { onayMetni = d.message(); });
      console.log(`  şeritte "Yerel hâli bırak" düğmesi var → kullanıcı basar`);
      const anahtarlar = () => B.s.evaluate(() => Object.keys(localStorage).sort().join(",")).catch((x) => String(x));
      console.log(`  bırak öncesi: onarım ${JSON.stringify((await listeler(B.s)).on ? "VAR" : "yok")} · anahtarlar [${await anahtarlar()}]`);
      await B.s.locator("[data-inceleme-birak]").first().evaluate((d) => d.click()); await B.s.waitForTimeout(400);
      console.log(`  onay penceresi: ${onayMetni.replace(/\s+/g, " ")}`);
      kA(`${harf} onay penceresi: başka cihazın değişikliği korunur, fişli iş kendiliğinden işlenir, ulaşmamış iş yeniden verilir, tablo geneli bırakma yazılı`, [/korunur/.test(onayMetni), /kendiliğinden/.test(onayMetni), /yeniden verin/.test(onayMetni), /başka değişiklik kaldıysa o da bırakılır/.test(onayMetni)], [true, true, true, true]);
      console.log(`  bırak + 0,4 sn (yeniden yüklemeden önce): onarım ${(await listeler(B.s).catch(() => ({}))).on ? "VAR" : "yok"}`);
      await B.s.waitForTimeout(3600);
      console.log(`  yeniden yüklendi (uygulama bağlanmadan): onarım ${(await listeler(B.s).catch(() => ({}))).on ? "VAR" : "yok"} · adres ${B.s.url().slice(-50)} · anahtarlar [${await anahtarlar()}]`);
      await B.s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
      for (const t of [2, 6, 12, 20]) { await B.s.waitForTimeout(t === 2 ? 2000 : (t === 6 ? 4000 : (t === 12 ? 6000 : 8000)));
        console.log(`  bağlandıktan ${t} sn sonra: onarım ${(await listeler(B.s).catch(() => ({}))).on ? "VAR" : "yok"} · ekran: ${await B.s.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 120)).catch((x) => String(x))}`);
        if (await B.s.locator('input[type="password"]:visible').count()) { await girisYap(B.s, "Ali").catch(() => {}); } }
      await B.s.waitForTimeout(60000);
      console.log(`\n■ ${harf}4 · "Yerel hâli bırak, sunucudakini al" + 80 sn — sunucu: ${araSatir(await araDurum())}`);
      console.log(`  ekranda: ${kisa(await toastlar(B.s), 300) || "—"} · listeler ${JSON.stringify(await listeler(B.s))}`);
      console.log(`  yazma istekleri: ${B.durum.yazma.splice(0).join(" · ") || "yok"}`);
    }
    const son = await araDurum(); const ls = await listeler(B.s);
    // SATIRSIZ + BAŞKA CİHAZ (Ç8, 173 madde 15 — ölçülen davranış, UYARI): eski yolda kapanışta sunucuya hiçbir şey gitmemiştir; açılış yazması
    // çakışır, "Yerel hâli bırak" işi tümüyle bırakır (yerel hâl inceleme yedeğinde). Beklenen: YARIM KAYIT YOK — ara adım açık, tahakkuk yok,
    // Saya ataması yok; kullanıcı işi yeniden verir.
    if (baskaCihaz && !fisli) {
      kA(`${harf} son: iş tümüyle bırakıldı — Yıkama açık, Saya verilmedi (yarım kayıt yok)`, [/Yıkama:false/.test(son.adimlar), /Saya:false\/false/.test(son.adimlar)], [true, true]);
      kA(`${harf} son: tahakkuk yok, Saya ataması yok, fiş / cari / stok yok`, [son.tahakkuk_sayisi, son.atamalar, son.fis_gecerli, son.cari_hareket, son.stok_hareket], [0, "Kesim:8:th-usta:teslim", 0, 0, 0]);
      kA(`${harf} son: başka cihazın notu korundu`, son.not_metni, "B cihazı notu (kapalıyken)");
      kA(`${harf} son: bırakılan yerel hâl inceleme yedeğinde`, await B.s.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("inceleme-yedek:uretim:th-ap1:"))), true);
      kA(`${harf} son: onarım listesi ve bekleyen defterler boş`, [ls.on, ls.kay, ls.yaz], [null, [], []]);
      { const oz = await ozetOku(B.s, "Saya").catch(() => null), n = await atamaliUretimSayisi("Saya");
        kA(`${harf} son: proses özeti (ekran) Saya "Verildi" sayısı = Saya ataması olan üretim sayısı (sunucu, ${n})`, oz && oz.verildi, n); }
      await B.kapat(); console.log(`\n── ${harf}: ${araGecen} geçti · ${araKalan} kaldı ──`); return;
    }
    // FİŞLİ + BAŞKA CİHAZ (Ç7, 173 madde 14 — v1.744.186'da düzeltildi): onarım iş verilen adımın `verildiMi` işaretini de kurar.
    kA(`${harf} son: Yıkama tamamlandı/verildi, Saya verildi`, [/Yıkama:true\/true/.test(son.adimlar), /Saya:false\/true/.test(son.adimlar)], [true, true]);
    kA(`${harf} son: bölüm tahakkuku TEK kez (8 çift × 4 ₺ = 32 ₺), fişe bağlı`, [son.tahakkuk_sayisi, son.tahakkuk_tutar, /^Yıkama@/.test(son.tahakkuk_fis || "")], [1, 32, true]);
    // KOLI beden başına reçete satırı → fişte 4 hareket (36–39); kapanıştaki sayıyla AYNI kalmalı (yeniden gönderimde çift yok).
    kA(`${harf} son: tek Saya ataması, fiş ${fisli ? "tek" : "yok"}, cari hareketi yok, stok hareketi kapanıştakiyle aynı (${k1.stok_hareket}; çift yok)`, [son.atamalar, son.fis_gecerli, son.fis_iptal, son.cari_hareket, son.stok_hareket],
      ["Kesim:8:th-usta:teslim Saya:8:th-usta:bekliyor", fisli ? 1 : 0, 0, 0, k1.stok_hareket]);
    if (baskaCihaz) kA(`${harf} son: başka cihazın notu korundu`, son.not_metni, "B cihazı notu (kapalıyken)");
    kA(`${harf} son: onarım listesi ve bekleyen defterler boş`, [ls.on, ls.kay, ls.yaz], [null, [], []]);
    { const oz = await ozetOku(B.s, "Saya").catch(() => null), n = await atamaliUretimSayisi("Saya");
      kA(`${harf} son: proses özeti (ekran) Saya "Verildi" sayısı = Saya ataması olan üretim sayısı (sunucu, ${n})`, oz && oz.verildi, n); }
    // Kartı ekranda da oku (kullanıcının gördüğü): Yıkama satırı tamamlandı mı?
    await kartAcAra(B.s).catch(() => {});
    const kart = await B.s.evaluate(() => { const t = document.body.innerText.replace(/\s+/g, " "); const i = t.indexOf("Yıkama"); return i < 0 ? "—" : t.slice(Math.max(0, i - 40), i + 140); });
    console.log(`  kart (ekranda): ${kart}`);
    await B.kapat();
    console.log(`\n── ${harf}: ${araGecen} geçti · ${araKalan} kaldı ──`);
  };
  if (SECIMLER.includes("Ç5")) await kesintiAra("Ç5", false, false);   // satırsız, başka cihaz yok
  if (SECIMLER.includes("Ç6")) await kesintiAra("Ç6", false, true);    // fişli, başka cihaz yok
  if (SECIMLER.includes("Ç7")) await kesintiAra("Ç7", true, true);     // fişli + başka cihaz
  if (SECIMLER.includes("Ç8")) await kesintiAra("Ç8", true, false);    // satırsız + başka cihaz
  if (SECIM.includes("J")) {
    const A = await oturum();
    await A.s.waitForTimeout(14000); A.durum.yazma.splice(0);
    const not = async () => (await c.query("select surum, not_metni, ek->>'__yz' yz from public.uretim where id = 'th-k1'")).rows[0];
    console.log(`\nJ başlangıç: ${JSON.stringify(await sayi("K1"))} · uretim ${JSON.stringify(await not())}`);
    A.durum.kayipPatchUretim = 1;
    A.durum.araYazma = async () => { await c.query(`update public.uretim set surum = surum + 1, not_metni = 'B cihazı notu',
      ek = coalesce(ek, '{}'::jsonb) || '{"__yz":"yz-cihazB"}'::jsonb where id = 'th-k1'`); return JSON.stringify(await not()); };
    await A.okut("K1", 9000);
    await A.yaz("J1 · K1 teslim; PATCH uretim işlendi, yanıt kayboldu, araya B cihazı girdi", ["K1"]);
    console.log(`  uretim satırı: ${JSON.stringify(await not())}`);
    await A.s.waitForTimeout(80000);
    await A.yaz("J2 · 80 sn sonra (yoklama + dakikalık gönderim)", ["K1"]);
    console.log(`  uretim satırı: ${JSON.stringify(await not())}`);
    await A.okut("K1", 6000);
    await A.yaz("J3 · kullanıcı K1'i yeniden okuttu", ["K1"]);
    console.log(`  uretim satırı: ${JSON.stringify(await not())}`);
    await A.kapat();
  }
  if (SECIM.includes("L")) {
    await c.query(`create or replace function public.sinama_kalici_ret() returns trigger language plpgsql as $f$ begin
      if new.uretim_id = 'th-k1' then raise exception using errcode = 'KR901', message = format('Sınama: kalıcı ret (stk_hareket %s: test kuralı)', new.id); end if;
      return new; end $f$`);
    await c.query("drop trigger if exists sinama_kalici_ret on public.stk_hareket");
    await c.query("create trigger sinama_kalici_ret before insert or update on public.stk_hareket for each row execute function public.sinama_kalici_ret()");
    const A = await oturum();
    await A.s.waitForTimeout(14000); A.durum.yazma.splice(0);
    console.log(`\nL başlangıç: ${JSON.stringify(await sayi("K1"))}`);
    await A.okut("K1", 9000);
    await A.yaz("L1 · K1 teslim; stok hareketi sunucu kuralıyla kalıcı reddedildi (KR901)", ["K1"]);
    const inc = await A.s.evaluate(() => ({ inceleme: localStorage.getItem("inceleme:satirlar") || Object.keys(localStorage).filter((k) => /incele/i.test(k)).map((k) => k + "=" + localStorage.getItem(k).slice(0, 300)).join(" | "),
      serit: [...document.querySelectorAll("div,span,button")].filter((d) => d.children.length === 0 && /inceleme|reddetti|gönderilmedi/i.test(d.textContent)).map((d) => d.textContent.trim()).slice(0, 4) }));
    console.log(`  inceleme kaydı: ${kisa(inc.inceleme, 400) || "—"}`); console.log(`  ekranda: ${inc.serit.join(" ‖ ") || "—"}`);
    await A.s.waitForTimeout(80000);
    await A.yaz("L2 · 80 sn sonra (dakikalık gönderim kendiliğinden yeniden göndermemeli)", ["K1"]);
    await A.okut("K1", 6000);
    await A.yaz("L3 · kullanıcı K1'i yeniden okuttu", ["K1"]);
    await A.kapat();
  }
  await c.end(); process.exit(0);
})().catch((e) => { console.error("HATA", e); process.exit(9); });
