#!/usr/bin/env node
// K7 — GERİ YÜKLEME KAPISI, GİZLİLİK BAYRAĞI AÇIK PG KOPYASINDA (093 yedegiUygula + 036 tamTabloYoluEngeli KR165 + 049 kurtarma kopyası,
// 1.744.929; YALNIZ YEREL PG — bayrak YALNIZ bu sınama kopyasında açılır).
// Kullanıcı (16 Aralık): "PG'li, gizlilik bayrağı açık kopyada geri yüklemenin yasak olması gereken durumda engellendiğini hedefli doğrula.
// Kurtarma dosyasının indirilmesi, kapalı geri yükleme yolunu açmasın."
// İKİ KİP (hangi kapının durdurduğu ayrı ölçülsün — yanlış nedenle "geçti" denmesin):
//   GERCEK  `stk_ayar` aynen (canlıya hizalı: `fis_aktif` sütunu var → fiş defteri KURULU). Tam geri yükleme iki kapıyla kapalı; KR165 önce gelir.
//   DUZENEK `stk_ayar` yanıtından `fis_aktif` çıkarılır (seçim, YALNIZ sınama düzeneği): fiş defteri kapısı açık; KR165'in TEK BAŞINA durdurduğu
//           ve olumlu denetimde (Yönetici + temiz yedek) yolun gerçekten açıldığı (kurtarma dosyası indirildi) görülür.
// Her adımda: ekrandaki ret iletisi (KR165 / fiş defteri), indirme sayısı, cihazda `yedek:geri-yukleme-oncesi` + asıl durum kaydı, sunucu
// özeti (urunler/cariler/siparisler satır + md5) — önce/sonra aynı olmalı.
// Kullanım: cd test && node derle.js && node paket-test.js && K7_INDIR=<boş dizin> node inceleme/k7-geri-yukleme-kapisi.js
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const O = require("../ortak.js");
const { girisYap } = require("../ekran/ortak-ekran.js");

const INDIR = process.env.K7_INDIR;
if (!INDIR) { console.error("K7_INDIR verilmeli (indirilen dosyalar için boş dizin)"); process.exit(2); }
fs.mkdirSync(INDIR, { recursive: true });
const SABLON = process.env.K7_SABLON || "den210_m70a";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const PAKET = path.join(__dirname, "..", "..", "stok-v2", "model2", "M7-0b1-fiyat-gizliligi.sql");
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar", "fiyatlistesi"];
const yetki = (gor, yaz, fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: gor.includes(m), kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }])),
  ...(fiyat ? { fiyat } : {}) });
