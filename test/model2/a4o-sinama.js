// A4 DİLİM 3 SINAMALARI — HAKEDİŞ ONAYI + İŞÇİLİK TAHAKKUKU (233 3. sürüm; M4-3-hakedis-onay.sql) — YALNIZ YEREL PostgreSQL. Canlıya bağlanmaz.
// Fikstür A3'ünkidir (A3_M4=1: D1 + M4). Önce M4-2'siz (KB) ve M4-3'süz (KC) kopyalar ayrılır (K grubu), sonra fikstüre M4-2 + M4-3 kurulur.
// Kişi adı yok: kullanıcılar uydurma e-postalar, ustalar "Sınama …" cari kayıtları (A3 fikstürü).
// "YARIM KAYIT YOK" kanıtı: başarısız her işlemden önce ve sonra veritabanının BÜTÜN public tabloları (satır sayısı + içerik md5'i) aynı.
// Gruplar: K (kurulum / geri alma / erişim), O (başarılı onay, fiş / cari / mali kayıt içeriği, hata enjeksiyonu, KD-2/3/4 iç denetimi),
//          T (istek: aynı / farklı içerik, ikinci onay, yanıt kaybı, ulaşmadı, tekil kısıtlar), Y (yetki matrisi, kaldırılan yetki, yarış, K3-2),
//          B (bayat: sürüm, gözden geçirme, görülen içerik, bozulmuş kayıt, KD-1 defter ayarı, cari yok), G (kesin hakedişe bağlı teslim geri
//          alınamaz, kesin hakediş değişmez, fiş / cari iptali reddi), R (red), E (eşzamanlılık), P (gizlilik + ayrılmış anahtar + denetim).
// Tek tek seçilir: node a4o-sinama.js O,E
process.env.A3_M4 = "1";
const path = require("path");
const O = require("./ortak");
const A3 = require("./a3-sinama");
const { psql, psqlDene, semaOzet, baglan, deneTx } = O;
const { F_, BAS, VER, TES, GERI, malzemeVer, deger, tek, kodu, ist, adimlar, PER, KUL, subOf } = A3;

const KOK = path.join(__dirname, "../..");
const M42 = path.join(KOK, "stok-v2/model2/M4-2-hakedis-taslak.sql");
const M42G = path.join(KOK, "stok-v2/model2/M4-2-hakedis-taslak-geri-al.sql");
const M43 = path.join(KOK, "stok-v2/model2/M4-3-hakedis-onay.sql");
const M43G = path.join(KOK, "stok-v2/model2/M4-3-hakedis-onay-geri-al.sql");
const SECIM = (process.argv[2] || "K,O,T,Y,B,G,R,E,D,P").split(",");
const M42_IZ = "d79af3fb0829ff5f2d0bcd8f53c28c3c";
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
const kd = (r) => `${kodu(r)}${r.ok ? "" : " «" + kisa(r.ileti, 110) + "»"}`;

// Kullanıcılar (Tanımlar). ISC = işçilik belgesi (Üretim + Cari görüntüleme). 9. tur madde 2: onay için hakedis.onayla + ücret görme + belge
// YETER; hiçbir modülde kaydetme gerekmez (önceki sürümdeki KAY = car_yaz'ın 7 modül kuralı kaldırıldı). Onaylayıcılara kaydetme VERİLMEZ ki
// sınamalar kaydetmesiz onayı ölçsün.
const ISC = { uretim: { goruntuleme: true }, cari: { goruntuleme: true } };
const K = { hz: "m43hazirla@atolye.local", on: "m43onay@atolye.local", on2: "m43onay2@atolye.local", hzon: "m43hzon@atolye.local",
  onG: "m43onayg@atolye.local", onB: "m43onayb@atolye.local", onK: "m43onayk@atolye.local", tum: "m43tum@atolye.local" };
const YT = {
  hz: { hakedis: { hazirla: true }, ucret: { gor: true }, ...ISC },
  on: { hakedis: { onayla: true }, ucret: { gor: true }, ...ISC },
  on2: { hakedis: { onayla: true }, ucret: { gor: true }, ...ISC },
  hzon: { hakedis: { hazirla: true, onayla: true }, ucret: { gor: true }, ...ISC },
  onG: { hakedis: { onayla: true }, ...ISC }, // ücret görmez
  onB: { hakedis: { onayla: true }, ucret: { gor: true }, cari: { goruntuleme: true, kaydetme: true } }, // Üretim görüntüleme yok → belge yok
  // onK: onay + ücret + belge VE 7 modülün HEPSİNDE kaydetme açıkça false → yine onaylar (9. tur madde 2).
  onK: { hakedis: { onayla: true }, ucret: { gor: true }, uretim: { goruntuleme: true, kaydetme: false }, cari: { goruntuleme: true, kaydetme: false },
    fisler: { kaydetme: false }, muhasebe: { kaydetme: false }, siparis: { kaydetme: false }, stok: { kaydetme: false }, tanimlar: { kaydetme: false } },
  tum: { hakedis: { hazirla: true, sinif_yonet: true }, ucret: { gor: true, tanimla: true, onayla: true, kaldir: true }, ...ISC, cari: { goruntuleme: true, kaydetme: true } }, // onay YOK (kaydetme VAR — onay vermez)
};
const ID = { hz: "m43-h", on: "m43-o", on2: "m43-o2", hzon: "m43-ho", onG: "m43-og", onB: "m43-ob", onK: "m43-ok", tum: "m43-t" };
async function kullanicilar(c) {
  const k = Object.keys(K).map((a) => ({ id: ID[a], kullaniciAdi: K[a].split("@")[0], eposta: K[a], rol: "Personel", yetkiler: YT[a] }));
  await c.query("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(k)]);
}
const yetkiVer = (c, a, y) => c.query(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1
  then jsonb_set(e, '{yetkiler}', $2::jsonb) else e end) from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [ID[a], JSON.stringify(y)]);
const defterAyari = (c, d) => c.query("update tanimlar set veri = jsonb_set(veri, '{firmaBilgileri}', coalesce(veri -> 'firmaBilgileri', '{}'::jsonb) || jsonb_build_object('iscilikDefteri', $1::text)) where id = 'tekil'", [d]);

function oturumAc(c, eposta) {
  return (async () => {
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
    await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
    await c.query("set local role authenticated");
  })();
}
async function oturumSql(c, eposta, sql, p = [], { kesinlestir = true } = {}) {
  await c.query("begin");
  await oturumAc(c, eposta);
  const r = await deneTx(c, sql, p);
  await c.query(r.ok && kesinlestir ? "commit" : "rollback");
  return r;
}
const fn = (c, eposta, ad, yuk, o) => oturumSql(c, eposta, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)], o).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
const UT = (ek) => ({ istek: ist("uct"), kapsam: "genel", adim_turu: "proses", durum: "ucretli", ...ek });
const aynaOz = (db) => O.degismezlik(db, O.tablolar(db)); // bütün public tablolar

// Fikstür kopyası + yardımcılar.
async function kopyaH(ad, { birim = 12.5 } = {}) {
  const k = await A3.kopya(ad);
  const c = k.c;
  await kullanicilar(c);
  await defterAyari(c, "Genel"); // 9. tur madde 1: eksik ayar Genel SAYILMAZ; fikstür ayarı açıkça koyar (eksik / tanınmayan hâl O-B8'de)
  const b = await F_.bas(c, BAS("ur-1"));
  if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
  const [A1] = await adimlar(c, "ur-1");
  const bugun = await deger(c, "select ((now() at time zone 'Europe/Istanbul')::date)::text");
  const gun = async (n) => deger(c, "select (($1::date) + $2::int)::text", [bugun, n]);
  let tanimli = false, at = null, atKalan = 0, urNo = 0;
  const URLER = ["ur-1", "ur-2", "ur-4"]; // her biri 20 adet; biri dolunca sıradaki başlatılır
  const X = {
    k, c, A1, bugun, gun, db: k.db,
    oz: () => aynaOz(k.db),
    tanim: async () => { if (tanimli) return; const r = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: birim })); if (!r.ok) throw new Error("tanım: " + r.ileti); tanimli = true; },
    // Teslim: gerekirse yeni İşi Ver (20'lik) açılır. Dönüş { islem, kayit }.
    tes: async (n) => {
      await X.tanim();
      if (!at || atKalan < n) {
        if (at) { urNo++; const b2 = await F_.bas(c, BAS(URLER[urNo])); if (!b2.ok) throw new Error(`${URLER[urNo]} başlatılamadı: ${b2.ileti}`); }
        const [adim] = urNo ? await adimlar(c, URLER[urNo]) : [A1];
        const v = await F_.ver(c, VER(adim, PER.fasonP, 20)); if (!v.ok) throw new Error(`İşi Ver: ${v.kod} ${v.ileti}`);
        at = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]); await malzemeVer(c, at, 20); atKalan = 20;
      }
      const r = await F_.tes(c, TES(at, n)); if (!r.ok) throw new Error(`Teslim: ${kodu(r)} ${r.ileti}`);
      atKalan -= n;
      return { islem: r.s.islem_id, kayit: await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [r.s.islem_id]) };
    },
    geri: (islem) => F_.geri(c, GERI(islem)),
    ac: async (e = K.hz, bas = null, bit = null) => { const r = await fn(c, e, "stk2_hakedis_taslak_ac", { istek: ist("hac"), personel_id: PER.fasonP, donem_bas: bas || bugun, donem_bit: bit || bugun }); if (!r.ok) throw new Error("taslak aç: " + r.ileti); return r.s.hakedis_id; },
    surum: (id) => deger(c, "select surum from stk2_hakedis where id = $1", [id]),
    ekle: async (h, kayit, miktar, e = K.hz) => fn(c, e, "stk2_hakedis_satir_ekle", { istek: ist("hse"), hakedis_id: h, surum: await X.surum(h), kayit_id: kayit, miktar }),
    cikar: async (h, satir, e = K.hz) => fn(c, e, "stk2_hakedis_satir_cikar", { istek: ist("hsc"), hakedis_id: h, surum: await X.surum(h), satir_id: satir, gerekce: "yanlış kayıt" }),
    iptal: async (h, e = K.hz) => fn(c, e, "stk2_hakedis_taslak_iptal", { istek: ist("hti"), hakedis_id: h, surum: await X.surum(h), gerekce: "yeniden hazırlanacak" }),
    gozden: async (h, e = K.hz) => fn(c, e, "stk2_hakedis_gozden_gecir", { istek: ist("hgg"), hakedis_id: h, surum: await X.surum(h) }),
    onizle: (h, e = K.on) => oturumSql(c, e, "select stk2_hakedis_onay_onizle($1) r", [h]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; }),
    // Ekranın yaptığı: önizle → gördüğünü (sürüm, defter, görülen) onay yüküne koy.
    yuk: async (h, e = K.on) => { const o = await X.onizle(h, e); if (!o.ok) throw new Error("önizleme: " + o.ileti); return { istek: ist("hon"), hakedis_id: h, surum: o.s.surum, defter: o.s.defter, gorulen: o.s.gorulen }; },
    onayla: async (h, e = K.on, ek = {}) => fn(c, e, "stk2_hakedis_onayla", { ...(await X.yuk(h, e === K.onG || e === K.onB ? K.on : e)), ...ek }),
    reddet: async (h, e = K.on, ek = {}) => fn(c, e, "stk2_hakedis_reddet", { istek: ist("hrd"), hakedis_id: h, surum: await X.surum(h), gerekce: "eksik iş; yeniden hazırlanacak", ...ek }),
    sonuc: (istek, e = K.on) => oturumSql(c, e, "select stk2_hakedis_onay_sonuc($1) r", [istek]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; }),
    liste: (kapali = false, e = K.on) => oturumSql(c, e, "select * from stk2_hakedis_onay_listesi($1)", [kapali]),
    // Hazır taslak: n adet teslim → taslağa n → gözden geçirilmiş.
    hazir: async (n = 3, { miktar = null } = {}) => {
      const t = await X.tes(n); const h = await X.ac();
      const s = await X.ekle(h, t.kayit, miktar || n); if (!s.ok) throw new Error("ekle: " + s.ileti);
      const g = await X.gozden(h); if (!g.ok) throw new Error("gözden: " + g.ileti);
      return { ...t, h, satir: s.s.satir_id };
    },
    baslik: (id) => tek(c, "select durum, surum, degisti, mali_fis_id, onaylayan::text, son_gozden_gecirme_surum sgg, red_gerekce from stk2_hakedis where id = $1", [id]),
    pay: (kayit) => tek(c, `select trim_scale(coalesce(sum(s.miktar) filter (where h.durum = 'taslak'), 0))::text taslak,
      trim_scale(coalesce(sum(s.miktar) filter (where h.durum = 'kesin'), 0))::text kesin
      from stk2_hakedis_satir s join stk2_hakedis h on h.id = s.hakedis_id where s.kayit_id = $1 and s.durum = 'gecerli'`, [kayit]),
    mali: (h) => tek(c, `select m.*, to_jsonb(f) fis, to_jsonb(ch) car, (select count(*)::int from car_hareket x where x.fis_id = m.stk_fis_id) car_n,
      (select count(*)::int from kas_hareket x where x.fis_id = m.stk_fis_id) kas_n, (select count(*)::int from stk2_mali_fis_satir x where x.mali_fis_id = m.id) satir_n
      from stk2_mali_fis m join stk_fis f on f.id = m.stk_fis_id join car_hareket ch on ch.id = m.car_hareket_id where m.kaynak_id = $1`, [h]),
    maliSay: () => deger(c, "select (select count(*) from stk2_mali_fis)::text || '/' || (select count(*) from stk_fis where istek like 'hakedis-onay:%')::text || '/' || (select count(*) from car_hareket where ek ? 'hakedisId')::text"),
  };
  return X;
}
async function son(X, onEk) {
  const d1 = (await X.c.query("select * from stk2_a4h_denetim_v")).rows, d2 = (await X.c.query("select * from stk2_mali_denetim_v")).rows;
  const tz = await A3.temizMi(X.c);
  ok(`${onEk} hakediş + mali denetim görünümleri 0 satır; A1–A3 denetimleri temiz`, !d1.length && !d2.length && tz.temiz,
    `${JSON.stringify(d1).slice(0, 150)} ${JSON.stringify(d2).slice(0, 200)} ${tz.temiz ? "" : tz.d.slice(0, 200)}`);
}
// Başarısız beklenen çağrı: önce / sonra BÜTÜN tablolar aynı mı.
async function yarimsiz(X, f) {
  const a = X.oz(); const r = await f(); const b = X.oz();
  r.ayni = esit(a, b); r.fark = O.farklar(a, b);
  return r;
}

