// A0 — YEREL TABAN VE SINAMA İSKELETİ (221 §2). Yalnız yerel PostgreSQL; canlıya / deneme projesine bağlanmaz.
// - Veritabanı aç / sil (şablondan kopya; şablona yazılmaz).
// - DEĞİŞMEZLİK ARACI: dokunulmaması gereken tablolar için satır sayısı + içerik md5'i. Liste kurulumdan ÖNCE, şablondaki bütün public
//   tablolarından çıkarılır; yeni defter tabloları bu listeye girmez (onlar V-1 ile beklenen değerlerle denetlenir).
// - Şema dökümü (pg_dump --schema-only) özeti: kurulum + geri alma gidiş-dönüşünün yapıyı aynen bıraktığını göstermek için.
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const { Client } = require(process.env.KOPRU_PG || "pg");

const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args, girdi) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["pipe", "pipe", "pipe"], input: girdi }).toString();
// psql hatasını döndürür (fırlatmaz): { ok, cikti, hata }
function psqlDene(db, args) {
  try { return { ok: true, cikti: psql(db, args) }; } catch (e) { return { ok: false, cikti: String(e.stdout || ""), hata: String(e.stderr || e.message) }; }
}
const dbAc = (ad, sablon) => { psql("postgres", ["-c", `drop database if exists ${ad}`]); psql("postgres", ["-c", `create database ${ad} template ${sablon}`]); };
const dbSil = (ad) => psql("postgres", ["-c", `drop database if exists ${ad}`]);
const md5 = (s) => crypto.createHash("md5").update(s).digest("hex");
// Şema dökümü: sahiplik / yetki dahil (ikisi de geri almada geri gelmeli). Yorum satırları atılır (sürüm satırı vb.).
const semaOzet = (db) => {
  const d = execFileSync("pg_dump", ["-U", "postgres", "-h", "localhost", "--schema-only", db], { maxBuffer: 256 * 1024 * 1024 }).toString()
    .split("\n").filter((l) => !l.startsWith("--") && !/^\\(un)?restrict /.test(l)).join("\n"); // pg_dump her çalışmada rastgele \restrict anahtarı basar; şema değil
  return { ozet: md5(d), metin: d };
};
const tablolar = (db) => psql(db, ["-c", "select tablename from pg_tables where schemaname = 'public' order by 1"]).trim().split("\n").filter(Boolean);
// Değişmezlik: tablo → "satır:md5". Satırlar metin biçimiyle sıralanır (kimlik sırasına bağlı değil).
function degismezlik(db, liste) {
  const sql = liste.map((t) => `select '${t}' || '|' || count(*) || ':' || md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from public."${t}" x`).join(" union all ");
  const m = {};
  psql(db, ["-c", sql]).trim().split("\n").forEach((l) => { const [t, v] = l.split("|"); m[t] = v; });
  return m;
}
const farklar = (a, b) => Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]);

async function baglan(db) { const c = new Client({ host: "127.0.0.1", database: db, user: "postgres" }); await c.connect(); return c; }
// Sorgu; hata fırlatmaz: { ok, rows, kod, ileti }
async function dene(c, sql, p) {
  try { const r = await c.query(sql, p); return { ok: true, rows: r.rows }; } catch (e) { return { ok: false, kod: e.code, ileti: e.message, yer: e.where }; }
}
// İşlem içinde hata yakalayıp işlemi sürdürmek için kayıt noktası.
async function deneTx(c, sql, p) {
  await c.query("savepoint s"); const r = await dene(c, sql, p);
  await c.query(r.ok ? "release savepoint s" : "rollback to savepoint s"); return r;
}
const uyu = (ms) => new Promise((r) => setTimeout(r, ms));

// İKİ BAĞLANTI, BELİRLENİMCİ SIRA ("tut" yöntemi): A işlemini açar, çağrıyı yapar, KESİNLEŞTİRMEDEN bekler (bütün kilitleri elinde);
// B aynı anda başlar; B'nin kilit beklemesine girdiği pg_stat_activity'den görülür; sonra A kesinleşir (ya da geri alınır), B'nin sonucu
// alınır. Döner: { a, b, bekledi }. Kilitlenme (40P01) olursa B'nin (ya da A'nın) sonucu kod olarak görünür.
async function ikili(db, sqlA, pA, sqlB, pB, { aSonu = "commit" } = {}) {
  const a = await baglan(db), b = await baglan(db), g = await baglan(db);
  try {
    await a.query("begin");
    const ra = await dene(a, sqlA, pA);
    await b.query("begin");
    const pid = (await b.query("select pg_backend_pid() p")).rows[0].p;
    let bitti = false;
    const pb = dene(b, sqlB, pB).then((r) => { bitti = true; return r; });
    let bekledi = false;
    for (let i = 0; i < 100 && !bitti; i++) {
      const w = (await g.query("select wait_event_type t from pg_stat_activity where pid = $1", [pid])).rows[0];
      if (w && w.t === "Lock") { bekledi = true; break; }
      await uyu(30);
    }
    // COMMIT hatası (ertelenmiş kısıt) o tarafın sonucudur: başarı sayılmaz, hata olarak döner.
    let sa = ra;
    if (ra.ok && aSonu === "commit") { const k = await dene(a, "commit"); if (!k.ok) { sa = k; await dene(a, "rollback"); } } else await a.query("rollback");
    let rb = await pb;
    if (rb.ok) { const k = await dene(b, "commit"); if (!k.ok) { rb = k; await dene(b, "rollback"); } } else await b.query("rollback");
    return { a: sa, b: rb, bekledi };
  } finally { await a.end(); await b.end(); await g.end(); }
}

module.exports = { psql, psqlDene, dbAc, dbSil, md5, semaOzet, tablolar, degismezlik, farklar, baglan, dene, deneTx, uyu, ikili };
