// E-8 / Z-15 UÇTAN UCA SATIŞ ZİNCİRİ (17 Aralık; 241 §10.7 sıra 2) — temiz kurulum zinciri (kur.sh) üstünde TEK tabanda, dar yetkili
// kullanıcılarla, oturumlu (PostgREST benzetimi; e1.js düzeneği). Yalnız yerel: kendi tabanını (TK_E8Z_DB, varsayılan tk_e8z) siler ve kurar.
// TK_E8Z_SABLON=<db>: kur.sh yerine şablon kopyası (geliştirme koşusu). Çıktı: cikti/e8-zincir.txt.
// ZİNCİR: giriş → satış siparişi → ihtiyaç + ayırma (AYR) → sevk (ayırmadan düşer) → satış faturası (kesin) → tahsilat (para fişi, eski
//   cari yolu — D1'de açık) → GERİ: tahsilat iptali → tam mali düzeltme + birlikte fiziksel iade (aynı depoya) → BAŞLANGICA DÖNÜŞ ölçümü:
//   depo bakiyesi, ayrılmış miktar, cari bakiye ve net faturalanan başlangıçla aynı; bütün denetim görünümleri 0.
// Üretim zinciri (A4-K1: reçete → teslim → hakediş → onay → cari → geri alma) bu betikte YOK: A3 / A4 takımlarında (birleşik şablonda
//   a3 / a4h / a4o / a4d rc=0) ayrı tabanlarda ölçülür — tek tabanda birleşik uçtan uca üretim + satış zinciri ÖLÇÜLMEDİ.
// Uygulama içi mali belge; resmî e-fatura / e-arşiv entegrasyonu DEĞİLDİR.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/e8-zincir.txt");
const DB = process.env.TK_E8Z_DB || "tk_e8z";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const maskele = (s) => s.split(KOK).join("<kök>");
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 200);

const KUL = {
  yon: "tk-yonetici@atolye.local", depo: "tk-depo@atolye.local", ayir: "tk-ayirma@atolye.local", sevk: "tk-sevk@atolye.local",
  fs: "tk-fatura-satis@atolye.local", fsi: "tk-fatura-satis-iade@atolye.local", foi: "tk-fatura-onay-iade@atolye.local",
};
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
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const ret = (r, kod) => !r.ok && r.kod === kod;
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
let no = 0;
const ist = (on) => `e8z-${on}-${process.pid}-${++no}`;
const n = (x) => (x === null || x === undefined ? null : String(Number(x)));