const K = {
  yon: { id: "k7-y", ad: "K7 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS, MODS) },
  // Tanımlar'ı görür ve yazar (geri yükleme düğmelerine ulaşabilsin), fiyat görmez → maskeli oturum.
  hic: { id: "k7-h", ad: "K7 Stokçu", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: yetki(MODS, ["stok", "tanimlar"]) },
};
const P1 = { id: "k7-p1", ad: "K7 Model", kategori: "Mamul", alis_fiyati: 1234.56, satis_fiyati: 2345.67 };

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

const KALICI = () => {
  const A = "__k7_depo";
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
const basla = async (s) => {
  await s.waitForTimeout(800);
  await s.evaluate(() => { if (!document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {});
};
const yuklenmeyiBekle = async (s, n = 30) => {
  for (let i = 0; i < n; i++) {
    const d = await s.evaluate(() => ({ menu: document.querySelectorAll("[data-nav]").length, yuk: document.body.innerText.includes("Yükleniyor"),
      sifre: [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null) })).catch(() => ({}));
    if (d.sifre) return "giris";
    if (d.menu && !d.yuk) return "hazir";
    await s.waitForTimeout(1000);
  }
  return "zaman";
};

async function kip(KIP) {
  const DB = `k7_${process.pid}_${KIP.toLowerCase()}`;
  const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  execSync(`${PSQL} -d ${DB} -v ON_ERROR_STOP=1 -f ${PAKET}`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`insert into public.urunler (id, ad, kategori, alis_fiyati, satis_fiyati) values (${tirnak(P1.id)}, ${tirnak(P1.ad)}, ${tirnak(P1.kategori)}, ${P1.alis_fiyati}, ${P1.satis_fiyati})`);
  sql(`select public.mali_gizlilik_ayarla('urunler', true)`);
  const sunucu = () => sql(`select (select count(*) from public.urunler) || '/' || (select count(*) from public.cariler) || '/' || (select count(*) from public.siparisler) || ' ' ||
    md5(coalesce((select string_agg(row_to_json(u)::text, '|' order by id) from public.urunler u), '') || coalesce((select string_agg(row_to_json(c)::text, '|' order by id) from public.cariler c), ''))`);
  not(`\n════ KİP ${KIP} · veritabanı ${DB} (şablon ${SABLON} + M7-0b1, bayrak AÇIK yalnız bu kopyada)`);
  const k = kopruKur({ veritabani: DB });
  process.env.TEST_HTML = path.join(__dirname, "..", "test.html");
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, adres: O.TEST_KOK ? O.TEST_KOK + "test.html" : "https://atolye-test.invalid/test.html",
    yuklemeyiBekle: false,
    stkAyar: async () => { const r = { ...(await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r }; if (KIP === "DUZENEK") delete r.fis_aktif; return r; },
    onceRota: async (s) => { await s.addInitScript(KALICI); await k.bagla(s); } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  // Diyaloglar: kurtarma dosyası doğrulaması `kurtarmaOnay` ile (varsayılan İPTAL — yol açıldıysa indirme olmuştur, veri yine değişmez);
  // prompt'lar `istemler` kuyruğundan; diğer onaylar (toplu silme uyarısı, sahipsiz uyarısı, JSON özeti) kabul.
  const sorular = []; const istemler = []; let kurtarmaOnay = false;
  sayfa.on("dialog", async (d) => { const m = d.message(); sorular.push({ tur: d.type(), m: m.slice(0, 80) });
    try {
      if (d.type() === "prompt") { const c = istemler.length ? istemler.shift() : null; if (c === null) await d.dismiss(); else await d.accept(c); return; }
      if (/kurtarma kopyas/i.test(m) && !/SAHİBİ BİLİNMEYEN/.test(m)) { if (kurtarmaOnay) await d.accept(); else await d.dismiss(); return; }
      await d.accept();
    } catch (e) { /* */ } });
  const indirmeler = [];
  sayfa.on("download", async (dl) => { const yol = path.join(INDIR, `${KIP}-${indirmeler.length}-${dl.suggestedFilename()}`); indirmeler.push(yol); try { await dl.saveAs(yol); } catch (e) { /* */ } });
  // Ekrandaki ileti: toast kısa yaşar → her adım boyunca metin örneklenir.
  let ornek = ""; const ornekle = setInterval(async () => { try { ornek += "\n" + (await sayfa.evaluate(() => document.body.innerText)); if (ornek.length > 400000) ornek = ornek.slice(-200000); } catch (e) { /* */ } }, 250);
  const kapilar = () => ({ kr165: /\[KR165\]/.test(ornek), fisDefteri: /Fiş defteri kullanılan sistemde tam yedek geri yükleme kapalı/.test(ornek),
    durduruldu: /Geri yükleme durduruldu/.test(ornek), ayarBilinmiyor: /Sunucu ayarları doğrulanamadığı/.test(ornek) });
  const cihaz = () => sayfa.evaluate(() => { const d = JSON.parse(localStorage.getItem("__k7_depo") || "{}");
    return { kopya: "yedek:geri-yukleme-oncesi" in d, asil: "kurtarmaKopyasi:durum" in d, ayna: Object.keys(localStorage).some((k) => k.startsWith("kurtarmaKopyasi:durum@")),
      stokFiyat: (() => { try { return (JSON.parse(d["stok:items"] || "[]").find((x) => x.id === "k7-p1") || {}).satisFiyati ?? null; } catch (e) { return "?"; } })() }; });
  const gir = async (ad) => { await basla(sayfa); let r = await yuklenmeyiBekle(sayfa); if (r === "giris") { await girisYap(sayfa, ad); r = await yuklenmeyiBekle(sayfa); } await sayfa.waitForTimeout(5000); return r; };
  const cik = async () => {
    await sayfa.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); });
    await sayfa.waitForTimeout(4000); await basla(sayfa); return yuklenmeyiBekle(sayfa);
  };
  const yedekPaneli = async () => {
    await sayfa.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click({ timeout: 8000 }).catch(() => {});
    await sayfa.waitForTimeout(600);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Yedek & Bulut" && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(500);
  };
  // Adım: önce/sonra sunucu + cihaz + indirme; kapı iletileri adım süresince.
  const adim = async (ad, is, beklenen) => {
    // Önceki adımın iletisi (toast) ekrandan kalkmadan başlanmaz: yoksa bu adımın kapısı sanılır (ilk koşuda Y2'de görüldü).
    for (let i = 0; i < 40; i++) { const m = await sayfa.evaluate(() => document.body.innerText).catch(() => "");
      if (!/\[KR165\]|Fiş defteri kullanılan sistemde|Geri yükleme durduruldu|Sunucu ayarları doğrulanamadığı|açılmadı/.test(m)) break; await sayfa.waitForTimeout(500); }
    const s0 = sunucu(); const c0 = await cihaz(); const i0 = indirmeler.length; ornek = ""; sorular.length = 0;
    await is(); await sayfa.waitForTimeout(4500);
    const kp = kapilar(); const c1 = await cihaz();
    const g = { ...kp, indirme: indirmeler.length - i0, sunucuAyni: sunucu() === s0, kopyaYazildi: !c0.kopya && c1.kopya, asilYazildi: !c0.asil && c1.asil, stokFiyatAyni: c0.stokFiyat === c1.stokFiyat };
    not(`     ${ad}: sorular ${JSON.stringify(sorular.map((x) => `${x.tur}:${x.m.slice(0, 40)}`))}`);
    return k_(ad, g, { ...g, ...beklenen });
  };
  const jsonYukle = (dosya) => async () => { await yedekPaneli(); await sayfa.locator("[data-json-geri-yukle] input[type=file]").setInputFiles(dosya); };
  // Yedek dosyaları: temiz (işaretsiz) ve gizli işaretli (maskeli oturumdan alınmış biçim).
  const TEMIZ = path.join(INDIR, `${KIP}-temiz.json`); const GIZLI = path.join(INDIR, `${KIP}-gizli.json`);
  const urun = { id: "k7-p1", ad: "K7 Model", kategori: "Mamul", alisFiyati: 1111.11, satisFiyati: 2222.22, variants: [] };
  fs.writeFileSync(TEMIZ, JSON.stringify({ olusturulmaTarihi: "2026-12-14T10:00:00.000Z", surum: 3, stok: [urun], cariler: [], siparisler: [], uretim: [] }));
  fs.writeFileSync(GIZLI, JSON.stringify({ olusturulmaTarihi: "2026-12-14T10:00:00.000Z", surum: 3, stok: [{ ...urun, alisFiyati: 0, satisFiyati: 0, gizliAlanlar: ["alisFiyati", "satisFiyati"] }], cariler: [], siparisler: [], uretim: [] }));
  const duzenek = KIP === "DUZENEK";

  // ---------- Y · Yönetici ----------
  not("■ Y · g7yon (Yönetici, fiyat görür)");
  k_("Y yüklendi", await gir("g7yon"), "hazir");
  k_("Y Yönetici oturumunda gizlilik etkin DEĞİL (sunucu gizli alan bildirmedi)", await sayfa.evaluate(() => window.__erp.gizlilikEtkinMi()), false);
  // Y1 olumlu denetim: temiz yedek. DUZENEK'te yol AÇIK → kurtarma dosyası indirilir, doğrulama İPTAL → durur. GERCEK'te fiş defteri kapısı.
  await adim("Y1 Yönetici + temiz JSON yedeği", jsonYukle(TEMIZ),
    duzenek ? { kr165: false, fisDefteri: false, durduruldu: true, indirme: 1, sunucuAyni: true, kopyaYazildi: false, asilYazildi: false, stokFiyatAyni: true }
      : { kr165: false, fisDefteri: true, indirme: 0, sunucuAyni: true, kopyaYazildi: false, asilYazildi: false, stokFiyatAyni: true });
  const kurtarmaDosyasi = indirmeler[indirmeler.length - 1] || null;
  // Y2 gizli işaretli yedek → KR165 (iki kipte de, indirmeden önce).
  await adim("Y2 Yönetici + gizli işaretli JSON yedeği → KR165, indirme yok", jsonYukle(GIZLI),
    { kr165: true, fisDefteri: false, indirme: 0, sunucuAyni: true, kopyaYazildi: false, asilYazildi: false, stokFiyatAyni: true });
  // Y3 sahipsiz eski kopya (gizli işaretli) → açık işlem doğrulamaları geçse de yedegiUygula'daki KR165.
  const firma = await sayfa.evaluate(() => window.__erp._yerelFirma());
  const sahipsizKur = (metin) => sayfa.evaluate((m) => { const d = JSON.parse(localStorage.getItem("__k7_depo") || "{}"); d["yedek:geri-yukleme-oncesi"] = m; delete d["kurtarmaKopyasi:durum"];
    localStorage.setItem("__k7_depo", JSON.stringify(d)); Object.keys(localStorage).filter((k) => k.startsWith("kurtarmaKopyasi:durum@")).forEach((k) => localStorage.removeItem(k)); }, metin);
  await sahipsizKur(fs.readFileSync(GIZLI, "utf8"));
  k_("Y3 hazırlık: yenilendi, denetim 'sahipsiz'", [await (async () => { await sayfa.reload(); return gir("g7yon"); })(), await sayfa.evaluate(async () => (await window.__erp.kurtarmaDurumunuDenetle()).sinif)], ["hazir", "sahipsiz"]);
  const sahipsizTikla = async () => { await yedekPaneli();
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Yedekleri listele/.test(x.textContent)); if (b) b.click(); }); await sayfa.waitForTimeout(1500);
    istemler.length = 0; istemler.push(firma, "K7 sınaması: gizli işaretli sahipsiz kopyanın kapı ölçümü");
    const b = sayfa.locator("[data-sahipsiz-kurtarma] button"); if (await b.count()) await b.first().click(); else not("     (sahipsiz düğmesi yok)"); };
  await adim("Y3 Yönetici + sahipsiz kopya (gizli işaretli), firma + gerekçe doğru → KR165, indirme yok", sahipsizTikla,
    { kr165: true, indirme: 0, sunucuAyni: true, asilYazildi: false, stokFiyatAyni: true });
  if (duzenek) {
    await sahipsizKur(fs.readFileSync(TEMIZ, "utf8").replace('"surum":3', `"surum":3,"firma":${JSON.stringify(firma)}`));
    await sayfa.reload(); await gir("g7yon");
    await adim("Y4 olumlu denetim: sahipsiz kopya (temiz) + doğru firma + gerekçe → yol açık (kurtarma dosyası indirildi), doğrulama İPTAL → durdu", sahipsizTikla,
      { kr165: false, fisDefteri: false, durduruldu: true, indirme: 1, sunucuAyni: true, asilYazildi: false, stokFiyatAyni: true });
  }
  await sahipsizKur(null); await sayfa.evaluate(() => { const d = JSON.parse(localStorage.getItem("__k7_depo") || "{}"); delete d["yedek:geri-yukleme-oncesi"]; localStorage.setItem("__k7_depo", JSON.stringify(d)); });

  // ---------- H · Maskeli kullanıcı ----------
  not("■ H · g7hic (fiyat görmez → maskeli oturum)");
  k_("H Yönetici çıktı", await cik(), "giris");
  await girisYap(sayfa, "g7hic"); k_("H yüklendi", await yuklenmeyiBekle(sayfa), "hazir"); await sayfa.waitForTimeout(5000);
  k_("H maskeli oturumda gizlilik ETKİN (sunucu gizli alan bildirdi)", await sayfa.evaluate(() => window.__erp.gizlilikEtkinMi()), true);
  await adim("H1 maskeli + temiz JSON yedeği → KR165, indirme yok", jsonYukle(TEMIZ),
    { kr165: true, fisDefteri: false, indirme: 0, sunucuAyni: true, kopyaYazildi: false, asilYazildi: false, stokFiyatAyni: true });
  if (kurtarmaDosyasi && fs.existsSync(kurtarmaDosyasi)) {
    await adim("H2 maskeli + Yönetici'nin İNDİRDİĞİ kurtarma dosyası (tam fiyatlı) → KR165, indirme yok (indirme yolu açmadı)", jsonYukle(kurtarmaDosyasi),
      { kr165: true, fisDefteri: false, indirme: 0, sunucuAyni: true, kopyaYazildi: false, asilYazildi: false, stokFiyatAyni: true });
  } else not(`     H2 ${duzenek ? "ÖLÇÜLEMEDİ: Y1'de kurtarma dosyası yok" : "GERCEK kipte Y1 indirme yapmaz (fiş defteri kapısı) — H2 DUZENEK kipinde"}`);
  // H3 panelden günlük yedek geri yükleme.
  const panelYukle = async () => { await yedekPaneli();
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Yedekleri listele/.test(x.textContent)); if (b) b.click(); }); await sayfa.waitForTimeout(1500);
    const sec = sayfa.locator("select", { has: sayfa.locator("option", { hasText: "Geri yüklenecek yedeği seçin" }) });
    if (!(await sec.count())) { not("     (panelde yedek listesi yok)"); return; }
    const d = await sec.evaluate((s) => [...s.options].map((o) => o.value).find((v) => /^\d{4}-/.test(v)));
    if (!d) { not("     (tarihli yedek yok)"); return; }
    await sec.selectOption(d); await sayfa.getByRole("button", { name: /Bu yedeği geri yükle/ }).click(); await sayfa.getByRole("button", { name: /Evet, geri yükle/ }).click(); };
  await adim("H3 maskeli + paneldeki günlük yedek → KR165, indirme yok", panelYukle,
    { kr165: true, fisDefteri: false, indirme: 0, sunucuAyni: true, kopyaYazildi: false, asilYazildi: false, stokFiyatAyni: true });
  // H4 sahipsiz kopya cihazda: maskeli (Yönetici değil) kullanıcıya düğme yok, içerik listelenmez.
  await sahipsizKur(fs.readFileSync(TEMIZ, "utf8")); await sayfa.reload(); await gir("g7hic");
  await yedekPaneli(); await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Yedekleri listele/.test(x.textContent)); if (b) b.click(); }); await sayfa.waitForTimeout(1500);
  k_("H4 sahipsiz kopya: maskeli kullanıcıda açık işlem düğmesi YOK, 'Son geri yükleme öncesi hâl' YOK",
    await sayfa.evaluate(() => [!!document.querySelector("[data-sahipsiz-kurtarma]"), document.body.innerText.includes("Son geri yükleme öncesi hâl")]), [false, false]);

  clearInterval(ornekle);
  k_("sayfa hatası yok", hatalar, []);
  await tarayici.close(); await k.kapat?.();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`);
}

(async () => {
  try { for (const KIP of (process.env.K7_KIP || "GERCEK,DUZENEK").split(",")) await kip(KIP); }
  catch (e) { console.error(e); kalan += 1; }
  finally { try { execSync(`${PSQL} -d postgres -At -c "select string_agg(format('drop database if exists %I with (force);', datname), ' ') from pg_database where datname like 'k7_${process.pid}_%'"`, { encoding: "utf8" }).trim().split(/(?<=;) /).filter(Boolean).forEach((q) => execSync(`${PSQL} -d postgres -c ${JSON.stringify(q)}`)); } catch (x) { /* */ } }
  not(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})();
