#!/usr/bin/env node
// K21 — B-1b EKRAN ÖLÇÜMÜ (1.744.950; YALNIZ YEREL — canlıya bağlanmaz). Kullanıcı (17 Aralık):
//   "Yeni alış kaleminde kaynak alış fiyatı yoksa NULL/eksik kalsın, açıkça kayıtlı 0 ise 0 korunsun. Fiziksel planlama eksik fiyat yüzünden
//    durmasın … Ardından mevcut ekranın desteklediği çok kalemli planlamayı doğrula. Bir çağrı başarısız olduğunda kullanıcıya hangi kalemlerin
//    planlandığı açık olsun; yeniden denemede başarılı kalemler ikinci kez oluşmasın. Yeni toplu planlama özelliği ekleme.
//    Paket yokluğu, ağ/yanıt kaybı ve liste–yazdırmada 'fiyat eksik' durumlarının kalan ekran ölçümlerini tamamla."
// TABAN: taze kur.sh + gerçek PG köprüsü (K20 düzeneği). Kullanıcı: Yönetici (alış fiyatını görür — fiyat görmeyen kullanıcı K20'de).
// ADIMLAR
//   A  SS-A toplu planlama (mevcut "Tümünü seç" + "Alış siparişine gönder", ayrı ayrı): ürün alış fiyatı YOK / 0 / 25,5 olan üç ürün, 4 kalem →
//      3 alış. Sunucu: alış kalemi fiyatı NULL / 0 / 25,5 (sıfıra dönen yok); satış kalemlerinin hepsi bağlı.
//   L  Sipariş listesi (330): fiyatı eksik alışın satırında "fiyat eksik" (rakam değil); 0 ve 25,5'lik alışlarda rakam.
//   Y  Yazdırma (075, sağ tık menüsü → Yazdır; iframe print izlenir): fiyatı eksik alışın çıktısında "fiyat eksik", NaN yok, 0,00 yok.
//   B1 SS-B paket yok (işlev adı geçici değiştirilir — yalnız bu sınamanın tabanı): ileti "kurulu değil" + "hiçbiri planlanmadı"; hiçbir şey
//      yazılmaz; seçim korunur.
//   B2 SS-B istek kaybı (bütün denemeler sunucuya ulaşmadan düşer): ileti "BİLİNMİYOR" + yeniden deneme yolu; sunucuda alış yok.
//      Aynı seçimle yeniden → yazılır, TEK takım alış.
//   C1 SS-C tek yanıt kaybı (ilk deneme sunucuda yazılır, yanıt düşer; yazma katmanının kendi yeniden denemesi aynı gövdeyle) → sunucu ilk
//      sonucu döndürür; ileti "önceki gönderim sunucuda yazılmıştı"; çift alış yok.
//   C2 SS-E bütün denemelerde yanıt kaybı (ilk deneme yazılır, sonrakiler düşer) → "BİLİNMİYOR"; sunucuda alış VAR ama ekranda bekliyor.
//      Aynı seçimle yeniden Onayla → aynı istek → zatenVar → ekran güncellenir; çift alış yok.
//   D-a SS-D karışık satır (Siyah → Üretim, Kırmızı → Alış Siparişi, tek Onayla) GERÇEK sunucu: D1 tabanında siparişe bağlı üretim M2130 ile
//      reddedilir (mevcut durum) → satın alma hiç gönderilmez, hiçbir şey yazılmaz, form korunur.
//   D-b Aynı form, uretim_planla yanıtı TAKLİT (sunucuda üretim yok) + satın alma paketi yok: ileti üretimin KAYDEDİLDİĞİNİ ve hangi
//      kalemin planlanmadığını söyler; formda yalnız satın alma kalır; paket geri → yeniden Onayla yalnız satın almayı gönderir.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k21-satinalma-coklu-ekran.js   (PGHOST/PGUSER; K21_TUT=1 tabanı bırakır)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execSync, execFileSync } = require("child_process");
const { Client } = require("pg");
const O = require("../ortak.js");
const { kopruKur } = require("../gercek-pg-kopru.js");

