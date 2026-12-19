// K-1 EKRAN ÖLÇÜMÜ — ONAY KARARININ YANIT KAYBI (19 Aralık 2026; K1E_YALNIZ=ONAYYK). Gerçek-pg-köprü + Chromium. YALNIZ YEREL.
// Kullanıcı: "onay kararının yanıt kaybı durumunu netleştir: karar sunucuda kaydedilmiş ama işlem uygulanmamışsa bunun nasıl fark edilip güvenle
// tamamlandığını hedefli kanıtla."
// Düzenek: k1-ekran.js hazırlığı (k26_k1 + M12 + M13 [+ M14]) + bu fazda M15. Ağ müdahalesi köprüden SONRA kaydedilen rota ile:
//   · "kayıp"   : karar yazması köprüye (yerel veritabanına) GİDER ve işlenir, istemciye yanıt yerine ağ hatası döner (yanıt kaybı);
//   · "gitmez"  : karar yazması hiç işlenmeden ağ hatası (istek sunucuya ulaşmadı);
//   · "kesik"   : onaylar okumaları da ağ hatası (bağlantı tamamen yok) — kaldırılınca bağlantı geri gelmiş sayılır.
// Ölçülenler:
//   YK1  yanıt kaybı, takip okuması çalışıyor → sunucuda bu karar bulunur; işlem BİR KEZ uygulanır; "onaylandı ve uygulandı".
//   YK2a yanıt kaybı + bağlantı yok → karar sunucuda VAR ama sonuç bilinemiyor: "KAYDEDİLMEDİ" DENMEZ (yanlış olurdu); işlem uygulanmaz;
//        belirsiz karar kaydı tarayıcıda kalır; istek yeniden karara açılmaz.
//   YK2b bağlantı geri gelir, sayfa yeniden açılır → belirsiz karar sunucuda bulunur; işlem BİR KEZ uygulanır; kayıt silinir; ileti.
//   YK2c ikinci yeniden açılış → işlem yeniden uygulanmaz (yazma yok, ileti yok).
//   YK3  karar sunucuya hiç ulaşmadı + bağlantı yok, sonra bağlantı gelir → sunucuda istek Bekliyor; işlem uygulanmaz; kayıt silinir;
//        "kaydedilmemiş — yeniden karar verin"; istek yeniden karara açık ve karar verilince uygulanır.
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
async function onayYanitKaybi(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu, izle, istekler, oturum, EP, sub } = X;
  execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M15-onay-cek-erisim.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  // 974: K1E_M18=1 → M18 (onay_karar_uygula) M15'in üstüne kurulur (taban m18_taban = k26_k1 + M12..M17).
  if (process.env.K1E_M18 === "1") require("child_process").execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f",
    require("path").join(__dirname, "../../stok-v2/model2/M18-onay-uygula.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  const KUL = [{ id: "u-onayper", kullaniciAdi: "onayper", ad: "Onay Personel", eposta: "onayper@atolye.local", rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, duzenleme: true } } }];
  for (const k of KUL) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(k.eposta), k.eposta]);
  const hz = [];
  const adim = async (ad, sql, p) => { const y = await oturum(EP.yon, sql, p); hz.push(`${ad}:${y.ok ? "ok" : `${y.kod} ${kisa(y.ileti, 90)}`}`); return y; };
  await adim("kullanıcılar", "update tanimlar set veri = jsonb_set(jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb), '{onaySistemiAcik}', 'true') where id = 'tekil'", [JSON.stringify(KUL)]);
  await adim("ürünler", "select public.korumali_yaz('urunler', $1::jsonb)", [JSON.stringify([1, 2, 3].map((n) => ({ alanlar: { id: `u-yk-${n}`, ad: `YK Urun ${n}`, kategori: "Mamul", birim: "Adet", olcu_tipi: "Tek" } })))]);
  not(`fikstür (Yönetici oturumu): ${hz.join(" · ")}`);
  if (!hz.every((x) => /:ok$/.test(x))) { olc("YK0 fikstür", "hepsi ok", hz.join(" · "), false); return; }

  // İleti izleyici sayfa yeniden açılınca da çalışsın diye başlangıç betiği (exposeFunction bağı yeniden yüklemede kalır).
  const toastBetik = () => { document.addEventListener("DOMContentLoaded", () => { const gor = new WeakMap();
    new MutationObserver(() => { document.querySelectorAll("[data-toast]").forEach((x) => { const m = x.innerText.replace(/\s+/g, " ").trim(); if (m && gor.get(x) !== m) { gor.set(x, m); if (window.__toastKaydet) window.__toastKaydet(m); } }); })
      .observe(document.body, { childList: true, subtree: true, characterData: true }); }); };
  const ag = { kayip: 0, gitmez: 0, kesik: false, kayipIslenen: 0 };
  const ac = async (kullanici, etiket) => {
    const e = await ekranAc(X.DB, { kullanici, adres: O.TEST_KOK + "test.html", mudahale: async (s, k) => {
      await s.addInitScript(KALICI); await s.addInitScript(toastBetik);
      await s.route(/\/rest\/v1\/onaylar/, async (r) => {
        const q = r.request(); const yazma = q.method() !== "GET";
        if (yazma && ag.kayip > 0) { ag.kayip -= 1; await k.__yanitla(q); ag.kayipIslenen += 1; return r.abort("failed"); }
        if (yazma && ag.gitmez > 0) { ag.gitmez -= 1; return r.abort("failed"); }
        if (ag.kesik) return r.abort("failed");
        return r.fallback();
      });
    } });
    const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    izle(s, () => etiket);
    e.toastlar = []; await s.exposeFunction("__toastKaydet", (m) => e.toastlar.push({ m, t: Date.now() }));
    await bekle(s, 3000);
    return e;
  };
  const onayDb = (urun) => c.query("select id, durum, veri->>'kararTarihi' kt from onaylar where veri->'uygulaParametreleri'->>'productId' = $1", [urun]).then((r) => r.rows);
  const urunVar = (id) => deger("select count(*)::int from urunler where id = $1", [id]);
  const copSay = (id) => deger("select count(*)::int from cop where veri::text like $1", [`%${id}%`]).catch(() => -1);
  // Uygulamayı aynı sekmede yeniden açar (ortak-ekran `yenile` kalıbı: test sayfası yeniden yüklemede uygulamayı kendisi çizmez).
  const yenidenAc = async (s) => {
    await s.reload();
    await s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
    await s.waitForFunction(() => document.body && !document.body.innerText.includes("Yükleniyor"), null, { timeout: 20000 }).catch(() => {});
    await bekle(s, 2500); await X.girisYap(s, "Yönetici").catch(() => {}); await bekle(s, 1500);
  };
  const bekleSunucu = async (s, kosul, ms = 12000) => { for (let t = 0; t < ms; t += 500) { if (await kosul()) return true; await bekle(s, 500); } return false; };
  const belirsizKayit = (s) => s.evaluate(() => Object.keys(localStorage).filter((k) => /onay:karar-belirsiz/.test(k)).map((k) => localStorage.getItem(k)).join(" ")).catch(() => "");

  // ═══════ istekler: personel üç ürün için silme onayı ister ═══════
  const P = await ac("onayper", "onayper");
  for (const n of [1, 2, 3]) {
    const ad = `YK Urun ${n}`;
    await O.modulAc(P.sayfa, "Ürün Stok").catch(() => {}); await bekle(P.sayfa, 1200);
    await P.sayfa.locator(`text=${ad}`).first().click().catch((e) => not(`ürün satırı yok: ${kisa(e.message, 80)}`)); await bekle(P.sayfa, 1000);
    await P.sayfa.locator(`[data-urun-kart-serit="${ad}"]`).first().click({ button: "right" }).catch(() => {}); await bekle(P.sayfa, 600);
    await P.sayfa.locator("text=Ürünü sil").first().click().catch(() => {}); await bekle(P.sayfa, 800);
    await P.sayfa.locator('button:has-text("Evet, Sil")').first().click().catch(() => {});
    await bekleSunucu(P.sayfa, async () => (await onayDb(`u-yk-${n}`)).length > 0);
  }
  const ist = {}; for (const n of [1, 2, 3]) ist[n] = ((await onayDb(`u-yk-${n}`))[0] || {}).id;
  not(`istekler: ${JSON.stringify(ist)}`);
  await P.tarayici.close();
  if (!ist[1] || !ist[2] || !ist[3]) { olc("YK0 istekler", "üç istek", JSON.stringify(ist), false); return; }

  const A = await ac("Yönetici", "yonA");
  const panel = async (s) => { if (await s.locator('text="Bekleyen onay isteği yok."').count() || await s.locator('div:text-is("Onay Bekleyenler")').count()) return;
    await s.locator('button[title="Onay Bekleyenler"]').first().click().catch(() => {}); await bekle(s, 1200); };
  const karar = async (s, urunAd, dugme) => s.evaluate(([ad, d]) => {
    const kutu = [...document.querySelectorAll("div")].filter((x) => x.innerText && x.innerText.includes(`"${ad}" ürününü sil`) && x.querySelectorAll("button").length === 2).pop();
    if (!kutu) return false; const b = [...kutu.querySelectorAll("button")].find((x) => x.innerText.trim() === d); if (!b) return false; b.click(); return true;
  }, [urunAd, dugme]);
  // İstek panelde KARARA AÇIK mı: açıklamayı taşıyan ve iki düğmesi (Onayla / Reddet) olan kutu var mı.
  const panelde = (s, ad) => s.evaluate((ad) => { const kutu = [...document.querySelectorAll("div")].filter((x) => x.innerText && x.innerText.includes(`"${ad}" ürününü sil`)
    && x.querySelectorAll("button").length === 2).pop(); return !!kutu && [...kutu.querySelectorAll("button")].some((b) => b.innerText.trim() === "Onayla"); }, ad).catch(() => false);
  const belirsizSatir = (s, id) => s.locator(`[data-onay-belirsiz="${id}"]`).count().catch(() => 0);
  const yeniIleti = (e, t0) => e.toastlar.slice(t0).map((x) => x.m);
  // Okuma RPC'leri (urunler_oku, cop_oku — POST ile gider) yazma sayılmaz.
  const urunYazma = (i0) => istekler.slice(i0).filter((x) => /urunler|cop|stk_|korumali|urun_/.test(x.yol) && !/_oku$/.test(x.yol)).map((x) => `${x.q.method()} ${x.yol}:${x.kod}`);

  // ═══════ YK1 ═══════
  await panel(A.sayfa);
  { ag.kayip = 1; ag.kayipIslenen = 0; const t0 = A.toastlar.length; const i0 = istekler.length;
    const tik = await karar(A.sayfa, "YK Urun 1", "Onayla");
    await bekleSunucu(A.sayfa, async () => (await urunVar("u-yk-1")) === 0, 15000); await bekle(A.sayfa, 2500);
    const db = await onayDb("u-yk-1"); const m = yeniIleti(A, t0);
    olc("YK1 yanıt kaybı, takip okuması çalışıyor", "yazma sunucuda işlendi (1); sunucu Onaylandı; ürün silindi (1 kez); 'doğrulandı — uygulandı (bir kez)' (973: sunucu doğrulamasından sonra); 'KAYDEDİLMEDİ' yok; belirsiz kayıt yok",
      `tık ${tik} · işlenen ${ag.kayipIslenen} · ${db[0] && db[0].durum} · ürün ${await urunVar("u-yk-1")} · çöp ${await copSay("u-yk-1")} · ürün yazmaları ${urunYazma(i0).join(",") || "-"} · kayıt '${kisa(await belirsizKayit(A.sayfa), 60)}' · ${kisa(m.join(" ‖ "), 200)}`,
      tik && ag.kayipIslenen === 1 && db[0] && db[0].durum === "Onaylandı" && (await urunVar("u-yk-1")) === 0 && m.some((x) => /doğrulandı — uygulandı \(bir kez\)/.test(x))
        && !m.some((x) => /KAYDEDİLMEDİ/.test(x)) && !(await belirsizKayit(A.sayfa))); }

  // ═══════ YK2a ═══════
  let yk2kayit = "";
  { ag.kayip = 1; ag.kayipIslenen = 0; ag.kesik = true; const t0 = A.toastlar.length;
    const tik = await karar(A.sayfa, "YK Urun 2", "Onayla");
    await bekle(A.sayfa, 9000);
    const db = await onayDb("u-yk-2"); const m = yeniIleti(A, t0); yk2kayit = await belirsizKayit(A.sayfa);
    olc("YK2a yanıt kaybı + bağlantı yok (karar sunucuda, sonuç bilinmiyor)", "sunucu Onaylandı; ürün DURUR (henüz uygulanmadı); 'KAYDEDİLMEDİ' DENMEZ, sonuç bilinmiyor iletisi; belirsiz karar kaydı VAR; istek yeniden karara AÇILMAZ",
      `tık ${tik} · işlenen ${ag.kayipIslenen} · ${db[0] && db[0].durum} · ürün ${await urunVar("u-yk-2")} · kayıt '${kisa(yk2kayit, 80)}' · panelde karar düğmeli ${await panelde(A.sayfa, "YK Urun 2")} · "sonuç bilinmiyor" satırı ${await belirsizSatir(A.sayfa, ist[2])} · ${kisa(m.join(" ‖ "), 240)}`,
      tik && ag.kayipIslenen === 1 && db[0] && db[0].durum === "Onaylandı" && (await urunVar("u-yk-2")) === 1 && !m.some((x) => /KAYDEDİLMEDİ/.test(x))
        && m.some((x) => /BİLİNMİYOR/.test(x)) && /YK|u-yk-2|onay-/.test(yk2kayit) && !(await panelde(A.sayfa, "YK Urun 2")));
    await goruntu(A.sayfa, "yk2a-belirsiz"); }

  // ═══════ YK2b / YK2c ═══════
  { ag.kesik = false; const t0 = A.toastlar.length; const i0 = istekler.length;
    await yenidenAc(A.sayfa);
    await bekleSunucu(A.sayfa, async () => (await urunVar("u-yk-2")) === 0, 15000); await bekle(A.sayfa, 3000);
    const m = yeniIleti(A, t0); const kayit = await belirsizKayit(A.sayfa);
    olc("YK2b bağlantı geri geldi, uygulama yeniden açıldı", "belirsiz karar sunucuda bulunur (bu kararın tarihi); ürün silinir; belirsiz kayıt silinir; ileti",
      `ürün ${await urunVar("u-yk-2")} · çöp ${await copSay("u-yk-2")} · ürün yazmaları ${urunYazma(i0).join(",") || "-"} · kayıt '${kisa(kayit, 60)}' · ${kisa(m.join(" ‖ "), 220)}`,
      (await urunVar("u-yk-2")) === 0 && !kayit && m.some((x) => /sunucuda bulundu/.test(x)) && m.some((x) => /doğrulandı — uygulandı \(bir kez\)/.test(x))); }
  { const t0 = A.toastlar.length; const i0 = istekler.length; const cop0 = await copSay("u-yk-2");
    await yenidenAc(A.sayfa); await bekle(A.sayfa, 5000);
    const m = yeniIleti(A, t0); const yz = urunYazma(i0);
    olc("YK2c ikinci yeniden açılış (çift uygulama yok)", "ürün/çöp yazması yok; çöp kaydı sayısı aynı; 'uygulandı' iletisi yok",
      `ürün yazmaları ${yz.join(",") || "-"} · çöp ${cop0} → ${await copSay("u-yk-2")} · ${kisa(m.join(" ‖ "), 160)}`,
      yz.length === 0 && cop0 === (await copSay("u-yk-2")) && !m.some((x) => /uygulandı/.test(x))); }

  // ═══════ YK3 ═══════
  { await panel(A.sayfa); ag.gitmez = 1; ag.kesik = true; const t0 = A.toastlar.length;
    const tik = await karar(A.sayfa, "YK Urun 3", "Onayla"); await bekle(A.sayfa, 9000);
    const ara = await belirsizKayit(A.sayfa); const dbAra = await onayDb("u-yk-3");
    ag.kesik = false;
    await yenidenAc(A.sayfa); await bekle(A.sayfa, 5000);
    const db = await onayDb("u-yk-3"); const m = yeniIleti(A, t0); const kayit = await belirsizKayit(A.sayfa);
    await panel(A.sayfa); const acik = await panelde(A.sayfa, "YK Urun 3");
    olc("YK3 karar sunucuya hiç ulaşmadı + bağlantı yok, sonra bağlantı geldi", "arada: sunucu Bekliyor, belirsiz kayıt VAR; sonra: sunucu Bekliyor, ürün durur, kayıt silinir, 'kaydedilmemiş' iletisi, istek yeniden karara açık",
      `tık ${tik} · arada ${dbAra[0] && dbAra[0].durum} kayıt ${!!ara} · sonra ${db[0] && db[0].durum} · ürün ${await urunVar("u-yk-3")} · kayıt '${kisa(kayit, 60)}' · panelde ${acik} · ${kisa(m.join(" ‖ "), 240)}`,
      tik && dbAra[0] && dbAra[0].durum === "Bekliyor" && !!ara && db[0] && db[0].durum === "Bekliyor" && (await urunVar("u-yk-3")) === 1 && !kayit && acik
        && m.some((x) => /kaydedilmemiş/i.test(x)));
    const t1 = A.toastlar.length; const tik2 = await karar(A.sayfa, "YK Urun 3", "Onayla");
    await bekleSunucu(A.sayfa, async () => (await urunVar("u-yk-3")) === 0, 15000);
    // 973: "uygulandı" iletisi sunucu doğrulamasından sonra (2,5 / 6 / 15 sn sonra sorulur) — ileti beklenir (en çok 20 sn).
    await bekleSunucu(A.sayfa, async () => yeniIleti(A, t1).some((x) => /doğrulandı — uygulandı/.test(x)), 20000); await bekle(A.sayfa, 500);
    const db2 = await onayDb("u-yk-3");
    olc("YK3b aynı isteğe yeniden karar", "Onaylandı; ürün silinir; 'doğrulandı — uygulandı (bir kez)' (973: sunucu doğrulamasından sonra)",
      `tık ${tik2} · ${db2[0] && db2[0].durum} · ürün ${await urunVar("u-yk-3")} · ${kisa(yeniIleti(A, t1).join(" ‖ "), 120)}`,
      tik2 && db2[0] && db2[0].durum === "Onaylandı" && (await urunVar("u-yk-3")) === 0 && yeniIleti(A, t1).some((x) => /doğrulandı — uygulandı \(bir kez\)/.test(x))); }
  await A.tarayici.close();
}
module.exports = { onayYanitKaybi };
