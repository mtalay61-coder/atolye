#!/usr/bin/env node
// M21 KASA / BANKA HESABI SİLME TEK SUNUCU İŞLEMİ — GERÇEK PostgREST + iki bakım bağlantısı (21 Aralık 2026; 249 §16.28).
// Kullanıcı: "Tekrar ve iki eşzamanlı çağrı tek çöp kaydı üretmeli; hata olursa kasa aktif kalmalı. Yalnız istemcide bekleme eklemekle
// yetinme." Düzenek: K6_KAYNAK (varsayılan p9k5 = temiz kurulum + M12…M20) kopyası + M21. JWT HS256 yerel sırla — gerçek Supabase GoTrue
// DEĞİL. Eşzamanlılık iki biçimde: (a) PostgREST'e aynı anda iki istek, (b) iki pg bağlantısında JWT iddiası + `set local role
// authenticated` (işlem açık tutulup sıra zorlanır). Hata enjeksiyonu YALNIZ bu kopyada, sınama tetikleriyle.
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs"); const path = require("path"); const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M = (a) => path.join(KOK, `stok-v2/model2/${a}.sql`);
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k6-kasa-sil-m21.txt");
const KAYNAK = process.env.K6_KAYNAK || "p9k5";
const DB = "k6m21", ROL = "k6m21_auth", PORT = Number(process.env.K6_PORT || 3961);
const BIN = process.env.PGRST_BIN; const SIR = crypto.randomBytes(32).toString("hex"); const SURUM = "1.744.977";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 170);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const jwt = (cl) => { const h = b64({ alg: "HS256", typ: "JWT" }), p = b64({ ...cl, exp: Math.floor(Date.now() / 1000) + 3600 }); return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`; };
const KUL = {
  yon: ["yonetici@atolye.local"],
  sil: ["k6-sil@atolye.local", { muhasebe: { goruntuleme: true, kaydetme: true, silme: true } }, "K6 Silen"],
  per: ["k6-per@atolye.local", { muhasebe: { goruntuleme: true, kaydetme: true, duzenleme: true } }, "K6 Personel"],
};
let c, sunucu, sira = 0;
const tek = async (sql, p) => (await c.query(sql, p)).rows;
async function istek(kim, islev, p) {
  const e = KUL[kim][0];
  const r = await fetch(`http://127.0.0.1:${PORT}/rpc/${islev}`, { method: "POST", body: JSON.stringify({ p }),
    headers: { "Content-Type": "application/json", "x-atolye-surum": SURUM, Authorization: `Bearer ${jwt({ role: "authenticated", email: e, sub: sub(e) })}` } });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* düz */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && j.message) || metin, j };
}
const sil = (kim, id, copId) => istek(kim, "kasa_hesap_sil", { id, cop_id: copId });
const uid = (o) => `${o}-k6-${(++sira).toString(36)}-${crypto.randomBytes(2).toString("hex")}`;
async function hesap(tur = "kasa", ad) { const id = uid(tur); const r = await istek("yon", "kas_yaz", { hesaplar: [{ id, tur, veri: { id, ad: ad || `K6 ${id}`, paraBirimi: "TRY" } }] }); if (r.durum !== 200) throw new Error(`hesap açılamadı ${kisa(r.ileti)}`); return id; }
const copKaydi = (id, ad, tur = "kasa") => ({ id: uid("cop"), tur, baslik: ad || `K6 ${id}`, ozet: "hareketsiz", veri: { id, ad: ad || `K6 ${id}`, paraBirimi: "TRY", hareketler: [] }, ustKayit: null, yanEtkiliMi: false, geriAlinabilirMi: false });
// Hesabın sunucu durumu: aktif, niyet (toplam / bekleyen), yayınlanmış çöp sayısı — "tek çöp kaydı" bu sayımla ölçülür.
async function durum(id) {
  return (await tek(`select (select aktif from kas_hesap where id = $1) aktif,
    (select count(*) from cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = $1)::int niyet,
    (select count(*) from cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = $1 and yayin is null)::int bekleyen,
    (select count(*) from cop c join cop_niyet n on n.id = c.id where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id = $1)::int cop,
    (select md5(coalesce(string_agg(x, '|' order by x), '')) from (
       select 'h' || row_to_json(h)::text x from kas_hesap h where id = $1
       union all select 'n' || row_to_json(n)::text from cop_niyet n where kaynak_tablo = 'kas_hesap' and kaynak_id = $1
       union all select 'c' || row_to_json(c)::text from cop c where c.id in (select id from cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = $1)) t) ozet`, [id]))[0];
}
const d2s = (d) => `aktif=${d.aktif} niyet=${d.niyet} bekleyen=${d.bekleyen} cop=${d.cop}`;
let uygun = 0, bulgu = 0;
function sonuc(ad, kosul, ayrinti) { if (kosul) uygun++; else bulgu++; yaz(`${kosul ? "UYGUN" : "BULGU"} ${ad} — ${ayrinti}`); }
const kodu = (r) => r.durum === 200 ? `200 ${r.j && r.j.durum}` : `${r.durum} ${r.kod}`;