const KOK = path.resolve(__dirname, "..", "..");
const KUR = path.join(KOK, "stok-v2", "temiz-kurulum", "kur.sh");
const DB = `k21_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const tam = Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }]));
const K = { yon: { id: "k21-y", ad: "K21 Yönetici", kullaniciAdi: "k21yon", eposta: "k21yon@atolye.local", rol: "Yönetici", yetkiler: tam, bulutHesabi: true } };

let gecen = 0, kalan = 0;
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  yaz(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gozlem = (ad, g) => yaz(`  · [${ad}] ${JSON.stringify(g)}`);

const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
let c;
async function oturum(eposta, q, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(q, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const URUNLER = [
  { id: "u-yok", ad: "K21 Fiyatsız", alis: null, renkler: ["Siyah"] },
  { id: "u-sif", ad: "K21 Sıfır", alis: 0, renkler: ["Siyah"] },
  { id: "u-poz", ad: "K21 Fiyatlı", alis: 25.5, renkler: ["Siyah"] },
  { id: "u-mix", ad: "K21 Karışık", alis: 12, renkler: ["Siyah", "Kırmızı"] },
];
const RENK_ID = { Siyah: "r-siyah", "Kırmızı": "r-kirmizi" };
async function hazirla() {
  execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: K.yon.eposta }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${tirnak(JSON.stringify(Object.values(K)))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const hz = [];
  const adim = async (ad, q, p) => { const y = await oturum(K.yon.eposta, q, p); hz.push(`${ad}:${y.ok ? "ok" : `ret ${y.kod} ${String(y.ileti).slice(0, 140)}`}`); return y; };
  await adim("renk/beden", "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({
    renkler: [{ id: "r-siyah", ad: "Siyah" }, { id: "r-kirmizi", ad: "Kırmızı" }], bedenler: ["40", "41"].map((b) => ({ id: `b-${b}`, ad: b, tip: "Beden" })) })]);
  const DM = (await adim("depo", "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim", "select stk2_birim_ekle('Çift', 'çf') id")).d;
  const V = {};
  for (const u of URUNLER) {
    await adim(`ürün ${u.id}`, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
      values ($1, $2, 'Mamul', 'Çift', 'Beden', $3, 'TRY', 100, 'TRY', 20)`, [u.id, u.ad, u.alis]);
    await adim(`varyant ${u.id}`, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: u.renkler.flatMap((r) => ["40", "41"].map((b) =>
      ({ urunId: u.id, renkId: RENK_ID[r], renk: r, olcuId: `b-${b}`, olcu: b }))) })]);
    for (const r of (await c.query("select v.id, o.ad o, r.ad r from stk_varyant v join stk_olcu o on o.id = v.olcu_id join stk_renk r on r.id = v.renk_id where v.urun_id = $1 and v.aktif", [u.id])).rows)
      V[`${u.id}|${r.r}|${r.o}`] = r.id;
    await adim(`stok ayarı ${u.id}`, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [u.id, BCF, DM]);
  }
  // D adımı için ÜRETİM yolu: u-mix'e tek satırlı, onaylı reçete (Siyah mamul → 1 m hammadde). Sınama tohumu — sunucu sahibi bağlantısıyla
  // (e8-birlesik / recete-yardim ile aynı gerekçe: reçete yazma ve onay bu ölçümün konusu değil). İlk koşu: reçetesiz ürün KR142 ile reddedildi.
  await adim("hammadde", `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, kdv_orani) values ('u-ham', 'K21 Ham', 'Hammadde', 'Metre', 'Beden', 5, 'TRY', 20)`);
  sql(`update urunler set recete = ${tirnak(JSON.stringify([{ id: "rs-1", proses: "Kesim", hammaddeUrunId: "u-ham", hammaddeAd: "K21 Ham", renk: "", beden: "", birim: "Metre", miktar: 1,
    mamulRenk: "Siyah", mamulRenkId: "r-siyah", mamulBeden: "Tüm Bedenler" }]))}::jsonb,
    ek = coalesce(ek, '{}'::jsonb) || ${tirnak(JSON.stringify({ receteOnay: { imza: "k21-sinama", tarih: "2026-12-17T10:00:00.000Z" } }))}::jsonb where id = 'u-mix'`);
  await adim("cariler", `insert into cariler (id, unvan, tip, ek) values ('c-ted', 'K21 Tedarikçi', 'Tedarikçi', '{}'::jsonb), ('c-mus', 'K21 Müşteri', 'Müşteri', '{}'::jsonb)`);
  const SIP = { "ss-a": "SS-A", "ss-b": "SS-B", "ss-c": "SS-C", "ss-d": "SS-D", "ss-e": "SS-E" };
  await adim("siparişler", `insert into siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ${Object.entries(SIP).map(([id, no]) => `('${id}', '${no}', 'Satış', 'c-mus', 'Bekliyor', '2026-12-17')`).join(", ")}`);
  const kal = (id, sid, u, renk, beden, miktar, sira) => ({ id, siparis_id: sid, urun_id: u, urun_ad: URUNLER.find((x) => x.id === u).ad, renk, beden, miktar, birim: "Çift",
    fiyat: 100, para_birimi: "TRY", sira, ek: { stk2: { varyant_id: V[`${u}|${renk}|${beden}`], birim_id: BCF } } });
  await adim("kalemler", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("a-yok", "ss-a", "u-yok", "Siyah", "40", 10, 0), kal("a-sif", "ss-a", "u-sif", "Siyah", "40", 5, 1),
    kal("a-poz40", "ss-a", "u-poz", "Siyah", "40", 8, 2), kal("a-poz41", "ss-a", "u-poz", "Siyah", "41", 4, 3),
    kal("b-poz", "ss-b", "u-poz", "Siyah", "40", 6, 0), kal("b-yok", "ss-b", "u-yok", "Siyah", "41", 3, 1),
    kal("c-poz", "ss-c", "u-poz", "Siyah", "40", 7, 0), kal("c-sif", "ss-c", "u-sif", "Siyah", "41", 2, 1),
    kal("e-poz", "ss-e", "u-poz", "Siyah", "41", 9, 0), kal("e-yok", "ss-e", "u-yok", "Siyah", "40", 1, 1),
    kal("d-siyah", "ss-d", "u-mix", "Siyah", "40", 4, 0), kal("d-kirmizi", "ss-d", "u-mix", "Kırmızı", "40", 5, 1)] } })]);
  return { hz, V };
}
// Bir satış siparişinden açılan alışlar: no | ürün:beden × miktar @ fiyat (alış kalemi alış siparişine bağlı; ürün adına göre sıralı)
const alislari = (sid) => alislariHam(sid).split(" ; ").map((x) => x.replace(/^ALS-\d+/, "ALS-n")).sort().join(" ; ");
const alislariHam = (sid) => sql(`select coalesce(string_agg(x, ' ; ' order by x), '') from (select s.siparis_no || '|' || string_agg(k.urun_id || ':' || k.beden || '×' || (k.miktar::float8)::text
  || '@' || coalesce(k.fiyat::text, 'null'), ',' order by k.urun_id, k.beden) x from siparisler s join siparis_kalemleri k on k.siparis_id = s.id
  where s.tip = 'Alış' and s.ek ->> 'rezervasyonSiparisId' = ${tirnak(sid)} group by s.id) q`);
