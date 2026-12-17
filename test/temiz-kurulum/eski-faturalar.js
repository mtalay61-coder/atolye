// E-7 / 5-K1 açığı (kullanıcı kararı 17 Aralık): ESKİ FATURA ARŞİVİ (eski_faturalar) UYGULAMA ROLLERİNE YAZMAYA KAPALI — hedefli ölçüm,
// temiz kurulum zinciri (kur.sh §4f eski-faturalar-yazma-kapat.sql) üzerinde. Tam regresyon DEĞİL; kapanmış sınamalar yeniden koşulmaz.
// Yalnız yerel: kendi tabanını (TK_EF_DB, varsayılan tk_ef) siler ve kurar; TK_EF_SABLON=<db> verilirse o şablondan kopyalar (geliştirme
// koşusu; kabul koşusu taze kurulumdur). Çıktı: cikti/eski-faturalar.txt (kullanıcılar @atolye.local).
//
// Ne ölçer:
//   H  hak tablosu: authenticated / anon INSERT·UPDATE·DELETE yok; SELECT, tablo, satırlar, politika, tetikleyiciler aynen; sahip (postgres) tam.
//   R  YETKİLİ kullanıcıyla (Yönetici + fatura yazma yetkili muhasebe) doğrudan INSERT / UPDATE / DELETE → 42501, satırlar değişmedi; okuma açık.
//   Y  yönetim erişimi: sahip bağlantısı (SQL Editor eşleniği) ekler / günceller / siler.
//   L  kullanılan yol (src/038 LISTE_V2_TABLOLARI: "faturalar" → lst_kayit): lst_yaz yeni + güncelleme + iptal kabul, teklif_oku('faturalar')
//      okur (bayrak açık; lst_belge bu listeye zaten kimseye dönmez — 7b-3 kararı, değişmedi), yetkisiz kullanıcı lst_yaz → ret (yetki aynen).
//   G  geri al: geri-al dosyası hakları geri verir (olumlu denetim: ret yalnız haktan geliyordu — aynı istek bu kez kabul), yeniden kapatma
//      iki kez çalışır (idempotent), son durum kapalı.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const KAPAT = path.join(KOK, "stok-v2/temiz-kurulum/eski-faturalar-yazma-kapat.sql");
const GERI = path.join(KOK, "stok-v2/temiz-kurulum/eski-faturalar-yazma-kapat-geri-al.sql");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/eski-faturalar.txt");
const DB = process.env.TK_EF_DB || "tk_ef";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const psqlDosya = (db, f) => { try { execFileSync("psql", [...PG, "-d", db, "-f", f], { stdio: ["ignore", "pipe", "pipe"] }); return { ok: true }; } catch (e) { return { ok: false, ileti: String(e.stderr || e.message) }; } };
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 170);

const KUL = { yon: "tk-yonetici@atolye.local", muh: "tk-muhasebe@atolye.local", dar: "tk-dar@atolye.local" };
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
    return { ok: true, rows: r.rows, n: r.rowCount, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) {
    await c.query("rollback");
    return { ok: false, kod: e.code, ileti: e.message };
  }
}
const sonuc = (r) => (r.ok ? `kabul (${r.n} satır)` : `ret ${r.kod} ${kisa(r.ileti)}`);
const ret = (r, kod) => !r.ok && r.kod === kod;
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const ozet = async () => deger("select coalesce(md5(string_agg(id || ':' || veri::text, '|' order by id)), '-') || ' / ' || count(*) from eski_faturalar");
const hak = async () => (await c.query(`select r.rol, string_agg(h, ',' order by h) haklar from unnest(array['authenticated','anon','postgres','service_role']) r(rol)
  cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) h where has_table_privilege(r.rol, 'public.eski_faturalar', h) group by r.rol order by r.rol`)).rows
  .map((y) => `${y.rol}: ${y.haklar}`).join(" · ");
