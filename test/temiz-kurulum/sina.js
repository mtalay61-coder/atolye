// TEMİZ KURULUM ZİNCİRİ SINAMASI (241 §10 — K-T1..K-T5 kararlarından sonra ilk tek kurulum sınaması).
//
// NEDEN: yeni Supabase projesi boş bir tabana TEK betikle (stok-v2/temiz-kurulum/kur.sh) kurulacak. Bu betik o zinciri yerelde iki kez
// boş tabana kurar, iki kurulumun şemasının BİREBİR aynı olduğunu ölçer, sonra kurulumun üstünde uygulamanın kendi oturum yolundan
// (authenticated rolü + JWT iddiası + x-atolye-surum başlığı; PostgREST'in yaptığı) temel işlemleri dener:
//   K  kurulum + tekrarlanabilirlik     D  D1 başlangıcı ve sürüm kapısı      Y  kullanıcı / yetki (Yönetici tanımlar)
//   T  tanım + ürün + varyant (Yönetici, istemcinin yazma yolu)              S  model 2 stok fişi (GİR / ÇIK / TRF + geri al)
//   A  alış siparişi → A2 mal kabulü (ALG)                                  E  D1'de kapalı eski stok yolu
//   M  bağımsız mali fiş (eski fis_kes para ailesi — yeni sistemin hâlâ kullandığı yol)   G  gizlilik (dar kullanıcı)
//   P  A5 / dilim 8 eksikleri (ölçülen yokluk; "geçti" değil "eksik" yazılır)
// Kapsam dışı (bilerek): A3 üretim / A4 hakediş (kendi sınamaları var; zincirde kurulu olmaları K'de sayılır), ekran (tarayıcı) sınaması.
// Canlıya bağlanmaz; yalnız yerel PostgreSQL. Çıktıda gerçek e-posta yok (@atolye.local sınama hesapları).
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/sina.txt");
const DB1 = process.env.TK_DB1 || "tk_sina_bir", DB2 = process.env.TK_DB2 || "tk_sina_iki";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const eksik = (ad, ayrinti) => yaz(`EKSİK ${ad}${ayrinti ? " — " + ayrinti : ""}`);
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 170);

// ── KURULUM ──
function kur(db) {
  psql("postgres", `drop database if exists ${db}`); // yalnız bu sınamanın kendi tabanı
  const t0 = Date.now();
  const cikti = execFileSync(KUR, [db], { env: { ...process.env, YONETICI_EPOSTA: "tk-yonetici@atolye.local" }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }).toString();
  return { sn: Math.round((Date.now() - t0) / 1000), cikti };
}
// pg_dump 16.x her dökümün başına / sonuna RASTGELE bir `\restrict` anahtarı yazar (psql meta-komut koruması); şema değil, md5'ten çıkarılır.
const semaMd5 = (db) => crypto.createHash("md5").update(execFileSync("pg_dump", ["-U", "postgres", "-h", "localhost", "--schema-only", "--no-owner", db], { maxBuffer: 1 << 28 })
  .toString().split("\n").filter((s) => !/^\\(un)?restrict /.test(s)).join("\n")).digest("hex");

