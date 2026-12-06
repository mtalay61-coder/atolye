#!/usr/bin/env node
// 179 — CİHAZ SÜRÜM İZİ: SUNUCU SINAMASI (6 Aralık, dört bölüm kapanışı). Kullanıcı: "163 öncesinde cihazların uygun sürümde olduğunu
// doğrulama adımı bulunsun." Gerçek yetki (LOGIN inc_istemci → SET LOCAL ROLE authenticated + JWT + x-atolye-surum — PostgREST ortamı).
// Sınanan: iz kurulumu (sürüm kapısı olan her tabloda), başlık / başlıksız / geçersiz sürüm, işlem başına tek sayım, reddedilen yazmanın
// izde görünmemesi, salt okur kararının (EŞİK ALTI / sonra yeniledi / uygun) 163 (1.744.186) ve 178 (1.744.238) eşiğinde doğru çıkması,
// kapı kapatılınca eski sürümün AT001 alması, geri almanın yazmaları etkilememesi.
// Koşu: KOPRU_PG=… TABAN=pk174k node test/inceleme/cihaz-surum-sina.js
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABAN = process.env.TABAN || "pk174k";
const GV = path.join(__dirname, "../../stok-v2/guvenlik");
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const dosya = (db, f) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db, "-f", path.join(GV, f)], { encoding: "utf8" }).trim();
const DB = `csz_${process.pid}`;
// Bir oturumun tek işlemi: verilen sürüm başlığıyla (null = başlıksız) carinin telefonunu n kez günceller
async function yaz(eposta, surum, n = 1) {
  const c = new Client({ host: "localhost", database: DB, user: "inc_istemci" }); await c.connect();
  try {
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: eposta, sub: "00000000-0000-0000-0000-000000000001" })]);
    await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify(surum == null ? {} : { "x-atolye-surum": surum })]);
    await c.query("set local role authenticated");
    for (let i = 0; i < n; i++) await c.query(`update public.cariler set telefon = $1 where id = (select id from public.cariler order by id limit 1)`, [`555${i}`]);
    await c.query("commit"); return "yazıldı";
  } catch (e) { await c.query("rollback").catch(() => {}); return e.code; } finally { await c.end(); }
}
const iz = () => JSON.parse(psql(DB, "select coalesce(jsonb_agg(jsonb_build_array(eposta, surum, yazma) order by eposta, surum), '[]') from public.stk_cihaz_surum"));
const saltOkur = (esik) => {
  const sql = fs.readFileSync(path.join(GV, "179-cihaz-surum-izi-salt-okur.sql"), "utf8").replace("'1.744.186'::text esik", `'${esik}'::text esik`);
  return psql(DB, sql).split("\n").map((l) => l.split("|")).map((s) => s[0] === "ÖZET" ? `ÖZET ${s[2]}` : `${s[0]} ${s[1]} ${s[2]}`).sort();
};