const alisSayisi = (sid) => sql(`select count(*) from siparisler where tip = 'Alış' and ek ->> 'rezervasyonSiparisId' = ${tirnak(sid)}`);
const baglar = (sid) => sql(`select string_agg(id || ':' || (miktar::float8)::text || '|' || coalesce(planlama->>'tip', '-'), ',' order by sira, id) from siparis_kalemleri where siparis_id = ${tirnak(sid)}`);
const uretimSayisi = () => sql("select count(*) from public.uretim");
const paketKaldir = () => sql("alter function public.satinalma_planla(jsonb) rename to satinalma_planla_k21_yok");
const paketGeri = () => sql("alter function public.satinalma_planla_k21_yok(jsonb) rename to satinalma_planla");
const fiyatsizNo = () => sql("select s.siparis_no from siparisler s join siparis_kalemleri k on k.siparis_id = s.id where s.tip = 'Alış' and k.urun_id = 'u-yok' and s.ek ->> 'rezervasyonSiparisId' = 'ss-a' limit 1");
const noUrunle = (u) => sql(`select s.siparis_no from siparisler s join siparis_kalemleri k on k.siparis_id = s.id where s.tip = 'Alış' and k.urun_id = ${tirnak(u)} and s.ek ->> 'rezervasyonSiparisId' = 'ss-a' limit 1`);

