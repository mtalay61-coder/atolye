#!/usr/bin/env node
// M17 ESKİ İKİ TABLONUN İSTEMCİ HAKLARI — GERÇEK PostgREST üstünden (19 Aralık 2026, 5. tur).
// Kullanıcı: "Pilotta boş ve bağımlılıksız olduğu doğrulanan `eski_gorevler` ve `eski_modeller` için tablo silmeden, anon/authenticated
// haklarını kaldıran geri alınabilir fark hazırla."
// Düzenek: k26_k1 (pilotla aynı hâl) kopyası. Önce / sonra HTTP istekleri (okuma, ekleme, silme); önkoşul durdurmaları (dolu tablo, bağımlı
// görünüm) bakım bağlantısıyla kurulan ayrı kopyalarda; geri alma ve yeniden kurulum envanter karşılaştırmasıyla. JWT yerel HS256 (GoTrue DEĞİL).
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M = (a) => path.join(KOK, `stok-v2/model2/${a}.sql`);
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-eski-tablo-m17.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1e_m17";
const ROL = "k1e_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1E17_PORT || 3925);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.970";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 150);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(claims) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
const YON = "yonetici@atolye.local";
let c, sunucu;
async function istek(yonetici, yol, govde, yontem) {
  const bas = { "Content-Type": "application/json", "x-atolye-surum": SURUM, Prefer: "return=minimal" };
  if (yonetici) bas.Authorization = `Bearer ${jwt({ role: "authenticated", email: YON, sub: (await c.query("select id::text from auth.users where email = $1", [YON])).rows[0].id })}`;
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: bas, body: govde === undefined ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* boş */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && !Array.isArray(j) && j.message) || metin };
}
const ret = (r) => (r.durum === 403 || r.durum === 401) && /42501/.test(String(r.kod));
const envanter = (db) => psql(db, ["-c", `select string_agg(t || ' ' || r || '=' || coalesce((select string_agg(k, '' order by i) from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'], array['S','I','U','D','T','R','G']) with ordinality x(h, k, i)
    where has_table_privilege(r, 'public.' || t, h)), '-'), ' | ' order by t, r) from unnest(array['eski_gorevler','eski_modeller']) t, unnest(array['anon','authenticated']) r`]);
