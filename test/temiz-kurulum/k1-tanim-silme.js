#!/usr/bin/env node
// TANIMLAR SATIR SİLME YOLLARI — GERÇEK PostgREST üstünden (19 Aralık 2026, 5. tur).
// Kullanıcı: "`tanimlar` için doğrudan DELETE, koşullu DELETE ve TRUNCATE yollarını ölç. Normal kullanımda ve bakım engeli sırasında yetkisiz
// silme mümkün olmasın. Mevcut tetik yeterliyse kanıtla; gereksiz hak varsa daralt."
// Düzenek: k26_k1 (pilotla aynı hâl) kopyası + M12 + M13 + M14 (son SQL sırası; M14 bakım engelinin kaldırılması M14 ister).
// Aşamalar: A — M16 YOK (bugünkü taban), B — M16 yok + bakım engeli, C — M16, D — M16 + bakım engeli, E — M16 geri al / yeniden kur,
// F — engel açıkken M16 kurma / geri alma DURUR.
// PostgREST ikili dosyası PGRST_BIN; bağlantı rolü geçici `k1t_authenticator`. JWT HS256 yerel sırla — gerçek Supabase GoTrue DEĞİL.
// TRUNCATE PostgREST'te uç değildir (HTTP ile istenemez); hak düzeyi ayrıca SQL ile, JWT iddialı `authenticated` rolünde ölçülür (rol taklidi —
// raporda ayrı gösterilir). Yönetici silmesi başarılı olursa satır bakım bağlantısıyla (tetiksiz) geri konur — ölçüm değil, fikstür onarımı.
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M = (a) => path.join(KOK, `stok-v2/model2/${a}.sql`);
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-tanim-silme.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1t_tanim";
const ROL = "k1t_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1T_PORT || 3924);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.970";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 150);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
function jwt(claims) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
const tam = { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true };
const KUL = {
  yon: ["yonetici@atolye.local"],                                                                          // pilot kaydı: Yönetici
  tansil: ["k1t-tansil@atolye.local", { tanimlar: tam }, "K1T Tanim Silen"],                              // Tanımlar modülünde TAM yetki
  stoktam: ["k1t-stoktam@atolye.local", { stok: tam }, "K1T Stok Tam"],
  dis: ["k1t-dis@atolye.local", null, null],                                                                // oturumu var, ERP listesinde YOK
};
let c, sunucu;
async function istek(kim, yol, govde, yontem, ekBaslik = {}) {
  const bas = { "Content-Type": "application/json", "x-atolye-surum": SURUM, ...ekBaslik };
  if (kim) {
    const e = KUL[kim][0]; const s = (await c.query("select id::text from auth.users where lower(email) = $1", [e])).rows[0].id;
    bas.Authorization = `Bearer ${jwt({ role: "authenticated", email: e, sub: s })}`;
  }
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: bas, body: govde === undefined ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* boş gövde */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && !Array.isArray(j) && j.message) || metin };
}
const tek = async (sql, p) => (await c.query(sql, p)).rows;
const tanim = async () => (await tek("select id, surum, md5(veri::text) m, jsonb_array_length(coalesce(veri -> 'kullanicilar', '[]')) k from tanimlar"));
const ret = (r) => (r.durum === 403 || r.durum === 401) && /42501/.test(String(r.kod));
// Yönetici JWT iddialı SQL (TRUNCATE yalnız böyle denenebilir). ROLLBACK ile biter.
async function sqlRol(kim, sql) {
  const e = KUL[kim][0]; const s = (await c.query("select id::text from auth.users where lower(email) = $1", [e])).rows[0].id;
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [JSON.stringify({ role: "authenticated", email: e, sub: s }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    await c.query(sql); return { durum: "geçti", kod: "" };
  } catch (x) { return { durum: "hata", kod: x.code, ileti: x.message }; } finally { await c.query("rollback"); }
}
let yedek = null;
async function geriKoy() {   // fikstür onarımı: silinen tekil satırı tetiksiz geri koy
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query("delete from tanimlar"); await c.query("insert into tanimlar select * from jsonb_populate_recordset(null::tanimlar, $1::jsonb)", [JSON.stringify(yedek)]);
  await c.query("commit");
}
async function envanter() {
  return (await tek(`select r || ': tablo=' || coalesce((select string_agg(p, '' order by p) from unnest(array['S','I','U','D','T','R','G']) p
      where has_table_privilege(r, 'public.tanimlar', case p when 'S' then 'SELECT' when 'I' then 'INSERT' when 'U' then 'UPDATE' when 'D' then 'DELETE'
        when 'T' then 'TRUNCATE' when 'R' then 'REFERENCES' else 'TRIGGER' end)), '-')
      || ' sutun=' || coalesce((select string_agg(column_name || ':' || privs, ' ' order by column_name) from (select column_name, string_agg(left(privilege_type, 1), '' order by privilege_type) privs
        from information_schema.column_privileges where table_schema = 'public' and table_name = 'tanimlar' and grantee = r group by column_name) x), '-') s
    from unnest(array['anon', 'authenticated']) r order by 1`)).map((x) => x.s);
}

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  for (const f of ["M12-mali-fis-yetkisi", "M13-okuma-yetkisi", "M14-cop-yazma"]) psql(DB, ["-f", M(f)]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  for (const [, v] of Object.entries(KUL)) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(v[0]), v[0]]);
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k1t-${k}`, kullaniciAdi: v[2], ad: v[2], eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", email: KUL.yon[0], sub: (await c.query("select id::text from auth.users where email = $1", [KUL.yon[0]])).rows[0].id }), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await c.query("set local role authenticated");
  await c.query("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  await c.query("commit");
  yedek = (await tek("select * from tanimlar"));
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1t-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 2`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  let gunluk = ""; sunucu.stdout.on("data", (d) => { gunluk += d; }); sunucu.stderr.on("data", (d) => { gunluk += d; });
  for (let n = 0; n < 50; n++) {
    await new Promise((r) => setTimeout(r, 200));
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) { fs.unlinkSync(ayar); return; } } catch (_) { /* henüz açılmadı */ }
  }
  throw new Error(`PostgREST açılmadı: ${kisa(gunluk)}`);
}
// PostgREST şema önbelleği: hak değişikliğinden sonra yeniden yükle (NOTIFY).
const yenile = async () => { await c.query("notify pgrst, 'reload schema'"); await new Promise((r) => setTimeout(r, 700)); };

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  yaz(`# tanimlar silme yolları — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK} + M12 + M13 + M14`);
  await kur();
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${kisa(gorulen)}`); };
  const t0 = await tanim();
  const ayni = async () => { const t = await tanim(); return t.length === 1 && t[0].m === t0[0].m; };
  const env0 = await envanter();
  yaz("── Hak envanteri (taban + M12–M14)"); env0.forEach((x) => yaz(`   ${x}`));

  // Ortak ret takımı: Yönetici olmayan her yol + anon + TRUNCATE. `onek` aşama adı.
  async function retTakimi(onek, yonDahil) {
    const yollar = [["tansil", "tanimlar", "koşulsuz DELETE"], ["tansil", "tanimlar?id=eq.tekil", "koşullu DELETE ?id=eq.tekil"],
      ["tansil", "tanimlar?surum=gte.0", "koşullu DELETE ?surum=gte.0"], ["stoktam", "tanimlar?id=eq.tekil", "koşullu DELETE"],
      ["dis", "tanimlar", "koşulsuz DELETE (ERP listesinde yok)"], [null, "tanimlar", "anon koşulsuz DELETE"], [null, "tanimlar?id=eq.tekil", "anon koşullu DELETE"]];
    if (yonDahil) yollar.push(["yon", "tanimlar", "Yönetici koşulsuz DELETE"], ["yon", "tanimlar?id=eq.tekil", "Yönetici koşullu DELETE"]);
    let i = 0;
    for (const [kim, yol, ad] of yollar) {
      const r = await istek(kim, yol, undefined, "DELETE", { Prefer: "return=minimal" });
      olc(`${onek}${++i} ${kim || "anon"} ${ad}`, "401/403 42501; satır aynı", ret(r) && await ayni(), `HTTP ${r.durum} ${r.kod || ""} ${kisa(r.ileti).slice(0, 70)}`);
      if (!(await ayni())) await geriKoy();
    }
    for (const kim of yonDahil ? ["tansil", "yon"] : ["tansil"]) {
      const r = await sqlRol(kim, "truncate public.tanimlar");
      olc(`${onek}${++i} ${kim} TRUNCATE (SQL, JWT iddialı rol — HTTP ucu yok)`, "42501 hak yok", r.kod === "42501" && await ayni(), `${r.durum} ${r.kod} ${kisa(r.ileti).slice(0, 60)}`);
    }
  }

  yaz("── A. M16 YOK — bugünkü taban (normal kullanım)");
  await retTakimi("A", false);
  { const r = await istek("yon", "tanimlar?id=eq.tekil", undefined, "DELETE", { Prefer: "return=minimal" }); const t = await tanim();
    olc("A9 Yönetici koşullu DELETE ?id=eq.tekil", "BULGU beklenir: 204, tek tanım satırı (kullanıcı listesi dahil) silinir", r.durum === 204 && t.length === 0, `HTTP ${r.durum} · satır ${t.length}`);
    if (t.length === 0) await geriKoy(); }
  { const r = await istek("yon", "tanimlar", undefined, "DELETE", { Prefer: "return=minimal" }); const t = await tanim();
    olc("A10 Yönetici koşulsuz DELETE", "BULGU beklenir: 204, satır silinir", r.durum === 204 && t.length === 0, `HTTP ${r.durum} · satır ${t.length}`);
    if (t.length === 0) await geriKoy(); }
  { const r = await sqlRol("yon", "truncate public.tanimlar");
    olc("A11 Yönetici TRUNCATE (SQL, JWT iddialı rol)", "42501 hak yok", r.kod === "42501" && await ayni(), `${r.durum} ${r.kod}`); }
  { const n = (await tek(`select count(*) n from pg_proc where pronamespace = 'public'::regnamespace and prosrc ~* '(delete\\s+from|truncate)\\s+(table\\s+)?(public\\.)?tanimlar\\M'`))[0].n;
    olc("A12 tanimlar satırını silen / boşaltan sunucu işlevi", "0", Number(n) === 0, `${n}`); }

  yaz("── B. M16 YOK + M14 bakım engeli (5. tur: tanimlar DELETE kapsamda)");
  psql(DB, ["-f", M("M14-bakim-yazma-engeli")]); await yenile();
  await retTakimi("B", true);
  { const k = (await tek("select nesne || ' ' || hak s from m14_bakim_engeli where nesne = 'public.tanimlar' order by 1")).map((x) => x.s).join(", ");
    olc("B12 engel kaydı tanimlar hakları", "public.tanimlar DELETE, public.tanimlar UPDATE", k === "public.tanimlar DELETE, public.tanimlar UPDATE", k); }
  psql(DB, ["-f", M("M14-bakim-yazma-engeli-kaldir")]); await yenile();
  { const e = await envanter(); olc("B13 engel kaldırıldı → envanter tabanla aynı", "aynı", JSON.stringify(e) === JSON.stringify(env0), e.join(" | ")); }

  yaz("── C. M16 (iki kez kuruldu — idempotent)");
  psql(DB, ["-f", M("M16-tanim-silme-hakki")]); psql(DB, ["-f", M("M16-tanim-silme-hakki")]); await yenile();
  const env16 = await envanter(); env16.forEach((x) => yaz(`   ${x}`));
  await retTakimi("C", true);
  { const s = (await tek("select surum, veri from tanimlar"))[0]; const v = { ...s.veri, renkler: [...(s.veri.renkler || []), { id: "r-k1t-1", ad: "K1T Renk" }] };
    const r = await istek("yon", `tanimlar?id=eq.tekil&surum=eq.${s.surum}&select=id,surum`, { veri: v }, "PATCH", { Prefer: "return=representation" });
    const t = (await tek("select veri -> 'renkler' r from tanimlar"))[0];
    olc("C12 Yönetici tanım güncellemesi (istemci PATCH yolu)", "200; renk eklendi", r.durum === 200 && JSON.stringify(t.r).includes("r-k1t-1"), `HTTP ${r.durum} ${r.kod || ""} ${kisa(r.ileti).slice(0, 60)}`); }
  { const s = (await tek("select surum, veri from tanimlar"))[0]; const v = { ...s.veri, renkler: [...(s.veri.renkler || []), { id: "r-k1t-2", ad: "K1T Renk 2" }] };
    const r = await istek("tansil", `tanimlar?id=eq.tekil&surum=eq.${s.surum}&select=id,surum`, { veri: v }, "PATCH", { Prefer: "return=representation" });
    const t = (await tek("select veri -> 'renkler' r from tanimlar"))[0];
    olc("C13 Tanımlar tam yetkili personel renk ekler (PATCH)", "200; renk eklendi", r.durum === 200 && JSON.stringify(t.r).includes("r-k1t-2"), `HTTP ${r.durum} ${r.kod || ""} ${kisa(r.ileti).slice(0, 60)}`); }
  const t1 = await tanim();
  const ayni1 = async () => { const t = await tanim(); return t.length === 1 && t[0].m === t1[0].m; };
  { const r = await istek("yon", "tanimlar?select=id", undefined, "GET"); olc("C14 tanım satırı yoklaması (100 `select=id`)", "200", r.durum === 200, `HTTP ${r.durum}`); }

  yaz("── D. M16 + M14 bakım engeli");
  psql(DB, ["-f", M("M14-bakim-yazma-engeli")]); await yenile();
  { const r = await istek("yon", "tanimlar?id=eq.tekil", undefined, "DELETE"); olc("D1 Yönetici koşullu DELETE", "42501; satır aynı", ret(r) && await ayni1(), `HTTP ${r.durum} ${r.kod || ""}`); }
  { const k = (await tek("select nesne || ' ' || hak s from m14_bakim_engeli where nesne = 'public.tanimlar' order by 1")).map((x) => x.s).join(", ");
    olc("D2 engel kaydı tanimlar hakları", "yalnız UPDATE (DELETE M16 ile zaten yok)", k === "public.tanimlar UPDATE", k); }
  psql(DB, ["-f", M("M14-bakim-yazma-engeli-kaldir")]); await yenile();
  { const e = await envanter(); olc("D3 engel kaldırıldı → DELETE geri VERİLMEDİ (M16 hâli)", "M16 envanteriyle aynı", JSON.stringify(e) === JSON.stringify(env16), e.join(" | ")); }

  yaz("── E. M16 geri al / yeniden kur");
  psql(DB, ["-f", M("M16-tanim-silme-hakki-geri-al")]); await yenile();
  { const e = await envanter(); olc("E1 geri alma → envanter tabanla aynı", "aynı", JSON.stringify(e) === JSON.stringify(env0), e.join(" | ")); }
  psql(DB, ["-f", M("M16-tanim-silme-hakki")]); await yenile();
  { const e = await envanter(); olc("E2 yeniden kurulum → M16 envanteri", "aynı", JSON.stringify(e) === JSON.stringify(env16), e.join(" | ")); }
  { const r = await istek("yon", "tanimlar", undefined, "DELETE"); olc("E3 Yönetici koşulsuz DELETE", "42501", ret(r) && await ayni1(), `HTTP ${r.durum} ${r.kod || ""}`); }

  yaz("── F. Bakım engeli açıkken M16 kurma / geri alma DURUR (sabitleme turu: engel varken geri alma DELETE'i geri veriyordu)");
  const dur = (dosya) => { try { psql(DB, ["-f", M(dosya)]); return "geçti"; } catch (e) { const m = String(e.stderr || e.message); return /55000|DUR/.test(m) ? "DUR" : `hata ${kisa(m)}`; } };
  psql(DB, ["-f", M("M14-bakim-yazma-engeli")]); await yenile();
  const envEngel = await envanter();
  { const d = dur("M16-tanim-silme-hakki-geri-al"); await yenile(); const e = await envanter();
    olc("F1 engel + M16 kurulu: M16 geri alma", "DUR; envanter değişmez (DELETE kapalı kalır)", d === "DUR" && JSON.stringify(e) === JSON.stringify(envEngel), `${d} · ${e.join(" | ")}`); }
  { const r = await istek("yon", "tanimlar", undefined, "DELETE"); olc("F2 engel sırasında Yönetici koşulsuz DELETE", "42501", ret(r) && await ayni1(), `HTTP ${r.durum} ${r.kod || ""}`); }
  psql(DB, ["-f", M("M14-bakim-yazma-engeli-kaldir")]); psql(DB, ["-f", M("M16-tanim-silme-hakki-geri-al")]);
  psql(DB, ["-f", M("M14-bakim-yazma-engeli")]); await yenile();
  { const k = (await tek("select nesne || ' ' || hak s from m14_bakim_engeli where nesne = 'public.tanimlar' order by 1")).map((x) => x.s).join(", ");
    const d = dur("M16-tanim-silme-hakki"); const k2 = (await tek("select nesne || ' ' || hak s from m14_bakim_engeli where nesne = 'public.tanimlar' order by 1")).map((x) => x.s).join(", ");
    olc("F3 engel M16'sız kuruldu: M16 kurma", "DUR; engel kaydı aynı (DELETE + UPDATE)", d === "DUR" && k === k2 && k === "public.tanimlar DELETE, public.tanimlar UPDATE", `${d} · ${k} → ${k2}`); }
  psql(DB, ["-f", M("M14-bakim-yazma-engeli-kaldir")]); psql(DB, ["-f", M("M16-tanim-silme-hakki")]); await yenile();
  { const e = await envanter(); olc("F4 engel kaldırıldıktan sonra M16 → M16 envanteri", "aynı", JSON.stringify(e) === JSON.stringify(env16), e.join(" | ")); }

  yaz(`== ${uygun} UYGUN · ${fark} FARKLI`);
  sunucu.kill(); await c.end();
  psql("postgres", ["-c", `drop database if exists ${DB}`]); psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(fark ? 1 : 0);
})().catch(async (e) => { console.error(e); try { sunucu && sunucu.kill(); } catch (_) { /* */ } process.exit(2); });
