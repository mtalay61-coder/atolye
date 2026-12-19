#!/usr/bin/env node
// K-1 EKRAN ÖLÇÜMÜ (18 Aralık 2026; wplan 248 K-1 açık konular) — pilottaki dört dar kullanıcıyla AYNI yetkiler, pilotun yerel eşleniği
// (k26_k1 = 959 temiz kurulum + P-5a + dört dar kullanıcı + pilot yetkileri) kopyasında, gerçek-pg-köprü + Chromium. Yalnız yerel.
// Kullanıcı (18 Aralık): "Dolu fiyat listesi ve hareketli cari kullan; boş ekranı gizlilik kanıtı sayma. Reddedilen yazmanın başarı
// gösterip göstermediğini ve bekleyen kayıtta nasıl tutulduğunu doğrula. Kaydı sessizce silme veya yetkiyi gevşetme."
// Ölçülen (GEÇTİ/KALDI değil: her satır ÖLÇÜM — beklenen · görülen · UYGUN / BULGU):
//   B1 reddedilen yazma (gerçek ekran yolu): a fiyatsiz cari unvanı (KR040) · b planlama Yeni Satış Siparişi kaydet · c depo Fiyat Listesi
//      toplu işlem · d fiyatsiz cari kartından para fişi. Her biri: ekran iletisi, değer geri döndü mü, DB değişmedi mi, bekleyen defter
//      (sahip, inceleme), yeniden yüklemede yeniden gönderim, Yönetici aynı sekmede girince başkasının bekleyeni GÖNDERİLİYOR MU.
//   B2 hareketli cari fiyatsiz (cari görme kutusu kapalı) ile: liste başlığı, satır, kart başlığı, sekmeler, Raporlar, Mutabakat; Yönetici karşılaştırma;
//      cihaz kopyasında tutar. B3 dolu Fiyat Listesi depo ile: tutar, Excel / Yazdır çıktısı. B4 planlama sipariş formunda müşteri araması.
// Fikstür Yönetici oturumuyla (PostgREST eşdeğeri: authenticated + JWT iddiası), değerler ayırt edici (sızıntı araması için).
// Kullanım: cd test && node derle.js && node paket-test.js && cd .. && node test/temiz-kurulum/k1-ekran.js   (K1E_KAYNAK, öntanımlı k26_k1)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { ekranAc, girisYap, O } = require("../ekran/ortak-ekran.js");

