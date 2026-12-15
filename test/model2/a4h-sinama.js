// A4 DİLİM 2 SINAMALARI — HAKEDİŞ TASLAĞI (231 2. sürüm; M4-2-hakedis-taslak.sql) — YALNIZ YEREL PostgreSQL. Canlıya bağlanmaz.
// Fikstür A3'ünkidir (A3_M4=1: D1 + M4). Önce M4-2'siz bir kopya ayrılır (K grubu kurulum / geri alma), sonra fikstüre M4-2 kurulur.
// Kişi adı yok: kullanıcılar uydurma e-postalar, ustalar "Sınama …" cari kayıtları (A3 fikstürü).
// Gruplar: K (kurulum / geri alma / erişim), U (uygunluk + Ö-1), M (kısmi miktar, hassasiyet, son parça tutarı, dönem dışı, önizleme),
//          S (çıkarma / taslak iptali miktarı serbest bırakır; iptal başlığı değişmez; başka hiçbir tablo yazılmaz — C), R (istek: aynı / farklı
//          içerik, bayat sürüm, yanıt kaybı), E (eşzamanlılık: son miktar, aynı taslak, geri sarma, aynı istek, teslim geri alma ↔ ekleme),
//          G (K-H6: taslaktaki teslim geri alınınca pay düşer), O (yetki + gizlilik + doğrudan yazma + iletiler), D (denetim görünümü bozuk
//          veride satır verir; taslak dışı başlıkta etkin pay → geri alma durur),
//          Y (2. tur: para kuralıyla yuvarlama, son parça kuruşu kapatır, sınırlama, çıkar / iptal / yeniden paylaştırma Σ ≤ kaynak),
//          P (2. tur: ücretlendirme sınıfı, bölüm–proses bağı, teslimde sabitleme, eski kayıt açık doğrulaması, birim / adım sabitliği).
// Tek tek seçilir: node a4h-sinama.js U,M
process.env.A3_M4 = "1";
const path = require("path");
const fs = require("fs");
const O = require("./ortak");
const A3 = require("./a3-sinama");
const { psql, psqlDene, semaOzet, baglan, dene, deneTx } = O;
const { F_, BAS, VER, TES, GERI, malzemeVer, deger, tek, kodu, ist, adimlar, PER, KUL, UT: _yok, subOf } = A3;

const KOK = path.join(__dirname, "../..");
const M42 = process.env.M42_YOL || path.join(KOK, "stok-v2/model2/M4-2-hakedis-taslak.sql"); // M42_YOL: bozma denemesi için
const M42G = path.join(KOK, "stok-v2/model2/M4-2-hakedis-taslak-geri-al.sql");
const M4G = path.join(KOK, "stok-v2/model2/M4-mali-geri-al.sql");
const SECIM = (process.argv[2] || "K,U,M,S,R,E,G,O,D,Y,P").split(",");
const M4_IZ = "b47eb0e74834f78293c1cc3339f23236";
const IZ_SQL = "select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%'";

