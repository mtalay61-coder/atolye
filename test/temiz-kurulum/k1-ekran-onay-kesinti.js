// K-1 EKRAN ÖLÇÜMÜ — ONAY ÇÖZÜMLEYİCİSİNİN İKİ KESİNTİ NOKTASI (19 Aralık 2026; K1E_YALNIZ=ONAYKS). Gerçek-pg-köprü + Chromium. YALNIZ YEREL.
// Kullanıcı: "DENE'den önce 972'nin onay çözümleyicisinde yalnız iki kesinti noktasını hedefli doğrula:
//   · Asıl işlem sunucuda tamamlandıktan, belirsiz kayıt cihazdan kaldırılmadan önce sayfa kapanırsa işlem tekrarlanmıyor mu?
//   · Aynı hesabın iki sekmesi/cihazı belirsiz kararı birlikte çözerse mükerrer işlem engelleniyor mu?
//   Mevcut sunucu idempotensi bunları karşılıyorsa kanıtını göster; yeni mekanizma veya tam regresyon başlatma."
// YENİ MEKANİZMA YOK — yalnız ölçüm. 972 kodu (075 `onayBelirsizCoz`): kayıt SİLİNİR, AYNI eşzamanlı blokta işlem BAŞLATILIR; asıl işlemin
// sunucu yazmaları ondan SONRA gider. Yani "sunucu tamam + kayıt duruyor" penceresi kod sırasıyla yok; en yakın iki gerçek pencere ölçülür:
//   KS1  sonra: kayıt silindi, ürün silme (DELETE urunler) SUNUCUDA İŞLENDİ, yanıt gelmeden sayfa yeniden yüklendi → tekrar var mı?
//   KS1b önce : kayıt silindi, işlemin İLK sunucu yazması gönderilmeden sayfa yeniden yüklendi → işlem kayboluyor mu? (ters risk)
//   KS1c idempotens sondası (YAPAY): tamamlanmış kararın belirsiz kaydı elle geri konur → çözümleyici işlemi İKİNCİ kez başlatır; sunucu ve
//        istemci ne yapar (ürün / çöp / niyet sayıları)? İki sekme kapısı olmasaydı (kilit servisi olmayan tarayıcı) olacak olanın ölçüsü.
//   KS2  aynı tarayıcı, iki sekme: A'da belirsiz kayıt; B açılır (tek sekme kapısı 099 — kilit ekranı mı?); A çözer; A kapanınca B açılır.
//        Mükerrer yazma / çöp var mı? İki CİHAZ (ayrı yerel depo) ÖLÇÜLMEDİ (kullanıcı: "iki ayrı cihazın aynı belirsiz işlemi çözmesi henüz
//        ölçülmüş sayılmasın"; OE5 yalnız ikinci KARARIN reddini gösterir, işlemin iki cihazda çözülmesini değil).
// 1.744.973 (KS1b kalıcı düzeltme — kullanıcı: "Kalıcı işlem kaydı, asıl işlemin sunucuda tamamlandığı doğrulanmadan kaldırılmasın"):
// kayıt artık silinmez, "uygulama" aşamasına geçer; ölçütler buna göre: KS1 kesinti anında kayıt VAR (uygulama + çöp kaydı), yeniden açılışta
// işlem yeniden BAŞLATILMAZ, yalnız sunucu sorulur → doğrulanınca kayıt silinir, tek "uygulandı (bir kez)". KS1b: kayıt korunur, panelde
// "eksik" + "Tamamla / Yeniden dene"; tıklayınca aynı çöp kaydıyla tamamlanır (çöp 1, niyet 1/0, yeni onay isteği yok).
// K1E_KS_ESKI=1: 972 ölçütleri (karşılaştırma için).
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
async function onayKesinti(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu, izle, istekler, oturum, EP, sub } = X;
  execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M15-onay-cek-erisim.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  // 974: K1E_M18=1 → M18 (onay_karar_uygula) M15'in üstüne kurulur (taban m18_taban = k26_k1 + M12..M17).
  if (process.env.K1E_M18 === "1") execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M18-onay-uygula.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  const KUL = [{ id: "u-onayper", kullaniciAdi: "onayper", ad: "Onay Personel", eposta: "onayper@atolye.local", rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, duzenleme: true } } }];
  for (const k of KUL) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(k.eposta), k.eposta]);
  const hz = [];
  const adim = async (ad, sql, p) => { const y = await oturum(EP.yon, sql, p); hz.push(`${ad}:${y.ok ? "ok" : `${y.kod} ${kisa(y.ileti, 90)}`}`); return y; };
  await adim("kullanıcılar", "update tanimlar set veri = jsonb_set(jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb), '{onaySistemiAcik}', 'true') where id = 'tekil'", [JSON.stringify(KUL)]);
  await adim("ürünler", "select public.korumali_yaz('urunler', $1::jsonb)", [JSON.stringify([1, 2, 3].map((n) => ({ alanlar: { id: `u-ks-${n}`, ad: `KS Urun ${n}`, kategori: "Mamul", birim: "Adet", olcu_tipi: "Tek" } })))]);
  not(`fikstür (Yönetici oturumu): ${hz.join(" · ")}`);
  if (!hz.every((x) => /:ok$/.test(x))) { olc("KS0 fikstür", "hepsi ok", hz.join(" · "), false); return; }

  const toastBetik = () => { document.addEventListener("DOMContentLoaded", () => { const gor = new WeakMap();
    new MutationObserver(() => { document.querySelectorAll("[data-toast]").forEach((x) => { const m = x.innerText.replace(/\s+/g, " ").trim(); if (m && gor.get(x) !== m) { gor.set(x, m); if (window.__toastKaydet) window.__toastKaydet(m); } }); })
      .observe(document.body, { childList: true, subtree: true, characterData: true }); }); };
  // ag: onaylar için yanıt kaybı / bağlantı yok; ks: ürün işleminin sunucu yazmalarında kesinti noktası.
  const ag = { kayip: 0, kesik: false, kayipIslenen: 0 };
  const ks = { mod: null, tetik: false, bekleyen: null, ani: "" };
  const ou = { mod: null, islenen: 0, tutulan: [] };
  const kur = (etiket) => async (s, k) => {
    await s.addInitScript(KALICI); await s.addInitScript(toastBetik);
    await s.route(/\/rest\/v1\/onaylar/, async (r) => {
      const q = r.request(); const yazma = q.method() !== "GET";
      if (yazma && ag.kayip > 0) { ag.kayip -= 1; await k.__yanitla(q); ag.kayipIslenen += 1; return r.abort("failed"); }
      if (ag.kesik) return r.abort("failed");
      return r.fallback();
    });
    // 974 (M18): rpc/onay_karar_uygula — ou.mod "kayip": sunucuda İŞLENİR, yanıt düşer; "tut": istek bekletilir (KS4 iki bağlam aynı anda bırakır).
    await s.route(/\/rest\/v1\/rpc\/onay_karar_uygula/, async (r) => {
      const q = r.request();
      if (ou.mod === "kayip") { ou.mod = null; ou.islenen += 1; await k.__yanitla(q); return r.abort("failed"); }
      if (ou.mod === "kayipHep") { ou.islenen += 1; await k.__yanitla(q); return r.abort("failed"); }   // istemcinin kendi yeniden denemeleri de düşer
      if (ou.mod === "gitmez") { ou.islenen += 1; return undefined; }   // sunucuya HİÇ gitmez, yanıt da gelmez (sayfa bu hâlde yenilenir)
      if (ou.mod === "tut") { ou.tutulan.push({ r, q, k, etiket }); return undefined; }
      return r.fallback();
    });
    // Asıl işlem yolu: rpc/cop_yaz (niyet / yayın) + DELETE urunler. Kesinti anında yerel depodaki belirsiz kayıt da okunur.
    await s.route(/\/rest\/v1\/(urunler|rpc\/cop_yaz)/, async (r) => {
      const q = r.request(); const yol = q.url().replace(/^.*\/rest\/v1\//, "").split("?")[0];
      if (!ks.mod || ks.tetik || q.method() === "GET" || q.method() === "HEAD") return r.fallback();
      if (ks.mod === "sonra" && q.method() === "DELETE" && /^urunler/.test(yol)) {
        await k.__yanitla(q);   // sunucuda İŞLENDİ (köprü işlemi kendi bağlantısında commit eder)
        ks.ani = await s.evaluate(() => Object.keys(localStorage).filter((x) => /onay:karar-belirsiz/.test(x)).map((x) => localStorage.getItem(x)).join(" ")).catch((e) => `okunamadı ${e.message}`);
        ks.tetik = etiket; ks.bekleyen = r; return undefined;   // yanıt VERİLMEZ — sayfa bu hâldeyken yeniden yüklenir
      }
      if (ks.mod === "once" && q.method() === "POST" && /cop_yaz/.test(yol)) {
        ks.ani = await s.evaluate(() => Object.keys(localStorage).filter((x) => /onay:karar-belirsiz/.test(x)).map((x) => localStorage.getItem(x)).join(" ")).catch((e) => `okunamadı ${e.message}`);
        ks.tetik = etiket; ks.bekleyen = r; return undefined;   // sunucuya HİÇ gitmedi
      }
      return r.fallback();
    });
  };
  const ac = async (kullanici, etiket) => {
    const e = await ekranAc(X.DB, { kullanici, adres: O.TEST_KOK + "test.html", mudahale: kur(etiket) });
    const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    izle(s, () => etiket);
    e.toastlar = []; await s.exposeFunction("__toastKaydet", (m) => e.toastlar.push({ m, t: Date.now() }));
    await bekle(s, 3000);
    return e;
  };
  // İKİNCİ SEKME AYNI BAĞLAMDA (aynı yerel depo, aynı Web Locks): uygulamaAc'ın açtığı tarayıcı yerine A'nın bağlamı verilir.
  const pw = require("playwright");
  const ikinciSekme = async (A, etiket) => {
    const asil = pw.chromium.launch; const baglam = A.sayfa.context();
    pw.chromium.launch = async () => ({ newContext: async () => baglam, close: async () => {} });
    try { return await ac("Yönetici", etiket); } finally { pw.chromium.launch = asil; }
  };
  const onayDb = (urun) => c.query("select id, durum, veri->>'kararTarihi' kt from onaylar where veri->'uygulaParametreleri'->>'productId' = $1", [urun]).then((r) => r.rows);
  const urunVar = (id) => deger("select count(*)::int from urunler where id = $1", [id]);
  const copSay = (id) => deger("select count(*)::int from cop where veri::text like $1", [`%${id}%`]).catch(() => -1);
  const niyetSay = (id) => deger("select count(*)::int || '/' || count(*) filter (where yayin is null)::int from cop_niyet where kaynak_tablo = 'urunler' and kaynak_id = $1", [id]).catch((e) => `? ${kisa(e.message, 40)}`);
  // Tanımlar › Çöp Kutusu kartı (966: tamamlanmamış silme "Silme bekliyor" / "Sunucuya gitmedi" diye yazılır) — k1-ekran-cop.js kalıbı.
  const copKarti = async (s, metin) => {
    await s.locator('button[title="Tanımlar / Ayarlar"]').first().click().catch(() => {}); await bekle(s, 1500);
    await s.locator('[data-tanim-sekme="cop"]').first().click().catch(() => {}); await bekle(s, 1500);
    return s.evaluate((m) => { const k = [...document.querySelectorAll("[data-cop-kart]")].find((x) => (x.getAttribute("data-cop-kart") || "").includes(m) || (x.innerText || "").includes(m));
      if (!k) return "kart yok"; const d = k.querySelector("[data-cop-durum]"); return `kart var · durum ${d ? d.getAttribute("data-cop-durum") + " «" + d.innerText.replace(/\s+/g, " ").trim() + "»" : "yok (tamamlanmış silme gibi)"}`; }, metin).catch((e) => `okunamadı ${e.message}`);
  };
  const urunListede = (s, ad) => s.evaluate((ad) => document.body.innerText.includes(ad)).catch(() => null);
  const durumu = async (id) => `ürün ${await urunVar(id)} · çöp ${await copSay(id)} · niyet(toplam/yayınsız) ${await niyetSay(id)}`;
  const yenidenAc = async (s) => {
    await s.reload();
    await s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
    await s.waitForFunction(() => document.body && !document.body.innerText.includes("Yükleniyor"), null, { timeout: 20000 }).catch(() => {});
    await bekle(s, 2500); await X.girisYap(s, "Yönetici").catch(() => {}); await bekle(s, 1500);
  };
  const bekleSunucu = async (s, kosul, ms = 12000) => { for (let t = 0; t < ms; t += 500) { if (await kosul()) return true; await bekle(s, 500); } return false; };
  const kayitlar = (s) => s.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /onay:karar-belirsiz/.test(k)).map((k) => [k, localStorage.getItem(k)]))).catch(() => ({}));
  const kayitMetni = async (s) => Object.values(await kayitlar(s)).join(" ");
  const yeniIleti = (e, t0) => e.toastlar.slice(t0).map((x) => x.m);
  const yazmalar = (i0, id) => istekler.slice(i0).filter((x) => /urunler|cop|korumali|urun_/.test(x.yol) && !/_oku$/.test(x.yol) && !/^(GET|HEAD)$/.test(x.q.method()))
    .map((x) => `${x.etiket || ""}${x.q.method()} ${x.yol}:${x.kod}`);
  const panel = async (s) => { if (await s.locator('text="Bekleyen onay isteği yok."').count() || await s.locator('div:text-is("Onay Bekleyenler")').count()) return;
    await s.locator('button[title="Onay Bekleyenler"]').first().click().catch(() => {}); await bekle(s, 1200); };
  const karar = async (s, urunAd, dugme) => s.evaluate(([ad, d]) => {
    const kutu = [...document.querySelectorAll("div")].filter((x) => x.innerText && x.innerText.includes(`"${ad}" ürününü sil`) && x.querySelectorAll("button").length === 2).pop();
    if (!kutu) return false; const b = [...kutu.querySelectorAll("button")].find((x) => x.innerText.trim() === d); if (!b) return false; b.click(); return true;
  }, [urunAd, dugme]);
  // Belirsiz karar üretir (YK2a kalıbı): yanıt kaybı + bağlantı yok → sunucu Onaylandı, kayıt VAR, işlem uygulanmadı.
  const belirsizUret = async (A, n) => {
    await panel(A.sayfa); ag.kayip = 1; ag.kayipIslenen = 0; ag.kesik = true;
    const tik = await karar(A.sayfa, `KS Urun ${n}`, "Onayla"); await bekle(A.sayfa, 9000);
    const db = await onayDb(`u-ks-${n}`); const kayit = await kayitMetni(A.sayfa);
    const tamam = tik && ag.kayipIslenen === 1 && db[0] && db[0].durum === "Onaylandı" && (await urunVar(`u-ks-${n}`)) === 1 && kayit.includes(db[0].id);
    not(`belirsiz üretildi u-ks-${n}: tık ${tik} · işlenen ${ag.kayipIslenen} · ${db[0] && db[0].durum} · ürün ${await urunVar(`u-ks-${n}`)} · kayıt ${kayit ? "VAR" : "yok"} → ${tamam ? "hazır" : "HAZIR DEĞİL"}`);
    return tamam;
  };

  // ═══════ istekler: personel üç ürün için silme onayı ister ═══════
  const P = await ac("onayper", "onayper");
  for (const n of [1, 2, 3]) {
    const ad = `KS Urun ${n}`;
    await O.modulAc(P.sayfa, "Ürün Stok").catch(() => {}); await bekle(P.sayfa, 1200);
    await P.sayfa.locator(`text=${ad}`).first().click().catch((e) => not(`ürün satırı yok: ${kisa(e.message, 80)}`)); await bekle(P.sayfa, 1000);
    await P.sayfa.locator(`[data-urun-kart-serit="${ad}"]`).first().click({ button: "right" }).catch(() => {}); await bekle(P.sayfa, 600);
    await P.sayfa.locator("text=Ürünü sil").first().click().catch(() => {}); await bekle(P.sayfa, 800);
    await P.sayfa.locator('button:has-text("Evet, Sil")').first().click().catch(() => {});
    await bekleSunucu(P.sayfa, async () => (await onayDb(`u-ks-${n}`)).length > 0);
  }
  const ist = {}; for (const n of [1, 2, 3]) ist[n] = ((await onayDb(`u-ks-${n}`))[0] || {}).id;
  not(`istekler: ${JSON.stringify(ist)}`);
  await P.tarayici.close();
  if (!ist[1] || !ist[2] || !ist[3]) { olc("KS0 istekler", "üç istek", JSON.stringify(ist), false); return; }

  const A = await ac("Yönetici", "A:");

  // ═══════ KS1 — işlem sunucuda tamamlandı, yanıt gelmeden sayfa yeniden yüklendi ═══════
  let ks1Kayit = {};
  if (await belirsizUret(A, 1)) {
    ks1Kayit = await kayitlar(A.sayfa);   // KS1c için saklanır
    ag.kesik = false; ks.mod = "sonra"; ks.tetik = false; ks.ani = ""; const i0 = istekler.length; const t0 = A.toastlar.length;
    await A.sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
    for (let t = 0; t < 15000 && !ks.tetik; t += 250) await bekle(A.sayfa, 250);
    const anDurum = await durumu("u-ks-1"); const anKayit = ks.ani;
    const yazAn = yazmalar(i0);
    ks.mod = null; const r = ks.bekleyen; ks.bekleyen = null;
    const i1 = istekler.length; const t1 = A.toastlar.length;
    await yenidenAc(A.sayfa); if (r) r.abort("failed").catch(() => {});
    await bekle(A.sayfa, 8000);
    const kayit = await kayitMetni(A.sayfa); const yazSonra = yazmalar(i1); const m = yeniIleti(A, t1);
    const ESKI = process.env.K1E_KS_ESKI === "1";
    const anUyg = /"asama":"uygulama"/.test(anKayit) && /"copKayit":\{"id":"cop/.test(anKayit);
    if (!ESKI) olc("KS1 asıl işlem sunucuda tamamlandı (DELETE urunler işlendi), yanıt gelmeden sayfa yeniden yüklendi (973)",
      "kesinti anında kayıt VAR (asama uygulama + çöp kaydı); yeniden açılışta işlem yeniden BAŞLATILMAZ ('başlatıldı' iletisi yok), sunucu sorulur → kayıt silinir, tek 'uygulandı (bir kez)' iletisi; ikinci çöp / niyet yok (çöp 1, niyet 1/0), ürün 0",
      `tetik ${!!ks.tetik} · kesinti anı: ${anDurum} · yerel kayıt uygulama+çöp ${anUyg} · o ana dek yazmalar ${yazAn.join(",") || "-"} · ilk iletiler ${kisa(yeniIleti(A, t0).slice(0, 3).join(" ‖ "), 140)} · yeniden açılış sonrası yazmalar ${yazSonra.join(",") || "-"} · kayıt '${kisa(kayit, 40)}' · ${await durumu("u-ks-1")} · iletiler ${kisa(m.join(" ‖ "), 220)}`,
      !!ks.tetik && anUyg && !kayit && (await urunVar("u-ks-1")) === 0 && (await copSay("u-ks-1")) === 1 && (await niyetSay("u-ks-1")) === "1/0"
        && !m.some((x) => /başlatıldı/.test(x)) && m.filter((x) => /doğrulandı — uygulandı \(bir kez\)/.test(x)).length === 1);
    else olc("KS1 asıl işlem sunucuda tamamlandı (DELETE urunler işlendi), yanıt gelmeden sayfa yeniden yüklendi",
      "kesinti anında belirsiz kayıt ZATEN yok (kod sırası: önce kayıt silinir); yeniden açılışta onay işlemi TEKRARLANMAZ: çözümleyici yeniden çalışmaz ('uygulandı' iletisi yok), sunucuda ikinci çöp / niyet yok (çöp 1, niyet 1/0), ürün 0. Yarıda kalan yazmanın bekleyen defterden yeniden gönderilmesi ayrıca yazılır (sunucu durumu değişmemeli)",
      `tetik ${!!ks.tetik} · kesinti anı: ${anDurum} · yerel kayıt '${kisa(anKayit, 60)}' · o ana dek yazmalar ${yazAn.join(",") || "-"} · ilk iletiler ${kisa(yeniIleti(A, t0).slice(0, 3).join(" ‖ "), 120)} · yeniden açılış sonrası yazmalar ${yazSonra.join(",") || "-"} · kayıt '${kisa(kayit, 40)}' · ${await durumu("u-ks-1")} · iletiler ${kisa(m.join(" ‖ "), 200)}`,
      !!ks.tetik && !anKayit && !kayit && (await urunVar("u-ks-1")) === 0 && (await copSay("u-ks-1")) === 1 && (await niyetSay("u-ks-1")) === "1/0" && !m.some((x) => /uygulandı/.test(x)));
  } else olc("KS1 asıl işlem sunucuda tamamlandı, sayfa yeniden yüklendi", "belirsiz kayıt hazır", "hazırlanamadı", false);

  // ═══════ KS1c — idempotens sondası (YAPAY): tamamlanmış kararın kaydı geri konur ═══════
  if (Object.keys(ks1Kayit).length) {
    const once = await durumu("u-ks-1");
    await A.sayfa.evaluate((x) => { for (const [k, v] of Object.entries(x)) localStorage.setItem(k, v); }, ks1Kayit);
    const i0 = istekler.length; const t0 = A.toastlar.length;
    await yenidenAc(A.sayfa); await bekle(A.sayfa, 9000);
    const m = yeniIleti(A, t0); const yz = yazmalar(i0); const sonra = await durumu("u-ks-1");
    olc("KS1c idempotens sondası (yapay): tamamlanmış kararın belirsiz kaydı elle geri kondu → işlem İKİNCİ kez başlatılır",
      "ölçüm (tek kabul ölçütü: sunucu durumu değişmez — ürün 0, çöp ve niyet sayıları aynı)",
      `önce ${once} · sonra ${sonra} · yazmalar ${yz.join(",") || "-"} · kayıt '${kisa(await kayitMetni(A.sayfa), 40)}' · iletiler ${kisa(m.join(" ‖ "), 220)}`,
      once === sonra);
  }

  // ═══════ KS1b — kayıt silindi, işlemin ilk sunucu yazması gitmeden sayfa yeniden yüklendi (ters risk) ═══════
  if (await belirsizUret(A, 3)) {
    ag.kesik = false; ks.mod = "once"; ks.tetik = false; ks.ani = ""; const i0 = istekler.length;
    await A.sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
    for (let t = 0; t < 15000 && !ks.tetik; t += 250) await bekle(A.sayfa, 250);
    const anDurum = await durumu("u-ks-3"); const anKayit = ks.ani; const yazAn = yazmalar(i0);
    ks.mod = null; const r = ks.bekleyen; ks.bekleyen = null;
    const i1 = istekler.length; const t1 = A.toastlar.length;
    await yenidenAc(A.sayfa); if (r) r.abort("failed").catch(() => {});
    await bekle(A.sayfa, 10000);
    const yz = yazmalar(i1); const m = yeniIleti(A, t1); const db = await onayDb("u-ks-3");
    const sonuc = await durumu("u-ks-3");
    const kayip = (await urunVar("u-ks-3")) === 1 && db[0] && db[0].durum === "Onaylandı";
    const listede = await urunListede(A.sayfa, "KS Urun 3"); const cop3 = await copKarti(A.sayfa, "KS Urun 3");
    if (process.env.K1E_KS_ESKI !== "1") {
      // 973: kayıt korunmuş olmalı; sunucu "eksik" demeli; otomatik "uygulandı" yok. Ardından panelden "Tamamla / Yeniden dene".
      const kayitSonra = await kayitMetni(A.sayfa);
      await panel(A.sayfa); await bekle(A.sayfa, 800);
      const pDurum = await A.sayfa.locator("[data-onay-uygulama]").first().getAttribute("data-onay-uygulama-durum").catch(() => "yok");
      const tamamlaVar = await A.sayfa.locator("[data-onay-tamamla]").count();
      const rozet = await A.sayfa.locator('button[title="Onay Bekleyenler"] .mono').first().innerText().catch(() => "-");
      olc("KS1b (973) ilk sunucu yazması GİTMEDEN sayfa yeniden yüklendi — kayıt korunur, tamamlanmadığı sunucudan anlaşılır",
        "kayıt VAR (uygulama + aynı çöp kaydı); sunucu ürün 1 · istek Onaylandı; panel durumu 'eksik' + 'Tamamla / Yeniden dene' düğmesi; 'uygulandı' iletisi YOK",
        `tetik ${!!ks.tetik} · kesinti anı: ${anDurum} · kesinti anı kayıt uygulama+çöp ${/"asama":"uygulama"/.test(anKayit) && /"copKayit":\{"id":"cop/.test(anKayit)} · o ana dek yazmalar ${yazAn.join(",") || "-"} · sonra yazmalar ${yz.join(",") || "-"} · sunucu ${db[0] && db[0].durum} · ${sonuc} · kayıt uygulama ${/"asama":"uygulama"/.test(kayitSonra)} · panel durum ${pDurum} · Tamamla ${tamamlaVar} · rozet ${rozet} · iletiler ${kisa(m.join(" ‖ "), 200)}`,
        /"asama":"uygulama"/.test(kayitSonra) && kayip && pDurum === "eksik" && tamamlaVar === 1 && !m.some((x) => /uygulandı/.test(x)));
      const copIdOnce = (kayitSonra.match(/"copKayit":\{"id":"(cop[^"]+)"/) || [])[1];
      const i2 = istekler.length; const t2 = A.toastlar.length; const onaySayi = (await onayDb("u-ks-3")).length;
      await A.sayfa.locator("[data-onay-tamamla]").first().click().catch((e) => not(`Tamamla tıklanamadı: ${kisa(e.message, 80)}`));
      await bekleSunucu(A.sayfa, async () => !(await kayitMetni(A.sayfa)), 20000); await bekle(A.sayfa, 1500);
      const yz2 = yazmalar(i2); const m2 = yeniIleti(A, t2);
      const copIdSunucu = await deger("select string_agg(id, ',') from cop where veri::text like '%u-ks-3%'").catch(() => "?");
      olc("KS1b-T 'Tamamla / Yeniden dene' (yeni onay istemeden, aynı çöp kaydıyla)",
        "ürün 0 · çöp 1 (kimliği kayıttaki çöp kaydı) · niyet 1/0 · yeni onay isteği yok · kayıt silindi · tek 'uygulandı (bir kez)' iletisi (sunucu doğrulamasından sonra), doğrulamadan önce yerel 'silindi' iletisi yok",
        `yazmalar ${yz2.join(",") || "-"} · ${await durumu("u-ks-3")} · çöp kimliği sunucu ${copIdSunucu} / kayıt ${copIdOnce} · onay satırı ${onaySayi}→${(await onayDb("u-ks-3")).length} · kayıt '${kisa(await kayitMetni(A.sayfa), 40)}' · iletiler ${kisa(m2.join(" ‖ "), 220)}`,
        (await urunVar("u-ks-3")) === 0 && (await copSay("u-ks-3")) === 1 && (await niyetSay("u-ks-3")) === "1/0" && copIdSunucu === copIdOnce
          && (await onayDb("u-ks-3")).length === onaySayi && !(await kayitMetni(A.sayfa)) && m2.filter((x) => /doğrulandı — uygulandı \(bir kez\)/.test(x)).length === 1
          && !m2.some((x) => /silindi — Tanımlar/.test(x)));   // 973: zincirin yerel "silindi" iletisi onay yolunda yok
      await goruntu(A.sayfa, "ks1b-tamamla");
    } else
    olc("KS1b kayıt silindi, işlemin ilk sunucu yazması GİTMEDEN sayfa yeniden yüklendi",
      "işlem kaybolmaz: yeniden açılışta ya tamamlanır ya da yeniden karar / inceleme yolu görünür (onaylı istek + duran ürün sessizce kalmaz)",
      `tetik ${!!ks.tetik} · kesinti anı: ${anDurum} · yerel kayıt '${kisa(anKayit, 40)}' · o ana dek yazmalar ${yazAn.join(",") || "-"} · sonra yazmalar ${yz.join(",") || "-"} · sunucu ${db[0] && db[0].durum} · ${sonuc} · ekranda ürün metni ${listede} · Çöp Kutusu: ${cop3} · kayıt '${kisa(await kayitMetni(A.sayfa), 40)}' · iletiler ${kisa(m.join(" ‖ "), 200)}`,
      !kayip);
    await goruntu(A.sayfa, "ks1b-sonra");
  } else olc("KS1b kayıt silindi, ilk yazma gitmeden yeniden yükleme", "belirsiz kayıt hazır", "hazırlanamadı", false);

  // ═══════ KS2 — aynı tarayıcıda iki sekme ═══════
  if (await belirsizUret(A, 2)) {
    const i0 = istekler.length;
    const B = await ikinciSekme(A, "B:");
    const bIstek = []; B.sayfa.on("request", (q) => { if (/\/rest\/v1\//.test(q.url())) bIstek.push(`${q.method()} ${q.url().replace(/^.*\/rest\/v1\//, "").split("?")[0]}`); });
    await bekle(B.sayfa, 3000);
    const bKilit = await B.sayfa.locator("[data-sekme-kilidi]").count().catch(() => -1);
    const bOrtak = (await kayitMetni(B.sayfa)).includes(ist[2]);
    const bOnce = bIstek.length;
    // Bağlantı gelir; İKİ sekmede de çevrim içi olayı ve görünürlük olayı tetiklenir.
    ag.kesik = false; const tA = A.toastlar.length; const tB = B.toastlar.length;
    for (const s of [A.sayfa, B.sayfa]) await s.evaluate(() => { window.dispatchEvent(new Event("online")); document.dispatchEvent(new Event("visibilitychange")); }).catch(() => {});
    await bekleSunucu(A.sayfa, async () => (await urunVar("u-ks-2")) === 0, 15000);
    await bekleSunucu(A.sayfa, async () => !(await kayitMetni(A.sayfa)), 20000); await bekle(A.sayfa, 1500);   // 973: kayıt doğrulamayla silinir
    const araDurum = await durumu("u-ks-2"); const araYaz = yazmalar(i0);
    // A kapanır → B kilidi alır, uygulama açılır, çözümleyici B'de çalışır (kayıt artık yok olmalı).
    const i1 = istekler.length;
    await A.sayfa.close().catch(() => {});
    await bekle(B.sayfa, 4000); await X.girisYap(B.sayfa, "Yönetici").catch(() => {}); await bekle(B.sayfa, 9000);
    const bKilitSonra = await B.sayfa.locator("[data-sekme-kilidi]").count().catch(() => -1);
    const bOnay = bIstek.filter((x) => /onaylar/.test(x)).length;
    const sonYaz = yazmalar(i1); const mA = yeniIleti(A, tA); const mB = yeniIleti(B, tB);
    const tumYaz = yazmalar(i0); const delSay = tumYaz.filter((x) => /DELETE urunler/.test(x)).length;
    olc("KS2 aynı tarayıcıda iki sekme: belirsiz karar birlikte çözülmeye çalışılır",
      "B açılışta KİLİT EKRANINDA (tek sekme kapısı 099), istek göndermez, çözümleyici B'de çalışmaz; işlem A'da BİR KEZ uygulanır; A kapanınca B açılır ama kayıt yok → yazma yok; DELETE urunler toplam 1; çöp 1",
      `B kilit ekranı ${bKilit} · aynı yerel depo (B kaydı görüyor) ${bOrtak} · B kilitliyken REST isteği ${bOnce} · ara: ${araDurum} · A/B yazmaları ${araYaz.join(",") || "-"} · A kapandıktan sonra B kilit ${bKilitSonra}, B onaylar istekleri ${bOnay}, yazmalar ${sonYaz.join(",") || "-"} · DELETE urunler toplam ${delSay} · son ${await durumu("u-ks-2")} · kayıt '${kisa(await kayitMetni(B.sayfa), 40)}' · A iletileri ${kisa(mA.join(" ‖ "), 120)} · B iletileri ${kisa(mB.join(" ‖ "), 120)}`,
      bKilit === 1 && bOrtak && bOnce === 0 && delSay === 1 && (await urunVar("u-ks-2")) === 0 && (await copSay("u-ks-2")) === 1 && !sonYaz.length && bKilitSonra === 0
        && mA.filter((x) => /uygulandı/.test(x)).length === 1 && !mB.some((x) => /uygulandı/.test(x)));
    await B.tarayici.close().catch(() => {});
  } else olc("KS2 iki sekme", "belirsiz kayıt hazır", "hazırlanamadı", false);
  await A.tarayici.close().catch(() => {});
  if (process.env.K1E_KS_ESKI !== "1") await maliOlcum(X, { ac, panel, yenidenAc, kayitMetni, yeniIleti, onayDb, ou });
}

// ═══════ KS3 / KS4 — MALİ TÜR (muhasebeHesapSil) SUNUCUDA (974, M18 onay_karar_uygula) ═══════
// 973'te muhasebe işlemi App belleğinde bir görevdi ve YALNIZ Muhasebe ekranı açıkken çalışıyordu (KS3a-İ bulgusu: ekran açılmazsa
// "Onaylandı" görünüp kasa duruyordu). 974'te karar + işlem tek sunucu çağrısıdır; ölçütler:
//   KS3a  Muhasebe ekranı hiç açılmadan onay → sunucuda uygulandı (kasa pasif, çöp 1, onay_uygulama uygulandi), kayıt kalmaz, "bir kez";
//         sayfa yenilenince yeniden yapılmaz.
//   KS3b  yanıt kaybı (sunucu İŞLEDİ, yanıt düştü) → "sonuç BİLİNMİYOR", kayıt "belirsiz"; yenilemede aynı istek kimliği → "zaten",
//         kayıt silinir, çöp / uygulama tek.
//   KS3c  hiç gönderilmedi (yazma kapısı) → "GÖNDERİLMEDİ", kayıt "gonderilmedi", sunucu değişmedi; kapı açılınca "Sunucuya sor" uygular.
//   KS3d  ret: istek açıldıktan sonra kasa değişti → "istek açıldıktan sonra kayıt değişti", istek Bekliyor, sunucu değişmedi, kayıt yok.
//   KS3e  eski (973) "Onaylandı fakat uygulanmadı" kaydı → sunucu incelemeye ayırır; panel "inceleme"; kapatma kasayı SİLMEZ, uygulanmış saymaz.
//   KS4   iki AYRI tarayıcı (ayrı yerel depo — iki cihaz yerine) aynı onayı aynı anda onaylar → biri uygulandı, öteki zaten; çöp 1.
async function maliOlcum(X, h) {
  const { c, olc, not, kisa, bekle, O, deger, oturum } = X;
  const { ac, panel, yenidenAc, kayitMetni, yeniIleti, ou } = h;
  const per = "onayper@atolye.local";
  const fx = [];
  const HARF = ["a", "f", "b", "g", "c", "d", "e", "4"];
  const y1 = await c.query(`insert into public.kas_hesap (id, tur, sira, veri, olusturan) values ${HARF.map((x, i) => `('K-KS3${x}', 'kasa', ${i + 2}, '{"ad": "KS3${x} Kasa", "paraBirimi": "TRY"}', 'fikstur')`).join(", ")}`)
    .then((r) => ({ ok: r.rowCount === HARF.length, kod: "satır", ileti: String(r.rowCount) }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
  fx.push(`kasalar:${y1.ok ? "ok" : `${y1.kod} ${kisa(y1.ileti, 80)}`}`);
  const istekV = {};
  for (const x of HARF) {
    const v = { id: `onay-ks3${x}`, kullaniciId: "u-onayper", kullaniciAd: "Onay Personel", modul: "muhasebe", islemTipi: "Sil", aciklama: `"KS3${x} Kasa" kasasını sil`,
      uygulaTipi: "muhasebeHesapSil", uygulaParametreleri: { tur: "kasa", id: `K-KS3${x}` }, tarih: new Date().toISOString(), durum: "Bekliyor" };
    istekV[x] = v;
    const y = await oturum(per, "insert into onaylar (id, veri, durum) values ($1, $2::jsonb, 'Bekliyor') returning 1", [v.id, JSON.stringify(v)]);
    fx.push(`istek ${x}:${y.ok ? "ok" : `${y.kod} ${kisa(y.ileti, 80)}`}`);
  }
  const gor = await deger("select count(*)::int from onay_uygulama where onay_id like 'onay-ks3%' and hedef is not null").catch((e) => `? ${e.message}`);
  fx.push(`görüntü:${gor === HARF.length ? "ok" : gor}`);
  not(`KS3 fikstür: ${fx.join(" · ")}`);
  if (!fx.every((x) => /:ok$/.test(x))) { olc("KS3 fikstür", "hepsi ok", fx.join(" · "), false); return; }

  const kasaVar = (id) => deger("select count(*)::int from muhasebe, jsonb_array_elements(veri -> 'kasalar') k where k ->> 'id' = $1", [id]);
  const sunucu = async (x) => {
    const r = (await c.query(`select o.durum, u.durum ud, u.istek_id, (select count(*)::int from cop where id = 'cop-onay-' || o.id) cop,
      (select count(*)::int from cop_niyet where kaynak_id = $2) niyet, (select aktif from kas_hesap where id = $2) aktif
      from onaylar o left join onay_uygulama u on u.onay_id = o.id where o.id = $1`, [`onay-ks3${x}`, `K-KS3${x}`])).rows[0] || {};
    return `istek ${r.durum} · uygulama ${r.ud} ${r.istek_id || "-"} · kasa aktif ${r.aktif} · görünümde ${await kasaVar(`K-KS3${x}`)} · çöp ${r.cop} · niyet ${r.niyet}`;
  };
  const onayla = (s, ad) => s.evaluate((ad) => {
    const kutu = [...document.querySelectorAll("div")].filter((x) => x.innerText && x.innerText.includes(`"${ad}" kasasını sil`) && x.querySelectorAll("button").length === 2).pop();
    if (!kutu) return false; const b = [...kutu.querySelectorAll("button")].find((x) => x.innerText.trim() === "Onayla"); if (!b) return false; b.click(); return true; }, ad);
  const uyg = (s, id) => s.evaluate((id) => { const e = document.querySelector(`[data-onay-uygulama="${id}"]`); return e ? `${e.getAttribute("data-onay-uygulama-durum")} «${e.innerText.replace(/\s+/g, " ").trim().slice(0, 200)}»` : "panelde yok"; }, id).catch(() => "okunamadı");
  const sor = async (s) => { await panel(s); await s.locator("[data-onay-sor]").first().click().catch(() => {}); await bekle(s, 5000); };
  const Y = await ac("Yönetici", "Y:");
  const MUH_ACIK = async (s) => s.evaluate(() => /Kasa & Banka|Kasalar/.test(document.body.innerText) && !!document.querySelector("[data-muhasebe]")).catch(() => false);

  // ── KS3a — Muhasebe ekranı hiç açılmadan onay ──
  await panel(Y.sayfa); let t = Y.toastlar.length;
  const tikA = await onayla(Y.sayfa, "KS3a Kasa"); await bekle(Y.sayfa, 6000);
  const mA = yeniIleti(Y, t); const kA = await kayitMetni(Y.sayfa); const sA = await sunucu("a"); const muhA = await MUH_ACIK(Y.sayfa);
  t = Y.toastlar.length; await yenidenAc(Y.sayfa); await bekle(Y.sayfa, 5000);
  const mA2 = yeniIleti(Y, t); const sA2 = await sunucu("a"); const kA2 = await kayitMetni(Y.sayfa);
  olc("KS3a mali (muhasebeHesapSil) Muhasebe ekranı AÇILMADAN onaylanır; sonra sayfa yenilenir",
    "sunucuda uygulandı (istek Onaylandı, uygulama uygulandi ou:onay-ks3a, kasa aktif false, görünümde 0, çöp 1); 'uygulandı (bir kez)'; kayıt yok; yenilemede yeniden yapılmaz (çöp 1, yeni 'uygulandı' iletisi yok)",
    `tık ${tikA} · Muhasebe açık ${muhA} · ${sA} · kayıt ${kA ? kisa(kA, 120) : "yok"} · iletiler ${kisa(mA.join(" ‖ "), 200)} · yenileme sonrası: ${sA2} · kayıt ${kA2 ? "VAR" : "yok"} · iletiler ${kisa(mA2.join(" ‖ "), 120)}`,
    tikA && !muhA && /istek Onaylandı · uygulama uygulandi ou:onay-ks3a · kasa aktif false · görünümde 0 · çöp 1/.test(sA) && sA2 === sA && !kA && !kA2
      && mA.some((x) => /sunucuda uygulandı \(bir kez\)/.test(x)) && !mA2.some((x) => /uygulandı/.test(x)));

  // ── KS3f — TEK yanıt kaybı: istemcinin ağ hatası yeniden denemesi (030) aynı istek kimliğiyle gider ──
  await panel(Y.sayfa); t = Y.toastlar.length; ou.mod = "kayip"; ou.islenen = 0;
  const tikF = await onayla(Y.sayfa, "KS3f Kasa"); await bekle(Y.sayfa, 6000);
  const mF = yeniIleti(Y, t); const kF = await kayitMetni(Y.sayfa); const sF = await sunucu("f");
  olc("KS3f tek yanıt kaybı (sunucu işledi, ilk yanıt düştü; istemci kendiliğinden yeniden dener)",
    "yeniden deneme aynı istek kimliğiyle → 'daha önce uygulanmıştı — yeniden yapılmadı'; uygulama tek, kasa bir kez pasif, çöp 1; kayıt yok",
    `tık ${tikF} · düşen yanıt ${ou.islenen} · ${sF} · kayıt ${kF ? "VAR" : "yok"} · iletiler ${kisa(mF.join(" ‖ "), 200)}`,
    tikF && ou.islenen === 1 && /uygulama uygulandi ou:onay-ks3f · kasa aktif false · görünümde 0 · çöp 1/.test(sF) && !kF && mF.some((x) => /daha önce uygulanmıştı/.test(x)));

  // ── KS3b — yanıt kaybı (tüm denemeler): sunucu işledi, hiçbir yanıt gelmedi ──
  await panel(Y.sayfa); t = Y.toastlar.length; ou.mod = "kayipHep"; ou.islenen = 0;
  const tikB = await onayla(Y.sayfa, "KS3b Kasa"); await bekle(Y.sayfa, 15000); ou.mod = null;
  const mB = yeniIleti(Y, t); const kB = await kayitMetni(Y.sayfa); const sB = await sunucu("b"); await panel(Y.sayfa); const pB = await uyg(Y.sayfa, "onay-ks3b");
  const ANAHTAR = await Y.sayfa.evaluate(() => Object.keys(localStorage).find((x) => /onay:karar-belirsiz/.test(x)) || null);
  t = Y.toastlar.length; await yenidenAc(Y.sayfa); await bekle(Y.sayfa, 6000);
  const mB2 = yeniIleti(Y, t); const kB2 = await kayitMetni(Y.sayfa); const sB2 = await sunucu("b");
  olc("KS3b yanıt kaybı: sunucu İŞLEDİ, yanıt istemciye ulaşmadı; sonra sayfa yenilenir",
    "kesinti anında: 'sonucu BİLİNMİYOR', kayıt asama sunucu + istekId ou:onay-ks3b, panel 'belirsiz' (gönderilmedi/ret DEĞİL); yenilemede aynı istek kimliği → 'daha önce uygulanmıştı', kayıt silinir; sunucu: uygulama tek, çöp 1",
    `tık ${tikB} · işlenen ${ou.islenen} · ${sB} · kayıt ${/"asama":"sunucu"/.test(kB) && /"istekId":"ou:onay-ks3b"/.test(kB) ? "sunucu/ou:onay-ks3b" : kisa(kB, 100)} · panel ${pB} · iletiler ${kisa(mB.join(" ‖ "), 160)} · yenileme: ${sB2} · kayıt ${kB2 ? "VAR" : "yok"} · iletiler ${kisa(mB2.join(" ‖ "), 160)}`,
    tikB && ou.islenen >= 1 && /"asama":"sunucu"/.test(kB) && /"istekId":"ou:onay-ks3b"/.test(kB) && /^belirsiz/.test(pB) && mB.some((x) => /BİLİNMİYOR/.test(x))
      && !kB2 && mB2.some((x) => /daha önce uygulanmıştı/.test(x)) && /uygulama uygulandi ou:onay-ks3b · kasa aktif false · görünümde 0 · çöp 1/.test(sB2) && sB2 === sB);

  // ── KS3g — istek sunucuya HİÇ ulaşmadan sayfa yenilenir (kayıt gönderimden önce yazılmıştı) ──
  await panel(Y.sayfa); t = Y.toastlar.length; ou.mod = "gitmez"; ou.islenen = 0;
  const tikG = await onayla(Y.sayfa, "KS3g Kasa"); await bekle(Y.sayfa, 3000);
  const kG = await kayitMetni(Y.sayfa); const sG = await sunucu("g");
  ou.mod = null; t = Y.toastlar.length; await yenidenAc(Y.sayfa); await bekle(Y.sayfa, 6000);
  const mG = yeniIleti(Y, t); const kG2 = await kayitMetni(Y.sayfa); const sG2 = await sunucu("g");
  olc("KS3g istek sunucuya HİÇ ulaşmadan sayfa yenilendi",
    "kesinti anında sunucu değişmedi (istek Bekliyor, kasa aktif, çöp 0) ve kayıt VAR (asama sunucu, ou:onay-ks3g); yeniden açılışta aynı istek kimliğiyle gönderilir → uygulandı (bir kez), kayıt silinir — işlem kaybolmaz",
    `tık ${tikG} · tutulan ${ou.islenen} · ara: ${sG} · kayıt ${/"asama":"sunucu"/.test(kG) && /ou:onay-ks3g/.test(kG) ? "sunucu/ou:onay-ks3g" : kisa(kG, 80)} · sonra: ${sG2} · kayıt ${kG2 ? "VAR" : "yok"} · iletiler ${kisa(mG.join(" ‖ "), 200)}`,
    tikG && /istek Bekliyor · uygulama bekliyor - · kasa aktif true · görünümde 1 · çöp 0/.test(sG) && /"asama":"sunucu"/.test(kG) && /ou:onay-ks3g/.test(kG)
      && /istek Onaylandı · uygulama uygulandi ou:onay-ks3g · kasa aktif false · görünümde 0 · çöp 1/.test(sG2) && !kG2 && mG.some((x) => /sunucuda (uygulandı \(bir kez\)|daha önce uygulanmıştı)/.test(x)));

  // ── KS3c — "gönderilmedi" (yazma kapısı) TARAYICIDA ÖLÇÜLMEDİ ──
  // İlk denemede yerel depo bozularak (090 VERI_KILIDI) kurulmak istendi: o kilit yalnız BULUT OKUNAMAYINCA çalışan yerel yükleme yolunda
  // konur; bulut bağlıyken kurulamıyor (internetsiz kullanım da v1.557 kilidiyle kapalı). Kalan gerçek kaynak "oturum kapalı" kapısı (030
  // `bulutYazmaEngeli`); onu tarayıcıda gerçek bir yoldan kuracak düzenek yok. Dal kodda var (075 `onaySunucuUygula`: e.yazmaKapisi →
  // kayıt gonderim:null, panel "gonderilmedi"), ölçülmedi. İsteğin sunucuya ulaşmadığı gerçek kesinti KS3g'dedir: istemci gidip gitmediğini
  // bilemez, kayıt "belirsiz" görünür ve yeniden açılışta aynı istek kimliğiyle gönderilir.
  not("KS3c 'gönderilmedi' (yazma kapısı) tarayıcıda ÖLÇÜLMEDİ — bulut bağlıyken gerçek bir yoldan kurulamadı (ayrıntı betikte); K-KS3c kasası kullanılmadı");

  // ── KS3d — ret: istek açıldıktan sonra kasa değişti ──
  await c.query("update kas_hesap set veri = jsonb_set(veri, '{ad}', '\"KS3d Kasa\"') || '{\"not\": \"istekten sonra değişti\"}' where id = 'K-KS3d'");
  await panel(Y.sayfa); t = Y.toastlar.length;
  const tikD = await onayla(Y.sayfa, "KS3d Kasa"); await bekle(Y.sayfa, 5000);
  const mD = yeniIleti(Y, t); const kD = await kayitMetni(Y.sayfa); const sD = await sunucu("d"); await panel(Y.sayfa); const pD = await uyg(Y.sayfa, "onay-ks3d");
  const istekDuruyor = await Y.sayfa.evaluate(() => document.body.innerText.includes('"KS3d Kasa" kasasını sil')).catch(() => null);
  olc("KS3d ret: istek açıldıktan sonra kasa kaydı değişti",
    "'Sunucu işlemi UYGULAMADI — istek açıldıktan sonra kayıt değişti …'; sunucu değişmedi (istek Bekliyor, uygulama bekliyor, kasa aktif, çöp 0); kayıt yok (ret ayrı: belirsiz/gönderilmedi DEĞİL); istek panelde karar bekler",
    `tık ${tikD} · ${sD} · kayıt ${kD ? "VAR" : "yok"} · panel uygulama ${pD} · istek listede ${istekDuruyor} · iletiler ${kisa(mD.join(" ‖ "), 220)}`,
    tikD && !kD && /istek Bekliyor · uygulama bekliyor - · kasa aktif true · görünümde 1 · çöp 0/.test(sD) && mD.some((x) => /UYGULAMADI — .*istek açıldıktan sonra kayıt değişti/.test(x)) && !mD.some((x) => /BİLİNMİYOR|GÖNDERİLMEDİ/.test(x)) && istekDuruyor === true);

  // ── KS3e — eski (973) "Onaylandı fakat uygulanmadı" kaydı ──
  // Düzenek: istek bakım bağlantısıyla Onaylandı yapılır (973'ün yazdığı karar), 973 biçimli "uygulama" kaydı bu cihaza konur.
  await c.query("update onaylar set durum = 'Onaylandı', veri = veri || jsonb_build_object('durum', 'Onaylandı', 'kararTarihi', now()::text) where id = 'onay-ks3e'");
  const koy = ANAHTAR ? await Y.sayfa.evaluate(([a, v]) => { const x = JSON.parse(localStorage.getItem(a) || "{}");
    x[v.id] = { kararVer: "Onaylandı", kararTarihi: new Date().toISOString(), istek: { ...v, durum: "Onaylandı" }, zaman: new Date().toISOString(), asama: "uygulama", deneme: 1 };
    localStorage.setItem(a, JSON.stringify(x)); return "kondu"; }, [ANAHTAR, istekV.e]) : "anahtar bulunamadı (KS3b kaydı yok)";
  t = Y.toastlar.length; await yenidenAc(Y.sayfa); await bekle(Y.sayfa, 6000);
  const mE = yeniIleti(Y, t); const kE = await kayitMetni(Y.sayfa); const sE = await sunucu("e"); await panel(Y.sayfa); const pE = await uyg(Y.sayfa, "onay-ks3e");
  const kapatVar = await Y.sayfa.locator('[data-onay-kapat="onay-ks3e"]').count();
  t = Y.toastlar.length; await Y.sayfa.locator('[data-onay-kapat="onay-ks3e"]').first().click().catch(() => {}); await bekle(Y.sayfa, 2500);
  const mE2 = yeniIleti(Y, t); const kE2 = await kayitMetni(Y.sayfa); const sE2 = await sunucu("e");
  olc("KS3e eski (973) 'Onaylandı fakat uygulanmadı' kaydı",
    "sunucu incelemeye ayırır (eski-onay), işlem YAPILMAZ (kasa aktif, çöp 0, uygulama bekliyor); panel 'inceleme' + ileti + kapat; kapatınca kasa yine durur, 'uygulanmış SAYILMADI'",
    `kayıt ${koy} · ${sE} · kayıt asama ${(kE.match(/"asama":"(\w+)"/) || [])[1]} neden ${(kE.match(/"neden":"([\w-]+)"/) || [])[1]} · panel ${pE} · kapat düğmesi ${kapatVar} · iletiler ${kisa(mE.join(" ‖ "), 160)} · kapatınca: ${sE2} · kayıt ${kE2 ? "VAR" : "yok"} · iletiler ${kisa(mE2.join(" ‖ "), 140)}`,
    koy === "kondu" && /istek Onaylandı · uygulama bekliyor - · kasa aktif true · görünümde 1 · çöp 0/.test(sE) && /"asama":"inceleme"/.test(kE) && /"neden":"eski-onay"/.test(kE)
      && /^inceleme/.test(pE) && kapatVar === 1 && !kE2 && sE2 === sE && mE2.some((x) => /uygulanmış SAYILMADI/.test(x)) && !mE.some((x) => /sunucuda uygulandı/.test(x)));

  // ── KS4 — iki AYRI tarayıcı bağlamı (ayrı yerel depo) aynı onayı aynı anda onaylar ──
  const Z = await ac("Yönetici", "Z:");
  await panel(Y.sayfa); await panel(Z.sayfa);
  const tY = Y.toastlar.length, tZ = Z.toastlar.length;
  ou.mod = "tut"; ou.tutulan = [];
  const tik4 = [await onayla(Y.sayfa, "KS34 Kasa"), await onayla(Z.sayfa, "KS34 Kasa")];
  for (let i = 0; i < 20 && ou.tutulan.length < 2; i++) await bekle(Y.sayfa, 300);
  ou.mod = null;
  const tut = ou.tutulan.splice(0);
  // İkisi AYNI ANDA kendi köprü havuzlarından (ayrı veritabanı bağlantıları) bırakılır; yanıtlar sayfalara olduğu gibi döner.
  const yan = await Promise.all(tut.map(async (x) => { const y = await x.k.__yanitla(x.q); await x.r.fulfill(y); return `${x.etiket}${y.status} ${kisa(String(y.body), 70)}`; }));
  await bekle(Y.sayfa, 4000);
  const m4 = [...yeniIleti(Y, tY).map((x) => `Y: ${x}`), ...yeniIleti(Z, tZ).map((x) => `Z: ${x}`)];
  const s4 = await sunucu("4"); const k4 = (await kayitMetni(Y.sayfa)) + (await kayitMetni(Z.sayfa));
  const uygSay = m4.filter((x) => /sunucuda uygulandı \(bir kez\)/.test(x)).length, zatenSay = m4.filter((x) => /daha önce uygulanmıştı/.test(x)).length;
  olc("KS4 iki ayrı tarayıcı bağlamı (ayrı yerel depo; iki cihazın yerine) aynı onayı AYNI ANDA onaylar",
    "iki istek de sunucuya ulaşır; biri 'uygulandı', öteki 'zaten' ('daha önce uygulanmıştı'); kasa bir kez pasif, çöp 1; iki cihazda da kayıt kalmaz",
    `tık ${tik4.join("/")} · tutulan ${tut.length} · yanıtlar ${yan.join(" ‖ ")} · ${s4} · kayıt ${k4 ? "VAR" : "yok"} · iletiler ${kisa(m4.join(" ‖ "), 260)}`,
    tut.length === 2 && uygSay === 1 && zatenSay === 1 && /istek Onaylandı · uygulama uygulandi ou:onay-ks34 · kasa aktif false · görünümde 0 · çöp 1/.test(s4) && !k4);
  await Z.tarayici.close().catch(() => {});
  await Y.tarayici.close().catch(() => {});
}
module.exports = { onayKesinti };