// ════════════════ K — kurulum / geri alma / erişim ════════════════
let KB, KC;
async function grupK() {
  yaz("\n── K — önkoşul, gidiş-dönüş, parmak izi, veri varken geri alma, erişim");
  const t0 = psqlDene(A3.yeniDb("ok0", KB), ["-f", M43]);
  ok("O-K1 M4-2 kurulu değilken M4-3 kurulmaz", !t0.ok && /M4-2 .* kurulu değil/.test(t0.hata), kisa(t0.hata, 120));
  const d1 = A3.yeniDb("ok1", KC);
  const s0 = semaOzet(d1).ozet, iz0 = psql(d1, ["-At", "-c", IZ_SQL]).trim();
  const t1 = psqlDene(d1, ["-f", M43]), t2 = psqlDene(d1, ["-f", M43]);
  ok("O-K2 önkoşul parmak izi M4-2 hâli (d79af3fb…); kurulum geçer; ikinci kurulum reddedilir", iz0 === M42_IZ && t1.ok && !t2.ok && /zaten var/.test(t2.hata), `iz ${iz0} ${kisa(t1.hata || t2.hata, 120)}`);
  const g = psqlDene(d1, ["-f", M43G]);
  const iz1 = psql(d1, ["-At", "-c", IZ_SQL]).trim();
  ok("O-K3 boş kurulumda geri al: şema dökümü (sahiplik / yetki dahil) M4-3 öncesiyle birebir; parmak izi M4-2 hâlinde", g.ok && semaOzet(d1).ozet === s0 && iz1 === M42_IZ, `${g.ok ? "" : kisa(g.hata, 160)} iz ${iz1}`);
  const d2 = A3.yeniDb("ok2", KC);
  psql(d2, ["-c", "create or replace function public.stk2_a4h_engel(p_kayit text) returns text language sql stable as $$ select null::text $$"]);
  const t3 = psqlDene(d2, ["-f", M43]);
  ok("O-K4 dilim 2 işlevi değiştirilmişse (uygunluk engeli her kayda 'yok' diyor) M4-3 kurulmaz", !t3.ok && /beklenen sürümde değil/.test(t3.hata), kisa(t3.hata, 140));
  // Veri varken geri alma durur (kesin hakediş + fiş); M4-2 geri alması da durur.
  const X = await kopyaH("okv");
  try {
    const H = await X.hazir(2);
    const r = await X.onayla(H.h);
    const s1 = semaOzet(X.db).ozet, a1 = X.oz();
    const g1 = psqlDene(X.db, ["-f", M43G]), g2 = psqlDene(X.db, ["-f", M42G]);
    ok("O-K5 kesin hakediş + fiş varken M4-3 geri al YAPILMAZ; M4-2 geri alması da durur; şema ve veri aynı", r.ok && !g1.ok && !g2.ok && semaOzet(X.db).ozet === s1 && esit(a1, X.oz()),
      `${kd(r)} | ${kisa(g1.hata, 120)} | ${kisa(g2.hata, 100)}`);
    // Erişim: Yönetici oturumu bile yeni tabloları / görünümü / iç işlevleri doğrudan kullanamaz.
    const rr = [];
    for (const sql of ["select * from stk2_mali_fis", "select * from stk2_mali_fis_satir", "select * from stk2_a4o_yedek", "select * from stk2_mali_denetim_v",
      "select * from stk2_a4o_engeller('x')", "select stk2_a4o_defter()", "select stk2_a4o_defter_ham()", "select * from stk2_a4o_satirlar('x')",
      `select stk2_a4o_fis_yaz('{"defter":"Genel"}'::jsonb, '{"defter":"Genel"}'::jsonb, 'hakedis-onay:x')`,
      "insert into stk2_mali_fis_satir (mali_fis_id, hakedis_satir_id, kayit_id, miktar, birim_ucret, tutar) values ('x','x','x',1,1,1)",
      `select fis_tek_kes('{}'::jsonb, null, null, null, 'hakedis-onay:x', null)`]) rr.push(await oturumSql(X.c, KUL.yon, sql, [], { kesinlestir: false }));
    const uc = (await X.c.query(`select p.proname, has_function_privilege('authenticated', p.oid, 'execute') a, has_function_privilege('anon', p.oid, 'execute') n
      from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and (p.proname like 'stk2_a4o%' or p.proname in
      ('stk2_hakedis_onayla', 'stk2_hakedis_reddet', 'stk2_hakedis_onay_onizle', 'stk2_hakedis_onay_listesi', 'stk2_hakedis_onay_sonuc')) order by 1`)).rows;
    const acik = uc.filter((x) => x.a).map((x) => x.proname);
    ok("O-K6 Yönetici oturumu mali tabloları / yedeği / mali denetim görünümünü / iç işlevleri (dar iç yazıcı stk2_a4o_fis_yaz dahil) / fis_tek_kes'i doğrudan kullanamaz (42501); authenticated'a yalnız 5 uç açık, anon'a hiçbiri",
      rr.every((x) => kodu(x) === "42501") && esit(acik, ["stk2_hakedis_onay_listesi", "stk2_hakedis_onay_onizle", "stk2_hakedis_onay_sonuc", "stk2_hakedis_onayla", "stk2_hakedis_reddet"])
      && uc.every((x) => !x.n), `${rr.map(kodu).join(" ")} | açık: ${acik.join(",")}`);
  } finally { await X.c.end(); }
}

