#!/usr/bin/env node
// 206 ALTINDA 178 SUNUCU TAKIMININ AYRIŞAN DURUMLARI (11 Aralık, #427 son inceleme). `test/inceleme/rez-tuketim-sina.js` 205 şablonunda
// 56/0, 206 şablonunda 34/22. Ayrışan 22 denetimin iki nedeni var ve ikisi de o takımın KURGUSUNDAN:
//   (1) T5b–T5k aynı veritabanında art arda koşuyor; 206'da T5a kabul edildiği için (sunucu istemcinin 4'ünü yok sayıp 3 yazar) sonrakiler
//       KR030'a ("atama zaten teslim") çarpıp hiç ölçülmüyor. Burada her durum KENDİ taze kopyasında.
//   (2) T7f–T7i ve T9a–T9h "178'den ÖNCE kesilmiş, izi olmayan fiş" durumunu 178 şablonunda sade `fis_kes` ile üretiyor. 206'da sade `fis_kes`
//       artık sunucuda hesaplanıp iz alıyor — o durum 206 kurulduktan SONRA oluşamaz. Gerçekte oluşacağı yer: 206 kurulmadan ÖNCE kesilmiş
//       fiş. Burada fiş 205 şablonunda kesilir, ARDINDAN 206 dosyası kurulur, sonra aynı adımlar koşar.
// Ortam rez-tuketim-sina ile aynı: LOGIN inc_istemci → SET LOCAL ROLE authenticated + JWT + x-atolye-surum 1.744.485.
// Koşu: KOPRU_PG=… node test/inceleme/h1-h2-483/sql/sunucu-206-178-takimi.js   (şablonlar r206_s2 = r205_s2 + 206, r205_s2)
const { execFileSync } = require("child_process");
const path = require("path");
const { Client } = require(process.env.KOPRU_PG || "pg");
const T206 = process.env.T206 || "r206_s2", T205 = process.env.T205 || "r205_s2";
const KOK = path.resolve(__dirname, "../../../..");
// 11 Aralık: 206 dosyası KURULMAYACAK (ilk deyimi durur) → öntanımlı kurulum 210; T206 / T205 adları geriye uyum için kaldı
// (210 turunda T206=rzc_210, T205=rzc_178 — canlı 178 gövdeli şablonlar, OKU.md "210").
const UYGULA206 = process.env.UYGULA_DOSYA || path.join(KOK, "stok-v2/guvenlik/210-rez-sunucu-hesap-uygula.sql");
const P0 = require(path.join(KOK, "test/inceleme/yuk-rez-178.json"));
const REZ = P0.rez[0].id;
let gecen = 0, kalan = 0, sayac = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(`    · ${s}`);
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const psqlDosya = (db, f) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db, "-f", f], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const yeniDb = (taban) => { const ad = `rz206t_${process.pid}_${++sayac}`;
  psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${taban};`); return ad; };
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
const kopya = (x) => JSON.parse(JSON.stringify(x));
const yeniIstek = (p, ek) => { const y = kopya(p); y.istek = `${p.istek}-${ek}`;
  for (const t of ["stok", "cari"]) for (const s of ((y[t] || {}).satirlar || [])) s.id = `${s.id}-${ek}`; return y; };
async function istemci(db) {
  const c = new Client({ host: "localhost", database: db, user: "inc_istemci" }); await c.connect();
  c.basla = async () => {
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: "ali@atolye.local", sub: "00000000-0000-0000-0000-000000000001" })]);
    await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
    await c.query("set local role authenticated");
  };
  c.rpc = async (ad, p) => { await c.basla();
    try { const r = (await c.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r; await c.query("commit"); return r; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 170) }; } };
  return c;
}
const durum = async (db) => { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect();
  try { return (await c.query(`select (select tuketilen::float from public.stok_rezervasyonlari where id = $1) tuk,
    (select count(*)::int from public.stk_fis where tur = 'Üretim' and not iptal) fis,
    (select coalesce(sum(h.miktar), 0)::float from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id and not f.iptal where h.urun_id = 'zc-deri') deri,
    (select coalesce(string_agg(yon || ':' || artis::float || (case when geri_alindi then '↺' else '' end), ',' order by id), '') from public.rez_tuketim_iz) iz,
    (select case when to_regclass('public.rez_sunucu_fis') is null then -1 else (xpath('/row/n/text()', query_to_xml('select count(*) n from public.rez_sunucu_fis', false, true, '')))[1]::text::int end) isaret`, [REZ])).rows[0]; } finally { await c.end(); } };
const md5 = (db, imza) => psql(db, `select md5(prosrc) from pg_proc where oid = '${imza}'::regprocedure`);

(async () => {
  psql("postgres", `do $$ begin if not exists (select 1 from pg_roles where rolname = 'inc_istemci') then create role inc_istemci login noinherit; end if; end $$; grant authenticated to inc_istemci;`);
  console.log(`sunucu-206-178-takimi · 206 şablonu ${T206} (uygula ${md5(T206, "public.rez_tuketim_uygula(text[],jsonb,text)")}, fis_iptal_rez ${md5(T206, "public.fis_iptal_rez(jsonb)")}) · 205 şablonu ${T205} (uygula ${md5(T205, "public.rez_tuketim_uygula(text[],jsonb,text)")})`);

  // ── (1) T5: her durum taze kopyada. Ölçüt: ya RET + hiçbir şey yazılmadı, ya KABUL + sunucunun doğru değeri (istemci farkı yok sayıldı).
  console.log("\n■ T5 (206) — her durum kendi kopyasında. Beklenti 206 kuralından: istemci farkı SUNUCUNUN satırlarında (fişte geçen ürünün siparişteki");
  console.log("  stok rezervasyonları) yok sayılır, sunucu hesaplar; o kümenin DIŞINDAKİ satırlara 178 doğrulaması (KR146–KR149) aynen uygulanır.");
  const ys = (rez, ek = {}) => Object.assign(yeniIstek(P0, `t5-${++sayac}`), { rez }, ek);
  const T5 = [
    ["T5a fişi aşan istemci farkı (sonra 4, fişte 3) — sunucunun satırı: fark yok sayılır, sunucu 3", ys([{ id: REZ, once: 0, sonra: 4 }]), null, ["geçti", 1, 3, 17, "kes:3"]],
    ["T5b rezervasyon başka siparişin — kümenin dışında: 178 KR147, değişiklik yok", ys(P0.rez), `insert into public.siparisler (id, siparis_no, tip) values ('sp-baska', 'SAT-9002', 'Satış') on conflict do nothing; update public.stok_rezervasyonlari set siparis_id = 'sp-baska' where id = '${REZ}'`, ["KR147", 0, 0, 20, ""]],
    ["T5c rezervasyon başka ürünün (fişte satırı yok) — kümenin dışında: 178 KR148, değişiklik yok", ys(P0.rez), `update public.stok_rezervasyonlari set urun_id = 'ekr-bot' where id = '${REZ}'`, ["KR148", 0, 0, 20, ""]],
    ["T5d rezervasyon başka rengin (aynı ürün, aynı sipariş) — kümenin içinde: fark yok sayılır; fişin rengi uymadığı için anahtarda çıkış yok → yazma da iz de yok", ys(P0.rez), `update public.stok_rezervasyonlari set renk_id = 'r-vizon' where id = '${REZ}'`, ["geçti", 1, 0, 17, ""]],
    ["T5e sunucuda olmayan rezervasyon — kümenin dışında: 178 KR149, değişiklik yok", ys([{ id: "srez-yok", once: 0, sonra: 1 }]), null, ["KR149", 0, 0, 20, ""]],
    ["T5f eksi değer — biçim doğrulaması", ys([{ id: REZ, once: -1, sonra: 2 }]), null, ["KR146", 0, 0, 20, ""]],
    ["T5g 7 ondalık — biçim doğrulaması", ys([{ id: REZ, once: 0, sonra: 1.0000001 }]), null, ["KR146", 0, 0, 20, ""]],
    ["T5h aynı kimlik iki kez — biçim doğrulaması", ys([{ id: REZ, once: 0, sonra: 1 }, { id: REZ, once: 1, sonra: 2 }]), null, ["KR146", 0, 0, 20, ""]],
    ["T5i sayı yerine metin — biçim doğrulaması", ys([{ id: REZ, once: "0", sonra: "3" }]), null, ["KR146", 0, 0, 20, ""]],
    ["T5j önceki fiş başka emrin (açılış sayımı) — rezFisler doğrulaması: KR147", ys(P0.rez, { rezFisler: ["f-zc-acilis"] }), null, ["KR147", 0, 0, 20, ""]],
    ["T5k emrin sipariş bağı yok (stok emri) — sunucu kümesi boş, satır kümenin dışında: 178 KR147", ys(P0.rez), `update public.uretim set rezervasyon_siparis_id = null where id = '${P0.fis.uretimId}'`, ["KR147", 0, 0, 20, ""]],
  ];
  for (const [ad, p, hazirla, bek] of T5) {
    const db = yeniDb(T206); const A = await istemci(db); if (hazirla) psql(db, hazirla);
    const r = await A.rpc("fis_kes_rez", p); const d = await durum(db);
    k_(ad, [r.hata || "geçti", d.fis, d.tuk, d.deri, d.iz], bek); if (r.hata) not(`${r.hata}: ${r.ileti}`);
    await A.end(); sil(db);
  }

  // ── (2) 206 kurulmadan ÖNCE kesilmiş izsiz fiş (205 şablonu, sade fis_kes), ARDINDAN 206 kurulur. Beklenti: rez-tuketim-sina'nın 178 beklentisi
  //       — 206 bu fişleri yeniden hesaplamaz; geç tamamlama `rez_tuketim_uygula` → sunucu hesabı (güncel kayıtlardan) yapar.
  const oncedenKes = async (hazirla = null, iki = false) => {
    const db = yeniDb(T205); const A = await istemci(db);
    const pa = kopya(P0); delete pa.rez; delete pa.rezFisler;
    const ra = await A.rpc("fis_kes", pa); let pb = null, rb = null;
    if (iki) { pb = yeniIstek(pa, "b"); delete pb.alt; pb.stok.satirlar = pb.stok.satirlar.filter((x) => x.urunId !== "zc-deri");
      pb = JSON.parse(JSON.stringify(pb).split('"10001-Üretim').join('"10001-Saya')); rb = await A.rpc("fis_kes", pb); }
    if (hazirla) psql(db, hazirla);
    const once = await durum(db);
    psqlDosya(db, UYGULA206);
    const kur = md5(db, "public.rez_tuketim_uygula(text[],jsonb,text)");
    return { db, A, pa, pb, ra, rb, once, kur };
  };
  console.log("\n■ 206 kurulmadan ÖNCE kesilmiş izsiz fiş → 206 kurulur → geç tamamlama / iptal (T7, T9 karşılığı)");
  { const { db, A, ra, once, kur } = await oncedenKes();
    // Beklenen kurulu gövde: öntanımlı 210 (2d705c9b…, CR'siz = ham, yerel dosya LF); UYGULA_DOSYA ile başka paket sınanırsa KUR_MD5 verilir.
    k_("hazırlık: önceki gövdede sade fis_kes → fiş var, tüketilen 0, iz yok; paket kuruldu", [!!ra.fisNo, once.tuk, once.iz, kur], [true, 0, "", process.env.KUR_MD5 || "2d705c9b711fa7e9bd2a6f8046d393ab"]);
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T7b geç tamamlama: sunucu hesaplar → 3, iz kes:3", [Number(((t1.rez || [])[0] || {}).tuketilen), (await durum(db)).iz], [3, "kes:3"]);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T7c ikinci geç tamamlama: zatenUygulandi, 3", [t2.zatenUygulandi, (await durum(db)).tuk], [true, 3]);
    k_("T7d olmayan istek: fisYok", (await A.rpc("rez_tuketim_tamamla", { istek: "yok-1", rez: P0.rez })).fisYok, true);
    const t3 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: [{ id: REZ, once: 3, sonra: 9 }] });
    k_("T7e bozuk farkla yeniden: zatenUygulandi (iz var), 3", [t3.zatenUygulandi, (await durum(db)).tuk], [true, 3]);
    await A.end(); sil(db); }
  { const { db, A, ra } = await oncedenKes(`update public.stok_rezervasyonlari set tuketilen = 3 where id = '${REZ}'`);
    const ip = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: 0 }] });
    const d = await durum(db);
    k_("T7f izsiz eski fişin iptali (206 kurulu): istemci farkı fişin satırıyla doğrulanıp uygulanır → 0 (iptal_eski)", [ip.rezEskiUygulandi, d.tuk, d.iz, d.fis], [true, 0, "iptal_eski:-3", 0]);
    const ip2 = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: 0 }] });
    k_("T7g aynı iptal ikinci kez: fark uygulanmaz, 0", [ip2.rezEskiUygulandi, (await durum(db)).tuk], [false, 0]);
    await A.end(); sil(db); }
  { const { db, A, ra } = await oncedenKes(`update public.stok_rezervasyonlari set tuketilen = 3 where id = '${REZ}'`);
    const ip = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: -1 }] });
    k_("T7h izsiz eski fiş iptalinde bozuk fark → KR146, fiş iptal EDİLMEDİ, 3", [ip.hata, (await durum(db)).fis, (await durum(db)).tuk], ["KR146", 1, 3]);
    const ip3 = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "sınama", rez: [{ id: REZ, once: 3, sonra: 0 }, { id: "srez-yok", once: 1, sonra: 0 }] });
    k_("T7i olmayan rezervasyon → KR149, fiş iptal EDİLMEDİ", [ip3.hata, (await durum(db)).fis], ["KR149", 1]);
    await A.end(); sil(db); }
  { const { db, A } = await oncedenKes(`update public.stok_rezervasyonlari set tuketilen = 3 where id = '${REZ}'`);
    const t = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez }); const d = await durum(db);
    // 178: güncel = 'sonra' → atlanır, iz yok. 206: istemci farkı yok sayılır, sunucu hesaplar: K = 3 − 3 = 0 → düş 0, iz kes:0. SON DURUM aynı.
    k_("T9a REST yazması 206'dan önce inmiş (3): tüketilen 3 kalır (6 olmaz), çift tüketim yok", [d.tuk, d.iz.split(",").filter((x) => x && !x.endsWith(":0")).length], [3, 0]);
    not(`yanıt ${JSON.stringify({ atlanan: t.atlanan, zatenUygulandi: t.zatenUygulandi, hata: t.hata })} · iz "${d.iz}"`);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez });
    k_("T9b aynı tamamla yeniden (yanıt kaybı): 3", [(await durum(db)).tuk, t2.hata || null], [3, null]);
    await A.end(); sil(db); }
  { const { db, A } = await oncedenKes(`update public.stok_rezervasyonlari set tuketilen = 1 where id = '${REZ}'`);
    await A.rpc("rez_tuketim_tamamla", { istek: P0.istek, rez: P0.rez }); const d = await durum(db);
    k_("T9c başka cihaz arada 1 tüketmiş: sunucu K = 2, çıkış 3 → düş 2 → 3, iz kes:2", [d.tuk, d.iz], [3, "kes:2"]);
    await A.end(); sil(db); }
  { const { db, A, pa, pb, ra, rb, once } = await oncedenKes(null, true);
    k_("T9d hazırlık: 205'te iki fiş (ilki deri 3, ikincisi deri satırsız), 206 kuruldu", [!!ra.fisNo, !!rb.fisNo, once.fis, once.tuk], [true, true, 2, 0]);
    const t0 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez });
    k_("T9d yalnız son fişle: son fişte deri satırı yok → KR148, hiçbir şey yazılmaz", [t0.hata, (await durum(db)).tuk], ["KR148", 0]);
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez, rezFisler: [ra.fisNo] });
    k_("T9e rezFisler ile: 3, iz tek", [Number(((t1.rez || [])[0] || {}).tuketilen), (await durum(db)).tuk, (await durum(db)).iz], [3, 3, "kes:3"]);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: pa.istek, rez: P0.rez });
    k_("T9f ilk fişin isteğiyle: zatenUygulandi (iz ilk fişte), 3", [t2.zatenUygulandi, (await durum(db)).tuk], [true, 3]);
    const t3 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez, rezFisler: [ra.fisNo] });
    k_("T9g aynı rezFisler'li tamamla yeniden: zatenUygulandi, 3", [t3.zatenUygulandi, (await durum(db)).tuk], [true, 3]);
    await A.end(); sil(db); }
  { const { db, A, pb, ra } = await oncedenKes(null, true);
    const t = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez, rezFisler: ["fis-yok", ra.fisNo] });
    k_("T9h rezFisler'de olmayan fiş: KR147, hiçbir şey yazılmaz", [t.hata, (await durum(db)).tuk, (await durum(db)).iz], ["KR147", 0, ""]);
    await A.end(); sil(db); }

  // G1 (11 Aralık, bu takımın bulduğu gerileme): geçişteki iki fişli iş vermede iz HANGİ fişe yazılıyor ve fiş iptali doğru etkiyi geri alıyor mu.
  //   İlk sürüm (99cbae2) izi son (derisiz) fişe yazıyordu: ilk fişin iptali deriyi stoğa döndürüyor, tüketilen 3 kalıyordu; son fişin iptali
  //   deri hâlâ tüketilmişken 3'ü bırakıyordu. 178 / 205 izi kapasiteyi kullanan (ilk) fişe yazar. Beklenti: 205 ile aynı.
  for (const [ad, hangisi, bek] of [["G1a ilk fişin (deri 3) iptali → tüketilen 0, deri 20", "ilk", [0, 20, "ilk kes:3↺,ilk iptal:-3"]],
                                     ["G1b son fişin (derisiz) iptali → tüketilen 3 kalır, deri 17", "son", [3, 17, "ilk kes:3"]]]) {
    const { db, A, pb, ra, rb } = await oncedenKes(null, true);
    await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez, rezFisler: [ra.fisNo] });
    const ip = await A.rpc("fis_iptal_rez", { fisler: [hangisi === "ilk" ? ra.fisNo : rb.fisNo], sebep: "sınama" });
    const d = await durum(db); const izAd = d.iz && psql(db, `select string_agg(case when fis_id = '${ra.fisNo}' then 'ilk' when fis_id = '${rb.fisNo}' then 'son' else fis_id end || ' ' || yon || ':' || artis::float || case when geri_alindi then '↺' else '' end, ',' order by id) from public.rez_tuketim_iz`);
    k_(ad, [d.tuk, d.deri, izAd], bek); if (ip.hata) not(`${ip.hata}: ${ip.ileti}`);
    await A.end(); sil(db); }

  // ── (3) 206'da sonradan tamamla — fiş kesilirken sunucu zaten hesapladı. Ölçüt: çift etki yok, hatalı istekte de yazma yok.
  console.log("\n■ 206 kuruluyken kesilen fişe geç tamamlama (T9d/T9h'nin 206 karşılığı — yanıt / hata kodu farklı olabilir, YAZMA olmamalı)");
  { const db = yeniDb(T206); const A = await istemci(db);
    const pa = kopya(P0); delete pa.rez; delete pa.rezFisler; const ra = await A.rpc("fis_kes", pa);
    let pb = yeniIstek(pa, "b"); delete pb.alt; pb.stok.satirlar = pb.stok.satirlar.filter((x) => x.urunId !== "zc-deri");
    pb = JSON.parse(JSON.stringify(pb).split('"10001-Üretim').join('"10001-Saya')); await A.rpc("fis_kes", pb);
    const d0 = await durum(db);
    k_("hazırlık: iki fiş sade fis_kes → sunucu ilk fişte 3 yazdı, iki fiş işaretli", [d0.fis, d0.tuk, d0.iz, d0.isaret], [2, 3, "kes:3", 2]);
    const t0 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez });
    const d1 = await durum(db); k_("yalnız son fişle tamamla: yazma yok (3, iz tek)", [d1.tuk, d1.iz], [3, "kes:3"]); not(`yanıt ${JSON.stringify(t0).slice(0, 200)}`);
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: P0.rez, rezFisler: ["fis-yok", ra.fisNo] });
    const d2 = await durum(db); k_("rezFisler'de olmayan fiş: yazma yok (3, iz tek)", [d2.tuk, d2.iz], [3, "kes:3"]); not(`yanıt ${JSON.stringify(t1).slice(0, 200)}`);
    await A.end(); sil(db); }

  // ── (4) KR162 — geçici güvenli duruş, ilk kez GERÇEK ret yolunda (11 Aralık; önceki ölçümlerde yalnız 207 sayımı vardı). Teslim1 (P0,
  //       fis_kes_rez → tük 3) ardından aynı işin kalan 2 çifti, usta artan 0,5 m'yi İADE ediyor (yük `sunucu-206-yaris-rpc.js` A ile aynı
  //       türetme). Denetim: aynı siparişte aynı ürün için renk kimliği BOŞ ikinci rezervasyon → teslim1'in deri satırı (r-siyah) iki
  //       anahtara uyar → KR162, hiçbir şey yazılmaz. Karşı-durum: ikinci rezervasyon yokken aynı yük kabul edilir (koşulun kendisi ret nedeni).
  console.log("\n■ KR162 — iadeli teslimde belirsiz eşleşme (geçici güvenli duruş; başarılı akış SAYILMAZ)");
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
  for (const [ad, ikinciRez, bek] of [["KR162 karşı-durum: tek rezervasyon anahtarı → iadeli kalan teslim kabul", false, ["geçti", 2]],
                                       ["KR162: renk kimliği boş ikinci rezervasyon → atomik ret; fiş, deri, tüketilen, iz değişmedi", true, ["KR162", 1, 3, 17, "kes:3"]]]) {
    const db = yeniDb(T206); const A = await istemci(db);
    const r1 = await A.rpc("fis_kes_rez", yeniIstek(P0, "k162"));
    if (ikinciRez) psql(db, `insert into public.stok_rezervasyonlari (id, siparis_id, urun_id, renk_id, olcu_id, miktar, tuketilen)
      select 'srez-renksiz', siparis_id, urun_id, null, null, 1, 0 from public.stok_rezervasyonlari where id = '${REZ}'`);
    const d0 = await durum(db);
    const r2 = await A.rpc("fis_kes_rez", ikinciTeslim("k162b")); const d = await durum(db);
    k_(ad, ikinciRez ? [r2.hata || "geçti", d.fis, d.tuk, d.deri, d.iz] : [r2.hata || "geçti", d.fis],  bek);
    not(`teslim1 ${r1.hata || "geçti"} · ret öncesi ${JSON.stringify(d0)} · sonra ${JSON.stringify(d)}${r2.hata ? ` · ${r2.hata}: ${r2.ileti}` : ""}`);
    await A.end(); sil(db); }

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