const yaziliyor = async () => deger("select has_table_privilege('authenticated', 'public.eski_faturalar', 'insert') or has_table_privilege('authenticated', 'public.eski_faturalar', 'update') or has_table_privilege('authenticated', 'public.eski_faturalar', 'delete')");

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# E-7 / 5-K1 açığı: eski_faturalar uygulama rollerine yazmaya kapalı — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh (§4f)`);
  psql("postgres", `drop database if exists ${DB}`); // yalnız bu sınamanın kendi tabanı
  if (process.env.TK_EF_SABLON) {
    psql("postgres", `create database ${DB} template ${process.env.TK_EF_SABLON}`);
    yaz(`# taban: şablon kopyası (geliştirme koşusu)`);
  } else {
    execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
    yaz(`# taban: taze kurulum (kur.sh)`);
  }
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();

  // ════════ H: HAK TABLOSU ════════
  const h0 = await hak();
  const yapi = await c.query(`select (select count(*) from pg_policy where polrelid = 'public.eski_faturalar'::regclass)::int pol,
    (select string_agg(tgname, ',' order by tgname) from pg_trigger where tgrelid = 'public.eski_faturalar'::regclass and not tgisinternal) tetik,
    (select relrowsecurity from pg_class where oid = 'public.eski_faturalar'::regclass) rls`);
  const Y = yapi.rows[0];
  ok("H-1 authenticated / anon: INSERT · UPDATE · DELETE · TRUNCATE yok; authenticated SELECT var; sahip (postgres) tam",
    /authenticated: SELECT( ·|$)/.test(h0) && !/anon:/.test(h0) && /postgres: DELETE,INSERT,SELECT,TRUNCATE,UPDATE/.test(h0), h0);
  ok("H-2 tablo / politika / tetikleyiciler / satır güvenliği yerinde (kapatma yalnız hak değiştirdi)",
    Y.pol === 1 && Y.rls === true && /arsiv_goruntu/.test(Y.tetik) && /stk_istemci_koru/.test(Y.tetik), `politika ${Y.pol} · rls ${Y.rls} · tetikleyiciler ${Y.tetik}`);
  const diger = (await c.query(`select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'eski\\_%'
    and c.relname <> 'eski_faturalar' and (has_table_privilege('authenticated', c.oid, 'insert') or has_table_privilege('authenticated', c.oid, 'update')
    or has_table_privilege('authenticated', c.oid, 'delete')) order by 1`)).rows.map((y) => y.relname);
  yaz(`BİLGİ öteki eski_* arşiv tabloları (kapsam dışı — karar yok, dokunulmadı): oturumlu yazma hakkı açık ${diger.length}: ${diger.join(", ") || "-"}`);

  // ════════ Kullanıcılar + Y: YÖNETİM ERİŞİMİ (sahip bağlantısı) ════════
  const kullanicilar = [
    { id: "u-muh", kullaniciAdi: "Muhasebe", eposta: KUL.muh, rol: "Personel",
      yetkiler: { cari: { goruntuleme: true, kaydetme: true }, fisler: { goruntuleme: true, kaydetme: true }, muhasebe: { goruntuleme: true, kaydetme: true },
        fiyat: { cariGor: true, alisGor: true, satisGor: true } } },
    { id: "u-dar", kullaniciAdi: "Dar", eposta: KUL.dar, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
  ];
  const k0 = await oturum(KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(kullanicilar)]);
  ok("H-3 hazırlık: kullanıcılar (Yönetici, muhasebe: fişler / muhasebe kaydetme + fiyat görme, dar)", k0.ok, sonuc(k0));
  let y1;
  try {
    await c.query("insert into eski_faturalar (id, veri) values ('ef-1', $1::jsonb), ('ef-2', $2::jsonb), ('ef-y', $3::jsonb)",
      [JSON.stringify({ id: "ef-1", no: "A-1", tutar: 100 }), JSON.stringify({ id: "ef-2", no: "A-2", tutar: 200 }), JSON.stringify({ id: "ef-y", no: "Y", tutar: 1 })]);
    await c.query("update eski_faturalar set veri = veri || '{\"not\":\"yonetim\"}'::jsonb where id = 'ef-y'");
    await c.query("delete from eski_faturalar where id = 'ef-y'");
    y1 = { ok: true };
  } catch (e) { y1 = { ok: false, kod: e.code, ileti: e.message }; }
  ok("Y-1 sahip bağlantısı (SQL Editor / yönetim eşleniği) ekler, günceller, siler", y1.ok && (await deger("select count(*)::int from eski_faturalar")) === 2,
    y1.ok ? "ekle 3 · güncelle 1 · sil 1 → 2 satır" : sonuc(y1));

  // ════════ R: YETKİLİ KULLANICIYLA DOĞRUDAN YAZMA ════════
  const once = await ozet();
  for (const [ad, e] of [["Yönetici", KUL.yon], ["muhasebe (fatura yazma yetkili)", KUL.muh]]) {
    const i = await oturum(e, "insert into eski_faturalar (id, veri) values ('ef-yeni', '{\"id\":\"ef-yeni\",\"tutar\":1}'::jsonb)");
    const u = await oturum(e, "update eski_faturalar set veri = veri || '{\"tutar\":999}'::jsonb where id = 'ef-1'");
    const d = await oturum(e, "delete from eski_faturalar where id = 'ef-2'");
    const s = await oturum(e, "select count(*)::int n from eski_faturalar");
    ok(`R ${ad}: doğrudan INSERT / UPDATE / DELETE → 42501; okuma açık`, ret(i, "42501") && ret(u, "42501") && ret(d, "42501") && s.ok && s.d === 2,
      `ekle ${sonuc(i)} · güncelle ${sonuc(u)} · sil ${sonuc(d)} · okuma ${s.ok ? s.d + " satır" : sonuc(s)}`);
  }
  const sonra = await ozet();
  ok("R-3 satırlar değişmedi (içerik özeti aynı)", sonra === once, `${once} → ${sonra}`);
  const ru = await oturum(KUL.yon, "insert into eski_faturalar (id, veri) values ('ef-up', '{}'::jsonb) on conflict (id) do update set veri = excluded.veri");
  ok("R-4 Yönetici upsert (REST PATCH/POST eşleniği) → 42501", ret(ru, "42501"), sonuc(ru));

  // ════════ L: KULLANILAN YOL (lst_kayit "faturalar") ════════
  const fat = (id, tutar, extra = {}) => ({ id, veri: { id, no: `F-${id}`, cariId: "c-x", tutar, ...extra } });
  const lst = (p) => [JSON.stringify(p)];
  const l1 = await oturum(KUL.muh, "select lst_yaz($1::jsonb) r", lst({ tablo: "faturalar", kayitlar: [fat("fl-1", 500), fat("fl-2", 700)] }));
  const l2 = await oturum(KUL.muh, "select lst_yaz($1::jsonb) r", lst({ tablo: "faturalar", kayitlar: [fat("fl-1", 550, { not: "düzeltildi" })] }));
  const l3 = await oturum(KUL.yon, "select lst_yaz($1::jsonb) r", lst({ tablo: "faturalar", kayitlar: [], iptal: ["fl-2"] }));
  const kay = (await c.query("select id, iptal, veri ->> 'tutar' tutar from lst_kayit where tablo = 'faturalar' order by id")).rows;
  ok("L-1 lst_yaz('faturalar'): muhasebe yeni 2 kayıt + güncelleme, Yönetici iptal → kabul; lst_kayit'te doğru durum",
    l1.ok && l2.ok && l3.ok && kay.length === 2 && kay[0].id === "fl-1" && kay[0].tutar === "550" && !kay[0].iptal && kay[1].iptal === true,
    `${sonuc(l1)} · ${sonuc(l2)} · ${sonuc(l3)} · ${kay.map((y) => `${y.id}:${y.tutar}${y.iptal ? "(iptal)" : ""}`).join(" ")}`);
  const to = await oturum(KUL.muh, "select teklif_oku('faturalar') r");
  const tv = to.ok ? to.d[0].veri : [];
  ok("L-2 teklif_oku('faturalar') (istemcinin okuma yolu, bayrak açık): görebilen kullanıcıya iptal edilmemiş kayıt maskesiz",
    to.ok && tv.length === 1 && tv[0].id === "fl-1" && Number(tv[0].tutar) === 550, to.ok ? JSON.stringify(tv).slice(0, 140) : sonuc(to));
  const lb = await oturum(KUL.yon, "select lst_belge('faturalar') r");
  ok("L-3 lst_belge('faturalar') bayrak açıkken doğrudan dönmez (7b-3 kararı; bu adımla değişmedi)", ret(lb, "42501"), sonuc(lb));
  const ld = await oturum(KUL.dar, "select lst_yaz($1::jsonb) r", lst({ tablo: "faturalar", kayitlar: [fat("fl-d", 1)] }));
  ok("L-4 yetkisiz kullanıcı lst_yaz('faturalar') → ret (fişler / muhasebe kaydetme koşulu aynen)", !ld.ok && (await deger("select count(*)::int from lst_kayit where tablo = 'faturalar' and id = 'fl-d'")) === 0, sonuc(ld));
  ok("L-5 lst_kayit yolu eski_faturalar'a dokunmadı", (await ozet()) === once, await ozet());

  // ════════ G: GERİ AL + YENİDEN KAPAT ════════
  const g1 = psqlDosya(DB, GERI);
  const gi = await oturum(KUL.yon, "insert into eski_faturalar (id, veri) values ('ef-g', '{\"id\":\"ef-g\"}'::jsonb)");
  ok("G-1 geri-al hakları geri verir; aynı doğrudan yazma bu kez kabul (ret yalnız haktan geliyordu — olumlu denetim)",
    g1.ok && (await yaziliyor()) === true && gi.ok, `${g1.ok ? "geri-al ok" : kisa(g1.ileti)} · ${await hak()} · ${sonuc(gi)}`);
  await c.query("delete from eski_faturalar where id = 'ef-g'");
  const k1 = psqlDosya(DB, KAPAT), k2 = psqlDosya(DB, KAPAT);
  const gs = await oturum(KUL.yon, "delete from eski_faturalar where id = 'ef-1'");
  ok("G-2 kapatma iki kez çalışır (idempotent); son durum kapalı, doğrudan silme → 42501",
    k1.ok && k2.ok && (await yaziliyor()) === false && ret(gs, "42501") && (await ozet()) === once, `${k1.ok && k2.ok ? "2× ok" : kisa(k1.ileti || k2.ileti)} · ${await hak()} · ${sonuc(gs)}`);

  await c.end();
  yaz(`# SONUÇ: ${gecen} geçti / ${kalan} kaldı`);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  if (!kalan && !process.env.TK_EF_KORU) psql("postgres", `drop database if exists ${DB}`);
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
