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
//        Mükerrer yazma / çöp var mı? İki CİHAZ (ayrı yerel depo) için kanıt OE5 (k1-ekran-onay.txt): ikinci karar sunucuda reddedilir.
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
async function onayKesinti(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu, izle, istekler, oturum, EP, sub } = X;
  execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M15-onay-cek-erisim.sql")], { stdio: ["ignore", "pipe", "pipe"] });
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
  const kur = (etiket) => async (s, k) => {
    await s.addInitScript(KALICI); await s.addInitScript(toastBetik);
    await s.route(/\/rest\/v1\/onaylar/, async (r) => {
      const q = r.request(); const yazma = q.method() !== "GET";
      if (yazma && ag.kayip > 0) { ag.kayip -= 1; await k.__yanitla(q); ag.kayipIslenen += 1; return r.abort("failed"); }
      if (ag.kesik) return r.abort("failed");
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
    olc("KS1 asıl işlem sunucuda tamamlandı (DELETE urunler işlendi), yanıt gelmeden sayfa yeniden yüklendi",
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
    await bekleSunucu(A.sayfa, async () => (await urunVar("u-ks-2")) === 0, 15000); await bekle(A.sayfa, 3000);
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
}
module.exports = { onayKesinti };