(async () => {
  psql("postgres", `do $$ begin if not exists (select 1 from pg_roles where rolname = 'inc_istemci') then create role inc_istemci login noinherit; end if; end $$; grant authenticated to inc_istemci;`);
  psql("postgres", `set client_min_messages = warning; drop database if exists ${DB}; create database ${DB} template ${TABAN};`);
  // Dört yazan kullanıcı (yalnız bu atılabilir kopyada): tohumdaki Ali Yönetici; Ayşe, Veli, Can da Yönetici yapılır
  psql(DB, `set session_replication_role = replica;
    update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', jsonb_build_array(
      jsonb_build_object('id', 'u-ali', 'kullaniciAdi', 'Ali', 'eposta', 'ali@atolye.local', 'rol', 'Yönetici'),
      jsonb_build_object('id', 'u-ayse', 'kullaniciAdi', 'Ayşe', 'eposta', 'ayse@atolye.local', 'rol', 'Yönetici'),
      jsonb_build_object('id', 'u-veli', 'kullaniciAdi', 'Veli', 'eposta', 'veli@atolye.local', 'rol', 'Yönetici'),
      jsonb_build_object('id', 'u-can', 'kullaniciAdi', 'Can', 'eposta', 'can@atolye.local', 'rol', 'Yönetici'))) where id = 'tekil';`);
  console.log(`cihaz-surum-sina · şablon ${TABAN} · kapı ${psql(DB, "select coalesce(min_istemci_surum, 'yok') from public.stk_ayar where id = 'tekil'")}`);
  dosya(DB, "179-cihaz-surum-izi-uygula.sql");
  k_("kurulum: iz tetikleyicisi sürüm kapısı olan her tabloda", psql(DB, `select (select count(distinct tgrelid) from pg_trigger where tgname = 'stk_cihaz_iz') || '/' ||
    (select count(distinct tgrelid) from pg_trigger where tgname = 'stk_istemci_koru')`).split("/").map(Number).reduce((a, b) => a === b && a > 30), true);
  k_("yeniden kurulum (iki kez çalıştırma) sorunsuz", (() => { dosya(DB, "179-cihaz-surum-izi-uygula.sql"); return "tamam"; })(), "tamam");
  k_("authenticated iz tablosunu okuyamaz / yazamaz", psql(DB, "select has_table_privilege('authenticated', 'public.stk_cihaz_surum', 'select') or has_table_privilege('authenticated', 'public.stk_cihaz_surum', 'insert')"), "f");

  console.log("\n■ İz");
  k_("ali 1.744.180 (3 satır tek işlem) + ayse 1.744.238 + veli başlıksız + can geçersiz başlık: hepsi yazar (iz durdurmaz)",
    [await yaz("ali@atolye.local", "1.744.180", 3), await yaz("ayse@atolye.local", "1.744.238"), await yaz("veli@atolye.local", null), await yaz("can@atolye.local", "1.744.x")],
    ["yazıldı", "yazıldı", "yazıldı", "yazıldı"]);
  k_("iz: oturum + sürüm; işlem başına 1 (3 satırlık işlem tek sayılır); başlıksız / geçersiz ayrı", iz(),
    [["ali@atolye.local", "1.744.180", 1], ["ayse@atolye.local", "1.744.238", 1], ["can@atolye.local", "geçersiz", 1], ["veli@atolye.local", "başlıksız", 1]]);
  k_("JWT'siz (SQL Editor) yazma izlenmez", (psql(DB, "update public.cariler set telefon = '1' where id = (select id from public.cariler order by id limit 1)"), iz().length), 4);

  console.log("\n■ Salt okur kararı");
  k_("eşik 1.744.186: ali (180), veli (başlıksız), can (geçersiz) EŞİK ALTI; ayse uygun", saltOkur("1.744.186"),
    ["EŞİK ALTI ali@atolye.local 1.744.180", "EŞİK ALTI can@atolye.local geçersiz", "EŞİK ALTI veli@atolye.local başlıksız", "uygun ayse@atolye.local 1.744.238", "ÖZET eşik altı 3"].sort());
  await new Promise((r) => setTimeout(r, 30));
  await yaz("ali@atolye.local", "1.744.238"); await yaz("veli@atolye.local", "1.744.186"); await yaz("can@atolye.local", "1.744.221");
  k_("üçü yeniledi: eşik 1.744.186'da eski satırlar 'sonra yeniledi', eşik altı 0 → 163 kapısı kapatılabilir", saltOkur("1.744.186"),
    ["eski (sonra yeniledi) ali@atolye.local 1.744.180", "eski (sonra yeniledi) can@atolye.local geçersiz", "eski (sonra yeniledi) veli@atolye.local başlıksız",
      "uygun ali@atolye.local 1.744.238", "uygun ayse@atolye.local 1.744.238", "uygun can@atolye.local 1.744.221", "uygun veli@atolye.local 1.744.186", "ÖZET eşik altı 0"].sort());
  // eşik 238'de veli'nin 186'sı ve can'ın 221'i eşik altı; başlıksız / geçersiz satırları da 238+ bir yazmayla "yenilenmedi" → onlar da
  k_("aynı iz eşik 1.744.238'de (178 öncesi): veli (186 + başlıksız) ve can (221 + geçersiz) EŞİK ALTI → 178 kapısı KAPATILMAZ", saltOkur("1.744.238").filter((s) => s.startsWith("EŞİK") || s.startsWith("ÖZET")),
    ["EŞİK ALTI can@atolye.local 1.744.221", "EŞİK ALTI can@atolye.local geçersiz", "EŞİK ALTI veli@atolye.local 1.744.186", "EŞİK ALTI veli@atolye.local başlıksız", "ÖZET eşik altı 4"].sort());

  console.log("\n■ Kapı (min_istemci_surum = 1.744.186) — 0a'nın son adımı");
  psql(DB, "update public.stk_ayar set min_istemci_surum = '1.744.186' where id = 'tekil'");
  k_("eski sürüm (1.744.180) ve başlıksız AT001; 186 / 238 yazar", [await yaz("ali@atolye.local", "1.744.180"), await yaz("veli@atolye.local", null), await yaz("veli@atolye.local", "1.744.186"), await yaz("ayse@atolye.local", "1.744.238")],
    ["AT001", "AT001", "yazıldı", "yazıldı"]);
  k_("reddedilen yazma izi büyütmez (ali 1.744.180 yazma sayısı 1 kaldı)", iz().find((x) => x[0] === "ali@atolye.local" && x[1] === "1.744.180")[2], 1);

  console.log("\n■ Geri al");
  dosya(DB, "179-cihaz-surum-izi-geri-al.sql");
  k_("geri al: tetikleyici yok, iz tablosu duruyor, yazma sürüyor, iz artık büyümüyor",
    [psql(DB, "select count(*) from pg_trigger where tgname = 'stk_cihaz_iz'"), psql(DB, "select to_regclass('public.stk_cihaz_surum') is not null"), await yaz("ayse@atolye.local", "1.744.238"), iz().find((x) => x[0] === "ayse@atolye.local")[2]],
    ["0", "t", "yazıldı", 2]);
  psql("postgres", `drop database if exists ${DB} with (force)`);
  console.log(`\n── cihaz-surum-sina: ${gecen} geçti, ${kalan} kaldı ──`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); try { psql("postgres", `drop database if exists ${DB} with (force)`); } catch (x) { /* */ } process.exit(2); });
