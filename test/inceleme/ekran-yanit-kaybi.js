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
// Koşu: ISTEMCI_DIZIN=<ağaç> KOPRU_PG=<pg> NODE_PATH=... PW_CHROMIUM=... node yanit-kaybi.js [D|E|DE]
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const ISTEMCI = process.env.ISTEMCI_DIZIN;
const { ekranAc, toastlar, O, yenile } = require(path.join(ISTEMCI, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const SABLON = "b17_156", DB = process.env.EKRAN_DB || "inc_yk_b17";
const SECIM = process.argv[2] || "DE";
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

  const oturum = async (geriYukle = null) => {
    const durum = { kayipPatchUrun: 0, kayipRpc: false, dusRpc: false, dusHepsi: false, dondurSayac: false, sayacGovde: null, yazma: [],
      asiliRpc: false, asiliGec: 0, asiliDesen: /^POST .*\/rest\/v1\/rpc\/(fis_yaz|stk_yaz|car_yaz|alt_yaz)/, kayipPatchUretim: 0, araYazma: null };
    const a = await ekranAc(DB, { mudahale: async (s, k) => {
      await s.addInitScript(() => { window.__TANI_AC = true; });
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
        if (durum.dusHepsi && q.method() !== "GET" && q.method() !== "HEAD" && !/rpc\/rct_surum/.test(q.url())) return r.abort("failed");
        if (durum.dusRpc && q.method() === "POST" && /\/rest\/v1\/rpc\/(fis_yaz|stk_yaz|car_yaz|alt_yaz)/.test(q.url())) return r.abort("failed");
        return r.fallback(); });
    } });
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
    await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500);
    await okut("PRS-T");
    const barkodAc = async () => { await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.locator('button:has-text("Barkod Okut"):visible').click(); await s.waitForTimeout(500); await okut("PRS-T"); };
    return { s, durum, yaz, okut, barkodAc, kapat: () => a.tarayici.close().catch(() => {}) };
  };
  // Sunucudaki bekleme: K1 ana satırı "tamamlandı" olana ya da süre dolana kadar (ms).
  const anaSatirBekle = async (no, enCok = 10000) => { const t0 = Date.now();
    while (Date.now() - t0 < enCok) { const x = await sayi(no); if (/\/true$/.test(x.ana_satir || "") || x.teslim > 0 || x.stok_hareket > 0) return Date.now() - t0; await new Promise((r) => setTimeout(r, 150)); }
    return -1;
  };
  const kesintiK = async (harf, gec, desen) => {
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
    const B = await oturum(g);
    await B.s.waitForTimeout(6000);
    await B.yaz(`${harf}2 · aynı cihazda yeniden açıldı (6 sn)`, ["K1"]);
    await B.s.waitForTimeout(80000);
    await B.yaz(`${harf}3 · 80 sn sonra (dakikalık gönderim)`, ["K1"]);
    await B.okut("K1", 6000);
    await B.yaz(`${harf}4 · kullanıcı K1'i yeniden okuttu`, ["K1"]);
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
