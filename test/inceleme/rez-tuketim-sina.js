#!/usr/bin/env node
// 178 — REZERVASYON TÜKETİMİ FİŞLE AYNI İŞLEMDE: SUNUCU SINAMASI (6 Aralık, dört bölüm kapanışı Z3). Gerçek yetki (LOGIN inc_istemci →
// SET LOCAL ROLE authenticated + JWT + x-atolye-surum başlığı — PostgREST'in kurduğu ortam). Her durum şablondan atılabilir kopyada.
// Yük GERÇEK: zincir ANA S3 (kısmi teslim 4 çift; elle verilen 3 m ZC Deri ilk teslimde) sırasında 1.744.238 istemcisinin gönderdiği
// rpc/fis_kes_rez gövdesi (yuk-rez-178.json, KOPRU_KAYIT ile kaydedildi). Şablon: zincir ANA'nın S2 anlık görüntüsü (iş verildi, teslim yok;
// rezervasyon 3 m, tüketilen 0) — `TABAN=rz178_s2`, kurulu 178 (pk178'den).
// Kullanıcı: "Rezervasyon tüketimi, teslim fişi ve stok hareketleriyle aynı veritabanı işleminde yazılsın. Miktar ve bağ sunucuda
// doğrulansın. Kısmi teslim, elle verilen toplamın ilk teslimde tüketilmesi ve rezervasyonu aşan tüketim kuralları korunsun. Aynı istek
// yeniden geldiğinde rezervasyon ikinci kez tüketilmesin. Fiş iptali/geri alma rezervasyon etkisini de tutarlı geri alsın. Eski istemci
// sonradan rezervasyon tüketimini gönderirse ikinci kez uygulanmasın. Tarayıcı kapanıp bir daha açılmasa bile başka cihaz doğru
// rezervasyon ve ihtiyacı görsün."
// Koşu: KOPRU_PG=… TABAN=rz178_s2 node test/inceleme/rez-tuketim-sina.js
const { execFileSync } = require("child_process");
const path = require("path");
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABAN = process.env.TABAN || "rz256_s2";   // rz247_s2 + kapı 1.744.256 + bu daldaki 178 (yayın öncesi madde 3)
const P0 = require(path.join(__dirname, "yuk-rez-178.json"));
const REZ = P0.rez[0].id;
let gecen = 0, kalan = 0, sayac = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(`    · ${s}`);
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const yeniDb = (taban = TABAN) => { const ad = `rzs_${process.pid}_${++sayac}`;
  psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${taban};`); return ad; };
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
const kopya = (x) => JSON.parse(JSON.stringify(x));
// Aynı işin başka isteği (yeni istek + satır kimlikleri) — yanıt kaybında istemci AYNI isteği yollar; bu ise başka bir gönderim.
const yeniIstek = (p, ek) => { const y = kopya(p); y.istek = `${p.istek}-${ek}`;
  for (const t of ["stok", "cari"]) for (const s of ((y[t] || {}).satirlar || [])) s.id = `${s.id}-${ek}`; return y; };

async function istemci(db, { eposta = "ali@atolye.local", surum = process.env.ISTEMCI_SURUM || "1.744.256" } = {}) {
  const c = new Client({ host: "localhost", database: db, user: "inc_istemci" }); await c.connect();
  c.basla = async () => {
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: eposta, sub: "00000000-0000-0000-0000-000000000001" })]);
    await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify(surum ? { "x-atolye-surum": surum } : {})]);
    await c.query("set local role authenticated");
    const kim = (await c.query("select current_user u, (select rolsuper from pg_roles where rolname = current_user) su")).rows[0];
    if (kim.u !== "authenticated" || kim.su) throw new Error(`yetki ortamı yanlış: ${JSON.stringify(kim)}`);
  };
  c.rpc = async (ad, p, { acik = false } = {}) => {
    await c.basla();
    try { const r = (await c.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r; if (!acik) await c.query("commit"); return r; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 170) }; }
  };
  c.rest = async (sql, prm = [], { acik = false } = {}) => {
    await c.basla();
    try { const r = await c.query(sql, prm); if (!acik) await c.query("commit"); return { n: r.rowCount }; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 170) }; }
  };
  return c;
}
async function gozcu(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }
const durum = async (g) => (await g.query(`select
    (select tuketilen::float from public.stok_rezervasyonlari where id = $1) tuk,
    (select miktar::float from public.stok_rezervasyonlari where id = $1) miktar,
    (select count(*)::int from public.stk_fis where tur = 'Üretim' and not iptal) fis,
    (select coalesce(sum(h.miktar), 0)::float from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id and not f.iptal where h.urun_id = 'zc-deri') deri,
    (select coalesce(string_agg(yon || ':' || artis::float || (case when geri_alindi then '↺' else '' end), ',' order by id), '') from public.rez_tuketim_iz) iz`, [REZ])).rows[0];
// Başka cihazın gördüğü: rezervasyonun kalan ihtiyacı (miktar − tüketilen) ve ZC Deri serbest stoğu (fiziksel − açık rezervasyon)
const baskaCihaz = async (db) => { const c = await istemci(db, { eposta: "ayse@atolye.local" }); await c.basla();
  const r = (await c.query(`select (r.miktar - r.tuketilen)::float kalan_ihtiyac,
      ((select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = 'zc-deri') - greatest(r.miktar - r.tuketilen, 0))::float serbest
      from public.stok_rezervasyonlari r where r.id = $1`, [REZ])).rows[0];
  await c.query("rollback"); await c.end(); return r; };

(async () => {
  psql("postgres", `do $$ begin if not exists (select 1 from pg_roles where rolname = 'inc_istemci') then create role inc_istemci login noinherit; end if; end $$; grant authenticated to inc_istemci;`);
  const kurulu = psql(TABAN, "select to_regprocedure('public.fis_kes_rez(jsonb)') is not null and (select rez_tuketim_kurulum is not null from public.stk_ayar where id = 'tekil')");
  console.log(`rez-tuketim-sina · şablon ${TABAN} · 178 kurulu ${kurulu === "t" ? "EVET" : "HAYIR"} · kapı ${psql(TABAN, "select min_istemci_surum from public.stk_ayar where id = 'tekil'")}`);
  console.log(`  yük: ${P0.fis.tur} ${P0.fis.onek} · stok ${JSON.stringify(P0.stok.satirlar.map((s) => [s.urunId, s.miktar, s.ek.uretimFisAdi]))} · rez ${JSON.stringify(P0.rez)}`);

  console.log("\n■ T1 normal teslim (elle verilen 3 m ilk teslimde) + T2 aynı istek ikinci kez (yanıt kaybı)");
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const o = await durum(g); k_("T1 önce: tüketilen 0, ÜRT fiş 0", [o.tuk, o.fis], [0, 0]);
    const r1 = await A.rpc("fis_kes_rez", P0);
    k_("T1 fiş + rezervasyon tek işlemde: rezSunucu, dönen satır tüketilen 3", [r1.rezSunucu, (r1.rez || []).map((x) => Number(x.tuketilen))], [true, [3]]);
    const d1 = await durum(g); k_("T1 sunucu: tüketilen 3, 1 fiş, deri −3, iz kes:3", [d1.tuk, d1.fis, d1.deri, d1.iz], [3, 1, 17, "kes:3"]);
    k_("T1 başka cihaz (fiş yanıtı hiç okunmasa da): kalan ihtiyaç 0, serbest 17", await baskaCihaz(db), { kalan_ihtiyac: 0, serbest: 17 });
    const r2 = await A.rpc("fis_kes_rez", P0);
    k_("T2 aynı istek: zatenVar + rezZatenUygulandi, aynı fiş", [r2.zatenVar, r2.rezZatenUygulandi, r2.fisNo === r1.fisNo], [true, true, true]);
    const d2 = await durum(g); k_("T2 ikinci tüketim YOK: tüketilen 3, 1 fiş, iz tek", [d2.tuk, d2.fis, d2.iz], [3, 1, "kes:3"]);
    // Eski istemcinin (1.744.229) açılış defterindeki geç yazma — aynı fişe tamamlama — iz var → uygulanmaz
    const r3 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T2b aynı fişe geç tamamlama: zatenUygulandi, tüketilen 3", [r3.zatenUygulandi, (await durum(g)).tuk], [true, 3]);
    // T3 iptal (geri alma): tetikleyici uygulanan kadar geri alır; ikinci iptal ikinci geri alma yapmaz
    const ip = await A.rpc("fis_iptal_rez", { fisler: [r1.fisNo], sebep: "sınama" });
    k_("T3 iptal: rezSunucu, dönen satır tüketilen 0", [ip.rezSunucu, (ip.rez || []).map((x) => Number(x.tuketilen))], [true, [0]]);
    const d3 = await durum(g); k_("T3 sunucu: tüketilen 0, ÜRT fiş 0, deri 20, iz kes↺ + iptal −3", [d3.tuk, d3.fis, d3.deri, d3.iz], [0, 0, 20, "kes:3↺,iptal:-3"]);
    k_("T3 başka cihaz: kalan ihtiyaç 3, serbest 17", await baskaCihaz(db), { kalan_ihtiyac: 3, serbest: 17 });
    const ip2 = await A.rpc("fis_iptal_rez", { fisler: [r1.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: 0 }] });
    const d4 = await durum(g); k_("T3b ikinci iptal (istemci farkıyla): ikinci geri alma yok, tüketilen 0, iz aynı", [ip2.rezEskiUygulandi, d4.tuk, d4.iz], [false, 0, "kes:3↺,iptal:-3"]);
    const r4 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T3c iptal edilmiş fişe geç tamamlama: iptal, tüketilen 0", [r4.iptal, (await durum(g)).tuk], [true, 0]);
    await A.end(); await g.end(); sil(db); }

  console.log("\n■ T4 kısmi / aşan / başka cihaz arada düşmüş");
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const p = kopya(P0); p.rez = [{ id: REZ, once: 0, sonra: 2 }];
    const r = await A.rpc("fis_kes_rez", p);
    k_("T4a kısmi (fişte 3 m, rezervasyondan 2): kabul, tüketilen 2", [!!r.fisNo, (await durum(g)).tuk], [true, 2]);
    await A.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    psql(db, `update public.stok_rezervasyonlari set miktar = 2 where id = '${REZ}'`);   // rezervasyon tüketimden küçük
    const p = kopya(P0); p.rez = [{ id: REZ, once: 0, sonra: 2 }];
    const r = await A.rpc("fis_kes_rez", p); const d = await durum(g);
    k_("T4b rezervasyonu aşan tüketim (3 m çıkış, rezervasyon 2): fiş kesildi, tüketilen 2 (aşan 1 m rezervasyonsuz), deri −3", [!!r.fisNo, d.tuk, d.deri], [true, 2, 17]);
    await A.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    psql(db, `update public.stok_rezervasyonlari set miktar = 2 where id = '${REZ}'`);
    const p = kopya(P0); p.rez = [{ id: REZ, once: 0, sonra: 3 }];   // bayat ekran: rezervasyonu 3 sanıyor
    const r = await A.rpc("fis_kes_rez", p); const d = await durum(g);
    k_("T4c istemci rezervasyondan fazlasını sanıyor (sonra 3, miktar 2): kırpılır → 2, iz kes:2", [!!r.fisNo, d.tuk, d.iz], [true, 2, "kes:2"]);
    await A.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    psql(db, `update public.stok_rezervasyonlari set miktar = 5, tuketilen = 1 where id = '${REZ}'`);   // başka cihaz arada 1 düştü
    const r = await A.rpc("fis_kes_rez", P0); const d = await durum(g);
    k_("T4d arada başka cihaz 1 düştü (once 0 ≠ güncel 1): fark eklenir → 4, iz kes:3", [!!r.fisNo, d.tuk, d.iz], [true, 4, "kes:3"]);
    await A.rpc("fis_iptal_rez", { fisler: [r.fisNo], sebep: "sınama" });
    k_("T4e iptal yalnız bu fişin uyguladığını geri alır → 1 (başka cihazın 1'i kalır)", (await durum(g)).tuk, 1);
    await A.end(); await g.end(); sil(db); }

  console.log("\n■ T5 doğrulama — her retten sonra HİÇBİR ŞEY yazılmamış olmalı (fiş dahil)");
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db); const o = await durum(g);
    const dene = async (ad, p, kod, hazirla = null, geri = null) => { if (hazirla) psql(db, hazirla); const r = await A.rpc("fis_kes_rez", p);
      const d = await durum(g); k_(`${ad} → ${kod}, değişiklik yok`, [r.hata || "geçti", d.fis, d.tuk, d.deri, d.iz], [kod, o.fis, o.tuk, o.deri, o.iz]);
      if (r.hata !== kod) not(JSON.stringify(r)); if (geri) psql(db, geri); };
    const ys = (rez, ek = {}) => Object.assign(yeniIstek(P0, `v${++sayac}`), { rez }, ek);
    await dene("T5a fişin satırlarını aşan tüketim (sonra 4, fişte 3)", ys([{ id: REZ, once: 0, sonra: 4 }]), "KR148");
    await dene("T5b başka siparişin rezervasyonu", ys(P0.rez), "KR147", `insert into public.siparisler (id, siparis_no, tip) values ('sp-baska', 'SAT-9002', 'Satış') on conflict do nothing; update public.stok_rezervasyonlari set siparis_id = 'sp-baska' where id = '${REZ}'`, `update public.stok_rezervasyonlari set siparis_id = 'sp-inc-1' where id = '${REZ}'`);
    await dene("T5c başka ürünün rezervasyonu (fişte satırı yok)", ys(P0.rez), "KR148", `update public.stok_rezervasyonlari set urun_id = 'ekr-bot' where id = '${REZ}'`, `update public.stok_rezervasyonlari set urun_id = 'zc-deri' where id = '${REZ}'`);
    await dene("T5d başka rengin rezervasyonu", ys(P0.rez), "KR148", `update public.stok_rezervasyonlari set renk_id = 'r-vizon' where id = '${REZ}'`, `update public.stok_rezervasyonlari set renk_id = 'r-siyah' where id = '${REZ}'`);
    await dene("T5e sunucuda olmayan rezervasyon", ys([{ id: "srez-yok", once: 0, sonra: 1 }]), "KR149");
    await dene("T5f eksi değer", ys([{ id: REZ, once: -1, sonra: 2 }]), "KR146");
    await dene("T5g 7 ondalık", ys([{ id: REZ, once: 0, sonra: 1.0000001 }]), "KR146");
    await dene("T5h aynı kimlik iki kez", ys([{ id: REZ, once: 0, sonra: 1 }, { id: REZ, once: 1, sonra: 2 }]), "KR146");
    await dene("T5i sayı yerine metin", ys([{ id: REZ, once: "0", sonra: "3" }]), "KR146");
    await dene("T5j önceki fiş başka emrin (açılış sayımı)", ys(P0.rez, { rezFisler: ["f-zc-acilis"] }), "KR147");
    await dene("T5k emrin sipariş bağı yok (stok emri)", ys(P0.rez), "KR147", `update public.uretim set rezervasyon_siparis_id = null where id = '${P0.fis.uretimId}'`, `update public.uretim set rezervasyon_siparis_id = 'sp-inc-1' where id = '${P0.fis.uretimId}'`);
    await A.end(); await g.end(); sil(db); }

  console.log("\n■ T6 koruma — uygulamanın (REST) tuketilen yazması: eski istemci kapıda, yeni istemcinin yeniden gönderdiği eski yazma etkisiz");
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const r = await A.rpc("fis_kes_rez", P0);
    const eski = await istemci(db, { surum: "1.744.229" });
    const e1 = await eski.rest(`update public.stok_rezervasyonlari set tuketilen = 6 where id = $1`, [REZ]);
    k_("T6a eski istemci (1.744.229) sonradan tüketim yazar → AT001, tüketilen 3", [e1.hata, (await durum(g)).tuk], ["AT001", 3]);
    const bas = await istemci(db, { surum: null });
    const e2 = await bas.rest(`update public.stok_rezervasyonlari set tuketilen = 6 where id = $1`, [REZ]);
    k_("T6b sürüm başlıksız yazma → AT001", e2.hata, "AT001");
    const e3 = await A.rest(`update public.stok_rezervasyonlari set tuketilen = 6, surum = surum + 1 where id = $1`, [REZ]);
    k_("T6c yeni istemcinin bekleyen eski yazması (güncel sürüm başlıklı REST): satır güncellenir ama tüketilen 3 kalır", [e3.n, (await durum(g)).tuk], [1, 3]);
    const e4 = await A.rest(`update public.stok_rezervasyonlari set miktar = 4 where id = $1`, [REZ]);
    k_("T6d başka alan (miktar — planlama) serbest: 4", [e4.n, (await durum(g)).miktar], [1, 4]);
    // 178'in koruması yalnız UPDATE'te (tuketilen değişikliği); ekleme 178'den geçer. Üretim rezervasyonunun eklenmesini 174 (KR139) zaten
    // yalnız planlama işlemine bırakıyor — o kural burada değişmedi, aynen görünmeli.
    const e5 = await A.rest(`insert into public.stok_rezervasyonlari (id, siparis_id, urun_id, miktar, tuketilen, uretim_no) values ('srez-yeni', 'sp-inc-1', 'zc-deri', 2, 0, '10001')`);
    const olay = psql(db, "select string_agg(case when tgtype & 4 > 0 then 'INSERT ' else '' end || case when tgtype & 16 > 0 then 'UPDATE' else '' end, ',') from pg_trigger where tgname = 'rez_tuketilen_koru'");
    k_("T6e 178 koruması yalnız UPDATE'te; yeni üretim rezervasyonu 174 kuralıyla (KR139) — değişmedi", [olay, e5.hata], ["UPDATE", "KR139"]);
    psql(db, `update public.stok_rezervasyonlari set tuketilen = 0 where id = '${REZ}'`);
    k_("T6f yönetici (SQL Editor, JWT yok) düzeltebilir: 0", (await durum(g)).tuk, 0);
    void r; await A.end(); await eski.end(); await bas.end(); await g.end(); sil(db); }

  console.log("\n■ T7 bu paketten ÖNCE kesilmiş fiş (1.744.229 yolu: fis_kes + ayrı yazma) — geç tamamlama ve iptal");
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const p = kopya(P0); delete p.rez; delete p.rezFisler;
    const r = await A.rpc("fis_kes", p);   // rezervasyon yazması "kayboldu" (tarayıcı kapandı)
    k_("T7a eski yol fişi: fiş var, tüketilen 0 (yazma kayıp)", [!!r.fisNo, (await durum(g)).tuk], [true, 0]);
    k_("T7a başka cihaz (önce): kalan ihtiyaç 3 — sorunun kendisi", (await baskaCihaz(db)).kalan_ihtiyac, 3);
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T7b açılış defterinden geç tamamlama: uygulanır → 3, iz kes:3", [Number(((t1.rez || [])[0] || {}).tuketilen), (await durum(g)).iz], [3, "kes:3"]);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T7c ikinci geç tamamlama: zatenUygulandi, 3", [t2.zatenUygulandi, (await durum(g)).tuk], [true, 3]);
    k_("T7d olmayan istek: fisYok", (await A.rpc("rez_tuketim_tamamla", { istek: "yok-1", rez: P0.rez })).fisYok, true);
    const t3 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: [{ id: REZ, once: 3, sonra: 9 }] });
    k_("T7e geç tamamlamada da miktar denetimi (fişte 3) → zatenUygulandi önce gelir (iz var)", t3.zatenUygulandi, true);
    await A.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const p = kopya(P0); delete p.rez; delete p.rezFisler;
    const r = await A.rpc("fis_kes", p);
    psql(db, `update public.stok_rezervasyonlari set tuketilen = 3 where id = '${REZ}'`);   // eski yolun ayrı yazması (178 öncesi) gitmiş
    const ip = await A.rpc("fis_iptal_rez", { fisler: [r.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: 0 }] });
    k_("T7f izi olmayan eski fişin iptali: istemci farkı fişin satırıyla doğrulanıp uygulanır → 0 (iptal_eski)", [ip.rezEskiUygulandi, (await durum(g)).tuk, (await durum(g)).iz], [true, 0, "iptal_eski:-3"]);
    const ip2 = await A.rpc("fis_iptal_rez", { fisler: [r.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: 0 }] });
    k_("T7g aynı iptal ikinci kez: zaten iptal, fark uygulanmaz", [ip2.rezEskiUygulandi, (await durum(g)).tuk], [false, 0]);
    await A.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const p = kopya(P0); delete p.rez; delete p.rezFisler;
    const r = await A.rpc("fis_kes", p);
    psql(db, `update public.stok_rezervasyonlari set tuketilen = 3 where id = '${REZ}'`);
    const ip = await A.rpc("fis_iptal_rez", { fisler: [r.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: -1 }] });
    k_("T7h eski fiş iptalinde bozuk fark → KR146, fiş iptal EDİLMEDİ, tüketilen 3", [ip.hata, (await durum(g)).fis, (await durum(g)).tuk], ["KR146", 1, 3]);
    const ip3 = await A.rpc("fis_iptal_rez", { fisler: [r.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: 0 }, { id: "srez-yok", once: 1, sonra: 0 }] });
    k_("T7i eski fiş iptalinde olmayan rezervasyon → KR149, fiş iptal EDİLMEDİ", [ip3.hata, (await durum(g)).fis], ["KR149", 1]);
    await A.end(); await g.end(); sil(db); }

  console.log("\n■ T8 eşzamanlılık");
  { const db = yeniDb(); const A = await istemci(db), B = await istemci(db), g = await gozcu(db);
    const ra = await A.rpc("fis_kes_rez", P0, { acik: true });
    const sB = B.rest(`update public.stok_rezervasyonlari set tuketilen = 1, surum = surum + 1 where id = $1`, [REZ]);   // başka cihazın bekleyen eski yazması
    await new Promise((r) => setTimeout(r, 800)); await A.query("commit"); const rb = await sB;
    k_("T8a fiş işlemi açıkken başka cihazın REST tüketim yazması: bekler, sonra etkisiz → 3", [!!ra.fisNo, rb.n, (await durum(g)).tuk], [true, 1, 3]);
    await A.end(); await B.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db), B = await istemci(db), g = await gozcu(db);
    const ra = await A.rpc("fis_kes_rez", P0, { acik: true });
    const sB = B.rpc("fis_kes_rez", P0);   // aynı istek ikinci cihazdan / ikinci sekmeden (yanıt kaybı yeniden denemesi) aynı anda
    await new Promise((r) => setTimeout(r, 800)); await A.query("commit"); const rb = await sB; const d = await durum(g);
    k_("T8b aynı istek eşzamanlı: ikincisi bekler → zatenVar; tek fiş, tüketilen 3, iz tek", [!!ra.fisNo, rb.zatenVar, d.fis, d.tuk, d.iz], [true, true, 1, 3, "kes:3"]);
    await A.end(); await B.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db), B = await istemci(db), g = await gozcu(db);
    const ra = await A.rpc("fis_kes_rez", P0);
    const sa = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "sınama" }, { acik: true });
    const sB = B.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    await new Promise((r) => setTimeout(r, 800)); await A.query("commit"); const rb = await sB; const d = await durum(g);
    k_("T8c iptal işlemi açıkken geç tamamlama: bekler, sonra iptal görür; tüketilen 0", [!!sa.fisler, rb.iptal || rb.zatenUygulandi || rb, d.tuk], [true, true, 0]);
    await A.end(); await B.end(); await g.end(); sil(db); }

  console.log("\n■ T9 1.744.247 geçiş yolu — fiş 178'siz kesildi (oturumdaki eski bilgi / paket arada kuruldu), tüketim tamamla ile");
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const p = kopya(P0); delete p.rez; delete p.rezFisler;
    await A.rpc("fis_kes", p);
    psql(db, `update public.stok_rezervasyonlari set tuketilen = 3 where id = '${REZ}'`);   // REST yazması 178'den ÖNCE inmişti
    const t = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T9a güncel değer zaten 'sonra' (3): satır atlanır, tüketilen 3 kalır (6 olmaz — çift tüketim yok), iz yok", [t.atlanan, (await durum(g)).tuk, (await durum(g)).iz], [1, 3, ""]);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T9b aynı tamamla yeniden (yanıt kaybı): yine atlanır, 3", [t2.atlanan, (await durum(g)).tuk], [1, 3]);
    await A.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const p = kopya(P0); delete p.rez; delete p.rezFisler;
    await A.rpc("fis_kes", p);
    psql(db, `update public.stok_rezervasyonlari set tuketilen = 1 where id = '${REZ}'`);   // başka cihaz arada 1 tüketti (0 → 1)
    const t = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T9c güncel değer ne 'önce' ne 'sonra' (başka cihaz 1 tüketti): fark eklenir, miktarla (3) kırpılır → 3, iz kes:2 (atlanmaz)", [t.atlanan, (await durum(g)).tuk, (await durum(g)).iz], [0, 3, "kes:2"]);
    await A.end(); await g.end(); sil(db); }
  // İş vermenin iki fişi: ilk fiş (ara proses) deriyi çıkarır, son fiş (aynı emir) deri satırı taşımaz — rezervasyon farkı son fişin
  // isteğiyle gelir, kapasite ilk fişte (080 `rezFisler`).
  const ikiFis = async (A, ek) => { const pa = kopya(P0); delete pa.rez; delete pa.rezFisler;
    // son fiş başka adım (Saya) — aynı adımı iki fişe yazmayı sunucu (KR032) zaten durdurur
    let pb = yeniIstek(pa, ek); delete pb.alt; pb.stok.satirlar = pb.stok.satirlar.filter((x) => x.urunId !== "zc-deri");
    pb = JSON.parse(JSON.stringify(pb).split('"10001-Üretim').join('"10001-Saya'));
    const ra = await A.rpc("fis_kes", pa), rb = await A.rpc("fis_kes", pb); return { pa, pb, ra, rb }; };
  { const db = yeniDb(); const A = await istemci(db), g = await gozcu(db);
    const { pa, pb, ra, rb } = await ikiFis(A, "b");
    k_("T9d hazırlık: iki fiş (ilki deri 3 çıkarır, ikincisi deri satırsız)", [!!ra.fisNo, !!rb.fisNo, (await durum(g)).fis], [true, true, 2]);
    const t0 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez });
    k_("T9d yalnız son fişle: son fişte deri satırı yok → KR148, hiçbir şey yazılmaz", [t0.hata, (await durum(g)).tuk], ["KR148", 0]);
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez, rezFisler: [ra.fisNo] });
    k_("T9e rezFisler ile (ilk fiş + son fiş): 3, iz ilk fişte", [Number(((t1.rez || [])[0] || {}).tuketilen), (await durum(g)).tuk, (await durum(g)).iz], [3, 3, "kes:3"]);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: pa.istek, rez: P0.rez });
    k_("T9f ilk fişin isteğiyle geç tamamlama: zatenUygulandi (izi var), 3", [t2.zatenUygulandi, (await durum(g)).tuk], [true, 3]);
    const t3 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez, rezFisler: [ra.fisNo] });
    k_("T9g aynı rezFisler'li tamamla yeniden (yanıt kaybı): zatenUygulandi, 3", [t3.zatenUygulandi, (await durum(g)).tuk], [true, 3]);
    await A.end(); await g.end(); sil(db); }
  { const db = yeniDb(); const A = await istemci(db);
    const pa = kopya(P0); delete pa.rez; delete pa.rezFisler;
    const { pb, ra } = await ikiFis(A, "c"); void pa;
    const t = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez, rezFisler: ["fis-yok", ra.fisNo] });
    k_("T9h rezFisler'de olmayan fiş (izsiz durumda): KR147, hiçbir şey yazılmaz", t.hata, "KR147");
    await A.end(); sil(db); }

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
