// K-1 EKRAN ÖLÇÜMÜ — M15 ONAY İSTEKLERİ + ÇEK GÖRSELLERİ fazı (19 Aralık 2026, 5. tur; istemci 1.744.970). Gerçek-pg-köprü + Chromium. YALNIZ YEREL.
// Kullanıcı: "M15'i gerçek tarayıcı yolunda hedefli sına: kullanıcının kendi onay isteğini açması, Yönetici'nin onaylaması/reddetmesi, yetkisiz
// değişikliğin reddi; çek görselinde yetkili erişim ve yetkisiz ret. Reddedilen işlem başarılı gösterilmesin veya sonraki yazmayla gönderilmesin."
// Düzenek: k1-ekran.js hazırlığı (k26_k1 + M12 + M13 [+ M14]) + bu fazda M15. Köprü /rest|auth/v1 isteklerini yerel veritabanına, oturumun
// JWT iddialarıyla yanıtlar — gerçek PostgREST / GoTrue DEĞİL (HTTP düzeyi M15 ölçümü ayrı: k1-onay-cek-m15.js, gerçek PostgREST).
// Ölçülenler:
//   OE1  personel (stok: silme YOK) ürün kartından "Ürünü sil" → onay isteği: sunucuda kendi adına Bekliyor satırı, ad oturumdan; ürün durur;
//        "onayı istendi" iletisi sunucu kabulünden SONRA.
//   OE2  personelin oturumu yalnız kendi isteklerini okur; Yönetici hepsini.
//   OE3  personel tarayıcı oturumundan doğrudan API: kendi isteğini onaylama, Yönetici adına istek → ret; sunucu değişmez.
//   OE4  iki Yönetici sekmesi (A, B). A isteği REDDEDER → sunucu Reddedildi, ürün durur.
//   OE5  B (bayat ekran) aynı isteği ONAYLAR → ret (istemci sürüm koşulu ya da M1507): "KAYDEDİLMEDİ … UYGULANMADI" iletisi, başarı iletisi YOK,
//        ürün SİLİNMEDİ, karar defterde / incelemede kalmaz (1.744.971).
//   OE6  B başka isteği onaylar → istek gövdesinde yalnız o istek (reddedilen gitmez); ürün silinir (işlem uygulandı); reddedilen istek
//        sunucuda Reddedildi kalır.
//   ÇE1  muhasebe kaydetmeli personel çek ön yüz görseli ekler → sunucuda satır; ret iletisi yok.
//   ÇE2  çek sunucuda iptal edildikten sonra (bayat ekran) görsel ekler → 403; "KAYDEDİLMEDİ" iletisi; sunucuda satır yok.
//   ÇE3  aynı personel geçerli çeke arka yüz ekler → gövdede iptal çekin görseli YOK; sunucu iptal çekte hâlâ boş.
//   ÇE4  muhasebe yalnız görüntüleme: görseli okur (yetkili okuma); görsel eklemesi reddedilir, ileti var, sunucu değişmez.
//   ÇE5  muhasebe yetkisi olmayan oturum görsel kimliğini bilerek okur → boş.
"use strict";
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
async function onayEkran(X) {
  const { c, olc, not, kisa, bekle, ekranAc, O, deger, KALICI, goruntu, izle, istekler, oturum, EP, sub } = X;
  execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M15-onay-cek-erisim.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  // 974: K1E_M18=1 → M18 (onay_karar_uygula) M15'in üstüne kurulur (taban m18_taban = k26_k1 + M12..M17).
  if (process.env.K1E_M18 === "1") require("child_process").execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", X.DB, "-f",
    require("path").join(__dirname, "../../stok-v2/model2/M18-onay-uygula.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  // Fikstür (Yönetici oturumu — uygulamanın yazdığı yollarla): onay sistemi açık, üç personel, üç ürün, iki çek.
  const KUL = [
    { id: "u-onayper", kullaniciAdi: "onayper", ad: "Onay Personel", eposta: "onayper@atolye.local", rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, duzenleme: true } } },
    { id: "u-cekper", kullaniciAdi: "cekper", ad: "Cek Personel", eposta: "cekper@atolye.local", rol: "Personel", yetkiler: { muhasebe: { goruntuleme: true, kaydetme: true, duzenleme: true } } },
    { id: "u-cekgor", kullaniciAdi: "cekgor", ad: "Cek Goren", eposta: "cekgor@atolye.local", rol: "Personel", yetkiler: { muhasebe: { goruntuleme: true } } },
  ];
  for (const k of KUL) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(k.eposta), k.eposta]);
  const hz = [];
  const adim = async (ad, sql, p) => { const y = await oturum(EP.yon, sql, p); hz.push(`${ad}:${y.ok ? "ok" : `${y.kod} ${kisa(y.ileti, 90)}`}`); return y; };
  await adim("kullanıcılar", "update tanimlar set veri = jsonb_set(jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb), '{onaySistemiAcik}', 'true') where id = 'tekil'", [JSON.stringify(KUL)]);
  await adim("ürünler", "select public.korumali_yaz('urunler', $1::jsonb)", [JSON.stringify([1, 2, 3].map((n) => ({ alanlar: { id: `u-onay-${n}`, ad: `Onay Urun ${n}`, kategori: "Mamul", birim: "Adet", olcu_tipi: "Tek" } })))]);
  await adim("çekler", "select kas_yaz($1::jsonb)::text", [JSON.stringify({ cekler: ["cek-on-1", "cek-on-2"].map((id) => ({ id, veri: { id, cekNo: id.toUpperCase(), tip: "Alınan", tutar: 5, paraBirimi: "TRY", durum: "Portföyde", vadeTarihi: "2027-01-15", defter: "Genel" } })) })]);
  not(`fikstür (Yönetici oturumu): ${hz.join(" · ")}`);
  if (!hz.every((x) => /:ok$/.test(x))) { olc("OE0 fikstür", "hepsi ok", hz.join(" · "), false); return; }

  const toast = (s) => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | ")).catch(() => "");
  // İleti izleyici: sayfadaki her toast metni sırayla kaydedilir (iletinin sunucu yanıtından önce mi sonra mı çıktığı buradan okunur).
  const toastIzle = (s, kayit) => s.exposeFunction("__toastKaydet", (m) => kayit.push({ m, t: Date.now() })).then(() => s.evaluate(() => {
    const gor = new WeakMap(); new MutationObserver(() => { document.querySelectorAll("[data-toast]").forEach((x) => { const m = x.innerText.replace(/\s+/g, " ").trim(); if (m && gor.get(x) !== m) { gor.set(x, m); window.__toastKaydet(m); } }); })
      .observe(document.body, { childList: true, subtree: true, characterData: true }); }));
  const ac = async (kullanici, etiket) => {
    const e = await ekranAc(X.DB, { kullanici, adres: O.TEST_KOK + "test.html", mudahale: async (s) => { await s.addInitScript(KALICI); } });
    const s = e.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
    izle(s, () => etiket);
    // istek / yanıt zamanları (ileti sırası için)
    s.on("response", (y) => { const r = istekler.find((x) => x.q === y.request()); if (r) r.t = Date.now(); });
    e.toastlar = []; await toastIzle(s, e.toastlar);
    await bekle(s, 3000);
    return e;
  };
  const onayDb = (urun) => c.query("select id, durum, veri->>'kullaniciId' kid, veri->>'kullaniciAd' kad from onaylar where veri->'uygulaParametreleri'->>'productId' = $1", [urun]).then((r) => r.rows);
  const urunVar = (id) => deger("select count(*)::int from urunler where id = $1", [id]);
  const fetchSayfa = (s, yol, yontem = "GET", govde) => s.evaluate(async ([yol, yontem, govde]) => {
    const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}");
    const r = await fetch(`/rest/v1/${yol}`, { method: yontem,
      headers: { "Content-Type": "application/json", apikey: window.SUPABASE_ANON_KEY || "x", Authorization: `Bearer ${o.erisim}`, "x-atolye-surum": window.__SURUM || "1.744.970", Prefer: "return=representation" },
      body: govde ? JSON.stringify(govde) : undefined }).catch((e) => ({ status: 0, text: async () => String(e) }));
    const t = await r.text(); return { durum: r.status, metin: t.slice(0, 300) };
  }, [yol, yontem, govde]);
  const bekleSunucu = async (s, kosul, ms = 12000) => { for (let t = 0; t < ms; t += 500) { if (await kosul()) return true; await bekle(s, 500); } return false; };

  // ═══════ OE1–OE3: personel kendi isteğini açar ═══════
  const P = await ac("onayper", "onayper");
  const urunSil = async (s, ad) => {
    // "Ürün Stok" menüsü yalnız Mamul kapsamını listeler (152 kapsam); kart şeridi ürün satırına tıklanınca açılır.
    if (!(await s.locator(`[data-urun-kart-serit="${ad}"]`).count())) {
      await O.modulAc(s, "Ürün Stok").catch((e) => not(`modül açılamadı: ${kisa(e.message, 80)}`)); await bekle(s, 1500);
      await s.locator(`text=${ad}`).first().click().catch((e) => not(`ürün satırı yok: ${kisa(e.message, 80)}`)); await bekle(s, 1200);
    }
    const kart = s.locator(`[data-urun-kart-serit="${ad}"]`).first();
    await kart.click({ button: "right" }).catch(() => {}); await bekle(s, 600);
    await s.locator("text=Ürünü sil").first().click().catch(() => {}); await bekle(s, 800);
    await s.locator('button:has-text("Evet, Sil")').first().click().catch(() => {});
  };
  for (const n of [1, 2, 3]) {
    const i0 = istekler.length;
    await urunSil(P.sayfa, `Onay Urun ${n}`);
    await bekleSunucu(P.sayfa, async () => (await onayDb(`u-onay-${n}`)).length > 0);
    await bekle(P.sayfa, 1500);
    const db = await onayDb(`u-onay-${n}`);
    const yaz = istekler.slice(i0).filter((x) => /onaylar/.test(x.yol));
    if (n === 1) {
      const t = P.toastlar.map((x) => x.m);
      const basari = P.toastlar.find((x) => /onayı istendi/.test(x.m));
      const yanit = yaz.find((x) => x.kod >= 200 && x.kod < 300);
      olc("OE1 personel ürün silme → onay isteği", "onaylar yazması 2xx; sunucuda 1 satır Bekliyor, kullaniciId u-onayper, ad oturumdan (iz_kisi: kullaniciAdi 'onayper'); ürün durur; 'onayı istendi' yanıttan SONRA",
        `istek ${yaz.map((x) => `${x.yol}:${x.kod}`).join(",") || "-"} · satır ${JSON.stringify(db)} · ürün ${await urunVar("u-onay-1")} · iletiler ${kisa(t.join(" ‖ "), 160)}`,
        !!yanit && db.length === 1 && db[0].durum === "Bekliyor" && db[0].kid === "u-onayper" && db[0].kad === "onayper" && (await urunVar("u-onay-1")) === 1
          && !!basari && yanit.t && basari.t >= yanit.t);
      await goruntu(P.sayfa, "oe1-personel-istek");
    } else not(`istek ${n}: ${yaz.map((x) => `${x.yol}:${x.kod}`).join(",")} · satır ${JSON.stringify(db)}`);
  }
  const istekId = {}; for (const n of [1, 2, 3]) istekId[n] = ((await onayDb(`u-onay-${n}`))[0] || {}).id;
  { const r = await fetchSayfa(P.sayfa, "onaylar?select=id"); let n = -1; try { n = JSON.parse(r.metin).length; } catch (_) { /* */ }
    await deger("insert into onaylar (id, tip, veri, durum) values ('onay-baskasi', null, $1::jsonb, 'Bekliyor') on conflict do nothing", [JSON.stringify({ id: "onay-baskasi", kullaniciId: "u-cekper", kullaniciAd: "Cek Personel", durum: "Bekliyor", tarih: "2026-12-19T09:00:00.000Z" })]);
    const r2 = await fetchSayfa(P.sayfa, "onaylar?select=id"); let n2 = -1; try { n2 = JSON.parse(r2.metin).length; } catch (_) { /* */ }
    olc("OE2 personel oturumu yalnız kendi isteklerini okur", "3 (başkasının isteği eklendikten sonra da 3)", `${r.durum} ${n} → ${r2.durum} ${n2}`, n === 3 && n2 === 3); }
  { const once = await onayDb("u-onay-3");
    const a = await fetchSayfa(P.sayfa, `onaylar?id=eq.${istekId[3]}`, "PATCH", { durum: "Onaylandı", veri: { ...(await c.query("select veri from onaylar where id = $1", [istekId[3]])).rows[0].veri, durum: "Onaylandı", kararTarihi: new Date().toISOString() } });
    const b = await fetchSayfa(P.sayfa, "onaylar", "POST", [{ id: "onay-sahte-yon", tip: null, durum: "Bekliyor", veri: { id: "onay-sahte-yon", kullaniciId: "u-yonetici", kullaniciAd: "Yönetici", durum: "Bekliyor", aciklama: "sahte" } }]);
    const sonra = await onayDb("u-onay-3"); const sahte = await deger("select count(*)::int from onaylar where id = 'onay-sahte-yon'");
    olc("OE3 personel tarayıcı oturumundan doğrudan API: kendi isteğini onaylama / Yönetici adına istek", "ikisi de 4xx (M1505 / M1503); sunucu aynı",
      `PATCH ${a.durum} ${kisa(a.metin, 70)} · POST ${b.durum} ${kisa(b.metin, 70)} · istek3 ${sonra[0] && sonra[0].durum} · sahte ${sahte}`,
      a.durum >= 400 && /M1505/.test(a.metin) && b.durum >= 400 && /M1503/.test(b.metin) && JSON.stringify(once) === JSON.stringify(sonra) && sahte === 0); }
  await P.tarayici.close();

  // ═══════ OE4–OE6: iki Yönetici sekmesi ═══════
  const A = await ac("Yönetici", "yonA");
  const B = await ac("Yönetici", "yonB");
  const panel = async (s) => { await s.locator('button[title="Onay Bekleyenler"]').first().click().catch(() => {}); await bekle(s, 1200); };
  const karar = async (s, urunAd, dugme) => s.evaluate(([ad, d]) => {
    const kutu = [...document.querySelectorAll("div")].filter((x) => x.innerText && x.innerText.includes(`"${ad}" ürününü sil`) && x.querySelectorAll("button").length === 2).pop();
    if (!kutu) return false; const b = [...kutu.querySelectorAll("button")].find((x) => x.innerText.trim() === d); if (!b) return false; b.click(); return true;
  }, [urunAd, dugme]);
  await panel(A.sayfa); await panel(B.sayfa);
  const bGoruyor = await B.sayfa.evaluate(() => document.body.innerText.includes('"Onay Urun 2" ürününü sil'));
  { const i0 = istekler.length; const tik = await karar(A.sayfa, "Onay Urun 2", "Reddet");
    await bekleSunucu(A.sayfa, async () => ((await onayDb("u-onay-2"))[0] || {}).durum === "Reddedildi"); await bekle(A.sayfa, 1200);
    const db = await onayDb("u-onay-2");
    olc("OE4 Yönetici A isteği reddeder", "2xx; sunucu Reddedildi; ürün durur; 'İşlem reddedildi'",
      `tık ${tik} · ${istekler.slice(i0).filter((x) => /onaylar/.test(x.yol)).map((x) => `${x.etiket} ${x.yol}:${x.kod}`).join(",")} · ${db[0] && db[0].durum} · ürün ${await urunVar("u-onay-2")} · ${kisa(A.toastlar.map((x) => x.m).join(" ‖ "), 120)}`,
      tik && db[0] && db[0].durum === "Reddedildi" && (await urunVar("u-onay-2")) === 1 && A.toastlar.some((x) => /İşlem reddedildi/.test(x.m))); }
  { const i0 = istekler.length; const t0 = B.toastlar.length; const tik = await karar(B.sayfa, "Onay Urun 2", "Onayla");
    await bekle(B.sayfa, 5000);
    const db = await onayDb("u-onay-2"); const yeni = B.toastlar.slice(t0).map((x) => x.m);
    // Ret iki yoldan gelebilir: istemcinin sürüm koşulu (PATCH ?surum=eq.N → 0 satır = çakışma; ilk koşuda böyle oldu) ya da sunucunun M1507'si.
    // Firma ekli anahtar biçimi (032) de yakalansın diye "bekleyen:" ile başlayan BÜTÜN yerel anahtarlarda aranır.
    const defter = await B.sayfa.evaluate((id) => { const ara = (re) => Object.keys(localStorage).filter((k) => re.test(k) && String(localStorage.getItem(k)).includes(id));
      return { kayit: ara(/^bekleyen:(kayitlar|yazma)/).join(",") || false, inceleme: ara(/^bekleyen:inceleme/).join(",") || false }; }, istekId[2]);
    olc("OE5 Yönetici B (bayat ekran) aynı isteği onaylar", "B ekranında istek görünüyordu; ret (sürüm çakışması ya da M1507); 'KAYDEDİLMEDİ … UYGULANMADI' iletisi, 'doğrulandı — uygulandı (bir kez)' (973: sunucu doğrulamasından sonra) YOK; ürün SİLİNMEDİ; sunucu Reddedildi; karar defterde/incelemede YOK",
      `görünüyordu ${bGoruyor} · tık ${tik} · ${istekler.slice(i0).filter((x) => /onaylar/.test(x.yol)).map((x) => `${x.q.method()} ${x.yol}:${x.kod}`).join(",")} · ${db[0] && db[0].durum} · ürün ${await urunVar("u-onay-2")} · defter ${JSON.stringify(defter)} · ${kisa(yeni.join(" ‖ "), 220)}`,
      bGoruyor && tik && db[0].durum === "Reddedildi" && (await urunVar("u-onay-2")) === 1 && !defter.kayit && !defter.inceleme
        && yeni.some((m) => /KAYDEDİLMEDİ/.test(m) && /UYGULANMADI/.test(m) && /(sürüm çakışması|M1507)/.test(m)) && !yeni.some((m) => /doğrulandı — uygulandı \(bir kez\)/.test(m)));
    await goruntu(B.sayfa, "oe5-bayat-onay"); }
  { const i0 = istekler.length; const t0 = B.toastlar.length; const tik = await karar(B.sayfa, "Onay Urun 1", "Onayla");
    await bekleSunucu(B.sayfa, async () => ((await onayDb("u-onay-1"))[0] || {}).durum === "Onaylandı"); await bekle(B.sayfa, 4000);
    const yazma = istekler.slice(i0).filter((x) => /onaylar/.test(x.yol));
    const govde = yazma.map((x) => x.govde).join(" ");
    const db1 = await onayDb("u-onay-1"); const db2 = await onayDb("u-onay-2"); const yeni = B.toastlar.slice(t0).map((x) => x.m);
    olc("OE6 Yönetici B başka isteği onaylar (reddedilen sonraki yazmayla gitmez)", "onaylar yazması 2xx; gövdede istek 1 VAR, istek 2 YOK; istek 1 Onaylandı + ürün 1 silindi; istek 2 Reddedildi kalır",
      `tık ${tik} · ${yazma.map((x) => `${x.yol}:${x.kod}`).join(",")} · gövde ist1 ${govde.includes(istekId[1])} ist2 ${govde.includes(istekId[2])} · ${db1[0] && db1[0].durum}/${db2[0] && db2[0].durum} · ürün1 ${await urunVar("u-onay-1")} · ${kisa(yeni.join(" ‖ "), 120)}`,
      tik && yazma.length > 0 && yazma.every((x) => x.kod < 300) && govde.includes(istekId[1]) && !govde.includes(istekId[2])
        && db1[0].durum === "Onaylandı" && db2[0].durum === "Reddedildi" && (await urunVar("u-onay-1")) === 0 && yeni.some((m) => /doğrulandı — uygulandı \(bir kez\)/.test(m))); }
  { const tik = await karar(A.sayfa, "Onay Urun 3", "Reddet"); await bekleSunucu(A.sayfa, async () => ((await onayDb("u-onay-3"))[0] || {}).durum === "Reddedildi");
    const db = await onayDb("u-onay-3"); olc("OE7 Yönetici A üçüncü isteği reddeder (olumlu)", "Reddedildi; ürün 3 durur", `tık ${tik} · ${db[0] && db[0].durum} · ürün ${await urunVar("u-onay-3")}`, tik && db[0] && db[0].durum === "Reddedildi" && (await urunVar("u-onay-3")) === 1); }
  await A.tarayici.close(); await B.tarayici.close();

  // ═══════ ÇE1–ÇE5: çek görselleri ═══════
  const PNG = path.join(process.env.TMPDIR || "/tmp", "k1e-cek.png");
  fs.writeFileSync(PNG, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8HyBqd7AAAAAElFTkSuQmCC", "base64"));
  const gorselDb = (id) => c.query("select id, (on_yuz is not null and on_yuz <> '') o, (arka_yuz is not null and arka_yuz <> '') a from cek_gorselleri where id = $1", [id]).then((r) => r.rows[0] || null);
  const cekAc = async (s) => { await O.modulAc(s, "Çek & Senet"); await bekle(s, 1500); };
  const gorselEkle = async (s, cekId, yuz) => {
    const sat = s.locator(`[data-cek-satir="${cekId}"]`).first();
    await sat.locator(`button[title="Çekin ${yuz} yüzü"]`).first().click().catch(() => {}); await bekle(s, 600);
    // Dosya girişi ÇEK SATIRINDA aranır: sayfadaki ilk giriş Tanımlar › Logo Değiştir'dir (ilk koşuda yanlış girişe gidiyordu —
    // "Tanımlarda değişiklik yetkiniz yok").
    await sat.locator('input[type="file"]:not([capture])').first().setInputFiles(PNG).catch((e) => not(`dosya seçilemedi: ${kisa(e.message, 80)}`));
    await bekle(s, 2500);
  };
  const K = await ac("cekper", "cekper");
  await cekAc(K.sayfa);
  { const i0 = istekler.length; const t0 = K.toastlar.length; await gorselEkle(K.sayfa, "cek-on-1", "ÖN");
    await bekleSunucu(K.sayfa, async () => !!(await gorselDb("cek-on-1")));
    const y = istekler.slice(i0).filter((x) => /cek_gorselleri/.test(x.yol)); const g = await gorselDb("cek-on-1"); const yeni = K.toastlar.slice(t0).map((x) => x.m);
    olc("ÇE1 muhasebe kaydetmeli personel çek ön yüz görseli ekler", "cek_gorselleri 2xx; sunucuda ön yüz var; ret iletisi yok",
      `${y.map((x) => `${x.yol}:${x.kod}`).join(",") || "-"} · ${JSON.stringify(g)} · ${kisa(yeni.join(" ‖ "), 100)}`, y.length > 0 && y.every((x) => x.kod < 300) && g && g.o && !yeni.some((m) => /reddedildi/i.test(m))); }
  await c.query("update kas_cek set iptal = true where id = 'cek-on-2'");   // bakım bağlantısı: başka cihazda iptal (ekran bayat)
  { const i0 = istekler.length; const t0 = K.toastlar.length; await gorselEkle(K.sayfa, "cek-on-2", "ÖN"); await bekle(K.sayfa, 2500);
    const y = istekler.slice(i0).filter((x) => /cek_gorselleri/.test(x.yol)); const g = await gorselDb("cek-on-2"); const yeni = K.toastlar.slice(t0).map((x) => x.m);
    olc("ÇE2 iptal edilmiş çeke (bayat ekran) görsel", "4xx; 'KAYDEDİLMEDİ' iletisi; sunucuda satır yok",
      `${y.map((x) => `${x.yol}:${x.kod}`).join(",") || "-"} · ${JSON.stringify(g)} · ${kisa(yeni.join(" ‖ "), 160)}`, y.some((x) => x.kod >= 400) && !g && yeni.some((m) => /KAYDEDİLMEDİ/.test(m))); }
  { const i0 = istekler.length; const t0 = K.toastlar.length; await gorselEkle(K.sayfa, "cek-on-1", "ARKA");
    await bekleSunucu(K.sayfa, async () => !!((await gorselDb("cek-on-1")) || {}).a);
    const y = istekler.slice(i0).filter((x) => /cek_gorselleri/.test(x.yol)); const govde = y.map((x) => x.govde).join(" ");
    const g1 = await gorselDb("cek-on-1"); const g2 = await gorselDb("cek-on-2"); const yeni = K.toastlar.slice(t0).map((x) => x.m);
    olc("ÇE3 geçerli çeke arka yüz (reddedilen sonraki yazmayla gitmez)", "2xx; gövdede cek-on-1 VAR, cek-on-2 YOK; sunucu cek-on-1 ön+arka, cek-on-2 yok",
      `${y.map((x) => `${x.yol}:${x.kod}`).join(",") || "-"} · gövde 1 ${govde.includes("cek-on-1")} 2 ${govde.includes("cek-on-2")} · ${JSON.stringify(g1)} / ${JSON.stringify(g2)} · ${kisa(yeni.join(" ‖ "), 80)}`,
      y.length > 0 && y.every((x) => x.kod < 300) && govde.includes("cek-on-1") && !govde.includes("cek-on-2") && g1 && g1.o && g1.a && !g2); }
  await goruntu(K.sayfa, "ce3-cek-gorsel"); await K.tarayici.close();
  const G = await ac("cekgor", "cekgor");
  { const r = await fetchSayfa(G.sayfa, "cek_gorselleri?id=eq.cek-on-1&select=id"); let n = -1; try { n = JSON.parse(r.metin).length; } catch (_) { /* */ }
    await cekAc(G.sayfa);
    const once = JSON.stringify(await gorselDb("cek-on-1"));
    const i0 = istekler.length; const t0 = G.toastlar.length;
    const dugme = await G.sayfa.locator('[data-cek-satir="cek-on-1"] button[title="Çekin ÖN yüzü"]').count();
    // Görsel varsa düğme büyütür; "Düzenle" ile düzenleme kipine geçilir (ColorSwatch) — yalnız görüntüleme yetkili kullanıcıya da açık.
    await G.sayfa.locator('[data-cek-satir="cek-on-1"] button[title*="Büyüt"]').first().click().catch(() => {}); await bekle(G.sayfa, 600);
    await G.sayfa.locator('[data-gorsel-duzenle="1"]').first().click().catch(() => {}); await bekle(G.sayfa, 600);
    await G.sayfa.locator('[data-cek-satir="cek-on-1"] input[type="file"]:not([capture])').first().setInputFiles(PNG).catch((e) => not(`ÇE4 dosya girişi yok: ${kisa(e.message, 80)}`)); await bekle(G.sayfa, 4000);
    const y = istekler.slice(i0).filter((x) => /cek_gorselleri/.test(x.yol)); const yeni = G.toastlar.slice(t0).map((x) => x.m);
    olc("ÇE4 muhasebe yalnız görüntüleme: okur, ekleyemez", "okuma 1 satır; yazma gittiyse 4xx + 'KAYDEDİLMEDİ' iletisi; sunucu aynı",
      `okuma ${r.durum} ${n} · düğme ${dugme} · ${y.map((x) => `${x.yol}:${x.kod}`).join(",") || "yazma yok"} · sunucu ${once === JSON.stringify(await gorselDb("cek-on-1")) ? "aynı" : "DEĞİŞTİ"} · ${kisa(yeni.join(" ‖ "), 140)}`,
      n === 1 && once === JSON.stringify(await gorselDb("cek-on-1")) && (y.length === 0 || (y.every((x) => x.kod >= 400) && yeni.some((m) => /KAYDEDİLMEDİ/.test(m))))); }
  await G.tarayici.close();
  const S2 = await ac("onayper", "onayper2");
  { const r = await fetchSayfa(S2.sayfa, "cek_gorselleri?id=eq.cek-on-1&select=id,on_yuz"); let n = -1; try { n = JSON.parse(r.metin).length; } catch (_) { /* */ }
    olc("ÇE5 muhasebe yetkisi olmayan oturum görsel kimliğiyle okur", "0 satır", `${r.durum} ${n}`, n === 0); }
  await S2.tarayici.close();
}
module.exports = { onayEkran };
