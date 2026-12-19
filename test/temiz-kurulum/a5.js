// A5 SATIŞ SEVKİ sınaması (242 §6 S5-1 … S5-12) — temiz kurulum zinciri (kur.sh, M5 dahil) üzerinde, oturumlu (PostgREST benzetimi).
// Yalnız yerel: kendi tabanını (TK_A5_DB, varsayılan tk_a5) siler ve kurar. TK_A5_SABLON=<db> verilirse kur.sh yerine o şablondan kopyalar
// (geliştirme hızı için; kabul koşusu taze kurulumdur). Çıktı: cikti/a5.txt (gerçek e-posta / ad yok; kullanıcılar @atolye.local).
//
// Sınanan: satış kalemi eşlemesi (kimlik / doğrulama), satış ihtiyacı + AYR / ÇÖZ, kısmi ve çok satırlı sevk (önce kalemin kendi ayırması,
// sonra serbest), başka işe ayrılmış mala dokunmama, başka depodan düşmeme, şube teslimi + kopya, irsaliye bilgisi, satır kimliği,
// faturalanabilir (yeni kayıtlardan; eski `karsilanan` değişmez), fiyatsız kullanıcının sevki, geri alma, kalem korumaları, istek tekrarı,
// eşzamanlı sevk, izinler, D0 kapısı, denetim görünümleri.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/a5.txt");
const DB = process.env.TK_A5_DB || "tk_a5";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 190);

const KUL = {
  yon: "tk-yonetici@atolye.local", depo: "tk-depo@atolye.local", sevk: "tk-sevk@atolye.local", ayir: "tk-ayirma@atolye.local",
  sevkyon: "tk-sevk-sil@atolye.local", sil: "tk-silme@atolye.local", dar: "tk-dar@atolye.local", muh: "tk-muhasebe@atolye.local",
};
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const iddia = (e) => JSON.stringify({ role: "authenticated", email: e, sub: sub(e) });

