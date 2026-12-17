#!/usr/bin/env node
// A5 EKRAN SINAMASI (17 Aralık) — satış sevki ekranı, BİRLEŞİK TEMİZ KURULUM (kur.sh) + gerçek-pg-köprü + Chromium. Yalnız yerel.
// Kullanıcı (17 Aralık): "Ekran turunda ayırma → kısmi sevk → irsaliye → geri alma zincirini fiyat görmeyen kullanıcıyla doğrula. D1'de
// sipariş iptalini de gerçek kullanıcı yolundan ölç: sevk edilmiş kayıt sessizce silinmesin, açık ayırmalar tutarlı kalsın."
// Kullanıcılar: Sevkci (stok görüntüleme + sevk + ayırma + silme; FİYAT İZNİ YOK, sipariş / cari izni YOK) ve Ali (Yönetici; yalnız sipariş
// iptali adımı). Kalem fiyatı ayırt edilebilir bir değer (987,65): ekranda, irsaliye çıktısında ve sevk sekmesinin isteklerinde aranır.
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/a5-ekran.js
//   (TK_A5E_SABLON=<taban>: kur.sh yerine hazır taze kurulum kopyası — geliştirme koşusu; çıktıda yazılır)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, O } = require("../ekran/ortak-ekran.js");

const KOK = path.join(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const DB = "tk_a5e";
const CIKTI = path.join(__dirname, "cikti/a5-ekran.txt");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const FIYAT = "987";   // kalem fiyatı 987,65 — ekranda / çıktıda / istekte görünmemeli

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const KUL = { yon: "tk-yonetici@atolye.local", ali: "ali@atolye.local", sevkci: "sevkci@atolye.local" };
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
let c;
async function oturum(eposta, sql, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
const bekle = (s, ms) => s.waitForTimeout(ms);
const ileti = async (s) => { const l = s.locator("[data-stk2-ileti-metin]"); return (await l.count()) ? kisa(await l.first().innerText(), 400) : ""; };
const kv = (k) => satir(`select trim_scale(ayrilan)::text ayr, trim_scale(sevk_edilen)::text sevk, trim_scale(kalan)::text kalan, trim_scale(faturalanabilir)::text fatb,
  esleme_id is not null and esleme_guncel as esli from stk2_satis_kalem_v where kalem_id = $1`, [k]);
const depoda = (v, d) => deger("select coalesce((select trim_scale(miktar)::text from stk_bakiye where varyant_id = $1 and depo_id = $2), '0')", [v, d]);

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# A5 ekran sınaması — uygulama sürümü ${SURUM}; ekran src/159-stk2-sevk.jsx; taban: birleşik temiz kurulum (stok-v2/temiz-kurulum/kur.sh)`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_A5E_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_A5E_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ── HAZIRLIK (sınamanın kendi verisi, Yönetici oturumuyla; her adım doğrulanır) ──
  const hz = [];
  const adim = async (ad, sql, p) => { const x = await oturum(KUL.yon, sql, p); hz.push(`${ad}:${x.ok ? "ok" : `${x.kod} ${kisa(x.ileti, 120)}`}`); return x; };
  await adim("kullanıcılar", "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-ali", kullaniciAdi: "Ali", eposta: KUL.ali, rol: "Yönetici" },
    { id: "u-sevkci", kullaniciAdi: "Sevkci", eposta: KUL.sevkci, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true, ayirma: true, silme: true } } }])]);
  await adim("renk/beden", "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-41", ad: "41", tip: "Beden" }] })]);
  await adim("ürün", `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 987.65, 'TRY', 20)`);
  await adim("varyant", "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
    { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-41", olcu: "41" }] })]);
  const V = Object.fromEntries((await c.query("select olcu_id k, id from stk_varyant where aktif and urun_id = 'u-mamul'")).rows.map((x) => [x.k, x.id]));
  const V40 = V["b-40"];
  const D = { A: (await adim("depo A", "select stk2_depo_ekle('Ana Depo') id")).d, B: (await adim("depo B", "select stk2_depo_ekle('Mamul Depo') id")).d };
  const B = { cf: (await adim("birim çift", "select stk2_birim_ekle('Çift', 'çf') id")).d };
  await adim("stok ayarı", "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [B.cf, D.B]);
  await adim("giriş", "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: `a5e-gir-${process.pid}`, tur: "GIR", satirlar: [
    { varyant_id: V40, depo_id: D.B, girilen_miktar: 50 }, { varyant_id: V40, depo_id: D.A, girilen_miktar: 10 }] })]);
  await adim("cari", `insert into cariler (id, unvan, tip, adres, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', 'Merkez adresi', $1::jsonb)`,
    [JSON.stringify({ subeler: [{ id: "s-1", ad: "Kadıköy şube", adres: "Şube 1 adresi" }] })]);
  await adim("sipariş", `insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı')`);
  const kal = (id, miktar, stk2) => ({ id, siparis_id: "ss-1", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar, birim: "Çift", fiyat: 987.65, ...(stk2 ? { ek: { stk2 } } : {}) });
  await adim("kalemler", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [kal("sk-1", 30, { varyant_id: V40, birim_id: B.cf }), kal("sk-3", 5, null)] } })]);
  const kotu = hz.filter((x) => !x.endsWith(":ok"));
  ok("H-0 hazırlık (Ali Yönetici + Sevkci fiyatsız, ürün + varyant, 2 depo, giriş B 50 / A 10, cari + şube, sipariş SS-1: kimlikli 30 + kimliksiz 5)", !kotu.length && V40, kotu.join(" · ") || `${hz.length} adım`);

  // ── EKRAN: Sevkci ──
  const e = await ekranAc(DB, { kullanici: "Sevkci", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
  s.on("dialog", (d) => d.accept());
  const istekler = [];
  s.on("request", (r) => { if (/\/rest\/v1\//.test(r.url())) istekler.push(decodeURIComponent(r.url())); });
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 }); await bekle(s, 1500);
  const sekmeVar = await s.locator('[data-stk2-sekme="sevk"]').count();
  ok("E-1 Sevkci (fiyat izni yok) 'Satış sevki' sekmesini görür", sekmeVar === 1);
  const ilkIstek = istekler.length;
  await s.locator('[data-stk2-sekme="sevk"]').click(); await bekle(s, 1200);
  await s.locator('[data-stk2="sevk-siparis"]').selectOption("ss-1"); await bekle(s, 1800);
  if (process.env.A5E_HATA) console.log("DÖKÜM:", kisa(await s.locator("[data-stk2-modul]").innerText(), 3000), istekler.slice(ilkIstek).filter((u) => /stk2_satis|sevk|siparis|cariler/.test(u)).join("\n"));
  const esDurum = async (k) => s.locator(`[data-stk2-sevk-kalem="${k}"] [data-stk2-sevk-esleme]`).getAttribute("data-stk2-sevk-esleme");
  ok("E-2 kalem durumları: kimlikli kalem 'kimlikli', kimliksiz 'yok'", (await esDurum("sk-1")) === "kimlikli" && (await esDurum("sk-3")) === "yok",
    `${await esDurum("sk-1")} / ${await esDurum("sk-3")}`);

  // Ayırma: "Ayır / çöz" → ihtiyaç açılır → gömülü panelde B deposuna 8 ayır.
  await s.locator('[data-stk2-sevk-kalem="sk-1"] [data-stk2="sevk-ayir"]').click(); await bekle(s, 2500);
  const panelIh = await s.locator("[data-stk2-sevk-ayirma] [data-stk2-ihtiyac-satir]").count();
  await s.locator(`[data-stk2-sevk-ayirma] [data-stk2-ayir-depo="${D.B}"] [data-stk2="ayir-miktar"]`).fill("8");
  await s.locator('[data-stk2-sevk-ayirma] [data-stk2="ayir-kaydet"]').click(); await bekle(s, 2500);
  let k1 = await kv("sk-1");
  ok("E-3 ayırma: panel yalnız bu kalemin ihtiyacını gösterir; B'ye 8 ayrıldı", panelIh === 1 && k1.ayr === "8", `panel ${panelIh} satır · ${JSON.stringify(k1)} · ${await ileti(s)}`);

  // Kısmi sevk 1: sk-1 B'den 5, şube s-1, plaka.
  await s.locator('[data-stk2-sevk-kalem="sk-1"] [data-stk2="sevk-depo"]').selectOption(D.B);
  await s.locator('[data-stk2-sevk-kalem="sk-1"] [data-stk2="sevk-miktar"]').fill("5");
  await s.locator('[data-stk2="sevk-sube"]').selectOption("s-1");
  await s.locator('[data-stk2="sevk-plaka"]').fill("34 ABC 01");
  await s.locator('[data-stk2="sevk-kaydet"]').click(); await bekle(s, 2500);
  const il1 = await ileti(s);
  const no1 = (/irsaliye (SEV-[0-9]+)/.exec(il1) || [])[1];
  k1 = await kv("sk-1");
  const h1 = await satir("select sube_ad, teslim_adres, plaka from stk2_sevk_v where fis_no = $1", [no1 || ""]);
  ok("E-4 kısmi sevk: irsaliye kesildi; ayrılmıştan düştü (ayrılan 3), sevk 5, kalan 25, faturalanabilir 5; B deposu 45; şube adı/adresi irsaliyede",
    !!no1 && k1.ayr === "3" && k1.sevk === "5" && k1.kalan === "25" && k1.fatb === "5" && (await depoda(V40, D.B)) === "45"
      && h1.sube_ad === "Kadıköy şube" && h1.teslim_adres === "Şube 1 adresi" && h1.plaka === "34 ABC 01", `${il1} · ${JSON.stringify(k1)} · ${JSON.stringify(h1)}`);
  const hucre = async (k, a) => s.locator(`[data-stk2-sevk-kalem="${k}"] [data-stk2-sevk-${a}]`).getAttribute(`data-stk2-sevk-${a}`);
  ok("E-5 ekran sunucu sayılarını gösterir (ayrılan / sevk edilen / kalan / faturalanabilir)",
    Number(await hucre("sk-1", "ayrilan")) === 3 && Number(await hucre("sk-1", "edilen")) === 5 && Number(await hucre("sk-1", "kalan")) === 25 && Number(await hucre("sk-1", "faturalanabilir")) === 5,
    `${await hucre("sk-1", "ayrilan")} / ${await hucre("sk-1", "edilen")} / ${await hucre("sk-1", "kalan")} / ${await hucre("sk-1", "faturalanabilir")}`);

  // Kimliksiz kalem: doğrulamalı eşleme.
  await s.locator('[data-stk2-sevk-kalem="sk-3"] [data-stk2="sevk-esle"]').click(); await bekle(s, 1500);
  await s.locator('[data-stk2="sesle-varyant"]').selectOption(V40);
  await s.locator('[data-stk2="sesle-birim"]').selectOption(B.cf);
  await s.locator('[data-stk2="sesle-onay"]').check();
  await s.locator('[data-stk2="sesle-kaydet"]').click(); await bekle(s, 2500);
  const k3 = await kv("sk-3");
  ok("E-6 kimliksiz kalem doğrulamayla eşlendi (kaynak dogrulama)", k3.esli === true && (await esDurum("sk-3")) === "guncel"
    && (await deger("select kaynak from stk2_kalem_esleme where kalem_id = 'sk-3' and gecerli")) === "dogrulama", `${JSON.stringify(k3)} · ${await ileti(s)}`);

  // Kısmi sevk 2: iki kalem tek irsaliye — sk-1 B'den 3 (ayrılmışın tamamı), sk-3 A'dan 2.
  await s.locator('[data-stk2-sevk-kalem="sk-1"] [data-stk2="sevk-depo"]').selectOption(D.B);
  await s.locator('[data-stk2-sevk-kalem="sk-1"] [data-stk2="sevk-miktar"]').fill("3");
  await s.locator('[data-stk2-sevk-kalem="sk-3"] [data-stk2="sevk-depo"]').selectOption(D.A);
  await s.locator('[data-stk2-sevk-kalem="sk-3"] [data-stk2="sevk-miktar"]').fill("2");
  await s.locator('[data-stk2="sevk-kaydet"]').click(); await bekle(s, 2500);
  const il2 = await ileti(s);
  const no2 = (/irsaliye (SEV-[0-9]+)/.exec(il2) || [])[1];
  k1 = await kv("sk-1");
  const n2 = await deger("select count(*)::int from stk2_sevk_satir s join stk2_fis f on f.id = s.fis_id where f.no = $1", [no2 || ""]);
  ok("E-7 ikinci irsaliye iki kalem: sk-1 ayrılan 0 / sevk 8 / kalan 22; sk-3 sevk 2; A deposu 8", !!no2 && n2 === 2 && k1.ayr === "0" && k1.sevk === "8" && k1.kalan === "22"
    && (await kv("sk-3")).sevk === "2" && (await depoda(V40, D.A)) === "8", `${il2} · satır ${n2} · ${JSON.stringify(k1)}`);

  // İrsaliye çıktısı: yazdırma çerçevesi okunur (fiyat yok, şube var).
  await s.locator(`[data-stk2-irsaliye="${no1}"] [data-stk2="irsaliye-yazdir"]`).click(); await bekle(s, 1200);
  const cikti = await s.evaluate(() => [...document.querySelectorAll('iframe[aria-hidden="true"]')].map((f) => (f.contentDocument && f.contentDocument.body ? f.contentDocument.body.innerText : "")).join("\n"));
  ok("E-8 irsaliye çıktısı: başlık, numara, alıcı, şube, plaka, satır var; fiyat yok", /SEVK İRSALİYESİ/.test(cikti) && cikti.includes(no1) && cikti.includes("Sınama Müşteri")
    && cikti.includes("Kadıköy şube") && cikti.includes("34 ABC 01") && cikti.includes("Sınama Ayakkabı") && !cikti.includes(FIYAT), kisa(cikti, 260));

  // Bilgi düzeltme: plaka değişir, satırlar değişmez.
  const satirOnce = await deger("select string_agg(id::text || ':' || trim_scale(miktar)::text, ',' order by id) from stk2_sevk_satir");
  await s.locator(`[data-stk2-irsaliye="${no1}"] [data-stk2="irsaliye-bilgi"]`).click(); await bekle(s, 500);
  await s.locator('[data-stk2="bilgi-plaka"]').fill("34 XYZ 99");
  await s.locator('[data-stk2="bilgi-kaydet"]').click(); await bekle(s, 2000);
  ok("E-9 irsaliye bilgisi düzeltildi (plaka), satırlar aynı", (await deger("select plaka from stk2_sevk_v where fis_no = $1", [no1])) === "34 XYZ 99"
    && (await deger("select string_agg(id::text || ':' || trim_scale(miktar)::text, ',' order by id) from stk2_sevk_satir")) === satirOnce, await ileti(s));

  // Geri alma: ikinci irsaliye → stok ve ayırma eski hâline.
  await s.locator(`[data-stk2-irsaliye="${no2}"] [data-stk2="irsaliye-geri"]`).click(); await bekle(s, 2500);
  k1 = await kv("sk-1");
  const gecerli2 = await s.locator(`[data-stk2-irsaliye="${no2}"]`).getAttribute("data-stk2-irsaliye-gecerli");
  ok("E-10 geri alma: irsaliye 'geri alındı'; sk-1 ayrılan 3 / sevk 5 / kalan 25; sk-3 sevk 0; B 45, A 10", gecerli2 === "0" && k1.ayr === "3" && k1.sevk === "5" && k1.kalan === "25"
    && (await kv("sk-3")).sevk === "0" && (await depoda(V40, D.B)) === "45" && (await depoda(V40, D.A)) === "10", `${await ileti(s)} · ${JSON.stringify(k1)}`);

  // Fiyat: sevk sekmesinin ekranı ve istekleri.
  const metin = await s.locator("[data-stk2-satis-sevk]").innerText();
  const sevkIstek = istekler.slice(ilkIstek).filter((u) => /siparis_kalemleri|siparisler|cariler|stk2_/.test(u));
  const fiyatli = sevkIstek.filter((u) => /select=[^&]*(fiyat|tutar|para_birimi|kur)/i.test(u) || (/(siparis_kalemleri|siparisler|cariler)\?/.test(u) && !/select=/.test(u)));
  ok("E-11 fiyat yok: sevk ekranında 987 geçmez; sevk sekmesinin sipariş / kalem / cari okumaları sütun seçer ve fiyat / tutar sütunu istemez",
    !metin.includes(FIYAT) && fiyatli.length === 0 && sevkIstek.length > 0, `${sevkIstek.length} istek${fiyatli.length ? " · fiyatlı: " + fiyatli.slice(0, 2).join(" | ") : ""}`);
  ok("E-12 sayfa hatası yok (Sevkci oturumu)", !e.hatalar.length, e.hatalar.slice(0, 3).join(" | "));
  await e.tarayici.close();

  // ── SİPARİŞ İPTALİ — gerçek kullanıcı yolu (Ali, sipariş kartı › İptal et / Sil) ──
  const kapat = async (sayfa) => {
    await O.modulAc(sayfa, "Sipariş"); await bekle(sayfa, 800);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await bekle(sayfa, 500);
    await sayfa.locator('[data-siparis-tam-ekran="SS-1"]').first().click(); await bekle(sayfa, 900);
    await sayfa.locator("[data-siparis-ust-serit]:visible").first().click({ button: "right", position: { x: 6, y: 6 } }); await bekle(sayfa, 300);
    await sayfa.locator('[data-siparis-islem="sil"]').first().click(); await bekle(sayfa, 400);
    const silD = sayfa.getByRole("button", { name: "Sil", exact: true }).filter({ visible: true });
    if (await silD.count()) { await silD.first().click(); await bekle(sayfa, 1500); }
    const kip = await sayfa.evaluate(() => { const k = [...document.querySelectorAll("[data-siparis-kapat-onayi]")].find((x) => x.getBoundingClientRect().width > 0); return k ? k.getAttribute("data-siparis-kapat-onayi") : null; });
    const evet = sayfa.getByRole("button", { name: /^Evet, (İptal Et|Sil)$/ }).filter({ visible: true });
    if (await evet.count()) await evet.first().click();
    await bekle(sayfa, 2500);
    return kip;
  };
  const spDurum = () => satir(`select (select durum from siparisler where id = 'ss-1') durum, (select count(*)::int from siparis_kalemleri where siparis_id = 'ss-1') kalem,
    (select count(*)::int from stk2_sevk_v where siparis_id = 'ss-1' and gecerli) irsaliye,
    (select count(*)::int from stk2_ihtiyac where sahip_tur = 'satis_kalem' and sahip_id in ('sk-1', 'sk-3') and not iptal) ihtiyac,
    (select coalesce(trim_scale(sum(b.miktar)), 0)::text from stk2_tahsis_bakiye b join stk2_ihtiyac i on i.id = b.ihtiyac_id where i.sahip_id in ('sk-1', 'sk-3')) ayrilan`);
  let e2 = await ekranAc(DB, { kullanici: "Ali", adres: O.TEST_KOK + "test.html" });
  e2.sayfa.on("dialog", (d) => d.accept());
  const kip1 = await kapat(e2.sayfa);
  const d1 = await spDurum();
  const tost1 = await e2.sayfa.evaluate(() => document.body.innerText).then((t) => (/(iptal edilemedi|silinemedi)[^\n]*/.exec(t) || [""])[0]);
  ok("E-13 ayrılmış malı olan sevkli sipariş: onay 'iptal' der (silme değil); sunucu M2528 ile durdurur; sipariş, kalemler, irsaliye, ayırma yerinde",
    kip1 === "iptal" && d1.durum === "Onaylandı" && d1.kalem === 2 && d1.irsaliye === 1 && d1.ayrilan === "3" && /M2528/.test(tost1), `onay ${kip1} · ${JSON.stringify(d1)} · ${kisa(tost1, 160)}`);
  await e2.tarayici.close();
  // Ayırma ÇÖZ ile bırakılır (kullanıcı işlemi; burada Sevkci oturumuyla sunucuya), sonra aynı yoldan iptal.
  const ih1 = await deger("select id from stk2_ihtiyac where sahip_tur = 'satis_kalem' and sahip_id = 'sk-1' and not iptal");
  const cz = await oturum(KUL.sevkci, "select stk2_tahsis_yaz($1::jsonb) r", [JSON.stringify({ istek: `a5e-coz-${process.pid}`, tur: "COZ", satirlar: [{ ihtiyac_id: ih1, depo_id: D.B, girilen_miktar: 3 }] })]);
  e2 = await ekranAc(DB, { kullanici: "Ali", adres: O.TEST_KOK + "test.html" });
  e2.sayfa.on("dialog", (d) => d.accept());
  const kip2 = await kapat(e2.sayfa);
  const d2 = await spDurum();
  ok("E-14 ÇÖZ sonrası aynı yoldan iptal: sipariş İptal (silinmedi), kalemler ve geçerli irsaliye duruyor, satış ihtiyaçları kapandı, ayrılan 0",
    cz.ok && kip2 === "iptal" && d2.durum === "İptal" && d2.kalem === 2 && d2.irsaliye === 1 && d2.ihtiyac === 0 && d2.ayrilan === "0",
    `${cz.ok ? "ÇÖZ ok" : `ÇÖZ ${cz.kod}`} · onay ${kip2} · ${JSON.stringify(d2)}`);
  ok("E-15 sayfa hatası yok (Ali oturumu)", !e2.hatalar.length, e2.hatalar.slice(0, 3).join(" | "));
  await e2.tarayici.close();
  const den = (await c.query("select kod, sayi from stk2_a5_denetim_v where sayi <> 0")).rows.map((r) => `${r.kod}:${r.sayi}`);
  ok("E-16 A5 denetim görünümü temiz", !den.length, den.join(" "));

  yaz(`# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  await c.end();
  const maske = process.env.TK_MASKE;
  fs.writeFileSync(CIKTI, satirlar.map((x) => (maske ? x.split(maske).join("<calisma>") : x)).join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