(async () => {
  yaz(`# K21 — B-1b ekran ölçümü (alış fiyatı yok/0/pozitif, çok kalemli planlama, paket yok, ağ / yanıt kaybı, liste ve yazdırma); uygulama ${SURUM}; taban taze kur.sh`);
  const { hz, V } = await hazirla();
  k_("H hazırlık (uygulama yolları, Yönetici oturumu)", hz.filter((x) => !x.endsWith(":ok")), []);
  k_("H ürün alış fiyatları sunucuda: yok=NULL, sif=0, poz=25.5", sql("select string_agg(id || '=' || coalesce(alis_fiyati::text, 'null'), ',' order by id) from urunler where id like 'u-%'"),
    "u-ham=5,u-mix=12,u-poz=25.5,u-sif=0,u-yok=null");
  gozlem("H varyant sayısı", Object.keys(V).length);

  const k = kopruKur({ veritabani: DB });
  const ag = { hata: [], olay: [] };
  // KAYIP DÜZENEĞİ (yalnız rpc/satinalma_planla): { tur: "istek" | "yanit", sayi } — "istek": istek sunucuya hiç ulaşmaz; "yanit": İLK istek sunucuda
  // yürütülür (köprünün kendi yanıtlayıcısı), yanıt tarayıcıya ulaşmaz; sonraki denemeler (sayi bitene dek) sunucuya ulaşmadan düşer.
  let kayip = null;
  // ÜRETİM YANITI TAKLİDİ (yalnız D-b): D1 taze kurulumda siparişe bağlı uretim_planla sunucuda M2130 ile reddedilir (DEVAM-NOTU 948 A10;
  // bu iş kapsamında değil). "Üretim yazıldı + satın alma reddedildi" istemci dalı bu tabanda gerçek sunucuyla OLUŞAMAZ; dalın İLETİ ve FORM
  // davranışı, uretim_planla'ya başarılı yanıt taklit edilerek ölçülür — sunucuda üretim YOKTUR (sonuçta açıkça yazılır).
  let uretimTaklit = false; const uretimCagri = { gercek: 0, taklit: 0 };
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false,
    adres: O.TEST_KOK ? O.TEST_KOK + "test.html" : "https://atolye-test.invalid/test.html",
    stkAyar: async () => (await k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r,
    onceRota: async (s) => {
      await k.bagla(s);
      await s.route(/\/rest\/v1\/rpc\/uretim_planla/, async (r) => {
        if (!uretimTaklit) { uretimCagri.gercek += 1; return r.fallback(); }
        uretimCagri.taklit += 1;
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ zatenVar: false, numaralar: { "«URT1»": "URT-TAKLIT-1" }, uretimIdler: [], kalemler: [] }) });
      });
      await s.route(/\/rest\/v1\/rpc\/satinalma_planla/, async (r) => {
        if (!kayip || kayip.sayi <= 0) return r.fallback();
        kayip.sayi -= 1;
        if (kayip.tur === "yanit" && !kayip.yurutuldu) {
          kayip.yurutuldu = true;
          const y = await k.__yanitla(r.request());
          ag.olay.push(`yanıt kaybı: sunucu ${y && y.status} döndü, tarayıcıya ulaşmadı`);
        } else ag.olay.push("istek sunucuya ulaşmadan düştü");
        return r.abort("failed");
      });
      s.on("response", (y) => { if (y.status() >= 400 && /\/rest\/v1\//.test(y.url()) && y.request().method() !== "GET") y.text().then((t) => {
        ag.hata.push(`${y.status()} ${y.request().method()} ${y.request().url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "")} ${t.slice(0, 120)}`); }).catch(() => {}); });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return true; await sayfa.waitForTimeout(150); } return false; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const gir = async (kim) => {
    await basla();
    for (let i = 0; i < 4 && !(await menuVar()); i++) {
      if (await bekle(async () => (await sifreGorunur()) || (await menuVar()), 15000) && await sifreGorunur()) {
        await sayfa.locator('input:not([type="password"]):visible').first().fill(K[kim].kullaniciAdi);
        await sayfa.locator('input[type="password"]:visible').first().fill("yerel-sinama");
        await sayfa.locator("button", { hasText: "Giriş Yap" }).first().click();
      }
      if (!(await bekle(menuVar, 15000))) await basla();
    }
    await sayfa.waitForTimeout(3000);
    return menuVar();
  };
  // Açık tam ekran sipariş pencerelerini kapatır (üstte kalıp sonraki tıklamaları yutuyordu — ilk koşu).
  const pencereleriKapat = async () => {
    for (let i = 0; i < 6; i++) {
      const v = await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-siparis-karti] button")].find((x) => x.textContent.trim() === "Kapat" && x.getBoundingClientRect().width > 0);
        if (b) b.click(); return !!b; });
      if (!v) break; await sayfa.waitForTimeout(400);
    }
  };
  const listeAc = async (modul = "Sipariş") => {
    await sayfa.keyboard.press("Escape").catch(() => {}); await sayfa.waitForTimeout(300);
    await pencereleriKapat();
    await O.modulAc(sayfa, modul); await sayfa.waitForTimeout(900);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
  };
  const kartAc = async (no) => {
    await listeAc();
    // Satırın KENDİ tam ekran düğmesi (ilk koşuda "ilk görünür tam ekran düğmesi" önceki açık siparişin kartını açıyordu).
    await sayfa.locator(`[data-siparis-satir="${no}"] button[title^="Tam ekran aç"]`).first().click({ timeout: 5000 }).catch(() => {});
    await sayfa.waitForTimeout(900);
  };
  const planlamaAc = async (sid) => { await sayfa.locator(`[data-siparis-karti="${sid}"] [data-kart-bolum="planlama"]`).first().click({ timeout: 5000 }); await sayfa.waitForTimeout(700); };
  // İletiler: data-toast (en yenisi sonda). Her adımdan önce sayılır, yalnız yeni gelenler alınır.
  const toastlar = () => sayfa.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  const toastIz = { once: [] };
  const toastBasla = async () => { toastIz.once = await toastlar(); };
  const yeniToast = async (bekleMs = 6000) => { const t0 = Date.now(); let y = [];
    while (Date.now() - t0 < bekleMs) { const s = await toastlar(); y = s.filter((x) => !toastIz.once.includes(x)); if (y.length) break; await sayfa.waitForTimeout(150); }
    return y.join(" ‖ "); };
  const bekleSql = async (f, kosul, n = 24) => { let v = f(); for (let i = 0; i < n && !kosul(v); i++) { await sayfa.waitForTimeout(500); v = f(); } return v; };
  // Toplu: kartın planlama bölümünde "Tümünü seç" (yoksa satır kutuları) + tedarikçi + ayrı ayrı + "Alış siparişine gönder".
  const topluSec = async (sid) => sayfa.evaluate((sid) => {
    const kart = document.querySelector(`[data-siparis-karti="${sid}"]`);
    const t = kart.querySelector("[data-planlama-tumunu-sec] input[type=checkbox]");
    if (t) { if (!t.checked) t.click(); } else kart.querySelectorAll("[data-planlama-satir-sec]").forEach((x) => { if (!x.checked) x.click(); });
    return kart.querySelectorAll("[data-planlama-satir-sec]").length;
  }, sid);
  const topluCubuk = (sid) => sayfa.evaluate((sid) => { const x = document.querySelector(`[data-siparis-karti="${sid}"] [data-planlama-toplu-cubuk]`); return x ? Number(x.getAttribute("data-planlama-toplu-cubuk")) : 0; }, sid);
  const topluHazir = async (sid) => {
    await sayfa.locator(`[data-siparis-karti="${sid}"] [data-planlama-toplu-tedarikci]`).first().selectOption("c-ted");
    const tek = sayfa.locator(`[data-siparis-karti="${sid}"] [data-planlama-tek-alis]`).first();
    if (await tek.isChecked()) await tek.uncheck();
    await sayfa.waitForTimeout(200);
  };
  const topluGonder = async (sid) => { await toastBasla(); await sayfa.locator(`[data-siparis-karti="${sid}"] [data-planlama-toplu-alis]`).first().click(); return yeniToast(); };

  try {
    k_("yon açıldı", await gir("yon"), true);
    // Yazdırma izi (senaryo-siparis-yazdir deseni): eklenen iframe'in print'i kayda çevrilir.
    await sayfa.evaluate(() => {
      window.__yazdir = { cerceve: [], anaPencere: 0 };
      window.print = () => { window.__yazdir.anaPencere++; };
      new MutationObserver((kayitlar) => kayitlar.forEach((kk) => kk.addedNodes.forEach((n) => {
        if (n.tagName !== "IFRAME" || !n.contentWindow) return;
        const w = n.contentWindow;
        w.print = () => { const b = w.document.body; window.__yazdir.cerceve.push({ baslik: w.document.title, metin: b ? b.innerText : "" }); };
      }))).observe(document.body, { childList: true });
    });

    // ── A toplu ──
    yaz("\n■ A · SS-A toplu planlama: 3 ürün (alış fiyatı yok / 0 / 25,5), 4 kalem, ayrı ayrı → 3 alış");
    await kartAc("SS-A"); await planlamaAc("ss-a");
    gozlem("A seçilebilir satır sayısı", await topluSec("ss-a"));
    await topluHazir("ss-a");
    const tA = await topluGonder("ss-a");
    gozlem("A ileti", tA);
    const aA = await bekleSql(() => alisSayisi("ss-a"), (v) => v === "3");
    k_("A sunucuda 3 alış", aA, "3");
    k_("A alış kalemi fiyatları: u-yok NULL (0 DEĞİL), u-sif 0, u-poz 25.5 (iki kalem)", alislari("ss-a").replace(/ALS-\d+/g, "ALS-n"),
      "ALS-n|u-poz:40×8@25.5,u-poz:41×4@25.5 ; ALS-n|u-sif:40×5@0 ; ALS-n|u-yok:40×10@null");
    k_("A satış kalemlerinin hepsi Satınalma bağlı (tam miktar, bölme yok)", baglar("ss-a"), "a-yok:10|Satınalma,a-sif:5|Satınalma,a-poz40:8|Satınalma,a-poz41:4|Satınalma");
    k_("A ileti: 3 alış oluşturuldu", /3 alış siparişi oluşturuldu/.test(tA), true);

    // ── L liste ──
    yaz("\n■ L · Alış Siparişi listesi (330): fiyatı eksik alış 'fiyat eksik', 0 ve 25,5 rakam");
    await listeAc("Alış Siparişi");
    gozlem("L listedeki satırlar / sekmeler", await sayfa.evaluate(() => ({ satir: [...document.querySelectorAll("[data-siparis-satir]")].map((x) => x.getAttribute("data-siparis-satir") + (x.getBoundingClientRect().width > 0 ? "" : "(gizli)")),
      dugme: [...document.querySelectorAll("button")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.textContent.trim()).filter((t) => /^(Tümü|Satış|Alış|Açık|Kapalı)/.test(t)).slice(0, 12),
      pencere: [...document.querySelectorAll("[data-siparis-karti]")].length })));
    const satir = (no) => sayfa.evaluate((no) => ((document.querySelector(`[data-siparis-satir="${no}"]`) || {}).innerText || "YOK").replace(/\s+/g, " "), no);
    const nY = fiyatsizNo(), nS = noUrunle("u-sif"), nP = noUrunle("u-poz");
    const lY = await satir(nY), lS = await satir(nS), lP = await satir(nP);
    gozlem("L satırlar (eksik / 0 / 25,5)", [lY, lS, lP]);
    k_("L fiyatı eksik alış satırı: 'fiyat eksik', 0,00 yok, NaN yok", [lY.includes("fiyat eksik"), /(^|\s)0,00\b/.test(lY), /NaN|undefined/.test(lY)], [true, false, false]);
    // Liste satırı tutarı tam sayıda kuruşsuz yazar ("306 ₺", "0 ₺") — ilk koşuda "306,00" beklendi, biçim ekrandan okundu.
    k_("L açık 0 alış satırı: 'fiyat eksik' YOK, '0 ₺' (gerçek sıfır)", [lS.includes("fiyat eksik"), /Bekliyor 0 ₺$/.test(lS)], [false, true]);
    k_("L 25,5 alış satırı: 12 × 25,5 = '306 ₺', 'fiyat eksik' yok", [/Bekliyor 306 ₺$/.test(lP), lP.includes("fiyat eksik")], [true, false]);

    // ── Y yazdırma ──
    yaz("\n■ Y · Yazdırma (075): fiyatı eksik alışın çıktısı");
    const yazdir = async (no) => {
      await sayfa.evaluate(() => { window.__yazdir.cerceve = []; });
      await O.sagTikAc(sayfa, `[data-siparis-satir="${no}"]`); await sayfa.waitForTimeout(300);
      const m = await sayfa.locator("[data-siparis-islem-menusu] [data-paylas-yazdir]").count();
      if (!m) return null;
      await sayfa.locator("[data-siparis-islem-menusu] [data-paylas-yazdir]").first().click(); await sayfa.waitForTimeout(1500);
      await sayfa.keyboard.press("Escape").catch(() => {});
      const iz = await sayfa.evaluate(() => window.__yazdir.cerceve);
      return iz.length ? iz[0].metin.replace(/\s+/g, " ") : "";
    };
    const pY = await yazdir(nY);
    gozlem("Y eksik fiyatlı çıktı (ilk 400)", pY && pY.slice(0, 400));
    k_("Y eksik fiyatlı alış çıktısı: 'fiyat eksik' var, NaN / undefined yok, 0,00 yok",
      pY == null ? "menü yok" : [pY.includes("fiyat eksik"), /NaN|undefined/.test(pY), /(^|\s)0,00\b/.test(pY)], [true, false, false]);
    const pP = await yazdir(nP);
    gozlem("Y 25,5'lik çıktı (ilk 400)", pP && pP.slice(0, 400));
    // Çıktı biçimi ekrandan okundu: "25,5 ₺", "306 ₺" (ilk koşuda "25,50 / 306,00" beklendi).
    k_("Y 25,5'lik alış çıktısı: '25,5 ₺' ve '306 ₺' var, 'fiyat eksik' yok", pP == null ? "menü yok" : [pP.includes("25,5 ₺"), pP.includes("306 ₺"), pP.includes("fiyat eksik")], [true, true, false]);

    // ── B1 paket yok ──
    yaz("\n■ B1 · SS-B (2 kalem, 2 ürün) toplu planlama — sunucuda satın alma paketi YOK");
    paketKaldir();
    await kartAc("SS-B");
    gozlem("B1 açık kartlar / planlama düğmeleri", await sayfa.evaluate(() => ({ kart: [...document.querySelectorAll("[data-siparis-karti]")].map((x) => x.getAttribute("data-siparis-karti") + (x.getBoundingClientRect().width > 0 ? "" : "(gizli)")),
      bolum: [...document.querySelectorAll("[data-kart-bolum]")].map((x) => x.getAttribute("data-kart-bolum") + (x.getBoundingClientRect().width > 0 ? "" : "(gizli)")).slice(0, 12) })));
    await planlamaAc("ss-b");
    await topluSec("ss-b"); await topluHazir("ss-b");
    const tB1 = await topluGonder("ss-b");
    gozlem("B1 ileti", tB1);
    k_("B1 ileti: paket kurulu değil + bu onaydaki 2 kalemin hiçbiri planlanmadı", [/kurulu değil/.test(tB1), /2 kalemin .*hiçbiri planlanmadı/.test(tB1)], [true, true]);
    k_("B1 sunucu: alış yok, satış kalemleri bağsız", [alisSayisi("ss-b"), baglar("ss-b")], ["0", "b-poz:6|-,b-yok:3|-"]);
    k_("B1 seçim korundu (toplu çubuğunda 2 satır)", await topluCubuk("ss-b"), 2);
    paketGeri();

    // ── B2 istek kaybı ──
    yaz("\n■ B2 · SS-B istek kaybı: bütün denemeler sunucuya ulaşmadan düşer, sonra aynı seçimle yeniden");
    kayip = { tur: "istek", sayi: 4 }; ag.olay.length = 0;
    const tB2 = await topluGonder("ss-b");
    gozlem("B2 ileti", tB2); gozlem("B2 ağ olayları", ag.olay);
    // 1.744.951 (B-1c): yeniden deneme yolu iletide "Aynı isteği gönder" düğmesi (kayıt kalıcı; aynı seçimle Onayla da aynı isteği gönderir).
    k_("B2 ileti: sonuç BİLİNMİYOR + 2 kalem birlikte + 'Aynı isteği gönder'", [/BİLİNMİYOR/.test(tB2), /2 kalem .*birlikte yazıldı ya da hiçbiri/.test(tB2), /Aynı isteği gönder/.test(tB2)], [true, true, true]);
    k_("B2 sunucu: alış yok", alisSayisi("ss-b"), "0");
    k_("B2 seçim korundu", await topluCubuk("ss-b"), 2);
    kayip = null;
    const tB2b = await topluGonder("ss-b");
    gozlem("B2 yeniden deneme iletisi", tB2b);
    const aB2 = await bekleSql(() => alisSayisi("ss-b"), (v) => v === "2");
    k_("B2 yeniden deneme: 2 alış (TEK takım), fiyatlar 25.5 / NULL", [aB2, alislari("ss-b").replace(/ALS-\d+/g, "ALS-n")], ["2", "ALS-n|u-poz:40×6@25.5 ; ALS-n|u-yok:41×3@null"]);
    k_("B2 satış kalemleri bağlı", baglar("ss-b"), "b-poz:6|Satınalma,b-yok:3|Satınalma");
    k_("B2 pln_istek: SS-B için tek istek", sql("select count(*) from pln_istek where islem = 'satinalma_planla' and sonuc::text like '%' || (select siparis_no from siparisler where tip = 'Alış' and ek->>'rezervasyonSiparisId' = 'ss-b' order by siparis_no limit 1) || '%'"), "1");

    // ── C1 tek yanıt kaybı ──
    yaz("\n■ C1 · SS-C tek yanıt kaybı: ilk deneme sunucuda yazılır, yanıt düşer; yazma katmanı aynı gövdeyle yeniden dener");
    await kartAc("SS-C"); await planlamaAc("ss-c");
    await topluSec("ss-c"); await topluHazir("ss-c");
    kayip = { tur: "yanit", sayi: 1 }; ag.olay.length = 0;
    const tC1 = await topluGonder("ss-c");
    gozlem("C1 ileti", tC1); gozlem("C1 ağ olayları", ag.olay);
    const aC1 = await bekleSql(() => alisSayisi("ss-c"), (v) => v === "2");
    k_("C1 sunucu: 2 alış (çift yok), satış bağlı", [aC1, baglar("ss-c")], ["2", "c-poz:7|Satınalma,c-sif:2|Satınalma"]);
    k_("C1 ileti: başarı + 'önceki gönderim sunucuda yazılmıştı'", [/alış siparişi oluşturuldu/.test(tC1), /önceki gönderim sunucuda yazılmıştı/.test(tC1)], [true, true]);
    kayip = null;

    // ── C2 bütün denemelerde yanıt kaybı ──
    yaz("\n■ C2 · SS-E bütün denemelerde yanıt kaybı (ilk deneme yazılır), sonra aynı seçimle yeniden");
    await kartAc("SS-E"); await planlamaAc("ss-e");
    await topluSec("ss-e"); await topluHazir("ss-e");
    kayip = { tur: "yanit", sayi: 4 }; ag.olay.length = 0;
    const tC2 = await topluGonder("ss-e");
    gozlem("C2 ileti", tC2); gozlem("C2 ağ olayları", ag.olay);
    k_("C2 ileti: sonuç BİLİNMİYOR + yeniden deneme yolu", [/BİLİNMİYOR/.test(tC2), /aynı istek gönderilir/.test(tC2)], [true, true]);
    k_("C2 sunucu: alışlar YAZILMIŞ (2), satış bağlı — ekran bilmiyor", [alisSayisi("ss-e"), baglar("ss-e")], ["2", "e-poz:9|Satınalma,e-yok:1|Satınalma"]);
    k_("C2 ekran: seçim duruyor (kalemler hâlâ bekliyor görünür)", await topluCubuk("ss-e"), 2);
    kayip = null;
    const alisOnce = sql("select count(*) from siparisler where tip = 'Alış'");
    const tC2b = await topluGonder("ss-e");
    gozlem("C2 yeniden deneme iletisi", tC2b);
    await sayfa.waitForTimeout(1500);
    k_("C2 yeniden deneme: 'önceki gönderim sunucuda yazılmıştı', çift alış YOK", [/önceki gönderim sunucuda yazılmıştı/.test(tC2b), sql("select count(*) from siparisler where tip = 'Alış'"), alisSayisi("ss-e")],
      [true, alisOnce, "2"]);
    k_("C2 fiyatlar: 25.5 / NULL", alislari("ss-e").replace(/ALS-\d+/g, "ALS-n"), "ALS-n|u-poz:41×9@25.5 ; ALS-n|u-yok:40×1@null");
    k_("C2 ekran güncellendi: bekleyen satır kalmadı (toplu çubuk yok)", await topluCubuk("ss-e"), 0);

    // ── D karışık satır ──
    yaz("\n■ D-a · SS-D tek Onayla: Siyah → Üretim, Kırmızı → Alış Siparişi (GERÇEK sunucu: D1'de siparişe bağlı üretim M2130 ile reddedilir)");
    await kartAc("SS-D"); await planlamaAc("ss-d");
    const tipSec = async (renk) => sayfa.evaluate((renk) => {
      const kart = document.querySelector('[data-siparis-karti="ss-d"]');
      const s = [...kart.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.value === "Satınalma") && (x.closest("tr") || {}).innerText && x.closest("tr").innerText.includes(renk));
      if (!s) return false;
      s.setAttribute("data-k21-tip", renk); return true; }, renk);
    k_("D iki renk satırı seçicisi var", [await tipSec("Siyah"), await tipSec("Kırmızı")], [true, true]);
    await sayfa.locator('[data-k21-tip="Siyah"]').selectOption("Uretim"); await sayfa.waitForTimeout(300);
    await sayfa.locator('[data-k21-tip="Kırmızı"]').selectOption("Satınalma"); await sayfa.waitForTimeout(300);
    const tedSec = await sayfa.evaluate(() => { const kart = document.querySelector('[data-siparis-karti="ss-d"]');
      const s = [...kart.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.value === "c-ted") && !x.hasAttribute("data-planlama-toplu-tedarikci") && x.getBoundingClientRect().width > 0);
      if (!s) return false; s.setAttribute("data-k21-ted", "1"); return true; });
    k_("D satır tedarikçi seçicisi var", tedSec, true);
    await sayfa.locator('[data-k21-ted="1"]').selectOption("c-ted"); await sayfa.waitForTimeout(300);
    const formTipleri = () => sayfa.evaluate(() => { const kart = document.querySelector('[data-siparis-karti="ss-d"]');
      return [...kart.querySelectorAll("select")].filter((x) => [...x.options].some((o) => o.value === "Satınalma")).map((x) => `${(x.closest("tr") || {}).innerText ? x.closest("tr").innerText.split("\n")[0].trim() : "?"}=${x.value}`); });
    const onay = sayfa.locator('[data-siparis-karti="ss-d"] button.btn-primary', { hasText: "Onayla" }).first();
    const uOnce = uretimSayisi();
    const saCagriOnce = (await k.sorgu("select count(*)::int n from pln_istek where islem = 'satinalma_planla'"))[0].n;
    await toastBasla(); await onay.click();
    const tDa = await yeniToast(9000);
    gozlem("D-a ileti", tDa);
    await sayfa.waitForTimeout(1000);
    k_("D-a ileti: üretim yapılmadı (M2130), 'KAYDEDİLDİ' YOK", [/Üretim açma yapılmadı/.test(tDa), /M2130/.test(tDa), /KAYDEDİLDİ/.test(tDa)], [true, true, false]);
    k_("D-a satın alma HİÇ gönderilmedi; sunucuda hiçbir şey yazılmadı", [(await k.sorgu("select count(*)::int n from pln_istek where islem = 'satinalma_planla'"))[0].n - saCagriOnce,
      Number(uretimSayisi()) - Number(uOnce), baglar("ss-d"), alisSayisi("ss-d")], [0, 0, "d-siyah:4|-,d-kirmizi:5|-", "0"]);
    k_("D-a form korundu (iki seçim de duruyor)", await formTipleri(), ["Siyah=Uretim", "Kırmızı=Satınalma"]);

    yaz("\n■ D-b · aynı form; ÜRETİM YANITI TAKLİT (sunucuda üretim yok), satın alma paketi YOK → üretim 'kaydedildi', satın alma reddedildi dalı");
    uretimTaklit = true; paketKaldir();
    await toastBasla(); await onay.click();
    const tD = await yeniToast(9000);
    gozlem("D-b ileti", tD);
    await sayfa.waitForTimeout(1500);
    k_("D-b ileti: 'Üretime planlanan 1 kalem KAYDEDİLDİ' + paket kurulu değil + Kırmızı 40 × 5 planlanmadı",
      [/Üretime planlanan 1 kalem KAYDEDİLDİ/.test(tD), /kurulu değil/.test(tD), /1 kalemin \(Kırmızı 40 × 5\) hiçbiri planlanmadı/.test(tD)], [true, true, true]);
    k_("D-b sunucu: alış yok (satın alma reddedildi)", alisSayisi("ss-d"), "0");
    const formD = await formTipleri();
    gozlem("D-b form (kalan tip seçicileri)", formD);
    k_("D-b formda yalnız Kırmızı (Alış Siparişi) kaldı", formD.length === 1 && /Kırmızı/.test(formD[0]) && /=Satınalma$/.test(formD[0]), true);
    paketGeri();
    await toastBasla(); await onay.click();
    const tD2 = await yeniToast(9000);
    gozlem("D-b yeniden Onayla iletisi", tD2);
    const aD = await bekleSql(() => alisSayisi("ss-d"), (v) => v === "1");
    k_("D-b yeniden: yalnız satın alma gönderildi (üretim çağrısı yok) → alış +1 (Kırmızı 5, fiyat 12)", [uretimCagri.taklit, aD, alislari("ss-d"), baglar("ss-d")],
      [1, "1", "ALS-n|u-mix:40×5@12", "d-siyah:4|-,d-kirmizi:5|Satınalma"]);
    gozlem("D üretim çağrıları (gerçek / taklit) — sunucuda üretim sayısı farkı", [uretimCagri.gercek, uretimCagri.taklit, Number(uretimSayisi()) - Number(uOnce)]);
    uretimTaklit = false;

    gozlem("ağ yazma hataları (4xx/5xx)", ag.hata);
    k_("sayfa hatası yok", hatalar, []);
  } catch (e) { k_("beklenmeyen hata", String(e && e.message || e).split("\n")[0].slice(0, 200), null); } finally {
    try { if (sql("select count(*) from pg_proc where proname = 'satinalma_planla_k21_yok'") === "1") paketGeri(); } catch (_) { /* taban yoksa */ }
    await tarayici.close().catch(() => {});
    if (k.kapat) await k.kapat().catch(() => {});
    await c.end().catch(() => {});
    if (!process.env.K21_TUT) execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`);   // yalnız bu sınamanın kendi kopyası
  }
  yaz(`\n# özet: geçen ${gecen} · kalan ${kalan}`);
  fs.writeFileSync(path.join(__dirname, "k21-satinalma-coklu-ekran-sonuc.txt"), satirlar.join("\n").split(KOK).join("<kök>").replace(/k21_[0-9]+/g, "k21_<pid>") + "\n");
  process.exit(kalan ? 2 : 0);
})();
