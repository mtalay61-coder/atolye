#!/usr/bin/env node
// EKRAN SINAMASI — GERİ DÖNÜŞ İSTEMCİSİ + 156 KURULU + KART YAPISI BELİRLENMİŞ (4 Aralık).
// Kullanıcı: "1.744.117 + 156 kurulu ve kart yapısı belirlenmişken: KR120 anlaşılır gösterilsin; reddedilen işlemde kayıt değişmesin."
// (Geri dönüş numarası 1.744.119'a taşındı: 1.744.118 yerelde derlendi, uygulama yalnız YÜKSEK numaraya geçer. Kod = 1.744.114.)
// Düzenek: gerçek yerel PostgreSQL (şablon b17_156 = taban + Y + R17 + 156), uygulama gerçek-pg-kopru ile ona yazar (sahte yanıt YOK).
//   YAPILI  hammadde, sunucuda renksiz / ölçüsüz BELİRLENMİŞ (hy_kart_kullanim_degistir ile), tek varyantı renksiz-ölçüsüz.
//   SERBEST hammadde, alanı boş (belirlenmemiş) — eski istemcinin bugünkü gibi çalıştığının denetimi.
// Adımlar (eski istemcide alan / Belirle ekranı YOK; kartta Renk Ekle / Boyut Ekle görünür):
//   1  YAPILI › Renk Ekle › Bordo        → sunucu KR120; ekranda sebep okunur mu; sunucuda varyant / alan değişmedi mi
//   2  YAPILI › Boyut Ekle › 40          → aynı
//   3  AYNI cihaz: reddedilen varyant yerel kopyada "bekleyen — inceleme gerekiyor" olarak kalır mı (1.744.114 kodunun bilinen davranışı:
//      kalıcı ret kendiliğinden denenmez, yerel kopya korunur). Yönetici "Bu cihazdakini bırak, buluttan yükle" → kart sunucudaki hâle döner.
//   4  SERBEST › Renk Ekle › Bordo       → kabul (belirlenmemiş kart bugünkü gibi)
// Koşu: ISTEMCI_DIZIN=<1.744.119 ağacı, test/test.html derlenmiş> EKRAN_SABLON=b17_156 node test/inceleme/ekran-hammadde-yapi-eski-istemci.js
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b17_156", DB = "hy_eski_ekran";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 400) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  const hy = (await c.query("select public.hy_surum() s")).rows[0].s;
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ('olcu-hy-40', '40', 'Boyut', true) on conflict (id) do nothing`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif, kod) values ('r-hy-bordo', 'Bordo', 'renk', true, 'HB1') on conflict (id) do nothing`);
  await c.query(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{bedenler}', (veri -> 'bedenler') || '[{"id":"olcu-hy-40","ad":"40","tip":"Boyut"}]'::jsonb),
     '{renkler}', (veri -> 'renkler') || '[{"id":"r-hy-bordo","ad":"Bordo","kod":"HB1","barkodKodu":"17"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values
     ('h-yapili', 'YAPILI', 'Hammadde', null, 'Boyut', 'adet', 981), ('h-serbest', 'SERBEST', 'Hammadde', null, 'Boyut', 'adet', 982)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-yapili-0', 'h-yapili', null, null), ('v-serbest-0', 'h-serbest', null, null)`);
  await c.query("commit");
  // Alan sunucunun KENDİ işleviyle belirlenir (yeni istemcinin "Belirle"si bunu çağırır).
  await c.query(`select public.hy_kart_kullanim_degistir('h-yapili', '', '', 'renksiz', 'olcusuz')`);
  const durum = async (u) => { const k = (await c.query(`select coalesce(renk_kullanimi, '∅') || '/' || coalesce(olcu_kullanimi, '∅') a from public.urunler where id = $1`, [u])).rows[0].a;
    const v = (await c.query(`select coalesce(renk_id, '-') || '/' || coalesce(olcu_id, '-') || case when aktif then '' else ' (pasif)' end k from public.stk_varyant where urun_id = $1 order by 1`, [u])).rows.map((x) => x.k);
    return { alan: k, varyant: v }; };
  const yerel = async (s, ad) => { const u = ((await O.depoOku(s, "stok:items")) || []).find((p) => p.ad === ad); return u ? (u.variants || []).map((v) => `${v.renkId || v.renk || "-"}/${v.olcuId || v.beden || "-"}`).sort() : null; };

  yaz(`ekran-hammadde-yapi-eski-istemci · istemci ${surum()} · şablon ${SABLON} · hy_surum() = ${hy} · gerçek yerel PostgreSQL (sahte yanıt yok)`);
  const once = await durum("h-yapili"); yaz(`  BAŞLANGIÇ · YAPILI sunucuda: ${JSON.stringify(once)} · SERBEST: ${JSON.stringify(await durum("h-serbest"))}`);
  let a = await ekranAc(DB); let s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  const kartAc = async (sf, ad) => { await O.modulAc(sf, "Stok"); await sf.waitForTimeout(900);
    const tikla = () => sf.evaluate((urunAd) => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === urunAd && e.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return true; } } return false; }, ad);
    if (!(await tikla())) { await sf.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^Hammadde/.test(x.textContent.trim())); if (b) b.click(); }); await sf.waitForTimeout(700); await tikla(); }
    await sf.waitForTimeout(1000);
    if (!(await sf.locator("[data-kart-renk-ekle-ac]:visible, [data-kart-boyut-ekle-ac]:visible, [data-kart-renk-arama]:visible").count())) { await sf.getByText("Renk / beden ekle", { exact: false }).first().click().catch(() => {}); await sf.waitForTimeout(500); } };
  const renkEkle = async (sf, yazi, oneri) => { if (!(await sf.locator("[data-kart-renk-arama]:visible").count())) { await sf.locator("[data-kart-renk-ekle-ac]:visible").first().click(); await sf.waitForTimeout(400); }
    const kutu = sf.locator("[data-kart-renk-arama]:visible").first(); await kutu.click(); await kutu.fill(yazi); await sf.waitForTimeout(400);
    await sf.locator(`[data-aramali-oneri="${oneri}"]`).first().dispatchEvent("mousedown").catch(() => {}); await sf.waitForTimeout(300);
    await sf.locator("[data-kart-renk-ekle]:visible").first().click().catch(() => {}); };
  const boyutEkle = async (sf, ad) => { await sf.locator("[data-kart-boyut-ekle-ac]:visible").first().click(); await sf.waitForTimeout(400);
    const sec = await sf.locator("[data-kart-olcu-sec]:visible option").evaluateAll((os) => os.filter((o) => o.value).map((o) => ({ deger: o.value, ad: o.getAttribute("data-olcu-ad") })));
    const h = sec.find((o) => o.ad === ad); if (h) await sf.locator("[data-kart-olcu-sec]:visible").first().selectOption(h.deger); await sf.waitForTimeout(200);
    await sf.locator("[data-kart-olcu-ekle]:visible").first().click(); };
  // Ekranda görünen kural reddi / inceleme metinleri (bildirim kayar; şerit ve inceleme listesi kalıcı).
  const ekranMetni = (sf) => sf.evaluate(() => [...document.querySelectorAll("*")].filter((e) => e.children.length === 0 && e.getBoundingClientRect().width > 0 && /KR\d{3}|inceleme|reddetti|açılamaz/i.test(e.textContent || ""))
    .map((e) => e.textContent.trim().replace(/\s+/g, " ").slice(0, 300)).filter((x, i, d) => d.indexOf(x) === i).slice(0, 6));
  const kartGorunen = (sf) => sf.evaluate(() => { const ks = [...document.querySelectorAll("[data-varyant-satir], [data-kart-varyant]")].filter((x) => x.getBoundingClientRect().width > 0); return ks.length; });

  yaz(`\n■ 1 · YAPILI (sunucuda renksiz / ölçüsüz) › Renk Ekle › Bordo`);
  await kartAc(s, "YAPILI"); const y0 = await yerel(s, "YAPILI"); yaz(`  YEREL önce · ${JSON.stringify(y0)}`);
  await renkEkle(s, "Bor", "Bordo"); await s.waitForTimeout(6000);
  const t1 = kisa(await toastlar(s)), e1 = await ekranMetni(s), d1 = await durum("h-yapili"), y1 = await yerel(s, "YAPILI");
  yaz(`  EKRAN · bildirim: ${t1}`); yaz(`  EKRAN · kalıcı metinler: ${JSON.stringify(e1)}`); yaz(`  SUNUCU · ${JSON.stringify(d1)} · YEREL sonra · ${JSON.stringify(y1)}`);
  const kr1 = [t1, ...e1].join(" | ");
  k_("1a · sunucu KR120 ile reddetti ve ekranda sebebiyle (kart adı + 'renksiz' + 'Hiçbir şey kaydedilmedi') gösterildi",
    [/KR120/.test(kr1), /YAPILI/.test(kr1), /RENKSİZ|renksiz/.test(kr1), /Hiçbir şey kaydedilmedi/.test(kr1)], [true, true, true, true]);
  k_("1b · sunucuda varyant ve alan değişmedi", d1, once);

  yaz(`\n■ 2 · YAPILI › Boyut Ekle › 40`);
  await kartAc(s, "YAPILI"); await boyutEkle(s, "40").catch((e) => yaz(`  (Boyut Ekle düğmesi: ${kisa(e.message, 120)})`)); await s.waitForTimeout(6000);
  const t2 = kisa(await toastlar(s)), e2 = await ekranMetni(s), d2 = await durum("h-yapili"), y2 = await yerel(s, "YAPILI");
  yaz(`  EKRAN · bildirim: ${t2}`); yaz(`  EKRAN · kalıcı metinler: ${JSON.stringify(e2)}`); yaz(`  SUNUCU · ${JSON.stringify(d2)} · YEREL sonra · ${JSON.stringify(y2)}`);
  const kr2 = [t2, ...e2].join(" | ");
  k_("2a · KR120 ekranda, sebebi ölçüsüz", [/KR120/.test(kr2), /ÖLÇÜSÜZ|ölçüsüz/.test(kr2)], [true, true]);
  k_("2b · sunucuda varyant ve alan değişmedi", d2, once);
  const red = (a.k.gunluk || []).filter((x) => !["GET", "HEAD", "OPTIONS"].includes(x.m) && x.durum >= 400).map((x) => `${x.m} ${x.yol.slice(0, 30)} ${x.durum} ${x.kod || ""}`);
  yaz(`  reddedilen yazmalar: ${JSON.stringify(red)}`);

  // 3 · AYNI cihaz, ret sonrası: ekranda ne kaldı, bekleyen şeridi ne diyor; "bırak" ile buluttaki hâle dönüş.
  yaz(`\n■ 3 · AYNI cihaz: ret sonrası yerel kopya ve "Bu cihazdakini bırak, buluttan yükle"`);
  // Bu cihazın yerel kopyası (stok:items; yazma sonrası dolu) ve sunucu.
  const kartMetni = async (sf, ad) => { const v = await yerel(sf, ad); return v ? v.some((x) => /r-hy-bordo/.test(x)) : "yerel kopya yok (sunucudan okunuyor)"; };
  const bordoGorunur = await kartMetni(s, "YAPILI");
  const serit = await s.evaluate(() => { const d = document.querySelector("[data-bekleyen-yazma]"); return d ? d.innerText.replace(/\s+/g, " ").trim().slice(0, 300) : null; });
  yaz(`  EKRAN · kartta Bordo görünüyor mu: ${bordoGorunur} · bekleyen şeridi: ${serit}`);
  yaz(`  NOT: 1.744.114 kodu kalıcı reddi (KRnnn) kendiliğinden yeniden göndermez ve yerel kopyayı silmez — "bekleyen, inceleme gerekiyor" şeridinde`);
  yaz(`       durur; sunucu ve öteki cihazlar değişmez. Yayındaki sürümün bütün KR retlerindeki davranışı bu (geri dönüş sürümü bunu değiştirmez).`);
  k_("3a · reddedilen değişiklik yalnız bu cihazda, 'inceleme gerekiyor (kendiliğinden denenmez)' şeridinde; sunucu aynı",
    [bordoGorunur, /inceleme gerekiyor/.test(serit || ""), await durum("h-yapili")], [true, true, once]);
  for (let i = 0; i < 3; i += 1) { await s.keyboard.press("Escape").catch(() => {}); await s.waitForTimeout(200); }
  await s.evaluate(() => { const b = [...document.querySelectorAll("[data-bekleyen-cip]")].find((x) => /inceleme/.test(x.textContent)); if (b) b.click(); }); await s.waitForTimeout(500);
  yaz(`  EKRAN · ayrıntı paneli: ${kisa(await s.evaluate(() => { const d = document.querySelector("[data-bekleyen-ayrinti]"); return d ? d.innerText : "(açılmadı)"; }), 500)}`);
  const birak = await s.locator("[data-bekleyen-birak]").count();
  if (birak) { await Promise.all([s.waitForEvent("load", { timeout: 15000 }).catch(() => {}), s.evaluate(() => document.querySelector("[data-bekleyen-birak]").click())]); await s.waitForTimeout(3500);
    const { girisYap } = require(path.join(__dirname, "../ekran/ortak-ekran.js")); await girisYap(s).catch(() => {}); await s.waitForTimeout(1500); }
  const bordo3 = await kartMetni(s, "YAPILI"); const serit3 = await s.evaluate(() => !!document.querySelector("[data-bekleyen-yazma]"));
  yaz(`  EKRAN (bıraktıktan sonra) · "bırak" düğmesi vardı: ${birak > 0} · kartta Bordo: ${bordo3} · bekleyen şeridi: ${serit3} · SUNUCU · ${JSON.stringify(await durum("h-yapili"))}`);
  k_("3b · Yönetici 'bırak' ile kart buluttaki hâle döndü (Bordo yok, şerit yok); sunucu aynı", [birak > 0, bordo3 === true, serit3, await durum("h-yapili")], [true, false, false, once]);
  await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {});
  a = await ekranAc(DB); s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  await kartAc(s, "YAPILI"); const bordoYeni = await s.evaluate(() => [...document.querySelectorAll("*")].some((e) => e.children.length === 0 && e.getBoundingClientRect().width > 0 && /^Bordo$/.test((e.textContent || "").trim())));
  k_("3c · başka cihaz / yeni oturum: YAPILI kartında Bordo görünmüyor", bordoYeni, false);

  yaz(`\n■ 4 · SERBEST (alan boş) › Renk Ekle › Bordo — denetim: belirlenmemiş kart bugünkü gibi`);
  await kartAc(s, "SERBEST"); await renkEkle(s, "Bor", "Bordo"); await s.waitForTimeout(6000);
  const d4 = await durum("h-serbest"); yaz(`  EKRAN · bildirim: ${kisa(await toastlar(s), 200)} · SUNUCU · ${JSON.stringify(d4)}`);
  k_("4 · belirlenmemiş kartta renk eklendi (alan boş kaldı)", d4, { alan: "∅/∅", varyant: ["-/-", "r-hy-bordo/-"] });
  const red4 = (a.k.gunluk || []).filter((x) => !["GET", "HEAD", "OPTIONS"].includes(x.m) && x.durum >= 400).map((x) => `${x.m} ${x.yol.slice(0, 30)} ${x.durum} ${x.kod || ""}`);
  const hata = a.hatalar;
  yaz(`\n  2. oturumda reddedilen yazmalar: ${JSON.stringify(red4)} · sayfa hataları: ${JSON.stringify(hata)}`);
  k_("yalnız 1–2. adımlarda KR120; başka ret ve sayfa hatası yok", [red.every((x) => /KR120/.test(x)) && red.length >= 1, red4, hata], [true, [], []]);
  await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); await c.end();
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  const cikti = process.env.CIKTI; if (cikti) fs.writeFileSync(cikti, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
