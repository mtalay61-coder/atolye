// E-7 / 5-K1 (237 §3.1, §4 5-K1 / 5-K4 / 5-K6 / 5-K8): MALİ YAZICILARIN SINIFI VE YOL DENETİMİ — temiz kurulum zinciri (kur.sh) üzerinde.
// Yalnız yerel: kendi tabanını (TK_S3_DB, varsayılan tk_s3y) siler ve kurar; TK_S3_SABLON=<db> verilirse o şablondan kopyalar (geliştirme
// koşusu; kabul koşusu taze kurulumdur). Çıktı: cikti/s3-yazicilar.txt (kullanıcılar @atolye.local).
//
// Ne ölçer (237 §2 sınıfları; YENİ kural yok — mevcut kararların uygulanışı):
//   K  katalog: car_hareket / kas_hareket / kas_cek / stk2_mali_fis(_satir) / stk2_fatura(_satir) / düzeltme / iade tablolarına YAZAN her işlev ve onu
//      (geçişli) çağıran her işlev bir sınıfa bağlı; listede olmayan yeni yazıcı = KALDI. İç işlevler uygulama kullanıcısına KAPALI; mali tablolarda
//      oturumlu / anon kullanıcının doğrudan yazma hakkı yok. Bağ kuralının tek girişi (`stk2_s3_bagla`) yalnız iç fatura yazıcısından çağrılır.
//   B  bağımsız mali işlem (para ailesi) D1'de KORUNUR: yetkili kullanıcıyla olumlu kabul + aynı istek tekrarında tek kayıt; `fis_kes_rez`
//      rezervasyonsuz para fişinde `fis_kes` ile aynı. `kas_yaz` kasa hesabı tanımı geçer; fişsiz kasa hareketi fiş defteri kuralıyla durur.
//   E  eski stok yolu D1'de REDDEDİLİR (stok ailesi M2003, mal taşıyan cari M2080, rezervasyon tüketimi para fişine bağlanamaz KR147) — ret
//      YETKİLİ kullanıcıyla ölçülür (42501 değil, kural kodu) ve işlemin hiçbir parçası (bağlı para fişi dahil) yazılmaz.
//   D  sonradan fatura (D1 satış → irsaliye, D2 alış → mal kabul): kaynak satır bağı (yok / geri alınmış / yön uyumsuz / başka cari) ve miktar
//      tekilliği (Σ faturalanan ≤ satır) — gerçek fatura yollarıyla; yeni stok hareketi yok, cari tek kez.
//   A  birlikte (faturalı sevk A1): tek işlem grubu, bağ "birlikte"; kural düzeyi (iç `stk2_s3_bagla`, sunucu sahibi oturumuyla, geri alınan
//      işlemde): B türü belge stoğa bağlanamaz (M2504), sonradan bağda grup verilmez / aynı işlemin satırına sonradan bağ yok (M2508), birlikte bağ
//      başka işlemin fişine kurulamaz (kapı).
// Kapanmış sınamalar (f8, e1, sina, dar-yetki) yeniden KOŞULMAZ; burada yalnız 5-K1'in sınıf ↔ yol eşlemesi ve o sınamaların ölçmediği bağ retleri var.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/s3-yazicilar.txt");
const DB = process.env.TK_S3_DB || "tk_s3y";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 170);

const KUL = {
  yon: "tk-yonetici@atolye.local", depo: "tk-depo@atolye.local", sevk: "tk-sevk@atolye.local", sevksil: "tk-sevk-sil@atolye.local",
  fs: "tk-fatura-satis@atolye.local", fa: "tk-fatura-alis@atolye.local", fo: "tk-fatura-onay@atolye.local", sevkfat: "tk-sevk-fatura@atolye.local",
  muh: "tk-muhasebe@atolye.local", dar: "tk-dar@atolye.local",
};
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const iddia = (e) => JSON.stringify({ role: "authenticated", email: e, sub: sub(e) });

let c;
async function oturum(eposta, sql, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [iddia(eposta), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, rows: r.rows, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) {
    await c.query("rollback");
    return { ok: false, kod: e.code, ileti: e.message };
  }
}
// Kural düzeyi: İÇ işlev sunucu sahibi (postgres) bağlantısında, kullanıcının kimlik iddiasıyla, HER ZAMAN geri alınan işlemde. `once` aynı işlemde
// önce çalışır (ör. aynı işlemde sevk yazıp sonra bağ denemek). Hiçbir şey kalıcı olmaz.
async function kural(eposta, sql, p = [], once = null) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [iddia(eposta), JSON.stringify({ "x-atolye-surum": SURUM })]);
    const o = once ? await once() : null;
    const r = await c.query(sql, p);
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null, once: o };
  } catch (e) {
    return { ok: false, kod: e.code, ileti: e.message };
  } finally {
    await c.query("rollback");
  }
}
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const ret = (r, kod) => !r.ok && (Array.isArray(kod) ? kod.includes(r.kod) : r.kod === kod);
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const satir = async (sql, p) => (await c.query(sql, p)).rows[0] || {};
let no = 0;
const ist = (on) => `s3-${on}-${process.pid}-${++no}`;
const n = (x) => (x === null || x === undefined ? null : String(Number(x)));