async function oturumla(cl, eposta, sql, p) {
  await cl.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [iddia(eposta), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await cl.query("set local role authenticated");
  return cl.query(sql, p);
}
let c;
async function oturum(eposta, sql, p = []) {
  await c.query("begin");
  try {
    const r = await oturumla(c, eposta, sql, p);
    await c.query("commit");
    return { ok: true, rows: r.rows, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) {
    await c.query("rollback");
    return { ok: false, kod: e.code, ileti: e.message };
  }
}
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const ret = (r, kod) => !r.ok && r.kod === kod;
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
let no = 0;
const ist = (on) => `a5-${on}-${process.pid}-${++no}`;
const n = (x) => (x === null || x === undefined ? null : String(Number(x)));

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# A5 satış sevki sınaması — uygulama sürümü ${SURUM}; paket stok-v2/model2/M5-satis-sevki.sql; zincir stok-v2/temiz-kurulum/kur.sh`);
  psql("postgres", `drop database if exists ${DB}`); // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_A5_SABLON) {
    psql("postgres", `create database ${DB} template ${process.env.TK_A5_SABLON}`);
    yaz(`# taban: şablon kopyası (geliştirme koşusu)`);
  } else {
    execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
    yaz(`# taban: taze kurulum (kur.sh)`);
  }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  let r;

  // ── HAZIRLIK (sınamanın kendi verisi; her adım doğrulanır) ──
  const kullanicilar = [
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-ayir", kullaniciAdi: "Ayırma", eposta: KUL.ayir, rol: "Personel", yetkiler: { stok: { goruntuleme: true, ayirma: true } } },
    { id: "u-sevksil", kullaniciAdi: "SevkSil", eposta: KUL.sevkyon, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true, silme: true } } },
    { id: "u-sil", kullaniciAdi: "Silme", eposta: KUL.sil, rol: "Personel", yetkiler: { stok: { goruntuleme: true, silme: true } } },
    { id: "u-dar", kullaniciAdi: "Dar", eposta: KUL.dar, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
    { id: "u-muh", kullaniciAdi: "Muhasebe", eposta: KUL.muh, rol: "Personel", yetkiler: { cari: { goruntuleme: true, kaydetme: true, duzenleme: true }, fiyat: { cariGor: true } } },
  ];
  const hz = [];
  const adim = async (ad, e, sql, p) => { const x = await oturum(e, sql, p); hz.push(`${ad}:${x.ok ? "ok" : sonuc(x)}`); return x; };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(kullanicilar)]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-41", ad: "41", tip: "Beden" }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
    { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-41", olcu: "41" }] })]);
  const V = Object.fromEntries((await c.query("select olcu_id k, id from stk_varyant where aktif and urun_id = 'u-mamul'")).rows.map((x) => [x.k, x.id]));
  const V40 = V["b-40"], V41 = V["b-41"];
  const D = {}, B = {};
  D.A = (await adim("depo A", KUL.yon, "select stk2_depo_ekle('Ana Depo') id")).d;
  D.B = (await adim("depo B", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  B.cf = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  B.kl = (await adim("birim koli", KUL.yon, "select stk2_birim_ekle('Koli', 'kl') id")).d;
  B.pk = (await adim("birim paket", KUL.yon, "select stk2_birim_ekle('Paket', 'pk') id")).d;
  const NG = (await adim("neden geri", KUL.yon, "select stk2_neden_ekle('Hatalı kayıt', '{GERI}') id")).d;
  await adim("stok ayarı", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [B.cf, D.B]);
  await adim("koli=12 satış", KUL.yon, "select stk2_urun_birim_tanimla('u-mamul', $1, 12, '{satis,cikis}')", [B.kl]);
  await adim("paket=6 yalnız giriş", KUL.yon, "select stk2_urun_birim_tanimla('u-mamul', $1, 6, '{giris}')", [B.pk]);
  await adim("giriş", KUL.depo, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [
    { varyant_id: V40, depo_id: D.B, girilen_miktar: 50 }, { varyant_id: V40, depo_id: D.A, girilen_miktar: 10 }, { varyant_id: V41, depo_id: D.B, girilen_miktar: 30 }] })]);
  await adim("cariler", KUL.muh, `insert into cariler (id, unvan, tip, adres, ek) values
    ('c-mus', 'Sınama Müşteri', 'Müşteri', 'Müşteri merkez adresi', $1::jsonb), ('c-mus2', 'Sınama Müşteri İki', 'Müşteri', null, $2::jsonb), ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', null, '{}'::jsonb)`,
    [JSON.stringify({ subeler: [{ id: "s-1", ad: "Kadıköy şube", adres: "Şube 1 adresi" }, { id: "s-2", ad: "Bornova şube", adres: "Şube 2 adresi" }] }),
     JSON.stringify({ subeler: [{ id: "s-9", ad: "Başka müşteri şubesi", adres: "x" }] })]);
  await adim("siparişler", KUL.yon, `insert into siparisler (id, siparis_no, tip, cari_id, durum) values
    ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı'), ('ss-2', 'SS-2', 'Satış', 'c-mus2', 'Onaylandı'), ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı')`);
  const kal = (id, sp, miktar, birim, fiyat, stk2) => ({ id, siparis_id: sp, urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar, birim, fiyat, ...(stk2 ? { ek: { stk2 } } : {}) });
  await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-1", "ss-1", 30, "Çift", 250, { varyant_id: V40, birim_id: B.cf }),
    { ...kal("sk-2", "ss-1", 2, "Koli", 3000, { varyant_id: V41, birim_id: B.kl }), beden: "41" },
    kal("sk-3", "ss-1", 5, "Çift", 250, null),
    kal("sk-4", "ss-2", 30, "Çift", 240, { varyant_id: V40, birim_id: B.cf }),
    kal("ak-1", "as-1", 10, "Çift", 100, { varyant_id: V40, birim_id: B.cf })] } })]);
  const hzKotu = hz.filter((x) => !x.endsWith(":ok"));
  ok("H-0 hazırlık (7 kullanıcı, ürün + 2 varyant, 2 depo, koli 12 / paket 6, giriş, 3 cari + şubeler, 3 sipariş, 5 kalem)", hzKotu.length === 0 && V40 && V41,
    hzKotu.length ? hzKotu.join(" · ") : `${hz.length} adım`);

  const sevk = (e, yuk) => oturum(e, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const esle = (e, yuk) => oturum(e, "select stk2_satis_kalem_esle($1::jsonb) r", [JSON.stringify(yuk)]);
  const ihtiyac = (e, kalem) => oturum(e, "select stk2_satis_ihtiyac_ac($1::jsonb) r", [JSON.stringify({ kalem_id: kalem })]);
  const tahsis = (e, yuk) => oturum(e, "select stk2_tahsis_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const geri = (e, fis) => oturum(e, "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("geri"), fis_id: fis, neden_id: NG })]);
  const depoda = (v, d) => deger("select coalesce((select trim_scale(miktar)::text from stk_bakiye where varyant_id = $1 and depo_id = $2), '0')", [v, d]);
  const kv = (k) => satir(`select trim_scale(ana_miktar)::text ana, trim_scale(ayrilan)::text ayr, trim_scale(sevk_edilen)::text sevk, trim_scale(kalan)::text kalan,
    trim_scale(faturalanan)::text fat, trim_scale(faturalanabilir)::text fatb from stk2_satis_kalem_v where kalem_id = $1`, [k]);
  const kvYaz = (x) => `ana ${x.ana} · ayrılan ${x.ayr} · sevk ${x.sevk} · kalan ${x.kalan} · faturalanan ${x.fat} · faturalanabilir ${x.fatb}`;
  const fisSay = () => deger("select count(*)::int from stk2_fis where tur = 'SEV'");

  // ── S5-1 eşleme ──
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "ak-1", varyant_id: V40, birim_id: B.cf, kalem_miktar: 10 });
  ok("S5-1a alış kalemi satış eşlemesine giremez", ret(r, "M2520"), sonuc(r));
  r = await oturum(KUL.yon, "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist("e"), kalem_id: "sk-1", varyant_id: V40, birim_id: B.cf, kalem_miktar: 30 })]);
  ok("S5-1b satış kalemi alış eşlemesine (stk2_kalem_esle) giremez", ret(r, "M2110"), sonuc(r));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-3", depo_id: D.B, girilen_miktar: 1 }] });
  ok("S5-1c kimliksiz kalem doğrulamasız sevk edilemez (adla eşleme yok)", ret(r, "M2111"), sonuc(r));
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-3", varyant_id: V40, birim_id: B.cf, kalem_miktar: 5 });
  ok("S5-1d kimliksiz kalem doğrulama işaretsiz eşlenemez", ret(r, "M2117"), sonuc(r));
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-3", varyant_id: V40, birim_id: B.pk, kalem_miktar: 5, dogrulama: true });
  ok("S5-1e satış kullanımı olmayan birim (paket: yalnız giriş) reddedilir", !r.ok && /^M20/.test(r.kod || ""), sonuc(r));
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-3", varyant_id: V40, birim_id: B.cf, kalem_miktar: 5, dogrulama: true });
  ok("S5-1f kimliksiz kalem kullanıcı doğrulamasıyla eşlenir (kaynak 'dogrulama')", r.ok && r.d.kaynak === "dogrulama" && n(r.d.ana_miktar) === "5", r.ok ? JSON.stringify(r.d) : sonuc(r));
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-2", varyant_id: V41, birim_id: B.kl, kalem_miktar: 2 });
  ok("S5-1g koli kalemi kimlikle eşlenir: 2 koli = 24 çift (satış birimi)", r.ok && r.d.kaynak === "kimlik" && n(r.d.ana_miktar) === "24", r.ok ? JSON.stringify(r.d) : sonuc(r));
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-1", varyant_id: V41, birim_id: B.cf, kalem_miktar: 30 });
  ok("S5-1h kalemin kendi varyant kimliğiyle çelişen eşleme reddedilir", ret(r, "M2112"), sonuc(r));

  // ── S5-2 satış ihtiyacı + AYR / ÇÖZ ──
  r = await ihtiyac(KUL.sevk, "sk-1");
  ok("S5-2a ihtiyaç açmak ayırma izni ister (yalnız sevk izni yetmez)", ret(r, "42501"), sonuc(r));
  const i1 = await ihtiyac(KUL.ayir, "sk-1"), i1b = await ihtiyac(KUL.ayir, "sk-1");
  ok("S5-2b satış ihtiyacı açılır (30 çift; eşleme kimlikten kendiliğinden) ve tekildir (ikinci çağrı aynı kimlik)",
    i1.ok && i1b.ok && i1.d.yeni === true && i1b.d.yeni === false && i1.d.ihtiyac_id === i1b.d.ihtiyac_id && n(i1.d.miktar) === "30",
    `${i1.ok ? JSON.stringify(i1.d) : sonuc(i1)} · ${i1b.ok ? JSON.stringify(i1b.d) : sonuc(i1b)}`);
  const I1 = i1.ok ? i1.d.ihtiyac_id : null;
  const i4 = await ihtiyac(KUL.ayir, "sk-4"); const I4 = i4.ok ? i4.d.ihtiyac_id : null;
  const a1 = await tahsis(KUL.ayir, { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: I1, depo_id: D.B, girilen_miktar: 10 }] });
  const a4 = await tahsis(KUL.ayir, { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: I4, depo_id: D.B, girilen_miktar: 25 }] });
  const c1 = await tahsis(KUL.ayir, { istek: ist("coz"), tur: "COZ", satirlar: [{ ihtiyac_id: I1, depo_id: D.B, girilen_miktar: 2 }] });
  let x = await satir("select trim_scale(ayrilan)::text a, trim_scale(eksik)::text e from stk2_ihtiyac_v where id = $1", [I1]);
  ok("S5-2c satış kalemine AYR 10 + ÇÖZ 2 → ayrılan 8, eksik 22; ikinci satış kalemine AYR 25", a1.ok && a4.ok && c1.ok && x.a === "8" && x.e === "22",
    `${[a1, a4, c1].map(sonuc).join(" · ")} · ${JSON.stringify(x)}`);
  r = await tahsis(KUL.ayir, { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: I1, depo_id: D.B, girilen_miktar: 23 }] });
  ok("S5-2d kalemi aşan ayırma reddedilir (8 + 23 > 30)", !r.ok && /^M2/.test(r.kod || ""), sonuc(r));

  // ── S5-3 kısmi sevk ──
  const sevkB1 = await depoda(V40, D.B);
  const s1 = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", teslim: { sube_id: "s-1", plaka: "34 ABC 12", sofor: "Şoför Bir", koli_sayisi: 1 },
    satirlar: [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 12 }] });
  const S1 = s1.ok ? s1.d : {};
  const s1s = (S1.satirlar || [])[0] || {};
  x = await kv("sk-1");
  ok("S5-3a kısmi sevk 12: önce kalemin kendi ayrılmışı (8), kalanı serbestten (4); ayrılan 0, kalan 18",
    s1.ok && n(s1s.tahsisten) === "8" && x.ayr === "0" && x.sevk === "12" && x.kalan === "18" && Number(await depoda(V40, D.B)) === Number(sevkB1) - 12,
    `${sonuc(s1)} · satır ${JSON.stringify(s1s)} · ${kvYaz(x)} · B ${sevkB1}→${await depoda(V40, D.B)}`);
  x = await satir("select trim_scale(miktar)::text m, trim_scale(eksik)::text e, trim_scale(sevk_edilen)::text s from stk2_ihtiyac_v where id = $1", [I1]);
  ok("S5-3b ihtiyaç görünümü sevki karşılanan sayar (miktar 30, sevk 12, eksik 18)", x.m === "30" && x.s === "12" && x.e === "18", JSON.stringify(x));
  const oA = await depoda(V40, D.A), oB = await depoda(V40, D.B), oB41 = await depoda(V41, D.B);
  const s2 = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", aciklama: "ikinci irsaliye", satirlar: [
    { kalem_id: "sk-1", depo_id: D.A, girilen_miktar: 3 }, { kalem_id: "sk-2", depo_id: D.B, girilen_miktar: 1 }, { kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 2 }] });
  const S2 = s2.ok ? s2.d : {};
  const k1 = await kv("sk-1"), k2 = await kv("sk-2");
  ok("S5-3c çok kalemli irsaliye: sk-1 3 (A) + 2 (B), sk-2 1 koli (12 çift, kalemin birimi); her satır kendi deposundan",
    s2.ok && (S2.satirlar || []).length === 3 && k1.sevk === "17" && k1.kalan === "13" && k2.sevk === "12" && k2.kalan === "12" &&
    Number(await depoda(V40, D.A)) === Number(oA) - 3 && Number(await depoda(V40, D.B)) === Number(oB) - 2 && Number(await depoda(V41, D.B)) === Number(oB41) - 12,
    `${sonuc(s2)} · sk-1 ${kvYaz(k1)} · sk-2 ${kvYaz(k2)}`);
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 14 }] });
  ok("S5-3d fazla sevk reddedilir (kalan 13, istenen 14)", ret(r, "M2521"), sonuc(r));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 7 }, { kalem_id: "sk-1", depo_id: D.A, girilen_miktar: 7 }] });
  ok("S5-3e aynı kalemin iki satırı birlikte kalanı aşarsa reddedilir (7 + 7 > 13)", ret(r, "M2521"), sonuc(r));

  // ── S5-4 başka işe ayrılmış / yetersiz / başka depo ──
  const bB = await depoda(V40, D.B), bA = await depoda(V40, D.A);
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 12 }] });
  ok(`S5-4a başka kaleme ayrılmış mal sevk edilmez (B depoda ${bB}, sk-4'e ayrılmış 25 → serbest ${Number(bB) - 25}, istenen 12)`, ret(r, "M2523"), sonuc(r));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: D.A, girilen_miktar: 8 }] });
  ok(`S5-4b depoda yetmeyen miktar reddedilir (A depoda ${bA}, istenen 8); başka depodan düşülmez`, ret(r, "M2060") && (await depoda(V40, D.B)) === bB && (await depoda(V40, D.A)) === bA,
    `${sonuc(r)} · A ${await depoda(V40, D.A)} · B ${await depoda(V40, D.B)}`);
  const s4 = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-2", satirlar: [{ kalem_id: "sk-4", depo_id: D.B, girilen_miktar: 30 }] });
  const S4 = s4.ok ? s4.d : {};
  x = await kv("sk-4");
  ok("S5-4c kendi ayrılmışı olan kalem: 25 ayrılmıştan + 5 serbestten sevk edilir", s4.ok && n(((S4.satirlar || [])[0] || {}).tahsisten) === "25" && x.ayr === "0" && x.sevk === "30" && x.kalan === "0",
    `${sonuc(s4)} · ${kvYaz(x)}`);

  // ── S5-5 şube teslimi + irsaliye bilgisi ──
  x = await satir("select sube_id, sube_ad, teslim_adres, plaka, sofor, koli_sayisi, cari_id from stk2_sevk_v where fis_id = $1", [S1.fis_id]);
  ok("S5-5a şubeli sevk: şube adı / adresi irsaliyeye kopyalanır, cari siparişten gelir", x.sube_id === "s-1" && x.sube_ad === "Kadıköy şube" && x.teslim_adres === "Şube 1 adresi" && x.cari_id === "c-mus" && x.plaka === "34 ABC 12",
    JSON.stringify(x));
  x = await satir("select sube_id, teslim_adres from stk2_sevk_v where fis_id = $1", [S2.fis_id]);
  ok("S5-5b şubesiz sevkte teslim adresi carinin adresidir", x.sube_id === null && x.teslim_adres === "Müşteri merkez adresi", JSON.stringify(x));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", teslim: { sube_id: "s-9" }, satirlar: [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 1 }] });
  ok("S5-5c başka müşterinin şubesine sevk reddedilir", ret(r, "M2522"), sonuc(r));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", cari_id: "c-mus2", satirlar: [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 1 }] });
  ok("S5-5d yükte cari gönderilemez (cari siparişten)", ret(r, "M2012"), sonuc(r));
  // M13 (19 Aralık): `ek` sütunu doğrudan OKUNAMAZ (dar sütun hakkı) → jsonb_set(ek, …) 42501. Uygulama `ek`i okumadan bütün yazar; adım da öyle.
  r = await oturum(KUL.muh, "update cariler set ek = $1::jsonb where id = 'c-mus'",
    [JSON.stringify({ subeler: [{ id: "s-1", ad: "Kadıköy şube", adres: "Şube 1 YENİ adres" }, { id: "s-2", ad: "Bornova şube", adres: "Şube 2 adresi" }] })]);
  x = await satir("select teslim_adres from stk2_sevk_v where fis_id = $1", [S1.fis_id]);
  ok("S5-5e şube adresi sonradan değişse de irsaliye o anki adresi gösterir", r.ok && x.teslim_adres === "Şube 1 adresi", `${sonuc(r)} · ${JSON.stringify(x)}`);
  r = await oturum(KUL.sevk, "select stk2_sevk_bilgi($1::jsonb) r", [JSON.stringify({ istek: ist("b"), fis_id: S1.fis_id, plaka: "34 XYZ 99", koli_sayisi: 2 })]);
  x = await satir("select plaka, koli_sayisi, sube_id from stk2_sevk_v where fis_id = $1", [S1.fis_id]);
  ok("S5-5f irsaliye bilgisi (plaka, koli) düzeltilir; şube / satır değişmez", r.ok && x.plaka === "34 XYZ 99" && x.koli_sayisi === 2 && x.sube_id === "s-1", `${sonuc(r)} · ${JSON.stringify(x)}`);
  r = await oturum(KUL.sevk, "select stk2_sevk_bilgi($1::jsonb) r", [JSON.stringify({ istek: ist("b"), fis_id: S1.fis_id, sube_id: "s-2" })]);
  ok("S5-5g bilgi düzeltmede şube değiştirilemez", ret(r, "M2012"), sonuc(r));
  r = await oturum(KUL.sevk, "update stk2_sevk set plaka = 'elle' where fis_id = $1", [S1.fis_id]);
  ok("S5-5h irsaliye başlığına doğrudan yazılamaz", !r.ok, sonuc(r));

  // ── S5-6 satır kimliği + faturalanabilir (yeni kayıtlardan) ──
  x = await satir(`select count(*)::int n, count(distinct hareket_id)::int h, trim_scale(sum(faturalanabilir))::text f from stk2_sevk_satir_v where siparis_id = 'ss-1' and gecerli`);
  ok("S5-6a sipariş ss-1'in 4 irsaliye satırı ayrı kimlikli ve her biri bir stok hareketine bağlı; faturalanabilir 29 (17 + 12)", x.n === 4 && x.h === 4 && x.f === "29", JSON.stringify(x));
  const karsi = await deger("select string_agg(id || '=' || coalesce(trim_scale(karsilanan)::text, 'boş'), ',' order by id) from siparis_kalemleri where siparis_id in ('ss-1','ss-2')");
  ok("S5-6b eski `karsilanan` sütununa yazılmaz (sevkten önceki değerinde)", karsi === "sk-1=0,sk-2=0,sk-3=0,sk-4=0" || /^sk-1=(0|boş),sk-2=(0|boş),sk-3=(0|boş),sk-4=(0|boş)$/.test(karsi), karsi);
  // Fatura bağı: dilim 8'in yazıcısı yokken bağ, M4-5 iç işleviyle (sunucu rolü) kurulur — faturalanabilir hesabının girdisi.
  let bag;
  try {
    await c.query("begin");
    bag = await c.query("select stk2_s3_bagla($1::jsonb) r", [JSON.stringify({ mali_belge_tur: "satis_faturasi", mali_belge_id: "SF-SINAMA-1", bag_turu: "sonradan", durum: "kesin",
      satirlar: [{ mali_satir_no: 1, stok_hareket_id: s1s.hareket_id, miktar: 5 }] })]);
    await c.query("commit"); bag = "kabul";
  } catch (e) { await c.query("rollback"); bag = `ret ${e.code} ${kisa(e.message)}`; }
  const sv = await satir("select trim_scale(faturalanan)::text fat, trim_scale(faturalanabilir)::text fatb from stk2_sevk_satir_v where sevk_satir_id = $1", [s1s.sevk_satir_id]);
  x = await kv("sk-1");
  ok("S5-6c SEV satırına satış faturası bağı kurulur (5); satır faturalanabilir 7, kalem faturalanan 5 / faturalanabilir 12", bag === "kabul" && sv.fat === "5" && sv.fatb === "7" && x.fat === "5" && x.fatb === "12",
    `${bag} · satır ${JSON.stringify(sv)} · ${kvYaz(x)}`);

  // ── S5-7 fiyatsız sevk ──
  r = await oturum(KUL.sevk, "select fiyat from siparis_kalemleri where id = 'sk-1'");
  ok("S5-7a sevk kullanıcısı (fiyat izni yok) kalem fiyatını okuyamaz — ve yukarıdaki sevkleri bu kullanıcı yaptı", ret(r, "42501"), sonuc(r));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: D.A, girilen_miktar: 1, fiyat: 250 }] });
  ok("S5-7b yükte fiyat alanı reddedilir (satır)", ret(r, "M2012"), sonuc(r));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", tutar: 100, satirlar: [{ kalem_id: "sk-1", depo_id: D.A, girilen_miktar: 1 }] });
  ok("S5-7c yükte tutar alanı reddedilir (başlık)", ret(r, "M2012"), sonuc(r));
  const yanitlar = JSON.stringify([S1, S2, S4]);
  const gorAlan = (await c.query("select table_name, string_agg(column_name, ',') s from information_schema.columns where table_name in ('stk2_sevk_v','stk2_sevk_satir_v','stk2_satis_kalem_v','stk2_sevk','stk2_sevk_satir') group by 1")).rows;
  ok("S5-7d sevk yanıtı ve sevk görünümleri fiyat / tutar taşımaz", !/fiyat|tutar|kdv/i.test(yanitlar) && gorAlan.every((g) => !/fiyat|tutar|kdv/i.test(g.s)), `${gorAlan.length} nesne`);

  // ── S5-8 geri alma ──
  r = await geri(KUL.sevk, S2.fis_id);
  ok("S5-8a silme izni olmayan sevk kullanıcısı geri alamaz", ret(r, "42501"), sonuc(r));
  r = await geri(KUL.sil, S2.fis_id);
  ok("S5-8b sevk izni olmayan silme kullanıcısı sevki geri alamaz", ret(r, "42501"), sonuc(r));
  const gA = await depoda(V40, D.A), gB = await depoda(V40, D.B), gB41 = await depoda(V41, D.B);
  r = await geri(KUL.sevkyon, S2.fis_id);
  const g1 = await kv("sk-1"), g2 = await kv("sk-2");
  ok("S5-8c sevk geri alınır: üç satır depolara döner, kalan geri gelir (sk-1 kalan 18, sk-2 kalan 24)", r.ok && Number(await depoda(V40, D.A)) === Number(gA) + 3 &&
    Number(await depoda(V40, D.B)) === Number(gB) + 2 && Number(await depoda(V41, D.B)) === Number(gB41) + 12 && g1.kalan === "18" && g2.kalan === "24",
    `${sonuc(r)} · sk-1 ${kvYaz(g1)} · sk-2 ${kvYaz(g2)}`);
  x = await satir("select count(*) filter (where gecerli)::int g, count(*) filter (where not gecerli)::int i, trim_scale(sum(faturalanabilir) filter (where not gecerli))::text f from stk2_sevk_satir_v where fis_id = $1", [S2.fis_id]);
  ok("S5-8d geri alınan irsaliyenin satırları geçersiz görünür, faturalanabilir 0", x.g === 0 && x.i === 3 && x.f === "0", JSON.stringify(x));
  r = await geri(KUL.sevkyon, S4.fis_id);
  x = await kv("sk-4");
  ok("S5-8e ayrılmıştan sevk geri alınınca ayırma da geri gelir (sk-4 ayrılan 25, kalan 30)", r.ok && x.ayr === "25" && x.kalan === "30", `${sonuc(r)} · ${kvYaz(x)}`);
  r = await geri(KUL.sevkyon, S1.fis_id);
  ok("S5-8f faturaya bağlı satırı olan sevk geri alınamaz", !r.ok && /^M250[0-3]$/.test(r.kod || ""), sonuc(r));
  r = await geri(KUL.sevkyon, S2.fis_id);
  ok("S5-8g geri alınmış sevk ikinci kez geri alınamaz", !r.ok, sonuc(r));
  r = await oturum(KUL.sevk, "select stk2_sevk_bilgi($1::jsonb) r", [JSON.stringify({ istek: ist("b"), fis_id: S2.fis_id, plaka: "x" })]);
  ok("S5-8h geri alınmış sevkin bilgisi düzeltilemez", ret(r, "M2527"), sonuc(r));

  // ── S5-9 kalem korumaları ──
  const s3 = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-3", depo_id: D.A, girilen_miktar: 2 }] });
  const kalemYaz = (miktar) => oturum(KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [kal("sk-1", "ss-1", miktar, "Çift", 250, { varyant_id: V40, birim_id: B.cf })] } })]);
  r = await kalemYaz(10);
  const bayat = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: D.A, girilen_miktar: 1 }] });
  ok("S5-9b kalem miktarı değişince eşleme bayatlar; sevk yeniden eşleme ister", r.ok && ret(bayat, "M2114"), `${sonuc(r)} · ${sonuc(bayat)}`);
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-1", varyant_id: V40, birim_id: B.cf, kalem_miktar: 10 });
  ok("S5-9c yeni miktar sevk edilenin (12) altındaysa yeniden eşleme reddedilir", ret(r, "M2525"), sonuc(r));
  const k20 = await kalemYaz(20);
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-1", varyant_id: V40, birim_id: B.cf, kalem_miktar: 20 });
  x = await satir("select trim_scale(miktar)::text m, trim_scale(eksik)::text e from stk2_ihtiyac_v where id = $1", [I1]);
  const k1b = await kv("sk-1");
  ok("S5-9d yeniden eşleme (20) açık ihtiyacın miktarını günceller; kalan 8", k20.ok && r.ok && r.d.degisti === true && x.m === "20" && x.e === "8" && k1b.kalan === "8",
    `${sonuc(k20)} · ${sonuc(r)} · ihtiyaç ${JSON.stringify(x)} · ${kvYaz(k1b)}`);
  // Kalem 41 numaraya çevrilir (kimlik alanları da 41): eşleme bayatlar; yeni varyantla yeniden eşleme sevk edilmiş kalemde reddedilir.
  const k41 = await oturum(KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [{ ...kal("sk-3", "ss-1", 5, "Çift", 250, null), beden: "41", ek: { renkId: "r-siyah", olcuId: "b-41" } }] } })]);
  r = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-3", varyant_id: V41, birim_id: B.cf, kalem_miktar: 5, dogrulama: true });
  ok("S5-9a sevk edilmiş kalemin varyantı değiştirilemez (kalem 41'e çevrilse de; önce sevk geri alınmalı)", s3.ok && k41.ok && ret(r, "M2524"), `${sonuc(s3)} · ${sonuc(k41)} · ${sonuc(r)}`);
  try {
    await c.query("begin"); await c.query("select set_config('stk2.yaz', '1', true)");
    await c.query("update stk2_ihtiyac set miktar = 99 where id = $1", [I1]); await c.query("rollback"); r = { ok: true };
  } catch (e) { await c.query("rollback"); r = { ok: false, kod: e.code, ileti: e.message }; }
  ok("S5-9e ihtiyaç miktarı yeniden eşleme dışında (sunucu rolüyle bile) değiştirilemez", ret(r, "M2010"), sonuc(r));
  r = await oturum(KUL.yon, "delete from siparis_kalemleri where id = 'sk-1'");
  ok("S5-9f eşlemeli / sevkli satış kalemi silinemez", !r.ok, sonuc(r));

  // ── S5-10 istek tekrarı + eşzamanlılık ──
  const tekIst = ist("tek");
  const yukT = { istek: tekIst, siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-2", depo_id: D.B, girilen_miktar: 1 }] };
  const f0 = await fisSay();
  const t1 = await sevk(KUL.sevk, yukT), t2 = await sevk(KUL.sevk, yukT);
  ok("S5-10a aynı istek iki kez gelirse tek irsaliye yazılır, ikinci yanıt aynı", t1.ok && t2.ok && t1.d.fis_id === t2.d.fis_id && (await fisSay()) === f0 + 1,
    `${sonuc(t1)} · ${sonuc(t2)} · SEV ${f0}→${await fisSay()}`);
  r = await sevk(KUL.sevk, { ...yukT, satirlar: [{ kalem_id: "sk-2", depo_id: D.B, girilen_miktar: 0.5 }] });
  ok("S5-10b aynı istek kimliği farklı yükle reddedilir", !r.ok, sonuc(r));
  // sk-2 kalanı 12 (24 − 12). İki bağlantı aynı anda 8'er çift göndersin: biri kabul, öteki kalan (4) yetmediği için ret.
  const c2 = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }); await c2.connect();
  const c3 = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }); await c3.connect();
  const yukE = () => JSON.stringify({ istek: ist("es"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-2", depo_id: D.B, girilen_miktar: 8, birim_id: B.cf }] });
  await c2.query("begin"); await oturumla(c2, KUL.sevk, "select stk2_sevk_yaz($1::jsonb) r", [yukE()]);
  await c3.query("begin");
  let ikinciBitti = false;
  const ikinci = oturumla(c3, KUL.sevk, "select stk2_sevk_yaz($1::jsonb) r", [yukE()]).then(() => ({ ok: true }), (e) => ({ ok: false, kod: e.code, ileti: e.message })).finally(() => { ikinciBitti = true; });
  await new Promise((res) => setTimeout(res, 600));
  const bekledi = !ikinciBitti;
  await c2.query("commit");
  const r2 = await ikinci; await c3.query(r2.ok ? "commit" : "rollback");
  await c2.end(); await c3.end();
  x = await kv("sk-2");
  ok("S5-10c eşzamanlı iki sevk aynı kalemi bekleyerek sırayla görür: ilki kabul, ikincisi fazla sevk reddi (kalan 4)", bekledi && ret(r2, "M2521") && x.sevk === "20" && x.kalan === "4",
    `ikinci bekledi ${bekledi} · ikinci ${sonuc(r2)} · ${kvYaz(x)}`);

  // ── S5-11 izinler, sipariş durumu, D0 ──
  r = await sevk(KUL.dar, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-2", depo_id: D.B, girilen_miktar: 1 }] });
  ok("S5-11a yalnız görüntüleme izni olan sevk edemez", ret(r, "42501"), sonuc(r));
  r = await sevk(KUL.ayir, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-2", depo_id: D.B, girilen_miktar: 1 }] });
  ok("S5-11b ayırma izni sevk izni yerine geçmez", ret(r, "42501"), sonuc(r));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "as-1", satirlar: [{ kalem_id: "ak-1", depo_id: D.B, girilen_miktar: 1 }] });
  ok("S5-11c alış siparişine sevk yapılmaz", ret(r, "M2520"), sonuc(r));
  r = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-4", depo_id: D.B, girilen_miktar: 1 }] });
  ok("S5-11d başka siparişin kalemi bu siparişin irsaliyesine yazılmaz", ret(r, "M2520"), sonuc(r));
  // Kullanıcının doğrudan durum güncellemesi KR006 ile kapalı (istemci iptali fis_bag_coz'dan geçer — S5-14'te gerçek yolla ölçülür).
  // ss-2'de 25 ayrılmış mal var: sunucu rolüyle yazılan iptal de M5 sipariş tetiğine (M2528) takılır. İptal edilmiş siparişe sevk: S5-14d.
  const iptK = await oturum(KUL.yon, "update siparisler set durum = 'İptal' where id = 'ss-2'");
  let ipt;
  try { await c.query("update siparisler set durum = 'İptal' where id = 'ss-2'"); ipt = { ok: true }; } catch (e) { ipt = { ok: false, kod: e.code, ileti: e.message }; }
  yaz(`BİLGİ kullanıcının doğrudan iptal güncellemesi: ${sonuc(iptK)}`);
  ok("S5-11e ayrılmış malı olan sipariş sunucu rolüyle de İptal'e geçmez (M2528)", ret(ipt, "M2528") && ret(iptK, "KR006"), `${sonuc(iptK).slice(0, 60)} · ${sonuc(ipt)}`);
  let d0;
  try {
    await c.query("begin"); await c.query("update stk2_ayar set acik_donem = 'D0' where id = 'tekil'");
    await oturumla(c, KUL.sevk, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("d0"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-2", depo_id: D.B, girilen_miktar: 1 }] })]);
    d0 = { ok: true };
  } catch (e) { d0 = { ok: false, kod: e.code, ileti: e.message }; }
  await c.query("rollback");
  ok("S5-11f D0'da sevk kapalı (dönem kapısı; ayar değişikliği geri alındı)", ret(d0, "M2001") || (!d0.ok && /dönem|D0/i.test(d0.ileti || "")), sonuc(d0));

  // ── S5-14 D1'de sipariş iptali GERÇEK kullanıcı yolu (istemci 087 siparisKapat → rpc/fis_bag_coz {siparisId, siparisNo, sil}) ──
  // İstemci "sil"i eski kayıtlara bakarak seçer (088 siparisIslemGormusMu: eski stok / cari hareketi, fiş defteri, karsilanan); model 2
  // sevki bunların hiçbirini üretmez → sevkli sipariş için istemci sil=true da gönderebilir. İki biçim de ölçülür.
  await oturum(KUL.yon, `insert into siparisler (id, siparis_no, tip, cari_id, durum) values
    ('ss-3', 'SS-3', 'Satış', 'c-mus', 'Onaylandı'), ('ss-4', 'SS-4', 'Satış', 'c-mus', 'Onaylandı'), ('ss-5', 'SS-5', 'Satış', 'c-mus', 'Onaylandı')`);
  await oturum(KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-5", "ss-3", 10, "Çift", 250, { varyant_id: V40, birim_id: B.cf }), kal("sk-6", "ss-4", 10, "Çift", 250, { varyant_id: V40, birim_id: B.cf }),
    kal("sk-7", "ss-5", 10, "Çift", 250, { varyant_id: V40, birim_id: B.cf })] } })]);
  const i5 = await ihtiyac(KUL.ayir, "sk-5"), i6 = await ihtiyac(KUL.ayir, "sk-6");
  await tahsis(KUL.ayir, { istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: i5.d && i5.d.ihtiyac_id, depo_id: D.A, girilen_miktar: 4 }, { ihtiyac_id: i6.d && i6.d.ihtiyac_id, depo_id: D.A, girilen_miktar: 3 }] });
  const s5 = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-3", satirlar: [{ kalem_id: "sk-5", depo_id: D.A, girilen_miktar: 2 }] });
  await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-7", varyant_id: V40, birim_id: B.cf, kalem_miktar: 10 });
  const durumSp = async (sp) => satir(`select (select durum from siparisler where id = $1) durum, (select count(*)::int from siparis_kalemleri where siparis_id = $1) kalem,
    (select count(*)::int from stk2_sevk_satir s join stk2_hareket h on h.id = s.hareket_id where s.siparis_id = $1 and not h.iptal) sevk,
    (select coalesce(trim_scale(sum(b.miktar)), 0)::text from stk2_tahsis_bakiye b join stk2_ihtiyac i on i.id = b.ihtiyac_id join siparis_kalemleri k on k.id = i.sahip_id
       where i.sahip_tur = 'satis_kalem' and k.siparis_id = $1) ayrilan,
    (select count(*)::int from stk2_ihtiyac i join siparis_kalemleri k on k.id = i.sahip_id where i.sahip_tur = 'satis_kalem' and k.siparis_id = $1 and not i.iptal) acik_ihtiyac`, [sp]);
  const kapatRpc = (sp, sil) => oturum(KUL.yon, "select fis_bag_coz($1::jsonb) r", [JSON.stringify({ siparisId: sp, siparisNo: sp.toUpperCase(), sil })]);
  // a) Silme yolu (sil=true): üç siparişte de eşlemeli kalem silinemez → işlem bütünüyle durur; sipariş, kalem, sevk, ayırma aynen kalır.
  //    İstemci (087) rpc hatasında hiçbir yerel değişiklik yapmadan durur ("silinemedi — hiçbir değişiklik yapılmadı").
  for (const sp of ["ss-3", "ss-4", "ss-5"]) {
    const once = await durumSp(sp);
    const r = await kapatRpc(sp, true);
    const son = await durumSp(sp);
    yaz(`BİLGİ S5-14a ${sp}: önce ${JSON.stringify(once)} · sil=true ${sonuc(r).slice(0, 120)}`);
    ok(`S5-14a ${sp}: silme yolu reddedilir (M2119 eşlemeli kalem / M2528 ayrılmış mal), hiçbir şey değişmez`, /^ret M(2119|2528)/.test(sonuc(r)) && JSON.stringify(once) === JSON.stringify(son), sonuc(r).slice(0, 120));
  }
  // b) İptal yolu (sil=false): ayrılmış mal varken iptal durur (M2528); ss-3'te sevk edilmiş 2 + ayrılmış 2 var.
  const r14b = await kapatRpc("ss-3", false);
  ok("S5-14b ayrılmış malı olan sipariş iptal edilemez (M2528) — sipariş ve ayırma aynen", sonuc(r14b).startsWith("ret M2528")
    && (await durumSp("ss-3")).durum === "Onaylandı" && (await durumSp("ss-3")).ayrilan === "2", sonuc(r14b).slice(0, 160));
  // Doğrudan güncelleme yolu (sunucu rolü — kullanıcıya KR006 kapalı; tetik yine çalışır).
  const r14b2 = await c.query("update siparisler set durum = 'İptal' where id = 'ss-4'").then(() => "kabul", (e) => `ret ${e.code}`);
  ok("S5-14b2 doğrudan durum güncellemesi de M2528'e takılır", r14b2 === "ret M2528", r14b2);
  // c) ÇÖZ ile bırakınca iptal geçer: açık ihtiyaç kapanır, sevk satırı ve faturalanabilir miktar yerinde kalır.
  const cz = await tahsis(KUL.ayir, { istek: ist("coz"), tur: "COZ", satirlar: [{ ihtiyac_id: i5.d && i5.d.ihtiyac_id, depo_id: D.A, girilen_miktar: 2 }] });
  const r14c = await kapatRpc("ss-3", false);
  const d14c = await durumSp("ss-3");
  const fb14c = await satir("select count(*)::int n, coalesce(trim_scale(sum(faturalanabilir)), 0)::text fb from stk2_sevk_satir_v where siparis_id = 'ss-3' and gecerli");
  ok("S5-14c ÇÖZ sonrası iptal geçer: durum İptal, ihtiyaç kapalı, ayrılan 0, sevk satırı 1 (faturalanabilir 2)", sonuc(cz) === "kabul" && sonuc(r14c) === "kabul"
    && d14c.durum === "İptal" && d14c.acik_ihtiyac === 0 && d14c.ayrilan === "0" && d14c.sevk === 1 && fb14c.n === 1 && fb14c.fb === "2",
    `${sonuc(cz)} · ${sonuc(r14c)} · ${JSON.stringify(d14c)} · ${JSON.stringify(fb14c)}`);
  // d) İptal edilmiş siparişte yeni ihtiyaç / eşleme / sevk açılmaz.
  const d1 = await ihtiyac(KUL.ayir, "sk-5");
  const d2 = await esle(KUL.sevk, { istek: ist("e"), kalem_id: "sk-5", varyant_id: V40, birim_id: B.cf, kalem_miktar: 10 });
  const d3 = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: "ss-3", satirlar: [{ kalem_id: "sk-5", depo_id: D.A, girilen_miktar: 1 }] });
  ok("S5-14d iptal edilmiş siparişte ihtiyaç / eşleme / sevk reddedilir (M2520)", [d1, d2, d3].every((x) => sonuc(x).startsWith("ret M2520")),
    [d1, d2, d3].map((x) => sonuc(x).slice(0, 60)).join(" | "));
  // e) Ayrılmıştan düşmüş sevk, sipariş iptalinden sonra geri alınamaz (M2529) — ayırma kapalı ihtiyaca dönmesin.
  const g14 = await geri(KUL.sevkyon, s5.d && s5.d.fis_id);
  ok("S5-14e ayrılmıştan düşen sevk, iptal edilmiş siparişte geri alınamaz (M2529)", sonuc(g14).startsWith("ret M2529"), sonuc(g14).slice(0, 160));
  // f) Ayırması olmayan, yalnız eşlemeli sipariş (ss-5) iptal edilir; eşleme kalır (kalem silinmez), ihtiyaç yoktu.
  const r14f = await kapatRpc("ss-5", false);
  ok("S5-14f ayırmasız sipariş iptal edilir", sonuc(r14f) === "kabul" && (await durumSp("ss-5")).durum === "İptal", sonuc(r14f));

  // ── S5-13 okuma izni (kullanıcı, 17 Aralık): müşteri / adres / miktar iş verisi; yalnız oturum açmış olmak yetmez ──
  const oku = async (e) => {
    const say = {};
    // Her satır BÜTÜN sütunlarıyla (to_jsonb) okunur: yalnız count(*) görünümdeki işlev sütunlarını hiç hesaplamaz — girişli kullanıcının
    // çalıştırma izni olmayan iç işlev (stk2_s3_kalan / stk2_a2_kalem_iz) bu yüzden gözden kaçmıştı (a5-ekran E-2'de 42501 göründü).
    for (const v of ["stk2_sevk_v", "stk2_sevk_satir_v", "stk2_satis_kalem_v", "stk2_sevk", "stk2_sevk_satir", "stk2_ihtiyac_v"]) {
      const x = await oturum(e, `select count(*)::int n from (select to_jsonb(v) j from ${v} v) x where j is not null`); say[v] = x.ok ? x.d : sonuc(x);
    }
    return say;
  };
  const okuSevk = await oku(KUL.sevk), okuDar = await oku(KUL.dar), okuMuh = await oku(KUL.muh);
  ok("S5-13a sevk izni olan kullanıcı sevk listesi ve satırlarını okur (görünümler oturumla çalışır)", Object.values(okuSevk).every((v) => typeof v === "number" && v > 0), JSON.stringify(okuSevk));
  ok("S5-13b stok görüntüleme izni olan kullanıcı okur", Object.values(okuDar).every((v) => typeof v === "number" && v > 0), JSON.stringify(okuDar));
  const { stk2_ihtiyac_v: ihMuh, ...sevkMuh } = okuMuh;
  ok("S5-13c stok / sipariş görüntüleme ve sevk izni olmayan oturumlu kullanıcı (yalnız cari) hiçbir sevk satırı görmez", Object.values(sevkMuh).every((v) => v === 0), JSON.stringify(sevkMuh));
  ok("S5-13d A2 ihtiyaç görünümü (M5'in değiştirdiği) girişli kullanıcıya bütün sütunlarıyla okunur (A2 kuralı: oturumlara açık)", typeof ihMuh === "number", String(ihMuh));

  // ── S5-12 denetim ──
  const dv = (await c.query("select table_name from information_schema.columns where table_schema = 'public' and table_name like 'stk2%denetim_v' and column_name = 'sayi' order by 1")).rows.map((y) => y.table_name);
  const kirli = [];
  for (const v of dv) for (const y of (await c.query(`select kod, sayi from ${v} where sayi <> 0`)).rows) kirli.push(`${v}:${y.kod}=${y.sayi}`);
  const tumu = (await c.query("select table_name from information_schema.views where table_schema = 'public' and table_name like 'stk2%denetim_v' order by 1")).rows.map((y) => y.table_name);
  ok(`S5-12 denetim görünümleri temiz (${dv.length} sayaçlı görünüm: ${dv.join(", ")})`, kirli.length === 0 && dv.includes("stk2_a5_denetim_v"), kirli.join(" · ") || "hepsi 0");
  const sayacsiz = tumu.filter((v) => !dv.includes(v));
  if (sayacsiz.length) {
    const ayr = [];
    for (const v of sayacsiz) ayr.push(`${v}: ${await deger(`select count(*)::int from ${v}`)} satır`);
    yaz(`BİLGİ sayaç sütunu olmayan denetim görünümleri (satır sayısı; biçimleri farklı, bu sınamada yorumlanmadı): ${ayr.join(" · ")}`);
  }

  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, satirlar.join("\n").replaceAll(KOK, "<depo>") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