let gec = 0, kal = 0;
const kalanlar = [];
const yaz = (s) => console.log(s);
function ok(kod, kosul, ayrinti = "") {
  if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); }
  yaz(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`);
}
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/psql:[^ ]*: /g, "").replace(/\s+/g, " ").slice(0, n);
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Ayrıntı yanıtı iç içe: hiçbir düzeyde ücret / tutar anahtarı olmamalı (birim kimliği burada serbest — miktar birimi, ücret değil).
const derinTutarYok = (s) => s != null && !/"[^"]*(ucret|tutar)[^"]*":/i.test(JSON.stringify(s));
const tutarYok = (s) => s && typeof s === "object" && !Object.keys(s).some((k) => /ucret|tutar|birim/i.test(k));

// Kullanıcılar. Hazırlayıcı (K-H1): hakedis.hazirla + ucret.gor + Üretim ve Cari görüntüleme. Diğerleri birer eksikle.
const ISC = { uretim: { goruntuleme: true }, cari: { goruntuleme: true } };
const K = { hz: "m42hazirla@atolye.local", hz2: "m42hazirla2@atolye.local", hzY: "m42yalniz@atolye.local", hzG: "m42gorlu@atolye.local",
  gor: "m42gor@atolye.local", sy: "m42sinif@atolye.local", syB: "m42sinifb@atolye.local" };
async function kullanicilar(c) {
  const k = [
    { id: "m42-h", kullaniciAdi: "m42hazirla", eposta: K.hz, rol: "Personel", yetkiler: { hakedis: { hazirla: true }, ucret: { gor: true }, ...ISC } },
    { id: "m42-h2", kullaniciAdi: "m42hazirla2", eposta: K.hz2, rol: "Personel", yetkiler: { hakedis: { hazirla: true }, ucret: { gor: true }, ...ISC } },
    // Yalnız hazırla (ücret görmez): taslak tutar gösterdiği için hiçbir uca giremez.
    { id: "m42-y", kullaniciAdi: "m42yalniz", eposta: K.hzY, rol: "Personel", yetkiler: { hakedis: { hazirla: true }, ...ISC } },
    // Hazırla + ücret görme, Üretim / Cari görüntüleme YOK: işçilik belgesini göremez.
    { id: "m42-g", kullaniciAdi: "m42gorlu", eposta: K.hzG, rol: "Personel", yetkiler: { hakedis: { hazirla: true }, ucret: { gor: true } } },
    // Ücret görür + belgeleri görür, hazırla YOK.
    { id: "m42-o", kullaniciAdi: "m42gor", eposta: K.gor, rol: "Personel", yetkiler: { ucret: { gor: true }, ...ISC } },
    // 2. tur: sınıf yönetimi (hakedis.sinif_yonet + Üretim / Cari görüntüleme); hazırlama yok.
    { id: "m42-s", kullaniciAdi: "m42sinif", eposta: K.sy, rol: "Personel", yetkiler: { hakedis: { sinif_yonet: true }, ...ISC } },
    // Yalnız sinif_yonet (belge görüntüleme yok).
    { id: "m42-sb", kullaniciAdi: "m42sinifb", eposta: K.syB, rol: "Personel", yetkiler: { hakedis: { sinif_yonet: true } } },
  ];
  await c.query("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(k)]);
  // Sınama bölümleri (Tanımlar bolumler[] — kimlikle). Kişi adı yok.
  await c.query(`update tanimlar set veri = jsonb_set(veri, '{bolumler}', coalesce(veri -> 'bolumler', '[]'::jsonb) || '[{"id":"bol-s1","ad":"Sınama bölümü 1"},{"id":"bol-s2","ad":"Sınama bölümü 2"}]'::jsonb) where id = 'tekil'`);
}
async function oturumSql(c, eposta, sql, p = [], { kesinlestir = true } = {}) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
  await c.query("set local role authenticated");
  const r = await deneTx(c, sql, p);
  await c.query(r.ok && kesinlestir ? "commit" : "rollback");
  return r;
}
const fn = (c, eposta, ad, yuk, o) => oturumSql(c, eposta, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)], o).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
const UT = (ek) => ({ istek: ist("uct"), kapsam: "genel", adim_turu: "proses", durum: "ucretli", ...ek });

// Fikstür kopyası: hakediş kullanıcıları + ur-1 başlatılmış. Dönüş: yardımcılar.
async function kopyaH(ad, { birim = 10 } = {}) {
  const k = await A3.kopya(ad);
  const c = k.c;
  await kullanicilar(c);
  const b = await F_.bas(c, BAS("ur-1"));
  if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
  const [A1] = await adimlar(c, "ur-1");
  const bugun = await deger(c, "select ((now() at time zone 'Europe/Istanbul')::date)::text");
  const gun = async (n) => deger(c, "select (($1::date) + $2::int)::text", [bugun, n]);
  const X = {
    k, c, A1, bugun, gun,
    tanim: async (ek = {}) => { const r = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: birim, ...ek })); if (!r.ok) throw new Error("tanım: " + r.ileti); return r.s.id; },
    // İşi Ver + malzeme; dönüş atama kimliği.
    ver: async (kisi, n) => {
      const r = await F_.ver(c, VER(A1, kisi, n)); if (!r.ok) throw new Error(`İşi Ver: ${r.kod} ${r.ileti}`);
      const at = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]); await malzemeVer(c, at, n); return at;
    },
    // Teslim Al; dönüş { islem, kayit } (işçilik kaydı kimliği).
    tes: async (at, n) => {
      const r = await F_.tes(c, TES(at, n)); if (!r.ok) throw new Error(`Teslim: ${kodu(r)} ${r.ileti}`);
      return { islem: r.s.islem_id, kayit: await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [r.s.islem_id]) };
    },
    geri: async (islem) => { const g = await F_.geri(c, GERI(islem)); if (!g.ok) throw new Error(`geri al: ${kodu(g)} ${g.ileti}`); return g; },
    // Hakediş uçları (varsayılan kullanıcı hazırlayıcı).
    ac: (kisi, bas, bit, e = K.hz, ek = {}) => fn(c, e, "stk2_hakedis_taslak_ac", { istek: ist("hac"), personel_id: kisi, donem_bas: bas, donem_bit: bit, ...ek }),
    surum: (id) => deger(c, "select surum from stk2_hakedis where id = $1", [id]),
    ekle: async (h, kayit, miktar, ek = {}, e = K.hz) => fn(c, e, "stk2_hakedis_satir_ekle",
      { istek: ist("hse"), hakedis_id: h, surum: await X.surum(h), kayit_id: kayit, miktar, ...ek }),
    cikar: async (h, satir, ek = {}, e = K.hz) => fn(c, e, "stk2_hakedis_satir_cikar",
      { istek: ist("hsc"), hakedis_id: h, surum: await X.surum(h), satir_id: satir, gerekce: "yanlış kayıt seçildi", ...ek }),
    iptal: async (h, ek = {}, e = K.hz) => fn(c, e, "stk2_hakedis_taslak_iptal", { istek: ist("hti"), hakedis_id: h, surum: await X.surum(h), gerekce: "taslak yeniden hazırlanacak", ...ek }),
    gozden: async (h, ek = {}, e = K.hz) => fn(c, e, "stk2_hakedis_gozden_gecir", { istek: ist("hgg"), hakedis_id: h, surum: await X.surum(h), ...ek }),
    adaylar: (kisi, bas, bit, e = K.hz) => oturumSql(c, e, "select * from stk2_hakedis_adaylari($1, $2::date, $3::date)", [kisi, bas, bit]),
    onizle: (kayit, miktar, e = K.hz) => oturumSql(c, e, "select stk2_hakedis_onizle($1::jsonb) r", [JSON.stringify({ kayit_id: kayit, miktar })]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; }),
    ayrinti: (h, e = K.hz) => oturumSql(c, e, "select stk2_hakedis_ayrinti($1) r", [h]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; }),
    taslaklar: (kisi, iptal = false, e = K.hz) => oturumSql(c, e, "select * from stk2_hakedis_taslaklari($1, $2)", [kisi, iptal]),
    // Kaydın etkin dağılımı (sahibi okur): taslakta miktar / tutar.
    pay: async (kayit) => tek(c, `select coalesce(trim_scale(sum(s.miktar)), 0)::text m, coalesce(trim_scale(sum(s.tutar)), 0)::text t, count(*)::int n
      from stk2_hakedis_satir s join stk2_hakedis h on h.id = s.hakedis_id where s.kayit_id = $1 and s.durum = 'gecerli' and h.durum = 'taslak'`, [kayit]),
    satir: async (id) => tek(c, "select durum, trim_scale(miktar)::text m, trim_scale(tutar)::text t, son_parca, donem_disi, cikis_gerekce from stk2_hakedis_satir where id = $1", [id]),
    baslik: async (id) => tek(c, "select durum, degisti, degisti_neden, surum, iptal_gerekce from stk2_hakedis where id = $1", [id]),
    denetim: async () => (await c.query("select * from stk2_a4h_denetim_v")).rows,
    // 2. tur: sınıf / bağ / doğrulama (varsayılan kullanıcı sınıf yöneticisi).
    sinif: (cari, sinif, ek = {}, e = K.sy) => fn(c, e, "stk2_calisan_sinif_tanimla", { istek: ist("csn"), cari_id: cari, sinif, ...ek }),
    sinifKaldir: (id, ek = {}, e = K.sy) => fn(c, e, "stk2_calisan_sinif_kaldir", { istek: ist("csk"), sinif_id: id, gerekce: "çalışan ayrıldı", ...ek }),
    bagla: (bolum, proses, ek = {}, e = K.sy) => fn(c, e, "stk2_bolum_proses_bagla", { istek: ist("bpb"), bolum_id: bolum, adim_turu: "proses", proses_id: proses, ...ek }),
    bagKaldir: (id, ek = {}, e = K.sy) => fn(c, e, "stk2_bolum_proses_kaldir", { istek: ist("bpk"), bag_id: id, gerekce: "bölüm kapandı", ...ek }),
    dogrula: (kayit, ek = {}, e = K.sy) => fn(c, e, "stk2_iscilik_sinif_dogrula", { istek: ist("isd"), kayit_id: kayit, gerekce: "usta ile konuşuldu", ...ek }),
    bekleyenler: (kisi = null, e = K.sy) => oturumSql(c, e, "select * from stk2_iscilik_sinif_bekleyenler($1)", [kisi]),
    ayr: (kayit, e = K.sy) => oturumSql(c, e, "select stk2_iscilik_sinif_ayrinti($1) r", [kayit]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; }),
    ek: (kayit) => tek(c, "select sinif, sinif_kaynak, belirsiz_neden, bolum_id, array_to_string(proses_bolumleri, ',') bolumler, bolum_proses_id, birim_id, trim_scale(miktar_adim)::text adim, teslimde, dogrulama_zamani is not null dogrulandi from stk2_iscilik_sinif where kayit_id = $1", [kayit]),
    engel: (kayit) => deger(c, "select stk2_a4h_engel($1)", [kayit]),
  };
  return X;
}
async function son(X, onEk = "") {
  const d = await X.denetim();
  const tz = await A3.temizMi(X.c);
  ok(`${onEk} hakediş denetim görünümü 0 satır; A1–A3 denetimleri temiz`, d.length === 0 && tz.temiz, `${JSON.stringify(d).slice(0, 200)} ${tz.temiz ? "" : tz.d.slice(0, 200)}`);
}
// Hakediş dışındaki her tablonun içerik özeti (C: taslak cari / mali fiş / stok yazmaz).
async function digerOzet(c) {
  const t = (await c.query(`select tablename from pg_tables where schemaname = 'public' and tablename not like 'stk2_hakedis%'
    and (tablename like 'stk%' or tablename in ('car_hareket', 'cariler', 'uretim', 'uretim_atamalari', 'tanimlar')) order by 1`)).rows.map((x) => x.tablename);
  const o = {};
  for (const ad of t) o[ad] = await deger(c, `select count(*)::text || '/' || md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from public.${ad} x`);
  return o;
}

// ════════════════ K — kurulum / geri alma / erişim ════════════════
let KB; // M4 kurulu, M4-2 kurulmamış fikstür kopyası
async function grupK() {
  yaz("\n── K — kurulum önkoşulu, geri alma gidiş-dönüşü, veri varken geri alma, M4 sırası, erişim");
  const d0 = A3.yeniDb("hk0", A3.KURULU); // M4 yok
  const t0 = psqlDene(d0, ["-f", M42]);
  ok("H-K1 M4 (dilim 1) kurulu değilken M4-2 kurulmaz", !t0.ok && /M4-mali.sql\) kurulu değil/.test(t0.hata), kisa(t0.hata, 120));
  const d1 = A3.yeniDb("hk1", KB);
  const s0 = semaOzet(d1).ozet;
  const iz0 = psql(d1, ["-At", "-c", IZ_SQL]).trim();
  const t1 = psqlDene(d1, ["-f", M42]);
  const t2 = psqlDene(d1, ["-f", M42]);
  ok("H-K2 önkoşul parmak izi M4 hâli (b47eb0e7…); kurulum geçer; ikinci kurulum reddedilir", iz0 === M4_IZ && t1.ok && !t2.ok && /zaten var/.test(t2.hata),
    `iz ${iz0} ${kisa(t1.hata || t2.hata, 120)}`);
  const g = psqlDene(d1, ["-f", M42G]);
  const iz = psql(d1, ["-At", "-c", IZ_SQL]).trim();
  ok("H-K3 boş kurulumda geri al: şema dökümü M4-2 öncesiyle birebir aynı (sahiplik / yetki dahil), parmak izi M4 hâlinde", g.ok && semaOzet(d1).ozet === s0 && iz === M4_IZ,
    `${g.ok ? "" : kisa(g.hata, 120)} iz ${iz}`);
  // İşlevi değişmiş M4 → kurulmaz.
  const d2 = A3.yeniDb("hk2", KB);
  psql(d2, ["-c", "create or replace function public.stk2_a4_hakedise_uygun(p_kayit text) returns boolean language sql stable as $$ select true $$"]);
  const t3 = psqlDene(d2, ["-f", M42]);
  ok("H-K4 dilim 1 işlevi değiştirilmişse (uygunluk işlevi her şeye 'evet' diyor) M4-2 kurulmaz (parmak izi)", !t3.ok && /beklenen sürümde değil/.test(t3.hata), kisa(t3.hata, 140));
  // Veri varken geri al durur; M4 geri alması da M4-2 kuruluyken yapılamaz.
  psql(d1, ["-f", M42]);
  psql(d1, ["-c", "select set_config('stk2.a4h', '1', false); insert into stk2_hakedis (istek, personel_id, donem_bas, donem_bit) values ('hk', 'per-a3-fp', '2026-12-01', '2026-12-07')"]);
  const s1 = semaOzet(d1).ozet;
  const g2 = psqlDene(d1, ["-f", M42G]);
  const g3 = psqlDene(d1, ["-f", M4G]);
  ok("H-K5 taslak kaydı varken M4-2 geri al YAPILMAZ (stk2_hakedis 1 satır); M4 geri alması da durur (M4-2 bağımlılığı); şema aynı",
    !g2.ok && /stk2_hakedis 1 satır/.test(g2.hata) && !g3.ok && semaOzet(d1).ozet === s1, `${kisa(g2.hata, 120)} | ${kisa(g3.hata, 120)}`);
  // Erişim: Yönetici oturumu bile tabloları / görünümü / iç işlevleri doğrudan kullanamaz.
  const X = await kopyaH("hk5");
  try {
    const r = [];
    for (const sql of ["select * from stk2_hakedis", "select * from stk2_hakedis_satir", "select * from stk2_hakedis_iz", "select * from stk2_hakedis_istek",
      "select * from stk2_calisan_sinif", "select * from stk2_bolum_proses", "select * from stk2_iscilik_sinif", "select stk2_a4h_para_yuvarla(1, 'TRY')",
      "select * from stk2_a4h_denetim_v", "select stk2_a4h_engel('isk-yok')", "select * from stk2_a4h_dagilim('isk-yok')", "select stk2_a4h_yetki()",
      "insert into stk2_hakedis (istek, personel_id, donem_bas, donem_bit) values ('x', 'per-a3-fp', '2026-12-01', '2026-12-07')"]) {
      r.push(await oturumSql(X.c, KUL.yon, sql, [], { kesinlestir: false }));
    }
    const uc = (await X.c.query(`select p.proname, has_function_privilege('authenticated', p.oid, 'execute') a, has_function_privilege('anon', p.oid, 'execute') n
      from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and (p.proname like 'stk2_hakedis%' or p.proname like 'stk2_a4h%'
        or p.proname like 'stk2_calisan_sinif%' or p.proname like 'stk2_bolum_proses%' or p.proname like 'stk2_iscilik_sinif%') order by 1`)).rows;
    const acik = uc.filter((x) => x.a).map((x) => x.proname);
    const UC18 = ["stk2_bolum_proses_bagla", "stk2_bolum_proses_kaldir", "stk2_bolum_prosesleri", "stk2_calisan_sinif_kaldir", "stk2_calisan_sinif_tanimla",
      "stk2_calisan_siniflari", "stk2_hakedis_adaylari", "stk2_hakedis_ayrinti", "stk2_hakedis_gozden_gecir", "stk2_hakedis_istek_sonuc", "stk2_hakedis_onizle",
      "stk2_hakedis_satir_cikar", "stk2_hakedis_satir_ekle", "stk2_hakedis_taslak_ac", "stk2_hakedis_taslak_iptal", "stk2_hakedis_taslaklari",
      "stk2_iscilik_sinif_ayrinti", "stk2_iscilik_sinif_bekleyenler", "stk2_iscilik_sinif_dogrula"];
    // A4 dilim 4 regresyonu (A4_M44=1): M4-3 + M4-4 kuruluysa onların uçları da bu desenlere uyar — ADIYLA beklenen listeye eklenir
    // (yalnız sayıyı artırmak yetmez). M4-4 iç işlevleri (stk2_a4d_%) authenticated'a açık olmamalı.
    const M43K = (await deger(X.c, "select to_regprocedure('public.stk2_hakedis_onayla(jsonb)') is not null")) === true;
    const M44K = (await deger(X.c, "select to_regclass('public.stk2_hakedis_duzeltme') is not null")) === true;
    const UC_BEK = [...UC18, ...(M43K ? ["stk2_hakedis_onay_listesi", "stk2_hakedis_onay_onizle", "stk2_hakedis_onay_sonuc", "stk2_hakedis_onayla", "stk2_hakedis_reddet"] : []),
      ...(M44K ? ["hazirla", "iptal", "kaynak", "kaynaklari", "kesinlestir", "listesi", "onizle", "reddet", "sonuc", "talep_ac", "talep_reddet", "talepleri"].map((a) => "stk2_hakedis_duzeltme_" + a) : [])].sort();
    const a4dAcik = M44K ? (await X.c.query(`select p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
      where s.nspname = 'public' and p.proname like 'stk2_a4d%' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`)).rows.map((x) => x.proname) : [];
    ok(`H-K6 Yönetici oturumu hakediş / sınıf tablolarını, denetim görünümünü, iç işlevleri doğrudan okuyamaz, yazamaz (42501); authenticated'a yalnız ${UC_BEK.length} uç işlev (10 taslak + 9 sınıf${M43K ? " + 5 M4-3" : ""}${M44K ? " + 12 M4-4; stk2_a4d iç işlevleri kapalı" : ""}) açık, anon'a hiçbiri`,
      r.every((x) => kodu(x) === "42501") && esit(acik, UC_BEK) && uc.every((x) => !x.n) && a4dAcik.length === 0,
      `${r.map(kodu).join(" ")} | açık: ${acik.join(",")} | a4d açık: ${a4dAcik.join(",") || "yok"}`);
    // 2. tur: teslim eki de veridir (teslimde sabitlenen sınıf / birim / adım yeniden üretilemez) → taslak yokken bile geri al durur.
    const at = await X.ver(PER.fasonP, 2);
    await X.tes(at, 1);
    const s7 = semaOzet(X.k.db).ozet;
    const g7 = psqlDene(X.k.db, ["-f", M42G]);
    ok("H-K7 taslak yokken yalnız teslim eki (stk2_iscilik_sinif) varsa da M4-2 geri al YAPILMAZ; şema aynı",
      !g7.ok && /stk2_iscilik_sinif 1 satır/.test(g7.hata) && semaOzet(X.k.db).ozet === s7, kisa(g7.hata, 140));
  } finally { await X.c.end(); }
}

// ════════════════ U — uygunluk (ZORUNLU) + Ö-1 ════════════════
async function grupU() {
  yaz("\n── U — uygunluk: tanımsız / çakışmalı / ücretsiz / iptal ret, çözülünce kabul; personel (Ö-1) ret; başka çalışan; istemci tutarı");
  const X = await kopyaH("hu");
  const c = X.c;
  try {
    const at = await X.ver(PER.fasonP, 12);
    const kT = await X.tes(at, 2); // tanım yokken → tanimsiz
    const g1 = await X.tanim();
    const kS = await X.tes(at, 2); // sabit
    const h = await X.ac(PER.fasonP, X.bugun, X.bugun);
    ok("H-U1 taslak açılır: dönüş {hakedis_id, surum 1, istek}, tutar yok; cari / mali kayıt yok", h.ok && h.s.surum === 1 && /^hkd-/.test(h.s.hakedis_id) && tutarYok(h.s),
      JSON.stringify(h.s || h.ileti));
    const H = h.s.hakedis_id;
    const u1 = await X.ekle(H, kT.kayit, 1);
    ok("H-U2 tanımsız kayıt taslağa ALINMAZ: M2430 «ücret tanımsız»", kodu(u1) === "M2430" && /ücret tanımsız/.test(u1.ileti), `${kodu(u1)} ${kisa(u1.ileti, 140)}`);
    const tm = await fn(c, KUL.yon, "stk2_iscilik_tamamla", { istek: ist("tam"), kayit_id: kT.kayit, birim_ucret: 12, gerekce: "usta ile konuşuldu" });
    const u2 = await X.ekle(H, kT.kayit, 2);
    ok("H-U3 tanımsız kayıt E2'de tamamlanınca (sabit 12) alınır", tm.ok && u2.ok, `${kodu(tm)} ${kodu(u2)} ${kisa(u2.ileti, 100)}`);
    const u3 = await X.ekle(H, kS.kayit, 2);
    ok("H-U4 sabit, fason kayıt alınır; dönüş {hakedis_id, satir_id, surum, istek} — tutar yok", u3.ok && tutarYok(u3.s) && u3.s.surum === 3, JSON.stringify(u3.s || u3.ileti));
    // İptal edilmiş (teslimi geri alınmış) kayıt.
    const kI = await X.tes(at, 1);
    await X.geri(kI.islem);
    const u4 = await X.ekle(H, kI.kayit, 1);
    ok("H-U5 teslimi geri alınmış (iptal) kayıt alınamaz: M2430 «teslim geri alınmış»", kodu(u4) === "M2430" && /geri alınmış/.test(u4.ileti), `${kodu(u4)} ${kisa(u4.ileti, 120)}`);
    // Ö-1: personel (cari tipi Personel, fason değil) — sabit bile olsa alınmaz.
    const atP = await X.ver(PER.u1, 3);
    const kP = await X.tes(atP, 3);
    const hP = await X.ac(PER.u1, X.bugun, X.bugun);
    const u5 = await X.ekle(hP.s.hakedis_id, kP.kayit, 1);
    const kPd = await tek(c, "select durum, usta_rol from stk2_iscilik_kayit where id = $1", [kP.kayit]);
    const adP = await X.adaylar(PER.u1, X.bugun, X.bugun);
    ok("H-U6 (Ö-1) sınıfı tanımsız personelin işi — kayıt SABİT olsa da — alınmaz: M2431 «sınıfı teslim anında tanımsızdı … tahminle sınıflandırılmaz»; aday listesinde alinabilir=false, neden sinif_tanimsiz",
      kPd.durum === "sabit" && kPd.usta_rol === "personel" && kodu(u5) === "M2431" && /teslim anında tanımsızdı/.test(u5.ileti)
      && adP.ok && adP.rows.length === 1 && adP.rows[0].alinabilir === false && adP.rows[0].neden === "sinif_tanimsiz", `${JSON.stringify(kPd)} ${kodu(u5)} ${kisa(u5.ileti, 120)}`);
    // Başka çalışanın kaydı.
    const hT = await X.ac(PER.fasonT, X.bugun, X.bugun);
    const u6 = await X.ekle(hT.s.hakedis_id, kS.kayit, 1);
    ok("H-U7 başka çalışanın kaydı o çalışanın taslağına giremez: M2433", kodu(u6) === "M2433" && /çalışanına ait değil/.test(u6.ileti), `${kodu(u6)} ${kisa(u6.ileti, 120)}`);
    // İstemci tutar / ücret / uygunluk gönderemez.
    const u7 = [];
    for (const ek of [{ tutar: 5 }, { birim_ucret: 99 }, { uygun: true }]) u7.push(await X.ekle(H, kS.kayit, 1, ek));
    ok("H-U8 istemci tutar / birim ücret / uygunluk gönderemez: tanınmayan alan M2420 (sessizce yok sayılmaz)", u7.every((r) => kodu(r) === "M2420"), u7.map(kodu).join(" "));
    // Çakışmalı: aynı kapsamda ücretli + ücretsiz tanım (bozuk veri; tekil dizin kaldırılarak — a4 R grubu kalıbı).
    await c.query("drop index stk2_ucret_tanim_tek");
    await c.query("begin"); await c.query("select set_config('stk2.a4', '1', true)");
    const z = (await c.query("insert into stk2_ucret_tanim (istek, kapsam, adim_turu, proses_id, durum, gerekce) values ('hu-cift', 'genel', 'proses', 'prs-a3-kesim', 'ucretsiz', 'bozuk veri sınaması') returning id")).rows[0].id;
    await c.query("commit");
    const kC1 = await X.tes(at, 2), kC2 = await X.tes(at, 2);
    const dC = await deger(c, "select string_agg(durum, ',' order by id) from stk2_iscilik_kayit where id in ($1, $2)", [kC1.kayit, kC2.kayit]);
    const u8 = await X.ekle(H, kC1.kayit, 1);
    const coz1 = await fn(c, KUL.yon, "stk2_iscilik_cakisma_coz", { istek: ist("cz"), kayit_id: kC1.kayit, tanim_id: g1, birim_ucret: 10, gerekce: "ücretli tanım geçerli" });
    const coz2 = await fn(c, KUL.yon, "stk2_iscilik_cakisma_coz", { istek: ist("cz"), kayit_id: kC2.kayit, tanim_id: z, gerekce: "ücretsiz doğru" });
    const u9 = await X.ekle(H, kC1.kayit, 2);
    const u10 = await X.ekle(H, kC2.kayit, 2);
    ok("H-U9 çakışmalı kayıt alınamaz (M2430 «çakışmalı»); çakışma ücretliye çözülünce alınır; ücretsize çözülen alınamaz (M2430 «ücretsiz»)",
      dC === "cakismali,cakismali" && kodu(u8) === "M2430" && /çakışmalı/.test(u8.ileti) && coz1.ok && coz2.ok && u9.ok && kodu(u10) === "M2430" && /ücretsiz/.test(u10.ileti),
      `${dC} ${kodu(u8)} ${kodu(coz1)} ${kodu(coz2)} ${kodu(u9)} ${kodu(u10)} ${kisa(u10.ileti, 80)}`);
    const ad = await X.adaylar(PER.fasonP, X.bugun, X.bugun);
    const nd = Object.fromEntries((ad.rows || []).map((x) => [x.kayit_id, `${x.alinabilir}:${x.neden || ""}:${x.taslakta}/${x.bekleyen}`]));
    ok("H-U10 aday listesi: dönem içindeki her iptalsiz kayıt — alınabilirlik + neden (ücretsiz), taslakta / bekleyen; iptal kayıt listede yok",
      ad.ok && nd[kT.kayit] === "false::2/0" && nd[kS.kayit] === "false::2/0" && nd[kC1.kayit] === "false::2/0" && nd[kC2.kayit] === "false:ucretsiz:0/2"
      && !(kI.kayit in nd), JSON.stringify(nd));
    await son(X, "H-U11");
  } finally { await c.end(); }
}

// ════════════════ M — kısmi miktar, hassasiyet, tutar, dönem ════════════════
async function grupM() {
  yaz("\n── M — kısmi ayırma (4 + 6 / +1 ret), hassasiyet, son parçada kuruş, Σ ≤ kaynak, dönem dışı açık seçim, önizleme");
  const X = await kopyaH("hm", { birim: 3.3333 });
  const c = X.c;
  try {
    await X.tanim();
    const at = await X.ver(PER.fasonP, 20);
    const k10 = await X.tes(at, 10), k3 = await X.tes(at, 3);
    const kt = await tek(c, "select trim_scale(tutar)::text t10, (select trim_scale(tutar)::text from stk2_iscilik_kayit where id = $2) t3 from stk2_iscilik_kayit where id = $1", [k10.kayit, k3.kayit]);
    const [h1, h2, h3] = [await X.ac(PER.fasonP, X.bugun, X.bugun), await X.ac(PER.fasonP, X.bugun, X.bugun), await X.ac(PER.fasonP, X.bugun, X.bugun)].map((r) => r.s.hakedis_id);
    const m1 = await X.ekle(h1, k10.kayit, 4);
    const m2 = await X.ekle(h2, k10.kayit, 6);
    const m3 = await X.ekle(h3, k10.kayit, 1);
    const s1 = await X.satir(m1.s.satir_id), s2 = await X.satir(m2.s.satir_id);
    const p10 = await X.pay(k10.kayit);
    ok("H-M1 (K-H3) aynı kişiye birden çok taslak; 10 adetlik kayıttan 4 + 6 ayrılır, +1 reddedilir (M2432 bekleyen 0) — sayı taslağa değil miktara bakar",
      m1.ok && m2.ok && kodu(m3) === "M2432" && /bekleyen 0/.test(m3.ileti) && p10.m === "10" && p10.n === 2, `${kodu(m1)} ${kodu(m2)} ${kodu(m3)} ${kisa(m3.ileti, 100)} ${JSON.stringify(p10)}`);
    ok("H-M2 (K-H5) kaynak 10 × 3,3333 = 33,33: ara parça para kuralıyla yuvarlanır (4 × 3,3333 = 13,3332 → 13,33), tamamlayan parça kalanı alır (6 → 20,00, son_parca); Σ = kaynak tutar",
      kt.t10 === "33.33" && s1.t === "13.33" && s1.son_parca === false && s2.t === "20" && s2.son_parca === true && p10.t === "33.33", `${JSON.stringify(kt)} ${JSON.stringify([s1, s2])}`);
    const m4 = await X.ekle(h1, k10.kayit, 1);
    ok("H-M3 aynı taslağa aynı kayıt ikinci kez eklenemez (M2432 «zaten var» — miktar değişikliği çıkar + yeniden ekle)", kodu(m4) === "M2432" && /zaten var/.test(m4.ileti), `${kodu(m4)} ${kisa(m4.ileti, 100)}`);
    const hs = [await X.ekle(h1, k3.kayit, 1.5), await X.ekle(h1, k3.kayit, 0), await X.ekle(h1, k3.kayit, -1), await X.ekle(h1, k3.kayit, "1"), await X.ekle(h1, k3.kayit, 4)];
    ok("H-M4 miktar: teslimde sabitlenen adım 1 iken 1,5 → M2436 (yuvarlanmaz; en yakın geçerli 1 / 2); 0 ve eksi → M2432; metin → M2420; adedi aşan 4 → M2432",
      kodu(hs[0]) === "M2436" && /adımının \(1\) katı değil/.test(hs[0].ileti) && /1 \/ 2/.test(hs[0].ileti) && kodu(hs[1]) === "M2432" && kodu(hs[2]) === "M2432" && kodu(hs[3]) === "M2420" && kodu(hs[4]) === "M2432",
      hs.map(kodu).join(" "));
    // 3 × 3,3333 = 10,00 → üç taslakta 1'er: 3,33 + 3,33 + 3,34.
    const o1 = await X.onizle(k3.kayit, 1);
    const a1 = await X.ekle(h1, k3.kayit, 1), a2 = await X.ekle(h2, k3.kayit, 1);
    const o3 = await X.onizle(k3.kayit, 1);
    const a3 = await X.ekle(h3, k3.kayit, 1);
    const o4 = await X.onizle(k3.kayit, 1);
    const t = [await X.satir(a1.s.satir_id), await X.satir(a2.s.satir_id), await X.satir(a3.s.satir_id)].map((x) => x.t);
    const p3 = await X.pay(k3.kayit);
    ok("H-M5 (K-H5) kaynak 3 × 3,3333 = 10,00, üç taslağa birer: 3,33 + 3,33 + 3,34 (kuruş son parçada); Σ = 10,00", kt.t3 === "10" && esit(t, ["3.33", "3.33", "3.34"]) && p3.t === "10",
      `${JSON.stringify(t)} Σ ${p3.t}`);
    ok("H-M6 (K-H8) önizleme kaydetmeden aynı hesabı verir: ilk 1 → 3,33 (son değil), son 1 → 3,34 son_parca, bekleyen_sonra 0; dolunca alinabilir=false; yazmaz",
      o1.ok && Number(o1.s.tutar) === 3.33 && o1.s.son_parca === false && Number(o3.s.tutar) === 3.34 && o3.s.son_parca === true && Number(o3.s.bekleyen_sonra) === 0
      && o4.s.alinabilir === false && o4.s.neden === "bekleyeni_asiyor", JSON.stringify([o1.s, o3.s, o4.s]).slice(0, 300));
    // Dönem dışı (K-H2): teslim bugün; taslak dönemi geçmiş hafta.
    const [b0, b1] = [await X.gun(-14), await X.gun(-8)];
    const k5 = await X.tes(at, 5);
    const hd = (await X.ac(PER.fasonP, b0, b1)).s.hakedis_id;
    const d1 = await X.ekle(hd, k5.kayit, 2);
    const d2 = await X.ekle(hd, k5.kayit, 2, { donem_disi_gerekce: "  " });
    const d3 = await X.ekle(hd, k5.kayit, 2, { donem_disi_gerekce: "geçen haftanın işi bu hafta teslim edildi" });
    const d4 = await X.ekle(h1, k5.kayit, 1, { donem_disi_gerekce: "gereksiz" });
    const sd = d3.ok ? await X.satir(d3.s.satir_id) : null;
    const tl = await X.taslaklar(PER.fasonP);
    const tlD = (tl.rows || []).find((x) => x.id === hd);
    ok("H-M7 (K-H2) dönem dışı teslim gerekçesiz alınmaz (M2435), boş gerekçe de; gerekçeyle alınır ve satırda donem_disi işaretli; listede dönem dışı satır sayısı ayrı; dönem içine gerekçe gönderilmez (M2435)",
      kodu(d1) === "M2435" && kodu(d2) === "M2435" && d3.ok && sd.donem_disi === true && kodu(d4) === "M2435" && tlD && tlD.donem_disi_satir === 1,
      `${kodu(d1)} ${kodu(d2)} ${kodu(d3)} ${kodu(d4)} ${JSON.stringify(sd)} ${tlD && tlD.donem_disi_satir}`);
    const ad = await X.adaylar(PER.fasonP, b0, b1);
    const ad2 = (ad.rows || []).map((x) => `${x.kayit_id === k5.kayit ? "k5" : x.kayit_id === k10.kayit ? "k10" : x.kayit_id === k3.kayit ? "k3" : "?"}:${x.donem_ici}:${x.bekleyen}`);
    ok("H-M8 geçmiş dönem aday listesi: dönem içinde kayıt yok; dönem dışından yalnız bekleyeni olan (k5, 3 bekleyen, donem_ici=false); dolu kayıtlar (k10, k3) yok",
      ad.ok && esit(ad2, ["k5:false:3"]), JSON.stringify(ad2));
    const ay = await X.ayrinti(h1);
    ok("H-M9 ayrıntı: başlık toplamları (yalnız geçerli satırlar), satırlar teslim zamanı / adım ile; iz olayları; yapan kimliği DÖNMEZ (yapan_ben)",
      ay.ok && Number(ay.s.baslik.toplam_miktar) === 5 && Number(ay.s.baslik.toplam_tutar) === 16.66 && ay.s.satirlar.length === 2
      && ay.s.iz.every((i) => !("yapan" in i) && "yapan_ben" in i) && ay.s.iz.map((i) => i.olay).join(",") === "ac,satir_ekle,satir_ekle",
      JSON.stringify(ay.s && ay.s.baslik).slice(0, 200));
    await son(X, "H-M10");
  } finally { await c.end(); }
}

// ════════════════ S — çıkarma, taslak iptali (K-H4), C: başka tablo yazılmaz ════════════════
async function grupS() {
  yaz("\n── S — çıkarma / iptal miktarı serbest bırakır, gerekçe zorunlu, fiziksel silme yok, iptal başlığı değişmez; cari / fiş / stok yazılmaz");
  const X = await kopyaH("hs");
  const c = X.c;
  try {
    await X.tanim();
    const at = await X.ver(PER.fasonP, 10);
    const k = await X.tes(at, 5);
    const o0 = await digerOzet(c);
    const hA = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id, hB = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    const a = await X.ekle(hA, k.kayit, 5);
    const b0 = await X.ekle(hB, k.kayit, 1);
    const c1 = await X.cikar(hA, a.s.satir_id, { gerekce: " " });
    const c2 = await X.cikar(hA, a.s.satir_id);
    const sa = await X.satir(a.s.satir_id);
    const b1 = await X.ekle(hB, k.kayit, 5);
    ok("H-S1 dolu kayıt başka taslağa giremez (M2432); çıkarma gerekçesiz M2424; gerekçeyle satır 'cikarildi' olur (silinmez, gerekçe saklı) ve 5 adet serbest kalır → diğer taslağa 5 girer",
      kodu(b0) === "M2432" && kodu(c1) === "M2424" && c2.ok && tutarYok(c2.s) && sa.durum === "cikarildi" && /yanlış kayıt/.test(sa.cikis_gerekce) && b1.ok,
      `${kodu(b0)} ${kodu(c1)} ${kodu(c2)} ${JSON.stringify(sa)} ${kodu(b1)}`);
    const c3 = await X.cikar(hA, a.s.satir_id);
    ok("H-S2 çıkarılmış satır yeniden çıkarılamaz (M2433)", kodu(c3) === "M2433", kodu(c3));
    const i1 = await X.iptal(hB, { gerekce: "" });
    const i2 = await fn(c, K.hz, "stk2_hakedis_taslak_iptal", { istek: ist("hti"), hakedis_id: hB, surum: 1, gerekce: "bayat ekran" });
    const i3 = await X.iptal(hB);
    const bB = await X.baslik(hB);
    const sB = await X.satir(b1.s.satir_id);
    const p = await X.pay(k.kayit);
    const a2 = await X.ekle(hA, k.kayit, 5);
    ok("H-S3 (K-H4) iptal: gerekçesiz M2424, bayat sürüm M2434; gerekçeyle başlık 'iptal' (gerekçe saklı), satır 'taslak_iptal', pay serbest (taslakta 0) → ilk taslağa yeniden 5 girer",
      kodu(i1) === "M2424" && kodu(i2) === "M2434" && i3.ok && bB.durum === "iptal" && /yeniden hazırlanacak/.test(bB.iptal_gerekce) && sB.durum === "taslak_iptal"
      && p.m === "0" && a2.ok, `${kodu(i1)} ${kodu(i2)} ${kodu(i3)} ${JSON.stringify(bB)} ${sB.durum} ${p.m} ${kodu(a2)}`);
    const yaz2 = [await X.ekle(hB, k.kayit, 1), await X.cikar(hB, b1.s.satir_id), await X.iptal(hB), await X.gozden(hB)];
    ok("H-S4 iptal edilmiş taslağa ekleme / çıkarma / yeniden iptal / gözden geçirme yapılamaz (M2433)", yaz2.every((r) => kodu(r) === "M2433"), yaz2.map(kodu).join(" "));
    const say = await tek(c, "select (select count(*)::int from stk2_hakedis) h, (select count(*)::int from stk2_hakedis_satir) s, (select string_agg(olay, ',' order by id) from stk2_hakedis_iz) iz");
    ok("H-S5 fiziksel silme yok: 2 başlık, 3 satır (çıkarılmış + taslak iptal + geçerli) kalır; iz tam sırayla", say.h === 2 && say.s === 3
      && say.iz === "ac,ac,satir_ekle,satir_cikar,satir_ekle,iptal,satir_ekle", JSON.stringify(say));
    const tl = await X.taslaklar(PER.fasonP), tlI = await X.taslaklar(PER.fasonP, true);
    ok("H-S6 taslak listesi iptalleri varsayılan olarak göstermez; istenirse gerekçesiyle gösterir", tl.ok && tl.rows.length === 1 && tlI.rows.length === 2
      && tlI.rows.some((x) => x.durum === "iptal" && /yeniden hazırlanacak/.test(x.iptal_gerekce)), `${tl.rows && tl.rows.length} ${tlI.rows && tlI.rows.length}`);
    const o1 = await digerOzet(c);
    const fark = Object.keys(o0).filter((t) => o0[t] !== o1[t]);
    ok("H-C1 taslak aç / satır ekle / çıkar / iptal boyunca hakediş dışındaki HİÇBİR tablo değişmedi (cariler, car_hareket, stk_fis, stk2_* fiş / hareket / işçilik kaydı, tanimlar …) — cari ya da mali fiş yok",
      Object.keys(o0).length > 20 && fark.length === 0 && "car_hareket" in o0 && "stk2_iscilik_kayit" in o0, `${Object.keys(o0).length} tablo; değişen: ${fark.join(",")}`);
    await son(X, "H-S7");
  } finally { await c.end(); }
}

// ════════════════ R — istek kimliği, bayat sürüm, yanıt kaybı ════════════════
async function grupR() {
  yaz("\n── R — aynı istek aynı sonuç, farklı içerik ret, bayat sürüm, yanıt kaybı (işlendi / işlenmedi)");
  const X = await kopyaH("hr");
  const c = X.c;
  try {
    await X.tanim();
    const at = await X.ver(PER.fasonP, 10);
    const k = await X.tes(at, 6);
    const ac = { istek: ist("hac"), personel_id: PER.fasonP, donem_bas: X.bugun, donem_bit: X.bugun };
    const r1 = await fn(c, K.hz, "stk2_hakedis_taslak_ac", ac), r2 = await fn(c, K.hz, "stk2_hakedis_taslak_ac", ac);
    const r3 = await fn(c, K.hz, "stk2_hakedis_taslak_ac", { ...ac, donem_bit: await X.gun(1) });
    ok("H-R1 aynı istek + aynı içerik → ilk sonuç (tek taslak); aynı istek farklı içerik → M2426", r1.ok && r2.ok && esit(r1.s, r2.s) && kodu(r3) === "M2426"
      && (await deger(c, "select count(*)::int from stk2_hakedis")) === 1, `${kodu(r1)} ${kodu(r2)} ${kodu(r3)}`);
    const H = r1.s.hakedis_id;
    const e = { istek: ist("hse"), hakedis_id: H, surum: 1, kayit_id: k.kayit, miktar: 2 };
    const e1 = await fn(c, K.hz, "stk2_hakedis_satir_ekle", e), e2 = await fn(c, K.hz, "stk2_hakedis_satir_ekle", e);
    const e3 = await fn(c, K.hz, "stk2_hakedis_satir_ekle", { ...e, miktar: 3 });
    ok("H-R2 satır ekleme yeniden gönderilince (sürüm artık 2 olsa da) ilk sonuç döner, ikinci satır / ikinci ayırma yok; farklı miktarla aynı istek M2426",
      e1.ok && e2.ok && esit(e1.s, e2.s) && kodu(e3) === "M2426" && (await X.pay(k.kayit)).m === "2", `${kodu(e2)} ${kodu(e3)} pay ${(await X.pay(k.kayit)).m}`);
    const e4 = await fn(c, K.hz, "stk2_hakedis_satir_ekle", { istek: ist("hse"), hakedis_id: H, surum: 1, kayit_id: k.kayit, miktar: 1 });
    ok("H-R3 bayat sürümle (ekran 1, güncel 2) yeni istek: M2434 «listeyi yenileyin», yazma yok", kodu(e4) === "M2434" && /yenileyin/.test(e4.ileti), `${kodu(e4)} ${kisa(e4.ileti, 100)}`);
    // Yanıt kaybı 1: istek işlendi, yanıt istemciye ulaşmadı → sonuç sorgusu ilk sonucu verir; yeniden gönderim de.
    const y = { istek: ist("hsc"), hakedis_id: H, surum: 2, satir_id: e1.s.satir_id, gerekce: "yanıt kaybı sınaması" };
    const ilk = await fn(c, K.hz, "stk2_hakedis_satir_cikar", y); // kesinleşti; dönüş "kayboldu"
    const sor = await oturumSql(c, K.hz, "select stk2_hakedis_istek_sonuc($1) r", [y.istek]);
    const tekrar = await fn(c, K.hz, "stk2_hakedis_satir_cikar", y);
    ok("H-R4 yanıt kaybı (işlendi): sonuç sorgusu {islem, sonuc} ilk sonucu verir; aynı istekle yeniden gönderim ikinci kez çıkarmaz, ilk sonucu döner",
      ilk.ok && sor.ok && sor.rows[0].r.islem === "hakedis_satir_cikar" && esit(sor.rows[0].r.sonuc, ilk.s) && tekrar.ok && esit(tekrar.s, ilk.s)
      && (await deger(c, "select count(*)::int from stk2_hakedis_iz where olay = 'satir_cikar'")) === 1, JSON.stringify(sor.rows && sor.rows[0]));
    // Yanıt kaybı 2: işlem düştü (geri sarıldı) → sorgu boş; aynı istek yeniden gönderilince işlenir.
    const y2 = { istek: ist("hse"), hakedis_id: H, surum: 3, kayit_id: k.kayit, miktar: 4 };
    const dus = await fn(c, K.hz, "stk2_hakedis_satir_ekle", y2, { kesinlestir: false });
    const sor2 = await oturumSql(c, K.hz, "select stk2_hakedis_istek_sonuc($1) r", [y2.istek]);
    const yeni = await fn(c, K.hz, "stk2_hakedis_satir_ekle", y2);
    ok("H-R5 yanıt kaybı (işlenmedi — işlem geri sarıldı): sonuç sorgusu null; aynı istekle yeniden gönderim işlenir (pay 4)", dus.ok && sor2.ok && sor2.rows[0].r === null
      && yeni.ok && (await X.pay(k.kayit)).m === "4", `${kodu(dus)} ${JSON.stringify(sor2.rows && sor2.rows[0])} ${kodu(yeni)}`);
    const sor3 = await oturumSql(c, K.gor, "select stk2_hakedis_istek_sonuc($1) r", [y2.istek]);
    ok("H-R6 sonuç sorgusu hazırlama yetkisi ister (ücret gören ama hazırlamayan: 42501)", kodu(sor3) === "42501", kodu(sor3));
    await son(X, "H-R7");
  } finally { await c.end(); }
}

// ════════════════ E — eşzamanlılık ════════════════
async function grupE() {
  yaz("\n── E — iki oturum: son miktar, aynı taslak, ilk işlem düşerse, aynı istek, teslim geri alma ↔ ekleme (iki sıra), taslak iptali ↔ ekleme");
  const X = await kopyaH("he");
  const c = X.c, c2 = await baglan(X.k.db), g = await baglan(X.k.db);
  try {
    await X.tanim();
    const at = await X.ver(PER.fasonP, 20);
    const ac = async (cl, eposta) => {
      await cl.query("begin");
      if (eposta) {
        await cl.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
        await cl.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
      }
      await cl.query("set local lock_timeout = '15s'");
      if (eposta) await cl.query("set local role authenticated");
    };
    const cagirTx = (cl, ad, yuk) => deneTx(cl, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
    const bekliyorMu = async (cl) => {
      for (let i = 0; i < 40; i++) {
        if ((await deger(g, "select wait_event_type from pg_stat_activity where pid = $1", [cl.processID])) === "Lock") return true;
        await new Promise((r) => setTimeout(r, 50));
      }
      return false;
    };
    // A (c) çağırır ve işlemi açık tutar; B (c2) bekler; A kesinleşir / geri sarılır; B kendi sonucuyla kapanır.
    async function yaris(ea, fa, ya, eb, fb, yb, { aSonu = "commit" } = {}) {
      await ac(c, ea); const ra = await cagirTx(c, fa, ya);
      await ac(c2, eb); const pb = cagirTx(c2, fb, yb);
      const bekledi = await bekliyorMu(c2);
      await c.query(ra.ok && aSonu === "commit" ? "commit" : "rollback");
      const rb = await pb;
      await c2.query(rb.ok ? "commit" : "rollback");
      return { ra, rb, bekledi };
    }
    const oz = (y) => `A ${kodu(y.ra)} ${y.ra.ok ? "" : kisa(y.ra.ileti, 60)} · B ${kodu(y.rb)} ${kisa(y.rb.ileti, 90)} · bekledi ${y.bekledi}`;
    const S = async (h) => X.surum(h);
    const E = async (h, kayit, miktar) => ({ istek: ist("hse"), hakedis_id: h, surum: await S(h), kayit_id: kayit, miktar });
    const yeniT = async () => (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;

    // E1: iki hazırlayıcı aynı kaydın SON 3 adedini iki ayrı taslağa aynı anda ister.
    const k1 = await X.tes(at, 3);
    const [t1, t2, t3] = [await yeniT(), await yeniT(), await yeniT()];
    await X.ekle(t3, k1.kayit, 1);
    const y1 = await yaris(K.hz, "stk2_hakedis_satir_ekle", await E(t1, k1.kayit, 2), K.hz2, "stk2_hakedis_satir_ekle", await E(t2, k1.kayit, 2));
    const p1 = await X.pay(k1.kayit);
    ok("H-E1 iki kişi aynı kaydın son 2 adedini iki taslağa aynı anda ister: B kayıt kilidinde bekler; A alır; B M2432 (bekleyen 0); Σ = 3 = adet (çift ayırma yok)",
      y1.bekledi && y1.ra.ok && kodu(y1.rb) === "M2432" && /bekleyen 0/.test(y1.rb.ileti) && p1.m === "3", `${oz(y1)} pay ${p1.m}`);
    // E2: aynı taslağa iki farklı kayıt, aynı (ekranın gördüğü) sürümle.
    const kA = await X.tes(at, 1), kB = await X.tes(at, 1);
    const t4 = await yeniT();
    const y2 = await yaris(K.hz, "stk2_hakedis_satir_ekle", await E(t4, kA.kayit, 1), K.hz2, "stk2_hakedis_satir_ekle", await E(t4, kB.kayit, 1));
    ok("H-E2 aynı taslağa aynı sürümle iki ekleme (farklı kayıtlar): B taslak kilidinde bekler; A yazar; B M2434 (bayat ekran) — kaybolan güncelleme yok",
      y2.bekledi && y2.ra.ok && kodu(y2.rb) === "M2434" && (await X.pay(kB.kayit)).m === "0", oz(y2));
    // E3: A düşerse B geçer.
    const kC = await X.tes(at, 2);
    const [t5, t6] = [await yeniT(), await yeniT()];
    const y3 = await yaris(K.hz, "stk2_hakedis_satir_ekle", await E(t5, kC.kayit, 2), K.hz2, "stk2_hakedis_satir_ekle", await E(t6, kC.kayit, 2), { aSonu: "rollback" });
    const p3 = await tek(c, "select s.hakedis_id h, trim_scale(s.miktar)::text m from stk2_hakedis_satir s where s.kayit_id = $1", [kC.kayit]);
    ok("H-E3 ilk işlem kesinleşmeden düşerse bekleyen ikinci geçer: yalnız B'nin satırı var (2); A'dan iz / istek kalmaz",
      y3.bekledi && y3.ra.ok && y3.rb.ok && p3 && p3.h === t6 && p3.m === "2" && (await deger(c, "select count(*)::int from stk2_hakedis_istek where sonuc ->> 'hakedis_id' = $1 and islem = 'hakedis_satir_ekle'", [t5])) === 0,
      `${oz(y3)} ${JSON.stringify(p3)}`);
    // E4: aynı istek iki kez (ilki yanıt beklerken yeniden gönderim).
    const kD = await X.tes(at, 1);
    const t7 = await yeniT();
    const ayni = await E(t7, kD.kayit, 1);
    const y4 = await yaris(K.hz, "stk2_hakedis_satir_ekle", ayni, K.hz, "stk2_hakedis_satir_ekle", ayni);
    ok("H-E4 aynı istek ilki sürerken yeniden gelir: ikinci bekler ve İLK SONUCU alır (hata değil); tek satır, tek istek kaydı",
      y4.bekledi && y4.ra.ok && y4.rb.ok && esit(y4.ra.s, y4.rb.s) && (await X.pay(kD.kayit)).n === 1
      && (await deger(c, "select count(*)::int from stk2_hakedis_istek where istek = $1", [ayni.istek])) === 1, oz(y4));
    // E5: ekleme açıkken teslim geri alınır → geri alma bekler, sonra payı düşürür (K-H6).
    const kE = await X.tes(at, 1);
    const t8 = await yeniT();
    const y5 = await yaris(K.hz, "stk2_hakedis_satir_ekle", await E(t8, kE.kayit, 1), null, "stk2_uretim_geri_al", GERI(kE.islem));
    const sE = await tek(c, "select durum from stk2_hakedis_satir where kayit_id = $1", [kE.kayit]);
    const bE = await X.baslik(t8);
    ok("H-E5 ekleme işlemi açıkken teslim geri alınır: geri alma kayıt kilidinde bekler; ekleme kesinleşince geri alma geçer ve pay aynı işlemde DÜŞER ('dustu'), taslak «değişti»",
      y5.bekledi && y5.ra.ok && y5.rb.ok && sE.durum === "dustu" && bE.degisti === true, `${oz(y5)} ${JSON.stringify(sE)} ${JSON.stringify(bE)}`);
    // E6: ters sıra — geri alma açıkken ekleme gelir → bekler, sonra M2430 (iptal).
    const kF = await X.tes(at, 1);
    const t9 = await yeniT();
    const y6 = await yaris(null, "stk2_uretim_geri_al", GERI(kF.islem), K.hz, "stk2_hakedis_satir_ekle", await E(t9, kF.kayit, 1));
    ok("H-E6 ters sıra: geri alma açıkken ekleme gelir → bekler; geri alma kesinleşince ekleme M2430 «teslim geri alınmış» — iptal kayda pay yazılmaz",
      y6.bekledi && y6.ra.ok && kodu(y6.rb) === "M2430" && /geri alınmış/.test(y6.rb.ileti) && (await X.pay(kF.kayit)).n === 0, oz(y6));
    // E7: taslak iptali ↔ aynı taslağa ekleme.
    const kG = await X.tes(at, 1), kH = await X.tes(at, 1);
    const t10 = await yeniT();
    await X.ekle(t10, kG.kayit, 1);
    const y7 = await yaris(K.hz, "stk2_hakedis_taslak_iptal", { istek: ist("hti"), hakedis_id: t10, surum: await S(t10), gerekce: "yarış sınaması" },
      K.hz2, "stk2_hakedis_satir_ekle", await E(t10, kH.kayit, 1));
    ok("H-E7 taslak iptali açıkken aynı taslağa ekleme: ekleme bekler; iptal kesinleşince ekleme M2433 (taslak iptal) — iptal taslağa satır girmez, kayıtlar serbest",
      y7.bekledi && y7.ra.ok && kodu(y7.rb) === "M2433" && (await X.pay(kG.kayit)).n === 0 && (await X.pay(kH.kayit)).n === 0, oz(y7));
    // E8: aynı kayıt — çıkarma ↔ başka taslağa ekleme (çıkarma kesinleşince serbest kalan miktar alınır).
    const kI = await X.tes(at, 2);
    const [t11, t12] = [await yeniT(), await yeniT()];
    const sI = await X.ekle(t11, kI.kayit, 2);
    const y8 = await yaris(K.hz, "stk2_hakedis_satir_cikar", { istek: ist("hsc"), hakedis_id: t11, surum: await S(t11), satir_id: sI.s.satir_id, gerekce: "başka taslağa" },
      K.hz2, "stk2_hakedis_satir_ekle", await E(t12, kI.kayit, 2));
    ok("H-E8 çıkarma açıkken başka taslak aynı kaydı ister: bekler; çıkarma kesinleşince serbest kalan 2 adet alınır (Σ = 2)", y8.bekledi && y8.ra.ok && y8.rb.ok
      && (await X.pay(kI.kayit)).m === "2", oz(y8));
    await son(X, "H-E9");
  } finally { await c2.end().catch(() => {}); await g.end().catch(() => {}); await c.end(); }
}

// ════════════════ G — K-H6: taslaktaki teslim geri alınınca ════════════════
async function grupG() {
  yaz("\n── G — teslim geri alınınca pay aynı işlemde düşer, taslak «değişti», geçmiş saklı; kısmi; iptal taslak; hakedişsiz geri alma");
  const X = await kopyaH("hg");
  const c = X.c;
  try {
    await X.tanim();
    const at = await X.ver(PER.fasonP, 20);
    const k1 = await X.tes(at, 5), k2 = await X.tes(at, 3);
    const h = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    const s1 = await X.ekle(h, k1.kayit, 5), s2 = await X.ekle(h, k2.kayit, 3);
    const sur0 = await X.surum(h);
    await X.geri(k1.islem);
    const b = await X.baslik(h);
    const iz = await tek(c, "select olay, gerekce, eski from stk2_hakedis_iz where hakedis_id = $1 order by id desc limit 1", [h]);
    const [d1, d2] = [await X.satir(s1.s.satir_id), await X.satir(s2.s.satir_id)];
    ok("H-G1 (K-H6) taslaktaki teslim geri alınınca aynı işlemde: satır 'dustu' (silinmez, miktar / tutar saklı), diğer satır geçerli; başlık «değişti — yeniden kontrol gerekli», sürüm +1; iz 'satir_dustu' gerekçeli",
      d1.durum === "dustu" && d1.m === "5" && d2.durum === "gecerli" && b.degisti === true && /yeniden kontrol gerekli/.test(b.degisti_neden) && b.surum === sur0 + 1
      && iz.olay === "satir_dustu" && /Teslim geri alındı/.test(iz.gerekce) && Number(iz.eski.miktar) === 5, `${JSON.stringify([d1, d2])} ${JSON.stringify(b)} ${JSON.stringify(iz)}`);
    const tl = (await X.taslaklar(PER.fasonP)).rows.find((x) => x.id === h);
    ok("H-G2 taslak listesinde «değişti» işareti + toplam yalnız geçerli satır (3 adet)", tl.degisti === true && Number(tl.toplam_miktar) === 3 && tl.satir_sayisi === 1, JSON.stringify(tl).slice(0, 200));
    const g1 = await fn(c, K.hz, "stk2_hakedis_gozden_gecir", { istek: ist("hgg"), hakedis_id: h, surum: sur0 });
    const g2 = await X.gozden(h);
    const g3 = await X.gozden(h);
    const b2 = await X.baslik(h);
    ok("H-G3 gözden geçirme: bayat sürümle M2434; güncel sürümle işaret kalkar (iz 'gozden_gecir'); işaret yokken ikinci kez M2433", kodu(g1) === "M2434" && g2.ok
      && kodu(g3) === "M2433" && b2.degisti === false && b2.degisti_neden === null, `${kodu(g1)} ${kodu(g2)} ${kodu(g3)} ${JSON.stringify(b2)}`);
    // Kısmi: bir kayıt iki taslağa bölünmüş (2 + 3), biri iptal edilmiş bir taslakta da eski satırı var.
    const k3 = await X.tes(at, 5);
    const [hA, hB, hC] = [(await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id, (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id, (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id];
    const sC = await X.ekle(hC, k3.kayit, 1); await X.iptal(hC);
    const sA = await X.ekle(hA, k3.kayit, 2), sB = await X.ekle(hB, k3.kayit, 3);
    const surC = await X.surum(hC);
    await X.geri(k3.islem);
    const [dA, dB, dC] = [await X.satir(sA.s.satir_id), await X.satir(sB.s.satir_id), await X.satir(sC.s.satir_id)];
    const [bA, bB, bC] = [await X.baslik(hA), await X.baslik(hB), await X.baslik(hC)];
    ok("H-G4 kısmi: iki taslağa bölünmüş kaydın teslimi geri alınınca iki pay da düşer, iki taslak «değişti»; iptal edilmiş taslaktaki eski satır ve başlığı DEĞİŞMEZ",
      dA.durum === "dustu" && dB.durum === "dustu" && bA.degisti && bB.degisti && dC.durum === "taslak_iptal" && bC.durum === "iptal" && bC.surum === surC && !bC.degisti,
      `${dA.durum} ${dB.durum} ${dC.durum} ${bA.degisti} ${bB.degisti} ${JSON.stringify(bC)}`);
    // Hakedişsiz geri alma (regresyon): M4 davranışı aynı.
    const k4 = await X.tes(at, 2);
    const h0 = await tek(c, "select count(*)::int n, sum(surum)::int s from stk2_hakedis");
    const gg = await F_.geri(c, GERI(k4.islem));
    const h1 = await tek(c, "select count(*)::int n, sum(surum)::int s from stk2_hakedis");
    const ki = await tek(c, "select iptal from stk2_iscilik_kayit where id = $1", [k4.kayit]);
    ok("H-G5 hiçbir taslakta olmayan teslimin geri alınması değişmedi (kayıt iptal; hakediş tablolarına dokunulmaz)", gg.ok && ki.iptal === true && esit(h0, h1), `${kodu(gg)} ${JSON.stringify([h0, h1])}`);
    const ad = await X.adaylar(PER.fasonP, X.bugun, X.bugun);
    ok("H-G6 geri alınan kayıtlar aday listesinde yok; kalan satırın kaydı (k2) dolu görünür", ad.ok && !ad.rows.some((x) => [k1.kayit, k3.kayit, k4.kayit].includes(x.kayit_id))
      && ad.rows.some((x) => x.kayit_id === k2.kayit && Number(x.taslakta) === 3 && Number(x.bekleyen) === 0), JSON.stringify(ad.rows && ad.rows.map((x) => x.kayit_id)));
    await son(X, "H-G7");
  } finally { await c.end(); }
}

// ════════════════ O — yetki, gizlilik, doğrudan yazma, iletiler ════════════════
async function grupO() {
  yaz("\n── O — K-H1 yetki matrisi, hazırlama başka yetki vermez, doğrudan yazma, ileti / dönüş tutarsız");
  const X = await kopyaH("ho");
  const c = X.c;
  try {
    await X.tanim();
    const at = await X.ver(PER.fasonP, 10);
    const k = await X.tes(at, 4);
    const H = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    await X.ekle(H, k.kayit, 1);
    const dene_ = async (e) => [
      await X.ac(PER.fasonP, X.bugun, X.bugun, e), await X.ekle(H, k.kayit, 1, {}, e), await X.adaylar(PER.fasonP, X.bugun, X.bugun, e), await X.onizle(k.kayit, 1, e),
      await X.taslaklar(PER.fasonP, false, e), await X.ayrinti(H, e), await X.gozden(H, {}, e), await X.iptal(H, {}, e)];
    const sonuc = {};
    for (const [ad, e] of [["yalniz_hazirla", K.hzY], ["belgesiz", K.hzG], ["gor_belge", K.gor], ["uretim", KUL.urt], ["stok_gor", KUL.gor]]) sonuc[ad] = (await dene_(e)).map(kodu);
    ok("H-O1 (K-H1) hazırla + ücret görme + Üretim / Cari görüntüleme birlikte gerekir: yalnız hazırla, belgesiz hazırla, hazırlamasız görücü, üretim / stok kullanıcıları — 8 ucun hepsinde 42501, satır / sayı dönmez",
      Object.values(sonuc).every((l) => l.every((x) => x === "42501")), JSON.stringify(sonuc));
    const yon = await X.adaylar(PER.fasonP, X.bugun, X.bugun, KUL.yon);
    ok("H-O2 Yönetici her şeye sahip (yetki_var_mi): aday listesi okunur", yon.ok && yon.rows.length === 1, kodu(yon));
    const baska = [await fn(c, K.hz, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 11 })),
      await fn(c, K.hz, "stk2_iscilik_tamamla", { istek: ist("tam"), kayit_id: k.kayit, birim_ucret: 6, gerekce: "x" }),
      await fn(c, K.hz, "stk2_iscilik_ucretsiz_dogrula", { istek: ist("dog"), kayit_id: k.kayit, gerekce: "x" }),
      await oturumSql(c, K.hz, "update stk2_hakedis set durum = 'iptal' where id = $1", [H])];
    ok("H-O3 hazırlama yetkisi başka yetki VERMEZ: ücret tanımlama / tamamlama / ücretsiz doğrulama 42501; tabloya doğrudan yazma 42501 (onay / ödeme ucu bu dilimde yok)",
      baska.every((r) => kodu(r) === "42501"), baska.map(kodu).join(" "));
    // Sahibi (oturumsuz) bile bayraksız yazamaz; bayrakla da izinsiz geçişler ret.
    const dog = [await dene(c, "update stk2_hakedis set degisti = false where id = $1", [H]),
      await dene(c, "delete from stk2_hakedis_iz"),
      await dene(c, "insert into stk2_hakedis_satir (hakedis_id, kayit_id, miktar, birim_ucret, tutar, son_parca, donem_disi) values ($1, $2, 1, 10, 10, false, false)", [H, k.kayit])];
    await c.query("begin"); await c.query("select set_config('stk2.a4h', '1', true)");
    const bay = [];
    for (const sql of ["update stk2_hakedis_satir set miktar = 3 where hakedis_id = $1", "update stk2_hakedis_satir set tutar = 0 where hakedis_id = $1",
      "update stk2_hakedis set personel_id = 'per-a3-ft', surum = surum + 1 where id = $1", "update stk2_hakedis set degisti = false where id = $1",
      "delete from stk2_hakedis_satir where hakedis_id = $1", "update stk2_hakedis_iz set gerekce = 'x' where hakedis_id = $1"]) {
      await c.query("savepoint s"); bay.push(await dene(c, sql, [H])); await c.query("rollback to savepoint s");
    }
    await c.query("rollback");
    ok("H-O4 doğrudan yazma: bayraksız her yazma M2425; bayrakla bile satır miktarı / tutarı, başlığın kişisi, sürümsüz başlık değişikliği, silme, iz değişikliği M2425",
      dog.every((r) => kodu(r) === "M2425") && bay.every((r) => kodu(r) === "M2425"), `${dog.map(kodu).join(" ")} | ${bay.map(kodu).join(" ")}`);
    const sql = fs.readFileSync(M42, "utf8");
    const iletiler = [...sql.matchAll(/raise exception '([^']*(?:''[^']*)*)'([^;]*);/g)].map((m) => ({ metin: m[1], arg: m[2] }));
    const sizan = iletiler.filter((x) => /birim_ucret|tutar|ucret/.test(x.arg.replace(/using errcode[^;]*/, "")));
    // Dönüşler İŞLEM ADIYLA denetlenir (yalnız sayı değil). Beklenen liste: M4-2'nin 10 yazma ucu; M42_YOL M4-2 + M4-3 birleşik dosyaysa
    // (9. tur) ek olarak M4-3'ün yeniden tanımladığı gözden geçirme gövdesi + onay + red. Başka her dönüş ya da eksik ad başarısızlıktır.
    const donus = [...sql.matchAll(/istek_kapat\(p, '([a-z_]+)',\s*(?:\n\s*)?jsonb_build_object\(([^;]*)\)\);/g)].map((m) => ({ islem: m[1], govde: m[2] }));
    const M43_DOSYADA = /create function public\.stk2_hakedis_onayla\(/.test(sql);
    const DONUS_BEK = ["bolum_proses_bagla", "bolum_proses_kaldir", "calisan_sinif_kaldir", "calisan_sinif_tanimla", "hakedis_ac", "hakedis_gozden_gecir",
      "hakedis_iptal", "hakedis_satir_cikar", "hakedis_satir_ekle", "iscilik_sinif_dogrula", ...(M43_DOSYADA ? ["hakedis_gozden_gecir", "onay_hakedis", "red_hakedis"] : [])].sort();
    const donusAd = donus.map((d) => d.islem).sort();
    const donusSizan = donus.filter((d) => /tutar|ucret/.test(d.govde)).map((d) => d.islem);
    ok(`H-O5 ${M43_DOSYADA ? "M4-2 + M4-3" : "M4-2"} hata iletilerinin hiçbir argümanı ücret / tutar değildir; yazma uçlarının dönüşleri işlem adıyla beklenen listeye birebir eşit (${M43_DOSYADA ? "10 dilim 2 ucu + M4-3 gözden geçirme gövdesi + onay + red" : "5 taslak + 5 sınıf"}) ve hiçbiri tutar / ücret anahtarı taşımaz`,
      iletiler.length > 25 && sizan.length === 0 && esit(donusAd, DONUS_BEK) && donusSizan.length === 0,
      `${iletiler.length} ileti; dönüş ${donusAd.join(",")}${esit(donusAd, DONUS_BEK) ? "" : " ≠ beklenen " + DONUS_BEK.join(",")}; sızan ileti ${JSON.stringify(sizan).slice(0, 160)}; tutarlı dönüş ${donusSizan.join(",") || "yok"}`);
    await son(X, "H-O6");
  } finally { await c.end(); }
}

// ════════════════ D — denetim görünümü + taslak dışı başlık ════════════════
async function grupD() {
  yaz("\n── D — denetim görünümü bozuk veride satır verir; taslak dışı başlıktaki etkin pay teslim geri almayı durdurur (kesin hakediş yolu kapalı)");
  const X = await kopyaH("hd");
  const c = X.c;
  try {
    await X.tanim();
    const at = await X.ver(PER.fasonP, 10);
    const k = await X.tes(at, 4), k2 = await X.tes(at, 2);
    const H = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    await X.ekle(H, k.kayit, 4);
    const H2 = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    await X.ekle(H2, k2.kayit, 2);
    const d0 = await X.denetim();
    await c.query("set session_replication_role = replica"); // yalnız bozuk veri kurmak için (tetikleyiciler atlanır)
    await c.query("update stk2_hakedis_satir set miktar = 9, tutar = 99 where hakedis_id = $1", [H]);
    await c.query("update stk2_hakedis set durum = 'iptal', iptal_zamani = now(), iptal_gerekce = 'bozuk' where id = $1", [H2]);
    await c.query("set session_replication_role = origin");
    const d1 = (await X.denetim()).map((x) => x.kural).sort();
    ok("H-D1 denetim görünümü temizken 0 satır; bozuk veride MB-3 (ayrılan > adet), tutar > kaynak, iptal taslakta etkin satır satırları verir",
      d0.length === 0 && d1.includes("MB-3 ayrılan > hakedişe esas") && d1.includes("parça tutarları > kaynak tutar") && d1.includes("iptal taslakta etkin satır"), JSON.stringify(d1));
    const g = await F_.geri(c, GERI(k2.islem));
    const ki = await tek(c, "select iptal from stk2_iscilik_kayit where id = $1", [k2.kayit]);
    ok("H-D2 (K-H6 sınırı) taslak olmayan başlıkta etkin pay varken teslim geri alma durur (M2437 «düzeltme belgesi gerekir») ve hiçbir şey değişmez — kesinleşmiş hakediş bu yolla değişmeyecek",
      kodu(g) === "M2437" && /taslak dışındaki/.test(g.ileti) && ki.iptal === false, `${kodu(g)} ${kisa(g.ileti, 140)}`);
  } finally { await c.end(); }
}


// ════════════════ Y — 2. tur: para kuralıyla yuvarlama, son parça, sınırlama, yeniden paylaştırma ════════════════
async function grupY() {
  yaz("\n── Y — ara parça TRY kuralıyla (2 ondalık, yarım yukarı), son parça kuruşu kapatır, kalanla sınırlama; çıkar / iptal / yeniden paylaştırmada Σ ≤ kaynak");
  const X = await kopyaH("hy", { birim: 1.005 });
  const c = X.c;
  try {
    await X.tanim();
    const at = await X.ver(PER.fasonP, 12);
    const k = await X.tes(at, 3);
    const kt = await deger(c, "select trim_scale(tutar)::text from stk2_iscilik_kayit where id = $1", [k.kayit]);
    const izler = [];
    const izle = async () => { const p = await X.pay(k.kayit); izler.push(p.t); return p; };
    const [h1, h2, h3] = [await X.ac(PER.fasonP, X.bugun, X.bugun), await X.ac(PER.fasonP, X.bugun, X.bugun), await X.ac(PER.fasonP, X.bugun, X.bugun)].map((r) => r.s.hakedis_id);
    const o1 = await X.onizle(k.kayit, 1);
    const a1 = await X.ekle(h1, k.kayit, 1); await izle();
    const a2 = await X.ekle(h2, k.kayit, 1); await izle();
    const a3 = await X.ekle(h3, k.kayit, 1); const p3 = await izle();
    const t = [await X.satir(a1.s.satir_id), await X.satir(a2.s.satir_id), await X.satir(a3.s.satir_id)].map((x) => x.t);
    ok("H-Y1 kaynak 3 × 1,005 = 3,015 → 3,02 (M4 kuralı); ara parça 1 × 1,005 → 1,01 (TRY 2 ondalık, yarım yukarı — aşağı kesme 1,00 verirdi), ikinci 1,01; son parça kalanı alır 1,00; Σ = 3,02; önizleme aynı (1,01, sinirlandi=false)",
      kt === "3.02" && esit(t, ["1.01", "1.01", "1"]) && p3.t === "3.02" && o1.ok && Number(o1.s.tutar) === 1.01 && o1.s.sinirlandi === false,
      `kaynak ${kt} parçalar ${JSON.stringify(t)} Σ ${p3.t} önizleme ${o1.s && o1.s.tutar}`);
    // Çıkar + yeniden ekle: serbest kalan pay son parça olur, kalanı alır.
    const c1 = await X.cikar(h1, a1.s.satir_id); const pc = await izle();
    const a4 = await X.ekle(h1, k.kayit, 1); const pa4 = await izle();
    const s4 = await X.satir(a4.s.satir_id);
    ok("H-Y2 ilk ara parça (1,01) çıkarılınca Σ = 2,01 ≤ 3,02; aynı adet yeniden eklenince kaydı tamamladığı için kalanı alır (1,01, son_parca); Σ = 3,02 tam",
      c1.ok && pc.t === "2.01" && a4.ok && s4.t === "1.01" && s4.son_parca === true && pa4.t === "3.02", `${pc.t} → ${JSON.stringify(s4)} Σ ${pa4.t}`);
    // Taslak iptali + yeniden paylaştırma.
    const i2 = await X.iptal(h2); const pi = await izle();
    const h4 = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    const a5 = await X.ekle(h4, k.kayit, 1); const pa5 = await izle();
    ok("H-Y3 bir taslak iptal edilince (1,01 serbest) Σ = 2,01; serbest adet başka taslağa yeniden paylaştırılınca son parça kalanı alır; Σ = 3,02 tam — her adımda Σ ≤ kaynak",
      i2.ok && pi.t === "2.01" && a5.ok && (await X.satir(a5.s.satir_id)).t === "1.01" && pa5.t === "3.02" && izler.every((x) => Number(x) <= 3.02),
      `Σ izi ${izler.join(" → ")}`);
    // Birden çok adet tek parçada: 4 × 1,005 = 4,02 kaynak; 3 adet → 3,015 → 3,02 (ara), son 1 → 1,00.
    const k2 = await X.tes(at, 4);
    const h5 = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id, h6 = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    const b1 = await X.ekle(h5, k2.kayit, 3), b2 = await X.ekle(h6, k2.kayit, 1);
    const tb = [await X.satir(b1.s.satir_id), await X.satir(b2.s.satir_id)].map((x) => x.t);
    ok("H-Y4 kaynak 4 × 1,005 = 4,02; 3 adetlik ara parça 3,015 → 3,02 (yarım yukarı), son 1 adet kalanı alır 1,00; Σ = 4,02",
      esit(tb, ["3.02", "1"]) && (await X.pay(k2.kayit)).t === "4.02", JSON.stringify(tb));
    await son(X, "H-Y5");
  } finally { await c.end(); }
  // Sınırlama: kaynak 4 × 0,0055 = 0,022 → 0,02; her ara parça 0,0055 → 0,01 (yarım yukarı). Üçüncü parça kalanı (0) aşardı → 0 ile sınırlanır.
  const Z = await kopyaH("hy2", { birim: 0.0055 });
  try {
    await Z.tanim();
    const at = await Z.ver(PER.fasonP, 8);
    const k = await Z.tes(at, 4);
    const kt = await deger(Z.c, "select trim_scale(tutar)::text from stk2_iscilik_kayit where id = $1", [k.kayit]);
    const h = [];
    for (let i = 0; i < 4; i++) h.push((await Z.ac(PER.fasonP, Z.bugun, Z.bugun)).s.hakedis_id);
    const izler = [];
    const sat = [];
    let o3 = null;
    for (let i = 0; i < 4; i++) {
      if (i === 2) o3 = await Z.onizle(k.kayit, 1);
      const r = await Z.ekle(h[i], k.kayit, 1);
      sat.push(r.ok ? await tek(Z.c, "select trim_scale(tutar)::text t, son_parca, sinirlandi from stk2_hakedis_satir where id = $1", [r.s.satir_id]) : kodu(r));
      izler.push((await Z.pay(k.kayit)).t);
    }
    const iz3 = await tek(Z.c, "select yeni from stk2_hakedis_iz where hakedis_id = $1 and olay = 'satir_ekle'", [h[2]]);
    ok("H-Y6 kaynak 4 × 0,0055 = 0,02; ara parçalar 0,01 + 0,01; üçüncü parçanın yuvarlanmış değeri (0,01) kalanı (0) aşardı → 0 ile SINIRLANIR (satırda ve izde sinirlandi=true, önizleme de gösterir); son parça 0; Σ hiçbir adımda 0,02'yi aşmaz",
      kt === "0.02" && esit(sat.map((x) => x.t), ["0.01", "0.01", "0", "0"]) && sat[2].sinirlandi === true && sat[0].sinirlandi === false && sat[3].son_parca === true
      && iz3.yeni.sinirlandi === true && o3.ok && o3.s.sinirlandi === true && Number(o3.s.tutar) === 0 && izler.every((x) => Number(x) <= 0.02) && izler[3] === "0.02",
      `kaynak ${kt} ${JSON.stringify(sat)} Σ ${izler.join(" → ")}`);
    // Ekran alanları (3. tur): kaynak / ayrılan / kalan tutar; sıfır tutarlı kuruş payı "ücretsiz iş" sayılmaz.
    const ay3 = await Z.ayrinti(h[2]);
    const sa3 = ay3.ok && ay3.s.satirlar[0];
    const ad3 = await Z.adaylar(PER.fasonP, Z.bugun, Z.bugun);
    const aR = ad3.ok && ad3.rows.find((x) => x.kayit_id === k.kayit);
    const sa0 = (await Z.ayrinti(h[0])).s.satirlar[0];
    ok("H-Y6b ekran alanları: önizleme kaynak 0,02 / ayrılmış 0,02 / kalan önce 0 / sonra 0 ve sifir_tutar_nedeni kurus_kalan_sifir; ayrıntı satırında kaynak adet 4, kaynak tutar 0,02, birim adı ve sifir_tutar_nedeni; 0,01'lik satırda neden YOK; aday satırında ayrılan 0,02 / kalan 0, durum 'sabit' (ücretsiz DEĞİL), neden ucretsiz değil",
      o3.ok && Number(o3.s.kaynak_tutar) === 0.02 && Number(o3.s.ayrilan_tutar) === 0.02 && Number(o3.s.kalan_tutar_once) === 0 && Number(o3.s.kalan_tutar_sonra) === 0
      && o3.s.sifir_tutar_nedeni === "kurus_kalan_sifir" && sa3 && Number(sa3.tutar) === 0 && sa3.sifir_tutar_nedeni === "kurus_kalan_sifir" && Number(sa3.kaynak_adet) === 4
      && Number(sa3.kaynak_tutar) === 0.02 && sa3.birim_ad && sa0.sifir_tutar_nedeni === null && Number(sa0.tutar) === 0.01
      && aR && Number(aR.ayrilan_tutar) === 0.02 && Number(aR.kalan_tutar) === 0 && aR.durum === "sabit" && aR.neden !== "ucretsiz" && Number(aR.bekleyen) === 0,
      `${JSON.stringify(o3.s).slice(0, 200)} | ${JSON.stringify(sa3).slice(0, 200)} | ${aR && JSON.stringify({ d: aR.durum, a: aR.ayrilan_tutar, k: aR.kalan_tutar, n: aR.neden })}`);
    // Çıkar + yeniden paylaştır: ilk (0,01) çıkar → Σ 0,01; yeniden eklenen tamamlayan parça kalanı alır (0,01).
    const s0 = await tek(Z.c, "select id from stk2_hakedis_satir where hakedis_id = $1", [h[0]]);
    const cr = await Z.cikar(h[0], s0.id);
    const pc = await Z.pay(k.kayit);
    const h5 = (await Z.ac(PER.fasonP, Z.bugun, Z.bugun)).s.hakedis_id;
    const r5 = await Z.ekle(h5, k.kayit, 1);
    const s5 = await Z.satir(r5.s.satir_id);
    ok("H-Y7 sınırlanmış durumda çıkar + yeniden ekle: Σ 0,01'e düşer, yeniden eklenen tamamlayan parça kalanı alır (0,01); Σ = 0,02 tam, aşım yok",
      cr.ok && pc.t === "0.01" && r5.ok && s5.t === "0.01" && s5.son_parca === true && (await Z.pay(k.kayit)).t === "0.02", `${pc.t} ${JSON.stringify(s5)}`);
    await son(Z, "H-Y8");
  } finally { await Z.c.end(); }
}

// ════════════════ P — 2. tur: ücretlendirme sınıfı, bölüm–proses bağı, teslim eki, açık doğrulama ════════════════
async function grupP() {
  yaz("\n── P — kimlikli + geçmişli çalışan sınıfı, kimlikli bölüm–proses bağı, sınıf / birim / adım teslimde sabit, eski kayıt açık doğrulaması, yetki ayrımı");
  const X = await kopyaH("hp");
  const c = X.c;
  const c2 = await baglan(X.k.db), g = await baglan(X.k.db);
  try {
    await X.tanim();
    const PRK = "prs-a3-kesim";
    // P1 — yetki ayrımı.
    const yet = [await X.sinif(PER.u1, "parca_basi", {}, K.hz), await X.sinif(PER.u1, "parca_basi", {}, K.gor), await X.sinif(PER.u1, "parca_basi", {}, K.syB),
      await X.bekleyenler(null, K.hz), await oturumSql(c, K.syB, "select * from stk2_calisan_siniflari()"), await X.bagla("bol-s1", PRK, {}, K.hz),
      await X.dogrula("isk-yok", { sinif: "fason" }, K.hz)];
    const yet2 = [await X.ac(PER.u1, X.bugun, X.bugun, K.sy), await X.adaylar(PER.u1, X.bugun, X.bugun, K.sy), await X.taslaklar(PER.u1, false, K.sy)];
    ok("H-P1 sınıf / bağ / doğrulama uçları hakedis.sinif_yonet + Üretim / Cari görüntüleme ister: hazırlayıcı, ücret görücü, belgesiz sınıf yöneticisi 42501; sınıf yöneticisi taslak açamaz / aday göremez (42501) — iki yetki birbirini vermez",
      yet.every((r) => kodu(r) === "42501") && yet2.every((r) => kodu(r) === "42501"), `${yet.map(kodu).join(" ")} | ${yet2.map(kodu).join(" ")}`);
    // P2 — parça başı: teslimde sabitlenir, hakedişe girer.
    const s1 = await X.sinif(PER.u1, "parca_basi");
    const atU1 = await X.ver(PER.u1, 6);
    const kU1 = await X.tes(atU1, 2);
    const e1 = await X.ek(kU1.kayit);
    const hU1 = (await X.ac(PER.u1, X.bugun, X.bugun)).s.hakedis_id;
    const r1 = await X.ekle(hU1, kU1.kayit, 2);
    ok("H-P2 personel 'parca_basi' tanımlanır (dönüş tutar taşımaz); teslim eki aynı işlemde yazılır (sınıf parca_basi / kaynak calisan_sinif, birim + adım 1 ürün ayarından, teslimde); kayıt hakedişe girer",
      s1.ok && tutarYok(s1.s) && e1.sinif === "parca_basi" && e1.sinif_kaynak === "calisan_sinif" && e1.adim === "1" && e1.birim_id && e1.teslimde === true && r1.ok,
      `${kodu(s1)} ${JSON.stringify(e1)} ${kodu(r1)} ${kisa(r1.ileti, 100)}`);
    // P3 — maaşlı bölüme geçiş: geçmişli, eski teslim değişmez, yeni teslim hakedişe girmez.
    const d = [await X.sinif(PER.u1, "maasli_bolum", { bolum_id: "bol-s1" }),
      await X.sinif(PER.u1, "maasli_bolum", { bolum_id: "bol-s1", onceki_id: s1.s.sinif_id }),
      await X.sinif(PER.u1, "maasli_bolum", { onceki_id: s1.s.sinif_id, gerekce: "bölüme alındı" }),
      await X.sinif(PER.u1, "maasli_bolum", { bolum_id: "bol-yok", onceki_id: s1.s.sinif_id, gerekce: "bölüme alındı" }),
      await X.sinif(PER.u1, "parca_basi", { bolum_id: "bol-s1", onceki_id: s1.s.sinif_id, gerekce: "x" })];
    const s2 = await X.sinif(PER.u1, "maasli_bolum", { bolum_id: "bol-s1", onceki_id: s1.s.sinif_id, gerekce: "bölüme alındı" });
    const ayni = await X.sinif(PER.u1, "maasli_bolum", { bolum_id: "bol-s1", onceki_id: s2.s.sinif_id, gerekce: "tekrar" });
    const e1b = await X.ek(kU1.kayit);
    const kU1b = await X.tes(atU1, 2);
    const e2 = await X.ek(kU1b.kayit);
    const r2 = await X.ekle(hU1, kU1b.kayit, 2);
    const gec = await oturumSql(c, K.sy, "select sinif, bolum_id, bolum_ad, gecerli, onceki_id, gerekce from stk2_calisan_siniflari(true) where cari_id = $1 order by olusturma", [PER.u1]);
    ok("H-P3 sınıf değişikliği: onceki_id'siz M2434, gerekçesiz M2424, bölümsüz maaşlı M2420, Tanımlar'da olmayan bölüm M2438, parça başına bölüm M2420; doğrusu yeni satır + eski geçersiz (geçmiş 2 satır, gerekçe saklı); aynı sınıf tekrar M2438; ESKİ teslim parça başı kalır; YENİ teslim: maaşlı bölüm çalışanı HİÇBİR bölüme bağlanmamış proseste → sınıf BOŞ, neden bolum_proses_tanimsiz (tahmin yok) → M2431 «hiçbir bölüme bağlanmamış»",
      kodu(d[0]) === "M2434" && kodu(d[1]) === "M2424" && kodu(d[2]) === "M2420" && kodu(d[3]) === "M2438" && kodu(d[4]) === "M2420" && s2.ok && s2.s.onceki_id === s1.s.sinif_id
      && kodu(ayni) === "M2438" && e1b.sinif === "parca_basi" && e2.sinif === null && e2.belirsiz_neden === "bolum_proses_tanimsiz" && e2.bolumler === "" && e2.bolum_proses_id === null
      && kodu(r2) === "M2431" && /hiçbir bölüme bağlanmamış/.test(r2.ileti)
      && gec.ok && gec.rows.length === 2 && gec.rows[0].gecerli === false && gec.rows[1].gecerli === true && gec.rows[1].bolum_ad === "Sınama bölümü 1" && gec.rows[1].gerekce === "bölüme alındı",
      `${d.map(kodu).join(" ")} ${kodu(s2)} ${kodu(ayni)} eski ${e1b.sinif} yeni ${JSON.stringify(e2)} ${kodu(r2)} ${kisa(r2.ileti, 90)} geçmiş ${gec.rows && gec.rows.length}`);
    // P4 — ÇOKLU bölüm–proses bağı + belirsizlik reddi (3. tur). Teslimin bölümünü çalışanın geçerli sınıfı ve iş bağlamı belirler.
    const sU2 = await X.sinif(PER.u2, "parca_basi");
    const b = [await X.bagla("bol-s2", "prs-yok"), await X.bagla("bol-yok", PRK)];
    const b1 = await X.bagla("bol-s2", PRK);
    const bTekrar = await X.bagla("bol-s2", PRK);
    // u1 maaşlı (bol-s1); proses YALNIZ bol-s2'ye bağlı → hangi bölümün işi olduğu tahmin edilmez.
    const kC = await X.tes(atU1, 1);
    const eC = await X.ek(kC.kayit);
    const rC = await X.ekle(hU1, kC.kayit, 1);
    const b2 = await X.bagla("bol-s1", PRK);
    const gecerliBag = await deger(c, "select count(*)::int from stk2_bolum_proses where proses_id = $1 and gecersiz_zamani is null", [PRK]);
    // Proses artık iki bölüme bağlı; çalışanın bölümü (s1) bunlardan biri → maaşlı bölüm, eşleşen bağ sabitlenir.
    const kM = await X.tes(atU1, 1);
    const eM = await X.ek(kM.kayit);
    const rM = await X.ekle(hU1, kM.kayit, 1);
    // Parça başı çalışan, iki bölüme bağlı proseste: sınıf belirler → parça başı, hakedişe girer.
    const atU2 = await X.ver(PER.u2, 6);
    const kU2 = await X.tes(atU2, 2);
    const e3 = await X.ek(kU2.kayit);
    const hU2 = (await X.ac(PER.u2, X.bugun, X.bugun)).s.hakedis_id;
    const r3 = await X.ekle(hU2, kU2.kayit, 2);
    ok("H-P4 ÇOKLU bağ: olmayan proses / bölüm M2438; aynı çift ikinci kez M2438 «zaten bağlı»; ikinci bölüme bağ kabul (geçerli 2 bağ). Maaşlı (s1) çalışan, proses yalnız s2'ye bağlıyken → sınıf BOŞ, neden celiski_bolum_proses, bağlam «bol-s2» ekte → M2431 «bağlı olduğu bölümler arasında değil»; s1 de bağlanınca → maaşlı bölüm s1, bağlam «bol-s1,bol-s2», eşleşen bağ kimliği sabit → M2431 «maaşlı bölüm işi»; parça başı çalışan aynı proseste → parça başı (sınıf belirler), alınır",
      b.every((r) => kodu(r) === "M2438") && b1.ok && tutarYok(b1.s) && kodu(bTekrar) === "M2438" && /zaten bu bölüme bağlı/.test(bTekrar.ileti) && b2.ok && gecerliBag === 2
      && eC.sinif === null && eC.belirsiz_neden === "celiski_bolum_proses" && eC.bolumler === "bol-s2" && eC.bolum_proses_id === null
      && kodu(rC) === "M2431" && /bağlı olduğu bölümler arasında değil/.test(rC.ileti)
      && eM.sinif === "maasli_bolum" && eM.bolum_id === "bol-s1" && eM.bolumler === "bol-s1,bol-s2" && eM.bolum_proses_id === b2.s.bag_id && kodu(rM) === "M2431" && /maaşlı bölüm işi/.test(rM.ileti)
      && sU2.ok && e3.sinif === "parca_basi" && e3.sinif_kaynak === "calisan_sinif" && e3.bolumler === "bol-s1,bol-s2" && r3.ok,
      `${b.map(kodu).join(" ")} ${kodu(b1)} ${kodu(bTekrar)} ${kodu(b2)} geçerli ${gecerliBag} | C ${JSON.stringify(eC)} ${kodu(rC)} | M ${JSON.stringify(eM)} ${kodu(rM)} | U2 ${JSON.stringify(e3)} ${kodu(r3)}`);
    // P4b — belirsiz (çelişkili) kaydın açık doğrulaması; doğrulanmış kayıt normal doğrulamayla değişmez.
    const dg = [await X.dogrula(kC.kayit, { sinif: "fason" }), await X.dogrula(kC.kayit, { sinif: "maasli_bolum", bolum_id: "bol-s2", birim_id: eC.birim_id, miktar_adim: 1 }),
      await X.dogrula(kC.kayit, { sinif: "maasli_bolum", bolum_id: "bol-s2", gerekce: " " }), await X.dogrula(kC.kayit, { sinif: "maasli_bolum" })];
    const dOk = await X.dogrula(kC.kayit, { sinif: "maasli_bolum", bolum_id: "bol-s2", gerekce: "o gün s2'de çalıştı (ustabaşı teyidi)" });
    const eCb = await X.ek(kC.kayit);
    const rCb = await X.ekle(hU1, kC.kayit, 1);
    const dTek = [await X.dogrula(kC.kayit, { sinif: "parca_basi", gerekce: "yanlış doğrulandı" }), await X.dogrula(kC.kayit, { gerekce: "yalnız gerekçe" })];
    const eCc = await X.ek(kC.kayit);
    ok("H-P4b belirsiz kaydın açık doğrulaması: personel işine fason M2438, dolu birimi yeniden vermek M2439, gerekçesiz M2424, bölümsüz maaşlı M2420; maaşlı s2 gerekçeyle doğrulanır (kaynak dogrulama, neden ve bağlam geçmiş olarak kalır) → hâlâ hakedişe girmez (M2431 maaşlı); doğrulanmış kayda ikinci doğrulama M2439 «normal doğrulamayla değişmez … düzeltme yolu … henüz tanımlı değil», ek değişmez",
      kodu(dg[0]) === "M2438" && kodu(dg[1]) === "M2439" && kodu(dg[2]) === "M2424" && kodu(dg[3]) === "M2420" && dOk.ok && tutarYok(dOk.s)
      && eCb.sinif === "maasli_bolum" && eCb.bolum_id === "bol-s2" && eCb.sinif_kaynak === "dogrulama" && eCb.belirsiz_neden === "celiski_bolum_proses" && eCb.bolumler === "bol-s2" && eCb.dogrulandi
      && kodu(rCb) === "M2431" && dTek.every((r) => kodu(r) === "M2439" && /normal doğrulamayla değişmez/.test(r.ileti) && /henüz tanımlı değil/.test(r.ileti))
      && JSON.stringify(eCc) === JSON.stringify(eCb),
      `${dg.map(kodu).join(" ")} ${kodu(dOk)} ${JSON.stringify(eCb)} ${kodu(rCb)} ${dTek.map(kodu).join(" ")} ${kisa(dTek[0].ileti, 120)}`);
    // P5 — bir bağ kaldırılınca diğeri kalır; sonraki teslimin bağlamı değişir, geçmiş ekler değişmez.
    const bk = await X.bagKaldir(b1.s.bag_id);
    const bk2 = await X.bagKaldir(b1.s.bag_id);
    const kU2b = await X.tes(atU2, 2);
    const e4 = await X.ek(kU2b.kayit);
    const [eMc, e3c] = [await X.ek(kM.kayit), await X.ek(kU2.kayit)];
    const bl = await oturumSql(c, K.sy, "select bolum_id, bolum_ad, proses_ad, gecerli from stk2_bolum_prosesleri(true) order by bolum_id");
    ok("H-P5 s2 bağı kaldırılır (ikinci kez M2434), s1 bağı geçerli kalır; sonraki teslimin bağlamı «bol-s1»; önceki teslimlerin ekleri DEĞİŞMEZ (bağlam «bol-s1,bol-s2», maaşlı bağ kimliği); bağ geçmişi okunur (2 satır, proses adıyla)",
      bk.ok && kodu(bk2) === "M2434" && e4.sinif === "parca_basi" && e4.bolumler === "bol-s1" && eMc.bolumler === "bol-s1,bol-s2" && eMc.bolum_proses_id === b2.s.bag_id
      && e3c.bolumler === "bol-s1,bol-s2" && e3c.sinif === "parca_basi"
      && bl.ok && bl.rows.length === 2 && bl.rows[0].bolum_id === "bol-s1" && bl.rows[0].gecerli === true && bl.rows[1].gecerli === false && bl.rows[1].proses_ad && bl.rows[1].bolum_ad === "Sınama bölümü 2"
      && !("onceki_id" in bl.rows[0]),
      `${kodu(bk)} ${kodu(bk2)} ${JSON.stringify(e4)} ${JSON.stringify(eMc)} ${JSON.stringify(bl.rows)}`);
    // P6 / P7 — eski kayıt (M4-2 öncesini taklit: ek tetikleyicisi kapalıyken teslim).
    const atF = await X.ver(PER.fasonP, 6);
    await c.query("alter table stk2_iscilik_kayit disable trigger stk2_a4h_kayit_sabitle");
    let kE, kEF;
    try { kE = await X.tes(atU2, 1); kEF = await X.tes(atF, 2); } finally { await c.query("alter table stk2_iscilik_kayit enable trigger stk2_a4h_kayit_sabitle"); }
    const hF = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    const r5 = [await X.ekle(hU2, kE.kayit, 1), await X.ekle(hF, kEF.kayit, 2)];
    const bek = await X.bekleyenler();
    const bE = (bek.rows || []).find((x) => x.kayit_id === kE.kayit), bF = (bek.rows || []).find((x) => x.kayit_id === kEF.kayit);
    const bT = (bek.rows || []).find((x) => x.kayit_id === kU1b.kayit);
    ok("H-P6 eki olmayan (eski) kayıt — fason dahil — tahminle sınıflanmaz: M2431 «eski kayıt … açık doğrulama»; bekleyenler listesinde neden sinif_dogrulanmamis (P3'ün bolum_proses_tanimsiz kaydı da listede, bugünkü bağlam «bol-s1» dizi olarak), bugünkü sınıf / birim / adım / bağlam YALNIZ bilgi; tutar dönmez",
      r5.every((r) => kodu(r) === "M2431" && /eski kayıt/.test(r.ileti)) && bek.ok && bek.rows.length === 3 && bE && bE.neden === "sinif_dogrulanmamis" && bE.ek_var === false
      && bT && bT.neden === "bolum_proses_tanimsiz" && bT.ek_var === true && bT.bugunku_sinif === "maasli_bolum" && bT.bugunku_bolum_id === "bol-s1"
      && esit(bT.bugunku_proses_bolumleri, ["bol-s1"])
      && bE.bugunku_sinif === "parca_basi" && Number(bE.bugunku_miktar_adim) === 1 && bF.bugunku_sinif === null
      && bek.rows.every((x) => !Object.keys(x).some((k) => /ucret|tutar/.test(k))),
      `${r5.map(kodu).join(" ")} ${JSON.stringify(bek.rows).slice(0, 260)}`);
    const B = e1.birim_id;
    const dv = [await X.dogrula(kE.kayit, { sinif: "parca_basi" }), await X.dogrula(kE.kayit, { sinif: "parca_basi", birim_id: B }),
      await X.dogrula(kE.kayit, { sinif: "parca_basi", birim_id: B, miktar_adim: 2 }), await X.dogrula(kE.kayit, { sinif: "parca_basi", birim_id: "brm-yok", miktar_adim: 1 }),
      await X.dogrula(kE.kayit, { sinif: "parca_basi", birim_id: B, miktar_adim: 0.0000001 }), await X.dogrula(kEF.kayit, { sinif: "parca_basi", birim_id: B, miktar_adim: 1 })];
    const dv1 = await X.dogrula(kE.kayit, { sinif: "parca_basi", birim_id: B, miktar_adim: 1 });
    const dv2 = await X.dogrula(kEF.kayit, { sinif: "fason", birim_id: B, miktar_adim: 1 });
    const eE = await X.ek(kE.kayit);
    const r6 = [await X.ekle(hU2, kE.kayit, 1), await X.ekle(hF, kEF.kayit, 2)];
    const bek2 = await X.bekleyenler();
    ok("H-P7 eski kayıt doğrulaması: yalnız sınıf / birimsiz adım M2420, adedin katı olmayan adım M2436, olmayan birim M2433, 6 ondalıktan ince adım M2420, fason işe parça başı M2438; doğru doğrulama ek yazar (teslimde=false, kaynak dogrulama) ve iki kayıt alınır; bekleyen yalnız doğrulanmamış belirsiz kayıt (P3) kalır",
      kodu(dv[0]) === "M2420" && kodu(dv[1]) === "M2420" && kodu(dv[2]) === "M2436" && kodu(dv[3]) === "M2433" && kodu(dv[4]) === "M2420" && kodu(dv[5]) === "M2438"
      && dv1.ok && dv2.ok && eE.teslimde === false && eE.sinif_kaynak === "dogrulama" && eE.adim === "1" && r6.every((r) => r.ok) && bek2.ok && bek2.rows.length === 1 && bek2.rows[0].kayit_id === kU1b.kayit,
      `${dv.map(kodu).join(" ")} ${kodu(dv1)} ${kodu(dv2)} ${JSON.stringify(eE)} ${r6.map(kodu).join(" ")} bekleyen ${bek2.rows && bek2.rows.length}`);
    // P8 — ürün stok ayarı sonradan değişir: eski teslimin adımı değişmez, yeni teslim yeni adımı alır.
    const kA = await X.tes(atF, 2);
    const ay = await tek(c, "select ana_birim_id, varsayilan_depo_id from urun_stok_ayar where urun_id = $1", [A3.UE]);
    await c.query("select stk2_urun_stok_ayar($1, $2, $3, 2, null)", [A3.UE, ay.ana_birim_id, ay.varsayilan_depo_id]);
    const kB = await X.tes(atF, 2);
    const [eA, eB] = [await X.ek(kA.kayit), await X.ek(kB.kayit)];
    const hP8 = (await X.ac(PER.fasonP, X.bugun, X.bugun)).s.hakedis_id;
    const r8 = [await X.ekle(hP8, kA.kayit, 1.5), await X.ekle(hP8, kB.kayit, 1.5)];
    const o8 = await X.onizle(kB.kayit, 0.25);
    ok("H-P8 ürün ayarı (ondalık 0 → 2) teslimden SONRA değişir: eski teslimin adımı 1 kalır (1,5 → M2436), yeni teslimin adımı 0,01 (1,5 kabul; önizleme 0,25 kabul ve adımı gösterir) — kaydın sayısından çıkarılmaz",
      eA.adim === "1" && eB.adim === "0.01" && kodu(r8[0]) === "M2436" && r8[1].ok && o8.ok && o8.s.alinabilir === true && Number(o8.s.miktar_adim) === 0.01,
      `${eA.adim} ${eB.adim} ${r8.map(kodu).join(" ")} ${JSON.stringify(o8.s).slice(0, 120)}`);
    // P9 — eşzamanlı sınıf tanımı (aynı çalışan, ikisi de "sınıf yok" görerek).
    const ac2 = async (cl, eposta) => {
      await cl.query("begin");
      await cl.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
      await cl.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
      await cl.query("set local lock_timeout = '15s'");
      await cl.query("set local role authenticated");
    };
    const cg = (cl, yuk) => deneTx(cl, "select stk2_calisan_sinif_tanimla($1::jsonb) r", [JSON.stringify(yuk)]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
    await ac2(c, K.sy); const ra = await cg(c, { istek: ist("csn"), cari_id: PER.fasonT, sinif: "fason" });
    await ac2(c2, K.sy); const pb = cg(c2, { istek: ist("csn"), cari_id: PER.fasonT, sinif: "parca_basi" });
    let bekledi = false;
    for (let i = 0; i < 40 && !bekledi; i++) { bekledi = (await deger(g, "select wait_event_type from pg_stat_activity where pid = $1", [c2.processID])) === "Lock"; if (!bekledi) await new Promise((r) => setTimeout(r, 50)); }
    await c.query(ra.ok ? "commit" : "rollback");
    const rb = await pb; await c2.query(rb.ok ? "commit" : "rollback");
    const nT = await deger(c, "select count(*)::int from stk2_calisan_sinif where cari_id = $1", [PER.fasonT]);
    ok("H-P9 aynı çalışana iki oturum aynı anda sınıf tanımlar: ikinci çalışan başına kilitte bekler, ilki yazar, ikinci M2434 (bayat — onceki_id gerekir); tek geçerli satır",
      bekledi && ra.ok && kodu(rb) === "M2434" && nT === 1, `A ${kodu(ra)} B ${kodu(rb)} ${kisa(rb.ileti, 80)} bekledi ${bekledi} satır ${nT}`);
    // P9b — iki oturum aynı (bölüm, proses) çiftini aynı anda bağlar: çift kilidinde ikinci bekler, ilki yazar, ikinci «zaten bağlı» M2438.
    const bg = (cl, yuk) => deneTx(cl, "select stk2_bolum_proses_bagla($1::jsonb) r", [JSON.stringify(yuk)]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
    const yukB = () => ({ istek: ist("bpb"), bolum_id: "bol-s2", adim_turu: "proses", proses_id: PRK });
    await ac2(c, K.sy); const ba = await bg(c, yukB());
    await ac2(c2, K.sy); const pbb = bg(c2, yukB());
    let bekledi2 = false;
    for (let i = 0; i < 40 && !bekledi2; i++) { bekledi2 = (await deger(g, "select wait_event_type from pg_stat_activity where pid = $1", [c2.processID])) === "Lock"; if (!bekledi2) await new Promise((r) => setTimeout(r, 50)); }
    await c.query(ba.ok ? "commit" : "rollback");
    const bb = await pbb; await c2.query(bb.ok ? "commit" : "rollback");
    const nB = await deger(c, "select count(*)::int from stk2_bolum_proses where proses_id = $1 and bolum_id = 'bol-s2' and gecersiz_zamani is null", [PRK]);
    const nT2 = await deger(c, "select count(*)::int from stk2_bolum_proses where proses_id = $1 and gecersiz_zamani is null", [PRK]);
    ok("H-P9b iki oturum aynı bölüm–proses çiftini aynı anda bağlar: ikinci çift kilidinde bekler, ilki yazar, ikinci M2438 «zaten bağlı»; çiftin tek geçerli satırı, prosesin geçerli bağları 2 (s1 + s2)",
      bekledi2 && ba.ok && kodu(bb) === "M2438" && nB === 1 && nT2 === 2, `A ${kodu(ba)} B ${kodu(bb)} ${kisa(bb.ileti, 80)} bekledi ${bekledi2} çift ${nB} toplam ${nT2}`);
    // P10 — doğrudan yazma: ek dolu alanı bayrakla bile değişmez; sınıf satırı içerik değişmez.
    await c.query("begin"); await c.query("select set_config('stk2.a4h', '1', true)");
    const bz = [];
    for (const [sql, p] of [["update stk2_iscilik_sinif set sinif = 'parca_basi' where kayit_id = $1", [kU1b.kayit]],
      ["update stk2_iscilik_sinif set miktar_adim = 0.5, dogrulama_zamani = now(), dogrulama_gerekce = 'x' where kayit_id = $1", [kA.kayit]],
      ["update stk2_calisan_sinif set sinif = 'fason' where id = $1", [s2.s.sinif_id]], ["delete from stk2_iscilik_sinif where kayit_id = $1", [kA.kayit]]]) {
      await c.query("savepoint s"); bz.push(await dene(c, sql, p)); await c.query("rollback to savepoint s");
    }
    await c.query("rollback");
    const bz0 = await dene(c, "update stk2_bolum_proses set gerekce = 'x'");
    ok("H-P10 doğrudan yazma: bayrakla bile ekin dolu sınıfı / adımı değişmez, ek silinmez, sınıf satırının içeriği değişmez (M2425); bayraksız M2425",
      bz.every((r) => kodu(r) === "M2425") && kodu(bz0) === "M2425", `${bz.map(kodu).join(" ")} ${kodu(bz0)}`);
    await son(X, "H-P11");
    // ── 4. tur: teslim anı bilgisi ≠ bugünkü bilgi; bağlam dışı bölüm yalnız açık işaret + ayrı gerekçe + iz satırıyla.
    // P12 — teslim anı alanları (bekleyenler + ayrıntı ucu). kU1b: maaşlı s1 çalışan, proses o an HİÇBİR bölüme bağlı değildi (bağlam boş).
    const bekA = await X.bekleyenler();
    const kTb = (bekA.rows || []).find((x) => x.kayit_id === kU1b.kayit);
    const ay0 = await X.ayr(kU1b.kayit);
    const ayYet = [await X.ayr(kU1b.kayit, K.hz), await X.ayr(kU1b.kayit, K.gor), await X.ayr(kU1b.kayit, K.syB)];
    // Bağlam YANLIŞ durumu: s1 bağı kalkar → proses yalnız s2'de; u1 (maaşlı s1) teslim eder → çelişki, teslim bağlamı «bol-s2».
    const kb1 = await X.bagKaldir(b2.s.bag_id);
    const atU1c = await X.ver(PER.u1, 2);
    const kY = await X.tes(atU1c, 1);
    const eY = await X.ek(kY.kayit);
    const b3 = await X.bagla("bol-s1", PRK);   // bugün yeniden iki bölüme bağlı — teslim anı bilgisi değişmemeli
    const bekB = await X.bekleyenler();
    const bY = (bekB.rows || []).find((x) => x.kayit_id === kY.kayit);
    const ayY0 = await X.ayr(kY.kayit);
    ok("H-P12 teslim anı bilgisi bugünkü bilgiden AYRI döner: bağlamı boş kayıt (teslim bağlamı [], teslimdeki sınıf maaşlı s1; bugün [s1,s2]) ve çelişkili kayıt (teslim bağlamı [s2], bugün yeniden [s1,s2]) — bekleyenler teslim_* / bugunku_* alanları ve ayrıntı ucu (teslim · bugun_bilgi ayrı nesne, tutar / ücret anahtarı yok); ayrıntı yalnız sınıf yöneticisine (hazırlayıcı / ücret görücü / belgesiz 42501)",
      bekA.ok && kTb && esit(kTb.teslim_proses_bolumleri, []) && kTb.teslim_calisan_sinif === "maasli_bolum" && kTb.teslim_calisan_bolum_id === "bol-s1"
      && esit(kTb.bugunku_proses_bolumleri, ["bol-s1", "bol-s2"])
      && ay0.ok && derinTutarYok(ay0.s) && ay0.s.bekleyen === true && ay0.s.neden === "bolum_proses_tanimsiz" && esit(ay0.s.teslim.proses_bolumleri, [])
      && ay0.s.teslim.calisan_sinif && ay0.s.teslim.calisan_sinif.sinif === "maasli_bolum" && ay0.s.teslim.calisan_sinif.bolum_id === "bol-s1"
      && esit(ay0.s.bugun_bilgi.proses_bolumleri.map((x) => x.id), ["bol-s1", "bol-s2"]) && ay0.s.baglam_disi === null && ay0.s.kayit.proses_ad
      && ayYet.every((r) => kodu(r) === "42501")
      && kb1.ok && eY.sinif === null && eY.belirsiz_neden === "celiski_bolum_proses" && eY.bolumler === "bol-s2" && b3.ok
      && bY && esit(bY.teslim_proses_bolumleri, ["bol-s2"]) && esit(bY.bugunku_proses_bolumleri, ["bol-s1", "bol-s2"]) && bY.teslim_calisan_bolum_id === "bol-s1"
      && ayY0.ok && esit(ayY0.s.teslim.proses_bolumleri.map((x) => x.id), ["bol-s2"]) && ayY0.s.teslim.proses_bolumleri[0].ad === "Sınama bölümü 2",
      `${JSON.stringify(kTb).slice(0, 200)} | ${JSON.stringify(ay0.s).slice(0, 260)} | ${ayYet.map(kodu).join(" ")} | ${JSON.stringify(eY)} | ${JSON.stringify(bY).slice(0, 160)}`);
    // P13 — bağlam dışı bölüm seçimi.
    const MB = { sinif: "maasli_bolum" };
    const dd = [
      await X.dogrula(kY.kayit, { ...MB, bolum_id: "bol-s1" }),
      await X.dogrula(kY.kayit, { ...MB, bolum_id: "bol-s2", baglam_disi_bolum: true, baglam_disi_gerekce: "gereksiz" }),
      await X.dogrula(kY.kayit, { ...MB, bolum_id: "bol-s1", baglam_disi_bolum: true }),
      await X.dogrula(kY.kayit, { ...MB, bolum_id: "bol-s1", baglam_disi_bolum: true, baglam_disi_gerekce: "   " }),
      await X.dogrula(kY.kayit, { ...MB, bolum_id: "bol-s1", baglam_disi_bolum: "evet", baglam_disi_gerekce: "x" }),
      await X.dogrula(kY.kayit, { ...MB, bolum_id: "bol-s1", baglam_disi_gerekce: "işaretsiz gerekçe" }),
      await X.dogrula(kU1b.kayit, { sinif: "parca_basi", baglam_disi_bolum: true, baglam_disi_gerekce: "x" }),
      await X.dogrula(kU1b.kayit, { ...MB, bolum_id: "bol-s1" })];
    const yukOk = { ...MB, bolum_id: "bol-s1", baglam_disi_bolum: true, baglam_disi_gerekce: "teslimdeki bağ yanlıştı: iş s1'de yapıldı (ustabaşı teyidi)" };
    const ddYet = [await X.dogrula(kY.kayit, yukOk, K.hz), await X.dogrula(kY.kayit, yukOk, K.gor), await X.dogrula(kY.kayit, yukOk, K.syB)];
    const n0 = await deger(c, "select count(*)::int from stk2_iscilik_sinif_istisna");
    const yY = { istek: ist("isd"), kayit_id: kY.kayit, gerekce: "usta ile konuşuldu", ...yukOk };
    const dY = await fn(c, K.sy, "stk2_iscilik_sinif_dogrula", yY);
    const dYt = await fn(c, K.sy, "stk2_iscilik_sinif_dogrula", yY);   // aynı istek yeniden (yanıt kaybı) → aynı sonuç, ikinci iz yok
    const dT = await X.dogrula(kU1b.kayit, { ...MB, bolum_id: "bol-s1", baglam_disi_bolum: true, baglam_disi_gerekce: "proses o gün hiçbir bölüme bağlı değildi" });
    const dY2 = await X.dogrula(kY.kayit, yukOk);
    const [eY2, eT2] = [await X.ek(kY.kayit), await X.ek(kU1b.kayit)];
    const izler = (await c.query("select kayit_id, bolum_id, array_to_string(teslim_proses_bolumleri, ',') b, gerekce, yapan is not null yapan from stk2_iscilik_sinif_istisna order by zaman, id")).rows;
    const ayY = await X.ayr(kY.kayit);
    const rY = await X.ekle(hU1, kY.kayit, 1);
    ok("H-P13 bağlam dışı bölüm: bağlamda olmayan bölüm işaretsiz M2438 «iş bağlamında değil (bağlam: bol-s2)»; bağlamdaki bölüme işaret M2420; ayrı gerekçesiz / boş gerekçe / true-false olmayan işaret / işaretsiz gerekçe / maaşlı olmayan sınıfta işaret M2420; bağlamı boş kayıtta işaretsiz M2438 «bağlam: yok»; hazırlayıcı / ücret görücü / belgesiz 42501; doğrusu kabul — ekin teslim bağlamı DEĞİŞMEZ, iz satırı teslim bağlamının kopyası + gerekçeyle yazılır; aynı istek yeniden aynı sonuç ve tek iz; ikinci doğrulama M2439; maaşlı → hakedişe girmez",
      kodu(dd[0]) === "M2438" && /iş bağlamında değil/.test(dd[0].ileti) && /bol-s2/.test(dd[0].ileti) && dd.slice(1, 7).every((r) => kodu(r) === "M2420")
      && kodu(dd[7]) === "M2438" && /bağlam: yok/.test(dd[7].ileti) && ddYet.every((r) => kodu(r) === "42501") && n0 === 0
      && dY.ok && tutarYok(dY.s) && dYt.ok && esit(dYt.s, dY.s) && dT.ok && kodu(dY2) === "M2439"
      && eY2.sinif === "maasli_bolum" && eY2.bolum_id === "bol-s1" && eY2.sinif_kaynak === "dogrulama" && eY2.bolumler === "bol-s2" && eY2.belirsiz_neden === "celiski_bolum_proses"
      && eT2.sinif === "maasli_bolum" && eT2.bolumler === "" && eT2.bolum_proses_id === null
      && izler.length === 2 && izler[0].kayit_id === kY.kayit && izler[0].bolum_id === "bol-s1" && izler[0].b === "bol-s2" && /yanlıştı/.test(izler[0].gerekce)
      && izler[1].kayit_id === kU1b.kayit && izler[1].b === "" && izler.every((x) => x.yapan)
      && ayY.ok && derinTutarYok(ayY.s) && ayY.s.bekleyen === false && ayY.s.baglam_disi && ayY.s.baglam_disi.bolum_id === "bol-s1" && esit(ayY.s.baglam_disi.teslim_proses_bolumleri, ["bol-s2"])
      && ayY.s.baglam_disi.yapan_ben === true && ayY.s.teslim.dogrulayan_ben === true && kodu(rY) === "M2431",
      `${dd.map(kodu).join(" ")} ${kisa(dd[0].ileti, 140)} | ${ddYet.map(kodu).join(" ")} | ${kodu(dY)} ${kodu(dYt)} ${kodu(dT)} ${kodu(dY2)} | ${JSON.stringify(eY2)} | ${JSON.stringify(izler).slice(0, 220)} | ${kodu(rY)}`);
    // P14 — iz tablosu yalnız eklenir; denetim izsiz / uyuşmayan bağlam dışı doğrulamayı yakalar (bozma işlem içinde, geri alınır).
    await c.query("begin"); await c.query("select set_config('stk2.a4h', '1', true)");
    const iz2 = [];
    for (const sql of ["update stk2_iscilik_sinif_istisna set gerekce = 'x' where kayit_id = $1", "delete from stk2_iscilik_sinif_istisna where kayit_id = $1"]) {
      await c.query("savepoint s"); iz2.push(await dene(c, sql, [kY.kayit])); await c.query("rollback to savepoint s");
    }
    await c.query("rollback");
    const iz0 = await dene(c, "insert into stk2_iscilik_sinif_istisna (istek, kayit_id, bolum_id, teslim_proses_bolumleri, gerekce) values ('x', $1, 'bol-s3', '{}', 'x')", [kA.kayit]);
    await c.query("begin"); await c.query("set local session_replication_role = replica");
    await c.query("delete from stk2_iscilik_sinif_istisna where kayit_id = $1", [kY.kayit]);
    await c.query("update stk2_iscilik_sinif_istisna set bolum_id = 'bol-s3' where kayit_id = $1", [kU1b.kayit]);
    const bozDen = (await c.query("select kural, kimlik from stk2_a4h_denetim_v order by 1")).rows;
    await c.query("rollback");
    ok("H-P14 bağlam dışı izi değişmez / silinmez (bayrakla bile M2425), bayraksız eklenemez (M2425); denetim, izi silinmiş bağlam dışı doğrulamayı («izsiz») ve ekle uyuşmayan izi («uyuşmuyor») yakalar",
      iz2.every((r) => kodu(r) === "M2425") && kodu(iz0) === "M2425"
      && bozDen.some((x) => x.kural === "bağlam dışı maaşlı doğrulama izsiz" && x.kimlik === kY.kayit)
      && bozDen.some((x) => x.kural === "bağlam dışı izi ekle uyuşmuyor" && x.kimlik === kU1b.kayit),
      `${iz2.map(kodu).join(" ")} ${kodu(iz0)} | ${JSON.stringify(bozDen)}`);
    // P16 — 4. tur ekran sınamasında (H2E-Y) bulunan açık: yazma uçları istek defterini yetkiden ÖNCE okuyordu; yetkisiz kullanıcı başkasının
    // istek kimliğini aynı içerikle gönderince ilk sonucu 200 ile alıyordu. Düzeltme: önce yetki. İstek sonucu ucu yalnız taslak işlemlerini döndürür.
    const pT = { istek: ist("hac"), personel_id: PER.u2, donem_bas: X.bugun, donem_bit: X.bugun };
    const pS = { istek: ist("bpb"), bolum_id: "bol-s1", adim_turu: "proses", proses_id: "prs-a3-dikim" };
    const iT = await fn(c, K.hz, "stk2_hakedis_taslak_ac", pT), iS = await fn(c, K.sy, "stk2_bolum_proses_bagla", pS);
    const say0 = await deger(c, "select (select count(*) from stk2_hakedis)::text || '/' || (select count(*) from stk2_bolum_proses)::text");
    const tekrarT = [await fn(c, K.sy, "stk2_hakedis_taslak_ac", pT), await fn(c, K.gor, "stk2_hakedis_taslak_ac", pT), await fn(c, K.hzY, "stk2_hakedis_taslak_ac", pT)];
    const tekrarS = [await fn(c, K.hz, "stk2_bolum_proses_bagla", pS), await fn(c, K.gor, "stk2_bolum_proses_bagla", pS), await fn(c, K.syB, "stk2_bolum_proses_bagla", pS)];
    const ayniYetki = await fn(c, K.hz2, "stk2_hakedis_taslak_ac", pT);
    const sonucS = await oturumSql(c, K.hz, "select stk2_hakedis_istek_sonuc($1) r", [pS.istek]), sonucT = await oturumSql(c, K.hz, "select stk2_hakedis_istek_sonuc($1) r", [pT.istek]);
    const say1 = await deger(c, "select (select count(*) from stk2_hakedis)::text || '/' || (select count(*) from stk2_bolum_proses)::text");
    const sira = (await c.query(`select p.proname, strpos(pg_get_functiondef(p.oid), 'stk2_a4h_istek(p') i,
        greatest(strpos(pg_get_functiondef(p.oid), 'perform public.stk2_a4h_yetki()'), strpos(pg_get_functiondef(p.oid), 'perform public.stk2_a4h_sinif_yetki()'),
          strpos(pg_get_functiondef(p.oid), 'perform public.stk2_a4o_yetki()'), strpos(pg_get_functiondef(p.oid), 'perform public.stk2_a4d_yetki()'),
          strpos(pg_get_functiondef(p.oid), 'perform public.stk2_a4d_talep_yetki()')) y
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and p.proname like 'stk2%' and pg_get_functiondef(p.oid) like '%stk2_a4h_istek(p%'
        and p.proname <> 'stk2_a4h_istek' order by 1`)).rows;
    // İstek defterini okuyan uçlar ADIYLA beklenen listeye eşit olmalı (9. tur: M4-3 kuruluyken onay + red de bu listededir ve yetkileri
    // stk2_a4o_yetki ile denetlenir); yalnız sayıyı artırmak yetmez.
    const M44_KURULU = (await deger(c, "select to_regclass('public.stk2_hakedis_duzeltme') is not null")) === true;
    const M43_KURULU = (await deger(c, "select to_regprocedure('public.stk2_hakedis_onayla(jsonb)') is not null")) === true;
    const SIRA_BEK = ["stk2_bolum_proses_bagla", "stk2_bolum_proses_kaldir", "stk2_calisan_sinif_kaldir", "stk2_calisan_sinif_tanimla", "stk2_hakedis_gozden_gecir",
      "stk2_hakedis_satir_cikar", "stk2_hakedis_satir_ekle", "stk2_hakedis_taslak_ac", "stk2_hakedis_taslak_iptal", "stk2_iscilik_sinif_dogrula",
      ...(M43_KURULU ? ["stk2_hakedis_onayla", "stk2_hakedis_reddet"] : []),
      ...(M44_KURULU ? ["stk2_a4d_kapat", "stk2_hakedis_duzeltme_hazirla", "stk2_hakedis_duzeltme_kesinlestir", "stk2_hakedis_duzeltme_talep_ac", "stk2_hakedis_duzeltme_talep_reddet"] : [])].sort();
    const siraAd = sira.map((x) => x.proname).sort();
    // stk2_a4d_kapat iç yardımcıdır (red / iptal ortak gövdesi): kendisi yetki çağırmaz, authenticated'a kapalıdır (H-K6); onu çağıran iki uç
    // yetkiyi kapat çağrısından ÖNCE denetler. Bu yüzden sıra ölçütü kapat için çağıranlar üzerinden okunur.
    const kapatCagiran = M44_KURULU ? (await c.query(`select p.proname, strpos(pg_get_functiondef(p.oid), 'stk2_a4d_kapat(p') i,
        greatest(strpos(pg_get_functiondef(p.oid), 'perform public.stk2_a4o_yetki()'), strpos(pg_get_functiondef(p.oid), 'perform public.stk2_a4d_yetki()')) y
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('stk2_hakedis_duzeltme_reddet', 'stk2_hakedis_duzeltme_iptal')`)).rows : [];
    for (const x of sira) if (x.proname === "stk2_a4d_kapat") x.y = (kapatCagiran.length === 2 && kapatCagiran.every((k) => k.y > 0 && k.y < k.i)) ? 1 : 0, x.i = 2;
    ok(`H-P16 yetki istek defterinden ÖNCE: istek defterini okuyan uçlar adıyla beklenen listeye eşit (${M43_KURULU ? "10 dilim 2 ucu + M4-3 onay + red" : "10 yazma ucu"}${M44_KURULU ? " + M4-4 hazırla / kesinleştir / talep aç / talep reddet + red-iptal ortak gövdesi (yetki çağıranda)" : ""}) ve hepsinde yetki çağrısı defter okumasından önce; başkasının istek kimliğini aynı içerikle tekrarlayan yetkisiz kullanıcı (taslakta sınıf yöneticisi / ücret görücü / ücret görmeyen hazırlayıcı; sınıfta hazırlayıcı / ücret görücü / belgesiz sınıf yöneticisi) 42501 alır, sonuç dönmez; aynı yetkili ikinci hazırlayıcı da sonucu ALAMAZ — kabul öncesi turdan beri sahiplik: M2426 (yeni kayıt yok); istek sonucu ucu sınıf işlemini hazırlayıcıya döndürmez (null), taslak işlemini döndürür`,
      iT.ok && iS.ok && esit(siraAd, SIRA_BEK) && sira.every((x) => x.y > 0 && x.y < x.i) && tekrarT.every((r) => kodu(r) === "42501") && tekrarS.every((r) => kodu(r) === "42501")
      && kodu(ayniYetki) === "M2426" && say0 === say1 && sonucS.ok && sonucS.rows[0].r === null && sonucT.ok && sonucT.rows[0].r && sonucT.rows[0].r.islem === "hakedis_ac",
      `${kodu(iT)} ${kodu(iS)} | uçlar ${siraAd.length}${esit(siraAd, SIRA_BEK) ? "" : " ≠ beklenen: fazla " + siraAd.filter((a) => !SIRA_BEK.includes(a)).join(",") + " eksik " + SIRA_BEK.filter((a) => !siraAd.includes(a)).join(",")} | sırası bozuk ${JSON.stringify(sira.filter((x) => !(x.y > 0 && x.y < x.i)).map((x) => x.proname))} | ${tekrarT.map(kodu).join(" ")} | ${tekrarS.map(kodu).join(" ")} | ${say0}→${say1}`);
    // P17 — kabul öncesi tur: SAHİPLİK + yetkisi sonradan kaldırılan kullanıcı. Kayıtlı sonuç yalnız isteği yazana, güncel yetkiyle döner.
    {
      const yetki = (id, y) => c.query(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1
        then jsonb_set(e, '{yetkiler}', $2::jsonb) else e end) from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [id, JSON.stringify(y)]);
      const sonuc = (e, istek) => oturumSql(c, e, "select stk2_hakedis_istek_sonuc($1) r", [istek]);
      const sayP = () => deger(c, "select (select count(*) from stk2_hakedis)::text || '/' || (select count(*) from stk2_hakedis_istek)::text || '/' || (select count(*) from stk2_bolum_proses)::text");
      const s0 = await sayP();
      // Başka hazırlayıcı (aynı tam yetki): sonuç ucu "işlenmedi" (null) görür — sonuç sızmaz; aynı istek + gövdeyle yeniden gönderim M2426.
      const bSon = await sonuc(K.hz2, pT.istek), bTek = await fn(c, K.hz2, "stk2_hakedis_taslak_ac", pT);
      // Sahibi, yetkisi yerindeyken: ilk sonuç (sonuç ucu ve yeniden gönderim).
      const aSon = await sonuc(K.hz, pT.istek), aTek = await fn(c, K.hz, "stk2_hakedis_taslak_ac", pT);
      // Sahibinin ücret görmesi kaldırılır → 42501 (sonuç ucu ve yeniden gönderim); hazırlaması kaldırılır → 42501; sınıf yöneticisinin
      // sınıf yetkisi kaldırılır → kendi bağ isteğinin tekrarı 42501. Yetkiler geri verilince yine ilk sonuç.
      await yetki("m42-h", { hakedis: { hazirla: true }, ...ISC });
      const gSon = await sonuc(K.hz, pT.istek), gTek = await fn(c, K.hz, "stk2_hakedis_taslak_ac", pT);
      await yetki("m42-h", { ucret: { gor: true }, ...ISC });
      const hSon = await sonuc(K.hz, pT.istek), hTek = await fn(c, K.hz, "stk2_hakedis_taslak_ac", pT);
      await yetki("m42-h", { hakedis: { hazirla: true }, ucret: { gor: true } });
      const bgSon = await sonuc(K.hz, pT.istek);
      await yetki("m42-s", ISC);
      const sTek = await fn(c, K.sy, "stk2_bolum_proses_bagla", pS);
      await yetki("m42-h", { hakedis: { hazirla: true }, ucret: { gor: true }, ...ISC });
      await yetki("m42-s", { hakedis: { sinif_yonet: true }, ...ISC });
      const rSon = await sonuc(K.hz, pT.istek), rTek = await fn(c, K.hz, "stk2_hakedis_taslak_ac", pT), rS = await fn(c, K.sy, "stk2_bolum_proses_bagla", pS);
      const s1 = await sayP();
      ok("H-P17 sahiplik + sonradan kaldırılan yetki: başka hazırlayıcı (aynı yetki) sonuç ucunda null görür, yeniden gönderimde M2426; sahibi ilk sonucu alır; "
        + "sahibinin ücret görmesi / hazırlaması / belge yetkisi kaldırılınca sonuç ucu ve tekrar 42501; sınıf yetkisi kaldırılan sınıf yöneticisinin tekrarı 42501; "
        + "yetkiler geri verilince yine ilk sonuç; hiçbir denemede yeni kayıt yok",
        bSon.ok && bSon.rows[0].r === null && kodu(bTek) === "M2426" && /başka bir kullanıcıya ait/.test(bTek.ileti || "")
        && aSon.ok && aSon.rows[0].r && aSon.rows[0].r.sonuc.hakedis_id === iT.s.hakedis_id && aTek.ok && aTek.s.hakedis_id === iT.s.hakedis_id
        && [gSon, gTek, hSon, hTek, bgSon, sTek].every((r) => kodu(r) === "42501")
        && rSon.ok && rSon.rows[0].r && rTek.ok && rTek.s.hakedis_id === iT.s.hakedis_id && rS.ok && esit(rS.s, iS.s) && s0 === s1,
        `${bSon.ok ? JSON.stringify(bSon.rows[0].r) : kodu(bSon)} ${kodu(bTek)} | ${kodu(aSon)} ${kodu(aTek)} | ${[gSon, gTek, hSon, hTek, bgSon, sTek].map(kodu).join(" ")} | ${kodu(rSon)} ${kodu(rTek)} ${kodu(rS)} | ${s0} → ${s1}`);
    }
    await son(X, "H-P15");
  } finally { await c2.end().catch(() => {}); await g.end().catch(() => {}); await c.end(); }
}

(async () => {
  const bas = Date.now();
  yaz(`A4 dilim 2 (hakediş taslağı) sınaması — gruplar ${SECIM.join(",")} (A3 fikstürü + M4 + M4-2)`);
  try {
    await A3.hazirla({ m7Ertele: true });
    KB = A3.yeniDb("kb", A3.FIKS);
    psql(A3.FIKS, ["-f", M42]);
    // A4 dilim 4 regresyonu: A4_M44=1 ile M4-3 + M4-4 de kurulur — dilim 2 davranışı düzeltme paketi kuruluyken aynı mı.
    if (process.env.A4_M44) for (const f of ["M4-3-hakedis-onay.sql", "M4-4-hakedis-duzeltme.sql"]) psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2", f)]);
    // 7-0b-1 paketli regresyon (ortak.js m7Kur): M7_EK=1 ise M7-0b1 EN SON kurulur, M7_BAYRAK=1 ise bayrak açılır.
    { const n = O.m7Kur(A3.FIKS); if (n) yaz(`#${n}`); }
    const G = { K: grupK, U: grupU, M: grupM, S: grupS, R: grupR, E: grupE, G: grupG, O: grupO, D: grupD, Y: grupY, P: grupP };
    for (const g of SECIM) if (G[g]) await G[g]();
  } catch (e) {
    kal++; kalanlar.push("BEKLENMEYEN HATA");
    yaz(`✗ BEKLENMEYEN HATA — ${e.stack || e}`);
  } finally {
    if (!process.env.A4_TUT) A3.temizle();
  }
  yaz(`\nSONUÇ: ${gec} ✓ / ${kal} ✗ (${Math.round((Date.now() - bas) / 1000)} sn)`);
  if (kalanlar.length) yaz(`Kalanlar: ${kalanlar.join(", ")}`);
  process.exit(kal ? 1 : 0);
})();