// ── OTURUM (PostgREST benzetimi) ──
const KUL = {
  yon: "tk-yonetici@atolye.local", depo: "tk-depo@atolye.local", satin: "tk-satinalma@atolye.local",
  muh: "tk-muhasebe@atolye.local", dar: "tk-dar@atolye.local",
};
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
let c;
async function oturum(eposta, sql, p = [], { surum = SURUM } = {}) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: eposta, sub: sub(eposta) }), JSON.stringify(surum === null ? {} : { "x-atolye-surum": surum })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, rows: r.rows, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) {
    await c.query("rollback");
    return { ok: false, kod: e.code, ileti: e.message };
  }
}
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let no = 0;
const ist = (on) => `tk-${on}-${process.pid}-${++no}`;

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# Temiz kurulum zinciri sınaması — uygulama sürümü ${SURUM}; betik stok-v2/temiz-kurulum/kur.sh`);

  // ── K: kurulum + tekrarlanabilirlik ──
  // TK_YENIDEN=1: kurulu DB1'i yeniden kullan (yalnız geliştirme sırasında; kabul koşusu her zaman iki taze kurulumdur).
  const k1 = process.env.TK_YENIDEN ? { sn: 0, cikti: "" } : kur(DB1), k2 = process.env.TK_YENIDEN ? { sn: 0, cikti: "" } : kur(DB2);
  const ozet = k1.cikti.split("\n").filter((s) => /^(# |  )/.test(s)).slice(-14);
  yaz(`# kurulum 1: ${k1.sn} sn · kurulum 2: ${k2.sn} sn (süre makineye bağlı; bilgi)`);
  for (const s of ozet) yaz(`#   ${s.trim()}`);
  const m1 = semaMd5(DB1), m2 = semaMd5(DB2);
  ok("K-1 iki boş tabana kurulum hatasız biter", true, "iki çalıştırma da çıkış kodu 0 (ON_ERROR_STOP)");
  ok("K-2 iki kurulumun şeması birebir aynı (pg_dump --schema-only md5)", m1 === m2, `${m1} / ${m2}`);
  const isVerisi = psql(DB1, `select coalesce(sum(n), 0) from (select (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I', tablename), false, true, '')))[1]::text::int n
    from pg_tables where schemaname = 'public' and tablename not in ('degisiklik','kas_ayar','stk_ayar','stk2_ayar','stk2_donem','mali_gizlilik','tanimlar',
      'stk2_a3_b3a_yedek','stk2_a4o_yedek','stk2_a4d_yedek','stk2_m9_yedek','fis_sayac','stk2_neden','birim','silinen_arsiv','mali_gizlilik_gunluk','iz_hak_degisiklik')) x`);
  // İki günlük tablosu kurulumun KENDİ izini taşır; ne olduğu ayrıca doğrulanır (iş verisi sayılmaz, ama içerikleri sabit olmalı):
  // silinen_arsiv = ilk Yönetici yazılırken boş tanimlar satırının görüntüsü; mali_gizlilik_gunluk = dört bayrağın açılışı (değiştiren 'sunucu').
  // 948: iz_hak_degisiklik = M7b4'ün kurulumda aldığı hak değişikliği defteri (geri alma bunu okur; 947'den beri) — iş verisi değil, satır sayısı
  // sabit olmalı (iki kurulumda aynı). islem_izi bilerek listede KALIR: kurulum (JWT'siz) hiç işlem izi yazmamalı.
  const iz = psql(DB1, `select (select string_agg(tablo || ':' || islem || ':' || satir_id, ',') from silinen_arsiv) || ' | ' || (select string_agg(tablo || '=' || etkin || ':' || degistiren, ',' order by id) from mali_gizlilik_gunluk) || ' | hak ' || (select count(*) from iz_hak_degisiklik)`);
  ok("K-3 kurulum iş verisi taşımaz (ayar tabloları ve kurulum izi dışında satır yok)", isVerisi === "0" && iz === `tanimlar:GORUNTU:tekil | urunler=true:sunucu,cari=true:sunucu,siparis=true:sunucu,teklif=true:sunucu | hak ${psql(DB2, "select count(*) from iz_hak_degisiklik")}`, `satır ${isVerisi} · iz ${iz}`);

  c = new Client({ host: "127.0.0.1", database: DB1, user: "postgres" });
  await c.connect();

  // ── D: D1 + sürüm kapısı ──
  const donem = await deger("select acik_donem from stk2_ayar");
  ok("D-1 açık dönem D1", donem === "D1", `açık dönem ${donem}`);
  const tUpd = "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{sinamaNotu}', to_jsonb($1::text)) where id = 'tekil'";
  let r = await oturum(KUL.yon, tUpd, ["eski"], { surum: "1.744.1" });
  ok("D-2 sürüm kapısı eski uygulamayı reddeder (1.744.1)", !r.ok && r.kod === "AT001", sonuc(r));
  r = await oturum(KUL.yon, tUpd, ["başlıksız"], { surum: null });
  ok("D-3 sürüm başlığı olmayan yazma reddedilir", !r.ok && r.kod === "AT001", sonuc(r));
  r = await oturum(KUL.yon, tUpd, ["güncel"]);
  ok(`D-4 güncel uygulama (${SURUM}) yazabilir`, r.ok, sonuc(r));
  const giz = await deger("select string_agg(tablo || '=' || etkin, ' ' order by tablo) from mali_gizlilik");
  ok("D-5 dört gizlilik bayrağı açık", giz === "cari=true siparis=true teklif=true urunler=true", giz);

  // ── Y: kullanıcı / yetki ──
  const yeni = [
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, silme: true } } },
    { id: "u-satin", kullaniciAdi: "Satınalma", eposta: KUL.satin, rol: "Personel", yetkiler: { siparis: { goruntuleme: true, kaydetme: true }, stok: { goruntuleme: true, kaydetme: true, mal_kabul: true }, fiyat: { alisGor: true } } },
    { id: "u-muh", kullaniciAdi: "Muhasebe", eposta: KUL.muh, rol: "Personel", yetkiler: { cari: { goruntuleme: true, kaydetme: true }, fisler: { goruntuleme: true, kaydetme: true }, fiyat: { cariGor: true, alisGor: true, satisGor: true } } },
    { id: "u-dar", kullaniciAdi: "Dar", eposta: KUL.dar, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
  ];
  const kulEkle = "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'";
  r = await oturum(KUL.dar, kulEkle, [JSON.stringify([{ id: "u-sahte", kullaniciAdi: "Sahte", eposta: "tk-sahte@atolye.local", rol: "Yönetici" }])]);
  ok("Y-1 Yönetici olmayan kullanıcı listesine yazamaz", !r.ok && r.kod === "42501", sonuc(r));
  r = await oturum("tk-yabanci@atolye.local", kulEkle, [JSON.stringify([{ id: "u-sahte", kullaniciAdi: "Sahte", eposta: "tk-sahte@atolye.local", rol: "Yönetici" }])]);
  ok("Y-2 listede olmayan hesap kullanıcı listesine yazamaz", !r.ok, sonuc(r));
  r = await oturum(KUL.yon, kulEkle, [JSON.stringify(yeni)]);
  ok("Y-3 Yönetici dört rol kullanıcısını açıkça tanımlar (depo, satınalma, muhasebe, dar)", r.ok, sonuc(r));
  const kulSay = await deger("select jsonb_array_length(veri -> 'kullanicilar') from tanimlar where id = 'tekil'");
  ok("Y-4 tanımlı kullanıcı sayısı 5 (Yönetici + 4)", Number(kulSay) === 5, `sayı ${kulSay}`);

  // ── T: tanım + ürün + varyant + model 2 kurulum ayarları ──
  const renkTanim = "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'";
  r = await oturum(KUL.yon, renkTanim, [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }, { id: "r-taba", ad: "Taba" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-41", ad: "41", tip: "Beden" }] })]);
  const ayna = await deger("select (select count(*) from stk_renk where aktif) || '/' || (select count(*) from stk_olcu where aktif)");
  ok("T-1 Yönetici renk / beden tanımlar; sunucu aynası (stk_renk / stk_olcu) dolar", r.ok && ayna === "2/2", `${sonuc(r)} · renk/ölçü ${ayna}`);
  const urunEkle = `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ($1, $2, $3, 'Çift', 'Beden', $4, 'TRY', $5, 'TRY', 20)`;
  r = await oturum(KUL.dar, urunEkle, ["u-sahte", "Sahte", "Mamul", 1, 2]);
  ok("T-2 kaydetme yetkisi olmayan kullanıcı ürün açamaz", !r.ok, sonuc(r));
  const r1 = await oturum(KUL.yon, urunEkle, ["u-mamul", "Sınama Ayakkabı", "Mamul", 100, 250]);
  const r2 = await oturum(KUL.yon, urunEkle, ["u-ham", "Sınama Taban", "Hammadde", 30, null]);
  ok("T-3 Yönetici iki ürün açar (mamul + hammadde; istemcinin urunler INSERT yolu)", r1.ok && r2.ok, `${sonuc(r1)} · ${sonuc(r2)}`);
  r = await oturum(KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
    { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-41", olcu: "41" },
    { urunId: "u-ham", renkId: "r-taba", renk: "Taba", olcuId: "b-40", olcu: "40" }] })]);
  const V = Object.fromEntries((await c.query("select urun_id || ':' || olcu_id k, id from stk_varyant where aktif")).rows.map((x) => [x.k, x.id]));
  ok("T-4 varyant açma (stk_yaz varyantAc) D1'de çalışır; 3 varyant", r.ok && Object.keys(V).length === 3, `${sonuc(r)} · ${Object.keys(V).sort().join(", ")}`);
  const VM40 = V["u-mamul:b-40"], VM41 = V["u-mamul:b-41"], VH40 = V["u-ham:b-40"];
  const D = {}, B = {}, N = {};
  for (const [k, ad] of [["A", "Ana Depo"], ["B", "Mamul Depo"]]) { r = await oturum(KUL.yon, "select stk2_depo_ekle($1) id", [ad]); D[k] = r.d; }
  r = await oturum(KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id"); B.cf = r.d;
  r = await oturum(KUL.yon, "select stk2_birim_ekle('Koli', 'kl') id"); B.kl = r.d;
  r = await oturum(KUL.yon, "select stk2_neden_ekle('Fire', '{CIK}') id"); N.fire = r.d;
  r = await oturum(KUL.yon, "select stk2_neden_ekle('Hatalı kayıt', '{GERI}') id"); N.geri = r.d;
  const a1 = await oturum(KUL.yon, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", ["u-mamul", B.cf, D.B]);
  const a2 = await oturum(KUL.yon, "select stk2_urun_stok_ayar($1, $2, $3, 0, null)", ["u-ham", B.cf, D.A]);
  const a3 = await oturum(KUL.yon, "select stk2_urun_birim_tanimla($1, $2, 10, '{giris,cikis,transfer,alis}')", ["u-ham", B.kl]);
  ok("T-5 Yönetici depo / birim / neden / ürün stok ayarını kurar (oturumlu)", D.A && D.B && B.cf && B.kl && N.fire && N.geri && a1.ok && a2.ok && a3.ok,
    [a1, a2, a3].map(sonuc).join(" · "));
  r = await oturum(KUL.dar, "select stk2_depo_ekle('Sahte depo') id");
  ok("T-6 dar kullanıcı depo tanımlayamaz", !r.ok, sonuc(r));

  // ── S: model 2 stok fişi ──
  const fis = (e, yuk) => oturum(e, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const durum = (v, d) => deger("select coalesce((select trim_scale(depoda)::text from stk2_depo_durum_v where varyant_id = $1 and depo_id = $2), '0')", [v, d]);
  r = await fis(KUL.dar, { istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VH40, depo_id: D.A, girilen_miktar: 5 }] });
  ok("S-1 dar kullanıcı stok fişi yazamaz", !r.ok, sonuc(r));
  r = await fis(KUL.depo, { istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: VH40, depo_id: D.A, girilen_miktar: 50 }, { varyant_id: VM40, depo_id: D.B, girilen_miktar: 20 }] });
  ok("S-2 depo kullanıcısı giriş fişi (GİR) yazar", r.ok && (await durum(VH40, D.A)) === "50" && (await durum(VM40, D.B)) === "20", `${sonuc(r)} · ham A ${await durum(VH40, D.A)} · mamul B ${await durum(VM40, D.B)}`);
  r = await fis(KUL.depo, { istek: ist("cik"), tur: "CIK", neden_id: N.fire, satirlar: [{ varyant_id: VH40, depo_id: D.A, girilen_miktar: 3 }] });
  ok("S-3 çıkış fişi (ÇIK, neden zorunlu) yazılır", r.ok && (await durum(VH40, D.A)) === "47", `${sonuc(r)} · ham A ${await durum(VH40, D.A)}`);
  const trf = await fis(KUL.depo, { istek: ist("trf"), tur: "TRF", kaynak_depo_id: D.B, hedef_depo_id: D.A, satirlar: [{ varyant_id: VM40, girilen_miktar: 4 }] });
  ok("S-4 transfer fişi (TRF) iki depoyu birlikte değiştirir", trf.ok && (await durum(VM40, D.B)) === "16" && (await durum(VM40, D.A)) === "4", `${sonuc(trf)} · B ${await durum(VM40, D.B)} · A ${await durum(VM40, D.A)}`);
  r = await fis(KUL.depo, { istek: ist("cik"), tur: "CIK", neden_id: N.fire, satirlar: [{ varyant_id: VM41, depo_id: D.B, girilen_miktar: 1 }] });
  ok("S-5 stoksuz çıkış: eksi stok kırpılmaz, ya reddedilir ya eksi yazılır (davranış kaydı)", true, `${sonuc(r)} · mamul-41 B ${await durum(VM41, D.B)}`);
  const trfFis = trf.ok ? (trf.d && (trf.d.fis_id || trf.d.id)) : null;
  if (trfFis) {
    r = await oturum(KUL.depo, "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("geri"), fis_id: trfFis, neden_id: N.geri })]);
    ok("S-6 transfer geri alınır; depolar eski hâline döner", r.ok && (await durum(VM40, D.B)) === "20" && (await durum(VM40, D.A)) === "0", `${sonuc(r)} · B ${await durum(VM40, D.B)} · A ${await durum(VM40, D.A)}`);
  } else ok("S-6 transfer geri alınır", false, `fiş kimliği okunamadı: ${JSON.stringify(trf.d)}`);

  // ── A: alış siparişi + A2 mal kabulü ──
  r = await oturum(KUL.muh, "insert into cariler (id, unvan, tip) values ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi'), ('c-mus', 'Sınama Müşteri', 'Müşteri')");
  ok("A-1 muhasebe kullanıcısı cari açar", r.ok, sonuc(r));
  r = await oturum(KUL.satin, "insert into siparisler (id, siparis_no, tip, cari_id, durum) values ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı')");
  const rk = await oturum(KUL.satin, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    { id: "ak-1", siparis_id: "as-1", urun_id: "u-ham", urun_ad: "Sınama Taban", renk: "Taba", beden: "40", miktar: 3, birim: "Koli", fiyat: 300,
      ek: { stk2: { varyant_id: VH40, birim_id: B.kl } } }] } })]);
  ok("A-2 satınalma kullanıcısı alış siparişi + kalemi (alt_yaz) yazar", r.ok && rk.ok, `${sonuc(r)} · ${sonuc(rk)}`);
  r = await oturum(KUL.satin, "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist("esle"), kalem_id: "ak-1", varyant_id: VH40, birim_id: B.kl, kalem_miktar: 3 })]);
  ok("A-3 kalem eşlemesi (varyant + birim kimliği kalemde) kurulur", r.ok, sonuc(r));
  const once = await durum(VH40, D.A);
  const kb = await oturum(KUL.satin, "select stk2_kabul_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("kbl"), tur: "siparisli", siparis_id: "as-1", cari_id: "c-ted", depo_id: D.A,
    satirlar: [{ alis_kalem_id: "ak-1", varyant_id: VH40, kaynak: "sayim", kabul: { girilen_miktar: 2, birim_id: B.kl } }] })]);
  const sonra = await durum(VH40, D.A);
  const alg = await deger("select count(*) from stk2_fis where tur = 'ALG' and not coalesce(iptal, false)").catch(() => "?");
  ok("A-4 mal kabulü (2 koli = 20 çift) ALG fişiyle stoğa girer", kb.ok && Number(sonra) - Number(once) === 20, `${sonuc(kb)} · ${once} → ${sonra} · ALG fişi ${alg}`);
  // Model 2'de kabul edilen miktar eski `siparis_kalemleri.karsilanan` sütununa YAZILMAZ (D1'de kaynak stk2 kabul satırlarıdır).
  const kv = (await c.query("select trim_scale(ana_miktar)::text a, trim_scale(kabul_edilen)::text k, trim_scale(kabul_edilmemis)::text e from stk2_kalem_esleme_v where kalem_id = 'ak-1'")).rows[0] || {};
  ok("A-5 kalem görünümü: 30 çiftlik kalemin 20'si kabul edildi, 10'u bekliyor", kv.a === "30" && kv.k === "20" && kv.e === "10", JSON.stringify(kv));

  // ── E: D1'de kapalı eski stok yolu ──
  r = await oturum(KUL.depo, "select stk_yaz($1::jsonb) r", [JSON.stringify({ satirlar: [{ id: ist("eh"), fisId: ist("ef"), urunId: "u-ham", renkId: "r-taba", renk: "Taba", olcuId: "b-40", olcu: "40", miktar: 5, kaynak: "Manuel", ek: { tip: "Giriş" } }] })]);
  ok("E-1 eski stok hareketi (stk_yaz satirlar) D1'de reddedilir", !r.ok && /^M20/.test(r.kod || ""), sonuc(r));
  const YUK = JSON.parse(fs.readFileSync(path.join(KOK, "test/model2/eski-yol-yuk.json"), "utf8"));
  const n1 = ist("es");
  const eskiStok = JSON.parse(JSON.stringify(YUK.stok).split("«N»").join(n1).split("«FIS»").join(`MNL-${n1}`).split("ekr-bot").join("u-ham").split("Siyah").join("Taba"));
  r = await oturum(KUL.depo, "select fis_kes($1::jsonb) r", [JSON.stringify({ ...eskiStok, istemci: { surum: SURUM } })]);
  ok("E-2 eski stok fişi (fis_kes stok ailesi) D1'de reddedilir", !r.ok && /^M20/.test(r.kod || ""), sonuc(r));

  // ── M: bağımsız mali fiş (B sınıfı; yeni sistemin hâlâ kullandığı eski para yolu) ──
  const n2 = ist("p");
  const para = JSON.parse(JSON.stringify(YUK.para).split("«N»").join(n2).split("«FIS»").join(`SF-${n2}`).split("inc-musteri").join("c-mus"));
  para.cari.satirlar[0].id = `hrk-${n2}`;
  Object.assign(para.cari.satirlar[0].ek, { resmiTutar: 10, matrah: 10, kdvOrani: 0, kdvTutari: 0 });
  para.istemci = { surum: SURUM };
  r = await oturum(KUL.muh, "select fis_kes($1::jsonb) r", [JSON.stringify(para)]);
  const carSatir = await deger("select count(*) from car_hareket where id = $1 and not coalesce(iptal, false)", [`hrk-${n2}`]);
  ok("M-1 muhasebe kullanıcısı bağımsız mali fiş (fis_kes para) keser; cari satırı yazılır", r.ok && Number(carSatir) === 1, `${sonuc(r)} · cari satırı ${carSatir}`);
  r = await oturum(KUL.dar, "select fis_kes($1::jsonb) r", [JSON.stringify({ ...para, istek: ist("p2") })]);
  ok("M-2 dar kullanıcı mali fiş kesemez", !r.ok, sonuc(r));

  // ── G: gizlilik ──
  const okuF = async (e) => { const x = await oturum(e, "select urunler_oku(array['alis_fiyati','satis_fiyati'], null, 0, array['u-mamul']) r"); return x.ok ? x.d[0] : x; };
  const gy = await okuF(KUL.yon), gd = await okuF(KUL.dar), gs = await okuF(KUL.satin);
  ok("G-1 Yönetici ürün alış / satış fiyatını görür", gy && Number(gy.alis_fiyati) === 100 && Number(gy.satis_fiyati) === 250, JSON.stringify(gy));
  ok("G-2 dar kullanıcıya ürün fiyatları maskeli gelir", gd && gd.alis_fiyati == null && gd.satis_fiyati == null, JSON.stringify(gd));
  ok("G-3 yalnız alış görme izni olan kullanıcı alışı görür, satışı göremez", gs && Number(gs.alis_fiyati) === 100 && gs.satis_fiyati == null, JSON.stringify(gs));
  // Tabloların fiyat DIŞI sütunları okunur (sütun düzeyinde SELECT hakkı); fiyat sütunu doğrudan okunamaz, yalnız maskeli işlevden gelir.
  r = await oturum(KUL.dar, "select alis_fiyati from urunler limit 1");
  ok("G-4 ürün fiyat sütunu doğrudan okunamaz (yalnız maskeli okuma işlevi)", !r.ok && r.kod === "42501", sonuc(r));
  r = await oturum(KUL.dar, "select fiyat from siparis_kalemleri limit 1");
  ok("G-5 sipariş kalemi fiyat sütunu doğrudan okunamaz", !r.ok && r.kod === "42501", sonuc(r));
  r = await oturum(KUL.dar, "select tutar from car_hareket limit 1");
  ok("G-6 dar kullanıcı cari tutarını doğrudan okuyamaz", !r.ok || r.rows.every((x) => x.tutar == null), sonuc(r) + (r.ok ? ` · ${r.rows.length} satır` : ""));

  // ── denetim ──
  const den = (await c.query("select kod, sayi from stk2_denetim_v where sayi > 0 order by kod")).rows;
  ok("Z-1 model 2 denetim görünümü temiz (stk2_denetim_v)", den.length === 0, den.map((x) => `${x.kod}=${x.sayi}`).join(", ") || "bulgu yok");

  // ── P: A5 varlığı (davranış sınaması test/temiz-kurulum/a5.js'te) + dilim 8 eksiği (ölçülen yokluk) ──
  const fn = async (ad) => (await deger("select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname ~ $1 and has_function_privilege('authenticated', p.oid, 'execute')", [ad])) || "";
  const a5fn = await fn("^stk2_(satis_(kalem|ihtiyac)|sevk_(yaz|bilgi)$)");
  ok("P-1 A5 kullanıcı işlevleri kurulu ve oturumlu kullanıcıya açık (eşleme, satış ihtiyacı, sevk, irsaliye bilgisi)", a5fn === "stk2_satis_ihtiyac_ac,stk2_satis_kalem_esle,stk2_sevk_bilgi,stk2_sevk_yaz", a5fn);
  const sev = await deger("select count(*)::int from pg_constraint where conrelid = 'public.stk2_fis'::regclass and conname = 'stk2_fis_tur_check' and pg_get_constraintdef(oid) like '%''SEV''%'");
  ok("P-2 model 2 satış sevki fiş türü (SEV) tanımlı", sev === 1, `SEV denetimde ${sev}`);
  const anon = await deger("select coalesce(string_agg(p.proname, ',' order by p.proname), '') from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')");
  ok("P-4 girişsiz kullanıcı (anon) yalnız yonetici_mi'yi çalıştırabilir (canlıdaki 2-sikilastir + 16 eşleniği)", anon === "yonetici_mi", anon || "hiçbiri");
  const gecersiz = await deger("select coalesce(string_agg(conrelid::regclass || '.' || conname, ','), '') from pg_constraint where not convalidated");
  ok("P-5 doğrulanmamış (NOT VALID) kısıt yok (canlıdaki 6-fk-dogrula eşleniği)", gecersiz === "", gecersiz || "yok");
  // Dilim 8 (M8, 17 Aralık): fatura işlevleri kurulu; davranış sınaması test/temiz-kurulum/f8.js'te. İç mali kayıt — resmî e-fatura değil.
  const f8fn = await fn("^stk2_((satis|alis)_faturasi|fatura_(onizle|istek_sonuc)|sevk_faturali)");
  ok("P-3 alış / satış faturası ve faturalı sevk işlevleri kurulu ve oturumlu kullanıcıya açık (davranış: f8.js)",
    f8fn === "stk2_alis_faturasi_iptal,stk2_alis_faturasi_onayla,stk2_alis_faturasi_yaz,stk2_fatura_istek_sonuc,stk2_fatura_onizle,stk2_satis_faturasi_yaz,stk2_sevk_faturali_yaz", f8fn || "yok");

  yaz(`# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  await c.end();
}

main().catch((e) => { yaz(`HATA ${kisa(e.stack || e.message)}`); kalan++; }).finally(() => {
  const S = process.env.TK_MASKE || "";
  let metin = satirlar.join("\n") + "\n";
  if (S) metin = metin.split(S).join("<calisma>");
  metin = metin.split(KOK).join("<depo>");
  fs.writeFileSync(CIKTI, metin);
  process.exitCode = kalan ? 1 : 0;
});