const KOK = path.join(__dirname, "../..");
const KAYNAK = process.env.K1E_KAYNAK || "k26_k1";
const DB = process.env.K1E_DB || "k1e_olcum";
const M12_KURULU = process.env.K1E_M12 !== "0";
// M13 (19 Aralık; okuma yetkisi: cari kişisel alanları / tam sipariş / fiş-kasa okuması görüntüleme yetkisine bağlı): öntanımlı KURULU —
// ölçülen hedef "pilot + kurulacak fark (M12 + M13 + 961)". K1E_M13=0 eski durum (M13 yokken aynı ölçüm, karşılaştırma için).
const M13_KURULU = M12_KURULU && process.env.K1E_M13 !== "0";
// M14 (19 Aralık; çöp yazması sunucu işlevi + silmeyle aynı işlemde yayın): öntanımlı KURULU DEĞİL (önceki kabul koşuları M14'süz);
// K1E_M14=1 M13'ten sonra kurar (965 istemcisiyle ölçüm).
const M14_KURULU = M13_KURULU && process.env.K1E_M14 === "1";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-ekran.txt");
const GORUNTU = process.env.K1E_GORUNTU || path.join(process.env.TMPDIR || "/tmp", "k1e");
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let uygun = 0, bulgu = 0;
// ÖLÇÜM satırı: beklenen ile görülen yan yana; uyuşmazsa BULGU (güvenlik ya da ekran tutarsızlığı — ayrıca sınıflanır).
const olc = (ad, beklenen, gorulen, uyar) => { if (uyar) uygun++; else bulgu++; yaz(`ÖLÇÜM ${ad} — beklenen: ${beklenen} · görülen: ${gorulen} · ${uyar ? "UYGUN" : "BULGU"}`); };
const not = (s) => yaz(`  · ${s}`);
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const bekle = (s, ms) => s.waitForTimeout(ms);
const EP = { yon: "yonetici@atolye.local", fiyatsiz: "fiyatsiz@atolye.local", depo: "depo@atolye.local", planlama: "planlama@atolye.local" };
const sub = (e) => { const h = crypto.createHash("md5").update(String(e)).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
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
// Ayırt edici değerler: ekranda / çıktıda / cihaz kopyasında aranır (sızıntı = bu rakamların görünmesi).
const FIYAT = { "u-k1e-1": [111.11, 777.77], "u-k1e-2": [222.22, 888.88], "u-k1e-3": [333.33, 999.99] };
const HAREKET = [
  { id: "h-k1e-1", cari: "c-k1e-m", yon: "Borç", tutar: 4321.09, pb: "TRY", defter: "Genel" },
  { id: "h-k1e-2", cari: "c-k1e-m", yon: "Alacak", tutar: 1234.56, pb: "TRY", defter: "Genel" },
  { id: "h-k1e-3", cari: "c-k1e-m", yon: "Borç", tutar: 765.43, pb: "USD", defter: "Resmi" },
  { id: "h-k1e-4", cari: "c-k1e-t", yon: "Alacak", tutar: 2468.02, pb: "TRY", defter: "Genel" },
];
// Ekran metninde aranacak biçimler (tr-TR: 4.321,09 · 4321,09 · 4321.09); net bakiye 3086,53 ve fiyatlar da.
const tutarKalibi = (x) => { const [t, k] = x.toFixed(2).split("."); const bin = t.replace(/\B(?=(\d{3})+(?!\d))/g, "."); return [`${bin},${k}`, `${t},${k}`, `${t}.${k}`]; };
const ARANAN = [...HAREKET.map((h) => h.tutar), 3086.53, 2468.02, ...Object.values(FIYAT).flat()];
const sizanlar = (metin) => ARANAN.filter((x) => tutarKalibi(x).some((k) => String(metin).includes(k)));

async function kur() {
  psql("postgres", `drop database if exists ${DB}`);
  psql("postgres", `create database ${DB} template ${KAYNAK}`);
  // M12 (19 Aralık; mali fiş işlem yetkisi + tutar görme): öntanımlı KURULU — ölçülen hedef durum "pilot + kurulacak fark". K1E_M12=0 eski kural.
  if (M12_KURULU) execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M12-mali-fis-yetkisi.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  if (M13_KURULU) execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M13-okuma-yetkisi.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  if (M14_KURULU) execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB, "-f",
    path.join(__dirname, "../../stok-v2/model2/M14-cop-yazma.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const hz = [];
  const adim = async (ad, sql, p) => { const y = await oturum(EP.yon, sql, p); hz.push(`${ad}:${y.ok ? "ok" : `${y.kod} ${kisa(y.ileti, 100)}`}`); return y; };
  await adim("ürünler", `select public.korumali_yaz('urunler', $1::jsonb)`, [JSON.stringify(Object.entries(FIYAT).map(([id, [a, s]], i) => ({ alanlar: {
    id, ad: `K1E Ürün ${i + 1}`, kategori: i === 2 ? "Hammadde" : "Mamul", birim: "Adet", olcu_tipi: "Tek", alis_fiyati: a, alis_para_birimi: "TRY", satis_fiyati: s, satis_para_birimi: "TRY", kdv_orani: 20 } })))]);
  await adim("cariler", `select public.korumali_yaz('cariler', $1::jsonb)`, [JSON.stringify([
    { alanlar: { id: "c-k1e-m", unvan: "K1E Müşteri", tip: "Müşteri", telefon: "5551112233", kod: 11 } },
    { alanlar: { id: "c-k1e-t", unvan: "K1E Tedarikçi", tip: "Tedarikçi", telefon: "5554445566", kod: 12 } }])]);
  // Cari hareketi uygulamanın yolundan: cari kartı "Ürünsüz kayıt" (para fişi, fis_kes). Borç → Satış, Alacak → Alış (doğrudan car_hareket
  // yazması mali gizlilik açıkken 42501 — Yönetici dahil; uygulama da öyle yazmaz).
  const E = require("../erp.cjs");
  for (const h of HAREKET) {
    const tur = h.yon === "Borç" ? { tur: "Satış", onek: "SF", kaynak: "Cari" } : { tur: "Alış", onek: "AF", kaynak: "Cari" };
    const yuk = E.paraFisiYuku({ fis: tur, cariId: h.cari, hareketler: [{ tarih: "2026-12-17", yon: h.yon, tutar: h.tutar, paraBirimi: h.pb, defter: h.defter, aciklama: `K1E ${h.id}` }],
      istek: `k1e-${h.id}`, zaman: new Date().toISOString(), kullaniciAd: "Yönetici" }).yuk;
    await adim(`hareket ${h.id}`, "select public.fis_kes($1::jsonb)", [JSON.stringify({ ...yuk, istemci: { surum: SURUM } })]);
  }
  // Geçerli kasa hesabı (B1d Tahsilat kasa ayağı; kullanıcı: "Geçerli kasa hesabıyla ölç") — Yönetici, uygulamanın kas_yaz yolu.
  await adim("kasa", "select kas_yaz($1::jsonb)::text", [JSON.stringify({ hesaplar: [{ id: "K1", tur: "kasa", veri: { id: "K1", ad: "Kasa", paraBirimi: "TRY" } }] })]);
  // Yeni stok modeli ana birimi (sipariş kalemi ekleme ister — "ürünün ana birimi tanımlı değil … Kalem eklenmedi"): uygulamada Stok (yeni model) › Tanımlar.
  const BR = (await adim("birim", "select stk2_birim_ekle('Adet', 'ad') id")).d;
  const DP = (await adim("depo", "select stk2_depo_ekle('K1E Depo', null, 1) id")).d;
  for (const u of Object.keys(FIYAT)) await adim(`stok ayarı ${u}`, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [u, BR, DP]);
  // Varyant kimliği (ürün "Tek" ölçü tipi → renk/ölçü "Standart"): sipariş kalemi kimlikle yazılır (159 stk2AlisKalemKimlikleri).
  await adim("varyant", "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: Object.keys(FIYAT).map((u) => ({ urunId: u, renk: "Standart", olcu: "Standart" })) })]);
  await adim("sipariş", "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-k1e', 'SS-K1E', 'Satış', 'c-k1e-m', 'Onaylandı')");
  await adim("sipariş kalemi", "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ id: "sk-k1e", siparis_id: "ss-k1e", urun_id: "u-k1e-1",
    urun_ad: "K1E Ürün 1", miktar: 4, birim: "Adet", fiyat: 777.77, para_birimi: "TRY", sira: 0 }] } })]);
  yaz(`# hazırlık (Yönetici oturumu): ${hz.join(" · ")}`);
  return hz.every((x) => /:ok$/.test(x));
}