const yenile = async () => { await c.query("notify pgrst, 'reload schema'"); await new Promise((r) => setTimeout(r, 700)); };

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  yaz(`# M17 eski iki tablo istemci hakları — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK}`);
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${kisa(gorulen)}`); };
  for (const d of [DB, `${DB}_dolu`, `${DB}_bag`]) { psql("postgres", ["-c", `drop database if exists ${d}`]); psql("postgres", ["-c", `create database ${d} template ${KAYNAK}`]); }
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }); await c.connect();
  const env0 = envanter(DB); yaz(`── Taban envanteri: ${env0}`);
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1e17-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 2`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  for (let n = 0; n < 50; n++) { await new Promise((r) => setTimeout(r, 200)); try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) break; } catch (_) { /* */ } }
  fs.unlinkSync(ayar);

  yaz("── A. M17 YOK (bugünkü taban — açık hak)");
  { const r = await istek(true, "eski_gorevler?select=id", undefined, "GET"); olc("A1 Yönetici okuma eski_gorevler", "200 (hak açık)", r.durum === 200, `HTTP ${r.durum}`); }
  { const r = await istek(null, "eski_modeller?select=id", undefined, "GET"); olc("A2 anon okuma eski_modeller", "401 (anon hakkı yok)", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }

  yaz("── B. Önkoşul durdurmaları (ayrı kopyalar; hiçbir hak değişmemeli)");
  psql(`${DB}_dolu`, ["-c", "set session_replication_role = replica; insert into eski_gorevler select * from jsonb_populate_record(null::eski_gorevler, '{\"id\":\"eg-1\",\"veri\":{},\"surum\":1}')"]);
  { const e0 = envanter(`${DB}_dolu`); let h = ""; try { psql(`${DB}_dolu`, ["-f", M("M17-eski-tablo-haklari")]); } catch (x) { h = String(x.stderr || x.message); }
    olc("B1 dolu tablo", "55000 'boş değil' ile DUR; envanter ve kayıt tablosu yok", /boş değil/.test(h) && envanter(`${DB}_dolu`) === e0 && psql(`${DB}_dolu`, ["-c", "select to_regclass('public.m17_eski_tablo_hak') is null"]) === "t", kisa(String(h.split("\n").find((x) => /ERROR/.test(x))).replace(/^psql:[^ ]*: /, ""))); }
  psql(`${DB}_bag`, ["-c", "create view public.k1e_eski_gorunum as select * from public.eski_modeller"]);
  { const e0 = envanter(`${DB}_bag`); let h = ""; try { psql(`${DB}_bag`, ["-f", M("M17-eski-tablo-haklari")]); } catch (x) { h = String(x.stderr || x.message); }
    olc("B2 bağımlı görünüm", "55000 'bağımlı nesne' ile DUR; envanter aynı", /bağımlı nesne/.test(h) && envanter(`${DB}_bag`) === e0, kisa(String(h.split("\n").find((x) => /ERROR/.test(x))).replace(/^psql:[^ ]*: /, ""))); }

  yaz("── C. M17 (iki kez kuruldu — idempotent)");
  psql(DB, ["-f", M("M17-eski-tablo-haklari")]); psql(DB, ["-f", M("M17-eski-tablo-haklari")]); await yenile();
  const env17 = envanter(DB); yaz(`   envanter: ${env17}`);
  olc("C1 envanter", "anon/authenticated dört satırın hepsi '-'", env17.split(" | ").every((x) => x.endsWith("=-")), env17);
  { const k = psql(DB, ["-c", "select count(*) || ' satır; ' || string_agg(distinct rol, ',') from m17_eski_tablo_hak"]); olc("C2 kayıt tablosu", "14 satır (2 tablo × authenticated × 7 hak); yalnız authenticated", k === "14 satır; authenticated", k); }
  { const r = await istek(true, "eski_gorevler?select=id", undefined, "GET"); olc("C3 Yönetici okuma eski_gorevler", "403 42501", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek(true, "eski_modeller", [{ id: "em-1" }], "POST"); olc("C4 Yönetici ekleme eski_modeller", "403 42501; satır yok", ret(r) && psql(DB, ["-c", "select count(*) from eski_modeller"]) === "0", `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek(true, "eski_gorevler", undefined, "DELETE"); olc("C5 Yönetici koşulsuz silme eski_gorevler", "403 42501", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek(null, "eski_modeller?select=id", undefined, "GET"); olc("C6 anon okuma", "401 42501", ret(r), `HTTP ${r.durum} ${r.kod || ""}`); }
  { const v = psql(DB, ["-c", "select count(*) from pg_class where relname in ('eski_gorevler','eski_modeller') and relnamespace = 'public'::regnamespace"]);
    olc("C7 tablolar yerinde (silinmedi)", "2", v === "2", v); }

  yaz("── D. Geri alma / yeniden kurulum");
  psql(DB, ["-f", M("M17-eski-tablo-haklari-geri-al")]); await yenile();
  { const e = envanter(DB); olc("D1 geri alma → envanter tabanla aynı; kayıt tablosu yok", "aynı", e === env0 && psql(DB, ["-c", "select to_regclass('public.m17_eski_tablo_hak') is null"]) === "t", e); }
  { const r = await istek(true, "eski_gorevler?select=id", undefined, "GET"); olc("D2 Yönetici okuma (geri alındı)", "200", r.durum === 200, `HTTP ${r.durum}`); }
  psql(DB, ["-f", M("M17-eski-tablo-haklari-geri-al")]);
  olc("D3 ikinci geri alma (kayıt yok)", "hiçbir şey yapmaz; envanter aynı", envanter(DB) === env0, envanter(DB));
  psql(DB, ["-f", M("M17-eski-tablo-haklari")]);
  olc("D4 yeniden kurulum", "M17 envanteri", envanter(DB) === env17, envanter(DB));

  yaz(`== ${uygun} UYGUN · ${fark} FARKLI`);
  sunucu.kill(); await c.end();
  for (const d of [DB, `${DB}_dolu`, `${DB}_bag`]) psql("postgres", ["-c", `drop database if exists ${d}`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(fark ? 1 : 0);
})().catch(async (e) => { console.error(e); try { sunucu && sunucu.kill(); } catch (_) { /* */ } process.exit(2); });