// ════════════════ O — başarılı onay ════════════════
async function grupO() {
  yaz("\n── O — başarılı onay: tek işlemde başlık + fiş + cari + mali kayıt; yalnız beklenen tablolar; hata enjeksiyonu; KD-2/3/4 iç denetimi");
  const X = await kopyaH("oo", { birim: 3.3333 });
  const c = X.c;
  try {
    const H = await X.hazir(3);
    const o = await X.onizle(H.h);
    const s0 = await X.baslik(H.h);
    const a0 = X.oz();
    const r = await X.onayla(H.h);
    const fark = O.farklar(a0, X.oz()).sort();
    const BEK = ["car_hareket", "degisiklik", "fis_sayac", "stk2_hakedis", "stk2_hakedis_istek", "stk2_hakedis_iz", "stk2_mali_fis", "stk2_mali_fis_satir", "stk_fis"];
    ok("O-O1 önizleme: onaylanabilir, engel yok, defter Genel (Tanımlar ayarı Genel), KDV 'hesaplanmadi', ödeme şekli boş, tek cari satırı (Alacak), cari tarihi bugün",
      o.ok && o.s.onaylanabilir === true && o.s.engeller.length === 0 && o.s.defter === "Genel" && o.s.kdv_durumu === "hesaplanmadi" && o.s.odeme_sekli === null
      && o.s.cari_satir_sayisi === 1 && o.s.cari_yon === "Alacak" && o.s.cari_tarih === X.bugun && o.s.gozden_gecirildi === true, JSON.stringify(o.s || o).slice(0, 300));
    ok("O-O2 onay kabul; değişen tablolar YALNIZ beklenenler (başlık, iz, istek, mali fiş + satır, stk_fis, car_hareket, fiş sayacı, değişiklik sayacı) — stok / kasa / ödeme / ücret tablosu değişmez",
      r.ok && esit(fark, BEK), `${kd(r)} fark: ${fark.join(",")}`);
    const m = await X.mali(H.h);
    const b = await X.baslik(H.h);
    const top = await deger(c, "select sum(tutar)::text from stk2_hakedis_satir where hakedis_id = $1 and durum = 'gecerli'", [H.h]);
    ok("O-O3 MB-4: mali fiş tutarı = Σ satır tutarı = stk_fis.tutar = cari satır tutarı (kuruşa kadar); 2 ondalık",
      m && Number(m.tutar) === Number(top) && Number(m.fis.tutar) === Number(top) && Number(m.car.tutar) === Number(top) && /^\d+(\.\d{1,2})?$/.test(String(m.tutar)),
      `Σ ${top} mali ${m && m.tutar} fiş ${m && m.fis.tutar} cari ${m && m.car.tutar}`);
    ok("O-O4 KD-1/2/3/4: başlık ve cari satırı AYNI defter (Genel); fişte KDV boş (oran yok), mali fişte kdv_durumu 'hesaplanmadi'; ödeme şekli / vade boş; kasa hareketi yok; tek cari satırı Alacak, cari = çalışan",
      m && m.fis.defter === "Genel" && m.car.defter === "Genel" && m.defter === "Genel" && m.fis.kdv == null && m.kdv_durumu === "hesaplanmadi"
      && m.car.odeme_sekli == null && m.car.vade == null && m.kas_n === 0 && m.car_n === 1 && m.car.yon === "Alacak" && m.car.cari_id === PER.fasonP && m.cari_id === PER.fasonP,
      m ? JSON.stringify({ fd: m.fis.defter, cd: m.car.defter, kdv: m.fis.kdv, od: m.car.odeme_sekli, kas: m.kas_n, n: m.car_n, yon: m.car.yon }) : "mali yok");
    ok("O-O5 K3-5: cari tarihi = onay günü (İstanbul), dönem ayrıca saklı; fiş türü İşçilik, istek 'hakedis-onay:<id>', ek hakedisId / maliFisId / kdvDurumu",
      m && m.car.tarih === X.bugun && String(m.cari_tarih).length > 0 && m.fis.tur === "İşçilik" && m.fis.istek === "hakedis-onay:" + H.h && m.olay_anahtari === "hakedis-onay:" + H.h
      && m.car.ek.hakedisId === H.h && m.car.ek.maliFisId === m.id && m.car.ek.kdvDurumu === "hesaplanmadi" && m.fis.ek && m.fis.ek.hakedisId === H.h,
      m ? JSON.stringify({ t: m.car.tarih, tur: m.fis.tur, i: m.fis.istek, ek: m.car.ek }).slice(0, 250) : "");
    ok("O-O6 başlık 'kesin', sürüm +1, onaylayan = onaylayanın sabit kimliği (sub), mali_fis_id bağlı; mali satır sayısı = etkin satır; dönüş {hakedis_id, durum, surum, istek, mali_fis_id, fis_no}",
      b.durum === "kesin" && b.surum === s0.surum + 1 && b.onaylayan === subOf(K.on) && b.mali_fis_id === m.id && m.satir_n === 1
      && r.s.durum === "kesin" && r.s.mali_fis_id === m.id && r.s.fis_no === m.stk_fis_id && r.s.surum === b.surum, `${JSON.stringify(b)} ${JSON.stringify(r.s)}`);
    const iz = await tek(c, "select olay, yeni from stk2_hakedis_iz where hakedis_id = $1 order by id desc limit 1", [H.h]);
    ok("O-O7 iz 'onay': mali fiş / fiş / cari satırı / tutar / defter / KDV durumu / hazırlayan_ayni=false", iz.olay === "onay" && iz.yeni.mali_fis_id === m.id
      && iz.yeni.stk_fis_id === m.stk_fis_id && iz.yeni.defter === "Genel" && iz.yeni.kdv_durumu === "hesaplanmadi" && iz.yeni.hazirlayan_ayni === false, JSON.stringify(iz).slice(0, 250));
    // Hata enjeksiyonu: onay işleminin her yazma adımında hata → bütün tablolar birebir aynı.
    const ADIM = [["stk_fis", "insert"], ["car_hareket", "insert"], ["stk2_mali_fis", "insert"], ["stk2_mali_fis_satir", "insert"], ["stk2_hakedis", "update"],
      ["stk2_hakedis_iz", "insert"], ["stk2_hakedis_istek", "insert"], ["fis_sayac", "insert or update"]];
    const enj = [];
    const H2 = await X.hazir(2);
    for (const [t, olay] of ADIM) {
      await c.query(`create function public.zz_hata_${t}() returns trigger language plpgsql as $$ begin raise exception 'enjekte hata' using errcode = 'M2999'; end $$`);
      await c.query(`create trigger zz_hata after ${olay} on public.${t} for each row execute function public.zz_hata_${t}()`);
      const rr = await yarimsiz(X, () => X.onayla(H2.h));
      await c.query(`drop trigger zz_hata on public.${t}; drop function public.zz_hata_${t}()`);
      enj.push({ t, olay, kod: kodu(rr), ayni: rr.ayni, fark: rr.fark });
    }
    const sonra = await X.onayla(H2.h);
    ok("O-O8 hata enjeksiyonu (fiş, cari satırı, mali fiş, mali satır, başlık güncellemesi, iz, istek kapatma, fiş sayacı): her biri M2999 ile düşer ve BÜTÜN tablolar birebir aynı kalır (yarım kayıt yok); hatasız tekrar geçer",
      enj.every((x) => x.kod === "M2999" && x.ayni) && sonra.ok, `${enj.map((x) => `${x.t}:${x.kod}${x.ayni ? "" : "≠" + x.fark.join("+")}`).join(" ")} | ${kd(sonra)}`);
    // KD-2/3/4 sunucu engeli: cari satırı yazılırken defter / ödeme şekli, fiş yazılırken KDV değiştirilirse iç denetim M2446 → hiçbir şey yazılmaz.
    const H3 = await X.hazir(1);
    const bozan = [["car_hareket", "new.defter := 'Resmi';", "KD-4 cari defteri başlıktan farklı"], ["car_hareket", "new.odeme_sekli := 'Nakit';", "KD-3 ödeme şekli dolu"],
      ["stk_fis", "new.kdv := 20;", "KD-2 fişte KDV oranı"], ["stk_fis", "new.defter := 'Resmi';", "KD-4 fiş defteri Tanımlar'dan farklı"]];
    const ic = [];
    for (const [t, govde, ad] of bozan) {
      await c.query(`create function public.zz_boz() returns trigger language plpgsql as $$ begin ${govde} return new; end $$`);
      await c.query(`create trigger zz_boz before insert on public.${t} for each row execute function public.zz_boz()`);
      const rr = await yarimsiz(X, () => X.onayla(H3.h));
      await c.query(`drop trigger zz_boz on public.${t}; drop function public.zz_boz()`);
      ic.push({ ad, kod: kodu(rr), ayni: rr.ayni });
    }
    ok("O-O9 KD-2/3/4 yeni hakediş yolunda sunucuda engellenir: fiş ya da cari satırı yazılırken defter ayrışması / KDV oranı / ödeme şekli oluşursa iç denetim M2446, hiçbir şey yazılmaz",
      ic.every((x) => x.kod === "M2446" && x.ayni), ic.map((x) => `${x.ad}:${x.kod}${x.ayni ? "" : "≠"}`).join(" | "));
    // Tanınmayan alan (tutar / cari / KDV / ödeme şekli istemciden gelmez).
    const ek = [];
    for (const f of [{ tutar: 1 }, { cari_id: PER.u1 }, { kdv: 0 }, { odeme_sekli: "Nakit" }]) ek.push(await yarimsiz(X, () => X.onayla(H3.h, K.on, f)));
    ok("O-O10 istemci tutar / cari / KDV (0 dahil) / ödeme şekli gönderirse M2420 «tanınmayan alan», yarım kayıt yok", ek.every((x) => kodu(x) === "M2420" && x.ayni), ek.map(kd).join(" | "));
    // Boş taslak (gözden geçirilmiş) → M2442.
    const hb = await X.ac(); await X.gozden(hb);
    const bos = await yarimsiz(X, () => X.onayla(hb));
    ok("O-O11 etkin satırı olmayan taslak onaylanmaz (M2442), yarım kayıt yok", kodu(bos) === "M2442" && bos.ayni, kd(bos));
    // car_tutar_bulgu kurulu iken (canlıda kurulu olabilir) onay yine geçer ve bulgu yazmaz.
    await c.query("update stk_ayar set car_tutar_kurulum = now() where id = 'tekil'");
    const ct = await X.onayla(H3.h);
    const bulgu = await deger(c, "select count(*)::int from information_schema.tables where table_name = 'car_tutar_bulgu'") ? await deger(c, "select count(*)::int from car_tutar_bulgu") : 0;
    await c.query("update stk_ayar set car_tutar_kurulum = null where id = 'tekil'");
    ok("O-O12 cari tutar denetimi (car_tutar_kurulum) açıkken de onay geçer; bulgu yazılmaz", ct.ok && bulgu === 0, `${kd(ct)} bulgu ${bulgu}`);
    // D1: dönem geçmişte açılmış taslak → cari tarihi yine onay günü; dönem mali fişte saklı.
    const t = await X.tes(1); const g5 = await X.gun(-5);
    const hd = await X.ac(K.hz, g5, X.bugun); await X.ekle(hd, t.kayit, 1); await X.gozden(hd);
    const rd = await X.onayla(hd); const md = await X.mali(hd);
    ok("O-O13 K3-5: dönemi 5 gün önce başlayan hakedişte cari tarihi onay günü, dönem başı mali fişte ve cari ekinde saklı", rd.ok && md.car.tarih === X.bugun
      && md.car.ek.donemBas === g5 && String(md.donem_bas).length > 0, `${kd(rd)} ${md && md.car.tarih} ${md && md.car.ek.donemBas}`);
    await son(X, "O-O14");
  } finally { await c.end(); }
}

// ════════════════ T — istek kimliği ════════════════
async function grupT() {
  yaz("\n── T — aynı istek, farklı içerik, ikinci onay, yanıt kaybı (sonuç ucu + yeniden gönderim), ulaşmadı, tekil kısıtlar");
  const X = await kopyaH("ot");
  const c = X.c;
  try {
    const H = await X.hazir(2);
    const y = await X.yuk(H.h);
    const r1 = await fn(c, K.on, "stk2_hakedis_onayla", y);
    const s1 = await X.maliSay(), a1 = X.oz();
    const r2 = await fn(c, K.on, "stk2_hakedis_onayla", y);
    ok("O-T1 aynı istek + aynı gövde ikinci kez: ilk sonuç (hata değil), hiçbir tablo değişmez", r1.ok && r2.ok && esit(r1.s, r2.s) && esit(a1, X.oz()) && s1 === "1/1/1", `${kd(r2)} ${s1}`);
    const r3 = await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", { ...y, surum: y.surum + 5 }));
    ok("O-T2 aynı istek farklı içerikle: M2426, yarım kayıt yok", kodu(r3) === "M2426" && r3.ayni, kd(r3));
    const r4 = await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", { ...y, istek: ist("hon") }));
    ok("O-T3 farklı istekle ikinci onay: M2440 «zaten onaylandı (kesin; fiş …)», fiş numarası iletide; ikinci fiş / cari satırı yok",
      kodu(r4) === "M2440" && /zaten onaylandı/.test(r4.ileti) && r4.ileti.includes(r1.s.fis_no) && r4.ayni, kd(r4));
    // Yanıt kaybı: istemci yanıtı alamadı → sonuç ucu ilk sonucu verir; başka onaylayıcı null görür; aynı gövdeyle yeniden gönderim de ilk sonuç.
    const sn = await X.sonuc(y.istek), sn2 = await X.sonuc(y.istek, K.on2), rb = await fn(c, K.on2, "stk2_hakedis_onayla", y);
    ok("O-T4 yanıt kaybı: sonuç ucu ilk sonucu verir (islem onay_hakedis); başka onaylayıcı null görür ve aynı gövdeyle M2426 alır",
      sn.ok && sn.s && sn.s.islem === "onay_hakedis" && esit(sn.s.sonuc, r1.s) && sn2.ok && sn2.s === null && kodu(rb) === "M2426", `${JSON.stringify(sn.s).slice(0, 120)} | ${JSON.stringify(sn2.s)} | ${kd(rb)}`);
    // Ulaşmadı: işlem sunucuda geri sarıldı (kesinleşmedi) → sonuç ucu null; yeniden gönderim tek yazım.
    const H2 = await X.hazir(2);
    const y2 = await X.yuk(H2.h);
    const a2 = X.oz();
    const u1 = await fn(c, K.on, "stk2_hakedis_onayla", y2, { kesinlestir: false });
    const yok = esit(a2, X.oz()), sn3 = await X.sonuc(y2.istek);
    const u2 = await fn(c, K.on, "stk2_hakedis_onayla", y2), u3 = await fn(c, K.on, "stk2_hakedis_onayla", y2);
    ok("O-T5 ulaşmadı (işlem geri sarıldı): hiçbir şey yazılmamış, sonuç ucu null; aynı istekle yeniden gönderim TEK onay yazar, üçüncü gönderim ilk sonucu verir",
      u1.ok && yok && sn3.ok && sn3.s === null && u2.ok && u3.ok && esit(u2.s, u3.s) && (await X.maliSay()) === "2/2/2", `${kd(u2)} ${await X.maliSay()}`);
    // Veritabanı düzeyi: aynı hakedişe ikinci mali fiş / aynı onay anahtarıyla ikinci stk_fis tekil kısıtlara takılır.
    await c.query("begin");
    await c.query("select set_config('stk2.a4o', '1', true)");
    const m = await tek(c, "select * from stk2_mali_fis where kaynak_id = $1", [H.h]);
    const d1 = await deneTx(c, `insert into stk2_mali_fis (id, tur, kaynak_tur, kaynak_id, olay_anahtari, durum, cari_id, para_birimi, tutar, defter, kdv_durumu, donem_bas, donem_son, cari_tarih, stk_fis_id, car_hareket_id)
      select 'mf-x', tur, kaynak_tur, kaynak_id, olay_anahtari, durum, cari_id, para_birimi, tutar, defter, kdv_durumu, donem_bas, donem_son, cari_tarih, stk_fis_id, car_hareket_id from stk2_mali_fis where id = $1`, [m.id]);
    await c.query("set local session_replication_role = replica"); // S-3 eski yol koruması (M2003) atlanır: yalnız tekil dizin ölçülür
    const d2 = await deneTx(c, "insert into stk_fis select (jsonb_populate_record(f, jsonb_build_object('id', 'fis-x'))).* from stk_fis f where f.id = $1", [m.stk_fis_id]);
    await c.query("rollback");
    ok("O-T6 veritabanı düzeyi: aynı hakediş / onay anahtarıyla ikinci mali fiş ve ikinci stk_fis tekil kısıtlara takılır (23505)", kodu(d1) === "23505" && kodu(d2) === "23505" && /stk_fis_istek/.test(d2.ileti),
      `${kd(d1)} | ${kd(d2)}`);
    await son(X, "O-T7");
  } finally { await c.end(); }
}

