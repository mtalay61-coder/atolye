#!/usr/bin/env node
// 206 — SUNUCU REZERVASYON HESABI: GERÇEK RPC İLE YARIŞ VE ÇİFT ETKİ SINAMASI (10 Aralık).
// Kullanıcı: "Teslim ile önceki teslimi geri alma yarışını iki sırayla dene. İptal yolu da aynı kilit düzenine uysun; kilitlenme veya
// kayıp güncelleme olmasın. Fişten sonra ayrıca rezervasyon yazan yolun çift etki üretmediğini de doğrula."
// Ortam rez-tuketim-sina.js ile aynı: LOGIN inc_istemci → SET LOCAL ROLE authenticated + JWT + x-atolye-surum (PostgREST'in kurduğu).
// Yük GERÇEK (yuk-rez-178.json: S3 kısmi teslim, ZC Deri −3, rezervasyon 3 m). Şablonlar (S2 anlık görüntüsü, iş verildi teslim yok,
// rezervasyon 3 m tüketilen 0, kurulum damgası DOLU, kapı 1.744.485):
//   r205_s2 — 205 gövdeleri (karşılaştırma) · r206_s2 — yeni 206 · r206_nolock — 206, rez_sunucu_hesap'taki FOR UPDATE SÖKÜLMÜŞ
//   (üretim kilidi duruyor) · r206_kilitsiz — İKİ kilit de sökülmüş: rez_sunucu_hesap FOR UPDATE yok, fis_iptal_rez 178 gövdesi (üretim
//   kilidi yok), tetikleyicide üretim kilidi yok (karşı-olgu: kayıp güncelleme bu kilitler olmadan gerçekten oluşuyor mu).
// 205 notu: A'nın yükündeki rezervasyon farkı (once 3 → sonra 3) 206'ya göre yazıldı; 205 istemci farkını doğruladığı için bu yükü
// sıraya göre KR160 ile reddeder (atomik ret, veri hatası değil). 205 satırları yalnız KİLİTLENME karşılaştırması için.
// Koşu: KOPRU_PG=…/pg node sunucu-206-yaris-rpc.js [şablon…]
const { execFileSync } = require("child_process");
const path = require("path");
const { Client } = require(process.env.KOPRU_PG || "pg");
const P0 = require(path.join(__dirname, "..", "..", "yuk-rez-178.json"));
const REZ = P0.rez[0].id;
const SURUM = "1.744.485";
let gecen = 0, kalan = 0, sayac = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const gor = (ad, g) => console.log(`  · ${ad}: ${JSON.stringify(g)}`);
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const yeniDb = (taban) => { const ad = `y206_${process.pid}_${++sayac}`;
  psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${taban};`); return ad; };
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
const kopya = (x) => JSON.parse(JSON.stringify(x));
const yeniIstek = (p, ek) => { const y = kopya(p); y.istek = `${p.istek}-${ek}`;
  for (const t of ["stok", "cari"]) for (const s of ((y[t] || {}).satirlar || [])) s.id = `${s.id}-${ek}`; return y; };
// A = AYNI İŞİN KALAN 2 ÇİFTİNİN İKİNCİ KISMİ TESLİMİ (atama-mxbwennj-86a4, fiş adı 10001-Üretim-2 — 079 uretimAtamaEki: iki atamanın
// ikincisi → "-2"). Yük P0'dan TÜRETİLDİ (kaydedilmiş istemci yükü değil): reçete 0,5 m/çift × 2 = 1 m ZC Deri çıkışı, 2 çift giriş,
// 2 çift giriş, 2 × 5 ₺ işçilik, usta artan 0,5 m ZC Deri'yi İADE ediyor ("-İade" satırı, iadeli teslim). Elle verilen 3 m ilk teslimde
// düşüldüğü için kalan teslimde tüketim satırı YOK (sunucu KR093 ile reddeder — denendi); iade satırı ise aynı rezervasyon satırına
// dokunur (206 rez_sunucu_hesap iade yolunu aynı satırda kilitler) — yarış ancak böyle ölçülebilir.
const ikinciTeslim = (ek) => { const y = kopya(P0); const fa = "10001-Üretim-2"; y.istek = `${P0.istek}-${ek}`;
  const at = y.alt.uretim_atamalari.satirlar[1];
  Object.assign(at, { tamamlandi_mi: true, tamamlanma_tarihi: "2026-12-06T14:10:00.000Z", sonuc: { saglam: { 40: 2 }, tamir: [], hurda: [] } });
  y.alt.uretim_atamalari.satirlar = [at];
  const [sd, sb] = y.stok.satirlar;
  Object.assign(sd, { id: `hrk-deri-${ek}`, miktar: 0.5, receteSatirId: null, receteUrunId: null, receteMiktar: null, receteProses: null });
  sd.ek = { uretimFisAdi: `${fa}-İade` };
  Object.assign(sb, { id: `hrk-bot-${ek}`, miktar: 2 }); sb.ek = Object.assign({}, sb.ek, { uretimFisAdi: `${fa}-Giriş` });
  const c = y.cari.satirlar[0]; Object.assign(c, { id: `hrk-car-${ek}`, tutar: 10, aciklama: "Üretim işçilik ücreti — İnceleme Bot · 2 adet × 5 ₺" });
  c.ek = Object.assign({}, c.ek, { uretimFisAdi: `${fa}-İşçilik`, miktar: 2 });
  Object.assign(y.fis, { tutar: 10, ek: Object.assign({}, y.fis.ek, { uretimFisAdi: fa }) });
  y.fis.kalemler = [Object.assign({}, y.fis.kalemler[0], { miktar: 0.5, hareketId: sd.id, uretimFisAdi: `${fa}-İade` }),
    Object.assign({}, y.fis.kalemler[1], { miktar: 2, hareketId: sb.id, uretimFisAdi: `${fa}-Giriş` })];
  y.rez = [{ id: REZ, once: 3, sonra: 3 }]; y.rezFisler = []; return y; };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

async function istemci(db) {
  const c = new Client({ host: "localhost", database: db, user: "inc_istemci" }); await c.connect();
  c.basla = async () => {
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: "ali@atolye.local", sub: "00000000-0000-0000-0000-000000000001" })]);
    await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
  };
  // acik: işlem açık kalır (kilitler tutulur); commit ayrıca. Hata → rollback + {hata}.
  c.rpc = async (ad, p, { acik = false } = {}) => {
    await c.basla();
    try { const r = (await c.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r; if (!acik) await c.query("commit"); return r; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 200) }; }
  };
  c.rest = async (sql, prm = []) => {
    await c.basla();
    try { const r = await c.query(sql, prm); await c.query("commit"); return { n: r.rowCount }; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 200) }; }
  };
  // commit'in kendisi de hata verebilir (ertelenmiş kısıt tetikleyicisi commit anında koşar)
  c.bitir = async () => { try { await c.query("commit"); return "commit"; } catch (e) { await c.query("rollback").catch(() => {}); return `hata ${e.code}`; } };
  return c;
}
async function gozcu(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }
const durum = async (g) => (await g.query(`select
    (select tuketilen::float from public.stok_rezervasyonlari where id = $1) tuk,
    (select count(*)::int from public.stk_fis where tur = 'Üretim' and not iptal) fis,
    (select coalesce(sum(h.miktar), 0)::float from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id and not f.iptal where h.urun_id = 'zc-deri') deri,
    (select coalesce(sum(artis), 0)::float from public.rez_tuketim_iz where rez_id = $1) izt,
    (select coalesce(string_agg(yon || ':' || artis::float || (case when geri_alindi then '↺' else '' end), ',' order by id), '') from public.rez_tuketim_iz) iz`, [REZ])).rows[0];
// Bekleyen (kilit sırasında duran) oturum var mı — "uyudu, sonra çalıştı" değil, gerçekten kilitte beklediğini kanıtlar
const kilitte = async (g, db) => Number((await g.query(`select count(*) from pg_stat_activity where datname = $1 and wait_event_type = 'Lock'`, [db])).rows[0].count);
const kilitBekle = async (g, db) => { for (let i = 0; i < 50; i += 1) { if (await kilitte(g, db)) return true; await bekle(40); } return false; };

async function yaris(taban, sira) {
  // Teslim1 işlenmiş; sonra A = yeni teslim (aynı iş, aynı yük, yeni istek) ile B = teslim1'in iptali yarışır.
  const db = yeniDb(taban); const A = await istemci(db), B = await istemci(db), g = await gozcu(db);
  const t1 = await A.rpc("fis_kes_rez", P0);
  const d0 = await durum(g);
  const pA = ikinciTeslim(`y${sayac}`);
  const pB = { fisler: [t1.fisNo], sebep: "yarış" };
  let ra, rb, beklediMi, sonA, sonB;
  if (sira === "A-once") {
    ra = await A.rpc("fis_kes_rez", pA, { acik: true });
    const sB = B.rpc("fis_iptal_rez", pB);
    beklediMi = await kilitBekle(g, db);
    sonA = await A.bitir(); rb = await sB; sonB = rb.hata ? `hata ${rb.hata}` : "commit";
  } else {
    rb = await B.rpc("fis_iptal_rez", pB, { acik: true });
    const sA = A.rpc("fis_kes_rez", pA);
    beklediMi = await kilitBekle(g, db);
    sonB = await B.bitir(); ra = await sA; sonA = ra.hata ? `hata ${ra.hata}` : "commit";
  }
  const d = await durum(g);
  await A.end(); await B.end(); await g.end(); sil(db);
  return { t1: !!t1.fisNo, d0, ra: ra.hata ? ra : { fis: !!ra.fisNo }, rb: rb.hata ? rb : { ok: !!rb.fisler }, beklediMi, sonA, sonB, d };
}
// Sıralı başvuru: aynı iki işlem kilitsiz, art arda
async function sirali(taban, sira) {
  const db = yeniDb(taban); const A = await istemci(db), g = await gozcu(db);
  const t1 = await A.rpc("fis_kes_rez", P0);
  const pA = ikinciTeslim(`s${sayac}`), pB = { fisler: [t1.fisNo], sebep: "sıralı" };
  const r = sira === "A-B" ? [await A.rpc("fis_kes_rez", pA), await A.rpc("fis_iptal_rez", pB)]
    : [await A.rpc("fis_iptal_rez", pB), await A.rpc("fis_kes_rez", pA)];
  for (const x of r) if (x.hata) console.log(`    · sıralı ${sira} hata ${x.hata} ${x.ileti}`);
  const d = await durum(g); await A.end(); await g.end(); sil(db); return d;
}

async function bolumYaris(taban) {
  console.log(`\n■ YARIŞ · şablon ${taban}`);
  const refAB = await sirali(taban, "A-B"), refBA = await sirali(taban, "B-A");
  gor("sıralı başvuru A(yeni teslim)→B(teslim1 iptal)", refAB);
  gor("sıralı başvuru B(teslim1 iptal)→A(yeni teslim)", refBA);
  for (const [sira, ref] of [["A-once", refAB], ["B-once", refBA]]) {
    const r = await yaris(taban, sira);
    gor(`${sira} ayrıntı`, { t1: r.t1, once: r.d0, ra: r.ra, rb: r.rb, sonA: r.sonA, sonB: r.sonB });
    k_(`${sira}: ikinci işlem kilitte BEKLEDİ`, r.beklediMi, true);
    k_(`${sira}: iki işlem de commit (kilitlenme / hata yok)`, [r.sonA, r.sonB], ["commit", "commit"]);
    k_(`${sira}: son durum = sıralı başvuru (kayıp güncelleme yok) [tük, fiş, deri]`, [r.d.tuk, r.d.fis, r.d.deri], [ref.tuk, ref.fis, ref.deri]);
    k_(`${sira}: tüketilen = iz toplamı (her artış izli)`, r.d.tuk, r.d.izt);
    gor(`${sira} iz`, r.d.iz);
  }
}

async function bolumStres(taban, n) {
  // Aynı anda başlat (ikisi de hazır bağlantıyla, aynı tik; gönderim sırası denemeden denemeye değişir): kim önce kilidi alırsa. Değişmez: kilitlenme yok, iki commit,
  // son tüketilen ∈ {iki sıralı başvuru} ve = iz toplamı.
  console.log(`\n■ STRES · ${taban} · ${n} deneme, iki işlem aynı anda`);
  const refAB = await sirali(taban, "A-B"), refBA = await sirali(taban, "B-A");
  const say = { kilitlenme: 0, hata: 0, disinda: 0, izUyumsuz: 0, AB: 0, BA: 0 };
  for (let i = 0; i < n; i += 1) {
    const db = yeniDb(taban); const A = await istemci(db), B = await istemci(db), g = await gozcu(db);
    const t1 = await A.rpc("fis_kes_rez", P0);
    const pA = ikinciTeslim(`z${i}`), pB = { fisler: [t1.fisNo], sebep: "stres" };
    // çift denemede teslim, tek denemede iptal ilk gönderilir (ikisi de aynı tikte; hangisinin kilidi önce aldığı sonuçtan okunur)
    const [ra, rb] = i % 2 === 0 ? await Promise.all([A.rpc("fis_kes_rez", pA), B.rpc("fis_iptal_rez", pB)])
      : await Promise.all([B.rpc("fis_iptal_rez", pB), A.rpc("fis_kes_rez", pA)]).then(([y, x]) => [x, y]);
    for (const r of [ra, rb]) if (r.hata) { if (r.hata === "40P01") say.kilitlenme += 1; else { say.hata += 1; console.log(`    · hata ${r.hata} ${r.ileti}`); } }
    const d = await durum(g);
    // iki sıranın son durumu bu yükte aynı (tük 0, 1 fiş, deri 20,5) — hangi sıranın gerçekleştiği iz dizisinden okunur
    const ayni = (r) => d.tuk === r.tuk && d.fis === r.fis && d.deri === r.deri && d.iz === r.iz;
    if (ayni(refAB)) say.AB += 1; else if (ayni(refBA)) say.BA += 1; else { say.disinda += 1; console.log(`    · sıralı başvuru dışı: ${JSON.stringify(d)}`); }
    if (d.tuk !== d.izt) say.izUyumsuz += 1;
    await A.end(); await B.end(); await g.end(); sil(db);
  }
  gor("sonuç sayımı", say);
  k_(`stres ${taban}: kilitlenme 0, başka hata 0, sıralı başvuru dışı 0, iz uyumsuz 0`, [say.kilitlenme, say.hata, say.disinda, say.izUyumsuz], [0, 0, 0, 0]);
}

async function bolumCift(taban) {
  console.log(`\n■ ÇİFT ETKİ · ${taban} — fişten sonra ayrıca rezervasyon yazan yollar`);
  { // Ç1 fis_kes_rez (sunucu hesapladı) → aynı isteğin geç rez_tuketim_tamamla'sı (eski istemcinin açılış defteri)
    const db = yeniDb(taban); const A = await istemci(db), g = await gozcu(db);
    const r1 = await A.rpc("fis_kes_rez", P0); const d1 = await durum(g);
    const t = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez }); const d2 = await durum(g);
    gor("Ç1 tamamla yanıtı", t);
    k_("Ç1 fis_kes_rez sonrası geç tamamla: tüketilen değişmez, iz değişmez", [d1.tuk, d2.tuk, d2.iz === d1.iz], [3, 3, true]);
    // Ç2 aynı fişin istemci farkı farklı geliyor (bayat ekran: once 0 sonra 3 değil, once 3 sonra 6)
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: [{ id: REZ, once: 3, sonra: 6 }] }); const d3 = await durum(g);
    gor("Ç2 tamamla yanıtı", t2);
    k_("Ç2 aynı fişe farklı istemci farkı: tüketilen 3 kalır", [d3.tuk, d3.iz === d1.iz], [3, true]);
    // Ç3 REST ile doğrudan tüketilen yazması (bekleyen eski yazma) — rez_tuketilen_koru etkisiz bırakmalı
    const rr = await A.rest(`update public.stok_rezervasyonlari set tuketilen = 6, surum = surum + 1 where id = $1`, [REZ]); const d4 = await durum(g);
    k_("Ç3 REST tuketilen=6 yazması: etkisiz, tüketilen 3", [rr.hata || "geçti", d4.tuk], ["geçti", 3]);
    await A.end(); await g.end(); sil(db); void r1; }
  { // Ç4 düz fis_kes (rezFisler yok; 206'da ertelenmiş tetikleyici hesaplar) → sonra tamamla (eski istemci akışı / 1.744.247 geçiş yolu)
    const db = yeniDb(taban); const A = await istemci(db), g = await gozcu(db);
    const p = kopya(P0); delete p.rez; delete p.rezFisler;
    const r = await A.rpc("fis_kes", p); const d1 = await durum(g);
    const t = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez }); const d2 = await durum(g);
    gor("Ç4 düz fis_kes yanıtı", r.hata ? r : { fis: !!(r.fisNo || r.fis) });
    gor("Ç4 tamamla yanıtı", t);
    gor("Ç4 durum fiş sonrası / tamamla sonrası", [d1, d2]);
    k_("Ç4 düz fis_kes → tamamla: toplam tüketilen 3 (6 değil), iz toplamı = tüketilen", [d2.tuk, d2.izt], [3, 3]);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez }); const d3 = await durum(g);
    k_("Ç4b aynı tamamla yeniden: 3", d3.tuk, 3); void t2;
    await A.end(); await g.end(); sil(db); }
  { // Ç5 iş vermenin iki fişi: ilk fiş (deri çıkışı) düz fis_kes, son fiş fis_kes_rez(rezFisler=[ilk]) — rezervasyon tek kez
    const db = yeniDb(taban); const A = await istemci(db), g = await gozcu(db);
    const pa = kopya(P0); delete pa.rez; delete pa.rezFisler;
    const ra = await A.rpc("fis_kes", pa); const d1 = await durum(g);
    // son fiş başka adım (Saya; rez-tuketim-sina.js ikiFis ile aynı) — aynı adımı iki fişe yazmayı sunucu KR032 ile durdurur
    let pb = yeniIstek(pa, "son"); delete pb.alt; pb.stok.satirlar = pb.stok.satirlar.filter((x) => x.urunId !== "zc-deri");
    pb = JSON.parse(JSON.stringify(pb).split('"10001-Üretim').join('"10001-Saya'));
    pb.fis.kalemler = (pb.fis.kalemler || []).filter((x) => x.urunId !== "zc-deri");
    pb.rez = P0.rez; pb.rezFisler = [ra.fisNo];
    const rb = await A.rpc("fis_kes_rez", pb); const d2 = await durum(g);
    gor("Ç5 son fiş yanıtı", rb.hata ? rb : { fis: !!rb.fisNo, rezSunucu: rb.rezSunucu });
    gor("Ç5 durum ilk fiş sonrası / son fiş sonrası", [d1, d2]);
    k_("Ç5 ilk fiş düz + son fiş rezFisler: tüketilen 3 (6 değil), iz toplamı = tüketilen", [d2.tuk, d2.izt], [3, 3]);
    await A.end(); await g.end(); sil(db); }
}

if (process.env.SONDA) module.exports = { yeniDb, sil, psql, istemci, gozcu, P0, ikinciTeslim };
else (async () => {
  psql("postgres", `do $$ begin if not exists (select 1 from pg_roles where rolname = 'inc_istemci') then create role inc_istemci login noinherit; end if; end $$; grant authenticated to inc_istemci;`);
  const sablonlar = process.argv.slice(2).length ? process.argv.slice(2) : ["r205_s2", "r206_s2", "r206_nolock"];
  for (const t of sablonlar) {
    const md5 = psql(t, `select string_agg(p.proname || '=' || left(md5(pg_get_functiondef(p.oid)), 8), ' ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public' where p.proname in ('fis_kes_rez','rez_fis_iptal_tetik','rez_tuketim_uygula','rez_sunucu_hesap')`);
    const ayar = psql(t, `select min_istemci_surum || ' damga ' || (rez_tuketim_kurulum is not null) from public.stk_ayar where id = 'tekil'`);
    console.log(`\n════ ${t} · ${md5} · kapı ${ayar}`);
    await bolumYaris(t);
    await bolumStres(t, Number(process.env.STRES_N || 20));
    await bolumCift(t);
  }
  console.log(`\nSONUÇ: ${gecen} ✓ / ${kalan} ✗`);
})().catch((e) => { console.error(e); process.exit(1); });