module.exports = { kur };
if (require.main === module) (async () => {
  fs.mkdirSync(GORUNTU, { recursive: true });
  yaz(`# K-1 ekran ölçümü — uygulama ${SURUM}; taban ${KAYNAK} kopyası (${DB})${M12_KURULU ? " + M12" : process.env.K1E_KAYNAK === "m18_taban" ? " (taban M12..M17 içerir; M12/M13 yeniden kurulmadı)" : " (M12 YOK)"}${M13_KURULU ? " + M13" : process.env.K1E_KAYNAK === "m18_taban" ? "" : " (M13 YOK)"}${process.env.K1E_M18 === "1" ? " + M18 (M15 fazından sonra)" : ""}${M14_KURULU ? " + M14" : ""}`);
  const tamam = await kur();
  if (!tamam) { yaz("DUR — hazırlık tamamlanmadı"); process.exit(2); }
  if (process.env.K1E_YALNIZ_KUR) { await c.end(); return; }
  require("./k1-ekran-olcum.js").calistir({ DB, c, yaz, olc, not, kisa, bekle, sizanlar, ekranAc, girisYap, O, GORUNTU, oturum, deger, EP, HAREKET, FIYAT, sub, M13_KURULU })
    .then(async () => {
      yaz(`# özet: ${uygun} UYGUN · ${bulgu} BULGU`);
      fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
      await c.end(); process.exit(0);
    }, async (e) => { yaz(`HATA ${e.stack}`); fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n"); await c.end(); process.exit(1); });
})();