const KUL2 = { kasa: "tk-kasa@atolye.local" };

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# E-8 / Z-15 satış zinciri — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh`);
  psql("postgres", `drop database if exists ${DB}`);   // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_E8Z_SABLON) { psql("postgres", `create database ${DB} template ${process.env.TK_E8Z_SABLON}`); yaz("# taban: şablon kopyası (geliştirme koşusu)"); }
  else { execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); yaz("# taban: taze kurulum (kur.sh)"); }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  const cari = { goruntuleme: true, kaydetme: true };
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true } } },
    { id: "u-ayir", kullaniciAdi: "Ayırma", eposta: KUL.ayir, rol: "Personel", yetkiler: { stok: { goruntuleme: true, ayirma: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-fsi", kullaniciAdi: "FaturaSatisIade", eposta: KUL.fsi, rol: "Personel",
      yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari, stok: { goruntuleme: true, sevk: true } } },
    // Kasa kullanıcısı: M12 (19 Aralık) — tahsilat mali kayıt; cari kaydetme tek başına yetmez (kullanıcı kararı), muhasebe kaydetme gerekir.
    // Eskiden yalnız cari { g, k, s } idi ve 186 / kas_yaz bunu yeterli sayıyordu; adımın amacı (tahsilat + iptal zinciri) değişmedi.
    { id: "u-kasa", kullaniciAdi: "Kasa", eposta: KUL2.kasa, rol: "Personel", yetkiler: { cari: { goruntuleme: true, kaydetme: true, silme: true }, muhasebe: { goruntuleme: true, kaydetme: true }, fiyat: { cariGor: true } } }])]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }] })]);
  const V = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul' and olcu_id = 'b-40'");
  const DB_ = (await adim("depo", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("stok ayarı", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, DB_]);
  await adim("giriş", KUL.depo, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: V, depo_id: DB_, girilen_miktar: 50 }] })]);
  await adim("cari", KUL.yon, "insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb)");
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  ok("H-0 hazırlık: 5 dar kullanıcı, ürün + varyant, depo, birim, giriş 50, cari", !hzKotu.length, hzKotu.join(" · "));

  const stok = () => deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk_bakiye where varyant_id = $1 and depo_id = $2", [V, DB_]);
  const ayrilan = () => deger("select trim_scale(coalesce(sum(miktar), 0))::text from stk2_tahsis_bakiye where varyant_id = $1", [V]);
  const bakiye = async () => { const r = await oturum(KUL.yon, "select cari_bakiye_oku(array['c-mus']) r"); const b = ((r.d || [])[0] || {}).bakiye || {}; return b.TRY == null ? "0" : String(Number(b.TRY)); };
  const denetim = async () => {
    const rows = (await c.query(`select 'stk2:' || kod k, sayi from stk2_denetim_v union all select 'a2:' || kod, sayi from stk2_a2_denetim_v
      union all select 'a5:' || kod, sayi from stk2_a5_denetim_v union all select 'm8:' || kod, sayi from stk2_m8_denetim_v
      union all select 'm9:' || kod, sayi from stk2_m9_denetim_v union all select 's3:' || kod, sayi from stk2_s3_denetim_v`)).rows;
    const mali = Number(await deger("select count(*) from stk2_mali_denetim_v"));
    return { toplam: rows.length, sifirDisi: rows.filter((y) => Number(y.sayi) !== 0).map((y) => `${y.k}=${y.sayi}`), mali };
  };
  const B0 = { stok: await stok(), ayr: await ayrilan(), bakiye: await bakiye() };
  ok("Z-0 başlangıç: depo 50, ayrılmış 0, cari bakiye 0", B0.stok === "50" && B0.ayr === "0" && B0.bakiye === "0", JSON.stringify(B0));

  // ── İLERİ ──
  let r = await oturum(KUL.yon, "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('ss-z', 'SS-Z', 'Satış', 'c-mus', 'Onaylandı') returning id");
  const k1 = r.ok ? await oturum(KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ id: "sk-z", siparis_id: "ss-z", urun_id: "u-mamul",
    urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar: 20, birim: "Çift", fiyat: 250, para_birimi: "TRY", ek: { kdvOrani: 10, stk2: { varyant_id: V, birim_id: BCF } } }] } })]) : r;
  ok("Z-1 satış siparişi SS-Z: 20 × 250 ₺ (%10)", k1.ok, sonuc(k1));
  const ih = await oturum(KUL.ayir, "select stk2_satis_ihtiyac_ac($1::jsonb) r", [JSON.stringify({ kalem_id: "sk-z" })]);
  const ayr = ih.ok ? await oturum(KUL.ayir, "select stk2_tahsis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: ih.d.ihtiyac_id, depo_id: DB_, girilen_miktar: 20 }] })]) : ih;
  ok("Z-2 ihtiyaç açıldı ve 20 çift AYRILDI (depo 50, ayrılmış 20)", ayr.ok && (await stok()) === "50" && (await ayrilan()) === "20", `${sonuc(ayr)} · ${await stok()} / ${await ayrilan()}`);
  const sv = await oturum(KUL.sevk, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("s"), siparis_id: "ss-z", satirlar: [{ kalem_id: "sk-z", depo_id: DB_, girilen_miktar: 20 }] })]);
  const hS = sv.ok ? sv.d.satirlar[0].hareket_id : null;
  ok("Z-3 sevk 20: depo 30, ayrılmış 0 (sevk ayırmadan düştü)", sv.ok && (await stok()) === "30" && (await ayrilan()) === "0", `${sonuc(sv)} · ${await stok()} / ${await ayrilan()}`);
  const sat = [{ stok_hareket_id: hS, miktar: 20 }];
  const on = await oturum(KUL.fsi, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur: "satis", satirlar: sat, defter: "Genel", tarih: "2026-12-15" })]);
  const F = on.ok ? await oturum(KUL.fsi, "select stk2_satis_faturasi_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("f"), satirlar: sat, onizleme_iz: on.d.iz, defter: "Genel", tarih: "2026-12-15" })]) : on;
  const FID = F.ok ? F.d.fatura_id : null;
  const fx = await satir("select durum, trim_scale(toplam)::text t from stk2_fatura where id = $1", [FID || ""]);
  ok("Z-4 satış faturası KESİN 5.500 ₺; cari bakiye 5.500", F.ok && fx.durum === "kesin" && fx.t === "5500" && (await bakiye()) === "5500", `${sonuc(F)} · ${fx.durum} ${fx.t} · ${await bakiye()}`);
  // Tahsilat: uygulamanın para fişi yolu (078 paraFisiYuku biçimi; aile 'para' — D1'de açık, E-8 kapısı da geçirir).
  const hid = `hrk-e8z-${process.pid}`;
  const th = await oturum(KUL2.kasa, "select fis_kes($1::jsonb) r", [JSON.stringify({ istek: ist("th"),
    fis: { aile: "para", tarih: "2026-12-16T10:00:00.000Z", defter: "Genel", cariId: "c-mus", kasaHesapId: null, paraBirimi: "TRY", tutar: 5500, aciklama: "E-8 tahsilat",
      kullanici: "Kasa", kalemler: [], tur: "Tahsilat", onek: "TH", kaynak: "Cari" },
    cari: { satirlar: [{ id: hid, cari_id: "c-mus", tarih: "2026-12-16", zaman: "2026-12-16T10:00:00.000Z", yon: "Alacak", tutar: 5500, para_birimi: "TRY", odeme_sekli: "Nakit",
      vade: null, defter: "Genel", fis_no: "«FIS»", siparis_no: null, uretim_id: null, urun_ad: null, renk: null, aciklama: "E-8 tahsilat", ek: { kullanici: "Kasa" } }] } })]);
  const thNo = th.ok ? th.d.fisNo : null;
  ok("Z-5 tahsilat (para fişi, Kasa kullanıcısı): cari bakiye 0", th.ok && (await bakiye()) === "0", `${sonuc(th)} · fiş ${thNo} · ${await bakiye()}`);
  let d = await denetim();
  ok("Z-6 ileri zincir sonunda bütün denetim görünümleri 0", !d.sifirDisi.length && d.mali === 0 && d.toplam > 0, `${d.toplam} kural · sıfır dışı ${d.sifirDisi.join(" ") || "yok"} · mali ${d.mali}`);

  // ── GERİ ──
  const ip = thNo ? await oturum(KUL2.kasa, "select fis_iptal($1::jsonb) r", [JSON.stringify({ no: thNo, sebep: "E-8 geri dönüş" })]) : { ok: false, kod: "-", ileti: "tahsilat yok" };
  ok("G-1 tahsilat iptal edildi: cari bakiye yeniden 5.500", ip.ok && (await bakiye()) === "5500", `${sonuc(ip)} · ${await bakiye()}`);
  const yuk = { fatura_id: FID, kip: "kismi", belge_tarihi: "2026-12-17", gerekce: "Sipariş tümüyle geri alındı — mal depoya döndü", fiziksel_iade: true,
    satirlar: [{ satir_no: 1, miktar: 20, iade_depo_id: DB_ }] };
  const don = await oturum(KUL.fsi, "select stk2_fatura_duzeltme_onizle($1::jsonb) r", [JSON.stringify(yuk)]);
  const dh = don.ok ? await oturum(KUL.fsi, "select stk2_fatura_duzeltme_hazirla($1::jsonb) r", [JSON.stringify({ istek: ist("dh"), ...yuk, onizleme_iz: don.d.iz })]) : don;
  const dOn = dh.ok ? await oturum(KUL.fsi, "select stk2_fatura_duzeltme_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("do"), duzeltme_id: dh.d.duzeltme_id })]) : dh;
  const net = await satir("select trim_scale(net_miktar)::text m, trim_scale(net_matrah)::text mt from stk2_fatura_net_v where fatura_id = $1 and satir_no = 1", [FID || ""]);
  ok("G-2 tam mali düzeltme (20 çift) + birlikte fiziksel iade aynı depoya KESİN: net 0, kaynak fatura değişmedi (kesin)",
    dOn.ok && net.m === "0" && net.mt === "0" && (await deger("select durum from stk2_fatura where id = $1", [FID])) === "kesin", `${sonuc(dOn)} · net ${JSON.stringify(net)}`);
  const B1 = { stok: await stok(), ayr: await ayrilan(), bakiye: await bakiye() };
  ok("G-3 BAŞLANGICA DÖNÜŞ: depo 50, ayrılmış 0, cari bakiye 0 (başlangıçla aynı)", JSON.stringify(B1) === JSON.stringify(B0), `${JSON.stringify(B0)} → ${JSON.stringify(B1)}`);
  const iz = await satir(`select (select count(*)::int from car_hareket where cari_id = 'c-mus') car, (select count(*)::int from stk_fis where iptal) iptal,
    (select count(*)::int from stk2_fatura_duzeltme where durum = 'kesin') duz, (select count(*)::int from stk2_fatura_iade) ia`);
  ok("G-4 iz silinmedi: cari satırları (fatura + tahsilat + düzeltme) duruyor, tahsilat fişi iptal işaretli, düzeltme ve iade belgesi var",
    iz.car >= 3 && iz.iptal >= 1 && iz.duz === 1 && iz.ia === 1, JSON.stringify(iz));
  d = await denetim();
  ok("G-5 geri dönüş sonunda bütün denetim görünümleri 0", !d.sifirDisi.length && d.mali === 0, `${d.toplam} kural · sıfır dışı ${d.sifirDisi.join(" ") || "yok"} · mali ${d.mali}`);
  yaz("# Sipariş SS-Z açık kalır (kalem karşılanan / iade sonrası sevk edilebilir miktar sipariş kuralına bağlı) — sipariş iptali ayrı ölçüldü (A5 D1 sipariş iptali).");
  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); yaz(`HATA ${e.message}`); fs.writeFileSync(CIKTI, maskele(satirlar.join("\n")) + "\n"); process.exit(2); });