// ════════════════ Y — yetki ════════════════
async function grupY() {
  yaz("\n── Y — yetki matrisi, sonradan kaldırılan yetki, sahiplik, yetki kaldırma yarışı, K3-2, pg_proc sırası");
  const X = await kopyaH("oy");
  const c = X.c;
  const c2 = await baglan(X.db);
  try {
    const H = await X.hazir(2);
    const y = await X.yuk(H.h);
    const den = [];
    for (const e of [K.hz, K.onG, K.onB, K.tum]) den.push(await yarimsiz(X, () => fn(c, e, "stk2_hakedis_onayla", { ...y, istek: ist("hon") })));
    const okuma = [await X.onizle(H.h, K.hz), await X.onizle(H.h, K.onG), await X.onizle(H.h, K.onB), await X.onizle(H.h, K.tum), await X.liste(false, K.hz)];
    const okK = await X.onizle(H.h, K.onK);
    const redK = await yarimsiz(X, () => X.reddet(H.h, K.hz));
    ok("O-Y1 onay yetkisi olmayan (hazırlayıcı; tüm ücret yetkileri + cari kaydetme olan), ücret görmeyen, belge göremeyen onaylayamaz (42501), yarım kayıt yok; önizleme / liste / red de onay + ücret + belge ister; kaydetmesiz onaylayıcı önizleyebilir",
      den.every((x) => kodu(x) === "42501" && x.ayni) && okuma.every((x) => kodu(x) === "42501") && okK.ok && kodu(redK) === "42501" && redK.ayni,
      `${den.map(kodu).join(" ")} | okuma ${okuma.map(kodu).join(" ")} | onK önizleme ${kodu(okK)} | red ${kodu(redK)}`);
    // 9. tur madde 2: 7 modülün hiçbirinde kaydetmesi olmayan (hepsi açıkça false) onaylayıcı ONAYLAR; fiş + cari satırı yazılır, olusturan = e-postası.
    const HK = await X.hazir(1);
    const rK = await X.onayla(HK.h, K.onK);
    const mK = rK.ok ? await X.mali(HK.h) : null;
    const kayYok = await deger(c, `select count(*)::int from tanimlar t, jsonb_array_elements(t.veri -> 'kullanicilar') e, jsonb_each(e -> 'yetkiler') m
      where e ->> 'id' = $1 and coalesce((m.value ->> 'kaydetme')::boolean, false)`, [ID.onK]);
    ok("O-Y1b yetki = hakedis.onayla + ücret görme + belge (Üretim + Cari görüntüleme): HİÇBİR modülde kaydetmesi olmayan onaylayıcı onaylar; fiş / cari satırı / mali fiş yazılır, cari satırını yazan oturum onaylayan",
      kayYok === 0 && rK.ok && mK && mK.car_n === 1 && mK.car.olusturan === K.onK && mK.fis.olusturan === K.onK && (await X.baslik(HK.h)).onaylayan === subOf(K.onK),
      `kaydetme açık modül ${kayYok} | ${kd(rK)} ${mK ? mK.car.olusturan + " / " + mK.fis.olusturan : ""}`);
    // Ortak yazıcının genel kuralı gevşemedi: aynı kaydetmesiz kullanıcı car_yaz / fis_tek_kes / dar iç yazıcıyı doğrudan çağıramaz.
    const gen = [await oturumSql(c, K.onK, `select car_yaz('{"satirlar":[]}'::jsonb)`, [], { kesinlestir: false }),
      await oturumSql(c, K.onK, `select fis_tek_kes('{"aile":"para","tur":"Tahsilat","onek":"TH"}'::jsonb, null, null, null, 'x-${Date.now()}', null)`, [], { kesinlestir: false }),
      await oturumSql(c, K.onK, `select stk2_a4o_fis_yaz('{}'::jsonb, '{}'::jsonb, 'hakedis-onay:x')`, [], { kesinlestir: false })];
    ok("O-Y1c genel yetki GEVŞEMEDİ: kaydetmesiz onaylayıcının car_yaz / fis_tek_kes çağrısı 42501 (car_yaz'ın 7 modül kuralı), dar iç yazıcı doğrudan çağrıda 42501 (uygulama rolüne kapalı)",
      gen.every((x) => kodu(x) === "42501"), gen.map(kd).join(" | "));
    // Sonradan kaldırılan yetki: sonuç ucu ve yeniden gönderim 42501; geri verilince ilk sonuç.
    const r1 = await fn(c, K.on, "stk2_hakedis_onayla", y);
    const kal1 = [];
    for (const yt of [{ ...YT.on, hakedis: {} }, { ...YT.on, ucret: {} }, { hakedis: { onayla: true }, ucret: { gor: true }, cari: { goruntuleme: true, kaydetme: true } }]) {
      await yetkiVer(c, "on", yt);
      kal1.push(await X.sonuc(y.istek), await fn(c, K.on, "stk2_hakedis_onayla", y));
    }
    await yetkiVer(c, "on", YT.on);
    const g1 = await X.sonuc(y.istek), g2 = await fn(c, K.on, "stk2_hakedis_onayla", y);
    const kodlar = kal1.map(kodu);
    ok("O-Y2 onay yetkisi / ücret görme / belge (Üretim görüntüleme; yerine cari kaydetme verilse de) sonradan kaldırılınca sonuç ucu ve yeniden gönderim 42501; yetkiler geri verilince yine ilk sonuç",
      r1.ok && esit(kodlar, ["42501", "42501", "42501", "42501", "42501", "42501"]) && g1.ok && esit(g1.s.sonuc, r1.s) && g2.ok && esit(g2.s, r1.s), `${kd(r1)} | ${kodlar.join(" ")} | ${kodu(g1)} ${kodu(g2)}`);
    // K3-2: hazırlayan + onaylayan aynı kişi → kendi taslağını onaylayabilir; izde görünür.
    const t = await X.tes(1);
    const h2 = await X.ac(K.hzon); await X.ekle(h2, t.kayit, 1, K.hzon); await X.gozden(h2, K.hzon);
    const on2 = await X.onizle(h2, K.hzon);
    const rk = await X.onayla(h2, K.hzon);
    const iz = await tek(c, "select yeni ->> 'hazirlayan_ayni' a from stk2_hakedis_iz where hakedis_id = $1 and olay = 'onay'", [h2]);
    const li = (await X.liste(true, K.hzon)).rows.find((x) => x.id === h2);
    ok("O-Y3 K3-2: onay yetkisi olan hazırlayan kendi taslağını onaylayabilir; önizlemede hazirlayan_ben, izde hazirlayan_ayni=true, listede hazirlayan_ben + onaylayan_ben",
      on2.ok && on2.s.hazirlayan_ben === true && rk.ok && iz.a === "true" && li && li.hazirlayan_ben && li.onaylayan_ben, `${kd(rk)} iz ${iz && iz.a}`);
    // Yetki kaldırma YARIŞI. (a) Tanımlar'da yetki kaldırma işlemi açıkken onay gelir; (b) onay açıkken yetki kaldırma gelir.
    const ac = async (cl, e) => { await cl.query("begin"); await cl.query("set local lock_timeout = '15s'"); if (e) await oturumAc(cl, e); };
    const bekliyor = async (cl) => { for (let i = 0; i < 60; i++) { if ((await deger(c, "select wait_event_type from pg_stat_activity where pid = $1", [cl.processID])) === "Lock") return true; await O.uyu(50); } return false; };
    const H3 = await X.hazir(1); const y3 = await X.yuk(H3.h);
    const a3 = X.oz();
    await ac(c2, null);
    await c2.query(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1 then jsonb_set(e, '{yetkiler}', $2::jsonb) else e end)
      from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [ID.on, JSON.stringify({ ...YT.on, hakedis: {} })]);
    const cb = await baglan(X.db);
    await ac(cb, K.on);
    const pb = deneTx(cb, "select stk2_hakedis_onayla($1::jsonb) r", [JSON.stringify(y3)]);
    const bek = await bekliyor(cb);
    await c2.query("commit");
    const rb = await pb; await cb.query(rb.ok ? "commit" : "rollback"); await cb.end();
    const farkA = O.farklar(a3, X.oz());
    const yaA = !farkA.some((t) => /^(stk2_hakedis|stk2_mali|stk_fis|car_hareket|kas_hareket|fis_sayac)/.test(t));
    ok("O-Y4 yarış (a): yetki kaldırma işlemi açıkken gelen onay Tanımlar satır kilidinde (FOR SHARE) bekler; kaldırma kesinleşince kilit altındaki yetki denetimi 42501 verir — fiş / cari / mali / hakediş yazılmaz (yalnız Tanımlar ve sayaç değişti)",
      bek && kodu(rb) === "42501" && yaA, `bekledi ${bek} ${kd(rb)} değişen: ${farkA.join(",")}`);
    await yetkiVer(c, "on", YT.on);
    // (b) onay açıkken yetki kaldırma → kaldırma bekler (değişiklik sayacı), onay kesinleşir; sıralamada onay önce. Kaldırma sonrası sonuç / tekrar 42501.
    const y4 = await X.yuk(H3.h);
    const ca = await baglan(X.db);
    await ac(ca, K.on);
    const ra = await deneTx(ca, "select stk2_hakedis_onayla($1::jsonb) r", [JSON.stringify(y4)]);
    await ac(c2, null);
    const pk = deneTx(c2, `update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1 then jsonb_set(e, '{yetkiler}', $2::jsonb) else e end)
      from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [ID.on, JSON.stringify({ ...YT.on, hakedis: {} })]);
    const bek2 = await bekliyor(c2);
    await ca.query(ra.ok ? "commit" : "rollback"); await ca.end();
    const rk2 = await pk; await c2.query(rk2.ok ? "commit" : "rollback");
    const tek4 = await fn(c, K.on, "stk2_hakedis_onayla", y4);
    ok("O-Y5 yarış (b): onay açıkken gelen yetki kaldırma Tanımlar satır kilidinde bekler; onay kesinleşir (sıralamada önce), kaldırma ardından kesinleşir; onaylayanın yeniden gönderimi artık 42501",
      ra.ok && bek2 && rk2.ok && kodu(tek4) === "42501" && (await X.baslik(H3.h)).durum === "kesin", `${kd(ra)} bekledi ${bek2} ${kd(rk2)} | tekrar ${kodu(tek4)}`);
    await yetkiVer(c, "on", YT.on);
    // Denetim sırası: yetki istek defterinden ÖNCE (pg_proc gövdesinde).
    const sira = (await c.query(`select p.proname, position('stk2_a4o_yetki()' in d) y, position('stk2_a4h_istek(' in d) i,
      position('from public.tanimlar where id = ''tekil'' for share' in d) k, position('stk2_a4o_yetki()' in substr(d, position('for share' in d))) y2,
      position('stk2_a4o_yaz_yetki' in d) eski, position('fis_tek_kes' in d) ft, position('car_yaz' in d) cy
      from pg_proc p, pg_get_functiondef(p.oid) d where p.proname in ('stk2_hakedis_onayla', 'stk2_hakedis_reddet') order by 1`)).rows;
    const [so, sr] = sira;
    ok("O-Y6 gövde sırası: onay ve red uçlarında yetki denetimi istek defterinden önce; onayda Tanımlar FOR SHARE istek defterinden önce ve ardından yetki yeniden; eski kaydetme denetimi / fis_tek_kes / car_yaz çağrısı yok; red kilit almaz",
      sira.length === 2 && sira.every((x) => x.y > 0 && x.y < x.i && !x.eski && !x.ft && !x.cy) && so.k > so.y && so.k < so.i && so.y2 > 0 && sr.k === 0, JSON.stringify(sira));
    await son(X, "O-Y7");
  } finally { await c2.end().catch(() => {}); await c.end(); }
}

// ════════════════ B — bayat ════════════════
async function grupB() {
  yaz("\n── B — bayat sürüm, gözden geçirme (K3-3), görülen içerik, bozulmuş kayıt, KD-1 defter ayarı, cari yok");
  const X = await kopyaH("ob");
  const c = X.c;
  try {
    const H = await X.hazir(2);
    const y = await X.yuk(H.h);
    const t2 = await X.tes(1);
    await X.ekle(H.h, t2.kayit, 1);
    const b1 = await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", y));
    ok("O-B1 önizlemeden sonra taslağa satır eklendi: eski sürümle onay M2434, yarım kayıt yok", kodu(b1) === "M2434" && b1.ayni, kd(b1));
    const o2 = await X.onizle(H.h);
    const b2 = await yarimsiz(X, () => X.onayla(H.h));
    ok("O-B2 K3-3: gözden geçirmeden sonra değişen taslak önizlemede onaylanamaz (engel 'gozden'), güncel sürümle onay da M2441", o2.ok && o2.s.onaylanabilir === false
      && o2.s.engeller.some((e) => e.tur === "gozden") && kodu(b2) === "M2441" && b2.ayni, `${JSON.stringify(o2.s && o2.s.engeller)} ${kd(b2)}`);
    await X.gozden(H.h);
    const yy = await X.yuk(H.h);
    const boz1 = { ...yy, gorulen: { ...yy.gorulen, toplam: Number(yy.gorulen.toplam) + 0.01 } };
    const boz2 = { ...yy, gorulen: { ...yy.gorulen, satirlar: yy.gorulen.satirlar.slice(1) } };
    const boz3 = { ...yy, gorulen: { ...yy.gorulen, satirlar: yy.gorulen.satirlar.map((s, i) => (i ? s : [s[0], s[1], Number(s[2]) + 1, s[3]])) } };
    const gb = [await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", boz1)), await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", boz2)),
      await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", boz3)), await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", { ...yy, gorulen: null }))];
    ok("O-B3 ekranın gördüğü içerik farklı (toplam 1 kuruş, eksik satır, miktar, boş): M2441, yarım kayıt yok", gb.every((x) => kodu(x) === "M2441" && x.ayni), gb.map(kodu).join(" "));
    // Teslim geri alınınca taslak «değişti» → onay listesinde gözden geçirme bekliyor, onay M2441.
    await X.geri(t2.islem);
    const li = (await X.liste()).rows.find((x) => x.id === H.h);
    const b4 = await yarimsiz(X, () => X.onayla(H.h));
    ok("O-B4 taslaktaki teslim geri alındı (pay düştü, «değişti»): listede 'gozden_gecirme_bekliyor', onay M2441", li && li.grup === "gozden_gecirme_bekliyor" && kodu(b4) === "M2441" && b4.ayni, `${li && li.grup} ${kd(b4)}`);
    await X.gozden(H.h);
    // Bozulmuş veri (tetikler atlanarak): iptal kayıt, birim ücret farkı, Σ pay > adet, cari yok → onay reddedilir.
    const bozK = async (sql, p) => { await c.query("begin"); await c.query("set local session_replication_role = replica"); await c.query(sql, p); await c.query("commit"); };
    const res = [];
    const ky = await tek(c, "select kayit_id, birim_ucret from stk2_hakedis_satir where hakedis_id = $1 and durum = 'gecerli'", [H.h]);
    await bozK("update stk2_iscilik_kayit set iptal = true, iptal_zamani = now() where id = $1", [ky.kayit_id]);
    res.push(["iptal", await yarimsiz(X, () => X.onayla(H.h))]);
    await bozK("update stk2_iscilik_kayit set iptal = false, iptal_zamani = null where id = $1", [ky.kayit_id]);
    await bozK("update stk2_hakedis_satir set birim_ucret = birim_ucret + 1 where hakedis_id = $1 and durum = 'gecerli'", [H.h]);
    res.push(["birim", await yarimsiz(X, () => X.onayla(H.h))]);
    await bozK("update stk2_hakedis_satir set birim_ucret = birim_ucret - 1 where hakedis_id = $1 and durum = 'gecerli'", [H.h]);
    await bozK("update stk2_hakedis_satir set miktar = miktar + 10 where hakedis_id = $1 and durum = 'gecerli'", [H.h]);
    res.push(["adet", await yarimsiz(X, () => X.onayla(H.h))]);
    await bozK("update stk2_hakedis_satir set miktar = miktar - 10 where hakedis_id = $1 and durum = 'gecerli'", [H.h]);
    const cari = await tek(c, "select to_jsonb(x) j from cariler x where id = $1", [PER.fasonP]);
    await bozK("delete from cariler where id = $1", [PER.fasonP]);
    res.push(["cari", await yarimsiz(X, () => X.onayla(H.h))]);
    await bozK("insert into cariler select * from jsonb_populate_record(null::cariler, $1)", [cari.j]);
    ok("O-B5 bozulmuş veri: iptal kayıt / birim ücret farkı / Σ pay > adet → M2443; çalışanın cari kaydı yok → M2444; hepsinde yarım kayıt yok",
      esit(res.map(([, r]) => kodu(r)), ["M2443", "M2443", "M2443", "M2444"]) && res.every(([, r]) => r.ayni), res.map(([a, r]) => `${a}:${kd(r)}`).join(" | "));
    // KD-1: önizleme Genel; Tanımlar'da defter Resmi yapılır → eski önizlemeyle onay M2441 (bayat); yeniden önizle → Resmi; fiş + cari + mali Resmi.
    const yG = await X.yuk(H.h);
    await defterAyari(c, "Resmi");
    const b6 = await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", yG));
    const yR = await X.yuk(H.h);
    const r6 = await fn(c, K.on, "stk2_hakedis_onayla", yR);
    const m6 = await X.mali(H.h);
    await defterAyari(c, "Genel");
    const m6b = await X.mali(H.h), o6 = await X.onizle(H.h);
    ok("O-B6 KD-1: önizlemeden sonra Tanımlar defteri Genel→Resmi: eski önizlemeyle onay M2441 «bayat», yarım kayıt yok; yeni önizleme Resmi gösterir ve onay başlığı + cari satırını Resmi yazar",
      kodu(b6) === "M2441" && /defter/.test(b6.ileti) && b6.ayni && yG.defter === "Genel" && yR.defter === "Resmi" && r6.ok && m6.defter === "Resmi" && m6.fis.defter === "Resmi" && m6.car.defter === "Resmi",
      `${kd(b6)} | ${yR.defter} ${kd(r6)} ${m6 && [m6.defter, m6.fis.defter, m6.car.defter].join("/")}`);
    ok("O-B7 KD-1: ayar sonradan Genel'e dönünce kesin fişin başlığı, cari satırı ve mali kaydı DEĞİŞMEZ (Resmi); önizleme fişteki defteri gösterir",
      m6b.defter === "Resmi" && m6b.fis.defter === "Resmi" && m6b.car.defter === "Resmi" && o6.ok && o6.s.defter === "Resmi", `${m6b.defter}/${m6b.fis.defter}/${m6b.car.defter} önizleme ${o6.s && o6.s.defter}`);
    // 9. tur madde 1: tanınmayan / eksik / boş / metin olmayan / küçük harfli defter ayarı Genel SAYILMAZ → önizleme engeli M2448 + onay M2448, yarım kayıt yok.
    const H8 = await X.hazir(1);
    const yG8 = await X.yuk(H8.h);
    const b8 = [];
    for (const [ad, sql] of [["Kara", `'"Kara"'`], ["genel", `'"genel"'`], ["boş", `'""'`], ["sayı", "'1'"], ["null", "'null'"], ["yok", null]]) {
      await c.query(sql == null ? "update tanimlar set veri = veri #- '{firmaBilgileri,iscilikDefteri}' where id = 'tekil'"
        : `update tanimlar set veri = jsonb_set(veri, '{firmaBilgileri,iscilikDefteri}', ${sql}::jsonb) where id = 'tekil'`);
      const o8 = await X.onizle(H8.h);
      const rG = await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", { ...yG8, istek: ist("hon") })); // önizlemede Genel görmüş ekran
      const rN = await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_onayla", { ...yG8, istek: ist("hon"), defter: o8.ok ? o8.s.defter : null })); // yeni önizlemenin defteri (null)
      b8.push({ ad, on: o8.ok && o8.s.onaylanabilir === false && o8.s.defter === null && o8.s.engeller.some((e) => e.kod === "M2448" && /Genel \/ Resmi \/ Muhasebe/.test(e.neden)),
        kG: kodu(rG), kN: kodu(rN), ayni: rG.ayni && rN.ayni, fark: [...(rG.fark || []), ...(rN.fark || [])], ileti: rG.ileti });
    }
    await defterAyari(c, "Genel");
    const r8 = await X.onayla(H8.h);
    ok("O-B8 eksik / tanınmayan defter ayarı ('Kara', 'genel', boş, sayı, null, anahtar yok) Genel SAYILMAZ: önizleme defter=null + engel M2448 «Genel / Resmi / Muhasebe seçilmeli», onaylanabilir=false; önizlemede Genel görmüş ekranın onayı da yeni önizlemenin (null) onayı da M2448, yarım kayıt yok; ayar düzelince onay geçer",
      b8.every((x) => x.on && x.kG === "M2448" && x.kN === "M2448" && x.ayni) && /eksik ya da geçersiz/.test(b8[0].ileti) && r8.ok,
      b8.map((x) => `${x.ad}:${x.on ? "önz✓" : "önz✗"} ${x.kG}/${x.kN}${x.ayni ? "" : "≠" + JSON.stringify(x.fark).slice(0, 300)}`).join(" ") + ` | düzelince ${kd(r8)} | «${kisa(b8[0].ileti, 120)}»`);
    await son(X, "O-B9");
  } finally { await c.end(); }
}

// ════════════════ G — kesin hakediş sonrası ════════════════
async function grupG() {
  yaz("\n── G — kesin hakedişe bağlı teslim geri alınamaz (tam / kısmi / taslak + kesin); kesin hakediş, fişi ve cari satırı değişmez");
  const X = await kopyaH("og");
  const c = X.c;
  try {
    const H = await X.hazir(3);
    await X.onayla(H.h);
    const g1 = await yarimsiz(X, () => X.geri(H.islem));
    ok("O-G1 kesin hakedişe bağlı teslimin geri alınması M2437; iletide hakediş kimliği ve 'düzeltme belgesi'; BÜTÜN tablolar aynı",
      kodu(g1) === "M2437" && g1.ileti.includes(H.h) && /Düzeltme belgesi/.test(g1.ileti) && g1.ayni, kd(g1));
    // Kısmi: 5 adetlik teslimin 2'si kesin, 3'ü hiçbir hakedişte değil; 5 adetlik başka teslimin 2'si kesin, 3'ü taslakta.
    const t1 = await X.tes(5); const h1 = await X.ac(); await X.ekle(h1, t1.kayit, 2); await X.gozden(h1); await X.onayla(h1);
    const t2 = await X.tes(5); const h2 = await X.ac(); await X.ekle(h2, t2.kayit, 2); await X.gozden(h2); await X.onayla(h2);
    const h3 = await X.ac(); await X.ekle(h3, t2.kayit, 3);
    const p2 = await X.pay(t2.kayit);
    const g2 = await yarimsiz(X, () => X.geri(t1.islem)), g3 = await yarimsiz(X, () => X.geri(t2.islem));
    ok("O-G2 kısmi kesin pay (2/5) ve taslak + kesin pay (3 + 2) olan teslimler de geri alınamaz (M2437); taslak payı düşmez, yarım kayıt yok",
      kodu(g2) === "M2437" && kodu(g3) === "M2437" && g2.ayni && g3.ayni && p2.taslak === "3" && p2.kesin === "2", `${kd(g2)} | ${kodu(g3)} pay ${JSON.stringify(p2)}`);
    // Doğrudan kayıt değişikliği (postgres, tetikler açık) de reddedilir.
    // Bayraksız doğrudan yazma dilim 1 korumasına (M2425) takılır; dilim 1 bayrağı açıkken (iç işlevlerin yazdığı yol) güncelleme kesin pay
    // korumasına (M2437), silme yine dilim 1'in "silinemez" kuralına (M2425; tetik adı sırası) takılır.
    const bay = (sql) => async () => { await c.query("begin"); await c.query("select set_config('stk2.a4', '1', true)"); const r = await deneTx(c, sql, [H.kayit]); await c.query("rollback"); return r; };
    const d = [await yarimsiz(X, () => O.dene(c, "update stk2_iscilik_kayit set adet = adet where id = $1", [H.kayit])),
      await yarimsiz(X, () => O.dene(c, "delete from stk2_iscilik_kayit where id = $1", [H.kayit])),
      await yarimsiz(X, bay("update stk2_iscilik_kayit set iptal = true, iptal_zamani = now() where id = $1")),
      await yarimsiz(X, bay("update stk2_iscilik_kayit set birim_ucret = birim_ucret + 1, tutar = round(adet * (birim_ucret + 1), 2) where id = $1")),
      await yarimsiz(X, bay("delete from stk2_iscilik_kayit where id = $1")),
      await yarimsiz(X, bay("update stk2_iscilik_kayit set adet = adet where id = $1"))];
    ok("O-G3 kesin paylı işçilik kaydı doğrudan güncellenemez / silinemez: bayraksız M2425; dilim 1 bayrağıyla iptal (teslim geri almanın yazdığı alan) M2437, ücret değişikliği ve silme dilim 1 alan kuralına M2425; hiçbir alanı değiştirmeyen güncelleme (tasarım: satır aynı kalır) geçer; tablolar aynı",
      esit(d.map(kodu), ["M2425", "M2425", "M2437", "M2425", "M2425", "KABUL"]) && d.every((x) => x.ayni), d.map(kodu).join(" "));
    // Kesin hakediş üzerinde dilim 2 / 3 işlemleri.
    const t3 = await X.tes(1);
    const islem = [await X.ekle(H.h, t3.kayit, 1), await X.cikar(H.h, H.satir), await X.iptal(H.h), await X.gozden(H.h), await X.reddet(H.h), await X.onayla(H.h).catch((e) => ({ ok: false, kod: "ONIZLEME", ileti: e.message }))];
    ok("O-G4 kesin hakedişe satır ekleme / çıkarma / taslak iptali / gözden geçirme M2433 («kesinleşmiş»); red ve ikinci onay M2440",
      esit(islem.map(kodu), ["M2433", "M2433", "M2433", "M2433", "M2440", "M2440"]) && /kesin/.test(islem[0].ileti), islem.map(kd).join(" | "));
    // Fiş / cari satırı iptali ve değişikliği.
    const m = await X.mali(H.h);
    const fi = await yarimsiz(X, () => fn(c, KUL.yon, "fis_iptal", { no: m.stk_fis_id }));
    const du = [await yarimsiz(X, () => O.dene(c, "update car_hareket set tutar = tutar + 1 where id = $1", [m.car_hareket_id])),
      await yarimsiz(X, () => O.dene(c, "update car_hareket set defter = 'Resmi' where id = $1", [m.car_hareket_id])),
      await yarimsiz(X, () => O.dene(c, "delete from car_hareket where id = $1", [m.car_hareket_id])),
      await yarimsiz(X, () => O.dene(c, "update stk_fis set defter = 'Resmi' where id = $1", [m.stk_fis_id])),
      await yarimsiz(X, () => O.dene(c, "delete from stk_fis where id = $1", [m.stk_fis_id])),
      await yarimsiz(X, () => O.dene(c, "update stk2_mali_fis set tutar = 1 where id = $1", [m.id])),
      await yarimsiz(X, async () => { await c.query("begin"); await c.query("select set_config('stk2.a4h', '1', true)"); const r = await deneTx(c, "update stk2_hakedis set durum = 'taslak' where id = $1", [H.h]); await c.query("rollback"); return r; }),
      await yarimsiz(X, async () => { await c.query("begin"); await c.query("select set_config('stk2.a4h', '1', true)"); const r = await deneTx(c, "update stk2_hakedis_satir set miktar = 1 where id = $1", [H.satir]); await c.query("rollback"); return r; })];
    ok("O-G5 hakediş fişinin genel iptali (fis_iptal, Yönetici) M2447; fiş / cari satırı güncelleme-silme M2447; mali fiş M2445; kesin başlık / satır değişikliği (dilim 2 bayrağı açıkken bile) dilim 2 korumasına takılır (M2425: yalnız taslak değişir) — hepsinde tablolar aynı",
      kodu(fi) === "M2447" && fi.ayni && esit(du.map(kodu), ["M2447", "M2447", "M2447", "M2447", "M2447", "M2445", "M2425", "M2425"]) && du.every((x) => x.ayni),
      `${kd(fi)} | ${du.map(kodu).join(" ")}`);
    // Hakedişe girmemiş teslimin geri alınması değişmedi.
    const t4 = await X.tes(1);
    const g4 = await X.geri(t4.islem);
    ok("O-G6 hiçbir hakedişte olmayan teslimin geri alınması değişmedi (kabul)", g4.ok, kd(g4));
    await son(X, "O-G7");
  } finally { await c.end(); }
}

// ════════════════ R — red ════════════════
async function grupR() {
  yaz("\n── R — K3-4 red: gerekçe, paylar serbest, cari / mali yazılmaz, yeniden açılmaz, yeni taslak; onay listesi grupları");
  const X = await kopyaH("or");
  const c = X.c;
  try {
    const H = await X.hazir(3);
    const r0 = await yarimsiz(X, () => X.reddet(H.h, K.on, { gerekce: "  " }));
    const r00 = await yarimsiz(X, async () => { const y = { istek: ist("hrd"), hakedis_id: H.h, surum: await X.surum(H.h) }; return fn(c, K.on, "stk2_hakedis_reddet", y); });
    ok("O-R1 gerekçesiz / boş gerekçeli red M2424, yarım kayıt yok", kodu(r0) === "M2424" && kodu(r00) === "M2424" && r0.ayni && r00.ayni, `${kd(r0)} | ${kodu(r00)}`);
    const a = X.oz(), m0 = await X.maliSay();
    const r1 = await X.reddet(H.h);
    const fark = O.farklar(a, X.oz()).sort();
    const b = await X.baslik(H.h), s = await tek(c, "select durum from stk2_hakedis_satir where id = $1", [H.satir]);
    const iz = await tek(c, "select olay, gerekce, eski from stk2_hakedis_iz where hakedis_id = $1 order by id desc limit 1", [H.h]);
    ok("O-R2 red: başlık 'reddedildi' (gerekçeli), satır 'reddedildi' (silinmez), iz 'red' eski satırlarla; değişen tablolar yalnız hakediş başlık / satır / iz / istek — fiş / cari / mali YOK",
      r1.ok && b.durum === "reddedildi" && b.red_gerekce && s.durum === "reddedildi" && iz.olay === "red" && iz.eski.satirlar.length === 1
      && esit(fark, ["stk2_hakedis", "stk2_hakedis_istek", "stk2_hakedis_iz", "stk2_hakedis_satir"]) && (await X.maliSay()) === m0, `${kd(r1)} fark ${fark.join(",")}`);
    const pay = await X.pay(H.kayit);
    const yeni = await X.ac(); const e = await X.ekle(yeni, H.kayit, 3); await X.gozden(yeni);
    const on = await X.onayla(yeni);
    ok("O-R3 red sonrası pay serbest (taslak 0, kesin 0); aynı kayıt yeni taslağa tam miktarla eklenir ve onaylanır", pay.taslak === "0" && pay.kesin === "0" && e.ok && on.ok, `${JSON.stringify(pay)} ${kd(e)} ${kd(on)}`);
    const t = await X.tes(1);
    const sonra = [await yarimsiz(X, () => X.onayla(H.h).catch((x) => ({ ok: false, kod: "ONIZLEME", ileti: x.message }))), await yarimsiz(X, () => X.ekle(H.h, t.kayit, 1)),
      await yarimsiz(X, () => X.reddet(H.h)), await yarimsiz(X, () => X.gozden(H.h)), await yarimsiz(X, () => X.iptal(H.h))];
    ok("O-R4 reddedilen hakediş yeniden açılmaz: onay / red M2440, ekleme / gözden geçirme / iptal M2433; yarım kayıt yok",
      esit(sonra.map(kodu), ["M2440", "M2433", "M2440", "M2433", "M2433"]) && sonra.every((x) => x.ayni), sonra.map(kd).join(" | "));
    // Seçim: «değişti» işaretli taslak da reddedilebilir (onaylanamaz).
    const H2 = await X.hazir(1); const t5 = await X.tes(1); const s5 = await X.ekle(H2.h, t5.kayit, 1);
    await X.geri(t5.islem);
    const deg = (await X.baslik(H2.h)).degisti;
    const r5 = await X.reddet(H2.h);
    ok("O-R5 (seçim) «değişti» işaretli taslak reddedilebilir; bayat sürümle red M2434", deg === true && r5.ok && s5.ok, `${deg} ${kd(r5)}`);
    const H3 = await X.hazir(1);
    const eski = await X.surum(H3.h); await X.ekle(H3.h, (await X.tes(1)).kayit, 1);
    const r6 = await yarimsiz(X, () => fn(c, K.on, "stk2_hakedis_reddet", { istek: ist("hrd"), hakedis_id: H3.h, surum: eski, gerekce: "bayat" }));
    ok("O-R6 bayat sürümle red M2434, yarım kayıt yok", kodu(r6) === "M2434" && r6.ayni, kd(r6));
    // Onay listesi grupları (K3-7).
    const hOn = (await X.hazir(1)).h;
    const hGz = await X.ac(); await X.ekle(hGz, (await X.tes(1)).kayit, 1);
    const hEn = await X.ac(); await X.gozden(hEn);
    const hIp = await X.ac(); await X.iptal(hIp);
    const L0 = (await X.liste(false)).rows, L1 = (await X.liste(true)).rows;
    const g = (L, id) => (L.find((x) => x.id === id) || {}).grup;
    ok("O-R7 onay listesi: gözden geçirilmiş → onay_bekleyen; gözden geçirilmemiş → gozden_gecirme_bekliyor; boş → engelli; iptal hiç gelmez; kesin / reddedildi yalnız kapalılar istenince",
      g(L0, hOn) === "onay_bekleyen" && g(L0, hGz) === "gozden_gecirme_bekliyor" && g(L0, hEn) === "engelli" && !g(L0, hIp) && !g(L1, hIp)
      && !g(L0, yeni) && g(L1, yeni) === "kesin" && !g(L0, H.h) && g(L1, H.h) === "reddedildi",
      `${g(L0, hOn)} ${g(L0, hGz)} ${g(L0, hEn)} ${g(L0, hIp)} ${g(L1, yeni)} ${g(L1, H.h)}`);
    await son(X, "O-R8");
  } finally { await c.end(); }
}

// ════════════════ E — eşzamanlılık ════════════════
async function grupE() {
  yaz("\n── E — iki oturum: onay↔onay (aynı / farklı istek, ilki düşerse), onay↔teslim geri alma (iki sıra), onay↔ekle / çıkar / iptal / red, ortak kayıt, kilitlenme sayımı");
  const X = await kopyaH("oe");
  const c = X.c;
  const c1 = await baglan(X.db), c2 = await baglan(X.db);
  const tum = [];
  try {
    const ac = async (cl, e) => { await cl.query("begin"); await cl.query("set local lock_timeout = '15s'"); if (e) await oturumAc(cl, e); };
    const cagirTx = (cl, ad, yuk) => deneTx(cl, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
    const bekliyorMu = async (cl) => { for (let i = 0; i < 60; i++) { if ((await deger(c, "select wait_event_type from pg_stat_activity where pid = $1", [cl.processID])) === "Lock") return true; await O.uyu(50); } return false; };
    async function yaris(ea, fa, ya, eb, fb, yb, { aSonu = "commit" } = {}) {
      await ac(c1, ea); const ra = await cagirTx(c1, fa, ya);
      await ac(c2, eb); const pb = cagirTx(c2, fb, yb);
      const bekledi = await bekliyorMu(c2);
      await c1.query(ra.ok && aSonu === "commit" ? "commit" : "rollback");
      const rb = await pb;
      await c2.query(rb.ok ? "commit" : "rollback");
      tum.push(ra, rb);
      return { ra, rb, bekledi };
    }
    const oz = (y) => `A ${kodu(y.ra)} · B ${kd(y.rb)} · bekledi ${y.bekledi}`;
    const ONAY = "stk2_hakedis_onayla";
    const tekMali = async (h) => deger(c, "select count(*)::int from stk2_mali_fis where kaynak_id = $1", [h]);
    // E1: farklı istek.
    let H = await X.hazir(2);
    let y = await X.yuk(H.h);
    const e1 = await yaris(K.on, ONAY, y, K.on2, ONAY, { ...y, istek: ist("hon") });
    ok("O-E1 iki onaylayıcı aynı hakedişi aynı anda (farklı istek): B bekler; A onaylar; B M2440 «zaten onaylandı»; tek mali fiş / tek cari satırı",
      e1.bekledi && e1.ra.ok && kodu(e1.rb) === "M2440" && (await tekMali(H.h)) === 1, oz(e1));
    // E2: aynı istek (yanıt beklerken yeniden gönderim).
    H = await X.hazir(2); y = await X.yuk(H.h);
    const e2 = await yaris(K.on, ONAY, y, K.on, ONAY, y);
    ok("O-E2 aynı istek ilki sürerken yeniden gelir: ikinci bekler ve İLK SONUCU alır; tek mali fiş", e2.bekledi && e2.ra.ok && e2.rb.ok && esit(e2.ra.s, e2.rb.s) && (await tekMali(H.h)) === 1, oz(e2));
    // E3: ilki düşerse ikinci (farklı istek) geçer.
    H = await X.hazir(2); y = await X.yuk(H.h);
    const e3 = await yaris(K.on, ONAY, y, K.on2, ONAY, { ...y, istek: ist("hon") }, { aSonu: "rollback" });
    ok("O-E3 ilk onay kesinleşmeden düşerse bekleyen ikinci onay geçer; A'dan istek / iz / fiş kalmaz; tek mali fiş",
      e3.bekledi && e3.ra.ok && e3.rb.ok && (await tekMali(H.h)) === 1 && (await deger(c, "select count(*)::int from stk2_hakedis_istek where istek = $1", [y.istek])) === 0, oz(e3));
    // E4: onay açıkken teslim geri alma → bekler → M2437.
    H = await X.hazir(2); y = await X.yuk(H.h);
    const e4 = await yaris(K.on, ONAY, y, null, "stk2_uretim_geri_al", GERI(H.islem));
    const ki = await tek(c, "select iptal from stk2_iscilik_kayit where id = $1", [H.kayit]);
    ok("O-E4 onay açıkken teslim geri alınır: geri alma kayıt kilidinde bekler; onay kesinleşince M2437 (kesin hakediş), kayıt iptal değil",
      e4.bekledi && e4.ra.ok && kodu(e4.rb) === "M2437" && ki.iptal === false, oz(e4));
    // E5: ters sıra — geri alma açıkken onay → bekler → reddedilir (sürüm / değişti); hiçbir mali kayıt yok.
    H = await X.hazir(2); y = await X.yuk(H.h);
    const a5 = await X.maliSay();
    const e5 = await yaris(null, "stk2_uretim_geri_al", GERI(H.islem), K.on, ONAY, y);
    ok("O-E5 ters sıra: geri alma açıkken onay gelir → bekler; geri alma kesinleşince onay M2434 / M2441 (bayat), mali / fiş / cari yazılmaz; pay düşmüş, taslak «değişti»",
      e5.bekledi && e5.ra.ok && ["M2434", "M2441"].includes(kodu(e5.rb)) && (await X.maliSay()) === a5 && (await X.baslik(H.h)).degisti === true, oz(e5));
    // E6/E7: onay ↔ aynı taslağa ekleme (iki sıra).
    H = await X.hazir(1); y = await X.yuk(H.h);
    let t = await X.tes(1);
    const e6 = await yaris(K.on, ONAY, y, K.hz, "stk2_hakedis_satir_ekle", { istek: ist("hse"), hakedis_id: H.h, surum: y.surum, kayit_id: t.kayit, miktar: 1 });
    ok("O-E6 onay açıkken aynı taslağa ekleme: ekleme bekler; onay kesinleşince ekleme M2433 / M2434 — kesin hakedişe satır girmez", e6.bekledi && e6.ra.ok
      && ["M2433", "M2434"].includes(kodu(e6.rb)) && (await X.pay(t.kayit)).kesin === "0", oz(e6));
    H = await X.hazir(1); y = await X.yuk(H.h); t = await X.tes(1);
    const e7 = await yaris(K.hz, "stk2_hakedis_satir_ekle", { istek: ist("hse"), hakedis_id: H.h, surum: y.surum, kayit_id: t.kayit, miktar: 1 }, K.on, ONAY, y);
    ok("O-E7 ters sıra: ekleme açıkken onay → bekler; ekleme kesinleşince onay M2434 (bayat), yazılmaz", e7.bekledi && e7.ra.ok && kodu(e7.rb) === "M2434" && (await tekMali(H.h)) === 0, oz(e7));
    // E8: onay ↔ çıkarma, onay ↔ taslak iptali.
    H = await X.hazir(1); y = await X.yuk(H.h);
    const e8 = await yaris(K.on, ONAY, y, K.hz, "stk2_hakedis_satir_cikar", { istek: ist("hsc"), hakedis_id: H.h, surum: y.surum, satir_id: H.satir, gerekce: "yarış" });
    H = await X.hazir(1); y = await X.yuk(H.h);
    const e9 = await yaris(K.hz, "stk2_hakedis_taslak_iptal", { istek: ist("hti"), hakedis_id: H.h, surum: y.surum, gerekce: "yarış" }, K.on, ONAY, y);
    ok("O-E8 onay açıkken çıkarma → bekler, M2433 / M2434; iptal açıkken onay → bekler, M2433 / M2434 / M2440 — iptal taslak onaylanmaz",
      e8.bekledi && e8.ra.ok && ["M2433", "M2434"].includes(kodu(e8.rb)) && e9.bekledi && e9.ra.ok && ["M2433", "M2434", "M2440"].includes(kodu(e9.rb)) && (await tekMali(H.h)) === 0,
      `${oz(e8)} || ${oz(e9)}`);
    // E9: onay ↔ red (iki sıra).
    H = await X.hazir(1); y = await X.yuk(H.h);
    const e10 = await yaris(K.on, ONAY, y, K.on2, "stk2_hakedis_reddet", { istek: ist("hrd"), hakedis_id: H.h, surum: y.surum, gerekce: "yarış" });
    const H2 = await X.hazir(1); const y2 = await X.yuk(H2.h);
    const e11 = await yaris(K.on2, "stk2_hakedis_reddet", { istek: ist("hrd"), hakedis_id: H2.h, surum: y2.surum, gerekce: "yarış" }, K.on, ONAY, y2);
    ok("O-E9 onay ↔ red iki sırada: ikincisi bekler ve M2440 alır; onaylanan kesin + tek mali fiş, reddedilende mali fiş yok",
      e10.bekledi && e10.ra.ok && kodu(e10.rb) === "M2440" && e11.bekledi && e11.ra.ok && kodu(e11.rb) === "M2440" && (await tekMali(H.h)) === 1 && (await tekMali(H2.h)) === 0,
      `${oz(e10)} || ${oz(e11)}`);
    // E10: ortak kayıtlar, ters satır sırası: hA {k1 2, k2 2}, hB {k2 2, k1 2} — kilitler kimlik sırasıyla alınır → kilitlenme yok.
    const k1 = await X.tes(4), k2 = await X.tes(4);
    const hA = await X.ac(); await X.ekle(hA, k1.kayit, 2); await X.ekle(hA, k2.kayit, 2); await X.gozden(hA);
    const hB = await X.ac(); await X.ekle(hB, k2.kayit, 2); await X.ekle(hB, k1.kayit, 2); await X.gozden(hB);
    const e12 = await yaris(K.on, ONAY, await X.yuk(hA), K.on2, ONAY, await X.yuk(hB));
    const p1 = await X.pay(k1.kayit), p2 = await X.pay(k2.kayit);
    ok("O-E10 aynı iki kaydı paylaşan iki hakediş (satır sırası ters) aynı anda onaylanır: B kayıt kilidinde bekler, ikisi de geçer; kesin pay 4 + 4; kilitlenme yok",
      e12.bekledi && e12.ra.ok && e12.rb.ok && p1.kesin === "4" && p2.kesin === "4", `${oz(e12)} ${JSON.stringify([p1, p2])}`);
    const kil = tum.filter((r) => kodu(r) === "40P01").length;
    ok("O-E11 bütün E yarışlarında kilitlenme (40P01) sayısı 0", kil === 0, `40P01: ${kil} / ${tum.length} çağrı`);
    await son(X, "O-E12");
  } finally { await c1.end().catch(() => {}); await c2.end().catch(() => {}); await c.end(); }
}

// ════════════════ P — gizlilik, ayrılmış anahtar, denetim ════════════════
async function grupP() {
  yaz("\n── P — dönüşlerde kişi kimliği yok, ayrılmış onay anahtarı, hakediş ekli cari satırı, denetim görünümleri bozuk veride satır verir");
  const X = await kopyaH("op");
  const c = X.c;
  try {
    const H = await X.hazir(2);
    const r = await X.onayla(H.h);
    const o = await X.onizle(H.h), L = (await X.liste(true)).rows;
    const anah = (j) => JSON.stringify(j);
    const uuidVar = (s) => /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(s) || /@atolye\.local/.test(s);
    ok("O-P1 önizleme / liste / onay dönüşü onaylayan / hazırlayan / reddeden kimliği ya da e-posta taşımaz (yalnız _ben bayrakları)",
      r.ok && o.ok && !uuidVar(anah(o.s)) && !uuidVar(anah(L)) && !uuidVar(anah(r.s)) && !("onaylayan" in o.s) && !("olusturan" in o.s), anah(o.s).slice(0, 160));
    const p = [await yarimsiz(X, () => O.dene(c, "insert into stk_fis (id, istek) values ('fis-p1', 'hakedis-onay:hk-yok')")),
      await yarimsiz(X, () => O.dene(c, "insert into car_hareket (id, cari_id, ek) values ('car-p1', $1, jsonb_build_object('hakedisId', $2::text))", [PER.fasonP, H.h])),
      await yarimsiz(X, () => O.dene(c, "insert into car_hareket (id, cari_id, fis_id) select 'car-p2', $1, stk_fis_id from stk2_mali_fis where kaynak_id = $2", [PER.fasonP, H.h]))];
    ok("O-P2 onay dışında: 'hakedis-onay:' istekli fiş, hakedisId ekli cari satırı, hakediş fişine bağlı ikinci cari satırı yazılamaz (M2447)",
      p.every((x) => kodu(x) === "M2447" && x.ayni), p.map(kd).join(" | "));
    // Denetim görünümü bozuk veride satır verir (tetikler atlanarak): defter ayrışması, ödeme şekli, KDV, tutar, ikinci cari satırı.
    const m = await X.mali(H.h);
    const boz = async (sql, p_, beklenen) => {
      await c.query("begin"); await c.query("set local session_replication_role = replica"); await c.query(sql, p_);
      const n = (await c.query("select kural from stk2_mali_denetim_v")).rows.map((x) => x.kural);
      await c.query("rollback");
      return { n, ok: n.some((k) => beklenen.test(k)) };
    };
    const D = [await boz("update car_hareket set defter = 'Resmi' where id = $1", [m.car_hareket_id], /KD-4/),
      await boz("update car_hareket set odeme_sekli = 'Nakit' where id = $1", [m.car_hareket_id], /KD-3/),
      await boz("update stk_fis set kdv = 20 where id = $1", [m.stk_fis_id], /KD-2/),
      await boz("update car_hareket set tutar = tutar + 1 where id = $1", [m.car_hareket_id], /MB-4|tutar/),
      await boz("insert into car_hareket (id, cari_id, fis_id, tutar, defter, yon) values ('car-ek', $1, $2, 1, 'Genel', 'Alacak')", [PER.fasonP, m.stk_fis_id], /D3-3|cari satırı/),
      await boz("update stk2_hakedis set durum = 'taslak', onaylayan = null, onay_zamani = null, mali_fis_id = null where id = $1", [H.h], /kesin olmayan|bağ/)];
    ok("O-P3 mali denetim görünümü bozuk veride (tetikler atlanarak) kuralı bulur: KD-4 defter, KD-3 ödeme, KD-2 KDV, MB-4 tutar, D3-3 ikinci cari satırı, kesin olmayan hakedişe bağlı fiş",
      D.every((x) => x.ok), D.map((x) => x.n.join("+") || "∅").join(" | ").slice(0, 400));
    await son(X, "O-P4");
  } finally { await c.end(); }
}

// ════════════════ D — defter ayarı yarışı (9. tur madde 3) ════════════════
// "Son yetki kontrolü, defterin değişmediğini kanıtlamaz. Önizlemede görülen defterin onay boyunca geçerliliğini kilit veya sürüm denetimiyle
// güvenceye al." Onay Tanımlar satırını FOR SHARE kilitler. D4 karşı deneyi: değişiklik sayacı tetiği kapatılınca (kilit sırasının yan etkisi
// olarak koruma vermesin diye) kilitsiz gövde anomali üretir, kilitli gövde üretmez.
async function grupD() {
  yaz("\n── D — Tanımlar defter ayarı ↔ onay yarışı (iki sıra, geçersiz ayar), karşı deney (kilitsiz gövde)");
  const X = await kopyaH("od");
  const c = X.c;
  const c1 = await baglan(X.db), c2 = await baglan(X.db);
  const tum = [];
  try {
    const ac = async (cl, e) => { await cl.query("begin"); await cl.query("set local lock_timeout = '15s'"); if (e) await oturumAc(cl, e); };
    const bekliyorMu = async (cl) => { for (let i = 0; i < 60; i++) { if ((await deger(c, "select wait_event_type from pg_stat_activity where pid = $1", [cl.processID])) === "Lock") return true; await O.uyu(50); } return false; };
    // Bekleyen oturumun beklediği kilit: tablo adı (satır kilidinde tuple / transactionid → hangi tablo satırı, pg_locks'tan çıkarılır).
    // Teşhis: bekleyen oturumun beklediği kilit türü + (satır kilidiyse) beklenen satırın tablosu, beklenen oturumun son sorgusu.
    // (Satır beklemesinde bekleyen, satırın tuple kilidini tutar ve transactionid'de bekler; tablo tuple kilidinden okunur.)
    const neBekliyor = async (cl) => (await c.query(`select l.locktype || coalesce(':' || l.relation::regclass::text, '') ||
        coalesce(' satır:' || (select string_agg(t.relation::regclass::text, ',') from pg_locks t where t.pid = $1 and t.locktype = 'tuple'), '') w
        from pg_locks l where l.pid = $1 and not l.granted`, [cl.processID])).rows.map((x) => x.w).join(";");
    const ayarSql = (d) => [`update tanimlar set veri = jsonb_set(veri, '{firmaBilgileri,iscilikDefteri}', $1::jsonb) where id = 'tekil'`, [JSON.stringify(d)]];
    const onayTx = (cl, y) => deneTx(cl, "select stk2_hakedis_onayla($1::jsonb) r", [JSON.stringify(y)]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
    const yaziliMi = (a) => O.farklar(a, X.oz()).filter((t) => /^(stk2_hakedis|stk2_mali|stk_fis|car_hareket|kas_hareket|fis_sayac)/.test(t));
    // (a) ayar değişikliği açıkken onay gelir.
    async function ayarOnce(yeni, H) {
      const y = await X.yuk(H.h); const a = X.oz();
      await ac(c2, null); const ra = await deneTx(c2, ...ayarSql(yeni));
      await ac(c1, K.on); const pb = onayTx(c1, y);
      const bekledi = await bekliyorMu(c1);
      await c2.query(ra.ok ? "commit" : "rollback");
      const rb = await pb; await c1.query(rb.ok ? "commit" : "rollback");
      tum.push(ra, rb);
      return { y, ra, rb, bekledi, yazilan: yaziliMi(a) };
    }
    // (b) onay açıkken ayar değişikliği gelir.
    async function onayOnce(yeni, H) {
      const y = await X.yuk(H.h);
      await ac(c1, K.on); const ra = await onayTx(c1, y);
      await ac(c2, null); const pb = deneTx(c2, ...ayarSql(yeni));
      const bekledi = await bekliyorMu(c2);
      const ne = bekledi ? await neBekliyor(c2) : "";
      // c2 beklemiyorsa (kilitsiz gövde) Tanımlar değişikliği ONAY KESİNLEŞMEDEN kesinleşir.
      let ayarOnceKesin = false;
      if (!bekledi) { const rb0 = await pb; await c2.query(rb0.ok ? "commit" : "rollback"); ayarOnceKesin = rb0.ok; }
      await c1.query(ra.ok ? "commit" : "rollback");
      const rb = bekledi ? await pb : { ok: ayarOnceKesin, kod: "KABUL" };
      if (bekledi) await c2.query(rb.ok ? "commit" : "rollback");
      tum.push(ra, rb);
      return { y, ra, rb, bekledi, ayarOnceKesin, ne };
    }
    const oz = (r) => `onay ${kd(r.ra.s ? r.ra : r.rb)} · bekledi ${r.bekledi}`;

    // D1: Genel → Resmi değişikliği açıkken onay (ekran Genel görmüş) → bekler → M2441 bayat (defter), hiçbir şey yazılmaz.
    let H = await X.hazir(1);
    const d1 = await ayarOnce("Resmi", H);
    ok("O-D1 yarış (a): Tanımlar defter değişikliği (Genel→Resmi) açıkken gelen onay Tanımlar kilidinde BEKLER; değişiklik kesinleşince onay yeni değeri okur → M2441 «defter … bayat»; fiş / cari / mali / hakediş yazılmaz",
      d1.y.defter === "Genel" && d1.ra.ok && d1.bekledi && kodu(d1.rb) === "M2441" && /defter/.test(d1.rb.ileti) && d1.yazilan.length === 0 && (await X.baslik(H.h)).durum === "taslak",
      `ekran ${d1.y.defter} · bekledi ${d1.bekledi} · ${kd(d1.rb)} · yazılan ${d1.yazilan.join(",") || "yok"}`);
    // D2: aynı taslak yeniden önizlenir (Resmi) → onay Resmi yazar.
    const r2 = await X.onayla(H.h); const m2 = await X.mali(H.h);
    ok("O-D2 yeniden önizleme Resmi gösterir; onay fiş + cari + mali kaydı Resmi yazar", r2.ok && m2.defter === "Resmi" && m2.fis.defter === "Resmi" && m2.car.defter === "Resmi", `${kd(r2)} ${m2 && m2.defter}`);
    // D3: onay açıkken ayar Resmi→Muhasebe → ayar BEKLER; onay Resmi ile kesinleşir; ardından ayar Muhasebe; fiş Resmi kalır.
    H = await X.hazir(1);
    const d3 = await onayOnce("Muhasebe", H);
    const m3 = await X.mali(H.h);
    const ayar3 = await deger(c, "select veri -> 'firmaBilgileri' ->> 'iscilikDefteri' from tanimlar where id = 'tekil'");
    ok("O-D3 yarış (b): onay açıkken gelen Tanımlar defter değişikliği onayın kesinleşmesini BEKLER; onay ekranın gördüğü defterle (Resmi) kesinleşir, ayar ardından Muhasebe olur; kesin fiş Resmi kalır",
      d3.y.defter === "Resmi" && d3.ra.ok && d3.bekledi && d3.rb.ok && m3.defter === "Resmi" && m3.fis.defter === "Resmi" && m3.car.defter === "Resmi" && ayar3 === "Muhasebe",
      `${oz(d3)} · fiş ${m3 && m3.fis.defter} · ayar ${ayar3}`);
    // D4: geçersiz ayar ('Kara') açıkken onay → bekler → M2448; ayar düzelince (Muhasebe) yeniden önizleme + onay geçer.
    await X.c.query(...ayarSql("Muhasebe"));
    H = await X.hazir(1);
    const d4 = await ayarOnce("Kara", H);
    await X.c.query(...ayarSql("Muhasebe"));
    const r4 = await X.onayla(H.h);
    ok("O-D4 yarış (a) geçersiz ayarla: ayar 'Kara' yapılırken gelen onay bekler; kesinleşince M2448 (eksik / geçersiz), hiçbir şey yazılmaz; ayar düzelince onay geçer",
      d4.bekledi && kodu(d4.rb) === "M2448" && d4.yazilan.length === 0 && r4.ok, `bekledi ${d4.bekledi} · ${kd(d4.rb)} · yazılan ${d4.yazilan.join(",") || "yok"} · sonra ${kd(r4)}`);
    // D5: Tanımlar kilidi PAYLAŞIMLI: Tanımlar satırını FOR SHARE tutan başka bir işlem (ör. başka bir onay) açıkken onay beklemeden geçer.
    H = await X.hazir(1); const y5 = await X.yuk(H.h);
    await ac(c2, null); await c2.query("select 1 from tanimlar where id = 'tekil' for share");
    await ac(c1, K.on); const p5 = onayTx(c1, y5);
    const bek5 = await bekliyorMu(c1);
    const r5 = await p5; await c1.query(r5.ok ? "commit" : "rollback"); await c2.query("commit");
    tum.push(r5);
    // İki gerçek onay (farklı hakediş) aynı anda: ikisi de kesinleşir; ikincinin beklemesi (varsa) Tanımlar'da DEĞİL — bilgi olarak yazılır.
    const Ha = await X.hazir(1), Hb = await X.hazir(1);
    const ya = await X.yuk(Ha.h), yb = await X.yuk(Hb.h);
    await ac(c1, K.on); const r5a = await onayTx(c1, ya);
    await ac(c2, K.on2); const p5b = onayTx(c2, yb);
    const bek5b = await bekliyorMu(c2);
    const ne5 = bek5b ? await neBekliyor(c2) : "";
    await c1.query(r5a.ok ? "commit" : "rollback");
    const r5b = await p5b; await c2.query(r5b.ok ? "commit" : "rollback");
    tum.push(r5a, r5b);
    ok("O-D5 Tanımlar kilidi paylaşımlı: Tanımlar satırını FOR SHARE tutan açık işlem varken onay BEKLEMEDEN geçer; farklı hakedişlerin iki onayı aynı anda ikisi de kesinleşir (ikincinin beklemesi Tanımlar satırında değil)",
      r5.ok && !bek5 && r5a.ok && r5b.ok && !/tanimlar/.test(ne5), `paylaşımlı tutucu varken ${kd(r5)} bekledi ${bek5} · iki onay ${kodu(r5a)} / ${kodu(r5b)} · ikinci bekledi ${bek5b}${ne5 ? " (" + ne5 + ")" : ""}`);

    // KARŞI DENEY. Değişiklik sayacı (degisiklik_bump: Tanımlar'ın kendi tetiği VE Tanımlar aynası stk_tanim_aynasi üzerinden, onayda da
    // stk_fis / car_hareket tetikleri) Tanımlar yazmasını onayla aynı sayaç satırında sıraya sokar; bu yan etki koruma gibi görünmesin diye
    // kopyada sayaç İŞLEVİ etkisizleştirilir (ilk denemede yalnız Tanımlar tetiğini kapatmak yetmedi: ayar yazması aynadan sayaca ulaştı).
    // Önce kilitsiz gövde (FOR SHARE satırı çıkarılmış), sonra asıl gövde, aynı (b) senaryosu. Sonunda işlev ve gövde eski hâline döner.
    const asil = await deger(c, "select pg_get_functiondef('public.stk2_hakedis_onayla(jsonb)'::regprocedure)");
    const KILIT = "perform 1 from public.tanimlar where id = 'tekil' for share;";
    const kilitsiz = asil.replace(KILIT, "null; -- KARŞI DENEY: kilit çıkarıldı");
    const sayac = await deger(c, "select pg_get_functiondef('public.degisiklik_bump()'::regprocedure)");
    const tg = sayac.includes("update public.degisiklik") ? 1 : 0;
    await c.query("create or replace function public.degisiklik_bump() returns trigger language plpgsql security definer set search_path = public as $$ begin return null; end $$");
    await X.c.query(...ayarSql("Genel"));
    let k1, k2, mk1, mk2, ayK1, ayK2;
    try {
      await c.query(kilitsiz);
      H = await X.hazir(1);
      k1 = await onayOnce("Resmi", H); mk1 = await X.mali(H.h);
      ayK1 = await deger(c, "select veri -> 'firmaBilgileri' ->> 'iscilikDefteri' from tanimlar where id = 'tekil'");
      await c.query(asil);
      await X.c.query(...ayarSql("Genel"));
      H = await X.hazir(1);
      k2 = await onayOnce("Resmi", H); mk2 = await X.mali(H.h);
      ayK2 = await deger(c, "select veri -> 'firmaBilgileri' ->> 'iscilikDefteri' from tanimlar where id = 'tekil'");
    } finally {
      await c.query(asil);
      await c.query(sayac);
    }
    const govdeGeri = (await deger(c, "select pg_get_functiondef('public.stk2_hakedis_onayla(jsonb)'::regprocedure)")) === asil
      && (await deger(c, "select pg_get_functiondef('public.degisiklik_bump()'::regprocedure)")) === sayac;
    ok("O-D6 KARŞI DENEY (değişiklik sayacı etkisiz): KİLİTSİZ gövdede onay açıkken Tanımlar defteri Genel→Resmi BEKLEMEDEN kesinleşir, ardından onay eski defterle (Genel) kesinleşir — ayar Resmi iken Genel fiş yazılmış olur (anomali)",
      tg === 1 && kilitsiz !== asil && k1.ra.ok && !k1.bekledi && k1.ayarOnceKesin && mk1.fis.defter === "Genel" && ayK1 === "Resmi",
      `bekledi ${k1.bekledi}${k1.ne ? " (" + k1.ne + ")" : ""} · ayar önce kesinleşti ${k1.ayarOnceKesin} · fiş ${mk1 && mk1.fis.defter} · ayar ${ayK1}`);
    ok("O-D7 aynı koşulda ASIL gövde: Tanımlar değişikliği onayın kesinleşmesini bekler (anomali yok: Genel fiş, Resmi ayardan ÖNCE kesinleşir); gövde ve sayaç işlevi eski hâline döndü",
      k2.ra.ok && k2.bekledi && !k2.ayarOnceKesin && k2.rb.ok && mk2.fis.defter === "Genel" && ayK2 === "Resmi" && govdeGeri,
      `bekledi ${k2.bekledi}${k2.ne ? " (" + k2.ne + ")" : ""} · fiş ${mk2 && mk2.fis.defter} · ayar ${ayK2} · gövde geri ${govdeGeri}`);
    const kil = tum.filter((r) => kodu(r) === "40P01").length;
    ok("O-D8 D yarışlarında kilitlenme (40P01) sayısı 0", kil === 0, `40P01: ${kil} / ${tum.length}`);
    await X.c.query(...ayarSql("Genel"));
    await son(X, "O-D9");
  } finally { await c1.end().catch(() => {}); await c2.end().catch(() => {}); await c.end(); }
}

(async () => {
  const bas = Date.now();
  yaz(`A4 dilim 3 (hakediş onayı + işçilik tahakkuku) sınaması — gruplar ${SECIM.join(",")} (A3 fikstürü + M4 + M4-2 + M4-3; şablon ${process.env.M2_SABLON || "den210"})`);
  try {
    await A3.hazirla({ m7Ertele: true });
    KB = A3.yeniDb("kb", A3.FIKS);
    psql(A3.FIKS, ["-f", M42]);
    KC = A3.yeniDb("kc", A3.FIKS);
    psql(A3.FIKS, ["-f", M43]);
    // A4 dilim 4 regresyonu: A4_M44=1 ile M4-4 de kurulur — dilim 3 davranışı düzeltme paketi kuruluyken aynı mı.
    if (process.env.A4_M44) psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2/M4-4-hakedis-duzeltme.sql")]);
    // A4 dilim 5 regresyonu: A4_M45=1 (A4_M44 ile) M4-5'i de kurar — hakediş onayı S-3 bağ defteri / stk2_hareket tetikleyicisiyle aynı mı.
    if (process.env.A4_M44 && process.env.A4_M45) psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2/M4-5-s3-butunluk.sql")]);
    // Pasif varyant kuralı regresyonu: A4_M45B=1 (A4_M45 ile) M4-5b'yi de kurar.
    if (process.env.A4_M44 && process.env.A4_M45 && process.env.A4_M45B) psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2/M4-5b-pasif-varyant.sql")]);
    // 7-0b-1 paketli regresyon (ortak.js m7Kur): M7_EK=1 ise M7-0b1 EN SON kurulur, M7_BAYRAK=1 ise bayrak açılır.
    { const n = O.m7Kur(A3.FIKS); if (n) yaz(`#${n}`); }
    const G = { K: grupK, O: grupO, T: grupT, Y: grupY, B: grupB, G: grupG, R: grupR, E: grupE, D: grupD, P: grupP };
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