// İki pg bağlantısı: JWT iddiası + authenticated rolü (yönetim bağlantısı; PostgREST sınamasının YERİNE geçmez, sırayı zorlamak için).
async function bag(kim) {
  const k = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }); await k.connect();
  k.ac = async () => { await k.query("begin"); await k.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [JSON.stringify({ role: "authenticated", email: KUL[kim][0], sub: sub(KUL[kim][0]) }), JSON.stringify({ "x-atolye-surum": SURUM })]); await k.query("set local role authenticated"); };
  return k;
}

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  psql(DB, ["-1", "-f", M("M21-kasa-sil-tek-islem")]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }); await c.connect();
  for (const [, v] of Object.entries(KUL)) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(v[0]), v[0]]);
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k6-${k}`, kullaniciAdi: v[2], ad: v[2], eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  await c.query("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k6m21-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`, `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 6`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: "ignore" });
  for (let n = 0; n < 50; n++) { await bekle(200); try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) { fs.unlinkSync(ayar); return; } } catch (_) { /* açılmadı */ } }
  throw new Error("PostgREST açılmadı");
}

async function sina() {
  yaz(`# M21 kasa_hesap_sil — taban ${KAYNAK} + M21, PostgREST ${path.basename(BIN)}, istemci başlığı ${SURUM}`);
  // 1. OLUMLU: tek çağrı → kapalı + tek çöp kaydı, içerik sunucu kaydından.
  const h1 = await hesap("kasa", "K6 Kasa TL"); const c1 = uid("cop");
  let r = await sil("yon", h1, c1); let d = await durum(h1);
  const cr = (await tek("select tur, baslik, veri -> 'veri' ->> 'id' vid, veri ->> 'kullaniciAd' ka from cop where id = $1", [c1]))[0] || {};
  sonuc("S1 olumlu: kapanır + aynı işlemde tek çöp kaydı", r.durum === 200 && r.j.durum === "yayinlandi" && r.j.cop === c1 && !d.aktif && d.cop === 1 && d.bekleyen === 0 && cr.tur === "kasa" && cr.baslik === "K6 Kasa TL" && cr.vid === h1,
    `${kodu(r)}; ${d2s(d)}; cop tur=${cr.tur} baslik=${cr.baslik} veri.id=hesap:${cr.vid === h1}`);
  // 2. TEKRAR: aynı çöp kimliği (yanıt kaybı / kuyruk) ve farklı çöp kimliği (ikinci cihaz) → zaten, yeni kayıt yok.
  const once = d.ozet;
  const r2a = await sil("yon", h1, c1); const r2b = await sil("yon", h1, uid("cop")); const r2c = await sil("sil", h1, uid("cop")); d = await durum(h1);
  sonuc("S2 tekrar (aynı kimlik / farklı kimlik / başka kullanıcı) → zaten, tek çöp, hiçbir satır değişmedi",
    [r2a, r2b, r2c].every((x) => x.durum === 200 && x.j.durum === "zaten" && x.j.cop === c1) && d.cop === 1 && d.ozet === once,
    `${kodu(r2a)}/${kodu(r2b)}/${kodu(r2c)} cop=${r2b.j && r2b.j.cop === c1 ? "ilk" : "?"}; ${d2s(d)}; özet aynı=${d.ozet === once}`);
  // 3a. EŞZAMANLI PostgREST: aynı anda iki istek (farklı çöp kimlikleri), 6 kez.
  let es = [];
  for (let i = 0; i < 6; i++) {
    const h = await hesap(); const [a, b] = await Promise.all([sil("yon", h, uid("cop")), sil(i % 2 ? "sil" : "yon", h, uid("cop"))]); const dd = await durum(h);
    es.push({ ok: [a, b].filter((x) => x.durum === 200 && x.j.durum === "yayinlandi").length === 1 && [a, b].filter((x) => x.durum === 200 && x.j.durum === "zaten").length === 1 && !dd.aktif && dd.cop === 1 && dd.niyet === 1, s: `${kodu(a)}+${kodu(b)} ${d2s(dd)}` });
  }
  sonuc("S3a eşzamanlı iki PostgREST isteği ×6 → biri yayinlandi biri zaten, her seferinde tek çöp", es.every((x) => x.ok), es.map((x) => x.s).join(" | "));
  // 3b. EŞZAMANLI, sıra zorlanmış: T1 işlemi açık (çöp yayınlandı, işlenmedi) → T2 danışma kilidinde BEKLER → T1 işlenir → T2 zaten.
  {
    const h = await hesap(); const t1 = await bag("yon"), t2 = await bag("sil"); await t1.ac(); await t2.ac();
    const a = (await t1.query("select public.kasa_hesap_sil($1::jsonb) r", [JSON.stringify({ id: h, cop_id: "cop-k6-t1" })])).rows[0].r;
    let bitti = false; const p2 = t2.query("select public.kasa_hesap_sil($1::jsonb) r", [JSON.stringify({ id: h, cop_id: "cop-k6-t2" })]).then((x) => { bitti = true; return x.rows[0].r; }, (e) => { bitti = true; return { hata: e.message }; });
    await bekle(400); const beklediMi = !bitti; await t1.query("commit"); const b = await p2; await t2.query("commit"); const dd = await durum(h);
    sonuc("S3b iki bağlantı: ikinci çağrı birincinin işlemi bitene dek bekler, sonra zaten", a.durum === "yayinlandi" && beklediMi && b.durum === "zaten" && b.cop === "cop-k6-t1" && dd.cop === 1 && dd.niyet === 1,
      `T1=${a.durum}; T2 bekledi=${beklediMi}; T2=${b.durum || kisa(b.hata)} cop=${b.cop}; ${d2s(dd)}`);
    // T1 geri alınırsa (hata / kesinti) T2 kendi işini yapar — yine tek çöp.
    const h2 = await hesap(); await t1.ac(); await t2.ac();
    await t1.query("select public.kasa_hesap_sil($1::jsonb) r", [JSON.stringify({ id: h2, cop_id: "cop-k6-t1b" })]);
    const p3 = t2.query("select public.kasa_hesap_sil($1::jsonb) r", [JSON.stringify({ id: h2, cop_id: "cop-k6-t2b" })]).then((x) => x.rows[0].r, (e) => ({ hata: e.message }));
    await bekle(300); await t1.query("rollback"); const b3 = await p3; await t2.query("commit"); const d3 = await durum(h2);
    sonuc("S3c birinci geri alınırsa ikinci tek başına tamamlar", b3.durum === "yayinlandi" && b3.cop === "cop-k6-t2b" && d3.cop === 1 && d3.niyet === 1 && !d3.aktif,
      `T2=${b3.durum || kisa(b3.hata)} ${b3.cop}; ${d2s(d3)}`);
    await t1.end(); await t2.end();
  }
  // 4. HATA → hesap açık, niyet / çöp yok (işlemin her aşamasında).
  {
    // Fişsiz hareket istemci yolundan yazılamaz (fiş kuralı) — fikstür bakım bağlantısıyla (M18 sınaması gibi).
    const h = await hesap(); const hid = uid("mhrk"); await c.query("set session_replication_role = replica"); await c.query("insert into kas_hareket (id, hesap_id, veri, fis_id) values ($1, $2, $3, 'F-K6')", [hid, h, JSON.stringify({ id: hid, tarih: "2026-12-21", yon: "Giriş", tutar: 0 })]); await c.query("set session_replication_role = origin");
    const hv = (await tek("select count(*)::int n from kas_hareket where hesap_id = $1 and not iptal", [h]))[0].n;
    const o = await durum(h); const r4 = await sil("yon", h, uid("cop")); const dd = await durum(h);
    sonuc("S4a hareketli hesap → KH006, hiçbir şey değişmedi", hv === 1 ? (r4.kod === "KH006" && dd.aktif && dd.ozet === o.ozet) : false, `hareket=${hv} ${kodu(r4)}; ${d2s(dd)}; özet aynı=${dd.ozet === o.ozet}`);
  }
  for (const [ad, kur, kaldir] of [
    ["S4b pasife alma sırasında hata (kas_hesap tetiği)", "create function k6_hata() returns trigger language plpgsql as $$ begin if new.veri->>'ad' = 'K6 HATA' then raise exception 'K6 sınama hatası'; end if; return new; end $$; create trigger zz_k6_hata before update on kas_hesap for each row execute function k6_hata()", "drop trigger zz_k6_hata on kas_hesap; drop function k6_hata()"],
    ["S4c çöp yayını sırasında hata (yayın tetiklendikten sonra)", "create function k6_hata() returns trigger language plpgsql as $$ begin if new.yayin is not null then raise exception 'K6 yayın hatası'; end if; return new; end $$; create trigger zz_k6_hata before update on cop_niyet for each row execute function k6_hata()", "drop trigger zz_k6_hata on cop_niyet; drop function k6_hata()"],
  ]) {
    const h = await hesap("kasa", "K6 HATA"); psql(DB, ["-c", kur]);
    const o = await durum(h); const r = await sil("yon", h, uid("cop")); const dd = await durum(h); psql(DB, ["-c", kaldir]);
    sonuc(`${ad} → ret, hesap açık, niyet 0, çöp 0`, r.durum >= 400 && dd.aktif && dd.niyet === 0 && dd.cop === 0 && dd.ozet === o.ozet, `${kodu(r)} ${kisa(r.ileti)}; ${d2s(dd)}`);
  }
  {
    const h = await hesap(); const o = await durum(h); const r = await sil("per", h, uid("cop")); const dd = await durum(h);
    sonuc("S4d silme yetkisi yok → KH003, hesap açık", r.kod === "KH003" && dd.aktif && dd.ozet === o.ozet, `${kodu(r)}; ${d2s(dd)}`);
    const r2 = await sil("yon", "kasa-yok-k6", uid("cop")); const r3 = await sil("yon", h, "kötü kimlik!");
    sonuc("S4e olmayan hesap KH004, bozuk çöp kimliği KH002", r2.kod === "KH004" && r3.kod === "KH002", `${kodu(r2)} / ${kodu(r3)}`);
  }
  // 5. ESKİ YOL (976): niyetsiz pasife alma reddedilir; doğru sıradaki eski yol çalışır; yarış artık çöpsüz kapanma üretmez.
  {
    const h = await hesap(); const r = await istek("yon", "kas_yaz", { hesapSil: [h] }); const dd = await durum(h);
    sonuc("S5a eski kas_yaz hesapSil (niyetsiz) → KH010, hesap açık", r.kod === "KH010" && dd.aktif && dd.niyet === 0, `${kodu(r)}; ${d2s(dd)}`);
    const h2 = await hesap(); const ck = copKaydi(h2); const a = await istek("yon", "cop_yaz", { kayitlar: [ck] }); const b = await istek("yon", "kas_yaz", { hesapSil: [h2] }); const d2 = await durum(h2);
    sonuc("S5b eski yol doğru sırada (niyet işlenmiş, sonra kas_yaz) → kapanır + tek çöp", a.j && a.j[0] && a.j[0].durum === "bekliyor" && b.durum === 200 && !d2.aktif && d2.cop === 1, `cop_yaz=${a.j && a.j[0] && a.j[0].durum} kas_yaz=${b.durum}; ${d2s(d2)}`);
    // Olayın birebir yarışı (249 §16.27 Kasa TL): T1 cop_yaz işlenmemiş, T2 kas_yaz hesapSil.
    const h3 = await hesap(); const ck3 = copKaydi(h3); const t1 = await bag("yon"), t2 = await bag("yon"); await t1.ac(); await t2.ac();
    const y1 = (await t1.query("select public.cop_yaz($1::jsonb) r", [JSON.stringify({ kayitlar: [ck3] })])).rows[0].r[0].durum;
    let y2; try { await t2.query("select public.kas_yaz($1::jsonb)", [JSON.stringify({ hesapSil: [h3] })]); y2 = "geçti"; await t2.query("commit"); } catch (e) { y2 = (e.code || "") + " " + kisa(e.message).slice(0, 60); await t2.query("rollback"); }
    await t1.query("commit"); const d3 = await durum(h3);
    sonuc("S5c olay yarışı (cop_yaz açık + kas_yaz) → kas_yaz KH010, hesap açık, niyet bekliyor (çöpsüz kapanma YOK)", y1 === "bekliyor" && /^KH010/.test(y2) && d3.aktif && d3.bekleyen === 1 && d3.cop === 0, `T1=${y1} T2=${y2}; ${d2s(d3)}`);
    const r4 = await sil("yon", h3, uid("cop")); const d4 = await durum(h3);
    sonuc("S5d ardından yeni yol → eski niyet yayınlanır (yeni niyet açılmaz), tek çöp", r4.durum === 200 && r4.j.durum === "yayinlandi" && r4.j.cop === ck3.id && r4.j.yeniNiyet === false && !d4.aktif && d4.cop === 1 && d4.niyet === 1, `${kodu(r4)} cop=eski:${r4.j && r4.j.cop === ck3.id}; ${d2s(d4)}`);
    await t1.end(); await t2.end();
  }
  // 6. KANIT KORUMA: kapalı ama çöpsüz hesap (pilot iki kasanın hâli) → KH005, yetim niyet dahil hiçbir şey değişmez.
  {
    const h = await hesap(); const ck = copKaydi(h); await istek("yon", "cop_yaz", { kayitlar: [ck] });
    await c.query("update kas_hesap set aktif = false, guncelleme = now() where id = $1", [h]);   // bakım bağlantısı (JWT yok) — olay hâlinin benzetimi
    const o = await durum(h); const r = await sil("yon", h, uid("cop")); const dd = await durum(h);
    sonuc("S6 kapalı + yetim niyet (Kasa TL hâli) → KH005, yetim niyet ve hesap aynen kalır", r.kod === "KH005" && !dd.aktif && dd.bekleyen === 1 && dd.cop === 0 && dd.ozet === o.ozet, `${kodu(r)}; ${d2s(dd)}; özet aynı=${dd.ozet === o.ozet}`);
    const h2 = await hesap(); await c.query("update kas_hesap set aktif = false where id = $1", [h2]); const o2 = await durum(h2); const r2 = await sil("yon", h2, uid("cop")); const d2 = await durum(h2);
    sonuc("S6b kapalı + niyetsiz (KASA USD hâli) → KH005, değişiklik yok", r2.kod === "KH005" && d2.ozet === o2.ozet && d2.niyet === 0, `${kodu(r2)}; ${d2s(d2)}`);
  }
  // 7. İKİ BEKLEYEN NİYET (iki eski deneme) → KH007; eski yol da KH010 (iki çöp kaydı yayınlanmaz).
  {
    const h = await hesap(); await istek("yon", "cop_yaz", { kayitlar: [copKaydi(h)] }); await istek("yon", "cop_yaz", { kayitlar: [copKaydi(h)] });
    const o = await durum(h); const r = await sil("yon", h, uid("cop")); const r2 = await istek("yon", "kas_yaz", { hesapSil: [h] }); const dd = await durum(h);
    sonuc("S7 iki bekleyen niyet → KH007 / eski yol KH010, hesap açık, değişiklik yok", r.kod === "KH007" && r2.kod === "KH010" && dd.aktif && dd.bekleyen === 2 && dd.cop === 0 && dd.ozet === o.ozet, `${kodu(r)} / ${kodu(r2)}; ${d2s(dd)}`);
  }
  // 8. Başka kullanıcının bekleyen niyeti yayınlanmaz; çağıranın kendi tek kaydı yayınlanır. Banka türü.
  {
    const h = await hesap(); const ck = copKaydi(h); await istek("sil", "cop_yaz", { kayitlar: [ck] });
    const r = await sil("yon", h, uid("cop")); const dd = await durum(h);
    const yayinli = (await tek("select count(*)::int n from cop_niyet where kaynak_id = $1 and yayin is not null", [h]))[0].n;
    sonuc("S8a başkasının bekleyen niyeti varken → yalnız çağıranın kaydı yayınlanır (tek çöp)", r.durum === 200 && r.j.durum === "yayinlandi" && r.j.yeniNiyet === true && dd.cop === 1 && yayinli === 1 && dd.bekleyen === 1, `${kodu(r)}; ${d2s(dd)} yayınlı=${yayinli}`);
    const b = await hesap("banka", "K6 Banka"); const rb = await sil("sil", b, uid("cop")); const db = await durum(b);
    const tb = (await tek("select tur from cop where id = $1", [rb.j && rb.j.cop]))[0];
    sonuc("S8b banka hesabı (Muhasebe silme yetkili personel) → tek çöp, tür banka", rb.durum === 200 && rb.j.durum === "yayinlandi" && !db.aktif && db.cop === 1 && tb && tb.tur === "banka", `${kodu(rb)}; ${d2s(db)} tur=${tb && tb.tur}`);
  }
  // 9. Hak envanteri: işlev yalnız authenticated; kapı ve yardımcı istemciye kapalı.
  const hak = psql(DB, ["-c", "select string_agg(p.proname || ':' || has_function_privilege('anon', p.oid, 'execute')::text || '/' || has_function_privilege('authenticated', p.oid, 'execute')::text, ' ' order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('kasa_hesap_sil', 'm21_kasa_kapat_kapisi', 'm21__hata')"]);
  sonuc("S9 haklar: kasa_hesap_sil yalnız authenticated; kapı / yardımcı kapalı", hak === "kasa_hesap_sil:false/true m21__hata:false/false m21_kasa_kapat_kapisi:false/false", hak);
  // 10. Geri alma: M21 kaldırılır, veri aynen kalır.
  const sayOnce = psql(DB, ["-c", "select (select count(*) from cop)||'/'||(select count(*) from cop_niyet)||'/'||(select count(*) from kas_hesap where not aktif)"]);
  psql(DB, ["-1", "-f", M("M21-kasa-sil-tek-islem-geri-al")]);
  const kalan = psql(DB, ["-c", "select count(*) from pg_proc where proname in ('kasa_hesap_sil','m21_kasa_kapat_kapisi','m21__hata')"]) + "/" + psql(DB, ["-c", "select count(*) from pg_trigger where tgname = 'm21_kasa_kapat_kapisi'"]);
  const saySonra = psql(DB, ["-c", "select (select count(*) from cop)||'/'||(select count(*) from cop_niyet)||'/'||(select count(*) from kas_hesap where not aktif)"]);
  psql(DB, ["-1", "-f", M("M21-kasa-sil-tek-islem")]); psql(DB, ["-1", "-f", M("M21-kasa-sil-tek-islem")]);
  const yine = psql(DB, ["-c", "select count(*) from pg_trigger where tgname = 'm21_kasa_kapat_kapisi'"]);
  sonuc("S10 geri al: nesneler kalkar, cop/niyet/kapalı hesap sayısı aynı; yeniden kurulum iki kez idempotent", kalan === "0/0" && sayOnce === saySonra && yine === "1", `kalan=${kalan} önce=${sayOnce} sonra=${saySonra} yeniden tetik=${yine}`);
}

(async () => {
  if (!BIN || !fs.existsSync(BIN)) throw new Error("PGRST_BIN yok");
  await kur();
  try { await sina(); } finally { sunucu.kill(); await c.end(); }
  yaz(`# SONUÇ: ${uygun} UYGUN, ${bulgu} BULGU`);
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true }); fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]); psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  process.exit(bulgu ? 1 : 0);
})().catch((e) => { console.error("HATA", e.message, e.stderr ? String(e.stderr).slice(0, 400) : ""); try { sunucu && sunucu.kill(); } catch (_) { /* */ } process.exit(2); });