// ── 237 §2 sınıfları (kaynak: 237 §1–§2, 243 §6 K-8, 244 E-1, 229 A4; 5-K1) ──
// Sınıf kısaltmaları: A = birlikte (stok + mali tek işlem); A-eski = model 1 birlikte yolu (D1'de M2003 / M2080 ile kapalı);
// B = bağımsız mali (stoğa bağlanamaz); D = sonradan fatura (önceki işlemin satırına bağ); İ = iptal / geri alma (yeni mali kayıt doğurmaz,
// kaynağı geri alır); K54 = kesin faturanın düzeltme / iade belgesi (K-5-4: ayrı, kaynak faturaya bağlı belge); G = göç (yalnız kurulum / geçiş).
const ACIK = {
  car_yaz: "B-eski: cari satırı köprüsü (D1'de yeni satır KR009 ile kapalı; mal taşıyan satır M2080)",
  kas_yaz: "B: kasa hesabı / çek tanımı; kasa hareketi yalnız fişle (fiş defteri kuralı)",
  fis_kes: "A-eski (stok ailesi, D1 M2003 / M2080) + B (para ailesi: tahsilat, ödeme, virman, gider, ürünsüz alış / satış …)",
  fis_kes_rez: "fis_kes + üretim rezervasyon tüketimi (A-eski; rezervasyonsuz para fişinde B)",
  fis_yaz: "fis_kes'in eski adı (aynı sınıf)",
  fis_bag_coz: "İ: eski bağlı fiş bağını çözer",
  fis_iptal: "İ", fis_iptal_rez: "İ", fis_iptal_toplu: "İ", uretim_sil: "İ (üretimin fişlerini iptal eder)", uretim_plan_geri_al: "İ (plan fişlerini iptal eder)",
  // M10 (954) — eklendiğinde bu katalog yeniden koşulmamıştı; 7a koşusunda (955) yakalandı: siparişe bağlı planın üretimlerini `uretim_sil` ile
  // geri alır (yeni mali kayıt yok) → İ.
  siparis_uretim_plan_geri_al: "İ (sipariş planının üretimlerini uretim_sil ile geri alır)",
  // 7a (M11, 955): maaş tahakkuku — stoksuz MAŞ para fişi + cari satırı; tutarı sunucu ayrı tablodan koyar, ay / kişi anahtarıyla tekil → B.
  maas_tahakkuk_kes: "B: maaş tahakkuku (stoksuz MAŞ fişi; tutar sunucudan, ay / kişi anahtarı tekil)",
  stk2_sevk_faturali_yaz: "A1: sevk + satış faturası birlikte (bağ birlikte + grup kapısı)",
  stk2_satis_faturasi_yaz: "D1: satış faturası → önceki irsaliye satırları",
  stk2_alis_faturasi_yaz: "D2: alış faturası (bekleyen) → mal kabul satırları",
  stk2_alis_faturasi_onayla: "D2: bekleyen alış faturasının kesinleşmesi (cari bu adımda)",
  stk2_alis_faturasi_iptal: "İ: bekleyen alış faturası ve bağı",
  stk2_fatura_duzeltme_hazirla: "K54", stk2_fatura_duzeltme_onayla: "K54", stk2_fatura_duzeltme_iptal: "K54", stk2_fatura_iade_yaz: "K54 (fiziksel iade; cari yazmaz)",
  stk2_hakedis_onayla: "B: hakediş tahakkuku (stoksuz)", stk2_hakedis_duzeltme_kesinlestir: "B: hakediş düzeltmesi (stoksuz)",
};
const IC = {
  car_yaz__m7b1c: "car_yaz gövdesi", kas_yaz__m7b1fk: "kas_yaz gövdesi", fis_iptal__m7b1fk: "fis_iptal gövdesi", fis_tek_kes: "fis_kes gövdesi",
  car_goc: "G", car_gecis: "G", kas_goc: "G", kas_gecis: "G",
  stk2_a4d_fis_yaz: "B iç (hakediş düzeltme fişi)", stk2_a4o_fis_yaz: "B iç (hakediş onay fişi)",
  stk2_m8_cari_yaz: "A1 / D iç (fatura cari satırı)", stk2_m8_fatura_ic: "A1 / D iç (fatura + bağ)", stk2_m8_fatura_yaz: "A1 / D iç",
  stk2_m9_cari_yaz: "K54 iç", stk2_m9_iade_ic: "K54 iç", stk2_m9_hareket_koru: "K54 tetikleyici",
};
// Adları bir düzenli ifadede geçen ama YAZMAYAN işlev (dilim 6 kendi izli bağlam denetimi): ayrıca "gövdede yazma yok" diye doğrulanır.
const SAHTE = ["iz__kendi_izli_baglam"];
const MALI = ["car_hareket", "kas_hareket", "kas_cek", "stk2_mali_fis", "stk2_mali_fis_satir", "stk2_fatura", "stk2_fatura_satir", "stk2_fatura_duzeltme",
  "stk2_fatura_duzeltme_satir", "stk2_mali_duzeltme_fis", "stk2_fatura_iade"];

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# E-7 / 5-K1 mali yazıcı sınıfı ve yol denetimi — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh`);
  psql("postgres", `drop database if exists ${DB}`); // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_S3_SABLON) {
    psql("postgres", `create database ${DB} template ${process.env.TK_S3_SABLON}`);
    yaz(`# taban: şablon kopyası (geliştirme koşusu)`);
  } else {
    execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
    yaz(`# taban: taze kurulum (kur.sh)`);
  }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  let r, x;

  // ════════ K: KATALOG ════════
  const kat = (await c.query(`with recursive mt(t) as (select unnest($1::text[])),
    f as (select p.oid, p.proname ad, p.prosrc src, p.prorettype = 'trigger'::regtype tetik, has_function_privilege('authenticated', p.oid, 'execute') auth,
                 has_function_privilege('anon', p.oid, 'execute') anon
            from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'),
    dogrudan as (select f.oid, f.ad, string_agg(distinct mt.t, ',' order by mt.t) tablolar from f, mt
       where f.src ~* ('\\m(insert\\s+into|update|delete\\s+from)\\s+(public\\.)?' || mt.t || '\\M') group by f.oid, f.ad),
    yol(oid, ad, derinlik) as (select oid, ad, 0 from dogrudan
       union select f.oid, f.ad, y.derinlik + 1 from yol y join f on f.oid <> y.oid and not f.tetik and f.src ~ ('\\m' || y.ad || '\\s*\\(') where y.derinlik < 8)
    select distinct f.ad, f.auth, f.anon, f.tetik, coalesce(d.tablolar, '') dogrudan,
           f.src ~* '\\m(insert|update|delete)\\M' govde_yazar
      from yol y join f on f.oid = y.oid left join dogrudan d on d.oid = f.oid order by 1`, [MALI])).rows;
  const adlar = kat.map((y) => y.ad);
  const beklenen = [...Object.keys(ACIK), ...Object.keys(IC), ...SAHTE];
  const yeni = adlar.filter((a) => !beklenen.includes(a)), eksik = beklenen.filter((a) => !adlar.includes(a));
  ok(`K-1 mali tabloya yazan ya da yazanı (geçişli) çağıran ${adlar.length} işlevin hepsi sınıflı; sınıfsız yeni yazıcı yok, listede olup katalogda olmayan yok`,
    yeni.length === 0 && eksik.length === 0, `yeni: ${yeni.join(",") || "—"} · eksik: ${eksik.join(",") || "—"}`);
  const acikYanlis = kat.filter((y) => ACIK[y.ad] && (!y.auth || y.anon)).map((y) => y.ad);
  const icAcik = kat.filter((y) => IC[y.ad] && (y.auth || y.anon)).map((y) => y.ad);
  ok(`K-2 ${Object.keys(IC).length} iç yazıcı (gövde / göç / fatura içi / tetikleyici) oturumlu ve anon kullanıcıya KAPALI; ${Object.keys(ACIK).length} açık uç yalnız oturumlu kullanıcıya açık`,
    icAcik.length === 0 && acikYanlis.length === 0, `iç açık: ${icAcik.join(",") || "—"} · açık uç sorunlu: ${acikYanlis.join(",") || "—"}`);
  const sahte = kat.filter((y) => SAHTE.includes(y.ad));
  ok("K-3 sahte eşleşme (adları düzenli ifadede geçen bağlam denetimi) gövdesinde yazma yok", sahte.length === SAHTE.length && sahte.every((y) => !y.govde_yazar && !y.dogrudan),
    sahte.map((y) => `${y.ad}:${y.govde_yazar ? "YAZAR" : "yazmaz"}`).join(" · "));
  const hak = (await c.query(`select c.relname t, pr from pg_class c, unnest(array['INSERT','UPDATE','DELETE']) pr, unnest(array['authenticated','anon']) rl
      where c.relnamespace = 'public'::regnamespace and c.relname = any($1) and has_table_privilege(rl, c.oid, pr)`, [MALI])).rows;
  ok("K-4 mali tablolarda oturumlu / anon doğrudan yazma hakkı YOK (yazma yalnız işlevlerden)", hak.length === 0, hak.map((y) => `${y.t}:${y.pr}`).join(",") || "yok");
  // Bağ kuralının tek girişi: stk2_s3_bagla. Onu çağıranlar iç olmalı; grup kapısı yalnız oradan; B sınıfı yazıcıların çağrı ağacında bağ yok.
  const bagCagiran = (await c.query(`select p.proname, has_function_privilege('authenticated', p.oid, 'execute') auth from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.prosrc ~ 'stk2_s3_bagla\\s*\\(' and p.proname <> 'stk2_s3_bagla' order by 1`)).rows;
  const kapiCagiran = (await c.query(`select string_agg(proname, ',' order by proname) from pg_proc where pronamespace = 'public'::regnamespace
      and prosrc ~ 'stk2_mali_grup_kapi\\s*\\(' and proname <> 'stk2_mali_grup_kapi'`)).rows[0].string_agg;
  const bagAcik = (await c.query(`select proname from pg_proc where pronamespace = 'public'::regnamespace and proname in ('stk2_s3_bagla', 'stk2_mali_grup_kapi', 'stk2_s3_bag_coz', 'stk2_s3_bag_kesinlestir', 'stk2_s3_iade_bagla')
      and (has_function_privilege('authenticated', oid, 'execute') or has_function_privilege('anon', oid, 'execute'))`)).rows;
  ok("K-5 bağ kuralının tek girişi stk2_s3_bagla yalnız iç fatura yazıcısından çağrılır; grup kapısı yalnız bağdan; bağ işlevleri kullanıcıya kapalı",
    bagCagiran.length > 0 && bagCagiran.every((y) => !y.auth) && kapiCagiran === "stk2_s3_bagla" && bagAcik.length === 0,
    `çağıran ${bagCagiran.map((y) => y.proname + (y.auth ? "(AÇIK)" : "")).join(",")} · kapı ${kapiCagiran} · açık bağ işlevi ${bagAcik.length}`);
  // B sınıfı (hakediş, para) yazıcılarının geçişli çağrı ağacında stk2_s3_bagla yok (bağ kuramazlar — 5-K6'nın statik yarısı).
  const bAgac = (await c.query(`with recursive a(ad, kok) as (select unnest($1::text[]) collate "C", unnest($1::text[])
      union select (q.proname::text) collate "C", a.kok from a join pg_proc p on p.proname = a.ad and p.pronamespace = 'public'::regnamespace
        join pg_proc q on q.pronamespace = 'public'::regnamespace and q.prokind = 'f' and p.prosrc ~ ('\\m' || q.proname || '\\s*\\(') and q.proname <> a.ad)
    select kok, bool_or(ad = 'stk2_s3_bagla') bag from a group by kok order by kok`, [["stk2_hakedis_onayla", "stk2_hakedis_duzeltme_kesinlestir", "kas_yaz", "fis_kes", "car_yaz", "maas_tahakkuk_kes"]])).rows;
  ok("K-6 B sınıfı yazıcıların (hakediş onay / düzeltme, kas_yaz, fis_kes, car_yaz, maaş tahakkuku) çağrı ağacında stok bağı (stk2_s3_bagla) YOK",
    bAgac.length === 6 && bAgac.every((y) => !y.bag), bAgac.map((y) => `${y.kok}:${y.bag ? "BAĞ" : "yok"}`).join(" · "));
  yaz("BİLGİ K sınıf tablosu (açık uçlar): " + Object.entries(ACIK).map(([a, s]) => `${a} = ${s}`).join(" · "));
  const ef = await satir(`select has_table_privilege('authenticated', 'public.eski_faturalar', 'INSERT') i,
      (select count(*) from pg_trigger where tgrelid = 'public.eski_faturalar'::regclass and not tgisinternal)::int tetik`);
  yaz(`BİLGİ eski_faturalar (model 1 fatura listesi, jsonb): oturumlu yazma hakkı ${ef.i ? "VAR" : "yok"}, tetikleyici ${ef.tetik}; mali tablolara (cari / kasa / model 2 fatura) bağlı değil, istemci kaynağında kullanılmıyor — bu sınamada sınıflanmadı (karar gerektirir)`);

  // ════════ HAZIRLIK ════════
  const kullanicilar = [
    { id: "u-depo", kullaniciAdi: "Depo", eposta: KUL.depo, rol: "Personel", yetkiler: { stok: { goruntuleme: true, kaydetme: true, mal_kabul: true } } },
    { id: "u-sevk", kullaniciAdi: "Sevk", eposta: KUL.sevk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true } } },
    { id: "u-sevksil", kullaniciAdi: "SevkSil", eposta: KUL.sevksil, rol: "Personel", yetkiler: { stok: { goruntuleme: true, sevk: true, silme: true, mal_kabul: true } } },
    { id: "u-fs", kullaniciAdi: "FaturaSatis", eposta: KUL.fs, rol: "Personel",
      yetkiler: { fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari: { goruntuleme: true, kaydetme: true } } },
    { id: "u-fa", kullaniciAdi: "FaturaAlis", eposta: KUL.fa, rol: "Personel",
      yetkiler: { fatura: { alis: true }, fiyat: { alisGor: true, cariGor: true }, cari: { goruntuleme: true } } },
    { id: "u-fo", kullaniciAdi: "FaturaOnay", eposta: KUL.fo, rol: "Personel",
      yetkiler: { fatura: { alis_onay: true }, fiyat: { alisGor: true, cariGor: true }, cari: { goruntuleme: true, kaydetme: true } } },
    { id: "u-sevkfat", kullaniciAdi: "SevkFatura", eposta: KUL.sevkfat, rol: "Personel",
      yetkiler: { stok: { goruntuleme: true, sevk: true }, fatura: { satis: true }, fiyat: { satisGor: true, cariGor: true }, cari: { goruntuleme: true, kaydetme: true } } },
    { id: "u-muh", kullaniciAdi: "Muhasebe", eposta: KUL.muh, rol: "Personel",
      yetkiler: { cari: { goruntuleme: true, kaydetme: true }, fisler: { goruntuleme: true, kaydetme: true }, muhasebe: { goruntuleme: true, kaydetme: true },
        fiyat: { cariGor: true, alisGor: true, satisGor: true }, stok: { goruntuleme: true, kaydetme: true } } },
    { id: "u-dar", kullaniciAdi: "Dar", eposta: KUL.dar, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
  ];
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(kullanicilar)]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-41", ad: "41", tip: "Beden" }] })]);
  await adim("ürün", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani)
    values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden', 100, 'TRY', 250, 'TRY', 20)`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [
    { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }, { urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-41", olcu: "41" }] })]);
  const V = Object.fromEntries((await c.query("select olcu_id k, id from stk_varyant where aktif and urun_id = 'u-mamul'")).rows.map((y) => [y.k, y.id]));
  const V40 = V["b-40"];
  const D = {}, B = {};
  D.B = (await adim("depo", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  B.cf = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  const NG = (await adim("neden geri", KUL.yon, "select stk2_neden_ekle('Hatalı kayıt', '{GERI}') id")).d;
  await adim("stok ayarı", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [B.cf, D.B]);
  await adim("giriş", KUL.depo, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: V40, depo_id: D.B, girilen_miktar: 200 }] })]);
  await adim("cariler", KUL.yon, `insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb),
    ('c-mus2', 'Sınama Müşteri İki', 'Müşteri', '{}'::jsonb), ('c-ted', 'Sınama Tedarikçi', 'Tedarikçi', '{}'::jsonb)`);
  await adim("siparişler", KUL.yon, `insert into siparisler (id, siparis_no, tip, cari_id, durum) values
    ('ss-1', 'SS-1', 'Satış', 'c-mus', 'Onaylandı'), ('ss-2', 'SS-2', 'Satış', 'c-mus2', 'Onaylandı'), ('as-1', 'AS-1', 'Alış', 'c-ted', 'Onaylandı')`);
  const kal = (id, sp, miktar, fiyat, ek = {}) => ({ id, siparis_id: sp, urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar,
    birim: "Çift", fiyat, para_birimi: "TRY", ek: { ...ek, stk2: { varyant_id: V40, birim_id: B.cf } } });
  await adim("kalemler", KUL.yon, "select alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar: [
    kal("sk-1", "ss-1", 60, 250, { kdvOrani: 10 }), kal("sk-5", "ss-2", 5, 200, { kdvOrani: 20 }), kal("ak-1", "as-1", 30, 100)] } })]);
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  ok("H-0 hazırlık (kullanıcılar, ürün, depo, giriş 200, 3 cari, 3 sipariş)", hzKotu.length === 0 && V40, hzKotu.length ? hzKotu.join(" · ") : `${hz.length} adım`);

  const say = async () => satir(`select (select count(*) from car_hareket)::int car, (select count(*) from kas_hareket)::int kas, (select count(*) from stk_fis)::int sf,
      (select count(*) from stk2_hareket)::int har, (select count(*) from stk2_fatura)::int fat, (select count(*) from stk2_s3_bag)::int bag`);
  const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const YUK = JSON.parse(fs.readFileSync(path.join(KOK, "test/model2/eski-yol-yuk.json"), "utf8"));
  const yukle = (k, nn, cari) => {
    const s = JSON.stringify(YUK[k]).split("«N»").join(nn).split("«FIS»").join(`X-${nn}`).split("inc-musteri").join(cari).split("ekr-musteri").join(cari).split("ekr-bot").join("u-mamul");
    const y = JSON.parse(s);
    y.istemci = { surum: SURUM };
    return y;
  };

  // ════════ B: BAĞIMSIZ MALİ İŞLEM D1'de KORUNUR (yetkili olumlu) ════════
  r = await oturum(KUL.muh, "select kas_yaz($1::jsonb) r", [JSON.stringify({ hesaplar: [{ id: "K1", tur: "kasa", veri: { id: "K1", ad: "Kasa", paraBirimi: "TRY" } }] })]);
  const k1 = await deger("select count(*)::int from kas_hesap where id = 'K1' and aktif");
  ok("B-1 kas_yaz: yetkili kullanıcı kasa hesabı tanımlar (D1'de korunur)", r.ok && k1 === 1, `${sonuc(r)} · hesap ${k1}`);
  r = await oturum(KUL.dar, "select kas_yaz($1::jsonb) r", [JSON.stringify({ hesaplar: [{ id: "K9", tur: "kasa", veri: { id: "K9", ad: "Dar", paraBirimi: "TRY" } }] })]);
  ok("B-1b kas_yaz: yetkisiz kullanıcı reddedilir (yetki)", ret(r, "42501"), sonuc(r));
  const p1 = yukle("para", ist("p"), "c-mus");
  p1.cari.satirlar[0].id = `hrk-${p1.istek}`;
  Object.assign(p1.cari.satirlar[0].ek, { resmiTutar: 10, matrah: 10, kdvOrani: 0, kdvTutari: 0 });
  let s0 = await say();
  r = await oturum(KUL.muh, "select fis_kes($1::jsonb) r", [JSON.stringify(p1)]);
  let s1 = await say();
  ok("B-2 fis_kes para ailesi (ürünsüz satış fişi): yetkili kullanıcıyla KABUL — tek para fişi + tek cari satırı, stok hareketi yok",
    r.ok && s1.sf === s0.sf + 1 && s1.car === s0.car + 1 && s1.har === s0.har, `${sonuc(r)} · ${JSON.stringify(s0)} → ${JSON.stringify(s1)}`);
  r = await oturum(KUL.muh, "select fis_kes($1::jsonb) r", [JSON.stringify(p1)]);
  const s2 = await say();
  ok("B-3 aynı istekle tekrar: ikinci fiş / cari satırı yok (zatenVar)", r.ok && r.d && r.d.zatenVar === true && esit(s2, s1), `${sonuc(r)} · ${JSON.stringify(r.d)}`);
  const o1 = yukle("odeme", ist("o"), "c-mus");
  s0 = await say();
  r = await oturum(KUL.muh, "select fis_kes($1::jsonb) r", [JSON.stringify(o1)]);
  s1 = await say();
  const kasFis = await deger("select fis_id is not null from kas_hareket where id = $1", [o1.kasa.hareketler[0].id]);
  ok("B-4 fis_kes para ailesi kasalı ödeme: KABUL — cari + kasa satırı aynı fişte (kasa satırı fişe bağlı)",
    r.ok && s1.car === s0.car + 1 && s1.kas === s0.kas + 1 && kasFis === true, `${sonuc(r)} · kasa fişli ${kasFis}`);
  const p2 = yukle("para", ist("pr"), "c-mus");
  p2.cari.satirlar[0].id = `hrk-${p2.istek}`;
  Object.assign(p2.cari.satirlar[0].ek, { resmiTutar: 10, matrah: 10, kdvOrani: 0, kdvTutari: 0 });
  s0 = await say();
  r = await oturum(KUL.muh, "select fis_kes_rez($1::jsonb) r", [JSON.stringify({ ...p2, rez: [], rezFisler: [] })]);
  s1 = await say();
  ok("B-5 fis_kes_rez rezervasyonsuz para fişi: fis_kes ile AYNI — KABUL, tek fiş + tek cari", r.ok && s1.sf === s0.sf + 1 && s1.car === s0.car + 1 && r.d.rezSunucu === true,
    `${sonuc(r)} · ${JSON.stringify(s0)} → ${JSON.stringify(s1)}`);
  const pd = yukle("para", ist("pd"), "c-mus");
  pd.cari.satirlar[0].id = `hrk-${pd.istek}`;
  r = await oturum(KUL.dar, "select fis_kes($1::jsonb) r", [JSON.stringify(pd)]);
  ok("B-6 yetkisiz kullanıcı para fişi kesemez (yetki; bu ret kuralın kanıtı SAYILMAZ, yalnız sınır)", ret(r, "42501"), sonuc(r));
  s0 = await say();
  r = await oturum(KUL.muh, "select kas_yaz($1::jsonb) r", [JSON.stringify({ hareketler: [{ id: `kh-${ist("k")}`, hesap_id: "K1", veri: { tarih: "2026-12-17", yon: "Giriş", tutar: 5, defter: "Genel" } }] })]);
  s1 = await say();
  ok("B-7 kas_yaz fişsiz kasa hareketi: yetkili kullanıcıda da durur (fiş defteri kuralı — fişsiz hareket olmaz; D1 kuralı değil), satır yok",
    !r.ok && r.kod !== "42501" && esit(s0, s1), `${sonuc(r)}`);

  // ════════ E: ESKİ STOK YOLU D1'de REDDEDİLİR (yetkili kullanıcıyla, atomik) ════════
  const muhYetki = await kural(KUL.muh, "select public.stk_yetki(array['stok'], 'kaydetme') r");
  ok("E-0 eski yol retleri YETKİLİ kullanıcıyla ölçülür (muhasebe kullanıcısı stok kaydetme yetkisini geçiyor)", muhYetki.ok, sonuc(muhYetki));
  const nS = ist("es");
  const eskiStok = JSON.parse(JSON.stringify(YUK.stok).split("«N»").join(nS).split("«FIS»").join(`MNL-${nS}`).split("ekr-bot").join("u-mamul"));
  eskiStok.istemci = { surum: SURUM };
  s0 = await say();
  r = await oturum(KUL.muh, "select fis_kes($1::jsonb) r", [JSON.stringify(eskiStok)]);
  s1 = await say();
  ok("E-1 fis_kes stok ailesi: M2003 (kural, yetki değil); hiçbir satır yok", ret(r, "M2003") && esit(s0, s1), sonuc(r));
  const g1 = yukle("grup", ist("g"), "c-mus");
  s0 = await say();
  r = await oturum(KUL.muh, "select fis_kes($1::jsonb) r", [JSON.stringify(g1)]);
  s1 = await say();
  ok("E-2 eski birlikte grup (stok + mal taşıyan cari + bağlı ödeme fişi): ret M2003 / M2080; BAĞLI PARA FİŞİ DE yazılmaz (atomik)",
    ret(r, ["M2003", "M2080"]) && esit(s0, s1), `${sonuc(r)} · ${JSON.stringify(s0)} → ${JSON.stringify(s1)}`);
  const m1 = yukle("para", ist("pm"), "c-mus");
  m1.cari.satirlar[0].id = `hrk-${m1.istek}`;
  Object.assign(m1.cari.satirlar[0], { urun_ad: "Sınama Ayakkabı" });
  Object.assign(m1.cari.satirlar[0].ek, { urunId: "u-mamul", miktar: 2, resmiTutar: 10, matrah: 10, kdvOrani: 0, kdvTutari: 0 });
  s0 = await say();
  r = await oturum(KUL.muh, "select fis_kes($1::jsonb) r", [JSON.stringify(m1)]);
  s1 = await say();
  ok("E-3 para ailesi ama mal taşıyan cari satırı (stok yarısı yok): M2080; fiş ve cari yazılmaz", ret(r, "M2080") && esit(s0, s1), sonuc(r));
  s0 = await say();
  r = await oturum(KUL.muh, "select fis_kes_rez($1::jsonb) r", [JSON.stringify({ ...eskiStok, istek: ist("esr"), rez: [{ id: "rz-yok", once: 1, sonra: 0 }], rezFisler: [] })]);
  s1 = await say();
  ok("E-4 fis_kes_rez stok ailesi + rezervasyon: M2003; hiçbir satır yok", ret(r, "M2003") && esit(s0, s1), sonuc(r));
  const p3 = yukle("para", ist("prz"), "c-mus");
  p3.cari.satirlar[0].id = `hrk-${p3.istek}`;
  Object.assign(p3.cari.satirlar[0].ek, { resmiTutar: 10, matrah: 10, kdvOrani: 0, kdvTutari: 0 });
  s0 = await say();
  r = await oturum(KUL.muh, "select fis_kes_rez($1::jsonb) r", [JSON.stringify({ ...p3, rez: [{ id: "rz-yok", once: 1, sonra: 0 }], rezFisler: [] })]);
  s1 = await say();
  ok("E-5 fis_kes_rez para fişi + rezervasyon tüketimi (üretim fişi değil): KR147; ÖNCE kesilen para fişi de geri alınır (atomik — fiş / cari yok)",
    ret(r, "KR147") && esit(s0, s1), `${sonuc(r)} · ${JSON.stringify(s0)} → ${JSON.stringify(s1)}`);

  // ════════ D: SONRADAN FATURA — kaynak satır bağı ve miktar tekilliği (gerçek yollar) ════════
  const sevk = (e, yuk) => oturum(e, "select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const sv = async (sp, k, m) => { const y = await sevk(KUL.sevk, { istek: ist("s"), siparis_id: sp, satirlar: [{ kalem_id: k, depo_id: D.B, girilen_miktar: m }] }); return y.ok ? y.d : { hata: sonuc(y) }; };
  const S1 = await sv("ss-1", "sk-1", 12), S2 = await sv("ss-1", "sk-1", 5), S4 = await sv("ss-2", "sk-5", 3);
  const H = (s) => ((s.satirlar || [])[0] || {}).hareket_id;
  const h1 = H(S1), h2 = H(S2), h4 = H(S4);
  ok("D-0 üç irsaliye (SS-1 ×2, SS-2)", [h1, h2, h4].every(Boolean), [S1, S2, S4].map((s) => s.hata || s.no).join(" · "));
  const onizle = (e, tur, sat, bas = {}) => oturum(e, "select stk2_fatura_onizle($1::jsonb) r", [JSON.stringify({ tur, satirlar: sat, defter: "Genel", ...bas })]);
  const sfYaz = (e, yuk) => oturum(e, "select stk2_satis_faturasi_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const afYaz = (e, yuk) => oturum(e, "select stk2_alis_faturasi_yaz($1::jsonb) r", [JSON.stringify(yuk)]);
  const L = (hid, m) => ({ stok_hareket_id: hid, miktar: m });
  // Geri alınmış kaynak: S2'yi faturalamadan geri al.
  const gS2 = await oturum(KUL.sevksil, "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("geri"), fis_id: S2.fis_id, neden_id: NG })]);
  ok("D-0b faturalanmamış irsaliye sıradan geri alınır (K-5-4 karşıtı: faturasız satır serbest)", gS2.ok, sonuc(gS2));

  s0 = await say();
  const on1 = await onizle(KUL.fs, "satis", [L(h1, 10)]);
  const f1 = on1.ok ? await sfYaz(KUL.fs, { istek: ist("sf"), satirlar: [L(h1, 10)], onizleme_iz: on1.d.iz, defter: "Genel" }) : on1;
  s1 = await say();
  const bag1 = f1.ok ? await deger("select string_agg(durum || ':' || bag_turu || ':' || trim_scale(miktar)::text, ',') from stk2_s3_bag where mali_belge_id = $1", [f1.d.fatura_id]) : null;
  ok("D-1 D1 satış faturası (yetkili, kısmi 10/12): KABUL — bağ sonradan + kesin; yeni stok hareketi YOK; tek cari satırı",
    f1.ok && bag1 === "kesin:sonradan:10" && s1.har === s0.har && s1.car === s0.car + 1 && s1.fat === s0.fat + 1, `${sonuc(f1)} · bağ ${bag1} · ${JSON.stringify(s0)} → ${JSON.stringify(s1)}`);
  r = await onizle(KUL.fs, "satis", [L(h1, 3)]);
  ok("D-2 miktar tekilliği: kalan 2'yi aşan (3) reddedilir", ret(r, "M2505"), sonuc(r));
  r = await onizle(KUL.fs, "satis", [L(h2, 1)]);
  ok("D-3 kaynak satır GERİ ALINMIŞ irsaliye: fatura reddedilir (yetkili kullanıcı)", !r.ok && r.kod !== "42501", sonuc(r));
  r = await onizle(KUL.fs, "satis", [L(999999999, 1)]);
  ok("D-4 kaynak satır YOK: reddedilir", !r.ok && r.kod !== "42501", sonuc(r));
  r = await onizle(KUL.fs, "satis", [L(h1, 1), L(h4, 1)]);
  ok("D-5 başka carinin irsaliyesi aynı faturaya giremez", ret(r, "M2803"), sonuc(r));
  // D2: mal kabul → bekleyen alış faturası → onay; Σ (kesin + bekleyen) ≤ kabul
  await oturum(KUL.yon, "select stk2_kalem_esle($1::jsonb) r", [JSON.stringify({ istek: ist("esle"), kalem_id: "ak-1", varyant_id: V40, birim_id: B.cf, kalem_miktar: 30 })]);
  const kb = await oturum(KUL.depo, "select stk2_kabul_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("kbl"), tur: "siparisli", siparis_id: "as-1", cari_id: "c-ted", depo_id: D.B,
    satirlar: [{ alis_kalem_id: "ak-1", varyant_id: V40, kaynak: "sayim", kabul: { girilen_miktar: 20, birim_id: B.cf } }] })]);
  const hA = await deger("select alg_hareket_id from stk2_kabul_satir where alis_kalem_id = 'ak-1' order by id desc limit 1");
  r = await onizle(KUL.fs, "satis", [L(hA, 1)]);
  const rA = await onizle(KUL.fa, "alis", [L(h1, 1)]);
  ok("D-6 yön uyumu: satış faturası giriş (mal kabul) satırına, alış faturası çıkış (irsaliye) satırına bağlanamaz", kb.ok && !r.ok && !rA.ok && r.kod !== "42501" && rA.kod !== "42501",
    `${sonuc(kb)} · satış→ALG ${sonuc(r)} · alış→SEV ${sonuc(rA)}`);
  s0 = await say();
  const onA = await onizle(KUL.fa, "alis", [L(hA, 12)]);
  const fa1 = onA.ok ? await afYaz(KUL.fa, { istek: ist("af"), satirlar: [L(hA, 12)], onizleme_iz: onA.d.iz, defter: "Genel", tedarikci_belge_no: "T-1" }) : onA;
  s1 = await say();
  ok("D-7 D2 alış faturası (yetkili): BEKLEYEN — bağ bekleyen, cari YOK, stok hareketi YOK", fa1.ok && s1.car === s0.car && s1.har === s0.har && s1.bag === s0.bag + 1, `${sonuc(fa1)} · ${JSON.stringify(s0)} → ${JSON.stringify(s1)}`);
  r = await onizle(KUL.fa, "alis", [L(hA, 9)]);
  ok("D-8 miktar tekilliği bekleyeni de sayar: 20 − 12 = 8'den fazlası (9) reddedilir", ret(r, "M2505"), sonuc(r));
  s0 = await say();
  const onay = fa1.ok ? await oturum(KUL.fo, "select stk2_alis_faturasi_onayla($1::jsonb) r", [JSON.stringify({ istek: ist("on"), fatura_id: fa1.d.fatura_id })]) : fa1;
  s1 = await say();
  const bagA = fa1.ok ? await deger("select string_agg(durum, ',') from stk2_s3_bag where mali_belge_id = $1", [fa1.d.fatura_id]) : null;
  ok("D-9 onay (yetkili): cari TEK satır bu adımda, bağ kesin, stok hareketi yok", onay.ok && s1.car === s0.car + 1 && s1.har === s0.har && bagA === "kesin", `${sonuc(onay)} · bağ ${bagA}`);

  // ════════ A: BİRLİKTE (A1 faturalı sevk) + bağ kuralı (iç, geri alınan işlem) ════════
  s0 = await say();
  const onS = await onizle(KUL.sevkfat, "satis_sevk", [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 3 }], { siparis_id: "ss-1" });
  const fS = onS.ok ? await oturum(KUL.sevkfat, "select stk2_sevk_faturali_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("sfs"), siparis_id: "ss-1",
    satirlar: [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 3 }], fatura: { onizleme_iz: onS.d.iz, defter: "Genel" } })]) : onS;
  s1 = await say();
  x = fS.ok ? await satir(`select f.islem_grubu is not null and f.islem_grubu = sf.islem_grubu ayni, (select string_agg(bag_turu || ':' || durum, ',') from stk2_s3_bag where mali_belge_id = f.id) bag
      from stk2_fatura f join stk2_fis sf on sf.id = f.sevk_fis_id where f.id = $1`, [(fS.d.fatura || {}).fatura_id || fS.d.fatura_id]) : {};
  ok("A-1 faturalı sevk (yetkili, A1): KABUL — sevk + fatura aynı işlem grubu, bağ birlikte + kesin, tek sevk hareketi, tek cari satırı",
    fS.ok && x.ayni === true && x.bag === "birlikte:kesin" && s1.har === s0.har + 1 && s1.car === s0.car + 1, `${sonuc(fS)} · ${JSON.stringify(x)}`);
  const bagYuk = (o) => JSON.stringify({ mali_belge_tur: "satis_faturasi", mali_belge_id: "ft-kural", bag_turu: "sonradan", durum: "kesin",
    satirlar: [{ mali_satir_no: 1, stok_hareket_id: h1, miktar: 1 }], ...o });
  const ic = (yuk, once) => kural(KUL.yon, "select public.stk2_s3_bagla($1::jsonb) r", [yuk], once);
  r = await ic(bagYuk({}));
  ok("A-2 (kural, iç) sonradan bağ olumlu: geçerli irsaliye kalanına (1) bağ kurulur — retlerin kuraldan geldiğini gösterir", r.ok, sonuc(r));
  for (const [kod, tur] of [["tahsilat", "Tahsilat"], ["hakedis", "hakediş"], ["virman", "Virman"]]) {
    r = await ic(bagYuk({ mali_belge_tur: kod }));
    ok(`A-3 (kural, iç) B türü belge (${tur}) stok satırına bağlanamaz (5-K6)`, ret(r, "M2504"), sonuc(r));
  }
  r = await ic(bagYuk({ islem_grubu: "g-sahte" }));
  ok("A-4 (kural, iç) sonradan bağda işlem grubu verilemez", ret(r, "M2508"), sonuc(r));
  r = await ic(bagYuk({ bag_turu: "birlikte", islem_grubu: "g-sahte" }));
  ok("A-5 (kural, iç) birlikte bağ, bu işlemde yazılmamış grubun / önceki işlemin fişine kurulamaz (kapı — 5-K4)", !r.ok && r.kod !== "42501" && r.kod !== "M2500", sonuc(r));
  r = await ic(bagYuk({ satirlar: [{ mali_satir_no: 1, stok_hareket_id: h2, miktar: 1 }] }));
  ok("A-6 (kural, iç) geri alınmış stok satırına bağ kurulamaz", ret(r, "M2506"), sonuc(r));
  r = await ic(bagYuk({ satirlar: [{ mali_satir_no: 1, stok_hareket_id: 999999999, miktar: 1 }] }));
  ok("A-7 (kural, iç) olmayan stok satırına bağ kurulamaz", ret(r, "M2506"), sonuc(r));
  r = await ic(bagYuk({ satirlar: [{ mali_satir_no: 1, stok_hareket_id: h1, miktar: 3 }] }));
  ok("A-8 (kural, iç) kalanı (2) aşan bağ (3; Σ ≤ satır) kurulamaz", !r.ok && r.kod !== "42501" && /iki kez|kalan/.test(r.ileti || ""), sonuc(r));
  // Aynı işlemde yazılan satıra sonradan bağ: sevk ve bağ AYNI işlemde (geri alınır).
  await c.query("begin");
  let a9;
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [iddia(KUL.sevkfat), JSON.stringify({ "x-atolye-surum": SURUM })]);
    const y = (await c.query("select stk2_sevk_yaz($1::jsonb) r", [JSON.stringify({ istek: ist("ayni"), siparis_id: "ss-1", satirlar: [{ kalem_id: "sk-1", depo_id: D.B, girilen_miktar: 1 }] })])).rows[0].r;
    try { await c.query("select public.stk2_s3_bagla($1::jsonb) r", [bagYuk({ satirlar: [{ mali_satir_no: 1, stok_hareket_id: y.satirlar[0].hareket_id, miktar: 1 }] })]); a9 = { ok: true }; }
    catch (e) { a9 = { ok: false, kod: e.code, ileti: e.message }; }
  } catch (e) { a9 = { ok: false, kod: "hazırlık", ileti: e.message }; }
  await c.query("rollback");
  ok("A-9 (kural, iç) aynı işlemde yazılan stok satırına SONRADAN bağ kurulamaz (birlikte bağ + kapı gerekir)", ret(a9, "M2508"), sonuc(a9));
  const sSon = await say();
  ok("A-10 kural denemeleri kalıcı iz bırakmadı (hepsi geri alındı)", esit(sSon, s1), `${JSON.stringify(s1)} → ${JSON.stringify(sSon)}`);

  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
