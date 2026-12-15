// A0 — YEREL TABAN VE SINAMA İSKELETİ (221 §2). Yalnız yerel PostgreSQL; canlıya / deneme projesine bağlanmaz.
// - Veritabanı aç / sil (şablondan kopya; şablona yazılmaz).
// - DEĞİŞMEZLİK ARACI: dokunulmaması gereken tablolar için satır sayısı + içerik md5'i. Liste kurulumdan ÖNCE, şablondaki bütün public
//   tablolarından çıkarılır; yeni defter tabloları bu listeye girmez (onlar V-1 ile beklenen değerlerle denetlenir).
// - Şema dökümü (pg_dump --schema-only) özeti: kurulum + geri alma gidiş-dönüşünün yapıyı aynen bıraktığını göstermek için.
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const path = require("path");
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
  // Anahtarlar SIRALI eklenir (16 Aralık): `union all` çıktısının satır sırası SQL’de garanti değil (hangi plan sırayı değiştirdi ölçülmedi); çağıranlar özeti
  // JSON.stringify ile karşılaştırıyor — sıra değişince içerik aynıyken "farklı" çıkıyordu (a4o O-B8 / O-G3: `farklar` boş, `esit` yanlış).
  psql(db, ["-c", sql]).trim().split("\n").sort().forEach((l) => { const [t, v] = l.split("|"); m[t] = v; });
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


// 7-0b-1 PAKETLİ REGRESYON (16 Aralık, kullanıcı: "M7-0a + M7-0b1 kurulu şablonda ilgili stok, reçete, planlama ve hakediş takımlarını koş").
// M7_EK=1 → mali gizlilik paketi M7-0b1 fikstürün SONUNA kurulur (canlıdaki gerçekçi sıra: önce stok / hakediş paketleri, sonra gizlilik;
// M7-0a şablondan gelir: M2_SABLON=den210_m70a). M7_BAYRAK=1 → bayrak bu sınama kopyasında açılır (sütun düzeyi haklar uygulanır).
// M7_SAKLA=<ad> → kurulmuş fikstür bu adla ayrıca kopyalanır (işlev dönüşü taraması g7b3 için; çağıran siler). Değişken yoksa hiçbir şey yapmaz.
const M7B1 = path.join(__dirname, "../../stok-v2/model2/M7-0b1-fiyat-gizliligi.sql");
function m7Kur(db) {
  if (!process.env.M7_EK) return "";
  psql(db, ["-f", M7B1]);
  if (process.env.M7_BAYRAK) psql(db, ["-c", "select public.mali_gizlilik_ayarla('urunler', true)"]);
  if (process.env.M7_SAKLA) dbAc(process.env.M7_SAKLA, db);
  return ` [M7-0b1 kurulu${process.env.M7_BAYRAK ? ", bayrak AÇIK" : ", bayrak kapalı"}]`;
}

// M7 kuruluyken "geri alma şemayı X öncesine döndürür" ölçütleri (a1 Y2d', a4s3 5-K-2a): önce M7-0b1 geri alınır (kuruluşun ters sırası),
// sonra paketin BİLEREK bıraktığı iki kayıt tablosu (mali_gizlilik, mali_gizlilik_gunluk — geri al veri silmez) sınama kopyasında elle düşürülür.
// Böylece ölçüt gevşetilmeden "M7 geri alındıktan sonra alttaki paketlerin geri alması hâlâ birebir döner mi" sorulur.
const M7B1G = M7B1.replace(/\.sql$/, "-geri-al.sql");
const M7_TETIK = ["cop.a0_cop_fiyat_gizlilik:O:a0_cop_fiyat_gizlilik", "urunler.a0_urun_fiyat_gizlilik:O:a0_urun_fiyat_gizlilik"];
function m7GeriAl(db) {
  if (!process.env.M7_EK) return { ok: true };
  const r = psqlDene(db, ["-f", M7B1G]);
  if (!r.ok) return { ok: false, hata: "M7-0b1 geri al başarısız: " + r.hata };
  const d = psqlDene(db, ["-c", "drop table if exists public.mali_gizlilik_gunluk; drop table if exists public.mali_gizlilik"]);
  return d.ok ? { ok: true } : { ok: false, hata: "M7 kayıt tabloları düşürülemedi: " + d.hata };
}

module.exports = { m7Kur, m7GeriAl, M7_TETIK, psql, psqlDene, dbAc, dbSil, md5, semaOzet, tablolar, degismezlik, farklar, baglan, dene, deneTx, uyu, ikili };
