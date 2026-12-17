// K21 yardımcı — KİMLİK İZİ OKUMA YÜZEYİ (dilim 6 dar kapanış). k21-iz-sunucu.js içinden çağrılır (tek başına da koşar).
// YÖNTEM: kimlik taşıyan her tablo sütununa (olusturan / iptal_eden / onaylayan / kullanici / silen / *_eposta / degistiren / yapan …) bilinen
// TOHUM değerler yazılır (e-posta, uuid, ad), sonra authenticated rolünün okuyabildiği BÜTÜN görünümler / tablolar (yalnız hakkı olan sütunlar)
// ve kimlik döndürebilen okuma işlevleri taranır; yanıtta tohum aranır.
// Tohum ekleme jenerik: her tabloya tür-uygun sahte satır (session_replication_role = replica; FK / tetikleyici yok); eklenemeyen tablo raporlanır.
"use strict";
const TOHUM = { eposta: "iztohum@atolye.local", uuid: "00000000-0000-4000-8000-0000000021aa", ad: "İZTOHUM-AD" };
const KIMLIK_SUTUN = /^(olusturan|iptal_eden|onaylayan|kullanici|silen|degistiren|yapan|hazirlayan|eposta|kaydeden)$|_eposta$/;
// stk2 belgeleri: tohumla'nın uuid id'li satırı (aşağıda) — stk2_iz ile okunur.
const STK2_IZ_TURLERI = [["fatura", "stk2_fatura"], ["fatura_duzeltme", "stk2_fatura_duzeltme"], ["fatura_iade", "stk2_fatura_iade"], ["fis", "stk2_fis"], ["kabul", "stk2_kabul"], ["uretim_islem", "stk2_uretim_islem"]];
const OKUMA_ISLEVLERI = [
  ["fis_listesi_oku", "select public.fis_listesi_oku(1000, 0) r"],
  ["arsiv_oku", "select public.arsiv_oku(null, 500) r"],
  ["cop_oku", "select public.cop_oku() r"],
  ["gunluk_oku", "select public.gunluk_oku(300) r"],
  ["teklif_oku teklifler", "select public.teklif_oku('teklifler') r"],
  ["teklif_oku faturalar", "select public.teklif_oku('faturalar') r"],
  ["muhasebe_oku", "select public.muhasebe_oku() r"],
  ["fis_defteri_oku", "select public.fis_defteri_oku() r"],
  ["cari_hareketleri_oku", "select public.cari_hareketleri_oku(1000, 0) r"],
  ["lst_belge teklifler", "select public.lst_belge('teklifler') r"],
  ["lst_belge faturalar", "select public.lst_belge('faturalar') r"],
  ["tanimlar_oku", "select public.tanimlar_oku() r"],   // 948: kullanıcı listesi (tanimlar.veri doğrudan okunmaz)
];
async function tohumla(pg) {
  const tab = (await pg.query(`select c.oid::regclass::text t from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0
      and not a.attisdropped and a.attname ~ $1) order by 1`, [KIMLIK_SUTUN.source])).rows;
  const sonuc = { eklendi: [], eklenemedi: [] };
  for (const { t } of tab) {
    const sut = (await pg.query(`select a.attname n, format_type(a.atttypid, a.atttypmod) tip, a.attnotnull nn, a.atthasdef d,
      a.attgenerated::text g, a.attidentity::text i from pg_attribute a where a.attrelid = $1::regclass and a.attnum > 0 and not a.attisdropped
      order by a.attnum`, [t])).rows;
    const ad = []; const deger = [];
    for (const s of sut) {
      if (s.g || s.i) continue;
      const kimlik = KIMLIK_SUTUN.test(s.n);
      let v;
      if (kimlik) v = s.tip === "uuid" ? TOHUM.uuid : (/eposta/.test(s.n) || s.n === "olusturan" || s.n === "iptal_eden" ? TOHUM.eposta : TOHUM.ad);
      else if (s.n === "id" && s.tip === "uuid") v = "00000000-0000-4000-8000-0000000021bb";
      else if (!s.nn || s.d) continue;
      else if (/^(text|character)/.test(s.tip)) v = "iztohum-" + s.n;
      else if (s.tip === "uuid") v = "00000000-0000-4000-8000-0000000021bb";
      else if (/^(integer|bigint|smallint|numeric|double|real)/.test(s.tip)) v = 1;
      else if (s.tip === "boolean") v = false;
      else if (/^jsonb?$/.test(s.tip)) v = {};
      else if (/^(date|timestamp)/.test(s.tip)) v = "2026-12-17";
      else if (/\[\]$/.test(s.tip)) v = "{}";
      else v = "iztohum";
      ad.push(`"${s.n}"`); deger.push(typeof v === "object" ? JSON.stringify(v) : v);
    }
    await pg.query("savepoint t");
    try {
      await pg.query(`insert into ${t} (${ad.join(", ")}) values (${deger.map((_, i) => `$${i + 1}`).join(", ")})`, deger);
      await pg.query("release savepoint t"); sonuc.eklendi.push(t);
    } catch (e) {
      await pg.query("rollback to savepoint t");
      // CHECK kısıtları sahte satırı reddediyorsa (yalnız bu ölçüm işleminde; işlem sonunda GERİ ALINIR) kısıtlar düşürülüp yeniden denenir.
      await pg.query("savepoint t");
      try {
        for (const k of (await pg.query("select conname from pg_constraint where conrelid = $1::regclass and contype = 'c'", [t])).rows)
          await pg.query(`alter table ${t} drop constraint "${k.conname}"`);
        await pg.query(`insert into ${t} (${ad.join(", ")}) values (${deger.map((_, i) => `$${i + 1}`).join(", ")})`, deger.map((x) => (x === "iztohum-teslim_proses_bolumleri" ? "{}" : x)));
        await pg.query("release savepoint t"); sonuc.eklendi.push(t + " (CHECK düşürülerek)");
      } catch (e2) { await pg.query("rollback to savepoint t"); sonuc.eklenemedi.push(`${t}: ${String(e2.message).slice(0, 70)}`); }
    }
  }
  // jsonb içinde kimlik: liste / çöp / günlük / arşiv kayıtları (istemcinin yazdığı alanlar).
  const v = { id: "iztohum-belge", teklifNo: "T-IZ", fisNo: "IZ-FIS", olusturan: TOHUM.ad, kullanici: TOHUM.ad, silen: TOHUM.ad, iptalEden: TOHUM.eposta };
  for (const q of [
    ["insert into public.lst_kayit (tablo, id, veri, olusturan, iptal_eden) values ('teklifler', 'iztohum-t', $1, $2, $2), ('faturalar', 'iztohum-f', $1, $2, $2) on conflict do nothing", [JSON.stringify(v), TOHUM.eposta]],
    ["insert into public.cop (id, tur, baslik, veri, silen) values ('iztohum-c', 'teklif', 'Teklif T-IZ', $1, $2) on conflict do nothing", [JSON.stringify({ id: "iztohum-c", tur: "teklif", silen: TOHUM.ad, veri: v }), TOHUM.ad]],
    ["insert into public.silinen_arsiv (tablo, islem, satir_id, veri, silen, silen_eposta) values ('car_hareket', 'DELETE', 'iztohum-a', $1, $2, $3)", [JSON.stringify({ id: "iztohum-a", olusturan: TOHUM.eposta, iptal_eden: TOHUM.eposta, kullanici: TOHUM.ad }), TOHUM.uuid, TOHUM.eposta]],
    ["insert into public.gunluk (id, zaman, kullanici_id, kullanici_ad, eylem, kapsam, ayrinti) values ('iztohum-g', '2026-12-17T00:00:00Z', 'iztohum-kid', $1, 'deneme', 'oturum', '{}') on conflict do nothing", [TOHUM.ad]],
  ]) {
    await pg.query("savepoint t");
    try { await pg.query(q[0], q[1]); await pg.query("release savepoint t"); }
    catch (e) { await pg.query("rollback to savepoint t"); sonuc.eklenemedi.push("jsonb: " + String(e.message).slice(0, 70)); }
  }
  return sonuc;
}
// authenticated rolünün okuyabildiği her ilişki (yalnız hakkı olan sütunlar) + okuma işlevleri. Dönüş: [{yol, tohum}] (tohum geçenler).
// ek: [[ad, sql]] (ör. stk2_iz tohum belgeleri). Dönüş: { cikti: [{yol, tohum}], hata: {yol: kod} } — hata veren yol "sızmadı" sayılmasın diye ayrı.
async function tara(pg, ek = []) {
  const bul = (x) => { const s = JSON.stringify(x); return Object.entries(TOHUM).filter(([, d]) => s.includes(d)).map(([k]) => k); };
  const rel = (await pg.query(`select c.oid::regclass::text t, c.relkind::text k, array_agg(quote_ident(a.attname) order by a.attnum) sut
    from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm') and has_column_privilege('authenticated', c.oid, a.attnum, 'SELECT') group by 1, 2 order by 1`)).rows;
  const cikti = []; const hata = {};
  for (const r of rel) {
    await pg.query("savepoint s");
    try {
      const x = (await pg.query(`select ${r.sut.join(", ")} from ${r.t} limit 5000`)).rows;
      await pg.query("release savepoint s");
      const b = bul(x); if (b.length) cikti.push({ yol: `${r.k === "r" ? "tablo" : "görünüm"} ${r.t}`, tohum: b });
    } catch (e) { await pg.query("rollback to savepoint s"); hata[`${r.k === "r" ? "tablo" : "görünüm"} ${r.t}`] = e.code; }
  }
  for (const [ad, q] of [...OKUMA_ISLEVLERI, ...ek]) {
    await pg.query("savepoint s");
    try { const x = (await pg.query(q)).rows; await pg.query("release savepoint s"); const b = bul(x); if (b.length) cikti.push({ yol: `işlev ${ad}`, tohum: b }); }
    catch (e) { await pg.query("rollback to savepoint s"); hata[`işlev ${ad}`] = e.code; }
  }
  return { cikti, hata };
}
module.exports = { TOHUM, KIMLIK_SUTUN, STK2_IZ_TURLERI, tohumla, tara };

if (require.main === module) {
  const { Client } = require("pg");
  (async () => {
    const pg = new Client({ host: process.env.PGHOST || "localhost", user: process.env.PGUSER || "postgres", database: process.argv[2] || "tk_m7b4k" });
    await pg.connect(); await pg.query("begin");
    await pg.query("set local session_replication_role = replica");
    const s = await tohumla(pg);
    await pg.query("set local session_replication_role = origin");
    console.log(`# eklendi ${s.eklendi.length}; eklenemedi:`, JSON.stringify(s.eklenemedi));
    const eposta = process.argv[3] || "yonetici@ornek.local";
    await pg.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: "00000000-0000-4000-8000-0000000021cc" })]);
    await pg.query("set local role authenticated");
    const t = await tara(pg);
    for (const c of t.cikti) console.log(JSON.stringify(c));
    console.log("# hata:", JSON.stringify(t.hata));
    await pg.query("rollback"); await pg.end();
  })().catch((e) => { console.error(e); process.exit(2); });
}
