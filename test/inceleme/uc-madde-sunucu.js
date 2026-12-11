#!/usr/bin/env node
// YAYIN ÖNCESİ ÜÇ MADDE — SUNUCU KANITI (6 Aralık 2026, 185 ONAY-1 öncesi). Kullanıcı: "Mevcut test kapsıyorsa ilgili denetimi göster;
// kapsamıyorsa yalnız hedefli testi çalıştır. Doğrulanmış hata varsa düzelt." Gerçek PostgreSQL + gerçek yetki (rez-tuketim-sina ile aynı
// istemci: LOGIN inc_istemci → SET LOCAL ROLE authenticated + JWT + x-atolye-surum).
//   M2 — iç yardımcı işlevden gelen 42883: gerçek ileti nedir, 178 kuruluyken eski yola (fis_iptal_toplu + REST iade) düşülürse ne olur.
//   M3 — çok fişli geç tamamlama (rez_tuketim_tamamla + rezFisler): önceki fişte BAŞKA bir rezervasyonun izi varken kalan rezervasyonlar
//        uygulanıyor mu, yoksa "zatenUygulandi" deyip atlanıyor mu.
// Koşu: KOPRU_PG=… TABAN=rz256_s2 node test/inceleme/uc-madde-sunucu.js   (TABAN: 178 kurulu şablon. ÖNCE kanıtı TABAN=rz247_s2 — 1.744.247'nin
// 178'i; SONRA rz256_s2 = rz247_s2 + kapı 1.744.256 + bu daldaki 178 dosyası.)
const { execFileSync } = require("child_process");
const path = require("path");
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABAN = process.env.TABAN || "rz256_s2";
const P0 = require(path.join(__dirname, "yuk-rez-178.json"));
const REZ = P0.rez[0].id, REZ2 = "srez-uc-madde-2";
let gecen = 0, kalan = 0, sayac = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const yeniDb = () => { const ad = `ucm_${process.pid}_${++sayac}`;
  psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${TABAN};`);
  return ad; };
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
const kopya = (x) => JSON.parse(JSON.stringify(x));
const yeniIstek = (p, ek) => { const y = kopya(p); y.istek = `${p.istek}-${ek}`;
  for (const t of ["stok", "cari"]) for (const s of ((y[t] || {}).satirlar || [])) s.id = `${s.id}-${ek}`; return y; };
async function istemci(db) {
  const c = new Client({ host: "localhost", database: db, user: "inc_istemci" }); await c.connect();
  c.basla = async () => {
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: "ali@atolye.local", sub: "00000000-0000-0000-0000-000000000001" })]);
    await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify({ "x-atolye-surum": process.env.ISTEMCI_SURUM || "1.744.256" })]);
    await c.query("set local role authenticated");
  };
  c.rpc = async (ad, p) => { await c.basla();
    try { const r = (await c.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r; await c.query("commit"); return r; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 200) }; } };
  c.rest = async (sql, prm = []) => { await c.basla();
    try { const r = await c.query(sql, prm); await c.query("commit"); return { n: r.rowCount }; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 200) }; } };
  return c;
}
const tuk = (db, id) => Number(psql(db, `select tuketilen from public.stok_rezervasyonlari where id = '${id}'`));
const izler = (db) => psql(db, `select coalesce(string_agg(case when z.fis_id = (select id from public.stk_fis where istek = '${P0.istek}') then 'A' else 'B' end
    || ':' || case z.rez_id when '${REZ}' then 'REZ' when '${REZ2}' then 'REZ2' else z.rez_id end || ':' || z.yon || ':' || z.artis::float, ',' order by z.id), '') from public.rez_tuketim_iz z`);
// İkinci rezervasyon: aynı sipariş, aynı ürün (ZC Deri), miktar 2 — yalnız bu atılabilir kopyada
const rez2Ekle = (db) => psql(db, `insert into public.stok_rezervasyonlari select (jsonb_populate_record(null::public.stok_rezervasyonlari,
    to_jsonb(s) || jsonb_build_object('id', '${REZ2}', 'miktar', 2, 'tuketilen', 0))).* from public.stok_rezervasyonlari s where s.id = '${REZ}'`);
// Bir iş vermenin iki fişi (rez-tuketim-sina `ikiFis` gibi): A = P0 (deri −3, adım Üretim), B = ayrı istek, adım Saya, deri `bDeri` (0 → satır yok)
async function ikiFis(A, ek, bDeri) {
  const pa = kopya(P0); delete pa.rez; delete pa.rezFisler;
  let pb = yeniIstek(pa, ek); delete pb.alt;
  // B'nin derisi ELLE verilen çıkış (reçete bağı yok — Saya adımının reçete satırı olmadığından KR092 almasın); kapasiteye o da sayılır (178)
  if (bDeri) pb.stok.satirlar.filter((x) => x.urunId === "zc-deri").forEach((x) => { x.miktar = -bDeri;
    for (const a of ["receteSatirId", "receteUrunId", "receteMiktar", "receteProses"]) { delete x[a]; delete x.ek[a]; } });
  else pb.stok.satirlar = pb.stok.satirlar.filter((x) => x.urunId !== "zc-deri");
  pb = JSON.parse(JSON.stringify(pb).split('"10001-Üretim').join('"10001-Saya'));
  const ra = await A.rpc("fis_kes", pa), rb = await A.rpc("fis_kes", pb); if (rb.hata) console.log("    · B:", rb.hata, rb.ileti); return { pa, pb, ra, rb };
}

(async () => {
  psql("postgres", `do $$ begin if not exists (select 1 from pg_roles where rolname = 'inc_istemci') then create role inc_istemci login noinherit; end if; end $$; grant authenticated to inc_istemci;`);
  console.log(`uc-madde-sunucu · şablon ${TABAN} · 178 ${psql(TABAN, "select case when to_regprocedure('public.rez_tuketim_tamamla(jsonb)') is null then 'YOK' else 'kurulu' end")}${psql(TABAN, "select case when position('v_kapsanan' in prosrc) > 0 then ' (satır başına iz — bu dal)' else ' (eski: çağrı başına iz)' end from pg_proc where proname = 'rez_tuketim_tamamla'")}`);

  console.log("\n■ M2 — iç yardımcı işlevden 42883");
  { const db = yeniDb(); const A = await istemci(db);
    const pa = kopya(P0); delete pa.rez; delete pa.rezFisler;
    const ra = await A.rpc("fis_kes", pa);                                    // izsiz fiş (178'siz yoldan kesilmiş gibi)
    psql(db, `update public.stok_rezervasyonlari set tuketilen = 3 where id = '${REZ}'`);   // o teslimin REST yazması (178 öncesi) tutmuştu
    // İç yardımcıyı bu işlem için düşür → fis_iptal_rez çağrılabilir ama İÇİNDE 42883 alır (üst işlev var)
    const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect();
    await c.query("begin"); await c.query("drop function public.rez_satirlari(text[])");
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: "ali@atolye.local", sub: "00000000-0000-0000-0000-000000000001" })]);
    await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify({ "x-atolye-surum": process.env.ISTEMCI_SURUM || "1.744.256" })]);
    let ic = null;
    try { await c.query(`select public.fis_iptal_rez($1::jsonb)`, [JSON.stringify({ fisler: [ra.fisNo], sebep: "kanıt", rez: [{ id: REZ, once: 3, sonra: 0 }] })]); }
    catch (e) { ic = { code: e.code, message: e.message }; }
    await c.query("rollback"); await c.end();
    k_("gerçek ileti: kod 42883, ileti ÇAĞRILAN işlevi (fis_iptal_rez) değil iç yardımcıyı adlandırır", [ic && ic.code, ic && ic.message], ["42883", "function public.rez_satirlari(text[]) does not exist"]);
    // Üst işlevin kendisi yokken (geri alma penceresi) gelen ileti — karşılaştırma için
    let ust = null; const c2 = new Client({ host: "localhost", database: db, user: "postgres" }); await c2.connect();
    await c2.query("begin"); await c2.query("drop function public.fis_iptal_rez(jsonb)");
    try { await c2.query(`select public.fis_iptal_rez(p := '{}'::jsonb)`); } catch (e) { ust = { code: e.code, message: e.message }; }
    await c2.query("rollback"); await c2.end();
    k_("üst işlev yokken ileti (PostgREST adlandırılmış argümanla çağırır)", [ust && ust.code, ust && ust.message], ["42883", "function public.fis_iptal_rez(p => jsonb) does not exist"]);
    // ESKİ İSTEMCİ KARARI (1.744.247 sunucuIslevYokMu: her 42883 "yok") → fis_iptal_toplu + REST iade. Sonuç 178 kuruluyken:
    const r = await A.rpc("fis_iptal_toplu", { fisler: [ra.fisNo], sebep: "kanıt" });
    const rest = await A.rest(`update public.stok_rezervasyonlari set tuketilen = 0 where id = $1`, [REZ]);
    k_("eski yola düşülürse: fiş iptal, REST iade 'tuttu' (1 satır) ama koruma yok saydı → tuketilen 3 kalır (sessiz eksik iade)",
      [!r.hata, rest.n, tuk(db, REZ), psql(db, `select iptal from public.stk_fis where id = '${ra.fisNo}'`)], [true, 1, 3, "t"]);
    await A.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db);
    const pa = kopya(P0); delete pa.rez; delete pa.rezFisler;
    const ra = await A.rpc("fis_kes", pa);
    psql(db, `update public.stok_rezervasyonlari set tuketilen = 3 where id = '${REZ}'`);
    const r = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "kanıt", rez: [{ id: REZ, once: 3, sonra: 0 }] });
    k_("karşılaştırma — doğru yol (fis_iptal_rez, iç hata yok): izsiz fişin iadesi uygulanır → 0", [!r.hata, r.rezEskiUygulandi, tuk(db, REZ)], [true, true, 0]);
    await A.end(); sil(db); }

  console.log("\n■ M3 — çok fişli geç tamamlama: önceki fişte BAŞKA rezervasyonun izi");
  { const db = yeniDb(); const A = await istemci(db); rez2Ekle(db);
    const { pa, pb, ra, rb } = await ikiFis(A, "m3a", 2);
    k_("hazırlık: A deri −3, B deri −2 (iki fiş, aynı emir)", [!!ra.fisNo, !!rb.fisNo], [true, true]);
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pa.istek, rez: [{ id: REZ, once: 0, sonra: 3 }] });
    k_("A'nın isteğiyle REZ 0→3: uygulanır, iz A'da", [t1.hata || null, tuk(db, REZ), izler(db)], [null, 3, "A:REZ:kes:3"]);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ2, once: 0, sonra: 2 }], rezFisler: [ra.fisNo] });
    k_("B'nin isteğiyle REZ2 0→2 (rezFisler [A]): REZ2 UYGULANMALI → 2 (zatenUygulandi DEĞİL)",
      [t2.hata || null, !!t2.zatenUygulandi, tuk(db, REZ2), tuk(db, REZ)], [null, false, 2, 3]);
    k_("REZ2'nin izi B'de (A'nın deri kapasitesi REZ'e gitti — iki kez sayılmaz)", izler(db), "A:REZ:kes:3,B:REZ2:kes:2");
    const t3 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ2, once: 0, sonra: 2 }], rezFisler: [ra.fisNo] });
    k_("aynı çağrı yeniden (yanıt kaybı): zatenUygulandi, değerler aynı (çift tüketim yok)", [!!t3.zatenUygulandi, tuk(db, REZ2), tuk(db, REZ)], [true, 2, 3]);
    await A.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db); rez2Ekle(db);
    const { pa, pb, ra } = await ikiFis(A, "m3b", 2);
    await A.rpc("rez_tuketim_tamamla", { istek: pa.istek, rez: [{ id: REZ, once: 0, sonra: 3 }] });
    const t = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ, once: 0, sonra: 3 }, { id: REZ2, once: 0, sonra: 2 }], rezFisler: [ra.fisNo] });
    k_("karışık fark [REZ (izi var), REZ2 (yok)]: REZ ikinci kez eklenmez (3), REZ2 uygulanır (2)", [t.hata || null, tuk(db, REZ), tuk(db, REZ2)], [null, 3, 2]);
    k_("izler: REZ yalnız bir kez", izler(db), "A:REZ:kes:3,B:REZ2:kes:2");
    await A.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db); rez2Ekle(db);
    const { pa, pb, ra } = await ikiFis(A, "m3c", 0);                        // B'de deri yok: tek kapasite A'nın 3'ü, REZ'e gitti
    await A.rpc("rez_tuketim_tamamla", { istek: pa.istek, rez: [{ id: REZ, once: 0, sonra: 3 }] });
    const t = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ2, once: 0, sonra: 2 }], rezFisler: [ra.fisNo] });
    k_("B'de deri yok, A'nın kapasitesi REZ'de: REZ2 için kapasite kalmadı → KR148, hiçbir şey yazılmaz (sessiz atlama da yok)",
      [t.hata || null, !!t.zatenUygulandi, tuk(db, REZ2), tuk(db, REZ)], ["KR148", false, 0, 3]);
    await A.end(); sil(db); }

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
